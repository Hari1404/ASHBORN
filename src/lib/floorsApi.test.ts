import { describe, expect, it, vi } from "vitest"

// The real database client is never made: with a .env file it would call the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))

import {
  FloorsError,
  attemptJson,
  classifyFloorsError,
  floorsApply,
  floorsChange,
  floorsLoad,
  floorsSetGoodFrom,
  floorsSetSetting,
  floorsStart,
  readApplyReply,
  readFloorsLoad,
  readGoodFromReply,
  readSettingReply,
  type FloorsChange,
} from "./floorsApi"
import { FAKE_SEED, FakeFloorsDb } from "./floorsFakeDb"
import {
  FLOORS_FORMULA_VERSION,
  catchUpClose,
  createFloorsState,
  pressMoveUp,
  pressSkip,
  type DayInput,
  type FloorSetting,
  type FloorsState,
} from "./floorsRules"

// The tests of src/lib/floorsApi.ts. The database is the stand-in of floorsFakeDb.ts; the real SQL was tried with a scratch PostgreSQL (Packet 13C).
const SETTINGS: FloorSetting[] = FAKE_SEED.map((f) => ({ floor: f.floor, target: f.target, days: f.days, skips: f.skips }))
const DAY0 = "2026-03-01"

function input(score: number, sessions = 1): DayInput {
  return { score, sessions, running: false, formulaVersion: FLOORS_FORMULA_VERSION }
}

function plain(state: FloorsState): FloorsState {
  return { ...state, beforeLastClose: null }
}

// A database that has been started on DAY0 and a rules state that is the same.
function started(): { db: FakeFloorsDb; state: FloorsState } {
  const db = new FakeFloorsDb(DAY0)
  db.startJson(DAY0)
  return { db, state: createFloorsState(SETTINGS, DAY0) }
}

// Closes the days through (today - 1) with the given scores and sends the change to the database. Gives the new state.
function closeAndSend(db: FakeFloorsDb, state: FloorsState, today: string, scores: Record<string, number>): FloorsState {
  db.utcToday = today
  const { state: after } = catchUpClose(state, today, (d) => input(scores[d] ?? 0, scores[d] === undefined ? 0 : 1))
  const reply = readApplyReply(db.applyJson((readFloorsLoad(db.loadJson()) as { version: number }).version, floorsChange(state, after)))
  expect(reply.ok).toBe(true)
  return plain(after)
}

