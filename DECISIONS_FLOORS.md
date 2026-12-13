# FLOORS V2: DECISIONS (the LOCK step)

> **REPO NOTE (added by Packet 13A).** Below this note is the planner's file FLOORS_V2_DECISIONS.md, copied word for word. The files it names (START_HERE, RULES_STRICT.md, FLOORS_V2_HANDOFF.md, FLOORS_V2_REPO_FACTS.md, FLOORS_V2_PACKET_PLAN.md, rules_ref/, sims_rules/, sims/) stay with the planner and are not in this repo. In this repo the rules are `src/lib/floorsRules.ts` (tag AB:FLOORS.RULES in CODE_MAP.md) and the worked examples E1 to E17 are tests in `src/lib/floorsRules.test.ts`. Where "Packet A" is written below, read Packet 13A (the rules) and Packet 13B (the database).

Project ASHBORN, owner Hari. Locked 2026-12-10 by the owner's "ok" to the planner's picks (START_HERE section 5, items 1 to 7, and the "Also" items).
This file wins over START_HERE, RULES_STRICT.md and FLOORS_V2_HANDOFF.md where they disagree. Nothing is built.
Packets cite rules by ID (F1, F2, ...) and examples by ID (E1, E2, ...).
Five details in section 10 (P1 to P5) are PENDING. P1 to P4 are written into the packets as defaults (his rule: choose, mark it as a default, change later). P5 is answered (2026-12-11): the targets are minutes, 60 / 90 / 120 / 180 / 240 / 270 / 300.
Checkpoint K (2026-12-10): the real repo was read; section 12 lists what it changed.
rules_ref/ holds an executable copy of these rules (TypeScript, pure functions) with every example below as a passing test (checkpoint J).

## 1. What Floors is
Seven floors. Each floor has a target score, a number of days, and skips per attempt.
Every closed day is compared with the current floor's target. When every day of the floor is a hit or a skip, Move Up appears. A miss restarts the same floor at day 1. A floor is never lost.

The seam with the day score: Floors never computes a score. It reads, per local date:
- the final day score, only once that day is closed;
- today's live score, for display only, never judged;
- the scoring formula version;
- whether a session that started on that date is still running.

## 2. Floors table (defaults; every value is a setting, see section 5)
| Floor | Name | Target | Days | Skips per attempt | Colour | Glyph |
|---|---|---|---|---|---|---|
| 1 | First step | 60 | 14 | 1 | #989898 | . |
| 2 | Finding rhythm | 90 | 21 | 1 | #ae9a8d | ~ |
| 3 | Building heat | 120 | 28 | 2 | #c97152 | * |
| 4 | In the zone | 180 | 35 | 2 | #f0772d | o |
| 5 | Locked in | 240 | 42 | 3 | #f9a129 | # |
| 6 | Near the top | 270 | 49 | 3 | #f2cd6f | 8 |
| 7 | The summit | 300 | 56 | 3 | #fdf6d8 | M |

Miss #ff5a4d, skip #8a8a8a. Heat ramp colours (decided 2026-12-09). Floor names are the old app's names.
The fastest possible climb, every day a hit, is 245 days. The expected time is about 10 months at 19 hits in 20 days and about 22 months at 9 in 10 (sims_rules/).

## 3. Rules
**F1 Day outcome.** Each closed day of an attempt is exactly one of hit, skip or miss.
- Hit: the final score is at or above the target.
- Skip: a skip was used that day and the target was not reached (see P2).
- Miss: below the target with no skip. A day with no sessions at all (app never opened) is also a miss.

**F2 Day boundary.** A day is a local calendar date in the profile's timezone, midnight to midnight.
- Every date comes from ONE date helper, never via UTC. The old app had an IST bug.
- A day closes once it is over AND no session that started on it is still running.
- Today is never judged.

**F3 Miss.** A miss ends the attempt.
- The same floor starts a new attempt at day 1 on the next day.
- Cleared floors stay cleared. Floors never go down.

**F4 Skip.**
- (a) Only for today, before today closes. Never for a past day.
- (b) The budget per attempt is the floor's Skips setting.
- (c) No skip on a floor's last day; that day must be a hit.
- (d) No skip the day after a skip, so never two in a row.
- (e) A skipped day counts as one of the floor's days.

