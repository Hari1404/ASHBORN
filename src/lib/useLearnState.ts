import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { EMPTY_LEARN_STATE, factsFromState, learnDone, learnGatePass, learnStart, learnState, learnUndoDone, learnUndoStart, type LearnState } from "@/lib/learnApi"
import type { LearnFacts } from "@/lib/learnRules"
import { TimerError, deviceTimeZone, type TimerErrorKind } from "@/lib/timerApi"
import { estimateServerNowMs } from "@/lib/timerMaths"

// AB:LEARN.STATE:START
// The Learn facts of the signed-in person, on the screen (Packet B2). The database is the only truth: the state is read when the Guide opens, when the page
// comes back to the front and when the connection returns; every write (Start, Done, Undo) answers the whole state, and that answer replaces what is shown.
// Nothing is shown before the database has said it: no change is made on the screen first and taken back later (no optimistic change).
// One write at a time. A write that fails leaves the state as it was; when the failure leaves it open whether the write reached the server (no connection,
// an answer that could not be read), the state is read again, so the screen shows what is true. A read that started before a write finished is dropped,
// and so is a read that is overtaken by a newer read (only the newest picture counts).
// The seconds of the wait before the answer opens (the card) are never counted by ticks: serverNowMs() works them out from the server time of the last read.
// What is tied to the database and the screens: see CONNECTIONS.md (the Learn state connection). The tests are in src/lib/useLearnState.test.ts.

export type LearnWriteResult = { ok: true } | { ok: false; kind: TimerErrorKind | "BUSY"; text: string }

export type LearnControls = {
  state: LearnState // the last good answer of the database (empty before the first one)
  facts: LearnFacts // the same, as learnRules.ts reads it
  loaded: boolean // true once one read has worked: before that the screen must not offer Start (it could be started or done on another device)
  busy: boolean // a write is running
  problem: string | null // the plain words of the last read that failed; cleared by the next read that works
  serverNowMs: () => number | null // the server's clock now, estimated; null before the first read
  start: (item: string, region: string) => Promise<LearnWriteResult>
  done: (item: string) => Promise<LearnWriteResult>
  undo: (item: string) => Promise<LearnWriteResult>
  undoStart: (item: string) => Promise<LearnWriteResult> // Packet C1c: take a Start back (only with no time logged on the item)
  gatePass: (gate: string) => Promise<LearnWriteResult> // Packet D: pass a gate (its tag, PYG-1). Final: the database has no call that takes it back
  reload: () => Promise<void>
}

// The words for an error of a Learn call. The screen shows them as they are.
export function learnProblemText(kind: TimerErrorKind | "BUSY"): string {
  switch (kind) {
    case "BUSY":
      return "One moment, the last change is still being saved."
    case "NO_CONNECTION":
      return "No connection. The screen shows what was saved last."
    case "NOT_SIGNED_IN":
      return "You are signed out. Sign in again."
    case "NOT_READY":
      return "The app is not connected to the database."
    case "BAD_TIMEZONE":
    case "LEARN_BAD_TZ":
      return "This device has a time zone that Learn cannot use."
    case "BAD_REPLY":
      return "Learn got an answer it could not read."
    case "LEARN_NOT_STARTED":
      return "This item is not started. Start it first."
    case "LEARN_ALREADY_DONE":
      return "This item is already done."
    case "LEARN_HAS_TIME":
      return "Time is logged on this item, so the start can't be undone."
    case "LEARN_GATE_PASSED":
      return "The gate of this region has been passed, so this item stays done."
    case "LEARN_GATE_STARTED":
      return "The gate of this region has been started, so this item stays done."
    case "LEARN_BAD_ITEM":
    case "LEARN_BAD_REGION":
    case "LEARN_BAD_GATE":
    case "LEARN_SESSION_NOT_FOUND":
    case "LEARN_BAD_LABEL":
    case "LEARN_WITH_TAG":
    case "LEARN_NOT_FINISHED":
      return "Learn sent something the database could not use. Try again."
    default:
      return "Something went wrong."
  }
}