describe("readFloorsLoad (Packet 13C)", () => {
  it("gives null when Floors is not started", () => {
    expect(readFloorsLoad({ started: false })).toBeNull()
    expect(readFloorsLoad(new FakeFloorsDb(DAY0).loadJson())).toBeNull()
  })

  it("reads a fresh start: seven floors, attempt 1, nothing closed", () => {
    const { db, state } = started()
    const loaded = readFloorsLoad(db.loadJson())
    expect(loaded).not.toBeNull()
    expect(loaded?.version).toBe(1)
    expect(loaded?.state).toEqual(plain(state))
    expect(loaded?.looks).toHaveLength(7)
    expect(loaded?.looks[0]).toEqual({ floor: 1, name: "First step", colour: "#989898", glyph: "." })
    expect(loaded?.looks[6]).toEqual({ floor: 7, name: "The summit", colour: "#fdf6d8", glyph: "M" })
    expect(loaded?.state.beforeLastClose).toBeNull()
  })

  it("reads no good_from from a fresh start, and the number typed for a floor when there is one", () => {
    const { db } = started()
    expect(readFloorsLoad(db.loadJson())?.goodFrom).toEqual({})
    db.setGoodFromJson(1, 100)
    db.setGoodFromJson(4, 1440)
    expect(readFloorsLoad(db.loadJson())?.goodFrom).toEqual({ 1: 100, 4: 1440 })
    db.setGoodFromJson(1, null)
    expect(readFloorsLoad(db.loadJson())?.goodFrom).toEqual({ 4: 1440 })
  })

  it("reads an answer of a database that does not send good_from yet as none (the app works before the SQL is run)", () => {
    const { db } = started()
    const old = db.loadJson() as { settings: Array<Record<string, unknown>> }
    for (const item of old.settings) delete item.good_from
    expect(readFloorsLoad(old)?.goodFrom).toEqual({})
  })

  it("refuses a good_from that is not a whole number from 1 to 1440", () => {
    for (const bad of [0, 1441, 1.5, "90", true]) {
      const { db } = started()
      const answer = db.loadJson() as { settings: Array<Record<string, unknown>> }
      answer.settings[0]!.good_from = bad
      expect(() => readFloorsLoad(answer)).toThrow(FloorsError)
    }
  })

  it("reads what the rules made, after days were closed through the database (hit, skip, miss)", () => {
    const { db, state } = started()
    let s = state
    s = closeAndSend(db, s, "2026-03-04", { "2026-03-01": 60, "2026-03-02": 90.5, "2026-03-03": 0 })
    const loaded = readFloorsLoad(db.loadJson())
    expect(loaded?.state).toEqual(s)
    expect(loaded?.state.results.map((r) => r.status)).toEqual(["hit", "hit", "miss"])
    expect(loaded?.state.results[1]?.score).toBe(90.5)
    expect(loaded?.state.attempts).toHaveLength(2)
    expect(loaded?.state.events.map((e) => e.type)).toEqual(["attempt_reset"])
  })

  // Each line changes ONE thing in a good answer. All of them must be refused, none may be guessed.
  const corruptions: Array<[string, (a: Record<string, any>) => void]> = [
    ["started is text", (a) => (a.started = "yes")],
    ["version 0", (a) => (a.version = 0)],
    ["version 1.5", (a) => (a.version = 1.5)],
    ["last_closed is not a date", (a) => (a.last_closed = "yesterday")],
    ["last_closed is not a real date", (a) => (a.last_closed = "2026-02-31")],
    ["ready is text", (a) => (a.ready = "no")],
    ["ready and summit", (a) => ((a.ready = true), (a.summit = true))],
    ["pending_skip is not the day after last_closed", (a) => (a.pending_skip = "2026-03-09")],
    ["moved_up_on is in the future", (a) => (a.moved_up_on = "2026-04-09")],
    ["no settings", (a) => (a.settings = [])],
    ["floor 2 comes first", (a) => a.settings.reverse()],
    ["a floor with no name", (a) => (a.settings[0].name = "")],
    ["a floor name of 41 characters", (a) => (a.settings[0].name = "x".repeat(41))],
    ["a colour that is not #rrggbb", (a) => (a.settings[0].colour = "red")],
    ["a glyph of two characters", (a) => (a.settings[0].glyph = "..")],
    ["skips as many as days", (a) => (a.settings[0].skips = a.settings[0].days)],
    ["a target of 0", (a) => (a.settings[0].target = 0)],
    ["a target of 1441", (a) => (a.settings[0].target = 1441)],
    ["no attempts", (a) => (a.attempts = [])],
    ["attempt ids 2, 3", (a) => a.attempts.forEach((x: Record<string, number>) => (x.id += 1))],
    ["an attempt on floor 8", (a) => (a.attempts[0].floor = 8)],
    ["done above days", (a) => (a.attempts[0].done = 99)],
    ["an end day with no reason", (a) => (a.attempts[0].end_reason = null)],
    ["a reason with no end day", (a) => (a.attempts[a.attempts.length - 1].end_reason = "miss")],
    ["a reason that is not miss or cleared", (a) => ((a.attempts[0].ended_on = "2026-03-05"), (a.attempts[0].end_reason = "quit"))],
    ["the last attempt ended without ready", (a) => ((a.attempts[a.attempts.length - 1].ended_on = "2026-03-05"), (a.attempts[a.attempts.length - 1].end_reason = "cleared"))],
    ["ready while the last attempt is running", (a) => (a.ready = true)],
    ["summit below the top floor", (a) => (a.summit = true)],
    ["a result status that is not one of four", (a) => (a.results[0].status = "won")],
    ["a negative score", (a) => (a.results[0].score = -1)],
    ["a score that is text", (a) => (a.results[0].score = "60")],
    ["a result that points to attempt 9", (a) => (a.results[0].attempt_id = 9)],
    ["a result with the wrong floor", (a) => (a.results[0].floor = 2)],
    ["a day missing between two results", (a) => a.results.splice(1, 1)],
    ["last_closed is not the last result", (a) => (a.last_closed = "2026-03-09")],
    ["a done that the days do not show", (a) => (a.attempts[0].done = 1)],
    ["an event type that is not one of four", (a) => (a.events[0].type = "party")],
    ["an event with the wrong floor", (a) => (a.events[0].floor = 3)],
    ["an event with text as data", (a) => (a.events[0].data = "x")],
    ["results is not a list", (a) => (a.results = {})],
  ]
  it.each(corruptions)("refuses: %s", (_name, corrupt) => {
    const { db, state } = started()
    closeAndSend(db, state, "2026-03-05", { "2026-03-01": 60, "2026-03-02": 60, "2026-03-03": 0, "2026-03-04": 0 })
    const answer = db.loadJson() as Record<string, any>
    expect(() => readFloorsLoad(answer)).not.toThrow()
    corrupt(answer)
    expect(() => readFloorsLoad(answer)).toThrow(FloorsError)
    try {
      readFloorsLoad(answer)
    } catch (caught) {
      expect((caught as FloorsError).kind).toBe("BAD_REPLY")
    }
  })

  // A life that hits every day, closed and moved up floor by floor. Gives the database after floor `through` was cleared and before any Move Up from it
  // (so 1: Move Up is ready; 7: the summit, which has no Move Up).
  function climb(through: number): { db: FakeFloorsDb; state: FloorsState } {
    const { db, state } = started()
    let s = state
    let today = DAY0
    const dayAfter = (day: string, n: number): string => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10)
    for (let floor = 1; floor <= through; floor += 1) {
      const length = SETTINGS[floor - 1]?.days ?? 0
      const scores: Record<string, number> = {}
      for (let i = 0; i < length; i += 1) scores[dayAfter(today, i)] = 100000
      today = dayAfter(today, length)
      s = closeAndSend(db, s, today, scores)
      if (floor < through) {
        // Move Up is pressed on the day after the last day: the next floor begins today
        const moved = pressMoveUp(s, today, floor)
        const version = (readFloorsLoad(db.loadJson()) as { version: number }).version
        expect(readApplyReply(db.applyJson(version, floorsChange(s, moved))).ok).toBe(true)
        s = plain(moved)
      }
    }
    return { db, state: s }
  }

  it("reads a floor that is cleared and waiting for Move Up, and the summit", () => {
    const first = readFloorsLoad(climb(1).db.loadJson())
    expect(first?.state.ready).toBe(true)
    expect(first?.state.summit).toBe(false)
    expect(first?.state.attempts[0]?.endReason).toBe("cleared")
    const top = readFloorsLoad(climb(7).db.loadJson())
    expect(top?.state.summit).toBe(true)
    expect(top?.state.ready).toBe(false)
    expect(top?.state.attempts).toHaveLength(7)
    expect(top?.state.events.filter((e) => e.type === "floor_cleared")).toHaveLength(7)
    expect(top?.state.results).toHaveLength(14 + 21 + 28 + 35 + 42 + 49 + 56)
  })

  it("refuses the summit on a floor below the top, and Move Up ready on the top floor", () => {
    const low = climb(1).db.loadJson() as Record<string, any>
    expect(() => readFloorsLoad(low)).not.toThrow()
    low.ready = false
    low.summit = true
    expect(() => readFloorsLoad(low)).toThrow("summit below the top floor")
    const top = climb(7).db.loadJson() as Record<string, any>
    expect(() => readFloorsLoad(top)).not.toThrow()
    top.summit = false
    top.ready = true
    expect(() => readFloorsLoad(top)).toThrow("ready on the top floor")
  })

  it("refuses an answer that is not an object", () => {
    for (const value of [null, undefined, 5, "x", [], [{ started: false }]]) expect(() => readFloorsLoad(value)).toThrow(FloorsError)
  })
})

