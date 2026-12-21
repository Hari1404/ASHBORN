// @vitest-environment jsdom
import { act, createElement, useEffect } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The call to the database and the floor reader are replaced by fakes that a test controls (every call waits until the test answers it); the error class and the rest of both files are the real ones. The time zone of the device is a name the test sets.
const api = vi.hoisted(() => ({
  calls: [] as Array<{ from: string; to: string; resolve: (value: unknown) => void; reject: (error: unknown) => void }>,
  floorsCalls: 0,
  floors: null as unknown as () => Promise<unknown>,
  zone: "UTC" as string | null,
}))
vi.mock("@/lib/calendarApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/calendarApi")>("@/lib/calendarApi")
  return {
    ...actual,
    calendarRange: (from: string, to: string) =>
      new Promise((resolve, reject) => {
        api.calls.push({ from, to, resolve, reject })
      }),
  }
})
vi.mock("@/lib/conditionFloors", async () => {
  const actual = await vi.importActual<typeof import("@/lib/conditionFloors")>("@/lib/conditionFloors")
  return {
    ...actual,
    readConditionFloors: () => {
      api.floorsCalls += 1
      return api.floors()
    },
  }
})
vi.mock("@/lib/timerApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/timerApi")>("@/lib/timerApi")
  return {
    ...actual,
    deviceTimeZone: () => {
      if (api.zone === null) throw new Error("this device gives no time zone")
      return api.zone
    },
  }
})

import { CalendarError } from "@/lib/calendarApi"
import { CALENDAR_LAYERS } from "@/lib/calendarLayers"
import { monthRange, yearRange, type CalendarData } from "@/lib/calendarRules"
import type { FloorsLoaded } from "@/lib/floorsApi"
import { createFloorsState, type FloorAttempt, type FloorSetting, type FloorsState } from "@/lib/floorsRules"
import { useCalendar, type CalendarUse } from "@/lib/useCalendar"

// AB:CALENDAR.TESTS:START
// Tests of the state of the Calendar screen (src/lib/useCalendar.ts, DECISIONS_CALENDAR.md): what it asks for, when it is loading, ready or failed, an answer that comes late for a month the person has left, the colour of a day by the floor it was played on, the moves (month, year, today, a day opened from the Year), and the layers.
const NOW = "2026-12-20T10:00:00Z"
const TODAY = "2026-12-20"
const DECEMBER = monthRange({ year: 2026, month: 12 })
const JANUARY = monthRange({ year: 2027, month: 1 })

// the minutes of some days, as the database gives them (one session each)
function data(range: { from: string; to: string }, minutes: Record<string, number> = {}): CalendarData {
  return { from: range.from, to: range.to, study: new Map(Object.entries(minutes).map(([day, m]) => [day, { minutes: m, sessions: 1 }])), oath: new Map(), regions: [], oathRuns: [], settings: null }
}

const SETTINGS: FloorSetting[] = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
  { floor: 3, target: 120, days: 28, skips: 2 },
]
function loaded(state: FloorsState, goodFrom: Record<number, number> = {}): FloorsLoaded {
  return { version: 1, state, looks: [], goodFrom }
}
// Floors started on floor 1: okay from 60 minutes, good from 90 (the target of the next floor)
const ON_FLOOR_ONE = loaded(createFloorsState(SETTINGS, "2020-01-01", 1))
// floor 1 was cleared on 2026-11-30 (its days are closed), floor 2 runs from 2026-12-01: okay from 90, good from 120
function movedUp(): FloorsLoaded {
  const one: FloorAttempt = { id: 1, floor: 1, startedOn: "2020-01-01", target: 60, days: 14, skips: 1, done: 14, skipsUsed: 0, endedOn: "2026-11-30", endReason: "cleared" }
  const two: FloorAttempt = { id: 2, floor: 2, startedOn: "2026-12-01", target: 90, days: 21, skips: 1, done: 0, skipsUsed: 0, endedOn: null, endReason: null }
  const base = createFloorsState(SETTINGS, "2020-01-01", 1)
  return loaded({ ...base, attempts: [one, two], results: [{ date: "2026-11-20", score: 70, sessions: 1, formulaVersion: 1, status: "hit", floor: 1, attemptId: 1 }] })
}

