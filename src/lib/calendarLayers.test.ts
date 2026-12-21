import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { CALENDAR_CONDITION_LOOK, CALENDAR_LAYERS, YEAR_LAYERS, YEAR_SENTENCE, YEAR_WORDS, conditionVarName, studyLine, yearConditionOf, type CalendarBadge, type CalendarContext, type CalendarLayer } from "@/lib/calendarLayers"
import { NO_CALENDAR_DATA, NO_FLOOR_INDEX, floorIndexOf, type CalendarData, type CalendarOathDay, type CalendarOathRun, type CalendarStudy } from "@/lib/calendarRules"
import { createFloorsState, type DayResult, type FloorsState } from "@/lib/floorsRules"
import { OVERVIEW_CONDITIONS, type OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.TESTS:START
// Tests of the layers of the Calendar (src/lib/calendarLayers.ts, DECISIONS_CALENDAR.md section 8, CONNECTIONS.md C118): the walk over the whole registry that finds a broken layer, the words of the three layers that exist and of the layers of the Year, and the ties between what the layers can give and what calendar.css draws.
const TODAY = "2026-12-20"
const SEVEN = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
]

function dataWith(parts: { study?: Record<string, CalendarStudy>; oath?: Record<string, CalendarOathDay>; oathRuns?: CalendarOathRun[]; settings?: CalendarData["settings"] }): CalendarData {
  return { ...NO_CALENDAR_DATA, from: "2026-11-30", to: "2027-01-03", study: new Map(Object.entries(parts.study ?? {})), oath: new Map(Object.entries(parts.oath ?? {})), oathRuns: parts.oathRuns ?? [], settings: parts.settings ?? null }
}
function ctx(data: CalendarData, floors = NO_FLOOR_INDEX): CalendarContext {
  return { data, floors, today: TODAY }
}
function oathDay(over: Partial<CalendarOathDay> = {}): CalendarOathDay {
  return { water: 6, sleepHalfHours: 12, face: 2, bathed: false, ...over }
}
function result(date: string, status: DayResult["status"]): DayResult {
  return { date, score: 70, sessions: 1, formulaVersion: 1, status, floor: 1, attemptId: 1 }
}
function floorsWith(results: DayResult[]) {
  const state: FloorsState = { ...createFloorsState(SEVEN, "2026-12-01", 1), results }
  return floorIndexOf(state)
}

// A day for every shape a layer has to cope with: the past, today, the future, a day before Floors, a day far away.
const DAYS = ["2020-01-01", "2026-11-30", "2026-12-01", "2026-12-10", "2026-12-19", TODAY, "2026-12-21", "2027-01-03", "2099-12-31"]

