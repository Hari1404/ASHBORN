import { describe, expect, it } from "vitest"
import dayScoreSql from "../../supabase/day_score.sql?raw"
import {
  axisPercent,
  buildDayView,
  pillName,
  cardNudge,
  clockMinutes,
  clockText,
  DAY_AXIS_END_HOUR,
  DAY_AXIS_START_HOUR,
  DAY_AXIS_STEP_HOURS,
  DAY_LEGEND,
  DAY_QUALITY_COLORS,
  dayAxis,
  dayLegendFor,
  daySentence,
  dayTitle,
  gapText,
  DAY_AXIS_ZOOM_MARGIN_MINUTES,
  DAY_AXIS_ZOOM_MIN_HOURS,
  DAY_CARD_MARGIN_PX,
  DAY_CUT_MIN_MINUTES,
  DAY_CUT_MIN_PILL_PX,
  DAY_LONGEST_MAX_PILLS,
  DAY_LONGEST_TOLERANCE_MINUTES,
  DAY_PILL_MIN_PX,
  DAY_STRETCH_CAP_SECONDS,
  DAY_NOTE_EARLY_BEFORE_HOUR,
  DAY_NOTE_GAP_FROM_MINUTES,
  DAY_NOTE_LATE_AFTER_HOUR,
  DAY_NOTE_MIX_MAX_PARTS,
  DAY_NOTE_ORDER,
  DAY_NOTE_ROUND_MINUTES,
  DAY_NOTE_TIGHT_MAX_MINUTES,
  DAY_NOTE_TIGHT_MIN_SESSIONS,
  dayMixNote,
  dayNote,
  dayObservation,
  dayRhythmNote,
  dayTimeNote,
  ordinalText,
  NO_TAG_LABEL,
  sessionStretchSeconds,
  shiftDay,
  weekDaysUpTo,
  zoomedDayAxis,
} from "./overviewDay"
import { TIER1_SUBJECTS } from "../data/learn/tier1"
import { dayLearnOf } from "./dayLearn"
import { buildLearnIndex, LEARN_INDEX } from "./learnRules"
import { CONDITION_MINUTES, OVERVIEW_CONDITIONS, presetOfCondition } from "./overviewCondition"
import type { DayLearn, DaySession } from "./timerApi"
import type { DayTagSegment } from "./overviewDay"
import { DEEP_FROM_SECONDS, FLOW_FROM_SECONDS, SOLID_FROM_SECONDS, qualityOf } from "./timerMaths"

// AB:OVERVIEW.TESTS:START
// Tests of the day model of "the whole day" view (src/lib/overviewDay.ts, CONNECTIONS.md C62). The main test builds by hand the very day that day-view.html shows (four sessions, 07:00 NPTEL 52, 10:25 STUDY 40, 14:58 STUDY 28 and 19:40 STUDY 22, on the clock of Asia/Kolkata) from times as the database sends them, so the picture of the HTML is the picture of the app. The test of the SQL file is there because the words "under ten" are tied to the short rule of the day score.

const KOLKATA = "Asia/Kolkata"
const DAY = "2026-10-21"

// A session of the day. at is the clock time in India (UTC+5:30) as "HH:MM", written in the database way (UTC with +00:00); minutes is the length of the session without pauses.
function indiaTime(clock: string, addMinutes = 0): string {
  const [h, m] = clock.split(":").map(Number)
  const total = h * 60 + m - 330 + addMinutes
  const day = total < 0 ? "2026-10-20" : total >= 1440 ? "2026-10-22" : DAY
  const inDay = ((total % 1440) + 1440) % 1440
  const pad = (n: number) => String(n).padStart(2, "0")
  return day + "T" + pad(Math.floor(inDay / 60)) + ":" + pad(inDay % 60) + ":00+00:00"
}

let counter = 0
function session(at: string, minutes: number, tag: string | null, over: Partial<DaySession> = {}): DaySession {
  counter += 1
  return {
    id: "00000000-0000-4000-8000-" + String(counter).padStart(12, "0"),
    startedAt: indiaTime(at),
    endedAt: indiaTime(at, minutes),
    activeSeconds: minutes * 60,
    tz: KOLKATA,
    pauses: [],
    tag,
    ...over,
  }
}

const HTML_SESSIONS = [session("07:00", 52, "NPTEL"), session("10:25", 40, "STUDY"), session("14:58", 28, "STUDY"), session("19:40", 22, "STUDY")]
const HTML_SCORE = { sessions: 4, shortSessions: 0, longestStretchMinutes: 52 }

function view(sessions: readonly DaySession[], score = HTML_SCORE, extra: { wokeMinutes?: number | null; deviceZone?: string } = {}) {
  return buildDayView({ day: DAY, sessions, score, deviceZone: extra.deviceZone ?? KOLKATA, wokeMinutes: extra.wokeMinutes })
}

describe("the day of day-view.html", () => {
  const v = view(HTML_SESSIONS)

  it("has the name of the weekday and the sentence of the HTML", () => {
    expect(v.title).toBe("Wednesday")
    expect(v.sentence).toBe("Four sessions. The longest stretch ran 52, and none lasted under ten.")
  })

  it("has the axis from 06 to 24 with a mark every 3 hours", () => {
    expect(v.axis.fromHour).toBe(6)
    expect(v.axis.toHour).toBe(24)
    expect(v.axis.ticks.map((t) => t.label)).toEqual(["06", "09", "12", "15", "18", "21", "24"])
    expect(v.axis.ticks.map((t) => Math.round(t.leftPercent))).toEqual([0, 17, 33, 50, 67, 83, 100])
  })

  it("puts the four pills where the HTML puts them", () => {
    // left = (start hour - 6) / 18, width = minutes / 60 / 18, both in percent
    const expected = [
      { left: ((7 * 60 - 360) / 1080) * 100, width: (52 / 1080) * 100 },
      { left: ((10 * 60 + 25 - 360) / 1080) * 100, width: (40 / 1080) * 100 },
      { left: ((14 * 60 + 58 - 360) / 1080) * 100, width: (28 / 1080) * 100 },
      { left: ((19 * 60 + 40 - 360) / 1080) * 100, width: (22 / 1080) * 100 },
    ]
    expect(v.bars).toHaveLength(4)
    v.bars.forEach((bar, i) => {
      expect(bar.leftPercent).toBeCloseTo(expected[i].left, 2)
      expect(bar.widthPercent).toBeCloseTo(expected[i].width, 2)
      expect(bar.centerPercent).toBeCloseTo(expected[i].left + expected[i].width / 2, 2)
    })
  })

  it("gives the qualities, the colours and the labels", () => {
    expect(v.bars.map((b) => b.quality)).toEqual(["deep", "deep", "solid", "solid"])
    expect(v.bars.map((b) => b.color)).toEqual(["#ff6a3c", "#ff6a3c", "#e8b062", "#e8b062"])
    expect(v.bars.map((b) => b.label)).toEqual(["52 \u00b7 NPTEL", "40 \u00b7 STUDY", "28 \u00b7 STUDY", "22 \u00b7 STUDY"])
  })

  it("puts the biggest tag first in the tag bar, with its minutes", () => {
    expect(v.tagBar).toEqual([
      { label: "STUDY", seconds: 5400, minutes: 90 },
      { label: "NPTEL", seconds: 3120, minutes: 52 },
    ])
  })

  it("draws no Woke mark when the wake time is not known", () => {
    expect(v.woke).toBeNull()
  })
})

describe("the wake time", () => {
  it("is drawn as Woke 06:31 at its place on the axis", () => {
    const v = view(HTML_SESSIONS, HTML_SCORE, { wokeMinutes: 6 * 60 + 31 })
    expect(v.woke?.label).toBe("Woke 06:31")
    expect(v.woke?.leftPercent).toBeCloseTo((31 / 1080) * 100, 2)
  })

  it("moves the start of the axis when it lies before 06", () => {
    const v = view(HTML_SESSIONS, HTML_SCORE, { wokeMinutes: 5 * 60 + 10 })
    expect(v.axis.fromHour).toBe(3)
    expect(v.woke?.leftPercent).toBeGreaterThan(0)
  })
})

describe("the axis", () => {
  it("is 06 to 24 when there is nothing earlier, even with no session", () => {
    const a = dayAxis(null)
    expect([a.fromHour, a.toHour]).toEqual([6, 24])
    expect(dayAxis(6 * 60).fromHour).toBe(6)
    expect(DAY_AXIS_START_HOUR).toBe(6)
    expect(DAY_AXIS_END_HOUR).toBe(24)
    expect(DAY_AXIS_STEP_HOURS).toBe(3)
  })

  it("starts at the 3 hour mark before an early session", () => {
    expect(dayAxis(5 * 60 + 59).fromHour).toBe(3)
    expect(dayAxis(3 * 60).fromHour).toBe(3)
    expect(dayAxis(2 * 60 + 10).fromHour).toBe(0)
    expect(dayAxis(0).ticks.map((t) => t.label)).toEqual(["00", "03", "06", "09", "12", "15", "18", "21", "24"])
  })

  it("always has its first mark at 0 percent and its last at 100", () => {
    for (const earliest of [null, 100, 200, 359]) {
      const ticks = dayAxis(earliest).ticks
      expect(ticks[0].leftPercent).toBe(0)
      expect(ticks[ticks.length - 1].leftPercent).toBe(100)
    }
  })

  it("holds a moment that lies off the axis at the nearer end", () => {
    const a = dayAxis(null)
    expect(axisPercent(5 * 60, a)).toBe(0)
    expect(axisPercent(24 * 60 + 30, a)).toBe(100)
    expect(axisPercent(15 * 60, a)).toBe(50)
  })
})

