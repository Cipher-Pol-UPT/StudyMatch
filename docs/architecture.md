# Architecture

StudyMatch is two applications and a database. The frontend is a React single-page app, the backend is a Spring Boot REST API, and PostgreSQL stores everything. Locally, PostgreSQL and Mailpit (a fake mail server) run in Docker; the backend and frontend run on your machine.

```mermaid
flowchart TD
    subgraph Browser["Browser (localhost:5173)"]
        Pages["Pages and studymatch-ui components"] --> Client["api/client.ts"]
    end

    Client -- "/api/... (Vite proxy, /api removed)" --> Filters

    subgraph Backend["Spring Boot (localhost:8080)"]
        Filters["Security filter chain: session, CSRF, AccountStateFilter"] --> Controllers
        Controllers --> Services
        Services --> Repositories
        Services --> Models["JPA models"]
        Repositories --> Models
        Services --> Utils["utils: CSV readers, EmailSender"]
    end

    Repositories --> DB[("PostgreSQL 17")]
    Utils --> Mail["Mailpit / SMTP"]
```

## The layers

| Layer | Where | What it does | What it doesn't do |
| --- | --- | --- | --- |
| Pages and components | `frontend/src/pages`, `frontend/src/studymatch-ui` | Show data and forms, translate error codes into text | Business rules. A form can check a field early for a quicker message, but the backend checks it again |
| API client | `frontend/src/api` | One function per endpoint. `client.ts` adds the `/api` prefix and the CSRF header, and turns an error response into a `BackendError` | Decide anything from the data |
| Security filter chain | `backend/.../security` | Checks the session, the CSRF token and the account's state before any controller runs | Role checks per endpoint (those are on the controllers) |
| Controllers | `backend/.../controllers` | Map a URL to a service call, check the role with `@PreAuthorize`, validate the body with `@Valid`, pick the HTTP status | Business rules, database access |
| Services | `backend/.../services` | The business rules and transactions. One service per entity | Use another entity's repository (they call that entity's service instead) |
| Repositories | `backend/.../repositories` | Spring Data interfaces, mostly derived queries like `findBySubjectEditionId` | Logic |
| Models | `backend/.../models` | JPA entities. The rules about a single object live here (see below) | Know about HTTP or other services |
| DTOs | `backend/.../dtos` | Records for what comes in (with validation annotations) and what goes out. Entities never leave the backend | Logic beyond building themselves from a model |

The frontend never talks to the database and the controllers never talk to repositories. Every request goes through the same path, which is why the integration tests can test a whole use case with one HTTP call.

## Where the business rules live

There are two places. Which one depends on whether the rule needs the database.

**Rules about one object live in the model**, usually in its constructor or setter, and they throw a `StudyMatchException` with an error code. A `StudyRoom` can't start in the past or end before it starts. A `GroupingRule` needs groups of at least 2, with the optimal size between the minimum and the maximum. A `Rating` needs confirmed attendance and has to come within 7 days of the session ending. `PersonalityProfile.fromAnswers` turns the 20 answers into the five scores. These rules hold whoever creates the object, and they're tested with plain JUnit, without Spring.

**Rules that need the database or several objects live in the service.** Is this assignment name already taken in the edition? Do the weights go over 100%? Has the student already passed this subject? Is every assignment graded, so the final grade can be set?

Controllers and the frontend have no business rules. The only check a controller makes itself is the role, through `@PreAuthorize`. "Only the teachers of this edition" is a service method (`SubjectEditionService.checkTaughtBy`) that the controller calls first.

## One request, start to finish

A teacher grading a student (`PUT /subject-editions/{id}/assignments/{assignmentId}/grades/{studentNumber}`) goes through every layer:

```mermaid
sequenceDiagram
    participant UI as Grade sheet page
    participant F as Security filters
    participant C as SubjectEditionController
    participant S as GradeService
    participant DB as PostgreSQL

    UI->>F: PUT { "value": 14.5 }, session cookie + X-XSRF-TOKEN
    F->>F: session valid? CSRF token matches? account not blocked?
    F->>C: request
    C->>C: @PreAuthorize TEACHER, @Valid (0 to 20, 2 decimals)
    C->>S: checkTaughtBy, then gradeStudent
    S->>DB: lock the edition, load assignment and enrolment
    S->>DB: save the grade
    S->>S: every assignment graded and weights = 100%? set the final grade (GR2)
    S-->>C: GradeResponseDTO
    C-->>UI: 200 with the student's updated row
```

If anything fails on the way, a `StudyMatchException` goes up to `GlobalExceptionHandler`, which answers with the code's HTTP status and `{ "code": "STUDENT_NOT_ENROLLED", "params": { "number": 50007 } }`. The frontend shows `errors.STUDENT_NOT_ENROLLED` from `en.json` or `pt.json`. More on error codes in [conventions.md](conventions.md#error-codes).

