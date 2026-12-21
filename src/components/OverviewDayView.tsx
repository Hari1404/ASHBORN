import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react"
import { createPortal } from "react-dom"
import LaserFlow from "@/components/LaserFlow"
import { SUBJECT_COLOURS } from "@/data/learn/subjectColours"
import { DAY_LEARN_NEUTRAL, DAY_LEARN_SLIVER_MINUTES } from "@/lib/dayLearn"
import { LITE_LEVEL } from "@/lib/lite"
import { cutoffsOfDay, readConditionFloorsWithin } from "@/lib/conditionFloors"
import { conditionFromMinutes, dayPaletteOf, type OverviewCondition } from "@/lib/overviewCondition"
import { buildDayView, cardNudge, dayLegendFor, dayObservation, DAY_CUT_MIN_PILL_PX, DAY_PILL_MIN_PX, pillName, weekDaysUpTo, type DayLegendItem, type DayView, type WeekDay } from "@/lib/overviewDay"
import { timerDayScore, timerDaySessions } from "@/lib/timerApi"
import "../dayview.css"

// AB:OVERVIEW.DAYVIEW:START
// "The whole day": the full black screen that opens from the glass button of "Today in Pro Timer" (OverviewHud.tsx, CONNECTIONS.md C63). The screen goes black, the Laser Flow beam (library file src/components/LaserFlow.tsx, never edited) falls from the top and lands on the top edge of an empty box (ab-day-landing) that stands where the day starts, and in that light the day appears, laid out as in day-view.html: the weekday, one sentence, the timeline of the sessions (one pill per session, the colour is its quality), the tag bar and the four colours.
// This file is loaded only when the button is used or when the pointer or the focus comes near it (the shader and the font do not weigh on the first picture of the Overview). Everything the screen shows comes from src/lib/overviewDay.ts (the day model, C62); the day and the time zone are given by the button, so the sentence, the pills and the panel of the Overview are of the same day.
// It asks the database for the day score and the sessions of the day when it opens, and again when "Try again" is used.
// THE WEEK (Week view): above the weekday there is a row of the days of this week, Monday to today (weekDaysUpTo of the day model, C62; today is the day the button gave). A tap on a day shows that day's sentence, pills and tag bar. Nothing is built again for it: the beam, the black screen and the sheet stay where they are and the reveal does not play a second time, only the content changes and the colour goes to the colours of that day. Each day has the colours of its own condition (conditionFromMinutes of its credited minutes, by the cut-offs of the floor that day was played on, C64; the floor is read with the day and never holds it back for longer than CONDITION_WAIT_MS); today keeps the condition the button gave, so the screen matches the Overview behind it. While another day is read the day that is shown stays, a little dimmer, until the new one arrives. The database is asked for the chosen day only (the same two readings as for today). A phone (lite level 1) draws the beam at a pixel ratio of 1; at lite level 2 the beam falls once and then stands still (src/lib/lite.ts).
// THE TIME AXIS (Day screen idea 2): the timeline is zoomed to the window of the day by default (from an hour before the first session to an hour after the last one, in whole steps of 3 hours, at least 6 hours, never wider than the full axis; zoomedDayAxis of the day model, C62), because the full axis of 06 to 24 leaves most of the line empty and the pills thin. A small \"Full day\" button under the hour marks (ab-day-full, only for a day where the zoom is shorter than the full axis) switches to the full axis and back; the choice stays when another day is chosen. Both axes are laid out when the day is read, so the switch asks the database for nothing and plays no opening.
// THE NOTE (Day screen idea 3): under the sentence there can be ONE more line, in a smaller and dimmer voice, that says how far the day is from the next level (\"About 70 minutes to Corona.\"; for a day that is over \"About 70 minutes short of Corona.\"). It comes from dayNote of the day model (C62) and never replaces the sentence; it is there only on the levels that have a next one (Rose and Corona) and only while the minutes are short of it. Day screen idea 7 adds three more kinds of line behind the distance, still ONE line at a time: the first of distance, time of day (\"Both started before 06:00.\"), rhythm (\"A 40 min gap between the second and third.\", \"No break longer than 10 minutes.\") and tag mix (\"All of it was Study.\", \"Study 70%, NPTEL 30%.\") that has something to say, in the order DAY_NOTE_ORDER of the day model; the screen gives dayObservation the sessions of the day and the zone of the device, and the note is read once with the day, so the line never changes while the day is shown.
// THE MOTION OF THE DATA (Day screen idea 4): after the light has landed the pills grow out of their left end one after another, the tag bar wipes in from the left and the minutes of the tags count up from 0 (all in dayview.css; the numbers in the text are always the final ones, the counting is drawn over them by the css). When another day of the week is chosen the beam, the sheet and the sentence are NOT played again; only the pills of the new day grow in again, shorter and quicker (the track says data-again), and the tag bar and the minutes stay as they are. With reduced motion, and at lite level 2 (data-lite-level on the screen), nothing moves: the final picture is there at once. A phone (lite level 1) keeps the motion, it is only css.
// THE TIMES OF A PILL (Day screen idea 5): every pill is a button (a tap or the keyboard). It shows one line under the hour marks with the clock times, the tag and the quality of that session (\"04:35 to 04:57 \u00b7 Study \u00b7 solid\", from DayBar.detail of the day model, C62); a tap on the same pill again, or on another day of the week, takes the line away (switching Full day keeps it), a tap on another pill moves it. The line has its own place (it keeps its height), so nothing below it moves. Escape still closes the whole screen.
// THE BREAKS (Day screen idea 6): between two pills there is a thin connector over the line, and above it the length of the break (\"5 min\", \"1 h 20 min\"), from DayView.gaps of the day model (C62). The connectors are drawn before the pills, so a pill covers the ends. The words are shown only where they fit between the two pills (data-fits, worked out with the width of the track); a break too narrow for its words keeps its connector and loses the words. The connectors come in after the pills have grown (a keyframe animation, none with reduced motion and at lite level 2).
// NO WORDS UNDER THE PILLS (7 Dec, the owner): the small words under each pill (like 45 \u00b7 NPTEL) made the line busy, so they are gone, and so is the code that put them in rows and made the track taller. What a pill is shows when the pointer is over it or the keyboard is on it (the card ab-day-tip), and with a tap on a phone (the line under the hour marks, DayBar.detail). DayBar.label of the day model is still built (its tests stay) but the screen does not draw it.
// THE FOUR LOOKS OF 7 Dec (DECISIONS_LEARN.md 19ad, the owner chose all four from ASHBORN_day_creative_preview.html). 1 THE CARD: the hover card has three voices (DayBar.card of the day model: the code and the subject in small caps, the title of the item in italic serif, the details dim, each on its own line); it fades in over 150 ms and, once one card is open, the next one appears at once (data-open and data-warm on the track, set by the pointer handlers of DayBody); it is kept 8 px inside the screen (fitPills sets --ab-day-nx). 2 THE PAUSE MARKS (13 Dec, the owner: \"I was not sitting there the whole time\"; they replace the thin dark cuts, which are no longer drawn): a pause of 2 minutes or more in the middle of a session is a small half black, half white mark under its pill, in the middle of the pause (DayView.pauses of the day model, C62: the same pauses DayBar.cuts holds). It is under the pill and not in it, so it is there on every pill, also a short one, a plain timer pill and a learn pill alike, and it never meets the mark of a learn pill. A pause that runs to the end of the session has no mark: it is still the dim tail of the pill. The Key explains the mark on a day that has one. 3 THE BRACKET: a hairline over the pill with the longest stretch of the sentence, with its number (DayView.longest); it is hidden while a card is open or the keyboard is on a pill. 4 THE KEY: a button next to "Full day" opens one line that says what the notch, the double edge, the open ring, the hollow mark and the blue mean (only on a day that has a learn pill). A SLIVER (a pill whose own width is below its 14 px minimum, so it was hidden by its neighbours at 390 wide) is centred on the middle of its time, lifted above its neighbours and has a thin black edge (data-narrow and --ab-day-shift, set by fitPills).
// While it is open: the page behind it does not scroll and takes no tap or focus (the element root is inert), Escape and the Close button close it, Tab stays inside it, the moving background of the Overview is hidden (so it stops drawing, see dayview.css) and the focus goes back to the button that opened it.
type Props = { day: string; zone: string; condition?: OverviewCondition; onClose: () => void }
// A day that has been read: its text, the condition whose colours it is drawn in, and everything the screen draws for it.
// again is true when the day came after the opening had already played (a day chosen in the week row): its pills then grow in again, shorter.
type Loaded = { day: string; condition: OverviewCondition; views: { zoom: DayView; full: DayView }; note: string | null; again: boolean }

