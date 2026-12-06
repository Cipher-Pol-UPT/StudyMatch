# Quality report

The Sprint 3 quality work in one page: the metrics from SonarQube Cloud, the metric we picked ourselves, where coverage is weak, and two improvements written up from problem to verification. The numbers are from `main` on 6 December 2026, after #722 was merged. The details behind them are in [testing.md](testing.md), [performance.md](performance.md) and [security.md](security.md), and the live analysis is on [SonarQube Cloud](https://sonarcloud.io/project/overview?id=Cipher-Pol-UPT_StudyMatch).

## Summary

| Metric | Result | Interpretation |
| --- | --- | --- |
| Line coverage | 97.5% (backend 98.5%, frontend 96.0%) | Almost every line runs in a test. The backend's integration tests go through the real HTTP, security and database path, so this coverage means the code ran the way it runs in production, not only that a unit test touched it. |
| Branch coverage | 91.0% (backend 94.1%, frontend 88.9%) | The frontend is lower because many branches are display cases (loading, empty, error states) that are cheap to miss. The rules that matter are higher, see [Weak spots](#weak-spots). |
| Cyclomatic complexity | 12,671 over 6,499 functions, about 2 per function | Most functions have one or two paths. Cognitive complexity is 5,740, under one per function. The most complex backend class, `GroupService`, is discussed [below](#the-most-complex-class). |
| Duplicated lines | 0.0% | Shared pieces live once: `studymatch-ui` on the frontend, `ModelTestData` and the helpers in the tests. Tests are left out of the analysis, see [testing.md](testing.md#sonarqube). |
| Maintainability issues | Rating A, technical debt ratio 0.0%, 0 code smells | There were 7 before #721: 4 `parseFloat`/`parseInt`, 2 trailing-slash regexes and one `tabIndex`. #721 fixed six and dismissed the `tabIndex` with a reason, and SonarQube's scan of `main` after it shows none. |
| Reliability | 0 bugs, rating A | It was C before #721 because of one bug: the username pattern could backtrack on a very long input. #721 made it possessive, and the scan of `main` after the merge shows reliability A and no open issue of any kind. |
| Security | 0 vulnerabilities, rating A, 100% of hotspots reviewed | Every hotspot was looked at and marked by whoever's PR added it. CodeQL found one alert in the same period, a [false positive](https://github.com/Cipher-Pol-UPT/StudyMatch/security/code-scanning/1) dismissed in #720. |
| Merged PRs with an approving review (team metric) | 329 of 330 (99.7%) | Nothing reaches `main` without a second person reading it, see below. |

## The most complex class

The most complex class in the backend is `GroupService`: cyclomatic complexity 199 (cognitive 124) over 703 lines. Only three frontend pages with a lot of screen states (the chat, StudyRooms, the chat layout) score higher.

It's complex because it holds everything a teacher does with groups: generate a draft, plan the pools and estimate the time, publish, discard, edit by hand, import and export as CSV or PDF, list a student's groups, and the group summary and analytics. Each of those checks the role and the edition, the state of the drafts and the published groups, and the errors it can refuse with, and those checks are the branches SonarQube counts.

We think it's acceptable as it is. The 199 is spread over 42 methods, under 5 each, and SonarQube has no open finding for a method that's too complex (its rule fires above 15 cognitive complexity in one method). The algorithm itself isn't in it: the search lives in `matching`, where the most complex class is `TrackedCost` at 70, the incremental cost, which is arithmetic over arrays and is checked against the full cost after every step in its tests. Splitting `GroupService` by use case would make each file smaller, but it would break our rule of one service per entity ([conventions.md](conventions.md)), so we keep it and watch it: if a method in it gets past SonarQube's threshold, that method gets split.

## The team-selected metric

We picked **the share of merged pull requests that had an approving review**. Coverage says the code ran in a test; it doesn't say anyone checked the test asserts the right thing, or that the change does what the issue asked. A review does, and on this project a lot of what reviews caught never shows up in a metric: a rule checked in the frontend but not the backend, a missing role check, a query per row in a list, a translation missing in one language.

It's also the metric our process is built around. `main` needs one approval and both Sonar checks before a merge ([contributing.md](contributing.md)), so the number shows whether that rule held in practice. It did for 329 of 330 merged PRs. The one without an approval is #84, merged on 10 October, in the project's first weeks.

## Raising coverage

Coverage didn't get this high by itself. #640 went looking for what wasn't tested and #646 added the tests: the CSV template downloads, a row refused at import, a failed import keeping its preview, notifications failing to load and coming back, a search number past `Long.MAX_VALUE`, and more. Measured before and after:

| | Before | After |
| --- | --- | --- |
| Backend (SonarQube, `main` then the PR) | 97.1% | 97.3% |
| Frontend (`vitest --coverage`, counted the way SonarQube does) | 91.95% | 92.16% |

The frontend numbers come from Vitest because SonarQube only reports the folders a PR changes, and #646 changed no frontend source. They're comparable with each other, not with SonarQube's own frontend number.

## Weak spots

The code the brief names is well covered: the personality profile and `validation` at 100% of lines and branches, group matching (`matching`) at 98.5% and 95.9%, `GroupService` at 99.4% and 96.5%, `EnrolmentService` (attendance, averages, cold start) at 99.6% and 98.9%, and `StudentService` at 98.6% and 95.2%.

The one file of real logic with no coverage is `MissionBookingJob`, which runs every 30 seconds to credit study-room bookings to the missions. Its work is done by the mission service, which has tests, but the job's own loop isn't. It's short, and a test that calls it once would close the gap. The other uncovered files have no logic: `main.tsx`, a placeholder page, and two files of types.

## Improvement 1: design, polymorphism and encapsulation in the models

**Problem.** Going through the models with the OOP and SOLID material (#193), two things stood out. `User.checkCanBeBlocked()` checked `getRole() == Role.ADMIN`, so the base class knew about one of its subclasses and every new kind of user would mean editing it. And `User.setAccountStatus()` was public, so any code could set an account to `BLOCKED` without the checks in `block()`, an Admin included.

**Evidence.** The role check in the base class goes against the open/closed principle; `requiresPersonalityTest()` already did the same thing the right way, with an override. `setAccountStatus()` had 8 callers, all of them tests, so nothing in the app needed the back door.

**Modification.** `User` has a `protected boolean canBeBlocked()` that returns `true`, `Admin` overrides it to return `false`, and `checkCanBeBlocked()` calls it. `setAccountStatus()` is gone, and the tests that used it call `block()` like the app does. Grades also refuse values outside 0 to 20 in the model now, not only in the DTO (commit 246ab278).

**Verification.** The whole test suite ran again in CI and passed before the merge, and the SonarQube quality gate passed on the changed code, with the maintainability rating still A.

## Improvement 2: reliability, the SonarQube findings

**Problem.** SonarQube rated `main`'s reliability C because of one bug, with 7 code smells next to it (#721).

**Evidence.** The bug (java:S5998) is the username pattern in `CreateAccountRequestDTO`, `[a-z0-9]+(\.[a-z0-9]+)*`: a repeated group that a long enough input can make the regex engine backtrack through, which can overflow the stack. The smells were two trailing-slash regexes with the same kind of backtracking (S8786), four global `parseFloat`/`parseInt` calls (S7773) and `tabIndex` on the image cropper's frame (S6845).

**Modification.** The pattern's quantifiers are possessive, so the engine never backtracks into them. A dot is never part of `[a-z0-9]`, so the same usernames pass and fail as before. The trailing slashes are trimmed with a loop, and the parses use `Number.parseFloat` and `Number.parseInt`. The cropper's `tabIndex` stays: the frame is `role="application"` and moved with the arrow keys, so it has to take focus. It's dismissed on SonarQube as a false positive with that reason.

**Verification.** `CreateAccountRequestDTOTest` (19 tests) and `CreateAccountIntegrationTest` (9) pass unchanged, and so do the 1,172 frontend tests. SonarQube's scan of `main` after #721 was merged (#722) shows reliability A, 0 bugs, 0 code smells and no open issues.

## Performance, from the load test

The JMeter load test of the student directory ran on 20 November and again on 6 December, with a stress ramp, a bigger connection pool and a mixed plan with Staff, Teachers and Students ([performance.md](performance.md)). With the demo data grown to a full year, one search took 376 ms and 50 users got 14.7 searches a second. The bottleneck was 1,331 SQL statements for one login and one search, attendance and averages worked out per student and per enrolment. #718 works out the whole page in a few selects: a login and a search now run 59 and takes 39 ms, 50 users get 113.5 searches a second, and the directory's median in the mixed run went from 484 ms to 41 ms, with no errors before or after. That's a third improvement, Problem > Evidence > Modification > Verification, written up in full there.

## The ISO/IEC 25010 characteristics

| Characteristic | Where we check it |
| --- | --- |
| Functional suitability | 3,571 backend tests, most of them one use case each through MockMvc, and 1,172 frontend tests ([testing.md](testing.md)) |
| Performance efficiency | the JMeter load test ([performance.md](performance.md)) |
| Security | OWASP ZAP for every role, manual tests, CodeQL, dependency and secret scans ([security.md](security.md)) |
| Maintainability | SonarQube's maintainability, duplication and complexity on every PR, and the conventions in [conventions.md](conventions.md) |
