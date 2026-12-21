// @vitest-environment jsdom
import { act, createElement, useEffect } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"

// The database calls are replaced by fakes that a test controls; the error class is the real one.
const api = vi.hoisted(() => ({
  state: null as unknown as (tz: string) => Promise<unknown>,
  set: null as unknown as (tz: string, values: unknown) => Promise<unknown>,
}))
vi.mock("@/lib/oathApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/oathApi")>("@/lib/oathApi")
  return { ...actual, oathState: (tz: string) => api.state(tz), oathDaySet: (tz: string, values: unknown) => api.set(tz, values) }
})
vi.mock("@/lib/timerApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/timerApi")>("@/lib/timerApi")
  return { ...actual, deviceTimeZone: () => "UTC" }
})

import { OathError, type OathDay, type OathRun, type OathState } from "@/lib/oathApi"
import {
  OATH_DAY_RELOAD_MS,
  OATH_FIRST_READ_MS,
  OATH_POLL_MS,
  OATH_REOPEN_MS,
  OATH_RETRY_MS,
  OATH_TICK_CLOSED_MS,
  OATH_TICK_OPEN_MS,
  useOath,
} from "@/lib/useOath"

// AB:OATH.TESTS:START
const NOW = Date.parse("2026-12-14T10:00:00Z")
const RUN_ID = "11111111-2222-3333-4444-555555555555"

function day(over: Partial<OathDay> = {}): OathDay {
  return { day: "2026-12-14", sleepDay: "2026-12-13", water: 0, sleepHalfHours: null, face: 0, bathed: false, ...over }
}

function run(startedAtMs: number): OathRun {
  return { id: RUN_ID, startedAtMs, tz: "UTC", outsideUntilMs: null }
}

function state(over: Partial<OathState> = {}): OathState {
  return { serverNowMs: Date.now(), run: null, bestSeconds: null, day: day(), settings: null, ...over }
}

type View = ReturnType<typeof useOath>
let latest: View
let root: Root | null = null
let container: HTMLElement | null = null

function Probe({ open }: { open: boolean }) {
  const view = useOath(open)
  // The newest view is written down after the draw (in an effect), so that a test can read it.
  useEffect(() => {
    latest = view
  })
  return null
}

function render(open = false) {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(Probe, { open })))
}

async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

// A call that answers when the test says so.
function later<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

