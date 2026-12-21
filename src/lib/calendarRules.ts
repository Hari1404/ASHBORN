import { addDays, daysBetween, type DayResult, type DayStatus, type FloorsState } from "@/lib/floorsRules"
import { conditionFromMinutes, type ConditionCutoffs, type OverviewCondition } from "@/lib/overviewCondition"
import { OATH_SETTINGS_DEFAULTS, habitLevel, type HabitLevel, type OathSettings } from "@/lib/oathMaths"

// AB:CALENDAR.RULES:START
// The rules of the Calendar (DECISIONS_CALENDAR.md). Pure functions: no screen, no database call, no clock. A day is written YYYY-MM-DD and has no time of day, as in Floors.
// The Calendar holds NO number of its own about a day: the colour comes from conditionFromMinutes with the cut-offs of the floor (overviewCondition.ts), the habit levels from habitLevel with the saved settings (oathMaths.ts). What is fixed here is only the shape of the calendar: the first day of the week, the names of the days and months, the longest range one call may ask for.
// To add a new thing to the Calendar: DECISIONS_CALENDAR.md section 8 (a new field in CalendarData below, a reader in calendarApi.ts, one object in calendarLayers.ts).

// The first day of the week: 0 = Sunday, 1 = Monday ... 6 = Saturday. The grid and the header both follow this one number.
export const CALENDAR_WEEK_STARTS_ON = 1
// The longest range of days one call to the database may ask for (calendar_range in supabase/calendar.sql refuses more). A Year needs 366.
export const CALENDAR_RANGE_MAX_DAYS = 400

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const

// ---- What the database knows about the days (one entry per layer of calendar_range) ----
// study: the credited minutes of a day and how many saved sessions made them. oath: the counters of a day (water in steps, sleep in half hours of THAT day or null while not entered, face washes, bathed).
export type CalendarStudy = { minutes: number; sessions: number }
export type CalendarOathDay = { water: number; sleepHalfHours: number | null; face: number; bathed: boolean }
// regions: one row for every learning region that was running on any day of the range (started, and not yet passed or set aside before the range began); the days may lie outside the range (a region that began last month). oathRuns: every Oath run that touches the range, as local days (endedDay is null while the run is open). Both come from the layers "regions" and "oath_runs" of calendar_range.
export type CalendarRegionRow = { regionKey: string; startedDay: string; gatePassedDay: string | null; gateSetAsideDay: string | null }
export type CalendarOathRun = { startedDay: string; endedDay: string | null }
export type CalendarData = {
  from: string
  to: string
  study: ReadonlyMap<string, CalendarStudy>
  oath: ReadonlyMap<string, CalendarOathDay>
  regions: readonly CalendarRegionRow[]
  oathRuns: readonly CalendarOathRun[]
  // the saved numbers of the habit levels, or null while none were saved (the starting numbers are used then)
  settings: OathSettings | null
}

export const NO_CALENDAR_DATA: CalendarData = { from: "", to: "", study: new Map(), oath: new Map(), regions: [], oathRuns: [], settings: null }

// ---- Days and months ----
export type YearMonth = { year: number; month: number } // month 1 to 12

const DAY_SHAPE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

function two(n: number): string {
  return n < 10 ? "0" + String(n) : String(n)
}

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !DAY_SHAPE.test(value)) return false
  const ms = Date.parse(value + "T00:00:00Z")
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value
}

export function yearMonthOf(day: string): YearMonth {
  if (!isDay(day)) throw new Error("BAD_DAY: " + String(day))
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) }
}

export function firstOfMonth(ym: YearMonth): string {
  return String(ym.year).padStart(4, "0") + "-" + two(ym.month) + "-01"
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const index = ym.year * 12 + (ym.month - 1) + n
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

export function daysInMonth(ym: YearMonth): number {
  return daysBetween(firstOfMonth(ym), firstOfMonth(addMonths(ym, 1)))
}

// 0 = Sunday ... 6 = Saturday.
export function weekdayOf(day: string): number {
  if (!isDay(day)) throw new Error("BAD_DAY: " + String(day))
  return new Date(day + "T00:00:00Z").getUTCDay()
}

// The place of a day inside its week: 0 is the first day of the week (CALENDAR_WEEK_STARTS_ON).
export function weekdayIndex(day: string): number {
  return (weekdayOf(day) - CALENDAR_WEEK_STARTS_ON + 7) % 7
}

export function weekStartOf(day: string): string {
  return addDays(day, -weekdayIndex(day))
}

// The first three letters of the weekdays, from the first day of the week.
export function weekdayHeaders(): string[] {
  return Array.from({ length: 7 }, (_, i) => (WEEKDAY_NAMES[(CALENDAR_WEEK_STARTS_ON + i) % 7] ?? "").slice(0, 3))
}

export type MonthCell = { day: string; inMonth: boolean }

// The weeks of a month, each of 7 days, from the week of the 1st to the week of the last day. Days of the next or the earlier month that fill the first and the last week have inMonth false.
export function monthWeeks(ym: YearMonth): MonthCell[][] {
  const first = firstOfMonth(ym)
  const last = addDays(firstOfMonth(addMonths(ym, 1)), -1)
  const start = weekStartOf(first)
  const weeks: MonthCell[][] = []
  for (let cursor = start; cursor <= last; cursor = addDays(cursor, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const day = addDays(cursor, i)
        return { day, inMonth: day >= first && day <= last }
      }),
    )
  }
  return weeks
}

