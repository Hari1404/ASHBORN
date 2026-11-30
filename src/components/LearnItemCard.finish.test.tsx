// @vitest-environment jsdom
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The title and the less-motion question are stand-ins, as in LearnItemCard.start.test.tsx.
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string }) => h("h1", { id: "title-stub" }, p.text) }
})
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))

import { TIER1_SUBJECTS } from "@/data/learn/tier1"
import { itemCard, type ItemCard } from "@/lib/learnCard"
import { LEARN_INDEX, NO_FACTS } from "@/lib/learnRules"
import { HOLD_MS, type ButtonAction } from "@/lib/learnStart"
import type { LearnWriteResult } from "@/lib/useLearnState"
import LearnItemCard, { type CardLearn } from "./LearnItemCard"

// The finish on the item card (Packet B2, step 2): the LASTING look of a finished item (data-fin on the title tile, the stamp lying there) and the finish that is PLAYED once when an End is answered with ok.
// The real button is held, the real hook decides; only element.animate and the database are stand-ins. The numbers and the timing rules are tested in learnFinish.test.ts and useLearnFinish.test.tsx;
// here the question is whether the CARD puts the right things on the right elements, and plays nothing it must not (a page that opens finished, Undo, a refused or lost End, the soft warning).
let root: Root | null = null
let container: HTMLElement | null = null

const START_MS = 1_000_000_000_000
const OK: LearnWriteResult = { ok: true }
const LOST: LearnWriteResult = { ok: false, kind: "NO_CONNECTION", text: "No connection." }

class FakeAnimation {
  cancelled = false
  onfinish: (() => void) | null = null
  cancel(): void {
    this.cancelled = true
  }
}
type Call = { el: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions; anim: FakeAnimation }
let calls: Call[] = []
const vibrate = vi.fn((pattern: number[]) => pattern.length > 0)

function cardOf(id: string): ItemCard {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  const card = subject === undefined ? null : itemCard(subject.id, id, LEARN_INDEX, NO_FACTS)
  if (card === null) throw new Error("no card " + id)
  return card
}

type Act = (a: ButtonAction) => Promise<LearnWriteResult>
function learnOf(over: Partial<CardLearn> = {}): CardLearn {
  const onAction: Act = async () => OK
  return { mode: "idle", startedAtMs: null, firstPassSeconds: 9999, ready: true, problem: null, serverNowMs: () => START_MS, onAction, ...over }
}
const startedLong = { mode: "started", startedAtMs: START_MS - 3_600_000 } as const

function draw(card: ItemCard, learn?: CardLearn | null): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  const props = { card, backRef: createRef<HTMLAnchorElement>(), ...(learn === undefined ? {} : { learn }) }
  root?.render(createElement(LearnItemCard, props))
}
function show(card: ItemCard, learn?: CardLearn | null): void {
  act(() => draw(card, learn))
}

// What the Learn screen does with a write: the state is replaced (the card is drawn again with the new mode) BEFORE the answer comes back.
// `answer` is what the database says; `after` is the mode the card is drawn with once the write has gone through (null: the card is not redrawn).
function writing(
  card: ItemCard,
  answer: LearnWriteResult,
  after: CardLearn["mode"] | null,
  over: Partial<CardLearn> = {},
): { learn: CardLearn; sent: ButtonAction[] } {
  const sent: ButtonAction[] = []
  const learn: CardLearn = learnOf({
    ...startedLong,
    ...over,
    onAction: async (action) => {
      sent.push(action)
      if (after !== null) draw(card, { ...learn, mode: after })
      return answer
    },
  })
  return { learn, sent }
}

function q<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null
const title = (): HTMLElement => q(".ab-learn-ctitle")
const sparks = (): number => container?.querySelectorAll(".ab-learn-cspk i").length ?? 0
const callsOn = (el: Element): Call[] => calls.filter((c) => c.el === el)

