# `python/I` Using code you did not write: hard gate (PYG-9)

Written at checkpoint 21 (30 Nov 2026). The tag `PYG-9` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number, listing and line of code below was run for real (Python 3.11.15, 3.12.3 and 3.13.14, with bash, `venv`, `pip` and a network); the scripts are in `reference/`, `toolkit.py`, `check.py` and `build_gate.py` (this text is built from `gate_template.md` and the run).

---

## What the learner sees

**Share a project that rebuilds** (hard version) · region `python/I` · tag `PYG-9` · time seed 120 minutes (estimate)

Uses: PY-35, PY-36, PY-37, PY-38

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-1, PY-4 | running a file with `python file.py`; `float(...)` and `int(...)` in the toolkit |
| Python C | PY-10, PY-11 | `==` and `<`, and `if`, in the toolkit |
| Python D | PY-13 | the `for` loop of `nearest` |
| Python E | PY-18, PY-19, PY-21 | eight functions that `return` their answers and call each other; `None` |
| Python F | PY-22, PY-25, PY-27 | `points[0]`; `zip` and a list comprehension, in the toolkit and in `main.py` |
| Python G | PY-29 | `sum(...)` of a list |
| Python H | PY-31 | a traceback is read from the bottom (the four letters) |
| Terminal A | TM-1, TM-2, TM-3 | `pwd`, `mkdir -p`, `cd`, `ls`, `ls -a` (hidden names such as `.venv`) |
| Terminal B | TM-4, TM-5, TM-6, TM-7 | `>` and `cat`; `cp`; `rm -r` with care; run a Python file and save what it prints |
| Linear algebra A | LA-1, LA-2, LA-3, LA-4 | the five lines of `main.py` worked out by hand: lengths, the mean, which point is nearest, a unit vector |

Needs next: **no new lock.** The real locks already give `python/I` the regions Python A to F, `terminal/TA` and `terminal/TB` (needs.ts: "make a folder, change into it", "copy a file, delete a folder, save output with `>`, run a file"). It comes after `python/H`, and `python/H` needs `la/A` (PYG-8), so the vector ideas are passed too. `tools/check_gate_plan.py` says OK.

### Step 1: the small task (today's task, unchanged)

Task: Make a folder `proj`, an environment in it, and install NumPy there. In `proj` save these two files and run `python main.py` with the environment on: what does it print?

```python
import numpy as np


def rms(xs):
    return np.sqrt(sum([x * x for x in xs]) / len(xs))
```

```python
import statistics
from mytools import rms

print(statistics.mean([3, 4, 5]), f"{rms([3, 4, 5]):.4f}")
```

Freeze to `requirements.txt`: how many lines? Then make a second folder `proj2`, copy only `mytools.py`, `main.py` and `requirements.txt` into it, make a new environment there from `requirements.txt` and run `python main.py`. Do you get the same line?

### Step 2: the gate. Ship the toolkit

A colleague who has never seen your computer wants to run your vector toolkit. You will send her a folder with **three files**, and she will make everything else herself and get the same lines you got. The three files are `vectors.py` (your own module: the toolkit), `main.py` (a short program that uses it) and `requirements.txt` (the list of the one package it needs). Work in the terminal (on Windows in Git Bash, as in the Terminal items); the editor is for the two Python files only.

You start from `toolkit.py`, the colleague's toolkit after the bugs of the last gate were out. It works. Save it as `toolkit.py` in a place of your own and read it once; you will not run it again.

