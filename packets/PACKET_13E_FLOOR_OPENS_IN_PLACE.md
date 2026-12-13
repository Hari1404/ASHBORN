# PACKET 13E: A FLOOR OPENS IN PLACE (press the head of a floor: its Target, Days, skip dots and days open under it; the other floors squeeze and the car stays on its floor)

Paste this one line into the agent: Execute packets/PACKET_13E_FLOOR_OPENS_IN_PLACE.md exactly as written. Do not decide anything.

Kind: build. No SQL, no new package, no new file, no change in Supabase. Written by the planner on 2026-12-12. Part 1 is done by the agent (nine edited files, a commit). Part 2 is a try-out by the owner on his laptop and phone.

Start: branch `learn-12B2` at `8c84b5f` (Packet 13D, the Floors screen). The edits below are made on the files exactly as Packet 13D left them.

Already tried by the planner on a fresh clone of learn-12B2 at 8c84b5f: this packet was applied by a script that reads it the way the agent does (it does every FIND/REPLACE in order and compares the fingerprints of Step 2), and then `node scripts/check-tags.mjs` printed `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1031 anchors, 495 classes, 145 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  97 passed (97)` and `Tests  4088 passed (4088)` (before this packet: 97 files and 4070 tests); `npm run build` passed.

## GOAL
Let a floor open in place. The head of every floor of the tower becomes a button. Pressing it opens that floor under its head: its name, its Target, its Days, the skip dots (lit for the skips left), and its days one by one in rows of 7, each with its number and, once the day is closed as a hit or a skip, its final score in minutes. While a floor is open the other floors squeeze to a shorter head, and the car stays in the head of its own floor, so it goes with its floor. Pressing the head of the open floor closes it; pressing another head closes the open one and opens that one. Nothing here changes Floors: no skip, no Move Up, no settings, no away sheet (Packets 13F to 13H). Which floor is open is the only thing the screen remembers; it is not in the database.

## RULES FOR THE AGENT (read first)
- Make NO new file. Edit ONLY the six source and test files and the three documents named below. Make no other file (no helper scripts, no notes, no test pages).
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors and do not press START FLOORS: that is the owner's, in Part 2. Decide nothing. Copy the texts exactly: do not rewrite, improve or rename anything, and do not "fix" a word or a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit is `8c84b5f` (Packet 13D); and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because the last step stages by name and never takes them), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet does not touch that file, never stages it and never reverts it). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. That includes ` M` on any file other than `DECISIONS_DAY_SCORE.md`. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then check that the files of Packet 13D are there: `Test-Path src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css`. Expected: three lines, all `True`. If any is `False`: STOP and report the raw output.
Then check that the font of Packet 13C0 is installed: `Test-Path "node_modules/@fontsource-variable/geist-mono"`. Expected: `True`. If it is `False`: STOP and report the raw output, and say that the owner must run `npm ci` in the project and start again. (Reason: `src/floors.css` imports this font; without it the Floors test file fails to load.)

## STEP 1: Edit the three source files and the three test and document files
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT src/lib/floorsView.ts 1
FIND:
BEGIN TEXT
import { addDays, currentAttempt, type FloorAttempt, type FloorsState } from "@/lib/floorsRules"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { addDays, currentAttempt, type DayResult, type FloorAttempt, type FloorsState } from "@/lib/floorsRules"
END TEXT

### EDIT src/lib/floorsView.ts 2
FIND:
BEGIN TEXT
// See CONNECTIONS.md C106.
END TEXT
REPLACE WITH:
BEGIN TEXT
// A floor that is opened (Packet 13E) shows the same days one by one (cells: the day number, how it ended, and the final score of a day the rules closed, in whole minutes) and its skips:
// how many the attempt that is drawn has (copied from the settings when it started; the setting itself for a floor not reached) and how many of them are not used. Both come from the
// rules' own counts (skipsUsed); a skip that was pressed today and has not closed yet is not counted as used (floorsRules.ts, F4 and P2).
// See CONNECTIONS.md C106.
END TEXT

### EDIT src/lib/floorsView.ts 3
FIND:
BEGIN TEXT
export type RowState = "cleared" | "current" | "future"
END TEXT
REPLACE WITH:
BEGIN TEXT
export type RowState = "cleared" | "current" | "future"

// One day of a floor as the opened floor shows it. day is its number in the attempt (1 to Days). minutes is the final score of a hit or skip day in whole minutes, else null
// (today's live number is not here: the screen asks the Pro Timer for it, and it is display only).
export type DayCell = {
  day: number
  kind: WindowKind
  minutes: number | null
}
END TEXT

### EDIT src/lib/floorsView.ts 4
FIND:
BEGIN TEXT
  // the current floor with every day done: Move Up is waiting
END TEXT
REPLACE WITH:
BEGIN TEXT
  // the same days one by one, for the opened floor (cells[i].kind is windows[i])
  cells: DayCell[]
  // Skips per attempt of the attempt that is drawn, and how many of them are not used
  skips: number
  skipsLeft: number
  // the current floor with every day done: Move Up is waiting
END TEXT