let stateCalls: Mock<(tz: string) => Promise<unknown>>
let setCalls: Mock<(tz: string, values: unknown) => Promise<unknown>>

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  stateCalls = vi.fn(async (_tz: string) => state())
  setCalls = vi.fn(async (_tz: string, values: unknown) => {
    const v = values as { water?: number; sleepHalfHours?: number; face?: number }
    return { serverNowMs: Date.now(), day: day({ water: v.water ?? 0, sleepHalfHours: v.sleepHalfHours ?? null, face: v.face ?? 0 }) }
  })
  api.state = (tz) => stateCalls(tz)
  api.set = (tz, values) => setCalls(tz, values)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("useOath: reading", () => {
  it("reads once, a moment after the screen is there and not before, and sends the time zone of the device", async () => {
    render()
    expect(latest.link).toBe("loading")
    expect(latest.loaded).toBe(false)
    await pass(OATH_FIRST_READ_MS - 1)
    expect(stateCalls).not.toHaveBeenCalled()
    await pass(1)
    expect(stateCalls).toHaveBeenCalledTimes(1)
    expect(stateCalls).toHaveBeenCalledWith("UTC")
    expect(latest.link).toBe("online")
    expect(latest.loaded).toBe(true)
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: null, face: 0, bathed: false })
    expect(latest.running).toBe(false)
    expect(latest.seconds).toBe(0)
    expect(latest.canEdit).toBe(true)
  })

  it("takes the counters, the best run and the run from the database", async () => {
    stateCalls.mockImplementation(async () => state({ run: run(Date.now() - 7503_000), bestSeconds: 90000, day: day({ water: 5, sleepHalfHours: 15, face: 3 }) }))
    render()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.running).toBe(true)
    expect(latest.seconds).toBe(7503)
    expect(latest.bestSeconds).toBe(90000)
    expect(latest.counters).toEqual({ water: 5, sleepHalfHours: 15, face: 3, bathed: false })
  })

  it("tells which day the sleep is for: yesterday, not today (nothing before the first reading)", async () => {
    stateCalls.mockImplementation(async () => state({ day: day({ day: "2026-12-14", sleepDay: "2026-12-13", sleepHalfHours: 12 }) }))
    render()
    expect(latest.sleepDay).toBeNull()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.sleepDay).toBe("2026-12-13")
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: 12, face: 0, bathed: false })
  })

  it("never reads again by itself without a reason: a minute passes before the next reading", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    await pass(OATH_POLL_MS - 1)
    expect(stateCalls).toHaveBeenCalledTimes(1)
    await pass(1)
    expect(stateCalls).toHaveBeenCalledTimes(2)
  })

  it("says No connection and tries again after 5 seconds, then goes online", async () => {
    stateCalls.mockRejectedValueOnce(new OathError("NO_CONNECTION"))
    render()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.link).toBe("offline")
    expect(latest.problem).toBe("No connection. Waiting to reconnect.")
    expect(latest.canEdit).toBe(false)
    await pass(OATH_RETRY_MS)
    expect(stateCalls).toHaveBeenCalledTimes(2)
    expect(latest.link).toBe("online")
    expect(latest.problem).toBe("")
  })

  it("shows a problem in plain words and waits a minute before asking again", async () => {
    stateCalls.mockRejectedValueOnce(new OathError("BAD_REPLY", "x"))
    render()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.link).toBe("problem")
    expect(latest.problem).toBe("The answer could not be read.")
    await pass(OATH_RETRY_MS + 1000)
    expect(stateCalls).toHaveBeenCalledTimes(1)
    await pass(OATH_POLL_MS)
    expect(stateCalls).toHaveBeenCalledTimes(2)
    expect(latest.link).toBe("online")
  })

  it("treats an error that is not an OathError as Something went wrong", async () => {
    stateCalls.mockRejectedValueOnce(new Error("boom"))
    render()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.link).toBe("problem")
    expect(latest.problem).toBe("Something went wrong. Try again.")
  })

  it("reads again when the page comes back, and Try again reads at once", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(2)
    act(() => latest.reload())
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(3)
  })

  it("reads when the panel opens, unless it was read a moment ago", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    render(true)
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(1)
    render(false)
    await pass(OATH_REOPEN_MS + 1)
    render(true)
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(2)
  })

  it("only counts the newest of two readings", async () => {
    const first = later<OathState>()
    stateCalls.mockImplementationOnce(() => first.promise)
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.reload())
    await pass(0)
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: null, face: 0, bathed: false })
    await act(async () => {
      first.resolve(state({ day: day({ water: 9 }) }))
      await Promise.resolve()
    })
    expect(latest.counters?.water).toBe(0)
  })

  it("stops reading when the screen goes away", async () => {
    render()
    act(() => root?.unmount())
    root = null
    await pass(OATH_FIRST_READ_MS + OATH_POLL_MS)
    expect(stateCalls).not.toHaveBeenCalled()
  })
})

describe("useOath: the stopwatch", () => {
  it("ticks every second while the panel is open", async () => {
    // The oath started 100 seconds before the test began (a fixed moment, not "100 seconds before this reading").
    stateCalls.mockImplementation(async () => state({ run: run(NOW - 100_000) }))
    render(true)
    await pass(0)
    expect(latest.seconds).toBe(100)
    await pass(OATH_TICK_OPEN_MS * 3)
    expect(latest.seconds).toBe(103)
  })

  it("reads once, not twice, when the panel is opened before the first reading is due", async () => {
    render(true)
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(1)
    await pass(OATH_FIRST_READ_MS + 100)
    expect(stateCalls).toHaveBeenCalledTimes(1)
  })

  it("still tries the first reading when the one made at opening failed", async () => {
    stateCalls.mockRejectedValueOnce(new OathError("NO_CONNECTION"))
    render(true)
    await pass(0)
    expect(latest.link).toBe("offline")
    await pass(OATH_FIRST_READ_MS)
    expect(stateCalls.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(latest.link).toBe("online")
  })

  it("ticks only every 30 seconds while the panel is closed and an oath is kept", async () => {
    stateCalls.mockImplementation(async () => state({ run: run(Date.now() - 100_000) }))
    render()
    await pass(OATH_FIRST_READ_MS)
    const at = latest.seconds
    await pass(OATH_TICK_CLOSED_MS - 1)
    expect(latest.seconds).toBe(at)
    await pass(1)
    expect(latest.seconds).toBe(at + 30)
  })

  it("shows 0 and does not tick without an oath while the panel is closed", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    await pass(OATH_TICK_CLOSED_MS * 2)
    expect(latest.seconds).toBe(0)
    expect(vi.getTimerCount()).toBe(1)
  })

  it("works the time out from the server time, not from the clock of the phone alone", async () => {
    // The phone clock is 10 minutes behind the server: the reading says the server time is 10 minutes ahead of this device.
    const started = NOW - 3600_000
    stateCalls.mockImplementation(async () => state({ serverNowMs: Date.now() + 600_000, run: run(started) }))
    render()
    await pass(OATH_FIRST_READ_MS)
    // The server is 10 minutes ahead of the phone and the oath was started an hour before the phone's now: 3600 + 600 seconds, plus the 1.2 seconds of the wait before the first reading, cut to whole seconds.
    expect(latest.seconds).toBe(Math.floor(4200 + OATH_FIRST_READ_MS / 1000))
  })
})

