import type { FloorsState } from "@/lib/floorsRules"
import type { OverviewPresetName } from "@/lib/overviewLook"
import type { Quality } from "@/lib/timerMaths"

// AB:OVERVIEW.CONDITION:START
// The four conditions of the Overview and the one rule that picks one. The condition decides which look (preset) the moving background of the Overview gets: it replaces the old random pick. Plain values and plain functions: no screen, no database and no sound here. The screen is src/components/OverviewBackground.tsx. See CONNECTIONS.md C64.
// The names are the owner's own words, written the way the code writes them: "dont know" is unknown, "not sufficient" is notEnough, "okok" is okay and "good" is good.
export type OverviewCondition = "unknown" | "notEnough" | "okay" | "good"

// From the lowest to the best.
export const OVERVIEW_CONDITIONS: readonly OverviewCondition[] = ["unknown", "notEnough", "okay", "good"]

// Which look each condition gets (the presets are in overviewLook.ts). It is a Record on purpose: a new condition fails the type check until it has a look.
export const OVERVIEW_CONDITION_PRESET: Record<OverviewCondition, OverviewPresetName> = {
  unknown: "atmosphere",
  notEnough: "rose",
  okay: "corona",
  good: "lagoon",
}

export function presetOfCondition(condition: OverviewCondition): OverviewPresetName {
  return OVERVIEW_CONDITION_PRESET[condition]
}

// The colours of "the whole day" screen (the Laser Flow beam, the pills of the timeline and the legend, and the weekday) for each condition. They go with the look of the background of the same condition: every colour comes from the colours of that preset (overviewLook.ts), and the dark end of the preset is lifted a little, so that a pill is seen on the black screen. beam is the colour of the laser; accent is the bright colour of the weekday and of the first part of the tag bar; qualities are the four colours of the pills and of the legend, from the dimmest (meh) to the brightest (flow). It is a Record on purpose: a new condition fails the type check until it has its colours.
export type OverviewDayPalette = { beam: string; accent: string; qualities: Record<Quality, string> }
export const OVERVIEW_DAY_PALETTE: Record<OverviewCondition, OverviewDayPalette> = {
  // Atmosphere: blue and white
  unknown: { beam: "#38bdf8", accent: "#a5d8ff", qualities: { meh: "#3d63e0", solid: "#38bdf8", deep: "#a5d8ff", flow: "#f6f8ff" } },
  // Rose: red and pink
  notEnough: { beam: "#f43f5e", accent: "#fda4af", qualities: { meh: "#c12448", solid: "#f43f5e", deep: "#fda4af", flow: "#fff1f2" } },
  // Corona: brown and amber
  okay: { beam: "#f59e0b", accent: "#f59e0b", qualities: { meh: "#b66a0d", solid: "#f59e0b", deep: "#facd7b", flow: "#fffbeb" } },
  // Lagoon: teal
  good: { beam: "#5eead4", accent: "#5eead4", qualities: { meh: "#0d9488", solid: "#36bfae", deep: "#5eead4", flow: "#f0fdfa" } },
}

export function dayPaletteOf(condition: OverviewCondition): OverviewDayPalette {
  return OVERVIEW_DAY_PALETTE[condition]
}

// The two cut-offs of the rule below: the minutes of the day from which the condition is okay and from which it is good. Under okayFrom a day with time is notEnough.
export type ConditionCutoffs = { okayFrom: number; goodFrom: number }

// DEFAULT numbers of the rule below. They are the cut-offs used when no floor is known: Floors was never started, could not be read in time, or the day is older than the first attempt. With a floor known the cut-offs come from the floor (conditionCutoffsForDay), and these numbers are only the fallback.
export const CONDITION_MINUTES = { okayFrom: 120, goodFrom: 240 } as const

