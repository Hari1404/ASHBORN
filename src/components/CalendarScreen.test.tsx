// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Only the call to the database, the floor reader and the time zone are replaced (every call waits until the test answers it). The hook, the Month and Year views, the layers and the rules are the real ones, so this file tests the screen as a person meets it.
const api = vi.hoisted(() => ({
  calls: [] as Array<{ from: string; to: string; resolve: (value: unknown) => void; reject: (error: unknown) => void }>,
  floors: null as unknown as () => Promise<unknown>,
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
  return { ...actual, readConditionFloors: () => api.floors() }
})
vi.mock("@/lib/timerApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/timerApi")>("@/lib/timerApi")
  return { ...actual, deviceTimeZone: () => "UTC" }
})

import CalendarScreen from "@/components/CalendarScreen"
import { CalendarError, calendarErrorText } from "@/lib/calendarApi"
import { CALENDAR_LAYERS } from "@/lib/calendarLayers"
import { dayInWords, monthRange, yearRange, type CalendarData, type CalendarOathDay } from "@/lib/calendarRules"
import type { FloorsLoaded } from "@/lib/floorsApi"
import { createFloorsState } from "@/lib/floorsRules"
import { OVERVIEW_CONDITIONS, dayPaletteOf } from "@/lib/overviewCondition"

// AB:CALENDAR.TESTS:START
// Tests of the Calendar screen (src/components/CalendarScreen.tsx, DECISIONS_CALENDAR.md): the title and the buttons, the line about the period, the chips of the layers, the Month and the Year, the card of a day (and how it is closed), the error with Try again, the colours that the screen hands to the css, and the legend.
const NOW = "2026-12-20T10:00:00Z"
const DECEMBER = monthRange({ year: 2026, month: 12 })
const JANUARY = monthRange({ year: 2027, month: 1 })

const OATH: Record<string, CalendarOathDay> = { "2026-12-15": { water: 10, sleepHalfHours: 14, face: 3, bathed: false } }
// 60 + 90 + 30 + 130 = 310 minutes on four days; today (130 minutes) is okay by the starting numbers 120 and 240
const MINUTES: Record<string, number> = { "2026-12-14": 60, "2026-12-15": 90, "2026-12-17": 30, "2026-12-20": 130 }

function data(range: { from: string; to: string }, minutes: Record<string, number> = MINUTES, oath: Record<string, CalendarOathDay> = OATH): CalendarData {
  return {
    from: range.from,
    to: range.to,
    study: new Map(Object.entries(minutes).map(([day, m]) => [day, { minutes: m, sessions: 1 }])),
    oath: new Map(Object.entries(oath)),
    regions: [],
    oathRuns: [],
    settings: null,
  }
}

const SETTINGS = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
]
const ON_FLOOR_ONE: FloorsLoaded = { version: 1, state: createFloorsState(SETTINGS, "2020-01-01", 1), looks: [], goodFrom: {} }

let root: Root | null = null
let container: HTMLElement | null = null

function open(): HTMLElement {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(createElement(CalendarScreen)))
  return container
}

async function settle() {
  await act(async () => {
    await new Promise<void>((done) => setTimeout(done, 0))
  })
}
async function answer(n: number, value: CalendarData) {
  const found = api.calls[n]
  if (found === undefined) throw new Error("there is no call number " + String(n))
  found.resolve(value)
  await settle()
}
async function fail(n: number, error: unknown) {
  const found = api.calls[n]
  if (found === undefined) throw new Error("there is no call number " + String(n))
  found.reject(error)
  await settle()
}

// an opened screen whose December has arrived
async function ready(): Promise<HTMLElement> {
  const view = open()
  await answer(0, data(DECEMBER))
  return view
}