```python
def add(a, b):
    return [x + y for x, y in zip(a, b)]


def scale(k, a):
    return [k * x for x in a]


def sub(a, b):
    return add(a, scale(-1, b))


def length(a):
    return sum([x * x for x in a]) ** 0.5


def distance(a, b):
    return length(sub(a, b))


def unit(a):
    n = length(a)
    if n == 0:
        return None
    return [x / n for x in a]


def hops(a, b):
    return int(distance(a, b) + 0.5)


def nearest(points, target):
    best = points[0]
    for p in points:
        if distance(p, target) < distance(best, target):
            best = p
    return best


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

**Part 1: the tree.** In your home folder make a folder `ship` with a folder `out` inside it, with one command, and go into `ship`. Parts 2 to 4 happen in `ship`.

**Part 2: the two files.**

- `vectors.py` is `toolkit.py` with three changes and no others. (a) Its first line is `import numpy as np`. (b) `length` takes its square root with `np.sqrt(...)` in place of `** 0.5`. `np.sqrt(x)` is the square root of the number `x`: it comes with NumPy, which you meet properly in section 4, and it is the only NumPy call of this project. It gives back a NumPy number and not a plain Python one, and `length` must still give back a plain `float`: wrap it in `float(...)` (PY-4). (c) The ten lines after the functions run only when the file is run itself, never when another file imports it: put them under the guard of PY-36. They stay as they are, indented under it.
- `main.py` imports `statistics` and your module `vectors` (a module is a file: PY-36), keeps these four points in a list called `points`, `[3, 4]`, `[6, 8]`, `[1, 0]` and `[5, 12]`, and prints exactly five lines. Each is a label, a colon, a space and a value:
  - `points:` the list of the four points;
  - `lengths:` the list of the lengths of the four points;
  - `mean length:` the mean of those four lengths (`statistics.mean`, PY-35);
  - `nearest to [4, 6]:` the point of the list that is nearest to `[4, 6]`;
  - `unit of [5, 12]:` the unit vector of `[5, 12]`, each entry rounded to 4 decimals.

  `main.py` must call the functions of `vectors.py`; it may not copy them.

**Part 3: the environment.** Make a virtual environment, named `.venv`, in `ship`. Turn it on. Install NumPy into it. Save the list of what is installed in `requirements.txt` with `>` (PY-38), and look at the file with `cat`: it must hold exactly one line. (Python also makes a folder `__pycache__` the first time one of your files is imported. It is a cache, made again whenever it is missing: you never write in it and never send it.)

**Part 4: run and look.** With the environment on, run `main.py` and save what it prints in `out/run1.txt`; run `vectors.py` itself and save what it prints in `out/self1.txt`. Show both files with `cat`. Show what `ship` holds, hidden names too (`ls -a`), and what `out` holds. Turn the environment off.

**Part 5: the rebuild.** Next to `ship` (not inside it) make a folder `ship2`. Copy into it only the three files that cannot be made again: `vectors.py`, `main.py` and `requirements.txt`. List `ship2`, hidden names too. Go in and build everything else from the list alone: a new `.venv`, on, `python -m pip install -r requirements.txt`. Run `main.py` and save what it prints in `run2.txt`; show it with `cat`; list `ship2` again; turn the environment off. The five lines of `run2.txt` must be the five lines of `out/run1.txt`.

**Part 6: four letters.** Four people tried to rebuild your project and wrote to you. Each letter is real: what it shows is what happened. For each, say in one sentence what is wrong, and give the one command or change that fixes it. Do not guess; the error line and the listing are enough.

**Letter 1.** "I made a folder and copied in `main.py` and `requirements.txt`. I made an environment, turned it on and ran `python -m pip install -r requirements.txt`, which worked. My `ls` shows `main.py  requirements.txt`. Then `python main.py` stops:"

```text
Traceback (most recent call last):
  File "/home/you/scratch/a/main.py", line 2, in <module>
    import vectors
ModuleNotFoundError: No module named 'vectors'
```

**Letter 2.** "I copied all three files into a new folder, made an environment with `python3 -m venv .venv` and turned it on. Then `python main.py` stops:"

```text
Traceback (most recent call last):
  File "/home/you/scratch/b/main.py", line 2, in <module>
    import vectors
  File "/home/you/scratch/b/vectors.py", line 1, in <module>
    import numpy as np
ModuleNotFoundError: No module named 'numpy'
```

**Letter 3.** "I have all three files and the environment is on; `pip install -r` worked. I also made an empty file called `numpy.py`, to remind me what to install. My `ls` shows `main.py  numpy.py  requirements.txt  vectors.py`. Now `python main.py` stops:"

```text
Traceback (most recent call last):
  File "/home/you/scratch/c/main.py", line 5, in <module>
    lengths = [vectors.length(p) for p in points]
               ^^^^^^^^^^^^^^^^^
  File "/home/you/scratch/c/vectors.py", line 17, in length
    return float(np.sqrt(sum([x * x for x in a])))
                 ^^^^^^^
