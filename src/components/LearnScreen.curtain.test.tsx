// @vitest-environment jsdom
// Packet F3f, chunk 3 (the plan, section 3 and notes 43, decision 7): the Learn screen plays the CURTAIN (src/lib/gateCurtain.ts) when the place that is shown changes between a paper gate and any dark place, and puts the new page on the screen under it.
// A file of its own, like LearnGatePage.read.test.tsx: LearnScreen.test.tsx switches the documents of the gates OFF (hasGateDoc is false there, so no gate is paper), which is the opposite of what is needed here. In THIS file hasGateDoc is the real one (gates 1 to 11 of Python have a document, the gates of NumPy have none).
// What is held: when it plays (tile of a gate, the arrow of the last card, an address typed in; Back, a step from a gate to a card, a gate to the hub), and when it does not (dark to dark, gate to gate, a gate with no document, less motion, no view transitions); that the old tile move is not started for a curtain change and is still started for a card;
// the order (the new page only when the paper is opaque AND the page is ready, or after 3 s; the arrival held until the reveal); a second change while a curtain waits (the newest address is shown, or nothing when it came back) and after the page is on the screen (the curtain ends at once and the change starts as any other); the screen going away; the lite level; no warning from React.
// Chunk 4 is in this file too: the picture behind the page stands still (lite level 2) for as long as a paper gate is shown, and moves again when a dark place comes back; and a press is near (a mouse resting on the tile of a gate, a finger or a button going down, the keyboard arriving, the arrow of the last card) asks for the gate with LearnGatePage.prefetch, through ONE set of listeners on the root.
// The gate page and the item card are STAND-INS that note the props they were given (the real page is held by LearnGatePage.read.test.tsx and LearnGatePage.ready.test.tsx); LearnGatePage.ready is a spy, so the test says when the page is ready.
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"

vi.mock("@/components/LearnScene", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { scene: string; lite?: number }) => h("canvas", { id: "scene-stub", "data-scene": p.scene, "data-lite": p.lite === undefined ? "" : String(p.lite) }) }
})
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string }) => h("h1", { id: "title-stub" }, p.text) }
})
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))
// flushSync is the one call the screen makes to put the page on the screen NOW; a test can make the next one fail.
const dom = vi.hoisted(() => ({ failNext: false }))
vi.mock("react-dom", async (importOriginal) => {
  const real = await importOriginal<typeof import("react-dom")>()
  const flushSync = ((fn: () => void) => {
    if (dom.failNext) {
      dom.failNext = false
      throw new Error("the page could not be put on the screen")
    }
    return real.flushSync(fn)
  }) as typeof real.flushSync
  return { ...real, flushSync }
})
const gates = vi.hoisted(() => ({ ready: vi.fn<(tag: string) => Promise<void>>(), prefetch: vi.fn<(tag: string | null) => void>() }))
vi.mock("@/components/LearnItemCard", async () => {
  const { createElement: h } = await import("react")
  const { hasGateDoc } = await import("@/lib/learnGateDoc")
  type Back = { current: HTMLAnchorElement | null }
  const page = (kind: string, id: string, enter: string | undefined, backRef: Back, paper: boolean) =>
    h(
      "div",
      { className: "ab-learn-page", "data-kind": kind, "data-card": id, "data-enter": enter, "data-look": paper ? "paper" : undefined, style: paper ? { "--ab-gp-bg": "#f4f1f9" } : undefined },
      h("a", { ref: backRef, className: "ab-learn-back", href: "#guide/python" }, "back"),
      // The dark pages (a card, the tile page of a gate with no document) draw the title tile that the old tile move carries; a paper page draws the hero instead.
      paper ? null : h("div", { className: "ab-learn-ctitle" }, id),
    )
  // The card of the last item of region A has the arrow that leads to the gate of its region.
  function LearnItemCard(p: { card: { id: string }; backRef: Back; enter?: string }) {
    return h("div", null, page("card", p.card.id, p.enter, p.backRef, false), p.card.id === "PY-5" ? h("a", { "data-step": "next", href: "#guide/python/PYG-1" }, "\u203a") : null)
  }
  // A gate with a document is paper; a gate with none is the dark tile page, as the real one is.
  function LearnGatePage(p: { gate: { id: string }; backRef: Back; enter?: string }) {
    return page("gate", p.gate.id, p.enter, p.backRef, hasGateDoc(p.gate.id))
  }
  LearnGatePage.ready = (tag: string) => gates.ready(tag)
  LearnGatePage.prefetch = (tag: string | null) => gates.prefetch(tag)
  return { default: LearnItemCard, LearnGatePage }
})

