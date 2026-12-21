import { describe, expect, it } from "vitest"
import { FloorsError, floorsChange, readFloorsLoad, type FloorsLoaded } from "./floorsApi"
import { FakeFloorsDb, fakePorts, newWorld, type FakeWorld } from "./floorsFakeDb"
import { FLOORS_FORMULA_VERSION, addDays, catchUpClose, pressMoveUp, pressSkip, type FloorsState } from "./floorsRules"
import {
  CATCH_UP_CHUNK_DAYS,
  MAX_STALE_ROUNDS,
  SCORE_READS_AT_ONCE,
  changeGoodFrom,
  changeSetting,
  openFloors,
  pressMoveUpFrom,
  pressSkipToday,
  startFloors,
  type FloorsPorts,
} from "./floorsSync"
import type { TimerRow } from "./timerMaths"

// The tests of src/lib/floorsSync.ts. The database is the stand-in of floorsFakeDb.ts (the real SQL was tried with a scratch PostgreSQL, Packet 13C),
// the day scores and the running session are the ones the test puts in the world, and the clock is the world's clock.
const DAY0 = "2026-03-01"

function noonOf(day: string): number {
  return Date.parse(day + "T12:00:00Z")
}

// A world whose clock is noon UTC of the given day.
function worldAt(day: string): FakeWorld {
  return newWorld(day, noonOf(day))
}

function goTo(w: FakeWorld, day: string): void {
  w.nowMs = noonOf(day)
  w.db.utcToday = day
}

// Floors started on DAY0 (floor 1: 60 minutes, 14 days, 1 skip).
async function begin(): Promise<{ w: FakeWorld; ports: FloorsPorts }> {
  const w = worldAt(DAY0)
  const ports = fakePorts(w)
  await startFloors(ports)
  return { w, ports }
}

function minutes(w: FakeWorld, day: string, value: number, sessions = 1): void {
  w.scores[day] = { minutes: value, sessions }
}

// A day that is a hit on floor 1 and on floor 2.
function hitDays(w: FakeWorld, from: string, n: number, value = 100): void {
  for (let i = 0; i < n; i += 1) minutes(w, addDays(from, i), value)
}

function stored(w: FakeWorld): FloorsLoaded {
  return readFloorsLoad(w.db.loadJson()) as FloorsLoaded
}

