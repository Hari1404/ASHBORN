import { describe, expect, it } from "vitest"
import {
  FLOORS_FORMULA_VERSION,
  addDays,
  attemptDayNumber,
  catchUpClose,
  correctBlock,
  correctDay,
  createFloorsState,
  currentAttempt,
  daysBetween,
  floorsToday,
  pressMoveUp,
  pressSkip,
  resetCount,
  setFloorSetting,
  showAwaySheet,
  skipBlock,
  unclosedDays,
  type DayInput,
  type DayResult,
  type FloorSetting,
  type FloorsState,
} from "./floorsRules"
import { addDays as learnAddDays, daysBetween as learnDaysBetween } from "./learnRules"

// The numbers of the worked examples E1 to E17 of DECISIONS_FLOORS.md section 4 (floor 1 = 30 / 14 days / 1 skip, floor 3 = 45 /
// 28 days / 2 skips). They are written here on purpose: the rules do not depend on them, and the seed of the database may
// differ (P5), so a change of the seed never changes these tests.
const TEST_FLOORS: FloorSetting[] = [
  { floor: 1, target: 30, days: 14, skips: 1 },
  { floor: 2, target: 40, days: 21, skips: 1 },
  { floor: 3, target: 45, days: 28, skips: 2 },
  { floor: 4, target: 55, days: 35, skips: 2 },
  { floor: 5, target: 65, days: 42, skips: 3 },
  { floor: 6, target: 70, days: 49, skips: 3 },
  { floor: 7, target: 75, days: 56, skips: 3 },
]
// The minutes of P5 (the same hours as the old numbers). The rules must work the same with them.
const MINUTE_FLOORS: FloorSetting[] = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
  { floor: 3, target: 120, days: 28, skips: 2 },
  { floor: 4, target: 180, days: 35, skips: 2 },
  { floor: 5, target: 240, days: 42, skips: 3 },
  { floor: 6, target: 270, days: 49, skips: 3 },
  { floor: 7, target: 300, days: 56, skips: 3 },
]

const NONE: DayInput = { score: 0, sessions: 0, running: false, formulaVersion: 1 }
const S = (score: number, sessions = 1, formulaVersion = 1): DayInput => ({
  score,
  sessions,
  running: false,
  formulaVersion,
})
type Book = Map<string, DayInput>
const getter =
  (b: Book) =>
  (d: string): DayInput =>
    b.get(d) ?? NONE
const open = (s: FloorsState, today: string, b: Book): FloorsState => catchUpClose(s, today, getter(b)).state
function fill(b: Book, from: string, to: string, input: DayInput): void {
  for (let d = from; d <= to; d = addDays(d, 1)) b.set(d, input)
}
const resultOf = (s: FloorsState, d: string): DayResult | undefined => s.results.find((r) => r.date === d)
const count = (s: FloorsState, type: string): number => s.events.filter((e) => e.type === type).length
const J = "2027-01-"
const start = (floor = 1): FloorsState => createFloorsState(TEST_FLOORS, J + "04", floor)

function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const inner of Object.values(value as Record<string, unknown>)) freezeDeep(inner)
  }
  return value
}

