// @vitest-environment jsdom
// Packet F3f, chunk 2 (the plan, O1 and O5): getting the page of a gate READY ahead of time, so that the curtain (src/lib/gateCurtain.ts) can put it on the screen in one go.
// What is held: LearnGatePage.ready(tag) loads the text, the reading page, the hero, the frame and the scene of THAT gate and nothing of another gate, and it never rejects; after it the FIRST render of the page already draws the hero, the scene, the column, the rail and the stamp (nothing pops in one piece after another);
// a page that is drawn before its pieces have come still arrives the old way (a loading line first); a piece that is mounted is never swapped for another component type (a scene that runs is not remounted when the page draws again);
// LearnGatePage.prefetch(tag) (a press is near) loads the text and the shared pieces (reading, hero, frame) but NOT the scene, and nothing on data-saver; both do nothing, and never throw, for a tag that has no document.
// Every test works on its OWN fresh set of modules (vi.resetModules + vi.doMock), so no test depends on what an earlier one loaded. The scenes are stand-ins that note when their module is loaded and when one is mounted (the scenes of gates 1 and 11 draw on a canvas that jsdom does not have); the reading page, the hero and the frame are the real ones, with a note when their module is loaded.
import { act, createElement, createRef } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { GateCard } from "@/lib/learnCard"
import type { LearnFacts } from "@/lib/learnRules"
import { LEARN_INDEX } from "@/lib/learnRules"

const seen = vi.hoisted(() => ({ loaded: [] as string[], mounted: [] as string[], readingFails: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => true }))

type Fixture = {
  LearnGatePage: typeof import("./LearnItemCard").LearnGatePage
  docs: typeof import("@/lib/learnGateDoc")
  gateCard: typeof import("@/lib/learnCard").gateCard
}

let root: Root | null = null
let container: HTMLElement | null = null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // The Pass button on the real page measures itself with a ResizeObserver, which jsdom does not have; the contents list asks for frames (the frames are never run here: this file looks at what is DRAWN, not at the scroll).
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal("requestAnimationFrame", (): number => 1)
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  Reflect.deleteProperty(navigator, "connection")
  vi.unstubAllGlobals()
})

// A new set of modules: the pieces of the gate page are loaded again, and what they note starts empty.
async function fresh(): Promise<Fixture> {
  vi.resetModules()
  seen.loaded.length = 0
  seen.mounted.length = 0
  seen.readingFails = false
  for (let n = 1; n <= 11; n++) {
    vi.doMock(`@/components/gateScenes/GateScene${n}`, async () => {
      const { createElement: h, useEffect } = await import("react")
      seen.loaded.push("scene " + n)
      function StandIn() {
        useEffect(() => {
          seen.mounted.push("scene " + n)
        }, [])
        return h("div", { id: "gate-scene-stub", "data-n": String(n) })
      }
      return { default: StandIn }
    })
  }
  const noted =
    (name: string) =>
    async (importOriginal: () => Promise<unknown>): Promise<unknown> => {
      if (name === "reading" && seen.readingFails) throw new Error("the reading page did not come")
      seen.loaded.push(name)
      return importOriginal()
    }
  vi.doMock("@/components/LearnGateReading", noted("reading"))
  vi.doMock("@/components/LearnGateHero", noted("hero"))
  vi.doMock("@/components/LearnGateFrame", noted("frame"))
  const card = await import("./LearnItemCard")
  const docs = await import("@/lib/learnGateDoc")
  const cards = await import("@/lib/learnCard")
  return { LearnGatePage: card.LearnGatePage, docs, gateCard: cards.gateCard }
}

const LEARN = { ready: true, problem: null, onPass: async () => ({ ok: true as const }) }
const sorted = (): string[] => [...seen.loaded].sort()

