# PACKET H1: THE DAYS TAG OF A REGION (how many days a region has run; only the days word flickers, a little more every day, red on the limit day, green when the gate is passed in time)

Paste this one line into the agent: Execute packets/PACKET_H1_REGION_DAYS_TAG.md exactly as written. Do not decide anything.

Kind: change of 11 files, copied from a zip. No new package, no new file in the project, no SQL, no new tag. Written by the planner on 2026-12-19. Part 1 is done by the agent (unzip, check, ONE commit, push). Part 2 is a look at the app by the owner.

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_H1_REGION_DAYS_TAG.md` (this file) and `PACKET_H1_FILES.zip` (the 11 files). The owner has run `git pull` in the project.

Start: branch `master`, commit `a9bf86d` (its message is `OATH3: sleep is of yesterday (the Oath asks about the day before and saves sleep there; water and face washes stay on today)`).

Already tried by the planner on a fresh copy of `master` at `a9bf86d`: before the zip, `npm test` printed `Test Files  110 passed (110)` and `Tests  4470 passed (4470)` and `npx oxlint` printed `Found 29 warnings and 0 errors`. Then the zip was unzipped over it, the 11 fingerprints of Step 2 matched, `node scripts/check-tags.mjs` printed `TAGS OK: 113 tags, 242 places` and `CONNECTIONS OK: 113 connections, 1131 anchors, 606 classes, 164 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  110 passed (110)` and `Tests  4508 passed (4508)` (38 new tests); `npm run build` printed `✓ built in 2.54s`; `npx oxlint` printed `Found 29 warnings and 0 errors` (the same 29 as before the change).

## WHY (in short)
The owner wants to see, in the heading of a region, how many days he has spent on it since he started it (started on 1 December, today 10 December: 10 days). A region runs from its first item started to its gate passed: learning, revising and the gate. Each region has a limit in days that stays in the code and is never shown. The person is dedicated but short of time and forgets what he learned if a region drags on, so the limit is strict, but never the worst case where a region takes a month. On day 1 the tag says "Just started". After that ONLY the days word flickers: very light on day 2, a little more every day, very strong on the last day before the limit, and on the limit day the word goes red. If the gate is passed in time the word is green. The pill and the words "Region finished" with their star do not change. The owner also said (19 Dec 2026) that the gates of NumPy and the other subjects are not final and will be harder than the Python ones.

## GOAL
Every region that has been started shows a tag between its name and its count. The tag says "Just started" on day 1, then "2 days", "3 days" and so on, and stops counting when the gate is passed or set aside. The days word flickers from day 2 (8 levels, each deeper and faster than the one before), is red and still from the limit day on, and is green and still when the gate was passed on or before the limit day. A region that was never started has no tag. The limit of every region is in the code (`REGION_GATE_DAYS` in `src/lib/learnRules.ts`) and is never drawn. Nothing else on the Learn screen changes.

## RULES FOR THE AGENT (read first)
- Make NO new file except by unzipping `packets/PACKET_H1_FILES.zip` as written in Step 1. Edit NO file by hand. Make no helper scripts, no notes, no test pages.
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Decide nothing. Do not rewrite, improve or rename anything in the unzipped files.
- If a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -1` and `git status --short`. Expected: `master`; a line that starts with `a9bf86d`; and EVERY line of `git status --short` starts with `??` (an untracked file: allowed, in any number), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet never touches it). A line that starts with anything else is a changed file: STOP and report the raw output. Any other branch or commit: STOP and report the raw output, and say that the owner must run `git pull` and start again.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then run `Test-Path "packets/PACKET_H1_FILES.zip"`. Expected: `True`. If `False`: STOP and say that the zip must be in the folder `packets`.

