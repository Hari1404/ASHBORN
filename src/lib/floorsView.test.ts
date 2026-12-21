import { describe, expect, it } from "vitest"
import type { DayResult } from "./floorsRules"
import {
  DAYS_MAX,
  GOOD_FROM_LABEL,
  GOOD_FROM_LINE,
  GOOD_FROM_MAX,
  GOOD_FROM_NOTE,
  SETTING_FIELDS,
  SETTING_NOTE,
  NO_AWAY,
  TARGET_MAX,
  awayHeading,
  awayRows,
  buildTower,
  checkDraft,
  checkGoodFrom,
  dayLabel,
  draftOf,
  floorNumber,
  goodFromDraftOf,
  goodFromWhenEmpty,
  headLine,
  keepAway,
  rowLabel,
  shortDate,
  shownMinutes,
  skipButton,
  skipLabel,
  skipStatus,
  skipsLabel,
  todayFraction,
  type SettingDraft,
  type WindowKind,
} from "./floorsView"
import { FAKE_SEED } from "./floorsFakeDb"
import schemaFile from "../../supabase/floors_schema.sql?raw"
import decisionsFile from "../../DECISIONS_FLOORS.md?raw"
import dayColourFile from "../../DECISIONS_DAY_COLOUR.md?raw"
import {
  FLOORS_FORMULA_VERSION,
  addDays,
  catchUpClose,
  createFloorsState,
  currentAttempt,
  pressMoveUp,
  pressSkip,
  setFloorSetting,
  skipBlock,
  type DayInput,
  type FloorSetting,
  type FloorsState,
} from "./floorsRules"

