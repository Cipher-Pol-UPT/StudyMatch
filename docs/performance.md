# Performance

We load tested one endpoint with Apache JMeter: Staff searching the student directory. The plan is `performance/student-directory.jmx`. We ran it on 20 November and again on 6 December, with the same plan and settings; [6 December](#6-december-the-same-plan-on-a-full-year) has the second run and what changed.

## Why this endpoint

`GET /students/?search=a&page=0` is how Staff finds a student, and it does real work on every request. It filters students by name, sorts them, pages them (20 per page), and for each student on the page it works out the attendance and the average grade from their enrolments. So one request is several database queries, not one, and it's the kind of endpoint that slows down first.

On 20 November the demo data only had 13 students, and "a" matches 9 of them, so each answer has 9 rows (about 2.5 KB). With a real year's worth of students the page would be full at 20 rows, and each request would do roughly twice the per-student work, so these times are on the low side.

## How the plan works

Each virtual user logs in once and then repeats the search:

1. `GET /users/me` to get the `XSRF-TOKEN` cookie. It answers 401 because nobody is logged in yet, which is expected and not counted as an error.
2. `POST /users/login` as the demo staff account (`sofia.staff@studymatch.com`, `Demo1234`), with the token sent back in the `X-XSRF-TOKEN` header. The HTTP Cookie Manager keeps the session cookie after that.
3. `GET /students/?search=a&page=0`, as many times as `loops` says.

Every request has a Response Assertion on the status code (200, or 401 for the first one), so anything else counts as an error.

The number of users, the ramp-up and the loops are properties, so the same plan does both runs. It runs from the command line, without the GUI and without View Results Tree, which would use memory and skew the numbers:

```bash
cd performance
jmeter -n -t student-directory.jmx -Jusers=1 -Jrampup=1 -Jloops=50 -l baseline.jtl -e -o baseline-report
jmeter -n -t student-directory.jmx -Jusers=50 -Jrampup=10 -Jloops=200 -l load.jtl -e -o load-report
```

`-e -o` writes the HTML dashboard, which has the same numbers as the Aggregate Report. The `.jtl` files and reports aren't committed.

## Where it ran

Only against our own machine: the backend on `127.0.0.1:8080` (`./mvnw spring-boot:run`) with the demo data from `data.sql`, PostgreSQL in Docker, and JMeter on the same machine.

- MacBook with an Apple M4 Pro (12 cores), 24 GB of memory, macOS 26.5.2
- Java 21.0.11, JMeter 5.6.3, Spring Boot defaults (200 Tomcat threads, 10 database connections)
- 20 November 2026

Before the two runs we did a warm-up run of 50 requests that isn't counted. The first requests after starting the backend are slower while Java compiles the code, and that would have made the baseline look worse than it is.

## Results

Only the `GET /students/` requests, not the login.

| | Baseline | Load |
| --- | --- | --- |
| Users | 1 | 50 |
| Ramp-up | 1 s | 10 s |
| Requests per user | 50 | 200 |
| Requests in total | 50 | 10,000 |
| Average | 25.7 ms | 135.8 ms |
| Median | 25 ms | 148 ms |
| 95th percentile | 31.4 ms | 188 ms |
| Throughput | 38.4 requests/s | 274.7 requests/s |
| Errors | 0% | 0% |

In the load run, the users that were still running averaged 38 at a time, and all 50 at the peak. The run took 36.5 seconds.

## What changed and why

With one user, the time of a request is just the work the request does: about 26 ms. The throughput (38 per second) is the same number seen the other way round, since one user waits for each answer before sending the next.

With 50 users, the throughput went up about 7 times, to 275 per second, so the backend does handle more than one request at a time. It didn't go up 50 times, though, and the average time went from 26 ms to 136 ms (the 95th percentile from 31 to 188 ms). Somewhere the requests are queuing. The numbers agree with each other: 275 requests per second that take 0.136 s each means about 37 requests in the system at once, the same as the 38 active users JMeter counted. So at this point the backend is full, and each extra user adds waiting time instead of throughput. The requests that ran while all 50 users were active averaged 176 ms.

Our best guess for the queue is the database connections. Spring Boot gives us 10 by default, while Tomcat accepts up to 200 requests at a time, so with 50 users about 40 requests wait for a connection. Each request also holds its connection for several queries, because the attendance and average grade are worked out per student on the page. We haven't measured either of these separately, so they're the next things to look at: a bigger connection pool, or fetching the attendance and grades for the whole page in one query.

Even so, no request failed, and 95% of them answered in under 0.2 s with 50 users searching non-stop, which is far more than Staff will ever do at once.

## The first load run didn't count

Our first try at the load run used 20 requests per user instead of 200. Each user finished its 20 requests in about half a second, before most of the others had even started, so there were never more than 4 users at the same time and the numbers looked almost like the baseline. Checking how many users were active (the `allThreads` column in the `.jtl`) showed it. With 200 requests per user, every user is still running when the last one starts.

## 6 December: the same plan on a full year

By 6 December `data.sql` had grown into a full year: 2,537 students with 20.7 enrolments each on average, 14,124 lessons and about 23,000 absences. We ran the same plan with the same settings, on the same machine, against a database of its own (`studymatch_load_demo`, only `data.sql`), with the 50-request warm-up first.

| | Baseline, 20 Nov | Baseline, 6 Dec | Load, 20 Nov (50 users) | Load, 6 Dec (38 users) |
| --- | --- | --- | --- | --- |
| Students matching "a" | 9 | 2,448 | 9 | 2,448 |
| Successful requests | 50 | 50 | 10,000 | 7,600 |
| Average | 25.7 ms | 379 ms | 135.8 ms | 2,498 ms |
| Median | 25 ms | 379 ms | 148 ms | 2,530 ms |
| 95th percentile | 31.4 ms | 391 ms | 188 ms | 2,778 ms |
| Throughput | 38.4 requests/s | 2.6 requests/s | 274.7 requests/s | 14.9 requests/s |

One request now takes about 15 times as long. The load runs aren't like for like: in November all 50 users were logged in, and in December only 38 got in (below), so the December column is 38 users searching, not 50. With them the backend answered 15 a second, where 50 users got 275 in November. Every search returns a full page of 20 now, where it returned 9 before, and before it sorts and pages it counts and orders 2,448 matching students instead of 9. The attendance and average grade are still worked out per student on the page, from their enrolments, lessons and absences, so a page costs about twice the per-student work it did and each student's work grew with their 20 enrolments.

The load run's 2,400 failed requests aren't the backend giving up. All 50 users log in as the same Staff account at the same moment, and since #617 a login that is still being checked counts against the account's limit of 5. 12 of the 50 logins got 429 `TOO_MANY_LOGIN_ATTEMPTS`, so those users' 200 searches each got 401. That's the limiter doing its job; the 7,600 searches from the 38 users who got in all answered 200, and the table only counts those. A rerun should log each user in as a different Staff account.

### What we improved, and what we didn't

Since 20 November we made other heavy pages load in batches instead of one query per row: Generate Groups loads a whole edition's enrolments, lessons and absences in three selects, and the tutor application lists load every applicant's rank and ratings together (#659). We didn't do the same for the directory, and these numbers say it's the next one that needs it. The fix is the one the first run already pointed at: work out the attendance and average grade for the whole page in one or two queries, not per student.

This is an interim report. The stress run that adds users step by step, the same run with a bigger pool, a mixed plan with Teachers and Students, and a rerun with 50 users who all log in are still to do (#718), so where the backend runs out is still a guess, not a measurement.

## Costs we know about but haven't measured

The chat list loads each group chat whole, picture included, only to say whether it has one. A picture can be about 1.3 MB of base64, the same as a profile photo on `Student`. Opening or closing the app also loads the members of each of the user's chats one query at a time, to tell them about the online status. A group chat also sends each message, edit, delete and typing frame once per member, up to 20 times, where a DM sends it once to the topic. That's the price of a removed member's open tab not hearing what's sent after they're out. None of this is a problem at our size. If the first two become one, the fix is a query that returns only whether the picture is there, and one that fetches all the members at once.
