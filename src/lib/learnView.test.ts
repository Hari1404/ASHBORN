import { describe, expect, it } from "vitest"
import { FROZEN_GATE_TAGS, FROZEN_REGION_KEYS } from "../data/learn/frozenIds"
import { SUBJECT_COLOURS, SUBJECT_IDS } from "../data/learn/subjectColours"
import type { LearnItem, LearnRegion, LearnSubject } from "../data/learn/tier1"
import { LEARN_INDEX, NO_FACTS, buildLearnIndex, regionLimitDays, type LearnFacts } from "./learnRules"
import { guideHash, parseAddress } from "./screens"
import {
  OPEN_TIER,
  TIER_COUNT,
  capFirst,
  daysText,
  gateReason,
  gateTagMap,
  guideOrder,
  hubTiles,
  inlineParts,
  plainText,
  regionLetter,
  resolveGuideAddress,
  subjectView,
  tierClosedMessage,
  tierTabs,
} from "./learnView"

// What the Learn screen shows (Packet 12B, chunk 2). First on the real Tier 1 content, then on a small made up one.
function item(id: string, t: string): LearnItem {
  return { id, t, y: "y", c: "c", a: "a", learn: [], ab: [] }
}

function region(subject: string, id: string, n: string, idea: string, items: LearnItem[]): LearnRegion {
  return { key: `${subject}/${id}`, id, n, idea, needsText: "", items, task: { t: "t", u: "u", k: "k", a: "a" } }
}

const SMALL: readonly LearnSubject[] = [
  {
    id: "python",
    name: "Python",
    code: "PY",
    regions: [
      region("python", "A", "Values", "a program keeps `values` under names.", [item("PY-1", "Run a `file`"), item("PY-2", "Variables")]),
      region("python", "B", "Text", "text is a value too.", [item("PY-3", "Strings")]),
    ],
  },
  {
    id: "numpy",
    name: "NumPy",
    code: "NP",
    regions: [region("numpy", "NP-A", "Arrays", "arrays hold many numbers.", [item("NP-1", "Make an array")])],
  },
]
const SMALL_INDEX = buildLearnIndex(SMALL, {}, {})

function factsDone(...ids: string[]): LearnFacts {
  const items: Record<string, { startedDay: string; doneDay: string | null }> = {}
  for (const id of ids) items[id] = { startedDay: "2026-11-26", doneDay: "2026-11-26" }
  return { items, regions: {} }
}

describe("the tiers", () => {
  it("has six tabs and only Tier 1 is open", () => {
    const tabs = tierTabs()
    expect(tabs).toHaveLength(TIER_COUNT)
    expect(tabs.map((t) => t.n)).toEqual([1, 2, 3, 4, 5, 6])
    expect(tabs.filter((t) => t.open).map((t) => t.n)).toEqual([OPEN_TIER])
  })

  it("shows 0 / 147 on Tier 1 with the real content and no facts", () => {
    const first = tierTabs()[0]
    expect(first).toEqual({ n: 1, open: true, label: "Tier 1", count: "0 / 147", progress: 0, finished: false })
  })

  it("shows the closed tiers as not started with an empty line", () => {
    for (const t of tierTabs().slice(1)) {
      expect(t).toEqual({ n: t.n, open: false, label: `Tier ${t.n}`, count: "not started", progress: 0, finished: false })
    }
  })

  it("counts done items of all subjects in Tier 1 and finishes it when all are done", () => {
    const some = tierTabs(SMALL_INDEX, factsDone("PY-1", "NP-1"))[0]
    expect(some.count).toBe("2 / 4")
    expect(some.progress).toBe(0.5)
    expect(some.finished).toBe(false)
    const all = tierTabs(SMALL_INDEX, factsDone("PY-1", "PY-2", "PY-3", "NP-1"))[0]
    expect(all.count).toBe("4 / 4")
    expect(all.finished).toBe(true)
  })

  it("does not finish a tier that has no items", () => {
    const empty = buildLearnIndex([], {}, {})
    expect(tierTabs(empty)[0]).toMatchObject({ count: "0 / 0", progress: 0, finished: false })
  })

  it("says what a closed tier says in the page", () => {
    expect(tierClosedMessage(3)).toBe("Tier 3 is closed. It opens only when you say so.")
  })
})

