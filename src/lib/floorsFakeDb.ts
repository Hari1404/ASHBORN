import {
  FloorsError,
  readApplyReply,
  readFloorsLoad,
  type AttemptJson,
  type EventJson,
  type FloorsChange,
  type ResultJson,
} from "./floorsApi"
import { addDays } from "./floorsRules"
import type { FloorsPorts } from "./floorsSync"
import type { DayScore } from "./timerApi"
import type { TimerRow } from "./timerMaths"

// A stand-in for the Floors functions of supabase/floors_schema.sql, for the tests of floorsApi, floorsSync and useFloors. It is NOT part of the app: nothing
// outside the tests imports it. It speaks the same JSON as the database and refuses what the database refuses (a stale version, a day that does not follow the
// last closed day, a day that is not over, a new attempt that is not the next one, an attempt that is ended or goes backwards, an event twice, a state whose
// last_closed is not the last closed day). The real database was tried by the planner with a scratch PostgreSQL (see Packet 13C); this file only has to be
// close enough for the app's own logic to be tested without a network.

// The seed of floors_default_settings (DECISIONS_FLOORS.md section 2, P5). Written again on purpose: a change of the seed does not change the tests.
export const FAKE_SEED = [
  { floor: 1, name: "First step", target: 60, days: 14, skips: 1, colour: "#989898", glyph: "." },
  { floor: 2, name: "Finding rhythm", target: 90, days: 21, skips: 1, colour: "#ae9a8d", glyph: "~" },
  { floor: 3, name: "Building heat", target: 120, days: 28, skips: 2, colour: "#c97152", glyph: "*" },
  { floor: 4, name: "In the zone", target: 180, days: 35, skips: 2, colour: "#f0772d", glyph: "o" },
  { floor: 5, name: "Locked in", target: 240, days: 42, skips: 3, colour: "#f9a129", glyph: "#" },
  { floor: 6, name: "Near the top", target: 270, days: 49, skips: 3, colour: "#f2cd6f", glyph: "8" },
  { floor: 7, name: "The summit", target: 300, days: 56, skips: 3, colour: "#fdf6d8", glyph: "M" },
]

type Setting = (typeof FAKE_SEED)[number] & { good_from: number | null }
type Tables = {
  version: number
  lastClosed: string
  pendingSkip: string | null
  ready: boolean
  summit: boolean
  movedUpOn: string | null
  settings: Setting[]
  attempts: AttemptJson[]
  results: ResultJson[]
  events: EventJson[]
}

export class FakeFloorsDb {
  tables: Tables | null = null
  // the UTC day of the database clock (the database refuses a day that is not over and a start too far from it)
  utcToday: string
  loads = 0
  applies = 0
  // runs once, just before the next apply is looked at: a second device that was first
  beforeApply: (() => void) | null = null

  constructor(utcToday: string) {
    this.utcToday = utcToday
  }

  loadJson(): unknown {
    this.loads += 1
    const t = this.tables
    if (t === null) return { started: false }
    return structuredClone({
      started: true,
      version: t.version,
      last_closed: t.lastClosed,
      pending_skip: t.pendingSkip,
      ready: t.ready,
      summit: t.summit,
      moved_up_on: t.movedUpOn,
      settings: t.settings,
      attempts: t.attempts,
      results: t.results,
      events: t.events,
    })
  }

  startJson(firstDay: string): unknown {
    if (firstDay < addDays(this.utcToday, -1) || firstDay > addDays(this.utcToday, 1)) throw new FloorsError("BAD_DAY", firstDay)
    if (this.tables === null) {
      const first = FAKE_SEED[0] as Setting
      this.tables = {
        version: 1,
        lastClosed: addDays(firstDay, -1),
        pendingSkip: null,
        ready: false,
        summit: false,
        movedUpOn: null,
        settings: FAKE_SEED.map((f) => ({ ...f, good_from: null })),
        attempts: [{ id: 1, floor: 1, started_on: firstDay, target: first.target, days: first.days, skips: first.skips, done: 0, skips_used: 0, ended_on: null, end_reason: null }],
        results: [],
        events: [],
      }
    }
    return this.loadJson()
  }

