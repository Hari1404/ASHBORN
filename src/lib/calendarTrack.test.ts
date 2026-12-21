import { describe, expect, it } from "vitest"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import { buildLearnIndex, regionLimitDays, type LearnFacts } from "@/lib/learnRules"
import { oathRunOfDay, trackRegions } from "@/lib/calendarTrack"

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
