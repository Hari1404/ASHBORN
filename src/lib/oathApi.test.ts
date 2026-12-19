import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import oathSql from "../../supabase/oath_schema.sql?raw"

// The database client is replaced by a fake one, so no test ever calls the network.
const holder = vi.hoisted(() => ({ client: null as null | { rpc: (...args: unknown[]) => unknown } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return holder.client
  },
}))

import {
  OATH_ERRORS,
  OATH_STEPS,
  OathError,
  classifyOathError,
  oathBreak,
  oathDaySet,
  oathOutside,
  oathPickMessage,
  oathSetTrigger,
  oathState,
  oathTake,
  readBreakReply,
  readDay,
  readOathMessage,
  readOathState,
  readOutsideReply,
  readRun,
  readTakeReply,
  readTriggerReply,
  type OathErrorKind,
} from "@/lib/oathApi"
import { REQUEST_TIMEOUT_MS } from "@/lib/timerApi"
import { parseServerTimeMs } from "@/lib/timerMaths"

// AB:OATH.TESTS:START
// ---- Fixtures: what the database really answers ----
const T0 = "2026-12-14T04:26:59.123456+00:00"
const T1 = "2026-12-14T05:00:00+00:00"
const T2 = "2026-12-14T06:00:00+00:00"
const RUN_ID = "5b8de2a0-1111-4222-8333-444455556666"
const TZ = "Asia/Kolkata"

function run(extra: Record<string, unknown> = {}) {
  return { id: RUN_ID, started_at: T0, tz: TZ, outside_until: null, ...extra }
}
function day(extra: Record<string, unknown> = {}) {
  return { day: "2026-12-14", sleep_day: "2026-12-13", water: 4, sleep_half_hours: 14, face: 2, ...extra }
}
function state(extra: Record<string, unknown> = {}) {
  return { server_now: T1, run: run(), best_seconds: 86400, day: day(), ...extra }
}
function broke(extra: Record<string, unknown> = {}) {
  return { server_now: T1, saved: true, run_id: RUN_ID, seconds: 3600, best_seconds: 86400, is_new_best: false, ...extra }
}
function message(extra: Record<string, unknown> = {}) {
  return {
    server_now: T1,
    step: "first",
    id: 7,
    bank: "2",
    num: 21,
    title: "A title with {time}",
    body: "A body that keeps its {time} slot exactly as it came.",
    needs_time: true,
    needs_best: false,
    run_seconds: 5400,
    best_seconds: null,
    ...extra,
  }
}

function kindOf(action: () => unknown): OathErrorKind | "none" {
  try {
    action()
    return "none"
  } catch (caught) {
    return caught instanceof OathError ? caught.kind : "none"
  }
}
async function kindOfCall(action: () => Promise<unknown>): Promise<OathErrorKind | "none"> {
  try {
    await action()
    return "none"
  } catch (caught) {
    return caught instanceof OathError ? caught.kind : "none"
  }
}