describe("the registry of layers", () => {
  it("has the Oath, the habits and the floor, in that order, and only the habits on at first", () => {
    expect(CALENDAR_LAYERS.map((layer) => layer.id)).toEqual(["oath", "habits", "floor"])
    expect(CALENDAR_LAYERS.filter((layer) => layer.onAtFirst).map((layer) => layer.id)).toEqual(["habits"])
  })

  it("gives every layer a different id of lower case letters and digits, a label and a first state", () => {
    const ids = new Set<string>()
    for (const layer of CALENDAR_LAYERS) {
      expect(layer.id).toMatch(/^[a-z0-9]+$/)
      expect(ids.has(layer.id)).toBe(false)
      ids.add(layer.id)
      expect(layer.label.trim()).not.toBe("")
      expect(typeof layer.onAtFirst).toBe("boolean")
      expect(typeof layer.badges).toBe("function")
      expect(typeof layer.lines).toBe("function")
    }
  })

  // The same data in every shape a day can be in, with Floors known and not known.
  const FULL = ctx(
    dataWith({
      study: { "2026-12-10": { minutes: 95, sessions: 2 }, [TODAY]: { minutes: 10, sessions: 1 } },
      oath: { "2026-12-10": oathDay({ bathed: true }), "2026-12-19": oathDay({ sleepHalfHours: null, water: 0, face: 0 }), [TODAY]: oathDay({ water: 12, face: 9 }), "2026-12-21": oathDay() },
      oathRuns: [{ startedDay: "2026-12-01", endedDay: "2026-12-12" }, { startedDay: "2026-12-14", endedDay: null }],
    }),
    floorsWith([result("2026-12-01", "hit"), result("2026-12-10", "skip"), result("2026-12-19", "miss")]),
  )
  const EMPTY = ctx(NO_CALENDAR_DATA)

  it("walks every layer over every kind of day without a throw, and every badge and line is whole", () => {
    for (const layer of CALENDAR_LAYERS) {
      for (const context of [FULL, EMPTY]) {
        for (const day of DAYS) {
          const badges = layer.badges(day, context)
          const lines = layer.lines(day, context)
          expect(Array.isArray(badges)).toBe(true)
          expect(Array.isArray(lines)).toBe(true)
          for (const badge of badges) {
            expect(badge.key).not.toBe("")
            // the glyph is the text of a badge whose icon the screen does not draw; a badge with an icon may have none (the broken Oath is only the red cross)
            if (badge.icon === undefined) expect(badge.glyph).not.toBe("")
            expect(badge.tone).not.toBe("")
            expect(badge.text.trim()).not.toBe("")
            expect(typeof badge.ring).toBe("boolean")
          }
          for (const line of lines) expect(line.trim()).not.toBe("")
        }
      }
    }
  })

  it("never repeats a badge key on one day, not even between two layers (the tile uses it as the key of the badge)", () => {
    for (const day of DAYS) {
      const keys = CALENDAR_LAYERS.flatMap((layer) => layer.badges(day, FULL)).map((badge) => badge.key)
      expect(new Set(keys).size).toBe(keys.length)
    }
  })

  it("gives nothing to a day in the future, from any layer", () => {
    for (const layer of CALENDAR_LAYERS) {
      for (const day of ["2026-12-21", "2027-01-03", "2099-12-31"]) {
        expect(layer.badges(day, FULL)).toEqual([])
        expect(layer.lines(day, FULL)).toEqual([])
      }
    }
  })

  it("gives nothing for a day it knows nothing about", () => {
    for (const layer of CALENDAR_LAYERS) {
      for (const day of DAYS) {
        expect(layer.badges(day, EMPTY)).toEqual([])
        expect(layer.lines(day, EMPTY)).toEqual([])
      }
    }
  })

  it("draws a layer that was added later, with no change to the code that draws (a layer is one object)", () => {
    const books: CalendarLayer = {
      id: "books",
      label: "Books",
      onAtFirst: false,
      badges: (day) => (day === "2026-12-10" ? [{ key: "books", glyph: "B", tone: "good", ring: false, text: "books read" }] : []),
      lines: (day) => (day === "2026-12-10" ? ["Read 30 pages"] : []),
    }
    const list = [...CALENDAR_LAYERS, books]
    expect(new Set(list.map((layer) => layer.id)).size).toBe(list.length)
    expect(list.flatMap((layer) => layer.badges("2026-12-10", FULL)).map((badge) => badge.key)).toContain("books")
    expect(list.flatMap((layer) => layer.lines("2026-12-10", FULL))).toContain("Read 30 pages")
  })
})

