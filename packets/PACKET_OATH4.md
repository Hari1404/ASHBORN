# PACKET OATH4: HABIT LEVELS AND THE BATH (sleep, water and face washes get the levels low, mediocre and good from numbers the owner can change; hold the Face washes label to mark the day as bathed; the sheet Habit levels)

Paste this one line into the agent: Execute packets/PACKET_OATH4.md exactly as written. Do not decide anything.

Kind: change of 21 files (16 changed, 5 new), copied from a zip. No new package. SQL: `supabase/oath_schema.sql` and `supabase/oath_verify.sql`, run by the owner in Part 2 (the agent runs no SQL). Written by the planner on 2026-12-21. Part 1 is done by the agent (unzip, check, ONE commit, push). Part 2 is the SQL and a look at the app by the owner. This is packet 2 of 3 (DAYCOLOUR, OATH4, CAL1, in this order; each starts where the one before ended).

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_OATH4.md` (this file) and `PACKET_OATH4_FILES.zip` (the 21 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet DAYCOLOUR (its message starts with `DAYCOLOUR:`).

Already tried by the planner on a fresh copy of the start commit: the zip was unzipped over it, the 21 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 116 tags, 248 places` and `CONNECTIONS OK: 117 connections, 1179 anchors, 635 classes, 165 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  113 passed (113)` and `Tests  4741 passed (4741)` (the planner's machine has Python; on a machine without Python 4 tests of `src/data/learn/gates/gateDocs.test.ts` skip themselves by design and the line reads `Tests  4737 passed | 4 skipped (4741)`); `npm run build` passed; `npx oxlint` printed `Found 29 warnings and 0 errors` (the same 29 as before the change).

## WHY (in short)
The Calendar (the next packet) shows sleep, water and face washes of every day as low, mediocre or good, and the owner wants to change what counts as good as he goes on. Also he wants to mark a day as bathed by holding the Face washes label in the Oath.

## GOAL
After this packet: every habit has two cut-offs (mediocre from, good from) that are saved in the database and changed in a sheet Habit levels in the Oath panel; the level is worked out when shown from the raw counter, so changing a cut-off changes every past day. A hold on the Face washes label fills it and marks the day as bathed; a second whole hold undoes it.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_OATH4_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line whose message starts with `DAYCOLOUR:`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet never touches it). A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` (and do the packets before this one) and start again. Then run `Test-Path "src/lib/conditionFloors.ts"`. Expected: `True` (the packet before this one is in). If `False`: STOP and say that the packets must be done in the order DAYCOLOUR, OATH4, CAL1.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_OATH4_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.
Then check that none of the 5 new files exists yet: `Test-Path DECISIONS_OATH_HABITS.md, src/components/OathBath.test.tsx, src/components/OathBath.tsx, src/components/OathLevels.test.tsx, src/components/OathLevels.tsx`. Expected: 5 lines, all `False`. If any is `True`: STOP and report the raw output.

## STEP 1: Unzip the 21 files over the project
Run this ONE command (the zip holds the 21 files below with their paths inside the project, so they land in place; the 16 changed ones replace the old ones):
```
Expand-Archive -Path "packets/PACKET_OATH4_FILES.zip" -DestinationPath "." -Force
```
The 16 changed files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `src/components/OathPanel.test.tsx`
- `src/components/OathPanel.tsx`
- `src/components/OathSteps.test.tsx`
- `src/lib/oathApi.test.ts`
- `src/lib/oathApi.ts`
- `src/lib/oathMaths.test.ts`
- `src/lib/oathMaths.ts`
- `src/lib/oathView.test.ts`
- `src/lib/oathView.ts`
- `src/lib/useOath.test.tsx`
- `src/lib/useOath.ts`
- `src/oath.css`
- `supabase/oath_schema.sql`
- `supabase/oath_verify.sql`

The 5 new files:
- `DECISIONS_OATH_HABITS.md`
- `src/components/OathBath.test.tsx`
- `src/components/OathBath.tsx`
- `src/components/OathLevels.test.tsx`
- `src/components/OathLevels.tsx`

Then run `git status --short`. Expected: exactly 16 lines that start with ` M`, one for each of the 16 changed files above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus the 5 new files above) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 16: STOP and report the raw output.

## STEP 2: Check that the 21 files are exactly right
Run this ONE command (it prints 21 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","DECISIONS_OATH_HABITS.md","src/components/OathBath.test.tsx","src/components/OathBath.tsx","src/components/OathLevels.test.tsx","src/components/OathLevels.tsx","src/components/OathPanel.test.tsx","src/components/OathPanel.tsx","src/components/OathSteps.test.tsx","src/lib/oathApi.test.ts","src/lib/oathApi.ts","src/lib/oathMaths.test.ts","src/lib/oathMaths.ts","src/lib/oathView.test.ts","src/lib/oathView.ts","src/lib/useOath.test.tsx","src/lib/useOath.ts","src/oath.css","supabase/oath_schema.sql","supabase/oath_verify.sql")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 21 lines:
```
CODE_MAP.md dcce9c778d13b85afa799bf8eed19daccf5c231207c18b02e2fd9d62388e6045
CONNECTIONS.md 6af0882de8f255d37269c12d8c83bb2219f40a90472291315bc13fbe53afa4fb
DECISIONS_OATH_HABITS.md 9ffa178b10611d6da9d990966507e0093a0b92e74f273a7fb0e2c80b1d4bb65e
src/components/OathBath.test.tsx d51333ef1938d81cc7a37c6c9d84ce25a27651883d544074c810b5bce3426b5d
src/components/OathBath.tsx a61cbcb68d70c05d7e481dc1136e70db3fef51103f3c7b99831002fe1df50f54
src/components/OathLevels.test.tsx 59f159af2131838a892cd611b8accea5a439776a34aede2b2e51bc646bc7bef7
src/components/OathLevels.tsx 4253647ae41ca3c79b3ac2e21198e3cc48a4a1e68c951aef1357fbafc836954c
src/components/OathPanel.test.tsx 12a3ca7a68b33138d50a9a105c35d9250c76aa3591da7ca554d1368554968ca1
src/components/OathPanel.tsx b83938fe594287aedf1a0afb87a240fc97b02c0ae595d73cb002f22630cfef5e
src/components/OathSteps.test.tsx 8ddb8ac970f133cdb535fde5a17cb6304eef5fbf192f34df4c9b58b9fe18fe15
src/lib/oathApi.test.ts 2cee260f4b8c862335d60ca16cda111389141840759fb5122d3a82161d5ae071
src/lib/oathApi.ts 540c3b02777bbfbec83389814d9dce761912837348c373ad3d5676a2485f0214
src/lib/oathMaths.test.ts c506dda8b09632e7e1c82b377172d068b95f0d07ef50745cc006de88a827925f
src/lib/oathMaths.ts ecca19e916832996d6ecf1e17dc3c253b24f11950c0e83e3a3edb12f32d67eca
src/lib/oathView.test.ts 01e252dd8f4477f6a0be5b81dc7c2f31afabd9860be3d9a00f6662575201d9d4
src/lib/oathView.ts 8f912c5fc5409e87dc6f35b91547c503cc9461b3308acf17bf3af529676e908d
src/lib/useOath.test.tsx 64fe0ddc2bade8be9d32e03ab2a52a6dff4b4ce363e4961eddf5873d9f4b5a9a
src/lib/useOath.ts ea9e13a0a26ad4dfe254f834c5c1a76851b7801172c3d77aaa79dc25af38e38b
src/oath.css b78cc6dcbd327f708ce3bc690112bb797de5d4cfbd90db0846eabe1774531c01
supabase/oath_schema.sql f89c078c228e2e14ad233e567c0959669eb414c87c72bafc48751c24874cc095
supabase/oath_verify.sql 8b313f23b0da3b46504d0f08f75cc29b5c474805a9b6b31bfd910e5e933dbe97
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 116 tags, 248 places` and `CONNECTIONS OK: 117 connections, 1179 anchors, 635 classes, 165 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  113 passed (113)` and ONE of these two `Tests` lines: `Tests  4741 passed (4741)` (a machine with Python), or `Tests  4737 passed | 4 skipped (4741)` (a machine without Python: the 4 skipped tests are in `src/data/learn/gates/gateDocs.test.ts` and skip themselves by design; the total is the same). Both are correct. Any other number of skipped tests, or a test that fails: STOP and report the name of the test and the raw lines. It may take 5 minutes or more.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md DECISIONS_OATH_HABITS.md src/components/OathBath.test.tsx src/components/OathBath.tsx src/components/OathLevels.test.tsx src/components/OathLevels.tsx src/components/OathPanel.test.tsx src/components/OathPanel.tsx src/components/OathSteps.test.tsx src/lib/oathApi.test.ts src/lib/oathApi.ts src/lib/oathMaths.test.ts src/lib/oathMaths.ts src/lib/oathView.test.ts src/lib/oathView.ts src/lib/useOath.test.tsx src/lib/useOath.ts src/oath.css supabase/oath_schema.sql supabase/oath_verify.sql`
   If `packets/PACKET_OATH4.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "OATH4: habit levels and the bath (oath_days.bathed, the table oath_settings with the cut-offs of the levels and the bath hold; hold the Face washes label to mark the day as bathed; the sheet Habit levels in the Oath panel; habitLevel and the rules of the steppers in oathMaths.ts); DECISIONS_OATH_HABITS.md"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 21 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the zip is one of them; the packet file is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE OATH4`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (after the new version is on the site, wait for the deploy to finish)