describe("words of the content", () => {
  it("marks code between backticks and keeps the rest plain", () => {
    expect(inlineParts("use `print` to show it")).toEqual([
      { text: "use ", code: false },
      { text: "print", code: true },
      { text: " to show it", code: false },
    ])
  })

  it("returns nothing for an empty text and one plain part for text without a backtick", () => {
    expect(inlineParts("")).toEqual([])
    expect(inlineParts("plain words")).toEqual([{ text: "plain words", code: false }])
  })

  it("starts and ends with code, and keeps two codes apart", () => {
    expect(inlineParts("`a` and `b`")).toEqual([
      { text: "a", code: true },
      { text: " and ", code: false },
      { text: "b", code: true },
    ])
    expect(inlineParts("`only`")).toEqual([{ text: "only", code: true }])
  })

  it("keeps a lone backtick as plain text and never loses a character", () => {
    expect(inlineParts("a `b")).toEqual([{ text: "a `b", code: false }])
    expect(inlineParts("`a` and `b")).toEqual([
      { text: "a", code: true },
      { text: " and `b", code: false },
    ])
    for (const text of ["x `y` z", "`", "``", "a``b", "`a`b`c"]) {
      const back = inlineParts(text)
        .map((p) => (p.code ? "`" + p.text + "`" : p.text))
        .join("")
      expect(back.replace(/`/g, "")).toBe(text.replace(/`/g, ""))
    }
  })

  it("strips the backticks for a plain title and capitalises the first letter", () => {
    expect(plainText("Run a `file` now")).toBe("Run a file now")
    expect(capFirst("a program")).toBe("A program")
    expect(capFirst("")).toBe("")
    expect(capFirst("Already")).toBe("Already")
  })

  it("shows the letter of a region", () => {
    expect(regionLetter("A")).toBe("A")
    expect(regionLetter("NP-A")).toBe("A")
    expect(regionLetter("PD-F")).toBe("F")
    expect(regionLetter("TA")).toBe("A")
    expect(regionLetter("TB")).toBe("B")
  })
})

describe("the hub tiles", () => {
  it("has one tile per subject in the order of the content, with the subject colour", () => {
    const tiles = hubTiles()
    expect(tiles.map((t) => t.id)).toEqual([...SUBJECT_IDS])
    for (const t of tiles) expect(t.colour).toBe(SUBJECT_COLOURS[t.id])
  })

  it("reads 0 of n for every subject on the real content, and the totals are 147 and 36", () => {
    const tiles = hubTiles()
    expect(tiles.every((t) => t.done === 0 && !t.finished && t.progress === 0)).toBe(true)
    expect(tiles.reduce((a, t) => a + t.total, 0)).toBe(147)
    expect(tiles.reduce((a, t) => a + t.regions, 0)).toBe(36)
    const python = tiles[0]
    expect(python.code).toBe("PY")
    expect(python.name).toBe("Python")
    expect(python.regions).toBe(11)
    expect(python.line).toBe(`0 / ${python.total} finished \u00b7 11 regions`)
  })

  it("counts done items and finishes a subject", () => {
    const part = hubTiles(SMALL_INDEX, factsDone("PY-1"))[0]
    expect(part).toMatchObject({ done: 1, total: 3, finished: false, lineDone: "1 / 3 finished" })
    expect(part.progress).toBeCloseTo(1 / 3)
    const full = hubTiles(SMALL_INDEX, factsDone("PY-1", "PY-2", "PY-3"))[0]
    expect(full).toMatchObject({ done: 3, finished: true, progress: 1, lineDone: "Finished", line: "Finished \u00b7 2 regions" })
  })

  it("says 1 region, not 1 regions", () => {
    expect(hubTiles(SMALL_INDEX)[1].lineRegions).toBe("1 region")
  })

  it("does not call a subject without items finished", () => {
    const empty = buildLearnIndex([{ id: "git", name: "Git", code: "GT", regions: [] }], {}, {})
    expect(hubTiles(empty)[0]).toMatchObject({ total: 0, finished: false, progress: 0 })
  })
})