let latest: CalendarUse
let root: Root | null = null
let container: HTMLElement | null = null

function Probe() {
  const view = useCalendar()
  // The newest view is written down after the draw (in an effect), so that a test can read it.
  useEffect(() => {
    latest = view
  })
  return null
}

function render() {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(Probe)))
}

function call(n: number) {
  const found = api.calls[n]
  if (found === undefined) throw new Error("there is no call number " + String(n) + ", only " + String(api.calls.length))
  return found
}

// lets every answer that was given reach the hook
async function settle() {
  await act(async () => {
    await new Promise<void>((done) => setTimeout(done, 0))
  })
}
async function answer(n: number, value: CalendarData) {
  call(n).resolve(value)
  await settle()
}
async function fail(n: number, error: unknown) {
  call(n).reject(error)
  await settle()
}

function later<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(Date.parse(NOW))
  api.calls = []
  api.floorsCalls = 0
  api.floors = () => Promise.resolve(null)
  api.zone = "UTC"
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("useCalendar: the start", () => {
  it("opens on the Month view of this month, with nothing selected, the layers as the list sets them, and nothing read yet", () => {
    render()
    expect(latest.view).toBe("month")
    expect(latest.ym).toEqual({ year: 2026, month: 12 })
    expect(latest.today).toBe(TODAY)
    expect(latest.selected).toBeNull()
    expect(latest.layersOn).toEqual(Object.fromEntries(CALENDAR_LAYERS.map((layer) => [layer.id, layer.onAtFirst])))
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    expect(latest.context).toBeNull()
  })

  it("asks once for the days of the weeks of the month (the Monday before the 1st to the Sunday after the 31st), and reads the floor once", () => {
    render()
    expect(api.calls).toHaveLength(1)
    expect(call(0).from).toBe("2026-11-30")
    expect(call(0).to).toBe("2027-01-03")
    expect(api.floorsCalls).toBe(1)
  })

  it("takes today from the time zone of the device, so a late evening in India is already tomorrow", () => {
    vi.setSystemTime(Date.parse("2026-12-31T20:00:00Z"))
    api.zone = "Asia/Kolkata"
    render()
    expect(latest.today).toBe("2027-01-01")
    expect(latest.ym).toEqual({ year: 2027, month: 1 })
  })

  it("takes the same moment as the day before in a zone that is behind UTC", () => {
    vi.setSystemTime(Date.parse("2027-01-01T02:00:00Z"))
    api.zone = "America/New_York"
    render()
    expect(latest.today).toBe("2026-12-31")
    expect(latest.ym).toEqual({ year: 2026, month: 12 })
  })

  it("still opens, on UTC, when the device gives no time zone", () => {
    vi.setSystemTime(Date.parse("2026-12-31T20:00:00Z"))
    api.zone = null
    render()
    expect(latest.today).toBe("2026-12-31")
    expect(api.calls).toHaveLength(1)
  })
})

describe("useCalendar: loading and ready", () => {
  it("is ready when the days and the floor have both arrived, and gives the days, today and the floor of the answer", async () => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    render()
    await answer(0, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.status).toBe("ready")
    expect(latest.errorKind).toBeNull()
    expect(latest.context?.today).toBe(TODAY)
    expect(latest.context?.data.study.get("2026-12-10")?.minutes).toBe(100)
    expect(latest.context?.floors.firstDay).toBe("2020-01-01")
    expect(latest.context?.floors.currentFloor).toBe(1)
  })

  it("is still loading while the floor has not arrived, even when the days have", async () => {
    const floor = later<unknown>()
    api.floors = () => floor.promise
    render()
    await answer(0, data(DECEMBER))
    expect(latest.status).toBe("loading")
    expect(latest.context).toBeNull()
    expect(latest.conditionOf("2026-12-10")).toBeNull()
    await act(async () => {
      floor.resolve(ON_FLOOR_ONE)
      await new Promise<void>((done) => setTimeout(done, 0))
    })
    expect(latest.status).toBe("ready")
  })

  it("is still loading while the days have not arrived, even when the floor has", async () => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    render()
    await settle()
    expect(latest.status).toBe("loading")
    expect(latest.context).toBeNull()
  })

  it("is ready with no floor at all when Floors was never started or could not be read (null)", async () => {
    render()
    await answer(0, data(DECEMBER))
    expect(latest.status).toBe("ready")
    expect(latest.context?.floors.firstDay).toBeNull()
    expect(latest.context?.floors.currentFloor).toBeNull()
  })

  it("marks the range it is loading as loading again when the month changes, and gives no context for it", async () => {
    render()
    await answer(0, data(DECEMBER))
    expect(latest.status).toBe("ready")
    act(() => latest.step(1))
    expect(latest.status).toBe("loading")
    expect(latest.context).toBeNull()
    expect(latest.conditionOf("2027-01-05")).toBeNull()
  })

  it("asks for a month again when the person comes back to it (nothing of an earlier month is kept)", async () => {
    render()
    await answer(0, data(DECEMBER))
    act(() => latest.step(1))
    await answer(1, data(JANUARY))
    act(() => latest.step(-1))
    expect(api.calls).toHaveLength(3)
    expect(call(2).from).toBe(DECEMBER.from)
    expect(latest.status).toBe("loading")
    expect(api.floorsCalls).toBe(3)
  })
})

