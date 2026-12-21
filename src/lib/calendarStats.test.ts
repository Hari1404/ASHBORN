import { describe, expect, it } from "vitest"
import { NO_CALENDAR_DATA, NO_FLOOR_INDEX, type CalendarData } from "@/lib/calendarRules"
import { statsOf, statsRange, statsSpan, statsStep, statsTitle } from "@/lib/calendarStats"

// AB:CALENDAR.TESTS:START
const data: CalendarData = {
  ...NO_CALENDAR_DATA,
  study: new Map(Object.entries({ "2026-12-07": 40, "2026-12-08": 500, "2026-12-14": 60, "2026-12-15": 90, "2026-12-17": 30 }).map(([d, m]) => [d, { minutes: m, sessions: 2 }])),
}

describe("the numbers of the Stats drawing", () => {
  it("finds the days of a week, a month and a year, and what to ask the database for", () => {
    expect(statsSpan("week", "2026-12-20")).toEqual({ from: "2026-12-14", to: "2026-12-20" })
    expect(statsSpan("month", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" })
    expect(statsRange("week", "2026-12-20")).toEqual({ from: "2026-12-07", to: "2026-12-20" })
    expect(statsRange("month", "2026-01-15")).toEqual({ from: "2025-12-01", to: "2026-01-31" })
    expect(statsRange("year", "2026-06-01")).toEqual({ from: "2026-01-01", to: "2026-12-31" })
    expect(statsStep("week", "2026-12-20", -1)).toBe("2026-12-13")
    expect(statsStep("month", "2026-01-31", 1)).toBe("2026-02-01")
    expect(statsStep("year", "2028-02-29", 1)).toBe("2029-02-01")
    expect(statsTitle("week", "2026-12-20")).toBe("14 Dec to 20 Dec 2026")
  })

  it("adds up a running week and compares it with the same days of the week before", () => {
    const stats = statsOf("week", "2026-12-15", data, NO_FLOOR_INDEX, "2026-12-15", () => "okay")
    expect(stats).toMatchObject({ counted: 2, minutes: 150, sessions: 4, studied: 2, streak: 2, before: 540, perDay: 75, best: { day: "2026-12-15", minutes: 90 }, sleepHours: null })
    expect(stats.bars).toHaveLength(7)
    expect(stats.colours.okay).toBe(2)
    expect(stats.weekdays.slice(0, 3)).toEqual([60, 90, 0])
  })

  it("has one bar for every month of a year and nothing to compare with", () => {
    const stats = statsOf("year", "2026-12-01", data, NO_FLOOR_INDEX, "2026-12-20", () => null)
    expect(stats.bars).toHaveLength(12)
    expect(stats.bars[11]?.minutes).toBe(720)
    expect(stats.before).toBeNull()
  })
})
// AB:CALENDAR.TESTS:END
