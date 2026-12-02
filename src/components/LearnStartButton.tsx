import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref, type SyntheticEvent } from "react"
import HoldButton from "./HoldButton"
import {
  HOLD_MS,
  PRESS_TAP_MS,
  TAPS_TO_START,
  TAP_GAP_MS,
  TAP_SETTLE_MS,
  UNDO_TAPS,
  actionFor,
  buttonWords,
  endStep,
  nextTap,
  tapGesture,
  tapsComplete,
  tapsNeeded,
  type ButtonAction,
  type ButtonMode,
  type EndGate,
  type StartVia,
  type TapRun,
} from "@/lib/learnStart"
import type { LearnWriteResult } from "@/lib/useLearnState"

// AB:LEARN.START-BUTTON:START
// The Start / End button of the item card (Packet B2, chunk 3b): the HoldButton of the Pro Timer plus the triple tap, the End lock, the soft warning and the plain words.
// It DECIDES nothing itself: what a gesture means is learnStart.ts (actionFor, endStep), what is written is onAction (the card sends it to useLearnState), and the
// card says whether End is allowed right now (getEndGate, asked at the moment of the press, so the clock is never older than the press).
// It shows only what the database has said: after every write, good or bad, the HoldButton is made NEW (key), so its fill is empty again and the words are the ones of the mode
// the card hands in. A refused press (End is locked, the database says no) shakes the well around the button (ab-learn-sbwell, never made new, so a new HoldButton
// does not play an old shake again) and says why in the line under it. The tests are in LearnStartButton.test.tsx.
// UNDO A START (Packet C1c, CONNECTIONS.md C88): on a started item UNDO_TAPS quick taps (the same timing as the triple tap) take the Start back; the dots under the button count them (six, not three).
// While End is locked (the answer wait of five minutes after a Start, which is exactly when a mistaken Start is noticed) the press is judged HERE and not by the HoldButton: a press shorter than PRESS_TAP_MS is a tap
// and counts, a longer press is a refused End (no fill, the shake, the words). So a locked End never swallows the taps, and a real hold on a locked End is refused as before.

export type LearnStartButtonProps = {
  itemId: string // what the button is for: a new item starts with no memory of how the last one was started or warned
  mode: ButtonMode // learnStart.buttonMode(itemStatus)
  firstPassSeconds: number | null // the first-pass time of the item (learnTimeTotals), for the soft warning before End; null = not known (not read, or the read failed): then End never warns
  getEndGate: () => EndGate // learnStart.endGate(answerLock(...), revealed), worked out when it is asked
  onAction: (action: ButtonAction) => Promise<LearnWriteResult>
  disabled?: boolean // for example before the first read of the database has worked
  wellRef?: Ref<HTMLElement> // the box round the button (it is never made new): the card plays the ring and the sparks of the finish on it (learnFinish.ts)
}

type Note = { kind: "lock" | "warn" | "error" | "busy"; text: string }
type Meta = { itemId: string; via: StartVia | null; warned: boolean }

const LOCK_NOTE_MS = 2600
const ERROR_NOTE_MS = 5000

const LOOK: Record<ButtonMode, { bg: string; text: string; fill: string; fillText: string }> = {
  locked: { bg: "color-mix(in srgb, var(--ab-learn-dim) 8%, transparent)", text: "var(--ab-learn-dim)", fill: "#5b6270", fillText: "#ffffff" },
  idle: { bg: "color-mix(in srgb, var(--ab-learn-s) 10%, transparent)", text: "var(--ab-learn-s)", fill: "#0056d2", fillText: "#ffffff" },
  started: { bg: "color-mix(in srgb, var(--ab-learn-s) 22%, transparent)", text: "var(--ab-learn-s)", fill: "#d6453d", fillText: "#ffffff" },
  finished: { bg: "rgba(82, 217, 140, 0.12)", text: "#52d98c", fill: "#5b6270", fillText: "#ffffff" },
}

function StartIcon({ taps }: { taps: number }) {
  // The three arcs light up as the taps are counted; with no taps counted all three are plain.
  const on = (n: number) => (taps === 0 ? undefined : taps >= n ? "true" : "false")
  return (
    <svg className="ab-learn-sbico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M13.56 3.14A9 9 0 0 1 20.46 15.08" data-on={on(1)} />
      <path d="M18.89 17.79A9 9 0 0 1 5.11 17.79" data-on={on(2)} />
      <path d="M3.54 15.08A9 9 0 0 1 10.44 3.14" data-on={on(3)} />
      <path d="M10 8.6l5.4 3.4-5.4 3.4z" fill="currentColor" strokeLinejoin="round" />
    </svg>
  )
}

function StartedIcon() {
  return (
    <svg className="ab-learn-sbico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" opacity="0.3" />
      <circle cx="12" cy="3" r="2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
    </svg>
  )
}

function FinishedIcon() {
  return (
    <svg
      className="ab-learn-sbico"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  )
}

