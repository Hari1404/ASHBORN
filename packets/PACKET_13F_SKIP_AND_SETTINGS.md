# PACKET 13F: SKIP TODAY AND THE SETTINGS OF A FLOOR (the button SKIP TODAY under today's score, with the one line that says why when it is shut; and in an opened floor a settings button with its Target, Days and Skips)

Paste this one line into the agent: Execute packets/PACKET_13F_SKIP_AND_SETTINGS.md exactly as written. Do not decide anything.

Kind: build. No SQL, no new package, no new file, no change in Supabase. Written by the planner on 2026-12-12. Part 1 is done by the agent (eight edited files, a commit). Part 2 is a try-out by the owner on his laptop and phone.

Start: branch `learn-12B2` at `4148995` (Packet 13E1), on top of `69c47b0` (Packet 13E, a floor opens in place). The edits below are made on the files exactly as those packets left them.

Already tried by the planner on a fresh clone of learn-12B2 at 4148995: this packet was applied by a script that reads it the way the agent does (it does every FIND/REPLACE in order and compares the fingerprints of Step 3), and then `node scripts/check-tags.mjs` printed `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1038 anchors, 509 classes, 145 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  97 passed (97)` and `Tests  4119 passed (4119)` (before this packet: 97 files and 4088 tests); `npm run build` passed.

## GOAL
Two things, both on the Floors screen (#floors), both using what the hook and the rules already give (`useFloors` has `skip()`, `setSetting()` and `skipBlocked`; nothing in the rules, the database or the hook changes).
1. **SKIP TODAY.** A button under today's score. It is open when the rules allow a skip today. When the rules refuse, it is shut and one line under it says why, in the three sentences the owner locked (DECISIONS_FLOORS.md section 7): "No skip on a floor's last day.", "No skip the day after a skip." and "No skips left in this attempt.". Once it is pressed it is shut and framed in the colour of the floor (a pressed skip has no new word and no Undo, P2: if the day still reaches the target it closes as a hit and the skip comes back). It is not drawn while a floor waits for Move Up or after the summit.
2. **The settings of a floor.** In an opened floor, a small settings button at the right of its name opens Target, Days and Skips of that floor as three numbers to change, with the line under each and the note of the owner (DECISIONS_FLOORS.md section 5: "Changes start with your next attempt."). A tick saves them. The tick is shut until a number really changes and every number is allowed (a target of 1 to 1440 minutes, 1 to 365 days, skips from 0 up to days - 1: the limits the database already guards). A change applies from the next attempt (F9): the attempt being climbed keeps its numbers.
Still nothing else: no Move Up, no away sheet (Packets 13G and 13H). Which floor is open and which floor's numbers are being changed are the only things the screen remembers; neither is in the database.

## RULES FOR THE AGENT (read first)
- Make NO new file. Edit ONLY the five source and test files and the three documents named below. Make no other file (no helper scripts, no notes, no test pages).
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors, do not press START FLOORS, SKIP TODAY or a settings tick: that is the owner's, in Part 2. Decide nothing. Copy the texts exactly: do not rewrite, improve or rename anything, and do not "fix" a word or a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `learn-12B2`; the newest commit is `4148995` (Packet 13E1); and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because the last step stages by name and never takes them), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet does not touch that file, never stages it and never reverts it). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. That includes ` M` on any file other than `DECISIONS_DAY_SCORE.md`. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 4.) If it prints anything: STOP and report the raw output.
Then check that the files of Packets 13D and 13E are there: `Test-Path src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css`. Expected: three lines, all `True`. If any is `False`: STOP and report the raw output.
Then check that the font of Packet 13C0 is installed: `Test-Path "node_modules/@fontsource-variable/geist-mono"`. Expected: `True`. If it is `False`: STOP and report the raw output, and say that the owner must run `npm ci` in the project and start again. (Reason: `src/floors.css` imports this font; without it the Floors test file fails to load.)

## STEP 1: Edit the three source files and the two test files
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT src/lib/floorsView.ts 1
FIND:
BEGIN TEXT
import { addDays, currentAttempt, type DayResult, type FloorAttempt, type FloorsState } from "@/lib/floorsRules"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { addDays, currentAttempt, type DayResult, type FloorAttempt, type FloorSetting, type FloorsState, type SkipBlock } from "@/lib/floorsRules"
END TEXT

### EDIT src/lib/floorsView.ts 2
FIND:
BEGIN TEXT
// See CONNECTIONS.md C106.
END TEXT
REPLACE WITH:
BEGIN TEXT
// Since Packet 13F it also says how the button SKIP TODAY looks for each answer of the rules (skipButton), with the locked words of DECISIONS_FLOORS.md section 7 for the three reasons that have words,
// and it checks the three numbers of a floor that the owner types in the settings (checkDraft) against the same limits that the database guards (floors_set_setting). It decides no rule:
// whether a skip is allowed is skipBlock in floorsRules.ts, and what a setting does to an attempt is F9 (it never touches an attempt that has started).
// See CONNECTIONS.md C106.
END TEXT

### EDIT src/lib/floorsView.ts 3
FIND:
BEGIN TEXT
}
// AB:FLOORS.VIEW:END
END TEXT
REPLACE WITH:
BEGIN TEXT
}

// ---- SKIP TODAY (Packet 13F) ----
// block is the answer of skipBlock (floorsRules.ts): null when a skip is allowed, else the reason.
// show: the button is drawn at all (not while a floor waits for Move Up, and not after the summit). enabled: it can be pressed. pressed: today's skip was pressed already (there is no Undo, P2).
// line: the one line that says why it is shut. Only three reasons have words (DECISIONS_FLOORS.md section 7); a skip that is pressed, and a day that is not closed yet, have none.
export type SkipButton = { show: boolean; enabled: boolean; pressed: boolean; line: string | null }

const SKIP_LINES: Partial<Record<SkipBlock, string>> = {
  last_day: "No skip on a floor's last day.",
  after_skip: "No skip the day after a skip.",
  no_skips: "No skips left in this attempt.",
}

export function skipButton(block: SkipBlock | null): SkipButton {
  if (block === null) return { show: true, enabled: true, pressed: false, line: null }
  if (block === "not_climbing") return { show: false, enabled: false, pressed: false, line: null }
  return { show: true, enabled: false, pressed: block === "already", line: SKIP_LINES[block] ?? null }
}

// What a screen reader says for the button, and the line it hears (in a status) when the skip has been pressed.
export function skipLabel(button: SkipButton): string {
  return button.pressed ? "SKIP TODAY, pressed" : "SKIP TODAY"
}

export function skipStatus(button: SkipButton): string {
  return button.pressed ? "Skip pressed for today." : ""
}

// ---- The settings of a floor (Packet 13F) ----
// Target, Days and Skips, with the labels and the line under each and the note of DECISIONS_FLOORS.md section 5. They are written as the owner locked them; a test reads that file and finds each.
export type SettingKey = "target" | "days" | "skips"
export type SettingDraft = Record<SettingKey, string>

export const SETTING_FIELDS: ReadonlyArray<{ key: SettingKey; label: string; line: string }> = [
  { key: "target", label: "Target", line: "Score a day needs to be a hit." },
  { key: "days", label: "Days", line: "Days to clear this floor." },
  { key: "skips", label: "Skips", line: "Skips per attempt. Not on the last day, not two in a row." },
]

export const SETTING_NOTE = "Changes start with your next attempt."

// The limits of floors_set_setting in supabase/floors_schema.sql (a target of 1 to 1440 minutes, 1 to 365 days, skips from 0 up to days - 1). A test reads that file and finds them.
export const TARGET_MAX = 1440
export const DAYS_MAX = 365

export function draftOf(saved: FloorSetting): SettingDraft {
  return { target: String(saved.target), days: String(saved.days), skips: String(saved.skips) }
}

// bad: which numbers are not allowed (a number that is empty or not whole counts as bad). values: the three numbers, only when all are allowed. changed: the three differ from what is saved.
export type SettingCheck = { bad: Record<SettingKey, boolean>; values: { target: number; days: number; skips: number } | null; changed: boolean }

function whole(text: string): number | null {
  const t = text.trim()
  return /^[0-9]{1,5}$/.test(t) ? Number(t) : null
}

