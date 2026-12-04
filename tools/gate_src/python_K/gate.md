# `python/K` Randomness: hard gate (PYG-11)

Written at checkpoint 24 (3 Dec 2026). The tag `PYG-11` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number, listing and line of code below was run (Python 3.11.15, 3.12.3, 3.13.14 and 3.14.6); the scripts are in `reference/`, `mt_second.py`, `check.py`, `check_text.py` and `build_gate.py` (this text is built from `gate_template.md` and the run).

---

## What the learner sees

**Prove it by simulation** (hard version) · region `python/K` · tag `PYG-11` · time seed 120 minutes (estimate)

Uses: PY-42, PY-43, PY-44

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-1, PY-3, PY-4 | `python lab.py`; `2 ** dim` and `/`; `int(...)` for the day of the year |
| Python B | PY-9 | an f-string with `:.6f` for every number that is printed |
| Python C | PY-10, PY-11 | `<`, `<=` and `if`: is a point inside, is an error within the tolerance |
| Python D | PY-13, PY-16 | `for` and `range`; a count that grows (`inside`, `shared`) |
| Python E | PY-18, PY-19, PY-21 | five functions that `return` their answers and call each other; the seed is a parameter |
| Python F | PY-22, PY-23, PY-27 | the lists of estimates and `pis[1]`; `.append`; a list comprehension for a point and for the days of one room |
| Python G | PY-28, PY-30 | the dictionaries `exact` and `tol` read by key; a set tells whether a birthday is shared |
| Python H | PY-32 | print the pieces to see what a function gives (a bug with no error) |
| Python I | PY-35 | `import math` and `import random` |
| Python J | PY-39, PY-40 | decimals are close, not exact: an error is compared with a tolerance, and `==` on two decimals is kept for one line |
| Python K | PY-42, PY-43, PY-44 | `random.random()`, `random.seed`, and an estimate checked against the exact answer |
| Probability A | PB-1, PB-3 | the exact chance by counting: one minus the chance that every birthday differs |
| Linear algebra A | LA-1, LA-3 | a point is a list of numbers; it is inside the unit ball when its length is less than 1 |

Needs next: **one new lock: `python/K` needs `prob/A` passed.** The exact answer by counting is what the simulation is checked against (PY-44 already says so). `la/A` comes through `python/H` (PYG-8), which needs it already, so there is no new lock for it. Every other region above is passed by the locks that exist (Python A to J come before K in the same subject). One later gate pulls from this one: NPG-5 (`numpy/NP-E`, the simulation lab). `tools/check_gate_plan.py` says OK.

### Step 1: the small task (today's task, unchanged)

Task: Write `estimate_pi(n, seed)`: seed the generator with `seed`, throw `n` random points `(x, y)` (each of `x` and `y` from `random.random()`), count the points with `x * x + y * y < 1` (inside the quarter circle of radius 1 in the unit square) and return `4 * inside / n`. Print `abs(estimate_pi(200000, 7) - math.pi) < 0.02` and, on the next line, `estimate_pi(1000, 3) == estimate_pi(1000, 3)`.

### Step 2: the gate. Prove it by simulation

In Step 1 you threw points at a square and counted the ones inside a circle. A simulation like that is worth something only if two things hold: you can **run it again and get the same numbers**, and you can **check it against an answer that you know without the simulation**. Today you check three simulations that way, in one program. The first is pi again (the area of the unit disk). The second is the volume of the unit ball in 3 dimensions. The third is the chance that, among 23 people, two have the same birthday. Each has an exact answer: pi, 4 pi / 3, and a count (PB-3). You will print the exact answers, show that a seed makes a run repeat, show that a correct program passes the check on **200 seeds**, and then break the program three ways to see what the checks see and what they do not.

You write one program, `lab.py`, and run it with `python lab.py`. It uses **no data file**: every number comes from `random.random()`.

**Constraints**

