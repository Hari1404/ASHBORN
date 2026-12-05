# `python/J` Numbers on a computer: hard gate (PYG-10)

Written at checkpoint 23 (30 Nov 2026). The tag `PYG-10` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number, listing and line of code below was run (Python 3.11.15, 3.12.3, 3.13.14 and 3.14.6); the scripts are in `reference/`, `stream.py`, `make_stream.py`, `check.py`, `check_text.py` and `build_gate.py` (this text is built from `gate_template.md` and the run).

---

## What the learner sees

**Two small number tools** (hard version) · region `python/J` · tag `PYG-10` · time seed 90 minutes (estimate)

Uses: PY-39, PY-40, PY-41

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-1, PY-3, PY-4 | `python compass.py`; `**` (a root is a power: the hint says which); `float(...)` |
| Python B | PY-6, PY-7, PY-9 | `word[0]` and `.upper()` for the tape; an f-string with `:.6f` for the signal |
| Python C | PY-10, PY-11, PY-12 | comparisons and `if`; `not` and `and` in the test of the mean |
| Python D | PY-13, PY-16 | the loops; a total and a count that grow |
| Python E | PY-18, PY-19, PY-21 | five functions that `return` their answers and call each other; a name inside a function and the same name outside |
| Python F | PY-22, PY-23, PY-24, PY-27 | the list `readings` and `readings[0]`; `.append`; the pairs `(label, condition)` taken apart in a `for`; a list comprehension inside `length` |
| Python G | PY-28, PY-29 | the number of readings of each kind, counted in a dictionary with `.get` |
| Python H | PY-31, PY-34 | reading the error an experiment gives; `assert`, and what `-O` does to it |
| Python I | PY-35, PY-36 | `import math`; `from stream import readings` (your own file used as a module) |
| Linear algebra A | LA-1, LA-3 | a reading is a vector; its length is the root of the sum of the squares; a unit vector has length 1 |

Needs next: **no new lock.** `python/J` comes after Python A to I in its own subject, and `python/H` already needs `la/A` (PYG-8), so every region above is passed by the locks that exist. One new lock names `python/J`, on a later gate: NPG-3 needs PYG-10 passed (its checks compare decimals with a tolerance and handle `nan`: plan section 3.5). `tools/check_gate_plan.py` says OK.

### Step 1: the small task (today's task, unchanged)

Task: Write `close(a, b)`, which gives `True` when `a` and `b` agree to a relative tolerance of 1e-9 or an absolute tolerance of 1e-12 (use `math.isclose` with `rel_tol` and `abs_tol`). Write `mean_ignoring_nan(xs)`, which gives the mean of the numbers in `xs` that are not `nan`, and `nan` when there are none. Print `close(0.1 + 0.2, 0.3)`, `close(1e-13, 0.0)` and `close(1.0, 1.0000001)` on one line; then print `mean_ignoring_nan([1.0, nan, 3.0])` and `mean_ignoring_nan([nan])`, one per line (let `nan = float("nan")`).

### Step 2: the gate. Close enough

A small drone has a compass. Once a second it writes one reading: a vector of three numbers that should point the way the drone faces, so its length should be 1 (LA-3). The firmware writes every number to 10 decimals, so even a healthy reading does not have a length of exactly 1. And some readings are not healthy: a wire that came loose writes `nan`, an overflow writes `inf`, a dead sensor writes zeros or a little dust. The log of one flight is below. You will sort its 24 readings, work out the signal, and write tests of your own that say whether your tools can be trusted. Then you will find out what your tests do not see.

Save this as `stream.py` and do not change it. (`nan` and `inf` are made here too, as in PY-41. Your own program makes its own, with `float("nan")` and `float("inf")`: constraint 9 allows no other import.)

```python
"""The compass log of PYG-10: 24 readings, one per second, each a vector of three numbers.
Save this file as stream.py, in the folder of your program, and do not change it."""

nan = float("nan")
inf = float("inf")

readings = [
    [0.3333333333, 0.6666666667, 0.6666666667],
    [0.2857142857, -0.4285714286, 0.8571428571],
    [0.0, 0.6, -0.8],
    [nan, 0.0, 1.0],
    [-0.4444444444, 0.4444444444, 0.7777777778],
    [0.1111111111, 0.4444444444, 0.8888888889],
    [0.5, 0.5, 0.5],
    [0.1818181818, 0.5454545455, -0.8181818182],
    [0.0, 0.0, 0.0],
    [0.5454545455, -0.5454545455, -0.6363636364],
    [inf, 0.0, 0.0],
    [-0.0588235294, 0.7058823529, 0.7058823529],
    [0.0, 0.3846153848, 0.9230769235],
    [0.6, nan, nan],
    [0.0, 0.4705882362, 0.8823529429],
    [0.2307692308, -0.3076923077, 0.9230769231],
    [3e-17, -2e-17, 1e-17],
    [0.4705882353, 0.5294117647, -0.7058823529],
    [0.0, -inf, 0.0],
    [0.1333332667, -0.3333331667, 0.9333328667],
    [-0.1333333333, -0.6666666667, 0.7333333333],
    [nan, inf, 0.0],
    [6e-13, 0.0, 0.0],
    [2e-11, 0.0, 0.0],
]
```

