import { addDays, currentAttempt, type DayResult, type FloorAttempt, type FloorSetting, type FloorsState, type SkipBlock } from "@/lib/floorsRules"
import type { FloorLook } from "@/lib/floorsApi"
import { conditionGoodFrom } from "@/lib/overviewCondition"

// AB:FLOORS.VIEW:START
// What the Floors screen draws, worked out from the state of the rules (floorsRules.ts) and the looks of the floors (name, colour, glyph, from the database).
// Plain values and functions only: no screen, no database, no clock. Nothing here judges a day: a window is lit because the rules closed that day as a hit or a skip.
// The windows of a floor: the current floor shows the current attempt, a cleared floor shows the attempt that cleared it, a future floor shows blank windows.
// The number of windows is the Days of that attempt (copied from the settings when it started), or the Days of the setting for a floor not reached yet. Never a fixed number.
// No window is ever red: a miss ends an attempt, and the attempt that is drawn never holds one (DECISIONS_FLOORS: misses live in the away sheet and the attempt history).
// Today's window is the first blank window of the current attempt, and only while the days are closed through yesterday and the attempt is still being climbed.
// A floor that is opened (Packet 13E) shows the same days one by one (cells: the day number, how it ended, and the final score of a day the rules closed, in whole minutes) and its skips:
// how many the attempt that is drawn has (copied from the settings when it started; the setting itself for a floor not reached) and how many of them are not used. Both come from the
// rules' own counts (skipsUsed); a skip that was pressed today and has not closed yet is not counted as used (floorsRules.ts, F4 and P2).
// Since Packet 13F it also says how the button SKIP TODAY looks for each answer of the rules (skipButton), with the locked words of DECISIONS_FLOORS.md section 7 for the three reasons that have words,
// and it checks the three numbers of a floor that the owner types in the settings (checkDraft) against the same limits that the database guards (floors_set_setting). It decides no rule:
// whether a skip is allowed is skipBlock in floorsRules.ts, and what a setting does to an attempt is F9 (it never touches an attempt that has started).
// Since Packet 13G it also makes the away sheet from the days that a reading closed: one row for every judged day (awayRows), the dates of the heading (awayHeading), and what stays on the
// sheet until OK is pressed (keepAway). Whether there is a sheet at all is showAwaySheet in floorsRules.ts (P3), as the hook gives it.
// See CONNECTIONS.md C106.

export type WindowKind = "hit" | "skip" | "today" | "blank"
export type RowState = "cleared" | "current" | "future"

// One day of a floor as the opened floor shows it. day is its number in the attempt (1 to Days). minutes is the final score of a hit or skip day in whole minutes, else null
// (today's live number is not here: the screen asks the Pro Timer for it, and it is display only).
export type DayCell = {
  day: number
  kind: WindowKind
  minutes: number | null
}

export type TowerRow = {
  floor: number
  name: string
  colour: string
  glyph: string
  target: number
  days: number
  state: RowState
  windows: WindowKind[]
  // the same days one by one, for the opened floor (cells[i].kind is windows[i])
  cells: DayCell[]
  // Skips per attempt of the attempt that is drawn, and how many of them are not used
  skips: number
  skipsLeft: number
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
  // the attempt starts tomorrow (Move Up with START TOMORROW): today is not one of its days (Packet 13H2)
  startsTomorrow: boolean
}

export type TowerView = {
  // floor 1 first; the screen draws the last one on top
  rows: TowerRow[]
  head: TowerHead
}

const FALLBACK_COLOUR = "#989898"

function litResults(state: FloorsState, attempt: FloorAttempt): DayResult[] {
  return state.results.filter((r) => r.attemptId === attempt.id && (r.status === "hit" || r.status === "skip"))
}

function litDays(state: FloorsState, attempt: FloorAttempt): WindowKind[] {
  return litResults(state, attempt).map((r) => (r.status === "hit" ? "hit" : "skip"))
}

