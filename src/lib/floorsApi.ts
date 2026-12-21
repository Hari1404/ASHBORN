import { supabase } from "@/lib/supabase"
import { REQUEST_TIMEOUT_MS, isOnline } from "@/lib/timerApi"
import {
  addDays,
  type DayResult,
  type DayStatus,
  type FloorAttempt,
  type FloorEvent,
  type FloorEventType,
  type FloorSetting,
  type FloorsState,
} from "@/lib/floorsRules"

// AB:FLOORS.API:START
// The calls from the app to the database functions of Floors (supabase/floors_schema.sql), the reading of their answers, and the one place that turns
// "the state before" and "the state after" (both made by the rules in floorsRules.ts) into the change that floors_apply accepts.
// Every function here either gives an answer that was checked, or throws a FloorsError with a name that the screen understands.
// Nothing here judges a day: the rules do that (floorsRules.ts). Nothing here calls the timer: floorsSync.ts does that.
// What is tied to the SQL file: see CONNECTIONS.md C104 (and C103 for the database itself). The tests are in src/lib/floorsApi.test.ts.

// The error names that the Floors functions raise (raise exception 'NAME'; BAD_CHANGE comes with a reason after it). STALE is not an error of the
// database: floors_apply answers it (ok: false), and the app turns it into this name only after it has read the state again and still found it old.
export const FLOORS_DATABASE_ERRORS = ["NOT_SIGNED_IN", "NOT_STARTED", "BAD_DAY", "BAD_SETTING", "BAD_FLOOR", "BAD_CHANGE"] as const

export type FloorsDatabaseError = (typeof FLOORS_DATABASE_ERRORS)[number]
export type FloorsErrorKind = FloorsDatabaseError | "STALE" | "NO_CONNECTION" | "BAD_REPLY" | "NOT_READY" | "UNKNOWN"

export class FloorsError extends Error {
  kind: FloorsErrorKind
  constructor(kind: FloorsErrorKind, detail = "") {
    super(detail === "" ? kind : kind + ": " + detail)
    this.name = "FloorsError"
    this.kind = kind
  }
}

const NETWORK_WORDS = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed out|timeout|aborted|offline/i

// Turns an error of the database client into one of our names. A name raised by a SQL function arrives as the message.
export function classifyFloorsError(error: { message?: unknown; code?: unknown } | null | undefined, online: boolean): FloorsErrorKind {
  const message = typeof error?.message === "string" ? error.message : ""
  for (const name of FLOORS_DATABASE_ERRORS) {
    if (new RegExp("\\b" + name + "\\b").test(message)) return name
  }
  const code = typeof error?.code === "string" ? error.code : ""
  if (code === "PGRST301" || code === "PGRST303" || /\bjwt\b/i.test(message)) return "NOT_SIGNED_IN"
  if (!online || NETWORK_WORDS.test(message)) return "NO_CONNECTION"
  return "UNKNOWN"
}

// ---- The answers, as the database sends them (snake_case keys, see the comments of floors_load and floors_apply in floors_schema.sql) ----
export type FloorLook = { floor: number; name: string; colour: string; glyph: string }
// goodFrom: the minutes typed for GOOD, by floor (Day colour, 20 Dec 2026). Only the floors that have a number are in it, so a floor with none is simply missing (then good is the target of the next floor, see conditionCutoffsForDay). It is no part of the rules of Floors, which is why it is not in the state.
export type FloorsLoaded = { version: number; state: FloorsState; looks: FloorLook[]; goodFrom: Record<number, number> }
// The largest number of minutes of a day; the database holds good_from to the same limit.
export const FLOORS_GOOD_FROM_MAX = 1440

export type AttemptJson = {
  id: number
  floor: number
  started_on: string
  target: number
  days: number
  skips: number
  done: number
  skips_used: number
  ended_on: string | null
  end_reason: "miss" | "cleared" | null
}
export type ResultJson = { date: string; score: number; sessions: number; formula_version: number; status: DayStatus; floor: number; attempt_id: number }
export type EventJson = { type: FloorEventType; date: string; floor: number; attempt_id: number; data: Record<string, unknown> | null }
export type StateJson = { last_closed: string; pending_skip: string | null; ready: boolean; summit: boolean; moved_up_on: string | null }
export type FloorsChange = { attempts: AttemptJson[]; results: ResultJson[]; events: EventJson[]; state: StateJson }