describe("the dates (F2)", () => {
  it("E9 a skip pressed after midnight with the app open uses the live date", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "07", S(35))
    const now = Date.UTC(2027, 0, 7, 18, 35) // 00:05 in India on Jan 8
    const today = floorsToday(now, "Asia/Kolkata")
    expect(today).toBe(J + "08")
    let s = open(start(), today, b)
    expect(pressSkip(s, J + "07").blocked).toBe("not_caught_up") // a stale date from the page load is refused
    s = pressSkip(s, today).state
    expect(s.pendingSkip).toBe(J + "08")
  })

  it("E10 IST: 00:30 on Jan 5 in India is Jan 5, though it is still Jan 4 in UTC", () => {
    const ms = Date.UTC(2027, 0, 4, 19, 0)
    expect(floorsToday(ms, "Asia/Kolkata")).toBe(J + "05")
    expect(new Date(ms).toISOString().slice(0, 10)).toBe(J + "04") // the old app's bug
  })

  it("Asia/Calcutta and Asia/Kolkata give the same day", () => {
    const ms = Date.UTC(2027, 0, 4, 19, 0)
    expect(floorsToday(ms, "Asia/Calcutta")).toBe(floorsToday(ms, "Asia/Kolkata"))
  })

  it("calendar arithmetic is not moved by daylight saving or a leap day", () => {
    expect(addDays("2027-03-13", 1)).toBe("2027-03-14")
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01")
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31")
    expect(daysBetween("2027-01-04", "2027-03-01")).toBe(56)
    expect(daysBetween("2027-03-01", "2027-01-04")).toBe(-56)
  })

  it("addDays and daysBetween give the same answers as the ones of learnRules, for every day of 2027 to 2029", () => {
    for (let d = "2027-01-01"; d < "2030-01-01"; d = addDays(d, 1)) {
      expect(addDays(d, 1)).toBe(learnAddDays(d, 1))
      expect(addDays(d, -45)).toBe(learnAddDays(d, -45))
      expect(daysBetween(d, "2029-06-15")).toBe(learnDaysBetween(d, "2029-06-15"))
    }
  })

  it("a text that is not a real day is refused", () => {
    for (const bad of ["2027-02-30", "2027-13-01", "2027-1-4", "", "2027-01-04T00:00", "04/01/2027"]) {
      expect(() => addDays(bad, 1)).toThrow("BAD_DAY")
      expect(() => daysBetween(bad, "2027-01-04")).toThrow("BAD_DAY")
    }
  })
})

describe("the numbers that are written again on purpose", () => {
  it("the formula version of the day score that every closed day stores is 2", () => {
    expect(FLOORS_FORMULA_VERSION).toBe(2)
  })
})

