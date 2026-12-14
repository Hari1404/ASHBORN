import { useCallback, useEffect, useRef, useState } from "react"
import { OathError, oathBreak, oathOutside, oathPickMessage, oathSetTrigger, oathTake, type OathBreakReply, type OathErrorKind, type OathRun, type OathStep } from "@/lib/oathApi"
import type { OathTrigger } from "@/lib/oathMaths"
import { OATH_FALLBACK, OATH_WORDS, fillOathSlots, keepLine, outsideHour } from "@/lib/oathWords"
import { oathProblemText } from "@/lib/oathView"
import { deviceTimeZone } from "@/lib/timerApi"

// AB:OATH.FLOW:START
// The pledge and the break path of the Oath (a React hook, used by OathPanel.tsx; OathSteps.tsx draws the steps). See CONNECTIONS.md C112.
// Home -> Start the oath -> the pledge: YES takes the oath, NO does nothing.
// Home -> Break my oath -> first message -> Betray yourself -> second message (or one hour outside) -> Break it anyway -> aggressive message -> Reset the count -> restart message and the optional question what set it off.
// The oath breaks ONLY at Reset the count. Every step before it can be left, and closing the panel leaves it too.
// Each message is asked for when its step opens (one at a time, the database picks it). A failed read shows a fixed line instead, so no step is empty. One call at a time: a second tap while a call is on its way does nothing.

export type OathFlowStep = "home" | "pledge" | "first" | "second" | "aggressive" | "restart"
export type OathShown = { title: string; body: string }

// What the flow needs from useOath.
export type OathFlowFacts = {
  running: boolean
  seconds: number
  bestSeconds: number | null
  outsideUntilMs: number | null
  serverNowMs: number | null
  adoptRun: (run: OathRun | null, serverNowMs: number, bestSeconds: number | null) => void
  reload: () => void
}

export const OATH_LINE_MS = 6000

function kindOf(caught: unknown): OathErrorKind {
  return caught instanceof OathError ? caught.kind : "UNKNOWN"
}

