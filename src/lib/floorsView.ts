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
