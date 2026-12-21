import { describe, expect, it } from "vitest"
import oathSql from "../../supabase/oath_schema.sql?raw"
import {
  BATH_HOLD_DEFAULT_SECONDS,
  BATH_HOLD_MAX_SECONDS,
  BATH_HOLD_MIN_SECONDS,
  FACE_MAX,
  OATH_HABITS,
  OATH_LEVEL_DEFAULTS,
  OATH_LEVEL_LIMITS,
  OATH_SETTINGS_DEFAULTS,
  OATH_TRIGGERS,
  SLEEP_MAX_HALF_HOURS,
  WATER_BOTTLES,
  WATER_BOTTLE_ML,
  WATER_MAX_STEPS,
  WATER_STEPS_PER_BOTTLE,
  WATER_STEP_ML,
  addWaterStep,
  bathHoldMs,
  bottleLevel,
  canStepCutoff,
  cutoffRange,
  habitLevel,
  isBathHoldSeconds,
  isLevelCutoffs,
  isOathSettings,
  isOathTrigger,
  isWaterSteps,
  sameSettings,
  sleepText,
  stepBathHold,
  stepCutoff,
  stepFace,
  stepSleep,
  tapBottle,
  waterLabel,
  waterMl,
} from "@/lib/oathMaths"

// AB:OATH.TESTS:START
const ALL_STEPS = Array.from({ length: WATER_MAX_STEPS + 1 }, (_, steps) => steps)
const BOTTLES = [1, 2, 3]

describe("the size of the water", () => {
  it("is three bottles of 800 ml with four levels of 200 ml, 0 to 2400 ml, 0 to 12 steps", () => {
    expect(WATER_STEP_ML).toBe(200)
    expect(WATER_BOTTLE_ML).toBe(800)
    expect(WATER_BOTTLES).toBe(3)
    expect(WATER_STEPS_PER_BOTTLE).toBe(4)
    expect(WATER_MAX_STEPS).toBe(12)
    expect(waterMl(WATER_MAX_STEPS)).toBe(2400)
  })

  it("is shown in ml, and as the size of the bottles while nothing was drunk", () => {
    expect(waterLabel(0)).toBe("800 ml bottles")
    expect(waterLabel(1)).toBe("200 ml")
    expect(waterLabel(9)).toBe("1800 ml")
    expect(waterLabel(12)).toBe("2400 ml")
  })

  it("accepts whole steps from 0 to 12 only", () => {
    for (const steps of ALL_STEPS) expect(isWaterSteps(steps)).toBe(true)
    for (const value of [-1, 13, 1.5, NaN, "4", null, undefined]) expect(isWaterSteps(value)).toBe(false)
  })
})

describe("the level of a bottle", () => {
  it("fills the bottles from the first one up", () => {
    expect(BOTTLES.map((bottle) => bottleLevel(0, bottle))).toEqual([0, 0, 0])
    expect(BOTTLES.map((bottle) => bottleLevel(3, bottle))).toEqual([3, 0, 0])
    expect(BOTTLES.map((bottle) => bottleLevel(4, bottle))).toEqual([4, 0, 0])
    expect(BOTTLES.map((bottle) => bottleLevel(5, bottle))).toEqual([4, 1, 0])
    expect(BOTTLES.map((bottle) => bottleLevel(9, bottle))).toEqual([4, 4, 1])
    expect(BOTTLES.map((bottle) => bottleLevel(12, bottle))).toEqual([4, 4, 4])
  })
})