describe("the worked examples (DECISIONS_FLOORS.md section 4)", () => {
  it("E1 clean clear: Move Up appears the day after day 14; the press day is floor 2 day 1", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "17", S(35))
    let s = open(start(), J + "17", b)
    expect(s.ready).toBe(false) // day 14 is not closed yet on Jan 17
    expect(attemptDayNumber(s)).toBe(14)
    s = open(s, J + "18", b)
    expect(s.ready).toBe(true)
    s = pressMoveUp(s, J + "18", 1)
    const cur = currentAttempt(s)
    expect([cur.floor, cur.startedOn, cur.target, attemptDayNumber(s)]).toEqual([2, J + "18", 40, 1])
    expect(count(s, "floor_cleared")).toBe(1)
  })

  it("E2 late Move Up: the waiting days are not judged", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "17", S(35))
    fill(b, J + "18", J + "21", S(5))
    let s = open(start(), J + "22", b)
    for (const d of ["18", "19", "20", "21"]) expect(resultOf(s, J + d)?.status).toBe("not_judged")
    s = pressMoveUp(s, J + "22", 1)
    expect([currentAttempt(s).floor, currentAttempt(s).startedOn]).toEqual([2, J + "22"])
  })

  it("E3 no skip on the last day", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "16", S(35))
    const s = open(start(), J + "17", b)
    expect(skipBlock(s, J + "17")).toBe("last_day")
  })

  it("E4 floor 3: no two skips in a row, then no skips left", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "07", S(50))
    let s = open(start(3), J + "08", b)
    s = pressSkip(s, J + "08").state
    b.set(J + "08", S(20))
    s = open(s, J + "09", b)
    expect(resultOf(s, J + "08")?.status).toBe("skip")
    expect(skipBlock(s, J + "09")).toBe("after_skip")
    b.set(J + "09", S(50))
    s = open(s, J + "10", b)
    const r = pressSkip(s, J + "10")
    expect(r.blocked).toBeNull()
    s = r.state
    b.set(J + "10", S(10))
    s = open(s, J + "11", b)
    expect(skipBlock(s, J + "11")).toBe("no_skips")
  })

  it("E5 a miss in the middle of an attempt: day 1 again the next day, one reset", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    b.set(J + "09", S(22))
    const s = open(start(), J + "10", b)
    expect(resultOf(s, J + "09")?.status).toBe("miss")
    expect([currentAttempt(s).startedOn, attemptDayNumber(s), resetCount(s)]).toEqual([J + "10", 1, 1])
  })

  it("E6 a gap: three unopened days are one reset, and the floor can still be cleared", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    let s = start()
    const r = catchUpClose(s, J + "12", getter(b))
    s = r.state
    expect(r.closed.slice(-3).map((x) => x.status)).toEqual(["miss", "miss", "miss"])
    expect(showAwaySheet(r.closed)).toBe(true)
    expect([resetCount(s), currentAttempt(s).startedOn, attemptDayNumber(s)]).toEqual([1, J + "12", 1])
    fill(b, J + "12", J + "25", S(35))
    for (let d = J + "13"; d <= J + "26"; d = addDays(d, 1)) s = open(s, d, b)
    expect(s.ready).toBe(true) // Move Up on Jan 26
  })

  it("F1 a day with no sessions is a miss, whatever number the score says", () => {
    const b: Book = new Map()
    b.set(J + "04", { score: 99, sessions: 0, running: false, formulaVersion: 1 })
    const s = open(start(), J + "05", b)
    expect(resultOf(s, J + "04")?.status).toBe("miss")
  })

  it("E7 the catch-up run twice changes nothing", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    const once = open(start(), J + "12", b)
    const twice = open(once, J + "12", b)
    expect(twice).toBe(once)
    expect(twice.results).toEqual(once.results)
    expect(twice.events).toEqual(once.events)
    expect(twice.attempts).toEqual(once.attempts)
  })

  it("E8 a running session holds its day open", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "06", S(35))
    b.set(J + "07", { ...S(10), running: true })
    let s = open(start(), J + "08", b)
    expect(s.lastClosed).toBe(J + "06")
    b.set(J + "07", S(40))
    s = open(s, J + "08", b)
    expect(resultOf(s, J + "07")?.status).toBe("hit")
  })

  it("E8b a running session also holds back every day after it, so the days close in order", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "06", S(35))
    b.set(J + "07", { ...S(10), running: true })
    b.set(J + "08", S(35))
    const s = open(start(), J + "10", b)
    expect(s.lastClosed).toBe(J + "06")
    expect(unclosedDays(s, J + "10")).toEqual([J + "07", J + "08", J + "09"])
  })

  it("E11 only the final score of a closed day is judged, never a live one", () => {
    const b: Book = new Map()
    b.set(J + "04", S(27, 3)) // 32 at 18:00 was only the live number; the day closes at 27
    const s = open(start(), J + "05", b)
    expect(resultOf(s, J + "04")?.status).toBe("miss")
  })

  it("E12 a setting change applies from the next attempt", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "07", S(35))
    let s = open(start(), J + "08", b)
    const before = structuredClone(s.results)
    s = setFloorSetting(s, 1, { target: 35 })
    b.set(J + "08", S(32))
    b.set(J + "09", S(10))
    s = open(s, J + "10", b)
    expect(resultOf(s, J + "08")?.status).toBe("hit") // still judged at 30
    expect(s.results.slice(0, before.length)).toEqual(before)
    expect(currentAttempt(s).target).toBe(35)
  })

  it("E13 a formula change never touches the past days", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35, 1, 1))
    let s = open(start(), J + "09", b)
    const before = structuredClone(s.results)
    fill(b, J + "09", J + "12", S(35, 1, 2))
    s = open(s, J + "13", b)
    expect(s.results.slice(0, before.length)).toEqual(before)
    expect(resultOf(s, J + "12")?.formulaVersion).toBe(2)
  })

  it("E14 Move Up pressed on two devices moves up one floor", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "17", S(35))
    let s = open(start(), J + "18", b)
    s = pressMoveUp(s, J + "18", 1)
    s = pressMoveUp(s, J + "18", 1)
    expect(currentAttempt(s).floor).toBe(2)
    expect(s.attempts.length).toBe(2)
    expect(count(s, "floor_cleared")).toBe(1)
  })

  it("E15 the summit: floor 7 is cleared, no Move Up, nothing judged after", () => {
    const b: Book = new Map()
    fill(b, J + "04", "2027-02-28", S(80))
    fill(b, "2027-03-01", "2027-03-05", NONE)
    const s = open(start(7), "2027-03-06", b)
    expect(s.summit).toBe(true)
    expect(resultOf(s, "2027-02-28")?.status).toBe("hit")
    expect(resultOf(s, "2027-03-01")?.status).toBe("not_judged")
    expect(pressMoveUp(s, "2027-03-06", 7)).toBe(s)
    expect(skipBlock(s, "2027-03-06")).toBe("not_climbing")
    expect(resetCount(s)).toBe(0)
    expect(count(s, "floor_cleared")).toBe(1)
  })

  it("E16 (P2) a skip pressed and the target reached anyway: a hit, and the skip comes back", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "07", S(50))
    let s = open(start(3), J + "08", b)
    s = pressSkip(s, J + "08").state
    b.set(J + "08", S(50))
    s = open(s, J + "09", b)
    expect(resultOf(s, J + "08")?.status).toBe("hit")
    expect(currentAttempt(s).skipsUsed).toBe(0)
    expect(count(s, "skip_used")).toBe(0)
    expect(skipBlock(s, J + "09")).toBeNull()
  })

  it("E17 (P1) correcting yesterday's miss into a hit continues the old attempt", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    b.set(J + "09", S(22))
    let s = open(start(), J + "10", b)
    expect(resetCount(s)).toBe(1)
    b.set(J + "09", S(42, 2))
    const r = correctDay(s, J + "09", J + "10", S(42, 2), "timer crashed, 40 min session lost")
    expect(r.blocked).toBeNull()
    s = r.state
    expect(resultOf(s, J + "09")?.status).toBe("hit")
    expect([currentAttempt(s).id, attemptDayNumber(s), resetCount(s)]).toEqual([1, 7, 0])
    expect(count(s, "day_corrected")).toBe(1)
    b.set(J + "10", S(35))
    s = open(s, J + "11", b)
    expect(correctBlock(s, J + "09", J + "11")).toBe("not_yesterday")
  })
})

