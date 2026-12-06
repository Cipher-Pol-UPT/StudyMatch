# Changelog

How StudyMatch changed from sprint to sprint. The details of each change are in its issue and pull request on GitHub.

## 1.0.0 (Sprint 3, 6 December 2026)

The release. Everything in the README's feature list works, for all four roles.

**Groups.** Teachers create assignments with a weight, a group size range and constraints, and Generate Groups splits the class by attendance and class, then forms groups that are balanced on grades and complementary on personality, with an explanation for each group. The algorithm is a hybrid bee colony, picked after comparing about 25 ([docs/group-matching.md](docs/group-matching.md)). Groups can be edited, exported as CSV or PDF, imported, and shared across subjects.

**Teaching and timetables.** Grades and final grades, attendance with justified absences, special statutes, evaluation and presentation sessions in rooms, teacher unavailability, and a timetable that Staff generate automatically, review and publish, with class moves that Staff accept or reject ([docs/scheduling.md](docs/scheduling.md)).

**Tutoring.** Students in the top 5% of a subject apply to tutor it, teachers approve or reject, tutors run StudyRooms with Google Meet links, students join and rate them, and tutors earn achievements with a PDF certificate anyone can verify.

**Communication.** Real-time DMs and group chats with mentions, replies, reactions, attachments, GIFs, stickers and search; notifications with preferences; a notes board on the home page; a helpdesk for every role and for people without an account.

**Students.** Grades, attendance and academic history, missions with coins and a daily store, and a 3D map of the campus that shows where the next class is.

**Quality.** 3,571 backend and 1,172 frontend tests, SonarQube and CodeQL on every pull request into `main`, OWASP ZAP scans as every role, a dependency and secret scan, and a JMeter load test. The load test found the student directory running 1,331 SQL statements for one login and one search on a full year of data; it now runs 59, and a search went from 376 ms to 39 ms (#718). SonarQube's scan of `main` has reliability, security and maintainability A with no open issues ([docs/quality.md](docs/quality.md), [docs/security.md](docs/security.md), [docs/performance.md](docs/performance.md)).

## Sprint 2 (tag `sprint-2`, 20 October 2026)

Profiles and the cold start. Students take the personality test and keep a profile; Staff register students, subjects, degrees and categories and see the student list; Admins create staff and teacher accounts; everyone can change and reset their password. Tutors can create a StudyRoom. The navbar, the main layout and the themes, the first demo data and the class diagram.

## Sprint 1 (October 2026)

The skeleton: the Spring Boot backend with the JPA models, repositories, Spring Security with sessions and CSRF, the React frontend with the first `studymatch-ui` components, and logging in.