AttributeError: module 'numpy' has no attribute 'sqrt'
```

**Letter 4.** "I wrote my own `vectors.py` from `toolkit.py`: I added the `import` line and the `np.sqrt` change, and nothing else. `python main.py` should print five lines, and it prints 15 lines. The first ten look like a test of the toolkit:"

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
points: [[3, 4], [6, 8], [1, 0], [5, 12]]
lengths: [5.0, 10.0, 1.0, 13.0]
mean length: 7.25
nearest to [4, 6]: [3, 4]
unit of [5, 12]: [0.3846, 0.9231]
```

**Part 7: an experiment (last).** In your home folder run `cp -r ship ship_copy` (`-r` copies a folder and all that is in it: TM-5). Go into `ship_copy` and list it, hidden names too. Save a file `where.py` with the two lines `import sys` and `print(sys.prefix)` (write it with `echo` and `>`, or in the editor). Turn on the environment that is inside `ship_copy` and run `where.py`: which folder does it show? Then turn the environment off, go back to your home folder and remove `ship_copy` (TM-6: `pwd` and `ls` first, type the name yourself).

Constraints:

1. **What you may change.** In `vectors.py`: the first line, the one line of `length`, and the guard with the ten lines under it. You may not change the name or the parameters of a function or add a function. `main.py` is yours: the five printed lines are fixed, how you get them is not.
2. **Predict first.** Before you run `main.py`, work out its five lines on paper from the vector ideas of LA-1 to LA-4 and not from the program. A length prints as a decimal, `5.0`, and your paper may say 5: the same number.
3. **Names.** No file of yours may carry the name of a module you import: not `numpy.py`, `statistics.py`, `random.py` or any other (PY-36).
4. **What travels.** Exactly three files go into `ship2`.
5. **The output.** `python main.py` prints the five lines and nothing else. `python vectors.py` prints exactly the ten lines of the toolkit and nothing else. Spaces at the end of a line do not count. No `print` that you added for looking inside may stay in a file.
6. **The terminal.** Making folders, the environment, the list, the copies and the runs are typed in the terminal. Windows: Git Bash; make the environment with `py -m venv .venv` and turn it on with `source .venv/Scripts/activate` (the folder is `Scripts` there).

Deliver: the commands you typed, from `mkdir` to the last `deactivate`; `requirements.txt`; `out/run1.txt`, `out/self1.txt` and `run2.txt`; the `ls` outputs (`ship`, `out`, `ship2` after the copy, `ship2` after the rebuild); the five lines you worked out before the first run; one sentence and one fix for each of the four letters; and three answers. (1) Three files travelled and the rest of `ship` did not: what are `.venv`, `out` and `__pycache__`, and why is none of them sent? (2) `vectors.py` has ten `print` lines in it and `main.py` imports it: why do they not show when you run `main.py`, and why do they show when you run `python vectors.py`? What does `__name__` hold in each of the two cases? (3) In the experiment, which folder did `where.py` show, and what does that say about copying an environment?

---

## Answer (hidden until opened)

There is no single answer to type in. The vectors are fixed, so these lines must match exactly (spaces at the end of a line do not count).

**Check numbers.** `python main.py` prints five lines:

```text
points: [[3, 4], [6, 8], [1, 0], [5, 12]]
lengths: [5.0, 10.0, 1.0, 13.0]
mean length: 7.25
nearest to [4, 6]: [3, 4]
unit of [5, 12]: [0.3846, 0.9231]
```

`python vectors.py` prints the ten lines of the toolkit (they are also the check numbers of PYG-8):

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

`requirements.txt` has one line, which begins `numpy==` and then a version (the version differs by machine and by day, so it is not quoted: on the check machine it was 2.5.5, and an older version came with Python 3.11). The rebuilt environment prints the same five lines.

- Step 1: `4 4.0825` (the mean of 3, 4 and 5 is exactly 4; the root of the mean of the squares, 9 + 16 + 25 over 3, is 4.0825 to four places); `requirements.txt` has one line (`numpy==` and a version); the rebuilt environment in `proj2` prints `4 4.0825` again. Only one NumPy call is used here, on one number; arrays come in section 4.
- The five lines worked out by hand, before any run:

