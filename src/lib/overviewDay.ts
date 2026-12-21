import { dayLearnOf, DAY_LEARN_NO_SUBJECT, type DayBarLearn } from "@/lib/dayLearn"
import type { LearnIndex } from "@/lib/learnRules"
import { CONDITION_MINUTES, presetOfCondition, type ConditionCutoffs, type OverviewCondition } from "@/lib/overviewCondition"
import type { DayScore, DaySession } from "@/lib/timerApi"
import { parseServerTimeMs, qualityOf, type Quality } from "@/lib/timerMaths"

// AB:OVERVIEW.DAY:START
// The plain values and functions behind "the whole day" view of the Overview (the full black screen with the Laser Flow beam, opened from "Today in Pro Timer"): they turn the saved sessions of one day into everything the screen draws, laid out as in day-view.html. No screen, no database and no sound here. It also says which days of this week the screen lets the person open (weekDaysUpTo, Monday to today). The sessions come from timerDaySessions and the numbers of the sentence from timerDayScore (both in timerApi.ts). See CONNECTIONS.md C62.

// The time axis runs from FROM to 24 o'clock in steps of 3 hours. It starts at 06 and only starts earlier (at 03 or 00) when a session or the wake time lies before 06, so nothing is ever drawn off the axis.
export const DAY_AXIS_START_HOUR = 6
export const DAY_AXIS_END_HOUR = 24
export const DAY_AXIS_STEP_HOURS = 3
// The zoomed axis (the screen draws it by default, "Full day" brings the axis above back): it runs from one hour before the first moment of the day to one hour after the last one, widened to whole steps of 3 hours, never shorter than 6 hours and never wider than the full axis.
export const DAY_AXIS_ZOOM_MARGIN_MINUTES = 60
export const DAY_AXIS_ZOOM_MIN_HOURS = 6
// The break between two sessions (Day screen idea 6) is drawn when it is at least this many whole minutes (rounded); a smaller one, and sessions that touch or overlap, have none.
export const DAY_GAP_MIN_MINUTES = 1
// THE FOUR LOOKS OF DECISIONS_LEARN.md 19ad (the owner chose all four on 7 Dec).
// A pause of the timer is drawn as a thin dark cut inside its pill only when it lasted at least this many minutes (a shorter one is in the words of the card only).
export const DAY_CUT_MIN_MINUTES = 2
// A pill drawn narrower than this many pixels shows no cuts (they would be a smear), and a pill is "narrow" (a sliver: its minimum width of 14 px makes it wider than its time) when its own width is below DAY_PILL_MIN_PX, the min-width of dayview.css. OverviewDayView.tsx measures both on the screen, the model cannot know pixels.
export const DAY_CUT_MIN_PILL_PX = 24
export const DAY_PILL_MIN_PX = 14
// The longest stretch of the sentence is bracketed over the pill that has it. Each pill is measured with the rule of the database (sessionStretchSeconds: a pause breaks a stretch, the cap of DAY_STRETCH_CAP_SECONDS is counted in time order, never more than the active seconds), NOT with its total active minutes. A pill counts when the minutes of its own longest stretch are within this many of the number of the score (the tolerance is for the rounding on the two sides, and for a score and a list of sessions that were read a moment apart); when more than DAY_LONGEST_MAX_PILLS pills tie for it, or a pill with a longer stretch exists, nothing is bracketed.
export const DAY_LONGEST_TOLERANCE_MINUTES = 1
export const DAY_LONGEST_MAX_PILLS = 2
// The cap of the database on the counted time of one session (3 hours), the 10800 of timer_session_score in supabase/day_score.sql. A test reads that file and fails when the number there is not this one.
export const DAY_STRETCH_CAP_SECONDS = 10800
// The hover card is kept this many pixels inside the screen.
export const DAY_CARD_MARGIN_PX = 8
// The words of the note under the sentence (Day screen ideas 3 and 7). The note is ONE line, never more: the lines below are tried in DAY_NOTE_ORDER and the first one that has something to say is the note. To change which kind comes first, change the order here and nothing else.
export type DayNoteKind = "distance" | "time" | "rhythm" | "mix"
export const DAY_NOTE_ORDER: readonly DayNoteKind[] = ["distance", "time", "rhythm", "mix"]
// Time of day: every session started before this hour (06:00, the start of the full axis) or after this hour (21:00).
export const DAY_NOTE_EARLY_BEFORE_HOUR = DAY_AXIS_START_HOUR
export const DAY_NOTE_LATE_AFTER_HOUR = 21
// Rhythm: the longest break between two sessions is told when it is at least this many minutes; a day of at least this many sessions where no break is longer than the second number says so.
export const DAY_NOTE_GAP_FROM_MINUTES = 30
export const DAY_NOTE_TIGHT_MAX_MINUTES = 10
export const DAY_NOTE_TIGHT_MIN_SESSIONS = 3
// Tag mix: at most this many places are named; with more tags the biggest ones are named and the others are "the rest".
export const DAY_NOTE_MIX_MAX_PARTS = 3

// The four colours of the quality of a session, as in day-view.html. They are written here once: the bars and the legend both take them from here. These are the colours of day-view.html and the default; the screen gives the colours of the condition instead (qualityColors of buildDayView and dayLegendFor). The names are the ones of qualityOf (timerMaths.ts), and the legend is in the order meh, solid, deep, flow.
export const DAY_QUALITY_COLORS: Record<Quality, string> = {
  meh: "#a0705c",
  solid: "#e8b062",
  deep: "#ff6a3c",
  flow: "#fff3de",
}
export type DayLegendItem = { quality: Quality; label: string; color: string }
// The legend in the order meh, solid, deep, flow, in the given colours (the screen gives the colours of the condition, overviewCondition.ts). DAY_LEGEND is the legend in the colours of day-view.html.
export function dayLegendFor(colors: Record<Quality, string>): DayLegendItem[] {
  return [
    { quality: "meh", label: "Meh", color: colors.meh },
    { quality: "solid", label: "Solid", color: colors.solid },
    { quality: "deep", label: "Deep", color: colors.deep },
    { quality: "flow", label: "Flow", color: colors.flow },
  ]
}
export const DAY_LEGEND: DayLegendItem[] = dayLegendFor(DAY_QUALITY_COLORS)

