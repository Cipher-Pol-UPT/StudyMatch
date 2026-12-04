# Group matching

How Generate Groups (#57) splits a pool of students into groups: what a good grouping is, how it's scored, and how we picked the algorithm that searches for it. The code is in `backend/src/main/java/com/studymatch/matching`, and `GroupService` turns the enrolled students into pools and calls it (see [From a class to pools](#from-a-class-to-pools)).

## The problem

One pool at a time: the students that end up together after the class is split by attendance tier and, if the assignment asks for it, by class section. A first-year class has no attendance yet (cold start), so it's one pool, up to the whole class.

Every grouping has to respect three hard rules, and an algorithm never returns one that breaks them:

- every group is between the assignment's minimum and maximum size
- no two students the teacher separated are in the same group
- every student is in exactly one group

The number of groups is fixed before the search: as many groups at the optimal size as possible, then as few that aren't. 10 students at 3/4/5 are 4 + 3 + 3, not 5 + 5.

## From a class to pools

`GroupService` collects the edition's students, leaves out blocked accounts (GR5) and hands each one over as a `Candidate`: their test scores, their level and their attendance. The level is the average of their finished subjects in the assignment's category, or their overall average if they have nothing there yet; attendance works the same way, the category first and everything otherwise (GR6). A student with an active special statute has no attendance (GR7).

`EditionScores` ranks everyone against the whole edition. Traits and levels become z-scores, and the flags go by rank, with ties broken by the order of the list so the same class always gets the same flags. A student who hasn't taken the test yet sits at the average on every trait and gets no flags.

`PoolPlanner` then splits the class (layer 1 in #57):

1. With "same class" on, each class section is planned on its own.
2. Students with attendance go into four tiers: 90% and up, 75 to 90, 50 to 75, and below 50.
3. A tier too small to form valid groups joins the neighbouring tier closest in average attendance.
4. Students without a tier (a statute, or no lessons yet) are placed one at a time: in a pool that can't be split yet if there is one, otherwise where one more student leaves the most groups at the optimal size, and in the smaller pool on a tie. On a cold start nobody has a tier, so they are the whole pool.
5. Students without a test form their own pool if there are enough of them; otherwise they're placed like the students without a tier.
6. If a pool still can't be split, the whole section becomes one pool.

`GroupGenerator` runs the algorithm on each pool with only that pool's separations (a separated pair in different pools is already apart). A pool's search is sized by the pool: 250 cost calculations per student squared (`studymatch.matching-effort`), so a pool twice as big searches four times as long. The pools are searched side by side on threads of their own, half the server's cores, and when there are fewer pools than threads each pool gets several colonies at once and keeps the best grouping. Every search's clock starts when generating does, and none goes past 10 seconds (`studymatch.matching-max-seconds`), so neither does the whole generation: never longer than before, and only for the biggest first years. That counts the greedy starts too. Only a colony's first one always finishes, so there's always a valid grouping; any other start or scout restart still running when the time is up stops at the next student, and the colony keeps the groupings it already had. A pool of one group has nothing to search and comes back straight away. [How long it searches](#how-long-it-searches) has the numbers behind this.

For the teacher's loader, `GroupGenerator.estimate` works out the groups and the search time before generating (`GET .../groups/generation`) from the size of each class alone, so it loads nobody's evidence. The time is each class's calculations at about 400,000 a second (`studymatch.matching-rate`): the longest class when they all fit on the threads at once, longer when some wait their turn, and never past the limit. The attendance tiers can split a class into more pools, so the count can be off by one and the time is the most the search takes; the loader fills as soon as the groups come back anyway.

Layers 2 and 3 (groups with similar average grades, and complementary personalities in every group) are the cost below. Grades aren't turned into labels like "high" or "developing": what counts as a good grade depends on the subject, so the cost only compares z-scores within the edition. For the issue's "students near a tier edge" we only have the merge in step 3; there's no separate band around the edges.

## The cost

Everything else is a cost to minimize (`MatchingCost`). Lower is better; a grouping with no penalties at all would cost 0.

| Term | Per group | Weight |
| --- | --- | --- |
| Low agreeableness | `max(0, count - 1)²` | 3 |
| Low emotional stability | `max(0, count - 1)²`, plus how much the group's emotional stability range goes over 2 z-scores | 3 |
| A very conscientious and a very unconscientious student together | 1 | 2 |
| Extraverts | 1 if there are none or 3 or more | 1.5 |
| No shared language (GR4) | 1 | 10 |
| Not at the optimal size | 1 | 0.5 |
| Fairness, across groups | the variance of the group averages and spreads of every trait, and of the group average levels | 1 per trait (openness 0.5), 2.5 for level |

The traits and levels are z-scores within the subject edition, and "low" and "high" are by rank in the edition: bottom 20% in agreeableness, emotional stability (the opposite of neuroticism) and conscientiousness, top 20% in conscientiousness, top 33% in extraversion. Grades only count through the group averages: a group of two students with 15 isn't worse than one with a 20 and a 10, so nothing asks for a mix inside a group. Students without grades yet are left out, so on a cold start the cost is all personality (GR6). The language term is high enough that the search never trades a shared language for anything else; a group that still has none is flagged.

### Why these personality rules

The test measures the Big Five. What we use from the research:

- Agreeableness: the least agreeable member of a team is one of the strongest predictors of team performance in field studies (Bell, 2007). One difficult student per group is tolerated; a second one costs a lot more (our choice).
- Emotional stability: in student teams, a big difference in emotional stability goes with lower performance (Peeters et al., 2006), and it reduces open communication and, through it, satisfaction with the team (Mineiro et al., 2024). Hence the range term. Keeping at most one student low in emotional stability per group is our choice, not a research finding.
- Conscientiousness: large differences in conscientiousness within a team go with worse performance, for student teams too (Peeters et al., 2006).
- Extraversion: performance peaks with a moderate share of extraverts and drops with too few or too many (Barry & Stewart, 1997), so one or two per group.
- Openness: the average level of openness wasn't related to team performance overall (Peeters et al., 2006), so it has no rule of its own and the lowest fairness weight.
- Fairness: we can't make the class better, only split it, so no group should be stacked or doomed. That's anticlustering: groups as similar to each other as possible (Papenberg & Klau, 2021).

The weights are constants at the top of `MatchingCost`, so they're easy to change after seeing real classes.

## What the teacher sees

Each group comes with a summary of what made it, so the teacher can see why it looks the way it does. It's worked out every time the groups are listed and never stored, so imported and edited groups get one from their current members too. It only has numbers for the group as a whole:

- the lowest and highest level among the members (the same average grade the matching uses, from the category first)
- the lowest and highest attendance, without students who have a statute (GR7)
- how many members are low in agreeableness, low in emotional stability, low in conscientiousness, high in conscientiousness and high in extraversion

The flags are ranked against the edition the same way as when generating, so right after generating the summary shows what the matching saw. Members without grades, attendance or the test are left out of that number. A range or the flag counts only show when at least two members have them, so no number in the summary comes from a single student. That's all the rule promises. The counts are exact, so a count of 0, or one equal to the number of tested members, still says each of them does or doesn't have that flag, and with two members a range is their two values. Blocked students are left out of everything, since generate doesn't group them either.

Generating and listing load the evidence the same way: three selects for the whole edition (enrolments, lessons per class, absences per enrolment). Before, generating asked for each student separately. Now a bigger class doesn't mean more queries.

## How the code is organised

- `MatchingProblem`: one pool as plain numbers (traits, level, languages, flags, separations, sizes). No entities, no Spring.
- `Grouping`: one answer, a group per student.
- `MatchingCost`: the cost above and the hard rules. `TrackedCost` keeps the same cost up to date while a search swaps students, recalculating only the two groups that changed, on plain arrays so a step creates nothing; an undo puts back the two groups it saved before the step. The tests check it against `MatchingCost` after every step and every undo.
- `MatchingAlgorithm`: `solve(problem, budget, random)`. Every algorithm implements it, so `GroupGenerator` doesn't know which one it runs.
- `Candidate`, `EditionScores`, `PoolPlanner` and `GroupGenerator`: from the class to pools and back, described above.
- `MatchingBudget`: how long an algorithm may search, as a number of cost calculations, a time limit, or a number with a clock limit on top, which is what Generate Groups uses.
- `Step`: a swap or a move that can be tried and taken back, shared by the searches.

The same seed always gives the same groups when the budget is a count, which is how the tests check it. Generate Groups searches by count too, so on the same server the same seed gives the same groups unless the clock limit stops a search first. How many colonies a pool gets depends on the server's cores.

## How we compared the algorithms

- Every algorithm solves the same problem with the same cost and the same budget: 10 seconds of processor time of its own thread, so other programs running on the machine don't change the results.
- Classes are generated from a seed (`MatchingTestData`): random traits and levels, Portuguese for everyone and English for half, and a share of separated pairs (5% for a normal class, 15% for a teacher who keeps many students apart).
- Settings were tuned on their own classes (seeds 101-103) and scored on others, so no algorithm is fitted to the classes it's judged on.
- Each class is run several times with different seeds. One run alone isn't enough: annealing in particular sometimes gets stuck, and its result on the same class can swing by 10%.
- The comparison that counts is class by class against the same reference, on classes nobody was tuned on.

## What we tried

### The first five

We started with five algorithms, in their standard form: greedy (placing students one by one where they cost the least; it also builds the starting grouping for the others), simulated annealing, ant colony optimization (MAX-MIN Ant System), a genetic algorithm (with a memetic variant that polishes every child) and FTTA, the football team training algorithm, on random keys.

First run, 5 classes, 5% separated, average cost (lower is better):

| Students | Budget | Greedy | Annealing | Ants | Genetic | Memetic | FTTA |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | 5 s / 10 s | 20.1 | **3.26 / 3.23** | 3.91 / 3.83 | 3.72 / 3.72 | 3.61 / 3.61 | 6.90 / 5.87 |
| 80 | 5 s / 10 s | 25.2 | **2.37 / 2.36** | 5.47 / 5.14 | 3.98 / 3.98 | 6.02 / 4.33 | 18.5 / 16.2 |

Annealing was best everywhere. The genetic algorithm was second on bigger classes, and the memetic variant wasn't better than it, so we dropped the memetic option. FTTA was far behind: turning a vector of numbers into groups by sorting it throws away most of what the algorithm learns, since a small change to one number can reshuffle several groups.

### Optimizing the two best

We then optimized annealing and the ants:

- both: `TrackedCost` (a swap recalculates two groups instead of the whole class) and bitsets for the separation checks
- the ants: building a group with running counts instead of recalculating it, the MAX-MIN extras (the best grouping so far reinforces the pheromone every few rounds, and the pheromone resets when the colony stops improving), a local search that starts from the groups paying the most, fairness while building, and an annealing-style acceptance in the local search
- tuning for both

This took the ants from twice annealing's cost on 80 students to level with it. We also tried tabu search (alone and as the ants' local search), three-way rotations and the Ant Colony System local pheromone update; none of them helped and they were taken out.

### A wider sweep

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

What every algorithm scored is in [Group matching experiments](group-matching-experiments.md). Their code, with the tuning and the benchmarks, is on the [`experiments/group-matching`](https://github.com/Cipher-Pol-UPT/StudyMatch/tree/experiments/group-matching) branch; main keeps only the ones in [Result](#result).

### The bee colony

`BeeColonyMatching` is the artificial bee colony (Karaboga): 10 food sources, each a grouping. An employed bee tries a change on its own source; onlookers do the same, more often on the cheaper sources; a source nobody improves for 3000 tries is replaced by a new greedy grouping. 90% of the time a change is a pairing copied from another source: two students who are together there and apart here are brought together. Group numbers mean nothing across groupings, so the bees copy who's together. Otherwise it's a random swap, and 1 time in 200 a student moves to another group. A move is the only change that makes a group bigger or smaller; without it the colony kept the sizes greedy started with, and on pools of 12 to 30 students that left it up to 1.7% behind annealing, which moves students all the time. More moves than that made the bigger pools worse (`MatchingBenchmark#compareMoveShare`). A worse change is sometimes kept, with the same chance annealing uses, cooling as the budget runs out. That acceptance is what makes it work: at the calculations Generate Groups gives each pool, the colony without it (temperature 0) was level on 12 students, up to 0.9% worse on 20 to 40, and 4.5% to 12.2% worse on 80 and 120, worse on 39 of the 40 classes there (`MatchingBenchmark#compareHybrid`, 10 classes x 3 runs).

## Result

Average cost against annealing, class by class, on classes no algorithm was tuned on (5 classes x 2 runs per row, 10 s each). Negative is better than annealing. These runs still had a term that charged a group whose levels were all alike, which we dropped afterwards; it was a small part of the cost and the same for every algorithm, so we didn't run the comparison again.

| Pool | Bee colony | Ants | Genetic | FTTA | Greedy |
| --- | --- | --- | --- | --- | --- |
| 40 students | **-0.3%** (better on 4 of 5) | -0.1% (4 of 5) | +47% | +252% | +951% |
| 40, tight separations | **-0.3%** (4 of 5) | -0.3% (4 of 5) | +45% | +373% | +694% |
| 80 | **-1.4%** (5 of 5) | +1.9% | +29% | 13 times | 17 times |
| 80, tight | **-2.9%** (5 of 5) | +2.2% | +32% | 20 times | 19 times |
| 120 | **-6.1%** (5 of 5) | +1.9% | +162% | 35 times | 24 times |
| 120, tight | +0.2% (4 of 5) | +6.7% | +212% | 58 times | 25 times |

The bee colony was better than annealing on 27 of the 30 classes; that many by chance would happen about once in 100,000 tries (sign test). The ants are level on small pools and fall behind as pools grow. The genetic algorithm and FTTA are far behind, and greedy is there to show what the search adds over a first guess.

## The choice

`BeeColonyMatching` is the algorithm Generate Groups uses; `MatchingConfig` is where it's picked. It's level with annealing on small pools and better on the bigger ones, the first-year case, by up to 6% of the cost. On pools up to 80 students the margins are small (a few percent of the cost, often less than one penalty for the whole class), so annealing would still be a reasonable choice there; the bee colony is what came out on top.

The other four stay in the code behind `MatchingAlgorithm`, with their tests, so switching is one line and we can come back to them. The settings of every algorithm are in its `DEFAULTS`, tuned with `MatchingTuning`.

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

## Running the comparison

The benchmark and the tuning aren't tests; `mvn test` skips them. Run them with

```bash
./mvnw test -Djacoco.skip=true -Dtest='MatchingBenchmark#compareQuick'
```

`compareQuick` takes about an hour and `compareFinal` (10 classes x 3 runs) about two and a half; both write their runs to `backend/target/matching-*.csv`. `compareParallel` compares annealing restarts on every core with ants on every core, on clock time, so it needs a quiet machine. `compareEffort`, `compareMoveShare` and `compareHybrid` count calculations instead of time, so the machine doesn't matter. `-Djacoco.skip=true` keeps the coverage agent from slowing every algorithm down.

## References

Barry, B., & Stewart, G. L. (1997). Composition, process, and performance in self-managed groups: The role of personality. *Journal of Applied Psychology, 82*(1), 62-78.

Bean, J. C. (1994). Genetic algorithms and random keys for sequencing and optimization. *ORSA Journal on Computing, 6*(2), 154-160.

Bell, S. T. (2007). Deep-level composition variables as predictors of team performance: A meta-analysis. *Journal of Applied Psychology, 92*(3), 595-615.

Karaboga, D., & Basturk, B. (2007). A powerful and efficient algorithm for numerical function optimization: Artificial bee colony (ABC) algorithm. *Journal of Global Optimization, 39*(3), 459-471.

Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. *Science, 220*(4598), 671-680.

Mineiro, R., Silva, M. G., & Nunes, A. C. (2024). Effectiveness of student teams: The role of team personality diversity. In *Proceedings of the 20th European Conference on Management Leadership and Governance* (pp. 362-369).

Papenberg, M., & Klau, G. W. (2021). Using anticlustering to partition data sets into equivalent parts. *Psychological Methods, 26*(2), 161-174.

Peeters, M. A. G., van Tuijl, H. F. J. M., Rutte, C. G., & Reymen, I. M. M. J. (2006). Personality and team performance: A meta-analysis. *European Journal of Personality, 20*(5), 377-396.

Stützle, T., & Hoos, H. H. (2000). MAX-MIN ant system. *Future Generation Computer Systems, 16*(8), 889-914.

Tian, Z., & Gai, M. (2024). Football team training algorithm: A novel sport-inspired meta-heuristic optimization algorithm for global optimization. *Expert Systems with Applications, 245*, 123088.
