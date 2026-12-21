import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Floors is replaced by a stand-in: the test says what floors_load answers.
const api = vi.hoisted(() => ({ calls: 0, answer: null as null | (() => Promise<unknown>) }))
vi.mock("@/lib/floorsApi", () => ({
  floorsLoad: () => {
    api.calls += 1
    return api.answer ? api.answer() : Promise.reject(new Error("no answer was set"))
  },
}))

import { CONDITION_FLOORS_KEEP_MS, cutoffsOfDay, forgetConditionFloors, readConditionFloors, readConditionFloorsWithin } from "./conditionFloors"
import { CONDITION_WAIT_MS } from "./overviewCondition"
import { createFloorsState } from "./floorsRules"

// AB:OVERVIEW.TESTS:START
// Tests of the reading of the floor behind the colour of a day (src/lib/conditionFloors.ts, CONNECTIONS.md C64): one call for reads at the same moment, an answer kept for a short time, a failure that is null and never an error, and the cut-offs of a day from what was read.
const SEVEN = [
  { floor: 1, target: 60, days: 14, skips: 1 },
  { floor: 2, target: 90, days: 21, skips: 1 },
  { floor: 3, target: 120, days: 28, skips: 2 },
]
const LOADED = { version: 1, state: createFloorsState(SEVEN, "2020-01-01", 1), looks: [], goodFrom: {} }

beforeEach(() => {
  api.calls = 0
  api.answer = null
  forgetConditionFloors()
})
afterEach(() => forgetConditionFloors())

describe("readConditionFloors", () => {
  it("gives what floors_load gave", async () => {
    api.answer = () => Promise.resolve(LOADED)
    expect(await readConditionFloors(1000)).toBe(LOADED)
  })

  it("gives null, and no error, when the call fails", async () => {
    api.answer = () => Promise.reject(new Error("offline"))
    await expect(readConditionFloors(1000)).resolves.toBeNull()
  })

  it("gives null when Floors was never started (floors_load answers null)", async () => {
    api.answer = () => Promise.resolve(null)
    await expect(readConditionFloors(1000)).resolves.toBeNull()
  })

  it("makes one call for reads at the same moment (the background and the HUD open together)", async () => {
    api.answer = () => Promise.resolve(LOADED)
    const [a, b, c] = await Promise.all([readConditionFloors(1000), readConditionFloors(1001), readConditionFloors(1002)])
    expect(api.calls).toBe(1)
    expect(a).toBe(LOADED)
    expect(b).toBe(LOADED)
    expect(c).toBe(LOADED)
  })

  it("keeps a state for CONDITION_FLOORS_KEEP_MS and asks again after it", async () => {
    api.answer = () => Promise.resolve(LOADED)
    await readConditionFloors(1000)
    await readConditionFloors(1000 + CONDITION_FLOORS_KEEP_MS - 1)
    expect(api.calls).toBe(1)
    await readConditionFloors(1000 + CONDITION_FLOORS_KEEP_MS)
    expect(api.calls).toBe(2)
  })

  it("does not keep a null: the next read asks again", async () => {
    api.answer = () => Promise.reject(new Error("offline"))
    await readConditionFloors(1000)
    await Promise.resolve()
    api.answer = () => Promise.resolve(LOADED)
    expect(await readConditionFloors(1001)).toBe(LOADED)
    expect(api.calls).toBe(2)
  })

  it("asks again after forgetConditionFloors", async () => {
    api.answer = () => Promise.resolve(LOADED)
    await readConditionFloors(1000)
    forgetConditionFloors()
    await readConditionFloors(1001)
    expect(api.calls).toBe(2)
  })

  it("keeps the time of an answer short enough that a changed setting shows within a minute", () => {
    expect(CONDITION_FLOORS_KEEP_MS).toBeGreaterThan(0)
    expect(CONDITION_FLOORS_KEEP_MS).toBeLessThanOrEqual(60_000)
  })
})

describe("readConditionFloorsWithin", () => {
  afterEach(() => vi.useRealTimers())

  it("gives the floor when it comes in time", async () => {
    api.answer = () => Promise.resolve(LOADED)
    await expect(readConditionFloorsWithin(50)).resolves.toBe(LOADED)
  })

  it("gives null at once when the call fails (it does not wait for the time to pass)", async () => {
    vi.useFakeTimers()
    api.answer = () => Promise.reject(new Error("offline"))
    await expect(readConditionFloorsWithin(CONDITION_WAIT_MS)).resolves.toBeNull()
  })

  it("gives null when the floor does not come within the time, and keeps the late answer for the next read", async () => {
    vi.useFakeTimers()
    let late: (value: unknown) => void = () => {}
    api.answer = () => new Promise((resolve) => (late = resolve))
    const read = readConditionFloorsWithin(CONDITION_WAIT_MS)
    vi.advanceTimersByTime(CONDITION_WAIT_MS - 1)
    let done = false
    void read.then(() => (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    vi.advanceTimersByTime(1)
    await expect(read).resolves.toBeNull()
    late(LOADED)
    await Promise.resolve()
    await expect(readConditionFloorsWithin(CONDITION_WAIT_MS)).resolves.toBe(LOADED)
    expect(api.calls).toBe(1)
  })

  it("uses CONDITION_WAIT_MS when no time is given", async () => {
    vi.useFakeTimers()
    api.answer = () => new Promise(() => {})
    const read = readConditionFloorsWithin()
    vi.advanceTimersByTime(CONDITION_WAIT_MS)
    await expect(read).resolves.toBeNull()
  })
})

describe("cutoffsOfDay", () => {
  it("gives the cut-offs of the floor of that day", () => {
    expect(cutoffsOfDay(LOADED, "2026-12-20")).toEqual({ okayFrom: 60, goodFrom: 90 })
  })

  it("takes the minutes typed for GOOD on the floor of that day, and none from another floor", () => {
    expect(cutoffsOfDay({ ...LOADED, goodFrom: { 1: 100 } }, "2026-12-20")).toEqual({ okayFrom: 60, goodFrom: 100 })
    expect(cutoffsOfDay({ ...LOADED, goodFrom: { 2: 100 } }, "2026-12-20")).toEqual({ okayFrom: 60, goodFrom: 90 })
  })

  it("keeps good above okay when the typed number is too low", () => {
    expect(cutoffsOfDay({ ...LOADED, goodFrom: { 1: 30 } }, "2026-12-20")).toEqual({ okayFrom: 60, goodFrom: 61 })
  })

  it("gives the old 120 and 240 when nothing was read", () => {
    expect(cutoffsOfDay(null, "2026-12-20")).toEqual({ okayFrom: 120, goodFrom: 240 })
  })
})
// AB:OVERVIEW.TESTS:END