import { CURTAIN, CURTAIN_HELD } from "@/lib/gateCurtain"
import type { GuideAddress } from "@/lib/screens"
import LearnScreen, { type LearnScreenProps } from "./LearnScreen"

const HUB: GuideAddress = { subject: null, item: null }
const subject = (id: string, item: string | null = null): GuideAddress => ({ subject: id, item })
const PY = subject("python")
const GATE1 = subject("python", "PYG-1")
const GATE2 = subject("python", "PYG-2")
const LAST_CARD_OF_A = subject("python", "PY-5") // its arrow leads to PYG-1
const NO_DOC = subject("numpy", "NPG-1")

let root: Root | null = null
let container: HTMLElement | null = null
let errors: MockInstance<typeof console.error>
let moves: { update: () => void }[]

function props(address: GuideAddress, more: Partial<LearnScreenProps> = {}): LearnScreenProps {
  return { address, onProve: () => undefined, ...more }
}
function show(address: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnScreen, props(address, more))))
}
function again(address: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  act(() => root?.render(createElement(LearnScreen, props(address, more))))
}
async function wait(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}
const screen = (): HTMLElement => {
  const found = container?.querySelector<HTMLElement>("main.ab-learn") ?? null
  if (found === null) throw new Error("no screen")
  return found
}
const curtains = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>("[data-ab-curtain]"))
const phase = (): string | null => curtains()[0]?.getAttribute("data-phase") ?? null
const way = (): string | null => curtains()[0]?.getAttribute("data-ab-curtain") ?? null
const held = (): string | null => screen().getAttribute(CURTAIN_HELD)
// Which place the screen draws: the page of a gate or of a card (the stand-ins), a subject page or the hub.
function place(): string {
  const page = container?.querySelector<HTMLElement>("[data-kind]") ?? null
  if (page !== null) return `${page.dataset.kind}:${page.dataset.card}`
  if (container?.querySelector(".ab-learn-region") != null) return "subject"
  return container?.querySelector(".ab-learn-subj") != null ? "hub" : "nothing"
}
const enterOfPage = (): string | undefined => container?.querySelector<HTMLElement>("[data-kind]")?.dataset.enter
function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}
// A stand-in for document.startViewTransition (jsdom has none): it counts the moves that were asked for.
function stubTransitions(): void {
  ;(document as unknown as { startViewTransition?: unknown }).startViewTransition = (update: () => void) => {
    moves.push({ update })
    return { finished: new Promise<void>(() => undefined) }
  }
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  motion.reduced = false
  moves = []
  gates.ready.mockReset()
  gates.ready.mockImplementation(() => Promise.resolve())
  gates.prefetch.mockReset()
  dom.failNext = false
  stubTransitions()
  errors = vi.spyOn(console, "error").mockImplementation(() => undefined)
  window.location.hash = ""
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  document.body.innerHTML = ""
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition
  vi.useRealTimers()
  // Nothing of React may have been complained about in any test of this file: not a flushSync inside an effect, not an update outside act.
  expect(errors.mock.calls.map((c) => String(c[0]))).toEqual([])
  errors.mockRestore()
})

