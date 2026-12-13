# PACKET 13E1: EVERY TEST MAY TAKE 30 SECONDS, NOT 5 (one setting in vite.config.ts, so that a test that is slow only because the computer is busy stops failing the full `npm test`)

Paste this one line into the agent: Execute packets/PACKET_13E1_TEST_TIMEOUT_ALL.md exactly as written. Do not decide anything.

Kind: repair. No SQL, no new package, no new file, no change in the app, no change in Supabase. Written by the planner on 2026-12-12. Part 1 is done by the agent (ONE edited file, a commit). Part 2 is one command by the owner.

Start: branch `learn-12B2`, on top of the commit of Packet 13E (its message starts with `13E: a floor opens in place`), which is on top of `8c84b5f` (Packet 13D). **Run this packet only after the agent has reported `DONE 13E`.** If Packet 13E is not committed yet, do not run this one.

Already tried by the planner on a fresh clone of learn-12B2 at 8c84b5f with the nine files of Packet 13E put on (all nine fingerprints of 13E matched): this packet was applied by a script that reads it the way the agent does, and then `node scripts/check-tags.mjs` printed `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1031 anchors, 495 classes, 145 css variables, 2 label links`; `npx tsc -b` was clean; `npm test` printed `Test Files  97 passed (97)` and `Tests  4088 passed (4088)` (the same numbers as after Packet 13E: this packet adds and removes no test); `npm run build` passed; `npx oxlint` printed `Found 30 warnings and 0 errors` (the same 30 as before).

## WHY (what went wrong, in short)
Packet 13E stopped at Step 4 (`npm test`) on the owner's computer: one test, `keeps every number inside its range and finite, for 4000 seeded random settings` in `src/lib/backgroundRender.test.ts`, ran out of its 5000 ms. Nothing in 13E or in the app was wrong: that file is not touched by 13E and imports nothing of Floors. Alone it takes about 0.3 s on the planner's sandbox and about 3 s in the owner's passing full run; in the full run that failed it went over 5 s (97 test files are started at once, each in its own worker that takes about 5.5 s to start on the owner's computer). It is the same failure as Packet 07B1 (`useTimer.hook.test.ts`) and the third run of Packet 13D (`floorsView.test.ts`), and each time one test got its own limit. There are tests that take 2 to 3 s alone and have no limit of their own, so the next one would fail the same way. This packet gives every test the limit once, in the one place where vitest reads it.

## GOAL
Make the time one test may take 30000 ms for the whole project (the vitest default is 5000 ms). The tests that have their own limit (`60_000`, `60000`, `30000`) keep it: a limit written on a test wins over the project's. Nothing else changes: no test, no app file, no document.

## RULES FOR THE AGENT (read first)
- Make NO new file. Edit ONLY `vite.config.ts`. Make no other file (no helper scripts, no notes, no test pages).
- Do not run any SQL. Do not touch .env. Do not touch, stage, revert or commit `DECISIONS_DAY_SCORE.md`. Do not open #floors and do not press START FLOORS. Decide nothing. Copy the texts exactly: do not rewrite, improve or rename anything, and do not "fix" a word or a number.
- A FIND text must be found EXACTLY once. If it is not, or a command fails, or a result differs from "Expected": STOP and report the exact error text or the raw output. Never improvise.