Order: agent part first, then the SQL at once. (An old app calls the four-argument `oath_day_set`, which the SQL drops; the new app needs the new one. Do the two within a few minutes.)
1. RIGHT AFTER the agent part (within a few minutes, and do not use the Oath in between): open `supabase/oath_schema.sql` from the project folder, paste ALL of it in the Supabase SQL Editor (TEST account first) and Run (safe to run again). It replaces the four-argument `oath_day_set` by the five-argument one. Then paste and run `supabase/oath_verify.sql`: 31 rows, in every row `result` must equal `expect`. Four of the rows (`messages_loaded`, `messages_per_step_first_second_aggressive_restart`, `messages_with_a_time_band`, `messages_with_time_slot_and_best_slot`) count the private messages seed file, so they match only if that seed was run when the Oath was first set up. If only those four differ, tell the planner: it is the seed and not this packet.
2. Pro Timer, press the Oath icon (top left). Face washes: the label (the F and the words) is one wide button. Hold it with your finger: an ember fill grows from the left over about 3 seconds and the words turn dark where it has passed; let go early and it drains back and nothing is saved; hold the whole time and the line says bathed today. Hold again to undo. The plus and minus beside it only change the count.
3. Above the rows, on the right, press Habit levels: the rows are replaced by a sheet. For Sleep, Water and Face washes two steppers (Mediocre from, Good from) and a line like `Low under 5 h. Mediocre 5 h to under 7 h. Good 7 h and more.`; one stepper for the bath hold (2 to 4 seconds). The steppers stop where the rules stop (mediocre can never reach good). Change one, press Save: it says Saved and stays. Back to the starting numbers resets. With no connection Save is shut.

