# `python/E` Functions: hard gate (PYG-5)

Written at checkpoint 17 (29 Nov 2026). The tag `PYG-5` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Calendar maker** (hard version) · region `python/E` · tag `PYG-5` · time seed 105 minutes (estimate)

Uses: PY-18, PY-19, PY-20, PY-21

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3, PY-4 | `%` for leap years and for weeks; `str()` and `+` for the title and for a text that grows |
| Python B | PY-6, PY-9 | slices to cut a month name, a day name and a row; an f-string with a width (`:<20`, `:>2`) |
| Python C | PY-10, PY-11, PY-12 | `if` and `else`; a chain such as `1 < x < 10`; `and`, `or`, and `in (...)` |
| Python D | PY-13, PY-16 | `for` with `range(start, stop)`; accumulators (a total that grows) |

Needs next: nothing new. Python A, B, C and D come before Python E in the same subject, so these pulls are free (the locks that exist today).

### Step 1: the small task (today's task, unchanged)

Task: Write `is_prime(n)`, which returns True for a prime and False otherwise (1 and below are not prime), using a loop and `return`. Print `is_prime(1)`, `is_prime(2)` and `is_prime(91)` on one line. Then print the primes below 30 on one line, and how many primes are below 100, using your function.

### Step 2: the gate. Print the hall's wall cards

A community hall prints a wall card for every month it is booked. Its label printer has no calendar library and no clock. It takes **one text per card, exactly 160 characters long**, and cuts it into 8 rows of 20 characters. The only date fact in the printer's memory is that **1 January 2000 was a Saturday**. Everything else (which years are leap years, how long a month is, on which weekday any day falls) the program has to work out itself.

