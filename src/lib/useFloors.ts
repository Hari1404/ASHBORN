import { useCallback, useEffect, useRef, useState } from "react"
import { forgetConditionFloors } from "@/lib/conditionFloors"
import { FloorsError, type FloorLook } from "@/lib/floorsApi"
import { floorsToday, skipBlock, type DayResult, type FloorsState, type SkipBlock, type StartOn } from "@/lib/floorsRules"
import {
  changeGoodFrom,
  changeSetting,
  openFloors,
  pressMoveUpFrom,
  pressSkipToday,
  realPorts,
  startFloors,
  type Acted,
  type FloorsPorts,
  type Opened,
} from "@/lib/floorsSync"
import { TimerError } from "@/lib/timerApi"

// AB:FLOORS.HOOK:START
// The live state of Floors for a screen (no screen uses it yet: Packet 13D is the first). It keeps what floorsSync.ts gave and nothing else: the database is the only truth.
// It reads the state when the screen opens, when the page comes back to the front, and when the local day changes while the page stays open (midnight), and every
// one of those reads closes the unclosed days (floorsSync.ts openFloors). It never starts Floors by itself: status "not_started" waits for start().
// The result of the last read that closed a day is kept (closed, showAway, for the away sheet) until a later read closes another day. Nothing here decides a rule:
// skipBlocked is the answer of the rules for today, and the buttons give back what floorsSync.ts answered.
// The readings that come by themselves (the screen opening, the page coming back, midnight) join a reading that is under way (Packet 13G). Two at once would both try to close the days: the second would find
// nothing left, and the days of the first, dropped as the older answer, would never reach the away sheet (React StrictMode opens a screen twice). refresh() always starts a new reading.
// Without a connection the status is "offline" and nothing is changed. Any other error is the status "problem" with its name in problem.
// What is tied to the database and the screen: see CONNECTIONS.md C104 and C105. The tests are in src/lib/useFloors.hook.test.ts.

export const DAY_CHECK_MS = 60000

export type FloorsStatus = "loading" | "not_started" | "ready" | "offline" | "problem"

export type FloorsView = {
  status: FloorsStatus
  // the name of the error when status is "problem" (or "offline"), else null
  problem: string | null
  state: FloorsState | null
  looks: FloorLook[]
  // the minutes typed for GOOD, by floor (a floor with none is missing)
  goodFrom: Record<number, number>
  today: string | null
  // null: SKIP TODAY is allowed. Otherwise the reason (only last_day, after_skip and no_skips have words on the screen). null too while there is no state.
  skipBlocked: SkipBlock | null
  closed: DayResult[]
  showAway: boolean
  // the day of the running session that keeps days from closing, or null
  waitingOn: string | null
  busy: boolean
}

export type FloorsActions = {
  refresh: () => Promise<void>
  start: () => Promise<boolean>
  skip: () => Promise<Acted<SkipBlock> | null>
  moveUp: (fromFloor: number, startOn: StartOn) => Promise<Acted<never> | null>
  setSetting: (floor: number, target: number, days: number, skips: number) => Promise<boolean>
  // The minutes from which a day on a floor is GOOD, or null to empty them. True when it was saved.
  setGoodFrom: (floor: number, goodFrom: number | null) => Promise<boolean>
}

const FIRST: FloorsView = {
  status: "loading",
  problem: null,
  state: null,
  looks: [],
  goodFrom: {},
  today: null,
  skipBlocked: null,
  closed: [],
  showAway: false,
  waitingOn: null,
  busy: false,
}

function problemOf(error: unknown): { status: "offline" | "problem"; name: string } {
  const kind = error instanceof FloorsError || error instanceof TimerError ? error.kind : "UNKNOWN"
  return { status: kind === "NO_CONNECTION" ? "offline" : "problem", name: kind }
}