describe("readApplyReply and readSettingReply (Packet 13C)", () => {
  it("reads written and stale", () => {
    expect(readApplyReply({ ok: true, version: 3, closed: 2 })).toEqual({ ok: true, version: 3, closed: 2 })
    expect(readApplyReply({ ok: false, reason: "STALE", version: 7 })).toEqual({ ok: false, reason: "STALE", version: 7 })
  })
  it("refuses anything else", () => {
    for (const value of [
      null,
      {},
      { ok: true, version: 0, closed: 0 },
      { ok: true, version: 2 },
      { ok: true, version: 2, closed: -1 },
      { ok: "yes", version: 2, closed: 0 },
      { ok: false, version: 2 },
      { ok: false, reason: "OLD", version: 2 },
    ]) {
      expect(() => readApplyReply(value)).toThrow(FloorsError)
    }
  })
  it("reads the answer of a setting change", () => {
    expect(readSettingReply({ ok: true, version: 4 })).toBe(4)
    for (const value of [null, { ok: false, version: 4 }, { ok: true }, { ok: true, version: 0 }]) expect(() => readSettingReply(value)).toThrow(FloorsError)
  })
})

describe("readGoodFromReply and floorsSetGoodFrom (Day colour)", () => {
  it("takes ok and refuses anything else", () => {
    expect(() => readGoodFromReply({ ok: true })).not.toThrow()
    for (const value of [null, {}, { ok: false }, "ok", [true]]) expect(() => readGoodFromReply(value)).toThrow(FloorsError)
  })

  it("refuses a floor or a number that the database would refuse, before anything is sent", async () => {
    for (const [floor, minutes] of [[0, 90], [1.5, 90], [1, 0], [1, 1441], [1, 90.5]] as const) {
      await expect(floorsSetGoodFrom(floor, minutes)).rejects.toMatchObject({ kind: "BAD_SETTING" })
    }
  })

  it("says NOT_READY when no connection is set up, for a number and for an empty one", async () => {
    await expect(floorsSetGoodFrom(1, 90)).rejects.toMatchObject({ kind: "NOT_READY" })
    await expect(floorsSetGoodFrom(1, null)).rejects.toMatchObject({ kind: "NOT_READY" })
  })

  it("is answered by the fake database as the SQL does: no version change, NOT_STARTED, BAD_FLOOR", () => {
    const db = new FakeFloorsDb(DAY0)
    expect(() => db.setGoodFromJson(1, 90)).toThrow(expect.objectContaining({ kind: "NOT_STARTED" }))
    db.startJson(DAY0)
    const version = (readFloorsLoad(db.loadJson()) as { version: number }).version
    expect(db.setGoodFromJson(2, 130)).toEqual({ ok: true })
    expect(readFloorsLoad(db.loadJson())?.version).toBe(version)
    expect(() => db.setGoodFromJson(9, 90)).toThrow(expect.objectContaining({ kind: "BAD_FLOOR" }))
    expect(() => db.setGoodFromJson(1, 0)).toThrow(expect.objectContaining({ kind: "BAD_SETTING" }))
  })
})

