import { WEEKDAY_NAMES, floorOfDay, habitsOfDay, shortDay, weekdayOf, type CalendarData, type CalendarRegionRow, type FloorIndex } from "@/lib/calendarRules"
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
    // a region the content does not know (a gate newer than this copy of the app) is left out: regionDays throws on it
    if (!index.regions.has(key)) continue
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
// ---- The filters of the Track (the dock changes them) ----
export type TrackMode = "lines" | "weeks"
export type TrackShow = "all" | "regions" | "oath" | "floors"
// a status is a tone of Learn; a set-aside region under its limit ("aside") is listed under All only
export type TrackStatus = "all" | "running" | "late" | "done"
// show and longest are for Lines only. picked holds region keys; it outlives a change of month.
export type TrackFilters = { mode: TrackMode; show: TrackShow; status: TrackStatus; longest: boolean; picked: readonly string[] }
export const TRACK_AT_FIRST: TrackFilters = { mode: "lines", show: "all", status: "all", longest: false, picked: [] }
export const TRACK_SHOW_WORDS: Readonly<Record<TrackShow, string>> = { all: "Everything", regions: "Regions", oath: "Oath", floors: "Floors" }
export const TRACK_STATUS_WORDS: Readonly<Record<TrackStatus, string>> = { all: "All", running: "Running", late: "Late", done: "Passed" }

export type TrackAction = { type: "mode"; mode: TrackMode } | { type: "show"; show: TrackShow } | { type: "status"; status: TrackStatus } | { type: "longest" } | { type: "pick"; key: string } | { type: "unpick" }

// Choosing a status clears the picked regions. Picking a region while only the Oath or Floors are shown goes back to Everything.
export function trackFiltersStep(filters: TrackFilters, action: TrackAction): TrackFilters {
  switch (action.type) {
    case "mode":
      return { ...filters, mode: action.mode }
    case "show":
      return { ...filters, show: action.show }
    case "status":
      return { ...filters, status: action.status, picked: [] }
    case "longest":
      return { ...filters, longest: !filters.longest }
    case "unpick":
      return { ...filters, picked: [] }
    case "pick": {
      const picked = filters.picked.includes(action.key) ? filters.picked.filter((k) => k !== action.key) : [...filters.picked, action.key]
      return { ...filters, picked, show: filters.show === "oath" || filters.show === "floors" ? "all" : filters.show }
    }
  }
}

// The regions of the month that have the chosen status, in the order of the rows (longest first only in Lines).
export function regionsWithStatus(regions: readonly TrackRegion[], filters: TrackFilters, status: TrackStatus = filters.status): TrackRegion[] {
  const rows = regions.filter((r) => status === "all" || r.tone === status)
  return filters.longest && filters.mode === "lines" ? rows.sort((a, b) => b.days - a.days) : rows
}

// The picked regions among them. Picks that are not in the month on screen are kept but have no effect.
export function pickedRegions(regions: readonly TrackRegion[], filters: TrackFilters): TrackRegion[] {
  return regionsWithStatus(regions, filters).filter((r) => filters.picked.includes(r.key))
}

export function shownRegions(regions: readonly TrackRegion[], filters: TrackFilters): TrackRegion[] {
  const picked = pickedRegions(regions, filters)
  return picked.length > 0 ? picked : regionsWithStatus(regions, filters)
}

// What is tapped or under the mouse: a row (or a bar) and a day.
export type TrackFocus = { row: string | null; day: string | null }
export const NO_FOCUS: TrackFocus = { row: null, day: null }

// ---- The words of the line under the title ----
export function daysWords(n: number): string {
  return String(n) + (n === 1 ? " day" : " days")
}
export function weekdayShort(day: string): string {
  return (WEEKDAY_NAMES[weekdayOf(day)] ?? "").slice(0, 3)
}
export function trackSummary(regions: readonly TrackRegion[]): string {
  if (regions.length === 0) return "No region ran this month."
  const open = regions.filter((r) => r.state === "open").length
  const late = regions.filter((r) => r.tone === "late").length
  return String(regions.length) + (regions.length === 1 ? " item" : " items") + " \u00b7 " + String(open) + " open, " + String(late) + " late"
}
export function trackRegionLine(region: TrackRegion, name: string): string {
  const how =
    region.state === "open"
      ? "day " + String(region.days) + (region.tone === "late" ? ", running late" : ", running")
      : (region.state === "passed" ? "passed after " : "set aside after ") + daysWords(region.days)
  return name + " \u00b7 started " + weekdayShort(region.from) + " " + shortDay(region.from) + " \u00b7 " + how
}

// ---- Lines: one row for each thing, one cell for each day of the month ----
export type TrackValue = "oath" | "miss" | "good" | "mediocre" | "low" | "hit" | "skip" | RegionDaysTone
export type TrackCell = { day: string; future: boolean; value: TrackValue | null; text: string; counted: boolean }
// count is the number at the end of the row: kept days, good days, hit days, or days the region ran in this month
export type TrackRow = { id: string; code: string; name: string; cells: TrackCell[]; count: number }
type CellFacts = { value: TrackValue; text?: string; counted?: boolean }