export function checkDraft(draft: SettingDraft, saved: FloorSetting): SettingCheck {
  const target = whole(draft.target)
  const days = whole(draft.days)
  const skips = whole(draft.skips)
  const targetOk = target !== null && target >= 1 && target <= TARGET_MAX
  const daysOk = days !== null && days >= 1 && days <= DAYS_MAX
  // the skips are checked against the days only while the days are allowed
  const skipsOk = skips !== null && (days === null || !daysOk || skips < days)
  const bad = { target: !targetOk, days: !daysOk, skips: !skipsOk }
  const values = targetOk && daysOk && skipsOk ? { target, days, skips } : null
  const changed = values !== null && (values.target !== saved.target || values.days !== saved.days || values.skips !== saved.skips)
  return { bad, values, changed }
}
// AB:FLOORS.VIEW:END
END TEXT

### EDIT src/components/FloorsScreen.tsx 1
FIND:
BEGIN TEXT
import { buildTower, dayLabel, floorNumber, headLine, rowLabel, shownMinutes, skipsLabel, todayFraction, type DayCell } from "@/lib/floorsView"
END TEXT
REPLACE WITH:
BEGIN TEXT
import type { FloorSetting } from "@/lib/floorsRules"
import {
  buildTower,
  checkDraft,
  dayLabel,
  draftOf,
  floorNumber,
  headLine,
  rowLabel,
  SETTING_FIELDS,
  SETTING_NOTE,
  shownMinutes,
  skipButton,
  skipLabel,
  skipsLabel,
  skipStatus,
  todayFraction,
  type DayCell,
  type SettingDraft,
  type SettingKey,
} from "@/lib/floorsView"
END TEXT

### EDIT src/components/FloorsScreen.tsx 2
FIND:
BEGIN TEXT
// thing this screen remembers (it is not in the database and is not kept when the screen is left). Still nothing else: no skip, no Move Up, no away sheet (Packets 13F to 13H).
END TEXT
REPLACE WITH:
BEGIN TEXT
// thing this screen remembers (it is not in the database and is not kept when the screen is left). Since Packet 13F the button SKIP TODAY is under today's score (it gives the one line that says why when it
// is shut, and it is not drawn while a floor waits for Move Up or after the summit), and an opened floor has a settings button: it shows Target, Days and Skips of that floor as numbers to change, and the
// note that a change starts with the next attempt. Which floor is being changed is the second thing this screen remembers (its numbers are kept only while it is open). Still nothing else: no Move Up,
// no away sheet (Packets 13G and 13H). What a press does is the hook's (skip, setSetting); the rules decide whether a skip is allowed (skipBlocked) and the database guards the numbers.
END TEXT

### EDIT src/components/FloorsScreen.tsx 3
FIND:
BEGIN TEXT
function colourOf(colour: string): CSSProperties {
END TEXT
REPLACE WITH:
BEGIN TEXT
// The three numbers of one floor, as the owner types them. The numbers shown are the SETTINGS of the floor (what the next attempt will copy), not the numbers of the attempt that is being climbed (F9).
// The state of the typing is kept here only while the editor is open: it starts again from the saved numbers every time it is opened.
function SettingsEditor({
  floor,
  saved,
  busy,
  onSave,
}: {
  floor: number
  saved: FloorSetting
  busy: boolean
  onSave: (target: number, days: number, skips: number) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<SettingDraft>(() => draftOf(saved))
  const [done, setDone] = useState(false)
  const check = checkDraft(draft, saved)
  function change(key: SettingKey, text: string): void {
    setDraft((old) => ({ ...old, [key]: text.replace(/[^0-9]/g, "") }))
    setDone(false)
  }
  async function save(): Promise<void> {
    if (check.values === null || !check.changed) return
    setDone(await onSave(check.values.target, check.values.days, check.values.skips))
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
      <p className="ab-floors-sr" role="status">
        {done ? "Saved. " + SETTING_NOTE : ""}
      </p>
    </div>
  )
}

function colourOf(colour: string): CSSProperties {
END TEXT

### EDIT src/components/FloorsScreen.tsx 4
FIND:
BEGIN TEXT
  const [open, setOpen] = useState<number | null>(null)
END TEXT
REPLACE WITH:
BEGIN TEXT
  const [open, setOpen] = useState<number | null>(null)
  // the floor whose settings are being changed (it is always the open floor, or none)
  const [editing, setEditing] = useState<number | null>(null)
END TEXT

### EDIT src/components/FloorsScreen.tsx 5
FIND:
BEGIN TEXT
    const lost = floors.status === "offline" || floors.status === "problem"
END TEXT
REPLACE WITH:
BEGIN TEXT
    const lost = floors.status === "offline" || floors.status === "problem"
    const skip = skipButton(floors.skipBlocked)
    const settings = floors.state.settings
END TEXT

### EDIT src/components/FloorsScreen.tsx 6
FIND:
BEGIN TEXT
          </header>
END TEXT
REPLACE WITH:
BEGIN TEXT
            {skip.show ? (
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
END TEXT

### EDIT src/components/FloorsScreen.tsx 7
FIND:
BEGIN TEXT
                    onClick={() => setOpen(isOpen ? null : row.floor)}
END TEXT
REPLACE WITH:
BEGIN TEXT
                    onClick={() => {
                      setOpen(isOpen ? null : row.floor)
                      setEditing(null)
                    }}
END TEXT

### EDIT src/components/FloorsScreen.tsx 8
FIND:
BEGIN TEXT
                        <p className="ab-floors-pname">{row.name}</p>
END TEXT
REPLACE WITH:
BEGIN TEXT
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
END TEXT

### EDIT src/components/FloorsScreen.tsx 9
FIND:
BEGIN TEXT
                        <ol className="ab-floors-days" aria-label={"Days of floor " + String(row.floor)}>
END TEXT
REPLACE WITH:
BEGIN TEXT
                        {editing === row.floor ? (
                          <SettingsEditor
                            floor={row.floor}
                            saved={settings.find((s) => s.floor === row.floor) ?? { floor: row.floor, target: row.target, days: row.days, skips: row.skips }}
                            busy={floors.busy}
                            onSave={(target, days, skips) => floors.setSetting(row.floor, target, days, skips)}
                          />
                        ) : null}
                        <ol className="ab-floors-days" aria-label={"Days of floor " + String(row.floor)}>
END TEXT

### EDIT src/floors.css 1
FIND:
BEGIN TEXT
   States are data attributes, not classes. Nothing moves up yet (Packets 13F to 13J). Since Packet 13E the head of a floor is a button and a floor opens in place under it: the open floor is
END TEXT
REPLACE WITH:
BEGIN TEXT
   States are data attributes, not classes. Nothing moves up yet (Packets 13H to 13J). Since Packet 13E the head of a floor is a button and a floor opens in place under it: the open floor is
END TEXT

### EDIT src/floors.css 2
FIND:
BEGIN TEXT
   or closes (the one thing here that is not transform or opacity: seven buttons, once per press). All of it stops for reduced motion: then a floor opens and the others squeeze at once. */
END TEXT
REPLACE WITH:
BEGIN TEXT
   or closes (the one thing here that is not transform or opacity: seven buttons, once per press). All of it stops for reduced motion: then a floor opens and the others squeeze at once.
   Since Packet 13F: the button SKIP TODAY under today's score (a pressed skip is the floor colour in a frame, as a skipped day is, with no new word), a settings button in the head of an opened floor
   and the three numbers of that floor under it. A press tints a button for a moment; nothing else moves. */
END TEXT

### EDIT src/floors.css 3
FIND:
BEGIN TEXT
.ab-floors-pname {
END TEXT
REPLACE WITH:
BEGIN TEXT
.ab-floors-phead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
}

.ab-floors-pname {
END TEXT

### EDIT src/floors.css 4
FIND:
BEGIN TEXT
  margin: 0 0 12px;
  font: 700 15px "Syne Variable", system-ui, sans-serif;
END TEXT
REPLACE WITH:
BEGIN TEXT
  margin: 0;
  font: 700 15px "Syne Variable", system-ui, sans-serif;
END TEXT

### EDIT src/floors.css 5
FIND:
BEGIN TEXT
@media (prefers-reduced-motion: reduce) {
END TEXT
REPLACE WITH:
BEGIN TEXT
/* SKIP TODAY: one button under today's score. Shut, it is dimmer; with a reason it has its one line under it; pressed it is framed in the colour of the floor. */
.ab-floors-skip {
  padding: 0 0 18px;
}

.ab-floors-skipbtn {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 48px;
  margin: 0;
  padding: 0;
  border: 1px solid var(--ab-floors-line);
  border-radius: 12px;
  background: none;
  color: #f2f2f2;
  font: 600 12px "Geist Mono Variable", ui-monospace, monospace;
  letter-spacing: 0.14em;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 160ms var(--ab-floors-ease),
    background-color 160ms var(--ab-floors-ease);
}

@media (hover: hover) {
  .ab-floors-skipbtn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.05);
  }
}

.ab-floors-skipbtn:active:not(:disabled) {
  transform: scale(0.98);
  background: rgba(255, 255, 255, 0.08);
}

.ab-floors-skipbtn:disabled {
  color: var(--ab-floors-ink3);
  cursor: default;
}

.ab-floors-skipbtn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

.ab-floors-skip[data-pressed="on"] .ab-floors-skipbtn {
  border-color: var(--ab-floors-c);
  background: color-mix(in srgb, var(--ab-floors-c) 16%, transparent);
  color: var(--ab-floors-c);
}

.ab-floors-skipline {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  letter-spacing: 0.05em;
  color: var(--ab-floors-ink2);
}

/* Words that only a screen reader hears. */
.ab-floors-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

/* The settings button in the head of an opened floor: 44 px to hit, drawn small, and it does not make the head taller. */
.ab-floors-gear {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: -12px 0;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--ab-floors-ink2);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    color 160ms var(--ab-floors-ease),
    background-color 160ms var(--ab-floors-ease);
}

@media (hover: hover) {
  .ab-floors-gear:hover {
    color: #fff;
    background: rgba(255, 255, 255, 0.05);
  }
}

.ab-floors-gear:active {
  background: rgba(255, 255, 255, 0.08);
}

.ab-floors-gear[aria-expanded="true"] {
  color: var(--ab-floors-c);
}

.ab-floors-gear:focus-visible {
  outline: 2px solid #fff;
  outline-offset: -2px;
}

/* The three numbers of a floor: a label and its line on the left, the number to type on the right. 16 px in the field, so that a phone does not zoom in when it is touched. */
.ab-floors-set {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0 0 16px;
  padding: 14px 12px;
  border: 1px solid var(--ab-floors-line);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
}

.ab-floors-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 92px;
  column-gap: 12px;
  row-gap: 4px;
  align-items: center;
}

.ab-floors-flabel {
  grid-column: 1;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ab-floors-ink3);
}

.ab-floors-fline {
  grid-column: 1;
  font-size: 11px;
  line-height: 1.5;
  color: var(--ab-floors-ink3);
}

.ab-floors-input {
  grid-column: 2;
  grid-row: 1 / span 2;
  box-sizing: border-box;
  width: 100%;
  height: 44px;
  padding: 0 10px;
  border: 1px solid var(--ab-floors-line);
  border-radius: 8px;
  background: #000;
  color: #f2f2f2;
  font: 500 16px "Geist Mono Variable", ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.ab-floors-input:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 1px;
}

.ab-floors-input[aria-invalid="true"] {
  border-style: dashed;
  border-color: #fff;
}

.ab-floors-setfoot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ab-floors-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.04em;
  color: var(--ab-floors-ink2);
}

.ab-floors-save {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: #000;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 160ms var(--ab-floors-ease),
    opacity 160ms var(--ab-floors-ease);
}

.ab-floors-save:active:not(:disabled) {
  transform: scale(0.94);
}

.ab-floors-save:disabled {
  opacity: 0.3;
  cursor: default;
}

/* Saved: with nothing left to save the tick stays lit in the colour of the floor (no new word) until the next number is typed. */
.ab-floors-save[data-done="on"]:disabled {
  background: var(--ab-floors-c);
  opacity: 1;
}

.ab-floors-save:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
END TEXT

### EDIT src/floors.css 6
FIND:
BEGIN TEXT
  .ab-floors-button {
END TEXT
REPLACE WITH:
BEGIN TEXT
  .ab-floors-button,
  .ab-floors-skipbtn,
  .ab-floors-gear,
  .ab-floors-save {
END TEXT

### EDIT src/lib/floorsView.test.ts 1
FIND:
BEGIN TEXT
import { buildTower, dayLabel, floorNumber, headLine, rowLabel, shownMinutes, skipsLabel, todayFraction, type WindowKind } from "./floorsView"
END TEXT
REPLACE WITH:
BEGIN TEXT
import {
  DAYS_MAX,
  SETTING_FIELDS,
  SETTING_NOTE,
  TARGET_MAX,
  buildTower,
  checkDraft,
  dayLabel,
  draftOf,
  floorNumber,
  headLine,
  rowLabel,
  shownMinutes,
  skipButton,
  skipLabel,
  skipStatus,
  skipsLabel,
  todayFraction,
  type SettingDraft,
  type WindowKind,
} from "./floorsView"
END TEXT

### EDIT src/lib/floorsView.test.ts 2
FIND:
BEGIN TEXT
import { FAKE_SEED } from "./floorsFakeDb"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { FAKE_SEED } from "./floorsFakeDb"
import schemaFile from "../../supabase/floors_schema.sql?raw"
import decisionsFile from "../../DECISIONS_FLOORS.md?raw"
END TEXT

### EDIT src/lib/floorsView.test.ts 3
FIND:
BEGIN TEXT
  type DayInput,
END TEXT
REPLACE WITH:
BEGIN TEXT
  skipBlock,
  type DayInput,
END TEXT

### EDIT src/lib/floorsView.test.ts 4
FIND:
BEGIN TEXT
// The tests of src/lib/floorsView.ts (Packet 13D, and the days and skips of an opened floor: Packet 13E). The states are made by the real rules, so the screen is tested against what the rules really produce.
END TEXT
REPLACE WITH:
BEGIN TEXT
// The tests of src/lib/floorsView.ts (Packet 13D, the days and skips of an opened floor: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F). The states are made by the real rules, so the screen is tested against what the rules really produce.
END TEXT

### EDIT src/lib/floorsView.test.ts 5
FIND:
BEGIN TEXT
    expect(skipsLabel({ ...rows[0], skipsLeft: 0 })).toBe("0 of 1 skip left")
  })
})
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(skipsLabel({ ...rows[0], skipsLeft: 0 })).toBe("0 of 1 skip left")
  })
})

