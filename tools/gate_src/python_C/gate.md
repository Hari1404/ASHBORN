# `python/C` Decisions: hard gate (PYG-3)

Written at checkpoint 16 (29 Nov 2026). The tag `PYG-3` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Shuttle fare desk** (hard version) · region `python/C` · tag `PYG-3` · time seed 75 minutes (estimate)

Uses: PY-10, PY-11, PY-12

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-2, PY-3, PY-4, PY-5 | a fare that is stored, changed and stored again; `//`; `int()` on text; `input()` |
| Python B | PY-7 | text that has to match letter for letter (the `==` of PY-10 on text) |

Needs next: nothing new. Python A and B come before Python C in the same subject, so these pulls are free (the locks that exist today).

### Step 1: the small task (today's task, unchanged)

Task: A museum charges by age: under 5 free; 5 to 17 costs 8; 18 to 64 costs 15; 65 and over costs 10. On a Tuesday (the text `Tue`) everyone pays 2 less, but never less than 0. Write a program that reads the age and then the day with `input()` and prints the price. Run it for (4, Mon), (5, Mon), (17, Tue), (18, Tue), (64, Wed), (65, Tue) and (3, Tue).

### Step 2: the gate. The fare the clerks could never agree on

The airport shuttle used to have its fare on a paper table, and three clerks read it three ways. The new ticket machine must give one fare for one passenger, every time. A fare is a whole number.

The rules, as the shuttle company wrote them:

1. **Base fare by age.** Under 6 travels free. Ages 6 to 12 pay 7. Ages 13 to 64 pay 15. Ages 65 and over pay 9.
2. **Weekend.** On `Sat` or `Sun` a passenger who pays a base fare pays 3 more. A child who travels free stays free.
3. **Coupon.** A passenger shows at most one coupon. `SAVE5` takes 5 off the fare so far (the base fare plus the weekend part). `HALF` halves the fare so far, and when the fare is odd the passenger pays the bigger half (a fare of 7 becomes 4). Any other text is not a coupon and changes nothing: an empty line, `save5` in small letters, anything. A coupon is written in capitals exactly as above.
4. **Never below zero.** A coupon never takes the fare below 0.
5. **Luggage.** The first bag is free. Each further bag costs 2. Luggage is added after the coupon: a coupon never reduces what luggage costs, and the rule of never being below zero is applied before the luggage is added.

Constraints on your program:

1. **Four lines in.** Read four lines with `input()`, with no prompt text, in this order: the age (a whole number), the day (`Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat` or `Sun`, written exactly like that), the coupon (any text, and it can be an empty line: the person just pressed Enter) and the number of bags (a whole number, 0 or more). Read each line once.
2. **One number out.** Print the fare, and nothing else, as a whole number.
3. **No decimals.** No `/` and no `float()` anywhere.
4. **Plan first.** Before you write any code, write the five rules as a table in notes at the top of the file: one row for each rule, with what it changes, who it applies to, and which rules must already have been applied before it. (A line that starts with `#` is a note: Python skips it.) Under the table, write the order in which your program will apply the rules. Also work out by hand the fares for cases 7, 8 and 9 below.
5. **Exact edges.** The program must be right at the edges of the age bands: 5 and 6, 12 and 13, 64 and 65.

Run the finished program for these 14 cases, typing the four lines each time (for an empty coupon, press Enter on an empty line). In the next region you will learn the loop that does this typing for you.

| # | age | day | coupon | bags |
|---|---|---|---|---|
| 1 | 5 | Mon | (empty line) | 0 |
| 2 | 6 | Mon | (empty line) | 0 |
| 3 | 12 | Sat | (empty line) | 1 |
| 4 | 13 | Sun | (empty line) | 3 |
| 5 | 64 | Wed | HALF | 0 |
| 6 | 65 | Fri | SAVE5 | 2 |
| 7 | 3 | Sun | (empty line) | 0 |
| 8 | 3 | Tue | SAVE5 | 0 |
| 9 | 4 | Mon | SAVE5 | 3 |
| 10 | 30 | Sat | HALF | 2 |
| 11 | 30 | Mon | E5 | 1 |
| 12 | 30 | Mon | (empty line) | 1 |
| 13 | 30 | Mon | save5 | 0 |
| 14 | 8 | Sat | SAVE5 | 1 |