// The beam. beamPosition 0.5 is the middle of the screen. The COLOUR is not here: it is the beam colour of the condition (palette.beam of overviewCondition.ts, so the laser goes with the background of the same condition). The intensity is lower than the library default (1.8): at the default a bright colour burns out to white, at 0.7 it stays its colour with a white hot core. The spread is the library default (1.5): the owner looked at the shorter spread of day-view.html and chose the default. The mouse does not move the light (day-view.html has no such thing). Every other setting stays at the library default.
const BEAM = { beamPosition: 0.5, intensity: 0.7, spread: 1.5, mouseInteraction: false }

// The timing, in milliseconds after the screen opens: the screen fades to black, a moment of pure black, then the beam starts to fall (the library has its own fall of about a second), then the light has landed (the library's beam reaches the line about 0.8 seconds after it starts) and the day comes in (the pieces come one after the other, their delays are in dayview.css). The fade is the same one in and out.
const FADE_MS = 350
const BLACK_MS = 300
const LAND_MS = 1250
const REVEAL_DELAY_MS = 40
// The words of a break between two pills ("5 min") are shown only when they fit between the pills with this much room on each side (Day screen idea 6).
const GAP_LABEL_PAD_PX = 6
// A card stays "open" this long after the pointer has left its pill (DECISIONS_LEARN.md 19ad): the next card then shows at once, and the bracket does not come back between two pills.
const CARD_HOLD_MS = 300

