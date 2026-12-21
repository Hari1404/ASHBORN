// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CalendarYear from "@/components/CalendarYear"
import { CALENDAR_CONDITION_LOOK } from "@/lib/calendarLayers"
import { MONTH_NAMES, yearBlocks, type YearMonth } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.TESTS:START
// Tests of the Year view (src/components/CalendarYear.tsx, DECISIONS_CALENDAR.md section 7): twelve blocks of small squares, one square for every day, the colour and the pattern of the Month, the squares of days to come that are quiet, and the two ways in (a square opens that day, the name of a month opens that month).
const TODAY = "2026-12-20"

type Props = Parameters<typeof CalendarYear>[0]
const onOpenDay = vi.fn<(day: string) => void>()
const onOpenMonth = vi.fn<(ym: YearMonth) => void>()

function baseProps(over: Partial<Props> = {}): Props {
  return { year: 2026, ready: true, today: TODAY, conditionOf: (day) => (day > TODAY ? null : "unknown"), onOpenDay, onOpenMonth, ...over }
}

let root: Root | null = null
let container: HTMLElement | null = null

function show(over: Partial<Props> = {}): HTMLElement {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(CalendarYear, baseProps(over))))
  return container
}

function block(view: HTMLElement, month: number): HTMLElement {
  const found = view.querySelectorAll<HTMLElement>(".ab-cal-ym")[month - 1]
  if (found === undefined) throw new Error("no block for month " + String(month))
  return found
}

function square(view: HTMLElement, label: string): HTMLElement {
  const found = [...view.querySelectorAll<HTMLElement>(".ab-cal-sq")].find((el) => (el.getAttribute("aria-label") ?? "").startsWith(label))
  if (found === undefined) throw new Error("no square for " + label)
  return found
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  onOpenDay.mockReset()
  onOpenMonth.mockReset()
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
})

describe("CalendarYear: the blocks", () => {
  it("draws twelve blocks, January to December, each a section named with its month and the year", () => {
    const view = show()
    const blocks = [...view.querySelectorAll(".ab-cal-ym")]
    expect(blocks).toHaveLength(12)
    expect(blocks.map((el) => el.tagName)).toEqual(Array(12).fill("SECTION"))
    expect(blocks.map((el) => el.getAttribute("aria-label"))).toEqual(MONTH_NAMES.map((name) => name + " 2026"))
  })

  it("draws a square for every day: 365 in 2026, 366 in the leap year 2028", () => {
    expect(show().querySelectorAll(".ab-cal-sq")).toHaveLength(365)
    expect(show({ year: 2028 }).querySelectorAll(".ab-cal-sq")).toHaveLength(366)
  })

  it.each([
    [1, 31],
    [2, 28],
    [4, 30],
    [12, 31],
  ])("draws the right number of squares in month %d: %d", (month, days) => {
    expect(block(show(), month).querySelectorAll(".ab-cal-sq")).toHaveLength(days)
  })

  it("draws 29 squares in February of a leap year", () => {
    expect(block(show({ year: 2028 }), 2).querySelectorAll(".ab-cal-sq")).toHaveLength(29)
  })

  it("leaves as many empty places before the 1st as its place in the week says (Monday first)", () => {
    const view = show()
    // 1 January 2026 is a Thursday, 1 December 2026 a Tuesday, 1 June 2026 a Monday
    expect(block(view, 1).querySelectorAll(".ab-cal-sqpad")).toHaveLength(3)
    expect(block(view, 12).querySelectorAll(".ab-cal-sqpad")).toHaveLength(1)
    expect(block(view, 6).querySelectorAll(".ab-cal-sqpad")).toHaveLength(0)
  })

  it("agrees with yearBlocks about the empty places of every month", () => {
    const view = show()
    yearBlocks(2026).forEach((b, i) => {
      expect(block(view, i + 1).querySelectorAll(".ab-cal-sqpad")).toHaveLength(b.lead)
    })
  })

  it("hides the empty places from a screen reader, and puts them before the first square", () => {
    const view = show()
    const grid = block(view, 1).querySelector(".ab-cal-sqs")
    const pads = [...(grid?.querySelectorAll(".ab-cal-sqpad") ?? [])]
    expect(pads.every((el) => el.getAttribute("aria-hidden") === "true")).toBe(true)
    expect(grid?.children[2]?.classList.contains("ab-cal-sqpad")).toBe(true)
    expect(grid?.children[3]?.classList.contains("ab-cal-sq")).toBe(true)
  })

  it("is marked as loading until the facts are ready, and not after", () => {
    expect(show({ ready: false }).querySelector(".ab-cal-year")?.getAttribute("data-loading")).toBe("on")
    expect(show({ ready: true }).querySelector(".ab-cal-year")?.hasAttribute("data-loading")).toBe(false)
  })
})

