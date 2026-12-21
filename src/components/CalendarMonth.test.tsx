// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CalendarMonth from "@/components/CalendarMonth"
import { CALENDAR_CONDITION_LOOK, CALENDAR_LAYERS, type CalendarContext } from "@/lib/calendarLayers"
import { NO_FLOOR_INDEX, dayInWords, type CalendarData, type CalendarOathDay, type FloorIndex, type YearMonth } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.TESTS:START
// Tests of the Month view (src/components/CalendarMonth.tsx, DECISIONS_CALENDAR.md section 5): the weeks of a month with a tile for every day and a summary tile that ends every week, the days that cannot be pressed, the colour and the pattern from the condition of the day, the layers that are on, the words that a screen reader hears, and the loading state.
const TODAY = "2026-12-20" // a Sunday
const DECEMBER: YearMonth = { year: 2026, month: 12 }

function study(minutes: Record<string, number>, sessions = 1): CalendarData["study"] {
  return new Map(Object.entries(minutes).map(([day, m]) => [day, { minutes: m, sessions }]))
}

function context(over: { study?: CalendarData["study"]; oath?: Record<string, CalendarOathDay>; floors?: FloorIndex } = {}): CalendarContext {
  const data: CalendarData = { from: "2026-11-30", to: "2027-01-03", study: over.study ?? new Map(), oath: new Map(Object.entries(over.oath ?? {})), regions: [], oathRuns: [], settings: null }
  return { data, floors: over.floors ?? NO_FLOOR_INDEX, today: TODAY }
}

const ALL_ON: Record<string, boolean> = Object.fromEntries(CALENDAR_LAYERS.map((layer) => [layer.id, true]))
const ALL_OFF: Record<string, boolean> = Object.fromEntries(CALENDAR_LAYERS.map((layer) => [layer.id, false]))

type Props = Parameters<typeof CalendarMonth>[0]
const onSelect = vi.fn<(day: string | null) => void>()

function baseProps(over: Partial<Props> = {}): Props {
  return {
    ym: DECEMBER,
    context: context(),
    today: TODAY,
    selected: null,
    layersOn: ALL_ON,
    conditionOf: (day) => (day > TODAY ? null : "unknown"),
    onSelect,
    ...over,
  }
}

let root: Root | null = null
let container: HTMLElement | null = null

function show(over: Partial<Props> = {}): HTMLElement {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(CalendarMonth, baseProps(over))))
  return container
}

// the tile of a day (a button, or the quiet tile of a day to come)
function tile(view: HTMLElement, day: string): HTMLElement {
  const found = [...view.querySelectorAll<HTMLElement>(".ab-cal-day")].find((el) => (el.getAttribute("aria-label") ?? "").startsWith(dayInWords(day)))
  if (found === undefined) throw new Error("no tile for " + day)
  return found
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  onSelect.mockReset()
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
})