describe("floorsChange (Packet 13C)", () => {
  it("is only the state when only a skip was pressed", () => {
    const { state } = started()
    const after = pressSkip(state, DAY0).state
    expect(floorsChange(state, after)).toEqual({
      attempts: [],
      results: [],
      events: [],
      state: { last_closed: "2026-02-28", pending_skip: DAY0, ready: false, summit: false, moved_up_on: null },
    })
  })

  it("holds the attempt that moved on, the days and the events of a catch-up, with the names of the database", () => {
    const { state } = started()
    const { state: after } = catchUpClose(state, "2026-03-04", (d) => (d === "2026-03-03" ? input(0, 0) : input(75)))
    const change = floorsChange(state, after)
    expect(change.results.map((r) => [r.date, r.status, r.attempt_id])).toEqual([
      ["2026-03-01", "hit", 1],
      ["2026-03-02", "hit", 1],
      ["2026-03-03", "miss", 1],
    ])
    expect(Object.keys(change.results[0] as object).sort()).toEqual(["attempt_id", "date", "floor", "formula_version", "score", "sessions", "status"])
    // attempt 1 changed (done 2, ended by the miss) and attempt 2 is new: both are in the change, in order
    expect(change.attempts.map((a) => [a.id, a.done, a.ended_on, a.end_reason])).toEqual([
      [1, 2, "2026-03-03", "miss"],
      [2, 0, null, null],
    ])
    expect(change.events).toEqual([{ type: "attempt_reset", date: "2026-03-03", floor: 1, attempt_id: 1, data: null }])
    expect(change.state).toEqual({ last_closed: "2026-03-03", pending_skip: null, ready: false, summit: false, moved_up_on: null })
  })

  it("holds the new attempt and the floor_cleared event of a Move Up, and the days that waited as not_judged", () => {
    const { db, state } = started()
    // floor 1 is 14 days at 60 minutes: 14 hits, ready on the next day
    const scores: Record<string, number> = {}
    for (let i = 0; i < 14; i += 1) scores[new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10)] = 60
    let s = closeAndSend(db, state, "2026-03-15", scores)
    expect(s.ready).toBe(true)
    s = closeAndSend(db, s, "2026-03-17", {})
    expect(s.results.slice(-2).map((r) => r.status)).toEqual(["not_judged", "not_judged"])
    db.utcToday = "2026-03-17"
    const moved = pressMoveUp(s, "2026-03-17", 1)
    const change = floorsChange(s, moved)
    expect(change.attempts).toEqual([attemptJson(moved.attempts[1] as FloorsState["attempts"][number])])
    expect(change.attempts[0]).toMatchObject({ id: 2, floor: 2, started_on: "2026-03-17", target: 90, days: 21, skips: 1 })
    expect(change.events).toEqual([{ type: "floor_cleared", date: "2026-03-17", floor: 1, attempt_id: 1, data: { lastDay: "2026-03-14" } }])
    expect(change.state).toMatchObject({ ready: false, moved_up_on: "2026-03-17", pending_skip: null })
    expect(readApplyReply(db.applyJson(readFloorsLoad(db.loadJson())?.version ?? 0, change)).ok).toBe(true)
  })

  it("is empty when nothing changed", () => {
    const { state } = started()
    expect(floorsChange(state, state)).toEqual({
      attempts: [],
      results: [],
      events: [],
      state: { last_closed: "2026-02-28", pending_skip: null, ready: false, summit: false, moved_up_on: null },
    })
  })

  it("refuses, before anything is sent, a state that does not go on from the first one", () => {
    const { db, state } = started()
    const s = closeAndSend(db, state, "2026-03-04", { "2026-03-01": 60, "2026-03-02": 60, "2026-03-03": 0 })
    const refused = (after: FloorsState): void => {
      try {
        floorsChange(s, after)
        throw new Error("was not refused")
      } catch (caught) {
        expect(caught).toBeInstanceOf(FloorsError)
        expect((caught as FloorsError).kind).toBe("BAD_CHANGE")
      }
    }
    refused({ ...s, results: s.results.slice(0, 2) })
    refused({ ...s, results: s.results.map((r, i) => (i === 0 ? { ...r, status: "miss" as const } : r)) })
    refused({ ...s, events: [] })
    refused({ ...s, events: s.events.map((e) => ({ ...e, date: "2026-03-09" })) })
    refused({ ...s, attempts: s.attempts.slice(0, 1) })
    refused({ ...s, attempts: s.attempts.map((a) => (a.id === 1 ? { ...a, done: 5 } : a)) }) // attempt 1 is ended
    refused({ ...s, attempts: s.attempts.map((a) => (a.id === 2 ? { ...a, done: -1 } : a)).map((a) => (a.id === 2 ? { ...a, done: 0, skipsUsed: 0, target: 61 } : a)) })
    refused({ ...s, attempts: [...s.attempts, { ...(s.attempts[1] as FloorsState["attempts"][number]), id: 9 }] })
    refused({ ...s, settings: s.settings.map((f) => (f.floor === 1 ? { ...f, target: 1 } : f)) })
  })
})

