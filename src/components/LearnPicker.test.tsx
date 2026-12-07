// @vitest-environment jsdom
/// <reference types="node" />
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The two-sides switch is a WebGL part (GooeyNav) that jsdom cannot draw, so it is replaced by a stand-in that draws one button for each side.
vi.mock("@/components/GooeyNav", async () => {
  const { createElement: h } = await import("react")
  return {
    default: (props: { items: { label: string }[]; onChange: (index: number) => void }) =>
      h("div", { className: "gooey-stub" }, props.items.map((item, i) => h("button", { key: i, type: "button", className: "gooey-side", onClick: () => props.onChange(i) }, item.label))),
  }
})

import { LEARN_INDEX, type LearnFacts } from "@/lib/learnRules"
import { labelOf, learnChoices } from "@/lib/timerLearn"
import LearnPicker from "./LearnPicker"

// AB:TIMER.TESTS:START
// The learn pick of the Pro Timer (LearnPicker.tsx): the started items are a flat list; the finished ones are shown one level at a time (tier, subject, region, item); choosing a group hides everything else;
// only a place with a finished item in it is listed (a tier, a subject or a region that is not started never shows); the sheet opens at the region of the picked item.
const subject = (id: string) => {
  const found = LEARN_INDEX.subjects.find((x) => x.id === id)
  if (found === undefined) throw new Error("the content needs " + id)
  return found
}
const python = subject("python")
const git = subject("git")
const ids = (of: { regions: readonly { items: readonly { id: string }[] }[] }, n: number) => (of.regions[n]?.items ?? []).map((i) => i.id)
const pyA = ids(python, 0)
const pyB = ids(python, 1)
const pyC = ids(python, 2)
const gtA = ids(git, 0)

function factsOf(started: string[], done: string[]): LearnFacts {
  const items: Record<string, { startedDay: string; doneDay: string | null }> = {}
  for (const id of started) items[id] = { startedDay: "2026-10-01", doneDay: null }
  for (const id of done) items[id] = { startedDay: "2026-10-01", doneDay: "2026-10-02" }
  return { items, regions: {} }
}

// Python A and B and Git A are finished, the first item of Python C is started. NumPy, pandas and the rest are not started.
const CHOICES = learnChoices(factsOf([pyC[0] ?? ""], [...pyA, ...pyB, ...gtA]))

let root: Root | null = null
let container: HTMLElement | null = null

type Props = Parameters<typeof LearnPicker>[0]
function show(over: Partial<Props> = {}): Props {
  const props: Props = { choices: CHOICES, loaded: true, pick: null, disabled: false, flat: false, onPick: vi.fn(), ...over }
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(LearnPicker, props)))
  return props
}

function all(selector: string): HTMLElement[] {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector))
}
function q(selector: string): HTMLElement {
  const found = document.body.querySelector<HTMLElement>(selector)
  if (found === null) throw new Error("not found: " + selector)
  return found
}
function click(element: HTMLElement) {
  act(() => element.click())
}
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ").trim()
const openSheet = () => click(q(".ab-learn-pill"))
const groupRows = () => all(".ab-learn-grouphead:not(.ab-learn-back)")
const rows = () => all(".ab-learn-row")
const back = () => q(".ab-learn-back")
const names = () => groupRows().map((g) => g.querySelector(".ab-learn-row-label")?.textContent)
const counts = () => groupRows().map((g) => g.querySelector(".ab-learn-count")?.textContent)
const titles = () => all(".ab-learn-sheet-title").map(text)
const goTo = (label: string) => click(groupRows().find((g) => g.querySelector(".ab-learn-row-label")?.textContent === label) as HTMLElement)
const reopen = () => {
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  })
  openSheet()
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.restoreAllMocks()
})

describe("LearnPicker: the first screen", () => {
  it("shows the started items flat, then the finished title and one row for Tier 1 with its count, and nothing of the other tiers", () => {
    show()
    openSheet()
    expect(rows().map(text)).toEqual([expect.stringContaining(pyC[0] ?? "")])
    expect(titles()).toEqual(["Working on", "Finished, for a review"])
    expect(names()).toEqual(["Tier 1"])
    expect(counts()).toEqual([String(pyA.length + pyB.length + gtA.length)])
    expect(all(".ab-learn-back")).toEqual([])
    for (const n of [2, 3, 4, 5, 6]) expect(text(q(".ab-learn-sheet"))).not.toContain("Tier " + n)
    expect(text(q(".ab-learn-sheet"))).not.toContain("not started")
  })

  it("draws no finished title and no group row when nothing is finished", () => {
    show({ choices: learnChoices(factsOf([pyC[0] ?? ""], [])) })
    openSheet()
    expect(titles()).toEqual(["Working on"])
    expect(groupRows()).toEqual([])
  })
})