1. **Plan first.** The first lines of `lab.py` are 3 to 5 lines that start with `#`. (A `#` makes the rest of the line a note for people: Python skips it.) They say which functions you will write and in what order.
2. **One source of randomness.** The only imports are `import math` and `import random`. The only random numbers come from `random.random()`, and a run is fixed with `random.seed(...)`. No `randint`, `uniform`, `choice`, `sample`, `shuffle` or `gauss`, no `statistics` and no `numpy`. (PY-43: `random.random()` is the one stream that Python promises to keep the same from one version to the next; the values of `randint`, `choice` and `shuffle` are not promised. That is why the six lines below can be checked digit by digit.)
3. **`length(v)`** gives the length of a list of numbers: the root of the sum of the squares (LA-3). It prints nothing.
4. **`random_point(dim)`** gives a list of `dim` numbers, each made as `2 * random.random() - 1`: a point of the cube from -1 to 1 in every direction (LA-1). It takes one `random.random()` for each number, in order, and it does not seed.
5. **`estimate_volume(dim, n, seed)`** calls `random.seed(seed)` **once**, before the loop. Then it makes `n` points with `random_point(dim)` and counts those whose `length` is less than 1 (inside the unit ball). It gives back `2 ** dim * inside / n` (the cube has volume `2 ** dim`). With `dim` 2 it estimates the area of the disk, which is pi; with `dim` 3, the volume of the ball. One function does both.
6. **`estimate_birthday(people, n, seed)`** calls `random.seed(seed)` once, before the loop. Then it fills `n` rooms. In one room each of the `people` birthdays is `int(random.random() * 365)` (a day from 0 to 364; no 29 February), in a list `days`. A room is **shared** when `len(set(days)) < people` (PY-30). It gives back `shared / n`.
7. **`exact_birthday(people)`** gives the exact chance, by counting (PB-3): 1 minus the chance that every birthday differs, which is the product of `(365 - i) / 365` for `i` from 0 up to `people - 1`, made in a loop. It does not simulate.
8. **The exact answers and the tolerances.** Make these two dictionaries; the exact values come from `math.pi` and from your function, not from digits typed in.

   ```text
   exact = {"pi": math.pi, "ball": 4 * math.pi / 3, "birthday": exact_birthday(23)}
   tol = {"pi": 0.12, "ball": 0.30, "birthday": 0.07}
   ```

9. **The six lines.** The program prints exactly these six lines, each worked out by the program and not typed in. Every number has 6 decimals; `<x>` is such a number.

   ```text
   exact: pi <x>, ball <x>, birthday <x>
   seed 7: pi <x>, ball <x>, birthday <x>
   repeat: pi <True or False>, ball <True or False>, birthday <True or False>
   agree: pi <True or False>, ball <True or False>, birthday <True or False>
   sweep: pi <n> of 200, ball <n> of 200, birthday <n> of 200
   worst: pi <x>, ball <x>, birthday <x>
   ```

   | Line | What it holds |
   |---|---|
   | `exact:` | the three entries of `exact` |
   | `seed 7:` | `estimate_volume(2, 100000, 7)`, `estimate_volume(3, 100000, 7)` and `estimate_birthday(23, 10000, 7)` |
   | `repeat:` | the same three estimates made twice with **seed 3**, with 1000 points (1000 rooms for the birthday), and the two results of each compared with `==`: `True` when they are the same number |
   | `sweep:` | for the seeds 0 to 199: an estimate of pi with 4000 points, of the ball with 4000 points and of the birthday with 1000 rooms, kept in three lists `pis`, `balls` and `birthdays` in the order of the seeds; the line says for how many seeds each estimate is within its tolerance of the exact answer: `abs(estimate - exact) <= tol` |
   | `agree:` | whether the estimates of seed 1 and seed 2 (`pis[1]` and `pis[2]`, and so on) are within the tolerance of **each other**: `abs(a - b) <= tol` |
   | `worst:` | for each of the three, the largest `abs(estimate - exact)` over the 200 seeds |

10. **Where `==` is allowed.** No two decimals are compared with `==` or `!=` except on the `repeat:` line, where two runs with one seed must give the same number to the last digit. Everywhere else an error is compared with a tolerance (PY-40).
11. **Size.** The program draws about 9 million random numbers and runs in a few seconds. If it takes minutes, one of your loops makes the same thing again and again.

**Part 1: predict.** Before you write any code, write down on paper, with PB-3, LA-3 and what the items say about seeds:

- (a) the first two numbers of the `exact:` line: pi and 4 pi / 3, to 6 decimals;
- (b) the exact chance that 3 people share a birthday (to 4 decimals);
- (c) the share of the random points of the cube that land inside the disk (`dim` 2) and inside the ball (`dim` 3): the area of the disk over the area of the square, and the volume of the ball over the volume of the cube; and so the factor that `estimate_volume` multiplies by (it is the factor of constraint 5);
- (d) what the `repeat:` line says if every seed is set;
- (e) how many of the 200 seeds pass on the `sweep:` line for a correct program.