describe("CalendarMonth: the grid", () => {
  it("heads the grid with the weekdays from Monday, and Week, hidden from a screen reader (every tile says its own day)", () => {
    const view = show()
    const head = view.querySelector(".ab-cal-hd")
    expect(head?.getAttribute("aria-hidden")).toBe("true")
    expect([...(head?.querySelectorAll("span") ?? [])].map((el) => el.textContent)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Week"])
  })

  it("draws the weeks of December 2026: five weeks, seven places and a summary tile in each", () => {
    const view = show()
    const weeks = [...view.querySelectorAll(".ab-cal-week")]
    expect(weeks).toHaveLength(5)
    for (const week of weeks) {
      expect(week.querySelectorAll(".ab-cal-day, .ab-cal-pad")).toHaveLength(7)
      expect(week.querySelectorAll(".ab-cal-wsum")).toHaveLength(1)
      expect(week.lastElementChild?.classList.contains("ab-cal-wsum")).toBe(true)
    }
  })

  it("draws six weeks for a month that needs six (March 2026) and four for one that needs four (February 2027)", () => {
    expect(show({ ym: { year: 2026, month: 3 } }).querySelectorAll(".ab-cal-week")).toHaveLength(6)
    expect(show({ ym: { year: 2027, month: 2 } }).querySelectorAll(".ab-cal-week")).toHaveLength(4)
  })

  it("leaves an empty place, hidden from a screen reader, for a day of the next or the earlier month that fills a week", () => {
    const view = show()
    const pads = [...view.querySelectorAll(".ab-cal-pad")]
    expect(pads).toHaveLength(4) // 30 November, and 1, 2 and 3 January
    for (const pad of pads) {
      expect(pad.getAttribute("aria-hidden")).toBe("true")
      expect(pad.textContent).toBe("")
    }
    expect(view.querySelectorAll(".ab-cal-day")).toHaveLength(31)
  })

  it("starts the first week on Tuesday 1 December, after the empty place of Monday 30 November", () => {
    const view = show()
    const first = view.querySelector(".ab-cal-week")
    expect(first?.children[0]?.classList.contains("ab-cal-pad")).toBe(true)
    expect(first?.children[1]?.getAttribute("aria-label")).toMatch(/^Tuesday 1 December 2026/)
  })

  it("writes the day number without a leading zero, and the first three letters of the weekday, on every tile", () => {
    const view = show()
    const one = tile(view, "2026-12-01")
    expect(one.querySelector(".ab-cal-dn")?.textContent).toBe("1")
    expect(one.querySelector(".ab-cal-wd")?.textContent).toBe("Tue")
    const future = tile(view, "2026-12-31")
    expect(future.querySelector(".ab-cal-dn")?.textContent).toBe("31")
    expect(future.querySelector(".ab-cal-wd")?.textContent).toBe("Thu")
  })
})

describe("CalendarMonth: days that are over and days to come", () => {
  it("makes a button of every day up to and including today, and of no day after it", () => {
    const view = show()
    const buttons = [...view.querySelectorAll("button.ab-cal-day")]
    expect(buttons).toHaveLength(20)
    expect(buttons.every((el) => el.getAttribute("type") === "button")).toBe(true)
    expect(view.querySelectorAll(".ab-cal-day:not(button)")).toHaveLength(11)
  })

  it("draws a day to come as a quiet tile that says it is not yet, and cannot be pressed", () => {
    const view = show()
    const future = tile(view, "2026-12-21")
    expect(future.tagName).toBe("SPAN")
    expect(future.getAttribute("data-future")).toBe("on")
    expect(future.getAttribute("role")).toBe("img")
    expect(future.getAttribute("aria-label")).toBe("Monday 21 December 2026, not yet")
    expect(future.hasAttribute("data-condition")).toBe(false)
    act(() => future.click())
    expect(onSelect).not.toHaveBeenCalled()
  })

  it("keeps the study, the badges and the minutes off a day to come, even when the facts have something for it", () => {
    const ctx = context({ study: study({ "2026-12-25": 300 }), oath: { "2026-12-25": { water: 10, sleepHalfHours: 14, face: 3, bathed: false } } })
    const view = show({ context: ctx })
    const future = tile(view, "2026-12-25")
    expect(future.querySelector(".ab-cal-mins")).toBeNull()
    expect(future.querySelector(".ab-cal-bd")).toBeNull()
  })

  it("marks today, and only today", () => {
    const view = show()
    const marked = [...view.querySelectorAll("[data-today]")]
    expect(marked).toHaveLength(1)
    expect(marked[0]).toBe(tile(view, TODAY))
    expect(marked[0]?.getAttribute("data-today")).toBe("on")
  })

  it("makes every day a quiet tile when the month is wholly to come", () => {
    const view = show({ ym: { year: 2027, month: 3 }, today: TODAY })
    expect(view.querySelectorAll("button.ab-cal-day")).toHaveLength(0)
    expect(view.querySelectorAll(".ab-cal-day[data-future]")).toHaveLength(31)
  })

  it("makes a button of every day when the month is wholly over", () => {
    const view = show({ ym: { year: 2026, month: 2 } })
    expect(view.querySelectorAll("button.ab-cal-day")).toHaveLength(28)
    expect(view.querySelectorAll(".ab-cal-day[data-future]")).toHaveLength(0)
  })
})

describe("CalendarMonth: the colour and the pattern of a day", () => {
  it.each(["good", "okay", "notEnough", "unknown"] as OverviewCondition[])("passes the condition %s to the css as data-condition, with its pattern", (condition) => {
    const view = show({ conditionOf: () => condition })
    const one = tile(view, "2026-12-10")
    expect(one.getAttribute("data-condition")).toBe(condition)
    expect(one.getAttribute("data-pattern")).toBe(CALENDAR_CONDITION_LOOK[condition].pattern)
  })

  it("gives each condition its own pattern, so that colour is not the only sign", () => {
    const patterns = (["good", "okay", "notEnough"] as OverviewCondition[]).map((condition) => CALENDAR_CONDITION_LOOK[condition].pattern)
    expect(new Set(patterns).size).toBe(3)
  })

  it("puts no colour and no pattern on a day whose condition is not known (null)", () => {
    const view = show({ conditionOf: () => null })
    const one = tile(view, "2026-12-10")
    expect(one.hasAttribute("data-condition")).toBe(false)
    expect(one.hasAttribute("data-pattern")).toBe(false)
  })

  it("asks conditionOf for each day, so that every day has the colour of its own floor", () => {
    const table: Record<string, OverviewCondition> = { "2026-12-02": "good", "2026-12-03": "okay", "2026-12-04": "notEnough" }
    const view = show({ conditionOf: (day) => table[day] ?? (day > TODAY ? null : "unknown") })
    expect(tile(view, "2026-12-02").getAttribute("data-condition")).toBe("good")
    expect(tile(view, "2026-12-03").getAttribute("data-condition")).toBe("okay")
    expect(tile(view, "2026-12-04").getAttribute("data-condition")).toBe("notEnough")
    expect(tile(view, "2026-12-05").getAttribute("data-condition")).toBe("unknown")
  })
})

describe("CalendarMonth: the study of a day", () => {
  it("writes the study time in words on the tile, and nothing for a day with no study", () => {
    const view = show({ context: context({ study: study({ "2026-12-10": 95, "2026-12-11": 120, "2026-12-12": 45 }) }) })
    expect(tile(view, "2026-12-10").querySelector(".ab-cal-mins")?.textContent).toBe("1 h 35 min")
    expect(tile(view, "2026-12-11").querySelector(".ab-cal-mins")?.textContent).toBe("2 h")
    expect(tile(view, "2026-12-12").querySelector(".ab-cal-mins")?.textContent).toBe("45 min")
    expect(tile(view, "2026-12-13").querySelector(".ab-cal-mins")?.textContent).toBe("")
  })

  it("says the same in the label for a screen reader: the day, the study and the condition", () => {
    const view = show({ context: context({ study: study({ "2026-12-10": 100 }, 2) }), conditionOf: () => "okay", layersOn: ALL_OFF })
    expect(tile(view, "2026-12-10").getAttribute("aria-label")).toBe("Thursday 10 December 2026, Study 1 h 40 min in 2 sessions · Okay")
  })

  it("says No study for a day over with no study", () => {
    const view = show({ conditionOf: () => "unknown", layersOn: ALL_OFF })
    expect(tile(view, "2026-12-10").getAttribute("aria-label")).toBe("Thursday 10 December 2026, No study")
  })
})

describe("CalendarMonth: the layers", () => {
  const oath: Record<string, CalendarOathDay> = { "2026-12-10": { water: 10, sleepHalfHours: 14, face: 3, bathed: true } }
  const floors: FloorIndex = {
    results: new Map([["2026-12-10", { date: "2026-12-10", score: 100, sessions: 2, formulaVersion: 1, status: "hit", floor: 1, attemptId: 1 }]]),
    firstDay: "2020-01-01",
    currentFloor: 1,
    attemptDays: new Map(),
    currentDone: 0,
  }

  it("draws the badges of the layers that are on: sleep, water, face washes and the floor", () => {
    const view = show({ context: context({ oath, floors }) })
    const kinds = [...tile(view, "2026-12-10").querySelectorAll(".ab-cal-bd")].map((el) => el.getAttribute("data-kind"))
    expect(kinds).toEqual(["sleep", "water", "face", "floor"])
  })

  it("puts the words of every badge in the label of the tile, after the study, in the order of the layers", () => {
    const view = show({ context: context({ study: study({ "2026-12-10": 100 }, 2), oath, floors }), conditionOf: () => "good" })
    expect(tile(view, "2026-12-10").getAttribute("aria-label")).toBe(
      "Thursday 10 December 2026, Study 1 h 40 min in 2 sessions · Good, sleep good, water good, face washes good, bathed, floor 1, hit",
    )
  })

  it("draws no badge and says no word of a layer that is off", () => {
    const habitsOff = { ...ALL_ON, habits: false }
    const view = show({ context: context({ oath, floors }), layersOn: habitsOff })
    const one = tile(view, "2026-12-10")
    expect([...one.querySelectorAll(".ab-cal-bd")].map((el) => el.getAttribute("data-kind"))).toEqual(["floor"])
    expect(one.getAttribute("aria-label")).not.toContain("sleep")
    expect(one.getAttribute("aria-label")).toContain("floor 1, hit")
  })

  it("draws no badge at all when every layer is off, and the label keeps the day and the study", () => {
    const view = show({ context: context({ study: study({ "2026-12-10": 100 }), oath, floors }), layersOn: ALL_OFF, conditionOf: () => "good" })
    const one = tile(view, "2026-12-10")
    expect(one.querySelector(".ab-cal-badges")).toBeNull()
    expect(one.getAttribute("aria-label")).toBe("Thursday 10 December 2026, Study 1 h 40 min in 1 session · Good")
  })

  it("treats a layer that is not in the choice at all as off, on the tile and in its label", () => {
    const view = show({ context: context({ study: study({ "2026-12-10": 100 }), oath, floors }), layersOn: {}, conditionOf: () => "good" })
    expect(view.querySelectorAll(".ab-cal-bd")).toHaveLength(0)
    expect(tile(view, "2026-12-10").getAttribute("aria-label")).toBe("Thursday 10 December 2026, Study 1 h 40 min in 1 session · Good")
  })

  it("draws no badge for a day with nothing in any layer", () => {
    const view = show({ context: context({ oath }) })
    expect(tile(view, "2026-12-11").querySelector(".ab-cal-bd")).toBeNull()
  })
})

describe("CalendarMonth: choosing a day", () => {
  it("calls onSelect with the day when a tile is pressed", () => {
    const view = show()
    act(() => tile(view, "2026-12-10").click())
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith("2026-12-10")
  })

  it("marks the selected tile with data-selected and aria-pressed, and no other", () => {
    const view = show({ selected: "2026-12-10" })
    const one = tile(view, "2026-12-10")
    expect(one.getAttribute("data-selected")).toBe("on")
    expect(one.getAttribute("aria-pressed")).toBe("true")
    expect(view.querySelectorAll("[data-selected]")).toHaveLength(1)
    expect(tile(view, "2026-12-11").getAttribute("aria-pressed")).toBe("false")
  })

  it("calls onSelect with null when the selected tile is pressed again", () => {
    const view = show({ selected: "2026-12-10" })
    act(() => tile(view, "2026-12-10").click())
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it("selects nothing on screen for a selected day that is not in this month", () => {
    const view = show({ selected: "2026-11-03" })
    expect(view.querySelectorAll("[data-selected]")).toHaveLength(0)
    expect(view.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0)
  })
})

describe("CalendarMonth: the summary tile of a week", () => {
  const ctx = context({ study: study({ "2026-12-14": 60, "2026-12-15": 90, "2026-12-17": 30 }) })

  function summary(view: HTMLElement, index: number) {
    const tileOfWeek = view.querySelectorAll(".ab-cal-wsum")[index]
    return {
      label: tileOfWeek?.querySelector("small")?.textContent,
      title: tileOfWeek?.querySelector("b")?.textContent,
      lines: [...(tileOfWeek?.querySelectorAll("span") ?? [])].map((el) => el.textContent),
    }
  }

  it("says the week, how many of its days had study, and the time", () => {
    const view = show({ context: ctx })
    // the third week of December: Monday 14 to Sunday 20 (today), all over
    expect(summary(view, 2)).toEqual({ label: "Week", title: "14 Dec to 20 Dec", lines: ["3 of 7 days studied", "3 h"] })
  })

  it("says no study for a week that is over with none", () => {
    const view = show({ context: ctx })
    expect(summary(view, 0)).toEqual({ label: "Week", title: "30 Nov to 6 Dec", lines: ["0 of 7 days studied", "no study"] })
  })

  it("says Not yet for a week that has not begun", () => {
    const view = show({ context: ctx })
    expect(summary(view, 3)).toEqual({ label: "Week", title: "21 Dec to 27 Dec", lines: ["Not yet", ""] })
    expect(summary(view, 4).lines[0]).toBe("Not yet")
  })

  it("counts only the days that are over in the week that holds today", () => {
    const view = show({ context: context({ study: study({ "2026-12-14": 60 }) }), today: "2026-12-16" })
    expect(summary(view, 2).lines).toEqual(["1 of 3 days studied", "1 h"])
  })

  it("counts the days of the next or the earlier month that fill a week (a week that crosses the month is whole)", () => {
    const view = show({ context: context({ study: study({ "2026-11-30": 45 }) }) })
    expect(summary(view, 0).lines).toEqual(["1 of 7 days studied", "45 min"])
  })
})

describe("CalendarMonth: before the facts have arrived", () => {
  it("is marked as loading, and has no loading mark once there are facts", () => {
    expect(show({ context: null }).querySelector(".ab-cal-month")?.getAttribute("data-loading")).toBe("on")
    expect(show().querySelector(".ab-cal-month")?.hasAttribute("data-loading")).toBe(false)
  })

  it("still draws every tile, with the day in the label and nothing else, and no minutes, no badges", () => {
    const view = show({ context: null, conditionOf: () => null })
    expect(view.querySelectorAll("button.ab-cal-day")).toHaveLength(20)
    const one = tile(view, "2026-12-10")
    expect(one.getAttribute("aria-label")).toBe("Thursday 10 December 2026")
    expect(one.querySelector(".ab-cal-mins")?.textContent).toBe("")
    expect(one.querySelector(".ab-cal-badges")).toBeNull()
  })

  it("leaves the summary tiles empty", () => {
    const view = show({ context: null, conditionOf: () => null })
    for (const tileOfWeek of view.querySelectorAll(".ab-cal-wsum")) {
      expect(tileOfWeek.querySelector("b")?.textContent).toBe("")
      expect([...tileOfWeek.querySelectorAll("span")].map((el) => el.textContent)).toEqual(["", ""])
    }
  })
})
// AB:CALENDAR.TESTS:END
