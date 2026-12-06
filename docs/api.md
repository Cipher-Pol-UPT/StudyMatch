# API

This is the map of the backend's endpoints. The details (request and response bodies, every error code per endpoint) are in Swagger UI at http://localhost:8080/swagger-ui.html while the backend is running, and the raw OpenAPI JSON is at `/v3/api-docs`.

The backend runs on `http://localhost:8080`; the frontend calls the same paths with `/api` in front. Every endpoint needs a login except the first three under Users, the certificate a QR code opens and the `/support/` ones under Tickets. Requests that change something (POST, PUT, PATCH, DELETE) need the `X-XSRF-TOKEN` header, see [architecture.md](architecture.md#csrf).

Errors always come back as `{ "code": ..., "params": ..., "fieldErrors": ... }` with the code's HTTP status, see [conventions.md](conventions.md#error-codes). Every upload (the CSV imports and chat attachments) is `FILE_TOO_LARGE` over 51 MB, and `INVALID_FILE` when the body isn't multipart or doesn't arrive whole. A logged-in user who is blocked, hasn't changed their first password or hasn't taken this year's personality test gets 403 on almost everything, see [architecture.md](architecture.md#account-state).

"Logged in" in the tables means any role.

## Users

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| POST | `/users/login` | anyone | log in with the institutional email, starts the session. After 5 failed logins on an account in 15 minutes, or 20 from one IP, it's `TOO_MANY_LOGIN_ATTEMPTS` (429) with `retryAfter` in seconds and `minutes`, even with the right password, until the oldest failure is 15 minutes old. A successful login clears the account's count |
| POST | `/users/forgot-password` | anyone | email a reset code to the personal email (always 204) |
| POST | `/users/reset-password` | anyone | set a new password with the reset code |
| POST | `/users/logout` | logged in | end the session (204) |
| GET | `/users/me` | logged in | who's logged in, and whether they still have to change their password or take the personality test |
| PUT | `/users/change-password` | logged in | change your own password |
| GET | `/users/me/preferences` | Student, Teacher | your notification `categories` (only the ones your role gets, each with `on`), your `chatLevel`, and `studyRoomSuggestions` (null for a teacher). Everything on and `ALL` until you change it |
| PUT | `/users/me/preferences/notifications/{category}` | Student, Teacher | turn a category on or off with `{ "on": false }` (204). One your role doesn't get is `PREFERENCE_NOT_FOR_ROLE` |
| PUT | `/users/me/preferences/chat-level` | Student, Teacher | the level chats notify you at unless they have their own, `{ "level": "MENTIONS" }` (204) |
| PUT | `/users/me/preferences/study-room-suggestions` | Student | `{ "on": false }` (204), a teacher gets `PREFERENCE_NOT_FOR_ROLE` |
| GET | `/users/me/home` | Student | every card of your home in your order as `cards`, each `{ "card": "WEEK", "visible": true }`. Every card in the default order until you change it, and a card added later comes last |
| PUT | `/users/me/home` | Student | save your home with the same `cards` (204). The ones left out go at the end and show, and the same card twice is `HOME_CARD_REPEATED` |
| GET | `/users/chat-contacts?search=&page=` | Student, Teacher | who you can message: Students and Teachers that aren't blocked, by name, institutional email or number, 20 per page, without yourself |
| POST | `/users/` | Admin | create a Staff or Teacher account |
| GET | `/users/` | Admin | search accounts of every role by name, institutional email or number, 20 per page, optionally by status |
| GET | `/users/{number}/block-impact` | Admin | what blocking would cancel, and a teacher's editions this year that need another teacher |
| PUT | `/users/{number}/block` | Admin | block an account with a reason, cancelling its upcoming StudyRooms and pending tutor applications |
| PUT | `/users/{number}/unblock` | Admin | unblock an account so it can log in again, what the block cancelled stays cancelled |

## Students

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/students/` | Staff | search students, 20 per page, filtered by name or number, degree, year and account status |
| GET | `/students/{number}` | Staff | a student's full record: profile, average grade, category levels, enrolments |
| PUT | `/students/{number}` | Staff | edit name, personal email, degree and curricular year |
| POST | `/students/` | Staff | register one student and email their credentials |
| POST | `/students/{number}/resend-credentials` | Staff | new one-time password by email, optionally to a corrected address |
| PUT | `/students/{number}/statute` | Staff | add a special statute (type and end date) or replace the current one |
| DELETE | `/students/{number}/statute` | Staff | end the student's statute |
| GET | `/students/import/template` | Staff | the empty CSV for importing students |
| POST | `/students/import/preview` | Staff | check a CSV row by row without saving anything |
| POST | `/students/import` | Staff | create the previewed rows |
| GET | `/students/me/profile` | Student | your own profile |
| PUT | `/students/me/profile` | Student | edit your banner, photo, about me, skills, interests and languages |
| PUT | `/students/me/profile/links` | Student | `{ links: { GITHUB: "...", WEBSITE: "https://...", SPOTIFY: "https://open.spotify.com/..." } }`, every link after the change: a platform left out, null or blank is removed, so the same call saves, changes and removes. The platforms are `INSTAGRAM`, `X`, `LINKEDIN`, `GITHUB`, `DISCORD`, `TIKTOK`, `YOUTUBE`, `TWITCH`, `FACEBOOK`, `REDDIT`, `STEAM`, `XBOX` and `PLAYSTATION` (a username each), `WEBSITE` (https only) and `SPOTIFY` (a track, artist, album or playlist). Answers with your profile. `INVALID_PROFILE_USERNAME` with the platform in `link`, `INVALID_WEBSITE`, `WEBSITE_NOT_HTTPS`, `INVALID_SPOTIFY_LINK`; one invalid link saves none. The rules per platform are in `docs/domain.md` |
| GET | `/students/me/groups` | Student | the published groups you're in, latest assignment first, with the subject, the assignment and its date, and each member's name and institutional email; blocked members still show, marked `blocked` (GR5) |
| GET | `/students/me/subjects` | Student | every edition you're or were enrolled in, newest year first, with the subject, year, your class, status and final grade; its `subjectEditionId` is what the subject's other calls take |
| GET | `/students/me/grades` | Student | your grades in every edition, newest year first: each assignment with its type, date, weight and your grade (null if not graded), the final grade and `weightsComplete` |
| GET | `/students/me/subjects/{editionId}/grades` | Student | one edition's entry of `me/grades`; one you were never in is `NOT_FOUND` |
| GET | `/students/me/record` | Student | your average grade, category levels and history (every final grade with its year and status) |
| GET | `/students/{number}/profile` | logged in | a student's profile, with the private part only for them, Staff and their teachers. `developer` is true on the app developers' own accounts (#545), for anyone who sees the profile. No endpoint changes it, `backend/scripts/developers.sql` sets it by hand on the live database. `wearing` has the store items they wear (#550), each kind's code. `links` is public, with only the links they filled in (an empty object without any) |
| GET | `/students/{number}/pfp` | logged in | just the profile photo, as an image for `<img src>` (cached for 5 minutes), 404 without one |
| POST | `/students/personality-test` | Student | send the 20 Mini-IPIP answers, once per academic year |

## Degrees, categories, subjects and academic years

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/degrees/`, `/degrees/{id}` | logged in | list degrees, or one |
| POST | `/degrees/` | Staff | register a degree |
| PUT | `/degrees/{id}` | Staff | rename a degree, its students and subjects stay linked |
| GET | `/categories/`, `/categories/{id}` | logged in | list categories, or one |
| POST | `/categories/` | Staff | register a category |
| PUT | `/categories/{id}` | Staff | rename a category, its subjects (and so the students' levels in it) stay linked |
| GET | `/subjects/`, `/subjects/{id}` | logged in | list subjects with their category, degrees and `weeklySessions`, or one |
| POST | `/subjects/` | Staff | register a subject and its first edition, with an optional weekly plan in `weeklySessions: [{ minutes, roomType }]`. A length other than 60, 90, 120, 150 or 180 is `INVALID_SESSION_LENGTH`, more than 5 sessions is `TOO_MANY_WEEKLY_SESSIONS` |
| PUT | `/subjects/{id}` | Staff | change name and ECTS (code and category stay), and optionally this year's edition's teachers, keeping at least one. Removing one who still teaches a class is `TEACHER_STILL_TEACHES_SECTION`, with those classes in `classSections`. `weeklySessions` replaces the plan, `[]` clears it and leaving it out keeps it, with the same errors as registering |
| POST | `/subjects/{id}/editions` | Staff | add an edition of an existing subject for another year |
| GET | `/subjects/{id}/editions/current` | Staff | the subject's edition this year with its teachers, to edit them |
| GET | `/academic-years/` | logged in | academic years, newest (the current one) first, each with its `semesters` (null for a year from before #334) |
| GET | `/academic-years/next` | Staff | the year Start Academic Year would create, and the current year's enrolments with no final grade |
| POST | `/academic-years/` | Staff | start the next academic year (the body repeats its `startYear` and has its `semesters`: `semester1Start`, `semester1End`, `semester2Start`, `semester2End`), everyone retakes the personality test. `SEMESTER_OUTSIDE_YEAR` for a date outside 1 September to 31 August (with `from` and `to`), `SEMESTER_ENDS_BEFORE_START` with the `semester`, `SEMESTERS_OVERLAP` when semester 2 doesn't start after semester 1 ends |
| PUT | `/academic-years/{startYear}/semesters` | Staff | change the current year's four dates, same rules as starting it. Upcoming lessons outside the new dates are deleted. An older year is `ACADEMIC_YEAR_NOT_CURRENT` |
| GET | `/academic-years/{startYear}/days-off` | logged in | the year's days without classes (#336), the earliest first: `id`, `firstDay`, `lastDay` (the same as `firstDay` for one day) and `reason` |
| POST | `/academic-years/{startYear}/days-off` | Staff | mark a day, or a range with `lastDay`, of the current year with a `reason` (up to 100 characters). `DAY_OFF_ENDS_BEFORE_START` if `lastDay` is before `firstDay`, `DAY_OFF_OUTSIDE_SEMESTERS` unless every day is in the same semester, `DAY_OFF_OVERLAPS` (409, with the `firstDay`, `lastDay` and `reason` of the one it falls on) if one of its days is already marked. The upcoming lessons on those days are deleted. An older year is `ACADEMIC_YEAR_NOT_CURRENT` |
| DELETE | `/academic-years/{startYear}/days-off/{id}` | Staff | give the days their classes back, 204. Their lessons come back when the schedule is published again. One that isn't in that year is `NOT_FOUND`, an older year `ACADEMIC_YEAR_NOT_CURRENT` |
| GET | `/teachers/` | Staff | every teacher, to pick an edition's teachers |
| GET | `/teachers/me/unavailability` | Teacher | the 30-minute slots you can't teach this academic year, each `{ day, start }` like `{ "day": "MONDAY", "start": "08:00" }`, by day and time. Empty means available all week |
| PUT | `/teachers/me/unavailability` | Teacher | replace those slots with `{ slots }`, an empty list clears them. Monday to Friday, starting 8:00 to 19:30 on the hour or half hour (`INVALID_SLOT` otherwise), `NO_CURRENT_ACADEMIC_YEAR` with no year registered |
| POST | `/teachers/me/unavailability/check` | Teacher | the published classes the slots in `{ slots }` you hadn't saved yet fall on, each `{ subjectEditionId, subjectCode, subject, classSection, semester, day, start, end }`, to confirm before saving. Nothing is saved. Saving opens a move request for each of them, and only new slots open one (#349) |
| GET | `/teachers/me/unavailability/classes` | Teacher | your published classes this academic year, in both semesters, in the same shape as the check, so the availability grid shows them while marking (#662). Empty without a published timetable |

## Subject editions

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/subject-editions/` | Teacher | the editions you teach |
| GET | `/subject-editions/current` | Staff | this year's editions, the ones open for enrolment |
| PUT | `/subject-editions/{id}/class-sections/{classSection}/teacher` | Staff | pick the teacher of a class this year, `{ teacherNumber }`, one of the edition's teachers (`TEACHER_NOT_IN_SUBJECT_EDITION` otherwise). Answers with the edition, whose `sectionTeachers` lists each class with its teacher or null |
| POST | `/subject-editions/{id}/enrolments` | Staff | enrol students by number in one class, with a result per student |
| PUT | `/subject-editions/{id}/enrolments/{studentNumber}/class-section` | Staff | move an enrolled student to another class of the edition, keeping their grades and absences |
| GET | `/subject-editions/enrolments/import/template` | Staff | the empty CSV for enrolments |
| GET | `/subject-editions/groups/import/template` | Teacher | the empty `groups.csv` for importing groups, with the export's four columns |
| POST | `/subject-editions/{id}/enrolments/import` | Staff | enrol the students in a CSV, with a result per row |
| GET | `/subject-editions/{id}/students` | Teacher of the edition | its students, with personality, category level and attendance. `attendance` is null for a special statute and before any lesson, `specialStatute` says which |
| GET | `/subject-editions/{id}/classmates` | Student enrolled in it | its students, you included, with only number, name and class; blocked accounts left out, `NOT_FOUND` if you're not enrolled |
| POST | `/subject-editions/{id}/assignments` | Teacher of the edition | add an assignment, with group sizes and separations for group work |
| GET | `/subject-editions/{id}/assignments/{assignmentId}` | Teacher of the edition | one assignment in the same shape as adding it, so with group work its sizes, `sameClass` and separations. The edit groups page warns with them |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}` | Teacher of the edition | change an assignment: the same body and checks as adding it, with the assignment itself left out of the name and the 100%. A new `grouping` replaces the old one with its separations, none makes it individual work. Once it has grades, groups or evaluation sessions it's `ASSIGNMENT_IN_USE` |
| DELETE | `/subject-editions/{id}/assignments/{assignmentId}` | Teacher of the edition | delete an assignment, 204. `ASSIGNMENT_IN_USE` the same way as changing it |
| GET | `/subject-editions/{id}/grades` | Teacher of the edition | the grade sheet; each assignment says whether it's group work (`groupWork`, it has a grouping rule) and whether it's in use (`inUse`, it has grades, groups or evaluation sessions, so changing or deleting it would be `ASSIGNMENT_IN_USE`) |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}/grades/{studentNumber}` | Teacher of the edition | give or change a grade; sets the final grade once everything's graded |
| GET | `/subject-editions/{id}/assignments/{assignmentId}/groups` | Teacher of the edition | a group assignment's groups, `draft` and `published` apart (both exist until a regeneration is confirmed, empty when there are none), each with its members by name, their class, `attendanceApplicable` (false with a statute, never its type) and `blocked`, the languages the group shares, and a `summary` of what made it: `level` and `attendance` as `{ lowest, highest }` (level is the average grade, attendance a %, students with a statute left out), and `personality` with the counts `lowAgreeableness`, `lowEmotionalStability`, `lowConscientiousness`, `highConscientiousness` and `extraverts`. Each is null with fewer than two members who have it, so none comes from a single student (exact counts can still say all or none of them have a flag). The flags are ranked against the edition like generating (see `docs/group-matching.md`). Generating, importing and editing return each group with its summary too |
| GET | `/subject-editions/{id}/assignments/{assignmentId}/groups/export?format=&language=` | Teacher of the edition | download the published groups: `format=CSV` is `groups.csv`, one row per student with `groupNumber,studentNumber,name,institutionalEmail` (the columns Import Groups reads), with a `'` in front of a name or email that starts like a spreadsheet formula (`=`, `+`, `-`, `@`, a tab or a carriage return), and `format=PDF` is `groups.pdf`, a table per group with its headings in `language` (`en`, `pt`, `es`, `fr` or `de`; English for omitted or unsupported values). Never the statute (GR7). No published groups is `NO_GROUPS_TO_EXPORT` |
| GET | `/subject-editions/{id}/assignments/{assignmentId}/groups/generation` | Teacher of the edition | about what generating will do, from the class sizes alone (no student's evidence is loaded): the students who can be grouped, how many groups, their optimal size and the most the matching algorithm searches (`searchMillis`, 0 when every class is a single group). The page's loader follows it |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/groups?replacePublished=` | Teacher of the edition | generate (or regenerate) a group assignment's groups as drafts and preview them; with published groups already, `replacePublished=true` is needed |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/groups/import?replacePublished=` | Teacher of the edition | import the groups of a CSV (`file`, multipart) as drafts and preview them (201), with `replacePublished=true` needed the same way as generating. Only `groupNumber` and `studentNumber` are read. Bad rows block the whole file: `GROUP_IMPORT_INVALID_ROWS` lists each one in `rows` as `{ row, number, reason }`, the reason being `INVALID`, `UNKNOWN_STUDENT` or `IN_TWO_GROUPS`. A file with nobody enrolled here is `GROUP_FILE_NOT_THIS_EDITION`. If no group from the file is kept and the students left can't form one either (say two students with groups of 3 to 4), it's `NOT_ENOUGH_STUDENTS_FOR_GROUPS`. The file can have up to 10,000 rows, so any export imports back. The preview has `imported` and `leftover` (how many students), `skipped` (rows with `NOT_ENROLLED` or `BLOCKED`), `placed` (leftover students put in a group that needed members) and `groups`, each with its `origin` (`IMPORTED` or `LEFTOVER`) and the group in the same shape as generating. Publishing and discarding work as after generating |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/groups/publish` | Teacher of the edition | publish the drafts, replacing the groups published before. The old groups' chats go with their messages, each new group gets a chat and its students get `CHAT_ADDED` |
| DELETE | `/subject-editions/{id}/assignments/{assignmentId}/groups/draft` | Teacher of the edition | discard the drafts, the published groups stay |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}/groups/draft` | Teacher of the edition | save the edited drafts. The body has every group after the edit, as `{ "groups": [{ "id", "members": [studentNumber] }] }`: a group left out is removed, `id: null` adds one, and the groups after a removed one move down a number. Sizes and constraints only warn on the page, but every enrolled student who isn't blocked has to be in exactly one group (`STUDENT_WITHOUT_GROUP` with their `numbers`, `STUDENT_IN_TWO_GROUPS`). A blocked student can only stay in or leave the group they were in, anywhere else is `BLOCKED_STUDENT_MOVED` with their `number` (GR5). No drafts is `NO_DRAFT_GROUPS` |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}/groups/published` | Teacher of the edition | the same for the published groups. A kept group stays the same group with the same chat, a new one is published straight away with a new chat, and a removed one's chat goes with its messages. A student who left a chat gets `CHAT_REMOVED` and one who joined gets `CHAT_ADDED`. The members of a group that moved down a number get `CHAT_EDITED` with the chat's new name. None published yet is `NO_PUBLISHED_GROUPS` |
| GET | `/subject-editions/{id}/assignments/{assignmentId}/sessions` | Teacher of the edition | the assignment's evaluation sessions by time, then room, each with its room, capacity, `started` and students (number, name, class), and `withoutSession`, the students who don't have one yet |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/sessions/check` | Teacher of the edition | the same body as saving, nothing is saved: the lessons the session overlaps, one row per student and lesson (number, name, subject, class, start, end). Only a warning (GR14) |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/sessions` | Teacher of the edition | `{ date, start, end, roomIds, classSections, groupIds, studentNumbers }`: a session per room at the same time, the students split across the rooms in student number order up to each one's capacity, 201 with the sessions. Its students get `EVALUATION_SESSION_SCHEDULED`. `ROOM_TAKEN`, `ROOM_TOO_SMALL`, `ROOM_INACTIVE`, `STUDENT_IN_TWO_SESSIONS`, `SESSION_IN_PAST`, `SESSION_ENDS_BEFORE_START`, `SESSION_WITHOUT_STUDENTS` (GR14). Outside Monday to Friday 8:00 to 20:00, or not on the hour or half hour, is `SESSION_OUTSIDE_HOURS`, and a time the teacher marked as unavailable is `TEACHER_UNAVAILABLE` with `day` and `start` |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/sessions/presentations/plan` | Teacher of the edition | `{ periods: [{ date, start, end }], roomId, minutes }`, nothing is saved: the periods cut into slots of `minutes`, each given to a published group in group number order, as `slots` (group id and number, start, end, students), `leftOver` (the group numbers that didn't fit) and `skipped` (slots lost to a clash or to a time the teacher marked as unavailable). A period outside Monday to Friday 8:00 to 20:00 is `SESSION_OUTSIDE_HOURS`, its slots can start at any minute. `ASSIGNMENT_NOT_GROUP_WORK`, `NO_PUBLISHED_GROUPS`, `ROOM_TOO_SMALL`, `ROOM_INACTIVE`, `SESSION_IN_PAST`, `SESSION_ENDS_BEFORE_START` |
| POST | `/subject-editions/{id}/assignments/{assignmentId}/sessions/presentations` | Teacher of the edition | `{ roomId, slots: [{ groupId, date, start, end }] }`: a session per group, 201 with the sessions by time. Each slot is checked like a session made by hand and one that fails saves none. A group twice is `GROUP_IN_TWO_SLOTS`. Its students get `EVALUATION_SESSION_SCHEDULED` |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}/sessions/{sessionId}` | Teacher of the edition | `{ date, start, end, roomId, studentNumbers }`, every student it has after the change, checked again like a new one. The hours and the teacher's availability are only checked again when the time changes. Who joins gets `EVALUATION_SESSION_SCHEDULED`, who leaves `EVALUATION_SESSION_CANCELLED`, and who stays `EVALUATION_SESSION_CHANGED` only when the time or room changed. Started is `SESSION_ALREADY_STARTED` |
| PUT | `/subject-editions/{id}/assignments/{assignmentId}/sessions/students/{studentNumber}` | Teacher of the edition | `{ sessionId }`: move the student to that session, or give one to a student who had none, and get the whole list back. A session left empty is deleted. The student is told |
| DELETE | `/subject-editions/{id}/assignments/{assignmentId}/sessions/{sessionId}` | Teacher of the edition | delete a session that hasn't started, 204. Its students get `EVALUATION_SESSION_CANCELLED` |
| GET | `/subject-editions/{id}/attendance/lessons?classSection=` | Staff | the class's lessons that started, newest first, with `startsAt`, `endsAt` and `room` (null for an extra lesson) and `recorded` |
| GET | `/subject-editions/{id}/attendance?classSection=&startsAt=` | Staff | one lesson's attendance sheet, with the saved record if there is one |
| PUT | `/subject-editions/{id}/attendance` | Staff | register or correct a lesson's absences (current year only) |
| DELETE | `/subject-editions/{id}/attendance?classSection=&startsAt=` | Staff | delete a lesson registered by mistake, with its absences (current year only). A published lesson stays and only loses its absences |

## Tutors and StudyRooms

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/tutors/me/subjects` | Student | the subjects you tutor |
| GET | `/tutors/me/applicable-subjects` | Student | the subjects you passed, with your grade, position and whether you can apply to tutor them |
| POST | `/tutor-applications/` | Student in the subject's top 5% | apply to tutor a subject, creating a Pending application |
| GET | `/tutor-applications/?subjectId=` | Teacher of the subject's current edition | the pending applications, oldest first, each with `subjectId`, the applicant's grade, rank (`position` out of `editionSize`, the students ranked in that edition), previous ratings and `status`. `decidedAt`, `decidedBy` and `rejectionReason` are null while pending. `finalGrade`, `position` and `editionSize` are the current ones, so an applicant whose grade was corrected to a fail since has them null |
| GET | `/tutor-applications/decided?subjectId=&status=&page=` | Teacher | the approved and rejected applications as a page of 20 (`content`, `page`, `size`, `totalElements`, `totalPages`), the newest decision first, with `decidedAt`, `decidedBy` (the teacher's name) and `rejectionReason`. `subjectId` is optional: without it, every subject you teach this year; with it, `NOT_FOUND` or `ACCESS_DENIED` like the pending list. `status=APPROVED` or `REJECTED` keeps one of the two, `PENDING`, `CANCELLED` or another value is `VALIDATION_FAILED`. `finalGrade`, `position` and `editionSize` are the current ones, not a copy from when it was decided |
| POST | `/tutor-applications/{id}/approve` | Teacher of the subject's current edition | approve the application, making the student the subject's tutor. `APPLICATION_ALREADY_DECIDED` (409) comes first, then `NOT_ELIGIBLE_FOR_TUTORING` (403) when a grade correction means the applicant is no longer in the top 5% |
| POST | `/tutor-applications/{id}/reject` | Teacher of the subject's current edition | reject the application, with an optional reason |
| POST | `/study-rooms/` | Student who tutors the subject | create a StudyRoom with a supplied Meet link or a link the server creates. Optional `open` defaults to `false`. Set it to `true` to admit students who can see the room and have passed the subject or aren't currently enrolled. A room starts and ends on one day between 8:00 and 23:00 (`STUDYROOM_OUTSIDE_HOURS`) and lasts at most 4 hours (`STUDYROOM_TOO_LONG`) |
| PUT | `/study-rooms/{id}` | the room's tutor | edit a StudyRoom before it starts, with the same time, overlap and capacity rules as creating. The subject is fixed. Omitting `open` keeps its saved value |
| GET | `/study-rooms/` | Student | active rooms you host or joined, plus active rooms for subjects in your degree through `DegreeSubject` or in your enrolment history. Sorted by start and filtered by subject, tutor, topic or date. Each room includes `open` |
| GET | `/study-rooms/meet-links` | Student | `{ "automatic": true }` when the server has the three Google variables and can try to create Meet links, `false` otherwise. Never calls Google, so `true` doesn't promise the next link works (#681) |
| GET | `/study-rooms/suggestions` | Student | up to three available rooms of subjects you're taking this year, the soonest first, ending within the next 42 days and fitting around your lessons, evaluation sessions and other StudyRooms. Returns `[]` when nothing fits |
| GET | `/study-rooms/{id}` | Student | one StudyRoom's description, tutor rating, `open` flag and `canJoin` under the same subject eligibility rule as Join |
| GET | `/study-rooms/{id}/participants` | the room's tutor | who joined, and whether they attended |
| POST | `/study-rooms/{id}/attendance` | the room's tutor | confirm who attended once the room ended, within 48 hours |
| POST | `/study-rooms/{id}/rating` | Student who attended | rate the tutor, 1 to 5 stars and an optional comment, once per room within 7 days |
| GET | `/ratings/pending` | Student | your attended StudyRooms with an open rating window and no rating yet, earliest deadline first |
| POST | `/study-rooms/{id}/join` | Student | join an available StudyRoom if you're enrolled in the current edition and haven't passed the subject, or if `open` is true and the subject is in your degree or enrolment history. Returns `NOT_ELIGIBLE_FOR_STUDYROOM` as HTTP 403 when that subject rule is not met |
| POST | `/study-rooms/{id}/leave` | Student who joined | leave a StudyRoom before it starts, freeing the place |
| POST | `/study-rooms/{id}/cancel` | the room's tutor | cancel a StudyRoom before it starts, with an optional reason |
| GET | `/students/{number}/ratings` | Anyone logged in | a tutor's ratings and comments, newest first, without who wrote them. Each has the subject's name and `subjectId`, like the profile's tutor badges, so subjects with the same name stay apart |

## Achievements

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/achievements/me` | Student | all four achievements, with the date and verification code of the ones you've earned |
| POST | `/achievements/certificate` | Student | the PDF certificate of the achievements chosen (one achievement, or a record with several). The request requires `language` to be `en`, `pt`, `es`, `fr` or `de`. An unsupported language returns `VALIDATION_FAILED` for `language` |
| GET | `/achievements/certificates/{code}` | Anyone, no login | what a certificate's QR code checks: who earned which achievements and when |

## Chats

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/chats/` | Student, Teacher | your chats, the one with the latest message first, each with its name, the other person in a DM, whether a group chat has a picture and when it last changed, the last message and how many you haven't read. `assignment` is true for a published group's chat, whose members can't be changed. A group chat nobody has written in yet has no last message and sits by when it was created |
| GET | `/chats/unread-count` | Student, Teacher | how many messages you haven't read across every chat, for the side menu |
| GET | `/chats/online` | Student, Teacher | the numbers of the people you share a chat with who have the app open, for the chat list's first load |
| GET | `/chats/{id}/messages?before=&after=` | member of the chat | open a chat: its 50 newest messages oldest first, or with `before` (the oldest message id on screen) the 50 before it, or with `after` (the newest on screen, after jumping to an old message) the 50 after it. Both together is `VALIDATION_FAILED`. `reactions` has the reactions to those messages, one per person and message. `hasMore` is false once the first message is in, and `hasNewer` once the latest is. Scrolling up, `hasNewer` is always true, and scrolling down so is `hasMore` |
| GET | `/chats/{id}/messages/search?text=&before=` | member of the chat | the chat's messages whose own text has that text (any capitals, accents count), newest first, 25 at a time. `before` is the oldest result's id, and `hasMore` says if there are more. Fewer than 2 characters, without the spaces around them, is `SEARCH_TOO_SHORT` |
| GET | `/chats/{id}/messages/{messageId}/around` | member of the chat | jump to a search result: that message with up to 25 on each side, in the same shape as a page of the chat. A message that's gone, in another chat or hidden from you is 404 |
| PUT | `/chats/{id}/read` | member of the chat | mark the chat as read up to now (204), when it opens and when a message arrives while it's on screen. Its `CHAT_MESSAGES` notification goes read with it |
| GET | `/chats/{id}/notification-level` | member of the chat | your `level` for the chat (`ALL`, `MENTIONS` or `NONE`), `followsDefault` when it's your chat level from the preferences because the chat has none of its own, and that chat level as `defaultLevel` |
| PUT | `/chats/{id}/notification-level` | member of the chat | change it with `{ "level": "MENTIONS" }` (204). No level goes back to following your chat level |
| GET | `/chats/direct/{number}` | Student, Teacher | your DM with that person, `chatId` is null until the first message creates it. With someone you blocked it's `blocked: true` and no `chatId`. Anyone the contact search wouldn't offer is 404 |
| POST | `/chats/{id}/messages` | member of the chat | send a text message (1 to 2000 characters in UTF-16 units, an emoji is usually 2), pushed to the members. With `replyToId` it answers a message of the same chat, and comes back with `replyTo` (its id, author and current text). `REPLIED_MESSAGE_NOT_FOUND` if that message is gone, in another chat or hidden from you. A GIF is `{ "gifId": "..." }` without text: its GIPHY id, up to 64 letters and digits. Messages, and the ones quoted in replies, have that `gifId`, null if they aren't a GIF. A sticker is `{ "sticker": "SANTA" }` without text, one of the `Sticker` enum's values (#214), and messages and quotes have that `sticker`, null if they aren't one. A sticker that doesn't exist is `VALIDATION_FAILED` naming the `sticker` field, and one the store sells (#550) that you didn't buy is `STICKER_NOT_OWNED`. Anything but exactly one of a text, a GIF or a sticker is `VALIDATION_FAILED`. In a group chat `mentions` takes the numbers of up to 20 members it mentions, and messages come back with `mentions` (number, name and role). Anyone who isn't a member, and yourself, is left out, a DM ignores them, and more than 20 is `VALIDATION_FAILED` |
| POST | `/chats/{id}/messages` as `multipart/form-data` | member of the chat | the same with 1 to 5 `files` of up to 10 MB each, and then `text` can be left out. `mentions` goes as one form field per number. Messages, and the ones quoted in replies, have `attachments` with each file's id, name, content type and size in bytes. More than 5 is `TOO_MANY_ATTACHMENTS`. A file can be refused with `ATTACHMENT_TOO_LARGE`, `ATTACHMENT_TYPE_NOT_ALLOWED` or `ATTACHMENT_CONTENT_MISMATCH` (empty, damaged or not what its name says), with its `name` and its `index` in the form, and then nothing is sent. A whole request over 51 MB is `FILE_TOO_LARGE` |
| GET | `/chats/{id}/messages/{messageId}/attachments/{attachmentId}` | member of the chat | a message's file, for `<img src>` or a download link. Images show in the page and anything else downloads. A message that's hidden from you is 404 |
| PUT | `/chats/{id}/messages/{messageId}` | the message's author | change its text (same rule as sending, and it can be empty if the message has attachments, otherwise that's `MESSAGE_EMPTY`), it gets `editedAt` and the open chat gets the new text. The same text again changes nothing. A GIF or a sticker is `MESSAGE_NOT_EDITABLE`, and someone else's message is `NOT_MESSAGE_AUTHOR` |
| DELETE | `/chats/{id}/messages/{messageId}` | the message's author | delete it for good, nothing is kept and the unread counts go down with it. Deleting the only message of a DM takes the chat off both lists. Someone else's message is `NOT_MESSAGE_AUTHOR` |
| PUT | `/chats/{id}/messages/{messageId}/reaction` | member of the chat | react to a message with `{ "emoji": "❤️" }`, replacing the one you had, pushed to the members who have the chat open. The same emoji again changes nothing. Anything but a single emoji is `INVALID_EMOJI`, and a message that's gone or hidden from you is 404 |
| DELETE | `/chats/{id}/messages/{messageId}/reaction` | member of the chat | take your reaction off (204), without one it changes nothing |
| POST | `/chats/direct/{number}/messages` | Student, Teacher | send a DM, the first one creates the chat. Both sending the first one at the same moment gives the second `DIRECT_CHAT_ALREADY_EXISTS`, and sending again works. To someone you blocked it's `UNBLOCK_TO_MESSAGE`; to someone who blocked you it looks sent but they never get it. It takes `replyToId`, `gifId` and the form with files too |
| POST | `/chats/groups` | Student, Teacher | create a group chat you own with a name (up to 50 characters), an optional picture and 2 to 19 other Students and Teachers, who are in straight away. It comes back as a chat list row (201) and is pushed to every member's list. Fewer people is `NOT_ENOUGH_GROUP_CHAT_MEMBERS`, more is `TOO_MANY_GROUP_CHAT_MEMBERS`, anyone the contact search wouldn't offer is 404, and anyone who blocked you is `CANNOT_ADD_TO_GROUP_CHAT` with their numbers |
| GET | `/chats/{id}/picture` | member of the chat | the group chat's picture as an image for `<img src>`, cached privately for 5 minutes. No picture, or a DM, is 404 |
| GET | `/chats/{id}/members` | member of the chat | who's in it, a group chat in the order they joined with the owner first |
| POST | `/chats/{id}/members` | member of the chat | add Students and Teachers to a group chat, any member can. They're in straight away and get it in their chat lists with the whole history, already read. Anyone already in is skipped, and the members come back. A chat you're not in is 404, and so is anyone the contact search wouldn't offer. A DM or an assignment group chat is `CHAT_MEMBERS_FIXED`, going past 20 is `TOO_MANY_GROUP_CHAT_MEMBERS`, and anyone who blocked you is `CANNOT_ADD_TO_GROUP_CHAT` |
| DELETE | `/chats/{id}/members/{number}` | the group chat's owner | remove someone, who loses the chat and its history straight away and gets `CHAT_REMOVED`. The members left come back. Someone who isn't in it changes nothing. A chat you're not in is 404, another member is `NOT_CHAT_OWNER`, yourself is `CANNOT_REMOVE_YOURSELF` and a DM or an assignment group chat is `CHAT_MEMBERS_FIXED` |
| POST | `/chats/{id}/leave` | member of the chat | leave a group chat (204), your other tabs get `CHAT_REMOVED`. The owner leaving makes whoever's been there longest the owner, and the last one leaving deletes the chat with its messages. A chat you're not in is 404 and a DM or an assignment group chat is `CHAT_MEMBERS_FIXED` |
| PUT | `/chats/{id}/name` | member of the chat | rename a group chat (204), any member can. The name is checked like when creating it, and every member's list gets `CHAT_EDITED`. A chat you're not in is 404, and so is a DM, which has no name of its own |
| PUT | `/chats/{id}/picture` | the group chat's owner | change a group chat's picture (204), `null` takes it off. It's checked like when creating it (`INVALID_GROUP_CHAT_PICTURE`), and every member's list gets `CHAT_EDITED`. Another member is `NOT_CHAT_OWNER`, and a chat you're not in or a DM is 404 |
| GET | `/blocks/` | Student, Teacher | the people you blocked, by name |
| PUT | `/blocks/{number}` | Student, Teacher | block a Student or Teacher's DMs (204, again changes nothing). They aren't told. Yourself is `CANNOT_BLOCK_YOURSELF` |
| DELETE | `/blocks/{number}` | Student, Teacher | unblock (204, someone not blocked changes nothing). The DM comes back without what they sent while blocked |

Every person a chat shows (the other person in a DM and in the chat list, members, message authors, mentions, reactions, typing and the contact search) comes as `{ number, name, role, developer }`, where `developer` marks the app developers' own accounts, whatever their role (#545).

The live part is the WebSocket at `/ws` (STOMP), open to logged-in Students and Teachers, where the browser subscribes to `/topic/chats/{id}` and `/user/queue/chats/{id}` for a chat it's in and `/user/queue/chats` for its chat list, and sends to `/app/chats/{id}/typing` while the user types. The CONNECT frame needs the `X-XSRF-TOKEN` header. How it works is in [architecture.md](architecture.md#live-updates).

## Notifications

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/notifications/?page=` | Logged in | your notifications, newest first, 20 per page. Each has a `type` and `params` to translate, `target` and `targetId` for the page it opens (null when there's none), `createdAt` and `read` |
| GET | `/notifications/unread-count` | Logged in | how many of your notifications you haven't read, for the navbar |
| PUT | `/notifications/{id}/read` | Logged in | mark one as read (204), again changes nothing. Someone else's is 404 |
| PUT | `/notifications/read` | Logged in | mark all yours as read (204) |

## Analytics

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/groups/analytics?academicYear=&subjectEditionId=&classSection=&groupId=` | Staff | a year's indicators (students, active subjects, average attendance), attendance per month, students by strongest Big Five trait and the published groups' balance, with what each filter offers. Every filter is optional, the year defaults to the current one |

## Missions and coins

These endpoints use the signed-in student's identity.

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/students/me/missions` | student | missions with `mission`, `cadence`, `goal`, `progress`, `coins`, `completedAt` and `resetsAt`. Times are ISO instants. `completedAt` is null until awarded and `resetsAt` is null for one-off missions |
| GET | `/students/me/coins` | student | `{ "balance": 0 }` for a new wallet. The balance is the sum of ledger entries |

Rewards are automatic. The API exposes progress and balance without client endpoints for claiming rewards, buying coins or transferring them. Store purchases use an internal debit operation tied to the purchase ID so retrying the same purchase cannot charge it twice.

## Store

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/store/` | Student | today's store (#550), the same for everyone and picked at random once a day: `items`, cheapest first, each with its `id`, `code`, `kind`, `price`, `stickers` (empty unless it's a sticker item) and whether you `owned` it, and `changesAt`, the next midnight in Lisbon |
| POST | `/store/{itemId}/purchase` | Student | buy an item from today's store, once. Answers 201 with the `item` (as in `me/items`) and the coins left in `balance`. `ITEM_NOT_IN_STORE` if it isn't in today's store, `ITEM_ALREADY_OWNED` if you have it, `NOT_ENOUGH_COINS` with your `balance` and its `price` if you can't pay, and then nothing is bought. One that doesn't exist is `NOT_FOUND` |
| GET | `/students/me/items` | Student | every item you bought, newest first, with its `id`, `code`, `kind`, `stickers`, whether you wear it (`worn`) and `boughtAt` |
| PUT | `/students/me/items/{itemId}/worn` | Student | wear an item you own in place of the one of its kind you had on. Answers what you wear now, each kind's code, like `{ "FRAME": "FRAME_NEON", "TITLE": "TITLE_NIGHT_OWL" }`. `ITEM_NOT_OWNED` if it isn't yours, `ITEM_NOT_WEARABLE` for a sticker item |
| DELETE | `/students/me/items/{itemId}/worn` | Student | take it off, nothing changes if you weren't wearing it. Answers what you wear now. `ITEM_NOT_OWNED` if it isn't yours |

What a student wears also comes as `wearing` on their profile (`GET /students/{number}/profile`) and on every name in a chat (the authors, members, mentions and the rest), empty for anyone who isn't a student.

## Notes

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/notes/` | anyone logged in | your sticky notes, oldest change first so the last one touched is on top |
| POST | `/notes/` | anyone logged in | add a note with `text` (up to 500 characters without the spaces around it, can be empty), `colour` (`YELLOW`, `PINK`, `BLUE`, `GREEN`) and `x`, `y` as percentages of the board, 0 to 100 (201). `NOTE_TOO_LONG`, `INVALID_NOTE_POSITION`, and `NOTE_LIMIT_REACHED` past 20 notes |
| PATCH | `/notes/{id}` | the note's owner | change its text, colour or position, only the fields sent change. Someone else's note is `NOT_FOUND`, like one that doesn't exist |
| DELETE | `/notes/{id}` | the note's owner | delete it for good (204). Someone else's note is `NOT_FOUND` |

## Rooms

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/rooms/`, `/rooms/{id}` | logged in | every room by building, floor and code, inactive ones included, or one, each with `code`, `building`, `floor`, `type`, `capacity`, `space` (its key on the campus model, like `p4/s401`) and `active` |
| PUT | `/rooms/{id}/deactivate` | Staff | mark it inactive: new schedules and sessions leave it out, what already uses it keeps it |
| PUT | `/rooms/{id}/activate` | Staff | make it active again |

## Schedule

Staff only. `{semester}` is 1 or 2, anything else is `NOT_FOUND`. Checking and generating only work on the current year (`ACADEMIC_YEAR_NOT_CURRENT`), once it has semester dates (`SEMESTER_DATES_MISSING`) and some class to place (`NOTHING_TO_SCHEDULE`).

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule/move-requests` | Staff | the semester's open move requests (#349), oldest first, each `{ id, subjectEditionId, subjectCode, subject, classSection, session, teacherNumber, teacher, day, start, status, createdAt }`. Publishing again marks the ones it took off the teacher's slots `OUTDATED` |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule/move-requests/{id}/options` | Staff | up to three `{ day, start, end, roomId, room, penalty }` the session can move to with everything else where it is, lowest penalty first. Empty when nothing fits. `MOVE_REQUEST_CLOSED` once answered |
| POST | `/academic-years/{startYear}/semesters/{semester}/schedule/move-requests/{id}/accept` | Staff | move the session to `{ day, start, roomId }`, any place that fits (the options are only the best three), with its upcoming lessons that have no attendance. Waits for another accept or a publish of the year. The teacher and the class's students get `CLASS_MOVED`. `MOVE_OPTION_INVALID` when it breaks a rule, `MOVE_REQUEST_CLOSED` once answered |
| POST | `/academic-years/{startYear}/semesters/{semester}/schedule/move-requests/{id}/reject` | Staff | keep the class where it is, and the teacher gets `CLASS_MOVE_REJECTED`. `MOVE_REQUEST_CLOSED` once answered |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule/check` | Staff | the checklist, empty when Generate can start. Each item is a `code` with `params`: `SUBJECT_WITHOUT_WEEKLY_PLAN` (`subjectId`, `subject`), `SECTION_WITHOUT_TEACHER` (`subjectEditionId`, `subject`, `classSection`), `NO_ROOM_OF_TYPE` (`roomType`), then once those are fixed `NO_ROOM_BIG_ENOUGH` (the class and `roomType`, `students`), `NOT_ENOUGH_FREE_SLOTS` (a teacher's `teacherNumber` and `teacher`, or a student set's `degreeId`, `degree`, `curricularYear`, `classSection`) and `NOT_ENOUGH_ROOM_SLOTS` (`roomType`), both with `neededMinutes` and `freeMinutes` a week |
| POST | `/academic-years/{startYear}/semesters/{semester}/schedule/generations?seconds=` | Staff | start the solver in the background, 202 with the run: `id`, `status` `RUNNING`, `seconds`, `startedAt`. `seconds` defaults to `studymatch.schedule-seconds` (10) and goes up to 600, `INVALID_SCHEDULE_SECONDS` with `min` and `max` otherwise. `SCHEDULE_NOT_READY` with the checklist as `problems`, `SCHEDULE_ALREADY_GENERATING` while the semester has a run going |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule/generations/{id}` | Staff | the run, asked every few seconds: `RUNNING`, `DONE` once the draft is saved, or `FAILED` with `error` `NO_SCHEDULE_IN_TIME` and `nextSeconds` (double the limit, null at 600) or `SCHEDULE_GENERATION_FAILED`. Only the semester's latest run is kept, an older id is `NOT_FOUND` |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule/generations/latest` | Staff | the same for the semester's latest run, so the page finds it after leaving. `NOT_FOUND` if there's none since the server started |
| GET | `/academic-years/{startYear}/semesters/{semester}/schedule?status=DRAFT` | Staff | the semester's `DRAFT` (the default) or `PUBLISHED` timetable: `days` and `gaps` (its penalty), `seconds`, `generatedAt` and `entries` by day and time, each with the class (`subjectEditionId`, `subject`, `classSection`, `session`), `teacherNumber` and `teacher`, its `studentSets`, `roomId`, `room`, `day`, `start` and `end` like `"08:30"`. `NOT_FOUND` if there's none |
| POST | `/academic-years/{startYear}/semesters/{semester}/schedule/publish` | Staff | the draft replaces the published timetable, 204. The semester's upcoming lessons are made again from it, every week between the semester dates and skipping days off, and the teachers and students of the classes that changed get `SCHEDULE_PUBLISHED` with `startYear` and `semester`. `NO_DRAFT_SCHEDULE` without a draft, `ACADEMIC_YEAR_NOT_CURRENT` on an older year |
| GET | `/timetables/subject-editions/{id}/class-sections/{classSection}?week=` | Staff | a week of a class section's lessons from published schedules, by its edition and code like `T1`, in order: `weekStart` (its Monday) and each lesson's `lessonId`, `subjectEditionId`, `subjectCode`, `subject`, `classSection`, `teacherNumber`, `teacher`, `roomId`, `room`, `startsAt` and `endsAt`. `week` is any day of it, this week when left out. `evaluationSessions` is always empty here. An empty week is an empty `lessons`. `NOT_FOUND` for an edition that doesn't exist or doesn't have that class |
| GET | `/timetables/teachers/{number}?week=` | Staff | the same for the classes a teacher teaches. `NOT_FOUND` for a teacher that doesn't exist |
| GET | `/timetables/rooms/{id}?week=` | Staff, Teacher, Student | the same for a room, for the campus map (#368) too, so `teacherNumber` and `teacher` are always null: it shows what's on, never who's in it. Also its `evaluationSessions` that week, each `{ sessionId, assignmentId, assignment, subjectEditionId, subjectCode, subject, startsAt, endsAt }` without the students. `NOT_FOUND` for a room that doesn't exist |

## Calendar

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/calendar?from=&to=&type=&subjectEditionId=` | Student, Teacher | your events from `from` to `to`, both included: each with its `type` (`LESSON`, `ASSIGNMENT`, `EVALUATION_SESSION` or `STUDY_ROOM`), `id` (what it opens: the lesson, the assignment, the session's assignment or the StudyRoom), `title`, `subjectEditionId`, `subjectCode`, `subject`, `allDay`, `date`, `startsAt`, `endsAt`, `classSection`, `room`, `sessionId` (an evaluation session's own id, null for the rest), and `open` and `description` (a StudyRoom's, null for the rest, #685), by day with the all-day ones first. Students get their classes' lessons, their subjects' assignment dates, their own evaluation sessions and the StudyRooms they joined or host; teachers the lessons of the classes they teach and the assignment dates and evaluation sessions of every edition they're a teacher of. Lessons from published schedules and the ones Staff made by hand, which have no `endsAt` or `room`. An assignment is all day, with only `date`. `type` (repeatable) and `subjectEditionId` filter it, the subject keeping that subject's StudyRooms. `CALENDAR_PERIOD_INVALID` (with `max`, 42) if `to` is before `from` or the period is longer, `NOT_FOUND` for an edition that doesn't exist |
| GET | `/calendar/subscription` | Student, Teacher | `{ subscribed, url }`: whether you have a link to subscribe to your calendar (#454). `url` is always null, since only the link's hash is kept |
| POST | `/calendar/subscription` | Student, Teacher | a new private link for Google Calendar or Apple Calendar, through the frontend (`.../api/calendar/feed/{token}.ics`). It's only in this answer, and the old link stops working |
| GET | `/calendar/feed/{token}.ics` | anyone with the link | the calendar as iCalendar (`text/calendar`): the same events as `/calendar`, from 4 weeks ago to the end of the semester, times in UTC. A lesson with no `endsAt` goes out with only its start. 404 with no body when the link is wrong, was replaced or the account is blocked |

## Tickets

These work before the personality test too (GR1). Admin answers tickets and doesn't open them, so it gets `ACCESS_DENIED` here.

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| POST | `/tickets/` | Student, Teacher, Staff | open a ticket with `category` (`ACCOUNT`, `GRADES_AND_ENROLMENT`, `TECHNICAL`, `OTHER`), `subject` (up to 100 characters) and `description` (up to 2000) (201). It starts `OPEN`, in the Admin queue for `ACCOUNT` and the Staff queue for the rest. A blank or too long field is `VALIDATION_FAILED` |
| GET | `/tickets/mine` | Student, Teacher, Staff | your tickets with their status, the one with the latest reply first |
| GET | `/tickets/{id}` | the ticket's author | the ticket with its thread, oldest reply first. Someone else's is `NOT_FOUND` |
| POST | `/tickets/{id}/replies` | the ticket's author | write back with `text` (up to 2000 characters) (201), answers the ticket with its thread. A `RESOLVED` ticket goes back to `OPEN`. Someone else's is `NOT_FOUND` |
| POST | `/support/tickets/` | Anyone, no login | contact support with `email` and the same three fields (201, no body). The private link goes to the email and never comes back here. `TOO_MANY_TICKETS` with `max` past 3 an hour per email or 10 per IP |
| GET | `/support/tickets/{token}` | Anyone with the link | the ticket with its thread, oldest reply first. A wrong token is `NOT_FOUND` |
| POST | `/support/tickets/{token}/replies` | Anyone with the link | write back with `text` (up to 2000 characters) (201), answers the ticket with its thread. The reply has no author, and a `RESOLVED` ticket goes back to `OPEN` |

## Helpdesk

Staff get the Staff queue and Admin the Admin queue (`ACCOUNT`). A ticket from the other queue is `NOT_FOUND`. The author is told with a notification, or a guest by email with a new link (the old one stops working).

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| GET | `/helpdesk/tickets/?page=` | Staff, Admin | your queue, 20 a page: `OPEN` first, then `IN_PROGRESS`, then `RESOLVED`, the latest activity first in each. `openCount` is how many in the whole queue are `OPEN`, `tickets` is the page, each row with the author's name or the guest's email |
| GET | `/helpdesk/tickets/{id}` | Staff, Admin | the ticket with its thread, oldest reply first |
| POST | `/helpdesk/tickets/{id}/replies` | Staff, Admin | answer with `text` (up to 2000 characters) (201), answers the ticket with its thread. It goes to `IN_PROGRESS`, a `RESOLVED` one too, and the author gets `TICKET_ANSWERED` |
| PUT | `/helpdesk/tickets/{id}/resolve` | Staff, Admin | set it to `RESOLVED`, answers the queue row. The author gets `TICKET_RESOLVED`. Twice is `TICKET_ALREADY_RESOLVED` |

## Coming next

The other use cases (tutor applications and the rest of the chat ones) don't have endpoints yet. Each one is an open Backend issue on the [project board](https://github.com/orgs/Cipher-Pol-UPT/projects/1), and its endpoints go in this file and in Swagger as part of its pull request.