export function useOathFlow(oath: OathFlowFacts, open: boolean) {
  const [step, setStep] = useState<OathFlowStep>("home")
  const [shown, setShown] = useState<OathShown | null>(null)
  const [note, setNote] = useState("")
  const [line, setLine] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OathBreakReply | null>(null)
  const [trigger, setTrigger] = useState<OathTrigger | null>(null)
  const [returned, setReturned] = useState(false)

  // Every change of step is a new visit: an answer that comes back for an older visit changes nothing on the screen.
  const visitRef = useRef(0)
  const busyRef = useRef(false)
  const factsRef = useRef(oath)

  useEffect(() => {
    factsRef.current = oath
  })

  const go = useCallback((next: OathFlowStep) => {
    visitRef.current += 1
    setStep(next)
    setShown(null)
    setNote("")
    setLine("")
    return visitRef.current
  }, [])

  const goHome = useCallback(
    (text = "") => {
      go("home")
      setLine(text)
      setReturned(true)
    },
    [go],
  )

  // The oath was broken (or taken) somewhere else: back to the panel, and read what is true.
  const fallBack = useCallback(
    (text: string) => {
      goHome(text)
      factsRef.current.reload()
    },
    [goHome],
  )

  const readMessage = useCallback(
    async (kind: OathStep, visit: number, seconds: number, bestSeconds: number | null) => {
      try {
        const message = await oathPickMessage(kind)
        if (visit !== visitRef.current) return
        const run = message.runSeconds ?? seconds
        setShown({ title: fillOathSlots(message.title, run, message.bestSeconds), body: fillOathSlots(message.body, run, message.bestSeconds) })
      } catch (caught) {
        if (visit !== visitRef.current) return
        const problem = kindOf(caught)
        if (problem === "NOT_TAKEN") {
          fallBack(OATH_WORDS.gone)
          return
        }
        setShown({ title: "", body: fillOathSlots(OATH_FALLBACK[kind], seconds, bestSeconds) })
        if (problem === "NO_CONNECTION") setNote(oathProblemText(problem))
      }
    },
    [fallBack],
  )

  const openStep = useCallback(
    (next: OathStep) => {
      const visit = go(next)
      void readMessage(next, visit, factsRef.current.seconds, factsRef.current.bestSeconds)
    },
    [go, readMessage],
  )

  // One call at a time.
  const once = useCallback(async (call: (visit: number) => Promise<void>, failed: (kind: OathErrorKind) => void) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setNote("")
    const visit = visitRef.current
    try {
      await call(visit)
    } catch (caught) {
      if (visit === visitRef.current) failed(kindOf(caught))
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [])

  const askPledge = useCallback(() => {
    if (!factsRef.current.running) go("pledge")
  }, [go])

  // NO does nothing: the panel is as it was.
  const refuse = useCallback(() => goHome(), [goHome])

  const take = useCallback(() => {
    void once(
      async (visit) => {
        const reply = await oathTake(deviceTimeZone())
        factsRef.current.adoptRun(reply.run, reply.serverNowMs, reply.bestSeconds)
        if (visit === visitRef.current) goHome(OATH_WORDS.begun)
      },
      (kind) => {
        if (kind === "ALREADY_TAKEN") fallBack(OATH_WORDS.already)
        else setNote(oathProblemText(kind))
      },
    )
  }, [fallBack, goHome, once])

  const askBreak = useCallback(() => {
    if (factsRef.current.running) openStep("first")
  }, [openStep])

  const keep = useCallback(() => goHome(keepLine(factsRef.current.seconds)), [goHome])

  const betray = useCallback(() => openStep("second"), [openStep])

  const goOutside = useCallback(() => {
    const { outsideUntilMs, serverNowMs } = factsRef.current
    // An hour that is counting already is not started again.
    if (serverNowMs !== null && outsideHour(outsideUntilMs, serverNowMs).kind === "running") {
      goHome(OATH_WORDS.seeYou)
      return
    }
    void once(
      async (visit) => {
        const reply = await oathOutside()
        factsRef.current.adoptRun(reply.run, reply.serverNowMs, factsRef.current.bestSeconds)
        if (visit === visitRef.current) goHome(OATH_WORDS.seeYou)
      },
      (kind) => {
        if (kind === "OUTSIDE_RUNNING") fallBack(OATH_WORDS.seeYou)
        else if (kind === "NOT_TAKEN") fallBack(OATH_WORDS.gone)
        else setNote(oathProblemText(kind))
      },
    )
  }, [fallBack, goHome, once])

  const breakAnyway = useCallback(() => openStep("aggressive"), [openStep])

  const resetCount = useCallback(() => {
    void once(
      async (visit) => {
        const reply = await oathBreak()
        factsRef.current.adoptRun(null, reply.serverNowMs, reply.bestSeconds)
        if (visit !== visitRef.current) return
        setResult(reply)
        setTrigger(null)
        const next = go("restart")
        void readMessage("restart", next, reply.seconds, reply.bestSeconds)
      },
      (kind) => {
        if (kind === "NOT_TAKEN") fallBack(OATH_WORDS.gone)
        else setNote(oathProblemText(kind))
      },
    )
  }, [fallBack, go, once, readMessage])

  const runId = result === null ? null : result.runId

  const pickTrigger = useCallback(
    (key: OathTrigger) => {
      if (runId === null) return
      void once(
        async (visit) => {
          await oathSetTrigger(runId, key)
          if (visit === visitRef.current) setTrigger(key)
        },
        (kind) => setNote(oathProblemText(kind)),
      )
    },
    [once, runId],
  )

  const done = useCallback(() => goHome(), [goHome])

  // The two cases below change the step while the hook is drawn (not in an effect), so that the screen never shows a step that is wrong, not even for one frame.
  // A step that no longer fits what is true (the oath was broken or taken on another device) goes back to the panel.
  const stale = !busy && (oath.running ? step === "pledge" : step === "first" || step === "second" || step === "aggressive")
  if (stale) {
    setStep("home")
    setShown(null)
    setNote("")
    setLine(oath.running ? "" : OATH_WORDS.gone)
    setReturned(true)
  }

  // A closed panel forgets where it was: it opens on the home view again.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (!open) {
      setStep("home")
      setShown(null)
      setNote("")
      setLine("")
      setResult(null)
      setTrigger(null)
      setReturned(false)
    }
  }

  // An answer that comes back after the panel was closed changes nothing on the screen.
  useEffect(() => {
    if (!open) visitRef.current += 1
  }, [open])

  // The short line on the home view goes away by itself.
  useEffect(() => {
    if (line === "") return
    const timer = setTimeout(() => setLine(""), OATH_LINE_MS)
    return () => clearTimeout(timer)
  }, [line])

  return { step, shown, note, line, busy, result, trigger, returned, askPledge, refuse, take, askBreak, keep, betray, goOutside, breakAnyway, resetCount, pickTrigger, done }
}

export type OathFlow = ReturnType<typeof useOathFlow>
// AB:OATH.FLOW:END