## STEP 1: Unzip the 11 files over the project
Run this ONE command (the zip holds the 11 files below with their paths inside the project, so they land in place and replace the old ones):
```
Expand-Archive -Path "packets/PACKET_H1_FILES.zip" -DestinationPath "." -Force
```
The 11 files:
- `CODE_MAP.md`
- `CONNECTIONS.md`
- `DECISIONS_LEARN.md`
- `PROGRESS.md`
- `src/components/LearnScreen.test.tsx`
- `src/components/LearnScreen.tsx`
- `src/learn.css`
- `src/lib/learnRules.test.ts`
- `src/lib/learnRules.ts`
- `src/lib/learnView.test.ts`
- `src/lib/learnView.ts`

Then run `git status --short`. Expected: exactly 11 lines that start with ` M`, one for each of the 11 files above (git may also print a warning about line endings: that is not a failure), plus only `??` lines (the same as in Step 0, plus nothing new) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. A line ` M` for any other file, or fewer than 11: STOP and report the raw output.

## STEP 2: Check that the 11 files are exactly right
Run this ONE command (it prints 11 lines: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("CODE_MAP.md","CONNECTIONS.md","DECISIONS_LEARN.md","PROGRESS.md","src/components/LearnScreen.test.tsx","src/components/LearnScreen.tsx","src/learn.css","src/lib/learnRules.test.ts","src/lib/learnRules.ts","src/lib/learnView.test.ts","src/lib/learnView.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly these 11 lines:
```
CODE_MAP.md c1e65c9866ccd3e15d7c048fcc7cd5ce09b387f535f0f7ad1456ca907c17ec60
CONNECTIONS.md f8371150292d17e760bc5a2b8b2115ab5a6f788228956a514f57e082d193c928
DECISIONS_LEARN.md 2eb880ffe1dd9ee034bd5bbdf3c6ebbedf7f568c44f671dc67f40110cbd54a59
PROGRESS.md e7f26a71c3d77e39bf2628980ca76936f31818502c91f24c141bcf594cd33d57
src/components/LearnScreen.test.tsx 63968dd4e9d23e0861f0952173fe1a7e6319e30cb367fc7676437dfb54e6af21
src/components/LearnScreen.tsx a9d84e6b5a69a7ffb0d8e02bbdf576b30fe12d2f365e9d703a170e9747a5c180
src/learn.css b6b4d6234ddf36ac8266ecc987c6c238b4a578e26aa14a804f0077e9b9d8e1b5
src/lib/learnRules.test.ts 208f93136804f0c4ea48523649c4129045fee28a42d3a0df102c68d048df8b6c
src/lib/learnRules.ts 98b3c5f4701d0140aab543f18abe9f4465abf2f5e14fb254be5c5a0fe52023e7
src/lib/learnView.test.ts 8a8aa09382b7a732663311ff7c1d5948fe547cb8dcff165b397792a98e21d072
src/lib/learnView.ts 9f2f29f5aae4c67a352e4b4ae79676e0a7da861aab1d7bcc34401a26ddfe59e3
```
If one fingerprint is different, or the command fails: STOP and report the RAW output. Do not fix any file.

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 113 tags, 242 places` and `CONNECTIONS OK: 113 connections, 1131 anchors, 606 classes, 164 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  110 passed (110)` and `Tests  4508 passed (4508)`. It may take a few minutes. If a test fails: STOP and report the name of the test and the raw lines.
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. `npx oxlint`. Expected: `Found 29 warnings and 0 errors`.
6. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
7. Stage by name only (never `git add .`): `git add CODE_MAP.md CONNECTIONS.md DECISIONS_LEARN.md PROGRESS.md src/components/LearnScreen.test.tsx src/components/LearnScreen.tsx src/learn.css src/lib/learnRules.test.ts src/lib/learnRules.ts src/lib/learnView.test.ts src/lib/learnView.ts`
   If `packets/PACKET_H1_REGION_DAYS_TAG.md` exists in the project, also add it by name. Do NOT add the zip.
8. `git commit -m "H1: the days tag of a region (how many days it has run; the days word flickers more every day, red on the limit day, green when the gate is passed in time; the limit of each region is in REGION_GATE_DAYS)"`
9. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The 11 lines of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines, the oxlint line and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the zip is one of them; the packet file is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE H1`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (after the new version is on the site, wait for the deploy to finish; use a TEST account, as for the gates)
No SQL is needed for 1 and 2. Step 3 is optional and has two lines of SQL.
1. Open the Guide, Learn, Python. Start the first item of a region that was never started (it has no tag yet). Under its name, in the heading, a small outlined pill appears between the name and the count, in the colour of the subject. It says `Just started` and does not flicker. A region that was never started has no pill. The words `0 / 4 finished` (or the count of that region) and, for a finished region, `Region finished` with the star, are as they were.
2. Press Undo on that item (Undo Start, only possible while no time is logged on it). The pill goes away, because the region is no longer started. (The database deletes the region row when its only started item is taken back.)
3. OPTIONAL, to see the flicker without waiting days. Start the first item of Region A of Python again. In the Supabase SQL Editor run `select user_id, region_key, started_day from public.learn_region_state order by started_at desc;` and write down the user_id and the started_day of `python/A`. Then run this, with that user_id and a date that is N days before the day you are testing (the local day of your phone or laptop):
   `update public.learn_region_state set started_day = date 'YYYY-MM-DD' where region_key = 'python/A' and user_id = 'PASTE-THE-USER-ID-HERE';`
   Reload the Learn screen. Region A of Python should show this (the limit of Region A is 8 days; it is never drawn, this table is only for you):

   | started_day is this many days before today | the pill says | the days word |
   |---|---|---|
   | 0 | Just started | still |
   | 1 | 2 days | flickers very lightly (level 1) |
   | 2 | 3 days | a little more (level 2) |
   | 3 | 4 days | more (level 3) |
   | 4 | 5 days | more (level 5) |
   | 5 | 6 days | more (level 6) |
   | 6 | 7 days | very strong (level 8) |
   | 7 or more | 8 days, 9 days ... | red and still |

   Only the days word flickers or changes colour; the pill itself never moves and keeps its border. Put the day back when you are done: run the same `update` with the started_day you wrote down, or press Undo Start on the item (that deletes the row).
4. Look at it on the phone too. Turn on "reduce motion" in the system: nothing flickers.
5. If a region of the test account already has its gate passed: its days word is green and does not grow any more (it stopped on the day of the pass). A gate passed after the limit day stays red.
6. Tell the planner: is the flicker too weak or too strong at any level, are the red and the green right, and is any region too tight or too loose (the numbers are in WHAT THIS CHANGES).

## WHAT THIS CHANGES (for the planner and later packets)
- `src/lib/learnRules.ts`: new `REGION_GATE_DAYS` (one number of gate days for each of the 36 regions), `REVISE_DAYS` (1), `REVISE_DAYS_BIG` (2), `BIG_REGION_ITEMS` (5), `regionLimitDays` (one day per item, a day of revising, two from 5 items, and the gate days; a region with no number falls back to the high end of its loose window), `FLICK_LEVELS` (8), `flickLevel` (none on day 1 and from the limit day on; level 1 on day 2 up to level 8 on the last day before the limit) and `regionDays` (the days spent, from the start day, which is day 1, to today, or to the day the gate was passed or set aside, and the tone: running, late, done or aside). The loose window of a region (`regionWindowDays`, `regionLateDays`, `regionStatus`) is NOT changed.
- `src/lib/learnView.ts`: `daysText` (Just started on day 1, then `N days`), `RegionSection.days` and `subjectView` takes the day of today as a fourth argument (none: no tag).
- `src/components/LearnScreen.tsx`: the tag is drawn between the name and the count; the new prop `today`, and when it is not given, the server clock of learn (`serverNowMs`) turned into a day in the time zone of the device with `localDay`; with no learn state, no tag.
- `src/learn.css`: the pill `.ab-learn-rdays`, the word `.ab-learn-rdt`, the eight levels (`data-flick` 1 to 8, with `--ab-learn-flo` and `--ab-learn-fdur`), red `#ff5d5d` (`data-tone="late"`), green `#5be38a` (`data-tone="done"`), and the reduced-motion rule.
- Tests: 38 new ones in the three test files (the limits, the flicker levels, the counting, the words, the markup, the day from the server clock, and the css).
- `CODE_MAP.md` (the rows of AB:LEARN.RULES, AB:LEARN.VIEW and AB:LEARN.SUBJECT), `CONNECTIONS.md` C113 (new), `DECISIONS_LEARN.md` section 19ae (new) and `PROGRESS.md` (a Done line and a Next line). No new tag, no new map row.
- The limits that come out of the numbers (days; never shown):

  | Subject | Limits, in region order | Gate days |
  |---|---|---|
  | Python A to K | 8, 7, 6, 10, 8, 11, 6, 8, 8, 6, 7 | 1, 2, 2, 3, 3, 3, 2, 3, 3, 2, 3 |
  | NumPy A to F | 8, 9, 11, 9, 9, 6 | 3, 4, 4, 4, 4, 3 |
  | pandas F to K | 8, 14, 9, 7, 9, 6 | 3, 4, 4, 3, 4, 3 |
  | Terminal A, B | 7, 9 | 3, 4 |
  | Git A to D | 13, 10, 12, 12 | 5, 5, 5, 5 |
  | Linear algebra A to C | 9, 9, 12 | 4, 4, 5 |
  | Probability A to D | 9, 10, 9, 7 | 4, 5, 4, 3 |

- WHEN A GATE IS WRITTEN: change its one number in `REGION_GATE_DAYS` and the pinned limits of its subject in `src/lib/learnRules.test.ts` (the test "pins the limits of the other subjects") together. The limit of the region follows. This is written in CONNECTIONS.md C113.
- A test keeps every limit under the loose window and under 14 days, so no region takes a month. That is why NumPy F and pandas K (2 items each) stay at 6: to make those two harder, loosen that test.

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **The 11 Python gates keep 1 to 3 gate days** (their limits are 8, 7, 6, 10, 8, 11, 6, 8, 8, 6, 7). Every gate that is not written yet gets at least 3 (the hardest Python gate), because the owner says they will be harder; the gates with several exact steps get 4 or 5 (the four git gates, linear algebra C and probability B get 5). These are the planner's guesses until each gate is written.
2. **Red starts on the limit day itself**, while the gate is still open (day 10 of 10 is red). Passing the gate on that day still counts as in time and shows green.
3. **A gate passed after the limit day stays red as a record**, and the count stops on the day of the pass.
4. **A gate set aside stops the count**: the word keeps the colour of the subject under the limit and is red from it.
5. **Only the word changes colour, not the pill.** The two colours (`#ff5d5d`, `#5be38a`) and the numbers of the 8 flicker levels (lowest brightness from 85% down to 15%, one turn from 6 s down to 0.55 s) are the planner's picks; they are in `src/learn.css`.
6. **A region passed on its first day says `1 day`**, not `Just started`.
7. **The day of today is the server's clock in the time zone of the device**, never the clock of the phone. A screen that stays open across midnight keeps yesterday's number until the screen is drawn again (the page comes back to the front, or the state is read again).

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a fresh copy of `master` at `a9bf86d` in the planner's sandbox (Linux): the zip unzipped over it, the 11 fingerprints, `check-tags`, `npx tsc -b`, `npm test` (110 files, 4508 tests), `npm run build` and `npx oxlint`, with the results in the top part of this file.
- NOT tested: the owner's own computer and Windows; the PowerShell commands of this packet (the fingerprints were worked out in Python with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text); a real browser or phone. The LOOK of the flicker was seen only in the replica page made from the real markup and `learn.css` (a still picture with no real clock), never on the running app: Part 2 is the first time. The two lines of SQL of Part 2 step 3 were not run on a database (a plain update of one column of a table whose only update trigger lets it through); use a TEST account. Pushing (the planner cannot push to the owner's repository).
