# PACKET 13D: THE FLOORS SCREEN (the fifth screen, #floors: the tower drawn from the real state, today's live score and the start step; nothing opens, skips or moves up yet)

Paste this one line into the agent: Execute packets/PACKET_13D_FLOORS_SCREEN.md exactly as written. Do not decide anything.

Kind: build. No SQL, no new package, no change in Supabase. Written by the planner on 2026-12-12. Part 1 is done by the agent (five new files, eight edited files, a commit). Part 2 is a try-out by the owner on his laptop and phone.

Step 0, the rules and DONE-CHECK 3 were changed on 2026-12-12 (after the first run stopped at Step 0 because `DECISIONS_DAY_SCORE.md` was a changed file in the owner's project) to allow that ONE changed file, by name. Nothing else in this packet changed.

Step 0 got a fourth check on 2026-12-12 (after the second run passed everything except `npm test`: the font package of Packet 13C0, `@fontsource-variable/geist-mono`, was in package.json but not installed in the owner's node_modules, and `src/floors.css` is the first file that imports it).

Already tried by the planner on a fresh clone of learn-12B2 at 3bfe6a9 (Packet 13C): this packet was applied by a script that reads it the way the agent does (it makes the five files, compares their fingerprints and does every FIND/REPLACE), and then `node scripts/check-tags.mjs` printed `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1027 anchors, 486 classes, 145 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed 97 files and 4070 tests passed (before this packet: 95 files and 4030 tests); `npm run build` passed.

The test file floorsView.test.ts got a time limit of 30000 ms on its one heavy test (`holds on every day of 12 lives`) on 2026-12-12 (the third run: alone it takes about 2.3 s, but in the full `npm test` of 97 files it hit the 5000 ms default and timed out). Only the last line of that test changed (`})` became `}, 30000)`), so the file has the same 215 lines; its fingerprint in Step 1 is the new one.

## GOAL
Give Floors its screen. A fifth screen at the page address `#floors`, last in the menu. Before Floors is started it shows one step: a START FLOORS button (the only thing that starts Floors, so day 1 never begins unseen). After that it draws the seven floors from the real state (highest on top, the car on the current floor, a lit shaft, one window for every day of the attempt, one pulsing window for today), and today's live score from the Pro Timer's day number, with its target and a bar. Nothing opens, skips or moves up yet: those are Packets 13E to 13H. It is one centered column, at most 520 px wide, so a laptop shows the phone look (the real desktop layout is Packet 13J).

## RULES FOR THE AGENT (read first)
- Create ONLY the five files below and edit ONLY the five files and three documents named below. Make no other file (no helper scripts, no notes, no test pages).
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors and do not press START FLOORS: that is the owner's, in Part 2. Decide nothing. Copy the files exactly: do not rewrite, improve or rename anything, and do not "fix" a word or a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit is `3bfe6a9` (Packet 13C); and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because the last step stages by name and never takes them), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet does not touch that file, never stages it and never reverts it). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. That includes ` M` on any file other than `DECISIONS_DAY_SCORE.md`. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 5.) If it prints anything: STOP and report the raw output.
Then check that none of the five new files exists yet: `Test-Path src/lib/floorsView.ts, src/lib/floorsView.test.ts, src/components/FloorsScreen.tsx, src/components/FloorsScreen.test.tsx, src/floors.css`. Expected: five lines, all `False`. If any is `True`: STOP and report the raw output.
Then check that the font of Packet 13C0 is installed: `Test-Path "node_modules/@fontsource-variable/geist-mono"`. Expected: `True`. If it is `False`: STOP and report the raw output, and say that the owner must run `npm ci` in the project and start again. (Reason: `src/floors.css` imports this font; without it the new test file fails to load.)

## STEP 1: Create the five files
Write each file with EXACTLY the content between its BEGIN FILE and END FILE lines (those two lines are not part of the file).

### FILE: src/lib/floorsView.ts
BEGIN FILE
import { addDays, currentAttempt, type FloorAttempt, type FloorsState } from "@/lib/floorsRules"
import type { FloorLook } from "@/lib/floorsApi"

// AB:FLOORS.VIEW:START
// What the Floors screen draws, worked out from the state of the rules (floorsRules.ts) and the looks of the floors (name, colour, glyph, from the database).
// Plain values and functions only: no screen, no database, no clock. Nothing here judges a day: a window is lit because the rules closed that day as a hit or a skip.
// The windows of a floor: the current floor shows the current attempt, a cleared floor shows the attempt that cleared it, a future floor shows blank windows.
// The number of windows is the Days of that attempt (copied from the settings when it started), or the Days of the setting for a floor not reached yet. Never a fixed number.
// No window is ever red: a miss ends an attempt, and the attempt that is drawn never holds one (DECISIONS_FLOORS: misses live in the away sheet and the attempt history).
// Today's window is the first blank window of the current attempt, and only while the days are closed through yesterday and the attempt is still being climbed.
// See CONNECTIONS.md C106.

export type WindowKind = "hit" | "skip" | "today" | "blank"
export type RowState = "cleared" | "current" | "future"

export type TowerRow = {
  floor: number
  name: string
  colour: string
  glyph: string
  target: number
  days: number
  state: RowState
  windows: WindowKind[]
  // the current floor with every day done: Move Up is waiting
  waiting: boolean
}

export type TowerHead = {
  floor: number
  name: string
  colour: string
  // the number of this attempt on this floor (attempts that ended before any hit or skip day are not counted)
  attemptNumber: number
  dayNumber: number
  days: number
  target: number
  // the floor is done: every day is a hit or a skip (waiting for Move Up) or the summit is reached
  done: boolean
  summit: boolean
}

export type TowerView = {
  // floor 1 first; the screen draws the last one on top
  rows: TowerRow[]
  head: TowerHead
}

const FALLBACK_COLOUR = "#989898"

function litDays(state: FloorsState, attempt: FloorAttempt): WindowKind[] {
  const out: WindowKind[] = []
  for (const r of state.results) {
    if (r.attemptId !== attempt.id) continue
    if (r.status === "hit") out.push("hit")
    else if (r.status === "skip") out.push("skip")
  }
  return out
}

function fill(lit: WindowKind[], days: number): WindowKind[] {
  return Array.from({ length: days }, (_, i) => lit[i] ?? "blank")
}