describe("opening a gate: the tile, the arrow of the last card, an address typed in", () => {
  it("starts the curtain at the press, with the dark page still on the screen, and asks for everything the gate needs from that moment", async () => {
    show(PY)
    again(GATE1)
    expect(place()).toBe("subject")
    expect(curtains()).toHaveLength(1)
    expect(way()).toBe("open")
    expect(phase()).toBe("blur")
    expect(gates.ready).toHaveBeenCalledTimes(1)
    expect(gates.ready).toHaveBeenCalledWith("PYG-1")
    await wait(0)
    expect(place()).toBe("subject")
  })

  it("puts the gate on the screen only when the paper is opaque (260 + 260 ms), never before, even when the page was ready at once", async () => {
    show(PY)
    again(GATE1)
    await wait(CURTAIN.open.blurMs + CURTAIN.open.fadeMs - 1)
    expect(place()).toBe("subject")
    expect(phase()).toBe("fade")
    await wait(1)
    expect(place()).toBe("gate:PYG-1")
    expect(phase()).toBe("hold")
  })

  it("holds the arrival of the page (data-curtain on the screen root, not on html or body) from the moment it is on the screen until the reveal, and takes the curtain away when it is over", async () => {
    show(PY)
    again(GATE1)
    expect(held()).toBeNull()
    await wait(520)
    expect(place()).toBe("gate:PYG-1")
    expect(held()).toBe("held")
    expect(document.documentElement.hasAttribute(CURTAIN_HELD)).toBe(false)
    expect(document.body.hasAttribute(CURTAIN_HELD)).toBe(false)
    await wait(100)
    expect(phase()).toBe("reveal")
    expect(held()).toBeNull()
    await wait(600)
    expect(curtains()).toHaveLength(0)
  })

  it("keeps the curtain on document.body, outside the screen (so the Menu button stays above it), and never writes on html", async () => {
    show(PY)
    again(GATE1)
    const el = curtains()[0] as HTMLElement
    expect(el.parentElement).toBe(document.body)
    expect(screen().contains(el)).toBe(false)
    await wait(2000)
    expect(document.documentElement.getAttributeNames()).toEqual([])
  })

  it("waits for the page when it is slow, shows the three dots, and puts the page on the screen the moment it is ready", async () => {
    const slow = deferred()
    gates.ready.mockReturnValueOnce(slow.promise)
    show(PY)
    again(GATE1)
    await wait(520 + CURTAIN.dotsAfterMs - 1)
    expect(place()).toBe("subject")
    expect(curtains()[0]?.hasAttribute("data-dots")).toBe(false)
    await wait(1)
    expect(curtains()[0]?.getAttribute("data-dots")).toBe("on")
    await wait(1000)
    expect(place()).toBe("subject")
    expect(phase()).toBe("hold")
    slow.resolve()
    await wait(0)
    expect(place()).toBe("gate:PYG-1")
    expect(curtains()[0]?.hasAttribute("data-dots")).toBe(false)
  })

  it("puts the page on the screen anyway 3 seconds after the press when it never gets ready (the page has its own error line)", async () => {
    gates.ready.mockReturnValueOnce(deferred().promise)
    show(PY)
    again(GATE1)
    await wait(CURTAIN.giveUpMs - 1)
    expect(place()).toBe("subject")
    await wait(1)
    expect(place()).toBe("gate:PYG-1")
  })

  it("takes the real colour of the paper of that gate when the page is on the screen", async () => {
    show(PY)
    again(GATE1)
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe(CURTAIN.paper)
    await wait(520)
    expect(curtains()[0]?.style.getPropertyValue("--ab-cu-fill")).toBe("#f4f1f9")
  })

  it("plays for the arrow of the last card of a region (a step from a card to the gate), and the gate arrives as a step", async () => {
    show(LAST_CARD_OF_A)
    again(GATE1)
    expect(way()).toBe("open")
    expect(place()).toBe("card:PY-5")
    await wait(520)
    expect(place()).toBe("gate:PYG-1")
    expect(enterOfPage()).toBe("step")
  })

  it("plays for an address typed in from the hub, and the gate arrives as an open", async () => {
    show(HUB)
    again(GATE1)
    expect(way()).toBe("open")
    expect(place()).toBe("hub")
    await wait(520)
    expect(place()).toBe("gate:PYG-1")
    expect(enterOfPage()).toBe("open")
  })

  it("starts no view transition for a change that gets the curtain", async () => {
    show(PY)
    again(GATE1)
    await wait(1500)
    expect(moves).toHaveLength(0)
  })

  it("gives the curtain the lite level of the screen (and the colour fade only at level 2: no blur phase)", async () => {
    show(PY, { lite: 1 })
    again(GATE1, { lite: 1 })
    expect(curtains()[0]?.getAttribute("data-lite")).toBe("1")
    expect(phase()).toBe("blur")
    await wait(1500)
    again(PY, { lite: 2 })
    await wait(1500)
    again(GATE1, { lite: 2 })
    expect(curtains()[0]?.getAttribute("data-lite")).toBe("2")
    expect(phase()).toBe("fade")
  })

  it("takes the lite level of the page (0 where there is none to read) when the screen is not given one", () => {
    show(PY)
    again(GATE1)
    expect(curtains()[0]?.getAttribute("data-lite")).toBe("0")
  })
})