describe("P1 to P3 and the other limits", () => {
  it("P1 limits: no sessions, not judged, after Move Up; a skip is cancelled; a second fix keeps the first log", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "06", S(35))
    let s = open(start(), J + "08", b) // Jan 7 was never opened
    expect(correctBlock(s, J + "07", J + "08")).toBe("no_sessions")

    const b2: Book = new Map()
    fill(b2, J + "04", J + "17", S(35))
    let t = open(start(), J + "18", b2)
    t = pressMoveUp(t, J + "18", 1)
    expect(correctBlock(t, J + "17", J + "18")).toBe("after_move_up")
    const w = open(start(), J + "19", b2) // never pressed: Jan 18 waits
    expect(correctBlock(w, J + "18", J + "19")).toBe("not_judged")

    b.set(J + "08", S(35))
    fill(b, J + "09", J + "10", S(35))
    s = open(s, J + "11", b) // attempt 2 from Jan 8; Jan 10 is a hit
    s = pressSkip(s, J + "11").state
    s = correctDay(s, J + "10", J + "11", S(36, 2), "wrong time").state
    expect(s.pendingSkip).toBeNull() // a correction cancels today's skip
    s = correctDay(s, J + "10", J + "11", S(20, 2), "second fix").state
    expect(resultOf(s, J + "10")?.status).toBe("miss") // a fix can turn a hit into a miss
    expect(count(s, "day_corrected")).toBe(2)
    expect(currentAttempt(s).startedOn).toBe(J + "11")
  })

  it("a correction needs sessions in the fixed day", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    b.set(J + "09", S(22))
    const s = open(start(), J + "10", b)
    const r = correctDay(s, J + "09", J + "10", NONE, "nothing")
    expect(r.blocked).toBe("no_sessions")
    expect(r.state).toBe(s)
  })

  it("P3 the away sheet shows only for a miss or two or more judged days", () => {
    const made = (status: DayResult["status"]): DayResult => ({
      date: J + "04",
      score: 0,
      sessions: 1,
      formulaVersion: 1,
      status,
      floor: 1,
      attemptId: 1,
    })
    expect(showAwaySheet([made("hit")])).toBe(false)
    expect(showAwaySheet([made("skip")])).toBe(false)
    expect(showAwaySheet([made("miss")])).toBe(true)
    expect(showAwaySheet([made("hit"), made("hit")])).toBe(true)
    expect(showAwaySheet([made("not_judged"), made("not_judged"), made("not_judged")])).toBe(false)
  })

  it("unclosedDays lists the days from the day after the last closed day through yesterday, never today", () => {
    const s = start()
    expect(unclosedDays(s, J + "04")).toEqual([])
    expect(unclosedDays(s, J + "05")).toEqual([J + "04"])
    expect(unclosedDays(s, J + "07")).toEqual([J + "04", J + "05", J + "06"])
    expect(unclosedDays(s, J + "01")).toEqual([]) // a clock that went back closes nothing
  })

  it("skipBlock says already after SKIP TODAY was pressed, and not_caught_up when yesterday is not closed", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "07", S(35))
    let s = open(start(), J + "08", b)
    expect(skipBlock(s, J + "08")).toBeNull()
    s = pressSkip(s, J + "08").state
    expect(skipBlock(s, J + "08")).toBe("already")
    expect(skipBlock(start(), J + "09")).toBe("not_caught_up")
  })

  it("v2_sim port: after a miss and a gap, 31 clean days clear floor 1 (the old app stayed at 5 of 14)", () => {
    const b: Book = new Map()
    fill(b, J + "01", J + "04", S(35))
    b.set(J + "05", S(5))
    fill(b, J + "09", "2027-02-08", S(35))
    let s = createFloorsState(TEST_FLOORS, J + "01")
    for (let d = J + "02"; d <= "2027-02-09"; d = addDays(d, 1)) if (d < J + "06" || d > J + "09") s = open(s, d, b)
    expect(s.ready).toBe(true)
  })

  it("a stale Move Up from floor 1 arriving when floor 2 is ready does nothing", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "17", S(35))
    fill(b, J + "18", "2027-02-07", S(45))
    let s = open(start(), J + "18", b)
    s = pressMoveUp(s, J + "18", 1)
    s = open(s, "2027-02-08", b)
    expect(s.ready).toBe(true)
    expect(pressMoveUp(s, "2027-02-08", 1)).toBe(s)
  })

  it("no function changes the state it is given (every state is frozen after each step)", () => {
    const b: Book = new Map()
    fill(b, J + "04", J + "08", S(35))
    b.set(J + "09", S(22))
    let s = freezeDeep(start())
    s = freezeDeep(open(s, J + "10", b)) // a miss and a new attempt
    s = freezeDeep(correctDay(s, J + "09", J + "10", S(42, 2), "frozen").state)
    s = freezeDeep(setFloorSetting(s, 1, { target: 33 }))
    s = freezeDeep(pressSkip(s, J + "10").state)
    fill(b, J + "10", J + "17", S(40))
    s = freezeDeep(open(s, J + "18", b))
    expect(s.ready).toBe(true)
    s = freezeDeep(pressMoveUp(s, J + "18", 1))
    expect(currentAttempt(s).floor).toBe(2)
  })
})

