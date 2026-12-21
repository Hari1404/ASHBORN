import { CALENDAR_CONDITION_LOOK } from "@/lib/calendarLayers"
import { MONTH_NAMES, dayInWords, yearBlocks, type YearMonth } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.YEAR:START
// The Year view (DECISIONS_CALENDAR.md section 7): twelve small blocks, one small square for every day, tinted with the same colour and the same pattern as the Month (the same conditionOf, so it follows the floor rules). A square is a button that opens that day in the Month view; the name of a month opens that month. A day in the future is a quiet square. Three blocks in a row on a laptop, two on a phone (calendar.css).
type Props = {
  year: number
  ready: boolean
  today: string
  conditionOf: (day: string) => OverviewCondition | null
  onOpenDay: (day: string) => void
  onOpenMonth: (ym: YearMonth) => void
}

export default function CalendarYear({ year, ready, today, conditionOf, onOpenDay, onOpenMonth }: Props) {
  return (
    <div className="ab-cal-year" data-loading={ready ? undefined : "on"}>
      {yearBlocks(year).map((block) => (
        <section className="ab-cal-ym" key={block.ym.month} aria-label={(MONTH_NAMES[block.ym.month - 1] ?? "") + " " + String(year)}>
          <button type="button" className="ab-cal-ymname" onClick={() => onOpenMonth(block.ym)}>
            {MONTH_NAMES[block.ym.month - 1]}
          </button>
          <div className="ab-cal-sqs">
            {Array.from({ length: block.lead }, (_, i) => (
              <span key={"lead" + String(i)} className="ab-cal-sqpad" aria-hidden="true" />
            ))}
            {block.days.map((day) => {
              if (day > today) return <span key={day} className="ab-cal-sq" data-future="on" role="img" aria-label={dayInWords(day) + ", not yet"} />
              const condition = conditionOf(day)
              return (
                <button
                  type="button"
                  key={day}
                  className="ab-cal-sq"
                  data-condition={condition ?? undefined}
                  data-pattern={condition === null ? undefined : CALENDAR_CONDITION_LOOK[condition].pattern}
                  data-today={day === today ? "on" : undefined}
                  aria-label={dayInWords(day) + (condition === null ? "" : ", " + CALENDAR_CONDITION_LOOK[condition].word.toLowerCase())}
                  onClick={() => onOpenDay(day)}
                />
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
// AB:CALENDAR.YEAR:END
