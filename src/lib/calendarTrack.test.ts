import { describe, expect, it } from "vitest"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import { buildLearnIndex, regionLimitDays, type LearnFacts } from "@/lib/learnRules"
import { TRACK_AT_FIRST, barHeight, barTail, oathSpans, outlinePath, learnFactsOfRegions, oathDayOf, oathRunOfDay, regionLanes, regionWords, rowBars, shownRegions, trackFiltersStep, trackRegionLine, trackRegions, trackSummary, type TrackRegion } from "@/lib/calendarTrack"

// AB:CALENDAR.TESTS:START
// Tests of the rules of the Track view (src/lib/calendarTrack.ts).
const index = buildLearnIndex(TIER1_SUBJECTS, {}, {})
const facts = (regions: Record<string, unknown>) => ({ regions }) as unknown as LearnFacts
const region = (startedDay: string, gatePassedDay: string | null = null, gateSetAsideDay: string | null = null) => ({ startedDay, gatePassedDay, gateSetAsideDay })

describe("trackRegions", () => {
  it("runs an open region to today and a passed one to its pass day, oldest first", () => {
    const rows = trackRegions(index, facts({ "python/B": region("2026-12-10"), "python/A": region("2026-12-01", "2026-12-07") }), "2026-12-01", "2026-12-31", "2026-12-11")
    expect(rows.map((r) => [r.key, r.from, r.to, r.days])).toEqual([["python/A", "2026-12-01", "2026-12-07", 7], ["python/B", "2026-12-10", "2026-12-11", 2]])
  })
  it("leaves out a region the content does not know", () => {
    const rows = trackRegions(index, facts({ "zzz/Q": region("2026-12-01"), "python/A": region("2026-12-01") }), "2026-12-01", "2026-12-31", "2026-12-11")
    expect(rows.map((r) => r.key)).toEqual(["python/A"])
  })
  it("leaves out a region outside the range", () => {
    expect(trackRegions(index, facts({ "python/A": region("2026-10-01", "2026-10-05") }), "2026-12-01", "2026-12-31", "2026-12-11")).toEqual([])
  })
  it("is late from the limit day", () => {
    const limit = regionLimitDays(index, "python/A")
    const rows = trackRegions(index, facts({ "python/A": region("2026-01-01") }), "2026-01-01", "2026-12-31", "2026-12-11")
    expect(rows[0]?.days).toBeGreaterThanOrEqual(limit)
    expect(rows[0]?.tone).toBe("late")
  })
})

describe("oathRunOfDay", () => {
  const runs = [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }, { startedDay: "2026-12-07", endedDay: null }]
  it("says kept, broke and nothing", () => {
    const at = (day: string) => oathRunOfDay(runs, day, "2026-12-10")
    expect([at("2026-12-04"), at("2026-12-05"), at("2026-12-06"), at("2026-12-10"), at("2026-12-11")]).toEqual(["kept", "broke", null, "kept", null])
  })
})

describe("oathDayOf", () => {
  const runs = [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }, { startedDay: "2026-12-07", endedDay: null }]
  it("counts the days of a run, the first day is day 1", () => {
    expect(oathDayOf(runs, "2026-12-01", "2026-12-10")).toEqual({ state: "kept", n: 1 })
    expect(oathDayOf(runs, "2026-12-04", "2026-12-10")).toEqual({ state: "kept", n: 4 })
    expect(oathDayOf(runs, "2026-12-10", "2026-12-10")).toEqual({ state: "kept", n: 4 })
  })
  it("says broke on the day a run ended, nothing between runs and nothing after today", () => {
    expect(oathDayOf(runs, "2026-12-05", "2026-12-10")).toEqual({ state: "broke", n: 0 })
    expect(oathDayOf(runs, "2026-12-06", "2026-12-10")).toBeNull()
    expect(oathDayOf(runs, "2026-12-11", "2026-12-10")).toBeNull()
    expect(oathDayOf([], "2026-12-04", "2026-12-10")).toBeNull()
  })
  it("calls the day a run ended and a new one began broke, and counts the new run from the next day", () => {
    const same = [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }, { startedDay: "2026-12-05", endedDay: null }]
    expect(oathDayOf(same, "2026-12-05", "2026-12-10")).toEqual({ state: "broke", n: 0 })
    expect(oathDayOf(same, "2026-12-06", "2026-12-10")).toEqual({ state: "kept", n: 2 })
  })
})

describe("learnFactsOfRegions and regionWords", () => {
  it("makes the facts of Learn from the rows, so that trackRegions can run on them", () => {
    const facts = learnFactsOfRegions([{ regionKey: "python/A", startedDay: "2026-12-01", gatePassedDay: "2026-12-07", gateSetAsideDay: null }])
    expect(facts.regions["python/A"]).toEqual({ startedDay: "2026-12-01", gatePassedDay: "2026-12-07", gateSetAsideDay: null })
    expect(trackRegions(index, facts, "2026-12-01", "2026-12-31", "2026-12-11").map((r) => r.key)).toEqual(["python/A"])
  })
  it("gives the code, the name and the title of a region, and the key itself for one it does not know", () => {
    expect(regionWords(index, "python/A")).toEqual({ code: "PY\u00b7A", name: "Python A", title: "Values and variables" })
    expect(regionWords(index, "numpy/NP-B")).toMatchObject({ code: "NP\u00b7B", name: "NumPy B" })
    expect(regionWords(index, "terminal/TA")).toMatchObject({ code: "TM\u00b7A", name: "Terminal A" })
    expect(regionWords(index, "nothing/Z")).toEqual({ code: "nothing/Z", name: "nothing/Z", title: "nothing/Z" })
  })
})
const row = (key: string, from: string, to: string, tone: TrackRegion["tone"], state: TrackRegion["state"], days = 5): TrackRegion => ({ key, from, to, days, tone, state })
const A = row("a", "2026-12-01", "2026-12-07", "done", "passed", 7)
const B = row("b", "2026-12-05", "2026-12-20", "late", "open", 16)
const C = row("c", "2026-12-08", "2026-12-20", "running", "open", 13)