describe("closing a gate: Back, Escape, the browser's Back, a step to a card, the hub", () => {
  it("closes with the shorter times, asks for nothing to be loaded, and puts the dark page on the screen when the dark is opaque (180 + 220 ms)", async () => {
    show(GATE1)
    again(PY)
    expect(way()).toBe("close")
    expect(phase()).toBe("blur")
    expect(place()).toBe("gate:PYG-1")
    expect(gates.ready).not.toHaveBeenCalled()
    await wait(CURTAIN.close.blurMs + CURTAIN.close.fadeMs - 1)
    expect(place()).toBe("gate:PYG-1")
    await wait(1)
    expect(place()).toBe("subject")
    expect(held()).toBe("held")
    await wait(100)
    expect(phase()).toBe("reveal")
    expect(held()).toBeNull()
    await wait(600)
    expect(curtains()).toHaveLength(0)
  })

  it("gives the keyboard back to the tile of the gate that was left, on the dark page, under the curtain", async () => {
    show(GATE1)
    again(PY)
    await wait(400)
    expect(place()).toBe("subject")
    const tile = screen().querySelector<HTMLElement>('[data-item="PYG-1"]')
    expect(tile).not.toBeNull()
    expect(document.activeElement).toBe(tile)
  })

  it("closes for a step from a gate to an item card, and the card arrives as a step", async () => {
    show(GATE1)
    again(LAST_CARD_OF_A)
    expect(way()).toBe("close")
    await wait(400)
    expect(place()).toBe("card:PY-5")
    expect(enterOfPage()).toBe("step")
  })

  it("closes from a gate to the hub", async () => {
    show(GATE1)
    again(HUB)
    expect(way()).toBe("close")
    await wait(400)
    expect(place()).toBe("hub")
  })

  it("starts no view transition for it either", async () => {
    show(GATE1)
    again(PY)
    await wait(1500)
    expect(moves).toHaveLength(0)
  })

  it("is started by Escape on the gate (the keyboard goes one place up)", async () => {
    show(GATE1)
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    // The address of the page is what the screen follows: the test gives it, as GuideScreen does when the hash changes.
    expect(window.location.hash).toBe("#guide/python")
    again(PY)
    expect(way()).toBe("close")
  })
})

describe("what does NOT get the curtain", () => {
  it("leaves dark to dark as it was: the card opens by the old tile move, a step is at once", async () => {
    show(PY)
    again(subject("python", "PY-1"))
    expect(curtains()).toHaveLength(0)
    expect(moves).toHaveLength(1) // the old move is still asked for
    act(() => moves[0]?.update())
    again(subject("python", "PY-2"))
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("card:PY-2") // a step: at once
    expect(enterOfPage()).toBe("step")
  })

  it("leaves hub to subject at once", () => {
    show(HUB)
    again(PY)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("subject")
  })

  // Found by a mutation check (Packet F3f): the test above goes to the subject page, where there is no item; going to a CARD (a place that has an item) is the other way out of a gate, and it must not ask for a page to be made ready either.
  it("closes to an item card too, and asks for nothing to be loaded (the card is dark, nothing of a gate is needed)", async () => {
    show(GATE1)
    again(LAST_CARD_OF_A)
    expect(way()).toBe("close")
    expect(gates.ready).not.toHaveBeenCalled()
    await wait(CURTAIN.close.blurMs + CURTAIN.close.fadeMs)
    expect(place()).toBe("card:PY-5")
    await wait(CURTAIN.close.revealMs + 200)
    expect(curtains()).toHaveLength(0)
    expect(gates.ready).not.toHaveBeenCalled()
  })

  it("leaves gate to gate as a quick step, at once (paper to paper)", () => {
    show(GATE1)
    again(GATE2)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("gate:PYG-2")
    expect(enterOfPage()).toBe("step")
    expect(gates.ready).not.toHaveBeenCalled()
  })

  it("leaves a gate that has no document alone, in both directions: its tile page is dark, so it opens by the old move", async () => {
    show(subject("numpy"))
    again(NO_DOC)
    expect(curtains()).toHaveLength(0)
    expect(moves).toHaveLength(1)
    expect(gates.ready).not.toHaveBeenCalled()
    act(() => moves[0]?.update())
    expect(place()).toBe("gate:NPG-1")
    again(subject("numpy"))
    expect(curtains()).toHaveLength(0)
    expect(moves).toHaveLength(2)
    act(() => moves[1]?.update())
    expect(place()).toBe("subject")
  })

  it("keeps the instant swap with less motion: no curtain, the gate is there at once", () => {
    motion.reduced = true
    show(PY)
    again(GATE1)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("gate:PYG-1")
    again(PY)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("subject")
    expect(moves).toHaveLength(0)
  })

  it("keeps the instant swap in a browser with no view transitions: no curtain, the gate is there at once", () => {
    delete (document as unknown as { startViewTransition?: unknown }).startViewTransition
    show(PY)
    again(GATE1)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("gate:PYG-1")
    again(PY)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("subject")
  })

  it("does not play for the first drawing of the screen: a deep link straight into a gate shows it as it always did", () => {
    show(GATE1)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("gate:PYG-1")
    expect(gates.ready).not.toHaveBeenCalled()
  })
})