// The word for a session that has no tag (DECISIONS_TAGS.md section 4: "No tag"; a session saved without a tag is Freestyle or from before tags, and the two cannot be told apart).
export const NO_TAG_LABEL = "No tag"

export type DayTick = { hour: number; label: string; leftPercent: number }
export type DayAxis = { fromHour: number; toHour: number; ticks: DayTick[] }
// Which axis buildDayView draws: the full day (06 to 24, earlier when the day starts earlier) or the axis zoomed to the day's own window.
export type DayAxisMode = "full" | "zoom"
// The hover card of a pill in three voices (DECISIONS_LEARN.md 19ad): kicker (small caps: "PY-2 \u00b7 Python"), title (italic serif: the item, "" when there is none) and lines (dim, each on its own line, so no line ever starts with a dot).
export type DayCard = { kicker: string; title: string; lines: string[] }
// A pause of the timer as a cut inside its pill: where it starts and how long it is, in percent of the PILL (not of the axis). minutes is the length in whole minutes.
export type DayCut = { leftPercent: number; widthPercent: number; minutes: number }
// A pause that runs to the very end of its session (the stop alert, or ended while paused) as a dim tail of the pill, not as a cut: nothing follows it, so a cut with a stub after it would read like more work after the stop (DECISIONS_LEARN.md 19ad, the owner's call of 7 Dec). Same words as DayCut: where it starts and how long it is, in percent of the PILL; minutes is the length in whole minutes.
export type DayTail = { leftPercent: number; widthPercent: number; minutes: number }
// The pill that has the longest stretch of the day: its place in bars, where it sits on the axis, and the number of the sentence.
export type DayLongest = { id: string; place: number; minutes: number; leftPercent: number; widthPercent: number }
export type DayBar = {
  id: string
  quality: Quality
  color: string
  leftPercent: number
  widthPercent: number
  centerPercent: number
  minutes: number
  tagLabel: string
  label: string
  // The clock times of the session on the clock of its own zone ("04:35", "04:57"; a session that runs over midnight ends on the next day's clock, so "00:10"), and the line the screen shows when the pill is tapped: "04:35 to 04:57 \u00b7 Study \u00b7 solid" (Day screen idea 5).
  startText: string
  endText: string
  detail: string
  // The learn label of the session as the screen draws it (dayLearn.ts, DECISIONS_LEARN.md 19ac): its subject colour, its Coursera share, its mark and its words. null for a plain timer session, which is drawn as before. color above stays the colour of the QUALITY either way: a plain pill is filled with it, and a learn pill has it as the thin line under the pill.
  learn: DayBarLearn | null
  // The hover card of the pill (DayCard) and the pauses of the session as cuts inside the pill ([] for no pause of DAY_CUT_MIN_MINUTES or more that has work after it). A pause of DAY_CUT_MIN_MINUTES or more that runs to the end of the session is not a cut but the tail (null for none). pausedMinutes is the length of ALL the pauses in whole minutes (0 for none), the number of the pill's name ("Paused 10 min", pillName). DECISIONS_LEARN.md 19ad.
  card: DayCard
  cuts: DayCut[]
  tail: DayTail | null
  pausedMinutes: number
}
// The break between a session and the one after it, as a connector between the two pills: where it runs on the axis, how long it is in whole minutes, and its words (\"5 min\", \"1 h\", \"1 h 20 min\"). id is the id of the session before the break, afterIndex the place (in the order of the pills) of the session after it, which the screen uses to bring the break in after that pill has grown.
export type DayGap = { id: string; afterIndex: number; leftPercent: number; widthPercent: number; centerPercent: number; minutes: number; label: string }
// A pause in the middle of a session, as the small half black, half white mark under its pill (the owner, 13 Dec: "I was not sitting there the whole time"). It is one for each cut of a pill (a pause of DAY_CUT_MIN_MINUTES or more with work after it; a pause that runs to the end of the session is the tail and has no mark). leftPercent is where the middle of the pause is on the axis that is drawn, place the place of its pill in bars (the screen brings the mark in after that pill), minutes the length of the pause in whole minutes.
export type DayPauseMark = { id: string; place: number; leftPercent: number; minutes: number }
export type DayTagSegment = { label: string; seconds: number; minutes: number }
export type DayWoke = { label: string; leftPercent: number }
export type DayView = {
  title: string
  sentence: string
  axis: DayAxis
  // True when the zoomed axis is shorter than the full one, so a switch between the two shows something; false for a day without a session and for a day that already fills the full axis.
  zoomable: boolean
  woke: DayWoke | null
  bars: DayBar[]
  gaps: DayGap[]
  // The half black, half white marks of the pauses in the middle of the sessions (DayPauseMark), in the order of the pills; [] when no session had such a pause.
  pauses: DayPauseMark[]
  // The pill or the two pills that have the longest stretch of the sentence, for the bracket over them (19ad); [] when none can be told.
  longest: DayLongest[]
  tagBar: DayTagSegment[]
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]

function twoDigits(n: number): string {
  return String(n).padStart(2, "0")
}

