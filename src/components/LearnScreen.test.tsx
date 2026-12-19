// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"

// The moving picture and the big title are replaced by stand-ins that show the props they were given: their own tests are in LearnScene.test.tsx and LearnTitle.test.tsx.
// The less-motion question is a switch of this file. Everything else (the glow hook, SpotGlow, the content and the rules) is the real thing.
vi.mock("@/components/LearnScene", async () => {
  const { createElement: h } = await import("react")
  return {
    default: (p: { scene: string; colour: string; fraction?: number; lite?: number }) =>
      h("canvas", {
        id: "scene-stub",
        "data-scene": p.scene,
        "data-colour": p.colour,
        "data-fraction": String(p.fraction),
        "data-lite": p.lite === undefined ? "" : String(p.lite),
      }),
  }
})
vi.mock("@/components/LearnTitle", async () => {
  const { createElement: h } = await import("react")
  return { default: (p: { text: string; effect: string }) => h("h1", { id: "title-stub", "data-effect": p.effect }, p.text) }
})
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("@/lib/learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))
// Packet F1 (DECISIONS_LEARN.md 19w): a gate that has a document is READ down a page (src/components/LearnGateReading.tsx; its tests are in LearnGatePage.read.test.tsx). The tests of THIS file are about the screen and about the tile page, which is the page of every gate that has no document (25 of the 36 gates today, and any gate whose document is missing), so the documents are switched off here: every gate of this file gets the tile page.
vi.mock("@/lib/learnGateDoc", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/learnGateDoc")>()), hasGateDoc: () => false, prefetchGateDoc: () => {} }))

import { SUBJECT_COLOURS } from "@/data/learn/subjectColours"
import type { LearnItemRow } from "@/lib/learnApi"
import { itemCard, timeLine } from "@/lib/learnCard"
import { HUB_EFFECT, SUBJECT_EFFECT } from "@/lib/learnEffects"
import { REGION_KEY_SHAPE } from "@/lib/learnLabel"
import { LEARN_INDEX, type LearnFacts, type LearnSessionUse } from "@/lib/learnRules"
import { HOME_SCENE_COLOUR } from "@/lib/learnScenes"
import { hubTiles, tierClosedMessage } from "@/lib/learnView"
import type { GuideAddress } from "@/lib/screens"
import { HOLD_MS, TAP_SETTLE_MS, UNDO_TAPS } from "@/lib/learnStart"
import type { LearnControls } from "@/lib/useLearnState"
import type { LearnTimeUse } from "@/lib/useLearnTimeUse"
import LearnScreen, { type LearnScreenProps } from "./LearnScreen"

// The Learn screen (Packet 12B, chunk 5), drawn into jsdom with the real content of Tier 1. jsdom has no layout, no Element.animate and no scrollIntoView: where a test needs one, it puts a recorder in place and takes it away after.
const HUB: GuideAddress = { subject: null, item: null }
const subject = (id: string, item: string | null = null): GuideAddress => ({ subject: id, item })

let root: Root | null = null
let container: HTMLElement | null = null
let onProve = vi.fn()
const proto = Element.prototype as unknown as { animate?: unknown; scrollIntoView?: unknown }

function props(address: GuideAddress, more: Partial<LearnScreenProps> = {}): LearnScreenProps {
  return { address, onProve, ...more }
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

function q<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = container?.querySelector<T>(selector) ?? null
  if (found === null) throw new Error("not found: " + selector)
  return found
}

function all<T extends HTMLElement = HTMLElement>(selector: string): T[] {
  return Array.from(container?.querySelectorAll<T>(selector) ?? [])
}

function has(selector: string): boolean {
  return (container?.querySelector(selector) ?? null) !== null
}

function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
  })
}

// React makes "enter" and "leave" from pointerover and pointerout, so the test sends those.
function pointerOver(el: Element, pointerType = "mouse"): void {
  act(() => {
    el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType, relatedTarget: null }))
  })
}

function pointerOutOfGrid(el: Element): void {
  act(() => {
    el.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: document.body }))
  })
}

function key(name: string): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }))
  })
}

function scene(): { scene: string; colour: string; fraction: number; lite: string } {
  const el = q("#scene-stub")
  return { scene: el.dataset.scene ?? "", colour: el.dataset.colour ?? "", fraction: Number(el.dataset.fraction), lite: el.dataset.lite ?? "" }
}

type AnimationCall = { target: Element; keyframes: unknown; options: unknown }
function recordAnimations(): AnimationCall[] {
  const calls: AnimationCall[] = []
  proto.animate = function (this: Element, keyframes: unknown, options: unknown) {
    calls.push({ target: this, keyframes, options })
    return {} as Animation
  }
  return calls
}

function doneFacts(ids: string[]): LearnFacts {
  return { items: Object.fromEntries(ids.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])), regions: {} }
}

function itemIds(subjectId: string, regionKey?: string): string[] {
  const s = LEARN_INDEX.subjects.find((x) => x.id === subjectId)
  if (s === undefined) throw new Error("no subject " + subjectId)
  return s.regions.filter((r) => regionKey === undefined || r.key === regionKey).flatMap((r) => r.items.map((i) => i.id))
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  motion.reduced = false
  onProve = vi.fn()
  window.location.hash = ""
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  delete proto.animate
  delete proto.scrollIntoView
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition
  window.location.hash = ""
})

describe("LearnScreen: the hub", () => {
  it("shows the word Subjects as the one heading, with the effect of the hub", () => {
    show(HUB)
    const heads = all("h1")
    expect(heads).toHaveLength(1)
    expect(heads[0]?.textContent).toBe("Subjects")
    expect(heads[0]?.dataset.effect).toBe(HUB_EFFECT)
  })

  it("has six tier tabs: Tier 1 open and selected with its count, the others closed", () => {
    show(HUB)
    const tabs = all("[role=tab]")
    expect(tabs).toHaveLength(6)
    expect(q("[role=tablist]").getAttribute("aria-label")).toBe("Tiers")
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true")
    expect(tabs[0]?.textContent).toContain("Tier 1")
    expect(tabs[0]?.textContent).toContain("0 / 147")
    expect(tabs[0]?.hasAttribute("aria-disabled")).toBe(false)
    tabs.slice(1).forEach((tab, i) => {
      expect(tab.getAttribute("aria-selected")).toBe("false")
      expect(tab.getAttribute("aria-disabled")).toBe("true")
      expect(tab.textContent).toContain(`Tier ${i + 2}`)
      expect(tab.textContent).toContain("not started")
      expect(tab.querySelector("svg")).not.toBeNull()
    })
  })

  it("draws the progress line of Tier 1 at nothing, and the closed tiers have none", () => {
    show(HUB)
    const lines = all(".ab-learn-tpg")
    expect(lines).toHaveLength(1)
    expect(lines[0]?.style.transform).toBe("scaleX(0)")
  })

  it("has one tile per subject, in the order of the content, each a real link", () => {
    show(HUB)
    const tiles = all<HTMLAnchorElement>(".ab-learn-subj")
    expect(tiles.map((t) => t.dataset.subject)).toEqual(["python", "numpy", "pandas", "terminal", "git", "la", "prob"])
    expect(tiles.map((t) => t.getAttribute("href"))).toEqual([
      "#guide/python",
      "#guide/numpy",
      "#guide/pandas",
      "#guide/terminal",
      "#guide/git",
      "#guide/la",
      "#guide/prob",
    ])
    const python = tiles[0]
    expect(python?.querySelector(".ab-learn-tc")?.textContent).toBe("PY")
    expect(python?.querySelector(".ab-learn-tname")?.textContent).toBe("Python")
    expect(python?.querySelector(".ab-learn-tline")?.textContent).toBe("0 / 44 finished \u00b7 11 regions")
    expect(tiles[5]?.querySelector(".ab-learn-tname")?.textContent).toBe("Linear algebra")
  })

  it("gives every subject tile its own accent and the marker that works out its shade", () => {
    show(HUB)
    const tiles = all(".ab-learn-subj")
    expect(tiles).toHaveLength(7)
    const colours = hubTiles().map((t) => t.colour)
    tiles.forEach((tile, i) => {
      expect(tile.hasAttribute("data-accent")).toBe(true)
      expect(tile.style.getPropertyValue("--ab-learn-s")).toBe(colours[i])
    })
  })

  it("makes every subject tile a tilting tile with the glow as its last two children", () => {
    show(HUB)
    for (const tile of all(".ab-learn-subj")) {
      expect(tile.dataset.spot).toBe("tilt")
      expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
      expect(tile.lastElementChild?.previousElementSibling?.className).toBe("ab-learn-spl")
    }
  })

  it("draws the progress line of each subject tile at nothing", () => {
    show(HUB)
    const lines = all(".ab-learn-spg")
    expect(lines).toHaveLength(7)
    lines.forEach((line) => expect(line.style.transform).toBe("scaleX(0)"))
  })

  it("shows the hub scene in the colour of the hub, as dim as nothing finished is", () => {
    show(HUB)
    expect(scene()).toEqual({ scene: "home", colour: HOME_SCENE_COLOUR, fraction: 0, lite: "" })
  })

  it("hands the lite level to the scene when it is given", () => {
    show(HUB, { lite: 2 })
    expect(scene().lite).toBe("2")
  })

  it("leaves the accent of the root alone, so the hub has the default", () => {
    show(HUB)
    expect(q("main").style.getPropertyValue("--ab-learn-s")).toBe("")
    expect(q("main").hasAttribute("data-accent")).toBe(true)
  })
})

