import {
  FloorsError,
  floorsApply,
  floorsChange,
  floorsLoad,
  floorsSetGoodFrom,
  floorsSetSetting,
  floorsStart,
  type ApplyReply,
  type FloorsChange,
  type FloorsLoaded,
} from "@/lib/floorsApi"
import {
  FLOORS_FORMULA_VERSION,
  addDays,
  catchUpClose,
  floorsToday,
  pressMoveUp,
  pressSkip,
  showAwaySheet,
  unclosedDays,
  type DayInput,
  type DayResult,
  type FloorsState,
  type SkipBlock,
  type StartOn,
} from "@/lib/floorsRules"
import { deviceTimeZone, timerDayScore, timerState, type DayScore } from "@/lib/timerApi"
import { localDay, parseServerTimeMs, type TimerRow } from "@/lib/timerMaths"

// AB:FLOORS.SYNC:START
// What the app does with Floors, in this order: read the state, close every unclosed day through yesterday (the catch-up close, F11), and then, when the person
// asks, press SKIP TODAY, press Move Up or change a setting. The RULES are in floorsRules.ts and the CALLS in floorsApi.ts; this file only joins them.
// Everything outside the rules (the database, the timer, the clock) comes in through FloorsPorts, so the tests give it a fake database and a second device.
// What is tied to the database and the timer: see CONNECTIONS.md C104 and C105. The tests are in src/lib/floorsSync.test.ts.
//
// Rules of this file:
// - The database is the only truth. Every action reads the state again first (openFloors), so a screen that is out of date never decides anything.
// - A change is worked out with the rules from the state that was read, and sent with that state's version. When another device was first the database answers
//   STALE, the state is read again and the change is worked out again (the rules then see what the other device did: a second Move Up finds the floor
//   already changed and does nothing). More than MAX_STALE_ROUNDS of STALE in one action is the error STALE.
// - A day closes only when no session that started on it is still running (F2). The day of a session is the local day it started on, in its own time zone.
//   That session also holds back the days after its day (days close in order). A session of a day that is closed already (a timer left running from before
//   Floors began, or from a day that closed) holds nothing back: it can add nothing to a day that Floors still has to close.
// - The days are closed in chunks of CATCH_UP_CHUNK_DAYS. Each chunk is one transaction, so a long gap keeps what it has closed when the connection drops.
// - Nothing here starts Floors by itself: startFloors is called by a screen only (Packet 13D), so that day 1 never begins unseen.

export const CATCH_UP_CHUNK_DAYS = 31
export const MAX_STALE_ROUNDS = 3
export const SCORE_READS_AT_ONCE = 6

export type FloorsPorts = {
  load: () => Promise<FloorsLoaded | null>
  start: (day: string) => Promise<FloorsLoaded>
  setSetting: (floor: number, target: number, days: number, skips: number) => Promise<number>
  // The minutes from which a day on a floor is GOOD (null empties them). It is no rule of Floors and does not change the version.
  setGoodFrom: (floor: number, goodFrom: number | null) => Promise<void>
  apply: (version: number, change: FloorsChange) => Promise<ApplyReply>
  dayScore: (day: string) => Promise<DayScore>
  // The session that is not ended yet (running or paused), or null.
  openSession: () => Promise<TimerRow | null>
  nowMs: () => number
  timeZone: () => string
}

export const realPorts: FloorsPorts = {
  load: floorsLoad,
  start: floorsStart,
  setSetting: floorsSetSetting,
  setGoodFrom: floorsSetGoodFrom,
  apply: floorsApply,
  dayScore: timerDayScore,
  openSession: async () => (await timerState()).row,
  nowMs: () => Date.now(),
  timeZone: deviceTimeZone,
}

export type OpenedReady = {
  kind: "ready"
  today: string
  loaded: FloorsLoaded
  // The days that this open closed (with the rounds of an action that read the state again): the away sheet is made of them.
  closed: DayResult[]
  showAway: boolean
  // The day of the session that is still running and keeps that day and the days after it from closing, or null.
  waitingOn: string | null
}
export type Opened = { kind: "not_started"; today: string } | OpenedReady

// The state the way a new reading gives it: without the snapshot that only the rules keep for CORRECT A DAY.
function plain(state: FloorsState): FloorsState {
  return { ...state, beforeLastClose: null }
}

async function readScores(ports: FloorsPorts, days: string[]): Promise<Map<string, DayInput>> {
  const out = new Map<string, DayInput>()
  for (let i = 0; i < days.length; i += SCORE_READS_AT_ONCE) {
    const part = days.slice(i, i + SCORE_READS_AT_ONCE)
    const scores = await Promise.all(part.map((day) => ports.dayScore(day)))
    part.forEach((day, k) => {
      const score = scores[k] as DayScore
      out.set(day, { score: score.creditedMinutes, sessions: score.sessions, running: false, formulaVersion: FLOORS_FORMULA_VERSION })
    })
  }
  return out
}

