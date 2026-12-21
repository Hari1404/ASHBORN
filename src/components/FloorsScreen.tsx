import { useEffect, useRef, useState, type CSSProperties } from "react"
import SplitFlapText from "@/components/SplitFlapText"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import type { FloorLook } from "@/lib/floorsApi"
import type { FloorSetting, StartOn } from "@/lib/floorsRules"
import {
  awayHeading,
  awayRows,
  buildTower,
  checkDraft,
  checkGoodFrom,
  dayLabel,
  draftOf,
  floorNumber,
  goodFromDraftOf,
  goodFromWhenEmpty,
  GOOD_FROM_LABEL,
  GOOD_FROM_LINE,
  GOOD_FROM_NOTE,
  headLine,
  keepAway,
  NO_AWAY,
  rowLabel,
  SETTING_FIELDS,
  SETTING_NOTE,
  shownMinutes,
  skipButton,
  skipLabel,
  skipsLabel,
  skipStatus,
  todayFraction,
  type AwayMemory,
  type AwayRow,
  type DayCell,
  type SettingDraft,
  type SettingKey,
} from "@/lib/floorsView"
import { realPorts, type FloorsPorts } from "@/lib/floorsSync"
import { useFloors } from "@/lib/useFloors"
import "../floors.css"

// AB:FLOORS.SCREEN:START
// The Floors screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Since Packet 13E a floor opens in place:
// the head of every floor is a button; pressing it opens that floor (its Target, Days, the skip dots with the skips left, and its days one by one) under its head and closes the floor that was open,
// pressing it again closes it, and while one is open the other floors squeeze to a shorter head. The car stays in the head of its own floor, so it goes with its floor. Which floor is open is the only
// thing this screen remembers (it is not in the database and is not kept when the screen is left). Since Packet 13F the button SKIP TODAY is under today's score (it gives the one line that says why when it
// is shut, and it is not drawn while a floor waits for Move Up or after the summit), and an opened floor has a settings button: it shows Target, Days and Skips of that floor as numbers to change, and the
// note that a change starts with the next attempt. Which floor is being changed is the second thing this screen remembers (its numbers are kept only while it is open). Since Packet 13G the away sheet
// comes up when a reading closed a miss or two days or more (P3): the dates, one row per judged day with a split-flap HIT, SKIP or MISS, and OK. It is a sheet from the bottom on a phone and a dialog on
// a laptop. Its days are the third thing this screen remembers (until OK; they are not in the database, so a reload before OK loses the sheet). Since Packet 13H a floor that waits for Move Up has the button
// HOLD TO MOVE UP under today's score; since Packet 13H1 the hold is 1.4 s (F6 b) and after it the car rides up one floor, then the number rolls, then the toast comes with a small shake. The ride is the fourth
// thing this screen remembers: it only draws what the database has already stored.
// What a press does is the hook's (skip, setSetting); the rules decide whether a skip is allowed (skipBlocked) and the database guards the numbers.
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

