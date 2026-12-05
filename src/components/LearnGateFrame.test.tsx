// @vitest-environment jsdom
// The frame of a paper gate (Packet F2, DECISIONS_LEARN.md 19y): the contents list, the progress number and the stamp (src/components/LearnGateFrame.tsx), and the way the page of PYG-10 wires them (LearnItemCard.tsx).
// What is held: the list has its four entries and each names a place that is on the page (data-rail); ONE passive scroll listener on the scroller serves the list and the progress line, it is throttled to one read per frame, it writes ONE custom property on the page, and it is removed when the page goes (rule G of the handoff: no observer, no timer);
// a click takes the page to its entry (smooth, or at once when less motion is asked); the stamp is drawn only for a gate that is passed, says the word of the gate and the day, and is hit on the page (data-fresh) only when the pass happened in this view.
// jsdom has no layout, so the places of the four entries and the height of the scroller are written by the test.
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/components/LearnScene", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("canvas", { id: "scene-stub" }) }
})
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string; effect: string }) => h("h1", { id: "title-stub", "data-effect": p.effect }, p.text) }
})
// Every scene is a stand-in: the page of a gate is what is looked at here, and the scenes of gates 1 and 11 draw on a canvas that jsdom does not have.
vi.mock("@/components/gateScenes/GateScene1", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene2", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene3", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene4", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene5", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene6", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene7", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene8", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene9", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene10", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
vi.mock("@/components/gateScenes/GateScene11", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("div", { id: "gate-scene-stub" }) }
})
const motion = vi.hoisted(() => ({ reduced: true }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))

import { gateRegionKey } from "@/lib/learnLabel"
import { LEARN_INDEX, type LearnFacts } from "@/lib/learnRules"
import type { GuideAddress } from "@/lib/screens"
import type { LearnControls } from "@/lib/useLearnState"
import LearnScreen, { type LearnScreenProps } from "./LearnScreen"
import { GateRail, GateStamp } from "./LearnGateFrame"

let root: Root | null = null
let container: HTMLElement | null = null
const pendingFrames: FrameRequestCallback[] = []

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  motion.reduced = true
  pendingFrames.length = 0
  // The Pass button on the real page measures itself with a ResizeObserver, which jsdom does not have (LearnGatePage.read.test.tsx stubs it the same way).
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback): number => pendingFrames.push(cb))
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  vi.unstubAllGlobals()
})

function flushFrames(): void {
  const run = pendingFrames.splice(0)
  act(() => run.forEach((cb) => cb(0)))
}
function mountInto(node: ReturnType<typeof createElement>): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(node))
}
const q = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const all = <T extends HTMLElement = HTMLElement>(selector: string): T[] => Array.from(container?.querySelectorAll<T>(selector) ?? [])
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null

