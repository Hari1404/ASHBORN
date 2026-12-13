import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import dayScoreSql from "../../supabase/day_score.sql?raw"
import schemaSql from "../../supabase/timer_schema.sql?raw"
import learnSql from "../../supabase/learn_schema.sql?raw"
import dayScoreDecisions from "../../DECISIONS_DAY_SCORE.md?raw"
import tagsDecisions from "../../DECISIONS_TAGS.md?raw"

// The database client is replaced by a fake one, so no test ever calls the network.
const holder = vi.hoisted(() => ({ client: null as null | { rpc: (...args: unknown[]) => unknown; from?: (table: string) => unknown } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return holder.client
  },
}))

import {
  DATABASE_ERRORS,
  DAY_SESSION_COLUMNS,
  DAY_WORDS,
  REQUEST_TIMEOUT_MS,
  TimerError,
  classifyError,
  deviceTimeZone,
  isOnline,
  joinDayTags,
  orderTagsByUse,
  readDayScore,
  readDaySessionRows,
  readDayTotal,
  readEndReply,
  readRunningReply,
  readStateReply,
  readTag,
  readTagList,
  readTagUse,
  readTimerRow,
  timerDayScore,
  timerDaySessions,
  timerDayTotal,
  timerEnd,
  timerPause,
  timerResume,
  timerStart,
  timerState,
  timerTagAdd,
  timerTagArchive,
  timerTagList,
  timerTagRename,
  timerTagUse,
  type TimerErrorKind,
} from "./timerApi"

// AB:TIMER.TESTS:START
function kindOf(run: () => unknown): TimerErrorKind | "no error" {
  try {
    run()
  } catch (error) {
    return error instanceof TimerError ? error.kind : "UNKNOWN"
  }
  return "no error"
}

async function kindOfAsync(run: () => Promise<unknown>): Promise<TimerErrorKind | "no error"> {
  try {
    await run()
  } catch (error) {
    return error instanceof TimerError ? error.kind : "UNKNOWN"
  }
  return "no error"
}

const RUNNING = {
  started_at: "2026-10-06T09:30:00.123456+00:00",
  tz: "Asia/Kolkata",
  status: "running",
  paused_at: null,
  paused_seconds: 0,
  cap_at: "2026-10-06T18:30:00+00:00",
}

const PAUSED = { ...RUNNING, status: "paused", paused_at: "2026-10-06T09:40:00+00:00", paused_seconds: 12.345678 }

const SERVER_NOW = "2026-10-06T10:00:00.500000+00:00"
const SERVER_NOW_MS = Date.parse("2026-10-06T10:00:00.500Z")

const SAVED = {
  server_now: SERVER_NOW,
  saved: true,
  capped: false,
  session: { id: "abc", day: "2026-10-06", started_at: RUNNING.started_at, ended_at: SERVER_NOW, active_seconds: 125 },
}

const NOT_SAVED = { server_now: SERVER_NOW, saved: false, capped: false, session: null }

// A fake database client that answers every call with the given data. It returns the fake function so a test can look at the calls.
function answer(data: unknown) {
  const rpc = vi.fn(async (..._args: unknown[]) => ({ data, error: null as unknown }))
  holder.client = { rpc }
  return rpc
}

function fail(error: unknown) {
  const rpc = vi.fn(async (..._args: unknown[]) => ({ data: null, error }))
  holder.client = { rpc }
  return rpc
}

beforeEach(() => {
  holder.client = null
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  holder.client = null
})

describe("the error names", () => {
  it("are the 26 names the database functions raise: the ten of the timer and the tags, the twelve LEARN_ names (Packet B1b), LEARN_HAS_TIME (Packet C1c) and the three SWITCH_ names (Packet C2)", () => {
    expect([...DATABASE_ERRORS]).toEqual([
      "ALREADY_RUNNING", "NOT_RUNNING", "NOT_PAUSED", "DAY_ENDED", "BAD_TIMEZONE", "NOT_SIGNED_IN", "BAD_TAG_NAME", "TAG_NAME_TAKEN", "TAG_LIMIT", "TAG_NOT_FOUND",
      "LEARN_WITH_TAG", "LEARN_BAD_LABEL", "LEARN_NOT_STARTED", "LEARN_ALREADY_DONE", "LEARN_NOT_FINISHED", "LEARN_GATE_PASSED", "LEARN_GATE_STARTED",
      "LEARN_BAD_GATE", "LEARN_BAD_ITEM", "LEARN_BAD_REGION", "LEARN_BAD_TZ", "LEARN_SESSION_NOT_FOUND",
      "LEARN_HAS_TIME", "SWITCH_NO_LEARN", "SWITCH_SAME_SIDE", "SWITCH_LIMIT",
    ])
  })

  it("finds a LEARN_ name in the message of a database error, and keeps the older names working", () => {
    expect(classifyError({ message: "LEARN_NOT_FINISHED" }, true)).toBe("LEARN_NOT_FINISHED")
    expect(classifyError({ message: "LEARN_GATE_PASSED" }, true)).toBe("LEARN_GATE_PASSED")
    expect(classifyError({ message: "LEARN_BAD_LABEL" }, true)).toBe("LEARN_BAD_LABEL")
    expect(classifyError({ message: "ALREADY_RUNNING" }, true)).toBe("ALREADY_RUNNING")
    expect(classifyError({ message: "NOT_RUNNING" }, true)).toBe("NOT_RUNNING")
  })

  it("a TimerError carries its kind, and its message starts with the kind", () => {
    const plain = new TimerError("BAD_REPLY")
    expect(plain).toBeInstanceOf(Error)
    expect(plain.kind).toBe("BAD_REPLY")
    expect(plain.name).toBe("TimerError")
    expect(plain.message).toBe("BAD_REPLY")
    expect(new TimerError("UNKNOWN", "boom").message).toBe("UNKNOWN: boom")
  })
})

describe("classifyError", () => {
  it.each(DATABASE_ERRORS)("a database error name in the message is that name: %s", (name) => {
    expect(classifyError({ message: name }, true)).toBe(name)
    expect(classifyError({ message: "P0001: " + name + " (hint)" }, true)).toBe(name)
  })

  it("a database error name wins over a lost connection, because the database did answer", () => {
    expect(classifyError({ message: "DAY_ENDED" }, false)).toBe("DAY_ENDED")
  })

  it("a name that is only part of a longer word is not a name", () => {
    expect(classifyError({ message: "XNOT_RUNNING" }, true)).toBe("UNKNOWN")
    expect(classifyError({ message: "NOT_RUNNING_AT_ALL" }, true)).toBe("UNKNOWN")
  })

  it.each([
    [{ code: "PGRST301", message: "x" }],
    [{ code: "PGRST303", message: "x" }],
    [{ message: "JWT expired" }],
    [{ message: "invalid jwt: malformed" }],
  ])("an expired or missing sign in is NOT_SIGNED_IN: %j", (error) => {
    expect(classifyError(error, true)).toBe("NOT_SIGNED_IN")
    expect(classifyError(error, false)).toBe("NOT_SIGNED_IN")
  })

  it("jwt inside a longer word is not a sign in problem", () => {
    expect(classifyError({ message: "jwtx" }, true)).toBe("UNKNOWN")
  })

  it.each([
    "Failed to fetch",
    "TypeError: NetworkError when attempting to fetch resource.",
    "Network request failed",
    "Load failed",
    "fetch failed",
    "timed out after 15000 ms",
    "Request timeout",
    "The operation was aborted",
    "You are offline",
  ])("words of a lost connection are NO_CONNECTION: %s", (message) => {
    expect(classifyError({ message }, true)).toBe("NO_CONNECTION")
  })

  it("when the browser says it is offline, any other error is NO_CONNECTION", () => {
    expect(classifyError({ message: "something strange" }, false)).toBe("NO_CONNECTION")
    expect(classifyError(null, false)).toBe("NO_CONNECTION")
  })

  it("an error that is none of these is UNKNOWN, also when there is no usable message", () => {
    expect(classifyError({ message: "something strange" }, true)).toBe("UNKNOWN")
    expect(classifyError(null, true)).toBe("UNKNOWN")
    expect(classifyError(undefined, true)).toBe("UNKNOWN")
    expect(classifyError({ message: 123 }, true)).toBe("UNKNOWN")
    expect(classifyError({ code: 5 }, true)).toBe("UNKNOWN")
  })

  it("a message that is not text is not read, even when its text form would hold a name or a network word", () => {
    expect(classifyError({ message: ["NOT_RUNNING"] }, true)).toBe("UNKNOWN")
    expect(classifyError({ message: ["Failed to fetch"] }, true)).toBe("UNKNOWN")
    expect(classifyError({ message: { toString: () => "JWT expired" } }, true)).toBe("UNKNOWN")
    expect(classifyError({ message: ["NOT_RUNNING"] }, false)).toBe("NO_CONNECTION")
  })
})