describe("the filters of the Track", () => {
  it("clears the picks when a status is chosen, and goes back to Everything when a region is picked under Oath", () => {
    const picked = trackFiltersStep(trackFiltersStep(TRACK_AT_FIRST, { type: "show", show: "oath" }), { type: "pick", key: "a" })
    expect([picked.show, picked.picked]).toEqual(["all", ["a"]])
    expect(trackFiltersStep(picked, { type: "status", status: "late" }).picked).toEqual([])
    expect(trackFiltersStep(picked, { type: "pick", key: "a" }).picked).toEqual([])
  })
  it("shows by status, then by pick, and ignores a pick that is not in the month", () => {
    const keys = (f: typeof TRACK_AT_FIRST) => shownRegions([A, B, C], f).map((r) => r.key)
    expect(keys({ ...TRACK_AT_FIRST, status: "late" })).toEqual(["b"])
    expect(keys({ ...TRACK_AT_FIRST, picked: ["c"] })).toEqual(["c"])
    expect(keys({ ...TRACK_AT_FIRST, picked: ["zz"] })).toEqual(["a", "b", "c"])
  })
  it("starts on Weeks, with Lines as the second drawing", () => {
    expect(TRACK_AT_FIRST.mode).toBe("weeks")
    expect(trackFiltersStep(TRACK_AT_FIRST, { type: "mode", mode: "lines" }).mode).toBe("lines")
  })
  it("sorts longest first in Lines only", () => {
    expect(shownRegions([A, B, C], { ...TRACK_AT_FIRST, longest: true, mode: "lines" }).map((r) => r.key)).toEqual(["b", "c", "a"])
    expect(shownRegions([A, B, C], { ...TRACK_AT_FIRST, longest: true, mode: "weeks" }).map((r) => r.key)).toEqual(["a", "b", "c"])
  })
})

describe("the words of the Track", () => {
  it("counts the regions", () => {
    expect(trackSummary([A, B, C])).toBe("3 items \u00b7 2 open, 1 late")
    expect(trackSummary([])).toBe("No region ran this month.")
  })
  it("says how a region stands", () => {
    expect(trackRegionLine(B, "B")).toBe("B \u00b7 started Sat 5 Dec \u00b7 day 16, running late")
    expect(trackRegionLine(A, "A")).toBe("A \u00b7 started Tue 1 Dec \u00b7 passed after 7 days")
    expect(trackRegionLine(row("d", "2026-12-01", "2026-12-01", "aside", "aside", 1), "D")).toBe("D \u00b7 started Tue 1 Dec \u00b7 set aside after 1 day")
  })
})

describe("the bars of a week", () => {
  it("gives overlapping regions lanes of their own, late first, and reuses a free lane", () => {
    expect([...regionLanes([A, B, C])]).toEqual([["b", 0], ["c", 1], ["a", 1]])
  })
  it("cuts a bar to the row, marks its true ends and closes up unused lanes", () => {
    const cells = [null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]
    const { rows, bars } = rowBars(cells, [A, B, C], regionLanes([A, B, C]))
    expect(rows).toBe(2)
    expect(bars.map((b) => [b.region.key, b.row, b.start, b.end, b.startsHere, b.endsHere])).toEqual([["a", 2, 2, 8, true, false], ["b", 1, 6, 8, true, false]])
  })
  it("keeps bars high enough for their words, thinner only when many lie over each other", () => {
    expect([barHeight(0, false), barHeight(1, false), barHeight(4, true), barHeight(5, false)]).toEqual([0, 20, 17, 14])
  })
  it("says how far a region got by the last day of a row, and how it ended", () => {
    expect(barTail("2026-11-30", "2026-12-06", null)).toBe("day 7")
    expect(barTail("2026-11-30", "2026-12-21", { state: "open", days: 22, late: true })).toBe("day 22, late")
    expect(barTail("2026-12-01", "2026-12-07", { state: "passed", days: 7, late: false })).toBe("7 days \u2713")
  })
  it("ends an Oath run the day before it broke", () => {
    expect(oathSpans([{ startedDay: "2026-12-01", endedDay: "2026-12-04" }, { startedDay: "2026-12-05", endedDay: "2026-12-05" }, { startedDay: "2026-12-06", endedDay: null }], "2026-12-09")).toEqual([
      { from: "2026-12-01", to: "2026-12-03", broke: true },
      { from: "2026-12-06", to: "2026-12-09", broke: false },
    ])
  })
  it("draws one outline round days in two rows, with no line between them", () => {
    const lines = [0, 10, 20, 30]
    const joined = outlinePath([[1, 0], [0, 1], [1, 1]], lines, lines, 2)
    expect([joined.split("M").length - 1, joined.split("A").length - 1]).toEqual([1, 6])
    expect(outlinePath([[0, 0], [1, 1]], lines, lines, 2).split("M").length - 1).toBe(2)
  })
})
// AB:CALENDAR.TESTS:END