## How the frontend talks to the backend

The frontend calls `/api/...` on its own origin, and Vite's dev server forwards those calls to `localhost:8080` without the `/api` part. To the browser, everything comes from `localhost:5173`, so there's no CORS in development. CORS is still configured on the backend for the frontend URL (`studymatch.frontend-url`) for when they're served from different places.

### Login and the session

We use a server-side session, not JWT. `POST /users/login` checks the institutional email and the BCrypt hash, then stores the login in the HTTP session. The browser keeps the session cookie (`JSESSIONID`, HttpOnly, SameSite=Lax) and sends it with every request; the frontend's JavaScript never sees it. The session id changes on login and on password change, so an id someone saw before can't be reused. `POST /users/logout` ends the session (204).

We picked sessions because the browser handles the cookie and logging out really ends the session on the server. A JWT stays valid until it expires and has to be stored somewhere JavaScript can read it.

Unknown frontend addresses show a translated 404 at the requested URL (#513). Its home link returns to `/`. Guests can still sign in from a valid workspace link and continue at that address. Once signed in, a route that belongs to a different role shows the 404 if the current role has no matching page.

### CSRF

A session cookie is sent automatically, so another website could make your browser send a POST to StudyMatch with your session. To stop that, the backend uses Spring Security's `csrf.spa()`: it sets an `XSRF-TOKEN` cookie that JavaScript can read (SameSite=Lax like the session's, from Tomcat's cookie processor in `CookieConfig`, since this cookie doesn't read the session property), and every POST, PUT, PATCH or DELETE has to send the same value back in the `X-XSRF-TOKEN` header. `client.ts` does that on every request. Another site can make the browser send our cookies, but it can't read them, so it can't fill in the header. A missing or wrong token gets 403 `CSRF_TOKEN_INVALID`.

Swagger UI does the same thing (`springdoc.swagger-ui.csrf.enabled=true`), so "Try it out" works after logging in through `POST /users/login` on the same page.

### Account state

`AccountStateFilter` runs after Spring Security has identified the user, on every request:

| Situation | What the user can still do | Anything else gets |
| --- | --- | --- |
| Account blocked | nothing, the session is ended | 403 `ACCOUNT_BLOCKED` |
| First login, password not changed yet | `GET /users/me`, `PUT /users/change-password` | 403 `PASSWORD_CHANGE_REQUIRED` |
| Student without this year's personality test (GR1) | the two above, `POST /students/personality-test` and everything under `/tickets/`, so a student stuck on the test can still ask for help (#362) | 403 `PERSONALITY_TEST_REQUIRED` |

`GET /users/me` returns `mustChangePassword` and `personalityTestRequired`, and the frontend uses them to send the user to the right page.

Not logged in at all gets 401 `UNAUTHENTICATED`, except for `POST /users/login`, `/users/forgot-password`, `/users/reset-password` and the API docs. Errors from the security layer are written by `SecurityErrorWriter` in the same JSON shape as every other error.

### Live updates

Chats need the server to tell the browser about a new message without the browser asking, and a normal request can't do that. So the backend also has a WebSocket at `/ws`, a connection that stays open. It speaks STOMP, a small protocol on top of WebSocket that adds subscribing to a destination and sending to one. Spring's in-memory broker keeps track of who is subscribed to what.

