import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { CalendarIconPicture } from "@/components/CalendarBadges"
import { WEEKDAY_NAMES, floorOfDay, habitsOfDay, monthWeeks, shortDay, weekSummary, weekSummaryLines, weekdayHeaders, weekdayOf, type CalendarData, type FloorIndex, type YearMonth } from "@/lib/calendarRules"
import { barArea, barHeight, barTail, daysWords, oathSpans, outlinePath, regionColour, rowBars, trackRegionLine, weekdayShort, type TrackRegion } from "@/lib/calendarTrack"
import { daysBetween } from "@/lib/floorsRules"
import { LEARN_INDEX } from "@/lib/learnRules"
import type { OverviewCondition } from "@/lib/overviewCondition"

// AB:CALENDAR.TRACKVIEW:START
// Track, Week bars: on a laptop one row for each week (seven tiles and the summary of the week), on a phone the days of the month in rows of four. A tile has the day number in a ring (how far the study got towards a good day), the floor at the top right and the three habits at its foot (solid good, tinted mediocre, dashed low; a ring on the face is a bath). The regions lie over the tiles as bars in the colour of their subject, each in its own lane (regionLanes), the Oath under them. A bar is round where it starts or ends inside the row and fades out while it is still open. Under the mouse, or tapped, a bar glows, its days get one joined outline in its colour, everything else steps back and a small card says what it is.
type Props = {
  ym: YearMonth
  phone: boolean
  today: string
  data: CalendarData
  floors: FloorIndex
  conditionOf: (day: string) => OverviewCondition | null
  goodFromOf: (day: string) => number
  oathShown: boolean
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
const HABITS = ["sleep", "water", "face"] as const

// one thing that can be drawn as a bar: a region or a run of the Oath
type Item = { id: string; from: string; to: string; code: string; colour: string | null; tone: string; open: boolean; label: (upTo: string, ends: boolean, wide: boolean) => string; aria: string; card: readonly string[] }

// What one tile shows. It depends on the facts of the month only, never on what is tapped or hovered, so it is worked out once for the month and not again for every tap.
type TileModel = {
  condition: OverviewCondition | null
  future: boolean
  done: number
  habits: ReturnType<typeof habitsOfDay>
  floor: ReturnType<typeof floorOfDay>
}

// One day tile. It is redrawn only when its own model, today or its highlight (marked) changes, so a tap or a hover on a bar touches the tiles of that bar and nothing else.
const DayTile = memo(function DayTile({ day, today, model, marked }: { day: string; today: string; model: TileModel; marked: boolean }) {
  const { condition, future, done, habits, floor } = model
  return (
    <span
      className="ab-cal-day"
      role="img"
      aria-label={(WEEKDAY_NAMES[weekdayOf(day)] ?? "") + " " + shortDay(day)}
      data-condition={condition ?? undefined}
      data-future={future ? "on" : undefined}
      data-today={day === today ? "on" : undefined}
      data-in={marked ? "on" : undefined}
    >
      <span className="ab-cal-ring">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" />
          {done > 0 ? <circle cx="18" cy="18" r="15.5" pathLength="100" strokeDasharray={String(done * 100) + " 100"} /> : null}
        </svg>
        <span className="ab-cal-dn">{Number(day.slice(8, 10))}</span>
      </span>
      <span className="ab-cal-wd">{weekdayShort(day)}</span>
      {floor === null || floor.status === "not_judged" ? null : (
        <span className="ab-cal-flame" data-status={floor.status} aria-hidden="true">
          <CalendarIconPicture icon={floor.status === "skip" || floor.status === "miss" ? floor.status : "floor"} />
          <b>{floor.floor}</b>
        </span>
      )}
      {habits === null ? null : (
        <span className="ab-cal-habits" aria-hidden="true">
          {HABITS.map((habit) => (
            <span key={habit} className="ab-cal-habit" data-habit={habit} data-level={habits[habit] ?? "low"} data-bath={habit === "face" && habits.bathed ? "on" : undefined}>
              <CalendarIconPicture icon={habit} />
            </span>
          ))}
        </span>
      )}
    </span>
  )
})

export default function CalendarTrackBars({ ym, phone, today, data, floors, conditionOf, goodFromOf, oathShown, regions, lanes, names, picked, selected, focus, onSelect, onHover }: Props) {
  const [at, setAt] = useState<{ id: string; x: number; y: number } | null>(null)
  // everything from here to the items depends on the month and its facts, not on what is tapped or hovered: it is worked out once and kept (useMemo)
  const weeks = useMemo(() => monthWeeks(ym), [ym])
  const inMonth = useMemo(() => weeks.flat().flatMap((cell) => (cell.inMonth ? [cell.day] : [])), [weeks])
  const rows = useMemo<(string | null)[][]>(
    () =>
      phone
        ? Array.from({ length: Math.ceil(inMonth.length / PHONE_TILES) }, (_, i) => inMonth.slice(i * PHONE_TILES, (i + 1) * PHONE_TILES))
        : weeks.map((week) => week.map((cell) => (cell.inMonth ? cell.day : null))),
    [phone, inMonth, weeks],
  )
  const tiles = useMemo(() => {
    const made = new Map<string, TileModel>()
    for (const day of inMonth) {
      const future = day > today
      const good = goodFromOf(day)
      made.set(day, {
        condition: future ? null : conditionOf(day),
        future,
        done: future || good <= 0 ? 0 : Math.min(1, (data.study.get(day)?.minutes ?? 0) / good),
        habits: habitsOfDay(day, today, data.oath.get(day), data.settings),
        floor: floorOfDay(floors, day, today),
      })
    }
    return made
  }, [inMonth, today, data, floors, conditionOf, goodFromOf])
  const summaries = useMemo(() => (phone ? [] : weeks.map((week) => weekSummaryLines(weekSummary(week.map((cell) => cell.day), data, today)))), [phone, weeks, data, today])

  const regionItems = useMemo<Item[]>(() => regions.map((r) => {
    const words = names(r.key)
    const late = r.tone === "late"
    const how = r.state === "open" ? "Day " + String(r.days) + " \u00b7 running" + (late ? " late" : "") : (r.state === "passed" ? "Passed after " : "Set aside after ") + daysWords(r.days)
    return {
      id: r.key, from: r.from, to: r.to, code: words.code, tone: r.tone, open: r.state === "open",
      // a set-aside region stays grey (calendar.css)
      colour: r.tone === "aside" ? null : regionColour(LEARN_INDEX, r.key),
      // one tile of a phone has no room for "late": the card and the line under the title say it
      label: (upTo, ends, wide) => words.code + " (" + barTail(r.from, upTo, ends ? { state: r.state, days: r.days, late: late && wide } : null) + ")",
      aria: trackRegionLine(r, words.name),
      card: [words.name, "Started " + weekdayShort(r.from) + " " + shortDay(r.from), how],
    }
  }), [regions, names])
  const oathItems = useMemo<Item[]>(() => (oathShown ? oathSpans(data.oathRuns, today) : []).map((s) => {
    const n = daysBetween(s.from, s.to) + 1
    return {
      id: "oath:" + s.from, from: s.from, to: s.to, code: "Oath", tone: "oath", open: !s.broke, colour: null,
      label: (upTo) => "Oath (day " + String(daysBetween(s.from, upTo) + 1) + ")",
      aria: "Oath, started " + shortDay(s.from) + ", " + daysWords(n),
      card: ["Oath", "Started " + weekdayShort(s.from) + " " + shortDay(s.from), s.broke ? "Broken after " + daysWords(n) : "Day " + String(n) + " \u00b7 kept"],
    }
  }), [oathShown, data.oathRuns, today])
  // the bars of each row, their lanes and their height: also only the month, the regions and the width decide them
  const plans = useMemo(
    () =>
      rows.map((cells) => {
        const { rows: laneRows, bars } = rowBars(cells, regions, lanes)
        const spot = (item: Item) => {
          const found = cells.flatMap((day, i) => (day !== null && day >= item.from && day <= item.to ? [i] : []))
          const first = found[0]
          const last = found[found.length - 1]
          return first === undefined || last === undefined ? null : { first, last }
        }
        const drawn = [
          ...bars.map((bar) => ({ item: regionItems.find((item) => item.id === bar.region.key) as Item, line: bar.row, start: bar.start, end: bar.end })),
          ...oathItems.flatMap((item) => {
            const s = spot(item)
            return s === null ? [] : [{ item, line: laneRows + 1, start: s.first + 1, end: s.last + 2 }]
          }),
        ]
        const lines = Math.max(0, ...drawn.map((d) => d.line))
        return { drawn, lines, height: barHeight(lines, phone) }
      }),
    [rows, regions, lanes, regionItems, oathItems, phone],
  )
  const items = [...regionItems, ...oathItems]
  const lit = items.find((item) => item.id === focus)
  const marked: readonly { from: string; to: string }[] = lit !== undefined ? [lit] : picked

  // the days of the lit bar as "column,row"; the outline is measured from the tiles and written straight into the svg
  const cover = lit === undefined ? "" : rows.flatMap((cells, r) => cells.flatMap((day, c) => (day !== null && day >= lit.from && day <= lit.to ? [c + "," + r] : []))).join(" ")
  const hue = lit === undefined ? undefined : (lit.colour ?? (lit.tone === "oath" ? "var(--ab-cal-oath)" : "var(--ab-cal-ink2)"))
  const grid = useRef<HTMLDivElement>(null)
  const blob = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const draw = () => {
      const box = grid.current
      const svg = blob.current
      if (box === null || svg === null || cover === "") return
      const trows = [...box.querySelectorAll<HTMLElement>(":scope > .ab-cal-trow")]
      const tiles = ([...(trows[0]?.children ?? [])] as HTMLElement[]).slice(0, phone ? PHONE_TILES : 7)
      const lines = (starts: number[], sizes: number[]) => [...starts, Infinity].map((start, i) => (i === 0 ? start - 3 : i === starts.length ? (starts[i - 1] ?? 0) + (sizes[i - 1] ?? 0) + 3 : ((starts[i - 1] ?? 0) + (sizes[i - 1] ?? 0) + start) / 2))
      const xs = lines(tiles.map((t) => t.offsetLeft), tiles.map((t) => t.offsetWidth))
      const ys = lines(trows.map((t) => t.offsetTop), trows.map((t) => t.offsetHeight))
      const cells = cover === "" ? [] : cover.split(" ").map((pair) => pair.split(",").map(Number) as [number, number])
      svg.setAttribute("width", String(box.offsetWidth))
      svg.setAttribute("height", String(box.offsetHeight))
      const d = outlinePath(cells, xs, ys, 17)
      for (const path of svg.children) path.setAttribute("d", d)
    }
    draw()
    // The outline keeps its path and colour when nothing is lit, so that it can fade out. The mark is taken off and put back so that the css starts the arrival again for new days (not on a resize).
    const svg = blob.current
    if (svg !== null) {
      svg.removeAttribute("data-on")
      if (cover !== "") {
        if (hue !== undefined) svg.style.setProperty("--ab-cal-hl", hue)
        svg.getBoundingClientRect()
        svg.setAttribute("data-on", "on")
      }
    }
    window.addEventListener("resize", draw)
    return () => window.removeEventListener("resize", draw)
  }, [cover, hue, phone, lanes, data])

  // a short wait before letting go, so that crossing a gap between two parts of a bar does not flash the whole month
  const leaving = useRef(0)
  const enter = (id: string) => {
    window.clearTimeout(leaving.current)
    onHover(id)
  }
  const leave = () => {
    window.clearTimeout(leaving.current)
    leaving.current = window.setTimeout(() => onHover(null), 90)
  }
  useEffect(() => () => window.clearTimeout(leaving.current), [])

  const place = (id: string, el: HTMLElement) => {
    const box = el.closest(".ab-cal-track")?.getBoundingClientRect()
    const bar = el.getBoundingClientRect()
    if (box !== undefined) setAt({ id, x: Math.max(0, Math.min(box.width - 190, bar.left - box.left + bar.width / 2 - 95)), y: bar.bottom - box.top + 8 })
  }

  // the card of the last bar stays in the page after letting go, so that it can fade out
  const told = at === null ? undefined : items.find((item) => item.id === at.id)

  return (
    <div className="ab-cal-month ab-cal-track" data-focus={lit === undefined ? undefined : "on"} onPointerLeave={leave}
      // a tap or click anywhere but on a bar lets go of the chosen one
      onClick={(event) => {
        if (selected !== null && !(event.target as Element).closest(".ab-cal-bar")) onSelect(null)
      }}
    >
      {phone ? null : (
        <div className="ab-cal-hd" aria-hidden="true">
          {weekdayHeaders().map((name) => (
            <span key={name}>{name}</span>
          ))}
          <span>Week</span>
        </div>
      )}
      <div className="ab-cal-trows" ref={grid}>
        <svg className="ab-cal-blob" ref={blob} aria-hidden="true">
          <path />
          <path />
          <path />
        </svg>
        {rows.map((cells, row) => {
          const plan = plans[row]
          if (plan === undefined) return null
          const { drawn, lines, height } = plan
          const summary = summaries[row] ?? null
          return (
            <div className="ab-cal-trow" key={row} style={{ "--ab-cal-area": barArea(lines, height) + "px" } as CSSProperties}>
              {cells.map((day, i) => {
                if (day === null) return <span className="ab-cal-pad" key={"pad" + String(i)} aria-hidden="true" />
                const model = tiles.get(day)
                if (model === undefined) return <span className="ab-cal-pad" key={"pad" + String(i)} aria-hidden="true" />
                return <DayTile key={day} day={day} today={today} model={model} marked={marked.some((r) => day >= r.from && day <= r.to)} />
              })}
              {summary === null ? null : (
                <div className="ab-cal-wsum">
                  <small>Week</small>
                  <b>{summary.title}</b>
                  <span>{summary.days}</span>
                  <span>{summary.time}</span>
                </div>
              )}
              {drawn.length === 0 ? null : (
                <div className="ab-cal-lanes" style={{ gridTemplateRows: "repeat(" + String(lines) + "," + String(height) + "px)" }}>
                  {drawn.map(({ item, line, start, end }) => {
                    const lastDay = cells[end - 2] as string
                    const ends = lastDay === item.to
                    return (
                      <button
                        type="button"
                        key={item.id}
                        className="ab-cal-bar"
                        data-tone={item.tone}
                        data-starts={cells[start - 1] === item.from ? "on" : undefined}
                        data-ends={ends ? "on" : undefined}
                        data-open={ends && item.open ? "on" : undefined}
                        data-lit={lit?.id === item.id ? "on" : undefined}
                        data-dim={lit !== undefined && lit.id !== item.id ? "on" : undefined}
                        aria-pressed={selected === item.id}
                        aria-label={item.aria}
                        style={{ gridColumn: String(start) + " / " + String(end), gridRow: line, height, ...(item.colour === null ? {} : { "--ab-cal-bc": item.colour }) } as CSSProperties}
                        onClick={(event) => {
                          place(item.id, event.currentTarget)
                          onSelect(selected === item.id ? null : item.id)
                        }}
                        onPointerOver={(event) => {
                          if (event.pointerType !== "mouse") return
                          place(item.id, event.currentTarget)
                          enter(item.id)
                        }}
                        onPointerOut={leave}
                      >
                        {item.label(lastDay, ends, !phone || end - start > 1)}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {told === undefined || at === null ? null : (
        <div className="ab-cal-tip" key={told.id} data-on={lit?.id === told.id ? "on" : undefined} aria-hidden="true" style={{ left: at.x, top: at.y }}>
          <b>{told.card[0]}</b>
          <span>{told.card[1]}</span>
          <span>{told.card[2]}</span>
        </div>
      )}
    </div>
  )
}
// AB:CALENDAR.TRACKVIEW:END
