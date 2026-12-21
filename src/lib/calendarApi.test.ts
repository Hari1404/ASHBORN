import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import calendarSql from "../../supabase/calendar.sql?raw"
import daySql from "../../supabase/day_score.sql?raw"

// The database client is replaced by a fake one, so no test ever calls the network.
const holder = vi.hoisted(() => ({ client: null as null | { rpc: (...args: unknown[]) => unknown } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return holder.client
  },
}))

import {
  CALENDAR_ERRORS,
  CalendarError,
  calendarErrorText,
  calendarRange,
  classifyCalendarError,
  readCalendarRange,
  readOathLayer,
  readOathRunsLayer,
  readRegionsLayer,
  readStudyLayer,
  type CalendarErrorKind,
} from "@/lib/calendarApi"
import { CALENDAR_RANGE_MAX_DAYS } from "@/lib/calendarRules"
import { addDays } from "@/lib/floorsRules"
import { REQUEST_TIMEOUT_MS } from "@/lib/timerApi"

// AB:CALENDAR.TESTS:START
// Tests of the call to calendar_range and of the reading of its answer (src/lib/calendarApi.ts, supabase/calendar.sql, CONNECTIONS.md C118). The answers are written the way the database sends them (snake_case keys).
const FROM = "2026-11-30"
const TO = "2027-01-03"

function study(extra: Record<string, unknown> = {}) {
  return { day: "2026-12-14", minutes: 95.5, sessions: 2, ...extra }
}
function oath(extra: Record<string, unknown> = {}) {
  return { day: "2026-12-14", water: 6, sleep_half_hours: 14, face: 2, bathed: false, ...extra }
}
function settingsJson(extra: Record<string, unknown> = {}) {
  return { sleep_mediocre: 10, sleep_good: 14, water_mediocre: 6, water_good: 10, face_mediocre: 2, face_good: 3, bath_hold_seconds: 3, ...extra }
}
function reply(extra: Record<string, unknown> = {}) {
  return { from: FROM, to: TO, layers: { study: [study()], oath: [oath()] }, oath_settings: null, ...extra }
}

// What a call throws, as its kind (a test that expects a throw must not pass when nothing was thrown).
async function kindOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (caught) {
    if (caught instanceof CalendarError) return caught.kind
    throw caught
  }
  return "NO_ERROR"
}
function kindOfSync(run: () => unknown): string {
  try {
    run()
  } catch (caught) {
    if (caught instanceof CalendarError) return caught.kind
    throw caught
  }
  return "NO_ERROR"
}

describe("CalendarError", () => {
  it("carries its kind and puts it first in the message", () => {
    const error = new CalendarError("BAD_REPLY", "layers is not an object")
    expect(error.kind).toBe("BAD_REPLY")
    expect(error.name).toBe("CalendarError")
    expect(error.message).toBe("BAD_REPLY: layers is not an object")
    expect(new CalendarError("NOT_SIGNED_IN").message).toBe("NOT_SIGNED_IN")
    expect(error).toBeInstanceOf(Error)
  })
})