describe("isOnline and deviceTimeZone", () => {
  it("is online when the browser says so, or says nothing", () => {
    vi.stubGlobal("navigator", { onLine: true })
    expect(isOnline()).toBe(true)
    vi.stubGlobal("navigator", {})
    expect(isOnline()).toBe(true)
    vi.stubGlobal("navigator", undefined)
    expect(isOnline()).toBe(true)
  })

  it("is offline only when the browser says onLine is false", () => {
    vi.stubGlobal("navigator", { onLine: false })
    expect(isOnline()).toBe(false)
  })

  it("gives the time zone of the device", () => {
    expect(deviceTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ timeZone: "Asia/Kolkata" } as Intl.ResolvedDateTimeFormatOptions)
    expect(deviceTimeZone()).toBe("Asia/Kolkata")
  })

  it("a device that gives no time zone is BAD_TIMEZONE", () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
    spy.mockReturnValue({ timeZone: "" } as Intl.ResolvedDateTimeFormatOptions)
    expect(kindOf(() => deviceTimeZone())).toBe("BAD_TIMEZONE")
    spy.mockReturnValue({ timeZone: undefined } as unknown as Intl.ResolvedDateTimeFormatOptions)
    expect(kindOf(() => deviceTimeZone())).toBe("BAD_TIMEZONE")
  })
})

describe("readTimerRow: the learn label (Packet C1)", () => {
  const LEARN = { what: "item:PY-5", via: "own", kind: "first" }

  it("gives the row no learn key when the database sends none, null, or an empty label", () => {
    expect("learn" in readTimerRow(RUNNING)).toBe(false)
    expect("learn" in readTimerRow({ ...RUNNING, learn: null })).toBe(false)
    expect("learn" in readTimerRow({ ...RUNNING, learn: { what: null, via: null, kind: null } })).toBe(false)
  })

  it("reads a label with an item, and a label with only a source", () => {
    expect(readTimerRow({ ...RUNNING, learn: LEARN }).learn).toEqual(LEARN)
    expect(readTimerRow({ ...RUNNING, learn: { what: null, via: "progit", kind: null } }).learn).toEqual({ what: null, via: "progit", kind: null })
  })

  it("answers BAD_REPLY for a label that is not an object, has a part that is not text, or has bad shapes", () => {
    for (const learn of ["item:PY-5", 5, [], { what: 5, via: null, kind: null }, { what: "item:PY-5", via: "own", kind: null }, { what: null, via: null, kind: "first" }, { what: "nonsense", via: null, kind: "first" }]) {
      expect(kindOf(() => readTimerRow({ ...RUNNING, learn }))).toBe("BAD_REPLY")
    }
  })

  it("keeps the tag and the label apart: a row can have either", () => {
    const row = readTimerRow({ ...RUNNING, tag: TAG_A, learn: LEARN })
    expect(row.tag).toEqual(TAG_A)
    expect(row.learn).toEqual(LEARN)
  })
})

describe("readTimerRow", () => {
  it("reads a running session and a paused session", () => {
    expect(readTimerRow(RUNNING)).toEqual(RUNNING)
    expect(readTimerRow(PAUSED)).toEqual(PAUSED)
  })

  it("gives back only the six fields of a TimerRow", () => {
    const row = readTimerRow({ ...RUNNING, id: "x", extra: 1 })
    expect(Object.keys(row).sort()).toEqual(["cap_at", "paused_at", "paused_seconds", "started_at", "status", "tz"])
  })

  it.each([[null], [undefined], ["text"], [5], [[]], [true]])("something that is not an object is BAD_REPLY: %j", (value) => {
    expect(kindOf(() => readTimerRow(value))).toBe("BAD_REPLY")
  })

  it.each([
    ["started_at missing", { ...RUNNING, started_at: undefined }],
    ["started_at is a number", { ...RUNNING, started_at: 1790000000 }],
    ["started_at is not a time", { ...RUNNING, started_at: "yesterday" }],
    ["started_at is a date that does not exist", { ...RUNNING, started_at: "2026-13-01T09:30:00+00:00" }],
    ["cap_at missing", { ...RUNNING, cap_at: undefined }],
    ["cap_at is not a time", { ...RUNNING, cap_at: "midnight" }],
    ["tz missing", { ...RUNNING, tz: undefined }],
    ["tz is empty", { ...RUNNING, tz: "" }],
    ["tz is a number", { ...RUNNING, tz: 5 }],
    ["status missing", { ...RUNNING, status: undefined }],
    ["status is another word", { ...RUNNING, status: "stopped" }],
    ["status in capital letters", { ...RUNNING, status: "RUNNING" }],
    ["running with a paused_at", { ...RUNNING, paused_at: "2026-10-06T09:40:00+00:00" }],
    ["running with paused_at missing", { ...RUNNING, paused_at: undefined }],
    ["paused without paused_at", { ...PAUSED, paused_at: null }],
    ["paused with a bad paused_at", { ...PAUSED, paused_at: "later" }],
    ["paused_seconds missing", { ...RUNNING, paused_seconds: undefined }],
    ["paused_seconds is text", { ...RUNNING, paused_seconds: "5" }],
    ["paused_seconds is negative", { ...RUNNING, paused_seconds: -1 }],
    ["paused_seconds is not a number", { ...RUNNING, paused_seconds: Number.NaN }],
    ["paused_seconds is infinite", { ...RUNNING, paused_seconds: Number.POSITIVE_INFINITY }],
  ])("a session with a problem is BAD_REPLY: %s", (_name, value) => {
    expect(kindOf(() => readTimerRow(value))).toBe("BAD_REPLY")
  })

  it("paused_seconds may have a fraction, and 0 is fine", () => {
    expect(readTimerRow({ ...RUNNING, paused_seconds: 0 }).paused_seconds).toBe(0)
    expect(readTimerRow({ ...RUNNING, paused_seconds: 0.000001 }).paused_seconds).toBe(0.000001)
  })
})

