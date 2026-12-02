import { doneWarning, type ItemStatus } from "./learnRules"

// AB:LEARN.START:START
// The Start / End button of the item card, worked out (Packet B2, chunk 3; the sketch SKETCH2_START_END_SPEC.md and PLAN picks 1 to 5):
// pure functions and constants. No screen, no clock, no database: the clock is a number that is handed in (the server's, from useLearnState.serverNowMs).
// The screen (the button and the card) only draws what is returned here, and sends a write only when actionFor says so.
//
// ONE BUTTON, FOUR MODES: locked (an unmet HARD need: nothing can be started; the database does NOT check needs, so this is the only guard), idle (Start),
// started (End), finished (Undo). The mode is the status of the item (learnRules.ts itemStatus), nothing else.
// GESTURES: three taps within TAP_GAP_MS of each other = Start on my own; a hold of HOLD_MS = Start with Coursera; in the later modes the hold is End or Undo.
// One or two taps start nothing (accident guard). Both Starts call the same learn_start: how it was started is not saved (PLAN pick 6).
// UNDO A START (Packet C1c, CONNECTIONS.md C88): on a STARTED item UNDO_TAPS taps (each within TAP_GAP_MS of the one before, the same timing as the triple tap) take the Start back, as if it had not been made.
// The database allows it only while no time is logged on the item (learn_undo_start); the screen says so in plain words when it does not. The hold on a started item stays End.
// THE ANSWER LOCK (PLAN pick 4, a PLACEHOLDER of the sketch, not in any earlier decision): while an item is started and not done, "Reveal the answer" waits
// ANSWER_WAIT_MS after the SERVER time of the Start, and End waits until the answer has been revealed once in this view.
// THE SOFT WARNING (PLAN pick 3, Q14): End with less first-pass time than SOFT_DONE_MINUTES.item asks once more ("hold again to end"), then ends.
// What is tied to the database and the screens: see CONNECTIONS.md (the Learn start connection). The tests are in src/lib/learnStart.test.ts.

export const TAP_GAP_MS = 500 // each tap of a triple tap must come within this long after the one before
export const TAPS_TO_START = 3
export const TAP_SETTLE_MS = 220 // after the third tap the button waits this long, then starts (the dots are seen)
export const UNDO_TAPS = 6 // Packet C1c: taps on a started item that undo its Start
export const HOLD_MS = 1500 // the fill runs this long, then the hold counts
export const PRESS_TAP_MS = 250 // a press shorter than this is a tap; the same number as TAP_MS in HoldButton.tsx (a library file, never edited), for the presses the button must judge itself (see LearnStartButton.tsx)
export const ANSWER_WAIT_MS = 300000 // PLACEHOLDER: 5 minutes from the server time of Start

export type ButtonMode = "locked" | "idle" | "started" | "finished"
export type Gesture = "triple" | "six" | "hold"
export type ButtonAction = "start-own" | "start-co" | "end" | "undo" | "undo-start"
export type StartVia = "own" | "co"

export function buttonMode(status: ItemStatus): ButtonMode {
  switch (status) {
    case "locked":
      return "locked"
    case "open":
      return "idle"
    case "started":
      return "started"
    case "done":
      return "finished"
  }
}

// What a gesture does in a mode. The taps count in idle (three: Start on my own) and in started (six: Undo a Start); the hold works in every mode but locked. null: nothing happens.
export function actionFor(mode: ButtonMode, gesture: Gesture): ButtonAction | null {
  if (mode === "idle") return gesture === "triple" ? "start-own" : gesture === "hold" ? "start-co" : null
  if (mode === "started") return gesture === "hold" ? "end" : gesture === "six" ? "undo-start" : null
  if (mode === "finished") return gesture === "hold" ? "undo" : null
  return null
}

// The run of taps that counts in a mode, and how many taps it needs. A mode where taps do nothing (locked, finished) has neither.
export function tapGesture(mode: ButtonMode): Gesture | null {
  return mode === "idle" ? "triple" : mode === "started" ? "six" : null
}

export function tapsNeeded(mode: ButtonMode): number {
  return mode === "idle" ? TAPS_TO_START : mode === "started" ? UNDO_TAPS : 0
}

// ---- The triple tap ----
export type TapRun = { count: number; lastMs: number }

// One more tap at nowMs. A tap that comes later than TAP_GAP_MS after the last one (or a clock that went back) begins a new run of one.
export function nextTap(run: TapRun | null, nowMs: number): TapRun {
  if (run === null) return { count: 1, lastMs: nowMs }
  const gap = nowMs - run.lastMs
  if (gap < 0 || gap > TAP_GAP_MS) return { count: 1, lastMs: nowMs }
  return { count: run.count + 1, lastMs: nowMs }
}

