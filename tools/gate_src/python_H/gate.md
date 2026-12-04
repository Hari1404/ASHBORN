# `python/H` Getting unstuck: hard gate (PYG-8)

Written at checkpoint 20 (29 Nov 2026). The tag `PYG-8` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/`, `given.py` and `check.py`.

---

## What the learner sees

**Debug the vector toolkit** (hard version) · region `python/H` · tag `PYG-8` · time seed 105 minutes (estimate)

Uses: PY-31, PY-32, PY-33, PY-34

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3, PY-4 | `**` is done before `/`, and brackets go first (the quiet bug and its fix); `int(3.9)` is 3: it cuts, it does not round (the fix of the rounding bug) |
| Python C | PY-10, PY-11 | `==` and `<` in the tests; `if` for the guard |
| Python D | PY-13 | the `for` loop and its colon (the bug that stops the whole file) |
| Python E | PY-18, PY-19, PY-21 | eight functions that `return` their answers and call each other; `None` is what a function gives back when it returns nothing; a parameter hides the name outside |
| Python F | PY-22, PY-25, PY-27 | `points[0]`; `zip` and a list comprehension in `add`, `scale` and `length` |
| Python G | PY-29 | `sum(...)` of a list of numbers |
| Linear algebra A | LA-1, LA-2, LA-3, LA-4 | what "right" is: a vector is a list of numbers; adding, scaling and subtracting entry by entry (order matters); the length of (3, 4) is 5; a unit vector is a vector divided by its length; the distance is the length of the difference |

Needs next: **a new lock.** This gate needs `la/A` (Vectors as points and arrows) passed first: you can only tell that an answer is wrong if you know what a length and a distance are. It is the first of the 10 new locks that pull another subject (plan section 3.5). `tools/check_gate_plan.py` says OK with it.

### Step 1: the small task (today's task, unchanged)

Task: Save this program and run it. It has three bugs, and each shows itself as an `AssertionError` with its message. Read the message, find the bug (use `print` to look inside, and the documentation if you do not know what something does), fix it and run again; go on until it prints `all checks passed`. Do not change the `assert` lines.

```python
def count_vowels(text):
    n = 0
    for ch in text:
        if ch in "aeiou":
            n = n + 1
    return n


def second_largest(xs):
    xs.sort()
    return xs[-2]


def clean_name(raw):
    return raw.strip().title


assert count_vowels("Education") == 5, "count_vowels"
data = [4, 9, 2, 7]
assert second_largest(data) == 7, "second_largest"
assert data == [4, 9, 2, 7], "second_largest changed its input"
assert clean_name("  ada LOVELACE ") == "Ada Lovelace", "clean_name"
print("all checks passed")
```

### Step 2: the gate. Debug the vector toolkit

A colleague wrote a small toolkit for vectors (lists of numbers) and went on holiday. It has eight functions, then ten lines that use them. The file does not work. Her note says: "five bugs, five different kinds, and I wrote no checks." The kinds: one stops the whole file before a single line runs; one is an error that Python reports far from the mistake; one gives a wrong number and no error at all; one comes from a wrong idea of what a Python function does; one is a case the code never thought of. Your job is to make the file print the right ten lines, and to leave behind three checks of your own, so that the next person can trust it.

Save this as `toolkit.py`, typed exactly as it is. (A line that starts with `#` is a note: Python skips it.)

