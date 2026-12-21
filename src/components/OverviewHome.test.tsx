// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DayScore, DaySession } from "@/lib/timerApi"

// The database calls and the lite level are replaced by stand-ins: this file only tests what the panel shows, which day it asks for and when it asks again. The day model (overviewHome.ts and overviewDay.ts) is the real one.
type Waiting<T> = { resolve: (value: T) => void; reject: (error: Error) => void }
const api = vi.hoisted(() => ({
  zone: "Asia/Kolkata" as string | null,
  scoreDays: [] as string[],
  sessionDays: [] as string[],
  scores: [] as Waiting<DayScore>[],
  sessions: [] as Waiting<DaySession[]>[],
}))
vi.mock("@/lib/timerApi", () => ({
  deviceTimeZone: () => {
    if (api.zone === null) throw new Error("this device gives no time zone")
    return api.zone
  },
  timerDayScore: (day: string) => {
    api.scoreDays.push(day)
    return new Promise<DayScore>((resolve, reject) => api.scores.push({ resolve, reject }))
  },
  timerDaySessions: (day: string) => {
    api.sessionDays.push(day)
    return new Promise<DaySession[]>((resolve, reject) => api.sessions.push({ resolve, reject }))
  },
}))
const lite = vi.hoisted(() => ({ level: 0 }))
vi.mock("@/lib/lite", () => ({
  get LITE_LEVEL() {
    return lite.level
  },
}))

// Floors is replaced by a stand-in too (no real call from a test): null means Floors was never started, a floor number gives a state of the seven floors on that floor, and hang makes the answer never come.
const floors = vi.hoisted(() => ({ floor: null as number | null, hang: false }))
vi.mock("@/lib/floorsApi", async () => {
  const { createFloorsState } = await import("@/lib/floorsRules")
  const seven = [
    { floor: 1, target: 60, days: 14, skips: 1 },
    { floor: 2, target: 90, days: 21, skips: 1 },
    { floor: 3, target: 120, days: 28, skips: 2 },
    { floor: 4, target: 180, days: 35, skips: 2 },
    { floor: 5, target: 240, days: 42, skips: 3 },
    { floor: 6, target: 270, days: 49, skips: 3 },
    { floor: 7, target: 300, days: 56, skips: 3 },
  ]
  return {
    floorsLoad: () => {
      if (floors.hang) return new Promise(() => {})
      return Promise.resolve(floors.floor === null ? null : { version: 1, state: createFloorsState(seven, "2020-01-01", floors.floor), looks: [] })
    },
  }
})

import { forgetConditionFloors } from "@/lib/conditionFloors"
import OverviewHome from "./OverviewHome"
import { CONDITION_WAIT_MS, dayPaletteOf } from "@/lib/overviewCondition"
import { HUD_REFRESH_MS } from "@/lib/overviewHud"

// AB:OVERVIEW.TESTS:START
// Tests of the glass panel of the Overview (src/components/OverviewHome.tsx, CONNECTIONS.md C108): the head with Sign out, "Today by task" (the pills and the rows), "Sessions today", the lines for loading, an empty day and a failed reading, the tint of the condition, the readings (the first one, every minute, when the page comes back, when the window gets focus, a late answer, the unmount) and the lite look of a phone. The clock is set by the test (21 October 2026, 12:00 in Kolkata); every answer of the database is given by the test.
const DAY = "2026-10-21"
const NOON_KOLKATA = "2026-10-21T06:30:00Z"
const KOLKATA = "Asia/Kolkata"

let root: Root | null = null
let container: HTMLElement | null = null
let visibility: "visible" | "hidden" = "visible"
const onSignOut = vi.fn()

function indiaTime(clock: string, addMinutes = 0): string {
  const [h, m] = clock.split(":").map(Number)
  const total = h * 60 + m - 330 + addMinutes
  const pad = (n: number) => String(n).padStart(2, "0")
  return DAY + "T" + pad(Math.floor(total / 60)) + ":" + pad(total % 60) + ":00+00:00"
}