describe("readStudyLayer", () => {
  it("reads nothing as no days, also when the layer is missing from the answer", () => {
    expect(readStudyLayer(undefined, FROM, TO).size).toBe(0)
    expect(readStudyLayer(null, FROM, TO).size).toBe(0)
    expect(readStudyLayer([], FROM, TO).size).toBe(0)
  })

  it("reads the minutes and the sessions of a day", () => {
    const layer = readStudyLayer([study(), study({ day: "2026-12-15", minutes: 0, sessions: 0 }), study({ day: "2027-01-03", minutes: 0.001, sessions: 1 })], FROM, TO)
    expect(layer.get("2026-12-14")).toEqual({ minutes: 95.5, sessions: 2 })
    expect(layer.get("2026-12-15")).toEqual({ minutes: 0, sessions: 0 })
    expect(layer.get("2027-01-03")).toEqual({ minutes: 0.001, sessions: 1 })
    expect(layer.size).toBe(3)
  })

  it("takes the first and the last day of the range", () => {
    expect(readStudyLayer([study({ day: FROM }), study({ day: TO })], FROM, TO).size).toBe(2)
  })

  it.each([
    ["a day before the range", [study({ day: "2026-11-29" })]],
    ["a day after the range", [study({ day: "2027-01-04" })]],
    ["a day that is not real", [study({ day: "2026-12-32" })]],
    ["a day that is not a text", [study({ day: 20261214 })]],
    ["no day", [{ minutes: 5, sessions: 1 }]],
    ["the same day twice", [study(), study()]],
    ["minutes below 0", [study({ minutes: -1 })]],
    ["minutes that are not a number", [study({ minutes: "95" })]],
    ["minutes that are not finite", [study({ minutes: Number.POSITIVE_INFINITY })]],
    ["minutes that cannot be real", [study({ minutes: 100_001 })]],
    ["sessions that are not whole", [study({ sessions: 1.5 })]],
    ["sessions below 0", [study({ sessions: -1 })]],
    ["no sessions at all", [{ day: "2026-12-14", minutes: 5 }]],
    ["a row that is not an object", ["2026-12-14"]],
    ["a row that is null", [null]],
  ])("refuses %s", (_name, rows) => {
    expect(kindOfSync(() => readStudyLayer(rows, FROM, TO))).toBe("BAD_REPLY")
  })

  it("refuses a layer that is not a list", () => {
    expect(kindOfSync(() => readStudyLayer({ day: "2026-12-14" }, FROM, TO))).toBe("BAD_REPLY")
    expect(kindOfSync(() => readStudyLayer("nothing", FROM, TO))).toBe("BAD_REPLY")
  })
})

describe("readOathLayer", () => {
  it("reads nothing as no days, also when the layer is missing", () => {
    expect(readOathLayer(undefined, FROM, TO).size).toBe(0)
    expect(readOathLayer(null, FROM, TO).size).toBe(0)
  })

  it("reads the counters of a day with the names the app uses", () => {
    const layer = readOathLayer([oath({ bathed: true })], FROM, TO)
    expect(layer.get("2026-12-14")).toEqual({ water: 6, sleepHalfHours: 14, face: 2, bathed: true })
  })

  it("reads a sleep that was never entered (null, or no key) as null and not as 0", () => {
    const layer = readOathLayer([oath({ sleep_half_hours: null }), oath({ day: "2026-12-15", sleep_half_hours: undefined })], FROM, TO)
    expect(layer.get("2026-12-14")?.sleepHalfHours).toBeNull()
    expect(layer.get("2026-12-15")?.sleepHalfHours).toBeNull()
    expect(readOathLayer([oath({ sleep_half_hours: 0 })], FROM, TO).get("2026-12-14")?.sleepHalfHours).toBe(0)
  })

  it("accepts the largest values the table allows (water 30, sleep 48 half hours, face 30), more than the panel does", () => {
    expect(readOathLayer([oath({ water: 30, sleep_half_hours: 48, face: 30 })], FROM, TO).get("2026-12-14")).toEqual({ water: 30, sleepHalfHours: 48, face: 30, bathed: false })
    expect(readOathLayer([oath({ water: 0, sleep_half_hours: 0, face: 0 })], FROM, TO).size).toBe(1)
  })

  it.each([
    ["water above 30", oath({ water: 31 })],
    ["water below 0", oath({ water: -1 })],
    ["water that is not whole", oath({ water: 2.5 })],
    ["sleep above 48 half hours", oath({ sleep_half_hours: 49 })],
    ["sleep that is not whole", oath({ sleep_half_hours: 7.5 })],
    ["sleep that is a text", oath({ sleep_half_hours: "14" })],
    ["face washes above 30", oath({ face: 31 })],
    ["face washes below 0", oath({ face: -1 })],
    ["a bath that is not true or false", oath({ bathed: "yes" })],
    ["no bath", oath({ bathed: undefined })],
    ["no water", oath({ water: undefined })],
    ["a day outside the range", oath({ day: "2027-02-01" })],
    ["a day that is not real", oath({ day: "2026-02-30" })],
  ])("refuses %s", (_name, row) => {
    expect(kindOfSync(() => readOathLayer([row], FROM, TO))).toBe("BAD_REPLY")
  })

  it("refuses the same day twice, and a layer that is not a list", () => {
    expect(kindOfSync(() => readOathLayer([oath(), oath()], FROM, TO))).toBe("BAD_REPLY")
    expect(kindOfSync(() => readOathLayer({ water: 1 }, FROM, TO))).toBe("BAD_REPLY")
  })
})