describe("the zoomed axis (Day screen idea 2)", () => {
  const hours = (a: { fromHour: number; toHour: number }) => [a.fromHour, a.toHour]
  const at = (clock: string) => {
    const [h, m] = clock.split(":").map(Number)
    return h * 60 + m
  }

  it("is the full axis when the day has no moment at all", () => {
    expect(zoomedDayAxis(null, null)).toEqual(dayAxis(null))
    expect(DAY_AXIS_ZOOM_MARGIN_MINUTES).toBe(60)
    expect(DAY_AXIS_ZOOM_MIN_HOURS).toBe(6)
  })

  it("runs from one hour before the first moment to one hour after the last, moved out to whole 3 hour steps", () => {
    // 10:25 to 15:26: 09:25 and 16:26 become 09 and 18.
    const a = zoomedDayAxis(at("10:25"), at("15:26"))
    expect(hours(a)).toEqual([9, 18])
    expect(a.ticks.map((t) => t.label)).toEqual(["09", "12", "15", "18"])
    expect(a.ticks.map((t) => Math.round(t.leftPercent))).toEqual([0, 33, 67, 100])
    // The margin of one hour is taken first and then moved out: 12:00 to 15:00 is 11:00 to 16:00, which goes out to 09 and 18.
    expect(hours(zoomedDayAxis(at("12:00"), at("15:00")))).toEqual([9, 18])
    // A margin that lands exactly on a mark stays on it: 10:00 to 14:00 is 09:00 to 15:00.
    expect(hours(zoomedDayAxis(at("10:00"), at("14:00")))).toEqual([9, 15])
  })

  it("is never shorter than 6 hours, and the extra room goes to the side where the day has less room", () => {
    // 04:35 to 04:57 (03 to 06 would be 3 hours): there is less room after it than before it, so the end moves.
    expect(hours(zoomedDayAxis(at("04:35"), at("04:57")))).toEqual([3, 9])
    // 06:20 to 06:50 on a day that cannot start before 06: the end moves.
    expect(hours(zoomedDayAxis(at("06:20"), at("06:50")))).toEqual([6, 12])
    // 22:30 to 23:10: the axis cannot go past 24, so the start moves.
    expect(hours(zoomedDayAxis(at("22:30"), at("23:10")))).toEqual([18, 24])
    // 13:00 to 13:30: 12 to 15 is 3 hours; there is less room before the day (1 hour) than after it (1.5), so the start moves to 09.
    expect(hours(zoomedDayAxis(at("13:00"), at("13:30")))).toEqual([9, 15])
    for (const [from, to] of [["03:10", "03:20"], ["09:00", "09:05"], ["23:30", "23:59"], ["00:05", "00:20"]]) {
      const a = zoomedDayAxis(at(from), at(to))
      expect(a.toHour - a.fromHour).toBeGreaterThanOrEqual(6)
      expect(a.fromHour).toBeLessThanOrEqual(at(from) / 60)
      expect(a.toHour).toBeGreaterThanOrEqual(Math.min(24, at(to) / 60))
    }
  })

  it("is never wider than the full axis: not before its start, not past 24", () => {
    // The full axis of a day that starts at 06:30 starts at 06, the zoom would otherwise reach back to 03.
    expect(hours(zoomedDayAxis(at("06:30"), at("07:00")))).toEqual([6, 12])
    // A session over midnight (it ends at 24:20) is held at 24.
    const over = zoomedDayAxis(at("23:50"), at("23:50") + 30)
    expect(over.toHour).toBe(24)
    expect(over.fromHour).toBe(18)
    // A day with a very early moment can still use the earlier start of its own full axis (01:00 less an hour is 00:00); 20:00 and the hour after it is 21:00.
    expect(hours(zoomedDayAxis(at("01:00"), at("20:00")))).toEqual([0, 21])
  })

  it("always has its first mark at 0 percent and its last at 100, with a mark every 3 hours", () => {
    for (const [from, to] of [["04:35", "04:57"], ["10:25", "15:26"], ["22:30", "23:10"], ["00:05", "23:59"]]) {
      const a = zoomedDayAxis(at(from), at(to))
      expect(a.ticks[0].leftPercent).toBe(0)
      expect(a.ticks[a.ticks.length - 1].leftPercent).toBe(100)
      for (let i = 1; i < a.ticks.length; i++) expect(a.ticks[i].hour - a.ticks[i - 1].hour).toBe(3)
    }
  })

  describe("in the view of a day", () => {
    const early = [session("04:35", 22, "STUDY"), session("05:20", 27, "STUDY")]
    const earlyScore = { sessions: 2, shortSessions: 0, longestStretchMinutes: 27 }

    it("keeps the full axis unless the zoom is asked for (the day of day-view.html is the full one)", () => {
      expect(hours(view(HTML_SESSIONS).axis)).toEqual([6, 24])
      expect(hours(buildDayView({ day: DAY, sessions: HTML_SESSIONS, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "full" }).axis)).toEqual([6, 24])
      expect(hours(view(early, earlyScore).axis)).toEqual([3, 24])
    })

    it("draws the zoomed axis when it is asked for, and the pills are wider on it", () => {
      const full = view(early, earlyScore)
      const zoomed = buildDayView({ day: DAY, sessions: early, score: earlyScore, deviceZone: KOLKATA, axisMode: "zoom" })
      expect(hours(zoomed.axis)).toEqual([3, 9])
      expect(zoomed.bars.length).toBe(2)
      for (let i = 0; i < 2; i++) {
        expect(zoomed.bars[i].widthPercent).toBeGreaterThan(full.bars[i].widthPercent * 3)
        expect(zoomed.bars[i].leftPercent).toBeGreaterThanOrEqual(0)
        expect(zoomed.bars[i].leftPercent + zoomed.bars[i].widthPercent).toBeLessThanOrEqual(100)
      }
      // The sentence, the labels and the tag bar do not depend on the axis.
      expect(zoomed.sentence).toBe(full.sentence)
      expect(zoomed.bars.map((b) => b.label)).toEqual(full.bars.map((b) => b.label))
      expect(zoomed.tagBar).toEqual(full.tagBar)
    })

    it("says that the zoom changes something only when the zoomed axis is shorter than the full one", () => {
      expect(view(early, earlyScore).zoomable).toBe(true)
      expect(view([session("10:00", 30, "A")], { sessions: 1, shortSessions: 0, longestStretchMinutes: 30 }).zoomable).toBe(true)
      // The day of day-view.html fills the whole full axis (06 to 24).
      expect(view(HTML_SESSIONS).zoomable).toBe(false)
      // No session: nothing to zoom to.
      expect(view([], { sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }).zoomable).toBe(false)
    })

    it("draws the full axis when the zoom is asked for and changes nothing", () => {
      const zoomed = buildDayView({ day: DAY, sessions: HTML_SESSIONS, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "zoom" })
      expect(zoomed).toEqual(view(HTML_SESSIONS))
    })

    it("counts the end of the last session and the wake time as moments of the day", () => {
      // One session 10:00 to 10:30 and a wake time at 05:10: the axis must hold both.
      const one = [session("10:00", 30, "A")]
      const oneScore = { sessions: 1, shortSessions: 0, longestStretchMinutes: 30 }
      const woke = buildDayView({ day: DAY, sessions: one, score: oneScore, deviceZone: KOLKATA, wokeMinutes: 5 * 60 + 10, axisMode: "zoom" })
      expect(hours(woke.axis)).toEqual([3, 12])
      expect(woke.woke?.leftPercent).toBeGreaterThan(0)
      // A long last session decides the end of the axis, not only its start: 12:00 to 17:30.
      const long = buildDayView({ day: DAY, sessions: [session("12:00", 330, "A", { activeSeconds: 330 * 60 })], score: oneScore, deviceZone: KOLKATA, axisMode: "zoom" })
      expect(hours(long.axis)).toEqual([9, 21])
    })
  })
})

describe("the note under the sentence: the distance to the next level (Day screen idea 3)", () => {
  const today = (condition: "unknown" | "notEnough" | "okay" | "good", creditedMinutes: number | null) => dayNote({ condition, creditedMinutes, isToday: true })
  const over = (condition: "unknown" | "notEnough" | "okay" | "good", creditedMinutes: number | null) => dayNote({ condition, creditedMinutes, isToday: false })

  it("says how far a Rose day is from Corona, and a Corona day from Lagoon, rounded to 5 minutes", () => {
    expect(today("notEnough", 50)).toBe("About 70 minutes to Corona.")
    expect(today("notEnough", 100)).toBe("About 20 minutes to Corona.")
    expect(today("okay", 142)).toBe("About 100 minutes to Lagoon.")
    expect(today("okay", 200)).toBe("About 40 minutes to Lagoon.")
    expect(DAY_NOTE_ROUND_MINUTES).toBe(5)
  })

  it("rounds to the nearest 5 and says Under 5 when less than 5 is left", () => {
    expect(today("notEnough", 112.4)).toBe("About 10 minutes to Corona.")
    expect(today("notEnough", 115)).toBe("About 5 minutes to Corona.")
    expect(today("notEnough", 116)).toBe("Under 5 minutes to Corona.")
    expect(today("notEnough", 119.9)).toBe("Under 5 minutes to Corona.")
    expect(today("okay", 237.5)).toBe("Under 5 minutes to Lagoon.")
    expect(today("notEnough", 1)).toBe("About 120 minutes to Corona.")
  })

  it("uses the minutes of the rule of the conditions, not numbers of its own", () => {
    expect(today("notEnough", CONDITION_MINUTES.okayFrom - 30)).toBe("About 30 minutes to Corona.")
    expect(today("okay", CONDITION_MINUTES.goodFrom - 30)).toBe("About 30 minutes to Lagoon.")
  })

  it("names the next level by the name of its look", () => {
    const name = (condition: "okay" | "good") => presetOfCondition(condition).charAt(0).toUpperCase() + presetOfCondition(condition).slice(1)
    expect(today("notEnough", 60)).toContain(name("okay"))
    expect(today("okay", 150)).toContain(name("good"))
  })

  it("says \"short of\" for a day that is over, and \"to\" for today", () => {
    expect(over("notEnough", 50)).toBe("About 70 minutes short of Corona.")
    expect(over("okay", 142)).toBe("About 100 minutes short of Lagoon.")
    expect(over("notEnough", 118)).toBe("Under 5 minutes short of Corona.")
  })

  it("gives no line on the top level, on unknown, and for no time at all", () => {
    expect(today("good", 300)).toBeNull()
    expect(today("unknown", 50)).toBeNull()
    expect(today("notEnough", 0)).toBeNull()
    expect(today("notEnough", null)).toBeNull()
    expect(today("notEnough", Number.NaN)).toBeNull()
    expect(today("notEnough", -5)).toBeNull()
    for (const condition of OVERVIEW_CONDITIONS) {
      if (condition === "unknown" || condition === "good") expect(today(condition, 100)).toBeNull()
    }
  })

  it("gives no line when the minutes are already at the next level (the condition given and the minutes disagree)", () => {
    expect(today("notEnough", CONDITION_MINUTES.okayFrom)).toBeNull()
    expect(today("notEnough", 142)).toBeNull()
    expect(today("okay", CONDITION_MINUTES.goodFrom)).toBeNull()
    expect(today("okay", 300)).toBeNull()
  })

  it("is only a fact: no verdict words, no emoji, one short sentence that ends with a full stop", () => {
    for (const note of [today("notEnough", 50), today("okay", 142), over("notEnough", 50), today("notEnough", 118)]) {
      expect(note).toMatch(/^(About \d+|Under 5) minutes (to|short of) [A-Z][a-z]+\.$/)
      expect(note).not.toMatch(/better|should|only|just|keep|!/i)
    }
  })
})