// A scroller (.ab-learn) holding a page with the four places of the list. tops: where each place is on the screen (at first all far below the window, so none has been reached).
type Fake = { scroller: HTMLElement; page: HTMLElement; setTops: (t: number[]) => void; scrollTo: (n: number) => void }
function fakeScroller(scrollHeight: number, clientHeight: number): Fake {
  const scroller = document.createElement("div")
  scroller.className = "ab-learn"
  const page = document.createElement("div")
  scroller.appendChild(page)
  document.body.appendChild(scroller)
  const state = { scrollTop: 0, tops: [9000, 9100, 9200, 9300] }
  Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => scrollHeight })
  Object.defineProperty(scroller, "clientHeight", { configurable: true, get: () => clientHeight })
  Object.defineProperty(scroller, "scrollTop", { configurable: true, get: () => state.scrollTop, set: (v: number) => void (state.scrollTop = v) })
  scroller.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: clientHeight, width: 0, height: clientHeight, x: 0, y: 0, toJSON: () => ({}) })
  ;["step1", "step2", "answer", "pass"].forEach((key, i) => {
    const el = document.createElement("div")
    el.setAttribute("data-rail", key)
    el.getBoundingClientRect = () => ({ top: state.tops[i] ?? 9000, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    page.appendChild(el)
  })
  const fake: Fake = {
    scroller,
    page,
    setTops: (t) => {
      state.tops = t
    },
    scrollTo: (n) => {
      state.scrollTop = n
      scroller.dispatchEvent(new Event("scroll"))
    },
  }
  return fake
}
function mountRail(fake: Fake, step2Title = "Close enough"): void {
  const ref = createRef<HTMLElement>()
  ;(ref as { current: HTMLElement | null }).current = fake.page
  mountInto(createElement(GateRail, { page: ref, step2Title }))
}
const entries = (): HTMLButtonElement[] => all<HTMLButtonElement>(".ab-gf-ent")
const current = (): number => entries().findIndex((e) => e.dataset.on === "true")

describe("the contents list: what it has", () => {
  it("has four entries with the words of the target, and the second takes the title of the gate's own text", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake, "Close enough")
    expect(entries().map((e) => e.textContent)).toEqual(["Step 1: The small task", "Step 2: Close enough", "The answer", "Pass"])
    expect(q("nav.ab-gf-rail").getAttribute("aria-label")).toBe("On this page")
    expect(entries().every((e) => e.type === "button")).toBe(true)
  })

  it("leaves the contents list open to a screen reader: no aria-hidden, no presentation role, on it or on anything around it", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    const nav = q("nav.ab-gf-rail")
    expect(nav.hasAttribute("aria-hidden")).toBe(false)
    expect(nav.hasAttribute("role")).toBe(false)
    for (let n: Element | null = nav; n && n !== document.body; n = n.parentElement) {
      expect(n.getAttribute("aria-hidden")).not.toBe("true")
      expect(["presentation", "none"]).not.toContain(n.getAttribute("role"))
    }
    expect(entries().every((e) => !e.hasAttribute("aria-hidden") && !e.hasAttribute("tabindex"))).toBe(true)
  })

  it("draws the progress line and the marker as decoration, hidden from a screen reader", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    expect(q(".ab-gf-prog").getAttribute("aria-hidden")).toBe("true")
    expect(has(".ab-gf-prog .ab-gf-line")).toBe(true)
    expect(has(".ab-gf-prog .ab-gf-mark")).toBe(true)
  })

  it("has no current entry before anything has been scrolled to", () => {
    const fake = fakeScroller(3000, 700)
    fake.setTops([400, 1100, 1900, 2700])
    mountRail(fake)
    expect(current()).toBe(-1)
    expect(entries().some((e) => e.hasAttribute("aria-current"))).toBe(false)
  })
})

describe("the contents list: ONE passive scroll listener, no observer, no timer (rule G)", () => {
  it("adds one scroll listener, passive, to the scroller of the page and to nothing else, and removes that same one when the page goes", () => {
    const fake = fakeScroller(3000, 700)
    const observer = vi.fn()
    vi.stubGlobal("IntersectionObserver", observer)
    const addScroller = vi.spyOn(fake.scroller, "addEventListener")
    const removeScroller = vi.spyOn(fake.scroller, "removeEventListener")
    const addWindow = vi.spyOn(window, "addEventListener")
    const addDocument = vi.spyOn(document, "addEventListener")
    mountRail(fake)
    const scrolls = addScroller.mock.calls.filter((c) => c[0] === "scroll")
    expect(scrolls.length).toBe(1)
    expect(scrolls[0]?.[2]).toEqual({ passive: true })
    expect(addWindow.mock.calls.filter((c) => c[0] === "scroll").length).toBe(0)
    expect(addDocument.mock.calls.filter((c) => c[0] === "scroll").length).toBe(0)
    expect(observer).not.toHaveBeenCalled()
    expect(removeScroller.mock.calls.filter((c) => c[0] === "scroll").length).toBe(0)
    act(() => root?.unmount())
    root = null
    const removed = removeScroller.mock.calls.filter((c) => c[0] === "scroll")
    expect(removed.length).toBe(1)
    expect(removed[0]?.[1]).toBe(scrolls[0]?.[1])
  })

  it("reads the page once per frame however many scroll events come, and cancels a read that is waiting when the page goes", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    pendingFrames.length = 0 // the first read of the mount
    fake.scrollTo(100)
    fake.scrollTo(200)
    fake.scrollTo(300)
    expect(pendingFrames.length).toBe(1)
    flushFrames()
    fake.scrollTo(400)
    expect(pendingFrames.length).toBe(1)
    act(() => root?.unmount())
    root = null
    expect(cancelAnimationFrame).toHaveBeenCalled()
  })

  it("writes ONE custom property, --ab-gp-p, on the page: 0 at the top, 1 at the end, and nothing else on the page", () => {
    const fake = fakeScroller(2000, 500) // room 1500
    mountRail(fake)
    expect(fake.page.style.getPropertyValue("--ab-gp-p")).toBe("0.0000")
    fake.scrollTo(750)
    flushFrames()
    expect(fake.page.style.getPropertyValue("--ab-gp-p")).toBe("0.5000")
    fake.scrollTo(1500)
    flushFrames()
    expect(fake.page.style.getPropertyValue("--ab-gp-p")).toBe("1.0000")
    fake.scrollTo(9999)
    flushFrames()
    expect(fake.page.style.getPropertyValue("--ab-gp-p")).toBe("1.0000")
    expect(fake.page.style.length).toBe(1)
    expect(document.documentElement.style.getPropertyValue("--ab-gp-p")).toBe("")
  })

  it("is 0 on a page that is shorter than the window (nothing to scroll)", () => {
    const fake = fakeScroller(500, 700)
    mountRail(fake)
    expect(fake.page.style.getPropertyValue("--ab-gp-p")).toBe("0.0000")
  })
})