describe("floorsView: SKIP TODAY and the settings of a floor (Packet 13F)", () => {
  // the answer of the rules (skipBlock) for each state, made by the real rules
  function blockAfter(make: () => { state: FloorsState; today: string }): ReturnType<typeof skipBlock> {
    const { state, today } = make()
    return skipBlock(state, today)
  }

  it("draws the button open when the rules allow a skip, and shut with no line and nothing pressed", () => {
    const block = blockAfter(() => ({ state: createFloorsState(SETTINGS, DAY0), today: DAY0 }))
    expect(block).toBeNull()
    expect(skipButton(block)).toEqual({ show: true, enabled: true, pressed: false, line: null })
  })

  it("draws it pressed and shut, with no line, once today's skip is pressed (there is no undo)", () => {
    const block = blockAfter(() => ({ state: pressSkip(createFloorsState(SETTINGS, DAY0), DAY0).state, today: DAY0 }))
    expect(block).toBe("already")
    expect(skipButton(block)).toEqual({ show: true, enabled: false, pressed: true, line: null })
    expect(skipLabel(skipButton(block))).toBe("SKIP TODAY, pressed")
    expect(skipStatus(skipButton(block))).toBe("Skip pressed for today.")
    expect(skipLabel(skipButton(null))).toBe("SKIP TODAY")
    expect(skipStatus(skipButton(null))).toBe("")
  })

  it("gives the locked line of DECISIONS_FLOORS.md section 7 for each of the three reasons that have words", () => {
    const last = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-14", {}, 100), today: "2026-03-14" }))
    expect(last).toBe("last_day")
    expect(skipButton(last)).toEqual({ show: true, enabled: false, pressed: false, line: "No skip on a floor's last day." })

    const afterSkip = blockAfter(() => {
      const start = createFloorsState(SETTINGS, DAY0, 3)
      const state = closeThrough(pressSkip(start, DAY0).state, "2026-03-02", {}, 10)
      return { state, today: "2026-03-02" }
    })
    expect(afterSkip).toBe("after_skip")
    expect(skipButton(afterSkip).line).toBe("No skip the day after a skip.")

    const none = blockAfter(() => {
      let state = closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-02", { "2026-03-01": 100 })
      state = pressSkip(state, "2026-03-02").state
      return { state: closeThrough(state, "2026-03-03", { "2026-03-02": 10 }), today: "2026-03-03" }
    })
    expect(none).toBe("no_skips")
    expect(skipButton(none).line).toBe("No skips left in this attempt.")

    for (const line of [skipButton(last).line, skipButton(afterSkip).line, skipButton(none).line]) expect(decisionsFile).toContain(line ?? "never")
  })

  it("draws it shut with no line while a day is not closed yet, and does not draw it while a floor waits for Move Up or after the summit", () => {
    const open = blockAfter(() => ({ state: createFloorsState(SETTINGS, DAY0), today: "2026-03-05" }))
    expect(open).toBe("not_caught_up")
    expect(skipButton(open)).toEqual({ show: true, enabled: false, pressed: false, line: null })

    const waiting = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0), "2026-03-15", {}, 100), today: "2026-03-15" }))
    expect(waiting).toBe("not_climbing")
    expect(skipButton(waiting)).toEqual({ show: false, enabled: false, pressed: false, line: null })

    const summit = blockAfter(() => ({ state: closeThrough(createFloorsState(SETTINGS, DAY0, 7), "2026-04-27", {}, 400), today: "2026-04-27" }))
    expect(summit).toBe("not_climbing")
    expect(skipButton(summit).show).toBe(false)
  })

  it("has for every answer of the rules a button that can be pressed only when the rules allow a skip", () => {
    for (const block of ["not_climbing", "not_caught_up", "already", "last_day", "no_skips", "after_skip"] as const) expect(skipButton(block).enabled).toBe(false)
    expect(skipButton(null).enabled).toBe(true)
  })

  it("writes the three settings with the labels, lines and note that the owner locked (DECISIONS_FLOORS.md section 5)", () => {
    expect(SETTING_FIELDS.map((f) => f.label)).toEqual(["Target", "Days", "Skips"])
    for (const field of SETTING_FIELDS) {
      expect(decisionsFile).toContain("| " + field.key + " | " + field.label + " | " + field.line + " |")
    }
    expect(SETTING_NOTE).toBe("Changes start with your next attempt.")
    expect(decisionsFile).toContain('"' + SETTING_NOTE + '"')
  })

  it("keeps the limits of the check the same as the limits that the database guards (floors_set_setting)", () => {
    expect(schemaFile).toContain("p_target not between 1 and " + String(TARGET_MAX) + " or p_days not between 1 and " + String(DAYS_MAX) + " or p_skips < 0 or p_skips >= p_days")
  })

  const SAVED: FloorSetting = { floor: 3, target: 120, days: 28, skips: 2 }
  const drafted = (patch: Partial<SettingDraft> = {}): SettingDraft => ({ ...draftOf(SAVED), ...patch })

  it("starts a draft from the saved numbers, and finds nothing to save and nothing wrong in it", () => {
    expect(draftOf(SAVED)).toEqual({ target: "120", days: "28", skips: "2" })
    const check = checkDraft(drafted(), SAVED)
    expect(check.bad).toEqual({ target: false, days: false, skips: false })
    expect(check.values).toEqual({ target: 120, days: 28, skips: 2 })
    expect(check.changed).toBe(false)
  })

  it("finds a change in any one of the three numbers, and gives the numbers as numbers", () => {
    for (const patch of [{ target: "150" }, { days: "30" }, { skips: "3" }, { skips: "0" }]) {
      const check = checkDraft(drafted(patch), SAVED)
      expect(check.changed).toBe(true)
      expect(check.values).toEqual({ ...{ target: 120, days: 28, skips: 2 }, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, Number(v)])) })
    }
    expect(checkDraft(drafted({ target: " 150 " }), SAVED).values?.target).toBe(150)
  })

  it("refuses a target outside 1 to 1440 and days outside 1 to 365, and says which one is wrong", () => {
    for (const target of ["", "0", "1441", "99999", "100000", "1.5", "-5", "1e2", "ten"]) {
      const check = checkDraft(drafted({ target }), SAVED)
      expect(check.bad, "target " + target).toEqual({ target: true, days: false, skips: false })
      expect(check.values).toBeNull()
      expect(check.changed).toBe(false)
    }
    for (const days of ["", "0", "366", "1.5", "x"]) {
      const check = checkDraft(drafted({ days, skips: "0" }), SAVED)
      expect(check.bad.days, "days " + days).toBe(true)
      expect(check.values).toBeNull()
    }
    expect(checkDraft(drafted({ target: "1440" }), SAVED).values?.target).toBe(1440)
    expect(checkDraft(drafted({ target: "1" }), SAVED).values?.target).toBe(1)
    expect(checkDraft(drafted({ days: "365" }), SAVED).values?.days).toBe(365)
    expect(checkDraft(drafted({ days: "1", skips: "0" }), SAVED).values).toEqual({ target: 120, days: 1, skips: 0 })
  })

  it("refuses skips that are not a whole number from 0 up to days - 1, and does not judge the skips by days that are wrong", () => {
    for (const skips of ["", "28", "29", "-1", "1.5", "two"]) {
      const check = checkDraft(drafted({ skips }), SAVED)
      expect(check.bad, "skips " + skips).toEqual({ target: false, days: false, skips: true })
      expect(check.values).toBeNull()
    }
    expect(checkDraft(drafted({ skips: "27" }), SAVED).values?.skips).toBe(27)
    expect(checkDraft(drafted({ skips: "0" }), SAVED).values?.skips).toBe(0)
    // days lowered to the skips: 2 skips need at least 3 days
    expect(checkDraft(drafted({ days: "2" }), SAVED).bad).toEqual({ target: false, days: false, skips: true })
    expect(checkDraft(drafted({ days: "3" }), SAVED).bad.skips).toBe(false)
    // days that are wrong: only the days are said to be wrong
    expect(checkDraft(drafted({ days: "0", skips: "5" }), SAVED).bad).toEqual({ target: false, days: true, skips: false })
  })

  it("accepts for the seven floors of the seed every number that the seed has, and every number that the database accepts at its edges", () => {
    for (const setting of SETTINGS) {
      const check = checkDraft(draftOf(setting), setting)
      expect(check.values).toEqual({ target: setting.target, days: setting.days, skips: setting.skips })
      expect(check.changed).toBe(false)
    }
    expect(checkDraft({ target: "1440", days: "365", skips: "364" }, SAVED).values).toEqual({ target: 1440, days: 365, skips: 364 })
  })
})
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 1
FIND:
BEGIN TEXT
// The tests of src/components/FloorsScreen.tsx (Packet 13D, and a floor that opens in place: Packet 13E). The state is made by the real rules behind a fake database.
END TEXT
REPLACE WITH:
BEGIN TEXT
// The tests of src/components/FloorsScreen.tsx (Packet 13D, a floor that opens in place: Packet 13E, SKIP TODAY and the settings of a floor: Packet 13F). The state is made by the real rules behind a fake database.
END TEXT

