# CALENDAR: DECISIONS (Month, Year, the data behind them, and how to add to it later)

Project ASHBORN, owner Hari. Written 2026-12-20 from the plan (PLAN_dynamic_day_habits_oath_look.md, sections 5 to 7), the two mockups (v10, v11) and the owner's voice note of 2026-12-20: "do what is best, do not ask, and make it so that I can add something in future."
Labels follow DECISIONS_DAY_SCORE.md: **DECIDED** = the owner said yes. **DEFAULT** = the planner's pick, cheap to change. **NOT VERIFIED** = needs a look before it is called done.
Because the owner asked not to be asked, every open question of the plan is answered here as a DEFAULT. Each one says where it can be changed.

## 1. What it is
- The Calendar screen (#calendar) is a real screen. It replaces the placeholder and its Dark Veil background (CONNECTIONS.md C23 and C59 are changed in the same packet).
- Two views, both read-only: **Month** (this packet) and **Year** (this packet). **Track** is NOT built yet (section 9): it needs the learning regions, which are a second read.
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
- A tile shows: the day number, the tint and pattern, the study time ("1 h 35 min"), the three habit badges and, when Floors judged the day, the floor chip (the floor number and a hit, skip or broken sign). Today has an outline. A tap opens the day card (section 6); it never leaves the screen.
- Month title in Syne 700 to 800, everything else in Space Grotesk with tabular figures (plan section 5). Nothing is installed.
- **The background** is plain css, no canvas and no script (plan section 6): the page colour and two big soft radial gradients in the colour of TODAY's condition. No backdrop-filter, no blur filter, no animated background-position. No motion at all in this packet; the optional slow drift of the plan stays out until it is measured.

## 6. The day card (DEFAULT)
- A tap on a tile (or Enter or Space on it) selects the day and shows its card under the grid: the date in words, the study time and the number of sessions, the floor line ("Floor 2 · hit · day 5 of 21" is NOT shown: only what the data gives, "Floor 2, hit"), and the three habits in words ("Sleep 7 h, good"). A second tap on the same tile, or Escape, closes it. No sheet over the screen, no backdrop.
- The card is plain text in a region the screen reader announces politely. It shows nothing that is not in the data.

## 7. Year (DEFAULT, built by hand, no library)
- Twelve small month blocks, one small square per day, tinted by the same function as the Month (so the Year is a heat map of the same four conditions, and follows the floor rules). Months in a row of three on a laptop and two on a phone.
- A tap on a square opens that month in the Month view with that day selected. The year arrows move one year. One range call of the whole year (at most 366 days).

## 8. How to ADD something later (the owner's request)
This is the part that must stay true. A new thing on the Calendar (a new habit, a new count, a new mark on a day) is added in **three places and no screen code**:
1. **The database:** one more key in the reply of `calendar_range` (a new layer, for example `books`), written in `supabase/calendar.sql`. The old layers do not change, and an app that does not know the new key ignores it.
2. **The reader:** one more small reader in `calendarApi.ts` (what the layer's rows look like, checked). A layer that is missing from the reply reads as empty, so the app keeps working before the SQL is run.
3. **The registry:** one more object in `CALENDAR_LAYERS` (calendarLayers.ts): its id, its label, whether it is on at first, and a function that turns the facts of a day into badges. The screen draws the chips of the layers, the badges of the days and the lines of the day card from that list only.
- Every number a layer needs (cut-offs, targets) comes from a settings record that already exists or a new one, never from the registry. The registry holds words and shapes, not numbers.
- A test walks the whole registry (every layer has a unique id, a label and a badge function that never throws on an empty day), so a broken new layer is found at once.

## 9. What it does not do
- **Track is not built.** Learning regions and floor attempts as bars over the months need the learn tables (`learn_region_state`, `learn_item_state`) in a second layer; the registry and the layers of section 8 are made so that it can be added without changing the Month. The Track tab is shown shut, with its reason, as in the mockup.
- No editing of a day (the Oath panel and the timer are the only places that write).
- No saved choice of layers or of the view (they start the same every time; saving them is a small later step).
- No sound, no animation, no new package.

## 10. NOT VERIFIED
- The SQL has not run on the owner's Supabase. It ran on a scratch PostgreSQL 16 with a stand-in for Supabase (verify 7 of 7, 53 behaviour checks, mutants caught; see the worklog), not on Supabase itself. What was run on the code (20 and 21 Dec 2026): 377 Calendar tests, the full suite (121 files, 5125 tests), `tsc -b`, lint (29 warnings, none in a Calendar file, the same as master), `vite build`, `check-tags` (TAGS OK, CONNECTIONS OK). The tests run in jsdom: the css is checked by reading the file, not by looking at it.
- The Calendar has not been looked at in a browser (390, 320 and 1280 px).
- The look on a real phone. Syne at small sizes (plan section 5): if it is too loud, the big numbers fall back to Space Grotesk 700 in one css variable.
- That `calendar_range` and `timer_day_score` give the same minutes to the thousandth for the same day (a test on a scratch PostgreSQL compares them; the owner's check is in `calendar_verify.sql`).
