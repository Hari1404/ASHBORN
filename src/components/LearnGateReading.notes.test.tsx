// @vitest-environment jsdom
// The numbered lists of a gate and their margin notes (Packet F3e, src/components/LearnGateReading.tsx, src/data/learn/gates/gateNotes.ts). What these tests hold: a note is drawn inside the constraint that owns it, in Step 2 only; a list watches its steps with ONE observer and gives a step the class "in" the first time it is seen, once; only the numbered lists of Step 2 of gates 2 to 8 are watched (the answer, a list inside a list item and the gates 1, 9, 10 and 11 are not); a list stays unarmed (data-armed absent, so the sheets draw every step as it ends) when the person wants less motion or the browser has no observer; the stamps of gate 4 bring their one filter and no other gate does.
// The observer and matchMedia are replaced by ones the test drives, because jsdom has neither.
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { GateDoc } from "@/data/learn/gates/gateDoc"
import LearnGateReading from "./LearnGateReading"

class FakeObserver {
  static all: FakeObserver[] = []
  observed = new Set<Element>()
  disconnected = false
  cb: (entries: { target: Element; isIntersecting: boolean }[]) => void
  options: IntersectionObserverInit | undefined
  constructor(cb: (entries: { target: Element; isIntersecting: boolean }[]) => void, options?: IntersectionObserverInit) {
    this.cb = cb
    this.options = options
    FakeObserver.all.push(this)
  }
  observe(el: Element): void {
    this.observed.add(el)
  }
  unobserve(el: Element): void {
    this.observed.delete(el)
  }
  disconnect(): void {
    this.disconnected = true
    this.observed.clear()
  }
}

const bold = (t: string) => ({ b: [t] })
function docFor(tag: string): GateDoc {
  return {
    tag,
    region: "python/B",
    title: "A gate",
    seedMinutes: 60,
    uses: [],
    pulls: [],
    step1: [{ t: "p", x: ["Today's task."] }],
    step2: {
      title: "The gate",
      blocks: [
        { t: "p", x: ["Constraints:"] },
        {
          t: "ol",
          li: [{ x: [bold("One line in."), " Read one line."] }, { x: [bold("Plain step."), " Nothing to add."] }, { x: [bold("The code."), " Three capitals."] }],
        },
      ],
    },
    answer: [{ t: "ol", li: [{ x: [bold("The code."), " Answer words."] }] }],
  }
}

let root: Root | null = null
let container: HTMLElement | null = null
const realIO = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
const realMatchMedia = window.matchMedia

function setMedia(reduce: boolean): void {
  window.matchMedia = ((q: string) => ({ matches: reduce && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia
}
function show(tag: string, revealed = false): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnGateReading, { doc: docFor(tag), revealed, onToggle: () => {}, step1Answer: null })))
}
const stepList = (): HTMLOListElement => {
  const ol = container?.querySelector<HTMLOListElement>(".ab-gate-sec:not(.ab-gate-ans) ol")
  if (ol === null || ol === undefined) throw new Error("no list in Step 2")
  return ol
}
const observerOf = (ol: Element): FakeObserver => {
  const io = FakeObserver.all.find((o) => o.observed.has(ol.children[0] as Element))
  if (io === undefined) throw new Error("no observer watches this list")
  return io
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  FakeObserver.all = []
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = FakeObserver
  setMedia(false)
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = realIO
  window.matchMedia = realMatchMedia
})

describe("the margin notes in a gate", () => {
  it("are drawn inside the constraint that owns them, with their words, look and turn", () => {
    show("PYG-2")
    const notes = [...stepList().querySelectorAll<HTMLElement>(".ab-gate-note")]
    expect(notes.map((n) => n.textContent)).toEqual(["no prompt text!", "always CAPITALS"])
    expect(notes.map((n) => n.parentElement?.tagName)).toEqual(["LI", "LI"])
    expect(notes.map((n) => n.getAttribute("data-note"))).toEqual(["hand", "hand"])
    expect(notes.map((n) => n.style.getPropertyValue("--ab-gp-r"))).toEqual(["-3deg", "2deg"])
    expect(stepList().children[1]?.querySelector(".ab-gate-note")).toBeNull()
  })
  it("are in Step 2 only: a list in the answer with the same bold words gets none", () => {
    show("PYG-2", true)
    const answer = container?.querySelector(".ab-gate-answer")
    expect(answer?.querySelector("ol")).not.toBeNull()
    expect(answer?.querySelector(".ab-gate-note")).toBeNull()
  })
  it("are not drawn for a gate that has none (gate 3)", () => {
    show("PYG-3")
    expect(container?.querySelector(".ab-gate-note")).toBeNull()
  })
  it("bring the one rough filter of the stamps for gate 4 and for no other gate", () => {
    show("PYG-4")
    expect(container?.querySelectorAll("svg.ab-gate-rough filter#ab-gate-rough").length).toBe(1)
    act(() => root?.unmount())
    container?.remove()
    for (const tag of ["PYG-2", "PYG-3", "PYG-5", "PYG-8"]) {
      show(tag)
      expect(container?.querySelector(".ab-gate-rough"), tag).toBeNull()
      act(() => root?.unmount())
      container?.remove()
    }
  })
})

