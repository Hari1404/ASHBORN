import { useCallback, useEffect, useMemo, useState } from "react"
import { CalendarError, calendarRange, type CalendarErrorKind } from "@/lib/calendarApi"
import { CALENDAR_LAYERS, yearConditionOf, type CalendarContext, type YearLayerId } from "@/lib/calendarLayers"
import { addMonths, conditionOfDay, floorIndexOf, monthRange, yearMonthOf, yearRange, type CalendarData, type YearMonth } from "@/lib/calendarRules"
import { statsRange, type StatsAsk } from "@/lib/calendarStats"
import { cutoffsOfDay, readConditionFloors } from "@/lib/conditionFloors"
import type { FloorsLoaded } from "@/lib/floorsApi"
import { floorsToday } from "@/lib/floorsRules"
import type { OverviewCondition } from "@/lib/overviewCondition"
import { deviceTimeZone } from "@/lib/timerApi"

// AB:CALENDAR.HOOK:START
// The state of the Calendar screen (DECISIONS_CALENDAR.md): which view (Month, Track or Year), which month, which day is selected, which layer the Month shows and which the Year shows, and the facts of the days on the screen.
// It READS only. The facts come from calendarRange (one call for the days of the view) and the floor of every day from readConditionFloors (the same shared reader the Overview uses, which never throws: no floor reads as the fallback numbers). The colour of a day is conditionOfDay with the cut-offs of its floor, so it is the colour the Overview gives the same day.
// "Loading" is not a flag that is set: it is the difference between the range the screen asks for and the range that arrived, so an answer that comes late for a range the person has already left never shows (it is kept under its own range and not used). Nothing here is saved: the view, the month and the layers start the same every time (DECISIONS_CALENDAR.md section 9).

// Track draws the same month as the Month view (the same range, so the two views share one call), but as lines and bars.
export type CalendarView = "month" | "track" | "year"
export type CalendarStatus = "loading" | "ready" | "error"

export type CalendarUse = {
  view: CalendarView
  setView: (view: CalendarView) => void
  // the month shown (the year shown, in the Year view)
  ym: YearMonth
  // one month (Month and Track) or one year (Year) forward (1) or back (-1)
  step: (direction: 1 | -1) => void
  goToday: () => void
  // opens a day in the Month view and selects it (the Year view uses this)
  openDay: (day: string) => void
  // opens a month in the Month view with nothing selected (the name of a month in the Year view)
  openMonth: (ym: YearMonth) => void
  today: string
  selected: string | null
  select: (day: string | null) => void
  layersOn: Readonly<Record<string, boolean>>
  // the Month shows ONE layer at a time: this turns that layer on and every other off
  chooseLayer: (id: string) => void
  // what the squares of the Year show (the colour of the day first)
  yearLayer: YearLayerId
  setYearLayer: (id: YearLayerId) => void
  status: CalendarStatus
  errorKind: CalendarErrorKind | null
  retry: () => void
  // null until the facts of the range on the screen have arrived
  context: CalendarContext | null
  // the condition (colour) of a day, or null for a day in the future and while the facts have not arrived
  conditionOf: (day: string) => OverviewCondition | null
  goodFromOf: (day: string) => number
  // the colour a square of the Year shows: conditionOf for the colour of the day; kept, level or verdict as one of the same four for a layer
  yearConditionOf: (day: string) => OverviewCondition | null
}

type Loaded = { key: string; data: CalendarData; floors: FloorsLoaded | null }

// Today on this device, worked out the way the Overview, the Oath and Floors work it out (deviceTimeZone). A device that gives no time zone cannot start a timer either; the Calendar still opens, on UTC.
function deviceToday(): string {
  let zone = "UTC"
  try {
    zone = deviceTimeZone()
  } catch {
    // keep UTC
  }
  return floorsToday(Date.now(), zone)
}

function initialLayers(): Record<string, boolean> {
  return Object.fromEntries(CALENDAR_LAYERS.map((layer) => [layer.id, layer.onAtFirst]))
}

