// @vitest-environment jsdom
// "PAPER" in three places that must say the same for EVERY gate (Packet F3f, DECISIONS_LEARN.md 19ab): the curtain (src/lib/gateCurtain.ts) and the still picture behind the paper (src/components/LearnScreen.tsx) both take it from hasGateDoc (src/lib/learnGateDoc.ts), and the page takes its paper look from
// GATE_LOOKS (src/components/LearnItemCard.tsx). Those are two tables. If a gate had a document and no look, the curtain would open over a page that stays dark (paper colour, then a dark page), and the scene behind it would stand still for nothing; if a gate had a look and no document, it could never be opened.
// Here the real Learn screen is drawn on every gate of the index (real documents, jsdom; the moving picture and the big title are stand-ins) and the three answers are compared, in both directions. Reduced motion is on, so no curtain is played: only what the page IS is looked at.
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/components/LearnScene", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { scene: string; lite?: number }) => h("canvas", { id: "scene-stub", "data-lite": p.lite === undefined ? "" : String(p.lite) }) }
})
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string }) => h("h1", { id: "title-stub" }, p.text) }
})
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => true }))

import { curtainWay, placeKind } from "@/lib/gateCurtain"
import { GATE_DOC_TAGS, hasGateDoc, resetGateDocCache } from "@/lib/learnGateDoc"
import { LEARN_INDEX, type LearnFacts } from "@/lib/learnRules"
import { gateTagMap, resolveGuideAddress } from "@/lib/learnView"
import type { LearnControls } from "@/lib/useLearnState"
import LearnScreen from "./LearnScreen"

let root: Root | null = null
let container: HTMLElement | null = null

// Every item of every region is done, so every gate is open (the page of a locked gate is the same page; this only keeps the facts short).
const FACTS: LearnFacts = {
  items: Object.fromEntries([...LEARN_INDEX.regions.values()].flatMap((at) => at.itemIds.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }]))),
  regions: Object.fromEntries([...LEARN_INDEX.regions.keys()].map((key) => [key, { startedDay: "2026-11-01", gatePassedDay: null }])),
}
const ok = async () => ({ ok: true as const })
const LEARN = {
  state: { serverNowMs: 1, items: [], regions: [] },
  facts: FACTS,
  loaded: true,
  busy: false,
  problem: null,
  serverNowMs: () => 1,
  start: ok,
  done: ok,
  undo: ok,
  undoStart: ok,
  gatePass: ok,
  reload: async () => {},
} as LearnControls

// The text comes from a dynamic import and the page from the pieces it asks for in steps: go round several times, as a phone would (see the same helper in LearnGatePage.ready.test.tsx).
async function settle(): Promise<void> {
  for (let round = 0; round < 6; round++) {
    await act(async () => {
      await vi.dynamicImportSettled()
    })
    await act(async () => {
      await Promise.resolve()
    })
  }
}

const GATES: [string, string][] = [...gateTagMap(LEARN_INDEX).byTag.entries()].map(([tag, region]) => [tag, region.split("/")[0] as string])

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  resetGateDocCache()
  window.location.hash = ""
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  window.location.hash = ""
})

describe("paper: the gates of the index and the gates that have a document", () => {
  it("has a document for at least the eleven gates of Python, and no document for a tag that is not a gate of the index", () => {
    expect(GATE_DOC_TAGS.length).toBeGreaterThanOrEqual(11)
    expect(GATES.length).toBeGreaterThanOrEqual(11)
    for (const tag of GATE_DOC_TAGS) expect(gateTagMap(LEARN_INDEX).byTag.has(tag), tag).toBe(true)
  })
})

describe("paper: the curtain, the still picture and the page say the same for every gate", () => {
  it.each(GATES)("%s: has a document <=> the curtain calls it paper <=> the page draws the paper look <=> the picture behind it stands still", async (tag, subject) => {
    const paper = hasGateDoc(tag)
    const gate = resolveGuideAddress({ subject, item: tag })
    expect(gate.view).toBe("subject")
    expect(gate.view === "subject" ? gate.item : null).toBe(tag) // the address reaches the gate itself, it is not turned into another place
    const subjectPage = resolveGuideAddress({ subject, item: null })

    // The curtain: what the rule says about this place and about the two changes that matter.
    expect(placeKind(gate, hasGateDoc)).toBe(paper ? "paper" : "dark")
    expect(curtainWay(subjectPage, gate, hasGateDoc)).toBe(paper ? "open" : null)
    expect(curtainWay(gate, subjectPage, hasGateDoc)).toBe(paper ? "close" : null)

    // The page: what the real screen draws, and the level of the picture behind it.
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root?.render(createElement(LearnScreen, { address: { subject, item: tag }, onProve: vi.fn(), learn: LEARN })))
    await settle()
    const page = container.querySelector<HTMLElement>(".ab-learn-page")
    expect(page, "the page of " + tag).not.toBeNull()
    expect(page?.dataset.card).toBe(tag)
    expect(page?.dataset.look ?? "dark").toBe(paper ? "paper" : "dark")
    expect(page?.classList.contains("ab-learn-gpage")).toBe(paper)
    // Only a paper place stills the picture (level 2). On a dark place the screen gives the picture no level of its own (the stub shows an empty word), and a touch screen's own level 1 is not level 2.
    expect(container.querySelector<HTMLElement>("#scene-stub")?.dataset.lite === "2").toBe(paper)
  })
})