describe("the subject view", () => {
  it("is null for a subject that the content does not have", () => {
    expect(subjectView("git", SMALL_INDEX)).toBeNull()
  })

  it("lists the regions and item tiles in the order of the content", () => {
    const v = subjectView("python", SMALL_INDEX)
    expect(v).not.toBeNull()
    expect(v?.regions.map((r) => r.key)).toEqual(["python/A", "python/B"])
    expect(v?.regions[0].items.map((i) => i.id)).toEqual(["PY-1", "PY-2"])
    expect(v?.total).toBe(3)
    expect(v?.colour).toBe(SUBJECT_COLOURS.python)
  })

  it("writes the region heading, the idea with a capital letter and the code marked", () => {
    const r = subjectView("python", SMALL_INDEX)?.regions[0]
    expect(r?.heading).toBe("Region A \u00b7 Values")
    expect(r?.idea).toEqual([
      { text: "A program keeps ", code: false },
      { text: "values", code: true },
      { text: " under names.", code: false },
    ])
  })

  it("shows an item title without backticks", () => {
    expect(subjectView("python", SMALL_INDEX)?.regions[0].items[0].title).toBe("Run a file")
  })

  it("shows the short letter of a region whose id has a prefix", () => {
    const r = subjectView("numpy", SMALL_INDEX)?.regions[0]
    expect(r?.letter).toBe("A")
    expect(r?.heading).toBe("Region A \u00b7 Arrays")
  })

  it("counts done items per region and finishes a region", () => {
    const v = subjectView("python", SMALL_INDEX, factsDone("PY-1", "PY-2"))
    expect(v?.done).toBe(2)
    expect(v?.regions[0]).toMatchObject({ done: 2, total: 2, finished: true, progress: 1, count: "Region finished \u2726", gate: { tag: "PYG-1", status: "open", href: "#guide/python/PYG-1" } })
    expect(v?.regions[1]).toMatchObject({ done: 0, total: 1, finished: false, progress: 0, count: "0 / 1 finished" })
    expect(v?.regions[0].items.map((i) => i.done)).toEqual([true, true])
  })

  it("has no done item and no finished region without facts, for every subject of the real content", () => {
    for (const id of SUBJECT_IDS) {
      const v = subjectView(id)
      expect(v).not.toBeNull()
      expect(v?.done).toBe(0)
      for (const r of v?.regions ?? []) {
        expect(r.finished).toBe(false)
        expect(r.count).toBe(`0 / ${r.items.length} finished`)
        expect(r.items.every((i) => !i.done)).toBe(true)
      }
    }
  })

  it("holds all 147 items and 36 regions on the real content, each item once", () => {
    const ids = SUBJECT_IDS.flatMap((id) => subjectView(id)?.regions.flatMap((r) => r.items.map((i) => i.id)) ?? [])
    expect(ids).toHaveLength(147)
    expect(new Set(ids).size).toBe(147)
    expect(SUBJECT_IDS.reduce((a, id) => a + (subjectView(id)?.regions.length ?? 0), 0)).toBe(36)
  })

  it("shows no backtick in any title or region name of the real content, and the first idea letter is a capital", () => {
    for (const id of SUBJECT_IDS) {
      for (const r of subjectView(id)?.regions ?? []) {
        expect(r.name.includes("`")).toBe(false)
        expect(r.idea.length).toBeGreaterThan(0)
        expect(r.idea[0].text.charAt(0)).toBe(r.idea[0].text.charAt(0).toUpperCase())
        for (const i of r.items) expect(i.title.includes("`")).toBe(false)
      }
    }
  })
})