// The name of the weekday of a day text (YYYY-MM-DD): "2026-10-21" -> "Wednesday". The day text is the local day of the database (the column day), so the weekday is read from the date itself and no time zone is involved.
export function dayTitle(day: string): string {
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (hit === null) throw new Error("BAD_LOCAL_DAY: " + day)
  const ms = Date.UTC(Number(hit[1]), Number(hit[2]) - 1, Number(hit[3]))
  const probe = new Date(ms)
  if (probe.getUTCMonth() !== Number(hit[2]) - 1) throw new Error("BAD_LOCAL_DAY: " + day)
  return WEEKDAYS[probe.getUTCDay()]
}

// The week the whole day screen lets the person look at (Week view): this week only, from Monday to today. Monday is the first day of the week. Nothing before that Monday (no earlier week, no month) and nothing after today (the days that have not happened yet). On a Monday the week is Monday alone. Plain text in, plain values out: the days are day texts (YYYY-MM-DD, the local day of the database), so no time zone is involved here.
export type WeekDay = { day: string; name: string; short: string; isToday: boolean }

// A day text moved by a number of days (negative goes back): "2026-10-21", -2 -> "2026-10-19". It goes over month and year ends. Text that is not a day throws an Error that starts with BAD_LOCAL_DAY (the same check as dayTitle).
export function shiftDay(day: string, days: number): string {
  dayTitle(day)
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (hit === null) throw new Error("BAD_LOCAL_DAY: " + day)
  const moved = new Date(Date.UTC(Number(hit[1]), Number(hit[2]) - 1, Number(hit[3]) + days))
  return moved.toISOString().slice(0, 10)
}

// The days of this week up to today, in the order Monday first, today last. today is the local day (YYYY-MM-DD). short is the first three letters of the name (Mon, Tue ...). isToday is true for the last one only.
export function weekDaysUpTo(today: string): WeekDay[] {
  const sinceMonday = (WEEKDAYS.indexOf(dayTitle(today)) + 6) % 7
  const days: WeekDay[] = []
  for (let back = sinceMonday; back >= 0; back -= 1) {
    const day = shiftDay(today, -back)
    const name = dayTitle(day)
    days.push({ day, name, short: name.slice(0, 3), isToday: back === 0 })
  }
  return days
}

const clockFormats = new Map<string, Intl.DateTimeFormat>()

// Minutes since midnight (with the seconds as a fraction) of the moment ms on the clock of the time zone. A zone the browser does not know throws an Error that starts with BAD_TIME_ZONE.
export function clockMinutes(ms: number, timeZone: string): number {
  let format = clockFormats.get(timeZone)
  if (format === undefined) {
    try {
      format = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    } catch {
      throw new Error("BAD_TIME_ZONE: " + timeZone)
    }
    clockFormats.set(timeZone, format)
  }
  const parts = format.formatToParts(new Date(ms))
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? Number.NaN)
  const total = pick("hour") * 60 + pick("minute") + pick("second") / 60
  if (!Number.isFinite(total)) throw new Error("BAD_CLOCK: " + ms)
  return total
}

// Minutes since midnight as the clock text "07:10" (whole minutes, rounded down).
export function clockText(minutes: number): string {
  const whole = Math.floor(minutes)
  return twoDigits(Math.floor(whole / 60)) + ":" + twoDigits(whole % 60)
}

// The axis for the earliest moment of the day (in minutes since midnight, null when there is none). It starts at 06 or, when the day starts earlier, at the 3 hour mark just before it.
export function dayAxis(earliestMinutes: number | null): DayAxis {
  let fromHour = DAY_AXIS_START_HOUR
  if (earliestMinutes !== null && earliestMinutes < DAY_AXIS_START_HOUR * 60) {
    fromHour = Math.max(0, Math.floor(earliestMinutes / 60 / DAY_AXIS_STEP_HOURS) * DAY_AXIS_STEP_HOURS)
  }
  return axisBetween(fromHour, DAY_AXIS_END_HOUR)
}

// An axis from one whole hour to another, with a mark at every step (the hours are multiples of DAY_AXIS_STEP_HOURS).
function axisBetween(fromHour: number, toHour: number): DayAxis {
  const ticks: DayTick[] = []
  for (let hour = fromHour; hour <= toHour; hour += DAY_AXIS_STEP_HOURS) {
    ticks.push({ hour, label: twoDigits(hour), leftPercent: ((hour - fromHour) / (toHour - fromHour)) * 100 })
  }
  return { fromHour, toHour, ticks }
}

// The axis zoomed to the window of the day: from one hour before the earliest moment (a session start or the wake time) to one hour after the latest one (a session end or the wake time), moved out to whole steps of 3 hours. It is never shorter than DAY_AXIS_ZOOM_MIN_HOURS (a short day gets room on the side where the day has less room) and never wider than the full axis of dayAxis, so it never reaches before the start of the full axis or past 24. Without a moment (a day without a session) it is the full axis. Both moments are minutes since midnight; a moment past 24:00 (a session over midnight) is held at 24.
export function zoomedDayAxis(earliestMinutes: number | null, latestMinutes: number | null): DayAxis {
  const full = dayAxis(earliestMinutes)
  if (earliestMinutes === null || latestMinutes === null) return full
  const step = DAY_AXIS_STEP_HOURS
  const early = earliestMinutes / 60
  const late = Math.min(latestMinutes / 60, full.toHour)
  const margin = DAY_AXIS_ZOOM_MARGIN_MINUTES / 60
  let fromHour = Math.max(full.fromHour, Math.floor((early - margin) / step) * step)
  let toHour = Math.min(full.toHour, Math.ceil((late + margin) / step) * step)
  while (toHour - fromHour < DAY_AXIS_ZOOM_MIN_HOURS) {
    const roomBefore = early - fromHour
    const roomAfter = toHour - late
    if (toHour < full.toHour && (fromHour <= full.fromHour || roomAfter <= roomBefore)) toHour += step
    else fromHour -= step
  }
  return axisBetween(fromHour, toHour)
}

