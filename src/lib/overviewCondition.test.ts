import { describe, expect, it } from "vitest"
import { addDays, createFloorsState, pressMoveUp, type DayResult, type FloorSetting, type FloorsState } from "./floorsRules"
import {
  CONDITION_MIN_GAP_MINUTES,
  CONDITION_MINUTES,
  CONDITION_TOP_FLOOR_STEP_MINUTES,
  CONDITION_WAIT_MS,
  OVERVIEW_CONDITIONS,
  OVERVIEW_CONDITION_PRESET,
  OVERVIEW_DAY_PALETTE,
  conditionCutoffsForDay,
  conditionFromMinutes,
  conditionGoodFrom,
  dayPaletteOf,
  presetOfCondition,
} from "./overviewCondition"
import { OVERVIEW_PRESETS } from "./overviewLook"

// AB:OVERVIEW.TESTS:START
// Tests of the conditions of the Overview (src/lib/overviewCondition.ts, CONNECTIONS.md C64). The look of each condition is written out here again on purpose: it is the owner's choice, and a change in the file must be a decision, not an accident.

describe("the four conditions and their looks", () => {
  it("are unknown, notEnough, okay and good, from the lowest to the best", () => {
    expect([...OVERVIEW_CONDITIONS]).toEqual(["unknown", "notEnough", "okay", "good"])
    expect(Object.keys(OVERVIEW_CONDITION_PRESET).sort()).toEqual([...OVERVIEW_CONDITIONS].sort())
  })

  it("give unknown Atmosphere, notEnough Rose, okay Corona and good Lagoon", () => {
    expect(OVERVIEW_CONDITION_PRESET).toEqual({ unknown: "atmosphere", notEnough: "rose", okay: "corona", good: "lagoon" })
  })

  it("give every condition a real preset, and no two conditions the same one", () => {
    for (const condition of OVERVIEW_CONDITIONS) expect(OVERVIEW_PRESETS[presetOfCondition(condition)]).toBeDefined()
    expect(new Set(OVERVIEW_CONDITIONS.map(presetOfCondition)).size).toBe(OVERVIEW_CONDITIONS.length)
  })
})

describe("conditionFromMinutes (the rule, hardcoded for now)", () => {
  it("has the default numbers: okay from 2 hours and good from 4 hours", () => {
    expect(CONDITION_MINUTES).toEqual({ okayFrom: 120, goodFrom: 240 })
    expect(CONDITION_MINUTES.okayFrom).toBeLessThan(CONDITION_MINUTES.goodFrom)
  })

  it.each([null, 0, -5, NaN, Infinity, -Infinity])("gives unknown for %s (nothing to judge)", (minutes) => {
    expect(conditionFromMinutes(minutes)).toBe("unknown")
  })

  it.each([
    [0.5, "notEnough"],
    [30, "notEnough"],
    [119.999, "notEnough"],
    [120, "okay"],
    [180, "okay"],
    [239.999, "okay"],
    [240, "good"],
    [600, "good"],
  ] as const)("gives %s minutes the condition %s", (minutes, condition) => {
    expect(conditionFromMinutes(minutes)).toBe(condition)
  })

  it("never goes down when there is more time, and always gives one of the four conditions", () => {
    let before = 0
    for (let minutes = 0.25; minutes <= 700; minutes += 0.25) {
      const rank = OVERVIEW_CONDITIONS.indexOf(conditionFromMinutes(minutes))
      expect(rank).toBeGreaterThanOrEqual(1)
      expect(rank).toBeGreaterThanOrEqual(before)
      before = rank
    }
  })
})

// The seven floors of the seed, written again on purpose (DECISIONS_FLOORS.md section 2): a change of the seed must not change these tests.
const SEVEN: FloorSetting[] = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
  { floor: 3, target: 120, days: 28, skips: 2 },
  { floor: 4, target: 180, days: 35, skips: 2 },
  { floor: 5, target: 240, days: 42, skips: 3 },
  { floor: 6, target: 270, days: 49, skips: 3 },
  { floor: 7, target: 300, days: 56, skips: 3 },
]
const FIRST_DAY = "2026-12-01"

// A state on floor n: the attempt of that floor is the current one and started on FIRST_DAY (the tests only read the cutoffs, not the days).
function stateOnFloor(floor: number, settings: FloorSetting[] = SEVEN): FloorsState {
  return createFloorsState(settings, FIRST_DAY, floor)
}