function region(extra: Record<string, unknown> = {}) {
  return { region_key: "python/A", started_day: "2026-12-01", gate_passed_day: null, gate_set_aside_day: null, ...extra }
}
function run(extra: Record<string, unknown> = {}) {
  return { started_day: "2026-12-02", ended_day: null, ...extra }
}

describe("readRegionsLayer", () => {
  it("reads the rows, with days that lie before the range", () => {
    const rows = readRegionsLayer([region({ started_day: "2026-10-05", gate_passed_day: "2026-12-03" }), region({ region_key: "numpy/NP-A", gate_set_aside_day: "2026-12-10" })], FROM, TO)
    expect(rows).toEqual([
      { regionKey: "python/A", startedDay: "2026-10-05", gatePassedDay: "2026-12-03", gateSetAsideDay: null },
      { regionKey: "numpy/NP-A", startedDay: "2026-12-01", gatePassedDay: null, gateSetAsideDay: "2026-12-10" },
    ])
  })
  it("reads a layer that is missing or empty as no rows", () => {
    expect(readRegionsLayer(undefined, FROM, TO)).toEqual([])
    expect(readRegionsLayer(null, FROM, TO)).toEqual([])
    expect(readRegionsLayer([], FROM, TO)).toEqual([])
  })
  it.each([
    ["a key that is not text", region({ region_key: 7 })],
    ["an empty key", region({ region_key: "" })],
    ["a day that is not a day", region({ started_day: "2026-13-40" })],
    ["a pass day that is not a day", region({ gate_passed_day: "soon" })],
    ["a region that is passed and set aside", region({ gate_passed_day: "2026-12-03", gate_set_aside_day: "2026-12-04" })],
    ["a region that ended before it started", region({ gate_passed_day: "2026-11-20" })],
    ["a region that began after the range", region({ started_day: "2027-02-01" })],
    ["a region that ended before the range", region({ started_day: "2026-10-01", gate_passed_day: "2026-11-02" })],
  ])("refuses %s", (_name, row) => {
    expect(kindOfSync(() => readRegionsLayer([row], FROM, TO))).toBe("BAD_REPLY")
  })
  it("refuses a region twice and a layer that is not a list", () => {
    expect(kindOfSync(() => readRegionsLayer([region(), region()], FROM, TO))).toBe("BAD_REPLY")
    expect(kindOfSync(() => readRegionsLayer({ a: 1 }, FROM, TO))).toBe("BAD_REPLY")
  })
})

describe("readOathRunsLayer", () => {
  it("reads the runs, open and ended, with a start before the range", () => {
    expect(readOathRunsLayer([run({ started_day: "2026-10-12", ended_day: "2026-12-01" }), run()], FROM, TO)).toEqual([
      { startedDay: "2026-10-12", endedDay: "2026-12-01" },
      { startedDay: "2026-12-02", endedDay: null },
    ])
  })
  it("reads a layer that is missing as no runs", () => {
    expect(readOathRunsLayer(undefined, FROM, TO)).toEqual([])
  })
  it.each([
    ["a start that is not a day", run({ started_day: 5 })],
    ["an end that is not a day", run({ ended_day: "never" })],
    ["a run that ended before it started", run({ started_day: "2026-12-05", ended_day: "2026-12-04" })],
    ["a run that began after the range", run({ started_day: "2027-03-01" })],
    ["a run that ended before the range", run({ started_day: "2026-10-01", ended_day: "2026-11-02" })],
  ])("refuses %s", (_name, row) => {
    expect(kindOfSync(() => readOathRunsLayer([row], FROM, TO))).toBe("BAD_REPLY")
  })
})

