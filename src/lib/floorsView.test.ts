import { describe, expect, it } from "vitest"
import { buildTower, floorNumber, headLine, rowLabel, shownMinutes, todayFraction, type WindowKind } from "./floorsView"
import { FAKE_SEED } from "./floorsFakeDb"
import {
  FLOORS_FORMULA_VERSION,
  addDays,
  catchUpClose,
  createFloorsState,
  currentAttempt,
  pressMoveUp,
  pressSkip,
  setFloorSetting,
  type DayInput,
  type FloorSetting,
  type FloorsState,
} from "./floorsRules"

// The tests of src/lib/floorsView.ts (Packet 13D). The states are made by the real rules, so the screen is tested against what the rules really produce.
const SETTINGS: FloorSetting[] = FAKE_SEED.map((f) => ({ floor: f.floor, target: f.target, days: f.days, skips: f.skips }))
const LOOKS = FAKE_SEED.map((f) => ({ floor: f.floor, name: f.name, colour: f.colour, glyph: f.glyph }))
const DAY0 = "2026-03-01"

function input(score: number): DayInput {
  return { score, sessions: score > 0 ? 1 : 0, running: false, formulaVersion: FLOORS_FORMULA_VERSION }
}

// Closes the days through (today - 1) with the score each day has in "scores" (a day that is not there scores "fallback").
function closeThrough(state: FloorsState, today: string, scores: Record<string, number> = {}, fallback = 0): FloorsState {
  return catchUpClose(state, today, (d) => input(scores[d] ?? fallback)).state
}

function kinds(windows: WindowKind[]): Record<WindowKind, number> {
  const count: Record<WindowKind, number> = { hit: 0, skip: 0, today: 0, blank: 0 }
  for (const w of windows) count[w] += 1
  return count
}

// Climbs floors 1 to "through" with a hit on every day and a Move Up after each floor below the summit. Gives the state and the day after the last closed day.
function climb(through: number): { state: FloorsState; today: string } {
  let state = createFloorsState(SETTINGS, DAY0)
  let day = DAY0
  for (let floor = 1; floor <= through; floor++) {
    for (let i = 0; i < SETTINGS[floor - 1].days; i++) {
      state = closeThrough(state, addDays(day, 1), {}, 1000)
      day = addDays(day, 1)
    }
    if (floor < SETTINGS.length) state = pressMoveUp(state, day, floor)
  }
  return { state, today: day }
}

describe("buildTower: the first day", () => {
  const state = createFloorsState(SETTINGS, DAY0)
  const tower = buildTower(state, LOOKS, DAY0)
  it("draws seven floors, floor 1 first, with as many windows as the Days of each floor", () => {
    expect(tower.rows.map((r) => r.floor)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(tower.rows.map((r) => r.windows.length)).toEqual([14, 21, 28, 35, 42, 49, 56])
  })
  it("has today as the first window of floor 1 and nothing else lit", () => {
    expect(tower.rows[0].windows[0]).toBe("today")
    expect(kinds(tower.rows[0].windows)).toEqual({ hit: 0, skip: 0, today: 1, blank: 13 })
    for (const row of tower.rows.slice(1)) expect(kinds(row.windows).blank).toBe(row.days)
  })
  it("marks floor 1 as the current floor and the others as not reached", () => {
    expect(tower.rows.map((r) => r.state)).toEqual(["current", "future", "future", "future", "future", "future", "future"])
    expect(tower.rows[0].waiting).toBe(false)
  })
  it("gives the head: floor 1, its name and colour, attempt 1, day 1 of 14, target 60", () => {
    expect(tower.head).toEqual({ floor: 1, name: "First step", colour: "#989898", attemptNumber: 1, dayNumber: 1, days: 14, target: 60, done: false, summit: false })
    expect(headLine(tower.head)).toBe("ATTEMPT 1 · DAY 1 OF 14")
  })
})

describe("buildTower: hits, skips and today", () => {
  it("lights a hit for each hit day, a skip for a skipped day, and puts today after them", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    const scores: Record<string, number> = {}
    for (let i = 0; i < 5; i++) scores[addDays(DAY0, i)] = 100
    state = closeThrough(state, addDays(DAY0, 5), scores)
    state = pressSkip(state, addDays(DAY0, 5)).state
    scores[addDays(DAY0, 5)] = 10
    state = closeThrough(state, addDays(DAY0, 6), scores)
    const row = buildTower(state, LOOKS, addDays(DAY0, 6)).rows[0]
    expect(row.windows.slice(0, 8)).toEqual(["hit", "hit", "hit", "hit", "hit", "skip", "today", "blank"])
    expect(buildTower(state, LOOKS, addDays(DAY0, 6)).head.dayNumber).toBe(7)
  })
  it("follows the Days of the floor, never a fixed number", () => {
    const small = SETTINGS.map((s) => ({ ...s, days: s.floor + 3 }))
    const tower = buildTower(createFloorsState(small, DAY0), LOOKS, DAY0)
    expect(tower.rows.map((r) => r.windows.length)).toEqual([4, 5, 6, 7, 8, 9, 10])
  })
  it("keeps the Days that an attempt started with when the setting changes later (F9)", () => {
    const state = setFloorSetting(createFloorsState(SETTINGS, DAY0), 1, { days: 20, target: 90 })
    const tower = buildTower(state, LOOKS, DAY0)
    expect(tower.rows[0].windows).toHaveLength(14)
    expect(tower.head.target).toBe(60)
  })
  it("draws no today window when the days are not closed through yesterday", () => {
    const state = createFloorsState(SETTINGS, DAY0)
    const tower = buildTower(state, LOOKS, addDays(DAY0, 3))
    expect(kinds(tower.rows[0].windows).today).toBe(0)
  })
  it("never draws a red window: a miss ends the attempt, and the new attempt starts empty", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    state = closeThrough(state, addDays(DAY0, 4), { [DAY0]: 100, [addDays(DAY0, 1)]: 100, [addDays(DAY0, 2)]: 100 })
    const tower = buildTower(state, LOOKS, addDays(DAY0, 4))
    expect(currentAttempt(state).done).toBe(0)
    expect(kinds(tower.rows[0].windows)).toEqual({ hit: 0, skip: 0, today: 1, blank: 13 })
    expect(tower.head.attemptNumber).toBe(2)
    expect(headLine(tower.head)).toBe("ATTEMPT 2 · DAY 1 OF 14")
  })
  it("does not count an attempt that ended before any hit or skip day", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    state = closeThrough(state, addDays(DAY0, 2))
    expect(buildTower(state, LOOKS, addDays(DAY0, 2)).head.attemptNumber).toBe(1)
  })
})

