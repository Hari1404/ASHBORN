import { useEffect, useReducer, useState, type CSSProperties } from "react"
import { CalendarIconPicture } from "@/components/CalendarBadges"
import CalendarMonth from "@/components/CalendarMonth"
import CalendarTrack from "@/components/CalendarTrack"
import CalendarYear, { YearKey } from "@/components/CalendarYear"
import { calendarErrorText } from "@/lib/calendarApi"
import { CALENDAR_CONDITION_LOOK, CALENDAR_LAYERS, YEAR_LAYERS, YEAR_SENTENCE, conditionVarName, studyLine } from "@/lib/calendarLayers"
import { MONTH_NAMES, dayInWords, monthRange, monthTitle, periodLine, weekSummary, yearRange, firstOfMonth, daysInMonth } from "@/lib/calendarRules"
import { OVERVIEW_CONDITIONS, dayPaletteOf, type OverviewCondition } from "@/lib/overviewCondition"
import { TRACK_AT_FIRST, trackFiltersStep } from "@/lib/calendarTrack"
import type { StatsAsk } from "@/lib/calendarStats"
import { useCalendar } from "@/lib/useCalendar"
import { addDays } from "@/lib/floorsRules"
import "../calendar.css"

// AB:CALENDAR.SCREEN:START
// The Calendar screen (#calendar, DECISIONS_CALENDAR.md): the title and the view buttons, the month or year arrows, the chips (the Month shows one layer at a time; the Year shows the colour of the day or one layer), one line about the period, the Month, Track or Year view, the card of the selected day and the legend. It only READS (useCalendar). The menu (AppMenu) sits beside it, in the top right corner, as for the other screens, so the head leaves room for it.
// The background is plain css (calendar.css): two soft glows in the colours of TODAY's condition, which this file hands to the css as variables from the palette of the Overview (dayPaletteOf), so the Calendar changes mood with the floor rules and the colours are written once. What moves: the dock of the Track and the highlight of its week bars.
// Everything on the page that says a word about a day comes from the layers (calendarLayers.ts): the chips of the Month are CALENDAR_LAYERS, the badges and the lines of the card are theirs (the card lists the lines of ALL layers, also of the ones that are not on). A new layer needs no change here (the Year has its own short list, YEAR_LAYERS).
// Escape closes the card of a day. The Track (CalendarTrack.tsx) writes its own line under the title, has no chips (its dock filters) and no card; its filters live here so they stay between views.
const LEGEND: readonly OverviewCondition[] = ["good", "okay", "notEnough", "unknown"]