### EDIT src/lib/floorsView.ts 5
FIND:
BEGIN TEXT
function litDays(state: FloorsState, attempt: FloorAttempt): WindowKind[] {
END TEXT
REPLACE WITH:
BEGIN TEXT
function litResults(state: FloorsState, attempt: FloorAttempt): DayResult[] {
  return state.results.filter((r) => r.attemptId === attempt.id && (r.status === "hit" || r.status === "skip"))
}

function litDays(state: FloorsState, attempt: FloorAttempt): WindowKind[] {
END TEXT

### EDIT src/lib/floorsView.ts 6
FIND:
BEGIN TEXT
  const out: WindowKind[] = []
  for (const r of state.results) {
    if (r.attemptId !== attempt.id) continue
    if (r.status === "hit") out.push("hit")
    else if (r.status === "skip") out.push("skip")
  }
  return out
END TEXT
REPLACE WITH:
BEGIN TEXT
  return litResults(state, attempt).map((r) => (r.status === "hit" ? "hit" : "skip"))
END TEXT

### EDIT src/lib/floorsView.ts 7
FIND:
BEGIN TEXT
  return Array.from({ length: days }, (_, i) => lit[i] ?? "blank")
END TEXT
REPLACE WITH:
BEGIN TEXT
  return Array.from({ length: days }, (_, i) => lit[i] ?? "blank")
}

// The days of a floor one by one: the kind of each window, and the final score of the days the rules closed as a hit or a skip.
function cellsOf(windows: WindowKind[], lit: DayResult[]): DayCell[] {
  return windows.map((kind, i) => ({
    day: i + 1,
    kind,
    minutes: kind === "hit" || kind === "skip" ? shownMinutes(lit[i]?.score ?? 0) : null,
  }))
}

function skipsOf(attempt: FloorAttempt | null, fallback: number): { skips: number; skipsLeft: number } {
  if (attempt === null) return { skips: fallback, skipsLeft: fallback }
  return { skips: attempt.skips, skipsLeft: Math.max(0, attempt.skips - attempt.skipsUsed) }
END TEXT

### EDIT src/lib/floorsView.ts 8
FIND:
BEGIN TEXT
      const days = cleared ? cleared.days : setting.days
END TEXT
REPLACE WITH:
BEGIN TEXT
      const days = cleared ? cleared.days : setting.days
      const windows = cleared ? fill(litDays(state, cleared), days) : fill([], days)
END TEXT

### EDIT src/lib/floorsView.ts 9
FIND:
BEGIN TEXT
        windows: cleared ? fill(litDays(state, cleared), days) : fill([], days),
END TEXT
REPLACE WITH:
BEGIN TEXT
        windows,
        cells: cellsOf(windows, cleared ? litResults(state, cleared) : []),
        ...skipsOf(cleared ?? null, setting.skips),
END TEXT

### EDIT src/lib/floorsView.ts 10
FIND:
BEGIN TEXT
      return { ...base, target: cur.target, days: cur.days, state: "current" as const, windows, waiting: state.ready }
END TEXT
REPLACE WITH:
BEGIN TEXT
      return {
        ...base,
        target: cur.target,
        days: cur.days,
        state: "current" as const,
        windows,
        cells: cellsOf(windows, litResults(state, cur)),
        ...skipsOf(cur, setting.skips),
        waiting: state.ready,
      }
END TEXT

### EDIT src/lib/floorsView.ts 11
FIND:
BEGIN TEXT
    return { ...base, target: setting.target, days: setting.days, state: "future" as const, windows: fill([], setting.days), waiting: false }
END TEXT
REPLACE WITH:
BEGIN TEXT
    const blank = fill([], setting.days)
    return {
      ...base,
      target: setting.target,
      days: setting.days,
      state: "future" as const,
      windows: blank,
      cells: cellsOf(blank, []),
      ...skipsOf(null, setting.skips),
      waiting: false,
    }
END TEXT

### EDIT src/lib/floorsView.ts 12
FIND:
BEGIN TEXT
// What a screen reader says for a floor.
END TEXT
REPLACE WITH:
BEGIN TEXT
// What a screen reader says for a floor (the label of its head, which is the button that opens it).
END TEXT

### EDIT src/lib/floorsView.ts 13
FIND:
BEGIN TEXT
}
// AB:FLOORS.VIEW:END
END TEXT
REPLACE WITH:
BEGIN TEXT
}

// What a screen reader says for one day of an opened floor.
export function dayLabel(cell: DayCell): string {
  const head = "Day " + String(cell.day)
  if (cell.kind === "today") return head + ", today"
  if (cell.kind === "skip") return head + ", skipped"
  if (cell.kind === "hit") return head + ", hit, " + String(cell.minutes ?? 0) + (cell.minutes === 1 ? " minute" : " minutes")
  return head + ", to come"
}

// What a screen reader says for the skip dots of an opened floor: "1 of 2 skips left".
export function skipsLabel(row: TowerRow): string {
  return String(row.skipsLeft) + " of " + String(row.skips) + (row.skips === 1 ? " skip" : " skips") + " left"
}
// AB:FLOORS.VIEW:END
END TEXT

### EDIT src/components/FloorsScreen.tsx 1
FIND:
BEGIN TEXT
import { buildTower, floorNumber, headLine, rowLabel, shownMinutes, todayFraction } from "@/lib/floorsView"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { buildTower, dayLabel, floorNumber, headLine, rowLabel, shownMinutes, skipsLabel, todayFraction, type DayCell } from "@/lib/floorsView"
END TEXT

### EDIT src/components/FloorsScreen.tsx 2
FIND:
BEGIN TEXT
// The Floors screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Nothing else yet:
// no floor opens, no skip, no Move Up, no away sheet (Packets 13E to 13H).
END TEXT
REPLACE WITH:
BEGIN TEXT
// The Floors screen (#floors, the fifth screen): the tower drawn from the real state, today's window with the live score, and the start step. Since Packet 13E a floor opens in place:
// the head of every floor is a button; pressing it opens that floor (its Target, Days, the skip dots with the skips left, and its days one by one) under its head and closes the floor that was open,
// pressing it again closes it, and while one is open the other floors squeeze to a shorter head. The car stays in the head of its own floor, so it goes with its floor. Which floor is open is the only
// thing this screen remembers (it is not in the database and is not kept when the screen is left). Still nothing else: no skip, no Move Up, no away sheet (Packets 13F to 13H).
END TEXT

### EDIT src/components/FloorsScreen.tsx 3
FIND:
BEGIN TEXT
export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT
REPLACE WITH:
BEGIN TEXT
// What a day of an opened floor shows under its number: today's live minutes (a dash while there is no reading), SKIP, the final minutes of a hit, and nothing for a day that has not come.
function dayValue(cell: DayCell, minutes: number | null): string | number | null {
  if (cell.kind === "today") return minutes === null ? "–" : shownMinutes(minutes)
  if (cell.kind === "skip") return "SKIP"
  return cell.minutes
}

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT

### EDIT src/components/FloorsScreen.tsx 4
FIND:
BEGIN TEXT
  const minutes = useLiveScore(ports, floors.state !== null ? floors.today : null)
END TEXT
REPLACE WITH:
BEGIN TEXT
  const minutes = useLiveScore(ports, floors.state !== null ? floors.today : null)
  const [open, setOpen] = useState<number | null>(null)
END TEXT

