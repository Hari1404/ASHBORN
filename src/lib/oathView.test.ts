import { describe, expect, it } from "vitest"
import { OATH_ERRORS, type OathErrorKind } from "@/lib/oathApi"
import { TIME_BASE_JITTER_MS, keepTimeBase } from "@/lib/useTimer"
import { FACE_MAX, OATH_HABITS, OATH_LEVEL_DEFAULTS, SLEEP_MAX_HALF_HOURS, WATER_MAX_STEPS, habitLevel, tapBottle } from "@/lib/oathMaths"
import {
  BOTTLE_STAGGER_MS,
  CUTOFF_SIDE_WORDS,
  HABIT_NAMES,
  OATH_BASE_JITTER_MS,
  SLEEP_START_HALF_HOURS,
  bathHint,
  bathLine,
  bathSaid,
  bathSecondsText,
  bottleDelays,
  bottleFillY,
  bottleName,
  cutoffName,
  holdSecondsText,
  iconTip,
  keepOathBase,
  keptSeconds,
  keptWords,
  levelValueText,
  levelsLine,
  moveSleep,
  oathProblemText,
  oathServerNowMs,
  sleepBarPercent,
  sleepDayWords,
  sleepShown,
  statusLine,
  stopwatchText,
  stopwatchWidthEm,
} from "@/lib/oathView"

// AB:OATH.TESTS:START
describe("oathView: the time base and the seconds kept", () => {
  it("counts the server time forward from the last reading and never backwards", () => {
    const base = { serverMs: 1_000_000, localMs: 50_000 }
    expect(oathServerNowMs(base, 50_000)).toBe(1_000_000)
    expect(oathServerNowMs(base, 53_500)).toBe(1_003_500)
    expect(oathServerNowMs(base, 40_000)).toBe(1_000_000)
  })

  it("keeps the old base while the new reading differs by less than 1.5 seconds, and takes the new one from there", () => {
    const old = { serverMs: 1_000_000, localMs: 50_000 }
    expect(keepOathBase(null, old, 50_000)).toBe(old)
    const near = { serverMs: 1_001_000, localMs: 51_000 }
    expect(keepOathBase(old, near, 51_000)).toBe(old)
    const far = { serverMs: 1_000_000 + OATH_BASE_JITTER_MS + 500, localMs: 50_000 }
    expect(keepOathBase(old, far, 50_000)).toBe(far)
  })

  it("is the same rule as the Pro Timer keeps (keepTimeBase of useTimer.ts, CONNECTIONS.md C111): the same number and the same answer for every pair of readings", () => {
    expect(OATH_BASE_JITTER_MS).toBe(TIME_BASE_JITTER_MS)
    const old = { serverMs: 1_000_000, localMs: 50_000 }
    for (const gap of [-3000, -1501, -1500, -1499, -1, 0, 1, 1499, 1500, 1501, 3000]) {
      for (const later of [0, 700, 5000]) {
        const next = { serverMs: old.serverMs + later + gap, localMs: old.localMs + later }
        const now = old.localMs + later + 200
        expect(keepOathBase(old, next, now)).toBe(keepTimeBase(old, next, now) === old ? old : next)
      }
    }
    expect(keepOathBase(null, old, 1)).toBe(keepTimeBase(null, old, 1))
  })

  it("works out whole seconds from the start to the server time, never below 0, and 0 without a run", () => {
    expect(keptSeconds(null, 5_000_000)).toBe(0)
    expect(keptSeconds(1_000_000, 1_000_999)).toBe(0)
    expect(keptSeconds(1_000_000, 1_001_000)).toBe(1)
    expect(keptSeconds(1_000_000, 1_000_000 + 7503 * 1000 + 999)).toBe(7503)
    expect(keptSeconds(2_000_000, 1_000_000)).toBe(0)
  })
})