describe("LearnPicker: choosing a group hides the rest", () => {
  it("a tier shows only its subjects with a finished item, with their counts, and hides the started items and the tier row", () => {
    show()
    openSheet()
    goTo("Tier 1")
    expect(names()).toEqual([python.name, git.name])
    expect(counts()).toEqual([String(pyA.length + pyB.length), String(gtA.length)])
    expect(text(back())).toBe("Tier 1")
    expect(rows()).toEqual([])
    expect(titles()).toEqual([])
    expect(text(q(".ab-learn-sheet"))).not.toContain("NumPy")
    expect(text(q(".ab-learn-sheet"))).not.toContain("pandas")
  })

  it("a subject shows only its own regions that have a finished item, and hides the other subjects", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(python.name)
    expect(names()).toEqual([python.regions[0]?.id + " \u00b7 " + python.regions[0]?.n, python.regions[1]?.id + " \u00b7 " + python.regions[1]?.n])
    expect(counts()).toEqual([String(pyA.length), String(pyB.length)])
    expect(text(back())).toBe("Tier 1 \u203a " + python.name)
    expect(text(q(".ab-learn-sheet"))).not.toContain(git.name)
    expect(text(q(".ab-learn-sheet"))).not.toContain(python.regions[2]?.n ?? "?")
  })

  it("a region shows only its items, in the order of the content, each marked review, and no group row", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(python.name)
    goTo(python.regions[1]?.id + " \u00b7 " + python.regions[1]?.n)
    expect(groupRows()).toEqual([])
    expect(rows().length).toBe(pyB.length)
    pyB.forEach((id, i) => expect(text(rows()[i] as HTMLElement)).toContain(id))
    expect(rows().every((r) => r.querySelector(".ab-learn-row-note")?.textContent === "review")).toBe(true)
    expect(text(back())).toBe("Tier 1 \u203a " + python.name + " \u203a " + python.regions[1]?.id + " \u00b7 " + python.regions[1]?.n)
  })

  it("the back row goes up one level at a time, back to the first screen with the started items again", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(git.name)
    click(back())
    expect(names()).toEqual([python.name, git.name])
    click(back())
    expect(names()).toEqual(["Tier 1"])
    expect(rows().length).toBe(1)
    expect(titles()).toEqual(["Working on", "Finished, for a review"])
    expect(all(".ab-learn-back")).toEqual([])
  })

  it("picking an item hands back a review label with the source of the item, and closes the sheet", () => {
    const props = show()
    openSheet()
    goTo("Tier 1")
    goTo(python.name)
    goTo(python.regions[0]?.id + " \u00b7 " + python.regions[0]?.n)
    const wanted = CHOICES.find((c) => c.id === pyA[2])
    if (wanted === undefined) throw new Error("the content needs a third item in Python A")
    click(rows().find((r) => text(r).includes(wanted.id)) as HTMLElement)
    expect(props.onPick).toHaveBeenCalledWith(labelOf(wanted, wanted.preset))
    expect(props.onPick).toHaveBeenCalledWith(expect.objectContaining({ what: "item:" + wanted.id, kind: "review" }))
    expect(all(".ab-learn-sheet")).toEqual([])
  })

  it("a started item on the first screen is still picked as a first pass", () => {
    const props = show()
    openSheet()
    click(rows()[0] as HTMLElement)
    expect(props.onPick).toHaveBeenCalledWith(expect.objectContaining({ what: "item:" + pyC[0], kind: "first" }))
  })
})

