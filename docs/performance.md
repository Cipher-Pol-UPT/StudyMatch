# Performance

We load tested StudyMatch with Apache JMeter on two occasions. On 20 November, we tested one endpoint, Staff searching the student directory, using the demo data available at the time. On 6 December, we ran the full performance campaign against a database containing a full academic year of data. We identified and fixed the cause of the slowdown, then measured the endpoint before and after the fix. The campaign included repeated baseline and stress runs, mixed use by Staff, Teachers and Students, a stress ramp up to 1,000 users, a spike test, a 30-minute endurance test, and a comparison between running the backend with `spring-boot:run` and as a JAR.

The plans are in `performance/`: `student-directory.jmx` for the directory and `mixed.jmx` for the mixed use.

## Why this endpoint

`GET /students/?search=a&page=0` is how Staff finds a student, and it does real work on every request. It filters students by name, sorts them, pages them (20 per page), and for each student on the page it shows the attendance and the average grade, worked out from their enrolments, lessons and absences. That makes it the endpoint most likely to slow down as the data grows, and it did.

## The plans

**`student-directory.jmx`.** Each virtual user logs in once and then repeats the search:

1. `GET /users/me` to get the `XSRF-TOKEN` cookie. It answers 401 because nobody is logged in yet, which is expected and not counted as an error.
2. `POST /users/login` as the demo staff account (`sofia.staff@studymatch.com`, `Demo1234`), with the token in the `X-XSRF-TOKEN` header. The HTTP Cookie Manager keeps the session cookie after that.
3. Every user waits until all of them are logged in (a Synchronizing Timer), so every search runs with all the users active and no login competes with the searches.
4. `GET /students/?search=a&page=0`, as many times as `loops` says.

Step 3 is new on 6 December. Since #617 a login that is still being checked counts against its account's limit of 5, and with 50 users logging into one account while the others were already searching, 12 logins got 429 `TOO_MANY_LOGIN_ATTEMPTS` and their users' searches 401. That's the limiter doing its job, not the backend failing, but it made the run measure 38 users instead of 50. With the logins first, all 50 log in and the search numbers are for 50 users.

**`mixed.jmx`.** Three groups at once, each user logged in with their own demo account (`staff.csv`, `teachers.csv`, `students.csv`, taken from `data.sql`) and waiting 2 to 5 seconds between pages, like someone reading them:

- Staff: the directory with a random vowel as the search, and the unread notification count
- Teachers: the students of an edition they teach, its grade sheet, and the unread count
- Students: who they are, their subjects, their grades, their chats and the unread count

Every request has a Response Assertion on the status code, so anything else counts as an error. Everything runs from the command line, without the GUI:

```bash
cd performance
jmeter -n -t student-directory.jmx -Jusers=1 -Jrampup=1 -Jloops=50 -l baseline.jtl -e -o baseline-report
jmeter -n -t student-directory.jmx -Jusers=50 -Jrampup=10 -Jloops=40 -l load.jtl -e -o load-report
jmeter -n -t mixed.jmx -Jstaff=4 -Jteachers=20 -Jstudents=100 -Jrampup=30 -Jduration=150 -l mixed.jtl -e -o mixed-report
```

`-e -o` writes the HTML dashboard. The `.jtl` files and reports aren't committed.

## Where it ran

Only against our own machine: the backend on `127.0.0.1:8080`, PostgreSQL 17 in Docker, and JMeter on the same machine. The main test runs used `./mvnw spring-boot:run`; we also ran a separate comparison with the backend started as a JAR.

- MacBook with an Apple M4 Pro (12 cores), 24 GB of memory, macOS 26.5.2
- Docker runs in Colima's VM (Apple's Virtualization framework), which has 2 CPUs and 2 GB, so PostgreSQL gets at most those 2 CPUs; the backend reaches it on port 5432 through Colima's port forward
- Java 21.0.11, JMeter 5.6.3, Spring Boot 4.1.3 defaults (200 Tomcat threads, 10 database connections)

