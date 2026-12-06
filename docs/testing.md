# Testing

## Running the tests

### Backend

The integration tests use the real PostgreSQL from Docker, so start it first. Without it every `@SpringBootTest` fails to connect, and so does the build below, since it runs the tests too:

```bash
cd backend
docker compose up -d
./mvnw test                          # every test
./mvnw test -Dtest=GradeServiceTest  # one class
./mvnw verify                        # tests + coverage report
./mvnw clean test package            # tests + target/studymatch-<version>.jar
```

After `./mvnw verify`, open `backend/target/site/jacoco/index.html` in a browser. It shows line and branch coverage per package and class, and inside a class it colours each line: green is covered, red isn't, yellow is a branch where only some of the cases ran.

The tests run with the `test` profile, which doesn't load `data.sql`. Each integration test rolls back at the end, so nothing it creates stays in your database. Your demo data is still there while the tests run, though, so tests use values that can't clash with it: academic years like 2089 or 2099, and emails like `it.grade.teacher@studymatch.com`.

On 6 December 2026 `main` had 3,571 backend tests, and SonarQube put the backend at 98.5% of lines and 94.1% of branches. What's left uncovered is mostly getters and setters on the models and `main()`.

### Frontend

```bash
cd frontend
npm test        # Vitest, once
npx vitest      # Vitest in watch mode, reruns on save
```

The tests are in `frontend/tests` and run in jsdom, a fake browser. On 6 December 2026 there were 1,172 of them in 128 files. They never call the real backend: each test replaces `fetch` with `vi.stubGlobal` and decides what the "backend" answers. `tests/contracts.test.ts` is the exception; it reads the backend's `ErrorCode.java` and enums from disk to check the frontend's copies match.

### In CI

GitHub Actions runs the same commands on every pull request and every push to `main`, on a clean machine:

Everything is in `.github/workflows/ci.yml`, as three jobs (each one is a check on the PR), plus a short one that finds what the PR changed:

| Job | What it runs |
| --- | --- |
| Backend build and tests | `./mvnw -B verify`, with a PostgreSQL 17 container next to it (same database and user as `docker-compose.yml`, with no password check since it only exists inside the job) |
| Frontend lint, tests and build | `npm ci --ignore-scripts`, `npm run lint`, `npm run test:coverage` and `npm run build` |
| SonarQube analysis | starts once the other two passed, takes their coverage reports and compiled classes, and sends the whole repo to SonarQube |

A PR that only touches `frontend/`, `docs/`, `performance/` or the README skips the backend job, since it can't break it. The frontend job always runs, because `contracts.test.ts` reads the backend's code, and a push to `main` always runs everything. A PR doesn't have to be up to date with `main` to be merged, so `main`'s own run is what catches two PRs that only break together.

The backend tests hash passwords with bcrypt's lowest strength (`FastPasswordConfig`, in the test profile only), since the real one was most of their time.

The backend and frontend checks have to pass before a PR can be merged (a skipped one counts as passed). Each backend run keeps the JaCoCo report as an artifact called `jacoco-report`; download it from the bottom of the run's page on the Actions tab. When a backend run fails, it also keeps the Surefire test reports (`surefire-reports`), which show which test broke and why.

### SonarQube

