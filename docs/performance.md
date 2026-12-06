# Performance

We load tested StudyMatch with Apache JMeter twice. On 20 November we tested one endpoint, Staff searching the student directory, on the demo data of the time. On 6 December we ran it again on a database the size of a full year, found why it had become slow, fixed it, and measured again; we also ran a stress ramp and a plan with Staff, Teachers and Students using the app at once.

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

Only against our own machine: the backend on `127.0.0.1:8080` (`./mvnw spring-boot:run`), PostgreSQL 17 in Docker, and JMeter on the same machine.

- MacBook with an Apple M4 Pro (12 cores), 24 GB of memory, macOS 26.5.2
- Docker Desktop's VM, where PostgreSQL runs, has 2 CPUs and 2 GB
- Java 21.0.11, JMeter 5.6.3, Spring Boot defaults (200 Tomcat threads, 10 database connections)

On 6 December every run used a database of its own, `studymatch_load_demo`, with only `data.sql` in it, so the dev database wasn't touched and every run started from the same data. `performance/load-db.sh` creates it if it isn't there and starts the backend on it, and `--reset` drops it first to start from `data.sql` again. The name is fixed in the script, so it can't drop any other database. `data.sql` is already a full year, so there's nothing else to load. Before each set of runs we did a warm-up of 50 requests that isn't counted, because the first requests after starting the backend are slower while Java compiles the code.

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

By 6 December `data.sql` had grown into a full year: 2,537 students with 20.7 enrolments each on average, 14,124 lessons and about 23,000 absences. "a" matches 2,448 students, so every search returns a full page of 20.

### Baseline and load, before the fix

| | Baseline, 20 Nov | Baseline, 6 Dec | Load, 20 Nov | Load, 6 Dec |
| --- | --- | --- | --- | --- |
| Users | 1 | 1 | 50 | 50, all logged in |
| Searches | 50 | 50 | 10,000 | 2,000 |
| Average | 25.7 ms | 376 ms | 135.8 ms | 3,347 ms |
| Median | 25 ms | 370 ms | 148 ms | 3,362 ms |
| 95th percentile | 31.4 ms | 404 ms | 188 ms | 3,558 ms |
| Throughput | 38.4 requests/s | 2.7 requests/s | 274.7 requests/s | 14.7 requests/s |
| Errors | 0% | 0% | 0% | 0% |

One search took 15 times as long as in November, and with 50 users the backend answered 15 searches a second instead of 275. 40 searches per user instead of 200 kept the run to about 2 minutes; with 49 users active on average, every user was searching for the whole run, which is what the 200 were for in November.

### The stress ramp, before the fix

The same search with more and more users, every one logged in before the searches start:

| Users | Searches | Average | Median | 95th percentile | Throughput | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 50 | 376 ms | 370 ms | 404 ms | 2.7/s | 0% |
| 10 | 600 | 687 ms | 687 ms | 754 ms | 14.4/s | 0% |
| 25 | 750 | 1,687 ms | 1,696 ms | 1,944 ms | 14.6/s | 0% |
| 50 | 2,000 | 3,347 ms | 3,362 ms | 3,558 ms | 14.7/s | 0% |
| 100 | 1,000 | 6,501 ms | 6,778 ms | 7,068 ms | 14.6/s | 0% |
| 150 | 1,200 | 9,275 ms | 9,790 ms | 10,089 ms | 15.2/s | 0% |

Throughput stops growing at 10 users, about 14.5 searches a second, and stays there up to 150. From then on every extra user only adds waiting: the time grows in proportion to the users (50 users at 14.7 a second is 3.4 s each, which is what the run measured). Nothing failed even at 150, so the backend doesn't break under load, it queues.

### Where the time went

The bottleneck was the number of SQL statements behind a search: 1,331 for one login and one search, all sent one after another to PostgreSQL. Three measurements show it.

**The queries.** With `log_statement = 'all'` on the load database, one login and one search ran 1,331 SQL statements. For a page of 20 students: 420 counts of a class's lessons, 420 counts of an enrolment's absences, 396 loads of a class section and 40 loads of a student's enrolments; the rest load each student's profile, degree and the store items they wear. The attendance and the average were worked out per student, and inside that per enrolment, about 21 each, with a query or two every time. At about 0.28 ms a round trip to PostgreSQL in Docker, 1,331 of them is the 370 ms the baseline measured.