describe("LearnScreen: the scene under the mouse", () => {
  it("shows the scene of a subject while a mouse rests on its tile, and the hub scene when it leaves", () => {
    show(HUB)
    const numpy = q(".ab-learn-subj[data-subject=numpy]")
    pointerOver(numpy)
    expect(scene()).toEqual({ scene: "numpy", colour: SUBJECT_COLOURS.numpy, fraction: 0, lite: "" })
    pointerOver(q(".ab-learn-subj[data-subject=git]"))
    expect(scene().scene).toBe("git")
    expect(scene().colour).toBe(SUBJECT_COLOURS.git)
    pointerOutOfGrid(q(".ab-learn-subj[data-subject=git]"))
    expect(scene()).toEqual({ scene: "home", colour: HOME_SCENE_COLOUR, fraction: 0, lite: "" })
  })

  it("does the same for a pen, but never for a finger", () => {
    show(HUB)
    pointerOver(q(".ab-learn-subj[data-subject=pandas]"), "pen")
    expect(scene().scene).toBe("pandas")
    pointerOutOfGrid(q(".ab-learn-subj[data-subject=pandas]"))
    pointerOver(q(".ab-learn-subj[data-subject=la]"), "touch")
    expect(scene().scene).toBe("home")
  })

  it("forgets the preview when a subject is opened, so the hub is the hub again on the way back", () => {
    show(HUB)
    pointerOver(q(".ab-learn-subj[data-subject=numpy]"))
    again(subject("python"))
    expect(scene().scene).toBe("python")
    again(HUB)
    expect(scene().scene).toBe("home")
  })

  it("shows the share finished as the brightness: the hub counts every subject, a previewed subject only its own", () => {
    show(HUB, { facts: doneFacts(itemIds("terminal")) })
    expect(scene().fraction).toBeCloseTo(7 / 147, 6)
    pointerOver(q(".ab-learn-subj[data-subject=terminal]"))
    expect(scene().fraction).toBe(1)
    pointerOver(q(".ab-learn-subj[data-subject=git]"))
    expect(scene().fraction).toBe(0)
  })
})

describe("LearnScreen: a tier that is closed", () => {
  it("says so when it is tapped, in a status line", () => {
    show(HUB)
    expect(q("[role=status]").textContent).toBe("")
    click(q("[role=tab][data-tier='3']"))
    expect(q("[role=status]").textContent).toBe(tierClosedMessage(3))
    expect(q("[role=status]").textContent).toBe("Tier 3 is closed. It opens only when you say so.")
    click(q("[role=tab][data-tier='5']"))
    expect(q("[role=status]").textContent).toBe("Tier 5 is closed. It opens only when you say so.")
  })

  it("shakes the tab that was tapped and fades the line in", () => {
    const calls = recordAnimations()
    show(HUB)
    const tab = q("[role=tab][data-tier='2']")
    click(tab)
    const shake = calls.find((c) => c.target === tab)
    expect(shake).toBeDefined()
    expect(shake?.keyframes).toHaveLength(5)
    expect(shake?.options).toMatchObject({ duration: 320 })
    const fade = calls.find((c) => c.target === q("[role=status]"))
    expect(fade).toBeDefined()
    expect(fade?.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }])
  })

  it("shakes and fades again when the same tier is tapped again", () => {
    const calls = recordAnimations()
    show(HUB)
    const tab = q("[role=tab][data-tier='4']")
    click(tab)
    click(tab)
    expect(calls.filter((c) => c.target === tab)).toHaveLength(2)
    expect(calls.filter((c) => c.target === q("[role=status]"))).toHaveLength(2)
  })

  it("does not shake with less motion, and still says it is closed", () => {
    motion.reduced = true
    const calls = recordAnimations()
    show(HUB)
    const tab = q("[role=tab][data-tier='6']")
    click(tab)
    expect(calls.filter((c) => c.target === tab)).toHaveLength(0)
    expect(q("[role=status]").textContent).toBe(tierClosedMessage(6))
  })

  it("works in a browser that cannot animate (nothing shakes, nothing breaks)", () => {
    show(HUB)
    click(q("[role=tab][data-tier='2']"))
    expect(q("[role=status]").textContent).toBe(tierClosedMessage(2))
  })

  it("does nothing when the open tier is tapped", () => {
    const calls = recordAnimations()
    show(HUB)
    click(q("[role=tab][aria-selected=true]"))
    expect(calls).toHaveLength(0)
    expect(q("[role=status]").textContent).toBe("")
  })

  it("is replaced on the line by the message of a closed tier, when there was a notice", () => {
    show(subject("nope"))
    expect(q("[role=status]").textContent).toContain("There is no subject")
    click(q("[role=tab][data-tier='2']"))
    expect(q("[role=status]").textContent).toBe(tierClosedMessage(2))
  })
})

describe("LearnScreen: a subject", () => {
  it("shows the name of each subject as the one heading, with the effect of that subject", () => {
    for (const tile of hubTiles()) {
      show(subject(tile.id))
      const heads = all("h1")
      expect(heads).toHaveLength(1)
      expect(heads[0]?.textContent).toBe(tile.name)
      expect(heads[0]?.dataset.effect).toBe(SUBJECT_EFFECT[tile.id])
      act(() => root?.unmount())
      container?.remove()
    }
    root = null
    container = null
  })

  it("has a way back to the hub and the caption of the subject", () => {
    show(subject("python"))
    const back = q<HTMLAnchorElement>(".ab-learn-back")
    expect(back.getAttribute("href")).toBe("#guide")
    expect(back.textContent).toBe("\u2190 Subjects")
    expect(q(".ab-learn-cap").textContent).toBe("Learn \u00b7 PY")
  })

  it("has one section per region, each named by its heading", () => {
    show(subject("python"))
    const sections = all("section.ab-learn-region")
    expect(sections).toHaveLength(11)
    for (const section of sections) {
      const heading = section.querySelector("h2")
      expect(heading).not.toBeNull()
      expect(section.getAttribute("aria-labelledby")).toBe(heading?.id)
    }
    expect(sections[0]?.querySelector("h2")?.textContent).toBe("Region A \u00b7 Values and variables")
    expect(sections[0]?.querySelector(".ab-learn-rcount")?.textContent).toBe("0 / 5 finished")
    expect(sections[0]?.querySelector(".ab-learn-idea")?.textContent).toBe("A program keeps values under names, computes with them and shows the result.")
    expect(sections[10]?.querySelector("h2")?.textContent).toBe("Region K \u00b7 Randomness")
  })

  it("shows every item of the subject as a tile, in the order of the content", () => {
    show(subject("python"))
    const tiles = all<HTMLAnchorElement>(".ab-learn-item:not(.ab-learn-gate)")
    expect(tiles).toHaveLength(44)
    expect(tiles.map((t) => t.dataset.item)).toEqual(itemIds("python"))
    expect(tiles[0]?.getAttribute("href")).toBe("#guide/python/PY-1")
    expect(tiles[5]?.querySelector(".ab-learn-tc")?.textContent).toBe("PY-6")
    expect(tiles[5]?.querySelector(".ab-learn-tname")?.textContent).toBe("Index and slice text")
  })

  it("puts the items of each region in its own grid", () => {
    show(subject("git"))
    const regions = all("section.ab-learn-region")
    expect(regions.map((s) => s.querySelectorAll(".ab-learn-item:not(.ab-learn-gate)").length)).toEqual([6, 4, 5, 5])
    expect(regions.map((s) => s.querySelectorAll(".ab-learn-gate").length)).toEqual([1, 1, 1, 1])
  })

  it("ends the grid of every region with the tile of its gate: its tag, its title, the double edge, locked, a real address", () => {
    show(subject("git"))
    const regions = all("section.ab-learn-region")
    expect(regions).toHaveLength(4)
    regions.forEach((section, i) => {
      const gate = section.querySelector<HTMLAnchorElement>(".ab-learn-grid > .ab-learn-gate:last-of-type")
      expect(gate).not.toBeNull()
      expect(gate?.dataset.item).toBe(`GTG-${i + 1}`)
      expect(gate?.dataset.gate).toBe("locked")
      expect(gate?.dataset.spot).toBe("tilt")
      expect(gate?.getAttribute("href")).toBe(`#guide/git/GTG-${i + 1}`)
      expect(gate?.querySelector(".ab-learn-tc")?.textContent).toBe(`GTG-${i + 1}`)
      expect(gate?.querySelector(".ab-learn-tname")?.textContent?.length ?? 0).toBeGreaterThan(0)
      expect(gate?.lastElementChild?.className).toBe("ab-learn-spe")
      expect(gate?.nextElementSibling).toBeNull()
    })
  })

  it("says on a locked gate tile why it is locked, and says nothing once the gate is open or passed", () => {
    show(subject("python"))
    expect(q('[data-item="PYG-1"] .ab-learn-tline').textContent).toBe("Finish PY-1 to PY-5 first")
    expect(q('[data-item="PYG-1"]').getAttribute("aria-label")).toMatch(/, locked, Finish PY-1 to PY-5 first$/)
    expect(all('[data-item="PYG-1"] .ab-learn-tline')).toHaveLength(1)
    again(subject("python"), { facts: doneFacts(itemIds("python", "python/A")) })
    expect(q('[data-item="PYG-1"]').dataset.gate).toBe("open")
    expect(has('[data-item="PYG-1"] .ab-learn-tline')).toBe(false)
    expect(q('[data-item="PYG-2"] .ab-learn-tline').textContent).toBe("Finish PY-6 to PY-9 first")
  })

  it("opens the gate when all items of the region are done, and ticks it when it is passed", () => {
    show(subject("python"), {
      facts: {
        items: doneFacts(itemIds("python", "python/A")).items,
        regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: "2026-11-05" }, "python/B": { startedDay: "2026-11-06", gatePassedDay: null } },
      },
    })
    expect(q('[data-item="PYG-1"]').dataset.gate).toBe("passed")
    expect(q('[data-item="PYG-1"]').querySelector("svg")).not.toBeNull()
    expect(q('[data-item="PYG-2"]').dataset.gate).toBe("locked")
  })

  it("shows the code of an idea line in a code font, never as raw html", () => {
    show(subject("python"))
    const region = all("section.ab-learn-region")[9]
    expect(region?.querySelector("h2")?.textContent).toBe("Region J \u00b7 Numbers on a computer")
    const codes = Array.from(region?.querySelectorAll("code.ab-learn-code") ?? []).map((c) => c.textContent)
    expect(codes).toEqual(["inf", "nan"])
    expect(region?.querySelector(".ab-learn-idea")?.textContent).not.toContain("`")
  })

  it("makes every item tile a tilting tile that ends with the glow", () => {
    show(subject("numpy"))
    const tiles = all(".ab-learn-item")
    expect(tiles).toHaveLength(29)
    for (const tile of tiles) {
      expect(tile.dataset.spot).toBe("tilt")
      expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
      expect(tile.hasAttribute("data-done")).toBe(false)
      expect(tile.hasAttribute("aria-current")).toBe(false)
    }
  })

  it("draws every region bar empty and none of them as finished", () => {
    show(subject("pandas"))
    const bars = all(".ab-learn-pbr")
    expect(bars).toHaveLength(6)
    for (const bar of bars) {
      expect(bar.querySelector("i")?.style.transform).toBe("scaleX(0)")
      expect(bar.hasAttribute("data-all")).toBe(false)
    }
  })

  it("sets the accent of the subject on the root, with the marker for its shade", () => {
    show(subject("la"))
    expect(q("main").style.getPropertyValue("--ab-learn-s")).toBe(SUBJECT_COLOURS.la)
    expect(q("main").hasAttribute("data-accent")).toBe(true)
  })

  it("follows the subject: a new subject changes the accent and the scene", () => {
    show(subject("python"))
    expect(scene()).toEqual({ scene: "python", colour: SUBJECT_COLOURS.python, fraction: 0, lite: "" })
    again(subject("prob"))
    expect(q("main").style.getPropertyValue("--ab-learn-s")).toBe(SUBJECT_COLOURS.prob)
    expect(scene().scene).toBe("prob")
    expect(scene().colour).toBe(SUBJECT_COLOURS.prob)
    expect(q("h1").textContent).toBe("Probability")
  })

  it("has no tile of the hub inside a subject, and the hub has no region", () => {
    show(subject("python"))
    expect(has(".ab-learn-subj")).toBe(false)
    expect(has(".ab-learn-tiers")).toBe(false)
    again(HUB)
    expect(has("section.ab-learn-region")).toBe(false)
    expect(has(".ab-learn-back")).toBe(false)
  })
})

