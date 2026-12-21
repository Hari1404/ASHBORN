import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import CalendarDock, { type DockMenu } from "@/components/CalendarDock"
import CalendarStats from "@/components/CalendarStats"
import CalendarTrackBars from "@/components/CalendarTrackBars"
import CalendarTrackLines, { type TrackLineGroup } from "@/components/CalendarTrackLines"
import { CALENDAR_LAYERS, type CalendarContext } from "@/lib/calendarLayers"
import { addDays } from "@/lib/floorsRules"
import { daysInMonth, firstOfMonth, minutesText, shortDay, type YearMonth } from "@/lib/calendarRules"
import {
  daysWords, floorRow, learnFactsOfRegions, oathRows, pickedRegions, regionLanes, regionRow, regionWords, shownRegions, trackRegionLine, trackRegions, trackSummary, weekdayShort,
  NO_FOCUS, TRACK_STATUS_WORDS, type TrackAction, type TrackFilters, type TrackFocus,
} from "@/lib/calendarTrack"
import type { StatsAsk } from "@/lib/calendarStats"
import { LEARN_INDEX } from "@/lib/learnRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.TRACKVIEW:START
// The Track view (DECISIONS_CALENDAR.md section 11): the month as lines or as week bars, the line under the title and the dock. The filters live in the screen (they stay when the person goes to another view and back); what is tapped, hovered or open lives here and starts again with every month (the screen gives this component the month as its key). Escape closes the dock first, then clears what is tapped.
const PHONE_QUERY = "(max-width: 699px)"

function watchPhone(changed: () => void): () => void {
  const query = window.matchMedia?.(PHONE_QUERY)
  query?.addEventListener("change", changed)
  return () => query?.removeEventListener("change", changed)
}
function isPhone(): boolean {
  return window.matchMedia?.(PHONE_QUERY).matches === true
}

// "Mon 21 Dec · study 3 h 25 min · <the lines of every layer>"; a day to come says "not yet"
function dayLine(day: string, context: CalendarContext): string {
  const head = weekdayShort(day) + " " + shortDay(day)
  if (day > context.today) return head + " \u00b7 not yet"
  const minutes = context.data.study.get(day)?.minutes ?? 0
  return [head, minutes > 0 ? "study " + minutesText(minutes) : "no study", ...CALENDAR_LAYERS.flatMap((layer) => layer.lines(day, context))].join(" \u00b7 ")
}

function names(key: string) {
  return regionWords(LEARN_INDEX, key)
}

type Props = {
  ym: YearMonth
  // null while the facts of the month have not arrived
  context: CalendarContext | null
  loading: boolean
  today: string
  filters: TrackFilters
  onFilter: (action: TrackAction) => void
  conditionOf: (day: string) => OverviewCondition | null
  goodFromOf: (day: string) => number
  stats: StatsAsk
  onStats: (ask: StatsAsk) => void
}

