import { useCallback, useEffect, useRef, useState } from "react"
import { OathError, oathDaySet, oathResetSettings, oathSetSettings, oathState, type OathDay, type OathErrorKind, type OathRun, type OathState } from "@/lib/oathApi"
import { OATH_SETTINGS_DEFAULTS, addWaterStep, stepFace, tapBottle, type OathSettings } from "@/lib/oathMaths"
import { keepOathBase, keptSeconds, moveSleep, oathProblemText, oathServerNowMs, type OathTimeBase } from "@/lib/oathView"
import { deviceTimeZone } from "@/lib/timerApi"
import { localDay } from "@/lib/timerMaths"

// AB:OATH.STATE:START
// The live state of the Oath panel (a React hook, used by OathPanel.tsx). The database is the only truth: it keeps when the oath was taken, the best run and the counters: W and F of today (and whether today is bathed), S (sleep) of yesterday, because a night is only known once it is over (sleepDay is the day that S belongs to).
// It reads once a moment after the Pro Timer opens (so the quick opening of the timer is not slowed down), again every time the panel opens (when the last reading is older than 5 seconds), when the page comes back,
// and every minute (every 5 seconds while there is no connection). The stopwatch is worked out from the server time of the last reading, never from the clock of the phone alone.
// A tap on W, S or F, and the end of the bath hold, shows at once and is sent to the database (one write at a time; taps that come while a write is on its way are sent together afterwards). When a write fails, the counters go back to
// what the database last said and the reason is shown. The counters of the database are never overwritten by a reading while a tap is on its way.
// While the panel is open the clock ticks every second; while it is closed it ticks every 30 seconds, and only while an oath is kept (the icon says how long). Nothing ticks without an oath when the panel is closed.
// The start, the pledge and the break are in useOathFlow.ts; what they get back from the database is handed to adoptRun here, so the stopwatch follows at once.
// The settings (the numbers of the levels and the seconds of the bath hold) come with every reading. While the owner saved none they are the starting numbers of oathMaths.ts. Saving them is a call of its own, not part of the one-write-at-a-time queue of the counters:
// a refused number is told to the sheet that asked and does not shut the panel (only a lost connection does).

export type OathLink = "loading" | "online" | "offline" | "problem"
export type OathCounters = { water: number; sleepHalfHours: number | null; face: number; bathed: boolean }
type Patch = { water?: number; sleepHalfHours?: number; face?: number; bathed?: boolean }
export type SettingsResult = { ok: true } | { ok: false; text: string }

export const OATH_FIRST_READ_MS = 1200
export const OATH_POLL_MS = 60000
export const OATH_RETRY_MS = 5000
export const OATH_REOPEN_MS = 5000
export const OATH_DAY_RELOAD_MS = 10000
export const OATH_TICK_OPEN_MS = 1000
export const OATH_TICK_CLOSED_MS = 30000

type Reading = { state: OathState; base: OathTimeBase }

function dayCounters(day: OathDay): OathCounters {
  return { water: day.water, sleepHalfHours: day.sleepHalfHours, face: day.face, bathed: day.bathed }
}

function countersOf(state: OathState): OathCounters {
  return dayCounters(state.day)
}

function kindOf(caught: unknown): OathErrorKind {
  return caught instanceof OathError ? caught.kind : "UNKNOWN"
}