describe("more lines for the note: time of day, rhythm and tag mix (Day screen idea 7)", () => {
  const at = (clock: string) => {
    const [h, m] = clock.split(":").map(Number)
    return h * 60 + m
  }
  const segment = (label: string, minutes: number): DayTagSegment => ({ label, seconds: minutes * 60, minutes })
  const FACT = /^[A-Z][^!]*\.$/
  const NO_VERDICT = /better|should|only|just|keep|!/i

  describe("the words of a place in a row", () => {
    it("are words up to tenth and numbers with their ending after that", () => {
      expect([1, 2, 3, 10].map(ordinalText)).toEqual(["first", "second", "third", "tenth"])
      expect([11, 12, 13, 21, 22, 23, 24, 101, 111, 112].map(ordinalText)).toEqual(["11th", "12th", "13th", "21st", "22nd", "23rd", "24th", "101st", "111th", "112th"])
    })
  })

  describe("time of day (dayTimeNote)", () => {
    it("says when every session started before 06:00, with the number of sessions in words", () => {
      expect(dayTimeNote([at("04:35")])).toBe("It started before 06:00.")
      expect(dayTimeNote([at("04:35"), at("05:10")])).toBe("Both started before 06:00.")
      expect(dayTimeNote([at("01:00"), at("04:35"), at("05:59")])).toBe("All three started before 06:00.")
      expect(dayTimeNote([100, 120, 140, 160])).toBe("All four started before 06:00.")
      expect(dayTimeNote(Array.from({ length: 12 }, (_, i) => 60 + i))).toBe("All 12 started before 06:00.")
    })

    it("says when every session started after 21:00", () => {
      expect(dayTimeNote([at("21:30")])).toBe("It started after 21:00.")
      expect(dayTimeNote([at("21:30"), at("23:10")])).toBe("Both started after 21:00.")
      expect(dayTimeNote([at("21:05"), at("22:00"), at("23:55"), at("21:40")])).toBe("All four started after 21:00.")
    })

    it("holds the hours exactly: 06:00 is not before 06:00 and 21:00 is not after 21:00", () => {
      expect(DAY_NOTE_EARLY_BEFORE_HOUR).toBe(DAY_AXIS_START_HOUR)
      expect(DAY_NOTE_LATE_AFTER_HOUR).toBe(21)
      expect(dayTimeNote([at("05:59")])).toBe("It started before 06:00.")
      expect(dayTimeNote([at("06:00")])).toBeNull()
      expect(dayTimeNote([at("21:00")])).toBeNull()
      expect(dayTimeNote([at("21:01")])).toBe("It started after 21:00.")
    })

    it("says nothing for no session, for one session out of the hours, and for a day that is part early, part late or in between", () => {
      expect(dayTimeNote([])).toBeNull()
      expect(dayTimeNote([at("12:00")])).toBeNull()
      expect(dayTimeNote([at("04:35"), at("08:00")])).toBeNull()
      expect(dayTimeNote([at("04:35"), at("22:00")])).toBeNull()
      expect(dayTimeNote([at("21:30"), at("20:30")])).toBeNull()
    })
  })

  describe("rhythm (dayRhythmNote)", () => {
    it("tells the longest break and between which sessions, in the words of the connector on the screen", () => {
      expect(dayRhythmNote([40])).toBe("A 40 min gap between the first and second.")
      expect(dayRhythmNote([5, 40, 12])).toBe("A 40 min gap between the second and third.")
      expect(dayRhythmNote([80, 20])).toBe("A 1 h 20 min gap between the first and second.")
      expect(dayRhythmNote([10, 120])).toBe("A 2 h gap between the second and third.")
      expect(dayRhythmNote([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 90])).toBe("A 1 h 30 min gap between the 12th and 13th.")
    })

    it("takes the first one when two breaks are equally long", () => {
      expect(dayRhythmNote([45, 45])).toBe("A 45 min gap between the first and second.")
      expect(dayRhythmNote([10, 60, 60, 30])).toBe("A 1 h gap between the second and third.")
    })

    it("tells a break from DAY_NOTE_GAP_FROM_MINUTES on, not under it", () => {
      expect(DAY_NOTE_GAP_FROM_MINUTES).toBe(30)
      expect(dayRhythmNote([30])).toBe("A 30 min gap between the first and second.")
      expect(dayRhythmNote([29])).toBeNull()
      expect(dayRhythmNote([20, 29])).toBeNull()
    })

    it("says no break was longer than 10 minutes on a day of three sessions or more, and is quiet when there is only one break", () => {
      expect(DAY_NOTE_TIGHT_MAX_MINUTES).toBe(10)
      expect(DAY_NOTE_TIGHT_MIN_SESSIONS).toBe(3)
      expect(dayRhythmNote([5, 10])).toBe("No break longer than 10 minutes.")
      expect(dayRhythmNote([3, 4, 9, 2])).toBe("No break longer than 10 minutes.")
      expect(dayRhythmNote([5, 11])).toBeNull()
      expect(dayRhythmNote([12, 20])).toBeNull()
      expect(dayRhythmNote([5])).toBeNull()
      expect(dayRhythmNote([10])).toBeNull()
    })

    it("counts sessions that touch or overlap as breaks of no length", () => {
      expect(dayRhythmNote([0, 0])).toBe("No break longer than 10 minutes.")
      expect(dayRhythmNote([-3, 0, -1])).toBe("No break longer than 10 minutes.")
      expect(dayRhythmNote([-20, 45])).toBe("A 45 min gap between the second and third.")
    })

    it("says nothing for a day with no break at all (no session or one)", () => {
      expect(dayRhythmNote([])).toBeNull()
    })
  })

  describe("tag mix (dayMixNote)", () => {
    it("says all of it was one tag when a day of two or more sessions has only that tag", () => {
      expect(dayMixNote([segment("Study", 49)], 2)).toBe("All of it was Study.")
      expect(dayMixNote([segment("NPTEL", 120)], 5)).toBe("All of it was NPTEL.")
    })

    it("says nothing for one session, for a day with only untagged time, and for no time at all", () => {
      expect(dayMixNote([segment("Study", 49)], 1)).toBeNull()
      expect(dayMixNote([segment(NO_TAG_LABEL, 60)], 3)).toBeNull()
      expect(dayMixNote([], 0)).toBeNull()
      expect(dayMixNote([segment("Study", 0), segment("NPTEL", 0)], 2)).toBeNull()
    })

    it("gives the shares of the active time in whole percents, biggest first", () => {
      expect(dayMixNote([segment("Study", 70), segment("NPTEL", 30)], 4)).toBe("Study 70%, NPTEL 30%.")
      expect(dayMixNote([segment("Study", 50), segment("NPTEL", 30), segment("Gym", 20)], 5)).toBe("Study 50%, NPTEL 30%, Gym 20%.")
      expect(dayMixNote([segment("Study", 60), segment(NO_TAG_LABEL, 60)], 2)).toBe("Study 50%, No tag 50%.")
    })

    it("always adds up to 100: the extra points go to the biggest remainders, the earlier one on a tie", () => {
      expect(dayMixNote([segment("A", 1), segment("B", 1), segment("C", 1)], 3)).toBe("A 34%, B 33%, C 33%.")
      expect(dayMixNote([segment("A", 2), segment("B", 1)], 3)).toBe("A 67%, B 33%.")
      for (const minutes of [[7, 5, 3], [1, 1, 1], [13, 11], [97, 2, 1], [5, 4, 3, 2, 1], [90, 31, 17, 9]]) {
        const note = dayMixNote(minutes.map((m, i) => segment("T" + i, m)), minutes.length) as string
        const percents = [...note.matchAll(/(\d+)%/g)].map((hit) => Number(hit[1]))
        expect(percents.reduce((sum, value) => sum + value, 0)).toBe(100)
        expect(percents.every((value) => value > 0)).toBe(true)
      }
    })

    it("names at most DAY_NOTE_MIX_MAX_PARTS places: the biggest tags first and the others as the rest", () => {
      expect(DAY_NOTE_MIX_MAX_PARTS).toBe(3)
      expect(dayMixNote([segment("A", 40), segment("B", 30), segment("C", 20), segment("D", 10)], 4)).toBe("A 40%, B 30%, the rest 30%.")
      expect(dayMixNote([segment("A", 25), segment("B", 25), segment("C", 25), segment("D", 15), segment("E", 10)], 5)).toBe("A 25%, B 25%, the rest 50%.")
    })

    it("leaves out a tag that rounds to 0%, and says nothing when only one tag is left", () => {
      expect(dayMixNote([segment("A", 3000), segment("B", 1000), segment("C", 5)], 3)).toBe("A 75%, B 25%.")
      expect(dayMixNote([segment("A", 3000), segment("B", 5)], 2)).toBeNull()
    })
  })

  describe("the note itself (dayObservation)", () => {
    const base = { creditedMinutes: 300, isToday: true, deviceZone: KOLKATA }
    const early = [session("04:35", 22, "STUDY"), session("05:10", 27, "STUDY")]
    // Three sessions with breaks of 20 minutes, none before 06 or after 21, and two tags: nothing to say about the time or the breaks.
    const mixed = [session("08:00", 30, "STUDY"), session("08:50", 30, "NPTEL"), session("09:40", 30, "STUDY")]

    it("tries the kinds in the fixed order distance, time, rhythm, mix", () => {
      expect(DAY_NOTE_ORDER).toEqual(["distance", "time", "rhythm", "mix"])
    })

    it("gives the distance to the next level first, whatever else the day holds", () => {
      expect(dayObservation({ ...base, condition: "notEnough", creditedMinutes: 50, sessions: early })).toBe("About 70 minutes to Corona.")
      expect(dayObservation({ ...base, condition: "okay", creditedMinutes: 142, sessions: HTML_SESSIONS, isToday: false })).toBe("About 100 minutes short of Lagoon.")
    })

    it("gives the time of day when there is no distance line (the top level)", () => {
      expect(dayObservation({ ...base, condition: "good", sessions: early })).toBe("Both started before 06:00.")
    })

    it("gives the rhythm when the time of day has nothing to say", () => {
      expect(dayObservation({ ...base, condition: "good", sessions: HTML_SESSIONS })).toBe("A 4 h 14 min gap between the third and fourth.")
      const tight = [session("08:00", 30, "A"), session("08:35", 30, "B"), session("09:10", 30, "A")]
      expect(dayObservation({ ...base, condition: "good", sessions: tight })).toBe("No break longer than 10 minutes.")
    })

    it("gives the tag mix when neither the time nor the breaks have anything to say", () => {
      expect(dayObservation({ ...base, condition: "good", sessions: mixed })).toBe("STUDY 67%, NPTEL 33%.")
      expect(dayObservation({ ...base, condition: "unknown", sessions: [session("08:00", 30, "STUDY"), session("08:50", 30, "STUDY")] })).toBe("All of it was STUDY.")
    })

    it("gives nothing for a day with no session, and for one session with nothing to say", () => {
      expect(dayObservation({ ...base, condition: "good", sessions: [] })).toBeNull()
      expect(dayObservation({ ...base, condition: "good", sessions: [session("10:00", 60, "STUDY")] })).toBeNull()
    })

    it("falls to the next kind when the one before is silent, also for unknown and when the minutes already reach the next level", () => {
      expect(dayObservation({ ...base, condition: "unknown", creditedMinutes: 50, sessions: early })).toBe("Both started before 06:00.")
      expect(dayObservation({ ...base, condition: "notEnough", creditedMinutes: 142, sessions: early })).toBe("Both started before 06:00.")
      expect(dayObservation({ ...base, condition: "notEnough", creditedMinutes: null, sessions: early })).toBe("Both started before 06:00.")
    })

    it("reads the starts on the clock of the zone saved with each session, and of the device for a session without one", () => {
      // 04:35 and 05:10 in India are 08:05 and 08:40 in Tokyo, so they are not early there; the next kind (the tag mix) then has the word.
      const tokyo = early.map((item) => ({ ...item, tz: "Asia/Tokyo" }))
      expect(dayObservation({ ...base, condition: "good", sessions: tokyo })).toBe("All of it was STUDY.")
      const none = early.map((item) => ({ ...item, tz: null }))
      expect(dayObservation({ ...base, condition: "good", sessions: none, deviceZone: KOLKATA })).toBe("Both started before 06:00.")
      expect(dayObservation({ ...base, condition: "good", sessions: none, deviceZone: "Asia/Tokyo" })).toBe("All of it was STUDY.")
    })

    it("does not depend on the order the sessions come in, and does not change them", () => {
      const shuffled = [HTML_SESSIONS[3], HTML_SESSIONS[0], HTML_SESSIONS[2], HTML_SESSIONS[1]]
      const copy = [...shuffled]
      expect(dayObservation({ ...base, condition: "good", sessions: shuffled })).toBe("A 4 h 14 min gap between the third and fourth.")
      expect(shuffled).toEqual(copy)
    })

    it("counts a break from the end of a session to the start of the next in real time, across two zones", () => {
      // 08:00 to 08:30 in India, then a session that started 08:30 in India but is saved on the clock of Tokyo: the break is 0, not 3 h 30 min.
      const touching = [session("08:00", 30, "A"), { ...session("08:30", 30, "A"), tz: "Asia/Tokyo" }, session("09:00", 30, "A")]
      expect(dayObservation({ ...base, condition: "good", sessions: touching })).toBe("No break longer than 10 minutes.")
    })

    it("is only a fact: one short sentence that ends with a full stop, no verdict words, no exclamation mark, no emoji", () => {
      const lines = [
        dayObservation({ ...base, condition: "good", sessions: early }),
        dayObservation({ ...base, condition: "good", sessions: HTML_SESSIONS }),
        dayObservation({ ...base, condition: "good", sessions: [session("08:00", 30, "A"), session("08:35", 30, "B"), session("09:10", 30, "A")] }),
        dayObservation({ ...base, condition: "good", sessions: mixed }),
        dayObservation({ ...base, condition: "unknown", sessions: [session("08:00", 30, "STUDY"), session("08:50", 30, "STUDY")] }),
        dayTimeNote([at("22:00"), at("23:00")]),
      ]
      for (const line of lines) {
        expect(line).not.toBeNull()
        expect(line).toMatch(FACT)
        expect(line).not.toMatch(NO_VERDICT)
        expect(line).not.toMatch(/\p{Extended_Pictographic}/u)
        expect((line as string).length).toBeLessThan(60)
      }
    })
  })
})