let counter = 0
function session(at: string, minutes: number, tag: string | null, over: Partial<DaySession> = {}): DaySession {
  counter += 1
  return {
    id: "00000000-0000-4000-8000-" + String(counter).padStart(12, "0"),
    startedAt: indiaTime(at),
    endedAt: indiaTime(at, minutes),
    activeSeconds: minutes * 60,
    tz: KOLKATA,
    pauses: [],
    tag,
    ...over,
  }
}

function score(over: Partial<DayScore> = {}): DayScore {
  return {
    day: DAY,
    creditedMinutes: 130,
    word: "USUAL",
    usualMinutes: 80,
    usualIsStandIn: false,
    sessions: 3,
    shortSessions: 0,
    longestStretchMinutes: 52,
    countedMinutes: 142,
    countedOverElapsed: 0.5,
    unconfirmedMinutes: 0,
    overCapMinutes: 0,
    ...over,
  }
}

// STUDY 40 + 28 = 68, NPTEL 52, and a session with no tag 22: three tasks.
const DAY_SESSIONS = () => [session("07:00", 52, "NPTEL"), session("10:25", 40, "STUDY"), session("14:58", 28, "STUDY"), session("19:40", 22, null)]

async function show(): Promise<void> {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(createElement(OverviewHome, { title: "Overview", email: "owner@example.com", onSignOut }))
  })
}

async function pass(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms)
  })
}

// Answers reading number index with a day score and the sessions of the day.
async function answer(index: number, sessions: DaySession[] = DAY_SESSIONS(), over: Partial<DayScore> = {}): Promise<void> {
  await act(async () => {
    api.scores[index].resolve(score({ sessions: sessions.length, ...over }))
    api.sessions[index].resolve(sessions)
  })
}

async function fail(index: number, which: "score" | "sessions" = "score"): Promise<void> {
  await act(async () => {
    if (which === "score") {
      api.scores[index].reject(new Error("NO_CONNECTION"))
      api.sessions[index].resolve([])
    } else {
      api.scores[index].resolve(score())
      api.sessions[index].reject(new Error("NO_CONNECTION"))
    }
  })
}

function q(selector: string): HTMLElement | null {
  return container?.querySelector<HTMLElement>(selector) ?? null
}

function qa(selector: string): HTMLElement[] {
  return [...(container?.querySelectorAll<HTMLElement>(selector) ?? [])]
}

function texts(selector: string): string[] {
  return qa(selector).map((el) => el.textContent ?? "")
}

const TASKS = ".ab-home-col:not(.ab-home-sessions)"

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })
  vi.setSystemTime(new Date(NOON_KOLKATA))
  api.zone = KOLKATA
  floors.floor = null
  floors.hang = false
  forgetConditionFloors()
  api.scoreDays = []
  api.sessionDays = []
  api.scores = []
  api.sessions = []
  lite.level = 0
  visibility = "visible"
  onSignOut.mockClear()
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility })
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("OverviewHome: the head", () => {
  it("shows the name of the screen, the email and a Sign out button, before anything is read", async () => {
    await show()
    expect(q(".ab-home-title")?.textContent).toBe("Overview")
    expect(q(".ab-home-email")?.textContent).toBe("owner@example.com")
    expect(q(".ab-home-out")?.textContent).toBe("Sign out")
    expect(q("section.ab-home")?.getAttribute("aria-label")).toBe("Overview")
  })

  it("signs out when Sign out is pressed, once for each press, and not before", async () => {
    await show()
    expect(onSignOut).toHaveBeenCalledTimes(0)
    await act(async () => q(".ab-home-out")?.click())
    expect(onSignOut).toHaveBeenCalledTimes(1)
    await act(async () => q(".ab-home-out")?.click())
    expect(onSignOut).toHaveBeenCalledTimes(2)
  })

  it("draws Sign out as the glass button of the screen, and it is a button that does not submit", async () => {
    await show()
    expect(q(".ab-home-out")?.tagName).toBe("BUTTON")
    expect(q(".ab-home-out")?.classList.contains("ab-glass-button")).toBe(true)
    expect(q(".ab-home-out")?.getAttribute("type")).toBe("button")
  })

  it("keeps Sign out and the email while the day is loading, empty or failed", async () => {
    await show()
    await fail(0)
    expect(q(".ab-home-out")).not.toBeNull()
    expect(q(".ab-home-email")?.textContent).toBe("owner@example.com")
  })
})