function runningOn(startedAt: string, tz = "UTC"): TimerRow {
  return { started_at: startedAt, tz, status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
}

// What a second device does just before the next send of the first one: it works out its own change from what is stored and sends it.
function otherDevice(w: FakeWorld, act: (state: FloorsState) => FloorsState): void {
  w.db.beforeApply = () => {
    const loaded = stored(w)
    const after = act(loaded.state)
    w.db.applyJson(loaded.version, floorsChange(loaded.state, after))
  }
}

function closingLikeTheTimer(w: FakeWorld, today: string): (state: FloorsState) => FloorsState {
  return (state) =>
    catchUpClose(state, today, (d) => ({ score: w.scores[d]?.minutes ?? 0, sessions: w.scores[d]?.sessions ?? 0, running: false, formulaVersion: FLOORS_FORMULA_VERSION })).state
}

describe("openFloors (Packet 13C)", () => {
  it("says not_started, and asks nothing else, when Floors was never started", async () => {
    const w = worldAt(DAY0)
    const opened = await openFloors(fakePorts(w))
    expect(opened).toEqual({ kind: "not_started", today: DAY0 })
    expect(w.scoreCalls).toEqual([])
    expect(w.openSessionCalls).toBe(0)
    expect(w.db.applies).toBe(0)
  })

  it("has nothing to close on the first day: no score, no timer, no write", async () => {
    const { w, ports } = await begin()
    const opened = await openFloors(ports)
    expect(opened.kind).toBe("ready")
    if (opened.kind !== "ready") return
    expect(opened.today).toBe(DAY0)
    expect(opened.closed).toEqual([])
    expect(opened.showAway).toBe(false)
    expect(opened.waitingOn).toBeNull()
    expect(w.scoreCalls).toEqual([])
    expect(w.openSessionCalls).toBe(0)
    expect(w.db.applies).toBe(0)
  })

  it("closes yesterday with the day number of the day, and stores it with the formula version (a hit gives no away sheet)", async () => {
    const { w, ports } = await begin()
    minutes(w, DAY0, 75.5)
    goTo(w, "2026-03-02")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed.map((r) => [r.date, r.status, r.score, r.sessions, r.formulaVersion])).toEqual([[DAY0, "hit", 75.5, 1, 2]])
    expect(opened.showAway).toBe(false)
    expect(opened.loaded.state).toEqual(stored(w).state)
    expect(opened.loaded.version).toBe(stored(w).version)
    expect(w.scoreCalls).toEqual([DAY0])
    expect(w.db.applies).toBe(1)
  })

  it("closes a gap of unopened days as misses with ONE reset, starts the next attempt today, and shows the away sheet (E6)", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 5)
    goTo(w, "2026-03-09")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed.map((r) => r.status)).toEqual(["hit", "hit", "hit", "hit", "hit", "miss", "miss", "miss"])
    expect(opened.showAway).toBe(true)
    const state = stored(w).state
    expect(state.events.filter((e) => e.type === "attempt_reset")).toHaveLength(1)
    expect(state.attempts).toHaveLength(4)
    expect(state.attempts[3]).toMatchObject({ startedOn: "2026-03-09", done: 0, endedOn: null })
    expect(state.lastClosed).toBe("2026-03-08")
  })

  it("run twice gives the same rows and the same event, and writes nothing the second time (E7)", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 5)
    goTo(w, "2026-03-09")
    await openFloors(ports)
    const first = stored(w)
    const applies = w.db.applies
    const again = await openFloors(ports)
    if (again.kind !== "ready") throw new Error("not ready")
    expect(again.closed).toEqual([])
    expect(again.showAway).toBe(false)
    expect(stored(w)).toEqual(first)
    expect(w.db.applies).toBe(applies)
  })

  it("closes a long gap in chunks, each chunk one write, reading few day numbers at a time", async () => {
    const { w, ports } = await begin()
    goTo(w, addDays(DAY0, 70))
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toHaveLength(70)
    expect(w.db.applies).toBe(3)
    expect(CATCH_UP_CHUNK_DAYS).toBe(31)
    expect(stored(w).state.results).toHaveLength(70)
    expect(w.scoreCalls).toHaveLength(70)
    expect(w.maxInFlight).toBe(SCORE_READS_AT_ONCE)
    expect(w.openSessionCalls).toBe(1)
  })

  it("keeps the chunks that were written when the connection drops, and the next open closes the rest", async () => {
    const { w, ports } = await begin()
    goTo(w, addDays(DAY0, 70))
    let sent = 0
    const flaky: FloorsPorts = {
      ...ports,
      apply: async (version, change) => {
        sent += 1
        if (sent === 2) throw new FloorsError("NO_CONNECTION", "lost")
        return ports.apply(version, change)
      },
    }
    await expect(openFloors(flaky)).rejects.toMatchObject({ kind: "NO_CONNECTION" })
    expect(stored(w).state.results).toHaveLength(CATCH_UP_CHUNK_DAYS)
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toHaveLength(70 - CATCH_UP_CHUNK_DAYS)
    expect(stored(w).state.results).toHaveLength(70)
    expect(stored(w).state.lastClosed).toBe(addDays(DAY0, 69))
  })

  it("asks the timer once, and only when there is a day to close", async () => {
    const { w, ports } = await begin()
    await openFloors(ports)
    expect(w.openSessionCalls).toBe(0)
    goTo(w, "2026-03-04")
    await openFloors(ports)
    expect(w.openSessionCalls).toBe(1)
  })

  it("does not close the day of a running session nor the days after it, and says which day it waits on (F2)", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 6)
    w.open = runningOn("2026-03-04T10:00:00+00:00")
    goTo(w, "2026-03-07")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed.map((r) => r.date)).toEqual(["2026-03-01", "2026-03-02", "2026-03-03"])
    expect(opened.waitingOn).toBe("2026-03-04")
    expect(w.scoreCalls.sort()).toEqual(["2026-03-01", "2026-03-02", "2026-03-03"])
    expect(stored(w).state.lastClosed).toBe("2026-03-03")
    // the session ends: the next open closes the rest
    w.open = null
    const later = await openFloors(ports)
    if (later.kind !== "ready") throw new Error("not ready")
    expect(later.closed.map((r) => r.date)).toEqual(["2026-03-04", "2026-03-05", "2026-03-06"])
    expect(later.waitingOn).toBeNull()
  })

  it("is held back by a session that began on the very first day too", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 3)
    w.open = runningOn("2026-03-01T08:00:00+00:00")
    goTo(w, "2026-03-04")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toEqual([])
    expect(opened.waitingOn).toBe(DAY0)
    expect(w.db.applies).toBe(0)
  })

  it("is NOT held back by a timer left running from before Floors began (its day is closed already)", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 3)
    w.open = runningOn("2026-02-20T08:00:00+00:00")
    goTo(w, "2026-03-04")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toHaveLength(3)
    expect(opened.waitingOn).toBeNull()
  })

  it("is not held back by a session of today (today is never judged), nor does it say it waits", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 2)
    w.open = runningOn("2026-03-03T09:00:00+00:00")
    goTo(w, "2026-03-03")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toHaveLength(2)
    expect(opened.waitingOn).toBeNull()
  })

  it("works out the day of a session with the zone the session began in, not through UTC (E10)", async () => {
    // 2026-03-05 19:00 UTC is 00:30 IST of 6 March
    const w = newWorld("2026-02-28", Date.parse("2026-02-28T20:00:00Z"), "Asia/Kolkata")
    const ports = fakePorts(w)
    const started = await startFloors(ports)
    if (started.kind !== "ready") throw new Error("not ready")
    expect(started.today).toBe("2026-03-01")
    hitDays(w, "2026-03-01", 6)
    w.nowMs = Date.parse("2026-03-07T06:30:00Z")
    w.db.utcToday = "2026-03-07"
    w.open = runningOn("2026-03-05T19:00:00+00:00", "Asia/Kolkata")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.today).toBe("2026-03-07")
    expect(opened.waitingOn).toBe("2026-03-06")
    expect(opened.closed.map((r) => r.date)).toEqual(["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"])
  })

  it("takes today from the device's zone, not from UTC", async () => {
    // 20:00 UTC on 5 March is 01:30 IST on 6 March
    const w = newWorld("2026-03-05", Date.parse("2026-03-05T20:00:00Z"), "Asia/Kolkata")
    const ports = fakePorts(w)
    const started = await startFloors(ports)
    if (started.kind !== "ready") throw new Error("not ready")
    expect(started.today).toBe("2026-03-06")
    expect(stored(w).state.attempts[0]?.startedOn).toBe("2026-03-06")
    minutes(w, "2026-03-06", 100)
    w.nowMs = Date.parse("2026-03-06T20:00:00Z")
    w.db.utcToday = "2026-03-06"
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.today).toBe("2026-03-07")
    expect(opened.closed.map((r) => [r.date, r.status])).toEqual([["2026-03-06", "hit"]])
  })

  it("reads again and finds the days already closed when another device was first (STALE), with nothing twice", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 3)
    goTo(w, "2026-03-04")
    otherDevice(w, closingLikeTheTimer(w, "2026-03-04"))
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed).toEqual([])
    expect(opened.loaded.state.results).toHaveLength(3)
    expect(stored(w).state.results).toHaveLength(3)
    expect(w.db.applies).toBe(2)
  })

  it("keeps the days it closed itself when the second round of the same open is needed", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 40)
    goTo(w, addDays(DAY0, 40))
    // the second chunk (9 days) meets a second device that was first with the same days
    let sent = 0
    const racing: FloorsPorts = {
      ...ports,
      apply: async (version, change) => {
        sent += 1
        if (sent === 2) otherDevice(w, closingLikeTheTimer(w, addDays(DAY0, 40)))
        return ports.apply(version, change)
      },
    }
    const opened = await openFloors(racing)
    if (opened.kind !== "ready") throw new Error("not ready")
    // the first chunk is this device's; the second was closed by the other device
    expect(opened.closed).toHaveLength(CATCH_UP_CHUNK_DAYS)
    expect(stored(w).state.results).toHaveLength(40)
  })

  it("gives up with STALE when the state keeps moving on", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 2)
    goTo(w, "2026-03-03")
    let sent = 0
    const always: FloorsPorts = {
      ...ports,
      apply: async () => {
        sent += 1
        return { ok: false, reason: "STALE", version: 99 }
      },
    }
    await expect(openFloors(always)).rejects.toMatchObject({ kind: "STALE" })
    expect(sent).toBe(MAX_STALE_ROUNDS + 1)
    expect(stored(w).state.results).toEqual([])
  })

  it("says NOT_STARTED when Floors is gone after a STALE answer", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 2)
    goTo(w, "2026-03-03")
    let loads = 0
    const vanishing: FloorsPorts = {
      ...ports,
      load: async () => {
        loads += 1
        return loads === 1 ? ports.load() : null
      },
      apply: async () => ({ ok: false, reason: "STALE", version: 9 }),
    }
    await expect(openFloors(vanishing)).rejects.toMatchObject({ kind: "NOT_STARTED" })
  })

  it("passes on the errors of the database and of the day score without writing", async () => {
    const { w, ports } = await begin()
    goTo(w, "2026-03-03")
    w.down = new FloorsError("NO_CONNECTION")
    await expect(openFloors(ports)).rejects.toMatchObject({ kind: "NO_CONNECTION" })
    w.down = null
    const broken: FloorsPorts = { ...ports, dayScore: async () => Promise.reject(new Error("score is down")) }
    await expect(openFloors(broken)).rejects.toThrow("score is down")
    expect(w.db.applies).toBe(0)
    expect(stored(w).state.results).toEqual([])
  })
})

