import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import learnSql from "../../supabase/learn_schema.sql?raw"

// The database client is replaced by a fake one, so no test ever calls the network.
const holder = vi.hoisted(() => ({ client: null as null | { rpc: (...args: unknown[]) => unknown } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return holder.client
  },
}))

import {
  EMPTY_LEARN_STATE,
  factsFromState,
  learnDone,
  learnGatePass,
  learnGateResume,
  learnGateSetAside,
  learnRelabel,
  learnStart,
  learnState,
  learnTimeUse,
  learnUndoDone,
  learnUndoStart,
  readLearnItemRow,
  readLearnRegionRow,
  readLearnState,
  readLearnTimeUse,
  readRelabelReply,
} from "@/lib/learnApi"
import { gateIsSetAside, regionOpensNext } from "@/lib/learnRules"
import { LEARN_INDEX, learnTimeTotals } from "@/lib/learnRules"
import { REQUEST_TIMEOUT_MS, TimerError, type TimerErrorKind } from "@/lib/timerApi"

// ---- Fixtures: what the database really answers (learn_state_json) ----
const T0 = "2026-11-30T04:26:59.123456+00:00"
const T1 = "2026-11-30T05:00:00+00:00"

function item(extra: Record<string, unknown> = {}) {
  return { id: "PY-13", region: "python/D", started_at: T0, started_day: "2026-11-30", done_at: null, done_day: null, ...extra }
}
function region(extra: Record<string, unknown> = {}) {
  return {
    key: "python/D",
    gate: "PYG-4",
    started_at: T0,
    started_day: "2026-11-30",
    gate_passed_at: null,
    gate_passed_day: null,
    gate_set_aside_at: null,
    gate_set_aside_day: null,
    ...extra,
  }
}
function state(extra: Record<string, unknown> = {}) {
  return { server_now: T1, items: [item()], regions: [region()], ...extra }
}

function kindOf(run: () => unknown): TimerErrorKind | "none" {
  try {
    run()
  } catch (caught) {
    if (caught instanceof TimerError) return caught.kind
    throw caught
  }
  return "none"
}
async function kindOfAsync(run: () => Promise<unknown>): Promise<TimerErrorKind | "none"> {
  try {
    await run()
  } catch (caught) {
    if (caught instanceof TimerError) return caught.kind
    throw caught
  }
  return "none"
}

beforeEach(() => {
  holder.client = null
})
afterEach(() => {
  vi.useRealTimers()
  holder.client = null
})

// A fake client that records every call and answers with the same data.
function fake(data: unknown) {
  const rpc = vi.fn(() => Promise.resolve({ data, error: null }))
  holder.client = { rpc }
  return rpc
}

describe("readLearnState: the answer of learn_state and of every write function", () => {
  it("reads a started item and its region", () => {
    const s = readLearnState(state())
    // The server's times keep their microseconds (timerMaths.parseServerTimeMs), so the time is 123.456 ms after the whole second.
    expect(s.items[0]).toMatchObject({ id: "PY-13", region: "python/D", startedDay: "2026-11-30", doneAtMs: null, doneDay: null })
    expect(s.items[0]?.startedAtMs).toBeCloseTo(Date.parse("2026-11-30T04:26:59Z") + 123.456, 3)
    expect(s.regions[0]).toMatchObject({ key: "python/D", gate: "PYG-4", gatePassedAtMs: null, gateSetAsideAtMs: null })
    expect(s.serverNowMs).toBe(Date.parse(T1))
  })

  it("reads an empty person (no item, no region)", () => {
    expect(readLearnState({ server_now: T1, items: [], regions: [] })).toEqual({ serverNowMs: Date.parse(T1), items: [], regions: [] })
  })

  it("reads a done item, a passed gate and a set-aside gate", () => {
    const s = readLearnState(
      state({
        items: [item({ done_at: T1, done_day: "2026-11-30" }), item({ id: "PY-14", region: "python/E" })],
        regions: [
          region({ gate_passed_at: T1, gate_passed_day: "2026-11-30" }),
          region({ key: "python/E", gate: "PYG-5", gate_set_aside_at: T1, gate_set_aside_day: "2026-11-30" }),
        ],
      }),
    )
    expect(s.items[0]?.doneDay).toBe("2026-11-30")
    expect(s.regions[0]?.gatePassedDay).toBe("2026-11-30")
    expect(s.regions[1]?.gateSetAsideDay).toBe("2026-11-30")
  })

  it("refuses anything that is not the shape the database sends", () => {
    const refused = [
      null,
      "text",
      [],
      {},
      state({ server_now: 5 }),
      state({ server_now: "yesterday" }),
      state({ items: null }),
      state({ regions: {} }),
      state({ items: [null] }),
      state({ items: [item({ id: "py-13" })] }),
      state({ items: [item({ id: "PY-1234" })] }),
      state({ items: [item({ region: "python" })] }),
      state({ items: [item({ started_at: "2026-11-30" })] }),
      state({ items: [item({ started_day: "2026-02-30" })] }),
      state({ items: [item({ done_at: T1 })] }), // a time without its day
      state({ items: [item({ done_day: "2026-11-30" })] }), // a day without its time
      state({ items: [item({ done_at: "2026-11-29T00:00:00Z", done_day: "2026-11-29" })] }), // done before it was started
      state({ items: [item({ done_at: undefined, done_day: undefined })] }), // the keys are missing
      state({ regions: [region({ gate: "gate:PYG-4" })] }), // the label, not the tag
      state({ regions: [region({ gate: "pyg-4" })] }),
      state({ regions: [region({ key: "python/d!" })] }),
      state({ regions: [region({ gate_passed_at: T1, gate_passed_day: "2026-11-30", gate_set_aside_at: T1, gate_set_aside_day: "2026-11-30" })] }),
      state({ items: [item(), item()] }), // an item twice
      state({ regions: [region(), region()] }), // a region twice
      state({ items: [item({ region: "python/E" })] }), // an item in a region that is not started
    ]
    for (const bad of refused) {
      expect(kindOf(() => readLearnState(bad)), JSON.stringify(bad)).toBe("BAD_REPLY")
    }
  })

  it("the single-row readers refuse what is not a row", () => {
    expect(kindOf(() => readLearnItemRow(3))).toBe("BAD_REPLY")
    expect(kindOf(() => readLearnRegionRow([]))).toBe("BAD_REPLY")
  })
})

