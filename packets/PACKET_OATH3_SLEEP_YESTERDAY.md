# PACKET OATH3: SLEEP IS OF YESTERDAY (the Oath asks how long he slept yesterday and saves it on yesterday; water and face washes stay on today)

Paste this one line into the agent: Execute packets/PACKET_OATH3_SLEEP_YESTERDAY.md exactly as written. Do not decide anything.

Kind: change of 12 files, copied from a zip. No new package, no new file in the project, no SQL (the owner has ALREADY run `supabase/oath_schema.sql` in the Supabase SQL Editor on 2026-12-19: it answered `Success. No rows returned`). Written by the planner on 2026-12-19. Part 1 is done by the agent (unzip, check, ONE commit, push). Part 2 is a look at the app by the owner.

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_OATH3_SLEEP_YESTERDAY.md` (this file) and `PACKET_OATH3_FILES.zip` (the 12 files). The owner has run `git pull` in the project.

Start: branch `master`, commit `ec9c9a3` (its message is `Add the Oath to the Pro Timer`).

Already tried by the planner on a fresh copy of `master` at `ec9c9a3`: the zip was unzipped over it, the 12 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 113 tags, 242 places` and `CONNECTIONS OK: 112 connections, 1123 anchors, 604 classes, 162 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  110 passed (110)` and `Tests  4470 passed (4470)`; `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors` (the same 29 as before the change).

## WHY (in short)
The Oath has three daily counters: water, sleep and face washes. Water and face washes belong to the day they are entered on, and that is right. Sleep is not: on the 19th nobody knows yet how long he will sleep that day, so a number entered on the 19th is a guess. The owner's rule (19 Dec 2026): the Oath asks how long he slept YESTERDAY and saves it on yesterday; water and face washes stay on today.

## GOAL
Sleep is saved on the day before today. Water and face washes are saved on today. The panel says which day the sleep is for ("yesterday, 18 Dec") under Sleep. The database part is already done by the owner (SQL run); this packet puts the app side and the notes in the project.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_OATH3_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line that starts with `ec9c9a3`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet never touches it). A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` and start again.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_OATH3_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.

## STEP 1: Unzip the 12 files over the project
Run this ONE command (the zip holds the 12 files below with their paths inside the project, so they land in place and replace the old ones):
```
Expand-Archive -Path "packets/PACKET_OATH3_FILES.zip" -DestinationPath "." -Force
```
The 12 files:
- `CONNECTIONS.md`
- `PROGRESS.md`
- `src/components/OathPanel.test.tsx`
- `src/components/OathPanel.tsx`
- `src/components/OathSteps.test.tsx`
- `src/lib/oathApi.test.ts`
- `src/lib/oathApi.ts`
- `src/lib/oathView.test.ts`
- `src/lib/oathView.ts`
- `src/lib/useOath.test.tsx`
- `src/lib/useOath.ts`
- `supabase/oath_schema.sql`

Then run `git status --short`. Expected: exactly 12 lines that start with ` M`, one for each of the 12 files above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus nothing new) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 12: STOP and report the raw output.

## STEP 2: Check that the 12 files are exactly right
Run this ONE command (it prints 12 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CONNECTIONS.md","PROGRESS.md","src/components/OathPanel.test.tsx","src/components/OathPanel.tsx","src/components/OathSteps.test.tsx","src/lib/oathApi.test.ts","src/lib/oathApi.ts","src/lib/oathView.test.ts","src/lib/oathView.ts","src/lib/useOath.test.tsx","src/lib/useOath.ts","supabase/oath_schema.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 12 lines:
```
CONNECTIONS.md 1b1fdc5f8b896aae23fc37dc09b2084e910713a5690b0c251b3e1922eca5a0ef
PROGRESS.md b62c0524c9dd253c88058c335c254c8370c98b3f9f984bc7ed31452472e7e953
src/components/OathPanel.test.tsx 6ccd30ddfa6fa3855fbc188ed6d1fc3d867fb865445c48a2927210bbe830dec7
src/components/OathPanel.tsx b254a45cd5731e8a82a59f9a293ac919ba06162bd3a11d778703efd402788728
src/components/OathSteps.test.tsx 866d79c2de55bc05f13f87895e7bf832728097a9d099fcf917bd67e76e1414ba
src/lib/oathApi.test.ts 08b92ada81a863a91acc0db451c7bd5bb822c8bbe73553f829d452a8f695c4fb
src/lib/oathApi.ts 4827722e2230584b6ee4de3a83a01438c6b1e6515e523bd3ea130e9f95194f7a
src/lib/oathView.test.ts 46502af5d147463b27feeb468b55b1ea6db85814ff64cd620d195358d8d19da6
src/lib/oathView.ts d778b0e83c3dffa4bb6def5362e76f5b966f7e64c5e3a7a832793439798f2345
src/lib/useOath.test.tsx ac7296d94857b4f7870b54b587308497f232978e2fcc4c649080a61ede86fc53
src/lib/useOath.ts 72b0679d87f7f2c0eae18eaa243b1707379d78d0da3691e2cbd700cfa03bace7
supabase/oath_schema.sql 4fd2303c4217cdff0c781afdb7d005f47dd15f06ae44d18655bf60a4a60aa05e
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 113 tags, 242 places` and `CONNECTIONS OK: 112 connections, 1123 anchors, 604 classes, 162 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  110 passed (110)` and `Tests  4470 passed (4470)`. It may take a few minutes. If a test fails: STOP and report the name of the test and the raw lines.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CONNECTIONS.md PROGRESS.md src/components/OathPanel.test.tsx src/components/OathPanel.tsx src/components/OathSteps.test.tsx src/lib/oathApi.test.ts src/lib/oathApi.ts src/lib/oathView.test.ts src/lib/oathView.ts src/lib/useOath.test.tsx src/lib/useOath.ts supabase/oath_schema.sql`
   If `packets/PACKET_OATH3_SLEEP_YESTERDAY.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "OATH3: sleep is of yesterday (the Oath asks about the day before and saves sleep there; water and face washes stay on today)"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 12 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the zip is one of them; the packet file is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE OATH3`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (after the new version is on the site, wait for the deploy to finish)