You write one program, `compass.py`, in the same folder, and run it with `python compass.py`. Every reading is of exactly one **kind**. `close` is the function of Step 1: a relative tolerance of 1e-9, or an absolute one of 1e-12.

| Kind | A reading is of this kind when | Letter on the tape |
|---|---|---|
| `gap` | it has a `nan` in it (even if it also has an `inf`) | `G` |
| `overflow` | it has no `nan`, but it has an `inf` or a `-inf` | `O` |
| `dead` | its length is close to 0 | `D` |
| `unit` | its length is close to 1 | `U` |
| `stray` | it is none of the four above | `S` |

**Constraints**

1. **Plan first.** The first lines of `compass.py` are 3 to 5 lines that start with `#`. (A `#` makes the rest of the line a note for people: Python skips it.) They say which functions you will write and in what order.
2. **One `close`.** `close(a, b)` is the function of Step 1: `math.isclose` with both `rel_tol=1e-9` and `abs_tol=1e-12`. It is the only way the program asks whether two decimals are alike: no decimal is compared with another by `==` or `!=`, except against `inf` and in the two wrong facts `W1` and `W2` below.
3. **`length(v)`** gives the length of a list of numbers (LA-3). It prints nothing.
4. **`classify(v)`** gives one of the five words `"gap"`, `"overflow"`, `"dead"`, `"unit"` and `"stray"`, using `length` and `close`. It must not stop the program on any of the 24 readings.
5. **`mean_ok(xs)`** gives the mean of the numbers in `xs` that are neither `nan` nor `inf` nor `-inf`. When there are none it gives `nan` and does not stop with an error.
6. **`run_tests(cases)`** takes a list of pairs `(label, condition)`, the condition already worked out to `True` or `False`. For each pair it runs `assert condition, label` inside its own `try`, so that one failed fact does not stop the others. It gives back the list of the labels that failed, in the order of the list, and prints nothing.
7. **The facts.** Make a list `facts` of 12 pairs, labels `"T1"` to `"T12"` in order, each condition worked out from your own functions, as in this table. Make a second list `wrong` of 3 pairs, `"W1"` to `"W3"`: these three are false on purpose, because a harness that has never seen a failure has never been tested.

   | Label | The fact |
   |---|---|
   | `T1` | start at `0.0` and add `0.1` ten times in a loop (PY-39): the total is close to `1.0` |
   | `T2` | `0.1 + 0.2` is close to `0.3` |
   | `T3` | `1e-13` is close to `0.0` |
   | `T4` | `1.0` is not close to `1.0000001` |
   | `T5` | `1e12` is close to `1e12 + 100` |
   | `T6` | `inf` is close to `inf`, and `inf` is not close to `-inf` |
   | `T7` | `nan` is not close to `nan` |
   | `T8` | the length of the first reading, `readings[0]`, is close to `1.0` |
   | `T9` | the `mean_ok` of `[1.0, nan, 3.0]` is close to `2.0` |
   | `T10` | the `mean_ok` of `[2.0, inf, 4.0, nan, 6.0, -inf]` is close to `4.0` |
   | `T11` | the `mean_ok` of `[nan, inf]` is `nan` |
   | `T12` | `classify([nan, inf, 0.0])` is `"gap"`, `classify([0.0, -inf, 0.0])` is `"overflow"` and `classify([3e-17, -2e-17, 1e-17])` is `"dead"`: one fact, all three at once |
   | `W1` | `0.1 + 0.2 == 0.3` |
   | `W2` | `nan == nan` |
   | `W3` | `close(1.0, 1.1)` |

8. **The five lines.** The program prints exactly these five lines, each worked out by the program and not typed in. When no fact failed, the `tests:` line ends after the word `failed`; otherwise it goes on with a colon, a space and the failed labels, one space between them.

   ```text
   tape: <24 letters, one per reading, in the order of the log>
   count: unit <n>, stray <n>, dead <n>, gap <n>, overflow <n> (<n> readings)
   signal: <the mean of the lengths of all 24 readings, left out those that are nan or inf, with 6 decimals>
   tests: <n> run, <n> failed[: <labels>]
   harness check: 3 wrong facts given, reported: <the labels that run_tests gave back for wrong>
   ```

