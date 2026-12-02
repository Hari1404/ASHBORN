import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import schemaSql from "../../supabase/timer_schema.sql?raw"

// The database client is replaced by a fake one, so no test ever calls the network.
const holder = vi.hoisted(() => ({ client: null as null | { rpc: (...args: unknown[]) => unknown } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return holder.client
  },
}))

import { SUBJECT_COLOURS } from "@/data/learn/subjectColours"
import { LEARN_INDEX } from "@/lib/learnRules"
import { TimerError, readRunningReply, readTimerRow, timerSwitchSide, type TimerErrorKind } from "@/lib/timerApi"
import { COURSERA_BLUE, OWN_PATH, runningSwitch, sideClock, sideColour, sideWord, splitText } from "@/lib/timerLearn"
import { currentSide, sideSeconds, type RowSide } from "@/lib/timerMaths"

// AB:TIMER.TESTS:START
// The switch log of a running session (Packets C2 and C3, CONNECTIONS.md C89 and C90): the pure maths (timerMaths.ts), the words and sides of the screen (timerLearn.ts) and the data layer (timerApi.ts).
// The SQL itself is tested in a real Postgres engine by tools/pg/scen.mjs (not in the repository: /tmp paths, and npm run lint would pick it up; it lives in the tools/ folder of the planner's checkpoint zips); here the SQL text is only checked for the things the app relies on.
const COURSERA = "coursera/ibm-python/m1/1.1"
const mark = (secs: number, via: string): RowSide => ({ at: "2026-10-06T09:45:00+00:00", secs, via })

describe("currentSide", () => {
  it("is the source the session started with while the log is empty or missing", () => {
    expect(currentSide(COURSERA, undefined)).toBe(COURSERA)
    expect(currentSide(COURSERA, [])).toBe(COURSERA)
    expect(currentSide(null, [])).toBeNull()
  })

  it("is the source of the last entry of the log", () => {
    expect(currentSide(COURSERA, [mark(60, "own")])).toBe("own")
    expect(currentSide(COURSERA, [mark(60, "own"), mark(120, COURSERA)])).toBe(COURSERA)
  })

  it("takes the last entry even when the session had no start source", () => {
    expect(currentSide(null, [mark(60, "own")])).toBe("own")
  })
})

describe("sideSeconds", () => {
  it("puts the whole time on the start source when the log is empty", () => {
    expect(sideSeconds(COURSERA, [], 725)).toEqual({ [COURSERA]: 725 })
    expect(sideSeconds(COURSERA, undefined, 725)).toEqual({ [COURSERA]: 725 })
  })

  it("lists the start source even when it has 0 seconds", () => {
    expect(sideSeconds(COURSERA, [], 0)).toEqual({ [COURSERA]: 0 })
    expect(sideSeconds(COURSERA, [mark(0, "own")], 40)).toEqual({ [COURSERA]: 0, own: 40 })
  })

  it("splits at the marks: each stretch counts for the source it was on, and the last one runs up to the total", () => {
    expect(sideSeconds(COURSERA, [mark(600, "own")], 900)).toEqual({ [COURSERA]: 600, own: 300 })
    expect(sideSeconds(COURSERA, [mark(600, "own"), mark(900, COURSERA)], 1000)).toEqual({ [COURSERA]: 700, own: 300 })
  })

  it("adds a source that came back to its first place and keeps the order of first appearance", () => {
    const out = sideSeconds(COURSERA, [mark(600, "own"), mark(900, COURSERA), mark(1000, "own")], 1500)
    expect(out).toEqual({ [COURSERA]: 700, own: 800 })
    expect(Object.keys(out)).toEqual([COURSERA, "own"])
  })

  it("always adds up to the total", () => {
    const log = [mark(10, "own"), mark(35, COURSERA), mark(35, "own"), mark(80, COURSERA)]
    for (const total of [0, 5, 10, 34, 35, 80, 81, 5000]) {
      const sum = Object.values(sideSeconds(COURSERA, log, total)).reduce((a, b) => a + b, 0)
      expect(sum).toBe(total)
    }
  })

  it("cuts a mark that lies past the total to the total (the same rule as learn_time_use in the SQL)", () => {
    expect(sideSeconds(COURSERA, [mark(600, "own")], 300)).toEqual({ [COURSERA]: 300, own: 0 })
    expect(sideSeconds(COURSERA, [mark(100, "own"), mark(900, COURSERA)], 300)).toEqual({ [COURSERA]: 100, own: 200 })
  })

  it("never gives a stretch below 0, also when the marks go backwards", () => {
    const out = sideSeconds(COURSERA, [mark(500, "own"), mark(200, COURSERA)], 600)
    for (const seconds of Object.values(out)) expect(seconds).toBeGreaterThanOrEqual(0)
  })

  it("floors a total that has a fraction, and treats a negative or missing total as 0", () => {
    expect(sideSeconds(COURSERA, [], 59.9)).toEqual({ [COURSERA]: 59 })
    expect(sideSeconds(COURSERA, [], -5)).toEqual({ [COURSERA]: 0 })
  })

  it("has nothing to split for a session with no start source", () => {
    expect(sideSeconds(null, [mark(10, "own")], 100)).toEqual({})
  })
})

