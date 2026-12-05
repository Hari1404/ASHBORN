// @vitest-environment jsdom
// The head of a gate page with the paper look (Packet F2 and F3, src/components/LearnGateHero.tsx, DECISIONS_LEARN.md 19y and 19z). Until Packet F3 it had no test of its own: the page tests only looked at it from the outside.
// Held: the eyebrow (badge when the gate has one, the region, the name of the region and the tag, with real spaces between them), the title (one span per word, the index of each word as a custom property, the words kept apart by real spaces), the "Uses" chips (the item ids of the document as links, shown ONCE; the words of the region as outlined chips; a word that is an item id is not shown a second time),
// the text of a word chip inside ONE inner span (the spaces at the edges of a text next to a <code> are lost in a flex chip otherwise: "therandommodule", "importPY-31", found 5 Dec 2026), and what shows while the document is on its way (doc is null).
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { GateDoc } from "@/data/learn/gates/gateDoc"
import { gateCard, type CardUse, type GateCard } from "@/lib/learnCard"
import LearnGateHero from "./LearnGateHero"

let root: Root | null = null
let container: HTMLElement | null = null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
})

function card(tag: string, subject: "python" | "numpy" = "python"): GateCard {
  const found = gateCard(subject, tag)
  if (found === null) throw new Error("no gate " + tag)
  return found
}
// A document with only what the hero reads (region, uses); the rest is empty on purpose.
function docOf(tag: string, region: string, uses: string[]): GateDoc {
  return { tag, region, title: "x", seedMinutes: 1, uses, pulls: [], step1: [], step2: { title: "", blocks: [] }, answer: [] }
}
function hero(gate: GateCard, doc: GateDoc | null, title: string, badge = ""): void {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(LearnGateHero, { gate, doc, title, badge })))
}
const q = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}
const all = <T extends HTMLElement = HTMLElement>(selector: string): T[] => Array.from(container?.querySelectorAll<T>(selector) ?? [])
const has = (selector: string): boolean => (container?.querySelector(selector) ?? null) !== null

describe("the eyebrow", () => {
  it("says the region, the name of the region and the tag, with a real space between the region and the rest, and draws no badge for a gate that has none", () => {
    hero(card("PYG-11"), docOf("PYG-11", "python/K", ["PY-42"]), "Estimate pi")
    expect(q(".ab-gh-eye").textContent).toBe("python/K Randomness: hard gate (PYG-11)")
    expect(q(".ab-gh-reg").textContent).toBe("python/K")
    expect(q(".ab-gh-tag").textContent).toBe("PYG-11")
    expect(has(".ab-gh-badge")).toBe(false)
  })

  it("puts the badge first, with a real space after it, when the gate has one (PYG-10: ±1e-9)", () => {
    hero(card("PYG-10"), docOf("PYG-10", "python/J", ["PY-39"]), "Close enough", "\u00b11e-9")
    expect(q(".ab-gh-badge").textContent).toBe("\u00b11e-9")
    expect(q(".ab-gh-eye").textContent).toBe("\u00b11e-9 python/J Numbers on a computer: hard gate (PYG-10)")
  })

  it("is a header named for a screen reader, with the title as its heading", () => {
    hero(card("PYG-1"), docOf("PYG-1", "python/A", []), "Parking meter")
    expect(q("header.ab-gh").getAttribute("aria-label")).toBe("This gate")
    expect(q("h1.ab-gh-title").textContent).toBe("Parking meter")
    expect(all("h1")).toHaveLength(1)
  })

  it("falls back to the key of the region while the document is on its way (doc is null)", () => {
    hero(card("PYG-11"), null, "Estimate pi")
    expect(q(".ab-gh-reg").textContent).toBe("python/K")
  })
})

describe("the title", () => {
  it("is one span per word, each with its index, and the words are kept apart by real spaces", () => {
    hero(card("PYG-9"), docOf("PYG-9", "python/I", []), "Share a project that rebuilds")
    const words = all(".ab-gh-title > .ab-gh-w")
    expect(words.map((w) => w.textContent)).toEqual(["Share", "a", "project", "that", "rebuilds"])
    expect(words.map((w) => w.style.getPropertyValue("--ab-gh-i"))).toEqual(["0", "1", "2", "3", "4"])
    expect(q(".ab-gh-title").textContent).toBe("Share a project that rebuilds")
  })

  it("is plain words: a word span holds its text and nothing else (no per-letter spans)", () => {
    hero(card("PYG-3"), docOf("PYG-3", "python/C", []), "Shuttle fare desk")
    all(".ab-gh-w").forEach((w) => expect(w.children).toHaveLength(0))
  })

  it("ignores extra spaces in the title", () => {
    hero(card("PYG-3"), docOf("PYG-3", "python/C", []), "  Shuttle   fare  ")
    expect(all(".ab-gh-w").map((w) => w.textContent)).toEqual(["Shuttle", "fare"])
    expect(q(".ab-gh-title").textContent).toBe("Shuttle fare")
  })
})

