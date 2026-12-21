import { floorOfDay, habitsOfDay, minutesText, type CalendarData, type FloorIndex } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"
import { sleepText, waterMl, type HabitLevel } from "@/lib/oathMaths"

// AB:CALENDAR.LAYERS:START
// THE PLACE WHERE THE CALENDAR IS EXTENDED (DECISIONS_CALENDAR.md section 8). A layer is one kind of thing a day can show: the habits, the floor, and whatever the owner adds later. The screen draws the chips (on and off), the badges of every tile and the lines of the day card from CALENDAR_LAYERS and from nothing else, so a new layer is ONE new object in that list. The layer holds words and shapes; every number it needs comes from the facts (CalendarData) or from a settings record, never from here.
// How to add a layer, in full: (1) supabase/calendar.sql: one more key under layers. (2) calendarApi.ts: one more reader and one more field of CalendarData (calendarRules.ts). (3) here: one more object below. The test of this file walks the list and finds a layer that is broken (a repeated id, an empty label, a function that throws on a day with no facts).

// What a layer is given about the day it draws.
export type CalendarContext = { data: CalendarData; floors: FloorIndex; today: string }

// The icons the screen can draw. A badge with an icon the screen does not know is drawn as its glyph, so a new layer needs no new picture.
export type CalendarIcon = "sleep" | "water" | "face" | "floor"
// tone: the look of the badge, put in data-tone. The css knows low, mediocre, good (habits) and hit, skip, miss, open, rest (floors); any other word is drawn plain.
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
  onAtFirst: true,
  badges(day, ctx) {
    const floor = floorOfDay(ctx.floors, day, ctx.today)
    if (floor === null) return []
    const tone = floor.status === "not_judged" ? "rest" : floor.status
    return [{ key: "floor", icon: "floor", glyph: String(floor.floor), tone, ring: false, text: "floor " + String(floor.floor) + ", " + (FLOOR_STATUS_WORD[floor.status] ?? floor.status) }]
  },
  lines(day, ctx) {
    const floor = floorOfDay(ctx.floors, day, ctx.today)
    return floor === null ? [] : ["Floor " + String(floor.floor) + ", " + (FLOOR_STATUS_WORD[floor.status] ?? floor.status)]
  },
}

// THE LIST. The order is the order of the chips, of the badges on a tile and of the lines of the card. A new layer is one more object in this list.
export const CALENDAR_LAYERS: readonly CalendarLayer[] = [habitsLayer, floorLayer]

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