export function buildTower(state: FloorsState, looks: FloorLook[], today: string): TowerView {
  const cur = currentAttempt(state)
  const rows: TowerRow[] = state.settings.map((setting) => {
    const look = looks.find((l) => l.floor === setting.floor)
    const base = {
      floor: setting.floor,
      name: look?.name ?? "Floor " + String(setting.floor),
      colour: look?.colour ?? FALLBACK_COLOUR,
      glyph: look?.glyph ?? "",
    }
    if (setting.floor < cur.floor || (setting.floor === cur.floor && state.summit)) {
      const cleared = [...state.attempts].reverse().find((a) => a.floor === setting.floor && a.endReason === "cleared")
      const days = cleared ? cleared.days : setting.days
      return {
        ...base,
        target: cleared ? cleared.target : setting.target,
        days,
        state: "cleared" as const,
        windows: cleared ? fill(litDays(state, cleared), days) : fill([], days),
        waiting: false,
      }
    }
    if (setting.floor === cur.floor) {
      const lit = litDays(state, cur)
      const windows = fill(lit, cur.days)
      const climbing = !state.ready && state.lastClosed === addDays(today, -1)
      if (climbing && lit.length < cur.days) windows[lit.length] = "today"
      return { ...base, target: cur.target, days: cur.days, state: "current" as const, windows, waiting: state.ready }
    }
    return { ...base, target: setting.target, days: setting.days, state: "future" as const, windows: fill([], setting.days), waiting: false }
  })
  const here = rows.find((r) => r.floor === cur.floor)
  const earlier = state.attempts.filter((a) => a.floor === cur.floor && a.id < cur.id && a.done > 0).length
  const done = state.ready || state.summit
  const head: TowerHead = {
    floor: cur.floor,
    name: here?.name ?? "Floor " + String(cur.floor),
    colour: here?.colour ?? FALLBACK_COLOUR,
    attemptNumber: earlier + 1,
    dayNumber: done ? cur.days : Math.min(cur.done + 1, cur.days),
    days: cur.days,
    target: cur.target,
    done,
    summit: state.summit,
  }
  return { rows, head }
}

// "03": the floor number as the screen shows it.
export function floorNumber(floor: number): string {
  return String(floor).padStart(2, "0")
}

// The line at the top right: "ATTEMPT 2 · DAY 11 OF 28", or "ATTEMPT 2 · CLEARED" when the floor is done.
export function headLine(head: TowerHead): string {
  const day = head.done ? "CLEARED" : "DAY " + String(head.dayNumber) + " OF " + String(head.days)
  return "ATTEMPT " + String(head.attemptNumber) + " · " + day
}

// How many of today's minutes the screen shows: whole minutes, rounded down, so that 44.6 of 45 is never shown as 45.
export function shownMinutes(minutes: number): number {
  return Math.max(0, Math.floor(minutes))
}

// 0 to 1: how full today's window and the bar under the score are. Display only: the day is never judged from this.
export function todayFraction(minutes: number | null, target: number): number {
  if (minutes === null || !(target > 0)) return 0
  return Math.min(1, Math.max(0, minutes / target))
}

// What a screen reader says for a floor.
export function rowLabel(row: TowerRow): string {
  const lit = row.windows.filter((w) => w === "hit" || w === "skip").length
  const place = row.state === "current" ? ", you are here" : row.state === "cleared" ? ", cleared" : ""
  return "Floor " + String(row.floor) + ", " + row.name + place + ", " + String(lit) + " of " + String(row.days) + " days"
}
// AB:FLOORS.VIEW:END
END FILE

### FILE: src/lib/floorsView.test.ts
BEGIN FILE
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
END FILE

### FILE: src/components/FloorsScreen.tsx
BEGIN FILE
import { useEffect, useState, type CSSProperties } from "react"
import { buildTower, floorNumber, headLine, rowLabel, shownMinutes, todayFraction } from "@/lib/floorsView"
import { realPorts, type FloorsPorts } from "@/lib/floorsSync"
import { useFloors } from "@/lib/useFloors"
import "../floors.css"

// AB:FLOORS.SCREEN:START
// The Floors screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Nothing else yet:
// no floor opens, no skip, no Move Up, no away sheet (Packets 13E to 13H).
// The state comes from useFloors (the FLOORS.HOOK row of CODE_MAP.md); what is drawn is worked out in src/lib/floorsView.ts (the FLOORS.VIEW row). Nothing here judges a day.
// Floors never starts by itself: the state "not_started" shows the start step, and only its button calls start() (Day 1 is the day it is pressed, floor 1).
// Today's live score is asked of the day score of the Pro Timer (ports.dayScore) when the screen opens, every minute, and when the page comes back to the front. It is display only.
// A reading that fails after the tower was drawn keeps the tower and says so in one line. Without any reading there is the start step, a loading line or a problem line with a button.
// The screen is one centered column, at most 520 px wide, so that a laptop shows the phone look (the real desktop layout is Packet 13J).
// The words are defaults of Packet 13D that the owner may change (DECISIONS_FLOORS.md section 7 has the locked ones: CLEARED). The menu is beside the main element, as for the other screens (CONNECTIONS.md C25).
// See CONNECTIONS.md C106.
export const LIVE_SCORE_MS = 60000

function useLiveScore(ports: FloorsPorts, today: string | null): number | null {
  const [score, setScore] = useState<{ day: string; minutes: number } | null>(null)
  useEffect(() => {
    if (today === null) return
    const day = today
    let alive = true
    let latest = 0
    async function read(): Promise<void> {
      const mine = ++latest
      try {
        const answer = await ports.dayScore(day)
        if (alive && mine === latest) setScore({ day, minutes: answer.creditedMinutes })
      } catch {
        // the last number stays; a lost connection is already said by the tower
      }
    }
    function onBack(): void {
      if (document.visibilityState === "visible") void read()
    }
    void read()
    const timer = window.setInterval(() => void read(), LIVE_SCORE_MS)
    document.addEventListener("visibilitychange", onBack)
    window.addEventListener("focus", onBack)
    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onBack)
      window.removeEventListener("focus", onBack)
    }
  }, [ports, today])
  return score !== null && score.day === today ? score.minutes : null
}