describe("the contents list: the current entry follows the scroll", () => {
  it("moves to an entry when its top passes the line (30 percent down the window) and not before", () => {
    const fake = fakeScroller(3000, 700) // the line is at 210
    mountRail(fake)
    fake.setTops([100, 900, 1700, 2600])
    fake.scrollTo(10)
    flushFrames()
    expect(current()).toBe(0)
    fake.setTops([-700, 215, 1000, 1900])
    fake.scrollTo(800)
    flushFrames()
    expect(current()).toBe(0)
    fake.setTops([-700, 205, 1000, 1900])
    fake.scrollTo(805)
    flushFrames()
    expect(current()).toBe(1)
    expect(entries()[1]?.getAttribute("aria-current")).toBe("location")
    expect(entries()[0]?.hasAttribute("aria-current")).toBe(false)
  })

  it("is the last entry, Pass, when the page is at its end, even though that entry never reached the line", () => {
    const fake = fakeScroller(2000, 700) // room 1300
    mountRail(fake)
    fake.setTops([-1500, -900, -300, 450])
    fake.scrollTo(1300)
    flushFrames()
    expect(current()).toBe(3)
  })

  it("goes back to none when the page is scrolled back above the first entry", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    fake.setTops([-100, 700, 1500, 2300])
    fake.scrollTo(400)
    flushFrames()
    expect(current()).toBe(0)
    fake.setTops([400, 1200, 2000, 2800])
    fake.scrollTo(0)
    flushFrames()
    expect(current()).toBe(-1)
  })
  // Checkpoint 14: a mutation check found nothing holding the `room > 0` guard; with it removed a page that cannot scroll counted as "at its end" and the list lit Pass.
  it.each([
    ["shorter than", 500, 700],
    ["exactly as tall as", 700, 700],
  ])("is not at its end when the page is %s the window (nothing to scroll): no entry is current until one has reached the line", (_what, scrollHeight, clientHeight) => {
    const fake = fakeScroller(scrollHeight, clientHeight)
    fake.setTops([420, 560, 640, 700]) // the line is at 210: none has reached it
    mountRail(fake)
    expect(current()).toBe(-1)
    fake.scrollTo(0)
    flushFrames()
    expect(current()).toBe(-1)
    fake.setTops([-100, 560, 640, 700])
    fake.scrollTo(0)
    flushFrames()
    expect(current()).toBe(0)
  })
})

describe("the contents list: a click", () => {
  it("takes the page to the place of that entry, smooth when motion is allowed and at once when less is asked", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    const place = fake.page.querySelector('[data-rail="answer"]') as HTMLElement
    const scrollIntoView = vi.fn()
    place.scrollIntoView = scrollIntoView
    motion.reduced = true
    act(() => entries()[2]?.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: "auto", block: "start" })
    motion.reduced = false
    act(() => entries()[2]?.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: "smooth", block: "start" })
  })

  it("does nothing, and does not fail, for an entry whose place is not on the page", () => {
    const fake = fakeScroller(3000, 700)
    fake.page.querySelector('[data-rail="step2"]')?.remove()
    mountRail(fake)
    expect(() => act(() => entries()[1]?.dispatchEvent(new MouseEvent("click", { bubbles: true })))).not.toThrow()
  })
})

