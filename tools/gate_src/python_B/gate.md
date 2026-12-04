# `python/B` Text: hard gate (PYG-2)

Written at checkpoint 16 (29 Nov 2026). The tag `PYG-2` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Registration desk** (hard version) · region `python/B` · tag `PYG-2` · time seed 75 minutes (estimate)

Uses: PY-6, PY-7, PY-8, PY-9

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3, PY-4, PY-5 | `/` to turn cents into a money amount; `int()` on text; `input()` |

Needs next: nothing new. Python A comes before Python B in the same subject, so this pull is free (the lock that exists today).

### Step 1: the small task (today's task, unchanged)

Task: A form gives the text `"  aDA   loVELACE  "` (stray spaces, mixed capitals). Write a program that reads one such line with `input()` and prints the name tag `Lovelace, Ada` (surname first, only the first letter of each name a capital) and, on the next line, the initials `A.L.`. Run it for that line and for `"  gRACE   hOPPER "`.

### Step 2: the gate. The roll that has to line up

A two-week workshop has a registration desk. For each attendee the desk takes one line, typed by hand, so stray spaces and wrong capitals can be anywhere. The line has four fields, separated by semicolons: the name (two words, first name then surname), a country code, the number of days, and the fee in cents. The desk prints a badge for the attendee, and one line for the paper roll that the accountant files. The roll lines are stacked 200 high, so every one must be exactly 40 characters wide or the columns slide.

The workshop's house style for names: in each name only the first letter is a capital and every other letter is small, even after a hyphen. You are writing the desk program.

Constraints:

1. **One line in.** Read one line with `input()`, with no prompt text, and read it once. For example `"  aDA   loVELACE ; ind ;  3 ; 1234567 "` (type the text between the quotes).
2. **House style.** In each of the two names, the first letter is a capital and every other letter is small. `gONZALEZ-rUIZ` becomes `Gonzalez-ruiz`.
3. **The badge.** Line 1 is `Surname, Given`. Line 2 is the initials, with a full stop after each one: `A.L.`
4. **The code.** On the roll the country code is always three capital letters.
5. **The fee.** The fee arrives in cents and prints as money, with commas between the thousands and two decimals: 1234567 cents is `12,345.67`, and 5 cents is `0.05`.
6. **The roll line** is line 3, and it is exactly 40 characters. It has four columns, one after the other, with nothing between them: the badge name 18 wide, on the left; the code 5 wide, on the right; the days 4 wide, on the right; the money 13 wide, on the right. A badge name longer than 18 characters is cut at 18 on the roll (the badge itself keeps the whole name).
7. **Check the width.** Line 4 prints the length of the roll line. It must say 40 for every attendee.
8. **Plan first, then predict.** Before you write any code, write your plan in 3 to 5 lines at the top of the file. (A line that starts with `#` is a note: Python skips it.) Also work out by hand, on paper, the roll line for the first line below, counting the columns. Then write the program, run it, and compare.

Run the finished program six times, typing one of these lines each time (the text between the quotes):

1. `"  aDA   loVELACE ; ind ;  3 ; 1234567 "`
2. `"gRACE   hOPPER;usa;4;  98765"`
3. `" mARIA   gONZALEZ-rUIZ ;  esp ; 12 ; 500 "`
4. `"ALAN   TURING ; gbr ; 7 ; 5"`
5. `"  eMMY nOETHER ;GER; 10 ; 123456789  "`
6. `" jI    wU ; chn ; 2 ; 100000 "`

Deliver: `desk.py`, the six outputs of four lines each, and two sentences: which part of your program stops the long name in the third line from breaking the roll, and what would the roll line look like without it?

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so these outputs must match exactly.

**Check numbers**

- Step 1: `Lovelace, Ada` and `A.L.`; then `Hopper, Grace` and `G.H.`.
- The width: $18 + 5 + 4 + 13 = 40$.
- For the first line, cutting at the semicolons gives four pieces: `'  aDA   loVELACE '`, `' ind '`, `'  3 '` and `' 1234567 '`. The name piece, cut with no argument, gives `['aDA', 'loVELACE']`.
- The six outputs. The ruler is not printed; it is here only to count the columns.

```text
1234567890123456789012345678901234567890
```

Line 1:

```text
Lovelace, Ada
A.L.
Lovelace, Ada       IND   3    12,345.67
40
```

Line 2:

```text
Hopper, Grace
G.H.
Hopper, Grace       USA   4       987.65
40
```

Line 3:

```text
Gonzalez-ruiz, Maria
M.G.
Gonzalez-ruiz, Mar  ESP  12         5.00
40
```

Line 4:

```text
Turing, Alan
A.T.
Turing, Alan        GBR   7         0.05
40
```

Line 5:

```text
Noether, Emmy
E.N.
Noether, Emmy       GER  10 1,234,567.89
40
```

Line 6:

```text
Wu, Ji
J.W.
Wu, Ji              CHN   2     1,000.00
40
```

**What a good answer shows**