### EDIT src/components/FloorsScreen.tsx 5
FIND:
BEGIN TEXT
          <ol className="ab-floors-tower" aria-label="The floors">
            {[...tower.rows].reverse().map((row) => (
              <li
                key={row.floor}
                className="ab-floors-row"
                data-state={row.state}
                data-here={row.floor === head.floor ? "on" : undefined}
                style={colourOf(row.colour)}
                aria-label={rowLabel(row)}
              >
                <span className="ab-floors-shaft" data-lit={row.floor <= head.floor ? "on" : undefined}>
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
              </li>
            ))}
END TEXT
REPLACE WITH:
BEGIN TEXT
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
END TEXT

### EDIT src/floors.css 1
FIND:
BEGIN TEXT
   States are data attributes, not classes. Nothing opens or moves yet (Packets 13E to 13J). The only motion is two things, both on transform or opacity: the bar under the score slides when a new
   reading arrives (once a minute at most), and the soft glow of today's window breathes. Both stop for reduced motion. */
END TEXT
REPLACE WITH:
BEGIN TEXT
   States are data attributes, not classes. Nothing moves up yet (Packets 13F to 13J). Since Packet 13E the head of a floor is a button and a floor opens in place under it: the open floor is
   data-open="on" on its row (and on the tower while any floor is open), the other heads squeeze, the car stays in its own head. The motion: the bar under the score slides when a new reading arrives
   (once a minute at most), the soft glow of today's window breathes, an opened floor fades in and rises a few pixels (transform and opacity), and the heads change height by 20 px when a floor opens
   or closes (the one thing here that is not transform or opacity: seven buttons, once per press). All of it stops for reduced motion: then a floor opens and the others squeeze at once. */
END TEXT

### EDIT src/floors.css 2
FIND:
BEGIN TEXT
  display: grid;
END TEXT
REPLACE WITH:
BEGIN TEXT
  border-bottom: 1px solid var(--ab-floors-line);
}

/* The head of a floor: a button that looks like the row it was before it was one. */
.ab-floors-tap {
  display: grid;
END TEXT

### EDIT src/floors.css 3
FIND:
BEGIN TEXT
  height: 64px;
END TEXT
REPLACE WITH:
BEGIN TEXT
  box-sizing: border-box;
  width: 100%;
  height: 64px;
END TEXT

### EDIT src/floors.css 4
FIND:
BEGIN TEXT
  padding-right: 6px;
  border-bottom: 1px solid var(--ab-floors-line);
END TEXT
REPLACE WITH:
BEGIN TEXT
  margin: 0;
  padding: 0 6px 0 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: height 220ms var(--ab-floors-ease);
}

/* A touch screen keeps "hover" after a tap, so the tint of the pointer is only for a device that really hovers; a press has its own. */
@media (hover: hover) {
  .ab-floors-tap:hover {
    background: rgba(255, 255, 255, 0.03);
  }
}

.ab-floors-tap:active {
  background: rgba(255, 255, 255, 0.05);
}

.ab-floors-tap:focus-visible {
  outline: 2px solid #fff;
  outline-offset: -2px;
}

/* While a floor is open the other heads squeeze; the open one keeps its full head. */
.ab-floors-tower[data-open="on"] .ab-floors-tap {
  height: 44px;
}

.ab-floors-tower[data-open="on"] .ab-floors-row[data-open="on"] .ab-floors-tap {
  height: 64px;
END TEXT

### EDIT src/floors.css 5
FIND:
BEGIN TEXT
@media (prefers-reduced-motion: reduce) {
END TEXT
REPLACE WITH:
BEGIN TEXT
/* The opened floor: the shaft goes on beside it, and under the head are the name, the three facts and the days in rows of 7. */
.ab-floors-panel {
  display: grid;
  grid-template-columns: 28px 1fr;
  padding-right: 6px;
  animation: ab-floors-open 260ms var(--ab-floors-ease) both;
}

@keyframes ab-floors-open {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
}

.ab-floors-info {
  min-width: 0;
  padding: 2px 0 16px;
}

.ab-floors-pname {
  margin: 0 0 12px;
  font: 700 15px "Syne Variable", system-ui, sans-serif;
  letter-spacing: -0.01em;
  color: var(--ab-floors-c);
}

.ab-floors-facts {
  display: flex;
  gap: 28px;
  margin: 0 0 14px;
}

.ab-floors-facts > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ab-floors-facts dt {
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ab-floors-ink3);
}

.ab-floors-facts dd {
  display: flex;
  align-items: center;
  height: 22px;
  margin: 0;
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}

.ab-floors-dots {
  display: inline-flex;
  gap: 6px;
}

.ab-floors-dot {
  box-sizing: border-box;
  width: 10px;
  height: 10px;
  border: 1px solid var(--ab-floors-c);
  border-radius: 50%;
}

.ab-floors-dot[data-on="on"] {
  background: var(--ab-floors-c);
  box-shadow: 0 0 8px color-mix(in srgb, var(--ab-floors-c) 60%, transparent);
}

.ab-floors-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ab-floors-day {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 46px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  font-variant-numeric: tabular-nums;
}

.ab-floors-day b {
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  color: var(--ab-floors-ink2);
}

.ab-floors-day small {
  min-height: 10px;
  max-width: 100%;
  overflow: hidden;
  font-size: 10px;
  line-height: 10px;
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: var(--ab-floors-ink3);
}

.ab-floors-day[data-kind="hit"] {
  background: var(--ab-floors-c);
  box-shadow: 0 0 8px color-mix(in srgb, var(--ab-floors-c) 40%, transparent);
}

.ab-floors-day[data-kind="hit"] b,
.ab-floors-day[data-kind="hit"] small {
  color: rgba(0, 0, 0, 0.82);
}

.ab-floors-day[data-kind="skip"] {
  background: color-mix(in srgb, var(--ab-floors-c) 16%, transparent);
  box-shadow: inset 0 0 0 1px var(--ab-floors-c);
}

.ab-floors-day[data-kind="skip"] b,
.ab-floors-day[data-kind="skip"] small {
  color: var(--ab-floors-c);
}

.ab-floors-day[data-kind="today"] {
  background: rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 0 0 1px #fff;
}

.ab-floors-day[data-kind="today"] b,
.ab-floors-day[data-kind="today"] small {
  color: #fff;
}

@media (prefers-reduced-motion: reduce) {
END TEXT

### EDIT src/floors.css 6
FIND:
BEGIN TEXT
  .ab-floors-meter u,
END TEXT
REPLACE WITH:
BEGIN TEXT
  .ab-floors-panel {
    animation: none;
  }
  .ab-floors-meter u,
END TEXT

### EDIT src/floors.css 7
FIND:
BEGIN TEXT
  .ab-floors-button {
END TEXT
REPLACE WITH:
BEGIN TEXT
  .ab-floors-tap,
  .ab-floors-button {
END TEXT

### EDIT src/components/SignedInStub.tsx 1
FIND:
BEGIN TEXT
// The Pro Timer screen (#timer) is the one real screen: when it is chosen,
END TEXT
REPLACE WITH:
BEGIN TEXT
// The Pro Timer screen (#timer) is a real screen: when it is chosen,
END TEXT

### EDIT src/lib/floorsView.test.ts 1
FIND:
BEGIN TEXT
import { buildTower, floorNumber, headLine, rowLabel, shownMinutes, todayFraction, type WindowKind } from "./floorsView"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { buildTower, dayLabel, floorNumber, headLine, rowLabel, shownMinutes, skipsLabel, todayFraction, type WindowKind } from "./floorsView"
END TEXT

### EDIT src/lib/floorsView.test.ts 2
FIND:
BEGIN TEXT
// The tests of src/lib/floorsView.ts (Packet 13D). The states are made by the real rules, so the screen is tested against what the rules really produce.
END TEXT
REPLACE WITH:
BEGIN TEXT
// The tests of src/lib/floorsView.ts (Packet 13D, and the days and skips of an opened floor: Packet 13E). The states are made by the real rules, so the screen is tested against what the rules really produce.
END TEXT

### EDIT src/lib/floorsView.test.ts 3
FIND:
BEGIN TEXT
          if (row.state === "cleared") expect(kinds(row.windows).blank).toBe(0)
END TEXT
REPLACE WITH:
BEGIN TEXT
          expect(row.cells.map((c) => c.kind)).toEqual(row.windows)
          expect(row.skipsLeft).toBeGreaterThanOrEqual(0)
          expect(row.skipsLeft).toBeLessThanOrEqual(row.skips)
          if (row.state === "cleared") expect(kinds(row.windows).blank).toBe(0)
END TEXT

### EDIT src/lib/floorsView.test.ts 4
FIND:
BEGIN TEXT
    expect(rowLabel(tower.rows[1])).toBe("Floor 2, Finding rhythm, 0 of 21 days")
  })
})
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(rowLabel(tower.rows[1])).toBe("Floor 2, Finding rhythm, 0 of 21 days")
  })
})

