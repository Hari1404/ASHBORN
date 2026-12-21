import { supabase } from "@/lib/supabase"
import { REQUEST_TIMEOUT_MS, classifyError, isOnline } from "@/lib/timerApi"
import { readOathSettings } from "@/lib/oathApi"
import { CALENDAR_RANGE_MAX_DAYS, isDay, type CalendarData, type CalendarOathDay, type CalendarOathRun, type CalendarRegionRow, type CalendarStudy } from "@/lib/calendarRules"
import { daysBetween } from "@/lib/floorsRules"

// AB:CALENDAR.API:START
// The one call from the app to the database for the Calendar: calendar_range(from, to) in supabase/calendar.sql (DECISIONS_CALENDAR.md section 2), and the reading of its answer. It only reads.
// calendarRange either gives an answer that was checked, or throws a CalendarError with a name that the screen understands. The answer is made of LAYERS (study, oath, regions, oath_runs); a layer that the answer does not hold reads as empty, and a key this file does not know is ignored, so an older app keeps working with a newer database.
// To add a layer: one more field of CalendarData in calendarRules.ts, one more reader here (a function like readStudyLayer) and one more line in readCalendarRange. regions and oath_runs are the two layers of the Track view (calendarTrack.ts): their days may lie before the range, because a region or a run can have begun earlier. The tests are in src/lib/calendarApi.test.ts. What is tied to the SQL file: see CONNECTIONS.md C118.

export const CALENDAR_ERRORS = ["NOT_SIGNED_IN", "BAD_RANGE"] as const
export type CalendarErrorKind = (typeof CALENDAR_ERRORS)[number] | "NO_CONNECTION" | "BAD_REPLY" | "NOT_READY" | "NOT_SET_UP" | "UNKNOWN"

export class CalendarError extends Error {
  kind: CalendarErrorKind
  constructor(kind: CalendarErrorKind, detail = "") {
    super(detail === "" ? kind : kind + ": " + detail)
    this.name = "CalendarError"
    this.kind = kind
  }
}

function bad(detail: string): never {
  throw new CalendarError("BAD_REPLY", detail)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readRecord(value: unknown, field: string): Record<string, unknown> {
  return isRecord(value) ? value : bad(field + " is not an object")
}

function readInt(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return bad(field + " is not a whole number")
  if (value < min || value > max) return bad(field + " is out of range: " + String(value))
  return value
}

function readDayIn(value: unknown, field: string, from: string, to: string): string {
  if (!isDay(value)) return bad(field + " is not a day: " + String(value))
  if (value < from || value > to) return bad(field + " is outside the range asked for: " + value)
  return value
}

// The limits of the counters are the ones of the CHECKs of oath_days in supabase/oath_schema.sql (water 0 to 30, sleep 0 to 48 half hours, face 0 to 30), not the smaller ones of the panel: one odd row must not stop the whole Calendar.
const OATH_WATER_MAX = 30
const OATH_SLEEP_MAX = 48
const OATH_FACE_MAX = 30
// More minutes than this in one day cannot be real (the day has 1440 minutes and every session is capped).
const STUDY_MINUTES_MAX = 100_000
const STUDY_SESSIONS_MAX = 100_000

function rowsOf(layer: unknown, name: string): unknown[] {
  if (layer === undefined || layer === null) return []
  return Array.isArray(layer) ? layer : bad("layers." + name + " is not a list")
}

export function readStudyLayer(layer: unknown, from: string, to: string): Map<string, CalendarStudy> {
  const out = new Map<string, CalendarStudy>()
  for (const row of rowsOf(layer, "study")) {
    const raw = readRecord(row, "a study row")
    const day = readDayIn(raw.day, "study.day", from, to)
    if (out.has(day)) return bad("study has the day twice: " + day)
    const minutes = raw.minutes
    if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0 || minutes > STUDY_MINUTES_MAX) return bad("study.minutes is not a number of minutes")
    out.set(day, { minutes, sessions: readInt(raw.sessions, "study.sessions", 0, STUDY_SESSIONS_MAX) })
  }
  return out
}

export function readOathLayer(layer: unknown, from: string, to: string): Map<string, CalendarOathDay> {
  const out = new Map<string, CalendarOathDay>()
  for (const row of rowsOf(layer, "oath")) {
    const raw = readRecord(row, "an oath row")
    const day = readDayIn(raw.day, "oath.day", from, to)
    if (out.has(day)) return bad("oath has the day twice: " + day)
    if (typeof raw.bathed !== "boolean") return bad("oath.bathed is not true or false")
    out.set(day, {
      water: readInt(raw.water, "oath.water", 0, OATH_WATER_MAX),
      sleepHalfHours: raw.sleep_half_hours === null || raw.sleep_half_hours === undefined ? null : readInt(raw.sleep_half_hours, "oath.sleep_half_hours", 0, OATH_SLEEP_MAX),
      face: readInt(raw.face, "oath.face", 0, OATH_FACE_MAX),
      bathed: raw.bathed,
    })
  }
  return out
}

// A day of a region or of an Oath run may lie before the range (a region that began last month): it must be a real day, nothing more.
function readAnyDay(value: unknown, field: string): string {
  return isDay(value) ? value : bad(field + " is not a day: " + String(value))
}

function readOptionalDay(value: unknown, field: string): string | null {
  return value === null || value === undefined ? null : readAnyDay(value, field)
}

// The longest region key a row may have (python/A, numpy/NP-A: far shorter in practice).
const REGION_KEY_MAX = 60
// More rows than this in one range cannot be real (the app has under 40 regions, and a run of the Oath is at least a minute long).
const REGION_ROWS_MAX = 200
const OATH_RUN_ROWS_MAX = 1000

