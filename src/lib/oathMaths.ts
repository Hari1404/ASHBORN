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