**F5 Gap.** Unopened days are closed on the next app open, and each one is a miss (F1).
- A run of misses in a row counts as ONE reset. An attempt that ends in a miss before it had any hit or skip day is not counted again: no new attempt_reset event.
- The gap is not free. The floor still restarts, and the current attempt's day 1 is the day after the last miss.

**F6 Move Up.**
- (a) Appears once the floor's last day has closed as a hit or skip. The earliest is the next day.
- (b) Manual: hold the button for 1.4 s. This is a code constant, retuned in the real-phone hold test (Packet F).
- (c) Days between the last day closing and pressing Move Up are not judged. They are stored as not judged, never counted, and never shown as hit or miss.
- (d) The day Move Up is pressed is day 1 of the next floor. When it closes it is judged against the next floor's target. CHANGED by the owner 2026-12-12 (Packet 13H2): after the hold a popup asks START TODAY (this rule, as before) or START TOMORROW (day 1 is the next date; the press day is stored as not judged, like the days in (c), and is never a hit, a skip or a miss).
- (e) It is one transaction: a floor_cleared event plus a new attempt. Pressing twice, or from two devices, moves up one floor only.

**F7 Summit.** When floor 7's last day closes as a hit or skip, floor 7 is cleared.
- There is no Move Up after floor 7.
- The summit stays lit and nothing demotes.
- Later days are not judged by Floors. The day score goes on as usual.

**F8 Correct a day.**
- Only fixes a recording error, such as a timer crash or a wrong session saved.
- Never turns a miss into a skip.
- Every correction is logged with date, old score, new score and reason.
- Details are PENDING as P1.

**F9 Settings change.** Changes to Target, Days or Skips apply from the next attempt.
- The current attempt keeps the values it started with; they are copied onto the attempt when it starts.
- Past day records are never rewritten.

**F10 Records written once.** Each closed day stores:
- date
- final score
- formula version
- status (hit / skip / miss / not judged)
- floor
- attempt id

Floors counts these records and never recomputes the past from scores. A formula change never changes past days.

**F11 Catch-up close.** On app open, close every unclosed day from the day after the last closed day through yesterday.
- It is safe to run twice, and safe from two devices.
- The result is the same either way: no duplicate rows, no duplicate events.

**F12 Events log (dated).**
- Events: floor_cleared, attempt_reset, skip_used, day_corrected.
- day_corrected is added here to log F8.
- Achievements (Phase 2) read events, not counters.

## 4. Worked examples (Packet A turns each into a test)
Dates are in 2027; Mon 4 Jan 2027 starts each attempt unless stated. Floor 1 = target 30, 14 days, 1 skip. Floor 3 = target 45, 28 days, 2 skips. These are the numbers of the examples (the old points). Since P5 the seeded targets are minutes; the examples stay as written, because the rules only compare a score with a target.

