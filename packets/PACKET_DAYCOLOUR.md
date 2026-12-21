# PACKET DAYCOLOUR: THE COLOUR OF A DAY FOLLOWS THE FLOOR (the Overview background, the HUD, the day screen and the home panel judge a day by the floor it was played on; a new field Good day from on the settings of a floor)

Paste this one line into the agent: Execute packets/PACKET_DAYCOLOUR.md exactly as written. Do not decide anything.

Kind: change of 32 files (29 changed, 3 new), copied from a zip. No new package. SQL: `supabase/floors_schema.sql` and `supabase/floors_verify.sql`, run by the owner in Part 2 (the agent runs no SQL). Written by the planner on 2026-12-21. Part 1 is done by the agent (unzip, check, ONE commit, push). Part 2 is the SQL and a look at the app by the owner. This is packet 1 of 3 (DAYCOLOUR, OATH4, CAL1, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_DAYCOLOUR.md` (this file) and `PACKET_DAYCOLOUR_FILES.zip` (the 32 files). The owner has run `git pull` in the project.

Start: branch `master`, commit `e634039` (its message starts with `H1: the days tag of a region`).

Already tried by the planner on a fresh copy of the start commit: the zip was unzipped over it, the 32 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 114 tags, 244 places` and `CONNECTIONS OK: 114 connections, 1149 anchors, 611 classes, 164 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  111 passed (111)` and `Tests  4615 passed (4615)` (the planner's machine has Python; on a machine without Python 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design and the line reads `Tests  4611 passed | 4 skipped (4615)`); `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors` (the same 29 as before the change).

## WHY (in short)
Until now the colour of a day (the four looks of the Overview background, the HUD and the day screen: unknown, not enough, okay, good) came from two fixed numbers, 120 and 240 minutes. The owner asked that the minutes needed for a good day rise as he climbs the floors (on floor 1 a good day should come at about 80 to 90 minutes), and that a past day is judged by the floor it was played on.

## GOAL
After this packet the colour of a day is worked out from the floor: okay from the target of the floor, good from the target of the next floor (or from the minutes typed in the new field Good day from on the settings of a floor). The old 120 and 240 stay only as the fallback when Floors was never started or cannot be read in time.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_DAYCOLOUR_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line that starts with `e634039`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet never touches it). A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_DAYCOLOUR_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.
Then check that none of the 3 new files exists yet: `Test-Path DECISIONS_DAY_COLOUR.md, src/lib/conditionFloors.test.ts, src/lib/conditionFloors.ts`. Expected: 3 lines, all `False`. If any is `True`: STOP and report the raw output.

## STEP 1: Unzip the 32 files over the project
Run this ONE command (the zip holds the 32 files below with their paths inside the project, so they land in place; the 29 changed ones replace the old ones):
```
Expand-Archive -Path "packets/PACKET_DAYCOLOUR_FILES.zip" -DestinationPath "." -Force
```
The 29 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `src/components/FloorsScreen.test.tsx`
- `src/components/FloorsScreen.tsx`
- `src/components/OverviewBackground.test.tsx`
- `src/components/OverviewBackground.tsx`
- `src/components/OverviewDayView.test.tsx`
- `src/components/OverviewDayView.tsx`
- `src/components/OverviewHome.test.tsx`
- `src/components/OverviewHome.tsx`
- `src/components/OverviewHud.test.tsx`
- `src/components/OverviewHud.tsx`
- `src/floors.css`
- `src/lib/floorsApi.test.ts`
- `src/lib/floorsApi.ts`
- `src/lib/floorsFakeDb.ts`
- `src/lib/floorsSql.test.ts`
- `src/lib/floorsSync.test.ts`
- `src/lib/floorsSync.ts`
- `src/lib/floorsView.test.ts`
- `src/lib/floorsView.ts`
- `src/lib/overviewCondition.test.ts`
- `src/lib/overviewCondition.ts`
- `src/lib/overviewDay.ts`
- `src/lib/overviewHome.ts`
- `src/lib/useFloors.hook.test.ts`
- `src/lib/useFloors.ts`
- `supabase/floors_schema.sql`
- `supabase/floors_verify.sql`

The 3 new files:
- `DECISIONS_DAY_COLOUR.md`
- `src/lib/conditionFloors.test.ts`
- `src/lib/conditionFloors.ts`

Then run `git status --short`. Expected: exactly 29 lines that start with ` M`, one for each of the 29 changed files above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus the 3 new files above) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 29: STOP and report the raw output.

