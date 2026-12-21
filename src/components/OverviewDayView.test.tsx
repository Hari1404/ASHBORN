// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { StrictMode, act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DayScore, DaySession } from "@/lib/timerApi"

// The beam, the database calls and the lite level are replaced by stand-ins: this file only tests what the screen gives them, what it shows, when, and what it does to the page around it.
const beam = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }))
vi.mock("@/components/LaserFlow", async () => {
  const { createElement: h } = await import("react")
  return {
    default: (props: Record<string, unknown>) => {
      beam.props.push(props)
      return h("canvas", { id: "beam-stub" })
    },
  }
})
type Reading<T> = { resolve: (value: T) => void; reject: (error: Error) => void }
const api = vi.hoisted(() => ({
  scoreDays: [] as string[],
  sessionDays: [] as string[],
  scores: [] as Reading<DayScore>[],
  sessions: [] as Reading<DaySession[]>[],
}))
vi.mock("@/lib/timerApi", () => ({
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
import OverviewDayView from "./OverviewDayView"
import { CONDITION_WAIT_MS, conditionFromMinutes, dayPaletteOf, OVERVIEW_CONDITIONS, type OverviewCondition } from "@/lib/overviewCondition"
import { buildDayView, dayLegendFor } from "@/lib/overviewDay"

// AB:OVERVIEW.TESTS:START
// Tests of "the whole day" screen of the Overview (src/components/OverviewDayView.tsx, CONNECTIONS.md C63): how it opens and what it does to the page behind it (scroll, inert, focus, the moving background), the settings and the timing of the beam, the day it draws (from the day model, C62), the errors and Try again, closing, the keyboard, and the hover cards of the pills (there are no words under the pills since 7 Dec). The clocks are the test's own (fake timers) and the beam is a stand-in.
const DAY = "2026-10-21"
const KOLKATA = "Asia/Kolkata"
const FADE_MS = 350
const BLACK_MS = 300
const LAND_MS = 1250
const REVEAL_DELAY_MS = 40

let root: Root | null = null
let container: HTMLElement | null = null
let appRoot: HTMLElement | null = null
const onClose = vi.fn()
let canvasContext: object | null = {}
let getContext: { mockRestore: () => void } | null = null

function indiaTime(clock: string, addMinutes = 0): string {
  const [h, m] = clock.split(":").map(Number)
  const total = h * 60 + m - 330 + addMinutes
  // A clock time before 05:30 in India is the evening of the day before in UTC, and one after 29:30 the next day (the database way of writing the time is UTC).
  const day = total < 0 ? "2026-10-20" : total >= 1440 ? "2026-10-22" : DAY
  const inDay = ((total % 1440) + 1440) % 1440
  const pad = (n: number) => String(n).padStart(2, "0")
  return day + "T" + pad(Math.floor(inDay / 60)) + ":" + pad(inDay % 60) + ":00+00:00"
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

// The day of day-view.html.
const HTML_SESSIONS = [session("07:00", 52, "NPTEL"), session("10:25", 40, "STUDY"), session("14:58", 28, "STUDY"), session("19:40", 22, "STUDY")]

function score(over: Partial<DayScore> = {}): DayScore {
  return {
    day: DAY,
    creditedMinutes: 142,
    word: "ABOVE USUAL",
    usualMinutes: 80,
    usualIsStandIn: false,
    sessions: 4,
    shortSessions: 0,
    longestStretchMinutes: 52,
    countedMinutes: 150,
    countedOverElapsed: 0.9,
    unconfirmedMinutes: 0,
    overCapMinutes: 0,
    ...over,
  }
}

async function show(options: { day?: string; zone?: string; strict?: boolean; condition?: OverviewCondition } = {}): Promise<void> {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  const screen = createElement(OverviewDayView, { day: options.day ?? DAY, zone: options.zone ?? KOLKATA, condition: options.condition, onClose })
  await act(async () => {
    root?.render(options.strict ? createElement(StrictMode, null, screen) : screen)
  })
}

async function unmount(): Promise<void> {
  await act(async () => {
    root?.unmount()
  })
  root = null
}

// The reading number index (a second reading is made by Try again, and StrictMode makes two at the start).
async function answer(over: { score?: DayScore; sessions?: DaySession[]; index?: number } = {}): Promise<void> {
  const index = over.index ?? 0
  await act(async () => {
    api.scores[index].resolve(over.score ?? score())
    api.sessions[index].resolve(over.sessions ?? HTML_SESSIONS)
  })
}

async function pass(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms)
  })
}

async function press(key: string, shiftKey = false): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })
  await act(async () => {
    document.dispatchEvent(event)
  })
  return event
}

async function click(el: Element | null): Promise<void> {
  await act(async () => {
    ;(el as HTMLElement | null)?.click()
  })
}

function setReducedMotion(on: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: on && query.includes("reduce"), media: query }),
  })
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector)
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
const texts = (selector: string) => all(selector).map((el) => el.textContent ?? "")
const lastBeam = () => beam.props[beam.props.length - 1]
const html = () => document.documentElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
  delete (window as { matchMedia?: unknown }).matchMedia
  beam.props = []
  floors.floor = null
  floors.hang = false
  forgetConditionFloors()
  api.scoreDays = []
  api.sessionDays = []
  api.scores = []
  api.sessions = []
  lite.level = 0
  onClose.mockClear()
  canvasContext = {}
  getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((type: string) =>
    type === "webgl2" ? canvasContext : null) as unknown as HTMLCanvasElement["getContext"])
  appRoot = document.createElement("div")
  appRoot.id = "root"
  document.body.appendChild(appRoot)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  appRoot?.remove()
  appRoot = null
  getContext?.mockRestore()
  document.body.style.overflow = ""
  html().removeAttribute("data-ab-day-open")
  delete (window as { matchMedia?: unknown }).matchMedia
  vi.useRealTimers()
})