`spring-boot:run` starts the JVM with `-XX:TieredStopAtLevel=1`, which makes it start faster but stops the JIT at its first, quicker compiler. The runs on 20 November and the main 6 December test runs used that mode. As part of the 6 December campaign, we also started the backend as a JAR (`java -jar`), the way a server would run it, to measure the difference.

For the 6 December campaign, every run used a dedicated database, `studymatch_load_demo`, populated only from `data.sql`, so the dev database wasn't touched and every run started from the same data. `performance/load-db.sh` creates it if it isn't there and starts the backend on it, and `--reset` drops it first to start from `data.sql` again. The name is fixed in the script, so it can't drop any other database. `data.sql` already contains a full academic year, so there was nothing else to load.

Before each backend start, we warmed it up with 550 searches (1 user × 50, then 10 users × 50); before each mixed-use run, we also ran the plan for 60 seconds. None of this warm-up traffic is included in the results. The warm-up accounts for the slower first requests while Java compiles the code.
## 20 November

| | Baseline | Load |
| --- | --- | --- |
| Users | 1 | 50 |
| Ramp-up | 1 s | 10 s |
| Requests per user | 50 | 200 |
| Average | 25.7 ms | 135.8 ms |
| Median | 25 ms | 148 ms |
| 95th percentile | 31.4 ms | 188 ms |
| Throughput | 38.4 requests/s | 274.7 requests/s |
| Errors | 0% | 0% |

The demo data then had 13 students, and "a" matched 9 of them. With one user a search took 26 ms. With 50, throughput went up about 7 times, to 275 a second, and the average went to 136 ms: requests were queuing. 275 a second at 0.136 s each means about 37 requests in the system at once, the same as the 38 active users JMeter counted, so the backend was full. We guessed the queue was the 10 database connections, but didn't measure it.

Our first try at that load run used 20 requests per user. Each user finished before most of the others had started, so there were never more than 4 at once and the numbers looked like the baseline. The `allThreads` column in the `.jtl` showed it, and with 200 requests per user every user was still running when the last one started.

## 6 December

On 6 December, `data.sql` contained a full academic year: 2,537 students, 52,582 enrolments (about 20.7 per student), 15,102 lessons and 24,939 absences. Searching for "a" matched 2,448 students, so every directory search returned a full page of 20. All 6 December runs used this same dataset, restored from `data.sql` before each session.

The campaign measured the directory endpoint before and after the fix, then tested mixed use and higher-load behaviour. The baseline and stress steps up to 150 users were each run three times. The additional steps from 200 to 1,000 users, the spike and endurance tests were run on the fixed build. The results below are from this single 6 December campaign.

### Test setup and method

