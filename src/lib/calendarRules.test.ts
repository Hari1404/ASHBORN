import { describe, expect, it } from "vitest"
import {
  CALENDAR_RANGE_MAX_DAYS,
  CALENDAR_WEEK_STARTS_ON,
  MONTH_NAMES,
  NO_CALENDAR_DATA,
  NO_FLOOR_INDEX,
  WEEKDAY_NAMES,
  addMonths,
  conditionOfDay,
  dayInWords,
  daysInMonth,
  firstOfMonth,
  floorIndexOf,
  floorAttemptDay,
  floorOfDay,
  habitsOfDay,
  isDay,
  minutesText,
  monthRange,
  monthTitle,
  monthWeeks,
  periodLine,
  shortDay,
  weekStartOf,
  weekSummary,
  weekSummaryLines,
  weekdayHeaders,
  weekdayIndex,
  weekdayOf,
  yearBlocks,
  yearMonthOf,
  yearRange,
  type CalendarData,
  type CalendarOathDay,
} from "@/lib/calendarRules"
import { addDays, createFloorsState, daysBetween, type DayResult, type FloorsState } from "@/lib/floorsRules"
import { OATH_LEVEL_DEFAULTS, type OathSettings } from "@/lib/oathMaths"

// AB:CALENDAR.TESTS:START
// Tests of the rules of the Calendar (src/lib/calendarRules.ts, DECISIONS_CALENDAR.md, CONNECTIONS.md C118). The facts about the real calendar that are written as plain texts here (for example that 1 December 2026 is a Tuesday) were checked with a script, not worked out by hand.
const TODAY = "2026-12-20" // a Sunday

describe("the shape of the calendar", () => {
  it("starts the week on Monday and allows a Year in one call", () => {
    expect(CALENDAR_WEEK_STARTS_ON).toBe(1)
    expect(CALENDAR_RANGE_MAX_DAYS).toBeGreaterThanOrEqual(366)
    expect(WEEKDAY_NAMES).toHaveLength(7)
    expect(MONTH_NAMES).toHaveLength(12)
  })

  it("has the empty answer with no day in it", () => {
    expect(NO_CALENDAR_DATA.study.size).toBe(0)
    expect(NO_CALENDAR_DATA.oath.size).toBe(0)
    expect(NO_CALENDAR_DATA.settings).toBeNull()
  })
})

describe("isDay", () => {
  it.each(["2026-12-20", "2024-02-29", "0001-01-01", "2026-01-31"])("accepts the real day %j", (day) => {
    expect(isDay(day)).toBe(true)
  })

  it.each(["2026-02-30", "2025-02-29", "2026-13-01", "2026-00-10", "2026-1-1", "2026-12-20T00:00:00Z", " 2026-12-20", "", "20261220"])("refuses %j", (value) => {
    expect(isDay(value)).toBe(false)
  })

  it.each([null, undefined, 20261220, {}, [], true])("refuses a value that is not a text (%j)", (value) => {
    expect(isDay(value)).toBe(false)
  })
})

