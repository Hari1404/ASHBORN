import type { OathErrorKind } from "@/lib/oathApi"
import { WATER_BOTTLE_ML, WATER_STEP_ML, WATER_STEPS_PER_BOTTLE, bottleLevel, sleepText, stepSleep, waterMl, type CutoffSide, type LevelCutoffs, type OathHabit } from "@/lib/oathMaths"

// AB:OATH.VIEW:START
// The plain values and words behind what the Oath panel draws (OathPanel.tsx). No screen and no database call.
// The words are the ones of the approved reference page (oath-panel-reference.html). The counters themselves (water steps, sleep, face) are the rules of oathMaths.ts.

// The time base of the panel: the server time at the last read and the time of this device at that moment. The stopwatch is worked out from it, never from the clock of the phone alone.
// keepOathBase is a copy of keepTimeBase of useTimer.ts (a new reading replaces the old one only when the two differ by 1.5 seconds, so the digits never jump back and forth).
export type OathTimeBase = { serverMs: number; localMs: number }
export const OATH_BASE_JITTER_MS = 1500

export function oathServerNowMs(base: OathTimeBase, localNowMs: number): number {
  return base.serverMs + Math.max(0, localNowMs - base.localMs)
}

export function keepOathBase(old: OathTimeBase | null, next: OathTimeBase, localNowMs: number): OathTimeBase {
  if (old === null) return next
  return Math.abs(oathServerNowMs(next, localNowMs) - oathServerNowMs(old, localNowMs)) < OATH_BASE_JITTER_MS ? old : next
}

// The whole seconds an oath has been kept: from its start to the server time now, never below 0. No run is 0.
export function keptSeconds(startedAtMs: number | null, serverNowMs: number): number {
  if (startedAtMs === null) return 0
  return Math.max(0, Math.floor((serverNowMs - startedAtMs) / 1000))
}

function two(n: number): string {
  return String(n).padStart(2, "0")
}

// The big stopwatch: days, hours, minutes, seconds (00:00:00:00). The days grow past two digits after 99 days (100:00:00:00) and never stop, so a run of hundreds of days still fits.
export function stopwatchText(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  return two(Math.floor(total / 86400)) + ":" + two(Math.floor((total % 86400) / 3600)) + ":" + two(Math.floor((total % 3600) / 60)) + ":" + two(total % 60)
}

// How wide the stopwatch is, in em: a digit is a box of 0.6 em and a colon one of 0.3 em (.ab-oath-dg in oath.css), plus a little room.
// The css divides the room of the screen by this number, so that the digits shrink instead of running out of the panel on a narrow phone (see CONNECTIONS.md C111).
export const STOPWATCH_DIGIT_EM = 0.6
export const STOPWATCH_COLON_EM = 0.3
export const STOPWATCH_SLACK_EM = 0.1

export function stopwatchWidthEm(text: string): number {
  let em = STOPWATCH_SLACK_EM
  for (const character of text) em += character === ":" ? STOPWATCH_COLON_EM : STOPWATCH_DIGIT_EM
  return Math.round(em * 100) / 100
}

function unit(n: number, word: string): string {
  return n + " " + word + (n === 1 ? "" : "s")
}

// The time kept in words: "2 days 3 hours", "7 hours", "12 minutes", "less than a minute" (the same rule as the reference page).
export function keptWords(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (days > 0) return unit(days, "day") + (hours > 0 ? " " + unit(hours, "hour") : "")
  if (hours > 0) return unit(hours, "hour")
  if (minutes > 0) return unit(minutes, "minute")
  return "less than a minute"
}

// The line under the title of the panel.
export function statusLine(running: boolean, seconds: number, bestSeconds: number | null): string {
  if (running) return "Kept for " + keptWords(seconds)
  if (bestSeconds !== null && bestSeconds > 0) return "Not taken. Best run: " + keptWords(bestSeconds)
  return "Not taken yet"
}

// The little label that slides out of the icon (and the name of the button for a screen reader).
export function iconTip(running: boolean, seconds: number): string {
  return running ? "Oath kept " + keptWords(seconds) : "The Oath"
}

// Water. The bottle is drawn as a path inside a box 45 units high: 35 is empty, 0 is full, with four equal steps between (the reference page).
export const BOTTLE_EMPTY_Y = 35
export const BOTTLE_FULL_STEP_Y = 8.25

export function bottleFillY(level: number): number {
  const clamped = Math.max(0, Math.min(WATER_STEPS_PER_BOTTLE, Math.floor(level)))
  return clamped === 0 ? BOTTLE_EMPTY_Y : 33 - clamped * BOTTLE_FULL_STEP_Y
}

// The name of a bottle for a screen reader: "Bottle 2, 400 of 800 ml".
export function bottleName(steps: number, bottle: number): string {
  return "Bottle " + bottle + ", " + bottleLevel(steps, bottle) * WATER_STEP_ML + " of " + WATER_BOTTLE_ML + " ml"
}

// The pause between bottles that change together: they fill from the first one up and empty from the last one down, 90 ms apart (the reference page).
export const BOTTLE_STAGGER_MS = 90