// Checkpoint 14: a click on an entry is remembered until the page has arrived at it and for as long as it stays there (settlePin in gateRail.ts, whose own test is gateRailPin.test.ts). Before this, a click on The answer while it was shut lit Pass: the shut answer is in the last 280 px of the page, the page could only go to its end, and at the end the last entry is current.
describe("the contents list: the entry that was clicked stays current until the page moves away", () => {
  const place = (fake: Fake, key: string): HTMLElement => fake.page.querySelector(`[data-rail="${key}"]`) as HTMLElement
  // A click that takes the page where the test says: what the browser does with scrollIntoView, done by hand.
  function clickGoing(fake: Fake, i: number, key: string, then: () => void): void {
    place(fake, key).scrollIntoView = vi.fn(then)
    act(() => entries()[i]?.dispatchEvent(new MouseEvent("click", { bubbles: true })))
  }
  const END = [-1700, -1100, 330, 730] // the page at its end with the answer shut: the answer is 330 px under the top, it cannot go higher

  it("lights The answer, and not Pass, when the click can only end with the page at its end (the shut answer)", () => {
    const fake = fakeScroller(2000, 700) // room 1300
    mountRail(fake)
    fake.setTops([-1200, -600, 380, 780])
    fake.scrollTo(900)
    flushFrames()
    expect(current()).toBe(1)
    clickGoing(fake, 2, "answer", () => {
      fake.setTops(END)
      fake.scrollTo(1300)
    })
    flushFrames()
    expect(current()).toBe(2)
    fake.scrollTo(1300) // another scroll event at the same place: still The answer
    flushFrames()
    expect(current()).toBe(2)
  })

  it("lets go the moment the page is scrolled up from its end, and Pass is current again when the end is reached by hand", () => {
    const fake = fakeScroller(2000, 700)
    mountRail(fake)
    clickGoing(fake, 2, "answer", () => {
      fake.setTops(END)
      fake.scrollTo(1300)
    })
    flushFrames()
    expect(current()).toBe(2)
    fake.setTops([-1100, -500, 930, 1330])
    fake.scrollTo(700)
    flushFrames()
    expect(current()).toBe(1) // the page rule again: Step 2 is the last whose top has passed the line
    fake.setTops(END)
    fake.scrollTo(1300)
    flushFrames()
    expect(current()).toBe(3)
  })

  it("is current at once when the page is already at its end: no scroll event will come", () => {
    const fake = fakeScroller(2000, 700)
    mountRail(fake)
    fake.setTops(END)
    fake.scrollTo(1300)
    flushFrames()
    expect(current()).toBe(3)
    clickGoing(fake, 2, "answer", () => {}) // the page does not move: it is at its end
    expect(current()).toBe(2)
  })

  it("follows the page rule on the way (no jump to the clicked entry before the page has arrived), then holds at the place", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    clickGoing(fake, 2, "answer", () => {}) // a smooth scroll starts later, with scroll events
    fake.setTops([-300, 400, 1200, 2000])
    fake.scrollTo(500)
    flushFrames()
    expect(current()).toBe(0)
    fake.setTops([-900, -100, 700, 1500])
    fake.scrollTo(1100)
    flushFrames()
    expect(current()).toBe(1)
    fake.setTops([-1700, -900, 0, 800]) // The answer is at its stop (0: jsdom has no scroll-margin-top)
    fake.scrollTo(1900)
    flushFrames()
    expect(current()).toBe(2)
  })

  it("does not keep a place that was reached: a jump to the end right after arriving at Step 2 lights Pass, not Step 2", () => {
    const fake = fakeScroller(3000, 700) // room 2300
    mountRail(fake)
    clickGoing(fake, 1, "step2", () => {
      fake.setTops([-800, 0, 800, 1700])
      fake.scrollTo(1000)
    })
    flushFrames()
    expect(current()).toBe(1)
    fake.setTops([-2100, -1300, -500, 300])
    fake.scrollTo(2300)
    flushFrames()
    expect(current()).toBe(3)
  })

  it("does not let a pin that never arrived (the reader took over the scroll) light an entry that is out of sight at the end", () => {
    const fake = fakeScroller(3000, 700)
    mountRail(fake)
    clickGoing(fake, 1, "step2", () => {}) // the smooth scroll is cut short: nothing moves
    fake.setTops([-2100, -1300, -500, 300]) // the reader scrolls to the end by hand
    fake.scrollTo(2300)
    flushFrames()
    expect(current()).toBe(3)
  })

  it("takes the stop of a place from its scroll-margin-top: at its stop the clicked entry is current even if a later entry has also passed the line", () => {
    const real = window.getComputedStyle.bind(window)
    const spy = vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element, pseudo?: string | null) => (el.hasAttribute("data-rail") ? ({ scrollMarginTop: "44px" } as CSSStyleDeclaration) : real(el, pseudo)))
    try {
      const fake = fakeScroller(3000, 700) // the line is at 210
      mountRail(fake)
      clickGoing(fake, 1, "step2", () => {
        fake.setTops([-900, 44, 150, 400]) // Step 2 is at its stop, the short answer under it has passed the line too
        fake.scrollTo(1000)
      })
      flushFrames()
      expect(current()).toBe(1) // the page rule alone would say The answer
      fake.setTops([-930, 14, 120, 370]) // 30 px further: the pin has let go and the page rule is back
      fake.scrollTo(1030)
      flushFrames()
      expect(current()).toBe(2)
    } finally {
      spy.mockRestore()
    }
  })

  it("takes a stop of 0 for a place that has no scroll-margin-top (the value is not a number)", () => {
    const fake = fakeScroller(3000, 700) // jsdom gives no scroll-margin-top
    mountRail(fake)
    clickGoing(fake, 1, "step2", () => {
      fake.setTops([-900, 0, 150, 400])
      fake.scrollTo(1000)
    })
    flushFrames()
    expect(current()).toBe(1)
  })

  it("is replaced by the next click", () => {
    const fake = fakeScroller(2000, 700)
    mountRail(fake)
    fake.setTops(END)
    fake.scrollTo(1300)
    flushFrames()
    clickGoing(fake, 2, "answer", () => {})
    expect(current()).toBe(2)
    clickGoing(fake, 1, "step2", () => {
      fake.setTops([-800, 0, 800, 1700])
      fake.scrollTo(500)
    })
    flushFrames()
    expect(current()).toBe(1)
    fake.setTops(END)
    fake.scrollTo(1300)
    flushFrames()
    expect(current()).toBe(3)
  })
})