describe("a tap on a bottle (the rules of the approved reference page)", () => {
  it("lifts the first bottle one level at a time: 200, 400, 600, 800 ml", () => {
    expect([0, 1, 2, 3].map((steps) => waterMl(tapBottle(steps, 1)))).toEqual([200, 400, 600, 800])
  })

  it("lifts the second bottle one level at a time and fills the first one: 1000 to 1600 ml", () => {
    expect([0, 4, 5, 6, 7].map((steps) => waterMl(tapBottle(steps, 2)))).toEqual([1000, 1000, 1200, 1400, 1600])
  })

  it("takes the third bottle from empty to 1800, 2000, 2200, 2400 ml", () => {
    const path = [0]
    for (let i = 0; i < 4; i += 1) path.push(tapBottle(path[path.length - 1], 3))
    expect(path.map(waterMl)).toEqual([0, 1800, 2000, 2200, 2400])
  })

  it("empties a full bottle on the next tap (the bottles before it stay full)", () => {
    expect(tapBottle(4, 1)).toBe(0)
    expect(tapBottle(8, 2)).toBe(4)
    expect(tapBottle(12, 3)).toBe(8)
  })

  it("drops the bottles after it when a full bottle further back is tapped", () => {
    expect(tapBottle(6, 1)).toBe(4)
    expect(tapBottle(12, 1)).toBe(4)
    expect(tapBottle(10, 2)).toBe(8)
  })

  it("never leaves the range, never keeps the amount, and always moves in whole steps (all 13 amounts, 3 bottles)", () => {
    for (const steps of ALL_STEPS) {
      for (const bottle of BOTTLES) {
        const after = tapBottle(steps, bottle)
        expect(isWaterSteps(after), steps + " tap " + bottle).toBe(true)
        expect(after, steps + " tap " + bottle).not.toBe(steps)
      }
    }
  })

  it("lifts a bottle that is not full by exactly one level (or to level 1 when the bottles before it were short), and fills the bottles before it", () => {
    for (const steps of ALL_STEPS) {
      for (const bottle of BOTTLES) {
        const before = bottleLevel(steps, bottle)
        if (before === WATER_STEPS_PER_BOTTLE) continue
        const after = tapBottle(steps, bottle)
        const behind = steps < (bottle - 1) * WATER_STEPS_PER_BOTTLE
        expect(bottleLevel(after, bottle), steps + " tap " + bottle).toBe(behind ? 1 : before + 1)
        for (let earlier = 1; earlier < bottle; earlier += 1) expect(bottleLevel(after, earlier)).toBe(WATER_STEPS_PER_BOTTLE)
      }
    }
  })

  it("can reach every amount from 0 to 2400 ml", () => {
    const reached = new Set<number>([0])
    const waiting = [0]
    while (waiting.length > 0) {
      const steps = waiting.pop() as number
      for (const bottle of BOTTLES) {
        const after = tapBottle(steps, bottle)
        if (!reached.has(after)) {
          reached.add(after)
          waiting.push(after)
        }
      }
    }
    expect([...reached].sort((a, b) => a - b)).toEqual(ALL_STEPS)
  })
})

describe("Drink water in the break screens", () => {
  it("adds one 200 ml level and stops at 2400 ml", () => {
    expect(addWaterStep(0)).toBe(1)
    expect(addWaterStep(5)).toBe(6)
    expect(addWaterStep(11)).toBe(12)
    expect(addWaterStep(12)).toBe(12)
  })
})

describe("sleep and face", () => {
  it("moves sleep in half hours inside 0 to 14 hours", () => {
    expect(stepSleep(14, 1)).toBe(15)
    expect(stepSleep(14, -1)).toBe(13)
    expect(stepSleep(0, -1)).toBe(0)
    expect(stepSleep(SLEEP_MAX_HALF_HOURS, 1)).toBe(SLEEP_MAX_HALF_HOURS)
    expect(SLEEP_MAX_HALF_HOURS / 2).toBe(14)
  })

  it("writes sleep as hours", () => {
    expect(sleepText(14)).toBe("7 h")
    expect(sleepText(15)).toBe("7.5 h")
    expect(sleepText(0)).toBe("0 h")
  })

  it("moves the face count by one inside 0 to 30", () => {
    expect(stepFace(2, 1)).toBe(3)
    expect(stepFace(0, -1)).toBe(0)
    expect(stepFace(FACE_MAX, 1)).toBe(FACE_MAX)
  })
})

describe("the five triggers", () => {
  it("are the five keys the database accepts, with their words", () => {
    expect(OATH_TRIGGERS.map((trigger) => trigger.key)).toEqual(["bored", "stressed", "lonely", "tired", "late_night"])
    expect(OATH_TRIGGERS.map((trigger) => trigger.words)).toEqual(["Bored", "Stressed", "Lonely", "Tired", "Late night"])
    expect(isOathTrigger("tired")).toBe(true)
    expect(isOathTrigger("angry")).toBe(false)
    expect(isOathTrigger(null)).toBe(false)
  })
})