describe("OverviewHome: reading the day", () => {
  it("asks for today's score and today's sessions as soon as it opens, with the local day of the device", async () => {
    await show()
    expect(api.scoreDays).toEqual([DAY])
    expect(api.sessionDays).toEqual([DAY])
  })

  it("says that it is reading while the answer has not come, in both columns, with no pill", async () => {
    await show()
    expect(texts(".ab-home-quiet")).toEqual(["Reading today\u2026", "Reading today\u2026"])
    expect(q(".ab-home-bar")).toBeNull()
  })

  it("uses the local day of the device at the moment of the reading, not the day of the server", async () => {
    vi.setSystemTime(new Date("2026-10-21T19:00:00Z")) // 00:30 on the 22nd in Kolkata
    await show()
    expect(api.scoreDays).toEqual(["2026-10-22"])
    expect(api.sessionDays).toEqual(["2026-10-22"])
  })

  it("shows the error line when the score cannot be read, and no pill", async () => {
    await show()
    await fail(0, "score")
    expect(texts(".ab-home-quiet")[0]).toBe("Could not read today. It tries again in a minute.")
    expect(q(".ab-home-bar")).toBeNull()
  })

  it("shows the error line when the sessions cannot be read, even when the score came", async () => {
    await show()
    await fail(0, "sessions")
    expect(texts(".ab-home-quiet")[0]).toBe("Could not read today. It tries again in a minute.")
    expect(q(".ab-home-bar")).toBeNull()
  })

  it("shows the error line when the day cannot be laid out (a session whose start is not a time)", async () => {
    await show()
    await answer(0, [session("09:00", 30, "STUDY", { startedAt: "not a time" })])
    expect(texts(".ab-home-quiet")[0]).toBe("Could not read today. It tries again in a minute.")
    expect(q(".ab-home-bar")).toBeNull()
  })

  it("shows the error line when the device gives no time zone, and asks for nothing", async () => {
    api.zone = null
    await show()
    expect(texts(".ab-home-quiet")[0]).toBe("Could not read today. It tries again in a minute.")
    expect(api.scoreDays).toEqual([])
    expect(api.sessionDays).toEqual([])
  })
})

