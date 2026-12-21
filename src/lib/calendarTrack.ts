import { regionDays, type LearnFacts, type LearnIndex, type RegionDaysTone } from "@/lib/learnRules"

// AB:CALENDAR.TRACK:START
// The rules of the Track view (pure: no screen, no database call, no clock). A day is YYYY-MM-DD. The days and the tone of a region are those of Learn (regionDays), so the two screens cannot differ.
export type TrackRegion = { key: string; from: string; to: string; days: number; tone: RegionDaysTone }
export type OathRunDays = { startedDay: string; endedDay: string | null }

// One row per region that was running on any day of the range, oldest start first. A region that is still open runs to today.
export function trackRegions(index: LearnIndex, facts: LearnFacts, from: string, to: string, today: string): TrackRegion[] {
  const rows: TrackRegion[] = []
  for (const [key, f] of Object.entries(facts.regions)) {
    const state = regionDays(index, key, facts, today)
    if (f === undefined || state === null) continue
    const end = f.gatePassedDay ?? f.gateSetAsideDay ?? today
    if (f.startedDay <= to && end >= from) rows.push({ key, from: f.startedDay, to: end, days: state.days, tone: state.tone })
  }
  return rows.sort((a, b) => a.from.localeCompare(b.from) || a.key.localeCompare(b.key))
}

// The Oath on one day: "broke" on a day a run ended, "kept" on a day a run covers, null otherwise (and for a day to come).
export function oathRunOfDay(runs: readonly OathRunDays[], day: string, today: string): "kept" | "broke" | null {
  if (day > today) return null
  if (runs.some((r) => r.endedDay === day)) return "broke"
  return runs.some((r) => r.startedDay <= day && (r.endedDay === null || day < r.endedDay)) ? "kept" : null
}
// AB:CALENDAR.TRACK:END