export function useOath(open: boolean) {
  const [reading, setReading] = useState<Reading | null>(null)
  const [counters, setCounters] = useState<OathCounters | null>(null)
  const [link, setLink] = useState<OathLink>("loading")
  const [problem, setProblem] = useState("")
  const [now, setNow] = useState(() => Date.now())

  const readingRef = useRef<Reading | null>(null)
  const countersRef = useRef<OathCounters | null>(null)
  const confirmedRef = useRef<OathCounters | null>(null)
  const linkRef = useRef<OathLink>("loading")
  const dirtyRef = useRef<Patch>({})
  const writingRef = useRef(false)
  const seqRef = useRef(0)
  const lastReadRef = useRef(0)
  const aliveRef = useRef(true)

  const showLink = useCallback((next: OathLink, text: string) => {
    linkRef.current = next
    setLink(next)
    setProblem(text)
  }, [])

  const adopt = useCallback((next: OathCounters) => {
    countersRef.current = next
    confirmedRef.current = next
    setCounters(next)
  }, [])

  const load = useCallback(async () => {
    const seq = ++seqRef.current
    const sentAt = Date.now()
    try {
      const state = await oathState(deviceTimeZone())
      if (!aliveRef.current || seq !== seqRef.current) return
      const receivedAt = Date.now()
      lastReadRef.current = receivedAt
      const base = keepOathBase(readingRef.current?.base ?? null, { serverMs: state.serverNowMs, localMs: (sentAt + receivedAt) / 2 }, receivedAt)
      const next = { state, base }
      readingRef.current = next
      setReading(next)
      // A tap that is on its way is newer than the reading: the counters are only taken from the database when nothing is on its way.
      if (!writingRef.current && Object.keys(dirtyRef.current).length === 0) adopt(countersOf(state))
      else confirmedRef.current = countersOf(state)
      showLink("online", "")
      setNow(receivedAt)
    } catch (caught) {
      if (!aliveRef.current || seq !== seqRef.current) return
      const kind = kindOf(caught)
      showLink(kind === "NO_CONNECTION" ? "offline" : "problem", oathProblemText(kind))
    }
  }, [adopt, showLink])

  // One write at a time. Taps that come while a write is on its way are collected in dirtyRef and sent together in the next round of the loop.
  const flush = useCallback(async () => {
    if (writingRef.current) return
    writingRef.current = true
    try {
      while (Object.keys(dirtyRef.current).length > 0) {
        const batch = dirtyRef.current
        dirtyRef.current = {}
        const reply = await oathDaySet(deviceTimeZone(), batch)
        if (!aliveRef.current) return
        const confirmed = dayCounters(reply.day)
        if (Object.keys(dirtyRef.current).length > 0) {
          // Newer taps are waiting: what the database now says is where the counters go back to if the next write fails.
          confirmedRef.current = confirmed
          continue
        }
        adopt(confirmed)
        showLink("online", "")
      }
    } catch (caught) {
      writingRef.current = false
      dirtyRef.current = {}
      if (!aliveRef.current) return
      // What the screen showed was never saved: it goes back to what the database last said, and the reason is shown.
      if (confirmedRef.current !== null) adopt(confirmedRef.current)
      const kind = kindOf(caught)
      showLink(kind === "NO_CONNECTION" ? "offline" : "problem", oathProblemText(kind))
      void load()
    } finally {
      writingRef.current = false
    }
  }, [adopt, load, showLink])

  const change = useCallback(
    (patch: Patch) => {
      const current = countersRef.current
      if (current === null || linkRef.current !== "online") return
      const next = { ...current, ...patch }
      // A tap at the top or bottom of a counter changes nothing (F stops at 30): nothing is sent.
      if (next.water === current.water && next.sleepHalfHours === current.sleepHalfHours && next.face === current.face && next.bathed === current.bathed) return
      countersRef.current = next
      setCounters(next)
      dirtyRef.current = { ...dirtyRef.current, ...patch }
      void flush()
    },
    [flush],
  )

  const tapWater = useCallback(
    (bottle: number) => {
      const current = countersRef.current
      if (current !== null) change({ water: tapBottle(current.water, bottle) })
    },
    [change],
  )

  const moveSleepBy = useCallback(
    (direction: 1 | -1) => {
      const current = countersRef.current
      if (current !== null) change({ sleepHalfHours: moveSleep(current.sleepHalfHours, direction) })
    },
    [change],
  )

  const moveFaceBy = useCallback(
    (direction: 1 | -1) => {
      const current = countersRef.current
      if (current !== null) change({ face: stepFace(current.face, direction) })
    },
    [change],
  )

  // The bath: true marks today as bathed, false takes the mark away. It adds nothing to the face washes.
  const setBathed = useCallback(
    (bathed: boolean) => {
      change({ bathed })
    },
    [change],
  )

  const reload = useCallback(() => {
    void load()
  }, [load])

  // What the database answered about the settings is shown at once. A reading that was already on its way is older than that answer and is thrown away.
  const adoptSettings = useCallback((settings: OathSettings | null) => {
    const old = readingRef.current
    if (old === null) return
    seqRef.current += 1
    const next = { state: { ...old.state, settings }, base: old.base }
    readingRef.current = next
    setReading(next)
  }, [])

  const settingsCall = useCallback(
    async (call: () => Promise<{ settings: OathSettings | null }>): Promise<SettingsResult> => {
      if (linkRef.current !== "online" || readingRef.current === null) return { ok: false, text: oathProblemText("NO_CONNECTION") }
      try {
        const reply = await call()
        if (aliveRef.current) adoptSettings(reply.settings)
        return { ok: true }
      } catch (caught) {
        const kind = kindOf(caught)
        // A lost connection is the state of the whole panel; a refused number is only the business of the sheet.
        if (aliveRef.current && kind === "NO_CONNECTION") showLink("offline", oathProblemText(kind))
        return { ok: false, text: oathProblemText(kind) }
      }
    },
    [adoptSettings, showLink],
  )

  // Saves ALL the numbers of the settings together. Resolves with ok, or with the plain words of what went wrong.
  const saveSettings = useCallback((settings: OathSettings) => settingsCall(() => oathSetSettings(settings)), [settingsCall])

  // Goes back to the starting numbers (the database forgets what was saved).
  const resetSettings = useCallback(() => settingsCall(() => oathResetSettings()), [settingsCall])

  // "Drink water" of the last screen: one level of 200 ml.
  const drinkWater = useCallback(() => {
    const current = countersRef.current
    if (current !== null) change({ water: addWaterStep(current.water) })
  }, [change])

  // What taking, breaking or the outside hour answered is shown at once. A reading that was already on its way is older than that answer and is thrown away.
  const adoptRun = useCallback(
    (run: OathRun | null, serverNowMs: number, bestSeconds: number | null) => {
      const old = readingRef.current
      if (old === null) return
      seqRef.current += 1
      const receivedAt = Date.now()
      lastReadRef.current = receivedAt
      const base = keepOathBase(old.base, { serverMs: serverNowMs, localMs: receivedAt }, receivedAt)
      const next = { state: { ...old.state, serverNowMs, run, bestSeconds }, base }
      readingRef.current = next
      setReading(next)
      showLink("online", "")
      setNow(receivedAt)
    },
    [showLink],
  )

  // The first reading, a moment after the screen is there.
  useEffect(() => {
    aliveRef.current = true
    // A panel that was opened before this moment has read already (a failed reading leaves lastReadRef at 0, so it is tried again).
    const first = setTimeout(() => {
      if (lastReadRef.current === 0) void load()
    }, OATH_FIRST_READ_MS)
    return () => {
      aliveRef.current = false
      seqRef.current += 1
      clearTimeout(first)
    }
  }, [load])

  // The next reading: a minute after the last one, or 5 seconds when there is no connection. A hidden page waits; coming back reads at once.
  useEffect(() => {
    if (link === "loading") return
    const timer = setTimeout(() => {
      if (!document.hidden) void load()
    }, link === "offline" ? OATH_RETRY_MS : OATH_POLL_MS)
    return () => clearTimeout(timer)
  }, [link, reading, load])

  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) return
      setNow(Date.now())
      void load()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [load])

  // Opening the panel shows what the database has now, unless it was read a moment ago.
  useEffect(() => {
    if (open && Date.now() - lastReadRef.current > OATH_REOPEN_MS) void load()
  }, [open, load])

  const running = reading !== null && reading.state.run !== null
  useEffect(() => {
    const wait = open ? OATH_TICK_OPEN_MS : running ? OATH_TICK_CLOSED_MS : 0
    if (wait === 0) return
    const timer = setInterval(() => setNow(Date.now()), wait)
    return () => clearInterval(timer)
  }, [open, running])

  // A new local day (midnight of the device's time zone) has its own counters: read again.
  useEffect(() => {
    if (reading === null) return
    if (localDay(oathServerNowMs(reading.base, now), deviceTimeZone()) !== reading.state.day.day && Date.now() - lastReadRef.current > OATH_DAY_RELOAD_MS) void load()
  }, [now, reading, load])

  const run = reading === null ? null : reading.state.run
  const seconds = run === null || reading === null ? 0 : keptSeconds(run.startedAtMs, oathServerNowMs(reading.base, now))

  return {
    link,
    problem,
    loaded: reading !== null,
    running: run !== null,
    seconds,
    bestSeconds: reading === null ? null : reading.state.bestSeconds,
    outsideUntilMs: run === null ? null : run.outsideUntilMs,
    serverNowMs: reading === null ? null : oathServerNowMs(reading.base, now),
    counters,
    // The day that S (sleep) belongs to: yesterday. W and F are of today.
    sleepDay: reading === null ? null : reading.state.day.sleepDay,
    canEdit: link === "online" && counters !== null,
    // The numbers of the levels and the seconds of the bath hold (the starting numbers while none were saved; settingsSaved says which).
    settings: reading === null ? OATH_SETTINGS_DEFAULTS : (reading.state.settings ?? OATH_SETTINGS_DEFAULTS),
    settingsSaved: reading !== null && reading.state.settings !== null,
    tapWater,
    moveSleep: moveSleepBy,
    moveFace: moveFaceBy,
    setBathed,
    saveSettings,
    resetSettings,
    drinkWater,
    adoptRun,
    reload,
  }
}
// AB:OATH.STATE:END