  setSettingJson(floor: number, target: number, days: number, skips: number): unknown {
    if (this.tables === null) throw new FloorsError("NOT_STARTED")
    if (target < 1 || target > 1440 || days < 1 || days > 365 || skips < 0 || skips >= days) throw new FloorsError("BAD_SETTING")
    const setting = this.tables.settings.find((s) => s.floor === floor)
    if (setting === undefined) throw new FloorsError("BAD_FLOOR")
    setting.target = target
    setting.days = days
    setting.skips = skips
    this.tables.version += 1
    return { ok: true, version: this.tables.version }
  }

  // floors_set_good_from: the minutes for GOOD of one floor (null empties them). It changes no attempt and not the version.
  setGoodFromJson(floor: number, goodFrom: number | null): unknown {
    if (!Number.isInteger(floor) || (goodFrom !== null && (!Number.isInteger(goodFrom) || goodFrom < 1 || goodFrom > 1440))) throw new FloorsError("BAD_SETTING")
    if (this.tables === null) throw new FloorsError("NOT_STARTED")
    const setting = this.tables.settings.find((s) => s.floor === floor)
    if (setting === undefined) throw new FloorsError("BAD_FLOOR")
    setting.good_from = goodFrom
    return { ok: true }
  }

  applyJson(version: number, change: FloorsChange): unknown {
    this.applies += 1
    const hook = this.beforeApply
    this.beforeApply = null
    if (hook !== null) hook()
    if (this.tables === null) throw new FloorsError("NOT_STARTED")
    if (version !== this.tables.version) return { ok: false, reason: "STALE", version: this.tables.version }
    const t = structuredClone(this.tables)
    const refuse = (why: string): never => {
      throw new FloorsError("BAD_CHANGE", why)
    }
    let maxId = t.attempts.length
    for (const a of [...change.attempts].sort((x, y) => x.id - y.id)) {
      const cur = t.attempts.find((x) => x.id === a.id)
      if (cur !== undefined) {
        if (cur.ended_on !== null) refuse("attempt " + cur.id + " is ended")
        if (cur.floor !== a.floor || cur.started_on !== a.started_on || cur.target !== a.target || cur.days !== a.days || cur.skips !== a.skips) refuse("attempt " + cur.id + " changed what it started with")
        if (a.done < cur.done || a.skips_used < cur.skips_used) refuse("attempt " + cur.id + " went backwards")
        Object.assign(cur, a)
      } else {
        if (a.id !== maxId + 1) refuse("attempt " + a.id + " is not the next one")
        t.attempts.push({ ...a })
        maxId += 1
      }
      if (a.done > a.days || a.skips_used > a.skips || a.skips_used > a.done || (a.ended_on === null) !== (a.end_reason === null)) refuse("attempt " + a.id + " breaks a check")
    }
    let prev = t.lastClosed
    let closed = 0
    for (const r of [...change.results].sort((x, y) => x.date.localeCompare(y.date))) {
      if (r.date !== addDays(prev, 1)) refuse("day " + r.date + " does not follow " + prev)
      if (r.date > this.utcToday) refuse("day " + r.date + " is not over")
      const attempt = t.attempts.find((x) => x.id === r.attempt_id)
      if (attempt === undefined || attempt.floor !== r.floor) refuse("day " + r.date + " names a floor that its attempt does not have")
      t.results.push({ ...r })
      prev = r.date
      closed += 1
    }
    for (const e of change.events) {
      if (e.date > addDays(this.utcToday, 1)) refuse("event day " + e.date + " has not begun")
      if (e.type !== "day_corrected" && t.events.some((x) => x.type === e.type && x.date === e.date && x.attempt_id === e.attempt_id)) refuse("the same event twice")
      t.events.push({ ...e })
    }
    const s = change.state
    if (s.last_closed !== prev) refuse("last_closed " + s.last_closed + " is not the last closed day " + prev)
    if (t.movedUpOn !== null && (s.moved_up_on === null || s.moved_up_on < t.movedUpOn)) refuse("moved_up_on went backwards")
    if (s.ready && s.summit) refuse("ready and summit")
    if (s.pending_skip !== null && s.pending_skip !== addDays(s.last_closed, 1)) refuse("pending_skip is not the day after last_closed")
    t.lastClosed = s.last_closed
    t.pendingSkip = s.pending_skip
    t.ready = s.ready
    t.summit = s.summit
    t.movedUpOn = s.moved_up_on
    t.version += 1
    this.tables = t
    return { ok: true, version: t.version, closed }
  }
}

