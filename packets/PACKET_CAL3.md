# PACKET CAL3: THE NEW WEEK BARS

Agent line: Execute packets/PACKET_CAL3.md exactly as written. Do not decide anything.

Change of 10 existing files, copied from a zip. No new package, no SQL.

## Rules
Edit no file by hand. Make no other files. Do not touch .env or DECISIONS_DAY_SCORE.md. If a command fails or a result differs: STOP and report the raw output.

## Step 0
`git branch --show-current`, `git log --oneline -1`, `git status --short`. Expected: `master`, a commit starting `CAL2D:`, and only `??` lines (also allowed: ` M DECISIONS_DAY_SCORE.md`). Then `Test-Path "packets/PACKET_CAL3_FILES.zip"` must print `True`.

## Step 1
```
Expand-Archive -Path "packets/PACKET_CAL3_FILES.zip" -DestinationPath "." -Force
```

## Step 2
Run:
```
foreach ($f in @("CONNECTIONS.md","DECISIONS_CALENDAR.md","PROGRESS.md","src/calendar.css","src/components/CalendarScreen.tsx","src/components/CalendarTrack.tsx","src/components/CalendarTrackBars.tsx","src/lib/calendarTrack.test.ts","src/lib/calendarTrack.ts","src/lib/useCalendar.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly:
```
CONNECTIONS.md 767f05bd6dffc32bd9b5670194f70abcaaef9da35c48c6dcd6feeaab61797d05
DECISIONS_CALENDAR.md 0078311c3f3616aeb1da59c27d55ad0cf5d03d707db90d72f3f123a2c12eee88
PROGRESS.md b619d9e705dc808b11d917c0f230cd27eb5a3da5c5265b2373a71ea82ee14ce6
src/calendar.css d25d9244ba4f25fb9a7a622c210be41203be442d716aa6724c1f8bf572b5181d
src/components/CalendarScreen.tsx c443b38d2632c187456b12042e58d053e9a6b8cbabe6af34bf7f8e8b51a26c0e
src/components/CalendarTrack.tsx 5c125a44125e756ecb3c21469e32ec89418175f9506912d0b715ee57680d132b
src/components/CalendarTrackBars.tsx eed63a634d3e1d13bc15930129535f08ed6a576a847f73e8248db77a95a59fea
src/lib/calendarTrack.test.ts e98195a270b7450bb80cf951d80316b1dcf816ab77d068377bd28e1045edc83d
src/lib/calendarTrack.ts aea2c6d2316ebcd1572033a30d319a648a3c0293d3f07eb77fd3d2dc1e25558a
src/lib/useCalendar.ts 5cb195986daf3e79311fd01a4fba8fdcbc97febc0cfa08e87ea9556495811d8b
```

## Step 3
1. `node scripts/check-tags.mjs` must print:
```
TAGS OK: 128 tags, 273 places
CONNECTIONS OK: 119 connections, 1201 anchors, 699 classes, 186 css variables, 2 label links
```
2. `npx tsc -b`: no output.
3. `npm test`: `Test Files  122 passed (122)` and either `Tests  5191 passed (5191)` or, without Python, `Tests  5187 passed | 4 skipped (5191)`.
4. `npm run build`: a line starting `✓ built in`.
5. `npx oxlint`: `Found 29 warnings and 0 errors.`
6. `git add CONNECTIONS.md DECISIONS_CALENDAR.md PROGRESS.md src/calendar.css src/components/CalendarScreen.tsx src/components/CalendarTrack.tsx src/components/CalendarTrackBars.tsx src/lib/calendarTrack.test.ts src/lib/calendarTrack.ts src/lib/useCalendar.ts` and, if it exists, `packets/PACKET_CAL3.md`. Never add the zip.
7. `git commit -m "CAL3: Week bars with subject colours, day counts, Oath bar, rich tiles, one joined glowing outline, hover card"` then `git push`.

## Report (max 5 lines)
`DONE CAL3`, the two check-tags lines, the Test Files and Tests lines, `git log --oneline -1`.