// The days one call must ask for to draw a month: the first and the last day of its weeks (so that a week summary of a week that crosses a month is whole).
export function monthRange(ym: YearMonth): { from: string; to: string } {
  const weeks = monthWeeks(ym)
  const firstWeek = weeks[0]
  const lastWeek = weeks[weeks.length - 1]
  if (firstWeek === undefined || lastWeek === undefined) throw new Error("NO_WEEKS")
  const from = firstWeek[0]
  const to = lastWeek[6]
  if (from === undefined || to === undefined) throw new Error("NO_WEEKS")
  return { from: from.day, to: to.day }
}

export function yearRange(year: number): { from: string; to: string } {
  const y = String(year).padStart(4, "0")
  return { from: y + "-01-01", to: y + "-12-31" }
}

// "Saturday 19 December 2026".
export function dayInWords(day: string): string {
  const ym = yearMonthOf(day)
  return (WEEKDAY_NAMES[weekdayOf(day)] ?? "") + " " + String(Number(day.slice(8, 10))) + " " + (MONTH_NAMES[ym.month - 1] ?? "") + " " + String(ym.year)
}

// "December 2026".
export function monthTitle(ym: YearMonth): string {
  return (MONTH_NAMES[ym.month - 1] ?? "") + " " + String(ym.year)
}

// "19 Dec".
export function shortDay(day: string): string {
  return String(Number(day.slice(8, 10))) + " " + (MONTH_NAMES[yearMonthOf(day).month - 1] ?? "").slice(0, 3)
}

// ---- Minutes in words ----
// The credited minutes of a day in words: "1 h 35 min", "2 h", "45 min". Rounded to a whole minute; a day with time that rounds to nothing says "1 min". No time at all is the empty text.
export function minutesText(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return ""
  const whole = Math.max(1, Math.round(minutes))
  const hours = Math.floor(whole / 60)
  const rest = whole % 60
  if (hours === 0) return String(rest) + " min"
  return rest === 0 ? String(hours) + " h" : String(hours) + " h " + String(rest) + " min"
}

// ---- The condition (colour) of a day ----
// A day in the future has none. A day that is today or earlier is judged by the SAME function as the Overview (conditionFromMinutes), with the cut-offs of the floor the day was played on (given by the caller: cutoffsOfDay of conditionFloors.ts). No time at all is unknown.
export function conditionOfDay(day: string, today: string, minutes: number | undefined, cutoffs: ConditionCutoffs): OverviewCondition | null {
  if (day > today) return null
  return conditionFromMinutes(minutes === undefined ? null : minutes, cutoffs)
}

// ---- Habit levels of a day ----
export type DayHabits = { sleep: HabitLevel | null; water: HabitLevel | null; face: HabitLevel | null; bathed: boolean }

// The levels of one day from its counters and the saved settings (the starting numbers while none were saved). null when the day has no counters at all (the Oath was not used) and for a day in the future. A sleep that was never entered has no level. A bath does not change the face level.
export function habitsOfDay(day: string, today: string, oath: CalendarOathDay | undefined, settings: OathSettings | null): DayHabits | null {
  if (day > today || oath === undefined) return null
  const levels = (settings ?? OATH_SETTINGS_DEFAULTS).levels
  return {
    sleep: habitLevel(oath.sleepHalfHours, levels.sleep),
    water: habitLevel(oath.water, levels.water),
    face: habitLevel(oath.face, levels.face),
    bathed: oath.bathed,
  }
}

// ---- The floor of a day ----
// What Floors says about the days, made once from its state so that a day is found at once.
export type FloorIndex = {
  results: ReadonlyMap<string, DayResult>
  // the first day of the first attempt, null while Floors was never started
  firstDay: string | null
  // the floor of the current attempt (judges the days that are not closed yet), null while Floors was never started
  currentFloor: number | null
  // the day of its attempt that each closed day was (1 = the first day of the attempt), from the saved results: a hit or a skip day is the number of hit and skip days of its attempt up to it, a missed day is the day it broke on
  attemptDays: ReadonlyMap<string, number>
  // the days done in the current attempt so far (today is the day after them)
  currentDone: number
}
export const NO_FLOOR_INDEX: FloorIndex = { results: new Map(), firstDay: null, currentFloor: null, attemptDays: new Map(), currentDone: 0 }