describe("a numbered list that watches its steps", () => {
  it("is armed, and one observer watches every step of it", () => {
    show("PYG-3") // armed even where a gate has no notes: the numbers and the lines wake too
    const ol = stepList()
    expect(ol.dataset.armed).toBe("true")
    const io = observerOf(ol)
    expect([...io.observed]).toEqual([...ol.children])
    expect(io.options?.rootMargin).toBe("0px 0px -6% 0px")
  })
  it("gives a step the class in the first time it is seen, stops watching it, and leaves the others alone", () => {
    show("PYG-2")
    const ol = stepList()
    const [a, b, c] = [...ol.children] as HTMLElement[]
    const io = observerOf(ol)
    act(() => io.cb([{ target: a as Element, isIntersecting: true }, { target: b as Element, isIntersecting: false }]))
    expect(a?.classList.contains("in")).toBe(true)
    expect(b?.classList.contains("in")).toBe(false)
    expect(io.observed.has(a as Element)).toBe(false)
    expect(io.observed.has(b as Element)).toBe(true)
    act(() => io.cb([{ target: c as Element, isIntersecting: true }]))
    expect(c?.classList.contains("in")).toBe(true)
    expect(ol.querySelectorAll("li.in").length).toBe(2)
  })
  it("keeps the class in when the page draws again", () => {
    show("PYG-2")
    const ol = stepList()
    const io = observerOf(ol)
    act(() => io.cb([{ target: ol.children[0] as Element, isIntersecting: true }]))
    act(() => root?.render(createElement(LearnGateReading, { doc: docFor("PYG-2"), revealed: false, onToggle: () => {}, step1Answer: null })))
    expect(stepList().children[0]?.classList.contains("in")).toBe(true)
  })
  it("lets go of its observer and its arming when the page goes", () => {
    show("PYG-2")
    const ol = stepList()
    const io = observerOf(ol)
    act(() => root?.unmount())
    root = null
    expect(io.disconnected).toBe(true)
    expect(ol.dataset.armed).toBeUndefined()
  })
})

describe("which lists are watched at all (rule D: no work per element on a long page)", () => {
  it("watches the numbered lists of Step 2 of gates 2 to 8 and nothing else: the answer is not watched", () => {
    show("PYG-2", true)
    const answerList = container?.querySelector(".ab-gate-answer ol")
    expect(answerList).not.toBeNull()
    expect((answerList as HTMLElement).dataset.armed).toBeUndefined()
    expect(FakeObserver.all.every((io) => ![...io.observed].some((el) => answerList?.contains(el)))).toBe(true)
    expect(FakeObserver.all.length).toBe(1) // the one list of Step 2
  })
  it("watches no list at all in the gates that have nothing that wakes (1, 9, 10, 11)", () => {
    for (const tag of ["PYG-1", "PYG-9", "PYG-10", "PYG-11"]) {
      show(tag, true)
      expect(container?.querySelector("ol[data-armed]"), tag).toBeNull()
      act(() => root?.unmount())
      container?.remove()
    }
    expect(FakeObserver.all.length).toBe(0)
  })
  it("does not watch a list that stands inside a list item", () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    const doc = docFor("PYG-2")
    const outer = doc.step2.blocks[1]
    if (outer?.t !== "ol" || outer.li[0] === undefined) throw new Error("test doc")
    outer.li[0].more = [{ t: "ol", li: [{ x: ["inner one"] }, { x: ["inner two"] }] }]
    act(() => root?.render(createElement(LearnGateReading, { doc, revealed: false, onToggle: () => {}, step1Answer: null })))
    const inner = container.querySelector("li ol") as HTMLElement
    expect(inner.dataset.armed).toBeUndefined()
    expect(FakeObserver.all.length).toBe(1)
  })
})

describe("a list that is not armed", () => {
  it("stays unarmed and watches nothing when the person wants less motion", () => {
    setMedia(true)
    show("PYG-2")
    expect(stepList().dataset.armed).toBeUndefined()
    expect(FakeObserver.all.length).toBe(0)
    expect(stepList().querySelectorAll(".ab-gate-note").length).toBe(2) // the notes are still there: the sheets draw them settled
  })
  it("stays unarmed and does not fail when the browser has no observer", () => {
    ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = undefined
    show("PYG-2")
    expect(stepList().dataset.armed).toBeUndefined()
    expect(stepList().querySelectorAll("li").length).toBe(3)
  })
  it("is armed again when matchMedia is not there at all (an old browser) and the observer is", () => {
    ;(window as { matchMedia?: unknown }).matchMedia = undefined
    show("PYG-2")
    expect(stepList().dataset.armed).toBe("true")
  })
})