export function tapsComplete(run: TapRun | null, needed: number = TAPS_TO_START): boolean {
  return run !== null && needed > 0 && run.count >= needed
}

// ---- The words ----
export type ButtonWords = { main: string; hint: string; fill: string }

// via is only known in the view where the hold or the triple tap happened (PLAN pick 6): after a reload it is null and "Started" is plain.
export function buttonWords(mode: ButtonMode, via: StartVia | null): ButtonWords {
  switch (mode) {
    case "locked":
      return { main: "Locked", hint: "Finish what comes first", fill: "" }
    case "idle":
      return { main: "Start on my own", hint: "Triple tap \u00b7 hold for Coursera", fill: "Start" }
    case "started":
      // Two lines (the hint keeps its line break, learn.css): the hold ends the item, six taps take the Start back.
      return { main: via === "own" ? "Started \u00b7 my own" : "Started", hint: `Hold to end\nTap ${UNDO_TAPS} times to undo start`, fill: "Ending" }
    case "finished":
      return { main: "Finished", hint: "Hold to undo", fill: "Undoing" }
  }
}

// ---- The answer lock ----
export type AnswerLock = { kind: "start-first" } | { kind: "waiting"; remainingMs: number } | { kind: "open" }

// Not started: "Start first to unlock the answer". Started: waiting until startedAtMs + ANSWER_WAIT_MS on the SERVER's clock. Done: open for ever.
// A server time that is not known yet (null) is "waiting for the whole wait", never "open": a lock that opens by mistake is worse than one that opens late.
export function answerLock(mode: ButtonMode, startedAtMs: number | null, serverNowMs: number | null, waitMs: number = ANSWER_WAIT_MS): AnswerLock {
  if (mode === "finished") return { kind: "open" }
  if (mode !== "started" || startedAtMs === null) return { kind: "start-first" }
  if (serverNowMs === null) return { kind: "waiting", remainingMs: waitMs }
  const remainingMs = startedAtMs + waitMs - serverNowMs
  return remainingMs > 0 ? { kind: "waiting", remainingMs: Math.min(remainingMs, waitMs) } : { kind: "open" }
}

// "m:ss", rounded UP to the next whole second, so the text never reads 0:00 while there is still time left (299200 ms is 5:00, 299000 ms is 4:59).
export function formatWait(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s < 10 ? "0" : ""}${s}`
}

// The words under the "Reveal the answer" button while it is locked, or null when it is open.
export function answerLockText(lock: AnswerLock): string | null {
  if (lock.kind === "start-first") return "Start first to unlock the answer"
  if (lock.kind === "waiting") return `Answer opens in ${formatWait(lock.remainingMs)}`
  return null
}

// ---- The End lock ----
export type EndGate = { allowed: true } | { allowed: false; hint: string }

// End needs the answer open AND revealed once in this view. A finished item is never asked (the hold there is Undo).
export function endGate(lock: AnswerLock, revealed: boolean): EndGate {
  if (lock.kind === "waiting") return { allowed: false, hint: `Answer opens in ${formatWait(lock.remainingMs)}` }
  if (lock.kind === "start-first") return { allowed: false, hint: "Start first" }
  return revealed ? { allowed: true } : { allowed: false, hint: "Reveal the answer first" }
}

// ---- The time that was logged ----
// The words for a time that IS known (it was read from the database): nothing logged, under a minute, or whole minutes. A number that is not a time counts as nothing logged.
// The time line of the card (learnCard.ts timeLine) and the soft warning below use these same words.
export function loggedText(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? seconds : 0
  if (s === 0) return "No time logged"
  const minutes = Math.floor(s / 60)
  return `${minutes < 1 ? "Under 1" : String(minutes)} min logged`
}

// ---- The soft warning ----
export type EndStep = { kind: "end" } | { kind: "warn"; hint: string }

// firstPassSeconds: the first-pass time of the item (learnTimeTotals.byItem), or null when the time is NOT KNOWN (not read yet, or the read failed).
// warned: the warning has already been shown for this item in this view.
// With time under the soft limit the first hold only warns; the second hold ends. At or above the limit it ends at once.
// A time that is not known never warns: the warning would be a guess ("No time logged" must only be said when it is true). null is not 0: 0 is a time that was read and says nothing was logged.
// Until Packet C sends a learn label every item has 0 seconds once the time is read, so every End then warns once with "No time logged". That is true, not a bug.
export function endStep(firstPassSeconds: number | null, warned: boolean): EndStep {
  if (firstPassSeconds === null) return { kind: "end" }
  const w = doneWarning(firstPassSeconds, "item")
  if (!w.warn || warned) return { kind: "end" }
  return { kind: "warn", hint: `${loggedText(firstPassSeconds)} \u00b7 hold again to end` }
}
// AB:LEARN.START:END