```text
1. points:            the list as it is written                                  prints [[3, 4], [6, 8], [1, 0], [5, 12]]
2. lengths:           9 + 16 = 25, root 5; 36 + 64 = 100, root 10; 1, root 1;
                      25 + 144 = 169, root 13                                    prints [5.0, 10.0, 1.0, 13.0]
3. mean length:       (5 + 10 + 1 + 13) / 4 = 29 / 4                             prints 7.25
4. nearest to [4, 6]: the point minus [4, 6] is (-1, -2), (2, 2), (-3, -6), (1, 6):
                      squares added 5, 8, 45, 37; the smallest is the first      prints [3, 4]
5. unit of [5, 12]:   divide by the length 13: 5/13 = 0.3846..., 12/13 = 0.9231...  prints [0.3846, 0.9231]
```

  For line 4 no root is needed on paper: the point with the smallest sum of squares is also the nearest one.

- **The two files** (the ones the session below used):

```python
import numpy as np


def add(a, b):
    return [x + y for x, y in zip(a, b)]


def scale(k, a):
    return [k * x for x in a]


def sub(a, b):
    return add(a, scale(-1, b))


def length(a):
    return float(np.sqrt(sum([x * x for x in a])))


def distance(a, b):
    return length(sub(a, b))


def unit(a):
    n = length(a)
    if n == 0:
        return None
    return [x / n for x in a]


def hops(a, b):
    return int(distance(a, b) + 0.5)


def nearest(points, target):
    best = points[0]
    for p in points:
        if distance(p, target) < distance(best, target):
            best = p
    return best


if __name__ == "__main__":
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

```python
import statistics
import vectors

points = [[3, 4], [6, 8], [1, 0], [5, 12]]
lengths = [vectors.length(p) for p in points]
print("points:", points)
print("lengths:", lengths)
print("mean length:", statistics.mean(lengths))
print("nearest to [4, 6]:", vectors.nearest(points, [4, 6]))
print("unit of [5, 12]:", [round(x, 4) for x in vectors.unit([5, 12])])
```

- **The session**, from `mkdir` to the rebuild (`$ ` is your prompt; the transcript was run with bash on Linux; the check made the environments with the interpreter that runs it, and you type `python3 -m venv .venv`; `<version>` stands for the NumPy version of your machine; the order of the names in a listing can differ on your system):

```text
$ mkdir -p ship/out
$ cd ship
$ python3 -m venv .venv
$ source .venv/bin/activate
$ python -m pip install numpy
  ...the download lines...
Successfully installed numpy-<version>
$ python -m pip freeze > requirements.txt
$ cat requirements.txt
numpy==<version>
$ python main.py > out/run1.txt
$ python vectors.py > out/self1.txt
$ cat out/run1.txt
points: [[3, 4], [6, 8], [1, 0], [5, 12]]
lengths: [5.0, 10.0, 1.0, 13.0]
mean length: 7.25
nearest to [4, 6]: [3, 4]
unit of [5, 12]: [0.3846, 0.9231]
$ cat out/self1.txt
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
$ ls -a
.  ..  .venv  __pycache__  main.py  out  requirements.txt  vectors.py
$ ls out
run1.txt  self1.txt
$ deactivate
$ cd ..
$ mkdir ship2
$ cp ship/vectors.py ship/main.py ship/requirements.txt ship2
$ cd ship2
$ ls -a
.  ..  main.py  requirements.txt  vectors.py
$ python3 -m venv .venv
$ source .venv/bin/activate
$ python -m pip install -r requirements.txt
  ...the download lines...