describe("resolveGuideAddress", () => {
  const at = (hash: string) => resolveGuideAddress(parseAddress(hash).guide, SMALL_INDEX)

  it("opens the hub for #guide", () => {
    expect(at("#guide")).toEqual({ view: "hub", hash: "#guide", notice: null })
  })

  it("opens a subject", () => {
    expect(at("#guide/python")).toEqual({ view: "subject", subject: "python", item: null, hash: "#guide/python", notice: null })
  })

  it("opens a subject with an item marked", () => {
    expect(at("#guide/python/PY-2")).toEqual({
      view: "subject",
      subject: "python",
      item: "PY-2",
      hash: "#guide/python/PY-2",
      notice: null,
    })
  })

  it("is lenient with letters and gives the exact address back", () => {
    expect(at("#guide/Python/py-2")).toEqual({ view: "subject", subject: "python", item: "PY-2", hash: "#guide/python/PY-2", notice: null })
    expect(at("#guide/NUMPY")).toMatchObject({ view: "subject", subject: "numpy", hash: "#guide/numpy" })
  })

  it("opens the hub with a notice for a subject that does not exist", () => {
    expect(at("#guide/cobol")).toEqual({ view: "hub", hash: "#guide", notice: 'There is no subject "cobol". These are the subjects.' })
  })

  it("keeps the subject, and says so, for an item that does not exist", () => {
    expect(at("#guide/python/PY-99")).toEqual({
      view: "subject",
      subject: "python",
      item: null,
      hash: "#guide/python",
      notice: 'There is no item "PY-99" in Python.',
    })
  })

  it("does not open an item of another subject", () => {
    const r = at("#guide/python/NP-1")
    expect(r).toMatchObject({ view: "subject", subject: "python", item: null, hash: "#guide/python" })
    expect(r.notice).toBe('There is no item "NP-1" in Python.')
  })

  it("cuts a very long word in the notice", () => {
    const r = at(`#guide/${"x".repeat(60)}`)
    expect(r.notice).toBe(`There is no subject "${"x".repeat(24)}...". These are the subjects.`)
  })

  it("opens the hub, without a notice, when the words are not read by parseAddress", () => {
    expect(at("#guide/py%20thon")).toEqual({ view: "hub", hash: "#guide", notice: null })
  })

  it("never throws, whatever the address", () => {
    const wild = ["", "#", "#guide/", "#guide//", "#guide/python/", "#guide/python/PY-1/more", "#guide/__proto__", "#guide/python/__proto__", "#guide/constructor/toString"]
    for (const hash of wild) expect(() => at(hash)).not.toThrow()
  })

  it("gives an address that resolves to itself", () => {
    for (const hash of ["#guide", "#guide/python", "#guide/python/PY-3", "#guide/NUMPY/np-1", "#guide/cobol", "#guide/python/PY-99"]) {
      const first = at(hash)
      expect(at(first.hash)).toMatchObject({ view: first.view, hash: first.hash, notice: null })
    }
  })

  it("builds the same address as guideHash", () => {
    expect(at("#guide/python/PY-1").hash).toBe(guideHash("python", "PY-1"))
  })

  it("opens every subject and every item of the real content", () => {
    for (const id of SUBJECT_IDS) {
      expect(resolveGuideAddress({ subject: id, item: null })).toMatchObject({ view: "subject", subject: id, notice: null })
    }
    for (const [itemId, found] of LEARN_INDEX.items) {
      expect(resolveGuideAddress({ subject: found.subject, item: itemId.toLowerCase() })).toMatchObject({
        view: "subject",
        subject: found.subject,
        item: itemId,
        notice: null,
      })
    }
  })
})

describe("no facts", () => {
  it("is the default of every function", () => {
    expect(tierTabs()).toEqual(tierTabs(LEARN_INDEX, NO_FACTS))
    expect(hubTiles()).toEqual(hubTiles(LEARN_INDEX, NO_FACTS))
    expect(subjectView("python")).toEqual(subjectView("python", LEARN_INDEX, NO_FACTS))
  })
})

