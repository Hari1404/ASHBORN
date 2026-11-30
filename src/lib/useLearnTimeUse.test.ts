// @vitest-environment jsdom
import { act, createElement, StrictMode, useEffect } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The real learnApi is replaced by a fake database call, so no test ever calls the network. The reader of the rows (readLearnTimeUse) has its own tests in learnApi.test.ts;
// here the hook is tested: when it reads, what it says before and after a read, and that only the newest read counts.
const api = vi.hoisted(() => ({ learnTimeUse: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: null }))
vi.mock("@/lib/learnApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/learnApi")>()
  return { ...actual, ...api }
})

import type { LearnSessionUse } from "@/lib/learnRules"
import { TimerError } from "@/lib/timerApi"
import { useLearnTimeUse, type LearnTimeUse } from "./useLearnTimeUse"

function session(what: string | null, seconds: number): LearnSessionUse {
  return { what, via: null, kind: what === null ? null : "first", finished: null, seconds }
}
const LIST_A: LearnSessionUse[] = [session("item:PY-13", 600), session(null, 90)]
const LIST_B: LearnSessionUse[] = [session("item:PY-13", 1200)]

let root: Root
let container: HTMLElement
let latest: LearnTimeUse

function Probe() {
  const value = useLearnTimeUse()
  useEffect(() => {
    latest = value // handed out after the commit, never during the render
  })
  return null
}

async function mount(strict = false) {
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(strict ? createElement(StrictMode, null, createElement(Probe)) : createElement(Probe))
  })
}
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
}
async function pageComesBack() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await settle()
}
async function connectionReturns() {
  await act(async () => {
    window.dispatchEvent(new Event("online"))
  })
  await settle()
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  api.learnTimeUse.mockReset()
  api.learnTimeUse.mockResolvedValue(LIST_A)
})
afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
  vi.useRealTimers()
})

describe("the time is not known until it has been read", () => {
  it("is null before the first answer (not 0, not an empty list)", async () => {
    api.learnTimeUse.mockReturnValue(new Promise(() => {}))
    await mount()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(1)
    expect(latest.sessions).toBeNull()
  })

  it("reads once when it opens, and hands on the list", async () => {
    await mount()
    await settle()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(1)
    expect(latest.sessions).toEqual(LIST_A)
  })

  it("an empty list is a time that WAS read (nothing logged): it is not null", async () => {
    api.learnTimeUse.mockResolvedValue([])
    await mount()
    await settle()
    expect(latest.sessions).not.toBeNull()
    expect(latest.sessions).toEqual([])
  })

  it("a read that fails leaves the time not known (null), and it does not throw", async () => {
    api.learnTimeUse.mockRejectedValue(new TimerError("NO_CONNECTION", "x"))
    await mount()
    await settle()
    expect(latest.sessions).toBeNull()
  })

  it("a read that fails after a good one drops the old list: an old number is not kept", async () => {
    await mount()
    await settle()
    expect(latest.sessions).toEqual(LIST_A)
    api.learnTimeUse.mockRejectedValue(new TimerError("NO_CONNECTION", "x"))
    await pageComesBack()
    expect(latest.sessions).toBeNull()
  })

  it("a read that fails is followed by a good one when the connection returns", async () => {
    api.learnTimeUse.mockRejectedValueOnce(new TimerError("NO_CONNECTION", "x"))
    await mount()
    await settle()
    expect(latest.sessions).toBeNull()
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await connectionReturns()
    expect(latest.sessions).toEqual(LIST_B)
  })

  it("any rejection counts as not known, also one that is not a TimerError", async () => {
    api.learnTimeUse.mockRejectedValue(new Error("boom"))
    await mount()
    await settle()
    expect(latest.sessions).toBeNull()
  })
})

describe("when it reads again", () => {
  it("reads again when the page comes back to the front, and not while it is hidden", async () => {
    await mount()
    await settle()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(1)
    const visibility = vi.spyOn(document, "visibilityState", "get")
    visibility.mockReturnValue("hidden")
    await pageComesBack()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(1)
    visibility.mockReturnValue("visible")
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await pageComesBack()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(2)
    expect(latest.sessions).toEqual(LIST_B)
    visibility.mockRestore()
  })

  it("reads again when the connection returns", async () => {
    await mount()
    await settle()
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await connectionReturns()
    expect(api.learnTimeUse).toHaveBeenCalledTimes(2)
    expect(latest.sessions).toEqual(LIST_B)
  })

  it("reload() reads again and is done when the new list is in", async () => {
    await mount()
    await settle()
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await act(async () => {
      await latest.reload()
    })
    expect(api.learnTimeUse).toHaveBeenCalledTimes(2)
    expect(latest.sessions).toEqual(LIST_B)
  })

  it("does not read again by itself: no timer, no read after a long wait", async () => {
    await mount()
    await settle()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
    })
    expect(api.learnTimeUse).toHaveBeenCalledTimes(1)
  })
})

describe("only the newest read counts", () => {
  it("an older read that answers after a newer one is dropped", async () => {
    let releaseOld: (value: LearnSessionUse[]) => void = () => {}
    api.learnTimeUse.mockReturnValueOnce(new Promise<LearnSessionUse[]>((resolve) => (releaseOld = resolve)))
    await mount() // the first read is still out
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await connectionReturns() // a newer read answers first
    expect(latest.sessions).toEqual(LIST_B)
    await act(async () => {
      releaseOld(LIST_A) // the old picture arrives late
    })
    expect(latest.sessions).toEqual(LIST_B)
  })

  it("an older read that FAILS after a newer one worked does not turn the time back into not known", async () => {
    let rejectOld: (reason: unknown) => void = () => {}
    api.learnTimeUse.mockReturnValueOnce(new Promise<LearnSessionUse[]>((_, reject) => (rejectOld = reject)))
    await mount()
    api.learnTimeUse.mockResolvedValue(LIST_B)
    await connectionReturns()
    expect(latest.sessions).toEqual(LIST_B)
    await act(async () => {
      rejectOld(new TimerError("NO_CONNECTION", "late"))
    })
    expect(latest.sessions).toEqual(LIST_B)
  })
})

describe("strict mode, the end, and the shape", () => {
  it("in strict mode (the effects run twice) the list still arrives", async () => {
    await mount(true)
    await settle()
    expect(latest.sessions).toEqual(LIST_A)
  })

  it("leaving the screen while a read is out changes nothing and throws nothing, and nothing is read after it", async () => {
    let release: (value: LearnSessionUse[]) => void = () => {}
    api.learnTimeUse.mockReturnValue(new Promise<LearnSessionUse[]>((resolve) => (release = resolve)))
    await mount()
    await act(async () => {
      root.unmount()
    })
    root = createRoot(container) // so afterEach can unmount again
    await act(async () => {
      release(LIST_A)
    })
    api.learnTimeUse.mockClear()
    await connectionReturns()
    await pageComesBack()
    expect(api.learnTimeUse).not.toHaveBeenCalled()
  })

  it("hands on the same object while nothing has changed (a screen that memoises on it does not redo its work)", async () => {
    await mount()
    await settle()
    const first = latest
    await act(async () => {
      root.render(createElement(Probe))
    })
    expect(latest).toBe(first)
  })
})