function button(view: HTMLElement, text: string): HTMLButtonElement {
  const found = [...view.querySelectorAll<HTMLButtonElement>("button")].find((el) => el.textContent === text)
  if (found === undefined) throw new Error("no button with the text " + text)
  return found
}
function byLabel(view: HTMLElement, label: string): HTMLButtonElement {
  const found = view.querySelector<HTMLButtonElement>('button[aria-label="' + label + '"]')
  if (found === null) throw new Error("no button labelled " + label)
  return found
}
function tile(view: HTMLElement, day: string): HTMLElement {
  const found = [...view.querySelectorAll<HTMLElement>(".ab-cal-day")].find((el) => (el.getAttribute("aria-label") ?? "").startsWith(dayInWords(day)))
  if (found === undefined) throw new Error("no tile for " + day)
  return found
}
const text = (view: HTMLElement, selector: string) => view.querySelector(selector)?.textContent
const press = (el: HTMLElement) => act(() => el.click())
const escape = () => act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(Date.parse(NOW))
  api.calls = []
  api.floors = () => Promise.resolve(null)
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("CalendarScreen: the head", () => {
  it("opens on December 2026 in the Month view, busy and saying that it loads, and asks for the weeks of the month", () => {
    const view = open()
    expect(text(view, ".ab-cal-title")).toBe("December 2026")
    expect(view.querySelector("main")?.getAttribute("data-view")).toBe("month")
    expect(view.querySelector("main")?.getAttribute("aria-busy")).toBe("true")
    expect(text(view, ".ab-cal-say")).toBe("Loading the days…")
    expect(api.calls).toHaveLength(1)
    expect(api.calls[0]?.from).toBe(DECEMBER.from)
    expect(api.calls[0]?.to).toBe(DECEMBER.to)
  })

  it("is one main element with the page title as its only h1", () => {
    const view = open()
    expect(view.querySelectorAll("main")).toHaveLength(1)
    expect(view.querySelectorAll("h1")).toHaveLength(1)
  })

  it("is no longer busy, and tells the period in words, when the days have arrived", async () => {
    const view = await ready()
    expect(view.querySelector("main")?.getAttribute("aria-busy")).toBe("false")
    expect(text(view, ".ab-cal-say")).toBe("4 of 20 days studied · 5 h 10 min")
    expect(view.querySelector(".ab-cal-say")?.getAttribute("role")).toBe("status")
  })

  it("has the buttons Month, Track and Year, Month pressed, and Track open to a press", () => {
    const view = open()
    const group = view.querySelector(".ab-cal-seg")
    expect(group?.getAttribute("role")).toBe("group")
    expect(group?.getAttribute("aria-label")).toBe("View")
    expect([...(group?.querySelectorAll("button") ?? [])].map((el) => el.textContent)).toEqual(["Month", "Track", "Year"])
    expect(button(view, "Month").getAttribute("aria-pressed")).toBe("true")
    expect(button(view, "Year").getAttribute("aria-pressed")).toBe("false")
    const track = button(view, "Track")
    expect(track.disabled).toBe(false)
    expect(track.getAttribute("aria-pressed")).toBe("false")
  })

  it("has one chip for every layer of the list, on at first, with the words of the layer", () => {
    const view = open()
    const chips = [...view.querySelectorAll(".ab-cal-chips button")]
    expect(chips.map((el) => el.textContent)).toEqual(CALENDAR_LAYERS.map((layer) => layer.label))
    expect(chips.map((el) => el.getAttribute("aria-pressed"))).toEqual(CALENDAR_LAYERS.map((layer) => String(layer.onAtFirst)))
    expect(view.querySelector(".ab-cal-chips")?.getAttribute("aria-label")).toBe("Layers")
  })
})

