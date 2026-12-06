# `python/D` Loops: hard gate (PYG-4)

Written at checkpoint 16 (29 Nov 2026). The tag `PYG-4` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**The guessing referee** (hard version) · region `python/D` · tag `PYG-4` · time seed 90 minutes (estimate)

Uses: PY-13, PY-14, PY-15, PY-16, PY-17

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3, PY-4, PY-5 | `//` and `/`; `int()` and `str()`; `input()` |
| Python B | PY-9 | an f-string with `:.2f` for the average |
| Python C | PY-10, PY-11 | comparisons; `if`, `elif`, `else` |

Needs next: nothing new. Python A, B and C come before Python D in the same subject, so these pulls are free (the locks that exist today).

### Step 1: the small task (today's task, unchanged)

Task: Read a whole number n with `input()`. While n is not 1: if n is even replace it by `n // 2`, otherwise by `3 * n + 1`; count the steps and remember the largest value n reaches (including the start). Print the steps and the largest value on one line. Run it for 6, 7 and 27.

### Step 2: the gate. Does the booth keep its promise?

At a fairground there is a guessing booth. You think of a secret whole number from 1 to n, and a machine has to guess it. After each guess you answer only `lower`, `higher` or `right`. The booth's sign says: *"Our machine finds any secret in at most 7 guesses."* The referee does not trust signs. She wants the facts for **every** secret there can be, not for one.

The booth's machine keeps a range of numbers it still believes possible, `lo` to `hi`. The range starts as 1 to n. Each round the machine guesses the number in the middle, `(lo + hi) // 2`, and counts that guess.
- If the guess is `right`, the machine stops.
- If the guess is lower than the secret, the new range is `guess + 1` to `hi`.
- If the guess is higher than the secret, the new range is `lo` to `guess - 1`.

The count of a secret is the number of guesses the machine needed to be right.

A rival has built a **lazy machine**. It guesses 1, then 2, then 3, and so on, until it is right.

Constraints:

1. **Two lines in.** Read two lines with `input()`, with no prompt text, and turn each into a number at once: first n (a whole number, 1 or more), then one secret `s` between 1 and n, which you will follow closely (see 4).
2. **One loop over all the secrets.** A single `for` loop goes through every secret from 1 to n, n included. Inside it, both machines are run for that secret. Everything the referee wants to know is collected in that one loop: no second loop over the secrets, and no list (lists come later).
3. **Run the machines, do not calculate them.** Each machine is a loop of its own that guesses, counts and compares the guess with the secret, and nothing else: the secret may only be used to say `lower`, `higher` or `right`. The binary machine's middle is `(lo + hi) // 2`, with whole numbers only.
4. **The trace.** For the secret `s` only, build one line of text with the guesses in order, in the form `trace 37: 50 25 37`. Build it as text with `str()` and `+` while the loop runs, and print it after the loop.
5. **The facts about the binary machine.** From the one loop collect: the **worst** count (the most guesses any secret needed), the **total** number of guesses over all n secrets, the **average** (the total divided by n, shown with 2 decimals), how many secrets need exactly the worst count, and the **smallest** and the **largest** of those secrets.
6. **The same about the lazy machine:** its worst count, its total and its average.
7. **A check on yourself.** The lazy machine's total must equal $\frac{n(n+1)}{2}$. Print `lazy check ok` if your simulated total equals it and `lazy check wrong` if not.
8. **The promise.** For each machine print `promise kept` if its worst count is at most 7, and `promise broken` if not, with the name of the machine in front.
9. **Plan first, then predict.** Before you write any code, write your plan in 3 to 5 lines at the top of the file. (A line that starts with `#` is a note: Python skips it.) Also work out by hand, on paper, the guesses the binary machine makes for the secret 37 and for the secret 100 when n is 100. Then write the program, run it, and compare.

The program prints exactly seven lines, in this order:

```text
trace S: g1 g2 g3 ...
binary worst W total T average A
worst-case secrets C first F last L
lazy worst W total T average A
lazy check ok
binary promise kept
lazy promise broken
```

(The last four lines show `ok` or `wrong`, `kept` or `broken`, depending on your numbers.)

Run the finished program four times, typing the two lines each time:

| n | s |
|---|---|
| 100 | 37 |
| 100 | 100 |
| 15 | 9 |
| 1 | 1 |

Deliver: `referee.py`, the four outputs, and two sentences: why does a machine that guesses in the middle need 7 guesses and not 6 for n = 100 (think of how many secrets 6 guesses can tell apart), and why is the number of worst-case secrets 37 and not 36 or 38 (secret 1 needs 6 guesses and secret 2 needs 7: what does your program do at the moment the worst count grows)?

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so these outputs must match exactly.