function colourOf(colour: string): CSSProperties {
  return { "--ab-floors-c": colour } as CSSProperties
}

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
  const floors = useFloors(ports)
  const minutes = useLiveScore(ports, floors.state !== null ? floors.today : null)

  if (floors.state !== null && floors.today !== null && floors.looks.length > 0) {
    const tower = buildTower(floors.state, floors.looks, floors.today)
    const { head } = tower
    const fraction = todayFraction(minutes, head.target)
    const lost = floors.status === "offline" || floors.status === "problem"
    return (
      <main className="ab-floors" data-status={floors.status}>
        <div className="ab-floors-col">
          <header className="ab-floors-head">
            <p className="ab-floors-bar">
              <span>FLOORS</span>
              <span>{headLine(head)}</span>
            </p>
            <div className="ab-floors-now" style={colourOf(head.colour)}>
              <div>
                <p className="ab-floors-num">{floorNumber(head.floor)}</p>
                <p className="ab-floors-name">{head.name}</p>
              </div>
              <div className="ab-floors-today">
                <span>TODAY</span>
                <span className="ab-floors-score">
                  {minutes === null ? "–" : shownMinutes(minutes)}
                  {head.done ? null : <small> / {head.target}</small>}
                </span>
                {head.done ? null : (
                  <span className="ab-floors-meter">
                    <u style={{ transform: "scaleX(" + String(fraction) + ")" }} />
                  </span>
                )}
              </div>
            </div>
          </header>
          <ol className="ab-floors-tower" aria-label="The floors">
            {[...tower.rows].reverse().map((row) => (
              <li
                key={row.floor}
                className="ab-floors-row"
                data-state={row.state}
                data-here={row.floor === head.floor ? "on" : undefined}
                style={colourOf(row.colour)}
                aria-label={rowLabel(row)}
              >
                <span className="ab-floors-shaft" data-lit={row.floor <= head.floor ? "on" : undefined}>
                  {row.floor === head.floor ? <span className="ab-floors-car" /> : null}
                </span>
                <span className="ab-floors-no">{floorNumber(row.floor)}</span>
                <span className="ab-floors-wins" aria-hidden="true">
                  {row.windows.map((kind, i) => (
                    <span
                      key={i}
                      className="ab-floors-win"
                      data-kind={kind}
                      style={kind === "today" ? ({ "--ab-floors-p": fraction } as CSSProperties) : undefined}
                    />
                  ))}
                </span>
              </li>
            ))}
          </ol>
          {floors.waitingOn !== null ? <p className="ab-floors-line">A timer from {floors.waitingOn} is still running. That day stays open until it ends.</p> : null}
          {lost ? <p className="ab-floors-line">{floors.status === "offline" ? "No connection. This is the last reading." : "Floors could not be read. This is the last reading."}</p> : null}
        </div>
      </main>
    )
  }

  if (floors.status === "not_started") {
    return (
      <main className="ab-floors" data-status="not_started">
        <div className="ab-floors-start">
          <p className="ab-floors-bar">
            <span>FLOORS</span>
          </p>
          <p className="ab-floors-big">01</p>
          <p className="ab-floors-line">Day 1 is today, on floor 1.</p>
          <button className="ab-floors-button" type="button" disabled={floors.busy} onClick={() => void floors.start()}>
            START FLOORS
          </button>
        </div>
      </main>
    )
  }

  if (floors.status === "loading") {
    return (
      <main className="ab-floors" data-status="loading">
        <div className="ab-floors-start">
          <p className="ab-floors-bar">
            <span>FLOORS</span>
          </p>
          <p className="ab-floors-line">LOADING</p>
        </div>
      </main>
    )
  }

  return (
    <main className="ab-floors" data-status={floors.status}>
      <div className="ab-floors-start">
        <p className="ab-floors-bar">
          <span>FLOORS</span>
        </p>
        <p className="ab-floors-line">{floors.status === "offline" ? "No connection. Floors needs one." : "Floors could not be read."}</p>
        {floors.status === "problem" && floors.problem !== null ? <p className="ab-floors-small">{floors.problem}</p> : null}
        <button className="ab-floors-button" type="button" disabled={floors.busy} onClick={() => void floors.refresh()}>
          TRY AGAIN
        </button>
      </div>
    </main>
  )
}
// AB:FLOORS.SCREEN:END
END FILE

### FILE: src/components/FloorsScreen.test.tsx
BEGIN FILE
// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real database client is never made: no test calls the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))

import FloorsScreen, { LIVE_SCORE_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
import { fakePorts, newWorld, type FakeWorld } from "@/lib/floorsFakeDb"
import { startFloors, type FloorsPorts } from "@/lib/floorsSync"

// The tests of src/components/FloorsScreen.tsx (Packet 13D). The state is made by the real rules behind a fake database.
const DAY0 = "2026-03-01"

function noonOf(day: string): number {
  return Date.parse(day + "T12:00:00Z")
}

let w: FakeWorld
let ports: FloorsPorts
let root: Root | null = null
let container: HTMLElement | null = null

async function settle(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

async function mount(): Promise<void> {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(createElement(FloorsScreen, { ports }))
    await vi.advanceTimersByTimeAsync(0)
  })
}

function goTo(day: string): void {
  w.nowMs = noonOf(day)
  w.db.utcToday = day
}

function text(selector: string): string {
  return container?.querySelector(selector)?.textContent ?? ""
}

function all(selector: string): Element[] {
  return Array.from(container?.querySelectorAll(selector) ?? [])
}

function kindsOfHere(): string[] {
  return all('[data-here="on"] .ab-floors-win').map((e) => e.getAttribute("data-kind") ?? "")
}

function styleOf(selector: string): CSSStyleDeclaration {
  const element = container?.querySelector<HTMLElement>(selector) ?? null
  if (element === null) throw new Error("not found: " + selector)
  return element.style
}

function barScale(): string {
  return styleOf(".ab-floors-meter u").transform
}

async function click(label: string): Promise<void> {
  const button = all("button").find((b) => b.textContent === label) as HTMLButtonElement | undefined
  expect(button).toBeDefined()
  await act(async () => {
    button?.click()
    await vi.advanceTimersByTimeAsync(0)
  })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(Date.parse("2026-03-01T12:00:00Z"))
  w = newWorld(DAY0, noonOf(DAY0))
  ports = fakePorts(w)
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true })
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("FloorsScreen: before the first reading and before Floors was started", () => {
  it("says LOADING until the first reading arrives", () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root?.render(createElement(FloorsScreen, { ports })))
    expect(container.querySelector(".ab-floors")?.getAttribute("data-status")).toBe("loading")
    expect(container.textContent).toContain("LOADING")
    expect(all(".ab-floors-tower")).toHaveLength(0)
  })

  it("shows the start step, and does not start Floors by itself", async () => {
    await mount()
    await settle(LIVE_SCORE_MS * 3)
    expect(text(".ab-floors")).toContain("START FLOORS")
    expect(text(".ab-floors")).toContain("Day 1 is today, on floor 1.")
    expect(all(".ab-floors-tower")).toHaveLength(0)
    expect(await ports.load()).toBeNull()
  })

  it("starts Floors only when the button is pressed, and then draws the tower with day 1 of floor 1 as today", async () => {
    await mount()
    await click("START FLOORS")
    expect(all(".ab-floors-row")).toHaveLength(7)
    expect(text(".ab-floors-num")).toBe("01")
    expect(text(".ab-floors-name")).toBe("First step")
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · DAY 1 OF 14")
    expect(all('[data-here="on"]')).toHaveLength(1)
    expect(container?.querySelector('[data-here="on"]')?.getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
    expect(kindsOfHere()).toEqual(["today", ...Array<string>(13).fill("blank")])
    expect(await ports.load()).not.toBeNull()
  })
})

