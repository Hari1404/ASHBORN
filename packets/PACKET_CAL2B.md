# PACKET CAL2B: THE CALENDAR READS THE TRACK DATA (regions and Oath runs)

Paste this one line into the agent: Execute packets/PACKET_CAL2B.md exactly as written. Do not decide anything.

Kind: change of 12 files (all 12 changed, none new), copied from a zip. No new package. SQL: The owner runs `supabase/calendar.sql` and `supabase/calendar_verify.sql` in Part 2 (the agent runs no SQL). Written by the planner on 2026-12-21. This is packet 2 of 4 (CAL2A, CAL2B, CAL2C, CAL2D, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL2B.md` (this file) and `PACKET_CAL2B_FILES.zip` (the 12 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet CAL2A (its message starts with `CAL2A:`).

Already tried by the planner on a fresh clone of the start commit: the zip was unzipped over it, the 12 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 126 tags, 266 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  122 passed (122)` and `Tests  5155 passed (5155)`; `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors`.

## WHY (in short)
The Track view and the Oath need the two new layers in the app, checked as strictly as the old ones.

## GOAL
After this packet the app reads the learning regions and the Oath runs, and knows the day of a Floors attempt. Nothing changes on the screen. A database without the new layers reads as empty, so the order of the SQL and the app does not matter.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_CAL2B_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `CAL2A:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md`. A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/lib/calendarTrack.ts"`. Expected: `True`.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (`npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_CAL2B_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.

## STEP 1: Unzip the 12 files over the project
Run this ONE command:
```
Expand-Archive -Path "packets/PACKET_CAL2B_FILES.zip" -DestinationPath "." -Force
```
The 12 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `src/components/CalendarMonth.test.tsx`
- `src/components/CalendarScreen.test.tsx`
- `src/lib/calendarApi.test.ts`
- `src/lib/calendarApi.ts`
- `src/lib/calendarRules.test.ts`
- `src/lib/calendarRules.ts`
- `src/lib/calendarTrack.test.ts`
- `src/lib/calendarTrack.ts`
- `src/lib/useCalendar.test.tsx`
- `supabase/calendar.sql`

Then run `git status --short`. Expected: exactly 12 lines that start with ` M`, one for each changed file above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 12: STOP and report the raw output.

## STEP 2: Check that the 12 files are exactly right
Run this ONE command (it prints 12 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","src/components/CalendarMonth.test.tsx","src/components/CalendarScreen.test.tsx","src/lib/calendarApi.test.ts","src/lib/calendarApi.ts","src/lib/calendarRules.test.ts","src/lib/calendarRules.ts","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts","src/lib/useCalendar.test.tsx","supabase/calendar.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 12 lines:
```
CODE_MAP.md 91a44930fd043e54c6f327391038abc19c781813bfc6f99ea74b4dd87fc2f184
CONNECTIONS.md 75bf4dfd519b4daf4c70cb9ee5fdd662bdfed67012a876e60fe6895f551b5f53
src/components/CalendarMonth.test.tsx 66f9d190cb94e33dfb01328fe3a7c32f85868db5252c3f289ef21c587b965e87
src/components/CalendarScreen.test.tsx b79af246cdd0a1588be415c7f75b351bd2ddfd0c3fea8a3ce4c27a405c9e74e6
src/lib/calendarApi.test.ts 9c2c8de257b983966404b314b2202dbe8aad162e3614a90493cace3636412ced
src/lib/calendarApi.ts 8a6a2a0ae9cc1cbfe2a0f0ad60f3f48286e2285fbf220aff45f0bbf2267d93e4
src/lib/calendarRules.test.ts bf0984fe0f228e94c665ede4c7af4f868d592fa3123b7e007e07181cc46be8c4
src/lib/calendarRules.ts 0c89abac67d67b0bc7dc1f07cc3ad8d93d7d8caba22d275407b16f532cb2ba2f
src/lib/calendarTrack.test.ts 2843ca327e7a28a683dba485f850c9b27122b8c8e5062649ff7e20f3b4e46b97
src/lib/calendarTrack.ts 40d55625d347794f24ed284a72153ce94711f2953be81764f39cebcd301f0f0f
src/lib/useCalendar.test.tsx ca26f9fc744c6cbce22b3f11f9bbca947e4fde28472dd859a379faed9428fba3
supabase/calendar.sql c494c286095f9879ac20d42bb32ad0dc9c42e746741567e09cc90332abfc04f2
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 126 tags, 266 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  122 passed (122)` and ONE of these two lines: `Tests  5155 passed (5155)` (a machine with Python), or `Tests  5151 passed | 4 skipped (5155)` (a machine without Python: 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design). Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md src/components/CalendarMonth.test.tsx src/components/CalendarScreen.test.tsx src/lib/calendarApi.test.ts src/lib/calendarApi.ts src/lib/calendarRules.test.ts src/lib/calendarRules.ts src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts src/lib/useCalendar.test.tsx supabase/calendar.sql`
   If `packets/PACKET_CAL2B.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "CAL2B: the Calendar reads the two Track layers (regions, oath_runs) into CalendarData; the day of an attempt of Floors (floorAttemptDay); the Oath of a day with its day number (oathDayOf); region facts and words for the screen (learnFactsOfRegions, regionWords); calendar.sql header says what the two layers hold; CONNECTIONS C118 follows"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 12 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE CAL2B`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND
1. Make sure `supabase/learn_schema.sql` has been run on the account. The new `calendar.sql` reads its tables, and without them the Calendar shows an error.
2. Open `supabase/calendar.sql`, paste ALL of it in the Supabase SQL Editor (TEST account first) and Run (safe to run again). It needs `timer_schema.sql`, `day_score.sql`, `oath_schema.sql` and `learn_schema.sql`.
3. Paste and run `supabase/calendar_verify.sql`: 7 rows, in every row `result` must equal `expect`. These 7 checks are the ones of CAL1; they do not look into the two new layers, and they pass even if `learn_schema.sql` was not run.
4. So open the Calendar in the app after this: it must not show an error.

## WHAT THIS CHANGES
`src/lib/calendarApi.ts` (two strict readers), `calendarRules.ts` (`regions`, `oathRuns`, `floorAttemptDay`), `calendarTrack.ts` (`oathDayOf`, region facts and words), the header of `supabase/calendar.sql`, `CONNECTIONS.md` (C118), `CODE_MAP.md`, tests.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT: A region that was set aside under its limit is its own neutral state, neither running nor passed.

## WHAT WAS TESTED AND WHAT WAS NOT
Unit tests of the readers and rules. The SQL ran on a scratch PostgreSQL 16 with a stand-in for Supabase: this `calendar.sql` over the one of CAL1, `calendar_verify.sql` 7 of 7; a call before `learn_schema.sql` failed and after it worked; with rows of two accounts only the caller's rows of the range came back, and the app's reader read the reply. NOT run on Supabase itself.