## STEP 0: Check the starting state
Run `git branch --show-current`, `git log --oneline -2` and `git status --short`. Expected: `learn-12B2`; of the two lines of the log, the first is a commit whose message starts with `13E:` and the second starts with `8c84b5f`; and EVERY line of `git status --short` starts with `??` (an untracked file or folder: these are allowed, in any number, because the last step stages by name and never takes them), EXCEPT that this ONE line is also allowed: ` M DECISIONS_DAY_SCORE.md` (the owner's own change; this packet does not touch that file, never stages it and never reverts it). A line that starts with anything else (a space, `M`, `A`, `D`, `R`, `U`) is a changed file: STOP and report the raw output. That includes ` M` on any file other than `DECISIONS_DAY_SCORE.md`. Any other branch or commit: STOP and report the raw output.
Then run `git ls-files --others --exclude-standard | Select-String "\.(test|spec)\.[cm]?[jt]sx?$"`. Expected: no output. (Reason: `npm test` also runs test files found in untracked folders, which would change the counts of Step 3.) If it prints anything: STOP and report the raw output.
Then check that the font of Packet 13C0 is installed: `Test-Path "node_modules/@fontsource-variable/geist-mono"`. Expected: `True`. If it is `False`: STOP and report the raw output, and say that the owner must run `npm ci` in the project and start again.

## STEP 1: Edit the one file
Do the edits in the order given. FIND is the text between BEGIN TEXT and END TEXT (the lines between them, joined by line breaks, with no line break after the last); it occurs exactly once. Replace it with the text of REPLACE WITH, in the same way. Keep the line endings the file already has.

### EDIT vite.config.ts 1
FIND:
BEGIN TEXT
import { defineConfig } from "vite"
END TEXT
REPLACE WITH:
BEGIN TEXT
import { defineConfig } from "vitest/config"
END TEXT

### EDIT vite.config.ts 2
FIND:
BEGIN TEXT
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
})
END TEXT
REPLACE WITH:
BEGIN TEXT
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // A test may take 30 s, not the default 5 s. In the full run of ~97 files at once, a test that takes 3 s alone can take more than 5 s on a busy computer (Packets 07B1, 13D and 13E1).
    testTimeout: 30000,
  },
})
END TEXT