describe("readCalendarRange", () => {
  it("reads the regions and the Oath runs of a whole answer", () => {
    const data = readCalendarRange(reply({ layers: { study: [], oath: [], regions: [region()], oath_runs: [run()] } }), FROM, TO)
    expect(data.regions).toHaveLength(1)
    expect(data.regions[0]?.regionKey).toBe("python/A")
    expect(data.oathRuns).toEqual([{ startedDay: "2026-12-02", endedDay: null }])
    const older = readCalendarRange(reply(), FROM, TO)
    expect(older.regions).toEqual([])
    expect(older.oathRuns).toEqual([])
  })

  it("reads a whole answer", () => {
    const data = readCalendarRange(reply(), FROM, TO)
    expect(data.from).toBe(FROM)
    expect(data.to).toBe(TO)
    expect(data.study.get("2026-12-14")).toEqual({ minutes: 95.5, sessions: 2 })
    expect(data.oath.get("2026-12-14")?.water).toBe(6)
    expect(data.settings).toBeNull()
  })

  it("reads the saved settings of the habit levels", () => {
    const data = readCalendarRange(reply({ oath_settings: settingsJson({ water_good: 8, face_mediocre: 1 }) }), FROM, TO)
    expect(data.settings?.levels.water).toEqual({ mediocreFrom: 6, goodFrom: 8 })
    expect(data.settings?.levels.face).toEqual({ mediocreFrom: 1, goodFrom: 3 })
    expect(data.settings?.levels.sleep).toEqual({ mediocreFrom: 10, goodFrom: 14 })
    expect(data.settings?.bathHoldSeconds).toBe(3)
  })

  it("reads a layer that is missing from the answer as empty, and ignores a layer it does not know", () => {
    const missing = readCalendarRange(reply({ layers: { oath: [oath()] } }), FROM, TO)
    expect(missing.study.size).toBe(0)
    expect(missing.oath.size).toBe(1)
    const extra = readCalendarRange(reply({ layers: { study: [study()], oath: [], books: [{ day: "not even a day", pages: -4 }] } }), FROM, TO)
    expect(extra.study.size).toBe(1)
    expect("books" in extra).toBe(false)
    expect(readCalendarRange(reply({ layers: {}, oath_settings: undefined }), FROM, TO).settings).toBeNull()
  })

  it.each([
    ["an answer for another start", reply({ from: "2026-11-29" })],
    ["an answer for another end", reply({ to: "2027-01-04" })],
    ["an answer with no range", { layers: {}, oath_settings: null }],
    ["an answer that is null", null],
    ["an answer that is a list", [reply()]],
    ["an answer that is a text", "ok"],
    ["no layers at all", reply({ layers: undefined })],
    ["layers that are a list", reply({ layers: [] })],
    ["a study row that is wrong", reply({ layers: { study: [study({ minutes: -3 })] } })],
    ["an oath row that is wrong", reply({ layers: { oath: [oath({ water: 99 })] } })],
    ["settings that are not an object", reply({ oath_settings: "default" })],
    ["settings with a limit out of range", reply({ oath_settings: settingsJson({ water_good: 999 }) })],
    ["settings where mediocre is not below good", reply({ oath_settings: settingsJson({ sleep_mediocre: 14, sleep_good: 14 }) })],
    ["settings with a key missing", reply({ oath_settings: { sleep_mediocre: 10 } })],
  ])("refuses %s", (_name, answer) => {
    expect(kindOfSync(() => readCalendarRange(answer, FROM, TO))).toBe("BAD_REPLY")
  })

  it("names the settings in the message when they are the fault", () => {
    expect(() => readCalendarRange(reply({ oath_settings: settingsJson({ water_good: 999 }) }), FROM, TO)).toThrow(/BAD_REPLY: oath_settings: .*water_good/)
  })
})