// The tests of src/lib/floorsView.ts (Packet 13D, the days and skips of an opened floor: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F). The states are made by the real rules, so the screen is tested against what the rules really produce.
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
    expect(tower.head).toEqual({ floor: 1, name: "First step", colour: "#989898", attemptNumber: 1, dayNumber: 1, days: 14, target: 60, done: false, summit: false, startsTomorrow: false })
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
  it("after Move Up with START TOMORROW: floor 2 is current but today is not one of its windows, and the head says STARTS TOMORROW (Packet 13H2)", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    for (let i = 0; i < 14; i++) state = closeThrough(state, addDays(DAY0, i + 1), {}, 100)
    const today = addDays(DAY0, 14)
    state = pressMoveUp(state, today, 1, "tomorrow")
    const tower = buildTower(state, LOOKS, today)
    expect(tower.rows[0].state).toBe("cleared")
    expect(tower.rows[1].state).toBe("current")
    expect(kinds(tower.rows[1].windows)).toEqual({ hit: 0, skip: 0, today: 0, blank: 21 })
    expect(tower.head).toMatchObject({ floor: 2, dayNumber: 1, done: false, startsTomorrow: true })
    expect(headLine(tower.head)).toBe("ATTEMPT 1 · STARTS TOMORROW")
    expect(skipButton(skipBlock(state, today)).show).toBe(false)
    // the next day it is day 1 of the floor, with today as its first window
    const next = closeThrough(state, addDays(today, 1), {}, 100)
    const later = buildTower(next, LOOKS, addDays(today, 1))
    expect(later.head.startsTomorrow).toBe(false)
    expect(headLine(later.head)).toBe("ATTEMPT 1 · DAY 1 OF 21")
    expect(later.rows[1].windows[0]).toBe("today")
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
          expect(row.cells.map((c) => c.kind)).toEqual(row.windows)
          expect(row.skipsLeft).toBeGreaterThanOrEqual(0)
          expect(row.skipsLeft).toBeLessThanOrEqual(row.skips)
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

describe("buildTower: the days and the skips of a floor that is opened (Packet 13E)", () => {
  // Floor 1 with its one skip pressed on day 1 and closed as a skip, then a hit on every other day: it is cleared on day 14 and Move Up is pressed on the day after.
  function clearedWithASkip(): { state: FloorsState; today: string } {
    let state = pressSkip(createFloorsState(SETTINGS, DAY0), DAY0).state
    let day = DAY0
    for (let i = 0; i < 14; i++) {
      state = closeThrough(state, addDays(day, 1), {}, i === 0 ? 0 : 100)
      day = addDays(day, 1)
    }
    return { state: pressMoveUp(state, day, 1), today: day }
  }

  it("gives every floor one numbered cell for each of its days, with today first on the first day", () => {
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(rows.map((r) => r.cells.length)).toEqual([14, 21, 28, 35, 42, 49, 56])
    expect(rows[0].cells.slice(0, 3)).toEqual([
      { day: 1, kind: "today", minutes: null },
      { day: 2, kind: "blank", minutes: null },
      { day: 3, kind: "blank", minutes: null },
    ])
    for (const row of rows) {
      expect(row.cells.map((c) => c.day)).toEqual(Array.from({ length: row.days }, (_, i) => i + 1))
      expect(row.cells.map((c) => c.kind)).toEqual(row.windows)
    }
  })

  it("gives a hit day and a skip day their final score in whole minutes (the screen writes SKIP for the second), and today and the days to come none", () => {
    let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 95.7 })
    state = pressSkip(state, "2026-03-02").state
    state = closeThrough(state, "2026-03-03", { "2026-03-02": 12 })
    const row = buildTower(state, LOOKS, "2026-03-03").rows[0]
    expect(row.cells.slice(0, 4)).toEqual([
      { day: 1, kind: "hit", minutes: 95 },
      { day: 2, kind: "skip", minutes: 12 },
      { day: 3, kind: "today", minutes: null },
      { day: 4, kind: "blank", minutes: null },
    ])
  })

  it("gives each floor the skips of its setting, and every skip is left on the first day", () => {
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(rows.map((r) => r.skips)).toEqual([1, 1, 2, 2, 3, 3, 3])
    expect(rows.map((r) => r.skipsLeft)).toEqual([1, 1, 2, 2, 3, 3, 3])
  })

  it("takes a skip off the skips left when its day closes as a skip, and not before", () => {
    let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 100 })
    state = pressSkip(state, "2026-03-02").state
    expect(buildTower(state, LOOKS, "2026-03-02").rows[0].skipsLeft).toBe(1)
    state = closeThrough(state, "2026-03-03", { "2026-03-02": 10 })
    const row = buildTower(state, LOOKS, "2026-03-03").rows[0]
    expect(row.skips).toBe(1)
    expect(row.skipsLeft).toBe(0)
  })

  it("shows a cleared floor with the attempt that cleared it: its skip used and its days", () => {
    const { state, today } = clearedWithASkip()
    const rows = buildTower(state, LOOKS, today).rows
    expect(rows[0].state).toBe("cleared")
    expect(rows[0].skips).toBe(1)
    expect(rows[0].skipsLeft).toBe(0)
    expect(rows[0].cells[0]).toEqual({ day: 1, kind: "skip", minutes: 0 })
    expect(rows[0].cells.slice(1).every((c) => c.kind === "hit" && c.minutes === 100)).toBe(true)
    expect(rows[1].state).toBe("current")
    expect(rows[1].cells[0]).toEqual({ day: 1, kind: "today", minutes: null })
    expect(rows[1].skipsLeft).toBe(1)
  })

  it("keeps the numbers of the attempt that is drawn when a setting is changed, and takes the new ones for a floor not reached", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    state = setFloorSetting(state, 1, { target: 80, days: 21, skips: 2 })
    state = setFloorSetting(state, 3, { days: 30, skips: 4 })
    const rows = buildTower(state, LOOKS, DAY0).rows
    expect([rows[0].target, rows[0].days, rows[0].skips, rows[0].cells.length]).toEqual([60, 14, 1, 14])
    expect([rows[2].days, rows[2].skips, rows[2].skipsLeft, rows[2].cells.length]).toEqual([30, 4, 4, 30])
  })

  it("says what a screen reader hears for a day and for the skip dots", () => {
    expect(dayLabel({ day: 1, kind: "hit", minutes: 95 })).toBe("Day 1, hit, 95 minutes")
    expect(dayLabel({ day: 2, kind: "hit", minutes: 1 })).toBe("Day 2, hit, 1 minute")
    expect(dayLabel({ day: 3, kind: "skip", minutes: 12 })).toBe("Day 3, skipped")
    expect(dayLabel({ day: 4, kind: "today", minutes: null })).toBe("Day 4, today")
    expect(dayLabel({ day: 5, kind: "blank", minutes: null })).toBe("Day 5, to come")
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(skipsLabel(rows[2])).toBe("2 of 2 skips left")
    expect(skipsLabel(rows[0])).toBe("1 of 1 skip left")
    expect(skipsLabel({ ...rows[0], skipsLeft: 0 })).toBe("0 of 1 skip left")
  })
})