describe("CalendarScreen: moving about", () => {
  it("goes to the next month and back, asking for the days of each, and Today comes home", async () => {
    const view = await ready()
    press(byLabel(view, "Next month"))
    expect(text(view, ".ab-cal-title")).toBe("January 2027")
    expect(view.querySelector("main")?.getAttribute("aria-busy")).toBe("true")
    expect(text(view, ".ab-cal-say")).toBe("Loading the days…")
    expect(api.calls[1]?.from).toBe(JANUARY.from)
    press(byLabel(view, "Previous month"))
    press(byLabel(view, "Previous month"))
    expect(text(view, ".ab-cal-title")).toBe("November 2026")
    press(button(view, "Today"))
    expect(text(view, ".ab-cal-title")).toBe("December 2026")
  })

  it("shows the new month when its days arrive, and nothing of the month that was left", async () => {
    const view = await ready()
    press(byLabel(view, "Next month"))
    await answer(1, data(JANUARY, { "2027-01-04": 50 }, {}))
    expect(view.querySelector("main")?.getAttribute("aria-busy")).toBe("false")
    // January 2027 has not begun: its line says so
    expect(text(view, ".ab-cal-say")).toBe("Not yet")
    expect(view.querySelectorAll(".ab-cal-day[data-future]").length).toBeGreaterThan(0)
  })

  it("switches to the Year view: the year as title, the year arrows, the twelve blocks, no month grid, and the whole year asked for", async () => {
    const view = await ready()
    press(button(view, "Year"))
    expect(view.querySelector("main")?.getAttribute("data-view")).toBe("year")
    expect(text(view, ".ab-cal-title")).toBe("2026")
    expect(button(view, "Year").getAttribute("aria-pressed")).toBe("true")
    expect(button(view, "Month").getAttribute("aria-pressed")).toBe("false")
    expect(view.querySelectorAll(".ab-cal-ym")).toHaveLength(12)
    expect(view.querySelector(".ab-cal-month")).toBeNull()
    expect(view.querySelector('button[aria-label="Previous year"]')).not.toBeNull()
    expect(view.querySelector('button[aria-label="Next year"]')).not.toBeNull()
    expect(view.querySelector('button[aria-label="Next month"]')).toBeNull()
    expect(api.calls[1]?.from).toBe(yearRange(2026).from)
    expect(api.calls[1]?.to).toBe(yearRange(2026).to)
  })

  it("tells the year in words under the title, over the days that are over", async () => {
    const view = await ready()
    press(button(view, "Year"))
    await answer(1, data(yearRange(2026)))
    expect(text(view, ".ab-cal-say")).toBe("4 of 354 days studied · 5 h 10 min")
  })

  it("counts every day of a leap year that is over (366), the 31st of December included", async () => {
    vi.setSystemTime(Date.parse("2029-01-05T10:00:00Z"))
    const view = open()
    press(button(view, "Year"))
    press(byLabel(view, "Previous year"))
    expect(text(view, ".ab-cal-title")).toBe("2028")
    await answer(api.calls.length - 1, data(yearRange(2028), { "2028-12-31": 60, "2028-02-29": 30 }, {}))
    expect(text(view, ".ab-cal-say")).toBe("2 of 366 days studied · 1 h 30 min")
  })

  it("steps one year at a time in the Year view", async () => {
    const view = await ready()
    press(button(view, "Year"))
    press(byLabel(view, "Next year"))
    expect(text(view, ".ab-cal-title")).toBe("2027")
    expect(api.calls[2]?.from).toBe("2027-01-01")
    press(byLabel(view, "Previous year"))
    press(byLabel(view, "Previous year"))
    expect(text(view, ".ab-cal-title")).toBe("2025")
  })

  it("opens a day of the Year in the Month view with its card, and a month by its name without one", async () => {
    const view = await ready()
    press(button(view, "Year"))
    await answer(1, data(yearRange(2026)))
    const march = [...view.querySelectorAll<HTMLElement>(".ab-cal-ym")][2]
    act(() => [...(march?.querySelectorAll<HTMLElement>(".ab-cal-sq") ?? [])].find((el) => (el.getAttribute("aria-label") ?? "").startsWith("Saturday 14 March 2026"))?.click())
    expect(text(view, ".ab-cal-title")).toBe("March 2026")
    expect(api.calls[2]?.from).toBe(monthRange({ year: 2026, month: 3 }).from)
    await answer(2, data(monthRange({ year: 2026, month: 3 }), {}, {}))
    expect(text(view, ".ab-cal-card h2")).toBe("Saturday 14 March 2026")
    press(button(view, "Year"))
    await answer(3, data(yearRange(2026)))
    press(button(view, "August"))
    expect(text(view, ".ab-cal-title")).toBe("August 2026")
    expect(view.querySelector(".ab-cal-card")).toBeNull()
  })
})

describe("CalendarScreen: the layers", () => {
  it("draws the badges of one layer at a time: the habits at first, then what the chip says", async () => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    const view = open()
    await answer(0, { ...data(DECEMBER), oathRuns: [{ startedDay: "2026-12-18", endedDay: null }] })
    // the badges of the days only (the legend draws samples of its own): 3 habit badges on 15 December, a floor badge on each of the 20 days from 1 to 20 December, an Oath badge on 18, 19 and 20 December
    const badges = () => view.querySelectorAll(".ab-cal-month .ab-cal-bd")
    const pressed = () => [...view.querySelectorAll('.ab-cal-chips button[aria-pressed="true"]')].map((el) => el.textContent)
    expect(pressed()).toEqual(["Habits"])
    expect(badges()).toHaveLength(3)
    press(button(view, "Floors"))
    expect(pressed()).toEqual(["Floors"])
    expect(badges()).toHaveLength(20)
    press(button(view, "Oath"))
    expect(pressed()).toEqual(["Oath"])
    expect([...badges()].map((el) => el.textContent)).toEqual(["1", "2", "3"])
    press(button(view, "Oath"))
    expect(pressed()).toEqual(["Oath"])
  })

  it("asks for nothing more when a layer is switched", async () => {
    const view = await ready()
    press(button(view, "Oath"))
    expect(api.calls).toHaveLength(1)
  })
})

