import { type CSSProperties } from "react"
import { WEEKDAY_NAMES, monthWeeks, shortDay, weekSummary, weekSummaryLines, weekdayHeaders, weekdayOf, type CalendarData, type YearMonth } from "@/lib/calendarRules"
import { barArea, barHeight, rowBars, trackRegionLine, weekdayShort, type TrackRegion } from "@/lib/calendarTrack"

// AB:CALENDAR.TRACKVIEW:START
// Track, Week bars: on a laptop one row for each week (seven tiles and the summary of the week), on a phone the days of the month in rows of four. The regions lie over the tiles as bars, each in its own lane (regionLanes). A bar is round where the region starts or ends inside the row and fades out on the right while the region is still open. A tap selects a bar; the others dim and the days it covers get a ring (data-in). The picked regions get the ring while nothing is selected.
type Props = {
  ym: YearMonth
  phone: boolean
  today: string
  data: CalendarData
  regions: readonly TrackRegion[]
  lanes: ReadonlyMap<string, number>
  names: (key: string) => { code: string; name: string }
  picked: readonly TrackRegion[]
  selected: string | null
  focus: string | null
  onSelect: (key: string | null) => void
  onHover: (key: string | null) => void
}

const PHONE_TILES = 4

export default function CalendarTrackBars({ ym, phone, today, data, regions, lanes, names, picked, selected, focus, onSelect, onHover }: Props) {
  const weeks = monthWeeks(ym)
  const inMonth = weeks.flat().flatMap((cell) => (cell.inMonth ? [cell.day] : []))
  const rows: (string | null)[][] = phone
    ? Array.from({ length: Math.ceil(inMonth.length / PHONE_TILES) }, (_, i) => inMonth.slice(i * PHONE_TILES, (i + 1) * PHONE_TILES))
    : weeks.map((week) => week.map((cell) => (cell.inMonth ? cell.day : null)))
  const focused = regions.find((r) => r.key === focus)
  const ringed = focused !== undefined ? [focused] : picked

  return (
    <div className="ab-cal-month ab-cal-track" onPointerLeave={() => onHover(null)}>
      {phone ? null : (
        <div className="ab-cal-hd" aria-hidden="true">
          {weekdayHeaders().map((name) => (
            <span key={name}>{name}</span>
          ))}
          <span>Week</span>
        </div>
      )}
      <div className="ab-cal-trows">
        {rows.map((cells, at) => {
          const { rows: laneRows, bars } = rowBars(cells, regions, lanes)
          const height = barHeight(laneRows, picked.length > 0, phone)
          const summary = phone ? null : weekSummaryLines(weekSummary(weeks[at]?.map((cell) => cell.day) ?? [], data, today))
          return (
            <div className="ab-cal-trow" key={at} style={{ "--ab-cal-area": barArea(laneRows, height) + "px" } as CSSProperties}>
              {cells.map((day, i) =>
                day === null ? (
                  <span className="ab-cal-pad" key={"pad" + String(i)} aria-hidden="true" />
                ) : (
                  <span
                    className="ab-cal-day"
                    key={day}
                    role="img"
                    aria-label={(WEEKDAY_NAMES[weekdayOf(day)] ?? "") + " " + shortDay(day)}
                    data-future={day > today ? "on" : undefined}
                    data-today={day === today ? "on" : undefined}
                    data-in={ringed.some((r) => day >= r.from && day <= r.to) ? "on" : undefined}
                  >
                    <span className="ab-cal-dn">{Number(day.slice(8, 10))}</span>
                    <span className="ab-cal-wd">{weekdayShort(day)}</span>
                  </span>
                ),
              )}
              {summary === null ? null : (
                <div className="ab-cal-wsum">
                  <small>Week</small>
                  <b>{summary.title}</b>
                  <span>{summary.days}</span>
                  <span>{summary.time}</span>
                </div>
              )}
              {laneRows === 0 ? null : (
                <div className="ab-cal-lanes" style={{ gridTemplateRows: "repeat(" + String(laneRows) + "," + String(height) + "px)" }}>
                  {bars.map((bar) => {
                    const { region } = bar
                    const words = names(region.key)
                    // a label needs a bar that is high enough and, on a laptop, wider than one tile
                    const labelled = height >= 11 && (phone || bar.end - bar.start > 1)
                    const tail = !bar.endsHere ? "" : region.state === "open" ? " \u00b7 day " + String(region.days) : " \u00b7 " + String(region.days) + (region.days === 1 ? " day" : " days") + (region.state === "passed" ? " \u2713" : "")
                    return (
                      <button
                        type="button"
                        key={region.key}
                        className="ab-cal-bar"
                        data-tone={region.tone}
                        data-starts={bar.startsHere ? "on" : undefined}
                        data-ends={bar.endsHere ? "on" : undefined}
                        data-open={bar.endsHere && region.state === "open" ? "on" : undefined}
                        data-dim={focused !== undefined && focused.key !== region.key ? "on" : undefined}
                        aria-pressed={selected === region.key}
                        aria-label={trackRegionLine(region, words.name)}
                        style={{ gridColumn: String(bar.start) + " / " + String(bar.end), gridRow: bar.row, height }}
                        onClick={() => onSelect(selected === region.key ? null : region.key)}
                        onPointerOver={(event) => {
                          if (event.pointerType === "mouse") onHover(region.key)
                        }}
                        onPointerOut={() => onHover(null)}
                      >
                        {labelled ? words.code + tail : ""}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
// AB:CALENDAR.TRACKVIEW:END