describe("FloorsScreen: the tower from real data", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  it("draws the highest floor on top, the car and the lit shaft up to the current floor", async () => {
    await startedAt(DAY0)
    await mount()
    const rows = all(".ab-floors-row")
    expect(rows.map((r) => r.querySelector(".ab-floors-no")?.textContent)).toEqual(["07", "06", "05", "04", "03", "02", "01"])
    expect(container?.querySelector(".ab-floors-col .ab-floors-tower")).not.toBeNull()
    expect(all(".ab-floors-car")).toHaveLength(1)
    expect(rows[6].querySelector(".ab-floors-car")).not.toBeNull()
    expect(rows.map((r) => r.querySelector(".ab-floors-shaft")?.getAttribute("data-lit"))).toEqual([null, null, null, null, null, null, "on"])
    expect(rows.map((r) => r.querySelectorAll(".ab-floors-win").length)).toEqual([56, 49, 42, 35, 28, 21, 14])
  })

  it("lights a hit for every closed day and puts today after them", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100, sessions: 1 }
    w.scores["2026-03-02"] = { minutes: 100, sessions: 1 }
    w.scores["2026-03-03"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-04")
    await mount()
    expect(kindsOfHere()).toEqual(["hit", "hit", "hit", "today", ...Array<string>(10).fill("blank")])
    expect(text(".ab-floors-bar")).toContain("DAY 4 OF 14")
    expect(all('[data-kind="miss"]')).toHaveLength(0)
  })

  it("shows today's live score with the target, a bar and a window that fills, and updates it every minute", async () => {
    await startedAt(DAY0)
    w.scores[DAY0] = { minutes: 33.6, sessions: 1 }
    await mount()
    expect(text(".ab-floors-score")).toBe("33 / 60")
    expect(barScale()).toBe("scaleX(0.56)")
    expect(styleOf('[data-kind="today"]').getPropertyValue("--ab-floors-p")).toBe("0.56")
    w.scores[DAY0] = { minutes: 70, sessions: 2 }
    await settle(LIVE_SCORE_MS)
    expect(text(".ab-floors-score")).toBe("70 / 60")
    expect(barScale()).toBe("scaleX(1)")
    expect(kindsOfHere()[0]).toBe("today")
  })

  it("shows a dash when the live score cannot be read, and still draws the tower", async () => {
    await startedAt(DAY0)
    ports = { ...ports, dayScore: async () => Promise.reject(new Error("no score")) }
    await mount()
    expect(text(".ab-floors-score")).toContain("–")
    expect(barScale()).toBe("scaleX(0)")
    expect(all(".ab-floors-row")).toHaveLength(7)
  })

  it("hides the target and the bar when the floor is done, and says CLEARED", async () => {
    await startedAt(DAY0)
    for (let i = 0; i < 14; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes: 100, sessions: 1 }
    goTo("2026-03-15")
    await mount()
    expect(text(".ab-floors-bar")).toContain("ATTEMPT 1 · CLEARED")
    expect(kindsOfHere()).toEqual(Array<string>(14).fill("hit"))
    expect(all(".ab-floors-meter")).toHaveLength(0)
    expect(text(".ab-floors-score")).not.toContain("/")
  })

  it("says in one line which day a running timer holds open", async () => {
    await startedAt(DAY0)
    goTo("2026-03-04")
    w.open = { started_at: "2026-03-02T10:00:00+00:00", tz: "UTC", status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
    await mount()
    expect(text(".ab-floors")).toContain("A timer from 2026-03-02 is still running. That day stays open until it ends.")
  })
})

describe("FloorsScreen: no connection and problems", () => {
  it("says there is no connection and tries again when the button is pressed", async () => {
    w.down = new FloorsError("NO_CONNECTION")
    await mount()
    expect(text(".ab-floors")).toContain("No connection. Floors needs one.")
    w.down = null
    await click("TRY AGAIN")
    expect(text(".ab-floors")).toContain("START FLOORS")
  })

  it("names the problem in small letters", async () => {
    w.down = new FloorsError("BAD_REPLY")
    await mount()
    expect(text(".ab-floors")).toContain("Floors could not be read.")
    expect(text(".ab-floors-small")).toBe("BAD_REPLY")
  })

  it("keeps the tower and says so in one line when a later reading is lost", async () => {
    goTo(DAY0)
    await startFloors(ports)
    await mount()
    expect(all(".ab-floors-row")).toHaveLength(7)
    w.down = new FloorsError("NO_CONNECTION")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(all(".ab-floors-row")).toHaveLength(7)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})
END FILE

### FILE: src/floors.css
BEGIN FILE
/* Styles of the Floors screen. Tag: see CODE_MAP.md in the project root. */

@import "@fontsource-variable/syne";
@import "@fontsource-variable/geist-mono";

/* AB:FLOORS.SCREEN:START */
/* The look is the approved one (desktop/floors_v2_inplace.html of the planner): a lit building at night, a window for every day, a car on a shaft on the left. Phone first.
   --ab-floors-c is the colour of the floor (set on the element by the screen from the database), --ab-floors-p how full today's window is (0 to 1).
   States are data attributes, not classes. Nothing opens or moves yet (Packets 13E to 13J). The only motion is two things, both on transform or opacity: the bar under the score slides when a new
   reading arrives (once a minute at most), and the soft glow of today's window breathes. Both stop for reduced motion. */
.ab-floors {
  --ab-floors-c: #989898;
  --ab-floors-p: 0;
  --ab-floors-line: rgba(255, 255, 255, 0.12);
  --ab-floors-ink2: rgba(255, 255, 255, 0.64);
  --ab-floors-ink3: rgba(255, 255, 255, 0.5);
  --ab-floors-ease: cubic-bezier(0.23, 1, 0.32, 1);
  position: relative;
  box-sizing: border-box;
  min-height: 100dvh;
  padding: 72px 0 40px;
  background: #000;
  color: #f2f2f2;
  font-family: "Geist Mono Variable", ui-monospace, Menlo, Consolas, monospace;
}

/* One centered column: the phone look at any width. The desktop layout is Packet 13J. */
.ab-floors-col {
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
}

.ab-floors-head {
  padding: 0 20px;
}

.ab-floors-bar {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--ab-floors-ink2);
}

.ab-floors-now {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  padding: 12px 0 18px;
}

.ab-floors-num,
.ab-floors-big {
  margin: 0;
  font: 800 52px/52px "Syne Variable", "Arial Black", system-ui, sans-serif;
  letter-spacing: -0.04em;
  color: var(--ab-floors-c);
  filter: drop-shadow(0 0 22px color-mix(in srgb, var(--ab-floors-c) 45%, transparent));
}

.ab-floors-name {
  margin: 6px 0 0;
  font: 700 15px "Syne Variable", system-ui, sans-serif;
  letter-spacing: -0.01em;
}

.ab-floors-today {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 112px;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--ab-floors-ink2);
}