describe("the limits agree with supabase/oath_schema.sql (the text of the file is read)", () => {
  it("allows the counters the panel can reach: water 0 to 12 steps, sleep 0 to 28 half hours and face 0 to 30 all sit inside the checks", () => {
    expect(oathSql).toContain("constraint oath_days_water_range check (water between 0 and 30)")
    expect(oathSql).toContain("constraint oath_days_face_range check (face between 0 and 30)")
    expect(oathSql).toContain("constraint oath_days_sleep_range check (sleep_half_hours is null or sleep_half_hours between 0 and 48)")
    expect(WATER_MAX_STEPS).toBeLessThanOrEqual(30)
    expect(FACE_MAX).toBe(30)
    expect(SLEEP_MAX_HALF_HOURS).toBeLessThanOrEqual(48)
  })

  it("says that water is kept in steps of 200 ml", () => {
    expect(oathSql).toContain("water = water drunk in steps of 200 ml")
  })

  it("accepts the same five triggers", () => {
    for (const trigger of OATH_TRIGGERS) expect(oathSql, trigger.key).toContain("'" + trigger.key + "'")
  })
})

describe("habit levels (DECISIONS_OATH_HABITS.md section 2)", () => {
  const sleep = OATH_LEVEL_DEFAULTS.sleep
  const water = OATH_LEVEL_DEFAULTS.water
  const face = OATH_LEVEL_DEFAULTS.face

  it("starts at the numbers of the mockup that the owner liked: sleep 5 h and 7 h, water 1.2 L and 2.0 L, face 2 and 3", () => {
    expect(sleep).toEqual({ mediocreFrom: 10, goodFrom: 14 })
    expect(water).toEqual({ mediocreFrom: 6, goodFrom: 10 })
    expect(face).toEqual({ mediocreFrom: 2, goodFrom: 3 })
    expect(sleepText(sleep.mediocreFrom)).toBe("5 h")
    expect(sleepText(sleep.goodFrom)).toBe("7 h")
    expect(waterMl(water.mediocreFrom)).toBe(1200)
    expect(waterMl(water.goodFrom)).toBe(2000)
  })

  it("is low below the mediocre number, mediocre from it up to below the good number, good from the good number (every value, all three habits)", () => {
    for (const habit of OATH_HABITS) {
      const { mediocreFrom, goodFrom } = OATH_LEVEL_DEFAULTS[habit]
      const top = OATH_LEVEL_LIMITS[habit].max
      for (let value = 0; value <= top; value++) {
        const expected = value >= goodFrom ? "good" : value >= mediocreFrom ? "mediocre" : "low"
        expect(habitLevel(value, OATH_LEVEL_DEFAULTS[habit]), habit + " " + value).toBe(expected)
      }
    }
  })

  it("sits exactly on the numbers: one below each is the level below", () => {
    expect(habitLevel(9, sleep)).toBe("low")
    expect(habitLevel(10, sleep)).toBe("mediocre")
    expect(habitLevel(13, sleep)).toBe("mediocre")
    expect(habitLevel(14, sleep)).toBe("good")
    expect(habitLevel(5, water)).toBe("low")
    expect(habitLevel(6, water)).toBe("mediocre")
    expect(habitLevel(9, water)).toBe("mediocre")
    expect(habitLevel(10, water)).toBe("good")
    expect(habitLevel(1, face)).toBe("low")
    expect(habitLevel(2, face)).toBe("mediocre")
    expect(habitLevel(3, face)).toBe("good")
  })

  it("gives sleep that was never entered no level (it is not a bad night), but 0 water and 0 face washes are low", () => {
    expect(habitLevel(null, sleep)).toBeNull()
    expect(habitLevel(0, sleep)).toBe("low")
    expect(habitLevel(0, water)).toBe("low")
    expect(habitLevel(0, face)).toBe("low")
  })

  it("follows the numbers that are given: changing them re-scores the same counter", () => {
    expect(habitLevel(12, sleep)).toBe("mediocre")
    expect(habitLevel(12, { mediocreFrom: 8, goodFrom: 12 })).toBe("good")
    expect(habitLevel(12, { mediocreFrom: 13, goodFrom: 16 })).toBe("low")
    expect(habitLevel(4, { mediocreFrom: 1, goodFrom: 2 })).toBe("good")
  })

  it("accepts numbers inside the limits with mediocre below good, and refuses everything else", () => {
    expect(OATH_LEVEL_LIMITS.sleep).toEqual({ min: 1, max: SLEEP_MAX_HALF_HOURS })
    expect(OATH_LEVEL_LIMITS.water).toEqual({ min: 1, max: WATER_MAX_STEPS })
    expect(OATH_LEVEL_LIMITS.face).toEqual({ min: 1, max: FACE_MAX })
    for (const habit of OATH_HABITS) {
      const { min, max } = OATH_LEVEL_LIMITS[habit]
      expect(isLevelCutoffs(habit, OATH_LEVEL_DEFAULTS[habit]), habit).toBe(true)
      expect(isLevelCutoffs(habit, { mediocreFrom: min, goodFrom: min + 1 })).toBe(true)
      expect(isLevelCutoffs(habit, { mediocreFrom: max - 1, goodFrom: max })).toBe(true)
      expect(isLevelCutoffs(habit, { mediocreFrom: min + 1, goodFrom: min + 1 })).toBe(false)
      expect(isLevelCutoffs(habit, { mediocreFrom: min + 2, goodFrom: min + 1 })).toBe(false)
      expect(isLevelCutoffs(habit, { mediocreFrom: min - 1, goodFrom: min + 1 })).toBe(false)
      expect(isLevelCutoffs(habit, { mediocreFrom: min, goodFrom: max + 1 })).toBe(false)
      expect(isLevelCutoffs(habit, { mediocreFrom: min + 0.5, goodFrom: min + 2 })).toBe(false)
      expect(isLevelCutoffs(habit, { mediocreFrom: Number.NaN, goodFrom: min + 2 })).toBe(false)
    }
  })

  it("keeps the limits of the three habits the same as the ends of their counters", () => {
    expect(OATH_LEVEL_LIMITS.sleep.max).toBe(28)
    expect(OATH_LEVEL_LIMITS.water.max).toBe(12)
    expect(OATH_LEVEL_LIMITS.face.max).toBe(30)
  })

  it("has the same limits in the table oath_settings of the SQL file (the SQL text is read)", () => {
    const sql = oathSql.replace(/\s+/g, " ")
    for (const [habit, name] of [["sleep", "sleep"], ["water", "water"], ["face", "face"]] as const) {
      const { max } = OATH_LEVEL_LIMITS[habit]
      expect(sql, habit).toContain(name + "_mediocre_from between 1 and " + max + " and " + name + "_good_from between 1 and " + max + " and " + name + "_mediocre_from < " + name + "_good_from")
      // the function checks the same numbers, with the same words
      expect(sql, habit).toContain("p_" + name + "_mediocre between 1 and " + max + " and p_" + name + "_good between 1 and " + max + " and p_" + name + "_mediocre < p_" + name + "_good")
    }
  })

  it("has settings that are all right at the start, and a changed set is checked as a whole", () => {
    expect(isOathSettings(OATH_SETTINGS_DEFAULTS)).toBe(true)
    expect(isOathSettings({ levels: { ...OATH_LEVEL_DEFAULTS, face: { mediocreFrom: 3, goodFrom: 3 } }, bathHoldSeconds: 3 })).toBe(false)
    expect(isOathSettings({ levels: OATH_LEVEL_DEFAULTS, bathHoldSeconds: 5 })).toBe(false)
    expect(isOathSettings({ levels: { ...OATH_LEVEL_DEFAULTS, sleep: { mediocreFrom: 8, goodFrom: 15 } }, bathHoldSeconds: 4 })).toBe(true)
  })
})