describe("oathView: the stopwatch and the words", () => {
  it("writes the stopwatch as days, hours, minutes and seconds (DD:HH:MM:SS)", () => {
    expect(stopwatchText(0)).toBe("00:00:00:00")
    expect(stopwatchText(59)).toBe("00:00:00:59")
    expect(stopwatchText(3661)).toBe("00:01:01:01")
    expect(stopwatchText(86399)).toBe("00:23:59:59")
    expect(stopwatchText(86400)).toBe("01:00:00:00")
    expect(stopwatchText(2 * 86400 + 3 * 3600 + 4 * 60 + 5)).toBe("02:03:04:05")
    expect(stopwatchText(-5)).toBe("00:00:00:00")
    expect(stopwatchText(61.9)).toBe("00:00:01:01")
  })

  it("keeps counting days past 99, into the hundreds and beyond", () => {
    expect(stopwatchText(99 * 86400 + 86399)).toBe("99:23:59:59")
    expect(stopwatchText(100 * 86400)).toBe("100:00:00:00")
    expect(stopwatchText(365 * 86400 + 23 * 3600 + 59 * 60 + 59)).toBe("365:23:59:59")
    expect(stopwatchText(999 * 86400 + 1)).toBe("999:00:00:01")
    expect(stopwatchText(1000 * 86400)).toBe("1000:00:00:00")
  })

  it("says how wide the stopwatch is in em (digits 0.6, colons 0.3, a little room), so the css can shrink it for a narrow phone", () => {
    expect(stopwatchWidthEm("00:00:00:00")).toBe(5.8)
    expect(stopwatchWidthEm("100:00:00:00")).toBe(6.4)
    expect(stopwatchWidthEm("1000:00:00:00")).toBe(7)
    expect(stopwatchWidthEm(stopwatchText(0))).toBe(5.8)
    expect(stopwatchWidthEm(stopwatchText(365 * 86400))).toBe(6.4)
  })

  it("says the time kept in words, as the reference page does", () => {
    expect(keptWords(0)).toBe("less than a minute")
    expect(keptWords(59)).toBe("less than a minute")
    expect(keptWords(60)).toBe("1 minute")
    expect(keptWords(12 * 60 + 30)).toBe("12 minutes")
    expect(keptWords(3600)).toBe("1 hour")
    expect(keptWords(7 * 3600 + 1800)).toBe("7 hours")
    expect(keptWords(86400)).toBe("1 day")
    expect(keptWords(2 * 86400)).toBe("2 days")
    expect(keptWords(2 * 86400 + 3 * 3600)).toBe("2 days 3 hours")
    expect(keptWords(86400 + 3600)).toBe("1 day 1 hour")
  })

  it("has a line under the title for a kept oath, a best run and a first time", () => {
    expect(statusLine(true, 7 * 3600, null)).toBe("Kept for 7 hours")
    expect(statusLine(false, 0, 183600)).toBe("Not taken. Best run: 2 days 3 hours")
    expect(statusLine(false, 0, null)).toBe("Not taken yet")
    expect(statusLine(false, 0, 0)).toBe("Not taken yet")
  })

  it("has a label for the icon that says how long the oath is kept", () => {
    expect(iconTip(false, 0)).toBe("The Oath")
    expect(iconTip(true, 2 * 86400)).toBe("Oath kept 2 days")
  })
})