// The cut-offs follow the FLOOR the day was played on (the owner, 20 Dec 2026: green should come early on floor 1 and later on every floor above). okayFrom is the target of that floor, so okay and a hit (Floors: score >= target) are the same thing and a hit day is never rose. goodFrom is, in this order: the minutes the person typed for that floor (goodFromOf, a Record of floor to minutes that holds only the floors with a number of their own), else the target of the NEXT floor, else, on the top floor that has no next one, its own target plus CONDITION_TOP_FLOOR_STEP_MINUTES. It is always more than okayFrom (at least CONDITION_MIN_GAP_MINUTES more), whatever the numbers are, so a floor can never skip okay.
export const CONDITION_TOP_FLOOR_STEP_MINUTES = 60
export const CONDITION_MIN_GAP_MINUTES = 1

const CONDITION_DAY_SHAPE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

// From which minute a day is good, given the okay line of its floor: the minutes typed for that floor (typed, undefined when none), else the target of the next floor (nextTarget, undefined on the top floor), else okayFrom plus CONDITION_TOP_FLOOR_STEP_MINUTES. Never less than CONDITION_MIN_GAP_MINUTES above okayFrom. It is the one copy of this step: the Floors settings show its answer as the number that an empty "Good day from" stands for.
export function conditionGoodFrom(okayFrom: number, typed: number | undefined, nextTarget: number | undefined): number {
  const wanted = typed !== undefined ? typed : nextTarget !== undefined ? nextTarget : okayFrom + CONDITION_TOP_FLOOR_STEP_MINUTES
  return Number.isFinite(wanted) && wanted >= okayFrom + CONDITION_MIN_GAP_MINUTES ? wanted : okayFrom + CONDITION_MIN_GAP_MINUTES
}

// The cut-offs for one day (YYYY-MM-DD). state is what Floors read from the database (null when it did not, or never started). A day that Floors has closed is judged by the attempt it was played in (the target that attempt copied when it started, F9, the same target the day was judged against); a day that is still open (today, or yesterday not yet closed) is judged by the current attempt, which is the floor just cleared while a Move Up waits. A day before the first attempt, a day that is not a day and a state that cannot be used give the fallback CONDITION_MINUTES. Pure: nothing is read and nothing is changed.
export function conditionCutoffsForDay(state: FloorsState | null, day: string, goodFromOf: Readonly<Record<number, number>> = {}): ConditionCutoffs {
  const fallback: ConditionCutoffs = { okayFrom: CONDITION_MINUTES.okayFrom, goodFrom: CONDITION_MINUTES.goodFrom }
  if (state === null || state.attempts.length === 0 || !CONDITION_DAY_SHAPE.test(day)) return fallback
  const first = state.attempts[0]
  if (first === undefined || day < first.startedOn) return fallback
  const closed = state.results.find((r) => r.date === day)
  const attempt = closed !== undefined ? state.attempts[closed.attemptId - 1] : state.attempts[state.attempts.length - 1]
  if (attempt === undefined || !Number.isFinite(attempt.target) || attempt.target <= 0) return fallback
  const okayFrom = attempt.target
  const next = state.settings.find((f) => f.floor === attempt.floor + 1)
  return { okayFrom, goodFrom: conditionGoodFrom(okayFrom, goodFromOf[attempt.floor], next === undefined ? undefined : next.target) }
}

// THE RULE. This is the one place that says which condition a day is in. It is given the minutes of the day (the credited minutes of the day score, the same number the screen shows as the day number and the same number Floors judges) or null when they could not be read, and the cut-offs of that day (conditionCutoffsForDay; without them the fallback CONDITION_MINUTES). DEFAULT: a day with no time at all, or minutes that could not be read, is unknown (there is nothing to judge yet); under okayFrom is notEnough; from okayFrom is okay; from goodFrom is good.
export function conditionFromMinutes(minutes: number | null, cutoffs: ConditionCutoffs = CONDITION_MINUTES): OverviewCondition {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return "unknown"
  if (minutes >= cutoffs.goodFrom) return "good"
  if (minutes >= cutoffs.okayFrom) return "okay"
  return "notEnough"
}

// How long the Overview waits for the answer of the database before it opens with the condition unknown, in milliseconds. The look is chosen once, when the Overview opens: an answer that comes later does not change it.
export const CONDITION_WAIT_MS = 1500
// AB:OVERVIEW.CONDITION:END