describe("OverviewHome: today by task", () => {
  it("draws one pill and one row for each task, the most time first, with its time and its share", async () => {
    await show()
    await answer(0)
    expect(qa(".ab-home-bar i").length).toBe(3)
    expect(texts(TASKS + " .ab-home-name")).toEqual(["STUDY", "NPTEL", "No tag"])
    expect(texts(TASKS + " .ab-home-min")).toEqual(["1h 8m", "52m", "22m"])
    expect(texts(TASKS + " .ab-home-share")).toEqual(["48%", "37%", "15%"])
    expect(q(".ab-home-quiet")).toBeNull()
  })

  it("makes every pill as wide as its time and gives it, and its dot, the colour of its place in the condition", async () => {
    await show()
    await answer(0)
    const palette = dayPaletteOf("okay")
    const pills = qa(".ab-home-bar i")
    expect(pills.map((el) => el.style.flexGrow)).toEqual(["4080", "3120", "1320"])
    // NPTEL starts first, then STUDY, then the session with no tag: the colours go in that order.
    const colours = [palette.qualities.solid, palette.qualities.deep, palette.qualities.meh]
    expect(pills.map((el) => el.style.getPropertyValue("--ab-home-c"))).toEqual(colours)
    const dots = qa(TASKS + " .ab-home-dot")
    expect(dots.map((el) => el.style.getPropertyValue("--ab-home-c"))).toEqual(colours)
    expect(dots.every((el) => el.getAttribute("aria-hidden") === "true")).toBe(true)
    expect(q(".ab-home-bar")?.getAttribute("aria-hidden")).toBe("true")
  })

  it("is a section named Today by task, with a heading", async () => {
    await show()
    await answer(0)
    const section = qa("section[aria-label]").find((el) => el.getAttribute("aria-label") === "Today by task")
    expect(section?.querySelector(".ab-home-h")?.textContent).toBe("Today by task")
  })

  it("says that there is no task yet for a day with no session, with an empty bar", async () => {
    await show()
    await answer(0, [], { sessions: 0, creditedMinutes: 0, word: "NO SESSION", countedOverElapsed: null })
    expect(q(".ab-home-bar")?.getAttribute("data-empty")).toBe("true")
    expect(qa(".ab-home-bar i").length).toBe(1)
    expect(texts(".ab-home-quiet")).toEqual(["No task yet today. Each session you end adds its task here.", "No session yet today."])
    expect(q(".ab-home-row")).toBeNull()
  })

  it("does not mark a bar with tasks as empty", async () => {
    await show()
    await answer(0)
    expect(q(".ab-home-bar")?.hasAttribute("data-empty")).toBe(false)
  })
})

describe("OverviewHome: sessions today", () => {
  it("has one row for each saved session, the latest first, with its clock, its name and its time", async () => {
    await show()
    await answer(0)
    expect(texts(".ab-home-srow .ab-home-clock")).toEqual(["19:40\u201320:02", "14:58\u201315:26", "10:25\u201311:05", "07:00\u201307:52"])
    expect(texts(".ab-home-srow .ab-home-name")).toEqual(["No tag", "STUDY", "STUDY", "NPTEL"])
    expect(texts(".ab-home-srow .ab-home-min")).toEqual(["22m", "28m", "40m", "52m"])
  })

  it("gives each row the colour of its task", async () => {
    await show()
    await answer(0)
    const palette = dayPaletteOf("okay")
    const dots = qa(".ab-home-srow .ab-home-dot").map((el) => el.style.getPropertyValue("--ab-home-c"))
    expect(dots).toEqual([palette.qualities.meh, palette.qualities.solid, palette.qualities.solid, palette.qualities.deep])
  })

  it("is a section named Sessions today and keeps its rows out of the other column", async () => {
    await show()
    await answer(0)
    const section = q(".ab-home-sessions")
    expect(section?.getAttribute("aria-label")).toBe("Sessions today")
    expect(section?.querySelector(".ab-home-h")?.textContent).toBe("Sessions today")
    expect(q(TASKS)?.querySelector(".ab-home-srow")).toBeNull()
  })

  it("says that there is no session yet for an empty day", async () => {
    await show()
    await answer(0, [], { sessions: 0, creditedMinutes: 0, word: "NO SESSION", countedOverElapsed: null })
    expect(q(".ab-home-sessions .ab-home-quiet")?.textContent).toBe("No session yet today.")
    expect(q(".ab-home-srow")).toBeNull()
  })
})