// A stand-in for document.startViewTransition (jsdom has none): it writes down each update the screen hands over and lets the test run it, and settle it, when it wants, as the browser would.
type Move = { update: () => void; settle: () => void }
function stubTransitions(): Move[] {
  const moves: Move[] = []
  ;(document as unknown as { startViewTransition?: unknown }).startViewTransition = (update: () => void) => {
    let settle: () => void = () => undefined
    const finished = new Promise<void>((resolve) => {
      settle = resolve
    })
    moves.push({ update, settle })
    return { finished }
  }
  return moves
}

function named(): string[] {
  return all("*")
    .filter((el) => el.style.viewTransitionName === "itm")
    .map((el) => el.dataset.item ?? el.className)
}

async function finish(move: Move | undefined): Promise<void> {
  await act(async () => {
    move?.settle()
    await Promise.resolve()
  })
}

describe("LearnScreen: the item card that the address names", () => {
  it("opens the card of that item in place of the subject page, in the colour and with the title effect of its subject", () => {
    show(subject("python", "PY-14"))
    expect(q("[data-card]").dataset.card).toBe("PY-14")
    expect(has("section.ab-learn-region")).toBe(false)
    expect(all("h1")).toHaveLength(1)
    expect(q("h1").textContent).toBe(itemCard("python", "PY-14")?.title)
    expect(q("h1").dataset.effect).toBe(SUBJECT_EFFECT.python)
    expect(q("main").style.getPropertyValue("--ab-learn-s")).toBe(SUBJECT_COLOURS.python)
    expect(scene().scene).toBe("python")
  })

  it("is lenient with letters: py-14 opens PY-14", () => {
    show(subject("Python", "py-14"))
    expect(q("[data-card]").dataset.card).toBe("PY-14")
  })

  it("has the way back to the subject and the arrows to the items on each side of it", () => {
    show(subject("python", "PY-14"))
    expect(q(".ab-learn-back").getAttribute("href")).toBe("#guide/python")
    expect(q("a[data-step=prev]").getAttribute("href")).toBe("#guide/python/PY-13")
    expect(q("a[data-step=next]").getAttribute("href")).toBe("#guide/python/PY-15")
  })

  it("shows the card of another item when the address moves to it", () => {
    show(subject("python", "PY-14"))
    again(subject("python", "PY-15"))
    expect(all("[data-card]").map((c) => c.dataset.card)).toEqual(["PY-15"])
  })

  it("opens the subject, not a card, with a notice when the item does not exist or belongs to another subject", () => {
    show(subject("python", "PY-999"))
    expect(q("h1").textContent).toBe("Python")
    expect(has("[data-card]")).toBe(false)
    expect(q("[role=status]").textContent).toBe('There is no item "PY-999" in Python.')
    again(subject("python", "NP-1"))
    expect(has("[data-card]")).toBe(false)
    expect(q("[role=status]").textContent).toContain("There is no item")
  })

  it("opens the hub with a notice when the subject does not exist", () => {
    show(subject("nope"))
    expect(q("h1").textContent).toBe("Subjects")
    expect(q("[role=status]").textContent).toBe('There is no subject "nope". These are the subjects.')
  })

  it("has no notice for a subject address that exists", () => {
    show(subject("python"))
    expect(q("[role=status]").textContent).toBe("")
  })

  it("marks no tile and no card for a subject address", () => {
    show(subject("python"))
    expect(has("[data-marked]")).toBe(false)
    expect(has("[aria-current]")).toBe(false)
    expect(has("[data-card]")).toBe(false)
  })
})

