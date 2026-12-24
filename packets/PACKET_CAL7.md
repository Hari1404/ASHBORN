# PACKET CAL7: THE YEAR HAS ITS OWN MARKS FOR THE OATH, THE HABITS AND THE FLOORS

Paste this one line into the agent: Execute packets/PACKET_CAL7.md exactly as written. Do not decide anything.

Kind: change of 11 existing files, copied from a zip. No new file, no new package. SQL: No SQL. Written by the planner on 2026-12-24.

Before the owner pastes the line: both files of this packet are in the folder `packets/` of the project: `PACKET_CAL7.md` (this file) and `PACKET_CAL7_FILES.zip` (the 11 files). The owner has run `git pull` in the project.

Start: branch `master`, the commit of Packet CAL6 (its message starts with `CAL6:`).

## WHY (in short)
In the Year, Oath, Habits and Floors used the same four colours and the same key, so they looked alike.

## GOAL
Oath: an orange line with a red cross on the broken day. Habits: three bars. Floors: the floor number, arrows or a cross. The key under the Year explains the chosen layer only. The marks grow with the squares on a laptop.

## Rules
Edit no file by hand. Make no other files. Do not run any SQL. Do not touch .env or DECISIONS_DAY_SCORE.md. Decide nothing. If a command fails or a result differs: STOP and report the raw output.

## Step 0
`git branch --show-current`, `git log --oneline -1`, `git status --short`. Expected: `master`, a commit starting `CAL6:`, and only `??` lines (also allowed: ` M DECISIONS_DAY_SCORE.md`). Then `Test-Path "packets/PACKET_CAL7_FILES.zip"` must print `True`.

## Step 1
Before anything is copied, the 11 files must still be the CAL6 ones (otherwise the zip would overwrite changes). Run:
```
foreach ($f in @("CODE_MAP.md","DECISIONS_CALENDAR.md","PROGRESS.md","src/calendar.css","src/components/CalendarScreen.test.tsx","src/components/CalendarScreen.tsx","src/components/CalendarYear.tsx","src/lib/calendarLayers.test.ts","src/lib/calendarLayers.ts","src/lib/useCalendar.test.tsx","src/lib/useCalendar.ts")) { $t = (Get-Content -Raw -Encoding UTF8 $f).Replace("`r`n","`n").TrimEnd(); $h = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($t))).Replace("-","").ToLower(); "$f $h" }
```
It must print exactly:
```
CODE_MAP.md 11592883e79b29caefd53007ebe668128c86f44dc03c900bdcc2d879d2f1e061
DECISIONS_CALENDAR.md 3efd31a21185aa59a36eb5a79b6bf7e9eb6f4625c7f957a09d663954e2e05177
PROGRESS.md 01ddcc0dd72bb4d0166e1921b7b5ca11eef9145b228fe5bc9d2c12b42c7ff887
src/calendar.css d5d986c3f51ecc8fb3584c3be0ec2f3eebb48b9976b82c05e2231f639e78f0b6
src/components/CalendarScreen.test.tsx b926c855aecaf596c2d4554b441023c2a7abb26245dcaf4763b2a9d9e1a85053
src/components/CalendarScreen.tsx a2104492a3fa30891b68dc88cedf77832489390bd476be5faf67644a56f7c142
src/components/CalendarYear.tsx 05e8fe1b3a414e6239b2ca013f423a52c9d238f3a35b3d1a6e69c7c0b0edc0e2
src/lib/calendarLayers.test.ts e1408e2e6f1221271c810441414318a70166db1a7823369a328b574cb6f5108e
src/lib/calendarLayers.ts 552400452327e7276e4561414411dc2fca66285b583647b6c583228499a0ed28
src/lib/useCalendar.test.tsx e0ca9a43526e1b7c2e29a292ee8f622267cecf92d10636916994938fc7ef54e6
src/lib/useCalendar.ts c04c99abd54a678789cd2022698f66b8bd16d3c32e7b10aa903d016a54017b14
```

## Step 2
```
Expand-Archive -Path "packets/PACKET_CAL7_FILES.zip" -DestinationPath "." -Force
```

## Step 3
Run the exact same command as in Step 1. It must print exactly:
```
CODE_MAP.md 66077d2075db631fa8f1562dece7343ccf9b71ce62c123cb874b08341c70beb6
DECISIONS_CALENDAR.md b9388b0168703129b863ebca60a42e22ab5052103b9d5ab9954c332f00b72483
PROGRESS.md eff324f6a88667f9005d1c7dc218c2e8435738cb36829bcda73e2eeef8259170
src/calendar.css de91d473501fbc00f7590ef7f2edb8d2afcacc3a0eac463865f90fa77d022ec0
src/components/CalendarScreen.test.tsx 37352bbfeffb20b0eeb7367491dbcaeb379780b88bb7b5a717b78c1aaed25285
src/components/CalendarScreen.tsx fc0b9a48f0c2ac792dccc759afbd330cba36b7c19ad731d06993aa70c7885c19
src/components/CalendarYear.tsx 7fb38ccccb69945196fa6aa935134b62ce94b7759002a47b046ab8cac22432fd
src/lib/calendarLayers.test.ts 842ad93319b9346ba437878ab11ff1d98bf4faff9411f7dc0a272a2a6ea88381
src/lib/calendarLayers.ts 326ba7f07761308888c6dba15f1730bf4931ae2784a82d3b81160e041e909e9f
src/lib/useCalendar.test.tsx d2d0517fba89944f41e098256acdddef592b163dad220726a8a3b26d35310c80
src/lib/useCalendar.ts 57955159a1fb20e17107567c122654ce4428ce58721e47f7eb82709b98fb135d
```

## Step 4
1. `node scripts/check-tags.mjs` must print:
```
TAGS OK: 129 tags, 277 places
CONNECTIONS OK: 120 connections, 1203 anchors, 709 classes, 188 css variables, 2 label links
```
2. `npx tsc -b`: no output.
3. `npm test`: `Test Files  123 passed (123)` and either `Tests  5193 passed (5193)` or, without Python, `Tests  5189 passed | 4 skipped (5193)`. It may take 5 minutes or more.
4. `npm run build`: a line starting `✓ built in`.
5. `npx oxlint`: `Found 29 warnings and 0 errors.` If it prints no line that starts with `Found`, it must list exactly 29 warnings and no errors.
6. `git add CODE_MAP.md DECISIONS_CALENDAR.md PROGRESS.md src/calendar.css src/components/CalendarScreen.test.tsx src/components/CalendarScreen.tsx src/components/CalendarYear.tsx src/lib/calendarLayers.test.ts src/lib/calendarLayers.ts src/lib/useCalendar.test.tsx src/lib/useCalendar.ts` and, if it exists, `packets/PACKET_CAL7.md`. Never add the zip.
7. `git commit -m "CAL7: the Year has marks of its own for the Oath, the habits and the floors, each with its key"` then `git push`.

## Report (max 5 lines)
`DONE CAL7`, the two check-tags lines, the Test Files and Tests lines, `git log --oneline -1`.