## WHAT THIS CHANGES (for the planner and later packets)
- Database (`supabase/oath_schema.sql`): `oath_days.bathed boolean not null default false`; a new table `oath_settings` (one row per person, seven numbers, four checks, no row = the starting numbers of the app); `oath_state` returns `settings` and `bathed`; `oath_day_set` has a fifth argument `p_bathed` (the old four-argument version is dropped first); new writers `oath_set_settings` and `oath_reset_settings`. `oath_verify.sql` has 31 rows.
- `src/lib/oathMaths.ts`: the starting numbers (sleep 10 and 14 half hours, water 6 and 10 steps, face 2 and 3), `habitLevel`, the limits, the bath hold (3 s, 2 to 4), and the rules of the steppers (`stepCutoff`, `stepBathHold`, `sameSettings`); `oathApi.ts`, `useOath.ts` (`setBathed`, `saveSettings`, `resetSettings`, `settings`); `oathView.ts` (words).
- `src/components/OathBath.tsx` (new): the hold label of the Face washes row; `src/components/OathLevels.tsx` (new): the sheet Habit levels; `OathPanel.tsx` and `src/oath.css`: the row and the small button Habit levels above the rows.
- `DECISIONS_OATH_HABITS.md` (new), `CODE_MAP.md` and `CONNECTIONS.md` (C115, C116, C117 new), tests.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
- DEFAULT (placeholders from the mockup, never confirmed by the owner): sleep mediocre from 5 h and good from 7 h; water mediocre from 1.2 L and good from 2 L; face washes mediocre from 2 and good from 3. They are the starting numbers only; the sheet changes them.
- DEFAULT: the level is worked out when shown, nothing is saved per day, so a new cut-off re-scores every past day. A sleep that was never entered has no level.
- DEFAULT: the bath hold is 3 seconds (the owner can set 2 to 4); a second whole hold undoes the bath; a bath does not change the face count or the face level; a short vibration (40 ms) where the phone can; keyboard hold (Space or Enter) and a screen reader's press work.
- DEFAULT: the button Habit levels stands above the rows on the right, not in the top right corner (the menu button is there). Save sends all seven numbers together and keeps the sheet open.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
Tests (jsdom): the maths, the readers, the hook, the bath row (45 tests, 7 deliberate breaks all caught), the sheet (25), the panel, the SQL file by reading it. The SQL ran on a real PostgreSQL 16 with a stand-in for Supabase: fresh database and upgrade of a database made from the old schema, 63 behaviour checks, 4 mutants caught; there the 4 message rows of `oath_verify.sql` show 0 because they need the owner's private message seed, which is not in the repo. The bath row was looked at in a real Chromium on a fake hook at 390, 320 and 1280 px (39 checks). NOT tested: the sheet Habit levels in a browser; the SQL on Supabase itself.