| ID | Setup | Expected |
|---|---|---|
| E1 | Floor 1, Jan 4 to Jan 17 all hits | Jan 17 is day 14. Move Up appears Jan 18. Pressed Jan 18: Jan 18 is floor 2, day 1, target 40 |
| E2 | As E1, Move Up pressed Jan 22 | Jan 18 to 21 are not judged. Jan 22 is floor 2, day 1 |
| E3 | Floor 1, on Jan 17 (day 14) | Skip disabled: "No skip on a floor's last day." |
| E4 | Floor 3, skip Jan 8, target not reached | Jan 9: skip disabled ("No skip the day after a skip."). Jan 10: skip allowed (2nd). From Jan 11: "No skips left in this attempt." |
| E5 | Floor 1, Jan 4 to 8 hits, Jan 9 score 22 | Jan 9 is a miss. Jan 10 is day 1 of a new attempt. One attempt_reset |
| E6 | Floor 1, Jan 4 to 8 hits, app not opened Jan 9, 10, 11, opened Jan 12 | Jan 9, 10, 11 closed as miss. Exactly ONE attempt_reset. Jan 12 is day 1. Jan 12 to 25 all hits means Move Up on Jan 26 (the old app could never clear this) |
| E7 | E6 catch-up run twice | Same rows, still one attempt_reset |
| E8 | Session Jan 7 23:30 to Jan 8 00:40 | Jan 7 does not close until 00:40. The session counts for Jan 7 (assumed day score rule: a session belongs to the day it started; confirm in the day score packet) |
| E9 | App open across midnight Jan 7 to 8, Skip pressed 00:05 | Skip is for Jan 8, not Jan 7 (old bug 4) |
| E10 | Profile Asia/Kolkata, session 00:30 IST on Jan 5 (19:00 UTC Jan 4) | Counts for Jan 5 |
| E11 | Floor 1, live score 32 at 18:00, then a short session (old formula: under 10 min = -5) | Closes at 27, a miss. The live score is never judged |
| E12 | Floor 1 day 5, Target changed to 35 | Rest of this attempt judged at 30. Next attempt uses 35. Past records unchanged |
| E13 | Formula version bumped after Jan 8 | Jan 4 to 8 keep their scores and statuses |
| E14 | Move Up pressed on phone and laptop | One floor_cleared, one new attempt, one floor up |
| E15 | Floor 7 day 56 closes as a hit | Floor 7 cleared. No Move Up. Later days not judged. Summit lit |
| E16 | (needs P2) Floor 3, skip Jan 8, score 50 | Jan 8 closes as a hit and the skip comes back. Jan 9: skip allowed |
| E17 | (needs P1) Floor 1, Jan 9 closed 22 (miss) because a 40 min session was lost; on Jan 10 he adds it | Jan 9 rescored 42, a hit. The first attempt continues; Jan 10 is day 7. day_corrected logged. On Jan 11 Jan 9 can no longer be corrected |

Also port from sims/v2_sim.py: 31 clean days after a gap are clearable; catch-up is idempotent; a later target change does not alter past records.

## 5. Settings (one place per floor), owner-facing wording
| Key | Label | Line under it | Default | Applies |
|---|---|---|---|---|
| target | Target | Score a day needs to be a hit. | 60 / 90 / 120 / 180 / 240 / 270 / 300 | From the next attempt |
| days | Days | Days to clear this floor. | 14 / 21 / 28 / 35 / 42 / 49 / 56 | From the next attempt |
| skips | Skips | Skips per attempt. Not on the last day, not two in a row. | 1 / 1 / 2 / 2 / 3 / 3 / 3 | From the next attempt |

Note shown on the settings screen: "Changes start with your next attempt."
Name, colour and glyph are stored in floor_settings too, but they are not on the settings screen.
Hold time is not a setting.

## 6. Screens (phone first)
**Tower.**
- Seven floors, one window per day, in rows of 7. A lit shaft, with the car on the current floor.
- The window count comes from Days (never hard-coded).
- The current floor shows the current attempt. A cleared floor shows the attempt that cleared it. Future floors show blank windows.
- No red windows in the tower. Misses live in the away sheet and the attempt history.
- Today's window shows the live score. It is not judged.

**Floor detail.**
- Tap a floor and its days open in place; the other floors squeeze and the car follows.
- Skip dots show the skips left.

**Skip button.**
- SKIP TODAY when allowed.
- When disabled, it shows one line saying why (section 7).

**Move Up.**
- HOLD TO MOVE UP, then MOVING UP while the car rides.
- The number rolls, then a toast (MOVED UP TO FLOOR 4) and a small shake.
- Under the button: TODAY IS DAY 1 OF FLOOR 4.

**Away sheet** (shadcn Sheet on phone, Dialog on PC).
- When it shows: see P3.
- Heading: the dates, e.g. DEC 7 – DEC 9.
- One row per closed day with a split-flap HIT / SKIP / MISS.
- A day with no sessions shows MISS and has no CORRECT A DAY.
- Button: OK.

**Hub card.** A row of seven glyphs, the floor number and today's bar, linking to the Floors tab (next to the day score).

**Not in v1.**
- ClickSpark (no).
- Desktop layout: lobby panel, skyline, hover tooltip (later, Packet G, decided then).
- Ambient glow and embers come in Packet G and respect reduced motion.

