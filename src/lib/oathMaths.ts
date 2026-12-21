// AB:OATH.MATHS:START
// The plain values and functions behind the counters of the Oath panel (W, S and F). No screen and no database call.
// They are the rules of the approved reference page (oath-panel-reference.html), written once here, and the limits of supabase/oath_schema.sql (CONNECTIONS.md C109).
// W is water. The database and this file keep it in STEPS of 200 ml (0 to 12); the panel shows ml = steps x 200.
// Three bottles of 800 ml, four levels of 200 ml in each (0 to 2400 ml in all).
export const WATER_STEP_ML = 200
export const WATER_BOTTLE_ML = 800
export const WATER_BOTTLES = 3
export const WATER_STEPS_PER_BOTTLE = WATER_BOTTLE_ML / WATER_STEP_ML // 4
export const WATER_MAX_STEPS = WATER_BOTTLES * WATER_STEPS_PER_BOTTLE // 12
// S is sleep. The database keeps it in half hours (0 to 48); the panel allows 0 to 14 hours.
export const SLEEP_MAX_HALF_HOURS = 28
// F is the number of times the face was washed (the database allows 0 to 30).
export const FACE_MAX = 30

export function isWaterSteps(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= WATER_MAX_STEPS
}

// The ml that a number of steps stands for (the panel shows this).
export function waterMl(steps: number): number {
  return steps * WATER_STEP_ML
}

// The words under Water: the amount, or the size of the bottles while nothing was drunk.
export function waterLabel(steps: number): string {
  return steps === 0 ? WATER_BOTTLE_ML + " ml bottles" : waterMl(steps) + " ml"
}

// How full bottle 1, 2 or 3 is: 0 (empty) to 4 (full). The bottles fill from the first one up.
export function bottleLevel(steps: number, bottle: number): number {
  const level = steps - (bottle - 1) * WATER_STEPS_PER_BOTTLE
  return Math.max(0, Math.min(WATER_STEPS_PER_BOTTLE, level))
}

// What a tap on bottle 1, 2 or 3 does. It lifts that bottle by one level and the bottles before it fill themselves (the third bottle from empty:
// 1800, 2000, 2200, 2400 ml). A full bottle empties on the next tap. A full bottle further back drops the bottles after it.
export function tapBottle(steps: number, bottle: number): number {
  const low = (bottle - 1) * WATER_STEPS_PER_BOTTLE
  const high = bottle * WATER_STEPS_PER_BOTTLE
  if (steps < low) return low + 1
  if (steps < high) return steps + 1
  if (steps === high) return low
  return high
}

// "Drink water" in the break screens: ONE level of 200 ml, never above the top.
export function addWaterStep(steps: number): number {
  return Math.min(WATER_MAX_STEPS, steps + 1)
}

// Sleep in half hours, moved by one step up or down inside 0 to 28.
export function stepSleep(halfHours: number, direction: 1 | -1): number {
  return Math.min(SLEEP_MAX_HALF_HOURS, Math.max(0, halfHours + direction))
}

// "7 h", "7.5 h".
export function sleepText(halfHours: number): string {
  return halfHours / 2 + " h"
}

// The face counter moved by one, inside 0 to 30.
export function stepFace(count: number, direction: 1 | -1): number {
  return Math.min(FACE_MAX, Math.max(0, count + direction))
}

// ---- Habit levels and the bath hold (DECISIONS_OATH_HABITS.md, CONNECTIONS.md C115) ----
// A habit is LOW below mediocreFrom, MEDIOCRE from mediocreFrom up to below goodFrom and GOOD from goodFrom. The level is worked out when it is shown from the plain counter and saved nowhere,
// so a change of a number re-scores every day. Sleep is in half hours, water in steps of 200 ml, face washes in times, the same units as the counters above.
// The STARTING numbers are written here and nowhere else: the database keeps only what the owner saved (oath_settings), and a person with no row has these.
export const OATH_HABITS = ["sleep", "water", "face"] as const
export type OathHabit = (typeof OATH_HABITS)[number]
export type HabitLevel = "low" | "mediocre" | "good"
export type LevelCutoffs = { mediocreFrom: number; goodFrom: number }
export type OathSettings = { levels: Record<OathHabit, LevelCutoffs>; bathHoldSeconds: number }

export const OATH_LEVEL_DEFAULTS: Readonly<Record<OathHabit, LevelCutoffs>> = {
  sleep: { mediocreFrom: 10, goodFrom: 14 },
  water: { mediocreFrom: 6, goodFrom: 10 },
  face: { mediocreFrom: 2, goodFrom: 3 },
}
// The smallest and the largest number a cut-off may be: the same as the checks of the table oath_settings (supabase/oath_schema.sql).
export const OATH_LEVEL_LIMITS: Readonly<Record<OathHabit, { min: number; max: number }>> = {
  sleep: { min: 1, max: SLEEP_MAX_HALF_HOURS },
  water: { min: 1, max: WATER_MAX_STEPS },
  face: { min: 1, max: FACE_MAX },
}

