// @vitest-environment jsdom
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The title and the less-motion question are stand-ins, as in LearnItemCard.test.tsx.
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string }) => h("h1", { id: "title-stub" }, p.text) }
})
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))

import { TIER1_SUBJECTS } from "@/data/learn/tier1"
import { itemCard, timeLine, type ItemCard } from "@/lib/learnCard"
import { LEARN_INDEX, NO_FACTS } from "@/lib/learnRules"
import { ANSWER_WAIT_MS, HOLD_MS, TAP_SETTLE_MS, UNDO_TAPS, type ButtonAction } from "@/lib/learnStart"
import type { LearnWriteResult } from "@/lib/useLearnState"
import LearnItemCard, { type CardLearn } from "./LearnItemCard"

// The item card with a button (Packet B2, chunk 4a): the Start / End button in the foot, the lock on "Reveal the answer", and the rule that End needs the answer opened once.
// What the words and the gestures are is tested in learnStart.test.ts and LearnStartButton.test.tsx; here the CARD is tested: where the button sits, what the answer button says,
// and that the two locks follow the SERVER clock, which is a function that the test moves by hand.
let root: Root | null = null
let container: HTMLElement | null = null

const START_MS = 1_000_000_000_000
const OK: LearnWriteResult = { ok: true }

function cardOf(id: string): ItemCard {
  const subject = TIER1_SUBJECTS.find((s) => s.regions.some((r) => r.items.some((i) => i.id === id)))
  const card = subject === undefined ? null : itemCard(subject.id, id, LEARN_INDEX, NO_FACTS)
  if (card === null) throw new Error("no card " + id)
  return card
}

type Clock = { now: number | null }
function learnOf(over: Partial<CardLearn> = {}): CardLearn & { onAction: ReturnType<typeof vi.fn<(a: ButtonAction) => Promise<LearnWriteResult>>> } {
  const onAction = vi.fn<(a: ButtonAction) => Promise<LearnWriteResult>>(async () => OK)
  return { mode: "idle", startedAtMs: null, firstPassSeconds: 9999, ready: true, problem: null, serverNowMs: () => START_MS, ...over, onAction }
}

function show(card: ItemCard, learn?: CardLearn | null): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  const props = { card, backRef: createRef<HTMLAnchorElement>(), ...(learn === undefined ? {} : { learn }) }
  act(() => root?.render(createElement(LearnItemCard, props)))
}

function q<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null
const reveal = (): HTMLButtonElement => q<HTMLButtonElement>(".ab-learn-cbtn")
const hint = (): string => q(".ab-learn-sbhint").textContent ?? ""