export type ApplyReply = { ok: true; version: number; closed: number } | { ok: false; reason: "STALE"; version: number }

function bad(detail: string): never {
  throw new FloorsError("BAD_REPLY", detail)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readInt(value: unknown, field: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) return bad(field + " is not a whole number from " + min + " to " + max)
  return value
}

const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/

function readDay(value: unknown, field: string): string {
  if (typeof value !== "string" || !DAY_TEXT.test(value)) return bad(field + " is not a date")
  try {
    addDays(value, 0)
  } catch {
    return bad(field + " is not a real date: " + value)
  }
  return value
}

function readDayOrNull(value: unknown, field: string): string | null {
  return value === null ? null : readDay(value, field)
}

function readBool(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") return bad(field + " is not true or false")
  return value
}

const STATUSES: readonly DayStatus[] = ["hit", "skip", "miss", "not_judged"]
const EVENT_TYPES: readonly FloorEventType[] = ["floor_cleared", "attempt_reset", "skip_used", "day_corrected"]
const COLOUR_SHAPE = /^#[0-9a-f]{6}$/

// The answer of floors_load, floors_start and (the state part of) the checks of a screen. {"started": false} gives null.
// The answer is checked against itself, as the tables promise it (floors_schema.sql): the floors 1 to N, the attempts 1 to n, one result for each
// day with no day missing, every result and every event pointing to an attempt of its own floor, the counts of an attempt equal to its results.
// Anything else is BAD_REPLY: nothing is guessed. The state that is given back is a NEW object that has no beforeLastClose (the database does not keep it).
export function readFloorsLoad(json: unknown): FloorsLoaded | null {
  if (!isRecord(json)) return bad("the answer is not an object")
  const started = readBool(json.started, "started")
  if (!started) return null
  const version = readInt(json.version, "version", 1)
  const lastClosed = readDay(json.last_closed, "last_closed")
  const pendingSkip = readDayOrNull(json.pending_skip, "pending_skip")
  const ready = readBool(json.ready, "ready")
  const summit = readBool(json.summit, "summit")
  if (ready && summit) return bad("ready and summit are both true")
  const movedUpOn = readDayOrNull(json.moved_up_on, "moved_up_on")
  if (pendingSkip !== null && pendingSkip !== addDays(lastClosed, 1)) return bad("pending_skip is not the day after last_closed")
  if (movedUpOn !== null && movedUpOn > addDays(lastClosed, 1)) return bad("moved_up_on is later than the day after last_closed")

  if (!Array.isArray(json.settings) || json.settings.length === 0) return bad("settings is not a list with a floor in it")
  const settings: FloorSetting[] = []
  const looks: FloorLook[] = []
  const goodFrom: Record<number, number> = {}
  json.settings.forEach((item, index) => {
    if (!isRecord(item)) return bad("a setting is not an object")
    const floor = readInt(item.floor, "a setting floor", 1)
    if (floor !== index + 1) return bad("the floors are not 1 to N in order")
    const name = item.name
    if (typeof name !== "string" || name === "" || name.length > 40) return bad("a floor name is not text of 1 to 40 characters")
    const colour = item.colour
    if (typeof colour !== "string" || !COLOUR_SHAPE.test(colour)) return bad("a floor colour is not #rrggbb")
    const glyph = item.glyph
    if (typeof glyph !== "string" || glyph.length !== 1) return bad("a floor glyph is not one character")
    const days = readInt(item.days, "a setting days", 1, 365)
    settings.push({ floor, target: readInt(item.target, "a setting target", 1, 1440), days, skips: readInt(item.skips, "a setting skips", 0, days - 1) })
    looks.push({ floor, name, colour, glyph })
    // good_from is null when none is typed. A database that was not updated yet does not send the key at all: that is the same as none, so the app keeps working before the SQL is run.
    if (item.good_from !== undefined && item.good_from !== null) goodFrom[floor] = readInt(item.good_from, "a setting good_from", 1, FLOORS_GOOD_FROM_MAX)
  })
  const top = settings.length

  if (!Array.isArray(json.attempts) || json.attempts.length === 0) return bad("attempts is not a list with an attempt in it")
  const attempts: FloorAttempt[] = json.attempts.map((item, index): FloorAttempt => {
    if (!isRecord(item)) return bad("an attempt is not an object")
    const id = readInt(item.id, "an attempt id", 1)
    if (id !== index + 1) return bad("the attempts are not 1 to n in order")
    const floor = readInt(item.floor, "an attempt floor", 1, top)
    const days = readInt(item.days, "an attempt days", 1, 365)
    const skips = readInt(item.skips, "an attempt skips", 0, days - 1)
    const done = readInt(item.done, "an attempt done", 0, days)
    const skipsUsed = readInt(item.skips_used, "an attempt skips_used", 0, Math.min(skips, done))
    const startedOn = readDay(item.started_on, "an attempt started_on")
    const endedOn = readDayOrNull(item.ended_on, "an attempt ended_on")
    const reason = item.end_reason
    if (reason !== null && reason !== "miss" && reason !== "cleared") return bad("an attempt end_reason is not miss or cleared")
    if ((endedOn === null) !== (reason === null)) return bad("an attempt has an end day without a reason, or a reason without an end day")
    if (endedOn !== null && endedOn < startedOn) return bad("an attempt ends before it starts")
    return { id, floor, startedOn, target: readInt(item.target, "an attempt target", 1, 1440), days, skips, done, skipsUsed, endedOn, endReason: reason }
  })
  const last = attempts[attempts.length - 1] as FloorAttempt
  attempts.forEach((a) => {
    if (a !== last && a.endedOn === null) bad("an attempt that is not the last one is not ended")
  })
  if ((last.endedOn !== null) !== (ready || summit)) return bad("the last attempt is ended exactly when Move Up is ready or the summit is reached")
  if (last.endedOn !== null && last.endReason !== "cleared") return bad("the last attempt ended in a miss")
  if (ready && last.floor >= top) return bad("ready on the top floor")
  if (summit && last.floor !== top) return bad("summit below the top floor")

  if (!Array.isArray(json.results)) return bad("results is not a list")
  const results: DayResult[] = json.results.map((item): DayResult => {
    if (!isRecord(item)) return bad("a result is not an object")
    const status = STATUSES.find((name) => name === item.status)
    if (status === undefined) return bad("a result status is not hit, skip, miss or not_judged")
    const score = item.score
    if (typeof score !== "number" || !Number.isFinite(score) || score < 0) return bad("a result score is not a number of 0 or more")
    return {
      date: readDay(item.date, "a result date"),
      score,
      sessions: readInt(item.sessions, "a result sessions", 0),
      formulaVersion: readInt(item.formula_version, "a result formula_version", 1),
      status,
      floor: readInt(item.floor, "a result floor", 1, top),
      attemptId: readInt(item.attempt_id, "a result attempt_id", 1, attempts.length),
    }
  })
  results.forEach((r, index) => {
    const attempt = attempts[r.attemptId - 1] as FloorAttempt
    if (attempt.floor !== r.floor) bad("the day " + r.date + " names a floor that its attempt does not have")
    if (index > 0 && r.date !== addDays((results[index - 1] as DayResult).date, 1)) bad("the day " + r.date + " does not follow the day before it")
  })
  const firstOpen = (attempts[0] as FloorAttempt).startedOn
  const expectedLast = results.length === 0 ? addDays(firstOpen, -1) : (results[results.length - 1] as DayResult).date
  if (lastClosed !== expectedLast) return bad("last_closed is not the last closed day")
  for (const a of attempts) {
    const mine = results.filter((r) => r.attemptId === a.id)
    if (mine.filter((r) => r.status === "hit" || r.status === "skip").length !== a.done) return bad("attempt " + a.id + " has a done that its days do not show")
    if (mine.filter((r) => r.status === "skip").length !== a.skipsUsed) return bad("attempt " + a.id + " has a skips_used that its days do not show")
  }

  if (!Array.isArray(json.events)) return bad("events is not a list")
  const events: FloorEvent[] = json.events.map((item): FloorEvent => {
    if (!isRecord(item)) return bad("an event is not an object")
    const type = EVENT_TYPES.find((name) => name === item.type)
    if (type === undefined) return bad("an event type is not one of the four")
    const floor = readInt(item.floor, "an event floor", 1, top)
    const attemptId = readInt(item.attempt_id, "an event attempt_id", 1, attempts.length)
    if ((attempts[attemptId - 1] as FloorAttempt).floor !== floor) return bad("an event names a floor that its attempt does not have")
    const date = readDay(item.date, "an event date")
    if (item.data === null || item.data === undefined) return { type, date, floor, attemptId }
    if (!isRecord(item.data)) return bad("event data is not an object")
    return { type, date, floor, attemptId, data: item.data }
  })

  const state: FloorsState = { settings, attempts, results, events, lastClosed, pendingSkip, ready, summit, movedUpOn, beforeLastClose: null }
  return { version, state, looks, goodFrom }
}