describe("the stamp", () => {
  const stamp = (fresh: boolean): void => mountInto(createElement(GateStamp, { tag: "PYG-10", word: "LEVEL", day: "2 Dec 2026", fresh }))

  it("says the tag, the word of the gate and the day, and is decoration (hidden from a screen reader)", () => {
    stamp(false)
    expect(q(".ab-gf-s1").textContent).toBe("PYG-10")
    expect(q(".ab-gf-s2").textContent).toBe("LEVEL")
    expect(q(".ab-gf-s3").textContent).toBe("2 Dec 2026")
    expect(q("svg.ab-gf-stamp").getAttribute("aria-hidden")).toBe("true")
  })

  it("is hit on the page (data-fresh) only for a pass made in this view", () => {
    stamp(true)
    expect(q("svg.ab-gf-stamp").dataset.fresh).toBe("true")
    act(() => root?.unmount())
    container?.remove()
    stamp(false)
    expect(q("svg.ab-gf-stamp").hasAttribute("data-fresh")).toBe(false)
  })
})

// The page of PYG-10 (the one gate with a look so far), the real Learn screen: the wrap, the list, the stamp.
const regionIds = (key: string): readonly string[] => LEARN_INDEX.regions.get(key)?.itemIds ?? []
function factsOf(passedDay: string | null): LearnFacts {
  const items: LearnFacts["items"] = Object.fromEntries(regionIds("python/J").map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }]))
  return { items, regions: { "python/J": { startedDay: "2026-11-01", gatePassedDay: passedDay } } }
}
function learnOf(facts: LearnFacts): LearnControls {
  return {
    state: { serverNowMs: 1, items: [], regions: [] },
    facts,
    loaded: true,
    busy: false,
    problem: null,
    serverNowMs: () => 1,
    start: vi.fn(async () => ({ ok: true as const })),
    done: vi.fn(async () => ({ ok: true as const })),
    undo: vi.fn(async () => ({ ok: true as const })),
    undoStart: vi.fn(async () => ({ ok: true as const })),
    gatePass: vi.fn(async () => ({ ok: true as const })),
    reload: vi.fn(async () => {}),
  } as LearnControls
}
const address = (item: string): GuideAddress => ({ subject: "python", item })
function show(addr: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnScreen, { address: addr, onProve: vi.fn(), ...more })))
}
function again(addr: GuideAddress, more: Partial<LearnScreenProps> = {}): void {
  act(() => root?.render(createElement(LearnScreen, { address: addr, onProve: vi.fn(), ...more })))
}
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await vi.dynamicImportSettled()
    })
    await act(async () => {
      await Promise.resolve()
    })
  }
}

