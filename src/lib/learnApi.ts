import { supabase } from "@/lib/supabase"
import { GATE_LABEL_SHAPE, ITEM_ID_SHAPE, LEARN_KINDS, REGION_KEY_SHAPE, type LearnKind } from "@/lib/learnLabel"
import { isDayText, type LearnFacts, type LearnSessionUse } from "@/lib/learnRules"
import { REQUEST_TIMEOUT_MS, TimerError, classifyError, isOnline } from "@/lib/timerApi"
import { parseServerTimeMs } from "@/lib/timerMaths"

// AB:LEARN.API:START
// The calls from the app to the nine Learn functions of the database (supabase/learn_schema.sql, Packet B1), and the reading of their answers.
// Every function here either gives an answer that was checked, or throws a TimerError with a name that the screen understands (the same error class
// and the same names as the Pro Timer, timerApi.ts, because the LEARN_* names live in DATABASE_ERRORS since Packet B1b). What is tied to the SQL file:
// see CONNECTIONS.md (the Learn API connection) and the test that reads the SQL text (src/lib/learnApi.test.ts).
// The database saves FACTS only (when an item was started and done, when a region was started, when its gate was passed or set aside).
// Locked, open, late, red and green are worked out by learnRules.ts from these facts, never here and never saved.
// Every write answers the whole state, so the screen never has to guess what a write did.

// ---- What the database answers ----
export type LearnItemRow = {
  id: string // PY-13
  region: string // python/D
  startedAtMs: number // the server's clock, in ms
  startedDay: string // YYYY-MM-DD, the local day the app sent
  doneAtMs: number | null
  doneDay: string | null
}
export type LearnRegionRow = {
  key: string // python/D
  gate: string // the gate TAG, PYG-4 (the label of a session is "gate:PYG-4")
  startedAtMs: number
  startedDay: string
  gatePassedAtMs: number | null
  gatePassedDay: string | null
  gateSetAsideAtMs: number | null
  gateSetAsideDay: string | null
}
export type LearnState = {
  serverNowMs: number // the server's clock when it answered: the phone's own clock is never used for a fact
  items: LearnItemRow[]
  regions: LearnRegionRow[]
}
export const EMPTY_LEARN_STATE: LearnState = { serverNowMs: 0, items: [], regions: [] }

