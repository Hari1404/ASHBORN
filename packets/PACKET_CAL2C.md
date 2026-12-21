# PACKET CAL2C: THE OATH ON THE CALENDAR, FLOORS WITH SKIP, MISS AND THE DAY OF THE ATTEMPT, ONE LAYER AT A TIME

Paste this one line into the agent: Execute packets/PACKET_CAL2C.md exactly as written. Do not decide anything.

Kind: change of 14 files (all 14 changed, none new), copied from a zip. No new package. SQL: No SQL. Written by the planner on 2026-12-21. This is packet 3 of 4 (CAL2A, CAL2B, CAL2C, CAL2D, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL2C.md` (this file) and `PACKET_CAL2C_FILES.zip` (the 14 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet CAL2B (its message starts with `CAL2B:`).

Already tried by the planner on a fresh clone of the start commit: the zip was unzipped over it, the 14 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 126 tags, 267 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 180 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  122 passed (122)` and `Tests  5172 passed (5172)`; `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors`.

## WHY (in short)
The approved replica shows the Oath beside the habits and the floors, one at a time, so that a tile stays readable.

## GOAL
After this packet the Month has three chips (Oath, Habits, Floors), one on at a time with Habits first; the card of a day lists all three; the Year shows the day colour or one of the three.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_CAL2C_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `CAL2B:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md`. A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/lib/calendarTrack.ts"`. Expected: `True`.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (`npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_CAL2C_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.

## STEP 1: Unzip the 14 files over the project
Run this ONE command:
```
Expand-Archive -Path "packets/PACKET_CAL2C_FILES.zip" -DestinationPath "." -Force
```
The 14 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `src/calendar.css`
- `src/components/CalendarBadges.test.tsx`
- `src/components/CalendarBadges.tsx`
- `src/components/CalendarScreen.test.tsx`
- `src/components/CalendarScreen.tsx`
- `src/components/CalendarYear.tsx`
- `src/lib/calendarLayers.test.ts`
- `src/lib/calendarLayers.ts`
- `src/lib/calendarTrack.test.ts`
- `src/lib/calendarTrack.ts`
- `src/lib/useCalendar.test.tsx`
- `src/lib/useCalendar.ts`

Then run `git status --short`. Expected: exactly 14 lines that start with ` M`, one for each changed file above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 14: STOP and report the raw output.

## STEP 2: Check that the 14 files are exactly right
Run this ONE command (it prints 14 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","src/calendar.css","src/components/CalendarBadges.test.tsx","src/components/CalendarBadges.tsx","src/components/CalendarScreen.test.tsx","src/components/CalendarScreen.tsx","src/components/CalendarYear.tsx","src/lib/calendarLayers.test.ts","src/lib/calendarLayers.ts","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts","src/lib/useCalendar.test.tsx","src/lib/useCalendar.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 14 lines:
```
CODE_MAP.md 0405a295c8e350b7f48d6d54b751a87beb8c94de67fa39877acec6094cbe58b3
CONNECTIONS.md 1c59ce91d69f5974b3e6332b1e35355b47f6137f529cad7ba78b25e46e956d6c
src/calendar.css 2ca8f97dfca90c482a1a2271f5a62dbdd0c2d5fb15e17655ea0d8516b2e327b8
src/components/CalendarBadges.test.tsx 09f4f654c7e8f98cf7bc54ad773bfba257183f848fc0d40b1edaf1ae4ee4b114
src/components/CalendarBadges.tsx 5ac17900c664c3789ae847f749369e45c8a7b0821e3384f634cb966d4e1b28f1
src/components/CalendarScreen.test.tsx cf353c9649fead7ae4d82bd3055ba96fe3a3aa18125ebd8f77cc744855939b2d
src/components/CalendarScreen.tsx 0b66631e5096a219517987bb493f6bff3a4c95ca29b9f9377a0791271f513bb7
src/components/CalendarYear.tsx 05e8fe1b3a414e6239b2ca013f423a52c9d238f3a35b3d1a6e69c7c0b0edc0e2
src/lib/calendarLayers.test.ts 8a9d72bfe050645f1e7288a7fab4062d637c2b2e3edd16f9e99f81d75f548d33
src/lib/calendarLayers.ts 552400452327e7276e4561414411dc2fca66285b583647b6c583228499a0ed28
src/lib/calendarTrack.test.ts d96fb9e714ff194fe517581bbb8833e3c8d77f417e0ee60b03c546deca932677
src/lib/calendarTrack.ts ab94be74c1d7e686a2ed0127a23daca35651a77875db51c7957cbe05cc9af137
src/lib/useCalendar.test.tsx e0ca9a43526e1b7c2e29a292ee8f622267cecf92d10636916994938fc7ef54e6
src/lib/useCalendar.ts 8f4debd95a1b0d2cd18b1da9e5abc3c54fbc7695ef06bacccd84f31b076480df
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 126 tags, 267 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 180 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  122 passed (122)` and ONE of these two lines: `Tests  5172 passed (5172)` (a machine with Python), or `Tests  5168 passed | 4 skipped (5172)` (a machine without Python: 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design). Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md src/calendar.css src/components/CalendarBadges.test.tsx src/components/CalendarBadges.tsx src/components/CalendarScreen.test.tsx src/components/CalendarScreen.tsx src/components/CalendarYear.tsx src/lib/calendarLayers.test.ts src/lib/calendarLayers.ts src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts src/lib/useCalendar.test.tsx src/lib/useCalendar.ts`
   If `packets/PACKET_CAL2C.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "CAL2C: the Oath layer (badge with the day of the run, red cross when broken; card line), Floors with a skip and a miss picture and the day of the attempt, one layer at a time in the Month (Habits first), the card lists every layer, the Year shows the day colour or one layer; legend of Floors"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 14 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE CAL2C`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND
1. After the deploy: Calendar, Month. Press Oath, Habits, Floors: only that one's badges show. The Oath badge is the day of the run, or a red cross on the day it broke.
2. Tap a day: the card lists the Oath, the habits and the floor with its day number.
3. Year: try the four chips. (The Oath stays empty until the SQL of CAL2B has been run.)

## WHAT THIS CHANGES
`calendarLayers.ts` (the Oath layer, floor lines), `calendarTrack.ts` (a region row also says open, passed or set aside), `CalendarBadges.tsx`, `CalendarScreen.tsx`, `CalendarYear.tsx`, `useCalendar.ts`, `calendar.css`, `CODE_MAP.md`, `CONNECTIONS.md`, tests.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT: One layer at a time in the Month, Habits first.
- DEFAULT: The card of a day lists all layers, also the ones that are not on.

## WHAT WAS TESTED AND WHAT WAS NOT
Unit and screen tests (jsdom). The Month with its chips, the card and the Year were looked at in a headless browser at 320, 390 and 1280 px with made-up data (as they are after CAL2D); not on a real phone.
