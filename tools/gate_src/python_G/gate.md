# `python/G` Lookups: hard gate (PYG-7)

Written at checkpoint 19 (29 Nov 2026). The tag `PYG-7` and the title are working names (handoff section 15, not confirmed). The time seed is an estimate. It is not in the app. Today's task is kept as Step 1, word for word. Every number and every line of code below was run (Python 3.11.15, 3.12.3 and 3.13.14); the scripts are in `reference/` and `check.py`.

---

## What the learner sees

**Word counter** (hard version) · region `python/G` · tag `PYG-7` · time seed 105 minutes (estimate)

Uses: PY-28, PY-29, PY-30

Pulls in (the gate opens only after the regions of these items are passed):

| From | Items | Used for |
|---|---|---|
| Python A | PY-3 | subtraction for the stock that is left (`left[item] - qty`) and for the three sums |
| Python B | PY-8, PY-9 | `", ".join(...)` for the reasons in line 1; f-strings for that line |
| Python C | PY-10, PY-11, PY-12 | `<` for "not enough left"; `if`, `elif`, `else` for the three outcomes of an order; `in` and `not in`; `and` in the check |
| Python D | PY-13, PY-16 | `for` loops over the orders and over a dictionary; accumulators for the units sold |
| Python E | PY-18, PY-19, PY-21 | four functions that `return` their answers; a parameter called `stock` hides the name `stock` outside the function |
| Python F | PY-22, PY-23, PY-24, PY-25, PY-26, PY-27 | `order[0]` and `orders[::-1]`; `.append` and `sorted`; tuples packed and unpacked (`left, gone, filled, refused = ...`); the copy trap of PY-26, now for a dictionary; a comprehension with `if` to pick names |

Needs next: nothing new. Python A to F come before Python G in the same subject, so these pulls are free (the locks that exist today).

### Step 1: the small task (today's task, unchanged)

Task: Let `text = "to be or not to be that is the question"` and `other = "to see or not to see"`. Using `.split()`, a dictionary and sets, print: each distinct word of `text` with its count, in alphabetical order, as `be: 2`; on one line the number of distinct words and the total number of words; the words of `text` that occur more than once, as a sorted list; the words that are in both sentences, as a sorted list; the words that are only in `text`, as a sorted list.

### Step 2: the gate. Close the fete stall

A school fete has one stall. In the morning it counts its stock: 6 teas, 5 samosas, 3 cakes, 4 juices and 2 badges. All day, orders come in one at a time, in the order they arrive. Every order is a customer, an item and a quantity. The stall fills an order only if it can fill **all** of it. If the stall never sold the item, the order is refused with the reason `unknown`. If it sells the item but fewer than the quantity are left (this includes none left), the order is refused with the reason `short`. A refused order takes nothing off the stock. An item that sells out stays an item the stall sells: a later order for it is `short`, not `unknown`.

At closing time the helper wants one report: what was sold, what is left, which items sold out, and which customers bought what. The treasurer also asks, "Would we have done better if the queue had come in the other way round?", so the helper wants the same report for the same orders in reverse, starting again from the same morning stock. And the morning stock is the stall's record: it must come out of the program exactly as it went in.

The data, typed as it is:

```text
stock = {"tea": 6, "samosa": 5, "cake": 3, "juice": 4, "badge": 2}
orders = [("Asha", "tea", 2), ("Bilal", "samosa", 3), ("Chen", "cake", 2), ("Dev", "badge", 2),
          ("Bilal", "samosa", 1), ("Esha", "pie", 1), ("Farid", "badge", 1), ("Bilal", "tea", 1),
          ("Chen", "cake", 2), ("Gita", "juice", 4), ("Bilal", "tea", 2), ("Dev", "tea", 4),
          ("Farid", "samosa", 1)]
```

Constraints:

1. **Dictionaries, sets, lists and tuples only.** The data is the two names above. No `import`, no `lambda`, no `input()`.
2. **`fill(stock, orders)`** works through the orders one at a time, in the order they are given, and gives back one tuple of four things, `(left, gone, filled, refused)`. `left` is a NEW dictionary of item and units left, holding only the items that have at least one unit left. `gone` is the list of items that were in the stock and have no unit left. `filled` is the list of the filled orders, each as the tuple `(customer, item, quantity)`, in the order they were filled. `refused` is the list of the refused orders, each as `(customer, item, quantity, reason)`, in the order they came. `fill` prints nothing and does not change `stock` or `orders`.
3. **`groups(filled, orders)`** gives back one tuple of five sorted lists of customers: `both` (customers with a filled tea order and a filled samosa order), `tea_only`, `samosa_only`, `neither` (customers with no filled tea order and no filled samosa order, whatever else they bought, **and including customers whose orders were all refused**) and `nothing` (customers with no filled order at all). The customers are every name that appears in `orders`, filled or not. A customer is listed once in a group, however many orders they placed. Make the groups with sets and set operations, not with loops that compare lists. `groups` prints nothing.
4. **`report(label, stock, orders)`** prints one report of exactly 9 lines, and gives back nothing:
   - Line 1: the `label`, a colon and a space, the number of filled orders, ` filled, `, the number of refused orders, ` refused (`, then the reasons, each written `reason count`, in alphabetical order of the reason, separated by a comma and a space, and a closing `)`.
   - Line 2: `sold:` and the list of pairs `(item, units sold)` in alphabetical order of the item, only for items that sold at least one unit. Units, not orders.
   - Line 3: `left:` and the pairs `(item, units left)` of `left`, in alphabetical order.
   - Line 4: `sold out:` and the sorted list `gone`.
   - Lines 5 to 9: `both tea and samosa:`, `tea only:`, `samosa only:`, `neither:` and `nothing at all:`, each followed by its sorted list.
   - Lists are printed the way Python prints them: `['Bilal']` and `[('cake', 1), ('tea', 1)]`, with one space after the colon. `report` asks `fill` and `groups` for everything it prints.
5. **`balanced(stock, orders)`** gives back `True` or `False`: do three totals hold? (a) The units in the morning stock equal the units left plus the units in the filled orders. (b) The filled orders and the refused orders together are all the orders. (c) `both`, `tea_only`, `samosa_only` and `neither` together hold every different customer once. It prints nothing.
6. **The output: exactly 20 lines, in this order, and nothing else.** First `report("arrival order", stock, orders)`. Then `report("reverse order", stock, orders[::-1])`. Then the line `morning stock: 20 units in 5 items`, where both numbers are worked out from `stock` at that point and not typed in, so that a stock that a function has changed shows. The last line is `check ok` if `balanced` gives `True` for both runs, and `check FAILED` otherwise. Spaces at the end of a line do not count.
7. **Two things pull against each other.** An item that sells out must be gone from `left`, but an order that comes later for that item must still read `short`. And `fill` works on the stock, but the stock must come out of the program as it went in, because the second run starts from it.
8. **Plan first, then predict.** Before any code, write your plan in 3 to 5 lines at the top of the file: which function asks which, and in which order you will build and test them. (A line that starts with `#` is a note: Python skips it.) Then, before you run anything, walk through the 13 orders in arrival order on paper: for each one, write whether it is filled or refused, why, and how many units of that item are left. Say which items sell out. Then say which orders will be refused when the same orders come in reverse. Then write the program, run it, and compare.

Deliver: `order_desk.py`, its 20 lines of output, and two sentences: (1) which line of `fill` gives you a new dictionary, and what would the line that starts `reverse order:` and the line `morning stock:` have said if that line had been `left = stock`? (2) in the arrival run Chen, Dev and Gita are in `neither` but not in `nothing at all`: say why, and say which set operation makes each of the two lines.

---

## Answer (hidden until opened)

There is no single answer to type in. The data is fixed, so this output must match exactly (spaces at the end of a line do not count). It has 20 lines: two reports of 9 lines, the line about the morning stock, and the check.

**Check numbers**

```text
arrival order: 9 filled, 4 refused (short 3, unknown 1)
sold: [('badge', 2), ('cake', 2), ('juice', 4), ('samosa', 5), ('tea', 5)]
left: [('cake', 1), ('tea', 1)]
sold out: ['badge', 'juice', 'samosa']
both tea and samosa: ['Bilal']
tea only: ['Asha']
samosa only: ['Farid']
neither: ['Chen', 'Dev', 'Esha', 'Gita']
nothing at all: ['Esha']
reverse order: 8 filled, 5 refused (short 4, unknown 1)
sold: [('badge', 1), ('cake', 2), ('juice', 4), ('samosa', 5), ('tea', 6)]
left: [('badge', 1), ('cake', 1)]
sold out: ['juice', 'samosa', 'tea']
both tea and samosa: ['Bilal']
tea only: ['Dev']
samosa only: ['Farid']
neither: ['Asha', 'Chen', 'Esha', 'Gita']
nothing at all: ['Asha', 'Esha']
morning stock: 20 units in 5 items
check ok
```