describe("floorsView: SKIP TODAY and the settings of a floor (Packet 13F)", () => {
  // the answer of the rules (skipBlock) for each state, made by the real rules
  function blockAfter(make: () => { state: FloorsState; today: string }): ReturnType<typeof skipBlock> {
    const { state, today } = make()
    return skipBlock(state, today)
  }

  it("draws the button open when the rules allow a skip, and shut with no line and nothing pressed", () => {
    const block = blockAfter(() => ({ state: createFloorsState(SETTINGS, DAY0), today: DAY0 }))
    expect(block).toBeNull()
    expect(skipButton(block)).toEqual({ show: true, enabled: true, pressed: false, line: null })
  })

  it("draws it pressed and shut, with no line, once today's skip is pressed (there is no undo)", () => {
    const block = blockAfter(() => ({ state: pressSkip(createFloorsState(SETTINGS, DAY0), DAY0).state, today: DAY0 }))
    expect(block).toBe("already")
    expect(skipButton(block)).toEqual({ show: true, enabled: false, pressed: true, line: null })
    expect(skipLabel(skipButton(block))).toBe("SKIP TODAY, pressed")
    expect(skipStatus(skipButton(block))).toBe("Skip pressed for today.")
    expect(skipLabel(skipButton(null))).toBe("SKIP TODAY")
    expect(skipStatus(skipButton(null))).toBe("")
  })

  it("gives the locked line of DECISIONS_FLOORS.md section 7 for each of the three reasons that have words", () => {
    const last = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-14", {}, 100), today: "2026-03-14" }))
    expect(last).toBe("last_day")
    expect(skipButton(last)).toEqual({ show: true, enabled: false, pressed: false, line: "No skip on a floor's last day." })

    const afterSkip = blockAfter(() => {
      const start = createFloorsState(SETTINGS, DAY0, 3)
      const state = closeThrough(pressSkip(start, DAY0).state, "2026-03-02", {}, 10)
      return { state, today: "2026-03-02" }
    })
    expect(afterSkip).toBe("after_skip")
    expect(skipButton(afterSkip).line).toBe("No skip the day after a skip.")

    const none = blockAfter(() => {
      let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 100 })
      state = pressSkip(state, "2026-03-02").state
      return { state: closeThrough(state, "2026-03-03", { "2026-03-02": 10 }), today: "2026-03-03" }
    })
    expect(none).toBe("no_skips")
    expect(skipButton(none).line).toBe("No skips left in this attempt.")

    for (const line of [skipButton(last).line, skipButton(afterSkip).line, skipButton(none).line]) expect(decisionsFile).toContain(line ?? "never")
  })

  it("draws it shut with no line while a day is not closed yet, and does not draw it while a floor waits for Move Up or after the summit", () => {
    const open = blockAfter(() => ({ state: createFloorsState(SETTINGS, DAY0), today: "2026-03-05" }))
    expect(open).toBe("not_caught_up")
    expect(skipButton(open)).toEqual({ show: true, enabled: false, pressed: false, line: null })

    const waiting = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-15", {}, 100), today: "2026-03-15" }))
    expect(waiting).toBe("not_climbing")
    expect(skipButton(waiting)).toEqual({ show: false, enabled: false, pressed: false, line: null })

    const summit = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0, 7), "2026-04-27", {}, 400), today: "2026-04-27" }))
    expect(summit).toBe("not_climbing")
    expect(skipButton(summit).show).toBe(false)
  })

  it("has for every answer of the rules a button that can be pressed only when the rules allow a skip", () => {
    for (const block of ["not_climbing", "not_caught_up", "already", "last_day", "no_skips", "after_skip"] as const) expect(skipButton(block).enabled).toBe(false)
    expect(skipButton(null).enabled).toBe(true)
  })

  it("writes the three settings with the labels, lines and note that the owner locked (DECISIONS_FLOORS.md section 5)", () => {
    expect(SETTING_FIELDS.map((f) => f.label)).toEqual(["Target", "Days", "Skips"])
    for (const field of SETTING_FIELDS) {
      expect(decisionsFile).toContain("| " + field.key + " | " + field.label + " | " + field.line + " |")
    }
    expect(SETTING_NOTE).toBe("Changes start with your next attempt.")
    expect(decisionsFile).toContain('"' + SETTING_NOTE + '"')
  })

  it("keeps the limits of the check the same as the limits that the database guards (floors_set_setting)", () => {
    expect(schemaFile).toContain("p_target not between 1 and " + String(TARGET_MAX) + " or p_days not between 1 and " + String(DAYS_MAX) + " or p_skips < 0 or p_skips >= p_days")
  })

  it("writes the field Good day from with the words of DECISIONS_DAY_COLOUR.md section 4 (planner's defaults, not locked by the owner)", () => {
    expect(dayColourFile).toContain("| good_from | " + GOOD_FROM_LABEL + " | " + GOOD_FROM_LINE + " |")
    expect(dayColourFile).toContain('"' + GOOD_FROM_NOTE + '"')
    expect(GOOD_FROM_LABEL).toBe("Good day from")
  })

  it("keeps the limit of the minutes for GOOD the same as the limit that the database guards (floors_set_good_from)", () => {
    expect(GOOD_FROM_MAX).toBe(1440)
    expect(schemaFile).toContain("p_good_from not between 1 and " + String(GOOD_FROM_MAX))
    expect(schemaFile).toContain("good_from between 1 and " + String(GOOD_FROM_MAX))
  })

  it("starts the field from the minutes typed for the floor, or from nothing", () => {
    expect(goodFromDraftOf(undefined)).toBe("")
    expect(goodFromDraftOf(100)).toBe("100")
  })

  it("finds nothing to save in a field that is as it was saved, empty or not", () => {
    expect(checkGoodFrom("", undefined)).toEqual({ bad: false, value: null, changed: false })
    expect(checkGoodFrom("100", 100)).toEqual({ bad: false, value: 100, changed: false })
  })

  it("gives the number to save, null for an empty field that empties it, and says what changed", () => {
    expect(checkGoodFrom("100", undefined)).toEqual({ bad: false, value: 100, changed: true })
    expect(checkGoodFrom(" 120 ", 100)).toEqual({ bad: false, value: 120, changed: true })
    expect(checkGoodFrom("", 100)).toEqual({ bad: false, value: null, changed: true })
    expect(checkGoodFrom("   ", 100)).toEqual({ bad: false, value: null, changed: true })
    expect(checkGoodFrom("1", undefined).value).toBe(1)
    expect(checkGoodFrom("1440", undefined).value).toBe(1440)
  })

  it("refuses what is not a whole number from 1 to 1440, and says it is bad", () => {
    for (const text of ["0", "1441", "99999", "100000", "1.5", "-5", "1e2", "ten", "12 5"]) {
      expect(checkGoodFrom(text, 100), text).toEqual({ bad: true, value: null, changed: false })
    }
  })

  it("gives for an empty field the target of the next floor, and on the top floor its own target plus 60 (the same step as the day colour)", () => {
    expect(goodFromWhenEmpty(60, 90)).toBe(90)
    expect(goodFromWhenEmpty(120, 180)).toBe(180)
    expect(goodFromWhenEmpty(300, undefined)).toBe(360)
    // a next floor that is not above this one never gives a good line under the okay line
    expect(goodFromWhenEmpty(300, 200)).toBe(301)
    expect(goodFromWhenEmpty(300, 300)).toBe(301)
  })

  const SAVED: FloorSetting = { floor: 3, target: 120, days: 28, skips: 2 }
  const drafted = (patch: Partial<SettingDraft> = {}): SettingDraft => ({ ...draftOf(SAVED), ...patch })

  it("starts a draft from the saved numbers, and finds nothing to save and nothing wrong in it", () => {
    expect(draftOf(SAVED)).toEqual({ target: "120", days: "28", skips: "2" })
    const check = checkDraft(drafted(), SAVED)
    expect(check.bad).toEqual({ target: false, days: false, skips: false })
    expect(check.values).toEqual({ target: 120, days: 28, skips: 2 })
    expect(check.changed).toBe(false)
  })

  it("finds a change in any one of the three numbers, and gives the numbers as numbers", () => {
    for (const patch of [{ target: "150" }, { days: "30" }, { skips: "3" }, { skips: "0" }]) {
      const check = checkDraft(drafted(patch), SAVED)
      expect(check.changed).toBe(true)
      expect(check.values).toEqual({ ...{ target: 120, days: 28, skips: 2 }, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, Number(v)])) })
    }
    expect(checkDraft(drafted({ target: " 150 " }), SAVED).values?.target).toBe(150)
  })

  it("refuses a target outside 1 to 1440 and days outside 1 to 365, and says which one is wrong", () => {
    for (const target of ["", "0", "1441", "99999", "100000", "1.5", "-5", "1e2", "ten"]) {
      const check = checkDraft(drafted({ target }), SAVED)
      expect(check.bad, "target " + target).toEqual({ target: true, days: false, skips: false })
      expect(check.values).toBeNull()
      expect(check.changed).toBe(false)
    }
    for (const days of ["", "0", "366", "1.5", "x"]) {
      const check = checkDraft(drafted({ days, skips: "0" }), SAVED)
      expect(check.bad.days, "days " + days).toBe(true)
      expect(check.values).toBeNull()
    }
    expect(checkDraft(drafted({ target: "1440" }), SAVED).values?.target).toBe(1440)
    expect(checkDraft(drafted({ target: "1" }), SAVED).values?.target).toBe(1)
    expect(checkDraft(drafted({ days: "365" }), SAVED).values?.days).toBe(365)
    expect(checkDraft(drafted({ days: "1", skips: "0" }), SAVED).values).toEqual({ target: 120, days: 1, skips: 0 })
  })

  it("refuses skips that are not a whole number from 0 up to days - 1, and does not judge the skips by days that are wrong", () => {
    for (const skips of ["", "28", "29", "-1", "1.5", "two"]) {
      const check = checkDraft(drafted({ skips }), SAVED)
      expect(check.bad, "skips " + skips).toEqual({ target: false, days: false, skips: true })
      expect(check.values).toBeNull()
    }
    expect(checkDraft(drafted({ skips: "27" }), SAVED).values?.skips).toBe(27)
    expect(checkDraft(drafted({ skips: "0" }), SAVED).values?.skips).toBe(0)
    // days lowered to the skips: 2 skips need at least 3 days
    expect(checkDraft(drafted({ days: "2" }), SAVED).bad).toEqual({ target: false, days: false, skips: true })
    expect(checkDraft(drafted({ days: "3" }), SAVED).bad.skips).toBe(false)
    // days that are wrong: only the days are said to be wrong
    expect(checkDraft(drafted({ days: "0", skips: "5" }), SAVED).bad).toEqual({ target: false, days: true, skips: false })
  })

  it("accepts for the seven floors of the seed every number that the seed has, and every number that the database accepts at its edges", () => {
    for (const setting of SETTINGS) {
      const check = checkDraft(draftOf(setting), setting)
      expect(check.values).toEqual({ target: setting.target, days: setting.days, skips: setting.skips })
      expect(check.changed).toBe(false)
    }
    expect(checkDraft({ target: "1440", days: "365", skips: "364" }, SAVED).values).toEqual({ target: 1440, days: 365, skips: 364 })
  })
})

