// @vitest-environment jsdom
import { StrictMode, act, createElement, useEffect, useLayoutEffect, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock("./learnMotion", () => ({ prefersReducedMotion: () => motion.reduced }))

import { END_FRESH_MS } from "./learnFinish"
import type { ButtonAction, ButtonMode } from "./learnStart"
import { useLearnFinish, type LearnFinish } from "./useLearnFinish"
import type { LearnWriteResult } from "./useLearnState"

// When the finish plays (useLearnFinish.ts). A Probe draws the five elements the card draws and hands the hook's answer out; element.animate is a recording stand-in (jsdom has none).
// The point of these tests is the TIMING: the answered End and the finished picture arrive in either order, and the finish plays once, only for an End that was answered with ok, and only while that answer is fresh.

const OK: LearnWriteResult = { ok: true }
const LOST: LearnWriteResult = { ok: false, kind: "NO_CONNECTION", text: "No connection." }
const ALL = 28 // stamp, sweep, ring, dip and 24 sparks

class FakeAnimation {
  cancelled = false
  onfinish: (() => void) | null = null
  cancel(): void {
    this.cancelled = true
  }
}
type Call = { el: HTMLElement; anim: FakeAnimation }
let calls: Call[] = []

let root: Root | null = null
let container: HTMLElement | null = null
let api: LearnFinish | null = null
const clock = { now: 0 }
const seen = { atLayout: -1 } // how many animations existed when a layout effect declared AFTER the hook ran (-1: it has not run yet)
const vibrate = vi.fn((pattern: number[]) => pattern.length > 0)

function Probe({ mode }: { mode: ButtonMode | null }): ReactElement {
  const finish = useLearnFinish(mode)
  // Declared after the hook, so it runs after the hook's own layout effect and before any normal effect. act() flushes both kinds, so only this tells them apart.
  useLayoutEffect(() => {
    seen.atLayout = calls.length
  })
  useEffect(() => {
    api = finish
  })
  return createElement(
    "section",
    { ref: finish.titleRef },
    createElement("span", { ref: finish.sweepRef }),
    createElement("span", { ref: finish.stampRef }),
    createElement("span", { ref: finish.wellRef }),
    createElement("span", { ref: finish.layerRef }),
  )
}

function show(mode: ButtonMode | null, strict = false): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  const probe = createElement(Probe, { mode })
  act(() => root?.render(strict ? createElement(StrictMode, null, probe) : probe))
}
function wrapped(send: () => Promise<LearnWriteResult>): (action: ButtonAction) => Promise<LearnWriteResult> {
  if (api === null) throw new Error("not drawn yet")
  return api.wrap(send)
}
async function press(action: ButtonAction, result: LearnWriteResult): Promise<LearnWriteResult> {
  let out: LearnWriteResult = OK
  await act(async () => {
    out = await wrapped(async () => result)(action)
  })
  return out
}
const sparksLeft = (): number => container?.querySelectorAll("i").length ?? 0

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  calls = []
  api = null
  seen.atLayout = -1
  motion.reduced = false
  clock.now = 0
  vibrate.mockClear()
  vi.spyOn(performance, "now").mockImplementation(() => clock.now)
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: function (this: HTMLElement) {
      const anim = new FakeAnimation()
      calls.push({ el: this, anim })
      return anim
    },
  })
  Object.defineProperty(navigator, "vibrate", { configurable: true, writable: true, value: vibrate })
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  delete (HTMLElement.prototype as { animate?: unknown }).animate
  delete (navigator as { vibrate?: unknown }).vibrate
  vi.restoreAllMocks()
})

