# `python/A` Values and variables: hard gate (PYG-1)

Written at checkpoint 16 (29 Nov 2026). The tag `PYG-1` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Temperature converter** (hard version) · region `python/A` · tag `PYG-1` · time seed 60 minutes (estimate)

Uses: PY-1, PY-2, PY-3, PY-4, PY-5

Pulls in: nothing. This is an entry gate: no other region reaches it, so it stays inside its own region.

Needs next: nothing new. It opens when the five items of Python A are done (the lock that exists today).

### Step 1: the small task (today's task, unchanged)

Task: Write a program that reads a temperature in whole degrees Celsius with `input()`, converts it to Fahrenheit (multiply by 9, divide by 5, add 32) and prints the result. Run it for 100, for 0 and for -40.

### Step 2: the gate. A pay station that never prints 25:55

The night parking on Harbour Street has one pay station. It takes coins only and sells time in blocks: **35 cents buys one block of 10 minutes**. A part of a block is not sold. The cents that are not enough for another block come back as change. The ticket says when the time runs out, on a 24-hour clock, and how many midnights pass before then.

The first machine in the street was built by someone who knew `/` and nothing else. It sold bits of blocks, it printed times like `25:55`, and its ticket for a driver who arrived at 23:35 was wrong in three places. You are writing the program for the new machine. In Step 1 you needed `/`. Here you must not use it.

Constraints:

1. **Two lines in.** Read exactly two lines with `input()`, with no prompt text: first the cents paid (a whole number), then the arrival time as four digits `HHMM`, for example `0905` or `2335`. Read each line once and turn it into a number at once.
2. **Time.** 35 cents buys one block of 10 minutes, and only whole blocks are sold. Work out the number of blocks and the minutes bought.
3. **Change.** What is left over after the blocks comes back as change, in coins of 25, 10, 5 and 1 cents, with the fewest coins, taking the biggest coin first.
4. **The clock.** The arrival time `HHMM` is one number. Split it into hours and minutes with `//` and `%`, and turn it into minutes since midnight. The expiry is that number plus the minutes bought. Show the expiry as `HH:MM` on a 24-hour clock: hours from 00 to 23, wrapping past midnight.
5. **Two digits, with the tools you have.** The hours and the minutes always have two digits: `09:15`, `00:00`. Use only what PY-1 to PY-5 teach: no `if`, no loop, no formatting tools. Build the two digits of a number yourself, and join text with `str()` and `+`.
6. **Midnights.** The ticket also says how many midnights pass between arrival and expiry. A time that runs out on the same day has 0. A ticket that runs out exactly at midnight has passed 1.
7. **Whole numbers only.** No `/` and no `float()` anywhere. Every number on the ticket prints without a `.0`.
8. **The ticket.** Print exactly seven lines, in this order: `paid` (the cents paid), `blocks`, `minutes`, `change` (in cents), `coins` (the number of 25s, 10s, 5s and 1s, in that order, with one space between), `expires` (as `HH:MM`) and `midnights`. Each line is its word, a space, and the value. For example `blocks 14`.
9. **Plan first, then predict.** Before you write any code, write your plan in 3 to 5 lines at the top of the file. (A line that starts with `#` is a note: Python skips it.) Also write down, on paper or as notes, the ticket you expect for the two lines `69` and `0905`. Then write the program, run it, and compare.

Run the finished program six times, typing the two lines each time:

| paid | arrives |
|---|---|
| 500 | 2335 |
| 69 | 0905 |
| 20 | 1200 |
| 20000 | 0000 |
| 1999 | 1259 |
| 105 | 2330 |

Deliver: `parking.py`, the six tickets, and one sentence on your prediction for `69` and `0905`: was it right, and if not, what had you got wrong?

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so these tickets must match exactly.

**Check numbers**

- Step 1: 212.0, 32.0 and -40.0. The results are floats because `/` always gives a float. -40 is the one temperature that is the same on both scales.
- Working numbers for the six runs (a day has $24 \times 60 = 1440$ minutes):

| paid | arrives | blocks | minutes | change | arrival in minutes | arrival + minutes | clock | midnights |
|---|---|---|---|---|---|---|---|---|
| 500 | 2335 | 14 | 140 | 10 | 1415 | 1555 | 01:55 | 1 |
| 69 | 0905 | 1 | 10 | 34 | 545 | 555 | 09:15 | 0 |
| 20 | 1200 | 0 | 0 | 20 | 720 | 720 | 12:00 | 0 |
| 20000 | 0000 | 571 | 5710 | 15 | 0 | 5710 | 23:10 | 3 |
| 1999 | 1259 | 57 | 570 | 4 | 779 | 1349 | 22:29 | 0 |
| 105 | 2330 | 3 | 30 | 0 | 1410 | 1440 | 00:00 | 1 |

- For the first run: $500 = 14 \times 35 + 10$, arrival $23 \times 60 + 35 = 1415$, and $1415 + 140 = 1555 = 1 \times 1440 + 115$, which is 01:55 after one midnight.
- The six tickets:

```text
paid 500
blocks 14
minutes 140
change 10
coins 0 1 0 0
expires 01:55
midnights 1
```

```text
paid 69
blocks 1
minutes 10
change 34
coins 1 0 1 4
expires 09:15
midnights 0
```

```text
paid 20
blocks 0
minutes 0
change 20
coins 0 2 0 0
expires 12:00
midnights 0
```

```text
paid 20000
blocks 571
minutes 5710
change 15
coins 0 1 1 0
expires 23:10
midnights 3
```

```text
paid 1999
blocks 57
minutes 570
change 4
coins 0 0 0 4
expires 22:29
midnights 0
```

```text
paid 105
blocks 3
minutes 30
change 0
coins 0 0 0 0
expires 00:00
midnights 1
```

