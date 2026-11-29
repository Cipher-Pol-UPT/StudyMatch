# Scheduling

How the timetable solver (#344) places every weekly session of a semester: what a good timetable is, how the search works, and how we got from the solver we wrote for the AI course to this one. The code is in `backend/src/main/java/com/studymatch/scheduling`. What the timetable means for the rest of StudyMatch (student sets, shared subjects, what a class needs to be scheduled) is in [domain.md](domain.md#timetable). Generate Schedule (#345) is what calls it.

## The problem

The week is Monday to Friday, 8:00 to 20:00, in 30-minute slots: 24 a day, 120 a week. Every weekly session of every class is a course, and the solver gives each course a room and a first slot. A course takes as many slots in a row as its length, all on one day.

The hard rules:

- no room, teacher or student set in two places in the same slot
- the room has the session's type and a seat for every student of the class
- the teacher is free in every slot of the course
- the course stays inside one day, so it ends by 20:00

A student set is a degree, a curricular year and a class code. A course has one teacher and usually one student set; a subject shared by two degrees gives it two. For the solver they're all just people who can't be in two places at once.

The penalty is what's left to minimise: for every person, the days they have classes plus the empty slots between their first and last class of each day. A person with classes from 9:00 to 11:00 and 14:00 to 16:00 on a Tuesday costs 1 day and 6 empty half hours that day. Lower is better.

## Where it comes from

The AI course's PL7 assignment was the same problem with 2-hour slots and at most 18 courses: one teacher and one group per course, the same hard rules and the same penalty. Our solver for it, `UniversityCSP`, is an exact branch and bound with large neighbourhood search on top. It reached the optimum computed by OR-Tools CP-SAT on all 3,253 test instances, in 0.1 s on average.

We first ran that Python file on a case our size: 30-minute slots, 216 courses, 25 rooms and 60 teachers. It found valid timetables, but one of its two proof searches builds a table with 2^(slots per day) entries. At 6 slots a day that's 64 entries; at 24 it's 16 million. It took about 29 s and 650 MB per day of the week, and it ignored the time limit (with a 10 s limit it was still building tables at 120 s). With that search turned off, it gave a penalty of 201 at 3 s, 177 at 30 s and 172 at 2 minutes.

Keeping it meant a Python process next to the backend, Python in the Docker image and in CI, three changes to the file anyway, and a solver outside JaCoCo and the Java checks. At our size only about 700 of its 1,700 lines run, so we ported those to Java and left the rest out.

## How it works

**The model.** One variable per course: its start slot. The search only branches on slots and picks rooms on the side, so two equal rooms never double the search. Each person's week is five integers, one bit per slot. Since every day has the same consecutive slots, a person's day costs `1 + span` minus the slots they're busy, where the span runs from their first class to the end of the last. The busy slots add up to the same total in every timetable, so minimising the penalty is the same as minimising the sum of `1 + span` over everyone's days. That sum only grows as classes are added, which is what makes the bounds below valid.

**Branch and bound** (`BranchAndBound`). The course with the fewest starts left goes next (MRV). Forward checking removes the starts that clash with the course's people, and the ones where every room that fits is taken at that time (Hall's condition on each set of suitable rooms). Starts are tried best bound first. The bound adds, for every person, the least their cost can still grow to fit their remaining slots into the slots still open to them. Each day of that comes from the tightest window around their classes that holds enough open slots, and a small DP over the days combines them (`PersonBound`). Identical courses must take increasing slots, so the same timetable isn't searched once per order. Each day keeps a valid room plan, re-solved with up to 2,000 nodes when a new course doesn't fit any free room.

**Large neighbourhood search** (`LnsSolver`). The branch and bound runs on its own for the first 5% of the budget; if it finishes, its timetable is optimal. Otherwise the LNS takes over. Each repair frees some courses: all of one person's (40%), some from two random days (30%), or random ones, 6 at first and never fewer than 4. It re-solves them with the same branch and bound, capped at 50 nodes, with random ties between equal starts. The number freed grows by one when a repair finishes and shrinks when it doesn't. A repair is kept if it isn't worse than the current timetable, or not worse than the one of 50 repairs ago (late acceptance hill climbing). At 25% of the budget, or after 500 repairs without a new best, the complete branch and bound runs once more for 30% of the budget, bounded by the best so far. If it finishes, the best is optimal.

**Finding a first timetable.** On big, tight semesters the first search can use its whole 5% without a single timetable. The solver then restarts it with random ties and a node cap that doubles every time, from 10,000 nodes. If one of those runs to the end and finds nothing, there's no timetable at all.

