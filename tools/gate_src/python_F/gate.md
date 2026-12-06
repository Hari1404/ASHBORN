# `python/F` Ordered collections: hard gate (PYG-6)

Written at checkpoint 18 (29 Nov 2026). The tag `PYG-6` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Round-robin table** (hard version) · region `python/F` · tag `PYG-6` · time seed 105 minutes (estimate)

Uses: PY-22, PY-23, PY-24, PY-25, PY-26, PY-27

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3, PY-4 | arithmetic for the totals (`3 * wins + 2 * draws`); `str()` and `+` to write a move such as `+2` |
| Python B | PY-8, PY-9 | `", ".join(...)` for the matches still to play; f-strings with widths (`:<8`, `:>4`) for the rows |
| Python C | PY-10, PY-11, PY-12 | comparisons for a win, a draw and a loss; `if`, `elif`, `else`; `and` in the totals |
| Python D | PY-13, PY-14, PY-16, PY-17 | `for` loops and an empty `print()`; accumulators for the four numbers of a team and for the three totals; `continue` for a match the team did not play |
| Python E | PY-18, PY-19, PY-21 | functions that call other functions and `return` their answer; `teams` is a name outside the functions |

Needs next: nothing new. Python A to E come before Python F in the same subject, so these pulls are free (the locks that exist today).

### Step 1: the small task (today's task, unchanged)

Task: Let `scores = [72, 88, 91, 65, 79, 95, 58]`. Print, one per line: the mean (sum divided by count) to 2 decimals; the list of scores above the mean; the position of the highest score (find it with a loop and `enumerate`); the scores sorted from highest to lowest; `scores` itself again (it must still be in the original order); and the list of (position, score) pairs for the scores below 70.

### Step 2: the gate. Run the Thursday league table

A five-a-side club runs a Thursday league with five teams: Foxes, Hawks, Otters, Ravens and Wolves. Every team plays every other team once, so the season is 10 matches, played in five rounds of two. The secretary keeps two lists, both in the order the matches were played. `fixtures` holds one tuple `(home, away)` for each match. `results` holds one tuple `(home goals, away goals)` for each match played so far. Nine matches have been played; Hawks against Otters is still to come, so `results` is one shorter than `fixtures`. The first match was Ravens at home to Wolves and it ended 2-2; the third was Otters at home to Foxes, and Foxes won 3-2.

The secretary wants a table she can print: where every team stands, and who moved up or down because of the match played last. She wants the same report as it was after the 7th match too, because the sponsor asks about that night. And her two lists are the club's record: they must come out of the program exactly as they went in.

The data, typed as it is:

```text
fixtures = [("Ravens", "Wolves"), ("Foxes", "Hawks"),
            ("Otters", "Foxes"), ("Wolves", "Hawks"),
            ("Ravens", "Hawks"), ("Otters", "Wolves"),
            ("Ravens", "Otters"), ("Wolves", "Foxes"),
            ("Foxes", "Ravens"), ("Hawks", "Otters")]
results = [(2, 2), (1, 1), (2, 3), (0, 1), (3, 1), (1, 3), (0, 3), (1, 0), (0, 3)]
```

Constraints:

1. **Lists and tuples only.** The data is the two lists above. No dictionary, no `lambda`, no `import`, no `input()`. A list `teams = ["Foxes", "Hawks", "Otters", "Ravens", "Wolves"]` stands at the top of the file, outside every function.
2. **`record(team, fixtures, results)`** gives back one tuple, `(played, points, goals_for, goals_against)`, for one team, counting only the matches that have a result. It prints nothing.
3. **`table(fixtures, results)`** gives back a list of 5 tuples, one for each team, the best team first. Each tuple holds the team's name and its numbers; the order of the items inside the tuple is yours to decide. It asks `record` for the numbers, prints nothing, and does not change the lists it is given.
4. **The rules of the league.** A win gives 3 points, a draw 1 and a loss 0. A team stands higher with more points. If two teams are level on points, the one with the better goal difference (goals for minus goals against) stands higher. If they are level on that too, the one with more goals for. (In this data no two teams are level on all three, so you need no fourth rule.)
5. **`report(fixtures, results)`** prints one table, in exactly this layout: 8 lines and then an empty line.
   - Line 1: `After N matches, last match HOME HG-AG AWAY`, where `N` is the number of results and the last match is the last one that has a result.
   - Line 2: `To play: ` and then the matches that have no result yet, each written `Home v Away`, separated by a comma and a space.
   - Line 3, the header, exactly: `Pos Team     P Pts  GD  GF  Move`
   - Lines 4 to 8: one row for each team, the best first. The place (1 to 5) right-aligned in 3 characters, one space, the name left-aligned in 8 characters, then the matches played right-aligned in 2, the points in 4, the goal difference in 4, the goals for in 4 and the move in 6.
   - The **move** of a team is its place in the table before the last match minus its place now. A team that went up 2 places shows `+2`, one that went down 1 place shows `-1`, and one that did not move shows `=`. The table before the last match is the table of the same function for the results without the last one.
   - `report` must leave `results` exactly as it found it.
