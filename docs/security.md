# Security

This is the security assessment for Sprint 3 (#190): automated scans of the running app with OWASP ZAP and manual security tests. The static analysis is CodeQL (#196), described in [testing.md](testing.md#codeql), so the checks on the code and on the running app sit side by side.

It isn't a full penetration test. It's a check of the obvious attacks (injection, scripts in text fields, access to other people's data, sessions, CSRF) on every endpoint, as each kind of account, plus the libraries we depend on and the git history.

StudyMatch runs locally and isn't deployed, and the demo accounts in `data.sql` have a public password on purpose. So the risks are rated for the app itself, not for a server on the internet: nothing here is about HTTPS, hosting or the demo data.

## Summary

ZAP didn't find any injection or access control hole. Every High alert turned out to be a false positive once we replayed the request by hand, sqlmap agreed on the SQL injection ones, and the manual tests confirmed that the checks we rely on (CSRF, sessions, who can see what, the chat's websocket) work. No secret was ever committed.

What's real is smaller: logins can be guessed without limit, a few inputs aren't cleaned up, a broken upload gives a 500, the frontend's pages have no security headers, and some libraries are a patch release behind. Each one has its own issue, where it gets fixed:

| Finding | Risk | Found by | Issue | Status |
| --- | --- | --- | --- | --- |
| No limit on failed logins | Medium | manual test 7 | #617 | Fixed |
| The frontend's pages have no CSP, anti-clickjacking or nosniff header | Medium | ZAP, frontend scan | #618 | Fixed |
| The groups CSV export writes names as they are, so a name starting with `=` runs as a formula in Excel | Low | reading the code after ZAP's XSS alerts | #619 | Fixed |
| Names accept line breaks and other control characters | Low | ZAP, staff scans | #620 | Fixed |
| A broken multipart upload is a 500 instead of a 400 | Low | ZAP, every logged-in scan | #621 | Fixed |
| The `XSRF-TOKEN` cookie has no `SameSite` | Low | ZAP, every scan | #622 | Fixed |
| Spring Boot 4.1.1 brings a Tomcat and a Jackson with known CVEs, fixed in 4.1.2 | Low | Trivy | #623 | Fixed |
| `react-router` 7.18.4 and some build tools have known CVEs | Low | npm audit, Trivy | #624 | Fixed |

When a fix is merged, its status here becomes "Fixed in #PR".

## How we scanned

Everything ran locally with ZAP 2.17.1:

- The backend on 8080 with its own database (`DB_NAME=studymatch_zap`), filled by `data.sql`. The active scan creates and edits real rows, so it never runs against a database anyone uses.
- ZAP imported the OpenAPI definition from `/v3/api-docs`, so it knew all 199 endpoints and their bodies. Spidering the backend finds nothing, it only answers JSON.
- The active scan ran with ZAP's Default Policy (medium strength and threshold), and again with a high strength, low threshold policy, which sends more payloads per parameter and reports weaker signs.
- The frontend was scanned as its production build (`npm run build`, served by `vite preview` on 4173), since the dev server on 5173 isn't what users get.

### Logging ZAP in

ZAP's built-in authentication doesn't handle a JSON login with the CSRF token in a header, so we did it ourselves:

1. Log a demo account in through ZAP's proxy: `GET /users/me` to get the `XSRF-TOKEN` cookie, then `POST /users/login` with it in `X-XSRF-TOKEN`.
2. Two Replacer rules add `Cookie: JSESSIONID=...; XSRF-TOKEN=...` and `X-XSRF-TOKEN: ...` to every request ZAP sends.
3. `/users/login`, `/users/logout`, `/users/change-password`, `/users/reset-password` and `/users/forgot-password` are left out of the scan, since they'd end the session or change the password halfway.
4. `GET /users/me` answered 200 before and after every logged-in scan, so the whole scan ran logged in.

Our first try left `/users/login` in. ZAP replayed the login halfway through, the backend gave it a new session id and dropped the old one, and the rest of the scan was 401. That's the session fixation protection doing its job (manual test 2), so the login is now excluded.

### The scans

One account per role, all from the [demo accounts](../README.md#demo-accounts). Each report is ZAP's own, unedited. The counts are alert types per risk, as the reports give them.

| Scan | Account | Policy | Time | High | Medium | Low | Info |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [unauthenticated](security/zap/unauthenticated.md) | none | Default | 60 s | 0 | 0 | 2 | 2 |
| [unauthenticated-high-strength](security/zap/unauthenticated-high-strength.md) | none | High | 80 s | 0 | 0 | 2 | 7 |
| [student](security/zap/student.md) | Diogo Student (50003) | Default | 90 s | 1 | 1 | 3 | 4 |
| [student-high-strength](security/zap/student-high-strength.md) | Diogo Student (50003) | High | 120 s | 1 | 1 | 4 | 7 |
| [teacher](security/zap/teacher.md) | Tiago Teacher | Default | 70 s | 1 | 1 | 3 | 4 |
| [teacher-high-strength](security/zap/teacher-high-strength.md) | Tiago Teacher | High | 110 s | 1 | 1 | 4 | 7 |
| [staff](security/zap/staff.md) | Sofia Staff | Default | 340 s | 3 | 1 | 3 | 4 |
| [staff-high-strength](security/zap/staff-high-strength.md) | Sofia Staff | High | 390 s | 2 | 1 | 4 | 4 |
| [admin](security/zap/admin.md) | Ana Admin | Default | 80 s | 1 | 1 | 3 | 3 |
| [admin-high-strength](security/zap/admin-high-strength.md) | Ana Admin | High | 100 s | 1 | 1 | 3 | 6 |
| [frontend](security/zap/frontend.md) | none | Default | 80 s | 0 | 0 | 1 | 2 |

Without a login 99% of the answers were 401, which is the point of that scan: someone without a session only reaches the login, the OpenAPI definition and the public endpoints (certificates and support tickets). The staff scans take longest because staff pass the role check on most write endpoints, so their requests go further into the code.

### Limitations

- The OpenAPI import fills path and body values with placeholders (`10`, `"John Doe"`), so many requests stop at a 400 or a 404 before reaching the code behind them. The manual tests cover access to real data with real ids.
- One account per role. A teacher's checks depend on the edition, so the manual tests try a teacher on editions they do and don't teach.
- ZAP's DOM XSS rule needs a browser and was skipped. The backend only answers JSON, and the frontend is covered by React's escaping (see the XSS alerts below).
- The frontend scan is of `vite preview`. The real hosting of the frontend isn't set up in this repo, so its headers are whatever that server sends.

## The alerts

### SQL Injection (High): false positive

Every logged-in scan reports it, 8 to 17 times, on `POST /students/`, `PUT /students/{number}`, `POST /users/`, `POST /subjects/` and `PUT /categories/{id}`. ZAP sends the same request with a true condition (`ZAP' AND '1'='1' --`) and a false one (`ZAP' AND '1'='2' --`), and if the two answers differ it assumes the text changed a query.

Replaying `PUT /students/10` by hand shows why the answers differed:

- every answer was `400 VALIDATION_FAILED` (the body ZAP builds has `"personalEmail": "John Doe"` and `"curricularYear": 10`), so the request never got to the database
- sending the exact same body six times gave the field errors in two different orders, `[curricularYear, personalEmail]` and `[personalEmail, curricularYear]`. Bean Validation collects them in a set with no fixed order, and ZAP happened to see a different order for the false condition
- on `PUT /categories/{id}` the answer is the saved category, so it echoes the name, and the true and false names echo differently

Our queries can't be injected anyway: every query is Spring Data JPA with parameters, and the 13 native ones, in 11 repositories (`ChatRepository`, `ChatSettingsRepository` (2), `EarnedAchievementRepository`, `HomeLayoutRepository`, `MessageRepository` (2), `ReactionRepository`, `RoomRepository`, `StoreOfferRepository`, `TicketRepository`, `UserBlockRepository`, `UserPreferencesRepository`), take their values as parameters too. No query is built by joining strings, and nothing uses `EntityManager` or `JdbcTemplate` directly.

To check this with a tool made only for SQL injection, we ran sqlmap 1.10.12 (`--level 3 --risk 1`, 98 techniques each) on three requests with valid bodies, so they really reach the database: `PUT /categories/10` and `PUT /students/50012` as staff, and `GET /chats/{id}/messages/search?text=` as a member of the chat. All three: "all tested parameters do not appear to be injectable". The payloads ended up saved as plain text (the category was renamed `-2531' ORDER BY 6036#`), which is what a parameterised query does with them.

The student, teacher and admin get the 400 on Staff endpoints too, not a 403. `@PreAuthorize` runs on the controller method, after Spring has already validated the body. It doesn't expose anything (the validation rules are in the public OpenAPI definition), and a valid body gets the 403, so we left it.

### Path Traversal (High): false positive

On `PATCH /notes/{id}` (first try) and `PUT /categories/{id}` (staff), with low confidence. ZAP put the id from the URL (`10`) into a field (`x`, `name`) and got the same 200 as the original request. A note's `x` is a number and a category's name is text, neither is ever a path, and nothing in the backend reads files from user input.

### Cross Site Scripting (High, Persistent) and XSS weaknesses in JSON (Low): not exploitable

ZAP saved `<script>alert(1);</script>` and similar in a category name, ticket subjects, ticket replies and a degree name, and found it again in later answers. The backend stores text as it's sent, and that's fine:

- the answers are `application/json` with `X-Content-Type-Options: nosniff`, so a browser never runs them as a page
- React escapes every value it renders, and the frontend has no `dangerouslySetInnerHTML` or `innerHTML`
- emails are plain text (`SimpleMailMessage`), not HTML

Manual test 6 checks the same with a payload of our own. The one place where stored text is dangerous is a file opened in another program, which is how we found the CSV issue.

Fixed in #619: the groups export puts a `'` in front of a name or email that starts with `=`, `+`, `-`, `@`, a tab or a carriage return, so Excel and LibreOffice show it as text. The import only reads the two number columns, so an export with a name like `=1+1` still imports back.

### Buffer Overflow (Medium): false positive, but it shows a 500

On the three CSV imports (`/students/import/preview`, enrolments and groups). Java can't overflow a buffer like this. ZAP sent a long, broken multipart body, and the alert is based on the answer coming back with `Connection: close`.

The answer was a `500 Internal Server Error`: the log has `MultipartException: Failed to parse multipart servlet request` caused by `MalformedStreamException: Stream ended unexpectedly`. `GlobalExceptionHandler` handles a file that's too large, but not a broken one. It leaks nothing (Spring's default error body, no stack trace), but it should be a 400 in our `{ code }` format.

Fixed in #621: a broken body, or one without a boundary, is now `400 INVALID_FILE`, and so is something that isn't multipart sent to an upload. A file that's too large keeps `FILE_TOO_LARGE`. The test sends a cut-off body to a real server, since MockMvc never parses multipart.

### Cookie No HttpOnly Flag (Low): on purpose

Only on `XSRF-TOKEN`. `csrf.spa()` puts the token in a cookie that the frontend reads with JavaScript and sends back in the `X-XSRF-TOKEN` header (double submit). An HttpOnly token would break every request that changes something. `JSESSIONID`, the one that matters, is HttpOnly and never shows in this alert.

### Control characters in names (Low): real

The staff scans saved a category named `any?\r\nSet-cookie: Tamper=...`. That's not a header injection: the name only goes out inside JSON. Still, a line break in a name breaks lists, CSV files, PDFs and emails.

Fixed in #620. Names, ticket subjects and class sections now refuse every control character with `INVALID`, line breaks and tabs too. Free text like messages and notes keeps its line breaks and tabs. Old names stay until someone edits them.

### Cookie without SameSite Attribute (Low): real, minor

Also only on `XSRF-TOKEN`. `JSESSIONID` already has `SameSite=Lax` (`server.servlet.session.cookie.same-site` in `application.properties`). The CSRF cookie doesn't, so the browser sends it on cross-site requests. The token check still stops CSRF, since another site can't read the cookie to put it in the header, but the cookie should match the session's.

Fixed in #622: `CookieConfig` makes Tomcat write every cookie as `SameSite=Lax` unless it sets its own, so the CSRF cookie gets it and stays readable by JavaScript. A test on a real server checks the `Set-Cookie` header and logs in with the token.

### The frontend's headers (Medium and Low): real

`Content Security Policy (CSP) Header Not Set`, `Missing Anti-clickjacking Header` and `X-Content-Type-Options Header Missing` on every page and file `vite preview` serves. The backend's answers have all three (Spring Security adds `X-Frame-Options: DENY` and `nosniff`), but the pages are served by something else. Without them another site can frame StudyMatch (clickjacking), and nothing limits where scripts load from if an XSS ever gets in.

Fixed in #618: `vite.config.ts` sends the three headers from `npm run dev` and `vite preview`, and the policy itself is in `src/securityHeaders.ts`, where `tests/securityHeaders.test.ts` checks it. The policy allows our own origin, Google Fonts, GIPHY (`api.giphy.com` and `*.giphy.com` images), the Spotify player in a frame, `blob:` and `data:` images, and `frame-ancestors 'none'`. Scripts get `'wasm-unsafe-eval'`, because the 3D map's model decoder is WebAssembly; it doesn't allow `eval` for JavaScript. The chat's websocket is covered by `'self'`, so `ws:` and `wss:`, which would allow any host, aren't in it. Only `npm run dev` adds `'unsafe-inline'` for scripts and styles, since Vite's hot reload needs it and the built app has no inline code. We went through every page of the build as a student with the policy on (the map, a chat with its websocket, the profile's Spotify player, a certificate PDF and an image preview) and the browser refused nothing. GIFs weren't tried, since there's no GIPHY key locally. ZAP 2.17.1 scanned the build again with the same Default policy, from Docker, so the report shows the preview as `host.docker.internal:4173`. The CSP, anti-clickjacking and nosniff alerts are gone, and it raised nothing about the policy itself; what's left is the timestamp-looking number and the comments explained below.

### Informational and the rest

- `Timestamp Disclosure - Unix` (frontend, Low): a number in the minified JavaScript that happens to look like a date in 2028. Not a timestamp, false positive.
- `.env`, `.htaccess`, `trace.axd`, `elmah.axd` and `Hidden File Found` (high strength scans): ZAP asks for well-known files and every one is a 401 without a session (and a 404 with one). None of them exist. False positive.
- `Information Disclosure - Suspicious Comments`: ZAP found `SELECT` and `<!--` in `/tickets/mine`, which are its own payloads saved in earlier requests.
- `User Agent Fuzzer`, `Authentication Request Identified`, `Session Management Response Identified`, `Modern Web Application`: ZAP describing what it saw, not problems.

## Manual tests

Run against the same local backend with the demo accounts, straight to 8080. Where a test in the codebase already covers the case, it's linked as the evidence.

### 1. A request that changes something without the CSRF header

- **Test:** `POST /users/login` with a valid body, the `XSRF-TOKEN` cookie but no `X-XSRF-TOKEN` header.
- **Expected:** refused before the login runs.
- **Observed:** `403 CSRF_TOKEN_INVALID`.
- **Conclusion:** CSRF protection works. Covered by `SecurityIntegrationTest.loginWithoutCsrfIsRejected`.

### 2. The session id after logging in

- **Test:** note `JSESSIONID` before logging in, log in, compare.
- **Expected:** a new session id, so one planted before the login is useless.
- **Observed:** the id changed. ZAP saw the same thing when it replayed the login: the old session stopped working.
- **Conclusion:** protected against session fixation (Spring Security's default).

### 3. A student asks for another student's profile

- **Test:** João (50007) asks for `GET /students/50006/profile` (Inês) and `GET /students/50006`.
- **Expected:** the public profile with no private part, and the full record refused (Staff only).
- **Observed:** the profile came back with `privateProfile: null`, while João's own has his email, degree, personality and attendance. The full record was `403 ACCESS_DENIED`.
- **Conclusion:** private data stays private. Covered by `StudentServiceTest.anotherStudentSeesTheLinks`.

### 4. A teacher on an edition they don't teach

- **Test:** Tiago calls `GET /subject-editions/{id}/students` (teacher of the edition only) for editions 1 to 60.
- **Expected:** 200 on his own editions, refused on the rest.
- **Observed:** 200 on 1, 2, 3, 4 and 10 (his), `403 ACCESS_DENIED` on the others.
- **Conclusion:** the edition check works. Covered by `ViewStudentsIntegrationTest.otherTeacherDenied`.

### 5. Changing the id in the URL to someone else's chat

- **Test:** João asks for the messages of a DM between Inês and another student (chat 8602), and tries to send a message to it.
- **Expected:** as if the chat didn't exist.
- **Observed:** Inês gets 200, João gets `404 NOT_FOUND` on both.
- **Conclusion:** no IDOR on chats, and the 404 doesn't even confirm the chat exists. Covered by `OpenChatIntegrationTest.nonMemberNotFound` and `SendStickerIntegrationTest.notAMember`.

### 6. Script in a text field

- **Test:** João opens a ticket with `<img src=x onerror=alert(1)>` as the subject and description, then reads `GET /tickets/mine`.
- **Expected:** saved as text, never run.
- **Observed:** 201, and it comes back exactly as typed, as `application/json` with `nosniff`. The frontend shows it through React, which escapes it.
- **Conclusion:** not exploitable in the app. Text stored as typed is only a risk outside it, see the CSV issue.

### 7. Guessing a password

- **Test:** 30 wrong passwords in a row for Leonor (50012), then the right one.
- **Expected:** after a few failures, slowed down or locked for a while.
- **Observed:** 30 times `401`, no delay, no lock, and the right password logged in straight after.
- **Conclusion:** **real.** Nothing limits guessing, by account or by IP. The support form has a limit (`TOO_MANY_TICKETS`), the login doesn't. It has its own issue.
- **Fixed in #617:** after 5 failed logins on an account in 15 minutes, the next one is `429 TOO_MANY_LOGIN_ATTEMPTS` with `retryAfter` (seconds) and `minutes`, even with the right password, until the oldest failure is 15 minutes old. One IP gets 20 failures in 15 minutes across every account. A successful login clears the account's count, not the IP's, and an email nobody has counts the same, so the answer doesn't say whether it exists. An attempt counts as soon as it's let in, before the password is checked, so logins sent at the same moment can't all slip past the limit; a right password takes it back out. A login that broke before the password could be checked (the database down during the user lookup) doesn't count at all. Only a login that ends with a session clears the account's count: a blocked account with the right password gets `ACCOUNT_BLOCKED`, and that attempt neither counts nor clears the earlier failures. The counts are kept in memory, so a restart clears them. Someone can still lock another person out for 15 minutes on purpose by typing wrong passwords; that's the price of the limit.
- **The IP behind the proxy:** every request reaches the backend through Vite's proxy, so the backend saw everyone as `127.0.0.1` and an IP limit would have been one limit for all users. The proxy now sends `X-Forwarded-For` (`xfwd: true`), and the backend believes it only when the request comes from `127.0.0.1` or `::1` (`server.tomcat.remoteip.internal-proxies`), so someone calling the backend directly can't choose their IP. A proxy on another machine has to be added to that property. The guest ticket limit gets the real IP the same way.

### 8. No session at all

- **Test:** `GET /users/me` with no cookies.
- **Expected:** 401.
- **Observed:** `401`.
- **Conclusion:** works. Covered by `SecurityIntegrationTest.noSessionIsUnauthenticated`.

### 9. The chat's websocket

ZAP doesn't speak STOMP, so we tested `/ws` with raw STOMP frames from a small Node script, as João (50007), Inês (50006) and Sofia (staff).

| Test | Expected | Observed |
| --- | --- | --- |
| Open the socket with no session | refused | handshake refused |
| Open it from another origin (`https://evil.example`) with João's session | refused, so another site can't use his cookie | handshake refused |
| Open it as staff | refused, chats are for students and teachers | handshake refused |
| `CONNECT` without the CSRF token | refused | `ERROR`, connection closed |
| Subscribe to João's own chat | allowed | `CONNECTED`, no error |
| Subscribe to `/topic/chats/8602`, a chat João isn't in | refused | `ERROR`, connection closed |
| Subscribe to `/topic/chats/*`, which the broker reads as every chat | refused | `ERROR`, connection closed |
| Subscribe to `/topic/chats/8602x` | refused | `ERROR`, connection closed |
| `SEND` straight to a chat's topic, to fake an event | refused | `ERROR`, connection closed |
| Inês subscribes to chat 8602, which she's in | allowed | `CONNECTED`, no error |

- **Conclusion:** works. `ChatSubscriptionInterceptor` only lets a member subscribe to an exact chat id, `WebSocketSecurityConfig` checks the CSRF token on `CONNECT` and denies sending to topics, and the handshake only takes the frontend's origin. Subscribing to `/user/queue/chats/8602` as João is accepted, but that queue is João's own: the backend only sends there with `convertAndSendToUser` to a chat's members, so it stays empty.

## CodeQL

CodeQL (#196, see [testing.md](testing.md#codeql)) has run since 28 November on every pull request into `main`, every push to `main` and every Monday at 06:00 UTC, for Java and TypeScript (`.github/workflows/codeql.yml`). Pull requests into other branches aren't scanned until they reach `main`. In that time it raised one alert, and nothing was left to fix.

- **[Client-side cross-site scripting through the DOM](https://github.com/Cipher-Pol-UPT/StudyMatch/security/code-scanning/1) (High), `FileDrop.tsx`: false positive, dismissed with this reason on GitHub.** The drop area previews the image the user just picked: `URL.createObjectURL` turns the file into a `blob:` address and it goes into an `<img src>`. CodeQL follows text from the DOM into an attribute and flags it, but this address is made by the browser, points only at the user's own file on their own machine, and an `<img>` doesn't run script from it, whatever the file contains. Nothing from the server or another user reaches it.

CodeQL raised no alerts for Java. That says its queries found no path from input to a dangerous place, not that there is none. Two of the usual ones we can point at in the code: queries go through Spring Data repositories with parameters, not SQL built from strings, and uploaded files are stored in the database, so no file path comes from a request.

## Dependencies

The libraries we use can have known vulnerabilities even when our code is fine. We checked both sides on 2026-12-04, and the full lists are in [dependency-scan.md](security/dependency-scan.md):

- **Backend:** Trivy 0.76.2 on the built jar, so every library inside it is checked, not only the ones in `pom.xml`. 18 findings: 4 critical in the embedded Tomcat 11.0.24 and 10 high in Jackson. The Tomcat ones are about FORM and DIGEST login, HTTP/2 and `web.xml` constraints, none of which we use, and the Jackson ones need huge crafted JSON. Spring Boot 4.1.2 already brings the fixed versions, so it's a version bump. Fixed in #623 with 4.1.3, and Trivy finds nothing left in the jar.
- **Frontend:** `npm audit` and Trivy on `package-lock.json`. 15 packages, but only 3 are in `dependencies`. `react-router` 7.18.4 has a DoS and a prototype pollution in framework mode, and we use `BrowserRouter`, but 7.18.5 fixes them. `cross-spawn` comes in through `cross-env`, a CLI tool, and the issue is on Windows. The other 12 are build and lint tools that never reach the browser. Fixed in #624: all 15 are updated and `npm audit` finds nothing left.

## Secrets in the git history

gitleaks 8.30.1 went through all 1,319 commits of every branch, with `--redact`. It found 2 hits, both the same false positive: `ONE_TIME_PASSWORD_CHARACTERS` in `PasswordPolicy` and its old place in `UserService`, which is the alphabet one-time passwords are made from, not a key. No `.env`, key file or app password was ever committed. The Gmail app password stays in `backend/.env`, which git ignores, and the demo accounts' password is public on purpose.

## OWASP Top 10

What each category of the OWASP Top 10 (2021) got, and from what:

| Category | What we checked | Result |
| --- | --- | --- |
| A01 Broken Access Control | every endpoint as each role (ZAP), another student's profile, a teacher on someone else's edition, someone else's chat by REST and by websocket (manual tests 3, 4, 5, 9) | no hole found |
| A02 Cryptographic Failures | passwords stored with BCrypt (`SecurityIntegrationTest.passwordsUseBcrypt`), session cookie `HttpOnly` | fine. HTTPS is out of scope, the app isn't deployed |
| A03 Injection | SQL injection (ZAP, sqlmap), XSS (ZAP, manual test 6), CSV formulas, control characters | no SQL injection or XSS. #619, #620 |
| A04 Insecure Design | limits on what can be abused: tickets have one, logins don't | #617 |
| A05 Security Misconfiguration | headers on the backend and the frontend, cookie attributes, error answers | backend fine. #618, #621, #622 |
| A06 Vulnerable and Outdated Components | Trivy and npm audit | #623, #624 |
| A07 Identification and Authentication Failures | password guessing, session fixation, a session after logout and a failed login (manual tests 2, 7, `SecurityIntegrationTest`) | #617 |
| A08 Software and Data Integrity Failures | CSRF on REST and on the websocket (manual tests 1, 9) | fine |
| A09 Security Logging and Monitoring Failures | not checked, nothing is deployed to monitor | - |
| A10 Server-Side Request Forgery | the backend never fetches a URL a user gives it (its only outside calls are Google Meet links in `GoogleMeetLinkGenerator` and the mail server, both at fixed addresses) | not applicable |

## Running it again

1. Start the backend on an empty database: `DB_NAME=studymatch_zap ./mvnw spring-boot:run` (create the database first).
2. Start ZAP on another port than the backend, like `./zap.sh -port 8090`.
3. Import `http://localhost:8080/v3/api-docs` (Import > Import an OpenAPI Definition from a URL).
4. For a logged-in scan, log in through ZAP's proxy and add the two Replacer rules (Tools > Options > Replacer), then exclude the login, logout and password endpoints from the context.
5. Right-click `http://localhost:8080` > Attack > Active Scan, with the Default Policy.
6. Report > Generate Report, template "Traditional Markdown", into `docs/security/zap/`.