function pointer(type: string): Event {
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 })
}
async function holdStart(): Promise<void> {
  const button = q(".ab-learn-sbbtn")
  await act(async () => {
    button.dispatchEvent(pointer("pointerdown"))
    await vi.advanceTimersByTimeAsync(HOLD_MS + 200)
    button.dispatchEvent(pointer("pointerup"))
  })
}
async function sixTaps(): Promise<void> {
  const button = q(".ab-learn-sbbtn")
  for (let i = 0; i < UNDO_TAPS; i++) {
    await act(async () => {
      button.dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(40)
      button.dispatchEvent(pointer("pointerup"))
      await vi.advanceTimersByTimeAsync(100)
    })
  }
  await act(async () => {
    await vi.advanceTimersByTimeAsync(TAP_SETTLE_MS + 20)
  })
}
function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
  })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  motion.reduced = true
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.useFakeTimers()
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("LearnItemCard with Start: the foot", () => {
  it("has no button and no lock when it is not given learn (the read-only card)", () => {
    show(cardOf("PY-1"))
    expect(has(".ab-learn-sb")).toBe(false)
    expect(reveal().disabled).toBe(false)
    expect(reveal().textContent).toBe("Reveal the answer")
    show(cardOf("PY-1"), null)
    expect(has(".ab-learn-sb")).toBe(false)
  })

  it("puts the Start / End button in the foot, after the time line, with a spacer between", () => {
    const card = cardOf("PY-1")
    show(card, learnOf())
    const foot = q(".ab-learn-cfoot")
    expect(foot.dataset.learn).toBe("true")
    expect(Array.from(foot.children).map((c) => c.className)).toEqual(["ab-learn-cap", "ab-learn-ctime", "ab-learn-sp", "ab-learn-sb"])
    expect(q(".ab-learn-ctime").textContent).toBe(timeLine(learnOf().firstPassSeconds))
    expect(q(".ab-learn-sbmain").textContent).toBe("Start on my own")
  })

  it("draws the mode that the card is given", () => {
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    show(cardOf("PY-1"), learnOf({ mode: "finished", startedAtMs: START_MS }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Finished")
    show(cardOf("PY-1"), learnOf({ mode: "locked" }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Locked")
    expect(q<HTMLButtonElement>(".ab-learn-sbbtn").disabled).toBe(true)
  })

  it("keeps the button shut until the first read of the database has worked", async () => {
    const learn = learnOf({ ready: false })
    show(cardOf("PY-1"), learn)
    expect(q<HTMLButtonElement>(".ab-learn-sbbtn").disabled).toBe(true)
    await holdStart()
    expect(learn.onAction).not.toHaveBeenCalled()
  })

  it("says in plain words when the last read failed, and says nothing otherwise", () => {
    show(cardOf("PY-1"), learnOf())
    expect(has(".ab-learn-cproblem")).toBe(false)
    show(cardOf("PY-1"), learnOf({ problem: "No connection. What you see may be old." }))
    expect(q(".ab-learn-cproblem").textContent).toBe("No connection. What you see may be old.")
    expect(q(".ab-learn-cproblem").getAttribute("role")).toBe("status")
  })

  it("sends what the button does: a hold on an open item is Start", async () => {
    const learn = learnOf()
    show(cardOf("PY-1"), learn)
    await holdStart()
    expect(learn.onAction.mock.calls.map((c) => c[0])).toEqual(["start-co"])
  })
})

describe("LearnItemCard with Start: the lock on the answer", () => {
  it("before Start the answer button is shut and says why", () => {
    show(cardOf("PY-1"), learnOf({ mode: "idle" }))
    expect(reveal().disabled).toBe(true)
    expect(reveal().textContent).toBe("Start first to unlock the answer")
    expect(reveal().dataset.lock).toBe("start-first")
  })

  it("after Start it waits for the server's time: says what is left, and its bar fills with the time that has gone", () => {
    const clock: Clock = { now: START_MS + 100_000 }
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => clock.now }))
    expect(reveal().disabled).toBe(true)
    expect(reveal().textContent).toBe("Answer opens in 3:20")
    expect(reveal().dataset.lock).toBe("waiting")
    expect(Number(reveal().style.getPropertyValue("--ab-learn-wait"))).toBeCloseTo(100_000 / ANSWER_WAIT_MS, 6)
  })

  it("counts down once a second by asking the server clock again, and opens the answer when the time is up", () => {
    const clock: Clock = { now: START_MS + ANSWER_WAIT_MS - 3000 }
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => clock.now }))
    expect(reveal().textContent).toBe("Answer opens in 0:03")
    act(() => {
      clock.now = (clock.now ?? 0) + 1000
      vi.advanceTimersByTime(1000)
    })
    expect(reveal().textContent).toBe("Answer opens in 0:02")
    act(() => {
      clock.now = (clock.now ?? 0) + 2000
      vi.advanceTimersByTime(2000)
    })
    expect(reveal().disabled).toBe(false)
    expect(reveal().textContent).toBe("Reveal the answer")
    expect(reveal().dataset.lock).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0) // the clock stops when nothing is waiting any more
  })

  it("never opens on a server time it does not know yet: the whole wait is shown", () => {
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => null }))
    expect(reveal().disabled).toBe(true)
    expect(reveal().textContent).toBe("Answer opens in 5:00")
  })

  it("an item that was started long ago (a reload, a second device) has its answer open at once", () => {
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS - 3_600_000 }))
    expect(reveal().disabled).toBe(false)
    expect(reveal().textContent).toBe("Reveal the answer")
  })

  it("a finished item has its answer open for ever", () => {
    show(cardOf("PY-1"), learnOf({ mode: "finished", startedAtMs: START_MS }))
    expect(reveal().disabled).toBe(false)
    expect(reveal().textContent).toBe("Reveal the answer")
  })

  it("a button that closes the answer is never shut, even if the lock comes back", () => {
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS - 3_600_000 }))
    click(reveal())
    expect(reveal().textContent).toBe("Back to the check")
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => START_MS + 1000 }))
    expect(reveal().disabled).toBe(false)
    expect(reveal().textContent).toBe("Back to the check")
    click(reveal())
    expect(reveal().textContent).toBe("Answer opens in 4:59")
  })

  it("stops its clock when the card is taken away", () => {
    show(cardOf("PY-1"), learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => START_MS + 1000 }))
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => root?.unmount())
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("LearnItemCard with Start: End needs the answer opened once", () => {
  it("refuses End while the answer is still locked, with the time that is left", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => START_MS + 100_000 })
    show(cardOf("PY-1"), learn)
    await holdStart()
    expect(learn.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("Answer opens in 3:20")
    expect(q(".ab-learn-sb").dataset.shake).toBe("a")
  })

  it("refuses End when the answer is open but has not been looked at, and allows it once it has", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: START_MS - 3_600_000 })
    show(cardOf("PY-1"), learn)
    await holdStart()
    expect(learn.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("Reveal the answer first")
    click(reveal()) // the answer opens
    click(reveal()) // and closes again: it was seen once
    await holdStart()
    expect(learn.onAction.mock.calls.map((c) => c[0])).toEqual(["end"])
  })

  it("asks the soft warning only after the lock: with no time logged the first hold warns", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: START_MS - 3_600_000, firstPassSeconds: 0 })
    show(cardOf("PY-1"), learn)
    click(reveal())
    await holdStart()
    expect(learn.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("No time logged \u00b7 hold again to end")
    await holdStart()
    expect(learn.onAction.mock.calls.map((c) => c[0])).toEqual(["end"])
  })

  it("a time that is not known (null) ends at once: no warning, because there is nothing true to warn with", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: START_MS - 3_600_000, firstPassSeconds: null })
    show(cardOf("PY-1"), learn)
    click(reveal())
    await holdStart()
    expect(learn.onAction.mock.calls.map((c) => c[0])).toEqual(["end"])
    expect(hint()).not.toContain("hold again to end")
  })

  it("Undo of a finished item needs no answer and no lock", async () => {
    const learn = learnOf({ mode: "finished", startedAtMs: START_MS })
    show(cardOf("PY-1"), learn)
    await holdStart()
    expect(learn.onAction.mock.calls.map((c) => c[0])).toEqual(["undo"])
  })

  it("asks the server clock at the moment of the press, not an older picture of it", async () => {
    const clock: Clock = { now: START_MS + 100_000 }
    const learn = learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => clock.now })
    show(cardOf("PY-1"), learn)
    clock.now = START_MS + 200_000 // the clock moved, the card has not drawn it yet
    await holdStart()
    expect(hint()).toBe("Answer opens in 1:40")
  })
})

