// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real learnApi is replaced by a fake database, so no test ever calls the network. The reader and the facts are the real ones:
// the fake answers with the JSON the database sends (learn_state_json), so the whole path from the answer to the screen is tested.
const api = vi.hoisted(() => ({ learnState: vi.fn(), learnStart: vi.fn(), learnDone: vi.fn(), learnUndoDone: vi.fn(), learnUndoStart: vi.fn(), learnGatePass: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: null }))
vi.mock("@/lib/learnApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/learnApi")>()
  return { ...actual, ...api }
})
const zone = vi.hoisted(() => ({ fail: false }))
vi.mock("@/lib/timerApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/timerApi")>()
  return {
    ...actual,
    deviceTimeZone: () => {
      if (zone.fail) throw new actual.TimerError("BAD_TIMEZONE", "none")
      return "Asia/Kolkata"
    },
  }
})

import { readLearnState } from "@/lib/learnApi"
import { TimerError } from "@/lib/timerApi"
import { LEARN_TIME_JITTER_MS, keepLearnBase, learnProblemText, useLearnState, type LearnControls } from "./useLearnState"

const T0 = Date.parse("2026-11-30T10:00:00Z")

function item(extra: Record<string, unknown> = {}) {
  return { id: "PY-13", region: "python/D", started_at: "2026-11-30T09:00:00+00:00", started_day: "2026-11-30", done_at: null, done_day: null, ...extra }
}
function region() {
  return { key: "python/D", gate: "PYG-4", started_at: "2026-11-30T09:00:00+00:00", started_day: "2026-11-30", gate_passed_at: null, gate_passed_day: null, gate_set_aside_at: null, gate_set_aside_day: null }
}
// The JSON of the database, read by the real reader (so a mistake in a fixture is caught as BAD_REPLY, not hidden).
function answer(items: unknown[], serverNow = "2026-11-30T10:00:00+00:00") {
  return readLearnState({ server_now: serverNow, items, regions: items.length === 0 ? [] : [region()] })
}

let root: Root
let container: HTMLElement
let latest: LearnControls

function Probe() {
  latest = useLearnState()
  return null
}

async function mount() {
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(createElement(Probe))
  })
}
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(T0)
  zone.fail = false
  for (const fn of Object.values(api)) fn.mockReset()
  api.learnState.mockResolvedValue(answer([]))
})
afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
  vi.useRealTimers()
})

describe("reading", () => {
  it("reads once when it opens, and shows the facts", async () => {
    api.learnState.mockResolvedValue(answer([item()]))
    await mount()
    expect(api.learnState).toHaveBeenCalledTimes(1)
    expect(latest.loaded).toBe(true)
    expect(latest.problem).toBeNull()
    expect(latest.facts).toEqual({ items: { "PY-13": { startedDay: "2026-11-30", doneDay: null } }, regions: { "python/D": { startedDay: "2026-11-30", gatePassedDay: null, gateSetAsideDay: null } } })
  })

  it("before the first answer it is not loaded and has no server time", async () => {
    api.learnState.mockReturnValue(new Promise(() => {}))
    await mount()
    expect(latest.loaded).toBe(false)
    expect(latest.serverNowMs()).toBeNull()
    expect(latest.facts).toEqual({ items: {}, regions: {} })
  })

  it("a read that fails says why, stays not loaded, and the next read that works clears the words", async () => {
    api.learnState.mockRejectedValueOnce(new TimerError("NO_CONNECTION", "x"))
    await mount()
    expect(latest.loaded).toBe(false)
    expect(latest.problem).toBe(learnProblemText("NO_CONNECTION"))
    api.learnState.mockResolvedValue(answer([item()]))
    await act(async () => {
      window.dispatchEvent(new Event("online"))
    })
    await settle()
    expect(latest.loaded).toBe(true)
    expect(latest.problem).toBeNull()
  })

  it("reads again when the page comes back to the front, and not while it is hidden", async () => {
    await mount()
    expect(api.learnState).toHaveBeenCalledTimes(1)
    const visibility = vi.spyOn(document, "visibilityState", "get")
    visibility.mockReturnValue("hidden")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(api.learnState).toHaveBeenCalledTimes(1)
    visibility.mockReturnValue("visible")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(api.learnState).toHaveBeenCalledTimes(2)
    visibility.mockRestore()
  })

  it("the server time is the time of the last answer plus the time that has passed here", async () => {
    await mount()
    expect(latest.serverNowMs()).toBe(Date.parse("2026-11-30T10:00:00Z"))
    await act(async () => {
      vi.advanceTimersByTime(90_000)
    })
    expect(latest.serverNowMs()).toBe(Date.parse("2026-11-30T10:01:30Z"))
  })

  it("a small difference between two readings keeps the old base (the seconds never step back)", () => {
    const old = { serverMs: 1_000, localMs: 5_000 }
    expect(keepLearnBase(null, old, 6_000)).toBe(old)
    const near = { serverMs: 1_000 + LEARN_TIME_JITTER_MS - 1, localMs: 5_000 }
    expect(keepLearnBase(old, near, 5_000)).toBe(old)
    const far = { serverMs: 1_000 + LEARN_TIME_JITTER_MS, localMs: 5_000 }
    expect(keepLearnBase(old, far, 5_000)).toBe(far)
  })
})