Write your five answers down: you compare them at the end.

**Part 2: write it and run it.** Plan, functions, dictionaries, the three runs, six prints. Run it twice and check that both runs print the same six lines. Keep a copy of the version that prints the right lines (`cp lab.py lab_ok.py`, TM-5).

**Part 3: three experiments.** Each one changes one thing in `lab.py`, runs it, writes down what changed, and puts the thing back.

- **Experiment A.** Take `random.seed(seed)` out of `estimate_volume` (leave the one in `estimate_birthday`). Run the program three times. Which lines change from run to run? Does the `sweep:` line show that the seed is gone? Which line does?
- **Experiment B.** In the sweep, make the estimate of pi with 40 points instead of 4000 (`estimate_volume(2, 40, seed)`; leave the other two alone). Which lines change? How many seeds still pass? Why?
- **Experiment C.** In `estimate_volume` write `4 * inside / n` in place of `2 ** dim * inside / n` (the factor that Step 1 used). Which lines change and which do not? Is the `agree:` line right? What does that say about what a check should compare a simulation with?

**Deliver:** `lab.py` printing the six lines, the five answers of Part 1, and one or two sentences for each experiment.

---

## Answer (hidden until opened)

There is no single answer to type in. Every number comes from the generator with fixed seeds, so these six lines must match exactly (spaces at the end of a line do not count):

**Check numbers**

```text
exact: pi 3.141593, ball 4.188790, birthday 0.507297
seed 7: pi 3.139960, ball 4.187520, birthday 0.511900
repeat: pi True, ball True, birthday True
agree: pi True, ball True, birthday True
sweep: pi 200 of 200, ball 200 of 200, birthday 200 of 200
worst: pi 0.085593, ball 0.175210, birthday 0.048297
```

- Step 1: `True` and `True` (the quarter circle takes up pi/4 of the unit square, so `4 * inside / n` estimates pi; the same seed gives the same estimate twice).
- **Part 1, the five answers:** (a) `3.141593` and `4.188790` (`math.pi` and 4 pi / 3). (b) 1 - (365/365)(364/365)(363/365) = 0.0082: three people in a year almost never share a birthday. (c) The disk fills pi/4 of the square, 0.785, and the ball fills pi/6 of its cube, 0.524 (the cube has volume 8 and the ball 4 pi / 3, whose ratio is pi/6). So the estimate is the share of the points inside times the volume of the cube: 4 for `dim` 2 and 8 for `dim` 3, which is `2 ** dim`. (d) `True, True, True`: the same seed gives the same numbers, so the two runs are the same. (e) 200 of 200 for each of the three: the tolerances are about 4.5 typical misses wide (see point 2 below).
- **The three runs the program makes before the sweep.** The `seed 7:` line is one big run: 100 000 points for pi and for the ball, 10 000 rooms for the birthday; each is within a few thousandths of the exact answer on the first line. The `repeat:` line is a small run, made twice. The sweep is 200 small runs, one for each seed.
- The model program (the plan lines and the order of the dictionaries are one way; others give the same six lines):