// A moment (minutes since midnight) as a place on the axis, from 0 to 100 percent. A moment off the axis is held at the nearer end. Rounded to 3 decimals so the same day always gives the same text.
export function axisPercent(minutes: number, axis: DayAxis): number {
  const raw = (minutes / 60 - axis.fromHour) / (axis.toHour - axis.fromHour)
  return Math.round(Math.min(1, Math.max(0, raw)) * 100000) / 1000
}

// The line under the name of the day, in the words of day-view.html: "Four sessions. The longest stretch ran 52, and none lasted under ten." All three numbers come from the day score (the same ones the Overview panel shows, C60): the number of sessions, how many were under ten minutes, and the longest stretch (after the pauses and the cap, as the database counts it). A day without a session has one short line instead.
export function daySentence(score: Pick<DayScore, "sessions" | "shortSessions" | "longestStretchMinutes">): string {
  const n = score.sessions
  if (n <= 0) return "No session this day."
  const words = NUMBER_WORDS[n] ?? String(n)
  const longest = Math.max(1, Math.round(score.longestStretchMinutes))
  const short = score.shortSessions > 0 ? score.shortSessions + " lasted" : "none lasted"
  return words + " session" + (n === 1 ? "" : "s") + ". The longest stretch ran " + longest + ", and " + short + " under ten."
}

// The extra line under the sentence (Day screen idea 3): how far the day is from the NEXT level, as a fact and never a verdict. The levels are the conditions of C64: notEnough (Rose) is next to okay (Corona) at CONDITION_MINUTES.okayFrom, okay is next to good (Lagoon) at CONDITION_MINUTES.goodFrom; unknown has no next level and good is the top one, so both give no line (null), and so does a day whose minutes are not past zero or are already at the next level (the condition given and the minutes then disagree, and nothing is guessed). condition is the condition the day is DRAWN in (the screen's colours), creditedMinutes the day number of the day score (so it can differ from the total of the tag bar, which is why the words say \"about\"). The minutes are rounded to the nearest 5; under 5 it says \"Under 5\". isToday picks the wording: \"About 70 minutes to Corona.\" for today, which can still change, and \"About 70 minutes short of Corona.\" for a day that is over. The name of the level is the name of its look (Corona, Lagoon). It never replaces the sentence.
export const DAY_NOTE_ROUND_MINUTES = 5
export function dayNote(input: { condition: OverviewCondition; creditedMinutes: number | null; isToday: boolean; cutoffs?: ConditionCutoffs }): string | null {
  const { condition, creditedMinutes, isToday } = input
  // The cut-offs of the floor of that day (conditionCutoffsForDay, C64); without them the fallback minutes.
  const cutoffs = input.cutoffs ?? CONDITION_MINUTES
  if (creditedMinutes === null || !Number.isFinite(creditedMinutes) || creditedMinutes <= 0) return null
  let target: number
  let next: OverviewCondition
  if (condition === "notEnough") {
    target = cutoffs.okayFrom
    next = "okay"
  } else if (condition === "okay") {
    target = cutoffs.goodFrom
    next = "good"
  } else {
    return null
  }
  const left = target - creditedMinutes
  if (left <= 0) return null
  const name = presetOfCondition(next)
  const level = name.charAt(0).toUpperCase() + name.slice(1)
  const amount = left < DAY_NOTE_ROUND_MINUTES ? "Under " + DAY_NOTE_ROUND_MINUTES : "About " + Math.round(left / DAY_NOTE_ROUND_MINUTES) * DAY_NOTE_ROUND_MINUTES
  return amount + " minutes " + (isToday ? "to " : "short of ") + level + "."
}

// MORE LINES FOR THE NOTE (Day screen idea 7). Each of the three functions below gives ONE short sentence or null, and is a fact, never a verdict (no better, no should, no exclamation mark). dayObservation at the end of this block picks the note.

// A number as the word of its place in a row: 1 "first" ... 10 "tenth", then "11th", "12th", "21st".
const ORDINAL_WORDS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"]
export function ordinalText(n: number): string {
  const word = ORDINAL_WORDS[n - 1]
  if (word !== undefined) return word
  const lastTwo = n % 100
  const last = n % 10
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? "th" : last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"
  return n + suffix
}

// The subject of a sentence about every session of the day: "It" for one, "Both" for two, "All four" from three on (the sentence above it has already said how many there are).
function allSessions(count: number): string {
  if (count === 1) return "It"
  if (count === 2) return "Both"
  const word = NUMBER_WORDS[count]
  return "All " + (word === undefined ? String(count) : word.toLowerCase())
}

// Time of day: when EVERY session of the day started before DAY_NOTE_EARLY_BEFORE_HOUR or after DAY_NOTE_LATE_AFTER_HOUR, as "Both started before 06:00." or "All four started after 21:00.". startMinutes are the starts in minutes since midnight on the clock of each session's own zone (so the line is about the person's own clock), in any order. A day with no session, and any other mix of times, gives null. The hours are the clock of the day as it is drawn on the axis (24 hours, "06:00"), not "6 AM".
export function dayTimeNote(startMinutes: readonly number[]): string | null {
  const count = startMinutes.length
  if (count === 0) return null
  if (startMinutes.every((m) => m < DAY_NOTE_EARLY_BEFORE_HOUR * 60)) return allSessions(count) + " started before " + twoDigits(DAY_NOTE_EARLY_BEFORE_HOUR) + ":00."
  if (startMinutes.every((m) => m > DAY_NOTE_LATE_AFTER_HOUR * 60)) return allSessions(count) + " started after " + twoDigits(DAY_NOTE_LATE_AFTER_HOUR) + ":00."
  return null
}

