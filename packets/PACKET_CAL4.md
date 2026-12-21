# PACKET CAL4: WEEKS FIRST AND A FASTER TRACK

Agent line: Execute packets/PACKET_CAL4.md exactly as written. Do not decide anything.

Change of 10 existing files, copied from a zip. No new package, no SQL. The Track opens on Weeks first (Lines is the second drawing, and the Weeks button comes before Lines in the dock), and a tap or a hover on the Track draws less. No look, word or rule changes.

## Rules
Edit no file by hand. Make no other files. Do not touch .env or DECISIONS_DAY_SCORE.md. If a command fails or a result differs: STOP and report the raw output.

## Step 0
`git branch --show-current`, `git log --oneline -1`, `git status --short`. Expected: `master`, a commit starting `CAL3:`, and only `??` lines (also allowed: ` M DECISIONS_DAY_SCORE.md`). Then `Test-Path "packets/PACKET_CAL4_FILES.zip"` must print `True`.

## Step 1
Before anything is copied, the 10 files must still be the CAL3 ones (otherwise the zip would overwrite changes). Run:
```
foreach ($f in @("CODE_MAP.md","DECISIONS_CALENDAR.md","PROGRESS.md","src/components/CalendarDock.tsx","src/components/CalendarScreen.test.tsx","src/components/CalendarTrack.tsx","src/components/CalendarTrackBars.tsx","src/components/CalendarTrackLines.tsx","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly:
```
CODE_MAP.md eaf34d5d1f22e2d27dd6e7f41227221bfa12c09fa9b2f822e9383501b1bff8e6
DECISIONS_CALENDAR.md 0078311c3f3616aeb1da59c27d55ad0cf5d03d707db90d72f3f123a2c12eee88
PROGRESS.md b619d9e705dc808b11d917c0f230cd27eb5a3da5c5265b2373a71ea82ee14ce6
src/components/CalendarDock.tsx b6829b5265dd18925bc516c804cc2a5be6fd471b46a314b8abf76dd0a98c5412
src/components/CalendarScreen.test.tsx 562766149cf26cc2ecad001641a5534eb24b5c91e7956321918452be690a2634
src/components/CalendarTrack.tsx 5c125a44125e756ecb3c21469e32ec89418175f9506912d0b715ee57680d132b
src/components/CalendarTrackBars.tsx eed63a634d3e1d13bc15930129535f08ed6a576a847f73e8248db77a95a59fea
src/components/CalendarTrackLines.tsx 4cc46e18014835a872a02dd9c08c5f8c2ecf30c9a9208bb578a7fc2e8db67137
src/lib/calendarTrack.test.ts e98195a270b7450bb80cf951d80316b1dcf816ab77d068377bd28e1045edc83d
src/lib/calendarTrack.ts aea2c6d2316ebcd1572033a30d319a648a3c0293d3f07eb77fd3d2dc1e25558a
```

## Step 2
```
Expand-Archive -Path "packets/PACKET_CAL4_FILES.zip" -DestinationPath "." -Force
```

## Step 3
Run the exact same command as in Step 1. It must print exactly:
```
CODE_MAP.md 4182654c0f8b13a3ee63f23c36506994de90f923017e12edd890c1b4571489d8
DECISIONS_CALENDAR.md 31761d8fa7cae7b6f561b854efc897298a28bb0af6316ce51c72e6d1741396af
PROGRESS.md 142f276c4930c42a8c9aa1a337591fff0e4be514c8f8d14e83c0582b1f4004e7
src/components/CalendarDock.tsx 143106357852852edf010a6dcc73e6349c5f6c2e5f8d521959c5b01d166982a6
src/components/CalendarScreen.test.tsx f5a79e4acb5611d3b4edb16428b7aed7ec1f8273a22efb10f57cefe2d36ad9c9
src/components/CalendarTrack.tsx 77209b434d27634a719acbe645e6c9ecb3c47fa2d859d0d5ec3657ad7f47953e
src/components/CalendarTrackBars.tsx d20bff7d792f2ad5a1e1a3fc26cf0915e33e33aa0d3179cb030d8aa6063ea5a4
src/components/CalendarTrackLines.tsx 2d71e09519e8ba8bceeae7fd5b464c942bec949dcac26a7978d0591ddf1252b8
src/lib/calendarTrack.test.ts 3b0f4ab4d1dd6ff2ce91b48142d43c73d0123a9280795bb3dc2a5de74d0fea67
src/lib/calendarTrack.ts 529ce30060ebbc5e31c5042108e8a92fca45af52515ba2c8b1ac49008499a472
```

## Step 4
1. `node scripts/check-tags.mjs` must print:
```
TAGS OK: 128 tags, 273 places
CONNECTIONS OK: 119 connections, 1201 anchors, 699 classes, 186 css variables, 2 label links
```
2. `npx tsc -b`: no output.
3. `npm test`: `Test Files  122 passed (122)` and either `Tests  5193 passed (5193)` or, without Python, `Tests  5189 passed | 4 skipped (5193)`.
4. `npm run build`: a line starting `✓ built in`.
5. `npx oxlint`: `Found 29 warnings and 0 errors.` If it prints no line that starts with `Found`, it must list exactly 29 warnings and no errors.
6. `git add CODE_MAP.md DECISIONS_CALENDAR.md PROGRESS.md src/components/CalendarDock.tsx src/components/CalendarScreen.test.tsx src/components/CalendarTrack.tsx src/components/CalendarTrackBars.tsx src/components/CalendarTrackLines.tsx src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts` and, if it exists, `packets/PACKET_CAL4.md`. Never add the zip.
7. `git commit -m "CAL4: Track opens on Weeks first, Lines second; Track faster (day tiles, week summaries, lanes and Lines rows kept for the month)"` then `git push`.

## Report (max 5 lines)
`DONE CAL4`, the two check-tags lines, the Test Files and Tests lines, `git log --oneline -1`.