9. **Tools.** The only imports are `import math` and `from stream import readings`. No `statistics`, no `numpy`, and no `math.isinf` or `math.isfinite`: you write the test yourself.

**Part 1: predict.** Before you write any code, work out on paper, with LA-3 and the tolerances of Step 1, the kind of readings 1, 3, 7, 9, 22 and 24, and the length of reading 7 (reading 1 is the first line of the list, `readings[0]`; reading 24 is the last). Write your six words down: you compare them with the tape at the end.

**Part 2: write it and run it.** Plan, functions, facts, loop over the readings, five lines. Keep a copy of the version that prints the right lines (`cp compass.py compass_ok.py`, TM-5).

**Part 3: three experiments.** Each one changes one thing in `compass.py`, runs it, writes down what changed, and puts the thing back.

- **Experiment A.** In `close`, take out `, abs_tol=1e-12`. Which of the five lines change? Which facts fail?
- **Experiment B.** Change `abs_tol=1e-12` to `abs_tol=1e-9`. Which lines change? Does any fact fail? Then write a thirteenth fact `T13`, in the same way as the others, that fails with `1e-9` and passes with `1e-12`, and say what it tests that the twelve do not.
- **Experiment C.** Run `python -O compass.py` (PY-34). What do the `tests:` and `harness check:` lines show now, and what does that say about a harness made of `assert`s?

**Deliver:** `compass.py` printing the five lines, the six words of Part 1, one or two sentences for each experiment, and the line of `T13`.

---

## Answer (hidden until opened)

There is no single answer to type in. The readings are fixed, so these five lines must match exactly (spaces at the end of a line do not count):

**Check numbers**

```text
tape: UUUGUUSUDUOUUGSUDUOSUGDS
count: unit 12, stray 4, dead 3, gap 3, overflow 2 (24 readings)
signal: 0.782422
tests: 12 run, 0 failed
harness check: 3 wrong facts given, reported: W1 W2 W3
```

- Step 1: `True True False` (the third pair differs by 1e-7, far more than 1e-9 of their size); `2.0` (the mean of 1.0 and 3.0); `nan` (nothing is left to average).
- **Part 1, the six words:** reading 1 `unit` (its entries are 1/3, 2/3 and 2/3 to 10 decimals, whose squares add up to 1 up to that rounding: the table below says by how much), reading 3 `unit` (0.36 + 0.64 is exactly 1), reading 7 `stray` (three halves: 0.25 + 0.25 + 0.25 = 0.75, and the root of 0.75 is 0.8660254), reading 9 `dead` (all zeros), reading 22 `gap` (`nan` first, even though it also has an `inf`), reading 24 `stray` (its length is 2e-11: not 0 for a tolerance of 1e-12). They are the 1st, 3rd, 7th, 9th, 22nd and 24th letters of the tape: `U U S D G S`.
- The 24 readings, one by one. "Off" is how far the length is from the limit it was measured against: for a `unit` or `stray` near 1 it is `abs(length - 1)` against 1e-9; for a `dead` or a tiny `stray` it is the length itself against 1e-12. The lengths are worked out in exact arithmetic from the numbers as the computer stores them (0.6 is stored a hair off, PY-39), so reading 3 is off by 2e-17 and not by 0, although Python's own sum of its three squares rounds to exactly `1.0` (point 2 below).