Deliver: `fare.py` with your rules table, the 14 fares in order, and two sentences: for case 9, why is the fare 4 and not 0, and which rule's place in the order decides it?

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so these fares must match exactly.

**Check numbers**

- Step 1: 0, 8, 6, 13, 15, 8, 0. The edges 4 and 5, 17 and 18, 64 and 65 are where `<` written as `<=` shows up; the last case is why "never less than 0" is there.
- The 14 fares:

| # | age | day | coupon | bags | fare |
|---|---|---|---|---|---|
| 1 | 5 | Mon | (empty line) | 0 | 0 |
| 2 | 6 | Mon | (empty line) | 0 | 7 |
| 3 | 12 | Sat | (empty line) | 1 | 10 |
| 4 | 13 | Sun | (empty line) | 3 | 22 |
| 5 | 64 | Wed | HALF | 0 | 8 |
| 6 | 65 | Fri | SAVE5 | 2 | 6 |
| 7 | 3 | Sun | (empty line) | 0 | 0 |
| 8 | 3 | Tue | SAVE5 | 0 | 0 |
| 9 | 4 | Mon | SAVE5 | 3 | 4 |
| 10 | 30 | Sat | HALF | 2 | 11 |
| 11 | 30 | Mon | E5 | 1 | 15 |
| 12 | 30 | Mon | (empty line) | 1 | 15 |
| 13 | 30 | Mon | save5 | 0 | 15 |
| 14 | 8 | Sat | SAVE5 | 1 | 5 |

- The working for the harder ones:
  - Case 4: $15 + 3 = 18$ for the Sunday, and two extra bags cost $2 \times 2 = 4$, so 22.
  - Case 5: 15 halved is 7.5, and the passenger pays the bigger half: $15 - 15 // 2 = 8$.
  - Case 6: $9 - 5 = 4$ and one extra bag costs 2, so 6.
  - Case 7: a free child stays free on a Sunday: 0.
  - Case 8: $0 - 5 = -5$, and the floor makes it 0.
  - Case 9: $0 - 5 = -5$, the floor makes it 0, and then two extra bags cost 4, so 4.
  - Case 10: $15 + 3 = 18$, halved is 9, and one extra bag costs 2, so 11.
  - Case 14: $7 + 3 = 10$, then $10 - 5 = 5$, and the one bag is free, so 5.

**What a good answer shows**

1. The rules are applied in one fixed order to a number called the fare: base fare, then weekend, then coupon, then the floor at zero, then luggage. The rules table says why: the weekend part is part of the fare the coupon works on, and the floor must come before the luggage.
2. The edges are right: `age < 6`, `age < 13` and `age < 65`, each as a test in an `elif` chain. In a chain the first true test wins (PY-11), so the tests go from the smallest limit up. With the tests the other way round, `age < 65` is true for every child, and case 1 shows 15.
3. A free child stays free on a weekend. `fare > 0 and day == "Sat" or day == "Sun"` is read as `(fare > 0 and day == "Sat") or day == "Sun"`, because `and` goes before `or` (PY-12). On a Sunday that is true for a free child, and case 7 shows 3. The brackets put the `or` where it belongs: `fare > 0 and (day == "Sat" or day == "Sun")`.
4. A coupon is found by an exact match, `code == "SAVE5"` (PY-10: capitals and small letters differ, so case 13 is not a coupon). A test with `in` on text is the trap: `code in "SAVE5"` asks whether the code is a piece of that text (PY-12), and an empty line is a piece of every text, so case 2 would show 2 instead of 7, and `E5` would count as a coupon in case 11. (A test with `in` on a tuple, `code in ("SAVE5", "HALF")`, compares whole values and is fine.)
5. `HALF` pays the bigger half: $\text{fare} - \text{fare} // 2$. The tempting `fare // 2` is the smaller half, and case 5 shows 7. No `/`: it would give a decimal (PY-3).
6. The floor is applied right after the coupon and before the luggage. Without it case 8 shows -5. With the floor after the luggage case 9 shows 0, because $-5 + 4 = -1$ and then the floor gives 0. With the luggage before the coupon case 9 shows 0 as well.
7. The luggage has a guard: with 0 bags, $(0 - 1) \times 2 = -2$, so a program with `(bags - 1) * 2` and no `if bags > 1` takes 2 off the fare in case 1 (it shows -2).
8. The age and the bags go through `int()` (PY-4, PY-5). With the age left as text, `age < 6` raises a `TypeError` (PY-11). The day and the coupon stay text.
9. All 14 fares match, and the fares for cases 7, 8 and 9 were worked out by hand before the run.