describe("useCalendar: the colour of a day", () => {
  it("is not given before the facts have arrived, and is null for a day to come", async () => {
    render()
    expect(latest.conditionOf("2026-12-10")).toBeNull()
    await answer(0, data(DECEMBER, { "2026-12-25": 500 }))
    expect(latest.conditionOf("2026-12-25")).toBeNull()
    expect(latest.conditionOf("2026-12-21")).toBeNull()
  })

  it("is unknown for a day with no study, today and the days before it", async () => {
    render()
    await answer(0, data(DECEMBER))
    expect(latest.conditionOf("2026-12-10")).toBe("unknown")
    expect(latest.conditionOf(TODAY)).toBe("unknown")
  })

  it.each([
    [1, "notEnough"],
    [119, "notEnough"],
    [120, "okay"],
    [239, "okay"],
    [240, "good"],
  ] as const)("uses the starting numbers 120 and 240 when there is no floor: %d minutes is %s", async (minutes, expected) => {
    render()
    await answer(0, data(DECEMBER, { "2026-12-10": minutes }))
    expect(latest.conditionOf("2026-12-10")).toBe(expected)
  })

  it.each([
    [59, "notEnough"],
    [60, "okay"],
    [89, "okay"],
    [90, "good"],
  ] as const)("follows the floor: on floor 1 (okay from 60, good from 90) %d minutes is %s", async (minutes, expected) => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    render()
    await answer(0, data(DECEMBER, { "2026-12-10": minutes }))
    expect(latest.conditionOf("2026-12-10")).toBe(expected)
  })

  it("uses the minutes typed for GOOD on the floor", async () => {
    api.floors = () => Promise.resolve(loaded(ON_FLOOR_ONE.state, { 1: 100 }))
    render()
    await answer(0, data(DECEMBER, { "2026-12-10": 95, "2026-12-11": 100 }))
    expect(latest.conditionOf("2026-12-10")).toBe("okay")
    expect(latest.conditionOf("2026-12-11")).toBe("good")
  })

  it("judges a closed day by the floor it was played on, and an open day by the current attempt", async () => {
    api.floors = () => Promise.resolve(movedUp())
    render()
    // 100 minutes: on floor 1 (closed day) that is good, on floor 2 (the day is still open) it is okay, with no floor it would be not enough
    await answer(0, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.conditionOf("2026-12-10")).toBe("okay")
    act(() => latest.step(-1))
    await answer(1, data(monthRange({ year: 2026, month: 11 }), { "2026-11-20": 100 }))
    expect(latest.conditionOf("2026-11-20")).toBe("good")
  })

  it("is the same as the colour of the Overview for the same minutes (conditionFromMinutes with the cut-offs of the floor)", async () => {
    const { conditionFromMinutes } = await import("@/lib/overviewCondition")
    const { cutoffsOfDay } = await import("@/lib/conditionFloors")
    const floors = movedUp()
    api.floors = () => Promise.resolve(floors)
    render()
    const minutes = { "2026-12-02": 30, "2026-12-03": 89, "2026-12-04": 90, "2026-12-05": 119, "2026-12-06": 120, "2026-12-07": 400 }
    await answer(0, data(DECEMBER, minutes))
    for (const [day, m] of Object.entries(minutes)) {
      expect(latest.conditionOf(day)).toBe(conditionFromMinutes(m, cutoffsOfDay(floors, day)))
    }
  })
})