**Check numbers**

- Step 1: `8 16`, `16 52` and `111 9232` (steps, then the largest value). The walk for 27 climbs to 9232 before it falls to 1.
- For n = 100 the binary machine finds the secret 50 in 1 guess, two secrets in 2 guesses, four in 3, eight in 4, sixteen in 5, thirty-two in 6, and the other 37 in 7: $1 + 2 + 4 + 8 + 16 + 32 + 37 = 100$ secrets. So the total is $1\cdot 1 + 2\cdot 2 + 4\cdot 3 + 8\cdot 4 + 16\cdot 5 + 32\cdot 6 + 37\cdot 7 = 580$, and the average is $580 / 100 = 5.80$.
- Why 7 and not 6: with 6 guesses a machine can tell apart at most $1 + 2 + 4 + 8 + 16 + 32 = 63$ secrets, and there are 100. With 7 it can tell apart at most 127.
- The lazy machine needs `s` guesses for the secret `s`, so for n = 100 its total is $\frac{100 \cdot 101}{2} = 5050$ and its worst count is 100.
- The secret 1 needs 6 guesses (50, 25, 12, 6, 3, 1) and the secret 2 needs 7. So the running worst count changes from 6 to 7 at the second secret, and the count of worst-case secrets must start again from 1 there. The smallest worst-case secret is 2 and the largest is 100.
- The four outputs:

Run 1 (`100` and `37`):

```text
trace 37: 50 25 37
binary worst 7 total 580 average 5.80
worst-case secrets 37 first 2 last 100
lazy worst 100 total 5050 average 50.50
lazy check ok
binary promise kept
lazy promise broken
```

Run 2 (`100` and `100`):

```text
trace 100: 50 75 88 94 97 99 100
binary worst 7 total 580 average 5.80
worst-case secrets 37 first 2 last 100
lazy worst 100 total 5050 average 50.50
lazy check ok
binary promise kept
lazy promise broken
```

Run 3 (`15` and `9`):

```text
trace 9: 8 12 10 9
binary worst 4 total 49 average 3.27
worst-case secrets 8 first 1 last 15
lazy worst 15 total 120 average 8.00
lazy check ok
binary promise kept
lazy promise broken
```

Run 4 (`1` and `1`):

```text
trace 1: 1
binary worst 1 total 1 average 1.00
worst-case secrets 1 first 1 last 1
lazy worst 1 total 1 average 1.00
lazy check ok
binary promise kept
lazy promise kept
```

- The first line of each output may end with a space after the last guess if you print the trace with `end=" "`; a line built as text, as in constraint 4, has no space.

**What a good answer shows**

1. One `for` loop with `range(1, n + 1)` covers every secret (PY-13: the stop is not included). With `range(1, n)` the secret n is never tried: for n = 100 the total is 573 and there are 36 worst-case secrets.
2. The totals and the records are accumulators (PY-16): they are set before the loop, updated inside it and printed after it. A `total = 0` inside the loop gives a total of 7 in the first run.
3. The machine starts fresh for each secret: `lo`, `hi` and the count of guesses are set inside the `for` loop, before the `while`. Set once before the `for` loop, the second secret starts with the range the first one left, and the program never ends.
4. The range shrinks every round: `lo = guess + 1` or `hi = guess - 1`. With `lo = guess` the range can stay the same, and the loop never ends (PY-15: stop it with Ctrl+C). With `hi = guess` the program ends, but the guesses are different and the trace for 37 is `50 25 38 32 35 37`.
5. The middle is a whole number: `(lo + hi) // 2`. With `/` the first guess is 50.5, which can never be `right`, and the machine creeps towards 37 through decimals and is only `right` at its 53rd guess.
6. Rounding the middle up, `(lo + hi + 1) // 2`, is another machine and a fair one: the total is still 580 and the worst count is still 7 (the shape of the guesses does not change). But the trace for 37 is `51 26 39 33 36 38 37`, and the first and the last worst-case secrets are 1 and 99. This is why the middle is fixed in the task and the trace is part of the check.
7. The worst-case record has two cases, and they must not be mixed (PY-11): a **new** worst count sets the worst, sets the count to 1, and sets both the first and the last secret to this one; an **equal** count adds 1 to the count and moves the last secret. With `if` in place of `elif` the new record is counted twice and the count is 38. With the count never set to 1 the record secret is missing and the count is 36. With the count added to at a new record, the old record is still counted and the count is 38.
8. The average is the total divided by n (`/`), shown with `:.2f` (PY-3, PY-9): `5.80`. With `//` it is `5`.
9. The lazy machine is run, not calculated, and the formula is only the check. If the lazy machine counts from 0 guesses, the check says `lazy check wrong`. A program that prints `lazy check ok` for all four runs has a lazy machine that agrees with the formula.
10. The promise is tested with `<=`: for n = 100 the binary machine needs exactly 7, so `< 7` would break a promise that is kept.
11. The prediction for the secrets 37 and 100 was written before the run (they are `50 25 37` and `50 75 88 94 97 99 100`), and the plan notes put the steps in an order that works.