The SonarQube job sends the whole repo (backend and frontend) to [SonarQube Cloud](https://sonarcloud.io/project/overview?id=Cipher-Pol-UPT_StudyMatch), with the JaCoCo report from the backend job and the Vitest `lcov.info` from the frontend job. When the backend job is skipped it compiles the classes itself. The settings are in `sonar-project.properties` at the root.

On a pull request, SonarQube only judges the code the PR changes, against the default quality gate (Sonar way). The new code needs at least 80% coverage, at most 3% duplicated lines, an A for reliability, security and maintainability (so no new bugs or vulnerabilities), and every new security hotspot reviewed. It comments on the PR with the result. If the gate fails, the SonarQube check goes red and the PR can't be merged. Security hotspots have to be marked as reviewed on SonarQube Cloud; whoever's PR adds one reviews it.

On a push to `main`, it updates the full analysis of the project, which is where the numbers for the quality report come from.

Coverage counts the backend and the frontend, except `frontend/src/studymatch-ui`. That's our component library: the pages that use it are what we test, and it's left out of the coverage numbers on purpose. It's still analysed for bugs, code smells, duplication and security. To see the frontend coverage locally, run `npm run test:coverage` and open `frontend/coverage/lcov-report/index.html`. On 6 December 2026 it was 96.0% of lines and 88.9% of branches.

The tests themselves (`backend/src/test` and `frontend/tests`) aren't analysed. The scanner ignores `sonar.tests`, so without excluding them it treated test code as production code: every new test counted as uncovered code, shared test setup counted as duplication, and the assertions were reported as bugs. Their coverage still shows up, because it comes from the JaCoCo and Vitest reports.

### CodeQL

CodeQL is the static security analysis. It follows data through the code, from what comes in (request params, CSV cells, message text) to places where it could do harm (SQL, file paths, logs, the page's HTML), and flags paths with no check in between. It's in its own workflow, `.github/workflows/codeql.yml`, with one job for Java and one for TypeScript. Neither compiles anything (`build-mode: none`), so they need no Maven or database and run next to the CI jobs.

It runs on every pull request, on every push to `main`, and every Monday at 06:00 UTC, which catches problems that new CodeQL queries find in code nobody changed. Each run scans the whole repo. On a PR, GitHub only marks the alerts that PR adds, on the lines it changed. The full list is in Security > Code scanning on GitHub. The CodeQL checks aren't required, so a new alert doesn't block a merge.

## How we write backend tests

### Structure

Every test follows Arrange, Act, Assert, with a comment for each part (`// Act + Assert` when it's one line). The `@DisplayName` is a sentence that states the rule, so a failing test reads like a broken rule:

```java
@ParameterizedTest(name = "{0} and {1} -> {2} {3}")
@CsvSource({ "9.5, 9.5, 10, PASSED", "9.49, 9.49, 9, FAILED", "20, 20, 20, PASSED", "0, 0, 0, FAILED" })
@DisplayName("The final grade is rounded half up, so 9.5 passes and 9.49 doesn't")
void finalGradeRounding(String projectGrade, String examGrade, int finalGrade, EnrolmentStatus status) {
  // Arrange
  grade(project, projectGrade);

  // Act
  GradeResponseDTO response = grade(exam, examGrade);

  // Assert
  assertEquals(finalGrade, response.student().finalGrade());
  assertEquals(status, response.student().status());
}
```

(from `GradeServiceTest`, where `grade` is a small helper that calls `gradeService.gradeStudent`)

We use JUnit 5's own `Assertions` (`assertEquals`, `assertThrows`, `assertTrue`...). For an expected error, check the code, and the params when there are any:

```java
StudyMatchException e = assertThrows(StudyMatchException.class, () -> enrolmentService.getEnrolment(7L, 1001L));
assertEquals(ErrorCode.STUDENT_NOT_ENROLLED, e.getCode());
assertEquals(Map.of("number", 1001L), e.getParams());
```

### Equivalence classes and boundaries

We pick test values with equivalence partitioning and boundary value analysis. The input is split into classes that the code treats the same way (a valid grade, one below 0, one above 20, one with too many decimals), one test covers each class, and then the edges of every class get their own tests, because that's where an off-by-one hides.

Every limit gets tested on both sides. A grade from 0 to 20 with two decimals is tested with -0.01, 0, 20, 20.01, and with 2 and 3 decimals. The final grade's rounding is tested at 9.49 and 9.5. Group sizes are tested at the minimum of 2 and one below it. If a rule says "at most", there's a test exactly at the limit and one just past it.

### What each layer's tests look like

| What | How | Example |
| --- | --- | --- |
| Models | plain JUnit, no Spring. Build the object, check the rule it enforces | `StudyRoomTest`, `PersonalityProfileTest` |
| Request DTOs | a real Bean Validation `Validator`, checking which annotation failed | `GradeRequestDTOTest` |
| Services | Mockito mocks for the repository and the other services it uses, since those are its dependencies. Nothing else gets mocked | `GradeServiceTest` |
| Security and error handling | unit tests for the filter and the error writer, plus `SecurityIntegrationTest` for the whole chain | `AccountStateFilterTest` |
| Use cases end to end | `@SpringBootTest` + `@AutoConfigureMockMvc` + `@ActiveProfiles("test")` + `@Transactional`, real HTTP calls through MockMvc against the real database | `GradeStudentIntegrationTest` |

Model objects for unit tests come from `ModelTestData` (`ModelTestData.student("Ana")`, `ModelTestData.subjectEdition()`). All test data is made up; emails use `example.com` or the `studymatch.com` test domain.

### What an integration test covers

Each use case gets one integration test class, which logs in through `POST /users/login` like the frontend does and checks:

- the main scenario: the status, the response body, and what ended up in the database
- the main errors, by their code (`jsonPath("$.code").value("STUDENT_NOT_ENROLLED")`)
- who isn't allowed: the wrong role gets 403, a teacher of another edition gets 403, and nobody logged in gets 401

Requests that change something need `.with(csrf())`, the same way the real frontend sends the token.

### The brief's API tests

The brief (section 7) asks for a Postman collection with five automated API tests. We wrote them as MockMvc integration tests instead, for three reasons:

- they run on every build, locally with `./mvnw verify` and on every pull request in CI, so a broken endpoint stops the merge. A Postman collection only runs when someone remembers to
- they go through the real Spring context, security filters included, and the real PostgreSQL
- they follow the path the brief describes: HTTP request, controller, service, repository, database, HTTP response. MockMvc only skips the network socket

| Test in the brief | Our test | What it checks |
| --- | --- | --- |
| 1. Successful operation | `GradeStudentIntegrationTest.finalGrade` | grading the last assignment returns 200 with the weighted final grade, and the enrolment is Passed in the database |
| 2. Invalid operation | `GradeStudentIntegrationTest.gradeOverTwenty` | a grade of 20.01 returns 400 with a `DECIMAL_MAX` field error, and nothing is saved |
| 3. Persistence | `ViewGroupsIntegrationTest.generatedDraftsReadBack` | generates groups with `POST`, reads them back with `GET`, and compares the members with what the first response previewed |
| 4. Complete business workflow | `StudentJourneyIntegrationTest.registerEnrolGradeAndReadBack` | five requests, each using an id the one before returned: Staff registers a student, enrols that number, the teacher adds an assignment and grades the student on its id, and Staff reads the record with the final grade |
| 5. Group generation | `GenerateGroupsIntegrationTest.teacherGeneratesDraftGroups` | the teacher generates groups: 201 with two groups of 4, the blocked student left out, saved as drafts |

To run only the integration tests:

```bash
cd backend
./mvnw test -Dtest='*IntegrationTest'
```

## How we write frontend tests

The tests render a page inside `StudyMatchProvider`, stub `fetch` with the backend answer the case needs, act like a user would (`fireEvent`, typing, clicking), and check what's on screen with Testing Library's `screen` queries. Look things up by role or visible text, not by CSS class, so restyling a page doesn't break its tests.

The campus map's 3D scene can't be drawn in jsdom, which has no WebGL, so its tests use `@react-three/test-renderer` instead (`tests/campusScene.test.tsx`). It runs the scene's three.js objects and effects without drawing them: the test swaps the campus GLB for a few boxes and drei's `Html` labels for plain groups that keep their text, then checks the camera, the controls and what's picked. The model itself (`atlas/model.ts`) is only three.js core objects, so its tests build it directly (`tests/atlasModel.test.ts`).

## Testing by hand

Every pull request says how to try it: the template has a **How to try it** section with the steps to see the change in the running app, using the demo accounts from the README. Whoever reviews it follows those steps before approving, so a change is seen working in a browser at least once besides its tests.

Near the end we also did a manual test of the whole app, using it the way a user would. What it found became issues and was fixed like any other bug, for example the breadcrumbs, labels and empty states in #672.

## Load and security testing

- [performance.md](performance.md): the JMeter load test of the student directory, with a baseline and a run with 50 users at once.
- [security.md](security.md): the OWASP ZAP scans of the backend and the frontend for every role, what each alert turned out to be, and the security checks we did by hand (CSRF, the session id, someone else's data). The dependency scan is in [security/dependency-scan.md](security/dependency-scan.md).
- CodeQL and SonarQube, above, are the static analysis that runs on every pull request.