describe("CalendarScreen: the layers of the Year", () => {
  it("offers the colour of the day, the Oath, the habits and the floors, one at a time, and says what the squares show", async () => {
    const view = await ready()
    press(button(view, "Year"))
    await answer(1, { ...data(yearRange(2026)), oathRuns: [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }] })
    const chips = () => [...view.querySelectorAll(".ab-cal-chips button")]
    expect(chips().map((el) => el.textContent)).toEqual(["Day colour", "Oath", "Habits", "Floors"])
    expect(chips().map((el) => el.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false"])
    press(button(view, "Oath"))
    expect(chips().map((el) => el.getAttribute("aria-pressed"))).toEqual(["false", "true", "false", "false"])
    expect(text(view, ".ab-cal-say")).toMatch(/^Oath: an orange line/)
    expect(byLabel(view, "Thursday 3 December 2026, oath kept, day 3").querySelector('i[data-tone="oath"]')).not.toBeNull()
    expect(byLabel(view, "Saturday 5 December 2026, oath broken").querySelector('i[data-tone="miss"]')?.textContent).toBe("\u00d7")
    expect(byLabel(view, "Sunday 6 December 2026, no oath").childElementCount).toBe(0)
    expect(text(view, ".ab-cal-legend")).toContain("Not taken")
    press(button(view, "Habits"))
    expect(view.querySelectorAll(".ab-cal-year button.ab-cal-sq i[data-habit]")).toHaveLength(3)
    expect(text(view, ".ab-cal-legend")).toContain("All mediocre")
    press(button(view, "Floors"))
    expect(text(view, ".ab-cal-legend")).toContain("No verdict")
    press(button(view, "Day colour"))
    expect(text(view, ".ab-cal-say")).toBe("4 of 354 days studied · 5 h 10 min")
  })
})

describe("CalendarScreen: the card of a day", () => {
  it("opens under the grid when a tile is pressed, with the day, the study and the lines of every layer", async () => {
    const view = await ready()
    expect(view.querySelector(".ab-cal-card")).toBeNull()
    press(tile(view, "2026-12-15"))
    const card = view.querySelector(".ab-cal-card")
    expect(card?.tagName).toBe("SECTION")
    expect(card?.getAttribute("aria-label")).toBe("The day")
    expect(card?.querySelector("h2")?.textContent).toBe("Tuesday 15 December 2026")
    expect(text(view, ".ab-cal-cardstudy")).toBe("Study 1 h 30 min in 1 session · Not enough")
    const lines = [...(card?.querySelectorAll("li") ?? [])].map((el) => el.textContent)
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe("Water 2000 ml, good")
    expect(lines[0]).toMatch(/^Sleep .*, good$/)
    expect(lines[2]).toBe("Face washes 3, good")
  })

  it("carries the colour of the day, as the tile does", async () => {
    const view = await ready()
    press(tile(view, "2026-12-20"))
    expect(view.querySelector(".ab-cal-card")?.getAttribute("data-condition")).toBe("okay")
  })

  it("lists the lines of all layers whichever chip is on, the Oath first and the floor last, and none for a day with nothing", async () => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    const view = open()
    await answer(0, { ...data(DECEMBER), oathRuns: [{ startedDay: "2026-12-14", endedDay: null }] })
    const lines = () => [...view.querySelectorAll(".ab-cal-card li")].map((el) => el.textContent)
    press(tile(view, "2026-12-15"))
    expect(lines()).toHaveLength(5)
    expect(lines()[0]).toBe("Oath kept, day 2")
    expect(lines()[4]).toBe("Floor 1, not judged yet")
    press(button(view, "Floors"))
    expect(lines()).toHaveLength(5)
  })

  it("has no line of a layer for a day with nothing in any of them", async () => {
    const view = await ready()
    press(tile(view, "2026-12-16"))
    expect(text(view, ".ab-cal-cardstudy")).toBe("No study")
    expect(view.querySelectorAll(".ab-cal-card li")).toHaveLength(0)
  })

  it("marks the tile it belongs to", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    expect(tile(view, "2026-12-15").getAttribute("aria-pressed")).toBe("true")
  })

  it("closes with its Close button", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    press(button(view, "Close"))
    expect(view.querySelector(".ab-cal-card")).toBeNull()
    expect(tile(view, "2026-12-15").getAttribute("aria-pressed")).toBe("false")
  })

  it("closes with Escape", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    escape()
    expect(view.querySelector(".ab-cal-card")).toBeNull()
  })

  it("does nothing on Escape when no card is open, and does not close on another key", async () => {
    const view = await ready()
    escape()
    expect(view.querySelector(".ab-cal-card")).toBeNull()
    press(tile(view, "2026-12-15"))
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })))
    expect(view.querySelector(".ab-cal-card")).not.toBeNull()
  })

  it("stops listening for Escape once the card is closed and when the screen goes away", async () => {
    const add = vi.spyOn(window, "addEventListener")
    const remove = vi.spyOn(window, "removeEventListener")
    const view = await ready()
    press(tile(view, "2026-12-15"))
    const added = add.mock.calls.filter(([type]) => type === "keydown").length
    expect(added).toBeGreaterThan(0)
    press(button(view, "Close"))
    expect(remove.mock.calls.filter(([type]) => type === "keydown").length).toBeGreaterThanOrEqual(added)
    add.mockRestore()
    remove.mockRestore()
  })

  it("closes when the same tile is pressed again", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    press(tile(view, "2026-12-15"))
    expect(view.querySelector(".ab-cal-card")).toBeNull()
  })

  it("moves to another day when another tile is pressed", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    press(tile(view, "2026-12-14"))
    expect(view.querySelectorAll(".ab-cal-card")).toHaveLength(1)
    expect(text(view, ".ab-cal-card h2")).toBe("Monday 14 December 2026")
  })

  it("closes when the month changes, and when the view changes", async () => {
    const view = await ready()
    press(tile(view, "2026-12-15"))
    press(byLabel(view, "Previous month"))
    expect(view.querySelector(".ab-cal-card")).toBeNull()
    press(button(view, "Today"))
    await answer(2, data(DECEMBER))
    press(tile(view, "2026-12-15"))
    press(button(view, "Year"))
    expect(view.querySelector(".ab-cal-card")).toBeNull()
  })

  it("is not offered for a day to come (the tile cannot be pressed)", async () => {
    const view = await ready()
    press(tile(view, "2026-12-25"))
    expect(view.querySelector(".ab-cal-card")).toBeNull()
  })
})

