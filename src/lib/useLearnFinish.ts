import { useEffect, useLayoutEffect, useRef, type RefObject } from "react"
import { endCounts, endIsFresh, playFinish, type FinishRun } from "./learnFinish"
import { prefersReducedMotion } from "./learnMotion"
import type { ButtonAction, ButtonMode } from "./learnStart"
import type { LearnWriteResult } from "./useLearnState"

// AB:LEARN.FINISH:START
// The part of the finish (learnFinish.ts) that needs React: the elements it plays on, and the moment to play it. The card calls it once and puts the five refs (titleRef, stampRef, sweepRef, wellRef, layerRef) on its elements.
// THE MOMENT. Two things must both be true: the database has ANSWERED an End with ok (wrap() sees the answer of the button's own write), and the card now draws the item as finished (mode). They arrive in either order
// (the new state is set before the answer comes back, but React may draw it before or after the card's code runs), so each one asks "is the other here?": the answered End waits in `since`, and whoever comes second plays.
// Taking `since` before playing means a second look (StrictMode runs effects twice in development, and a render can follow at once) plays nothing. A new press, or an answer older than END_FRESH_MS, drops a waiting End.
// It plays in a LAYOUT effect, before the first picture of the finished tile is drawn: otherwise the stamp would be seen lying finished for one frame and then jump back to its start.
// THE CLEAN-UP. The play is NOT started by an effect that has a clean-up of its own (a clean-up that runs twice in StrictMode would cancel it and the second set-up would find nothing waiting). It is stopped by the two things
// that really end it: the item stops being finished (Undo, or a read that says so), and the card goes away. Opening a card that is ALREADY finished plays nothing: no End was answered here.
// The tests are in src/lib/useLearnFinish.test.tsx.

export type LearnFinish = {
  titleRef: RefObject<HTMLElement | null>
  stampRef: RefObject<HTMLElement | null>
  sweepRef: RefObject<HTMLElement | null>
  wellRef: RefObject<HTMLElement | null>
  layerRef: RefObject<HTMLElement | null>
  // The write of the card, watched: the same function back, with the same answer. Only the answer of an End that was ok starts the finish.
  wrap: (send: (action: ButtonAction) => Promise<LearnWriteResult>) => (action: ButtonAction) => Promise<LearnWriteResult>
}

type Memory = { mode: ButtonMode | null; since: number | null; run: FinishRun | null }

export function useLearnFinish(mode: ButtonMode | null): LearnFinish {
  const titleRef = useRef<HTMLElement>(null)
  const stampRef = useRef<HTMLElement>(null)
  const sweepRef = useRef<HTMLElement>(null)
  const wellRef = useRef<HTMLElement>(null)
  const layerRef = useRef<HTMLElement>(null)
  const memory = useRef<Memory>({ mode, since: null, run: null })

  const stop = (): void => {
    memory.current.run?.cancel()
    memory.current.run = null
  }
  const playIfDue = (): void => {
    const m = memory.current
    if (m.mode !== "finished" || m.since === null) return
    const since = m.since
    m.since = null // taken: nothing else plays this End
    if (!endIsFresh(since, performance.now())) return
    stop()
    m.run = playFinish(
      { stamp: stampRef.current, sweep: sweepRef.current, title: titleRef.current, well: wellRef.current, layer: layerRef.current },
      {
        reduced: prefersReducedMotion(),
        random: Math.random,
        vibrate: typeof navigator !== "undefined" && typeof navigator.vibrate === "function" ? (pattern) => navigator.vibrate(pattern) : null,
      },
    )
  }

  useLayoutEffect(() => {
    memory.current.mode = mode
    if (mode === "finished") playIfDue()
    else stop()
  }, [mode])
  useEffect(
    () => () => {
      memory.current.since = null
      stop()
    },
    [],
  )

  const wrap: LearnFinish["wrap"] = (send) => async (action) => {
    memory.current.since = null // a new press drops an End that was waiting to be shown
    const result = await send(action)
    if (endCounts(action, result)) {
      memory.current.since = performance.now()
      playIfDue()
    }
    return result
  }

  return { titleRef, stampRef, sweepRef, wellRef, layerRef, wrap }
}
// AB:LEARN.FINISH:END