**Two builds.** Before is `9701f212`, the commit just before the fix. After is `main` as released in v1.0.0 (`ef319cbb`). Between them the backend only changed in the fix and in two things none of the plans call (#700, #721). Each build ran from a clean copy of its commit, and both used the plans as they are on `main`.

**The data.** Every session started from an empty `studymatch_load_demo` that `data.sql` filled when the backend started, the same as `load-db.sh --reset` does, so both builds had the same data. The dataset contained 2,537 students, 52,582 enrolments, 15,102 lessons and 24,939 absences. Every run started from this same snapshot.

**Warm-up.** 550 searches after every start (1 user × 50, then 10 users × 50), and 60 s of the mixed plan before every mixed run. None of it counts.

**Logins.** In the directory plan the users log in at 5 a second (10 a second from 200 users up) and wait for each other before searching, so the ramp-up doesn't change the search numbers. The steps:

| Users | 1 | 10 | 25 | 50 | 100 | 150 | 200 | 300 | 500 | 1,000 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ramp-up | 1 s | 2 s | 5 s | 10 s | 20 s | 30 s | 20 s | 30 s | 50 s | 100 s |
| Searches per user | 50 | 60 | 30 | 40 | 10 | 8 | 15 | 10 | 8 | 5 |

**Three runs.** The baseline and every stress step up to 150 users ran three times in a row. A row in the stress tables is the middle run of the three (by average), with all its numbers from that one run, and the last two columns give the range of all three.

**The numbers.** Average, median, percentiles, throughput and errors are JMeter's own, from the dashboard's `statistics.json`. The standard deviation and the latency come from the `.jtl`, because the dashboard doesn't give them. Every 2 s a script also read the CPU time of the backend, of PostgreSQL's container, of the whole Colima VM and of JMeter. The CPU numbers below are averages over the time the searches ran.

### The SQL behind one search

With `log_statement = 'all'`, one login and one search on each build:

| Statements | Before | After |
| --- | --- | --- |
| Count a class's lessons | 420 | 1, every class on the page at once |
| Count an enrolment's absences | 420 | 1, every enrolment on the page at once |
| Load a class section | 396 | 0 |
| Load the students' enrolments | 40, two per student | 2, the whole page at once |
| Load a student's worn store items | 20 | 20 |
| Load a student's personality profile | 19 | 19 |
| Load a degree | 8 | 8 |
| Load the logged-in user | 3 | 3 |
| The page of students and its count | 2 | 2 |
| `BEGIN`, `COMMIT` and the pool checking its connection | 3 | 3 |
| **Total** | **1,331** | **59** |

47 of the 59 statements left are still one per student: the store items each one wears (20), their personality profile (19, one student has none) and their degree (8, the rest are already in Hibernate's session).

Before the fix, a page of 20 students caused 420 counts of a class's lessons, 420 counts of an enrolment's absences, 396 loads of a class section and 40 loads of students' enrolments. Attendance and average grades were calculated separately for each student and, within that, for each enrolment. These repeated round trips were the bottleneck: at roughly 0.28 ms per round trip to PostgreSQL in Docker, 1,331 statements account for about 370 ms, close to the measured 383 ms baseline.

### The fix

Generate Groups already worked out the attendance of a whole class in three selects (`EnrolmentService.getGroupingEvidence`): every enrolment with its class, the lessons per class, and the unjustified absences per enrolment. The student list now does the same for the page (#718): `EnrolmentService.getAttendanceRates` gives the attendance of every student on the page from those three selects, and `getAverageGrades` the averages from one more. The rules are the ones `getAttendanceRate` uses for one student: lessons that have started, absences that aren't justified and are in the student's current class, nothing for a student with an active statute (GR7), and nothing before the first lesson. `ViewStudentsIntegrationTest` has a new test with several students on one page, a justified absence and a statute, and the existing ones, including attendance after a class change, pass unchanged.

### Baseline and load

Every metric for the baseline (1 user, 50 searches) and the load run (50 users, 40 searches each), all three runs of each:

| Run | Searches | Average | Median | 90th | 95th | 99th | Fastest | Slowest | Std. deviation | Latency | Throughput | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Before, baseline, run 1 | 50 | 378 ms | 380 ms | 389 ms | 391 ms | 398 ms | 359 ms | 398 ms | 8.0 ms | 378 ms | 2.6/s | 0% |
| Before, baseline, run 2 | 50 | 383 ms | 384 ms | 394 ms | 396 ms | 413 ms | 362 ms | 413 ms | 8.8 ms | 383 ms | 2.6/s | 0% |
| Before, baseline, run 3 | 50 | 385 ms | 386 ms | 395 ms | 397 ms | 401 ms | 370 ms | 401 ms | 8.2 ms | 385 ms | 2.6/s | 0% |
| Before, load, 50 users, run 1 | 2,000 | 3,315 ms | 3,343 ms | 3,433 ms | 3,465 ms | 3,538 ms | 729 ms | 5,340 ms | 312 ms | 3,315 ms | 14.9/s | 0% |
| Before, load, 50 users, run 2 | 2,000 | 3,232 ms | 3,266 ms | 3,344 ms | 3,378 ms | 3,561 ms | 597 ms | 5,754 ms | 310 ms | 3,232 ms | 15.3/s | 0% |
| Before, load, 50 users, run 3 | 2,000 | 3,245 ms | 3,277 ms | 3,356 ms | 3,384 ms | 3,466 ms | 639 ms | 5,454 ms | 315 ms | 3,245 ms | 15.2/s | 0% |
| After, baseline, run 1 | 50 | 38 ms | 38 ms | 41 ms | 42 ms | 43 ms | 35 ms | 43 ms | 2.0 ms | 38 ms | 26.1/s | 0% |
| After, baseline, run 2 | 50 | 37 ms | 37 ms | 39 ms | 41 ms | 43 ms | 35 ms | 43 ms | 1.5 ms | 37 ms | 26.5/s | 0% |
| After, baseline, run 3 | 50 | 37 ms | 37 ms | 40 ms | 41 ms | 44 ms | 34 ms | 44 ms | 2.0 ms | 37 ms | 26.6/s | 0% |
| After, load, 50 users, run 1 | 2,000 | 437 ms | 443 ms | 474 ms | 485 ms | 622 ms | 60 ms | 780 ms | 59 ms | 437 ms | 112.7/s | 0% |
| After, load, 50 users, run 2 | 2,000 | 436 ms | 440 ms | 472 ms | 484 ms | 595 ms | 72 ms | 707 ms | 54 ms | 436 ms | 113.2/s | 0% |
| After, load, 50 users, run 3 | 2,000 | 440 ms | 445 ms | 475 ms | 489 ms | 631 ms | 68 ms | 706 ms | 58 ms | 440 ms | 112.0/s | 0% |

On its own a search took 383 ms before the fix and 37 ms after it. With 50 users it took 3.2 s before and 437 ms after. The three runs of each are within 3% of each other, showing that the measurements were consistent. The latency, the time to the first byte, is within a millisecond of the whole response time, because the backend works out the whole page before it sends any of it. Sending it takes under a millisecond. The standard deviation is small next to the average (2 ms on 37 ms, about 58 ms on 437 ms), so most searches take close to the average, and the 99th percentile and the slowest search show the few that don't.

### The stress ramp

Before the fix:

| Users | Searches | Average | Median | 95th percentile | 99th percentile | Throughput | Errors | Average, 3 runs | Throughput, 3 runs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 50 | 383 ms | 384 ms | 396 ms | 413 ms | 2.6/s | 0% | 378 ms to 385 ms | 2.6/s |
| 10 | 600 | 656 ms | 656 ms | 708 ms | 738 ms | 15.2/s | 0% | 652 ms to 662 ms | 15.0/s to 15.3/s |
| 25 | 750 | 1,615 ms | 1,620 ms | 1,913 ms | 1,965 ms | 15.3/s | 0% | 1,614 ms to 1,622 ms | 15.1/s to 15.3/s |
| 50 | 2,000 | 3,245 ms | 3,277 ms | 3,384 ms | 3,466 ms | 15.2/s | 0% | 3,232 ms to 3,315 ms | 14.9/s to 15.3/s |
| 100 | 1,000 | 6,322 ms | 6,620 ms | 6,748 ms | 6,852 ms | 15.0/s | 0% | 6,301 ms to 6,342 ms | 15.0/s to 15.1/s |
| 150 | 1,200 | 9,273 ms | 9,812 ms | 10,017 ms | 10,231 ms | 15.2/s | 0% | 9,268 ms to 9,318 ms | 15.1/s to 15.2/s |

After the fix:

| Users | Searches | Average | Median | 95th percentile | 99th percentile | Throughput | Errors | Average, 3 runs | Throughput, 3 runs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 50 | 37 ms | 37 ms | 41 ms | 43 ms | 26.5/s | 0% | 37 ms to 38 ms | 26.1/s to 26.6/s |
| 10 | 600 | 88 ms | 88 ms | 108 ms | 113 ms | 112.1/s | 0% | 87 ms to 88 ms | 110.6/s to 112.9/s |
| 25 | 750 | 217 ms | 218 ms | 258 ms | 282 ms | 113.1/s | 0% | 217 ms to 219 ms | 112.1/s to 113.2/s |
| 50 | 2,000 | 437 ms | 443 ms | 485 ms | 622 ms | 112.7/s | 0% | 436 ms to 440 ms | 112.0/s to 113.2/s |
| 100 | 1,000 | 841 ms | 874 ms | 936 ms | 1,326 ms | 112.9/s | 0% | 839 ms to 858 ms | 111.0/s to 113.1/s |
| 150 | 1,200 | 1,253 ms | 1,327 ms | 1,404 ms | 1,931 ms | 112.2/s | 0% | 1,243 ms to 1,258 ms | 111.9/s to 113.1/s |

Before the fix, throughput stops at about 15 searches a second from 10 users onwards; after the fix, it stops at about 113. Past that point an extra user only adds waiting, and the time is close to the number of users divided by throughput: 150 users at 15.2 a second is about 9.9 s each, while 150 users at 112 a second take about 1.3 s. The three runs of every step were within 3% of each other, and nothing failed in any of them.

### Past 150 users

After the fix only; before it, 150 users already waited 9 s for a search.

| Users | Searches | Average | Median | 95th percentile | 99th percentile | Slowest | Throughput | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 150 | 1,200 | 1,253 ms | 1,327 ms | 1,404 ms | 1,931 ms | 2,265 ms | 112.2/s | 0% |
| 200 | 3,000 | 1,695 ms | 1,753 ms | 1,816 ms | 2,416 ms | 3,055 ms | 113.7/s | 0% |
| 300 | 3,000 | 2,516 ms | 2,643 ms | 2,721 ms | 3,481 ms | 3,959 ms | 113.1/s | 0% |
| 500 | 4,000 | 4,098 ms | 4,357 ms | 4,441 ms | 5,271 ms | 6,055 ms | 114.4/s | 0% |
| 1,000 | 5,000 | 7,898 ms | 8,728 ms | 8,844 ms | 9,616 ms | 10,456 ms | 114.1/s | 0% |

Nothing failed, not even with 1,000 users searching at once. The backend has 200 threads, and the requests past that wait in Tomcat's queue until one is free, so the throughput stays at 113 to 114 a second the whole way and only the waiting grows: 1,000 users at 114 a second is 8.8 s each, the median we measured. So the directory gets slower under load without breaking. Long before 1,000 users nobody would wait that long for a search.

### What limits it now

The CPU each part used while 50 users searched, averaged over the time the searches ran and over the runs. Every step from 10 users up gives about the same numbers, since both builds are already at their ceiling with 10:

| | Before the fix | After the fix |
| --- | --- | --- |
| Searches a second | 15.2 | 112.7 |
| SQL statements a second, roughly | 20,000 | 6,400 |
| Backend, of the Mac's 12 cores | 0.78 | 1.22 |
| PostgreSQL, inside the VM | 0.93 | 1.48 |
| Colima's VM, busy, of its 2 CPUs | 1.80 | 1.96 |
| Colima's port forward on the Mac (`ssh` and its network helper) | 1.30 | 0.73 |
| JMeter | 0.01 | 0.07 |

Before the fix the VM was nearly full while PostgreSQL itself used less than one CPU. With 20,000 tiny statements a second, moving them between the Mac and the VM took about as much work as answering them, and the port forward used another 1.3 cores on the Mac. After the fix there's a third as many statements, PostgreSQL does most of the VM's work, and the VM is full. The backend never went past 1.32 of the Mac's 12 cores (with 1,000 users), nor JMeter past 0.15. So both times the ceiling is the 2 CPUs of the VM PostgreSQL runs in. On a server with PostgreSQL on its own machine and no port forward, the same code would go further; we didn't resize the VM to check, since it's the one we develop on.

The same 50 users with 30 database connections instead of 10 (`SPRING_DATASOURCE_HIKARI_MAXIMUMPOOLSIZE=30`):

| Build | Connections | Runs | Average | Median | 95th percentile | Throughput | Errors | Colima's VM, busy |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Before | 10 | 3 | 3,245 ms | 3,277 ms | 3,384 ms | 15.2/s | 0% | 1.80 |
| Before | 30 | 1 | 2,992 ms | 3,022 ms | 3,426 ms | 16.6/s | 0% | 1.98 |
| After | 10 | 3 | 437 ms | 443 ms | 485 ms | 112.7/s | 0% | 1.96 |
| After | 30 | 3 | 465 ms | 471 ms | 547 ms | 106.5/s | 0% | 2.00 |

30 connections gave the build before the fix a little more throughput (16.6 searches a second against 15.2), because its VM still had a little room with 10. After the fix the VM is already full with 10, so 30 only put more queries in line for the same 2 CPUs, and it got a little slower.

### Mixed use

The mixed-use test had 4 Staff, 20 Teachers and 100 Students, running for 300 s on both builds and logging in over the first 30 s:

| Request | Before: requests | Before: average | Before: median / 95th | Before: 99th | After: requests | After: average | After: median / 95th | After: 99th |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Log in | 124 | 88 ms | 91 / 95 ms | 100 ms | 124 | 88 ms | 90 / 96 ms | 97 ms |
| Staff: directory search | 280 | 485 ms | 476 / 595 ms | 644 ms | 297 | 42 ms | 40 / 54 ms | 60 ms |
| Staff: unread count | 280 | 1.6 ms | 2 / 2 ms | 3.0 ms | 297 | 1.7 ms | 2 / 3 ms | 4.0 ms |
| Teacher: an edition's students | 1,417 | 284 ms | 276 / 380 ms | 434 ms | 1,421 | 276 ms | 270 / 359 ms | 398 ms |
| Teacher: grade sheet | 1,415 | 19 ms | 17 / 27 ms | 35 ms | 1,421 | 18 ms | 17 / 26 ms | 32 ms |
| Teacher: unread count | 1,415 | 1.7 ms | 2 / 3 ms | 4.0 ms | 1,421 | 1.6 ms | 1 / 2 ms | 4.0 ms |
| Student: who they are | 7,582 | 3.5 ms | 3 / 5 ms | 7.0 ms | 7,568 | 3.5 ms | 3 / 5 ms | 7.0 ms |
| Student: subjects | 7,581 | 4.8 ms | 5 / 7 ms | 9.0 ms | 7,567 | 4.8 ms | 5 / 7 ms | 9.0 ms |
| Student: grades | 7,581 | 8.5 ms | 8 / 12 ms | 14 ms | 7,566 | 8.4 ms | 8 / 12 ms | 15 ms |
| Student: chats | 7,581 | 14 ms | 13 / 19 ms | 25 ms | 7,566 | 13 ms | 13 / 19 ms | 24 ms |
| Student: unread count | 7,581 | 3.7 ms | 3 / 5 ms | 7.0 ms | 7,565 | 3.7 ms | 3 / 5 ms | 7.0 ms |
| Every request | 42,981 | 19 ms | 5 / 22 ms | 348 ms | 42,957 | 16 ms | 5 / 21 ms | 295 ms |
| Throughput, every request | 143.2/s | | | | 143.2/s | | | |
| Errors | 0% | | | | 0% | | | |

All 124 users logged in on both builds, and nothing failed in 85,938 requests. The throughput is the same on both, 143.2 a second, because it's set by the 2 to 5 s pauses between pages. The directory search went from 476 to 40 ms at the median and from 595 to 54 ms at the 95th percentile, and every other page stayed about where it was, since the fix didn't touch them. With 124 people using the app, Colima's VM was busy 0.96 of its 2 CPUs before the fix and 0.84 after, and the backend used half a core, so real use at this size is far from the ceiling.

### A spike

The mixed plan for 8 minutes and, at 3:00, 150 more Staff logging in over 30 s and then all searching at once, 15 times each: a burst of 2,250 searches on top of the 124 users already using the app. After the fix only.

```bash
jmeter -n -t mixed.jmx -Jstaff=4 -Jteachers=20 -Jstudents=100 -Jrampup=30 -Jduration=480 -l spike-mixed.jtl &
sleep 180
jmeter -n -t student-directory.jmx -Jusers=150 -Jrampup=30 -Jloops=15 -l spike-burst.jtl
```

The mixed users' requests, split by when they started:

| Request | Before the burst, median / 95th | During it (23 s), median / 95th | After it, median / 95th |
| --- | --- | --- | --- |
| Every request | 5 / 20 ms | 1,986 / 3,125 ms | 5 / 21 ms |
| Staff: directory | 39 / 53 ms | 1,427 / 1,740 ms | 40 / 53 ms |
| Teacher: an edition's students | 268 / 351 ms | 3,625 / 4,026 ms | 268 / 353 ms |
| Teacher: grade sheet | 17 / 26 ms | 3,118 / 3,470 ms | 17 / 26 ms |
| Student: who they are | 3 / 5 ms | 1,354 / 1,679 ms | 3 / 5 ms |
| Student: grades | 8 / 12 ms | 2,073 / 2,363 ms | 8 / 12 ms |
| Student: chats | 13 / 18 ms | 2,008 / 2,344 ms | 13 / 19 ms |
| Student: unread count | 3 / 5 ms | 1,852 / 2,108 ms | 3 / 5 ms |
| Requests | 23,832 requests, 158.6/s, 0% errors | 1,153 requests, 49.4/s, 0% errors | 37,731 requests, 159.1/s, 0% errors |

The burst itself took 23 s: 2,250 searches at 97 a second, 1,479 ms on average, no errors. While it lasted every page slowed to between 1.4 and 3.6 s, even the unread count that normally takes 3 ms. Every request needs one of the same 10 database connections, and 150 searches were queued for them; with 274 users at once, some requests also waited for one of Tomcat's 200 threads. The moment the burst ended every page was back to its usual time, and nothing failed before, during or after. Nothing broke and nothing was left behind, but for those 23 s everyone waited behind one expensive endpoint.

### Thirty minutes of mixed use

The mixed plan for 30 minutes on the fixed build, started fresh, to see whether anything creeps up with time: the response times, the memory, the errors.

```bash
jmeter -n -t mixed.jmx -Jstaff=4 -Jteachers=20 -Jstudents=100 -Jrampup=30 -Jduration=1800 -l soak.jtl -e -o soak-report
```

282,164 requests at 156.8 a second and no errors: 16 ms on average, 5 ms at the median, 20 ms at the 95th percentile and 286 ms at the 99th. In 5-minute slices, after the 30 s of logins:

| Minutes | Requests | Average | Median | 95th percentile | Throughput | Errors | Directory median | Directory 95th | Teacher's students median | Heap, lowest | Backend memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.5 to 5.5 | 47,581 | 16 ms | 5.0 ms | 21 ms | 158.7/s | 0% | 40 ms | 56 ms | 267 ms | 80 MB | 509 MB |
| 5.5 to 10.5 | 47,865 | 16 ms | 5.0 ms | 20 ms | 159.5/s | 0% | 40 ms | 51 ms | 264 ms | 81 MB | 498 MB |
| 10.5 to 15.5 | 47,743 | 16 ms | 5.0 ms | 20 ms | 159.1/s | 0% | 40 ms | 53 ms | 267 ms | 78 MB | 498 MB |
| 15.5 to 20.5 | 47,781 | 16 ms | 5.0 ms | 20 ms | 159.3/s | 0% | 39 ms | 53 ms | 266 ms | 84 MB | 499 MB |
| 20.5 to 25.5 | 47,980 | 16 ms | 5.0 ms | 20 ms | 159.9/s | 0% | 40 ms | 53 ms | 263 ms | 92 MB | 499 MB |
| 25.5 to 30.0 | 42,935 | 16 ms | 5.0 ms | 20 ms | 159.0/s | 0% | 39 ms | 53 ms | 264 ms | 91 MB | 500 MB |

Nothing moved in half an hour. Every slice has the same times and throughput, the directory stays at 40 ms and the teacher's list at about 265 ms. The JVM never needed a full garbage collection: it did 863 young ones, and all its collection pauses together took 0.86 s. "Heap, lowest" is the least heap in use in each slice, read every 10 s with `jstat`, which is about what's still alive after a collection. It stayed between 78 and 92 MB, a little higher in the last ten minutes, and the backend's memory stayed at about 500 MB. Half an hour is too short to rule out a slow leak, though; a run of a few hours would be the next one.

### `spring-boot:run` or `java -jar`

The main 6 December test runs, like the runs on 20 November, started the backend with `spring-boot:run`, whose JVM stops at the JIT's first compiler (`-XX:TieredStopAtLevel=1`). A server would run the JAR, with both compilers. We also measured the same scenarios with `java -jar target/studymatch-1.0.0.jar` on the same data:

| Build | Started with | Baseline average | 50 users: average | 50 users: throughput | 150 users: average | 150 users: throughput | Backend at 50 users |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Before | `spring-boot:run` | 383 ms | 3,245 ms | 15.2/s | 9,273 ms | 15.2/s | 0.78 cores |
| Before | `java -jar` | 353 ms | 3,177 ms | 15.5/s | not run | not run | 0.52 cores |
| After | `spring-boot:run` | 37 ms | 437 ms | 112.7/s | 1,253 ms | 112.2/s | 1.22 cores |
| After | `java -jar` | 33 ms | 427 ms | 115.4/s | 1,228 ms | 114.2/s | 0.56 cores |

With both compilers a search on its own takes 8% less before the fix and 13% less after it, and after the fix the backend does the same work with less than half the CPU. The throughput only moves by about 2%, though, because the backend was never what limited it; the VM PostgreSQL runs in is. In mixed use the jar's directory took 34 ms at the median and 48 ms at the 95th percentile (40 and 54 with `spring-boot:run`), an edition's students 249 and 337 ms (270 and 359), and the backend used a quarter of a core instead of half. `spring-boot:run` makes the backend look busier than it is, and none of the conclusions above change with the jar.

### Against the worksheet's rule

Worksheet 8 decides whether a build can ship with an example rule: 95% of requests within 800 ms and fewer than 1% errors. It isn't a requirement of ours, but it's a fair yardstick. Every run here had 0% errors, so the 95th percentile decides:

| Run | Before the fix | After the fix |
| --- | --- | --- |
| 1 user | 396 ms, passes | 41 ms, passes |
| 10 users searching nonstop | 708 ms, passes | 108 ms, passes |
| 25 users | 1,913 ms, fails | 258 ms, passes |
| 50 users | 3,384 ms, fails | 485 ms, passes |
| 100 users | 6,748 ms, fails | 936 ms, fails |
| 150 users | 10,017 ms, fails | 1,404 ms, fails |
| Mixed use, slowest page | 595 ms (the directory), passes | 359 ms (an edition's students), passes |
| During the spike, every request | not run | 3,125 ms, fails |
| 30 minutes of mixed use, slowest page | not run | 358 ms (an edition's students), passes |

Under the mixed-use workload, both builds pass, with the fixed build leaving more room. With Staff searching back to back, the fix moved the point where the endpoint fails from between 10 and 25 users to between 50 and 100. A burst like the spike still breaches the worksheet's threshold for as long as it lasts.

### What's left

- 47 of the 59 statements behind a login and a search still load something for one student at a time: the store items they wear, their personality profile and their degree. Loading each of those for the whole page at once would leave about 15.
- The teacher's list of an edition's students (`GET /subject-editions/{id}/students`) is the slowest page in mixed use, 276 ms at the median before the fix and 270 ms after, since the fix didn't touch it. It's the next one to measure the same way.
- One expensive endpoint can hold every database connection, as the spike showed. A cap on how many directory searches run at once would keep the rest of the app quick during a burst.
- On this machine the ceiling is Colima's 2 CPUs. The next stress run worth doing is with a bigger VM, or with PostgreSQL on a machine of its own.

## Costs we know about but haven't measured

The chat list loads each group chat whole, picture included, only to say whether it has one. A picture can be about 1.3 MB of base64, the same as a profile photo on `Student`. Opening or closing the app also loads the members of each of the user's chats one query at a time, to tell them about the online status. A group chat also sends each message, edit, delete and typing frame once per member, up to 20 times, where a DM sends it once to the topic. That's the price of a removed member's open tab not hearing what's sent after they're out. None of this is a problem at our size. If the first two become one, the fix is a query that returns only whether the picture is there, and one that fetches all the members at once.