.ab-floors-score {
  margin-top: 4px;
  font-size: 26px;
  letter-spacing: 0;
  color: #f2f2f2;
  font-variant-numeric: tabular-nums;
}

.ab-floors-score small {
  font-size: 0.58em;
  color: var(--ab-floors-ink3);
}

/* The bar is as wide as its box all the time and is drawn shorter with scaleX, so that a new reading moves it without a layout pass. */
.ab-floors-meter {
  position: relative;
  align-self: stretch;
  height: 2px;
  margin-top: 8px;
  background: var(--ab-floors-line);
}

.ab-floors-meter u {
  position: absolute;
  inset: 0;
  background: var(--ab-floors-c);
  box-shadow: 0 0 10px var(--ab-floors-c);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 300ms var(--ab-floors-ease);
}

.ab-floors-tower {
  position: relative;
  margin: 0 16px;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--ab-floors-line);
}

.ab-floors-row {
  position: relative;
  display: grid;
  grid-template-columns: 28px 58px 1fr;
  align-items: center;
  height: 64px;
  padding-right: 6px;
  border-bottom: 1px solid var(--ab-floors-line);
}

.ab-floors-row[data-here="on"] {
  background: linear-gradient(90deg, transparent 30%, color-mix(in srgb, var(--ab-floors-c) 8%, transparent));
}

.ab-floors-row[data-state="cleared"],
.ab-floors-row[data-state="current"] {
  box-shadow: inset 0 -24px 34px -30px color-mix(in srgb, var(--ab-floors-c) 16%, transparent);
}

.ab-floors-shaft {
  position: relative;
  align-self: stretch;
}

.ab-floors-shaft::before {
  content: "";
  position: absolute;
  left: 14px;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--ab-floors-line);
}

.ab-floors-shaft[data-lit="on"]::before {
  background: var(--ab-floors-c);
  box-shadow: 0 0 8px var(--ab-floors-c);
}

.ab-floors-car {
  position: absolute;
  left: 7px;
  top: calc(50% - 12px);
  width: 15px;
  height: 24px;
  box-sizing: border-box;
  border-radius: 4px;
  background: #000;
  border: 1px solid var(--ab-floors-c);
  box-shadow:
    0 0 14px var(--ab-floors-c),
    inset 0 0 8px color-mix(in srgb, var(--ab-floors-c) 60%, transparent);
}

.ab-floors-no {
  font: 800 22px/1 "Syne Variable", system-ui, sans-serif;
  letter-spacing: -0.04em;
  color: rgba(255, 255, 255, 0.2);
}

.ab-floors-row[data-state="cleared"] .ab-floors-no,
.ab-floors-row[data-state="current"] .ab-floors-no {
  color: var(--ab-floors-c);
}

.ab-floors-row[data-here="on"] .ab-floors-no {
  text-shadow: 0 0 16px var(--ab-floors-c);
}

.ab-floors-wins {
  display: flex;
  gap: 1px;
  height: 28px;
}

.ab-floors-win {
  position: relative;
  flex: 1;
  min-width: 0;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.08);
}

.ab-floors-win:nth-child(7n):not(:last-child) {
  margin-right: 3px;
}

.ab-floors-row[data-state="future"] .ab-floors-win {
  background: rgba(255, 255, 255, 0.045);
}

.ab-floors-win[data-kind="hit"] {
  background: var(--ab-floors-c);
  box-shadow: 0 0 8px color-mix(in srgb, var(--ab-floors-c) 50%, transparent);
}

.ab-floors-win[data-kind="skip"] {
  background: color-mix(in srgb, var(--ab-floors-c) 16%, transparent);
  box-shadow: inset 0 0 0 1px var(--ab-floors-c);
}

.ab-floors-win[data-kind="today"] {
  background: linear-gradient(to top, var(--ab-floors-c) calc(var(--ab-floors-p) * 100%), rgba(255, 255, 255, 0.1) 0);
  box-shadow: inset 0 0 0 1px #fff;
}

/* The glow of today's window is a still shadow on its own layer; only the opacity of that layer changes, so the loop costs no paint. */
.ab-floors-win[data-kind="today"]::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 14px color-mix(in srgb, var(--ab-floors-c) 70%, transparent);
  opacity: 0;
  animation: ab-floors-pulse 1.6s ease-in-out infinite;
}

@keyframes ab-floors-pulse {
  50% {
    opacity: 1;
  }
}

.ab-floors-line {
  margin: 16px 20px 0;
  font-size: 12px;
  line-height: 1.6;
  letter-spacing: 0.05em;
  color: var(--ab-floors-ink2);
}

.ab-floors-small {
  margin: 8px 20px 0;
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--ab-floors-ink3);
}

.ab-floors-start {
  box-sizing: border-box;
  max-width: 520px;
  margin: 0 auto;
  padding: 0 20px;
}

.ab-floors-start .ab-floors-bar {
  margin-bottom: 18px;
}

.ab-floors-start .ab-floors-line {
  margin-left: 0;
  margin-right: 0;
}

.ab-floors-button {
  display: block;
  width: 100%;
  max-width: 350px;
  height: 56px;
  margin-top: 24px;
  border: 0;
  border-radius: 14px;
  background: #fff;
  color: #000;
  font: 600 12px "Geist Mono Variable", ui-monospace, monospace;
  letter-spacing: 0.14em;
  cursor: pointer;
  transition: transform 160ms var(--ab-floors-ease);
}

.ab-floors-button:active:not(:disabled) {
  transform: scale(0.97);
}

.ab-floors-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.ab-floors-button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .ab-floors-win[data-kind="today"]::after {
    animation: none;
  }
  .ab-floors-meter u,
  .ab-floors-button {
    transition: none;
  }
}
/* AB:FLOORS.SCREEN:END */
END FILE

