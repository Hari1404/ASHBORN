# PACKET 13H1: THE RIDE AFTER HOLD TO MOVE UP (the hold is 1.4 s; the car rides up one floor, the number rolls, the toast floats and the page shakes a little; and the documents that 13H left out)

Paste this one line into the agent: Execute packets/PACKET_13H1_MOVE_UP_RIDE.md exactly as written. Do not decide anything.

Kind: build. No SQL, no new package, no new file, no change in Supabase. Written by the planner on 2026-12-12. Part 1 is done by the agent (six edited files, a commit). Part 2 is a try-out by the owner.

Start: branch `learn-12B2` at `125f90f` (Packet 13H, HOLD TO MOVE UP), on top of `271a0af` (Packet 13G, the away sheet). The edits below are made on the files exactly as those packets left them.

Already tried by the planner on a fresh clone of learn-12B2 at 125f90f: this packet was applied by a script that reads it the way the agent does (it does every FIND/REPLACE in order and compares the fingerprints of Step 3), and then `node scripts/check-tags.mjs` printed `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1054 anchors, 521 classes, 146 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  97 passed (97)` and `Tests  4147 passed (4147)` (before this packet: 97 files and 4136 tests); `npm run build` passed.

## GOAL
Packet 13H gave the button HOLD TO MOVE UP: when every day of a floor is a hit or a skip, it is under today's score with TODAY IS DAY 1 OF FLOOR N under it, a short press does nothing and a full hold moves you up one floor in the database. Two things in it are not as the owner locked them, and its documents were left out. This packet puts them right and finishes what DECISIONS_FLOORS.md section 6 describes ("HOLD TO MOVE UP, then MOVING UP while the car rides. The number rolls, then a toast and a small shake").
1. **The hold is 1.4 s.** DECISIONS_FLOORS.md F6 (b) says 1.4 s, a code constant that the real-phone test may retune. Packet 13H used 0.9 s: that was the planner's mistake, and it is corrected here (`HOLD_MS = 1400`, and the fill of the button takes the same time).
2. **The ride.** After the hold, the button says MOVING UP while the database is asked. Only when the database has said yes: the floor that was open (if any) closes, the car rides up one floor (0.9 s), the number rolls from the old floor to the new one (0.5 s), and then the toast MOVED UP TO FLOOR N comes at the bottom of the window while the page shakes a little, up and down (0.32 s). The toast goes after 4.5 s. A press that is lost (no connection), or that finds the floor already moved (another device was first), shows no ride and no toast. A press that comes while the database is asked, or while the car rides, starts nothing. With reduced motion there is no ride: the number and the toast come at once. SKIP TODAY is not drawn while the car rides and is back after it.
3. **The documents of 13H and 13H1** (CODE_MAP.md, CONNECTIONS.md C106 with ten anchors more, PROGRESS.md), which 13H did not touch.
Nothing in the rules, the database, the hook or floorsView.ts changes. The ride is the fourth thing the screen remembers (with the open floor, the floor whose numbers are being changed, and the days of the away sheet); it is not in the database and it only draws what the database has already stored.

## RULES FOR THE AGENT (read first)
- Make NO new file. Edit ONLY the three source and test files and the three documents named below. Make no other file (no helper scripts, no notes, no test pages).
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors and do not press anything in the app: that is the owner's, in Part 2. Decide nothing. Copy the texts exactly: do not rewrite, improve or rename anything, and do not "fix" a word or a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit is `125f90f` (Packet 13H); and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because the last step stages by name and never takes them), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet does not touch that file, never stages it and never reverts it). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. That includes ` M` on any file other than `DECISIONS_DAY_SCORE.md`. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 4.) If it prints anything: STOP and report the raw output.

## STEP 1: Edit the two source files and the test file
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT src/components/FloorsScreen.tsx 1
FIND:
BEGIN TEXT
// a laptop. Its days are the third thing this screen remembers (until OK; they are not in the database, so a reload before OK loses the sheet). Still nothing else: no Move Up (Packet 13H).
END TEXT
REPLACE WITH:
BEGIN TEXT
// a laptop. Its days are the third thing this screen remembers (until OK; they are not in the database, so a reload before OK loses the sheet). Since Packet 13H a floor that waits for Move Up has the button
// HOLD TO MOVE UP under today's score; since Packet 13H1 the hold is 1.4 s (F6 b) and after it the car rides up one floor, then the number rolls, then the toast comes with a small shake. The ride is the fourth
// thing this screen remembers: it only draws what the database has already stored.
END TEXT

### EDIT src/components/FloorsScreen.tsx 2
FIND:
BEGIN TEXT
// HOLD TO MOVE UP (Packet 13H). floor: the floor that waits for Move Up, else null. A short press does nothing.
const HOLD_MS = 900
END TEXT
REPLACE WITH:
BEGIN TEXT
// HOLD TO MOVE UP (Packets 13H and 13H1). floor: the floor that waits for Move Up, or the floor being left while the car is on its way, else null. A short press does nothing.
export const HOLD_MS = 1400
// After the database has said yes (Packet 13H1): the car rides for RIDE_MS (the same time as in floors.css), then the toast stays. With reduced motion there is no ride.
export const RIDE_MS = 900
export const TOAST_MS = 4500
export const STILL_QUERY = "(prefers-reduced-motion: reduce)"
END TEXT

