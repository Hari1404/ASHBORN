import { memo, type CSSProperties, type MouseEvent, type PointerEvent } from "react"
import { NO_FOCUS, type TrackFocus, type TrackRow } from "@/lib/calendarTrack"

// AB:CALENDAR.TRACKVIEW:START
// Track, Lines: one thin row per thing and one cell per day of the month, the count at the end of the row. A row is one button: a tap on a day marks that day and the row, a tap elsewhere on the row marks the row, the same tap again clears. The cells are hidden from a screen reader (the label of the row says the name and the count). data-v on a cell is its colour, data-future a day to come. On a phone (calendar.css) the code stands for the name and only every seventh day number is written.
export type TrackLineGroup = { id: string; title: string; rows: TrackRow[]; empty: string }

type Props = {
  days: readonly string[]
  groups: readonly TrackLineGroup[]
  tapped: TrackFocus
  focus: TrackFocus
  onTap: (focus: TrackFocus) => void
  // a mouse only: null when it left the rows
  onHover: (focus: TrackFocus) => void
}

// One cell of a row. A row has a cell for every day and a tap or a hover changes the mark of one column only, so a cell is redrawn only when its own facts (the cell comes from the kept rows, the same object until the month or a filter changes) or its mark change.
const Cell = memo(function Cell({ cell, marked }: { cell: TrackRow["cells"][number]; marked: boolean }) {
  return (
    <i data-d={cell.day} data-v={cell.value ?? undefined} data-future={cell.future ? "on" : undefined} data-marked={marked ? "on" : undefined}>
      {cell.text}
    </i>
  )
})

function cellDay(target: EventTarget): string | null {
  return target instanceof Element ? (target.closest("[data-d]")?.getAttribute("data-d") ?? null) : null
}

export default function CalendarTrackLines({ days, groups, tapped, focus, onTap, onHover }: Props) {
  const style = { "--ab-cal-n": days.length } as CSSProperties
  const rowThere = groups.some((g) => g.rows.some((r) => r.id === focus.row))

  const tap = (row: string, event: MouseEvent) => {
    const day = cellDay(event.target)
    const again = tapped.row === row && (day === null || tapped.day === day)
    onTap(again ? NO_FOCUS : { row, day: day ?? tapped.day })
  }
  const move = (row: string, event: PointerEvent) => {
    if (event.pointerType === "mouse") onHover({ row, day: cellDay(event.target) })
  }

  return (
    <div className="ab-cal-tl" style={style} onPointerLeave={() => onHover(NO_FOCUS)}>
      <div className="ab-cal-tl-row ab-cal-tl-head" aria-hidden="true">
        <span />
        <span className="ab-cal-tl-cells">
          {days.map((day) => (
            <i key={day} data-marked={day === focus.day ? "on" : undefined}>
              {Number(day.slice(8, 10))}
            </i>
          ))}
        </span>
        <span />
      </div>
      {groups.map((group) => (
        <section key={group.id} aria-label={group.title}>
          <h3>{group.title}</h3>
          {group.rows.length === 0 ? <p className="ab-cal-tl-empty">{group.empty}</p> : null}
          {group.rows.map((row) => (
            <button
              type="button"
              key={row.id}
              className="ab-cal-tl-row"
              data-row={row.id}
              data-dim={rowThere && focus.row !== row.id ? "on" : undefined}
              aria-pressed={tapped.row === row.id}
              aria-label={row.name + ", " + String(row.count) + (row.count === 1 ? " day" : " days")}
              onClick={(event) => tap(row.id, event)}
              onPointerOver={(event) => move(row.id, event)}
            >
              <span className="ab-cal-tl-lab">
                <span className="ab-cal-tl-name">{row.name}</span>
                <span className="ab-cal-tl-code">{row.code}</span>
              </span>
              <span className="ab-cal-tl-cells" aria-hidden="true">
                {row.cells.map((cell) => (
                  <Cell key={cell.day} cell={cell} marked={cell.day === focus.day} />
                ))}
              </span>
              <span className="ab-cal-tl-end" aria-hidden="true">
                {row.count} d
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}
// AB:CALENDAR.TRACKVIEW:END