6. **`totals_ok(fixtures, results)`** gives back `True` or `False`: do three totals hold for the table? (a) The goals for of the five teams add up to all the goals in `results`. (b) The five goal differences add up to 0. (c) The points of the five teams add up to 3 for every match that has a winner and 2 for every draw. It prints nothing.
7. **The output: exactly 20 lines, in this order, and nothing else.** First `report(fixtures, results)`. Then `report(fixtures, results[:7])`, the same report as it was after the 7th match. Then one line `fixtures A results B C D`, where `A` and `B` are how many fixtures and how many results there are at that point, `C` is the first result and `D` the last one, written as tuples. The last line is `check ok` if `totals_ok(fixtures, results)` gives `True`, and `check FAILED` otherwise. Spaces at the end of a line do not count.
8. **Plan first, then predict.** Before any code, write your plan in 3 to 5 lines at the top of the file: which function asks which, and in which order you will build and test them. (A line that starts with `#` is a note: Python skips it.) Then, before you run anything, work out on paper the four numbers of Ravens and of Wolves after nine matches (played, points, goals for, goals against), and write down which of the two will stand higher, and why. Then write the program, run it, and compare.

Deliver: `round_robin.py`, its 20 lines of output, and two sentences: (1) which line of your program gives you the results without the last one, and what would `results` have held at the end of the program if that line had been `before = results` followed by `before.pop()`? (2) after nine matches one pair of teams is level on points and goal difference, and another pair is level on points only: name both pairs, and say what puts the higher team of each pair above the other.

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so this output must match exactly (spaces at the end of a line do not count). It has 20 lines: two reports of 9 lines (8 and an empty line), the line about the lists, and the check.

**Check numbers**

```text
After 9 matches, last match Foxes 0-3 Ravens
To play: Hawks v Otters
Pos Team     P Pts  GD  GF  Move
  1 Ravens   4   7   2   8    +2
  2 Wolves   4   7   2   6    -1
  3 Hawks    3   4  -1   3    +1
  4 Foxes    4   4  -3   4    -2
  5 Otters   3   3   0   6     =

After 7 matches, last match Ravens 0-3 Otters
To play: Wolves v Foxes, Foxes v Ravens, Hawks v Otters
Pos Team     P Pts  GD  GF  Move
  1 Wolves   3   4   1   5    +1
  2 Foxes    2   4   1   4    +1
  3 Ravens   3   4  -1   5    -2
  4 Hawks    3   4  -1   3     =
  5 Otters   3   3   0   6     =

fixtures 10 results 9 (2, 2) (0, 3)
check ok
```