function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
  })
}
function pointer(type: string): Event {
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 })
}
async function hold(): Promise<void> {
  const button = q(".ab-learn-sbbtn")
  await act(async () => {
    button.dispatchEvent(pointer("pointerdown"))
    await vi.advanceTimersByTimeAsync(HOLD_MS + 200)
    button.dispatchEvent(pointer("pointerup"))
  })
}
// End is only allowed once the answer has been opened (and closed) in this view.
function seeAnswer(): void {
  click(q(".ab-learn-cbtn"))
  click(q(".ab-learn-cbtn"))
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  calls = []
  motion.reduced = false
  vibrate.mockClear()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
      const anim = new FakeAnimation()
      calls.push({ el: this, frames, options, anim })
      return anim
    },
  })
  Object.defineProperty(navigator, "vibrate", { configurable: true, writable: true, value: vibrate })
  vi.useFakeTimers()
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  delete (HTMLElement.prototype as { animate?: unknown }).animate
  delete (navigator as { vibrate?: unknown }).vibrate
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("the lasting look of a finished item", () => {
  it("a card that opens on a finished item shows it at once: data-fin on the title tile, the stamp lying there, and nothing is played", () => {
    show(cardOf("PY-1"), learnOf({ mode: "finished" }))
    expect(title().dataset.fin).toBe("true")
    expect(q(".ab-learn-cstamp").textContent).toBe("Finished")
    expect(calls).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalled()
  })
  it("an item that is not finished has no data-fin, in every other mode", () => {
    for (const mode of ["locked", "idle", "started"] as const) {
      show(cardOf("PY-1"), learnOf({ mode }))
      expect(title().dataset.fin).toBeUndefined()
    }
  })
  it("the read-only card (no learn) has no stamp, no sweep, no spark layer and no data-fin: it does not know the item's state", () => {
    show(cardOf("PY-1"), null)
    expect(title().dataset.fin).toBeUndefined()
    expect(has(".ab-learn-cstamp")).toBe(false)
    expect(has(".ab-learn-cfinsweep")).toBe(false)
    expect(has(".ab-learn-cspk")).toBe(false)
  })
  it("the stamp and the sweep are inside the title tile; the spark layer is in the card, outside every tile", () => {
    show(cardOf("PY-1"), learnOf())
    expect(title().contains(q(".ab-learn-cstamp"))).toBe(true)
    expect(title().contains(q(".ab-learn-cfinsweep"))).toBe(true)
    expect(q(".ab-learn-cardpage").contains(q(".ab-learn-cspk"))).toBe(true)
    expect(q(".ab-learn-cspk").closest(".ab-learn-ctile")).toBeNull()
  })
  it("the three finish elements are for the eye only: hidden from a screen reader and carrying no text but the stamp's word", () => {
    show(cardOf("PY-1"), learnOf())
    for (const selector of [".ab-learn-cstamp", ".ab-learn-cfinsweep", ".ab-learn-cspk"]) expect(q(selector).getAttribute("aria-hidden")).toBe("true")
    expect(q(".ab-learn-cfinsweep").textContent).toBe("")
    expect(q(".ab-learn-cspk").textContent).toBe("")
  })
  it("takes the look away again when the item is no longer finished (Undo, or a read that says so)", () => {
    const card = cardOf("PY-1")
    show(card, learnOf({ mode: "finished" }))
    show(card, learnOf({ mode: "started" }))
    expect(title().dataset.fin).toBeUndefined()
  })
})

