import { addMonths, daysInMonth, firstOfMonth, floorOfDay, habitsOfDay, shortDay, weekStartOf, weekdayIndex, yearMonthOf, yearRange, MONTH_NAMES, type CalendarData, type FloorIndex } from "@/lib/calendarRules"
import { oathRunOfDay } from "@/lib/calendarTrack"
import { addDays, daysBetween } from "@/lib/floorsRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.STATS:START
// The numbers of the Stats drawing of the Track (pure: no screen, no database call, no clock). A period is a week, a month or a year round one day (the anchor).
export type StatsPeriod = "week" | "month" | "year"
// anchor null = today
export type StatsAsk = { period: StatsPeriod; anchor: string | null }

export function statsSpan(period: StatsPeriod, anchor: string): { from: string; to: string } {
  if (period === "week") return { from: weekStartOf(anchor), to: addDays(weekStartOf(anchor), 6) }
  const ym = yearMonthOf(anchor)
  if (period === "year") return yearRange(ym.year)
  return { from: firstOfMonth(ym), to: addDays(firstOfMonth(ym), daysInMonth(ym) - 1) }
}

export function statsStep(period: StatsPeriod, anchor: string, direction: 1 | -1): string {
  if (period === "week") return addDays(anchor, 7 * direction)
  return firstOfMonth(addMonths(yearMonthOf(anchor), period === "month" ? direction : 12 * direction))
}

// What the database is asked for: a week and a month also take the period before (to compare). Two years are more than one call may ask for, so a year is alone.
export function statsRange(period: StatsPeriod, anchor: string): { from: string; to: string } {
  const span = statsSpan(period, anchor)
  if (period === "year") return span
  return { from: statsSpan(period, addDays(span.from, -1)).from, to: span.to }
}

export function statsTitle(period: StatsPeriod, anchor: string): string {
  const { from, to } = statsSpan(period, anchor)
  const year = from.slice(0, 4)
  if (period === "year") return year
  if (period === "month") return (MONTH_NAMES[yearMonthOf(from).month - 1] ?? "") + " " + year
  return shortDay(from) + " to " + shortDay(to) + " " + to.slice(0, 4)
}

function daysOf(span: { from: string; to: string }): string[] {
  return Array.from({ length: daysBetween(span.from, span.to) + 1 }, (_, i) => addDays(span.from, i))
}

export type Levels = { good: number; mediocre: number; low: number }
export type StatsBar = { key: string; label: string; name: string; minutes: number; condition: OverviewCondition | null }

export function statsOf(period: StatsPeriod, anchor: string, data: CalendarData, floors: FloorIndex, today: string, conditionOf: (day: string) => OverviewCondition | null) {
  const days = daysOf(statsSpan(period, anchor))
  const past = days.filter((day) => day <= today)
  const minutesOf = (day: string) => data.study.get(day)?.minutes ?? 0

  let minutes = 0
  let sessions = 0
  let studied = 0
  let streak = 0
  let run = 0
  let best: { day: string; minutes: number } | null = null
  const colours: Record<OverviewCondition, number> = { good: 0, okay: 0, notEnough: 0, unknown: 0 }
  const habits: Record<"sleep" | "water" | "face", Levels> = { sleep: { good: 0, mediocre: 0, low: 0 }, water: { good: 0, mediocre: 0, low: 0 }, face: { good: 0, mediocre: 0, low: 0 } }
  const floor = { hit: 0, skip: 0, miss: 0 }
  const oath = { kept: 0, broke: 0 }
  const week = Array.from({ length: 7 }, () => ({ minutes: 0, days: 0 }))
  let sleepHalfHours = 0
  let sleepDays = 0
  for (const day of past) {
    const m = minutesOf(day)
    minutes += m
    sessions += data.study.get(day)?.sessions ?? 0
    run = m > 0 ? run + 1 : 0
    streak = Math.max(streak, run)
    if (m > 0) studied += 1
    if (m > 0 && (best === null || m > best.minutes)) best = { day, minutes: m }
    colours[conditionOf(day) ?? "unknown"] += 1
    const at = week[weekdayIndex(day)]
    if (at !== undefined) {
      at.minutes += m
      at.days += 1
    }
    const levels = habitsOfDay(day, today, data.oath.get(day), data.settings)
    if (levels !== null) {
      for (const key of ["sleep", "water", "face"] as const) {
        const level = levels[key]
        if (level !== null) habits[key][level] += 1
      }
    }
    const slept = data.oath.get(day)?.sleepHalfHours
    if (slept != null) {
      sleepHalfHours += slept
      sleepDays += 1
    }
    const status = floorOfDay(floors, day, today)?.status
    if (status === "hit" || status === "skip" || status === "miss") floor[status] += 1
    const kept = oathRunOfDay(data.oathRuns, day, today)
    if (kept !== null) oath[kept] += 1
  }

  // the period before; while this one is still running, only as many of its days as have passed here
  let before: number | null = null
  if (period !== "year" && past.length > 0) {
    const earlier = daysOf(statsSpan(period, addDays(days[0] ?? anchor, -1)))
    before = (past.length < days.length ? earlier.slice(0, past.length) : earlier).reduce((sum, day) => sum + minutesOf(day), 0)
  }

  const bars: StatsBar[] =
    period === "year"
      ? MONTH_NAMES.map((name, i) => {
          const prefix = anchor.slice(0, 4) + "-" + String(i + 1).padStart(2, "0")
          return { key: prefix, label: name.slice(0, 1), name, minutes: past.filter((d) => d.startsWith(prefix)).reduce((sum, d) => sum + minutesOf(d), 0), condition: null }
        })
      : days.map((day) => ({ key: day, label: String(Number(day.slice(8))), name: shortDay(day), minutes: minutesOf(day), condition: conditionOf(day) }))

  return {
    counted: past.length,
    minutes,
    sessions,
    studied,
    streak,
    best,
    before,
    perDay: past.length === 0 ? 0 : minutes / past.length,
    sleepHours: sleepDays === 0 ? null : sleepHalfHours / 2 / sleepDays,
    colours,
    habits,
    floor,
    oath,
    bars,
    weekdays: week.map((d) => (d.days === 0 ? 0 : d.minutes / d.days)),
  }
}
// AB:CALENDAR.STATS:END