describe("startFloors (Packet 13C, P4)", () => {
  it("starts floor 1, day 1 today, and gives the state read back", async () => {
    const w = worldAt("2026-03-10")
    const opened = await startFloors(fakePorts(w))
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.today).toBe("2026-03-10")
    expect(opened.loaded.state.attempts).toHaveLength(1)
    expect(opened.loaded.state.attempts[0]).toMatchObject({ floor: 1, startedOn: "2026-03-10", target: 60, days: 14, skips: 1, done: 0 })
    expect(opened.loaded.state.lastClosed).toBe("2026-03-09")
    expect(opened.loaded.looks).toHaveLength(7)
  })

  it("from a second device writes nothing and gives the state that is there", async () => {
    const w = worldAt("2026-03-10")
    const ports = fakePorts(w)
    await startFloors(ports)
    const before = stored(w)
    const again = await startFloors(ports)
    if (again.kind !== "ready") throw new Error("not ready")
    expect(stored(w)).toEqual(before)
    expect(again.loaded.version).toBe(before.version)
  })
})

describe("pressSkipToday (Packet 13C, F4)", () => {
  it("stores the skip for today, and the day closes as a skip next day, with its event (E4)", async () => {
    const { w, ports } = await begin()
    const acted = await pressSkipToday(ports)
    expect(acted.kind).toBe("done")
    if (acted.kind !== "done") return
    // what the screen is given is what was written
    expect(acted.opened.loaded).toEqual(stored(w))
    expect(stored(w).state.pendingSkip).toBe(DAY0)
    goTo(w, "2026-03-02")
    const opened = await openFloors(ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.closed.map((r) => [r.date, r.status])).toEqual([[DAY0, "skip"]])
    const state = stored(w).state
    expect(state.pendingSkip).toBeNull()
    expect(state.attempts[0]).toMatchObject({ done: 1, skipsUsed: 1 })
    expect(state.events.map((e) => e.type)).toEqual(["skip_used"])
  })

  it("closes as a hit when the target is reached anyway, and the skip comes back (P2, E16)", async () => {
    const { w, ports } = await begin()
    await pressSkipToday(ports)
    minutes(w, DAY0, 90)
    goTo(w, "2026-03-02")
    await openFloors(ports)
    const state = stored(w).state
    expect(state.results[0]?.status).toBe("hit")
    expect(state.attempts[0]).toMatchObject({ done: 1, skipsUsed: 0 })
    expect(state.events).toEqual([])
  })

  it("is refused a second time on the same day, with the reason, and writes nothing", async () => {
    const { w, ports } = await begin()
    await pressSkipToday(ports)
    const applies = w.db.applies
    const again = await pressSkipToday(ports)
    expect(again.kind).toBe("blocked")
    if (again.kind !== "blocked") return
    expect(again.reason).toBe("already")
    expect(w.db.applies).toBe(applies)
  })

  it("is refused on the last day of a floor (E3), when no skips are left, and the day after a skip (E4)", async () => {
    const { w, ports } = await begin()
    // the last day: 13 hits, today is day 14
    hitDays(w, DAY0, 13)
    goTo(w, addDays(DAY0, 13))
    const last = await pressSkipToday(ports)
    if (last.kind !== "blocked") throw new Error("not blocked")
    expect(last.reason).toBe("last_day")
    expect(last.opened.closed).toHaveLength(13)
    expect(stored(w).state.pendingSkip).toBeNull()

    // no skips left: the one skip of floor 1 was used on day 1 of a new life
    const second = await begin()
    await pressSkipToday(second.ports)
    goTo(second.w, "2026-03-02")
    minutes(second.w, "2026-03-02", 100)
    goTo(second.w, "2026-03-03")
    const none = await pressSkipToday(second.ports)
    if (none.kind !== "blocked") throw new Error("not blocked")
    expect(none.reason).toBe("no_skips")

    // the day after a skip, on a floor that has two skips
    const third = await begin()
    const tables = third.w.db.tables
    if (tables === null) throw new Error("no tables")
    tables.settings[0] = { ...tables.settings[0]!, skips: 2 }
    tables.attempts[0] = { ...tables.attempts[0]!, skips: 2 }
    await pressSkipToday(third.ports)
    goTo(third.w, "2026-03-02")
    const after = await pressSkipToday(third.ports)
    if (after.kind !== "blocked") throw new Error("not blocked")
    expect(after.reason).toBe("after_skip")
    goTo(third.w, "2026-03-03")
    const allowed = await pressSkipToday(third.ports)
    expect(allowed.kind).toBe("done")
  })

  it("is for the new day when the app stays open across midnight (E9)", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 1)
    await openFloors(ports)
    w.nowMs = Date.parse("2026-03-02T00:05:00Z")
    w.db.utcToday = "2026-03-02"
    const acted = await pressSkipToday(ports)
    expect(acted.kind).toBe("done")
    expect(stored(w).state.results.map((r) => r.date)).toEqual([DAY0])
    expect(stored(w).state.pendingSkip).toBe("2026-03-02")
  })

  it("says not_started when Floors was not started", async () => {
    const w = worldAt(DAY0)
    expect(await pressSkipToday(fakePorts(w))).toEqual({ kind: "not_started", today: DAY0 })
    expect(w.db.applies).toBe(0)
  })

  it("closes the days first and gives them to the away sheet, also when the press itself had to be sent again after STALE", async () => {
    const { w, ports } = await begin()
    hitDays(w, DAY0, 3)
    minutes(w, "2026-03-04", 0, 0)
    goTo(w, "2026-03-06")
    // after its own closing the other device presses SKIP TODAY first: the second try finds the skip already pressed
    let sent = 0
    const racing: FloorsPorts = {
      ...ports,
      apply: async (version, change) => {
        sent += 1
        if (sent === 2) otherDevice(w, (state) => pressSkip(state, "2026-03-06").state)
        return ports.apply(version, change)
      },
    }
    const acted = await pressSkipToday(racing)
    if (acted.kind !== "blocked") throw new Error("not blocked")
    expect(acted.reason).toBe("already")
    // the days that the first round closed are still the ones of the away sheet
    expect(acted.opened.closed.map((r) => r.status)).toEqual(["hit", "hit", "hit", "miss", "miss"])
    expect(acted.opened.showAway).toBe(true)
    expect(stored(w).state.pendingSkip).toBe("2026-03-06")
  })
})

