# How long Generate Groups searches

These are the harnesses and raw results behind #610 (PR #611), where Generate Groups stopped giving every edition 10 seconds and started searching for as long as each pool needs. The conclusions are in the "How long it searches" section of `docs/group-matching.md` on main.

The code here doesn't compile on this branch. It was written against the matching package of #611 (commit `12829801`), which has `GroupGenerator.Search`, the bee colony with moves and `MatchingBudget.evaluations(long, Duration)`. That's why it sits outside `backend/`. To run it, check out that commit, copy `java/*.java` into `backend/src/test/java/com/studymatch/matching/` and run one test at a time from `backend`:

```
./mvnw -q test -Djacoco.skip=true -Dtest='MatchingAdaptive#arena' -Dsurefire.failIfNoSpecifiedTests=false 2>&1 | grep ARENA > arena.csv
```

None of them assert anything. They print one line per run and the Python scripts in `scripts/` turn those lines into tables.

## The harnesses

- `MatchingAdaptive`: most of the work. `convergence` runs each algorithm at every budget in `-Dbudgets` (in cost calculations) on 5 generated classes per size and separation level. `arena` runs named variants against each other with a budget per pool size (`-DbudgetBySize=40:800000,...`, `-Dvariants=bee;annealing`, `-Druns`, `-Dclasses`). `adaptive` tries stopping when the search stalls. `rate` counts calculations per second.
- `AdaptiveBeeColony` and `AdaptiveAnts`: the two stall rules. The colony runs in cooling rounds, each twice as long as the last, and stops when a round barely improves the best. The ants stop once they've gone some multiple of the time it took to find the best without beating it.
- `BeeColonyMoves`: the colony with a share of its steps moving a student to another group, either fixed (`moves:0.005`) or falling to 0 as the budget runs out (`fading:0.05`). The 0.005 version is the one that shipped.
- `MatchingGolden`: prints every algorithm's grouping (as a hash) and cost on fixed pools, seeds and counts. We ran it before and after rewriting `TrackedCost` on arrays and diffed the two outputs.
- `MatchingRealistic`: whole generations through `GroupGenerator` on editions like the ones teachers have (a class of 20 with history, four classes of 30 kept apart, 280 first years and so on), with wall time and total cost. `-Deffort`, `-DmaxSeconds` and `-Dcores` set the generator, `-Donly` picks one edition and `-Dseeds` how many.
- `MatchingSizes`: the group sizes greedy, the colony and annealing end with on pools of 12 to 30. This is how we found the colony was stuck with greedy's sizes.
- `MatchingRate`: calculations per second of processor time for the colony, annealing and the ants.

## The results

| File | What ran | Script |
| --- | --- | --- |
| `convergence.csv` | annealing, the colony (before moves) and ants on 40 to 120 students, 0.1M to 6.4M calculations | `convergence.py` |
| `convergence-small.csv` | the same on 12 to 30 students | `convergence.py` |
| `convergence-moves.csv` | the colony with moves on 12 to 160 students, up to 12.8M | |
| `adaptive.csv` | the two stall rules, several settings, against the colony in `convergence.csv` | `adaptive.py` |
| `moves.csv`, `moves-small-shares.csv` | move shares from 0.005 to 0.1, and fading ones, against the colony without moves | `arena.py` |
| `best-of-k.csv` | one colony against the best of 2, 4 or 8 (the `x` number is how many times the base budget) | |
| `hybrid.csv` | the colony, the colony without the annealing acceptance (`pure`) and annealing, at 250 per student squared | `arena.py` |
| `golden-before.txt`, `golden-after.txt` | `MatchingGolden` before and after the array rewrite, the same 72 lines | `diff` |
| `realistic.txt` | the final generator (`flat`) against main, whose lines are labelled `StudyMatch-docs-exp` or `main` after the folder they ran in | `realistic.py results/realistic.txt StudyMatch-docs-exp flat` |
| `effort-mixed.txt`, `effort-first-year.txt` | effort 250 against 400 and 500 | `realistic.py` |
| `limit-280.txt` | 280 first years with the limit at 10 s and 20 s, and main | `realistic.py` |

`arena.py` compares every variant with the first one in the file, class by class, and counts how many classes came out better or worse. `realistic.py FILE A B` does the same for two labels.

Some of the earlier runs used a generator that has since changed (one colony per pool, before the flat list of colonies on half the cores). We left those outputs out. Everything in `results/` either came from the code here or from main, and the costs from main are comparable because the array rewrite didn't change any grouping.
