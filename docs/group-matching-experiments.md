# Group matching experiments

How we picked the algorithm behind Generate Groups (#57) and how long it searches (#610): every algorithm we tried, what each one scored, and what decided it. [Group matching](group-matching.md) explains how matching works today; this is the comparison behind it, from the first five algorithms to the choice.

Main keeps six of these algorithms. The code of all of them, with their tests, the tuning and the benchmarks, is on the [`experiments/group-matching`](https://github.com/Cipher-Pol-UPT/StudyMatch/tree/experiments/group-matching) branch, one commit per step. That branch is a record and won't be merged.

## How the comparison was kept fair

- Every algorithm solves the same problem with the same cost (`MatchingCost` and `TrackedCost`) and the same moves (`Step`: a swap, a move or a rotation), and returns a valid grouping (sizes and separations).
- The budget is processor time of the algorithm's own thread, so other programs on the machine don't change the results. Everyone gets the same: 10 s in the comparisons, 5 s in tuning.
- Classes are generated from a seed (`MatchingTestData`): random traits and levels, Portuguese for everyone and English for half, and a share of separated pairs (5% for a normal class, 15% for a teacher who keeps many students apart).
- Every algorithm got its own tuning, 4 to 9 settings, on tuning classes (seeds 101-103) that are never used to score. When the best value was at the edge of what we tried, we tried one more step, as we had for annealing and the ants.
- Scoring uses 80 students, 5 classes, each run 3 times with different seeds. One run alone is too noisy: annealing gets stuck about 1 run in 3 on some classes. Normal classes have 5% of the students in a separation, hard ones 15%.
- The final check runs the best ones on 10 classes no algorithm was tuned on (seeds 201-210), with 80 and 120 students, normal and hard, 3 runs each.
- Annealing and the hybrid ants were the reference. The ants got more tuning than anything else, because they came first.

## The first five

We started with five algorithms, in their standard form: greedy (placing students one by one where they cost the least; it also builds the starting grouping for the others), simulated annealing, ant colony optimization (MAX-MIN Ant System), a genetic algorithm (with a memetic variant that polishes every child) and FTTA, the football team training algorithm, on random keys.

First run, 5 classes, 5% separated, average cost (lower is better):

| Students | Budget | Greedy | Annealing | Ants | Genetic | Memetic | FTTA |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | 5 s / 10 s | 20.1 | **3.26 / 3.23** | 3.91 / 3.83 | 3.72 / 3.72 | 3.61 / 3.61 | 6.90 / 5.87 |
| 80 | 5 s / 10 s | 25.2 | **2.37 / 2.36** | 5.47 / 5.14 | 3.98 / 3.98 | 6.02 / 4.33 | 18.5 / 16.2 |

Annealing was best everywhere. The genetic algorithm was second on bigger classes, and the memetic variant wasn't better than it, so we dropped the memetic option. FTTA was far behind: turning a vector of numbers into groups by sorting it throws away most of what the algorithm learns, since a small change to one number can reshuffle several groups.

## Optimizing the two best

We then optimized annealing and the ants:

- both: `TrackedCost` (a swap recalculates two groups instead of the whole class) and bitsets for the separation checks
- the ants: building a group with running counts instead of recalculating it, the MAX-MIN extras (the best grouping so far reinforces the pheromone every few rounds, and the pheromone resets when the colony stops improving), a local search that starts from the groups paying the most, fairness while building, and an annealing-style acceptance in the local search
- tuning for both

This took the ants from twice annealing's cost on 80 students to level with it. We also tried tabu search (alone and as the ants' local search), three-way rotations and the Ant Colony System local pheromone update; none of them helped and they were taken out.

## A wider sweep

To see whether a different kind of algorithm fits this problem better, we implemented and tuned about twenty more from the literature, each with the same budget and a similar amount of tuning:

- single-solution searches: late acceptance hill climbing, great deluge, iterated local search, variable neighbourhood search, tabu search
- population and swarm algorithms that work on groupings directly: artificial bee colony, the bees algorithm, cuckoo search, clonal selection (CLONALG), chemical reaction optimization, invasive weed optimization, bacterial foraging, shuffled frog leaping, chicken swarm, spider monkey optimization, imperialist competitive algorithm
- algorithms made for vectors of numbers, on random keys like FTTA: particle swarm, black hole, grey wolf, whale and firefly

Some we didn't run, because they don't fit grouping: harmony search builds a solution by taking each student's group number from a different stored grouping, and group numbers mean nothing across groupings; the cultural algorithm's shared knowledge is what the ants' pheromone already is.

What came out of it:

- every algorithm on random keys was 7 to 20 times worse than annealing, the same problem FTTA had
- the swarms that learn from each other by copying who's together (bee colony, chickens, spider monkeys) worked; the ones that always take a move even when it's worse (imperialist colonies, frog leaps) didn't
- late acceptance was the steadiest of the simple ones, 2-3% behind annealing on big classes, but behind everything on small ones
- the artificial bee colony was the closest to annealing, and with the same annealing-style acceptance the ants have, it got ahead of it

### Every algorithm on 80 students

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

The hybrid was the first algorithm that didn't fall behind annealing on big or hard pools.

## The choice

The final check above used the plain bee colony, and there annealing was ahead on the big and hard pools. The hybrid changed that. On classes no algorithm was tuned on (5 classes x 2 runs per row, 10 s each), against annealing class by class:

| Pool | Bee colony | Ants | Genetic | FTTA | Greedy |
| --- | --- | --- | --- | --- | --- |
| 40 students | **-0.3%** (better on 4 of 5) | -0.1% (4 of 5) | +47% | +252% | +951% |
| 40, tight separations | **-0.3%** (4 of 5) | -0.3% (4 of 5) | +45% | +373% | +694% |
| 80 | **-1.4%** (5 of 5) | +1.9% | +29% | 13 times | 17 times |
| 80, tight | **-2.9%** (5 of 5) | +2.2% | +32% | 20 times | 19 times |
| 120 | **-6.1%** (5 of 5) | +1.9% | +162% | 35 times | 24 times |
| 120, tight | +0.2% (4 of 5) | +6.7% | +212% | 58 times | 25 times |

These runs still had a term that charged a group whose levels were all alike, which we dropped afterwards; it was a small part of the cost and the same for every algorithm, so we didn't run the comparison again.

The hybrid bee colony was better than annealing on 27 of the 30 classes; that many by chance would happen about once in 100,000 tries (sign test). It was 0.3% better on 40 students and further ahead on 80 and 120, up to 6.1%, the first-year case where the whole class is one pool. The hybrid ants, the other algorithm level with annealing on small pools, fell 1.9% to 6.7% behind from 80 students up. Late acceptance was steadier than both on big classes in the final check, but the worst on 40 students, and pools split by attendance are mostly that size. So Generate Groups uses the hybrid bee colony.

## How long it searches

Generate Groups used to give the whole edition 10 seconds, shared out by pool size. A class of 20 waited about 7 seconds for groups it had after a fraction of one, and a first-year class of 120 stopped while it was still finding better ones. Now a pool gets a number of cost calculations that grows with the square of its size, every calculation is about three times faster, and cores the pools leave free run more colonies on the same pool.

### What a pool needs

The colony on pools of 12 to 160 students at 200,000 to 12.8 million calculations, 5 classes each, normal and tight separations, one run per budget (`MatchingBenchmark#compareEffort`). The numbers are how far above the best grouping any budget found for that class, in %:

| Pool | 0.2 M | 0.8 M | 1.6 M | 6.4 M | 12.8 M | 250 x students² |
| --- | --- | --- | --- | --- | --- | --- |
| 12 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 36,000 |
| 20 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 100,000 |
| 30 | 1.4 | 0.3 | 0.0 | 0.0 | 0.0 | 225,000 |
| 40 | 0.6 | 0.4 | 0.2 | 0.0 | 0.0 | 400,000 |
| 60 | 2.1 | 3.2 | 2.5 | 1.1 | 1.2 | 900,000 |
| 80 | 4.3 | 4.3 | 2.2 | 1.1 | 0.4 | 1.6 M |
| 120 | 8.1 | 6.1 | 2.3 | 1.6 | 0.2 | 3.6 M |
| 160 | 13.6 | 6.8 | 3.1 | 0.5 | 0.2 | 6.4 M |

Small pools are done long before the old 10 s gave out, and big ones still improve at 12.8 million. With one run per budget a single cell is noisy (60 students is worse at 12.8 M than at 6.4 M), but what a pool needs grows about with the square of its size. 250 calculations per student squared is a few seconds for 120 students, and on a server with 8 cores that pool gets four colonies (below), so it searches about like one colony at 14 million. Doubling it to 500 doubled the time of whole first-year generations of 120 and 160 students (5 editions each) for groups 0.01% and 0.04% cheaper.

### A faster cost

`TrackedCost` used to build a list of members and an array per trait for every step. On plain arrays, adding up in the same order, every algorithm gave exactly the same groupings as before (6 algorithms on 12 pools, same seeds and counts, 72 of 72). Undo now puts back the two groups saved before the step instead of working them out again. That part isn't identical to the last decimal place, since the old undo put the student back at the end of the group and added up in another order. Calculations per second of processor time on 40 students, the old and the new code run in turn on the same machine:

| Algorithm | Before | Now |
| --- | --- | --- |
| Bee colony | 163,000 | 486,000 |
| Annealing | 173,000 | 421,000 |
| Ants | 233,000 | 1,015,000 |

### Colonies side by side

Two runs of the colony on the same class end in different places. The best of a few runs beats their average. The best of k colonies at E calculations against one colony at k times E, with E = 250 x students², 5 classes normal and tight, against one colony at E:

| Pool | Best of 4 at E | One at 4E | Best of 8 at E | One at 8E |
| --- | --- | --- | --- | --- |
| 40 | -0.6% | -0.6% | -0.8% | -0.7% |
| 80 | -1.2% | -1.6% | -1.6% | -1.5% |
| 120 | -1.2% | -1.3% | -1.7% | -2.3% |

So k colonies on k cores do about as well as one searching k times longer, in the time of one. `GroupGenerator` runs every colony of every pool on a thread pool of half the server's cores, so other requests still get the rest; the threads the pools leave free become more colonies on the same pool. On a busy machine more colonies cost time: on ours, with other programs on every core, 12 colonies took 120 first-year students from 3.0 s to 5.5 s for a cost only 0.06% lower, which is why it's half.

### What didn't help

- Stopping when the search stalls. The colony's acceptance cools over its budget, so it has to know the budget up front. We tried cooling rounds: the colony keeps its sources, starts cooling again in a round twice as long, and stops when a round improves the best by less than 0.2% to 1%. The best version was level with a fixed budget while using more calculations on average; starting hot each round wasted about what the early stops saved. What a pool needs depends mostly on its size, so the size decides.
- The ants with a stop rule (stop once they've gone as long without a better grouping as it took to find the last one) stopped early, but were 4.6% to 5.5% behind the colony on average.
- More time doesn't change the order: at four times the calculations, annealing was still 0.8% behind the colony at 1.6 million and the ants 3.5%.

### The whole generation

The generator before and after, on generated editions (seeds 301-303, 1.5% of the pairs separated), on the clock on a machine with other programs on every core:

| Edition | Before | Now | Cost |
| --- | --- | --- | --- |
| A class of 20 with history | 7.3 s | 0.3 s | the same |
| A class of 40 with history | 9.5 s | 0.1 s | the same |
| 120 in 4 classes, mixed, with history | 10.0 s | 0.4 s | the same |
| 4 classes of 30 kept apart | 8.6 s | 0.1 s | the same |
| 120 first year | 10.0 s | 4.1 s | -0.10%, better on 3 of 3 |
| 160 first year | 10.0 s | 8.1 s | -0.42%, better on 3 of 3 |
| 280 first year | 10.0 s | 10.0 s (the limit) | -0.20%, better on 3 of 3 |

With history a class splits into attendance tiers of 20 to 40 students, which need very little, and they used to wait for the whole 10 s. On 10 such editions the new generator was 0.11% better on average: within 0.11% either way on 9, which is luck, and 1.3% better on the other. A first year is one pool. It now gets more search in less time. With the cores forced to 1, 120 first-year students took 3.0 s and 160 took 5.6 s, for about the same costs.

The limit started at 20 s. A first year of 280 needs about 20 million calculations, so it reaches the limit either way, and at 20 s it came out 0.19% better than before, the same as at 10 s. So the limit is 10 s, as long as generating ever took.

## Not tried, and why

- Harmony search builds a grouping by taking each student's group number from a different stored grouping. Group numbers mean nothing across groupings (group 3 in one is unrelated to group 3 in another), so the result is noise.
- The cultural algorithm is a genetic algorithm plus a shared "belief space" of what works. For grouping, that belief space is the ants' pheromone on pairs, so it's two things we had already tested.
- Ant lion, African buffalo, walrus, octopus, electromagnetic field, social engineering, soccer league, bitterling and star death are made for vectors of numbers. The only way to group with them is random keys, and six of that family (particle swarm, black hole, grey wolf, whale, firefly, FTTA) were all far behind.
- Bumble bees mating and the alienated ant algorithm: we couldn't find enough detail to implement them faithfully.

## Bugs found on the way

- Greedy could fail on very tight classes when it was called hundreds of times, as restart-heavy algorithms do. It now tries 100 placing orders instead of 20; results are otherwise the same. This fix is on main too.
- The firefly algorithm could loop forever when all fireflies were equally bright. The brightest one now wanders on its own, as in the paper.

## Running it again

The benchmarks and the tuning aren't tests; `mvn test` skips them. The six algorithms on main run from `backend`:

```bash
./mvnw test -Djacoco.skip=true -Dtest='MatchingBenchmark#compareQuick'
```

`compareQuick` takes about an hour and `compareFinal` (10 classes x 3 runs) about two and a half; both write their runs to `backend/target/matching-*.csv`. `compareParallel` compares annealing restarts on every core with ants on every core, on clock time, so it needs a quiet machine. `compareEffort`, `compareMoveShare` and `compareHybrid` count calculations instead of time, so the machine doesn't matter. `-Djacoco.skip=true` keeps the coverage agent from slowing every algorithm down.

Everything else is on the experiments branch:

```
git switch experiments/group-matching
cd backend
./mvnw test -Djacoco.skip=true -Dtest='MatchingBenchmark#compareTable'
```

The tables above come from `compareTable` and `compareTableHard` (80 students), `compareFinalReference` and `compareFinalNature` (the final check), and `compareFinalTierSize` and `compareFinalCrossover` (40 and 60 students). The tuning is in `MatchingTuning`, one method per round. Every run writes its results to `backend/target/matching-*.csv`.

The later work on how long each pool searches (#610) is in [`experiments/search-time`](https://github.com/Cipher-Pol-UPT/StudyMatch/tree/experiments/group-matching/experiments/search-time) on the same branch, with its own README. It runs on top of #610's code, so it sits outside `backend/`.

## References

Bean, J. C. (1994). Genetic algorithms and random keys for sequencing and optimization. *ORSA Journal on Computing, 6*(2), 154-160.

Karaboga, D., & Basturk, B. (2007). A powerful and efficient algorithm for numerical function optimization: Artificial bee colony (ABC) algorithm. *Journal of Global Optimization, 39*(3), 459-471.

Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. *Science, 220*(4598), 671-680.

Stützle, T., & Hoos, H. H. (2000). MAX-MIN ant system. *Future Generation Computer Systems, 16*(8), 889-914.

Tian, Z., & Gai, M. (2024). Football team training algorithm: A novel sport-inspired meta-heuristic optimization algorithm for global optimization. *Expert Systems with Applications, 245*, 123088.