## STEP 2: Check that the five files are exactly right
Run this ONE command (it prints one line per file: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("src/lib/floorsView.ts","src/lib/floorsView.test.ts","src/components/FloorsScreen.tsx","src/components/FloorsScreen.test.tsx","src/floors.css")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these five lines:
```
src/lib/floorsView.ts 2eae86837d312535bf5ed227054af1054f60963a622f8f1961cd4e333677a2ef
src/lib/floorsView.test.ts 34a55289064357b23c1b06b369386870567a8440bbd43372750820b09ddad1ca
src/components/FloorsScreen.tsx 1be0cbd927f8a7bf45dfb9e400819db41c43b309f2be4e61dbff9bc8e0cd2f82
src/components/FloorsScreen.test.tsx 34200866d3611140121b6b5a950b735cdddb0f8d6970b710c92d84df5dd13edc
src/floors.css c5113f2ca426404c81088d26f8fa28c7b2e42d2d3b657b94adf8f54cf1e7d4c0
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: floorsView.ts 141, floorsView.test.ts 215, FloorsScreen.tsx 171, FloorsScreen.test.tsx 232, floors.css 314.)

## STEP 3: Edit the three source files and the two test files
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT src/lib/screens.ts 1
FIND:
BEGIN TEXT
// The four screens of the app, and how the page address (for example #timer) chooses one of them.
END TEXT
REPLACE WITH:
BEGIN TEXT
// The five screens of the app, and how the page address (for example #timer) chooses one of them.
// Floors (#floors, Packet 13D) is the fifth and comes last in the menu (a default of Packet 13D that the owner may change). It has no sub-addresses: #floors/anything opens the Overview, as for the Pro Timer and the Calendar.
END TEXT

### EDIT src/lib/screens.ts 2
FIND:
BEGIN TEXT
export type ScreenId = "overview" | "timer" | "calendar" | "guide"
END TEXT
REPLACE WITH:
BEGIN TEXT
export type ScreenId = "overview" | "timer" | "calendar" | "guide" | "floors"
END TEXT

### EDIT src/lib/screens.ts 3
FIND:
BEGIN TEXT
  { id: "guide", label: "Guide" },
]
END TEXT
REPLACE WITH:
BEGIN TEXT
  { id: "guide", label: "Guide" },
  { id: "floors", label: "Floors" },
]
END TEXT

### EDIT src/components/AppMenu.tsx 1
FIND:
BEGIN TEXT
a panel with the four screens.
END TEXT
REPLACE WITH:
BEGIN TEXT
a panel with the five screens.
END TEXT

### EDIT src/components/SignedInStub.tsx 1
FIND:
BEGIN TEXT
import DarkVeil from "@/components/DarkVeil"
END TEXT
REPLACE WITH:
BEGIN TEXT
import DarkVeil from "@/components/DarkVeil"
import FloorsScreen from "@/components/FloorsScreen"
END TEXT

### EDIT src/components/SignedInStub.tsx 2
FIND:
BEGIN TEXT
// The Pro Timer screen (#timer) is the one real screen:
END TEXT
REPLACE WITH:
BEGIN TEXT
// The Floors screen (#floors, Packet 13D) is a real screen too: FloorsScreen (CODE_MAP.md FLOORS.SCREEN) is shown instead of this placeholder, with its own plain black background (no Dark Veil, no title line, no Sign out button), and AppMenu sits beside it in the same way. See CONNECTIONS.md C106.
// The Pro Timer screen (#timer) is a real screen:
END TEXT

### EDIT src/components/SignedInStub.tsx 3
FIND:
BEGIN TEXT
  const placeholder = (
END TEXT
REPLACE WITH:
BEGIN TEXT
  if (screen === "floors") {
    return (
      <>
        <FloorsScreen />
        <AppMenu />
      </>
    )
  }
  const placeholder = (
END TEXT

### EDIT src/lib/screens.test.ts 1
FIND:
BEGIN TEXT
    ["#guide", "guide"],
  ] as const)
END TEXT
REPLACE WITH:
BEGIN TEXT
    ["#guide", "guide"],
    ["#floors", "floors"],
  ] as const)
END TEXT

### EDIT src/lib/screens.test.ts 2
FIND:
BEGIN TEXT
"#nonsense/python/PY-1"])("opens the Overview for %j"
END TEXT
REPLACE WITH:
BEGIN TEXT
"#nonsense/python/PY-1", "#floors/1"])("opens the Overview for %j"
END TEXT

### EDIT src/components/SignedInStub.test.tsx 1
FIND:
BEGIN TEXT
vi.mock("@/components/GuideScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "guide-stub" }) }
})
END TEXT
REPLACE WITH:
BEGIN TEXT
vi.mock("@/components/GuideScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "guide-stub" }) }
})
vi.mock("@/components/FloorsScreen", async () => {
  const { createElement: h } = await import("react")
  return { default: () => h("main", { id: "floors-stub" }) }
})
END TEXT

### EDIT src/components/SignedInStub.test.tsx 2
FIND:
BEGIN TEXT
  it.each(["#overview", "#calendar", "", "#timer", "#nonsense"])("does not draw the Guide screen at %j", (hash) => {
    open(hash)
    expect(has("#guide-stub")).toBe(false)
  })
END TEXT
REPLACE WITH:
BEGIN TEXT
  it.each(["#overview", "#calendar", "", "#timer", "#nonsense"])("does not draw the Guide screen at %j", (hash) => {
    open(hash)
    expect(has("#guide-stub")).toBe(false)
  })

  it("shows the Floors screen at #floors, and not the placeholder, with the menu beside it and no Dark Veil, title line or Sign out button", () => {
    open("#floors")
    expect(has("#floors-stub")).toBe(true)
    expect(has(".ab-stub")).toBe(false)
    expect(has("#timer-stub")).toBe(false)
    expect(has("#guide-stub")).toBe(false)
    expect(has("#veil-stub")).toBe(false)
    expect(has("#ascii-stub")).toBe(false)
    expect(has(".ab-stub-title")).toBe(false)
    expect(has(".ab-stub-button")).toBe(false)
    const menu = container?.querySelector("#menu-stub") ?? null
    expect(menu).not.toBeNull()
    expect(menu?.closest("main")).toBeNull()
    expect(container?.querySelectorAll("main").length).toBe(1)
  })

  it.each(["#overview", "#calendar", "", "#timer", "#guide", "#nonsense", "#floors/1"])("does not draw the Floors screen at %j", (hash) => {
    open(hash)
    expect(has("#floors-stub")).toBe(false)
  })
END TEXT

## STEP 4: Edit the three documents
Same rules as Step 3.

### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
No screen yet and nothing uses the hook yet |
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13D also its first screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Nothing opens, moves or is pressed yet except START FLOORS (no skip, no Move Up, no away sheet: Packets 13E to 13H) |
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
It never starts Floors by itself. No screen uses it yet (Packet 13D) |
END TEXT
REPLACE WITH:
BEGIN TEXT
It never starts Floors by itself. The Floors screen (Packet 13D) uses it |
END TEXT

### EDIT CODE_MAP.md 3
FIND:
BEGIN TEXT
The tests of the tags AB:FLOORS.RULES, AB:FLOORS.API, AB:FLOORS.SYNC and AB:FLOORS.HOOK are not tagged: `src/lib/floorsRules.test.ts`, `src/lib/floorsApi.test.ts`, `src/lib/floorsSync.test.ts` and `src/lib/useFloors.hook.test.ts`.
END TEXT
REPLACE WITH:
BEGIN TEXT
| `AB:FLOORS.VIEW` | What the Floors screen draws, worked out from the state of the rules and the looks of the floors: the seven rows (windows of hit, skip, today or blank; as many as the Days of the attempt, never a fixed number; a cleared floor shows the attempt that cleared it, a floor not reached shows blank windows, no window is ever red), the head (floor, attempt number, day of the attempt, target, done, summit), the floor number as two digits, the head line, how many of today's minutes are shown (whole minutes, rounded down), how full today's window is, and what a screen reader hears. Pure functions: no screen, no database call, no clock. Nothing here judges a day | `src/lib/floorsView.ts` | the words of headLine and rowLabel; never a rule (the rules are AB:FLOORS.RULES) |
| `AB:FLOORS.SCREEN` | The Floors screen at the page address #floors (the fifth screen, last in the menu): the head with the floor number and name and today's live score with its target and bar, the tower with the car and the lit shaft, one line when a timer from an earlier day is still running, one line when the last reading was lost, and before Floors was started the start step (START FLOORS, the only thing that starts Floors), a loading line and a problem line with TRY AGAIN. The live score is asked of the day score of the Pro Timer when the screen opens, every minute and when the page comes back; it is display only. It is one centered column, at most 520 px wide (the real desktop layout is Packet 13J). The look is the approved one of the planner's prototype (a lit building at night). The only motion: the bar under the score slides (transform) and today's window glows (opacity); reduced motion turns both off | `src/components/FloorsScreen.tsx`, `src/floors.css` | colours, sizes, words (they are defaults of Packet 13D that the owner may change); LIVE_SCORE_MS; never a rule |
The tests of the tags AB:FLOORS.RULES, AB:FLOORS.API, AB:FLOORS.SYNC, AB:FLOORS.HOOK, AB:FLOORS.VIEW and AB:FLOORS.SCREEN are not tagged: `src/lib/floorsRules.test.ts`, `src/lib/floorsApi.test.ts`, `src/lib/floorsSync.test.ts`, `src/lib/useFloors.hook.test.ts`, `src/lib/floorsView.test.ts` and `src/components/FloorsScreen.test.tsx`.
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
PANEL builds its four items from SCREENS,
END TEXT
REPLACE WITH:
BEGIN TEXT
PANEL builds its items from SCREENS,
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
## Things to know (no check is possible)
END TEXT
REPLACE WITH:
BEGIN TEXT
### C106: The Floors screen is one more screen of the list, and draws what the hook and the rules give
- Tags: `AB:FLOORS.SCREEN`, `AB:FLOORS.VIEW`, `AB:FLOORS.HOOK`, `AB:MENU.NAV`, `AB:AUTH.STUB`
- If you change: the id or label of the Floors entry in SCREENS (screens.ts); the fields of FloorsView that the screen reads (status, state, looks, today, waitingOn, busy) or the buttons it presses (start, refresh) in useFloors.ts; the kinds of a window (hit, skip, today, blank) or the fields of TowerRow and TowerHead in floorsView.ts; the data attributes (data-kind, data-state, data-here, data-lit, data-status) or the variables --ab-floors-c and --ab-floors-p, which the markup and floors.css both write; DayScore.creditedMinutes, which is today's live number
- Then also: the markup in FloorsScreen.tsx and the rules of floors.css together (a data attribute or a variable written in one and not in the other draws nothing), the stand-ins of SignedInStub.test.tsx, and the tests of floorsView and FloorsScreen. A new screen needs its own id in SCREENS and its own branch in SignedInStub.tsx, with AppMenu beside the main element (C24, C25)
- If you forget: a window is drawn in the wrong state or not lit, the screen opens the Overview instead of the tower, or the menu has an entry that shows the placeholder
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function buildTower(state: FloorsState, looks: FloorLook[], today: string): TowerView {`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = const floors = useFloors(ports)`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => void floors.start()}`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = data-kind={kind}`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-win[data-kind="today"] {`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = --ab-floors-p: 0;`
- Anchor: `AB:MENU.NAV @ src/lib/screens.ts = { id: "floors", label: "Floors" },`
- Anchor: `AB:AUTH.STUB @ src/components/SignedInStub.tsx = <FloorsScreen />`
- Anchor: `src/components/FloorsScreen.test.tsx = it("shows the start step, and does not start Floors by itself", async () => {`
- Check by hand: after any change open #floors on a phone and on a laptop: before Floors is started there is a START FLOORS button and nothing else; after it, seven floors with the highest on top, the car on floor 1, one pulsing window for today, and a score with a bar that follows the Pro Timer's day number. The checker does not see how it looks.

## Things to know (no check is possible)
END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
on purpose to see the tests notice.

## Next
- Packet 13D: the Floors screen (#floors), the first screen to use useFloors. Floors is not started in Supabase until it exists (floors_start), so that day 1 never begins unseen; the first real call of floors_load, floors_apply and floors_start by a signed-in person happens then.
END TEXT
REPLACE WITH:
BEGIN TEXT
on purpose to see the tests notice.
- Packet 13D: the Floors screen (#floors, the fifth screen, last in the menu), the first screen to use useFloors (src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css and the tests floorsView.test.ts and FloorsScreen.test.tsx new; screens.ts, SignedInStub.tsx and their tests, AppMenu.tsx (one comment), CODE_MAP.md AB:FLOORS.VIEW and AB:FLOORS.SCREEN, CONNECTIONS.md C106). It draws the tower from the real state (seven floors, the highest on top, the car and the lit shaft, one window for every day of the attempt, today's window), today's live score from the Pro Timer's day number with its target and bar, the start step (START FLOORS is the only thing that starts Floors, so day 1 never begins unseen), and lines for a timer still running, a lost connection and a problem. One centered column of at most 520 px. Nothing opens, skips or moves up yet. The only motion is on transform and opacity and stops for reduced motion. The planner looked at it in headless Chromium (six states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll. NOT seen on a real phone, in Safari or in Firefox.

## Next
- Packet 13E: a floor opens in place (the other floors squeeze, the car follows); then 13F (SKIP TODAY and the settings), 13G (the away sheet), 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md. The first real call of floors_load, floors_apply and floors_start by a signed-in person happens when the owner opens #floors and presses START FLOORS.
END TEXT

## STEP 5: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1027 anchors, 486 classes, 145 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4070 passed (4070)`.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add src/lib/floorsView.ts src/lib/floorsView.test.ts src/components/FloorsScreen.tsx src/components/FloorsScreen.test.tsx src/floors.css src/lib/screens.ts src/components/AppMenu.tsx src/components/SignedInStub.tsx src/lib/screens.test.ts src/components/SignedInStub.test.tsx CODE_MAP.md CONNECTIONS.md PROGRESS.md`
   If `packets/PACKET_13D_FLOORS_SCREEN.md` exists in the project, also add it by name.
7. `git commit -m "13D: Floors screen (#floors: the tower from the real state, today's live score, the start step; nothing opens or moves yet)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The five fingerprint lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the same untracked files as in Step 0; `packets/PACKET_13D_FLOORS_SCREEN.md` is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13D`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (a try-out; nothing to run in Supabase)
**Read this first: pressing START FLOORS is real.** It is the first call of `floors_start` in your Supabase project. Day 1 is then TODAY, you are on floor 1, and every day from now on is judged by the rules. Nothing in the app can reset Floors (Packet 13B, decision 5). So press it only on the day you want Floors to begin. The planner's screenshots (in the checkpoint zip, folder `lab_13D/shots`) show every other state, so you can judge the look without pressing it.
1. `git pull`, `npm install`, `npm run dev`. Sign in. Press Menu: **Floors** is the last of five entries. Press it (the address becomes `#floors`).
2. Before Floors is started you must see: a black screen, the small word FLOORS, a big 01, the line "Day 1 is today, on floor 1." and one button, START FLOORS. Nothing else. (If you see LOADING that never goes, or "Floors could not be read." with TRY AGAIN: that is the first real call of `floors_load`; send the planner the exact words, and the browser console text if you can.)
3. Only when you want day 1 to begin: press START FLOORS. You must then see: seven floors, 07 at the top and 01 at the bottom, a small car on 01 with a lit line beside it, floor 01's windows (14 of them) with the first one pulsing and filling as today's number grows, the head "ATTEMPT 1 · DAY 1 OF 14", and "TODAY" with a number over "/ 60" and a bar. The number must follow the day number of the Pro Timer on the Overview (it is refreshed every minute and when you come back to the page). Start a timer for a few minutes and look again.
4. Open the same address on your PHONE (`npm run dev -- --host`, same Wi-Fi) and on the laptop. On the laptop the screen is one centered column, not stretched. Judge: the look, the size of the type, whether anything is cut at the edge, and that the Menu button does not cover the head line.
5. Nothing can be pressed on the tower yet (no floor opens, no skip, no Move Up): that is correct for this packet.

## WHAT THIS ADDS (for the planner and later packets)
- `src/lib/floorsView.ts` (AB:FLOORS.VIEW): pure functions that turn the state of the rules and the looks of the floors into rows, windows and a head. It judges nothing.
- `src/components/FloorsScreen.tsx` and `src/floors.css` (AB:FLOORS.SCREEN): the screen. It uses `useFloors` (13C) and takes `ports` as a prop (default `realPorts`), so tests and the planner's browser look run it on the stand-in database `floorsFakeDb.ts`. Today's live score is `ports.dayScore(today).creditedMinutes`.
- `screens.ts`, `SignedInStub.tsx`: the fifth screen. `#floors/anything` opens the Overview, as for the Pro Timer and the Calendar. `CONNECTIONS.md` C106 links the pieces.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **Menu position and label.** Floors is last (fifth) and its label is "Floors".
2. **New words.** DECISIONS_FLOORS.md section 7 says no other new words without the owner's ok, and these are new. Please say ok, or give the words you want (each is in one place, `floorsView.ts` or `FloorsScreen.tsx`): FLOORS (the small title), START FLOORS, "Day 1 is today, on floor 1.", LOADING, TRY AGAIN, "No connection. Floors needs one.", "Floors could not be read.", "No connection. This is the last reading.", "Floors could not be read. This is the last reading.", "A timer from <date> is still running. That day stays open until it ends.", TODAY, "ATTEMPT n · DAY d OF N", "ATTEMPT n · CLEARED". CLEARED is the locked word. The words a screen reader hears ("Floor 3, Building heat, you are here, 4 of 28 days") are new too.
3. **One centered column, at most 520 px**, also on a laptop. The planner looked at the stretched version first and chose this so the phone look he approved is what a laptop shows until Packet 13J.
4. **Today's score** is the credited minutes of the Pro Timer's day score, whole minutes rounded down (44.6 of 45 shows 44), refreshed every 60 seconds and when the page comes back. It is display only: a day is judged only when it has ended, by the rules.
5. **Today's window** is drawn only while the days are closed through yesterday and the floor is still being climbed. A cleared floor shows the attempt that cleared it; a floor not reached shows blank windows. No window is ever red (a miss ends an attempt).
6. **A timer from an earlier day still running** blocks closing that day (13C). The screen says so in one line and keeps the tower.
7. **Floors is not started for you.** The first thing on #floors is the start step. The packet never presses it.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a fresh clone of learn-12B2 at 3bfe6a9: the four checks of Step 5 (numbers above), a run of the whole `npx vitest run` (97 files and 4070 tests passed), and `npx oxlint` (0 errors, 30 warnings, the same 30 as before this packet).
- Looked at in a real browser (headless Chromium 158 through Playwright, a throwaway page that is NOT in the repository, with the stand-in database): six states (before start, day 1, mid-climb on floor 3, a floor waiting for Move Up, the summit, a new attempt after a miss), each at 390 x 844 (touch, 2x) and 1280 x 800. No sideways scroll, no console error or warning in any of the twelve, and the screenshots were looked at. They are in the checkpoint zip.
- NOT tested: a real phone, Safari, Firefox; the real Supabase (the first real call of `floors_load` and `floors_start` happens in Part 2); reduced motion in a browser (the rule is in the CSS and was read, not run); the line for a timer from an earlier day and the line for a lost connection in a browser (they are covered by the unit tests only); the PowerShell commands of this packet (the fingerprints were worked out in the sandbox with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text).
- The planner's earlier note (checkpoint O) says the 13B SQL passed in the owner's Supabase (22 of 22). It was not looked at again for this packet.