| n | Reading | Length | Off | Kind |
|---|---|---|---|---|
| 1 | `[0.3333333333, 0.6666666667, 0.6666666667]` | `1.0000000000333` | `abs(length - 1)` = 3.3e-11 | `unit` |
| 2 | `[0.2857142857, -0.4285714286, 0.8571428571]` | `0.9999999999714` | `abs(length - 1)` = 2.9e-11 | `unit` |
| 3 | `[0.0, 0.6, -0.8]` | `1.0000000000000` | `abs(length - 1)` = 2.2e-17 | `unit` |
| 4 | `[nan, 0.0, 1.0]` | `nan` |  | `gap` |
| 5 | `[-0.4444444444, 0.4444444444, 0.7777777778]` | `0.9999999999778` | `abs(length - 1)` = 2.2e-11 | `unit` |
| 6 | `[0.1111111111, 0.4444444444, 0.8888888889]` | `0.9999999999889` | `abs(length - 1)` = 1.1e-11 | `unit` |
| 7 | `[0.5, 0.5, 0.5]` | `0.8660254037844` | not near 0 or 1 | `stray` |
| 8 | `[0.1818181818, 0.5454545455, -0.8181818182]` | `1.0000000000364` | `abs(length - 1)` = 3.6e-11 | `unit` |
| 9 | `[0.0, 0.0, 0.0]` | `0.0` | length = 0 | `dead` |
| 10 | `[0.5454545455, -0.5454545455, -0.6363636364]` | `1.0000000000727` | `abs(length - 1)` = 7.3e-11 | `unit` |
| 11 | `[inf, 0.0, 0.0]` | `inf` |  | `overflow` |
| 12 | `[-0.0588235294, 0.7058823529, 0.7058823529]` | `0.9999999999412` | `abs(length - 1)` = 5.9e-11 | `unit` |
| 13 | `[0.0, 0.3846153848, 0.9230769235]` | `1.0000000004615` | `abs(length - 1)` = 4.6e-10 | `unit` |
| 14 | `[0.6, nan, nan]` | `nan` |  | `gap` |
| 15 | `[0.0, 0.4705882362, 0.8823529429]` | `1.0000000019471` | `abs(length - 1)` = 1.9e-9 | `stray` |
| 16 | `[0.2307692308, -0.3076923077, 0.9230769231]` | `1.0000000000308` | `abs(length - 1)` = 3.1e-11 | `unit` |
| 17 | `[3e-17, -2e-17, 1e-17]` | `3.7e-17` | length = 3.7e-17 | `dead` |
| 18 | `[0.4705882353, 0.5294117647, -0.7058823529]` | `0.9999999999706` | `abs(length - 1)` = 2.9e-11 | `unit` |
| 19 | `[0.0, -inf, 0.0]` | `inf` |  | `overflow` |
| 20 | `[0.1333332667, -0.3333331667, 0.9333328667]` | `0.9999995000467` | `abs(length - 1)` = 5.0e-7 | `stray` |
| 21 | `[-0.1333333333, -0.6666666667, 0.7333333333]` | `0.9999999999933` | `abs(length - 1)` = 6.7e-12 | `unit` |
| 22 | `[nan, inf, 0.0]` | `nan` |  | `gap` |
| 23 | `[6e-13, 0.0, 0.0]` | `6.0e-13` | length = 6.0e-13 | `dead` |
| 24 | `[2e-11, 0.0, 0.0]` | `2.0e-11` | length = 2.0e-11 | `stray` |

- The twelve facts and the three wrong ones, as code (the loop that makes `total` comes first):

```python
total = 0.0
for i in range(10):
    total = total + 0.1

facts = [
    ("T1", close(total, 1.0)),
    ("T2", close(0.1 + 0.2, 0.3)),
    ("T3", close(1e-13, 0.0)),
    ("T4", not close(1.0, 1.0000001)),
    ("T5", close(1e12, 1e12 + 100)),
    ("T6", close(inf, inf) and not close(inf, -inf)),
    ("T7", not close(nan, nan)),
    ("T8", close(length(readings[0]), 1.0)),
    ("T9", close(mean_ok([1.0, nan, 3.0]), 2.0)),
    ("T10", close(mean_ok([2.0, inf, 4.0, nan, 6.0, -inf]), 4.0)),
    ("T11", math.isnan(mean_ok([nan, inf]))),
    ("T12", classify([nan, inf, 0.0]) == "gap" and classify([0.0, -inf, 0.0]) == "overflow" and classify([3e-17, -2e-17, 1e-17]) == "dead"),
]
wrong = [
    ("W1", 0.1 + 0.2 == 0.3),
    ("W2", nan == nan),
    ("W3", close(1.0, 1.1)),
]
```

- **Experiment A** (no `abs_tol`). Readings 17 and 23 stop being `dead` (their lengths, 3.7e-17 and 6e-13, are not close to 0 for a purely relative tolerance), so `dead` falls from 3 to 1 and `stray` rises from 4 to 6. Two facts fail, `T3` (`1e-13` against 0.0) and `T12` (the dust reading), and nothing else:

```text
tape: UUUGUUSUDUOUUGSUSUOSUGSS
count: unit 12, stray 6, dead 1, gap 3, overflow 2 (24 readings)
signal: 0.782422
tests: 12 run, 2 failed: T3 T12
harness check: 3 wrong facts given, reported: W1 W2 W3
```

