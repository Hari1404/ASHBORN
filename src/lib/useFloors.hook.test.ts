// @vitest-environment jsdom
import { StrictMode, act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real database client is never made: no test calls the network. The database is the stand-in of floorsFakeDb.ts.
vi.mock("@/lib/supabase", () => ({ supabase: null }))
// The reading of the floor that the Overview keeps for a few seconds (conditionFloors.ts) is replaced by a counter: the hook has to forget it when a setting is saved.
const forgot = vi.hoisted(() => ({ calls: 0 }))
vi.mock("@/lib/conditionFloors", () => ({
  forgetConditionFloors: () => {
    forgot.calls += 1
  },
}))

import { FloorsError, type FloorsLoaded } from "./floorsApi"
import { fakePorts, newWorld, type FakeWorld } from "./floorsFakeDb"
import { addDays } from "./floorsRules"
import { startFloors, type FloorsPorts } from "./floorsSync"
import { TimerError } from "./timerApi"
import { DAY_CHECK_MS, useFloors, type FloorsActions, type FloorsView } from "./useFloors"

// The tests of src/lib/useFloors.ts (Packet 13C; readings that join, Packet 13G). Time is the clock of the vitest fake timers for the intervals and the clock of the world for the day.
const DAY0 = "2026-03-01"

function noonOf(day: string): number {
  return Date.parse(day + "T12:00:00Z")
}

let w: FakeWorld
let ports: FloorsPorts
let view: FloorsView & FloorsActions
let root: Root | null = null
let container: HTMLElement | null = null
// calls of the database reading
let loads = 0
// one answer per entry for the next calls of load: a test holds a call this way
let loadHooks: Array<() => Promise<FloorsLoaded | null>> = []

function Harness() {
  view = useFloors(ports)
  return null
}

async function settle(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

async function mount(): Promise<void> {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(createElement(Harness))
    await vi.advanceTimersByTimeAsync(0)
  })
}

async function press<T>(button: () => Promise<T>): Promise<T> {
  let answer: T | undefined
  await act(async () => {
    const pending = button()
    await vi.advanceTimersByTimeAsync(0)
    answer = await pending
  })
  return answer as T
}

function setVisible(visible: boolean): void {
  Object.defineProperty(document, "visibilityState", { value: visible ? "visible" : "hidden", configurable: true })
}

function goTo(day: string): void {
  w.nowMs = noonOf(day)
  w.db.utcToday = day
}

function hold<T>(): { promise: Promise<T>; answer: (value: T) => void; fail: (error: unknown) => void } {
  let answer: (value: T) => void = () => {}
  let fail: (error: unknown) => void = () => {}
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve
    fail = reject
  })
  return { promise, answer, fail }
}

async function started(): Promise<void> {
  await startFloors(fakePorts(w))
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(Date.parse("2026-03-01T12:00:00Z"))
  w = newWorld(DAY0, noonOf(DAY0))
  const base = fakePorts(w)
  loads = 0
  forgot.calls = 0
  loadHooks = []
  ports = {
    ...base,
    load: async () => {
      loads += 1
      const next = loadHooks.shift()
      return next === undefined ? base.load() : next()
    },
  }
  setVisible(true)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
})