describe("the finish after an End that the database answered with ok", () => {
  it("puts every part of it on its own element: the stamp, the sweep, the ring on the well, the dip on the title tile, the sparks in the layer, and the buzz", async () => {
    const card = cardOf("PY-1")
    const { learn, sent } = writing(card, OK, "finished")
    show(card, learn)
    seeAnswer()
    await hold()
    expect(sent).toEqual(["end"])
    expect(title().dataset.fin).toBe("true")

    const stamp = callsOn(q(".ab-learn-cstamp"))
    expect(stamp).toHaveLength(1)
    expect(stamp[0]?.options.duration).toBe(560)
    expect(callsOn(q(".ab-learn-cfinsweep"))).toHaveLength(1)
    const ring = callsOn(q(".ab-learn-sbwell"))
    expect(ring).toHaveLength(1)
    expect(ring[0]?.options.delay).toBe(330)
    const dip = callsOn(title())
    expect(dip).toHaveLength(1)
    expect(dip[0]?.options.composite).toBe("add")
    expect(sparks()).toBe(24)
    expect(calls).toHaveLength(28)
    expect(vibrate).toHaveBeenCalledWith([20, 40, 30])
  })
  it("the ring is played on the well, which survives the write, although the button itself is made new", async () => {
    const card = cardOf("PY-1")
    const { learn } = writing(card, OK, "finished")
    show(card, learn)
    seeAnswer()
    const wellBefore = q(".ab-learn-sbwell")
    const buttonBefore = q(".ab-learn-sbbtn")
    await hold()
    expect(q(".ab-learn-sbwell")).toBe(wellBefore)
    expect(q(".ab-learn-sbbtn")).not.toBe(buttonBefore)
    expect(callsOn(wellBefore)).toHaveLength(1)
  })
  it("with less motion only the stamp plays (it fades in), and there are no sparks and no buzz", async () => {
    motion.reduced = true
    const card = cardOf("PY-1")
    const { learn } = writing(card, OK, "finished")
    show(card, learn)
    seeAnswer()
    await hold()
    expect(title().dataset.fin).toBe("true")
    expect(calls).toHaveLength(1)
    expect(calls[0]?.el).toBe(q(".ab-learn-cstamp"))
    expect(calls[0]?.options.duration).toBe(200)
    expect(sparks()).toBe(0)
    expect(vibrate).not.toHaveBeenCalled()
  })
  it("the soft warning is not a finish: the first hold with no time logged plays nothing, the second ends and plays", async () => {
    const card = cardOf("PY-1")
    const { learn, sent } = writing(card, OK, "finished", { firstPassSeconds: 0 })
    show(card, learn)
    seeAnswer()
    await hold()
    expect(sent).toEqual([])
    expect(title().dataset.fin).toBeUndefined()
    expect(calls).toHaveLength(0)
    await hold()
    expect(sent).toEqual(["end"])
    expect(title().dataset.fin).toBe("true")
    expect(calls).toHaveLength(28)
  })
})

describe("the finish does not play", () => {
  it("when the database refuses the End: the item stays as it was and nothing is played", async () => {
    const card = cardOf("PY-1")
    const { learn, sent } = writing(card, { ok: false, kind: "UNKNOWN", text: "Something went wrong." }, null)
    show(card, learn)
    seeAnswer()
    await hold()
    expect(sent).toEqual(["end"])
    expect(title().dataset.fin).toBeUndefined()
    expect(calls).toHaveLength(0)
  })
  it("when the write was lost but the follow-up read shows the item finished: the finished look is there, the celebration is not", async () => {
    const card = cardOf("PY-1")
    const { learn } = writing(card, LOST, "finished")
    show(card, learn)
    seeAnswer()
    await hold()
    expect(title().dataset.fin).toBe("true")
    expect(calls).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalled()
  })
  it("on Undo: the look goes and nothing is played", async () => {
    const card = cardOf("PY-1")
    const sent: ButtonAction[] = []
    const learn: CardLearn = learnOf({
      mode: "finished",
      onAction: async (action) => {
        sent.push(action)
        draw(card, { ...learn, mode: "started" })
        return OK
      },
    })
    show(card, learn)
    await hold()
    expect(sent).toEqual(["undo"])
    expect(title().dataset.fin).toBeUndefined()
    expect(calls).toHaveLength(0)
  })
  it("on Start: nothing is played", async () => {
    const card = cardOf("PY-1")
    const sent: ButtonAction[] = []
    const learn: CardLearn = learnOf({
      onAction: async (action) => {
        sent.push(action)
        draw(card, { ...learn, mode: "started", startedAtMs: START_MS })
        return OK
      },
    })
    show(card, learn)
    await hold()
    expect(sent).toEqual(["start-co"])
    expect(calls).toHaveLength(0)
  })
})

describe("the clean-up", () => {
  it("takes the sparks away and stops the animations when the item is undone while they fly", async () => {
    const card = cardOf("PY-1")
    const { learn } = writing(card, OK, "finished")
    show(card, learn)
    seeAnswer()
    await hold()
    expect(sparks()).toBe(24)
    show(card, learnOf({ mode: "started" }))
    expect(sparks()).toBe(0)
    expect(calls.every((c) => c.anim.cancelled)).toBe(true)
  })
  it("stops the animations when the card goes away", async () => {
    const card = cardOf("PY-1")
    const { learn } = writing(card, OK, "finished")
    show(card, learn)
    seeAnswer()
    await hold()
    act(() => root?.unmount())
    root = null
    expect(calls.every((c) => c.anim.cancelled)).toBe(true)
  })
})