// After these the write may or may not have reached the server, or the state on the server is not what the screen showed: read it again.
// Packet C1c: LEARN_ALREADY_DONE is here too: an Undo Start that finds the item done (on another device) shows a screen that is out of date.
const READ_AGAIN: readonly (TimerErrorKind | "BUSY")[] = ["NO_CONNECTION", "BAD_REPLY", "UNKNOWN", "LEARN_NOT_STARTED", "LEARN_ALREADY_DONE"]

type Base = { serverMs: number; localMs: number }

// A new reading of the server time only replaces the old one when the two differ by 1.5 seconds or more (the same rule as keepTimeBase of useTimer.ts, which is
// not imported here because that file holds the whole Pro Timer). Otherwise the travel time of each answer would make the wait before the answer opens step back now and then.
export const LEARN_TIME_JITTER_MS = 1500
export function keepLearnBase(old: Base | null, next: Base, localNowMs: number): Base {
  if (old === null) return next
  const oldEstimate = estimateServerNowMs(old.serverMs, old.localMs, localNowMs)
  const nextEstimate = estimateServerNowMs(next.serverMs, next.localMs, localNowMs)
  return Math.abs(nextEstimate - oldEstimate) < LEARN_TIME_JITTER_MS ? old : next
}

export function useLearnState(): LearnControls {
  const [state, setState] = useState<LearnState>(EMPTY_LEARN_STATE)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const mounted = useRef(true)
  const busyRef = useRef(false)
  const epoch = useRef(0) // goes up each time a write answers and each time a read begins: a read that began before is out of date
  const base = useRef<Base | null>(null)

  const take = useCallback((next: LearnState) => {
    const localMs = Date.now()
    base.current = keepLearnBase(base.current, { serverMs: next.serverNowMs, localMs }, localMs)
    setState(next)
    setLoaded(true)
    setProblem(null)
  }, [])

  const read = useCallback(async () => {
    epoch.current += 1
    const began = epoch.current
    try {
      const next = await learnState()
      if (!mounted.current || epoch.current !== began) return
      take(next)
    } catch (caught) {
      if (!mounted.current || epoch.current !== began) return
      const kind = caught instanceof TimerError ? caught.kind : "UNKNOWN"
      setProblem(learnProblemText(kind))
    }
  }, [take])

  const write = useCallback(
    async (run: (zone: string) => Promise<LearnState>): Promise<LearnWriteResult> => {
      if (busyRef.current) return { ok: false, kind: "BUSY", text: learnProblemText("BUSY") }
      busyRef.current = true
      setBusy(true)
      try {
        const next = await run(deviceTimeZone())
        epoch.current += 1
        if (mounted.current) take(next)
        return { ok: true }
      } catch (caught) {
        const kind: TimerErrorKind = caught instanceof TimerError ? caught.kind : "UNKNOWN"
        if (READ_AGAIN.includes(kind)) void read()
        return { ok: false, kind, text: learnProblemText(kind) }
      } finally {
        busyRef.current = false
        if (mounted.current) setBusy(false)
      }
    },
    [read, take],
  )

  const start = useCallback((item: string, region: string) => write((zone) => learnStart(item, region, zone)), [write])
  const done = useCallback((item: string) => write((zone) => learnDone(item, zone)), [write])
  const undo = useCallback((item: string) => write(() => learnUndoDone(item)), [write])
  const undoStart = useCallback((item: string) => write(() => learnUndoStart(item)), [write])
  const gatePass = useCallback((gate: string) => write((zone) => learnGatePass(gate, zone)), [write])

  useEffect(() => {
    mounted.current = true
    void read()
    const again = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return
      if (busyRef.current) return
      void read()
    }
    document.addEventListener("visibilitychange", again)
    window.addEventListener("online", again)
    return () => {
      mounted.current = false
      document.removeEventListener("visibilitychange", again)
      window.removeEventListener("online", again)
    }
  }, [read])

  const facts = useMemo(() => factsFromState(state), [state])
  const serverNowMs = useCallback((): number | null => {
    const b = base.current
    return b === null ? null : estimateServerNowMs(b.serverMs, b.localMs, Date.now())
  }, [])

  return { state, facts, loaded, busy, problem, serverNowMs, start, done, undo, undoStart, gatePass, reload: read }
}
// AB:LEARN.STATE:END