describe("buildTower: the days and the skips of a floor that is opened (Packet 13E)", () => {
  // Floor 1 with its one skip pressed on day 1 and closed as a skip, then a hit on every other day: it is cleared on day 14 and Move Up is pressed on the day after.
  function clearedWithASkip(): { state: FloorsState; today: string } {
    let state = pressSkip(createFloorsState(SETTINGS, DAY0), DAY0).state
    let day = DAY0
    for (let i = 0; i < 14; i++) {
      state = closeThrough(state, addDays(day, 1), {}, i === 0 ? 0 : 100)
      day = addDays(day, 1)
    }
    return { state: pressMoveUp(state, day, 1), today: day }
  }

  it("gives every floor one numbered cell for each of its days, with today first on the first day", () => {
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(rows.map((r) => r.cells.length)).toEqual([14, 21, 28, 35, 42, 49, 56])
    expect(rows[0].cells.slice(0, 3)).toEqual([
      { day: 1, kind: "today", minutes: null },
      { day: 2, kind: "blank", minutes: null },
      { day: 3, kind: "blank", minutes: null },
    ])
    for (const row of rows) {
      expect(row.cells.map((c) => c.day)).toEqual(Array.from({ length: row.days }, (_, i) => i + 1))
      expect(row.cells.map((c) => c.kind)).toEqual(row.windows)
    }
  })

  it("gives a hit day and a skip day their final score in whole minutes (the screen writes SKIP for the second), and today and the days to come none", () => {
    let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 95.7 })
    state = pressSkip(state, "2026-03-02").state
    state = closeThrough(state, "2026-03-03", { "2026-03-02": 12 })
    const row = buildTower(state, LOOKS, "2026-03-03").rows[0]
    expect(row.cells.slice(0, 4)).toEqual([
      { day: 1, kind: "hit", minutes: 95 },
      { day: 2, kind: "skip", minutes: 12 },
      { day: 3, kind: "today", minutes: null },
      { day: 4, kind: "blank", minutes: null },
    ])
  })

  it("gives each floor the skips of its setting, and every skip is left on the first day", () => {
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(rows.map((r) => r.skips)).toEqual([1, 1, 2, 2, 3, 3, 3])
    expect(rows.map((r) => r.skipsLeft)).toEqual([1, 1, 2, 2, 3, 3, 3])
  })

  it("takes a skip off the skips left when its day closes as a skip, and not before", () => {
    let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 100 })
    state = pressSkip(state, "2026-03-02").state
    expect(buildTower(state, LOOKS, "2026-03-02").rows[0].skipsLeft).toBe(1)
    state = closeThrough(state, "2026-03-03", { "2026-03-02": 10 })
    const row = buildTower(state, LOOKS, "2026-03-03").rows[0]
    expect(row.skips).toBe(1)
    expect(row.skipsLeft).toBe(0)
  })

  it("shows a cleared floor with the attempt that cleared it: its skip used and its days", () => {
    const { state, today } = clearedWithASkip()
    const rows = buildTower(state, LOOKS, today).rows
    expect(rows[0].state).toBe("cleared")
    expect(rows[0].skips).toBe(1)
    expect(rows[0].skipsLeft).toBe(0)
    expect(rows[0].cells[0]).toEqual({ day: 1, kind: "skip", minutes: 0 })
    expect(rows[0].cells.slice(1).every((c) => c.kind === "hit" && c.minutes === 100)).toBe(true)
    expect(rows[1].state).toBe("current")
    expect(rows[1].cells[0]).toEqual({ day: 1, kind: "today", minutes: null })
    expect(rows[1].skipsLeft).toBe(1)
  })

  it("keeps the numbers of the attempt that is drawn when a setting is changed, and takes the new ones for a floor not reached", () => {
    let state = createFloorsState(SETTINGS, DAY0)
    state = setFloorSetting(state, 1, { target: 80, days: 21, skips: 2 })
    state = setFloorSetting(state, 3, { days: 30, skips: 4 })
    const rows = buildTower(state, LOOKS, DAY0).rows
    expect([rows[0].target, rows[0].days, rows[0].skips, rows[0].cells.length]).toEqual([60, 14, 1, 14])
    expect([rows[2].days, rows[2].skips, rows[2].skipsLeft, rows[2].cells.length]).toEqual([30, 4, 4, 30])
  })

  it("says what a screen reader hears for a day and for the skip dots", () => {
    expect(dayLabel({ day: 1, kind: "hit", minutes: 95 })).toBe("Day 1, hit, 95 minutes")
    expect(dayLabel({ day: 2, kind: "hit", minutes: 1 })).toBe("Day 2, hit, 1 minute")
    expect(dayLabel({ day: 3, kind: "skip", minutes: 12 })).toBe("Day 3, skipped")
    expect(dayLabel({ day: 4, kind: "today", minutes: null })).toBe("Day 4, today")
    expect(dayLabel({ day: 5, kind: "blank", minutes: null })).toBe("Day 5, to come")
    const rows = buildTower(createFloorsState(SETTINGS, DAY0), LOOKS, DAY0).rows
    expect(skipsLabel(rows[2])).toBe("2 of 2 skips left")
    expect(skipsLabel(rows[0])).toBe("1 of 1 skip left")
    expect(skipsLabel({ ...rows[0], skipsLeft: 0 })).toBe("0 of 1 skip left")
  })
})
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 1
FIND:
BEGIN TEXT
import { startFloors, type FloorsPorts } from "@/lib/floorsSync"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { pressMoveUpFrom, pressSkipToday, startFloors, type FloorsPorts } from "@/lib/floorsSync"
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 2
FIND:
BEGIN TEXT
// The tests of src/components/FloorsScreen.tsx (Packet 13D). The state is made by the real rules behind a fake database.
END TEXT
REPLACE WITH:
BEGIN TEXT
// The tests of src/components/FloorsScreen.tsx (Packet 13D, and a floor that opens in place: Packet 13E). The state is made by the real rules behind a fake database.
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 3
FIND:
BEGIN TEXT
    expect(container?.querySelector('[data-here="on"]')?.getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(container?.querySelector('[data-here="on"] .ab-floors-tap')?.getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 4
FIND:
BEGIN TEXT
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})