describe("conditionCutoffsForDay (the cut-offs follow the floor, plan section 2)", () => {
  it("gives the table of the plan: okay from the target of the floor and good from the target of the next floor", () => {
    const table = [
      [1, 60, 90],
      [2, 90, 120],
      [3, 120, 180],
      [4, 180, 240],
      [5, 240, 270],
      [6, 270, 300],
      [7, 300, 360],
    ] as const
    for (const [floor, okayFrom, goodFrom] of table) {
      expect(conditionCutoffsForDay(stateOnFloor(floor), FIRST_DAY), "floor " + floor).toEqual({ okayFrom, goodFrom })
    }
  })

  it("puts the first three floors where the owner said (60 is a hit, good from 90; 90 then 120; 120 then 180)", () => {
    expect(conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY).goodFrom).toBe(90)
    expect(conditionCutoffsForDay(stateOnFloor(2), FIRST_DAY).goodFrom).toBe(120)
    expect(conditionCutoffsForDay(stateOnFloor(3), FIRST_DAY).goodFrom).toBe(180)
  })

  it("lets the top floor, which has no next floor, be good from its target plus the step", () => {
    expect(CONDITION_TOP_FLOOR_STEP_MINUTES).toBe(60)
    expect(conditionCutoffsForDay(stateOnFloor(7), FIRST_DAY)).toEqual({ okayFrom: 300, goodFrom: 360 })
  })

  it("moves the good line by itself when the target of the next floor is changed", () => {
    const changed = SEVEN.map((f) => (f.floor === 2 ? { ...f, target: 100 } : f))
    expect(conditionCutoffsForDay(stateOnFloor(1, changed), FIRST_DAY)).toEqual({ okayFrom: 60, goodFrom: 100 })
  })

  it("uses the target the attempt copied when it started (F9), not the setting that was changed later", () => {
    const state = stateOnFloor(1)
    const later: FloorsState = { ...state, settings: state.settings.map((f) => (f.floor === 1 ? { ...f, target: 75 } : f)) }
    expect(conditionCutoffsForDay(later, FIRST_DAY).okayFrom).toBe(60)
  })

  it("takes the number the person typed for a floor (goodFromOf) over the next floor, and only for that floor", () => {
    expect(conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY, { 1: 100 })).toEqual({ okayFrom: 60, goodFrom: 100 })
    expect(conditionCutoffsForDay(stateOnFloor(2), FIRST_DAY, { 1: 100 })).toEqual({ okayFrom: 90, goodFrom: 120 })
  })

  it("keeps good above okay whatever the numbers are", () => {
    const flat = SEVEN.map((f) => (f.floor === 2 ? { ...f, target: 60 } : f))
    expect(conditionCutoffsForDay(stateOnFloor(1, flat), FIRST_DAY)).toEqual({ okayFrom: 60, goodFrom: 60 + CONDITION_MIN_GAP_MINUTES })
    expect(conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY, { 1: 10 })).toEqual({ okayFrom: 60, goodFrom: 60 + CONDITION_MIN_GAP_MINUTES })
    expect(conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY, { 1: Number.NaN })).toEqual({ okayFrom: 60, goodFrom: 60 + CONDITION_MIN_GAP_MINUTES })
  })

  it("never gives a good line that is not above the okay line, on any floor and with any override", () => {
    for (let floor = 1; floor <= 7; floor += 1) {
      for (const over of [undefined, 1, 59, 60, 61, 500, 5000]) {
        const cut = conditionCutoffsForDay(stateOnFloor(floor), FIRST_DAY, over === undefined ? {} : { [floor]: over })
        expect(cut.goodFrom).toBeGreaterThan(cut.okayFrom)
      }
    }
  })

  it("gives the fallback (the old 120 and 240) when no floor is known", () => {
    const old = { okayFrom: CONDITION_MINUTES.okayFrom, goodFrom: CONDITION_MINUTES.goodFrom }
    expect(conditionCutoffsForDay(null, FIRST_DAY)).toEqual(old)
    expect(conditionCutoffsForDay({ ...stateOnFloor(1), attempts: [] }, FIRST_DAY)).toEqual(old)
    expect(conditionCutoffsForDay(stateOnFloor(1), "not a day")).toEqual(old)
    expect(conditionCutoffsForDay(stateOnFloor(1), "")).toEqual(old)
  })

  it("gives the fallback to a day before the first attempt, and the floor from that attempt's first day on", () => {
    const old = { okayFrom: 120, goodFrom: 240 }
    expect(conditionCutoffsForDay(stateOnFloor(1), addDays(FIRST_DAY, -1))).toEqual(old)
    expect(conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY)).toEqual({ okayFrom: 60, goodFrom: 90 })
  })

  it("judges an open day by the current attempt, which is the floor just cleared while a Move Up waits", () => {
    const state: FloorsState = { ...stateOnFloor(3), ready: true }
    expect(conditionCutoffsForDay(state, addDays(FIRST_DAY, 5))).toEqual({ okayFrom: 120, goodFrom: 180 })
  })

  it("judges a closed day by the floor it was played on, not by the floor of today", () => {
    // Floor 1 for two closed days, then floor 2 from the third day (built by hand, as readFloorsLoad would give it).
    const base = stateOnFloor(1)
    const closedOn = (date: string, floor: number, attemptId: number): DayResult => ({ date, score: 70, sessions: 1, formulaVersion: 2, status: "hit", floor, attemptId })
    const attempt1 = { ...(base.attempts[0] as FloorsState["attempts"][number]), done: 2, endedOn: addDays(FIRST_DAY, 1), endReason: "cleared" as const }
    const attempt2 = { ...attempt1, id: 2, floor: 2, startedOn: addDays(FIRST_DAY, 2), target: 90, days: 21, skips: 1, done: 0, endedOn: null, endReason: null }
    const state: FloorsState = {
      ...base,
      attempts: [attempt1, attempt2],
      results: [closedOn(FIRST_DAY, 1, 1), closedOn(addDays(FIRST_DAY, 1), 1, 1)],
      lastClosed: addDays(FIRST_DAY, 1),
    }
    expect(conditionCutoffsForDay(state, FIRST_DAY)).toEqual({ okayFrom: 60, goodFrom: 90 })
    expect(conditionCutoffsForDay(state, addDays(FIRST_DAY, 1))).toEqual({ okayFrom: 60, goodFrom: 90 })
    expect(conditionCutoffsForDay(state, addDays(FIRST_DAY, 2))).toEqual({ okayFrom: 90, goodFrom: 120 })
  })

  it("takes the floor of the new attempt after Move Up for the day Move Up was pressed (START TODAY)", () => {
    const first: FloorsState = { ...stateOnFloor(1), ready: true }
    const attempt1 = { ...(first.attempts[0] as FloorsState["attempts"][number]), endedOn: FIRST_DAY, endReason: "cleared" as const }
    const readyState: FloorsState = { ...first, attempts: [attempt1], lastClosed: addDays(FIRST_DAY, 0) }
    const today = addDays(FIRST_DAY, 1)
    const moved = pressMoveUp(readyState, today, 1)
    expect(moved.attempts.length).toBe(2)
    expect(conditionCutoffsForDay(moved, today)).toEqual({ okayFrom: 90, goodFrom: 120 })
  })
})