describe("classifyCalendarError", () => {
  it.each(["NOT_SIGNED_IN", "BAD_RANGE"] as const)("reads the name %s that the SQL function raised", (name) => {
    expect(classifyCalendarError({ message: name }, true)).toBe(name)
    expect(classifyCalendarError({ message: "error: " + name + " (P0001)" }, true)).toBe(name)
  })

  it("does not take a longer name for one of ours", () => {
    expect(classifyCalendarError({ message: "BAD_RANGE_EXTRA" }, true)).toBe("UNKNOWN")
    expect(classifyCalendarError({ message: "NOT_SIGNED_INDEED" }, true)).toBe("UNKNOWN")
  })

  it("says NOT_SET_UP when the database has no calendar_range yet (three ways it says so)", () => {
    expect(classifyCalendarError({ code: "PGRST202", message: "anything" }, true)).toBe("NOT_SET_UP")
    expect(classifyCalendarError({ code: "42883", message: "anything" }, true)).toBe("NOT_SET_UP")
    expect(classifyCalendarError({ message: "Could not find the function public.calendar_range(p_from, p_to) in the schema cache" }, true)).toBe("NOT_SET_UP")
    expect(classifyCalendarError({ message: "function public.calendar_range(date, date) does not exist" }, true)).toBe("NOT_SET_UP")
  })

  it("keeps NOT_SET_UP even while the device is offline (a missing function is not a lost connection)", () => {
    expect(classifyCalendarError({ code: "PGRST202", message: "x" }, false)).toBe("NOT_SET_UP")
  })

  it("reads a lost sign in and a lost connection the way the other screens do", () => {
    expect(classifyCalendarError({ code: "PGRST301", message: "x" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyCalendarError({ message: "JWT expired" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyCalendarError({ message: "Failed to fetch" }, true)).toBe("NO_CONNECTION")
    expect(classifyCalendarError({ message: "something odd" }, false)).toBe("NO_CONNECTION")
  })

  it("calls everything else UNKNOWN, also a name that belongs to the Pro Timer, and no error at all", () => {
    expect(classifyCalendarError({ message: "ALREADY_RUNNING" }, true)).toBe("UNKNOWN")
    expect(classifyCalendarError({ message: "something odd" }, true)).toBe("UNKNOWN")
    expect(classifyCalendarError({ message: 42, code: 7 }, true)).toBe("UNKNOWN")
    expect(classifyCalendarError(null, true)).toBe("UNKNOWN")
    expect(classifyCalendarError(undefined, true)).toBe("UNKNOWN")
  })

  it("has two names from the SQL function", () => {
    expect([...CALENDAR_ERRORS]).toEqual(["NOT_SIGNED_IN", "BAD_RANGE"])
  })
})

describe("calendarErrorText", () => {
  const ALL: CalendarErrorKind[] = ["NOT_SIGNED_IN", "BAD_RANGE", "NO_CONNECTION", "BAD_REPLY", "NOT_READY", "NOT_SET_UP", "UNKNOWN"]

  it("says in plain words what to do when the SQL was not run", () => {
    expect(calendarErrorText("NOT_SET_UP")).toContain("supabase/calendar.sql")
    expect(calendarErrorText("NOT_SET_UP")).toContain("SQL Editor")
  })

  it("says a lost connection and a lost sign in apart", () => {
    expect(calendarErrorText("NO_CONNECTION")).toMatch(/connection/i)
    expect(calendarErrorText("NOT_SIGNED_IN")).toMatch(/sign/i)
    expect(calendarErrorText("NO_CONNECTION")).not.toBe(calendarErrorText("NOT_SIGNED_IN"))
  })

  it("says the same plain line for the faults a person cannot mend", () => {
    for (const kind of ["BAD_RANGE", "BAD_REPLY", "NOT_READY", "UNKNOWN"] as const) expect(calendarErrorText(kind)).toBe("The days could not be read.")
  })

  it("never shows a code name to the person", () => {
    for (const kind of ALL) {
      expect(calendarErrorText(kind)).not.toMatch(/[A-Z]{2,}_[A-Z]{2,}/)
      expect(calendarErrorText(kind).length).toBeGreaterThan(10)
    }
  })
})

describe("calendarRange", () => {
  const rpc = vi.fn()

  beforeEach(() => {
    rpc.mockReset()
    holder.client = { rpc }
  })
  afterEach(() => {
    holder.client = null
    vi.useRealTimers()
  })

  it("asks calendar_range with the two days and reads the answer", async () => {
    rpc.mockResolvedValue({ data: reply(), error: null })
    const data = await calendarRange(FROM, TO)
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("calendar_range", { p_from: FROM, p_to: TO })
    expect(data.study.get("2026-12-14")?.minutes).toBe(95.5)
    expect(data.oath.get("2026-12-14")?.face).toBe(2)
  })

  it("allows a range of exactly the longest length, and a one day range", async () => {
    const last = addDays(FROM, CALENDAR_RANGE_MAX_DAYS - 1)
    rpc.mockResolvedValue({ data: reply({ to: last }), error: null })
    await expect(calendarRange(FROM, last)).resolves.toBeTruthy()
    rpc.mockResolvedValue({ data: reply({ to: FROM, layers: { study: [], oath: [] } }), error: null })
    await expect(calendarRange(FROM, FROM)).resolves.toBeTruthy()
  })

  it.each([
    ["one day more than allowed", FROM, addDays(FROM, CALENDAR_RANGE_MAX_DAYS)],
    ["an end before the start", "2026-12-20", "2026-12-19"],
    ["a start that is not a day", "2026-12", "2026-12-20"],
    ["an end that is not a real day", "2026-12-01", "2026-02-30"],
    ["no days", "", ""],
  ])("refuses %s as BAD_RANGE before anything is sent", async (_name, from, to) => {
    expect(await kindOf(() => calendarRange(from, to))).toBe("BAD_RANGE")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("says NOT_READY when there is no database connection set up, and sends nothing", async () => {
    holder.client = null
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("NOT_READY")
  })

  it("turns an error of the database into its name", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "NOT_SIGNED_IN", code: "P0001" } })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("NOT_SIGNED_IN")
    rpc.mockResolvedValue({ data: null, error: { message: "BAD_RANGE" } })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("BAD_RANGE")
    rpc.mockResolvedValue({ data: null, error: { message: "Could not find the function", code: "PGRST202" } })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("NOT_SET_UP")
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("UNKNOWN")
  })

  it("keeps the message of the database on the error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "BAD_RANGE" } })
    await expect(calendarRange(FROM, TO)).rejects.toThrow("BAD_RANGE: BAD_RANGE")
  })

  it("turns a call that throws into a name", async () => {
    rpc.mockRejectedValue(new Error("Failed to fetch"))
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("NO_CONNECTION")
    rpc.mockRejectedValue(new Error("something else"))
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("UNKNOWN")
  })

  it("gives up on a call that never answers, as a lost connection", async () => {
    vi.useFakeTimers()
    rpc.mockReturnValue(new Promise(() => {}))
    const pending = kindOf(() => calendarRange(FROM, TO))
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 10)
    expect(await pending).toBe("NO_CONNECTION")
  })

  it("does not give up on a call that answers in time", async () => {
    vi.useFakeTimers()
    rpc.mockReturnValue(new Promise((resolve) => setTimeout(() => resolve({ data: reply(), error: null }), REQUEST_TIMEOUT_MS - 100)))
    const pending = calendarRange(FROM, TO)
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS)
    await expect(pending).resolves.toBeTruthy()
  })

  it("refuses an answer that is not what was asked for, as BAD_REPLY", async () => {
    rpc.mockResolvedValue({ data: reply({ from: "2026-11-29" }), error: null })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("BAD_REPLY")
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await kindOf(() => calendarRange(FROM, TO))).toBe("BAD_REPLY")
  })
})