describe("opening the screen and locking the page", () => {
  it("is a dialog named The whole day, drawn straight in the body", async () => {
    await show()
    const dialog = q(".ab-day")
    expect(dialog?.getAttribute("role")).toBe("dialog")
    expect(dialog?.getAttribute("aria-modal")).toBe("true")
    expect(dialog?.getAttribute("aria-label")).toBe("The whole day")
    expect(dialog?.parentElement).toBe(document.body)
  })

  it("stops the page from scrolling and from taking taps while it is open, and gives both back", async () => {
    document.body.style.overflow = "auto"
    await show()
    expect(document.body.style.overflow).toBe("hidden")
    expect(appRoot?.hasAttribute("inert")).toBe(true)
    await unmount()
    expect(document.body.style.overflow).toBe("auto")
    expect(appRoot?.hasAttribute("inert")).toBe(false)
  })

  it("puts the focus on Close, and gives it back to the button that had it", async () => {
    const opener = document.createElement("button")
    appRoot?.appendChild(opener)
    opener.focus()
    await show()
    expect(document.activeElement).toBe(q(".ab-day-close"))
    await unmount()
    expect(document.activeElement).toBe(opener)
  })

  it("does not fail when the button that had the focus is gone, or when there is no element root", async () => {
    const opener = document.createElement("button")
    appRoot?.appendChild(opener)
    opener.focus()
    appRoot?.remove()
    await show()
    opener.remove()
    await unmount()
    expect(document.activeElement).toBe(document.body)
    expect(document.body.style.overflow).toBe("")
  })

  it("lets go of the page in StrictMode too (the effects run twice at the start)", async () => {
    await show({ strict: true })
    expect(document.body.style.overflow).toBe("hidden")
    expect(appRoot?.hasAttribute("inert")).toBe(true)
    await unmount()
    expect(document.body.style.overflow).toBe("")
    expect(appRoot?.hasAttribute("inert")).toBe(false)
    expect(html().hasAttribute("data-ab-day-open")).toBe(false)
  })

  it("hides the moving background of the Overview while it is open, and brings it back at the start of the fade out", async () => {
    await show()
    expect(html().hasAttribute("data-ab-day-open")).toBe(true)
    await click(q(".ab-day-close"))
    expect(html().hasAttribute("data-ab-day-open")).toBe(false)
  })

  it("is written in the page lock as a layout effect, so that it is given back when the screen is removed", () => {
    const source = readFileSync("src/components/OverviewDayView.tsx", "utf8").replace(/\r\n/g, "\n")
    expect(source).toMatch(/useLayoutEffect\(\(\) => \{\s*const before = document\.activeElement/)
  })

  it("uses the attribute and the line that the css knows, and takes the glass look from overview.css", () => {
    const dayCss = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    const overviewCss = readFileSync("src/overview.css", "utf8").replace(/\r\n/g, "\n")
    expect(dayCss).toMatch(/html\[data-ab-day-open\] main\.ab-stub > \.ab-ascii-bg \{\s*display: none;/)
    expect(dayCss).toMatch(/\.ab-day-landing \{[^}]*top: var\(--ab-day-line\);/)
    expect(dayCss).toMatch(/\.ab-day-surface \{[^}]*top: var\(--ab-day-line\);/)
    expect(overviewCss).toMatch(/\.ab-glass-button \{/)
    expect(dayCss).not.toMatch(/\.ab-glass-button \{/)
  })
})

describe("the beam", () => {
  it("falls after the pure black, with the settings of the screen", async () => {
    await show()
    await pass(BLACK_MS - 1)
    expect(beam.props).toHaveLength(0)
    await pass(1)
    expect(beam.props.length).toBeGreaterThan(0)
    expect(lastBeam()).toMatchObject({ beamPosition: 0.5, color: dayPaletteOf("unknown").beam, intensity: 0.7, mouseInteraction: false })
  })

  it("keeps the spread of the library (the owner's choice) and a lower intensity than the library default", async () => {
    const library = readFileSync("src/components/LaserFlow.tsx", "utf8").replace(/\r\n/g, "\n")
    const spread = Number(/^\s*spread = ([\d.]+),$/m.exec(library)?.[1])
    const intensity = Number(/^\s*intensity = ([\d.]+),$/m.exec(library)?.[1])
    expect(spread).toBeGreaterThan(0)
    await show()
    await pass(BLACK_MS)
    expect(lastBeam().spread).toBe(spread)
    expect(lastBeam().intensity as number).toBeLessThan(intensity)
  })

  it("lands on the empty box where the day starts, not on the box that scrolls", async () => {
    await show()
    await pass(BLACK_MS)
    const landing = (lastBeam().surfaceRef as { current: HTMLElement | null }).current
    expect(landing?.classList.contains("ab-day-landing")).toBe(true)
    expect(landing?.children).toHaveLength(0)
    expect(landing?.closest(".ab-day-surface")).toBeNull()
  })

  it("is drawn at pixel ratio 1 on a phone, and stands still at lite level 2", async () => {
    await show()
    await pass(BLACK_MS)
    expect(lastBeam()).toMatchObject({ dpr: undefined, paused: false })
    await unmount()
    container?.remove()
    beam.props = []
    lite.level = 1
    await show()
    await pass(BLACK_MS)
    expect(lastBeam()).toMatchObject({ dpr: 1, paused: false })
    await unmount()
    container?.remove()
    beam.props = []
    lite.level = 2
    await show()
    await pass(BLACK_MS)
    expect(lastBeam()).toMatchObject({ dpr: 1, paused: true })
  })

  it("is replaced by the plain line when the browser gives no WebGL 2, and not when it does", async () => {
    await show()
    expect(q(".ab-day-beam")?.dataset.gl).toBeUndefined()
    await pass(BLACK_MS)
    expect(q(".ab-day-beam")?.dataset.gl).toBe("yes")
    await unmount()
    container?.remove()
    canvasContext = null
    await show()
    await pass(BLACK_MS)
    expect(q(".ab-day-beam")?.dataset.gl).toBe("no")
  })
})

describe("the timing", () => {
  it("fades in a moment after it opens", async () => {
    await show()
    expect(q(".ab-day")?.dataset.on).toBe("false")
    await pass(20)
    expect(q(".ab-day")?.dataset.on).toBe("true")
  })

  it("says the light has landed after 1.25 seconds, and not before", async () => {
    await show()
    expect(q(".ab-day")?.dataset.lit).toBe("false")
    await pass(LAND_MS - 1)
    expect(q(".ab-day")?.dataset.lit).toBe("false")
    await pass(1)
    expect(q(".ab-day")?.dataset.lit).toBe("true")
  })

  it("says Reading the day… while the day is read", async () => {
    await show()
    expect(q(".ab-day-quiet")?.textContent).toBe("Reading the day…")
    expect(q(".ab-day-quiet")?.getAttribute("role")).toBe("status")
    expect(q(".ab-day-title")).toBeNull()
  })

  it("brings the day in a moment after the light has landed, when the day was read first", async () => {
    await show()
    await answer()
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("false")
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS - 1)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("false")
    await pass(1)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  it("brings the day in a moment after it is read, when the light landed first", async () => {
    await show()
    await pass(LAND_MS + 500)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("false")
    await answer()
    await pass(REVEAL_DELAY_MS - 1)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("false")
    await pass(1)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  it("shows everything at once with reduced motion", async () => {
    setReducedMotion(true)
    await show()
    expect(q(".ab-day")?.dataset.on).toBe("true")
    expect(q(".ab-day")?.dataset.lit).toBe("true")
    expect(beam.props.length).toBeGreaterThan(0)
    await answer()
    await pass(0)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  it("closes at once with reduced motion", async () => {
    setReducedMotion(true)
    await show()
    await click(q(".ab-day-close"))
    await pass(0)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe("the day", () => {
  it("asks for the score and the sessions of the day it was given, once each", async () => {
    await show({ day: "2026-10-20" })
    expect(api.scoreDays).toEqual(["2026-10-20"])
    expect(api.sessionDays).toEqual(["2026-10-20"])
  })

  it("draws the weekday, the sentence of the day score, one pill per session and the tag bar", async () => {
    await show()
    await answer()
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    expect(q(".ab-day-sentence")?.textContent).toBe("Four sessions. The longest stretch ran 52, and none lasted under ten.")
    expect(all(".ab-day-bar")).toHaveLength(4)
    expect(all(".ab-day-blab")).toHaveLength(0)
    expect(texts(".ab-day-tl span")).toEqual(["STUDY 90", "NPTEL 52"])
    expect(all(".ab-day-tags i")).toHaveLength(2)
  })

  it("takes the places, widths and qualities of the pills and the hour marks from the day model", async () => {
    await show()
    await answer()
    const expected = buildDayView({ day: DAY, sessions: HTML_SESSIONS, score: score(), deviceZone: KOLKATA })
    const bars = all(".ab-day-bar")
    expect(bars.map((bar) => bar.style.left)).toEqual(expected.bars.map((bar) => bar.leftPercent + "%"))
    expect(bars.map((bar) => bar.style.width)).toEqual(expected.bars.map((bar) => bar.widthPercent + "%"))
    expect(bars.map((bar) => bar.dataset.quality)).toEqual(expected.bars.map((bar) => bar.quality))
    expect(texts(".ab-day-ticks span")).toEqual(expected.axis.ticks.map((tick) => tick.label))
  })

  it("draws the four colours, and no Woke mark (the app has no wake time)", async () => {
    await show()
    await answer()
    expect(texts(".ab-day-legend span")).toEqual(dayLegendFor(dayPaletteOf("unknown").qualities).map((item) => item.label))
    expect(all(".ab-day-swatch")).toHaveLength(4)
    expect(q(".ab-day-woke")).toBeNull()
  })

  it("says the sentence of the score it was given, so it agrees with the panel of the Overview", async () => {
    await show()
    await answer({ score: score({ sessions: 4, shortSessions: 1, longestStretchMinutes: 58 }) })
    expect(q(".ab-day-sentence")?.textContent).toBe("Four sessions. The longest stretch ran 58, and 1 lasted under ten.")
  })

  it("draws the weekday and the sentence, and no timeline, for a day without a session", async () => {
    await show()
    await answer({ score: score({ sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(q(".ab-day-sentence")?.textContent).toBe("No session this day.")
    expect(q(".ab-day-track")).toBeNull()
    expect(q(".ab-day-legend")).toBeNull()
  })

  it("ignores a reading that comes after the screen is gone, and the first reading of StrictMode", async () => {
    await show({ strict: true })
    expect(api.scores).toHaveLength(2)
    await answer({ index: 1 })
    await answer({ index: 0, score: score({ sessions: 1, longestStretchMinutes: 9 }), sessions: [session("09:00", 9, null)] })
    expect(q(".ab-day-sentence")?.textContent).toBe("Four sessions. The longest stretch ran 52, and none lasted under ten.")
    expect(all(".ab-day-bar")).toHaveLength(4)
  })

  it("does nothing when the day is read after the screen is gone", async () => {
    await show()
    await unmount()
    const noise = vi.spyOn(console, "error").mockImplementation(() => undefined)
    await answer()
    expect(noise).not.toHaveBeenCalled()
    noise.mockRestore()
  })
})

describe("the time axis: zoomed by default, Full day for the whole of it (Day screen idea 2)", () => {
  // Two early sessions (05:40 and 06:20; the helper session() cannot make a time before 05:30 in India), so the full axis (03 to 24) is mostly empty and the zoomed one is 03 to 09.
  const EARLY = [session("05:40", 22, "STUDY"), session("06:20", 27, "STUDY")]
  const earlyScore = () => score({ creditedMinutes: 49, sessions: 2, shortSessions: 0, longestStretchMinutes: 27 })
  const earlyView = (axisMode: "zoom" | "full") => buildDayView({ day: DAY, sessions: EARLY, score: earlyScore(), deviceZone: KOLKATA, axisMode })
  const toggle = () => q(".ab-day-full")
  const wholeDay = (view: { bars: { leftPercent: number; widthPercent: number }[] }) => ({
    lefts: view.bars.map((bar) => bar.leftPercent + "%"),
    widths: view.bars.map((bar) => bar.widthPercent + "%"),
  })
  const drawnBars = () => ({ lefts: all(".ab-day-bar").map((bar) => bar.style.left), widths: all(".ab-day-bar").map((bar) => bar.style.width) })

  it("draws the zoomed axis first: the hour marks and the pills are those of the zoomed day", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    expect(texts(".ab-day-ticks span")).toEqual(["03", "06", "09"])
    expect(drawnBars()).toEqual(wholeDay(earlyView("zoom")))
    expect(drawnBars()).not.toEqual(wholeDay(earlyView("full")))
  })

  it("has a Full day button, not pressed, under the hour marks", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    expect(toggle()?.textContent).toBe("Full day")
    expect(toggle()?.getAttribute("type")).toBe("button")
    expect(toggle()?.getAttribute("aria-pressed")).toBe("false")
    const ticks = q(".ab-day-ticks") as HTMLElement
    const detail = q(".ab-day-detail") as HTMLElement
    const row = q(".ab-day-axisrow") as HTMLElement
    // The line with the times of a tapped pill (idea 5) sits between the hour marks and the Full day button.
    expect(ticks.nextElementSibling).toBe(detail)
    expect(detail.nextElementSibling).toBe(row)
    expect(row.nextElementSibling).toBe(q(".ab-day-tags"))
  })

  it("shows the whole day (03 to 24) with Full day, and the zoom again with a second press", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    await click(toggle())
    expect(toggle()?.getAttribute("aria-pressed")).toBe("true")
    expect(texts(".ab-day-ticks span")).toEqual(["03", "06", "09", "12", "15", "18", "21", "24"])
    expect(drawnBars()).toEqual(wholeDay(earlyView("full")))
    await click(toggle())
    expect(toggle()?.getAttribute("aria-pressed")).toBe("false")
    expect(texts(".ab-day-ticks span")).toEqual(["03", "06", "09"])
    expect(drawnBars()).toEqual(wholeDay(earlyView("zoom")))
  })

  it("does not read the database again and does not play the opening again when the axis is switched", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    const readings = api.scores.length
    const beamDraws = beam.props.length
    const barsBefore = all(".ab-day-bar")
    const sheet = q(".ab-day-sheet")
    expect(sheet?.getAttribute("data-reveal")).toBe("true")
    await click(toggle())
    expect(api.scores.length).toBe(readings)
    expect(api.sessions.length).toBe(readings)
    expect(sheet?.getAttribute("data-reveal")).toBe("true")
    expect(all(".ab-day-bar")).toEqual(barsBefore)
    expect(q(".ab-day-sheet")).toBe(sheet)
    expect(beam.props.length).toBeGreaterThanOrEqual(beamDraws)
    expect(q(".ab-day")?.getAttribute("data-lit")).toBe("true")
  })

  it("fits the words of the breaks again for the axis that is shown", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    const track = q(".ab-day-track") as HTMLElement
    const seen: string[] = []
    const original = track.querySelectorAll.bind(track)
    // Count how often the words of the breaks are walked: a switch of the axis must walk them again.
    track.querySelectorAll = ((selector: string) => {
      if (selector === ".ab-day-gaplab") seen.push("walked")
      return original(selector)
    }) as typeof track.querySelectorAll
    await click(toggle())
    expect(seen.length).toBeGreaterThan(0)
  })

  it("has no Full day button when the day already fills the axis (the day of day-view.html)", async () => {
    await show()
    await answer()
    expect(texts(".ab-day-ticks span")).toEqual(["06", "09", "12", "15", "18", "21", "24"])
    expect(toggle()).toBeNull()
    expect(q(".ab-day-axisrow")).toBeNull()
  })

  it("has no Full day button for a day without a session", async () => {
    await show()
    await answer({ score: score({ creditedMinutes: 0, sessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(q(".ab-day-sentence")?.textContent).toBe("No session this day.")
    expect(toggle()).toBeNull()
  })

  it("keeps the choice when another day of the week is chosen, and shows no button for a day that cannot be zoomed", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    await click(toggle())
    expect(toggle()?.getAttribute("aria-pressed")).toBe("true")
    const tuesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Tuesday") as HTMLElement
    await click(tuesday)
    await answer({ index: api.scores.length - 1, score: earlyScore(), sessions: EARLY })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
    expect(toggle()?.getAttribute("aria-pressed")).toBe("true")
    expect(texts(".ab-day-ticks span")).toEqual(["03", "06", "09", "12", "15", "18", "21", "24"])
    await click(toggle())
    expect(texts(".ab-day-ticks span")).toEqual(["03", "06", "09"])
    const monday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Monday") as HTMLElement
    await click(monday)
    await answer({ index: api.scores.length - 1, score: score({ creditedMinutes: 142 }), sessions: HTML_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Monday")
    expect(toggle()).toBeNull()
  })

  it("lets the keyboard reach the Full day button inside the screen (Tab stays inside)", async () => {
    await show()
    await answer({ score: earlyScore(), sessions: EARLY })
    const button = toggle() as HTMLElement
    button.focus()
    expect(document.activeElement).toBe(button)
    const event = await press("Tab")
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(q(".ab-day-close"))
    const back = await press("Tab", true)
    expect(back.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(button)
  })

  it("is written in the css: a small pill, in the bright colour when pressed, and no motion with reduced motion", () => {
    const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    expect(css).toMatch(/\.ab-day-axisrow \{[^}]*justify-content: flex-end;/)
    // The Key button (19ad) has its own class (so a test or a style that means Full day never gets it by mistake) and shares the look of Full day in the same selector lists: a disclosure (aria-expanded) that is open looks like a pressed Full day.
    expect(css).toMatch(/\.ab-day-full,\s*\.ab-day-keybtn \{[^}]*min-height: 32px;/)
    expect(css).toMatch(/\.ab-day-full\[aria-pressed="true"\],\s*\.ab-day-keybtn\[aria-expanded="true"\] \{[^}]*color: var\(--ab-day-accent\);/)
    expect(css).toMatch(/\.ab-day-full:focus-visible,\s*\.ab-day-keybtn:focus-visible \{[^}]*outline: 2px solid var\(--ab-day-accent\);/)
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    expect(reduced).toContain(".ab-day-full")
    expect(reduced).toContain(".ab-day-keybtn")
  })
})

describe("the note under the sentence: the distance to the next level (Day screen idea 3)", () => {
  const note = () => q(".ab-day-note")

  it("says how far a Rose day is from Corona, as a second line right under the sentence", async () => {
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 50 }) })
    expect(note()?.textContent).toBe("About 70 minutes to Corona.")
    expect(note()?.tagName).toBe("P")
    expect(q(".ab-day-sentence")?.nextElementSibling).toBe(note())
    // The sentence stays as it was: the note never replaces it.
    expect(q(".ab-day-sentence")?.textContent).toBe("Four sessions. The longest stretch ran 52, and none lasted under ten.")
  })

  it("says how far a Corona day is from Lagoon", async () => {
    await show({ condition: "okay" })
    await answer({ score: score({ creditedMinutes: 142 }) })
    expect(note()?.textContent).toBe("About 100 minutes to Lagoon.")
  })

  it("has no line about the next level on Lagoon, on Atmosphere, for a day with no time, and when the minutes already reach the next level (the next kind of line, Day screen idea 7, then has the word, and a day with no session has none)", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300 }) })
    expect(note()?.textContent).toBe("A 4 h 14 min gap between the third and fourth.")
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    api.scores = []
    api.sessions = []
    await show()
    await answer()
    expect(note()?.textContent).toBe("A 4 h 14 min gap between the third and fourth.")
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    api.scores = []
    api.sessions = []
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 0, sessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(q(".ab-day-sentence")?.textContent).toBe("No session this day.")
    expect(note()).toBeNull()
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    api.scores = []
    api.sessions = []
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 142 }) })
    expect(note()?.textContent).toBe("A 4 h 14 min gap between the third and fourth.")
  })

  it("follows the day that is shown: \"short of\" for a day that is over, and back to \"to\" for today", async () => {
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 50 }) })
    expect(note()?.textContent).toBe("About 70 minutes to Corona.")
    const tuesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Tuesday") as HTMLElement
    await click(tuesday)
    await answer({ index: api.scores.length - 1, score: score({ day: "2026-10-20", creditedMinutes: 75 }), sessions: HTML_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
    expect(note()?.textContent).toBe("About 45 minutes short of Corona.")
    const monday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Monday") as HTMLElement
    await click(monday)
    await answer({ index: api.scores.length - 1, score: score({ day: "2026-10-19", creditedMinutes: 200 }), sessions: HTML_SESSIONS })
    expect(note()?.textContent).toBe("About 40 minutes short of Lagoon.")
    const wednesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Wednesday, today") as HTMLElement
    await click(wednesday)
    await answer({ index: api.scores.length - 1, score: score({ creditedMinutes: 50 }), sessions: HTML_SESSIONS })
    expect(note()?.textContent).toBe("About 70 minutes to Corona.")
  })

  it("is part of the day that is shown, so it is dimmed with it while another day is read", async () => {
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 50 }) })
    expect(note()?.closest(".ab-day-body")).not.toBeNull()
    expect(note()?.classList.contains("ab-day-r")).toBe(true)
    const tuesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Tuesday") as HTMLElement
    await click(tuesday)
    expect(q(".ab-day-body")?.getAttribute("data-busy")).toBe("true")
    expect(note()?.textContent).toBe("About 70 minutes to Corona.")
  })

  it("is written in the css as a smaller and dimmer line than the sentence", () => {
    const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    expect(css).toMatch(/\.ab-day-note \{[^}]*margin: 8px 0 0;/)
    expect(css).toMatch(/\.ab-day-note \{[^}]*font-size: clamp\(14px, 2\.1vw, 16px\);/)
    expect(css).toMatch(/\.ab-day-note \{[^}]*color: rgba\(236, 230, 223, 0\.55\);/)
  })
})

describe("more lines for the note: time of day, rhythm and tag mix (Day screen idea 7)", () => {
  const note = () => q(".ab-day-note")
  const early = [session("04:35", 22, "STUDY"), session("05:10", 27, "STUDY")]
  const mixed = [session("08:00", 30, "STUDY"), session("08:50", 30, "NPTEL"), session("09:40", 30, "STUDY")]
  const tight = [session("08:00", 30, "STUDY"), session("08:35", 30, "NPTEL"), session("09:10", 30, "STUDY")]

  it("shows the time of day as the one line under the sentence, on a day that has no line about the next level", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 2, longestStretchMinutes: 27 }), sessions: early })
    expect(note()?.textContent).toBe("Both started before 06:00.")
    expect(note()?.tagName).toBe("P")
    expect(q(".ab-day-sentence")?.nextElementSibling).toBe(note())
    expect(note()?.classList.contains("ab-day-r")).toBe(true)
    expect(all(".ab-day-note")).toHaveLength(1)
    // The sentence stays as it was: the note never replaces it.
    expect(q(".ab-day-sentence")?.textContent).toBe("Two sessions. The longest stretch ran 27, and none lasted under ten.")
  })

  it("shows the longest break and where it was", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300 }) })
    expect(note()?.textContent).toBe("A 4 h 14 min gap between the third and fourth.")
  })

  it("shows that no break was longer than 10 minutes", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 3 }), sessions: tight })
    expect(note()?.textContent).toBe("No break longer than 10 minutes.")
  })

  it("shows the share of each tag when the time and the breaks have nothing to say", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 3 }), sessions: mixed })
    expect(note()?.textContent).toBe("STUDY 67%, NPTEL 33%.")
  })

  it("shows that all of it was one tag", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 2 }), sessions: [session("08:00", 30, "STUDY"), session("08:50", 30, "STUDY")] })
    expect(note()?.textContent).toBe("All of it was STUDY.")
  })

  it("keeps the distance to the next level first: a Rose or Corona day still shows it, whatever the sessions say", async () => {
    await show({ condition: "notEnough" })
    await answer({ score: score({ creditedMinutes: 50, sessions: 2 }), sessions: early })
    expect(note()?.textContent).toBe("About 70 minutes to Corona.")
    expect(all(".ab-day-note")).toHaveLength(1)
  })

  it("has no line when nothing is worth saying: one session, or no session", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 1 }), sessions: [session("10:00", 60, "STUDY")] })
    expect(note()).toBeNull()
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    api.scores = []
    api.sessions = []
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 0, sessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(q(".ab-day-sentence")?.textContent).toBe("No session this day.")
    expect(note()).toBeNull()
  })

  it("reads the starts on the clock of the zone given to the screen", async () => {
    // 04:35 and 05:10 in India are 08:05 and 08:40 in Tokyo: not early there, so the tag mix has the word.
    await show({ condition: "good", zone: "Asia/Tokyo" })
    await answer({ score: score({ creditedMinutes: 300, sessions: 2 }), sessions: early.map((item) => ({ ...item, tz: null })) })
    expect(note()?.textContent).toBe("All of it was STUDY.")
  })

  it("follows the day that is shown, and the line is the one of that day", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300 }) })
    expect(note()?.textContent).toBe("A 4 h 14 min gap between the third and fourth.")
    const tuesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Tuesday") as HTMLElement
    await click(tuesday)
    await answer({ index: api.scores.length - 1, score: score({ day: "2026-10-20", creditedMinutes: 300, sessions: 2 }), sessions: early })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
    expect(note()?.textContent).toBe("Both started before 06:00.")
    const monday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Monday") as HTMLElement
    await click(monday)
    await answer({ index: api.scores.length - 1, score: score({ day: "2026-10-19", creditedMinutes: 300, sessions: 3 }), sessions: mixed })
    expect(note()?.textContent).toBe("STUDY 67%, NPTEL 33%.")
  })

  it("does not change while the day is shown (Full day, a tap on a pill)", async () => {
    await show({ condition: "good" })
    await answer({ score: score({ creditedMinutes: 300 }) })
    const before = note()?.textContent
    await click(q(".ab-day-full"))
    expect(note()?.textContent).toBe(before)
    await click(all(".ab-day-bar")[0])
    expect(note()?.textContent).toBe(before)
  })
})