describe("a second change of address while a curtain is playing", () => {
  it("shows the NEWEST address when the page is put on the screen, and starts no second curtain", async () => {
    show(PY)
    again(GATE1)
    await wait(100)
    again(GATE2)
    expect(curtains()).toHaveLength(1)
    expect(place()).toBe("subject")
    await wait(500)
    expect(place()).toBe("gate:PYG-2")
    expect(curtains()).toHaveLength(1)
    expect(gates.ready).toHaveBeenCalledTimes(1)
  })

  it("puts nothing on the screen when the address came back to the place that is shown (Back pressed during the paper), and fades out quickly", async () => {
    show(PY)
    again(GATE1)
    await wait(300) // in the fade to paper
    again(PY)
    expect(curtains()).toHaveLength(1)
    await wait(300) // 600: the paper is opaque since 520
    expect(place()).toBe("subject")
    expect(phase()).toBe("reveal")
    expect(held()).toBeNull()
    await wait(CURTAIN.quickMs + 100)
    expect(curtains()).toHaveLength(0)
    expect(place()).toBe("subject")
  })

  it("ends the curtain AT ONCE when the change comes after the page is on the screen, and starts the new change as any other (here: the closing curtain)", async () => {
    show(PY)
    again(GATE1)
    await wait(540) // the gate is on the screen, the reveal has not begun
    expect(place()).toBe("gate:PYG-1")
    expect(held()).toBe("held")
    const first = curtains()[0]
    again(PY)
    expect(first?.isConnected).toBe(false)
    expect(held()).toBeNull()
    expect(curtains()).toHaveLength(1)
    expect(way()).toBe("close")
    expect(phase()).toBe("blur")
    expect(place()).toBe("gate:PYG-1")
    await wait(400)
    expect(place()).toBe("subject")
    await wait(700)
    expect(curtains()).toHaveLength(0)
  })

  it("ends the curtain at once for a change that has no curtain of its own (gate to gate), and shows that change at once", async () => {
    show(PY)
    again(GATE1)
    await wait(540)
    again(GATE2)
    expect(curtains()).toHaveLength(0)
    expect(held()).toBeNull()
    expect(place()).toBe("gate:PYG-2")
  })

  it("is not confused by the screen drawing again with the same address while the curtain waits (the effect runs again, nothing starts twice)", async () => {
    show(PY)
    again(GATE1)
    again({ ...GATE1 })
    again({ ...GATE1 }, { lite: 0 })
    expect(curtains()).toHaveLength(1)
    expect(gates.ready).toHaveBeenCalledTimes(1)
    await wait(600)
    expect(place()).toBe("gate:PYG-1")
  })
})

describe("putting the page on the screen fails", () => {
  it("takes the curtain away, lets the arrival go, and the NEXT change starts a new curtain (the screen is not stuck waiting for a curtain that is gone)", async () => {
    show(PY)
    again(GATE1)
    dom.failNext = true
    await expect(wait(520)).rejects.toThrow("could not be put on the screen")
    expect(curtains()).toHaveLength(0)
    expect(held()).toBeNull()
    expect(place()).toBe("subject")
    again(GATE2)
    expect(curtains()).toHaveLength(1)
    expect(way()).toBe("open")
    await wait(600)
    expect(place()).toBe("gate:PYG-2")
  })
})

const scene = (): string => document.querySelector<HTMLElement>("#scene-stub")?.dataset.lite ?? "missing"