1. The line is cut at the semicolons first, and every field is cleaned on its own (PY-8, PY-7). The name piece is cut with `.split()` and no argument, where a run of spaces is one cut. With `.split(" ")` the first line gives `['aDA', '', '', 'loVELACE']`, the second name is an empty text, and picking its first letter fails with an `IndexError`.
2. Nothing changes in place. Every result of `.strip()`, `.upper()` and the like is stored under a name; a line such as `code.strip()` on its own does nothing, and `given[0] = "A"` raises a `TypeError` (PY-7).
3. The capitals are built from slices: the first letter with `.upper()`, joined to the rest, `[1:]`, with `.lower()` (PY-6, PY-7). The ready-made `.title()` is the trap in the third line: it puts a capital after the hyphen and gives `Gonzalez-Ruiz`, which breaks the house style.
4. The initials are the first letters of the two cleaned names, with a full stop after each.
5. The money is the cents divided by 100 (Python A), then `:,.2f` (PY-9): the comma first, then the decimals. Without the division the first line shows `1,234,567.00`; without the comma it shows `12345.67`; and 5 cents has to show as `0.05`, not `0.5`.
6. The roll has four columns, each with its side (`<` or `>`) and its width (PY-9). A value that is wider than its column is not cut by the format (PY-9), so the third line gives a roll of 42 characters unless the name is cut first. A slice does the cut, `[:18]`, and a slice never fails when a name is shorter than 18 (PY-6).
7. The printed length is a check the program makes on itself: if it ever says 41 or 42, the roll slides. A program that says 40 for all six lines has the columns right.
8. The plan comes before the code, and the hand-made roll line for the first line shows that the learner has counted the columns before the machine does.

**If you are stuck** (open only then)

- `.split()` gives a list. Pick one piece with a number in square brackets, as you pick a letter from text: with `names = ...split()`, `names[0]` is the first piece and `names[1]` is the second. (Lists come properly in PY-22. The Step 1 task needs the same thing.)
- Cut at the semicolons with `.split(";")`. The pieces keep their stray spaces, so clean each one.
- `word[0]` is the first letter and `word[1:]` is everything after it (PY-6).
- A format has a side, then a width: `f"{text:<18}"` is 18 wide with the text on the left, and `f"{text:>5}"` is 5 wide with the text on the right. You can build the money text first and then give it a width.
- `text[:18]` keeps the first 18 characters, and the whole text if it is shorter.
- To run the file on Windows after installing from python.org, `py desk.py` works, as in PY-1. The program waits. Type the line, including its spaces, and press Enter.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls only from Python A, which comes before it in the same subject.

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 75 minutes (the plan's estimate). Nobody has timed a learner.
- Names are exactly two words, and the code is exactly three letters on the roll. I kept it to that so that no loop and no `if` is needed: neither is taught before Python C and D.

**A gap in the items that this gate shows (it was already there before).** Picking one piece out of a list (`names[0]`) is first taught in PY-22 (Python F). Python B teaches `.split()` but says that lists come later and that for now you only print them and count the pieces. Today's Step 1 (the Name tag, unchanged as you asked) needs that very thing: with only PY-6 to PY-9 you can slice text, but you cannot get "the second word" without `.find` (taught nowhere) or a list index. So the learner has to carry the square brackets over from text to a list. I put it in the hints and did not change the task. Options for you: leave it as it is, or have PY-8's explanation show `parts[0]` once (items are Tier 1 FINAL, so I changed nothing). `tools/audit_taught.py` now detects this case by itself and says so.

**Other things not taught.** A line that starts with `#` is not taught in any item (the same gap as in PYG-1). `.title()` is taught nowhere, and the house style makes it wrong anyway (it capitalises after a hyphen).

**Choices I made.**
- Only formats that PY-9 shows are used: a side with a width (`:<8`, `:>8`) and `:,.2f`. The money is built as text first and then padded, so the combination `:>13,.2f` (width with commas and decimals in one go, which no item shows) is not needed.
- A `str` can be padded with `>`: `f"{'3':>4}"` works. PY-9's own example pads text with `<` and `>`.
- The third attendee is there for two traps at once: the hyphen (`.title()`) and the length (a name of 20 characters in a column of 18).
- `cents / 100` with `:,.2f` was compared with exact decimal arithmetic for 2,002,009 amounts (all of 0 to 999,999 and every 997th up to 999,999,999): no difference. So the float is safe for this gate.

**The traps, run (`check.py`).** Each of these differs from the expected output.
- `.split(" ")` on the name: `IndexError: string index out of range` on the first line.
- `.title()`: `Gonzalez-Ruiz, Maria` and a clipped `Gonzalez-Ruiz, Mar` on the third line.
- No cut of the long name: the roll is 42 characters, and the printed length says 42.
- `strip` and `upper` as lines on their own: the code stays ` ind ` and the roll shows `ind`, not `IND`.
- No commas: `12345.67`. Cents not divided: `1,234,567.00`. Fee left as text: `TypeError: unsupported operand type(s) for /: 'str' and 'int'`.
- Changing a letter in place: `TypeError: 'str' object does not support item assignment`.
- Days padded on the wrong side: `IND3` runs together.
- Seven mutants (no last full stop, a column 17 wide, code not in capitals, cut at 19, rest of the name not made small, fee divided by 10, a fee column of 12) are each caught by at least one of the six lines.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done only Python A and B can plan and finish this in 75 minutes.