describe("LearnScreen: the gate page that the address names", () => {
  it("shows the gate page for a gate tag: the title tile with what the task uses, the task, what comes after, the way back and the arrow to the last item", () => {
    show(subject("python", "PYG-1"))
    expect(has("[data-card=PYG-1]")).toBe(true)
    expect(has(".ab-learn-region")).toBe(false)
    expect(q(".ab-learn-ctitle .ab-learn-ccode").textContent).toBe("PYG-1")
    expect(q(".ab-learn-ccrumb").textContent?.endsWith(" \u00b7 gate")).toBe(true)
    expect(q(".ab-learn-back").getAttribute("href")).toBe("#guide/python")
    expect(q("a[data-step=prev]").getAttribute("href")).toBe("#guide/python/PY-5")
    expect(q("[data-step=next]").tagName).toBe("SPAN")
    expect(all(".ab-learn-ctitle .ab-learn-cuse").map((c) => c.textContent)).toEqual(["variables", "arithmetic", "types", "input"])
    expect(q(".ab-learn-ctask h2").textContent).toBe("The task")
    expect(all(".ab-learn-ctask .ab-learn-csteps li").length).toBe(2)
    expect(q(".ab-learn-cnext .ab-learn-cnextlink").getAttribute("href")).toBe("#guide/python/PY-6")
    expect(q(".ab-learn-cnext .ab-learn-cnone").textContent).toBe("Nothing more to finish first")
    expect(has(".ab-learn-ccheck")).toBe(false)
    expect(has(".ab-learn-sb")).toBe(false) // no database handed in: read only, no Pass button
  })

  it("keeps the two arrows of the gate bar in ONE group at its right end, as the item card does (the Menu button sits at the top right; DECISIONS_LEARN.md 19v)", () => {
    show(subject("python", "PYG-1"))
    const bar = q(".ab-learn-cardbar")
    expect(Array.from(bar.children).map((c) => c.className)).toEqual(["ab-learn-back", "ab-learn-sp", "ab-learn-barend"])
    expect(Array.from(q(".ab-learn-barend").children).map((c) => c.getAttribute("data-step"))).toEqual(["prev", "next"])
    expect(has(".ab-learn-cwinwrap")).toBe(false)
    expect(has(".ab-learn-pos")).toBe(false)
  })

  it("makes the uses that are items links, opens the answer in the place of the task, and says what the next region needs", () => {
    show(subject("numpy", "NPG-1"))
    expect(all<HTMLAnchorElement>("a.ab-learn-cuse").map((a) => a.getAttribute("href"))).toEqual(["#guide/numpy/NP-2", "#guide/numpy/NP-3", "#guide/numpy/NP-4"])
    const task = q(".ab-learn-ctask").textContent
    click(q(".ab-learn-ctask .ab-learn-cbtn"))
    expect(q(".ab-learn-ctask h2").textContent).toBe("The answer")
    expect(q(".ab-learn-ctask .ab-learn-cbtn").textContent).toBe("Back to the task")
    expect(q(".ab-learn-ctask").textContent).not.toBe(task)
    click(q(".ab-learn-ctask .ab-learn-cbtn"))
    expect(q(".ab-learn-ctask h2").textContent).toBe("The task")
    again(subject("python", "PYG-8"))
    expect(all(".ab-learn-cnext .ab-learn-cneed b").map((b) => b.textContent)).toEqual(["Terminal A", "Terminal B"])
    again(subject("python", "PYG-11"))
    expect(q(".ab-learn-cnext .ab-learn-cnone").textContent).toBe("Nothing comes after this gate")
    expect(has(".ab-learn-cnext .ab-learn-cneeds")).toBe(false)
  })

  it("keeps the words of a Uses chip in ONE span, so the spaces round a piece of code are not lost (a chip is a flex box, and its pieces would sit with no gap)", () => {
    show(subject("python", "PYG-11"))
    const chips = all(".ab-learn-ctitle .ab-learn-cuse")
    expect(chips.map((c) => c.textContent)).toContain("the random module")
    for (const chip of chips) {
      expect(chip.children.length).toBe(1)
      expect(chip.children[0]?.tagName).toBe("SPAN")
    }
    expect(chips[0]?.querySelector("span > code.ab-learn-code")?.textContent).toBe("random")
    again(subject("numpy", "NPG-1"))
    for (const link of all<HTMLAnchorElement>("a.ab-learn-cuse")) {
      expect(link.children.length).toBe(1)
      expect(link.children[0]?.tagName).toBe("SPAN")
    }
  })

  it("comes back to the subject from the gate page, and the last item of the region shows the arrow to the gate once it is open", () => {
    show(subject("python", "PY-5"))
    expect(q("[data-step=next]").tagName).toBe("SPAN")
    again(subject("python", "PY-5"), { facts: doneFacts(itemIds("python", "python/A")) })
    expect(q("a[data-step=next]").getAttribute("href")).toBe("#guide/python/PYG-1")
    again(subject("python"))
    expect(has(".ab-learn-region")).toBe(true)
    expect(has("[data-card]")).toBe(false)
  })
})

describe("LearnScreen: how a card arrives (data-enter)", () => {
  it("is open for a card opened by an address, and step when a person steps to the next item or back", () => {
    show(subject("python", "PY-14"))
    expect(q("[data-card]").dataset.enter).toBe("open")
    again(subject("python", "PY-15"))
    expect(q("[data-card]").dataset.enter).toBe("step")
    again(subject("python", "PY-14"))
    expect(q("[data-card]").dataset.enter).toBe("step")
  })

  it("is open again when a card is opened after a step", () => {
    show(subject("python", "PY-14"))
    again(subject("python", "PY-15"))
    again(subject("python"))
    again(subject("python", "PY-20"))
    expect(q("[data-card]").dataset.enter).toBe("open")
  })
})

describe("LearnScreen: the card, the page start and the keyboard", () => {
  it("puts the keyboard on the way back when a card opens, and keeps it on the arrow that was used when a person steps", () => {
    show(subject("python"))
    again(subject("python", "PY-14"))
    expect(document.activeElement).toBe(q(".ab-learn-back"))
    again(subject("python", "PY-15"))
    expect(document.activeElement).toBe(q("a[data-step=next]"))
    again(subject("python", "PY-14"))
    expect(document.activeElement).toBe(q("a[data-step=prev]"))
  })

  it("goes to the top when a card opens and at every step", () => {
    show(subject("python"))
    const main = q("main")
    const writes: number[] = []
    Object.defineProperty(main, "scrollTop", { configurable: true, get: () => 0, set: (v: number) => void writes.push(v) })
    again(subject("python", "PY-14"))
    again(subject("python", "PY-15"))
    expect(writes).toEqual([0, 0])
  })

  it("brings the subject back when a card is closed, with the tile of the item just left in the middle (at once, never smooth) and holding the keyboard", () => {
    const scrolled: { target: Element; arg: unknown }[] = []
    proto.scrollIntoView = function (this: Element, arg: unknown) {
      scrolled.push({ target: this, arg })
    }
    show(subject("python", "PY-14"))
    again(subject("python"))
    expect(has("[data-card]")).toBe(false)
    const tile = q("[data-item=PY-14]")
    expect(scrolled).toHaveLength(1)
    expect(scrolled[0]?.target).toBe(tile)
    expect(scrolled[0]?.arg).toEqual({ block: "center", behavior: "auto" })
    expect(document.activeElement).toBe(tile)
  })

  it("goes up one place with Escape: from a card to its subject, from a subject to the hub", () => {
    show(subject("python", "PY-14"))
    key("Escape")
    expect(window.location.hash).toBe("#guide/python")
    again(subject("python"))
    key("Escape")
    expect(window.location.hash).toBe("#guide")
  })

  it("does nothing with Escape on a card while the trip of Prove runs", () => {
    show(subject("python", "PY-14"), { proving: true })
    key("Escape")
    expect(window.location.hash).toBe("")
  })
})

describe("LearnScreen: the move between a tile and its card", () => {
  it("does not start a move in a browser that has none: the card shows in the same frame as the address", () => {
    show(subject("python"))
    again(subject("python", "PY-14"))
    expect(has("[data-card=PY-14]")).toBe(true)
  })

  it("plays an open as a move: the pressed tile holds the name, the card is drawn inside the move, then the title tile holds the name, then nobody", async () => {
    const moves = stubTransitions()
    show(subject("python"))
    const tile = q("[data-item=PY-14]")
    again(subject("python", "PY-14"))
    expect(moves).toHaveLength(1)
    expect(tile.style.viewTransitionName).toBe("itm")
    expect(has("[data-card]")).toBe(false)
    act(() => moves[0]?.update())
    expect(has("[data-card=PY-14]")).toBe(true)
    expect(named()).toEqual(["ab-learn-ctile ab-learn-ctitle"])
    expect(tile.style.viewTransitionName).toBe("")
    await finish(moves[0])
    expect(named()).toEqual([])
    expect(q("[data-card]").dataset.enter).toBe("open")
  })

  it("plays a close as a move: the title tile holds the name, then the tile of the item left, then nobody", async () => {
    const scrolled: Element[] = []
    proto.scrollIntoView = function (this: Element) {
      scrolled.push(this)
    }
    const moves = stubTransitions()
    show(subject("python", "PY-14"))
    again(subject("python"))
    expect(moves).toHaveLength(1)
    expect(named()).toEqual(["ab-learn-ctile ab-learn-ctitle"])
    expect(has("[data-card]")).toBe(true)
    act(() => moves[0]?.update())
    expect(has("[data-card]")).toBe(false)
    expect(named()).toEqual(["PY-14"])
    expect(scrolled.map((t) => (t as HTMLElement).dataset.item)).toEqual(["PY-14"])
    expect(document.activeElement).toBe(q("[data-item=PY-14]"))
    await finish(moves[0])
    expect(named()).toEqual([])
  })

  it("never plays a step, a change between the hub and a subject, or a change to a card from the hub", () => {
    const moves = stubTransitions()
    show(subject("python", "PY-14"))
    again(subject("python", "PY-15"))
    expect(has("[data-card=PY-15]")).toBe(true)
    again(subject("python"))
    expect(moves).toHaveLength(1)
    moves.length = 0
    again(HUB)
    again(subject("numpy"))
    again(HUB)
    again(subject("python", "PY-14"))
    expect(moves).toHaveLength(0)
    expect(has("[data-card=PY-14]")).toBe(true)
  })

  it("starts no move when the person asked for less motion, and shows the card at once", () => {
    motion.reduced = true
    const moves = stubTransitions()
    show(subject("python"))
    again(subject("python", "PY-14"))
    again(subject("python"))
    expect(moves).toHaveLength(0)
    expect(has("[data-card]")).toBe(false)
  })

  it("shows the newest address when a second change comes before the first move has started, and leaves no name behind", async () => {
    const moves = stubTransitions()
    show(subject("python"))
    again(subject("python", "PY-14"))
    again(subject("python", "PY-15"))
    expect(moves).toHaveLength(2)
    act(() => moves[0]?.update())
    act(() => moves[1]?.update())
    expect(all("[data-card]").map((c) => c.dataset.card)).toEqual(["PY-15"])
    await finish(moves[0])
    await finish(moves[1])
    expect(named()).toEqual([])
  })
})

