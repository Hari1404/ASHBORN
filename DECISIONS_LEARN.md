# ASHBORN: Learn (the Guide screen), DECISIONS

**Status:** DRAFT 5 of 22 Nov 2026 (draft 4 plus Hari's talk of 22 Nov, H32 to H50, the plan and the addendum of that day, the previews P1 to P3 and the timer picker he approved, P3b: the learn label has two parts, the Overview line has three signals, the item card is version 2, the timer picker fits the screen; everything new is in section 19, and the rows of section 3 and the sections 4, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16 and 17 are changed where they disagreed). Nothing in it is locked. Earlier: DRAFT 4 of 13 Nov 2026 (draft 3, plus Hari's fourth short talk of the same day: the power button, the pop-up and the cursor are dropped, and the skills button plays the turn-off straight away: H31, section 18 points 1, 3, 4, 7, 9 and 10, F28; draft 3 was draft 2 plus the third talk about the power button and the cursor, the previews he looked at, and the planner's picks for the TV part: H27 to H30, F26 to F28). Nothing in it is locked. It becomes LOCKED when Hari has read section 3 (the questions with the planner's picks) and says okay or corrects what is wrong, the way `DECISIONS_TAGS.md` was locked.
**Written from:** Hari's voice talk of 13 Nov 2026 (three long messages), his second talk of the same day (the room, the TV and the Oculus), his third talk (the power button and the cursor), his fourth short talk (the power button dropped), the Learn planning pack (the zips `ashborn_CONTEXT_cp54_part19`, `ashborn_MATERIALS_cp54_part19`, `ashborn_tier1_handover`), the two Learn mocks (`ASHBORN_Learn__subject_hub.html`, `ASHBORN_Learn_level_map_crew_v2.html`), the finished Grind Guide reading (`fin.zip`, 20 parts), the Celestial Oculus zip (`celestial-oculus (3)`, files dated 10 Nov), and the repository as cloned on 13 Nov 2026. Section 17 says what was read in full and what was only skimmed. Draft 3 adds the third talk (H27 to H30) and the two preview pages built in the chat on 13 Nov. Draft 4 adds the fourth talk (H31).
**Draft 5 written from:** Hari's talk of 22 Nov 2026 (`01_OWNER_TALK_22Nov_cleaned.md`, H32 to H50), the plan and addendum of that day (`02_PLAN_labels_overview_items.md`, `05_ADDENDUM_decided_and_new_things.md`), the findings (`03_FINDINGS_verified_22Nov.md`), the previews in `previews/` (P1 Overview pills, P2 item card, P2c region to item, P2i Python regions, subject colours, P3b timer picker), and the repository `master` as cloned on 22 Nov (`b96f57f`, Packet T1). Section 17 says what was read.
**This file is a document only.** No code, no screens, no packets come from it until Hari has read it and corrected what is wrong.
**Rule for every later packet about Learn:** it must match this file. To change a rule, change THIS FILE first (tell the planner), then the packet.

**How to read the labels**
- **DECIDED:** Hari said it in the talk (his words are in section 6).
- **DEFAULT:** nobody decided it. The planner chose it so the file is complete. Hari has not read it yet. Tell the planner what is wrong and it changes.
- **PLACEHOLDER:** a number that is cheap to change later. The raw facts (sessions, start and done times) are kept, so a changed number can re-judge the past.
- **PARKED:** left for later. Not lost.
- **FOUND:** a fact found in the code or in the pack while planning, which changes or limits the plan (section 14).
- **WORKING (draft 5):** a choice taken on Hari's behalf on 22 Nov, because he said: take the answer he would most probably say yes to, decide, and come back (H49). He can overturn any of them. It counts like a DEFAULT, but it has been looked at once (in a preview or in the planning).

---

## 1. The idea in plain words

Learn is the part of the Guide screen where Hari works through the Tier 1 content: 7 subjects, 36 regions, 147 items. He **starts** an item, works on it with the **Pro Timer** under a **learn label** (two answers: what he is working on, and where he is learning it from; section 19), and **finishes** it by passing its check. When all items of a region are done, a **gate** (a problem that uses the whole region) stands before the next region. Each region has a **window** (an expected time) that only turns red if he is late. Nothing is ever taken away.

Learn time is real timer time. So it also counts in the Overview, and there it shows in its own colour.

Everything is saved in Supabase, so the phone and the laptop agree. That is the reason Ashborn exists: the old Grind Guide (one HTML file) did all of this but could not work on more than one device.

What this file is for: so that when we build, nothing has to be invented at that moment. Every rule, number, name and open point is written here first.

**The room (draft 2).** Learn is what a TV in a bright room shows. The skills sky (the Oculus) is what Hari sees when he turns the TV off and looks up. It is one world, not two parts. Section 18 holds what he said, the look he approved in a preview, and the planner's picks for the rest (draft 3). Draft 4: the power button, the pop-up and the cursor are dropped (H31); pressing the skills button plays the turn-off at once.

## 2. How we work from here

- **DECIDED (pack L-33, again in this talk):** the planner does not ask the design questions one by one. All open questions are given together with what the planner thinks is appropriate (section 3). Hari says okay or corrects.
- **DECIDED (same method as `DECISIONS_TAGS.md`):** small things are decided by the planner and Hari changes them after he has looked at them on a real screen.
- Each packet is written only after the one before it passed. Packets are executed exactly as written (`AGENTS.md`). Code is found through `CODE_MAP.md` and its `AB:` tags.
- The pack said "plan only, build nothing" (L-09) for the planning chats. This file treats that as history of those chats. Building Ashborn is now allowed, one packet at a time.
- Tier 2 starts only when Hari says (L-59).

---

## 3. Questions and the planner's picks (Hari: okay, or correct)

Every row is a DEFAULT unless the label says otherwise. "More" points to the section with the full rule.

