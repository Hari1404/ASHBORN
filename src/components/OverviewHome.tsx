import { useEffect, useState, type CSSProperties } from "react"
import { cutoffsOfDay, readConditionFloorsWithin } from "@/lib/conditionFloors"
import { LITE_LEVEL } from "@/lib/lite"
import { homeModel, type HomeModel } from "@/lib/overviewHome"
import { HUD_REFRESH_MS } from "@/lib/overviewHud"
import { deviceTimeZone, timerDayScore, timerDaySessions } from "@/lib/timerApi"
import { localDay } from "@/lib/timerMaths"
import "../overview.css"

// AB:OVERVIEW.HOME:START
// The glass panel in the middle of the Overview (CONNECTIONS.md C108). It takes the place of the temporary block (title line, email, note, Sign out button): the name of the screen, the email, Sign out, and what was done today.
// "Today by task": a bar with one pill for each task, as wide as its time, and under it one row for each task with its time and its share. "Sessions today" (laptop only, the css hides it on a phone): one row for each saved session, the latest first. Both come from the sessions of the local day, laid out by overviewHome.ts.
// It asks again every minute, when the page comes back to the front and when the window gets focus (the same readings as the HUD, C60), so a session that has just ended shows up. A failed reading keeps the last good picture; before the first good one it says so. The running session is not saved yet, so it is not here until it ends.
// The tint of the glass is the bright colour of the condition of the day (the palette of the whole day screen, C64), judged by the cut-offs of the floor of today (read next to the day, never held back for longer than CONDITION_WAIT_MS; without a floor the fallback cut-offs judge); it is the colour of Atmosphere until the day is read. A phone (lite level 1 or 2) gets a plain dark box instead of the blur.
type HomeState = { kind: "loading" } | { kind: "error" } | { kind: "ready"; model: HomeModel }

function zoneOrNull(): string | null {
  try {
    return deviceTimeZone()
  } catch {
    return null
  }
}

export default function OverviewHome({ title, email, onSignOut }: { title: string; email: string; onSignOut: () => void }) {
  const [home, setHome] = useState<HomeState>({ kind: "loading" })

  useEffect(() => {
    let alive = true
    let latest = 0
    async function refresh(): Promise<void> {
      const mine = ++latest
      try {
        const zone = zoneOrNull()
        if (zone === null) throw new Error("no time zone")
        const day = localDay(Date.now(), zone)
        const [score, sessions, floors] = await Promise.all([timerDayScore(day), timerDaySessions(day), readConditionFloorsWithin()])
        const model = homeModel({ day, zone, score, sessions, cutoffs: cutoffsOfDay(floors, day) })
        if (alive && mine === latest) setHome({ kind: "ready", model })
      } catch {
        if (alive && mine === latest) setHome((before) => (before.kind === "ready" ? before : { kind: "error" }))
      }
    }
    function onBack(): void {
      if (document.visibilityState === "visible") void refresh()
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), HUD_REFRESH_MS)
    document.addEventListener("visibilitychange", onBack)
    window.addEventListener("focus", onBack)
    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onBack)
      window.removeEventListener("focus", onBack)
    }
  }, [])

  const lite = LITE_LEVEL > 0 ? "on" : undefined
  const model = home.kind === "ready" ? home.model : null
  const tint = model === null ? undefined : ({ "--ab-home-accent": model.accent } as CSSProperties)
  return (
    <section className="ab-home" data-lite={lite} style={tint} aria-label={title}>
      <header className="ab-home-head">
        <div className="ab-home-who">
          <h1 className="ab-home-title">{title}</h1>
          <p className="ab-home-email">{email}</p>
        </div>
        <button className="ab-glass-button ab-home-out" type="button" data-lite={lite} onClick={onSignOut}>
          Sign out
        </button>
      </header>
      <div className="ab-home-body">
        <section className="ab-home-col" aria-label="Today by task">
          <h2 className="ab-home-h">Today by task</h2>
          {home.kind === "loading" ? <p className="ab-home-quiet">{"Reading today\u2026"}</p> : null}
          {home.kind === "error" ? <p className="ab-home-quiet">Could not read today. It tries again in a minute.</p> : null}
          {model !== null && model.tasks.length === 0 ? (
            <>
              <div className="ab-home-bar" data-empty="true" aria-hidden="true">
                <i />
              </div>
              <p className="ab-home-quiet">No task yet today. Each session you end adds its task here.</p>
            </>
          ) : null}
          {model !== null && model.tasks.length > 0 ? (
            <>
              <div className="ab-home-bar" aria-hidden="true">
                {model.tasks.map((task) => (
                  <i key={task.key} style={{ flex: Math.max(task.seconds, 1), "--ab-home-c": task.colour } as CSSProperties} />
                ))}
              </div>
              <ul className="ab-home-list">
                {model.tasks.map((task) => (
                  <li key={task.key} className="ab-home-row">
                    <i className="ab-home-dot" style={{ "--ab-home-c": task.colour } as CSSProperties} aria-hidden="true" />
                    <span className="ab-home-name">{task.label}</span>
                    <span className="ab-home-min">{task.span}</span>
                    <span className="ab-home-share">{task.shareText}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
        <section className="ab-home-col ab-home-sessions" aria-label="Sessions today">
          <h2 className="ab-home-h">Sessions today</h2>
          {home.kind === "loading" ? <p className="ab-home-quiet">{"Reading today\u2026"}</p> : null}
          {model !== null && model.sessions.length === 0 ? <p className="ab-home-quiet">No session yet today.</p> : null}
          {model !== null && model.sessions.length > 0 ? (
            <ul className="ab-home-list ab-home-slist">
              {model.sessions.map((session) => (
                <li key={session.id} className="ab-home-srow">
                  <i className="ab-home-dot" style={{ "--ab-home-c": session.colour } as CSSProperties} aria-hidden="true" />
                  <span className="ab-home-clock">{session.clock}</span>
                  <span className="ab-home-name">{session.name}</span>
                  <span className="ab-home-min">{session.span}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </section>
  )
}
// AB:OVERVIEW.HOME:END
