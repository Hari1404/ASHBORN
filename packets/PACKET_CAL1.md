# PACKET CAL1: THE CALENDAR (#calendar: the Month and the Year views, the layers Habits and Floors, the card of a day; one read-only database function)

Paste this one line into the agent: Execute packets/PACKET_CAL1.md exactly as written. Do not decide anything.

Kind: change of 25 files (5 changed, 20 new), copied from a zip. No new package. SQL: `supabase/calendar.sql` and `supabase/calendar_verify.sql`, run by the owner in Part 2 (the agent runs no SQL). Written by the planner on 2026-12-21. Part 1 is done by the agent (unzip, check, ONE commit, push). Part 2 is the SQL and a look at the app by the owner. This is packet 3 of 3 (DAYCOLOUR, OATH4, CAL1, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL1.md` (this file) and `PACKET_CAL1_FILES.zip` (the 25 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet OATH4 (its message starts with `OATH4:`).

Already tried by the planner on a fresh copy of the start commit: the zip was unzipped over it, the 25 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 125 tags, 265 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  121 passed (121)` and `Tests  5125 passed (5125)` (the planner's machine has Python; on a machine without Python 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design and the line reads `Tests  5121 passed | 4 skipped (5125)`); `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors` (the same 29 as before the change).

## WHY (in short)
The menu item Calendar was a placeholder with a moving background. The owner wants to see every day at once (Month and Year), coloured by how the day went, with the habit levels, and to be able to add something to it later without rewriting the screen.

## GOAL
After this packet #calendar is a real screen: the Month (a tile for every day, a summary tile for every week, four tiles to a row on a phone), the Year (twelve blocks of small squares) and the card of a day. A new thing is added in three places and no screen code: one key in `calendar_range`, one reader, one object in `CALENDAR_LAYERS`.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_CAL1_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `OATH4:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet never touches it). A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/components/OathLevels.tsx"`. Expected: `True` (the packet before this one is in). If `False`: STOP and say that the packets must be done in the order DAYCOLOUR, OATH4, CAL1.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_CAL1_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.
Then check that none of the 20 new files exists yet: `Test-Path DECISIONS_CALENDAR.md, src/calendar.css, src/components/CalendarBadges.test.tsx, src/components/CalendarBadges.tsx, src/components/CalendarMonth.test.tsx, src/components/CalendarMonth.tsx, src/components/CalendarScreen.test.tsx, src/components/CalendarScreen.tsx, src/components/CalendarYear.test.tsx, src/components/CalendarYear.tsx, src/lib/calendarApi.test.ts, src/lib/calendarApi.ts, src/lib/calendarLayers.test.ts, src/lib/calendarLayers.ts, src/lib/calendarRules.test.ts, src/lib/calendarRules.ts, src/lib/useCalendar.test.tsx, src/lib/useCalendar.ts, supabase/calendar.sql, supabase/calendar_verify.sql`. Expected: 20 lines, all `False`. If any is `True`: STOP and report the raw output.

## STEP 1: Unzip the 25 files over the project
Run this ONE command (the zip holds the 25 files below with their paths inside the project, so they land in place; the 5 changed ones replace the old ones):
```
Expand-Archive -Path "packets/PACKET_CAL1_FILES.zip" -DestinationPath "." -Force
```
The 5 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `PROGRESS.md`
- `src/components/SignedInStub.test.tsx`
- `src/components/SignedInStub.tsx`

The 20 new files:
- `DECISIONS_CALENDAR.md`
- `src/calendar.css`
- `src/components/CalendarBadges.test.tsx`
- `src/components/CalendarBadges.tsx`
- `src/components/CalendarMonth.test.tsx`
- `src/components/CalendarMonth.tsx`
- `src/components/CalendarScreen.test.tsx`
- `src/components/CalendarScreen.tsx`
- `src/components/CalendarYear.test.tsx`
- `src/components/CalendarYear.tsx`
- `src/lib/calendarApi.test.ts`
- `src/lib/calendarApi.ts`
- `src/lib/calendarLayers.test.ts`
- `src/lib/calendarLayers.ts`
- `src/lib/calendarRules.test.ts`
- `src/lib/calendarRules.ts`
- `src/lib/useCalendar.test.tsx`
- `src/lib/useCalendar.ts`
- `supabase/calendar.sql`
- `supabase/calendar_verify.sql`

Then run `git status --short`. Expected: exactly 5 lines that start with ` M`, one for each of the 5 changed files above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus the 20 new files above) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 5: STOP and report the raw output.

## STEP 2: Check that the 25 files are exactly right
Run this ONE command (it prints 25 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","DECISIONS_CALENDAR.md","PROGRESS.md","src/calendar.css","src/components/CalendarBadges.test.tsx","src/components/CalendarBadges.tsx","src/components/CalendarMonth.test.tsx","src/components/CalendarMonth.tsx","src/components/CalendarScreen.test.tsx","src/components/CalendarScreen.tsx","src/components/CalendarYear.test.tsx","src/components/CalendarYear.tsx","src/components/SignedInStub.test.tsx","src/components/SignedInStub.tsx","src/lib/calendarApi.test.ts","src/lib/calendarApi.ts","src/lib/calendarLayers.test.ts","src/lib/calendarLayers.ts","src/lib/calendarRules.test.ts","src/lib/calendarRules.ts","src/lib/useCalendar.test.tsx","src/lib/useCalendar.ts","supabase/calendar.sql","supabase/calendar_verify.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 25 lines:
```
CODE_MAP.md b45a40ca74358026bdd9f33885390acb24795e423e2dbc61fbbc2518a11bf486
CONNECTIONS.md 51ee4d8de6f9fee2657564f89725df89bbc7dd0da27483819704b9c02f8625fb
DECISIONS_CALENDAR.md d58a83e7975a8a62e0fa90b7bceece0496e909ec7692f099b04ce24c8e26226f
PROGRESS.md 7cc60c1ed0e70408304dfec603064078d962ff0781f6360ff12071950c969d75
src/calendar.css 9cb170ed59ec371ce52fb6631a1468ab185939cdc4bd15c7e35798696b71f0f5
src/components/CalendarBadges.test.tsx f62d858f786ac5e1c19ea47cee36878d2ebe37ac3bd782f4bd2c5d5d2b9164af
src/components/CalendarBadges.tsx cc5c1451a897ead6291fe6919a301ab97a502d342b909d94c66edd4b14d64afa
src/components/CalendarMonth.test.tsx c026679662cdafa11fe0a9bb6a40220ece70fe1bb25b0b891692ff5410a55f59
src/components/CalendarMonth.tsx 349a7f16a6caa808158d7afb273449c177319c2c5ee7a60b423768b30638da28
src/components/CalendarScreen.test.tsx f6490db7ccb34d35e815f6ed65b053993bdacedc71fd9dde06efce6c217f18a8
src/components/CalendarScreen.tsx d1a771ddf453a08477ecc4be42e4bcd5ed4c382ab02b25469bb2e23237880fec
src/components/CalendarYear.test.tsx 6fb21c9d2cde1b481d49921e2fc469d6ee831abbcb659a638fe6b7e0f9e92ebc
src/components/CalendarYear.tsx e5a04aa127969e3d6cabbb4d0b411b2c8552c4f5cb0dfcabb863a41ba0ee80a9
src/components/SignedInStub.test.tsx 14314f3804a19dad2a40c7d3c3e809b39f45dfc9906db759e08212ffbdbe7446
src/components/SignedInStub.tsx 7abe5137f61a4aaeb0b2f1bdb05cd09e364b225a9e9081049478415af5b01e4f
src/lib/calendarApi.test.ts 31fb2e7791bb9bf44cccd895ec20cf3b4c9d2e92a28ebb4ae4106e815ba5fb13
src/lib/calendarApi.ts 598f19d9d39fdda4e03826945d43c4d2f0941f35cf8ecb5d9f037ab2c7b01166
src/lib/calendarLayers.test.ts 21cf286b854f25f8c9779e4c302dc3b94d8fbef5e40b2037950dbe1f49cdabe2
src/lib/calendarLayers.ts 15e33365099243c630237420dec272a7b8d18cd643f70550a56978698b4f92fc
src/lib/calendarRules.test.ts 519e426252a64b2c2db53bfcb85c720c0b24adfe13ea3616ca126a7a8a6a44c8
src/lib/calendarRules.ts df9b0da30a60648f6ec2248cf344389595e91f1ce312e095adc62001369bfe32
src/lib/useCalendar.test.tsx 7fb597e7e77dcfa8fb28aac0448f6110ec4e532223082660fa944c5dea69b2b7
src/lib/useCalendar.ts 0bbf8b1014a5c641bfdb3cf24ac0a4dfa918dd60d9b8874924875e3a983df5c4
supabase/calendar.sql 621c3adf8b818d25f5c59cc0ae8f835ef0ed1966c0c45c294d282bc7ac6870c4
supabase/calendar_verify.sql f8a85c2fbd729273f78c7f4ee69c743e19238adc8917ab872d07c9933df2a741
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 125 tags, 265 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  121 passed (121)` and ONE of these two `Tests` lines: `Tests  5125 passed (5125)` (a machine with Python), or `Tests  5121 passed | 4 skipped (5125)` (a machine without Python: the 4 skipped tests are in `src/data/learn/gates/gateDocs.test.ts` and skip themselves by design; the total is the same). Both are correct. Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md DECISIONS_CALENDAR.md PROGRESS.md src/calendar.css src/components/CalendarBadges.test.tsx src/components/CalendarBadges.tsx src/components/CalendarMonth.test.tsx src/components/CalendarMonth.tsx src/components/CalendarScreen.test.tsx src/components/CalendarScreen.tsx src/components/CalendarYear.test.tsx src/components/CalendarYear.tsx src/components/SignedInStub.test.tsx src/components/SignedInStub.tsx src/lib/calendarApi.test.ts src/lib/calendarApi.ts src/lib/calendarLayers.test.ts src/lib/calendarLayers.ts src/lib/calendarRules.test.ts src/lib/calendarRules.ts src/lib/useCalendar.test.tsx src/lib/useCalendar.ts supabase/calendar.sql supabase/calendar_verify.sql`
   If `packets/PACKET_CAL1.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "CAL1: the Calendar screen (#calendar): the Month and Year views, the layers Habits and Floors, the card of a day; one read-only database function calendar_range (supabase/calendar.sql) whose answer is made of layers; the colour of a day is the colour of the Overview (the floor rules); SignedInStub shows it; DECISIONS_CALENDAR.md"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 25 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the zip is one of them; the packet file is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE CAL1`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (after the new version is on the site, wait for the deploy to finish)
Order: agent part and SQL in either order. Before the SQL the Calendar shows a plain line that says so.
1. Open `supabase/calendar.sql` from the project folder, paste ALL of it in the Supabase SQL Editor (TEST account first) and Run (safe to run again; it needs `timer_schema.sql`, `day_score.sql` and `oath_schema.sql` to have been run). Then paste and run `supabase/calendar_verify.sql`: 7 rows, in every row `result` must equal `expect`.
2. Menu, Calendar. Month: this month, a tile for every day up to today (day number, weekday, study time, small badges for sleep, water and face and the floor) and quiet tiles for days to come; the colour of a day is the colour the Overview gives that day; the line under the title says how many days were studied. On a phone four tiles to a row with the weekday on each, and a Week tile ends every week; on a laptop seven tiles and a Week column. The arrows move one month, Today comes back. The chips Habits and Floors switch their badges.
3. Tap a day: its card opens under the grid (the day in words, the study, the lines of the layers that are on). Close, Escape or the same day closes it. Press Year: twelve blocks, a square for every day, the same colours; a square opens that day in the Month, the name of a month opens that month.
4. Before the SQL is run the Calendar shows the plain line that says the database does not have the Calendar yet. If a day has the wrong colour, or something does not fit on the phone, tell the planner which day and which width.

## WHAT THIS CHANGES (for the planner and later packets)
- Database: `supabase/calendar.sql` (one read-only function `calendar_range(p_from, p_to)`, at most 400 days, `NOT_SIGNED_IN` and `BAD_RANGE`; the minutes of a day are the same number as `credited_minutes` of `timer_day_score`; the answer is made of layers `study` and `oath` and the saved `oath_settings`) and `supabase/calendar_verify.sql` (7 rows).
- `src/lib/calendarRules.ts` (pure rules), `calendarApi.ts` (the call and the strict readers), `calendarLayers.ts` (the list `CALENDAR_LAYERS`), `useCalendar.ts` (the state, with answers that come late never shown); `src/components/CalendarScreen.tsx`, `CalendarMonth.tsx`, `CalendarYear.tsx`, `CalendarBadges.tsx` and `src/calendar.css` (a plain css background, nothing moves).
- `SignedInStub.tsx` shows `CalendarScreen` at `#calendar` with the menu beside it and no Dark Veil (its test file changes with it). `DECISIONS_CALENDAR.md` (new), `CODE_MAP.md` (section CALENDAR), `CONNECTIONS.md` (C118 new; C23, C30 and C59 changed), `PROGRESS.md`.
- Eight new test files (377 tests).

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT: weeks start on Monday (one constant, `CALENDAR_WEEK_STARTS_ON`). Four tiles to a row under 700 px, with the weekday on every tile.
- DEFAULT: the colour of a day is the colour of the Overview for the same day (the floor rules of Packet DAYCOLOUR); the tile also has a pattern (solid, dashes, dots) so that colour is not the only sign.
- DEFAULT: the view, the month and the layers are not saved; they start the same every time. A tap on a tile opens the card of the day under the grid; Escape, Close or a second tap closes it.
- DEFAULT: Year and the whole screen are built by hand, no library, no new package, no new font, no motion.
- NOT BUILT, by decision (DECISIONS_CALENDAR.md section 9): the Track view. It needs the learning regions as a second layer of `calendar_range`. The tab Track is shown shut with its reason.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
Tests (jsdom): 377 new tests of the rules, the readers and the SQL file (read as text), the layers and their ties to the css, the state (late and failed answers, the colour by floor, today in a time zone), the badges, the Month, the Year and the whole screen; deliberate breaks of the hook and of the three views were caught (two harmless ones were not, both equivalent). The SQL ran on a real PostgreSQL 16 with a stand-in for Supabase: `calendar_verify.sql` 7 of 7, 53 behaviour checks, mutants caught (a person filter, the range limit, a missing revoke, raw seconds instead of the score). NOT tested: the screen in a browser (390, 320 and 1280 px: the css is checked only by reading it); the SQL on Supabase itself.
