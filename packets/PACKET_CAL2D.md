# PACKET CAL2D: THE TRACK VIEW AND ITS DOCK

Paste this one line into the agent: Execute packets/PACKET_CAL2D.md exactly as written. Do not decide anything.

Kind: change of 13 files (9 changed, 4 new), copied from a zip. No new package. SQL: No SQL. Written by the planner on 2026-12-21. This is packet 4 of 4 (CAL2A, CAL2B, CAL2C, CAL2D, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL2D.md` (this file) and `PACKET_CAL2D_FILES.zip` (the 13 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet CAL2C (its message starts with `CAL2C:`).

Already tried by the planner on a fresh clone of the start commit: the zip was unzipped over it, the 13 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 128 tags, 273 places` and `CONNECTIONS OK: 119 connections, 1201 anchors, 693 classes, 184 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  122 passed (122)` and `Tests  5188 passed (5188)`; `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors`.

## WHY (in short)
The Track tab was shown shut. The owner approved the replica with a floating dock for its filters.

## GOAL
After this packet the Track tab works: the month as Lines or as Week bars, with a dock for Show, Status, Regions and Longest first.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_CAL2D_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `CAL2C:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md`. A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/lib/calendarTrack.ts"`. Expected: `True`.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (`npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_CAL2D_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.
Then check that none of the 4 new files exists yet: `Test-Path src/components/CalendarDock.tsx, src/components/CalendarTrack.tsx, src/components/CalendarTrackBars.tsx, src/components/CalendarTrackLines.tsx`. Expected: 4 lines, all `False`. If any is `True`: STOP and report the raw output.

## STEP 1: Unzip the 13 files over the project
Run this ONE command:
```
Expand-Archive -Path "packets/PACKET_CAL2D_FILES.zip" -DestinationPath "." -Force
```
The 9 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `DECISIONS_CALENDAR.md`
- `PROGRESS.md`
- `src/calendar.css`
- `src/components/CalendarScreen.test.tsx`
- `src/components/CalendarScreen.tsx`
- `src/lib/calendarTrack.test.ts`
- `src/lib/calendarTrack.ts`

The 4 new files:
- `src/components/CalendarDock.tsx`
- `src/components/CalendarTrack.tsx`
- `src/components/CalendarTrackBars.tsx`
- `src/components/CalendarTrackLines.tsx`

Then run `git status --short`. Expected: exactly 9 lines that start with ` M`, one for each changed file above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus the 4 new files above) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 9: STOP and report the raw output.

## STEP 2: Check that the 13 files are exactly right
Run this ONE command (it prints 13 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","DECISIONS_CALENDAR.md","PROGRESS.md","src/calendar.css","src/components/CalendarDock.tsx","src/components/CalendarScreen.test.tsx","src/components/CalendarScreen.tsx","src/components/CalendarTrack.tsx","src/components/CalendarTrackBars.tsx","src/components/CalendarTrackLines.tsx","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 13 lines:
```
CODE_MAP.md eaf34d5d1f22e2d27dd6e7f41227221bfa12c09fa9b2f822e9383501b1bff8e6
CONNECTIONS.md ebac296e48c1efed4a41eb755725de71014050d7029521545430f02455994849
DECISIONS_CALENDAR.md e66c65ea89c37769db1aa34f00b54a0aeaf6f8c3cfd6164792340eed6081b378
PROGRESS.md 6e5fb01cb6f2cea12ed18887c30c879f6b7168f3528264a49d58c74ef7bd7f0e
src/calendar.css 0b40092332a9dfbba9030b14b4b6f60448ae96c59970172c62dd18a6df43f5fb
src/components/CalendarDock.tsx b6829b5265dd18925bc516c804cc2a5be6fd471b46a314b8abf76dd0a98c5412
src/components/CalendarScreen.test.tsx 562766149cf26cc2ecad001641a5534eb24b5c91e7956321918452be690a2634
src/components/CalendarScreen.tsx da815c9ff35b42e13ab32a9232c6a4407c40649fab5973e61f6498cd91050e60
src/components/CalendarTrack.tsx d47892b009f61ab2d19e30fc750042dce0db24405af0a6d66618603408b5d8ce
src/components/CalendarTrackBars.tsx 32937cffb931f6cf40b96890404294f7226d274e0cc82ee6b80fe9aab0e2ab00
src/components/CalendarTrackLines.tsx 4cc46e18014835a872a02dd9c08c5f8c2ecf30c9a9208bb578a7fc2e8db67137
src/lib/calendarTrack.test.ts b3843e55c8d379c987b2ca5996e9f369617fcb9dbc298a492ed583bd1f05086b
src/lib/calendarTrack.ts fad7b36d45f4b54921036cc7de9a377bb11fc98a48da0ce97dbc7d58649715a2
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 128 tags, 273 places` and `CONNECTIONS OK: 119 connections, 1201 anchors, 693 classes, 184 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  122 passed (122)` and ONE of these two lines: `Tests  5188 passed (5188)` (a machine with Python), or `Tests  5184 passed | 4 skipped (5188)` (a machine without Python: 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design). Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md DECISIONS_CALENDAR.md PROGRESS.md src/calendar.css src/components/CalendarDock.tsx src/components/CalendarScreen.test.tsx src/components/CalendarScreen.tsx src/components/CalendarTrack.tsx src/components/CalendarTrackBars.tsx src/components/CalendarTrackLines.tsx src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts`
   If `packets/PACKET_CAL2D.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "CAL2D: the Track view (Lines and Week bars) and its floating dock (Show, Status, Regions, Longest first); the Track button is open; filter, row and bar rules in calendarTrack.ts with tests; calendar.css; CODE_MAP, CONNECTIONS C119, DECISIONS_CALENDAR, PROGRESS"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 13 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE CAL2D`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND
1. After the deploy: Calendar, Track. Lines: rows for the Oath, sleep, water, face, the floor and each region. Tap a day in a row: the line under the title says what that day was.
2. Press Weeks: the regions are bars over the days. Open the dock and try Status and Regions. Escape or a tap outside closes it.
3. Do the same on the phone and say if something does not fit. Say if the colour of a running region is right: on a good day it is the colour of a passed one.

## WHAT THIS CHANGES
New `CalendarTrack.tsx`, `CalendarTrackLines.tsx`, `CalendarTrackBars.tsx`, `CalendarDock.tsx`; `calendarTrack.ts` (filters, rows, lanes; a region key the app does not know is left out); `CalendarScreen.tsx`, `calendar.css`, `CODE_MAP.md`, `CONNECTIONS.md` (C119), `DECISIONS_CALENDAR.md` (section 11 for Track, sections 5 to 7 and 10), `PROGRESS.md`, tests.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT: A set-aside region is grey and listed under All only until its limit; from the limit it is late.
- DEFAULT: The filters are not saved.
- DEFAULT: A running region has the accent colour of today's condition, as in the replica.

## WHAT WAS TESTED AND WHAT WAS NOT
Unit and screen tests (jsdom). Track was looked at in a headless browser at 320, 390, 760 and 1280 px with made-up data; not on a real phone.