describe("oathView: the bottles", () => {
  it("puts the water of a bottle at 35 when empty and 0 when full, in four equal steps of 8.25", () => {
    expect([0, 1, 2, 3, 4].map(bottleFillY)).toEqual([35, 24.75, 16.5, 8.25, 0])
    expect(bottleFillY(-3)).toBe(35)
    expect(bottleFillY(9)).toBe(0)
  })

  it("names a bottle for a screen reader with its ml", () => {
    expect(bottleName(0, 1)).toBe("Bottle 1, 0 of 800 ml")
    expect(bottleName(6, 2)).toBe("Bottle 2, 400 of 800 ml")
    expect(bottleName(WATER_MAX_STEPS, 3)).toBe("Bottle 3, 800 of 800 ml")
  })

  it("staggers bottles that change together: a fill goes from the first bottle up, an emptying from the last bottle down", () => {
    // Third bottle from empty: the first two fill, then the third lifts one level.
    expect(bottleDelays(0, tapBottle(0, 3))).toEqual([0, BOTTLE_STAGGER_MS, 2 * BOTTLE_STAGGER_MS])
    // One bottle changes: no delay.
    expect(bottleDelays(0, tapBottle(0, 1))).toEqual([0, 0, 0])
    // A full bottle further back drops the ones after it: the last goes first.
    expect(bottleDelays(12, tapBottle(12, 1))).toEqual([0, BOTTLE_STAGGER_MS, 0])
    // Nothing changes: nothing waits.
    expect(bottleDelays(5, 5)).toEqual([0, 0, 0])
  })
})

describe("oathView: sleep", () => {
  it("sets the usual 7 hours on the first tap, whichever way, and moves by half an hour after that", () => {
    expect(SLEEP_START_HALF_HOURS).toBe(14)
    expect(moveSleep(null, 1)).toBe(14)
    expect(moveSleep(null, -1)).toBe(14)
    expect(moveSleep(14, 1)).toBe(15)
    expect(moveSleep(14, -1)).toBe(13)
  })

  it("stops at 0 and at 14 hours", () => {
    expect(moveSleep(0, -1)).toBe(0)
    expect(moveSleep(28, 1)).toBe(28)
  })

  it("says which day the sleep is for: yesterday and its date, from the day the database sent", () => {
    expect(sleepDayWords("2026-12-18")).toBe("yesterday, 18 Dec")
    expect(sleepDayWords("2026-03-01")).toBe("yesterday, 1 Mar")
    expect(sleepDayWords("2026-12-31")).toBe("yesterday, 31 Dec")
  })

  it("says just yesterday before the first reading or when the day cannot be read", () => {
    expect(sleepDayWords(null)).toBe("yesterday")
    expect(sleepDayWords("18 December")).toBe("yesterday")
    expect(sleepDayWords("2026-13-18")).toBe("yesterday")
    expect(sleepDayWords("2026-00-18")).toBe("yesterday")
  })

  it("shows hours, or Not set, and fills the bar up to 12 hours", () => {
    expect(sleepShown(null)).toBe("Not set")
    expect(sleepShown(14)).toBe("7 h")
    expect(sleepShown(15)).toBe("7.5 h")
    expect(sleepBarPercent(null)).toBe(0)
    expect(sleepBarPercent(0)).toBe(0)
    expect(sleepBarPercent(14)).toBe(58)
    expect(sleepBarPercent(24)).toBe(100)
    expect(sleepBarPercent(28)).toBe(100)
  })
})

describe("oathView: what the panel says about a problem", () => {
  const kinds: OathErrorKind[] = [...OATH_ERRORS, "NO_CONNECTION", "BAD_REPLY", "NOT_READY", "UNKNOWN"]

  it("has plain words for every kind of error, and never shows an error name", () => {
    for (const kind of kinds) {
      const text = oathProblemText(kind)
      expect(text.length).toBeGreaterThan(8)
      expect(text).not.toMatch(/[A-Z]{3,}_[A-Z]/)
    }
  })

  it("says No connection in the same words as the Pro Timer", () => {
    expect(oathProblemText("NO_CONNECTION")).toBe("No connection. Waiting to reconnect.")
  })
})
describe("oathView: the words of the bath", () => {
  it("says times today under the words of the face count, and bathed today once the day is marked", () => {
    expect(bathLine(false)).toBe("times today")
    expect(bathLine(true)).toBe("bathed today")
  })

  it("says the seconds of a hold the way a person says them", () => {
    expect(holdSecondsText(2000)).toBe("2")
    expect(holdSecondsText(3000)).toBe("3")
    expect(holdSecondsText(4000)).toBe("4")
    expect(holdSecondsText(2500)).toBe("2.5")
    expect(holdSecondsText(3040)).toBe("3")
  })

  it("tells a screen reader what the hold does, and what it did", () => {
    expect(bathHint(3000, false)).toBe("Press and hold for 3 seconds to mark today as bathed")
    expect(bathHint(4000, true)).toBe("Press and hold for 4 seconds to take the bath mark off today")
    expect(bathSaid(true)).toBe("Today is marked as bathed.")
    expect(bathSaid(false)).toBe("Today is no longer marked as bathed.")
  })
})

