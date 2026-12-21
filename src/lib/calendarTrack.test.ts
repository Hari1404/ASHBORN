import { describe, expect, it } from "vitest"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import { buildLearnIndex, regionLimitDays, type LearnFacts } from "@/lib/learnRules"
import { learnFactsOfRegions, oathDayOf, oathRunOfDay, regionWords, trackRegions } from "@/lib/calendarTrack"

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
// AB:CALENDAR.TESTS:END