describe("CalendarScreen: when the days cannot be read", () => {
  it("shows the plain words of the error in an alert, with Try again, and no line about the period", async () => {
    const view = open()
    await fail(0, new CalendarError("NO_CONNECTION"))
    const alert = view.querySelector(".ab-cal-error")
    expect(alert?.getAttribute("role")).toBe("alert")
    expect(alert?.querySelector("p")?.textContent).toBe(calendarErrorText("NO_CONNECTION"))
    expect(alert?.querySelector("button")?.textContent).toBe("Try again")
    expect(text(view, ".ab-cal-say")).toBe("")
    expect(view.querySelector("main")?.getAttribute("aria-busy")).toBe("false")
  })

  it("says what to do when the SQL file was not run, and says it plainly for any other failure", async () => {
    const view = open()
    await fail(0, new CalendarError("NOT_SET_UP"))
    expect(text(view, ".ab-cal-error p")).toContain("supabase/calendar.sql")
    press(button(view, "Try again"))
    await fail(1, new Error("boom"))
    expect(text(view, ".ab-cal-error p")).toBe("The days could not be read.")
  })

  it("never shows the name of an error to the person", async () => {
    const view = open()
    await fail(0, new CalendarError("BAD_REPLY", "oath.water is out of range"))
    expect(view.textContent).not.toContain("BAD_REPLY")
    expect(view.textContent).not.toContain("oath.water")
  })

  it("still shows the grid and the legend beside the error", async () => {
    const view = open()
    await fail(0, new CalendarError("NO_CONNECTION"))
    expect(view.querySelectorAll(".ab-cal-day")).toHaveLength(31)
    expect(view.querySelector(".ab-cal-legend")).not.toBeNull()
  })

  it("asks again with Try again, and the error goes away when the days arrive", async () => {
    const view = open()
    await fail(0, new CalendarError("NO_CONNECTION"))
    press(button(view, "Try again"))
    expect(api.calls).toHaveLength(2)
    expect(view.querySelector(".ab-cal-error")).toBeNull()
    expect(text(view, ".ab-cal-say")).toBe("Loading the days…")
    await answer(1, data(DECEMBER))
    expect(view.querySelector(".ab-cal-error")).toBeNull()
    expect(text(view, ".ab-cal-say")).toBe("4 of 20 days studied · 5 h 10 min")
  })

  it("shows no error on a month that has not failed", async () => {
    const view = open()
    await fail(0, new CalendarError("NO_CONNECTION"))
    press(byLabel(view, "Next month"))
    expect(view.querySelector(".ab-cal-error")).toBeNull()
  })
})