**If you are stuck** (open only then)

- It is a loop inside a loop: `for secret in ...:` on the outside, and inside it a `while` for each machine (PY-15). The binary machine can be `while True:` with a `break` when the guess is right (PY-17).
- Three things belong to one machine and one secret: `lo`, `hi` and the count of guesses. Where do they have to be set?
- The record of the worst count needs a second look at each round: is this count bigger than the worst so far, or equal to it? Draw the two cases on paper for the secrets 1, 2 and 3 of n = 100 before you code.
- A line of text grows with `trace = trace + " " + str(guess)` (PY-4). Start it with `"trace " + str(s) + ":"`.
- If the program seems stuck, stop it with Ctrl+C (PY-15), then print `lo`, `hi` and `guess` inside the `while` for one secret and read what happens.
- To run the file on Windows after installing from python.org, `py referee.py` works, as in PY-1. The program waits. Type the first line, press Enter, type the second line, press Enter.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls from Python A, B and C, which come before Python D in the same subject. The plan said "cross: none".

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 90 minutes (the plan's estimate). Nobody has timed a learner. This gate is the first with a loop inside a loop; if you think 90 is short, it is your call.
- The output is fixed to seven lines of exact words, so a learner can compare without a judge. The other gates so far also fix their output.

**Choices I made.**
- The plan said "a binary-search guesser for the numbers 1 to 100, run for every secret number: the worst case, the average and which secrets take the worst case". I kept that and added a second machine (the lazy one) and a self-check (its total must be $n(n+1)/2$): this gives the learner a way to know a loop is right without being told, and it gives the referee a promise to keep or break.
- The gate has no function (Python E), no list (Python F), no `assert` (PY-34) and no `break` or `continue` beyond PY-17. Because there is no list, "which secrets take the worst case" is the count plus the first and the last of them, collected in one pass. That is where the three accumulators and the reset of the count come in.
- n = 100 is the run that matters. The runs for 15 (a tree that is full: 1, 2, 4, 8 secrets in four levels, so every worst-case secret is a leaf) and for 1 (one secret, one guess, both promises kept) are the edges.
- The secret 2 is the first worst-case secret for n = 100, not the secret 1 (which needs 6). This is on purpose: the record changes at the second round, and a count that is not reset shows at once.
- The machine's middle is stated (`(lo + hi) // 2`), because a middle rounded up is a fair machine with the same totals and a different trace. The trace is the test of it.
- The average is shown with `:.2f` and the averages (5.80, 50.50, 3.27, 8.00 and 1.00) are not on a rounding tie, so no learner can get a different last digit by another route. `check.py` compares them with exact Decimal arithmetic.

**The traps, run (`check.py`, first run that differs).** Each of these differs from the expected output.
- `lo = guess`: the program never ends (cut after 3 seconds). The same for the machine state set once before the loop over the secrets.
- `hi = guess`: the trace for 37 is `50 25 38 32 35 37`. `/` for the middle: a trace of decimals and a worst count of 59.
- `range(1, n)`: total 573 and 36 worst-case secrets. A middle rounded up: trace `51 26 39 33 36 38 37`.
- The count of guesses started at 1: worst 8 and total 680. A total set to 0 inside the loop: total 7.
- The worst-case count: 36 (record secret forgotten), 38 (added to at a new record) or 38 (`if` for `elif`).
- Average with `//`: `5`. `n` left as text: `TypeError`.
- Eight mutants (promise with `<`, last or first worst secret not updated, lazy count from 0, wrong check formula, `lo` in the trace, a missing space, a lazy machine that stops one early) are each caught by at least one of the four runs.
- The reference was also compared with a second, differently built version (a recursive tree of the guesses, a formula for the lazy machine) on 592 runs: every n from 1 to 150 with four different secrets each. No difference.

**Not taught.** A line that starts with `#` is not taught in any item (the same gap as in the other gates). `+=` appears in PY-16 only as an alternative (`total += n`); the gate uses it.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done Python A to D can plan and finish this in 90 minutes.
