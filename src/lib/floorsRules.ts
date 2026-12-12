// AB:FLOORS.RULES:START
// The rules of Floors (DECISIONS_FLOORS.md: F1 to F12, and P1 to P4 as defaults). Pure functions: no screen, no database call,
// no clock. The date of "today" is always given by the caller, worked out with floorsToday (the project's one date helper).
// The tests are in src/lib/floorsRules.test.ts. Run them with: npm test
//
// THE SHAPE: a FloorsState holds the settings of the seven floors, every attempt, one result per closed day (written once, F10),
// the events (F12) and a few flags. Every function returns a NEW state and never changes the one it was given.
// The numbers of a day (its score, how many sessions, whether a session of it is still running) come from the day score and the
// timer, never from here: Floors only judges them (DECISIONS_FLOORS.md section 1).
// What is shared with the database: see CONNECTIONS.md C100, C101 and C102.
import { localDay } from "./timerMaths"

// The version of the day score formula that every closed day stores (DECISIONS_DAY_SCORE.md version 2: credited minutes).
export const FLOORS_FORMULA_VERSION = 2

// ---- Types ----
export type DayStatus = "hit" | "skip" | "miss" | "not_judged"
// What a floor needs to be judged. Name, colour and glyph are kept by the database for the screens and are not rules.
export type FloorSetting = { floor: number; target: number; days: number; skips: number }
// What Floors is given about ONE day when it closes it.
export type DayInput = { score: number; sessions: number; running: boolean; formulaVersion: number }
export type DayResult = {
  date: string
  score: number
  sessions: number
  formulaVersion: number
  status: DayStatus
  floor: number
  attemptId: number
}
export type FloorAttempt = {
  id: number
  floor: number
  startedOn: string
  // target, days and skips are copied from the settings when the attempt starts (F9)
  target: number
  days: number
  skips: number
  done: number
  skipsUsed: number
  endedOn: string | null
  endReason: "miss" | "cleared" | null
}
export type FloorEventType = "floor_cleared" | "attempt_reset" | "skip_used" | "day_corrected"
export type FloorEvent = {
  type: FloorEventType
  date: string
  floor: number
  attemptId: number
  data?: Record<string, unknown>
}
export type FloorsState = {
  settings: FloorSetting[]
  // the last one is the current attempt
  attempts: FloorAttempt[]
  // written once, in date order (F10)
  results: DayResult[]
  events: FloorEvent[]
  lastClosed: string
  // SKIP TODAY was pressed; it is applied when the day closes (F4, P2)
  pendingSkip: string | null
  // the current attempt is complete and Move Up is available (F6a)
  ready: boolean
  // floor 7 is cleared (F7)
  summit: boolean
  movedUpOn: string | null
  // the state as it was just before the last day closed, so that yesterday can be corrected (P1)
  beforeLastClose: FloorsState | null
}
export type SkipBlock = "not_climbing" | "not_started" | "not_caught_up" | "already" | "last_day" | "no_skips" | "after_skip"

// Move Up: the new floor starts today (F6d) or tomorrow (Packet 13H2: today is then stored as not judged).
export type StartOn = "today" | "tomorrow"
export type CorrectBlock = "not_yesterday" | "not_judged" | "no_sessions" | "after_move_up" | "not_caught_up"

// ---- Days (calendar days, written YYYY-MM-DD) ----
// F2: ONE date helper. A moment becomes a day with localDay of timerMaths.ts, in the device's time zone, never through UTC.
export function floorsToday(nowMs: number, timeZone: string): string {
  return localDay(nowMs, timeZone)
}

const DAY_SHAPE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const MS_PER_DAY = 86_400_000

// Calendar arithmetic on a day that has no time of day. Date.UTC is used only as a day counter, never to turn a moment
// into a day, so no time zone and no daylight saving can shift the result. A text that is not a real day throws.
function dayCount(day: string): number {
  if (typeof day !== "string" || !DAY_SHAPE.test(day)) throw new Error("BAD_DAY: " + String(day))
  const ms = Date.parse(day + "T00:00:00Z")
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== day) throw new Error("BAD_DAY: " + day)
  return Math.round(ms / MS_PER_DAY)
}

export function addDays(day: string, n: number): string {
  return new Date((dayCount(day) + n) * MS_PER_DAY).toISOString().slice(0, 10)
}

// The number of days from one day to the other (negative when "to" is before "from").
export function daysBetween(from: string, to: string): number {
  return dayCount(to) - dayCount(from)
}

// ---- The state ----
export function currentAttempt(s: FloorsState): FloorAttempt {
  const a = s.attempts[s.attempts.length - 1]
  if (!a) throw new Error("NO_ATTEMPT")
  return a
}

function settingFor(s: FloorsState, floor: number): FloorSetting {
  const f = s.settings.find((x) => x.floor === floor)
  if (!f) throw new Error("NO_SETTINGS_FOR_FLOOR: " + String(floor))
  return f
}