function motionIsReduced(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

// The place of a piece in the order of the coming in (the number --i of dayview.css).
function step(i: number): CSSProperties {
  return { "--i": i } as CSSProperties
}

// The words of the breaks: shown only where they fit between the two pills (data-fits). A track or a word that has no size (a screen that is not laid out) keeps them shown. The pills have no words under them since 7 Dec, so there is nothing else on the track to place.
function fitBreakWords(track: HTMLElement): void {
  const trackWidth = track.getBoundingClientRect().width
  for (const gap of track.querySelectorAll<HTMLElement>(".ab-day-gaplab")) {
    const room = (trackWidth * Number(gap.dataset.width)) / 100
    const width = gap.getBoundingClientRect().width
    gap.dataset.fits = trackWidth === 0 || width === 0 || width + 2 * GAP_LABEL_PAD_PX <= room ? "true" : "false"
  }
}

// The pills measured on the screen (DECISIONS_LEARN.md 19ad; the model cannot know pixels). For every pill: data-narrow is "true" when its own width is below the minimum width of the pill (a sliver: it is centred on its time with --ab-day-shift, lifted above its neighbours and has a black edge), data-cuts is "off" when it is too narrow for the dim tail of its last pause (the cuts are no longer drawn), and its hover card gets --ab-day-nx, the sideways move that keeps the card inside the screen (cardNudge; the card is placed from the layout numbers of the pill and not from a rectangle, because a pill that is still growing in is scaled). A bracket is hidden (data-fits "false") over a pill too narrow for it (its number would be wider than the hairline). The screen draws no "Woke" words today (the wake time is an open item, packets/PACKET_11B_DAY_VIEW.md); if they come, the number of the bracket must be kept clear of them. A track or a card that has no size (a screen that is not laid out) keeps everything as drawn.
function fitPills(track: HTMLElement): void {
  const box = track.getBoundingClientRect()
  const viewport = document.documentElement.clientWidth
  for (const bar of track.querySelectorAll<HTMLElement>(".ab-day-bar")) {
    const percent = Number(bar.dataset.width)
    if (box.width > 0 && Number.isFinite(percent)) {
      const own = (box.width * percent) / 100
      const narrow = own < DAY_PILL_MIN_PX
      bar.dataset.narrow = narrow ? "true" : "false"
      // A sliver is centred on the middle of its time (its minimum width would otherwise push all of the extra width to the right, over the pill after it).
      bar.style.setProperty("--ab-day-shift", narrow ? -(DAY_PILL_MIN_PX - own) / 2 + "px" : "0px")
      bar.dataset.cuts = own >= DAY_CUT_MIN_PILL_PX ? "on" : "off"
    }
    const tip = bar.querySelector<HTMLElement>(".ab-day-tip")
    if (tip === null) continue
    const width = tip.offsetWidth
    const left = box.left + bar.offsetLeft
    const side = bar.dataset.tip
    const edge = side === "start" ? left : side === "end" ? left + bar.offsetWidth - width : left + bar.offsetWidth / 2 - width / 2
    tip.style.setProperty("--ab-day-nx", cardNudge(edge, width, viewport) + "px")
  }
  for (const bracket of track.querySelectorAll<HTMLElement>(".ab-day-bracket")) {
    const fits = box.width === 0 || (box.width * Number(bracket.dataset.width)) / 100 >= DAY_CUT_MIN_PILL_PX
    bracket.dataset.fits = fits ? "true" : "false"
  }
}

// The days of this week for the row. A day text that is not a day gives no row (the reading then gives the error, as before).
function weekOf(day: string): WeekDay[] {
  try {
    return weekDaysUpTo(day)
  } catch {
    return []
  }
}

export default function OverviewDayView({ day, zone, condition = "unknown", onClose }: Props) {
  const [reduce] = useState(motionIsReduced)
  const [on, setOn] = useState(reduce)
  const [beam, setBeam] = useState(reduce)
  const [lit, setLit] = useState(reduce)
  const [shown, setShown] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [selected, setSelected] = useState(day)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // The zoomed axis is the default; true shows the full day (06 to 24). It belongs to the screen, not to a day, so it stays when another day is chosen.
  const [fullDay, setFullDay] = useState(false)
  // The pill whose times are shown under the hour marks (Day screen idea 5), by the id of its session, or none. Choosing another day takes it away (pick); switching the axis keeps it, because the times do not depend on the axis.
  const [openBar, setOpenBar] = useState<string | null>(null)
  // The Key (the words of the marks) is open or closed. Like the axis it belongs to the screen, so it stays when another day is chosen.
  const [keyOpen, setKeyOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const beamRef = useRef<HTMLDivElement>(null)
  const landingRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  // True from the moment the day has come in for the first time (the opening has played). A day that is read after that is drawn with the short growing of its pills only.
  const openedRef = useRef(false)

  // The colours are those of the day that is shown; before any day is shown they are those of the condition the button gave. They stay while the next day is read and change when it arrives.
  const shownCondition = loaded?.condition ?? condition
  const palette = dayPaletteOf(shownCondition)
  const week = weekOf(day)

  const close = useCallback(() => setLeaving(true), [])

  // The way in: the fade, the pure black, the beam, the landing of the light. With reduced motion everything is there from the first picture (the library also shows the beam already landed).
  useEffect(() => {
    if (reduce) return
    const timers = [
      window.setTimeout(() => setOn(true), 20),
      window.setTimeout(() => setBeam(true), BLACK_MS),
      window.setTimeout(() => setLit(true), LAND_MS),
    ]
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [reduce])

  // The way out: the fade, then the button is told to take the screen away.
  useEffect(() => {
    if (!leaving) return
    const id = window.setTimeout(onClose, reduce ? 0 : FADE_MS)
    return () => window.clearTimeout(id)
  }, [leaving, onClose, reduce])

  // The page behind: no scrolling, no taps, no focus, and the focus goes to the Close button and back to where it was. This is a layout effect on purpose: its cleanup runs in the same moment as the removal of the screen, so the page is never left locked behind a screen that is already gone (the cleanup of a normal effect comes later, after the picture, and on a slow machine that is seconds later).
  useLayoutEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = document.body
    const overflow = body.style.overflow
    body.style.overflow = "hidden"
    const app = document.getElementById("root")
    app?.setAttribute("inert", "")
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      body.style.overflow = overflow
      app?.removeAttribute("inert")
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  // The moving background of the Overview is hidden while the screen is open (a hidden box stops its drawing) and comes back at the start of the fade out, so it is there again when the screen is gone.
  useEffect(() => {
    if (leaving) return
    document.documentElement.setAttribute("data-ab-day-open", "")
    return () => document.documentElement.removeAttribute("data-ab-day-open")
  }, [leaving])

  // Escape closes, and Tab goes round inside the screen (there are only buttons in it).
  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== "Tab") return
      const root = rootRef.current
      const buttons = root === null ? [] : [...root.querySelectorAll<HTMLElement>("button:not(:disabled)")]
      if (root === null || buttons.length === 0) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const active = document.activeElement
      const inside = active !== null && root.contains(active)
      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [close])

  // The score and the sessions of the chosen day are read together, so the sentence and the pills are of the same moment. A reading that fails, or a day that cannot be laid out (a time zone the browser does not know), gives the error. A reading that comes after another day was chosen is ignored. Today is drawn in the condition the button gave; any other day in the condition of its own credited minutes.
  useEffect(() => {
    let alive = true
    Promise.all([timerDayScore(selected), timerDaySessions(selected), readConditionFloorsWithin()])
      .then(([score, sessions, floors]) => {
        if (!alive) return
        const cutoffs = cutoffsOfDay(floors, selected)
        const dayCondition = selected === day ? condition : conditionFromMinutes(score.creditedMinutes, cutoffs)
        const base = { day: selected, sessions, score, deviceZone: zone, qualityColors: dayPaletteOf(dayCondition).qualities }
        const views = { zoom: buildDayView({ ...base, axisMode: "zoom" }), full: buildDayView({ ...base, axisMode: "full" }) }
        const note = dayObservation({ condition: dayCondition, creditedMinutes: score.creditedMinutes, isToday: selected === day, sessions, deviceZone: zone, cutoffs })
        setLoaded({ day: selected, condition: dayCondition, views, note, again: openedRef.current })
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [selected, day, zone, attempt, condition])

  function pick(next: string): void {
    if (next === selected) return
    setSelected(next)
    setOpenBar(null)
    setFailed(false)
  }

  function retry(): void {
    setFailed(false)
    setAttempt((n) => n + 1)
  }

  // The day comes in when the light has landed AND the day is read, whichever is later.
  const ready = loaded !== null
  useEffect(() => {
    if (!lit || !ready) return
    const id = window.setTimeout(() => {
      openedRef.current = true
      setShown(true)
    }, reduce ? 0 : REVEAL_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [lit, ready, reduce])

  // Where the browser cannot make a WebGL 2 picture the library draws nothing, and a plain line with a plain beam (dayview.css) takes its place. The library has already asked for the context of its canvas, so asking again gives the same one (or nothing).
  useEffect(() => {
    const box = beamRef.current
    const canvas = box?.querySelector("canvas")
    if (!box || !canvas) return
    box.dataset.gl = canvas.getContext("webgl2") === null ? "no" : "yes"
  }, [beam])

  // The words of the breaks and the pills (cards, cuts, slivers, bracket) are fitted when the day is drawn, when the fonts arrive and when the width of the track changes.
  useLayoutEffect(() => {
    const track = trackRef.current
    if (track === null) return
    const fit = () => {
      fitBreakWords(track)
      fitPills(track)
    }
    fit()
    // The words of the cards change their size when the fonts arrive.
    let alive = true
    void document.fonts?.ready.then(() => {
      if (alive) fit()
    })
    if (typeof ResizeObserver === "undefined")
      return () => {
        alive = false
      }
    const watch = new ResizeObserver(fit)
    watch.observe(track)
    return () => {
      alive = false
      watch.disconnect()
    }
  }, [loaded, failed, fullDay])

  return createPortal(
    <div
      ref={rootRef}
      className="ab-day"
      role="dialog"
      aria-modal="true"
      aria-label="The whole day"
      data-on={on && !leaving ? "true" : "false"}
      data-lit={lit ? "true" : "false"}
      data-condition={shownCondition}
      data-lite-level={LITE_LEVEL}
      style={{ "--ab-day-beam": palette.beam, "--ab-day-accent": palette.accent } as CSSProperties}
    >
      <div ref={beamRef} className="ab-day-beam" aria-hidden="true">
        {beam ? (
          <LaserFlow
            surfaceRef={landingRef}
            beamPosition={BEAM.beamPosition}
            color={palette.beam}
            intensity={BEAM.intensity}
            spread={BEAM.spread}
            mouseInteraction={BEAM.mouseInteraction}
            dpr={LITE_LEVEL > 0 ? 1 : undefined}
            paused={LITE_LEVEL === 2}
          />
        ) : null}
        <div ref={landingRef} className="ab-day-landing" />
        <div className="ab-day-fallback" />
      </div>
      <button ref={closeRef} className="ab-glass-button ab-day-close" type="button" data-lite={LITE_LEVEL > 0 ? "on" : undefined} onClick={close}>
        Close
      </button>
      <div className="ab-day-surface">
        <div className="ab-day-sheet" data-reveal={shown ? "true" : "false"}>
          {week.length > 0 ? (
            <div className="ab-day-week" role="group" aria-label="This week">
              {week.map((item) => (
                <button
                  key={item.day}
                  className="ab-day-chip ab-day-caps"
                  type="button"
                  aria-pressed={item.day === selected}
                  aria-label={item.isToday ? item.name + ", today" : item.name}
                  data-today={item.isToday ? "true" : undefined}
                  onClick={() => pick(item.day)}
                >
                  {item.short}
                </button>
              ))}
            </div>
          ) : null}
          {loaded === null && !failed ? (
            <p className="ab-day-quiet" role="status">
              Reading the day…
            </p>
          ) : null}
          {failed ? (
            <>
              <p className="ab-day-quiet" role="alert">
                Could not read this day.
              </p>
              <button className="ab-glass-button ab-day-retry" type="button" data-lite={LITE_LEVEL > 0 ? "on" : undefined} onClick={retry}>
                Try again
              </button>
            </>
          ) : null}
          {loaded !== null && !failed ? (
            <div className="ab-day-body" data-busy={loaded.day !== selected ? "true" : "false"} aria-busy={loaded.day !== selected}>
              <DayBody
                view={fullDay ? loaded.views.full : loaded.views.zoom}
                note={loaded.note}
                again={loaded.again}
                zoomable={loaded.views.zoom.zoomable}
                fullDay={fullDay}
                onToggleFullDay={() => setFullDay((value) => !value)}
                openBar={openBar}
                onToggleBar={(id) => setOpenBar((current) => (current === id ? null : id))}
                legend={dayLegendFor(palette.qualities)}
                keyOpen={keyOpen}
                onToggleKey={() => setKeyOpen((value) => !value)}
                trackRef={trackRef}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}

// The Key (19ad): one small sample pill (drawn by the same css as a learn pill, so it can never drift from the real ones) and the words for each mark. Colour never carries a meaning alone (19b), so the Key names the marks and the blue.
const KEY_ITEMS: { mark: "item" | "gate" | "source" | null; again: boolean; blend: "own" | "coursera"; colour: string; words: string; pause?: true }[] = [
  { mark: "item", again: false, blend: "own", colour: SUBJECT_COLOURS.python, words: "A notch is an item" },
  { mark: "gate", again: false, blend: "own", colour: SUBJECT_COLOURS.python, words: "A double edge is a gate" },
  { mark: "source", again: false, blend: "own", colour: DAY_LEARN_NEUTRAL, words: "An open ring is a source with no item" },
  { mark: "item", again: true, blend: "own", colour: SUBJECT_COLOURS.python, words: "Hollow is a review or a redo" },
  { mark: null, again: false, blend: "coursera", colour: SUBJECT_COLOURS.python, words: "Blue is Coursera" },
  // The pause mark (13 Dec): drawn by the same css as the mark under a pill. It is in the Key of every day that has one, a day with no learn pill too.
  { mark: null, again: false, blend: "own", colour: DAY_LEARN_NEUTRAL, words: "Half black, half white is a pause", pause: true },
]

type DayBodyProps = {
  view: DayView
  note: string | null
  again: boolean
  zoomable: boolean
  fullDay: boolean
  onToggleFullDay: () => void
  openBar: string | null
  onToggleBar: (id: string) => void
  legend: DayLegendItem[]
  keyOpen: boolean
  onToggleKey: () => void
  trackRef: RefObject<HTMLDivElement | null>
}

function DayBody({ view, note, again, zoomable, fullDay, onToggleFullDay, openBar, onToggleBar, legend, keyOpen, onToggleKey, trackRef }: DayBodyProps) {
  // The tag bar and its figures wait for the pills (dayview.css reads --pills, at most the first few count), so the data comes in as one movement.
  const afterPills = { ...step(3), "--pills": view.bars.length } as CSSProperties
  const opened = view.bars.find((bar) => bar.id === openBar) ?? null
  const hasLearn = view.bars.some((bar) => bar.learn !== null)
  const hasPause = view.pauses.length > 0
  const keyItems = KEY_ITEMS.filter((item) => (item.pause === true ? hasPause : hasLearn))
  // The cards (19ad): while the pointer is over a pill the track has data-open, and it keeps it for CARD_HOLD_MS after the pointer has left, so a move from one pill to the next is one visit. A pill entered while the track is open gets data-warm: its card then shows with no motion at all (and the one before it goes at once). The attributes are set on the element and not in state, so a move of the pointer draws nothing again. A finger is not a pointer that hovers.
  const hold = useRef(0)
  useEffect(() => () => window.clearTimeout(hold.current), [])
  function cardEnter(event: ReactPointerEvent): void {
    const track = trackRef.current
    if (track === null || event.pointerType === "touch") return
    window.clearTimeout(hold.current)
    if (track.hasAttribute("data-open")) track.setAttribute("data-warm", "")
    track.setAttribute("data-open", "")
  }
  function cardLeave(event: ReactPointerEvent): void {
    const track = trackRef.current
    if (track === null || event.pointerType === "touch") return
    window.clearTimeout(hold.current)
    hold.current = window.setTimeout(() => {
      track.removeAttribute("data-open")
      track.removeAttribute("data-warm")
    }, CARD_HOLD_MS)
  }
  return (
    <>
      <h1 className="ab-day-title ab-day-r" style={step(0)}>
        {view.title}
      </h1>
      <p className="ab-day-sentence ab-day-r" style={step(1)}>
        {view.sentence}
      </p>
      {note !== null ? (
        <p className="ab-day-note ab-day-r" style={step(1.5)}>
          {note}
        </p>
      ) : null}
      {view.bars.length > 0 ? (
        <>
          <div ref={trackRef} className="ab-day-track ab-day-r" data-again={again ? "true" : "false"} style={{ ...step(2), "--pills": view.bars.length } as CSSProperties}>
            <div className="ab-day-line" />
            {view.woke !== null ? (
              <>
                <span className="ab-day-caps ab-day-woke" style={{ left: view.woke.leftPercent + "%" }}>
                  {view.woke.label}
                </span>
                <span className="ab-day-dot" style={{ left: view.woke.leftPercent + "%" }} />
              </>
            ) : null}
            {view.gaps.map((gap) => (
              <Fragment key={gap.id}>
                <span className="ab-day-gap" style={{ ...step(gap.afterIndex), left: gap.leftPercent + "%", width: gap.widthPercent + "%" }} aria-hidden="true" />
                <span className="ab-day-caps ab-day-gaplab" data-width={gap.widthPercent} data-fits="true" style={{ ...step(gap.afterIndex), left: gap.centerPercent + "%" }}>
                  {gap.label}
                </span>
              </Fragment>
            ))}
            {view.longest.map((item) => (
              <span key={item.id} className="ab-day-bracket" data-width={item.widthPercent} data-fits="true" style={{ ...step(item.place), left: item.leftPercent + "%", width: item.widthPercent + "%" }} aria-hidden="true">
                <span className="ab-day-bracket-in">
                  <b className="ab-day-caps">{item.minutes}</b>
                </span>
              </span>
            ))}
            {view.pauses.map((mark) => (
              <span key={mark.id} className="ab-day-pause ab-day-pausemark" data-minutes={mark.minutes} style={{ ...step(mark.place), left: mark.leftPercent + "%" }} aria-hidden="true" />
            ))}
            {view.bars.map((bar, i) => {
              const learn = bar.learn
              // A plain timer pill is filled with the quality colour and has no glow (only a learn pill has the soft light of the owner's picture, dayview.css). A learn pill is filled by dayview.css from the two variables: its subject colour and the Coursera share (DECISIONS_LEARN.md 19q, 19ac); the quality colour is then the thin line under it.
              const place = { ...step(i), left: bar.leftPercent + "%", width: bar.widthPercent + "%" }
              const style =
                learn === null
                  ? { ...place, background: bar.color }
                  : ({ ...place, "--ab-day-sub": learn.colour, "--ab-day-co": learn.coursera } as CSSProperties)
              return (
                <button
                  key={bar.id}
                  type="button"
                  className="ab-day-bar"
                  data-quality={bar.quality}
                  data-learn={learn === null ? undefined : learn.blend}
                  data-mark={learn === null ? undefined : learn.mark}
                  data-again={learn !== null && learn.again ? "true" : undefined}
                  data-sliver={learn !== null && bar.minutes < DAY_LEARN_SLIVER_MINUTES ? "true" : undefined}
                  data-tip={bar.centerPercent < 22 ? "start" : bar.centerPercent > 78 ? "end" : "mid"}
                  data-width={bar.widthPercent}
                  aria-pressed={bar.id === opened?.id}
                  aria-label={pillName(bar)}
                  onClick={() => onToggleBar(bar.id)}
                  onPointerEnter={cardEnter}
                  onPointerLeave={cardLeave}
                  style={style}
                >
                  {learn !== null ? <i className="ab-day-fill" aria-hidden="true" /> : null}
                  {learn !== null ? <i className="ab-day-q" style={{ background: bar.color }} aria-hidden="true" /> : null}
                  {bar.tail !== null ? (
                    <i className="ab-day-cuts" aria-hidden="true">
                      <i className="ab-day-tail" style={{ "--ab-day-tail": bar.tail.widthPercent + "%" } as CSSProperties} />
                    </i>
                  ) : null}
                  <span className="ab-day-tip" aria-hidden="true">
                    <span className="ab-day-tip-k">{bar.card.kicker}</span>
                    {bar.card.title !== "" ? <span className="ab-day-tip-t">{bar.card.title}</span> : null}
                    {bar.card.lines.map((line, k) => (
                      <span key={k} className="ab-day-tip-d">
                        {line}
                      </span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="ab-day-ticks ab-day-caps ab-day-r" style={step(2)} aria-hidden="true">
            {view.axis.ticks.map((tick) => (
              <span key={tick.hour} style={{ left: tick.leftPercent + "%" }}>
                {tick.label}
              </span>
            ))}
          </div>
          <p className="ab-day-detail ab-day-caps ab-day-r" style={step(2)} role="status">
            {opened?.detail ?? ""}
          </p>
          {zoomable || keyItems.length > 0 ? (
            <div className="ab-day-axisrow ab-day-r" style={step(2)}>
              {keyItems.length > 0 ? (
                <button className="ab-day-keybtn ab-day-caps" type="button" aria-expanded={keyOpen} aria-controls="ab-day-key" onClick={onToggleKey}>
                  Key
                </button>
              ) : null}
              {zoomable ? (
                <button className="ab-day-full ab-day-caps" type="button" aria-pressed={fullDay} onClick={onToggleFullDay}>
                  Full day
                </button>
              ) : null}
            </div>
          ) : null}
          {keyItems.length > 0 ? (
            <p id="ab-day-key" className="ab-day-key" hidden={!keyOpen}>
              {keyItems.map((item) => (
                <span key={item.words}>
                  {item.pause === true ? (
                    <i className="ab-day-pausemark ab-day-pause-sample" aria-hidden="true" />
                  ) : (
                    <i
                      className="ab-day-sample"
                      data-learn={item.blend}
                      data-mark={item.mark ?? undefined}
                      data-again={item.again ? "true" : undefined}
                      style={{ "--ab-day-sub": item.colour, "--ab-day-co": 0 } as CSSProperties}
                      aria-hidden="true"
                    >
                      <i className="ab-day-fill" />
                    </i>
                  )}
                  {item.words}
                </span>
              ))}
            </p>
          ) : null}
          <div className="ab-day-tags ab-day-r" style={afterPills} aria-hidden="true">
            {view.tagBar.map((part) => (
              <i key={part.label} style={{ flex: Math.max(part.seconds, 1) }} />
            ))}
          </div>
          <div className="ab-day-tl ab-day-caps ab-day-r" style={afterPills}>
            {view.tagBar.map((part) => (
              <span key={part.label} style={{ flex: Math.max(part.seconds, 1) }}>
                {part.label}{" "}
                <b className="ab-day-count" style={{ "--ab-day-n": part.minutes } as CSSProperties}>
                  {part.minutes}
                </b>
              </span>
            ))}
          </div>
          <div className="ab-day-legend ab-day-caps ab-day-r" style={step(4)}>
            {legend.map((item) => (
              <span key={item.quality}>
                <i className="ab-day-swatch" style={{ background: item.color }} />
                {item.label}
              </span>
            ))}
          </div>
        </>
      ) : null}
    </>
  )
}
// AB:OVERVIEW.DAYVIEW:END