**If you are stuck** (open only then)

- Keep one number called `fare` and change it one rule at a time: `fare = fare + 3` reads the old value, adds 3 and stores the new one (PY-2).
- A chain of `if`, `elif` and `else` picks exactly one branch, and separate `if` lines are each asked in turn (PY-11). The age bands are one chain. The weekend, the coupon, the floor and the luggage are separate steps.
- `not`, `and`, `or`: `and` goes before `or`. If you want an `or` to be asked first, put it in brackets (PY-12).
- `code == "SAVE5"` is true only for exactly that text. `"" in "SAVE5"` is `True` (PY-12): an empty text is a piece of every text.
- Half of an odd fare, rounded up: the fare minus the fare `//` 2.
- To put the floor in: after the coupon, ask `if fare < 0:` and store 0.
- To run the file on Windows after installing from python.org, `py fare.py` works, as in PY-1. For an empty coupon press Enter on an empty line.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls from Python A and B, which come before Python C in the same subject.

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 75 minutes (the plan's estimate). The 14 hand-typed runs are 56 typed lines, which is a lot before loops (PY-13, the next region). I tried cutting to 10 runs (dropping cases 3, 4, 10 and 14) and it does not work: three of the eight mutants then pass unnoticed (weekend adds 4, the second band ends at 11, only Saturday counts as weekend). So all 14 stay. `check.py`, section 7, proves this on every run. If you still want fewer typed lines, the way is a different case list, not dropping these four; say so and I will redo it.
- Prices are plain numbers with no currency, because Step 1's museum has none either.

**Choices I made.**
- The plan said "coupon code in a list". Lists are taught in PY-22 (Python F), after this region. PY-12 does teach `in` on text and `in` on a tuple of values, so the coupon is typed text and either way of testing it is allowed. The text version is the trap on purpose: an empty line is a piece of every text, and `E5` is a piece of `SAVE5`.
- The five rules interact in four places: the weekend part only for a paying fare (`and` with `or`), the coupon on the fare so far (order), the floor (a free child with `SAVE5`), and the luggage after the floor (case 9 is the one that tells the right order from two wrong ones).
- No nested `if` is needed: the floor is a separate `if` after the coupon chain. Nesting is not shown as such in PY-11 (only the indent is).
- The whole fare is a whole number, so `HALF` is `fare - fare // 2` and there is no `/` anywhere (PY-3 says `/` gives a decimal).

**The traps, run (`check.py`, first case that differs).**
- `age <= 6`: case 2 shows 0, not 7. Bands in the wrong order: case 1 shows 15.
- `and` with `or` without brackets: case 7 shows 3, not 0.
- `fare // 2` for `HALF`: case 5 shows 7, not 8.
- `in` on text: case 2 shows 2, not 7 (the empty line counts as `SAVE5`).
- No floor: case 8 shows -5. Luggage with no guard: case 1 shows -2. Luggage before the coupon: case 9 shows 0, not 4.
- Age left as text: `TypeError: '<' not supported between instances of 'str' and 'int'`. `=` for `==`: `SyntaxError: invalid syntax. Maybe you meant '==' or ':=' instead of '='?`.
- Eight mutants (weekend 4, `SAVE5` takes 4, an extra bag costs 3, the second band ends at 11, seniors from 64, Friday counts as weekend, only Saturday counts, two free bags) are each caught by at least one of the 14 cases.
- The reference was also compared with a second, differently built version (a table of bands, a set of weekend days, a dictionary of coupons, `max`, and a ceiling written as `-(-x // 2)`) on every combination of 101 ages, 7 days, 10 coupon texts and 6 bag counts: 42,420 inputs, no difference.

**Not taught.** A line that starts with `#` is not taught in any item (same as the other gates; it is in constraint 4 and said once). Nothing else is used outside PY-1 to PY-12.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done Python A to C can write the rules table and the program in 75 minutes.