describe("the words of the sheet Habit levels", () => {
  it("shows a cut-off in the unit people think in: hours, ml and times", () => {
    expect(levelValueText("sleep", 10)).toBe("5 h")
    expect(levelValueText("sleep", 15)).toBe("7.5 h")
    expect(levelValueText("sleep", SLEEP_MAX_HALF_HOURS)).toBe("14 h")
    expect(levelValueText("water", 6)).toBe("1200 ml")
    expect(levelValueText("water", WATER_MAX_STEPS)).toBe("2400 ml")
    expect(levelValueText("face", 1)).toBe("1 time")
    expect(levelValueText("face", 2)).toBe("2 times")
    expect(levelValueText("face", FACE_MAX)).toBe("30 times")
  })

  it("names the habits and the two sides of a cut-off", () => {
    expect(HABIT_NAMES).toEqual({ sleep: "Sleep", water: "Water", face: "Face washes" })
    expect(CUTOFF_SIDE_WORDS).toEqual({ mediocreFrom: "Mediocre from", goodFrom: "Good from" })
    expect(cutoffName("sleep", "mediocreFrom")).toBe("Sleep, mediocre from")
    expect(cutoffName("face", "goodFrom")).toBe("Face washes, good from")
  })

  it("says the three ranges of the starting numbers in words", () => {
    expect(levelsLine("sleep", OATH_LEVEL_DEFAULTS.sleep)).toBe("Low under 5 h. Mediocre 5 h to under 7 h. Good 7 h and more.")
    expect(levelsLine("water", OATH_LEVEL_DEFAULTS.water)).toBe("Low under 1200 ml. Mediocre 1200 ml to under 2000 ml. Good 2000 ml and more.")
    expect(levelsLine("face", OATH_LEVEL_DEFAULTS.face)).toBe("Low under 2 times. Mediocre 2 times to under 3 times. Good 3 times and more.")
  })

  it("follows the numbers it is given", () => {
    expect(levelsLine("sleep", { mediocreFrom: 11, goodFrom: 15 })).toBe("Low under 5.5 h. Mediocre 5.5 h to under 7.5 h. Good 7.5 h and more.")
    expect(levelsLine("face", { mediocreFrom: 1, goodFrom: 2 })).toBe("Low under 1 time. Mediocre 1 time to under 2 times. Good 2 times and more.")
  })

  it("agrees with habitLevel at every edge of the words: low under the first number, mediocre up to under the second, good from it", () => {
    for (const habit of OATH_HABITS) {
      const cutoffs = OATH_LEVEL_DEFAULTS[habit]
      expect(habitLevel(cutoffs.mediocreFrom - 1, cutoffs)).toBe("low")
      expect(habitLevel(cutoffs.mediocreFrom, cutoffs)).toBe("mediocre")
      expect(habitLevel(cutoffs.goodFrom - 1, cutoffs)).toBe("mediocre")
      expect(habitLevel(cutoffs.goodFrom, cutoffs)).toBe("good")
    }
  })

  it("says the seconds of the bath hold", () => {
    expect(bathSecondsText(2)).toBe("2 s")
    expect(bathSecondsText(4)).toBe("4 s")
  })
})
// AB:OATH.TESTS:END