// Rhythm: gapMinutes are the breaks between neighbouring sessions in whole minutes, in the order of the sessions (one fewer than the sessions; the real time from the end of one to the start of the next, the same minutes as DayGap). When the longest break is at least DAY_NOTE_GAP_FROM_MINUTES it says where it was, in the words of the connector on the screen: "A 40 min gap between the second and third." (the first one when two are equally long). Otherwise, for a day of at least DAY_NOTE_TIGHT_MIN_SESSIONS sessions where no break is longer than DAY_NOTE_TIGHT_MAX_MINUTES: "No break longer than 10 minutes.". Anything between gives null.
export function dayRhythmNote(gapMinutes: readonly number[]): string | null {
  if (gapMinutes.length === 0) return null
  let longest = 0
  for (let i = 1; i < gapMinutes.length; i += 1) if (gapMinutes[i] > gapMinutes[longest]) longest = i
  const minutes = gapMinutes[longest]
  if (minutes >= DAY_NOTE_GAP_FROM_MINUTES) return "A " + gapText(minutes) + " gap between the " + ordinalText(longest + 1) + " and " + ordinalText(longest + 2) + "."
  if (gapMinutes.length + 1 >= DAY_NOTE_TIGHT_MIN_SESSIONS && minutes <= DAY_NOTE_TIGHT_MAX_MINUTES) return "No break longer than " + DAY_NOTE_TIGHT_MAX_MINUTES + " minutes."
  return null
}