Different groups use the hall: some want their weeks to start on Monday, some on Sunday, some on Saturday. The clerk wants four cards: this month (November 2026) with Monday first, the same month with Sunday first, February 2024 (the hall's old booking book) with Saturday first, and February 2100, because the hall's lease runs for 100 years and the clerk wants to know whether 2100 has a 29th of February.

Constraints:

1. **Five functions, with exactly these names and parameters.** No `import` and no other tools: the printer has no calendar library. The program takes no `input()`.

   ```text
   is_leap(year)
   days_in_month(year, month)
   weekday(year, month, day)
   month_block(year, month, week_start=0)
   show(card)
   ```

2. **Leap years and month lengths.** `is_leap` gives back `True` or `False`: a year is a leap year if it divides by 4 with no remainder, except that a year that divides by 100 with no remainder is not one, unless it also divides by 400 with no remainder. `days_in_month` gives back 28, 29, 30 or 31. For February it asks `is_leap`: the leap rule is written once, in one place.
3. **The weekday by counting.** `weekday` gives back 0 for Monday, 1 for Tuesday, up to 6 for Sunday, for any date from 1 January 2000 on (earlier years do not matter). It starts from the one fact the printer knows and counts the days from 1 January 2000 to the date: the whole years from 2000 up to the year before, the whole months of this year before this month, and the days of this month. The length of each year comes from `is_leap`, the length of each month from `days_in_month`. Then it takes the remainder after dividing by 7. Do not look for a formula: count.
4. **`month_block` returns a card, `show` prints it.** `month_block` gives back one text of exactly 160 characters (no line breaks inside it) and prints nothing. `show(card)` prints the card as 8 rows of 20 characters, cutting the text with slices (characters 0 to 19, then 20 to 39, and so on), and gives back nothing.
5. **The layout of the card:** 8 rows of exactly 20 characters, one after the other, with nothing between them.
   - Row 1, the title: the first three letters of the month (`Jan`, `Feb`, ..., `Dec`), a space, the year, then spaces up to 20 characters.
   - Row 2, the day names: `Mo Tu We Th Fr Sa Su`, but starting with the weekday that `week_start` names. Each name has 2 letters, with one space between names ($7 \cdot 2 + 6 = 20$ characters).
   - Rows 3 to 8, the weeks: **always 6 rows**, also when the month needs fewer (an unused row is 20 spaces). Each row is 7 cells of 2 characters with one space between cells. A cell holds the day number, pushed to the right inside its 2 characters (` 5`, `17`), or 2 spaces where the month has no day. Day 1 stands under the name of its own weekday.
6. **The first weekday.** `week_start` is the weekday that stands in the first column: 0 is Monday, 5 is Saturday, 6 is Sunday. It is 0 if the caller says nothing. A call with another value names the argument, as in `month_block(2026, 11, week_start=6)`.
7. **The tally lives in the main part.** Two names, `cards` and `days_total`, are kept in the main part of the file, outside every function. `cards` counts the cards shown. `days_total` is the sum of the days of the months on those cards. Only the main part changes them.
8. **The output: exactly 35 lines, in this order, and nothing else.**
   - Line 1: `is_leap` for 1900, 2000, 2024, 2100 and 2400, on one line with one space between the answers.
   - Line 2: `weekday` for the dates (2000, 1, 1), (2000, 2, 29), (2024, 2, 29), (2026, 11, 29) and (2100, 3, 1), on one line with one space between the answers.
   - Then four cards, each one shown with `show` (8 lines each): `month_block(2026, 11)`, then `month_block(2026, 11, week_start=6)`, then `month_block(2024, 2, week_start=5)`, then `month_block(2100, 2)`.
   - The last line: `cards 4 days D`, where `D` comes from the tally.

   Spaces at the end of a line do not count (you cannot see them). Check the numbers of line 2 against a real calendar (your phone has one): the weekdays must agree, with Monday as 0.
9. **Plan first, then predict.** Before any code, write your plan in 3 to 5 lines at the top of the file: which function asks which, and in which order you will build and test them. (A line that starts with `#` is a note: Python skips it.) Then, before you run anything, take a real calendar and write by hand the first three rows of the November 2026 card with Monday first (the title, the day names, the first week), and the first three rows of the same month with Sunday first. Then write the program, run it, and compare.

Deliver: `calendar_maker.py`, its 35 lines of output, and two sentences: (1) why does February 2100 have no 29th, and what weekday would your program have given for 1 March 2100 if it had treated 2100 as a leap year? (2) on the Saturday-first card of February 2024, how does your program find the column of day 1 (1 February 2024 is a Thursday, and the week starts on a Saturday)?

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so this output must match exactly (spaces at the end of a line do not count). It has 35 lines: 2 check lines, 4 cards of 8 lines, 1 tally line.

**Check numbers**

```text
False True True False True
5 1 3 6 0
Nov 2026
Mo Tu We Th Fr Sa Su
                   1
 2  3  4  5  6  7  8
 9 10 11 12 13 14 15
16 17 18 19 20 21 22
23 24 25 26 27 28 29
30
Nov 2026
Su Mo Tu We Th Fr Sa
 1  2  3  4  5  6  7
 8  9 10 11 12 13 14
15 16 17 18 19 20 21
22 23 24 25 26 27 28
29 30

Feb 2024
Sa Su Mo Tu We Th Fr
                1  2
 3  4  5  6  7  8  9
10 11 12 13 14 15 16
17 18 19 20 21 22 23
24 25 26 27 28 29

Feb 2100
Mo Tu We Th Fr Sa Su
 1  2  3  4  5  6  7
 8  9 10 11 12 13 14
15 16 17 18 19 20 21
22 23 24 25 26 27 28


cards 4 days 117
```

- Line 1: only 1900 and 2100 are not leap years (they can be divided by 100 but not by 400). 2000 and 2400 can be divided by 400, 2024 by 4 and not by 100.
- Line 2 is the weekday of five known dates: Saturday (5), Tuesday (1), Thursday (3), Sunday (6) and Monday (0). Counting from 1 January 2000:
  - 29 February 2000: the 31 days of January plus the 28 days of February before the 29th make 59 days, and $(5 + 59) \bmod 7 = 64 \bmod 7 = 1$.
  - 29 February 2024: 24 whole years from 2000 to 2023 have $24 \cdot 365 + 6 = 8766$ days (the 6 leap years are 2000, 2004, 2008, 2012, 2016 and 2020), plus $31 + 28 = 59$ more. So the date is 8825 days after the anchor, $8825 = 7 \cdot 1260 + 5$, and $(5 + 5) \bmod 7 = 3$.
  - 29 November 2026: 26 whole years have $26 \cdot 365 + 7 = 9497$ days (2024 is the seventh leap year), the ten months before November have 304 days, and the day itself is 28 days after the 1st. That makes 9829 days, $9829 = 7 \cdot 1404 + 1$, and $(5 + 1) \bmod 7 = 6$. So today, the day this gate was written, is a Sunday.
  - 1 March 2100: from 2000 to 2099 there are 100 whole years with 25 leap days (2000 is one, 2100 is not in the range), so $100 \cdot 365 + 25 = 36525$ days, plus $31 + 28 = 59$. That makes 36584 days, $36584 = 7 \cdot 5226 + 2$, and $(5 + 2) \bmod 7 = 0$, a Monday.
- If 2100 were treated as a leap year, 1 March 2100 would be one day later: 36585 days, $(5 + 3) \bmod 7 = 1$, a Tuesday. This is what sentence (1) asks for. February 2100 would then show a 29th, and the last line would read `cards 4 days 118`.
- The card of November 2026 needs 6 week rows with Monday first (1 November is a Sunday, so day 1 stands alone at the end of the first row) and 5 with Sunday first. February 2024 needs 5 rows. February 2100 has exactly 28 days and starts on a Monday, so it fills exactly 4 rows, and the last two rows of the card are 20 spaces each.
- Sentence (2) is about the offset: $3 - 5 = -2$, and $-2 \bmod 7 = 5$, because the remainder is never negative (PY-3: `-7 % 2` is 1). So 5 cells stay blank: Saturday, Sunday, Monday, Tuesday and Wednesday come before Thursday, and Thursday is day 1.
- The last line: $30 + 30 + 29 + 28 = 117$ days on 4 cards.

**What a good answer shows**

1. `is_leap` is one expression that gives back a truth value: `year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)` (PY-12). Line 1 is `False True True False True`. With only `year % 4 == 0` the line is `True True True True True`; with the 400 forgotten it is `False False True False False`; with the 4 forgotten, line 2 is `5 1 0 5 5`.
2. The leap rule stands in one place. `days_in_month` calls `is_leap` for February (a function can call another one by its name: PY-18, PY-21) and asks `month in (4, 6, 9, 11)` for 30 days (PY-12). A month missing from the list shows in line 2: with June gone line 2 is `5 1 3 0 0`, with July added it is `5 1 3 5 0`.
3. `weekday` counts with loops (PY-13, PY-16). `range(2000, year)` stops before the year itself, because the current year is not a whole year yet; with `year + 1`, line 2 is `0 3 5 0 1`. The same for `range(1, month)`: with `month + 1` it is `1 2 4 1 3`. The day itself is `day - 1` days after the first; without the `- 1` line 2 is `6 2 4 0 1`. The anchor is 5; with Friday (4) as the anchor it is `4 0 2 5 6`, and with 365 days for every year it is `5 1 4 6 3`. With `/` in place of `%` the line shows decimals.
4. Everything that gives an answer **returns** it (PY-19). If `is_leap` prints instead, the five answers come as five lines (`False`, `True`, `True`, `False`, `True`, each printed by its own call) and the line that was meant to hold them reads `None None None None None`. If `weekday` prints and returns nothing, line 2 is the same kind of mess, and `weekday(year, month, 1) - week_start` fails with a `TypeError`. If `month_block` prints its rows itself and returns nothing, the first card appears once and then `show(...)` fails with `TypeError: 'NoneType' object is not subscriptable`. If `show` returns a row instead of printing it, no card appears at all.
5. The tally is changed in the main part only. A line `cards = cards + 1` inside a function fails with `UnboundLocalError`: a name made inside a function is a local name, a different one from the `cards` outside (PY-21). The function returns its result and the main part does the adding. A total of 116 means the leap day of 2024 was left out, and 118 means 2100 was taken as a leap year.
6. Slices cut the text: `"JanFebMarAprMayJunJulAugSepOctNovDec"[3 * (month - 1):3 * month]` for the month name (PY-6); a cut one character too long gives `NovD 2026`. `show` cuts `card[row * 20:(row + 1) * 20]` for `row` in `range(8)` (PY-6, PY-13); with 7 rows the last row is lost, and with a width of 21 every row slips.
7. The widths are fixed (PY-9): the title is `f"{title:<20}"` (a title that is not padded glues itself to the day names: `Nov 2026Mo Tu We Th`) and a day is `f"{day:>2}"` (written left, ` 1` would stand as `1 `). A blank cell is 2 spaces (with 1 space every row after it is shifted). There is one space after each cell except the last of a row. The card always has 6 week rows, 42 cells: with 35 cells the card is only 140 characters, the 30th of November 2026 falls off the card and its last row is empty.
8. Day 1 stands after `(weekday(year, month, 1) - week_start) % 7` blank cells. The `% 7` is needed when the month starts on a weekday before `week_start`: on the card of February 2024 with Saturday first, `3 - 5` is $-2$. Without `% 7`, cell $k$ shows day $k + 3$, so the card begins with `3 4 5 6 7 8 9` and **days 1 and 2 never appear**. With `+ week_start` in place of `- week_start` the card is also wrong. A program that treats only 0 and 6 as week starts fails on the card with 5.
9. The day names turn with the week start: `"MoTuWeThFrSaSu"[2 * j:2 * j + 2]` with `j = (week_start + i) % 7` for `i` in `range(7)`. If the names are never turned, the Sunday-first card still says `Mo Tu We ...`.
10. `week_start=0` is a default (PY-20). With a default of 6 the first and the last card turn into Sunday-first cards. The calls that need another value name it: `week_start=6`, `week_start=5`.
11. The prediction was written before the run, from a real calendar: the November 2026 card has its first day, the 1st, alone at the end of the first week row with Monday first, and at the start of the first row with Sunday first. And the plan notes put the functions in the order they were tested (`is_leap` before `days_in_month` before `weekday` before `month_block`).

**If you are stuck** (open only then)

- Build one function at a time, in the order of your plan, and print a few calls before you write the next one. For `is_leap` try the five years of line 1 and say the answer before you run.
- `days_in_month`: February asks `is_leap`. A function can call another one: the name `is_leap` is a name outside `days_in_month`, and PY-21 showed that a function can read a name from outside. The months with 30 days can be tested with `month in (4, 6, 9, 11)` (PY-12). Everything else has 31.
- `weekday`: 1 January 2000 is day 0 and has the number 5, and every day after it adds 1. So the answer is `(5 + days) % 7`, where `days` is how many days the date is after 1 January 2000. Make `days = 0` first. Add 365 or 366 for every year in `range(2000, year)`, add `days_in_month(year, m)` for every month in `range(1, month)`, and add `day - 1`. Print `weekday` for three dates you know before you build the card.
- A text grows like a total grows: `card = ""`, then `card = card + piece` (PY-4 joins text with `+`, PY-16 grows a total). A string never changes in place (PY-7), so each step makes a new one and keeps it under the old name.
- The title: a name for the long text of month names, sliced for the 3 letters (PY-6, with `3 * (month - 1)` and `3 * month`), then `+ " " + str(year)` (PY-4), then padded to 20 with `f"{title:<20}"` (PY-9).
- The day names: `"MoTuWeThFrSaSu"` has 2 letters for each weekday, so weekday number `j` is the slice `[2 * j:2 * j + 2]`. For the 7 columns take `j = (week_start + i) % 7`, and put a space after every name but the last.
- The weeks: let a loop run through the 42 cells, `for k in range(42)`. If `offset` cells stay blank before day 1, the cell `k` shows the day `k - offset + 1`. That is a real day only if it is between 1 and the length of the month (PY-10: `1 <= day <= length` is allowed, as in `1 < x < 10`). Put `f"{day:>2}"` in the card for a real day and 2 spaces for the others. Put one space after the cell unless `k % 7 == 6`.
- The offset is the number of columns between the first column and the weekday of day 1: `(weekday(year, month, 1) - week_start) % 7`. If that minus gives a negative number, PY-3 showed what `%` does: `-7 % 2` is 1, and `-2 % 7` is 5. Try it in the shell.
- Check the size: `len(card)` must be 160 before `show` touches it (PY-6 has `len`).
- `show`: a loop `for row in range(8)` that prints one slice of 20 characters (PY-6, PY-13).
- If Python says `UnboundLocalError` or `NameError` about `cards` or `days_total`, read PY-21 again: where is the name made, and where is it used?
- To run the file on Windows after installing from python.org, `py calendar_maker.py` works, as in PY-1. The program takes no input.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls from Python A, B, C and D, which come before Python E in the same subject. The plan said "cross: none".

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 105 minutes (the plan's estimate). Nobody has timed a learner. This gate has the most code of the five so far (about 60 lines, five functions); if 105 is short, it is your call.
- Today's task, `Primes`, is kept as Step 1 word for word. The gate does not use primes.

**Choices I made.**
- The plan said four functions. I added `show` as a fifth, so that `month_block` can be a function that only RETURNS text and printing stays separate: this is PY-19 (`return` against `print`) as a real constraint. A `month_block` that prints fails visibly (see the traps).
- **Why a card is one text of 160 characters and not several lines.** A line break (`\n`) is taught in no item of Python A to E (I searched the items). So the card is a fixed-width text that the learner builds with taught tools (PY-6 slices, PY-9 widths) and cuts into rows with a slice. The hall's printer takes such a text: it is the reason given in the task.
- **Why no `import`.** The check compares the learner's program with the standard library (`calendar`, `datetime`), and building these pieces is the point of the gate.
- **Why the weekday is counted and not calculated.** Counting uses exactly what Python D and E teach (loops, accumulators, functions that call functions). A closed formula (Zeller) is taught nowhere and would make the loops unnecessary. The task says so.
- **Why four cards, and why these.** Nov 2026 Monday-first has 6 week rows, the same month Sunday-first has 5. Feb 2024 is a leap February and starts on a Thursday. Feb 2100 is a February with no 29th and exactly 4 rows. The cards use three week starts (0, 6, 5), so a program that only knows Monday and Sunday fails.
- **A correction from the first draft.** My first card list had February 2024 with Monday first. A program without `% 7` in the offset passed it unnoticed, because November 2026 starts on a Sunday and so the offset was never negative. The mutant was run and NOT caught. February 2024 with Saturday first makes it negative ($3 - 5$), and now it is caught.
- **The tally is artificial and I say so.** `cards` and `days_total` exist to make PY-21 (a name inside a function and a name outside) a real constraint. The main part has four near-identical blocks on purpose: lists and loops over lists come in Python F, and this is the kind of repetition that makes a learner want them.
- **Constraints that pull against each other** (test 2 of the plan): `month_block` must hand its card back without printing, while the natural urge is to print inside (PY-19); the tally must be kept in main while the work is done in functions that cannot change it (PY-21); a card of a fixed 160 characters has to hold months that need 4, 5 or 6 week rows; and `weekday` has to be counted from 2000 while the date can be any day after it.
- The two sentences to deliver ask about the two places where the program can be wrong in a way that shows: the century rule and the wrap-around of the offset.
- The weekday function only has to work from 2000 on. The text says so, and `check.py` tests it on about 8 700 dates from 2000 to 2501 (every day of 2000 to 2012, then the first and last day of every month in steps of three years, and the edge years around 2100, 2200, 2300 and 2400).

**The traps, run (`check.py`, first line that differs).** 14 traps and 26 mutants were run; each differs from the expected output.
- The century rule forgotten (`year % 4 == 0` only): line 1 `True True True True True`; line 2 would end in 1; the last line `cards 4 days 118`.
- The 400 forgotten: `False False True False False`. The 4 forgotten: line 2 `5 1 0 5 5`.
- `print` in place of `return`: in `is_leap`, line 1 is `False` alone; in `weekday`, a `TypeError`; in `month_block`, one card and then `TypeError: 'NoneType' object is not subscriptable`; a `show` that returns a row prints no card.
- A counter changed inside a function: `UnboundLocalError: cannot access local variable 'cards' where it is not associated with a value` (the same text on Python 3.11, 3.12 and 3.13).
- `weekday`: the current year counted (`0 3 5 0 1`), the current month counted (`1 2 4 1 3`), no `- 1` (`6 2 4 0 1`), `/` for `%` (decimals).
- No `% 7` in the offset: the Saturday-first card of February 2024 starts with `3 4 5 6 7 8 9`, days 1 and 2 are missing.
- Week start 5 not handled: the card of February 2024 shows `Mo Tu We ...`.
- 26 mutants (anchor Friday, every year 365 days, `+ week_start`, cell width 3, a day on the left, a blank cell of one space, five week rows, a title not padded or padded on the left, the header never turned, a wrong list of 30-day months (three kinds), February always 28 or always 29, a day shown without the lower or the upper test, a wrong separator, a wrong cut of the month name, a default of Sunday, a total that counts cards, a total that forgets the leap day, seven rows, rows of 21, a wrong year in line 1, a card counter that is not updated) are each caught by at least one line.
- The reference was compared with the standard library (`calendar.TextCalendar`, `calendar.isleap`, `calendar.monthrange`, `datetime.date.weekday`): the whole 35-line output; `is_leap` for the years 1 to 3000; `days_in_month` for 6012 months; `weekday` for 8721 dates; `month_block` for 12 732 cards (every month of 2000 to 2150 with all 7 week starts, and far years). No difference.

**Not taught.** A function that calls another function (`days_in_month` asks `is_leap`, `weekday` asks both, `month_block` asks `weekday` and `days_in_month`) is shown in no item of Python E. PY-21 shows a function reading a name from outside (`h()` reads `x`), and the name of a function is such a name. The hint says so in one sentence. A line that starts with `#` is not taught in any item (the same gap as in the other gates; the task says it in one sentence). Using a text as a thing that grows (`card = card + ...`) is not taught as such: PY-4 joins text with `+` and PY-16 grows a number, and the hint puts the two together. `+=` is not used.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done Python A to E can plan and finish this in 105 minutes. The 35 lines are compared by eye, which is slow for a learner; a learner can paste the text of the hidden output into a file and compare line by line in an editor if they want.