describe("pressMoveUpFrom (Packet 13C, F6)", () => {
  // Floor 1 is cleared on day 14 (13 March); it is ready from 15 March.
  async function ready(): Promise<{ w: FakeWorld; ports: FloorsPorts }> {
    const life = await begin()
    hitDays(life.w, DAY0, 14)
    goTo(life.w, "2026-03-15")
    const opened = await openFloors(life.ports)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.loaded.state.ready).toBe(true)
    return life
  }

  it("moves up one floor: the new attempt begins today, with the event, and the numbers of floor 2 (E1)", async () => {
    const { w, ports } = await ready()
    const acted = await pressMoveUpFrom(ports, 1)
    expect(acted.kind).toBe("done")
    if (acted.kind !== "done") return
    expect(acted.opened.loaded).toEqual(stored(w))
    const state = stored(w).state
    expect(state.ready).toBe(false)
    expect(state.movedUpOn).toBe("2026-03-15")
    expect(state.attempts[1]).toMatchObject({ id: 2, floor: 2, startedOn: "2026-03-15", target: 90, days: 21, skips: 1 })
    expect(state.events.filter((e) => e.type === "floor_cleared")).toEqual([{ type: "floor_cleared", date: "2026-03-15", floor: 1, attemptId: 1, data: { lastDay: "2026-03-14" } }])
  })

  it("does nothing the second time, with the view of the first (a second press, E14)", async () => {
    const { w, ports } = await ready()
    await pressMoveUpFrom(ports, 1)
    const before = stored(w)
    const again = await pressMoveUpFrom(ports, 1)
    expect(again.kind).toBe("nothing")
    expect(stored(w)).toEqual(before)
  })

  it("moves up one floor only when a second device pressed first (E14)", async () => {
    const { w, ports } = await ready()
    otherDevice(w, (state) => pressMoveUp(state, "2026-03-15", 1))
    const acted = await pressMoveUpFrom(ports, 1)
    expect(acted.kind).toBe("nothing")
    const state = stored(w).state
    expect(state.attempts).toHaveLength(2)
    expect(state.events.filter((e) => e.type === "floor_cleared")).toHaveLength(1)
    expect(state.attempts[1]?.floor).toBe(2)
  })

  it("does nothing when Move Up is not ready, or when the screen showed another floor", async () => {
    const { w, ports } = await begin()
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("nothing")
    const other = await ready()
    expect((await pressMoveUpFrom(other.ports, 3)).kind).toBe("nothing")
    expect(stored(other.w).state.attempts).toHaveLength(1)
    expect(w.db.applies).toBe(0)
  })

  it("stores the days that waited as not judged, and day 1 of the next floor is the day Move Up is pressed (E2)", async () => {
    const { w, ports } = await ready()
    goTo(w, "2026-03-18")
    const acted = await pressMoveUpFrom(ports, 1)
    if (acted.kind !== "done") throw new Error("not done")
    expect(acted.opened.closed.map((r) => [r.date, r.status])).toEqual([
      ["2026-03-15", "not_judged"],
      ["2026-03-16", "not_judged"],
      ["2026-03-17", "not_judged"],
    ])
    expect(acted.opened.showAway).toBe(false)
    expect(stored(w).state.attempts[1]?.startedOn).toBe("2026-03-18")
  })

  it("says not_started when Floors was not started", async () => {
    const w = worldAt(DAY0)
    expect(await pressMoveUpFrom(fakePorts(w), 1)).toEqual({ kind: "not_started", today: DAY0 })
  })
})

