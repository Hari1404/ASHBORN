# PACKET 13G: THE AWAY SHEET (the days that closed while you were not looking: the dates, one row per day with a split-flap HIT, SKIP or MISS, and OK)

**Run Packet 13F first.** This packet edits the files exactly as 13F leaves them.

Paste this one line into the agent: Execute packets/PACKET_13G_AWAY_SHEET.md exactly as written. Do not decide anything.

Kind: build. No SQL, no new package, no new file, no change in Supabase. Written by the planner on 2026-12-12, before 13F was run (the owner asked for it). Part 1 is done by the agent (ten edited files, a commit). Part 2 is a try-out by the owner.

Start: branch `learn-12B2`, newest commit Packet 13F.

Already tried by the planner: a fresh clone of learn-12B2 at 4148995, Packet 13F applied by its own script, then this packet applied by the same script (34 edits, ten fingerprints matched). Then `node scripts/check-tags.mjs` printed `TAGS OK` and `CONNECTIONS OK`, `npx tsc -b` was clean, `npm test` printed `Test Files  97 passed (97)` and `Tests  4134 passed (4134)` (after 13F: 4119), and `npm run build` passed.

## GOAL
The away sheet of DECISIONS_FLOORS.md section 6, on the Floors screen (#floors).
- It shows when a reading closed a miss, or two or more judged days (P3; the rule `showAwaySheet` already says so).
- Heading: the dates, for example DEC 7 – DEC 9. One row per judged day, oldest first, with a split-flap HIT, SKIP or MISS. One button: OK.
- A sheet from the bottom on a phone, a dialog on a laptop.
- No CORRECT A DAY (blocked: the app cannot add or fix a session, P1). No new word.
It also fixes a fault that would have hidden the sheet: the app runs under React StrictMode, so `npm run dev` reads twice when the screen opens. The first reading closed the days, was dropped as the older answer, and the second found nothing left. Now a reading that comes by itself (screen opening, page coming back, midnight) joins the one under way.

## RULES FOR THE AGENT (read first)
- Make NO new file. Edit ONLY the seven source and test files and the three documents named below.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors. Decide nothing. Copy the texts exactly.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit message starts with `13F:`; every line of `git status --short` starts with `??`, except that the one line ` M DECISIONS_DAY_SCORE.md` is also allowed. Anything else: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output.
Then run this ONE command:
```
foreach ($f in @("src/lib/useFloors.ts","src/lib/floorsView.ts","src/components/FloorsScreen.tsx","src/floors.css","src/lib/floorsView.test.ts","src/components/FloorsScreen.test.tsx","src/lib/useFloors.hook.test.ts","CODE_MAP.md","CONNECTIONS.md","PROGRESS.md")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these ten lines (the files as 13F left them). If any differs: STOP and report the raw output.
```
src/lib/useFloors.ts 5109ef42b591ae7c0dbde525562dfee1ff16659556a1917f5e1c90ec859700c5
src/lib/floorsView.ts fc72577586314a5a6ef4a710bea1b9100ee50579102516bdcfae2fd18f190c40
src/components/FloorsScreen.tsx 1c3e7551e575ca0f93e2c0adac6e346fceffdc4f113c117d18ed49fc27f9f6c0
src/floors.css 4a0c89a0a336f82d2e94ad1dd66627f9a64f5bd48607040c2d818aff8cba67c4
src/lib/floorsView.test.ts ce4b8b98c55be56b7da45e7e1e45854b63be8a9f422aa2883740c2c820a0dee0
src/components/FloorsScreen.test.tsx 1a5cff9a2f0539d33b9a1b9fad51f1164d76924cb0933fcce1e563181058df4d
src/lib/useFloors.hook.test.ts b2310f4e96f540550880b94aeb232fe80fdc4374c8c63598773e171feb97315e
CODE_MAP.md 0583d05b4e030ffa8a62005f42500a627351698babb6b9eae40463c2f7dda549
CONNECTIONS.md ab98ce4227bb3b7fc2272e858170f68d937c477815a77ccd0de764f77886a6e5
PROGRESS.md 0e1e1db69142b04a202c09f186dc83faa480ef451190edd26ffb067e2bfae6e2
```

## STEP 1: Edit the four source files and the three test files
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT src/lib/useFloors.ts 1
FIND:
BEGIN TEXT
// skipBlocked is the answer of the rules for today, and the buttons give back what floorsSync.ts answered.
// Without a connection the status is "offline" and nothing is changed. Any other error is the status "problem" with its name in problem.
END TEXT
REPLACE WITH:
BEGIN TEXT
// skipBlocked is the answer of the rules for today, and the buttons give back what floorsSync.ts answered.
// The readings that come by themselves (the screen opening, the page coming back, midnight) join a reading that is under way (Packet 13G). Two at once would both try to close the days: the second would find
// nothing left, and the days of the first, dropped as the older answer, would never reach the away sheet (React StrictMode opens a screen twice). refresh() always starts a new reading.
// Without a connection the status is "offline" and nothing is changed. Any other error is the status "problem" with its name in problem.
END TEXT

### EDIT src/lib/useFloors.ts 2
FIND:
BEGIN TEXT
  const todayRef = useRef<string | null>(null)

END TEXT
REPLACE WITH:
BEGIN TEXT
  const todayRef = useRef<string | null>(null)
  // the reading that is under way, or null
  const reading = useRef<Promise<Opened> | null>(null)

END TEXT

### EDIT src/lib/useFloors.ts 3
FIND:
BEGIN TEXT

  const refresh = useCallback(async () => {
    await run(() => openFloors(ports), show)
  }, [ports, run, show])

END TEXT
REPLACE WITH:
BEGIN TEXT

  const read = useCallback(() => {
    const answer = openFloors(ports)
    reading.current = answer
    const over = () => {
      if (reading.current === answer) reading.current = null
    }
    void answer.then(over, over)
    return answer
  }, [ports])

  const refresh = useCallback(async () => {
    await run(read, show)
  }, [read, run, show])

  // a reading that comes by itself: it takes the answer of the one under way, when there is one
  const readByItself = useCallback(async () => {
    await run(() => reading.current ?? read(), show)
  }, [read, run, show])

END TEXT

### EDIT src/lib/useFloors.ts 4
FIND:
BEGIN TEXT
    alive.current = true
    void refresh()
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") void refresh()
    }
END TEXT
REPLACE WITH:
BEGIN TEXT
    alive.current = true
    void readByItself()
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") void readByItself()
    }
END TEXT

### EDIT src/lib/useFloors.ts 5
FIND:
BEGIN TEXT
      try {
        if (todayRef.current !== null && floorsToday(ports.nowMs(), ports.timeZone()) !== todayRef.current) void refresh()
      } catch {
END TEXT
REPLACE WITH:
BEGIN TEXT
      try {
        if (todayRef.current !== null && floorsToday(ports.nowMs(), ports.timeZone()) !== todayRef.current) void readByItself()
      } catch {
END TEXT

### EDIT src/lib/useFloors.ts 6
FIND:
BEGIN TEXT
    }
  }, [ports, refresh])

END TEXT
REPLACE WITH:
BEGIN TEXT
    }
  }, [ports, readByItself])

END TEXT

### EDIT src/lib/floorsView.ts 1
FIND:
BEGIN TEXT
// whether a skip is allowed is skipBlock in floorsRules.ts, and what a setting does to an attempt is F9 (it never touches an attempt that has started).
// See CONNECTIONS.md C106.
END TEXT
REPLACE WITH:
BEGIN TEXT
// whether a skip is allowed is skipBlock in floorsRules.ts, and what a setting does to an attempt is F9 (it never touches an attempt that has started).
// Since Packet 13G it also makes the away sheet from the days that a reading closed: one row for every judged day (awayRows), the dates of the heading (awayHeading), and what stays on the
// sheet until OK is pressed (keepAway). Whether there is a sheet at all is showAwaySheet in floorsRules.ts (P3), as the hook gives it.
// See CONNECTIONS.md C106.
END TEXT

### EDIT src/lib/floorsView.ts 2
FIND:
BEGIN TEXT
}
// AB:FLOORS.VIEW:END
END TEXT
REPLACE WITH:
BEGIN TEXT
}

// ---- The away sheet (Packet 13G) ----
// A day that waited for Move Up, or came after the summit, is not judged: it has no row and no date in the heading.
export type AwayStatus = "hit" | "skip" | "miss"
export type AwayRow = { date: string; label: string; floor: number; status: AwayStatus; word: "HIT" | "SKIP" | "MISS" }

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
const AWAY_WORDS = { hit: "HIT", skip: "SKIP", miss: "MISS" } as const

// "2026-12-07" is DEC 7. Only the text is read: no Date is made, so no time zone can move the day.
export function shortDate(day: string): string {
  return MONTHS[Number(day.slice(5, 7)) - 1] + " " + String(Number(day.slice(8, 10)))
}

// oldest first, as the days are given
export function awayRows(days: DayResult[]): AwayRow[] {
  return days.flatMap((r) =>
    r.status === "not_judged" ? [] : [{ date: r.date, label: shortDate(r.date), floor: r.floor, status: r.status, word: AWAY_WORDS[r.status] }],
  )
}

// DEC 7 – DEC 9, or DEC 7 for one day (DECISIONS_FLOORS.md section 7)
export function awayHeading(rows: AwayRow[]): string {
  const first = rows[0]
  const last = rows[rows.length - 1]
  if (first === undefined || last === undefined) return ""
  return first === last ? first.label : first.label + " – " + last.label
}

// seen: the closed days of the hook that were looked at last. days: what is on the sheet. open: OK was not pressed yet.
// The hook keeps only the newest reading that closed a day, so without this a midnight with the sheet still up would take the unread days away.
export type AwayMemory = { seen: DayResult[] | null; days: DayResult[]; open: boolean }

export const NO_AWAY: AwayMemory = { seen: null, days: [], open: false }

// Gives the same object back when there is nothing new.
export function keepAway(memory: AwayMemory, closed: DayResult[], showAway: boolean): AwayMemory {
  if (closed === memory.seen) return memory
  const judged = closed.filter((r) => r.status !== "not_judged")
  if (memory.open) {
    const have = new Set(memory.days.map((r) => r.date))
    return { seen: closed, days: [...memory.days, ...judged.filter((r) => !have.has(r.date))], open: true }
  }
  if (showAway && judged.length > 0) return { seen: closed, days: judged, open: true }
  return { ...memory, seen: closed }
}
// AB:FLOORS.VIEW:END
END TEXT

### EDIT src/components/FloorsScreen.tsx 1
FIND:
BEGIN TEXT
import { useEffect, useState, type CSSProperties } from "react"
import type { FloorSetting } from "@/lib/floorsRules"
import {
  buildTower,
END TEXT
REPLACE WITH:
BEGIN TEXT
import { useEffect, useRef, useState, type CSSProperties } from "react"
import SplitFlapText from "@/components/SplitFlapText"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import type { FloorLook } from "@/lib/floorsApi"
import type { FloorSetting } from "@/lib/floorsRules"
import {
  awayHeading,
  awayRows,
  buildTower,
END TEXT

### EDIT src/components/FloorsScreen.tsx 2
FIND:
BEGIN TEXT
  headLine,
  rowLabel,
END TEXT
REPLACE WITH:
BEGIN TEXT
  headLine,
  keepAway,
  NO_AWAY,
  rowLabel,
END TEXT

### EDIT src/components/FloorsScreen.tsx 3
FIND:
BEGIN TEXT
  todayFraction,
  type DayCell,
END TEXT
REPLACE WITH:
BEGIN TEXT
  todayFraction,
  type AwayMemory,
  type AwayRow,
  type DayCell,
END TEXT

### EDIT src/components/FloorsScreen.tsx 4
FIND:
BEGIN TEXT
// is shut, and it is not drawn while a floor waits for Move Up or after the summit), and an opened floor has a settings button: it shows Target, Days and Skips of that floor as numbers to change, and the
// note that a change starts with the next attempt. Which floor is being changed is the second thing this screen remembers (its numbers are kept only while it is open). Still nothing else: no Move Up,
// no away sheet (Packets 13G and 13H). What a press does is the hook's (skip, setSetting); the rules decide whether a skip is allowed (skipBlocked) and the database guards the numbers.
// The state comes from useFloors (the FLOORS.HOOK row of CODE_MAP.md); what is drawn is worked out in src/lib/floorsView.ts (the FLOORS.VIEW row). Nothing here judges a day.
END TEXT
REPLACE WITH:
BEGIN TEXT
// is shut, and it is not drawn while a floor waits for Move Up or after the summit), and an opened floor has a settings button: it shows Target, Days and Skips of that floor as numbers to change, and the
// note that a change starts with the next attempt. Which floor is being changed is the second thing this screen remembers (its numbers are kept only while it is open). Since Packet 13G the away sheet
// comes up when a reading closed a miss or two days or more (P3): the dates, one row per judged day with a split-flap HIT, SKIP or MISS, and OK. It is a sheet from the bottom on a phone and a dialog on
// a laptop. Its days are the third thing this screen remembers (until OK; they are not in the database, so a reload before OK loses the sheet). Still nothing else: no Move Up (Packet 13H).
// What a press does is the hook's (skip, setSetting); the rules decide whether a skip is allowed (skipBlocked) and the database guards the numbers.
// The state comes from useFloors (the FLOORS.HOOK row of CODE_MAP.md); what is drawn is worked out in src/lib/floorsView.ts (the FLOORS.VIEW row). Nothing here judges a day.
END TEXT

### EDIT src/components/FloorsScreen.tsx 5
FIND:
BEGIN TEXT

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT
REPLACE WITH:
BEGIN TEXT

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

export default function FloorsScreen({ ports = realPorts }: { ports?: FloorsPorts }) {
END TEXT

### EDIT src/components/FloorsScreen.tsx 6
FIND:
BEGIN TEXT
  const [editing, setEditing] = useState<number | null>(null)

END TEXT
REPLACE WITH:
BEGIN TEXT
  const [editing, setEditing] = useState<number | null>(null)
  const [away, setAway] = useState<AwayMemory>(NO_AWAY)
  // React's way to follow a value while drawing: keepAway gives the same object when there is nothing new, so this settles at once
  const kept = keepAway(away, floors.closed, floors.showAway)
  if (kept !== away) setAway(kept)

END TEXT

### EDIT src/components/FloorsScreen.tsx 7
FIND:
BEGIN TEXT
    const settings = floors.state.settings
    return (
END TEXT
REPLACE WITH:
BEGIN TEXT
    const settings = floors.state.settings
    const awayDays = awayRows(away.days)
    return (
END TEXT

### EDIT src/components/FloorsScreen.tsx 8
FIND:
BEGIN TEXT
          {lost ? <p className="ab-floors-line">{floors.status === "offline" ? "No connection. This is the last reading." : "Floors could not be read. This is the last reading."}</p> : null}
        </div>
      </main>
    )
END TEXT
REPLACE WITH:
BEGIN TEXT
          {lost ? <p className="ab-floors-line">{floors.status === "offline" ? "No connection. This is the last reading." : "Floors could not be read. This is the last reading."}</p> : null}
        </div>
        {awayDays.length > 0 ? <AwaySheet open={away.open} rows={awayDays} looks={floors.looks} onOk={() => setAway((old) => ({ ...old, open: false }))} /> : null}
      </main>
    )
END TEXT

### EDIT src/floors.css 1
FIND:
BEGIN TEXT
   Since Packet 13F: the button SKIP TODAY under today's score (a pressed skip is the floor colour in a frame, as a skipped day is, with no new word), a settings button in the head of an opened floor
   and the three numbers of that floor under it. A press tints a button for a moment; nothing else moves. */
.ab-floors {
END TEXT
REPLACE WITH:
BEGIN TEXT
   Since Packet 13F: the button SKIP TODAY under today's score (a pressed skip is the floor colour in a frame, as a skipped day is, with no new word), a settings button in the head of an opened floor
   and the three numbers of that floor under it. A press tints a button for a moment; nothing else moves.
   Since Packet 13G: the away sheet (.ab-floors-away). It is drawn at the end of the page, outside .ab-floors, so it has its own values of the variables it uses. Its boards flip once. */
.ab-floors {
END TEXT

### EDIT src/floors.css 2
FIND:
BEGIN TEXT

@media (prefers-reduced-motion: reduce) {
  .ab-floors-win[data-kind="today"]::after {
END TEXT
REPLACE WITH:
BEGIN TEXT

.ab-floors-away {
  --ab-floors-line: rgba(255, 255, 255, 0.12);
  --ab-floors-ink2: rgba(255, 255, 255, 0.64);
  --ab-floors-ease: cubic-bezier(0.23, 1, 0.32, 1);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0;
  max-height: 85dvh;
  padding: 24px 20px calc(20px + env(safe-area-inset-bottom, 0px));
  border: 1px solid var(--ab-floors-line);
  background: #0a0a0a;
  color: #f2f2f2;
  font-family: "Geist Mono Variable", ui-monospace, Menlo, Consolas, monospace;
}

/* On a phone it comes from the bottom, no wider than the column of the screen. */
.ab-floors-away[data-side="bottom"] {
  max-width: 520px;
  margin: 0 auto;
  border-bottom: 0;
  border-radius: 18px 18px 0 0;
}

/* The colour is written here: the title of the Sheet brings the dark text colour of the light theme with it. */
.ab-floors-away-title {
  margin: 0 0 14px;
  color: #f2f2f2;
  font: 800 24px/1.2 "Syne Variable", system-ui, sans-serif;
  letter-spacing: -0.02em;
}

/* Only the list scrolls after a long gap: the dates and OK stay on the screen. */
.ab-floors-away-list {
  flex: 0 1 auto;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}

.ab-floors-away-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 0;
  border-top: 1px solid var(--ab-floors-line);
}

.ab-floors-away-date {
  font-size: 13px;
  letter-spacing: 0.14em;
  color: var(--ab-floors-ink2);
  font-variant-numeric: tabular-nums;
}

/* As wide as four boards, so that HIT starts where SKIP and MISS start. */
.ab-floors-away-word {
  flex: none;
  width: 72px;
}

.ab-floors-away-ok {
  flex: none;
  align-self: center;
  margin-top: 18px;
}

@media (prefers-reduced-motion: reduce) {
  .ab-floors-away {
    animation: none;
    transition: none;
  }
  .ab-floors-win[data-kind="today"]::after {
END TEXT

### EDIT src/lib/floorsView.test.ts 1
FIND:
BEGIN TEXT
import { describe, expect, it } from "vitest"
import {
END TEXT
REPLACE WITH:
BEGIN TEXT
import { describe, expect, it } from "vitest"
import type { DayResult } from "./floorsRules"
import {
END TEXT

### EDIT src/lib/floorsView.test.ts 2
FIND:
BEGIN TEXT
  SETTING_NOTE,
  TARGET_MAX,
  buildTower,
END TEXT
REPLACE WITH:
BEGIN TEXT
  SETTING_NOTE,
  NO_AWAY,
  TARGET_MAX,
  awayHeading,
  awayRows,
  buildTower,
END TEXT

### EDIT src/lib/floorsView.test.ts 3
FIND:
BEGIN TEXT
  headLine,
  rowLabel,
  shownMinutes,
END TEXT
REPLACE WITH:
BEGIN TEXT
  headLine,
  keepAway,
  rowLabel,
  shortDate,
  shownMinutes,
END TEXT

### EDIT src/lib/floorsView.test.ts 4
FIND:
BEGIN TEXT
    expect(checkDraft({ target: "1440", days: "365", skips: "364" }, SAVED).values).toEqual({ target: 1440, days: 365, skips: 364 })
  })
})


END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(checkDraft({ target: "1440", days: "365", skips: "364" }, SAVED).values).toEqual({ target: 1440, days: 365, skips: 364 })
  })
})

describe("the away sheet (Packet 13G)", () => {
  const day = (date: string, status: DayResult["status"]): DayResult => ({ date, score: 0, sessions: 0, formulaVersion: 2, status, floor: 1, attemptId: 1 })

  it("writes a date as month and day, without a zero", () => {
    expect(shortDate("2026-12-07")).toBe("DEC 7")
    expect(shortDate("2027-01-31")).toBe("JAN 31")
  })

  it("makes one row per judged day, oldest first, and none for a day that is not judged", () => {
    const rows = awayRows([day("2026-12-07", "hit"), day("2026-12-08", "skip"), day("2026-12-09", "miss"), day("2026-12-10", "not_judged")])
    expect(rows.map((r) => [r.label, r.word])).toEqual([["DEC 7", "HIT"], ["DEC 8", "SKIP"], ["DEC 9", "MISS"]])
  })

  it("puts the dates in the heading, or one date for one day", () => {
    expect(awayHeading(awayRows([day("2026-12-07", "hit"), day("2026-12-09", "miss")]))).toBe("DEC 7 – DEC 9")
    expect(awayHeading(awayRows([day("2026-12-07", "miss")]))).toBe("DEC 7")
    expect(awayHeading([])).toBe("")
  })

  it("opens when the hook says so, and not for a single ordinary day", () => {
    const miss = [day("2026-12-07", "miss")]
    expect(keepAway(NO_AWAY, miss, true)).toEqual({ seen: miss, days: miss, open: true })
    const hit = [day("2026-12-07", "hit")]
    expect(keepAway(NO_AWAY, hit, false)).toEqual({ seen: hit, days: [], open: false })
  })

  it("keeps the unread days and adds the new ones while it is open, and does not come back after OK", () => {
    const first = [day("2026-12-07", "miss"), day("2026-12-08", "miss")]
    const open = keepAway(NO_AWAY, first, true)
    expect(keepAway(open, first, true)).toBe(open)
    const next = keepAway(open, [day("2026-12-09", "hit")], false)
    expect(next.open).toBe(true)
    expect(next.days.map((r) => r.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"])
    const ok = { ...next, open: false }
    expect(keepAway(ok, next.seen as DayResult[], false)).toBe(ok)
    expect(keepAway(ok, [day("2026-12-10", "hit")], false).open).toBe(false)
  })
})

END TEXT

### EDIT src/components/FloorsScreen.test.tsx 1
FIND:
BEGIN TEXT

import FloorsScreen, { LIVE_SCORE_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
END TEXT
REPLACE WITH:
BEGIN TEXT

import FloorsScreen, { AWAY_DIALOG_QUERY, AWAY_FLIPPING, LIVE_SCORE_MS } from "./FloorsScreen"
import { FloorsError } from "@/lib/floorsApi"
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 2
FIND:
BEGIN TEXT

// The tests of src/components/FloorsScreen.tsx (Packet 13D, a floor that opens in place: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F). The state is made by the real rules behind a fake database.
const DAY0 = "2026-03-01"
END TEXT
REPLACE WITH:
BEGIN TEXT

// The tests of src/components/FloorsScreen.tsx (Packet 13D, a floor that opens in place: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F, the away sheet: Packet 13G). The state is made by the real rules behind a fake database.
const DAY0 = "2026-03-01"
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 3
FIND:
BEGIN TEXT
    expect(w.db.tables?.attempts[0].skips).toBe(1)
  })
})

END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(w.db.tables?.attempts[0].skips).toBe(1)
  })
})

describe("FloorsScreen: the away sheet (Packet 13G)", () => {
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia
  })

  const sheet = () => document.body.querySelector<HTMLElement>(".ab-floors-away")
  const title = () => sheet()?.querySelector(".ab-floors-away-title")?.textContent ?? ""
  const rows = () => Array.from(sheet()?.querySelectorAll(".ab-floors-away-row") ?? [])
  // the date of a row and the word that a screen reader hears (the boards are hidden from it)
  const words = () => rows().map((r) => [r.querySelector(".ab-floors-away-date")?.textContent, r.querySelector(".sr-only")?.textContent])

  // Floors starts on DAY0, a hit there, and the app is opened again on the given day
  async function awayUntil(day: string): Promise<void> {
    goTo(DAY0)
    await startFloors(ports)
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    goTo(day)
    await mount()
  }

  async function pressOk(): Promise<void> {
    const ok = sheet()?.querySelector<HTMLButtonElement>(".ab-floors-away-ok")
    expect(ok?.textContent).toBe("OK")
    await act(async () => {
      ok?.click()
      await vi.advanceTimersByTimeAsync(500)
    })
  }

  function dialogDevice(matches: boolean): void {
    window.matchMedia = ((query: string) => ({ matches: query === AWAY_DIALOG_QUERY && matches, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  }

  it("shows the dates and one row per closed day after a gap, as a sheet from the bottom", async () => {
    await awayUntil("2026-03-04")
    expect(title()).toBe("MAR 1 – MAR 3")
    expect(words()).toEqual([["MAR 1", "HIT"], ["MAR 2", "MISS"], ["MAR 3", "MISS"]])
    expect(rows().map((r) => r.getAttribute("data-status"))).toEqual(["hit", "miss", "miss"])
    expect(sheet()?.getAttribute("data-slot")).toBe("sheet-content")
    expect(sheet()?.getAttribute("data-side")).toBe("bottom")
    expect(sheet()?.querySelectorAll("button")).toHaveLength(1)
  })

  it("is a dialog on a laptop", async () => {
    dialogDevice(true)
    await awayUntil("2026-03-04")
    expect(sheet()?.getAttribute("data-slot")).toBe("dialog-content")
    expect(title()).toBe("MAR 1 – MAR 3")
  })

  it("is not there after one ordinary day, or on the day Floors starts", async () => {
    await awayUntil("2026-03-02")
    expect(sheet()).toBeNull()
  })

  it("shows one date for one missed day", async () => {
    goTo(DAY0)
    await startFloors(ports)
    goTo("2026-03-02")
    await mount()
    expect(title()).toBe("MAR 1")
    expect(words()).toEqual([["MAR 1", "MISS"]])
  })

  it("closes with OK and does not come back when the page is looked at again", async () => {
    await awayUntil("2026-03-04")
    await pressOk()
    expect(sheet()).toBeNull()
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).toBeNull()
    expect(all(".ab-floors-row")).toHaveLength(7)
  })

  it("closes with Escape, and not with a touch beside it", async () => {
    await awayUntil("2026-03-04")
    await act(async () => {
      const overlay = document.body.querySelector<HTMLElement>('[data-slot="sheet-overlay"]')
      overlay?.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
      overlay?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
      overlay?.click()
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).not.toBeNull()
    await act(async () => {
      sheet()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(sheet()).toBeNull()
  })

  it("keeps the unread days when midnight closes another day under it", async () => {
    await awayUntil("2026-03-04")
    w.scores["2026-03-04"] = { minutes: 100, sessions: 1 }
    goTo("2026-03-05")
    await settle(60000)
    expect(words().map((r) => r[0])).toEqual(["MAR 1", "MAR 2", "MAR 3", "MAR 4"])
    expect(title()).toBe("MAR 1 – MAR 4")
  })

  it("flips only the first rows of a long gap; the others stand at their word at once", async () => {
    goTo(DAY0)
    await startFloors(ports)
    goTo("2026-03-21")
    await mount()
    expect(rows()).toHaveLength(20)
    const shown = (row: Element) => Array.from(row.querySelectorAll(".split-flap-text__half--bottom")).map((e) => e.textContent?.trim()).join("")
    expect(shown(rows()[AWAY_FLIPPING] as Element)).toBe("MISS")
    expect(shown(rows()[0] as Element)).not.toBe("MISS")
    await settle(3000)
    expect(shown(rows()[0] as Element)).toBe("MISS")
  })
})


END TEXT

### EDIT src/lib/useFloors.hook.test.ts 1
FIND:
BEGIN TEXT
// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
END TEXT
REPLACE WITH:
BEGIN TEXT
// @vitest-environment jsdom
import { StrictMode, act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
END TEXT

### EDIT src/lib/useFloors.hook.test.ts 2
FIND:
BEGIN TEXT

// The tests of src/lib/useFloors.ts. Time is the clock of the vitest fake timers for the intervals and the clock of the world for the day.
const DAY0 = "2026-03-01"
END TEXT
REPLACE WITH:
BEGIN TEXT

// The tests of src/lib/useFloors.ts (Packet 13C; readings that join, Packet 13G). Time is the clock of the vitest fake timers for the intervals and the clock of the world for the day.
const DAY0 = "2026-03-01"
END TEXT

### EDIT src/lib/useFloors.hook.test.ts 3
FIND:
BEGIN TEXT
    expect(vi.getTimerCount()).toBe(0)
  })
})

END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("useFloors: the closed days are not lost to a second reading (Packet 13G)", () => {
  it("keeps the days of a gap when StrictMode opens the screen twice", async () => {
    await started()
    goTo("2026-03-04")
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(createElement(StrictMode, null, createElement(Harness)))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.closed.map((r) => r.status)).toEqual(["miss", "miss", "miss"])
    expect(view.showAway).toBe(true)
    expect(loads).toBe(1)
  })

  it("does not start a second reading when the page comes back while one is under way", async () => {
    await started()
    const gate = hold<FloorsLoaded | null>()
    loadHooks.push(() => gate.promise)
    await mount()
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(loads).toBe(1)
    const real = await fakePorts(w).load()
    await act(async () => {
      gate.answer(real)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(view.status).toBe("ready")
  })
})

END TEXT

## STEP 2: Edit the three documents
### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
| `AB:FLOORS.SYNC` | What the app does with Floors, in order: read the state, close every unclosed day through yesterday in chunks of 31 days (the day number of each day from the Pro Timer; a running session holds back its own day and the days after it), then SKIP TODAY, Move Up, start and a setting change. A change that finds the state old (STALE, another device was first) is worked out again from a new reading, at most three times. Everything outside the rules comes in through FloorsPorts, so the tests give it a fake database | `src/lib/floorsSync.ts` | the chunk size and the number of rounds; the rules are NOT here (AB:FLOORS.RULES); the timer link is CONNECTIONS.md C105 |
| `AB:FLOORS.HOOK` | The live state of Floors for a screen: reads when the screen opens, when the page comes back to the front and at local midnight with the page open, keeps the days of the last close for the away sheet, says offline or problem with the name of the error, and gives the buttons (refresh, start, skip, moveUp, setSetting). It never starts Floors by itself. The Floors screen (Packet 13D) uses it | `src/lib/useFloors.ts` | the length of the midnight check (DAY_CHECK_MS); never a rule |
| `AB:FLOORS.VIEW` | What the Floors screen draws, worked out from the state of the rules and the looks of the floors: the seven rows (windows of hit, skip, today or blank; as many as the Days of the attempt, never a fixed number; a cleared floor shows the attempt that cleared it, a floor not reached shows blank windows, no window is ever red), the head (floor, attempt number, day of the attempt, target, done, summit), the days of a floor one by one for an opened floor (number, kind, and the final score of a hit or skip day in whole minutes), its skips (how many the attempt has and how many are left), the floor number as two digits, the head line, how many of today's minutes are shown (whole minutes, rounded down), how full today's window is, what a screen reader hears for a floor, a day, the skip dots and the SKIP TODAY button, how that button looks for each answer of the rules (drawn or not, open or shut, pressed, and the one line that says why, in the words the owner locked), and the check of the three numbers of a floor that are typed in the settings against the limits that the database guards (floors_set_setting). Pure functions: no screen, no database call, no clock. Nothing here judges a day | `src/lib/floorsView.ts` | the words of headLine, rowLabel, dayLabel, skipsLabel, skipLabel and skipStatus; the three lines of SKIP_LINES and the labels, lines and note of SETTING_FIELDS and SETTING_NOTE (locked in DECISIONS_FLOORS.md sections 5 and 7: a test reads that file); TARGET_MAX and DAYS_MAX (the limits of the database: a test reads floors_schema.sql); never a rule (the rules are AB:FLOORS.RULES) |
| `AB:FLOORS.SCREEN` | The Floors screen at the page address #floors (the fifth screen, last in the menu): the head with the floor number and name and today's live score with its target and bar, the tower with the car and the lit shaft, one line when a timer from an earlier day is still running, one line when the last reading was lost, and before Floors was started the start step (START FLOORS, the only thing that starts Floors), a loading line and a problem line with TRY AGAIN. The live score is asked of the day score of the Pro Timer when the screen opens, every minute and when the page comes back; it is display only. It is one centered column, at most 520 px wide (the real desktop layout is Packet 13J). The look is the approved one of the planner's prototype (a lit building at night). Since Packet 13E the head of every floor is a button: pressing it opens that floor in place under its head (its name, Target, Days, skip dots, lit for the skips left, and its days in rows of 7 with each day's number and score), closes the floor that was open, and pressing it again closes it; while one is open the other floors squeeze to a shorter head and the car stays in the head of its own floor. Since Packet 13F the button SKIP TODAY is under today's score: open when the rules allow a skip, shut with one line that says why (the three lines the owner locked), framed in the colour of the floor once it is pressed (no new word, no Undo), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button that opens its Target, Days and Skips as numbers to change, with the note that a change starts with the next attempt and a tick that saves (shut until a number really changes and every number is allowed; lit in the colour of the floor after it saved). The numbers shown there are the settings of the floor, which the next attempt copies, not the numbers of the attempt that is being climbed (F9). Which floor is open, and which floor's numbers are being changed, are the only things the screen remembers (they are not in the database and are not kept when the screen is left). The motion: the bar under the score slides (transform), today's window glows (opacity), an opened floor fades in and rises a few pixels (transform and opacity) and the heads change height by 20 px (the one thing that is not transform or opacity); reduced motion turns all of it off | `src/components/FloorsScreen.tsx`, `src/floors.css` | colours, sizes, words (they are defaults of Packet 13D that the owner may change); LIVE_SCORE_MS; never a rule |
The tests of the tags AB:FLOORS.RULES, AB:FLOORS.API, AB:FLOORS.SYNC, AB:FLOORS.HOOK, AB:FLOORS.VIEW and AB:FLOORS.SCREEN are not tagged: `src/lib/floorsRules.test.ts`, `src/lib/floorsApi.test.ts`, `src/lib/floorsSync.test.ts`, `src/lib/useFloors.hook.test.ts`, `src/lib/floorsView.test.ts` and `src/components/FloorsScreen.test.tsx`. `src/lib/floorsFakeDb.ts` is a stand-in for the Floors functions for those tests only: nothing outside the tests imports it, and it must refuse what the SQL refuses (CONNECTIONS.md C104).
END TEXT
REPLACE WITH:
BEGIN TEXT
| `AB:FLOORS.SYNC` | What the app does with Floors, in order: read the state, close every unclosed day through yesterday in chunks of 31 days (the day number of each day from the Pro Timer; a running session holds back its own day and the days after it), then SKIP TODAY, Move Up, start and a setting change. A change that finds the state old (STALE, another device was first) is worked out again from a new reading, at most three times. Everything outside the rules comes in through FloorsPorts, so the tests give it a fake database | `src/lib/floorsSync.ts` | the chunk size and the number of rounds; the rules are NOT here (AB:FLOORS.RULES); the timer link is CONNECTIONS.md C105 |
| `AB:FLOORS.HOOK` | The live state of Floors for a screen: reads when the screen opens, when the page comes back to the front and at local midnight with the page open, keeps the days of the last close for the away sheet (since Packet 13G a reading that comes by itself joins one that is under way, so that those days are not lost), says offline or problem with the name of the error, and gives the buttons (refresh, start, skip, moveUp, setSetting). It never starts Floors by itself. The Floors screen (Packet 13D) uses it | `src/lib/useFloors.ts` | the length of the midnight check (DAY_CHECK_MS); never a rule |
| `AB:FLOORS.VIEW` | What the Floors screen draws, worked out from the state of the rules and the looks of the floors: the seven rows (windows of hit, skip, today or blank; as many as the Days of the attempt, never a fixed number; a cleared floor shows the attempt that cleared it, a floor not reached shows blank windows, no window is ever red), the head (floor, attempt number, day of the attempt, target, done, summit), the days of a floor one by one for an opened floor (number, kind, and the final score of a hit or skip day in whole minutes), its skips (how many the attempt has and how many are left), the floor number as two digits, the head line, how many of today's minutes are shown (whole minutes, rounded down), how full today's window is, what a screen reader hears for a floor, a day, the skip dots and the SKIP TODAY button, how that button looks for each answer of the rules (drawn or not, open or shut, pressed, and the one line that says why, in the words the owner locked), and the check of the three numbers of a floor that are typed in the settings against the limits that the database guards (floors_set_setting). Since Packet 13G also the away sheet: its rows (one per judged day, HIT, SKIP or MISS), the dates of its heading, and which days stay on it until OK. Pure functions: no screen, no database call, no clock. Nothing here judges a day | `src/lib/floorsView.ts` | the words of headLine, rowLabel, dayLabel, skipsLabel, skipLabel and skipStatus; the three lines of SKIP_LINES and the labels, lines and note of SETTING_FIELDS and SETTING_NOTE (locked in DECISIONS_FLOORS.md sections 5 and 7: a test reads that file); TARGET_MAX and DAYS_MAX (the limits of the database: a test reads floors_schema.sql); never a rule (the rules are AB:FLOORS.RULES) |
| `AB:FLOORS.SCREEN` | The Floors screen at the page address #floors (the fifth screen, last in the menu): the head with the floor number and name and today's live score with its target and bar, the tower with the car and the lit shaft, one line when a timer from an earlier day is still running, one line when the last reading was lost, and before Floors was started the start step (START FLOORS, the only thing that starts Floors), a loading line and a problem line with TRY AGAIN. The live score is asked of the day score of the Pro Timer when the screen opens, every minute and when the page comes back; it is display only. It is one centered column, at most 520 px wide (the real desktop layout is Packet 13J). The look is the approved one of the planner's prototype (a lit building at night). Since Packet 13E the head of every floor is a button: pressing it opens that floor in place under its head (its name, Target, Days, skip dots, lit for the skips left, and its days in rows of 7 with each day's number and score), closes the floor that was open, and pressing it again closes it; while one is open the other floors squeeze to a shorter head and the car stays in the head of its own floor. Since Packet 13F the button SKIP TODAY is under today's score: open when the rules allow a skip, shut with one line that says why (the three lines the owner locked), framed in the colour of the floor once it is pressed (no new word, no Undo), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button that opens its Target, Days and Skips as numbers to change, with the note that a change starts with the next attempt and a tick that saves (shut until a number really changes and every number is allowed; lit in the colour of the floor after it saved). The numbers shown there are the settings of the floor, which the next attempt copies, not the numbers of the attempt that is being climbed (F9). Since Packet 13G the away sheet comes up when a reading closed a miss or two days or more (P3): the dates, one row per judged day with a split-flap HIT, SKIP or MISS, and OK; a sheet from the bottom on a phone, a dialog on a laptop; OK and Escape close it, a touch beside it does not. Which floor is open, which floor's numbers are being changed and the days of the away sheet until OK are the only things the screen remembers (they are not in the database and are not kept when the screen is left). The motion: the bar under the score slides (transform), today's window glows (opacity), an opened floor fades in and rises a few pixels (transform and opacity) and the heads change height by 20 px (the one thing that is not transform or opacity); reduced motion turns all of it off | `src/components/FloorsScreen.tsx`, `src/floors.css` | colours, sizes, words (they are defaults of Packet 13D that the owner may change); LIVE_SCORE_MS; never a rule |
The tests of the tags AB:FLOORS.RULES, AB:FLOORS.API, AB:FLOORS.SYNC, AB:FLOORS.HOOK, AB:FLOORS.VIEW and AB:FLOORS.SCREEN are not tagged: `src/lib/floorsRules.test.ts`, `src/lib/floorsApi.test.ts`, `src/lib/floorsSync.test.ts`, `src/lib/useFloors.hook.test.ts`, `src/lib/floorsView.test.ts` and `src/components/FloorsScreen.test.tsx`. `src/lib/floorsFakeDb.ts` is a stand-in for the Floors functions for those tests only: nothing outside the tests imports it, and it must refuse what the SQL refuses (CONNECTIONS.md C104).
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
| Counter (rolling digits of the countdown and of the day number on the Overview; from React Bits, TypeScript and Tailwind version, never edited) | `src/components/Counter.tsx` | `AB:OVERVIEW.HUD` |
| Split Flap Text (the flipping board that writes HIT, SKIP and MISS on the away sheet of Floors; from React Bits, TypeScript and Tailwind version). THIS ONE IS EDITED, in one place only: line 3 imports CSSProperties and HTMLAttributes as types (`type CSSProperties, type HTMLAttributes`), because the file as installed does not pass the type check of this project (error TS1484, verbatimModuleSyntax). If it is installed again from React Bits, line 3 must be changed again, the same way (Packet 13C0) | `src/components/SplitFlapText.tsx` | none yet |
| Sheet (shadcn, built on Base UI; the away sheet of Floors on a phone; never edited) | `src/components/ui/sheet.tsx` | none yet |
| Dialog (shadcn, built on Base UI; the away dialog of Floors on a PC; never edited) | `src/components/ui/dialog.tsx` | none yet |
| Laser Flow (the beam of the whole day screen of the Overview; from React Bits, TypeScript and Tailwind version, never edited; its default spread of 1.5 is the one the owner chose) | `src/components/LaserFlow.tsx` | `AB:OVERVIEW.DAYVIEW` |
END TEXT
REPLACE WITH:
BEGIN TEXT
| Counter (rolling digits of the countdown and of the day number on the Overview; from React Bits, TypeScript and Tailwind version, never edited) | `src/components/Counter.tsx` | `AB:OVERVIEW.HUD` |
| Split Flap Text (the flipping board that writes HIT, SKIP and MISS on the away sheet of Floors; from React Bits, TypeScript and Tailwind version). THIS ONE IS EDITED, in one place only: line 3 imports CSSProperties and HTMLAttributes as types (`type CSSProperties, type HTMLAttributes`), because the file as installed does not pass the type check of this project (error TS1484, verbatimModuleSyntax). If it is installed again from React Bits, line 3 must be changed again, the same way (Packet 13C0) | `src/components/SplitFlapText.tsx` | `AB:FLOORS.SCREEN` |
| Sheet (shadcn, built on Base UI; the away sheet of Floors on a phone; never edited) | `src/components/ui/sheet.tsx` | `AB:FLOORS.SCREEN` |
| Dialog (shadcn, built on Base UI; the away dialog of Floors on a PC; never edited) | `src/components/ui/dialog.tsx` | `AB:FLOORS.SCREEN` |
| Laser Flow (the beam of the whole day screen of the Overview; from React Bits, TypeScript and Tailwind version, never edited; its default spread of 1.5 is the one the owner chose) | `src/components/LaserFlow.tsx` | `AB:OVERVIEW.DAYVIEW` |
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
- Tags: `AB:FLOORS.SCREEN`, `AB:FLOORS.VIEW`, `AB:FLOORS.HOOK`, `AB:MENU.NAV`, `AB:AUTH.STUB`
- If you change: the id or label of the Floors entry in SCREENS (screens.ts); the fields of FloorsView that the screen reads (status, state, looks, today, skipBlocked, waitingOn, busy) or the buttons it presses (start, refresh, skip, setSetting) in useFloors.ts; the kinds of a window (hit, skip, today, blank), the fields of TowerRow (cells, skips, skipsLeft) and TowerHead or DayCell in floorsView.ts; skipButton and its fields (show, enabled, pressed, line), SKIP_LINES, SETTING_FIELDS, SETTING_NOTE, checkDraft, TARGET_MAX and DAYS_MAX in floorsView.ts (the words are those of DECISIONS_FLOORS.md sections 5 and 7 and the limits are those of floors_set_setting in supabase/floors_schema.sql: tests read both files); the data attributes (data-kind, data-state, data-here, data-lit, data-status, data-open, data-on, data-pressed, data-done) or the variables --ab-floors-c and --ab-floors-p, which the markup and floors.css both write; the height of a head (64 px, 44 px while a floor is open) that floors.css gives to .ab-floors-tap; DayScore.creditedMinutes, which is today's live number
- Then also: the markup in FloorsScreen.tsx and the rules of floors.css together (a data attribute or a variable written in one and not in the other draws nothing), the stand-ins of SignedInStub.test.tsx, and the tests of floorsView and FloorsScreen. A skip that is refused by the rules (skipBlock in floorsRules.ts) must stay a shut button here, and a number that the database refuses (BAD_SETTING) must stay a number that checkDraft refuses. A new screen needs its own id in SCREENS and its own branch in SignedInStub.tsx, with AppMenu beside the main element (C24, C25)
END TEXT
REPLACE WITH:
BEGIN TEXT
- Tags: `AB:FLOORS.SCREEN`, `AB:FLOORS.VIEW`, `AB:FLOORS.HOOK`, `AB:MENU.NAV`, `AB:AUTH.STUB`
- If you change: the id or label of the Floors entry in SCREENS (screens.ts); the fields of FloorsView that the screen reads (status, state, looks, today, skipBlocked, closed, showAway, waitingOn, busy); how useFloors.ts keeps closed (a new array only from a reading that closed a day: keepAway compares the array) and that a reading that comes by itself joins the one under way; the class split-flap-text__char of SplitFlapText.tsx or its props text, tileColor, textColor and intro or the buttons it presses (start, refresh, skip, setSetting) in useFloors.ts; the kinds of a window (hit, skip, today, blank), the fields of TowerRow (cells, skips, skipsLeft) and TowerHead or DayCell in floorsView.ts; skipButton and its fields (show, enabled, pressed, line), SKIP_LINES, SETTING_FIELDS, SETTING_NOTE, checkDraft, TARGET_MAX and DAYS_MAX in floorsView.ts (the words are those of DECISIONS_FLOORS.md sections 5 and 7 and the limits are those of floors_set_setting in supabase/floors_schema.sql: tests read both files); the data attributes (data-kind, data-state, data-here, data-lit, data-status, data-open, data-on, data-pressed, data-done) or the variables --ab-floors-c and --ab-floors-p, which the markup and floors.css both write; the height of a head (64 px, 44 px while a floor is open) that floors.css gives to .ab-floors-tap; DayScore.creditedMinutes, which is today's live number
- Then also: the markup in FloorsScreen.tsx and the rules of floors.css together (a data attribute or a variable written in one and not in the other draws nothing), the stand-ins of SignedInStub.test.tsx, and the tests of floorsView and FloorsScreen. A skip that is refused by the rules (skipBlock in floorsRules.ts) must stay a shut button here, and a number that the database refuses (BAD_SETTING) must stay a number that checkDraft refuses. A new screen needs its own id in SCREENS and its own branch in SignedInStub.tsx, with AppMenu beside the main element (C24, C25)
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-skip[data-pressed="on"] .ab-floors-skipbtn {`
- Anchor: `AB:MENU.NAV @ src/lib/screens.ts = { id: "floors", label: "Floors" },`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-skip[data-pressed="on"] .ab-floors-skipbtn {`
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function keepAway(memory: AwayMemory, closed: DayResult[], showAway: boolean): AwayMemory {`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = const kept = keepAway(away, floors.closed, floors.showAway)`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-away[data-side="bottom"] {`
- Anchor: `AB:FLOORS.HOOK @ src/lib/useFloors.ts = await run(() => reading.current ?? read(), show)`
- Anchor: `AB:MENU.NAV @ src/lib/screens.ts = { id: "floors", label: "Floors" },`
END TEXT

### EDIT CONNECTIONS.md 3
FIND:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("saves the three numbers for the next attempt: the attempt being climbed keeps its own, and the screen says it was saved", async () => {`
- Check by hand: after any change open #floors on a phone and on a laptop: before Floors is started there is a START FLOORS button and nothing else; after it, seven floors with the highest on top, the car on floor 1, one pulsing window for today, and a score with a bar that follows the Pro Timer's day number. Then press the head of a floor on both: the floor opens under its head with its Target, Days, skip dots and days in rows of 7, the other heads get shorter, the car stays on its own floor, and pressing the head again (or another head) closes it. Then, since Packet 13F: SKIP TODAY is under today's score (open on a day when a skip is allowed; shut with one line that says why on the last day of a floor, on the day after a skip and when the skips are used; framed in the colour of the floor once pressed, and then it cannot be pressed again; not drawn while a floor waits for Move Up). In an opened floor the settings button shows Target, Days and Skips as numbers: the tick is shut until a number really changes, a number that is not allowed is framed with a dashed line, saving lights the tick in the colour of the floor, and the numbers of the attempt you are on do not change (they start with the next attempt). The checker does not see how it looks.

END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("saves the three numbers for the next attempt: the attempt being climbed keeps its own, and the screen says it was saved", async () => {`
- Anchor: `src/components/FloorsScreen.test.tsx = it("keeps the unread days when midnight closes another day under it", async () => {`
- Anchor: `src/lib/useFloors.hook.test.ts = it("keeps the days of a gap when StrictMode opens the screen twice", async () => {`
- Check by hand: after any change open #floors on a phone and on a laptop: before Floors is started there is a START FLOORS button and nothing else; after it, seven floors with the highest on top, the car on floor 1, one pulsing window for today, and a score with a bar that follows the Pro Timer's day number. Then press the head of a floor on both: the floor opens under its head with its Target, Days, skip dots and days in rows of 7, the other heads get shorter, the car stays on its own floor, and pressing the head again (or another head) closes it. Then, since Packet 13F: SKIP TODAY is under today's score (open on a day when a skip is allowed; shut with one line that says why on the last day of a floor, on the day after a skip and when the skips are used; framed in the colour of the floor once pressed, and then it cannot be pressed again; not drawn while a floor waits for Move Up). In an opened floor the settings button shows Target, Days and Skips as numbers: the tick is shut until a number really changes, a number that is not allowed is framed with a dashed line, saving lights the tick in the colour of the floor, and the numbers of the attempt you are on do not change (they start with the next attempt). Then, since Packet 13G: after two days or more without opening Floors, open #floors: a sheet from the bottom on the phone (a box in the middle on the laptop) has the dates, one row per day with flipping boards that say HIT, SKIP or MISS, and OK; a touch beside it does not close it, OK does, and a reload does not bring it back. After one ordinary day there is no sheet. The checker does not see how it looks.

END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
- Packet 13F: SKIP TODAY and the settings of a floor (src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css and their two test files; CODE_MAP.md AB:FLOORS.VIEW and AB:FLOORS.SCREEN, CONNECTIONS.md C106 with seven anchors more and one changed). The button SKIP TODAY is under today's score: open when the rules allow a skip, shut with the owner's one line that says why (last day of the floor, day after a skip, skips used), framed in the colour of the floor once pressed (no new word and no Undo, P2: a pressed skip that still reaches the target closes as a hit and the skip comes back), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button: Target, Days and Skips as numbers to change, with the owner's lines and the note "Changes start with your next attempt.", and a tick that is shut until a number really changes and every number is allowed (1 to 1440 minutes, 1 to 365 days, skips from 0 to days - 1: the limits of the database). The numbers of the attempt that is being climbed do not change when a setting is saved (F9). The planner looked at it in headless Chromium (seven states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll, every control 44 px, the fields 16 px. NOT seen on a real phone, in Safari or in Firefox, and not run against the real Supabase.

## Next
- Packet 13G (the away sheet), then 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md. The first real call of floors_load, floors_apply and floors_start by a signed-in person happens when the owner opens #floors and presses START FLOORS.
- Owner runs supabase/floors_schema.sql and then supabase/floors_verify.sql in the Supabase SQL Editor (Packet 13B). In all 22 rows of the second, result and expect must be the same.
END TEXT
REPLACE WITH:
BEGIN TEXT
- Packet 13F: SKIP TODAY and the settings of a floor (src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css and their two test files; CODE_MAP.md AB:FLOORS.VIEW and AB:FLOORS.SCREEN, CONNECTIONS.md C106 with seven anchors more and one changed). The button SKIP TODAY is under today's score: open when the rules allow a skip, shut with the owner's one line that says why (last day of the floor, day after a skip, skips used), framed in the colour of the floor once pressed (no new word and no Undo, P2: a pressed skip that still reaches the target closes as a hit and the skip comes back), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button: Target, Days and Skips as numbers to change, with the owner's lines and the note "Changes start with your next attempt.", and a tick that is shut until a number really changes and every number is allowed (1 to 1440 minutes, 1 to 365 days, skips from 0 to days - 1: the limits of the database). The numbers of the attempt that is being climbed do not change when a setting is saved (F9). The planner looked at it in headless Chromium (seven states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll, every control 44 px, the fields 16 px. NOT seen on a real phone, in Safari or in Firefox, and not run against the real Supabase.
- Packet 13G: the away sheet (src/components/FloorsScreen.tsx, src/lib/floorsView.ts, src/lib/useFloors.ts, src/floors.css and three test files; CODE_MAP.md, CONNECTIONS.md C106 with six anchors more). When a reading closed a miss or two days or more (P3), the Floors screen shows the dates, one row per judged day with a split-flap HIT, SKIP or MISS, and OK: a sheet from the bottom on a phone, a dialog on a laptop. A fault found on the way is fixed: under React StrictMode (npm run dev) the two readings of the opening screen lost the closed days, so the sheet would never have shown. CORRECT A DAY is not on it (blocked, P1). The planner looked at it in headless Chromium (a stand-in database). NOT seen on a real phone, in Safari or in Firefox, and not run against the real Supabase.

## Next
- Packet 13H (HOLD TO MOVE UP), then 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md. The first real call of floors_load, floors_apply and floors_start by a signed-in person happens when the owner opens #floors and presses START FLOORS.
- Owner runs supabase/floors_schema.sql and then supabase/floors_verify.sql in the Supabase SQL Editor (Packet 13B). In all 22 rows of the second, result and expect must be the same.
END TEXT

## STEP 3: Check that the ten files are exactly right
Run the SAME command as in Step 0. It must now print exactly these ten lines:
```
src/lib/useFloors.ts d10517725574c47b13b007af7d55e282d5804e35b6b580b51f6354ac9848b990
src/lib/floorsView.ts a6ffe7ddd80592a238bbfca7e56613e6b897c05774a1091e9f39f0a65fe63432
src/components/FloorsScreen.tsx ca4cfcc99a30bffe207be2aac57f4eb682daa1b39246b7e90b3e87285990b203
src/floors.css 43c221a792dba8792fdbf4a72a29a5f0df5e865050e5d62c7629983a5bcf9926
src/lib/floorsView.test.ts abd1f692fcf3cf301636f6ff87961e4f60774df5a6bd25bb0e6011398ed9e180
src/components/FloorsScreen.test.tsx 61fe806d455074049dc9247d127bff374fcf79de0bbebe5e67499f4de4807d1e
src/lib/useFloors.hook.test.ts eecda9ac4d974e7853c128a5ba851014bfdf75f7ad1f727ceda61251d18817fd
CODE_MAP.md a97ff96b8cbb7e17b95b25d3731b9d8f0cebc22f3e4bafc0bd6e931938b2254f
CONNECTIONS.md 10ac23da3d37007ded32ec258e24f08061deecbf521f6fd8660a0de192414080
PROGRESS.md 8d49419caf1826fec64d993df5aeef968be171719682bffbb3e568fb619597cf
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: useFloors.ts 192, floorsView.ts 326, FloorsScreen.tsx 467, floors.css 821, floorsView.test.ts 518, FloorsScreen.test.tsx 890, useFloors.hook.test.ts 459, CODE_MAP.md 183, CONNECTIONS.md 1804, PROGRESS.md 164.)

## STEP 4: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1044 anchors, 516 classes, 145 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4134 passed (4134)`. It may take 2 to 5 minutes. If a test fails: STOP and report its name and the raw error.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about large chunks is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add src/lib/useFloors.ts src/lib/floorsView.ts src/components/FloorsScreen.tsx src/floors.css src/lib/floorsView.test.ts src/components/FloorsScreen.test.tsx src/lib/useFloors.hook.test.ts CODE_MAP.md CONNECTIONS.md PROGRESS.md`
   If `packets/PACKET_13G_AWAY_SHEET.md` exists in the project, also add it by name.
7. `git commit -m "13G: the away sheet (the dates, one row per closed day with a split-flap HIT, SKIP or MISS, OK; two readings at once no longer lose the closed days)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The ten fingerprint lines of Step 3 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only the lines allowed in Step 0.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13G`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND
The sheet needs closed days, and only real days close. **A harmless way to see it:** after START FLOORS, reach your target two days running and do not open #floors in between. Open it on the third day: two HIT rows. (Do not miss a day just to see it: a miss restarts the floor's attempt.)
1. On the phone: the sheet comes from the bottom with the dates, the boards flip once. A tap beside it does nothing. OK closes it. Reload: it does not come back.
2. On the laptop: a box in the middle instead. Escape also closes it. (After you press OK on one device the other shows nothing: the days are closed already.)
3. Judge: the look of the boards (HIT is filled in the floor's colour, so grey on floor 1; SKIP grey letters; MISS red letters).

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. Only OK and Escape close it. A tap beside it does not, so it is not lost unread.
2. A dialog only for a mouse-like pointer on a screen at least 640 px wide; everything else gets the bottom sheet.
3. HIT boards filled in the floor's colour with black letters; SKIP and MISS grey and red on dark.
4. Rows show the date and the word only. After a long gap the list scrolls and only the first 14 rows flip.
5. Until OK, a day that closes meanwhile (midnight) is added to the sheet. The sheet is not stored: a reload before OK loses it.

## FOR THE PLANNER (later packets)
- **13I (card on the Overview):** if the card uses `useFloors`, its reading closes the days and the sheet would be gone before #floors opens. 13I must show the sheet there, or read without closing.
- A gap of more than 31 days is closed in chunks. If the connection drops between chunks, the chunks already closed are not shown on the sheet.

## WHAT WAS TESTED AND WHAT WAS NOT
- Tested: the checks above; 15 new tests (5 view, 2 hook, 8 screen), no earlier test changed. Six deliberate bugs (no joining, unread days forgotten, a tap beside closing it, coming back after OK, a not-judged day drawn, every row flipping) were each caught.
- Looked at in headless Chromium with a stand-in database, under StrictMode, at phone, laptop and small reduced-motion sizes, with 1, 2 and 55 rows: no console error, no sideways scroll, OK stays on screen. This found the dates invisible on the phone sheet (fixed).
- NOT tested: a real phone, Safari, Firefox, the real Supabase, the PowerShell commands (fingerprints worked out in Python by the same method), pushing.