describe("when the day cannot be read", () => {
  it("says so, with Try again, when the score cannot be read", async () => {
    await show()
    await act(async () => {
      api.scores[0].reject(new Error("NO_CONNECTION"))
      api.sessions[0].resolve(HTML_SESSIONS)
    })
    expect(q(".ab-day-quiet")?.textContent).toBe("Could not read this day.")
    expect(q(".ab-day-quiet")?.getAttribute("role")).toBe("alert")
    expect(q(".ab-day-retry")?.textContent).toBe("Try again")
    expect(q(".ab-day-title")).toBeNull()
  })

  it("says so when the sessions cannot be read", async () => {
    await show()
    await act(async () => {
      api.scores[0].resolve(score())
      api.sessions[0].reject(new Error("BAD_REPLY"))
    })
    expect(q(".ab-day-quiet")?.textContent).toBe("Could not read this day.")
    expect(q(".ab-day-title")).toBeNull()
  })

  it("says so when the day cannot be laid out (a time zone the browser does not know)", async () => {
    await show({ zone: "Not/AZone" })
    await answer({ sessions: [session("09:00", 30, "STUDY", { tz: null })] })
    expect(q(".ab-day-quiet")?.textContent).toBe("Could not read this day.")
    expect(q(".ab-day-retry")).not.toBeNull()
  })

  it("reads again at Try again, and shows the day when the second reading is good", async () => {
    await show()
    await act(async () => {
      api.scores[0].reject(new Error("NO_CONNECTION"))
      api.sessions[0].resolve(HTML_SESSIONS)
    })
    await click(q(".ab-day-retry"))
    expect(api.scores).toHaveLength(2)
    expect(api.sessions).toHaveLength(2)
    expect(api.scoreDays).toEqual([DAY, DAY])
    expect(q(".ab-day-quiet")?.textContent).toBe("Reading the day…")
    expect(q(".ab-day-retry")).toBeNull()
    await answer({ index: 1 })
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    expect(q(".ab-day-quiet")).toBeNull()
  })
})