- Step 1: `78.29`; `[88, 91, 79, 95]`; 5; `[95, 91, 88, 79, 72, 65, 58]`; `[72, 88, 91, 65, 79, 95, 58]` (`sorted` gives a new list and leaves `scores` alone); `[(3, 65), (6, 58)]`.
- `record` after nine matches, as `(played, points, goals_for, goals_against)`: Foxes `(4, 4, 4, 7)`, Hawks `(3, 4, 3, 4)`, Otters `(3, 3, 6, 6)`, Ravens `(4, 7, 8, 6)`, Wolves `(4, 7, 6, 4)`. Hawks and Otters have played 3 matches, the others 4, because the 10th match is theirs.
- Ravens by hand: draw 2-2 with Wolves (1 point), win 3-1 against Hawks (3), loss 0-3 at home to Otters (0), win 3-0 away at Foxes (3). That is 7 points, goals for $2 + 3 + 0 + 3 = 8$ and goals against $2 + 1 + 3 + 0 = 6$. Wolves by hand: draw 2-2 (1), loss 0-1 at home to Hawks (0), win 3-1 away at Otters (3), win 1-0 at home to Foxes (3). That is 7 points, goals for $2 + 0 + 3 + 1 = 6$ and goals against $2 + 1 + 1 + 0 = 4$. Both teams have 7 points and a goal difference of $+2$, and goals for decide: Ravens (8) stand above Wolves (6).
- Hawks and Foxes are level on 4 points. Hawks have goal difference $-1$ and Foxes $-3$, so Hawks stand higher, although Foxes scored more goals (4 against 3). Goal difference comes before goals for. Otters have 3 points and a goal difference of 0, the best of the bottom three, and still stand last: points come first.
- The move, run 1. After 8 matches the order was Wolves, Foxes, Ravens, Hawks, Otters; after the 9th (Foxes 0-3 Ravens) it is Ravens, Wolves, Hawks, Foxes, Otters. Ravens went from 3rd to 1st (`+2`), Wolves from 1st to 2nd (`-1`), Hawks from 4th to 3rd (`+1`), Foxes from 2nd to 4th (`-2`), and Otters stayed 5th (`=`). Every place gained is a place lost by someone else, so the five moves add up to 0.
- Run 2. After 6 matches the order was Ravens, Wolves, Foxes, Hawks, Otters; after the 7th (Ravens 0-3 Otters) it is Wolves, Foxes, Ravens, Hawks, Otters. Four teams have 4 points. The rule sorts them: Wolves ($+1$, 5 goals for) above Foxes ($+1$, 4), then Ravens ($-1$, 5) above Hawks ($-1$, 3). Otters have 3 points and stand last. The moves are `+1`, `+1`, `-2`, `=`, `=`.
- The last line: goals for $8 + 6 + 3 + 4 + 6 = 27$ and 27 goals in the nine results; goal differences $2 + 2 - 1 - 3 + 0 = 0$; points $7 + 7 + 4 + 4 + 3 = 25 = 3 \cdot 7 + 2 \cdot 2$ (seven matches with a winner, two draws). So `check ok`.

**What a good answer shows**