describe("LearnPicker: where the sheet opens, and what happens when the list changes under it", () => {
  it("opens at the region of the finished item that is picked, with its siblings only, and at the first screen for any other pick", () => {
    const picked = CHOICES.find((c) => c.id === pyB[1])
    if (picked === undefined) throw new Error("the content needs a second item in Python B")
    show({ pick: labelOf(picked, picked.preset) })
    openSheet()
    expect(text(back())).toBe("Tier 1 \u203a " + python.name + " \u203a " + python.regions[1]?.id + " \u00b7 " + python.regions[1]?.n)
    expect(rows().length).toBe(pyB.length)
    expect(rows().filter((r) => r.getAttribute("aria-pressed") === "true").map(text)).toEqual([expect.stringContaining(picked.id)])
    const started = CHOICES.find((c) => c.kind === "first")
    if (started === undefined) throw new Error("the test needs a started item")
    show({ pick: labelOf(started, started.preset) })
    reopen()
    expect(all(".ab-learn-back")).toEqual([])
    expect(names()).toEqual(["Tier 1"])
  })

  it("starts at the first screen again the next time, even after going deep", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(git.name)
    reopen()
    expect(names()).toEqual(["Tier 1"])
    expect(all(".ab-learn-back")).toEqual([])
  })

  it("falls back to the level above when the region on screen has no finished item any more (undone on another device)", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(python.name)
    goTo(python.regions[1]?.id + " \u00b7 " + python.regions[1]?.n)
    show({ choices: learnChoices(factsOf([pyC[0] ?? "", pyB[0] ?? ""], [...pyA, ...gtA])) })
    expect(text(back())).toBe("Tier 1 \u203a " + python.name)
    expect(names()).toEqual([python.regions[0]?.id + " \u00b7 " + python.regions[0]?.n])
  })

  it("falls back to the first screen when nothing is finished any more, and then lists the started items only", () => {
    show()
    openSheet()
    goTo("Tier 1")
    goTo(git.name)
    show({ choices: learnChoices(factsOf([pyC[0] ?? ""], [])) })
    expect(all(".ab-learn-back")).toEqual([])
    expect(titles()).toEqual(["Working on"])
    expect(rows().length).toBe(1)
  })

  it("shows a new subject as soon as something is finished in it, and not before", () => {
    show()
    openSheet()
    goTo("Tier 1")
    expect(text(q(".ab-learn-sheet"))).not.toContain("NumPy")
    const numpy = subject("numpy")
    show({ choices: learnChoices(factsOf([pyC[0] ?? ""], [...pyA, ...pyB, ...gtA, ...ids(numpy, 0)])) })
    expect(names()).toEqual([python.name, numpy.name, git.name])
  })
})

describe("LearnPicker: the keyboard and the focus", () => {
  it("puts the focus on the back row after going in, and on the row that was left after going back", () => {
    show()
    openSheet()
    goTo("Tier 1")
    expect(document.activeElement).toBe(back())
    goTo(git.name)
    expect(document.activeElement).toBe(back())
    click(back())
    expect(document.activeElement).toBe(groupRows().find((g) => g.dataset.key === "git"))
    click(back())
    expect(document.activeElement).toBe(groupRows().find((g) => g.dataset.key === "1"))
  })

  it("closes with Escape and with a tap outside the sheet, but not with a tap inside it", () => {
    show()
    openSheet()
    goTo("Tier 1")
    click(q(".ab-learn-sheet"))
    expect(all(".ab-learn-sheet").length).toBe(1)
    click(q(".ab-learn-dim"))
    expect(all(".ab-learn-sheet")).toEqual([])
    openSheet()
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(all(".ab-learn-sheet")).toEqual([])
  })

  it("gives each group row a name that says its count, so a screen reader hears more than a number", () => {
    show()
    openSheet()
    expect(groupRows()[0]?.getAttribute("aria-label")).toBe("Tier 1, " + (pyA.length + pyB.length + gtA.length) + " finished items")
    goTo("Tier 1")
    expect(back().getAttribute("aria-label")).toBe("Back from Tier 1")
  })
})

describe("LearnPicker: the pill is as it was", () => {
  it("says Reading while the facts are not read, says so when nothing is started, and is off while disabled", () => {
    show({ choices: [], loaded: true })
    expect(text(q(".ab-learn-pill"))).toBe("Start an item in Learn first")
    show({ loaded: false })
    expect(text(q(".ab-learn-pill"))).toBe("Reading...")
    show({ loaded: true, disabled: true })
    expect((q(".ab-learn-pill") as HTMLButtonElement).disabled).toBe(true)
  })
})
// AB:TIMER.TESTS:END
