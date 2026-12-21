import { floorAttemptDay, floorOfDay, habitsOfDay, minutesText, type CalendarData, type FloorIndex } from "@/lib/calendarRules"
import { oathDayOf } from "@/lib/calendarTrack"
import type { OverviewCondition } from "@/lib/overviewCondition"
import { sleepText, waterMl, type HabitLevel } from "@/lib/oathMaths"

// AB:CALENDAR.LAYERS:START
// THE PLACE WHERE THE CALENDAR IS EXTENDED (DECISIONS_CALENDAR.md section 8). A layer is one kind of thing a day can show: the Oath, the habits, the floor, and whatever the owner adds later. The screen draws the chips (the Month shows one layer at a time), the badges of every tile and the lines of the day card from CALENDAR_LAYERS and from nothing else, so a new layer is ONE new object in that list. The layer holds words and shapes; every number it needs comes from the facts (CalendarData) or from a settings record, never from here.
// How to add a layer, in full: (1) supabase/calendar.sql: one more key under layers. (2) calendarApi.ts: one more reader and one more field of CalendarData (calendarRules.ts). (3) here: one more object below. The test of this file walks the list and finds a layer that is broken (a repeated id, an empty label, a function that throws on a day with no facts).

// What a layer is given about the day it draws.
export type CalendarContext = { data: CalendarData; floors: FloorIndex; today: string }

// The icons the screen can draw. A badge with an icon the screen does not know is drawn as its glyph, so a new layer needs no new picture.
export type CalendarIcon = "sleep" | "water" | "face" | "floor" | "oath" | "skip" | "miss"
// tone: the look of the badge, put in data-tone. The css knows low, mediocre, good (habits), hit, skip, miss, open, rest (floors) and oath, miss (the Oath); any other word is drawn plain.
export type CalendarBadge = { key: string; icon?: CalendarIcon; glyph: string; tone: string; ring: boolean; text: string }

export type CalendarLayer = {
  // lower case letters and digits; unique; it is the key of the chip and of the toggle
  id: string
  // the words on the chip
  label: string
  // whether the layer is on when the Calendar opens
  onAtFirst: boolean
  // the small signs on the tile of one day (none for a day with nothing to say)
  badges: (day: string, ctx: CalendarContext) => CalendarBadge[]
  // the lines of the day card (none for a day with nothing to say). Plain words, as a screen reader should hear them.
  lines: (day: string, ctx: CalendarContext) => string[]
}

const LEVEL_WORD: Record<HabitLevel, string> = { low: "low", mediocre: "mediocre", good: "good" }

// ---- The Oath ----
// Kept with the day of its run, or broken on the day a run ended (oathDayOf, calendarTrack.ts). Nothing is said when no run touches the days on screen: a person who never took the Oath is not told on every day that it was not taken.
const oathLayer: CalendarLayer = {
  id: "oath",
  label: "Oath",
  onAtFirst: false,
  badges(day, ctx) {
    const oath = oathDayOf(ctx.data.oathRuns, day, ctx.today)
    if (oath === null) return []
    if (oath.state === "broke") return [{ key: "oath", icon: "miss", glyph: "", tone: "miss", ring: false, text: "oath broken" }]
    return [{ key: "oath", icon: "oath", glyph: String(oath.n), tone: "oath", ring: false, text: "oath kept, day " + String(oath.n) }]
  },
  lines(day, ctx) {
    if (day > ctx.today || ctx.data.oathRuns.length === 0) return []
    const oath = oathDayOf(ctx.data.oathRuns, day, ctx.today)
    if (oath === null) return ["Oath: not taken"]
    return [oath.state === "broke" ? "Oath broken, the count starts again" : "Oath kept, day " + String(oath.n)]
  },
}

// ---- The habits: sleep, water, face washes ----
const habitsLayer: CalendarLayer = {
  id: "habits",
  label: "Habits",
  onAtFirst: true,
  badges(day, ctx) {
    const habits = habitsOfDay(day, ctx.today, ctx.data.oath.get(day), ctx.data.settings)
    if (habits === null) return []
    const out: CalendarBadge[] = []
    if (habits.sleep !== null) out.push({ key: "sleep", icon: "sleep", glyph: "S", tone: habits.sleep, ring: false, text: "sleep " + LEVEL_WORD[habits.sleep] })
    if (habits.water !== null) out.push({ key: "water", icon: "water", glyph: "W", tone: habits.water, ring: false, text: "water " + LEVEL_WORD[habits.water] })
    if (habits.face !== null) out.push({ key: "face", icon: "face", glyph: "F", tone: habits.face, ring: habits.bathed, text: "face washes " + LEVEL_WORD[habits.face] + (habits.bathed ? ", bathed" : "") })
    return out
  },
  lines(day, ctx) {
    const oath = ctx.data.oath.get(day)
    const habits = habitsOfDay(day, ctx.today, oath, ctx.data.settings)
    if (oath === undefined || habits === null) return []
    const out: string[] = []
    out.push(habits.sleep === null || oath.sleepHalfHours === null ? "Sleep: not entered" : "Sleep " + sleepText(oath.sleepHalfHours) + ", " + LEVEL_WORD[habits.sleep])
    // the amount, also for no water at all (waterLabel of the panel says the size of the bottles then, which is not what a day with nothing drunk should read)
    out.push("Water " + String(waterMl(oath.water)) + " ml" + (habits.water === null ? "" : ", " + LEVEL_WORD[habits.water]))
    out.push("Face washes " + String(oath.face) + (habits.face === null ? "" : ", " + LEVEL_WORD[habits.face]) + (habits.bathed ? ", bathed" : ""))
    return out
  },
}