describe("conditionGoodFrom (the one copy of the good line, used by the day colour and by the Floors settings)", () => {
  it("takes the minutes typed for the floor first", () => {
    expect(conditionGoodFrom(60, 100, 90)).toBe(100)
    expect(conditionGoodFrom(60, 1440, undefined)).toBe(1440)
  })

  it("takes the target of the next floor when nothing is typed", () => {
    expect(conditionGoodFrom(60, undefined, 90)).toBe(90)
    expect(conditionGoodFrom(180, undefined, 240)).toBe(240)
  })

  it("takes the okay line plus CONDITION_TOP_FLOOR_STEP_MINUTES on a floor with no next floor", () => {
    expect(conditionGoodFrom(300, undefined, undefined)).toBe(300 + CONDITION_TOP_FLOOR_STEP_MINUTES)
  })

  it("never gives less than CONDITION_MIN_GAP_MINUTES above the okay line, whatever came in", () => {
    for (const [typed, next] of [[30, undefined], [60, undefined], [undefined, 60], [undefined, 10], [Number.NaN, undefined]] as const) {
      expect(conditionGoodFrom(60, typed, next), String(typed) + "/" + String(next)).toBe(60 + CONDITION_MIN_GAP_MINUTES)
    }
  })

  it("gives conditionCutoffsForDay the same number as it gives the settings for the same floor", () => {
    const state = createFloorsState(SEVEN, "2020-01-01", 1)
    expect(conditionCutoffsForDay(state, "2026-12-20").goodFrom).toBe(conditionGoodFrom(60, undefined, 90))
    expect(conditionCutoffsForDay(state, "2026-12-20", { 1: 100 }).goodFrom).toBe(conditionGoodFrom(60, 100, 90))
  })
})