describe("LearnScreen: where the page starts", () => {
  it("goes to the top when a subject opens and when the hub comes back", () => {
    show(HUB)
    const main = q("main")
    const writes: number[] = []
    Object.defineProperty(main, "scrollTop", { configurable: true, get: () => 0, set: (v: number) => void writes.push(v) })
    again(subject("python"))
    again(HUB)
    again(subject("numpy"))
    expect(writes).toEqual([0, 0, 0])
  })
})

describe("LearnScreen: the address in the page", () => {
  it("replaces a loose address by the exact one, with no new step in the history", () => {
    window.location.hash = "#guide/Python"
    const steps = window.history.length
    show(subject("Python"))
    expect(window.location.hash).toBe("#guide/python")
    expect(window.history.length).toBe(steps)
  })

  it("does the same for an item: py-14 becomes PY-14", () => {
    window.location.hash = "#guide/python/py-14"
    show(subject("python", "py-14"))
    expect(window.location.hash).toBe("#guide/python/PY-14")
  })

  it("brings the address of a place that does not exist to the place that opened", () => {
    window.location.hash = "#guide/nope"
    show(subject("nope"))
    expect(window.location.hash).toBe("#guide")
    expect(q("[role=status]").textContent).toContain("There is no subject")
    window.location.hash = "#guide/python/PY-999"
    again(subject("python", "PY-999"))
    expect(window.location.hash).toBe("#guide/python")
  })

  it("leaves an exact address alone", () => {
    window.location.hash = "#guide/python/PY-14"
    const replace = vi.spyOn(window.history, "replaceState")
    show(subject("python", "PY-14"))
    expect(replace).not.toHaveBeenCalled()
    replace.mockRestore()
    expect(window.location.hash).toBe("#guide/python/PY-14")
  })

  it("never touches an address that is no longer the Guide", () => {
    window.location.hash = "#timer"
    show(subject("Python"))
    expect(window.location.hash).toBe("#timer")
  })
})

describe("LearnScreen: the keyboard", () => {
  it("puts the keyboard on the way back when a subject opens", () => {
    show(subject("python"))
    expect(document.activeElement).toBe(q(".ab-learn-back"))
  })

  it("puts the keyboard on nothing in particular when the hub opens first", () => {
    show(HUB)
    expect(document.activeElement).toBe(document.body)
  })

  it("puts the keyboard on the tile of the subject just left when the hub comes back", () => {
    show(HUB)
    again(subject("pandas"))
    again(HUB)
    expect(document.activeElement).toBe(q(".ab-learn-subj[data-subject=pandas]"))
    again(subject("git"))
    again(HUB)
    expect(document.activeElement).toBe(q(".ab-learn-subj[data-subject=git]"))
  })

  it("goes back to the hub with Escape in a subject", () => {
    window.location.hash = "#guide/python"
    show(subject("python"))
    key("Escape")
    expect(window.location.hash).toBe("#guide")
  })

  it("does nothing with other keys", () => {
    window.location.hash = "#guide/python"
    show(subject("python"))
    key("Enter")
    key("a")
    expect(window.location.hash).toBe("#guide/python")
  })

  it("does nothing with Escape on the hub", () => {
    window.location.hash = "#guide"
    show(HUB)
    key("Escape")
    expect(window.location.hash).toBe("#guide")
  })

  it("stops listening when the subject is left", () => {
    window.location.hash = "#guide/python"
    show(subject("python"))
    again(HUB)
    window.location.hash = "#guide/elsewhere"
    key("Escape")
    expect(window.location.hash).toBe("#guide/elsewhere")
  })

  it("does nothing with Escape while the trip runs", () => {
    window.location.hash = "#guide/python"
    show(subject("python"), { proving: true })
    key("Escape")
    expect(window.location.hash).toBe("#guide/python")
    again(subject("python"), { proving: false })
    key("Escape")
    expect(window.location.hash).toBe("#guide")
  })
})

describe("LearnScreen: no Learn | Prove switch (taken out on 30 Nov 2026, DECISIONS_LEARN.md 19r)", () => {
  it("has no top bar, no switch group and no Learn or Prove button on the hub, in a subject or on a card", () => {
    for (const where of [HUB, subject("python"), subject("python", "PY-14")]) {
      show(where)
      expect(all(".ab-learn-bar")).toHaveLength(0)
      expect(all(".ab-learn-switch")).toHaveLength(0)
      expect(all("[role=group][aria-label='Learn or Prove']")).toHaveLength(0)
      const words = all("button").map((b) => (b.textContent ?? "").trim())
      expect(words).not.toContain("Learn")
      expect(words).not.toContain("Prove")
    }
  })

  it("never asks for the trip of Prove by itself: nothing on the screen calls onProve", () => {
    show(HUB)
    for (const b of all<HTMLElement>("button")) click(b)
    expect(onProve).not.toHaveBeenCalled()
  })
})

describe("LearnScreen: the days tag of a region (DECISIONS_LEARN.md 19ae)", () => {
  const regionFacts = (key: string, startedDay: string, gatePassedDay: string | null = null): LearnFacts => ({ items: {}, regions: { [key]: { startedDay, gatePassedDay } } })
  const tagOf = (index: number): HTMLElement | null => all("section.ab-learn-region")[index]?.querySelector<HTMLElement>(".ab-learn-rdays") ?? null

  it("draws no tag on a region that was never started, and none without a day of today", () => {
    show(subject("python"), { facts: regionFacts("python/B", "2026-12-01") })
    expect(has(".ab-learn-rdays")).toBe(false)
    again(subject("python"), { facts: regionFacts("python/B", "2026-12-01"), today: "2026-12-10" })
    expect(all(".ab-learn-rdays")).toHaveLength(1)
  })

  it("puts the tag after the name and before the count, in the same pill for every state, with the word in its own span", () => {
    show(subject("python"), { facts: regionFacts("python/B", "2026-12-01"), today: "2026-12-03" })
    const head = all("section.ab-learn-region")[1]?.querySelector(".ab-learn-rn")
    expect(Array.from(head?.children ?? []).map((c) => c.className)).toEqual(["ab-learn-rname", "ab-learn-cap ab-learn-rdays", "ab-learn-cap ab-learn-rcount"])
    expect(tagOf(1)?.querySelector(".ab-learn-rdt")?.textContent).toBe("3 days")
    expect(tagOf(1)?.dataset.tone).toBe("running")
    expect(tagOf(1)?.dataset.flick).toBe("2")
  })

  it("says just started with no flicker, then flickers, then goes red with no flicker", () => {
    show(subject("python"), { facts: regionFacts("python/B", "2026-12-10"), today: "2026-12-10" })
    expect(tagOf(1)?.querySelector(".ab-learn-rdt")?.textContent).toBe("Just started")
    expect(tagOf(1)?.hasAttribute("data-flick")).toBe(false)
    again(subject("python"), { facts: regionFacts("python/B", "2026-12-10"), today: "2026-12-11" })
    expect(tagOf(1)?.dataset.flick).toBe("1")
    again(subject("python"), { facts: regionFacts("python/B", "2026-12-10"), today: "2026-12-16" })
    expect(tagOf(1)?.dataset.tone).toBe("late")
    expect(tagOf(1)?.hasAttribute("data-flick")).toBe(false)
    expect(tagOf(1)?.querySelector(".ab-learn-rdt")?.textContent).toBe("7 days")
  })

  it("goes green and stops counting when the gate is passed in time, and leaves the finished words alone", () => {
    const done = itemIds("python", "python/B")
    const f: LearnFacts = { items: Object.fromEntries(done.map((id) => [id, { startedDay: "2026-12-01", doneDay: "2026-12-04" }])), regions: { "python/B": { startedDay: "2026-12-01", gatePassedDay: "2026-12-05" } } }
    show(subject("python"), { facts: f, today: "2027-02-01" })
    expect(tagOf(1)?.dataset.tone).toBe("done")
    expect(tagOf(1)?.querySelector(".ab-learn-rdt")?.textContent).toBe("5 days")
    const count = all("section.ab-learn-region")[1]?.querySelector<HTMLElement>(".ab-learn-rcount")
    expect(count?.textContent).toBe("Region finished \u2726")
    expect(count?.dataset.done).toBe("true")
  })

  it("takes the day from the server clock of learn in the time zone of the device when no day is given", () => {
    const now = Date.parse("2026-12-10T12:00:00Z")
    const learn = {
      state: { serverNowMs: now, items: [], regions: [] },
      facts: regionFacts("python/B", "2026-12-01"),
      loaded: true,
      busy: false,
      problem: null,
      serverNowMs: () => now,
      start: vi.fn(),
      done: vi.fn(),
      undo: vi.fn(),
      undoStart: vi.fn(),
      gatePass: vi.fn(),
      reload: vi.fn(),
    } as unknown as LearnControls
    show(subject("python"), { learn })
    const zoneDay = Number(new Intl.DateTimeFormat("en-CA", { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, day: "2-digit" }).format(now))
    expect(tagOf(1)?.querySelector(".ab-learn-rdt")?.textContent).toBe(`${zoneDay} days`)
  })

  it("draws no tag when learn has no server time yet", () => {
    const learn = { state: { serverNowMs: 1, items: [], regions: [] }, facts: regionFacts("python/B", "2026-12-01"), loaded: false, busy: false, problem: null, serverNowMs: () => null } as unknown as LearnControls
    show(subject("python"), { learn })
    expect(has(".ab-learn-rdays")).toBe(false)
  })
})

