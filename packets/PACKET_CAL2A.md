# PACKET CAL2A: THE RULES OF THE TRACK VIEW (region rows, the Oath of a day; `calendar_range` gets two more layers)

Paste this one line into the agent: Execute packets/PACKET_CAL2A.md exactly as written. Do not decide anything.

Kind: change of 5 files (3 changed, 2 new), copied from a zip. No new package. SQL: `supabase/calendar.sql` changes in this packet but is NOT run yet (it is run after CAL2B). Written by the planner on 2026-12-21. This is packet 1 of 4 (CAL2A, CAL2B, CAL2C, CAL2D, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL2A.md` (this file) and `PACKET_CAL2A_FILES.zip` (the 5 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet CAL1 (its message starts with `CAL1:`).

Already tried by the planner on a fresh clone of the start commit: the zip was unzipped over it, the 5 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 126 tags, 266 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  122 passed (122)` and `Tests  5129 passed (5129)`; `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors`.

## WHY (in short)
The owner wants a Track view: what ran, and for how long, as lines and bars over a month. This is the first of four steps.

## GOAL
After this packet the rules of the Track view exist and are tested (which regions ran in a range, whether a day of the Oath was kept or broken), and the database function has two more layers, `regions` and `oath_runs`. Nothing changes on the screen.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_CAL2A_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `CAL1:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md`. A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/components/CalendarScreen.tsx"`. Expected: `True`.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (`npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_CAL2A_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.
Then check that none of the 2 new files exists yet: `Test-Path src/lib/calendarTrack.test.ts, src/lib/calendarTrack.ts`. Expected: 2 lines, all `False`. If any is `True`: STOP and report the raw output.

## STEP 1: Unzip the 5 files over the project
Run this ONE command:
```
Expand-Archive -Path "packets/PACKET_CAL2A_FILES.zip" -DestinationPath "." -Force
```
The 3 changed files:
- `CODE_MAP.md`
- `src/lib/calendarApi.test.ts`
- `supabase/calendar.sql`

The 2 new files:
- `src/lib/calendarTrack.test.ts`
- `src/lib/calendarTrack.ts`

Then run `git status --short`. Expected: exactly 3 lines that start with ` M`, one for each changed file above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus the 2 new files above) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 3: STOP and report the raw output.

## STEP 2: Check that the 5 files are exactly right
Run this ONE command (it prints 5 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","src/lib/calendarApi.test.ts","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts","supabase/calendar.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 5 lines:
```
CODE_MAP.md 7f80a8c516132bb11e152df50042dbd299d92d6b1c9f69c68a86f369e74147a5
src/lib/calendarApi.test.ts 8750ea5288e8578d4a47defb3530c45d36ec312886ce21dcc8c80b7a689da529
src/lib/calendarTrack.test.ts f051a6b4984bff35fbc15fad4170f0f05a2f2c5165398edcf3b910203a576c34
src/lib/calendarTrack.ts edc42ad751640b361921301a4162f10bcd64612a7ab4e5906f3b3dfcd63fbeb7
supabase/calendar.sql a66642b2ab812e0ec372839cfaf7b0f0d4daaeeffca85b6b4c448ff837ffa652
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 126 tags, 266 places` and `CONNECTIONS OK: 118 connections, 1196 anchors, 669 classes, 179 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  122 passed (122)` and ONE of these two lines: `Tests  5129 passed (5129)` (a machine with Python), or `Tests  5125 passed | 4 skipped (5129)` (a machine without Python: 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design). Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md src/lib/calendarApi.test.ts src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts supabase/calendar.sql`
   If `packets/PACKET_CAL2A.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "CAL2A: Track rules (region rows, Oath of a day) and two Calendar layers, regions and oath_runs"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 5 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE CAL2A`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND
Nothing to do. Do not run any SQL yet: it is run after CAL2B.

## WHAT THIS CHANGES
`src/lib/calendarTrack.ts` (new, pure rules) and its tests; `supabase/calendar.sql` (layers `regions` and `oath_runs`, still read-only); `CODE_MAP.md`.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT: The days and the colour of a region are the ones Learn uses, so the two screens cannot differ.

## WHAT WAS TESTED AND WHAT WAS NOT
Unit tests of the rules and of the SQL file read as text.