describe("CalendarScreen: the colours handed to the css", () => {
  const style = (view: HTMLElement, name: string) => (view.querySelector("main") as HTMLElement).style.getPropertyValue(name)

  it("opens with the colours of an unknown day (nothing is known about today yet)", () => {
    const view = open()
    expect(view.querySelector("main")?.getAttribute("data-condition")).toBe("unknown")
    expect(style(view, "--ab-cal-beam")).toBe(dayPaletteOf("unknown").beam)
    expect(style(view, "--ab-cal-accent")).toBe(dayPaletteOf("unknown").accent)
  })

  it("takes the colours of today's condition when the days arrive (130 minutes is okay by the starting numbers)", async () => {
    const view = await ready()
    expect(view.querySelector("main")?.getAttribute("data-condition")).toBe("okay")
    expect(style(view, "--ab-cal-beam")).toBe(dayPaletteOf("okay").beam)
    expect(style(view, "--ab-cal-accent")).toBe(dayPaletteOf("okay").accent)
  })

  it("follows the floor: the same 130 minutes is good on floor 1 (good from 90 minutes)", async () => {
    api.floors = () => Promise.resolve(ON_FLOOR_ONE)
    const view = open()
    await answer(0, data(DECEMBER))
    expect(view.querySelector("main")?.getAttribute("data-condition")).toBe("good")
    expect(style(view, "--ab-cal-beam")).toBe(dayPaletteOf("good").beam)
  })

  it("hands over the four colours of the days under lower case names with a dash, from the same palette as the Overview", () => {
    const view = open()
    expect(OVERVIEW_CONDITIONS).toHaveLength(4)
    expect(style(view, "--ab-cal-c-good")).toBe(dayPaletteOf("good").beam)
    expect(style(view, "--ab-cal-c-okay")).toBe(dayPaletteOf("okay").beam)
    expect(style(view, "--ab-cal-c-not-enough")).toBe(dayPaletteOf("notEnough").beam)
    expect(style(view, "--ab-cal-c-unknown")).toBe(dayPaletteOf("unknown").beam)
    expect(style(view, "--ab-cal-c-notEnough")).toBe("")
  })

  it("has a background that is only css: a layer of its own, hidden from a screen reader, with no canvas and no script", () => {
    const view = open()
    expect(view.querySelector(".ab-cal-bg")?.getAttribute("aria-hidden")).toBe("true")
    expect(view.querySelector("canvas")).toBeNull()
  })
})

