import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { LEARN_INDEX, SOFT_DONE_MINUTES, itemStatus } from "./learnRules"
import {
  ANSWER_WAIT_MS,
  HOLD_MS,
  PRESS_TAP_MS,
  TAPS_TO_START,
  TAP_GAP_MS,
  UNDO_TAPS,
  actionFor,
  answerLock,
  answerLockText,
  buttonMode,
  buttonWords,
  endGate,
  endStep,
  formatWait,
  loggedText,
  nextTap,
  tapGesture,
  tapsComplete,
  tapsNeeded,
  type ButtonMode,
  type TapRun,
} from "./learnStart"

describe("the mode is the status of the item", () => {
  it("maps the four statuses, one to one", () => {
    expect(buttonMode("locked")).toBe("locked")
    expect(buttonMode("open")).toBe("idle")
    expect(buttonMode("started")).toBe("started")
    expect(buttonMode("done")).toBe("finished")
  })

  it("follows the real rules: an item with an unmet HARD need is locked, a first item is open", () => {
    const first = LEARN_INDEX.itemOrder.get("python")?.[0]
    const later = LEARN_INDEX.itemOrder.get("python")?.[40]
    expect(first).toBeDefined()
    expect(later).toBeDefined()
    expect(buttonMode(itemStatus(LEARN_INDEX, first as string, { items: {}, regions: {} }))).toBe("idle")
    expect(buttonMode(itemStatus(LEARN_INDEX, later as string, { items: {}, regions: {} }))).toBe("locked")
  })
})

describe("what a gesture does", () => {
  const modes: ButtonMode[] = ["locked", "idle", "started", "finished"]
  it("the whole table", () => {
    const table = modes.map((mode) => [mode, actionFor(mode, "triple"), actionFor(mode, "six"), actionFor(mode, "hold")])
    expect(table).toEqual([
      ["locked", null, null, null],
      ["idle", "start-own", null, "start-co"],
      ["started", null, "undo-start", "end"],
      ["finished", null, null, "undo"],
    ])
  })

  it("Packet C1c: six taps undo a Start only on a started item, and the hold there is still End", () => {
    expect(actionFor("started", "six")).toBe("undo-start")
    expect(actionFor("started", "hold")).toBe("end")
    expect(actionFor("idle", "six")).toBeNull()
    expect(actionFor("finished", "six")).toBeNull()
    expect(actionFor("locked", "six")).toBeNull()
  })

  it("the run of taps that counts, and how many it needs, for each mode", () => {
    expect(tapGesture("idle")).toBe("triple")
    expect(tapGesture("started")).toBe("six")
    expect(tapGesture("finished")).toBeNull()
    expect(tapGesture("locked")).toBeNull()
    expect(tapsNeeded("idle")).toBe(TAPS_TO_START)
    expect(tapsNeeded("started")).toBe(UNDO_TAPS)
    expect(tapsNeeded("finished")).toBe(0)
    expect(tapsNeeded("locked")).toBe(0)
  })
})

describe("the triple tap", () => {
  it("counts three taps that each come within the gap", () => {
    let run: TapRun | null = null
    run = nextTap(run, 1000)
    expect(run).toEqual({ count: 1, lastMs: 1000 })
    expect(tapsComplete(run)).toBe(false)
    run = nextTap(run, 1000 + TAP_GAP_MS)
    expect(run.count).toBe(2)
    expect(tapsComplete(run)).toBe(false) // two taps start nothing
    run = nextTap(run, 1000 + 2 * TAP_GAP_MS)
    expect(run.count).toBe(TAPS_TO_START)
    expect(tapsComplete(run)).toBe(true)
  })

  it("a tap after a longer pause begins again at one", () => {
    const run = nextTap({ count: 2, lastMs: 1000 }, 1000 + TAP_GAP_MS + 1)
    expect(run).toEqual({ count: 1, lastMs: 1000 + TAP_GAP_MS + 1 })
  })

  it("a clock that went back begins again at one, and no run at all is no triple", () => {
    expect(nextTap({ count: 2, lastMs: 5000 }, 4000)).toEqual({ count: 1, lastMs: 4000 })
    expect(tapsComplete(null)).toBe(false)
  })

  it("keeps the numbers of the sketch", () => {
    expect(TAP_GAP_MS).toBe(500)
    expect(TAPS_TO_START).toBe(3)
    expect(HOLD_MS).toBe(1500)
    expect(ANSWER_WAIT_MS).toBe(300000)
  })
})

