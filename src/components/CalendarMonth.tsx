import CalendarBadges from "@/components/CalendarBadges"
import { CALENDAR_CONDITION_LOOK, CALENDAR_LAYERS, studyLine, type CalendarContext } from "@/lib/calendarLayers"
import { dayInWords, minutesText, monthWeeks, weekSummary, weekSummaryLines, weekdayHeaders, WEEKDAY_NAMES, weekdayOf, type YearMonth } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.MONTH:START
// The Month view (DECISIONS_CALENDAR.md section 5): the weeks of one month, a tile for every day and a summary tile that ends every week. On a laptop a week is seven tiles and the summary in a column on the right, under a header of the weekdays; on a phone (under 700 px, in calendar.css) the weeks run together four tiles to a row, the weekday is written on every tile and the summary tile is one more tile. A day of the next or the earlier month that fills a week is an empty place. A day in the future is a quiet tile that cannot be pressed.
// The tile is a button: the colour (data-condition) and the pattern come from the condition of the day (conditionOf, the same rule as the Overview), the badges from the layers that are on. The label says the same in words for a screen reader (the day, the study, then the badges of the layers that are on).
type Props = {
  ym: YearMonth
  context: CalendarContext | null
  today: string
  selected: string | null
  layersOn: Readonly<Record<string, boolean>>
  conditionOf: (day: string) => OverviewCondition | null
  onSelect: (day: string | null) => void
}

function tileLabel(day: string, context: CalendarContext | null, condition: OverviewCondition | null, layersOn: Readonly<Record<string, boolean>>): string {
  const parts = [dayInWords(day)]
  if (context === null) return parts[0] ?? ""
  const study = studyLine(day, context, condition)
  if (study !== "") parts.push(study)
  for (const layer of CALENDAR_LAYERS) {
    if (layersOn[layer.id] !== true) continue
    for (const badge of layer.badges(day, context)) parts.push(badge.text)
  }
  return parts.join(", ")
}

export default function CalendarMonth({ ym, context, today, selected, layersOn, conditionOf, onSelect }: Props) {
  const weeks = monthWeeks(ym)
  return (
    <div className="ab-cal-month" data-loading={context === null ? "on" : undefined}>
      <div className="ab-cal-hd" aria-hidden="true">
        {weekdayHeaders().map((name) => (
          <span key={name}>{name}</span>
        ))}
        <span>Week</span>
      </div>
      <div className="ab-cal-weeks">
        {weeks.map((week) => {
          const first = week[0]?.day ?? ""
          const summary = context === null ? null : weekSummaryLines(weekSummary(week.map((cell) => cell.day), context.data, today))
          return (
            <div className="ab-cal-week" key={first}>
              {week.map((cell) => {
                if (!cell.inMonth) return <span className="ab-cal-pad" key={cell.day} aria-hidden="true" />
                const day = cell.day
                const number = String(Number(day.slice(8, 10)))
                const weekday = (WEEKDAY_NAMES[weekdayOf(day)] ?? "").slice(0, 3)
                if (day > today) {
                  return (
                    <span className="ab-cal-day" data-future="on" key={day} aria-label={dayInWords(day) + ", not yet"} role="img">
                      <span className="ab-cal-dn">{number}</span>
                      <span className="ab-cal-wd">{weekday}</span>
                    </span>
                  )
                }
                const condition = conditionOf(day)
                const study = context === null ? undefined : context.data.study.get(day)
                const badges = context === null ? [] : CALENDAR_LAYERS.flatMap((layer) => (layersOn[layer.id] === true ? layer.badges(day, context) : []))
                return (
                  <button
                    type="button"
                    className="ab-cal-day"
                    key={day}
                    data-condition={condition ?? undefined}
                    data-pattern={condition === null ? undefined : CALENDAR_CONDITION_LOOK[condition].pattern}
                    data-today={day === today ? "on" : undefined}
                    data-selected={day === selected ? "on" : undefined}
                    aria-pressed={day === selected}
                    aria-label={tileLabel(day, context, condition, layersOn)}
                    onClick={() => onSelect(day === selected ? null : day)}
                  >
                    <span className="ab-cal-dn">{number}</span>
                    <span className="ab-cal-wd">{weekday}</span>
                    <span className="ab-cal-mins">{study === undefined ? "" : minutesText(study.minutes)}</span>
                    <CalendarBadges badges={badges} />
                  </button>
                )
              })}
              <div className="ab-cal-wsum">
                <small>Week</small>
                <b>{summary === null ? "" : summary.title}</b>
                <span>{summary === null ? "" : summary.days}</span>
                <span>{summary === null ? "" : summary.time}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
// AB:CALENDAR.MONTH:END