describe("days and months", () => {
  it("reads the year and the month of a day, and refuses a day that is not real", () => {
    expect(yearMonthOf("2026-12-20")).toEqual({ year: 2026, month: 12 })
    expect(yearMonthOf("2027-01-01")).toEqual({ year: 2027, month: 1 })
    expect(() => yearMonthOf("2026-02-30")).toThrow(/BAD_DAY/)
  })

  it("writes the first of a month with two digits", () => {
    expect(firstOfMonth({ year: 2026, month: 3 })).toBe("2026-03-01")
    expect(firstOfMonth({ year: 2026, month: 12 })).toBe("2026-12-01")
  })

  it("moves by months over the end of a year, forward and back", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 })
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 })
    expect(addMonths({ year: 2026, month: 12 }, 0)).toEqual({ year: 2026, month: 12 })
    expect(addMonths({ year: 2026, month: 12 }, 12)).toEqual({ year: 2027, month: 12 })
    expect(addMonths({ year: 2026, month: 1 }, -13)).toEqual({ year: 2024, month: 12 })
    expect(addMonths({ year: 2026, month: 6 }, 30)).toEqual({ year: 2028, month: 12 })
  })

  it("knows how many days a month has, leap years included", () => {
    expect(daysInMonth({ year: 2026, month: 12 })).toBe(31)
    expect(daysInMonth({ year: 2026, month: 4 })).toBe(30)
    expect(daysInMonth({ year: 2026, month: 2 })).toBe(28)
    expect(daysInMonth({ year: 2024, month: 2 })).toBe(29)
    expect(daysInMonth({ year: 2100, month: 2 })).toBe(28)
    expect(daysInMonth({ year: 2000, month: 2 })).toBe(29)
  })

  it("gives the weekday of a day (0 is Sunday) and refuses a day that is not real", () => {
    expect(weekdayOf("2026-12-20")).toBe(0)
    expect(weekdayOf("2026-12-01")).toBe(2)
    expect(weekdayOf("2026-12-31")).toBe(4)
    expect(() => weekdayOf("nonsense")).toThrow(/BAD_DAY/)
  })

  it("puts Monday first in the week: the place of a day in its week", () => {
    expect(weekdayIndex("2026-12-14")).toBe(0) // Monday
    expect(weekdayIndex("2026-12-17")).toBe(3) // Thursday
    expect(weekdayIndex("2026-12-20")).toBe(6) // Sunday
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14")
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14")
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28")
  })

  it("writes the header of the weekdays from Monday", () => {
    expect(weekdayHeaders()).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
  })
})

describe("the words for a day and a month", () => {
  it("says a day in words", () => {
    expect(dayInWords("2026-12-19")).toBe("Saturday 19 December 2026")
    expect(dayInWords("2026-12-01")).toBe("Tuesday 1 December 2026")
    expect(dayInWords("2024-02-29")).toBe("Thursday 29 February 2024")
  })

  it("says a month and a short day", () => {
    expect(monthTitle({ year: 2026, month: 12 })).toBe("December 2026")
    expect(monthTitle({ year: 2027, month: 1 })).toBe("January 2027")
    expect(shortDay("2026-12-14")).toBe("14 Dec")
    expect(shortDay("2027-01-03")).toBe("3 Jan")
  })
})

describe("monthWeeks and monthRange", () => {
  it("lays December 2026 in five whole weeks that begin on Mondays", () => {
    const weeks = monthWeeks({ year: 2026, month: 12 })
    expect(weeks).toHaveLength(5)
    for (const week of weeks) {
      expect(week).toHaveLength(7)
      expect(weekdayIndex(week[0]?.day ?? "")).toBe(0)
    }
    expect(weeks[0]?.[0]).toEqual({ day: "2026-11-30", inMonth: false })
    expect(weeks[0]?.[1]).toEqual({ day: "2026-12-01", inMonth: true })
    expect(weeks[4]?.[3]).toEqual({ day: "2026-12-31", inMonth: true })
    expect(weeks[4]?.[4]).toEqual({ day: "2027-01-01", inMonth: false })
    expect(weeks[4]?.[6]).toEqual({ day: "2027-01-03", inMonth: false })
  })

  it("has four weeks for a month that fills them exactly (February 2027) and six when it needs six (March 2026)", () => {
    const feb = monthWeeks({ year: 2027, month: 2 })
    expect(feb).toHaveLength(4)
    expect(feb.flat().every((cell) => cell.inMonth)).toBe(true)
    const march = monthWeeks({ year: 2026, month: 3 })
    expect(march).toHaveLength(6)
    expect(march[0]?.[6]).toEqual({ day: "2026-03-01", inMonth: true })
    expect(march[0]?.slice(0, 6).every((cell) => !cell.inMonth)).toBe(true)
  })

  it("shows every day of a month once, in order, for every month of ten years", () => {
    for (let year = 2020; year <= 2030; year++) {
      for (let month = 1; month <= 12; month++) {
        const ym = { year, month }
        const cells = monthWeeks(ym).flat()
        const inside = cells.filter((cell) => cell.inMonth).map((cell) => cell.day)
        const expected = Array.from({ length: daysInMonth(ym) }, (_, i) => addDays(firstOfMonth(ym), i))
        expect(inside).toEqual(expected)
        // the cells run one day after the other, with no gap and no repeat
        cells.forEach((cell, i) => {
          if (i > 0) expect(daysBetween(cells[i - 1]?.day ?? "", cell.day)).toBe(1)
        })
        expect(cells.length % 7).toBe(0)
      }
    }
  })

  it("asks for the days of whole weeks: the first and the last day of the weeks of the month", () => {
    expect(monthRange({ year: 2026, month: 12 })).toEqual({ from: "2026-11-30", to: "2027-01-03" })
    expect(monthRange({ year: 2027, month: 2 })).toEqual({ from: "2027-02-01", to: "2027-02-28" })
    expect(monthRange({ year: 2026, month: 3 })).toEqual({ from: "2026-02-23", to: "2026-04-05" })
  })

  it("never asks for more days than one call allows", () => {
    for (let month = 1; month <= 12; month++) {
      const { from, to } = monthRange({ year: 2026, month })
      expect(daysBetween(from, to) + 1).toBeLessThan(CALENDAR_RANGE_MAX_DAYS)
      expect(daysBetween(from, to) + 1).toBeLessThanOrEqual(42)
    }
  })
})