// The answer of floors_apply: written (the new version and how many days were closed) or refused as old.
export function readApplyReply(json: unknown): ApplyReply {
  if (!isRecord(json)) return bad("the answer is not an object")
  const ok = readBool(json.ok, "ok")
  const version = readInt(json.version, "version", 1)
  if (ok) return { ok: true, version, closed: readInt(json.closed, "closed", 0) }
  if (json.reason !== "STALE") return bad("a refused change has a reason that is not STALE")
  return { ok: false, reason: "STALE", version }
}

// The answer of floors_set_setting: the new version.
export function readSettingReply(json: unknown): number {
  if (!isRecord(json)) return bad("the answer is not an object")
  if (json.ok !== true) return bad("ok is not true")
  return readInt(json.version, "version", 1)
}

// The answer of floors_set_good_from: ok.
export function readGoodFromReply(json: unknown): void {
  if (!isRecord(json)) return bad("the answer is not an object")
  if (json.ok !== true) return bad("ok is not true")
}

// ---- The change that floors_apply takes ----
function canon(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canon).join(",") + "]"
  if (isRecord(value)) {
    return "{" + Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => JSON.stringify(key) + ":" + canon(value[key])).join(",") + "}"
  }
  return JSON.stringify(value) ?? "null"
}

export function attemptJson(a: FloorAttempt): AttemptJson {
  return {
    id: a.id,
    floor: a.floor,
    started_on: a.startedOn,
    target: a.target,
    days: a.days,
    skips: a.skips,
    done: a.done,
    skips_used: a.skipsUsed,
    ended_on: a.endedOn,
    end_reason: a.endReason,
  }
}