- Step 1: `be: 2`, `is: 1`, `not: 1`, `or: 1`, `question: 1`, `that: 1`, `the: 1`, `to: 2`; then `8 10`; `['be', 'to']`; `['not', 'or', 'to']`; `['be', 'is', 'question', 'that', 'the']`.
- The walk through the 13 orders in arrival order (the stock starts at tea 6, samosa 5, cake 3, juice 4, badge 2):

```text
1. Asha tea 2: filled, tea now 4
2. Bilal samosa 3: filled, samosa now 2
3. Chen cake 2: filled, cake now 1
4. Dev badge 2: filled, badge now 0
5. Bilal samosa 1: filled, samosa now 1
6. Esha pie 1: refused, unknown
7. Farid badge 1: refused, short (0 left)
8. Bilal tea 1: filled, tea now 3
9. Chen cake 2: refused, short (1 left)
10. Gita juice 4: filled, juice now 0
11. Bilal tea 2: filled, tea now 1
12. Dev tea 4: refused, short (1 left)
13. Farid samosa 1: filled, samosa now 0
```

- The same stock, the orders in reverse:

```text
1. Farid samosa 1: filled, samosa now 4
2. Dev tea 4: filled, tea now 2
3. Bilal tea 2: filled, tea now 0
4. Gita juice 4: filled, juice now 0
5. Chen cake 2: filled, cake now 1
6. Bilal tea 1: refused, short (0 left)
7. Farid badge 1: filled, badge now 1
8. Esha pie 1: refused, unknown
9. Bilal samosa 1: filled, samosa now 3
10. Dev badge 2: refused, short (1 left)
11. Chen cake 2: refused, short (1 left)
12. Bilal samosa 3: filled, samosa now 0
13. Asha tea 2: refused, short (0 left)
```

- Units. The morning stock is $6 + 5 + 3 + 4 + 2 = 20$ units. The arrival run sells $5 + 5 + 2 + 4 + 2 = 18$ (tea 5, samosa 5, cake 2, juice 4, badge 2) and leaves 1 cake and 1 tea, so $18 + 2 = 20$. The reverse run sells tea 6, samosa 5, cake 2, juice 4 and badge 1, which is 18 again, and leaves 1 badge and 1 cake. Both runs sell 18 units, but to different people: in reverse Dev gets the tea and Asha gets none.
- The customers. Seven different names ask for something: Asha, Bilal, Chen, Dev, Esha, Farid, Gita. In the arrival run: Bilal is in `both` (two filled tea orders and two filled samosa orders, and still listed once), Asha is tea only, Farid is samosa only (his badge was refused), and the other four, Chen, Dev, Esha and Gita, are in `neither`: $1 + 1 + 1 + 4 = 7$. Of those four, Chen (cake), Dev (badge) and Gita (juice) each have a filled order, so only Esha, whose one order was for a pie, is in `nothing at all`. In the reverse run Dev is tea only, Asha has no filled order at all (her tea came too late) and joins Esha in `nothing at all`, and `neither` is Asha, Chen, Esha and Gita.
- The last line: both runs pass the three totals. For the arrival run: $20 = 2 + 18$; $9 + 4 = 13$ orders; $1 + 1 + 1 + 4 = 7$ customers. For the reverse run: $20 = 2 + 18$; $8 + 5 = 13$; $1 + 1 + 1 + 4 = 7$. So `check ok`.

**What a good answer shows**