describe("factsFromState: the facts that learnRules.ts works from", () => {
  it("keeps the local days only, keyed by item id and region key", () => {
    const facts = factsFromState(
      readLearnState(state({ items: [item({ done_at: T1, done_day: "2026-12-01" })], regions: [region({ gate_passed_at: T1, gate_passed_day: "2026-12-02" })] })),
    )
    expect(facts).toEqual({
      items: { "PY-13": { startedDay: "2026-11-30", doneDay: "2026-12-01" } },
      regions: { "python/D": { startedDay: "2026-11-30", gatePassedDay: "2026-12-02", gateSetAsideDay: null } },
    })
  })

  it("carries the day a gate was set aside, so the rules can open the next region (19aa)", () => {
    const facts = factsFromState(
      readLearnState(
        state({
          items: [item({ done_at: T1, done_day: "2026-12-01" })],
          regions: [region({ gate_set_aside_at: T1, gate_set_aside_day: "2026-12-03" })],
        }),
      ),
    )
    expect(facts.regions["python/D"]).toEqual({ startedDay: "2026-11-30", gatePassedDay: null, gateSetAsideDay: "2026-12-03" })
    // and the rules read it: the region after python/D is not held back by this gate any more
    expect(regionOpensNext(facts, "python/D")).toBe(true)
    expect(gateIsSetAside(facts, "python/D")).toBe(true)
  })

  it("an empty state gives empty facts", () => {
    expect(factsFromState(EMPTY_LEARN_STATE)).toEqual({ items: {}, regions: {} })
  })
})