```python
# Plan: five functions in this order: length, random_point, estimate_volume (pi and the ball), estimate_birthday, exact_birthday.
# Then the dictionaries exact and tol, then three runs: a big one (seed 7), a small one made twice (seed 3), a sweep over the seeds 0 to 199.
# Last, six prints, each line worked out by the program and not typed.
import math
import random


def length(v):
    return math.sqrt(sum([x * x for x in v]))


def random_point(dim):
    return [2 * random.random() - 1 for i in range(dim)]


def estimate_volume(dim, n, seed):
    random.seed(seed)
    inside = 0
    for i in range(n):
        if length(random_point(dim)) < 1:
            inside = inside + 1
    return 2 ** dim * inside / n


def estimate_birthday(people, n, seed):
    random.seed(seed)
    shared = 0
    for i in range(n):
        days = [int(random.random() * 365) for j in range(people)]
        if len(set(days)) < people:
            shared = shared + 1
    return shared / n


def exact_birthday(people):
    none_shared = 1.0
    for i in range(people):
        none_shared = none_shared * (365 - i) / 365
    return 1 - none_shared


exact = {"pi": math.pi, "ball": 4 * math.pi / 3, "birthday": exact_birthday(23)}
tol = {"pi": 0.12, "ball": 0.30, "birthday": 0.07}

once = {"pi": estimate_volume(2, 1000, 3), "ball": estimate_volume(3, 1000, 3), "birthday": estimate_birthday(23, 1000, 3)}
twice = {"pi": estimate_volume(2, 1000, 3), "ball": estimate_volume(3, 1000, 3), "birthday": estimate_birthday(23, 1000, 3)}

pis = []
balls = []
birthdays = []
for seed in range(200):
    pis.append(estimate_volume(2, 4000, seed))
    balls.append(estimate_volume(3, 4000, seed))
    birthdays.append(estimate_birthday(23, 1000, seed))

runs = {"pi": pis, "ball": balls, "birthday": birthdays}
passed = {}
worst = {}
for name in runs:
    errors = [abs(x - exact[name]) for x in runs[name]]
    passed[name] = len([e for e in errors if e <= tol[name]])
    worst[name] = max(errors)

print(f"exact: pi {exact['pi']:.6f}, ball {exact['ball']:.6f}, birthday {exact['birthday']:.6f}")
print(f"seed 7: pi {estimate_volume(2, 100000, 7):.6f}, ball {estimate_volume(3, 100000, 7):.6f}, birthday {estimate_birthday(23, 10000, 7):.6f}")
print(f"repeat: pi {once['pi'] == twice['pi']}, ball {once['ball'] == twice['ball']}, birthday {once['birthday'] == twice['birthday']}")
print(f"agree: pi {abs(pis[1] - pis[2]) <= tol['pi']}, ball {abs(balls[1] - balls[2]) <= tol['ball']}, birthday {abs(birthdays[1] - birthdays[2]) <= tol['birthday']}")
print(f"sweep: pi {passed['pi']} of 200, ball {passed['ball']} of 200, birthday {passed['birthday']} of 200")
print(f"worst: pi {worst['pi']:.6f}, ball {worst['ball']:.6f}, birthday {worst['birthday']:.6f}")
```

- **Experiment A** (no seed in `estimate_volume`). The program has no seed for pi and for the ball, so every run draws other points: the digits change from run to run. These are the lines of one run; yours will differ in every digit that is not the exact answer or the birthday:

```text
exact: pi 3.141593, ball 4.188790, birthday 0.507297
seed 7: pi 3.141560, ball 4.200400, birthday 0.511900
repeat: pi False, ball False, birthday True
agree: pi True, ball True, birthday True
sweep: pi 200 of 200, ball 200 of 200, birthday 200 of 200
worst: pi 0.059407, ball 0.181210, birthday 0.048297
```

  Lines 2, 3 and 6 change from run to run. On line 2 the birthday number is the same as before (that estimate still has its seed), the pi and ball numbers are not. Line 3 says `False` for pi and for the ball: two runs of the same call are two different samples. The `sweep:` line **does not show it**: it still says `200 of 200` (rarely 199), because a correct simulation passes on any seed, set or not. A check that passes in both cases is no test of the seed; the `repeat:` line is. Even `repeat:` can be fooled: two unseeded runs of 1000 points give the same number by luck about 1 in 46 for pi and 1 in 56 for the ball, so about 1 run in 26 prints a `True` for one of them, and about 1 run in 2 600 for both (the one case in which line 3 does not change). That is what "an unseeded test fails by luck" means: it fails (or passes) for no reason you can find again.
- **Experiment B** (pi with 40 points in the sweep). Only pi changes, and only on lines 4, 5 and 6:

```text
exact: pi 3.141593, ball 4.188790, birthday 0.507297
seed 7: pi 3.139960, ball 4.187520, birthday 0.511900
repeat: pi True, ball True, birthday True
agree: pi False, ball True, birthday True
sweep: pi 54 of 200, ball 200 of 200, birthday 200 of 200
worst: pi 0.641593, ball 0.175210, birthday 0.048297
```

  `agree:` says `False` for pi, `sweep:` says that only 54 of the 200 seeds are within 0.12, and `worst:` shows a seed that is 0.641593 away. The typical miss of a run falls with the **square root** of the number of points: 4000 points miss pi by about 0.026, 40 points (100 times fewer) by about 10 times that, 0.26, which is more than twice the tolerance of 0.12. The tolerance is about 4.6 typical misses at 4000 points; for the same tolerance at 4.5 typical misses you need about 3 800 points, so 4000 is the round number. The lesson is not "more points": it is that the tolerance and the number of points go together, and a test of a simulation needs both written down.