// The three numbers of one floor, as the owner types them (and, under them, the minutes for a GOOD day: its own field with its own save, because it applies to every day of the floor at once and not from the next attempt). The numbers shown are the SETTINGS of the floor (what the next attempt will copy), not the numbers of the attempt that is being climbed (F9).
// The state of the typing is kept here only while the editor is open: it starts again from the saved numbers every time it is opened.
function SettingsEditor({
  floor,
  saved,
  goodFrom,
  nextTarget,
  busy,
  onSave,
  onSaveGoodFrom,
}: {
  floor: number
  saved: FloorSetting
  // the minutes typed for GOOD on this floor, or undefined when none
  goodFrom: number | undefined
  // the target of the next floor's setting, or undefined on the top floor
  nextTarget: number | undefined
  busy: boolean
  onSave: (target: number, days: number, skips: number) => Promise<boolean>
  onSaveGoodFrom: (goodFrom: number | null) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<SettingDraft>(() => draftOf(saved))
  const [goodDraft, setGoodDraft] = useState<string>(() => goodFromDraftOf(goodFrom))
  // what the last save was (until something of it is typed again): the three numbers, or the minutes for GOOD
  const [savedWhat, setSavedWhat] = useState<"numbers" | "good" | null>(null)
  const done = savedWhat === "numbers"
  const goodDone = savedWhat === "good"
  const check = checkDraft(draft, saved)
  const goodCheck = checkGoodFrom(goodDraft, goodFrom)
  const goodId = "ab-floors-set-" + String(floor) + "-good"
  function change(key: SettingKey, text: string): void {
    setDraft((old) => ({ ...old, [key]: text.replace(/[^0-9]/g, "") }))
    setSavedWhat((old) => (old === "numbers" ? null : old))
  }
  function changeGood(text: string): void {
    setGoodDraft(text.replace(/[^0-9]/g, ""))
    setSavedWhat((old) => (old === "good" ? null : old))
  }
  async function save(): Promise<void> {
    if (check.values === null || !check.changed) return
    if (await onSave(check.values.target, check.values.days, check.values.skips)) setSavedWhat("numbers")
    else setSavedWhat((old) => (old === "numbers" ? null : old))
  }
  async function saveGood(): Promise<void> {
    if (goodCheck.bad || !goodCheck.changed) return
    if (await onSaveGoodFrom(goodCheck.value)) setSavedWhat("good")
    else setSavedWhat((old) => (old === "good" ? null : old))
  }
  return (
    <div className="ab-floors-set" id={"ab-floors-set-" + String(floor)} role="group" aria-label={"Settings of floor " + String(floor)}>
      {SETTING_FIELDS.map((field) => {
        const id = "ab-floors-set-" + String(floor) + "-" + field.key
        return (
          <div key={field.key} className="ab-floors-field">
            <label className="ab-floors-flabel" htmlFor={id}>
              {field.label}
            </label>
            <input
              id={id}
              className="ab-floors-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={draft[field.key]}
              aria-invalid={check.bad[field.key] ? true : undefined}
              aria-describedby={id + "-line"}
              onChange={(event) => change(field.key, event.target.value)}
            />
            <small className="ab-floors-fline" id={id + "-line"}>
              {field.line}
            </small>
          </div>
        )
      })}
      <div className="ab-floors-setfoot">
        <p className="ab-floors-note">{SETTING_NOTE}</p>
        <button
          type="button"
          className="ab-floors-save"
          aria-label={"Save settings of floor " + String(floor)}
          data-done={done ? "on" : undefined}
          disabled={busy || check.values === null || !check.changed}
          onClick={() => void save()}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div className="ab-floors-good">
        <div className="ab-floors-field">
          <label className="ab-floors-glabel" htmlFor={goodId}>
            {GOOD_FROM_LABEL}
          </label>
          <input
            id={goodId}
            className="ab-floors-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={String(goodFromWhenEmpty(saved.target, nextTarget))}
            value={goodDraft}
            aria-invalid={goodCheck.bad ? true : undefined}
            aria-describedby={goodId + "-line"}
            onChange={(event) => changeGood(event.target.value)}
          />
          <small className="ab-floors-gline" id={goodId + "-line"}>
            {GOOD_FROM_LINE}
          </small>
        </div>
        <div className="ab-floors-setfoot">
          <p className="ab-floors-gnote">{GOOD_FROM_NOTE}</p>
          <button
            type="button"
            className="ab-floors-gsave"
            aria-label={"Save good day from of floor " + String(floor)}
            data-done={goodDone ? "on" : undefined}
            disabled={busy || goodCheck.bad || !goodCheck.changed}
            onClick={() => void saveGood()}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
      <p className="ab-floors-sr" role="status">
        {done ? "Saved. " + SETTING_NOTE : goodDone ? "Saved. " + GOOD_FROM_NOTE : ""}
      </p>
    </div>
  )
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

// The away sheet is a dialog in the middle only for a fine pointer with room for it (a laptop or a PC). Anything else, and a browser that cannot say, gets the sheet from the bottom.
export const AWAY_DIALOG_QUERY = "(min-width: 640px) and (pointer: fine)"
// Only the first rows flip; the others stand at their word at once, so that a long gap does not run hundreds of boards.
export const AWAY_FLIPPING = 14

// A hit is a board in the colour of its floor (a filled window in the tower); a skip is grey and a miss red on a dark board (DECISIONS_FLOORS.md section 2).
function boardColours(row: AwayRow, looks: FloorLook[]): { tile: string; text: string } {
  if (row.status === "hit") return { tile: looks.find((look) => look.floor === row.floor)?.colour ?? "#989898", text: "#000000" }
  return { tile: "#1a1a1c", text: row.status === "skip" ? "#8a8a8a" : "#ff5a4d" }
}

// Only OK and the Escape key close it: a touch beside it does not, so that it is not lost unread.
function AwaySheet({ open, rows, looks, onOk }: { open: boolean; rows: AwayRow[]; looks: FloorLook[]; onOk: () => void }) {
  const [dialog] = useState(() => window.matchMedia?.(AWAY_DIALOG_QUERY).matches ?? false)
  const ok = useRef<HTMLButtonElement>(null)
  const change = (next: boolean) => {
    if (!next) onOk()
  }
  const body = (
    <>
      <ol className="ab-floors-away-list">
        {rows.map((row, i) => {
          const colours = boardColours(row, looks)
          return (
            <li key={row.date} className="ab-floors-away-row" data-status={row.status}>
              <span className="ab-floors-away-date">{row.label}</span>
              <SplitFlapText
                className="ab-floors-away-word"
                text={row.word}
                padTo={row.word.length}
                loop={false}
                intro={i < AWAY_FLIPPING}
                charset="alpha"
                flipsPerChar={5}
                flipDuration={0.07}
                stagger={0.05}
                fontSize={20}
                gap={3}
                tileRadius={4}
                tileColor={colours.tile}
                textColor={colours.text}
              />
            </li>
          )
        })}
      </ol>
      <button ref={ok} type="button" className="ab-floors-button ab-floors-away-ok" onClick={onOk}>
        OK
      </button>
    </>
  )
  if (dialog) {
    return (
      <Dialog open={open} onOpenChange={change} disablePointerDismissal>
        <DialogContent className="ab-floors-away" showCloseButton={false} initialFocus={ok}>
          <DialogTitle className="ab-floors-away-title">{awayHeading(rows)}</DialogTitle>
          {body}
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Sheet open={open} onOpenChange={change} disablePointerDismissal>
      <SheetContent side="bottom" className="ab-floors-away" showCloseButton={false} initialFocus={ok}>
        <SheetTitle className="ab-floors-away-title">{awayHeading(rows)}</SheetTitle>
        {body}
      </SheetContent>
    </Sheet>
  )
}

// START TODAY or START TOMORROW (Packet 13H2): asked after the hold is complete and before anything is sent. Cancel, Escape and a touch beside it close it and nothing moves.
function StartAsk({ floor, onPick, onCancel }: { floor: number | null; onPick: (startOn: StartOn) => void; onCancel: () => void }) {
  return (
    <Dialog open={floor !== null} onOpenChange={(next) => (next ? undefined : onCancel())}>
      <DialogContent className="ab-floors-ask" showCloseButton={false}>
        <DialogTitle className="ab-floors-ask-title">START FLOOR {floor === null ? "" : floor + 1}</DialogTitle>
        <button type="button" className="ab-floors-button ab-floors-ask-today" onClick={() => onPick("today")}>
          START TODAY
        </button>
        <button type="button" className="ab-floors-button ab-floors-ask-tomorrow" onClick={() => onPick("tomorrow")}>
          START TOMORROW
        </button>
        <button type="button" className="ab-floors-ask-cancel" onClick={onCancel}>
          CANCEL
        </button>
      </DialogContent>
    </Dialog>
  )
}

// HOLD TO MOVE UP (Packets 13H and 13H1). floor: the floor that waits for Move Up, or the floor being left while the car is on its way, else null. A short press does nothing.
export const HOLD_MS = 1400
// After the database has said yes (Packet 13H1): the car rides for RIDE_MS (the same time as in floors.css), then the toast stays. With reduced motion there is no ride.
export const RIDE_MS = 900
export const TOAST_MS = 4500
export const STILL_QUERY = "(prefers-reduced-motion: reduce)"

// sent: waiting for the database. riding: the car is on its way. there: the number rolls, the toast and the shake.
type Ride = { from: number; step: "sent" | "riding" | "there" }

function MoveUp({ floor, colour, busy, moving, onMove }: { floor: number | null; colour: CSSProperties; busy: boolean; moving: boolean; onMove: (from: number) => void }) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const release = () => {
    clearTimeout(timer.current)
    setHolding(false)
  }
  const move = () => {
    release()
    if (floor !== null) onMove(floor)
  }
  const hold = () => {
    // a press that comes while the database is asked, or while the car is on its way, starts nothing
    if (busy || moving) return
    release()
    setHolding(true)
    timer.current = setTimeout(move, HOLD_MS)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  if (floor === null) return null
  return (
    <div className="ab-floors-up" style={{ ...colour, "--ab-floors-hold": String(HOLD_MS) + "ms" } as CSSProperties}>
      <button
        type="button"
        className="ab-floors-upbtn"
        data-holding={holding || moving ? "on" : undefined}
        disabled={busy || moving}
        onPointerDown={(e) => {
          if (e.button === 0) hold()
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return
          e.preventDefault()
          if (!e.repeat) hold()
        }}
        onKeyUp={(e) => {
          e.preventDefault()
          release()
        }}
        // a click with no pointer and no key is a screen reader's press
        onClick={(e) => {
          if (e.detail === 0) move()
        }}
      >
        <span>{moving ? "MOVING UP" : "HOLD TO MOVE UP"}</span>
      </button>
      <p className="ab-floors-upline">CHOOSE WHEN FLOOR {floor + 1} STARTS</p>
    </div>
  )
}

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
  const floors = useFloors(ports)
  const minutes = useLiveScore(ports, floors.state !== null ? floors.today : null)
  const [open, setOpen] = useState<number | null>(null)
  // the floor whose settings are being changed (it is always the open floor, or none)
  const [editing, setEditing] = useState<number | null>(null)
  const [away, setAway] = useState<AwayMemory>(NO_AWAY)
  // React's way to follow a value while drawing: keepAway gives the same object when there is nothing new, so this settles at once
  const kept = keepAway(away, floors.closed, floors.showAway)
  if (kept !== away) setAway(kept)
  const [ride, setRide] = useState<Ride | null>(null)
  // the floor whose popup START TODAY / START TOMORROW is open (Packet 13H2), or null
  const [asking, setAsking] = useState<number | null>(null)
  useEffect(() => {
    if (ride === null || ride.step === "sent") return
    const next: Ride | null = ride.step === "riding" ? { from: ride.from, step: "there" } : null
    const timer = setTimeout(() => setRide(next), ride.step === "riding" ? RIDE_MS : TOAST_MS)
    return () => clearTimeout(timer)
  }, [ride])
  // The choice is made (Packet 13H2). The floor moves only in the database; the ride starts when it has answered "done".
  async function moveUp(from: number, startOn: StartOn): Promise<void> {
    setAsking(null)
    setRide({ from, step: "sent" })
    // the open floor is closed, so that every floor has its full head and the ride is one floor high
    setOpen(null)
    setEditing(null)
    const answer = await floors.moveUp(from, startOn)
    if (answer?.kind !== "done") {
      setRide(null)
      return
    }
    setRide({ from, step: window.matchMedia?.(STILL_QUERY).matches ? "there" : "riding" })
  }

  if (floors.state !== null && floors.today !== null && floors.looks.length > 0) {
    const tower = buildTower(floors.state, floors.looks, floors.today)
    const { head } = tower
    const fraction = todayFraction(minutes, head.target)
    const lost = floors.status === "offline" || floors.status === "problem"
    const skip = skipButton(floors.skipBlocked)
    const settings = floors.state.settings
    const awayDays = awayRows(away.days)
    // while the car is on its way the head of the screen still names the floor that is left
    const moving = ride !== null && ride.step !== "there"
    const arrived = ride?.step === "there" ? ride : null
    const shown = (moving ? tower.rows[ride.from - 1] : undefined) ?? head
    return (
      <main className="ab-floors" data-status={floors.status}>
        <div className="ab-floors-col" data-shake={arrived !== null ? "on" : undefined}>
          <header className="ab-floors-head">
            <p className="ab-floors-bar">
              <span>FLOORS</span>
              <span>{headLine(head)}</span>
            </p>
            <div className="ab-floors-now" style={colourOf(shown.colour)}>
              <div>
                <p className="ab-floors-num">
                  {arrived !== null ? (
                    <span className="ab-floors-roll">
                      <span>
                        <span aria-hidden="true">{floorNumber(arrived.from)}</span>
                        <span>{floorNumber(head.floor)}</span>
                      </span>
                    </span>
                  ) : (
                    floorNumber(shown.floor)
                  )}
                </p>
                <p className="ab-floors-name">{shown.name}</p>
              </div>
              <div className="ab-floors-today">
                <span>TODAY</span>
                <span className="ab-floors-score">
                  {head.startsTomorrow ? (
                    <small>STARTS TOMORROW</small>
                  ) : (
                    <>
                      {minutes === null ? "–" : shownMinutes(minutes)}
                      {head.done ? null : <small> / {head.target}</small>}
                    </>
                  )}
                </span>
                {head.done || head.startsTomorrow ? null : (
                  <span className="ab-floors-meter">
                    <u style={{ transform: "scaleX(" + String(fraction) + ")" }} />
                  </span>
                )}
              </div>
            </div>
            <MoveUp floor={moving ? ride.from : (tower.rows.find((r) => r.waiting)?.floor ?? null)} colour={colourOf(shown.colour)} busy={floors.busy} moving={moving} onMove={(from) => setAsking(from)} />
            <StartAsk floor={asking} onPick={(startOn) => (asking === null ? undefined : void moveUp(asking, startOn))} onCancel={() => setAsking(null)} />
            {skip.show && !moving ? (
              <div className="ab-floors-skip" data-pressed={skip.pressed ? "on" : undefined} style={colourOf(head.colour)}>
                <button
                  type="button"
                  className="ab-floors-skipbtn"
                  aria-label={skipLabel(skip)}
                  aria-describedby={skip.line !== null ? "ab-floors-skipline" : undefined}
                  disabled={!skip.enabled || floors.busy}
                  onClick={() => void floors.skip()}
                >
                  SKIP TODAY
                </button>
                {skip.line !== null ? (
                  <p className="ab-floors-skipline" id="ab-floors-skipline">
                    {skip.line}
                  </p>
                ) : null}
                <p className="ab-floors-sr" role="status">
                  {skipStatus(skip)}
                </p>
              </div>
            ) : null}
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
                    onClick={() => {
                      setOpen(isOpen ? null : row.floor)
                      setEditing(null)
                    }}
                  >
                    <span className="ab-floors-shaft" data-lit={shaftLit}>
                      {row.floor === head.floor ? <span className="ab-floors-car" data-ride={ride?.step === "riding" ? "on" : undefined} /> : null}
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
                        <div className="ab-floors-phead">
                          <p className="ab-floors-pname">{row.name}</p>
                          <button
                            type="button"
                            className="ab-floors-gear"
                            aria-label={"Settings of floor " + String(row.floor)}
                            aria-expanded={editing === row.floor}
                            aria-controls={"ab-floors-set-" + String(row.floor)}
                            onClick={() => setEditing(editing === row.floor ? null : row.floor)}
                          >
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                              <path d="M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              <circle cx="10.5" cy="4.5" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                              <circle cx="5.5" cy="11.5" r="1.7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                            </svg>
                          </button>
                        </div>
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
                        {editing === row.floor ? (
                          <SettingsEditor
                            floor={row.floor}
                            saved={settings.find((s) => s.floor === row.floor) ?? { floor: row.floor, target: row.target, days: row.days, skips: row.skips }}
                            goodFrom={floors.goodFrom[row.floor]}
                            nextTarget={settings.find((s) => s.floor === row.floor + 1)?.target}
                            busy={floors.busy}
                            onSave={(target, days, skips) => floors.setSetting(row.floor, target, days, skips)}
                            onSaveGoodFrom={(minutes) => floors.setGoodFrom(row.floor, minutes)}
                          />
                        ) : null}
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
        {/* The toast floats over the page (it takes no room in it, so nothing jumps when it goes) and stands outside the column that shakes, because a moving parent would carry it along. */}
        <p className="ab-floors-toast" role="status" style={colourOf(head.colour)}>
          {arrived !== null ? "MOVED UP TO FLOOR " + String(arrived.from + 1) : ""}
        </p>
        {awayDays.length > 0 ? <AwaySheet open={away.open} rows={awayDays} looks={floors.looks} onOk={() => setAway((old) => ({ ...old, open: false }))} /> : null}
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