Successfully installed numpy-<version>
$ python main.py > run2.txt
$ cat run2.txt
points: [[3, 4], [6, 8], [1, 0], [5, 12]]
lengths: [5.0, 10.0, 1.0, 13.0]
mean length: 7.25
nearest to [4, 6]: [3, 4]
unit of [5, 12]: [0.3846, 0.9231]
$ ls -a
.  ..  .venv  __pycache__  main.py  requirements.txt  run2.txt  vectors.py
$ deactivate
$ cd ..
```

- **The experiment** (Part 7), run for real:

```text
$ cp -r ship ship_copy
$ cd ship_copy
$ ls -a
.  ..  .venv  __pycache__  main.py  out  requirements.txt  vectors.py
$ echo "import sys" > where.py
$ echo "print(sys.prefix)" >> where.py
$ source .venv/bin/activate
$ python where.py
/home/you/ship/.venv
$ deactivate
$ cd ..
$ pwd
/home/you
$ ls
ship  ship2  ship_copy
$ rm -r ship_copy
$ ls
ship  ship2
```

  `cp -r` copied everything, the environment too (the listing shows `.venv`, `out` and `__pycache__`), and `where.py` printed the path of the environment of `ship`, not of `ship_copy`: the copy is still wired to the folder it was made in. (The script that turns the copy on, `.venv/bin/activate`, holds the path of the old folder: a `grep` for it in the copy found the line when this text was built.) So a copied environment is not an environment of its own, and may break the day the old folder is gone. This is why an environment is **rebuilt from the list** and not copied.

- **The four letters** (the last line of each error is what the check quotes; the lines above it, and the `^` marks, differ a little between Python versions):

| Letter | The error | What is wrong | The fix |
|---|---|---|---|
| 1 | `ModuleNotFoundError: No module named 'vectors'` | `main.py` imports your own file, and the file was not sent: `requirements.txt` lists only packages from outside (here NumPy), never your own modules. The traceback stops at line 2 of `main.py`, `import vectors`. | copy `vectors.py` next to `main.py` (three files travel) |
| 2 | `ModuleNotFoundError: No module named 'numpy'` | The environment exists but nothing was installed into it (the same error comes if the environment is not on and the machine's own Python has no NumPy). The traceback shows two files: `main.py` line 2, then `vectors.py` line 1, `import numpy as np`: the error was raised where the import is, in the module, not in `main.py`. | with the environment on: `python -m pip install -r requirements.txt` |
| 3 | `AttributeError: module 'numpy' has no attribute 'sqrt'` | `numpy` is installed, but the folder holds a file named `numpy.py`. A file in the folder of the program is found first, so `import numpy` loaded the empty file, which has no `sqrt`: the same thing as `random.py` in PY-36. The error is raised in `vectors.py`, where `np.sqrt` is called, and `vectors.py` is right. | delete or rename `numpy.py` (and the `__pycache__` it made, if any) |
| 4 | no error: 15 lines on the screen | A module's top-level lines run when the module is imported (PY-36). Without the guard, `import vectors` ran the toolkit's ten lines, and then `main.py` printed its five: ten first, then five. | indent the ten lines under `if __name__ == "__main__":` |

**What a good answer shows**

1. **`mkdir -p ship/out` makes both folders in one go** (TM-2). Without `-p` it fails while `ship` does not exist. After it, `ls -a` of `ship` shows `.  ..  .venv  __pycache__  main.py  out  requirements.txt  vectors.py` once the project has run (`.venv`, `__pycache__` and `out` are what the run added).
2. **The guard separates "run" from "import".** `__name__` is `"__main__"` in the file you run and the module's own name, `vectors`, when another file imports it (PY-36). So `python vectors.py` prints the ten lines and `python main.py` prints five. Without the guard `main.py` shows 15 lines: the ten of the toolkit first, because the import runs before the next line of `main.py`.
3. **`float(np.sqrt(...))` is there for a reason.** `np.sqrt` gives a NumPy number. A NumPy number prints as `5.0` on its own, so the first line of the toolkit's self-check looks right, but inside a list, with NumPy 2 and later, it prints as `np.float64(5.0)`: `lengths: [np.float64(5.0), np.float64(10.0), np.float64(1.0), np.float64(13.0)]`, and the unit lines show it too. The lines differ from the check numbers, and no error says why. The `float(...)` turns it into the plain number the check numbers show.
4. **`requirements.txt` has one line** because the environment holds only NumPy, and NumPy needs nothing else, and because `pip freeze` lists the environment that is ON. Run with the environment off, it lists the packages of the machine's own Python instead: 129 lines with the system Python 3.12 of the check machine, and nothing at all (an empty `requirements.txt`) with the two Pythons that `uv` installed there (3.11 and 3.13), which hold no packages. Neither is the one line: a long list makes a stranger install a machine's worth of packages, and an empty one installs nothing, so the rebuild ends as letter 2 does. Your own files are never on the list.
5. **The rebuild is the proof.** `ship2` first holds exactly three files (`.  ..  main.py  requirements.txt  vectors.py`). After the rebuild it holds `.  ..  .venv  __pycache__  main.py  requirements.txt  run2.txt  vectors.py`: `.venv` and `__pycache__` were made on the spot and `run2.txt` is what you saved. The five lines of `run2.txt` are the five of `out/run1.txt`. A stranger who gets those three files and does the same gets the same lines.
6. **What each thing in `ship` is.** `.venv` is the environment: it can be made again from `requirements.txt`, and it is large and tied to the machine. `out` holds results of runs, not the project. `__pycache__` is Python's cache of the modules it imported. None of the three is sent. (`ls` leaves `.venv` out because its name begins with a dot: TM-3.)
7. **The prediction was written before the first run.** The five hand-made lines are what you compare `run1.txt` with, line by line. A wrong line shows at once: `lengths:` with `np.float64(` in it, or `unit of [5, 12]:` with five digits, or `nearest` with another point.
8. **Do not name a file after a module you import** (PY-36's `random.py`, now `numpy.py`). The error is not about the file you named wrongly: it is raised somewhere else, in a line that is right.

**If you are stuck** (open only then)

- The tree: `mkdir -p ship/out`, then `cd ship`. `pwd` shows where you are. `ls -a` shows hidden names.
- `vectors.py`: the first line is `import numpy as np`. In `length` write `float(np.sqrt(...))` with what was under `** 0.5` inside the brackets. The guard is `if __name__ == "__main__":` and the ten lines go four spaces in under it. Run `python vectors.py` and count the lines: ten.
- `main.py`: `import statistics`, `import vectors`, then `vectors.length(p)` for a point `p`. A list of lengths is a list comprehension (PY-27). For the unit vector: `[round(x, 4) for x in ...]`.
- The environment: `python3 -m venv .venv`, then `source .venv/bin/activate`. A file `where.py` with `import sys` and `print(sys.prefix != sys.base_prefix)` says `True` when it is on (PY-37). Install: `python -m pip install numpy`. List: `python -m pip freeze > requirements.txt`, then `cat requirements.txt`: one line.
- The rebuild: three files only. Copy one by one if the three-in-one `cp` is new to you: `cp ship/vectors.py ship2`, and the same for the other two. New environment in `ship2`, on, then `python -m pip install -r requirements.txt`.
- The letters: read the last line of the error, then the line above it (which file, which line). "No module named" says something was never found or never installed; "has no attribute" for a module that exists says that something else took its name. Look at the `ls` of the letter.
- Windows: Git Bash. `py -m venv .venv` and `source .venv/Scripts/activate`; `deactivate` is the same. The list is made with `>` in Git Bash, not in PowerShell (PY-38). `cp -r` and `rm -r` are the same in Git Bash.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. `python/I` already needs Python A to F, `terminal/TA` and `terminal/TB` in `needs.ts`, and `la/A` comes through `python/H` (PYG-8). `tools/audit_taught.py python/I` takes 12 regions and 49 items as allowed (Python A to H, Terminal A and B, Linear algebra A and `python/I` itself) and says OK for both reference files, with one hint: `np.sqrt()` (see below). The plan check says OK.

**Your decisions.**
- Same as the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 120 minutes (the plan's estimate). Nobody has timed a learner. The learner types about 25 terminal commands, writes two short files, predicts five lines, and answers four letters and three questions.
- Today's task, `Share a project that rebuilds`, is kept as Step 1 word for word. The gate does not reuse its code: it uses its idea (a project, an environment, a list, a rebuild) with a bigger project.

**Choices I made.**
- **The toolkit of PYG-8 is the project.** The same eight functions, now as a module, so that the ten check lines are the same as in PYG-8 (the check proves it) and the rebuilt project can be compared line for line. The new things are only the import, one call of `np.sqrt`, and the guard.
- **One NumPy call.** The project needs a real package, and the only one in the plan is NumPy. `np.sqrt` is taught nowhere before NP-21 (the audit says so), so the task names it in one sentence and says it is the only NumPy call. This is the one HINT of the audit. `import numpy as np` is the form PY-38 shows.
- **`float(...)` is a quiet trap, on purpose.** With NumPy 2 a bare `np.sqrt` result prints as `np.float64(5.0)` inside lists. No error appears; the lines differ from the check numbers. The task says that `length` gives a plain `float`, and the hand-made prediction shows the plain numbers. It is a gap in the items: NumPy number types are section 4.
- **The four letters are the traps, run.** Each stranger's mistake was reproduced for real in a scratch folder with the same files: a rebuild that misses a file (`vectors.py`), a rebuild that never installed (`numpy`), a file named after a module you import (`numpy.py`), and top-level lines that run on import (no guard). The learner reads an error and a listing, as in PYG-8, but now the mistake is in the way the project is shipped and not in one function.
- **`cp -r ship ship2` is shown, not asked for.** Part 7 makes the learner do the wrong thing once and see that the environment of the copy points at the old folder. The check ran it: `where.py` in `ship_copy` prints the path of `ship/.venv`.
- **`rm -r` once, with care.** Part 7 ends with `rm -r ship_copy`, after `pwd` and `ls` (TM-6). It is the only delete.
- **Ten self-check lines, five lines in `main.py`.** Both outputs are saved and compared: `main.py` shows that the guard keeps the ten lines out of an import; `vectors.py` run itself shows that they still run when asked.
- **The version of NumPy is not in any check.** `requirements.txt` is checked for one line that begins `numpy==`. The text says the version differs by machine and by day.

**The traps and mutants, run (`check.py`, first line that differs).** 8 traps and 16 mutants were run; each differs from the expected output, and an error counts. The functions of `vectors.py` were compared with a second way (`math.hypot`, `math.dist`, exact fractions for the half-up rounding of `hops`) on 1 500 random draws, 6 000 calls (4 functions per draw, run inside the environment that was built), with no difference; the answers are plain `float` and `int`, and no function changes its arguments. Step 1 was run for real, in a folder `proj` and a folder `proj2`.
- A rebuild without `vectors.py`: `ModuleNotFoundError: No module named 'vectors'`. A rebuild with nothing installed: `ModuleNotFoundError: No module named 'numpy'`. An empty `numpy.py` in the folder: `AttributeError: module 'numpy' has no attribute 'sqrt'`. No guard: 15 lines, the ten of the toolkit first.
- `cp -r ship ship2`: copies `.venv`, `out` and `__pycache__`, and the copied environment still points at `ship`. `length` without `float(...)`: `np.float64(` in the lists (NumPy 2.5 on the check machine). `pip freeze` with the environment off: 129 lines (system Python 3.12) or 0 lines (the `uv` Pythons 3.11 and 3.13) on the check machine, not one. A guard written `__name__ == "main"`: `python vectors.py` prints nothing.
- The mutants (one operator or one label of `vectors.py` or `main.py` changed, one line missing) are each caught by at least one line.
- **Not caught, on purpose.** A `main.py` that prints the five lines without calling `vectors` (the lines written out by hand) gives the right output. The task says `main.py` must call the functions, and the check cannot see it; Hari compares the file.

**Not taught.** `np.sqrt` (hint, named in the task). `float(...)` on a NumPy number and the `np.float64(` display (section 4). `__pycache__`: it is first met in GT-6, Git, which this gate does not pull; the task says in one sentence what it is. `cp` with several files in one command (`cp a b c folder`): TM-5 shows one file into a folder, so the hints give three single `cp` lines. A function that calls another function (the same gap as in PYG-5 to PYG-8). A traceback that goes through two files (`main.py`, then `vectors.py`) is one step beyond PY-31, whose example has one file. `import ... as np` is PY-38's own form, shown by example. A line that starts with `#` is not used here. `try`, `except`, `raise`: not needed.

**Not checked.** Windows (everything ran on Linux): `py -m venv`, `source .venv/Scripts/activate` in Git Bash (from PY-37, not run), the `Scripts` folder; macOS; Python 3.14; NumPy 1.x (with it the unwrapped `np.sqrt` prints plain numbers in lists and that trap does not show; a learner who installs today gets NumPy 2); an offline machine (the install needs PyPI, and `pip install -r` needs it again); Linux systems that need a package (usually `python3-venv`) before `venv` works (PY-37 says so). The numbers of seconds are not a claim: on the check machine making an environment took 2 to 5 seconds and the install about 3. Whether a learner who has done Python A to H, the Terminal and linear algebra A can finish this in 120 minutes. The other cause named for letter 2 (the environment is off, and the machine's own Python has no NumPy). Whether the learner's own shell history is right: the app cannot tell, and the transcript is the comparison.
