/// <reference types="node" />
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { OATH_STEPS } from "@/lib/oathApi"
import {
  OATH_FALLBACK,
  OATH_ORDERS,
  OATH_PLEDGE_AFTER,
  OATH_PLEDGE_BEFORE,
  OATH_PLEDGE_DAYS,
  OATH_WORDS,
  OUTSIDE_DONE_SHOWN_MS,
  OUTSIDE_SECONDS,
  countdownText,
  fillOathSlots,
  keepLine,
  outsideHour,
  resultLine,
} from "@/lib/oathWords"

// AB:OATH.TESTS:START
const sql = readFileSync("supabase/oath_schema.sql", "utf8")

describe("oathWords: the pledge and the fixed words", () => {
  it("keeps the number of days of the pledge in one place, and does not pin its value (the owner changes it)", () => {
    expect(OATH_PLEDGE_BEFORE).toBe("This is not an easy task. You will want to go back to how you were. Please don’t. Are you prepared for the strain of the next ")
    expect(OATH_PLEDGE_AFTER).toBe("?")
    expect(OATH_PLEDGE_DAYS).not.toBe("")
    expect(OATH_WORDS.pledgeYes).toBe("I am prepared to suffer for my wellbeing.")
    expect(OATH_WORDS.pledgeNo).toBe("I still wanna be miserable.")
  })

  it("has the four orders, of which washing the face adds to F and drinking water to W", () => {
    expect(OATH_ORDERS.map((order) => [order.key, order.adds])).toEqual([
      ["phone", null],
      ["room", null],
      ["face", "F"],
      ["water", "W"],
    ])
  })

  it("has a fixed line for each of the four steps, with no slot but the time", () => {
    for (const step of OATH_STEPS) {
      expect(OATH_FALLBACK[step]).not.toBe("")
      expect(fillOathSlots(OATH_FALLBACK[step], 7200, null)).not.toContain("{")
    }
  })
})

describe("oathWords: the slots of a message", () => {
  it("puts the time kept and the best time in words", () => {
    expect(fillOathSlots("You held on for {time}. Your best is {best_time}.", 2 * 86400 + 3 * 3600, 90000)).toBe("You held on for 2 days 3 hours. Your best is 1 day 1 hour.")
    expect(fillOathSlots("for {time} and {time}", 720, null)).toBe("for 12 minutes and 12 minutes")
  })

  it("starts a slot that opens a sentence with a capital letter", () => {
    expect(fillOathSlots("{time}. That was long.", 20, null)).toBe("Less than a minute. That was long.")
    expect(fillOathSlots("Look. {time} is gone", 20, null)).toBe("Look. Less than a minute is gone")
    expect(fillOathSlots("a mere {time}", 20, null)).toBe("a mere less than a minute")
  })

  it("writes the words in capitals inside a text that is all in capitals", () => {
    expect(fillOathSlots("{time} IS NOT NOTHING", 7200, null)).toBe("2 HOURS IS NOT NOTHING")
  })

  it("changes nothing else and never leaves a slot empty", () => {
    expect(fillOathSlots("No slot here: {other} stays.", 5, 5)).toBe("No slot here: {other} stays.")
    expect(fillOathSlots("Best {best_time} now", null, null)).toBe("Best less than a minute now")
  })

  it("is the pair of slots that the database looks for in a message", () => {
    expect(sql).toContain("position('{time}' in body)")
    expect(sql).toContain("position('{best_time}' in body)")
  })
})

describe("oathWords: the lines of the panel", () => {
  it("says how long it is after Don’t break the oath", () => {
    expect(keepLine(7200)).toBe("Good. 2 hours and counting.")
    expect(keepLine(5)).toBe("Good. Less than a minute and counting.")
  })

  it("says how long the broken run was and the best one", () => {
    expect(resultLine({ saved: true, seconds: 7200, bestSeconds: 7200, isNewBest: true })).toBe("You kept it for 2 hours. That is your best run.")
    expect(resultLine({ saved: true, seconds: 120, bestSeconds: 86400, isNewBest: false })).toBe("You kept it for 2 minutes. Best run: 1 day.")
    expect(resultLine({ saved: false, seconds: 30, bestSeconds: null, isNewBest: false })).toBe("Under a minute, so this run was not counted.")
  })
})

describe("oathWords: the hour outside", () => {
  it("is none without an end, counts down to it, says it is done for three hours, then is none again", () => {
    expect(outsideHour(null, 1000)).toEqual({ kind: "none" })
    expect(outsideHour(3600000, 0)).toEqual({ kind: "running", left: 3600 })
    expect(outsideHour(3600000, 3599001)).toEqual({ kind: "running", left: 1 })
    expect(outsideHour(3600000, 3600000)).toEqual({ kind: "done" })
    expect(outsideHour(3600000, 3600000 + OUTSIDE_DONE_SHOWN_MS - 1)).toEqual({ kind: "done" })
    expect(outsideHour(3600000, 3600000 + OUTSIDE_DONE_SHOWN_MS)).toEqual({ kind: "none" })
  })

  it("never shows more than the hour, though the two clocks differ a little", () => {
    expect(outsideHour(3601000, 0)).toEqual({ kind: "running", left: OUTSIDE_SECONDS })
    expect(countdownText(3600)).toBe("60:00")
    expect(countdownText(67)).toBe("01:07")
    expect(countdownText(-1)).toBe("00:00")
  })

  it("is the hour of the database", () => {
    expect(sql).toContain("outside_until = now() + interval '1 hour'")
  })
})
// AB:OATH.TESTS:END