describe("sideClock and splitText", () => {
  it("writes m:ss, and h:mm:ss from an hour on", () => {
    expect(sideClock(0)).toBe("0:00")
    expect(sideClock(5)).toBe("0:05")
    expect(sideClock(725)).toBe("12:05")
    expect(sideClock(3599)).toBe("59:59")
    expect(sideClock(3600)).toBe("1:00:00")
    expect(sideClock(3725)).toBe("1:02:05")
  })

  it("reads a number that is not a time as 0:00 and cuts a fraction", () => {
    expect(sideClock(-3)).toBe("0:00")
    expect(sideClock(Number.NaN)).toBe("0:00")
    expect(sideClock(Number.POSITIVE_INFINITY)).toBe("0:00")
    expect(sideClock(61.9)).toBe("1:01")
  })

  it("joins every side with its time, in the order of the object", () => {
    expect(splitText({ [COURSERA]: 604, own: 510 })).toBe("Coursera 10:04 \u00b7 Own 8:30")
    expect(splitText({ own: 60, [COURSERA]: 5 })).toBe("Own 1:00 \u00b7 Coursera 0:05")
    expect(splitText({})).toBe("")
  })
})

describe("runningSwitch", () => {
  const all = Array.from(LEARN_INDEX.items.values())
  const withVia = all.find((x) => x.item.via !== undefined)
  const without = all.find((x) => x.item.via === undefined)
  if (withVia === undefined || without === undefined) throw new Error("the content needs one item with and one without a Coursera lesson")
  const preset = withVia.item.via?.path ?? ""

  it("offers the source of the item and Own, the source first, whichever one the session started on", () => {
    const first = runningSwitch({ what: "item:" + withVia.item.id, via: preset, kind: "first" })
    const second = runningSwitch({ what: "item:" + withVia.item.id, via: OWN_PATH, kind: "first" })
    expect(first?.sides).toEqual([preset, OWN_PATH])
    expect(second?.sides).toEqual([preset, OWN_PATH])
  })

  it("gives the colour of the subject of the item", () => {
    const sw = runningSwitch({ what: "item:" + withVia.item.id, via: preset, kind: "first" })
    expect(sw?.colour).toBe(SUBJECT_COLOURS[withVia.subject])
  })

  it("keeps another source the session started on as its first side", () => {
    const sw = runningSwitch({ what: "item:" + withVia.item.id, via: "progit", kind: "first" })
    expect(sw?.sides).toEqual(["progit", OWN_PATH])
  })

  it("has nothing to switch without a label, without an item, without a source, on a gate, and on an item with no source of its own", () => {
    expect(runningSwitch(null)).toBeNull()
    expect(runningSwitch({ what: null, via: "progit", kind: null })).toBeNull()
    expect(runningSwitch({ what: "item:" + withVia.item.id, via: null, kind: "first" })).toBeNull()
    expect(runningSwitch({ what: "gate:PYG-1", via: OWN_PATH, kind: "first" })).toBeNull()
    expect(runningSwitch({ what: "item:" + without.item.id, via: OWN_PATH, kind: "first" })).toBeNull()
    expect(runningSwitch({ what: "item:ZZ-999", via: OWN_PATH, kind: "first" })).toBeNull()
  })
})

describe("sideWord and sideColour", () => {
  it("says Own for own practice and Coursera for a Coursera lesson", () => {
    expect(sideWord(OWN_PATH)).toBe("Own")
    expect(sideWord(COURSERA)).toBe("Coursera")
  })

  it("colours Coursera blue and own practice with the colour of the subject", () => {
    expect(sideColour(COURSERA, "#123456")).toBe(COURSERA_BLUE)
    expect(sideColour(OWN_PATH, "#123456")).toBe("#123456")
  })
})