describe("useCalendar: errors", () => {
  it("is in error, with the name of the CalendarError, and gives no context and no colour", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    expect(latest.status).toBe("error")
    expect(latest.errorKind).toBe("NO_CONNECTION")
    expect(latest.context).toBeNull()
    expect(latest.conditionOf("2026-12-10")).toBeNull()
  })

  it.each(["NOT_SIGNED_IN", "NOT_SET_UP", "BAD_REPLY", "BAD_RANGE", "NOT_READY"] as const)("passes on the name %s", async (kind) => {
    render()
    await fail(0, new CalendarError(kind))
    expect(latest.errorKind).toBe(kind)
  })

  it("calls any other failure UNKNOWN", async () => {
    render()
    await fail(0, new Error("boom"))
    expect(latest.status).toBe("error")
    expect(latest.errorKind).toBe("UNKNOWN")
  })

  it("retry drops the error at once, asks for the same days again and can end ready", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    act(() => latest.retry())
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    expect(api.calls).toHaveLength(2)
    expect(call(1).from).toBe(DECEMBER.from)
    expect(call(1).to).toBe(DECEMBER.to)
    await answer(1, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.status).toBe("ready")
    expect(latest.errorKind).toBeNull()
  })

  it("retry that fails again shows the new error, not the old one", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    act(() => latest.retry())
    await fail(1, new CalendarError("NOT_SIGNED_IN"))
    expect(latest.status).toBe("error")
    expect(latest.errorKind).toBe("NOT_SIGNED_IN")
  })

  it("shows no error on another month, and the month that failed is asked for again when the person comes back", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    act(() => latest.step(1))
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    await answer(1, data(JANUARY))
    expect(latest.status).toBe("ready")
  })

  it("does not keep showing an error for a month that is being asked for again", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    act(() => latest.step(1)) // January, which does not answer yet
    act(() => latest.step(-1)) // back to December: a new call is on its way, the old failure is not the answer to it
    expect(api.calls).toHaveLength(3)
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    await answer(2, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.status).toBe("ready")
  })

  it("keeps the error of a month that was asked for again and failed again", async () => {
    render()
    await fail(0, new CalendarError("NO_CONNECTION"))
    act(() => latest.step(1))
    act(() => latest.step(-1))
    await fail(2, new CalendarError("NOT_SIGNED_IN"))
    expect(latest.status).toBe("error")
    expect(latest.errorKind).toBe("NOT_SIGNED_IN")
  })
})

describe("useCalendar: an answer that comes late", () => {
  it("is not used for a month the person has already left, and the new month still loads", async () => {
    render()
    act(() => latest.step(1)) // January, while December has not answered
    await answer(0, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.status).toBe("loading")
    expect(latest.context).toBeNull()
    await answer(1, data(JANUARY, { "2027-01-05": 100 }))
    expect(latest.status).toBe("ready")
    expect(latest.context?.data.from).toBe(JANUARY.from)
    expect(latest.context?.data.study.has("2026-12-10")).toBe(false)
  })

  it("does not replace the month on the screen when it comes after the new month was read", async () => {
    render()
    act(() => latest.step(1))
    await answer(1, data(JANUARY, { "2027-01-05": 100 }))
    await answer(0, data(DECEMBER, { "2026-12-10": 999 }))
    expect(latest.status).toBe("ready")
    expect(latest.context?.data.from).toBe(JANUARY.from)
    expect(latest.context?.data.study.get("2027-01-05")?.minutes).toBe(100)
  })

  it("is not shown as an error when it fails for a month that was left", async () => {
    render()
    act(() => latest.step(1))
    await fail(0, new CalendarError("NO_CONNECTION"))
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    await answer(1, data(JANUARY))
    expect(latest.status).toBe("ready")
  })

  it("is not shown as an error either when the old call for a month fails after the person came back to that month and a new call is on its way", async () => {
    render()
    act(() => latest.step(1))
    act(() => latest.step(-1)) // December again: call 2 is on its way, call 0 is the old one
    await fail(0, new CalendarError("NO_CONNECTION"))
    expect(latest.status).toBe("loading")
    expect(latest.errorKind).toBeNull()
    await answer(2, data(DECEMBER))
    expect(latest.status).toBe("ready")
  })

  it("is not mixed up with the answer for the same month asked for again: the old call cannot fill it in", async () => {
    render()
    act(() => latest.step(1))
    act(() => latest.step(-1)) // December again: call 2, and call 0 is the old one
    await answer(0, data(DECEMBER, { "2026-12-10": 999 }))
    expect(latest.status).toBe("loading")
    await answer(2, data(DECEMBER, { "2026-12-10": 100 }))
    expect(latest.status).toBe("ready")
    expect(latest.context?.data.study.get("2026-12-10")?.minutes).toBe(100)
  })

  it("changes nothing, and logs nothing, when it comes after the screen was closed", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    render()
    act(() => root?.unmount())
    root = null
    container?.remove()
    container = null
    await answer(0, data(DECEMBER))
    await settle()
    expect(logged).not.toHaveBeenCalled()
  })
})