describe("the nine calls send the function name and the argument names of learn_schema.sql", () => {
  it("learnState", async () => {
    const rpc = fake(state())
    const s = await learnState()
    expect(rpc).toHaveBeenCalledWith("learn_state", undefined)
    expect(s.items).toHaveLength(1)
  })

  it("learnStart sends the item, its region and the time zone", async () => {
    const rpc = fake(state())
    await learnStart("PY-13", "python/D", "Asia/Kolkata")
    expect(rpc).toHaveBeenCalledWith("learn_start", { p_item: "PY-13", p_region: "python/D", p_tz: "Asia/Kolkata" })
  })

  it("learnDone and learnUndoDone", async () => {
    const rpc = fake(state())
    await learnDone("PY-13", "Asia/Kolkata")
    await learnUndoDone("PY-13")
    expect(rpc).toHaveBeenNthCalledWith(1, "learn_done", { p_item: "PY-13", p_tz: "Asia/Kolkata" })
    expect(rpc).toHaveBeenNthCalledWith(2, "learn_undo_done", { p_item: "PY-13" })
  })

  it("learnUndoStart sends the item and reads the state of the answer (Packet C1c)", async () => {
    const rpc = fake(state())
    const reply = await learnUndoStart("PY-13")
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("learn_undo_start", { p_item: "PY-13" })
    expect(reply.items.length).toBe(1)
  })

  it("the three gate calls send the gate TAG", async () => {
    const rpc = fake(state())
    await learnGatePass("PYG-4", "Asia/Kolkata")
    await learnGateSetAside("PYG-4", "Asia/Kolkata")
    await learnGateResume("PYG-4")
    expect(rpc).toHaveBeenNthCalledWith(1, "learn_gate_pass", { p_gate: "PYG-4", p_tz: "Asia/Kolkata" })
    expect(rpc).toHaveBeenNthCalledWith(2, "learn_gate_set_aside", { p_gate: "PYG-4", p_tz: "Asia/Kolkata" })
    expect(rpc).toHaveBeenNthCalledWith(3, "learn_gate_resume", { p_gate: "PYG-4" })
  })

  it("learnTimeUse reads the rows", async () => {
    const rpc = fake([{ what: "item:PY-13", via: "own", kind: "first", seconds: 1500, sessions: 2, first_day: "2026-11-30", last_day: "2026-11-30" }])
    expect(await learnTimeUse()).toEqual([{ what: "item:PY-13", via: "own", kind: "first", finished: null, seconds: 1500 }])
    expect(rpc).toHaveBeenCalledWith("learn_time_use", undefined)
  })

  it("learnRelabel sends the four arguments, and p_finished only when it is given", async () => {
    const rpc = fake({ id: "s1", what: "item:PY-13", via: "own", kind: "redo", finished: true })
    expect(await learnRelabel("s1", "item:PY-13", "own", "redo", true)).toEqual({ id: "s1", what: "item:PY-13", via: "own", kind: "redo", finished: true })
    expect(rpc).toHaveBeenNthCalledWith(1, "learn_relabel", { p_session: "s1", p_what: "item:PY-13", p_via: "own", p_kind: "redo", p_finished: true })
    rpc.mockResolvedValueOnce({ data: { id: "s1", what: null, via: null, kind: null, finished: null }, error: null })
    await learnRelabel("s1", null, null, null)
    expect(rpc).toHaveBeenNthCalledWith(2, "learn_relabel", { p_session: "s1", p_what: null, p_via: null, p_kind: null })
  })
})