describe("the finish plays when an End is answered with ok and the card draws the item as finished", () => {
  it("the answer comes first, the finished picture after it", async () => {
    show("started")
    await press("end", OK)
    expect(calls).toHaveLength(0) // the card still shows it as started: not yet
    show("finished")
    expect(calls).toHaveLength(ALL)
  })
  it("the finished picture comes first, the answer after it", async () => {
    show("started")
    let release: (r: LearnWriteResult) => void = () => undefined
    const slow = new Promise<LearnWriteResult>((resolve) => (release = resolve))
    let pressed: Promise<LearnWriteResult> | null = null
    act(() => {
      pressed = wrapped(() => slow)("end")
    })
    show("finished")
    expect(calls).toHaveLength(0) // drawn finished, but no answer has come
    await act(async () => {
      release(OK)
      await pressed
    })
    expect(calls).toHaveLength(ALL)
  })
  it("gives the answer back unchanged", async () => {
    show("started")
    expect(await press("end", OK)).toBe(OK)
    expect(await press("end", LOST)).toBe(LOST)
  })
  it("lets a write that fails pass on (the button catches it), and plays nothing for it", async () => {
    show("started")
    const boom = wrapped(async () => {
      throw new Error("boom")
    })
    await act(async () => {
      await expect(boom("end")).rejects.toThrow("boom")
    })
    show("finished")
    expect(calls).toHaveLength(0)
  })
  it("plays it before the first picture (in a layout effect): the animations exist when the commit is done", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    expect(seen.atLayout).toBe(ALL) // all of them already existed in the same commit, before any normal effect: a normal effect would show the stamp lying finished for one frame and then jump back
    expect(calls.map((c) => c.el.tagName)).toContain("I")
    expect(vibrate).toHaveBeenCalledWith([20, 40, 30])
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
  it("with less motion only the stamp plays", async () => {
    motion.reduced = true
    show("started")
    await press("end", OK)
    show("finished")
    expect(calls).toHaveLength(1)
    expect(sparksLeft()).toBe(0)
    expect(vibrate).not.toHaveBeenCalled()
  })
})

describe("the finish plays ONCE", () => {
  it("another draw of the same finished item plays nothing more", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    show("finished")
    show("finished")
    expect(calls).toHaveLength(ALL)
  })
  it("finished, then not, then finished again, plays nothing the second time (no End was answered)", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    show("started")
    show("finished")
    expect(calls).toHaveLength(ALL)
  })
  it("StrictMode (effects run twice in development) still plays it exactly once", async () => {
    show("started", true)
    await press("end", OK)
    show("finished", true)
    expect(calls).toHaveLength(ALL)
    expect(calls.filter((c) => c.anim.cancelled)).toHaveLength(0) // and nothing the clean-up of the first run cancelled
  })
  it("a second answered End on a finished card (it cannot be pressed, but the rule must hold) starts a new play and cancels the first: never two plays at once", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    await press("end", OK)
    expect(calls).toHaveLength(ALL * 2)
    expect(calls.filter((c) => !c.anim.cancelled)).toHaveLength(ALL)
    expect(calls.slice(0, ALL).every((c) => c.anim.cancelled)).toBe(true)
  })
})

describe("the finish does NOT play", () => {
  it("when the card opens on an item that is already finished", () => {
    show("finished")
    expect(calls).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalled()
  })
  it("when the card opens on a finished item in StrictMode", () => {
    show("finished", true)
    expect(calls).toHaveLength(0)
  })
  it("for a Start, however it was answered", async () => {
    show("idle")
    await press("start-own", OK)
    show("started")
    await press("start-co", OK)
    expect(calls).toHaveLength(0)
  })
  it("for an Undo", async () => {
    show("finished")
    await press("undo", OK)
    show("started")
    expect(calls).toHaveLength(0)
  })
  it("for an End whose write was lost, even when the follow-up read then shows the item finished", async () => {
    show("started")
    await press("end", LOST)
    show("finished")
    expect(calls).toHaveLength(0)
  })
  it("for an End answered too long ago (the picture came after END_FRESH_MS)", async () => {
    show("started")
    clock.now = 100
    await press("end", OK)
    clock.now = 100 + END_FRESH_MS + 1
    show("finished")
    expect(calls).toHaveLength(0)
  })
  it("but it does for an End answered exactly END_FRESH_MS ago", async () => {
    show("started")
    clock.now = 100
    await press("end", OK)
    clock.now = 100 + END_FRESH_MS
    show("finished")
    expect(calls).toHaveLength(ALL)
  })
  it("when a new press came in between: it drops the End that was waiting", async () => {
    show("started")
    await press("end", OK)
    await press("start-own", OK) // any new press
    show("finished")
    expect(calls).toHaveLength(0)
  })
  it("on a card that cannot start or end anything (no mode)", () => {
    show(null)
    show(null)
    expect(calls).toHaveLength(0)
  })
})

describe("the clean-up", () => {
  it("stops everything and takes the sparks away when the item stops being finished (Undo)", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    expect(sparksLeft()).toBe(24)
    show("started")
    expect(calls.every((c) => c.anim.cancelled)).toBe(true)
    expect(sparksLeft()).toBe(0)
  })
  it("stops everything and takes the sparks away when the card goes away", async () => {
    show("started")
    await press("end", OK)
    show("finished")
    act(() => root?.unmount())
    root = null
    expect(calls.every((c) => c.anim.cancelled)).toBe(true)
  })
  it("an answered End that never got its picture plays nothing after the card is gone", async () => {
    show("started")
    await press("end", OK)
    act(() => root?.unmount())
    root = null
    expect(calls).toHaveLength(0)
  })
})