describe("readStateReply, readRunningReply, readEndReply, readDayTotal", () => {
  it("reads the state with nothing running, and with a running session", () => {
    expect(readStateReply({ server_now: SERVER_NOW, running: null })).toEqual({ serverNowMs: SERVER_NOW_MS, row: null })
    expect(readStateReply({ server_now: SERVER_NOW, running: RUNNING })).toEqual({ serverNowMs: SERVER_NOW_MS, row: RUNNING })
  })

  it.each([
    ["not an object", "x"],
    ["an array", []],
    ["server_now missing", { running: null }],
    ["server_now is a number", { server_now: 5, running: null }],
    ["server_now is not a time", { server_now: "now", running: null }],
    ["running missing", { server_now: SERVER_NOW }],
    ["running is broken", { server_now: SERVER_NOW, running: { ...RUNNING, status: "x" } }],
  ])("a state answer with a problem is BAD_REPLY: %s", (_name, value) => {
    expect(kindOf(() => readStateReply(value))).toBe("BAD_REPLY")
  })

  it("an answer to start, pause or resume must hold a session", () => {
    expect(readRunningReply({ server_now: SERVER_NOW, running: PAUSED })).toEqual({ serverNowMs: SERVER_NOW_MS, row: PAUSED })
    expect(kindOf(() => readRunningReply({ server_now: SERVER_NOW, running: null }))).toBe("BAD_REPLY")
  })

  it("reads the answer of a saved session and of a session that was not saved", () => {
    expect(readEndReply(SAVED)).toEqual({ serverNowMs: SERVER_NOW_MS, saved: true, capped: false, seconds: 125, day: "2026-10-06" })
    expect(readEndReply({ ...SAVED, capped: true }).capped).toBe(true)
    expect(readEndReply(NOT_SAVED)).toEqual({ serverNowMs: SERVER_NOW_MS, saved: false, capped: false, seconds: null, day: null })
    expect(readEndReply({ ...NOT_SAVED, capped: true }).capped).toBe(true)
  })

  it.each([
    ["not an object", 5],
    ["server_now missing", { ...SAVED, server_now: undefined }],
    ["saved is text", { ...SAVED, saved: "true" }],
    ["saved is a number", { ...SAVED, saved: 1 }],
    ["saved missing", { ...SAVED, saved: undefined }],
    ["capped is text", { ...SAVED, capped: "false" }],
    ["capped missing", { ...SAVED, capped: undefined }],
    ["not saved but a session is there", { ...NOT_SAVED, session: SAVED.session }],
    ["saved but the session is null", { ...SAVED, session: null }],
    ["saved but the session is text", { ...SAVED, session: "x" }],
    ["active_seconds has a fraction", { ...SAVED, session: { ...SAVED.session, active_seconds: 125.5 } }],
    ["active_seconds is negative", { ...SAVED, session: { ...SAVED.session, active_seconds: -1 } }],
    ["active_seconds is text", { ...SAVED, session: { ...SAVED.session, active_seconds: "125" } }],
    ["active_seconds missing", { ...SAVED, session: { ...SAVED.session, active_seconds: undefined } }],
    ["day is not a date", { ...SAVED, session: { ...SAVED.session, day: "2026-10-6" } }],
    ["day is written the other way round", { ...SAVED, session: { ...SAVED.session, day: "06-10-2026" } }],
    ["day is a number", { ...SAVED, session: { ...SAVED.session, day: 20261006 } }],
    ["day has more after the date", { ...SAVED, session: { ...SAVED.session, day: "2026-10-06T10:00:00" } }],
    ["day has more before the date", { ...SAVED, session: { ...SAVED.session, day: "x2026-10-06" } }],
  ])("an end answer with a problem is BAD_REPLY: %s", (_name, value) => {
    expect(kindOf(() => readEndReply(value))).toBe("BAD_REPLY")
  })

  it("an array is refused as an object, and the reason says so", () => {
    expect(() => readTimerRow([])).toThrow("the running session is not an object")
    expect(() => readStateReply([])).toThrow("the answer is not an object")
    expect(() => readEndReply([])).toThrow("the answer is not an object")
    expect(() => readEndReply({ ...SAVED, session: [] })).toThrow("session is missing")
  })

  it("a saved session of 0 seconds is read as it is", () => {
    expect(readEndReply({ ...SAVED, session: { ...SAVED.session, active_seconds: 0 } }).seconds).toBe(0)
  })

  it("reads a day total of whole seconds", () => {
    expect(readDayTotal(0)).toBe(0)
    expect(readDayTotal(5400)).toBe(5400)
  })

  it.each([[-1], [1.5], ["100"], [null], [undefined], [Number.NaN], [Number.POSITIVE_INFINITY], [{}]])("a day total that is not a whole number of 0 or more is BAD_REPLY: %j", (value) => {
    expect(kindOf(() => readDayTotal(value))).toBe("BAD_REPLY")
  })
})