describe("buildTower: a floor that is done, Move Up, and the summit", () => {
  it("shows the floor as waiting when every day is a hit, with no today window and CLEARED in the line", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    for (let i = 0; i < 14; i++) state = closeThrough(state, addDays(DAY0, i + 1), {}, 100)
    expect(state.ready).toBe(true)
    const tower = buildTower(state, LOOKS, addDays(DAY0, 14))
    expect(tower.rows[0].state).toBe("current")
    expect(tower.rows[0].waiting).toBe(true)
    expect(kinds(tower.rows[0].windows)).toEqual({ hit: 14, skip: 0, today: 0, blank: 0 })
    expect(tower.head.done).toBe(true)
    expect(headLine(tower.head)).toBe("ATTEMPT 1 · CLEARED")
  })
  it("after Move Up: floor 1 is cleared with all its hits, floor 2 is current and today is its first window", () => {
    const { state, today } = climb(1)
    const tower = buildTower(state, LOOKS, today)
    expect(tower.rows[0].state).toBe("cleared")
    expect(kinds(tower.rows[0].windows)).toEqual({ hit: 14, skip: 0, today: 0, blank: 0 })
    expect(tower.rows[1].state).toBe("current")
    expect(tower.rows[1].windows[0]).toBe("today")
    expect(tower.head).toMatchObject({ floor: 2, name: "Finding rhythm", attemptNumber: 1, dayNumber: 1, days: 21, target: 90, done: false })
  })
  it("shows the summit: all seven floors cleared and lit, the car on floor 7", () => {
    const { state, today } = climb(7)
    expect(state.summit).toBe(true)
    const tower = buildTower(state, LOOKS, today)
    expect(tower.rows.every((r) => r.state === "cleared")).toBe(true)
    for (const row of tower.rows) expect(kinds(row.windows)).toEqual({ hit: row.days, skip: 0, today: 0, blank: 0 })
    expect(tower.head).toMatchObject({ floor: 7, done: true, summit: true })
    expect(headLine(tower.head)).toBe("ATTEMPT 1 · CLEARED")
  })
})

describe("buildTower: invariants over random lives made by the rules", () => {
  // a small seeded generator, so a failure can be repeated
  function rng(seed: number): () => number {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  it("holds on every day of 12 lives", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const next = rng(seed)
      let state = createFloorsState(SETTINGS, DAY0)
      let today = DAY0
      for (let step = 0; step < 330; step++) {
        const tower = buildTower(state, LOOKS, today)
        const cur = currentAttempt(state)
        expect(tower.rows).toHaveLength(7)
        tower.rows.forEach((row, i) => {
          expect(row.floor).toBe(i + 1)
          expect(row.windows.length).toBe(row.state === "future" ? SETTINGS[i].days : row.days)
          expect(kinds(row.windows).today).toBeLessThanOrEqual(1)
          if (row.state === "cleared") expect(kinds(row.windows).blank).toBe(0)
          if (row.state === "future") expect(kinds(row.windows).hit + kinds(row.windows).skip).toBe(0)
        })
        const here = tower.rows[cur.floor - 1]
        expect(kinds(here.windows).hit + kinds(here.windows).skip).toBe(cur.done)
        expect(tower.rows.filter((r) => r.state === "current")).toHaveLength(state.summit ? 0 : 1)
        // a day is over: it closes with a random score, sometimes a skip is pressed first
        const roll = next()
        if (!state.ready && !state.summit && roll < 0.1) state = pressSkip(state, today).state
        if (state.ready && next() < 0.7) state = pressMoveUp(state, today, cur.floor)
        const score = next() < 0.08 ? 0 : 20 + Math.floor(next() * 400)
        today = addDays(today, 1)
        state = closeThrough(state, today, { [addDays(today, -1)]: score })
      }
    }
  }, 30000)
})

describe("the small helpers", () => {
  it("writes the floor number with two digits", () => {
    expect(floorNumber(3)).toBe("03")
    expect(floorNumber(7)).toBe("07")
  })
  it("shows whole minutes rounded down, never below 0", () => {
    expect(shownMinutes(44.6)).toBe(44)
    expect(shownMinutes(0)).toBe(0)
    expect(shownMinutes(-3)).toBe(0)
  })
  it("gives how full today is, from 0 to 1", () => {
    expect(todayFraction(null, 60)).toBe(0)
    expect(todayFraction(30, 60)).toBe(0.5)
    expect(todayFraction(100, 60)).toBe(1)
    expect(todayFraction(30, 0)).toBe(0)
  })
  it("says what a screen reader hears for a floor", () => {
    const tower = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0)
    expect(rowLabel(tower.rows[0])).toBe("Floor 1, First step, you are here, 0 of 14 days")
    expect(rowLabel(tower.rows[1])).toBe("Floor 2, Finding rhythm, 0 of 21 days")
  })
})