- **Experiment B** (`abs_tol=1e-9`). The `tests:` line does not change: **no fact fails**. Reading 24, `[2e-11, 0.0, 0.0]`, is now `dead` (2e-11 is smaller than 1e-9), so the last letter of the tape is `D` and the counts read `stray 3, dead 4`:

```text
tape: UUUGUUSUDUOUUGSUDUOSUGDD
count: unit 12, stray 3, dead 4, gap 3, overflow 2 (24 readings)
signal: 0.782422
tests: 12 run, 0 failed
harness check: 3 wrong facts given, reported: W1 W2 W3
```

  Nothing in the twelve facts is just beyond the absolute tolerance. `T3` sits inside it (`1e-13`); `T13` must sit outside it, between 1e-12 and 1e-9. Two correct forms: `("T13", not close(2e-11, 0.0))` and `("T13", classify([2e-11, 0.0, 0.0]) == "stray")`. Either one fails with `1e-9` and passes with `1e-12`. It does not fail for any other fault this gate tries (no `abs_tol`, a mean that skips too little, a `rel_tol` of 1e-6), so a failed `T13` points at the absolute tolerance and nothing else.
- **Experiment C** (`python -O compass.py`). Asserts are skipped, so `run_tests` can never see a failure:

```text
tape: UUUGUUSUDUOUUGSUDUOSUGDS
count: unit 12, stray 4, dead 3, gap 3, overflow 2 (24 readings)
signal: 0.782422
tests: 12 run, 0 failed
harness check: 3 wrong facts given, reported:
```

  The `harness check:` line ends after the colon: the three wrong facts are not reported. The `tests:` line says `0 failed` whatever is wrong (put Experiment A back in and run with `-O` again: the tape changes, `tests: 12 run, 0 failed` does not). A harness built from `assert` is silent when Python runs with `-O`; `assert` is for your own checks (PY-34), and a check that can be switched off must not be the only thing that says everything is fine.
- The model program (the plan lines and the tape loop are one way; others give the same five lines):

```python
# Plan:
# 1. close() is math.isclose with both tolerances; length() is the length of PYG-8 (a sum of squares, then the root).
# 2. classify() works on the length: nan is a gap, inf is overflow, close to 0 is dead, close to 1 is unit, the rest stray.
# 3. mean_ok() adds up only the numbers that are neither nan nor inf, and says nan when nothing is left.
# 4. run_tests() puts every fact in its own try, so one failure does not hide the others, and returns the failed labels.
import math
from stream import readings

nan = float("nan")
inf = float("inf")


def close(a, b):
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)


def length(v):
    return sum([x * x for x in v]) ** 0.5


def classify(v):
    n = length(v)
    if math.isnan(n):
        return "gap"
    if n == inf:
        return "overflow"
    if close(n, 0.0):
        return "dead"
    if close(n, 1.0):
        return "unit"
    return "stray"


def mean_ok(xs):
    total = 0.0
    count = 0
    for x in xs:
        if not math.isnan(x) and abs(x) != inf:
            total = total + x
            count = count + 1
    if count == 0:
        return nan
    return total / count


def run_tests(cases):
    failed = []
    for label, condition in cases:
        try:
            assert condition, label
        except AssertionError:
            failed.append(label)
    return failed


total = 0.0
for i in range(10):
    total = total + 0.1

facts = [
    ("T1", close(total, 1.0)),
    ("T2", close(0.1 + 0.2, 0.3)),
    ("T3", close(1e-13, 0.0)),
    ("T4", not close(1.0, 1.0000001)),
    ("T5", close(1e12, 1e12 + 100)),
    ("T6", close(inf, inf) and not close(inf, -inf)),
    ("T7", not close(nan, nan)),
    ("T8", close(length(readings[0]), 1.0)),
    ("T9", close(mean_ok([1.0, nan, 3.0]), 2.0)),
    ("T10", close(mean_ok([2.0, inf, 4.0, nan, 6.0, -inf]), 4.0)),
    ("T11", math.isnan(mean_ok([nan, inf]))),
    ("T12", classify([nan, inf, 0.0]) == "gap" and classify([0.0, -inf, 0.0]) == "overflow" and classify([3e-17, -2e-17, 1e-17]) == "dead"),
]
wrong = [
    ("W1", 0.1 + 0.2 == 0.3),
    ("W2", nan == nan),
    ("W3", close(1.0, 1.1)),
]

counts = {}
tape = ""
lengths = []
for v in readings:
    w = classify(v)
    counts[w] = counts.get(w, 0) + 1
    tape = tape + w[0].upper()
    lengths.append(length(v))

unit = counts.get("unit", 0)
stray = counts.get("stray", 0)
dead = counts.get("dead", 0)
gap = counts.get("gap", 0)
overflow = counts.get("overflow", 0)
print("tape:", tape)
print(f"count: unit {unit}, stray {stray}, dead {dead}, gap {gap}, overflow {overflow} ({len(readings)} readings)")
print(f"signal: {mean_ok(lengths):.6f}")
failed = run_tests(facts)
if failed:
    print(f"tests: {len(facts)} run, {len(failed)} failed: " + " ".join(failed))
else:
    print(f"tests: {len(facts)} run, 0 failed")
print("harness check:", len(wrong), "wrong facts given, reported:", " ".join(run_tests(wrong)))
```