describe("floorsChange with the database, over many lives (Packet 13C)", () => {
  // A small random number generator that always gives the same numbers for the same seed.
  function random(seed: number): () => number {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  function nextDay(day: string, n: number): string {
    return new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10)
  }

  it("every change the rules make is accepted, and what is read back is what the rules made", () => {
    let steps = 0
    let floorsCleared = 0
    let skipsPressed = 0
    let gaps = 0
    let highest = 1
    const seen = new Set<string>()
    for (let seed = 1; seed <= 14; seed += 1) {
      const rnd = random(seed)
      const db = new FakeFloorsDb(DAY0)
      db.startJson(DAY0)
      let version = readFloorsLoad(db.loadJson())?.version ?? 0
      let sent = 0
      let state = createFloorsState(SETTINGS, DAY0)
      let today = DAY0
      // some lives are very careful (almost every day reaches the target), some are not
      const care = 0.85 + rnd() * 0.15
      for (let step = 0; step < 200; step += 1) {
        // the person opens the app: usually the next day, sometimes after a gap of days with no opening
        const gap = rnd() < 0.05
        if (gap) gaps += 1
        today = nextDay(today, gap ? 2 + Math.floor(rnd() * 5) : 1)
        db.utcToday = today
        const target = (state.attempts[state.attempts.length - 1] as FloorsState["attempts"][number]).target
        const getDay = (): DayInput => {
          if (rnd() < care) return input(Math.round(target * (1 + rnd() * 0.5) * 2) / 2)
          // a day that missed: no session at all, or a session that fell short
          if (rnd() < 0.5) return input(0, 0)
          return input(Math.round(target * 0.5 * rnd() * 2) / 2)
        }
        // Every change is sent with the version of the last answer. What the database holds is read back and compared with what the rules made after every
        // tenth change (the state only grows, so a wrong row stays wrong), and again at the end of the life: reading the whole state every time made this test slow.
        const send = (before: FloorsState, after: FloorsState): void => {
          const reply = readApplyReply(db.applyJson(version, floorsChange(before, after)))
          expect(reply.ok).toBe(true)
          version = reply.version
          steps += 1
          sent += 1
          if (sent % 10 === 0) expect(readFloorsLoad(db.loadJson())?.state).toEqual(plain(after))
        }
        const opened = catchUpClose(state, today, getDay).state
        send(state, opened)
        state = plain(opened)
        opened.results.forEach((r) => seen.add(r.status))
        if (rnd() < 0.3) {
          const skipped = pressSkip(state, today)
          if (skipped.blocked === null) {
            send(state, skipped.state)
            state = skipped.state
            skipsPressed += 1
          }
        }
        if (state.ready) {
          const floor = (state.attempts[state.attempts.length - 1] as FloorsState["attempts"][number]).floor
          const moved = pressMoveUp(state, today, floor)
          send(state, moved)
          state = moved
          floorsCleared += 1
          highest = Math.max(highest, floor + 1)
        }
        state.events.forEach((e) => seen.add(e.type))
      }
      expect(readFloorsLoad(db.loadJson())?.state).toEqual(plain(state))
    }
    // The run must really have been a run of everything: many changes, floors that were cleared, skips, gaps, and every kind of day and event.
    expect(steps).toBeGreaterThan(3000)
    expect(floorsCleared).toBeGreaterThan(20)
    expect(highest).toBeGreaterThanOrEqual(5)
    expect(skipsPressed).toBeGreaterThan(100)
    expect(gaps).toBeGreaterThan(50)
    for (const name of ["hit", "skip", "miss", "not_judged", "floor_cleared", "attempt_reset", "skip_used"]) expect(seen.has(name)).toBe(true)
    // About 3 seconds alone, several times that when every test file runs at once: the time is its own, not the default of 5 seconds.
  }, 60000)
})

