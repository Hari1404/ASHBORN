import { useEffect, useState, type CSSProperties } from "react"
import { buildTower, dayLabel, floorNumber, headLine, rowLabel, shownMinutes, skipsLabel, todayFraction, type DayCell } from "@/lib/floorsView"
import { realPorts, type FloorsPorts } from "@/lib/floorsSync"
import { useFloors } from "@/lib/useFloors"
import "../floors.css"

// AB:FLOORS.SCREEN:START
// The Floors screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Since Packet 13E a floor opens in place:
// the head of every floor is a button; pressing it opens that floor (its Target, Days, the skip dots with the skips left, and its days one by one) under its head and closes the floor that was open,
// pressing it again closes it, and while one is open the other floors squeeze to a shorter head. The car stays in the head of its own floor, so it goes with its floor. Which floor is open is the only
// thing this screen remembers (it is not in the database and is not kept when the screen is left). Still nothing else: no skip, no Move Up, no away sheet (Packets 13F to 13H).
// The state comes from useFloors (the FLOORS.HOOK row of CODE_MAP.md); what is drawn is worked out in src/lib/floorsView.ts (the FLOORS.VIEW row). Nothing here judges a day.
// Floors never starts by itself: the state "not_started" shows the start step, and only its button calls start() (Day 1 is the day it is pressed, floor 1).
// Today's live score is asked of the day score of the Pro Timer (ports.dayScore) when the screen opens, every minute, and when the page comes back to the front. It is display only.
// A reading that fails after the tower was drawn keeps the tower and says so in one line. Without any reading there is the start step, a loading line or a problem line with a button.
// The screen is one centered column, at most 520 px wide, so that a laptop shows the phone look (the real desktop layout is Packet 13J).
// The words are defaults of Packet 13D that the owner may change (DECISIONS_FLOORS.md section 7 has the locked ones: CLEARED). The menu is beside the main element, as for the other screens (CONNECTIONS.md C25).
// See CONNECTIONS.md C106.
export const LIVE_SCORE_MS = 60000

function useLiveScore(ports: FloorsPorts, today: string | null): number | null {
  const [score, setScore] = useState<{ day: string; minutes: number } | null>(null)
  useEffect(() => {
    if (today === null) return
    const day = today
    let alive = true
    let latest = 0
    async function read(): Promise<void> {
      const mine = ++latest
      try {
        const answer = await ports.dayScore(day)
        if (alive && mine === latest) setScore({ day, minutes: answer.creditedMinutes })
      } catch {
        // the last number stays; a lost connection is already said by the tower
      }
    }
    function onBack(): void {
      if (document.visibilityState === "visible") void read()
    }
    void read()
    const timer = window.setInterval(() => void read(), LIVE_SCORE_MS)
    document.addEventListener("visibilitychange", onBack)
    window.addEventListener("focus", onBack)
    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onBack)
      window.removeEventListener("focus", onBack)
    }
  }, [ports, today])
  return score !== null && score.day === today ? score.minutes : null
}

function colourOf(colour: string): CSSProperties {
  return { "--ab-floors-c": colour } as CSSProperties
}