describe("CalendarScreen: the legend", () => {
  it("names the four colours with the pattern of each, and says the minutes follow the floor", () => {
    const view = open()
    const keys = [...view.querySelectorAll(".ab-cal-legend .ab-cal-key[data-condition]")]
    expect(keys.map((el) => el.getAttribute("data-condition"))).toEqual(["good", "okay", "notEnough", "unknown"])
    expect(keys.map((el) => el.textContent)).toEqual(["Good", "Okay", "Not enough", "No study"])
    expect(keys.map((el) => el.getAttribute("data-pattern"))).toEqual(["solid", "dashes", "dots", "none"])
    expect(view.textContent).toContain("The minutes follow the floor you are on.")
  })

  it("names the three tones of a habit and the three of a floor, and says what the ring and a miss mean", () => {
    const view = open()
    const tones = [...view.querySelectorAll(".ab-cal-legend .ab-cal-bd")].map((el) => el.getAttribute("data-tone"))
    expect(tones).toEqual(["good", "mediocre", "low", "hit", "skip", "miss"])
    const words = [...view.querySelectorAll(".ab-cal-legend h3")].map((el) => el.textContent)
    expect(words).toEqual(["Day colour", "Habits", "Floors"])
    expect(view.textContent).toContain("A miss ends the attempt.")
    expect(view.textContent).toContain("A ring on the face is a bath.")
    expect(view.textContent).toMatch(/Good\s*Mediocre\s*Low/)
  })

  it("is there while the days load, in the Year view and when they failed", async () => {
    const view = open()
    expect(view.querySelector(".ab-cal-legend")?.getAttribute("aria-label")).toBe("Legend")
    await answer(0, data(DECEMBER))
    press(button(view, "Year"))
    expect(view.querySelector(".ab-cal-legend")).not.toBeNull()
  })
})
describe("CalendarScreen: the Track view", () => {
  // Python A was passed after 7 days; Python B has been open since the 10th
  const REGIONS = [
    { regionKey: "python/A", startedDay: "2026-12-01", gatePassedDay: "2026-12-07", gateSetAsideDay: null },
    { regionKey: "python/B", startedDay: "2026-12-10", gatePassedDay: null, gateSetAsideDay: null },
  ]
  async function track(): Promise<HTMLElement> {
    const view = open()
    await answer(0, { ...data(DECEMBER), regions: REGIONS, oathRuns: [{ startedDay: "2026-12-14", endedDay: null }] })
    press(button(view, "Track"))
    return view
  }
  // the Track opens on Weeks; Lines is the second drawing
  async function trackLines(): Promise<HTMLElement> {
    const view = await track()
    press(button(view, "Lines"))
    return view
  }
  const rowsOf =(view: HTMLElement) => [...view.querySelectorAll<HTMLElement>("button[data-row]")].map((el) => el.dataset.row)
  const rowOf = (view: HTMLElement, row: string) => view.querySelector<HTMLButtonElement>('button[data-row="' + row + '"]') as HTMLButtonElement
  const say = (view: HTMLElement) => text(view, ".ab-cal-say")
  const dock = (view: HTMLElement) => view.querySelector<HTMLElement>(".ab-cal-dock") as HTMLElement
  const summary = (view: HTMLElement) => view.querySelector<HTMLButtonElement>(".ab-cal-dock-sum") as HTMLButtonElement
  const dockButton = (view: HTMLElement, start: string) => [...dock(view).querySelectorAll("button")].find((el) => (el.textContent ?? "").startsWith(start)) as HTMLButtonElement

  it("opens on Weeks first: the Weeks button comes before Lines in the dock, the bars are drawn, no rows, no chips and no second call", async () => {
    const view = await track()
    expect(api.calls).toHaveLength(1)
    expect(view.querySelector(".ab-cal-chips")).toBeNull()
    expect(rowsOf(view)).toEqual([])
    expect(view.querySelectorAll(".ab-cal-bar").length).toBeGreaterThan(0)
    const drawing = [...dock(view).querySelectorAll<HTMLButtonElement>(".ab-cal-dock-seg button")]
    expect(drawing.map((el) => el.textContent)).toEqual(["Weeks", "Lines", "Stats"])
    expect(drawing.map((el) => el.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"])
  })

  it("draws lines second, once Lines is pressed, with one row for each thing, no chips and no second call", async () => {
    const view = await trackLines()
    expect(api.calls).toHaveLength(1)
    expect(view.querySelector(".ab-cal-chips")).toBeNull()
    expect(rowsOf(view)).toEqual(["oath", "sleep", "water", "face", "floor", "region:python/A", "region:python/B"])
    expect(rowOf(view, "region:python/A").getAttribute("aria-label")).toBe("Python A, 7 days")
    expect(rowOf(view, "region:python/B").getAttribute("aria-label")).toBe("Python B, 11 days")
    expect(rowOf(view, "oath").getAttribute("aria-label")).toBe("Oath run, 7 days")
    expect(say(view)).toBe("Hover or tap a row or a day.")
  })

  it("says the region and the day that are tapped, and Escape lets go", async () => {
    const view = await trackLines()
    press(rowOf(view, "region:python/A").querySelector('i[data-d="2026-12-03"]') as HTMLElement)
    expect(say(view)).toContain("Python A \u00b7 started Tue 1 Dec \u00b7 passed after 7 days | Thu 3 Dec \u00b7 no study")
    expect(rowOf(view, "oath").dataset.dim).toBe("on")
    expect(rowOf(view, "region:python/A").dataset.dim).toBeUndefined()
    escape()
    expect(say(view)).toBe("Hover or tap a row or a day.")
    expect(rowOf(view, "oath").dataset.dim).toBeUndefined()
  })

  it("draws week bars with a line that counts them, with no press needed", async () => {
    const view = await track()
    expect(say(view)).toContain("2 items \u00b7 1 open")
    const bars = [...view.querySelectorAll<HTMLButtonElement>(".ab-cal-bar")]
    expect(bars.length).toBeGreaterThan(2)
    press(bars[0] as HTMLButtonElement)
    expect(bars[0]?.getAttribute("aria-pressed")).toBe("true")
    expect(view.querySelectorAll('.ab-cal-day[data-in="on"]').length).toBeGreaterThan(0)
  })

  it("filters by status in the dock, and the filter stays after another view", async () => {
    const view = await trackLines()
    press(summary(view))
    press(dockButton(view, "Status"))
    press(dockButton(view, "1Passed"))
    expect(rowsOf(view).filter((row) => row?.startsWith("region:"))).toEqual(["region:python/A"])
    press(button(view, "Month"))
    press(button(view, "Track"))
    expect(rowsOf(view).filter((row) => row?.startsWith("region:"))).toEqual(["region:python/A"])
    expect(summary(view).textContent).toContain("Everything, passed")
  })

  it("picks a region, names it, and shows all again", async () => {
    const view = await trackLines()
    press(summary(view))
    press(dockButton(view, "Regions"))
    press(dockButton(view, "PY\u00b7B"))
    expect(rowsOf(view).filter((row) => row?.startsWith("region:"))).toEqual(["region:python/B"])
    expect(say(view)).toBe("Python B 11 days")
    press(dockButton(view, "Show all regions"))
    expect(rowsOf(view).filter((row) => row?.startsWith("region:"))).toHaveLength(2)
  })

  it("closes the dock with Escape and with a press outside it", async () => {
    const view = await track()
    press(summary(view))
    expect(dock(view).dataset.open).toBe("on")
    escape()
    expect(dock(view).dataset.open).toBeUndefined()
    press(summary(view))
    press(view.querySelector("h1") as HTMLElement)
    expect(dock(view).dataset.open).toBeUndefined()
  })

  it("says when no region ran in the month", async () => {
    const view = await ready()
    press(button(view, "Track"))
    press(button(view, "Lines"))
    expect(text(view, ".ab-cal-tl-empty")).toBe("No region ran this month.")
  })
})
describe("the highlight of the Week bars", () => {
  it("is marked as shown while a bar is tapped, and stays in the page to fade out after", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(NOW))
    const box = open()
    await act(async () => [...box.querySelectorAll("button")].find((b) => b.textContent === "Track")?.click())
    await act(async () => api.calls.at(-1)?.resolve({ ...data(DECEMBER), oathRuns: [{ startedDay: "2026-12-14", endedDay: null }] }))
    await act(async () => box.querySelector<HTMLButtonElement>(".ab-cal-bar")?.click())
    const blob = box.querySelector(".ab-cal-blob")
    const tip = box.querySelector(".ab-cal-tip")
    expect(blob?.getAttribute("data-on")).toBe("on")
    expect(tip?.getAttribute("data-on")).toBe("on")
    await act(async () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
    expect(blob?.getAttribute("data-on")).toBeNull()
    expect(box.querySelector(".ab-cal-tip")).toBe(tip)
    expect(tip?.getAttribute("data-on")).toBeNull()
  })
})

describe("the Stats drawing of the Track", () => {
  it("opens from the dock on this week, asks for two weeks and shows the study time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(NOW))
    const box = open()
    const press = (word: string) => act(async () => [...box.querySelectorAll("button")].find((b) => b.textContent === word)?.click())
    await press("Track")
    await act(async () => api.calls.at(-1)?.resolve(data(DECEMBER)))
    await press("Stats")
    const call = api.calls.at(-1)
    expect(call).toMatchObject({ from: "2026-12-07", to: "2026-12-20" })
    await act(async () => call?.resolve(data({ from: "2026-12-07", to: "2026-12-20" })))
    expect(box.querySelector(".ab-cal-st-big")?.textContent).toContain("5 h 10 min")
    expect(box.querySelectorAll(".ab-cal-st-bars button")).toHaveLength(7)
    await press("Weeks")
    expect(box.querySelector(".ab-cal-st")).toBeNull()
    expect(api.calls.at(-1)).toMatchObject(DECEMBER)
  })
})
// AB:CALENDAR.TESTS:END