- **Experiment C** (a factor 4 for every dimension). Pi is right (`2 ** 2` is 4) and the ball is wrong by half. Lines 2, 5 and 6 change, and the line that should have changed does not:

```text
exact: pi 3.141593, ball 4.188790, birthday 0.507297
seed 7: pi 3.139960, ball 2.093760, birthday 0.511900
repeat: pi True, ball True, birthday True
agree: pi True, ball True, birthday True
sweep: pi 200 of 200, ball 0 of 200, birthday 200 of 200
worst: pi 0.085593, ball 2.174790, birthday 0.048297
```

  The ball is `2.093760` on line 2 (4.18879 / 2 is 2.094), `0 of 200` seeds pass on line 5, and the worst miss is 2.17 on line 6. But **line 4 still says `True` for the ball**: two wrong runs agree with each other, because they are wrong in the same way. `agree:` compares a simulation with itself. Only the exact answer (line 1) can tell a wrong simulation from a right one: that is the whole reason to compute `exact`, and PY-44 says it too.

**What a good answer shows**

1. **The exact answer is the check, not the simulation** (PY-44). Experiment C: the simulation agrees with itself and is wrong; the exact answer, found another way (a formula for the ball, a count for the birthday), says so. If you cannot find an exact answer, you cannot test the simulation, only run it.
2. **Why 200 passing seeds mean something.** At 4000 points, one run of pi misses by about 0.026 (the typical miss is 1.64 over the root of the number of points), of the ball by about 0.063 and, at 1000 rooms, of the birthday by about 0.016. The tolerances 0.12, 0.30 and 0.07 are 4.6, 4.7 and 4.4 typical misses wide. A seed lands outside by chance less than 1 in 100 000 of the time (the normal curve), so over 200 seeds and three estimates the chance that **any** seed fails is about 3 in 1000. The real worst misses are 0.085593, 0.175210 and 0.048297: well inside. A correct program passes whatever the seed, and a wrong one (a factor, a missing point, 22 people) does not.
3. **A seed makes a run repeat; it does not make it right.** A program that sets `random.seed(0)` whatever the seed it is given repeats and passes the sweep, because it runs the same estimate 200 times; only the digits give it away (the `worst:` line says pi 0.014593 in place of 0.085593: it is the miss of one estimate, repeated 200 times). A seed set **inside** the loop is worse: every point is the same point (`seed 7:` says pi 4.000000 and ball 8.000000, and `sweep:` says `pi 0 of 200, ball 0 of 200`). A sweep over 200 seeds is only a sweep when the seeds make 200 different runs.
4. **The draws are fixed, so the digits are fixed.** Points taken from the corner of the square (`random.random()` with no scaling, as in Step 1) are a **correct** estimator: the sweep still says 200 of 200 and `repeat:` says `True`; only the digits are other (its `seed 7:` line says pi 3.142240 and ball 4.195440 in place of 3.139960 and 4.187520). A birthday made with `random.randint(0, 364)` is correct too (its `seed 7:` line says birthday 0.516300 in place of 0.511900), but `randint` is not promised to give the same numbers on every Python (PY-43). The six lines are the check because they fix the draws; constraints 2, 4 and 6 are there for that.
5. **`==` has one place.** Two runs with the same seed draw the same numbers in the same order, so their estimates are the same decimal to the last digit and `==` is the right test (`repeat:`). Two runs with different seeds are different samples: their estimates are the same number only by luck, about 1 in 46 for pi and 1 in 56 for the ball at 1000 points, so a `==` between them would pass and fail for no reason you can find again. And an estimate is never the exact answer to the last digit (none of the 600 estimates of the sweep is), so against the exact answer a tolerance is needed (PY-40). `math.pi` is a decimal, not pi: the error `abs(estimate - exact)` is compared with `<=`, never with `==`.
6. **The exact birthday is "at least one" as 1 minus none** (PB-3). Left without the `1 -` it gives the chance that nobody shares: `birthday 0.492703` on line 1, and a `sweep:` that still says `birthday 200 of 200`. Divided by 364 instead of 365 it is another number. Counting the rooms where the days are all different (`==` where `<` was meant) estimates the same wrong chance: `birthday 0.488100` on line 2 in place of 0.511900, and a `sweep:` that still says `birthday 200 of 200`. For 23 people the two chances are nearly half and half (0.507 and 0.493), so a tolerance of 0.07 cannot tell them apart: only the digits can. This is the case for the exact answer **and** for a tolerance narrower than the difference you need to see.
7. **The factor is the volume of the cube.** `2 ** dim` is 4 for the square and 8 for the cube from -1 to 1. A factor of `2 * dim` is 4 for pi and 6 for the ball (`ball 3.140640` on line 2); no factor at all gives the share inside, 0.785 and 0.524.
8. **The plan came first, and the prediction was made before the run.** A wrong answer in Part 1 means a wrong idea about a share of a cube or about what a seed does, not a typing slip: the check is the `exact:` line and the `repeat:` line, number by number.