describe("LearnItemCard with Start: Undo a Start (Packet C1c)", () => {
  const LONG_AGO = START_MS - 3_600_000
  const actionsOf = (learn: ReturnType<typeof learnOf>): string[] => learn.onAction.mock.calls.map((c) => c[0])

  it("sends undo-start after six taps on a started item (even while the answer is still locked)", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: START_MS, serverNowMs: () => START_MS + 60_000 })
    show(cardOf("PY-1"), learn)
    await sixTaps()
    expect(actionsOf(learn)).toEqual(["undo-start"])
  })

  it("forgets that the answer was opened: a new Start needs the answer looked at again before End", async () => {
    const first = learnOf({ mode: "started", startedAtMs: LONG_AGO })
    show(cardOf("PY-1"), first)
    click(reveal()) // the answer opens
    click(reveal()) // and closes again: it was seen once, so End would be allowed now
    await sixTaps()
    expect(actionsOf(first)).toEqual(["undo-start"])
    show(cardOf("PY-1"), learnOf({ mode: "idle" })) // the database has taken the Start back
    const second = learnOf({ mode: "started", startedAtMs: LONG_AGO }) // and a new Start was made (its wait is long over)
    show(cardOf("PY-1"), second)
    await holdStart()
    expect(second.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("Reveal the answer first")
  })

  it("closes an answer that was showing when the Start was taken back: the unstarted item says Start first", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: LONG_AGO })
    show(cardOf("PY-1"), learn)
    click(reveal())
    expect(reveal().textContent).toBe("Back to the check")
    await sixTaps()
    show(cardOf("PY-1"), learnOf({ mode: "idle" }))
    expect(reveal().textContent).toBe("Start first to unlock the answer")
    expect(reveal().disabled).toBe(true)
  })

  it("a refused undo changes nothing on the card: the answer stays seen and End is still allowed", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: LONG_AGO })
    learn.onAction.mockResolvedValueOnce({ ok: false, kind: "LEARN_HAS_TIME", text: "Time is logged on this item, so the start can't be undone." })
    show(cardOf("PY-1"), learn)
    click(reveal())
    click(reveal())
    await sixTaps()
    expect(hint()).toBe("Time is logged on this item, so the start can't be undone.")
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5100)
    })
    await holdStart()
    expect(actionsOf(learn)).toEqual(["undo-start", "end"])
  })

  it("an End still opens the answer lock the same way as before (six taps are not needed, the hold is End)", async () => {
    const learn = learnOf({ mode: "started", startedAtMs: LONG_AGO })
    show(cardOf("PY-1"), learn)
    click(reveal())
    await holdStart()
    expect(actionsOf(learn)).toEqual(["end"])
  })
})