## STEP 2: Check that the 32 files are exactly right
Run this ONE command (it prints 32 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","DECISIONS_DAY_COLOUR.md","src/components/FloorsScreen.test.tsx","src/components/FloorsScreen.tsx","src/components/OverviewBackground.test.tsx","src/components/OverviewBackground.tsx","src/components/OverviewDayView.test.tsx","src/components/OverviewDayView.tsx","src/components/OverviewHome.test.tsx","src/components/OverviewHome.tsx","src/components/OverviewHud.test.tsx","src/components/OverviewHud.tsx","src/floors.css","src/lib/conditionFloors.test.ts","src/lib/conditionFloors.ts","src/lib/floorsApi.test.ts","src/lib/floorsApi.ts","src/lib/floorsFakeDb.ts","src/lib/floorsSql.test.ts","src/lib/floorsSync.test.ts","src/lib/floorsSync.ts","src/lib/floorsView.test.ts","src/lib/floorsView.ts","src/lib/overviewCondition.test.ts","src/lib/overviewCondition.ts","src/lib/overviewDay.ts","src/lib/overviewHome.ts","src/lib/useFloors.hook.test.ts","src/lib/useFloors.ts","supabase/floors_schema.sql","supabase/floors_verify.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 32 lines:
```
CODE_MAP.md 4268e20b0b5f784d4296b7ad70cd14ee04a79be26f05427061f8c516719d5158
CONNECTIONS.md 9ee887ab6225566450e921cbf1e2eeec8f26752b73b635778c51864ddda1ca78
DECISIONS_DAY_COLOUR.md d1d286ad0159f1d4122cd97b1ab844ad489c6b1478baf3e115a99c8e4bbc4a89
src/components/FloorsScreen.test.tsx 13fa706335eb1821dda6b5617b1e0cc07efb918617c784544015938137260536
src/components/FloorsScreen.tsx 6304a5740644d7acfd71eb01bef958d692a5771c57e9cfe4bd6aadea5fa84458
src/components/OverviewBackground.test.tsx a75ba551e5a6cc9ff0ad5e24b06260d79e4e2f9e93343f01dca2245df889374b
src/components/OverviewBackground.tsx 3889d2de2fc4100bb567165950a992b47bc755e62308fc96dadb29331f6c6602
src/components/OverviewDayView.test.tsx 874f2a2c577bd2bac6a69682778a3fa288d41a563a61a0252f72fa86b09d4416
src/components/OverviewDayView.tsx 8e8e9940c5f560aa0e34aa8d6d2c2124a407203d380a3d18f86b808e79e6fcf8
src/components/OverviewHome.test.tsx 837d1ec65399b561895b8efc6de7b1d6972e552a4852123e94ea1ffa5c976959
src/components/OverviewHome.tsx 1229fec648cfb1345ac853de0b2c6a5e7d87f50b1d118bbde5956b26f3ac701f
src/components/OverviewHud.test.tsx d31d08028f339d0489aaa653394934ca998204759fcec657f3a8db77baac4b5b
src/components/OverviewHud.tsx ba24c3b6dd6d4a2efc98f973220a6cbde2b02d5d8b43e1b93aabc1ed5ee97553
src/floors.css c440f536afec3dcf7547af775e535966d6446b2380eadc5db781bf3409fe6690
src/lib/conditionFloors.test.ts cc6f816d043ef36c6b8611f7aaa75faccc1cacc0162b9e232668d0ac2d8a5202
src/lib/conditionFloors.ts 0d512a80303869c3c0c88f4f95bc59d11aa7e14b82bb015d77deceb967cd5274
src/lib/floorsApi.test.ts dba8e1c22fec65616936c31b5eaa7e88444f394abb39e3243c0fe05e3c8c8634
src/lib/floorsApi.ts 1b3dbb9a281117c612e6e28a4b875f834b7f18878d83e79d75e5bad8ab50779a
src/lib/floorsFakeDb.ts 1e693f85821378fdd5ddef108f5765d91ac102143988b806f2f111d170896d2f
src/lib/floorsSql.test.ts 9cdf5e45ce2a835ec31afc8762b136909f790719041336aa7e56499de9491ccc
src/lib/floorsSync.test.ts d0def29861ad8c0765a0d557bac23b49b700cc709b2d2e44ba43265b8a5f3d94
src/lib/floorsSync.ts d292cb7a95e4a5a491f35f2b8d5145f1915ac352274fa30338709c3c2397a1e5
src/lib/floorsView.test.ts a48e5a0d7ab04ec52e38207cc7eb703c96f00490cf36c7f7a37725f01fb8c110
src/lib/floorsView.ts b5ed080c8bea91a96db0f4002baca2374f1a675e68f0284b1f5bdead98d38ece
src/lib/overviewCondition.test.ts 4f80e9a2b569773b03c3f3d6a97f899940d4d6e45fce038247e2b330e047d64c
src/lib/overviewCondition.ts 6378d30eb080bba15ed195a26dc6dcba8e6a46f46d40c8d8e53c1bd95dee701b
src/lib/overviewDay.ts f41011fe9bcf05071b2b4293e702a16548647ae7cfc43ccb88b5784c3a241eeb
src/lib/overviewHome.ts 64e95b5804059bfb0729c08b866c116614c97edb6ef027c1294c229dae4ecf85
src/lib/useFloors.hook.test.ts 5996bbdc393a52611f01074cb6894efe954338b44f88ac3e24a54f266517a52c
src/lib/useFloors.ts a55e6b593a1bf81f62821f6e6f380a73e4554e66aabd597b54023b674db53bf1
supabase/floors_schema.sql b63f2a0fdead083cc64ad0b0d60d386d9a43f5e370d8d7e4b5fc1f03dcbc76b0
supabase/floors_verify.sql 86f4ddcf044b1f2fe7a093444956d3537c03bebfa8d18017be0883733014c999
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 114 tags, 244 places` and `CONNECTIONS OK: 114 connections, 1149 anchors, 611 classes, 164 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  111 passed (111)` and ONE of these two `Tests` lines: `Tests  4615 passed (4615)` (a machine with Python), or `Tests  4611 passed | 4 skipped (4615)` (a machine without Python: the 4 skipped tests are in `src/data/learn/gates/gateDocs.test.ts` and skip themselves by design; the total is the same). Both are correct. Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md DECISIONS_DAY_COLOUR.md src/components/FloorsScreen.test.tsx src/components/FloorsScreen.tsx src/components/OverviewBackground.test.tsx src/components/OverviewBackground.tsx src/components/OverviewDayView.test.tsx src/components/OverviewDayView.tsx src/components/OverviewHome.test.tsx src/components/OverviewHome.tsx src/components/OverviewHud.test.tsx src/components/OverviewHud.tsx src/floors.css src/lib/conditionFloors.test.ts src/lib/conditionFloors.ts src/lib/floorsApi.test.ts src/lib/floorsApi.ts src/lib/floorsFakeDb.ts src/lib/floorsSql.test.ts src/lib/floorsSync.test.ts src/lib/floorsSync.ts src/lib/floorsView.test.ts src/lib/floorsView.ts src/lib/overviewCondition.test.ts src/lib/overviewCondition.ts src/lib/overviewDay.ts src/lib/overviewHome.ts src/lib/useFloors.hook.test.ts src/lib/useFloors.ts supabase/floors_schema.sql supabase/floors_verify.sql`
   If `packets/PACKET_DAYCOLOUR.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "DAYCOLOUR: the colour of a day follows the floor it was played on (okay from the target of the floor, good from the target of the next floor or from the minutes typed in the new field Good day from; the Overview background, the HUD, the day screen and the home panel read the floor; floor_settings.good_from and floors_set_good_from; DECISIONS_DAY_COLOUR.md)"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 32 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the zip is one of them; the packet file is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE DAYCOLOUR`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (after the new version is on the site, wait for the deploy to finish)
Paste the SQL BEFORE or AFTER the agent part, either order is safe: an app without the SQL reads the field as empty; the SQL changes nothing for an old app.
1. Open `supabase/floors_schema.sql` from the project folder, paste ALL of it in the Supabase SQL Editor (TEST account first) and press Run (it is safe to run again). Then paste `supabase/floors_verify.sql` and run it: it gives 24 rows and in every row `result` must equal `expect`. If one row differs, stop and tell the planner which.
2. Floors screen (menu, Floors): open a floor and its settings. Under the three fields there is a separate block Good day from with its own tick. When it is empty it shows in grey the number it stands for (with the starting floors: 180 on floor 3). Type 100, press its tick: it saves; leave and come back, it is still 100. Empty it and press the tick: it is grey again.
3. Overview: the background of today follows the floor you are on. With the starting floors, okay starts at 60 minutes and good at 90 on floor 1; okay at 90 and good at 120 on floor 2; okay at 120 and good at 180 on floor 3 (okay is the look Corona, good is the look Lagoon). Open Today in Pro Timer and then See the whole day: choose an older day in the week row: it is judged by the floor it was played on.

## WHAT THIS CHANGES (for the planner and later packets)
- `src/lib/overviewCondition.ts`: `conditionCutoffsForDay`, `conditionGoodFrom` (the one copy of the good line), `conditionFromMinutes(minutes, cutoffs)`; `src/lib/conditionFloors.ts` (new): the shared, short-kept reader of the floor (`readConditionFloors`, `readConditionFloorsWithin`, `cutoffsOfDay`).
- The Overview background, the HUD, the whole day screen (week row and note) and the home panel read the floor next to the day and are never held back by it for more than `CONDITION_WAIT_MS` (1.5 s).
- Database (`supabase/floors_schema.sql`): `floor_settings.good_from` (1 to 1440, empty allowed), the writer `floors_set_good_from`, `floors_load` sends `good_from`; `floors_verify.sql` has 24 rows. App: `floorsApi.ts`, `floorsSync.ts`, `useFloors.ts`, `floorsFakeDb.ts`; saving any floor setting makes the Overview forget the floor it kept.
- Screen: the field Good day from in the settings of a floor (`floorsView.ts`, `FloorsScreen.tsx`, `floors.css`) with its own tick; `DECISIONS_DAY_COLOUR.md` (new).
- `CODE_MAP.md` and `CONNECTIONS.md` (C60, C62, C63, C64, C103, C104, C106, C108 changed, C114 new).

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DECIDED by the owner: the examples (on floor 1 good comes at about 90 minutes; the minutes needed rise with the floor); a past day is judged by the floor it was played on.
- DEFAULT: okay from the target of the floor; good from the number typed for that floor, else the target of the next floor, else (top floor) okay plus 60 minutes; always above okay by at least 1 minute. With the starting targets (60, 90, 120, 180, 240, 270, 300): floor 1 okay 60 and good 90, floor 2 okay 90 and good 120, floor 3 okay 120 and good 180.
- DEFAULT: the field Good day from is NOT one of the three numbers that start with the next attempt: it applies to every day of the floor at once; empty means the target of the next floor.
- DEFAULT: before the first attempt, or when Floors cannot be read in time, the old 120 and 240 are used.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
Tests (jsdom): the whole rule (a table of the seven floors), the reader, the three Overview screens with a faked floor, the field and its tick, the SQL file by reading it. The SQL ran on a real PostgreSQL 16 with a stand-in for Supabase (fresh database, upgrade of a database made from the old schema, 35 behaviour checks, a mutant caught). The field was looked at in a real Chromium on a fake database at 390, 320 and 1280 px (31 checks). NOT tested: the SQL on Supabase itself; the field on a real phone.