```python
def add(a, b):
    return [x + y for x, y in zip(a, b)]


def scale(k, a):
    return [k * x for x in a]


def sub(a, b):
    return add(a, scale(b, -1))


def length(a):
    return sum([x * x for x in a]) ** 1/2


def distance(a, b):
    return length(sub(a, b))


def unit(a):
    n = length(a)
    return [x / n for x in a]


def hops(a, b):
    return round(distance(a, b))


def nearest(points, target):
    best = points[0]
    for p in points
        if distance(p, target) < distance(best, target):
            best = p
    return best


# ---- your three asserts go here ----


# ---- demo: do not change these lines ----
print("length of [3, 4]:", length([3, 4]))
print("length of [2, 3, 6]:", length([2, 3, 6]))
print("distance from [1, 2, 3] to [4, 6, 3]:", distance([1, 2, 3], [4, 6, 3]))
print("2a - b for a = [2, -1, 3] and b = [0, 4, -2]:", sub(scale(2, [2, -1, 3]), [0, 4, -2]))
print("unit of [3, 4]:", unit([3, 4]))
print("unit of [0, 0]:", unit([0, 0]))
print("hops from [0, 0] to [1.5, 2]:", hops([0, 0], [1.5, 2]))
print("hops from [1, 2, 3] to [4, 6, 3]:", hops([1, 2, 3], [4, 6, 3]))
print("hops from [0, 0] to [1, 1]:", hops([0, 0], [1, 1]))
print("nearest to [0, 4]:", nearest([[1, 5], [-1, 5], [0, 7]], [0, 4]))
```

What "right" means. Vectors are lists of numbers, and the two vectors of a pair have the same number of entries:

- `add(a, b)`: the vector of the sums of matching entries.
- `scale(k, a)`: every entry of `a` multiplied by the number `k`. The number comes first.
- `sub(a, b)`: `a` minus `b`, entry by entry.
- `length(a)`: the square root of the sum of the squares of the entries.
- `distance(a, b)`: the length of the difference of `a` and `b`.
- `unit(a)`: `a` divided by its length. A vector of length 0 has no direction to keep: for it, `unit` gives back `None`.
- `hops(a, b)`: the distance from `a` to `b` rounded to the nearest whole number, an exact half going up: 2.5 counts as 3 and 0.5 as 1.
- `nearest(points, target)`: the point of the list `points` that is closest to `target`. If two points are equally close, the one that comes first in the list wins.

No function changes the vectors it is given.

Constraints:

1. **What you may change.** The lines inside the eight functions, and the place for your asserts. You may not change the name of a function, its parameters or their order, add a function, add an `import`, or touch the ten lines after `# ---- demo`. No `try` and no `except` are needed.
2. **Predict first.** Before you run anything, work out on paper the ten lines the demo should print, from the vector ideas of LA-1 to LA-4 and not from the program (what the file prints may be wrong). A length prints as Python writes a decimal, `5.0`, and your paper may say 5: the same number.
3. **Three asserts of your own** (PY-34), written before the first run, in the place the note shows, between the functions and the demo. Each is one fact that you worked out by hand from the vector ideas, never a number copied from what the program printed (that tests nothing). Each has a message. Choose them to catch the bugs that a plain run does not name for you: a wrong number with no error, a wrong idea about a function, and a case the code did not think of.
4. **Fix one bug at a time and run after each fix.** After every run write one line: what the run showed, which line Python (or you) pointed at, and which line the bug was really on. These five lines are the bug log. For a bug that comes from a wrong idea about a function, read what the function does from `help(...)` or the Python documentation (PY-33); do not try numbers until the line matches.
5. **The output.** When the file is right it prints exactly 10 lines, the demo lines, and nothing else: the asserts print nothing, and no `print` you added for looking inside may be left in the file. Spaces at the end of a line do not count.
6. **The `-O` experiment** (PY-34). When the file is right, put the length bug back on purpose (write `** 1/2` where your fix was). Run `python toolkit.py`, then `python -O toolkit.py` (on Windows, `py toolkit.py` and `py -O toolkit.py`). Then take the bug out again.

Deliver: `toolkit.py` (fixed, with your three asserts), its 10 lines of output, the bug log (five lines), the 10 lines you worked out before the first run, and three answers. (1) The error of the second bug came with a traceback of four `File` lines: which one is the line where Python raised the error, which one is the line where the mistake really was, and how did the traceback tell you? (2) After you fixed `length`, the line `hops from [0, 0] to [1.5, 2]` changed: what did it say before and after, and why was the old answer right although `hops` was wrong? (3) What did the two runs of the `-O` experiment show, and what does that say about when an assert can be trusted?