describe("writing: the database answers, then the screen changes", () => {
  it("Start sends the item, its region and the time zone of the device, and the answer replaces the state", async () => {
    await mount()
    api.learnStart.mockResolvedValue(answer([item()]))
    let result: unknown
    await act(async () => {
      result = await latest.start("PY-13", "python/D")
    })
    expect(api.learnStart).toHaveBeenCalledWith("PY-13", "python/D", "Asia/Kolkata")
    expect(result).toEqual({ ok: true })
    expect(latest.facts.items["PY-13"]).toEqual({ startedDay: "2026-11-30", doneDay: null })
    expect(latest.busy).toBe(false)
  })

  it("Done and Undo", async () => {
    api.learnState.mockResolvedValue(answer([item()]))
    await mount()
    api.learnDone.mockResolvedValue(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    await act(async () => {
      await latest.done("PY-13")
    })
    expect(api.learnDone).toHaveBeenCalledWith("PY-13", "Asia/Kolkata")
    expect(latest.facts.items["PY-13"]?.doneDay).toBe("2026-11-30")
    api.learnUndoDone.mockResolvedValue(answer([item()]))
    await act(async () => {
      await latest.undo("PY-13")
    })
    expect(api.learnUndoDone).toHaveBeenCalledWith("PY-13")
    expect(latest.facts.items["PY-13"]?.doneDay).toBeNull()
  })

  it("Undo Start takes the item back to not started: the facts of the answer replace the old ones (Packet C1c)", async () => {
    api.learnState.mockResolvedValue(answer([item()]))
    await mount()
    expect(latest.facts.items["PY-13"]).toEqual({ startedDay: "2026-11-30", doneDay: null })
    api.learnUndoStart.mockResolvedValue(answer([]))
    let result: unknown
    await act(async () => {
      result = await latest.undoStart("PY-13")
    })
    expect(api.learnUndoStart).toHaveBeenCalledWith("PY-13")
    expect(result).toEqual({ ok: true })
    expect(latest.facts.items["PY-13"]).toBeUndefined()
    expect(latest.busy).toBe(false)
    expect(latest.problem).toBeNull()
  })

  it("a refused Undo Start (time is logged) says why in plain words, keeps the item started, and does not read again", async () => {
    api.learnState.mockResolvedValue(answer([item()]))
    await mount()
    api.learnUndoStart.mockRejectedValue(new TimerError("LEARN_HAS_TIME", "x"))
    let result: unknown
    await act(async () => {
      result = await latest.undoStart("PY-13")
    })
    expect(result).toEqual({ ok: false, kind: "LEARN_HAS_TIME", text: learnProblemText("LEARN_HAS_TIME") })
    expect(learnProblemText("LEARN_HAS_TIME")).toBe("Time is logged on this item, so the start can't be undone.")
    expect(latest.facts.items["PY-13"]).toBeDefined()
    expect(api.learnState).toHaveBeenCalledTimes(1)
  })

  it("an Undo Start that finds the item done (done on another device) shows the true state: a read follows", async () => {
    api.learnState.mockResolvedValueOnce(answer([item()]))
    await mount()
    api.learnUndoStart.mockRejectedValue(new TimerError("LEARN_ALREADY_DONE", "x"))
    api.learnState.mockResolvedValue(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    let result: unknown
    await act(async () => {
      result = await latest.undoStart("PY-13")
    })
    await settle()
    expect(result).toEqual({ ok: false, kind: "LEARN_ALREADY_DONE", text: learnProblemText("LEARN_ALREADY_DONE") })
    expect(api.learnState).toHaveBeenCalledTimes(2)
    expect(latest.facts.items["PY-13"]?.doneDay).toBe("2026-11-30")
  })

  it("an Undo Start waits like any other write: nothing changes until the answer, and a second write is BUSY", async () => {
    api.learnState.mockResolvedValue(answer([item()]))
    await mount()
    let release: (value: unknown) => void = () => {}
    api.learnUndoStart.mockReturnValue(new Promise((resolve) => (release = resolve)))
    let first: Promise<unknown> = Promise.resolve()
    await act(async () => {
      first = latest.undoStart("PY-13")
    })
    expect(latest.busy).toBe(true)
    expect(latest.facts.items["PY-13"]).toBeDefined() // no optimistic change
    let second: unknown
    await act(async () => {
      second = await latest.undoStart("PY-13")
    })
    expect(second).toEqual({ ok: false, kind: "BUSY", text: learnProblemText("BUSY") })
    expect(api.learnUndoStart).toHaveBeenCalledTimes(1)
    await act(async () => {
      release(answer([]))
      await first
    })
    expect(latest.facts.items["PY-13"]).toBeUndefined()
  })

  it("nothing changes on the screen until the database has answered, and only one write runs at a time", async () => {
    await mount()
    let release: (value: unknown) => void = () => {}
    api.learnStart.mockReturnValue(new Promise((resolve) => (release = resolve)))
    let first: Promise<unknown> = Promise.resolve()
    await act(async () => {
      first = latest.start("PY-13", "python/D")
    })
    expect(latest.busy).toBe(true)
    expect(latest.facts.items["PY-13"]).toBeUndefined() // no optimistic change
    let second: unknown
    await act(async () => {
      second = await latest.done("PY-13")
    })
    expect(second).toEqual({ ok: false, kind: "BUSY", text: learnProblemText("BUSY") })
    expect(api.learnDone).not.toHaveBeenCalled()
    await act(async () => {
      release(answer([item()]))
      await first
    })
    expect(latest.busy).toBe(false)
    expect(latest.facts.items["PY-13"]).toBeDefined()
  })

  it("a refused Undo leaves the state as it was, says why, and does not read again", async () => {
    api.learnState.mockResolvedValue(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    await mount()
    api.learnUndoDone.mockRejectedValue(new TimerError("LEARN_GATE_PASSED", "x"))
    let result: unknown
    await act(async () => {
      result = await latest.undo("PY-13")
    })
    expect(result).toEqual({ ok: false, kind: "LEARN_GATE_PASSED", text: learnProblemText("LEARN_GATE_PASSED") })
    expect(latest.facts.items["PY-13"]?.doneDay).toBe("2026-11-30")
    expect(api.learnState).toHaveBeenCalledTimes(1)
  })

  // A gate pass is final (DECISIONS_LEARN.md 19o), so what the screen shows must always be what the database said (CONNECTIONS.md C91).
  function passedAnswer() {
    return readLearnState({
      server_now: "2026-11-30T10:00:00+00:00",
      items: [item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })],
      regions: [{ ...region(), gate_passed_at: "2026-11-30T10:00:00+00:00", gate_passed_day: "2026-11-30" }],
    })
  }

  it("Pass a gate sends the tag and the time zone of the device, and the answer replaces the facts: the gate is passed only once the database has said so (Packet D)", async () => {
    api.learnState.mockResolvedValue(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    await mount()
    expect(latest.facts.regions["python/D"]?.gatePassedDay).toBeNull()
    api.learnGatePass.mockResolvedValue(passedAnswer())
    let result: unknown
    await act(async () => {
      result = await latest.gatePass("PYG-4")
    })
    expect(api.learnGatePass).toHaveBeenCalledWith("PYG-4", "Asia/Kolkata")
    expect(result).toEqual({ ok: true })
    expect(latest.facts.regions["python/D"]?.gatePassedDay).toBe("2026-11-30")
    expect(latest.busy).toBe(false)
    expect(latest.problem).toBeNull()
  })

  it("a refused pass says why in plain words and leaves the gate unpassed", async () => {
    api.learnState.mockResolvedValue(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    await mount()
    api.learnGatePass.mockRejectedValue(new TimerError("LEARN_BAD_GATE", "x"))
    let result: unknown
    await act(async () => {
      result = await latest.gatePass("PYG-4")
    })
    expect(result).toEqual({ ok: false, kind: "LEARN_BAD_GATE", text: learnProblemText("LEARN_BAD_GATE") })
    expect(latest.facts.regions["python/D"]?.gatePassedDay).toBeNull()
    expect(api.learnState).toHaveBeenCalledTimes(1)
  })

  it("a pass whose answer did not come back is followed by a read, and a pass that did reach the server then shows as passed", async () => {
    api.learnState.mockResolvedValueOnce(answer([item({ done_at: "2026-11-30T09:30:00+00:00", done_day: "2026-11-30" })]))
    await mount()
    api.learnGatePass.mockRejectedValue(new TimerError("NO_CONNECTION", "timed out"))
    api.learnState.mockResolvedValue(passedAnswer()) // the write did reach the server
    let result: { ok: boolean } | undefined
    await act(async () => {
      result = await latest.gatePass("PYG-4")
    })
    await settle()
    expect(result?.ok).toBe(false)
    expect(api.learnState).toHaveBeenCalledTimes(2)
    expect(latest.facts.regions["python/D"]?.gatePassedDay).toBe("2026-11-30")
  })

  it("a write that may or may not have reached the server is followed by a read, and the screen shows what is true", async () => {
    await mount()
    api.learnStart.mockRejectedValue(new TimerError("NO_CONNECTION", "timed out"))
    api.learnState.mockResolvedValue(answer([item()])) // the write did reach the server
    await act(async () => {
      await latest.start("PY-13", "python/D")
    })
    await settle()
    expect(api.learnState).toHaveBeenCalledTimes(2)
    expect(latest.facts.items["PY-13"]).toBeDefined()
  })

  it("an answer that cannot be read, an unknown error and LEARN_NOT_STARTED are followed by a read too", async () => {
    await mount()
    for (const error of [new TimerError("BAD_REPLY", "x"), new Error("boom"), new TimerError("LEARN_NOT_STARTED", "x")]) {
      api.learnState.mockClear()
      api.learnDone.mockRejectedValueOnce(error)
      await act(async () => {
        await latest.done("PY-13")
      })
      await settle()
      expect(api.learnState).toHaveBeenCalledTimes(1)
    }
  })

  it("a device without a time zone sends nothing", async () => {
    await mount()
    zone.fail = true
    let result: unknown
    await act(async () => {
      result = await latest.start("PY-13", "python/D")
    })
    expect(result).toEqual({ ok: false, kind: "BAD_TIMEZONE", text: learnProblemText("BAD_TIMEZONE") })
    expect(api.learnStart).not.toHaveBeenCalled()
  })

  it("an older read that answers after a newer read is dropped, also when the write in between failed", async () => {
    let releaseOld: (value: unknown) => void = () => {}
    api.learnState.mockReturnValueOnce(new Promise((resolve) => (releaseOld = resolve)))
    await mount() // the first read is still out
    api.learnStart.mockRejectedValue(new TimerError("NO_CONNECTION", "timed out")) // the write reached the server, the answer did not come back
    api.learnState.mockResolvedValue(answer([item()])) // the read that follows the failed write sees the write
    await act(async () => {
      await latest.start("PY-13", "python/D")
    })
    await settle()
    expect(latest.facts.items["PY-13"]).toBeDefined()
    await act(async () => {
      releaseOld(answer([])) // the old picture arrives late
    })
    expect(latest.facts.items["PY-13"]).toBeDefined()
  })

  it("a read that began before a write answered is dropped: it must not undo the write", async () => {
    let releaseRead: (value: unknown) => void = () => {}
    api.learnState.mockReturnValueOnce(new Promise((resolve) => (releaseRead = resolve)))
    await mount() // the first read is still out
    api.learnStart.mockResolvedValue(answer([item()]))
    await act(async () => {
      await latest.start("PY-13", "python/D")
    })
    expect(latest.facts.items["PY-13"]).toBeDefined()
    await act(async () => {
      releaseRead(answer([])) // the old picture arrives late
    })
    expect(latest.facts.items["PY-13"]).toBeDefined()
  })
})

describe("the words and the end", () => {
  it("every error has plain words, and no word is empty", () => {
    for (const kind of ["BUSY", "NO_CONNECTION", "NOT_SIGNED_IN", "NOT_READY", "BAD_TIMEZONE", "BAD_REPLY", "UNKNOWN", "LEARN_NOT_STARTED", "LEARN_ALREADY_DONE", "LEARN_HAS_TIME", "LEARN_GATE_PASSED", "LEARN_GATE_STARTED", "LEARN_BAD_ITEM", "LEARN_BAD_REGION", "LEARN_BAD_GATE", "LEARN_BAD_TZ", "LEARN_SESSION_NOT_FOUND", "LEARN_BAD_LABEL", "LEARN_WITH_TAG", "LEARN_NOT_FINISHED"] as const) {
      expect(learnProblemText(kind).length, kind).toBeGreaterThan(10)
    }
  })

  it("leaving the screen while a write is out changes nothing and throws nothing", async () => {
    await mount()
    let release: (value: unknown) => void = () => {}
    api.learnStart.mockReturnValue(new Promise((resolve) => (release = resolve)))
    let pending: Promise<unknown> = Promise.resolve()
    await act(async () => {
      pending = latest.start("PY-13", "python/D")
    })
    await act(async () => {
      root.unmount()
    })
    root = createRoot(container) // so afterEach can unmount again
    await act(async () => {
      release(answer([item()]))
      await pending
    })
  })
})