// What a day of an opened floor shows under its number: today's live minutes (a dash while there is no reading), SKIP, the final minutes of a hit, and nothing for a day that has not come.
function dayValue(cell: DayCell, minutes: number | null): string | number | null {
  if (cell.kind === "today") return minutes === null ? "–" : shownMinutes(minutes)
  if (cell.kind === "skip") return "SKIP"
  return cell.minutes
}

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
  const floors = useFloors(ports)
  const minutes = useLiveScore(ports, floors.state !== null ? floors.today : null)
  const [open, setOpen] = useState<number | null>(null)

  if (floors.state !== null && floors.today !== null && floors.looks.length > 0) {
    const tower = buildTower(floors.state, floors.looks, floors.today)
    const { head } = tower
    const fraction = todayFraction(minutes, head.target)
    const lost = floors.status === "offline" || floors.status === "problem"
    return (
      <main className="ab-floors" data-status={floors.status}>
        <div className="ab-floors-col">
          <header className="ab-floors-head">
            <p className="ab-floors-bar">
              <span>FLOORS</span>
              <span>{headLine(head)}</span>
            </p>
            <div className="ab-floors-now" style={colourOf(head.colour)}>
              <div>
                <p className="ab-floors-num">{floorNumber(head.floor)}</p>
                <p className="ab-floors-name">{head.name}</p>
              </div>
              <div className="ab-floors-today">
                <span>TODAY</span>
                <span className="ab-floors-score">
                  {minutes === null ? "–" : shownMinutes(minutes)}
                  {head.done ? null : <small> / {head.target}</small>}
                </span>
                {head.done ? null : (
                  <span className="ab-floors-meter">
                    <u style={{ transform: "scaleX(" + String(fraction) + ")" }} />
                  </span>
                )}
              </div>
            </div>
          </header>
          <ol className="ab-floors-tower" aria-label="The floors" data-open={open !== null ? "on" : undefined}>
            {[...tower.rows].reverse().map((row) => {
              const isOpen = open === row.floor
              const shaftLit = row.floor <= head.floor ? "on" : undefined
              return (
                <li
                  key={row.floor}
                  className="ab-floors-row"
                  data-state={row.state}
                  data-here={row.floor === head.floor ? "on" : undefined}
                  data-open={isOpen ? "on" : undefined}
                  style={colourOf(row.colour)}
                >
                  <button
                    type="button"
                    className="ab-floors-tap"
                    aria-label={rowLabel(row)}
                    aria-expanded={isOpen}
                    aria-controls={"ab-floors-panel-" + String(row.floor)}
                    onClick={() => setOpen(isOpen ? null : row.floor)}
                  >
                    <span className="ab-floors-shaft" data-lit={shaftLit}>
                      {row.floor === head.floor ? <span className="ab-floors-car" /> : null}
                    </span>
                    <span className="ab-floors-no">{floorNumber(row.floor)}</span>
                    <span className="ab-floors-wins" aria-hidden="true">
                      {row.windows.map((kind, i) => (
                        <span
                          key={i}
                          className="ab-floors-win"
                          data-kind={kind}
                          style={kind === "today" ? ({ "--ab-floors-p": fraction } as CSSProperties) : undefined}
                        />
                      ))}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="ab-floors-panel" id={"ab-floors-panel-" + String(row.floor)}>
                      <span className="ab-floors-shaft" data-lit={shaftLit} />
                      <div className="ab-floors-info">
                        <p className="ab-floors-pname">{row.name}</p>
                        <dl className="ab-floors-facts">
                          <div>
                            <dt>Target</dt>
                            <dd>{row.target}</dd>
                          </div>
                          <div>
                            <dt>Days</dt>
                            <dd>{row.days}</dd>
                          </div>
                          <div>
                            <dt>Skips</dt>
                            <dd>
                              <span className="ab-floors-dots" role="img" aria-label={skipsLabel(row)}>
                                {Array.from({ length: row.skips }, (_, i) => (
                                  <span key={i} className="ab-floors-dot" data-on={i < row.skipsLeft ? "on" : undefined} />
                                ))}
                              </span>
                            </dd>
                          </div>
                        </dl>
                        <ol className="ab-floors-days" aria-label={"Days of floor " + String(row.floor)}>
                          {row.cells.map((cell) => (
                            <li key={cell.day} className="ab-floors-day" data-kind={cell.kind} aria-label={dayLabel(cell)}>
                              <b>{cell.day}</b>
                              <small>{dayValue(cell, minutes)}</small>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ol>
          {floors.waitingOn !== null ? <p className="ab-floors-line">A timer from {floors.waitingOn} is still running. That day stays open until it ends.</p> : null}
          {lost ? <p className="ab-floors-line">{floors.status === "offline" ? "No connection. This is the last reading." : "Floors could not be read. This is the last reading."}</p> : null}
        </div>
      </main>
    )
  }

  if (floors.status === "not_started") {
    return (
      <main className="ab-floors" data-status="not_started">
        <div className="ab-floors-start">
          <p className="ab-floors-bar">
            <span>FLOORS</span>
          </p>
          <p className="ab-floors-big">01</p>
          <p className="ab-floors-line">Day 1 is today, on floor 1.</p>
          <button className="ab-floors-button" type="button" disabled={floors.busy} onClick={() => void floors.start()}>
            START FLOORS
          </button>
        </div>
      </main>
    )
  }

  if (floors.status === "loading") {
    return (
      <main className="ab-floors" data-status="loading">
        <div className="ab-floors-start">
          <p className="ab-floors-bar">
            <span>FLOORS</span>
          </p>
          <p className="ab-floors-line">LOADING</p>
        </div>
      </main>
    )
  }

  return (
    <main className="ab-floors" data-status={floors.status}>
      <div className="ab-floors-start">
        <p className="ab-floors-bar">
          <span>FLOORS</span>
        </p>
        <p className="ab-floors-line">{floors.status === "offline" ? "No connection. Floors needs one." : "Floors could not be read."}</p>
        {floors.status === "problem" && floors.problem !== null ? <p className="ab-floors-small">{floors.problem}</p> : null}
        <button className="ab-floors-button" type="button" disabled={floors.busy} onClick={() => void floors.refresh()}>
          TRY AGAIN
        </button>
      </div>
    </main>
  )
}
// AB:FLOORS.SCREEN:END