describe("the picture behind the page", () => {
  it("stands still (lite level 2) from the moment a paper gate is on the screen, runs under the blur before that, and runs again when a dark place comes back", async () => {
    show(PY)
    expect(scene()).toBe("") // the screen was given no level: the scene takes the level of the page itself
    again(GATE1)
    await wait(300)
    expect(place()).toBe("subject")
    expect(scene()).toBe("") // still moving under the blur
    await wait(300)
    expect(place()).toBe("gate:PYG-1")
    expect(scene()).toBe("2")
    await wait(1000)
    again(PY)
    expect(scene()).toBe("2") // the paper is still on the screen while the curtain closes over it
    await wait(400)
    expect(place()).toBe("subject")
    expect(scene()).toBe("")
  })

  it("gives the level back that the screen was given (1 on a phone) when the gate goes", async () => {
    show(PY, { lite: 1 })
    expect(scene()).toBe("1")
    again(GATE1, { lite: 1 })
    await wait(600)
    expect(scene()).toBe("2")
    await wait(1000)
    again(PY, { lite: 1 })
    await wait(400)
    expect(scene()).toBe("1")
  })

  it("is still from the first drawing for a deep link into a gate, and stays still from gate to gate", () => {
    show(GATE1)
    expect(scene()).toBe("2")
    again(GATE2)
    expect(scene()).toBe("2")
  })

  it("is still with less motion too (the gate is there at once), and moves again at once when the dark comes back", () => {
    motion.reduced = true
    show(PY)
    again(GATE1)
    expect(scene()).toBe("2")
    again(PY)
    expect(scene()).toBe("")
  })

  it("keeps running behind a gate that has no document (its page is dark and the picture shows)", () => {
    show(NO_DOC)
    expect(place()).toBe("gate:NPG-1")
    expect(scene()).toBe("")
  })
})

// The pointer events that React and the browser send: over (a mouse), down (anything), and focus coming in.
const fire = (el: Element, type: string, pointerType = "mouse"): void => {
  act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType, relatedTarget: null }))
  })
}
const tileOf = (tag: string): HTMLElement => {
  const found = screen().querySelector<HTMLElement>(`[data-item="${tag}"]`)
  if (found === null) throw new Error("no tile " + tag)
  return found
}

