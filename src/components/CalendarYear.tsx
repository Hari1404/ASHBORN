import { CALENDAR_CONDITION_LOOK, type CalendarBadge, type YearLayerId } from "@/lib/calendarLayers"
import { MONTH_NAMES, dayInWords, yearBlocks, type YearMonth } from "@/lib/calendarRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.YEAR:START
// The Year view (DECISIONS_CALENDAR.md section 7): twelve small blocks, one small square for every day, tinted with the same colour and the same pattern as the Month (the same conditionOf, so it follows the floor rules). With a layer chosen instead of the colour of the day, a square has no tint: it carries the marks of that layer (marksOf gives its badges; the Oath a line, the habits three bars, the floor a number or a sign), and YearKey defines each mark. A square is a button that opens that day in the Month view; the name of a month opens that month. A day in the future is a quiet square. Three blocks in a row on a laptop, two on a phone (calendar.css).
type Layer = Exclude<YearLayerId, "study">

const NOTHING: Record<Layer, string> = { oath: "no oath", habits: "no habits entered", floor: "no floor verdict" }
const HABITS = ["sleep", "water", "face"] as const

// The signs inside one square.
function Marks({ layer, badges }: { layer: Layer; badges: readonly CalendarBadge[] }) {
  if (badges.length === 0) return null
  if (layer === "habits")
    return (
      <>
        {HABITS.map((key) => (
          <i key={key} className="ab-cal-mk" data-habit={key} data-tone={badges.find((badge) => badge.key === key)?.tone ?? "none"} />
        ))}
      </>
    )
  const badge = badges[0]
  if (badge === undefined || badge.tone === "open" || badge.tone === "rest") return null
  const sign = badge.tone === "miss" ? "\u00d7" : badge.tone === "skip" ? "\u00bb" : badge.tone === "hit" ? badge.glyph : ""
  return (
    <i className="ab-cal-mk" data-tone={badge.tone} data-start={badge.tone === "oath" && badge.glyph === "1" ? "on" : undefined}>
      {sign}
    </i>
  )
}

const KEYS: Record<Layer, readonly { word: string; badges: CalendarBadge[] }[]> = {
  oath: [
    { word: "Kept", badges: [{ key: "oath", glyph: "2", tone: "oath", ring: false, text: "" }] },
    { word: "Broken", badges: [{ key: "oath", glyph: "", tone: "miss", ring: false, text: "" }] },
    { word: "Not taken", badges: [] },
  ],
  habits: (["good", "mediocre", "low"] as const).map((tone) => ({
    word: "All " + tone,
    badges: HABITS.map((key) => ({ key, glyph: "", tone, ring: false, text: "" })),
  })),
  floor: [
    { word: "Hit (floor 3)", badges: [{ key: "floor", glyph: "3", tone: "hit", ring: false, text: "" }] },
    { word: "Skip used", badges: [{ key: "floor", glyph: "3", tone: "skip", ring: false, text: "" }] },
    { word: "Missed", badges: [{ key: "floor", glyph: "3", tone: "miss", ring: false, text: "" }] },
    { word: "No verdict", badges: [] },
  ],
}
const NOTE: Record<Layer, string> = {
  oath: "The line joins the days of one run.",
  habits: "Left to right: sleep, water, face washes. A short grey mark means not entered.",
  floor: "A miss ends the attempt.",
}

// What each mark of a layer means, drawn exactly as in the squares.
export function YearKey({ layer }: { layer: Layer }) {
  return (
    <div>
      <h3>{layer === "floor" ? "Floors" : layer === "oath" ? "Oath" : "Habits"}</h3>
      {KEYS[layer].map(({ word, badges }) => (
        <span key={word} className="ab-cal-key">
          <span className="ab-cal-sq ab-cal-sample" data-mark={layer} aria-hidden="true">
            <Marks layer={layer} badges={badges} />
          </span>
          {word}
        </span>
      ))}
      <small>{NOTE[layer]}</small>
    </div>
  )
}

type Props = {
  year: number
  ready: boolean
  today: string
  conditionOf: (day: string) => OverviewCondition | null
  // what the squares show: the colour of the day when left out
  layer?: YearLayerId
  // the badges of the chosen layer for a day
  marksOf?: (day: string) => CalendarBadge[]
  onOpenDay: (day: string) => void
  onOpenMonth: (ym: YearMonth) => void
}

export default function CalendarYear({ year, ready, today, conditionOf, layer = "study", marksOf, onOpenDay, onOpenMonth }: Props) {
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
              if (layer !== "study") {
                const badges = marksOf?.(day) ?? []
                return (
                  <button
                    type="button"
                    key={day}
                    className="ab-cal-sq"
                    data-mark={layer}
                    data-today={day === today ? "on" : undefined}
                    aria-label={dayInWords(day) + ", " + (badges.length === 0 ? NOTHING[layer] : badges.map((badge) => badge.text).join(", "))}
                    onClick={() => onOpenDay(day)}
                  >
                    <Marks layer={layer} badges={badges} />
                  </button>
                )
              }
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