**If you are stuck** (open only then)

- Order of work: `length`, `random_point`, `estimate_volume`, `estimate_birthday`, `exact_birthday`; then the two dictionaries; then the three runs; then the sweep; then the six prints.
- `length`: the root of `sum([x * x for x in v])`; `math.sqrt(...)` (PY-35) does it.
- `random_point`: `return [2 * random.random() - 1 for i in range(dim)]` (PY-27). It does not seed: the seed is set once in the function that calls it.
- `estimate_volume`: `random.seed(seed)`, `inside = 0`, `for i in range(n):`, `if length(random_point(dim)) < 1:` add 1; `return 2 ** dim * inside / n`.
- `estimate_birthday`: `random.seed(seed)`, `shared = 0`; in the loop `days = [int(random.random() * 365) for j in range(people)]`, then `if len(set(days)) < people:` add 1 to `shared`; `return shared / n`. (`int(...)` cuts the decimals: 0.9999 gives 0 and 364.99 gives 364.)
- `exact_birthday`: `none_shared = 1.0`; for each `i` in `range(people)`: `none_shared = none_shared * (365 - i) / 365`; then `return 1 - none_shared`.
- The sweep: three empty lists; `for seed in range(200):` and an `append` to each. Then for each name: the errors `[abs(x - exact[name]) for x in the list]`, the count of those `<= tol[name]`, and `max(errors)`. Put the three lists in a dictionary (`runs = {"pi": pis, ...}`) so that one loop does the three names.
- A function does not give what you expect and no error says why: print the pieces on their own (PY-32). After `random.seed(7)` the first point of `random_point(2)` is `[-0.35233447033367526, -0.6983016521509962]`, whose length is 0.78, so it is inside the disk. `estimate_volume(2, 1000, 3)` is `3.136`, `estimate_volume(3, 1000, 3)` is `4.288` and `estimate_birthday(23, 1000, 3)` is `0.502`.
- The `repeat:` line: make each estimate twice in a row (`a = estimate_volume(2, 1000, 3)` and `b = ...` again) and print `a == b`. The `agree:` line: `abs(pis[1] - pis[2]) <= tol["pi"]`.
- Six lines, six `print`s with f-strings (PY-9): `{x:.6f}` for numbers; a comparison inside the braces prints `True` or `False`.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** One: `python/K` needs `prob/A` (plan section 3.5; `data/gate_ids.json` has it). The reason is the one in the plan: the exact answer by counting is what the simulation is checked against, and `exact_birthday` is PB-3. `la/A` comes through `python/H` (PYG-8). `tools/audit_taught.py python/K` takes 15 regions and 59 items as allowed and says OK for the reference, with no hint. The plan check says OK. NPG-5 (`numpy/NP-E`) pulls from `python/K` and `prob/A`.