export function bottleDelays(fromSteps: number, toSteps: number): number[] {
  const changed = [1, 2, 3].filter((bottle) => bottleLevel(fromSteps, bottle) !== bottleLevel(toSteps, bottle))
  if (changed.length > 0 && bottleLevel(toSteps, changed[0]) < bottleLevel(fromSteps, changed[0])) changed.reverse()
  const delays = [0, 0, 0]
  changed.forEach((bottle, index) => {
    delays[bottle - 1] = index * BOTTLE_STAGGER_MS
  })
  return delays
}

// Sleep. The panel asks about YESTERDAY (a night is only known once it is over); water and face are of today. Nothing is saved for that day until the first tap; that tap sets the usual 7 hours and every tap after it moves by half an hour (a default of this packet: the owner may change it).
export const SLEEP_START_HALF_HOURS = 14
export const SLEEP_BAR_FULL_HOURS = 12

export function moveSleep(halfHours: number | null, direction: 1 | -1): number {
  return halfHours === null ? SLEEP_START_HALF_HOURS : stepSleep(halfHours, direction)
}

export function sleepShown(halfHours: number | null): string {
  return halfHours === null ? "Not set" : halfHours / 2 + " h"
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// The words under Sleep: which day the sleep is for, "yesterday, 18 Dec" (just "yesterday" until the first reading). The day comes as "2026-12-18" from the database.
export function sleepDayWords(sleepDay: string | null): string {
  if (sleepDay === null) return "yesterday"
  const hit = /^\d{4}-(\d{2})-(\d{2})$/.exec(sleepDay)
  const month = hit === null ? undefined : MONTHS[Number(hit[1]) - 1]
  if (hit === null || month === undefined) return "yesterday"
  return "yesterday, " + Number(hit[2]) + " " + month
}

// How full the thin sleep bar is, in whole percent (12 hours or more is full).
export function sleepBarPercent(halfHours: number | null): number {
  if (halfHours === null) return 0
  return Math.round(Math.min(100, (halfHours / 2 / SLEEP_BAR_FULL_HOURS) * 100))
}

// The bath (DECISIONS_OATH_HABITS.md section 4): the line under "Face washes", what a screen reader is told about the hold, and what it hears when the hold is done.
export function bathLine(bathed: boolean): string {
  return bathed ? "bathed today" : "times today"
}

// The seconds of a hold as the words say them: 3000 ms is "3", 2500 ms would be "2.5".
export function holdSecondsText(holdMs: number): string {
  return String(Math.round(holdMs / 100) / 10)
}

export function bathHint(holdMs: number, bathed: boolean): string {
  return "Press and hold for " + holdSecondsText(holdMs) + " seconds to " + (bathed ? "take the bath mark off today" : "mark today as bathed")
}

export function bathSaid(bathed: boolean): string {
  return bathed ? "Today is marked as bathed." : "Today is no longer marked as bathed."
}

// The sheet "Habit levels" (DECISIONS_OATH_HABITS.md section 6): a cut-off in the unit people think in (hours, ml, times), the names of the buttons and the line that says the three ranges in words.
export const HABIT_NAMES: Readonly<Record<OathHabit, string>> = { sleep: "Sleep", water: "Water", face: "Face washes" }
export const CUTOFF_SIDE_WORDS: Readonly<Record<CutoffSide, string>> = { mediocreFrom: "Mediocre from", goodFrom: "Good from" }

export function levelValueText(habit: OathHabit, value: number): string {
  if (habit === "sleep") return sleepText(value)
  if (habit === "water") return waterMl(value) + " ml"
  return value + (value === 1 ? " time" : " times")
}

// "Sleep, mediocre from": the name of a stepper for a screen reader (its buttons say Lower and Raise in front of it).
export function cutoffName(habit: OathHabit, side: CutoffSide): string {
  return HABIT_NAMES[habit] + ", " + CUTOFF_SIDE_WORDS[side].toLowerCase()
}

// "Low under 5 h. Mediocre 5 h to under 7 h. Good 7 h and more."
export function levelsLine(habit: OathHabit, cutoffs: LevelCutoffs): string {
  const mediocre = levelValueText(habit, cutoffs.mediocreFrom)
  const good = levelValueText(habit, cutoffs.goodFrom)
  return "Low under " + mediocre + ". Mediocre " + mediocre + " to under " + good + ". Good " + good + " and more."
}

export function bathSecondsText(seconds: number): string {
  return seconds + " s"
}

// What the panel says when a call failed. Plain words, no error names.
export function oathProblemText(kind: OathErrorKind): string {
  switch (kind) {
    case "NO_CONNECTION":
      return "No connection. Waiting to reconnect."
    case "NOT_SIGNED_IN":
      return "You are signed out. Sign in again."
    case "BAD_TIMEZONE":
      return "The time zone of this device was refused."
    case "BAD_COUNT":
      return "That amount was refused."
    case "BAD_SETTINGS":
      return "Those numbers were refused."
    case "BAD_REPLY":
      return "The answer could not be read."
    case "NOT_READY":
      return "No database connection is set up."
    default:
      return "Something went wrong. Try again."
  }
}
// AB:OATH.VIEW:END