describe("the calls to the database", () => {
  it("each call names its database function and sends its arguments by the names the SQL uses", async () => {
    const running = { server_now: SERVER_NOW, running: RUNNING }
    let rpc = answer(running)
    await timerState()
    expect(rpc).toHaveBeenCalledWith("timer_state", undefined)
    rpc = answer(5400)
    expect(await timerDayTotal("2026-10-06")).toBe(5400)
    expect(rpc).toHaveBeenCalledWith("timer_day_total", { p_day: "2026-10-06" })
    rpc = answer(running)
    await timerStart("Asia/Kolkata")
    expect(rpc).toHaveBeenCalledWith("timer_start", { p_tz: "Asia/Kolkata" })
    rpc = answer(running)
    await timerPause()
    expect(rpc).toHaveBeenCalledWith("timer_pause", undefined)
    rpc = answer(running)
    await timerResume()
    expect(rpc).toHaveBeenCalledWith("timer_resume", undefined)
    rpc = answer(SAVED)
    expect(await timerEnd()).toEqual({ serverNowMs: SERVER_NOW_MS, saved: true, capped: false, seconds: 125, day: "2026-10-06" })
    expect(rpc).toHaveBeenCalledWith("timer_end", undefined)
  })

  it("every call hands back the checked answer", async () => {
    answer({ server_now: SERVER_NOW, running: PAUSED })
    expect(await timerState()).toEqual({ serverNowMs: SERVER_NOW_MS, row: PAUSED })
    expect(await timerPause()).toEqual({ serverNowMs: SERVER_NOW_MS, row: PAUSED })
    expect(await timerResume()).toEqual({ serverNowMs: SERVER_NOW_MS, row: PAUSED })
    expect(await timerStart("Asia/Kolkata")).toEqual({ serverNowMs: SERVER_NOW_MS, row: PAUSED })
  })

  it("without a database client every call is NOT_READY", async () => {
    holder.client = null
    for (const run of [() => timerState(), () => timerDayTotal("2026-10-06"), () => timerStart("Asia/Kolkata"), () => timerPause(), () => timerResume(), () => timerEnd()]) {
      expect(await kindOfAsync(run)).toBe("NOT_READY")
    }
  })

  it("a name raised by a database function comes back as that name", async () => {
    fail({ message: "ALREADY_RUNNING", code: "P0001" })
    expect(await kindOfAsync(() => timerStart("Asia/Kolkata"))).toBe("ALREADY_RUNNING")
    fail({ message: "NOT_RUNNING", code: "P0001" })
    expect(await kindOfAsync(() => timerEnd())).toBe("NOT_RUNNING")
  })

  it("an expired sign in comes back as NOT_SIGNED_IN", async () => {
    fail({ message: "JWT expired", code: "PGRST301" })
    expect(await kindOfAsync(() => timerState())).toBe("NOT_SIGNED_IN")
  })

  it("an error of the network comes back as NO_CONNECTION, also when the client throws instead of answering", async () => {
    fail({ message: "Failed to fetch" })
    expect(await kindOfAsync(() => timerState())).toBe("NO_CONNECTION")
    holder.client = {
      rpc: () => {
        throw new TypeError("Failed to fetch")
      },
    }
    expect(await kindOfAsync(() => timerState())).toBe("NO_CONNECTION")
    holder.client = { rpc: () => Promise.reject(new TypeError("Load failed")) }
    expect(await kindOfAsync(() => timerState())).toBe("NO_CONNECTION")
  })

  it("an unknown failure is UNKNOWN, unless the browser says it is offline", async () => {
    holder.client = { rpc: () => Promise.reject(new Error("boom")) }
    expect(await kindOfAsync(() => timerState())).toBe("UNKNOWN")
    vi.stubGlobal("navigator", { onLine: false })
    expect(await kindOfAsync(() => timerState())).toBe("NO_CONNECTION")
  })

  it("an error that the client returns counts as NO_CONNECTION when the browser says it is offline, and as UNKNOWN when it does not", async () => {
    fail({ message: "something strange" })
    expect(await kindOfAsync(() => timerState())).toBe("UNKNOWN")
    vi.stubGlobal("navigator", { onLine: false })
    expect(await kindOfAsync(() => timerState())).toBe("NO_CONNECTION")
  })

  it("keeps the message of the error once, and does not wrap it again", async () => {
    async function messageOf(run: () => Promise<unknown>): Promise<string> {
      try {
        await run()
      } catch (error) {
        return error instanceof Error ? error.message : "not an error"
      }
      return "no error"
    }
    fail({ message: "boom detail" })
    expect(await messageOf(() => timerState())).toBe("UNKNOWN: boom detail")
    fail({ message: "ALREADY_RUNNING" })
    expect(await messageOf(() => timerStart("Asia/Kolkata"))).toBe("ALREADY_RUNNING: ALREADY_RUNNING")
    holder.client = { rpc: () => Promise.reject(new Error("boom")) }
    expect(await messageOf(() => timerState())).toBe("UNKNOWN: Error: boom")
  })

  it("an answer in a wrong shape is BAD_REPLY, not a crash", async () => {
    answer({})
    expect(await kindOfAsync(() => timerState())).toBe("BAD_REPLY")
    answer(null)
    expect(await kindOfAsync(() => timerEnd())).toBe("BAD_REPLY")
    answer("5400")
    expect(await kindOfAsync(() => timerDayTotal("2026-10-06"))).toBe("BAD_REPLY")
    answer({ server_now: SERVER_NOW, running: null })
    expect(await kindOfAsync(() => timerPause())).toBe("BAD_REPLY")
  })

  it("a call that does not answer within 15 seconds is NO_CONNECTION, not before", async () => {
    expect(REQUEST_TIMEOUT_MS).toBe(15000)
    vi.useFakeTimers()
    holder.client = { rpc: () => new Promise(() => {}) }
    let outcome: string = "waiting"
    const run = kindOfAsync(() => timerState()).then((kind) => {
      outcome = kind
    })
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1)
    expect(outcome).toBe("waiting")
    await vi.advanceTimersByTimeAsync(1)
    await run
    expect(outcome).toBe("NO_CONNECTION")
  })

  it("an answer in time leaves no timer behind", async () => {
    vi.useFakeTimers()
    answer({ server_now: SERVER_NOW, running: null })
    await timerState()
    expect(vi.getTimerCount()).toBe(0)
    fail({ message: "boom" })
    await kindOfAsync(() => timerState())
    expect(vi.getTimerCount()).toBe(0)
    holder.client = { rpc: () => Promise.reject(new Error("boom")) }
    await kindOfAsync(() => timerState())
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("the SQL files say what the app expects (the text of supabase/timer_schema.sql and supabase/learn_schema.sql is read)", () => {
  it("raises every error name of DATABASE_ERRORS, and no other name", () => {
    // Packet B1b: the twelve LEARN_ names are in DATABASE_ERRORS. LEARN_WITH_TAG and LEARN_BAD_LABEL come from timer_start (timer_schema.sql);
    // the learn functions and learn_check_label (learn_schema.sql) raise the others. The two files together raise exactly the list.
    const raisedIn = (sql: string) => new Set([...sql.matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1]))
    const timerNames = raisedIn(schemaSql)
    const learnNames = raisedIn(learnSql)
    expect(timerNames.has("LEARN_WITH_TAG")).toBe(true)
    expect(timerNames.has("LEARN_BAD_LABEL")).toBe(true)
    const all = new Set([...timerNames, ...learnNames])
    expect([...all].sort()).toEqual([...DATABASE_ERRORS].sort())
  })

  it("has the eleven functions the app calls, with the argument names the app sends", () => {
    for (const signature of ["timer_state()", "timer_day_total(p_day date)", "timer_start(p_tz text, p_tag_id uuid default null, p_learn_what text default null, p_learn_via text default null, p_learn_kind text default null)", "timer_pause()", "timer_resume()", "timer_end(p_finished boolean default null)", "timer_tag_list()", "timer_tag_add(p_name text)", "timer_tag_rename(p_id uuid, p_name text)", "timer_tag_archive(p_id uuid)", "timer_tag_use()"]) {
      expect(schemaSql).toContain("create or replace function public." + signature)
    }
  })

  it("sends the keys of the answers that the app reads", () => {
    for (const key of ["server_now", "running", "saved", "capped", "session", "day", "active_seconds"]) {
      expect(schemaSql).toContain("'" + key + "'")
    }
  })

  it("sends the six fields of a running session that readTimerRow reads", () => {
    for (const key of Object.keys(RUNNING)) {
      expect(schemaSql).toContain("'" + key + "'")
    }
  })
})

const TAG_A = { id: "3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b11", name: "Python" }
const TAG_B = { id: "9a1c7e44-0b52-4f3d-8e6a-5c2d1f7b3a90", name: "Book" }

describe("the tags: the readers and the calls (Packet 10B)", () => {
  it("reads one tag into its id and its name, and leaves out any other key", () => {
    expect(readTag(TAG_A)).toEqual(TAG_A)
    expect(readTag({ ...TAG_A, extra: 1 })).toEqual(TAG_A)
  })

  it("refuses a tag that is not an object, has no id like a uuid, or has no name", () => {
    for (const value of [null, undefined, "Python", 5, [], [TAG_A]]) expect(kindOf(() => readTag(value))).toBe("BAD_REPLY")
    for (const id of [undefined, null, 5, "", "abc", "3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b1", "3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b1g"]) {
      expect(kindOf(() => readTag({ ...TAG_A, id }))).toBe("BAD_REPLY")
    }
    for (const name of [undefined, null, 5, "", ["Python"]]) expect(kindOf(() => readTag({ ...TAG_A, name }))).toBe("BAD_REPLY")
  })

  it("says in the reason which part of the tag is wrong", () => {
    expect(() => readTag("Python")).toThrow("the tag is not an object")
    expect(() => readTag({ ...TAG_A, id: "abc" })).toThrow("the tag id is not an id")
    expect(() => readTag({ ...TAG_A, name: "" })).toThrow("the tag name is not text")
  })

  it("reads a list of tags in the order sent, and an empty list", () => {
    expect(readTagList([TAG_A, TAG_B])).toEqual([TAG_A, TAG_B])
    expect(readTagList([])).toEqual([])
  })

  it("refuses an answer that is not a list, a list with a wrong tag in it, and the same tag twice", () => {
    for (const value of [null, undefined, {}, "[]", 0, TAG_A]) expect(kindOf(() => readTagList(value))).toBe("BAD_REPLY")
    expect(kindOf(() => readTagList([TAG_A, { id: "x", name: "Book" }]))).toBe("BAD_REPLY")
    expect(() => readTagList([TAG_A, TAG_A])).toThrow("the tag list holds the same tag twice")
    expect(kindOf(() => readTagList([TAG_A, { ...TAG_A, id: TAG_A.id.toUpperCase() }]))).toBe("BAD_REPLY")
  })

  it("timerTagList calls timer_tag_list with no arguments and hands back the checked list", async () => {
    const rpc = answer([TAG_A, TAG_B])
    expect(await timerTagList()).toEqual([TAG_A, TAG_B])
    expect(rpc).toHaveBeenCalledWith("timer_tag_list", undefined)
  })

  it("timerTagAdd sends the name as typed, by the argument name p_name", async () => {
    const rpc = answer(TAG_A)
    expect(await timerTagAdd("  Python ")).toEqual(TAG_A)
    expect(rpc).toHaveBeenCalledWith("timer_tag_add", { p_name: "  Python " })
  })

  it("timerTagRename sends p_id and p_name, timerTagArchive sends p_id, and both hand back the tag", async () => {
    let rpc = answer({ ...TAG_A, name: "Coding" })
    expect(await timerTagRename(TAG_A.id, "Coding")).toEqual({ id: TAG_A.id, name: "Coding" })
    expect(rpc).toHaveBeenCalledWith("timer_tag_rename", { p_id: TAG_A.id, p_name: "Coding" })
    rpc = answer(TAG_A)
    expect(await timerTagArchive(TAG_A.id)).toEqual(TAG_A)
    expect(rpc).toHaveBeenCalledWith("timer_tag_archive", { p_id: TAG_A.id })
  })

  it("rename and archive refuse the answer of another tag, and an id in capitals is the same id", async () => {
    answer(TAG_B)
    expect(await kindOfAsync(() => timerTagRename(TAG_A.id, "Book"))).toBe("BAD_REPLY")
    expect(await kindOfAsync(() => timerTagArchive(TAG_A.id))).toBe("BAD_REPLY")
    answer(TAG_A)
    expect(await timerTagArchive(TAG_A.id.toUpperCase())).toEqual(TAG_A)
  })

  it("every tag call: no client is NOT_READY, a lost connection is NO_CONNECTION, a wrong shape is BAD_REPLY", async () => {
    const runs = [() => timerTagList(), () => timerTagAdd("Python"), () => timerTagRename(TAG_A.id, "Coding"), () => timerTagArchive(TAG_A.id)]
    holder.client = null
    for (const run of runs) expect(await kindOfAsync(run)).toBe("NOT_READY")
    fail({ message: "Failed to fetch" })
    for (const run of runs) expect(await kindOfAsync(run)).toBe("NO_CONNECTION")
    answer({})
    for (const run of runs) expect(await kindOfAsync(run)).toBe("BAD_REPLY")
  })

  it("each of the four tag errors comes back as its own name", async () => {
    for (const name of ["BAD_TAG_NAME", "TAG_NAME_TAKEN", "TAG_LIMIT", "TAG_NOT_FOUND"] as const) {
      fail({ message: name, code: "P0001" })
      expect(await kindOfAsync(() => timerTagAdd("Python"))).toBe(name)
    }
  })

  it("timerStart sends the learn label as p_learn_what, p_learn_via and p_learn_kind (Packet C1), and nothing for a part that is null", async () => {
    const running = { server_now: SERVER_NOW, running: RUNNING }
    let rpc = answer(running)
    await timerStart("Asia/Kolkata", null, { what: "item:PY-5", via: "own", kind: "first" })
    expect(rpc).toHaveBeenCalledWith("timer_start", { p_tz: "Asia/Kolkata", p_learn_what: "item:PY-5", p_learn_via: "own", p_learn_kind: "first" })
    rpc = answer(running)
    await timerStart("Asia/Kolkata", null, { what: null, via: "coursera/ibm-python/m1/1.3", kind: null })
    expect(rpc).toHaveBeenCalledWith("timer_start", { p_tz: "Asia/Kolkata", p_learn_via: "coursera/ibm-python/m1/1.3" })
  })

  it("timerStart refuses a tag together with a learn label before any call (LEARN_WITH_TAG)", async () => {
    const rpc = answer({ server_now: SERVER_NOW, running: RUNNING })
    expect(await kindOfAsync(() => timerStart("Asia/Kolkata", TAG_A.id, { what: "item:PY-5", via: "own", kind: "first" }))).toBe("LEARN_WITH_TAG")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("timerStart sends p_tag_id only when a tag is given: no tag, null or nothing sends exactly what was sent before tags", async () => {
    const running = { server_now: SERVER_NOW, running: RUNNING }
    let rpc = answer(running)
    await timerStart("Asia/Kolkata", TAG_A.id)
    expect(rpc).toHaveBeenCalledWith("timer_start", { p_tz: "Asia/Kolkata", p_tag_id: TAG_A.id })
    rpc = answer(running)
    await timerStart("Asia/Kolkata", null)
    expect(Object.keys(rpc.mock.calls[0][1] as object)).toEqual(["p_tz"])
    rpc = answer(running)
    await timerStart("Asia/Kolkata")
    expect(Object.keys(rpc.mock.calls[0][1] as object)).toEqual(["p_tz"])
  })

  it("a tag that is gone when the session starts is TAG_NOT_FOUND", async () => {
    fail({ message: "TAG_NOT_FOUND", code: "P0001" })
    expect(await kindOfAsync(() => timerStart("Asia/Kolkata", TAG_A.id))).toBe("TAG_NOT_FOUND")
  })
})

describe("the decisions files are in the repository (Packet 10B)", () => {
  it("DECISIONS_TAGS.md names the four tag errors and the rules the SQL file follows", () => {
    for (const name of ["BAD_TAG_NAME", "TAG_NAME_TAKEN", "TAG_LIMIT", "TAG_NOT_FOUND"]) expect(tagsDecisions).toContain(name)
    expect(tagsDecisions).toContain("At most 10 live tags.")
    expect(tagsDecisions).toContain("1 to 20 characters")
  })

  it("DECISIONS_DAY_SCORE.md is there: the SQL files and their tests name it", () => {
    expect(dayScoreDecisions.length).toBeGreaterThan(1000)
    expect(dayScoreSql).toContain("DECISIONS_DAY_SCORE.md")
  })
})

describe("the tag of the running session (Packet 10C1)", () => {
  it("reads a running session and a paused session that have a tag, and keeps the tag as {id, name}", () => {
    expect(readTimerRow({ ...RUNNING, tag: TAG_A })).toEqual({ ...RUNNING, tag: TAG_A })
    expect(readTimerRow({ ...PAUSED, tag: TAG_B })).toEqual({ ...PAUSED, tag: TAG_B })
  })

  it("gives no key tag for a session without a tag: the key is null (Freestyle) or missing (a database from before Packet 10C1)", () => {
    expect(readTimerRow({ ...RUNNING, tag: null })).toEqual(RUNNING)
    expect(Object.keys(readTimerRow({ ...RUNNING, tag: null }))).toHaveLength(6)
    expect(Object.keys(readTimerRow(RUNNING))).toHaveLength(6)
  })

  it("keeps only the id and the name of the tag", () => {
    const row = readTimerRow({ ...RUNNING, tag: { ...TAG_A, extra: 1, archived_at: null } })
    expect(Object.keys(row.tag ?? {}).sort()).toEqual(["id", "name"])
  })

  it.each([
    ["a text", "Python"],
    ["a number", 5],
    ["a list", []],
    ["true", true],
    ["an empty object", {}],
    ["an id that is not an id", { id: "nope", name: "Python" }],
    ["no id", { name: "Python" }],
    ["an empty name", { id: TAG_A.id, name: "" }],
    ["a name that is not text", { id: TAG_A.id, name: 7 }],
    ["no name", { id: TAG_A.id }],
  ])("a tag with a problem is BAD_REPLY: %s", (_name, tag) => {
    expect(kindOf(() => readTimerRow({ ...RUNNING, tag }))).toBe("BAD_REPLY")
  })

  it("the answer of the state and the answer of start, pause or resume keep the tag of their session", () => {
    const withTag = { ...RUNNING, tag: TAG_A }
    expect(readStateReply({ server_now: SERVER_NOW, running: withTag }).row).toEqual(withTag)
    expect(readRunningReply({ server_now: SERVER_NOW, running: withTag }).row).toEqual(withTag)
  })

  it("the SQL file sends the tag as {id, name} read from timer_tags of the same person, and null when there is none", () => {
    const body = schemaSql.split("create or replace function public.timer_row_json")[1].split("$$;")[0]
    expect(body).toContain("'tag', (select jsonb_build_object('id', t.id, 'name', t.name) from public.timer_tags t where t.id = r.tag_id and t.user_id = r.user_id)")
    for (const key of Object.keys(RUNNING)) expect(body).toContain("'" + key + "'")
  })
})

const TAG_C = { id: "5e7d2a90-3c41-4b8f-a6d2-7f0b9c1e4d33", name: "Study" }

describe("the tag use: the reader, the call and the order of the tags (Packet 10E)", () => {
  it("reads the use of the tags into id and seconds, in the order sent, and leaves out any other key", () => {
    const use = [
      { id: TAG_A.id, seconds: 5400 },
      { id: TAG_B.id, seconds: 0 },
    ]
    expect(readTagUse(use)).toEqual(use)
    expect(readTagUse([{ ...use[0], name: "Python", extra: 1 }])).toEqual([use[0]])
    expect(readTagUse([])).toEqual([])
  })

  it("reads 0 seconds (a tag that was not used) and a big number of seconds", () => {
    expect(readTagUse([{ id: TAG_A.id, seconds: 0 }])).toEqual([{ id: TAG_A.id, seconds: 0 }])
    expect(readTagUse([{ id: TAG_A.id, seconds: 2592000 }])).toEqual([{ id: TAG_A.id, seconds: 2592000 }])
  })

  it("refuses an answer that is not a list, a row that is not an object, an id that is not an id, and seconds that are not a whole number of 0 or more", () => {
    for (const value of [null, undefined, {}, "[]", 0, { id: TAG_A.id, seconds: 1 }]) expect(kindOf(() => readTagUse(value))).toBe("BAD_REPLY")
    for (const row of [null, undefined, "x", 5, [], [TAG_A.id, 1]]) expect(kindOf(() => readTagUse([row]))).toBe("BAD_REPLY")
    for (const id of [undefined, null, 5, "", "abc", "3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b1g"]) expect(kindOf(() => readTagUse([{ id, seconds: 60 }]))).toBe("BAD_REPLY")
    for (const seconds of [undefined, null, "60", -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, [60], {}]) {
      expect(kindOf(() => readTagUse([{ id: TAG_A.id, seconds }]))).toBe("BAD_REPLY")
    }
  })

  it("refuses the same tag twice, also when only the capitals of the id differ", () => {
    expect(() =>
      readTagUse([
        { id: TAG_A.id, seconds: 1 },
        { id: TAG_A.id, seconds: 2 },
      ]),
    ).toThrow("the tag use holds the same tag twice")
    expect(
      kindOf(() =>
        readTagUse([
          { id: TAG_A.id, seconds: 1 },
          { id: TAG_A.id.toUpperCase(), seconds: 2 },
        ]),
      ),
    ).toBe("BAD_REPLY")
  })

  it("says in the reason which part is wrong", () => {
    expect(() => readTagUse({})).toThrow("the tag use is not a list")
    expect(() => readTagUse(["x"])).toThrow("a row of the tag use is not an object")
    expect(() => readTagUse([{ id: "abc", seconds: 1 }])).toThrow("the tag id in the tag use is not an id")
    expect(() => readTagUse([{ id: TAG_A.id, seconds: -1 }])).toThrow("the seconds of a tag are not a whole number of 0 or more")
  })

  it("timerTagUse calls timer_tag_use with no arguments and hands back the checked list", async () => {
    const rows = [
      { id: TAG_A.id, seconds: 120 },
      { id: TAG_B.id, seconds: 0 },
    ]
    const rpc = answer(rows)
    expect(await timerTagUse()).toEqual(rows)
    expect(rpc).toHaveBeenCalledWith("timer_tag_use", undefined)
  })

  it("timerTagUse: no client is NOT_READY, a lost connection is NO_CONNECTION, a wrong shape is BAD_REPLY, and a database error keeps its name", async () => {
    holder.client = null
    expect(await kindOfAsync(() => timerTagUse())).toBe("NOT_READY")
    fail({ message: "Failed to fetch" })
    expect(await kindOfAsync(() => timerTagUse())).toBe("NO_CONNECTION")
    answer({})
    expect(await kindOfAsync(() => timerTagUse())).toBe("BAD_REPLY")
    fail({ message: "NOT_SIGNED_IN", code: "P0001" })
    expect(await kindOfAsync(() => timerTagUse())).toBe("NOT_SIGNED_IN")
  })

  it("orderTagsByUse puts the tag with the most seconds first", () => {
    const use = [
      { id: TAG_A.id, seconds: 100 },
      { id: TAG_B.id, seconds: 900 },
      { id: TAG_C.id, seconds: 500 },
    ]
    expect(orderTagsByUse([TAG_A, TAG_B, TAG_C], use)).toEqual([TAG_B, TAG_C, TAG_A])
  })

  it("tags with the same seconds keep the order of the list: all 0, nothing known about use, or a tie between used tags", () => {
    const zeros = [
      { id: TAG_A.id, seconds: 0 },
      { id: TAG_B.id, seconds: 0 },
      { id: TAG_C.id, seconds: 0 },
    ]
    expect(orderTagsByUse([TAG_A, TAG_B, TAG_C], zeros)).toEqual([TAG_A, TAG_B, TAG_C])
    expect(orderTagsByUse([TAG_C, TAG_A, TAG_B], [])).toEqual([TAG_C, TAG_A, TAG_B])
    const tie = [
      { id: TAG_B.id, seconds: 60 },
      { id: TAG_C.id, seconds: 60 },
    ]
    expect(orderTagsByUse([TAG_A, TAG_B, TAG_C], tie)).toEqual([TAG_B, TAG_C, TAG_A])
    expect(orderTagsByUse([TAG_C, TAG_B, TAG_A], tie)).toEqual([TAG_C, TAG_B, TAG_A])
  })

  it("a tag with no row counts 0 seconds and comes after a used tag, and a row for a tag that is not in the list is ignored", () => {
    expect(orderTagsByUse([TAG_A, TAG_B], [{ id: TAG_B.id, seconds: 30 }])).toEqual([TAG_B, TAG_A])
    expect(
      orderTagsByUse(
        [TAG_A, TAG_B],
        [
          { id: TAG_C.id, seconds: 99999 },
          { id: TAG_B.id, seconds: 30 },
        ],
      ),
    ).toEqual([TAG_B, TAG_A])
    expect(orderTagsByUse([TAG_A], [{ id: TAG_C.id, seconds: 99999 }])).toEqual([TAG_A])
    // a tag with no row counts exactly 0: it ties with a tag whose row says 0 (the older one stays first)
    expect(orderTagsByUse([TAG_A, TAG_B], [{ id: TAG_A.id, seconds: 0 }])).toEqual([TAG_A, TAG_B])
  })

  it("an id in capitals is the same id, and when a row comes twice the first one counts", () => {
    expect(orderTagsByUse([TAG_A, TAG_B], [{ id: TAG_B.id.toUpperCase(), seconds: 30 }])).toEqual([TAG_B, TAG_A])
    // the same when the TAG has the capitals and the row has not
    expect(orderTagsByUse([TAG_A, { ...TAG_B, id: TAG_B.id.toUpperCase() }], [{ id: TAG_B.id, seconds: 30 }])).toEqual([{ ...TAG_B, id: TAG_B.id.toUpperCase() }, TAG_A])
    const twice = [
      { id: TAG_A.id, seconds: 10 },
      { id: TAG_B.id, seconds: 20 },
      { id: TAG_A.id, seconds: 500 },
    ]
    expect(orderTagsByUse([TAG_A, TAG_B], twice)).toEqual([TAG_B, TAG_A])
  })

  it("gives a new list with the same tag objects, changes neither argument, and an empty list of tags gives an empty list", () => {
    const tags = [TAG_A, TAG_B, TAG_C]
    const use = [
      { id: TAG_C.id, seconds: 9 },
      { id: TAG_A.id, seconds: 1 },
    ]
    const tagsBefore = JSON.stringify(tags)
    const useBefore = JSON.stringify(use)
    const ordered = orderTagsByUse(tags, use)
    expect(ordered).not.toBe(tags)
    expect(ordered[0]).toBe(TAG_C)
    expect(JSON.stringify(tags)).toBe(tagsBefore)
    expect(JSON.stringify(use)).toBe(useBefore)
    expect(orderTagsByUse([], use)).toEqual([])
  })

  it("ten tags: the first four of the result are the four most used, in the order of use, and the rest follow in the same rule", () => {
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: "00000000-0000-4000-8000-0000000000" + String(i).padStart(2, "0"), name: "T" + i }))
    const seconds = [0, 300, 60, 9000, 0, 300, 120, 0, 7200, 60]
    const use = ten.map((tag, i) => ({ id: tag.id, seconds: seconds[i] ?? 0 }))
    const names = orderTagsByUse(ten, use).map((tag) => tag.name)
    expect(names.slice(0, 4)).toEqual(["T3", "T8", "T1", "T5"])
    expect(names).toEqual(["T3", "T8", "T1", "T5", "T6", "T2", "T9", "T0", "T4", "T7"])
  })
})

describe("the pause log in the SQL file (Packet 09A)", () => {
  it("has the columns pauses and tz, and old sessions keep NULL (not known) in them", () => {
    expect(schemaSql).toContain("alter table public.timer_running add column if not exists pauses jsonb not null default '[]'::jsonb;")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists pauses jsonb;")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists tz text;")
  })

  it("writes one entry with from and to at every Resume, closes an open pause at End, and saves both with the session", () => {
    expect(schemaSql).toContain("pauses = r.pauses || jsonb_build_array(jsonb_build_object('from', r.paused_at, 'to', now())),")
    expect(schemaSql).toContain("v_pauses := v_pauses || jsonb_build_array(jsonb_build_object('from', r.paused_at, 'to', v_end));")
    expect(schemaSql).toContain("insert into public.timer_sessions (user_id, day, started_at, ended_at, active_seconds, pauses, tz, tag_id, learn_what, learn_via, learn_kind, learn_finished, sides)")
  })

  it("does not send the pause log to the app: the running session keeps its six fields", () => {
    const body = schemaSql.split("create or replace function public.timer_row_json")[1].split("$$;")[0]
    expect(body).not.toContain("pauses")
    expect(Object.keys(RUNNING)).toHaveLength(6)
  })
})
const SCORE = {
  day: "2026-10-06",
  credited_minutes: 45.5,
  word: "USUAL",
  usual_minutes: 38.889,
  usual_is_stand_in: false,
  sessions: 3,
  short_sessions: 1,
  longest_stretch_minutes: 30,
  counted_minutes: 50,
  counted_over_elapsed: 0.9231,
  unconfirmed_minutes: 0,
  over_cap_minutes: 0,
}

