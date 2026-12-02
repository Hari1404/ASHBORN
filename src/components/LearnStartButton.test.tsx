// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"
import { HOLD_MS, PRESS_TAP_MS, TAP_GAP_MS, TAP_SETTLE_MS, UNDO_TAPS, type ButtonAction, type EndGate } from "@/lib/learnStart"
import { SOFT_DONE_MINUTES } from "@/lib/learnRules"
import type { LearnWriteResult } from "@/lib/useLearnState"
import LearnStartButton, { type LearnStartButtonProps } from "./LearnStartButton"

// The Start / End button (Packet B2, chunk 3b), drawn into jsdom with a fake card: what it MEANS is tested in learnStart.test.ts, here the gestures, the lock, the warning
// and the plain words are driven through real pointer and key events with fake timers. jsdom has no layout and no css: the css is checked as text at the end.
let root: Root | null = null
let container: HTMLElement | null = null

const OPEN: EndGate = { allowed: true }
const OK: LearnWriteResult = { ok: true }

type Fake = { onAction: Mock<(a: ButtonAction) => Promise<LearnWriteResult>>; getEndGate: Mock<() => EndGate> }
type Over = Partial<Omit<LearnStartButtonProps, "onAction" | "getEndGate">> & { getEndGate?: Mock<() => EndGate> }

function props(over: Over = {}): Omit<LearnStartButtonProps, "onAction" | "getEndGate"> & Fake {
  const onAction = vi.fn<(a: ButtonAction) => Promise<LearnWriteResult>>(async () => OK)
  const getEndGate = vi.fn<() => EndGate>(() => OPEN)
  return { itemId: "PY-1", mode: "idle", firstPassSeconds: 0, getEndGate, onAction, ...over }
}

function show(p: LearnStartButtonProps): void {
  if (container === null) {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  }
  act(() => root?.render(createElement(LearnStartButton, p)))
}

function q(selector: string): HTMLElement {
  const el = container?.querySelector<HTMLElement>(selector) ?? null
  if (el === null) throw new Error("not found: " + selector)
  return el
}
const btn = (): HTMLButtonElement => q("button") as HTMLButtonElement
const hint = (): string => q(".ab-learn-sbhint").textContent ?? ""
const phase = (): string | null => btn().getAttribute("data-phase")
const wrap = (): HTMLElement => q(".ab-learn-sb")