// Reads the state and closes every unclosed day through yesterday. Safe to run twice and from two devices (F11): a second run finds nothing to close.
export async function openFloors(ports: FloorsPorts): Promise<Opened> {
  const today = floorsToday(ports.nowMs(), ports.timeZone())
  let loaded = await ports.load()
  if (loaded === null) return { kind: "not_started", today }
  let closed: DayResult[] = []
  let stale = 0
  // undefined: the timer was not asked yet (it is asked only when there is a day to close)
  let runDay: string | null | undefined
  for (;;) {
    const unclosed = unclosedDays(loaded.state, today)
    if (unclosed.length === 0) break
    if (runDay === undefined) {
      const row = await ports.openSession()
      runDay = row === null ? null : localDay(parseServerTimeMs(row.started_at), row.tz)
    }
    const days = unclosed.slice(0, CATCH_UP_CHUNK_DAYS)
    const through = addDays(days[days.length - 1] as string, 1)
    // A running session holds back its own day and the days after it (F2; days close in order). A session whose day is closed already, or that began
    // before Floors did, holds nothing back: when it ends it adds nothing to a day that Floors still has to close.
    const first = runDay !== null && runDay >= (unclosed[0] as string) ? runDay : null
    // A day is asked about only if it is before that day, and catchUpClose stops at the first day that is not asked about.
    const readable = first === null ? days : days.filter((day) => day < first)
    const scores = await readScores(ports, readable)
    const getDay = (day: string): DayInput => scores.get(day) ?? { score: 0, sessions: 0, running: true, formulaVersion: FLOORS_FORMULA_VERSION }
    const { state: after, closed: justClosed } = catchUpClose(loaded.state, through, getDay)
    if (justClosed.length === 0) break
    const reply = await ports.apply(loaded.version, floorsChange(loaded.state, after))
    if (reply.ok) {
      loaded = { ...loaded, version: reply.version, state: plain(after) }
      closed = [...closed, ...justClosed]
      continue
    }
    stale += 1
    if (stale > MAX_STALE_ROUNDS) throw new FloorsError("STALE", "the state kept moving on while the days were closed")
    const again = await ports.load()
    if (again === null) throw new FloorsError("NOT_STARTED", "Floors is not started any more")
    loaded = again
  }
  // Days that are still unclosed here can only be the ones that a running session holds back (the loop stops for nothing else).
  const waiting = unclosedDays(loaded.state, today).length > 0 && typeof runDay === "string" ? runDay : null
  return { kind: "ready", today, loaded, closed, showAway: showAwaySheet(closed), waitingOn: waiting }
}

export type Acted<B> =
  | { kind: "not_started"; today: string }
  // the rules refused it (SKIP TODAY with its reason)
  | { kind: "blocked"; reason: B; opened: OpenedReady }
  // there was nothing to do: for Move Up, the floor was already changed (a second press, or another device was first) or Move Up is not ready
  | { kind: "nothing"; opened: OpenedReady }
  | { kind: "done"; opened: OpenedReady }

// Open, decide with the rules, send, and on STALE start again from a new reading.
async function act<B>(ports: FloorsPorts, decide: (state: FloorsState, today: string) => { after: FloorsState; blocked: B | null }): Promise<Acted<B>> {
  let stale = 0
  let closed: DayResult[] = []
  for (;;) {
    const read = await openFloors(ports)
    if (read.kind === "not_started") return read
    closed = [...closed, ...read.closed]
    const opened: OpenedReady = { ...read, closed, showAway: showAwaySheet(closed) }
    const { after, blocked } = decide(opened.loaded.state, opened.today)
    if (blocked !== null) return { kind: "blocked", reason: blocked, opened }
    if (after === opened.loaded.state) return { kind: "nothing", opened }
    const reply = await ports.apply(opened.loaded.version, floorsChange(opened.loaded.state, after))
    if (reply.ok) return { kind: "done", opened: { ...opened, loaded: { ...opened.loaded, version: reply.version, state: plain(after) } } }
    stale += 1
    if (stale > MAX_STALE_ROUNDS) throw new FloorsError("STALE", "the state kept moving on while the change was sent")
  }
}

// SKIP TODAY (F4). The reason it is refused is the one of the rules (skipBlock): the screen has words for last_day, after_skip and no_skips.
export function pressSkipToday(ports: FloorsPorts): Promise<Acted<SkipBlock>> {
  return act<SkipBlock>(ports, (state, today) => {
    const result = pressSkip(state, today)
    return { after: result.state, blocked: result.blocked }
  })
}

// Move Up (F6). fromFloor is the floor the screen showed.
export function pressMoveUpFrom(ports: FloorsPorts, fromFloor: number, startOn: StartOn = "today"): Promise<Acted<never>> {
  return act<never>(ports, (state, today) => ({ after: pressMoveUp(state, today, fromFloor, startOn), blocked: null }))
}

// Starts Floors with day 1 today (P4). Only a screen calls it.
export async function startFloors(ports: FloorsPorts): Promise<Opened> {
  const today = floorsToday(ports.nowMs(), ports.timeZone())
  await ports.start(today)
  return openFloors(ports)
}

// New numbers for one floor; they apply from the next attempt (F9). Gives the state read again.
export async function changeSetting(ports: FloorsPorts, floor: number, target: number, days: number, skips: number): Promise<Opened> {
  await ports.setSetting(floor, target, days, skips)
  return openFloors(ports)
}

// The minutes from which a day on one floor is GOOD, or null to empty them (Day colour, 20 Dec 2026). It applies at once to every day of that floor, not only from the next attempt: it is no rule of Floors. Gives the state read again.
export async function changeGoodFrom(ports: FloorsPorts, floor: number, goodFrom: number | null): Promise<Opened> {
  await ports.setGoodFrom(floor, goodFrom)
  return openFloors(ports)
}
// AB:FLOORS.SYNC:END