**Safety.** The answer is checked with `TimetableCost`, the one place the rules and the penalty are written down, before it's returned. If it ever broke a rule it would be replaced by plain backtracking, and if that fails too, the solver returns nothing. Generate Schedule checks it again before saving (#345).

## How the code is organised

- `TimetableProblem`: one semester as plain numbers (rooms, courses with their people, availability per person and day). No entities, no Spring.
- `Timetable`: one answer, a room and a first slot per course.
- `TimetableCost`: the hard rules, each broken one reported as a `Violation`, and the penalty as days plus gaps.
- `TimetableSolver`: `solve(problem, budget, random)`. `LnsSolver` is the one in use (`SchedulingConfig`), `BacktrackingSolver` is the fallback and the baseline in the benchmark.
- `TimetableBudget`: a time limit, or a number of search nodes so tests and tuning give the same answer every run.
- `BranchAndBound` and `PersonBound`: the search and its bound, used by `LnsSolver` only.
- `TimetableMapper`: from the rooms, classes, weekly plans and unavailable slots to a `TimetableProblem`, and from the answer back to sessions with a room, a day, a start and an end.

The default time limit is `studymatch.schedule-seconds` in `application.properties`, 10 s (see Default limit below). `ScheduleService` passes it to the solver, and doubles it on each Try again up to 10 minutes (#345).

In the tests, `TimetableTestData` generates the semesters, `TimetableBenchmark` runs the comparisons below on the clock, and `TimetableTuning` compares settings on a fixed number of nodes. Neither of the last two is a test, so `mvn test` skips them.

## How we tested it

- Semesters (`TimetableTestData`) are generated from a seed around a planted timetable, so every one can be solved. Degrees x years x classes give the student sets; every subject has two sessions of 1 to 3 hours, some in labs; teachers are free in the slots they were planted in plus half of the others. Three sizes: small (1 degree, 12 courses), department (3 years, 60 courses) and university (3 degrees, 216 courses, 25 rooms, 60 teachers). Settings were tuned on seeds 101 to 105 and judged on 201 to 205.
- The reference is OR-Tools CP-SAT, with the exact model from the AI project, run outside the repo on the same cases (60 s for small, 5 minutes for department, 10 minutes for university, 8 cores). It proves the optimum on the small cases. On the bigger ones it gives its best timetable and a lower bound, so the true optimum is somewhere in between.
- The Python solver ran with the day search turned off, on the same cases and time limits, through a JSON export in its format (`TimetableBenchmark#exportForPython`).
- Tuning (`TimetableTuning`) compared every setting on the same number of search nodes, not seconds, because CP-SAT was using 8 cores at the same time. The final comparison is on the clock, on a quiet machine.
- The unit tests cover the problem's limits on both sides, every hard rule on its own in `TimetableCost`, the bound against trying every subset of slots, the solver against brute force on 150 tiny problems (same optimum, and nothing exactly when there's no timetable), the same seed giving the same timetable, and a shared course blocking both student sets. `SolveTimetableIntegrationTest` builds a semester in the database and solves it through the mapper.

## What we tried

All on the tuning seeds, average penalty over 5 semesters per size (department at 1 million nodes, university at 3 million), unless it says otherwise.

| Change | Result | Kept |
| --- | --- | --- |
| Straight port, Python's settings | valid everywhere, already better than Python on the same cases | yes |
| The bound's DP reused stale entries from an earlier call | the root bound came out at -37, and one semester found no timetable in 30 s; fixed, and `PersonBoundTest` now checks it against brute force | fixed |
| Python's settings swept: first search 2-15% of the budget, 25-500 nodes per repair, other neighbourhood mixes, 4 to 16 courses freed, no proof search | every one within 2% of the defaults, none better on both sizes | Python's values |
| Penalty against budget, 250 thousand to 8 million nodes | 264 to 260 on a university semester: the search gets stuck early | |
| When the first search finds nothing, Python searched again for the rest of the time; we start the LNS from a backtracking timetable instead | university 402.8 to 245.4 (one semester went from 1,025 to 238) | replaced below |
| Late acceptance over 10, 50, 200 and 1,000 repairs | 50: university 245.4 to 239.2, better on all 5 semesters; department 72.8 to 72.0 | 50 |
| Plain backtracking as the first timetable, on 324 courses | nothing in 500,000 nodes (204 s) | no |
| Restarts with random ties and a doubling node cap instead | a first timetable in under 2 s on the same semester | yes |
| Hot loop: only the open courses' people per node, nothing allocated per node | same timetables with the same node budget, about 5% more nodes per second | yes |