describe("FloorsScreen: a floor opens in place (Packet 13E)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  // the highest floor is drawn first, so floor 7 is the first row and floor 1 the last
  function rowOf(floor: number): Element {
    return all(".ab-floors-row")[7 - floor]
  }

  function tapOf(floor: number): HTMLButtonElement {
    return rowOf(floor).querySelector(".ab-floors-tap") as HTMLButtonElement
  }

  async function press(floor: number): Promise<void> {
    await act(async () => {
      tapOf(floor).click()
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  function openFloorsNow(): number[] {
    return all('.ab-floors-row[data-open="on"]').map((r) => 7 - all(".ab-floors-row").indexOf(r))
  }

  function dayTexts(floor: number): string[][] {
    return Array.from(rowOf(floor).querySelectorAll(".ab-floors-day")).map((d) => [d.querySelector("b")?.textContent ?? "", d.querySelector("small")?.textContent ?? ""])
  }

  it("opens nothing until a head is pressed, and every head is a button that says what it is", async () => {
    await startedAt(DAY0)
    await mount()
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
    expect(all(".ab-floors-tap")).toHaveLength(7)
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(Array<string>(7).fill("false"))
    expect(tapOf(7).getAttribute("aria-label")).toBe("Floor 7, The summit, 0 of 56 days")
    expect(tapOf(1).getAttribute("aria-label")).toBe("Floor 1, First step, you are here, 0 of 14 days")
  })

  it("opens a floor under its head with its name, Target, Days and skips, and squeezes the others", async () => {
    await startedAt(DAY0)
    await mount()
    await press(3)
    expect(openFloorsNow()).toEqual([3])
    expect(all(".ab-floors-panel")).toHaveLength(1)
    expect(rowOf(3).querySelector(".ab-floors-panel")).not.toBeNull()
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBe("on")
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "false", "false", "false", "true", "false", "false"])
    const panel = rowOf(3).querySelector(".ab-floors-panel") as HTMLElement
    expect(tapOf(3).getAttribute("aria-controls")).toBe(panel.id)
    expect(text(".ab-floors-pname")).toBe("Building heat")
    expect(Array.from(panel.querySelectorAll("dt")).map((e) => e.textContent)).toEqual(["Target", "Days", "Skips"])
    expect(Array.from(panel.querySelectorAll("dd")).slice(0, 2).map((e) => e.textContent)).toEqual(["120", "28"])
  })

  it("closes the open floor when another is pressed, and when the same one is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    await press(3)
    await press(6)
    expect(openFloorsNow()).toEqual([6])
    expect(all(".ab-floors-panel")).toHaveLength(1)
    await press(6)
    expect(openFloorsNow()).toEqual([])
    expect(all(".ab-floors-panel")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-tower")?.getAttribute("data-open")).toBeNull()
    expect(all(".ab-floors-tap").map((b) => b.getAttribute("aria-expanded"))).toEqual(Array<string>(7).fill("false"))
  })

  it("writes under each day its number, the minutes of a hit, SKIP for a skip, today's live number, and nothing for a day to come", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100.9, sessions: 1 }
    goTo("2026-03-02")
    expect((await pressSkipToday(ports)).kind).toBe("done")
    w.scores["2026-03-02"] = { minutes: 12, sessions: 1 }
    w.scores["2026-03-03"] = { minutes: 33.6, sessions: 1 }
    goTo("2026-03-03")
    await mount()
    await press(1)
    expect(dayTexts(1).slice(0, 5)).toEqual([
      ["1", "100"],
      ["2", "SKIP"],
      ["3", "33"],
      ["4", ""],
      ["5", ""],
    ])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")).toHaveLength(14)
    expect(Array.from(rowOf(1).querySelectorAll(".ab-floors-day")).slice(0, 4).map((d) => d.getAttribute("data-kind"))).toEqual(["hit", "skip", "today", "blank"])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")[0].getAttribute("aria-label")).toBe("Day 1, hit, 100 minutes")
  })

  it("keeps an open floor open when the live score is read again, and updates today's number in it", async () => {
    await startedAt(DAY0)
    w.scores[DAY0] = { minutes: 20, sessions: 1 }
    await mount()
    await press(1)
    expect(dayTexts(1)[0]).toEqual(["1", "20"])
    w.scores[DAY0] = { minutes: 45.5, sessions: 1 }
    await settle(LIVE_SCORE_MS)
    expect(openFloorsNow()).toEqual([1])
    expect(dayTexts(1)[0]).toEqual(["1", "45"])
  })

  it("shows a dash for today in an open floor when the live score cannot be read", async () => {
    await startedAt(DAY0)
    ports = { ...ports, dayScore: async () => Promise.reject(new Error("no score")) }
    await mount()
    await press(1)
    expect(dayTexts(1)[0]).toEqual(["1", "–"])
  })

  it("lights the skip dots by the skips left: a used skip is an empty ring", async () => {
    await startedAt(DAY0)
    w.scores["2026-03-01"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-02")
    await pressSkipToday(ports)
    w.scores["2026-03-02"] = { minutes: 5, sessions: 1 }
    goTo("2026-03-03")
    await mount()
    await press(1)
    const used = Array.from(rowOf(1).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))
    expect(used).toEqual([null])
    expect(rowOf(1).querySelector(".ab-floors-dots")?.getAttribute("aria-label")).toBe("0 of 1 skip left")
    await press(3)
    expect(Array.from(rowOf(3).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on", "on"])
    expect(rowOf(3).querySelector(".ab-floors-dots")?.getAttribute("aria-label")).toBe("2 of 2 skips left")
  })

  it("lights the shaft of the open floor up to the floor you are on, and not above it", async () => {
    await startedAt(DAY0)
    await mount()
    await press(1)
    expect(rowOf(1).querySelector(".ab-floors-panel .ab-floors-shaft")?.getAttribute("data-lit")).toBe("on")
    await press(5)
    expect(rowOf(5).querySelector(".ab-floors-panel .ab-floors-shaft")?.getAttribute("data-lit")).toBeNull()
  })

  it("keeps the car in the head of its own floor, whichever floor is open", async () => {
    await startedAt(DAY0)
    await mount()
    for (const floor of [5, 1, 7]) {
      await press(floor)
      expect(all(".ab-floors-car")).toHaveLength(1)
      expect(tapOf(1).querySelector(".ab-floors-car")).not.toBeNull()
      await press(floor)
    }
  })

  it("shows a cleared floor with the attempt that cleared it, and the floor above it with today first", async () => {
    await startedAt(DAY0)
    for (let i = 0; i < 14; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes: 100, sessions: 1 }
    goTo("2026-03-15")
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await mount()
    expect(text(".ab-floors-num")).toBe("02")
    await press(1)
    expect(dayTexts(1)).toEqual(Array.from({ length: 14 }, (_, i) => [String(i + 1), "100"]))
    expect(Array.from(rowOf(1).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on"])
    await press(2)
    expect(openFloorsNow()).toEqual([2])
    expect(rowOf(2).querySelectorAll(".ab-floors-day")[0].getAttribute("data-kind")).toBe("today")
    expect(rowOf(2).querySelectorAll(".ab-floors-day")).toHaveLength(21)
  })

  it("keeps an open floor open when a later reading is lost, and says so in one line", async () => {
    await startedAt(DAY0)
    await mount()
    await press(4)
    w.down = new FloorsError("NO_CONNECTION")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(openFloorsNow()).toEqual([4])
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})
END TEXT

## STEP 2: Edit the three documents
Same rules as Step 1.

### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
Nothing opens, moves or is pressed yet except START FLOORS (no skip, no Move Up, no away sheet: Packets 13E to 13H) |
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13E a floor opens in place when its head is pressed (its Target, Days, skip dots and days; the other floors squeeze and the car stays on its floor). Nothing else is pressed yet except START FLOORS (no skip, no Move Up, no away sheet: Packets 13F to 13H) |
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
the floor number as two digits, the head line, how many of today's minutes are shown (whole minutes, rounded down), how full today's window is, and what a screen reader hears. Pure functions:
END TEXT
REPLACE WITH:
BEGIN TEXT
the days of a floor one by one for an opened floor (number, kind, and the final score of a hit or skip day in whole minutes), its skips (how many the attempt has and how many are left), the floor number as two digits, the head line, how many of today's minutes are shown (whole minutes, rounded down), how full today's window is, and what a screen reader hears for a floor, a day and the skip dots. Pure functions:
END TEXT

### EDIT CODE_MAP.md 3
FIND:
BEGIN TEXT
| the words of headLine and rowLabel; never a rule (the rules are AB:FLOORS.RULES) |
END TEXT
REPLACE WITH:
BEGIN TEXT
| the words of headLine, rowLabel, dayLabel and skipsLabel; never a rule (the rules are AB:FLOORS.RULES) |
END TEXT

### EDIT CODE_MAP.md 4
FIND:
BEGIN TEXT
The only motion: the bar under the score slides (transform) and today's window glows (opacity); reduced motion turns both off |
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13E the head of every floor is a button: pressing it opens that floor in place under its head (its name, Target, Days, skip dots, lit for the skips left, and its days in rows of 7 with each day's number and score), closes the floor that was open, and pressing it again closes it; while one is open the other floors squeeze to a shorter head and the car stays in the head of its own floor. Which floor is open is the only thing the screen remembers (it is not in the database and is not kept when the screen is left). The motion: the bar under the score slides (transform), today's window glows (opacity), an opened floor fades in and rises a few pixels (transform and opacity) and the heads change height by 20 px (the one thing that is not transform or opacity); reduced motion turns all of it off |
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
the kinds of a window (hit, skip, today, blank) or the fields of TowerRow and TowerHead in floorsView.ts; the data attributes (data-kind, data-state, data-here, data-lit, data-status) or the variables --ab-floors-c and --ab-floors-p, which the markup and floors.css both write;
END TEXT
REPLACE WITH:
BEGIN TEXT
the kinds of a window (hit, skip, today, blank), the fields of TowerRow (cells, skips, skipsLeft) and TowerHead or DayCell in floorsView.ts; the data attributes (data-kind, data-state, data-here, data-lit, data-status, data-open, data-on) or the variables --ab-floors-c and --ab-floors-p, which the markup and floors.css both write; the height of a head (64 px, 44 px while a floor is open) that floors.css gives to .ab-floors-tap;
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function buildTower(state: FloorsState, looks: FloorLook[], today: string): TowerView {`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function buildTower(state: FloorsState, looks: FloorLook[], today: string): TowerView {`
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function dayLabel(cell: DayCell): string {`
END TEXT

### EDIT CONNECTIONS.md 3
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = data-kind={kind}`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = data-kind={kind}`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => setOpen(isOpen ? null : row.floor)}`
END TEXT

### EDIT CONNECTIONS.md 4
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = --ab-floors-p: 0;`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = --ab-floors-p: 0;`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-tower[data-open="on"] .ab-floors-tap {`
END TEXT

### EDIT CONNECTIONS.md 5
FIND:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("shows the start step, and does not start Floors by itself", async () => {`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("shows the start step, and does not start Floors by itself", async () => {`
- Anchor: `src/components/FloorsScreen.test.tsx = it("closes the open floor when another is pressed, and when the same one is pressed again", async () => {`
END TEXT

### EDIT CONNECTIONS.md 6
FIND:
BEGIN TEXT
and a score with a bar that follows the Pro Timer's day number. The checker does not see how it looks.
END TEXT
REPLACE WITH:
BEGIN TEXT
and a score with a bar that follows the Pro Timer's day number. Then press the head of a floor on both: the floor opens under its head with its Target, Days, skip dots and days in rows of 7, the other heads get shorter, the car stays on its own floor, and pressing the head again (or another head) closes it. The checker does not see how it looks.
END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
NOT seen on a real phone, in Safari or in Firefox.

## Next
- Packet 13E: a floor opens in place (the other floors squeeze, the car follows); then 13F (SKIP TODAY and the settings), 13G (the away sheet), 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md.
END TEXT
REPLACE WITH:
BEGIN TEXT
NOT seen on a real phone, in Safari or in Firefox.
- Packet 13E: a floor opens in place (src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css and their two test files; SignedInStub.tsx one comment, CODE_MAP.md AB:FLOORS.VIEW and AB:FLOORS.SCREEN, CONNECTIONS.md C106 with four anchors more). The head of every floor is now a button: pressing it opens that floor under its head (its name, Target, Days, the skip dots lit for the skips left, and its days one by one in rows of 7 with each day's number and score), closes the floor that was open, and pressing it again closes it. While one is open the other floors squeeze to a shorter head (44 px, the open one keeps 64) and the car stays in the head of its own floor. Which floor is open is the only thing the screen remembers. Nothing is pressed that changes Floors: no skip, no Move Up, no settings, no away sheet. The planner looked at it in headless Chromium (four states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll. NOT seen on a real phone, in Safari or in Firefox.

## Next
- Packet 13F (SKIP TODAY and the settings), then 13G (the away sheet), 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md.
END TEXT

## STEP 3: Check that the nine files are exactly right
Run this ONE command (it prints one line per file: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("src/lib/floorsView.ts","src/components/FloorsScreen.tsx","src/floors.css","src/components/SignedInStub.tsx","src/lib/floorsView.test.ts","src/components/FloorsScreen.test.tsx","CODE_MAP.md","CONNECTIONS.md","PROGRESS.md")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these nine lines:
```
src/lib/floorsView.ts a148180c50b5fcb1768bd1c06e2438000a67ee765652dab7cb0ac461b1d9467b
src/components/FloorsScreen.tsx 61693745831866e2a66fae693d497b3d701e80886138928087e08e25f36b354c
src/floors.css 614c5db04ba2317158c822afa7bca333f7543488ffa578eb21bcbde7b921c816
src/components/SignedInStub.tsx 86b99d46d6fee930da9596e5e1e1e549e85b8fe271610dd70e1d096f6e15aa3e
src/lib/floorsView.test.ts 28faf0faef9ac81afc70a1069dac4b5eb105c15e01975e478e9348865e6fc88c
src/components/FloorsScreen.test.tsx a143cfde7f0f4db9ae19354284e6eb70d7c21f196e5a6c6ac3ab4b5233162011
CODE_MAP.md b114fd140189169cb5f58b9e311cc4dd3605f4b4dfc038f252234c81825a250e
CONNECTIONS.md 47ef9d0b0bbcc81b1675da38892602cf714e4177077084bb0041c2ea7722f257
PROGRESS.md 11ca918cea288ca48c339b6499e82f6a85c9f1fbdf2c699b9ac0b36832b024e7
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: floorsView.ts 205, FloorsScreen.tsx 230, floors.css 503, SignedInStub.tsx 96, floorsView.test.ts 308, FloorsScreen.test.tsx 412, CODE_MAP.md 183, CONNECTIONS.md 1791, PROGRESS.md 162.)

## STEP 4: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1031 anchors, 495 classes, 145 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4088 passed (4088)`.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add src/lib/floorsView.ts src/components/FloorsScreen.tsx src/floors.css src/components/SignedInStub.tsx src/lib/floorsView.test.ts src/components/FloorsScreen.test.tsx CODE_MAP.md CONNECTIONS.md PROGRESS.md`
   If `packets/PACKET_13E_FLOOR_OPENS_IN_PLACE.md` exists in the project, also add it by name.
7. `git commit -m "13E: a floor opens in place (press the head of a floor: its Target, Days, skip dots and days open under it; the other floors squeeze and the car stays on its floor)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The nine fingerprint lines of Step 3 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the same untracked files as in Step 0; `packets/PACKET_13E_FLOOR_OPENS_IN_PLACE.md` is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13E`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (a try-out; nothing to run in Supabase)
**Read this first: the tower can only be seen after START FLOORS, and pressing it is real.** If you pressed it already (Part 2 of Packet 13D), skip this paragraph. If not: START FLOORS is the first call of `floors_start` in your Supabase project; day 1 is then TODAY, and every day from then on is judged by the rules. Nothing in the app can reset Floors (Packet 13B, decision 5). So press it only on the day you want Floors to begin. The planner's screenshots (in the checkpoint zip, folder `lab_13E/shots`) show floors opened in four states, so you can judge the look without pressing it.
1. `git pull`, `npm install`, `npm run dev`. Sign in, Menu, **Floors** (`#floors`).
2. Press the head of any floor (the row with its big number and its windows). It must open under its head: the floor's name in its colour, three small facts (TARGET, DAYS, SKIPS with round dots), and one square for every day of the floor in rows of 7, each with its number. The other six heads must get shorter at the same time (they squeeze), and the small car must stay on the head of the floor you are on, not move.
3. Look at the days of the floor you are on: a day that was a hit shows its minutes under its number and is filled with the floor's colour; a skipped day shows SKIP; today shows the live number (the same as at the top, refreshed every minute) with a white outline; days that have not come are dark and empty. A skip dot is filled for every skip you still have and is an empty ring for a skip you used.
4. Press the same head again: the floor closes and all heads are tall again. Press another head while one is open: the first closes and the second opens. Press the head of a floor you have not reached: its days are all dark, its skip dots all filled. Leave the screen and come back: nothing is open (that is correct).
5. Do it on your PHONE (`npm run dev -- --host`, same Wi-Fi) and on the laptop. Judge: that the days fit in rows of 7 without being cut, that the figures under the days are readable, that the heads are easy to hit with a thumb, that the tint of a pressed head goes away when you lift the finger, and that the Menu button does not cover anything.
6. Still nothing here changes Floors (no skip, no Move Up, no settings): that is correct for this packet.

## WHAT THIS ADDS (for the planner and later packets)
- `src/lib/floorsView.ts` (AB:FLOORS.VIEW): every row of the tower now also has `cells` (one per day: its number, its kind, and the final score in whole minutes of a hit or skip day), `skips` (Skips per attempt of the attempt that is drawn) and `skipsLeft`; and the words `dayLabel` and `skipsLabel` for a screen reader. They come from the rules' own counts. A skip pressed today and not closed yet is not counted as used.
- `src/components/FloorsScreen.tsx` and `src/floors.css` (AB:FLOORS.SCREEN): the head of each floor is a button (`.ab-floors-tap`, with the label that the row had before and `aria-expanded`), the opened floor is `.ab-floors-panel` under it, and `data-open="on"` is on the row and on the tower while a floor is open. `cells`, `skips` and `skipsLeft` are what Packet 13F (SKIP TODAY and the settings) will read.
- `CONNECTIONS.md` C106 has four anchors more and a longer check by hand. `CODE_MAP.md` and `PROGRESS.md` say what 13E added.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **One floor open at a time**, none open at first, and the open floor is not kept when the screen is left. The planner chose this because DECISIONS_FLOORS.md section 6 says the other floors squeeze, which needs one that is open.
2. **What an opened floor shows:** its name (from the database), Target, Days, Skips as dots, and its days. For the floor you are on these are the numbers of the attempt you are climbing (they were copied when it started, F9); for a cleared floor the attempt that cleared it; for a floor not reached the current settings. The Target is shown in minutes, as the settings are.
3. **Skip dots:** one dot for each skip of the attempt that is drawn, filled for the skips left and an empty ring for a skip used. A skip pressed today is not counted as used until its day closes as a skip (F4 and P2: it can still close as a hit).
4. **The days:** in rows of 7, as the tower; each shows its number and under it the final score in whole minutes rounded down for a hit, SKIP for a skip, today's live number (or a dash while it cannot be read) for today, and nothing for a day to come. A skipped day shows SKIP and not its minutes. No day is ever red (a miss ends the attempt and is never drawn).
5. **Squeeze:** while a floor is open the other heads are 44 px high instead of 64, and the open one keeps 64. The car does not move: it is in the head of its own floor, so "the car follows" means it goes with its floor.
6. **Words.** The visible words are Target, Days and Skips (the locked words of DECISIONS_FLOORS.md section 5, drawn in capitals by the style sheet) and SKIP (the locked word of section 7). New are only the words a screen reader hears: "Day 3, hit, 95 minutes", "Day 2, skipped", "Day 4, today", "Day 5, to come", "1 of 2 skips left" and "Days of floor 3". Please say ok or give other words (each is in `floorsView.ts` or `FloorsScreen.tsx`).
7. **Motion.** An opened floor fades in and rises 6 px in 0.26 s (transform and opacity); the heads change height in 0.22 s. The height is the one motion that is not transform or opacity (seven buttons, once per press): the planner chose it because the floors below must move up and down with the heads, which a transform does not do. Reduced motion turns all of it off.
8. **Touch.** A tint under the finger only for a device that really hovers (`@media (hover: hover)`), and a short one while a head is pressed. The planner chose this because a touch screen keeps "hover" after a tap, so a head would keep its tint when the finger is lifted.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a fresh clone of learn-12B2 at 8c84b5f: the four checks of Step 4 (numbers above), a run of the whole `npx vitest run` (`Test Files  97 passed (97)`, `Tests  4088 passed (4088)`), and `npx oxlint` (0 errors, 30 warnings, the same 30 as before this packet). 18 tests are new (7 for the view, 11 for the screen); one test of 13D was changed (the label is now on the head button).
- The new tests were checked by breaking the code on purpose, four ways: the skips left ignoring used skips, a second press not closing the floor, the shaft of the opened floor always lit, and the minutes of a day rounded instead of rounded down. Each was caught by at least one test, and the code was put back.
- Looked at in a real browser (headless Chromium 158 through Playwright, a throwaway page that is NOT in the repository, with the stand-in database): four states (day 1, mid-climb on floor 3 with a skip used, a floor waiting for Move Up, the summit), a floor opened and closed in each, at 390 x 844 (touch, 2x) and 1280 x 800. No sideways scroll, no console error or warning, the car inside its head every time, the heads 44 px and 64 px as written, and the screenshots were looked at. They are in the checkpoint zip.
- NOT tested: a real phone, Safari, Firefox; the real Supabase; reduced motion in a browser (the rule is in the CSS and was read, not run); the PowerShell commands of this packet (the fingerprints were worked out in the sandbox with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text); pushing (the planner cannot push to your repository).