export function resultJson(r: DayResult): ResultJson {
  return { date: r.date, score: r.score, sessions: r.sessions, formula_version: r.formulaVersion, status: r.status, floor: r.floor, attempt_id: r.attemptId }
}

export function eventJson(e: FloorEvent): EventJson {
  return { type: e.type, date: e.date, floor: e.floor, attempt_id: e.attemptId, data: e.data ?? null }
}

// What changed between two states of the rules: the attempts that are new or moved on, the days that closed, the events that were written, and the
// small state row. It only accepts a state that goes on from the first one: the closed days and the events that were there stay the same, a new
// attempt is the next one, an attempt that moved on keeps what it started with and was not ended, and the settings are the same (they are changed
// by floors_set_setting, never by a change). Anything else throws BAD_CHANGE before anything is sent, so a bug of the app never reaches the database.
export function floorsChange(before: FloorsState, after: FloorsState): FloorsChange {
  const refuse = (why: string): never => {
    throw new FloorsError("BAD_CHANGE", "the app: " + why)
  }
  if (canon(before.settings) !== canon(after.settings)) refuse("the settings are not part of a change")
  if (after.results.length < before.results.length) refuse("a closed day went missing")
  before.results.forEach((r, i) => {
    if (canon(resultJson(r)) !== canon(resultJson(after.results[i] as DayResult))) refuse("the closed day " + r.date + " changed")
  })
  if (after.events.length < before.events.length) refuse("an event went missing")
  before.events.forEach((e, i) => {
    if (canon(eventJson(e)) !== canon(eventJson(after.events[i] as FloorEvent))) refuse("an event changed")
  })
  if (after.attempts.length < before.attempts.length) refuse("an attempt went missing")
  const attempts: AttemptJson[] = []
  after.attempts.forEach((a, i) => {
    const was = before.attempts[i]
    if (was === undefined) {
      if (a.id !== i + 1) refuse("a new attempt is not the next one")
      attempts.push(attemptJson(a))
      return
    }
    if (canon(attemptJson(was)) === canon(attemptJson(a))) return
    if (was.endedOn !== null) refuse("attempt " + was.id + " was ended and changed")
    if (a.id !== was.id || a.floor !== was.floor || a.startedOn !== was.startedOn || a.target !== was.target || a.days !== was.days || a.skips !== was.skips) {
      refuse("attempt " + was.id + " changed what it started with")
    }
    if (a.done < was.done || a.skipsUsed < was.skipsUsed) refuse("attempt " + was.id + " went backwards")
    attempts.push(attemptJson(a))
  })
  return {
    attempts,
    results: after.results.slice(before.results.length).map(resultJson),
    events: after.events.slice(before.events.length).map(eventJson),
    state: { last_closed: after.lastClosed, pending_skip: after.pendingSkip, ready: after.ready, summit: after.summit, moved_up_on: after.movedUpOn },
  }
}

