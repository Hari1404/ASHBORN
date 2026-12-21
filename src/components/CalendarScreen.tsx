import { useEffect, type CSSProperties } from "react"
import CalendarMonth from "@/components/CalendarMonth"
import CalendarYear from "@/components/CalendarYear"
import { calendarErrorText } from "@/lib/calendarApi"
import { CALENDAR_CONDITION_LOOK, CALENDAR_LAYERS, conditionVarName, studyLine } from "@/lib/calendarLayers"
import { MONTH_NAMES, dayInWords, monthRange, monthTitle, periodLine, weekSummary, yearRange, firstOfMonth, daysInMonth } from "@/lib/calendarRules"
import { OVERVIEW_CONDITIONS, dayPaletteOf, type OverviewCondition } from "@/lib/overviewCondition"
import { useCalendar } from "@/lib/useCalendar"
import { addDays } from "@/lib/floorsRules"
import "../calendar.css"

// AB:CALENDAR.SCREEN:START
// The Calendar screen (#calendar, DECISIONS_CALENDAR.md): the title and the view buttons, the month or year arrows, the chips of the layers, one line about the period, the Month or the Year view, the card of the selected day and the legend. It only READS (useCalendar). The menu (AppMenu) sits beside it, in the top right corner, as for the other screens, so the head leaves room for it.
// The background is plain css (calendar.css): two soft glows in the colours of TODAY's condition, which this file hands to the css as variables from the palette of the Overview (dayPaletteOf), so the Calendar changes mood with the floor rules and the colours are written once. Nothing moves.
// Everything on the page that says a word about a day comes from the layers (calendarLayers.ts): the chips are CALENDAR_LAYERS, the badges and the lines of the card are theirs. A new layer needs no change here.
// Escape closes the card of a day. Track is shown shut: it needs the learning regions (DECISIONS_CALENDAR.md section 9).
const LEGEND: readonly OverviewCondition[] = ["good", "okay", "notEnough", "unknown"]

export default function CalendarScreen() {
  const cal = useCalendar()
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
    if (view === "month") {
      const first = firstOfMonth(ym)
      const days = Array.from({ length: daysInMonth(ym) }, (_, i) => addDays(first, i))
      say = periodLine(weekSummary(days, context.data, today))
    } else {
      const range = yearRange(ym.year)
      const days = Array.from({ length: 366 }, (_, i) => addDays(range.from, i)).filter((day) => day <= range.to)
      say = periodLine(weekSummary(days, context.data, today))
    }
  }

  const title = view === "month" ? monthTitle(ym) : String(ym.year)
  const monthWord = MONTH_NAMES[ym.month - 1] ?? ""
  const range = view === "month" ? monthRange(ym) : yearRange(ym.year)

  return (
    <main className="ab-cal" data-view={view} data-condition={todayCondition} style={vars as CSSProperties} aria-busy={status === "loading"}>
      <div className="ab-cal-bg" aria-hidden="true" />
      <div className="ab-cal-col">
        <header className="ab-cal-head">
          <h1 className="ab-cal-title">
            {view === "month" ? (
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
            <button type="button" disabled title="Planned: the Track view needs the learning regions">
              Track
            </button>
            <button type="button" aria-pressed={view === "year"} onClick={() => cal.setView("year")}>
              Year
            </button>
          </div>
          <div className="ab-cal-nav">
            <button type="button" aria-label={view === "month" ? "Previous month" : "Previous year"} onClick={() => cal.step(-1)}>
              ‹
            </button>
            <button type="button" aria-label={view === "month" ? "Next month" : "Next year"} onClick={() => cal.step(1)}>
              ›
            </button>
            <button type="button" className="ab-cal-today" onClick={cal.goToday}>
              Today
            </button>
          </div>
        </header>
        <p className="ab-cal-say" role="status">
          {say}
        </p>
        <div className="ab-cal-chips" role="group" aria-label="Layers">
          {CALENDAR_LAYERS.map((layer) => (
            <button type="button" key={layer.id} aria-pressed={cal.layersOn[layer.id] === true} onClick={() => cal.toggleLayer(layer.id)}>
              {layer.label}
            </button>
          ))}
        </div>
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
        ) : (
          <CalendarYear year={ym.year} ready={context !== null} today={today} conditionOf={cal.conditionOf} onOpenDay={cal.openDay} onOpenMonth={cal.openMonth} />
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
              {CALENDAR_LAYERS.flatMap((layer) => (cal.layersOn[layer.id] === true ? layer.lines(selected, context).map((line) => ({ key: layer.id + line, line })) : [])).map((item) => (
                <li key={item.key}>{item.line}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <div className="ab-cal-legend" aria-label="Legend">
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
        </div>
      </div>
    </main>
  )
}
// AB:CALENDAR.SCREEN:END