---

## Answer (hidden until opened)

There is no single answer to type in. The vectors are fixed, so this output must match exactly (spaces at the end of a line do not count). It has 10 lines:

**Check numbers**

```text
length of [3, 4]: 5.0
length of [2, 3, 6]: 7.0
distance from [1, 2, 3] to [4, 6, 3]: 5.0
2a - b for a = [2, -1, 3] and b = [0, 4, -2]: [4, -6, 8]
unit of [3, 4]: [0.6, 0.8]
unit of [0, 0]: None
hops from [0, 0] to [1.5, 2]: 3
hops from [1, 2, 3] to [4, 6, 3]: 5
hops from [0, 0] to [1, 1]: 1
nearest to [0, 4]: [1, 5]
```

- Step 1: the failures come in this order: `count_vowels` (the capital E is not in `"aeiou"`: use `ch.lower()`); `second_largest changed its input` (`.sort()` sorts the caller's list in place: use `sorted(xs)[-2]`); `clean_name` (`.title` without brackets is the method itself, not its result: write `.title()`); then `all checks passed`.
- The ten lines worked out by hand, before any run:

```text
1. length of [3, 4]:        9 + 16 = 25, root 5                               prints 5.0
2. length of [2, 3, 6]:     4 + 9 + 36 = 49, root 7                           prints 7.0
3. distance:                [1, 2, 3] to [4, 6, 3] is (3, 4, 0), length 5     prints 5.0
4. 2a - b:                  2a = (4, -2, 6); (4 - 0, -2 - 4, 6 - (-2))        prints [4, -6, 8]
5. unit of [3, 4]:          divide by 5                                       prints [0.6, 0.8]
6. unit of [0, 0]:          length 0, no direction                            prints None
7. hops to [1.5, 2]:        2.25 + 4 = 6.25, root 2.5, a half goes up         prints 3
8. hops to [4, 6, 3]:       the distance is 5, a whole number                 prints 5
9. hops to [1, 1]:          2, root 1.414, below a half                       prints 1
10. nearest to [0, 4]:      squared distances 2, 2 and 9: a tie, first wins   prints [1, 5]
```

  The squares for line 10: [1, 5] is (1, 1) away, [-1, 5] is (-1, 1) away and [0, 7] is (0, 3) away, so 2, 2 and 9. The first two are equally close and the first one wins.

- **The five bugs** (the line numbers are those of the file as given):

| # | Kind | How it shows | Where Python points | Where the bug is | The fix |
|---|---|---|---|---|---|
| 1 | stops the whole file | `SyntaxError: expected ':'`, nothing printed | line 32, `for p in points` | the same line | add the colon |
| 2 | an error far from the mistake | `TypeError: 'int' object is not iterable`, after two printed lines | line 6, in `scale` (the last of four `File` lines) | line 10, in `sub`: `scale(b, -1)` | `scale(-1, b)`: the number comes first |
| 3 | a wrong number, no error | wrong numbers on five lines, 12.5 where 5.0 belongs | nowhere | line 14, in `length`: `** 1/2` | `** 0.5` (or `** (1/2)`) |
| 4 | a wrong idea of a function | no error; the line for 2.5 reads 2 instead of 3, but only after bug 3 is fixed | nowhere | line 27, in `hops`: `round(...)` | `int(distance(a, b) + 0.5)` |
| 5 | a case never thought of | `ZeroDivisionError: float division by zero` | line 23, in `unit` | not one wrong line: a test is missing before the division | `if n == 0:` and `return None` |

- **The way the errors come** if you fix each bug as soon as you meet it, with no asserts yet:

  **Run 0, the file as given.** Nothing is printed: `SyntaxError: expected ':'` at line 32. Python reads the whole file before it runs any line (PY-31), so none of the ten demo lines starts. Fix: the colon.

  **Run 1.** Two lines print, and both are already wrong (no error says so):

```text
length of [3, 4]: 12.5
length of [2, 3, 6]: 24.5
```

  Then a traceback of four `File` lines: `line 44, in <module>` (the `distance` line of the demo), `line 18, in distance`, `line 10, in sub`, `line 6, in scale`, and the last line `TypeError: 'int' object is not iterable`. Read it from the bottom (PY-31): the error was raised in `scale`, at the comprehension `for x in a`, where `a` is the number -1. But `scale` is right. The line above it in the chain, in `sub`, is the one that called `scale` with the arguments the wrong way round, and the `def` line of `scale` shows it: the number comes first.

  **Run 2.** Five lines print, four of them wrong:

```text
length of [3, 4]: 12.5
length of [2, 3, 6]: 24.5
distance from [1, 2, 3] to [4, 6, 3]: 12.5
2a - b for a = [2, -1, 3] and b = [0, 4, -2]: [4, -6, 8]
unit of [3, 4]: [0.24, 0.32]
```

  Then `ZeroDivisionError: float division by zero`, raised at line 23 in `unit` (called from line 47, the `unit([0, 0])` line). On Python 3.11 the traceback has one more `File` line, `in <listcomp>`, because 3.11 shows a list comprehension as a call of its own; on 3.12 and 3.13 there is no such line. The line that raised the error is right. What is wrong is something missing: a test before the division. Fix: `if n == 0:` and `return None`.

  **Run 3.** No error at all, and ten lines print. Five of them are wrong:

```text
length of [3, 4]: 12.5
length of [2, 3, 6]: 24.5
distance from [1, 2, 3] to [4, 6, 3]: 12.5
unit of [3, 4]: [0.24, 0.32]
hops from [1, 2, 3] to [4, 6, 3]: 12
```

  All five come from the one bug in `length`: `25 ** 1/2` is `(25 ** 1) / 2`, which is 12.5, because `**` is done before `/` (PY-3). Brackets, or the number 0.5, fix it. Nothing in the run says so: the learner knows the lengths from LA-3, or prints the sum inside `length` (PY-32). The line for hops to [1.5, 2] reads 3 here, which is the RIGHT answer, and the code is still wrong (see run 4).

  **Run 4.** Nine lines are right and one has changed: `hops from [0, 0] to [1.5, 2]: 2` instead of `3`. Before the fix the length was 6.25 / 2 = 3.125, and that rounds to 3: right for the wrong reason. Now the distance is exactly 2.5, and `round(2.5)` is 2: when a value is exactly half way, `round` goes to the even neighbour (PY-33: `round(0.5)`, `round(1.5)`, `round(2.5)` and `round(3.5)` give `0 2 2 4`). The documentation of `round` says so. Fix: `int(distance(a, b) + 0.5)`: add a half and cut off the decimals (PY-4: `int(3.9)` is 3), and a half always goes up.

  **Run 5.** The ten check numbers.

**What a good answer shows**

1. **A syntax error stops everything, so it comes first** (PY-31). It names the line and says what is missing, and the ten demo lines never start. A fix that looks right but sits on the wrong line, such as a colon after `points[0]`, leaves the error where it was.
2. **The traceback names the chain, and the mistake is one step above where the error was raised.** The chain is `distance`, `sub`, `scale`, three calls deep (four from `hops`). Fixing the wrong end looks tempting: if `scale` is changed to take `(a, k)`, the call in `sub` now works, but the demo line `scale(2, [2, -1, 3])` then stops with `TypeError: 'int' object is not iterable`, one call deep. Another way to write `sub` also stops the error: `add(scale(-1, a), b)`. It is `b - a`. The distance cannot see it (the length of a vector and of its opposite are the same), and only the line for `2a - b` shows it, as `[-4, 6, -8]` (LA-1: order matters, the vector from P to Q is Q minus P).
3. **A bug with no error is found by knowing the right number.** `length([3, 4])` printing 12.5 can only be called wrong by someone who knows it is 5 (LA-3), which is why the gate pulls in `la/A`. All five wrong lines of run 3 come from one cause. Looking inside (PY-32), for example `print(sum([x * x for x in a]))` as the first line of `length`, shows 25 and points at the next step.
4. **Luck hides the quiet bugs.** With the `** 1/2` bug, `length([2, 0])` is 4 / 2 = 2.0, which is right, and so is `length([0, 0])`. An assert on either holds although the code is wrong. And an assert with a number copied from the output, `assert length([3, 4]) == 12.5`, holds on the bug and fails on the fix: that is the one thing an assert must not be.
5. **The wrong idea about a function is shown by exactly half.** With `round`, a half goes to the even neighbour: `round(1.5)` is 2 and `round(3.5)` is 4, which are right by luck, and `round(0.5)` is 0 and `round(2.5)` is 2, which are wrong. So `assert hops([0, 0], [0, 1.5]) == 2` holds on the bug, and `assert hops([0, 0], [0, 0.5]) == 1` fails on it. Three wrong fixes are caught by the demo lines: `round(d + 0.5)` and `int(d) + 1` both turn the whole number 5 into 6 (line 8), and `int(d + 0.6)` turns the distance 1.414 into 2 (line 9). A nudge such as `round(d + 0.0001)` passes all ten lines, and is still wrong for a distance of 2.49996: the ten lines cannot see it, and what keeps it out is the documentation, not the numbers.
6. **The missing guard is a test, not an assert.** `assert n != 0, "zero vector"` stops the demo with `AssertionError: zero vector` in a normal run, and with `-O` the assert is gone and the `ZeroDivisionError` is back (PY-34: an `assert` is for your own checks, never for a case that can really happen). `if a == 0:` compares a list with a number and is never true. `return a` gives `[0, 0]`, and making the length 1 gives `[0.0, 0.0]`; the task says `None`.
7. **Three asserts that work, and what each catches.** One set that does it (`== None` is the form that the items allow: `is None` is the usual one, and no item teaches it):

```python
assert length([3, 4]) == 5, "length of [3, 4]"
assert hops([0, 0], [1.5, 2]) == 3, "hops over a half"
assert unit([0, 0]) == None, "unit of the zero vector"
```

  The file with ONE bug put back, run both ways:

| Bug put back | `python toolkit.py` | `python -O toolkit.py` |
|---|---|---|
| the length bug (`** 1/2`) | `AssertionError: length of [3, 4]` | prints all ten lines, no error; the first reads `length of [3, 4]: 12.5` |
| the `round` bug | `AssertionError: hops over a half` | prints all ten lines, no error; line 7 reads `2` |
| no guard | `ZeroDivisionError: float division by zero` (the assert line itself dies: nothing false was found, the call crashed) | the same error, at the `unit([0, 0])` line, after five lines |
| the swap in `sub` | `TypeError`, four calls deep: `hops`, `distance`, `sub`, `scale` | `TypeError`, three calls deep, at the `distance` line, after two lines |
| the colon | `SyntaxError: expected ':'` | the same |

  Another good assert for the length bug is `assert unit([3, 4]) == [0.6, 0.8]`. One that calls `distance([1, 2, 3], [4, 6, 3])` fails the same way, but with the swap bug still in it shows the `TypeError` and not a false assert: an assert that calls a function that crashes shows the crash.
8. **`-O` makes a quiet bug quiet again.** With `** 1/2` back, `python toolkit.py` stops at your assert, and `python -O toolkit.py` runs to the end with no error and prints 12.5 on the first line. `-O` removes every `assert`, so a run under `-O` has checked nothing: it is the same as the example of PY-34, where `assert 1 == 2, "boom"` ends with `AssertionError: boom` in a normal run and the file under `-O` goes on and prints `still running`. This is why an assert is for your own checks while you work and never for checking what a user typed.
9. **The prediction was written before the first run.** The ten numbers of the hand work above, including the tie in line 10 and the `None` in line 6, are what you compare the output with, line by line. The comparison is what finds the quiet bugs.
10. **The bug log is five lines**, one for each row of the table above: what the run showed, where Python pointed (or `nowhere`), where the bug was.

**If you are stuck** (open only then)

- Make the file run first. The `SyntaxError` names the line; read the sentence after the name.
- A traceback is read from the bottom (PY-31). The last line names the error. The line above it says where it was raised, and the lines above that say who called. When the function that raised the error looks right, the mistake is in the call: put the arguments of the call beside the `def` line of the function it calls, one by one.
- A wrong number and no error: print inside (PY-32). In a scratch file run `print(25 ** 1/2)` and `print(25 ** (1/2))` and see which of them is 5.0.
- "A function does not do what I thought": at the `>>>` prompt, `help(round)`, and read the sentence about a value that is exactly half way (PY-33). `int(...)` cuts the decimals (PY-4); to send a half up, add the half before you cut.
- The zero vector: what does `unit` divide by? Put a `print(n)` before the division and run `unit([0, 0])`. A function that returns nothing gives `None` (PY-19); here you give it on purpose.
- Your asserts: `assert length([3, 4]) == 5, "length of [3, 4]"`, the part after the comma is the message. Facts you can work out by hand: the lengths of (3, 4) and (2, 3, 6), the distance of (1, 2, 3) to (4, 6, 3), the unit vector of (3, 4), and what `unit` does with a vector of length 0.
- Windows: `py toolkit.py`, as in PY-1; with the option, `py -O toolkit.py`.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** One: `python/H` needs `la/A` (PYG-8 after LAG-1). It was in the plan (plan section 3.5; the first of the 10). `tools/audit_taught.py` takes the items of `la/A` as allowed for this gate (9 regions, 38 items: Python A to H and LA-1 to LA-4), so the check "is everything the solution uses taught" is done against them. **The cascade, which section 10 of the plan names:** the next region of a subject waits for the gate before it. With this lock, `la/A` must be passed before Python I, and NumPy A needs Python I, so most of what follows waits. This is the first lock to soften if Hari agrees (the gate would still need the vector ideas, but the order could be a soft hint).

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 105 minutes (the plan's estimate). Nobody has timed a learner. The file is about 50 lines; the learner writes three asserts, a prediction of ten lines, a five-line bug log and three answers.
- Today's task, `Fix three bugs`, is kept as Step 1 word for word. The gate does not reuse its code.

**Choices I made.**
- **Five bugs of five kinds, and they hide each other.** A syntax error stops the file before anything runs; the quiet bug in `length` prints two wrong numbers before the `TypeError` appears; the same quiet bug makes the `round` bug look right (3.125 rounds to 3) until it is fixed, so the line for 2.5 first reads right and then reads wrong. Fixing one bug can show the next. The learner who predicted the ten lines on paper sees this at once; a learner who only trusts what the file prints will take the 3 for right and then think the fix of `length` broke something.
- **A toolkit where functions call functions.** `distance` calls `sub`, `sub` calls `scale`, and `hops` and `nearest` call `distance`. So the `TypeError` is raised three calls deep from `distance` and four from `hops`: it is the only way to make "read the call chain" (PY-31) real, because PY-31's own example has two frames.
- **`None` for the zero vector.** `raise`, `try` and `except` appear in no item of Python A to H, so the guard has to be an `if` and a `return`. `None` was chosen over returning the zero vector because a `[0, 0]` or `[0.0, 0.0]` would make the check numbers depend on an int against a float; `None` can only come from the learner's own `return None`.
- **A half-up rule for `hops`.** The task has to say that a half goes up, because that is the only way a learner can know that `2` is wrong: it is the spec that disagrees with `round`, and the documentation of `round` (PY-33) explains why.
- **Each of the ten demo lines has a job.** Lines 1, 2 and 5: the quiet bug (and line 5 shows it through `unit`). Line 3: the quiet bug again, and the chain that raises the `TypeError`. Line 4: calls `sub` and `scale` directly, so it catches `scale` changed at the wrong end and `sub` written as `b - a`. Line 6: the zero vector. Line 7: the half (2.5), wrong with `round`, right by luck while `length` is wrong. Line 8: a whole number, 5, which catches `round(d + 0.5)` and `int(d) + 1`. Line 9: a distance below a half, which catches `int(d + 0.6)`. Line 10: a tie between the first two points, so a tidy-up to `<=` is seen.
- **The asserts stay in the same file.** `import` is shown once in PY-1 (`import sys`, as an example file) and is taught from PY-35, with your own file in PY-36, so the learner's three asserts sit between the functions and the demo. A failing assert stops the file before the demo prints, so with the asserts in place the first thing a learner sees is no longer the staircase above but the first assert that fails. Both routes are in the answer.
- **The app cannot check the asserts** (Q11, a passing gate is Hari's own tap after he compares). The model set and its table are what the learner compares against; `check.py` runs the table for real, normal and with `-O`.
- **The `-O` experiment is made deterministic**: the learner puts one named bug back in a finished file, so the two runs always show the same difference (a stop at the assert, and a clean run to the end).

**The traps, run (`check.py`, first line that differs).** 13 traps and 26 mutants were run, and the 5 bugs were put back one at a time; each differs from the expected output (an error counts). The reference was compared with a second way (`math.dist`, `math.hypot`, exact fractions for the half-up rounding and an exact nearest by squared distance) on 3 000 draws of random vectors: 24 000 calls of the eight functions, no difference, and no function changed its arguments. Step 1 was run for real, stage by stage, with the failures in the order its answer says.
- The wrong end of the call chain (`scale` takes `(a, k)`): `TypeError: 'int' object is not iterable` at the `2a - b` line. `sub` as `b - a`: `2a - b` reads `[-4, 6, -8]`.
- A guard as an `assert`: `AssertionError: zero vector`. A guard on the list: `ZeroDivisionError`. `return a`: `unit of [0, 0]: [0, 0]`. A length of 1: `unit of [0, 0]: [0.0, 0.0]`.
- `round(d + 0.5)` and `int(d) + 1`: `hops from [1, 2, 3] to [4, 6, 3]: 6`. `int(d + 0.6)`: `hops from [0, 0] to [1, 1]: 2`.
- A `print` left inside `length`: `in length [3, 4]` as the first line. `<=` in `nearest`: `nearest to [0, 4]: [-1, 5]`.
- **Not caught, on purpose:** `round(d + 0.0001)`. It passes all ten lines (`check.py` proves it on every run), and the gate text says so (point 5 of "what a good answer shows").
- The 26 mutants (an operator changed in a function, a vector or a label changed in a demo line, a demo line missing) are each caught by at least one line.

**Not taught.** A fractional power as a square root (`** 0.5`) is taught nowhere: PY-3 shows `2 ** 10`. The given line carries the idea and the fix is the bracket rule of PY-3, so nothing new is needed, but `** 0.5` is one step beyond. `is None` is not taught (PY-19 shows `None` as a value), so the model assert uses `== None`. A function that calls another function is shown in no item (the same gap as in PYG-5, PYG-6 and PYG-7). A traceback of four `File` lines goes one step beyond PY-31, whose example has two (the rule is the same). A traceback with a `<listcomp>` line (Python 3.11) is in no item, and the text says it. An assert that calls a function that crashes shows the crash and not `AssertionError`: not in PY-34. A line that starts with `#` is taught in no item (the same gap as in the other gates; the task says it in one sentence). `try`, `except`, `raise`, `import`, `math.sqrt`, `abs`, `isclose` and `is` are not used, because no item of Python A to H teaches them for this use.

**Not checked.** Windows (everything ran on Linux), including `py -O`. Python 3.14 (the wording of some error messages may change: the text quotes the messages of 3.11, 3.12 and 3.13). Whether a learner who has done Python A to H and linear algebra A can finish this in 105 minutes. Whether the learner's own three asserts are good: the app cannot tell, and the model set is the comparison. `zip` stops at the shorter list (`add([1, 2], [1, 2, 3])` gives `[2, 4]`): this is not one of the five bugs, because the task says the two vectors of a pair have the same number of entries; a learner who notices it has found a sixth thing, not a mistake.