### EDIT src/components/FloorsScreen.tsx 3
FIND:
BEGIN TEXT
function MoveUp({ floor, colour, busy, onMove }: { floor: number | null; colour: CSSProperties; busy: boolean; onMove: (from: number) => Promise<{ kind: string } | null> }) {
END TEXT
REPLACE WITH:
BEGIN TEXT
// sent: waiting for the database. riding: the car is on its way. there: the number rolls, the toast and the shake.
type Ride = { from: number; step: "sent" | "riding" | "there" }

function MoveUp({ floor, colour, busy, moving, onMove }: { floor: number | null; colour: CSSProperties; busy: boolean; moving: boolean; onMove: (from: number) => void }) {
END TEXT

### EDIT src/components/FloorsScreen.tsx 4
FIND:
BEGIN TEXT
  const [moving, setMoving] = useState(false)
  const [moved, setMoved] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
END TEXT
REPLACE WITH:
BEGIN TEXT
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
END TEXT

### EDIT src/components/FloorsScreen.tsx 5
FIND:
BEGIN TEXT
  const move = async () => {
END TEXT
REPLACE WITH:
BEGIN TEXT
  const move = () => {
END TEXT

### EDIT src/components/FloorsScreen.tsx 6
FIND:
BEGIN TEXT
    if (floor === null) return
    setMoving(true)
    const answer = await onMove(floor)
    setMoving(false)
    if (answer?.kind === "done") setMoved(floor + 1)
END TEXT
REPLACE WITH:
BEGIN TEXT
    if (floor !== null) onMove(floor)
END TEXT

### EDIT src/components/FloorsScreen.tsx 7
FIND:
BEGIN TEXT
  const hold = () => {
END TEXT
REPLACE WITH:
BEGIN TEXT
  const hold = () => {
    // a press that comes while the database is asked, or while the car is on its way, starts nothing
    if (busy || moving) return
END TEXT

### EDIT src/components/FloorsScreen.tsx 8
FIND:
BEGIN TEXT
    timer.current = setTimeout(() => void move(), HOLD_MS)
END TEXT
REPLACE WITH:
BEGIN TEXT
    timer.current = setTimeout(move, HOLD_MS)
END TEXT

### EDIT src/components/FloorsScreen.tsx 9
FIND:
BEGIN TEXT
  useEffect(() => {
    if (moved === null) return
    const gone = setTimeout(() => setMoved(null), 4000)
    return () => clearTimeout(gone)
  }, [moved])
END TEXT
REPLACE WITH:
BEGIN TEXT
  if (floor === null) return null
END TEXT

### EDIT src/components/FloorsScreen.tsx 10
FIND:
BEGIN TEXT
    <>
      {floor !== null ? (
        <div className="ab-floors-up" style={colour}>
          <button
            type="button"
            className="ab-floors-upbtn"
            data-holding={holding ? "on" : undefined}
            disabled={busy}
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
              if (e.detail === 0) void move()
            }}
          >
            <span>{moving ? "MOVING UP" : "HOLD TO MOVE UP"}</span>
          </button>
          <p className="ab-floors-upline">TODAY IS DAY 1 OF FLOOR {floor + 1}</p>
        </div>
      ) : null}
      <p className="ab-floors-toast" role="status">
        {moved !== null ? "MOVED UP TO FLOOR " + String(moved) : ""}
      </p>
    </>
END TEXT
REPLACE WITH:
BEGIN TEXT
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
      <p className="ab-floors-upline">TODAY IS DAY 1 OF FLOOR {floor + 1}</p>
    </div>
END TEXT

### EDIT src/components/FloorsScreen.tsx 11
FIND:
BEGIN TEXT
  if (kept !== away) setAway(kept)
END TEXT
REPLACE WITH:
BEGIN TEXT
  if (kept !== away) setAway(kept)
  const [ride, setRide] = useState<Ride | null>(null)
  useEffect(() => {
    if (ride === null || ride.step === "sent") return
    const next: Ride | null = ride.step === "riding" ? { from: ride.from, step: "there" } : null
    const timer = setTimeout(() => setRide(next), ride.step === "riding" ? RIDE_MS : TOAST_MS)
    return () => clearTimeout(timer)
  }, [ride])
  // The hold is complete. The floor moves only in the database; the ride starts when it has answered "done".
  async function moveUp(from: number): Promise<void> {
    setRide({ from, step: "sent" })
    // the open floor is closed, so that every floor has its full head and the ride is one floor high
    setOpen(null)
    setEditing(null)
    const answer = await floors.moveUp(from)
    if (answer?.kind !== "done") {
      setRide(null)
      return
    }
    setRide({ from, step: window.matchMedia?.(STILL_QUERY).matches ? "there" : "riding" })
  }
END TEXT

### EDIT src/components/FloorsScreen.tsx 12
FIND:
BEGIN TEXT
    const awayDays = awayRows(away.days)
END TEXT
REPLACE WITH:
BEGIN TEXT
    const awayDays = awayRows(away.days)
    // while the car is on its way the head of the screen still names the floor that is left
    const moving = ride !== null && ride.step !== "there"
    const arrived = ride?.step === "there" ? ride : null
    const shown = (moving ? tower.rows[ride.from - 1] : undefined) ?? head
END TEXT

### EDIT src/components/FloorsScreen.tsx 13
FIND:
BEGIN TEXT
        <div className="ab-floors-col">
END TEXT
REPLACE WITH:
BEGIN TEXT
        <div className="ab-floors-col" data-shake={arrived !== null ? "on" : undefined}>
END TEXT

### EDIT src/components/FloorsScreen.tsx 14
FIND:
BEGIN TEXT
            <div className="ab-floors-now" style={colourOf(head.colour)}>
END TEXT
REPLACE WITH:
BEGIN TEXT
            <div className="ab-floors-now" style={colourOf(shown.colour)}>
END TEXT

### EDIT src/components/FloorsScreen.tsx 15
FIND:
BEGIN TEXT
                <p className="ab-floors-num">{floorNumber(head.floor)}</p>
                <p className="ab-floors-name">{head.name}</p>
END TEXT
REPLACE WITH:
BEGIN TEXT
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
END TEXT

### EDIT src/components/FloorsScreen.tsx 16
FIND:
BEGIN TEXT
            <MoveUp floor={tower.rows.find((r) => r.waiting)?.floor ?? null} colour={colourOf(head.colour)} busy={floors.busy} onMove={floors.moveUp} />
            {skip.show ? (
END TEXT
REPLACE WITH:
BEGIN TEXT
            <MoveUp floor={moving ? ride.from : (tower.rows.find((r) => r.waiting)?.floor ?? null)} colour={colourOf(shown.colour)} busy={floors.busy} moving={moving} onMove={(from) => void moveUp(from)} />
            {skip.show && !moving ? (
END TEXT

### EDIT src/components/FloorsScreen.tsx 17
FIND:
BEGIN TEXT
                      {row.floor === head.floor ? <span className="ab-floors-car" /> : null}
END TEXT
REPLACE WITH:
BEGIN TEXT
                      {row.floor === head.floor ? <span className="ab-floors-car" data-ride={ride?.step === "riding" ? "on" : undefined} /> : null}
END TEXT

### EDIT src/components/FloorsScreen.tsx 18
FIND:
BEGIN TEXT
        {awayDays.length > 0 ? <AwaySheet open={away.open} rows={awayDays} looks={floors.looks} onOk={() => setAway((old) => ({ ...old, open: false }))} /> : null}
END TEXT
REPLACE WITH:
BEGIN TEXT
        {/* The toast floats over the page (it takes no room in it, so nothing jumps when it goes) and stands outside the column that shakes, because a moving parent would carry it along. */}
        <p className="ab-floors-toast" role="status" style={colourOf(head.colour)}>
          {arrived !== null ? "MOVED UP TO FLOOR " + String(arrived.from + 1) : ""}
        </p>
        {awayDays.length > 0 ? <AwaySheet open={away.open} rows={awayDays} looks={floors.looks} onOk={() => setAway((old) => ({ ...old, open: false }))} /> : null}
END TEXT

### EDIT src/floors.css 1
FIND:
BEGIN TEXT
   States are data attributes, not classes. Nothing moves up yet (Packets 13H to 13J). Since Packet 13E the head of a floor is a button and a floor opens in place under it: the open floor is
END TEXT
REPLACE WITH:
BEGIN TEXT
   States are data attributes, not classes. Since Packet 13E the head of a floor is a button and a floor opens in place under it: the open floor is
END TEXT

### EDIT src/floors.css 2
FIND:
BEGIN TEXT
   Since Packet 13G: the away sheet (.ab-floors-away). It is drawn at the end of the page, outside .ab-floors, so it has its own values of the variables it uses. Its boards flip once. */
END TEXT
REPLACE WITH:
BEGIN TEXT
   Since Packet 13H: HOLD TO MOVE UP, and since Packet 13H1 what follows it (data-ride on the car, .ab-floors-roll, the toast, data-shake on the column), once each, on transform and opacity.
   Since Packet 13G: the away sheet (.ab-floors-away). It is drawn at the end of the page, outside .ab-floors, so it has its own values of the variables it uses. Its boards flip once. */
END TEXT

### EDIT src/floors.css 3
FIND:
BEGIN TEXT
  --ab-floors-p: 0;
END TEXT
REPLACE WITH:
BEGIN TEXT
  --ab-floors-p: 0;
  --ab-floors-hold: 1400ms;
END TEXT

### EDIT src/floors.css 4
FIND:
BEGIN TEXT
  transition: transform 0.9s linear;
END TEXT
REPLACE WITH:
BEGIN TEXT
  transition: transform var(--ab-floors-hold) linear;
END TEXT

### EDIT src/floors.css 5
FIND:
BEGIN TEXT
.ab-floors-upline,
.ab-floors-toast {
END TEXT
REPLACE WITH:
BEGIN TEXT
.ab-floors-upline {
END TEXT

### EDIT src/floors.css 6
FIND:
BEGIN TEXT
.ab-floors-toast:empty {
END TEXT
REPLACE WITH:
BEGIN TEXT
/* The toast floats at the bottom of the window and takes no room in the page. Empty, it has no size and nothing is seen; the element stays, so that a screen reader hears the words when they come. */
.ab-floors-toast {
  position: fixed;
  left: 50%;
  bottom: calc(28px + env(safe-area-inset-bottom, 0px));
  z-index: 5;
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100vw - 32px);
END TEXT

### EDIT src/floors.css 7
FIND:
BEGIN TEXT
  margin: 0;
}
END TEXT
REPLACE WITH:
BEGIN TEXT
  margin: 0;
  transform: translateX(-50%);
  text-align: center;
  font-size: 12px;
  letter-spacing: 0.14em;
  color: #f2f2f2;
  pointer-events: none;
}

/* After the hold (Packet 13H1): the car rides up one floor, then the number rolls, then the toast comes with a small shake. */

/* 65 px is one floor: a head of 64 px and its line. No floor is open while the car rides. 900 ms is RIDE_MS in FloorsScreen.tsx. */
.ab-floors-car[data-ride="on"] {
  z-index: 1;
  animation: ab-floors-ride 900ms cubic-bezier(0.65, 0, 0.35, 1) both;
}

@keyframes ab-floors-ride {
  from {
    transform: translateY(65px);
  }
}

/* The old number over the new one in a window one number high. It is cut above and below only, so that the wide digits keep their sides. */
.ab-floors-roll {
  display: block;
  height: 52px;
  clip-path: inset(0 -16px);
}

.ab-floors-roll > span {
  display: flex;
  flex-direction: column;
  transform: translateY(-52px);
  animation: ab-floors-roll 500ms var(--ab-floors-ease) both;
}

@keyframes ab-floors-roll {
  from {
    transform: translateY(0);
  }
}

/* 500 ms: the toast and the shake come when the number has rolled. */
.ab-floors-toast:not(:empty) {
  padding: 14px 20px;
  border: 1px solid var(--ab-floors-c);
  border-radius: 12px;
  background: #0a0a0a;
  box-shadow: 0 0 18px color-mix(in srgb, var(--ab-floors-c) 35%, transparent);
  animation: ab-floors-toast 200ms ease 500ms both;
}

@keyframes ab-floors-toast {
  from {
    opacity: 0;
  }
}

.ab-floors-col[data-shake="on"] {
  animation: ab-floors-shake 320ms ease-out 500ms;
}

/* Up and down, as a lift settles: a sideways shake would widen the page on a phone. */
@keyframes ab-floors-shake {
  20% {
    transform: translateY(4px);
  }
  45% {
    transform: translateY(-3px);
  }
  70% {
    transform: translateY(2px);
  }
}
END TEXT

### EDIT src/floors.css 8
FIND:
BEGIN TEXT
  .ab-floors-panel {
END TEXT
REPLACE WITH:
BEGIN TEXT
  .ab-floors-panel,
  .ab-floors-car[data-ride="on"],
  .ab-floors-roll > span,
  .ab-floors-toast:not(:empty),
  .ab-floors-col[data-shake="on"] {
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 1
FIND:
BEGIN TEXT
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 2
FIND:
BEGIN TEXT
import FloorsScreen, { AWAY_DIALOG_QUERY, AWAY_FLIPPING, LIVE_SCORE_MS } from "./FloorsScreen"
END TEXT
REPLACE WITH:
BEGIN TEXT
import FloorsScreen, { AWAY_DIALOG_QUERY, AWAY_FLIPPING, HOLD_MS, LIVE_SCORE_MS, RIDE_MS, STILL_QUERY, TOAST_MS } from "./FloorsScreen"
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 3
FIND:
BEGIN TEXT
  // Packet 13H
  async function hold(ms: number): Promise<void> {
END TEXT
REPLACE WITH:
BEGIN TEXT
  // Packets 13H and 13H1: HOLD TO MOVE UP, and the ride that follows it
  async function waiting(): Promise<Element> {
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 4
FIND:
BEGIN TEXT
    const button = document.querySelector(".ab-floors-upbtn")!
END TEXT
REPLACE WITH:
BEGIN TEXT
    return document.querySelector(".ab-floors-upbtn")!
  }

  async function down(button: Element, ms: number): Promise<void> {
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 5
FIND:
BEGIN TEXT
      button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(1000)
    })
END TEXT
REPLACE WITH:
BEGIN TEXT
    })
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 6
FIND:
BEGIN TEXT
  it("does not move up on a short press", async () => {
END TEXT
REPLACE WITH:
BEGIN TEXT
  async function up(button: Element, ms = 0): Promise<void> {
    await act(async () => {
      button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(ms)
    })
  }

  async function floorOfDatabase(): Promise<number> {
    const loaded = await ports.load()
    return loaded?.state.attempts[loaded.state.attempts.length - 1]?.floor ?? 0
  }

  const carRows = () => all('[data-here="on"] .ab-floors-car[data-ride="on"]')

  it("does not move up on a short press", async () => {
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 7
FIND:
BEGIN TEXT
    await hold(500)
END TEXT
REPLACE WITH:
BEGIN TEXT
    const button = await waiting()
    await down(button, 500)
    await up(button, 3000)
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 8
FIND:
BEGIN TEXT
    expect(text(".ab-floors-upline")).toBe("TODAY IS DAY 1 OF FLOOR 2")
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(text(".ab-floors-upline")).toBe("TODAY IS DAY 1 OF FLOOR 2")
    expect(text(".ab-floors-toast")).toBe("")
    expect(await floorOfDatabase()).toBe(1)
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 9
FIND:
BEGIN TEXT
  it("moves up after a full hold and says so", async () => {
    await hold(1000)
END TEXT
REPLACE WITH:
BEGIN TEXT
  it("does not move up when the hold is let go a moment before " + String(HOLD_MS) + " ms", async () => {
    const button = await waiting()
    await down(button, HOLD_MS - 1)
    await up(button, 5000)
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(await floorOfDatabase()).toBe(1)
  })

  it("moves up once, after a full hold, and only in the database when it has said yes", async () => {
    const button = await waiting()
    const applies = w.db.applies
    await down(button, HOLD_MS)
    await settle(0)
    expect(w.db.applies).toBe(applies + 1)
    expect(await floorOfDatabase()).toBe(2)
    await up(button, 10000)
    expect(w.db.applies).toBe(applies + 1)
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 10
FIND:
BEGIN TEXT
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
END TEXT
REPLACE WITH:
BEGIN TEXT
  })

  it("rides: the button says MOVING UP, the head still names the floor that is left, and the car rides on the new floor", async () => {
    const button = await waiting()
    await down(button, HOLD_MS)
    await settle(0)
    expect(text(".ab-floors-upbtn")).toBe("MOVING UP")
    expect(container?.querySelector<HTMLButtonElement>(".ab-floors-upbtn")?.disabled).toBe(true)
    expect(text(".ab-floors-num")).toBe("01")
    expect(text(".ab-floors-name")).toBe("First step")
    expect(carRows()).toHaveLength(1)
    expect(carRows()[0]?.closest(".ab-floors-row")?.querySelector(".ab-floors-no")?.textContent).toBe("02")
    expect(text(".ab-floors-toast")).toBe("")
    expect(all(".ab-floors-skipbtn")).toHaveLength(0)
    await settle(RIDE_MS - 1)
    expect(text(".ab-floors-upbtn")).toBe("MOVING UP")
    expect(text(".ab-floors-toast")).toBe("")
  })

  it("then the number rolls from the old floor to the new one, the toast comes and the column shakes; the toast goes after " + String(TOAST_MS) + " ms", async () => {
    const button = await waiting()
    await down(button, HOLD_MS)
    await settle(RIDE_MS)
    expect(all(".ab-floors-upbtn")).toHaveLength(0)
    expect(carRows()).toHaveLength(0)
    const rolled = Array.from(container?.querySelectorAll(".ab-floors-roll > span > span") ?? [])
    expect(rolled.map((e) => e.textContent)).toEqual(["01", "02"])
    expect(rolled[0]?.getAttribute("aria-hidden")).toBe("true")
    expect(text(".ab-floors-name")).toBe("Finding rhythm")
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 11
FIND:
BEGIN TEXT
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
    expect(container?.querySelector(".ab-floors-toast")?.getAttribute("role")).toBe("status")
    expect(container?.querySelector(".ab-floors-col")?.getAttribute("data-shake")).toBe("on")
    expect(skipButtonOrNull()).not.toBeNull()
    await settle(TOAST_MS)
    expect(text(".ab-floors-toast")).toBe("")
    expect(container?.querySelector(".ab-floors-col")?.getAttribute("data-shake")).toBeNull()
    expect(all(".ab-floors-roll")).toHaveLength(0)
    expect(text(".ab-floors-num")).toBe("02")
  })

  function skipButtonOrNull(): HTMLButtonElement | null {
    return container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn") ?? null
  }

  it("with reduced motion there is no ride: the number, the toast and the new floor come at once", async () => {
    window.matchMedia = ((query: string) => ({ matches: query === STILL_QUERY, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    try {
      const button = await waiting()
      await down(button, HOLD_MS)
      await settle(0)
      expect(all(".ab-floors-upbtn")).toHaveLength(0)
      expect(carRows()).toHaveLength(0)
      expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
      expect(text(".ab-floors-name")).toBe("Finding rhythm")
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia
    }
  })

  it("closes an open floor when it moves up, so that every head has its full height", async () => {
    const button = await waiting()
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('[data-here="on"] .ab-floors-tap')?.click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(all(".ab-floors-panel")).toHaveLength(1)
    await down(button, HOLD_MS)
    await settle(0)
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
  })

  it("keeps the button and shows no ride and no toast when the press is lost; the hold works again when the connection is back", async () => {
    const button = await waiting()
    w.down = new FloorsError("NO_CONNECTION")
    await down(button, HOLD_MS)
    await settle(0)
    await up(button)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(text(".ab-floors-upbtn")).toBe("HOLD TO MOVE UP")
    expect(carRows()).toHaveLength(0)
    expect(text(".ab-floors-toast")).toBe("")
    w.down = null
    expect(await floorOfDatabase()).toBe(1)
    const again = document.querySelector(".ab-floors-upbtn")!
    await down(again, HOLD_MS)
    await settle(RIDE_MS)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
    expect(await floorOfDatabase()).toBe(2)
  })

  it("does nothing, and keeps the ride, when the floor was moved up from another device first", async () => {
    const button = await waiting()
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await down(button, HOLD_MS)
    await settle(RIDE_MS * 2)
    expect(text(".ab-floors-toast")).toBe("")
    expect(carRows()).toHaveLength(0)
    expect(await floorOfDatabase()).toBe(2)
  })

  it("starts nothing when it is pressed again while the car is on its way (its hold would have ended the toast early)", async () => {
    const button = await waiting()
    await down(button, HOLD_MS)
    await settle(0)
    const applies = w.db.applies
    await down(button, 0)
    await settle(RIDE_MS + HOLD_MS)
    expect(w.db.applies).toBe(applies)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
  })

  it("moves up with the keyboard: Enter held for the full time, and a short Space press does nothing", async () => {
    const button = await waiting()
    // the browser must not turn a Space or Enter press into a click of its own: both ends of the press are taken over
    const space = [new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }), new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true })]
    await act(async () => {
      button.dispatchEvent(space[0] as KeyboardEvent)
      await vi.advanceTimersByTimeAsync(300)
      button.dispatchEvent(space[1] as KeyboardEvent)
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(space.map((e) => e.defaultPrevented)).toEqual([true, true])
    expect(all(".ab-floors-upbtn")).toHaveLength(1)
    expect(await floorOfDatabase()).toBe(1)
    await act(async () => {
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))
      await vi.advanceTimersByTimeAsync(1000)
      // the repeats that a held key sends do not start the hold again
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true }))
      await vi.advanceTimersByTimeAsync(HOLD_MS - 1000)
    })
    await settle(0)
    expect(await floorOfDatabase()).toBe(2)
  })

  it("moves up at once for a screen reader's press (a click with no pointer and no key)", async () => {
    const button = await waiting()
    await act(async () => {
      ;(button as HTMLButtonElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(await floorOfDatabase()).toBe(2)
    await settle(RIDE_MS)
    expect(text(".ab-floors-toast")).toBe("MOVED UP TO FLOOR 2")
  })

  it("keeps the times of floors.css and of the screen the same: the hold, the ride, and the reduced-motion rule", () => {
    const cssFile = readFileSync("src/floors.css", "utf8").replace(/\r\n/g, "\n")
    // F6 b: the hold is 1.4 s (a code constant, to be retuned in the real-phone test)
    expect(HOLD_MS).toBe(1400)
    expect(cssFile).toContain("--ab-floors-hold: " + String(HOLD_MS) + "ms;")
    expect(cssFile).toContain("animation: ab-floors-ride " + String(RIDE_MS) + "ms ")
    const still = cssFile.slice(cssFile.indexOf("@media (prefers-reduced-motion: reduce)"))
    for (const name of ['.ab-floors-car[data-ride="on"]', ".ab-floors-roll > span", ".ab-floors-toast:not(:empty)", '.ab-floors-col[data-shake="on"]']) expect(still).toContain(name)
END TEXT

## STEP 2: Edit the three documents
Same rules as Step 1.

### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
Nothing else is pressed yet except START FLOORS (no skip, no Move Up, no away sheet: Packets 13F to 13H) |
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13F SKIP TODAY and the settings of a floor, since Packet 13G the away sheet, since Packet 13H the button HOLD TO MOVE UP, and since Packet 13H1 the ride that follows it (the car, the number and the toast, with a small shake). Not built yet: the card on the Overview (Packet 13I), the desktop layout (Packet 13J) and CORRECT A DAY (it waits for a way to fix a session, Packet 13K) |
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
Which floor is open, which floor's numbers are being changed and the days of the away sheet until OK are the only things the screen remembers (they are not in the database and are not kept when the screen is left). The motion:
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13H a floor that waits for Move Up has the button HOLD TO MOVE UP under today's score, with TODAY IS DAY 1 OF FLOOR N under it (SKIP TODAY is not drawn then): a fill grows while it is held, a short press does nothing, Enter and Space work the same way, and a screen reader's press goes at once. Since Packet 13H1 the hold is 1.4 s (F6 b: HOLD_MS, a code constant that the real-phone test may retune) and, when the database has said yes (a lost press, or a floor that another device moved first, shows nothing), the open floor closes, the car rides up one floor (RIDE_MS, 900 ms), the number rolls from the old floor to the new one, and the toast MOVED UP TO FLOOR N floats at the bottom of the window for 4.5 s while the column shakes up and down a little. Which floor is open, which floor's numbers are being changed, the days of the away sheet until OK and the ride after Move Up are the only things the screen remembers (they are not in the database and are not kept when the screen is left). The ride only draws what the database has already stored. The motion:
END TEXT

### EDIT CODE_MAP.md 3
FIND:
BEGIN TEXT
(the one thing that is not transform or opacity); reduced motion turns all of it off |
END TEXT
REPLACE WITH:
BEGIN TEXT
(the one thing that is not transform or opacity), and since Packet 13H1 the car, the rolling number and the shake (transform) and the toast (opacity); reduced motion turns all of it off (then there is no ride: the number and the toast come at once) |
END TEXT

### EDIT CODE_MAP.md 4
FIND:
BEGIN TEXT
LIVE_SCORE_MS; never a rule |
END TEXT
REPLACE WITH:
BEGIN TEXT
LIVE_SCORE_MS; HOLD_MS (the hold of F6 b: 1.4 s, retuned only by the real-phone test, together with the --ab-floors-hold default in floors.css: a test holds the two together); RIDE_MS (the same time as the animation ab-floors-ride in floors.css); never a rule |
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
DayScore.creditedMinutes, which is today's live number
END TEXT
REPLACE WITH:
BEGIN TEXT
DayScore.creditedMinutes, which is today's live number; since Packet 13H1 the hold and the ride: HOLD_MS, RIDE_MS, TOAST_MS and STILL_QUERY in FloorsScreen.tsx, the variable --ab-floors-hold (its default in floors.css) and the 900ms of the animation ab-floors-ride (a test reads both files and holds them together), the 65 px that the car rides (a head of 64 px and its line: the height that floors.css gives to .ab-floors-tap), the data attributes data-ride, data-shake and data-holding, the classes ab-floors-up, ab-floors-upbtn, ab-floors-upline, ab-floors-roll and ab-floors-toast, and moveUp in useFloors.ts with the answer kinds of Acted (done and nothing)
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
and a number that the database refuses (BAD_SETTING) must stay a number that checkDraft refuses. A new screen needs
END TEXT
REPLACE WITH:
BEGIN TEXT
and a number that the database refuses (BAD_SETTING) must stay a number that checkDraft refuses. The ride must start only when the database has answered done (a lost press, and a floor that another device moved first, show nothing), a press that comes while the database is asked or the car rides must start nothing, the open floor must be closed before the car rides (the ride is one floor of 65 px only when every head is full), and the toast must stay outside the column that shakes (a moving parent would carry a fixed child along). A new screen needs
END TEXT

### EDIT CONNECTIONS.md 3
FIND:
BEGIN TEXT
or the numbers of the attempt that is being climbed change when a setting is saved
END TEXT
REPLACE WITH:
BEGIN TEXT
or the numbers of the attempt that is being climbed change when a setting is saved, a short press moves a person up (Move Up cannot be undone), a second press during the ride ends the toast early, the car rides from the wrong place because a floor was still open, the ride is shown for a Move Up that the database did not make, the page jumps when the toast goes, or the hold in floors.css and the hold in FloorsScreen.tsx differ
END TEXT

### EDIT CONNECTIONS.md 4
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => void floors.skip()}`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => void floors.skip()}`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = export const HOLD_MS = 1400`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = timer.current = setTimeout(move, HOLD_MS)`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = const answer = await floors.moveUp(from)`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = data-ride={ride?.step === "riding" ? "on" : undefined}`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = <p className="ab-floors-toast" role="status" style={colourOf(head.colour)}>`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = --ab-floors-hold: 1400ms;`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-car[data-ride="on"] {`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-col[data-shake="on"] {`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-toast {`
- Anchor: `src/components/FloorsScreen.test.tsx = it("rides: the button says MOVING UP, the head still names the floor that is left, and the car rides on the new floor", async () => {`
END TEXT

### EDIT CONNECTIONS.md 5
FIND:
BEGIN TEXT
After one ordinary day there is no sheet. The checker does not see how it looks.
END TEXT
REPLACE WITH:
BEGIN TEXT
After one ordinary day there is no sheet. Then, since Packets 13H and 13H1: when every day of a floor is a hit or a skip, HOLD TO MOVE UP is under today's score with TODAY IS DAY 1 OF FLOOR N under it, and SKIP TODAY is not drawn. A short tap does nothing. Hold it: a fill grows across the button for 1.4 seconds (on a phone no text is selected and no menu opens), then the button says MOVING UP, the car rides up one floor, the number rolls to the new floor, and the toast MOVED UP TO FLOOR N floats at the bottom of the window for a few seconds while the page shakes a little. Moving up cannot be undone, so do it on a test account or when you mean it. With reduced motion on, the number and the toast come at once and there is no ride. After the move the new floor has its first window as today and SKIP TODAY is back. The checker does not see how it looks.
END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
and not run against the real Supabase.

## Next
- Packet 13H: HOLD TO MOVE UP (src/components/FloorsScreen.tsx, src/floors.css, one test file). No number roll, shake or car ride yet.
- Then 13I (the card on the Overview), see
END TEXT
REPLACE WITH:
BEGIN TEXT
and not run against the real Supabase.
- Packet 13H: HOLD TO MOVE UP (src/components/FloorsScreen.tsx, src/floors.css, FloorsScreen.test.tsx). When every day of a floor is a hit or a skip, a button HOLD TO MOVE UP is under today's score with TODAY IS DAY 1 OF FLOOR N under it; a short press does nothing, a full hold calls the one Move Up of the rules (F6e: pressed twice, or from two devices, it moves one floor) and a toast says MOVED UP TO FLOOR N. It was pushed (commit 125f90f) with a hold of 0.9 s and without documents.
- Packet 13H1: the follow-up to 13H (src/components/FloorsScreen.tsx, src/floors.css, FloorsScreen.test.tsx; CODE_MAP.md AB:FLOORS.SCREEN, CONNECTIONS.md C106 with ten anchors more). The hold is 1.4 s (F6 b, as a code constant). When the database has said yes, the open floor closes, the car rides up one floor (900 ms), the number rolls from the old floor to the new one, and the toast floats at the bottom of the window (4.5 s) while the column shakes up and down a little; all of it on transform and opacity, and with reduced motion there is no ride. A press that is lost, or answered nothing because another device was first, shows no ride. A press while the database is asked or the car rides starts nothing. Tests: 11 more (13 for Move Up in all; the 2 of 13H are replaced), and 13 deliberate breaks of the code were each caught. The planner looked at it in headless Chromium (a phone and a laptop size, with and without reduced motion, with a floor open and shut, a stand-in database): no console error, no sideways scroll, the page does not jump when the toast goes. NOT seen on a real phone, in Safari or in Firefox (the hold of 1.4 s is a guess until the real-phone test), and not run against the real Supabase. Moving up cannot be undone.

## Next
- Packet 13I (the card on the Overview), see
END TEXT

## STEP 3: Check that the six files are exactly right
Run this ONE command (it prints one line per file: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("src/components/FloorsScreen.tsx","src/floors.css","src/components/FloorsScreen.test.tsx","CODE_MAP.md","CONNECTIONS.md","PROGRESS.md")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these six lines:
```
src/components/FloorsScreen.tsx 56664823dcb7820bc98c08d676bbc6f5813b925ee5967747e8c97d8185ba6b3b
src/floors.css 58b6cc7a499daac0df48231f3b7b093648b5792a104d0ae7d45f7590fb3d9b62
src/components/FloorsScreen.test.tsx 514f2c598910b891138e4739906d2374978ede0f07bf3cf4eadbd339a946d0dc
CODE_MAP.md 0f9ec56a1503c21a83bf2176581e0caa704492eea0411cc01947ed3965403a48
CONNECTIONS.md 296d5a99f556afd047abc3618f3188ea50711ed71594d4282a05c071073695f3
PROGRESS.md 3c418c17ac962b08e67edb9851dc8dba89e81fec932839ce9a08ed8f6eb7df7f
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: FloorsScreen.tsx 575, floors.css 966, FloorsScreen.test.tsx 1106, CODE_MAP.md 183, CONNECTIONS.md 1814, PROGRESS.md 166.)

## STEP 4: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1054 anchors, 521 classes, 146 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4147 passed (4147)`. It may take 2 to 5 minutes (97 files, one worker each): that is not a failure. If a test fails with `timed out`: STOP and report the name of the test and the time it took.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add src/components/FloorsScreen.tsx src/floors.css src/components/FloorsScreen.test.tsx CODE_MAP.md CONNECTIONS.md PROGRESS.md packets/PACKET_13H1_MOVE_UP_RIDE.md`
7. `git commit -m "13H1: the ride after HOLD TO MOVE UP (the hold is 1.4 s; the car rides up one floor, the number rolls, the toast floats and the page shakes a little; the documents of 13H)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The six fingerprint lines of Step 3 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the same untracked files as in Step 0; `packets/PACKET_13H1_MOVE_UP_RIDE.md` is gone from the list if it was there) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13H1`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (a try-out)
**Read this first: Move Up cannot be undone.** On your real Floors, the button appears only when every day of your floor is a hit or a skip, so you will not see it for real until floor 1 is complete (the earliest is the day after its day 14). Do NOT press it for a try-out on your real account unless you mean it. To see the ride now, with nothing real, use the stand-in page below.
1. **The stand-in page (nothing is saved anywhere).** From the checkpoint zip, copy `lab_13H1/harness_tmp.html` to the project root and `lab_13H1/harness_tmp.tsx` into `src/`. Run `npm run dev` and open the address it prints with `/harness_tmp.html?s=ready` added (for the phone: `npm run dev -- --host`, same Wi-Fi, and use the laptop's address). It shows Floors with floor 1 complete, a stand-in database, and the button HOLD TO MOVE UP. A reload starts it again. **Delete both files afterwards and never `git add` them.**
2. Tap the button briefly: nothing must happen. Press and hold it: a fill must cross the button in about 1.4 seconds, then the button says MOVING UP, the car rides up one floor, the number rolls from 01 to 02, and the toast MOVED UP TO FLOOR 2 comes at the bottom while the page shakes a little. SKIP TODAY is back under the score. On the PHONE the text must not get selected and no menu must open while you hold.
3. Reload, press the head of floor 1 to open it, and hold the button again: the open floor closes at once and the car rides one floor (not more, not less).
4. Turn on reduced motion (phone: Settings, Accessibility, Reduce Motion or Remove animations; Windows: Show animations off) and do it again: no ride, no roll, no shake; the number and the toast come at once.
5. Judge and say: is 1.4 s right for a thumb (too long, too short)? Is the shake too much, or not enough? Does the toast hide behind anything at the bottom of your phone? Is MOVING UP clear?
6. For real, later: when floor 1 is complete, open #floors, check that SKIP TODAY is gone and HOLD TO MOVE UP is there with TODAY IS DAY 1 OF FLOOR 2 under it, and hold it only when you want to move up.

## WHAT THIS ADDS (for the planner and later packets)
- `src/components/FloorsScreen.tsx` (AB:FLOORS.SCREEN): `HOLD_MS` (1400), `RIDE_MS` (900), `TOAST_MS` (4500) and `STILL_QUERY` are exported; `MoveUp` (the button, no longer in charge of the toast) and the `Ride` state of the screen (`sent`, `riding`, `there`); `moveUp()` in the screen sends the move, closes the open floor and starts the ride only on the answer `done`. While the car rides, the head still names the floor that is left (`shown`), `data-ride="on"` is on the car, and when it arrives `.ab-floors-roll` holds the old number (hidden from a screen reader) over the new one, `data-shake="on"` is on the column, and the toast is a `role="status"` paragraph outside the column.
- `src/floors.css` (AB:FLOORS.SCREEN): `--ab-floors-hold` (the hold, 1400ms, also written by the screen on the button), the car's ride (`ab-floors-ride`, 900ms, from 65 px below: a head of 64 px and its line), the roll (`ab-floors-roll`, 500ms), the floating toast (fixed at the bottom, no room in the page) and the shake (`ab-floors-shake`, 320ms, up and down only); all of it in the reduced-motion rule.
- Tests: `FloorsScreen.test.tsx` has 13 tests for Move Up (the 2 of 13H are replaced by them): short press, let go before 1.4 s, one move in the database, the ride, the roll, toast and shake and their end, reduced motion, an open floor closes, a lost press and the hold again, a floor already moved by another device, a second press during the ride, the keyboard (Enter held, Space short, both ends of the press taken over), a screen reader's press, and one that reads `floors.css` to keep the hold and the ride times of the CSS equal to the constants. 4147 tests in all (4136 before).
- `CODE_MAP.md`, `CONNECTIONS.md` C106 (ten anchors more) and `PROGRESS.md` say what 13H and 13H1 added.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **1.4 s.** It is the locked F6 (b) value. 13H's 0.9 s is gone. Only the real-phone test may change it, and then in two places (the constant and the CSS default; a test holds them together).
2. **The ride starts only after the database said yes.** So the button says MOVING UP for as long as the database takes (a moment), and the screen never shows a floor that the database did not store. If the press is lost the existing line says so ("No connection. This is the last reading.") and the hold works again when the connection is back. If another device moved up first, the screen shows the new floor at once, with no ride and no toast.
3. **The open floor closes at the press.** The ride is one floor of 65 px only when every head has its full height (an open floor squeezes the others to 44 px).
4. **The toast floats at the bottom of the window** (fixed, in the colour of the floor, one line) instead of sitting in the page, so that nothing jumps when it goes; it is outside the column that shakes. Its words are the owner's locked words (MOVED UP TO FLOOR 2). It is a status for a screen reader, and the old number of the roll is hidden from it.
5. **The shake is up and down, 4 px at most**, because a sideways shake would widen the page on a phone. The numbers (4, 3, 2 px, 320 ms) are the planner's. Say if it is too much.
6. **No new visible words.** MOVING UP and TODAY IS DAY 1 OF FLOOR N are the locked ones; nothing else is written.
7. **SKIP TODAY is hidden while the car rides** (as it is hidden while a floor waits for Move Up) and comes back on the new floor.
8. **A screen reader's press moves up at once** (a click with no pointer and no key), because a screen reader cannot hold. This was 13H's choice and it is kept, but Move Up cannot be undone: say if you want something else (a second press to confirm, for example).
9. **Nothing else is saved or logged for the ride.** A reload during it shows the new floor with no ride and no toast.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on the working tree and on a fresh clone of learn-12B2 at 125f90f: the four checks of Step 4 (numbers above), a run of the whole `npm test` (`Test Files  97 passed (97)`, `Tests  4147 passed (4147)`), and `npx oxlint` on the two changed source files (0 warnings, 0 errors). The screen tests go through the real rules, the real hook and the stand-in database of floorsFakeDb.ts, with fake timers.
- The new tests were checked by breaking the code on purpose, 13 ways: the hold back at 900 ms, no guard against a press during the ride, the ride on any answer, the open floor left open, the toast before the arrival, the old number not hidden, SKIP TODAY drawn during the ride, no reset after a lost press, no reduced-motion rule in the code, the key repeat restarting the hold, no default prevented at the end of a key press, the ride time of the CSS changed, a new animation missing from the reduced-motion rule. Each was caught by a test, and the code was put back.
- Looked at in a real browser (headless Chromium 158 through Playwright, a throwaway page that is NOT in the repository, with the stand-in database): a phone size (390 x 844, 2x) and a laptop size (1280 x 800), with a floor open and shut, and with reduced motion on. The fill reached half at 700 ms, the car rode from the floor below, the roll and the toast came, the page did not jump when the toast went, no sideways scroll, no console error or warning. The screenshots were looked at.
- NOT tested: a real phone (a long press selecting text or opening a menu was prevented in the CSS and in the code, but not tried), Safari, Firefox, a screen reader, how 1.4 s feels, the real Supabase (Move Up ran only against the stand-in database; the SQL is unchanged), the PowerShell commands of this packet (the fingerprints were worked out in the sandbox with the same method), and pushing (the planner cannot push to your repository).

## FOR THE NEXT PACKET (13I, the card on the Overview)
From the notes of 13G: if the card uses `useFloors`, its reading closes the days, and the away sheet would be gone before #floors opens. 13I must show the sheet there, or read without closing. Also: the card is a place where a person may see that a floor is waiting for Move Up; it must not move up by itself.