describe("the habits layer", () => {
  const habits = CALENDAR_LAYERS.find((layer) => layer.id === "habits")
  if (habits === undefined) throw new Error("no habits layer")
  const keysOf = (badges: CalendarBadge[]) => badges.map((badge) => badge.key)

  it("is on when the Calendar opens", () => {
    expect(habits.onAtFirst).toBe(true)
    expect(habits.label).toBe("Habits")
  })

  it("gives sleep, water and face washes a badge with the level as the tone", () => {
    const badges = habits.badges("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ sleepHalfHours: 9, water: 6, face: 3 }) } })))
    expect(badges.map((badge) => [badge.key, badge.icon, badge.glyph, badge.tone, badge.ring])).toEqual([
      ["sleep", "sleep", "S", "low", false],
      ["water", "water", "W", "mediocre", false],
      ["face", "face", "F", "good", false],
    ])
    expect(badges.map((badge) => badge.text)).toEqual(["sleep low", "water mediocre", "face washes good"])
  })

  it("puts the ring on the face badge for a bathed day, and only there, with the words for it", () => {
    const badges = habits.badges("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ bathed: true }) } })))
    expect(badges.filter((badge) => badge.ring).map((badge) => badge.key)).toEqual(["face"])
    expect(badges.find((badge) => badge.key === "face")?.text).toBe("face washes mediocre, bathed")
  })

  it("draws no sleep badge while the sleep was never entered", () => {
    const badges = habits.badges("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ sleepHalfHours: null }) } })))
    expect(keysOf(badges)).toEqual(["water", "face"])
  })

  it("gives 0 water and 0 face washes a low badge", () => {
    const badges = habits.badges("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ water: 0, face: 0 }) } })))
    expect(badges.find((badge) => badge.key === "water")?.tone).toBe("low")
    expect(badges.find((badge) => badge.key === "face")?.tone).toBe("low")
  })

  it("judges by the saved settings, so a change of a cut-off changes the past", () => {
    const day = { "2026-12-10": oathDay({ water: 6 }) }
    const water = (settings: CalendarData["settings"]) => habits.badges("2026-12-10", ctx(dataWith({ oath: day, settings }))).find((badge) => badge.key === "water")?.tone
    expect(water(null)).toBe("mediocre")
    expect(water({ levels: { sleep: { mediocreFrom: 10, goodFrom: 14 }, water: { mediocreFrom: 2, goodFrom: 5 }, face: { mediocreFrom: 2, goodFrom: 3 } }, bathHoldSeconds: 3 })).toBe("good")
    expect(water({ levels: { sleep: { mediocreFrom: 10, goodFrom: 14 }, water: { mediocreFrom: 7, goodFrom: 9 }, face: { mediocreFrom: 2, goodFrom: 3 } }, bathHoldSeconds: 3 })).toBe("low")
  })

  it("says the three habits in words on the day card", () => {
    const lines = habits.lines("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ sleepHalfHours: 13, water: 6, face: 2, bathed: true }) } })))
    expect(lines).toEqual(["Sleep 6.5 h, mediocre", "Water 1200 ml, mediocre", "Face washes 2, mediocre, bathed"])
  })

  it("says Not entered for a sleep that was not entered, and an amount for a day with no water (not the size of the bottles)", () => {
    const lines = habits.lines("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ sleepHalfHours: null, water: 0, face: 0 }) } })))
    expect(lines).toEqual(["Sleep: not entered", "Water 0 ml, low", "Face washes 0, low"])
    expect(lines.join(" ")).not.toMatch(/bottles/)
  })

  it("says the water in ml, 200 for every step", () => {
    const water = (steps: number) => habits.lines("2026-12-10", ctx(dataWith({ oath: { "2026-12-10": oathDay({ water: steps }) } })))[1]
    expect(water(1)).toMatch(/^Water 200 ml/)
    expect(water(12)).toMatch(/^Water 2400 ml/)
    expect(water(30)).toMatch(/^Water 6000 ml/)
  })
})

describe("the floor layer", () => {
  const floor = CALENDAR_LAYERS.find((layer) => layer.id === "floor")
  if (floor === undefined) throw new Error("no floor layer")
  const index = floorsWith([result("2026-12-01", "hit"), result("2026-12-02", "skip"), result("2026-12-03", "miss"), result("2026-12-04", "not_judged")])
  const context = ctx(NO_CALENDAR_DATA, index)

  it("is off when the Calendar opens (the Month shows one layer at a time)", () => {
    expect(floor.onAtFirst).toBe(false)
    expect(floor.label).toBe("Floors")
  })

  it("gives the verdict of the day as the tone, and the floor number as the glyph", () => {
    const tones = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].map((day) => {
      const badge = floor.badges(day, context)[0]
      return [badge?.tone, badge?.glyph, badge?.icon, badge?.key]
    })
    expect(tones).toEqual([
      ["hit", "1", "floor", "floor"],
      ["skip", "1", "skip", "floor"],
      ["miss", "1", "miss", "floor"],
      ["rest", "1", "floor", "floor"],
      ["open", "1", "floor", "floor"],
    ])
  })

  it("says the verdict in words, on the badge and on the card", () => {
    const words = (day: string) => [floor.badges(day, context)[0]?.text, floor.lines(day, context)[0]]
    expect(words("2026-12-01")).toEqual(["floor 1, hit", "Floor 1, day 1, hit"])
    expect(words("2026-12-02")).toEqual(["floor 1, skip used", "Floor 1, day 2, skip used"])
    expect(words("2026-12-03")).toEqual(["floor 1, broken, the attempt ended", "Floor 1, day 3, broken, the attempt ended: back to day 1"])
    expect(words("2026-12-04")).toEqual(["floor 1, not judged", "Floor 1, not judged"])
    expect(words("2026-12-05")).toEqual(["floor 1, not judged yet", "Floor 1, not judged yet"])
  })

  it("says nothing before Floors started and while it was never started", () => {
    expect(floor.badges("2026-11-30", context)).toEqual([])
    expect(floor.lines("2026-11-30", context)).toEqual([])
    expect(floor.badges("2026-12-10", ctx(NO_CALENDAR_DATA, NO_FLOOR_INDEX))).toEqual([])
  })
})

describe("the condition look", () => {
  it("has a look for every condition of the Overview, each with a pattern of its own so that colour is never the only sign", () => {
    expect(Object.keys(CALENDAR_CONDITION_LOOK).sort()).toEqual([...OVERVIEW_CONDITIONS].sort())
    const patterns = OVERVIEW_CONDITIONS.map((condition) => CALENDAR_CONDITION_LOOK[condition].pattern)
    expect(new Set(patterns).size).toBe(patterns.length)
    expect(CALENDAR_CONDITION_LOOK.good.pattern).toBe("solid")
    expect(CALENDAR_CONDITION_LOOK.okay.pattern).toBe("dashes")
    expect(CALENDAR_CONDITION_LOOK.notEnough.pattern).toBe("dots")
    expect(CALENDAR_CONDITION_LOOK.unknown.pattern).toBe("none")
  })

  it("has words for the conditions", () => {
    expect(CALENDAR_CONDITION_LOOK.good.word).toBe("Good")
    expect(CALENDAR_CONDITION_LOOK.okay.word).toBe("Okay")
    expect(CALENDAR_CONDITION_LOOK.notEnough.word).toBe("Not enough")
    expect(CALENDAR_CONDITION_LOOK.unknown.word).toBe("No study")
  })

  it("writes a condition as a css name in lower case with a dash, for every condition", () => {
    expect(conditionVarName("good")).toBe("good")
    expect(conditionVarName("notEnough")).toBe("not-enough")
    for (const condition of OVERVIEW_CONDITIONS) expect(conditionVarName(condition)).toMatch(/^[a-z]+(-[a-z]+)*$/)
    const names = OVERVIEW_CONDITIONS.map(conditionVarName)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe("studyLine", () => {
  const context = ctx(dataWith({ study: { "2026-12-10": { minutes: 95, sessions: 2 }, "2026-12-11": { minutes: 30, sessions: 1 }, "2026-12-12": { minutes: 0, sessions: 0 } } }))

  it("says nothing of a day in the future, nor when the day has no condition", () => {
    expect(studyLine("2026-12-21", context, "good")).toBe("")
    expect(studyLine("2026-12-10", context, null)).toBe("")
  })

  it("says No study for a day with no study, and for a day with 0 minutes", () => {
    expect(studyLine("2026-12-05", context, "unknown")).toBe("No study")
    expect(studyLine("2026-12-12", context, "unknown")).toBe("No study")
  })

  it("says the time, the sessions and the condition", () => {
    expect(studyLine("2026-12-10", context, "good")).toBe("Study 1 h 35 min in 2 sessions \u00b7 Good")
    expect(studyLine("2026-12-11", context, "okay")).toBe("Study 30 min in 1 session \u00b7 Okay")
    expect(studyLine("2026-12-11", context, "notEnough")).toBe("Study 30 min in 1 session \u00b7 Not enough")
  })
})

describe("the css knows what the layers give (calendar.css)", () => {
  // The css without its comments (it is read as a file: vitest gives an empty text for a css import).
  const css = readFileSync("src/calendar.css", "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "")

  it("draws every tone of every badge that the layers can give", () => {
    const tones = new Set<string>()
    const levels = [
      oathDay({ sleepHalfHours: 4, water: 1, face: 0 }),
      oathDay({ sleepHalfHours: 11, water: 7, face: 2 }),
      oathDay({ sleepHalfHours: 16, water: 11, face: 5 }),
    ]
    const oath = Object.fromEntries(levels.map((level, i) => ["2026-12-0" + String(i + 1), level]))
    const floors = floorsWith([result("2026-12-01", "hit"), result("2026-12-02", "skip"), result("2026-12-03", "miss"), result("2026-12-04", "not_judged")])
    const context = ctx(dataWith({ oath, oathRuns: [{ startedDay: "2026-12-01", endedDay: "2026-12-03" }] }), floors)
    for (const layer of CALENDAR_LAYERS) for (const day of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]) for (const badge of layer.badges(day, context)) tones.add(badge.tone)
    expect([...tones].sort()).toEqual(["good", "hit", "low", "mediocre", "miss", "oath", "open", "rest", "skip"])
    for (const tone of tones) expect(css).toContain('.ab-cal-bd[data-tone="' + tone + '"]')
    expect(css).toContain('.ab-cal-bd[data-ring="on"]')
  })

  it("tints a day for good, okay and notEnough, and draws the three patterns", () => {
    for (const condition of ["good", "okay", "notEnough"]) expect(css).toContain('.ab-cal-day[data-condition="' + condition + '"]')
    expect(css).toContain('.ab-cal-day[data-pattern="dashes"]::after')
    expect(css).toContain('.ab-cal-day[data-pattern="dots"]::after')
    expect(css).toContain('.ab-cal-sq[data-pattern="dashes"]')
    expect(css).toContain('.ab-cal-sq[data-pattern="dots"]')
  })

  it("defines the colour of every condition under the name the screen writes (conditionVarName)", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const name = "--ab-cal-c-" + conditionVarName(condition)
      expect(css).toContain(name + ":")
      expect(css).toContain("var(" + name)
    }
    // no capital letter in a name of a variable of the Calendar
    for (const match of css.matchAll(/--ab-cal-[A-Za-z0-9-]+/g)) expect(match[0]).not.toMatch(/[A-Z]/)
  })

  it("has the phone layout under 700 px (four tiles to a row, the weekday on every tile) and a way for less motion", () => {
    expect(css).toContain("@media (max-width: 699px)")
    expect(css).toMatch(/\.ab-cal-weeks\s*\{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/)
    expect(css).toMatch(/\.ab-cal-hd,\s*\.ab-cal-pad\s*\{\s*display: none;/)
    expect(css).toContain("@media (prefers-reduced-motion: reduce)")
  })

  it("has no blur, no backdrop filter and no animation but the two of the highlight (DECISIONS_CALENDAR.md sections 5 and 14)", () => {
    expect(css).not.toMatch(/backdrop-filter|filter\s*:\s*blur|will-change/)
    expect([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1])).toEqual(["ab-cal-arrive", "ab-cal-rise"])
    expect([...css.matchAll(/animation\s*:\s*([\w-]+)/g)].map((m) => m[1]).filter((name) => name !== "none")).toEqual(["ab-cal-arrive", "ab-cal-rise"])
  })

  it("shows every condition in the legend with the same look as the tiles", () => {
    for (const condition of OVERVIEW_CONDITIONS as readonly OverviewCondition[]) {
      if (condition !== "unknown") expect(css).toContain('.ab-cal-key[data-condition="' + condition + '"]')
    }
    expect(css).toContain('.ab-cal-key[data-pattern="dashes"] i')
    expect(css).toContain('.ab-cal-key[data-pattern="dots"] i')
  })
})
describe("the Oath layer", () => {
  const oath = CALENDAR_LAYERS.find((layer) => layer.id === "oath")
  if (oath === undefined) throw new Error("no Oath layer")
  const runs = [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }, { startedDay: "2026-12-07", endedDay: null }]
  const context = ctx(dataWith({ oathRuns: runs }))

  it("has its words and is off when the Calendar opens", () => {
    expect(oath.label).toBe("Oath")
    expect(oath.onAtFirst).toBe(false)
  })

  it("gives a kept day the day of its run, and the day a run ended a red cross", () => {
    expect(oath.badges("2026-12-03", context)).toEqual([{ key: "oath", icon: "oath", glyph: "3", tone: "oath", ring: false, text: "oath kept, day 3" }])
    expect(oath.badges("2026-12-05", context)).toEqual([{ key: "oath", icon: "miss", glyph: "", tone: "miss", ring: false, text: "oath broken" }])
    expect(oath.badges("2026-12-06", context)).toEqual([])
  })

  it("says kept, broken and not taken in words on the card", () => {
    expect(oath.lines("2026-12-03", context)).toEqual(["Oath kept, day 3"])
    expect(oath.lines("2026-12-05", context)).toEqual(["Oath broken, the count starts again"])
    expect(oath.lines("2026-12-06", context)).toEqual(["Oath: not taken"])
  })

  it("does not tell a person who has no run in the range that the Oath was not taken", () => {
    expect(oath.lines("2026-12-06", ctx(NO_CALENDAR_DATA))).toEqual([])
  })
})

describe("the layers of the Year", () => {
  const context = ctx(
    dataWith({
      oath: { "2026-12-10": oathDay({ water: 12, sleepHalfHours: 16, face: 5 }), "2026-12-11": oathDay({ water: 12, sleepHalfHours: 4, face: 5 }), "2026-12-12": oathDay({ water: 0, sleepHalfHours: 2, face: 0 }) },
      oathRuns: [{ startedDay: "2026-12-01", endedDay: "2026-12-05" }],
    }),
    floorsWith([result("2026-12-01", "hit"), result("2026-12-02", "skip"), result("2026-12-03", "miss"), result("2026-12-04", "not_judged")]),
  )

  it("has the colour of the day first, then the Oath, the habits and the floors", () => {
    expect(YEAR_LAYERS.map((layer) => layer.id)).toEqual(["study", "oath", "habits", "floor"])
    expect(YEAR_SENTENCE.study).toBe("")
    for (const id of ["oath", "habits", "floor"] as const) {
      expect(YEAR_SENTENCE[id]).not.toBe("")
      for (const condition of OVERVIEW_CONDITIONS) expect(YEAR_WORDS[id][condition].trim()).not.toBe("")
    }
  })

  it("keeps the study condition it is given, and says nothing for a day to come", () => {
    expect(yearConditionOf("study", "2026-12-10", context, "okay")).toBe("okay")
    for (const id of YEAR_LAYERS.map((layer) => layer.id)) expect(yearConditionOf(id, "2026-12-21", context, null)).toBeNull()
  })

  it("shows the Oath as kept (good), broken (not enough) or nothing", () => {
    expect(yearConditionOf("oath", "2026-12-03", context, null)).toBe("good")
    expect(yearConditionOf("oath", "2026-12-05", context, null)).toBe("notEnough")
    expect(yearConditionOf("oath", "2026-12-08", context, null)).toBe("unknown")
  })

  it("shows the habits as all good, some good, none good, or nothing entered", () => {
    expect(yearConditionOf("habits", "2026-12-10", context, null)).toBe("good")
    expect(yearConditionOf("habits", "2026-12-11", context, null)).toBe("okay")
    expect(yearConditionOf("habits", "2026-12-12", context, null)).toBe("notEnough")
    expect(yearConditionOf("habits", "2026-12-09", context, null)).toBe("unknown")
  })

  it("shows Floors as hit (good), skip (okay), missed (not enough), and nothing for a day with no verdict", () => {
    expect(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"].map((day) => yearConditionOf("floor", day, context, null))).toEqual(["good", "okay", "notEnough", "unknown", "unknown"])
  })
})
// AB:CALENDAR.TESTS:END