describe("useFloors: reading (Packet 13C)", () => {
  it("is loading first, then ready with the state, the looks of the seven floors and today", async () => {
    await started()
    await mount()
    expect(view.status).toBe("ready")
    expect(view.problem).toBeNull()
    expect(view.today).toBe(DAY0)
    expect(view.state?.attempts).toHaveLength(1)
    expect(view.looks).toHaveLength(7)
    expect(view.skipBlocked).toBeNull()
    expect(view.busy).toBe(false)
    expect(view.waitingOn).toBeNull()
  })

  it("shows loading before the first answer, and busy while a request runs", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    expect(view.status).toBe("loading")
    expect(view.busy).toBe(true)
    expect(view.state).toBeNull()
    const real = await fakePorts(w).load()
    await act(async () => {
      gate.answer(real)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.status).toBe("ready")
    expect(view.busy).toBe(false)
  })

  it("says not_started and never starts by itself; start() starts and says true", async () => {
    await mount()
    expect(view.status).toBe("not_started")
    expect(view.today).toBe(DAY0)
    expect(view.state).toBeNull()
    expect(w.db.tables).toBeNull()
    const ok = await press(() => view.start())
    expect(ok).toBe(true)
    expect(view.status).toBe("ready")
    expect(view.state?.attempts[0]?.startedOn).toBe(DAY0)
  })

  it("says false and problem when start() fails, and does not look started", async () => {
    await mount()
    w.down = new FloorsError("BAD_DAY", "no")
    const ok = await press(() => view.start())
    expect(ok).toBe(false)
    expect(view.status).toBe("problem")
    expect(view.problem).toBe("BAD_DAY")
    expect(view.busy).toBe(false)
    expect(w.db.tables).toBeNull()
  })

  it("is offline without a connection, keeps nothing, and is ready again when the connection is back", async () => {
    await started()
    w.down = new FloorsError("NO_CONNECTION")
    await mount()
    expect(view.status).toBe("offline")
    expect(view.problem).toBe("NO_CONNECTION")
    expect(view.state).toBeNull()
    expect(view.busy).toBe(false)
    w.down = null
    await press(() => view.refresh())
    expect(view.status).toBe("ready")
    expect(view.problem).toBeNull()
    expect(view.state).not.toBeNull()
  })

  it("says problem with the name of the error: a bad answer, a lost sign-in, an error of the timer, something else", async () => {
    await started()
    // the timer is asked only when a day has to be closed; a test can make it fail
    let timerFails: Error | null = null
    const base = ports
    ports = {
      ...base,
      openSession: async () => {
        if (timerFails !== null) throw timerFails
        return base.openSession()
      },
    }
    w.down = new FloorsError("BAD_REPLY", "x")
    await mount()
    expect(view.status).toBe("problem")
    expect(view.problem).toBe("BAD_REPLY")
    w.down = new FloorsError("NOT_SIGNED_IN")
    await press(() => view.refresh())
    expect(view.problem).toBe("NOT_SIGNED_IN")
    w.down = null
    goTo("2026-03-03")
    timerFails = new TimerError("NO_CONNECTION")
    await press(() => view.refresh())
    expect(view.status).toBe("offline")
    expect(view.problem).toBe("NO_CONNECTION")
    timerFails = new Error("boom")
    await press(() => view.refresh())
    expect(view.status).toBe("problem")
    expect(view.problem).toBe("UNKNOWN")
    timerFails = null
    await press(() => view.refresh())
    expect(view.status).toBe("ready")
    expect(view.problem).toBeNull()
  })

  it("closes the days of a gap on open and keeps them for the away sheet until a later read closes more", async () => {
    await started()
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    goTo("2026-03-04")
    await mount()
    expect(view.closed.map((r) => r.status)).toEqual(["hit", "miss", "miss"])
    expect(view.showAway).toBe(true)
    // a read that closes nothing leaves the away sheet as it was
    await press(() => view.refresh())
    expect(view.closed).toHaveLength(3)
    expect(view.showAway).toBe(true)
    // a read that closes a day replaces it
    w.scores["2026-03-04"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-05")
    await press(() => view.refresh())
    expect(view.closed.map((r) => [r.date, r.status])).toEqual([["2026-03-04", "hit"]])
    expect(view.showAway).toBe(false)
  })

  it("says which day a running session waits on", async () => {
    await started()
    goTo("2026-03-04")
    w.open = { started_at: "2026-03-02T10:00:00+00:00", tz: "UTC", status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
    await mount()
    expect(view.waitingOn).toBe("2026-03-02")
    expect(view.closed.map((r) => r.date)).toEqual([DAY0])
  })
})

describe("useFloors: the buttons (Packet 13C)", () => {
  it("gives the reason of the rules in skipBlocked, null when SKIP TODAY is allowed", async () => {
    await started()
    for (let i = 0; i < 13; i += 1) w.scores[addDays(DAY0, i)] = { minutes: 100, sessions: 1 }
    goTo(addDays(DAY0, 13))
    await mount()
    expect(view.skipBlocked).toBe("last_day")
    expect(view.state?.attempts[0]?.done).toBe(13)
  })

  it("skip(): stores the skip, shows it, and says blocked the second time", async () => {
    await started()
    await mount()
    expect(view.skipBlocked).toBeNull()
    const first = await press(() => view.skip())
    expect(first?.kind).toBe("done")
    expect(view.state?.pendingSkip).toBe(DAY0)
    expect(view.skipBlocked).toBe("already")
    const second = await press(() => view.skip())
    expect(second?.kind).toBe("blocked")
    expect(view.status).toBe("ready")
    expect(view.busy).toBe(false)
  })

  it("moveUp(): moves one floor, shows floor 2 as the current attempt, and nothing the second time", async () => {
    await started()
    for (let i = 0; i < 14; i += 1) w.scores[addDays(DAY0, i)] = { minutes: 100, sessions: 1 }
    goTo("2026-03-15")
    await mount()
    expect(view.state?.ready).toBe(true)
    const moved = await press(() => view.moveUp(1, "today"))
    expect(moved?.kind).toBe("done")
    expect(view.state?.ready).toBe(false)
    expect(view.state?.attempts[1]?.floor).toBe(2)
    const again = await press(() => view.moveUp(1, "today"))
    expect(again?.kind).toBe("nothing")
    expect(view.state?.attempts).toHaveLength(2)
  })

  it("setSetting(): says true and shows the new numbers, and says false with a problem when the database refuses", async () => {
    await started()
    await mount()
    const ok = await press(() => view.setSetting(1, 75, 10, 2))
    expect(ok).toBe(true)
    expect(view.state?.settings[0]).toEqual({ floor: 1, target: 75, days: 10, skips: 2 })
    const refused = await press(() => view.setSetting(1, 0, 10, 2))
    expect(refused).toBe(false)
    expect(view.status).toBe("problem")
    expect(view.problem).toBe("BAD_SETTING")
  })

  it("setGoodFrom(): says true and shows the number, empties it with null, and says false with a problem when the database refuses", async () => {
    await started()
    await mount()
    expect(view.goodFrom).toEqual({})
    expect(await press(() => view.setGoodFrom(1, 100))).toBe(true)
    expect(view.goodFrom).toEqual({ 1: 100 })
    expect(view.state?.settings[0]).toEqual({ floor: 1, target: 60, days: 14, skips: 1 })
    expect(await press(() => view.setGoodFrom(1, null))).toBe(true)
    expect(view.goodFrom).toEqual({})
    expect(await press(() => view.setGoodFrom(1, 0))).toBe(false)
    expect(view.status).toBe("problem")
    expect(view.problem).toBe("BAD_SETTING")
  })

  it("forgets what the Overview kept about the floor when a setting is saved, and not when the database refuses it", async () => {
    await started()
    await mount()
    expect(forgot.calls).toBe(0)
    await press(() => view.setGoodFrom(1, 100))
    expect(forgot.calls).toBe(1)
    await press(() => view.setSetting(1, 75, 10, 2))
    expect(forgot.calls).toBe(2)
    await press(() => view.setGoodFrom(1, 0))
    await press(() => view.setSetting(1, 0, 10, 2))
    expect(forgot.calls).toBe(2)
  })

  it("gives null from a button that failed, and the view says why", async () => {
    await started()
    await mount()
    w.down = new FloorsError("NO_CONNECTION")
    const answer = await press(() => view.skip())
    expect(answer).toBeNull()
    expect(view.status).toBe("offline")
  })
})

describe("useFloors: when it reads again (Packet 13C)", () => {
  it("reads when the page comes back to the front, and not when it goes away", async () => {
    await started()
    await mount()
    const before = loads
    setVisible(false)
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(loads).toBe(before)
    setVisible(true)
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(loads).toBe(before + 1)
  })

  it("reads at local midnight with the page open (and closes the day that ended), but not every minute", async () => {
    await started()
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    await mount()
    const before = loads
    await settle(DAY_CHECK_MS * 5)
    expect(loads).toBe(before)
    goTo("2026-03-02")
    await settle(DAY_CHECK_MS)
    expect(loads).toBe(before + 1)
    expect(view.today).toBe("2026-03-02")
    expect(view.closed.map((r) => [r.date, r.status])).toEqual([[DAY0, "hit"]])
    await settle(DAY_CHECK_MS * 5)
    expect(loads).toBe(before + 1)
  })

  it("does not read at midnight before Floors is read once (no day is known yet)", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    goTo("2026-03-02")
    const before = loads
    await settle(DAY_CHECK_MS * 3)
    expect(loads).toBe(before)
    gate.answer(null)
    await settle(0)
  })

  it("knows the new day at midnight also while Floors is not started", async () => {
    await mount()
    expect(view.status).toBe("not_started")
    expect(view.today).toBe(DAY0)
    const before = loads
    goTo("2026-03-02")
    await settle(DAY_CHECK_MS)
    expect(loads).toBe(before + 1)
    expect(view.status).toBe("not_started")
    expect(view.today).toBe("2026-03-02")
  })

  it("drops an old answer that arrives late (success), so the newest reading stays", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    expect(view.status).toBe("loading")
    await press(() => view.refresh())
    expect(view.status).toBe("ready")
    await act(async () => {
      gate.answer(null)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.status).toBe("ready")
    expect(view.state).not.toBeNull()
  })

  it("drops an old answer that arrives late (failure), so the newest reading stays", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    await press(() => view.refresh())
    expect(view.status).toBe("ready")
    await act(async () => {
      gate.fail(new FloorsError("NO_CONNECTION"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.status).toBe("ready")
    expect(view.problem).toBeNull()
  })

  it("does nothing after it is unmounted: the answer that comes late, the timer, and the page coming back", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    const shown = view
    await act(async () => {
      root?.unmount()
    })
    root = null
    const before = loads
    await act(async () => {
      gate.answer(null)
      await vi.advanceTimersByTimeAsync(0)
    })
    goTo("2026-03-09")
    await settle(DAY_CHECK_MS * 5)
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(loads).toBe(before)
    expect(view).toBe(shown)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("useFloors: the closed days are not lost to a second reading (Packet 13G)", () => {
  it("keeps the days of a gap when StrictMode opens the screen twice", async () => {
    await started()
    goTo("2026-03-04")
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(createElement(StrictMode, null, createElement(Harness)))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.closed.map((r) => r.status)).toEqual(["miss", "miss", "miss"])
    expect(view.showAway).toBe(true)
    expect(loads).toBe(1)
  })

  it("does not start a second reading when the page comes back while one is under way", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(loads).toBe(1)
    const real = await fakePorts(w).load()
    await act(async () => {
      gate.answer(real)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.status).toBe("ready")
  })
})