describe("the away sheet (Packet 13G)", () => {
  const day = (date: string, status: DayResult["status"]): DayResult => ({ date, score: 0, sessions: 0, formulaVersion: 2, status, floor: 1, attemptId: 1 })

  it("writes a date as month and day, without a zero", () => {
    expect(shortDate("2026-12-07")).toBe("DEC 7")
    expect(shortDate("2027-01-31")).toBe("JAN 31")
  })

  it("makes one row per judged day, oldest first, and none for a day that is not judged", () => {
    const rows = awayRows([day("2026-12-07", "hit"), day("2026-12-08", "skip"), day("2026-12-09", "miss"), day("2026-12-10", "not_judged")])
    expect(rows.map((r) => [r.label, r.word])).toEqual([["DEC 7", "HIT"], ["DEC 8", "SKIP"], ["DEC 9", "MISS"]])
  })

  it("puts the dates in the heading, or one date for one day", () => {
    expect(awayHeading(awayRows([day("2026-12-07", "hit"), day("2026-12-09", "miss")]))).toBe("DEC 7 – DEC 9")
    expect(awayHeading(awayRows([day("2026-12-07", "miss")]))).toBe("DEC 7")
    expect(awayHeading([])).toBe("")
  })

  it("opens when the hook says so, and not for a single ordinary day", () => {
    const miss = [day("2026-12-07", "miss")]
    expect(keepAway(NO_AWAY, miss, true)).toEqual({ seen: miss, days: miss, open: true })
    const hit = [day("2026-12-07", "hit")]
    expect(keepAway(NO_AWAY, hit, false)).toEqual({ seen: hit, days: [], open: false })
  })

  it("keeps the unread days and adds the new ones while it is open, and does not come back after OK", () => {
    const first = [day("2026-12-07", "miss"), day("2026-12-08", "miss")]
    const open = keepAway(NO_AWAY, first, true)
    expect(keepAway(open, first, true)).toBe(open)
    const next = keepAway(open, [day("2026-12-09", "hit")], false)
    expect(next.open).toBe(true)
    expect(next.days.map((r) => r.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"])
    const ok = { ...next, open: false }
    expect(keepAway(ok, next.seen as DayResult[], false)).toBe(ok)
    expect(keepAway(ok, [day("2026-12-10", "hit")], false).open).toBe(false)
  })
})