function fill(lit: WindowKind[], days: number): WindowKind[] {
  return Array.from({ length: days }, (_, i) => lit[i] ?? "blank")
}

// The days of a floor one by one: the kind of each window, and the final score of the days the rules closed as a hit or a skip.
function cellsOf(windows: WindowKind[], lit: DayResult[]): DayCell[] {
  return windows.map((kind, i) => ({
    day: i + 1,
    kind,
    minutes: kind === "hit" || kind === "skip" ? shownMinutes(lit[i]?.score ?? 0) : null,
  }))
}

function skipsOf(attempt: FloorAttempt | null, fallback: number): { skips: number; skipsLeft: number } {
  if (attempt === null) return { skips: fallback, skipsLeft: fallback }
  return { skips: attempt.skips, skipsLeft: Math.max(0, attempt.skips - attempt.skipsUsed) }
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
      const windows = cleared ? fill(litDays(state, cleared), days) : fill([], days)
      return {
        ...base,
        target: cleared ? cleared.target : setting.target,
        days,
        state: "cleared" as const,
        windows,
        cells: cellsOf(windows, cleared ? litResults(state, cleared) : []),
        ...skipsOf(cleared ?? null, setting.skips),
        waiting: false,
      }
    }
    if (setting.floor === cur.floor) {
      const lit = litDays(state, cur)
      const windows = fill(lit, cur.days)
      const climbing = !state.ready && state.lastClosed === addDays(today, -1) && cur.startedOn <= today
      if (climbing && lit.length < cur.days) windows[lit.length] = "today"
      return {
        ...base,
        target: cur.target,
        days: cur.days,
        state: "current" as const,
        windows,
        cells: cellsOf(windows, litResults(state, cur)),
        ...skipsOf(cur, setting.skips),
        waiting: state.ready,
      }
    }
    const blank = fill([], setting.days)
    return {
      ...base,
      target: setting.target,
      days: setting.days,
      state: "future" as const,
      windows: blank,
      cells: cellsOf(blank, []),
      ...skipsOf(null, setting.skips),
      waiting: false,
    }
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
    startsTomorrow: cur.startedOn > today,
  }
  return { rows, head }
}

// "03": the floor number as the screen shows it.
export function floorNumber(floor: number): string {
  return String(floor).padStart(2, "0")
}