export function readRegionsLayer(layer: unknown, from: string, to: string): CalendarRegionRow[] {
  const out: CalendarRegionRow[] = []
  const seen = new Set<string>()
  const rows = rowsOf(layer, "regions")
  if (rows.length > REGION_ROWS_MAX) return bad("regions has too many rows")
  for (const row of rows) {
    const raw = readRecord(row, "a region row")
    const key = raw.region_key
    if (typeof key !== "string" || key === "" || key.length > REGION_KEY_MAX) return bad("regions.region_key is not a region key")
    if (seen.has(key)) return bad("regions has the region twice: " + key)
    seen.add(key)
    const startedDay = readAnyDay(raw.started_day, "regions.started_day")
    const gatePassedDay = readOptionalDay(raw.gate_passed_day, "regions.gate_passed_day")
    const gateSetAsideDay = readOptionalDay(raw.gate_set_aside_day, "regions.gate_set_aside_day")
    if (gatePassedDay !== null && gateSetAsideDay !== null) return bad("regions has a region that was passed and set aside: " + key)
    const end = gatePassedDay ?? gateSetAsideDay
    if (end !== null && end < startedDay) return bad("regions has a region that ended before it started: " + key)
    if (startedDay > to || (end !== null && end < from)) return bad("regions has a region outside the range asked for: " + key)
    out.push({ regionKey: key, startedDay, gatePassedDay, gateSetAsideDay })
  }
  return out
}

export function readOathRunsLayer(layer: unknown, from: string, to: string): CalendarOathRun[] {
  const out: CalendarOathRun[] = []
  const rows = rowsOf(layer, "oath_runs")
  if (rows.length > OATH_RUN_ROWS_MAX) return bad("oath_runs has too many rows")
  for (const row of rows) {
    const raw = readRecord(row, "an Oath run row")
    const startedDay = readAnyDay(raw.started_day, "oath_runs.started_day")
    const endedDay = readOptionalDay(raw.ended_day, "oath_runs.ended_day")
    if (endedDay !== null && endedDay < startedDay) return bad("oath_runs has a run that ended before it started")
    if (startedDay > to || (endedDay !== null && endedDay < from)) return bad("oath_runs has a run outside the range asked for")
    out.push({ startedDay, endedDay })
  }
  return out
}

// The whole answer of calendar_range for the range that was asked for. The answer must name the same range.
export function readCalendarRange(value: unknown, from: string, to: string): CalendarData {
  const raw = readRecord(value, "answer")
  if (raw.from !== from || raw.to !== to) return bad("the answer is for another range")
  const layers = readRecord(raw.layers, "layers")
  let settings: ReturnType<typeof readOathSettings>
  try {
    settings = readOathSettings(raw.oath_settings)
  } catch (caught) {
    return bad("oath_settings: " + (caught instanceof Error ? caught.message : String(caught)))
  }
  return {
    from,
    to,
    study: readStudyLayer(layers.study, from, to),
    oath: readOathLayer(layers.oath, from, to),
    regions: readRegionsLayer(layers.regions, from, to),
    oathRuns: readOathRunsLayer(layers.oath_runs, from, to),
    settings,
  }
}

// What the screen says when the days could not be read (plain words, no code names).
export function calendarErrorText(kind: CalendarErrorKind): string {
  switch (kind) {
    case "NOT_SET_UP":
      return "The database does not have the Calendar yet. Run supabase/calendar.sql in the Supabase SQL Editor."
    case "NO_CONNECTION":
      return "No connection. The days could not be read."
    case "NOT_SIGNED_IN":
      return "You are signed out. Sign in again to see the Calendar."
    default:
      return "The days could not be read."
  }
}

// ---- The call ----
function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out after " + String(ms) + " ms")), ms)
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

// Turns an error of the database client into one of our names. A name raised by the SQL function arrives as the message. A database where calendar.sql was not run yet says that the function is not found: that is NOT_SET_UP, so the screen can say what to do.
export function classifyCalendarError(error: { message?: unknown; code?: unknown } | null | undefined, online: boolean): CalendarErrorKind {
  const message = typeof error?.message === "string" ? error.message : ""
  for (const name of CALENDAR_ERRORS) {
    if (new RegExp("\\b" + name + "\\b").test(message)) return name
  }
  const code = typeof error?.code === "string" ? error.code : ""
  if (code === "PGRST202" || code === "42883" || /could not find the function|function .*calendar_range.* does not exist/i.test(message)) return "NOT_SET_UP"
  const kind = classifyError(error, online)
  return kind === "NOT_SIGNED_IN" || kind === "NO_CONNECTION" ? kind : "UNKNOWN"
}

// The facts of every day from `from` to `to` (both included, written YYYY-MM-DD, at most CALENDAR_RANGE_MAX_DAYS days). A range that is not allowed is refused as BAD_RANGE before anything is sent.
export async function calendarRange(from: string, to: string): Promise<CalendarData> {
  if (!isDay(from) || !isDay(to) || to < from || daysBetween(from, to) >= CALENDAR_RANGE_MAX_DAYS) throw new CalendarError("BAD_RANGE", "from " + String(from) + " to " + String(to))
  if (supabase === null) throw new CalendarError("NOT_READY", "no database connection is set up")
  let data: unknown
  try {
    const answer = await withTimeout(supabase.rpc("calendar_range", { p_from: from, p_to: to }), REQUEST_TIMEOUT_MS)
    if (answer.error) throw new CalendarError(classifyCalendarError(answer.error, isOnline()), answer.error.message)
    data = answer.data
  } catch (caught) {
    if (caught instanceof CalendarError) throw caught
    throw new CalendarError(classifyCalendarError({ message: String(caught) }, isOnline()), String(caught))
  }
  return readCalendarRange(data, from, to)
}
// AB:CALENDAR.API:END