**Your decisions.**
- Same as the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 120 minutes (the plan's estimate). Nobody has timed a learner. The learner predicts five things, writes five functions, runs three experiments and writes sentences for them.
- Today's task, `Estimate pi`, is kept as Step 1 word for word. The gate does not reuse its code: it uses its ideas (a seed, points, a count, `4 * inside / n`), changes the points to the cube from -1 to 1 (so a factor `2 ** dim` is needed), and adds two more things to estimate and an exact answer for each.

**Choices I made.**
- **Three simulations, one idea.** Pi and the 3-dimensional ball are the same program with `dim` 2 and 3 (`la/A`: a point is a list, a length decides inside or not). The birthday chance is the probability-A part: its exact answer is a count, and "at least one" is 1 minus none. The ball is the one the plan card names ("the volume of a 3-dimensional ball").
- **Only `random.random()`.** PY-43 says the values of `randint`, `choice` and `shuffle` are not promised across versions, and `random()` is. That is what lets six lines of 6 decimals be the check on every Python. It also means a `randint` birthday is correct and prints other digits (a trap, not a fault).
- **The sizes and tolerances are given, not chosen.** Choosing a tolerance for a given number of points is Experiment B's lesson, not a skill the learner must show. The typical error at the sweep sizes is 0.026, 0.063 and 0.016; the tolerances are 4.6, 4.7 and 4.4 typical errors wide, so the chance that a correct program fails on any of the 200 seeds is about 3 in 1000. The 200 seeds are fixed, so the six lines never change; the figure is the reason the text can say "a correct program passes whatever the seed".
- **A wider tolerance gives the same six lines.** Nothing prints the tolerance, so a learner who writes 0.5 instead of 0.12 is not caught by the check numbers (`check.py` does not claim it). A tolerance that is too tight is caught (`sweep:` falls).
- **Experiment A seeds only `estimate_volume`.** The birthday function keeps its seed, so one run shows both sides: the pi and ball numbers change, the birthday number does not. The `repeat:` line says `False` for pi and ball in most runs; about 1 run in 26 prints a `True` for one of them by luck, and the text says so.
- **`agree:` is there to be fooled.** Experiment C is the trap "the simulation is checked against itself": the line stays `True` while the answer is wrong.
- **No file to save, no module to import.** Unlike PYG-8 to PYG-10 there is no data file: the data is the random stream. The learner's program is one file.

**The traps and mutants, run (`check.py`, first line that differs).** 15 traps and 25 mutants were run, and 6 equivalent variants were run too (they must NOT change the output, so that the text may say they are fine): each trap and mutant differs from the expected output, and an error counts. `estimate_volume` was compared with the second way on 300 random calls (`dim` 1 to 5, any seed up to 10 to the 12th), `estimate_birthday` on 300, `random_point` on 200, `length` on 2 000 vectors and `exact_birthday` on 74 room sizes against exact fractions. The second way is `mt_second.py`: a Mersenne Twister written from the published algorithm, with the seeding of CPython; it gives the numbers of `random.random()` digit for digit on 216 seeds (`check.py` section 0) and works out the six lines without the `random` module, in exact arithmetic.

| What the learner wrote | What the run shows (first line that differs) |
|---|---|
| Points from the corner (random() with no scaling) | line 2: `seed 7: pi 3.142240, ball 4.195440, birthday 0.511900` |
| Birthdays with randint(0, 364) | line 2: `seed 7: pi 3.139960, ball 4.187520, birthday 0.516300` |
| Seed ignored, always 0 | line 2: `seed 7: pi 3.128840, ball 4.171360, birthday 0.506400` |
| Seed inside the loop | line 2: `seed 7: pi 4.000000, ball 8.000000, birthday 0.511900` |
| No seed in estimate_volume | line 2: `seed 7: pi 3.141560, ball 4.200400, birthday 0.511900` |
| Factor 4 for every dimension | line 2: `seed 7: pi 3.139960, ball 2.093760, birthday 0.511900` |
| Factor 2 * dim | line 2: `seed 7: pi 3.139960, ball 3.140640, birthday 0.511900` |
| No factor, just inside / n | line 2: `seed 7: pi 0.784990, ball 0.523440, birthday 0.511900` |
| 100 times fewer points for pi | line 4: `agree: pi False, ball True, birthday True` |
| Birthday counts the rooms where all days differ | line 2: `seed 7: pi 3.139960, ball 4.187520, birthday 0.488100` |
| estimate_birthday divides by people | line 2: `seed 7: pi 3.139960, ball 4.187520, birthday 222.565217` |
| exact_birthday forgets the 1 minus | line 1: `exact: pi 3.141593, ball 4.188790, birthday 0.492703` |
| exact_birthday divides by 364 | line 1: `exact: pi 3.141593, ball 4.188790, birthday 0.475206` |
| Exact ball is 3 pi / 4 | line 1: `exact: pi 3.141593, ball 2.356194, birthday 0.507297` |
| Sweep counts the seeds outside the tolerance | line 5: `sweep: pi 0 of 200, ball 0 of 200, birthday 0 of 200` |

The three experiments, in full (`lines that change` are the numbers of the six lines):

| Experiment | The change | Lines that change | What the changed lines say |
|---|---|---|---|
| A | `random.seed(seed)` taken out of `estimate_volume` | 2, 3, 6 (and `sweep:` does not) | `seed 7:` (pi and ball) and `worst:` change in every run, `repeat:` in all but about 1 run in 2 600; `sweep:` stays `200 of 200` |
| B | `estimate_volume(2, 4000, seed)` made `estimate_volume(2, 40, seed)` in the sweep | 4, 5, 6 | `agree: pi False, ball True, birthday True`; `sweep: pi 54 of 200, ball 200 of 200, birthday 200 of 200`; `worst: pi 0.641593, ball 0.175210, birthday 0.048297` |
| C | `2 ** dim * inside / n` made `4 * inside / n` | 2, 5, 6 (and 4 does not) | `seed 7: pi 3.139960, ball 2.093760, birthday 0.511900`; `sweep: pi 200 of 200, ball 0 of 200, birthday 200 of 200`; `worst: pi 0.085593, ball 2.174790, birthday 0.048297` |

- The mutants (one operator, one number or one label changed) are each caught by at least one line. Four of them are worth a look: `22 people in the simulation` (`birthday 198 of 200`) and `exact birthday for 22 people` (`birthday 196 of 200`) lose some seeds on the sweep, while `birthdays on 364 days` and `one point too few` (`200 of 200` on every line: only the digits give them away) lose none. In all, 18 of the 40 traps and mutants pass the sweep with `200 of 200` on all three numbers and are still caught by other lines: a sweep that passes does not prove the program right, and the six lines word for word are the check.
- The equivalent variants (same six lines): a length without the root (`sum` of squares compared with 1: it is less than 1 when its root is); `random.random() * 2 - 1` for `2 * random.random() - 1`; `math.floor` for `int` on a positive number; `<= 1` for `< 1` (a point exactly on the sphere has chance 0); the exact product written with one fraction; the seed set after the counter.
- **Not caught, on purpose.** A `main` that prints the six lines typed by hand, or constants in place of the estimates, gives the right output. The task says each line is worked out; the check cannot see it, and Hari compares the file. A wider tolerance gives the same lines. The learner's five answers of Part 1 and the sentences of Part 3 are not checked either (the app cannot: Q11).

**Not taught.** A function that calls another function (`estimate_volume` calls `random_point` and `length`): the same gap as PYG-5 to PYG-10. `2 ** dim` with the exponent in a variable (PY-3 shows `2 ** 10`). `int(random.random() * 365)`: PY-4 shows `int(...)` on text and on decimals, but no item turns a random decimal into a day. A comparison inside an f-string (`{a == b}`): PY-9 shows values and calls. A dictionary of lists (`runs = {"pi": pis}`) read in a loop: PY-28 shows values that are numbers. A loop variable that is never used (`for i in range(n)`): PY-13 uses `i`. A line that starts with `#` is taught in no item (the gate says so once: constraint 1). Each is said once here; the hints give the form.

**Not checked.** Windows and macOS (nothing here depends on the system, but the runs were made on Linux only); whether a learner who has done Python A to J can finish this in 120 minutes; whether the three experiments are clear without a hint (they were run, not read by a learner); the exact wording the learner gives in the three experiments (the app cannot check it); a Python older than 3.11 or newer than 3.14 (`random.random()` is promised stable, but only these four were run).

**How this text was made.** The chat that first wrote this gate lost its working folder before a checkpoint, and a second chat rebuilt the gate from the printed output of the first (that was the earlier form of this paragraph). Only `check.py`, `check_text.py`, `build_gate.py` and this template reached the next chat, as loose files, without `reference/lab.py` and `mt_second.py`. At checkpoint 24 those two files were written again from what `check.py` fixes: the strings that each trap and mutant changes, the plan lines, the six lines that `check.py` works out a second way, the number of draws, and the 216 seeds of the second generator. The three text scripts were also brought back in step with each other (this template lacked six phrases that `check_text.py` asks for, and `build_gate.py` wrote the names of code-like traps with a capital letter). No earlier print of the six lines was available in that chat, so they were not compared with one: they are the lines of this run, and `check.py` section 1 works every digit out a second way, without the `random` module and in exact arithmetic. The traps, mutants, equivalent variants and random tests are those of `check.py`.
