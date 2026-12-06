<div align="center">

<img src="docs/readme/banner.svg" width="100%" alt="StudyMatch: balanced student groups, peer tutoring and campus life, for students, teachers, staff and admins" />

<br />

![Java](https://img.shields.io/badge/Java-21-orange?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

[![CI](https://github.com/Cipher-Pol-UPT/StudyMatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Cipher-Pol-UPT/StudyMatch/actions/workflows/ci.yml)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=Cipher-Pol-UPT_StudyMatch&metric=alert_status)](https://sonarcloud.io/project/overview?id=Cipher-Pol-UPT_StudyMatch)

[About](#about) · [Features](#features) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Documentation](#documentation) · [How we work](#how-we-work) · [Team](#team)

</div>

---

## About

University students work in groups many times during a degree, but those groups are usually formed at random, by friendship or by availability. StudyMatch uses what the system knows about each student to form balanced groups instead.

<img src="docs/readme/how-groups.svg" width="100%" alt="Attendance, category grades and the personality test feed Generate groups, which makes balanced, complementary, explained groups for the teacher to review before publishing" />

For every group assignment, StudyMatch looks at each student's **attendance**, their **grades in the subject's category** (Programming, Project Management…) and the result of a yearly **personality test**. It proposes groups that are balanced and complementary, explains why each group looks the way it does, and lets the teacher review and adjust them before publishing. How it scores a grouping is in [docs/group-matching.md](docs/group-matching.md).

Around that core, StudyMatch is where the course happens: students who finished a subject near the top of their class become **tutors** and host online **StudyRooms**, students and teachers **chat** in DMs and group chats, Staff **generate the timetable** automatically, and anyone can find a room on the **campus map**.

> Software Quality project at Universidade Portucalense, built across three sprints. We're in **Sprint 3: automatic group formation, software quality and the final release**, due 6 December 2026.

## Features

<img src="docs/readme/roles.svg" width="100%" alt="What students, teachers, staff and admins can do in StudyMatch" />

<details>
<summary><b>Everything, role by role</b></summary>

**Students**
- Take a yearly personality test that shapes how groups are formed
- Keep a profile with picture, banner, about me, skills, interests and languages
- See their grades, attendance and academic history, their subjects and their classmates
- See the groups they belong to and their group members
- Find, join and leave StudyRooms for the subjects they're taking, and rate the tutor afterwards
- Apply to tutor a subject they passed in the top 5% of their class, then create, edit and cancel StudyRooms and confirm who attended
- Earn achievements and export them as a PDF certificate with a verification code
- Find any room on a 3D map of the campus, and where their next class is

**Teachers**
- Create assignments with a weight, group size range and constraints
- Generate groups automatically, with a preview and an explanation for each group
- Edit, export (CSV/PDF) and import groups, including groups shared across subjects
- Plan evaluation and presentation sessions in rooms
- Grade students and approve tutor applications
- Mark when they can't teach, and move a class to another slot

**Staff**
- Register students, subjects, degrees, categories and enrolments
- Register attendance, including justified absences, and manage special statutes such as worker-students
- Make rooms available or unavailable
- Generate the timetable automatically, review it and publish it, and see any class's, teacher's or room's week
- Start a new academic year, view analytics and answer helpdesk tickets

**Admins**
- Create staff and teacher accounts
- Block and unblock accounts, seeing first what a block cancels
- Answer helpdesk tickets

**Students and teachers**
- DMs and group chats in real time, with mentions, attachments, GIFs and search

**Everyone**
- Notifications, a notes board on the home page, six themes, and English or Portuguese
- Contact support from the login page, even without an account

</details>

## Tech stack

| Layer | Technology | Why |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite | TypeScript catches a wrong field name before the browser does, and Vite's dev server proxies `/api` to the backend, so there's no CORS setup while developing. |
| Component library | `studymatch-ui` (in `frontend/src/studymatch-ui`) | Our own components, tokens and themes, so every page looks and behaves the same. The illustrations in this README use its colours. |
| Backend | Java 21, Spring Boot 4 | Java is what the course's labs and testing tools (JUnit 5, JaCoCo) use. Spring gives us sessions, CSRF protection, validation and JPA without writing them ourselves. |
| Real time | WebSocket with STOMP | Chat messages arrive without reloading, over the same session and CSRF token as the REST calls. |
| Database | PostgreSQL 17 (Docker) | Our data is relational (students, enrolments, grades, groups), and the unique constraints and row locks are what stop two Staff from enrolling the same student at once. Docker gives everyone the same version. |
| PDFs | OpenHTMLtoPDF | Group exports and achievement certificates are HTML templates turned into PDFs on the backend. |
| 3D map | three.js, React Three Fiber, drei | The campus map draws the university's building in 3D from React components. It's loaded only when the Map page opens, so the rest of the app doesn't carry it. |
| Build | Maven (wrapper) | `./mvnw` downloads the right Maven, so nobody has to install it, and the JaCoCo report comes out of the same build. |
| API docs | springdoc-openapi (Swagger UI) | Built from the controllers, so it can't fall behind the code the way a hand-written list would. |
| Tests | JUnit 5, Mockito, JaCoCo, Vitest, Testing Library | JUnit 5 and JaCoCo are what the course asks for; Vitest runs with the same config as Vite. |
| Local email | Mailpit (Docker) | Catches every email the backend sends (credentials, reset codes) so we can read them without a real mail server. |
| Project management | GitHub Issues, Projects and Pull Requests | Every change can be traced from its issue to its branch, PR and review. |

<img src="docs/readme/architecture.svg" width="100%" alt="The React app calls the Spring Boot API through /api and /api/ws; the API goes through security, controllers, services and repositories to PostgreSQL, with SMTP, Google Meet and GIPHY around it" />

The layers, where the business rules live, login and CSRF are in [docs/architecture.md](docs/architecture.md).

## Project structure

```
StudyMatch/
├── backend/                  # Spring Boot REST API (package com.studymatch)
│   ├── src/main/java         # controllers, services, repositories, models, dtos...
│   ├── src/main/resources    # application.properties, data.sql (demo data)
│   ├── src/test/java         # unit and integration tests
│   ├── scripts/              # SQL run by hand on the live database (developers.sql)
│   ├── docker-compose.yml    # PostgreSQL + Mailpit
│   └── pom.xml
├── frontend/                 # React + TypeScript single-page app (Vite)
│   ├── src/                  # pages, api client, the studymatch-ui component library, i18n
│   ├── tests/                # Vitest tests
│   └── package.json
├── docs/                     # architecture, domain, conventions, contributing, testing, api, group matching, scheduling
│   └── readme/               # the illustrations in this README
└── README.md
```

## Getting started

### Prerequisites

| Tool | Version |
| --- | --- |
| [Git](https://git-scm.com/) | any recent version |
| [JDK](https://adoptium.net/) | 21 |
| [Node.js](https://nodejs.org/) | 22 LTS (20.19 or newer) |
| [Docker](https://docs.docker.com/get-docker/) with Compose | any recent version |

Maven doesn't need to be installed, the backend uses the Maven Wrapper (`mvnw`). PostgreSQL doesn't either, it runs in Docker. If you also have a local PostgreSQL running, stop it first: it takes port 5432 and the backend ends up talking to the wrong database (`role "studymatch" does not exist`).

### 1. Clone the repository

```bash
git clone https://github.com/Cipher-Pol-UPT/StudyMatch.git
cd StudyMatch
```

### 2. Start the database and the mail server

```bash
cd backend
docker compose up -d
```

This starts PostgreSQL on port 5432 and Mailpit on 1025 (SMTP) and 8025 (web inbox). The data stays in a Docker volume between runs.

| Command (in `backend/`) | What it does |
| --- | --- |
| `docker compose down` | stops both, keeps the data |
| `docker compose down -v` | stops both and deletes the database |
| `docker compose exec db psql -U studymatch -d studymatch` | opens psql (`\dt` lists the tables, `\q` quits) |

### 3. Run the backend

```bash
./mvnw spring-boot:run        # macOS / Linux
.\mvnw.cmd spring-boot:run    # Windows
```

The API starts on **http://localhost:8080**. Hibernate creates the tables on the first run, and `data.sql` fills them with demo data on every start (it skips rows that already exist).

### 4. Run the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

The app opens on **http://localhost:5173**.

### 5. Run the tests and build the jar

The backend tests use the real PostgreSQL, so the database from step 2 has to be up first, or they fail to connect. In `backend/`:

```bash
./mvnw clean test package        # macOS / Linux
.\mvnw.cmd clean test package    # Windows
```

This runs every test and builds `target/studymatch-<version>.jar` (the version is the one in `pom.xml`). The jar runs the backend without Maven or an IDE, with the same settings as step 3 and on the same port 8080, so stop the backend from step 3 first (Ctrl+C in its terminal):

```bash
java -jar target/studymatch-*.jar                          # macOS / Linux
java -jar (Resolve-Path target\studymatch-*.jar)           # Windows (PowerShell)
```

The frontend tests are `npm test` in `frontend/`. More on both, and on the coverage report, in [docs/testing.md](docs/testing.md).

The brief's five API tests (section 7) are MockMvc integration tests that run with the rest. [docs/testing.md](docs/testing.md#the-briefs-api-tests) says why we chose them over a Postman collection and which test covers each one.

`npm run dev` and `vite preview` send three security headers on every page and file: a `Content-Security-Policy`, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. The policy is in `frontend/src/securityHeaders.ts`, and `frontend/vite.config.ts` sends it. It allows our own origin plus Google Fonts, GIPHY and the Spotify player, and no site can put StudyMatch in a frame. `npm run dev` also allows inline scripts and styles, which Vite's hot reload needs. Whoever hosts the built `dist/` with something other than `vite preview` has to send the same headers with the preview's policy.

### Configuration

Everything has a default that matches `docker-compose.yml`, so nothing needs to be set to run it locally. Set these environment variables to point somewhere else, or put them in `backend/.env` as `NAME=value` lines (git ignores it, and the tests never read its Google or mail keys):

| Variable | Default | Used for |
| --- | --- | --- |
| `DB_NAME` | `studymatch` | database name (also read by `docker compose`) |
| `DB_USER` | `studymatch` | database user (also read by `docker compose`) |
| `DB_PASSWORD` | `studymatch` | database password (also read by `docker compose`) |
| `MAIL_USERNAME` | empty | SMTP login. When it's set, host, port, login, STARTTLS and sender default to Gmail |
| `MAIL_PASSWORD` | empty | SMTP password |
| `MAIL_HOST` | `localhost` (Mailpit), `smtp.gmail.com` with a login | SMTP server |
| `MAIL_PORT` | `1025`, `587` with a login | SMTP port |
| `MAIL_AUTH` | `false`, `true` with a login | `true` if the SMTP server needs a login |
| `MAIL_STARTTLS` | `false`, `true` with a login | `true` to require STARTTLS |
| `MAIL_FROM` | `no-reply@studymatch.com`, the login with one | sender of every email |
| `GOOGLE_CLIENT_ID` | empty | Google OAuth client that creates the StudyRooms' Meet links |
| `GOOGLE_CLIENT_SECRET` | empty | its secret |
| `GOOGLE_REFRESH_TOKEN` | empty | refresh token of the StudyMatch Google account the Meet links are made on |

The backend sends real email through the StudyMatch Gmail account. Turn on 2-Step Verification on it, create an app password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) and put both in `backend/.env`, which git ignores:

```bash
MAIL_USERNAME=your-account@gmail.com
MAIL_PASSWORD=your-app-password
```

That's all, `./mvnw spring-boot:run` then sends through Gmail, from that same address, because Gmail won't send from any other. Without `MAIL_USERNAME` every email goes to Mailpit instead, so nobody outside your machine gets one.

The app password is a full login to the account, so never commit it. The tests never send real email, so CI doesn't need it.

Without the three Google variables everything works, but tutors have to paste their own Meet link: the form then doesn't offer to create one and says why. To set them up:

1. In a Google Cloud project, enable the Google Meet REST API and create an OAuth client of type "Web application" with `https://developers.google.com/oauthplayground` as a redirect URI.
2. On the OAuth consent screen, publish the app (Publishing status: In production). An app left in Testing gives refresh tokens that stop working after 7 days, and then every StudyRoom without a pasted link gets `MEET_LINK_UNAVAILABLE`. For the one StudyMatch account the app doesn't need Google's verification: that account just sees an "unverified app" screen once when authorising, and goes on with Advanced.
3. In the [OAuth Playground](https://developers.google.com/oauthplayground), under the settings use your own client id and secret, authorise the `https://www.googleapis.com/auth/meetings.space.created` scope with the StudyMatch Google account and exchange the code for a refresh token.
4. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN` in `backend/.env` and restart the backend. Never commit any of them.

When a link can't be made, the backend log says why in Google's own words, without the secrets: `invalid_grant` means the refresh token expired or was revoked, so repeat step 3 (and check step 2) and set the new token; `invalid_client` means the client id or secret is wrong; `PERMISSION_DENIED` from the Meet space usually means the API isn't enabled or the token was made without the scope. A published app's token lasts until it's revoked, or until it goes 6 months without being used.

The GIFs in the chat come from GIPHY, which the browser calls with its own key. Without one everything else works and the GIF panel says GIFs aren't set up. To set it, create an API key at [developers.giphy.com](https://developers.giphy.com/dashboard/) and put it in `frontend/.env.local`, which git ignores, then restart `npm run dev`:

```bash
VITE_GIPHY_API_KEY=your-key
```

The key ends up in the JavaScript the browser downloads, so anyone using the app can read it. That's how GIPHY expects it to be used, but never commit it.

On a real server, also set `springdoc.api-docs.enabled=false` and `springdoc.swagger-ui.enabled=false` to hide the API docs.

### Demo accounts

All of them use the password **`Demo1234`**. They come from `backend/src/main/resources/data.sql` and aren't real people.

| Role | Login | What's there |
| --- | --- | --- |
| Admin | `ana.admin@studymatch.com` | |
| Admin | `helder.campos@studymatch.com` | |
| Staff | `sofia.staff@studymatch.com` | answered some helpdesk tickets |
| Staff | `carla.mendes@studymatch.com`, `paulo.guedes@studymatch.com` | answered some helpdesk tickets |
| Staff | `sandra.vaz@studymatch.com` | |
| Teacher | `tiago.teacher@studymatch.com` | Programming I/II, Databases, Software Quality, plus Inês' tutor application |
| Teacher | `marta.teacher@studymatch.com` | Calculus I, Statistics, Project Management, Software Quality |
| Teacher | `rui.teacher@studymatch.com` | Software Engineering, UX Design |
| Student | `50003@students.studymatch.com` | Diogo Student, CS 3rd year, grades from last year, tutor of Programming I with StudyRooms, developer badge |
| Student | `50006@students.studymatch.com` | Inês Duarte, CS 2nd year, best grades, pending tutor application |
| Student | `50007@students.studymatch.com` | João Pereira, CS 2nd year, failed Programming I, low attendance |
| Student | `50008@students.studymatch.com` | Beatriz Lopes, CS 1st year, working-student statute (no attendance) |
| Student | `50009@students.studymatch.com` | Rafael Matos, CS 1st year, hasn't taken the personality test |
| Student | `50010@students.studymatch.com` | Carolina Reis, CS 1st year, first login (has to change the password) |
| Student | `50011@students.studymatch.com` | Miguel Sousa, Business Management 2nd year |
| Student | `50012@students.studymatch.com` | Leonor Faria, Communication Design 1st year |
| Student | `50013@students.studymatch.com` | Pedro Nunes, CS 2nd year, blocked account |

Nobody starts with coins for the store. To try it locally, `backend/scripts/demo-coins.sql` gives Diogo Student (50003) 500 coins; run it by hand with `psql`, never on the live database.

The student numbers are the ones a fresh database gets. If you registered students before `data.sql` ran, they'll be different; `docker compose down -v` gives you a clean start.

Around them, `data.sql` builds the rest of a university (#504), so lists, searches and timetables have a real amount of data: about 2,500 students in 11 degrees, 150 teachers and over 300 subjects. It covers three academic years (2024 to 2026) of editions and grades, group projects with their chats, this semester's lessons and absences, tutors with StudyRooms and ratings, Computer Science's January exams, DMs, study group chats, helpdesk tickets and notifications. Students log in with their number, like the ones above. Teachers use their first name and last surname, like `francisca.lopes@studymatch.com`, with a 2 after the name when two share it. Every value comes from a hash of a fixed key, so a start only adds what's missing, plus the lessons and grades of the days that went by. It makes the backend start a few seconds slower: about 6 on an empty database and 3 after that.

### Demo rooms

The rooms are the campus model's 60 teaching spaces (#478), not real bookings: the auditoriums and Aula Magna on floor 1, the classrooms on floors 2 to 4, the computer labs and the research labs on floor 6. The codes for spaces with no number (`Aula Magna`, `LI4`, `4O1`, `6O1`...) and every capacity are made up. Each room's `space` is where it is on the Map. `data.sql` seeds them. It drops the old grid columns (`x`, `y`, `width` and `depth`), takes over a room with the same code that has no space yet, and turns the old demo rooms (`A.101`, `B.001`...) inactive in the same start, so what already uses them keeps them and a room Staff turn back on stays on.

### Useful links

| URL | What |
| --- | --- |
| http://localhost:5173 | the app |
| http://localhost:8080/swagger-ui.html | API docs, every endpoint with its roles and error codes |
| http://localhost:8025 | Mailpit, the emails the backend sent |

### Useful commands

| Where | Command | What it does |
| --- | --- | --- |
| `backend` | `./mvnw spring-boot:run` | starts the API |
| `backend` | `./mvnw test` | runs the tests |
| `backend` | `./mvnw verify` | builds, runs the tests and writes the coverage report to `target/site/jacoco/index.html` |
| `frontend` | `npm run dev` | starts the dev server |
| `frontend` | `npm test` | runs the tests |
| `frontend` | `npm run test:coverage` | runs the tests and writes the coverage report to `coverage/` |
| `frontend` | `npm run lint` | checks the code with ESLint |
| `frontend` | `npm run build` | type-checks and builds for production |

## Documentation

| File | What's in it |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | the layers from React to PostgreSQL, where the business rules live, login and CSRF |
| [docs/domain.md](docs/domain.md) | the class diagram and the rules it can't show: profile, category levels, cold start, attendance, tutors |
| [docs/conventions.md](docs/conventions.md) | packages and naming, error codes, DTOs vs models, how the frontend is organised |
| [docs/contributing.md](docs/contributing.md) | issues, branches, commits, reviews and the Definition of Done |
| [docs/testing.md](docs/testing.md) | running the tests, the coverage report, how we write tests, and where the brief's five API tests are |
| [docs/quality.md](docs/quality.md) | the quality report: SonarQube's metrics with what they mean, reviewed PRs as our own metric, weak coverage and two improvements |
| [docs/performance.md](docs/performance.md) | the JMeter load test of the student directory, its settings and results |
| [docs/security.md](docs/security.md) | the security assessment: OWASP ZAP scans as each role, manual tests, dependencies, secrets and what we found |
| [docs/group-matching.md](docs/group-matching.md) | how Generate Groups scores a grouping, the personality rules behind it, and how we picked the algorithm |
| [docs/group-matching-experiments.md](docs/group-matching-experiments.md) | what every algorithm we tried for group matching scored, and the `experiments/group-matching` branch with their code |
| [docs/scheduling.md](docs/scheduling.md) | the timetable solver: the rules and the penalty, how the search works, and how it compares to our AI course solver and CP-SAT |
| [docs/api.md](docs/api.md) | the endpoints per area and role (the details are in Swagger UI) |

## How we work

<img src="docs/readme/workflow.svg" width="100%" alt="An issue, its own branch, a pull request with the Definition of Done checklist, the CI checks with SonarQube, a review by another member, then the merge" />

Every change starts as an issue and reaches `main` through a reviewed pull request. Use cases are split into a Frontend and a Backend issue. The work happens on its own branch, someone other than the author approves the PR, and the branch is deleted after the merge. A PR that changes behaviour also updates the docs it touches. GitHub Actions builds and tests the backend and the frontend on every pull request and then runs SonarQube on both, and a PR can only be merged when all three checks pass. The details are in [docs/contributing.md](docs/contributing.md).

## Team

| | Name | GitHub |
| :---: | --- | --- |
| <img src="https://github.com/diogof146.png" width="48" alt="Diogo Ferreira" /> | Diogo Ferreira | [@diogof146](https://github.com/diogof146) |
| <img src="https://github.com/ManuYepes.png" width="48" alt="Manu" /> | Manu | [@ManuYepes](https://github.com/ManuYepes) |
| <img src="https://github.com/barbosaz1.png" width="48" alt="Rodrigo Barbosa" /> | Rodrigo Barbosa | [@barbosaz1](https://github.com/barbosaz1) |
| <img src="https://github.com/Falconz0012.png" width="48" alt="Tomás Falcão" /> | Tomás Falcão | [@Falconz0012](https://github.com/Falconz0012) |

## Special thanks

To our professor Fátima Leal , for the guidance and feedback throughout the project, and for reading this far.
Here is a very hard-working developer, our honorary team member:

<div align="center">

<img src="https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif" width="320" alt="A cat typing furiously on a laptop" />

</div>