describe("the css of the days tag (DECISIONS_LEARN.md 19ae): only the word changes, never the pill", () => {
  const css = readFileSync("src/learn.css", "utf8").replace(/\r\n/g, "\n")
  const levelOf = (n: number): { flo: number; fdur: number } => {
    const m = css.match(new RegExp(`\\.ab-learn-rdays\\[data-flick="${n}"\\] \\{\\s*--ab-learn-flo: ([0-9.]+);\\s*--ab-learn-fdur: ([0-9.]+)s;`))
    if (m === null) throw new Error("no rule for flicker level " + n)
    return { flo: Number(m[1]), fdur: Number(m[2]) }
  }

  it("has eight flicker levels that get deeper (a lower lowest opacity) and faster (a shorter turn) at every step", () => {
    const levels = [1, 2, 3, 4, 5, 6, 7, 8].map(levelOf)
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i].flo).toBeLessThan(levels[i - 1].flo)
      expect(levels[i].fdur).toBeLessThan(levels[i - 1].fdur)
    }
    expect(levels[0].flo).toBeGreaterThanOrEqual(0.8) // level 1 is very light
    expect(levels[7].flo).toBeLessThanOrEqual(0.2) // level 8 is very strong
    expect(css).not.toContain('.ab-learn-rdays[data-flick="9"]')
  })

  it("moves the word only: the animation is on .ab-learn-rdt and nothing animates the pill", () => {
    expect(css).toMatch(/\.ab-learn-rdays\[data-flick\] \.ab-learn-rdt \{\s*animation: ab-learn-flick var\(--ab-learn-fdur\) linear infinite;/)
    expect(css).not.toMatch(/\.ab-learn-rdays(\[[^\]]*\])? \{[^}]*animation:/)
    const from = css.indexOf("@keyframes ab-learn-flick {")
    const keyframes = css.slice(from, css.indexOf("\n}\n", from))
    expect(from).toBeGreaterThan(-1)
    expect(keyframes).toContain("opacity: 1;")
    expect(keyframes).toContain("opacity: var(--ab-learn-flo);")
  })

  it("makes the word red when late and green when done, and never animates either", () => {
    expect(css).toMatch(/\.ab-learn-rdays\[data-tone="late"\] \.ab-learn-rdt \{\s*color: #ff5d5d;/)
    expect(css).toMatch(/\.ab-learn-rdays\[data-tone="done"\] \.ab-learn-rdt \{\s*color: #5be38a;/)
    expect(css).not.toMatch(/data-tone="(late|done)"\][^{]*\{[^}]*animation/)
  })

  it("keeps the pill as it was drawn in the replica: an outlined pill in the colour of the subject", () => {
    expect(css).toMatch(/\.ab-learn-rdays \{\s*padding: 3px 9px;\s*border: 1px solid var\(--ab-learn-s\);\s*border-radius: 999px;\s*color: var\(--ab-learn-s\);\s*white-space: nowrap;/)
  })

  it("stops the flicker when the person asked for less motion", () => {
    const blocks = css.split("@media (prefers-reduced-motion: reduce) {").slice(1)
    const reduce = blocks.find((b) => b.slice(0, b.indexOf("\n}\n")).includes(".ab-learn-rdays")) ?? ""
    expect(reduce).toMatch(/\.ab-learn-rdays\[data-flick\] \.ab-learn-rdt \{\s*animation: none;/)
  })
})

describe("LearnScreen: what is finished", () => {
  it("shows a finished subject on the hub with its tick, its lit edge and a full line", () => {
    show(HUB, { facts: doneFacts(itemIds("terminal")) })
    const tile = q(".ab-learn-subj[data-subject=terminal]")
    expect(tile.dataset.done).toBe("true")
    expect(tile.querySelector(".ab-learn-bdg")).not.toBeNull()
    expect(tile.querySelector(".ab-learn-tline")?.textContent).toBe("Finished \u00b7 2 regions")
    expect(tile.querySelector<HTMLElement>(".ab-learn-spg")?.style.transform).toBe("scaleX(1)")
    expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
    expect(q(".ab-learn-subj[data-subject=git]").hasAttribute("data-done")).toBe(false)
    expect(q(".ab-learn-subj[data-subject=git]").querySelector(".ab-learn-bdg")).toBeNull()
  })

  it("counts the items of the open tier on its tab and its line", () => {
    const ids = [...itemIds("terminal"), ...itemIds("la")]
    show(HUB, { facts: doneFacts(ids) })
    const tab = q("[role=tab][aria-selected=true]")
    expect(tab.textContent).toContain("20 / 147")
    expect(tab.querySelector<HTMLElement>(".ab-learn-tpg")?.style.transform).toBe(`scaleX(${20 / 147})`)
  })

  it("shows a finished region in a subject with its tick, its full bar and the words Region finished", () => {
    const done = itemIds("git", "git/A")
    show(subject("git"), { facts: doneFacts(done) })
    const [first, second] = all("section.ab-learn-region")
    expect(first?.querySelector(".ab-learn-rcount")?.textContent).toBe("Region finished \u2726")
    expect(first?.querySelector<HTMLElement>(".ab-learn-rcount")?.dataset.done).toBe("true")
    expect(first?.querySelector<HTMLElement>(".ab-learn-pbr")?.dataset.all).toBe("true")
    expect(first?.querySelector(".ab-learn-pbr i")?.getAttribute("style")).toContain("scaleX(1)")
    const tiles = Array.from(first?.querySelectorAll<HTMLElement>(".ab-learn-item:not(.ab-learn-gate)") ?? [])
    expect(tiles).toHaveLength(6)
    expect(first?.querySelector<HTMLElement>(".ab-learn-gate")?.dataset.gate).toBe("open")
    for (const tile of tiles) {
      expect(tile.dataset.done).toBe("true")
      expect(tile.querySelector(".ab-learn-bdg")).not.toBeNull()
      expect(tile.lastElementChild?.className).toBe("ab-learn-spe")
      expect(tile.getAttribute("aria-label")).toMatch(/^GT-\d+ .+, finished$/)
    }
    expect(second?.querySelector(".ab-learn-rcount")?.textContent).toBe("0 / 4 finished")
    expect(second?.querySelector(".ab-learn-pbr")?.hasAttribute("data-all")).toBe(false)
    expect(second?.querySelector(".ab-learn-bdg")).toBeNull()
  })

  it("lights the scene by the share finished in the subject", () => {
    show(subject("git"), { facts: doneFacts(itemIds("git", "git/A")) })
    expect(scene().fraction).toBeCloseTo(6 / 20, 6)
  })
})

describe("LearnScreen: the glow and the tilt are wired to the tiles", () => {
  it("writes the place of the mouse into a subject tile", () => {
    const frames: FrameRequestCallback[] = []
    const realRaf = window.requestAnimationFrame
    window.requestAnimationFrame = (run: FrameRequestCallback) => frames.push(run)
    try {
      show(HUB)
      const tile = q(".ab-learn-subj[data-subject=numpy]")
      tile.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 100, right: 300, bottom: 150, x: 100, y: 50, toJSON: () => ({}) })
      Object.defineProperty(tile, "offsetWidth", { configurable: true, value: 200 })
      act(() => {
        tile.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 150, clientY: 75, pointerType: "mouse" }))
      })
      act(() => frames.splice(0).forEach((run) => run(0)))
      expect(tile.style.getPropertyValue("--ab-learn-mx")).not.toBe("")
      expect(tile.style.getPropertyValue("--ab-learn-my")).not.toBe("")
      expect(tile.style.getPropertyValue("--ab-learn-rot-y")).not.toBe("")
    } finally {
      window.requestAnimationFrame = realRaf
    }
  })
})