**The CPU.** During the 50-user run the Java process used about 0.75 of a core and PostgreSQL about one of the VM's 2. At 14.7 searches a second the database was answering about 19,000 small queries a second, and that's where the requests waited.

**The connection pool.** The same 50-user run with 30 connections instead of 10 (`SPRING_DATASOURCE_HIKARI_MAXIMUMPOOLSIZE=30`) answered 15.9 searches a second with an average of 3,124 ms, against 14.7 and 3,347 with 10. Three times the connections gave the same throughput, because each connection was busy sending its search's statements; more of them only meant more requests waiting at the database at once.

### The fix

Generate Groups already worked out the attendance of a whole class in three selects (`EnrolmentService.getGroupingEvidence`): every enrolment with its class, the lessons per class, and the unjustified absences per enrolment. The student list now does the same for the page (#718): `EnrolmentService.getAttendanceRates` gives the attendance of every student on the page from those three selects, and `getAverageGrades` the averages from one more. The rules are the ones `getAttendanceRate` uses for one student: lessons that have started, absences that aren't justified and are in the student's current class, nothing for a student with an active statute (GR7), and nothing before the first lesson. `ViewStudentsIntegrationTest` has a new test with several students on one page, a justified absence and a statute, and the existing ones, including attendance after a class change, pass unchanged.

### After the fix

The same plans, on the same database and machine, with the fix:

| | Before | After |
| --- | --- | --- |
| SQL statements for one login and search | 1,331 | 59 |
| Baseline (1 user): average | 376 ms | 39 ms |
| Baseline: median | 370 ms | 39 ms |
| Baseline: 95th percentile | 404 ms | 41 ms |
| Baseline: throughput | 2.7/s | 25.4/s |
| Load (50 users): average | 3,347 ms | 434 ms |
| Load: median | 3,362 ms | 438 ms |
| Load: 95th percentile | 3,558 ms | 481 ms |
| Load: throughput | 14.7/s | 113.5/s |
| 10 users: average and throughput | 687 ms, 14.4/s | 88 ms, 111.5/s |
| 150 users: average and throughput | 9,275 ms, 15.2/s | 1,246 ms, 112.9/s |
| Errors | 0% | 0% |

One search is about 10 times faster, and the backend now answers about 8 times as many searches a second under load. The ceiling moved from about 15 to about 113 searches a second: 10 users already reach it, and 150 users wait 1.2 s each instead of 9.3 s.

### Mixed use

4 Staff, 20 Teachers and 100 Students, each with their own account, logging in over 30 seconds and then using the app for the rest of the run:

| | Before the fix | After the fix |
| --- | --- | --- |
| Run | 210 s, 28,656 requests | 150 s, 19,252 requests |
| Throughput, every request | 136.3/s | 128.3/s |
| Errors | 0% | 0% |
| Staff: directory search, median / 95th | 484 / 627 ms | 41 / 52 ms |
| Teacher: an edition's students, median / 95th | 277 / 408 ms | 278 / 380 ms |
| Teacher: grade sheet, median / 95th | 18 / 29 ms | 18 / 29 ms |
| Student: chats, median / 95th | 13 / 20 ms | 13 / 20 ms |
| Student: grades, median / 95th | 8 / 12 ms | 8 / 12 ms |
| Log in, median / 95th | 89 / 99 ms | 89 / 95 ms |

Every one of the 124 users logged in and nothing failed. The throughput is set by the pauses between pages, not by the backend, so it's about the same in both; what changed is the directory, ten times faster, while the pages the fix didn't touch stayed where they were. Students' pages answer in under 20 ms.

### What's left

The teacher's list of an edition's students (`GET /subject-editions/{id}/students`, median 278 ms) is now the slowest page in the mixed run. The fix didn't touch it, so it's the next one to measure the same way. The directory still loads each student's profile and degree one at a time (27 of the 1,331 statements before), but at 59 statements for a login and a search they're no longer what limits it.

## Costs we know about but haven't measured

The chat list loads each group chat whole, picture included, only to say whether it has one. A picture can be about 1.3 MB of base64, the same as a profile photo on `Student`. Opening or closing the app also loads the members of each of the user's chats one query at a time, to tell them about the online status. A group chat also sends each message, edit, delete and typing frame once per member, up to 20 times, where a DM sends it once to the topic. That's the price of a removed member's open tab not hearing what's sent after they're out. None of this is a problem at our size. If the first two become one, the fix is a query that returns only whether the picture is there, and one that fetches all the members at once.
