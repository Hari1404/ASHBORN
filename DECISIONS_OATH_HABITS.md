# OATH HABITS: DECISIONS (habit levels, the bath hold and the settings of both)

Project ASHBORN, owner Hari. Written 2026-12-20 from the planner's plan (PLAN_dynamic_day_habits_oath_look.md, sections 3 and 4) and the owner's voice notes.
Labels follow DECISIONS_DAY_SCORE.md: **DECIDED** = the owner said yes. **DEFAULT** = the planner's pick, cheap to change. **NOT VERIFIED** = needs a look before it is called done.
Nothing here changes the counters of the Oath (water, sleep, face washes) or the oath itself (the stopwatch, the pledge, the break path). It adds a level to each counter, a "bathed" mark for the day, and the numbers that both use.

## 1. What it is
- A habit (sleep, water, face washes) has a LEVEL for a day: low, mediocre or good. The level is worked out from the plain counter when it is shown, and saved nowhere (section 2).
- A day can be marked BATHED by holding the "Face washes" label of the Oath panel (section 4).
- Every number in this file is changeable by the owner, none is fixed in the code of a screen (section 3 and 6).

## 2. Habit levels
- **A cut-off is the number where a level starts.** Below the mediocre number a habit is low, from the mediocre number up to below the good number it is mediocre, from the good number it is good. Mediocre is always below good, so no level can be skipped.
- Starting numbers (DECIDED: the numbers of the mockup that the owner liked):

| Habit | Unit of the counter | Mediocre from | Good from |
|---|---|---|---|
| Sleep | half hours | 10 (5 h) | 14 (7 h) |
| Water | steps of 200 ml | 6 (1.2 L) | 10 (2.0 L) |
| Face washes | times | 2 | 3 |

- **Worked out when shown (DECIDED).** Changing a number re-scores every past day. This is the same idea as the day score (raw numbers are kept, so past days can be re-scored).
- Sleep that was never entered has NO level: it is not a bad night. 0 water and 0 face washes are low.
- Sleep still belongs to the day before (the Oath asks about yesterday). A day's level for sleep is read from the row of that day, as the counter is.
- **Bathed does not change the face level** (DECIDED, no double counting). It is shown on its own.
- Limits of a number (the same as the checks of the table): sleep 1 to 28 half hours, water 1 to 12 steps, face washes 1 to 30 times.

## 3. Where the numbers live
- **Table `oath_settings` (DEFAULT):** one row per person, made by the first save. Seven numbers: the mediocre and the good number of the three habits, and the seconds of the bath hold. Same security as the other Oath tables: the person can read their own row, nothing can write it except the two functions below.
- **No row means the starting numbers.** They are written ONCE, in the app (`OATH_LEVEL_DEFAULTS` and `BATH_HOLD_DEFAULT_SECONDS` in oathMaths.ts), and nowhere in the SQL, so there is one copy to change.
- **All seven numbers are saved together** (`oath_set_settings`), because the check "mediocre below good" needs both numbers of a habit at once. A refused set changes nothing (error BAD_SETTINGS).
- **Back to the starting numbers** (`oath_reset_settings`) deletes the row.
- The panel reads the settings with the same call as the counters (`oath_state` carries them), so there is no extra reading.

