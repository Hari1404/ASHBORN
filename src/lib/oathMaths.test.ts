import { describe, expect, it } from "vitest"
import oathSql from "../../supabase/oath_schema.sql?raw"
import {
  FACE_MAX,
  OATH_TRIGGERS,
  SLEEP_MAX_HALF_HOURS,
  WATER_BOTTLES,
  WATER_BOTTLE_ML,
  WATER_MAX_STEPS,
  WATER_STEPS_PER_BOTTLE,
  WATER_STEP_ML,
  addWaterStep,
  bottleLevel,
  isOathTrigger,
  isWaterSteps,
  sleepText,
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
// AB:OATH.TESTS:END