describe("changeSetting (Packet 13C, F9)", () => {
  it("changes the floor and keeps what the running attempt started with", async () => {
    const { w, ports } = await begin()
    const opened = await changeSetting(ports, 1, 75, 10, 2)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.loaded.state.settings[0]).toEqual({ floor: 1, target: 75, days: 10, skips: 2 })
    expect(opened.loaded.state.attempts[0]).toMatchObject({ target: 60, days: 14, skips: 1 })
    expect(stored(w).version).toBe(opened.loaded.version)
    // a day is still judged against the 60 of the attempt
    minutes(w, DAY0, 61)
    goTo(w, "2026-03-02")
    await openFloors(ports)
    expect(stored(w).state.results[0]?.status).toBe("hit")
  })

  it("passes on a refused number without changing anything", async () => {
    const { w, ports } = await begin()
    const before = stored(w)
    await expect(changeSetting(ports, 1, 0, 14, 1)).rejects.toMatchObject({ kind: "BAD_SETTING" })
    await expect(changeSetting(ports, 9, 60, 14, 1)).rejects.toMatchObject({ kind: "BAD_FLOOR" })
    expect(stored(w)).toEqual(before)
  })
})

describe("changeGoodFrom (Day colour)", () => {
  it("saves the number, gives the state read again, and leaves the version, the settings and the attempts alone", async () => {
    const { w, ports } = await begin()
    const before = stored(w)
    const opened = await changeGoodFrom(ports, 1, 100)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.loaded.goodFrom).toEqual({ 1: 100 })
    expect(opened.loaded.version).toBe(before.version)
    expect(opened.loaded.state.settings).toEqual(before.state.settings)
    expect(opened.loaded.state.attempts).toEqual(before.state.attempts)
  })

  it("empties the number with null", async () => {
    const { ports } = await begin()
    await changeGoodFrom(ports, 2, 140)
    const opened = await changeGoodFrom(ports, 2, null)
    if (opened.kind !== "ready") throw new Error("not ready")
    expect(opened.loaded.goodFrom).toEqual({})
  })

  it("passes on a refused number or floor without changing anything", async () => {
    const { w, ports } = await begin()
    const before = stored(w)
    await expect(changeGoodFrom(ports, 1, 0)).rejects.toMatchObject({ kind: "BAD_SETTING" })
    await expect(changeGoodFrom(ports, 9, 90)).rejects.toMatchObject({ kind: "BAD_FLOOR" })
    expect(stored(w)).toEqual(before)
  })
})

describe("the world of these tests", () => {
  it("gives a fake database that is its own start", () => {
    expect(new FakeFloorsDb(DAY0).loadJson()).toEqual({ started: false })
  })
})