// ---- The floor of the day ----
const FLOOR_STATUS_WORD: Record<string, string> = { hit: "hit", skip: "skip used", miss: "broken, the attempt ended", not_judged: "not judged", open: "not judged yet" }

const floorLayer: CalendarLayer = {
  id: "floor",
  label: "Floors",
  onAtFirst: false,
  badges(day, ctx) {
    const floor = floorOfDay(ctx.floors, day, ctx.today)
    if (floor === null) return []
    const tone = floor.status === "not_judged" ? "rest" : floor.status
    const icon: CalendarIcon = floor.status === "skip" || floor.status === "miss" ? floor.status : "floor"
    return [{ key: "floor", icon, glyph: String(floor.floor), tone, ring: false, text: "floor " + String(floor.floor) + ", " + (FLOOR_STATUS_WORD[floor.status] ?? floor.status) }]
  },
  lines(day, ctx) {
    const floor = floorOfDay(ctx.floors, day, ctx.today)
    if (floor === null) return []
    // the day of the attempt: the day a miss broke it still counts in the old attempt, the day after it is day 1 again
    const n = floorAttemptDay(ctx.floors, day, ctx.today)
    return ["Floor " + String(floor.floor) + (n === null ? "" : ", day " + String(n)) + ", " + (FLOOR_STATUS_WORD[floor.status] ?? floor.status) + (floor.status === "miss" ? ": back to day 1" : "")]
  },
}

// THE LIST. The order is the order of the chips, of the badges on a tile and of the lines of the card. A new layer is one more object in this list.
export const CALENDAR_LAYERS: readonly CalendarLayer[] = [oathLayer, habitsLayer, floorLayer]

// ---- The layers of the Year ----
// The squares of the Year show ONE thing at a time: the colour of the day, or one layer as a colour of the same four (kept, hit, all good is good; skip used, some good is okay; broken, missed, none good is not enough; nothing to say is empty).
export type YearLayerId = "study" | "oath" | "habits" | "floor"
export const YEAR_LAYERS: readonly { id: YearLayerId; label: string }[] = [
  { id: "study", label: "Day colour" },
  { id: "oath", label: "Oath" },
  { id: "habits", label: "Habits" },
  { id: "floor", label: "Floors" },
]
// the line under the title (the colour of the day has the line about the period there)
export const YEAR_SENTENCE: Readonly<Record<YearLayerId, string>> = {
  study: "",
  oath: "Squares show the Oath: kept or broken. Empty: not taken.",
  habits: "Squares show habits: all good, some good, none good. Empty: nothing entered.",
  floor: "Squares show Floors: hit, skip used, missed (the attempt ends). Empty: no verdict.",
}
// what a screen reader hears for a square
export const YEAR_WORDS: Readonly<Record<Exclude<YearLayerId, "study">, Record<OverviewCondition, string>>> = {
  oath: { good: "oath kept", okay: "oath kept", notEnough: "oath broken", unknown: "no oath" },
  habits: { good: "all habits good", okay: "some habits good", notEnough: "no habit good", unknown: "no habits entered" },
  floor: { good: "floor hit", okay: "skip used", notEnough: "floor missed", unknown: "no floor verdict" },
}

// The colour of one square of the Year: null for a day to come. "study" is the colour of the day (given by the caller).
export function yearConditionOf(layer: YearLayerId, day: string, ctx: CalendarContext, study: OverviewCondition | null): OverviewCondition | null {
  if (day > ctx.today) return null
  if (layer === "study") return study
  if (layer === "oath") {
    const oath = oathDayOf(ctx.data.oathRuns, day, ctx.today)
    return oath === null ? "unknown" : oath.state === "kept" ? "good" : "notEnough"
  }
  if (layer === "habits") {
    const habits = habitsOfDay(day, ctx.today, ctx.data.oath.get(day), ctx.data.settings)
    const levels = habits === null ? [] : [habits.sleep, habits.water, habits.face].filter((level) => level !== null)
    if (levels.length === 0) return "unknown"
    const good = levels.filter((level) => level === "good").length
    return good === levels.length ? "good" : good > 0 ? "okay" : "notEnough"
  }
  const status = floorOfDay(ctx.floors, day, ctx.today)?.status
  return status === "hit" ? "good" : status === "skip" ? "okay" : status === "miss" ? "notEnough" : "unknown"
}

// ---- The look of the colour of a day (a pattern as well, so that colour is never the only sign) ----
export type CalendarPattern = "solid" | "dashes" | "dots" | "none"
export const CALENDAR_CONDITION_LOOK: Readonly<Record<OverviewCondition, { pattern: CalendarPattern; word: string }>> = {
  good: { pattern: "solid", word: "Good" },
  okay: { pattern: "dashes", word: "Okay" },
  notEnough: { pattern: "dots", word: "Not enough" },
  unknown: { pattern: "none", word: "No study" },
}

// The name of a condition inside a css variable: lower case with a dash (notEnough is not-enough), because the project checker (scripts/check-tags.mjs) reads a variable name only up to its first capital letter. The data-condition attribute on a tile keeps the name of the condition as it is.
export function conditionVarName(condition: OverviewCondition): string {
  return condition.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase())
}

// The line of the study time on the day card: "Study 1 h 35 min in 2 sessions · Good", or "No study". A day in the future says nothing.
export function studyLine(day: string, ctx: CalendarContext, condition: OverviewCondition | null): string {
  if (day > ctx.today || condition === null) return ""
  const study = ctx.data.study.get(day)
  if (study === undefined || study.minutes <= 0) return "No study"
  return "Study " + minutesText(study.minutes) + " in " + String(study.sessions) + (study.sessions === 1 ? " session" : " sessions") + " · " + CALENDAR_CONDITION_LOOK[condition].word
}
// AB:CALENDAR.LAYERS:END