// The line at the top right: "ATTEMPT 2 · DAY 11 OF 28", or "ATTEMPT 2 · CLEARED" when the floor is done.
export function headLine(head: TowerHead): string {
  const day = head.done ? "CLEARED" : head.startsTomorrow ? "STARTS TOMORROW" : "DAY " + String(head.dayNumber) + " OF " + String(head.days)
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

// What a screen reader says for a floor (the label of its head, which is the button that opens it).
export function rowLabel(row: TowerRow): string {
  const lit = row.windows.filter((w) => w === "hit" || w === "skip").length
  const place = row.state === "current" ? ", you are here" : row.state === "cleared" ? ", cleared" : ""
  return "Floor " + String(row.floor) + ", " + row.name + place + ", " + String(lit) + " of " + String(row.days) + " days"
}

// What a screen reader says for one day of an opened floor.
export function dayLabel(cell: DayCell): string {
  const head = "Day " + String(cell.day)
  if (cell.kind === "today") return head + ", today"
  if (cell.kind === "skip") return head + ", skipped"
  if (cell.kind === "hit") return head + ", hit, " + String(cell.minutes ?? 0) + (cell.minutes === 1 ? " minute" : " minutes")
  return head + ", to come"
}

// What a screen reader says for the skip dots of an opened floor: "1 of 2 skips left".
export function skipsLabel(row: TowerRow): string {
  return String(row.skipsLeft) + " of " + String(row.skips) + (row.skips === 1 ? " skip" : " skips") + " left"
}

// ---- SKIP TODAY (Packet 13F) ----
// block is the answer of skipBlock (floorsRules.ts): null when a skip is allowed, else the reason.
// show: the button is drawn at all (not while a floor waits for Move Up, and not after the summit). enabled: it can be pressed. pressed: today's skip was pressed already (there is no Undo, P2).
// line: the one line that says why it is shut. Only three reasons have words (DECISIONS_FLOORS.md section 7); a skip that is pressed, and a day that is not closed yet, have none.
export type SkipButton = { show: boolean; enabled: boolean; pressed: boolean; line: string | null }

const SKIP_LINES: Partial<Record<SkipBlock, string>> = {
  last_day: "No skip on a floor's last day.",
  after_skip: "No skip the day after a skip.",
  no_skips: "No skips left in this attempt.",
}

export function skipButton(block: SkipBlock | null): SkipButton {
  if (block === null) return { show: true, enabled: true, pressed: false, line: null }
  if (block === "not_climbing" || block === "not_started") return { show: false, enabled: false, pressed: false, line: null }
  return { show: true, enabled: false, pressed: block === "already", line: SKIP_LINES[block] ?? null }
}

// What a screen reader says for the button, and the line it hears (in a status) when the skip has been pressed.
export function skipLabel(button: SkipButton): string {
  return button.pressed ? "SKIP TODAY, pressed" : "SKIP TODAY"
}

export function skipStatus(button: SkipButton): string {
  return button.pressed ? "Skip pressed for today." : ""
}

// ---- The settings of a floor (Packet 13F) ----
// Target, Days and Skips, with the labels and the line under each and the note of DECISIONS_FLOORS.md section 5. They are written as the owner locked them; a test reads that file and finds each.
export type SettingKey = "target" | "days" | "skips"
export type SettingDraft = Record<SettingKey, string>

export const SETTING_FIELDS: ReadonlyArray<{ key: SettingKey; label: string; line: string }> = [
  { key: "target", label: "Target", line: "Score a day needs to be a hit." },
  { key: "days", label: "Days", line: "Days to clear this floor." },
  { key: "skips", label: "Skips", line: "Skips per attempt. Not on the last day, not two in a row." },
]

export const SETTING_NOTE = "Changes start with your next attempt."

// The limits of floors_set_setting in supabase/floors_schema.sql (a target of 1 to 1440 minutes, 1 to 365 days, skips from 0 up to days - 1). A test reads that file and finds them.
export const TARGET_MAX = 1440
export const DAYS_MAX = 365

export function draftOf(saved: FloorSetting): SettingDraft {
  return { target: String(saved.target), days: String(saved.days), skips: String(saved.skips) }
}

// bad: which numbers are not allowed (a number that is empty or not whole counts as bad). values: the three numbers, only when all are allowed. changed: the three differ from what is saved.
export type SettingCheck = { bad: Record<SettingKey, boolean>; values: { target: number; days: number; skips: number } | null; changed: boolean }

function whole(text: string): number | null {
  const t = text.trim()
  return /^[0-9]{1,5}$/.test(t) ? Number(t) : null
}

export function checkDraft(draft: SettingDraft, saved: FloorSetting): SettingCheck {
  const target = whole(draft.target)
  const days = whole(draft.days)
  const skips = whole(draft.skips)
  const targetOk = target !== null && target >= 1 && target <= TARGET_MAX
  const daysOk = days !== null && days >= 1 && days <= DAYS_MAX
  // the skips are checked against the days only while the days are allowed
  const skipsOk = skips !== null && (days === null || !daysOk || skips < days)
  const bad = { target: !targetOk, days: !daysOk, skips: !skipsOk }
  const values = targetOk && daysOk && skipsOk ? { target, days, skips } : null
  const changed = values !== null && (values.target !== saved.target || values.days !== saved.days || values.skips !== saved.skips)
  return { bad, values, changed }
}

// ---- The minutes for GOOD of a floor (Day colour, 20 Dec 2026) ----
// One more number on the settings of a floor, with its own save: unlike Target, Days and Skips it applies to every day of that floor at once (it is no rule of Floors), and it may be empty: then GOOD is the target of the next floor.
// The words are DEFAULTS of the planner (DECISIONS_DAY_COLOUR.md section 4), not words the owner locked.
export const GOOD_FROM_LABEL = "Good day from"
export const GOOD_FROM_LINE = "Minutes a day needs to count as good. Empty: the target of the next floor."
export const GOOD_FROM_NOTE = "Changes apply to every day of this floor at once."
// The limit of floors_set_good_from in supabase/floors_schema.sql (1 to 1440 minutes). A test reads that file and finds it.
export const GOOD_FROM_MAX = 1440

// The text for the field: what is typed now for the floor, or nothing.
export function goodFromDraftOf(typed: number | undefined): string {
  return typed === undefined ? "" : String(typed)
}

// bad: the text is not empty and not a whole number from 1 to 1440. value: the number to save, or null when the text is empty (that empties the number); null too when it is bad. changed: saving would change what is typed now.
export type GoodFromCheck = { bad: boolean; value: number | null; changed: boolean }

export function checkGoodFrom(text: string, typed: number | undefined): GoodFromCheck {
  if (text.trim() === "") return { bad: false, value: null, changed: typed !== undefined }
  const value = whole(text)
  if (value === null || value < 1 || value > GOOD_FROM_MAX) return { bad: true, value: null, changed: false }
  return { bad: false, value, changed: value !== typed }
}

// The number that an empty field stands for on a floor (what the day colour uses then), from the target of that floor's setting and the target of the next floor's (undefined on the top floor).
export function goodFromWhenEmpty(target: number, nextTarget: number | undefined): number {
  return conditionGoodFrom(target, undefined, nextTarget)
}

// ---- The away sheet (Packet 13G) ----
// A day that waited for Move Up, or came after the summit, is not judged: it has no row and no date in the heading.
export type AwayStatus = "hit" | "skip" | "miss"
export type AwayRow = { date: string; label: string; floor: number; status: AwayStatus; word: "HIT" | "SKIP" | "MISS" }

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
const AWAY_WORDS = { hit: "HIT", skip: "SKIP", miss: "MISS" } as const

// "2026-12-07" is DEC 7. Only the text is read: no Date is made, so no time zone can move the day.
export function shortDate(day: string): string {
  return MONTHS[Number(day.slice(5, 7)) - 1] + " " + String(Number(day.slice(8, 10)))
}

// oldest first, as the days are given
export function awayRows(days: DayResult[]): AwayRow[] {
  return days.flatMap((r) =>
    r.status === "not_judged" ? [] : [{ date: r.date, label: shortDate(r.date), floor: r.floor, status: r.status, word: AWAY_WORDS[r.status] }],
  )
}

// DEC 7 – DEC 9, or DEC 7 for one day (DECISIONS_FLOORS.md section 7)
export function awayHeading(rows: AwayRow[]): string {
  const first = rows[0]
  const last = rows[rows.length - 1]
  if (first === undefined || last === undefined) return ""
  return first === last ? first.label : first.label + " – " + last.label
}

// seen: the closed days of the hook that were looked at last. days: what is on the sheet. open: OK was not pressed yet.
// The hook keeps only the newest reading that closed a day, so without this a midnight with the sheet still up would take the unread days away.
export type AwayMemory = { seen: DayResult[] | null; days: DayResult[]; open: boolean }

export const NO_AWAY: AwayMemory = { seen: null, days: [], open: false }

// Gives the same object back when there is nothing new.
export function keepAway(memory: AwayMemory, closed: DayResult[], showAway: boolean): AwayMemory {
  if (closed === memory.seen) return memory
  const judged = closed.filter((r) => r.status !== "not_judged")
  if (memory.open) {
    const have = new Set(memory.days.map((r) => r.date))
    return { seen: closed, days: [...memory.days, ...judged.filter((r) => !have.has(r.date))], open: true }
  }
  if (showAway && judged.length > 0) return { seen: closed, days: judged, open: true }
  return { ...memory, seen: closed }
}
// AB:FLOORS.VIEW:END