describe("the page of PYG-10: the wrap, the list and the places it goes to", () => {
  it("wraps the column with the list at its left, and the list's four places are on the page", async () => {
    show(address("PYG-10"), { learn: learnOf(factsOf(null)) })
    await settle()
    const wrap = q(".ab-learn-gwrap")
    expect(Array.from(wrap.children).map((c) => c.className)).toEqual(["ab-gf-prog", "ab-gf-rail", "ab-learn-gcol"])
    expect(entries().map((e) => e.textContent)).toEqual(["Step 1: The small task", expect.stringMatching(/^Step 2: .+/), "The answer", "Pass"])
    const keys = all("[data-rail]").map((e) => e.getAttribute("data-rail"))
    expect(keys).toEqual(["step1", "step2", "answer", "pass"])
    expect(q('.ab-learn-cfoot[data-rail="pass"]')).toBe(q(".ab-learn-cfoot"))
    // the title of Step 2 in the list is the title on the page
    expect(entries()[1]?.textContent).toBe("Step 2: " + (q('[data-rail="step2"]').textContent ?? "").replace(/^Step 2/i, "").trim())
  })

  it("puts the word of the gate in the stamp: LEVEL, and PROVEN belongs to gate 11", async () => {
    show(address("PYG-10"), { learn: learnOf(factsOf("2026-12-02")) })
    await settle()
    expect(q(".ab-gf-s2").textContent).toBe("LEVEL")
    expect(q(".ab-gf-s1").textContent).toBe("PYG-10")
  })
})

describe("the page of PYG-10: the stamp comes only with a pass", () => {
  it("has no stamp for a gate that is ready, and none for a gate that is locked", async () => {
    show(address("PYG-10"), { learn: learnOf(factsOf(null)) })
    await settle()
    expect(has(".ab-gf-stamp")).toBe(false)
    again(address("PYG-10"), { learn: learnOf({ items: {}, regions: {} }) })
    await settle()
    expect(has(".ab-gf-stamp")).toBe(false)
  })

  it("has the stamp at rest, with the day of the pass, for a gate that was already passed when the page opened", async () => {
    show(address("PYG-10"), { learn: learnOf(factsOf("2026-12-02")) })
    await settle()
    expect(has(".ab-learn-cfoot > svg.ab-gf-stamp")).toBe(true)
    expect(q(".ab-gf-s3").textContent).toBe("2 Dec 2026")
    expect(q("svg.ab-gf-stamp").hasAttribute("data-fresh")).toBe(false)
  })

  it("hits the stamp on the page (data-fresh) when the gate is passed while the page is open", async () => {
    show(address("PYG-10"), { learn: learnOf(factsOf(null)) })
    await settle()
    expect(has(".ab-gf-stamp")).toBe(false)
    again(address("PYG-10"), { learn: learnOf(factsOf("2026-12-02")) })
    await settle()
    expect(q("svg.ab-gf-stamp").dataset.fresh).toBe("true")
    expect(q(".ab-gf-s3").textContent).toBe("2 Dec 2026")
  })
})