describe("CalendarYear: days over and days to come", () => {
  it("makes a button of every square up to today, and a quiet square of every day after it", () => {
    const view = show()
    expect(view.querySelectorAll("button.ab-cal-sq")).toHaveLength(354) // 1 January to 20 December: 354 days
    expect(view.querySelectorAll(".ab-cal-sq[data-future]")).toHaveLength(11) // 21 to 31 December
  })

  it("says in the label of a quiet square that the day is not yet, and does not let it be pressed", () => {
    const view = show()
    const future = square(view, "Monday 21 December 2026")
    expect(future.tagName).toBe("SPAN")
    expect(future.getAttribute("role")).toBe("img")
    expect(future.getAttribute("aria-label")).toBe("Monday 21 December 2026, not yet")
    act(() => future.click())
    expect(onOpenDay).not.toHaveBeenCalled()
  })

  it("makes every square of a year that is over a button, and every square of a year to come a quiet one", () => {
    expect(show({ year: 2025 }).querySelectorAll(".ab-cal-sq[data-future]")).toHaveLength(0)
    const next = show({ year: 2027 })
    expect(next.querySelectorAll("button.ab-cal-sq")).toHaveLength(0)
    expect(next.querySelectorAll(".ab-cal-sq[data-future]")).toHaveLength(365)
  })

  it("marks today, and only today", () => {
    const view = show()
    const marked = [...view.querySelectorAll("[data-today]")]
    expect(marked).toHaveLength(1)
    expect(marked[0]?.getAttribute("aria-label")).toMatch(/^Sunday 20 December 2026/)
  })
})

describe("CalendarYear: the colour and the pattern of a day", () => {
  it.each(["good", "okay", "notEnough", "unknown"] as OverviewCondition[])("passes the condition %s to the css, with its pattern", (condition) => {
    const view = show({ conditionOf: () => condition })
    const one = square(view, "Thursday 10 December 2026")
    expect(one.getAttribute("data-condition")).toBe(condition)
    expect(one.getAttribute("data-pattern")).toBe(CALENDAR_CONDITION_LOOK[condition].pattern)
  })

  it("says the condition in words in the label (the day, then the word in lower case)", () => {
    const view = show({ conditionOf: () => "notEnough" })
    expect(square(view, "Thursday 10 December 2026").getAttribute("aria-label")).toBe("Thursday 10 December 2026, not enough")
    const good = show({ conditionOf: () => "good" })
    expect(square(good, "Thursday 10 December 2026").getAttribute("aria-label")).toBe("Thursday 10 December 2026, good")
  })

  it("says No study in lower case for a day with no study", () => {
    expect(square(show(), "Thursday 10 December 2026").getAttribute("aria-label")).toBe("Thursday 10 December 2026, no study")
  })

  it("gives only the day, and no colour, while the facts are not there (conditionOf gives null)", () => {
    const view = show({ ready: false, conditionOf: () => null })
    const one = square(view, "Thursday 10 December 2026")
    expect(one.getAttribute("aria-label")).toBe("Thursday 10 December 2026")
    expect(one.hasAttribute("data-condition")).toBe(false)
    expect(one.hasAttribute("data-pattern")).toBe(false)
  })

  it("asks conditionOf for each day on its own", () => {
    const table: Record<string, OverviewCondition> = { "2026-03-02": "good", "2026-03-03": "okay" }
    const view = show({ conditionOf: (day) => table[day] ?? (day > TODAY ? null : "unknown") })
    expect(square(view, "Monday 2 March 2026").getAttribute("data-condition")).toBe("good")
    expect(square(view, "Tuesday 3 March 2026").getAttribute("data-condition")).toBe("okay")
    expect(square(view, "Wednesday 4 March 2026").getAttribute("data-condition")).toBe("unknown")
  })
})

describe("CalendarYear: the ways in", () => {
  it("opens the day when its square is pressed", () => {
    const view = show()
    act(() => square(view, "Thursday 10 December 2026").click())
    expect(onOpenDay).toHaveBeenCalledTimes(1)
    expect(onOpenDay).toHaveBeenCalledWith("2026-12-10")
    expect(onOpenMonth).not.toHaveBeenCalled()
  })

  it("opens the month when its name is pressed, with the year of the view", () => {
    const view = show({ year: 2025 })
    const name = block(view, 3).querySelector<HTMLElement>(".ab-cal-ymname")
    expect(name?.textContent).toBe("March")
    act(() => name?.click())
    expect(onOpenMonth).toHaveBeenCalledTimes(1)
    expect(onOpenMonth).toHaveBeenCalledWith({ year: 2025, month: 3 })
    expect(onOpenDay).not.toHaveBeenCalled()
  })

  it("has a name that can be pressed in every block, written as the month", () => {
    const view = show()
    const names = [...view.querySelectorAll<HTMLElement>(".ab-cal-ymname")]
    expect(names.map((el) => el.textContent)).toEqual([...MONTH_NAMES])
    expect(names.every((el) => el.tagName === "BUTTON" && el.getAttribute("type") === "button")).toBe(true)
  })
})
// AB:CALENDAR.TESTS:END