const SCORE_NO_SESSION = {
  ...SCORE,
  credited_minutes: 0,
  word: "NO SESSION",
  sessions: 0,
  short_sessions: 0,
  longest_stretch_minutes: 0,
  counted_minutes: 0,
  counted_over_elapsed: null,
}

describe("the day score reply and the call (Packet 09C)", () => {
  it("reads a day with sessions into the names the app uses", () => {
    expect(readDayScore(SCORE)).toEqual({
      day: "2026-10-06",
      creditedMinutes: 45.5,
      word: "USUAL",
      usualMinutes: 38.889,
      usualIsStandIn: false,
      sessions: 3,
      shortSessions: 1,
      longestStretchMinutes: 30,
      countedMinutes: 50,
      countedOverElapsed: 0.9231,
      unconfirmedMinutes: 0,
      overCapMinutes: 0,
    })
  })

  it("reads a day without a session: the word NO SESSION, 0 sessions and no ratio", () => {
    const score = readDayScore(SCORE_NO_SESSION)
    expect(score.word).toBe("NO SESSION")
    expect(score.sessions).toBe(0)
    expect(score.countedOverElapsed).toBeNull()
    expect(score.creditedMinutes).toBe(0)
  })

  it.each(DAY_WORDS)("reads the word %s", (word) => {
    const reply = word === "NO SESSION" ? SCORE_NO_SESSION : { ...SCORE, word }
    expect(readDayScore(reply).word).toBe(word)
  })

  it("refuses an answer that lacks any one of the twelve keys", () => {
    for (const reply of [SCORE, SCORE_NO_SESSION]) {
      expect(Object.keys(reply)).toHaveLength(12)
      for (const key of Object.keys(reply)) {
        const rest: Record<string, unknown> = { ...reply }
        delete rest[key]
        expect(kindOf(() => readDayScore(rest))).toBe("BAD_REPLY")
      }
    }
  })

  it.each([
    ["not an object", "x"],
    ["nothing", null],
    ["an array", []],
    ["day is not a date", { ...SCORE, day: "2026-10-6" }],
    ["day is a number", { ...SCORE, day: 20261006 }],
    ["word in small letters", { ...SCORE, word: "usual" }],
    ["word that does not exist", { ...SCORE, word: "HUGE" }],
    ["usual_is_stand_in is text", { ...SCORE, usual_is_stand_in: "false" }],
    ["sessions below 0", { ...SCORE, sessions: -1 }],
    ["sessions is not whole", { ...SCORE, sessions: 1.5 }],
    ["sessions is text", { ...SCORE, sessions: "3" }],
    ["more short sessions than sessions", { ...SCORE, short_sessions: 4 }],
    ["credited_minutes below 0", { ...SCORE, credited_minutes: -0.5 }],
    ["credited_minutes is not a number", { ...SCORE, credited_minutes: Number.NaN }],
    ["credited_minutes is infinite", { ...SCORE, credited_minutes: Number.POSITIVE_INFINITY }],
    ["usual_minutes is text", { ...SCORE, usual_minutes: "38.9" }],
    ["unconfirmed_minutes below 0", { ...SCORE, unconfirmed_minutes: -1 }],
    ["over_cap_minutes is null", { ...SCORE, over_cap_minutes: null }],
    ["counted_over_elapsed is text", { ...SCORE, counted_over_elapsed: "0.9" }],
    ["counted_over_elapsed is null although there are sessions", { ...SCORE, counted_over_elapsed: null }],
    ["counted_over_elapsed is a number although there is no session", { ...SCORE_NO_SESSION, counted_over_elapsed: 0 }],
    ["the word NO SESSION although there are sessions", { ...SCORE, word: "NO SESSION" }],
    ["a word of a day with sessions although there is no session", { ...SCORE_NO_SESSION, word: "LIGHT" }],
  ])("a day score with a problem is BAD_REPLY: %s", (_name, value) => {
    expect(kindOf(() => readDayScore(value))).toBe("BAD_REPLY")
  })

  it("says in the reason which key is wrong", () => {
    expect(() => readDayScore({ ...SCORE, word: "HUGE" })).toThrow("word is not one of the six day words")
    expect(() => readDayScore({ ...SCORE, sessions: 1.5 })).toThrow("sessions is not a whole number of 0 or more")
    expect(() => readDayScore({ ...SCORE, over_cap_minutes: -1 })).toThrow("over_cap_minutes is not a number of 0 or more")
  })

  it("timerDayScore calls timer_day_score with p_day and hands back the checked answer", async () => {
    const rpc = answer(SCORE)
    const score = await timerDayScore("2026-10-06")
    expect(rpc).toHaveBeenCalledWith("timer_day_score", { p_day: "2026-10-06" })
    expect(score).toEqual(readDayScore(SCORE))
  })

  it("timerDayScore refuses the answer of another day", async () => {
    answer({ ...SCORE, day: "2026-10-05" })
    expect(await kindOfAsync(() => timerDayScore("2026-10-06"))).toBe("BAD_REPLY")
  })

  it("timerDayScore: no client is NOT_READY, a lost connection is NO_CONNECTION, a wrong shape is BAD_REPLY", async () => {
    holder.client = null
    expect(await kindOfAsync(() => timerDayScore("2026-10-06"))).toBe("NOT_READY")
    fail({ message: "Failed to fetch" })
    expect(await kindOfAsync(() => timerDayScore("2026-10-06"))).toBe("NO_CONNECTION")
    answer({})
    expect(await kindOfAsync(() => timerDayScore("2026-10-06"))).toBe("BAD_REPLY")
  })

  it("the day score SQL file has the function the app calls, and sends the twelve keys and the six words the app reads", () => {
    expect(dayScoreSql).toContain("create or replace function public.timer_day_score(p_day date)")
    for (const key of Object.keys(SCORE)) {
      expect(dayScoreSql).toContain("'" + key + "',")
    }
    for (const word of DAY_WORDS) {
      expect(dayScoreSql).toContain("'" + word + "'")
    }
  })

  it("the six words of the app are exactly the six words that timer_day_word can answer, in the same order", () => {
    const body = dayScoreSql.split("create or replace function public.timer_day_word(")[1].split("$$;")[0]
    const words = [...body.matchAll(/(?:then|else) '([A-Z ]+)'/g)].map((m) => m[1])
    expect(words).toEqual([...DAY_WORDS])
    expect([...DAY_WORDS]).toEqual(["NO SESSION", "LIGHT", "BELOW USUAL", "USUAL", "ABOVE USUAL", "BIG"])
  })
})

