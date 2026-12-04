# Group matching experiments

Every algorithm we tried for Generate Groups (#57), and what each one scored. [Group matching](group-matching.md) explains the problem, the cost and the choice; this is the long version of its [A wider sweep](group-matching.md#a-wider-sweep) section.

Main keeps six of these algorithms. The code of all of them, with their tests, the tuning and the benchmarks, is on the [`experiments/group-matching`](https://github.com/Cipher-Pol-UPT/StudyMatch/tree/experiments/group-matching) branch, one commit per step. That branch is a record and won't be merged.

## How the comparison was kept fair

- Every algorithm solves the same problem with the same cost (`MatchingCost` and `TrackedCost`) and the same moves (`Step`: a swap, a move or a rotation), and returns a valid grouping (sizes and separations).
- The budget is processor time of the algorithm's own thread, so other programs on the machine don't change the results. Everyone gets the same: 10 s in the comparisons, 5 s in tuning.
- Every algorithm got its own tuning, 4 to 9 settings, on tuning classes (seeds 101-103) that are never used to score. When the best value was at the edge of what we tried, we tried one more step, as we had for annealing and the ants.
- Scoring uses 80 students, 5 classes, each run 3 times with different seeds. One run alone is too noisy: annealing gets stuck about 1 run in 3 on some classes. Normal classes have 5% of the students in a separation, hard ones 15%.
- The final check runs the best ones on 10 classes no algorithm was tuned on (seeds 201-210), with 80 and 120 students, normal and hard, 3 runs each.
- Annealing and the hybrid ants were the reference. The ants got more tuning than anything else, because they came first.

## What we tried

20 new algorithms and the two references, 22 in all. The tuning column is the best setting's average on the tuning classes (40 and 80 students; annealing scores 2.577). The last column is the average on 80 students, normal classes, and the difference against annealing class by class.

| Algorithm | Family | Best tuning | 80 students, normal |
| --- | --- | --- | --- |
| Annealing (reference) | single solution | 2.577 | 2.205, worst 4.717 |
| Ants, hybrid (reference) | ant colony with annealing-style local search | 2.582 | 2.181, worst 4.211 (-1%) |
| Late acceptance hill climbing | single solution | 2.657 | 2.285, worst 4.763 (+2.3%, better on 2 of 5 classes) |
| Artificial bee colony | population | 2.622 | 2.346, worst 4.682 (+6.7%) |
| Great deluge | single solution | 2.788 | 2.399 (+9.6%) |
| Iterated local search | single solution | 2.637 | 2.432 (+9.2%) |
| Chicken swarm | population | 2.731 | 2.482 (+12.6%) |
| Chemical reaction optimization | population | 2.677 | 2.528 (+13.5%) |
| Variable neighbourhood search | single solution | 2.618 | 2.558 (+14.0%) |
| Spider monkey | population | 2.656 | 2.585 (+16.7%) |
| Clonal selection (CLONALG) | population | 2.729 | 2.858 (+28%) |
| Invasive weed | population | 2.702 | 3.259 (+41%) |
| Bacterial foraging | population | 2.857 | 3.592 (+57%) |
| Cuckoo search | population | 3.014 | 3.913 (+65%) |
| Bees algorithm (Pham) | population | 3.844 | 5.25 (+132%) |
| Shuffled frog leaping | population | 6.757 | 9.45 (+335%) |
| Imperialist competitive | population | 11.5 | 15.9 (+745%) |
| Firefly | random keys | 11.4 | 16.2 (+698%) |
| Particle swarm | random keys | 14.0 | 23.4 (+1094%) |
| Black hole | random keys | 14.4 | 22.5 (+1093%) |
| Grey wolf | random keys | 19.4 | 29.6 (+1447%) |
| Whale | random keys | 31.6 | 37.5 (+2095%) |

Nothing new beat annealing or the hybrid ants on 80 students. Late acceptance came closest (+2.3%) and the bee colony was the best population algorithm (+6.7%).

The algorithms on random keys (a vector of numbers, sorted to fill the groups) were 7 to 20 times worse, like FTTA before them: a small change to one number reshuffles several groups, so most of what the algorithm learns is lost. Among the population algorithms, the ones that copy pairings from each other (bee colony, chicken swarm, spider monkey) worked, and the ones that always take their move even when it's worse (imperialist colonies, the frogs' leaps) didn't. Population algorithms also lost more on 80 students than on 40, because the same budget is spread over 30 to 40 groupings.

### Hard classes

80 students, 15% in a separation, 5 classes x 3 runs.

| Algorithm | Average | Worst run | Against annealing |
| --- | --- | --- | --- |
| Annealing | 2.388 | 5.312 | |
| Late acceptance | 2.494 | 5.279 | +3.2%, better on 1 of 5 |
| Ants, hybrid | 2.528 | 5.190 | +6.3% |
| Bee colony | 2.688 | 5.401 | +11.3% |
| Iterated local search | 2.690 | 5.566 | +11.7% |
| Variable neighbourhood | 2.823 | 6.576 | +14.9% |
| Chemical reaction | 2.873 | 5.724 | +18.7% |
| Spider monkey | 2.965 | 5.710 | +21.9% |
| Great deluge | 2.980 | 5.633 | +23.2% |
| Chicken swarm | 3.030 | 6.017 | +24.0% |
| Invasive weed, clonal, cuckoo, bacteria, bees algorithm | 3.2 to 5.6 | | +33% to +132% |
| Random keys, imperialist, frogs | 11 to 55 | | +400% to +2800% |

Annealing averaged 2.514 and 2.558 on these same classes in earlier checks and 2.388 here. On a time budget its results swing a lot between runs, which is why the final check uses 10 classes x 3 runs.

## A second round for the closest ones

The three population algorithms that copy pairings from each other were close enough to be worth more work:

- They were tuned again on 80 students only. The first tuning mixed 40 and 80 students, and 40 is easy.
- The bee colony got a swaps-only option, because moves hurt it like they hurt the ants. With 10 sources, swaps only and partner learning at 0.9 it went from +6.7% to about +1% on the tuning classes. 0.95 and 1.0 were worse.
- Spider monkeys and chickens now change their grouping in place and undo the change if it didn't help, instead of copying the grouping on every move. Same idea, faster.

## Final check on unseen classes

10 classes no algorithm was tuned on (seeds 201-210), 3 runs each, 10 s. The difference is the average per class against annealing. The sign test p is how likely that many wins (or losses) would be by chance; below 0.05 is a real difference.

### 80 students, normal

| Algorithm | Average | Worst run | Best run | Better than annealing on | Difference | Sign test p |
| --- | --- | --- | --- | --- | --- | --- |
| Annealing | 3.317 | 16.471 | 1.000 | | | |
| Ants, hybrid | 3.309 | 15.711 | 1.058 | 3/10 | +1.5% | 0.344 |
| Late acceptance | 3.372 | 16.388 | 1.067 | 0/10 | +2.7% | 0.002 |
| Bee colony | 3.335 | 16.074 | 1.078 | 2/10 | +1.9% | 0.109 |
| Spider monkey | 3.442 | 16.654 | 1.068 | 0/10 | +3.9% | 0.002 |
| Chicken swarm | 3.438 | 16.632 | 1.095 | 0/10 | +4.7% | 0.002 |

### 80 students, hard

| Algorithm | Average | Worst run | Best run | Better than annealing on | Difference | Sign test p |
| --- | --- | --- | --- | --- | --- | --- |
| Annealing | 3.447 | 16.454 | 1.081 | | | |
| Ants, hybrid | 3.463 | 16.533 | 1.158 | 1/10 | +3.3% | 0.021 |
| Late acceptance | 3.522 | 16.742 | 1.126 | 0/10 | +3.0% | 0.002 |
| Bee colony | 3.539 | 16.653 | 1.185 | 1/10 | +5.2% | 0.021 |
| Spider monkey | 3.685 | 17.120 | 1.155 | 0/10 | +9.4% | 0.002 |
| Chicken swarm | 3.671 | 17.238 | 1.228 | 0/10 | +10.3% | 0.002 |

### 120 students, normal

| Algorithm | Average | Worst run | Best run | Better than annealing on | Difference | Sign test p |
| --- | --- | --- | --- | --- | --- | --- |
| Annealing | 2.639 | 8.147 | 0.794 | | | |
| Ants, hybrid | 2.741 | 8.292 | 0.905 | 1/10 | +7.3% | 0.021 |
| Late acceptance | 2.668 | 8.191 | 0.764 | 3/10 | +1.7% | 0.344 |
| Bee colony | 2.733 | 8.443 | 0.877 | 1/10 | +5.8% | 0.021 |
| Spider monkey | 2.939 | 10.494 | 0.850 | 0/10 | +10.7% | 0.002 |
| Chicken swarm | 2.842 | 8.578 | 0.890 | 0/10 | +9.3% | 0.002 |

### 120 students, hard

| Algorithm | Average | Worst run | Best run | Better than annealing on | Difference | Sign test p |
| --- | --- | --- | --- | --- | --- | --- |
| Annealing | 2.798 | 8.367 | 0.806 | | | |
| Ants, hybrid | 2.972 | 8.726 | 0.993 | 0/10 | +9.5% | 0.002 |
| Late acceptance | 2.854 | 8.279 | 0.877 | 3/10 | +2.8% | 0.344 |
| Bee colony | 3.145 | 9.406 | 0.945 | 0/10 | +14.8% | 0.002 |
| Spider monkey | 3.362 | 10.993 | 0.900 | 0/10 | +22.1% | 0.002 |
| Chicken swarm | 3.406 | 9.949 | 0.953 | 0/10 | +27.0% | 0.002 |

Annealing was the most reliable here. On normal 80-student classes the hybrid ants and the bee colony were level with it (p = 0.34 and 0.11), and with tight separations or 120 students it was significantly better than all of them. The hybrid ants had the best worst run on normal 80-student classes but fell further behind as classes got bigger or tighter. Late acceptance was the steadiest runner-up, 1.7% to 3.0% behind everywhere, and it's the simplest algorithm of all, with one setting.

### Smaller pools

A class with attendance history is split into tiers, so most pools are much smaller than 80. Same unseen classes, normal separations.

40 students:

| Algorithm | Average | Worst run | Better than annealing on | Difference | Sign test p |
| --- | --- | --- | --- | --- | --- |
| Annealing | 4.147 | 7.434 | | | |
| Ants, hybrid | 4.139 | 7.422 | 8/10 | -0.3% | 0.109 |
| Bee colony | 4.141 | 7.446 | 8/10 | -0.3% | 0.109 |
| Chicken swarm | 4.168 | 7.444 | 2/10 | +0.7% | 0.109 |
| Spider monkey | 4.181 | 7.461 | 2/10 | +0.9% | 0.109 |
| Late acceptance | 4.200 | 7.452 | 1/10 | +2.2% | 0.021 |

60 students:

| Algorithm | Average | Worst run | Better than annealing on | Difference |
| --- | --- | --- | --- | --- |
| Annealing | 4.522 | 13.205 | | |
| Ants, hybrid | 4.480 | 13.179 | 5/10 | -0.9% |
| Bee colony | 4.545 | 13.183 | 3/10 | +0.6% |

On 40 students the picture flips: the hybrid ants and the bee colony were both better than annealing on 8 of 10 classes. The margin is small and 8 of 10 isn't proven (p = 0.11), but both point the same way. Late acceptance, the steadiest on big classes, was the worst here.

By pool size, against annealing:

| Pool | Ants, hybrid | Bee colony |
| --- | --- | --- |
| 40 | -0.3%, better on 8/10 | -0.3%, better on 8/10 |
| 60 | -0.9%, better on 5/10 | +0.6%, better on 3/10 |
| 80 | +1.5%, better on 3/10 | +1.9%, better on 2/10 |
| 80, hard | +3.3% | +5.2% |
| 120 | +7.3% | +5.8% |
| 120, hard | +9.5% | +14.8% |

The crossover is around 60 students for the bee colony and between 60 and 80 for the ants. Below it they're level with annealing or slightly ahead, above it annealing pulls away. Both happen in StudyMatch: pools split by tier are small, and a first-year class has no attendance yet, so it's one pool of up to 120 students.

## The bee colony gets the ants' treatment

The bee colony had had about half the tuning work of the ants, so we gave it what had helped the ants:

- Targeted steps (starting from a group that pays a penalty), scouts that restart from the best source, and onlookers picked by rank. None of them helped; each was slightly worse, probably because partner learning already steers the search. They're in the code on the experiments branch, off by default.
- The hybrid: bees sometimes keep a worse change, with annealing's acceptance chance, cooling over the budget. Every temperature we tried beat annealing on the tuning classes, and 0.2 was best (0.951 against annealing's 1.029).