**What a good answer shows**

1. **Two tolerances, two jobs** (PY-40). The relative one measures a gap against the size of the numbers (`1e12` and `1e12 + 100` are close: `T5`); it can never accept anything for 0, because a billionth of 0 is 0. The absolute one is there for 0 (`T3`, and the dust readings 17 and 23). Take it out (Experiment A) and the dead readings fall to stray.
2. **A healthy reading is not exactly of length 1, because it was written to 10 decimals.** Of the 12 `unit` readings only reading 3 has a length that Python computes as exactly `1.0`. A program that asks `length(v) == 1.0` finds one: the tape reads `SSUGSSSSDSOSSGSSDSOSSGDS` with `unit 1, stray 15`. Reading 13 is off by 4.6e-10 and is `unit`; reading 15 is off by 1.9e-9 and is `stray`: two readings that look alike, on two sides of the same limit.
3. **`nan` is equal to nothing, itself included** (PY-41). `mean_ok([nan, inf]) == nan` is `False` whatever the mean is, so a `T11` written that way fails (`tests: 12 run, 1 failed: T11`); a filter `x != nan` lets every `nan` through, and the signal is `nan`. `math.isnan` is the test.
4. **`inf` spoils a sum too, in another way.** A mean that skips only `nan` gives `signal: inf` (and fails `T10` and `T11`); one that skips nothing gives `nan`. A mean of nothing is a division of `0.0` by `0`, which is not `nan` but an error: `ZeroDivisionError: float division by zero` (Python 3.14 words it `division by zero`), and because `T11` works it out when the list `facts` is made, the program stops before it prints one line. The guard `if count == 0` is what gives `nan`.
5. **The order of the questions in `classify` is free, the questions are not.** A reading with `nan` and `inf` (reading 22) has a `nan` length and is a `gap`. `close(nan, x)` and `close(inf, x)` are `False` for every `x`, so asking `dead` and `unit` before `gap` and `overflow` gives the same five lines (it was run both ways). Leaving the two questions out sends every gap and overflow to `stray` (`tape: UUUSUUSUDUSUUSSUDUSSUSDS`) and `T12` fails.
6. **A harness needs one `try` for each fact.** Without it the first failed fact ends the program: four lines print, then `AssertionError: W1`. With a `break` after the first failure it reports `W1` only. The three wrong facts exist to show that it reports all three.
7. **A test can pass for wrong code, and the tape is a test too.** Experiment B changes the answer and fails no fact. The five lines are the check numbers for exactly this reason. A good set of tests sits on both sides of every limit: `T3` inside the absolute tolerance and `T13` outside it; `T5` inside the relative one and `T4` outside it (with `rel_tol=1e-6` only `T4` fails: a gap of 1e-7 is then close).
8. **`-O` takes the harness away.** Under `-O` nothing fails, so the `tests:` line tells you nothing. Put checks that must always run in an `if`, and keep `assert` for the ones you run yourself (PY-34).
9. **The plan came first, and the prediction was made before the run.** A wrong word among the six means a wrong idea about a length, not a typing slip: the check is the tape, letter by letter.

**If you are stuck** (open only then)