// ---- Seeded fuzz: random lives, the invariants checked after every step ----
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A plain check (much faster than expect, which matters here: it runs millions of times).
function must(ok: boolean, message: string): void {
  if (!ok) throw new Error("INVARIANT BROKEN: " + message)
}

function invariants(s: FloorsState, dates: string[], topFloor: number): void {
  s.results.forEach((r, i) => must(r.date === dates[i], "one result per date, no holes (" + r.date + ")"))
  if (s.results.length > 0) must(s.lastClosed === s.results[s.results.length - 1]?.date, "lastClosed is the last result")
  const byAttempt = new Map<number, DayResult[]>()
  for (const r of s.results) {
    if (r.status !== "not_judged") byAttempt.set(r.attemptId, [...(byAttempt.get(r.attemptId) ?? []), r])
  }
  let previousFloor = 0
  for (const a of s.attempts) {
    const rs = byAttempt.get(a.id) ?? []
    must(rs.filter((r) => r.status !== "miss").length === a.done, "done = hits + skips")
    must(rs.filter((r) => r.status === "skip").length === a.skipsUsed, "skipsUsed = skip days")
    must(a.skipsUsed <= a.skips && a.done <= a.days, "inside the budget and the window")
    for (let i = 1; i < rs.length; i++) {
      must(!(rs[i]?.status === "skip" && rs[i - 1]?.status === "skip"), "no two skips in a row")
    }
    if (a.endReason === "cleared") {
      must(a.done === a.days, "a cleared attempt has all its days")
      must(rs[rs.length - 1]?.status === "hit", "the last day is a hit")
    }
    if (a.endReason === "miss") must(rs[rs.length - 1]?.status === "miss", "a missed attempt ends in a miss")
    must(a.floor >= previousFloor && a.floor <= topFloor, "floors never go down")
    previousFloor = a.floor
  }
  const cur = currentAttempt(s)
  if (!s.ready && !s.summit) {
    must(cur.endReason === null, "the current attempt is still open")
    must(cur.done === daysBetween(cur.startedOn, s.lastClosed) + 1, "attempt days are consecutive from its start")
  }
  must(
    resetCount(s) === s.attempts.filter((a) => a.endReason === "miss" && a.done > 0).length,
    "resets only for attempts with progress",
  )
  must(count(s, "skip_used") === s.results.filter((r) => r.status === "skip").length, "one skip_used per skip day")
}

