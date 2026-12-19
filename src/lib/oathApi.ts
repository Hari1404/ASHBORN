import { supabase } from "@/lib/supabase"
import { REQUEST_TIMEOUT_MS, classifyError, isOnline } from "@/lib/timerApi"
import { parseServerTimeMs } from "@/lib/timerMaths"
import { FACE_MAX, SLEEP_MAX_HALF_HOURS, WATER_MAX_STEPS, isOathTrigger, type OathTrigger } from "@/lib/oathMaths"

// AB:OATH.API:START
// The calls from the app to the seven Oath functions of the database (supabase/oath_schema.sql, Packet OATH1), and the reading of their answers.
// Every function here either gives an answer that was checked, or throws an OathError with a name that the screen understands.
// The database keeps FACTS only (when the oath was taken, when it broke, the counters of a local day). What the stopwatch shows is worked out from the
// server time of the answer, never from the clock of the phone. The messages live only in the database: oathPickMessage asks for ONE at a time and the text
// still holds its slots ({time}, {best_time}); the screen fills them. What is tied to the SQL file: see CONNECTIONS.md C110.
// The tests are in src/lib/oathApi.test.ts. The panel (useOath.ts, Packet OATH2B) calls oathState and oathDaySet (water and face are of today, sleep is of yesterday); the other five are called by the pledge and the break path (useOathFlow.ts, Packet OATH2C).

// The error names that the Oath functions raise (raise exception 'NAME').
export const OATH_ERRORS = [
  "NOT_SIGNED_IN",
  "BAD_TIMEZONE",
  "ALREADY_TAKEN",
  "NOT_TAKEN",
  "OUTSIDE_RUNNING",
  "BAD_TRIGGER",
  "RUN_NOT_FOUND",
  "BAD_STEP",
  "BAD_COUNT",
  "NO_MESSAGE",
] as const

export type OathDatabaseError = (typeof OATH_ERRORS)[number]
export type OathErrorKind = OathDatabaseError | "NO_CONNECTION" | "BAD_REPLY" | "NOT_READY" | "UNKNOWN"

export class OathError extends Error {
  kind: OathErrorKind
  constructor(kind: OathErrorKind, detail = "") {
    super(detail === "" ? kind : kind + ": " + detail)
    this.name = "OathError"
    this.kind = kind
  }
}

// The four moments of the flow that have messages (oath_messages.step).
export const OATH_STEPS = ["first", "second", "aggressive", "restart"] as const
export type OathStep = (typeof OATH_STEPS)[number]

// ---- What the database answers ----
export type OathRun = { id: string; startedAtMs: number; tz: string; outsideUntilMs: number | null }
// day = TODAY (the local day of the device) and holds the water and the face washes of today. sleepDay = the day BEFORE today and sleepHalfHours = the sleep of THAT day (a night is only known once it is over, so it is asked the day after).
export type OathDay = { day: string; water: number; sleepDay: string; sleepHalfHours: number | null; face: number }
export type OathState = { serverNowMs: number; run: OathRun | null; bestSeconds: number | null; day: OathDay }
export type OathTakeReply = { serverNowMs: number; run: OathRun; bestSeconds: number | null }
export type OathBreakReply = { serverNowMs: number; saved: boolean; runId: string | null; seconds: number; bestSeconds: number | null; isNewBest: boolean }
export type OathTriggerReply = { runId: string; trigger: OathTrigger }
export type OathOutsideReply = { serverNowMs: number; run: OathRun }
export type OathDayReply = { serverNowMs: number; day: OathDay }
export type OathMessage = {
  serverNowMs: number
  step: OathStep
  id: number
  bank: string
  num: number
  title: string
  body: string
  needsTime: boolean
  needsBest: boolean
  runSeconds: number | null
  bestSeconds: number | null
}