describe("the SQL file says what the app expects (the text of supabase/calendar.sql is read)", () => {
  // The code without its comment lines.
  const code = calendarSql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")

  it("has one function, calendar_range(p_from date, p_to date), with the argument names the app sends", () => {
    expect(code.match(/create or replace function/g)).toHaveLength(1)
    expect(code).toMatch(/create or replace function public\.calendar_range\(p_from date, p_to date\)\s+returns jsonb/)
  })

  it("is read only, runs with the rights of its owner and has an empty search path", () => {
    expect(code).toMatch(/language plpgsql\s+stable\s+security definer\s+set search_path = ''/)
    expect(code).not.toMatch(/\b(insert\s+into|update\s+\S+\s+set|delete\s+from|truncate|alter\s+table|drop\s+(table|function)|create\s+table)\b/i)
  })

  it("raises the two names the app reads (CALENDAR_ERRORS)", () => {
    for (const name of CALENDAR_ERRORS) expect(code).toContain("raise exception '" + name + "'")
  })

  it("refuses a range that is not allowed with the same limit as the app", () => {
    // the app allows CALENDAR_RANGE_MAX_DAYS days: the end may be at most MAX - 1 days after the start
    expect(code).toContain("p_to - p_from > " + String(CALENDAR_RANGE_MAX_DAYS - 1))
    expect(code).toContain("p_to < p_from")
    expect(code).toContain("p_from is null or p_to is null")
  })

  it("answers with the range, the two layers and the saved settings, under the names the readers use", () => {
    expect(code).toContain("'from', p_from")
    expect(code).toContain("'to', p_to")
    expect(code).toContain("'layers', jsonb_build_object(")
    expect(code).toContain("'study', coalesce(")
    expect(code).toContain("'oath', coalesce(")
    expect(code).toContain("'oath_settings', public.oath_settings_json(v_uid)")
    expect(code).toContain("jsonb_build_object('day', d.day, 'minutes', d.minutes, 'sessions', d.sessions)")
    expect(code).toContain("jsonb_build_object('day', o.day, 'water', o.water, 'sleep_half_hours', o.sleep_half_hours, 'face', o.face, 'bathed', o.bathed)")
  })

  it("gives a layer with no days as an empty list, and the days in order", () => {
    expect(code.match(/'\[\]'::jsonb/g)).toHaveLength(4)
    expect(code).toContain("from public.learn_region_state r")
    expect(code).toContain("from public.oath_runs k")
    expect(code).toContain("order by d.day")
    expect(code).toContain("order by o.day")
  })

  it("adds up the SAME credited seconds as timer_day_score, to the same thousandth of a minute", () => {
    expect(code).toContain("public.timer_session_score(t.started_at, t.ended_at, t.active_seconds, t.pauses)")
    expect(daySql).toContain("public.timer_session_score(t.started_at, t.ended_at, t.active_seconds, t.pauses)")
    expect(code).toContain("round(sum(sc.credited_seconds) / 60, 3)")
    expect(daySql).toContain("'credited_minutes', round(t.credited_seconds / 60, 3)")
    // the saved day of a session, never worked out again
    expect(code).toContain("t.day between p_from and p_to")
    expect(code).toContain("group by t.day")
  })

  it("reads only the rows of the signed-in person, and refuses a call with nobody signed in", () => {
    expect(code).toContain("v_uid uuid := auth.uid()")
    expect(code).toContain("t.user_id = v_uid")
    expect(code).toContain("o.user_id = v_uid")
    expect(code.indexOf("raise exception 'NOT_SIGNED_IN'")).toBeLessThan(code.indexOf("jsonb_build_object("))
  })

  it("can be called by signed-in people only", () => {
    expect(code).toContain("revoke all on function public.calendar_range(date, date) from public, anon;")
    expect(code).toContain("grant execute on function public.calendar_range(date, date) to authenticated;")
  })
})
// AB:CALENDAR.TESTS:END