describe("classifyFloorsError (Packet 13C)", () => {
  it("knows the names that the functions raise, also with a reason after them", () => {
    expect(classifyFloorsError({ message: "NOT_SIGNED_IN" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyFloorsError({ message: "NOT_STARTED" }, true)).toBe("NOT_STARTED")
    expect(classifyFloorsError({ message: "BAD_DAY" }, true)).toBe("BAD_DAY")
    expect(classifyFloorsError({ message: "BAD_SETTING" }, true)).toBe("BAD_SETTING")
    expect(classifyFloorsError({ message: "BAD_FLOOR" }, true)).toBe("BAD_FLOOR")
    expect(classifyFloorsError({ message: "BAD_CHANGE: day 2026-03-02 does not follow 2026-02-28" }, true)).toBe("BAD_CHANGE")
  })
  it("knows a lost sign-in and a lost connection", () => {
    expect(classifyFloorsError({ code: "PGRST301", message: "x" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyFloorsError({ message: "JWT expired" }, true)).toBe("NOT_SIGNED_IN")
    expect(classifyFloorsError({ message: "TypeError: Failed to fetch" }, true)).toBe("NO_CONNECTION")
    expect(classifyFloorsError({ message: "boom" }, false)).toBe("NO_CONNECTION")
    expect(classifyFloorsError({ message: "boom" }, true)).toBe("UNKNOWN")
    expect(classifyFloorsError(null, true)).toBe("UNKNOWN")
  })
})

describe("the calls (Packet 13C)", () => {
  it("say NOT_READY when no connection is set up (as in the tests, where there is no .env)", async () => {
    const asKind = async (call: () => Promise<unknown>): Promise<string> => {
      try {
        await call()
        return "no error"
      } catch (caught) {
        return caught instanceof FloorsError ? caught.kind : "other"
      }
    }
    const change: FloorsChange = { attempts: [], results: [], events: [], state: { last_closed: DAY0, pending_skip: null, ready: false, summit: false, moved_up_on: null } }
    expect(await asKind(() => floorsLoad())).toBe("NOT_READY")
    expect(await asKind(() => floorsStart(DAY0))).toBe("NOT_READY")
    expect(await asKind(() => floorsSetSetting(1, 60, 14, 1))).toBe("NOT_READY")
    expect(await asKind(() => floorsApply(1, change))).toBe("NOT_READY")
  })
  it("refuse a start day that is not a day before anything is sent", async () => {
    await expect(floorsStart("tomorrow")).rejects.toMatchObject({ kind: "BAD_DAY" })
  })
})