function pointer(type: string): Event {
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 })
}
function key(type: string, k: string, repeat = false): Event {
  return new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, repeat })
}
const wait = async (ms: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}
async function tap(): Promise<void> {
  await act(async () => {
    btn().dispatchEvent(pointer("pointerdown"))
    await vi.advanceTimersByTimeAsync(40)
    btn().dispatchEvent(pointer("pointerup"))
  })
}
async function hold(ms = HOLD_MS + 200): Promise<void> {
  await act(async () => {
    btn().dispatchEvent(pointer("pointerdown"))
    await vi.advanceTimersByTimeAsync(ms)
    btn().dispatchEvent(pointer("pointerup"))
  })
}
const actions = (p: Fake): string[] => p.onAction.mock.calls.map((c) => c[0])

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // The Hold Button watches its own size; jsdom has no ResizeObserver.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.useFakeTimers()
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("LearnStartButton: the words", () => {
  it("shows the words of each mode, from learnStart.buttonWords", () => {
    show(props({ mode: "idle" }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Start on my own")
    expect(hint()).toBe("Triple tap \u00b7 hold for Coursera")
    show(props({ mode: "started" }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    expect(hint()).toBe("Hold to end\nTap 6 times to undo start")
    show(props({ mode: "finished" }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Finished")
    expect(hint()).toBe("Hold to undo")
    show(props({ mode: "locked" }))
    expect(q(".ab-learn-sbmain").textContent).toBe("Locked")
    expect(hint()).toBe("Finish what comes first")
  })

  it("draws the fill words in the fill: Start, Ending, Undoing", () => {
    const fillWord = (): string => q(".hb-fill .ab-learn-sbfill").textContent ?? ""
    show(props({ mode: "idle" }))
    expect(fillWord()).toBe("Start")
    show(props({ mode: "started" }))
    expect(fillWord()).toBe("Ending")
    show(props({ mode: "finished" }))
    expect(fillWord()).toBe("Undoing")
  })

  it("is shut for a locked item and while the card says disabled: a hold sends nothing", async () => {
    const p = props({ mode: "locked" })
    show(p)
    expect(btn().disabled).toBe(true)
    await hold()
    expect(p.onAction).not.toHaveBeenCalled()
    const d = props({ mode: "idle", disabled: true })
    show(d)
    expect(btn().disabled).toBe(true)
    await hold()
    expect(d.onAction).not.toHaveBeenCalled()
  })
})

describe("LearnStartButton: Start (triple tap and hold)", () => {
  it("three quick taps start on my own, after the short settle, and only once", async () => {
    const p = props()
    show(p)
    await tap()
    await wait(100)
    await tap()
    await wait(100)
    await tap()
    expect(p.onAction).not.toHaveBeenCalled()
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(p)).toEqual(["start-own"])
    await wait(5000)
    expect(actions(p)).toEqual(["start-own"])
  })

  it("one tap or two taps start nothing, however long we wait", async () => {
    const p = props()
    show(p)
    await tap()
    await wait(100)
    await tap()
    await wait(TAP_GAP_MS * 4)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("taps that come too slowly are not one run: three taps with a gap in the middle start nothing", async () => {
    const p = props()
    show(p)
    await tap()
    await wait(TAP_GAP_MS + 100)
    await tap()
    await wait(100)
    await tap()
    await wait(TAP_SETTLE_MS + TAP_GAP_MS * 2)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("lights the dots as the taps are counted and puts them out when the run is over", async () => {
    show(props())
    const on = (): number => container?.querySelectorAll('.ab-learn-sbdots i[data-on="true"]').length ?? -1
    expect(wrap().hasAttribute("data-tap")).toBe(false)
    await tap()
    expect(wrap().getAttribute("data-tap")).toBe("true")
    expect(on()).toBe(1)
    await wait(100)
    await tap()
    expect(on()).toBe(2)
    await wait(TAP_GAP_MS + 50)
    expect(wrap().hasAttribute("data-tap")).toBe(false)
    expect(on()).toBe(0)
  })

  it("a hold of the full time starts with Coursera, and not on my own", async () => {
    const p = props()
    show(p)
    await hold()
    expect(actions(p)).toEqual(["start-co"])
  })

  it("a hold that is let go early starts nothing", async () => {
    const p = props()
    show(p)
    await hold(HOLD_MS - 600)
    await wait(3000)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("a hold after two taps ends the run of taps: only Coursera starts", async () => {
    const p = props()
    show(p)
    await tap()
    await wait(100)
    await tap()
    await hold()
    await wait(2000)
    expect(actions(p)).toEqual(["start-co"])
  })

  it("the keyboard works like the pointer: Enter held is a hold, three presses are a triple tap", async () => {
    const p = props()
    show(p)
    await act(async () => {
      btn().dispatchEvent(key("keydown", "Enter"))
      await vi.advanceTimersByTimeAsync(HOLD_MS + 200)
      btn().dispatchEvent(key("keyup", "Enter"))
    })
    expect(actions(p)).toEqual(["start-co"])
    const t = props({ itemId: "PY-2" })
    show(t)
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        btn().dispatchEvent(key("keydown", " "))
        await vi.advanceTimersByTimeAsync(40)
        btn().dispatchEvent(key("keyup", " "))
        await vi.advanceTimersByTimeAsync(100)
      })
    }
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(t)).toEqual(["start-own"])
  })

  it("a press during the settle or during the write does not start a second write", async () => {
    let finish: (r: LearnWriteResult) => void = () => {}
    const p = props()
    p.onAction.mockImplementation(() => new Promise<LearnWriteResult>((res) => (finish = res)))
    show(p)
    await tap()
    await wait(100)
    await tap()
    await wait(100)
    await tap()
    await hold() // during the settle
    await wait(TAP_SETTLE_MS + 20)
    await hold() // during the write
    await wait(2000)
    expect(actions(p)).toEqual(["start-own"])
    expect(q(".ab-learn-sbhint").textContent).toBe("Saving\u2026")
    await act(async () => finish(OK))
  })
})

describe("LearnStartButton: End and its lock", () => {
  it("a press that End must refuse does not fill: the well shakes, the line says why, nothing is sent", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => ({ allowed: false, hint: "Answer opens in 4:12" })) })
    show(p)
    await act(async () => {
      btn().dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(phase()).toBe("idle")
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(wrap().getAttribute("data-note")).toBe("lock")
    expect(hint()).toBe("Answer opens in 4:12")
    await act(async () => {
      btn().dispatchEvent(pointer("pointerup"))
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("each refused press plays the shake again (the two names a and b take turns), and the words go back to the hint after a while", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => ({ allowed: false, hint: "Reveal the answer first" })) })
    show(p)
    await hold(PRESS_TAP_MS + 50) // a locked End is judged by the press: a short press is a tap (counted for the undo), a longer one is a refused End
    expect(wrap().getAttribute("data-shake")).toBe("a")
    await hold(PRESS_TAP_MS + 50)
    expect(wrap().getAttribute("data-shake")).toBe("b")
    await hold(PRESS_TAP_MS + 50)
    expect(wrap().getAttribute("data-shake")).toBe("a")
    await wait(3000)
    expect(wrap().hasAttribute("data-note")).toBe(false)
    expect(hint()).toBe("Hold to end\nTap 6 times to undo start")
  })

  it("the keyboard is refused the same way: no fill, a shake, and a held key shakes once, not once per repeat", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => ({ allowed: false, hint: "Start first" })) })
    show(p)
    await act(async () => {
      btn().dispatchEvent(key("keydown", "Enter"))
      btn().dispatchEvent(key("keydown", "Enter", true))
      btn().dispatchEvent(key("keydown", "Enter", true))
      await vi.advanceTimersByTimeAsync(HOLD_MS + 200)
      btn().dispatchEvent(key("keyup", "Enter"))
    })
    expect(phase()).toBe("idle")
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(hint()).toBe("Start first")
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("asks the card for the gate at the moment of the press, every time", async () => {
    const p = props({ mode: "started", firstPassSeconds: SOFT_DONE_MINUTES.item * 60 })
    show(p)
    await tap()
    await wait(100)
    await tap()
    expect(p.getEndGate).toHaveBeenCalledTimes(2)
  })

  it("an allowed End with enough time logged ends at once", async () => {
    const p = props({ mode: "started", firstPassSeconds: SOFT_DONE_MINUTES.item * 60 })
    show(p)
    await hold()
    expect(actions(p)).toEqual(["end"])
  })

  it("up to five taps on a started item count for the undo but send nothing: no write, no fill, and three taps are not a Start", async () => {
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    show(p)
    await tap()
    expect(wrap().getAttribute("data-tap")).toBe("true") // since Packet C1c the taps of a started item are counted too (six undo the Start)
    await wait(100)
    await tap()
    await wait(100)
    await tap()
    await wait(TAP_SETTLE_MS + 20)
    expect(p.onAction).not.toHaveBeenCalled()
    expect(phase()).toBe("idle")
    await wait(2000)
    expect(wrap().hasAttribute("data-tap")).toBe(false)
    expect(p.onAction).not.toHaveBeenCalled()
  })
})

// Six quick taps on a STARTED item take the Start back (Packet C1c, CONNECTIONS.md C88). While End is locked (the five minutes after a Start, when a mistaken Start is noticed) the press is judged by the button itself.
describe("LearnStartButton: Undo a Start (six taps)", () => {
  const LOCKED: EndGate = { allowed: false, hint: "Answer opens in 4:12" }
  async function taps(n: number): Promise<void> {
    for (let i = 0; i < n; i++) {
      await tap()
      if (i < n - 1) await wait(100)
    }
  }
  const dots = (): string[] => Array.from(container?.querySelectorAll(".ab-learn-sbdots i") ?? []).map((d) => d.getAttribute("data-on") ?? "")

  it("six quick taps undo the start, after the short settle, and only once", async () => {
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    show(p)
    await taps(UNDO_TAPS)
    expect(p.onAction).not.toHaveBeenCalled()
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(p)).toEqual(["undo-start"])
    await wait(5000)
    expect(actions(p)).toEqual(["undo-start"])
  })

  it("five taps undo nothing, however long we wait, and the first three taps start nothing else", async () => {
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    show(p)
    await taps(3)
    await wait(TAP_SETTLE_MS + 20)
    expect(p.onAction).not.toHaveBeenCalled()
    await wait(TAP_GAP_MS + 100)
    await taps(5)
    await wait(5000)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("taps that come too slowly are not one run: three taps, a gap, three more taps undo nothing", async () => {
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    show(p)
    await taps(3)
    await wait(TAP_GAP_MS + 100)
    await taps(3)
    await wait(5000)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("draws six dots on a started item (three on an idle one) and lights them as the taps are counted", async () => {
    show(props({ mode: "idle" }))
    expect(dots()).toEqual(["false", "false", "false"])
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    show(p)
    expect(dots()).toEqual(["false", "false", "false", "false", "false", "false"])
    await taps(4)
    expect(dots()).toEqual(["true", "true", "true", "true", "false", "false"])
    await wait(TAP_GAP_MS + 50)
    expect(dots()).toEqual(["false", "false", "false", "false", "false", "false"])
  })

  it("says Undoing while the write runs, and the hold of an allowed End still ends", async () => {
    let finish: (r: LearnWriteResult) => void = () => {}
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    p.onAction.mockImplementation(() => new Promise<LearnWriteResult>((res) => (finish = res)))
    show(p)
    await taps(UNDO_TAPS)
    await wait(TAP_SETTLE_MS + 20)
    expect(hint()).toBe("Undoing\u2026")
    expect(wrap().getAttribute("data-note")).toBe("busy")
    await act(async () => finish(OK))
    const q2 = props({ mode: "started", firstPassSeconds: 9999, itemId: "PY-2" })
    show(q2)
    await hold()
    expect(actions(q2)).toEqual(["end"])
  })

  it("a press during the settle of the sixth tap or during the write does not start a second write", async () => {
    let finish: (r: LearnWriteResult) => void = () => {}
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    p.onAction.mockImplementation(() => new Promise<LearnWriteResult>((res) => (finish = res)))
    show(p)
    await taps(UNDO_TAPS)
    await hold() // during the settle
    await wait(TAP_SETTLE_MS + 20)
    await hold() // during the write
    await wait(2000)
    expect(actions(p)).toEqual(["undo-start"])
    await act(async () => finish(OK))
  })

  it("an End that is locked does not swallow the taps: six quick taps still undo, with no shake and no words on the way", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    await taps(UNDO_TAPS)
    expect(wrap().hasAttribute("data-shake")).toBe(false)
    expect(wrap().getAttribute("data-note")).not.toBe("lock")
    expect(dots()).toEqual(["true", "true", "true", "true", "true", "true"])
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(p)).toEqual(["undo-start"])
  })

  it("a locked End still refuses a real press: longer than PRESS_TAP_MS it shakes, says why, sends nothing, and is not counted as a tap", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    await hold(PRESS_TAP_MS + 100)
    expect(phase()).toBe("idle")
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(wrap().getAttribute("data-note")).toBe("lock")
    expect(hint()).toBe("Answer opens in 4:12")
    expect(dots()).toEqual(["false", "false", "false", "false", "false", "false"])
    await wait(5000)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("a locked End: the release of a press that was refused counts for nothing, so a long press and then five taps do not undo", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    await hold(PRESS_TAP_MS + 100)
    await wait(100)
    await taps(5)
    await wait(5000)
    expect(p.onAction).not.toHaveBeenCalled()
  })

  it("a locked End: a press that is cancelled is neither a tap nor a refusal", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    await act(async () => {
      btn().dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(40)
      btn().dispatchEvent(pointer("pointercancel"))
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(wrap().hasAttribute("data-shake")).toBe(false)
    expect(wrap().hasAttribute("data-tap")).toBe(false)
  })

  it("a locked End, the keyboard: six quick presses of Space undo, a held key is refused once", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    for (let i = 0; i < UNDO_TAPS; i++) {
      await act(async () => {
        btn().dispatchEvent(key("keydown", " "))
        await vi.advanceTimersByTimeAsync(40)
        btn().dispatchEvent(key("keyup", " "))
        await vi.advanceTimersByTimeAsync(100)
      })
    }
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(p)).toEqual(["undo-start"])
    const held = props({ mode: "started", itemId: "PY-2", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(held)
    await act(async () => {
      btn().dispatchEvent(key("keydown", "Enter"))
      btn().dispatchEvent(key("keydown", "Enter", true))
      await vi.advanceTimersByTimeAsync(PRESS_TAP_MS + 100)
      btn().dispatchEvent(key("keyup", "Enter"))
    })
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(held.onAction).not.toHaveBeenCalled()
  })

  it("a refused undo (time is logged on the item) shakes, says why in the card's words, resets the dots, and can be tried again", async () => {
    const text = "Time is logged on this item, so the start can't be undone."
    const p = props({ mode: "started", firstPassSeconds: 9999 })
    p.onAction.mockResolvedValueOnce({ ok: false, kind: "LEARN_HAS_TIME", text })
    show(p)
    await taps(UNDO_TAPS)
    await wait(TAP_SETTLE_MS + 20)
    expect(wrap().getAttribute("data-note")).toBe("error")
    expect(hint()).toBe(text)
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(dots()).toEqual(["false", "false", "false", "false", "false", "false"])
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    await wait(5100) // the error words stay for five seconds, then the hint is back
    await taps(UNDO_TAPS)
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(p)).toEqual(["undo-start", "undo-start"])
  })

  it("forgets how the item was started: after an undo the next Start is a new one, so a plain Started follows", async () => {
    const own = props({ itemId: "PY-1" })
    show(own)
    await taps(3)
    await wait(TAP_SETTLE_MS + 20)
    show({ ...own, mode: "started", firstPassSeconds: 9999 })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started \u00b7 my own")
    await wait(TAP_GAP_MS + 100)
    await taps(UNDO_TAPS)
    await wait(TAP_SETTLE_MS + 20)
    expect(actions(own)).toEqual(["start-own", "undo-start"])
    show({ ...own, mode: "idle" })
    show({ ...own, mode: "started", firstPassSeconds: 9999 })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
  })

  it("taps do nothing on a finished or a locked item (six or more)", async () => {
    const done = props({ mode: "finished" })
    show(done)
    await taps(UNDO_TAPS)
    await wait(2000)
    expect(done.onAction).not.toHaveBeenCalled()
    expect(wrap().hasAttribute("data-tap")).toBe(false)
    const shut = props({ mode: "locked" })
    show(shut)
    await taps(UNDO_TAPS)
    await wait(2000)
    expect(shut.onAction).not.toHaveBeenCalled()
  })

  it("leaves no timer behind when it is taken away in the middle of a press that a locked End is judging", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => LOCKED) })
    show(p)
    await act(async () => {
      btn().dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(40)
    })
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => root?.unmount())
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("LearnStartButton: the soft warning", () => {
  it("with no time logged the first hold only warns (amber words, nothing written, an empty fill), the second ends", async () => {
    const p = props({ mode: "started", firstPassSeconds: 0 })
    show(p)
    await hold()
    expect(p.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("No time logged \u00b7 hold again to end")
    expect(wrap().getAttribute("data-note")).toBe("warn")
    expect(phase()).toBe("idle")
    await wait(10000)
    expect(hint()).toBe("No time logged \u00b7 hold again to end") // a warning stays until the next press
    await hold()
    expect(actions(p)).toEqual(["end"])
  })

  it("a time that is not known (null) never warns: the first hold ends, and no warning words appear", async () => {
    const p = props({ mode: "started", firstPassSeconds: null })
    show(p)
    await hold()
    expect(actions(p)).toEqual(["end"])
    expect(hint()).not.toContain("hold again to end")
    expect(wrap().getAttribute("data-note")).not.toBe("warn")
  })

  it("with a little time logged it says how much: under one minute, or the whole minutes", async () => {
    const a = props({ mode: "started", firstPassSeconds: 30 })
    show(a)
    await hold()
    expect(hint()).toBe("Under 1 min logged \u00b7 hold again to end")
    const b = props({ itemId: "PY-2", mode: "started", firstPassSeconds: 4 * 60 + 20 })
    show(b)
    await hold()
    expect(hint()).toBe("4 min logged \u00b7 hold again to end")
    expect(a.onAction).not.toHaveBeenCalled()
    expect(b.onAction).not.toHaveBeenCalled()
  })

  it("warns once per item: a new item warns again", async () => {
    const a = props({ itemId: "PY-1", mode: "started" })
    show(a)
    await hold()
    await hold()
    expect(actions(a)).toEqual(["end"])
    const b = props({ itemId: "PY-2", mode: "started" })
    show(b)
    await hold()
    expect(b.onAction).not.toHaveBeenCalled()
    expect(wrap().getAttribute("data-note")).toBe("warn")
  })

  it("a start or an undo makes the next End warn again (the sketch: the warning is for each time the item is started)", async () => {
    const p = props({ mode: "started" })
    show(p)
    await hold() // the warning
    show({ ...p, mode: "finished" })
    await hold() // undo
    await wait(100)
    expect(actions(p)).toEqual(["undo"])
    show({ ...p, mode: "started" })
    await hold()
    expect(actions(p)).toEqual(["undo"]) // warned again, End not sent
    expect(wrap().getAttribute("data-note")).toBe("warn")
  })

  it("the gate shutting after the press began sends nothing and says why", async () => {
    let open = true
    const p = props({
      mode: "started",
      firstPassSeconds: 9999,
      getEndGate: vi.fn<() => EndGate>(() => (open ? OPEN : { allowed: false, hint: "Reveal the answer first" })),
    })
    show(p)
    await act(async () => {
      btn().dispatchEvent(pointer("pointerdown"))
      await vi.advanceTimersByTimeAsync(300)
      open = false
      await vi.advanceTimersByTimeAsync(HOLD_MS)
      btn().dispatchEvent(pointer("pointerup"))
    })
    expect(p.onAction).not.toHaveBeenCalled()
    expect(hint()).toBe("Reveal the answer first")
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(phase()).toBe("idle")
  })
})

describe("LearnStartButton: Undo", () => {
  it("a hold on a finished item undoes; taps do nothing", async () => {
    const p = props({ mode: "finished" })
    show(p)
    await tap()
    expect(wrap().hasAttribute("data-tap")).toBe(false)
    await tap()
    await tap()
    await wait(1000)
    expect(p.onAction).not.toHaveBeenCalled()
    await hold()
    expect(actions(p)).toEqual(["undo"])
    expect(p.getEndGate).not.toHaveBeenCalled()
  })
})

describe("LearnStartButton: after the write", () => {
  it("shows Saving while the write runs, then a new button in the mode the card hands in (empty fill)", async () => {
    let finish: (r: LearnWriteResult) => void = () => {}
    const p = props({ mode: "idle" })
    p.onAction.mockImplementation(() => new Promise<LearnWriteResult>((res) => (finish = res)))
    show(p)
    await hold()
    expect(phase()).toBe("done")
    expect(q(".ab-learn-sbmain").textContent).toBe("Start on my own")
    expect(btn().textContent).toContain("Saving\u2026")
    await act(async () => finish(OK))
    show({ ...p, mode: "started" })
    expect(phase()).toBe("idle")
    expect(q(".ab-learn-sbmain").textContent).toContain("Started")
    expect(wrap().getAttribute("data-swapped")).toBe("true")
  })

  it("remembers how it was started in this view: my own, or with Coursera (and the Coursera mark), and a plain Started after a reload", async () => {
    const own = props({ itemId: "PY-1" })
    show(own)
    await tap()
    await wait(100)
    await tap()
    await wait(100)
    await tap()
    await wait(TAP_SETTLE_MS + 20)
    show({ ...own, mode: "started" })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started \u00b7 my own")
    expect(container?.querySelector(".ab-learn-sbmain .ab-learn-sbmark") ?? null).toBeNull()

    const co = props({ itemId: "PY-2" })
    show(co)
    await hold()
    show({ ...co, mode: "started" })
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    expect(container?.querySelector(".ab-learn-sbmain .ab-learn-sbmark") ?? null).not.toBeNull()

    show({ ...co, itemId: "PY-3", mode: "started" }) // another item: no memory of this one
    expect(q(".ab-learn-sbmain").textContent).toBe("Started")
    expect(container?.querySelector(".ab-learn-sbmain .ab-learn-sbmark") ?? null).toBeNull()
  })

  it("a write that fails shakes, says why in the card's own words, leaves the mode as it was, and can be tried again", async () => {
    const p = props({ mode: "idle" })
    p.onAction.mockResolvedValueOnce({ ok: false, kind: "NO_CONNECTION", text: "No connection. Nothing was saved." })
    show(p)
    await hold()
    expect(wrap().getAttribute("data-note")).toBe("error")
    expect(hint()).toBe("No connection. Nothing was saved.")
    expect(wrap().getAttribute("data-shake")).toBe("a")
    expect(phase()).toBe("idle")
    expect(q(".ab-learn-sbmain").textContent).toBe("Start on my own")
    await hold()
    expect(actions(p)).toEqual(["start-co", "start-co"])
  })

  it("a write that is answered but changes nothing (the same mode comes back) still leaves a new, empty button", async () => {
    const p = props({ mode: "finished" })
    show(p)
    await hold()
    expect(actions(p)).toEqual(["undo"])
    await wait(50)
    expect(phase()).toBe("idle")
  })

  it("an onAction that throws is treated as a failed write, not as a crash", async () => {
    const p = props({ mode: "idle" })
    p.onAction.mockRejectedValueOnce(new Error("boom"))
    show(p)
    await hold()
    expect(wrap().getAttribute("data-note")).toBe("error")
    expect(hint()).toBe("Something went wrong. Try again.")
    expect(phase()).toBe("idle")
  })

  it("leaves nothing behind when it is taken away in the middle of a write or a run of taps", async () => {
    let finish: (r: LearnWriteResult) => void = () => {}
    const p = props()
    p.onAction.mockImplementation(() => new Promise<LearnWriteResult>((res) => (finish = res)))
    show(p)
    await tap()
    await hold()
    act(() => root?.unmount())
    root = null
    container?.remove()
    container = null
    await act(async () => finish(OK))
    await vi.advanceTimersByTimeAsync(10000)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("LearnStartButton: taken away", () => {
  it("clears the timer of a note that is still showing", async () => {
    const p = props({ mode: "started", getEndGate: vi.fn<() => EndGate>(() => ({ allowed: false, hint: "Start first" })) })
    show(p)
    await tap()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => root?.unmount())
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })

  it("clears the timers of a run of taps that is still counting", async () => {
    show(props())
    await tap()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => root?.unmount())
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("LearnStartButton: the css", () => {
  const css = readFileSync("src/learn.css", "utf8").replace(/\r\n/g, "\n")
  // The tag lines are built here, not written out: check-tags would read a written-out tag line in this file as a tag of this file.
  const tagLine = (name: string, edge: "START" | "END"): string => "/* " + "AB" + ":" + name + ":" + edge + " */"
  const start = css.indexOf(tagLine("LEARN.START-BUTTON", "START"))
  const end = css.indexOf(tagLine("LEARN.START-BUTTON", "END"))
  const block = css.slice(start, end)
  const source = readFileSync("src/components/LearnStartButton.tsx", "utf8").replace(/\r\n/g, "\n")

  it("has its own tagged block, after the card view", () => {
    expect(start).toBeGreaterThan(css.indexOf(tagLine("LEARN.CARD-VIEW", "END")))
    expect(end).toBeGreaterThan(start)
  })

  it("has a rule for every ab-learn-sb class the component draws", () => {
    const used = new Set(source.match(/ab-learn-sb[a-z]*/g) ?? [])
    expect(used.size).toBeGreaterThan(8)
    for (const name of used) expect(block, name).toContain("." + name)
  })

  it("lifts the size over the utility classes of HoldButton with a doubled class", () => {
    expect(block).toContain(".ab-learn-sbbtn.ab-learn-sbbtn {")
    expect(block).toMatch(/width: 224px;[\s\S]*height: 58px;/)
  })

  it("plays the two shakes as the same movement, and keeps them out of reduced motion", () => {
    const body = (name: string): string =>
      block
        .slice(block.indexOf("@keyframes " + name))
        .split("}\n}")[0]
        .replace(name, "")
    expect(body("ab-learn-sbshk-a")).toBe(body("ab-learn-sbshk-b"))
    const reduced = block.slice(block.indexOf("@media (prefers-reduced-motion: reduce)"))
    expect(reduced).toContain(".ab-learn-sb[data-shake] .ab-learn-sbwell")
    expect(reduced).toMatch(/animation: none/)
  })

  it("swaps the fill words in only inside the fill and its crest", () => {
    expect(block).toMatch(/\.ab-learn-sbfill \{\s*display: none;/)
    expect(block).toContain(".hb-fill .ab-learn-sbfill,\n.hb-crest .ab-learn-sbfill {")
  })
})