export default function CalendarScreen() {
  const [trackFilters, onTrackFilter] = useReducer(trackFiltersStep, TRACK_AT_FIRST)
  const [statsAsk, setStatsAsk] = useState<StatsAsk>({ period: "week", anchor: null })
  const inStats = trackFilters.mode === "stats"
  const cal = useCalendar(inStats ? statsAsk : null)
  const { view, ym, status, context, today, selected, select } = cal

  useEffect(() => {
    if (selected === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") select(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [selected, select])

  const todayCondition = cal.conditionOf(today) ?? "unknown"
  const palette = dayPaletteOf(todayCondition)
  const vars: Record<string, string> = { "--ab-cal-beam": palette.beam, "--ab-cal-accent": palette.accent }
  for (const condition of OVERVIEW_CONDITIONS) vars["--ab-cal-c-" + conditionVarName(condition)] = dayPaletteOf(condition).beam

  // the line under the title
  let say = ""
  if (status === "loading") say = "Loading the days…"
  else if (status === "error") say = ""
  else if (context !== null) {
    if (view !== "year") {
      const first = firstOfMonth(ym)
      const days = Array.from({ length: daysInMonth(ym) }, (_, i) => addDays(first, i))
      say = periodLine(weekSummary(days, context.data, today))
    } else {
      const range = yearRange(ym.year)
      const days = Array.from({ length: 366 }, (_, i) => addDays(range.from, i)).filter((day) => day <= range.to)
      say = periodLine(weekSummary(days, context.data, today))
    }
  }

  if (view === "year" && status === "ready" && cal.yearLayer !== "study") say = YEAR_SENTENCE[cal.yearLayer]

  const title = view === "year" ? String(ym.year) : monthTitle(ym)
  const monthWord = MONTH_NAMES[ym.month - 1] ?? ""
  const range = view === "month" ? monthRange(ym) : yearRange(ym.year)

  return (
    <main className="ab-cal" data-view={view} data-condition={todayCondition} style={vars as CSSProperties} aria-busy={status === "loading"}>
      <div className="ab-cal-bg" aria-hidden="true" />
      <div className="ab-cal-col">
        <header className="ab-cal-head">
          <h1 className="ab-cal-title">
            {view === "track" && inStats ? (
              "Stats"
            ) : view !== "year" ? (
              <>
                {monthWord} <span>{ym.year}</span>
              </>
            ) : (
              title
            )}
          </h1>
          <div className="ab-cal-seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "month"} onClick={() => cal.setView("month")}>
              Month
            </button>
            <button type="button" aria-pressed={view === "track"} onClick={() => cal.setView("track")}>
              Track
            </button>
            <button type="button" aria-pressed={view === "year"} onClick={() => cal.setView("year")}>
              Year
            </button>
          </div>
          <div className="ab-cal-nav" hidden={view === "track" && inStats}>
            <button type="button" aria-label={view === "year" ? "Previous year" : "Previous month"} onClick={() => cal.step(-1)}>
              ‹
            </button>
            <button type="button" aria-label={view === "year" ? "Next year" : "Next month"} onClick={() => cal.step(1)}>
              ›
            </button>
            <button type="button" className="ab-cal-today" onClick={cal.goToday}>
              Today
            </button>
          </div>
        </header>
        {view === "track" ? null : (
          <>
            <p className="ab-cal-say" role="status">
              {say}
            </p>
            <div className="ab-cal-chips" role="group" aria-label="Layers">
              {view === "year"
                ? YEAR_LAYERS.map((layer) => (
                    <button type="button" key={layer.id} aria-pressed={cal.yearLayer === layer.id} onClick={() => cal.setYearLayer(layer.id)}>
                      {layer.label}
                    </button>
                  ))
                : CALENDAR_LAYERS.map((layer) => (
                    <button type="button" key={layer.id} aria-pressed={cal.layersOn[layer.id] === true} onClick={() => cal.chooseLayer(layer.id)}>
                      {layer.label}
                    </button>
                  ))}
            </div>
          </>
        )}
        {status === "error" ? (
          <div className="ab-cal-error" role="alert">
            <p>{calendarErrorText(cal.errorKind ?? "UNKNOWN")}</p>
            <button type="button" onClick={cal.retry}>
              Try again
            </button>
          </div>
        ) : null}
        {view === "month" ? (
          <CalendarMonth ym={ym} context={context} today={today} selected={selected} layersOn={cal.layersOn} conditionOf={cal.conditionOf} onSelect={cal.select} />
        ) : view === "track" ? (
          <CalendarTrack key={monthTitle(ym)} ym={ym} context={context} loading={status === "loading"} today={today} filters={trackFilters} onFilter={onTrackFilter} conditionOf={cal.conditionOf} goodFromOf={cal.goodFromOf} stats={statsAsk} onStats={setStatsAsk} />
        ) : (
          <CalendarYear year={ym.year} ready={context !== null} today={today} conditionOf={cal.conditionOf} layer={cal.yearLayer} marksOf={(day) => (context === null ? [] : (CALENDAR_LAYERS.find((layer) => layer.id === cal.yearLayer)?.badges(day, context) ?? []))} onOpenDay={cal.openDay} onOpenMonth={cal.openMonth} />
        )}
        {selected !== null && context !== null && view === "month" && selected >= range.from && selected <= range.to ? (
          <section className="ab-cal-card" aria-label="The day" data-condition={cal.conditionOf(selected) ?? undefined}>
            <div className="ab-cal-cardhead">
              <h2>{dayInWords(selected)}</h2>
              <button type="button" onClick={() => cal.select(null)}>
                Close
              </button>
            </div>
            <p className="ab-cal-cardstudy">{studyLine(selected, context, cal.conditionOf(selected))}</p>
            <ul>
              {CALENDAR_LAYERS.flatMap((layer) => layer.lines(selected, context).map((line) => ({ key: layer.id + line, line }))).map((item) => (
                <li key={item.key}>{item.line}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <div className="ab-cal-legend" aria-label="Legend">
          {view === "year" && cal.yearLayer !== "study" ? (
            <YearKey layer={cal.yearLayer} />
          ) : (
            <>
          <div>
            <h3>Day colour</h3>
            {LEGEND.map((condition) => (
              <span key={condition} className="ab-cal-key" data-condition={condition} data-pattern={CALENDAR_CONDITION_LOOK[condition].pattern}>
                <i />
                {CALENDAR_CONDITION_LOOK[condition].word}
              </span>
            ))}
            <small>The minutes follow the floor you are on.</small>
          </div>
          <div>
            <h3>Habits</h3>
            {(["good", "mediocre", "low"] as const).map((tone) => (
              <span key={tone} className="ab-cal-key">
                <span className="ab-cal-bd" data-tone={tone} />
                {tone[0]?.toUpperCase()}
                {tone.slice(1)}
              </span>
            ))}
            <small>Sleep, water and face washes. A ring on the face is a bath.</small>
          </div>
          <div>
            <h3>Floors</h3>
            {(
              [
                ["hit", "floor", "Hit"],
                ["skip", "skip", "Skip used"],
                ["miss", "miss", "Missed"],
              ] as const
            ).map(([tone, icon, word]) => (
              <span key={tone} className="ab-cal-key">
                <span className="ab-cal-bd" data-tone={tone}>
                  <CalendarIconPicture icon={icon} />
                </span>
                {word}
              </span>
            ))}
            <small>A miss ends the attempt.</small>
          </div>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
// AB:CALENDAR.SCREEN:END
