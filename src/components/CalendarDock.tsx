import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react"
import { TRACK_SHOW_WORDS, TRACK_STATUS_WORDS, daysWords, pickedRegions, regionsWithStatus, type TrackAction, type TrackFilters, type TrackRegion, type TrackShow, type TrackStatus } from "@/lib/calendarTrack"
import { daysBetween } from "@/lib/floorsRules"

// AB:CALENDAR.DOCK:START
// The dock of the Track: a pill that floats at the foot of the view (sticky, calendar.css). Closed: Lines or Weeks, and one button that sums up the filters. Open: View, and from there Show (Lines only), Status and Regions. Which view is open lives in CalendarTrack (Escape closes the dock before anything else there); a click outside closes it.
// It is the one thing on the Calendar that moves: the pill grows from the old size to the new one and the new view fades in (the Web Animations API, not css, and not at all when the device asks for less motion).
export type DockMenu = "home" | "show" | "status" | "regions" | null

type Props = {
  filters: TrackFilters
  onFilter: (action: TrackAction) => void
  menu: DockMenu
  onMenu: (menu: DockMenu) => void
  // all the regions of the month, and the first day and the number of days of it (the little timelines)
  regions: readonly TrackRegion[]
  firstDay: string
  dayCount: number
  names: (key: string) => { code: string; name: string }
}

const TITLES: Readonly<Record<Exclude<DockMenu, null>, string>> = { home: "View", show: "Show", status: "Status", regions: "Regions" }
const SHOWS: readonly TrackShow[] = ["all", "regions", "oath", "floors"]
const STATUSES: readonly TrackStatus[] = ["all", "running", "late", "done"]