describe("OverviewHome: the tint of the condition", () => {
  it("has no tint of its own before the day is read (the css gives Atmosphere)", async () => {
    await show()
    expect(q("section.ab-home")?.style.getPropertyValue("--ab-home-accent")).toBe("")
  })

  it("takes the bright colour of the condition of the day", async () => {
    const cases: [number, "unknown" | "notEnough" | "okay" | "good"][] = [
      [0, "unknown"],
      [60, "notEnough"],
      [130, "okay"],
      [250, "good"],
    ]
    for (const [minutes, condition] of cases) {
      api.scores = []
      api.sessions = []
      await show()
      await answer(0, DAY_SESSIONS(), { creditedMinutes: minutes })
      expect(q("section.ab-home")?.style.getPropertyValue("--ab-home-accent")).toBe(dayPaletteOf(condition).accent)
      act(() => root?.unmount())
      container?.remove()
    }
  })

  it.each([
    [null, "notEnough"],
    [1, "good"],
    [2, "okay"],
    [3, "notEnough"],
  ] as const)("judges 100 credited minutes by the floor of today (floor %s gives %s)", async (floor, expected) => {
    floors.floor = floor
    await show()
    await answer(0, DAY_SESSIONS(), { creditedMinutes: 100 })
    expect(q("section.ab-home")?.style.getPropertyValue("--ab-home-accent")).toBe(dayPaletteOf(expected).accent)
  })

  it("does not wait longer than CONDITION_WAIT_MS for a floor that does not come: the day is judged by the fallback cut-offs", async () => {
    floors.hang = true
    await show()
    await act(async () => {
      api.scores[0].resolve(score({ creditedMinutes: 130 }))
      api.sessions[0].resolve(DAY_SESSIONS())
    })
    expect(q("section.ab-home")?.style.getPropertyValue("--ab-home-accent")).toBe("")
    await act(async () => {
      await new Promise((done) => setTimeout(done, CONDITION_WAIT_MS + 100))
    })
    expect(q("section.ab-home")?.style.getPropertyValue("--ab-home-accent")).toBe(dayPaletteOf("okay").accent)
  })
})

describe("OverviewHome: the readings", () => {
  it("asks again every minute, and not before", async () => {
    await show()
    await answer(0)
    await pass(HUD_REFRESH_MS - 1)
    expect(api.scoreDays.length).toBe(1)
    await pass(1)
    expect(api.scoreDays.length).toBe(2)
    expect(api.sessionDays.length).toBe(2)
    await pass(HUD_REFRESH_MS)
    expect(api.scoreDays.length).toBe(3)
  })

  it("shows a session that has just ended at the next reading", async () => {
    await show()
    await answer(0, [session("07:00", 52, "NPTEL")])
    expect(texts(TASKS + " .ab-home-name")).toEqual(["NPTEL"])
    await pass(HUD_REFRESH_MS)
    await answer(1, [session("07:00", 52, "NPTEL"), session("11:00", 30, "STUDY")])
    expect(texts(TASKS + " .ab-home-name")).toEqual(["NPTEL", "STUDY"])
    expect(texts(".ab-home-srow .ab-home-name")).toEqual(["STUDY", "NPTEL"])
  })

  it("asks again when the page comes back to the front, and not while it is hidden", async () => {
    await show()
    await answer(0)
    visibility = "hidden"
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(api.scoreDays.length).toBe(1)
    visibility = "visible"
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(api.scoreDays.length).toBe(2)
  })

  it("asks again when the window gets focus", async () => {
    await show()
    await answer(0)
    await act(async () => {
      window.dispatchEvent(new Event("focus"))
    })
    expect(api.scoreDays.length).toBe(2)
  })

  it("keeps the last good picture when a later reading fails, and still asks again", async () => {
    await show()
    await answer(0)
    await pass(HUD_REFRESH_MS)
    await fail(1)
    expect(texts(TASKS + " .ab-home-name")).toEqual(["STUDY", "NPTEL", "No tag"])
    expect(texts(".ab-home-quiet")).toEqual([])
    await pass(HUD_REFRESH_MS)
    expect(api.scoreDays.length).toBe(3)
  })

  it("recovers from a failed first reading at the next one", async () => {
    await show()
    await fail(0)
    expect(texts(".ab-home-quiet")[0]).toBe("Could not read today. It tries again in a minute.")
    await pass(HUD_REFRESH_MS)
    await answer(1)
    expect(texts(".ab-home-quiet")).toEqual([])
    expect(qa(".ab-home-bar i").length).toBe(3)
  })

  it("lets only the newest reading draw: an older answer that comes late is dropped", async () => {
    await show()
    await pass(HUD_REFRESH_MS)
    // the second reading answers first, with two sessions; the first one comes late with one session.
    await answer(1, [session("07:00", 52, "NPTEL"), session("11:00", 30, "STUDY")])
    await answer(0, [session("07:00", 10, "OLD")])
    expect(texts(TASKS + " .ab-home-name")).toEqual(["NPTEL", "STUDY"])
  })

  it("stops asking when it goes away, and a late answer after that does nothing", async () => {
    await show()
    act(() => root?.unmount())
    await pass(HUD_REFRESH_MS * 3)
    expect(api.scoreDays.length).toBe(1)
    await answer(0)
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      window.dispatchEvent(new Event("focus"))
    })
    expect(api.scoreDays.length).toBe(1)
    root = null
  })
})