describe("the hold of the bath", () => {
  it("is 3 seconds at the start, and may be 2 to 4 whole seconds", () => {
    expect(BATH_HOLD_DEFAULT_SECONDS).toBe(3)
    expect(BATH_HOLD_MIN_SECONDS).toBe(2)
    expect(BATH_HOLD_MAX_SECONDS).toBe(4)
    expect([1, 2, 3, 4, 5].map(isBathHoldSeconds)).toEqual([false, true, true, true, false])
    expect(isBathHoldSeconds(2.5)).toBe(false)
    expect(isBathHoldSeconds("3")).toBe(false)
    expect(isBathHoldSeconds(null)).toBe(false)
  })

  it("is worked out in milliseconds, and a number that is not allowed is the starting 3 seconds", () => {
    expect(bathHoldMs(2)).toBe(2000)
    expect(bathHoldMs(3)).toBe(3000)
    expect(bathHoldMs(4)).toBe(4000)
    expect(bathHoldMs(0)).toBe(3000)
    expect(bathHoldMs(9)).toBe(3000)
    expect(bathHoldMs(Number.NaN)).toBe(3000)
  })

  it("has the same range in the SQL file (the table check and the function)", () => {
    const sql = oathSql.replace(/\s+/g, " ")
    expect(sql).toContain("check (bath_hold_seconds between " + BATH_HOLD_MIN_SECONDS + " and " + BATH_HOLD_MAX_SECONDS + ")")
    expect(sql).toContain("not (p_bath_hold_seconds between " + BATH_HOLD_MIN_SECONDS + " and " + BATH_HOLD_MAX_SECONDS + ")")
  })

  it("has no starting number in the SQL file (the starting numbers are written once, in oathMaths.ts)", () => {
    expect(oathSql).not.toMatch(/bath_hold_seconds integer[^,]*default/i)
    expect(oathSql).not.toMatch(/_from integer[^,]*default/i)
  })
})