describe("useOath: W, S and F", () => {
  it("shows a tap at once and sends the new amount, then takes what the database answers", async () => {
    const write = later<unknown>()
    setCalls.mockImplementationOnce(() => write.promise)
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.tapWater(1))
    expect(latest.counters?.water).toBe(1)
    expect(setCalls).toHaveBeenCalledTimes(1)
    expect(setCalls).toHaveBeenCalledWith("UTC", { water: 1 })
    await act(async () => {
      write.resolve({ serverNowMs: Date.now(), day: day({ water: 1 }) })
      await Promise.resolve()
    })
    expect(latest.counters?.water).toBe(1)
    expect(latest.link).toBe("online")
  })

  it("follows the rule of the approved page for a tap on a bottle (the third bottle from empty is 9 steps, 1800 ml)", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.tapWater(3))
    expect(latest.counters?.water).toBe(9)
    await pass(0)
    act(() => latest.tapWater(1))
    expect(latest.counters?.water).toBe(4)
  })

  it("sets 7 hours on the first tap of sleep and moves by half an hour after that", async () => {
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.moveSleep(-1))
    expect(latest.counters?.sleepHalfHours).toBe(14)
    expect(setCalls).toHaveBeenLastCalledWith("UTC", { sleepHalfHours: 14 })
    await pass(0)
    act(() => latest.moveSleep(1))
    expect(latest.counters?.sleepHalfHours).toBe(15)
  })

  it("moves the face count by one, and never above 30 or below 0: a tap at the end sends nothing", async () => {
    stateCalls.mockImplementation(async () => state({ day: day({ face: 30 }) }))
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.moveFace(1))
    await pass(0)
    expect(latest.counters?.face).toBe(30)
    expect(setCalls).not.toHaveBeenCalled()
    act(() => latest.moveFace(-1))
    expect(latest.counters?.face).toBe(29)
    expect(setCalls).toHaveBeenCalledWith("UTC", { face: 29 })
  })

  it("sends taps that come while a write is on its way together afterwards, once", async () => {
    const write = later<unknown>()
    setCalls.mockImplementationOnce(() => write.promise)
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.moveFace(1))
    act(() => latest.moveFace(1))
    act(() => latest.moveSleep(1))
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: 14, face: 2, bathed: false })
    expect(setCalls).toHaveBeenCalledTimes(1)
    await act(async () => {
      write.resolve({ serverNowMs: Date.now(), day: day({ face: 1 }) })
      await Promise.resolve()
    })
    await pass(0)
    expect(setCalls).toHaveBeenCalledTimes(2)
    expect(setCalls).toHaveBeenLastCalledWith("UTC", { face: 2, sleepHalfHours: 14 })
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: 14, face: 2, bathed: false })
  })

  it("does not let a reading overwrite a tap that is on its way", async () => {
    const write = later<unknown>()
    setCalls.mockImplementationOnce(() => write.promise)
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.tapWater(2))
    expect(latest.counters?.water).toBe(5)
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await pass(0)
    expect(stateCalls).toHaveBeenCalledTimes(2)
    expect(latest.counters?.water).toBe(5)
    await act(async () => {
      write.resolve({ serverNowMs: Date.now(), day: day({ water: 5 }) })
      await Promise.resolve()
    })
    expect(latest.counters?.water).toBe(5)
  })

  it("goes back to what the database last said when a write fails, shows why, and reads again", async () => {
    stateCalls.mockImplementation(async () => state({ day: day({ water: 4 }) }))
    setCalls.mockRejectedValueOnce(new OathError("BAD_COUNT"))
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.tapWater(2))
    await pass(0)
    expect(latest.counters?.water).toBe(4)
    expect(latest.link).toBe("online")
    expect(stateCalls).toHaveBeenCalledTimes(2)
    // The reading after the failure is what puts the link back; the reason stays until something works.
  })

  it("says why a write failed", async () => {
    stateCalls.mockImplementationOnce(async () => state()).mockRejectedValue(new OathError("NO_CONNECTION"))
    setCalls.mockRejectedValueOnce(new OathError("NO_CONNECTION"))
    render()
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.moveFace(1))
    await pass(0)
    expect(latest.counters?.face).toBe(0)
    expect(latest.link).toBe("offline")
    expect(latest.problem).toBe("No connection. Waiting to reconnect.")
    expect(latest.canEdit).toBe(false)
  })

  it("ignores taps before the first reading and while there is no connection", async () => {
    stateCalls.mockRejectedValue(new OathError("NO_CONNECTION"))
    render()
    act(() => latest.tapWater(1))
    act(() => latest.moveFace(1))
    await pass(OATH_FIRST_READ_MS)
    act(() => latest.moveSleep(1))
    expect(setCalls).not.toHaveBeenCalled()
    expect(latest.counters).toBeNull()
  })
})