describe("LearnScreen: the shape of the page", () => {
  it("is one main with the scene first, then the page (no top bar)", () => {
    show(HUB)
    const main = q("main")
    expect(all("main")).toHaveLength(1)
    expect(main.getAttribute("aria-label")).toBe("Learn")
    expect(Array.from(main.children).map((c) => c.className || c.tagName.toLowerCase())).toEqual(["canvas", "ab-learn-page"])
    again(subject("python"))
    expect(Array.from(q("main").children).map((c) => c.className || c.tagName.toLowerCase())).toEqual(["canvas", "ab-learn-page"])
  })

  it("keeps the page one heading, in the hub and in a subject", () => {
    show(HUB)
    expect(all("h1")).toHaveLength(1)
    again(subject("terminal"))
    expect(all("h1")).toHaveLength(1)
    expect(all("h2").length).toBe(2)
  })

  it("uses no id twice", () => {
    show(subject("python"))
    const ids = all("[id]").map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("has no tile that is a button or a dead link: every tile has a real address", () => {
    show(HUB)
    for (const tile of all<HTMLAnchorElement>(".ab-learn-subj")) expect(tile.getAttribute("href")).toMatch(/^#guide\/[a-z]+$/)
    again(subject("python"))
    for (const tile of all<HTMLAnchorElement>(".ab-learn-item")) expect(tile.getAttribute("href")).toMatch(/^#guide\/python\/(PY-\d+|PYG-\d+)$/)
  })
})

// The item card with Start, End and Undo (Packet B2, chunk 4a): the Learn screen turns the state of the database (useLearnState, here a fake) into what the card needs.
// What the button and the lock do is tested in LearnStartButton.test.tsx and LearnItemCard.start.test.tsx; here only the PLUMBING: the mode comes from the facts of learn,
// the three actions are the three writes (Start with the region of the item), and the server clock is the one of learn.
describe("LearnScreen: the item card with Start, End and Undo", () => {
  const NOW = 1_000_000_000_000
  type FakeLearn = LearnControls & {
    start: Mock<LearnControls["start"]>
    done: Mock<LearnControls["done"]>
    undo: Mock<LearnControls["undo"]>
    undoStart: Mock<LearnControls["undoStart"]>
    gatePass: Mock<LearnControls["gatePass"]>
  }

  function row(id: string, over: Partial<LearnItemRow> = {}): LearnItemRow {
    const entry = LEARN_INDEX.items.get(id)
    if (entry === undefined) throw new Error("no item " + id)
    return { id, region: entry.regionKey, startedAtMs: NOW - 60_000, startedDay: "2026-11-01", doneAtMs: null, doneDay: null, ...over }
  }
  function learnOf(rows: LearnItemRow[] = [], over: Partial<LearnControls> = {}): FakeLearn {
    const facts: LearnFacts = { items: Object.fromEntries(rows.map((r) => [r.id, { startedDay: r.startedDay, doneDay: r.doneDay }])), regions: {} }
    const ok = async (): Promise<{ ok: true }> => ({ ok: true })
    return {
      state: { serverNowMs: NOW, items: rows, regions: [] },
      facts,
      loaded: true,
      busy: false,
      problem: null,
      serverNowMs: () => NOW,
      start: vi.fn(ok),
      done: vi.fn(ok),
      undo: vi.fn(ok),
      undoStart: vi.fn(ok),
      gatePass: vi.fn(ok),
      reload: vi.fn(async () => {}),
      ...over,
    } as FakeLearn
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

  async function tapOnce(): Promise<void> {
    const button = q(".ab-learn-sbbtn")
    await act(async () => {
      button.dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(40)
      button.dispatchEvent(pointer("pointerup"))
      await vi.advanceTimersByTimeAsync(100)
    })
  }

  // The logged time as useLearnTimeUse hands it on: a list of saved sessions, or null (the time is not known).
  function timeOf(sessions: readonly LearnSessionUse[] | null): LearnTimeUse {
    return { sessions, reload: async () => {} }
  }
  function session(what: string | null, seconds: number, kind: LearnSessionUse["kind"] = "first"): LearnSessionUse {
    return { what, via: null, kind, finished: null, seconds }
  }
  const timeText = (): string => q(".ab-learn-ctime").textContent ?? ""

  beforeEach(() => {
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
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("gives the card no button when learn is not given: it stays the read-only card", () => {
    show(subject("python", "PY-1"))
    expect(has(".ab-learn-sb")).toBe(false)
    expect(q<HTMLButtonElement>(".ab-learn-cbtn").disabled).toBe(false)
  })

  it("Start (a hold on an open item) is learn.start with the item and the region key of the item", async () => {
    const learn = learnOf()
    show(subject("python", "PY-1"), { learn })
    expect(q(".ab-learn-sbmain").textContent).toBe("Start on my own")
    await hold()
    const region = LEARN_INDEX.items.get("PY-1")?.regionKey ?? ""
    expect(region).toMatch(REGION_KEY_SHAPE)
    expect(learn.start.mock.calls).toEqual([["PY-1", region]])
    expect(learn.done).not.toHaveBeenCalled()
  })

  it("takes the mode from the facts of learn, and the answer lock from the server time of the Start", () => {
    show(subject("python", "PY-1"), { learn: learnOf([row("PY-1", { startedAtMs: NOW - 60_000 })]) })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    expect(q<HTMLButtonElement>(".ab-learn-cbtn").textContent).toBe("Answer opens in 4:00")
    expect(q<HTMLButtonElement>(".ab-learn-cbtn").disabled).toBe(true)
  })

  it("End (after the answer was opened once, and the warning) is learn.done with the item", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn, timeUse: timeOf([]) })
    click(q(".ab-learn-cbtn"))
    await hold() // the time was read and no time is logged for any item yet: the first hold only warns
    expect(learn.done).not.toHaveBeenCalled()
    await hold()
    expect(learn.done.mock.calls).toEqual([["PY-1"]])
  })

  it("Undo (a hold on a finished item) is learn.undo with the item", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000, doneAtMs: NOW - 1000, doneDay: "2026-11-02" })])
    show(subject("python", "PY-1"), { learn })
    expect(q(".ab-learn-sbmain").textContent).toBe("Finished")
    await hold()
    expect(learn.undo.mock.calls).toEqual([["PY-1"]])
  })

  it("Undo a Start (six taps on a started item, while End is still locked) is learn.undoStart with the item, and no other write (Packet C1c)", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 60_000 })])
    show(subject("python", "PY-1"), { learn })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    expect(q(".ab-learn-sbhint").textContent).toBe("Hold to end\nTap 6 times to undo start")
    for (let i = 0; i < UNDO_TAPS; i++) await tapOnce()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TAP_SETTLE_MS + 20)
    })
    expect(learn.undoStart.mock.calls).toEqual([["PY-1"]])
    expect(learn.undo).not.toHaveBeenCalled()
    expect(learn.done).not.toHaveBeenCalled()
    expect(learn.start).not.toHaveBeenCalled()
  })

  it("three taps on a started item write nothing, and a hold on a finished item is still Undo Done, not Undo Start", async () => {
    const started = learnOf([row("PY-1", { startedAtMs: NOW - 60_000 })])
    show(subject("python", "PY-1"), { learn: started })
    for (let i = 0; i < 3; i++) await tapOnce()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TAP_SETTLE_MS + 700)
    })
    expect(started.undoStart).not.toHaveBeenCalled()
    expect(started.start).not.toHaveBeenCalled()
    const finished = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000, doneAtMs: NOW - 1000, doneDay: "2026-11-02" })])
    show(subject("python", "PY-1"), { learn: finished })
    await hold()
    expect(finished.undo.mock.calls).toEqual([["PY-1"]])
    expect(finished.undoStart).not.toHaveBeenCalled()
  })

  it("shows an item with an unmet HARD need as Locked, and sends nothing for it", async () => {
    const later = LEARN_INDEX.itemOrder.get("python")?.[40] ?? ""
    expect(later).not.toBe("")
    const learn = learnOf()
    show(subject("python", later), { learn })
    expect(q(".ab-learn-sbmain").textContent).toBe("Locked")
    expect(q<HTMLButtonElement>(".ab-learn-sbbtn").disabled).toBe(true)
    await hold()
    expect(learn.start).not.toHaveBeenCalled()
  })

  it("keeps the button shut before the first read, and shows the words of a read that failed", () => {
    show(subject("python", "PY-1"), { learn: learnOf([], { loaded: false, problem: "No connection. What you see may be old." }) })
    expect(q<HTMLButtonElement>(".ab-learn-sbbtn").disabled).toBe(true)
    expect(q(".ab-learn-cproblem").textContent).toBe("No connection. What you see may be old.")
  })

  it("draws the whole screen from the facts of learn, and they win over the facts that are given", () => {
    const rows = itemIds("terminal").map((id) => row(id, { doneAtMs: NOW - 1000, doneDay: "2026-11-02" }))
    show(HUB, { learn: learnOf(rows), facts: doneFacts([]) })
    expect(q(".ab-learn-subj[data-subject=terminal]").dataset.done).toBe("true")
  })

  it("says only the range, and End does not warn, when the time is not known (timeUse not given)", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn })
    expect(timeText()).toBe(timeLine(null))
    expect(timeText()).not.toContain("No time logged")
    click(q(".ab-learn-cbtn"))
    await hold()
    expect(learn.done.mock.calls).toEqual([["PY-1"]]) // no guess of a warning: the first hold ends
  })

  it("is the same when timeUse is given but its sessions are null (not read yet, or the read failed)", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn, timeUse: timeOf(null) })
    expect(timeText()).toBe(timeLine(null))
    click(q(".ab-learn-cbtn"))
    await hold()
    expect(learn.done.mock.calls).toEqual([["PY-1"]])
  })

  it('says "No time logged" only when the time was read and the item has none (an empty list, or only other items)', () => {
    show(subject("python", "PY-1"), { learn: learnOf(), timeUse: timeOf([]) })
    expect(timeText()).toBe(timeLine(0))
    expect(timeText()).toContain("No time logged")
    again(subject("python", "PY-1"), { learn: learnOf(), timeUse: timeOf([session("item:PY-2", 3600)]) })
    expect(timeText()).toBe(timeLine(0))
  })

  it("draws the first-pass seconds of THIS item through learnTimeTotals: its sessions added up, never another item, a review, or a session without a label", () => {
    const sessions = [
      session("item:PY-1", 120),
      session("item:PY-1", 180),
      session("item:PY-2", 3600),
      session("item:PY-1", 9999, "review"),
      session("item:PY-1", 9999, "redo"),
      session("gate:PYG-1", 7777),
      session(null, 5555),
    ]
    show(subject("python", "PY-1"), { learn: learnOf(), timeUse: timeOf(sessions) })
    expect(timeText()).toBe(timeLine(300))
    expect(timeText()).toBe(`5 min logged \u00b7 ${timeLine(null)}`)
  })

  it("draws the split of the item's first-pass time by source under the time line, from the same sessions", () => {
    const via = (what: string, v: string | null, seconds: number, kind: LearnSessionUse["kind"] = "first"): LearnSessionUse => ({ what, via: v, kind, finished: null, seconds })
    const sessions = [
      via("item:PY-1", "coursera/ibm-python/m1/1.1", 36 * 60),
      via("item:PY-1", "own", 24 * 60),
      via("item:PY-1", "coursera/ibm-python/m1/1.1", 9999, "review"),
      via("item:PY-2", "own", 3600),
    ]
    show(subject("python", "PY-1"), { learn: learnOf(), timeUse: timeOf(sessions) })
    const bar = q(".ab-learn-cblend")
    expect(bar.dataset.src).toBe("mix")
    expect(bar.style.getPropertyValue("--ab-learn-co")).toBe("60%")
    expect(bar.getAttribute("aria-label")).toBe("Coursera 36 min \u00b7 own 24 min")
  })

  it("draws no bar while the time is not known (null sessions or no timeUse)", () => {
    show(subject("python", "PY-1"), { learn: learnOf(), timeUse: timeOf(null) })
    expect(has(".ab-learn-cblend")).toBe(false)
    show(subject("python", "PY-1"), { learn: learnOf() })
    expect(has(".ab-learn-cblend")).toBe(false)
  })

  it("End warns with the minutes that were read, once, and then ends", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn, timeUse: timeOf([session("item:PY-1", 5 * 60 + 10)]) })
    click(q(".ab-learn-cbtn"))
    await hold()
    expect(learn.done).not.toHaveBeenCalled()
    expect(q(".ab-learn-sbhint").textContent).toBe("5 min logged \u00b7 hold again to end")
    await hold()
    expect(learn.done.mock.calls).toEqual([["PY-1"]])
  })

  it("End with enough time read (10 minutes) ends at once", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn, timeUse: timeOf([session("item:PY-1", 10 * 60)]) })
    click(q(".ab-learn-cbtn"))
    await hold()
    expect(learn.done.mock.calls).toEqual([["PY-1"]])
  })

  it("follows the time when it is read later (null, then a list, then null after a failed read), with the same card", () => {
    const learn = learnOf()
    show(subject("python", "PY-1"), { learn, timeUse: timeOf(null) })
    expect(timeText()).toBe(timeLine(null))
    again(subject("python", "PY-1"), { learn, timeUse: timeOf([session("item:PY-1", 42 * 60)]) })
    expect(timeText()).toBe(timeLine(42 * 60))
    again(subject("python", "PY-1"), { learn, timeUse: timeOf(null) })
    expect(timeText()).toBe(timeLine(null))
  })

  it("a card with no learn (read-only) says the range alone even when a time is given: there is no button and no warning to match it", () => {
    show(subject("python", "PY-1"), { timeUse: timeOf([session("item:PY-1", 42 * 60)]) })
    expect(has(".ab-learn-sb")).toBe(false)
    expect(timeText()).toBe(timeLine(null))
  })

  it("makes a new card for another item: nothing of the first card (the answer seen once) is carried over", async () => {
    const learn = learnOf([row("PY-1", { startedAtMs: NOW - 3_600_000 }), row("PY-2", { startedAtMs: NOW - 3_600_000 })])
    show(subject("python", "PY-1"), { learn })
    click(q(".ab-learn-cbtn"))
    again(subject("python", "PY-2"), { learn })
    await hold()
    expect(learn.done).not.toHaveBeenCalled()
    expect(q(".ab-learn-sbhint").textContent).toBe("Reveal the answer first")
  })
})