describe("yearRange and yearBlocks", () => {
  it("asks for the whole year and fits one call, also in a leap year", () => {
    expect(yearRange(2026)).toEqual({ from: "2026-01-01", to: "2026-12-31" })
    expect(daysBetween("2026-01-01", "2026-12-31") + 1).toBe(365)
    expect(daysBetween("2024-01-01", "2024-12-31") + 1).toBe(366)
    expect(daysBetween("2024-01-01", "2024-12-31") + 1).toBeLessThanOrEqual(CALENDAR_RANGE_MAX_DAYS)
  })

  it("makes twelve blocks that hold every day of the year once", () => {
    for (const year of [2026, 2024]) {
      const blocks = yearBlocks(year)
      expect(blocks).toHaveLength(12)
      expect(blocks.map((block) => block.ym.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
      const days = blocks.flatMap((block) => block.days)
      expect(days).toHaveLength(year === 2024 ? 366 : 365)
      expect(days[0]).toBe(year + "-01-01")
      expect(days[days.length - 1]).toBe(year + "-12-31")
      days.forEach((day, i) => {
        if (i > 0) expect(daysBetween(days[i - 1] ?? "", day)).toBe(1)
      })
    }
  })

  it("leaves as many empty places before the first day of a block as the weekday of it says", () => {
    const blocks = yearBlocks(2026)
    expect(blocks[0]?.lead).toBe(3) // 1 January 2026 is a Thursday
    expect(blocks[2]?.lead).toBe(6) // 1 March 2026 is a Sunday
    expect(blocks[11]?.lead).toBe(1) // 1 December 2026 is a Tuesday
    for (const block of blocks) expect(block.lead).toBe(weekdayIndex(block.days[0] ?? ""))
    expect(blocks[1]?.days).toHaveLength(28)
    expect(yearBlocks(2024)[1]?.days).toHaveLength(29)
  })
})

describe("minutesText", () => {
  it.each([
    [0, ""],
    [-5, ""],
    [Number.NaN, ""],
    [Number.POSITIVE_INFINITY, ""],
    [0.2, "1 min"],
    [1, "1 min"],
    [45, "45 min"],
    [59.4, "59 min"],
    [59.6, "1 h"],
    [60, "1 h"],
    [95, "1 h 35 min"],
    [95.4, "1 h 35 min"],
    [120, "2 h"],
    [1880, "31 h 20 min"],
  ])("says %j minutes as %j", (minutes, text) => {
    expect(minutesText(minutes)).toBe(text)
  })
})

describe("conditionOfDay", () => {
  const cutoffs = { okayFrom: 90, goodFrom: 180 }

  it("gives a day in the future no condition at all", () => {
    expect(conditionOfDay("2026-12-21", TODAY, 500, cutoffs)).toBeNull()
    expect(conditionOfDay("2027-06-01", TODAY, undefined, cutoffs)).toBeNull()
  })

  it("judges today and the days before by the cut-offs it is given", () => {
    expect(conditionOfDay("2026-12-20", TODAY, 89, cutoffs)).toBe("notEnough")
    expect(conditionOfDay("2026-12-20", TODAY, 90, cutoffs)).toBe("okay")
    expect(conditionOfDay("2026-12-19", TODAY, 179.9, cutoffs)).toBe("okay")
    expect(conditionOfDay("2026-12-19", TODAY, 180, cutoffs)).toBe("good")
  })

  it("calls a day with no minutes unknown, never not enough", () => {
    expect(conditionOfDay("2026-12-19", TODAY, undefined, cutoffs)).toBe("unknown")
    expect(conditionOfDay("2026-12-19", TODAY, 0, cutoffs)).toBe("unknown")
  })

  it("follows other cut-offs when the floor gives them", () => {
    expect(conditionOfDay("2026-12-19", TODAY, 100, { okayFrom: 120, goodFrom: 240 })).toBe("notEnough")
    expect(conditionOfDay("2026-12-19", TODAY, 100, { okayFrom: 60, goodFrom: 90 })).toBe("good")
  })
})

describe("habitsOfDay", () => {
  const oath = (over: Partial<CalendarOathDay> = {}): CalendarOathDay => ({ water: 6, sleepHalfHours: 12, face: 2, bathed: false, ...over })

  it("has no habits for a day in the future, nor for a day with no counters", () => {
    expect(habitsOfDay("2026-12-21", TODAY, oath(), null)).toBeNull()
    expect(habitsOfDay("2026-12-19", TODAY, undefined, null)).toBeNull()
  })

  it("uses the starting numbers while no settings were saved (sleep 10 and 14 half hours, water 6 and 10, face 2 and 3)", () => {
    expect(habitsOfDay("2026-12-19", TODAY, oath({ sleepHalfHours: 9, water: 5, face: 1 }), null)).toEqual({ sleep: "low", water: "low", face: "low", bathed: false })
    expect(habitsOfDay("2026-12-19", TODAY, oath({ sleepHalfHours: 10, water: 6, face: 2 }), null)).toEqual({ sleep: "mediocre", water: "mediocre", face: "mediocre", bathed: false })
    expect(habitsOfDay("2026-12-19", TODAY, oath({ sleepHalfHours: 14, water: 10, face: 3 }), null)).toEqual({ sleep: "good", water: "good", face: "good", bathed: false })
  })

  it("uses the saved settings when there are some", () => {
    const saved: OathSettings = {
      levels: { sleep: { mediocreFrom: 4, goodFrom: 6 }, water: { mediocreFrom: 1, goodFrom: 2 }, face: { mediocreFrom: 5, goodFrom: 9 } },
      bathHoldSeconds: 3,
    }
    expect(habitsOfDay("2026-12-19", TODAY, oath({ sleepHalfHours: 6, water: 1, face: 2 }), saved)).toEqual({ sleep: "good", water: "mediocre", face: "low", bathed: false })
  })

  it("gives a sleep that was never entered no level, and 0 water or 0 face washes a low one", () => {
    const habits = habitsOfDay("2026-12-19", TODAY, oath({ sleepHalfHours: null, water: 0, face: 0 }), null)
    expect(habits?.sleep).toBeNull()
    expect(habits?.water).toBe("low")
    expect(habits?.face).toBe("low")
  })

  it("keeps the bath apart from the face level", () => {
    const plain = habitsOfDay("2026-12-19", TODAY, oath({ face: 1, bathed: false }), null)
    const bathed = habitsOfDay("2026-12-19", TODAY, oath({ face: 1, bathed: true }), null)
    expect(plain?.face).toBe("low")
    expect(bathed?.face).toBe("low")
    expect(plain?.bathed).toBe(false)
    expect(bathed?.bathed).toBe(true)
  })

  it("judges today as well as the days before", () => {
    expect(habitsOfDay(TODAY, TODAY, oath(), null)).not.toBeNull()
  })

  it("agrees with the starting numbers of the Oath", () => {
    // the Calendar holds no cut-off of its own: a day at the starting good line is good
    const water = OATH_LEVEL_DEFAULTS.water.goodFrom
    expect(habitsOfDay("2026-12-19", TODAY, oath({ water }), null)?.water).toBe("good")
    expect(habitsOfDay("2026-12-19", TODAY, oath({ water: water - 1 }), null)?.water).toBe("mediocre")
  })
})

describe("the floor of a day", () => {
  const SEVEN = [
    { floor: 1, target: 60, days: 14, skips: 1 },
    { floor: 2, target: 90, days: 21, skips: 1 },
  ]
  function result(date: string, status: DayResult["status"], floor = 1): DayResult {
    return { date, score: 70, sessions: 1, formulaVersion: 1, status, floor, attemptId: 1 }
  }
  function stateWith(results: DayResult[]): FloorsState {
    return { ...createFloorsState(SEVEN, "2026-12-10", 1), results }
  }

  it("has nothing while Floors was never started", () => {
    expect(floorIndexOf(null)).toBe(NO_FLOOR_INDEX)
    expect(floorOfDay(NO_FLOOR_INDEX, "2026-12-19", TODAY)).toBeNull()
  })

  it("makes the index from the state: the results by day, the first day and the floor of the current attempt", () => {
    const index = floorIndexOf(stateWith([result("2026-12-10", "hit"), result("2026-12-11", "skip")]))
    expect(index.firstDay).toBe("2026-12-10")
    expect(index.currentFloor).toBe(1)
    expect(index.results.get("2026-12-11")?.status).toBe("skip")
    expect(index.results.size).toBe(2)
  })

  it("has the floor of the LAST attempt as the current one", () => {
    const base = createFloorsState(SEVEN, "2026-12-10", 1)
    const first = base.attempts[0]
    if (first === undefined) throw new Error("no attempt")
    const state: FloorsState = { ...base, attempts: [first, { ...first, id: 2, floor: 2, startedOn: "2026-12-15" }] }
    expect(floorIndexOf(state).currentFloor).toBe(2)
    expect(floorIndexOf(state).firstDay).toBe("2026-12-10")
  })

  it("says nothing of a day before Floors started and of a day in the future", () => {
    const index = floorIndexOf(stateWith([]))
    expect(floorOfDay(index, "2026-12-09", TODAY)).toBeNull()
    expect(floorOfDay(index, "2026-12-21", TODAY)).toBeNull()
  })

  it("gives a closed day its own floor and its own verdict, whatever the current attempt is", () => {
    const index = floorIndexOf(stateWith([result("2026-12-10", "hit", 1), result("2026-12-11", "miss", 1), result("2026-12-12", "not_judged", 1)]))
    expect(floorOfDay(index, "2026-12-10", TODAY)).toEqual({ floor: 1, status: "hit" })
    expect(floorOfDay(index, "2026-12-11", TODAY)).toEqual({ floor: 1, status: "miss" })
    expect(floorOfDay(index, "2026-12-12", TODAY)).toEqual({ floor: 1, status: "not_judged" })
  })

  it("calls a day that is not closed yet open, on the floor of the current attempt (today included)", () => {
    const index = floorIndexOf(stateWith([result("2026-12-10", "hit")]))
    expect(floorOfDay(index, "2026-12-19", TODAY)).toEqual({ floor: 1, status: "open" })
    expect(floorOfDay(index, TODAY, TODAY)).toEqual({ floor: 1, status: "open" })
    expect(floorOfDay(index, "2026-12-10", TODAY)).toEqual({ floor: 1, status: "hit" })
  })

  it("starts on the first day itself", () => {
    expect(floorOfDay(floorIndexOf(stateWith([])), "2026-12-10", TODAY)).toEqual({ floor: 1, status: "open" })
  })

  it("numbers the days of an attempt: a hit and a skip count, a miss is the day it broke on, and the next attempt starts again at 1", () => {
    const base = createFloorsState(SEVEN, "2026-12-10", 1)
    const first = base.attempts[0]
    if (first === undefined) throw new Error("no attempt")
    const second = { ...first, id: 2, startedOn: "2026-12-14", done: 1 }
    const results: DayResult[] = [
      result("2026-12-10", "hit"),
      result("2026-12-11", "skip"),
      result("2026-12-12", "hit"),
      { ...result("2026-12-13", "miss"), attemptId: 1 },
      { ...result("2026-12-14", "hit"), attemptId: 2 },
    ]
    const index = floorIndexOf({ ...base, attempts: [{ ...first, endedOn: "2026-12-13", endReason: "miss", done: 3 }, second], results })
    expect(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"].map((d) => floorAttemptDay(index, d, TODAY))).toEqual([1, 2, 3, 4, 1])
    // today is the day after the days done so far; a day before today that is not closed has no number
    expect(floorAttemptDay(index, TODAY, TODAY)).toBe(2)
    expect(floorAttemptDay(index, "2026-12-19", TODAY)).toBeNull()
  })

  it("gives no attempt day to a day not judged, a day before Floors, a day to come and a state that was never started", () => {
    const index = floorIndexOf(stateWith([result("2026-12-10", "not_judged")]))
    expect(floorAttemptDay(index, "2026-12-10", TODAY)).toBeNull()
    expect(floorAttemptDay(index, "2026-12-09", TODAY)).toBeNull()
    expect(floorAttemptDay(index, "2026-12-22", TODAY)).toBeNull()
    expect(floorAttemptDay(NO_FLOOR_INDEX, "2026-12-10", TODAY)).toBeNull()
  })
})

describe("weekSummary and the lines under it", () => {
  const data = (study: Record<string, number>): CalendarData => ({
    ...NO_CALENDAR_DATA,
    from: "2026-12-14",
    to: "2026-12-20",
    study: new Map(Object.entries(study).map(([day, minutes]) => [day, { minutes, sessions: 1 }] as const)),
  })
  const WEEK = Array.from({ length: 7 }, (_, i) => addDays("2026-12-14", i))

  it("counts the days that are over and the days with study, and adds the minutes", () => {
    const summary = weekSummary(WEEK, data({ "2026-12-14": 100, "2026-12-15": 0, "2026-12-17": 40.5, "2026-12-20": 60 }), TODAY)
    expect(summary).toEqual({ first: "2026-12-14", last: "2026-12-20", counted: 7, studied: 3, minutes: 200.5 })
  })

  it("never counts a day to come, nor the study written on one", () => {
    const summary = weekSummary(WEEK, data({ "2026-12-14": 30, "2026-12-19": 30, "2026-12-20": 30 }), "2026-12-17")
    expect(summary.counted).toBe(4)
    expect(summary.studied).toBe(1)
    expect(summary.minutes).toBe(30)
  })

  it("has counted nothing for a week that has not begun, and still names its first and last day", () => {
    const summary = weekSummary(WEEK, data({}), "2026-12-13")
    expect(summary).toEqual({ first: "2026-12-14", last: "2026-12-20", counted: 0, studied: 0, minutes: 0 })
  })

  it("is empty for no days at all", () => {
    expect(weekSummary([], data({}), TODAY)).toEqual({ first: "", last: "", counted: 0, studied: 0, minutes: 0 })
  })

  it("writes the lines of the summary tile", () => {
    expect(weekSummaryLines({ first: "2026-12-14", last: "2026-12-20", counted: 7, studied: 5, minutes: 580 })).toEqual({ title: "14 Dec to 20 Dec", days: "5 of 7 days studied", time: "9 h 40 min" })
    expect(weekSummaryLines({ first: "2026-12-14", last: "2026-12-20", counted: 1, studied: 1, minutes: 30 }).days).toBe("1 of 1 day studied")
    expect(weekSummaryLines({ first: "2026-12-14", last: "2026-12-20", counted: 3, studied: 0, minutes: 0 })).toEqual({ title: "14 Dec to 20 Dec", days: "0 of 3 days studied", time: "no study" })
    expect(weekSummaryLines({ first: "2026-12-21", last: "2026-12-27", counted: 0, studied: 0, minutes: 0 })).toEqual({ title: "21 Dec to 27 Dec", days: "Not yet", time: "" })
  })

  it("writes the line under the title", () => {
    expect(periodLine({ first: "2026-12-01", last: "2026-12-31", counted: 19, studied: 12, minutes: 1880 })).toBe("12 of 19 days studied \u00b7 31 h 20 min")
    expect(periodLine({ first: "2026-12-01", last: "2026-12-31", counted: 1, studied: 1, minutes: 5 })).toBe("1 of 1 day studied \u00b7 5 min")
    expect(periodLine({ first: "2026-12-01", last: "2026-12-31", counted: 4, studied: 0, minutes: 0 })).toBe("0 of 4 days studied")
    expect(periodLine({ first: "2027-01-01", last: "2027-01-31", counted: 0, studied: 0, minutes: 0 })).toBe("Not yet")
  })
})
// AB:CALENDAR.TESTS:END