- The prediction for `69` and `0905` is the second ticket above. A learner who writes `9:15` as the clock has found the two-digit problem before running anything.

**What a good answer shows**

1. Both lines go through `int()` right after `input()`. Without it, `paid // 35` raises a `TypeError`, because text and a number do not mix (PY-4, PY-5). A time such as `0905` becomes the number 905, which is fine: the leading zero goes away, and it comes back in the output through the two-digit rule.
2. Time is sold in whole blocks: `blocks = paid // 35` and `minutes = blocks * 10`. The short way, `paid * 10 // 35`, looks the same but sells part of a block: for 500 cents it gives 142 minutes, not 140.
3. The change is what is left after the blocks (`paid % 35`, or `paid` minus the blocks times 35). The coins come as a chain: `//` says how many of the biggest coin fit, `%` says what is left, and what is left goes to the next coin. No `if` is needed. With 20 cents the program buys 0 blocks and gives the whole 20 back as `0 2 0 0`, and 0 minutes on the ticket is the right answer, not an error.
4. The arrival number `2335` is cut with `// 100` (23) and `% 100` (35). The minutes since midnight are $23 \times 60 + 35$: the 100 cuts the number, the 60 builds the minutes, and they are not the same number.
5. One sum gives two answers. After `end = start + minutes`, `end // 1440` counts the midnights and `end % 1440` is the time of day. The order matters: `start + minutes % 1440` is a different sum, because `%` goes before `+` (PY-3), and for the first run it prints `25:55`. A time that runs out exactly at midnight gives `00:00` and 1 midnight, not `24:00` and 0.
6. The two digits come from `// 10` and `% 10`, each turned into text with `str()` and joined with `+`. Without it the clock for the first run is `1:55`. Using `print(hour, ":", minute)` is also wrong: `print` puts a space between its values, so it shows `1 : 55`.
7. No `/` anywhere. The tempting `paid / 35` gives `14.285714285714286` blocks, and every number after it carries decimals into the ticket.
8. The prediction was written before the run, and the learner can say what was different, if anything.
9. The plan notes put the steps in an order that works: the minutes bought come before the clock, and the clock needs the arrival in minutes. The code follows the plan, or the plan is corrected on purpose.

**If you are stuck** (open only then)

- A line that starts with `#` is ignored by Python. Use it for the plan.
- `1234 // 100` is 12 and `1234 % 100` is 34. The same idea with 10 cuts a two-digit number into its two digits: `47 // 10` is 4 and `47 % 10` is 7 (the last digit, PY-3).
- `str(4) + str(7)` is the text `47` (PY-4). Joining the texts with `":"` in the middle gives a clock.
- Do the coins in steps. How many 25s fit in the change? What is left? How many 10s fit in that? Give each step its own name.
- `print("coins", a, b, c, d)` shows the four numbers on one line with a space between (PY-2).
- To see how long a number of minutes is in days and hours, ask `//` and `%` the same two questions twice: how many days, then of what is left, how many hours.
- To run the file on Windows after installing from python.org, `py parking.py` works, as in PY-1. The program waits for you. Type the first line, press Enter, type the second line, press Enter.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls nothing and waits for the five items of Python A, as the gate does today.

**Your decisions.**
- The same as for the sample: the gate text is new, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 60 minutes (the plan's estimate). Nobody has timed a learner.
- The currency is cents with the coins 25, 10, 5 and 1, as in the plan. If you want another currency, the numbers change and I rerun everything.

**Choices I made.**
- Python A teaches `print`, names, `+ - * / // % **`, `int()`, `float()`, `str()`, `type()` and `input()`, and nothing else. So the gate has no `if`, no loop, no function, no comparison and no f-string. That shaped the task: a two-digit clock is hard without `if` and without formatting, and `// 10` with `% 10` (PY-3: the last digit and the rest) does it. The same two operators cut the `HHMM` number on the way in and build the clock on the way out. That is the one idea the gate rests on.
- The zero cases need no `if`: 20 cents buys 0 blocks and the arithmetic still works. A ticket that runs out exactly at midnight is a separate run, because it is where `24:00` and a missing midnight show up.
- 35 cents per 10 minutes was chosen so that 500 cents gives 140 minutes by the right way and 142 by the tempting way (`paid * 10 // 35`).
- Step 1 needs `/` and Step 2 forbids it, on purpose: the learner sees the same operator be right in one place and wrong in the other.

**The traps, run (`check.py`, run `(500, 2335)`).** Each of these differs from the correct ticket.
- Part of a block sold: `blocks 14`, `minutes 142`, `expires 01:57`.
- `/` for the blocks: `blocks 14.285714285714286`, and the clock text becomes `0.01.0:5.07.85714285714289`.
- `input()` not converted: `TypeError: unsupported operand type(s) for //: 'str' and 'int'`.
- No wrap (`start + minutes % 1440`): `expires 25:55`.
- No padding: `expires 1:55`. With `print(hour, ":", minute)`: `expires 1 : 55`.
- Six mutants of the reference (blocks rounded up, wrap at 1400, midnights with `%`, no nickels, dimes before quarters, 100 used for the hours) are each caught by at least one of the six runs.

**One thing not taught.** A line that starts with `#` is not taught in any item text (a search of all 147 items finds nothing). The plan lines of constraint 9 need it, so constraint 9 says it in one sentence and the hints repeat it. The `la/B` sample also asks for comments and has the same gap, and `audit_taught.py` cannot see comments. If you want it taught, it is a line in PY-1 or PY-2, and items are Tier 1 FINAL, so I changed nothing.

**Not checked.** Windows (everything ran on Linux; `py parking.py` is as in PY-1 and was not run), and whether a learner who has done only Python A can build the coin chain and the clock in 60 minutes.