describe("closing", () => {
  it("fades out first, and tells the button to take the screen away after 350 milliseconds", async () => {
    await show()
    await pass(LAND_MS)
    expect(q(".ab-day")?.dataset.on).toBe("true")
    await click(q(".ab-day-close"))
    expect(q(".ab-day")?.dataset.on).toBe("false")
    await pass(FADE_MS - 1)
    expect(onClose).not.toHaveBeenCalled()
    await pass(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("does the same at Escape, and keeps the key for itself", async () => {
    await show()
    const event = await press("Escape")
    expect(event.defaultPrevented).toBe(true)
    expect(q(".ab-day")?.dataset.on).toBe("false")
    await pass(FADE_MS)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("does nothing at other keys", async () => {
    await show()
    const event = await press("a")
    await pass(1000)
    expect(event.defaultPrevented).toBe(false)
    expect(onClose).not.toHaveBeenCalled()
  })

  it("tells only once, whatever the number of taps and keys", async () => {
    await show()
    await click(q(".ab-day-close"))
    await press("Escape")
    await click(q(".ab-day-close"))
    await pass(2000)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("tells nothing when the screen is taken away during the fade", async () => {
    await show()
    await click(q(".ab-day-close"))
    await unmount()
    await pass(2000)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe("the keyboard", () => {
  it("goes round Close, the days and the pills: from the last button to Close, and back from Close to the last button", async () => {
    await show()
    await answer()
    const close = q(".ab-day-close")
    // The pills are buttons now (idea 5), so the last button of the day of day-view.html is its last pill.
    const last = all(".ab-day button").at(-1) as HTMLElement
    expect(last.classList.contains("ab-day-bar")).toBe(true)
    last.focus()
    expect((await press("Tab")).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(close)
    expect((await press("Tab", true)).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
  })

  it("leaves Tab to the browser between Close and the days, and between two days", async () => {
    await show()
    await answer()
    const chips = all(".ab-day-chip")
    q(".ab-day-close")?.focus()
    expect((await press("Tab")).defaultPrevented).toBe(false)
    chips[0].focus()
    expect((await press("Tab")).defaultPrevented).toBe(false)
    chips[1].focus()
    expect((await press("Tab", true)).defaultPrevented).toBe(false)
  })

  describe("with Close and Try again", () => {
    beforeEach(async () => {
      await show()
      await act(async () => {
        api.scores[0].reject(new Error("NO_CONNECTION"))
        api.sessions[0].resolve(HTML_SESSIONS)
      })
    })

    it("goes round from the last button to the first, and back from the first to the last", async () => {
      const close = q(".ab-day-close")
      const retry = q(".ab-day-retry")
      retry?.focus()
      expect((await press("Tab")).defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(close)
      expect((await press("Tab", true)).defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(retry)
    })

    it("leaves Tab to the browser in the middle", async () => {
      q(".ab-day-close")?.focus()
      expect((await press("Tab")).defaultPrevented).toBe(false)
      q(".ab-day-retry")?.focus()
      expect((await press("Tab", true)).defaultPrevented).toBe(false)
    })

    it("brings the focus in when it is outside the screen", async () => {
      ;(document.activeElement as HTMLElement | null)?.blur()
      expect(document.activeElement).toBe(document.body)
      expect((await press("Tab")).defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(q(".ab-day-close"))
      ;(document.activeElement as HTMLElement | null)?.blur()
      expect((await press("Tab", true)).defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(q(".ab-day-retry"))
    })
  })
})

// How the browser writes a colour back (a hex colour comes back as rgb(...)), so that a written colour and a drawn one can be compared.
function drawn(color: string): string {
  const probe = document.createElement("i")
  probe.style.background = color
  return probe.style.background
}

describe("the colours of the condition", () => {
  it.each([...OVERVIEW_CONDITIONS])("gives the beam the laser colour of the condition %s", async (condition) => {
    await show({ condition })
    await pass(BLACK_MS)
    expect(lastBeam().color).toBe(dayPaletteOf(condition).beam)
  })

  it.each([...OVERVIEW_CONDITIONS])("draws the pills and the legend in the four colours of the condition %s", async (condition) => {
    await show({ condition })
    await answer()
    const colors = dayPaletteOf(condition).qualities
    const bars = all(".ab-day-bar")
    expect(bars.length).toBeGreaterThan(0)
    for (const bar of bars) expect(bar.style.background).toBe(drawn(colors[bar.dataset.quality as keyof typeof colors]))
    expect(all(".ab-day-swatch").map((swatch) => swatch.style.background)).toEqual([colors.meh, colors.solid, colors.deep, colors.flow].map(drawn))
  })

  it("sets the beam colour and the bright colour of the condition on the screen, for the css to use", async () => {
    await show({ condition: "notEnough" })
    const root = q(".ab-day")
    expect(root?.style.getPropertyValue("--ab-day-beam")).toBe(dayPaletteOf("notEnough").beam)
    expect(root?.style.getPropertyValue("--ab-day-accent")).toBe(dayPaletteOf("notEnough").accent)
    expect(root?.getAttribute("data-condition")).toBe("notEnough")
  })

  it("uses the colours of the condition unknown when it is given no condition", async () => {
    await show()
    await pass(BLACK_MS)
    expect(lastBeam().color).toBe(dayPaletteOf("unknown").beam)
    expect(q(".ab-day")?.getAttribute("data-condition")).toBe("unknown")
  })

  it("writes the weekday in the bright colour, and the fallback beam and the first part of the tag bar in the colours of the condition, in the css", () => {
    const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    expect(css).toMatch(/\.ab-day-title \{[^}]*color: var\(--ab-day-accent\);/)
    expect(css).toMatch(/\.ab-day-fallback::before \{[^}]*var\(--ab-day-beam\)/)
    expect(css).toMatch(/\.ab-day-fallback::after \{[^}]*var\(--ab-day-beam\)/)
    expect(css).toMatch(/\.ab-day-tags i:first-child \{[^}]*background: var\(--ab-day-accent\);/)
    expect(css).not.toMatch(/#ff6a3c|rgba\(255, 106, 60|rgba\(255, 150, 100/)
  })

  it("draws the focus ring of Close and Try again in the bright colour, and leaves the gold ring of the shared glass button to the Overview", () => {
    const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    const overviewCss = readFileSync("src/overview.css", "utf8").replace(/\r\n/g, "\n")
    expect(css).toMatch(/\.ab-glass-button\.ab-day-close:focus-visible,\s*\.ab-glass-button\.ab-day-retry:focus-visible \{[^}]*outline-color: var\(--ab-day-accent\);/)
    expect(overviewCss).toMatch(/\.ab-glass-button:focus-visible \{[^}]*outline: 2px solid #e8b062;/)
  })

  it("still says the weekday as a word, for the css to colour", async () => {
    await show({ condition: "good" })
    await answer()
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
  })
})
describe("the week: the days of this week up to today", () => {
  const MON = "2026-10-19"
  const TUE = "2026-10-20"
  const THU = "2026-10-22"
  const SUN = "2026-10-25"
  const chips = () => all(".ab-day-chip")
  const chip = (name: string) => chips().find((c) => c.getAttribute("aria-label")?.startsWith(name)) as HTMLElement
  const pressed = () => chips().map((c) => c.getAttribute("aria-pressed"))
  const TUE_SESSIONS = [session("09:00", 30, "MATHS"), session("13:00", 45, "MATHS")]
  const tueScore = (minutes = 75) => score({ day: TUE, creditedMinutes: minutes, sessions: 2, shortSessions: 0, longestStretchMinutes: 45 })

  it("shows one button for each day from Monday to today, with today marked and chosen", async () => {
    await show()
    expect(texts(".ab-day-chip")).toEqual(["Mon", "Tue", "Wed"])
    expect(chips().map((c) => c.getAttribute("aria-label"))).toEqual(["Monday", "Tuesday", "Wednesday, today"])
    expect(pressed()).toEqual(["false", "false", "true"])
    expect(chips().map((c) => c.dataset.today)).toEqual([undefined, undefined, "true"])
    expect(q(".ab-day-week")?.getAttribute("role")).toBe("group")
    expect(q(".ab-day-week")?.getAttribute("aria-label")).toBe("This week")
    expect(all(".ab-day-chip").every((c) => c.getAttribute("type") === "button")).toBe(true)
  })

  it("shows four days on a Thursday, Monday alone on a Monday and the whole week on a Sunday", async () => {
    await show({ day: THU })
    expect(texts(".ab-day-chip")).toEqual(["Mon", "Tue", "Wed", "Thu"])
    expect(pressed()).toEqual(["false", "false", "false", "true"])
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    await show({ day: MON })
    expect(texts(".ab-day-chip")).toEqual(["Mon"])
    await unmount()
    document.body.replaceChildren(appRoot as HTMLElement)
    await show({ day: SUN })
    expect(texts(".ab-day-chip")).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
  })

  it("draws no row when the day text is not a day (the reading then says so)", async () => {
    await show({ day: "not-a-day" })
    expect(all(".ab-day-chip")).toHaveLength(0)
    await act(async () => {
      api.scores[0].resolve(score())
      api.sessions[0].resolve(HTML_SESSIONS)
    })
    expect(q("[role=alert]")?.textContent).toBe("Could not read this day.")
  })

  it("is there while the first day is read, and when the first day cannot be read", async () => {
    await show()
    expect(chips()).toHaveLength(3)
    expect(q("[role=status]")?.textContent).toBe("Reading the day…")
    await act(async () => {
      api.scores[0].reject(new Error("NO_CONNECTION"))
      api.sessions[0].resolve(HTML_SESSIONS)
    })
    expect(q("[role=alert]")?.textContent).toBe("Could not read this day.")
    expect(chips()).toHaveLength(3)
  })

  it("comes in with the light and not with the day", async () => {
    await show()
    expect(q(".ab-day")?.dataset.lit).toBe("false")
    await pass(LAND_MS)
    expect(q(".ab-day")?.dataset.lit).toBe("true")
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("false")
  })

  it("is there from the first picture with reduced motion", async () => {
    setReducedMotion(true)
    await show()
    expect(q(".ab-day")?.dataset.lit).toBe("true")
    expect(chips()).toHaveLength(3)
  })

  it("reads only the day that is chosen, with the same two readings as for today, and shows its weekday, sentence, pills and tag bar", async () => {
    await show()
    await answer()
    await click(chip("Tuesday"))
    expect(api.scoreDays).toEqual([DAY, TUE])
    expect(api.sessionDays).toEqual([DAY, TUE])
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
    expect(q(".ab-day-sentence")?.textContent).toBe("Two sessions. The longest stretch ran 45, and none lasted under ten.")
    expect(all(".ab-day-bar")).toHaveLength(2)
    expect(all(".ab-day-blab")).toHaveLength(0)
    expect(texts(".ab-day-tl span")).toEqual(["MATHS 75"])
    expect(pressed()).toEqual(["false", "true", "false"])
  })

  it("asks for the days of the week by their texts (Monday of this week is the first)", async () => {
    await show()
    await answer()
    await click(chip("Monday"))
    await click(chip("Tuesday"))
    expect(api.scoreDays).toEqual([DAY, MON, TUE])
    expect(api.sessionDays).toEqual([DAY, MON, TUE])
  })

  it("does nothing when the chosen day is chosen again", async () => {
    await show()
    await answer()
    await click(chip("Wednesday"))
    expect(api.scoreDays).toEqual([DAY])
    expect(pressed()).toEqual(["false", "false", "true"])
  })

  it("keeps the day that is shown, dimmer, while the chosen day is read, with the new button already chosen", async () => {
    await show()
    await answer()
    expect(q(".ab-day-body")?.dataset.busy).toBe("false")
    await click(chip("Tuesday"))
    expect(q(".ab-day-body")?.dataset.busy).toBe("true")
    expect(q(".ab-day-body")?.getAttribute("aria-busy")).toBe("true")
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    expect(pressed()).toEqual(["false", "true", "false"])
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-body")?.dataset.busy).toBe("false")
    expect(q(".ab-day-body")?.getAttribute("aria-busy")).toBe("false")
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
  })

  it("does not play the opening again: the beam, the sheet and the pieces of the day are the same elements and the reveal stays on", async () => {
    await show()
    await pass(BLACK_MS)
    await answer()
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    const before = [q("#beam-stub"), q(".ab-day"), q(".ab-day-sheet"), q(".ab-day-week"), q(".ab-day-body"), q(".ab-day-title"), q(".ab-day-sentence"), q(".ab-day-track")]
    expect(before.every((el) => el !== null)).toBe(true)
    await click(chip("Tuesday"))
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    const after = [q("#beam-stub"), q(".ab-day"), q(".ab-day-sheet"), q(".ab-day-week"), q(".ab-day-body"), q(".ab-day-title"), q(".ab-day-sentence"), q(".ab-day-track")]
    after.forEach((el, i) => expect(el).toBe(before[i]))
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    expect(q(".ab-day")?.dataset.lit).toBe("true")
    expect(q(".ab-day")?.dataset.on).toBe("true")
  })

  it("never turns the reveal off while another day is read or when it cannot be read", async () => {
    await show()
    await answer()
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    await click(chip("Tuesday"))
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    await act(async () => {
      api.scores[1].reject(new Error("NO_CONNECTION"))
      api.sessions[1].resolve([])
    })
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  describe("the colours of the chosen day", () => {
    it("stay while the day is read and go to the colours of the condition of its own minutes when it arrives", async () => {
      await show({ condition: "good" })
      await pass(BLACK_MS)
      await answer()
      expect(lastBeam().color).toBe(dayPaletteOf("good").beam)
      await click(chip("Tuesday"))
      expect(lastBeam().color).toBe(dayPaletteOf("good").beam)
      expect(q(".ab-day")?.getAttribute("data-condition")).toBe("good")
      await answer({ index: 1, score: tueScore(30), sessions: TUE_SESSIONS })
      const rose = dayPaletteOf("notEnough")
      expect(lastBeam().color).toBe(rose.beam)
      const root = q(".ab-day")
      expect(root?.style.getPropertyValue("--ab-day-beam")).toBe(rose.beam)
      expect(root?.style.getPropertyValue("--ab-day-accent")).toBe(rose.accent)
      expect(root?.getAttribute("data-condition")).toBe("notEnough")
    })

    it.each([
      [0, "unknown"],
      [60, "notEnough"],
      [150, "okay"],
      [300, "good"],
    ] as const)("of a day with %i credited minutes are those of the condition %s, in the beam, the pills and the legend", async (minutes, expected) => {
      expect(conditionFromMinutes(minutes)).toBe(expected)
      await show({ condition: "okay" })
      await pass(BLACK_MS)
      await answer()
      await click(chip("Tuesday"))
      await answer({ index: 1, score: tueScore(minutes), sessions: TUE_SESSIONS })
      const colors = dayPaletteOf(expected).qualities
      expect(lastBeam().color).toBe(dayPaletteOf(expected).beam)
      const bars = all(".ab-day-bar")
      expect(bars).toHaveLength(2)
      for (const bar of bars) expect(bar.style.background).toBe(drawn(colors[bar.dataset.quality as keyof typeof colors]))
      expect(all(".ab-day-swatch").map((swatch) => swatch.style.background)).toEqual([colors.meh, colors.solid, colors.deep, colors.flow].map(drawn))
    })

    it.each([
      [null, "notEnough"],
      [1, "good"],
      [2, "okay"],
      [3, "notEnough"],
    ] as const)("of a day chosen in the week row with 100 credited minutes are judged by the floor (floor %s gives %s)", async (floor, expected) => {
      floors.floor = floor
      await show({ condition: "okay" })
      await pass(BLACK_MS)
      await answer()
      await click(chip("Tuesday"))
      await answer({ index: 1, score: tueScore(100), sessions: TUE_SESSIONS })
      expect(q(".ab-day")?.getAttribute("data-condition")).toBe(expected)
      expect(lastBeam().color).toBe(dayPaletteOf(expected).beam)
    })

    it("do not wait for a floor that does not come: after CONDITION_WAIT_MS the day is judged by the fallback cut-offs", async () => {
      floors.hang = true
      await show({ condition: "okay" })
      await pass(BLACK_MS)
      await answer()
      await pass(CONDITION_WAIT_MS)
      await click(chip("Tuesday"))
      await answer({ index: 1, score: tueScore(100), sessions: TUE_SESSIONS })
      await pass(CONDITION_WAIT_MS)
      expect(q(".ab-day")?.getAttribute("data-condition")).toBe("notEnough")
    })

    it("of today are always the condition the button gave, also when today is chosen again and its minutes now say another condition", async () => {
      await show({ condition: "good" })
      await pass(BLACK_MS)
      await answer()
      await click(chip("Tuesday"))
      await answer({ index: 1, score: tueScore(30), sessions: TUE_SESSIONS })
      expect(lastBeam().color).toBe(dayPaletteOf("notEnough").beam)
      await click(chip("Wednesday"))
      await answer({ index: 2, score: score({ creditedMinutes: 30 }) })
      expect(lastBeam().color).toBe(dayPaletteOf("good").beam)
      expect(q(".ab-day")?.getAttribute("data-condition")).toBe("good")
      expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
      expect(api.scoreDays).toEqual([DAY, TUE, DAY])
    })

    it("go to the colours of the condition unknown for a day without a session", async () => {
      await show({ condition: "good" })
      await pass(BLACK_MS)
      await answer()
      await click(chip("Monday"))
      await answer({ index: 1, score: score({ day: MON, creditedMinutes: 0, sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }), sessions: [] })
      expect(q(".ab-day-title")?.textContent).toBe("Monday")
      expect(q(".ab-day-sentence")?.textContent).toBe("No session this day.")
      expect(all(".ab-day-track")).toHaveLength(0)
      expect(lastBeam().color).toBe(dayPaletteOf("unknown").beam)
    })
  })

  it("ignores a reading of a day that is not chosen any more", async () => {
    await show()
    await answer()
    await click(chip("Tuesday"))
    await click(chip("Monday"))
    expect(api.scoreDays).toEqual([DAY, TUE, MON])
    await answer({ index: 2, score: score({ day: MON, creditedMinutes: 150 }), sessions: [session("08:00", 30, "NPTEL")] })
    expect(q(".ab-day-title")?.textContent).toBe("Monday")
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Monday")
    expect(all(".ab-day-bar")).toHaveLength(1)
    expect(q(".ab-day-tip")?.textContent).toMatch(/NPTEL/i)
    expect(pressed()).toEqual(["true", "false", "false"])
  })

  it("lets the first day be left before it is read, and shows the day that was chosen", async () => {
    await show()
    await click(chip("Monday"))
    await act(async () => {
      api.scores[0].resolve(score())
      api.sessions[0].resolve(HTML_SESSIONS)
    })
    expect(q("[role=status]")?.textContent).toBe("Reading the day…")
    await answer({ index: 1, score: score({ day: MON, creditedMinutes: 150 }), sessions: [session("08:00", 30, "NPTEL")] })
    expect(q(".ab-day-title")?.textContent).toBe("Monday")
    expect(pressed()).toEqual(["true", "false", "false"])
  })

  it("says so, with Try again, when the chosen day cannot be read, keeps the row, and Try again reads that day and not today", async () => {
    await show()
    await answer()
    await click(chip("Tuesday"))
    await act(async () => {
      api.scores[1].reject(new Error("NO_CONNECTION"))
      api.sessions[1].resolve(TUE_SESSIONS)
    })
    expect(q("[role=alert]")?.textContent).toBe("Could not read this day.")
    expect(all(".ab-day-body")).toHaveLength(0)
    expect(chips()).toHaveLength(3)
    expect(pressed()).toEqual(["false", "true", "false"])
    await click(q(".ab-day-retry"))
    expect(api.scoreDays).toEqual([DAY, TUE, TUE])
    await answer({ index: 2, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q("[role=alert]")).toBeNull()
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
  })

  it("lets another day be chosen after a day could not be read, and shows the day before again when it is chosen", async () => {
    await show()
    await answer()
    await click(chip("Tuesday"))
    await act(async () => {
      api.scores[1].reject(new Error("NO_CONNECTION"))
      api.sessions[1].resolve(TUE_SESSIONS)
    })
    await click(chip("Wednesday"))
    expect(q("[role=alert]")).toBeNull()
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    expect(q(".ab-day-body")?.dataset.busy).toBe("false")
    await answer({ index: 2 })
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
  })

  it("draws the pills of the new day with their hover cards, and no words or rows under them", async () => {
    await show()
    await answer()
    await click(chip("Tuesday"))
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(all(".ab-day-bar")).toHaveLength(2)
    expect(all(".ab-day-tip")).toHaveLength(2)
    expect(all(".ab-day-blab")).toHaveLength(0)
    expect(q(".ab-day-track")?.dataset.lanes).toBeUndefined()
  })

  it("works in StrictMode too (two readings at the start, then one for each chosen day)", async () => {
    await show({ strict: true })
    expect(api.scoreDays).toEqual([DAY, DAY])
    await answer({ index: 1 })
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    await click(chip("Tuesday"))
    expect(api.scoreDays.slice(2).every((d) => d === TUE)).toBe(true)
    await answer({ index: api.scores.length - 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
  })

  it("takes the row, the chosen day, the dimming and the colour of the chosen day from the css, and stops their motion with reduced motion", () => {
    const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
    expect(css).toMatch(/\.ab-day\[data-lit="true"\] \.ab-day-week \{[^}]*opacity: 1;/)
    expect(css).toMatch(/\.ab-day-chip\[aria-pressed="true"\] \{[^}]*color: var\(--ab-day-accent\);/)
    expect(css).toMatch(/\.ab-day-chip\[data-today="true"\]::after \{/)
    expect(css).toMatch(/\.ab-day-body\[data-busy="true"\] \{[^}]*opacity: 0\.4;/)
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    for (const name of [".ab-day-week", ".ab-day-chip", ".ab-day-body"]) expect(reduced).toContain(name)
  })

  it("does not ask the database for anything else: the HUD is not part of this screen and no other function is imported", () => {
    const source = readFileSync("src/components/OverviewDayView.tsx", "utf8").replace(/\r\n/g, "\n")
    expect(source).toContain('import { timerDayScore, timerDaySessions } from "@/lib/timerApi"')
  })
})

describe("the motion of the data: pills, tag bar and figures (Day screen idea 4)", () => {
  const TUE = "2026-10-20"
  const TUE_SESSIONS = [session("09:00", 30, "MATHS"), session("13:00", 45, "MATHS")]
  const tueScore = () => score({ day: TUE, creditedMinutes: 75, sessions: 2, shortSessions: 0, longestStretchMinutes: 45 })
  const chip = (name: string) => all(".ab-day-chip").find((c) => c.getAttribute("aria-label")?.startsWith(name)) as HTMLElement
  const opened = async () => {
    await show()
    await answer()
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
  }
  // The text of a block of the css from the line that starts it to the first closing brace (the blocks of this file do not nest, except the keyframes and the media queries, which the tests read with their own patterns).
  const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
  const block = (start: string) => {
    const at = css.indexOf(start + " {")
    expect(at).toBeGreaterThan(-1)
    return css.slice(at, css.indexOf("}", at) + 1)
  }

  it("gives the css the number of pills and the final minutes of every tag, and keeps the final figure in the text", async () => {
    await opened()
    expect(q(".ab-day-tags")?.style.getPropertyValue("--pills")).toBe("4")
    expect(q(".ab-day-tl")?.style.getPropertyValue("--pills")).toBe("4")
    expect(all(".ab-day-count").map((b) => b.style.getPropertyValue("--ab-day-n"))).toEqual(["90", "52"])
    expect(texts(".ab-day-count")).toEqual(["90", "52"])
    expect(texts(".ab-day-tl span")).toEqual(["STUDY 90", "NPTEL 52"])
  })

  it("keeps the final figures in the text with reduced motion too (the css then draws no counting)", async () => {
    setReducedMotion(true)
    await opened()
    expect(texts(".ab-day-count")).toEqual(["90", "52"])
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  it("draws the first day as the opening, with the long growing of the pills (not again)", async () => {
    await opened()
    expect(q(".ab-day-track")?.dataset.again).toBe("false")
  })

  it("grows only the pills of a day chosen in the week row again, and plays nothing else again", async () => {
    await opened()
    const same = [q(".ab-day-sheet"), q(".ab-day-track"), q(".ab-day-tags"), q(".ab-day-tl"), q(".ab-day-title"), q("#beam-stub")]
    const pillsBefore = all(".ab-day-bar")
    await click(chip("Tuesday"))
    // While the day is read the day that is shown is not touched.
    expect(q(".ab-day-track")?.dataset.again).toBe("false")
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-track")?.dataset.again).toBe("true")
    const pillsAfter = all(".ab-day-bar")
    expect(pillsAfter).toHaveLength(2)
    expect(pillsAfter.some((bar) => pillsBefore.includes(bar))).toBe(false)
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
    ;[q(".ab-day-sheet"), q(".ab-day-track"), q(".ab-day-tags"), q(".ab-day-tl"), q(".ab-day-title"), q("#beam-stub")].forEach((el, i) => expect(el).toBe(same[i]))
    expect(q(".ab-day-tags")?.style.getPropertyValue("--pills")).toBe("2")
    expect(texts(".ab-day-count")).toEqual(["75"])
  })

  it("does not grow the pills again when the axis is switched (they keep their elements and only move)", async () => {
    await show()
    await answer({ score: score({ creditedMinutes: 49, sessions: 2, longestStretchMinutes: 27 }), sessions: [session("05:40", 22, "STUDY"), session("06:20", 27, "STUDY")] })
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    const pills = all(".ab-day-bar")
    await click(q(".ab-day-full"))
    expect(all(".ab-day-bar")).toEqual(pills)
    expect(q(".ab-day-track")?.dataset.again).toBe("false")
  })

  it("counts a day that is read before the light has landed as part of the opening, not as a day chosen later", async () => {
    await show()
    await click(chip("Tuesday"))
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-track")?.dataset.again).toBe("false")
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    expect(q(".ab-day-track")?.dataset.again).toBe("false")
    expect(q(".ab-day-sheet")?.dataset.reveal).toBe("true")
  })

  it("says the lite level on the screen, for the css (0 laptop, 1 phone, 2 phone that stands still)", async () => {
    for (const level of [0, 1, 2]) {
      lite.level = level
      await show()
      expect(q(".ab-day")?.getAttribute("data-lite-level")).toBe(String(level))
      await unmount()
      container?.remove()
      container = null
    }
  })

  it("is written in the css: the pills grow with a keyframe animation (not a transition), shorter for a day chosen later", () => {
    expect(css).toMatch(/@keyframes ab-day-grow \{\s*from \{[^}]*scaleX\(0\.1\)[^}]*\}\s*to \{[^}]*transform: none;/)
    expect(block(".ab-day-bar")).not.toContain("transition")
    expect(block('.ab-day-sheet[data-reveal="true"] .ab-day-bar')).toMatch(/animation: ab-day-grow 0\.7s [^;]*both;/)
    expect(block('.ab-day-sheet[data-reveal="true"] .ab-day-bar')).toContain("animation-delay: calc(450ms + var(--i, 0) * 220ms);")
    const again = block('.ab-day-sheet[data-reveal="true"] .ab-day-track[data-again="true"] .ab-day-bar')
    expect(again).toContain("animation-duration: 0.45s;")
    expect(again).toContain("animation-delay: calc(var(--i, 0) * 70ms);")
  })

  it("is written in the css: the tag bar wipes in from the left after the first pills, and its figures wait for the same moment", () => {
    expect(css).toMatch(/@keyframes ab-day-wipe \{\s*from \{\s*clip-path: inset\(0 100% 0 0\);\s*\}\s*to \{\s*clip-path: inset\(0 0 0 0\);/)
    expect(block(".ab-day-tags,\n.ab-day-tl")).toContain("--ab-day-tagwait: calc(450ms + min(var(--pills, 1), 4) * 220ms);")
    expect(block('.ab-day-sheet[data-reveal="true"] .ab-day-tags')).toMatch(/animation: ab-day-wipe 0\.9s [^;]*var\(--ab-day-tagwait\) both;/)
    expect(block(".ab-day-tl.ab-day-r")).toContain("transition-delay: var(--ab-day-tagwait);")
  })

  it("is written in the css: the figure counts up with a registered whole number, drawn over the real text, only where motion is wanted", () => {
    expect(css).toMatch(/@property --ab-day-n \{\s*syntax: "<integer>";\s*inherits: false;\s*initial-value: 0;/)
    expect(css).toMatch(/@keyframes ab-day-count \{\s*from \{\s*--ab-day-n: 0;/)
    const wanted = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"))
    const open = wanted.slice(0, wanted.indexOf("/* At lite level 2"))
    expect(open).toContain('.ab-day:not([data-lite-level="2"]) .ab-day-sheet[data-reveal="true"] .ab-day-count {')
    expect(open).toContain("color: transparent;")
    // The figure is an inline-block, so the counter drawn over it (top: 0) lands exactly on the line of the text and is not raised and clipped by the label's overflow: hidden.
    expect(open).toContain("display: inline-block;")
    expect(open).toContain("counter-reset: ab-day-n var(--ab-day-n);")
    expect(open).toContain("animation: ab-day-count 0.9s")
    expect(open).toContain("content: counter(ab-day-n);")
    // Nothing that hides the real text is written outside that media query.
    expect(css.slice(0, css.indexOf("@media (prefers-reduced-motion: no-preference)"))).not.toMatch(/(^|[\s;{])color: transparent;/)
  })

  it("is written in the css: nothing moves at lite level 2 or with reduced motion", () => {
    const lite2 = block('.ab-day[data-lite-level="2"] .ab-day-bar,\n.ab-day[data-lite-level="2"] .ab-day-tags')
    expect(lite2).toContain("animation: none !important;")
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    expect(reduced).toMatch(/\.ab-day-bar,\s*\.ab-day-tags \{\s*animation: none !important;/)
  })
})
describe("the times of a pill: a tap on a pill shows its session (Day screen idea 5)", () => {
  const TUE = "2026-10-20"
  const TUE_SESSIONS = [session("09:00", 30, "MATHS"), session("13:00", 45, "MATHS")]
  const tueScore = () => score({ day: TUE, creditedMinutes: 75, sessions: 2, shortSessions: 0, longestStretchMinutes: 45 })
  const chip = (name: string) => all(".ab-day-chip").find((c) => c.getAttribute("aria-label")?.startsWith(name)) as HTMLElement
  const pills = () => all(".ab-day-bar")
  const line = () => q(".ab-day-detail")?.textContent
  const pressedPills = () => pills().map((pill) => pill.getAttribute("aria-pressed"))
  const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
  const block = (start: string) => {
    const at = css.indexOf(start + " {")
    expect(at).toBeGreaterThan(-1)
    return css.slice(at, css.indexOf("}", at) + 1)
  }

  it("makes every pill a button that is not pressed, with its minutes and times as its name", async () => {
    await show()
    await answer()
    expect(pills()).toHaveLength(4)
    for (const pill of pills()) {
      expect(pill.tagName).toBe("BUTTON")
      expect(pill.getAttribute("type")).toBe("button")
    }
    expect(pressedPills()).toEqual(["false", "false", "false", "false"])
    expect(pills().map((pill) => pill.getAttribute("aria-label"))).toEqual([
      "52 minutes, 07:00 to 07:52 \u00b7 NPTEL \u00b7 deep",
      "40 minutes, 10:25 to 11:05 \u00b7 STUDY \u00b7 deep",
      "28 minutes, 14:58 to 15:26 \u00b7 STUDY \u00b7 solid",
      "22 minutes, 19:40 to 20:02 \u00b7 STUDY \u00b7 solid",
    ])
  })

  it("has an empty line, a polite status, right under the hour marks, until a pill is tapped", async () => {
    await show()
    await answer()
    const detail = q(".ab-day-detail") as HTMLElement
    expect(detail.tagName).toBe("P")
    expect(detail.getAttribute("role")).toBe("status")
    expect(detail.textContent).toBe("")
    expect(q(".ab-day-ticks")?.nextElementSibling).toBe(detail)
    expect(detail.classList.contains("ab-day-r")).toBe(true)
  })

  it("shows the times, the tag and the quality of a pill when it is tapped, and marks that pill as pressed", async () => {
    await show()
    await answer()
    await click(pills()[1])
    expect(line()).toBe("10:25 to 11:05 \u00b7 STUDY \u00b7 deep")
    expect(pressedPills()).toEqual(["false", "true", "false", "false"])
  })

  it("moves the line to another pill that is tapped, and takes it away when the same pill is tapped again", async () => {
    await show()
    await answer()
    await click(pills()[0])
    expect(line()).toBe("07:00 to 07:52 \u00b7 NPTEL \u00b7 deep")
    await click(pills()[3])
    expect(line()).toBe("19:40 to 20:02 \u00b7 STUDY \u00b7 solid")
    expect(pressedPills()).toEqual(["false", "false", "false", "true"])
    await click(pills()[3])
    expect(line()).toBe("")
    expect(pressedPills()).toEqual(["false", "false", "false", "false"])
  })

  it("is reached by the keyboard: a pill takes the focus, and Enter and Space of a button press it (a click)", async () => {
    await show()
    await answer()
    pills()[2].focus()
    expect(document.activeElement).toBe(pills()[2])
    await click(document.activeElement)
    expect(line()).toBe("14:58 to 15:26 \u00b7 STUDY \u00b7 solid")
  })

  it("keeps the line when the axis is switched, because the times do not depend on the axis", async () => {
    await show()
    await answer({ score: score({ creditedMinutes: 49, sessions: 2, longestStretchMinutes: 27 }), sessions: [session("05:40", 22, "STUDY"), session("06:20", 27, "STUDY")] })
    await click(pills()[0])
    expect(line()).toBe("05:40 to 06:02 \u00b7 STUDY \u00b7 solid")
    await click(q(".ab-day-full"))
    expect(line()).toBe("05:40 to 06:02 \u00b7 STUDY \u00b7 solid")
    expect(pressedPills()).toEqual(["true", "false"])
  })

  it("takes the line away when another day of the week is chosen, and does not bring it back when the first day is chosen again", async () => {
    await show()
    await answer()
    await click(pills()[0])
    expect(line()).toBe("07:00 to 07:52 \u00b7 NPTEL \u00b7 deep")
    await click(chip("Tuesday"))
    await answer({ index: 1, score: tueScore(), sessions: TUE_SESSIONS })
    expect(q(".ab-day-title")?.textContent).toBe("Tuesday")
    expect(line()).toBe("")
    expect(pressedPills()).toEqual(["false", "false"])
    // Back on the first day, whose sessions (and so their ids) are the same as before: the pill that was open is not open again.
    await click(chip("Wednesday"))
    await answer({ index: 2 })
    expect(q(".ab-day-title")?.textContent).toBe("Wednesday")
    expect(line()).toBe("")
    expect(pressedPills()).toEqual(["false", "false", "false", "false"])
  })

  it("does not move or build anything again when a pill is tapped (the sheet, the track and the pills stay)", async () => {
    await show()
    await answer()
    await pass(LAND_MS)
    await pass(REVEAL_DELAY_MS)
    const track = q(".ab-day-track")
    const before = pills()
    const readings = api.scores.length
    await click(before[1])
    expect(q(".ab-day-track")).toBe(track)
    expect(pills()).toEqual(before)
    expect(q(".ab-day-sheet")?.getAttribute("data-reveal")).toBe("true")
    expect(q(".ab-day-track")?.getAttribute("data-again")).toBe("false")
    expect(api.scores.length).toBe(readings)
  })

  it("leaves Escape to close the whole screen, also when a pill has the focus", async () => {
    await show()
    await answer()
    await click(pills()[0])
    const event = await press("Escape")
    expect(event.defaultPrevented).toBe(true)
    expect(q(".ab-day")?.dataset.on).toBe("false")
    await pass(FADE_MS)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("has no line and no pill for a day without a session", async () => {
    await show()
    await answer({ score: score({ creditedMinutes: 0, sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(pills()).toHaveLength(0)
    expect(q(".ab-day-detail")).toBeNull()
  })

  it("is written in the css: the button look is taken off, the tap area is about 44 px high, and the pill is hidden until the reveal", () => {
    const base = block(".ab-day-bar")
    for (const rule of ["visibility: hidden;", "padding: 0;", "border: 0;", "cursor: pointer;", "font: inherit;"]) expect(base).toContain(rule)
    expect(block(".ab-day-bar::before")).toContain("inset: -15px -4px;")
    expect(block('.ab-day-sheet[data-reveal="true"] .ab-day-bar')).toContain("visibility: visible;")
  })

  it("is written in the css: a pressed or focused pill has a ring in the bright colour, and the line keeps its height when empty", () => {
    expect(css).toMatch(/\.ab-day-bar\[aria-pressed="true"\],\s*\.ab-day-bar:focus-visible \{[^}]*outline: 2px solid var\(--ab-day-accent\);/)
    expect(block(".ab-day-detail")).toContain("min-height: 18px;")
  })

  it("is written in the css: the animation of the pills is untouched (a keyframe animation, off at lite level 2 and with reduced motion)", () => {
    expect(block('.ab-day-sheet[data-reveal="true"] .ab-day-bar')).toMatch(/animation: ab-day-grow 0\.7s [^;]*both;/)
    expect(css).toContain('.ab-day[data-lite-level="2"] .ab-day-bar,')
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    expect(reduced).toMatch(/\.ab-day-bar,\s*\.ab-day-tags \{\s*animation: none !important;/)
  })
})
describe("the breaks between the pills (Day screen idea 6)", () => {
  // 05:40 to 06:02, 06:07 to 06:34 (a break of 5 minutes), 08:30 to 08:50 (a break of 1 h 56 min). The zoomed axis is 03 to 12 (9 hours).
  const CHAIN = [session("05:40", 22, "STUDY"), session("06:07", 27, "STUDY"), session("08:30", 20, "STUDY")]
  const chainScore = () => score({ creditedMinutes: 69, sessions: 3, shortSessions: 0, longestStretchMinutes: 27 })
  const chainView = (axisMode: "zoom" | "full") => buildDayView({ day: DAY, sessions: CHAIN, score: chainScore(), deviceZone: KOLKATA, axisMode })
  const connectors = () => all(".ab-day-gap")
  const words = () => all(".ab-day-gaplab")
  const css = readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
  const block = (start: string) => {
    const at = css.indexOf(start + " {")
    expect(at).toBeGreaterThan(-1)
    return css.slice(at, css.indexOf("}", at) + 1)
  }

  it("draws a connector and its words for each break, as the day model says (the day of day-view.html)", async () => {
    await show()
    await answer()
    const expected = buildDayView({ day: DAY, sessions: HTML_SESSIONS, score: score(), deviceZone: KOLKATA }).gaps
    expect(expected).toHaveLength(3)
    expect(connectors()).toHaveLength(3)
    expect(connectors().map((c) => c.style.left)).toEqual(expected.map((g) => g.leftPercent + "%"))
    expect(connectors().map((c) => c.style.width)).toEqual(expected.map((g) => g.widthPercent + "%"))
    expect(texts(".ab-day-gaplab")).toEqual(["2 h 33 min", "3 h 53 min", "4 h 14 min"])
    expect(words().map((w) => w.style.left)).toEqual(expected.map((g) => g.centerPercent + "%"))
  })

  it("keeps the connector out of the reading of a screen reader and takes no tap, and the words are plain text", async () => {
    await show()
    await answer()
    for (const c of connectors()) {
      expect(c.getAttribute("aria-hidden")).toBe("true")
      expect(c.tagName).toBe("SPAN")
    }
    expect(all(".ab-day-gaplab").every((w) => w.tagName === "SPAN")).toBe(true)
    expect(block(".ab-day-gap")).toContain("pointer-events: none;")
    expect(block(".ab-day-gaplab")).toContain("pointer-events: none;")
  })

  it("draws the connectors before the pills in the track, so that a pill covers the ends of a connector", async () => {
    await show()
    await answer()
    const children = [...(q(".ab-day-track")?.children ?? [])]
    const lastConnector = Math.max(...connectors().map((c) => children.indexOf(c)))
    const firstPill = Math.min(...all(".ab-day-bar").map((b) => children.indexOf(b)))
    expect(lastConnector).toBeGreaterThan(-1)
    expect(lastConnector).toBeLessThan(firstPill)
  })

  it("draws no break for a day with one session and no timeline for a day without one", async () => {
    await show()
    await answer({ score: score({ sessions: 1, longestStretchMinutes: 30 }), sessions: [session("09:00", 30, "STUDY")] })
    expect(connectors()).toHaveLength(0)
    expect(words()).toHaveLength(0)
    await unmount()
    container?.remove()
    document.body.replaceChildren(appRoot as HTMLElement)
    api.scores = []
    api.sessions = []
    await show()
    await answer({ score: score({ creditedMinutes: 0, sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }), sessions: [] })
    expect(connectors()).toHaveLength(0)
  })

  it("gives the track the number of pills and each break the place of the pill after it, for the css", async () => {
    await show()
    await answer()
    expect(q(".ab-day-track")?.style.getPropertyValue("--pills")).toBe("4")
    expect(connectors().map((c) => c.style.getPropertyValue("--i"))).toEqual(["1", "2", "3"])
    expect(words().map((w) => w.style.getPropertyValue("--i"))).toEqual(["1", "2", "3"])
  })

  it("moves the breaks with the axis: the zoomed and the full axis give their own places and the same words", async () => {
    await show()
    await answer({ score: chainScore(), sessions: CHAIN })
    const lefts = () => connectors().map((c) => c.style.left + "/" + c.style.width)
    expect(lefts()).toEqual(chainView("zoom").gaps.map((g) => g.leftPercent + "%/" + g.widthPercent + "%"))
    expect(texts(".ab-day-gaplab")).toEqual(["5 min", "1 h 56 min"])
    await click(q(".ab-day-full"))
    expect(lefts()).toEqual(chainView("full").gaps.map((g) => g.leftPercent + "%/" + g.widthPercent + "%"))
    expect(texts(".ab-day-gaplab")).toEqual(["5 min", "1 h 56 min"])
  })

  it("follows the day that is chosen in the week row", async () => {
    await show()
    await answer()
    expect(connectors()).toHaveLength(3)
    const tuesday = all(".ab-day-chip").find((c) => c.getAttribute("aria-label") === "Tuesday") as HTMLElement
    await click(tuesday)
    await answer({ index: 1, score: score({ day: "2026-10-20", creditedMinutes: 69, sessions: 3 }), sessions: CHAIN })
    expect(texts(".ab-day-gaplab")).toEqual(["5 min", "1 h 56 min"])
  })

  describe("the words only where they fit between the two pills", () => {
    let rectSpy: { mockRestore: () => void } | null = null
    let trackWidth = 0
    let wordsWidth = 0

    beforeEach(() => {
      rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const width = this.classList.contains("ab-day-track") ? trackWidth : this.classList.contains("ab-day-gaplab") ? wordsWidth : 0
        return { left: 0, right: width, width, top: 0, bottom: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect
      })
    })
    afterEach(() => rectSpy?.mockRestore())

    const fits = () => words().map((w) => w.dataset.fits)

    it("keeps the words where the screen has no size (a screen that is not laid out)", async () => {
      trackWidth = 0
      wordsWidth = 0
      await show()
      await answer({ score: chainScore(), sessions: CHAIN })
      expect(fits()).toEqual(["true", "true"])
    })

    it("drops the words of a break that is too narrow for them and keeps the connector", async () => {
      trackWidth = 1000
      wordsWidth = 80
      await show()
      await answer({ score: chainScore(), sessions: CHAIN })
      // 5 minutes on 9 hours is about 0.9 percent, 9 pixels: no room for 80 pixels of words. 1 h 56 min is about 21 percent: room enough.
      expect(fits()).toEqual(["false", "true"])
      expect(connectors()).toHaveLength(2)
    })

    it("keeps 6 pixels of room on each side: words 12 pixels narrower than the gap fit, words 11 pixels narrower do not", async () => {
      trackWidth = 1000
      const gap = chainView("zoom").gaps[1]
      const room = (1000 * gap.widthPercent) / 100
      wordsWidth = room - 12
      await show()
      await answer({ score: chainScore(), sessions: CHAIN })
      expect(words()[1].dataset.fits).toBe("true")
      await unmount()
      container?.remove()
      document.body.replaceChildren(appRoot as HTMLElement)
      api.scores = []
      api.sessions = []
      wordsWidth = room - 11
      await show()
      await answer({ score: chainScore(), sessions: CHAIN })
      expect(words()[1].dataset.fits).toBe("false")
    })

    it("is worked out again for the axis that is shown (the full axis makes every break narrower)", async () => {
      trackWidth = 1000
      wordsWidth = 150
      await show()
      await answer({ score: chainScore(), sessions: CHAIN })
      // On the zoomed axis the long break is about 21 percent (210 pixels) and fits 150 pixels of words; on the full axis (03 to 24) it is about 9 percent (90 pixels) and does not.
      expect(fits()).toEqual(["false", "true"])
      await click(q(".ab-day-full"))
      expect(fits()).toEqual(["false", "false"])
      await click(q(".ab-day-full"))
      expect(fits()).toEqual(["false", "true"])
    })

    it("hides the words that do not fit in the css, and does not take them out of the page", () => {
      expect(block('.ab-day-gaplab[data-fits="false"]')).toContain("visibility: hidden;")
    })
  })

  it("is written in the css: hidden before the reveal, in after the pill that follows has grown, shorter for a day chosen later", () => {
    expect(block(".ab-day-gap")).toContain("opacity: 0;")
    expect(block(".ab-day-gaplab")).toContain("opacity: 0;")
    expect(css).toMatch(/@keyframes ab-day-gapin \{\s*from \{\s*opacity: 0;\s*\}\s*to \{\s*opacity: 1;/)
    const reveal = block('.ab-day-sheet[data-reveal="true"] .ab-day-gap,\n.ab-day-sheet[data-reveal="true"] .ab-day-gaplab')
    expect(reveal).toContain("opacity: 1;")
    expect(reveal).toMatch(/animation: ab-day-gapin 0\.5s [^;]*both;/)
    expect(reveal).toContain("animation-delay: calc(800ms + var(--i, 0) * 220ms);")
    expect(block(".ab-day-bar")).not.toContain("transition")
    expect(block(".ab-day-gap")).not.toContain("transition")
    const again = block('.ab-day-sheet[data-reveal="true"] .ab-day-track[data-again="true"] .ab-day-gap,\n.ab-day-sheet[data-reveal="true"] .ab-day-track[data-again="true"] .ab-day-gaplab')
    expect(again).toContain("animation-duration: 0.3s;")
    expect(again).toContain("animation-delay: calc(200ms + var(--i, 0) * 70ms);")
  })

  it("is written in the css: nothing of the breaks moves at lite level 2 or with reduced motion, and the idea 4 lists are as they were", () => {
    // The bracket and the Key (19ad) are in the same two lists as the breaks.
    expect(block('.ab-day[data-lite-level="2"] .ab-day-gap,\n.ab-day[data-lite-level="2"] .ab-day-gaplab,\n.ab-day[data-lite-level="2"] .ab-day-pause,\n.ab-day[data-lite-level="2"] .ab-day-bracket,\n.ab-day[data-lite-level="2"] .ab-day-key')).toContain("animation: none !important;")
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    expect(reduced).toMatch(/\.ab-day-gap,\s*\.ab-day-gaplab,\s*\.ab-day-pause,\s*\.ab-day-bracket,\s*\.ab-day-key \{\s*animation: none !important;/)
    expect(reduced).toMatch(/\.ab-day-bar,\s*\.ab-day-tags \{\s*animation: none !important;/)
  })
})
describe("the pills: the hover card instead of words under the pills, and the glow of the learn pills (7 Dec)", () => {
  const css = () => readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
  const learn = (what: string | null, via: string | null, over: Partial<NonNullable<DaySession["learn"]>> = {}) => ({ what, via, kind: "first" as const, sides: null, ...over })
  const LEARN_SESSIONS = [
    session("07:00", 40, null, { learn: learn("item:PY-2", "own") }),
    session("09:00", 40, null, { learn: learn("item:PY-2", "coursera") }),
    session("11:00", 40, null, { learn: learn("item:PY-2", "coursera", { sides: [{ via: "own", secs: 1200 }] }) }),
    session("14:00", 6, null, { learn: learn("item:PY-2", "own") }),
    session("16:00", 30, "STUDY"),
  ]
  const answerLearn = async () => {
    await show()
    await answer({ sessions: LEARN_SESSIONS, score: score({ sessions: LEARN_SESSIONS.length }) })
  }

  it("gives every pill its hover card, hidden from a screen reader, in the three voices of the day model", async () => {
    await show()
    await answer()
    const expected = buildDayView({ day: DAY, sessions: HTML_SESSIONS, score: score(), deviceZone: KOLKATA })
    const tips = all(".ab-day-tip")
    expect(tips).toHaveLength(4)
    expect(tips.map((tip) => tip.querySelector(".ab-day-tip-k")?.textContent)).toEqual(expected.bars.map((bar) => bar.card.kicker))
    expect(tips.map((tip) => tip.querySelectorAll(".ab-day-tip-t").length)).toEqual(expected.bars.map((bar) => (bar.card.title === "" ? 0 : 1)))
    expect(tips.map((tip) => [...tip.querySelectorAll(".ab-day-tip-d")].map((line) => line.textContent))).toEqual(expected.bars.map((bar) => bar.card.lines))
    // The same facts as the line under the hours (the times, the name, how it went): the card is that line in three voices, not another story.
    tips.forEach((tip, i) => {
      const bar = expected.bars[i]
      expect(tip.textContent).toContain(bar.startText + " to " + bar.endText)
      expect(tip.textContent).toContain(bar.tagLabel)
      expect(tip.textContent).toContain(bar.quality)
    })
    expect(tips.every((tip) => tip.getAttribute("aria-hidden") === "true")).toBe(true)
    expect(tips.every((tip) => tip.parentElement?.classList.contains("ab-day-bar"))).toBe(true)
  })

  it("has no words under any pill and no rows or taller track for them, plain or learn", async () => {
    await answerLearn()
    expect(all(".ab-day-bar")).toHaveLength(5)
    expect(all(".ab-day-blab")).toHaveLength(0)
    expect(q(".ab-day-track")?.dataset.lanes).toBeUndefined()
    expect(q("[data-lane]")).toBeNull()
    expect(all(".ab-day-tip")).toHaveLength(5)
  })

  it("draws a learn pill with its own colour variables, a fill and a quality line, and a plain pill with none of them", async () => {
    await answerLearn()
    const [own, coursera, mix, sliver, plain] = all(".ab-day-bar")
    expect([own, coursera, mix, sliver].map((bar) => bar.dataset.learn)).toEqual(["own", "coursera", "mix", "own"])
    expect(mix.style.getPropertyValue("--ab-day-co")).toBe("50")
    expect(own.style.getPropertyValue("--ab-day-sub")).toBe("#dfbefd")
    expect([own, coursera, mix, sliver].every((bar) => bar.dataset.mark === "item")).toBe(true)
    expect([own, coursera, mix, sliver].map((bar) => bar.dataset.sliver)).toEqual([undefined, undefined, undefined, "true"])
    for (const bar of [own, coursera, mix, sliver]) {
      expect(bar.querySelectorAll(".ab-day-fill")).toHaveLength(1)
      const line = bar.querySelector<HTMLElement>(".ab-day-q")
      expect(line?.style.background).toBe(drawn(dayPaletteOf("unknown").qualities[bar.dataset.quality as "meh"]))
      expect(bar.style.background).toBe("")
    }
    expect(plain.dataset.learn).toBeUndefined()
    expect(plain.dataset.mark).toBeUndefined()
    expect(plain.querySelector(".ab-day-fill")).toBeNull()
    expect(plain.querySelector(".ab-day-q")).toBeNull()
    expect(plain.style.background).toBe(drawn(dayPaletteOf("unknown").qualities[plain.dataset.quality as "meh"]))
    expect(plain.style.boxShadow).toBe("")
  })

  it("writes the learn details into the hover card of a learn pill and the tap line", async () => {
    await answerLearn()
    const [own] = all(".ab-day-bar")
    const tip = own.querySelector(".ab-day-tip")
    expect(tip?.querySelector(".ab-day-tip-k")?.textContent).toBe("PY-2\u00a0\u00b7 Python")
    expect(tip?.querySelector(".ab-day-tip-t")?.textContent).toMatch(/\S/)
    expect(tip?.textContent).toContain("own practice")
    await click(own)
    // The tap line still carries the code, the title and the source (it is the way to the details on a phone).
    const detail = q(".ab-day-detail")?.textContent ?? ""
    expect(detail).toContain("PY-2 " + (tip?.querySelector(".ab-day-tip-t")?.textContent ?? "?"))
    expect(detail).toContain("own practice")
  })

  it("has the glow of the owner's picture in the css on the fill of a learn pill and on its two outline rules, and nowhere else", () => {
    const glow = "0 0 14px 1px color-mix(in srgb, var(--ab-day-sub) 45%, transparent)"
    const text = css()
    expect(text).toMatch(/\.ab-day-fill \{[^}]*box-shadow: 0 0 14px 1px color-mix\(in srgb, var\(--ab-day-sub\) 45%, transparent\);/)
    // The samples of the Key (19ad) share these rules in the same selector lists, so a sample has the glow of a pill and the glow is written three times, not more.
    expect(text).toMatch(/\.ab-day-bar\[data-learn="coursera"\] \.ab-day-fill,\s*\.ab-day-sample\[data-learn="coursera"\] \.ab-day-fill \{[^}]*inset 0 0 0 1\.5px var\(--ab-day-sub\),\s*0 0 14px 1px color-mix\(in srgb, var\(--ab-day-sub\) 45%, transparent\);/)
    expect(text).toMatch(/\.ab-day-bar\[data-learn="mix"\] \.ab-day-fill,\s*\.ab-day-sample\[data-learn="mix"\] \.ab-day-fill \{[^}]*inset 0 0 0 1\.5px var\(--ab-day-sub\),\s*0 0 14px 1px color-mix\(in srgb, var\(--ab-day-sub\) 45%, transparent\);/)
    expect(text.split(glow)).toHaveLength(4)
    expect(text).toMatch(/\.ab-day-bar\[data-learn\],\s*\.ab-day-sample\[data-learn\] \{[^}]*box-shadow: none;/)
    expect(text).not.toMatch(/\.ab-day-bar \{[^}]*box-shadow/)
  })

  it("has no css left for the words under the pills, the taller tracks, the blue light or the travelling light", () => {
    const text = css()
    expect(text).not.toContain("ab-day-blab")
    expect(text).not.toContain("data-lane")
    expect(text).not.toContain("ab-day-sweep")
    expect(text).not.toContain("ab-day-bluelight")
    expect(text).not.toMatch(/\.ab-day-co \{/)
    expect(text).toMatch(/\.ab-day-track \{[^}]*height: 60px;/)
  })
})
// THE FOUR LOOKS OF 7 Dec (DECISIONS_LEARN.md 19ad). What the day model gives (the card, the cuts, the longest stretch, cardNudge) is tested in overviewDay.test.ts; here is what the screen does with it: the way a card opens and hands over to the next, the cuts, the bracket, the Key, and the measuring of the pills on the screen (a sliver, the room of a cut, a card that is kept inside the screen).
describe("the four looks of 7 Dec: card, cuts, bracket and Key (DECISIONS_LEARN.md 19ad)", () => {
  const css = () => readFileSync("src/dayview.css", "utf8").replace(/\r\n/g, "\n")
  const learn = (what: string | null, via: string | null, over: Partial<NonNullable<DaySession["learn"]>> = {}) => ({ what, via, kind: "first" as const, sides: null, ...over })
  const pause = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
  const SESSIONS = [
    session("07:00", 40, null, { learn: learn("item:PY-2", "own"), pauses: [pause("07:15", "07:19"), pause("07:30", "07:31")] }),
    session("09:00", 55, null, { learn: learn("item:PY-3", "coursera") }),
    session("11:00", 30, "STUDY"),
    session("12:00", 6, null, { learn: learn("item:GT-3", "coursera") }),
  ]
  const SCORE = () => score({ sessions: 4, shortSessions: 1, longestStretchMinutes: 55 })
  // The screen draws the zoomed axis first, so the model is asked for the zoomed axis too.
  const model = () => buildDayView({ day: DAY, sessions: SESSIONS, score: SCORE(), deviceZone: KOLKATA, axisMode: "zoom" })
  const answerDay = async () => {
    await show()
    await answer({ sessions: SESSIONS, score: SCORE() })
  }
  async function pointer(el: Element, type: "pointerover" | "pointerout", pointerType = "mouse"): Promise<void> {
    const event = new MouseEvent(type, { bubbles: true })
    Object.defineProperty(event, "pointerType", { value: pointerType })
    await act(async () => {
      el.dispatchEvent(event)
    })
  }
  const track = () => q(".ab-day-track") as HTMLElement
  const isOpen = () => track().hasAttribute("data-open")
  const isWarm = () => track().hasAttribute("data-warm")
  const keyButton = () => all("button").find((button) => button.textContent === "Key") ?? null

  describe("the card opens on the track and hands over to the next card at once", () => {
    it("marks the track open when a pill is entered, and not warm: the first card has its motion", async () => {
      await answerDay()
      const [a] = all(".ab-day-bar")
      expect(isOpen()).toBe(false)
      await pointer(a, "pointerover")
      expect(isOpen()).toBe(true)
      expect(isWarm()).toBe(false)
    })

    it("marks the track warm when a pill is entered while it is open, so the next card shows with no motion", async () => {
      await answerDay()
      const [a, b] = all(".ab-day-bar")
      await pointer(a, "pointerover")
      await pointer(a, "pointerout")
      await pointer(b, "pointerover")
      expect(isOpen()).toBe(true)
      expect(isWarm()).toBe(true)
    })

    it("closes 300 ms after the pointer has left (not 299), and takes the warm mark away with it", async () => {
      await answerDay()
      const [a] = all(".ab-day-bar")
      await pointer(a, "pointerover")
      await pointer(a, "pointerout")
      await pass(299)
      expect(isOpen()).toBe(true)
      await pass(1)
      expect(isOpen()).toBe(false)
      expect(isWarm()).toBe(false)
      // After a rest, the next first card has its motion again.
      await pointer(a, "pointerover")
      expect(isWarm()).toBe(false)
    })

    it("keeps it open when a pill is entered within the 300 ms, whichever pill, and closes 300 ms after the last leave", async () => {
      await answerDay()
      const [a, b] = all(".ab-day-bar")
      await pointer(a, "pointerover")
      await pointer(a, "pointerout")
      await pass(200)
      await pointer(b, "pointerover")
      await pass(1000)
      expect(isOpen()).toBe(true)
      expect(isWarm()).toBe(true)
      await pointer(b, "pointerout")
      await pass(300)
      expect(isOpen()).toBe(false)
    })

    it("does not count a finger as a hover: a touch opens nothing and starts no timer", async () => {
      await answerDay()
      const [a] = all(".ab-day-bar")
      await pointer(a, "pointerover", "touch")
      expect(isOpen()).toBe(false)
      await pointer(a, "pointerout", "touch")
      await pass(1000)
      expect(isOpen()).toBe(false)
    })

    it("draws nothing again when the pointer moves: the marks are on the element, not in React state", async () => {
      await answerDay()
      const [a, b] = all(".ab-day-bar")
      const before = a.outerHTML
      await pointer(a, "pointerover")
      await pointer(a, "pointerout")
      await pointer(b, "pointerover")
      expect(a.outerHTML).toBe(before)
      expect(a.isConnected).toBe(true)
    })

    it("leaves no timer behind when the screen is taken away before the 300 ms are over", async () => {
      await answerDay()
      const [a] = all(".ab-day-bar")
      await pointer(a, "pointerover")
      await pointer(a, "pointerout")
      await unmount()
      await expect(pass(1000)).resolves.toBeUndefined()
    })
  })

  describe("the card in its three voices on the screen", () => {
    it("writes no line of a card that starts with a dot, and keeps every dot of a line behind a no-break space", async () => {
      await answerDay()
      for (const line of all(".ab-day-tip-d")) {
        const text = line.textContent ?? ""
        expect(text.trim().startsWith("\u00b7")).toBe(false)
        expect(text).not.toMatch(/ \u00b7/)
      }
      expect(all(".ab-day-tip-d").some((line) => (line.textContent ?? "").includes("\u00a0\u00b7 "))).toBe(true)
    })

    it("has the title in the learn card and none in the card of a plain pill, and the lines in the order of the model", async () => {
      await answerDay()
      const bars = all(".ab-day-bar")
      const m = model()
      expect(bars[0].querySelector(".ab-day-tip-t")?.textContent).toBe(m.bars[0].card.title)
      expect(bars[2].querySelector(".ab-day-tip-t")).toBeNull()
      expect(bars[2].querySelector(".ab-day-tip-k")?.textContent).toBe("STUDY")
      expect([...bars[0].querySelectorAll(".ab-day-tip-d")].map((line) => line.textContent)).toEqual(m.bars[0].card.lines)
      // The pause of the first pill is told in its card.
      expect(m.bars[0].card.lines.join(" ")).toContain("Paused 5 min")
    })
  })

  describe("the pauses as half black, half white marks under the pills (13 Dec, the owner; they replace the cuts)", () => {
    it("draws one mark for a pause of 2 minutes or more, in the place the model gives, and none for the short one", async () => {
      await answerDay()
      const marks = all(".ab-day-pause")
      const expected = model().pauses
      // The first session has a pause of 4 minutes and one of 1 minute: only the first one is a mark.
      expect(expected).toHaveLength(1)
      expect(marks).toHaveLength(1)
      expect(marks[0].style.left).toBe(expected[0].leftPercent + "%")
      expect(marks[0].getAttribute("data-minutes")).toBe("4")
      expect(marks[0].style.getPropertyValue("--i")).toBe(String(expected[0].place))
    })

    it("draws no cut inside any pill any more", async () => {
      await answerDay()
      expect(all(".ab-day-cut")).toHaveLength(0)
      expect(all(".ab-day-bar .ab-day-pause")).toHaveLength(0)
    })

    it("puts the mark on the track beside the pills and not inside one, so the grow of a pill never stretches it", async () => {
      await answerDay()
      expect(all(".ab-day-pause")[0].parentElement).toBe(track())
    })

    it("keeps the marks out of a screen reader (the name of the pill already says Paused N min) and out of the way of the touch", async () => {
      await answerDay()
      expect(all(".ab-day-pause")[0].getAttribute("aria-hidden")).toBe("true")
      expect(css()).toMatch(/\.ab-day-pause \{[^}]*pointer-events: none;/)
    })

    it("draws the mark on a plain timer pill too, and not on a pill that had no pause", async () => {
      await show()
      const sessions = [session("07:00", 40, "STUDY", { pauses: [pause("07:15", "07:20")] }), session("09:00", 30, "STUDY")]
      await answer({ sessions, score: score({ sessions: 2, shortSessions: 0, longestStretchMinutes: 40 }) })
      expect(all(".ab-day-pause")).toHaveLength(1)
      expect(all(".ab-day-bar")[0].hasAttribute("data-learn")).toBe(false)
      expect(all(".ab-day-pause")[0].getAttribute("data-minutes")).toBe("5")
    })

    it("is in the Key of a day that has one, also a day with only plain pills, and the Key then has only that line", async () => {
      await show()
      const sessions = [session("07:00", 40, "STUDY", { pauses: [pause("07:15", "07:20")] }), session("09:00", 30, "STUDY")]
      await answer({ sessions, score: score({ sessions: 2, shortSessions: 0, longestStretchMinutes: 40 }) })
      expect(keyButton()).not.toBeNull()
      expect(all("#ab-day-key > span").map((item) => item.textContent)).toEqual(["Half black, half white is a pause"])
      expect(all("#ab-day-key .ab-day-sample")).toHaveLength(0)
      expect(all("#ab-day-key .ab-day-pause-sample")).toHaveLength(1)
    })

    it("is not in the Key of a day with learn pills and no pause", async () => {
      await show()
      const sessions = [session("07:00", 40, null, { learn: learn("item:PY-2", "own") }), session("09:00", 30, "STUDY")]
      await answer({ sessions, score: score({ sessions: 2, shortSessions: 0, longestStretchMinutes: 40 }) })
      expect(all("#ab-day-key > span").map((item) => item.textContent)).not.toContain("Half black, half white is a pause")
      expect(all("#ab-day-key .ab-day-pause-sample")).toHaveLength(0)
    })
  })

  describe("a pause at the very end of a session is a dim tail, not a cut (the owner's call of 7 Dec)", () => {
    const TAIL_SESSIONS = [
      session("07:00", 40, "STUDY", { pauses: [pause("07:30", "07:40")] }),
      session("09:00", 40, "STUDY", { pauses: [pause("09:10", "09:14"), pause("09:34", "09:40")] }),
      session("11:00", 40, "STUDY"),
    ]
    const tailDay = async () => {
      await show()
      await answer({ sessions: TAIL_SESSIONS, score: score({ sessions: 3, shortSessions: 0, longestStretchMinutes: 40 }) })
    }
    const tailModel = () => buildDayView({ day: DAY, sessions: TAIL_SESSIONS, score: score({ sessions: 3, shortSessions: 0, longestStretchMinutes: 40 }), deviceZone: KOLKATA, axisMode: "zoom" })

    it("draws the tail with the width the model gives and no mark for it, and a mark where the pause is in the middle", async () => {
      await tailDay()
      const [first, second, third] = all(".ab-day-bar")
      const expected = tailModel().bars
      expect(expected[0].tail).not.toBeNull()
      // Only the pause in the middle of the second session has a mark; the pauses that run to the end are tails.
      expect(tailModel().pauses.map((mark) => mark.place)).toEqual([1])
      expect(all(".ab-day-pause")).toHaveLength(1)
      expect(all(".ab-day-cut")).toHaveLength(0)
      const tails = [...first.querySelectorAll<HTMLElement>(".ab-day-tail")]
      expect(tails).toHaveLength(1)
      expect(tails[0].style.getPropertyValue("--ab-day-tail")).toBe((expected[0].tail?.widthPercent ?? 0) + "%")
      expect(second.querySelectorAll(".ab-day-tail")).toHaveLength(1)
      expect(third.querySelector(".ab-day-cuts")).toBeNull()
    })

    it("keeps the tail in the box of the cuts, so a screen reader and the touch pass it by", async () => {
      await tailDay()
      const tail = all(".ab-day-bar")[0].querySelector(".ab-day-tail")
      expect(tail?.parentElement?.className).toBe("ab-day-cuts")
      expect(tail?.parentElement?.getAttribute("aria-hidden")).toBe("true")
    })

    it("gives a pill the name of before with Paused N min after it when the session had pauses, and no extra words when it had none", async () => {
      await tailDay()
      const names = all(".ab-day-bar").map((bar) => bar.getAttribute("aria-label"))
      const bars = tailModel().bars
      expect(names[0]).toBe("40 minutes, 07:00 to 07:40 \u00b7 STUDY \u00b7 " + bars[0].quality + " \u00b7 Paused 10 min")
      expect(names[1]).toBe("40 minutes, 09:00 to 09:40 \u00b7 STUDY \u00b7 " + bars[1].quality + " \u00b7 Paused 10 min")
      expect(names[2]).toBe("40 minutes, 11:00 to 11:40 \u00b7 STUDY \u00b7 " + bars[2].quality)
    })

    it("still says the length of the pause in the hover card, which stays hidden from a screen reader", async () => {
      await tailDay()
      const tip = all(".ab-day-bar")[0].querySelector(".ab-day-tip")
      expect(tip?.getAttribute("aria-hidden")).toBe("true")
      expect([...(tip?.querySelectorAll(".ab-day-tip-d") ?? [])].map((line) => line.textContent)).toContain("Paused 10 min")
    })
  })

  describe("the bracket of the longest stretch", () => {
    it("is drawn over the pill that has it, with the number of the sentence, and hidden from a screen reader", async () => {
      await answerDay()
      const brackets = all(".ab-day-bracket")
      expect(brackets).toHaveLength(1)
      const m = model()
      expect(m.longest).toHaveLength(1)
      expect(brackets[0].querySelector("b")?.textContent).toBe("55")
      expect(q(".ab-day-sentence")?.textContent).toContain("ran 55")
      expect(brackets[0].style.left).toBe(m.longest[0].leftPercent + "%")
      expect(brackets[0].style.width).toBe(m.longest[0].widthPercent + "%")
      expect(brackets[0].getAttribute("aria-hidden")).toBe("true")
    })

    it("comes in with the pill it belongs to (the same place in the order)", async () => {
      await answerDay()
      expect(all(".ab-day-bracket")[0].style.getPropertyValue("--i")).toBe("1")
      expect(all(".ab-day-bar")[1].style.getPropertyValue("--i")).toBe("1")
    })

    it("is not drawn for a day with one pill", async () => {
      await show()
      await answer({ sessions: [session("09:00", 50, "STUDY")], score: score({ sessions: 1, longestStretchMinutes: 50 }) })
      expect(all(".ab-day-bracket")).toHaveLength(0)
    })

    it("is written in the css: hidden while a card is open or the keyboard is on a pill, and out of the way of the touch", () => {
      const text = css()
      expect(text).toMatch(/\.ab-day-track\[data-open\] \.ab-day-bracket-in,\s*\.ab-day-track:has\(\.ab-day-bar:focus-visible\) \.ab-day-bracket-in \{\s*opacity: 0;/)
      expect(text).toMatch(/\.ab-day-bracket \{[^}]*pointer-events: none;/)
      expect(text).toMatch(/\.ab-day-bracket\[data-fits="false"\] \{\s*visibility: hidden;/)
    })
  })

  describe("the Key", () => {
    const WORDS = ["A notch is an item", "A double edge is a gate", "An open ring is a source with no item", "Hollow is a review or a redo", "Blue is Coursera", "Half black, half white is a pause"]

    it("has a button next to Full day on a day with a learn pill, closed at first, with its words ready under it", async () => {
      await answerDay()
      const button = keyButton()
      expect(button).not.toBeNull()
      expect(button?.getAttribute("aria-expanded")).toBe("false")
      expect(button?.getAttribute("aria-controls")).toBe("ab-day-key")
      expect(q("#ab-day-key")?.hasAttribute("hidden")).toBe(true)
      expect(all("#ab-day-key > span").map((item) => item.textContent)).toEqual(WORDS)
      expect(all(".ab-day-axisrow button").map((item) => item.textContent)).toEqual(["Key", "Full day"])
    })

    it("has neither the button nor the line on a day with only plain pills", async () => {
      await show()
      await answer()
      expect(keyButton()).toBeNull()
      expect(q("#ab-day-key")).toBeNull()
      expect(all(".ab-day-axisrow button").map((item) => item.textContent)).not.toContain("Key")
    })

    it("opens and closes with its button, and says so with aria-expanded", async () => {
      await answerDay()
      await click(keyButton())
      expect(keyButton()?.getAttribute("aria-expanded")).toBe("true")
      expect(q("#ab-day-key")?.hasAttribute("hidden")).toBe(false)
      await click(keyButton())
      expect(keyButton()?.getAttribute("aria-expanded")).toBe("false")
      expect(q("#ab-day-key")?.hasAttribute("hidden")).toBe(true)
    })

    it("draws its samples with the attributes of a learn pill, so the same css draws them", async () => {
      await answerDay()
      const samples = all(".ab-day-sample")
      expect(samples.map((sample) => sample.dataset.learn)).toEqual(["own", "own", "own", "own", "coursera"])
      expect(samples.map((sample) => sample.dataset.mark)).toEqual(["item", "gate", "source", "item", undefined])
      expect(samples.map((sample) => sample.dataset.again)).toEqual([undefined, undefined, undefined, "true", undefined])
      expect(samples.every((sample) => sample.querySelectorAll(".ab-day-fill").length === 1)).toBe(true)
      expect(samples.every((sample) => sample.getAttribute("aria-hidden") === "true")).toBe(true)
      expect(samples[0].style.getPropertyValue("--ab-day-sub")).toBe("#dfbefd")
      expect(samples[2].style.getPropertyValue("--ab-day-sub")).toBe("#cfc8bf")
    })

    it("stays open when another day is chosen", async () => {
      await answerDay()
      await click(keyButton())
      const tuesday = all(".ab-day-chip").find((chip) => chip.getAttribute("aria-label") === "Tuesday") as HTMLElement
      await click(tuesday)
      await answer({ index: 1, sessions: SESSIONS, score: score({ day: "2026-10-20", sessions: 4, longestStretchMinutes: 55 }) })
      expect(keyButton()?.getAttribute("aria-expanded")).toBe("true")
      expect(q("#ab-day-key")?.hasAttribute("hidden")).toBe(false)
    })

    it("is reached by Tab like the other buttons (the screen takes Tab round inside itself)", async () => {
      await answerDay()
      const button = keyButton() as HTMLElement
      button.focus()
      expect(document.activeElement).toBe(button)
      const buttons = all("button:not(:disabled)")
      expect(buttons).toContain(button)
    })

    it("is written in the css: not drawn at all when closed, and a fade of 200 ms when it opens", () => {
      const text = css()
      expect(text).toMatch(/\.ab-day-key\[hidden\] \{\s*display: none;/)
      expect(text).toMatch(/\.ab-day-key \{[^}]*animation: ab-day-keyin 200ms cubic-bezier\(0\.23, 1, 0\.32, 1\);/)
      expect(text).toMatch(/@keyframes ab-day-keyin \{\s*from \{\s*opacity: 0;/)
    })

    it("draws every sample with the same rules as a pill: each rule of the marks has the sample next to the pill in its selector", () => {
      const text = css()
      for (const pair of [
        ['.ab-day-bar[data-learn]::after', '.ab-day-sample[data-learn]::after'],
        ['.ab-day-bar[data-mark="gate"]::after', '.ab-day-sample[data-mark="gate"]::after'],
        ['.ab-day-bar[data-mark="source"]::after', '.ab-day-sample[data-mark="source"]::after'],
        ['.ab-day-bar[data-again="true"]:not([data-mark="source"])::after', '.ab-day-sample[data-again="true"]:not([data-mark="source"])::after'],
        ['.ab-day-bar[data-again="true"][data-mark="gate"]::after', '.ab-day-sample[data-again="true"][data-mark="gate"]::after'],
        ['.ab-day-bar[data-learn="coursera"] .ab-day-fill', '.ab-day-sample[data-learn="coursera"] .ab-day-fill'],
        ['.ab-day-bar[data-learn="mix"] .ab-day-fill', '.ab-day-sample[data-learn="mix"] .ab-day-fill'],
      ]) {
        expect(text).toContain(pair[0] + ",\n" + pair[1] + " {")
      }
    })
  })

  describe("measured on the screen", () => {
    const TRACK = 358
    const TIP = 300
    const VIEWPORT = 390
    const LEFT = 16
    let spies: { mockRestore: () => void }[] = []
    let tipWidth = TIP

    beforeEach(() => {
      tipWidth = TIP
      spies = [
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
          const isTrack = this.classList.contains("ab-day-track")
          const width = isTrack ? TRACK : 0
          const left = isTrack ? LEFT : 0
          return { left, right: left + width, width, top: 0, bottom: 0, height: 0, x: left, y: 0, toJSON: () => ({}) } as DOMRect
        }),
        vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
          if (this.classList.contains("ab-day-tip")) return tipWidth
          if (this.classList.contains("ab-day-bar")) return Math.max(14, (TRACK * parseFloat(this.style.width)) / 100)
          return 0
        }),
        vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
          return this.classList.contains("ab-day-bar") ? (TRACK * parseFloat(this.style.left)) / 100 : 0
        }),
      ]
      Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: VIEWPORT })
    })
    afterEach(() => {
      spies.forEach((spy) => spy.mockRestore())
      delete (document.documentElement as { clientWidth?: number }).clientWidth
      delete (document as { fonts?: unknown }).fonts
    })

    const own = (bar: HTMLElement) => (TRACK * parseFloat(bar.style.width)) / 100
    const edgeOf = (bar: HTMLElement) => {
      const left = LEFT + (TRACK * parseFloat(bar.style.left)) / 100
      const barWidth = Math.max(14, own(bar))
      const side = bar.dataset.tip
      return side === "start" ? left : side === "end" ? left + barWidth - tipWidth : left + barWidth / 2 - tipWidth / 2
    }
    const nudgeOf = (bar: HTMLElement) => parseFloat(bar.querySelector<HTMLElement>(".ab-day-tip")?.style.getPropertyValue("--ab-day-nx") ?? "NaN")

    it("keeps every card at least 8 px inside the screen, and moves the ones that were not", async () => {
      await answerDay()
      const bars = all(".ab-day-bar")
      const nudges = bars.map(nudgeOf)
      expect(nudges.every((n) => Number.isFinite(n))).toBe(true)
      expect(nudges.some((n) => n !== 0)).toBe(true)
      bars.forEach((bar, i) => {
        const left = edgeOf(bar) + nudges[i]
        expect(left).toBeGreaterThanOrEqual(8 - 0.001)
        expect(left + tipWidth).toBeLessThanOrEqual(VIEWPORT - 8 + 0.001)
      })
    })

    it("works the cards out again when the fonts arrive (the words change their size)", async () => {
      let arrive: () => void = () => {}
      ;(document as unknown as { fonts: { ready: Promise<void> } }).fonts = { ready: new Promise<void>((resolve) => (arrive = resolve)) }
      tipWidth = 100
      await answerDay()
      const bars = all(".ab-day-bar")
      const before = bars.map(nudgeOf)
      tipWidth = 330
      await act(async () => {
        arrive()
        await Promise.resolve()
      })
      const after = bars.map(nudgeOf)
      expect(after).not.toEqual(before)
      bars.forEach((bar, i) => {
        const left = edgeOf(bar) + after[i]
        expect(left).toBeGreaterThanOrEqual(8 - 0.001)
        expect(left + tipWidth).toBeLessThanOrEqual(VIEWPORT - 8 + 0.001)
      })
    })

    it("marks a pill narrower than its 14 px minimum as a sliver and moves it so it is centred on its time", async () => {
      await answerDay()
      const bars = all(".ab-day-bar")
      const flags = bars.map((bar) => bar.dataset.narrow)
      expect(own(bars[3])).toBeLessThan(14)
      expect(flags).toEqual(["false", "false", "false", "true"])
      const shift = parseFloat(bars[3].style.getPropertyValue("--ab-day-shift"))
      expect(shift).toBeCloseTo(-(14 - own(bars[3])) / 2, 5)
      expect(shift).toBeLessThan(0)
      expect(bars.slice(0, 3).map((bar) => bar.style.getPropertyValue("--ab-day-shift"))).toEqual(["0px", "0px", "0px"])
    })

    it("shows the cuts only on a pill 24 px wide or more", async () => {
      await answerDay()
      const bars = all(".ab-day-bar")
      // On the zoomed axis (06 to 15) the four pills are about 26.5, 36.5, 19.9 and 4 px wide.
      expect(bars.map((bar) => own(bar) >= 24)).toEqual([true, true, false, false])
      expect(bars.map((bar) => bar.dataset.cuts)).toEqual(["on", "on", "off", "off"])
    })

    it("hides the bracket over a pill that is too narrow for it, and takes it back with the wider axis", async () => {
      await answerDay()
      expect(all(".ab-day-bracket").map((bracket) => bracket.dataset.fits)).toEqual(["true"])
      const bracketPill = all(".ab-day-bar")[1]
      expect(own(bracketPill)).toBeGreaterThanOrEqual(24)
      // The full axis makes every pill narrower; 55 minutes of 18 hours on 358 px is about 18 px.
      await click(q(".ab-day-full"))
      expect(own(all(".ab-day-bar")[1])).toBeLessThan(24)
      expect(all(".ab-day-bracket").map((bracket) => bracket.dataset.fits)).toEqual(["false"])
      await click(q(".ab-day-full"))
      expect(all(".ab-day-bracket").map((bracket) => bracket.dataset.fits)).toEqual(["true"])
    })

    it("works the pills out again for the axis that is shown: on the full axis (06 to 24) the pills are 13.3, 18.2, 9.9 and 2 px wide", async () => {
      await answerDay()
      expect(all(".ab-day-bar").map((bar) => bar.dataset.narrow)).toEqual(["false", "false", "false", "true"])
      await click(q(".ab-day-full"))
      const bars = all(".ab-day-bar")
      expect(bars.map((bar) => own(bar) < 14)).toEqual([true, false, true, true])
      expect(bars.map((bar) => bar.dataset.narrow)).toEqual(["true", "false", "true", "true"])
      expect(bars.map((bar) => bar.dataset.cuts)).toEqual(["off", "off", "off", "off"])
      // Every sliver is centred on its own time.
      bars.forEach((bar) => {
        const expected = own(bar) < 14 ? -(14 - own(bar)) / 2 : 0
        expect(parseFloat(bar.style.getPropertyValue("--ab-day-shift"))).toBeCloseTo(expected, 5)
      })
      await click(q(".ab-day-full"))
      expect(all(".ab-day-bar").map((bar) => bar.dataset.narrow)).toEqual(["false", "false", "false", "true"])
    })
  })

  describe("a screen that is not laid out", () => {
    it("keeps everything as drawn: no sliver, no hidden cut, no hidden bracket, no move of a card", async () => {
      await answerDay()
      const bars = all(".ab-day-bar")
      expect(bars.map((bar) => bar.dataset.narrow)).toEqual([undefined, undefined, undefined, undefined])
      expect(bars.map((bar) => bar.dataset.cuts)).toEqual([undefined, undefined, undefined, undefined])
      expect(bars.map((bar) => bar.querySelector<HTMLElement>(".ab-day-tip")?.style.getPropertyValue("--ab-day-nx"))).toEqual(["0px", "0px", "0px", "0px"])
      expect(all(".ab-day-bracket").map((bracket) => bracket.dataset.fits)).toEqual(["true"])
    })
  })

  describe("written in the css", () => {
    const block = (start: string) => {
      const at = css().indexOf(start + " {")
      expect(at).toBeGreaterThan(-1)
      return css().slice(at, css().indexOf("}", at) + 1)
    }

    it("has the card fade and rise over 150 ms with the strong ease-out, and no motion at all for a warm card", () => {
      const tip = block(".ab-day-tip")
      expect(tip).toContain("--ab-day-ease: cubic-bezier(0.23, 1, 0.32, 1);")
      expect(tip).toContain("transform: translateY(4px);")
      expect(tip).toMatch(/opacity 150ms var\(--ab-day-ease\),\s*transform 150ms var\(--ab-day-ease\)/)
      expect(block(".ab-day-track[data-warm] .ab-day-tip")).toContain("transition: none;")
    })

    it("shows the card on hover and on keyboard focus only, with no motion left on it", () => {
      const text = css()
      expect(text).toMatch(/\.ab-day-bar:focus-visible \.ab-day-tip \{[^}]*opacity: 1;[^}]*visibility: visible;[^}]*transform: none;/)
      expect(text).toMatch(/@media \(hover: hover\) \{[^@]*\.ab-day-bar:hover \.ab-day-tip \{[^}]*opacity: 1;[^}]*transform: none;/)
    })

    it("has the card with opacity only for reduced motion, and nothing moving at lite level 2", () => {
      const text = css()
      expect(text).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.ab-day-tip \{\s*transform: none;\s*transition:\s*opacity 150ms linear,/)
      expect(block('.ab-day[data-lite-level="2"] .ab-day-tip')).toMatch(/transform: none;\s*transition: none;/)
    })

    it("keeps the 14 px minimum of a pill that the model and the screen call a sliver", () => {
      expect(block(".ab-day-bar")).toContain("min-width: 14px;")
    })

    it("lifts a sliver above its neighbours, below a hovered or focused pill, and does not widen its touch area sideways", () => {
      const text = css()
      const sliver = block('.ab-day-bar[data-narrow="true"]')
      expect(sliver).toContain("z-index: 2;")
      expect(sliver).toContain("margin-left: var(--ab-day-shift, 0px);")
      expect(sliver).toContain("box-shadow: 0 0 0 2px #000;")
      expect(block('.ab-day-bar[data-narrow="true"]::before')).toContain("inset: -15px 0;")
      // Same weight as the hover and focus rules, so the one that comes later wins: the sliver must come first.
      expect(text.indexOf('.ab-day-bar[data-narrow="true"] {')).toBeLessThan(text.indexOf(".ab-day-bar:focus-visible {\n  z-index: 6;"))
      expect(text.indexOf('.ab-day-bar[data-narrow="true"] {')).toBeLessThan(text.indexOf(".ab-day-bar:hover {\n    z-index: 6;"))
      // A sliver comes after the rule that takes the shadow off a learn pill, or its edge would be lost.
      expect(text.indexOf('.ab-day-bar[data-narrow="true"] {')).toBeGreaterThan(text.indexOf(".ab-day-bar[data-learn],\n.ab-day-sample[data-learn] {"))
    })

    it("has the box of the tail clipped to the round ends of the pill and gone on a pill that is too narrow, and no rule left for the old cuts", () => {
      expect(block(".ab-day-cuts")).toMatch(/overflow: hidden;/)
      expect(block('.ab-day-bar[data-cuts="off"] .ab-day-cuts')).toContain("display: none;")
      expect(css()).not.toContain(".ab-day-cut {")
    })

    it("has the pause mark round, black above and white below, with a thin light ring, and the Key sample drawn by the same rule", () => {
      const look = block(".ab-day-pausemark")
      expect(look).toContain("border-radius: 50%;")
      expect(look).toContain("background: linear-gradient(#000 50%, #fff 50%);")
      expect(look).toContain("border: 1px solid var(--ab-day-ink);")
      const place = block(".ab-day-pause")
      expect(place).toContain("position: absolute;")
      expect(place).toContain("top: 50px;")
      expect(place).toContain("pointer-events: none;")
      // The Key draws its sample with the class of the look, and the mark under a pill has it too.
      expect(readFileSync("src/components/OverviewDayView.tsx", "utf8")).toContain("ab-day-pause ab-day-pausemark")
      expect(readFileSync("src/components/OverviewDayView.tsx", "utf8")).toContain("ab-day-pausemark ab-day-pause-sample")
    })

    it("brings the mark in after its pill has grown, and shorter for a day chosen in the week row", () => {
      expect(css()).toMatch(/\.ab-day-sheet\[data-reveal="true"\] \.ab-day-pause \{[^}]*animation-delay: calc\(1100ms \+ var\(--i, 0\) \* 220ms\);/)
      expect(css()).toMatch(/\.ab-day-track\[data-again="true"\] \.ab-day-pause \{[^}]*animation-delay: calc\(450ms \+ var\(--i, 0\) \* 70ms\);/)
    })

    it("has the marks of a learn pill thicker than the first ones (13 Dec: 3 px lines, a 6 px step for the double edge, an 8 px ring)", () => {
      const notch = block('.ab-day-bar[data-learn]::after,\n.ab-day-sample[data-learn]::after')
      expect(notch).toContain("width: 3px;")
      expect(notch).toContain("top: 2px;")
      expect(notch).toContain("bottom: 2px;")
      expect(block('.ab-day-bar[data-mark="gate"]::after,\n.ab-day-sample[data-mark="gate"]::after')).toContain("box-shadow: 6px 0 0 #000;")
      const ring = block('.ab-day-bar[data-mark="source"]::after,\n.ab-day-sample[data-mark="source"]::after')
      expect(ring).toContain("width: 8px;")
      expect(ring).toContain("height: 8px;")
    })

    it("has the tail dimmed, as long as its pause but never under 3 px, ending at the end of the pill, with no hard edge of its own", () => {
      const tail = block(".ab-day-tail")
      expect(tail).toContain("right: 0;")
      expect(tail).toContain("width: max(3px, var(--ab-day-tail, 0%));")
      expect(tail).toMatch(/background: rgba\(0, 0, 0, 0\.\d+\);/)
      expect(tail).not.toMatch(/border|box-shadow|background: #000;/)
    })
  })
})
// AB:OVERVIEW.TESTS:END