1. Open the app, open the Pro Timer, press the Oath icon (top left). Under Sleep it says `yesterday` and yesterday's date (for example `yesterday, 18 Dec`). Under Water it says the size of the bottles or the ml, under Face washes it says `times today`.
2. Press `+` on Sleep once: it shows `7 h` (the first tap sets the usual 7 hours). Press `+` again: `7.5 h`. Close the Oath and open it again: Sleep still says `7.5 h`.
3. Tap a bottle and press `+` on Face washes: they change and stay after you close and open the Oath. They are saved on today. Sleep does not change when you do this, and the other way round.
4. After midnight (your time) the Oath asks about the new yesterday: Sleep says `Not set`, and Water and Face washes start from 0.

## WHAT THIS CHANGES (for the planner and later packets)
- `supabase/oath_schema.sql` (already run by the owner): `oath_day_set` writes water and face washes into the row of today and sleep into the row of the day before; `oath_state` and `oath_day_set` answer with `day.sleep_day` (yesterday) and `day.sleep_half_hours` (the sleep of that day). The file can be run again at any time.
- `oathApi.ts`: `OathDay` has `sleepDay`; `readDay` refuses an answer with no `sleep_day`, with one that is not a day, or one that is not before `day`. `useOath.ts` gives `sleepDay` on. `oathView.ts` has `sleepDayWords`. `OathPanel.tsx` writes the line under Sleep.
- Tests: the tests of the Oath were changed for the new field and 7 new ones were added (the reader, the words, the panel lines, the hook, and one that reads the SQL text and checks which day each counter is written to).
- `CONNECTIONS.md` C109 and C110 and `PROGRESS.md` say the new rule. No new tag, no new map row.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **Sleep entered earlier today with the old version stays where it is** (on the row of today). The panel will show it from tomorrow as the sleep of "yesterday". Nothing is moved or deleted. If the owner wants it moved onto the 18th, it is one line of SQL: say so.
2. **The first tap on Sleep still sets 7 hours**, then half an hour per tap (unchanged).
3. **The words are `yesterday, 18 Dec`** under Sleep. If the owner wants other words, it is one function (`sleepDayWords` in `oathView.ts`).
4. **The names for a screen reader (`Less sleep`, `More sleep`) were not changed.**

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- The SQL was run against a real PostgreSQL 16 with a stub of the Supabase login: sleep only, water and face only, all three in one call, a day that already holds water and face, sleep 0, bad numbers (`BAD_COUNT`, `BAD_TIMEZONE`), a second person, two time zones one day apart, and the whole file run twice. All passed. The new tests were also proved by running them against the OLD SQL file: 2 of them failed, as they should.
- The whole project: `npm test` (110 files, 4470 tests), `npx tsc -b`, `npm run build`, `check-tags` and `oxlint` on the planner's sandbox, with the 12 files in place.
- NOT tested: the owner's own computer and Windows; the PowerShell commands of this packet (the fingerprints were worked out in Python with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text); the real Supabase (the owner ran the file and it answered `Success. No rows returned`); a real phone; pushing (the planner cannot push to the owner's repository).