describe("reading a run", () => {
  it("reads the id, the start in ms, the zone and the end of the outside hour", () => {
    expect(readRun(run())).toEqual({ id: RUN_ID, startedAtMs: parseServerTimeMs(T0), tz: TZ, outsideUntilMs: null })
    expect(readRun(run({ outside_until: T2 })).outsideUntilMs).toBe(parseServerTimeMs(T2))
  })

  it("refuses a bad shape", () => {
    for (const value of [null, [], "run", 7]) expect(kindOf(() => readRun(value))).toBe("BAD_REPLY")
    expect(kindOf(() => readRun(run({ id: "not-an-id" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readRun(run({ started_at: "yesterday" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readRun(run({ started_at: 5 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readRun(run({ tz: null })))).toBe("BAD_REPLY")
    expect(kindOf(() => readRun(run({ outside_until: "soon" })))).toBe("BAD_REPLY")
  })
})

describe("reading a day", () => {
  it("reads water in steps, sleep in half hours (or none) and the face count", () => {
    expect(readDay(day())).toEqual({ day: "2026-12-14", sleepDay: "2026-12-13", water: 4, sleepHalfHours: 14, face: 2 })
    expect(readDay(day({ sleep_half_hours: null })).sleepHalfHours).toBeNull()
    expect(readDay(day({ water: 12, face: 30, sleep_half_hours: 28 }))).toEqual({ day: "2026-12-14", sleepDay: "2026-12-13", water: 12, sleepHalfHours: 28, face: 30 })
  })

  it("reads the sleep as the sleep of YESTERDAY: sleep_day is the day before day, also over a month and a year", () => {
    expect(readDay(day()).sleepDay).toBe("2026-12-13")
    expect(readDay(day({ day: "2026-03-01", sleep_day: "2026-02-28" })).sleepDay).toBe("2026-02-28")
    expect(readDay(day({ day: "2027-01-01", sleep_day: "2026-12-31" })).sleepDay).toBe("2026-12-31")
  })

  it("refuses an answer without a day for the sleep, with a day that is not a day, or one that is not before today", () => {
    const { sleep_day: _gone, ...without } = day()
    expect(kindOf(() => readDay(without))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ sleep_day: null })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ sleep_day: "13 December" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ sleep_day: "2026-12-14" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ sleep_day: "2026-12-15" })))).toBe("BAD_REPLY")
  })

  it("refuses what the panel cannot show: water above 12 steps, sleep above 14 hours, face above 30, fractions, text", () => {
    expect(kindOf(() => readDay(day({ water: 13 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ water: -1 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ water: 1.5 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ water: "4" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ sleep_half_hours: 29 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ face: 31 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(day({ day: "14 December" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readDay(null))).toBe("BAD_REPLY")
  })
})

describe("reading the state", () => {
  it("reads a kept oath, and no oath", () => {
    const kept = readOathState(state())
    expect(kept.run?.id).toBe(RUN_ID)
    expect(kept.bestSeconds).toBe(86400)
    expect(kept.serverNowMs).toBe(Date.parse(T1))
    expect(kept.day.water).toBe(4)
    const none = readOathState(state({ run: null, best_seconds: null }))
    expect(none.run).toBeNull()
    expect(none.bestSeconds).toBeNull()
  })

  it("refuses a missing or bad part", () => {
    expect(kindOf(() => readOathState(state({ server_now: undefined })))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathState(state({ best_seconds: -5 })))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathState(state({ best_seconds: "long" })))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathState(state({ day: undefined })))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathState(state({ run: { id: RUN_ID } })))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathState(null))).toBe("BAD_REPLY")
  })
})

describe("reading the answers of take, outside and trigger", () => {
  it("reads the answer of take", () => {
    const reply = readTakeReply({ server_now: T1, run: run(), best_seconds: null })
    expect(reply.run.id).toBe(RUN_ID)
    expect(reply.bestSeconds).toBeNull()
    expect(kindOf(() => readTakeReply({ server_now: T1, run: null, best_seconds: null }))).toBe("BAD_REPLY")
  })

  it("reads the answer of outside and refuses one with no end of the hour", () => {
    expect(readOutsideReply({ server_now: T1, run: run({ outside_until: T2 }) }).run.outsideUntilMs).toBe(Date.parse(T2))
    expect(kindOf(() => readOutsideReply({ server_now: T1, run: run() }))).toBe("BAD_REPLY")
  })

  it("reads the answer of the trigger and refuses a word that is not one of the five", () => {
    expect(readTriggerReply({ run_id: RUN_ID, trigger: "lonely" })).toEqual({ runId: RUN_ID, trigger: "lonely" })
    expect(kindOf(() => readTriggerReply({ run_id: RUN_ID, trigger: "angry" }))).toBe("BAD_REPLY")
    expect(kindOf(() => readTriggerReply({ run_id: "x", trigger: "lonely" }))).toBe("BAD_REPLY")
  })
})

describe("reading the answer of break", () => {
  it("reads a saved run, with or without a new best", () => {
    expect(readBreakReply(broke())).toEqual({ serverNowMs: Date.parse(T1), saved: true, runId: RUN_ID, seconds: 3600, bestSeconds: 86400, isNewBest: false })
    expect(readBreakReply(broke({ is_new_best: true, seconds: 90000, best_seconds: 90000 })).isNewBest).toBe(true)
  })

  it("reads a run that was too short to save (under 60 seconds: deleted, no id, not a best)", () => {
    const reply = readBreakReply(broke({ saved: false, run_id: null, seconds: 20 }))
    expect(reply.saved).toBe(false)
    expect(reply.runId).toBeNull()
    expect(readBreakReply(broke({ saved: false, run_id: null, seconds: 20, best_seconds: null })).bestSeconds).toBeNull()
  })

  it("refuses answers that contradict themselves", () => {
    expect(kindOf(() => readBreakReply(broke({ run_id: null })))).toBe("BAD_REPLY") // saved with no id
    expect(kindOf(() => readBreakReply(broke({ saved: false, seconds: 20 })))).toBe("BAD_REPLY") // not saved but has an id
    expect(kindOf(() => readBreakReply(broke({ seconds: 59 })))).toBe("BAD_REPLY") // saved under 60 seconds
    expect(kindOf(() => readBreakReply(broke({ saved: false, run_id: null, seconds: 60 })))).toBe("BAD_REPLY") // 60 seconds or more not saved
    expect(kindOf(() => readBreakReply(broke({ saved: false, run_id: null, seconds: 20, is_new_best: true })))).toBe("BAD_REPLY")
    expect(kindOf(() => readBreakReply(broke({ saved: "yes" })))).toBe("BAD_REPLY")
  })
})

describe("reading a message", () => {
  it("keeps the text exactly as it came, slots and all", () => {
    const answer = readOathMessage(message(), "first")
    expect(answer.title).toBe("A title with {time}")
    expect(answer.body).toBe("A body that keeps its {time} slot exactly as it came.")
    expect(answer).toMatchObject({ step: "first", id: 7, bank: "2", num: 21, needsTime: true, needsBest: false, runSeconds: 5400, bestSeconds: null })
  })

  it("reads a restart message, which has no open run", () => {
    const answer = readOathMessage(message({ step: "restart", needs_time: false, run_seconds: 3600, best_seconds: 86400 }), "restart")
    expect(answer.step).toBe("restart")
    expect(answer.bestSeconds).toBe(86400)
  })

  it("refuses the message of another step, an empty text, and a best-time message without a best time", () => {
    expect(kindOf(() => readOathMessage(message({ step: "second" }), "first"))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathMessage(message({ body: "" }), "first"))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathMessage(message({ bank: "" }), "first"))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathMessage(message({ title: null }), "first"))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathMessage(message({ needs_best: true, best_seconds: null }), "first"))).toBe("BAD_REPLY")
    expect(kindOf(() => readOathMessage(message({ id: "7" }), "first"))).toBe("BAD_REPLY")
    expect(readOathMessage(message({ needs_best: true, best_seconds: 100 }), "first").needsBest).toBe(true)
  })
})