### EDIT src/components/FloorsScreen.test.tsx 2
FIND:
BEGIN TEXT
    expect(openFloorsNow()).toEqual([4])
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})
END TEXT
REPLACE WITH:
BEGIN TEXT
    expect(openFloorsNow()).toEqual([4])
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
  })
})

describe("FloorsScreen: SKIP TODAY (Packet 13F)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  function skipButton(): HTMLButtonElement {
    const b = container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn") ?? null
    if (b === null) throw new Error("no SKIP TODAY button")
    return b
  }

  async function readAgain(): Promise<void> {
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  // closes the days from DAY0 on with the minutes given (a day not in the list has one session of "fallback" minutes)
  function score(days: number, minutes: number): void {
    for (let i = 0; i < days; i++) w.scores[new Date(Date.parse(DAY0 + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10)] = { minutes, sessions: 1 }
  }

  it("draws SKIP TODAY under today's score, ready to press, with no line and nothing said", async () => {
    await startedAt(DAY0)
    await mount()
    expect(skipButton().textContent).toBe("SKIP TODAY")
    expect(skipButton().disabled).toBe(false)
    expect(skipButton().getAttribute("aria-label")).toBe("SKIP TODAY")
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    expect(text(".ab-floors-skip [role=status]")).toBe("")
    const now = container?.querySelector(".ab-floors-now") ?? null
    const box = container?.querySelector(".ab-floors-skip") ?? null
    expect(now !== null && box !== null && (now.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0).toBe(true)
    expect(container?.querySelector(".ab-floors-head")?.contains(box)).toBe(true)
  })

  it("presses today's skip: the database holds it for today, and the button is drawn pressed and shut with no new visible word", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    expect(w.db.applies).toBe(1)
    expect(w.db.tables?.pendingSkip).toBe(DAY0)
    expect(skipButton().disabled).toBe(true)
    expect(skipButton().textContent).toBe("SKIP TODAY")
    expect(skipButton().getAttribute("aria-label")).toBe("SKIP TODAY, pressed")
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBe("on")
    expect(text(".ab-floors-skip [role=status]")).toBe("Skip pressed for today.")
    expect(all(".ab-floors-skipline")).toHaveLength(0)
  })

  it("does not send a second skip when the pressed button is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    await act(async () => {
      skipButton().click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(w.db.applies).toBe(1)
  })

  it("lights the day as a skip when it closes below the target, and then says that no skips are left", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await readAgain()
    expect(kindsOfHere().slice(0, 2)).toEqual(["skip", "today"])
    expect(text(".ab-floors-skipline")).toBe("No skips left in this attempt.")
    expect(skipButton().disabled).toBe(true)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
  })

  it("lights the day as a hit when a pressed skip still reaches the target, and the skip comes back (P2)", async () => {
    await startedAt(DAY0)
    await mount()
    await click("SKIP TODAY")
    w.scores[DAY0] = { minutes: 100, sessions: 1 }
    goTo("2026-03-02")
    await readAgain()
    expect(kindsOfHere().slice(0, 2)).toEqual(["hit", "today"])
    expect(skipButton().disabled).toBe(false)
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    await act(async () => {
      ;(all(".ab-floors-tap")[6] as HTMLElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(Array.from(container?.querySelectorAll(".ab-floors-row[data-here=\"on\"] .ab-floors-dot") ?? []).map((d) => d.getAttribute("data-on"))).toEqual(["on"])
  })

  it("says why in one line, with the words of the owner, when it is the last day of the floor", async () => {
    await startedAt(DAY0)
    score(13, 100)
    goTo("2026-03-14")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skip on a floor's last day.")
    expect(skipButton().getAttribute("aria-describedby")).toBe(container?.querySelector(".ab-floors-skipline")?.id)
  })

  it("says why in one line when the skip budget of the attempt is used", async () => {
    await startedAt(DAY0)
    await pressSkipToday(ports)
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skips left in this attempt.")
  })

  it("says why in one line on the day after a skip when the budget still has a skip (a stand-in floor with two skips)", async () => {
    await startedAt(DAY0)
    // the stand-in database is changed by hand so that attempt 1 has two skips (the real floors with two skips are 3 and 4)
    const tables = w.db.tables
    if (tables === null) throw new Error("not started")
    tables.settings[0].skips = 2
    tables.attempts[0].skips = 2
    await pressSkipToday(ports)
    w.scores[DAY0] = { minutes: 5, sessions: 1 }
    goTo("2026-03-02")
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(text(".ab-floors-skipline")).toBe("No skip the day after a skip.")
  })

  it("draws it shut with no line while a running timer holds a day open", async () => {
    await startedAt(DAY0)
    goTo("2026-03-04")
    w.open = { started_at: "2026-03-02T10:00:00+00:00", tz: "UTC", status: "running", paused_at: null, paused_seconds: 0, cap_at: "2099-01-01T00:00:00+00:00" }
    await mount()
    expect(skipButton().disabled).toBe(true)
    expect(all(".ab-floors-skipline")).toHaveLength(0)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
  })

  it("is not drawn while the floor waits for Move Up, and is back on the floor above", async () => {
    await startedAt(DAY0)
    score(14, 100)
    goTo("2026-03-15")
    await mount()
    expect(all(".ab-floors-skip")).toHaveLength(0)
    expect(all(".ab-floors-skipbtn")).toHaveLength(0)
    expect((await pressMoveUpFrom(ports, 1)).kind).toBe("done")
    await readAgain()
    expect(text(".ab-floors-num")).toBe("02")
    expect(skipButton().disabled).toBe(false)
  })

  it("keeps the button open and says so in one line when the press is lost, and works when it is pressed again", async () => {
    await startedAt(DAY0)
    await mount()
    w.down = new FloorsError("NO_CONNECTION")
    await click("SKIP TODAY")
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(w.db.tables?.pendingSkip).toBeNull()
    expect(skipButton().disabled).toBe(false)
    expect(container?.querySelector(".ab-floors-skip")?.getAttribute("data-pressed")).toBeNull()
    w.down = null
    await click("SKIP TODAY")
    expect(w.db.tables?.pendingSkip).toBe(DAY0)
    expect(skipButton().disabled).toBe(true)
  })
})

describe("FloorsScreen: the settings of a floor (Packet 13F)", () => {
  async function startedAt(day: string): Promise<void> {
    goTo(day)
    await startFloors(ports)
  }

  function rowOf(floor: number): Element {
    return all(".ab-floors-row")[7 - floor]
  }

  async function press(selector: string, floor: number): Promise<void> {
    await act(async () => {
      ;(rowOf(floor).querySelector(selector) as HTMLElement).click()
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  const openFloor = (floor: number) => press(".ab-floors-tap", floor)
  const pressGear = (floor: number) => press(".ab-floors-gear", floor)
  const pressSave = (floor: number) => press(".ab-floors-save", floor)

  function field(floor: number, key: "target" | "days" | "skips"): HTMLInputElement {
    const input = rowOf(floor).querySelector<HTMLInputElement>("#ab-floors-set-" + String(floor) + "-" + key)
    if (input === null) throw new Error("no field " + key)
    return input
  }

  async function type(floor: number, key: "target" | "days" | "skips", value: string): Promise<void> {
    const input = field(floor, key)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    await act(async () => {
      setter?.call(input, value)
      input.dispatchEvent(new Event("input", { bubbles: true }))
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  function saveShut(floor: number): boolean {
    return (rowOf(floor).querySelector(".ab-floors-save") as HTMLButtonElement).disabled
  }

  function facts(floor: number): string[] {
    return Array.from(rowOf(floor).querySelectorAll(".ab-floors-facts dd")).map((d) => d.textContent ?? "")
  }

  it("has a settings button only in the head of an opened floor, and no numbers to change until it is pressed", async () => {
    await startedAt(DAY0)
    await mount()
    expect(all(".ab-floors-gear")).toHaveLength(0)
    await openFloor(3)
    expect(all(".ab-floors-gear")).toHaveLength(1)
    const gear = rowOf(3).querySelector(".ab-floors-gear")
    expect(gear?.getAttribute("aria-label")).toBe("Settings of floor 3")
    expect(gear?.getAttribute("aria-expanded")).toBe("false")
    expect(all(".ab-floors-set")).toHaveLength(0)
    await pressGear(3)
    expect(gear?.getAttribute("aria-expanded")).toBe("true")
    expect(all(".ab-floors-set")).toHaveLength(1)
    await pressGear(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
  })

  it("shows Target, Days and Skips with the saved numbers, the line under each and the note of the owner", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    const set = rowOf(3)
    expect(Array.from(set.querySelectorAll(".ab-floors-flabel")).map((l) => l.textContent)).toEqual(["Target", "Days", "Skips"])
    expect(["target", "days", "skips"].map((k) => field(3, k as "target").value)).toEqual(["120", "28", "2"])
    expect(Array.from(set.querySelectorAll(".ab-floors-fline")).map((l) => l.textContent)).toEqual([
      "Score a day needs to be a hit.",
      "Days to clear this floor.",
      "Skips per attempt. Not on the last day, not two in a row.",
    ])
    expect(set.querySelector(".ab-floors-note")?.textContent).toBe("Changes start with your next attempt.")
    for (const label of Array.from(set.querySelectorAll<HTMLLabelElement>(".ab-floors-flabel"))) expect(set.querySelector("#" + label.htmlFor)).not.toBeNull()
    expect(field(3, "days").getAttribute("aria-describedby")).toBe("ab-floors-set-3-days-line")
    expect(field(3, "days").inputMode).toBe("numeric")
  })

  it("closes the numbers when the floor is closed or another is opened, and starts again from the saved numbers", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "target", "150")
    expect(field(3, "target").value).toBe("150")
    await openFloor(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
    await openFloor(3)
    expect(all(".ab-floors-set")).toHaveLength(0)
    await pressGear(3)
    expect(field(3, "target").value).toBe("120")
    await openFloor(5)
    expect(all(".ab-floors-set")).toHaveLength(0)
    expect(all(".ab-floors-gear")).toHaveLength(1)
  })

  it("keeps Save shut until a number really changes, drops what is not a digit, and marks a number that is not allowed", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    expect(saveShut(3)).toBe(true)
    await type(3, "target", "150")
    expect(saveShut(3)).toBe(false)
    await type(3, "target", "120")
    expect(saveShut(3)).toBe(true)
    await type(3, "target", "12a.5")
    expect(field(3, "target").value).toBe("125")
    for (const bad of ["0", "1441", ""]) {
      await type(3, "target", bad)
      expect(field(3, "target").getAttribute("aria-invalid"), "target " + bad).toBe("true")
      expect(field(3, "days").getAttribute("aria-invalid")).toBeNull()
      expect(saveShut(3)).toBe(true)
    }
    await type(3, "target", "120")
    await type(3, "skips", "28")
    expect(field(3, "skips").getAttribute("aria-invalid")).toBe("true")
    expect(field(3, "target").getAttribute("aria-invalid")).toBeNull()
    expect(saveShut(3)).toBe(true)
    await type(3, "skips", "27")
    expect(field(3, "skips").getAttribute("aria-invalid")).toBeNull()
    expect(saveShut(3)).toBe(false)
  })

  it("saves the three numbers for the next attempt: the attempt being climbed keeps its own, and the screen says it was saved", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    await type(1, "target", "80")
    await type(1, "days", "21")
    await type(1, "skips", "2")
    await pressSave(1)
    const tables = w.db.tables
    expect([tables?.settings[0].target, tables?.settings[0].days, tables?.settings[0].skips]).toEqual([80, 21, 2])
    expect([tables?.attempts[0].target, tables?.attempts[0].days, tables?.attempts[0].skips]).toEqual([60, 14, 1])
    expect(facts(1).slice(0, 2)).toEqual(["60", "14"])
    expect(rowOf(1).querySelectorAll(".ab-floors-day")).toHaveLength(14)
    expect(text(".ab-floors-set [role=status]")).toBe("Saved. Changes start with your next attempt.")
    expect(saveShut(1)).toBe(true)
    expect(rowOf(1).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBe("on")
    expect(field(1, "target").value).toBe("80")
    await type(1, "target", "81")
    expect(text(".ab-floors-set [role=status]")).toBe("")
    expect(rowOf(1).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBeNull()
  })

  it("gives a floor that is not reached its new numbers at once", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "days", "30")
    await type(3, "skips", "4")
    await pressSave(3)
    expect(facts(3).slice(0, 2)).toEqual(["120", "30"])
    expect(rowOf(3).querySelectorAll(".ab-floors-day")).toHaveLength(30)
    expect(Array.from(rowOf(3).querySelectorAll(".ab-floors-dot")).map((d) => d.getAttribute("data-on"))).toEqual(["on", "on", "on", "on"])
  })

  it("says in one line that it could not save, keeps the numbers that were typed, and saves nothing", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(3)
    await pressGear(3)
    await type(3, "target", "150")
    w.down = new FloorsError("NO_CONNECTION")
    await pressSave(3)
    expect(text(".ab-floors")).toContain("No connection. This is the last reading.")
    expect(field(3, "target").value).toBe("150")
    expect(text(".ab-floors-set [role=status]")).toBe("")
    expect(rowOf(3).querySelector(".ab-floors-save")?.getAttribute("data-done")).toBeNull()
    expect(w.db.tables?.settings[2].target).toBe(120)
    w.down = null
    expect(saveShut(3)).toBe(false)
    await pressSave(3)
    expect(w.db.tables?.settings[2].target).toBe(150)
  })

  it("leaves SKIP TODAY as it was when a setting is saved", async () => {
    await startedAt(DAY0)
    await mount()
    await openFloor(1)
    await pressGear(1)
    await type(1, "skips", "0")
    await pressSave(1)
    const button = container?.querySelector<HTMLButtonElement>(".ab-floors-skipbtn")
    expect(button?.disabled).toBe(false)
    expect(w.db.tables?.attempts[0].skips).toBe(1)
  })
})
END TEXT

## STEP 2: Edit the three documents
Same rules as Step 1.

### EDIT CODE_MAP.md 1
FIND:
BEGIN TEXT
how full today's window is, and what a screen reader hears for a floor, a day and the skip dots. Pure functions:
END TEXT
REPLACE WITH:
BEGIN TEXT
how full today's window is, what a screen reader hears for a floor, a day, the skip dots and the SKIP TODAY button, how that button looks for each answer of the rules (drawn or not, open or shut, pressed, and the one line that says why, in the words the owner locked), and the check of the three numbers of a floor that are typed in the settings against the limits that the database guards (floors_set_setting). Pure functions:
END TEXT

### EDIT CODE_MAP.md 2
FIND:
BEGIN TEXT
| the words of headLine, rowLabel, dayLabel and skipsLabel; never a rule (the rules are AB:FLOORS.RULES) |
END TEXT
REPLACE WITH:
BEGIN TEXT
| the words of headLine, rowLabel, dayLabel, skipsLabel, skipLabel and skipStatus; the three lines of SKIP_LINES and the labels, lines and note of SETTING_FIELDS and SETTING_NOTE (locked in DECISIONS_FLOORS.md sections 5 and 7: a test reads that file); TARGET_MAX and DAYS_MAX (the limits of the database: a test reads floors_schema.sql); never a rule (the rules are AB:FLOORS.RULES) |
END TEXT

### EDIT CODE_MAP.md 3
FIND:
BEGIN TEXT
Which floor is open is the only thing the screen remembers (it is not in the database and is not kept when the screen is left). The motion:
END TEXT
REPLACE WITH:
BEGIN TEXT
Since Packet 13F the button SKIP TODAY is under today's score: open when the rules allow a skip, shut with one line that says why (the three lines the owner locked), framed in the colour of the floor once it is pressed (no new word, no Undo), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button that opens its Target, Days and Skips as numbers to change, with the note that a change starts with the next attempt and a tick that saves (shut until a number really changes and every number is allowed; lit in the colour of the floor after it saved). The numbers shown there are the settings of the floor, which the next attempt copies, not the numbers of the attempt that is being climbed (F9). Which floor is open, and which floor's numbers are being changed, are the only things the screen remembers (they are not in the database and are not kept when the screen is left). The motion:
END TEXT

### EDIT CONNECTIONS.md 1
FIND:
BEGIN TEXT
the fields of FloorsView that the screen reads (status, state, looks, today, waitingOn, busy) or the buttons it presses (start, refresh) in useFloors.ts;
END TEXT
REPLACE WITH:
BEGIN TEXT
the fields of FloorsView that the screen reads (status, state, looks, today, skipBlocked, waitingOn, busy) or the buttons it presses (start, refresh, skip, setSetting) in useFloors.ts;
END TEXT

### EDIT CONNECTIONS.md 2
FIND:
BEGIN TEXT
the fields of TowerRow (cells, skips, skipsLeft) and TowerHead or DayCell in floorsView.ts;
END TEXT
REPLACE WITH:
BEGIN TEXT
the fields of TowerRow (cells, skips, skipsLeft) and TowerHead or DayCell in floorsView.ts; skipButton and its fields (show, enabled, pressed, line), SKIP_LINES, SETTING_FIELDS, SETTING_NOTE, checkDraft, TARGET_MAX and DAYS_MAX in floorsView.ts (the words are those of DECISIONS_FLOORS.md sections 5 and 7 and the limits are those of floors_set_setting in supabase/floors_schema.sql: tests read both files);
END TEXT

### EDIT CONNECTIONS.md 3
FIND:
BEGIN TEXT
the data attributes (data-kind, data-state, data-here, data-lit, data-status, data-open, data-on)
END TEXT
REPLACE WITH:
BEGIN TEXT
the data attributes (data-kind, data-state, data-here, data-lit, data-status, data-open, data-on, data-pressed, data-done)
END TEXT

### EDIT CONNECTIONS.md 4
FIND:
BEGIN TEXT
and the tests of floorsView and FloorsScreen. A new screen needs
END TEXT
REPLACE WITH:
BEGIN TEXT
and the tests of floorsView and FloorsScreen. A skip that is refused by the rules (skipBlock in floorsRules.ts) must stay a shut button here, and a number that the database refuses (BAD_SETTING) must stay a number that checkDraft refuses. A new screen needs
END TEXT

### EDIT CONNECTIONS.md 5
FIND:
BEGIN TEXT
or the menu has an entry that shows the placeholder
END TEXT
REPLACE WITH:
BEGIN TEXT
or the menu has an entry that shows the placeholder, a shut SKIP TODAY can be pressed, a skip button is drawn on a floor that waits for Move Up, a setting is sent that the database refuses (the owner then sees a problem line instead of a field marked wrong), or the numbers of the attempt that is being climbed change when a setting is saved
END TEXT

### EDIT CONNECTIONS.md 6
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function dayLabel(cell: DayCell): string {`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function dayLabel(cell: DayCell): string {`
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function skipButton(block: SkipBlock | null): SkipButton {`
- Anchor: `AB:FLOORS.VIEW @ src/lib/floorsView.ts = export function checkDraft(draft: SettingDraft, saved: FloorSetting): SettingCheck {`
END TEXT

### EDIT CONNECTIONS.md 7
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => setOpen(isOpen ? null : row.floor)}`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = setOpen(isOpen ? null : row.floor)`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onClick={() => void floors.skip()}`
- Anchor: `AB:FLOORS.SCREEN @ src/components/FloorsScreen.tsx = onSave={(target, days, skips) => floors.setSetting(row.floor, target, days, skips)}`
END TEXT

### EDIT CONNECTIONS.md 8
FIND:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-tower[data-open="on"] .ab-floors-tap {`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-tower[data-open="on"] .ab-floors-tap {`
- Anchor: `AB:FLOORS.SCREEN @ src/floors.css = .ab-floors-skip[data-pressed="on"] .ab-floors-skipbtn {`
END TEXT

### EDIT CONNECTIONS.md 9
FIND:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("closes the open floor when another is pressed, and when the same one is pressed again", async () => {`
END TEXT
REPLACE WITH:
BEGIN TEXT
- Anchor: `src/components/FloorsScreen.test.tsx = it("closes the open floor when another is pressed, and when the same one is pressed again", async () => {`
- Anchor: `src/components/FloorsScreen.test.tsx = it("is not drawn while the floor waits for Move Up, and is back on the floor above", async () => {`
- Anchor: `src/components/FloorsScreen.test.tsx = it("saves the three numbers for the next attempt: the attempt being climbed keeps its own, and the screen says it was saved", async () => {`
END TEXT

### EDIT CONNECTIONS.md 10
FIND:
BEGIN TEXT
and pressing the head again (or another head) closes it. The checker does not see how it looks.
END TEXT
REPLACE WITH:
BEGIN TEXT
and pressing the head again (or another head) closes it. Then, since Packet 13F: SKIP TODAY is under today's score (open on a day when a skip is allowed; shut with one line that says why on the last day of a floor, on the day after a skip and when the skips are used; framed in the colour of the floor once pressed, and then it cannot be pressed again; not drawn while a floor waits for Move Up). In an opened floor the settings button shows Target, Days and Skips as numbers: the tick is shut until a number really changes, a number that is not allowed is framed with a dashed line, saving lights the tick in the colour of the floor, and the numbers of the attempt you are on do not change (they start with the next attempt). The checker does not see how it looks.
END TEXT

### EDIT PROGRESS.md 1
FIND:
BEGIN TEXT
Nothing is pressed that changes Floors: no skip, no Move Up, no settings, no away sheet. The planner looked at it in headless Chromium (four states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll. NOT seen on a real phone, in Safari or in Firefox.

## Next
- Packet 13F (SKIP TODAY and the settings), then 13G (the away sheet), 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md.
END TEXT
REPLACE WITH:
BEGIN TEXT
Nothing is pressed that changes Floors: no skip, no Move Up, no settings, no away sheet. The planner looked at it in headless Chromium (four states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll. NOT seen on a real phone, in Safari or in Firefox.
- Packet 13F: SKIP TODAY and the settings of a floor (src/lib/floorsView.ts, src/components/FloorsScreen.tsx, src/floors.css and their two test files; CODE_MAP.md AB:FLOORS.VIEW and AB:FLOORS.SCREEN, CONNECTIONS.md C106 with seven anchors more and one changed). The button SKIP TODAY is under today's score: open when the rules allow a skip, shut with the owner's one line that says why (last day of the floor, day after a skip, skips used), framed in the colour of the floor once pressed (no new word and no Undo, P2: a pressed skip that still reaches the target closes as a hit and the skip comes back), and not drawn while a floor waits for Move Up or after the summit. An opened floor has a settings button: Target, Days and Skips as numbers to change, with the owner's lines and the note "Changes start with your next attempt.", and a tick that is shut until a number really changes and every number is allowed (1 to 1440 minutes, 1 to 365 days, skips from 0 to days - 1: the limits of the database). The numbers of the attempt that is being climbed do not change when a setting is saved (F9). The planner looked at it in headless Chromium (seven states, a phone and a laptop size, a stand-in database): no console error, no sideways scroll, every control 44 px, the fields 16 px. NOT seen on a real phone, in Safari or in Firefox, and not run against the real Supabase.

## Next
- Packet 13G (the away sheet), then 13H (HOLD TO MOVE UP), 13I (the card on the Overview), see FLOORS_V2_PACKET_PLAN.md.
END TEXT

## STEP 3: Check that the eight files are exactly right
Run this ONE command (it prints one line per file: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("src/lib/floorsView.ts","src/components/FloorsScreen.tsx","src/floors.css","src/lib/floorsView.test.ts","src/components/FloorsScreen.test.tsx","CODE_MAP.md","CONNECTIONS.md","PROGRESS.md")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these eight lines:
```
src/lib/floorsView.ts fc72577586314a5a6ef4a710bea1b9100ee50579102516bdcfae2fd18f190c40
src/components/FloorsScreen.tsx 1c3e7551e575ca0f93e2c0adac6e346fceffdc4f113c117d18ed49fc27f9f6c0
src/floors.css 4a0c89a0a336f82d2e94ad1dd66627f9a64f5bd48607040c2d818aff8cba67c4
src/lib/floorsView.test.ts ce4b8b98c55be56b7da45e7e1e45854b63be8a9f422aa2883740c2c820a0dee0
src/components/FloorsScreen.test.tsx 1a5cff9a2f0539d33b9a1b9fad51f1164d76924cb0933fcce1e563181058df4d
CODE_MAP.md 0583d05b4e030ffa8a62005f42500a627351698babb6b9eae40463c2f7dda549
CONNECTIONS.md ab98ce4227bb3b7fc2272e858170f68d937c477815a77ccd0de764f77886a6e5
PROGRESS.md 0e1e1db69142b04a202c09f186dc83faa480ef451190edd26ffb067e2bfae6e2
```
If a fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content <path>).Count` for each different file. Do not fix the file. (Expected line counts: floorsView.ts 278, FloorsScreen.tsx 378, floors.css 745, floorsView.test.ts 473, FloorsScreen.test.tsx 774, CODE_MAP.md 183, CONNECTIONS.md 1798, PROGRESS.md 163.)

## STEP 4: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1038 anchors, 509 classes, 145 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4119 passed (4119)`. It may take 2 to 5 minutes (97 files, one worker each): that is not a failure. If a test fails with `timed out`: STOP and report the name of the test and the time it took.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add src/lib/floorsView.ts src/components/FloorsScreen.tsx src/floors.css src/lib/floorsView.test.ts src/components/FloorsScreen.test.tsx CODE_MAP.md CONNECTIONS.md PROGRESS.md`
   If `packets/PACKET_13F_SKIP_AND_SETTINGS.md` exists in the project, also add it by name.
7. `git commit -m "13F: SKIP TODAY and the settings of a floor (the button under today's score with the one line that says why it is shut; in an opened floor Target, Days and Skips to change, from the next attempt)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The eight fingerprint lines of Step 3 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the same untracked files as in Step 0; `packets/PACKET_13F_SKIP_AND_SETTINGS.md` is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13F`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (a try-out; nothing to run in Supabase)
**Read this first: two of these presses are real, and SKIP TODAY has no Undo.** A pressed skip is stored for today. If you reach the day's target anyway, the day closes as a hit and the skip comes back (P2: nothing is lost). If you do not, the day closes as a skip and one of the floor's skips is used. So try SKIP TODAY on a day when you will reach the target anyway, or on a day you really would skip. Saving a setting is real as well: it changes the setting in the database for the NEXT attempt and nothing in the attempt you are on. To put a floor back, type its old numbers and save (floor 1: 60 / 14 / 1, floor 2: 90 / 21 / 1, floor 3: 120 / 28 / 2, floor 4: 180 / 35 / 2, floor 5: 240 / 42 / 3, floor 6: 270 / 49 / 3, floor 7: 300 / 56 / 3 for Target / Days / Skips). The tower can only be seen after START FLOORS (Part 2 of Packet 13D); if you have not pressed it yet, press it only on the day you want Floors to begin. The planner's screenshots (in the checkpoint zip, folder `lab_13F/shots`) show every state below, so you can judge the look without pressing anything.
1. `git pull`, `npm install`, `npm run dev`. Sign in, Menu, **Floors** (`#floors`).
2. Look under today's score: a full-width button SKIP TODAY. On an ordinary day it is bright and can be pressed. Press it (see the paragraph above): it must turn into a frame in the colour of your floor and cannot be pressed again, and reloading the page must show it still pressed. (It has no new word on purpose: see decision 2 below.)
3. The shut states need the right day, so you will meet them as you climb: on the LAST day of a floor the button is shut with "No skip on a floor's last day." under it; the day after a skip, "No skip the day after a skip."; when the skips of the attempt are used, "No skips left in this attempt.". When the floor is complete and waits for Move Up, the button is not there at all. The screenshots show the first three.
4. Open a floor (press its head). At the right of its name there is a small settings button (two sliders). Press it: Target, Days and Skips appear as three numbers, each with its line, and under them "Changes start with your next attempt." and a round-cornered tick. Type in a number: only digits go in; a number that is not allowed (a target of 0 or over 1440, days over 365, skips equal to or over the days) gets a dashed white frame and the tick stays shut. Change one number to an allowed one: the tick turns bright. Press it: the tick turns to the colour of the floor and stays so until you type again.
5. After saving on the floor you are on, look at the three facts above the boxes (TARGET, DAYS, SKIPS): they must NOT change (they are the numbers of the attempt you are climbing). Do the same on a floor you have not reached (try floor 7, Target 300 to 301 and back): its facts and its number of days change at once. Press the settings button again, or the head of the floor: the boxes close, and when you open them again they show the saved numbers.
6. Do it on your PHONE (`npm run dev -- --host`, same Wi-Fi) and on the laptop. Judge: that SKIP TODAY is easy to hit with a thumb, that the number keypad comes up when you touch a box, that the page does NOT zoom in when you touch a box, that the boxes and the tick fit without being cut, that the line under a shut button is readable, and that the Menu button does not cover anything.
7. Still nothing here moves you up or opens an away sheet: that is correct for this packet.

## WHAT THIS ADDS (for the planner and later packets)
- `src/lib/floorsView.ts` (AB:FLOORS.VIEW): `skipButton(block)` gives how the button looks for each answer of the rules' `skipBlock` (`SkipButton`: show, enabled, pressed, line), with the three locked lines in `SKIP_LINES`; `skipLabel` and `skipStatus` (what a screen reader hears); `SETTING_FIELDS` and `SETTING_NOTE` (the labels, lines and note of DECISIONS_FLOORS.md section 5); `draftOf` and `checkDraft` (the typed numbers against the limits `TARGET_MAX` = 1440 and `DAYS_MAX` = 365 and skips below days, and whether anything changed). It decides no rule: whether a skip is allowed stays `skipBlock` in floorsRules.ts.
- `src/components/FloorsScreen.tsx` and `src/floors.css` (AB:FLOORS.SCREEN): `.ab-floors-skip` with `.ab-floors-skipbtn` (and `data-pressed="on"`) in the header; `.ab-floors-gear` in `.ab-floors-phead` of an opened floor; `SettingsEditor` (`.ab-floors-set`, `.ab-floors-field`, `.ab-floors-input`, `.ab-floors-save` with `data-done="on"`, `.ab-floors-note`); `.ab-floors-sr` for words that only a screen reader hears. The buttons call `floors.skip()` and `floors.setSetting()` of the hook as they are.
- `CONNECTIONS.md` C106 has seven anchors more and one changed (the open/close anchor lost its `onClick={() => ` start, because the handler now has two lines), longer lists of what to change and forget, and a longer check by hand. `CODE_MAP.md` and `PROGRESS.md` say what 13F added.
- Tests: 31 are new (12 for the view, 19 for the screen). No test of an earlier packet was changed.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **Where SKIP TODAY is:** in the header, under today's score, full width, 48 px high, always there while a floor is being climbed (not inside a floor that has to be opened). The planner chose it because a skip is about today and the header is the one place that is always on screen.
2. **A pressed skip has no word.** It is shut and framed in the floor's colour, as a skipped day is in the tower; for a screen reader it says "SKIP TODAY, pressed" and "Skip pressed for today.". DECISIONS_FLOORS.md section 7 gives words only for the three refusals and says no other new words without your ok, so the planner added none. **This is the one to look at first:** on floor 1 (grey) the frame is faint. If you want a word (for example under the button), say which and the planner will write it.
3. **Which refusals have a line.** Only the three of section 7. A day that is not closed yet (a timer from an earlier day is still running) shuts the button with no line, because the screen already says it in its own line under the tower. While a floor waits for Move Up, and after the summit, the button is not drawn (Move Up is Packet 13H).
4. **Where the settings are:** in the head of an opened floor (section 5: one place per floor), behind a small sliders button at the right of the name, so a floor that you only look at stays as 13E drew it. One floor's numbers are open at a time, and they start again from the saved numbers every time they are opened.
5. **Which numbers the boxes show:** the SETTINGS of the floor (what the next attempt will copy), not the numbers of the attempt that is being climbed. After a save the facts above (TARGET, DAYS, SKIPS) change at once for a floor that is not reached and do NOT change for the floor you are on or a floor you cleared (F9); the note says so.
6. **No Save word, and no Saved word.** Section 5 locks Target, Days, Skips and the note; it has no word for saving. The save button is a tick (its name for a screen reader is "Save settings of floor 3"); after a save it stays lit in the floor's colour until the next number is typed, and a screen reader hears "Saved. Changes start with your next attempt.". The planner chose colour over a new word for the same reason as in 2. Please say ok to these screen-reader words: "SKIP TODAY, pressed", "Skip pressed for today.", "Settings of floor 3", "Save settings of floor 3", "Saved. Changes start with your next attempt.".
7. **The limits** 1 to 1440 (target), 1 to 365 (days) and skips from 0 to days - 1 are the PLACEHOLDERS of `floors_set_setting` in supabase/floors_schema.sql (the file says so in its header). They were not invented here: a test reads that SQL line and fails if the screen's numbers and the database's ever differ. If you want other limits (for example a target of at most 600), say so: the database and `TARGET_MAX` change together, in one packet.
8. **Plain text boxes, not number boxes.** The boxes are `type="text"` with `inputmode="numeric"` (the number keypad on a phone) and only digits are accepted, so there are no spin arrows, no mouse-wheel change, and no "e" or "-". They are 16 px so that a phone does not zoom in when one is touched, and 44 px high.
9. **A lost press.** If the connection is lost when SKIP TODAY or the tick is pressed, nothing is sent and the screen says so in the line it already had ("No connection. This is the last reading."). That line is under the tower, so on a long open floor it can be below the screen. The planner left it; a better place for it is a later decision.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a fresh clone of learn-12B2 at 4148995: the four checks of Step 4 (numbers above), a run of the whole `npx vitest run` (`Test Files  97 passed (97)`, `Tests  4119 passed (4119)`), and `npx oxlint` (0 errors, 30 warnings, the same 30 as before this packet; none in the files changed). 31 tests are new (12 for the view, 19 for the screen). The screen tests go through the real rules, the real hook and the stand-in database of floorsFakeDb.ts, so a pressed skip really is stored for today, closes as a skip or (P2) as a hit, and a saved setting really reaches the database and leaves the attempt alone.
- The new tests were checked by breaking the code on purpose, six ways: the button open when the rules refuse, skips allowed to equal days, the save sending days and target swapped, the settings staying open when a head is pressed, the button drawn while a floor waits for Move Up, and a pressed skip not drawn as pressed. Each was caught by at least one test, and the code was put back.
- Looked at in a real browser (headless Chromium 158 through Playwright, a throwaway page that is NOT in the repository, with the stand-in database): seven states (day 1, pressed, last day, skips used, day after a skip, waiting for Move Up, mid-climb on floor 3), at 390 x 844 (touch, 2x) and 1280 x 800, with the settings opened, a bad number typed, and a number saved. No sideways scroll, no console error or warning, every button and box 44 px or more, the fields 16 px, the facts of the attempt unchanged after a save. The screenshots were looked at. They are in the checkpoint zip.
- NOT tested: a real phone (the 16 px field against iPhone zoom was reasoned, not tried), Safari, Firefox; the real Supabase (the app's calls `floors_apply` and `floors_set_setting` were run only against the stand-in database; the SQL was not changed); reduced motion in a browser (the rule is in the CSS and was read, not run); the PowerShell commands of this packet (the fingerprints were worked out in the sandbox with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text); pushing (the planner cannot push to your repository).