function life(
  seed: number,
  floors: FloorSetting[],
  startFloor: number,
  badRate: number,
  days: number,
  openRate = 0.9,
  fixRate = 0.03,
): FloorsState {
  const rng = mulberry32(seed)
  const first = "2027-01-04"
  const dates: string[] = []
  for (let i = 0; i <= days; i++) dates.push(addDays(first, i))
  const top = Math.max(...floors.map((f) => f.floor))
  const b: Book = new Map()
  let s = createFloorsState(floors, first, startFloor)
  let today = first
  for (let i = 0; i < days; i++) {
    if (rng() < openRate) {
      const before = s.results
      s = open(s, today, b)
      for (let k = 0; k < before.length; k++) must(s.results[k] === before[k], "records are written once")
      must(open(s, today, b) === s, "a second catch-up changes nothing")
      if (rng() < fixRate && !correctBlock(s, addDays(today, -1), today)) {
        const fix = S(Math.floor(rng() * 90), 2)
        b.set(addDays(today, -1), fix)
        s = correctDay(s, addDays(today, -1), today, fix, "fuzz").state
      }
      if (s.ready && rng() < 0.8) {
        const f = currentAttempt(s).floor
        s = pressMoveUp(s, today, f)
        s = pressMoveUp(s, today, f)
      }
      const target = currentAttempt(s).target
      const bad = rng() < badRate
      if (bad && rng() < 0.7) s = pressSkip(s, today).state
      else if (!bad && rng() < 0.05) s = pressSkip(s, today).state // a skip pressed, then the target is reached (P2)
      b.set(today, bad ? (rng() < 0.3 ? NONE : S(Math.floor(rng() * target), 1)) : S(target + Math.floor(rng() * 20), 2))
    } else b.set(today, NONE)
    invariants(s, dates, top)
    today = addDays(today, 1)
  }
  return s
}

describe("seeded random lives", () => {
  it("40 lives of 900 days from floor 1 keep every invariant; the catch-up twice changes nothing", () => {
    for (let seed = 1; seed <= 40; seed++) life(seed, TEST_FLOORS, 1, 0.08, 900)
  }, 120_000)

  it("20 lives of 400 days from floor 6 reach the summit and keep every invariant", () => {
    let summits = 0
    for (let seed = 101; seed <= 120; seed++) if (life(seed, TEST_FLOORS, 6, 0.02, 400, 0.995, 0.01).summit) summits++
    expect(summits).toBeGreaterThanOrEqual(5)
  }, 120_000)

  it("the same rules hold with the targets of P5 (60 to 300 minutes): 10 lives of 900 days", () => {
    for (let seed = 201; seed <= 210; seed++) life(seed, MINUTE_FLOORS, 1, 0.08, 900)
  }, 120_000)
})