// statsAsk: not null while the Track draws Stats; the days asked for are then those of its period.
export function useCalendar(statsAsk: StatsAsk | null = null): CalendarUse {
  const [today, setToday] = useState(deviceToday)
  const [view, setViewState] = useState<CalendarView>("month")
  const [ym, setYm] = useState<YearMonth>(() => yearMonthOf(today))
  const [selected, setSelected] = useState<string | null>(null)
  const [layersOn, setLayersOn] = useState<Record<string, boolean>>(initialLayers)
  const [yearLayer, setYearLayer] = useState<YearLayerId>("study")
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState<{ key: string; kind: CalendarErrorKind } | null>(null)
  const [attempt, setAttempt] = useState(0)

  const range = view === "year" ? yearRange(ym.year) : view === "track" && statsAsk !== null ? statsRange(statsAsk.period, statsAsk.anchor ?? today) : monthRange(ym)
  const { from, to } = range
  const key = from + "/" + to
  // A failure of a range is old once a new call for that range is on its way (the person left the month and came back, or pressed Try again): it must not be shown as the answer to the new call. So the failure is dropped in the same draw in which the call changes (the state is settled while drawing, as in OathBath.tsx).
  const requestKey = key + "#" + String(attempt)
  const [askedKey, setAskedKey] = useState(requestKey)
  if (askedKey !== requestKey) {
    setAskedKey(requestKey)
    setFailed((current) => (current !== null && current.key === key ? null : current))
  }

  useEffect(() => {
    let alive = true
    void Promise.all([calendarRange(from, to), readConditionFloors()]).then(
      ([data, floors]) => {
        if (!alive) return
        setLoaded({ key: from + "/" + to, data, floors })
        setFailed(null)
      },
      (caught: unknown) => {
        if (!alive) return
        setFailed({ key: from + "/" + to, kind: caught instanceof CalendarError ? caught.kind : "UNKNOWN" })
      },
    )
    return () => {
      alive = false
    }
  }, [from, to, attempt])

  const status: CalendarStatus = failed !== null && failed.key === key ? "error" : loaded !== null && loaded.key === key ? "ready" : "loading"
  const ready = status === "ready" && loaded !== null ? loaded : null

  const context = useMemo<CalendarContext | null>(
    () => (ready === null ? null : { data: ready.data, floors: floorIndexOf(ready.floors === null ? null : ready.floors.state), today }),
    [ready, today],
  )

  const conditionOf = useCallback(
    (day: string): OverviewCondition | null => {
      if (ready === null) return null
      const study = ready.data.study.get(day)
      return conditionOfDay(day, today, study === undefined ? undefined : study.minutes, cutoffsOfDay(ready.floors, day))
    },
    [ready, today],
  )

  // the minutes that make a day good, for the ring of a tile of the Track
  const goodFromOf = useCallback((day: string): number => (ready === null ? 0 : cutoffsOfDay(ready.floors, day).goodFrom), [ready])

  const setView = useCallback((next: CalendarView) => {
    setViewState(next)
    setSelected(null)
  }, [])
  const step = useCallback(
    (direction: 1 | -1) => {
      setYm((current) => addMonths(current, view === "year" ? direction * 12 : direction))
      setSelected(null)
    },
    [view],
  )
  const goToday = useCallback(() => {
    const now = deviceToday()
    setToday(now)
    setYm(yearMonthOf(now))
    setSelected(null)
  }, [])
  const openDay = useCallback((day: string) => {
    setViewState("month")
    setYm(yearMonthOf(day))
    setSelected(day)
  }, [])
  const openMonth = useCallback((next: YearMonth) => {
    setViewState("month")
    setYm(next)
    setSelected(null)
  }, [])
  const chooseLayer = useCallback((id: string) => {
    setLayersOn(Object.fromEntries(CALENDAR_LAYERS.map((layer) => [layer.id, layer.id === id])))
  }, [])
  const yearConditionOfDay = useCallback(
    (day: string): OverviewCondition | null => (context === null ? null : yearConditionOf(yearLayer, day, context, conditionOf(day))),
    [context, conditionOf, yearLayer],
  )
  const retry = useCallback(() => {
    setFailed(null)
    setAttempt((n) => n + 1)
  }, [])

  return {
    view,
    setView,
    ym,
    step,
    goToday,
    openDay,
    openMonth,
    today,
    selected,
    select: setSelected,
    layersOn,
    chooseLayer,
    yearLayer,
    setYearLayer,
    status,
    errorKind: failed !== null && failed.key === key ? failed.kind : null,
    retry,
    context,
    conditionOf,
    goodFromOf,
    yearConditionOf: yearConditionOfDay,
  }
}
// AB:CALENDAR.HOOK:END