// How long the Face washes row is held to mark the day as bathed, in whole seconds (a setting: 2 to 4, the starting number is 3).
export const BATH_HOLD_DEFAULT_SECONDS = 3
export const BATH_HOLD_MIN_SECONDS = 2
export const BATH_HOLD_MAX_SECONDS = 4

export const OATH_SETTINGS_DEFAULTS: Readonly<OathSettings> = { levels: OATH_LEVEL_DEFAULTS, bathHoldSeconds: BATH_HOLD_DEFAULT_SECONDS }

export function isBathHoldSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= BATH_HOLD_MIN_SECONDS && value <= BATH_HOLD_MAX_SECONDS
}

// The cut-offs of one habit are fine when both are whole numbers inside the limits of that habit and mediocre is below good (so no level can be skipped).
export function isLevelCutoffs(habit: OathHabit, cutoffs: LevelCutoffs): boolean {
  const { min, max } = OATH_LEVEL_LIMITS[habit]
  const fits = (n: number) => Number.isInteger(n) && n >= min && n <= max
  return fits(cutoffs.mediocreFrom) && fits(cutoffs.goodFrom) && cutoffs.mediocreFrom < cutoffs.goodFrom
}

export function isOathSettings(settings: OathSettings): boolean {
  return OATH_HABITS.every((habit) => isLevelCutoffs(habit, settings.levels[habit])) && isBathHoldSeconds(settings.bathHoldSeconds)
}

// The level of a day for one habit. null = no level: sleep that was never entered is not a bad night. 0 water and 0 face washes are low.
export function habitLevel(value: number | null, cutoffs: LevelCutoffs): HabitLevel | null {
  if (value === null) return null
  if (value >= cutoffs.goodFrom) return "good"
  return value >= cutoffs.mediocreFrom ? "mediocre" : "low"
}

// The hold of the bath in milliseconds. A number that is not allowed (it can only come from a database that was changed by hand) is the starting number.
export function bathHoldMs(seconds: number): number {
  return (isBathHoldSeconds(seconds) ? seconds : BATH_HOLD_DEFAULT_SECONDS) * 1000
}

// ---- The sheet "Habit levels" (DECISIONS_OATH_HABITS.md section 6, CONNECTIONS.md C117) ----
// The numbers a cut-off may take on the sheet. Mediocre stays below good and good stays above mediocre, and both stay inside the limits of their habit, so a set that the database would refuse (BAD_SETTINGS) cannot be made there.
export type CutoffSide = "mediocreFrom" | "goodFrom"

export function cutoffRange(habit: OathHabit, side: CutoffSide, cutoffs: LevelCutoffs): { min: number; max: number } {
  const { min, max } = OATH_LEVEL_LIMITS[habit]
  return side === "mediocreFrom" ? { min, max: cutoffs.goodFrom - 1 } : { min: cutoffs.mediocreFrom + 1, max }
}

// A cut-off moves by one step of its habit (half an hour, 200 ml, one time) and stops where its range stops.
export function canStepCutoff(habit: OathHabit, side: CutoffSide, cutoffs: LevelCutoffs, direction: 1 | -1): boolean {
  const range = cutoffRange(habit, side, cutoffs)
  const next = cutoffs[side] + direction
  return next >= range.min && next <= range.max
}

export function stepCutoff(habit: OathHabit, side: CutoffSide, cutoffs: LevelCutoffs, direction: 1 | -1): LevelCutoffs {
  return canStepCutoff(habit, side, cutoffs, direction) ? { ...cutoffs, [side]: cutoffs[side] + direction } : cutoffs
}

// The hold of the bath moves by one second inside 2 to 4.
export function stepBathHold(seconds: number, direction: 1 | -1): number {
  return Math.min(BATH_HOLD_MAX_SECONDS, Math.max(BATH_HOLD_MIN_SECONDS, seconds + direction))
}

// Two sets of settings are the same when all seven numbers are the same (a new reading brings a new object with the same numbers, and that must not count as a change).
export function sameSettings(a: OathSettings, b: OathSettings): boolean {
  return a.bathHoldSeconds === b.bathHoldSeconds && OATH_HABITS.every((habit) => a.levels[habit].mediocreFrom === b.levels[habit].mediocreFrom && a.levels[habit].goodFrom === b.levels[habit].goodFrom)
}

// The five answers to "what triggered it" (the database keeps the key; the screen shows the words).
export const OATH_TRIGGERS = [
  { key: "bored", words: "Bored" },
  { key: "stressed", words: "Stressed" },
  { key: "lonely", words: "Lonely" },
  { key: "tired", words: "Tired" },
  { key: "late_night", words: "Late night" },
] as const
export type OathTrigger = (typeof OATH_TRIGGERS)[number]["key"]

export function isOathTrigger(value: unknown): value is OathTrigger {
  return OATH_TRIGGERS.some((trigger) => trigger.key === value)
}
// AB:OATH.MATHS:END