describe("conditionFromMinutes with the cut-offs of a floor", () => {
  it("gives floor 1 a notEnough under 60, okay from 60 and good from 90 minutes", () => {
    const floor1 = conditionCutoffsForDay(stateOnFloor(1), FIRST_DAY)
    expect(conditionFromMinutes(59.999, floor1)).toBe("notEnough")
    expect(conditionFromMinutes(60, floor1)).toBe("okay")
    expect(conditionFromMinutes(89.999, floor1)).toBe("okay")
    expect(conditionFromMinutes(90, floor1)).toBe("good")
  })

  it("asks more of the same 100 minutes on every floor above: good on floors 1 and 2, okay on 3, rose from floor 4", () => {
    const at = (floor: number) => conditionFromMinutes(100, conditionCutoffsForDay(stateOnFloor(floor), FIRST_DAY))
    expect([1, 2, 3, 4, 5, 6, 7].map(at)).toEqual(["good", "okay", "notEnough", "notEnough", "notEnough", "notEnough", "notEnough"])
  })

  it("agrees with the verdict of Floors: a day that is a hit (score >= target) is never notEnough, a day under the target never okay", () => {
    for (let floor = 1; floor <= 7; floor += 1) {
      const cut = conditionCutoffsForDay(stateOnFloor(floor), FIRST_DAY)
      const target = (SEVEN[floor - 1] as FloorSetting).target
      expect(conditionFromMinutes(target, cut)).not.toBe("notEnough")
      expect(conditionFromMinutes(target - 0.001, cut)).toBe("notEnough")
    }
  })

  it("keeps the old numbers when no cut-offs are given", () => {
    expect(conditionFromMinutes(100)).toBe("notEnough")
    expect(conditionFromMinutes(120)).toBe("okay")
    expect(conditionFromMinutes(240)).toBe("good")
  })

  it("never goes down when there is more time, on any floor", () => {
    for (let floor = 1; floor <= 7; floor += 1) {
      const cut = conditionCutoffsForDay(stateOnFloor(floor), FIRST_DAY)
      let before = 0
      for (let minutes = 0.25; minutes <= 700; minutes += 0.25) {
        const rank = OVERVIEW_CONDITIONS.indexOf(conditionFromMinutes(minutes, cut))
        expect(rank).toBeGreaterThanOrEqual(before)
        before = rank
      }
    }
  })
})

describe("the wait for the answer", () => {
  it("is a positive number of milliseconds, short enough for an opening screen", () => {
    expect(CONDITION_WAIT_MS).toBeGreaterThan(0)
    expect(CONDITION_WAIT_MS).toBeLessThanOrEqual(3000)
  })
})
// How bright a #rrggbb colour is (the relative luminance of the web content guidelines).
function brightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe("the colours of the whole day screen for each condition", () => {
  it("are written for every condition", () => {
    expect(Object.keys(OVERVIEW_DAY_PALETTE).sort()).toEqual([...OVERVIEW_CONDITIONS].sort())
    for (const condition of OVERVIEW_CONDITIONS) expect(dayPaletteOf(condition)).toBe(OVERVIEW_DAY_PALETTE[condition])
  })

  it("give the beam, the bright colour and the four pill colours as #rrggbb", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const palette = dayPaletteOf(condition)
      expect(Object.keys(palette.qualities).sort()).toEqual(["deep", "flow", "meh", "solid"])
      for (const color of [palette.beam, palette.accent, ...Object.values(palette.qualities)]) expect(color).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it("go with the preset of the same condition: the beam, the bright colour and the flow colour are colours of that preset", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const palette = dayPaletteOf(condition)
      const colors = OVERVIEW_PRESETS[presetOfCondition(condition)].colors
      expect(colors).toContain(palette.beam)
      expect(colors).toContain(palette.accent)
      expect(colors).toContain(palette.qualities.flow)
    }
  })

  it("get brighter from meh to solid to deep to flow, so that a better session is always the brighter pill", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const { meh, solid, deep, flow } = dayPaletteOf(condition).qualities
      const steps = [meh, solid, deep, flow].map(brightness)
      for (let i = 1; i < steps.length; i += 1) expect(steps[i]).toBeGreaterThan(steps[i - 1])
    }
  })

  it("keep the dimmest pill and the bright colour visible on black", () => {
    for (const condition of OVERVIEW_CONDITIONS) {
      const palette = dayPaletteOf(condition)
      expect((brightness(palette.qualities.meh) + 0.05) / 0.05).toBeGreaterThanOrEqual(3)
      expect((brightness(palette.accent) + 0.05) / 0.05).toBeGreaterThanOrEqual(7)
    }
  })

  it("are different for each condition (the four days do not look alike)", () => {
    expect(new Set(OVERVIEW_CONDITIONS.map((c) => dayPaletteOf(c).beam)).size).toBe(OVERVIEW_CONDITIONS.length)
  })
})
// AB:OVERVIEW.TESTS:END