1. **Two tests, in this order, before an order is filled** (PY-28, PY-11). First, is the item in the stock at all (`item not in left`)? Then, is there enough (`left[item] < qty`)? Reading `left[item]` for the pie raises `KeyError: 'pie'` (PY-28). `left.get(item, 0) < qty` does not stop, but it gives the wrong reason for the pie: the first line reads `short 4` and not `short 3, unknown 1`.
2. **The copy.** `left = stock` is not a copy: it is the same dictionary under a second name (PY-26 shows this for lists, and a dictionary behaves the same way). The first run then takes the stock down with it, and the second run starts from what the first run left: the line `reverse order: 1 filled, 12 refused (short 5, unknown 7)`, and the line `morning stock: 1 units in 1 items`. A new dictionary is built with a loop, `for item in stock:` and `left[item] = stock[item]` (PY-28). The task's deliver sentence asks for exactly this.
3. **When a sold-out item goes.** The names of the sold-out items are collected in `gone` after the orders have all been worked through, and only then deleted from `left` (`del`, PY-28). Two wrong ways show. Deleting an item the moment its units reach 0 turns every later order for it into `unknown`: Farid's badge would read `unknown`, and the first line would say `short 2, unknown 2` instead of `short 3, unknown 1`. Deleting inside the loop that finds the zeros, `for item in left:` with `del left[item]`, stops with `RuntimeError: dictionary changed size during iteration` (this happens even if the deleted key is the last one). A loop over a dictionary must not change the dictionary. If the zeros are never deleted, `left` still holds `('badge', 0)`, `('juice', 0)` and `('samosa', 0)`.
4. **All or nothing, and exactly enough.** `left[item] < qty` refuses only when there is not enough: an order for exactly what is left is filled (Gita's 4 juices, with 4 left; Farid's last samosa). With `<=` the first line reads `7 filled, 6 refused`. A partial fill ("give what is left") makes 12 orders filled and 1 refused. A refused order must take nothing: if it empties the item anyway, `left` is wrong at the end.
5. **Sets are built from lists of names.** `{}` makes an empty dictionary (PY-30), so `everyone = {}` followed by `everyone = everyone | {name}` stops with `TypeError: unsupported operand type(s) for |: 'dict' and 'set'`. An empty set is `set()`. No item teaches `.add`; the way through the items is to make a list of names with a comprehension (PY-27) and give it to `set(...)` (PY-30), which also drops the repeats.
6. **A set, not a list, for each group.** Bilal has two filled tea orders and two filled samosa orders. A list of the names with a filled tea order holds him twice, and `both` made from lists reads `['Bilal', 'Bilal']`. `tea & samosa` is `{'Bilal'}`.
7. **The sets come from the filled orders.** If the tea set is made from all the orders, Dev (whose tea order for 4 was refused) is in `tea only`, and the line reads `['Asha', 'Dev']`.
8. **`neither` and `nothing at all` are two different questions.** `neither` is everyone minus the customers with a filled tea or samosa order (`everyone - (tea | samosa)`, PY-30). `nothing at all` is everyone minus everyone with any filled order (`everyone - anything`). The set `everyone` has to come from `orders`, not from `filled`, or Esha, whose only order was refused, vanishes from both lines and `neither` loses her. The set `anything` made from the filled orders is what separates Esha from Chen, Dev and Gita.
9. **Units, not orders.** The `sold` dictionary adds the quantity (`sold[item] = sold.get(item, 0) + qty`, PY-29). Adding 1 for each order makes the line `sold: [('badge', 1), ('cake', 1), ('juice', 1), ('samosa', 3), ('tea', 3)]`. The `reasons` dictionary is the same count, adding 1 for each refusal.
10. **Nothing is printed in an order you can rely on without `sorted`.** Dictionaries keep the order of first appearance, and sets keep no order (PY-30), so every list goes through `sorted(...)`: `sorted(sold.items())` (PY-29), `sorted(gone)`, `sorted(tea & samosa)`. Without it `sold out:` reads `['samosa', 'juice', 'badge']`.
11. **`balanced` is a weak proof and the gate says so.** It catches a `fill` that never takes anything off the stock, and units added up wrongly, which the three sums see. It does not catch a `fill` that fills what is left (the sums still hold) or a `groups` that swaps tea and samosa (the four groups still add up to 7). The check numbers above are the proof. `check ok` is a first alarm, and it reads `ok` on data where only the code shows a flaw, such as a main part that asks `balanced` about the first run only.
12. **The prediction was written before the run.** In arrival order the refused orders are the 6th, 7th, 9th and 12th (the pie, Farid's badge after Dev took the last two, Chen's second cake order with 1 left, and Dev's tea for 4 with 1 left). The sold-out items are badge, juice and samosa. In reverse the refused orders are Bilal's tea, Esha's pie, Dev's badge, Chen's cake and Asha's tea. The plan notes put `fill` first, tested on its own, before `groups` and `report`.

**If you are stuck** (open only then)

- Build `fill` first and test it alone: `print(fill(stock, orders))`. Say before you run what each of the four parts will be. `left, gone, filled, refused = fill(stock, orders)` unpacks the tuple (PY-24).
- `fill`: start with `left = {}` and copy the stock into it with a loop: `for item in stock:` and `left[item] = stock[item]` (PY-28). Then loop over the orders. `for order in orders:` gives each order as a tuple, and `order[0]`, `order[1]` and `order[2]` are the customer, the item and the quantity (PY-24); if you want three names in one `for` line, `for customer, item, qty in orders:` works the same way as the two names of PY-25.
- The order of the tests: `if item not in left:` first, `elif left[item] < qty:` second, `else:` fill it (PY-11, PY-12, PY-28). Python reads them top to bottom, and only one branch runs. A refusal is `refused.append((customer, item, qty, "short"))`: two pairs of brackets, because `.append` takes one thing and the thing is a tuple (PY-23, PY-24).
- The sold-out items: when the loop over the orders is over, make a new loop over `left`, `.append` the names with 0 units to `gone`, and do nothing else in it. Then a third loop, over `gone`, deletes from `left` (PY-28). Never delete from a dictionary in the loop that reads it.
- The sets: `[order[0] for order in filled if order[1] == "tea"]` is the list of the customers with a filled tea order (PY-27), and `set(that list)` drops the repeats (PY-30). Make `tea`, `samosa`, `anything` (every filled order) and `everyone` (every order in `orders`) in the same way. The rest is one line each: `tea & samosa`, `tea - samosa`, `samosa - tea`, `everyone - (tea | samosa)`, `everyone - anything` (PY-30). Put each one through `sorted(...)`. `groups` ends with `return both, tea_only, samosa_only, neither, nothing` (PY-24).
- The counts in `report`: a dictionary that starts empty and gets `d[key] = d.get(key, 0) + 1` for each order (PY-29). Loop over `sorted(d.items())` or hand it straight to `print` (PY-29).
- Line 1: a comprehension of f-strings, `[f"{reason} {n}" for reason, n in sorted(why.items())]` (PY-27, PY-9, PY-24), and `", ".join(...)` of that list (PY-8).
- `balanced`: `sum(stock.values())` is the units in a dictionary (PY-29). The units in `filled` need a loop with an accumulator (PY-16). `len(...)` of the lists and of the sets (PY-6, PY-8). Join the three tests with `and` (PY-12).
- The stock must not change, so also test it: after the first run, `print(stock)` and compare with the data.
- The empty set is `set()`; a `{}` is a dictionary. If a line prints `{}` where you wanted a list, look there.
- To run the file on Windows after installing from python.org, `py order_desk.py` works, as in PY-1. The program takes no input.

---

## Notes for Hari (not shown in the app)

**New locks this gate needs.** None. It pulls from Python A to F, which come before Python G in the same subject. The plan said "cross: none".

**Your decisions.**
- The same as for the other gates: new gate text, so L-57 is overruled for the 36 gates only. Items, checks, answers and ids stay.
- The time seed is 105 minutes (the plan's estimate). Nobody has timed a learner. The reference is 85 lines (the plan notes, four functions, the data and the main part); the 20 lines of output are compared by eye.
- Today's task, `Word counter`, is kept as Step 1 word for word. The gate does not reuse its data.

**Choices I made.**
- **A stock that is a dictionary and changes while the orders are worked through.** The point of region G is lookups: a dictionary read by key, a set for "who", and counting. The stall makes the dictionary do real work: it is read before every order, changed when an order is filled, and it must not be changed when one is refused or when the program is over.
- **The two reasons, `unknown` and `short`, are the trap for deletion.** A learner who deletes an item the moment it reaches 0 has a tidy `left`, and gets Farid's badge wrong (`unknown` for `short`). The reasons are in line 1, so one line shows it (`short 2, unknown 2`). The sold-out items are found after the loop for the same reason (the dictionary may not change while it is looped over; the error was run for a deleted key in the middle and a deleted last key, and it is the same on all three Pythons).
- **Two runs over the same stock, in two orders.** This is what makes the copy trap show (PY-26's lesson for lists, now for a dictionary: `left = stock`). The learner's program passes the first run and fails the second, in the 10th line of output. The treasurer's question is the reason for the second run, so it is not glued on. The line `morning stock` proves the stock came out unchanged.
- **Five groups from sets, with two near-identical ones on purpose.** `neither` and `nothing at all` differ by one customer type (a customer whose orders were all refused is in both; a customer who bought only cake is in `neither` only). A learner who builds `everyone` from `filled` loses Esha in both lines. A learner who builds `both` from lists gets Bilal twice.
- **`{}` for an empty set** is the trap of PY-30, and it is made real by the learner's own need to start a set that grows. No item teaches `.add`, so the way through is `set([...])` or `|`; `everyone = {}` then `|` stops with a `TypeError` that was run.
- **Constraints that pull against each other** (test 2 of the plan): a sold-out item must leave `left`, and a later order for it must still read `short` (deletion has to come after the loop); `fill` works on the stock, and the stock must come out as it went in (a real copy, not a second name); `neither` must contain people who bought something and also people who bought nothing (the set of everyone comes from `orders`).
- **The data was tuned.** A hand-made list of 13 orders was searched, by changing one or two orders at a time, for a list in which every trap in `check.py` changes the output (the search script was lost with an earlier working folder; what matters is that `check.py` proves each trap, which it does on every run). The data has: one unknown item; one `short` with none left (Farid's badge) and two `short` with some left (Chen's cake, Dev's tea); two orders for exactly what is left that must be filled (Gita's juice, Farid's last samosa); a customer with two filled orders for each of tea and samosa (Bilal); a customer whose only order is refused (Esha); a customer with an order that is refused and another that is filled (Dev); and two runs with different refusals, so the order of the orders matters.
- **`balanced` is a weak proof and says so** (point 11). `check.py` runs it on four broken programs: it catches two and passes two, on purpose, and the gate text says which.
- **The two sentences to deliver** ask about the two places where the program can be wrong in a way that shows only in one line: the alias (line 10 and the `morning stock` line) and the difference between `neither` and `nothing at all` (lines 8 and 9).

**The traps, run (`check.py`, first line that differs).** 13 traps and 27 mutants were run; each differs from the expected output. The reference was compared with a second program (`dict()`, `Counter`, set methods and `%` formatting) on the whole 20-line output and on 4 000 random stocks and order lists, each in both orders: `fill` on 8 000 calls, `groups` on 8 000, `report` on 8 000, `balanced` on 8 000. No difference, and no function changed its arguments.
- No test for a missing key: `KeyError: 'pie'`. `left.get(item, 0) < qty` for both reasons: `arrival order: 9 filled, 4 refused (short 4)`.
- `left = stock`: `reverse order: 1 filled, 12 refused (short 5, unknown 7)` and `morning stock: 1 units in 1 items`.
- Sold-out items deleted at once: `arrival order: 9 filled, 4 refused (short 2, unknown 2)`. Deleted in the loop that finds them: `RuntimeError: dictionary changed size during iteration`.
- `everyone = {}` grown with `|`: `TypeError: unsupported operand type(s) for |: 'dict' and 'set'`.
- `both` from lists: `['Bilal', 'Bilal']`. The sets made from all the orders: `tea only: ['Asha', 'Dev']`.
- A partial fill: `arrival order: 12 filled, 1 refused (unknown 1)`. `<=` for `<`: `7 filled, 6 refused`. Units counted as orders: `sold: [('badge', 1), ...`.
- The sold-out items never deleted: `left: [('badge', 0), ...`. No `sorted` on `gone`: `sold out: ['samosa', 'juice', 'badge']`.
- 27 mutants (a word changed in a line, an unsorted list, a wrong set operation, a wrong test word, a label changed, a second run on the same order or on six orders only, the morning stock counted twice or read from the wrong place, a refused order that still takes stock, a sold-out limit of 1, a `FAILED` where `ok` belongs) are each caught by at least one line. `check.py` also runs `balanced` on four broken versions (section 5c of its output).

**Not taught.** Copying a dictionary is shown in no item: PY-26 copies lists (`.copy()`, `[:]`), and the loop of the hint is built from PY-28. `.add` on a set is taught nowhere, so groups are built from `set(list)` and `|`. Unpacking three names in a `for` (`for customer, item, qty in orders`) goes one step beyond the two names of PY-24 and PY-25; the hint also gives `order[0]`. A function that calls another function (`report` asks `fill` and `groups`) is shown in no item (the same gap as in PYG-5 and PYG-6). A parameter with the same name as a name outside (`stock`, `orders`) is the hiding of PY-21, used here without saying so. A line that starts with `#` is not taught in any item (the same gap as in the other gates; the task says it in one sentence). `Counter`, `defaultdict`, `.setdefault`, `.update`, `assert` and `key=` are not used, because no item of Python A to G teaches them for this use.

**Not checked.** Windows (everything ran on Linux), and whether a learner who has done Python A to G can plan and finish this in 105 minutes. The 20 lines are compared by eye, which is slow for a learner; a learner can paste the hidden output into a file and compare line by line in an editor.