export default function CalendarDock({ filters, onFilter, menu, onMenu, regions, firstDay, dayCount, names }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // the size before a change of view, and whether the person was in the dock (then the focus stays in it)
  const before = useRef<{ width: number; height: number; focused: boolean } | null>(null)
  const lines = filters.mode === "lines"
  const picked = pickedRegions(regions, filters)
  const listed = regionsWithStatus(regions, filters)
  const regionsWord = picked.length === 0 ? "All " + String(listed.length) : picked.length < 3 ? picked.map((r) => names(r.key).code).join(", ") : String(picked.length) + " picked"

  const open = (next: DockMenu) => {
    const el = ref.current
    before.current = el === null ? null : { width: el.offsetWidth, height: el.offsetHeight, focused: el.contains(document.activeElement) }
    onMenu(next)
  }

  useLayoutEffect(() => {
    const el = ref.current
    const from = before.current
    before.current = null
    if (el === null || from === null) return
    if (from.focused) el.querySelector("button")?.focus()
    if (typeof el.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true) return
    el.animate([{ width: from.width + "px", height: from.height + "px" }, { width: el.offsetWidth + "px", height: el.offsetHeight + "px" }], { duration: 270, easing: "cubic-bezier(.26,1,.5,1)" })
    el.firstElementChild?.animate([{ opacity: 0, transform: "scale(.96)", filter: "blur(2px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 270, easing: "cubic-bezier(.26,.08,.25,1)" })
  }, [menu])

  useEffect(() => {
    if (menu === null) return
    // composedPath is taken when the click happens, so a button that is gone after its own click still counts as inside
    const outside = (event: MouseEvent) => {
      if (ref.current !== null && !event.composedPath().includes(ref.current)) onMenu(null)
    }
    document.addEventListener("click", outside)
    return () => document.removeEventListener("click", outside)
  }, [menu, onMenu])

  const option = (key: string, pressed: boolean, action: TrackAction, children: ReactNode, back: boolean) => (
    <button
      type="button"
      key={key}
      aria-pressed={pressed}
      onClick={() => {
        onFilter(action)
        if (back) open("home")
      }}
    >
      {children}
    </button>
  )
  const row = (to: DockMenu, label: string, value: string) => (
    <button type="button" className="ab-cal-dock-row" onClick={() => open(to)}>
      {label}
      <em>{value} {"\u203a"}</em>
    </button>
  )

  let summary = picked.length > 0 ? regionsWord : lines ? TRACK_SHOW_WORDS[filters.show] : "Filter"
  if (lines && (filters.show === "oath" || filters.show === "floors")) summary = TRACK_SHOW_WORDS[filters.show]
  if (filters.status !== "all") summary += ", " + TRACK_STATUS_WORDS[filters.status].toLowerCase()

  return (
    <div className="ab-cal-dock" ref={ref} role="group" aria-label="Track filters" data-open={menu === null ? undefined : "on"}>
      <div className="ab-cal-dock-in" key={menu ?? "closed"}>
        {menu === null ? (
          <>
            <div className="ab-cal-dock-seg" role="group" aria-label="Drawing">
              {option("weeks", filters.mode === "weeks", { type: "mode", mode: "weeks" }, "Weeks", false)}
              {option("lines", lines, { type: "mode", mode: "lines" }, "Lines", false)}
              {option("stats", filters.mode === "stats", { type: "mode", mode: "stats" }, "Stats", false)}
            </div>
            {filters.mode === "stats" ? null : (
            <button type="button" className="ab-cal-dock-sum" aria-expanded={false} onClick={() => open("home")}>
              {picked.slice(0, 4).map((r) => (
                <i key={r.key} data-tone={r.tone} />
              ))}
              {summary} {"\u2303"}
            </button>
            )}
          </>
        ) : (
          <>
            <div className="ab-cal-dock-hd">
              {menu === "home" ? (
                <span />
              ) : (
                <button type="button" aria-label="Back" onClick={() => open("home")}>
                  {"\u2039"}
                </button>
              )}
              <b>{TITLES[menu]}</b>
              <button type="button" aria-label="Close filters" onClick={() => open(null)}>
                {"\u00d7"}
              </button>
            </div>
            {menu === "home" ? (
              <>
                {lines ? row("show", "Show", TRACK_SHOW_WORDS[filters.show]) : null}
                {row("status", "Status", TRACK_STATUS_WORDS[filters.status])}
                {row("regions", "Regions", regionsWord)}
                {lines ? (
                  <button type="button" className="ab-cal-dock-row" aria-pressed={filters.longest} onClick={() => onFilter({ type: "longest" })}>
                    Longest first
                    <em className="ab-cal-dock-sw" />
                  </button>
                ) : null}
              </>
            ) : null}
            {menu === "show" ? <div className="ab-cal-dock-two">{SHOWS.map((show) => option(show, filters.show === show, { type: "show", show }, TRACK_SHOW_WORDS[show], true))}</div> : null}
            {menu === "status" ? (
              <div className="ab-cal-dock-two">
                {STATUSES.map((status) =>
                  option(
                    status,
                    filters.status === status,
                    { type: "status", status },
                    <>
                      <b data-tone={status}>{regionsWithStatus(regions, filters, status).length}</b>
                      {TRACK_STATUS_WORDS[status]}
                    </>,
                    true,
                  ),
                )}
              </div>
            ) : null}
            {menu === "regions" ? (
              <>
                <div className="ab-cal-dock-grid">
                  {listed.map((r) => {
                    const from = Math.max(0, daysBetween(firstDay, r.from))
                    const to = Math.min(dayCount, daysBetween(firstDay, r.to) + 1)
                    return (
                      <button type="button" key={r.key} data-tone={r.tone} aria-pressed={filters.picked.includes(r.key)} aria-label={names(r.key).name + ", " + daysWords(r.days)} onClick={() => onFilter({ type: "pick", key: r.key })}>
                        <b>{names(r.key).code}</b>
                        <small>{r.days} d</small>
                        <i>
                          <u style={{ left: (from / dayCount) * 100 + "%", width: (Math.max(0, to - from) / dayCount) * 100 + "%" }} />
                        </i>
                      </button>
                    )
                  })}
                </div>
                {listed.length === 0 ? <p className="ab-cal-dock-none">No region to pick this month.</p> : null}
                {picked.length > 0 ? (
                  <button type="button" className="ab-cal-dock-row" onClick={() => onFilter({ type: "unpick" })}>
                    Show all regions
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
// AB:CALENDAR.DOCK:END