describe("OverviewHome: a phone", () => {
  it("has no data-lite attribute on a laptop", async () => {
    await show()
    expect(q("section.ab-home")?.hasAttribute("data-lite")).toBe(false)
    expect(q(".ab-home-out")?.hasAttribute("data-lite")).toBe(false)
  })

  it("marks the panel and the button lite on a phone (level 1 and 2), so the css draws a plain dark box and no blur", async () => {
    for (const level of [1, 2]) {
      lite.level = level
      await show()
      expect(q("section.ab-home")?.getAttribute("data-lite")).toBe("on")
      expect(q(".ab-home-out")?.getAttribute("data-lite")).toBe("on")
      act(() => root?.unmount())
      container?.remove()
    }
  })
})

describe("OverviewHome: the css", () => {
  const css = readFileSync("src/overview.css", "utf8").replace(/\r\n/g, "\n")
  const from = css.indexOf("OVERVIEW.HOME:START")
  const own = css.slice(from, css.indexOf("OVERVIEW.HOME:END"))

  it("starts the rules of the panel and of the screen box with main.ab-stub, so they win over the rule of auth.css that lifts every child", () => {
    expect(own).toContain('main.ab-stub[data-screen="overview"] {')
    expect(own).toContain("main.ab-stub > .ab-home {")
    expect(own).toContain('main.ab-stub > .ab-home[data-lite="on"] {')
  })

  it("keeps the panel clear of the countdown, and puts the band of the day after it instead of over it", () => {
    const rule = /main\.ab-stub\[data-screen="overview"\] \{[^}]*\}/.exec(own)?.[0] ?? ""
    expect(rule).toMatch(/padding: 112px 20px 0;/)
    const band = /main\.ab-stub\[data-screen="overview"\] > \.ab-hud-day \{[^}]*\}/.exec(own)?.[0] ?? ""
    expect(band).toMatch(/position: relative;\n  order: 1;/)
  })

  it("does not draw Sessions today on a phone, and draws it from 900 px wide", () => {
    expect(/\.ab-home-sessions \{\n  display: none;\n\}/.test(own)).toBe(true)
    const wide = own.slice(own.indexOf("@media (min-width: 900px) {"))
    expect(wide).toMatch(/\.ab-home-sessions \{\n    display: flex;/)
  })

  it("makes the panel fill the screen on a laptop: full width, growing into the free height and never shorter than what it holds", () => {
    const wide = own.slice(own.indexOf("@media (min-width: 900px) {"))
    expect(wide).toMatch(/main\.ab-stub > \.ab-home \{\n    width: 100%;\n    flex: 1 0 auto;/)
    expect(wide).toMatch(/\.ab-home-slist \{\n    max-height: [^\n]+\n    overflow-y: auto;/)
  })

  it("blurs the glass on a laptop and takes the blur away on a phone", () => {
    expect(own).toMatch(/main\.ab-stub > \.ab-home \{[^}]*backdrop-filter: blur\(18px\)/)
    expect(own).toMatch(/\.ab-home\[data-lite="on"\] \{[^}]*backdrop-filter: none;/)
  })
})
// AB:OVERVIEW.TESTS:END