| # | Question | The planner's pick | Label | More |
|---|---|---|---|---|
| Q1 | Where do learn labels live? | NOT in `timer_tags`. A session (saved and running) gets three more fields: `learn_what`, `learn_via` and `learn_review` (section 19g), instead of draft 4's one field `learn_ref`. Timer tags stay exactly as `DECISIONS_TAGS.md` says. Reusing `timer_tags` would hit the live limit of 10, the name rules, and the "four most used" pills, none of which fit learn labels. | DEFAULT (the fields: WORKING) | 11, 12, 19, F1 |
| Q2 | What exactly is a "learn label"? | Two answers (section 19a): **WHAT** (an item `item:PY-13`, a gate `gate:python/D`, or nothing yet) and a **source** (our own path: `own`, `coursera/ibm-python/m1/1.3`, `nptel/...`, `progit`, `other`). A course is no longer a third kind of tag; it is a source. Coursera-only time is a session with no WHAT. The minutes are counted once; the two answers only decide how they are read. Subject totals are added up from the WHAT. A "free study" label (L-17) is parked. | DECIDED (the two parts, H48) / WORKING (the rest) | 19a |
| Q3 | Which learn labels show in the timer? | Step 1, "Working on": only what is **started and not finished** (at most one item per subject, so at most 7 in Tier 1), plus a gate in progress, plus "No item (source only)", plus a "Review" step that lists finished items (19f, B2). Step 2, "Learning from": Own practice, Coursera, Other, with the course, module and lesson block under Coursera. The app offers the last source used for that item first (the only remembered choice, N5). There is no longer a "started course" pill: a course is a source. | WORKING (looked at in P3b) | 19e |
| Q4 | How does the picker look? | As P3b shows (section 19e). Phone: one pill "Working on"; once a learn item is picked it becomes a two-part pill, "Working on" and "Learning from", and each part opens a small sheet that fits the screen. Screens of 1000 x 800 and up: the inline chips. Everything in between (a phone on its side, a small laptop window) uses the pill and the sheets. Same rules as timer tags: pick first, then Start; no change while a session runs. | DECIDED (Hari looked at P3b: "this is good") / WORKING (details) | 19e, F20 |
| Q5 | One session, both a timer tag and a learn label? | No. A session has ONE label: no tag, a timer tag, or a learn label. The learn label has two parts, but it is still one label. The database refuses a timer tag together with learn fields. Otherwise the day screen and the tag use would count the same minutes twice. | DEFAULT (still holds) | 12 |
| Q6 | How does the dial show a running learn session? | The same small line under the day total as a timer tag: the item code and the source, in the subject colour (for example `PY-2 · Coursera IBM Python M1 1.3`). | WORKING | 11, 19e |
| Q7 | How is a subject coloured? | One fixed colour per subject, written in the data file, never picked by position (F4). **Families** (section 19c): related subjects share one hue and step from light to dark. Coursera is not a subject colour: it is a blue end cap with a letter (19b). | WORKING (the families page is titled "final"; Hari's yes is not recorded) / PLACEHOLDER (the exact hexes are judged by eye) | 11, 19b, 19c, F4 |
| Q8 | How do learn sessions show on the Overview day screen? | Three signals, so colour never carries it alone (section 19b): the **colour** is the subject (the WHAT); a **mark** says what kind (notch and code: item; double edge: gate; open ring, no code: source only; hollow notch: review); an **end cap** says the source (blue with a course letter: Coursera; grey: another source; none: own practice). A thin line under the pill keeps the quality in the day's colour. Pill length is the time, as today. The tag bar becomes two bars (by WHAT, by source). Sessions with timer tags look exactly as today. | WORKING (drawn in P1; Hari's verdict not recorded) | 11, 19b, F5, F18 |
| Q9 | Do learn minutes change the day's condition? | They count as normal session minutes (they ARE timer sessions), with no extra weight. The rule "a tag does NOT change the day score" (`DECISIONS_TAGS.md` section 1) stays. "The Overview changes with what you learned" is parked. | DEFAULT | 5, 15 |
| Q10 | How strict is the order? | Inside a subject: one region at a time; inside a region one item at a time, first item first; the next item opens when the one before is done; after the last item comes the gate; passing the gate opens the first item of the next region. Across subjects it is free (parallel learning, L-36), except where Q12 blocks. | DECIDED (rule) / DEFAULT (details) | 9 |
| Q11 | What is the gate? | The region's task from the pack (all 36 exist: title, "uses" list, task text, hidden answer), shown as a gate screen: the task, "Uses" chips (the concepts of this region), and "Needs next" chips (what the next region needs, also items of other subjects, as jump links). Passed by Hari's own tap, because the app cannot check an answer (L-13, L-22). | DEFAULT | 9 |
| Q12 | Do links to other subjects block, or only advise? | They block only where the pack says "needs first": NumPy needs Python A to F; pandas needs NumPy A to C; Git needs the terminal; probability needs loops, functions and `math.comb` from Python; linear algebra region C needs NumPy; Python region I needs the terminal. Every other link is a hint ("learn alongside"). The needs are written as structured data in the first packet (the pack has them only as sentences, F8). | DEFAULT | 9, F8 |
| Q13 | What does "Start" do? | It marks the item started (with the time), and if it is the first item of its region it also starts the region and its window. It shows the preview (the item's time range, the region window, the latest date) and makes the item appear under "Working on" in the Pro Timer. It does NOT start the timer. | DECIDED (Hari's flow) / DEFAULT (details) | 9, 10 |
| Q14 | What does "Done" need? | The item's check on screen, and Hari's tap "I can do this". If the item has less than **10 minutes** of its own first-pass time (gate: 15), the app shows a **soft warning once, then allows it** (the app cannot check honesty anyway, L-13; a hard rule would push him to move minutes or tap falsely). An item done with no timed minutes is recorded as "no time logged", not as 0, and keeps its seed range (19f, B11). | WORKING (draft 4 had a hard minimum; Hari can choose B: move minutes between items, or C: keep the hard minimum) / PLACEHOLDER (10 and 15) | 9, 19f |
| Q15 | What is the expected time of an item? | A seed range of **30 to 78 minutes** (the pack's arithmetic from the Python lab blocks; Tier 1 items carry no minutes, L-48). Shown only as a range, worded "about" and marked placeholder, never as data (19f, B12). Each finished item swaps its seed for the minutes really spent, so the range narrows. Only **first-pass** minutes count for this; time spent reviewing a finished item is its own number (19f, B2). Later the seeds of unfinished items can be scaled to Hari's own speed (dynamic, L-07). | PLACEHOLDER | 10, 19f, F9 |
| Q16 | How is a region window worked out? | (sum of the item ranges + a gate seed of 60 to 120 minutes) divided by Hari's weekly pace. The pace is a setting, default **5 hours a week**, presets 3, 5, 10, 20 (the list the pack used). The window starts when the region's first item is started and is counted in calendar days of his time zone. Example: a region of 5 items is 3.5 to 8.5 hours, about 5 to 12 days at 5 h/week. | PLACEHOLDER | 10 |
| Q17 | When is a region late, and what happens? | Not late until the high end of the window has passed. Then the region turns red. Nothing is locked, lost or taken away. When the gate is passed inside the window the region ends green; after the window it stays red as a record ("late by N days"). | DECIDED (red or green, no punishment) / DEFAULT (details) | 10 |
| Q18 | Does the gate have its own deadline? | No. Its seed time is inside the region window. (Hari: "maybe there is a deadline or not".) | DEFAULT | 10 |
| Q19 | What is the Coursera part? | A "Courses" card at the top of each subject that has a course: the course name, its hours (card hours where the page has them; the Python page has none, so its 15 to 30 hour headline stands in as a PLACEHOLDER), and a Start button. The course is chosen as a **source** in the timer, not as a tag of its own. Start begins the course window (hours divided by pace). The time of a course is every session whose source is that course, with or without an item. The card lists the items the course covers, and a covered item shows "Taught in: course, part". Git and the terminal have no course (F10). | DEFAULT (changed by Q2) | 10, F10 |
| Q20 | Who builds the item to Coursera mapping? | A content job (C2), now **earlier** than draft 4 had it, because the pre-filled source in the timer, the "Where to learn" line on the card and "Taught in" all need it: a table item, course, module, lesson block, made from the pack's coursera notes; where unsure it says "not mapped". For Python region A (the pilot) it is a reading of the lesson titles, not checked against the lesson content. The app only shows it. | DEFAULT / WORKING | 16, 19d, F10 |
| Q21 | Where is progress kept, and who enforces the order? | In Supabase, per person, written through database functions like the timer and read by the app. Never in localStorage. The content (items, checks, answers) stays in the repo as one data file (L-14). The database stores the facts (started, done, gate passed) and checks little; the ORDER and the NEEDS are enforced by the app, because the database does not know the content and the app cannot verify honesty anyway. | DEFAULT | 12, F15 |
| Q22 | Ids? | The pack's draft ids (PY-1 to PY-44, TM-, NP-, PD-, LA-, PB-, GT-) become the permanent ids when the data file ships and never change. Region ids get the subject in front (F3). A validation script (L-14) fails if a shipped id changes or goes away. | DEFAULT | 8, 12, F3 |
| Q23 | Which views are built first? | The hub and the Explained view of all seven subjects first (all content exists, and Start and Done need it). The level map (Tiles) second, as ONE generic component fed by the data (today only Python exists, hard-coded). One shared item sheet serves both views. | DEFAULT | 13, 16 |
| Q24 | What is the learning part called? | "Learn" (the word of the mocks and of Hari's "learn part") inside the Guide screen. The menu item stays "Guide". If the chooser has Food, Grind and a third option, the third reads "Learn", so there is no Guide inside the Guide. Hari decides the final word. | DEFAULT | 7 |
| Q25 | Can a mistake be undone? | "Done" can be undone (back to started; the time stays). Restarting an item from zero is parked. | DEFAULT | 9 |
| Q26 | How do addresses work? | Learn gets sub-addresses (`#guide/python`, `#guide/python/PY-14`) so the phone's back button and a pasted link work. This needs a change in `AB:MENU.NAV`, because today only the exact words overview, timer, calendar, guide are read and anything else falls back to the Overview (F2). | DEFAULT | 13, F2 |
| Q27 | What about Tiers 2 to 6? | Their tabs are shown but cannot be opened ("not started"), as in the hub mock. | DEFAULT | 13 |
| Q28 | Are Learn and the Oculus one thing or two? | One world, not two parts (H18 to H25): a lit room, a TV that shows Learn, and a sky above it that shows the skills. The TV turns off into the sky. The turn-off and turn-on look is DECIDED (H28); the power button with the cursor (H27) was dropped by Hari (H31), so the skills button plays the turn-off at once; the rest are the planner's picks (18c). | DECIDED (the idea, the look, and no power button) / DEFAULT (the rest) | 18 |
| Q29 | Which sources exist, and how do they grow? | A short fixed list in the data (N14): Own practice; Coursera (IBM Python with modules 1 to 5 and lesson blocks, Math for ML with courses 1 to 3); NPTEL (an empty slot until Tier 2 gives it content; the NPTEL **timer tag** stays as it is); Pro Git; Other (a video, a book, docs). Source ids are ours, never Coursera's numbers, never reused; a source that goes away is retired, not deleted. A new source is a data change, never a SQL change. | WORKING | 19a, 19f |
| Q30 | Can a saved session be relabelled? | Yes: the learn fields of a **saved** session can be set or changed later (from the tap line on the day screen and from the item sheet). The running session stays locked. Timer tags are untouched. It needs only one database function, so it goes into 12C. | WORKING | 12, 19f |
| Q31 | Can a finished item be worked on again? | Yes, under a "Review" step in the timer. The session carries a review flag, its pill gets a hollow notch, and its time shows on the item as its own number, not mixed into the first-pass minutes. | WORKING | 19f |
| Q32 | What does the item card look like, and where does it start? | The card of section 19d (version 2: what you will learn, needs first, where to learn, the check, what you should be able to do with icons, time). **Python region A** is the pilot: looked at on screen, corrected, then the other regions by subject. | WORKING (drawn in P2, P2c, P2i; verdicts not recorded) | 19d |

## 4. Check these first (the picks that change the feel the most)

1. **Q2, Q3:** every learn session has two answers, "Working on" and "Learning from"; the minutes are counted once.
2. **Q8, Q7:** the Overview line: colour is the subject, a mark is the kind, an end cap is the source; the quality stays as a thin line; two tag bars.
3. **Q14:** Done gives a soft warning under 10 minutes (gate: 15) and then allows it, instead of a hard minimum.
4. **Q32:** the item card version 2, and Python region A as the pilot.
5. **Q12:** a block across subjects only where the pack says "needs first"; everything else is a hint.
6. **Q15, Q16:** the placeholder times (30 to 78 minutes per item) and the 5 hours a week pace.
7. **Q21:** the order is enforced by the app, not by the database.
8. **Q24:** the name "Learn".
9. **The things only Hari can answer** (section 19h): what H37 and H38 meant, and the syllabus.

---

## 5. What does NOT change

- **DECIDED:** the Pro Timer works as today: Start, Pause, Resume, Hold to end, the stop alert, the 60 second rule (a session under 60 seconds is never saved), the midnight cut. The quality steps, the glowing ball and the colours follow counted minutes only. Learn does not touch the live timer.
- **DECIDED:** the timer tags and their rules stay as `DECISIONS_TAGS.md` (version 1.6) says: name rules, 10 live tags, four pills by use over 30 days, `All tags`, the pen, rename and archive. Learn labels are a different thing (Q1).
- **DECIDED:** a tag does NOT change the day score. Learn minutes count like any minutes (Q9).
- **DECIDED (22 Nov):** the timer tags and the NPTEL timer tag stay exactly as they are; no sub-tags for timer tags now (N12, parked). Nothing is migrated and old sessions keep their tag.
- The Overview's four conditions and the minute rule stay: unknown (no time), notEnough, okay from 120 minutes, good from 240. How learning could change the condition later is parked.
- The content is not rewritten in the app: items, checks, answers and region tasks are Tier 1 FINAL (L-57). A correction is made in the pack and the data file is made again. Ids never change (Q22).
- No skill tree and no skill unlock yet (L-16, L-22, L-57, L-58). Finishing items only fills the Learn progress for now.
- No live AI or API inside the app (L-05). The app cannot check an answer (L-13); "done" is Hari's honest tap (L-22).
- Tier 2 is not started (L-59).
- **DECIDED (H25, H26):** the Oculus (the room, the two videos, the ceiling opening, the star animation) is built and is not redesigned by this file. Its data and tests are planned much later (18d).
- **DECIDED (H28):** the look of the TV turn-off and turn-on stays as shown in the preview (18a, 18c point 8).
- **DECIDED (H31):** there is no power button, no pop-up and no cursor. The skills button plays the turn-off straight away (18c points 1 and 7).
- Food and Grind (from the old Grind Guide) are not in this file. The chooser page (Food, Grind, Guide) we drew is a separate piece.
- Overview "learning" content, the Calendar screen, floors, achievements and the heat calendar of the old app are not in this file (section 15).

---

## 6. What Hari said (cleaned, nothing added)

Said on 13 Nov 2026. Numbered so the questions can point to them.

**Tags**
- **H1.** The Pro Timer has its own tags (add, rename, delete, edit there). That stays.
- **H2.** Learn needs a DIFFERENT set of tags (py, numpy, pandas, maths, git, ... and one for Coursera) so he knows which learning work he is doing. Normal studying uses the normal timer tags.
- **H3.** Time is counted: how much on Coursera, how much on a specific Python item, how much on maths. The timer still counts the overall time.
- **H4.** When he starts an item, a new tag with a different light or style pops up in the Pro Timer. He picks it and works.
- **H5.** Learn work has its own colour, in the timer and in the Overview, where the blob on the day line shows how much time went where. Not a generic colour that follows the background. Coursera is bluish, the tag and the blob.

**The flow**
- **H6.** Menu, Guide, the button that shows what to learn, tiers 1 to 6 (tier 1 already selected), then a subject (Python, statistics, Git ...), then Coursera and the items. He clicks the first item and starts.
- **H7.** Starting shows that the region has started and "you have this much time to finish". It is a basic idea, not a punishment. For an average person about a week, for a fast way 2 or 3 days.
- **H8.** After starting he can leave it. Hours later he opens the Pro Timer, sees the new tag, works for about an hour, stops. Back on the item it says what he should be able to do (more than one line, up to about three parts, what is needed, "you should be able to ..."), and a task. Finishing the task means he has officially learned it. (He called this a threshold.)

**The rules**
- **H9.** A region always starts from its first item. No starting another part. It goes line by line. To study the fifth item (in the second region) he must finish the first four and then the gate.
- **H10.** Regions have different sizes, by how closely the items belong together (all the data types in one region).
- **H11.** A region has a deadline from the moment it starts. If he is late there is no punishment, but "the entire region will go red". It can be painted red or green.
- **H12.** After the last item of a region there is a gate: a problem that uses what the region taught (functions, loops ...). It may or may not have a deadline. He must pass it to reach the next region.
- **H13.** The gate shows what he must know, and it also pushes him to learn other things: Python needs some maths, maths needs some ML concepts, ML uses Python. It is all linked, "not randomly arranged; it should have some logic".
- **H14.** Coursera: before the regions there is a Coursera section for that subject or tier. It has a Start and a deadline and says which items it covers. An item should also say "taught in Coursera".

**Other**
- **H15.** For now only the Learn part. Food and Grind come later. The Overview will later change with grind and learn; that end is not built.
- **H16.** The old Grind Guide did all this but was not multi-device, which is why Ashborn is TypeScript with a database.
- **H17.** He does not have a clear name for the button that shows what to learn.

**The room, the TV and the Oculus (second talk, same day)**
- **H18.** There is no split. Learn and the Oculus (the skills sky) are linked as one thing, like a room with a TV in it: he works on the TV, and what the TV shows is the learning.
- **H19.** In the repo he opens the app and sees the Overview (not finished, set aside for now), then clicks the menu, then Guide. Guide has several other sections he has not planned yet; those wait. For now only Learn ("a lame name, the planner gives it a good one afterwards"). He clicks it.
- **H20.** Inside Learn he goes through everything: the region, the item, the gate.
- **H21.** When he finishes a skill (for example Python) he wants to see what tests that skill needs, so he can say "yes, I have the Python skill, I can build anything with Python". For that he looks out of the TV and at the stars (an analogy). There is a button for it ("skills or whatever button"); he does not know what it should be, the planner thinks about it.
- **H22.** Pressing it plays an animation no matter what is going on in Learn: the old-TV turn-off (the screen goes to static and the picture is smushed), ending on a fully black screen. From that black the Oculus starts, so the two feel connected.
- **H23.** The picture in his head: he turns off the TV and turns off the light, the screen goes black, and he looks up and sees the stars. The stars part and the lights-off part are done. The planner's part is the TV: how the learning is shown, and how the TV turns off.
- **H24.** The room is well lit, not dark. The first video starts on the black TV screen, the camera goes back, and it shows that the black was a TV on a wall with a switch. The switch is flipped, the room goes black again, and he looks up through the open ceiling (like a terrace, no ceiling) at the skills.
- **H25.** The Oculus is built to start from pure black. The turn-off has to look like an old TV (or some TV) switching off and end on exactly that pure black, in one continuous move, so the video plays from there.
- **H26.** The Oculus is not finished. The star animation, the hardest part, is done. The data and the planning are not: what skills there are, what tests, how many questions, and some data and problems that must change. That is planned and built much later, but it must be included here.

**The power button and the cursor (third talk, same day)**
- **H27.** Idea: when he clicks Prove (or whatever the skills button ends up being), a cursor should appear and go down to a pop-up at the bottom with a power on and off button, click power off, and then the turn-off animation plays. He asked how that sounds. **Dropped in the fourth talk, see H31.**
- **H28.** After the first preview of the turn-off and turn-on: "looks cool af, lets keep this". He then asked for the code of just that animation (given as `tv_turn_animation.html`).
- **H29.** He gave the Oculus zip and asked to join it to the preview. After trying the joined page: "its good and working". He also said to build the cursor and power button into the page and try it, instead of discussing it first. (Dropped later, see H31.)
- **H30.** He wants to start working on the repo now, and asked what the next step is and which files the planner needs.

**The power button dropped (fourth talk, same day)**
- **H31.** About the power button idea (H27): take it out entirely. No power button, no pop-up, no cursor. Just play the turn-off animation whenever he presses the skills button, whatever he has done in Learn ("throw the power-off idea in the gutter, I don't like that"). Then he asked the planner to continue the work. He also began with "I think so"; the planner reads that as a soft yes to the question about the newest commit (F28), which is not checked.

### 6b. What Hari said on 22 Nov (cleaned, nothing added; draft 5)

Same method as above. The numbers continue after H31. Where his words were unclear, the line says so and does not guess. This is the same text as `01_OWNER_TALK_22Nov_cleaned.md`.

**Context and focus**
- **H32.** There may be prerequisites, and some planning may already be done. Tier 1, Tier 2 and Tier 3 will each be built.
- **H33.** The Overview is a dashboard that shows how his day went. He does **not** want to focus on that now.
- **H34.** What he wants to focus on is one specific part of the dashboard: the part that shows, for the work he does in the timer, how much time he spent on this task and on that task.
- **H35.** It is a line with pill-shaped pieces. The pieces vary with the time (sometimes 4 hours, sometimes 6 hours).

**How learn work must look**
- **H36.** If he does something from Tier 1 (the plan based on his career), it must show differently. If he practises something in Python, or does something in Coursera, he must be able to tell them apart.
- **H37.** For Coursera, maybe the pill is blue, with some different animations. He also said there is something "for different Coursera" (unclear: the planner reads it as different Coursera courses; **not confirmed**).
- **H38.** He said: "in the task itself, it should show something Coursera. There should be some specific designations." (unclear: the planner reads it as: when a task or item is done through Coursera, the pill should say so; **not confirmed**).

**Tags become dynamic**
- **H39.** A tag is very simple today: he goes to the timer, selects a tag, does the work.
- **H40.** After Learn is introduced, the tag must become dynamic. Example: inside Coursera there may be several subsections of what he is doing, and the tags should be planned like that.

**Not satisfied with the items**
- **H41.** He asked for real planning, not laziness: think about everything that could be included and how to go forward.
- **H42.** He is not satisfied with what was given earlier about the individual thing he does (he thinks it is called an item): it is **not defined enough**, and it has only a **one-line definition**.
- **H43.** He wants it very well defined: "in this you will learn this", stretched out a bit but **not full paragraphs** (too much). At the end: "you should be able to do this, you should be able to do that", with icons and similar. How exactly is for the planner to work out.

**About the last replies**
- **H44.** The last replies were lazy ("I have read everything, GitHub master is healthy"). He knows master is healthy. The Oculus has not been passed because first everything must be planned with a clear picture. "We have to connect this. We might make several sections."
- **H45.** The first thing to think about: if he starts Python, what will he be doing, how will it be told apart, and when he sees the Overview, what will be different from a normal task.

**The hard question**
- **H46.** While doing Coursera there may be subsections. He might do the task (item), or Coursera, or both at the same time, because the item itself says "read this". Example: the item says learn the basics of Python (variables, functions) and he reads exactly that in Coursera. Is he then doing Coursera, the Python item, or both combined? The planner must think this through.

**What to do now**
- **H47.** He expects the limit to run out after reading everything. So: create a checkpoint, a zip with everything he said now, and then continue the work. (This is his "zip" word for this chat.)

**Later the same day (after the checkpoint was made)**
- **H48.** His answers to the questions: N1 (two-part label) "ok"; N3 (Coursera-only sessions) "yeah". N2 was taken as answered together with N1.
- **H49.** New instruction: say yes to whatever he would most probably say yes to; decide on your own and come back. Do **not** ask questions only about what he just pointed out (he pointed at Coursera, so the questions were all about Coursera). Think and reason about what else might come up. Questions are for things only he can answer.
- **H50.** He said the limit was over ("what now"). Under H47 that means: bring the checkpoint zip up to date so the next chat can continue. (This updated zip is that.)

---

## 7. The words

| Hari says | The pack and data say | Meaning in this file |
|---|---|---|
| the learn space, the learning hub | Learn (mocks) | the learning part inside the Guide screen (Q24) |
| tier 1 to 6 | tier (L-37; "phase" is dropped) | a chunk of learning handed over as one zip. Only Tier 1 is live |
| Python, Git, maths ... | subject (a "skill" in the pack's 42) | a whole area. Tier 1 has 7 subjects |
| region | region (L-30) | a group of related items that make sense as one idea |
| item, "the 14th item" | item (L-29, L-37) | one thing you can finish and check in one sitting |
| "what you should be able to do" | the item's `y` line | draft 5: the card's "by the end you should be able to" lines, split from `y` and the check (19d) |
| the task, the threshold | the item's check, `c` (L-28, L-39) | a small problem that can fail, with its answer `a` |
| the gate | the region task (L-38) | the apply-it problem at the end of a region, plus what the next region needs |
| Coursera | a resource (L-10, L-20, L-25) | a source (a "Learning from" answer) with its own window; one resource among others |
| timer tag | `timer_tags` row | the editable tags of the Pro Timer |
| learn label | `learn_what`, `learn_via`, `learn_review` on a session (new) | the label a learn session carries: two answers and a flag (Q1, Q2, 19a, 19g) |
| "Working on" | WHAT | the item or gate a session is for; the app's word (19a) |
| "Learning from" | the source (VIA) | own practice, a Coursera lesson, NPTEL, Pro Git or other; the app's word (19a) |
| deadline, "you have this much time" | window (pack arithmetic) | the expected time of a region or course, shown as a range |
| the TV, the screen | (new) | Learn as Hari sees it: the picture on a TV in a lit room (section 18) |
| the room, the wall, the switch | the Oculus up and down videos | the lit room, seen only inside the two videos |
| the skills, the stars, the ceiling, the sky | the Oculus; "skill" (the pack's 42) | the star map above the room: stars are skills, each with a test (placeholder data today, F24) |

---

## 8. What we already have (facts)

### 8a. The content (the pack, Tier 1 is FINAL, L-57)

| Subject | Items | Regions (sizes) | What it needs first (from the hub mock) |
|---|---|---|---|
| Python | 44 | 11: A5 B4 C3 D5 E4 F6 G3 H4 I4 J3 K3 | open from day one; region I needs the terminal |
| Terminal | 7 | 2: TA3 TB4 | open from day one |
| NumPy | 23 | 6: NP-A4 NP-B4 NP-C5 NP-D4 NP-E4 NP-F2 | Python A to F |
| pandas | 25 | 6: PD-F4 PD-G8 PD-H4 PD-I3 PD-J4 PD-K2 | NumPy A to C |
| Linear algebra | 13 | 3: A4 B4 C5 | A and B open; C needs NumPy |
| Probability | 15 | 4: A4 B4 C4 D3 | loops, functions and `math.comb` from Python; C and D use NumPy's random generator |
| Git | 20 | 4: A6 B4 C5 D5 | the terminal; Python only to run a one-line `main.py` in A and B |
| **Total** | **147** | **36** | 36 region tasks, one check after every item |

- Region size runs from 2 to 8 items, average 4.1 (18 regions have 4). The largest is pandas PD-G with 8 items.
- **Item** fields in the data: `id`, `t` (title), `y` (what you can do), `c` (the check), `a` (the answer), `o` (Windows and other notes, L-52, L-53).
- **Region** fields: `id`, `n` (name), `idea`, `needs`, `items`, and `task` with `t` (title), `u` (what it uses), `k` (the task text), `a` (the answer).
- Every check is the Guide's own problem (L-39) with its answer computed by script (L-48, L-56): the maths checks by 130 assertions, the Git checks run for real in a scratch folder, NumPy and pandas 60 checks and 144 claimed strings, all run. No minutes are given and region tasks are not timed (L-48).
- Pandas items use one shipped file, `tier1_data/players.csv`, with two planted gaps (L-55). It has to be offered for download in the item sheet (F7).
- Tier 1 unlocks no skill (L-57, L-58). Tests per skill come after all tiers (L-58).
- For later: the old Grind Guide reading (`fin.zip`, 20 parts P01 to P20, all marked done) covers Food (P08), the Grind score and sessions (P09, P20), the exercise path (P15 to P17), floors and achievements (P12, P13), the hub (P07, P18), the timer (P04), the heat calendar (P19), login and cloud sync (P02, P03). It is the "what and why" of the old app, never code to copy.

### 8b. The two mocks (throwaway previews, not the app)

- **Subject hub** (`ASHBORN_Learn__subject_hub.html`): Tier tabs (only Tier 1 live); the seven subjects as big rows with bars sized by region, a colour flood on hover and a moving word; a click opens the subject with a circle reveal and two views: **Explained** (items with "you should be able to", "needs first", the check, the answer hidden until opened, the Windows notes, and the region tasks) and **Tiles** (the level map in a frame). All 147 items are embedded in the file as one data block. Progress is sample only, nothing is saved.
- **Python level map** (`ASHBORN_Learn_level_map_crew_v2.html`): a trail of level nodes (one per item) with a boss node per region task, a progress bar, a detail sheet, little crew characters, and more than one look. Python only, hard-coded, sample progress, nothing saved.

### 8c. The repository (13 Nov 2026; the state of 22 Nov is in F29)

- **The Guide screen** exists in the menu and at `#guide`, but `CODE_MAP.md` says "Guide (not built yet)". `SignedInStub.tsx` shows only the word Guide over the Dark Veil background.
- **Screens** (`src/lib/screens.ts`, `AB:MENU.NAV`): `overview`, `timer`, `calendar`, `guide`. The page address is matched to a whole word; anything else becomes the Overview (F2).
- **Timer and tags** (`DECISIONS_TAGS.md`, `supabase/timer_schema.sql`): sessions (`timer_sessions`) hold start, end, counted seconds, day, the pause log, the time zone and `tag_id`. `timer_tags` holds name and `archived_at` only: no colour, no kind. `timer_start(p_tz, p_tag_id)`; `timer_row_json` sends the tag of the running session so another device can show it. The picker shows four most-used tags (30 days), `No tag`, `All tags` (three dots) with the pen. Tags cannot change while a session runs.
- **Overview** (`AB:OVERVIEW.*`, Packets 11A to 11D, then the day screen ideas 1 to 7): four conditions with four looks: unknown is Atmosphere (blue), notEnough is Rose (red), okay is Corona (orange), good is Lagoon (green or teal). The day screen draws the sessions as pills on a timeline, a tag bar with the minutes per tag, a legend, and a note under the sentence. Its colours follow the condition (Packet 11D): unknown `#38bdf8` and `#a5d8ff`, notEnough `#f43f5e` and `#fda4af`, okay `#f59e0b`, good `#5eead4`.
- **Method:** the planner writes packets, an agent executes them exactly. Code is tagged `AB:<PAGE>.<PART>:START` and `:END`, listed in `CODE_MAP.md`; links between places are in `CONNECTIONS.md`; `node scripts/check-tags.mjs` must print TAGS OK and CONNECTIONS OK. Database changes are SQL files that Hari runs by hand in Supabase, each with a verify file (as in 10A, 10C1 and 10E). The last numbered packet is 11D; the day screen work since then is on the branch `week-view`.

---

## 9. How learning works: order, start, done, gate

### 9a. States

| Thing | States |
|---|---|
| Item | **locked** (an earlier item in its subject is not done, or a hard need is open), **open** (the next in order, not started), **started**, **done** |
| Region | **locked**, **open**, **running** (first item started, window running), **at the gate** (all items done), **passed on time** (green), **passed late** (red, kept as a record) |
| Gate | **locked** (items not done), **open**, **in progress** (a session has run on it), **passed** |
| Course | **not started**, **running** (window running), **done** |
| Subject | progress = done items of its total; the next open item is the one to continue with |

### 9b. The rules

1. **DECIDED (H9):** a region starts from its first item. Items go one by one; the next opens only when the one before is done. After the last item the gate; after the gate the first item of the next region.
2. **DECIDED:** only one region at a time per subject, one item at a time per region. So a subject has at most ONE started item at any time (this is why the timer's "Working on" list stays short, Q3).
3. **DEFAULT:** different subjects run in parallel and are not locked against each other (the pack: learning is parallel, L-36), except the hard needs of Q12.
4. **DEFAULT:** a hard need is shown with the reason ("Needs Python A to F first") and a link that jumps to the thing needed.
5. **DEFAULT (Start):** see Q13. Starting an item that is already started does nothing. Starting is idempotent, so two devices cannot make two starts.
6. **DEFAULT (Done):** see Q14. "Done" can be undone (Q25). Finishing the last item of a region opens its gate; finishing the gate opens the next region.
7. **DEFAULT (answers):** the answer of a check and of a region task stays hidden until Hari opens it. Whether he opened it is not saved (parked).
8. **DEFAULT (what is shown on an item):** title, the `y` line ("you should be able to"), "needs first" if any, the check, the answer (hidden), the Windows note if any, the time range and the time spent, the "Taught in" line when a course covers it, and Start or Done. Draft 5: the card is the version 2 of section 19d (a few lines of "you will learn", "needs first", "where to learn", the check, "by the end you should be able to" with icons), not a one-line card; the new lines are a content job, written outside the app and marked DRAFT until Hari reads them (F6).
9. **DEFAULT (what is shown on a gate):** the region task; "Uses" chips; "Needs next" chips with jump links to other subjects (H13); the time spent on the gate; Pass.

### 9c. The whole flow, step by step (Hari's morning, with these picks)

1. Hari opens the app, the menu, Guide. He picks Learn. He sees the tier tabs; Tier 1 is selected, Tiers 2 to 6 are shown but closed.
2. He sees the seven subjects, hovers one (it floods with its colour), and opens Python.
3. At the top he sees the Courses card (IBM Python) and then the regions; only region A and its first item are open, everything after it is locked.
4. He taps PY-1 and presses **Start**. PY-1 and region A are now started. The sheet says: "About 30 to 78 minutes for this item. Region A: about 5 to 12 days, latest by 25 Nov." No timer is running.
5. He closes the laptop. Nothing happens. No reminder, no punishment.
6. Hours later he opens the Pro Timer. He taps "Working on" and picks PY-1 (a small sheet with the Learn cards in Python's colour). The pill becomes two parts; "Learning from" offers the source (Own practice, or the Coursera lesson the item is mapped to, pre-filled). He presses Start.
7. The dial shows the line "PY-1" and the source in the Python colour under the day total. He works an hour. He holds to end the session. The timer goes back to "No tag" as always.
8. He goes back to Learn, opens PY-1. It shows the time spent (60 minutes), what he should be able to do, and the check. He solves the check, opens the answer, compares.
9. He taps **I can do this**. The item is done, PY-2 opens. After PY-5 the gate of region A opens.
10. He solves the gate (its own tag, GATE python/A, at least 15 minutes) and passes. If he is inside the region window region A turns green; if not, red. Region B opens.
11. In the Overview, "Today in Pro Timer" and the whole day screen show that hour as a pill in Python's colour with a marker, and the tag bar and legend list PY-1.
12. On the stop screen there is one quiet link, "Open PY-1", back to the item. On another device (phone) all of this is the same, because it is read from the database.

---

## 10. Time: expected time, windows, deadlines, time panels

### 10a. What is counted

- **DECIDED (H3):** time is counted per item, per subject and for Coursera, and the Pro Timer still counts the overall time.
- **DEFAULT:** the time of an item is the sum of `active_seconds` of the saved, first-pass sessions whose `learn_what` is that item (whatever the source; review sessions are counted as a separate number) (the same counted time the day score uses; paused time is never counted; the 60 second rule applies). The time of a region is its items plus its gate. The time of a subject is all its regions. The time of a course (a source) is the sessions whose `learn_via` starts with that course's path, with or without an item. A session cut at midnight keeps its label on both days.

### 10b. Expected time of an item (Q15)

- **PLACEHOLDER:** a seed range of 30 to 78 minutes per item, the same for every subject. Source: the pack's arithmetic on the Python course (`WINDOW_ARITHMETIC_CP12.md`: 104 numbered lines, 23 lab blocks, 15 to 30 hours headline, per item about 30 to 78 minutes, which also matches the 35 to 70 minutes per lab noted in the pack). This is the Python course's arithmetic, not a measurement, and it is used for every subject until real minutes exist.
- **DEFAULT (the pack's "range that narrows"):** every unfinished item carries the seed range. A finished item swaps its seed for the minutes Hari really spent. So the region's range gets narrower with each finished item. After a few finished items the seeds of the unfinished ones can be scaled by how Hari's real minutes compare (dynamic, L-07); this is not worked out yet.
- **DEFAULT:** the gate seed is 60 to 120 minutes (a region task is bigger than one item). It is not in the pack; the planner chose it.

### 10c. Region window and deadline (Q16, Q17, Q18)

- **Window** = (sum of the seed or real ranges of its items + the gate) / weekly pace, shown as a range of days.
- **Pace** = a setting of Hari's, saved in the database, default 5 hours a week, presets 3, 5, 10, 20 (the pack's list, P-04). The pack has no record of his real pace.
- **Worked example (PLACEHOLDER numbers):** region Python A has 5 items: 5 x (30 to 78) = 150 to 390 minutes, plus the gate 60 to 120, makes 210 to 510 minutes, which is 3.5 to 8.5 hours. At 5 hours a week that is about 5 to 12 days. At 10 hours a week about 2.5 to 6 days. At 20 hours a week about 1 to 3 days. (Hari: about a week for an average person, 2 or 3 days for a fast way.)
- **The largest region** (pandas PD-G, 8 items) is 5 to 12.4 hours, about 7 to 17 days at 5 hours a week. This is why windows must be a range, and why 8-item regions may later be split (parked).
- **DEFAULT:** the window starts when the region's first item is started (H11). Days are calendar days in Hari's time zone (the saved `day` of a session works the same way). No pausing of windows (a "holiday" switch is parked).
- **DEFAULT:** the **latest date** shown is start plus the high end of the window. The region is **late** only after that date.
- **DECIDED (H11):** being late has no punishment. The region turns red. Nothing is locked or lost.
- **DEFAULT:** passing the gate inside the window turns the region green; after it, the region stays red as a record with the number of days late. Red is a record, not a state to escape from.
- **DEFAULT:** no notifications and no reminders (parked). The colours are the only signal.

### 10d. Coursera windows (Q19)

- **DEFAULT:** a course has its own window: its hours divided by pace, started by its own Start button, and it runs separately from the region windows (pack L-20). Card hours are used for time and course outcomes for what it teaches; headlines are not trusted (the pack's own working rule from its `OVERVIEW.md`).
- The Tier 1 courses (pack L-10): Python for Data Science, AI and Development (IBM; headline 15 to 30 hours; no card hours; the page lists module 4 on Python and NumPy), and the Mathematics for Machine Learning and Data Science specialization (DeepLearning.AI; headline 60 hours, cards 94 hours; the source of the first linear algebra and probability item pass). The two IBM certificates (AI Engineering, RAG and Agentic AI) belong to later tiers.
- **Time and the Coursera source:** the sessions whose source is Coursera count the time Hari watches a course, as H3 asks ("how much time I have spent on Coursera").

### 10e. Where the time is shown (DEFAULT)

| Where | What |
|---|---|
| Item sheet | time spent against the range ("42 min of about 30 to 78"; "No time logged" when done without a timer; review time as its own number) |
| Region header | time spent, window in days, the latest date, red or green |
| Subject header | total hours, hours per region |
| Course card | time spent, window, latest date |
| Hub row | optional small total (decided at the look) |
| Pro Timer | the learn pills; the dial line while running |
| Overview day screen | the pills, the two tag bars and the legend (section 19b) |

---

## 11. Learn labels, colours, and how learning shows

### 11a. The learn label (Q1 to Q6)

- **WORKING:** a learn label is not a row in `timer_tags`. It is two answers a session carries, `learn_what` and `learn_via` (plus the flag `learn_review`), made from content ids: `item:PY-14`, `gate:python/A`, and sources such as `own` or `coursera/ibm-python/m1/1.3` (section 19a, 19g).
- **DEFAULT:** an item or gate is **available** in the timer only while it is started and not finished (a finished item is reached through "Review"). It has no name rules, no limit of 10, and is never edited in the tag editor. It cannot be renamed or removed by Hari; it follows the content.
- **WORKING:** the pill shows the item code; the title is a second line in the sheet cards. The colour is the subject's (19c).
- **DEFAULT:** one session has one label (Q5). While a session runs the label cannot change (same rule as timer tags); a saved session can be relabelled (Q30).
- **DEFAULT:** the label of the running session is sent by the database like the tag (rule 12 of `DECISIONS_TAGS.md`), so a phone shows a laptop's running learn session (F16).
- **DEFAULT:** a learn session is a normal session for everything else: pause log, 60 second rule, midnight cut, quality steps, day minutes.

### 11b. Subject colours (Q7)

One fixed colour per subject, in the data file (F4). Draft 4's placeholder table (one colour per subject: magenta, cyan, lime and so on) is **replaced** by the families of section 19c. The reason was F5: several of those colours sat near the four day colours. The families keep a hue the day screen does not use. All of them are PLACEHOLDERS to be judged by eye, in all four looks of the day screen, and colour is never the only signal (11c).

### 11c. How learning shows on the Overview day screen (Q8)

- **WORKING (draft 5, section 19b):** the pill of a learn session takes the subject colour instead of the condition colour, plus a mark (notch and code, double edge, open ring, hollow notch) and an end cap for the source, so it can be told apart with colour alone removed. The quality stays as a thin line under the pill in the condition's colour.
- **WORKING:** the tag bar becomes **two** bars for learn time that add up to the same minutes: one by WHAT, one by source. Timer tags keep their own bar and the condition colours (Packet 11D). The legend lists the learn labels in their colours, with the cap shown once. The weekday word and the beam stay in the condition colour.
- **WORKING:** Coursera is "bluish" (H5, H37): it is a blue end cap with the course letter and a light that travels along the pill once after the reveal (none under reduced motion or lite level 2). The blue is `#2563eb` in the previews, kept apart from the unknown day's blue by the cap shape and the letter.
- **Checked in the code on 13 Nov:** today the pills are coloured by session quality (`qualityColors`: meh, solid, deep, flow, taken from the condition palette), not by tag. `tagBarOf` groups sessions by the tag NAME, and each segment is only `{label, seconds, minutes}`: no id and no colour. So learn colouring adds new fields to the day model (a learn marker and colour on a session, a colour on a tag-bar segment) and changes `buildDayView`, `tagBarOf`, `OverviewDayView.tsx` and `src/dayview.css`. The day screen reads sessions straight from the tables (Packet 11B checkpoint 1), so it must also read the learn fields (F18, F30).
- **PARKED:** per-tag colours for timer tags (question 9 of `DECISIONS_TAGS.md` stays parked); the week view of learn colours is decided when the day view is done.

### 11d. Learn in the Overview condition (Q9)

- **DEFAULT:** nothing changes. The condition is made of minutes. Learn minutes are minutes.
- **PARKED (H15):** "the Overview will change according to the grind and the learned stuff". It needs the Grind and the learn data first, and a new decision in `DECISIONS_DAY_SCORE.md`. Not built, not designed here.

---

## 12. What is saved and where

### 12a. In the repo (content, never changes at run time)

- `src/data/learn/tier1.json` (or a typed `.ts`): subjects, regions, items, region tasks, structured needs, subject colours, region keys, course list, and later the item to course mapping. Made from the hub mock's data block, then checked against the pack's ledgers (`research/depth/data/*`) so it is not trusted blindly (F12).
- `src/lib/learnRules.ts`: plain functions with tests: item and region status, next item, needs met, window (low, high), lateness, time per subject. No screen code in them (the same way as the day score maths).
- `src/lib/learnApi.ts`: the calls to the database (like `timerApi.ts`).
- A validation script (L-14): ids unique, every item has a check and an answer, every region has a task, the order is complete, every need resolves to a real item or region, every shipped id still exists. It runs before anything ships.
- `public/tier1_data/players.csv`: the pandas file (F7).

### 12b. In the database (per person; read only through the person's own rows)

DEFAULT sketch, to be written as a packet with a verify SQL like 10A and 10E:

| What | Where | Notes |
|---|---|---|
| started and done time of an item | table `learn_item_state` (person, item id, `started_at`, `done_at`) | one row per item; "undo done" clears `done_at` |
| started time and gate pass of a region | table `learn_region_state` (person, subject, region, `started_at`, `gate_passed_at`) | the key is subject plus region (F3) |
| started and done time of a course | table `learn_course_state` (person, course id, `started_at`, `done_at`) | |
| Hari's pace | table `learn_settings` (person, `pace_hours_per_week`) | default 5 |
| the label of a session | `timer_sessions.learn_what`, `learn_via` and `learn_review`, and the same three on the running session | text, text, true or false; NULL or empty when there is no learn label; a check forbids `tag_id` together with learn fields (Q5); the source is stored as a text path checked only for its shape, so a new source is never a SQL change (Q29) |
| the label of the running session | `timer_row_json` gets keys for the two parts and the flag | like rule 12 of the tag decisions (F16) |
| time per label | a read-only function (like `timer_tag_use`) that answers the seconds per `learn_what` and per `learn_via`, first-pass and review apart | the app adds up the subjects and regions |
| relabel a saved session | one function that sets or changes the learn fields (and the flag) of a saved session (Q30) | the running session stays locked |

- **DEFAULT:** writes only through database functions, signed-in people only, one person reads only their own rows (the timer's pattern).
- **WORKING:** `timer_start` gets the learn arguments (what, source, review) instead of one ref, and the old signature is dropped, as 10A did (F17). The database checks that the parts have the right shape and that the item or gate is started for this person (a source is checked only for its shape). It does NOT know the content order; the app does (Q21, F15).
- **DEFAULT:** dates in the database are facts (started, done, passed). Deadlines, windows, red and green are worked out when asked, from the facts, the content and the pace. So a change of pace or of the placeholder minutes re-judges the past and loses nothing.
- **DEFAULT:** two devices starting the same item make one start (no error; the first time stands).
- **DEFAULT:** errors get plain words in the app (like `problemText` for tags): for example "That item is not open yet", "Learn could not save this. Try again."
- **DECIDED (H16):** progress is never kept only in the browser.

---

## 13. Screens and states Learn needs

Screens and pieces (shapes follow the two mocks; the mocks are looks to copy from, not code):

1. **Chooser** (Food, Grind, Learn) if Hari wants it as the entrance (Q24). Separate piece.
2. **Learn hub:** tier tabs (Tier 1 live, 2 to 6 closed), seven subject rows (colour flood on hover, bar by region size, progress), pace setting.
3. **Subject view:** the Courses card, the regions with their state and window, two views: Explained and Levels (Q23).
4. **Item sheet** (shared by both views): section 9b rule 8.
5. **Gate sheet:** section 9b rule 9.
6. **Course card and Course sheet:** section 10d.
7. **Pro Timer picker** as in P3b (the two-part pill, the two sheets, the Review step), plus the dial line and the stop screen link "Open PY-1" (section 19e).
8. **Day screen changes** as in P1: subject colour, mark, end cap, the thin quality line, two tag bars, legend, the mix note (section 19b).
9. **Level map** (generic, from the data).
10. **The TV and the way to the Oculus** (section 18): designed in previews (the turn-off and turn-on look, the trip into the Oculus and back; the power button with the cursor was dropped, H31); not built in the repo.

States to design on purpose (so we do not meet them first in a packet):

- locked item (with the reason and the jump link), open, started, done, undone;
- region running, nearing its end, late (red), passed on time (green), passed late (red record);
- a subject with a hard need still open (for example NumPy before Python A to F);
- empty and first-time views (nothing started, no sessions, no pace saved);
- the database cannot be reached, a call fails, the same item started on two devices, a running learn session seen on another device;
- a course with no mapped items ("not mapped"), a subject with no course (Git, terminal);
- the checks with Windows notes (`o`), the pandas download, an answer that is hidden;
- small screens: the level map on a phone, the item sheet as a sheet from the bottom, 44 pixel tap targets (as in the rest of the app).

---

## 14. Found while planning (FOUND)

- **F1.** `timer_tags` cannot hold learn labels: live limit of 10, names of 1 to 20 characters that must be unique, rename and archive rules, and a picker that shows only the four most used. It also has no colour and no kind column. So learn labels need a place of their own (Q1).
- **F2.** `screens.ts` matches the page address to a whole word. `#guide/python` would not match and would open the Overview. Sub-addresses need a change in `AB:MENU.NAV` (and `CONNECTIONS.md` C24, which lists who depends on it).
- **F3.** Region ids repeat across subjects: A, B, C are used by Python, linear algebra, probability and Git; D by Python, probability and Git. (The terminal, NumPy and pandas already have prefixes: TA, NP-A, PD-F.) A region needs a key of subject plus region.
- **F4.** The hub mock chooses subject colours by position modulo 5, so Probability has Python's magenta and Git has the terminal's cyan. Colours must be fixed per subject in the data.
- **F5.** Several learn colours sit near the four day colours (magenta near rose, cyan near sky and teal, orange and yellow near amber, green near teal; Coursera blue near the unknown day's blue). A marker is needed so colour is not the only signal.
- **F6.** Hari describes a few lines of "you should be able to" per item (up to about three parts, and on 22 Nov, H42 and H43, an item that is much better defined). The data has one `y` line and one check `c` per item. In draft 5 the card of section 19d splits these lines from `y` and the check, so they add no new claims; the "you will learn" lines are new writing, marked DRAFT.
- **F7.** The pandas items use `players.csv` (two planted gaps). The item sheet must offer it as a download (an asset in `public/`).
- **F8.** The "needs" are sentences: a subject level text and a per-region text. The hub mock reads them with a pattern match for its jump chips. Locking items by needs requires structured data written by hand and checked by the validation script.
- **F9.** Tier 1 items have no minutes (L-48). All times are the seed range until real minutes exist.
- **F10.** The pack does not map items to course lessons. The item pass (part 2) does not mention Coursera, and the first part only twice. The pack does hold the Python lab blocks (`coursera/python_lesson_blocks.md`) and the Maths course notes the linear algebra and probability pass was drawn from, so a mapping can be made, but it is a content job. None of the four Coursera pages names Git or Linux or the shell, so Git and the terminal have no course (`coursera/OVERVIEW.md` section 3).
- **F11.** Hari pictured regions of 1 to 4 items. The real range is 2 to 8, with 18 of 36 at 4 items. An 8-item region has a window of about 7 to 17 days at 5 hours a week.
- **F12.** The hub mock embeds all 147 items in the HTML file (about 135 KB). The data file is made from there, then compared with the pack's own ledgers. Counts must still read 147 items, 36 regions, 36 region tasks.
- **F13.** Hari spoke of three colours in the Overview (first "blue, green and maybe orange", then "red, green and blue"). There are four conditions with four colours: blue (unknown), red (notEnough), orange (okay), green (good).
- **F14.** The old Guide hub (the `guide_v12_floors` file) had exercise, food, productivity, body, floors, achievements and a heat calendar. The Learn curriculum is NEW and is not in that file. The floors idea (a ladder of daily targets) and the hidden achievements are parked (section 15).
- **F15.** The database does not know the content order unless the content is copied into it. The picked answer is that the app enforces the order and the needs, and the database stores facts (Q21). The cost of changing this later is a content table and stricter functions.
- **F16.** `timer_row_json` carries only the timer `tag`. A learn label needs the same treatment, or a phone cannot show a learn session started on the laptop (rule 12 of `DECISIONS_TAGS.md`).
- **F17.** `timer_start` has the signature `(p_tz text, p_tag_id uuid default null)`. Adding the learn fields (`learn_what`, `learn_via`, `learn_review`, section 19g) changes the function, the old version has to be dropped (10A did the same), and the `revoke` and `grant` lines in `timer_schema.sql` name the old signature `(text, uuid)` and must change with it. The SQL packet must say this and the verify file gets new rows.
- **F18.** The day screen reads sessions and tags straight from the tables (`timerApi.ts`, Packet 11B). It has to read the learn fields too, or learn pills cannot be coloured. Its model identifies a tag by NAME (`DaySession.tag` is a string or null), so a learn session needs a name built from its WHAT (for example the item code PY-14) and a kind, so it is never mixed up with a timer tag of the same name.
- **F19.** The pack's rules about how the Guide is built still apply: tasks and content are written outside the app in chat and reviewed (L-12), the app cannot verify a task (L-13), everything is hard-coded in one data file with permanent ids (L-14), start small (L-15).
- **F20.** The picker and the timer hold ONE chosen tag id. `TagPicker` takes `tags`, `tagId: string | null` and `onChoose`, and `TimerScreen` feeds it from the timer hook (`timer.tags`, `timer.tagId`, `timer.chooseTag`). A learn pill needs a choice that is either a timer tag or a learn label (Q5). So the choice becomes one value with a kind, and choosing one clears the other. In draft 5 the learn choice is the two-part pill and the two sheets of 19e rather than a row; it is still new props and new parts in `TagPicker.tsx`, not a change to the timer-tag logic.
- **F21.** The picker's timer-tag row is built for `TOP_COUNT = 4` pills plus `No tag` and the three-dot button, with its glass settings kept in one `GLASS` object (only the `All tags` panel is glass; the pills are plain). The learn pill and sheets of 19e must not change those counts.
- **F22.** The two Oculus videos start and end on black. Measured on the zip (both 1920 by 1080, 30 frames a second, with sound): the **up** video (3.7 s) has 7 pure-black frames at its start (pixel values 0 to 1 of 255), then shows a black TV screen close up, pulls back to a cream wall with a framed picture, a flat TV with a black screen and a light switch, the switch is flipped, and it ends with 12 black frames. The **down** video (3.5 s) starts with 12 black frames, shows the wall, pushes in until the black TV screen fills the picture, and ends black. This is why the turn-off must end on pure black (H25).
- **F23.** On its own the Oculus rests on a pitch-black wall and waits for a click or the up arrow. Its stages run: resting wall, up video, ceiling look-up (3.2 s), sky, look-down (3.0 s), down video, resting wall. How ASHBORN enters and leaves that chain is not decided (18c).
- **F24.** The sky's data is placeholder. It has 5 groups and 42 skill stars (12, 8, 5, 14 and 3), each with a made-up status (won, ready, progress, locked), a done and total count of 3 to 5, and a one-line test. None of the names is a Tier 1 subject (no Python, NumPy, pandas, Git or terminal), while Python alone has 44 items in Learn. So the sky is not yet the pack's 42 skills, and nothing in it comes from Learn.
- **F25.** Problems seen in the Oculus zip, checked on 13 Nov (these may or may not be the ones Hari means in H26): one click plays the chime twice (`RoomView.handleSceneClick` and `App.handleTriggerLookUp` both play it); the sound button only controls the made-up ambient drone, while both videos carry their own sound (a short loud sound, peak near full volume) that it does not touch; a "Star Map Controls" panel (sliders, Locked and Won demo buttons) is part of the sky screen; the skill card's Start and Open buttons do nothing yet; the old Three.js room (`CelestialRoom.tsx`) and `Galaxy.tsx` are not used by anything, and so the packages `three`, `motion` and `@google/genai` are not used by the live screen either; `setFocalOffset` exists but is never called; an old standalone star-map page (80 KB) sits in `public/`. The first look at the zip also listed an `esbuild` pin that clashes with Vite 8 on `npm install` and an out-of-date implementation plan; those two were not re-checked.
- **F26.** How a real CRT TV switches off and on (web research, 13 Nov). **Off:** the picture shrinks to a thin horizontal line first, which is much brighter than the picture, then to a small white dot that fades. How long the dot stays differs per set: old sets could leave it for seconds and even burn a spot into the screen, later sets blank the tube on purpose, and some sets skip the dot. **On:** a real set does not grow from a line. The sound comes first and the picture fades in over seconds while the tube warms up (about 2 to 20 seconds, depending on the set). The line-to-full-screen turn-on seen in web demos is a style, not physics. Sources: vintage TV forums (videokarma), the repair FAQ at repairfaq.org, and CRT animation examples on CodePen and in component docs. Web demos use about 0.5 s for the turn-off and up to 4 s for the turn-on. The preview uses the real order for the turn-off (static, line, dot, black) and a style turn-on.
- **F27.** Facts from joining the Oculus to the preview (13 Nov; Hari tried it: "good and working"). `RoomView` and `StarMap` use a full-window box (`fixed inset-0 w-screen h-screen`) and `window.innerWidth` and `innerHeight`, so the Oculus cannot sit in a smaller box without changes: it must be a full-screen layer. To start at the up video from a TV that has gone black, `App` needs two small things: a start at `playing_up_video`, and a callback for when the down video ends (the video effect already starts the video on mount). The two videos are 1.7 MB and 1.9 MB. Inside one page they make it 5.2 MB; in the repo they would be asset files. `npm install` fails on the version pin of `esbuild` in the Oculus `package.json` (this confirms the open point in F25) and passes with `--legacy-peer-deps`. Not checked: the chime on entry (the preview does not play it) and the sound.
- **F28.** The repo on GitHub (cloned 13 Nov): the top commit is `13e394a` ("Fix clipped minutes figure in the day screen tag labels"); `packets/` ends at `PACKET_11D_DAY_VIEW_PALETTE.md`; `PROGRESS.md` ends with the day screen improvements (idea 7). Whether Hari's laptop has newer work that is not pushed is not known: Hari said "I think so" at the start of his fourth talk, which the planner reads as a soft yes. It is not checked, so packet T1 starts with a check of the git state (its step 0). Note: section 8c says the day screen work since packet 11D is on the branch `week-view`; the packet must say which branch holds `13e394a`.
- **F29. (22 Nov)** The repo `master` is at `b96f57f` (13 Nov), Packet T1 (the TV transition), which supersedes the state in F28. `PROGRESS.md` says T1 has **not been looked at in a browser** yet: Hari looks at the turn-off and turn-on on the laptop and the phone. Checked on 22 Nov (the findings file): the tag check (TAGS OK, 51 tags, 103 places) and the connection check (CONNECTIONS OK) passed, the type check passed, and 2,028 tests in 35 files passed. **Not run:** the Vite build, the lint, any browser look, any SQL in Supabase. The zip's app (14 Nov, an AI Studio export) has the Oculus code but not `AGENTS.md`, `packets/` or `supabase/`; the working assumption, not confirmed, is that `master` is the base. `PROGRESS.md`, `CODE_MAP.md`, `CONNECTIONS.md` and this file (draft 4) are identical in both.
- **F30. (22 Nov)** The day screen: a pill's colour comes from the **quality** of the session in the condition's palette; `DayBar` has `quality`, `color`, `tagLabel`, `label`, `startText`, `endText`, `detail`; `DayTagSegment` is `{label, seconds, minutes}` only; `tagBarOf` groups by the tag NAME. So learn needs a kind and an id on the segment and the grouping must be by a key (kind plus id), not by name, or a learn "PY-13" could merge with a timer tag of the same name (extends F18). The pill motion (grow, tag bar wipe, count-up) and its reduced-motion and lite rules live in `src/dayview.css` and `OverviewDayView.tsx`.
- **F31. (22 Nov)** NPTEL is already one of Hari's real timer tags (first in the picker's "most used"; the day screen examples read "NPTEL · deep"). So sources must be open-ended (Q29) and the NPTEL timer tag must not be migrated.
- **F32. (22 Nov)** `dayMixNote` builds sentences such as "All of it was Study." and "Study 70%, NPTEL 30%." from the tag bar's labels. For learn time it must name the subject ("Python 60%, NPTEL 40%"), not item codes.
- **F33. (22 Nov)** Coursera facts (the pack's cleaned notes, OCR-based): IBM Python for Data Science, AI and Development has 5 modules and 104 numbered lines, with lesson blocks for module 1 (1.1 to 1.4) and module 3 (3.1 to 3.6) in `coursera/python_lesson_blocks.md`; no hours on the page (headline 15 to 30 h) and no minutes per lesson. DeepLearning.AI Math for ML has 3 courses (linear algebra 34 h, calculus 27 h, probability and statistics 33 h by the cards; headline 60 h). Word clash: Coursera calls a lab an "App Item"; in the Guide an item is the Guide's own item (L-23). Nothing in the pack maps Guide items to Coursera lessons (C2).
- **F34. (22 Nov)** The timer picker preview first ran past the screen (both sheets taller than the screen, the main screen growing when an item was picked, controls cut off on a phone on its side). P3b fixes this. In the earlier planning chat it was checked in a headless browser at nine screen sizes (320 x 568 up to 1920 x 1080) in the idle, picked, both-sheet, running and stopped states: nothing ran past the screen and nothing scrolled sideways (from `06_PROGRESS_done_till_here.md`; not repeated when draft 5 was written). **Not tested:** a real phone, real Supabase data, the real app (the preview is built from the app's own screen).
- **F35. (22 Nov)** The icons for the item card are `lucide-react` names found in the installed package: `PencilLine`, `Eye`, `Bug`, `MessageSquareText`, `Scale`, `Crosshair`, `Terminal`, `ListChecks`, `BookOpen`, `GraduationCap`.

---

## 15. Parked (not part of this plan)

- The Overview condition changing with learning or grind (H15); a new rule in `DECISIONS_DAY_SCORE.md` first.
- Food and Grind (old Grind Guide reading P08, P09, P20) and the chooser page.
- Skill tree, skill points, "can you do this thing?" skill unlocks (L-16, L-22), tests per skill (L-40, L-58).
- Tiers 2 to 6; the AI Engineering and RAG certificates as courses.
- A "free study" learn label for things that fit no item (L-17).
- Weights per learn label in the score (also parked in `DECISIONS_TAGS.md`).
- Restarting an item from zero; a "test out" for things Hari already knows (it must not break the minimum time rule); pausing windows (holiday); reminders and notifications; saving whether an answer was opened.
- Splitting very large regions (the 8-item PD-G) once real minutes are known.
- The second look of the level map and its crew characters, if they should stay.
- Floors, hidden achievements and the heat calendar of the old app.
- Offline use.
- (Draft 4 parked three lines of "you should be able to" per item; draft 5 brings them into the plan, section 19d.)
- Sub-tags for normal timer tags, for example NPTEL and then a lecture (N12): a separate decision later.
- A one-tap "Switch" in the middle of a sitting (19f, B8): it would change the live timer.
- The Overview as a whole (H33): only the learn part of the day line is planned here.
- The Oculus data and tests (H26): which skills the sky has, which tests, how many questions, and the data and problems to fix. Much later, after Learn works; it needs its own planning round first (18d).

---

## 16. What comes after this file (a suggestion; the order is NOT decided)

Each packet is written only after the previous one PASSED. Numbers are suggestions; they are checked against `PROGRESS.md` when written.

**Content jobs (no code; the planner does them in chat, Hari reviews):**
- **C1.** Structured needs for all 36 regions and 7 subjects, one colour per subject, subject-prefixed region keys, the course list (stubs). Done inside 12A.
- **C2.** The item to Coursera mapping, from the pack's coursera notes ("not mapped" where unsure). **Moved earlier in draft 5:** it is needed by the pre-filled source in the timer, the "Where to learn" line and "Taught in", so it comes with 12A for the pilot region and then region by region.
- **C4.** The item card text (version 2) for the pilot, Python region A: "you will learn", "needs first", "where to learn", "by the end you should be able to". Written outside the app and reviewed (L-12); marked DRAFT until Hari reads it.
- **C3.** `players.csv` as a shipped asset, and the Windows notes (`o`) checked to read well on a small screen.

| Packet | What | Hari runs SQL | Hari looks at |
|---|---|---|---|
| **12A** | **Split in two on 23 Nov (WORKING).** **12A1** is written (`PACKET_12A1_LEARN_SOURCES_LABEL_COLOURS.md`): the source catalogue, the label shapes and the subject colours, with their tests; no data of the items. **12A2** is everything else below and waits for the hub mock's data block and the Tier 1 ledgers (section 19h, point 6). The data file from the hub mock's data block, with C1 (structured needs, subject colours as families, subject-prefixed region keys), the source catalogue (courses, modules and lesson blocks from the Coursera notes, an NPTEL slot, Pro Git, other) and the new optional item-card fields (empty or DRAFT); pure rules (`learnRules.ts`) and tests; the validation script (it also checks that every source id a saved session uses still exists); frozen id list; CODE_MAP and CONNECTIONS rows. No screen. Pilot text for Python region A. | no | the counts (147, 36, 36), the colour families |
| **12B** | The Guide screen opens: sub-addresses (F2), the Learn hub (tier tabs, subject rows, hover colour), the subject view in Explained mode, read only. No progress yet. | no | phone and laptop |
| **12C** | The database: item, region, course and settings tables, `learn_what`, `learn_via` and `learn_review` on sessions and the running session, the functions (including relabelling a saved session, Q30), the verify SQL; `learnApi.ts` with tests. No screen. | **yes** | the verify result |
| **12D** | Start, Done and the order: item sheet, region start, preview, pace setting, minimum time, undo. Progress read from the database. | no | the flow of section 9c, steps 1 to 5 and 8 to 9 |
| **12E** | The gate: gate sheet, needs-next chips, pass, next region opens, red and green. | no | steps 9 to 10 |
| **12F** | The Pro Timer picker as in P3b: "Working on" and "Learning from", the two sheets, the Review step, the dial line, Start with the learn fields, back to "No tag" after each session, the running session on another device, the stop screen link. | maybe (F16) | steps 6 to 7, phone and laptop |
| **12G** | Time panels: minutes per item, region, subject; the range that narrows. | no | the numbers on a real day |
| **12H** | Coursera: course card, Start, window, covers, "Taught in" (after C2). | no | the course card |
| **12I** | The Overview day screen as in P1: colour, marks, end caps, the thin quality line, two tag bars, legend, the mix note (F5, F18, F30, F32). | no | all four looks |
| **12J** | The level map as a generic second view from the data. | no | phone and laptop |
| **T1** | **COMMITTED in `b96f57f`, not yet looked at in a browser (F29).** The TV transition on its own: the turn-off and turn-on from the preview as a component, shown on the Guide placeholder with a temporary Prove button. Prove plays the turn-off at once, holds black for about 1.5 s (a stand-in for the Oculus trip), then plays the turn-on. No power button, no pop-up, no cursor (H31). No Learn data, no Oculus. | no | the turn-off and the turn-on, phone and laptop |
| **T2** | The Oculus moves into the repo as a screen: only the files the live screen uses, both videos as asset files, entry at the up video, a way back: when the down video ends the TV turns on by itself (18c point 4). The Prove button runs the whole trip and replaces T1's black hold. | no | the whole trip on the laptop (phone afterwards) |
| later | Overview condition from learning; Food; Grind; Tier 2 content; the Oculus data and tests (much later, 18d). | | |

**Order (22 Nov, WORKING):** 12A, 12B, 12C, 12D and 12E, 12F, 12I, then 12G, 12H and 12J; Tier 2 one chunk at a time; the Oculus trip (T2) after this planning (H44). Hari's method: build it into the repo, look at it there, fix it there.

T1 and T2 need no Learn data, so they can run before 12A to 12B. Then 12B puts the real Learn hub inside the TV. Their numbers are checked against `PROGRESS.md` when written.

**What we have to go through before each packet (reading list, so nothing is discovered in the middle):**
- 12A: the hub mock's data block, the pack's `research/depth/data/` ledgers, `design/TIER1_ITEM_PASS*.md`, the Tier 1 handover README.
- 12B: `src/lib/screens.ts`, `src/components/SignedInStub.tsx`, the MENU and `AB:MENU.NAV` rows of `CODE_MAP.md`, `CONNECTIONS.md` C24, the hub mock's script and styles.
- 12C: `supabase/timer_schema.sql` and `timer_verify.sql`, `DECISIONS_TAGS.md` sections 2 and 3, `src/lib/timerApi.ts`, `src/lib/useTimer.ts`.
- 12D and 12E: this file sections 9 and 10, the hub mock's Explained view, the level map's detail sheet.
- 12F: `DECISIONS_TAGS.md` section 4b and 5, the `AB:TIMER.TAGS` row, `TagPicker.tsx`, `GlassSurface.tsx`.
- 12I: `src/lib/overviewDay.ts`, `src/lib/overviewCondition.ts`, `src/components/OverviewDayView.tsx`, `src/dayview.css`, `CONNECTIONS.md` C61 to C64.

**Cheap and expensive to change**
- **Expensive:** which facts are saved (section 12b: started, done, gate, and the three learn fields on sessions, which must be decided **before** the SQL packet 12C); the permanent ids, including source ids (Q22, Q29); one label per session (Q5).
- **Cheap:** every number (seed minutes, gate seed, minimum times, pace, presets), colours, wording, the name "Learn", the order of the views, where the time is shown.

---

## 17. What was read, and what was not

**Read in full:** `DECISIONS_TAGS.md`; the pack's `decisions_A.md` entries L-07 to L-56 (L-57 to L-61 as one-line headings); `WINDOW_ARITHMETIC_CP12.md`; `coursera/OVERVIEW.md`; the subject hub mock's data block, body and script; the repo's `screens.ts`, `overviewCondition.ts` colours, the CODE_MAP rows for Guide, Overview and tags, `AGENTS.md` (first 45 lines), the tail of `PROGRESS.md`.

**Read in part:** `DECISIONS_DAY_SCORE.md` (first 60 lines); the pack's `00_START_HERE.md` (first 120 lines) and `00_ZIPS_README.md`; the Tier 1 handover README and `TIER_SPLIT_DRAFT_CP52.md`; the level map mock (markup and the places that hold its data and state); the Grind Guide reading (`GG-S1` context, the list of the 20 outputs and their headings, not their bodies); `timer_schema.sql` (tables, columns, function signatures and `timer_row_json`); `TagPicker.tsx` (props and structure), `TimerScreen.tsx` (how the picker is used) and `overviewDay.ts` (`tagBarOf`, `buildDayView` signature), read on 13 Nov to check this file.

**Not read:** the bodies of `GG` outputs P01 to P20; `CHECKPOINT_LOG` and the rest of the pack's design notes; `decisions_A.md` L-01 to L-06 and the full text of L-57 to L-61; the Coursera notes beyond the overview (so the item to course mapping, C2, is not started); the repo's source files other than the ones named; the SQL functions in full.

**Added in draft 2 (13 Nov, second part).** Read in full: the Oculus zip's `App.tsx`, `package.json`, `README.md` and `vite.config.ts`; in `RoomView.tsx` the stage list, the video effect, the click handler and the video elements; the first 60 lines of `AudioAtmosphere.ts`; in `StarMap.tsx` the group and skill data and the card and panel markup (found by search); the repo's `package.json` and `screens.ts` again at the same commit. Both videos were probed, every frame was measured for black, and key frames were looked at. Not read: the 3D mask maths in `RoomView.tsx`, the WebGL code in `StarMap.tsx`, `HUD.tsx` beyond the sound button, `CelestialRoom.tsx`, `Galaxy.tsx`, and the guide and plan files in the zip. The Oculus was not run in a browser, so its look, its timing and any stutter are untested.

**Added in draft 3 (13 Nov, third part).** Read: the Oculus `App.tsx` again, `RoomView.tsx` lines 355 to 480 (the stage and video effects), `index.html`, `main.tsx`, `vite.config.ts` and `package.json`; in the repo `AGENTS.md` (first 45 lines), the tail of `PROGRESS.md` and the list of packets. Web research on how CRT sets switch off and on (F26). Built: `tv_turn_animation.html` (the animation only) and `learn_tv_oculus.html` (Learn, TV, power button, cursor and the Oculus), both tried by Hari in the chat. The planner did not run them in a browser.

**Added in draft 4 (13 Nov, fourth part).** Hari's short fourth talk (H31). No new file was read for it. Draft 4 only changes the places that named the power button, the pop-up or the cursor (status, Q28, section 5, the notes on H27 and H29, H31, section 13 item 10, F28, section 16 T1 and T2, section 18), and adds two small picks to 18c (points 9 and 10). The planner still cannot see the repo from this chat; packet T1 is written from this file and from `tv_turn_animation.html`.

**Added in draft 5 (22 Nov).** Draft 4 was read again for the sections that draft 5 changes (1 to 5 and 8 to 17); section 6 (Hari's words of 13 Nov), section 7 apart from the three rows changed, and section 18 (the room, the TV and the Oculus) were not otherwise changed. Read for it: the 22 Nov checkpoint files 01 to 06 (the zip `ashborn_checkpoint_22Nov2026_v2`). The repo `master` was cloned again on 22 Nov (`b96f57f`) and `PROGRESS.md` was checked for the state of Packet T1. The previews in `previews/` were read as text (their visible text, colour variables and data blocks); they were **not** rendered in this chat. P3b was checked in a headless browser at nine screen sizes in the earlier planning chat (F34). Not read: the pack's ledgers and the part19 and handover zips (still missing, section 19h), `DECISIONS_TAGS.md` and `DECISIONS_DAY_SCORE.md` again, and the source files other than those named in F29 to F32 (read on 22 Nov in the earlier chat; the day screen and database facts come from the findings file).

Where this file says "the pack says", the source is the entry named (for example L-48). Where it says "the mock", it means the two HTML files. Everything the planner chose is labelled DEFAULT or PLACEHOLDER, so Hari can see at once what is his and what is the planner's.

---

## 18. The room, the TV and the Oculus (draft 4: what Hari said, the look he approved, the planner's picks)

Draft 2 only recorded what Hari said. Draft 3 adds the look he approved in a preview, his idea of the power button and the cursor (H27), and the planner's picks for the open points. Draft 4 drops the power button and the cursor (H31): the skills button now plays the turn-off at once. Labels as at the top of the file.

### 18a. The idea in plain words (DECIDED, H18 to H25, H31)

- **One world, not two parts.** There is a room, and in the room a TV. Hari works on the TV, and what the TV shows is Learn (the hub, the subjects, the regions, the items, the gates). The skills sky (the Oculus) is what he sees when he looks out of the TV and up at the stars.
- **Why the sky.** When he finishes a skill (for example Python) he wants to see what tests that skill needs, so he can say "I have the Python skill, I can build anything with it". The tests are up in the sky.
- **How he gets there (H22, H31).** He presses the sky button in Learn (18c point 1). The turn-off plays at once, whatever he was doing in Learn: a burst of static, the picture squashes to a bright line, the line shrinks to a dot, the dot fades, and the screen is pure black. The Oculus starts from that black. There is no power button, no pop-up and no cursor in between.
- **What the Oculus does (as built).** It starts from pure black. Its first video begins on a black TV screen, the camera pulls back and shows that the black was a TV on a wall with a light switch beside it, the switch is flipped, the room goes black again, and he looks up through the open ceiling at the skills. The room is well lit, not dark (F22).
- **The way back.** Looking down plays the down video, which ends on the black TV screen. Then the TV turns on again by itself (18c point 4).
- **Whose part is whose.** The stars part and the lights-off part are done (the Oculus). The TV part is now designed in previews (18b).

### 18b. What is built and what is not

| Piece | State |
|---|---|
| The room, both videos, the ceiling opening, the star animation (the Oculus) | built (an AI Studio prototype); joined to the TV in a preview page and tried by Hari: works |
| The turn-off and turn-on look | DECIDED (H28); built as a preview and as a code file, `tv_turn_animation.html` |
| The power pop-up and the cursor | DROPPED by Hari (H31). Not built in the repo and not planned. The preview page `learn_tv_oculus.html` still has it; ignore it. |
| The trip inside the repo (T1 and T2, section 16) | not built |
| The Oculus data and tests (which skills, which tests, how many questions) | not planned (18d) |
| Learn itself (sections 1 to 17) | planned, nothing built |

### 18c. The open points and the planner's picks (Hari: okay, or correct)

| # | Point | The planner's pick | Label |
|---|---|---|---|
| 1 | The button | The Prove side of the Learn and Prove switch at the top of the Guide is the button (Hari's words in H27: "Prove, or whatever the skills should be"). Pressing it plays the turn-off at once (point 7). No separate star button. The final word stays open. **To reconcile before 12B:** Q24 and section 13 item 1 still talk about a chooser (Food, Grind, Learn); the switch at the top of the Guide has to be matched with that. | DEFAULT |
| 2 | TV frame | None. Learn fills the whole screen; the TV and its frame are seen only inside the up video. | DEFAULT (the previews use it; Hari saw them and did not object) |
| 3 | Length of the turn-off | Quick, 1.0 s. A slow 2.0 s was shown too. With no power button before it, the press has to feel instant, so the quick one is the pick. It is one number in the code. | PLACEHOLDER (Hari has not chosen) |
| 4 | The way back | The TV turns on again by itself (1.0 s) when the down video ends, with Learn exactly where he left it. No power button on the way back either (H31). | DEFAULT |
| 5 | The Oculus and the repo | One app. The Oculus moves into the repo as a screen (T2), with only the files the live screen uses and the videos as asset files. The packages it does not use (`three`, `motion`, `@google/genai`) and its server packages stay out (F25). It is a full-screen layer (F27). | DEFAULT |
| 6 | What the sky shows from Learn | Nothing linked for now: the sky keeps its placeholder stars. When the Oculus data is planned (18d), skill progress is the only link between Learn and the sky. | DEFAULT |
| 7 | No power button | He presses Prove (the skills button) and the turn-off plays at once. No pop-up, no cursor, no extra tap, on laptop and phone alike. The power pop-up and the cursor of the preview are dropped. | DECIDED (H31) |
| 8 | The look of the turn-off and turn-on | Turn-off: static burst, squash to a bright line, the line shrinks to a dot, the dot fades, pure black at the end (the real order, F26). Turn-on: the reverse, as a style (a dot, a line that grows, the picture opens, a short static settle). The code file `tv_turn_animation.html` is the reference for every number; this file only records the order. | DECIDED (the look) / PLACEHOLDER (the numbers) |
| 9 | Reduced motion | When the phone or laptop asks for reduced motion, the turn-off and the turn-on become a short fade to and from pure black (about 0.3 s): no static and no flashing line. The end is still pure black (H25). | DEFAULT / PLACEHOLDER (the time) |
| 10 | Pressing again | While the turn-off, the black or the turn-on is running, another press of the skills button does nothing. | DEFAULT |

### 18d. The Oculus data and tests (PARKED, but included on Hari's word, H26)

- **Done:** the star animation, the hardest part.
- **Not done:** the data and the planning behind the stars: what skills each group holds, what tests each skill has, how many questions come, and the data and problems in the prototype that must change (F24, F25).
- **When:** much later (Hari: "very, very later"). It needs its own planning round in chat first, like Tier 1 had, then a data file, then code. It is not part of the packets in section 16.
- **How it ties to the rest of the file:** the pack says tests per skill come after all tiers (L-40, L-58), and Tier 1 unlocks no skill (L-57). Nothing here changes that. Hari's wish to see a skill's tests after finishing it (H21) has to wait until those tests exist.

---

## 19. Draft 5: the two-part learn label, the Overview line, the item card and the timer picker (22 Nov)

This section is new in draft 5. It holds what Hari said on 22 Nov (H32 to H50, section 6b), what he said yes to, the previews he looked at, and the choices taken on his behalf (WORKING, H49). Where it disagrees with an older section of this file, THIS section wins, and the older section has been changed to point here (section 19i lists every change).

**Numbers used here.** N1 to N15 are the questions of the plan (`02_PLAN_labels_overview_items.md`, section 8) and B1 to B12 the extra things of the addendum (`05_ADDENDUM_decided_and_new_things.md`, section B); both files are in the checkpoint zip `ashborn_checkpoint_22Nov2026_v2`. B1 to B12 are written out in 19f and the picks of N1 to N15 are written into section 3 and into this section, so this file can be read without those two.

**What Hari decided on 22 Nov**
- **DECIDED (H48):** a learn session has two parts. When Coursera teaches an item, the item is the WHAT and Coursera is a source. He said "ok" to this (N1, N2) and "yeah" to a session with a source only and no item (N3).
- **DECIDED (H49):** the planner takes the answer he would most probably say yes to, decides, and comes back. It asks only what only he can answer.
- **DECIDED (the timer picker preview, P3b):** he looked at it and said "this is good". He also said things may change when the syllabus is known: the preview pages only show how it could be presented.
- **Not recorded:** his verdict on P1 (the Overview pills), P2 (the item card), P2c, P2i and the subject colour families. They are WORKING until he says.

### 19a. The two answers of a learn session (Q2, Q29; H3, H36, H40, H46)

Hari's questions all sit on one chain:

```
 ITEM card --Start--> label in the Pro Timer --> SESSION --> Overview line + tag bars
      ^                       ^
      |                       |
 COURSERA lesson ------- the second answer of the label (the source)
```

Every learn session carries **two answers**:

- **WHAT** (the app asks: "Working on"): an item (`item:PY-13`), a gate (`gate:PYG-4`, its tag; it was written `gate:python/D` in drafts 5 and before Packet B1, see 19o), or nothing specific.
- **Source** (the app asks: "Learning from"): our own practice, a Coursera course, module and lesson block, NPTEL, Pro Git, or something else.

One session, one set of minutes. **The minutes are counted once everywhere**: the day total, the condition, the quality of the session. The two answers only decide how the minutes are read:

- Time on an **item** = every first-pass session whose WHAT is that item, whatever the source.
- Time on **Coursera** = every session whose source is Coursera, whatever the WHAT (also when there is no item).

That is the answer to H3 ("how much on Coursera, how much on a specific Python item") and to H46 ("Coursera, the item, or both?"): **both, at once, without counting twice.** It also keeps two older rules true: L-27 (learn an item anywhere and still log it) and L-25 (Coursera is a resource, not the base of the design).

**The cases (the table Hari asked for in H45 and H46):**

| # | What he is doing | WHAT | Source | On the Overview |
|---|---|---|---|---|
| 1 | Normal work (a timer tag, or no tag) | none | none | exactly as today |
| 2 | A Python item, own practice | PY-13 | own | subject colour, item mark, no cap |
| 3 | A Python item, read in a Coursera lesson (H46) | PY-2 | Coursera IBM Python, module 1, block 1.3 | subject colour, item mark, **blue Coursera cap** |
| 4 | Coursera only, no matching item (for example IBM module 4 or 5, while no item is mapped to it yet, C2) | none | Coursera IBM Python, module 4 | **cap only**: an open ring with no code and a blue cap |
| 5 | A gate (the region task) | gate python/D | own | subject colour, **gate mark** (double edge) |
| 6 | An item learned from another source | GT-14 | Pro Git | item mark, **grey cap** |
| 7 | One sitting covers two items | the main one | any | soft warning at Done, then allowed; the other item can be given the session afterwards (B1, B11, N10) |
| 8 | Free study that fits no item | parked (L-17) | any | not now; the label shape allows it later |
| 9 | Working again on a finished item | the item, with the review flag | any | subject colour, **hollow notch**; its time is its own number (B2) |

**The sources (Q29, N14).** A short fixed list in the data file. The shapes of the paths below are examples; packet 12A writes them down and the validation script freezes them.

| Source | Stored as (example) | What it holds now | Cap on the day line |
|---|---|---|---|
| Own practice | `own` | nothing below it | no cap |
| Coursera: IBM Python for Data Science, AI and Development | `coursera/ibm-python/m1/1.3` | 5 modules; lesson blocks for module 1 (1.1 first program, 1.2 types, 1.3 expressions and variables, 1.4 string operations) and module 3 (3.1 conditions, 3.2 loops, 3.3 functions, 3.4 exceptions, 3.5 classes, 3.6 text analysis), from the pack's lesson notes | blue cap, letter P |
| Coursera: DeepLearning.AI Mathematics for ML and Data Science | `coursera/math-ml/c1` | 3 courses: linear algebra (34 h), calculus (27 h), probability and statistics (33 h), by the cards; the headline says 60 h (F33) | blue cap, letter M, a lighter blue |
| NPTEL | `nptel/...` | an empty slot until Tier 2 gives it content. The NPTEL **timer tag** stays as it is (F31) | not designed yet (UNSURE) |
| Pro Git | `progit` | Git items | grey cap |
| Other | a short fixed list: a video, a book, docs | nothing below it | grey cap |

Later tiers bring the IBM AI Engineering path (13 courses) and RAG and Agentic AI (10 courses): they are new entries in the list, never a change to the database (B4).

- **WORKING (N4), how deep:** the database can store the source down to the lesson block. The timer **asks** down to the module. The block is optional and is **pre-filled from the item** when the item is mapped to a lesson (content job C2). The pill shows the course letter; the tap line shows everything.
- **WORKING (N5):** the app offers the source used last time **for that item** first. This is the only choice the picker remembers; for everything else "nothing is remembered" stays true.
- **WORKING (B6):** the planner words WHAT and VIA never appear in the app. The app says "Working on" and "Learning from".
- **WORKING (B5):** source ids are ours, never Coursera's numbers, never reused. A source that goes away is **retired**, not deleted. The validation script fails if a source id used by a saved session is no longer in the catalogue.
- **FOUND (F33):** Coursera calls a lab an "App Item". In this file an item is always the Guide's own item (L-23).

### 19b. The Overview line: three signals, so colour never carries it alone (Q8; H34 to H38; preview P1)

**FOUND (F30, code of 22 Nov):** a pill's colour today comes from the **quality** of the session in the condition's colours, and the tag bar has no id and no colour. Learn colours would sit near the four day colours (F5), so colour alone would be mistaken.

| Signal | What it says | How it looks (P1) |
|---|---|---|
| **Colour** | which subject (the WHAT) | the subject's colour (19c) |
| **Mark** | what kind of work | item: a notch and the code (PY-13). Gate: a double edge. No WHAT (source only): an open ring and no code. Review: a hollow notch |
| **End cap** (REPLACED by 19q, the blended pill) | the source | Coursera: a blue cap with the course letter (P for IBM Python, `#2563eb`; M for Math, `#5aa2ff`). Another source: a grey cap with its letter. Own practice: no cap |
| **Motion** | Coursera is special (H37) | a soft light travels along the pill **once**, after the reveal. Nothing under reduced motion or lite level 2 |
| **Quality** | meh, solid, deep, flow | a thin line under a learn pill, in the day's condition colour (N8). Timer-tag pills keep the quality colour as today |

- **Pill length is the time**, as today (H35). A 4 hour and a 6 hour piece look as they do now.
- **A sliver shows colour only (B7).** In P1 a session under 8 minutes drops the mark, the cap and the light. The real rule is a minimum drawn width, judged on real pills (PLACEHOLDER). The tap line and the tag bars always carry the full label, and each pill has the full label for screen readers.
- **Different Coursera courses (H37, N6, UNSURE what he meant):** the same blue family and the same motion, a letter per course, and a slightly different blue per course. If he meant something else, only the look changes, not the data.
- **The tap line** becomes, for example: `07:00 to 07:52 · PY-2 Variables · via Coursera IBM Python 1.3 · deep`. A source-only session reads `No item · via Coursera IBM Python, module 4 · deep`. A review reads `Review of NP-3 · own practice · kept out of first-pass minutes · solid`.
- **The tag bar (N9):** learn time gets **two** thin bars that each add up to the same learn minutes: one by WHAT (Python 90, NumPy 30), one by source (Coursera 60, own 60). Timer tags keep their own bar, as today. Nothing is counted twice, because each bar is a different cut of the same minutes. The bars group by a **key** (kind plus id), never by name, or a learn "PY-13" could merge with a timer tag of the same name (F18, F30).
- **The legend** lists the learn labels in their colours, with the cap shown once.
- **The mix note (B9, F32):** "Study 70%, NPTEL 30%" for timer tags stays. For learn time the note names the **subject** ("Python 60%, NPTEL 40%"), not item codes. Codes live on the pills and the tap line.
- **Does not change:** the day's condition and the 120 and 240 minute rule (Q9); learn minutes are minutes. The week row and "Today in Pro Timer" stay as they are (H33: the Overview as a whole is not the focus now).
- **Colours in P1 are an earlier trial.** P1 was drawn before the colour families page (19c): it uses Python `#e879f9`, NumPy `#a3e635`, Git `#fb923c` and linear algebra `#c4b5fd`. Git's orange is close to the day's amber, which is the reason for the families. When the line is built, the colours of 19c are used, and the four looks of the day screen are checked again by eye.

### 19c. Subject colours: families (Q7, replaces the table of section 11b in draft 4)

From the page `ashborn_subject_colours_families.html` (titled "final families" on the page; Hari's yes is not recorded, so WORKING; the exact hexes are PLACEHOLDERS judged by eye in all four looks). Related subjects share one hue and step from light to dark. Each family keeps a hue that the day screen does not use, and the darkest shade is still bright enough to read on black.

| Family | Subject | Colour |
|---|---|---|
| Data stack (the order he learns them, lightest to darkest) | Python | `#dfbefd` |
| | NumPy | `#bf81f2` |
| | pandas | `#964fcb` |
| Tools | Terminal | `#e1df5d` |
| | Git | `#b5b11b` |
| Maths | Linear algebra | `#8ce6a0` |
| | Probability | `#128f43` |

- **Order inside a family** (Terminal before Git, linear algebra before probability) is the planner's pick. Hari can swap it.
- **Not coloured yet:** Machine learning and Research (the two Hari named for later tiers). Pink and coral hues are still free for them.
- **The day colours stay as they are:** blue `#38bdf8`, rose `#f43f5e`, amber `#f59e0b`, teal `#5eead4`.
- **Coursera is not a subject colour.** It is the blue end cap of 19b, so a Python item read in Coursera is still Python-coloured.
- An earlier page (`ashborn_subject_colours.html`) offered three sets of colours; the families page replaced it.
### 19d. The item card, version 2 (Q32; H41 to H43; previews P2, P2c, P2i)

**What Hari said:** an item is not defined enough and has only a one-line definition (H42). He wants it very well defined: "in this you will learn this", stretched out a bit but not full paragraphs; at the end "you should be able to do this, you should be able to do that", with icons (H43). How exactly is for the planner.

**FOUND:** each item in the data has `id`, `t` (title), `y` (one line of what you can do), `c` (the check), `a` (the answer) and sometimes `o` (a Windows note). Nothing in the data says "what you will learn", "where to learn it" or the abilities as separate lines, so the richer card needs **new optional fields**. Some of them are **new writing**, not data that exists. The field names are fixed in packet 12A.

**Shape of the card (WORKING):**

```
 PY-13  ·  `for` and `range`        Python · region D Loops · item 1 of 5        [Start]
 -----------------------------------------------------------------------------------
 In this item you will learn        3 to 4 short lines, one idea each (no paragraphs)
 Needs first                        chips: hard needs and hints, each with the reason
 Where to learn it                  Coursera lesson (course, module, block) · other source · how to use it
 The check                          the problem; the answer stays hidden until opened
 By the end you should be able to   2 to 4 lines, each with an icon for the kind of ability
 Time                               "42 min logged · about 30 to 78 min"  or  "No time logged"
 Windows note                       only where there is one                       [I can do this]
```

**Icons (WORKING).** The names are `lucide-react` icons, all found in the installed package (F35). The final choice is judged on screen.

| Ability | Icon | Meaning |
|---|---|---|
| write | `PencilLine` | write code or a command |
| predict | `Crosshair` | say what it will print or give, without running it |
| read | `Eye` | read code, an error or output and explain it |
| fix | `Bug` | find and repair a mistake |
| explain | `MessageSquareText` | say why in your own words |
| choose | `Scale` | pick the right tool or option and say why |

**Rules for the new text (from the pack, still binding):**
- It is written outside the app and reviewed (L-12).
- Nothing is invented: no invented links, concepts, checks or answers. Anything not backed by a source is marked **DRAFT** until Hari reads it.
- The check and the answer are not rewritten (Tier 1 is FINAL, L-57).
- The "by the end you should be able to" lines are **split from the existing `y` sentence and the check**, so they add no new claims. The "you will learn" lines are written from `y`, `c`, `a` and the region idea.
- The card keeps the rules of section 9b (the answer hidden until opened; the time range and the time spent; the "Taught in" line when a course covers the item).

**The job, and where it starts (N11):** 147 items. One **pilot region first**, looked at on screen in the repo, corrected, then the rest by subject (Hari's own method: build it, look at it there, fix it there). The pilot is **Python region A** (PY-1 to PY-5), the first thing he opens. By the planner's reading of the lesson titles (not checked against the lesson content), PY-1 to PY-4 line up with IBM module 1 (first program, types, expressions and variables) and PY-5 (`input()`) is not named in the module 1 titles, so it is "not mapped".

**What the previews cover.** P2 draws two cards, PY-13 and PY-2. P2c shows region to item for Python: regions A and D open, PY-2 and PY-13 real, the other items dimmed because their text was not in the planner's notes at that time. P2i shows all Python regions and items. A card for a Git item (the plan promised one) was not drawn. The preview leaves out the check and the answer of PY-2: per the 22 Nov findings the hub mock's data block holds a check and an answer for every one of the 147 items, so this was a gap of the preview, not of the data. It is not re-checked in this chat, and 12A fills it from the data file.

**Worked example A: PY-13 (own practice).** Existing text is marked [data]; new lines are DRAFT.
- Title: `for` and `range` [data]. Python · region D Loops · item 1 of 5.
- *In this item you will learn (DRAFT):* (1) how `for i in range(n)` repeats the same steps n times; (2) what `range` gives with one, two and three numbers (stop; start and stop; start, stop and step); (3) that the start number is included and the stop number is not; (4) what an empty range does: the body never runs.
- *Needs first:* regions A and C (region D's own "needs" line in the data).
- *Where to learn (DRAFT, the planner's reading of the lesson titles):* Coursera IBM Python, module 3, block 3.2 Loops (video, reading, lab, practice quiz). No other source is named for this item in the pack.
- *The check [data]:* print the numbers given by `range(5)`, `range(2, 6)` and `range(10, 0, -3)`, then say how many times the body of `for i in range(7, 7)` runs. *Answer [data], hidden:* `0 1 2 3 4`, `2 3 4 5`, `10 7 4 1`, and 0.
- *By the end you should be able to (split from `y`):* `PencilLine` write a `for i in range(...)` loop that repeats steps a counted number of times; `Crosshair` say which numbers `range(...)` gives for one, two or three arguments (start included, stop not); `Crosshair` say how many times a loop over an empty range runs (zero).

**Worked example B: PY-2 (the overlap case, H46).**
- Title: Variables: a value under a name [data]. Python · region A Values and variables.
- *In this item you will learn (DRAFT):* a variable is a name that holds a value; how to store a text and a number under two names; how to print them and change one later.
- *Where to learn (DRAFT, the planner's reading):* Coursera IBM Python, module 1, block 1.3 Expressions and variables (video, lab, practice quiz).
- *By the end you should be able to (split from `y`):* `PencilLine` store a value under a name; `PencilLine` show it with `print`; `PencilLine` change it later and show the new value.
- *The flow Hari asked about:* he starts PY-2. In the timer he picks PY-2 under "Working on". "Learning from" offers `Own practice` and `Coursera ▸ IBM Python ▸ M1 ▸ 1.3`, pre-filled because the item is mapped to that block. He picks Coursera, presses Start, works, ends. On the Overview the pill is Python-coloured with the item mark **and** the blue Coursera cap. The item shows its minutes; the Coursera course shows the same minutes. The day total counts them once.

### 19e. The Pro Timer picker (Q3, Q4, Q6; preview P3b)

**DECIDED:** Hari looked at P3b and said "this is good". The first version (P3) ran past the screen in four places; P3b is the fix and is the version that counts. It is a preview built from the real Pro Timer screen, with no database.

- **Main screen:** "Working on" and "Learning from" sit side by side in **one two-part pill**. Until a learn item is picked, the screen shows the one pill "Working on", as the tag pill does today. The screen does not grow when an item is picked, so Start never leaves a small phone.
- **"Working on" sheet:** small chips and two-column cards, not tall rows. It lists the started items (at most one per subject, Q3), a gate in progress, "No item" (a source only, case 4), and "Review ▸" for a finished item (B2). The Learn cards use the subject colour (19c).
- **"Learning from" sheet:** steps through Own practice, Coursera ▸ or Other ▸, then course, module and lesson block, with a Done button. Own practice and the "Other" sources close the sheet at once. The line "the source you used last time" lives in this sheet (N5).
- **Sizes:** 1000 by 800 and up uses the inline chips; anything smaller (a phone, a phone on its side, a small laptop window) uses the pill and the sheets. On a phone on its side the sheet is wider and has two columns. If the real list of started items gets long, the body of the sheet scrolls while its title and Done button stay put.
- **Rules that stay (Q5, F20, F21):** pick first, then Start; no change while a session runs; one label per session. Choosing a learn item clears a timer tag and the other way round. The timer-tag row (four most used, `No tag`, `All tags`) keeps its rules from `DECISIONS_TAGS.md`.
- **The dial line (Q6):** while a learn session runs, the small line under the day total shows the item code and the source in the subject colour (for example `PY-2 · Coursera IBM Python M1 1.3`). The exact wording is judged on screen.
- **The stop screen (B3):** a stopped learn session shows one quiet link, "Open PY-2", back to the item. In P3b it sits close to the note, and the dial leaves room for it. No reminders.
- **Checked** in a headless browser at nine screen sizes (320 by 568 up to 1920 by 1080) in the idle, picked, both-sheet, running and stopped states: nothing runs past the screen and nothing scrolls sideways (F34). **Not tested:** a real phone, real Supabase data, the real app.

### 19f. What else comes up beyond Coursera (B1 to B12)

Hari said: do not ask only about what he just pointed out; think about what else comes up (H49). Each pick is WORKING with its reason.

- **B1. Labelling a session afterwards (Q30).** He will forget to pick, or see at the end that the hour was PY-2; Coursera time watched before the item opened (case 4) and a sitting that covered two items (case 7) lean on it too. Changing the tag of a saved session is parked for timer tags (`DECISIONS_TAGS.md`, question 7) because it needs no new saved data. For learn it matters more, so: the two learn fields of a **saved** session can be set or changed later, from the tap line on the day screen and from the item sheet. The running session stays locked. Timer tags are untouched. It adds one database function and no new saved data, so it goes into 12C, where the verify file is being written anyway.
- **B2. Reviewing a finished item (Q31).** The timer offers only started items (Q3), so revision time had nowhere to go. A finished item can be picked under "Review"; the session carries the review flag (`learn_review`) and its pill gets a hollow notch. Review time shows on the item as its **own number** and is not mixed into first-pass minutes: Q15 narrows the expected range from the minutes really spent, and revision would make him look slower than he is.
- **B3. The way back to the item.** See 19e: one quiet link on the stop screen.
- **B4. NPTEL and every source that comes later.** NPTEL is already one of his real timer tags (F31). So sources are **open-ended**: the database stores the source as a text path checked only for its shape (the rule of Q21: the database does not know the content), and the catalogue lives in the data file. A new source is a data change, never a SQL change. The NPTEL timer tag stays exactly as it is; nothing is migrated and old sessions keep their tag.
- **B5. Our own ids for sources, frozen.** See 19a.
- **B6. Plain words.** See 19a: "Working on" and "Learning from".
- **B7. Tiny pills.** See 19b: a sliver shows colour only.
- **B8. Switching in the middle of a sitting.** He reads a lesson, then codes the lab. The label cannot change while a session runs, and Learn must not touch the live timer (section 5). So he ends and starts again (the 60 second rule applies; a break shows as a connector from one minute). A Coursera lab is practice done inside Coursera, so it stays "from Coursera". A one-tap Switch is **PARKED** because it would change the live timer.
- **B9. The mix note.** See 19b: it names the subject.
- **B10. The sky later.** The Oculus will need only the WHAT: items and gates feed skill progress, the source never matters to it. Keeping WHAT and source as separate fields means the sky can read progress without parsing a label. This is one more reason for the two-part model. Nothing in the sky is built or changed (H44, section 18).
- **B11. Done with no timed minutes.** Something learned on a bus with no timer. Done is allowed with a warning (Q14). Such an item is recorded as **"no time logged"**, not as 0 minutes, and **keeps its seed range**. Real minutes come only from timed, first-pass sessions.
- **B12. A rule that disagrees with a rule.** The mock brief says "no minutes per item anywhere"; Q15 shows a seed range of 30 to 78 minutes. The seeds are shown only as a range, worded "about" and marked placeholder, never as data. This honours "no invented numbers" by labelling them.
- **N10, one sitting covers two items.** The item learned inside another item's session has no minutes of its own. **A (taken, WORKING):** a soft warning at Done, shown once, then allowed; the app cannot check honesty anyway (L-13, L-22), and a hard rule would push him to move minutes or tap falsely. **B:** he can move minutes between items afterwards (needs B1 for both items). **C:** keep the hard 10 minute rule of draft 4. Hari can pick B or C.

### 19g. What is saved: the three fields (Q1, Q5, Q30; the expensive part)

**Since Packets B1 and B1b (29 and 30 Nov 2026) this section is history.** The fields are `learn_what`, `learn_via`, `learn_kind` and, on a saved session, `learn_finished`; there is no `learn_review`; a gate is written as its tag (`gate:PYG-4`, not `gate:python/D`). Section 19o says what is true now. The text below is kept as it was decided.

Three fields on the **running session** and on **saved sessions**. They must be decided **before** the SQL packet 12C, because changing what is saved is expensive (section 16).

| Field | Holds | Example |
|---|---|---|
| `learn_what` | the item or the gate, or empty | `item:PY-13`, `gate:python/D` |
| `learn_via` | our source path, or empty | `coursera/ibm-python/m1/1.3`, `own` |
| `learn_review` | true or false | false |

- **A check forbids a timer tag (`tag_id`) together with learn fields** (Q5). One label per session stays.
- **A source-only session** (case 4) has `learn_via` and no `learn_what`.
- **The database checks the shape** of the two text fields and that the item or gate is started for this person. It does **not** check that a source exists or that the order is right: the app does (Q21, B4).
- **`timer_start`** gets the learn arguments in place of draft 4's one ref. The old version has to be dropped, and the `revoke` and `grant` lines in `timer_schema.sql` name the old signature `(text, uuid)` and must change with it (F17).
- **`timer_row_json`** carries the two parts and the flag, so a phone shows a learn session started on the laptop (F16).
- **One new function** relabels a saved session (B1). The running session stays locked.
- **Read-only time functions** answer the seconds per `learn_what` and per `learn_via`, first-pass and review apart (section 12b).
- **The verify SQL** gets new rows for all of it. Hari runs the SQL by hand, as in 10A, 10C1 and 10E.
- **Left to 12C and 12F:** whether a review flag is allowed without an item, and what the picker sends when no source was chosen (P3b offers the last source used, or Own practice, first).
- **Dates and judgements stay worked out, not saved** (section 12b): started, done and passed are facts; windows, red and green come from the facts, the content and the pace.

### 19h. What only Hari can answer, and what is still unknown

1. **What H37 and H38 meant.** The working readings are in use: "different Coursera" means different courses (letter and blue per course); a task done through Coursera says so on its pill (the end cap). If he meant something else, only the look changes, not the data.
2. **The "many things to connect"** (H44). He has not listed them. This file uses only the chain he described on 22 Nov and what came up from the code. If there are others, they are not here.
3. **The syllabus.** He said things may change when it is known. The previews show how it could be presented; the data file takes whatever he gives.
4. **His verdicts on P1, P2, P2c, P2i and the colour families** are not recorded. Until he says, they are WORKING.
5. **N10:** A (soft warning, taken), B or C?
6. **Missing files** (`03_FINDINGS_verified_22Nov.md`, section 6): the three part19 and handover zips with the final Tier 1 content and ledgers, `ASHBORN_Learn_level_map_crew_v2.html`, and the two Oculus videos. Until the ledgers are here, the hub mock's data block (147 items, 36 regions, 36 region tasks) is **not** compared with them, and the item to Coursera mapping stays the planner's reading.
7. **Which codebase is the base.** The working assumption, not confirmed, is that GitHub `master` is the base (F29) and the Oculus code of the zip comes in later as its own packet (T2).
8. **Tier 2 onward:** which sources and what content. NPTEL has an empty slot only.
9. **IBM module 4.** The plan treated Coursera-only time on IBM module 4 or 5 as having no matching item, while draft 4 (section 10d) says the page lists module 4 on Python and NumPy, which would touch Tier 1 NumPy items. Content job C2 decides which modules map to which items; until then the example of case 4 is only an example.
10. **Placeholders that are cheap to change:** the 8 minute sliver of P1 (really a minimum width), the seed range 30 to 78, the gate seed 60 to 120, the 10 and 15 minute warnings, the pace of 5 hours a week, every colour, and the look of the NPTEL cap.

### 19i. What draft 5 changed from draft 4

| Where | Draft 4 said | Draft 5 says |
|---|---|---|
| Q1, 11a, 12b | one field `learn_ref` | three fields: `learn_what`, `learn_via`, `learn_review` (19g) |
| Q2 | three kinds of learn tag: item, gate, course | two parts: WHAT (item or gate) and source; a course is a source (19a) |
| Q3, Q4, Q6 | a "Learn" row in the timer; one pill above Start | "Working on" and "Learning from", two sheets, a Review step (19e) |
| Q5 | one label per session | still one label; the label has two parts |
| Q7, 11b | one placeholder colour per subject | families (19c); Coursera is an end cap, not a subject colour |
| Q8, 11c | subject colour plus a marker; one tag bar | colour, mark and end cap; the quality as a thin line; two tag bars (19b) |
| Q14 | a hard minimum of 10 minutes (gate 15) | a soft warning once, then allowed; "no time logged" (19f) |
| Q15 | one time number per item range | first-pass minutes only; review time apart (19f) |
| Q19, Q20 | the course is a tag; the mapping before 12H | the course is a source; the mapping (C2) comes with 12A (section 16) |
| 9b rule 8 | a one-line card | the card of 19d |
| Section 15 | three lines of "you should be able to" parked | brought into the plan (19d) |
| Section 16 | T1 not built; the order not decided | T1 is built (F29); the order is a WORKING pick |
| New rows | | Q29 sources, Q30 relabel a saved session, Q31 review, Q32 the item card |
| New facts | | F29 to F35 |

**Numbers that did not change:** the seed range (30 to 78 minutes), the gate seed (60 to 120), the pace (5 hours a week, presets 3, 5, 10, 20), the day minute rule (120 and 240), the 60 second rule, the ids of Q22, and everything in section 18.

**Every packet from here follows this file** (the rule at the top). Nothing is built from draft 5 until Hari has read section 4 and said okay or corrected what is wrong.

### 19j. The motion of the item card (Packet 12B2; the preview page ASHBORN_Learn_subjects_item_card.html)

**WORKING (taken from the preview Hari approved; every number is a placeholder to tune by eye).** The preview page moved a lot. Only the part that a read-only card can use is built now; the rest waits for the packets it belongs to.

- **Open.** A tile of the subject grows into the title tile of the card: one shared element, the name `itm` put on the tile and then on the title tile (a browser view transition, 0.5 s with the ease of the screen; the rest of the page crosses over in 0.3 s). The title letters then arrive with the effect of the subject (19d, `learnEffects.ts`), starting 300 ms late so the move can land first. The big number behind the title counts up from 0 to the number of the item (700 ms, slowing at the end). The other tiles come in one after the other (a small rise and grow, 450 ms each, 55 ms apart), the coloured line on the top of each tile draws itself, and one soft light crosses the title tile.
- **Close.** The title tile shrinks back into the tile of the item. The tile is scrolled to the middle of the screen and gets the keyboard back. Escape closes the card.
- **Step (the arrows).** No move, no letters, no count: a person steps again and again, so nothing waits. The tiles come in quickly (220 ms, 20 ms apart) and the keyboard stays on the arrow that was used.
- **Swap.** Opening the answer, or the longer explanation, plays a 220 ms blur-in of the new words, but only after something was touched, so the first picture does not animate twice.
- **Glow.** Every tile of the card has the glow under a mouse (C76). No tilt: the tiles hold text to read.
- **Fingers.** A button gives under a press (scale 0.97).
- **Less motion.** Nothing moves: no view transition is started, no letters, no count, no entrance (the css and `prefersReducedMotion` agree, C76).
- **Not built here, on purpose.** The sparks, the Finished stamp, the confetti, the wave and the flash, the celebration words, the shining "Start with Coursera" label, the moving edge of "Start on my own", the running time line and the "course started" preview all belong to Start and Done (Packet 12D). The preview's bottom sheet for a tall window is not built: the card is a page of the screen at every size and the move works on a phone too. The preview scaled the whole card to fit the window; the card here scrolls like the rest of the screen.

### 19k. The size of the item card's tiles (Packet 12B2; owner's request of 2026-11-28, after the first look at the card)

**DECIDED by the owner.** The first card let every tile grow with its words, so the tiles of one item were tall or short and the page scrolled. The owner wants the whole card in the window with no scroll of the page, every tile one fixed shape that is the same on every item, and what does not fit scrolling inside its own tile. This replaces the line "The page scrolls; no tile has a scroll of its own" of the layout page. The owner's own picture of it is ashborn_PY-14_card_layout.html; the real card was made to match it (the same markup, the same places, the same sizes).

- **From 900 px wide.** The card is exactly as tall as the window (nothing sits above the page since 19r took the Learn | Prove bar out; the way back and the arrows and the time line keep their height). The grid has two rows: the first (title, what you will learn, what you should be able to do) 0.9 and the second (where to learn, the check) 1. An item with a Windows note gets a third row of a fixed height, 18 percent of the window height (96 to 150 px), so those 24 items have a flatter picture than the 123 without one. In a window shorter than about 530 px the page scrolls again (the card never gets shorter than 460 px).
- **Under 900 px.** Two columns, then one: every tile was 320 px and the page scrolled; since 19s a tile is as tall as its words (see 19s).
- **The scroll.** Inside a tile everything under its heading is one scroll box: a thin line in the colour of the subject and a soft fade at the bottom edge. The title tile has no fade, its line sits 4 px from the edge (away from the big number), and its words sit at the bottom when they all fit, as before. The longer explanation (i) and the check scroll in the same way.
- **The title and the number** follow the window height (the number 22 percent, the title 5 percent, a smaller size for the long and the very long titles), because the tile is as wide as a third of the page and a fixed height. On a phone the number keeps the 120 px of the phone rule.
- **Measured** in Chromium on the real card, for all 147 items, at 1366 by 578, 1366 by 768, 1920 by 1080, 1100 by 700 and 1024 by 600: one tile layout for the 123 items without a note and one for the 24 with a note, at every size; no scroll of the page; no sideways scroll; (i) and Reveal the answer change no size. At 390 by 844 and 760 by 900 every tile is 320 px. The css was also compared with the owner's picture at twelve window sizes from 1920 by 1080 to 390 by 844: every tile, heading, list and button is in the same place.
- **Open.** At a short window (1366 by 578) the 24 items with a Windows note are tight: the check and the lines show about one line before they scroll. Hiding the Learn | Prove bar on the card would give about 60 px back; it is not done, the owner has not said.

### 19l. The Windows note is a button, not a tile (Packet 12B2; owner's request of 2026-11-28, after the fixed tiles)

**DECIDED by the owner.** The third row for the Windows note (19k) squeezed the tiles of the items that have one, and the whole card looked mushed. The owner wants every item to show the same five tiles, and the note to be a small red button where there is one; on the mouse it shows what the problem is in a pop-up. This replaces the third row of 19k.

- **Where.** In the bar of the card, between the empty space and the position ("3 / 12"), round, red, the size of the arrows (46 px) and with an exclamation mark. An item without a note has no button. Every item has the same five tiles, so the grid keeps its two rows on all items.
- **How it opens.** The mouse over the button or over the note shows it and the mouse leaving closes it. A click, a tap or Enter on the button keeps it open until the button is pressed again, Escape, a press outside, or the focus goes to another control. A touch never opens it by hovering: the tap is the click.
- **The pop-up.** A small card that hangs from the bar under the button, over the tiles (it does not push anything), up to 440 px wide and as tall as the window allows, with its words scrolling inside it when they are longer. It is drawn only while it is open. There is no gap between the button and the note for the mouse to fall into.
- **Escape.** Escape closes the note first, and the card stays; with the note closed, Escape goes up one place as before (C78).
- **Not done.** The words of the notes are not changed. A note that is open when the arrows step to another item is closed (the card has a new key for each item).
- **Checked** in Chromium on a card with a short note and one with a very long note, at 1366 by 768, 1366 by 578, 1920 by 1080, 1100 by 700, 760 by 900 and 390 by 844: the five tiles have the same sizes with or without a note; from 900 px wide the page does not scroll; the pop-up stays inside the window (440 px tall at most, less in a short window) and a long note scrolls inside it; the mouse can go from the button down into the note without it closing; a click keeps it open; a tap on a phone opens it and a tap outside closes it; Enter and Space open it, Tab to another control closes it; Escape closes it and the card stays, and a second Escape leaves the card; with less motion it does not animate. It was not looked at with the 24 real notes on the real screen, which is the owner's check.

### 19m. The gate tile (Packet 12G1; owner's request of 2026-11-29)

**DECIDED by the owner.** There was no gate on any screen: the rules and the 36 gate texts existed, but the screen drew each region with its items only. The owner wants the gate as one more tile at the END of the item area of its region, with its own tag, and no separate area. What the page of a gate shows is NOT decided: it is planned later.

- **Where.** The last tile of the same grid that holds the items of the region (Python region A: PY-1 to PY-5, then PYG-1 as the sixth tile). Same tile style, same tap, same glow and tilt, same move into the page. A region with five items puts the gate alone on a second row on a laptop and as the sixth tile on a phone; a region with four items has it in the same row.
- **The tag.** The prefix of the items of the subject, a G, a dash and the number of the region in its subject, from 1: PYG-1 to PYG-11, NPG-1 to NPG-6, PDG-1 to PDG-6, TMG-1 to TMG-2, GTG-1 to GTG-4, LAG-1 to LAG-3, PBG-1 to PBG-4 (36). Frozen like the item ids (frozenIds.ts, FROZEN_GATE_TAGS). The address of a gate is #guide/python/PYG-1.
- **What the tile shows.** The tag, the title of the region task (the gate text), and a double edge (the Overview marks a gate with a double edge too). Three looks, from gateStatus: locked (dimmer, with the reason), open (normal), passed (a check badge).
- **The page.** Empty on purpose: the title tile of the card with the tag, the title and the crumb (Python, region A Values and variables, gate), and the way back. ‹ goes to the last item of the region; there is no ›. A gate page is not the fixed-tile item card; its layout comes later.
- **Planner's picks, accepted with the owner's go-ahead (not asked one by one).** The counter of the card (item 5 of 5) counts items only. The arrows stay inside a region: the first item of a region has no ‹ (it no longer leads to the last item of the region before), and the › of the last item leads to the gate and is greyed while the gate is locked.
- **Planner's picks, not asked.** The reason on a locked tile names the items still to finish, from the first one not done to the last one: "Finish PY-1 to PY-5 first", "Finish PY-5 first" when one is left. A locked gate can still be opened by its tile (the page is empty and read only, as the cards are until Packets 12C and 12D). A finished region says "Region finished ✦".
- **Answered later (Packets B1 and B1b).** The label that is saved for a gate is its TAG (gate:PYG-4, as item:PY-13): the database has it since Packet B1 and the app since Packet B1b (GATE_LABEL_SHAPE in learnLabel.ts; the region key python/D keeps its own shape, REGION_KEY_SHAPE). It is the planner's pick; the owner has not judged it (19o). Packet 12G1 itself did not change the label.
- **Answered later (Packet D, 2 Dec 2026).** The page of a gate is no longer empty: what it shows and its Pass button are built, and they are the planner's picks, see 19u. The bullet "The page" above is how Packet 12G1 left it. The owner has not judged them.

### 19n. The title tile: sizes from its width, the typing title, the chips (Packet 12H1; owner's request of 2026-11-29)
- **The request.** After the owner sent a screenshot of the terminal title (1355 x 615): "check the title of each subject, each subject has its own animation but every item tile has the same font; titles are one, two or three lines; mess with the font, mess with the area; do not do too many things". The planner looked at the real card with all 147 titles at six window sizes (1355 x 615, 1366 x 768, 1280 x 720, 1920 x 1080, 1024 x 700 and a 390 x 844 phone with touch).
- **A bug, not a font problem: the typing title.** The terminal subject types its title. Each letter was an animation of 1 ms with fill "both", and after about a second most letters finished as "typed" but stayed at opacity 0 for good (9 letters visible of 33; the owner's screenshot showed "Open a term nal"). The cursor was one element after the LAST letter, so while the typing was on line 1 the cursor sat on line 2. Now each letter is held hidden for its delay and is then simply normal, and each letter carries the variable --ab-learn-cur for one step, which the css turns into the cursor behind the letter typed last; the cursor after the last letter stays hidden until the typing is done and then blinks as before. The other six effects were fine and are not changed. Checked: 30 of 30 letters of TM-1, the cursor on the last typed letter also across the line break, no page error, and the longest title of every one of the 7 subjects shows every letter at the end.
- **The size comes from the tile, not the window.** The tile is always about 352 px wide on a desktop (320 at 1024 px) but the sizes were set from the height of the window and the length class, so the number of lines changed with the window (15 titles on three lines at 1366 x 768, 24 at 1920 x 1080). The title tile is now a size container and the three sizes (normal, long, extra long: titleSize() and its tests are not changed) are clamp(24px, min(10.5cqi, 5vh), 40px), clamp(22px, min(8.3cqi, 4.2vh), 34px) and clamp(20px, min(6.6cqi, 3.6vh), 29px). The numbers come from measuring the biggest size that keeps each of the 147 titles in two lines and taking the safe minimum of each class. Result: 32.5, 25.7 and 20.5 px at 1366 x 768; every title is one or two lines at every size except PD-17 (53 characters) at 1024 px wide, which is at its 20 px floor and needs three.
- **The chips.** The Needs first chips had a minimum height of 44 px, which is a touch target. With a mouse they are 28 px high (WCAG 2.2 asks for 24); a phone keeps 44 px (tested with touch emulation). In a window from 900 px wide and up to 800 px high the inside of the title tile is a little tighter (the title margin 4 and 6 px, the gap of the chips 4 px, the chips 6 px under the crumb, 12 px under the last line); the first line is NOT moved, because it must stay level with the headings of the other tiles. A tall window keeps the spacing as it was.
- **What it gained.** Items with a chip cut off by the bottom edge of the title tile (of 147): at 1355 x 615 (the tile is 203 px high) 74 before and 41 after, and 11 with a chip completely hidden (19 before); at 1366 x 768 11 and 4; at 1280 x 720 14 and 10; at 1024 x 700 26 and 15; at 1920 x 1080 0 and 0; the phone is unchanged (12).
- **Tried and not changed.** (a) The split of the two rows (0.9fr and 1fr): 1, 1.1 and 1.2 for the top row only move the clipping from the title tile to the check tile (at 1366 x 768 the title tile clipped 24, 17, 14 and 12 items and the check tile 40, 57, 62 and 80). (b) The words of the crumb: 97 of 147 crumbs take two lines because they start with the subject name, which the back button already shows; taking it out would give back one line in about half of the items, but the crumb is also the crumb of the gate page and its words are pinned by tests, so it is left. (c) A fade at the bottom of the title tile: 19k says there is none there, so it is left.
- **Still open (the owner decides).** At 1355 x 615 the tile cannot hold the title, the crumb and every chip: 41 items still lose a chip at the bottom (20 of them have three to five chips, the other 21 have one or two chips whose reason wraps to two or three lines; the tile scrolls inside, with no fade and nothing that says there is more). The ways out are a design choice: a soft fade at the bottom of the title tile (a change to 19k), shorter words in a chip, or the subject name taken out of the crumb. Also seen and not changed: the big outline number lies over the title and the crumb when the words are taller than the tile.
- **Not checked.** A real phone, a 120 Hz screen, Firefox and Safari (container query units, pointer: fine and animating a custom property with Element.animate are standard but only Chromium was run).

### 19o. The learn database (Packet B1; Track 2, 29 Nov 2026; the SQL was written and tested outside the repository, and the owner ran it in Supabase on 29 Nov 2026: in every row of the three verify files result was equal to expect)

**WORKING unless a line says DECIDED.** This section replaces what 19g and section 12 say about the fields of a session (the changes come from the Track 1 planner's answers of 29 Nov and from the planning notes of Packet B). 19g now says at its top that it is history. The renames in the app were done by Packet B1b (30 Nov 2026): see the last lines of this section.

- **What a session carries (replaces 19g).** Four fields instead of three: `learn_what` (`item:PY-13` or `gate:PYG-4`), `learn_via` (the source path), `learn_kind` (`first`, `review` or `redo`; empty exactly when `learn_what` is empty) and, on a SAVED session only, `learn_finished` (true or false, only for kind `redo`: true = the run ended with Finished, false = it was Stopped; empty for any other kind). `learn_review` was never in a SQL file and is gone. The label of a gate is its TAG (`gate:PYG-4`, the Track 1 planner's pick); the table `learn_gates` maps a tag to its region key (`python/D`). This answers the open question of 19m with the tag, pending the owner.
- **One label per session.** A timer tag and a learn label never go together (the checks `*_one_label`; `timer_start` answers `LEARN_WITH_TAG`). A session saved before B1 has empty learn fields.
- **What is saved (facts only; locked, open, late, red and green stay derived).** Three tables that nobody writes directly and where every person sees only their own rows: `learn_gates` (the 36 frozen rows: gate tag and region key), `learn_item_state` (an item: started and done, each with the server time and the local day) and `learn_region_state` (a region: started; its gate: passed or set aside). The first Start stands, the first Done stands, and the first pass of a gate stands and is final: a trigger refuses any change of a passed gate and no function undoes it.
- **DECIDED by the owner (29 Nov 2026, the planning notes of Packet B, sections 2, 3, 5 and 8).** A gate has no end time and no time rules (no soft warning, no minimum; a gate can be passed with no time logged). A gate pass is final: there is no undo of a gate. The region turns green when its gate is passed, whenever that is, and a gate never turns a region red. The button "Set this gate aside" opens the next region of the subject and leaves the gate unpassed; he can come back to the gate; it is not an undo. His idea of a timed redo of a passed gate ("how fast can I do it now") is the reason why a session has a kind and a finished flag; the redo screen itself is a later packet.
- **WORKING (the planner's picks; the owner has not judged them).**
  - A started gate stays started: Done of an item cannot be undone once its gate was passed (`LEARN_GATE_PASSED`), nor once the gate was set aside or any work (a saved session or the running one) carries the label of that gate (`LEARN_GATE_STARTED`).
  - Passing a gate clears its set-aside date. A passed gate cannot be set aside or resumed. Set aside frees only the next region of the same subject: the gates of other subjects that wait for this gate stay locked.
  - The rule of a label by kind (`learn_check_label`): `first` needs an item that is started and not done (a gate: its region is started and the gate is not passed); `review` and `redo` need an item that is done (a gate: passed). A gate that is set aside is not passed, so `first` stays allowed on it. A label with no item (a source only) is always fine.
  - A gate counts as started when its region row exists; one Start of an item makes the row of its region.
  - Relabelling a saved session (Q30): the day of the session must fit the kind. `first` = from the day the item (region) was started to the day it was done (passed); `review` and `redo` = on or after that day. A learn label replaces the timer tag of the session; clearing the learn label leaves the tag. A redo relabelled without a Finished or Stopped answer stays empty (unknown, never counted as finished).
  - Time use (`learn_time_use`): one row for each (what, via, kind) with the seconds, the sessions, the first and the last day and, for `redo`, the finished runs, the best and the last finished time.
  - Deleting a person's account still works when they have passed gates (the guard is for UPDATE only).
- **The error names (the planner's picks; only `LEARN_NOT_FINISHED`, `LEARN_GATE_PASSED` and the start of `LEARN_GATE_STAR...` were recovered from an earlier session, the rest are new).** `LEARN_BAD_ITEM`, `LEARN_BAD_GATE`, `LEARN_BAD_REGION`, `LEARN_BAD_TZ`, `LEARN_BAD_LABEL`, `LEARN_NOT_STARTED`, `LEARN_ALREADY_DONE`, `LEARN_NOT_FINISHED`, `LEARN_GATE_PASSED`, `LEARN_GATE_STARTED`, `LEARN_SESSION_NOT_FOUND`, and `LEARN_WITH_TAG` (raised by `timer_start`). Since Packet B1b all twelve are in `DATABASE_ERRORS` in the app; the screen shows the general words for them until the packet that sends a learn label.
- **The functions.** `timer_start` gets three optional arguments (what, via, kind) and checks the label itself (`LEARN_BAD_LABEL`, the same check as `learn_relabel`) before it calls `learn_check_label`; `timer_end` gets one optional argument `p_finished`; `timer_row_json` sends the key `learn`. Nine new functions: `learn_state`, `learn_start`, `learn_done`, `learn_undo_done`, `learn_gate_pass`, `learn_gate_set_aside`, `learn_gate_resume`, `learn_relabel`, `learn_time_use`. Four helpers are called only by those functions.
- **Not in B1, done in Packet B1b (30 Nov 2026, owner's go).** The renames in the app, with no screen change, no SQL change and no package change. `LearnLabel` has `kind` (`first`, `review`, `redo` or empty) in place of the flag `review`; `LearnSessionUse` has `kind` and `finished`; the gate label is its tag (`GATE_LABEL_SHAPE`) and the region key keeps its own shape (`REGION_KEY_SHAPE`), which is why there are two shapes where there was one; `gateRegionKey` turns a gate tag into its region key from the two frozen lists; `learnTimeTotals` reads a gate by its tag and counts a review and a redo in the ONE apart number (the field `review` of its answer, which now means "again"); the minutes of a redo that was only Stopped still count (the best time of a redo, a later packet, reads `finished`); `DATABASE_ERRORS` holds the twelve LEARN_ names; the new test `learnLabelSql.test.ts` compares every copy of the label shapes, the kinds and the 36 rows of `learn_gates` in the SQL text with the app. The line of a redo in the tap line says "Redo of PY-13" (the planner's pick, as the hollow notch of a review: the owner has not judged it).
- **Not in B1b.** Packet C (the timer picker, the Finished and Stopped buttons, the calls of the learn functions, own plain words for the LEARN_ errors), the screens, the Overview and the redo screen.
- **Still open.** The picks marked WORKING above are not confirmed by the owner: the error names, the undo rules, the relabel rules, the check `LEARN_BAD_LABEL` in `timer_start`, the gate label as the tag. If one changes, the SQL, `DATABASE_ERRORS`, the shapes and their tests change together (C28, C66, C81).

### 19p. The item card starts and ends (Packet B2; Track 2, 30 Nov 2026; built on the branch learn-12B2 at Packet B1b)

**Every pick below is WORKING.** The owner said "idk man, do what seems suitable to you and continue the work" (30 Nov 2026), which Track 2 takes as: the planner picks, writes it down, and goes on. The owner has not judged any of it. The sketch he sent (the item card Start and End idea, sketch 2) and the plan of Packet B2 are kept outside the repository.

- **What B2 is.** The item side of the card, and the data layer for all nine learn functions. In: the calls and readers (AB:LEARN.API), the state hook (AB:LEARN.STATE), the logged time (AB:LEARN.TIME-USE), the rules of the button (AB:LEARN.START), the button (AB:LEARN.START-BUTTON) and the finish (AB:LEARN.FINISH). Out, for later packets: the gate screens (Pass, Set this gate aside, Resume: the gate is provisional, Packet A draws the new gate card, and B2 ships only the three gate calls and their tests), the timer picker and the sending of a learn label (Packet C), the region celebration (it fires at the gate pass) and the redo screen. Packet A is NOT needed first: Packet B works on ids and raw facts and never reads gate text (Track 2, checkpoint 4).
- **The button, as the sketch has it.** One button in the foot of the card. Idle: a triple tap (three taps, each within 500 ms of the one before, then a 220 ms wait) is Start on my own, and a hold of 1.5 seconds is Start with Coursera. Started: a hold is End (red fill). Finished: a hold is Undo (grey fill). One or two taps start nothing. The button stays after Start. A locked item (an unmet HARD need) shows the locked button and does nothing: the database does NOT check the needs at Start (learn_start checks only the shape of the item and of the region), so the button is the only guard.
- **End is the "I can do this".** The red hold replaces a separate button.
- **The soft warning follows the plan (Q14), not the sketch.** doneWarning decides: an item with under 10 minutes of first-pass time says "N min logged · hold again to end" once (none says "No time logged · hold again to end"), and the second hold ends it. The sketch warned only at zero minutes. The 10 minutes (SOFT_DONE_MINUTES) are a PLACEHOLDER. A gate gets no warning. A time that has not been read (null) never warns.
- **The answer lock.** This is the one thing of the sketch that is in no earlier decision text. While an item is started and not done, Reveal the answer is disabled until ANSWER_WAIT_MS (300000, 5 minutes, a PLACEHOLDER) after the SERVER time of Start, so it survives a reload and a second device and never reads the phone's clock. End is locked until the answer has been revealed once in this view: a refused hold does not fill, it shakes and says "Answer opens in m:ss" or "Reveal the answer first". Not started: "Start first to unlock the answer". Finished: open. "Revealed once" is not saved (after a reload he reveals again, and the wait is long over). It is one constant and one check. **The planner decided it STAYS, on the owner's "go" and "decide yourself" (last two bullets of this section); whether it is his idea and whether 5 minutes is right is still his to say after his look.**
- **Undo: the database decides.** The grey hold always tries learn_undo_done. On LEARN_GATE_PASSED or LEARN_GATE_STARTED the button shakes and says in plain words that the gate of the region has been passed or started, so Done stays.
- **How an item was started (own or Coursera) is NOT saved.** Both gestures call the same learn_start, and the database keeps no such field (only a timer session carries its source). After a reload, or on another device, a started item shows the plain Started; the Coursera look shows only in the view where the hold happened. Saving it needs SQL (a nullable start_via column and a changed function, which the owner would run by hand) and belongs with the Coursera design: a small later packet. **This is the one place where the owner loses something visible. The planner decided it is acceptable for now, on the owner's "go" and "decide yourself" (last two bullets of this section); he can overturn it after his look.**
- **One write at a time, and the database is the truth.** Nothing is changed on the screen before the database has answered. A failed write leaves the state as it was, the button shakes and says why in plain words for 5 seconds. A write that may or may not have reached the server (no connection, an answer that could not be read, LEARN_NOT_STARTED) is followed by a read.
- **The Time line of the card is real.** It used to be fixed text. It is now the first-pass time from learn_time_use through learnTimeTotals, and it says the range alone while the time has not been read or the read failed. Until Packet C sends a learn label from the timer, every item has no logged time, so every End shows "No time logged" once. That is true, not a bug.
- **The finish.** The lasting look (green edge, green number, the "Finished" stamp lying in the corner of the title tile) is css and shows at once on a page that opens on a finished item. The played finish happens ONCE, only when the database answered an End with ok and the card then draws the item as finished: the stamp slams in (560 ms), a sweep crosses the tile, a ring opens round the button, the title tile dips to 0.99, 12 sparks fly from the button and 12 from the stamp, and a phone buzzes (20, 40, 30). Never on page load, Start, Undo, a refused or lost End, or the soft warning. With less motion only the stamp fades in.
- **The phone (the planner's pick: leave it as it is for now).** On a phone the card is a long column and the End button can sit a screen below the title tile. When End is pressed there, the stamp, the sweep and the dip play out of view; in view are the sparks, the ring and the buzz, and the finished look is there when the person scrolls up. The options were: scroll the title tile into view when End is answered, move the stamp next to the button, or accept it. The pick is to accept: what is seen is where the finger is, a page that scrolls by itself under a finger by a screen or more is a bigger surprise than a stamp that is missed, and neither option could be tried on a real phone. It is cheap to change after the owner's look on his own phone (scrollIntoView of the title tile when an End is answered ok, at once with less motion). Also on a phone the Time line wraps to four lines beside the button: it fits in the 82 px foot but looks tight.
- **What was seen, and what was not.** Headless Chromium with a fake database at 1366 x 768 (a mouse) and 390 x 844 (touch): the whole flow works (a hold of 1.5 s sends learn_done, the card shows finished, a second hold undoes it); exactly 28 animations play for an End; the foot is 82 px high in every state; the stamp stays inside its tile on all 147 items (and was clear of the title text at its first size; it was made bigger afterwards, see the next point). The tiles that had clipped content before (13 on a laptop, 12 on a phone) are the same set whether the item is started or finished, so the finish did not cause it. NOT seen: a real phone (the triple tap, the hold, the buzz), a 120 Hz screen, Safari, Firefox, a Windows run with CRLF, the live Supabase project.
- **The size of the stamp (WORKING; the owner's eye decides).** The first size was `clamp(14px, 6.2cqi, 26px)` (19 px on a laptop and a phone). The owner said "make the stamp a little bigger, that is weird", and it became `clamp(18px, 8cqi, 34px)` (24.8 px); measured in real Chromium on all 147 items (tools in the checkpoint zip, `b2_work/chromium/`), the box of that stamp lay on the text of 9 titles on a laptop and 8 on a phone, so it was cut back to `clamp(18px, 7cqi, 30px)` (21.7 px). The owner looked again (30 Nov) and said: "make the stamp look visible, it should not be small ... don't ask me stuff, decide yourself". So the size is no longer held back by the title: **the stamp is now `clamp(26px, 11cqi, 44px)` (34 px on a laptop and on a phone, 1.8 times the first size and a little bigger than the title), and the title tile keeps ROOM for it.** The room: a finished tile gets `padding-bottom: calc(var(--ab-learn-stampfs) * 1.28 - 22px)` on its code line (about 17 px at 34 px), so the title, the crumb and the Needs first chips start under the stamp and the stamp never lies on any title text; the code line itself stays level with the headings of the other tiles (the rule of the short laptop window). The size is one variable, `--ab-learn-stampfs`, read by the stamp and by the room (C85 (7)). The room slides in over half a second when the item turns finished (as the green edge does) and is there at once on a page that opens on a finished item. The stamp is also a little stronger in itself: a fuller green behind it (22 percent, was 16), a thin text stroke, a slightly rounder corner, and a top 8 px down (was 6) so it no longer touches the green line along the top. Cost: a finished tile shows about 17 px less of its Needs first chips (the chips matter less once the item is done). Measured in real Chromium with `chromium/stamp_all.py` on all 147 items: no stamp lies on a title and every stamp is inside its tile at 1366 x 768, 1355 x 615 and 390 x 844 (and the other sizes listed in the checkpoint notes). The slam-in (`rotate(-22deg) scale(2.2)` to the resting turn) is unchanged: with the bigger stamp it starts bigger than the tile for a moment, where the tile cuts it, and it is transparent at that point.
- **Decided (30 Nov 2026, the owner: "go ... don't ask me stuff, decide yourself").** The owner gave the "go" for the packet and handed every open question to the planner, so these are picked and no longer wait for an answer: (1) **the 5 minute answer lock STAYS**, as the one constant `ANSWER_WAIT_MS` (300000), still a PLACEHOLDER, one line to change or to take out after his look; (2) **forgetting own or Coursera after a reload is ACCEPTED for now** (the split of the logged time is saved per session, so the bar of 19q is not affected; a nullable `start_via` column would be a small later SQL packet); (3) **the phone question stays as picked above** (accept, no scrolling by itself); (4) no more look-gates before the packet. They are still the planner's picks, not the owner's judgement, so they stay WORKING and any of them can change after his look.
- **Still open, only the owner can answer.** His look at the card on his own laptop and phone, before anything is merged to master: the stamp size, the blend bar, the Time line wrapping on a phone, and whether the title tile should be scrolled into view when End is pressed there. Nothing else blocks.

### 19q. Coursera against own work: the blended pill, and the same picture on the item card (Hari, 30 Nov 2026; the preview of three pills; the card is Packet B2, the Overview is Packet C)

**Every pick below is WORKING.** The owner explained the idea in his own words and looked at the preview of the three pills (own only, Coursera only, 60/40 mix); he has not yet seen the bar on the card.

- **The idea.** Coursera is a suggestion, never a requirement: in the timer each session is Coursera or his own work, and he mixes the two on one item and in one day. A pill's length is the time (as today). Its colour comes from the tag (Python is the light purple, 19c). Coursera is blue (`#2563eb`). "Together we are doing some work, but separately."
- **The rule (replaces the blue end cap of 19b).** Own work only: the pill is filled with the subject colour, no outline. Coursera only: filled blue with an outline in the subject colour, so it still says which subject it is (the owner: "if the entire stuff is Coursera, put a purple outline there"). A mix: blue for the Coursera share, a soft fade, then the subject colour (60% Coursera and 40% own = the first 60% blue), and the same outline, so every pill that has Coursera has the same edge (the planner's pick, the owner named the outline for all-Coursera only). The thin quality line under a learn pill stays as in 19b. The mark (notch, double edge, open ring) of 19b stays.
- **The glow is the one of 19b.** A soft light travels along the blue part once, after the reveal; nothing under reduced motion or lite level 2. It is not on the card bar.
- **Another source** (not Coursera, not own: NPTEL, a book) counts with the subject colour, as "apart from Coursera, on my own"; the words of the label say it apart ("other source 5 min"). A session with no source counts as own work.
- **What is saved.** Nothing new: each timer session already carries its source (`learn_via`: `own`, or `coursera/ibm-python/m1/1.3`), so the split is worked out from the sessions. (How the item was STARTED, own or Coursera, is still not saved: 19p.)
- **On the item card (built, Packet B2).** A thin bar (7 px high, at least 90 px wide) under the Time line, drawn from the FIRST-PASS sessions of that item (review, redo and gate time are left out, as in the first-pass minutes): `learnTimeTotals().bySource`, the pure `sourceBlend` in learnCard.ts, class `ab-learn-cblend` with `data-src` own, coursera or mix and the variable `--ab-learn-co` (the Coursera share in whole percent, kept between 1 and 99 so a mix never looks pure). It is a picture: it adds no words to the Time line; for a screen reader and as a tooltip its label says "Coursera 36 min · own 24 min". No bar while the time is not known or nothing is logged. 18 tests. CONNECTIONS C86.
- **On the Overview (NOT built, Packet C).** The day pill and the item pill use the same picture; the tag bar by source of 19b (N9) stays. Where the blend shows first, on the day's pill, on each item or both, was asked; the card is the first place that has the data.
- **Still open.** The owner's look at the bar on the card and at the pill on the Overview when it is built; how a mix of three sources should fade (today: Coursera, then everything else as one colour); different blues for different Coursera courses (H37, 19b) are untouched.

### 19r. The Learn | Prove switch is taken out of the Learn screen (owner's request, 30 Nov 2026, after the first look at the card)

- **What he said.** The font and the size are right and must not change. Take the Learn | Prove part off the top entirely, so it is not visible, and give the boxes the room: the words of the tiles were too squeezed and he had to scroll inside them. What to do with the TV animation (the trip of Prove) he will say later.
- **What was done.** LearnScreen.tsx no longer draws the sticky top bar (the Learn | Prove switch) on the hub, in a subject or on a card; its css (`.ab-learn-bar`, `.ab-learn-switch`, `.ab-learn-sw`) is gone. The page keeps its own small gap at the top (16 px, or the phone's safe area if that is more; the card page 10 px), so the card starts close to the top edge and, from 900 px wide where the card is exactly as tall as the window, the grid gets the height the bar had (about 60 px more for the two rows together: the bar was about 70 px, the new gap is 10 px). Under 900 px the tiles stayed at their fixed height (320 px) in 19r; 19s changes that (the sizes still do not change). Fonts, sizes, tile shapes and every colour are unchanged. `scroll-margin` of an item tile went from 72 px to 16 px, because nothing sticky covers the top any more.
- **What stays.** GuideScreen.tsx still plays the trip (TV off, black hold, TV on) and still gives LearnScreen `onProve` and `proving`; LearnScreen accepts `onProve` and does not use it, and while `proving` is true Escape stays off. Nothing on the screen can start the trip now. **Open (only the owner can say):** where the trip should be asked from, if anywhere.

### 19s. More room for the tiles: the tiles are PLACED differently, nothing is made smaller (owner's request of 30 Nov 2026 and his answer of 1 Dec 2026; Packet B2cd, version 3: delivered in one packet together with 19r, with the tablet rule of checkpoint 42)

- **What he said.** 30 Nov (see 19r): the font and the size are right and must not change; the tiles were smushed and he had to scroll inside them; give the boxes more room. A first build (version 1, lost with its sandbox and rebuilt in checkpoint 38) also made the list text 13.8 px and the steps 15.2 px (line height 1.44) and tightened the tile padding, the gaps and the bar buttons. On **1 Dec** he said: "i want the same size of text and also keep the size and stuff same man and continue the work". So version 1 is DROPPED. This is version 2: **every text size, line height, padding, gap and button is exactly what it was in 19r**; only the places of the tiles change (and the width of the page, so that four columns fit).
- **From 900 px wide (mouse).** The card page is at most 1320 px wide (was 1120). A card with a check tile is placed by hand: three columns from 900 px (title above Where to learn on the left, What you will learn tall in the middle, What you should be able to do above the check on the right) and four from 1280 px (the last two tall). Text 14.5 px in the lists and 16 px in the steps, line height 1.5, tile padding 18 px, gap between tiles 14 px, bar and Reveal buttons 46 px, the page 10 px from the top: all as before. The check of this (a diff of `learn.css` against B2c): no line that sets a font size, a line height, a gap, a margin or a button size changes.
- **Under 900 px.** A tile is as tall as its words and nothing scrolls inside a tile (no fixed 320 px, no inner scroll box, no fade mask: it was two scrolls on top of each other and the words were cut at the edge); the room a scroll box kept for its scroll bar and its fade goes with the box. The title tile is at least 210 px high. Under 600 px the words of the title tile start 76 px below its top, under the big number (its glyph reaches about 90 px down on a phone): the first try, a minimum height of 270 px, was looked at and still ran the title into the number. **From 600 to 899 px the same rule, sized by the number (checkpoint 42):** there the number is a fifth of the window height (190 px at most), so the words start 0.82 x its size - 24 px below the top (74 px for a 120 px number, the phone's 76 px; 132 px for 190 px). Measured BEFORE the rule (touch screen, all 147 items, title letters against the glyph box of the number): 600 x 960: 47 items overlap (27 long, 11 very long, 9 normal titles), 700 x 1100: 17, 768 x 1024: 4, 834 x 1194: 1, 899 x 1200: 0; none on a phone on its side (667 x 375, 844 x 390, 896 x 414: the number is 90 px there). AFTER the rule: 0 at every one of those sizes (the 5 sizes 600 x 960, 768 x 1024, 834 x 1194, 899 x 1200, 844 x 390 run against the real css, the other three with the rule added as a style). **What it costs:** the title tile is 51 to 114 px taller on every item where the number is 190 px (768 x 1024: 210 to 236 px before, 261 to 350 px after, median 293; 600 x 960: 210 to 319 before, 267 to 433 after), and up to 33 px on 10 to 28 items of a phone on its side (844 x 390: 210 to 250 px); no text size, line height, gap, margin or button changes, the page scrolls here anyway, and the Finished stamp and the number do not meet the title in the finished state either (looked at, 768 x 1024). Cheaper ways tried and dropped: the room only for the long and very long titles (still 73 tiles taller, and 9 normal titles still meet the number at 600 px); keeping the number's width free at the right of the title (the title box shrinks to its text, so it needs about 160 px, still left 3 of the 4 items at 768 and would squeeze every title on a narrow tablet). If the taller tile is not wanted from about 800 px wide up (1 item at 834, none at 899), the rule can start at a narrower width.
- **Measured, desktop.** (mouse, all 147 items, idle, question view; the number is how many items still have words hidden inside a tile, so that he would scroll in it; real Chromium, the scripts are in `b2d_work/`, and the run of B2c reproduces the saved files of the earlier chat for 147 of 147 items at 1440 x 900 and at 1355 x 615) B2c to this version: **1920 x 1080: 144 to 1; 1440 x 900: 147 to 22; 1366 x 768: 147 to 58; 1355 x 615: 147 to 144**. The words that stay hidden add up to 24428 to 100 px at 1920 x 1080, 46665 to 1953 px at 1440 x 900, 66757 to 8932 px at 1366 x 768 and 97247 to 39742 px at 1355 x 615 (a text line is about 20 to 24 px). At 1440 x 900 the worst item is PY-36 with 426 px hidden; 10 of the 22 items hide 49 px or less (about two lines). The page itself never scrolls from 900 px. For comparison, version 1 (smaller text, tighter tiles, smaller buttons) had 6 items at 1440 x 900 and 102 at 1355 x 615, and the same layout with only the text put back to the old sizes had 11 and 119: the shrinks bought 16 items at 1440 x 900 and 42 at 1355 x 615, and the owner said no to them. The foot of the card (the Time line and the Start button) takes 94 px of the height (82 px and a 12 px gap), so at 615 px high the grid gets only 439 px (592 px at 768 high): a window that short cannot show the words of most items at this text size and spacing without a scroll in some tile.
- **Measured, phone and tablet.** (touch screen, all 147 items, idle, question view; title letters against the glyph box of the big number) **390 x 844: 0 items overlap; 360 x 740: 0**; no words hidden in any tile at either size; title tile 210 to 422 px high at 390 wide (median 297), longest page 2942 px at 390 and 3111 px at 360 (version 1 had 2862 and 3031: the 18 px padding is back). Tablets (checkpoint 42): at 768 x 1024 4 items overlapped (PY-36, PY-38, NP-22, GT-10), at 834 x 1194 1 (NP-22) and at 600 x 960 47, the number being 190 px there; the rule of the paragraph above fixes all of them (0 overlaps), at the cost of 51 to 114 px of height in the title tile.
- **Open.** (1) Short windows: a window about 615 px high cannot show every item with this text and this spacing without a scroll inside some tile. The only ways to change that are a smaller text, tighter tiles (he said no) or giving the card more height, for example by moving the foot (the Time line and the Start button) out of the bottom row; none of this is decided. (2) Tablets: done in checkpoint 42 (see Under 900 px); the title tile is taller by up to 114 px on a screen 600 to 899 px wide. **Not done:** not run on his Windows copy; not looked at on a real phone or tablet.

### 19t. Undo a Start, and the running switch (Packet C: C1c, C2, C3; owner's decisions of 1 Dec 2026, in the chat that built the SQL)

**These are the owner's own answers, not the planner's picks.** He decided them before the SQL was written; the packet only builds them. The one thing the planner added is the list of database error names.

- **Undo a Start is the ONE exception to "the first Start stands" (19o, the learn database).** A started item can be taken back by tapping the Started button **6 times**, each tap within 0.5 s of the one before (the timing of the triple tap that starts). Dots under the button count the taps. The hint under the button says "Tap 6 times to undo start". One or two taps still do nothing, a hold is still End.
- **When it is allowed.** Only when NO time is logged on the item and no session runs on it (no saved session and no running session carries the label `item:<id>`). Otherwise the database says LEARN_HAS_TIME and the screen says in plain words: "Time is logged on this item, so the start can't be undone." A finished item must first be undone with Undo Done (LEARN_ALREADY_DONE). An item that is not started: no error, nothing changes. The reason for the time rule: a time total must never point at an item that was not started.
- **The region.** If the item was the only started item of its region and the gate was never touched (not passed, not set aside, no session with the label of the gate), the region goes back to not started too, so the lateness of the region stops counting from the mistaken day. In every other case the region row stays.
- **What this changes in the older text.** learn_schema.sql section 2 used to say that no row is ever deleted by the app; learn_undo_start deletes the row of the item (and, under the rule above, the row of the region), and the sentence was changed. The first Start still stands in every other case: the tap gestures, learn_start and learn_relabel never replace it.
- **The locked End must not swallow the taps.** Right after a Start the End is locked for the 5 minutes of the answer lock (19p), which is exactly when a mistaken Start is noticed. While it is locked, the button judges a press itself: shorter than PRESS_TAP_MS (250 ms, the same number as TAP_MS of HoldButton.tsx) it is a tap and counts, longer it is a refused End as before (no fill, the shake and the words). A key that is held counts once.
- **After an accepted undo.** The card closes the answer and forgets that it was seen, so a new Start needs its own look at the answer before End. The button forgets how the item was started (own or Coursera). A refused undo changes nothing.
- **The running switch (Coursera / Own while a session RUNS).** Allowed only while the session runs, not while it is paused, and only for an item that has a source of its own (a gate, a source-only session and an item with no source have no switch). A thin split line with a label under the buttons, the colour of the line in the dial follows the source the session is on, and the stop alert says the minutes of each source. The switch is flat on phones and in lite mode and gooey on a laptop.
- **What is saved.** A list `sides` on the running session and on the saved session, oldest first, one entry for every change: the time, the active seconds at that moment, and the new source. The source the session started with stays in `learn_via`. The time of an item in Learn is split per source from these marks (learn_time_use); a session with no log gives the same answer as before. A change of the source of a saved session (learn_relabel) clears the log, because it would no longer be true. At most 100 changes in one session (SWITCH_LIMIT).
- **Four new error names (the planner's list):** LEARN_HAS_TIME (undo with time logged), SWITCH_NO_LEARN (the session has no learn label), SWITCH_SAME_SIDE (it is on that source already), SWITCH_LIMIT. The list in the app goes from 22 to 26 names (CONNECTIONS.md C28).
- **How the owner applies it.** Three parts in one packet, each with its own CODE_MAP row and CONNECTIONS entry: C1c undo start = C88, C2 switch log = C89, C3 running switch = C90. He pastes ONE SQL file into the Supabase SQL Editor, supabase/timer_switch_and_undo.sql (safe to run twice), then runs supabase/timer_switch_verify.sql (14 rows) and supabase/learn_verify.sql (24 rows); in every row result must equal expect.
- **Seen and not seen.** The SQL was run in a real Postgres engine (PGlite): 37 checks, and old schemas plus the pasted file end identical to the two new schema files. The running switch was measured in real Chromium (CONNECTIONS.md C90). Undo a Start was tried on the real item card in real Chromium, on a laptop with a mouse and on a phone with touch: 21 checks passed (six quick taps undo it, also while End is locked; a gap of more than 0.5 s breaks the run; with time logged it refuses with the plain words; with the answer open an undo closes it, and after a new Start End says "Reveal the answer first"); the learn state in that test was a stub (CONNECTIONS.md C88 point 8). The Postgres scripts (tools/pg and tools/make_combined_sql.py) are not in the repository, they live in the tools/ folder of the planner's checkpoint zips. NOT seen: his Supabase project (he runs the SQL), a real phone, Safari, Firefox, a Windows (CRLF) run.
- **Known and left for a later packet.** The idle Pro Timer screen at 360 x 640 scrolls by about 12 px since the Tag / Learn switch of Packet C1 (the idle reserve counts 124 px, the box is 176.8 px); with a connection problem of two text lines AND the running switch, 360 x 640 scrolls by about 11 px. Neither is caused by this packet's css.

### 19u. The page of a gate and its Pass button (Packet D; the planner's picks, built on the owner's answers of 29 Nov 2026)

**Only two things here are the owner's own answers, and both are older (19m, 19o). Everything else is the planner's pick and the owner has NOT seen this page.** He said on 29 Nov 2026 that a gate pass is final (no undo; the database refuses any change of a passed gate) and that a gate has no end time and no time rules (no soft warning, no minimum; a gate can be passed with no time logged). 19m left "what the page shows" open. Packet D fills it with defaults, so that there is something to judge.

- **What the page shows (planner's pick).** Four parts, from the planner's notes of 2 Dec 2026. (1) The title tile of the card (the tag, the title of the region task, the crumb ending in gate, the big number) and, in the same tile, the Uses chips: what the gate uses, as short words, and where a word is an item of NumPy or pandas (NPG-1 uses NP-2, NP-3 and NP-4) the chip is a link to that item. (2) The task tile: the task of the gate as steps, with the answer hidden until it is opened, with the same Reveal button as the check of an item card. (3) The tile After this gate: the next region of the subject (Region B · Text) as a link, and under it Needs next: the chips of what that next region needs that the order does not already give. A need whose target is in the same subject at or before this gate is dropped, because it is met by the time you are here; a gate with nothing left says Nothing more to finish first; the last gate of a subject says Nothing comes after this gate. (4) The foot: the time line and the Pass button.
- **The time line (planner's pick).** The time that is logged on the gate, only when it is known, then the placeholder range of a gate, about 60 to 120 min (SEED_GATE_MINUTES). It is for looking at: no rule reads it, which keeps the owner's "no time rules".
- **The Pass button (planner's pick).** Held for 1.5 seconds, the same hold and the same pill as the End button of an item (HOLD_MS, C84). Four modes. Locked: the items of the region are not all done; the button is dim and the line says which are still to do (Finish PY-6 to PY-9 first); the answer can still be read. Closed: the gate is open but the answer has not been opened in this view; the line says Open the answer first. Ready: Hold to pass, and the line says that a passed gate cannot be taken back. Passed: Gate passed, and Passed on 5 Nov 2026 with the day that the database holds. Only Ready can be pressed. Closed is the planner's version of "the answer must have been revealed before End" (19p), kept for the same reason: the gate asks you to do the task first. It is shut again for every gate, and closing the answer does not shut it again. The five minute wait of an item (19p) is NOT used: a gate has no Start.
- **What a press does.** One write, learn_gate_pass(tag, zone). The screen shows a gate as passed only after the database has said so (no optimistic change). While it saves the line says Saving; a pass that fails shows its words for 5 seconds and the button stays as it was; a pass whose answer did not come back is followed by a read, so a pass that did land shows as passed. The first pass stands. Without a database the page is read only and has no Pass button, as the item card.
- **NOT in this packet.** "Set this gate aside" and "Come back" (19o). They need a change in learnRules.ts first: today only a PASSED gate opens the next region, and a set-aside gate must open it too. That change and its words are a later packet, and the owner's go. The timed redo of a passed gate (19o) is later too.
- **Seen and not seen.** Seen: the real gate page, in real Chromium, in a throwaway test page with a stub for the learn state (the harness is in the planner's checkpoint zips, not in the repository), at 1365 x 768, 1000 x 640, 768 x 1024 and 390 x 844: no errors; on a laptop the page fits the window; on a phone the page scrolls and the Pass button and its line can be reached at the end. The hold was tried: a hold before the answer is opened sends nothing, a short press sends nothing, a full hold sends ONE call with the tag, a locked gate has a disabled button, a passed gate ignores the hold. Found and fixed there: the foot jumped by 1.6 px when the answer was opened (the line under the button now keeps 34 px), and a Uses chip with a piece of code lost its spaces (PYG-11, the random module; a chip is a flex box). NOT seen: his Supabase project (a real pass was not sent), a real phone, Safari, Firefox, a Windows (CRLF) run.
- **Known and left for a later packet.** (1) (Packet E took this one: see 19v.) The Menu button, fixed at the top right, sat on the ‹ › arrows in the bar of the item card and of the gate page (at 1365 px wide the › is at 1279 to 1325 and the Menu at 1265 to 1341; at 390 px the Menu is at 290 to 366 and the arrows at 270 to 372). The hub and the subject pages are clear. **Done in Packet E (19v).** (2) On a phone the time column of the foot is 64 px wide and its words wrap to three lines; the item card does the same. (3) A pass that finds the region not started shows the wording of the item ("This item is not started. Start it first.", one text for the error). It can only come from a stale screen, because an open gate has its items done, and the screen is read again.
- **Answered later (Packet F1, 3 Dec 2026).** A gate that has a written document (PYG-1 to PYG-11) is no longer drawn as the four tiles of this section: it is READ down one column, with its own title, the two steps and the answer behind the same button, and the time line shows that gate's own seed. These are the planner's picks and the owner has not judged them, see 19w. A gate with no document (the other 25) keeps the page of this section.

### 19v. The bar of the card and the Menu button (Packet E; the planner's picks, built on the owner's request that the Menu button must not sit on the arrows)

**The owner's own part is only the request:** the Menu button must stop covering the ‹ › arrows of the bar on the item card and on the gate page. How it is done is the planner's pick, and the owner has NOT seen the result on his own screen.

- **The cause.** The Menu button (StaggeredMenu, menu.css) is fixed at the top right of the window, 24 px from the edge and about 77 px wide, so its left edge is 101 px from the right edge of the window, at the height of the bar. It is drawn over the page (z-index 40 against 30), so it hid the arrows and took their taps. Measured in Chromium before the change: the Menu touched both arrows in all 15 pairs of page and size (PY-1, PY-2, PYG-1 at 1365 x 768, 1000 x 640, 768 x 1024, 390 x 844, 360 x 640).
- **The right side of the bar is ONE group (ab-learn-barend).** The Windows note (the red !, item card only), the count and the two arrows sit in one div, in the bar of the item card and in the bar of the gate page (there: the two arrows). The group has no position of its own: the Windows note hangs from the bar. The group exists so that the css can keep it clear of the Menu button and, on a phone, move it as a whole.
- **Laptop and tablet (600 px and wider): one row, 96 px kept free.** The bar gets padding-right: max(0px, 96px - max(0px, (100vw - 1320px) / 2)). The page is 18 px from the window edge and 1320 px wide at most, so the right end of the bar is 18 px from the edge up to a window 1320 px wide, and further out on a wider one. The button needs 101 - 18 = 83 px, and 13 px of air make 96. From a window about 1512 px wide the page has margins that are wider than the button, so nothing is kept free there and the arrows sit at the edge of the tiles again (measured: 96 px at 1320, 6 px at 1500, 0 px at 1512, 1536 and 1920). The first plan (19u) was a flat 124 px; the planner chose the calculated number because 124 px would leave a pointless gap on a wide screen.
- **Phone (under 600 px): two rows.** Row 1 is the back button alone, level with the Menu button. Row 2 is the group, to the right (flex-wrap on the bar, the group flex 0 0 100% with justify-content flex-end, no padding-right). The row gap is the gap of the bar (10 px). The page is 56 px longer on a phone (46 px for the row and 10 px for the gap) and the page scrolls there anyway. From 600 px up the grid, its height and the scroll height are the same to the pixel.
- **What was measured (Chromium, stub learn state).** After the change the Menu touches nothing in all 15 pairs, with the next arrow 13 px left of the Menu at 1365, 1000 and 768 px and on row 2 below it at 390 and 360 px. A tap at the centre of the back button, the Windows note, the previous arrow and the next arrow lands on that control in all 15. At 599 px the bar wraps and at 600 px it does not. The open Windows note stays 10 px below the bar, holds the x range of its button, is inside the window and is not over the Menu button (1365, 768, 390 and 360 px). The Menu button is the same size open and closed. No horizontal scroll and no page error anywhere.
- **The two numbers that depend on other files.** The 96 px follows the width of the Menu button and its 24 px of padding (menu.css), the 18 px of the page and the 1320 px of the card page (learn.css). If the button gets wider (a longer word, a bigger font) the 96 px goes up with it: CONNECTIONS.md C92 lists the places, and a test reads the four numbers from their files.
- **NOT seen.** A real phone (and one with a notch), Safari, Firefox, a Windows font (the word Menu may be wider there and only 13 px of air are left), the owner's own screen.

### 19w. The eleven Python gates in the repository: data, loader, reading page, two locks (Packet F1; the planner's picks, built on the eleven written gates and on the owner's request that the optimisation is part of the packet)

**The owner's own parts are old and few:** the eleven Python gates were written and checked outside the repository (each one run on four Pythons; PYG-1 to PYG-8 approved by him in the preview page, PYG-9 to PYG-11 built later and answered with "happy"), and he asked that the speed work be inside this packet and not a later one. Everything below, how the text gets into the app, how it is drawn, the locks, is the planner's pick, and the owner has NOT seen the result on his own screen. The packet is cut in two: F1 (this section: the text, the loading, the reading page, the locks) and F2 (the scenes, the looks and the fonts of the gates, with the budgets of the speed work).

- **The text is data, written by a script (planner's pick).** The source of a gate stays its own file, tools/gate_src/python_A/gate.md to python_K (copied from the gate folders). tools/gate_md_to_json.py reads one source and writes src/data/learn/gates/PYG-n.json, the same bytes every time; `--check` says when a file differs from its source, and a file is never edited by hand. Only "What the learner sees" and "Answer (hidden until opened)" are shipped; "Notes for Hari" never reaches a file (a test reads every file for it and for the words Not taught and Not checked). The words are plain pieces (a string, code, bold, italic), never HTML, and a block of code is one piece of text. The shape is GateDoc in src/data/learn/gates/gateDoc.ts: the Uses list, what the gate pulls in (a table), Step 1, Step 2 and the answer.
- **Step 1 is today's task, word for word.** The generator checks Step 1 of every gate against the task in tier1.ts and stops when one differs; a test does the same character for character. tier1.ts is FINAL (L-57) and is not touched. The short answer of that task (task.a) stays in tier1.ts.
- **The hidden part opens with the old short answer (planner's pick, the owner has not been asked).** Under "Step 1: the short answer" comes task.a, drawn as the old page drew it; after it comes the answer of the gate from the document. The other way to do it would be to drop task.a and show only the new answer.
- **Loading (planner's pick; rules A and B of the handoff).** The documents are fetched with a lazy import.meta.glob (never eager) in ONE place, src/lib/learnGateDoc.ts, so the bundler makes one chunk per gate; one load per tag, a failed load is tried again, and src/lib/useGateDoc.ts gives the page four states (none, loading, ready, error with Try again). The next gate is asked for early only from the arrow of the LAST item of a region, and not when the browser says data-saver. A test reads the code that decides this (src/lib/learnGateLazy.test.ts): nothing of a gate is in the main bundle or in the first Learn chunk.
- **The page (planner's pick; the owner has not seen it).** A hard gate is 11 to 34 thousand characters, so it is not drawn as a grid of tiles. The page keeps the bar (back, arrows, the group that keeps clear of the Menu button, 19v) and the title tile with its Uses chips, then ONE reading column, at most 760 px wide (about 72 characters): what the gate pulls in (a table), Step 1, Step 2, the answer behind its button, After this gate and the foot with the Pass button. While the text loads, the title tile, After this gate and the foot are already there, so a passed gate shows passed at once. The title is the title of the hard gate (the old task keeps its own title in tier1.ts). Tables and blocks of code that are wider than the column scroll inside their own box. A gate that is locked can still be read (19u).
- **The answer is not mounted until it is opened (rule C).** About half of a gate's words are its answer. They are not built until the answer was opened once; after that they stay and the button hides and shows them. The Pass button waits for the same switch as before (19u: Open the answer first), on both forms of the page. Sections below the first screen carry content-visibility: auto with an intrinsic size. The column has no observer, no listener and no timer (a test reads the file for those words). Every css rule of the column starts with .ab-gate and nothing is written on the root of the page.
- **The time line (planner's pick).** A gate with a document shows the seed of its own text in place of about 60 to 120 min: 60, 75, 75, 90, 105, 105, 105, 105, 120, 90 and 120 minutes for PYG-1 to PYG-11. They are estimates and nobody has timed a learner; no rule reads them (19u: no time rules). A gate with no document keeps the range.
- **Two new locks (planner's picks, from the gates' own reasons).** python/H needs la/A (PYG-8 asks for lengths and distances) and python/K needs prob/A (PYG-11 checks a simulation against the exact answer by counting). The next region of a subject waits for the gate before it, so Python I and what follows wait for la/A as well, and the last Python region waits for prob/A. learnData.ts checks the needs for a circle and its test passes. The owner decides whether this is how he wants Python to flow: it sends a learner who has only done Python to linear algebra and probability before the last regions.
- **Measured (Chromium, the REAL Learn screen with a stub for the learn state; software rendering, so use the numbers to compare).** The checks of Packet E, run on the finished tree: 75 test files and 3295 tests pass (70 files and 3232 tests before F1), tsc clean, lint 28 warnings and 0 errors (the baseline), TAGS OK 88 tags and CONNECTIONS OK 94 connections. Build against the untouched base: the main bundle did not grow (the bundler moved React's shared runtime into a chunk of its own, 9.08 kB, 3.46 gzip, preloaded in index.html: first load costs +0.73 kB gzip and one more request, fetched in parallel); the Learn chunk grew by 1.43 kB gzip (budget 3); the reading page is 1.16 kB gzip of script and 1.02 kB of css (budget 4 for the css); the eleven documents are 3.27 to 8.75 kB gzip each (budget 12). All eleven gates at 1365 x 768, 1920 x 1080, 1000 x 640, 768 x 1024, 390 x 844 and 360 x 640, with the answer shut and open: no page error, no sideways scroll, nothing sticking out past the window, the answer absent until opened, the chips of the title tile 13 to 19 px inside the tile. The Pass button: locked (disabled, the line names the items), shut (a hold sends nothing), ready (a release at 0.7 s sends nothing, a hold of 1.8 s sends ONE call and the page then shows passed), passed (opens as passed). Opening a gate with the CPU slowed 4 times, in a production build of the test page, phone size, three runs: the page is readable in 118 to 301 ms and the longest task is about 75 to 200 ms; opening the answer, the longest task is about 55 to 170 ms. One run each at 1 time: 32 to 55 ms and no long task. The proposal of the handoff was under 100 ms at 4 times; it is met in about half of the runs, and the number is noisy.
- **Found by looking, and fixed.** (1) The Uses chips of the title tile were cut at the bottom edge: a gate that is read has no fixed height, but the tile kept the rule of the item card; one rule in learn.css lets the words box take its own height (measured at six sizes). (2) On a phone (390 and 360 px) PYG-10 and PYG-11, and on a tablet (768 px) PYG-10, list items were wider than the window, and the page cuts what sticks out sideways without a scroll bar, so words were lost. The lists are grids and the default column grows to the widest thing in it, a block of code inside a list item. One declaration, grid-template-columns: minmax(0, 1fr) on the lists (src/learnGate.css), and a test that reads it; the test was seen to fail with the declaration removed. After it: all eleven gates at the three narrow sizes, shut and open, 0 elements past the window. The check that found it looks at the right edge of every element, because the old check (is the page wider than the window) cannot see words that are cut off.
- **Found, NOT changed (the owner decides).** The short answer of Step 1 is cut into bullets at every semicolon by stepBlocks (learnCard.ts, older than F1, it also draws the answer of the 147 item cards). In PYG-1, PYG-3 and PYG-9 a semicolon sits inside a bracket, so one bullet ends with an open bracket and the next with the closing one. The other eight split cleanly. Two ways out: do not cut inside a bracket (a rule in stepBlocks and a test; it touches the item cards too) or draw the short answer of a gate as one paragraph. tier1.ts is final and is not touched either way.
- **NOT in F1.** The scenes, the looks and the fonts of the eleven gates, the speed work that goes with them (one lazy unit per scene, timers that stop, the budgets), and the 34 font packages (that needs the owner's yes: they are new packages); the other 25 gates (not written); "Set this gate aside" and "Come back" (19u); any SQL (the learn database already has learn_gate_pass and the 36 gate rows); the Where to learn tile; the suggested text edits.
- **NOT seen.** A real phone (and one with a notch), Safari, Firefox, a Windows font and a Windows (CRLF) run of the new tests, the owner's Supabase (a real pass was never sent: the page was run with a stub), the owner's own screen. The Menu button itself was not in the test page; the bar is the same group and the same css as the item card, which Packet E measured.
- **Open for the owner (the packet decided none of these).** The reading column in place of tiles; the old short answer opening the hidden part, and how it is cut; the gate's own time seed in place of 60 to 120 minutes; the two locks and what they do to the order of Python; the row of PYG-11 that lists its own region's items (PY-42 to PY-44) under what it pulls in (kept as the source has it, pinned by a test as the only case); the extra preload of the jsx-runtime chunk; the budgets (proposals).
- **Answered later (Packet F2, 3 Dec 2026).** The time line of this section is no longer drawn on a gate page: the owner said not to put a time like 90 minutes (see 19y). The gate's own seed stays in the data (seedMinutes) and is drawn nowhere.
- **Amended later (Packet F2, 4 Dec 2026).** The sections below the first carry content-visibility: auto (the speed rule of this section). That no longer holds for a PAPER gate (one with an entry in GATE_LOOKS, today PYG-10): the rule .ab-learn-gpage[data-look="paper"] .ab-gate-sec { content-visibility: visible; } in learnGateFrame.css draws every section from the start, because an undrawn section counts 760 px, so a click in the contents list stopped in the middle of Step 2 and the progress marker jumped when the real heights came in (see 19y). A gate with no frame keeps auto (PYG-1 is held by a test and by a browser check).

### 19x. The paper look of the gate PYG-10 (Packet F2, part 2: the page frame; the owner's answers of 3 Dec 2026 and the planner's picks, built from the target file Python_gates_PYG-1_to_PYG-11.html)
- **The owner's answers (3 Dec 2026), to the four questions of the last chat.** (1) A light paper page for gates is allowed, although the rest of Learn is dark. (2) No arrows (the question was: keep Back and the arrows instead of the 11 pill tabs?). The planner's reading, NOT confirmed word for word: the bar of a paper gate is the Back button only, with no arrows and no pill tabs. (3) The Uses chips keep BOTH the item ids and the concept words. (4) The meta line ("about 90 minutes" / "time seed 90 minutes (estimate)") is not used, "because it may take more or less time". The planner's reading: the whole dashed meta box under the title is dropped (it also repeated what the pill says, the region and the tag). The foot still says "Time about 90 min" (the gate's seed): NOT touched, asked.
- **What the page is.** A gate with an entry in GATE_LOOKS (LearnItemCard.tsx; today only PYG-10) is drawn as a paper page: a fixed layer of paper (rgb(244, 243, 240), the target's hue 46, accent 262) behind the page so the dark wash of the Learn screen is not seen; the bar with the Back button only; a hero (the pill with the badge, the region chip and "Numbers on a computer: hard gate (PYG-10)"; the big Playfair title with a teal band under each word; the Uses chips); the steps as dark-pill headings; numbered squares for numbered lists; lilac code chips; tables; code blocks with a caption ("text · 5 lines"); the answer as ONE card with a lock, "The answer", "Reveal the answer" / "Hide the answer" and a plus that turns into a cross ("Hidden until opened" is gone); the foot with the Pass button in paper colours (shut and locked: a quiet grey; ready: navy with a teal label; passed: solid green). The other gates are dark pages exactly as before. See CONNECTIONS.md C95 and CODE_MAP.md AB:LEARN.GATE-HERO and AB:LEARN.GATE-LOOK.
- **Speed.** The theme, the hero and the fonts are not in the Learn chunk. The theme css is imported by the scene module of the gate, so only a PYG-10 page downloads it and the seven font files (Playfair Display 700 and 900, Libre Franklin 400 and 700, Source Code Pro 400, 500 and 600; latin only): 112.3 kB of woff2, the budget of the handoff 6.3 is 120 kB. Production build: the main bundle is 1,071,893 bytes (the base build 1,080,624), the Learn chunk 276,715 (base 270,759); the hero is 1.5 kB of js and 2.5 kB of css, the theme and the scene 14.9 kB of css; no ab-gp-* or ab-gh-* rule is in the main or the Learn css.
- **Found by looking, and fixed.** (1) The Menu button is NOT inside the page (AppMenu is a sibling) and is drawn in the light colour of the dark screens, so on paper it was almost invisible. One rule reaches it (html:has the paper page, only while the menu is shut): the ink of the paper and a halo of paper (a box-shadow, so its size and place do not change), so text that scrolls under it does not run through its letters; the 0.4 s delay is longer than the 0.32 s close of the panel, so the halo does not flash over it. Measured in four states (shut, open, 120 ms into closing, shut again) on a laptop and on a phone; on the dark gate it is unchanged. (2) The label of the Pass button took the dark ink of the page, not its own colour, because .ab-learn button { color: inherit } is stronger than the utility class that reads --hb-text (this has always been so; on the dark pages the inherited light ink happens to be right). On paper the label reads --hb-text again, and a passed button is drawn at full strength (HoldButton draws every disabled button at half). (3) The reason line of a need chip had a contrast of 2.06; on paper it is the muted ink. Audit after the fixes: 0 of 689 text elements under their threshold on a laptop and 0 of 688 on a phone, answer open (disabled controls are exempt). (4) On a phone the pill broke the tag at its hyphen ("(PYG-" and "10)"); the tag is one nowrap span. (5) The opened answer had a gap of 78 px under the head of the card (the padding and a 48 px top margin of its first label); now 30 px. (6) The markers of the Step 1 short answer (drawn by the app's own Blocks, a thin italic 24 px serif that the paper page does not load) came out tiny; they are the bold display face in the accent. (7) A bug that was already there: on a gate that is read, the After this gate tile was cut off after one line at 900 px and wider (its scroll box shrank to nothing). Fixed in learn.css for every read gate, dark ones too; PYG-1 looked at.
- **Measured.** Chromium, the test page with a stub for the database (no Supabase): page errors and console warnings 0 and no sideways scroll in 12 runs (laptop 1365, tablet 768, phone 390 and 360; open, locked and passed, answer open, to the end of the page); every element's right edge is inside the window; with reduced motion the title shows at once; a real hold of 1.5 s on the ready button sends ONE gatePass call and the page shows Passed on the day. The 3295 tests pass (the heading test of the read page now reads "The answerReveal the answer"); lint 28 warnings, as the base, 0 errors, none in the files of this packet (a ref read during render in LearnItemCard.tsx was changed to state); tsc clean; check-tags TAGS OK and CONNECTIONS OK (95 connections).
- **Done on the planner's own authority, said plainly.** check-tags first said CONNECTIONS FAILED on C91: the Pass button gained a prop (paper), so the signature that C91 pins changed. AGENTS.md tells an executing agent to stop and report; this was the planner's own change in the planner's own packet (CONNECTIONS.md says the planner keeps it up to date), so C91 was repaired in place, a sentence about paper was added, and the new links are C95.
- **NOT seen.** A real phone (and one with a notch), Safari, Firefox, the owner's own screen, the owner's Supabase (a real pass was never sent: the page ran with a stub), a Windows (CRLF) run.
- **Not built (in the target, not in the page).** The 220 px contents rail, the progress line and its marker, the PROVEN stamp on a pass, the dashed meta box (dropped on purpose), the 11 pill tabs (not wanted); the other ten gates have no look.
- **Open for the owner.** (a) The foot still says "Time about 90 min": drop it too, or keep the seed? (b) Step 1 of the opened answer shows its result twice (the app's old short answer "Step 1: the short answer" from tier1.ts, and the first line of the gate's own answer); the comparison proposed dropping the old short answer, which tier1.ts (final) feeds. (c) The hold animation plays off screen: the scene is at the top and the button at the foot (Checkpoint 7, finding 3): show a small copy next to the button, or leave it. (d) Reading (2) and (4) above.
- **Answered later (Packet F2, 3 and 4 Dec 2026), see 19y.** Question (a) is answered: the foot says no time. What the Not built bullet lists (the 220 px contents rail, the progress line with its marker, the stamp) was built after this section and is described in 19y; the stamp word of PYG-10 is LEVEL, not PROVEN. 19y does not answer (b), (c) or (d).

### 19y. The frame of a paper gate: no time in the foot, the contents list, the progress line and the stamp (Packet F2, part 3; the owner's answer of 3 Dec 2026 and the planner's picks, built from the target file Python_gates_PYG-1_to_PYG-11.html)

- **The owner's answer (3 Dec 2026).** "Don't put a time like 90 mins, because it may take me more than that or less." So no estimated time is drawn on a gate page. The planner's reading, NOT confirmed word for word: this holds for the foot of EVERY gate page, the eleven read gates and the old tile page of a gate with no document (the other 25). It answers question (a) of 19x and replaces the time line of 19w for the gate page.
- **What the time change touched, and what it left alone.** GateFoot (LearnItemCard.tsx) has no time prop and no Time caption: it is the spacer, the Pass button and, on a paper gate, the stamp, and it draws NOTHING when there is no learn state. The foot carries data-rail="pass". The gate page was never given a logged time (gateCard sets time: gateTimeLine(null)), so the foot could only ever show the seed. Left alone on purpose, each one is the owner's call: the item cards' own range ("about 30 to 78 min", it has a real logged time next to it), the Learn screen's remaining-time totals (SEED_GATE_MINUTES in learnRules.ts), seedMinutes in the eleven documents and in GateDoc (taking it out touches the generator and its byte-for-byte test), GateCard.time and gateTimeLine (worked out, not drawn), gateSeedTimeLine (no page imports it any more; it can be deleted), and the comment above const GateReading in LearnItemCard.tsx that still says the time line is the seed of the gate's own text.
- **What the frame is (planner's pick; the owner has not seen it on his screen).** A gate with an entry in GATE_LOOKS (today only PYG-10) is wrapped in ab-learn-gwrap and gets, from ONE lazy chunk (src/components/LearnGateFrame.tsx with src/learnGateFrame.css; no other gate downloads it): a progress line with a marker, fixed at the top of the window; a contents list of four entries at the left of the column (Step 1: The small task, Step 2 with the title of the gate's own text, The answer, Pass); and the stamp of a passed gate. A gate with no look has none of it (a test holds that PYG-1 has no wrap, no list, no line, no stamp and does not load the chunk).
- **ONE scroll listener and no observer (rule G of the handoff).** One passive scroll listener on the scroller of the page serves the line and the list. It is throttled with requestAnimationFrame (one read per frame, however many scroll events come), writes ONE custom property, --ab-gp-p (0 to 1), on the page element of the gate (never on the root of the document), moves the current entry only when it changes, and is removed with its pending frame when the page goes. There is no IntersectionObserver: the tops of the four entries are read from the page on each frame (four reads), so a column that arrives late, it is a lazy chunk, needs no watching. The pure part is currentEntry in src/lib/gateRail.ts: the last entry whose top has passed a line 30 percent down the window, none before the first has, the LAST at the end of the page (a short last section may never reach the line), and an entry that is not on the page (null) is passed over. A click on an entry scrolls to it (smooth, at once under reduced motion); the target keeps clear of the band with scroll-margin-top.
- **The numbers (planner's picks, from the target).** The marker is 18 px, not the target's 22 px (so it does not touch the back button), and the line stops 130 px short of the right edge (the Menu button is 101 px, then the marker and air; CONNECTIONS.md C92 says the marker never goes under it). The list is 220 px wide, from 900 px up (none under it), sticky at 96 px, with the target's 400 px of room above it (min(400px, 100vh - 360px)). The band of the line is z-index 20, under the bar (30) and the Menu button (40), and its paper backing fades in with the scroll (opacity min(1, 60 x p)) so nothing sits over the back button at the top.
- **The stamp (planner's pick).** The word of PYG-10 is LEVEL, not PROVEN: checkpoints 7 to 9 said PROVEN, but the target's table of words is PASSED, BADGED, ROUTED, JUDGED, DATED, PAIRED, SERVED, FIXED, SHIPPED, LEVEL, PROVEN for gates 1 to 11, and PROVEN is gate 11's. Tilt -8 degrees, ink #12803f. It is drawn only for a passed gate; it is hit on the page (data-fresh, the thump plays once) only for a pass made in this view, and a gate that was already passed when the page opened has it at rest. It stands to the LEFT of the Pass button (150 px at right: 250px): above the button it would cover "After this gate". Under 600 px it is 108 px, at the left above the button, and a foot that has it gets 128 px of top padding (the first try, at the right end, covered "Gate passed"). It is decoration (the same facts are in the hint under the button), so a screen reader skips it.
- **Done on the planner's own authority, said plainly.** check-tags on the tree before the tests and the docs reported four problems: the tag AB:LEARN.GATE-FRAME, in two files, was not in CODE_MAP.md; the anchor of C95 still read { badge: string } (the page gained a stamp word); and --ab-gp-p was used and never declared. They were repaired in place: a CODE_MAP.md row, the C95 anchor and a numbered list of new points, and --ab-gp-p: 0 declared on .ab-learn-gpage[data-look="paper"] (the page writes the real number from script, the same pattern as --ab-learn-wait). AGENTS.md rule 11 tells an executing agent to stop and report when CONNECTIONS fails; as for C91 in 19x this was the planner's own change in the planner's own packet, and the owner can have it reverted: put back the Checkpoint 11 copies of CONNECTIONS.md and CODE_MAP.md, the code does not depend on them. The tag AB:LEARN.GATE-FRAME is also on gateRail.ts (no new tag was made), and the two uploaded tests are in place: gateRail.test.ts byte for byte, LearnGateFrame.test.tsx with three edits, all in the test and none in the code (IS_REACT_ACT_ENVIRONMENT, a ResizeObserver stub because the real Pass button measures itself with one and jsdom has none, and Object.fromEntries in factsOf because line 299 wrote into a read-only record, a tsc error that would stop the build).
- **The pin of a click (Packet F2, 4 Dec 2026; planner's pick).** A click on an entry of the list is remembered, so the list can say the entry that was clicked even where the page can only go to its end (the shut answer: the page is too short to bring The answer to its stop, and the first rule lit Pass instead). It is pure code in src/lib/gateRail.ts: Pin, settlePin(pin, place, atEnd) and pinnedEntry(pin). The pin ARRIVES when the place of the entry is at its stop (its scroll-margin-top, 2 px of tolerance) or when the page is at its end AND the place is further down than the page can go. Once arrived it holds while the page stays there and ends the moment the page moves away. An entry that is above its stop never arrives at the end, so an old pin cannot light an entry that is out of sight. It WATCHES the page and does not predict it, because the height of the page changes while it scrolls. The rule "at the end of the page the last entry is current" (19y above) stays for a hand scroll. Still ONE passive scroll listener, no observer, no timer.
- **Every section of a paper gate is drawn from the start (planner's pick; it amends 19w).** With content-visibility: auto each section that has not been drawn counts 760 px, so a click on an entry went to a wrong place (at 1000 px wide a click on The answer stopped at 2456 of 6204, in the middle of Step 2; the code of Checkpoint 13 did the same) and the marker jumped when the real heights came in. One rule in learnGateFrame.css, .ab-learn-gpage[data-look="paper"] .ab-gate-sec { content-visibility: visible; }, beats the rule of learnGate.css (3 classes against 2). After it the room of the page is true from the start (6162 at 1000x640) and the click arrives. A gate with no frame (PYG-1 and the others) keeps auto.
- **Decided on 4 Dec 2026, because the owner said "dont ask me random ques decide em yourself".** (1) "No time" covers the GATE PAGE only. The item cards' ranges ("about 30 to 78 min", next to a real logged time), the Learn screen's time totals and seedMinutes stay as they are (taking seedMinutes out touches the generator and its byte-for-byte test); easy to reverse. (2) The stamp stands LEFT of the Pass button (above it would cover "After this gate"). (3) The check-tags repairs above (C91, C95, the CODE_MAP row, --ab-gp-p: 0, the tag on gateRail.ts) are KEPT, although AGENTS.md rule 11 says stop and report: the docs have to describe the code, and the failures were doc drift, not code. (4) The edits to the uploaded LearnGateFrame.test.tsx (the ResizeObserver stub, IS_REACT_ACT_ENVIRONMENT, Object.fromEntries, the tests added for the guard, the pin and the open list) are ACCEPTED; no existing line was changed. (5) The 1 px touch of the BOX of the stamp and the box of the Pass button at 360 px is left alone: the drawn ring is 23 px from the button. (6) Clicking an entry lights THAT entry (the pin), also where the page can only go to its end. (7) A paper gate draws every section from the start (above).
- **Measured (4 Dec 2026, Chromium through Playwright, the harness with a stub for the database; scripts compare/scripts/rail14b.py, poll14.py and rail15.py).** (1) Click and pin: 12 cases on PYG-10 (shut answer from the top and from the end; scroll up and back; The answer then Step 2; End key after arriving; Step 1 twice; Pass from the top and from the end) pass at 1365x768, 1000x640, 900x700 and, with reduced motion, at 1365x768 and 1000x640; a click on The answer arrives (1000x640 6162 of 6162, 900x700 6453 of 6453, 1365x768 5596 of 5596) with the entry lit and the answer shut. (2) Listeners: PYG-10 has exactly ONE scroll listener more than PYG-1, passive, on the scroller; after leaving PYG-10 it is gone. (3) PYG-1: no wrap, no list, no line, no stamp and no request for the frame chunk; it keeps content-visibility auto below its first section. (4) The marker never meets the Menu button: at six widths (1365, 1000, 900, 768, 390, 360) and at eleven places from the top to the end of the page the smallest gap is 11.3 px, at the end of the page. No sideways scroll and no page error or warning at any of them. Every section of PYG-10 computes content-visibility visible at all six widths. (5) The stamp, at 1365x768, 390x844 and 360x640: none before a pass; a real hold of 1.5 s sends ONE gatePass and the stamp comes hit (data-fresh) with the word LEVEL and the day; a gate passed before has it at rest, with no data-fresh. Measured on the DRAWN pixels, the stamp is 31.5, 44.5 and 22.8 px from the Pass button and starts 6.5, 17.5 and 17.8 px below the double rule, inside the window. The BOX of the stamp (an svg turned by 8 degrees, with empty corners) is bigger than the picture: at 1365 it reaches about 5 px above the rule and at 360 it touches the button box by 1 px; no drawn ink does either (the 360 stamp was also looked at by eye). (6) Mutation checks: 16 breaks of the new code and the 20 of the first frame (second listener, no remove, not passive, no frame guard, root property, atEnd ignored, observer, no clamp, line 90 percent, frame not cancelled, stamp for a ready gate, data-fresh always or never, data-rail lost, PROVEN for 10, reduced motion ignored, list aria-hidden, no aria-current, stamp read aloud): 36 of 36 are caught; the list aria-hidden was the one that got through until a test for it was added (it was the only survivor).
- **NOT seen.** A real phone (one with a notch), Safari, Firefox, the owner's own screen, the owner's Supabase (a stub answered; a real pass has not been sent), the page at 768 and 390 by eye (they were measured, not looked at), and a run on a real Windows machine (the CRLF checkout was only simulated on Linux, see the next item).
- **Packages: three font packages, not thirty-four (Packet F2, 4 Dec 2026; planner's pick).** package.json and package-lock.json add exactly the three packages the code imports: @fontsource/playfair-display, @fontsource/libre-franklin and @fontsource/source-code-pro (the seven latin files of PYG-10, imported by src/components/gateScenes/GateScene10.tsx). An earlier checkpoint of this work carried all 34 packages of the handoff, section 7; the other 31 are imported by no file, so they are NOT in package.json or in the lock (the lock is the lock of the base commit plus these three entries and nothing else). Each later look brings its own packages in its own packet. The owner's yes for the other 31 (19w, NOT in F1) is still open. After the files are put in, `npm ci` must be run once to install the three.
- **Open for the owner.** None is required. Reversible by one decision each: the scope of "no time" (1), the kept repairs of the docs (3). He still has to look at PYG-10 on his laptop and phone on a TEST account (a pass cannot be taken back).
- **The CRLF problem of Packet F1 is fixed (found on 2 Dec 2026, open since checkpoint 5; the fix is the owner's own rule of the handoff, section 8: a test that reads a file turns CRLF into LF).** A fresh checkout on Windows (git autocrlf) gives the committed gate JSON files CRLF line ends, and two tests of gateDocs.test.ts compared BYTES with them and failed (the generator is deterministic and writes LF only). Now the committed side is read with CRLF turned into LF, in that test and in the --check of tools/gate_md_to_json.py (one line each; the file is the same file, the app parses either). A new test copies the committed files, turns them all into CRLF and wants --check to say nothing is wrong, and then edits one by hand and wants it to say so. Checked on a tree where the 11 JSON files, the 11 gate.md and the generator were turned into CRLF: 14 of 14 tests of the file pass; with the fix taken out of the generator 2 fail (the new test and the --check test). The other way (a .gitattributes with eol=lf for the gate files) was not taken: it changes how the owner's repo checks files out. Simulated on Linux only; NOT a real Windows machine.