export function useFloors(ports: FloorsPorts = realPorts): FloorsView & FloorsActions {
  const [view, setView] = useState<FloorsView>(FIRST)
  const alive = useRef(true)
  // Only the newest request may change the view: an older answer that arrives late is dropped.
  const latest = useRef(0)
  const todayRef = useRef<string | null>(null)
  // the reading that is under way, or null
  const reading = useRef<Promise<Opened> | null>(null)

  const show = useCallback((opened: Opened) => {
    if (opened.kind === "not_started") {
      todayRef.current = opened.today
      setView((old) => ({ ...FIRST, status: "not_started", today: opened.today, busy: false, closed: old.closed, showAway: old.showAway }))
      return
    }
    todayRef.current = opened.today
    setView((old) => {
      const closedNow = opened.closed.length > 0
      return {
        status: "ready",
        problem: null,
        state: opened.loaded.state,
        looks: opened.loaded.looks,
        goodFrom: opened.loaded.goodFrom,
        today: opened.today,
        skipBlocked: skipBlock(opened.loaded.state, opened.today),
        closed: closedNow ? opened.closed : old.closed,
        showAway: closedNow ? opened.showAway : old.showAway,
        waitingOn: opened.waitingOn,
        busy: false,
      }
    })
  }, [])

  // Runs one request. Gives its answer, or null when it failed (the view then says why) or when a newer request has begun.
  const run = useCallback(
    async <T>(request: () => Promise<T>, apply: (answer: T) => void): Promise<T | null> => {
      const mine = ++latest.current
      setView((old) => ({ ...old, busy: true }))
      try {
        const answer = await request()
        if (!alive.current || mine !== latest.current) return null
        apply(answer)
        return answer
      } catch (error) {
        if (!alive.current || mine !== latest.current) return null
        const { status, name } = problemOf(error)
        setView((old) => ({ ...old, status, problem: name, busy: false }))
        return null
      }
    },
    [],
  )

  const read = useCallback(() => {
    const answer = openFloors(ports)
    reading.current = answer
    const over = () => {
      if (reading.current === answer) reading.current = null
    }
    void answer.then(over, over)
    return answer
  }, [ports])

  const refresh = useCallback(async () => {
    await run(read, show)
  }, [read, run, show])

  // a reading that comes by itself: it takes the answer of the one under way, when there is one
  const readByItself = useCallback(async () => {
    await run(() => reading.current ?? read(), show)
  }, [read, run, show])

  const start = useCallback(async () => {
    const answer = await run(() => startFloors(ports), show)
    return answer !== null
  }, [ports, run, show])

  // A saved setting moves the cut-offs of the day colour (the target of a floor, the minutes for GOOD): the Overview must not go on with the answer it kept for a few seconds (src/lib/conditionFloors.ts).
  const showAndForgetColour = useCallback(
    (opened: Opened) => {
      forgetConditionFloors()
      show(opened)
    },
    [show],
  )

  const skip = useCallback(() => run(() => pressSkipToday(ports), (answer) => showActed(answer, show)), [ports, run, show])

  const moveUp = useCallback((fromFloor: number, startOn: StartOn) => run(() => pressMoveUpFrom(ports, fromFloor, startOn), (answer) => showActed(answer, show)), [ports, run, show])

  const setSetting = useCallback(
    async (floor: number, target: number, days: number, skips: number) => {
      const answer = await run(() => changeSetting(ports, floor, target, days, skips), showAndForgetColour)
      return answer !== null
    },
    [ports, run, showAndForgetColour],
  )

  const setGoodFrom = useCallback(
    async (floor: number, goodFrom: number | null) => {
      const answer = await run(() => changeGoodFrom(ports, floor, goodFrom), showAndForgetColour)
      return answer !== null
    },
    [ports, run, showAndForgetColour],
  )

  useEffect(() => {
    alive.current = true
    void readByItself()
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") void readByItself()
    }
    document.addEventListener("visibilitychange", onVisible)
    // Midnight with the page open: when the local day is not the day of the last reading, read again (and close yesterday).
    const timer = setInterval(() => {
      try {
        if (todayRef.current !== null && floorsToday(ports.nowMs(), ports.timeZone()) !== todayRef.current) void readByItself()
      } catch {
        // a device that gives no time zone: the next reading says so
      }
    }, DAY_CHECK_MS)
    return () => {
      alive.current = false
      document.removeEventListener("visibilitychange", onVisible)
      clearInterval(timer)
    }
  }, [ports, readByItself])

  return { ...view, refresh, start, skip, moveUp, setSetting, setGoodFrom }
}

function showActed<B>(answer: Acted<B>, show: (opened: Opened) => void): void {
  if (answer.kind === "not_started") show(answer)
  else show(answer.opened)
}
// AB:FLOORS.HOOK:END