export function floorIndexOf(state: FloorsState | null): FloorIndex {
  if (state === null || state.attempts.length === 0) return NO_FLOOR_INDEX
  const first = state.attempts[0]
  const current = state.attempts[state.attempts.length - 1]
  const attemptDays = new Map<string, number>()
  const doneOf = new Map<number, number>()
  for (const r of [...state.results].sort((a, b) => a.date.localeCompare(b.date))) {
    const before = doneOf.get(r.attemptId) ?? 0
    if (r.status === "hit" || r.status === "skip") {
      doneOf.set(r.attemptId, before + 1)
      attemptDays.set(r.date, before + 1)
    } else if (r.status === "miss") {
      attemptDays.set(r.date, before + 1)
    }
  }
  return {
    results: new Map(state.results.map((r) => [r.date, r] as const)),
    firstDay: first === undefined ? null : first.startedOn,
    currentFloor: current === undefined ? null : current.floor,
    attemptDays,
    currentDone: current === undefined ? 0 : current.done,
  }
}

// "open" = the day is not closed by Floors yet (today, or a day waiting to be closed): it is judged by the current attempt and has no verdict yet.
export type CalendarFloorDay = { floor: number; status: DayStatus | "open" }

export function floorOfDay(index: FloorIndex, day: string, today: string): CalendarFloorDay | null {
  if (index.firstDay === null || day < index.firstDay || day > today) return null
  const closed = index.results.get(day)
  if (closed !== undefined) return { floor: closed.floor, status: closed.status }
  return index.currentFloor === null ? null : { floor: index.currentFloor, status: "open" }
}

// The day of its attempt that a day was (1 = the first day of the attempt): the saved number for a closed day that was hit, skipped or missed, the next day of the current attempt for today, null for a day that is not judged, not closed yet (other than today) or outside Floors. A miss goes back to day 1 on the day after it, so the next attempt starts at 1 again.
export function floorAttemptDay(index: FloorIndex, day: string, today: string): number | null {
  const floor = floorOfDay(index, day, today)
  if (floor === null || floor.status === "not_judged") return null
  if (floor.status === "open") return day === today ? index.currentDone + 1 : null
  return index.attemptDays.get(day) ?? null
}

// ---- A week in one line ----
export type WeekSummary = { first: string; last: string; counted: number; studied: number; minutes: number }

// The days of one week (7 days, as monthWeeks gives them): how many of them are over (today and earlier), on how many there was study, and the credited minutes of all of them. A week that has not begun has counted 0.
export function weekSummary(days: readonly string[], data: CalendarData, today: string): WeekSummary {
  let counted = 0
  let studied = 0
  let minutes = 0
  for (const day of days) {
    if (day > today) continue
    counted += 1
    const study = data.study.get(day)
    if (study !== undefined && study.minutes > 0) {
      studied += 1
      minutes += study.minutes
    }
  }
  return { first: days[0] ?? "", last: days[days.length - 1] ?? "", counted, studied, minutes }
}

// The lines of a week summary tile, in words: "14 Dec to 20 Dec", "5 of 7 days studied", "9 h 40 min". A week that has not begun says "Not yet".
export function weekSummaryLines(summary: WeekSummary): { title: string; days: string; time: string } {
  const title = shortDay(summary.first) + " to " + shortDay(summary.last)
  if (summary.counted === 0) return { title, days: "Not yet", time: "" }
  return {
    title,
    days: String(summary.studied) + " of " + String(summary.counted) + (summary.counted === 1 ? " day" : " days") + " studied",
    time: summary.minutes > 0 ? minutesText(summary.minutes) : "no study",
  }
}

// The line under the title: "12 of 19 days studied · 31 h 20 min" (days over so far, never the days to come), or "Not yet" for a month or a year that has not begun.
export function periodLine(summary: WeekSummary): string {
  if (summary.counted === 0) return "Not yet"
  return String(summary.studied) + " of " + String(summary.counted) + (summary.counted === 1 ? " day" : " days") + " studied" + (summary.minutes > 0 ? " \u00b7 " + minutesText(summary.minutes) : "")
}

// ---- The Year ----
// The twelve months of a year as the cells of a small block: every day of the month in order, with the place of the first day in its week (so the block can leave empty places before it).
export type YearBlock = { ym: YearMonth; lead: number; days: string[] }

export function yearBlocks(year: number): YearBlock[] {
  return Array.from({ length: 12 }, (_, i) => {
    const ym = { year, month: i + 1 }
    const first = firstOfMonth(ym)
    return { ym, lead: weekdayIndex(first), days: Array.from({ length: daysInMonth(ym) }, (_unused, d) => addDays(first, d)) }
  })
}
// AB:CALENDAR.RULES:END