The WebSocket mostly pushes: the only thing the browser sends over it is that the user is typing. Sending, editing and deleting a message are normal REST requests, with the same validation, error codes and tests as everything else. When one of them changes a chat, the service publishes a `ChatEvent` (or a `UserChatEvent` for one user's chat list) and `ChatEventRelay` pushes it. The relay listens with `@TransactionalEventListener`, which waits for the transaction to commit, so a change that rolls back is never pushed.

| Destination | Who gets it | Events |
| --- | --- | --- |
| `/topic/chats/{id}` | the members who have a DM open | `MESSAGE_CREATED`, `MESSAGE_EDITED`, `MESSAGE_DELETED`, `TYPING` |
| `/user/queue/chats` | only that user | `CHAT_UPDATED`, `CHAT_EDITED`, `CHAT_ADDED`, `CHAT_READ`, `MESSAGE_EDITED`, `MESSAGE_DELETED`, `CHAT_REMOVED`, `USER_ONLINE`, `USER_OFFLINE` |
| `/user/queue/chats/{id}` | only that user, with the chat open | `MESSAGE_REACTED`, the topic's events for a group chat, and those for a DM message hidden from another member |

Every push looks like `{ "type": ..., "payload": ... }`. Sending a message pushes `MESSAGE_CREATED` to the chat's topic and `CHAT_UPDATED` to each member's queue, both with the message as the payload, so the open chat adds it and the chat list moves that chat to the top. When a chat shows up in someone's list without a new message bringing it, `CHAT_ADDED` goes to their queue with the chat's row as the payload, so the list adds it. Creating a group chat sends it to every member, the creator's other tabs included, and adding members sends it to the people added, with the last message and nothing unread. The members already in get nothing, so a member list on screen doesn't change when someone else adds people. Removing and leaving are the same for the members who stay, a new owner included, who only finds out from the list. The frontend asks `GET /chats/{id}/members` again when it shows the list. Renaming a group chat or changing its picture pushes `CHAT_EDITED` with `{ chatId, name, picture, pictureUpdatedAt }` to every member's queue, the editor's other tabs included, so the list and the open chat swap them. Like the list row, `picture` only says whether there is one. The image is cached for 5 minutes, so the frontend puts `pictureUpdatedAt`, which the list row has too, in its URL as `?v=`. A new picture is a new URL, even after a reload, and a rename isn't. It's null without a picture, or for one set before the date was kept, until it's swapped. Edits take the same lock as member changes: saving the chat writes its whole row back, owner included, and a rename at the same moment as the owner leaving would otherwise put the old owner back. Editing pushes `MESSAGE_EDITED` with the edited message to the chat's topic and to each member's queue, so the open chat swaps the text and the chat list swaps the preview if it's the latest message. The chat doesn't move up and nobody is notified, since an edit notifies no one (GR10). Deleting pushes `MESSAGE_DELETED` with `{ chatId, messageId }` to the chat's topic and to each member's queue: the open chat drops the message, and the chat list reloads, since the chat's preview and unread count may have changed. Marking a chat as read pushes `CHAT_READ` with the chat's id to that user only, so their other tabs clear its badge. A DM to someone who blocked the sender is hidden from them (GR9), so it skips the topic, where a tab they opened before blocking still listens, and goes as a `MemberChatEvent` to the sender's `/user/queue/chats/{id}` instead. Editing or deleting a hidden message works the same way, and the member it's hidden from doesn't get it on their chat list either. A reply quoting a hidden message isn't hidden itself, but only its author may see the quote, so it skips the topic as well and goes to each of the two with their own version. There are no events for quotes: an open chat updates or drops them from the `MESSAGE_EDITED` and `MESSAGE_DELETED` of the original. Reacting pushes `MESSAGE_REACTED` with `{ chatId, messageId, user, emoji }`, which replaces that person's reaction to the message. A null `emoji` means they took it off. It always goes to each member's `/user/queue/chats/{id}`, in DMs too, since a reaction can be hidden from the blocker. Only the change is sent, so two people reacting at once can't overwrite each other, and an edit's `MESSAGE_EDITED` has no reactions. A `MESSAGE_REACTED` goes out after its commit, so someone changing theirs twice very quickly could in theory have the two arrive swapped until the chat is loaded again. A group chat never uses the topic: its messages and typing go as a `MemberChatEvent` to each member's `/user/queue/chats/{id}`. The interceptor only checks membership when a tab subscribes, so a removed member's open tab would keep hearing the topic. Going to each current member means nothing sent after the removal reaches them (GR8), whatever their client does, and they get `CHAT_REMOVED` with the chat's id so their list drops it. Leaving sends the same to the user's own queue, for their other tabs. The one gap is a send already running when someone is removed or leaves: sending isn't locked like member changes are, so if it read the members before that committed, its message can still reach them, even after `CHAT_REMOVED`. A lock on every send to close that isn't worth it, and the history is closed to them either way. Not locking it also shows when the last member leaves: a message sent or a chat opened at that moment, from another of their tabs or by someone who just left, still points at the chat being deleted. The database refuses one of the two, which answers 500 and changes nothing. Trying again, the leave goes through, and the send or the read gets a 404 if the chat is gone. A DM's members never change, so it keeps the topic and sends each event once. `/app` is for frames the browser sends to the server, which only typing uses.

Typing and online status are never saved. While the user types, the browser sends an empty frame to `/app/chats/{id}/typing` every few seconds. `ChatController.typing` checks they're a member with `getChatFor`, drops the frame if not, and pushes `TYPING` with `{ chatId, user }` to the chat's topic, or to each member in a group chat. In a DM where the other member blocked the sender the frame is dropped too, since the blocker's old tab may still listen to the topic (GR9). There is no "stopped typing" event: the frontend hides it after 5 seconds without another one, or when that person's message arrives. Online means having at least one WebSocket open. `PresenceListener` hears Spring's connect and disconnect events and tells `ChatService`, which counts each user's open sessions in `PresenceTracker`, a map in memory. The first tab pushes `USER_ONLINE` with the user's number to everyone they share a chat with, and the last tab closing pushes `USER_OFFLINE`. A second tab pushes nothing. The chat list gets who is online on its first load from `GET /chats/online`. Nobody gets `USER_ONLINE` about the people they just got a group chat with, so the frontend asks `GET /chats/online` again on `CHAT_ADDED`. A blocker and the person they blocked never see each other's online state, in the pushes or the list, so a dot that stops changing can't give the block away (GR9).

The checks happen in three places:

1. The handshake is a normal HTTP request, so it goes through the filter chain above with the session cookie. Only Students and Teachers get through (GR8). Staff and Admin get 403, and someone not logged in gets 401.
2. `WebSocketSecurityConfig` puts Spring Security on every STOMP frame. CONNECT has to carry the `X-XSRF-TOKEN` header with the cookie's value, the same as a POST. After that the browser can only subscribe to a chat topic with a numeric id or its own queues and send to `/app`; anything else is refused, so nobody can send straight to `/topic/chats/5` and fake a message.
3. `ChatSubscriptionInterceptor` refuses a SUBSCRIBE to a chat the user isn't a member of, using the same check as the REST endpoints (`ChatService.getChatFor`). It also refuses any other `/topic` destination, because the broker reads `*`, `**` or `{id}` in a subscription as a pattern, and `/topic/chats/*` would get every chat's messages. The browser gets an ERROR frame.

Spring's default CSRF check for WebSockets wants the masked token it puts in server-rendered forms, and our frontend only has the cookie's value. We swapped in the plain check (`CsrfChannelInterceptor`), which compares that value, the same thing `csrf.spa()` accepts on REST.

On the frontend, `api/chatSocket.ts` holds the one connection, at `/api/ws` like every other call (Vite's proxy has `ws: true` so it forwards the WebSocket too). `App.tsx` opens it once a Student or Teacher is logged in with their password changed and the personality test done, and closes it on logout. If the connection drops, stompjs reconnects every 5 seconds, reads the CSRF cookie again and makes every subscription again, because the server forgets them with the old connection. Screens don't touch the connection: they use `useChatEvents(chatId, onEvent)` or `useChatListEvents(onEvent)` from `hooks/useChatEvents.ts`, which listen while the component is on screen.

## Persistence

We use JPA with Hibernate, and `ddl-auto=update` creates and extends the tables from the models when the backend starts. It never drops or renames columns, so after renaming a field the old column stays behind. It doesn't update the check constraint Hibernate puts on an enum column either, so after adding a value to an enum (like `CANCELLED` for tutor applications) an older database still refuses it. `docker compose down -v` gives you a clean database.

The four kinds of user use `JOINED` inheritance: a `users` table with what every account has, and `admin`, `staff`, `teacher` and `student` tables with the rest.

A message's files are in Postgres, in two tables. `attachment` has the name, type and size, which every list of messages shows, and `attachment_file` has the bytes, under the same id. Hibernate loads all the columns of an entity, so with one table opening a chat would load every file in it. The foreign keys cascade, so deleting a message, or a whole chat's, deletes its files in the same transaction. The upload limit in `application.properties` is 51 MB for the request: five files of 10 MB and the form around them. Each kind of file checks its own limit in code (10 MB for attachments, 1 MB for CSV imports), because Spring's limit per file stops the request before we know which file it was.

`open-in-view` is off, so lazy relations only load inside a service's transaction. A controller that touches one gets an exception instead of a hidden extra query. That's one reason services return DTOs and not entities.

Enrolling students, creating an assignment and grading lock the subject edition row (`SubjectEditionRepository.findLockedById`, `PESSIMISTIC_WRITE`) until the transaction ends. Without the lock, two Staff could enrol the same student at the same moment, or two grades for the same student could both miss setting the final grade. Unique columns (emails, codes, names) catch what's left: if two requests pass the "already exists?" check at once, the second insert fails and the service turns that into the same `..._ALREADY_EXISTS` code.

`data.sql` runs after Hibernate on every start and skips rows that already exist. The `test` profile turns it off, because the tests create their own data. The demo lesson seed uses each weekly session's duration, with a two-hour classroom fallback for subjects without a plan (#678). It assigns an active room of the required type when one is free for the full lesson. A lesson keeps its end time when all rooms of its type are occupied and its room is left empty. The seed adds only past starts and respects days off.

## Email

`EmailSender` sends through Spring Mail: account credentials, new one-time passwords and password reset codes. With the StudyMatch Gmail login and app password in `backend/.env` or the environment, `GmailDefaults` (an `EnvironmentPostProcessor`, registered in `META-INF/spring.factories`) points the other `MAIL_*` variables at Gmail and sends from the account's own address, since Gmail refuses any other (see the README). Any `MAIL_*` variable that is set still wins. Without a login it goes to Mailpit (http://localhost:8025). When an account is created, the account is committed before the email is sent, so a mail failure never undoes it. The response says `emailSent: false` and Staff can resend the credentials later.