describe("useCalendar: moving about", () => {
  it("steps one month forward and back, over the turn of the year both ways", () => {
    render()
    act(() => latest.step(1))
    expect(latest.ym).toEqual({ year: 2027, month: 1 })
    act(() => latest.step(-1))
    act(() => latest.step(-1))
    expect(latest.ym).toEqual({ year: 2026, month: 11 })
    for (let i = 0; i < 11; i++) act(() => latest.step(-1))
    expect(latest.ym).toEqual({ year: 2025, month: 12 })
  })

  it("asks for the days of the new month at every step", () => {
    render()
    act(() => latest.step(1))
    expect(call(1).from).toBe(JANUARY.from)
    expect(call(1).to).toBe(JANUARY.to)
  })

  it("asks for the whole year in the Year view, one call, from the 1st of January to the 31st of December", () => {
    render()
    act(() => latest.setView("year"))
    expect(latest.view).toBe("year")
    expect(api.calls).toHaveLength(2)
    expect(call(1).from).toBe(yearRange(2026).from)
    expect(call(1).to).toBe(yearRange(2026).to)
  })

  it("steps one year in the Year view, and the next year is asked for", () => {
    render()
    act(() => latest.setView("year"))
    act(() => latest.step(1))
    expect(latest.ym.year).toBe(2027)
    expect(call(2).from).toBe("2027-01-01")
    expect(call(2).to).toBe("2027-12-31")
    act(() => latest.step(-1))
    act(() => latest.step(-1))
    expect(latest.ym.year).toBe(2025)
  })

  it("goes back to the month view of the month it had, and asks for the month again", () => {
    render()
    act(() => latest.step(-1))
    act(() => latest.setView("year"))
    act(() => latest.setView("month"))
    expect(latest.view).toBe("month")
    expect(latest.ym).toEqual({ year: 2026, month: 11 })
    expect(api.calls).toHaveLength(4)
    expect(call(3).from).toBe(monthRange({ year: 2026, month: 11 }).from)
  })

  it("selects a day and clears it again, with no call to the database", () => {
    render()
    act(() => latest.select("2026-12-10"))
    expect(latest.selected).toBe("2026-12-10")
    act(() => latest.select(null))
    expect(latest.selected).toBeNull()
    expect(api.calls).toHaveLength(1)
  })

  it.each([
    ["a step", (c: CalendarUse) => c.step(1)],
    ["a change of the view", (c: CalendarUse) => c.setView("year")],
    ["Today", (c: CalendarUse) => c.goToday()],
    ["opening a month", (c: CalendarUse) => c.openMonth({ year: 2026, month: 5 })],
  ] as const)("clears the selected day on %s", (_name, move) => {
    render()
    act(() => latest.select("2026-12-10"))
    act(() => move(latest))
    expect(latest.selected).toBeNull()
  })

  it("opens a day from the Year view: the Month view of that month, with the day selected, and that month asked for", () => {
    render()
    act(() => latest.setView("year"))
    act(() => latest.openDay("2026-03-14"))
    expect(latest.view).toBe("month")
    expect(latest.ym).toEqual({ year: 2026, month: 3 })
    expect(latest.selected).toBe("2026-03-14")
    const last = api.calls[api.calls.length - 1]
    expect(last?.from).toBe(monthRange({ year: 2026, month: 3 }).from)
    expect(last?.to).toBe(monthRange({ year: 2026, month: 3 }).to)
  })

  it("opens a month from the Year view: the Month view of that month, nothing selected", () => {
    render()
    act(() => latest.setView("year"))
    act(() => latest.openMonth({ year: 2026, month: 8 }))
    expect(latest.view).toBe("month")
    expect(latest.ym).toEqual({ year: 2026, month: 8 })
    expect(latest.selected).toBeNull()
  })

  it("goes back to this month with Today, and stays in the view it is in", () => {
    render()
    act(() => latest.setView("year"))
    act(() => latest.step(-1))
    expect(latest.ym.year).toBe(2025)
    act(() => latest.goToday())
    expect(latest.view).toBe("year")
    expect(latest.ym).toEqual({ year: 2026, month: 12 })
  })

  it("does not move today by itself while the screen is open, but reads the clock again on Today", () => {
    render()
    vi.setSystemTime(Date.parse("2026-12-21T10:00:00Z"))
    expect(latest.today).toBe(TODAY)
    act(() => latest.goToday())
    expect(latest.today).toBe("2026-12-21")
  })

  it("follows the clock into a new month and a new year on Today", () => {
    render()
    vi.setSystemTime(Date.parse("2027-01-01T10:00:00Z"))
    act(() => latest.goToday())
    expect(latest.today).toBe("2027-01-01")
    expect(latest.ym).toEqual({ year: 2027, month: 1 })
  })
})