function newAttempt(s: FloorsState, floor: number, startedOn: string): FloorAttempt {
  const f = settingFor(s, floor)
  const id = s.attempts.length + 1
  return {
    id,
    floor,
    startedOn,
    target: f.target,
    days: f.days,
    skips: f.skips,
    done: 0,
    skipsUsed: 0,
    endedOn: null,
    endReason: null,
  }
}

// P4: Floors v2 starts at floor 1, day 1, on the day it goes live; days before are not judged. startFloor is for the tests.
export function createFloorsState(settings: FloorSetting[], firstDay: string, startFloor = 1): FloorsState {
  const s: FloorsState = {
    settings,
    attempts: [],
    results: [],
    events: [],
    lastClosed: addDays(firstDay, -1),
    pendingSkip: null,
    ready: false,
    summit: false,
    movedUpOn: null,
    beforeLastClose: null,
  }
  return { ...s, attempts: [newAttempt(s, startFloor, firstDay)] }
}

// F9: only the settings change; the current attempt keeps the copy it started with and past records are never touched.
export function setFloorSetting(
  s: FloorsState,
  floor: number,
  patch: Partial<Omit<FloorSetting, "floor">>,
): FloorsState {
  return { ...s, settings: s.settings.map((f) => (f.floor === floor ? { ...f, ...patch } : f)) }
}

function topFloor(s: FloorsState): number {
  return Math.max(...s.settings.map((f) => f.floor))
}

// ---- Closing one day (F1, F3, F4, F5, F6c, F7) ----
function closeOne(s: FloorsState, date: string, input: DayInput): FloorsState {
  const snapshot: FloorsState = { ...s, beforeLastClose: null }
  const cur = currentAttempt(s)
  const base = { date, score: input.score, sessions: input.sessions, formulaVersion: input.formulaVersion }
  if (s.ready || s.summit || date < cur.startedOn) {
    // F6c and F7: a day that waits for Move Up, or comes after the summit, is stored as not judged; so is a day before the attempt starts (Move Up with START TOMORROW)
    const waiting: DayResult = { ...base, status: "not_judged", floor: cur.floor, attemptId: cur.id }
    return { ...s, results: [...s.results, waiting], lastClosed: date, pendingSkip: null, beforeLastClose: snapshot }
  }
  const skipPressed = s.pendingSkip === date
  const status: DayStatus =
    input.sessions > 0 && input.score >= cur.target
      ? "hit" // P2: reaching the target wins over a pressed skip
      : skipPressed
        ? "skip"
        : "miss"
  const result: DayResult = { ...base, status, floor: cur.floor, attemptId: cur.id }
  let attempts = s.attempts.slice(0, -1)
  let events = s.events
  let ready = false
  let summit = false
  if (status === "miss") {
    attempts = [...attempts, { ...cur, endedOn: date, endReason: "miss" }]
    // F5: an attempt that ends in a miss before it had any hit or skip day is not counted again
    if (cur.done > 0) events = [...events, { type: "attempt_reset", date, floor: cur.floor, attemptId: cur.id }]
    const next = newAttempt({ ...s, attempts }, cur.floor, addDays(date, 1)) // F3: day 1 again, the next day
    attempts = [...attempts, next]
  } else {
    const updated: FloorAttempt = {
      ...cur,
      done: cur.done + 1,
      skipsUsed: cur.skipsUsed + (status === "skip" ? 1 : 0),
    }
    if (status === "skip") events = [...events, { type: "skip_used", date, floor: cur.floor, attemptId: cur.id }]
    if (updated.done === updated.days) {
      updated.endedOn = date
      updated.endReason = "cleared"
      if (cur.floor === topFloor(s)) {
        summit = true // F7: no Move Up after the top floor
        events = [
          ...events,
          { type: "floor_cleared", date, floor: cur.floor, attemptId: cur.id, data: { lastDay: date } },
        ]
      } else {
        ready = true // F6a
      }
    }
    attempts = [...attempts, updated]
  }
  return {
    ...s,
    attempts,
    events,
    ready,
    summit,
    results: [...s.results, result],
    lastClosed: date,
    pendingSkip: null,
    beforeLastClose: snapshot,
  }
}

// ---- Catch-up close on app open (F11, F2) ----
// The days that are not closed yet: from the day after the last closed day through yesterday. Today is never in the list.
export function unclosedDays(s: FloorsState, today: string): string[] {
  const days: string[] = []
  for (let d = addDays(s.lastClosed, 1); d < today; d = addDays(d, 1)) days.push(d)
  return days
}

