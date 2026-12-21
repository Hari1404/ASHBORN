import type { CalendarRegionRow } from "@/lib/calendarRules"
import { daysBetween } from "@/lib/floorsRules"
import { regionDays, type LearnFacts, type LearnIndex, type RegionDaysTone } from "@/lib/learnRules"

// AB:CALENDAR.TRACK:START
// The rules of the Track view (pure: no screen, no database call, no clock). A day is YYYY-MM-DD. The days and the tone of a region are those of Learn (regionDays), so the two screens cannot differ.
// state: "open" while the gate is not passed or set aside (the row runs to today), "passed" or "aside" once it is (the row ends on that day). The tone is the one of Learn (a region passed after its limit is "late" as a record).
export type TrackRegionState = "open" | "passed" | "aside"
export type TrackRegion = { key: string; from: string; to: string; days: number; tone: RegionDaysTone; state: TrackRegionState }
export type OathRunDays = { startedDay: string; endedDay: string | null }

// One row per region that was running on any day of the range, oldest start first. A region that is still open runs to today.
export function trackRegions(index: LearnIndex, facts: LearnFacts, from: string, to: string, today: string): TrackRegion[] {
  const rows: TrackRegion[] = []
  for (const [key, f] of Object.entries(facts.regions)) {
    const state = regionDays(index, key, facts, today)
    if (f === undefined || state === null) continue
    const end = f.gatePassedDay ?? f.gateSetAsideDay ?? today
    const ended: TrackRegionState = f.gatePassedDay != null ? "passed" : f.gateSetAsideDay != null ? "aside" : "open"
    if (f.startedDay <= to && end >= from) rows.push({ key, from: f.startedDay, to: end, days: state.days, tone: state.tone, state: ended })
  }
  return rows.sort((a, b) => a.from.localeCompare(b.from) || a.key.localeCompare(b.key))
}

// The Oath on one day: "broke" on a day a run ended, "kept" on a day a run covers, null otherwise (and for a day to come).
export function oathRunOfDay(runs: readonly OathRunDays[], day: string, today: string): "kept" | "broke" | null {
  if (day > today) return null
  if (runs.some((r) => r.endedDay === day)) return "broke"
  return runs.some((r) => r.startedDay <= day && (r.endedDay === null || day < r.endedDay)) ? "kept" : null
}

// The Oath of a day with its day number: { state: "kept", n } where n is the day of the run (the day a run began is day 1), { state: "broke", n: 0 } on the day a run ended, null otherwise. When a run ended and a new one began on the same day, the day is "broke" (the day the count started again).
export type OathDayState = { state: "kept"; n: number } | { state: "broke"; n: 0 }
export function oathDayOf(runs: readonly OathRunDays[], day: string, today: string): OathDayState | null {
  const kind = oathRunOfDay(runs, day, today)
  if (kind === null) return null
  if (kind === "broke") return { state: "broke", n: 0 }
  let start: string | null = null
  for (const r of runs) if (r.startedDay <= day && (r.endedDay === null || day < r.endedDay) && (start === null || r.startedDay > start)) start = r.startedDay
  return { state: "kept", n: start === null ? 1 : daysBetween(start, day) + 1 }
}

// The facts of Learn that regionDays needs, made from the rows of the regions layer (the items are not needed for the days of a region).
export function learnFactsOfRegions(rows: readonly CalendarRegionRow[]): LearnFacts {
  const regions: Record<string, { startedDay: string; gatePassedDay: string | null; gateSetAsideDay: string | null }> = {}
  for (const r of rows) regions[r.regionKey] = { startedDay: r.startedDay, gatePassedDay: r.gatePassedDay, gateSetAsideDay: r.gateSetAsideDay }
  return { items: {}, regions }
}

// The short code and the words of a region for the screen: "PY·A" and "Python A" (the code of its subject, then the last letter of its id, which is A for A, NP-A and TA alike), and its own title. A key the content does not know falls back to the key itself.
export type RegionWords = { code: string; name: string; title: string }
export function regionWords(index: LearnIndex, key: string): RegionWords {
  const at = index.regions.get(key)
  if (at === undefined) return { code: key, name: key, title: key }
  const subject = index.subjects.find((s) => s.id === at.subject)
  const letter = at.region.id.slice(-1)
  return { code: (subject === undefined ? at.subject : subject.code) + "\u00b7" + letter, name: (subject === undefined ? at.subject : subject.name) + " " + letter, title: at.region.n }
}
// AB:CALENDAR.TRACK:END