The hybrid was the first algorithm that didn't fall behind annealing on big or hard pools, and it's the one Generate Groups uses. Its check on unseen classes is in [Result](group-matching.md#result).

## Not tried, and why

- Harmony search builds a grouping by taking each student's group number from a different stored grouping. Group numbers mean nothing across groupings (group 3 in one is unrelated to group 3 in another), so the result is noise.
- The cultural algorithm is a genetic algorithm plus a shared "belief space" of what works. For grouping, that belief space is the ants' pheromone on pairs, so it's two things we had already tested.
- Ant lion, African buffalo, walrus, octopus, electromagnetic field, social engineering, soccer league, bitterling and star death are made for vectors of numbers. The only way to group with them is random keys, and six of that family (particle swarm, black hole, grey wolf, whale, firefly, FTTA) were all far behind.
- Bumble bees mating and the alienated ant algorithm: we couldn't find enough detail to implement them faithfully.

## Bugs found on the way

- Greedy could fail on very tight classes when it was called hundreds of times, as restart-heavy algorithms do. It now tries 100 placing orders instead of 20; results are otherwise the same. This fix is on main too.
- The firefly algorithm could loop forever when all fireflies were equally bright. The brightest one now wanders on its own, as in the paper.

## Running it again

Check out the branch and run a benchmark from `backend`:

```
git switch experiments/group-matching
cd backend
./mvnw test -Djacoco.skip=true -Dtest='MatchingBenchmark#compareTable'
```

The tables above come from `compareTable` and `compareTableHard` (80 students), `compareFinalReference` and `compareFinalNature` (the final check), and `compareFinalTierSize` and `compareFinalCrossover` (40 and 60 students). The tuning is in `MatchingTuning`, one method per round. Every run writes its results to `backend/target/matching-*.csv`.

The later work on how long each pool searches (#610) is in [`experiments/search-time`](https://github.com/Cipher-Pol-UPT/StudyMatch/tree/experiments/group-matching/experiments/search-time) on the same branch, with its own README. It runs on top of #610's code, so it sits outside `backend/`.