function doneFacts(ids: readonly string[], passedDay: string | null): LearnFacts {
  return {
    items: Object.fromEntries(ids.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])),
    regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: passedDay } },
  }
}
function gateOf(f: Fixture, tag: string, passedDay: string | null = null): GateCard {
  const ids = LEARN_INDEX.regions.get("python/A")?.itemIds ?? []
  const found = f.gateCard("python", tag, undefined, doneFacts(ids, passedDay))
  if (found === null) throw new Error("no gate " + tag)
  return found
}
function draw(f: Fixture, gate: GateCard, create = false): void {
  if (create) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  // A new props object every time, so the page really draws again.
  act(() => root?.render(createElement(f.LearnGatePage, { gate, backRef: createRef<HTMLAnchorElement>(), learn: { ...LEARN } })))
}
// The modules come from dynamic imports, then React gets its turn: wait for both, as a person's phone would. The page asks for its pieces in steps (the text, then the pieces that the text lets it draw), so ONE round can end before the last piece is here: go round six times (Packet F3f: with one round this file failed "arrives the old way" in 7 of 12 runs when the machine was busy, 2 of 6 on a quiet one).
async function flush(): Promise<void> {
  for (let round = 0; round < 6; round++) {
    await act(async () => {
      await vi.dynamicImportSettled()
    })
    await act(async () => {
      await Promise.resolve()
    })
  }
}
const q = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null

describe("LearnGatePage.ready: everything the page needs, in parallel, of THIS gate only", () => {
  it("loads the text, the reading page, the hero, the frame and the scene of the gate, and no other scene", async () => {
    const f = await fresh()
    expect(f.docs.gateDocLoaded("PYG-3")).toBeNull()
    expect(seen.loaded).toEqual([])
    await f.LearnGatePage.ready("PYG-3")
    expect(f.docs.gateDocLoaded("PYG-3")).not.toBeNull()
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 3"])
    expect(f.docs.gateDocLoaded("PYG-4")).toBeNull()
  })

  it("loads the next gate's scene only when that gate is asked for, and each shared piece once", async () => {
    const f = await fresh()
    await f.LearnGatePage.ready("PYG-3")
    await f.LearnGatePage.ready("PYG-4")
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 3", "scene 4"])
    await f.LearnGatePage.ready("PYG-3")
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 3", "scene 4"])
  })

  it("draws the whole page in the FIRST render once it is ready: the hero, the scene, the column and the rail, no loading line, nothing to wait for", async () => {
    const f = await fresh()
    await f.LearnGatePage.ready("PYG-3")
    draw(f, gateOf(f, "PYG-3"), true)
    // No flush here on purpose: everything must be on the page after the one synchronous render.
    expect(q(".ab-learn-gpage").dataset.read).toBe("ready")
    expect(has(".ab-learn-gwait")).toBe(false)
    expect(has(".ab-gh .ab-gh-title")).toBe(true)
    expect(q("#gate-scene-stub").dataset.n).toBe("3")
    expect(q(".ab-gate").dataset.gate).toBe("PYG-3")
    expect(has(".ab-gf-rail")).toBe(true)
    expect(seen.mounted).toEqual(["scene 3"])
  })

  it("draws the stamp of a gate that is passed in the first render too", async () => {
    const f = await fresh()
    await f.LearnGatePage.ready("PYG-1")
    draw(f, gateOf(f, "PYG-1", "2026-11-03"), true)
    expect(has("svg.ab-gf-stamp")).toBe(true)
    expect(has(".ab-gh .ab-gh-title")).toBe(true)
    expect(q("#gate-scene-stub").dataset.n).toBe("1")
  })

  it("still loads when the connection wants to save data: a press is a press", async () => {
    const f = await fresh()
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true })
    await f.LearnGatePage.ready("PYG-5")
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 5"])
    expect(f.docs.gateDocLoaded("PYG-5")).not.toBeNull()
  })

  it("does nothing, and does not reject, for a tag that has no document", async () => {
    const f = await fresh()
    expect(f.docs.hasGateDoc("NPG-1")).toBe(false)
    await expect(f.LearnGatePage.ready("NPG-1")).resolves.toBeUndefined()
    expect(seen.loaded).toEqual([])
  })

  it("never rejects when a piece does not come, keeps the pieces that did, and tries the failed one again the next time", async () => {
    const f = await fresh()
    seen.readingFails = true
    await expect(f.LearnGatePage.ready("PYG-3")).resolves.toBeUndefined()
    expect(sorted()).toEqual(["frame", "hero", "scene 3"])
    expect(f.docs.gateDocLoaded("PYG-3")).not.toBeNull()
    seen.readingFails = false
    await expect(f.LearnGatePage.ready("PYG-3")).resolves.toBeUndefined()
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 3"])
  })
})