describe("LearnItemCard with Start: the time line", () => {
  const range = timeLine(null)
  const time = (): string => q(".ab-learn-ctime").textContent ?? ""

  it("says only the range when the time is not known (null)", () => {
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: null }))
    expect(time()).toBe(range)
    expect(time()).not.toContain("No time logged")
  })

  it('says "No time logged" in front of the range when the time was read and is 0', () => {
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: 0 }))
    expect(time()).toBe(`No time logged \u00b7 ${range}`)
  })

  it("says the minutes that were logged in front of the range", () => {
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: 25 * 60 + 40 }))
    expect(time()).toBe(`25 min logged \u00b7 ${range}`)
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: 20 }))
    expect(time()).toBe(`Under 1 min logged \u00b7 ${range}`)
  })

  it("follows the time when it is read later: null first, then a number, then null again after a failed read", () => {
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: null }))
    expect(time()).toBe(range)
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: 12 * 60 }))
    expect(time()).toBe(`12 min logged \u00b7 ${range}`)
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: null }))
    expect(time()).toBe(range)
  })

  it("is the same line in every mode (a finished item shows its logged time too)", () => {
    for (const mode of ["idle", "started", "finished", "locked"] as const) {
      show(cardOf("PY-1"), learnOf({ mode, startedAtMs: START_MS, firstPassSeconds: 7 * 60 }))
      expect(time(), mode).toBe(`7 min logged \u00b7 ${range}`)
    }
  })

  it("the read-only card (no learn) says the range alone: it has no database to know the time from", () => {
    const card = cardOf("PY-1")
    show(card)
    expect(time()).toBe(range)
    expect(time()).toBe(card.time)
  })
})

describe("LearnItemCard with Start: the source blend under the time line (19q)", () => {
  const bar = (): HTMLElement => q(".ab-learn-cblend")
  const time = (): string => q(".ab-learn-ctime").textContent ?? ""

  it("draws no bar when the card has no split, the split is null, or nothing is logged", () => {
    show(cardOf("PY-1"), learnOf())
    expect(has(".ab-learn-cblend")).toBe(false)
    show(cardOf("PY-1"), learnOf({ source: null }))
    expect(has(".ab-learn-cblend")).toBe(false)
    show(cardOf("PY-1"), learnOf({ source: { coursera: 0, own: 0, other: 0 } }))
    expect(has(".ab-learn-cblend")).toBe(false)
  })

  it("draws the bar inside the time line, with the share as a css variable and the words as its label", () => {
    show(cardOf("PY-1"), learnOf({ source: { coursera: 36 * 60, own: 24 * 60, other: 0 } }))
    expect(q(".ab-learn-ctime").contains(bar())).toBe(true)
    expect(bar().dataset.src).toBe("mix")
    expect(bar().style.getPropertyValue("--ab-learn-co")).toBe("60%")
    expect(bar().getAttribute("role")).toBe("img")
    expect(bar().getAttribute("aria-label")).toBe("Coursera 36 min \u00b7 own 24 min")
    expect(bar().getAttribute("title")).toBe("Coursera 36 min \u00b7 own 24 min")
  })

  it("knows the three looks: own, Coursera, mix", () => {
    show(cardOf("PY-1"), learnOf({ source: { coursera: 0, own: 600, other: 0 } }))
    expect(bar().dataset.src).toBe("own")
    show(cardOf("PY-1"), learnOf({ source: { coursera: 600, own: 0, other: 0 } }))
    expect(bar().dataset.src).toBe("coursera")
    show(cardOf("PY-1"), learnOf({ source: { coursera: 600, own: 600, other: 0 } }))
    expect(bar().dataset.src).toBe("mix")
  })

  it("adds no words to the time line: the bar is a picture", () => {
    show(cardOf("PY-1"), learnOf({ firstPassSeconds: 25 * 60, source: { coursera: 600, own: 900, other: 0 } }))
    expect(time()).toBe(`25 min logged \u00b7 ${timeLine(null)}`)
  })

  it("follows the split when it is read later, and goes when the time is not known any more", () => {
    show(cardOf("PY-1"), learnOf({ source: null }))
    expect(has(".ab-learn-cblend")).toBe(false)
    show(cardOf("PY-1"), learnOf({ source: { coursera: 600, own: 0, other: 0 } }))
    expect(bar().dataset.src).toBe("coursera")
    show(cardOf("PY-1"), learnOf({ source: null }))
    expect(has(".ab-learn-cblend")).toBe(false)
  })

  it("is the same in every mode, and the read-only card (no learn) has none", () => {
    for (const mode of ["idle", "started", "finished", "locked"] as const) {
      show(cardOf("PY-1"), learnOf({ mode, startedAtMs: START_MS, source: { coursera: 60, own: 60, other: 0 } }))
      expect(bar().dataset.src, mode).toBe("mix")
    }
    show(cardOf("PY-1"))
    expect(has(".ab-learn-cblend")).toBe(false)
  })
})