// The gate tags (Packet 12G1): one tag for each region, worked out from the content and frozen.
describe("the gate tags", () => {
  it("are the 36 frozen tags, one for each region key, in the order of the region keys", () => {
    const tags = gateTagMap()
    expect(FROZEN_GATE_TAGS).toHaveLength(36)
    expect(new Set(FROZEN_GATE_TAGS).size).toBe(36)
    expect(FROZEN_REGION_KEYS.map((key) => tags.byKey.get(key))).toEqual([...FROZEN_GATE_TAGS])
    expect(tags.byTag.size).toBe(36)
  })

  it("are the prefix of the items of the subject, a G, a dash and the place of the region, from 1", () => {
    const tags = gateTagMap()
    expect(tags.byKey.get("python/A")).toBe("PYG-1")
    expect(tags.byKey.get("python/K")).toBe("PYG-11")
    expect(tags.byKey.get("numpy/NP-F")).toBe("NPG-6")
    expect(tags.byKey.get("pandas/PD-F")).toBe("PDG-1")
    expect(tags.byKey.get("terminal/TB")).toBe("TMG-2")
    expect(tags.byKey.get("git/D")).toBe("GTG-4")
    expect(tags.byKey.get("la/C")).toBe("LAG-3")
    expect(tags.byKey.get("prob/D")).toBe("PBG-4")
  })

  it("never look like an item id, so an address can tell a gate from an item", () => {
    for (const tag of FROZEN_GATE_TAGS) expect(LEARN_INDEX.items.has(tag)).toBe(false)
  })

  it("sit just after the last item of their region in the order of the subject", () => {
    expect(guideOrder(LEARN_INDEX, "PY-5")).toBe(4)
    expect(guideOrder(LEARN_INDEX, "PYG-1")).toBe(4.5)
    expect(guideOrder(LEARN_INDEX, "PY-6")).toBe(5)
  })

  it("make every region carry its gate tile, locked while its items are open, then open, with the address of the gate", () => {
    const v = subjectView("python")
    expect(v?.regions[0]?.gate).toMatchObject({ tag: "PYG-1", status: "locked", href: "#guide/python/PYG-1" })
    expect(v?.regions.every((r) => r.gate.tag !== "" && r.gate.title !== "")).toBe(true)
    const done = subjectView("python", LEARN_INDEX, { items: Object.fromEntries(["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"].map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])), regions: {} })
    expect(done?.regions[0]?.gate.status).toBe("open")
    const passed = subjectView("python", LEARN_INDEX, { items: done === null ? {} : {}, regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: "2026-11-05" } } })
    expect(passed?.regions[0]?.gate.status).toBe("passed")
  })

  it("say why a locked gate is locked: the items still to finish, first not done to last, and nothing once it is open or passed", () => {
    const done = (ids: string[]): LearnFacts => ({ items: Object.fromEntries(ids.map((id) => [id, { startedDay: "2026-11-01", doneDay: "2026-11-02" }])), regions: {} })
    expect(gateReason(LEARN_INDEX, "python/A")).toBe("Finish PY-1 to PY-5 first")
    expect(gateReason(LEARN_INDEX, "python/A", done(["PY-1", "PY-2", "PY-3"]))).toBe("Finish PY-4 to PY-5 first")
    expect(gateReason(LEARN_INDEX, "python/A", done(["PY-1", "PY-2", "PY-3", "PY-4"]))).toBe("Finish PY-5 first")
    expect(gateReason(LEARN_INDEX, "python/A", done(["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"]))).toBeNull()
    expect(gateReason(LEARN_INDEX, "python/A", { items: {}, regions: { "python/A": { startedDay: "2026-11-01", gatePassedDay: "2026-11-05" } } })).toBeNull()
    expect(subjectView("python")?.regions[0]?.gate.reason).toBe("Finish PY-1 to PY-5 first")
    expect(subjectView("python", LEARN_INDEX, done(["PY-1", "PY-2", "PY-3", "PY-4", "PY-5"]))?.regions[0]?.gate.reason).toBeNull()
  })

  it("open from an address: a gate tag of the subject names the gate, in any letters; another subject's tag does not", () => {
    expect(resolveGuideAddress({ subject: "python", item: "pyg-1" })).toEqual({ view: "subject", subject: "python", item: "PYG-1", hash: "#guide/python/PYG-1", notice: null })
    expect(resolveGuideAddress({ subject: "numpy", item: "PYG-1" })).toMatchObject({ view: "subject", subject: "numpy", item: null })
    expect(resolveGuideAddress({ subject: "python", item: "PYG-99" })).toMatchObject({ item: null })
  })
})