1. `zip(fixtures, results)` pairs the first fixture with the first result, and so on, and stops at the end of the shorter list without saying anything (PY-25). With 10 fixtures and 9 results it gives 9 pairs, and Hawks against Otters is left out, which is right for `record`. A loop `for i in range(len(fixtures))` that reads `results[i]` fails on the 10th fixture with `IndexError: list index out of range`.
2. `record` unpacks every pair twice (PY-24): `home, away = match` and `hg, ag = score`. It asks whether the team was at home or away, and gives the names `mine` and `theirs` to its goals and the other side's, so that the points rule is written once: `mine > theirs` is 3, `mine == theirs` is 1 (PY-11). A match the team did not play is skipped with `continue` (PY-17). If only home matches are counted, Ravens come out as `3 4 -1 5` and not `4 7 2 8`. A draw worth 0 gives Ravens 6 points, a draw worth 2 gives them 8.
3. `record` returns one tuple (PY-24), and `table` unpacks it into four names. If `record` prints its numbers instead of returning them, `table` stops with `TypeError: cannot unpack non-iterable NoneType object` (PY-19).
4. **The tie rule is the order of the tuple.** Tuples are compared item by item from the left, so a row `(points, goal_difference, goals_for, played, team)` sorted with `sorted(rows, reverse=True)` puts the table in the right order with no other code (a hint, not an item: see below). The wrong orders each show. Goals for before goal difference puts Foxes above Hawks in the first table (Ravens, Wolves, Foxes, Hawks, Otters) and Ravens above Foxes in the second. If the name stands before goals for in the tuple, goals for never decide: Wolves stand above Ravens in the first table (Wolves, Ravens, Hawks, Foxes, Otters; on a full tie the name decides backwards because of `reverse=True`). In the second table that wrong rule comes out right by luck, because the names fall in the right order, so only the first table shows it. "Points only" with the name right after the points gives the same wrong first table, and a tuple that starts with the name sorts the whole table by name. Without `reverse=True` the table is upside down and starts with Otters.
5. `.sort()` changes the list itself and gives back `None` (PY-23). `rows = rows.sort(reverse=True)` makes `rows` `None`, and the first loop over it stops with `TypeError: 'NoneType' object is not iterable`. `sorted(rows, reverse=True)` gives a new list, and that is what `table` returns.
6. **The table before the last match comes from a copy, not from a second name.** `results[:n - 1]` (or `results[:-1]`, as in PY-6) is a slice: a new list (PY-22), so `results` stays as it was. `before = results` is no copy (PY-26): it is the same list under a second name, and `before.pop()` removes the last result from `results` too. If the table is made first and the `pop` comes after the last match has been read, everything looks right until the last line, which reads `fixtures 10 results 8 (2, 2) (1, 0)` instead of `fixtures 10 results 9 (2, 2) (0, 3)`. If the `pop` comes before the last match is read, the program stops at once with `IndexError: list index out of range`. `results.copy()` or `results[:]` before the `pop` also work (PY-26).
7. `place` goes through the rows with `enumerate` (PY-25) and returns from inside the loop (PY-19). Positions count from 0, so the place is `i + 1`: a place counted from 0 makes every move one too small (Ravens `+1` and not `+2`). The move is the place before minus the place now; with the sign the other way round Ravens show `-2`. A move that is not written with a sign (`2` and not `+2`) is wrong: `"+" + str(move)` for a gain (PY-4), `str(move)` already carries the minus for a loss, and `=` for no move.
8. The rows are one f-string with widths (PY-9): the place `:>3`, the name `:<8`, the numbers `:>2`, `:>4`, `:>4`, `:>4` and the move `:>6`. A name that is not padded to 8, or a goal difference in 3 characters, moves every number after it. The header is the text of the task, typed once and compared by eye with a row.
9. The matches still to play are the slice of `fixtures` after the last result, `fixtures[n:]` (PY-22): it is exactly what `zip` hid. A comprehension makes the texts (PY-27), `", ".join(...)` puts them in one line (PY-8). `fixtures[n - 1:]` would list Foxes against Ravens, which has been played.
10. The second report is `report(fixtures, results[:7])` (PY-22): a new list of the first 7 results, so `results` is not touched. The table after 7 matches has four teams on 4 points, so this run is a second test of the tie rule.
11. `totals_ok` is three accumulators and one loop over `results` for the goals and the draws (PY-16). It catches a table whose goals against are not counted in away matches (the goal differences then do not add up to 0) and a draw worth the wrong number of points. **It does not prove the table right:** a program that swaps home and away everywhere passes all three totals and still prints a wrong table. The check numbers above are the proof, and the line `check ok` is only a first alarm.
12. The prediction was written before the run: Ravens and Wolves both have 7 points and $+2$, and the 8 goals of Ravens against the 6 of Wolves put Ravens first. The plan notes put the functions in the order they were tested (`record` before `table` before `place` before `report`).

**If you are stuck** (open only then)