describe("the sessions", () => {
  it("are put in the order of their start, whatever order they come in", () => {
    const v = view([HTML_SESSIONS[3], HTML_SESSIONS[0], HTML_SESSIONS[2], HTML_SESSIONS[1]])
    expect(v.bars.map((b) => b.label)).toEqual(["52 \u00b7 NPTEL", "40 \u00b7 STUDY", "28 \u00b7 STUDY", "22 \u00b7 STUDY"])
  })

  it("use the quality of the app, and flow starts at 90 minutes, not 60", () => {
    const v = view([session("08:00", 60, "A"), session("10:00", 90, "A"), session("13:00", 5, "A")], { sessions: 3, shortSessions: 1, longestStretchMinutes: 90 })
    expect(v.bars.map((b) => b.quality)).toEqual(["deep", "flow", "meh"])
    expect(v.bars.map((b) => b.color)).toEqual(["#ff6a3c", "#fff3de", "#a0705c"])
  })

  it("has a colour for every quality the app can give", () => {
    for (const seconds of [60, SOLID_FROM_SECONDS, DEEP_FROM_SECONDS, FLOW_FROM_SECONDS]) {
      expect(DAY_QUALITY_COLORS[qualityOf(seconds)]).toMatch(/^#[0-9a-f]{6}$/)
    }
    expect(DAY_LEGEND.map((l) => l.quality)).toEqual(["meh", "solid", "deep", "flow"])
    expect(DAY_LEGEND.map((l) => l.label)).toEqual(["Meh", "Solid", "Deep", "Flow"])
    for (const item of DAY_LEGEND) expect(item.color).toBe(DAY_QUALITY_COLORS[item.quality])
  })

  it("are cut at midnight when a session runs past it", () => {
    const late = session("23:30", 60, "A")
    const bar = view([late], { sessions: 1, shortSessions: 0, longestStretchMinutes: 60 }).bars[0]
    expect(bar.leftPercent + bar.widthPercent).toBeLessThanOrEqual(100)
    expect(bar.leftPercent + bar.widthPercent).toBeCloseTo(100, 2)
    expect(bar.minutes).toBe(60)
  })

  it("are placed on the clock of their own zone, and a session without a zone uses the zone of the device", () => {
    const withZone = session("07:00", 30, "A")
    const withoutZone = session("07:00", 30, "A", { tz: null })
    const score = { sessions: 1, shortSessions: 0, longestStretchMinutes: 30 }
    expect(view([withoutZone], score, { deviceZone: KOLKATA }).bars[0].leftPercent).toBe(view([withZone], score).bars[0].leftPercent)
    // the same moment on the clock of another zone is another place: 01:30 UTC is 21:30 the evening before in New York
    expect(view([withoutZone], score, { deviceZone: "UTC" }).axis.fromHour).toBe(0)
  })

  it("show a session without a tag as No tag, in the bar and in the tag bar, as a group of its own", () => {
    const v = view([session("07:00", 30, null), session("09:00", 20, "STUDY"), session("11:00", 10, null)], { sessions: 3, shortSessions: 0, longestStretchMinutes: 30 })
    expect(NO_TAG_LABEL).toBe("No tag")
    expect(v.bars.map((b) => b.label)).toEqual(["30 \u00b7 No tag", "20 \u00b7 STUDY", "10 \u00b7 No tag"])
    expect(v.tagBar).toEqual([
      { label: "No tag", seconds: 2400, minutes: 40 },
      { label: "STUDY", seconds: 1200, minutes: 20 },
    ])
  })

  it("keep two tags of the same total in the order of their first session", () => {
    const v = view([session("07:00", 20, "B"), session("09:00", 20, "A")], { sessions: 2, shortSessions: 0, longestStretchMinutes: 20 })
    expect(v.tagBar.map((s) => s.label)).toEqual(["B", "A"])
  })

  it("give an empty day an empty timeline", () => {
    const v = view([], { sessions: 0, shortSessions: 0, longestStretchMinutes: 0 })
    expect(v.bars).toEqual([])
    expect(v.tagBar).toEqual([])
    expect(v.woke).toBeNull()
    expect(v.axis.fromHour).toBe(6)
    expect(v.sentence).toBe("No session this day.")
  })

  it("refuse a zone the browser does not know and a time that is not a time", () => {
    expect(() => view([session("07:00", 30, "A", { tz: "Mars/Olympus" })])).toThrow(/^BAD_TIME_ZONE/)
    expect(() => view([session("07:00", 30, "A", { startedAt: "yesterday" })])).toThrow(/^BAD_SERVER_TIME/)
  })
})

describe("the sentence", () => {
  const s = (sessions: number, shortSessions: number, longestStretchMinutes: number) => daySentence({ sessions, shortSessions, longestStretchMinutes })

  it("says one session in the singular", () => {
    expect(s(1, 0, 30)).toBe("One session. The longest stretch ran 30, and none lasted under ten.")
  })

  it("counts the short ones", () => {
    expect(s(3, 1, 45)).toBe("Three sessions. The longest stretch ran 45, and 1 lasted under ten.")
    expect(s(5, 2, 45)).toBe("Five sessions. The longest stretch ran 45, and 2 lasted under ten.")
  })

  it("writes the numbers from eleven on", () => {
    expect(s(10, 0, 20)).toContain("Ten sessions.")
    expect(s(11, 0, 20)).toContain("11 sessions.")
  })

  it("rounds the stretch to whole minutes and never says 0 for a day with a session", () => {
    expect(s(2, 0, 52.4)).toContain("ran 52,")
    expect(s(2, 0, 52.6)).toContain("ran 53,")
    expect(s(1, 0, 0.4)).toContain("ran 1,")
  })

  it("has one short line for a day without a session", () => {
    expect(s(0, 0, 0)).toBe("No session this day.")
  })
})

describe("the name of the day", () => {
  it("is the weekday of the date", () => {
    expect(dayTitle("2026-10-21")).toBe("Wednesday")
    expect(dayTitle("2026-10-25")).toBe("Sunday")
    expect(dayTitle("2028-02-29")).toBe("Tuesday")
  })

  it("refuses text that is not a day", () => {
    expect(() => dayTitle("21-10-2026")).toThrow(/^BAD_LOCAL_DAY/)
    expect(() => dayTitle("2026-02-30")).toThrow(/^BAD_LOCAL_DAY/)
    expect(() => dayTitle("")).toThrow(/^BAD_LOCAL_DAY/)
  })
})

describe("the clock", () => {
  it("reads the minutes since midnight on the clock of a zone", () => {
    expect(clockMinutes(Date.UTC(2026, 9, 21, 1, 30), KOLKATA)).toBe(7 * 60)
    expect(clockMinutes(Date.UTC(2026, 9, 21, 1, 30, 30), KOLKATA)).toBe(7 * 60 + 0.5)
    expect(clockMinutes(Date.UTC(2026, 9, 21, 1, 30), "America/New_York")).toBe(21 * 60 + 30)
  })

  it("never says 24 for midnight", () => {
    expect(clockMinutes(Date.UTC(2026, 9, 21, 0, 0), "UTC")).toBe(0)
    expect(clockMinutes(Date.UTC(2026, 9, 20, 18, 30), KOLKATA)).toBe(0)
  })

  it("writes whole minutes as HH:MM, rounded down", () => {
    expect(clockText(6 * 60 + 31)).toBe("06:31")
    expect(clockText(0)).toBe("00:00")
    expect(clockText(23 * 60 + 59.9)).toBe("23:59")
    expect(clockText(430)).toBe("07:10")
  })
})

describe("what the day view is tied to", () => {
  it("says under ten, and ten minutes is the short rule of the day score in the SQL file and the solid cut-off of the app", () => {
    expect(SOLID_FROM_SECONDS).toBe(600)
    expect(dayScoreSql).toContain("(count(*) filter (where active_seconds < 600))::integer as short_sessions")
    expect(daySentence({ sessions: 1, shortSessions: 0, longestStretchMinutes: 20 })).toContain("under ten")
  })
})
describe("the colours the screen gives to the day", () => {
  const mine = { meh: "#111111", solid: "#222222", deep: "#333333", flow: "#444444" }
  const score = { sessions: 3, shortSessions: 0, longestStretchMinutes: 90 }

  it("draws the pills in the colours it is given, by quality, and in the colours of day-view.html when it is given none", () => {
    const sessions = [session("09:00", 95, null), session("12:00", 40, null), session("15:00", 20, null), session("18:00", 5, null)]
    const given = buildDayView({ day: DAY, sessions, score, deviceZone: KOLKATA, qualityColors: mine })
    expect(given.bars.map((b) => b.quality)).toEqual(["flow", "deep", "solid", "meh"])
    expect(given.bars.map((b) => b.color)).toEqual(["#444444", "#333333", "#222222", "#111111"])
    const plain = buildDayView({ day: DAY, sessions, score, deviceZone: KOLKATA })
    expect(plain.bars.map((b) => b.color)).toEqual(plain.bars.map((b) => DAY_QUALITY_COLORS[b.quality]))
  })

  it("gives the legend in the order meh, solid, deep, flow, in the colours it is given", () => {
    expect(dayLegendFor(mine)).toEqual([
      { quality: "meh", label: "Meh", color: "#111111" },
      { quality: "solid", label: "Solid", color: "#222222" },
      { quality: "deep", label: "Deep", color: "#333333" },
      { quality: "flow", label: "Flow", color: "#444444" },
    ])
    expect(dayLegendFor(DAY_QUALITY_COLORS)).toEqual(DAY_LEGEND)
  })
})
describe("moving a day by some days", () => {
  it("goes back and forward inside a month", () => {
    expect(shiftDay("2026-10-21", -2)).toBe("2026-10-19")
    expect(shiftDay("2026-10-21", 0)).toBe("2026-10-21")
    expect(shiftDay("2026-10-21", 3)).toBe("2026-10-24")
  })

  it("goes over the end of a month and of a year, and over a leap day", () => {
    expect(shiftDay("2026-10-01", -1)).toBe("2026-09-30")
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28")
    expect(shiftDay("2028-03-01", -1)).toBe("2028-02-29")
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31")
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01")
  })

  it("refuses text that is not a day", () => {
    expect(() => shiftDay("21-10-2026", -1)).toThrow(/^BAD_LOCAL_DAY/)
    expect(() => shiftDay("2026-02-30", -1)).toThrow(/^BAD_LOCAL_DAY/)
    expect(() => shiftDay("", 1)).toThrow(/^BAD_LOCAL_DAY/)
  })
})

describe("the days of this week up to today", () => {
  const names = (today: string) => weekDaysUpTo(today).map((d) => d.short)
  const days = (today: string) => weekDaysUpTo(today).map((d) => d.day)

  it("on a Thursday is Monday, Tuesday, Wednesday and Thursday, and nothing before that Monday or after today", () => {
    expect(days("2026-10-22")).toEqual(["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22"])
    expect(names("2026-10-22")).toEqual(["Mon", "Tue", "Wed", "Thu"])
  })

  it("is Monday alone on a Monday", () => {
    expect(days("2026-10-19")).toEqual(["2026-10-19"])
    expect(weekDaysUpTo("2026-10-19")).toEqual([{ day: "2026-10-19", name: "Monday", short: "Mon", isToday: true }])
  })

  it("is the whole week on a Sunday (the week ends on Sunday, Monday is the first day)", () => {
    expect(names("2026-10-25")).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
    expect(days("2026-10-25")[0]).toBe("2026-10-19")
  })

  it.each([
    ["2026-10-19", 1],
    ["2026-10-20", 2],
    ["2026-10-21", 3],
    ["2026-10-22", 4],
    ["2026-10-23", 5],
    ["2026-10-24", 6],
    ["2026-10-25", 7],
  ])("on %s there are %i day(s), the first is a Monday and the last is today", (today, count) => {
    const week = weekDaysUpTo(today)
    expect(week).toHaveLength(count)
    expect(week[0].name).toBe("Monday")
    expect(week[week.length - 1].day).toBe(today)
  })

  it("marks today, and only today", () => {
    const week = weekDaysUpTo("2026-10-22")
    expect(week.map((d) => d.isToday)).toEqual([false, false, false, true])
  })

  it("gives the full name and the three letters of each day", () => {
    expect(weekDaysUpTo("2026-10-21").map((d) => [d.name, d.short])).toEqual([
      ["Monday", "Mon"],
      ["Tuesday", "Tue"],
      ["Wednesday", "Wed"],
    ])
  })

  it("goes back over the end of a month, of a year and of a leap day", () => {
    expect(days("2026-10-01")).toEqual(["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01"])
    expect(days("2027-01-01")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"])
    expect(days("2028-03-02")).toEqual(["2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02"])
  })

  it("never has a day before the Monday of its week, whatever the day is (one year of days)", () => {
    for (let n = 0; n < 366; n += 1) {
      const today = shiftDay("2026-01-01", n)
      const week = weekDaysUpTo(today)
      expect(week[0].name).toBe("Monday")
      expect(week[week.length - 1].day).toBe(today)
      expect(week.filter((d) => d.isToday)).toHaveLength(1)
      for (let i = 1; i < week.length; i += 1) expect(week[i].day).toBe(shiftDay(week[i - 1].day, 1))
    }
  })

  it("refuses text that is not a day", () => {
    expect(() => weekDaysUpTo("21-10-2026")).toThrow(/^BAD_LOCAL_DAY/)
    expect(() => weekDaysUpTo("2026-02-30")).toThrow(/^BAD_LOCAL_DAY/)
  })
})
describe("the learn sessions (dayLearn.ts, DECISIONS_LEARN.md 19ac)", () => {
  const IBM = "coursera/ibm-python/m1/1.3"
  const L = (what: string | null, via: string | null, kind: DayLearn["kind"] = "first", sides: DayLearn["sides"] = null): DayLearn => ({ what, via, kind, sides })
  const titleOf = (id: string): string => LEARN_INDEX.items.get(id)?.item.t ?? "NOT IN THE CONTENT"
  const noteOf = (sessions: readonly DaySession[], learnIndex?: Parameters<typeof dayLearnOf>[2]) =>
    dayObservation({ condition: "good", creditedMinutes: 300, isToday: true, deviceZone: KOLKATA, sessions, learnIndex })

  it("gives a learn pill its learn picture, the code in its label and the words of its source in the tap line; color stays the colour of the quality", () => {
    const own = session("04:35", 22, null, { learn: L("item:PY-2", "own") })
    const mix = session("09:45", 55, null, { learn: L("item:PD-5", IBM, "first", [{ secs: 1800, via: "own" }]) })
    const v = view([own, mix])
    expect(v.bars[0].learn).toEqual(dayLearnOf(own.learn, own.activeSeconds))
    expect(v.bars[1].learn).toEqual(dayLearnOf(mix.learn, mix.activeSeconds))
    expect(v.bars.map((bar) => [bar.tagLabel, bar.label])).toEqual([
      ["PY-2", "22 \u00b7 PY-2"],
      ["PD-5", "55 \u00b7 PD-5"],
    ])
    expect(v.bars.map((bar) => bar.detail)).toEqual([
      "04:35 to 04:57 \u00b7 PY-2 " + titleOf("PY-2") + " \u00b7 own practice \u00b7 solid",
      "09:45 to 10:40 \u00b7 PD-5 " + titleOf("PD-5") + " \u00b7 Coursera 30 min \u00b7 own 25 min \u00b7 deep",
    ])
    expect(v.bars.map((bar) => bar.color)).toEqual([DAY_QUALITY_COLORS.solid, DAY_QUALITY_COLORS.deep])
  })

  it("draws a plain timer session exactly as before: no learn field, learn null and an empty label give the same day, with learn null on every pill", () => {
    const before = view(HTML_SESSIONS)
    expect(view(HTML_SESSIONS.map((item) => ({ ...item, learn: null })))).toEqual(before)
    expect(view(HTML_SESSIONS.map((item) => ({ ...item, learn: L(null, null, null) })))).toEqual(before)
    expect(before.bars.map((bar) => bar.learn)).toEqual([null, null, null, null])
    expect(before.bars.map((bar) => bar.detail)[0]).toBe("07:00 to 07:52 \u00b7 NPTEL \u00b7 deep")
  })

  it("groups learn time in the tag bar by subject (a source with no item, or an item the content does not know, is Learning) and keeps a timer tag named like a subject as a group of its own", () => {
    const day = [
      session("07:00", 30, null, { learn: L("item:PY-2", "own") }),
      session("08:00", 20, null, { learn: L("item:PY-3", IBM) }),
      session("09:00", 40, "Python"),
      session("10:00", 25, null, { learn: L("item:NP-4", "own") }),
      session("11:00", 15, null, { learn: L(null, "nptel", null) }),
      session("12:00", 10, null, { learn: L("item:PY-999", "own") }),
    ]
    expect(view(day).tagBar).toEqual([
      { label: "Python", seconds: 3000, minutes: 50 },
      { label: "Python", seconds: 2400, minutes: 40 },
      { label: "NumPy", seconds: 1500, minutes: 25 },
      { label: "Learning", seconds: 1500, minutes: 25 },
    ])
  })

  it("names the subject in the note under the sentence", () => {
    const day = [session("08:00", 30, null, { learn: L("item:PY-2", "own") }), session("08:50", 40, "NPTEL"), session("09:50", 30, null, { learn: L("item:PY-3", IBM) })]
    expect(noteOf(day)).toBe("Python 60%, NPTEL 40%.")
    // Two Python sessions 20 minutes apart (a longer break would give the rhythm line first, DAY_NOTE_ORDER).
    expect(noteOf([day[0], session("08:50", 30, null, { learn: L("item:PY-3", IBM) })])).toBe("All of it was Python.")
  })

  it("reads the subject from the content it is given (learnIndex) in the pills, the tag bar and the note", () => {
    const noPython = buildLearnIndex(
      TIER1_SUBJECTS.filter((subject) => subject.id !== "python"),
      {},
      {},
    )
    const day = [session("08:00", 30, null, { learn: L("item:PY-2", "own") }), session("08:50", 30, null, { learn: L("item:NP-4", "own") })]
    const v = buildDayView({ day: DAY, sessions: day, score: HTML_SCORE, deviceZone: KOLKATA, learnIndex: noPython })
    expect(v.bars.map((bar) => bar.learn?.subject)).toEqual([null, "numpy"])
    expect(v.tagBar.map((segment) => segment.label)).toEqual(["Learning", "NumPy"])
    expect(noteOf(day, noPython)).toBe("Learning 50%, NumPy 50%.")
    expect(view(day).tagBar.map((segment) => segment.label)).toEqual(["Python", "NumPy"])
  })
})
// THE FOUR LOOKS OF 7 Dec (DECISIONS_LEARN.md 19ad): the hover card in three voices, the pauses as cuts, the longest stretch over its pill, and the keeping of a card inside the screen. The Key is a thing of the view (OverviewDayView.test.tsx).
describe("the hover card of a pill (look 1, DECISIONS_LEARN.md 19ad)", () => {
  const IBM = "coursera/ibm-python/m1/1.3"
  const L = (what: string | null, via: string | null, kind: DayLearn["kind"] = "first", sides: DayLearn["sides"] = null): DayLearn => ({ what, via, kind, sides })
  // The dot of a card line: a no-break space, a dot and a space. A line that wraps can then never start with a dot (the bug of the mix pill).
  const D = "\u00a0\u00b7 "
  const cardOfOne = (one: DaySession) => view([one], { sessions: 1, shortSessions: 0, longestStretchMinutes: 1 }).bars[0]

  it("has, for a plain timer pill, its tag in the kicker, no title, the times with the minutes, and how it went", () => {
    const [nptel] = view(HTML_SESSIONS).bars
    expect(nptel.card).toEqual({ kicker: "NPTEL", title: "", lines: ["07:00 to 07:52" + D + "52 min", nptel.quality] })
    expect(cardOfOne(session("08:00", 30, null)).card.kicker).toBe(NO_TAG_LABEL)
  })

  it("has, for an item of own work, the code and the subject in the kicker, the title of the item, then the times and the source", () => {
    const bar = cardOfOne(session("04:35", 22, null, { learn: L("item:PY-2", "own") }))
    expect(bar.card).toEqual({ kicker: "PY-2" + D + "Python", title: LEARN_INDEX.items.get("PY-2")?.item.t ?? "NOT IN THE CONTENT", lines: ["04:35 to 04:57" + D + "22 min", "own practice" + D + bar.quality] })
    expect(bar.card.title).not.toBe("")
  })

  it("has Gate in the kicker of a gate and the title of the task of its region", () => {
    const bar = cardOfOne(session("13:00", 40, null, { learn: L("gate:PYG-4", IBM, "first", [{ secs: 600, via: "own" }]) }))
    expect(bar.card.kicker).toBe("PYG-4" + D + "Python" + D + "Gate")
    expect(bar.card.title).toBe(bar.learn?.title)
    expect(bar.card.title).not.toBe("")
  })

  it("says both parts of a mix in one line", () => {
    const bar = cardOfOne(session("09:45", 55, null, { learn: L("item:PD-5", IBM, "first", [{ secs: 1800, via: "own" }]) }))
    expect(bar.card.lines[1]).toBe("Coursera 30 min" + D + "own 25 min" + D + bar.quality)
  })

  it("has Learning and No item for a source with no item", () => {
    const bar = cardOfOne(session("15:00", 35, null, { learn: L(null, "coursera/ibm-python/m2", null) }))
    expect(bar.card.kicker).toBe("Learning")
    expect(bar.card.title).toBe("No item")
    expect(bar.card.lines[1]).toBe("via Coursera IBM Python, module 2" + D + bar.quality)
  })

  it("puts Review or Redo before the source, and adds the line that the minutes are kept out of first pass", () => {
    const review = cardOfOne(session("09:00", 15, null, { learn: L("item:PY-2", "own", "review") }))
    expect(review.card.lines).toEqual(["09:00 to 09:15" + D + "15 min", "Review" + D + "own practice" + D + review.quality, "Kept out of first-pass minutes"])
    const redo = cardOfOne(session("09:00", 15, null, { learn: L("gate:PYG-4", IBM, "redo") }))
    expect(redo.card.lines[1]).toBe("Redo" + D + "via Coursera IBM Python 1.3" + D + redo.quality)
    expect(redo.card.lines[2]).toBe("Kept out of first-pass minutes")
    // A first pass has neither.
    expect(cardOfOne(session("09:00", 15, null, { learn: L("item:PY-2", "own", "first") })).card.lines).toHaveLength(2)
  })

  it("has a line for the pauses: all of them added, and their number when there are more than one", () => {
    const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
    const one = cardOfOne(session("07:00", 40, "A", { pauses: [p("07:10", "07:14")] }))
    expect(one.card.lines).toEqual(["07:00 to 07:40" + D + "40 min", one.quality, "Paused 4 min"])
    expect(cardOfOne(session("07:00", 40, "A", { pauses: [p("07:10", "07:14"), p("07:20", "07:21")] })).card.lines[2]).toBe("Paused 5 min" + D + "2 pauses")
    // A pause of under half a minute is no pause for the card (it rounds to nothing).
    const brief = { from: "2026-10-21T01:40:00+00:00", to: "2026-10-21T01:40:20+00:00" }
    expect(cardOfOne(session("07:00", 40, "A", { pauses: [brief] })).card.lines).toHaveLength(2)
  })

  it("has no space before a dot in any line of any card, so a line that wraps can never start with a dot", () => {
    const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
    const sessions = [
      session("06:30", 20, "Study", { pauses: [p("06:35", "06:38"), p("06:45", "06:46")] }),
      session("07:00", 45, null, { learn: L("item:PY-3", IBM) }),
      session("08:00", 55, null, { learn: L("item:PD-5", IBM, "first", [{ secs: 1800, via: "own" }]), pauses: [p("08:20", "08:24")] }),
      session("09:00", 30, null, { learn: L("item:TM-2", "own", "review") }),
      session("10:00", 40, null, { learn: L("gate:PYG-4", IBM, "redo", [{ secs: 600, via: "own" }]) }),
      session("11:00", 35, null, { learn: L(null, "coursera/ibm-python/m2", null) }),
    ]
    const cards = view(sessions, { sessions: 6, shortSessions: 0, longestStretchMinutes: 55 }).bars.map((bar) => bar.card)
    const texts = cards.flatMap((card) => [card.kicker, card.title, ...card.lines])
    expect(texts.length).toBeGreaterThan(20)
    for (const text of texts) {
      expect(text).not.toMatch(/ \u00b7/)
      expect(text.trim().startsWith("\u00b7")).toBe(false)
    }
    // The check is not empty: there are dots, and every one of them has its no-break space.
    expect(texts.filter((text) => text.includes("\u00a0\u00b7 ")).length).toBeGreaterThan(8)
  })

  it("carries every fact of the line under the hours: the times, the name and how it went", () => {
    const sessions = [
      session("07:00", 52, "NPTEL"),
      session("08:30", 22, null, { learn: L("item:PY-2", "own") }),
      session("10:00", 55, null, { learn: L("item:PD-5", IBM, "first", [{ secs: 1800, via: "own" }]) }),
      session("12:00", 15, null, { learn: L("item:PY-2", "own", "review") }),
      session("13:00", 35, null, { learn: L(null, "nptel", null) }),
    ]
    for (const bar of view(sessions, { sessions: 5, shortSessions: 0, longestStretchMinutes: 55 }).bars) {
      const card = bar.card
      const text = [card.kicker, card.title, ...card.lines].join(" ").replace(/\u00a0/g, " ")
      expect(text).toContain(bar.startText + " to " + bar.endText)
      expect(text).toContain(bar.minutes + " min")
      expect(text).toContain(bar.quality)
      expect(text).toContain(bar.tagLabel)
      if (bar.learn !== null) {
        expect(text).toContain(bar.learn.via)
        if (bar.learn.title !== "") expect(text).toContain(bar.learn.title)
      }
    }
  })

  it("does not change what a plain pill had before: the line under the hours, the label and the colour are the same", () => {
    const v = view(HTML_SESSIONS)
    expect(v.bars.map((bar) => bar.detail)).toEqual(["07:00 to 07:52 \u00b7 NPTEL \u00b7 " + v.bars[0].quality, "10:25 to 11:05 \u00b7 STUDY \u00b7 " + v.bars[1].quality, "14:58 to 15:26 \u00b7 STUDY \u00b7 " + v.bars[2].quality, "19:40 to 20:02 \u00b7 STUDY \u00b7 " + v.bars[3].quality])
    expect(v.bars.map((bar) => bar.label)).toEqual(["52 \u00b7 NPTEL", "40 \u00b7 STUDY", "28 \u00b7 STUDY", "22 \u00b7 STUDY"])
  })
})

describe("the pause marks under the pills (13 Dec, the owner)", () => {
  const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
  const score40 = { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }

  it("has one mark for a pause in the middle of a session, in the middle of the pause on the axis that is drawn", () => {
    // The pause 07:10 to 07:14 starts at 25 percent of the pill and is 10 percent long, so its middle is at 30 percent.
    const v = view([session("07:00", 40, "A", { pauses: [p("07:10", "07:14")] })], score40)
    const bar = v.bars[0]
    expect(v.pauses).toHaveLength(1)
    expect(v.pauses[0].id).toBe(bar.id + ":0")
    expect(v.pauses[0].place).toBe(0)
    expect(v.pauses[0].minutes).toBe(4)
    expect(v.pauses[0].leftPercent).toBeCloseTo(bar.leftPercent + bar.widthPercent * 0.3, 2)
  })

  it("has no mark for a pause under two minutes, for a pause that runs to the end of the session (the tail) or for a session with no pause", () => {
    expect(view([session("07:00", 40, "A", { pauses: [p("07:10", "07:11")] })], score40).pauses).toEqual([])
    expect(view([session("07:00", 40, "A", { pauses: [p("07:30", "07:40")] })], score40).pauses).toEqual([])
    expect(view([session("07:00", 40, "A")], score40).pauses).toEqual([])
    expect(view([], { sessions: 0, shortSessions: 0, longestStretchMinutes: 0 }).pauses).toEqual([])
  })

  it("has one mark for each pause, in the order of the pills, each with the place of its own pill", () => {
    const v = view(
      [session("07:00", 40, "A", { pauses: [p("07:05", "07:09"), p("07:20", "07:26")] }), session("09:00", 40, "B"), session("11:00", 40, "C", { pauses: [p("11:10", "11:14")] })],
      { sessions: 3, shortSessions: 0, longestStretchMinutes: 40 },
    )
    expect(v.pauses.map((mark) => mark.place)).toEqual([0, 0, 2])
    expect(v.pauses.map((mark) => mark.minutes)).toEqual([4, 6, 4])
    expect(v.pauses[0].leftPercent).toBeLessThan(v.pauses[1].leftPercent)
    expect(v.pauses[1].leftPercent).toBeLessThan(v.pauses[2].leftPercent)
    // Each mark lies inside its own pill.
    for (const mark of v.pauses) {
      const bar = v.bars[mark.place]
      expect(mark.leftPercent).toBeGreaterThanOrEqual(bar.leftPercent)
      expect(mark.leftPercent).toBeLessThanOrEqual(bar.leftPercent + bar.widthPercent)
    }
  })
})

describe("the pauses as cuts inside a pill (look 2, DECISIONS_LEARN.md 19ad)", () => {
  const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
  const cutsOf = (...pauses: { from: string; to: string }[]) => view([session("07:00", 40, "A", { pauses })], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0].cuts
  const tailOf = (...pauses: { from: string; to: string }[]) => view([session("07:00", 40, "A", { pauses })], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0].tail

  it("has a cut for a pause: where it starts and how long, in percent of the pill (the whole session on the clock)", () => {
    expect(cutsOf(p("07:10", "07:14"))).toEqual([{ leftPercent: 25, widthPercent: 10, minutes: 4 }])
  })

  it("has a cut for a pause of two minutes and none for a shorter one (the shorter one is in the card only)", () => {
    expect(DAY_CUT_MIN_MINUTES).toBe(2)
    expect(cutsOf(p("07:10", "07:12"))).toHaveLength(1)
    expect(cutsOf(p("07:10", "07:11"))).toEqual([])
    const shy = { from: "2026-10-21T01:40:00+00:00", to: "2026-10-21T01:41:59+00:00" }
    expect(cutsOf(shy)).toEqual([])
  })

  it("keeps the cuts in the order of time, whatever order the pauses come in", () => {
    const cuts = cutsOf(p("07:20", "07:26"), p("07:05", "07:09"))
    expect(cuts.map((cut) => cut.leftPercent)).toEqual([12.5, 50])
    expect(cuts.map((cut) => cut.minutes)).toEqual([4, 6])
  })

  it("lets a pause that overlaps the one before it start where that one ended, so no minute is counted twice", () => {
    const v = view([session("07:00", 40, "A", { pauses: [p("07:20", "07:26"), p("07:24", "07:30")] })], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 })
    expect(v.bars[0].cuts).toEqual([
      { leftPercent: 50, widthPercent: 15, minutes: 6 },
      { leftPercent: 65, widthPercent: 10, minutes: 4 },
    ])
    expect(v.bars[0].card.lines[2]).toBe("Paused 10 min\u00a0\u00b7 2 pauses")
  })

  it("cuts a pause to the session: the part outside it is not counted", () => {
    expect(cutsOf(p("06:50", "07:05"))).toEqual([{ leftPercent: 0, widthPercent: 12.5, minutes: 5 }])
    // a pause that runs past the end of the session is cut to it, and then it is the tail (below), not a cut
    expect(cutsOf(p("07:35", "07:50"))).toEqual([])
    expect(tailOf(p("07:35", "07:50"))).toEqual({ leftPercent: 87.5, widthPercent: 12.5, minutes: 5 })
  })

  it("leaves out a pause that is outside the session, has no length, runs backwards or cannot be read, and keeps the others", () => {
    const empty = p("07:10", "07:10")
    const backwards = p("07:30", "07:20")
    const outside = p("08:00", "08:10")
    const unreadable = { from: "not a time", to: "nor this" }
    const cuts = cutsOf(empty, backwards, outside, unreadable, p("07:20", "07:23"))
    expect(cuts).toEqual([{ leftPercent: 50, widthPercent: 7.5, minutes: 3 }])
  })

  it("gives a cut to a learn pill as well as to a plain one, and none to a day without pauses", () => {
    const learn = session("07:00", 40, null, { learn: { what: "item:PY-2", via: "own", kind: "first", sides: null }, pauses: [p("07:10", "07:14")] })
    expect(view([learn], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0].cuts).toHaveLength(1)
    expect(view(HTML_SESSIONS).bars.map((bar) => bar.cuts)).toEqual([[], [], [], []])
  })

  it("keeps the two sizes of the screen: a cut needs a pill of 24 px, and a pill is a sliver below 14 px", () => {
    expect(DAY_CUT_MIN_PILL_PX).toBe(24)
    expect(DAY_PILL_MIN_PX).toBe(14)
  })
})

describe("a pause at the very end of a session is a dim tail, not a cut (open item d of DECISIONS_LEARN.md 19ad, the owner's call of 7 Dec)", () => {
  const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
  const barOf = (...pauses: { from: string; to: string }[]) => view([session("07:00", 40, "A", { pauses })], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0]

  it("has the tail where the pause starts and as long as it is, in percent of the pill, and no cut", () => {
    const bar = barOf(p("07:30", "07:40"))
    expect(bar.tail).toEqual({ leftPercent: 75, widthPercent: 25, minutes: 10 })
    expect(bar.cuts).toEqual([])
  })

  it("has no tail for a pause in the middle, and no tail for a day without pauses", () => {
    expect(barOf(p("07:10", "07:14")).tail).toBeNull()
    expect(barOf().tail).toBeNull()
    expect(view(HTML_SESSIONS).bars.map((bar) => bar.tail)).toEqual([null, null, null, null])
  })

  it("counts a pause as the tail only when it ends EXACTLY at the end of the session, as the database does", () => {
    const secondEarly = { from: indiaTime("07:30"), to: "2026-10-21T02:09:59+00:00" }
    expect(barOf(secondEarly).tail).toBeNull()
    expect(barOf(secondEarly).cuts).toHaveLength(1)
  })

  it("needs two minutes, like a cut: a shorter pause at the end is in the card and the name only", () => {
    const bar = barOf(p("07:39", "07:40"))
    expect(bar.tail).toBeNull()
    expect(bar.cuts).toEqual([])
    expect(bar.card.lines[2]).toBe("Paused 1 min")
    expect(barOf(p("07:38", "07:40")).tail).toEqual({ leftPercent: 95, widthPercent: 5, minutes: 2 })
  })

  it("keeps a cut in the middle and the tail at the end side by side, and counts both in the card and in pausedMinutes", () => {
    const bar = barOf(p("07:10", "07:14"), p("07:30", "07:40"))
    expect(bar.cuts).toEqual([{ leftPercent: 25, widthPercent: 10, minutes: 4 }])
    expect(bar.tail).toEqual({ leftPercent: 75, widthPercent: 25, minutes: 10 })
    expect(bar.card.lines[2]).toBe("Paused 14 min\u00a0\u00b7 2 pauses")
    expect(bar.pausedMinutes).toBe(14)
  })

  it("starts a tail that overlaps the cut before it where that one ended, and never makes two tails", () => {
    const bar = barOf(p("07:20", "07:30"), p("07:25", "07:40"), p("07:35", "07:40"))
    expect(bar.cuts).toEqual([{ leftPercent: 50, widthPercent: 25, minutes: 10 }])
    expect(bar.tail).toEqual({ leftPercent: 75, widthPercent: 25, minutes: 10 })
    expect(bar.pausedMinutes).toBe(20)
  })

  it("gives the tail to a pause that is the whole session, to a learn pill as well as to a plain one", () => {
    expect(barOf(p("07:00", "07:40")).tail).toEqual({ leftPercent: 0, widthPercent: 100, minutes: 40 })
    const learn = session("07:00", 40, null, { learn: { what: "item:PY-2", via: "own", kind: "first", sides: null }, pauses: [p("07:30", "07:40")] })
    expect(view([learn], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0].tail).toEqual({ leftPercent: 75, widthPercent: 25, minutes: 10 })
  })
})

describe("the name of a pill for a screen reader says how long the pauses were (open item e of DECISIONS_LEARN.md 19ad, the owner's call of 7 Dec)", () => {
  const p = (from: string, to: string) => ({ from: indiaTime(from), to: indiaTime(to) })
  const barOf = (...pauses: { from: string; to: string }[]) => view([session("07:00", 40, "A", { pauses })], { sessions: 1, shortSessions: 0, longestStretchMinutes: 40 }).bars[0]

  it("adds Paused N min after the detail when the session had pauses, the one at the very end too", () => {
    const bar = barOf(p("07:30", "07:40"))
    expect(pillName(bar)).toBe("40 minutes, 07:00 to 07:40 \u00b7 A \u00b7 " + bar.quality + " \u00b7 Paused 10 min")
  })

  it("adds the length of ALL the pauses, the short ones and the ones in the middle too", () => {
    const bar = barOf(p("07:10", "07:11"), p("07:20", "07:26"))
    expect(bar.pausedMinutes).toBe(7)
    expect(pillName(bar)).toBe("40 minutes, 07:00 to 07:40 \u00b7 A \u00b7 " + bar.quality + " \u00b7 Paused 7 min")
  })

  it("adds nothing for a session without a pause, or with a pause under a minute, so the names of before stay as they were", () => {
    const none = barOf()
    expect(none.pausedMinutes).toBe(0)
    expect(pillName(none)).toBe("40 minutes, 07:00 to 07:40 \u00b7 A \u00b7 " + none.quality)
    const shy = barOf({ from: "2026-10-21T01:40:00+00:00", to: "2026-10-21T01:40:29+00:00" })
    expect(pillName(shy)).toBe("40 minutes, 07:00 to 07:40 \u00b7 A \u00b7 " + shy.quality)
  })
})

describe("the longest stretch over its pill (look 3, DECISIONS_LEARN.md 19ad)", () => {
  const long = (sessions: DaySession[], longestStretchMinutes: number) => view(sessions, { sessions: sessions.length, shortSessions: 0, longestStretchMinutes })

  it("is the pill of the sentence, with the number of the sentence", () => {
    const v = view(HTML_SESSIONS)
    expect(v.longest).toEqual([{ id: v.bars[0].id, place: 0, minutes: 52, leftPercent: v.bars[0].leftPercent, widthPercent: v.bars[0].widthPercent }])
    expect(v.sentence).toContain("ran 52")
  })

  it("says the number of the sentence, rounded the same way, even when the pill is a minute away (the score counts after the cap)", () => {
    expect(long(HTML_SESSIONS, 51.6).longest.map((item) => item.minutes)).toEqual([52])
    const apart = long(HTML_SESSIONS, 53)
    expect(DAY_LONGEST_TOLERANCE_MINUTES).toBe(1)
    expect(apart.longest).toHaveLength(1)
    expect(apart.longest[0].minutes).toBe(53)
    expect(apart.sentence).toContain("ran 53")
    expect(long(HTML_SESSIONS, 51).longest[0].minutes).toBe(51)
  })

  it("is none when no pill is within a minute of the number (a stretch that was cut by the cap is not a pill)", () => {
    expect(long(HTML_SESSIONS, 60).longest).toEqual([])
    expect(long(HTML_SESSIONS, 54).longest).toEqual([])
  })

  it("is none when a longer pill exists than the one near the number, so a bracket is never put on a pill that is not the longest", () => {
    expect(long(HTML_SESSIONS, 40).longest).toEqual([])
  })

  it("brackets two pills that tie, and none when more than two tie", () => {
    expect(DAY_LONGEST_MAX_PILLS).toBe(2)
    const two = long([session("07:00", 50, "A"), session("09:00", 50, "A"), session("11:00", 20, "A")], 50)
    expect(two.longest.map((item) => item.place)).toEqual([0, 1])
    const three = long([session("07:00", 50, "A"), session("09:00", 50, "A"), session("11:00", 50, "A")], 50)
    expect(three.longest).toEqual([])
  })

  it("is none for a day with one pill (nothing to compare), for a score that is not a number, and for a day with no pill", () => {
    expect(long([session("07:00", 50, "A")], 50).longest).toEqual([])
    expect(long(HTML_SESSIONS, Number.NaN).longest).toEqual([])
    expect(long(HTML_SESSIONS, Number.POSITIVE_INFINITY).longest).toEqual([])
    expect(long([], 0).longest).toEqual([])
  })

  it("keeps the place of the pill in the order of the day, so the bracket comes in after that pill", () => {
    const v = long([session("09:00", 20, "A"), session("07:00", 50, "A"), session("12:00", 30, "A")], 50)
    expect(v.bars[0].minutes).toBe(50)
    expect(v.longest.map((item) => item.place)).toEqual([0])
  })
})

// THE LONGEST STRETCH OF A PILL, COUNTED AS THE DATABASE COUNTS IT (found on 7 Dec after the first look at the bracket, DECISIONS_LEARN.md 19ad).
// The sentence says the longest stretch of the DAY, and the database (timer_session_score in supabase/day_score.sql) counts a stretch as the time between two pauses, with the cap of 3 hours and never more than the active seconds. The bracket used to compare that number with the TOTAL active minutes of each pill, which is a different number as soon as a pill has a pause or hits the cap.
// npm test cannot run SQL. So the rows below were made by running the REAL timer_session_score (the function cut out of day_score.sql, in PGlite, Postgres in WebAssembly, on 7 Dec 2026) and writing its longest_stretch_seconds here; sessionStretchSeconds must give the same seconds. The same function was also run against the real SQL on 4000 random sessions (pauses that overlap, start before the session, run past its end, out of order) with no difference; the script is scripts/diff_stretch_pglite.cjs of checkpoint 15. When the SQL changes, the lines pinned in the last test fail: run that script again and change the rows.
describe("the longest stretch of one session, as the database counts it (sessionStretchSeconds)", () => {
  const BASE_MS = Date.UTC(2026, 9, 21, 2, 0, 0)
  const textAt = (minutes: number) => new Date(BASE_MS + Math.round(minutes * 60000)).toISOString().replace("Z", "+00:00")
  type StretchRow = [name: string, from: number, to: number, activeSeconds: number, pauses: [number, number][], databaseSeconds: number]
  const ROWS: StretchRow[] = [
    ["no pause", 0, 45, 2700, [], 2700],
    ["one pause in the middle (harness a4: 28 and 24)", 0, 55, 3120, [[28, 31]], 1680],
    ["harness a2: pause 20 min in", 0, 45, 2460, [[20, 24]], 1260],
    ["harness a9: pause 15 min in", 0, 40, 2280, [[15, 17]], 1380],
    ["a pause at the very end (the stop alert)", 0, 60, 3300, [[55, 60]], 3300],
    ["a pause that ends 1 min before the end", 0, 60, 3360, [[55, 59]], 3300],
    ["a pause at the end, another in the middle", 0, 60, 3180, [[20, 22], [55, 60]], 1980],
    ["a pause at the start", 0, 60, 3300, [[0, 5]], 3300],
    ["a pause before the start", 10, 60, 2700, [[0, 15]], 2700],
    ["a pause that runs past the end", 0, 60, 2400, [[40, 80]], 2400],
    ["two pauses that touch", 0, 60, 3000, [[20, 25], [25, 30]], 1800],
    ["pauses given out of order", 0, 120, 6000, [[70, 80], [20, 30]], 2400],
    ["pauses that overlap", 0, 90, 3600, [[10, 50], [20, 30]], 3600],
    ["three pauses, the best stretch is the last", 0, 100, 5100, [[10, 15], [30, 35], [50, 55]], 2700],
    ["the whole session paused", 0, 30, 60, [[0, 30]], 0],
    ["no length at all", 5, 5, 0, [], 0],
    ["active seconds smaller than the stretch", 0, 100, 1800, [[40, 50]], 1800],
    ["cap: 200 min, no pause", 0, 200, 12000, [], 10800],
    ["cap: 240 active over 250 elapsed", 0, 250, 14400, [], 10800],
    ["cap: pause 100-110 of 210 min", 0, 210, 12000, [[100, 110]], 6000],
    ["cap: pause early (10-12) of 215 min", 0, 215, 12780, [[10, 12]], 10200],
    ["cap: two pauses, long last stretch", 0, 400, 22800, [[60, 80], [90, 100]], 6600],
    ["cap: first stretch 170 min, second 60 min", 0, 235, 13500, [[170, 175]], 10200],
    ["a stretch with seconds (25.5 s past the minute)", 0.425, 30.425, 1800, [], 1800],
    ["pause with seconds, 12 min 30 s in", 0, 40, 2250, [[12.5, 15]], 1500],
  ]
  const sessionOf = ([, from, to, activeSeconds, pauses]: StretchRow) => ({
    startedAt: textAt(from),
    endedAt: textAt(to),
    activeSeconds,
    pauses: pauses.map(([a, b]) => ({ from: textAt(a), to: textAt(b) })),
  })

  it.each(ROWS.map((row) => [row[0], row] as const))("gives the seconds of the database: %s", (_name, row) => {
    const seconds = sessionStretchSeconds(sessionOf(row))
    expect(seconds).toBeCloseTo(row[5], 3)
    expect(Math.round(seconds / 60)).toBe(Math.round(row[5] / 60))
  })

  it("reads a session that has no pause log (saved before Packet 09A) as one with no pause: the database counts its active seconds, at most the elapsed time rounded up", () => {
    const old = (to: number, activeSeconds: number) => ({ startedAt: textAt(0), endedAt: textAt(to), activeSeconds, pauses: [] })
    expect(sessionStretchSeconds(old(52, 3120))).toBe(3120)
    expect(sessionStretchSeconds(old(250, 14400))).toBe(10800)
    // the database counts 3121 for a session of 3120 elapsed seconds and 3121 active (the table allows active_seconds up to the elapsed time rounded up): under a second apart, the same minutes
    const hair = sessionStretchSeconds(old(52, 3121))
    expect(hair).toBe(3120)
    expect(Math.round(hair / 60)).toBe(Math.round(3121 / 60))
  })

  it("leaves a pause that cannot be read out, as the pills do, and does not change the list it is given", () => {
    const list = [
      { from: textAt(40), to: textAt(45) },
      { from: "not a time", to: textAt(10) },
      { from: textAt(10), to: textAt(12) },
    ]
    const before = JSON.stringify(list)
    const seconds = sessionStretchSeconds({ startedAt: textAt(0), endedAt: textAt(60), activeSeconds: 53 * 60, pauses: list })
    // stretches: 0-10, 12-40, 45-60 (the unreadable pause is not there): 28 minutes
    expect(seconds).toBe(28 * 60)
    expect(JSON.stringify(list)).toBe(before)
  })

  it("holds the cap of the database in one place", () => {
    expect(DAY_STRETCH_CAP_SECONDS).toBe(10800)
    expect(dayScoreSql).toContain("least(len, 10800 - coalesce(")
    expect(dayScoreSql).toContain("least(p_active, 10800)")
  })

  it("is only as true as these lines of the SQL: the stretches, the cap in time order, the longest and the ceiling (change the rows above when one of them changes)", () => {
    const body = dayScoreSql.split("create or replace function public.timer_session_score(")[1].split("$$;")[0]
    const squash = (text: string) => text.replace(/\s+/g, " ")
    const lines = [
      "row_number() over (order by (e.value ->> 'from')::timestamptz) as n",
      "select p_started as s, coalesce((select pf from pz where n = 1), p_ended) as e",
      "select a.pt, b.pf from pz a join pz b on b.n = a.n + 1",
      "select a.pt, p_ended from pz a where a.n = a.total and a.pt < p_ended",
      "select s, greatest(0, extract(epoch from (e - s))) as len from cuts",
      "greatest(0, least(len, 10800 - coalesce(sum(len) over (order by s rows between unbounded preceding and 1 preceding), 0))) as kept",
      "from capped where kept > 0",
      "coalesce(max(kept), 0) as longest",
      "else least((select longest from totals), least(p_active, 10800)::numeric) end,",
    ]
    for (const line of lines) expect(squash(body)).toContain(line)
  })
})

describe("the bracket follows the longest stretch, not the total of a pill (after the finding of 7 Dec)", () => {
  const long = (sessions: DaySession[], longestStretchMinutes: number) => view(sessions, { sessions: sessions.length, shortSessions: 0, longestStretchMinutes })
  // A session of `elapsed` minutes with its pauses given as [from, to] minutes after its start; the active seconds are what is left.
  function withPauses(at: string, elapsed: number, pauses: [number, number][], tag = "A"): DaySession {
    const paused = pauses.reduce((sum, [a, b]) => sum + (b - a), 0)
    return session(at, elapsed, tag, { activeSeconds: (elapsed - paused) * 60, pauses: pauses.map(([a, b]) => ({ from: indiaTime(at, a), to: indiaTime(at, b) })) })
  }

  it("brackets the pill that holds the stretch when the pill with the most active minutes has a pause (the day of the harness: 52 active, stretches 28 and 24, next to a pill of 45 without a pause)", () => {
    const sessions = [withPauses("07:00", 55, [[28, 31]]), session("09:00", 45, "A"), session("11:00", 40, "A")]
    const v = long(sessions, 45)
    expect(v.bars.map((bar) => bar.minutes)).toEqual([52, 45, 40])
    expect(v.longest.map((item) => [item.place, item.minutes])).toEqual([[1, 45]])
  })

  it("never brackets the pill with the most active minutes when its longest stretch is shorter than the number: a number that is only its total finds nothing", () => {
    const sessions = [withPauses("07:00", 55, [[28, 31]]), session("09:00", 45, "A"), session("11:00", 40, "A")]
    expect(long(sessions, 52).longest).toEqual([])
    expect(long(sessions, 28).longest).toEqual([])
  })

  it("picks the pill without a pause when it ties within a minute with a pill that has one (50 and 51 active minutes, the 51 broken at 26)", () => {
    const sessions = [session("07:00", 50, "A"), withPauses("09:00", 56, [[25, 30]]), session("12:00", 20, "A")]
    const v = long(sessions, 50)
    expect(v.bars.map((bar) => bar.minutes)).toEqual([50, 51, 20])
    expect(v.longest.map((item) => [item.place, item.minutes])).toEqual([[0, 50]])
  })

  it("brackets a pill that was cut by the cap, with the number the sentence says (180)", () => {
    const sessions = [session("07:00", 200, "A"), session("12:00", 30, "A")]
    const v = long(sessions, 180)
    expect(v.bars[0].minutes).toBe(200)
    expect(v.longest.map((item) => [item.place, item.minutes])).toEqual([[0, 180]])
    expect(v.sentence).toContain("ran 180")
  })

  it("keeps a stop alert at the end of a session out of the count: the stretch before it is whole", () => {
    const sessions = [withPauses("07:00", 60, [[55, 60]]), session("09:00", 30, "A")]
    const v = long(sessions, 55)
    expect(v.bars[0].minutes).toBe(55)
    expect(v.longest.map((item) => [item.place, item.minutes])).toEqual([[0, 55]])
  })

  it("keeps the rules of the old bracket: none when more than two pills tie, none when a pill has a longer stretch, none for one pill", () => {
    const three = [session("07:00", 50, "A"), session("09:00", 50, "A"), session("11:00", 50, "A")]
    expect(long(three, 50).longest).toEqual([])
    const sessions = [withPauses("07:00", 55, [[28, 31]]), session("09:00", 45, "A"), session("11:00", 40, "A")]
    expect(long(sessions, 40).longest).toEqual([])
    expect(long([withPauses("07:00", 55, [[28, 31]])], 28).longest).toEqual([])
  })
})

describe("keeping a hover card inside the screen (cardNudge, DECISIONS_LEARN.md 19ad)", () => {
  it("does not move a card that fits", () => {
    expect(DAY_CARD_MARGIN_PX).toBe(8)
    expect(cardNudge(100, 200, 390)).toBe(0)
    expect(cardNudge(8, 374, 390)).toBe(0)
  })

  it("moves a card that starts too far left to the right, to 8 px from the edge", () => {
    expect(cardNudge(-17, 200, 390)).toBe(25)
    expect(cardNudge(3, 200, 390)).toBe(5)
  })

  it("moves a card that ends too far right to the left, to 8 px from the edge", () => {
    expect(cardNudge(300, 200, 390)).toBe(-118)
    expect(cardNudge(190, 200, 390)).toBe(-8)
  })

  it("takes another margin when it is given one", () => {
    expect(cardNudge(5, 100, 390, 12)).toBe(7)
    expect(cardNudge(300, 100, 390, 12)).toBe(-22)
  })

  it("does not move a card whose size or whose screen is not known (a screen that is not laid out)", () => {
    expect(cardNudge(-50, 0, 390)).toBe(0)
    expect(cardNudge(-50, 200, 0)).toBe(0)
    expect(cardNudge(-50, Number.NaN, 390)).toBe(0)
    expect(cardNudge(-50, 200, Number.NaN)).toBe(0)
  })
})
// AB:OVERVIEW.TESTS:END

describe("the times of a pill (Day screen idea 5)", () => {
  it("gives every pill the clock times of its session and one line with the times, the tag and the quality", () => {
    const v = view(HTML_SESSIONS)
    expect(v.bars.map((bar) => [bar.startText, bar.endText])).toEqual([
      ["07:00", "07:52"],
      ["10:25", "11:05"],
      ["14:58", "15:26"],
      ["19:40", "20:02"],
    ])
    expect(v.bars.map((bar) => bar.detail)).toEqual([
      "07:00 to 07:52 \u00b7 NPTEL \u00b7 deep",
      "10:25 to 11:05 \u00b7 STUDY \u00b7 deep",
      "14:58 to 15:26 \u00b7 STUDY \u00b7 solid",
      "19:40 to 20:02 \u00b7 STUDY \u00b7 solid",
    ])
  })

  it("says No tag for a session without a tag, and the quality of the active seconds (meh, solid, deep, flow)", () => {
    const v = view([session("06:00", 5, null), session("07:00", 15, "A"), session("08:00", 45, "B"), session("10:00", 95, "C")])
    expect(v.bars.map((bar) => bar.detail)).toEqual([
      "06:00 to 06:05 \u00b7 No tag \u00b7 meh",
      "07:00 to 07:15 \u00b7 A \u00b7 solid",
      "08:00 to 08:45 \u00b7 B \u00b7 deep",
      "10:00 to 11:35 \u00b7 C \u00b7 flow",
    ])
  })

  it("writes the end of a session that runs over midnight on the clock of the next day", () => {
    const v = view([session("23:50", 20, "STUDY")])
    expect(v.bars[0].startText).toBe("23:50")
    expect(v.bars[0].endText).toBe("00:10")
    expect(v.bars[0].detail).toBe("23:50 to 00:10 \u00b7 STUDY \u00b7 solid")
  })

  it("reads the times on the clock of the zone saved with the session, not of the device", () => {
    const v = view([session("07:00", 30, "STUDY", { tz: "Asia/Kolkata" })], HTML_SCORE, { deviceZone: "UTC" })
    expect(v.bars[0].startText).toBe("07:00")
    const device = view([session("07:00", 30, "STUDY", { tz: null })], HTML_SCORE, { deviceZone: "UTC" })
    expect(device.bars[0].startText).toBe("01:30")
  })

  it("does not depend on the axis: the zoomed and the full view give the same times", () => {
    const sessions = [session("05:40", 22, "STUDY"), session("06:20", 27, "STUDY")]
    const zoom = buildDayView({ day: DAY, sessions, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "zoom" })
    const full = buildDayView({ day: DAY, sessions, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "full" })
    expect(zoom.bars.map((bar) => bar.detail)).toEqual(full.bars.map((bar) => bar.detail))
  })

  it("is a fact and not a verdict (no word of advice or praise)", () => {
    const v = view(HTML_SESSIONS)
    for (const bar of v.bars) expect(bar.detail).not.toMatch(/better|should|only|keep|great|!/i)
  })
})

describe("the breaks between the sessions (Day screen idea 6)", () => {
  // The same clock text with some seconds, to make a break that is not a whole minute.
  const withSeconds = (iso: string, seconds: number) => iso.replace(":00+00:00", ":" + String(seconds).padStart(2, "0") + "+00:00")

  it("gives one break between each two neighbours, with its words, in whole minutes (the day of day-view.html)", () => {
    const v = view(HTML_SESSIONS)
    expect(v.gaps.map((gap) => gap.minutes)).toEqual([153, 233, 254])
    expect(v.gaps.map((gap) => gap.label)).toEqual(["2 h 33 min", "3 h 53 min", "4 h 14 min"])
    expect(v.gaps.map((gap) => gap.id)).toEqual([v.bars[0].id, v.bars[1].id, v.bars[2].id])
    expect(v.gaps.map((gap) => gap.afterIndex)).toEqual([1, 2, 3])
  })

  it("says a short break as it is: 5 min between two sessions that follow each other", () => {
    const v = view([session("05:40", 22, "STUDY"), session("06:07", 27, "STUDY")])
    expect(v.gaps).toHaveLength(1)
    expect(v.gaps[0].minutes).toBe(5)
    expect(v.gaps[0].label).toBe("5 min")
  })

  it("draws a break from the end of one pill to the start of the next, on the axis that is drawn, centred between", () => {
    const sessions = [session("05:40", 22, "STUDY"), session("06:07", 27, "STUDY"), session("08:30", 20, "STUDY")]
    for (const axisMode of ["zoom", "full"] as const) {
      const v = buildDayView({ day: DAY, sessions, score: HTML_SCORE, deviceZone: KOLKATA, axisMode })
      expect(v.gaps).toHaveLength(2)
      v.gaps.forEach((gap, i) => {
        const before = v.bars[i]
        const after = v.bars[i + 1]
        expect(gap.leftPercent).toBeCloseTo(before.leftPercent + before.widthPercent, 2)
        expect(gap.leftPercent + gap.widthPercent).toBeCloseTo(after.leftPercent, 2)
        expect(gap.centerPercent).toBeCloseTo(gap.leftPercent + gap.widthPercent / 2, 2)
      })
    }
  })

  it("has the same minutes and words on both axes, only the places differ", () => {
    const sessions = [session("05:40", 22, "STUDY"), session("06:07", 27, "STUDY")]
    const zoom = buildDayView({ day: DAY, sessions, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "zoom" })
    const full = buildDayView({ day: DAY, sessions, score: HTML_SCORE, deviceZone: KOLKATA, axisMode: "full" })
    expect(zoom.gaps.map((g) => [g.minutes, g.label])).toEqual(full.gaps.map((g) => [g.minutes, g.label]))
    expect(zoom.gaps[0].widthPercent).toBeGreaterThan(full.gaps[0].widthPercent)
  })

  it("has no break for no session or one session", () => {
    expect(view([]).gaps).toEqual([])
    expect(view([session("09:00", 30, "STUDY")]).gaps).toEqual([])
  })

  it("puts the sessions in the order of their start first, so the break is between neighbours whatever the order given", () => {
    const v = view([HTML_SESSIONS[2], HTML_SESSIONS[0], HTML_SESSIONS[3], HTML_SESSIONS[1]])
    expect(v.gaps.map((gap) => gap.label)).toEqual(["2 h 33 min", "3 h 53 min", "4 h 14 min"])
  })

  it("draws no break for sessions that touch or overlap, or for a break under half a minute, and draws one of 30 seconds as 1 min", () => {
    const first = session("07:00", 30, "A")
    const touching = session("07:30", 30, "B")
    expect(view([first, touching]).gaps).toEqual([])
    const overlapping = session("07:20", 30, "B")
    expect(view([first, overlapping]).gaps).toEqual([])
    const justUnder = session("07:30", 30, "B", { startedAt: withSeconds(touching.startedAt, 29) })
    expect(view([first, justUnder]).gaps).toEqual([])
    const half = session("07:30", 30, "B", { startedAt: withSeconds(touching.startedAt, 30) })
    expect(view([first, half]).gaps.map((gap) => gap.label)).toEqual(["1 min"])
  })

  it("counts the break in real time, so two time zones do not change it", () => {
    const v = view([session("07:00", 30, "A", { tz: "Asia/Kolkata" }), session("08:30", 30, "B", { tz: "Asia/Kolkata" })], HTML_SCORE, { deviceZone: "UTC" })
    expect(v.gaps.map((gap) => gap.minutes)).toEqual([60])
  })

  it("is a fact and not a verdict (no word of advice or praise)", () => {
    const v = view(HTML_SESSIONS)
    for (const gap of v.gaps) expect(gap.label).not.toMatch(/better|should|only|keep|great|long|short|!/i)
  })

  describe("gapText", () => {
    it.each([
      [0, "0 min"],
      [1, "1 min"],
      [5, "5 min"],
      [59, "59 min"],
      [60, "1 h"],
      [61, "1 h 1 min"],
      [80, "1 h 20 min"],
      [120, "2 h"],
      [153, "2 h 33 min"],
    ])("says %i minutes as %s", (minutes, words) => {
      expect(gapText(minutes)).toBe(words)
    })

    it("rounds to whole minutes and never goes below zero", () => {
      expect(gapText(4.6)).toBe("5 min")
      expect(gapText(-3)).toBe("0 min")
    })
  })
})