// Closes those days, in order. It stops at the first day that still has a running session (F2). Run twice it changes nothing:
// the second call finds no unclosed day and returns the same state.
export function catchUpClose(
  s: FloorsState,
  today: string,
  getDay: (date: string) => DayInput,
): { state: FloorsState; closed: DayResult[] } {
  let st = s
  const before = s.results.length
  for (const d of unclosedDays(s, today)) {
    const input = getDay(d)
    if (input.running) break // never close a day while a session from it is running
    st = closeOne(st, d, input)
  }
  return { state: st, closed: st.results.slice(before) }
}

// P3: the away sheet shows only if the catch-up closed a miss, or two or more judged days.
export function showAwaySheet(closed: DayResult[]): boolean {
  const judged = closed.filter((r) => r.status !== "not_judged")
  return judged.length >= 2 || judged.some((r) => r.status === "miss")
}

// ---- SKIP TODAY (F4) ----
// null means the skip is allowed. Otherwise the reason. Only last_day, after_skip and no_skips have words on the screen.
export function skipBlock(s: FloorsState, today: string): SkipBlock | null {
  if (s.ready || s.summit) return "not_climbing"
  if (s.lastClosed !== addDays(today, -1)) return "not_caught_up"
  if (today < currentAttempt(s).startedOn) return "not_started"
  if (s.pendingSkip === today) return "already"
  const cur = currentAttempt(s)
  if (cur.done + 1 === cur.days) return "last_day"
  if (cur.skipsUsed >= cur.skips) return "no_skips"
  const prev = s.results[s.results.length - 1]
  if (prev && prev.attemptId === cur.id && prev.status === "skip") return "after_skip"
  return null
}

export function pressSkip(s: FloorsState, today: string): { state: FloorsState; blocked: SkipBlock | null } {
  const blocked = skipBlock(s, today)
  return blocked ? { state: s, blocked } : { state: { ...s, pendingSkip: today }, blocked: null }
}

// ---- Move Up (F6) ----
// fromFloor is the floor the screen showed. A second press, or a press from a second device with the same view, finds the
// floor already changed and does nothing (F6e).
export function pressMoveUp(s: FloorsState, today: string, fromFloor: number, startOn: StartOn = "today"): FloorsState {
  const cur = currentAttempt(s)
  if (!s.ready || cur.floor !== fromFloor || s.lastClosed !== addDays(today, -1)) return s
  const cleared: FloorEvent = {
    type: "floor_cleared",
    date: today,
    floor: cur.floor,
    attemptId: cur.id,
    data: { lastDay: cur.endedOn },
  }
  const next = newAttempt(s, cur.floor + 1, startOn === "tomorrow" ? addDays(today, 1) : today) // F6d: the day Move Up is pressed is day 1, unless the owner chose START TOMORROW
  return {
    ...s,
    attempts: [...s.attempts, next],
    events: [...s.events, cleared],
    ready: false,
    movedUpOn: today,
    pendingSkip: null,
  }
}

// ---- Correct a day (F8, P1) ----
// Only yesterday, until today closes; only a judged day that has sessions; not after Move Up was pressed today. The day is
// closed again from the state taken just before it first closed: the events its first close wrote are replaced, earlier
// corrections are kept, and today's skip is cancelled. Nothing calls this until a way to fix a session exists (Packet 13K).
export function correctBlock(s: FloorsState, date: string, today: string): CorrectBlock | null {
  if (s.lastClosed !== addDays(today, -1)) return "not_caught_up"
  if (date !== s.lastClosed || !s.beforeLastClose) return "not_yesterday"
  const r = s.results[s.results.length - 1]
  if (!r || r.status === "not_judged") return "not_judged"
  if (r.sessions === 0) return "no_sessions"
  if (s.movedUpOn === today) return "after_move_up"
  return null
}

export function correctDay(
  s: FloorsState,
  date: string,
  today: string,
  fixed: DayInput,
  reason: string,
): { state: FloorsState; blocked: CorrectBlock | null } {
  const blocked = correctBlock(s, date, today)
  if (blocked || !s.beforeLastClose || fixed.sessions === 0) return { state: s, blocked: blocked ?? "no_sessions" }
  const base = s.beforeLastClose
  const old = s.results[s.results.length - 1] as DayResult
  const redone = closeOne(base, date, fixed)
  const earlier = s.events.slice(base.events.length).filter((e) => e.type === "day_corrected")
  const corrected: FloorEvent = {
    type: "day_corrected",
    date,
    floor: old.floor,
    attemptId: old.attemptId,
    data: { oldScore: old.score, newScore: fixed.score, oldStatus: old.status, reason },
  }
  return {
    state: { ...redone, events: [...redone.events, ...earlier, corrected], pendingSkip: null },
    blocked: null,
  }
}

// ---- Read helpers for the screens ----
// The day of the current attempt that today will be (the day after the days done so far).
export function attemptDayNumber(s: FloorsState): number {
  return currentAttempt(s).done + 1
}

export function resetCount(s: FloorsState): number {
  return s.events.filter((e) => e.type === "attempt_reset").length
}
// AB:FLOORS.RULES:END