describe("a press is near: the gate is asked for ahead, through one set of listeners on the root", () => {
  it("asks for the gate when a mouse has rested on its tile for 80 ms, once", async () => {
    show(PY)
    fire(tileOf("PYG-1"), "pointerover")
    await wait(79)
    expect(gates.prefetch).not.toHaveBeenCalled()
    await wait(1)
    expect(gates.prefetch).toHaveBeenCalledTimes(1)
    expect(gates.prefetch).toHaveBeenCalledWith("PYG-1")
    // The pointer crossing the children of the same tile does not ask again, nor start the wait again.
    fire(tileOf("PYG-1").querySelector(".ab-learn-tname") as Element, "pointerover")
    await wait(500)
    expect(gates.prefetch).toHaveBeenCalledTimes(1)
  })

  it("does not ask when the mouse moves on before 80 ms (or leaves the screen)", async () => {
    show(PY)
    fire(tileOf("PYG-1"), "pointerover")
    await wait(50)
    fire(tileOf("PY-1"), "pointerover")
    await wait(500)
    fire(tileOf("PYG-2"), "pointerover")
    await wait(50)
    fire(screen(), "pointerleave")
    await wait(500)
    expect(gates.prefetch).not.toHaveBeenCalled()
  })

  it("does not wait for a touch to rest (a finger has no hover), but asks the moment a finger or a button goes down", async () => {
    show(PY)
    fire(tileOf("PYG-1"), "pointerover", "touch")
    await wait(500)
    expect(gates.prefetch).not.toHaveBeenCalled()
    fire(tileOf("PYG-1"), "pointerdown", "touch")
    expect(gates.prefetch).toHaveBeenCalledWith("PYG-1")
    fire(tileOf("PYG-2"), "pointerdown", "mouse")
    expect(gates.prefetch).toHaveBeenLastCalledWith("PYG-2")
  })

  it("asks the moment the keyboard arrives on the tile of a gate", () => {
    show(PY)
    act(() => tileOf("PYG-3").focus())
    expect(gates.prefetch).toHaveBeenCalledWith("PYG-3")
  })

  it("asks for the gate that the arrow of the last card leads to", async () => {
    show(LAST_CARD_OF_A)
    const arrow = screen().querySelector<HTMLElement>("a[data-step=next]") as HTMLElement
    fire(arrow, "pointerover")
    await wait(80)
    expect(gates.prefetch).toHaveBeenCalledWith("PYG-1")
  })

  it("asks for nothing for a tile that is not a gate, for a gate that has no document, or for a link that is not an address of the Guide", async () => {
    show(PY)
    fire(tileOf("PY-1"), "pointerdown")
    act(() => tileOf("PY-2").focus())
    fire(tileOf("PY-3"), "pointerover")
    await wait(500)
    expect(gates.prefetch).not.toHaveBeenCalled()
    again(subject("numpy"))
    fire(tileOf("NPG-1"), "pointerdown")
    act(() => tileOf("NPG-2").focus())
    fire(tileOf("NPG-3"), "pointerover")
    await wait(500)
    expect(gates.prefetch).not.toHaveBeenCalled()
    const outside = document.createElement("a")
    outside.setAttribute("href", "https://example.com/#guide/python/PYG-1")
    screen().appendChild(outside)
    fire(outside, "pointerdown")
    expect(gates.prefetch).not.toHaveBeenCalled()
  })

  it("puts one listener of each kind on the root and none on the tiles, and takes the same four away when the screen goes", () => {
    const added: string[] = []
    const removed: string[] = []
    const mark = (el: Element, type: string): string => `${el.tagName.toLowerCase()}.${el.className.split(" ")[0] ?? ""}:${type}`
    const inScreen = (el: Element): boolean => el.matches("main.ab-learn, main.ab-learn *")
    const realAdd = Element.prototype.addEventListener
    const realRemove = Element.prototype.removeEventListener
    const addSpy = vi.spyOn(Element.prototype, "addEventListener").mockImplementation(function (this: Element, type: string, ...rest: unknown[]) {
      if (inScreen(this)) added.push(mark(this, type))
      return (realAdd as (...a: unknown[]) => void).call(this, type, ...rest)
    } as typeof Element.prototype.addEventListener)
    const removeSpy = vi.spyOn(Element.prototype, "removeEventListener").mockImplementation(function (this: Element, type: string, ...rest: unknown[]) {
      removed.push(mark(this, type))
      return (realRemove as (...a: unknown[]) => void).call(this, type, ...rest)
    } as typeof Element.prototype.removeEventListener)
    try {
      show(PY)
      const intent = ["pointerover", "pointerleave", "pointerdown", "focusin"]
      expect(intent.map((type) => added.filter((a) => a === `main.ab-learn:${type}`).length)).toEqual([1, 1, 1, 1])
      expect(added.filter((a) => a.startsWith("a.ab-learn-tile"))).toEqual([])
      act(() => root?.unmount())
      root = null
      expect(intent.map((type) => removed.filter((a) => a === `main.ab-learn:${type}`).length)).toEqual([1, 1, 1, 1])
    } finally {
      addSpy.mockRestore()
      removeSpy.mockRestore()
    }
  })

  it("takes its listeners and its wait away when the screen goes", async () => {
    show(PY)
    const main = screen()
    const tile = tileOf("PYG-1")
    fire(tile, "pointerover")
    act(() => root?.unmount())
    root = null
    await wait(500)
    expect(vi.getTimerCount()).toBe(0)
    // The tree is no longer on the page, but if a listener were left on it, this would still reach it.
    tile.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }))
    expect(main.isConnected).toBe(false)
    expect(gates.prefetch).not.toHaveBeenCalled()
  })
})

describe("the screen going away", () => {
  it("stops a curtain that is waiting: it is taken away, nothing is put on the screen, no timer is left", async () => {
    const slow = deferred()
    gates.ready.mockReturnValueOnce(slow.promise)
    show(PY)
    again(GATE1)
    await wait(600)
    expect(curtains()).toHaveLength(1)
    act(() => root?.unmount())
    root = null
    expect(curtains()).toHaveLength(0)
    slow.resolve()
    await wait(5000)
    expect(curtains()).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("stops a curtain that is in its reveal too", async () => {
    show(PY)
    again(GATE1)
    await wait(540)
    act(() => root?.unmount())
    root = null
    expect(curtains()).toHaveLength(0)
    await wait(2000)
    expect(vi.getTimerCount()).toBe(0)
  })
})