describe("the six taps that undo a Start (Packet C1c, CONNECTIONS.md C88)", () => {
  const run = (taps: number, step = TAP_GAP_MS): TapRun | null => {
    let r: TapRun | null = null
    for (let i = 0; i < taps; i++) r = nextTap(r, 1000 + i * step)
    return r
  }

  it("is six taps, each within the gap of the one before (the same timing as the triple tap)", () => {
    expect(UNDO_TAPS).toBe(6)
    expect(tapsComplete(run(5), UNDO_TAPS)).toBe(false)
    expect(tapsComplete(run(6), UNDO_TAPS)).toBe(true)
    expect(tapsComplete(run(7), UNDO_TAPS)).toBe(true)
  })

  it("three taps are enough to start but not to undo, and the default is still three", () => {
    expect(tapsComplete(run(3))).toBe(true)
    expect(tapsComplete(run(3), UNDO_TAPS)).toBe(false)
  })

  it("a pause longer than the gap in the middle begins again at one", () => {
    let r: TapRun | null = run(4)
    r = nextTap(r, 1000 + 3 * TAP_GAP_MS + TAP_GAP_MS + 1)
    expect(r?.count).toBe(1)
    expect(tapsComplete(r, UNDO_TAPS)).toBe(false)
  })

  it("a mode that needs no taps never completes, however many taps are counted", () => {
    expect(tapsComplete(run(10), 0)).toBe(false)
    expect(tapsComplete(null, UNDO_TAPS)).toBe(false)
  })

  it("a press shorter than PRESS_TAP_MS is a tap: the same number as TAP_MS of the HoldButton library file", () => {
    const library = readFileSync("src/components/HoldButton.tsx", "utf8")
    expect(library).toMatch(new RegExp("const TAP_MS = " + PRESS_TAP_MS + ";"))
    expect(PRESS_TAP_MS).toBeLessThan(TAP_GAP_MS)
  })
})

describe("the words", () => {
  it("say what the button does in each mode", () => {
    expect(buttonWords("idle", null)).toEqual({ main: "Start on my own", hint: "Triple tap \u00b7 hold for Coursera", fill: "Start" })
    expect(buttonWords("started", null)).toEqual({ main: "Started", hint: "Hold to end\nTap 6 times to undo start", fill: "Ending" })
    expect(buttonWords("finished", null)).toEqual({ main: "Finished", hint: "Hold to undo", fill: "Undoing" })
    expect(buttonWords("locked", null).main).toBe("Locked")
  })

  it("only a Start made in this view says \"my own\"; after a reload it is plain (nothing is saved of how it began)", () => {
    expect(buttonWords("started", "own").main).toBe("Started \u00b7 my own")
    expect(buttonWords("started", "co").main).toBe("Started")
    expect(buttonWords("started", null).main).toBe("Started")
  })
})

describe("the answer lock", () => {
  const T = 1_000_000
  it("is shut before Start and open after Done", () => {
    expect(answerLock("idle", null, T)).toEqual({ kind: "start-first" })
    expect(answerLock("locked", null, T)).toEqual({ kind: "start-first" })
    expect(answerLock("finished", T - 10, T)).toEqual({ kind: "open" })
    expect(answerLock("finished", null, null)).toEqual({ kind: "open" })
  })

  it("waits the whole wait from the server time of Start, second by second", () => {
    expect(answerLock("started", T, T)).toEqual({ kind: "waiting", remainingMs: ANSWER_WAIT_MS })
    expect(answerLock("started", T, T + 60_000)).toEqual({ kind: "waiting", remainingMs: ANSWER_WAIT_MS - 60_000 })
    expect(answerLock("started", T, T + ANSWER_WAIT_MS - 1)).toEqual({ kind: "waiting", remainingMs: 1 })
    expect(answerLock("started", T, T + ANSWER_WAIT_MS)).toEqual({ kind: "open" })
    expect(answerLock("started", T, T + ANSWER_WAIT_MS * 5)).toEqual({ kind: "open" })
  })

  it("a server time that is not known yet never opens it", () => {
    expect(answerLock("started", T, null)).toEqual({ kind: "waiting", remainingMs: ANSWER_WAIT_MS })
  })

  it("a start that is ahead of the server clock never shows more than the wait", () => {
    expect(answerLock("started", T + 10_000, T)).toEqual({ kind: "waiting", remainingMs: ANSWER_WAIT_MS })
  })

  it("takes the wait as an argument (the constant is a placeholder)", () => {
    expect(answerLock("started", T, T + 1000, 5000)).toEqual({ kind: "waiting", remainingMs: 4000 })
  })

  it("reads the same after a reload: it depends only on the two server times", () => {
    expect(answerLock("started", T, T + 90_000)).toEqual(answerLock("started", T, T + 90_000))
  })
})