describe("a wrong shape is refused before anything is sent, with the name the database would raise", () => {
  it("item, region, gate, zone and session", async () => {
    const rpc = fake(state())
    expect(await kindOfAsync(() => learnStart("py-13", "python/D", "Asia/Kolkata"))).toBe("LEARN_BAD_ITEM")
    expect(await kindOfAsync(() => learnStart("PY-13", "python", "Asia/Kolkata"))).toBe("LEARN_BAD_REGION")
    expect(await kindOfAsync(() => learnStart("PY-13", "python/D", ""))).toBe("LEARN_BAD_TZ")
    expect(await kindOfAsync(() => learnDone("PY-13", ""))).toBe("LEARN_BAD_TZ")
    expect(await kindOfAsync(() => learnDone("", "Asia/Kolkata"))).toBe("LEARN_BAD_ITEM")
    expect(await kindOfAsync(() => learnUndoDone("PY13"))).toBe("LEARN_BAD_ITEM")
    expect(await kindOfAsync(() => learnUndoStart("PY13"))).toBe("LEARN_BAD_ITEM")
    expect(await kindOfAsync(() => learnUndoStart(""))).toBe("LEARN_BAD_ITEM")
    expect(await kindOfAsync(() => learnGatePass("gate:PYG-4", "Asia/Kolkata"))).toBe("LEARN_BAD_GATE")
    expect(await kindOfAsync(() => learnGateSetAside("PYG-4", ""))).toBe("LEARN_BAD_TZ")
    expect(await kindOfAsync(() => learnGateResume("python/D"))).toBe("LEARN_BAD_GATE")
    expect(await kindOfAsync(() => learnRelabel("", null, null, null))).toBe("LEARN_SESSION_NOT_FOUND")
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe("the errors", () => {
  it("a name raised by the database arrives as that name", async () => {
    for (const name of ["LEARN_NOT_STARTED", "LEARN_GATE_PASSED", "LEARN_GATE_STARTED", "LEARN_BAD_REGION", "LEARN_ALREADY_DONE"] as const) {
      holder.client = { rpc: () => Promise.resolve({ data: null, error: { message: name } }) }
      expect(await kindOfAsync(() => learnUndoDone("PY-13"))).toBe(name)
    }
  })

  it("an Undo Start answers with the names LEARN_HAS_TIME and LEARN_ALREADY_DONE as those names (Packet C1c)", async () => {
    for (const name of ["LEARN_HAS_TIME", "LEARN_ALREADY_DONE", "LEARN_BAD_ITEM"] as const) {
      holder.client = { rpc: () => Promise.resolve({ data: null, error: { message: name } }) }
      expect(await kindOfAsync(() => learnUndoStart("PY-13"))).toBe(name)
    }
  })

  it("no client at all is NOT_READY", async () => {
    holder.client = null
    expect(await kindOfAsync(() => learnState())).toBe("NOT_READY")
  })

  it("a network failure is NO_CONNECTION and an unknown one is UNKNOWN", async () => {
    holder.client = { rpc: () => Promise.reject(new TypeError("Load failed")) }
    expect(await kindOfAsync(() => learnState())).toBe("NO_CONNECTION")
    holder.client = { rpc: () => Promise.reject(new Error("boom")) }
    expect(await kindOfAsync(() => learnState())).toBe("UNKNOWN")
  })

  it("a bad answer is BAD_REPLY, and nothing is returned", async () => {
    fake({ server_now: T1, items: "no", regions: [] })
    expect(await kindOfAsync(() => learnStart("PY-13", "python/D", "Asia/Kolkata"))).toBe("BAD_REPLY")
  })

  it("a call that does not answer counts as NO_CONNECTION after the waiting time, not before", async () => {
    vi.useFakeTimers()
    holder.client = { rpc: () => new Promise(() => {}) }
    let outcome: string = "waiting"
    const run = kindOfAsync(() => learnDone("PY-13", "Asia/Kolkata")).then((kind) => {
      outcome = kind
    })
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1)
    expect(outcome).toBe("waiting")
    await vi.advanceTimersByTimeAsync(1)
    await run
    expect(outcome).toBe("NO_CONNECTION")
  })
})

describe("readLearnTimeUse feeds learnTimeTotals", () => {
  it("refuses what is not a list of rows", () => {
    for (const bad of [null, {}, "x", [null], [{ what: 5, via: null, kind: null, seconds: 1 }], [{ what: null, via: 5, kind: null, seconds: 1 }], [{ what: null, via: null, kind: "second", seconds: 1 }], [{ what: null, via: null, kind: null, seconds: -1 }], [{ what: null, via: null, kind: null, seconds: "9" }]]) {
      expect(kindOf(() => readLearnTimeUse(bad)), JSON.stringify(bad)).toBe("BAD_REPLY")
    }
  })

  it("a first pass and a review are told apart, and a source-only row has no item", () => {
    const rows = readLearnTimeUse([
      { what: null, via: "coursera", kind: null, seconds: 600 },
      { what: "item:PY-13", via: "own", kind: "first", seconds: 1200 },
      { what: "item:PY-13", via: "own", kind: "review", seconds: 300 },
      { what: "item:PY-13", via: "own", kind: "redo", seconds: 200 },
    ])
    const totals = learnTimeTotals(LEARN_INDEX, rows)
    expect(totals.byItem["PY-13"]).toBe(1200)
    expect(totals.review["PY-13"]).toBe(500) // review and redo are one "again" number
  })
})

describe("readRelabelReply", () => {
  it("refuses a bad answer", () => {
    for (const bad of [null, [], {}, { id: "" }, { id: "s", what: 1, via: null, kind: null, finished: null }, { id: "s", what: null, via: 1, kind: null, finished: null }, { id: "s", what: null, via: null, kind: "x", finished: null }, { id: "s", what: null, via: null, kind: null, finished: "yes" }]) {
      expect(kindOf(() => readRelabelReply(bad)), JSON.stringify(bad)).toBe("BAD_REPLY")
    }
  })
})

describe("the SQL file says what the app expects (the text of supabase/learn_schema.sql is read)", () => {
  // A signature may run over a line break in the file (the packets keep the line ending of each file), so the spaces in it are read as \s+.
  const has = (signature: string) => new RegExp("create or replace function public\\." + signature.replace(/[()]/g, "\\$&").replace(/ /g, "\\s+")).test(learnSql)

  it("has the ten functions with the argument names the app sends (learn_undo_start since Packet C1c)", () => {
    for (const signature of [
      "learn_state()",
      "learn_start(p_item text, p_region text, p_tz text)",
      "learn_done(p_item text, p_tz text)",
      "learn_undo_done(p_item text)",
      "learn_gate_pass(p_gate text, p_tz text)",
      "learn_gate_set_aside(p_gate text, p_tz text)",
      "learn_gate_resume(p_gate text)",
      "learn_relabel(p_session uuid, p_what text, p_via text, p_kind text, p_finished boolean default null)",
      "learn_time_use()",
      "learn_undo_start(p_item text)",
    ]) {
      expect(has(signature), signature).toBe(true)
    }
  })

  it("sends the keys of the state that the app reads", () => {
    for (const key of ["server_now", "items", "regions", "id", "region", "started_at", "started_day", "done_at", "done_day", "key", "gate", "gate_passed_at", "gate_passed_day", "gate_set_aside_at", "gate_set_aside_day"]) {
      expect(learnSql, key).toContain("'" + key + "'")
    }
  })

  it("sends the keys of the time rows that the app reads", () => {
    for (const key of ["what", "via", "kind", "seconds"]) {
      expect(learnSql, key).toContain("'" + key + "'")
    }
  })
})