// ---- Reading the answers (never trust the shape of what came back) ----
function bad(detail: string): never {
  throw new OathError("BAD_REPLY", detail)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readRecord(value: unknown, field: string): Record<string, unknown> {
  return isRecord(value) ? value : bad(field + " is not an object")
}

function readTimeMs(value: unknown, field: string): number {
  if (typeof value !== "string") return bad(field + " is not text")
  try {
    return parseServerTimeMs(value)
  } catch {
    return bad(field + " is not a time: " + value)
  }
}

function readInt(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return bad(field + " is not a whole number")
  if (value < min || value > max) return bad(field + " is out of range: " + value)
  return value
}

function readBool(value: unknown, field: string): boolean {
  return typeof value === "boolean" ? value : bad(field + " is not true or false")
}

function readText(value: unknown, field: string): string {
  return typeof value === "string" ? value : bad(field + " is not text")
}

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/
const SECONDS_MAX = 2147483647

function readUuid(value: unknown, field: string): string {
  const text = readText(value, field)
  return UUID_SHAPE.test(text) ? text : bad(field + " is not an id: " + text)
}

function readBest(value: unknown, field: string): number | null {
  return value === null ? null : readInt(value, field, 0, SECONDS_MAX)
}

export function readRun(value: unknown): OathRun {
  const raw = readRecord(value, "run")
  const outside = raw.outside_until
  return {
    id: readUuid(raw.id, "run.id"),
    startedAtMs: readTimeMs(raw.started_at, "run.started_at"),
    tz: readText(raw.tz, "run.tz"),
    outsideUntilMs: outside === null ? null : readTimeMs(outside, "run.outside_until"),
  }
}

export function readDay(value: unknown): OathDay {
  const raw = readRecord(value, "day")
  const day = readText(raw.day, "day.day")
  if (!DAY_SHAPE.test(day)) return bad("day.day is not a day: " + day)
  const sleepDay = readText(raw.sleep_day, "day.sleep_day")
  if (!DAY_SHAPE.test(sleepDay)) return bad("day.sleep_day is not a day: " + sleepDay)
  if (sleepDay >= day) return bad("day.sleep_day is not before day.day: " + sleepDay)
  return {
    day,
    water: readInt(raw.water, "day.water", 0, WATER_MAX_STEPS),
    sleepDay,
    sleepHalfHours: raw.sleep_half_hours === null ? null : readInt(raw.sleep_half_hours, "day.sleep_half_hours", 0, SLEEP_MAX_HALF_HOURS),
    face: readInt(raw.face, "day.face", 0, FACE_MAX),
  }
}

export function readOathState(value: unknown): OathState {
  const raw = readRecord(value, "state")
  return {
    serverNowMs: readTimeMs(raw.server_now, "server_now"),
    run: raw.run === null ? null : readRun(raw.run),
    bestSeconds: readBest(raw.best_seconds, "best_seconds"),
    day: readDay(raw.day),
  }
}

export function readTakeReply(value: unknown): OathTakeReply {
  const raw = readRecord(value, "take answer")
  return { serverNowMs: readTimeMs(raw.server_now, "server_now"), run: readRun(raw.run), bestSeconds: readBest(raw.best_seconds, "best_seconds") }
}

// The answer of oath_break. A run shorter than 60 seconds is not saved (saved is false, there is no run id and it cannot be a new best).
export function readBreakReply(value: unknown): OathBreakReply {
  const raw = readRecord(value, "break answer")
  const saved = readBool(raw.saved, "saved")
  const seconds = readInt(raw.seconds, "seconds", 0, SECONDS_MAX)
  const isNewBest = readBool(raw.is_new_best, "is_new_best")
  const runId = raw.run_id === null ? null : readUuid(raw.run_id, "run_id")
  if (saved && runId === null) return bad("a saved run has no id")
  if (!saved && runId !== null) return bad("a run that was not saved has an id")
  if (saved && seconds < 60) return bad("a saved run is shorter than 60 seconds")
  if (!saved && seconds >= 60) return bad("a run of 60 seconds or more was not saved")
  if (!saved && isNewBest) return bad("a run that was not saved is a new best")
  return { serverNowMs: readTimeMs(raw.server_now, "server_now"), saved, runId, seconds, bestSeconds: readBest(raw.best_seconds, "best_seconds"), isNewBest }
}

export function readTriggerReply(value: unknown): OathTriggerReply {
  const raw = readRecord(value, "trigger answer")
  const trigger = raw.trigger
  if (!isOathTrigger(trigger)) return bad("trigger is not one of the five")
  return { runId: readUuid(raw.run_id, "run_id"), trigger }
}

export function readOutsideReply(value: unknown): OathOutsideReply {
  const raw = readRecord(value, "outside answer")
  const run = readRun(raw.run)
  if (run.outsideUntilMs === null) return bad("the outside hour has no end")
  return { serverNowMs: readTimeMs(raw.server_now, "server_now"), run }
}

export function readDayReply(value: unknown): OathDayReply {
  const raw = readRecord(value, "day answer")
  return { serverNowMs: readTimeMs(raw.server_now, "server_now"), day: readDay(raw.day) }
}

// The answer of oath_pick_message for the step that was asked for. The text is kept as it came (slots and all): nothing is changed, shortened or softened here.
export function readOathMessage(value: unknown, step: OathStep): OathMessage {
  const raw = readRecord(value, "message answer")
  const answered = raw.step
  if (answered !== step) return bad("the message is for " + String(answered) + ", not for " + step)
  const bank = readText(raw.bank, "bank")
  const title = readText(raw.title, "title")
  const body = readText(raw.body, "body")
  if (bank === "") return bad("the bank is empty")
  if (body === "") return bad("the message has no text")
  const needsTime = readBool(raw.needs_time, "needs_time")
  const needsBest = readBool(raw.needs_best, "needs_best")
  const bestSeconds = readBest(raw.best_seconds, "best_seconds")
  if (needsBest && bestSeconds === null) return bad("a message with the best time came without a best time")
  return {
    serverNowMs: readTimeMs(raw.server_now, "server_now"),
    step,
    id: readInt(raw.id, "id", 1, SECONDS_MAX),
    bank,
    num: readInt(raw.num, "num", 0, SECONDS_MAX),
    title,
    body,
    needsTime,
    needsBest,
    runSeconds: raw.run_seconds === null ? null : readInt(raw.run_seconds, "run_seconds", 0, SECONDS_MAX),
    bestSeconds,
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

// Turns an error of the database client into one of our names. A name raised by a SQL function arrives as the message.
export function classifyOathError(error: { message?: unknown; code?: unknown } | null | undefined, online: boolean): OathErrorKind {
  const message = typeof error?.message === "string" ? error.message : ""
  for (const name of OATH_ERRORS) {
    if (new RegExp("\\b" + name + "\\b").test(message)) return name
  }
  const kind = classifyError(error, online)
  return kind === "NOT_SIGNED_IN" || kind === "BAD_TIMEZONE" || kind === "NO_CONNECTION" ? kind : "UNKNOWN"
}

async function call(name: string, args?: Record<string, string | number | null>): Promise<unknown> {
  if (supabase === null) throw new OathError("NOT_READY", "no database connection is set up")
  try {
    const { data, error } = await withTimeout(supabase.rpc(name, args), REQUEST_TIMEOUT_MS)
    if (error) throw new OathError(classifyOathError(error, isOnline()), error.message)
    return data
  } catch (caught) {
    if (caught instanceof OathError) throw caught
    throw new OathError(classifyOathError({ message: String(caught) }, isOnline()), String(caught))
  }
}

// Everything the panel needs in one call: the open run, the best run and the counters of today (the local day of the time zone sent).
export async function oathState(tz: string): Promise<OathState> {
  return readOathState(await call("oath_state", { p_tz: tz }))
}

// Takes the oath now. ALREADY_TAKEN when one is kept already.
export async function oathTake(tz: string): Promise<OathTakeReply> {
  return readTakeReply(await call("oath_take", { p_tz: tz }))
}

// Breaks the oath now. A run shorter than 60 seconds is deleted (saved is false). The trigger is optional.
export async function oathBreak(trigger?: OathTrigger): Promise<OathBreakReply> {
  if (trigger !== undefined && !isOathTrigger(trigger)) throw new OathError("BAD_TRIGGER", "the trigger is not one of the five")
  return readBreakReply(await call("oath_break", trigger === undefined ? undefined : { p_trigger: trigger }))
}

// Saves what led to the slip, on a finished run (asked after the restart message).
export async function oathSetTrigger(runId: string, trigger: OathTrigger): Promise<OathTriggerReply> {
  if (!UUID_SHAPE.test(runId)) throw new OathError("RUN_NOT_FOUND", "the run id is not an id")
  if (!isOathTrigger(trigger)) throw new OathError("BAD_TRIGGER", "the trigger is not one of the five")
  const reply = readTriggerReply(await call("oath_set_trigger", { p_run_id: runId, p_trigger: trigger }))
  if (reply.runId.toLowerCase() !== runId.toLowerCase()) return bad("the answer is for another run")
  return reply
}

// Starts the one hour outside on the open run (the stopwatch keeps running).
export async function oathOutside(): Promise<OathOutsideReply> {
  return readOutsideReply(await call("oath_outside"))
}

// A counter that is sent must be a whole number inside the range of the panel; the database would refuse it with BAD_COUNT, so it is refused here with the same name.
function checkCount(value: number, field: string, max: number): number {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new OathError("BAD_COUNT", field + " must be a whole number from 0 to " + max)
  return value
}

// Sets the counters. Only the values that are given change. Water (steps of 200 ml, 0 to 12) and face (a count) are written to TODAY; sleep (half hours) is written to YESTERDAY, the day before today (the database does it, see oath_day_set).
export async function oathDaySet(tz: string, values: { water?: number; sleepHalfHours?: number; face?: number }): Promise<OathDayReply> {
  const args: Record<string, string | number | null> = { p_tz: tz }
  if (values.water !== undefined) args.p_water = checkCount(values.water, "water", WATER_MAX_STEPS)
  if (values.sleepHalfHours !== undefined) args.p_sleep_half_hours = checkCount(values.sleepHalfHours, "sleep", SLEEP_MAX_HALF_HOURS)
  if (values.face !== undefined) args.p_face = checkCount(values.face, "face", FACE_MAX)
  return readDayReply(await call("oath_day_set", args))
}

// Asks for ONE message for a moment of the flow. The database picks at random with its two filters; the app never chooses.
export async function oathPickMessage(step: OathStep): Promise<OathMessage> {
  if (!OATH_STEPS.includes(step)) throw new OathError("BAD_STEP", "the step is not one of the four")
  return readOathMessage(await call("oath_pick_message", { p_step: step }), step)
}
// AB:OATH.API:END