// Whole percents of some seconds that add up to exactly 100 (the biggest remainders get the extra points; two equal remainders go to the earlier one).
function percentsOf(seconds: readonly number[]): number[] {
  const total = seconds.reduce((sum, value) => sum + value, 0)
  const exact = seconds.map((value) => (value / total) * 100)
  const whole = exact.map((value) => Math.floor(value))
  let left = 100 - whole.reduce((sum, value) => sum + value, 0)
  const order = exact.map((value, i) => ({ i, rest: value - whole[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    whole[i] += 1
    left -= 1
  }
  return whole
}

// Tag mix: tagBar is the tag bar of the day (biggest first, seconds of each tag; no tag is its own group), sessionCount the number of sessions. One tag on a day of two or more sessions: "All of it was Study.". Several tags: their shares of the active time in whole percents that add up to 100, biggest first, "Study 70%, NPTEL 30%."; with more than DAY_NOTE_MIX_MAX_PARTS tags the biggest ones are named and the others are "the rest", and a tag that rounds to 0% is left out. Null for one session, for a day with only untagged time (nothing to say about a mix of nothing), for no time at all, and when every tag but one rounds to 0% (the line would claim more than the numbers say).
export function dayMixNote(tagBar: readonly DayTagSegment[], sessionCount: number): string | null {
  const total = tagBar.reduce((sum, segment) => sum + segment.seconds, 0)
  if (sessionCount < 2 || total <= 0) return null
  if (tagBar.length === 1) return tagBar[0].label === NO_TAG_LABEL ? null : "All of it was " + tagBar[0].label + "."
  const named = tagBar.length <= DAY_NOTE_MIX_MAX_PARTS ? tagBar : tagBar.slice(0, DAY_NOTE_MIX_MAX_PARTS - 1)
  const parts = named.map((segment) => ({ label: segment.label, seconds: segment.seconds }))
  const rest = total - parts.reduce((sum, part) => sum + part.seconds, 0)
  if (rest > 0) parts.push({ label: "the rest", seconds: rest })
  const percents = percentsOf(parts.map((part) => part.seconds))
  const shown = parts.map((part, i) => ({ label: part.label, percent: percents[i] })).filter((part) => part.percent > 0)
  if (shown.length < 2) return null
  return shown.map((part) => part.label + " " + part.percent + "%").join(", ") + "."
}

// The note under the sentence: the FIRST line, in the order of DAY_NOTE_ORDER, that has something to say, or null. distance is dayNote (how far the day is from the next level), time is dayTimeNote, rhythm is dayRhythmNote and mix is dayMixNote; the three new ones read the sessions of the day (sessions, on the clock of each session's own zone or of deviceZone when it has none; the same rules as buildDayView) and nothing else. condition, creditedMinutes and isToday are the ones of dayNote. A day with no session has no time, rhythm or mix line. It never replaces the sentence.
export function dayObservation(input: {
  condition: OverviewCondition
  creditedMinutes: number | null
  isToday: boolean
  sessions: readonly DaySession[]
  deviceZone: string
  learnIndex?: LearnIndex
  cutoffs?: ConditionCutoffs
}): string | null {
  let placed: PlacedSession[] | null = null
  const placedNow = (): PlacedSession[] => (placed ??= placeSessions(input.sessions, input.deviceZone))
  for (const kind of DAY_NOTE_ORDER) {
    let line: string | null
    if (kind === "distance") line = dayNote(input)
    else if (kind === "time") line = dayTimeNote(placedNow().map((p) => p.startMinutes))
    else if (kind === "rhythm") line = dayRhythmNote(breaksOf(placedNow()))
    else line = dayMixNote(tagBarOf(placedNow(), learnsOf(placedNow(), input.learnIndex)), placedNow().length)
    if (line !== null) return line
  }
  return null
}

// The words of a break of whole minutes: under an hour \"5 min\", a whole number of hours \"2 h\", else \"1 h 20 min\".
export function gapText(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes))
  if (whole < 60) return whole + " min"
  const hours = Math.floor(whole / 60)
  const rest = whole % 60
  return rest === 0 ? hours + " h" : hours + " h " + rest + " min"
}

// A saved session put on the clock: its start and end as real moments (ms) and as minutes since midnight on the clock of its own zone (or of deviceZone when it has none; the end can be past 1440 for a session over midnight). The sessions are put in the order of their start. Used by buildDayView and by the note (dayObservation), so the pills and the note always read the same day the same way.
type PlacedSession = { session: DaySession; startMs: number; endMs: number; startMinutes: number; endMinutes: number }
function placeSessions(sessions: readonly DaySession[], deviceZone: string): PlacedSession[] {
  return sessions
    .map((session) => {
      const startMs = parseServerTimeMs(session.startedAt)
      const endMs = parseServerTimeMs(session.endedAt)
      const startMinutes = clockMinutes(startMs, session.tz ?? deviceZone)
      return { session, startMs, endMs, startMinutes, endMinutes: startMinutes + (endMs - startMs) / 60000 }
    })
    .sort((a, b) => a.startMs - b.startMs)
}

// The breaks between neighbouring sessions in whole minutes, in the order of the sessions: the real time from the end of the one to the start of the next (so two zones never confuse it). Sessions that touch or overlap give 0 or less.
function breaksOf(placed: readonly PlacedSession[]): number[] {
  const breaks: number[] = []
  for (let i = 1; i < placed.length; i += 1) breaks.push(Math.round((placed[i].startMs - placed[i - 1].endMs) / 60000))
  return breaks
}

// The seconds of each tag (no tag is one group of its own), the biggest first; two tags with the same seconds stay in the order of their first session.
// Learn time is one group per SUBJECT ("Python"; a session with a source and no item or gate is "Learning"), a plain timer tag is one group by its name. The groups are told apart by a key and never by their words, so a timer tag that is named like a subject stays a group of its own (DECISIONS_LEARN.md 19b, F18). The order is the biggest first, and two groups with the same seconds stay in the order of their first session.
function learnsOf(placed: readonly PlacedSession[], index?: LearnIndex): (DayBarLearn | null)[] {
  return placed.map(({ session }) => dayLearnOf(session.learn, session.activeSeconds, index))
}

function tagBarOf(placed: readonly PlacedSession[], learns: readonly (DayBarLearn | null)[]): DayTagSegment[] {
  const totals = new Map<string, { label: string; seconds: number }>()
  placed.forEach(({ session }, i) => {
    const learn = learns[i]
    const key = learn !== null ? "learn:" + (learn.subject ?? "") : session.tag === null ? "none" : "tag:" + session.tag
    const label = learn !== null ? (learn.subjectName ?? DAY_LEARN_NO_SUBJECT) : (session.tag ?? NO_TAG_LABEL)
    const entry = totals.get(key) ?? { label, seconds: 0 }
    entry.seconds += session.activeSeconds
    totals.set(key, entry)
  })
  return [...totals.values()]
    .sort((a, b) => b.seconds - a.seconds)
    .map(({ label, seconds }): DayTagSegment => ({ label, seconds, minutes: Math.round(seconds / 60) }))
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

// The pauses of one session, inside the session. A pause is cut to the start and the end of the session, a pause that cannot be read or has no length is left out, and a pause that overlaps the one before it starts where that one ended. cuts are the pauses of DAY_CUT_MIN_MINUTES or more (percent of the pill, which is as long as the whole session on the clock, so the cut sits where the timer stopped), EXCEPT the one that runs to the very end of the session (the same rule as the database, supabase/day_score.sql: it ends exactly at the end, nothing follows it): that one is the tail, when it is DAY_CUT_MIN_MINUTES or more, and never a cut. pausedMinutes and count are of ALL the pauses, the tail included, for the words of the card and of the pill's name.
function pausesOf(session: DaySession, startMs: number, endMs: number): { cuts: DayCut[]; tail: DayTail | null; pausedMinutes: number; count: number } {
  const span = endMs - startMs
  const read: { from: number; to: number }[] = []
  if (span > 0) {
    for (const pause of session.pauses) {
      try {
        const from = Math.max(startMs, parseServerTimeMs(pause.from))
        const to = Math.min(endMs, parseServerTimeMs(pause.to))
        if (to > from) read.push({ from, to })
      } catch {
        continue
      }
    }
  }
  read.sort((a, b) => a.from - b.from)
  const cuts: DayCut[] = []
  let tail: DayTail | null = null
  let edge = startMs
  let pausedMs = 0
  let count = 0
  for (const pause of read) {
    const from = Math.max(pause.from, edge)
    if (pause.to <= from) continue
    edge = pause.to
    pausedMs += pause.to - from
    count += 1
    const minutes = (pause.to - from) / 60000
    if (minutes >= DAY_CUT_MIN_MINUTES) {
      const place = { leftPercent: round3(((from - startMs) / span) * 100), widthPercent: round3(((pause.to - from) / span) * 100), minutes: Math.round(minutes) }
      if (pause.to >= endMs) tail = place
      else cuts.push(place)
    }
  }
  return { cuts, tail, pausedMinutes: Math.round(pausedMs / 60000), count }
}

// The name of a pill for a screen reader (aria-label): the minutes and the detail of the pill, and, when the session had pauses, how long they were in all ("50 minutes, 14:30 to 15:30 \u00b7 Study \u00b7 deep \u00b7 Paused 10 min"), the words of the hover card's line, which a screen reader never gets (the card is aria-hidden). No pause, no extra words.
export function pillName(bar: Pick<DayBar, "minutes" | "detail" | "pausedMinutes">): string {
  return bar.minutes + " minutes, " + bar.detail + (bar.pausedMinutes >= 1 ? " \u00b7 Paused " + bar.pausedMinutes + " min" : "")
}

// Inside a line of the card a dot is written after a NO-BREAK space, so a line that has to wrap can never start with a dot (the bug of the mix pill, DECISIONS_LEARN.md 19ad): it breaks after the dot or before the next word, never before the dot. The space looks the same.
const CARD_DOT = "\u00a0\u00b7 "
function inCard(text: string): string {
  return text.split(" \u00b7 ").join(CARD_DOT)
}

// The words of the hover card of one pill. A plain timer pill: the tag, the times and the minutes, the quality. A learn pill: the code and the subject (and "Gate"), the title of the item, the times and the minutes, the source and the quality ("Review \u00b7 own practice \u00b7 deep"). A session with pauses has one more line, a review or a redo has the line that says it is kept out of the first-pass minutes. A session with a source and no item has the title "No item".
function cardOf(input: { learn: DayBarLearn | null; tagLabel: string; startText: string; endText: string; minutes: number; quality: Quality; pausedMinutes: number; pauseCount: number }): DayCard {
  const { learn } = input
  const lines = [input.startText + " to " + input.endText + CARD_DOT + input.minutes + " min"]
  lines.push(learn === null ? input.quality : (learn.againWord !== null ? learn.againWord + CARD_DOT : "") + inCard(learn.via) + CARD_DOT + input.quality)
  if (input.pausedMinutes >= 1) lines.push("Paused " + input.pausedMinutes + " min" + (input.pauseCount > 1 ? CARD_DOT + input.pauseCount + " pauses" : ""))
  if (learn === null) return { kicker: input.tagLabel, title: "", lines }
  if (learn.againWord !== null) lines.push("Kept out of first-pass minutes")
  const kicker = [learn.code, learn.subjectName, learn.mark === "gate" ? "Gate" : null].filter((part): part is string => part !== null).join(CARD_DOT)
  return { kicker, title: learn.mark === "source" ? "No item" : learn.title, lines }
}

// The longest stretch of ONE session in seconds, counted the way the database counts it (timer_session_score in supabase/day_score.sql, DECISIONS_DAY_SCORE.md), so the pill that holds the longest stretch of the day can be told from the number of the sentence:
// - The pauses are put in the order of their start. The session is cut into stretches: from its start to where the first pause begins, from where each pause ends to where the next begins, and from where the last pause ends to the end of the session (that last one is empty when the pause ends at the end, as the stop alert does, so a pause at the very end cuts nothing off after it). A session without a pause is one stretch.
// - A stretch has the length of its two moments, never below 0 (pauses that overlap give 0). The cap of DAY_STRETCH_CAP_SECONDS is counted in time order: a stretch keeps what is left of the cap after the (whole) lengths of the stretches that started before it, never below 0.
// - The longest kept stretch is the answer, but never more than the active seconds of the session (and never more than the cap). The pauses are used as the database sent them (not cut to the session as the cuts of the pill are), a pause that cannot be read is left out.
// A session saved before Packet 09A has no pause log (the database counts its whole active time as one stretch) and is read here as a session with no pause; the two can only differ when its active seconds are more than its elapsed seconds, and the table (timer_sessions_fits_in_time) keeps active_seconds at most the elapsed seconds rounded up, so they differ by under a second.
export function sessionStretchSeconds(session: Pick<DaySession, "startedAt" | "endedAt" | "activeSeconds" | "pauses">): number {
  const startMs = parseServerTimeMs(session.startedAt)
  const endMs = parseServerTimeMs(session.endedAt)
  const pauses: { from: number; to: number }[] = []
  for (const pause of session.pauses) {
    try {
      pauses.push({ from: parseServerTimeMs(pause.from), to: parseServerTimeMs(pause.to) })
    } catch {
      continue
    }
  }
  pauses.sort((a, b) => a.from - b.from)
  const stretches: { fromMs: number; len: number }[] = []
  const add = (fromMs: number, toMs: number) => stretches.push({ fromMs, len: Math.max(0, (toMs - fromMs) / 1000) })
  add(startMs, pauses.length === 0 ? endMs : pauses[0].from)
  for (let i = 0; i + 1 < pauses.length; i += 1) add(pauses[i].to, pauses[i + 1].from)
  if (pauses.length > 0 && pauses[pauses.length - 1].to < endMs) add(pauses[pauses.length - 1].to, endMs)
  stretches.sort((a, b) => a.fromMs - b.fromMs)
  let before = 0
  let longest = 0
  for (const { len } of stretches) {
    const kept = Math.max(0, Math.min(len, DAY_STRETCH_CAP_SECONDS - before))
    if (kept > longest) longest = kept
    before += len
  }
  return Math.min(longest, Math.min(session.activeSeconds, DAY_STRETCH_CAP_SECONDS))
}

// The pill (or the two pills) that have the longest stretch of the sentence, or none (see DAY_LONGEST_TOLERANCE_MINUTES). stretchMinutes are the minutes of the longest stretch of each pill (sessionStretchSeconds, rounded to whole minutes), in the order of bars. A day with one pill has none: there is nothing to compare. The number is the one of the sentence (rounded the same way), so the bracket says what the sentence says.
function longestOf(bars: readonly DayBar[], stretchMinutes: readonly number[], longestStretchMinutes: number): DayLongest[] {
  if (bars.length < 2 || !Number.isFinite(longestStretchMinutes)) return []
  const target = Math.max(1, Math.round(longestStretchMinutes))
  const near = bars.map((bar, place) => ({ bar, place, stretch: stretchMinutes[place] })).filter(({ stretch }) => Math.abs(stretch - target) <= DAY_LONGEST_TOLERANCE_MINUTES)
  if (near.length === 0) return []
  const best = Math.max(...near.map(({ stretch }) => stretch))
  const longestPill = Math.max(...stretchMinutes)
  if (longestPill - best > DAY_LONGEST_TOLERANCE_MINUTES) return []
  const top = near.filter(({ stretch }) => stretch === best)
  if (top.length > DAY_LONGEST_MAX_PILLS) return []
  return top.map(({ bar, place }) => ({ id: bar.id, place, minutes: target, leftPercent: bar.leftPercent, widthPercent: bar.widthPercent }))
}

// How far a hover card of the width `width` whose left edge is at `left` (pixels of the screen) has to move sideways to stay `margin` pixels inside a screen `viewport` wide: positive to the right, negative to the left, 0 when it fits or when a size is not known (a screen that is not laid out).
export function cardNudge(left: number, width: number, viewport: number, margin: number = DAY_CARD_MARGIN_PX): number {
  if (!(width > 0) || !(viewport > 0)) return 0
  if (left < margin) return margin - left
  if (left + width > viewport - margin) return viewport - margin - (left + width)
  return 0
}

// Everything the day view draws, for one day. day is the local day (YYYY-MM-DD). sessions are the saved sessions of that day (any order; they are put in the order of their start). score is the day score of the same day. deviceZone is used for a session saved without a zone. wokeMinutes is the wake time in minutes since midnight, or null when it is not known: then no "Woke" mark is drawn (the app has no wake time yet, so nothing is guessed).
export function buildDayView(input: {
  day: string
  sessions: readonly DaySession[]
  score: Pick<DayScore, "sessions" | "shortSessions" | "longestStretchMinutes">
  deviceZone: string
  wokeMinutes?: number | null
  qualityColors?: Record<Quality, string>
  axisMode?: DayAxisMode
  learnIndex?: LearnIndex // the content that says which subject an item belongs to (the real one when not given); the tests give a small one
}): DayView {
  const woke = input.wokeMinutes ?? null
  const colors = input.qualityColors ?? DAY_QUALITY_COLORS
  const placed = placeSessions(input.sessions, input.deviceZone)

  // The axis: the full one by default (as in day-view.html), or the one zoomed to the window of the day (axisMode "zoom"). Both are worked out so the view can say whether a switch between them changes anything (zoomable).
  const moments = [...placed.flatMap((p) => [p.startMinutes, p.endMinutes]), ...(woke === null ? [] : [woke])]
  const earliest = moments.length === 0 ? null : Math.min(...moments)
  const latest = moments.length === 0 ? null : Math.max(...moments)
  const fullAxis = dayAxis(earliest)
  const zoomAxis = zoomedDayAxis(earliest, latest)
  const zoomable = zoomAxis.fromHour !== fullAxis.fromHour || zoomAxis.toHour !== fullAxis.toHour
  const axis = input.axisMode === "zoom" ? zoomAxis : fullAxis

  const learns = learnsOf(placed, input.learnIndex)
  const bars = placed.map(({ session, startMs, endMs, startMinutes, endMinutes }, i): DayBar => {
    const learn = learns[i]
    const quality = qualityOf(session.activeSeconds)
    const left = axisPercent(startMinutes, axis)
    const right = axisPercent(endMinutes, axis)
    const minutes = Math.round(session.activeSeconds / 60)
    const tagLabel = learn !== null ? learn.code : (session.tag ?? NO_TAG_LABEL)
    const startText = clockText(startMinutes)
    const endText = clockText(((endMinutes % 1440) + 1440) % 1440)
    const pauses = pausesOf(session, startMs, endMs)
    return {
      id: session.id,
      quality,
      color: colors[quality],
      leftPercent: left,
      widthPercent: Math.round((right - left) * 1000) / 1000,
      centerPercent: Math.round(((left + right) / 2) * 1000) / 1000,
      minutes,
      tagLabel,
      label: minutes + " \u00b7 " + tagLabel,
      startText,
      endText,
      detail: startText + " to " + endText + " \u00b7 " + (learn !== null ? learn.words : tagLabel) + " \u00b7 " + quality,
      learn,
      card: cardOf({ learn, tagLabel, startText, endText, minutes, quality, pausedMinutes: pauses.pausedMinutes, pauseCount: pauses.count }),
      cuts: pauses.cuts,
      tail: pauses.tail,
      pausedMinutes: pauses.pausedMinutes,
    }
  })

  // The breaks between one session and the next (Day screen idea 6): the time from the end of a session to the start of the next one, counted in real time (so two zones never confuse it), drawn from the end of the one pill to the start of the next on the axis that is drawn. A break shorter than DAY_GAP_MIN_MINUTES, sessions that touch or overlap, and a break that has no width on the axis (both ends held at the same edge) have none.
  const gaps: DayGap[] = []
  for (let i = 1; i < placed.length; i += 1) {
    const before = placed[i - 1]
    const after = placed[i]
    const minutes = Math.round((after.startMs - before.endMs) / 60000)
    const left = axisPercent(before.endMinutes, axis)
    const right = axisPercent(after.startMinutes, axis)
    if (minutes < DAY_GAP_MIN_MINUTES || right <= left) continue
    gaps.push({
      id: bars[i - 1].id,
      afterIndex: i,
      leftPercent: left,
      widthPercent: Math.round((right - left) * 1000) / 1000,
      centerPercent: Math.round(((left + right) / 2) * 1000) / 1000,
      minutes,
      label: gapText(minutes),
    })
  }

  // One mark for each cut of each pill, in the middle of the pause. A pill's cuts are in percent of the pill, so the place on the axis is the pill's start plus that share of its width.
  const pauses = bars.flatMap((bar, place) =>
    bar.cuts.map((cut, k): DayPauseMark => ({
      id: bar.id + ":" + k,
      place,
      leftPercent: round3(bar.leftPercent + (bar.widthPercent * (cut.leftPercent + cut.widthPercent / 2)) / 100),
      minutes: cut.minutes,
    })),
  )

  const tagBar = tagBarOf(placed, learns)

  return {
    title: dayTitle(input.day),
    sentence: daySentence(input.score),
    axis,
    zoomable,
    woke: woke === null ? null : { label: "Woke " + clockText(woke), leftPercent: axisPercent(woke, axis) },
    bars,
    gaps,
    pauses,
    longest: longestOf(bars, placed.map(({ session }) => Math.round(sessionStretchSeconds(session) / 60)), input.score.longestStretchMinutes),
    tagBar,
  }
}
// AB:OVERVIEW.DAY:END