- Order of work: `close`, `length`, `classify`, `mean_ok`, `run_tests`; then the facts; then one loop over the readings that builds the tape, the counts and the list of lengths; then the five prints.
- `close`: `return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)`. The two keyword names are in Step 1 and in PY-40.
- `length`: the root of `sum([x * x for x in v])`. `math.sqrt(...)` (PY-35) does it, and so does `** 0.5` (a root is a power of one half). You need no special case: a `nan` or an `inf` in `v` makes a `nan` or an `inf` length by itself (PY-41: one missing value spoils a whole sum).
- `classify`: `n = length(v)`; ask `math.isnan(n)`, then `n == inf`, then `close(n, 0.0)`, then `close(n, 1.0)`; otherwise `"stray"`. Each question is an `if` with a `return`.
- `mean_ok`: `total = 0.0` and `count = 0`; in a loop, `if not math.isnan(x) and abs(x) != inf:` adds `x` and 1; after it, `if count == 0:` and `return nan`. (`abs(x) != inf` is true for neither `inf` nor `-inf`: PY-40 shows `abs`.)
- `run_tests`: `failed = []`; `for label, condition in cases:`; inside it `try:`, `assert condition, label`, `except AssertionError:` and `failed.append(label)` (PY-40 writes `except AssertionError as e:`; the `as e` is only needed when you want the error itself); `return failed` after the loop.
- The facts: each pair is `("T1", close(total, 1.0))`, a label and a condition already worked out. `T4`, `T6` and `T7` need `not`.
- The tape and the counts: `tape = ""`, then `tape = tape + word[0].upper()`; `counts[word] = counts.get(word, 0) + 1` (PY-29). To print a count that may not exist use `counts.get("gap", 0)`.
- The signal: `lengths = []`, `lengths.append(length(v))`, and `f"signal: {mean_ok(lengths):.6f}"` (PY-9).
- The `tests:` line: `if failed:` print it with `" ".join(failed)` after the colon; `else:` print it without.
- A fact fails and you do not know why: print the condition on its own (PY-32) before it goes into the pair.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. `python/J` needs Python A to I (strict order inside a subject), and `la/A` comes through `python/H` (PYG-8). `tools/audit_taught.py python/J` takes 13 regions and 52 items as allowed and says OK for both reference files, with one hint: `keyword rel_tol=` (see "Not taught"). The plan check says OK. One new lock names `python/J`, on NPG-3 (`numpy/NP-C` needs `python/J` passed: it is in the 10 of plan section 3.5, and `data/gate_ids.json` has it). Three later gates pull from `python/J` without a new lock (PDG-3, PDG-5, PBG-3).