describe("the cost of the climb (the model of sims_rules/strict_sim.py, run through the rules)", () => {
  it("at 19 good days in 20 the whole climb takes about 311 days (the simulation said 313)", () => {
    const rng = mulberry32(7)
    const first = "2027-01-04"
    const climbs = 120
    let total = 0
    for (let c = 0; c < climbs; c++) {
      let s = createFloorsState(TEST_FLOORS, first)
      const book: Book = new Map()
      let today = first
      while (!s.summit) {
        s = open(s, today, book)
        if (s.summit) break
        if (s.ready) s = pressMoveUp(s, today, currentAttempt(s).floor)
        const target = currentAttempt(s).target
        const bad = rng() >= 0.95
        if (bad && skipBlock(s, today) === null) s = pressSkip(s, today).state
        book.set(today, { score: bad ? target - 1 : target, sessions: 1, running: false, formulaVersion: 1 })
        today = addDays(today, 1)
      }
      total += daysBetween(first, s.lastClosed) + 1
    }
    const mean = total / climbs
    expect(mean).toBeGreaterThan(285)
    expect(mean).toBeLessThan(340)
  }, 120_000)

  it("the fastest climb, every day a hit, takes 245 days", () => {
    const first = "2027-01-04"
    let s = createFloorsState(TEST_FLOORS, first)
    const book: Book = new Map()
    let today = first
    while (!s.summit) {
      s = open(s, today, book)
      if (s.summit) break
      if (s.ready) s = pressMoveUp(s, today, currentAttempt(s).floor)
      book.set(today, S(currentAttempt(s).target))
      today = addDays(today, 1)
    }
    expect(daysBetween(first, s.lastClosed) + 1).toBe(245)
  })
})

describe("Packet 13H2: Move Up with START TOMORROW", () => {
  function waitingOn18(): { s: FloorsState; b: Book } {
    const b: Book = new Map()
    fill(b, J + "04", J + "17", S(35))
    return { s: open(start(), J + "18", b), b }
  }

  it("starts the next floor tomorrow: day 1 is the next date, and the press day is not one of its days", () => {
    let { s } = waitingOn18()
    s = pressMoveUp(s, J + "18", 1, "tomorrow")
    const cur = currentAttempt(s)
    expect([cur.floor, cur.startedOn, cur.target, attemptDayNumber(s)]).toEqual([2, J + "19", 40, 1])
    expect(count(s, "floor_cleared")).toBe(1)
    expect(s.movedUpOn).toBe(J + "18")
    expect(s.ready).toBe(false)
  })

  it("is the same as before without a choice, and with START TODAY", () => {
    const { s } = waitingOn18()
    expect(pressMoveUp(s, J + "18", 1)).toEqual(pressMoveUp(s, J + "18", 1, "today"))
    expect(currentAttempt(pressMoveUp(s, J + "18", 1, "today")).startedOn).toBe(J + "18")
  })

  it("closes the press day as not judged, even with a score that would be a hit, and judges the next day against the new floor", () => {
    let { s, b } = waitingOn18()
    s = pressMoveUp(s, J + "18", 1, "tomorrow")
    b.set(J + "18", S(99))
    b.set(J + "19", S(45))
    s = open(s, J + "19", b)
    expect(resultOf(s, J + "18")?.status).toBe("not_judged")
    expect(currentAttempt(s).done).toBe(0)
    s = open(s, J + "20", b)
    expect(resultOf(s, J + "19")?.status).toBe("hit")
    expect(resultOf(s, J + "19")?.floor).toBe(2)
    expect(currentAttempt(s).done).toBe(1)
  })

  it("is not a miss when nothing was done on the press day", () => {
    let { s, b } = waitingOn18()
    s = pressMoveUp(s, J + "18", 1, "tomorrow")
    s = open(s, J + "19", b)
    expect(resultOf(s, J + "18")?.status).toBe("not_judged")
    expect(count(s, "attempt_reset")).toBe(0)
    expect(currentAttempt(s).id).toBe(2)
  })

  it("allows no skip on the press day (not_started), and a skip the day after", () => {
    let { s, b } = waitingOn18()
    s = pressMoveUp(s, J + "18", 1, "tomorrow")
    expect(skipBlock(s, J + "18")).toBe("not_started")
    s = open(s, J + "19", b)
    expect(skipBlock(s, J + "19")).toBeNull()
  })

  it("moves one floor only when pressed twice", () => {
    let { s } = waitingOn18()
    s = pressMoveUp(s, J + "18", 1, "tomorrow")
    expect(pressMoveUp(s, J + "18", 1, "tomorrow")).toBe(s)
    expect(pressMoveUp(s, J + "18", 1, "today")).toBe(s)
  })
})
