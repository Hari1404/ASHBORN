# CALENDAR: DECISIONS (Month, Year, Track, the data behind them, and how to add to it later)

Project ASHBORN, owner Hari. Written 2026-12-20 from the plan (PLAN_dynamic_day_habits_oath_look.md, sections 5 to 7), the two mockups (v10, v11) and the owner's voice note of 2026-12-20: "do what is best, do not ask, and make it so that I can add something in future."
Labels follow DECISIONS_DAY_SCORE.md: **DECIDED** = the owner said yes. **DEFAULT** = the planner's pick, cheap to change. **NOT VERIFIED** = needs a look before it is called done.
Because the owner asked not to be asked, every open question of the plan is answered here as a DEFAULT. Each one says where it can be changed.

## 1. What it is
- The Calendar screen (#calendar) is a real screen. It replaces the placeholder and its Dark Veil background (CONNECTIONS.md C23 and C59 are changed in the same packet).
- Two views, both read-only: **Month** (this packet) and **Year** (this packet). **Track** was added later (section 11).
- Nothing on the Calendar writes anything. It only reads, so it cannot break the timer, the Oath or Floors.

## 2. Where the numbers of a day come from (DEFAULT, the one real decision)
- **One new read-only database function**, `calendar_range(p_from date, p_to date)` in `supabase/calendar.sql`. It gives the facts of every day from `p_from` to `p_to` in ONE call. The owner pastes that file once in the Supabase SQL Editor, as for the other SQL files, and then `supabase/calendar_verify.sql`.
- **Why not `day_results` of Floors:** it holds only days that Floors has closed since Floors was started (no earlier days, no today), it stores the score once when the day closes (a later re-score of the raw sessions would not show), and it has nothing about the Oath. The Calendar must show every day, and must agree with the Overview.
- **The minutes of a day are the same number as the Overview's** `credited_minutes` of `timer_day_score`: the function uses the same `timer_session_score` and adds the credited seconds of the sessions of each day (the saved `day` column, never worked out again). So the colour of a day on the Calendar and the colour of the Overview can never disagree (plan section 2).
- **The reply is made of LAYERS**, one key each: `study` (the minutes and the sessions of a day) and `oath` (water, sleep, face washes and bathed of a day), plus the saved `oath_settings` (or null). A day that has nothing in a layer is simply not in that layer. The app reads the layers it knows and ignores the ones it does not know.
- The range is at most 400 days (a Year needs 366). A longer range is refused with BAD_RANGE. No sign in is NOT_SIGNED_IN.
- **The floor of a day does NOT come from this function.** It comes from Floors, through the shared reader `readConditionFloors` (conditionFloors.ts) that the Overview already uses: closed days carry their floor and their verdict, the days still open are judged by the current attempt.

## 3. The colour of a day (DECIDED by section 2 of DECISIONS_DAY_COLOUR.md)
- A day is tinted by `conditionFromMinutes(minutes, cutoffsOfDay(floors, day))`, the SAME two functions the three Overview screens call. A day played on floor 1 turns good at 90 minutes, on floor 3 at 180 (the table of DECISIONS_DAY_COLOUR.md section 2). The Calendar holds no minute number of its own.
- A day with no minutes is `unknown` (a quiet empty tile), as on the Overview.
- The four conditions keep their four colours of `OVERVIEW_DAY_PALETTE`. The tile also carries a **pattern** so that colour is never the only sign (the mockup does this: solid = good, dashes = okay, dots = not enough): the pattern is chosen by the condition in one table in calendarLayers.ts.

## 4. Habit badges (DECIDED by the mockup; the numbers are the owner's settings)
- A day shows a badge for sleep, water and face washes, each as low, mediocre or good, worked out with `habitLevel` and the **saved** `oath_settings` (or `OATH_SETTINGS_DEFAULTS` while none were saved). Change a cut-off in the Habit levels sheet and every past day changes with it (DECISIONS_OATH_HABITS.md section 2). Nothing is saved per day.
- Sleep is the sleep of THAT day (DECISIONS_OATH_HABITS.md), as the Oath saves it. A sleep never entered has no level and no badge (`habitLevel(null)`).
- A bathed day gets the ring on the face badge. A bath does not change the face level (DECISIONS_OATH_HABITS.md section 4).
- A day in the future has no habit badge and no colour.

## 5. The layout (DEFAULT, from mockup v11)
- Weeks start on **Monday** (the mockup). The one constant is `CALENDAR_WEEK_STARTS_ON` in calendarRules.ts; changing it changes the grid and the header together.
- **Laptop:** seven days a row. **Phone (under 700 px):** four days a row, and the weekday is written on every tile (the grid has no header row there), as in v11. The week summary tile ("Week 14 to 20 Dec, 5 of 7 days studied, 9 h 40 min") ends every week.
- A tile shows: the day number, the tint and pattern, the study time ("1 h 35 min") and the badges of ONE layer. The chips are Oath, Habits and Floors, one on at a time, Habits at first: the Oath badge has the day of the run, or a red cross on the day it broke; the habits are three badges; the floor chip has the floor number and a hit, skip or broken sign. Today has an outline. A tap opens the day card (section 6); it never leaves the screen.
- Month title in Syne 700 to 800, everything else in Space Grotesk with tabular figures (plan section 5). Nothing is installed.
- **The background** is plain css, no canvas and no script (plan section 6): the page colour and two big soft radial gradients in the colour of TODAY's condition. No backdrop-filter, no blur filter, no animated background-position. No motion in this packet; the optional slow drift of the plan stays out until it is measured. (The dock of the Track, section 11, moves.)

## 6. The day card (DEFAULT)
- A tap on a tile (or Enter or Space on it) selects the day and shows its card under the grid: the date in words, the study time and the number of sessions, then the lines of ALL layers, also of the ones that are not on: the Oath ("Oath kept, day 4"), the three habits in words ("Sleep 7 h, good") and the floor with the day of its attempt ("Floor 2, day 5, hit"; a miss goes back to day 1). A second tap on the same tile, or Escape, closes it. No sheet over the screen, no backdrop.
- The card is plain text in a region the screen reader announces politely. It shows nothing that is not in the data.

## 7. Year (DEFAULT, built by hand, no library)
- Twelve small month blocks, one small square per day, tinted by the same function as the Month (so the Year is a heat map of the same four conditions, and follows the floor rules). Months in a row of three on a laptop and two on a phone.
- Chips pick what the squares show: the day colour (at first), the Oath, the habits or Floors, each in the same four colours.
- A tap on a square opens that month in the Month view with that day selected. The year arrows move one year. One range call of the whole year (at most 366 days).

## 8. How to ADD something later (the owner's request)
This is the part that must stay true. A new thing on the Calendar (a new habit, a new count, a new mark on a day) is added in **three places and no screen code**:
1. **The database:** one more key in the reply of `calendar_range` (a new layer, for example `books`), written in `supabase/calendar.sql`. The old layers do not change, and an app that does not know the new key ignores it.
2. **The reader:** one more small reader in `calendarApi.ts` (what the layer's rows look like, checked). A layer that is missing from the reply reads as empty, so the app keeps working before the SQL is run.
3. **The registry:** one more object in `CALENDAR_LAYERS` (calendarLayers.ts): its id, its label, whether it is on at first, and a function that turns the facts of a day into badges. The screen draws the chips of the layers, the badges of the days and the lines of the day card from that list only.
- Every number a layer needs (cut-offs, targets) comes from a settings record that already exists or a new one, never from the registry. The registry holds words and shapes, not numbers.
- A test walks the whole registry (every layer has a unique id, a label and a badge function that never throws on an empty day), so a broken new layer is found at once.

## 9. What it does not do
- No editing of a day (the Oath panel and the timer are the only places that write).
- No saved choice of layers or of the view (they start the same every time; saving them is a small later step).
- No sound, no animation but the dock of the Track, no new package.

## 10. NOT VERIFIED
- The SQL has not run on the owner's Supabase. It ran on a scratch PostgreSQL 16 with a stand-in for Supabase (the two layers of the Track too; calendar_verify.sql 7 of 7), not on Supabase itself.
- What was run on the code (21 Dec 2026): the full suite (122 files, 5188 tests), `tsc -b`, lint (29 warnings), `vite build`, `check-tags` (TAGS OK, CONNECTIONS OK).
- Looked at in a headless browser with made-up data: the Track (320, 390, 760 and 1280 px), the Month with its three chips, the day card and the Year with its layers (320, 390 and 1280 px). Nothing was tried on a real phone.
- Syne at small sizes (plan section 5): if it is too loud, the big numbers fall back to Space Grotesk 700 in one css variable.
- That `calendar_range` and `timer_day_score` give the same minutes to the thousandth for the same day (a test on a scratch PostgreSQL compares them; the owner's check is in `calendar_verify.sql`).

## 11. Track (DECIDED by the owner's approval of the replica, 21 Dec 2026)
- The month as **Week bars** or as **Lines** (rows: Oath run, Sleep, Water, Face, Floor hit, one for each region that ran). **Weeks come first** (the owner, 21 Dec 2026): the Track opens on Weeks and Lines is the second drawing. No layer chips and no day card.
- A floating **dock** holds Weeks or Lines (Weeks first), Show (Everything, Regions, Oath, Floors; Lines only), Status (All, Running, Late, Passed), Regions (pick many) and Longest first. It grows and fades (270 ms), and not at all when the device asks for less motion.
- A status is the tone Learn gives the region, so a region passed after its limit is listed under Late. A set-aside region under its limit is grey and listed under All only (DEFAULT).
- The filters stay while the Calendar is open; nothing is saved.
- The colour of a running region is the accent of TODAY's condition, as in the replica. On a good day that is the colour of a passed region (open for the owner).

## Week bars, second look (CAL3, 2026-12-21; replaces what section 11 says about their colours and labels)
- A bar has the colour of its subject in Learn (subjectColours.ts). Set aside stays grey. Late is written in words, not shown by colour. The Oath is a bar of its own, orange, hidden while a status or regions are chosen.
- Every row of a bar says in brackets the day it had reached by the end of that row.
- A tile shows the study ring (towards a good day), the floor and the three habits. Under the mouse or tapped: glow, one joined outline in the colour of its subject round all its days (no line inside); it glows between the tiles and round the edge, and the tiles keep their day colour, the rest steps back, a small card.
- Lines and the dock still use the colours of the status.

## 12. Speed of the Track (21 Dec 2026, DEFAULT: the owner asked for it to be optimized; no look or rule changed)
- **What was slow:** every hover or tap on the Track drew the whole month again, and worked out again what does not change with it: the colour, ring, habits and floor of all days, the week summaries, the bar lanes, the rows of Lines.
- **What was done, nothing else:** (1) Weeks: the facts of each day tile (`TileModel`), the week summaries, the bar items and the lanes of each row are kept with `useMemo` for the month; a day tile (`DayTile`) is a `memo` component that is drawn again only when its own facts or its highlight change. (2) Lines: the rows (`groups`), the shown and picked regions are kept; a cell (`Cell`) is a `memo` component. (3) A mouse that says the same row and day again no longer sets state (`hoverTo` in CalendarTrack.tsx).
- **What did not change:** every number and word on the screen, every `data-` attribute and class (so calendar.css and CONNECTIONS.md C118 and C119 are untouched), the data call, the hook.
- **Measured** (a test month with 31 tiles and 11 bars, 300 taps, median of 5 runs, jsdom, the original code and the new code one after the other): Weeks about 4.9 ms to 2.7 ms per tap, Lines about 4.4 ms to 2.8 ms. NOT VERIFIED on a real phone: jsdom has no real painting, so the numbers show the relative saving of the React work only.

## 13. Stats (2026-12-21; the owner asked for graphs, by week, month and year; the choice of numbers is DEFAULT)
- A third drawing in the dock of the Track: Weeks, Lines, Stats. It has Week (first), Month and Year and its own arrows; the month title and month arrows are hidden. It opens on the period of today.
- Shown: study time (against the period before), time per day, sessions, days studied, longest streak inside the period, best day, a bar for every day (every month in a year), the count of day colours, habit levels, floor verdicts, Oath days, and for a month or year the average of each weekday.
- A running week or month is compared with the same number of days of the one before. A year is not compared (two years are more than one call may ask for).
- Averages count every day up to today, also days with no study. No SQL and no new package: it uses calendar_range.

## 14. The highlight of the week bars moves (2026-12-21; the owner: it appeared too suddenly; replaces "no animation but the dock")
- The outline and glow of a bar swell into place (420 ms) and fade out (280 ms). The card rises (320 ms) and fades. The bar glow and the tiles ease (300 ms). DEFAULT times, in calendar.css.
- Nothing moves when the device asks for less motion. Lines and Stats are unchanged.

## 15. The Year has marks of its own for each layer (the owner asked; the marks are DEFAULT)
- Before: Oath, Habits and Floors were turned into the four colours of a day, so the three looked alike and the key still explained the day colour.
- Oath: an orange line joins the days of a run; a red cross is the day it broke. Habits: three bars (sleep, water, face washes), taller is better, a short grey mark is not entered. Floors: the floor number in a disc for a hit, arrows in a dashed box for a skip, a cross for a miss.
- With a layer chosen, the key under the Year shows only that layer's marks, drawn as in the squares. Day colour is unchanged. The signs grow with the square (laptop). This replaces what section 7 and CAL2C say about the colours of a layer in the Year.