What surprised us is how flat the settings are. In the AI project, random ties and the proof searches each made a big difference; here nothing tuned moved the result by more than 2%. The two changes that counted were about not getting stuck: starting the LNS from any timetable at all, and letting it accept a slightly worse one now and then.

## Results

Unseen semesters (seeds 201 to 205), on the clock, average penalty (lower is better). The Python solver ran with its day search turned off and the same time limits. CP-SAT had 20 times longer on 8 cores.

| Size | Limit | Java | Java, Python's settings | Python | CP-SAT | CP-SAT bound |
| --- | --- | --- | --- | --- | --- | --- |
| small, 12 courses | 3 s | **13.8** | 13.8 | 13.8 | 13.8 (60 s, optimal) | 13.8 |
| department, 60 courses | 10 s | 71.4 | **71.2** | 75.6 | 73.4 (5 min) | 62.8 |
| university, 216 courses | 30 s | **250.6** | 255.6 | 275.6 | 364.2 (10 min) | 159.4 |

- All 5 small semesters are solved and proven optimal in under 0.1 s, and CP-SAT agrees on each one.
- On the department and university sizes, the port with Python's settings is 6-7% better than Python on the same cases, and the tuned version 9% better at university size. We think most of it comes from the bound: Python's drops to nothing above 8 slots a day, and ours still prunes at 24.
- CP-SAT's lower bound says the best possible university timetable costs at least 159 on average, so on average ours are at most 57% above the optimum. That bound is weak and the real gap is probably much smaller, but we can't prove how much.
- Plain backtracking finds a valid timetable on most semesters, but at 939 to 1,028 for university size, and on 2 of the 5 department semesters it found none in 10 s.

Every timetable in every run was valid.

### Size test (#344)

A university semester (216 courses, 25 rooms, 60 teachers), seeds 201 to 203:

| Seed | 30 s | 2 min | 10 min |
| --- | --- | --- | --- |
| 201 | 235 | 233 | 231 |
| 202 | 289 | 277 | 277 |
| 203 | 248 | 247 | 247 |

Every run ended with a valid timetable. The extra time buys 1-4%. The plan B in #344, one degree at a time, wasn't needed.

### Default limit (#345)

We first set the default to 30 s, the shortest limit in the size test. Before Generate Schedule we tried 10 s on all five unseen university semesters:

| Seed | 10 s | 30 s |
| --- | --- | --- |
| 201 | 237 | 235 |
| 202 | 288 | 289 |
| 203 | 243 | 248 |
| 204 | 245 | 245 |
| 205 | 240 | 237 |
| average | 250.6 | 250.8 |

30 s searched about 9.5 million nodes against 3.2 million and found nothing better; 10 s even won on two semesters, which is just the random search. So the default is 10 s (`studymatch.schedule-seconds`), the same as generating groups. Try again doubles it each time, up to 10 minutes, for a semester where 10 s finds nothing.

With shared subjects (a fifth of the subjects also taught to the same year of a second degree), the same size averages 275 at 30 s, all valid. It's higher because those courses have to fit two student sets at once.

## Running the comparison

The benchmark and the tuning aren't tests; `mvn test` skips them. Run them with

```bash
./mvnw test -Djacoco.skip=true -Dtest='TimetableBenchmark#compareFinal'
```

`compareFinal` takes about 11 minutes, `sizeTest` about 40, `compareShared` 3. They write to `backend/target/timetable/`. `exportForPython` writes the same semesters in the Python solver's format, for it and for CP-SAT. `TimetableTuning` compares settings on a fixed number of nodes, so it can run on a busy machine.

The Python side isn't in this repo: it's the `UniversityCSP` folder of our AI course project. To run the Python solver on an exported semester, turn its day search off first, or it builds the 2^24 tables. In `UniversityCSP.py` the line

```python
day_on = len(problem["courses"]) == n
```

becomes

```python
day_on = len(problem["courses"]) == n and max(day_len) <= 12
```

and `TIME_LIMIT` at the top of `student_scheduler` is the time limit. The CP-SAT reference is that folder's `ref_cpsat.py`, which needs `pip install ortools`: `ref_cpsat.solve(problem, seconds, workers=8)` on the exported JSON gives the best timetable's penalty (`opt`) and CP-SAT's lower bound (`bound`).