describe("a page that is drawn before its pieces are here, and the pieces that stay", () => {
  it("arrives the old way: the loading line in the first render, the pieces after", async () => {
    const f = await fresh()
    draw(f, gateOf(f, "PYG-3"), true)
    expect(q(".ab-learn-gpage").dataset.read).toBe("loading")
    expect(q(".ab-learn-gwait").textContent).toBe("Loading the gate\u2026")
    expect(has(".ab-gh .ab-gh-title")).toBe(false)
    expect(has("#gate-scene-stub")).toBe(false)
    await flush()
    expect(q(".ab-learn-gpage").dataset.read).toBe("ready")
    expect(has(".ab-gh .ab-gh-title")).toBe(true)
    expect(q("#gate-scene-stub").dataset.n).toBe("3")
    expect(has(".ab-gate")).toBe(true)
  })

  it("does not swap a scene that is mounted for another component when the page draws again (lazy path)", async () => {
    const f = await fresh()
    draw(f, gateOf(f, "PYG-1"), true)
    await flush()
    const scene = q("#gate-scene-stub")
    expect(seen.mounted).toEqual(["scene 1"])
    // Now the unit is loaded: a unit that was mounted before that must keep drawing what it drew.
    await f.LearnGatePage.ready("PYG-1")
    draw(f, gateOf(f, "PYG-1"))
    // PYG-1 is the gate of python/A, the region these facts are about. The scene gets a NEW state here (the gate is passed while the page is open) while its unit is loaded by now. What is held is the result: the same node, mounted once. (Measured 6 Dec 2026: React 19.2 keeps the node even when a lazy element is replaced by the component it resolved to, so the once-per-mount rule of unit() is a second safety and this test guards the RESULT against a change of React or of unit().)
    draw(f, gateOf(f, "PYG-1", "2026-11-03"))
    await flush()
    expect(q("#gate-scene-stub")).toBe(scene)
    expect(seen.mounted).toEqual(["scene 1"])
  })

  it("does not remount a scene that is mounted when the page draws again (ready path)", async () => {
    const f = await fresh()
    await f.LearnGatePage.ready("PYG-1")
    draw(f, gateOf(f, "PYG-1"), true)
    const scene = q("#gate-scene-stub")
    draw(f, gateOf(f, "PYG-1"))
    draw(f, gateOf(f, "PYG-1", "2026-11-03"))
    await flush()
    expect(q("#gate-scene-stub")).toBe(scene)
    expect(seen.mounted).toEqual(["scene 1"])
  })
})

describe("LearnGatePage.prefetch: a press is near", () => {
  it("loads the text and the pieces every gate shares, but NOT the scene (opening gate 3 downloads nothing of gate 4)", async () => {
    const f = await fresh()
    f.LearnGatePage.prefetch("PYG-6")
    await flush()
    expect(f.docs.gateDocLoaded("PYG-6")).not.toBeNull()
    expect(sorted()).toEqual(["frame", "hero", "reading"])
  })

  it("makes the later ready of the same gate load only what is left: the scene", async () => {
    const f = await fresh()
    f.LearnGatePage.prefetch("PYG-6")
    await flush()
    await f.LearnGatePage.ready("PYG-6")
    expect(sorted()).toEqual(["frame", "hero", "reading", "scene 6"])
  })

  it("loads nothing when the connection wants to save data", async () => {
    const f = await fresh()
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true })
    f.LearnGatePage.prefetch("PYG-6")
    await flush()
    expect(f.docs.gateDocLoaded("PYG-6")).toBeNull()
    expect(seen.loaded).toEqual([])
  })

  it("does nothing, and does not throw, for no tag and for a tag that has no document", async () => {
    const f = await fresh()
    expect(() => f.LearnGatePage.prefetch(null)).not.toThrow()
    expect(() => f.LearnGatePage.prefetch("NPG-1")).not.toThrow()
    await flush()
    expect(seen.loaded).toEqual([])
  })

  it("never lets a failed piece show on the screen", async () => {
    const f = await fresh()
    seen.readingFails = true
    expect(() => f.LearnGatePage.prefetch("PYG-6")).not.toThrow()
    await flush()
    expect(sorted()).toEqual(["frame", "hero"])
  })
})
