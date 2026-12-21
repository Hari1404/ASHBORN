import { useState } from "react"
import { WEEKDAY_NAMES, dayInWords, minutesText, type CalendarData, type FloorIndex } from "@/lib/calendarRules"
import { statsOf, statsSpan, statsStep, statsTitle, type StatsAsk, type StatsPeriod } from "@/lib/calendarStats"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.STATS:START
// The Stats drawing of the Track: Week, Month or Year, its own arrows, the study numbers, a chart and the counts of day colours, habits, floors and the Oath. Plain css bars (calendar.css), no library. A tap on a bar says its number.
type Props = {
  ask: StatsAsk
  onAsk: (ask: StatsAsk) => void
  // null while the days have not arrived
  data: CalendarData | null
  floors: FloorIndex | null
  today: string
  conditionOf: (day: string) => OverviewCondition | null
}

const PERIODS: readonly [StatsPeriod, string][] = [["week", "Week"], ["month", "Month"], ["year", "Year"]]
const timeText = (minutes: number) => minutesText(minutes) || "0 min"

function Split({ name, parts }: { name: string; parts: readonly (readonly [string, string, number])[] }) {
  const total = parts.reduce((sum, [, , n]) => sum + n, 0)
  return (
    <div className="ab-cal-st-split">
      <b>{name}</b>
      <div className="ab-cal-st-line" aria-hidden="true">
        {parts.map(([k, , n]) => (n > 0 ? <i key={k} data-k={k} style={{ flexGrow: n }} /> : null))}
      </div>
      <p>
        {total === 0
          ? "Nothing yet"
          : parts.map(([k, word, n]) => (
              <span key={k} data-k={k}>
                {word} {n}
              </span>
            ))}
      </p>
    </div>
  )
}

export default function CalendarStats({ ask, onAsk, data, floors, today, conditionOf }: Props) {
  const [tapped, setTapped] = useState<string | null>(null)
  const { period } = ask
  const anchor = ask.anchor ?? today
  const move = (next: StatsAsk) => {
    setTapped(null)
    onAsk(next)
  }
  const stats = data === null || floors === null ? null : statsOf(period, anchor, data, floors, today, conditionOf)
  const picked = stats?.bars.find((bar) => bar.key === tapped)
  const top = Math.max(1, ...(stats?.bars.map((bar) => bar.minutes) ?? []))
  const weekTop = Math.max(1, ...(stats?.weekdays ?? []))
  const change = stats === null || stats.before === null ? null : stats.minutes - stats.before

  return (
    <div className="ab-cal-st">
      <div className="ab-cal-st-head">
        <div className="ab-cal-seg" role="group" aria-label="Period">
          {PERIODS.map(([id, word]) => (
            <button type="button" key={id} aria-pressed={period === id} onClick={() => move({ period: id, anchor: ask.anchor })}>
              {word}
            </button>
          ))}
        </div>
        <div className="ab-cal-nav">
          <button type="button" aria-label={"Previous " + period} onClick={() => move({ period, anchor: statsStep(period, anchor, -1) })}>
            ‹
          </button>
          <b>{statsTitle(period, anchor)}</b>
          <button type="button" aria-label={"Next " + period} disabled={statsSpan(period, anchor).to >= today} onClick={() => move({ period, anchor: statsStep(period, anchor, 1) })}>
            ›
          </button>
        </div>
      </div>
      {stats === null ? null : (
        <>
          <dl className="ab-cal-st-big">
            {[
              ["Study time", timeText(stats.minutes), change === null ? "" : (change < 0 ? "−" : "+") + timeText(Math.abs(change)) + " vs last " + period],
              ["Per day", timeText(stats.perDay), String(stats.sessions) + (stats.sessions === 1 ? " session" : " sessions")],
              ["Days studied", String(stats.studied) + " of " + String(stats.counted), "Longest streak " + String(stats.streak)],
              ["Best day", stats.best === null ? "None yet" : timeText(stats.best.minutes), stats.best === null ? "" : dayInWords(stats.best.day)],
            ].map(([term, value, note]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
                <dd>{note}</dd>
              </div>
            ))}
          </dl>
          <section>
            <h3>{period === "year" ? "Study time by month" : "Study time by day"}</h3>
            <div className="ab-cal-st-bars">
              {stats.bars.map((bar) => (
                <button type="button" key={bar.key} aria-label={bar.name + ", " + timeText(bar.minutes)} aria-pressed={tapped === bar.key} onClick={() => setTapped(bar.key)}>
                  <i data-k={bar.condition ?? undefined} style={{ height: (bar.minutes / top) * 100 + "%" }} />
                  <small>{period !== "month" || bar.label === "1" || Number(bar.label) % 5 === 0 ? bar.label : "\u00a0"}</small>
                </button>
              ))}
            </div>
            <p className="ab-cal-st-note">{picked === undefined ? "Tallest bar " + timeText(top > 1 ? top : 0) + ". Tap a bar to read it." : picked.name + ": " + timeText(picked.minutes)}</p>
          </section>
          <section>
            <h3>Days</h3>
            <Split name="Day colour" parts={[["good", "Good", stats.colours.good], ["okay", "Okay", stats.colours.okay], ["notEnough", "Not enough", stats.colours.notEnough], ["unknown", "No study", stats.colours.unknown]]} />
            {(["sleep", "water", "face"] as const).map((key) => (
              <Split key={key} name={key === "sleep" ? "Sleep" + (stats.sleepHours === null ? "" : ", average " + stats.sleepHours.toFixed(1) + " h") : key === "water" ? "Water" : "Face washes"} parts={[["good", "Good", stats.habits[key].good], ["mediocre", "Mediocre", stats.habits[key].mediocre], ["low", "Low", stats.habits[key].low]]} />
            ))}
            <Split name="Floors" parts={[["hit", "Hit", stats.floor.hit], ["skip", "Skip used", stats.floor.skip], ["miss", "Missed", stats.floor.miss]]} />
            <Split name="Oath" parts={[["kept", "Kept", stats.oath.kept], ["broke", "Broke", stats.oath.broke]]} />
          </section>
          {period === "week" ? null : (
            <section>
              <h3>Average by weekday</h3>
              <ul className="ab-cal-st-week">
                {stats.weekdays.map((minutes, i) => (
                  <li key={WEEKDAY_NAMES[(i + 1) % 7]}>
                    <span>{WEEKDAY_NAMES[(i + 1) % 7]?.slice(0, 3)}</span>
                    <u style={{ width: (minutes / weekTop) * 100 + "%" }} />
                    <em>{timeText(minutes)}</em>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
// AB:CALENDAR.STATS:END