export type FakeWorld = {
  db: FakeFloorsDb
  // the day scores, by local day: credited minutes and the number of sessions (a day that is not in the list has no session)
  scores: Record<string, { minutes: number; sessions: number }>
  // the session that is not ended yet
  open: TimerRow | null
  nowMs: number
  zone: string
  // calls
  scoreCalls: string[]
  openSessionCalls: number
  inFlight: number
  maxInFlight: number
  // a name for the next call of the database to throw (NO_CONNECTION, for example)
  down: FloorsError | null
}

export function newWorld(utcToday: string, nowMs: number, zone = "UTC"): FakeWorld {
  return { db: new FakeFloorsDb(utcToday), scores: {}, open: null, nowMs, zone, scoreCalls: [], openSessionCalls: 0, inFlight: 0, maxInFlight: 0, down: null }
}

function dayScoreOf(day: string, minutes: number, sessions: number): DayScore {
  return {
    day,
    creditedMinutes: minutes,
    word: sessions === 0 ? "NO SESSION" : "USUAL",
    usualMinutes: 0,
    usualIsStandIn: true,
    sessions,
    shortSessions: 0,
    longestStretchMinutes: minutes,
    countedMinutes: minutes,
    countedOverElapsed: sessions === 0 ? null : 1,
    unconfirmedMinutes: 0,
    overCapMinutes: 0,
  }
}

// The ports of floorsSync.ts on top of a world. The answers of the database go through the real readers, as they do in the app.
export function fakePorts(world: FakeWorld): FloorsPorts {
  const guard = (): void => {
    if (world.down !== null) throw world.down
  }
  return {
    load: async () => {
      guard()
      return readFloorsLoad(world.db.loadJson())
    },
    start: async (day) => {
      guard()
      const loaded = readFloorsLoad(world.db.startJson(day))
      if (loaded === null) throw new FloorsError("BAD_REPLY", "not started")
      return loaded
    },
    setSetting: async (floor, target, days, skips) => {
      guard()
      return (world.db.setSettingJson(floor, target, days, skips) as { version: number }).version
    },
    setGoodFrom: async (floor, goodFrom) => {
      guard()
      world.db.setGoodFromJson(floor, goodFrom)
    },
    apply: async (version, change) => {
      guard()
      return readApplyReply(world.db.applyJson(version, JSON.parse(JSON.stringify(change)) as FloorsChange))
    },
    dayScore: async (day) => {
      guard()
      world.scoreCalls.push(day)
      world.inFlight += 1
      world.maxInFlight = Math.max(world.maxInFlight, world.inFlight)
      await Promise.resolve()
      await Promise.resolve()
      world.inFlight -= 1
      const entry = world.scores[day]
      return dayScoreOf(day, entry?.minutes ?? 0, entry?.sessions ?? 0)
    },
    openSession: async () => {
      guard()
      world.openSessionCalls += 1
      return world.open
    },
    nowMs: () => world.nowMs,
    timeZone: () => world.zone,
  }
}