## 4. Hold "Face washes" to mark the day as bathed
What the owner sees (DEFAULT where marked):
1. He presses and holds the **"Face washes" label** (the F badge and the words). A fill grows from left to right behind it.
2. As the fill passes, the text turns **dark** (the ember ink on the ember fill). This is the "committed" look.
3. The hold takes **3 seconds** (DEFAULT; the owner said 3 or 4). It is a setting from 2 to 4 whole seconds (section 6).
4. Let go early and the fill drains back at once. Nothing is saved.
5. When the hold is complete the label **stays filled with dark text for the rest of the day**, and the line under it says "bathed today". Tomorrow it starts empty (the mark belongs to the day it was made on).
6. **Undo (DEFAULT):** hold it again for the same time. The fill drains while you hold, and when it is empty the day is no longer bathed. A short tap does nothing, so a stray touch cannot change it.
7. Keyboard: hold Space or Enter. A screen reader's own press (a click with no pointer and no key) counts as a full hold, as on Move Up. The row is announced as pressed once bathed.
8. **Reduced motion:** nothing slides; the fill fades in over the hold time instead, so it still follows the hold.
9. A short vibration on completion where the phone allows it (DEFAULT, 40 ms, nothing where it is not supported).
- **The fill covers the label side only (DEFAULT, a change from the plan's wording "across the row").** The plus and minus of the face counter stay on the plain dark background. A fill under them would put white glyphs on orange (about 2 to 1 contrast) for the last part of the hold. If the owner wants the fill under the whole row, the glyphs must change colour as it passes; this is a separate, larger change.
- **A bath does not add a face wash** (DECIDED). The plus and minus work as before, and "Wash your face" on the last screen of the break path still only adds 1 to the counter.
- **Offline:** the label is shut while the panel is shut (no reading yet, or no connection), as the other buttons are. A hold that is on its way when the connection goes is cancelled.
- If the database refuses the write, the mark goes back to what the database last said and the reason shows, as for the counters.

## 5. Database
- `oath_days.bathed` (true or false, default false, with an ALTER TABLE line for a database made before it). It belongs to the row of the day it is marked on, like water and face. Sleep written to yesterday's row never touches it.
- `oath_day_set` gets an optional `p_bathed`. As before, only the values that are sent change: a water tap keeps the bath, a bath keeps the water. The old function with four arguments is dropped in the same file, because two functions with the same name would make every call ambiguous.
- `oath_state` returns `bathed` inside `day`, and `settings` next to it (null while none were saved).
- A database that was not updated yet sends neither key. The app reads that as "not bathed" and "no saved settings" and keeps working.
- The SQL is run by hand in the Supabase SQL Editor (oath_schema.sql, then oath_verify.sql: 31 rows, every result equal to expect). Try it on the TEST account first.

## 6. The sheet "Habit levels" in the Oath panel (DEFAULT)
- A small button, **Habit levels**, on the right above the rows of the Oath panel opens it in place of the home view (the stopwatch stays; the rows and the two big buttons are replaced). It stands there and not in the top right corner of the screen, which is where the menu button of the app is (menu.css). It holds, for each habit, two steppers (Mediocre from, Good from) in the unit people think in (hours for sleep in steps of half an hour, ml for water in steps of 200, times for face washes), one stepper for the hold time of the bath (2 to 4 seconds), and under each habit one line that says the three ranges in words ("Low under 5 h. Mediocre 5 h to under 7 h. Good 7 h and more.").
- The steppers stop where the rules stop: mediocre never reaches good, nothing leaves its limits. So a set that is refused cannot be made on this screen.
- Save sends all seven numbers together. "Back to the starting numbers" is shown only while something is saved. Nothing changes until Save is pressed.
- How it behaves (DEFAULT): Save stays on the sheet and says "Saved.", or the plain words of the refusal while the typed numbers stay. Back drops what was not saved. The sheet is shut whenever the panel closes, so the panel opens at the counters. Without a connection the steppers still move, Save and "Back to the starting numbers" are shut and the sheet says "Saving needs a connection.". The steppers and both buttons are shut while a call is on its way. A draft that was not edited follows the database (another device saved); an edited draft is never overwritten.
- The levels are not drawn in the rows of the panel (the owner said to keep the look). The Calendar will read them later and draw them, with the ring of a bathed day on the face badge.

## 7. What it does not do
- No number for one single day, only for a habit.
- No level is saved per day, and no past day is stored as good or low.
- The bath is not a rule of Floors and does not change a day score or a day colour.

## 8. NOT VERIFIED
- The SQL ran on a scratch PostgreSQL 16 (fresh install twice, an upgrade of a database that had the old function and rows, 63 behaviour checks), not on the owner's Supabase. The owner pastes it once, on the TEST account first.
- The sheet Habit levels (OathLevels.tsx, its css and its tests) was written in session 9 with NO network. In session 10 (with network) the whole tree was checked: `tsc -b` clean, the full vitest suite (113 files, 4741 tests) green, lint 29 warnings and 0 errors (the same as master, none in Oath files), `vite build` ok, `check-tags` TAGS OK and CONNECTIONS OK (one fix: the Files column of the AB:OATH.LEVELS row in CODE_MAP.md named src/oath.css, which has no such tag; the css is inside AB:OATH.PANEL, as for AB:OATH.BATH). The sheet has NOT been looked at in a browser yet (390 / 320 / 1280 px), and its tests have not had a mutation check of the component (only the pure rules had: 4 of 4 mutants caught).
- The look of the hold on a real phone (the fill, the dark text, the thumb on the label, a long press that must not open a menu or select text) has been checked in a browser at phone width only.