describe("useOath: a new day", () => {
  it("reads again when the local day changes, and shows the new counters", async () => {
    const before = Date.parse("2026-12-14T23:59:00Z")
    vi.setSystemTime(before)
    stateCalls.mockImplementationOnce(async () => state({ serverNowMs: before, run: run(before - 3600_000), day: day({ water: 8, face: 4 }) }))
    stateCalls.mockImplementation(async () => state({ day: day({ day: "2026-12-15", water: 0, face: 0 }), run: run(before - 3600_000) }))
    render()
    await pass(OATH_FIRST_READ_MS)
    expect(latest.counters).toEqual({ water: 8, sleepHalfHours: null, face: 4, bathed: false })
    await pass(OATH_TICK_CLOSED_MS * 2)
    expect(stateCalls.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(latest.counters).toEqual({ water: 0, sleepHalfHours: null, face: 0, bathed: false })
  })

  it("does not read more than once every 10 seconds while the days still disagree", async () => {
    const before = Date.parse("2026-12-14T23:59:50Z")
    vi.setSystemTime(before)
    stateCalls.mockImplementation(async () => state({ serverNowMs: Date.now(), day: day({ day: "2026-12-14" }) }))
    render(true)
    await pass(0)
    await pass(30_000)
    // 23:59:50 plus 30 seconds is the next day on the device; the database keeps saying the old day: one reading every 10 seconds at most.
    expect(stateCalls.mock.calls.length).toBeLessThanOrEqual(1 + Math.ceil(30_000 / OATH_DAY_RELOAD_MS))
  })
})
describe("useOath: what the pledge and the break path hand back (Packet OATH2C)", () => {
  it("shows a taken run and a broken one at once, without waiting for a reading", async () => {
    render(true)
    await pass(0)
    expect(latest.running).toBe(false)
    expect(latest.outsideUntilMs).toBeNull()
    act(() => latest.adoptRun({ ...run(NOW - 5000), outsideUntilMs: NOW + 3600000 }, NOW, 120))
    expect(latest.running).toBe(true)
    expect(latest.seconds).toBe(5)
    expect(latest.bestSeconds).toBe(120)
    expect(latest.outsideUntilMs).toBe(NOW + 3600000)
    act(() => latest.adoptRun(null, NOW, 900))
    expect(latest.running).toBe(false)
    expect(latest.seconds).toBe(0)
    expect(latest.bestSeconds).toBe(900)
    expect(latest.outsideUntilMs).toBeNull()
  })

  it("throws away a reading that was on its way when the run was handed in (it is older)", async () => {
    render(true)
    await pass(0)
    const slow = later<OathState>()
    stateCalls.mockImplementation(() => slow.promise)
    act(() => latest.reload())
    act(() => latest.adoptRun(run(NOW - 7000), NOW, null))
    await act(async () => {
      slow.resolve(state({ run: null }))
    })
    expect(latest.running).toBe(true)
  })

  it("adds one level of 200 ml for Drink water, and nothing when all three bottles are full", async () => {
    stateCalls.mockImplementation(async () => state({ day: day({ water: 11 }) }))
    render(true)
    await pass(0)
    act(() => latest.drinkWater())
    await pass(0)
    expect(setCalls).toHaveBeenCalledTimes(1)
    expect(setCalls.mock.calls[0][1]).toEqual({ water: 12 })
    act(() => latest.drinkWater())
    await pass(0)
    expect(setCalls).toHaveBeenCalledTimes(1)
  })
})
// AB:OATH.TESTS:END