describe("the days tag of a region (DECISIONS_LEARN.md 19ae)", () => {
  const started = (key: string, startedDay: string, over: Partial<LearnFacts["regions"][string]> = {}): LearnFacts => ({
    items: {},
    regions: { [key]: { startedDay, gatePassedDay: null, ...over } },
  })

  it("is the words just started on day 1, then the number of days, and 1 day only for a region passed on its first day", () => {
    expect(daysText(1, "running")).toBe("Just started")
    expect(daysText(2, "running")).toBe("2 days")
    expect(daysText(10, "late")).toBe("10 days")
    expect(daysText(1, "done")).toBe("1 day")
    expect(daysText(1, "late")).toBe("1 day")
    expect(daysText(1, "aside")).toBe("1 day")
  })

  it("is not there without facts, without today, or for a region that was never started", () => {
    for (const r of subjectView("python", SMALL_INDEX, NO_FACTS, "2026-12-10")?.regions ?? []) expect(r.days).toBeNull()
    for (const r of subjectView("python", SMALL_INDEX, started("python/A", "2026-12-01"))?.regions ?? []) expect(r.days).toBeNull()
    const v = subjectView("python", SMALL_INDEX, started("python/A", "2026-12-01"), "2026-12-10")
    expect(v?.regions[0].days).not.toBeNull()
    expect(v?.regions[1].days).toBeNull()
  })

  it("says the days since the start, counting the start day: 1 December to 10 December is 10 days", () => {
    const v = subjectView("python", LEARN_INDEX, started("python/F", "2026-12-01"), "2026-12-10")
    const f = v?.regions.find((r) => r.key === "python/F")
    expect(f?.days).toEqual({ text: "10 days", tone: "running", flick: 8 })
    expect(v?.regions.filter((r) => r.days !== null)).toHaveLength(1)
  })

  it("says just started with no flicker on the day of the start", () => {
    const v = subjectView("python", LEARN_INDEX, started("python/B", "2026-12-10"), "2026-12-10")
    expect(v?.regions.find((r) => r.key === "python/B")?.days).toEqual({ text: "Just started", tone: "running", flick: null })
  })

  it("goes red on the limit day without a flicker, and the number says the days, not the limit", () => {
    const limit = regionLimitDays(LEARN_INDEX, "python/B")
    const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}`
    const red = subjectView("python", LEARN_INDEX, started("python/B", day(1)), day(limit))
    expect(red?.regions[1].days).toEqual({ text: `${limit} days`, tone: "late", flick: null })
    const before = subjectView("python", LEARN_INDEX, started("python/B", day(1)), day(limit - 1))
    expect(before?.regions[1].days).toMatchObject({ tone: "running", flick: 8 })
  })

  it("goes green and stops when the gate is passed, and keeps the Region finished words as they were", () => {
    const f: LearnFacts = {
      items: Object.fromEntries(LEARN_INDEX.regions.get("python/H")?.itemIds.map((id) => [id, { startedDay: "2026-12-01", doneDay: "2026-12-05" }]) ?? []),
      regions: { "python/H": { startedDay: "2026-12-01", gatePassedDay: "2026-12-07" } },
    }
    const h = subjectView("python", LEARN_INDEX, f, "2027-03-01")?.regions.find((r) => r.key === "python/H")
    expect(h?.days).toEqual({ text: "7 days", tone: "done", flick: null })
    expect(h?.count).toBe("Region finished \u2726")
  })

  it("never draws the limit anywhere in the view", () => {
    const v = subjectView("python", LEARN_INDEX, started("python/A", "2026-12-01"), "2026-12-03")
    expect(JSON.stringify(v?.regions[0].days)).not.toContain("limit")
    expect(v?.regions[0].days?.text).toBe("3 days")
  })
})