// ---- The calls ----
function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out after " + ms + " ms")), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
  if (supabase === null) throw new FloorsError("NOT_READY", "no database connection is set up")
  try {
    const { data, error } = await withTimeout(supabase.rpc(name, args), REQUEST_TIMEOUT_MS)
    if (error) throw new FloorsError(classifyFloorsError(error, isOnline()), error.message)
    return data
  } catch (caught) {
    if (caught instanceof FloorsError) throw caught
    throw new FloorsError(classifyFloorsError({ message: String(caught) }, isOnline()), String(caught))
  }
}

// The whole state of the signed-in person, or null when Floors was never started.
export async function floorsLoad(): Promise<FloorsLoaded | null> {
  return readFloorsLoad(await call("floors_load"))
}

// Starts Floors on the day given (today in the device's time zone). Nothing in the app calls this before the Floors screen exists (Packet 13D).
// A second call, also from a second device, writes nothing and gives the state that is there.
export async function floorsStart(day: string): Promise<FloorsLoaded> {
  if (!DAY_TEXT.test(day)) throw new FloorsError("BAD_DAY", "the day is not YYYY-MM-DD: " + day)
  const loaded = readFloorsLoad(await call("floors_start", { p_first_day: day }))
  if (loaded === null) return bad("floors_start answered that Floors is not started")
  return loaded
}

// Changes the three numbers of one floor (they apply from the next attempt). Gives the new version.
export async function floorsSetSetting(floor: number, target: number, days: number, skips: number): Promise<number> {
  return readSettingReply(await call("floors_set_setting", { p_floor: floor, p_target: target, p_days: days, p_skips: skips }))
}

// Sets the minutes from which a day on one floor is GOOD, or empties them with null (then it is the target of the next floor). It changes no rule and not the version, and it applies to every day of that floor at once.
// A number outside 1 to 1440, or a floor that is not a whole number from 1, is refused here as BAD_SETTING before anything is sent.
export async function floorsSetGoodFrom(floor: number, goodFrom: number | null): Promise<void> {
  if (!Number.isInteger(floor) || floor < 1) throw new FloorsError("BAD_SETTING", "the floor is not a whole number from 1: " + String(floor))
  if (goodFrom !== null && (!Number.isInteger(goodFrom) || goodFrom < 1 || goodFrom > FLOORS_GOOD_FROM_MAX)) {
    throw new FloorsError("BAD_SETTING", "good_from is not a whole number from 1 to " + String(FLOORS_GOOD_FROM_MAX) + ": " + String(goodFrom))
  }
  readGoodFromReply(await call("floors_set_good_from", { p_floor: floor, p_good_from: goodFrom }))
}

// Sends a change worked out from the state of that version. STALE (the state moved on since it was read) is an answer, not an error.
export async function floorsApply(version: number, change: FloorsChange): Promise<ApplyReply> {
  return readApplyReply(await call("floors_apply", { p_expected_version: version, p_change: change }))
}
// AB:FLOORS.API:END