// The gate page with the Pass button (Packet D, DECISIONS_LEARN.md 19u): a hold of HOLD_MS passes the gate with its tag; it stays shut until the items are done and the answer was opened once in this view; a pass is final.
describe("LearnScreen: the gate page with the Pass button", () => {
  type FakeGateLearn = LearnControls & { gatePass: Mock<LearnControls["gatePass"]> }
  const ITEMS_A = itemIds("python", "python/A")

  function gateFacts(done: string[], passedDay: string | null = null): LearnFacts {
    return {
      items: doneFacts(done).items,
      regions: done.length === 0 ? {} : { "python/A": { startedDay: "2026-11-01", gatePassedDay: passedDay } },
    }
  }
  function learnOf(facts: LearnFacts, over: Partial<LearnControls> = {}): FakeGateLearn {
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
      ...over,
    } as FakeGateLearn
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
  const button = (): HTMLButtonElement => q<HTMLButtonElement>(".ab-learn-sbbtn")
  const words = (): string => q(".ab-learn-sbmain").textContent ?? ""
  const hint = (): string => q(".ab-learn-sbhint").textContent ?? ""
  const reveal = (): void => click(q(".ab-learn-ctask .ab-learn-cbtn"))

  beforeEach(() => {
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
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("keeps a locked gate shut and says why, and a hold on it writes nothing", async () => {
    const learn = learnOf(gateFacts(ITEMS_A.slice(0, 2)))
    show(subject("python", "PYG-1"), { learn })
    expect(words()).toBe("Locked")
    expect(hint()).toBe("Finish PY-3 to PY-5 first")
    expect(button().disabled).toBe(true)
    reveal() // looking at the answer does not open a locked gate
    expect(words()).toBe("Locked")
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
  })

  it("keeps an open gate shut until the answer has been opened once, then a hold passes it with the tag of the gate", async () => {
    const learn = learnOf(gateFacts(ITEMS_A))
    show(subject("python", "PYG-1"), { learn })
    expect(words()).toBe("Pass this gate")
    expect(hint()).toBe("Open the answer first")
    expect(button().disabled).toBe(true)
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
    reveal()
    expect(hint()).toContain("Hold to pass")
    expect(button().disabled).toBe(false)
    await hold()
    expect(learn.gatePass.mock.calls).toEqual([["PYG-1"]])
  })

  it("keeps the gate ready after the answer is closed again: it was seen", () => {
    show(subject("python", "PYG-1"), { learn: learnOf(gateFacts(ITEMS_A)) })
    reveal()
    reveal()
    expect(q(".ab-learn-ctask h2").textContent).toBe("The task")
    expect(button().disabled).toBe(false)
  })

  it("shows a passed gate as final: the day, no way to press it, and no write", async () => {
    const learn = learnOf(gateFacts(ITEMS_A, "2026-11-05"))
    show(subject("python", "PYG-1"), { learn })
    expect(words()).toBe("Gate passed")
    expect(hint()).toBe("Passed on 5 Nov 2026")
    expect(button().disabled).toBe(true)
    await hold()
    expect(learn.gatePass).not.toHaveBeenCalled()
  })

  it("takes a pass from the facts only: after the write the button says passed when the facts say so, and not before", async () => {
    const learn = learnOf(gateFacts(ITEMS_A))
    show(subject("python", "PYG-1"), { learn })
    reveal()
    await hold()
    expect(learn.gatePass).toHaveBeenCalledTimes(1)
    expect(words()).toBe("Pass this gate") // the facts have not changed yet: nothing is claimed
    again(subject("python", "PYG-1"), { learn: learnOf(gateFacts(ITEMS_A, "2026-12-02")) })
    expect(words()).toBe("Gate passed")
  })

  it("says why in the hint when the database refuses the pass, and leaves the gate ready to try again", async () => {
    const learn = learnOf(gateFacts(ITEMS_A), { gatePass: vi.fn(async () => ({ ok: false as const, kind: "NO_CONNECTION" as const, text: "No connection. The screen shows what was saved last." })) })
    show(subject("python", "PYG-1"), { learn })
    reveal()
    await hold()
    expect(hint()).toBe("No connection. The screen shows what was saved last.")
    expect(words()).toBe("Pass this gate")
    expect(button().disabled).toBe(false)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200)
    })
    expect(hint()).toContain("Hold to pass")
  })

  it("keeps the button shut before the first read of the database has worked, and shows the words of a read that failed", () => {
    show(subject("python", "PYG-1"), { learn: learnOf(gateFacts(ITEMS_A), { loaded: false, problem: "No connection. The screen shows what was saved last." }) })
    reveal()
    expect(button().disabled).toBe(true)
    expect(q(".ab-learn-cproblem").textContent).toBe("No connection. The screen shows what was saved last.")
  })

  it("makes a new page for another gate: the answer seen on the first one is not carried over", () => {
    const learn = learnOf({ items: doneFacts(itemIds("python")).items, regions: {} })
    show(subject("python", "PYG-1"), { learn })
    reveal()
    expect(button().disabled).toBe(false)
    again(subject("python", "PYG-2"), { learn })
    expect(q("[data-card]").dataset.card).toBe("PYG-2")
    expect(hint()).toBe("Open the answer first")
    expect(button().disabled).toBe(true)
  })
})