- Build one function at a time, in the order of your plan, and print a few calls before you write the next one. For `record("Ravens", fixtures, results)` say the answer before you run: it is a tuple of four numbers.
- `record`: four counters that start at 0 (PY-16). `for match, score in zip(fixtures, results):` pairs a fixture with its result (PY-25). Then `home, away = match` and `hg, ag = score` (PY-24). If `team == home`, then `mine, theirs = hg, ag`; if `team == away`, then `mine, theirs = ag, hg`; otherwise `continue` (PY-17). Add 1 to `played`, add `mine` to goals for and `theirs` to goals against, and add 3, 1 or 0 to the points with `if`, `elif` (PY-11). End with `return played, points, gf, ga` (PY-24).
- `table`: start with `rows = []`. For every `team` in `teams` (a name outside the function: PY-21 showed that a function can read one), unpack the four numbers of `record`, and `rows.append(...)` one tuple (PY-23). A function can call another one by its name, as `table` calls `record`.
- **The tie rule.** No item shows how Python compares tuples, so try it in the shell: `(7, 2, 8) > (7, 2, 6)` and `(7, 2, 8) > (6, 9, 9)`. Python looks at the first item; only if they are equal does it look at the second, and so on. So if the numbers stand in the tuple in the order of the rule, `sorted(rows, reverse=True)` is the whole rule. The name has to be in the tuple too: put it last. `sorted` gives a new list; `.sort()` gives `None` (PY-23).
- `place(team, rows)`: `for i, row in enumerate(rows):`, and when the row is the team's, `return i + 1` (PY-25, PY-19). If the name is the last item of your tuple, it is `row[-1]` (PY-22).
- The table before the last match needs the results without the last one. A slice makes a new list: `results[:n - 1]` with `n = len(results)` (PY-22, and PY-6 for `[:-1]`). Do not write `before = results`: that is a second name for the same list (PY-26).
- The matches to play: `fixtures[n:]` is the part of `fixtures` after the last result. For each pair `pair`, `pair[0] + " v " + pair[1]` is the text (PY-4), and `", ".join(texts)` makes the line (PY-8). A comprehension builds the list of texts (PY-27).
- A row: one f-string with the widths of the task (PY-9). Start with the header and one row, and compare the columns by eye. The move: `move = place(team, before) - place(team, after)` works if both tables are lists, or use the position you already have from `enumerate`. Write three cases with `if`, `elif`, `else` (PY-11).
- `totals_ok`: one loop over `results` that adds the goals and counts the draws; one loop over the rows of `table` that adds the goals for, the goal differences and the points; the number of points wanted is `3 * (len(results) - draws) + 2 * draws` (PY-3, PY-16). Join the three tests with `and` (PY-12).
- The empty line after a table is `print()` (PY-13).
- Before the last line of output, say out loud what each of the 20 lines should hold. A table in which two moves are wrong usually has one place counted from 0.
- To run the file on Windows after installing from python.org, `py round_robin.py` works, as in PY-1. The program takes no input.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls from Python A to E, which come before Python F in the same subject. The plan said "cross: none".

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 105 minutes (the plan's estimate). Nobody has timed a learner. The reference is 97 lines (the plan notes, the data, five functions and the main part), and the 20 lines of output are compared by eye; if 105 is short, it is your call.
- Today's task, `Class scores`, is kept as Step 1 word for word. The gate does not reuse its numbers.

**Choices I made.**
- **No dictionary and no `xs[i] = v`.** Dictionaries come in Python G. Changing a list item by its place is shown in no item of Python A to F (the only `x[i] = v` lines in those items are errors, in PY-6, PY-7 and PY-24). So a team's numbers cannot be kept in a list that is updated by place. The learner has to work out each team's record in one pass over the two lists, which is what `record` does, and PY-24 (return two or more values as one tuple) and PY-25 (`zip`) are then real tools and not exercises.
- **Nine results for ten fixtures.** A round robin of five teams has exactly 10 matches. With the last one still to play, `zip` stops silently at the shorter list (PY-25's trap made real), the table has two teams with 3 matches played and three with 4, and the line `To play:` has to be found with a slice of the part of `fixtures` that `zip` skipped.
- **Two runs of one function, and a slice.** `report(fixtures, results[:7])` makes the learner see that a function that is handed a list has the same list, not a copy (PY-26): the same `report` is used on all the results and on a slice of 7.
- **The tie rule is only reachable through tuple order.** Items teach `sorted` on a list of numbers and `reverse=True` (PY-23), but no item compares tuples. So the central step is a hint, as the plan said ("tuple order as a tie rule (hint only)"). The task states the rule in words and says nothing about how to sort.
- **The data was searched for, not chosen** (`search_data.py`: random lists of nine scores were tried until 15 passed, after 102 246 tries; I took the one with the most varied moves). The conditions: no two teams level on all three numbers in any of the tables after 6, 7, 8 and 9 matches; in the final table a pair level on points and goal difference (decided by goals for) and a pair level on points only (decided by goal difference); the goals-for pair is in alphabetical order, so `(points, goal_difference, team)` with `reverse=True` gets it wrong; goals for before goal difference, goal difference without goals for, points only, and no `reverse` each change the final table; a negative and a zero goal difference exist; 2 or 3 draws; the last match is not a draw; the last match moves at least one team up 2 places, one down and one not at all; the 7th match moves several teams, and the table after 7 has points ties. The chosen list has moves `+2, -1, +1, -2, =` in run 1 (all different) and `+1, +1, -2, =, =` in run 2.
- **Reverse alphabetical on a full tie is unspecified** on purpose, because the data has none. A learner whose tuple ends with the name gets reverse order on a full tie. It never shows here.
- **`totals_ok` is a weak proof and says so.** `check.py` runs it on a table with a bug it does catch (goals against not counted in away matches), on a draw worth 0 points, and on a program that swaps home and away: that one passes, and the gate text says so (point 11).
- **Constraints that pull against each other** (test 2 of the plan): the table before the last match needs the results without the last one, while `results` must stay as it is (PY-26); the tuple has to hold the numbers in the order of the tie rule, while the printed row wants another order (name first, then played, points, difference, goals for), so the row has to be unpacked and rebuilt; `zip` has to stop at the 9th pair for `record`, while the `To play` line needs the fixture that `zip` leaves out.
- **The two sentences to deliver** ask about the two places where the program can be wrong in a way that shows only late: the alias (it shows in line 19) and the tie rule (it shows in the final table).
- The prediction asks for Ravens and Wolves because they are level on points and goal difference after nine matches. The learner finds out on paper that goals for decide, before the program says so.

**The traps, run (`check.py`, first line that differs).** 14 traps and 29 mutants were run; each differs from the expected output. The reference was compared with a second program (dictionaries, a key function, `%` formatting) on the whole 20-line output and on 3 000 random leagues, each with every number of results from 0 to 10: `record` on 165 000 calls, `table` on 33 000 tables, `report` on 19 048 runs, `totals_ok` on 33 000 leagues; no difference, and no function changed its arguments.
- `rows = rows.sort(reverse=True)`: `TypeError: 'NoneType' object is not iterable`.
- `sorted(rows)` without `reverse=True`: the first row is `Otters`.
- The tuple order wrong: goals for before goal difference puts Foxes above Hawks and changes the move of Ravens to `+1`; the name before goals for, "points only" and a tuple that starts with the name all put Wolves first in the first table (with the name before goals for, the second table is right by luck).
- The table before the last match made with `before = results` and `pop()`: everything is right up to the last line, `fixtures 10 results 8 (2, 2) (1, 0)`. With the `pop` before the last match is read: `IndexError`.
- A loop `for i in range(len(fixtures))`: `IndexError: list index out of range`.
- `print` in place of `return` in `record`: `TypeError: cannot unpack non-iterable NoneType object`.
- Only the home side of a match counted: the first row is `Ravens 3 4 -1 5`.
- The table before the last match built from all the results: every move is `=`. A place counted from 0: the moves are one too small (`+1` for Ravens). The to-play slice one too early: `To play: Foxes v Ravens, Hawks v Otters`.
- 29 mutants (a draw worth 0 or 2 points, a win worth 2, goals for and against swapped, the goal difference the wrong way, the move with the other sign or with a wrong sign or with no sign, a wrong width in each of the six columns, the name right-aligned, a wrong separator or word in the `To play` line, the last match written the wrong way round or read from the wrong place, no empty line after a table, a typo in the header, a second run on 6, on 8 or on all the results, the wrong last result in line 19, and a totals check that forgets the draws) are each caught by at least one line.

**Not taught.** Sorting a list of tuples (the tuples are compared item by item) is shown in no item of Python A to F; the hint carries it. A function that calls another function (`table` asks `record`, `report` asks `table` and `place`) is shown in no item (the same gap as in PYG-5; the hint says so in one sentence). Unpacking five names in a `for` (`for points, gd, gf, played, team in rows`) goes one step beyond the two names of PY-24 and PY-25. A slice whose bounds are expressions (`results[:n - 1]`, `fixtures[n:]`) goes one step beyond the numbers of PY-22; `[:-1]` is taught for text in PY-6, and region F says that slicing works as in region B. A line that starts with `#` is not taught in any item (the same gap as in the other gates; the task says it in one sentence). `assert`, `sum`, `.index` and `key=` are not used, because no item of Python A to F teaches them.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done Python A to F can plan and finish this in 105 minutes. The 20 lines are compared by eye, which is slow for a learner; a learner can paste the text of the hidden output into a file and compare line by line in an editor if they want.