## 7. Words (locked; no other new words without the owner's ok)
| Where | Text |
|---|---|
| Floor done | CLEARED |
| Move Up button / during ride | HOLD TO MOVE UP / MOVING UP |
| Under Move Up (new, cut if unwanted) | TODAY IS DAY 1 OF FLOOR 4 |
| Toast after Move Up | MOVED UP TO FLOOR 4 |
| Skip button | SKIP TODAY (old app's words) |
| Skip disabled, last day | No skip on a floor's last day. |
| Skip disabled, day after a skip | No skip the day after a skip. |
| Skip disabled, budget used | No skips left in this attempt. |
| Away sheet heading | the dates, e.g. DEC 7 – DEC 9 |
| Away sheet rows | HIT / SKIP / MISS |
| Away sheet button | OK |
| Correction | CORRECT A DAY |
| Settings | Target, Days, Skips; "Changes start with your next attempt." |

Cut: FLOOR 0N REACHED, NEXT FLOOR, LAST DAYS, AHEAD, CURRENT, WHILE YOU WERE AWAY, OKAY.

## 8. Data (finalised by Packet 13B: the names and keys are the ones in supabase/floors_schema.sql, which also has one small state row, floor_state)
- **floor_settings**: floor, name, target, days, skips, colour, glyph, updated_at.
- **floor_attempts**: id, floor, started_on, target, days, skips (copied at start), ended_on, end_reason (miss / cleared).
- **day_results**: one row per profile per date (unique, so catch-up is idempotent). Columns: score, formula_version, status (hit / skip / miss / not_judged), floor, attempt_id, closed_at.
- **floor_events**: id, type, date, floor, attempt_id, data, created_at. Unique per event, so retries never duplicate.
- **Skip.** Pressing SKIP TODAY stores a pending skip for today. skip_used is written only when the day closes as a skip, because with P2 a pressed skip can still close as a hit.
- **No-progress attempts.** Packet A picks how they are stored (F5); the outcome in E6 is what is locked. The reference makes one attempt per miss and counts no reset for an attempt with no hit or skip day. Attempt history should hide those empty attempts.
- **Correction.** The correction replaces what yesterday's close wrote (its row and its events) in one transaction, and adds day_corrected with the old and new score.

## 9. Tests Packet A must include
E1 to E17, the v2_sim.py scenarios, midnight with the app open, the IST date, and two-device runs of the catch-up and of Move Up.
rules_ref/engine.test.ts already has all of these against the reference (23 tests, two of them seeded fuzz runs of the invariants). Packet A ports them to the real data layer and must get the same answers.
Each packet ends with a verify step (NO-BUGS rule).

## 10. PENDING (owner ok needed)
**P1 Correct a day.**
- You fix that day's sessions: add a lost one, or fix a wrong time. The score is recomputed from the sessions. You never type a score.
- Only for yesterday, until today closes. Only for a day that has at least one session.
- Not once Move Up has been pressed today. Otherwise a fix could undo a floor you already moved up from.
- A fix cancels a skip pressed today; press SKIP TODAY again if you still want it (it is checked again).
- If yesterday was the miss that reset the attempt and the fix makes it a hit, the old attempt continues and today becomes its next day.
- If a fix turns a hit into a miss, the attempt ends there.
- Every correction is logged (F8).

**P2 Skip, then reach the target.** If you used a skip and still reach the target, the day closes as a hit and the skip comes back. There is no Undo button.

**P3 When the away sheet shows.** On app open, only if the catch-up closed a miss or closed 2 or more judged days. On a normal day (yesterday closed as a hit or skip) there is no sheet; the tower just updates. Days waiting for Move Up, and days after the summit, are not judged and never open the sheet.

**P4 Where v2 starts.** Floor 1, day 1, on the day Floors v2 goes live. Nothing carries over from the old app: its targets (30 to 100) and days (14 to 32) differ from v2, and its saved days have the bugs in the long handoff section 4. Days before go-live are not judged.

**P5 Targets are in minutes now (NEW, checkpoint K).**
- The day number the app really has is credited minutes (60 minutes in one go = 60), not the old points. The targets 30 / 40 / 45 / 55 / 65 / 70 / 75 were set in the old points as hours of focus: about 1, 1.5, 2, 3, 4, 4.5 and 5 hours (long handoff section 6). Kept as they are they would mean 30 to 75 minutes: below the Overview's own "okay" line (120 minutes), and the summit would be easier than an ordinary day.
- Recommendation (the same hours, as minutes): **60 / 90 / 120 / 180 / 240 / 270 / 300**. Floor 3 = 120 is the Overview's "okay", floor 5 = 240 is its "good", the summit is 5 hours. Days and Skips stay as locked.
- A different set changes only the seed rows of Packet 13B. The rules, the windows and the cost figures do not change (the cost model counts hits, not minutes).
- ANSWERED on 2026-12-11 (the owner's "ok"): 60 / 90 / 120 / 180 / 240 / 270 / 300. Packet 13B seeds them, and the tables of sections 2 and 5 show them.

Resolved from the repo (checkpoint K): real session 10 vs 45 min is not needed (the day number does not use it); offline: the app needs a connection, Floors does the same (default); one profile: one Supabase user, the owner (default). Still unknown: phone type and install style (only matters for the real-phone hold test).

## 11. Next (updated at checkpoint K)
1. Planner: write Packet 13A (the rules in TypeScript), tried on a clone first. FLOORS_V2_PACKET_PLAN.md has the whole list.
2. P5 is answered (2026-12-11) and Packet 13B (the database) is written. P1 to P4 stay defaults unless he objects.
3. Older text of this section, kept for history:
1. Owner: ok on P1 to P4; upload the project files (START_HERE section 7).
2. Planner: read the packet format, CODE_MAP, CONNECTIONS, package.json, tsconfig and the shadcn folder. Then fix the packet plan to the real format and numbering.
3. Packets A to G are written after Pro Timer and the day score are built (phase plan).

## 12. Findings against the real repo (checkpoint K; PROPOSED, nothing above is changed)
Facts and how they were checked: FLOORS_V2_REPO_FACTS.md. Where these lines differ from sections 1 to 9, the owner's ok decides; until then the packets use the wording here, because it is what the app really does.
- **F2, wording.** "The profile's timezone" means the device's time zone, as the Pro Timer uses it. Today is `localDay(now, deviceTimeZone())` (the helper already in `src/lib/timerMaths.ts`). A session belongs to the `day` saved when it started. Zone names are never compared as text (Asia/Calcutta and Asia/Kolkata are the same zone). No rule changes.
- **E8, changed.** Session Jan 7 23:30, still running at midnight: Jan 7 does not close while it runs (F2). When it is ended on Jan 8 at 00:40 the app cuts it at midnight: it counts for Jan 7 up to 00:00 and the rest counts for nothing. Then Jan 7 closes. The app never ends a session by itself, so a forgotten running timer keeps its day open until it is ended.
- **E11, changed.** The -5 rule is gone: with credited minutes a session can only add to the day number. The rule the example tests, "only the closed day's final number is judged, never the live one", still holds. The test stays, with a plain final number.
- **Floors reads** the final number of a day from the database function `timer_day_score(day)` (`credited_minutes`), and stores its own formula version: `2`.
- **P1, dependency.** CORRECT A DAY needs a way to add or fix a session. The app has none (timer functions: start, pause, resume, end, switch). It is blocked until a Pro Timer packet builds that. The away sheet is built without it.
- **Late confirmation.** When unconfirmed sessions are built (DECISIONS_DAY_SCORE.md 5c), confirming one changes a PAST day. Floors keeps what it stored (F10). Treat a late confirmation like a correction (P1). Decide in that packet.
- **Hub card.** There is no Hub screen (screens: overview, timer, calendar, guide). Default reading: a small card on the Overview next to the day number, linking to the new Floors screen.
- **Names.** "Packet A" in sections 4, 8 and 9 now means two packets: 13A (the rules in TypeScript, with the tests) and 13B (the database). "Packets A to G" in section 11 are the list in FLOORS_V2_PACKET_PLAN.md.