// The sessions of one day for the day view (CONNECTIONS.md C61): the strict reader, the join of the tag names, the direct read of the two tables, and the SQL file that gives the right to read them.
describe("the sessions of a day", () => {
  const A = "11111111-1111-4111-8111-111111111111"
  const B = "22222222-2222-4222-8222-222222222222"
  const TAG = "33333333-3333-4333-8333-333333333333"
  const row = (over: Record<string, unknown> = {}) => ({
    id: A,
    started_at: "2026-10-21T01:40:00+00:00",
    ended_at: "2026-10-21T02:32:00+00:00",
    active_seconds: 3120,
    pauses: [],
    tz: "Asia/Kolkata",
    tag_id: null,
    ...over,
  })

  // A fake client that answers a table read. It writes down every step of the request so a test can look at it.
  function tables(answers: Record<string, { data?: unknown; error?: unknown }>) {
    const requests: { table: string; steps: unknown[][] }[] = []
    holder.client = {
      rpc: vi.fn(),
      from: (table: string) => {
        const request = { table, steps: [] as unknown[][] }
        requests.push(request)
        const builder: Record<string, unknown> = {}
        for (const step of ["select", "eq", "in", "order"]) {
          builder[step] = (...args: unknown[]) => {
            request.steps.push([step, ...args])
            return builder
          }
        }
        builder.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve({ data: answers[table]?.data ?? null, error: answers[table]?.error ?? null }).then(resolve, reject)
        return builder
      },
    }
    return requests
  }

  async function kindOfCall(run: () => Promise<unknown>): Promise<TimerErrorKind | "no error" | "not a TimerError"> {
    try {
      await run()
      return "no error"
    } catch (error) {
      return error instanceof TimerError ? error.kind : "not a TimerError"
    }
  }

  it("reads a row with the names the app uses", () => {
    expect(readDaySessionRows([row()])).toEqual([
      {
        id: A,
        startedAt: "2026-10-21T01:40:00+00:00",
        endedAt: "2026-10-21T02:32:00+00:00",
        activeSeconds: 3120,
        tz: "Asia/Kolkata",
        pauses: [],
        tagId: null,
        learn: null,
      },
    ])
  })

  it("an empty list is fine", () => {
    expect(readDaySessionRows([])).toEqual([])
  })

  it("a session saved before Packet 09A has no pause log and no zone: [] and null", () => {
    const [one] = readDaySessionRows([row({ pauses: null, tz: null })])
    expect(one.pauses).toEqual([])
    expect(one.tz).toBeNull()
  })

  it("keeps the pause log as it is", () => {
    const pauses = [{ from: "2026-10-21T01:50:00+00:00", to: "2026-10-21T01:55:00+00:00" }]
    expect(readDaySessionRows([row({ pauses })])[0].pauses).toEqual(pauses)
  })

  it("reads the learn label of a row: what, via, kind and the switch log", () => {
    const sides = [{ secs: 1200, via: "own" }]
    const [one] = readDaySessionRows([row({ learn_what: "item:PY-2", learn_via: "coursera/ibm-python/m1/1.3", learn_kind: "review", sides })])
    expect(one.learn).toEqual({ what: "item:PY-2", via: "coursera/ibm-python/m1/1.3", kind: "review", sides })
  })

  it("a row with a source but no item still has a learn label; a row with neither is a plain timer session (learn null)", () => {
    expect(readDaySessionRows([row({ learn_via: "own" })])[0].learn).toEqual({ what: null, via: "own", kind: null, sides: null })
    expect(readDaySessionRows([row({ learn_what: null, learn_via: null, learn_kind: null, sides: [] })])[0].learn).toBeNull()
    expect(readDaySessionRows([row()])[0].learn).toBeNull()
  })

  it.each([
    ["learn_what is not text", { learn_what: 5 }],
    ["learn_via is not text", { learn_via: {} }],
    ["learn_kind is not first, review or redo", { learn_what: "item:PY-2", learn_kind: "second" }],
    ["sides is not a list", { learn_via: "own", sides: {} }],
    ["a switch is not an object", { learn_via: "own", sides: [3] }],
    ["a switch has a fraction of a second", { learn_via: "own", sides: [{ secs: 1.5, via: "own" }] }],
    ["a switch has negative seconds", { learn_via: "own", sides: [{ secs: -1, via: "own" }] }],
    ["a switch has no source", { learn_via: "own", sides: [{ secs: 10, via: "" }] }],
  ])("refuses the day when the learn label is wrong: %s", (_why, over) => {
    expect(kindOf(() => readDaySessionRows([row(over)]))).toBe("BAD_REPLY")
  })

  it.each([
    ["the sessions are not a list", { rows: [] }],
    ["a row is not an object", [5]],
    ["the id is not an id", [row({ id: "abc" })]],
    ["the same session twice", [row(), row()]],
    ["started_at is not a time", [row({ started_at: "yesterday" })]],
    ["ended_at is missing", [row({ ended_at: undefined })]],
    ["the session ends before it begins", [row({ ended_at: "2026-10-21T01:40:00+00:00" })]],
    ["active_seconds has a fraction", [row({ active_seconds: 12.5 })]],
    ["active_seconds is negative", [row({ active_seconds: -1 })]],
    ["active_seconds is text", [row({ active_seconds: "3120" })]],
    ["tz is empty", [row({ tz: "" })]],
    ["pauses is not a list", [row({ pauses: {} })]],
    ["a pause is not an object", [row({ pauses: [1] })]],
    ["a pause ends before it begins", [row({ pauses: [{ from: "2026-10-21T01:55:00+00:00", to: "2026-10-21T01:50:00+00:00" }] })]],
    ["tag_id is not an id", [row({ tag_id: "study" })]],
  ])("refuses: %s", (_why, json) => {
    expect(kindOf(() => readDaySessionRows(json))).toBe("BAD_REPLY")
  })

  it("puts the tag name into a session, and a session without a tag stays null (Freestyle)", () => {
    const rows = readDaySessionRows([row({ tag_id: TAG.toUpperCase() }), row({ id: B })])
    const joined = joinDayTags(rows, [{ id: TAG, name: "NPTEL" }])
    expect(joined.map((session) => session.tag)).toEqual(["NPTEL", null])
    expect("tagId" in joined[0]).toBe(false)
  })

  it("refuses a tag id that was not sent: the name is never guessed", () => {
    const rows = readDaySessionRows([row({ tag_id: TAG })])
    expect(kindOf(() => joinDayTags(rows, []))).toBe("BAD_REPLY")
  })

  it("asks timer_sessions for that day, earliest first, with the columns of the list", async () => {
    const requests = tables({ timer_sessions: { data: [row()] } })
    const sessions = await timerDaySessions("2026-10-21")
    expect(sessions).toHaveLength(1)
    expect(requests).toHaveLength(1)
    expect(requests[0].table).toBe("timer_sessions")
    expect(requests[0].steps).toEqual([
      ["select", DAY_SESSION_COLUMNS],
      ["eq", "day", "2026-10-21"],
      ["order", "started_at", { ascending: true }],
    ])
  })

  it("does not ask for tags when no session has one", async () => {
    const requests = tables({ timer_sessions: { data: [row(), row({ id: B })] } })
    await timerDaySessions("2026-10-21")
    expect(requests.map((request) => request.table)).toEqual(["timer_sessions"])
  })

  it("asks timer_tags once, for the tags of the day without doubles, and gives the names", async () => {
    const requests = tables({
      timer_sessions: { data: [row({ tag_id: TAG }), row({ id: B, tag_id: TAG }), row({ id: "44444444-4444-4444-8444-444444444444" })] },
      timer_tags: { data: [{ id: TAG, name: "NPTEL" }] },
    })
    const sessions = await timerDaySessions("2026-10-21")
    expect(sessions.map((session) => session.tag)).toEqual(["NPTEL", "NPTEL", null])
    expect(requests.map((request) => request.table)).toEqual(["timer_sessions", "timer_tags"])
    expect(requests[1].steps).toEqual([
      ["select", "id, name"],
      ["in", "id", [TAG]],
    ])
  })

  it("refuses a day that is not YYYY-MM-DD before it asks anything", async () => {
    const requests = tables({})
    expect(await kindOfCall(() => timerDaySessions("21-10-2026"))).toBe("UNKNOWN")
    expect(requests).toHaveLength(0)
  })

  it("says NOT_READY when there is no database connection", async () => {
    holder.client = null
    expect(await kindOfCall(() => timerDaySessions("2026-10-21"))).toBe("NOT_READY")
  })

  it("turns a database error into a name of ours", async () => {
    tables({ timer_sessions: { error: { message: "JWT expired", code: "PGRST303" } } })
    expect(await kindOfCall(() => timerDaySessions("2026-10-21"))).toBe("NOT_SIGNED_IN")
    tables({ timer_sessions: { error: { message: "Failed to fetch" } } })
    expect(await kindOfCall(() => timerDaySessions("2026-10-21"))).toBe("NO_CONNECTION")
  })

  it("refuses a reply that is not a list of sessions", async () => {
    tables({ timer_sessions: { data: { oops: true } } })
    expect(await kindOfCall(() => timerDaySessions("2026-10-21"))).toBe("BAD_REPLY")
  })

  it("the columns of the list are all in timer_sessions of the SQL file, and the right to read the two tables is there", () => {
    const table = schemaSql.split("create table if not exists public.timer_sessions (")[1].split(");")[0]
    for (const column of ["id", "started_at", "ended_at", "active_seconds"]) expect(table).toContain("  " + column + " ")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists pauses jsonb;")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists tz text;")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists tag_id uuid references public.timer_tags (id);")
    for (const column of ["learn_what text", "learn_via text", "learn_kind text"]) expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists " + column + ";")
    expect(schemaSql).toContain("alter table public.timer_sessions add column if not exists sides jsonb;")
    expect(DAY_SESSION_COLUMNS.split(", ")).toEqual(["id", "started_at", "ended_at", "active_seconds", "pauses", "tz", "tag_id", "learn_what", "learn_via", "learn_kind", "sides"])
    expect(schemaSql).toContain("create policy timer_sessions_select_own on public.timer_sessions")
    expect(schemaSql).toContain("create policy timer_tags_select_own on public.timer_tags")
    expect(schemaSql).toContain("grant select, delete on public.timer_sessions to authenticated;")
    expect(schemaSql).toContain("grant select on public.timer_tags to authenticated;")
    expect(schemaSql).toContain("  day date not null,")
  })
})
// AB:TIMER.TESTS:END
