# DAY COLOUR: DECISIONS (the day's colour follows the floor)

Project ASHBORN, owner Hari. Written 2026-12-20 from the planner's plan (PLAN_dynamic_day_habits_oath_look.md, section 2) and the owner's examples.
Labels follow DECISIONS_DAY_SCORE.md: **DECIDED** = the owner said yes. **DEFAULT** = the planner's pick, cheap to change. **NOT VERIFIED** = needs a look before it is called done.
Nothing here changes a rule of Floors. The colour only reads what Floors already knows (the floor a day was played on and that floor's target).

## 1. What it is
A day has one of four conditions: unknown (no time at all), notEnough (rose), okay (amber, Corona) and good (teal, Lagoon). The one place that says which is `conditionFromMinutes` in `src/lib/overviewCondition.ts` (tag `AB:OVERVIEW.CONDITION`). It is given the minutes of the day and the two cut-offs of that day. Before 2026-12-20 the cut-offs were fixed at 120 and 240 minutes. Now they follow the floor.

## 2. The rule
- **Okay from** = the target of the floor the day was played on. A day that is a hit for Floors is therefore never rose. (DECIDED by the owner's examples; the same number Floors judges: the credited minutes of the day score, verified in the code on 2026-12-20.)
- **Good from**, in this order (DEFAULT, except that floor 1 = 90, floor 2 = 120 and floor 3 = 180 are the owner's own examples):
  1. the minutes typed for that floor (section 4), else
  2. the target of the NEXT floor, else
  3. on the top floor, which has no next floor: its target plus 60 minutes.
- Good is always at least 1 minute above okay, whatever the numbers are, so a floor can never skip okay.
- Unknown stays as it was: no time at all.

With the seed of Floors (DECISIONS_FLOORS.md section 2) and nothing typed:

| Floor | Name | Okay from | Good from |
|---|---|---|---|
| 1 | First step | 60 | 90 |
| 2 | Finding rhythm | 90 | 120 |
| 3 | Building heat | 120 | 180 |
| 4 | In the zone | 180 | 240 |
| 5 | Locked in | 240 | 270 |
| 6 | Near the top | 270 | 300 |
| 7 | The summit | 300 | 360 |

## 3. Which floor counts, and when it is read
- Today uses the floor of the attempt that is being climbed. A past day uses the attempt it was played in (so a later change of a target does not recolour it: F9 of DECISIONS_FLOORS.md). A day that waits for Move Up uses the floor just cleared.
- If Floors was never started, or cannot be read, or the day is older than the first attempt: the old 120 and 240 are used, so nothing breaks.
- The Overview reads the floor next to the day's minutes, inside the same 1.5 second wait, never after it. If the floor does not arrive in time the day opens with the old numbers (DEFAULT).
- The minutes typed for GOOD are part of the same reading, so they follow the same timing.

## 4. The field "Good day from" on the settings of a floor (DEFAULT words)
It is one more field in the settings of an opened floor, under Target, Days and Skips, with its own tick.

| good_from | Good day from | Minutes a day needs to count as good. Empty: the target of the next floor. |

Note under it: "Changes apply to every day of this floor at once."

- It is NOT one of the three numbers that start with the next attempt (F9). It is no rule of Floors: no attempt copies it and no rule reads it. It applies to every day of that floor, at once, so it has its own tick and its own note.
- **Empty is allowed** and is the normal state. Empty means "the target of the next floor" (section 2), so moving a target moves the good line by itself. An empty field shows that number in grey as its placeholder.
- A number from 1 to 1440 minutes is allowed (the same limit as a target). A number at or under the target of the floor is accepted and the rule lifts it to the target plus 1 (section 2).
- Saving it (or any other setting) makes the Overview forget the floor it kept for a few seconds, so the colour follows at once.
- **Database:** `floor_settings.good_from` (empty allowed, 1 to 1440) and the writer `floors_set_good_from(floor, good_from)`. It changes no attempt, no result and NOT the version of the state, so a change on its way from another device is not made stale by it. A database that was not updated yet sends no `good_from`: the app reads that as none and keeps working. The SQL is run by hand in the Supabase SQL Editor (supabase/floors_schema.sql, then supabase/floors_verify.sql: 24 rows, result equal to expect).

## 5. What it does not do
- No number for one single day, only for a floor.
- It does not change what a hit is. A hit is still a day at or above the target of its attempt.
- The Calendar later calls the same function, so the tint of a day there and the colour on the Overview cannot disagree.

## 6. NOT VERIFIED
- The SQL of section 4 was written and read by the tests (they read its text) but was not yet run on a real database in the session that wrote it. The owner pastes it once, on the TEST account first.