describe("the error names", () => {
  it("know every name the database raises", () => {
    for (const name of OATH_ERRORS) expect(classifyOathError({ message: "P0001: " + name }, true)).toBe(name)
  })

  it("tell NOT_TAKEN from ALREADY_TAKEN", () => {
    expect(classifyOathError({ message: "ALREADY_TAKEN" }, true)).toBe("ALREADY_TAKEN")
    expect(classifyOathError({ message: "NOT_TAKEN" }, true)).toBe("NOT_TAKEN")
  })

  it("turn a lost sign-in, a lost network and anything else into their own names", () => {
    expect(classifyOathError({ code: "PGRST301", message: "JWT expired" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyOathError({ message: "TypeError: Failed to fetch" }, true)).toBe("NO_CONNECTION")
    expect(classifyOathError({ message: "something else" }, false)).toBe("NO_CONNECTION")
    expect(classifyOathError({ message: "something else" }, true)).toBe("UNKNOWN")
    expect(classifyOathError({ message: "ALREADY_RUNNING" }, true)).toBe("UNKNOWN") // a name of the Pro Timer is not an Oath name
    expect(classifyOathError(null, true)).toBe("UNKNOWN")
  })
})

describe("the calls", () => {
  const rpc = vi.fn()

  beforeEach(() => {
    rpc.mockReset()
    holder.client = { rpc }
  })
  afterEach(() => {
    holder.client = null
    vi.useRealTimers()
  })

  it("ask oath_state for the time zone and read the answer", async () => {
    rpc.mockResolvedValue({ data: state(), error: null })
    const answer = await oathState(TZ)
    expect(rpc).toHaveBeenCalledWith("oath_state", { p_tz: TZ })
    expect(answer.run?.id).toBe(RUN_ID)
  })

  it("take the oath with the time zone", async () => {
    rpc.mockResolvedValue({ data: { server_now: T1, run: run(), best_seconds: null }, error: null })
    await oathTake(TZ)
    expect(rpc).toHaveBeenCalledWith("oath_take", { p_tz: TZ })
  })

  it("break the oath with no trigger, or with one", async () => {
    rpc.mockResolvedValue({ data: broke(), error: null })
    await oathBreak()
    expect(rpc).toHaveBeenLastCalledWith("oath_break", undefined)
    await oathBreak("late_night")
    expect(rpc).toHaveBeenLastCalledWith("oath_break", { p_trigger: "late_night" })
  })

  it("refuse a trigger that is not one of the five before any call is made", async () => {
    // @ts-expect-error a word that is not one of the five
    expect(await kindOfCall(() => oathBreak("angry"))).toBe("BAD_TRIGGER")
    // @ts-expect-error a word that is not one of the five
    expect(await kindOfCall(() => oathSetTrigger(RUN_ID, "angry"))).toBe("BAD_TRIGGER")
    expect(await kindOfCall(() => oathSetTrigger("not-an-id", "bored"))).toBe("RUN_NOT_FOUND")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("save the trigger of a finished run and refuse the answer of another run", async () => {
    rpc.mockResolvedValue({ data: { run_id: RUN_ID, trigger: "tired" }, error: null })
    expect(await oathSetTrigger(RUN_ID, "tired")).toEqual({ runId: RUN_ID, trigger: "tired" })
    expect(rpc).toHaveBeenCalledWith("oath_set_trigger", { p_run_id: RUN_ID, p_trigger: "tired" })
    rpc.mockResolvedValue({ data: { run_id: "aaaaaaaa-1111-4222-8333-444455556666", trigger: "tired" }, error: null })
    expect(await kindOfCall(() => oathSetTrigger(RUN_ID, "tired"))).toBe("BAD_REPLY")
  })

  it("start the outside hour with no arguments", async () => {
    rpc.mockResolvedValue({ data: { server_now: T1, run: run({ outside_until: T2 }) }, error: null })
    await oathOutside()
    expect(rpc).toHaveBeenCalledWith("oath_outside", undefined)
  })

  it("send only the counters that were given", async () => {
    rpc.mockResolvedValue({ data: { server_now: T1, day: day() }, error: null })
    await oathDaySet(TZ, { water: 6 })
    expect(rpc).toHaveBeenLastCalledWith("oath_day_set", { p_tz: TZ, p_water: 6 })
    await oathDaySet(TZ, { water: 0, sleepHalfHours: 15, face: 3 })
    expect(rpc).toHaveBeenLastCalledWith("oath_day_set", { p_tz: TZ, p_water: 0, p_sleep_half_hours: 15, p_face: 3 })
  })

  it("refuse a counter outside the panel with the name of the database, before any call", async () => {
    expect(await kindOfCall(() => oathDaySet(TZ, { water: 13 }))).toBe("BAD_COUNT")
    expect(await kindOfCall(() => oathDaySet(TZ, { water: 1.5 }))).toBe("BAD_COUNT")
    expect(await kindOfCall(() => oathDaySet(TZ, { sleepHalfHours: 29 }))).toBe("BAD_COUNT")
    expect(await kindOfCall(() => oathDaySet(TZ, { face: -1 }))).toBe("BAD_COUNT")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("ask for one message of a step and refuse a step that has none", async () => {
    rpc.mockResolvedValue({ data: message({ step: "aggressive" }), error: null })
    const answer = await oathPickMessage("aggressive")
    expect(rpc).toHaveBeenCalledWith("oath_pick_message", { p_step: "aggressive" })
    expect(answer.step).toBe("aggressive")
    // @ts-expect-error not one of the four steps
    expect(await kindOfCall(() => oathPickMessage("third"))).toBe("BAD_STEP")
  })

  it("turn a name raised by the database into that name", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "ALREADY_TAKEN", code: "P0001" } })
    expect(await kindOfCall(() => oathTake(TZ))).toBe("ALREADY_TAKEN")
    rpc.mockResolvedValue({ data: null, error: { message: "NO_MESSAGE", code: "P0001" } })
    expect(await kindOfCall(() => oathPickMessage("first"))).toBe("NO_MESSAGE")
  })

  it("turn a bad answer into BAD_REPLY", async () => {
    rpc.mockResolvedValue({ data: { server_now: T1 }, error: null })
    expect(await kindOfCall(() => oathState(TZ))).toBe("BAD_REPLY")
  })

  it("say NOT_READY when there is no database connection set up", async () => {
    holder.client = null
    expect(await kindOfCall(() => oathState(TZ))).toBe("NOT_READY")
  })

  it("count a call that does not answer as no connection", async () => {
    vi.useFakeTimers()
    rpc.mockReturnValue(new Promise(() => {}))
    const pending = kindOfCall(() => oathState(TZ))
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 10)
    expect(await pending).toBe("NO_CONNECTION")
  })
})

describe("the SQL file says what the app expects (the text of supabase/oath_schema.sql is read)", () => {
  // A signature may run over a line break in the file, so the spaces in it are read as \s+.
  const has = (signature: string) => new RegExp("create or replace function public\\." + signature.replace(/[()]/g, "\\$&").replace(/ /g, "\\s+")).test(oathSql)

  it("has the seven functions with the argument names the app sends", () => {
    for (const signature of [
      "oath_state(p_tz text)",
      "oath_take(p_tz text)",
      "oath_break(p_trigger text default null)",
      "oath_set_trigger(p_run_id uuid, p_trigger text)",
      "oath_outside()",
      "oath_day_set(p_tz text, p_water integer default null, p_sleep_half_hours integer default null, p_face integer default null)",
      "oath_pick_message(p_step text)",
    ]) {
      expect(has(signature), signature).toBe(true)
    }
  })

  it("raises every error name the app knows, and the app knows every name the file raises", () => {
    for (const name of OATH_ERRORS) expect(oathSql, name).toContain("raise exception '" + name + "'")
    const raised = [...oathSql.matchAll(/raise exception '([A-Z_]+)'/g)].map((match) => match[1])
    for (const name of new Set(raised)) expect((OATH_ERRORS as readonly string[]).includes(name), name).toBe(true)
  })

  it("sends the keys of the answers that the app reads", () => {
    for (const key of [
      "server_now",
      "run",
      "best_seconds",
      "day",
      "water",
      "sleep_day",
      "sleep_half_hours",
      "face",
      "id",
      "started_at",
      "tz",
      "outside_until",
      "saved",
      "run_id",
      "seconds",
      "is_new_best",
      "trigger",
      "step",
      "bank",
      "num",
      "title",
      "body",
      "needs_time",
      "needs_best",
      "run_seconds",
    ]) {
      expect(oathSql, key).toContain("'" + key + "'")
    }
  })

  it("writes water and face into TODAY and sleep into YESTERDAY (the day before today), in oath_day_set and in oath_state", () => {
    const body = (name: string) => oathSql.slice(oathSql.indexOf("create or replace function public." + name), oathSql.indexOf("$$;", oathSql.indexOf("create or replace function public." + name) + 10))
    const set = body("oath_day_set").replace(/\s+/g, " ")
    // water and face go to the row of today (v_day), only when one of them is sent
    expect(set).toContain("if p_water is not null or p_face is not null then insert into public.oath_days (user_id, day, water, face) values (auth.uid(), v_day, coalesce(p_water, 0), coalesce(p_face, 0))")
    // sleep goes to the row of the day before (v_day - 1), only when it is sent, and never touches water or face there
    expect(set).toContain("if p_sleep_half_hours is not null then insert into public.oath_days (user_id, day, sleep_half_hours) values (auth.uid(), v_day - 1, p_sleep_half_hours)")
    expect(set).toContain("sleep_half_hours = p_sleep_half_hours, updated_at = now();")
    // the answer carries the day of the sleep and its value, read from the row of the day before
    expect(set).toContain("day = v_day - 1")
    expect(set).toContain("'sleep_day', v_day - 1")
    const read = body("oath_state").replace(/\s+/g, " ")
    expect(read).toContain("day = v_day - 1")
    expect(read).toContain("'sleep_day', v_day - 1, 'sleep_half_hours', y.sleep_half_hours")
    // sleep is never read from or written to the row of today
    expect(set).not.toContain("d.sleep_half_hours")
    expect(read).not.toContain("d.sleep_half_hours")
  })

  it("has the four steps of the messages", () => {
    expect(OATH_STEPS).toEqual(["first", "second", "aggressive", "restart"])
    expect(oathSql).toContain("check (step in ('first', 'second', 'aggressive', 'restart'))")
  })

  it("lets a signed-in person call the seven functions and nobody else", () => {
    for (const signature of ["oath_state(text)", "oath_take(text)", "oath_break(text)", "oath_set_trigger(uuid, text)", "oath_outside()", "oath_day_set(text, integer, integer, integer)", "oath_pick_message(text)"]) {
      expect(oathSql, signature).toContain("revoke all on function public." + signature + " from public, anon;")
      expect(oathSql, signature).toContain("grant execute on function public." + signature + " to authenticated;")
    }
  })

  it("holds no message text (the text lives only in the database)", () => {
    expect(oathSql).not.toMatch(/insert into public\.oath_messages/i)
  })
})
// AB:OATH.TESTS:END