**Your decisions.**
- Same as the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 90 minutes (the plan's estimate). Nobody has timed a learner. The learner predicts six words, writes five functions and two lists, runs three experiments and writes a thirteenth fact.
- Today's task, `Two small number tools`, is kept as Step 1 word for word. The gate does not reuse its code: it uses its two ideas (`close` with both tolerances, a `nan`-safe mean), makes the mean skip `inf` too, and adds a harness and a data file.

**Choices I made.**
- **A drone compass log.** It is a vector problem, so `la/A` is not glued on: the length of a vector is what sorts a reading, and "a unit vector whose length is not exactly 1" is the plan card's own idea. The 24 readings were made with exact arithmetic (`make_stream.py`: integer triples with a whole-number length, written to 10 decimals), so the margin of every reading to its tolerance is known and nothing depends on the last bit of a float. `check.py` proves the margins (at least a factor of 1.5 from each limit); readings 13 and 15 are the two near the relative limit, on its two sides.
- **The data, not the learner, carries the traps.** Only reading 3 has a float length of exactly `1.0` on every platform (the check recomputes the sum of squares of all 12 `unit` readings), so `==` on a length gives one `unit` and not twelve.
- **The twelve facts are given in words, and the learner writes them.** The point is not to find the facts but to see what they do not catch. `T13` is the fact that the list was missing on purpose: with `abs_tol=1e-9` the twelve facts all hold, and only the tape and the counts change. `check.py` proves that `T13` fails on that break and on no other, in two forms.
- **`run_tests` uses `assert`, as the plan says,** and Experiment C shows what `-O` does to it. Hence the five lines are the check numbers, not the `tests:` line alone.
- **The two tolerances are given, not chosen.** Choosing a tolerance is PY-40's Practice, not a gate skill; the gate uses the values of Step 1 and the experiments show what each one does.
- **`mean_ok` skips `inf` too.** Step 1's mean skips only `nan`; a stream with an `inf` makes the signal `inf`, which is the next real mistake. `T10` and `T11` are the facts for it.
- **No `statistics`.** `statistics.mean` on a list with `nan` gives `nan` and is not the point.
- **The tests line has two shapes** (`0 failed`, or `n failed: labels`), so that a learner whose facts fail sees which ones; the check compares the whole line.

**The traps and mutants, run (`check.py`, first line that differs).** 14 traps and 30 mutants were run, and 4 equivalent variants were run too (they must NOT change the output, so that the text may say the order of the questions in `classify` is free): each trap and mutant differs from the expected output, and an error counts. `close` was compared with exact fractions on 59 722 pairs, `classify` on 20 000 vectors, `mean_ok` on 20 000 lists against `math.fsum`, and `run_tests` on 5 000 lists against a plain loop; no function changed its arguments. Step 1 was run for real. Python 3.14.6 was run too: the same five lines, and `check.py` is OK there; only the words of one error differ (`division by zero`, in point 4 of what a good answer shows and in the trap table). The text quotes the 3.11 to 3.13 words and `check_text.py` allows both.

| What the learner wrote | What the run shows (first line that differs) |
|---|---|
| Close is == | line 1: `tape: SSUGSSSSDSOSSGSSSSOSSGSS` |
| Close is abs(a - b) < 1e-9 | line 1: `tape: UUUGUUSUDUOUUGSUDUOSUGDD` |
| Close is math.isclose(a, b) | line 1: `tape: UUUGUUSUDUOUUGSUSUOSUGSS` |
| Mean is sum(xs) / len(xs) | line 3: `signal: nan` |
| Mean filters with x != nan | line 3: `signal: nan` |
| Mean skips only nan | line 3: `signal: inf` |
| Mean divides by len(xs) | line 3: `signal: 0.619418` |
| Mean has no guard for nothing left | stops after 0 lines with `ZeroDivisionError: float division by zero` |
| Harness without try | stops after 4 lines with `AssertionError: W1` |
| Harness stops at the first failure | line 5: `harness check: 3 wrong facts given, reported: W1` |
| Facts written with == | line 4: `tests: 12 run, 3 failed: T1 T2 T8` |
| T11 written as mean_ok(...) == nan | line 4: `tests: 12 run, 1 failed: T11` |
| Classify has no gap and overflow tests | line 1: `tape: UUUSUUSUDUSUUSSUDUSSUSDS` |
| Tape in lower case | line 1: `tape: uuuguusuduouugsuduosugds` |

The five breaks of the experiments, in full (`facts that fail` means the labels in the `tests:` line):

| Break | The change | Lines that change | Facts that fail |
|---|---|---|---|
| B1 no `abs_tol` | `, abs_tol=1e-12` taken out of `close` | 1, 2, 4 | T3, T12 |
| B2 the mean skips nothing | the test in `mean_ok` is `if True:` | 3, 4 | T9, T10 |
| B3 the mean skips only `nan` | the test in `mean_ok` is `if not math.isnan(x):` | 3, 4 | T10, T11 |
| B4 `rel_tol=1e-6` | `rel_tol=1e-9` changed to `rel_tol=1e-6` | 1, 2, 4 | T4 |
| B5 `abs_tol=1e-9` | `abs_tol=1e-12` changed to `abs_tol=1e-9` | 1, 2 | none |

- The mutants (one operator, one number or one label changed) are each caught by at least one line. Two of them show the use of the data: `dead is == 0.0` (`dead 1, stray 6` and `T12` fails) and `unit is == 1.0` (`unit 1`, no fact fails).
- The equivalent variants (same five lines): the questions of `classify` in another order; `math.sqrt` for `** 0.5`; `rel_tol` left out (its default is 1e-9); `n > 1e308` for `n == inf`.
- **Not caught, on purpose.** A `main` that prints the five lines typed by hand, or a `facts` list of constants `("T1", True)`, gives the right output. The task says each line is worked out and each condition is worked out from the learner's own functions; the check cannot see it, and Hari compares the file. The learner's own `T13` and the six words of Part 1 are not checked either (the app cannot: Q11).

**Not taught.** `rel_tol=` shown in a call: PY-40 and Step 1 name the keyword, but no item writes `rel_tol=1e-9` in a call (the audit's one HINT; `abs_tol=` is shown in PY-40). A root as a power (`** 0.5`): PY-3 shows `2 ** 10` only; `math.sqrt` (PY-35) is the taught way and gives the same five lines, and the hint gives both. `except AssertionError:` without `as e`: PY-40 writes the longer form. `assert condition, label` with a label in a variable: PY-34 writes a string. A function that calls another function (`classify` calls `length` and `close`): the same gap as PYG-5 to PYG-9. Text that grows in a loop (`tape = tape + letter`): PY-4 joins text with `+`, PY-16 grows numbers; the hint puts the two together (the same gap as PYG-5). A list of pairs taken apart in a `for` (`for label, condition in cases`): PY-24 and PY-25 show two names. A line that starts with `#` is taught in no item (the gate says so once: constraint 1).

**Not checked.** Windows (nothing here depends on the system, but `python -O` was run on Linux only); a `stream.py` saved with another name or another folder; whether a learner who has done Python A to I can finish this in 90 minutes; whether the 12 facts in words are clear enough to write without a hint (they were written out as code and run, not read by a learner); the exact wording the learner gives in the three experiments (the app cannot check it).