describe("the steppers of the sheet Habit levels", () => {
  it("keeps mediocre below good and both inside the limits of the habit", () => {
    expect(cutoffRange("sleep", "mediocreFrom", { mediocreFrom: 10, goodFrom: 14 })).toEqual({ min: 1, max: 13 })
    expect(cutoffRange("sleep", "goodFrom", { mediocreFrom: 10, goodFrom: 14 })).toEqual({ min: 11, max: SLEEP_MAX_HALF_HOURS })
    expect(cutoffRange("water", "mediocreFrom", { mediocreFrom: 6, goodFrom: 10 })).toEqual({ min: 1, max: 9 })
    expect(cutoffRange("water", "goodFrom", { mediocreFrom: 6, goodFrom: 10 })).toEqual({ min: 7, max: WATER_MAX_STEPS })
    expect(cutoffRange("face", "mediocreFrom", { mediocreFrom: 2, goodFrom: 3 })).toEqual({ min: 1, max: 2 })
    expect(cutoffRange("face", "goodFrom", { mediocreFrom: 2, goodFrom: 3 })).toEqual({ min: 3, max: FACE_MAX })
  })

  it("moves a cut-off by one step, and moves nothing else", () => {
    expect(stepCutoff("sleep", "goodFrom", { mediocreFrom: 10, goodFrom: 14 }, 1)).toEqual({ mediocreFrom: 10, goodFrom: 15 })
    expect(stepCutoff("sleep", "goodFrom", { mediocreFrom: 10, goodFrom: 14 }, -1)).toEqual({ mediocreFrom: 10, goodFrom: 13 })
    expect(stepCutoff("water", "mediocreFrom", { mediocreFrom: 6, goodFrom: 10 }, -1)).toEqual({ mediocreFrom: 5, goodFrom: 10 })
    expect(stepCutoff("face", "mediocreFrom", { mediocreFrom: 1, goodFrom: 3 }, 1)).toEqual({ mediocreFrom: 2, goodFrom: 3 })
  })

  it("stops at the limit of the habit and returns the very same object when nothing moves", () => {
    const lowest = { mediocreFrom: 1, goodFrom: 5 }
    const highest = { mediocreFrom: 5, goodFrom: SLEEP_MAX_HALF_HOURS }
    expect(stepCutoff("sleep", "mediocreFrom", lowest, -1)).toBe(lowest)
    expect(stepCutoff("sleep", "goodFrom", highest, 1)).toBe(highest)
    expect(canStepCutoff("sleep", "mediocreFrom", lowest, -1)).toBe(false)
    expect(canStepCutoff("sleep", "goodFrom", highest, 1)).toBe(false)
    expect(canStepCutoff("water", "goodFrom", { mediocreFrom: 6, goodFrom: WATER_MAX_STEPS }, 1)).toBe(false)
    expect(canStepCutoff("face", "goodFrom", { mediocreFrom: 2, goodFrom: FACE_MAX }, 1)).toBe(false)
  })

  it("never lets mediocre reach good, from either side", () => {
    const touching = { mediocreFrom: 13, goodFrom: 14 }
    expect(canStepCutoff("sleep", "mediocreFrom", touching, 1)).toBe(false)
    expect(canStepCutoff("sleep", "goodFrom", touching, -1)).toBe(false)
    expect(stepCutoff("sleep", "mediocreFrom", touching, 1)).toBe(touching)
    expect(stepCutoff("sleep", "goodFrom", touching, -1)).toBe(touching)
    expect(canStepCutoff("sleep", "mediocreFrom", touching, -1)).toBe(true)
    expect(canStepCutoff("sleep", "goodFrom", touching, 1)).toBe(true)
  })

  it("can only ever make a set that the database accepts, from every set it accepts", () => {
    for (const habit of OATH_HABITS) {
      const { min, max } = OATH_LEVEL_LIMITS[habit]
      for (let mediocreFrom = min; mediocreFrom <= max; mediocreFrom++) {
        for (let goodFrom = mediocreFrom + 1; goodFrom <= max; goodFrom++) {
          const from = { mediocreFrom, goodFrom }
          for (const side of ["mediocreFrom", "goodFrom"] as const) {
            for (const direction of [1, -1] as const) {
              const moved = stepCutoff(habit, side, from, direction)
              expect(isLevelCutoffs(habit, moved)).toBe(true)
              if (canStepCutoff(habit, side, from, direction)) {
                expect(moved[side]).toBe(from[side] + direction)
                const other = side === "mediocreFrom" ? "goodFrom" : "mediocreFrom"
                expect(moved[other]).toBe(from[other])
              } else {
                expect(moved).toBe(from)
              }
            }
          }
        }
      }
    }
  })

  it("reaches every allowed number: from the starting numbers each cut-off walks to both ends of its range", () => {
    for (const habit of OATH_HABITS) {
      for (const side of ["mediocreFrom", "goodFrom"] as const) {
        let up = OATH_LEVEL_DEFAULTS[habit]
        while (canStepCutoff(habit, side, up, 1)) up = stepCutoff(habit, side, up, 1)
        let down = OATH_LEVEL_DEFAULTS[habit]
        while (canStepCutoff(habit, side, down, -1)) down = stepCutoff(habit, side, down, -1)
        const high = cutoffRange(habit, side, OATH_LEVEL_DEFAULTS[habit])
        expect(up[side]).toBe(high.max)
        expect(down[side]).toBe(high.min)
      }
    }
  })

  it("moves the hold of the bath by one second and stops at 2 and 4", () => {
    expect(stepBathHold(3, 1)).toBe(4)
    expect(stepBathHold(3, -1)).toBe(2)
    expect(stepBathHold(4, 1)).toBe(4)
    expect(stepBathHold(2, -1)).toBe(2)
    expect(stepBathHold(BATH_HOLD_DEFAULT_SECONDS, 1)).toBeLessThanOrEqual(BATH_HOLD_MAX_SECONDS)
    expect(isBathHoldSeconds(stepBathHold(BATH_HOLD_MIN_SECONDS, -1))).toBe(true)
  })

  it("sees a change in any one of the seven numbers, and none in a new object with the same numbers", () => {
    const copy = () => ({ levels: { sleep: { ...OATH_LEVEL_DEFAULTS.sleep }, water: { ...OATH_LEVEL_DEFAULTS.water }, face: { ...OATH_LEVEL_DEFAULTS.face } }, bathHoldSeconds: BATH_HOLD_DEFAULT_SECONDS })
    expect(sameSettings(copy(), OATH_SETTINGS_DEFAULTS)).toBe(true)
    for (const habit of OATH_HABITS) {
      for (const side of ["mediocreFrom", "goodFrom"] as const) {
        const changed = copy()
        changed.levels[habit][side] += 1
        expect(sameSettings(changed, OATH_SETTINGS_DEFAULTS)).toBe(false)
        expect(sameSettings(OATH_SETTINGS_DEFAULTS, changed)).toBe(false)
      }
    }
    const slower = { ...copy(), bathHoldSeconds: 4 }
    expect(sameSettings(slower, OATH_SETTINGS_DEFAULTS)).toBe(false)
  })
})
// AB:OATH.TESTS:END