## STEP 2: Check that the file is exactly right
Run this ONE command (it prints one line: the path and a fingerprint of the file with line endings and trailing blank lines ignored):
```
foreach ($f in @("vite.config.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly this line:
```
vite.config.ts 37f1f99432726b15f361e6a054f078d0dabc62081c6a14b85dada15530e689b9
```
If the fingerprint is different, or the command fails: STOP and report the RAW output and the output of `(Get-Content vite.config.ts).Count`. Do not fix the file. (Expected line count: 17; before this packet: 13.)

## STEP 3: Checks, commit, push
1. `node scripts/check-tags.mjs`. Expected, exactly these two lines: `TAGS OK: 102 tags, 217 places` and `CONNECTIONS OK: 106 connections, 1031 anchors, 495 classes, 145 css variables, 2 label links`.
2. `npx tsc -b`. Expected: no output.
3. `npm test`. Expected: `Test Files  97 passed (97)` and `Tests  4088 passed (4088)`. If a test fails with `timed out`: STOP and report the name of the test and the time it took (it now has 30 s).
4. `npm run build`. Expected: a line that starts with `✓ built in`. The warning about chunks larger than 500 kB is not a failure.
5. Secret check: `git ls-files | Select-String "\.env"` and keep the RAW output (nothing, or only `.env.example`; never `.env`).
6. Stage by name only (never `git add .`): `git add vite.config.ts`
   If `packets/PACKET_13E1_TEST_TIMEOUT_ALL.md` exists in the project, also add it by name.
7. `git commit -m "13E1: every test may take 30 s, not 5 s (testTimeout in vite.config.ts; the full run of 97 files had timed out a test that takes 0.3 s alone)"`
8. `git push`. If it fails: STOP and report the full error.

## DONE-CHECKS
1. The fingerprint line of Step 2 matched.
2. The two check-tags lines, the two `npm test` lines and the build line matched.
3. The push succeeded and `git status --short` shows only `??` lines (the same untracked files as in Step 0; `packets/PACKET_13E1_TEST_TIMEOUT_ALL.md` is gone from the list if you added it) and, if it was there in Step 0, the one line ` M DECISIONS_DAY_SCORE.md`. No line of any other kind.

## WHEN DONE (agent report, max 5 lines, suggest nothing, start nothing)
`DONE 13E1`, then the two raw lines of check-tags, the raw `Test Files` and `Tests` lines (as one line), and `git log --oneline -1`.

## PART 2: OWNER BY HAND (nothing to look at in the app)
1. `git pull`, then `npm test` once in your own terminal. It must print `Test Files  97 passed (97)` and `Tests  4088 passed (4088)`. It may still take 3 to 5 minutes (97 files, one worker each): that is not a failure. A test that is slow no longer fails for time unless it takes more than 30 s.
2. `npm run dev` still starts as before (nothing in the app changed). There is nothing to press.

## WHAT THIS CHANGES (for the planner and later packets)
- `vite.config.ts`: `defineConfig` now comes from `vitest/config` (the same function as the one of `vite`, with the `test` setting typed, which `npx tsc -b` needs) and the config has `test: { testTimeout: 30000 }`. This is the only change. `vite` and `vitest` are both in devDependencies, so a build finds both.
- From now on a new heavy test needs no limit of its own for a busy computer, unless it takes more than 30 s even alone. A limit written on a test still wins over the project's.
- No tag, no map row, no connection and no document changes, so CODE_MAP.md, CONNECTIONS.md and PROGRESS.md are NOT touched (as in Packet 07B1).

## WHAT THE PLANNER HAD TO DECIDE (defaults: say which are wrong)
1. **One limit for the whole project (30 s) instead of one more limit on the one test that failed.** The planner chose it because this is the third time (07B1, 13D, now 13E) and each time the failing test was a different one; the log of the owner's passing full run shows other tests that took 2.4 to 2.7 s (`timerMaths.test.ts`: 4000 seeded random starts, and the hour ring) and have no limit of their own. The other way is one `, 30000)` on `backgroundRender.test.ts` as in 13D: say so and the planner will write that instead (it changes the fingerprint of that test file only).
2. **30000, not 60000.** 30 s is what `floorsView.test.ts` already has; the tests that have a limit of their own (60 s on the biggest) keep it. A test that hangs now fails after 30 s, not 5 s.
3. **`vitest/config` in place of `vite` for `defineConfig`.** Without it `npx tsc -b` does not accept the `test` setting. The planner did not try the other way (a `/// <reference types="vitest/config" />` line at the top, with `defineConfig` still from `vite`).
4. **NOT done, on purpose:** vitest's own advice at the end of the owner's run, `isolate: false` ("at least ~173 s faster": reuses workers across files instead of one per file). It changes how the test files are kept apart (a leftover of one file could reach another), the planner has not tried it on these 97 files, and it is not a repair of a failure. If the owner wants the run shorter, it is a packet of its own.

## WHAT WAS TESTED AND WHAT WAS NOT (planner, honest)
- Tested on a fresh clone of learn-12B2 at 8c84b5f with Packet 13E applied by the script that reads a packet like the agent (45 edits, 9 of 9 fingerprints matched) and then this packet's two edits: the fingerprint of Step 2; the four checks of Step 3 (numbers above); a run of the whole `npm test` (97 files, 4088 tests, all passed, 135 s on a one-core sandbox) and the same 97 files in four batches (25 + 24 + 24 + 24 files; 877 + 1038 + 1051 + 1122 = 4088 tests); `npx oxlint` (0 errors, 30 warnings, the same 30); the dev server (`vite`, answered HTTP 200).
- The setting was proved by breaking it on purpose: a throwaway test that waits 6 s (NOT in the repository, deleted at once) FAILED with `Test timed out in 5000ms` on the config without this packet, and PASSED (6010 ms) with it.
- NOT tested: the owner's own computer and Windows (the planner's run is a quiet one-core Linux sandbox, so the exact failure of 5000 ms was not made to happen again there); the PowerShell commands of this packet (the fingerprint was worked out in Python with the same method: line endings turned to LF, trailing whitespace cut, SHA-256 of the UTF-8 text); pushing (the planner cannot push to the owner's repository).