describe("readTimerRow: the switch log (Packet C2)", () => {
  const RUNNING = {
    started_at: "2026-10-06T09:30:00.123456+00:00",
    tz: "Asia/Kolkata",
    status: "running",
    paused_at: null,
    paused_seconds: 0,
    cap_at: "2026-10-06T18:30:00+00:00",
    learn: { what: "item:PY-2", via: COURSERA, kind: "first" },
  }
  const kindOf = (run: () => unknown): TimerErrorKind | "no error" => {
    try {
      run()
    } catch (error) {
      return error instanceof TimerError ? error.kind : "UNKNOWN"
    }
    return "no error"
  }

  it("gives the row no sides key when the database sends none, null or an empty list", () => {
    expect("sides" in readTimerRow(RUNNING)).toBe(false)
    expect("sides" in readTimerRow({ ...RUNNING, sides: null })).toBe(false)
    expect("sides" in readTimerRow({ ...RUNNING, sides: [] })).toBe(false)
  })

  it("reads a log of entries in the order the database sent them", () => {
    const sides = [mark(60, "own"), mark(120, COURSERA)]
    expect(readTimerRow({ ...RUNNING, sides }).sides).toEqual(sides)
  })

  it("answers BAD_REPLY for a log that is not a list or has an entry that is not right", () => {
    const bad: unknown[] = [
      "own",
      5,
      {},
      [5],
      [null],
      [{ at: "2026-10-06T09:45:00+00:00", secs: -1, via: "own" }],
      [{ at: "2026-10-06T09:45:00+00:00", secs: 1.5, via: "own" }],
      [{ at: "2026-10-06T09:45:00+00:00", secs: "60", via: "own" }],
      [{ at: "not a time", secs: 60, via: "own" }],
      [{ secs: 60, via: "own" }],
      [{ at: "2026-10-06T09:45:00+00:00", secs: 60, via: 5 }],
      [{ at: "2026-10-06T09:45:00+00:00", secs: 60, via: "Not A Path" }],
      [{ at: "2026-10-06T09:45:00+00:00", secs: 60 }],
    ]
    for (const sides of bad) expect(kindOf(() => readTimerRow({ ...RUNNING, sides }))).toBe("BAD_REPLY")
  })

  it("keeps the log with the rest of the row in a running reply", () => {
    const reply = readRunningReply({ server_now: "2026-10-06T10:00:00+00:00", running: { ...RUNNING, sides: [mark(60, "own")] } })
    expect(reply.row.sides).toEqual([mark(60, "own")])
    expect(reply.row.learn).toEqual(RUNNING.learn)
  })
})

describe("timerSwitchSide", () => {
  const ROW = {
    started_at: "2026-10-06T09:30:00+00:00",
    tz: "Asia/Kolkata",
    status: "running",
    paused_at: null,
    paused_seconds: 0,
    cap_at: "2026-10-06T18:30:00+00:00",
    learn: { what: "item:PY-2", via: COURSERA, kind: "first" },
    sides: [mark(60, "own")],
  }

  beforeEach(() => {
    holder.client = null
  })
  afterEach(() => {
    holder.client = null
  })

  it("calls timer_switch_side with the source and reads the running row of the answer", async () => {
    const rpc = vi.fn(async (..._args: unknown[]) => ({ data: { server_now: "2026-10-06T10:00:00+00:00", running: ROW }, error: null as unknown }))
    holder.client = { rpc }
    const reply = await timerSwitchSide("own")
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc.mock.calls[0]).toEqual(["timer_switch_side", { p_via: "own" }])
    expect(reply.row.sides).toEqual([mark(60, "own")])
    expect(reply.serverNowMs).toBe(Date.parse("2026-10-06T10:00:00Z"))
  })

  it("refuses a source with a bad shape before anything is sent", async () => {
    const rpc = vi.fn(async (..._args: unknown[]) => ({ data: null, error: null as unknown }))
    holder.client = { rpc }
    await expect(timerSwitchSide("Not A Path")).rejects.toMatchObject({ kind: "LEARN_BAD_LABEL" })
    await expect(timerSwitchSide("")).rejects.toMatchObject({ kind: "LEARN_BAD_LABEL" })
    expect(rpc).not.toHaveBeenCalled()
  })

  it("turns the names the database raises into the same kinds", async () => {
    for (const name of ["SWITCH_NO_LEARN", "SWITCH_SAME_SIDE", "SWITCH_LIMIT", "NOT_RUNNING", "DAY_ENDED"] as const) {
      holder.client = { rpc: vi.fn(async (..._args: unknown[]) => ({ data: null, error: { message: name } })) }
      await expect(timerSwitchSide("own")).rejects.toMatchObject({ kind: name })
    }
  })

  it("answers BAD_REPLY for an answer with no running row", async () => {
    holder.client = { rpc: vi.fn(async (..._args: unknown[]) => ({ data: { server_now: "2026-10-06T10:00:00+00:00" }, error: null as unknown })) }
    await expect(timerSwitchSide("own")).rejects.toMatchObject({ kind: "BAD_REPLY" })
  })
})

describe("the SQL the app relies on (text only)", () => {
  it("has timer_switch_side, granted to signed-in people only, and sends sides in timer_row_json", () => {
    expect(schemaSql).toContain("function public.timer_switch_side(p_via text)")
    expect(schemaSql).toMatch(/grant execute on function public\.timer_switch_side\(text\) to authenticated/)
    expect(schemaSql).toMatch(/revoke all on function public\.timer_switch_side\(text\) from public/)
    expect(schemaSql).toMatch(/'sides'/)
  })

  it("raises the three SWITCH_ names that the app knows", () => {
    for (const name of ["SWITCH_NO_LEARN", "SWITCH_SAME_SIDE", "SWITCH_LIMIT"]) expect(schemaSql).toContain("raise exception '" + name + "'")
  })
})
// AB:TIMER.TESTS:END