describe("what the gate uses", () => {
  it("shows the item ids of the document as links to their items, once each, and the words of the region as outlined chips", () => {
    hero(card("PYG-3"), docOf("PYG-3", "python/C", ["PY-10", "PY-11", "PY-12"]), "Shuttle fare desk")
    expect(q(".ab-gh-cap").textContent).toBe("Uses")
    const ids = all<HTMLAnchorElement>('.ab-gh-chip[data-kind="id"]')
    expect(ids.map((c) => c.textContent)).toEqual(["PY-10", "PY-11", "PY-12"])
    expect(ids.map((c) => c.getAttribute("href"))).toEqual(["#guide/python/PY-10", "#guide/python/PY-11", "#guide/python/PY-12"])
    expect(all('.ab-gh-chip[data-kind="word"]').map((c) => c.textContent)).toEqual(["comparisons", "if/elif/else", "and/or"])
  })

  it("leaves a document use that is not shaped like an item id out of the id chips", () => {
    hero(card("PYG-1"), docOf("PYG-1", "python/A", ["PY-1", "not an id", "py-2"]), "Parking meter")
    expect(all('.ab-gh-chip[data-kind="id"]').map((c) => c.textContent)).toEqual(["PY-1"])
  })

  it("does not show a word a second time when it is itself one of the item ids", () => {
    const base = card("PYG-3")
    const dup: CardUse = { label: "PY-10", parts: [{ text: "PY-10", code: false }], href: "#guide/python/PY-10" }
    hero({ ...base, uses: [dup, ...base.uses] }, docOf("PYG-3", "python/C", ["PY-10", "PY-11"]), "Shuttle fare desk")
    expect(all('.ab-gh-chip[data-kind="id"]').map((c) => c.textContent)).toEqual(["PY-10", "PY-11"])
    expect(all('.ab-gh-chip[data-kind="word"]').map((c) => c.textContent)).toEqual(["comparisons", "if/elif/else", "and/or"])
  })

  it("makes a word chip a link only when the word names an item, and a plain span otherwise", () => {
    const base = card("PYG-3")
    const linked: CardUse = { label: "PY-3", parts: [{ text: "PY-3", code: false }], href: "#guide/python/PY-3" }
    hero({ ...base, uses: [linked, ...base.uses] }, docOf("PYG-3", "python/C", []), "Shuttle fare desk")
    const words = all('.ab-gh-chip[data-kind="word"]')
    expect(words[0]?.tagName).toBe("A")
    expect(words[0]?.getAttribute("href")).toBe("#guide/python/PY-3")
    expect(words.slice(1).every((w) => w.tagName === "SPAN")).toBe(true)
  })

  it("keeps the text of a word chip inside ONE inner span, with the spaces next to the code kept (the random module, not therandommodule)", () => {
    hero(card("PYG-11"), docOf("PYG-11", "python/K", ["PY-42"]), "Estimate pi")
    const chip = q('.ab-gh-chip[data-kind="word"]')
    expect(chip.textContent).toBe("the random module")
    expect(Array.from(chip.children).map((c) => c.tagName)).toEqual(["SPAN"])
    expect(chip.querySelector(":scope > span > code.ab-gh-code")?.textContent).toBe("random")
  })

  it("draws the code of a word chip in a <code> and the plain words of the others as text", () => {
    hero(card("PYG-10"), docOf("PYG-10", "python/J", ["PY-39"]), "Close enough")
    const chips = all('.ab-gh-chip[data-kind="word"]')
    expect(chips.map((c) => c.textContent)).toEqual(["tolerance", "math.isclose", "nan", "loops", "functions"])
    expect(chips.map((c) => c.querySelectorAll("code").length)).toEqual([0, 1, 1, 0, 0])
  })

  it("draws no Uses line at all for a gate that uses nothing", () => {
    hero({ ...card("PYG-1"), uses: [] }, docOf("PYG-1", "python/A", []), "Parking meter")
    expect(has(".ab-gh-uses")).toBe(false)
    expect(has(".ab-gh-cap")).toBe(false)
  })

  it("shows the words of the region while the document is on its way, and no id chip yet", () => {
    hero(card("PYG-1"), null, "Parking meter")
    expect(has('.ab-gh-chip[data-kind="id"]')).toBe(false)
    expect(all('.ab-gh-chip[data-kind="word"]').map((c) => c.textContent)).toEqual(["variables", "arithmetic", "types", "input"])
  })
})