describe("useCalendar: the layers", () => {
  const on = () => Object.entries(latest.layersOn).filter(([, is]) => is).map(([id]) => id)

  it("shows one layer at a time in the Month: choosing one turns every other off", () => {
    render()
    expect(on()).toEqual(["habits"])
    for (const layer of CALENDAR_LAYERS) {
      act(() => latest.chooseLayer(layer.id))
      expect(on()).toEqual([layer.id])
    }
  })

  it("makes no new call, and keeps the same facts and colour function, when a layer is chosen", async () => {
    render()
    await answer(0, data(DECEMBER, { "2026-12-10": 100 }))
    const context = latest.context
    const conditionOf = latest.conditionOf
    act(() => latest.chooseLayer("oath"))
    act(() => latest.setYearLayer("floor"))
    expect(api.calls).toHaveLength(1)
    expect(latest.context).toBe(context)
    expect(latest.conditionOf).toBe(conditionOf)
  })

  it("keeps the chosen layers when the month or the view changes", () => {
    render()
    act(() => latest.chooseLayer("oath"))
    act(() => latest.setYearLayer("oath"))
    act(() => latest.step(1))
    act(() => latest.setView("year"))
    act(() => latest.goToday())
    expect(on()).toEqual(["oath"])
    expect(latest.yearLayer).toBe("oath")
  })

  it("gives the Year the colour of the day at first, and the colour of the chosen layer after that", async () => {
    render()
    expect(latest.yearLayer).toBe("study")
    expect(latest.yearConditionOf("2026-12-10")).toBeNull()
    await answer(0, { ...data(DECEMBER, { "2026-12-10": 100 }), oathRuns: [{ startedDay: "2026-12-10", endedDay: null }] })
    expect(latest.yearConditionOf("2026-12-10")).toBe(latest.conditionOf("2026-12-10"))
    act(() => latest.setYearLayer("oath"))
    expect(latest.yearConditionOf("2026-12-10")).toBe("good")
    expect(latest.yearConditionOf("2026-12-09")).toBe("unknown")
  })
})

describe("useCalendar: the Track view", () => {
  it("asks for the same days as the Month, so changing between them asks for nothing more", async () => {
    render()
    await answer(0, data(DECEMBER, {}))
    act(() => latest.setView("track"))
    expect(latest.view).toBe("track")
    expect(latest.status).toBe("ready")
    expect(api.calls).toHaveLength(1)
  })

  it("steps one month at a time, as the Month does", () => {
    render()
    act(() => latest.setView("track"))
    act(() => latest.step(-1))
    expect(latest.ym).toEqual({ year: 2026, month: 11 })
  })
})
// AB:CALENDAR.TESTS:END