// Packet F3: all eleven Python gates have the paper look (before it only PYG-10 had, and PYG-1 was the plain dark-tile gate). The word of each stamp is the WD table of the target file.
const PAPER_GATES: ReadonlyArray<readonly [string, string]> = [
  ["PYG-1", "PASSED"],
  ["PYG-2", "BADGED"],
  ["PYG-3", "ROUTED"],
  ["PYG-4", "JUDGED"],
  ["PYG-5", "DATED"],
  ["PYG-6", "PAIRED"],
  ["PYG-7", "SERVED"],
  ["PYG-8", "FIXED"],
  ["PYG-9", "SHIPPED"],
  ["PYG-10", "LEVEL"],
  ["PYG-11", "PROVEN"],
]
// The region of a gate comes from the content, not from a table in this test: its items are all done, the gate is passed on the day given (or not passed).
function gateFactsOf(tag: string, passedDay: string | null): LearnFacts {
  const key = gateRegionKey(tag)
  if (key === null) throw new Error("no region for " + tag)
  const items: LearnFacts["items"] = Object.fromEntries(regionIds(key).map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }]))
  return { items, regions: { [key]: { startedDay: "2026-11-01", gatePassedDay: passedDay } } }
}

describe("every gate has the paper look: the wrap, the hero, the bar with the back button only, the list of four, the stamp only after a pass", () => {
  it("has all eleven gates of Python in the table of this test (a twelfth gate with a look would need a line here)", () => {
    expect(PAPER_GATES.map(([tag]) => tag)).toEqual(Array.from({ length: 11 }, (_, i) => "PYG-" + (i + 1)))
    PAPER_GATES.forEach(([tag]) => expect(gateRegionKey(tag)).not.toBeNull())
  })

  it.each(PAPER_GATES)("%s: wraps the column with the progress line and the list, heads it with the hero, and keeps the bar to the back button", async (tag) => {
    show(address(tag), { learn: learnOf(gateFactsOf(tag, null)) })
    await settle()
    expect(q(".ab-learn-gpage").dataset.look).toBe("paper")
    expect(Array.from(q(".ab-learn-gwrap").children).map((c) => c.className)).toEqual(["ab-gf-prog", "ab-gf-rail", "ab-learn-gcol"])
    expect(entries().map((e) => e.textContent)).toEqual(["Step 1: The small task", expect.stringMatching(/^Step 2: .+/), "The answer", "Pass"])
    expect(all("[data-rail]").map((e) => e.getAttribute("data-rail"))).toEqual(["step1", "step2", "answer", "pass"])
    expect(has(".ab-learn-ghead > .ab-gh")).toBe(true)
    expect(q(".ab-gh-eye .ab-gh-tag").textContent).toBe(tag)
    expect(q(".ab-gh-title").textContent).not.toBe("")
    expect(has(".ab-learn-ctitle")).toBe(false) // the dark title tile is gone
    expect(has("#title-stub")).toBe(false)
    expect(Array.from(q(".ab-learn-cardbar").children).map((c) => c.className)).toEqual(["ab-learn-back", "ab-learn-sp"]) // no arrows
    expect(has("a[data-step]")).toBe(false)
  })

  it.each(PAPER_GATES)("%s: has no stamp while the gate is ready or locked, and the stamp with its own word, its tag and the day once it is passed", async (tag, word) => {
    show(address(tag), { learn: learnOf(gateFactsOf(tag, null)) })
    await settle()
    expect(has(".ab-gf-stamp")).toBe(false)
    again(address(tag), { learn: learnOf({ items: {}, regions: {} }) })
    await settle()
    expect(has(".ab-gf-stamp")).toBe(false)
    again(address(tag), { learn: learnOf(gateFactsOf(tag, "2026-12-02")) })
    await settle()
    expect(has(".ab-learn-cfoot > svg.ab-gf-stamp")).toBe(true)
    expect(q(".ab-gf-s2").textContent).toBe(word)
    expect(q(".ab-gf-s1").textContent).toBe(tag)
    expect(q(".ab-gf-s3").textContent).toBe("2 Dec 2026")
  })

  it("gives no two gates the same stamp word", () => {
    expect(new Set(PAPER_GATES.map(([, word]) => word)).size).toBe(PAPER_GATES.length)
  })
})