function trackRow(id: string, code: string, name: string, days: readonly string[], today: string, of: (day: string) => CellFacts | null): TrackRow {
  const cells = days.map((day): TrackCell => {
    const facts = day > today ? null : of(day)
    return { day, future: day > today, value: facts?.value ?? null, text: facts?.text ?? "", counted: facts?.counted === true }
  })
  return { id, code, name, cells, count: cells.filter((c) => c.counted).length }
}

export function oathRows(days: readonly string[], data: CalendarData, today: string): TrackRow[] {
  const run = trackRow("oath", "Oath", "Oath run", days, today, (day) => {
    const oath = oathDayOf(data.oathRuns, day, today)
    if (oath === null) return null
    return oath.state === "kept" ? { value: "oath", counted: true } : { value: "miss", text: "\u00d7" }
  })
  const habits = (
    [
      ["sleep", "Sleep", "Sleep"],
      ["water", "Water", "Water"],
      ["face", "Face", "Face, \u2022 bath"],
    ] as const
  ).map(([habit, code, name]) =>
    trackRow(habit, code, name, days, today, (day) => {
      const facts = habitsOfDay(day, today, data.oath.get(day), data.settings)
      const level = facts?.[habit] ?? null
      if (level === null) return null
      return { value: level, counted: level === "good", text: habit === "face" && facts?.bathed === true ? "\u2022" : "" }
    }),
  )
  return [run, ...habits]
}

// A day with no verdict yet (open, or not judged) is an empty cell.
export function floorRow(days: readonly string[], floors: FloorIndex, today: string): TrackRow {
  return trackRow("floor", "Floor", "Floor hit", days, today, (day) => {
    const floor = floorOfDay(floors, day, today)
    if (floor === null || floor.status === "open" || floor.status === "not_judged") return null
    const text = floor.status === "hit" ? String(floor.floor) : floor.status === "skip" ? "\u00bb" : "\u00d7"
    return { value: floor.status, text, counted: floor.status === "hit" }
  })
}

export function regionRow(days: readonly string[], today: string, region: TrackRegion, words: RegionWords): TrackRow {
  return trackRow("region:" + region.key, words.code, words.name, days, today, (day) => (day >= region.from && day <= region.to ? { value: region.tone, counted: true } : null))
}

// ---- Week bars: the lanes and the bars of one row of tiles ----
const LANE_ORDER: Readonly<Record<RegionDaysTone, number>> = { late: 0, running: 1, done: 2, aside: 3 }

// Every region gets one lane for the whole month (late first, then running, passed, set aside, then by start day; the first lane with no overlap), so a region keeps its place from week to week.
export function regionLanes(regions: readonly TrackRegion[]): Map<string, number> {
  const taken: TrackRegion[][] = []
  const lanes = new Map<string, number>()
  const order = [...regions].sort((a, b) => LANE_ORDER[a.tone] - LANE_ORDER[b.tone] || a.from.localeCompare(b.from) || a.key.localeCompare(b.key))
  for (const region of order) {
    let lane = 0
    while (taken[lane]?.some((other) => other.from <= region.to && region.from <= other.to) === true) lane += 1
    taken[lane] = [...(taken[lane] ?? []), region]
    lanes.set(region.key, lane)
  }
  return lanes
}

// row is the line of the bar inside the tiles (from 1), start and end are css grid lines (end is the line after the last tile)
export type TrackBar = { region: TrackRegion; row: number; start: number; end: number; startsHere: boolean; endsHere: boolean }

// The bars over one row of tiles (null is the empty place of a day of another month). Lanes nothing uses in this row are closed up.
export function rowBars(cells: readonly (string | null)[], regions: readonly TrackRegion[], lanes: ReadonlyMap<string, number>): { rows: number; bars: TrackBar[] } {
  const inRow = regions.flatMap((region) => {
    const at = cells.flatMap((day, i) => (day !== null && day >= region.from && day <= region.to ? [i] : []))
    const first = at[0]
    const last = at[at.length - 1]
    return first === undefined || last === undefined ? [] : [{ region, first, last, lane: lanes.get(region.key) ?? 0 }]
  })
  const used = [...new Set(inRow.map((b) => b.lane))].sort((a, b) => a - b)
  const bars = inRow.map(({ region, first, last, lane }) => ({ region, row: used.indexOf(lane) + 1, start: first + 1, end: last + 2, startsHere: cells[first] === region.from, endsHere: cells[last] === region.to }))
  return { rows: used.length, bars }
}

// The height of a bar (px) and of the room for the bars under the day number. Picked bars are thicker while they are few.
export function barHeight(rows: number, picked: boolean, phone: boolean): number {
  if (rows === 0) return 0
  if (picked && rows < 5) return 18
  return Math.max(phone ? 6 : 3, Math.min(14, Math.floor((46 - (rows - 1) * 2) / rows)))
}
export function barArea(rows: number, height: number): number {
  return Math.max(46, rows * height + Math.max(0, rows - 1) * 2)
}
// AB:CALENDAR.TRACK:END