function bad(detail: string): never {
  throw new TimerError("BAD_REPLY", detail)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function text(row: Record<string, unknown>, key: string, shape: RegExp, what: string): string {
  const value = row[key]
  if (typeof value !== "string" || !shape.test(value)) return bad(what + " " + key + " is not in its shape")
  return value
}

function day(row: Record<string, unknown>, key: string, what: string): string {
  const value = row[key]
  if (typeof value !== "string" || !isDayText(value)) return bad(what + " " + key + " is not a day")
  return value
}

function when(row: Record<string, unknown>, key: string, what: string): number {
  const value = row[key]
  if (typeof value !== "string") return bad(what + " " + key + " is not a time")
  try {
    return parseServerTimeMs(value)
  } catch {
    return bad(what + " " + key + " is not a time")
  }
}

// A time and its day come together or not at all (the database has the same check on every pair).
function pair(row: Record<string, unknown>, atKey: string, dayKey: string, what: string): { atMs: number | null; day: string | null } {
  const at = row[atKey]
  const dayValue = row[dayKey]
  if (at === null && dayValue === null) return { atMs: null, day: null }
  if (at === null || dayValue === null || at === undefined || dayValue === undefined) return bad(what + " has " + atKey + " without " + dayKey + " or the other way round")
  return { atMs: when(row, atKey, what), day: day(row, dayKey, what) }
}

export function readLearnItemRow(json: unknown): LearnItemRow {
  if (!isRecord(json)) return bad("an item is not an object")
  const id = text(json, "id", ITEM_ID_SHAPE, "an item")
  const region = text(json, "region", REGION_KEY_SHAPE, "item " + id)
  const startedAtMs = when(json, "started_at", "item " + id)
  const startedDay = day(json, "started_day", "item " + id)
  const done = pair(json, "done_at", "done_day", "item " + id)
  if (done.atMs !== null && done.atMs < startedAtMs) return bad("item " + id + " is done before it was started")
  return { id, region, startedAtMs, startedDay, doneAtMs: done.atMs, doneDay: done.day }
}

export function readLearnRegionRow(json: unknown): LearnRegionRow {
  if (!isRecord(json)) return bad("a region is not an object")
  const key = text(json, "key", REGION_KEY_SHAPE, "a region")
  const gate = text(json, "gate", GATE_LABEL_SHAPE, "region " + key)
  const startedAtMs = when(json, "started_at", "region " + key)
  const startedDay = day(json, "started_day", "region " + key)
  const passed = pair(json, "gate_passed_at", "gate_passed_day", "region " + key)
  const aside = pair(json, "gate_set_aside_at", "gate_set_aside_day", "region " + key)
  if (passed.atMs !== null && aside.atMs !== null) return bad("region " + key + " has a gate that is passed and set aside")
  return {
    key,
    gate,
    startedAtMs,
    startedDay,
    gatePassedAtMs: passed.atMs,
    gatePassedDay: passed.day,
    gateSetAsideAtMs: aside.atMs,
    gateSetAsideDay: aside.day,
  }
}

// The answer of learn_state and of every write function. Never trust the shape of what came back.
export function readLearnState(json: unknown): LearnState {
  if (!isRecord(json)) return bad("the Learn state is not an object")
  const serverNowMs = when(json, "server_now", "the Learn state")
  const rawItems = json.items
  const rawRegions = json.regions
  if (!Array.isArray(rawItems)) return bad("the Learn state has no list of items")
  if (!Array.isArray(rawRegions)) return bad("the Learn state has no list of regions")
  const items = rawItems.map(readLearnItemRow)
  const regions = rawRegions.map(readLearnRegionRow)
  if (new Set(items.map((i) => i.id)).size !== items.length) return bad("an item is listed twice")
  if (new Set(regions.map((r) => r.key)).size !== regions.length) return bad("a region is listed twice")
  const keys = new Set(regions.map((r) => r.key))
  for (const item of items) {
    if (!keys.has(item.region)) return bad("item " + item.id + " is in region " + item.region + ", which is not started")
  }
  return { serverNowMs, items, regions }
}

// The facts that learnRules.ts works from (days only: the rules judge by local days, never by the clock of the phone).
export function factsFromState(state: LearnState): LearnFacts {
  const items: Record<string, { startedDay: string; doneDay: string | null }> = {}
  for (const item of state.items) items[item.id] = { startedDay: item.startedDay, doneDay: item.doneDay }
  const regions: Record<string, { startedDay: string; gatePassedDay: string | null; gateSetAsideDay: string | null }> = {}
  for (const region of state.regions) {
    regions[region.key] = { startedDay: region.startedDay, gatePassedDay: region.gatePassedDay, gateSetAsideDay: region.gateSetAsideDay }
  }
  return { items, regions }
}

// The answer of learn_time_use: the saved Learn sessions added up per (what, via, kind). One row becomes one LearnSessionUse
// (learnTimeTotals adds them up by item and gate). The numbers for a redo (best time, runs) are read by the later packet that shows them.
export function readLearnTimeUse(json: unknown): LearnSessionUse[] {
  if (!Array.isArray(json)) return bad("the Learn time is not a list")
  return json.map((row): LearnSessionUse => {
    if (!isRecord(row)) return bad("a Learn time row is not an object")
    const what = row.what
    const via = row.via
    const kind = row.kind
    const seconds = row.seconds
    if (what !== null && typeof what !== "string") return bad("a Learn time row has a label that is not text")
    if (via !== null && typeof via !== "string") return bad("a Learn time row has a source that is not text")
    if (kind !== null && !(typeof kind === "string" && (LEARN_KINDS as readonly string[]).includes(kind))) return bad("a Learn time row has a kind that is not known")
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return bad("a Learn time row has seconds that are not a number")
    return { what, via, kind: kind as LearnKind | null, finished: null, seconds }
  })
}

export type RelabelReply = { id: string; what: string | null; via: string | null; kind: LearnKind | null; finished: boolean | null }

export function readRelabelReply(json: unknown): RelabelReply {
  if (!isRecord(json)) return bad("the relabel answer is not an object")
  const { id, what, via, kind, finished } = json
  if (typeof id !== "string" || id === "") return bad("the relabel answer has no session id")
  if (what !== null && typeof what !== "string") return bad("the relabel answer has a label that is not text")
  if (via !== null && typeof via !== "string") return bad("the relabel answer has a source that is not text")
  if (kind !== null && !(typeof kind === "string" && (LEARN_KINDS as readonly string[]).includes(kind))) return bad("the relabel answer has a kind that is not known")
  if (finished !== null && typeof finished !== "boolean") return bad("the relabel answer has a finished flag that is not yes or no")
  return { id, what, via, kind: kind as LearnKind | null, finished }
}

// ---- The calls ----
type Args = Record<string, string | boolean | null>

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

// The same waiting time and the same error names as timerApi.ts. A call that has not answered counts as "no connection": the write may or may not
// have reached the server, so the screen reads the state again (learnState) before it shows anything.
async function call(name: string, args?: Args): Promise<unknown> {
  if (supabase === null) throw new TimerError("NOT_READY", "no database connection is set up")
  try {
    const { data, error } = await withTimeout(supabase.rpc(name, args), REQUEST_TIMEOUT_MS)
    if (error) throw new TimerError(classifyError(error, isOnline()), error.message)
    return data
  } catch (caught) {
    if (caught instanceof TimerError) throw caught
    throw new TimerError(classifyError({ message: String(caught) }, isOnline()), String(caught))
  }
}

// The shapes are checked here too, before anything is sent, with the names the database would raise (learn_schema.sql checks the same shapes).
function checkItem(item: string): void {
  if (!ITEM_ID_SHAPE.test(item)) throw new TimerError("LEARN_BAD_ITEM", item)
}
function checkRegion(region: string): void {
  if (!REGION_KEY_SHAPE.test(region)) throw new TimerError("LEARN_BAD_REGION", region)
}
function checkGate(gate: string): void {
  if (!GATE_LABEL_SHAPE.test(gate)) throw new TimerError("LEARN_BAD_GATE", gate)
}
function checkZone(zone: string): void {
  if (zone === "") throw new TimerError("LEARN_BAD_TZ", "the time zone is empty")
}

export async function learnState(): Promise<LearnState> {
  return readLearnState(await call("learn_state"))
}

// Start an item (it starts its region too). The first Start stands: two devices make one start.
export async function learnStart(item: string, region: string, zone: string): Promise<LearnState> {
  checkItem(item)
  checkRegion(region)
  checkZone(zone)
  return readLearnState(await call("learn_start", { p_item: item, p_region: region, p_tz: zone }))
}

// Done. The first Done stands.
export async function learnDone(item: string, zone: string): Promise<LearnState> {
  checkItem(item)
  checkZone(zone)
  return readLearnState(await call("learn_done", { p_item: item, p_tz: zone }))
}

// Undo Done (back to started). The database refuses with LEARN_GATE_PASSED or LEARN_GATE_STARTED when the gate of the region has been passed or started.
export async function learnUndoDone(item: string): Promise<LearnState> {
  checkItem(item)
  return readLearnState(await call("learn_undo_done", { p_item: item }))
}

// Undo a Start (Packet C1c, CONNECTIONS.md C88): the item is not started any more, and its region goes back to not started too when nothing else holds it.
// The database refuses with LEARN_ALREADY_DONE (the item is done: Undo Done comes first) and LEARN_HAS_TIME (a timer session, saved or running, carries this item). An item that is not started is not an error: the answer is the state as it is.
export async function learnUndoStart(item: string): Promise<LearnState> {
  checkItem(item)
  return readLearnState(await call("learn_undo_start", { p_item: item }))
}

// The three gate calls are here so that the packet with the gate screens needs no new data code. No screen calls them yet.
export async function learnGatePass(gate: string, zone: string): Promise<LearnState> {
  checkGate(gate)
  checkZone(zone)
  return readLearnState(await call("learn_gate_pass", { p_gate: gate, p_tz: zone }))
}

export async function learnGateSetAside(gate: string, zone: string): Promise<LearnState> {
  checkGate(gate)
  checkZone(zone)
  return readLearnState(await call("learn_gate_set_aside", { p_gate: gate, p_tz: zone }))
}

export async function learnGateResume(gate: string): Promise<LearnState> {
  checkGate(gate)
  return readLearnState(await call("learn_gate_resume", { p_gate: gate }))
}

export async function learnTimeUse(): Promise<LearnSessionUse[]> {
  return readLearnTimeUse(await call("learn_time_use"))
}

// Change the Learn label of a SAVED session (what, source, kind and, for a redo, finished). A null argument clears that part; the database checks the rest.
export async function learnRelabel(session: string, what: string | null, via: string | null, kind: LearnKind | null, finished: boolean | null = null): Promise<RelabelReply> {
  if (session === "") throw new TimerError("LEARN_SESSION_NOT_FOUND", "the session id is empty")
  const args: Args = { p_session: session, p_what: what, p_via: via, p_kind: kind }
  if (finished !== null) args.p_finished = finished
  return readRelabelReply(await call("learn_relabel", args))
}
// AB:LEARN.API:END