function CourseraMark() {
  return (
    <svg className="ab-learn-sbmark" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#fff" />
      <path d="M33.5 18.2A11.5 11.5 0 1 0 33.5 29.8" fill="none" stroke="#0056d2" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

function FlagIcon() {
  return (
    <svg
      className="ab-learn-sbico"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 21V4" />
      <path d="M5 4h11l-2 4 2 4H5" />
    </svg>
  )
}

function UndoIcon() {
  return (
    <svg
      className="ab-learn-sbico"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  )
}

export default function LearnStartButton({ itemId, mode, firstPassSeconds, getEndGate, onAction, disabled = false, wellRef }: LearnStartButtonProps) {
  const [meta, setMeta] = useState<Meta>({ itemId, via: null, warned: false })
  const here: Meta = meta.itemId === itemId ? meta : { itemId, via: null, warned: false }
  const [nonce, setNonce] = useState(0)
  const [taps, setTaps] = useState(0)
  const [note, setNote] = useState<Note | null>(null)
  const [shake, setShake] = useState<"a" | "b" | null>(null)
  const [swapped, setSwapped] = useState(false)

  const tapRun = useRef<TapRun | null>(null)
  const pending = useRef(false) // a write is running, or the third tap is settling: no new press counts
  const mounted = useRef(true)
  const timers = useRef({ gap: 0, settle: 0, note: 0, press: 0 })
  const judging = useRef<string | null>(null) // a press that a locked End keeps from the HoldButton: the words it will be refused with when it turns out to be a hold; null when no press is being judged
  // A HoldButton keeps the callbacks of the render in which the press began, so the callbacks read what is true NOW from here.
  const latest = useRef({ itemId, mode, firstPassSeconds, getEndGate, onAction, disabled, warned: here.warned })
  useEffect(() => {
    latest.current = { itemId, mode, firstPassSeconds, getEndGate, onAction, disabled, warned: here.warned }
  })
  useEffect(() => {
    mounted.current = true
    const t = timers.current
    return () => {
      mounted.current = false
      clearTimeout(t.gap)
      clearTimeout(t.settle)
      clearTimeout(t.note)
      clearTimeout(t.press)
    }
  }, [])

  const showNote = (next: Note, ms: number) => {
    clearTimeout(timers.current.note)
    setNote(next)
    if (ms > 0) timers.current.note = window.setTimeout(() => setNote(null), ms)
  }
  const clearNote = () => {
    clearTimeout(timers.current.note)
    setNote(null)
  }
  const refuse = (next: Note, ms: number) => {
    setShake((s) => (s === "a" ? "b" : "a"))
    showNote(next, ms)
  }
  const clearTaps = () => {
    tapRun.current = null
    clearTimeout(timers.current.gap)
    clearTimeout(timers.current.settle)
    setTaps(0)
  }

  const send = async (action: ButtonAction) => {
    const l = latest.current
    pending.current = true
    if (action === "start-own") showNote({ kind: "busy", text: "Saving\u2026" }, 0) // after a triple tap there is no fill that says it
    else if (action === "undo-start") showNote({ kind: "busy", text: "Undoing\u2026" }, 0) // the same after six taps
    let result: LearnWriteResult
    try {
      result = await l.onAction(action)
    } catch {
      result = { ok: false, kind: "UNKNOWN", text: "Something went wrong. Try again." }
    }
    pending.current = false
    if (!mounted.current) return
    clearTaps()
    setNonce((n) => n + 1) // the HoldButton is made new: empty fill, the words of the mode the card hands in
    setSwapped(true)
    if (result.ok) {
      clearNote()
      setMeta((prev) => {
        const base = prev.itemId === l.itemId ? prev : { itemId: l.itemId, via: null, warned: false }
        // A Start that was taken back is forgotten: the next Start is a new one.
        const via: StartVia | null = action === "start-own" ? "own" : action === "start-co" ? "co" : action === "undo-start" ? null : base.via
        return { itemId: l.itemId, via, warned: action === "end" ? base.warned : false }
      })
    } else {
      refuse({ kind: "error", text: result.text }, ERROR_NOTE_MS)
    }
  }

  // A press that End must refuse never reaches the HoldButton (capture phase): no fill runs, the well shakes and the line says why.
  const onPointerCapture = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    guard(e, false)
  }
  const onKeyCapture = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== " " && e.key !== "Enter") return
    guard(e, true)
  }
  const guard = (e: SyntheticEvent, fromKey: boolean) => {
    const l = latest.current
    const repeat = fromKey && (e as KeyboardEvent).repeat
    if (pending.current) {
      e.stopPropagation()
      if (fromKey) e.preventDefault()
      return
    }
    if (l.mode !== "started" || l.disabled) return
    const gate = l.getEndGate()
    if (gate.allowed) return
    // End is locked. The press never reaches the HoldButton (no fill), but it is not thrown away: it is judged here (see the header). A key that is held repeats; only the first press counts.
    e.stopPropagation()
    if (fromKey) e.preventDefault()
    if (repeat || judging.current !== null) return
    judging.current = gate.hint
    clearTimeout(timers.current.press)
    timers.current.press = window.setTimeout(() => {
      const hint = judging.current
      judging.current = null // from now on the press is a hold, and its release counts for nothing
      if (hint !== null) refuse({ kind: "lock", text: hint }, LOCK_NOTE_MS)
    }, PRESS_TAP_MS)
  }

  // The release of a press that a locked End is judging: still inside PRESS_TAP_MS it was a tap, and a tap counts toward the undo.
  const endJudging = (counts: boolean) => {
    if (judging.current === null) return
    judging.current = null
    clearTimeout(timers.current.press)
    if (counts) onTap()
  }
  const onPointerUpCapture = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    endJudging(true)
  }
  const onPointerCancelCapture = () => endJudging(false)
  const onKeyUpCapture = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== " " && e.key !== "Enter") return
    endJudging(true)
  }

  // A tap counts in idle (three taps start) and in started (six taps undo the Start); in the other modes it does nothing.
  const onTap = () => {
    const l = latest.current
    const needed = tapsNeeded(l.mode)
    if (needed === 0 || pending.current) return
    clearNote()
    const next = nextTap(tapRun.current, performance.now())
    tapRun.current = next
    setTaps(next.count)
    clearTimeout(timers.current.gap)
    clearTimeout(timers.current.settle)
    if (tapsComplete(next, needed)) {
      pending.current = true // the dots are seen for a moment; no press counts until the write has been sent
      timers.current.settle = window.setTimeout(() => {
        pending.current = false
        const gesture = tapGesture(latest.current.mode)
        const action = gesture === null ? null : actionFor(latest.current.mode, gesture)
        if (action === null) clearTaps()
        else void send(action)
      }, TAP_SETTLE_MS)
    } else {
      timers.current.gap = window.setTimeout(clearTaps, TAP_GAP_MS)
    }
  }

  const onHold = () => {
    const l = latest.current
    clearNote()
    const action = actionFor(l.mode, "hold")
    if (action === null) {
      setNonce((n) => n + 1)
      return
    }
    if (action === "end") {
      const gate = l.getEndGate()
      if (!gate.allowed) {
        // The press was allowed and the gate has shut since (the picture of the database changed): nothing is sent.
        setNonce((n) => n + 1)
        refuse({ kind: "lock", text: gate.hint }, LOCK_NOTE_MS)
        return
      }
      const step = endStep(l.firstPassSeconds, l.warned)
      if (step.kind === "warn") {
        // Once per item: the hold only warns, the next hold ends. The button is made new, so the fill is empty and nothing has been written.
        setNonce((n) => n + 1)
        setMeta((prev) => ({ itemId: l.itemId, via: prev.itemId === l.itemId ? prev.via : null, warned: true }))
        showNote({ kind: "warn", text: step.hint }, 0)
        return
      }
    }
    void send(action)
  }

  const words = buttonWords(mode, here.via)
  const look = LOOK[mode]
  const icon = mode === "idle" ? <StartIcon taps={taps} /> : mode === "started" ? <StartedIcon /> : mode === "finished" ? <FinishedIcon /> : null
  const fillIcon = mode === "idle" ? <CourseraMark /> : mode === "started" ? <FlagIcon /> : mode === "finished" ? <UndoIcon /> : null

  return (
    <div
      className="ab-learn-sb"
      data-mode={mode}
      data-note={note?.kind}
      data-tap={taps > 0 ? "true" : undefined}
      data-shake={shake ?? undefined}
      data-swapped={swapped ? "true" : undefined}
    >
      <span
        ref={wellRef}
        className="ab-learn-sbwell"
        onPointerDownCapture={onPointerCapture}
        onPointerUpCapture={onPointerUpCapture}
        onPointerCancelCapture={onPointerCancelCapture}
        onKeyDownCapture={onKeyCapture}
        onKeyUpCapture={onKeyUpCapture}
      >
        <HoldButton
          key={`${mode}:${nonce}`}
          className="ab-learn-sbbtn"
          size="lg"
          radius={999}
          holdTime={HOLD_MS}
          backgroundColor={look.bg}
          textColor={look.text}
          fillColor={look.fill}
          fillTextColor={look.fillText}
          doneLabel={"Saving\u2026"}
          resetAfter={0}
          disabled={disabled || mode === "locked"}
          onTap={onTap}
          onHold={onHold}
        >
          <span className="ab-learn-sbmain">
            {icon}
            {words.main}
            {mode === "started" && here.via === "co" ? <CourseraMark /> : null}
          </span>
          <span className="ab-learn-sbfill">
            {words.fill}
            {fillIcon}
          </span>
        </HoldButton>
      </span>
      <span className="ab-learn-sbline" aria-live="polite">
        <span className="ab-learn-sbhint">{note ? note.text : words.hint}</span>
        <span className="ab-learn-sbdots" aria-hidden="true">
          {Array.from({ length: mode === "started" ? UNDO_TAPS : TAPS_TO_START }, (_, i) => i + 1).map((n) => (
            <i key={n} data-on={taps >= n ? "true" : "false"} />
          ))}
        </span>
      </span>
    </div>
  )
}
// AB:LEARN.START-BUTTON:END