describe("the words of the lock", () => {
  it("rounds up to the next whole second", () => {
    expect(formatWait(300_000)).toBe("5:00")
    expect(formatWait(299_200)).toBe("5:00")
    expect(formatWait(299_000)).toBe("4:59")
    expect(formatWait(61_000)).toBe("1:01")
    expect(formatWait(9_001)).toBe("0:10")
    expect(formatWait(1)).toBe("0:01")
    expect(formatWait(0)).toBe("0:00")
    expect(formatWait(-5)).toBe("0:00")
  })

  it("the text under the answer button", () => {
    expect(answerLockText({ kind: "start-first" })).toBe("Start first to unlock the answer")
    expect(answerLockText({ kind: "waiting", remainingMs: 125_000 })).toBe("Answer opens in 2:05")
    expect(answerLockText({ kind: "open" })).toBeNull()
  })
})

describe("End is locked until the answer has been revealed once", () => {
  it("waiting: says when, whether or not it was revealed", () => {
    expect(endGate({ kind: "waiting", remainingMs: 61_000 }, false)).toEqual({ allowed: false, hint: "Answer opens in 1:01" })
    expect(endGate({ kind: "waiting", remainingMs: 61_000 }, true)).toEqual({ allowed: false, hint: "Answer opens in 1:01" })
  })
  it("open but not revealed: reveal first; revealed: allowed", () => {
    expect(endGate({ kind: "open" }, false)).toEqual({ allowed: false, hint: "Reveal the answer first" })
    expect(endGate({ kind: "open" }, true)).toEqual({ allowed: true })
  })
  it("not started: never allowed", () => {
    expect(endGate({ kind: "start-first" }, true)).toEqual({ allowed: false, hint: "Start first" })
  })
})

describe("the soft warning", () => {
  const limit = SOFT_DONE_MINUTES.item * 60
  it("no time logged warns once with its own words, then ends", () => {
    expect(endStep(0, false)).toEqual({ kind: "warn", hint: "No time logged \u00b7 hold again to end" })
    expect(endStep(0, true)).toEqual({ kind: "end" })
  })
  it("a little time warns once with the minutes, then ends", () => {
    expect(endStep(4 * 60 + 59, false)).toEqual({ kind: "warn", hint: "4 min logged \u00b7 hold again to end" })
    expect(endStep(30, false)).toEqual({ kind: "warn", hint: "Under 1 min logged \u00b7 hold again to end" })
    expect(endStep(limit - 1, false).kind).toBe("warn")
    expect(endStep(limit - 1, true)).toEqual({ kind: "end" })
  })
  it("the limit and more end at once", () => {
    expect(endStep(limit, false)).toEqual({ kind: "end" })
    expect(endStep(limit * 3, false)).toEqual({ kind: "end" })
  })
  it("bad numbers count as no time", () => {
    expect(endStep(Number.NaN, false).kind).toBe("warn")
    expect(endStep(-5, false)).toEqual({ kind: "warn", hint: "No time logged \u00b7 hold again to end" })
  })
  it("a time that is not known (null) never warns, first hold or second: the warning would be a guess", () => {
    expect(endStep(null, false)).toEqual({ kind: "end" })
    expect(endStep(null, true)).toEqual({ kind: "end" })
  })
  it("0 is a time that IS known (nothing logged) and still warns: null and 0 are not the same thing", () => {
    expect(endStep(0, false).kind).toBe("warn")
    expect(endStep(null, false).kind).toBe("end")
  })
  it("the hint is the words of loggedText, then the same ending", () => {
    for (const seconds of [0, 1, 59, 60, 4 * 60 + 59]) {
      expect(endStep(seconds, false)).toEqual({ kind: "warn", hint: `${loggedText(seconds)} \u00b7 hold again to end` })
    }
  })
})

describe("loggedText: the words for a time that is known", () => {
  it("nothing logged, under a minute, and whole minutes (rounded down)", () => {
    expect(loggedText(0)).toBe("No time logged")
    expect(loggedText(1)).toBe("Under 1 min logged")
    expect(loggedText(59)).toBe("Under 1 min logged")
    expect(loggedText(60)).toBe("1 min logged")
    expect(loggedText(10 * 60 + 59)).toBe("10 min logged")
    expect(loggedText(166 * 60)).toBe("166 min logged")
  })
  it("a number that is not a time counts as nothing logged", () => {
    expect(loggedText(Number.NaN)).toBe("No time logged")
    expect(loggedText(-5)).toBe("No time logged")
    expect(loggedText(Number.POSITIVE_INFINITY)).toBe("No time logged")
  })
})