export default function CalendarTrack({ ym, context, loading, today, filters, onFilter, conditionOf, goodFromOf, stats, onStats }: Props) {
  const phone = useSyncExternalStore(watchPhone, isPhone, () => false)
  const [menu, setMenu] = useState<DockMenu>(null)
  const [tapped, setTapped] = useState<TrackFocus>(NO_FOCUS)
  const [hover, setHover] = useState<TrackFocus>(NO_FOCUS)

  const firstDay = firstOfMonth(ym)
  const dayCount = daysInMonth(ym)
  const days = useMemo(() => Array.from({ length: dayCount }, (_, i) => addDays(firstDay, i)), [firstDay, dayCount])
  const regions = useMemo(
    () => (context === null ? [] : trackRegions(LEARN_INDEX, learnFactsOfRegions(context.data.regions), firstDay, addDays(firstDay, dayCount - 1), today)),
    [context, firstDay, dayCount, today],
  )
  const lanes = useMemo(() => regionLanes(regions), [regions])
  // what the filters pick out of the month: only a change of the regions or of the filters changes it, not a hover or a tap
  const shown = useMemo(() => shownRegions(regions, filters), [regions, filters])
  const picked = useMemo(() => pickedRegions(regions, filters), [regions, filters])
  // a mouse that stays on the same row and day says the same thing again: that must not draw the month again
  const hoverTo = useCallback((next: TrackFocus) => setHover((current) => (current.row === next.row && current.day === next.day ? current : next)), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      if (menu !== null) setMenu(null)
      else {
        setTapped(NO_FOCUS)
        setHover(NO_FOCUS)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menu])

  // a change of the filters lets go of what was tapped
  const filter = useCallback(
    (action: TrackAction) => {
      if (action.type !== "longest") {
        setTapped(NO_FOCUS)
        setHover(NO_FOCUS)
      }
      onFilter(action)
    },
    [onFilter],
  )

  const lines = filters.mode === "lines"
  const focus: TrackFocus = { row: hover.row ?? tapped.row, day: lines ? (hover.day ?? tapped.day) : null }
  const focused = shown.find((r) => (lines ? "region:" + r.key : r.key) === focus.row)

  // the rows of Lines: the facts of the month and the filters decide them, a hover or a tap does not, so they are kept
  const show = filters.show
  const status = filters.status
  const groups = useMemo(() => {
    const made: TrackLineGroup[] = []
    if (context !== null && lines) {
      if (show === "all" || show === "oath") made.push({ id: "oath", title: "Oath", rows: oathRows(days, context.data, today), empty: "" })
      if (show === "all" || show === "floors") made.push({ id: "floors", title: "Floors", rows: [floorRow(days, context.floors, today)], empty: "" })
      if (show === "all" || show === "regions") {
        const empty = status === "all" ? "No region ran this month." : "No region is " + TRACK_STATUS_WORDS[status].toLowerCase() + " this month."
        made.push({ id: "regions", title: "Regions and items", rows: shown.map((r) => regionRow(days, today, r, names(r.key))), empty })
      }
    }
    return made
  }, [context, lines, show, status, days, today, shown])

  let say = loading ? "Loading the days\u2026" : ""
  const inStats = filters.mode === "stats"
  if (context !== null && inStats) say = ""
  else if (context !== null) {
    const parts: string[] = []
    if (focused !== undefined) parts.push(trackRegionLine(focused, names(focused.key).name))
    if (focus.day !== null) parts.push(dayLine(focus.day, context))
    const pickedSay = picked.map((r) => names(r.key).name + " " + daysWords(r.days)).join(" \u00b7 ")
    say = parts.join(" | ") || pickedSay || (lines ? "Hover or tap a row or a day." : trackSummary(regions))
  }

  return (
    <>
      <p className="ab-cal-say" role="status">
        {say}
      </p>
      {inStats ? <CalendarStats ask={stats} onAsk={onStats} data={context?.data ?? null} floors={context?.floors ?? null} today={today} conditionOf={conditionOf} /> : null}
      {context === null && !inStats ? null : (
        <>
          {context === null || inStats ? null : lines ? (
            <CalendarTrackLines days={days} groups={groups} tapped={tapped} focus={focus} onTap={setTapped} onHover={hoverTo} />
          ) : (
            <CalendarTrackBars
              ym={ym}
              phone={phone}
              today={today}
              data={context.data}
              floors={context.floors}
              conditionOf={conditionOf}
              goodFromOf={goodFromOf}
              oathShown={filters.status === "all" && picked.length === 0}
              regions={shown}
              lanes={lanes}
              names={names}
              picked={picked}
              selected={tapped.row}
              focus={focus.row}
              onSelect={(row) => {
                setTapped({ row, day: null })
                setHover(NO_FOCUS)
              }}
              onHover={(row) => hoverTo({ row, day: null })}
            />
          )}
          <CalendarDock filters={filters} onFilter={filter} menu={menu} onMenu={setMenu} regions={regions} firstDay={firstDay} dayCount={dayCount} names={names} />
        </>
      )}
    </>
  )
}
// AB:CALENDAR.TRACKVIEW:END
