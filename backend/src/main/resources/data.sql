-- StudyMatch demo data. None of these accounts are real, wipe the database before going live.
-- Runs on every startup (after Hibernate creates the tables), so every insert skips rows
-- that already exist. Users are identified by their personal email.
--
-- All demo accounts use the password: Demo1234
--   Admin    ana.admin@studymatch.com
--   Staff    sofia.staff@studymatch.com
--   Teacher  tiago.teacher@studymatch.com   Programming I/II, Databases, Software Quality (+ Inês' tutor application)
--   Teacher  marta.teacher@studymatch.com   Calculus I, Statistics, Project Management, Software Quality
--   Teacher  rui.teacher@studymatch.com     Software Engineering, UX Design
--   Students <number>@students.studymatch.com, numbers on a fresh database:
--     50003  Diogo Student     CS 3rd year, grades from last year, tutor of Programming I with study rooms
--     50006  Inês Duarte       CS 2nd year, best grades, pending tutor application
--     50007  João Pereira      CS 2nd year, failed Programming I, low attendance
--     50008  Beatriz Lopes     CS 1st year, working student statute (no attendance)
--     50009  Rafael Matos      CS 1st year, hasn't taken the personality test
--     50010  Carolina Reis     CS 1st year, first login (has to change the password)
--     50011  Miguel Sousa      Business Management 2nd year
--     50012  Leonor Faria      Communication Design 1st year
--     50013  Pedro Nunes       CS 2nd year, blocked account
--
-- Numbers come from user_sequence, the same counter the app uses, so real users
-- registered later continue after them. Lessons are only seeded in the past, since
-- attendance counts every lesson of the class.

-- schema fixes Hibernate's update doesn't do: it never drops a constraint the mapping stopped having

-- the unique (chat, user) on group chat members, from #226. someone leaving shifts the rest up a row at a time and
-- trips it halfway (#228)
ALTER TABLE IF EXISTS custom_chat_member DROP CONSTRAINT IF EXISTS uk6mbv7ca5nfft2nn86dslucu6l;

-- guest tickets have no author, #397 made the column not null (#366)
ALTER TABLE IF EXISTS ticket ALTER COLUMN author_number DROP NOT NULL;
ALTER TABLE IF EXISTS ticket_reply ALTER COLUMN author_number DROP NOT NULL;

-- the enum checks only list the values from when the table was made, so a new type would fail. the java enum
-- already says what goes in (#364)
ALTER TABLE IF EXISTS notification DROP CONSTRAINT IF EXISTS notification_type_check;
ALTER TABLE IF EXISTS notification DROP CONSTRAINT IF EXISTS notification_target_check;

-- a chat without a level of its own follows the chat level in the preferences (#458), so the column takes null.
-- the rows on ALL follow it too: most were just the old default, and the preferences start on ALL, so nothing
-- changes for anyone. once, while the column is still not null, or an ALL picked later would be lost. the body is
-- in single quotes because the script is split at every semicolon outside them
DO 'BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
      AND table_name = ''chat_settings'' AND column_name = ''notification_level'' AND is_nullable = ''NO'') THEN
    ALTER TABLE chat_settings ALTER COLUMN notification_level DROP NOT NULL;
    UPDATE chat_settings SET notification_level = NULL WHERE notification_level = ''ALL'';
  END IF;
END';

-- degrees and categories

INSERT INTO degree (name, curricular_years) VALUES
  ('Computer Science', 3),
  ('Business Management', 3),
  ('Communication Design', 3),
  ('Data Science', 2)
ON CONFLICT (name) DO NOTHING;

INSERT INTO category (name) VALUES
  ('Programming'),
  ('Mathematics'),
  ('Project Management'),
  ('Design')
ON CONFLICT (name) DO NOTHING;

-- rooms (#478): the campus model's teaching spaces, each pointing at its space on the map. nobody registers, edits or
-- moves rooms anymore, so the old grid columns go. the old demo rooms that aren't on the model go inactive once, in
-- the same start that drops the columns, so a room Staff turn back on later stays on (GR12)
UPDATE room SET active = false
WHERE space IS NULL AND EXISTS (SELECT 1 FROM information_schema.columns
  WHERE table_schema = current_schema() AND table_name = 'room' AND column_name = 'x');
ALTER TABLE IF EXISTS room DROP COLUMN IF EXISTS x;
ALTER TABLE IF EXISTS room DROP COLUMN IF EXISTS y;
ALTER TABLE IF EXISTS room DROP COLUMN IF EXISTS width;
ALTER TABLE IF EXISTS room DROP COLUMN IF EXISTS depth;
INSERT INTO room (code, building, floor, type, capacity, space, active) VALUES
  ('101', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s101', true),
  ('102', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s102', true),
  ('103', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s103', true),
  ('104', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s104', true),
  ('105', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s105', true),
  ('106', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s106', true),
  ('107', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s107', true),
  ('108', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s108', true),
  ('109', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s109', true),
  ('110', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s110', true),
  ('111', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s111', true),
  ('112', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s112', true),
  ('113', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s113', true),
  ('114', 'Edifício Principal', 1, 'AUDITORIUM', 120, 'p1/s114', true),
  ('Aula Magna', 'Edifício Principal', 1, 'AUDITORIUM', 300, 'p1/upt6', true),
  ('201', 'Edifício Principal', 2, 'AUDITORIUM', 100, 'p2/s201', true),
  ('207', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s207', true),
  ('210', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s210', true),
  ('203', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s203v0', true),
  ('204', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s204v0', true),
  ('208', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s208v0', true),
  ('209', 'Edifício Principal', 2, 'CLASSROOM', 30, 'p2/s209v0', true),
  ('306', 'Edifício Principal', 3, 'CLASSROOM', 30, 'p3/s306v0', true),
  ('307', 'Edifício Principal', 3, 'CLASSROOM', 30, 'p3/s307v0', true),
  ('401', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s401', true),
  ('402', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s402', true),
  ('403', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s403', true),
  ('404', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s404', true),
  ('405', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s405', true),
  ('406', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s406', true),
  ('407', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s407', true),
  ('410', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s410', true),
  ('411', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s411', true),
  ('412', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s412', true),
  ('413', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s413', true),
  ('414', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s414', true),
  ('415', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s415', true),
  ('416', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s416', true),
  ('417', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s417', true),
  ('418', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s418', true),
  ('419', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s419', true),
  ('420', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/s420', true),
  ('LI4', 'Edifício Principal', 4, 'LAB', 24, 'p4/upt0', true),
  ('421', 'Edifício Principal', 4, 'LAB', 24, 'p4/s421', true),
  ('4O1', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/aulaO0', true),
  ('4O2', 'Edifício Principal', 4, 'CLASSROOM', 30, 'p4/aulaO1', true),
  ('601', 'Edifício Principal', 6, 'LAB', 12, 'p6/s601v0', true),
  ('602', 'Edifício Principal', 6, 'LAB', 12, 'p6/s602v0', true),
  ('603', 'Edifício Principal', 6, 'LAB', 12, 'p6/s603v0', true),
  ('604', 'Edifício Principal', 6, 'LAB', 12, 'p6/s604v0', true),
  ('605', 'Edifício Principal', 6, 'LAB', 12, 'p6/s605v0', true),
  ('606', 'Edifício Principal', 6, 'LAB', 12, 'p6/s606v0', true),
  ('607', 'Edifício Principal', 6, 'LAB', 12, 'p6/s607v0', true),
  ('608', 'Edifício Principal', 6, 'LAB', 12, 'p6/s608v0', true),
  ('609', 'Edifício Principal', 6, 'LAB', 12, 'p6/s609v0', true),
  ('610', 'Edifício Principal', 6, 'LAB', 12, 'p6/s610v0', true),
  ('611', 'Edifício Principal', 6, 'LAB', 12, 'p6/s611v0', true),
  ('6O1', 'Edifício Principal', 6, 'LAB', 12, 'p6/ala0', true),
  ('6O2', 'Edifício Principal', 6, 'LAB', 12, 'p6/ala1', true),
  ('6O3', 'Edifício Principal', 6, 'LAB', 12, 'p6/ala2', true)
-- a room with the same code and no space yet becomes that space, keeping its id and what uses it
ON CONFLICT (code) DO UPDATE SET building = EXCLUDED.building, floor = EXCLUDED.floor, type = EXCLUDED.type,
  capacity = EXCLUDED.capacity, space = EXCLUDED.space, active = true
WHERE room.space IS NULL;

-- subjects and where they are in each degree

INSERT INTO subject (code, name, ects, category_id)
SELECT v.code, v.name, v.ects, c.id
FROM (VALUES
  ('PROG1', 'Programming I', 6, 'Programming'),
  ('PROG2', 'Programming II', 6, 'Programming'),
  ('DB', 'Databases', 6, 'Programming'),
  ('MATH1', 'Calculus I', 6, 'Mathematics'),
  ('STAT', 'Statistics', 5, 'Mathematics'),
  ('SE', 'Software Engineering', 6, 'Project Management'),
  ('SQ', 'Software Quality', 6, 'Project Management'),
  ('PM', 'Project Management', 5, 'Project Management'),
  ('UX', 'UX Design', 6, 'Design')
) AS v(code, name, ects, category)
JOIN category c ON c.name = v.category
ON CONFLICT (code) DO NOTHING;

INSERT INTO degree_subject (degree_id, subject_id, curricular_year, semester)
SELECT d.id, s.id, v.curricular_year, v.semester
FROM (VALUES
  ('Computer Science', 'PROG1', 1, 1),
  ('Computer Science', 'MATH1', 1, 1),
  ('Computer Science', 'PROG2', 1, 2),
  ('Computer Science', 'DB', 2, 1),
  ('Computer Science', 'STAT', 2, 1),
  ('Computer Science', 'SE', 2, 2),
  ('Computer Science', 'SQ', 3, 1),
  ('Computer Science', 'UX', 3, 1),
  ('Business Management', 'STAT', 1, 2),
  ('Business Management', 'PM', 2, 1),
  ('Communication Design', 'UX', 1, 1),
  ('Data Science', 'STAT', 1, 1),
  ('Data Science', 'DB', 1, 2)
) AS v(degree, code, curricular_year, semester)
JOIN degree d ON d.name = v.degree
JOIN subject s ON s.code = v.code
ON CONFLICT (degree_id, subject_id) DO NOTHING;

-- weekly plans (GR13), UX has none so Generate Schedule has something missing to show
INSERT INTO weekly_session (subject_id, position, minutes, room_type)
SELECT s.id, v.position, v.minutes, v.room_type
FROM (VALUES
  ('PROG1', 0, 120, 'CLASSROOM'),
  ('PROG1', 1, 120, 'LAB'),
  ('PROG2', 0, 90, 'CLASSROOM'),
  ('PROG2', 1, 180, 'LAB'),
  ('DB', 0, 120, 'CLASSROOM'),
  ('DB', 1, 120, 'LAB'),
  ('MATH1', 0, 90, 'AUDITORIUM'),
  ('MATH1', 1, 90, 'CLASSROOM'),
  ('STAT', 0, 120, 'CLASSROOM'),
  ('STAT', 1, 60, 'LAB'),
  ('SE', 0, 150, 'CLASSROOM'),
  ('SQ', 0, 120, 'CLASSROOM'),
  ('SQ', 1, 90, 'LAB'),
  ('PM', 0, 90, 'CLASSROOM')
) AS v(code, position, minutes, room_type)
JOIN subject s ON s.code = v.code
-- only subjects without a plan, so a plan Staff changed doesn't get the old sessions mixed back in
WHERE NOT EXISTS (SELECT 1 FROM weekly_session w WHERE w.subject_id = s.id);

-- accounts (students get their institutional email from their number further down)

INSERT INTO users (number, name, personal_email, institutional_email, password, account_status, must_change_password)
SELECT nextval('user_sequence'), v.name, v.personal_email, v.institutional_email,
  '$2a$10$ICLQF5.jMDjljQFJVzahlOjGMsXMhpwXsrYnjrL80I6APoOWCs6mO', v.account_status, v.must_change_password
FROM (VALUES
  (1, 'Ana Admin', 'ana.admin@example.com', 'ana.admin@studymatch.com', 'ACTIVE', false),
  (2, 'Sofia Staff', 'sofia.staff@example.com', 'sofia.staff@studymatch.com', 'ACTIVE', false),
  (3, 'Tiago Teacher', 'tiago.teacher@example.com', 'tiago.teacher@studymatch.com', 'ACTIVE', false),
  (4, 'Diogo Student', 'diogo.student@example.com', NULL, 'ACTIVE', false),
  (5, 'Marta Teacher', 'marta.teacher@example.com', 'marta.teacher@studymatch.com', 'ACTIVE', false),
  (6, 'Rui Teacher', 'rui.teacher@example.com', 'rui.teacher@studymatch.com', 'ACTIVE', false),
  (7, 'Inês Duarte', 'ines.duarte@example.com', NULL, 'ACTIVE', false),
  (8, 'João Pereira', 'joao.pereira@example.com', NULL, 'ACTIVE', false),
  (9, 'Beatriz Lopes', 'beatriz.lopes@example.com', NULL, 'ACTIVE', false),
  (10, 'Rafael Matos', 'rafael.matos@example.com', NULL, 'ACTIVE', false),
  (11, 'Carolina Reis', 'carolina.reis@example.com', NULL, 'ACTIVE', true),
  (12, 'Miguel Sousa', 'miguel.sousa@example.com', NULL, 'ACTIVE', false),
  (13, 'Leonor Faria', 'leonor.faria@example.com', NULL, 'ACTIVE', false),
  (14, 'Pedro Nunes', 'pedro.nunes@example.com', NULL, 'BLOCKED', false)
) AS v(position, name, personal_email, institutional_email, account_status, must_change_password)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.personal_email = v.personal_email)
ORDER BY v.position;

INSERT INTO admin (number)
SELECT number FROM users WHERE personal_email = 'ana.admin@example.com'
ON CONFLICT (number) DO NOTHING;

INSERT INTO staff (number)
SELECT number FROM users WHERE personal_email = 'sofia.staff@example.com'
ON CONFLICT (number) DO NOTHING;

INSERT INTO teacher (number)
SELECT number FROM users
WHERE personal_email IN ('tiago.teacher@example.com', 'marta.teacher@example.com', 'rui.teacher@example.com')
ON CONFLICT (number) DO NOTHING;

INSERT INTO student (number, degree_id, curricular_year, statute_type, statute_end_date, about_me)
SELECT u.number, d.id, v.curricular_year, v.statute_type, CAST(v.statute_end_date AS date), v.about_me
FROM (VALUES
  ('diogo.student@example.com', 'Computer Science', 3, NULL, NULL, 'Third year, happy to help with Programming I.'),
  ('ines.duarte@example.com', 'Computer Science', 2, NULL, NULL, 'I like clean code and long walks through stack traces.'),
  ('joao.pereira@example.com', 'Computer Science', 2, NULL, NULL, NULL),
  ('beatriz.lopes@example.com', 'Computer Science', 1, 'WORKING_STUDENT', '2027-07-31', 'Working part-time, studying at night.'),
  ('rafael.matos@example.com', 'Computer Science', 1, NULL, NULL, NULL),
  ('carolina.reis@example.com', 'Computer Science', 1, NULL, NULL, NULL),
  ('miguel.sousa@example.com', 'Business Management', 2, NULL, NULL, 'Spreadsheets are my love language.'),
  ('leonor.faria@example.com', 'Communication Design', 1, NULL, NULL, 'Illustration, typography and too many fonts.'),
  ('pedro.nunes@example.com', 'Computer Science', 2, NULL, NULL, NULL)
) AS v(personal_email, degree, curricular_year, statute_type, statute_end_date, about_me)
JOIN users u ON u.personal_email = v.personal_email
JOIN degree d ON d.name = v.degree
ON CONFLICT (number) DO NOTHING;

UPDATE users SET institutional_email = number || '@students.studymatch.com'
WHERE institutional_email IS NULL AND number IN (SELECT number FROM student);

-- profile details

INSERT INTO student_skills (student_number, skills)
SELECT u.number, v.skill
FROM (VALUES
  ('diogo.student@example.com', 'Java'),
  ('diogo.student@example.com', 'Spring Boot'),
  ('diogo.student@example.com', 'React'),
  ('ines.duarte@example.com', 'Python'),
  ('ines.duarte@example.com', 'SQL'),
  ('ines.duarte@example.com', 'TypeScript'),
  ('beatriz.lopes@example.com', 'Excel'),
  ('miguel.sousa@example.com', 'Excel'),
  ('miguel.sousa@example.com', 'Public speaking'),
  ('leonor.faria@example.com', 'Figma'),
  ('leonor.faria@example.com', 'Illustrator')
) AS v(personal_email, skill)
JOIN users u ON u.personal_email = v.personal_email
ON CONFLICT DO NOTHING;

INSERT INTO student_interests (student_number, interests)
SELECT u.number, v.interest
FROM (VALUES
  ('diogo.student@example.com', 'Games'),
  ('diogo.student@example.com', 'Open source'),
  ('ines.duarte@example.com', 'Machine learning'),
  ('ines.duarte@example.com', 'Chess'),
  ('miguel.sousa@example.com', 'Startups'),
  ('leonor.faria@example.com', 'Photography')
) AS v(personal_email, interest)
JOIN users u ON u.personal_email = v.personal_email
ON CONFLICT DO NOTHING;

INSERT INTO student_languages (student_number, languages)
SELECT u.number, v.language
FROM (VALUES
  ('diogo.student@example.com', 'PORTUGUESE'),
  ('diogo.student@example.com', 'ENGLISH'),
  ('ines.duarte@example.com', 'PORTUGUESE'),
  ('ines.duarte@example.com', 'ENGLISH'),
  ('ines.duarte@example.com', 'SPANISH'),
  ('joao.pereira@example.com', 'PORTUGUESE'),
  ('beatriz.lopes@example.com', 'PORTUGUESE'),
  ('miguel.sousa@example.com', 'PORTUGUESE'),
  ('miguel.sousa@example.com', 'FRENCH'),
  ('leonor.faria@example.com', 'PORTUGUESE'),
  ('leonor.faria@example.com', 'ENGLISH')
) AS v(personal_email, language)
JOIN users u ON u.personal_email = v.personal_email
ON CONFLICT DO NOTHING;

-- personality profiles (Big Five traits, 0 to 1). Ids are taken from the table's sequence first,
-- so each new profile can be linked back to its student in the same statement.
-- Rafael and Carolina have none, so they get the personality test.

WITH profile AS MATERIALIZED (
  SELECT s.number, nextval(pg_get_serial_sequence('personality_profile', 'id')) AS id,
    v.openness, v.conscientiousness, v.extraversion, v.agreeableness, v.neuroticism
  FROM (VALUES
    ('diogo.student@example.com', 0.75, 0.55, 0.65, 0.6, 0.4),
    ('ines.duarte@example.com', 0.6, 0.9, 0.45, 0.7, 0.3),
    ('joao.pereira@example.com', 0.75, 0.3, 0.35, 0.65, 0.6),
    ('beatriz.lopes@example.com', 0.4, 0.9, 0.55, 0.75, 0.35),
    ('miguel.sousa@example.com', 0.6, 0.7, 0.9, 0.55, 0.25),
    ('leonor.faria@example.com', 0.95, 0.6, 0.4, 0.7, 0.5),
    ('pedro.nunes@example.com', 0.5, 0.5, 0.5, 0.55, 0.45)
  ) AS v(personal_email, openness, conscientiousness, extraversion, agreeableness, neuroticism)
  JOIN users u ON u.personal_email = v.personal_email
  JOIN student s ON s.number = u.number
  WHERE s.personality_profile_id IS NULL),
inserted AS (
  INSERT INTO personality_profile (id, openness, conscientiousness, extraversion, agreeableness, neuroticism)
  SELECT id, openness, conscientiousness, extraversion, agreeableness, neuroticism FROM profile)
UPDATE student s SET personality_profile_id = p.id
FROM profile p
WHERE s.number = p.number;

-- academic years: 2025 is finished (grades), 2026 is the current one

INSERT INTO academic_year (start_year) VALUES (2025), (2026)
ON CONFLICT (start_year) DO NOTHING;

-- semester dates (#334): an update so a database that already has the years gets them too, and dates Staff
-- changed stay
UPDATE academic_year y
SET semester1_start = v.s1_start, semester1_end = v.s1_end, semester2_start = v.s2_start, semester2_end = v.s2_end
FROM (VALUES
  (2025, DATE '2025-09-15', DATE '2026-01-31', DATE '2026-02-16', DATE '2026-06-30'),
  (2026, DATE '2026-09-14', DATE '2027-01-30', DATE '2027-02-15', DATE '2027-06-30')
) AS v(start_year, s1_start, s1_end, s2_start, s2_end)
WHERE y.start_year = v.start_year AND y.semester1_start IS NULL;

INSERT INTO subject_edition (subject_id, academic_year)
SELECT s.id, v.academic_year
FROM (VALUES
  ('PROG1', 2025),
  ('MATH1', 2025),
  ('PROG2', 2025),
  ('STAT', 2025),
  ('PROG1', 2026),
  ('MATH1', 2026),
  ('DB', 2026),
  ('STAT', 2026),
  ('SE', 2026),
  ('SQ', 2026),
  ('UX', 2026),
  ('PM', 2026)
) AS v(code, academic_year)
JOIN subject s ON s.code = v.code
ON CONFLICT (subject_id, academic_year) DO NOTHING;

INSERT INTO subject_edition_teachers (subject_edition_id, teachers_number)
SELECT e.id, u.number
FROM (VALUES
  ('PROG1', 2025, 'tiago.teacher@example.com'),
  ('MATH1', 2025, 'marta.teacher@example.com'),
  ('PROG2', 2025, 'tiago.teacher@example.com'),
  ('STAT', 2025, 'marta.teacher@example.com'),
  ('PROG1', 2026, 'tiago.teacher@example.com'),
  ('MATH1', 2026, 'marta.teacher@example.com'),
  ('DB', 2026, 'tiago.teacher@example.com'),
  ('STAT', 2026, 'marta.teacher@example.com'),
  ('SE', 2026, 'rui.teacher@example.com'),
  ('SQ', 2026, 'tiago.teacher@example.com'),
  ('SQ', 2026, 'marta.teacher@example.com'),
  ('UX', 2026, 'rui.teacher@example.com'),
  ('PM', 2026, 'marta.teacher@example.com')
) AS v(code, academic_year, teacher_email)
JOIN subject s ON s.code = v.code
JOIN subject_edition e ON e.subject_id = s.id AND e.academic_year = v.academic_year
JOIN users u ON u.personal_email = v.teacher_email
ON CONFLICT DO NOTHING;

INSERT INTO class_section (subject_edition_id, code)
SELECT e.id, v.section
FROM (VALUES
  ('PROG1', 2025, 'T1'),
  ('MATH1', 2025, 'T1'),
  ('PROG2', 2025, 'T1'),
  ('STAT', 2025, 'T1'),
  ('PROG1', 2026, 'T1'),
  ('PROG1', 2026, 'T2'),
  ('MATH1', 2026, 'T1'),
  ('DB', 2026, 'T1'),
  ('DB', 2026, 'T2'),
  ('STAT', 2026, 'T1'),
  ('SE', 2026, 'T1'),
  ('SQ', 2026, 'T1'),
  ('UX', 2026, 'T1'),
  ('PM', 2026, 'T1')
) AS v(code, academic_year, section)
JOIN subject s ON s.code = v.code
JOIN subject_edition e ON e.subject_id = s.id AND e.academic_year = v.academic_year
ON CONFLICT (subject_edition_id, code) DO NOTHING;

-- teachers of this year's classes, only where Staff hasn't picked one yet
UPDATE class_section cs
SET teacher_number = u.number
FROM (VALUES
  ('PROG1', 'T1', 'tiago.teacher@example.com'),
  ('PROG1', 'T2', 'tiago.teacher@example.com'),
  ('MATH1', 'T1', 'marta.teacher@example.com'),
  ('DB', 'T1', 'tiago.teacher@example.com'),
  ('DB', 'T2', 'tiago.teacher@example.com'),
  ('STAT', 'T1', 'marta.teacher@example.com'),
  ('SE', 'T1', 'rui.teacher@example.com'),
  ('SQ', 'T1', 'tiago.teacher@example.com'),
  ('UX', 'T1', 'rui.teacher@example.com'),
  ('PM', 'T1', 'marta.teacher@example.com')
) AS v(code, section, teacher_email)
JOIN subject s ON s.code = v.code
JOIN subject_edition e ON e.subject_id = s.id AND e.academic_year = 2026
JOIN users u ON u.personal_email = v.teacher_email
WHERE cs.subject_edition_id = e.id AND cs.code = v.section AND cs.teacher_number IS NULL;

-- slots this year's teachers can't teach (GR13), only for a teacher who hasn't marked any. Rui has none, so he's
-- available all week
INSERT INTO unavailable_slot (teacher_number, academic_year, day, start_time)
SELECT u.number, 2026, v.day, v.start_time::time
FROM (VALUES
  ('tiago.teacher@example.com', 'MONDAY', '08:00'),
  ('tiago.teacher@example.com', 'MONDAY', '08:30'),
  ('tiago.teacher@example.com', 'MONDAY', '09:00'),
  ('tiago.teacher@example.com', 'MONDAY', '09:30'),
  ('marta.teacher@example.com', 'WEDNESDAY', '18:00'),
  ('marta.teacher@example.com', 'WEDNESDAY', '18:30'),
  ('marta.teacher@example.com', 'WEDNESDAY', '19:00'),
  ('marta.teacher@example.com', 'WEDNESDAY', '19:30')
) AS v(teacher_email, day, start_time)
JOIN users u ON u.personal_email = v.teacher_email
WHERE NOT EXISTS (
  SELECT 1 FROM unavailable_slot x WHERE x.teacher_number = u.number AND x.academic_year = 2026
);

-- enrolments: the 2025 ones are finished with a final grade, the 2026 ones are in progress

INSERT INTO enrolment (student_id, subject_edition_id, class_section_id, status, final_grade)
SELECT u.number, e.id, cs.id, v.status, v.final_grade
FROM (VALUES
  ('diogo.student@example.com', 'PROG2', 2025, 'T1', 'PASSED', 15),
  ('diogo.student@example.com', 'STAT', 2025, 'T1', 'PASSED', 13),
  ('diogo.student@example.com', 'SQ', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('diogo.student@example.com', 'UX', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('ines.duarte@example.com', 'PROG1', 2025, 'T1', 'PASSED', 18),
  ('ines.duarte@example.com', 'MATH1', 2025, 'T1', 'PASSED', 14),
  ('ines.duarte@example.com', 'PROG2', 2025, 'T1', 'PASSED', 17),
  ('ines.duarte@example.com', 'DB', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('ines.duarte@example.com', 'STAT', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('ines.duarte@example.com', 'SE', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('joao.pereira@example.com', 'PROG1', 2025, 'T1', 'FAILED', 7),
  ('joao.pereira@example.com', 'MATH1', 2025, 'T1', 'PASSED', 11),
  ('joao.pereira@example.com', 'PROG1', 2026, 'T2', 'IN_PROGRESS', NULL),
  ('joao.pereira@example.com', 'DB', 2026, 'T2', 'IN_PROGRESS', NULL),
  ('joao.pereira@example.com', 'STAT', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('beatriz.lopes@example.com', 'PROG1', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('beatriz.lopes@example.com', 'MATH1', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('rafael.matos@example.com', 'PROG1', 2026, 'T2', 'IN_PROGRESS', NULL),
  ('rafael.matos@example.com', 'MATH1', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('carolina.reis@example.com', 'PROG1', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('carolina.reis@example.com', 'MATH1', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('miguel.sousa@example.com', 'STAT', 2025, 'T1', 'PASSED', 12),
  ('miguel.sousa@example.com', 'PM', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('leonor.faria@example.com', 'UX', 2026, 'T1', 'IN_PROGRESS', NULL),
  ('pedro.nunes@example.com', 'DB', 2026, 'T1', 'IN_PROGRESS', NULL)
) AS v(personal_email, code, academic_year, section, status, final_grade)
JOIN users u ON u.personal_email = v.personal_email
JOIN subject s ON s.code = v.code
JOIN subject_edition e ON e.subject_id = s.id AND e.academic_year = v.academic_year
JOIN class_section cs ON cs.subject_edition_id = e.id AND cs.code = v.section
ON CONFLICT (student_id, subject_edition_id) DO NOTHING;

-- lessons: 4 weekly lessons per 2026 class, all already given (the weekday depends on the class)

INSERT INTO lesson (class_section_id, starts_at, attendance_registered)
SELECT cs.id, TIMESTAMP '2026-09-21 09:00' + (cs.id % 5) * INTERVAL '1 day' + week * INTERVAL '7 days', true
FROM class_section cs
JOIN subject_edition e ON e.id = cs.subject_edition_id
CROSS JOIN generate_series(0, 3) AS week
WHERE e.academic_year = 2026
ON CONFLICT (class_section_id, starts_at) DO NOTHING;

-- a lesson without an end only exists because its attendance was saved, fixes DBs from before the column
UPDATE lesson SET attendance_registered = true WHERE ends_at IS NULL AND NOT attendance_registered;
-- a published lesson from before lessons had their weekly session (#456) gets the one published at its day and time
UPDATE lesson l SET session = e.session
FROM schedule_entry e JOIN schedule s ON s.id = e.schedule_id
WHERE l.session IS NULL AND l.ends_at IS NOT NULL AND s.status = 'PUBLISHED'
  AND e.class_section_id = l.class_section_id AND e.day = trim(to_char(l.starts_at, 'FMDAY'))
  AND e.start_time = CAST(l.starts_at AS time);

-- absences: the student misses the first <lessons> lessons of that subject

INSERT INTO absence (enrolment_id, lesson_id, justified)
SELECT en.id, l.id, v.justified
FROM (VALUES
  ('diogo.student@example.com', 'SQ', 1, true),
  ('diogo.student@example.com', 'UX', 1, false),
  ('ines.duarte@example.com', 'SE', 1, false),
  ('joao.pereira@example.com', 'PROG1', 2, false),
  ('joao.pereira@example.com', 'DB', 3, false),
  ('joao.pereira@example.com', 'STAT', 2, false),
  ('rafael.matos@example.com', 'MATH1', 1, false),
  ('leonor.faria@example.com', 'UX', 1, false)
) AS v(personal_email, code, lessons, justified)
JOIN users u ON u.personal_email = v.personal_email
JOIN subject s ON s.code = v.code
JOIN subject_edition e ON e.subject_id = s.id AND e.academic_year = 2026
JOIN enrolment en ON en.student_id = u.number AND en.subject_edition_id = e.id
JOIN LATERAL (
  SELECT id FROM lesson WHERE class_section_id = en.class_section_id ORDER BY starts_at LIMIT v.lessons
) AS l ON true
ON CONFLICT (lesson_id, enrolment_id) DO NOTHING;

-- tutoring: Diogo is an approved tutor of Programming I, Inês is waiting for an answer

INSERT INTO tutor_application (student_number, subject_id, status, motivation, submitted_at, decided_at, decided_by_number)
SELECT u.number, s.id, v.status, v.motivation, CAST(v.submitted_at AS timestamp), CAST(v.decided_at AS timestamp), t.number
FROM (VALUES
  ('diogo.student@example.com', 'PROG1', 'APPROVED', 'I passed Programming I and II and like explaining things.',
    '2026-09-25 10:00', '2026-09-26 15:00', 'tiago.teacher@example.com'),
  ('ines.duarte@example.com', 'PROG1', 'PENDING', 'Got an 18 last year and I want to help first years get started.',
    '2026-10-14 18:30', NULL, NULL)
) AS v(personal_email, code, status, motivation, submitted_at, decided_at, decided_by_email)
JOIN users u ON u.personal_email = v.personal_email
JOIN subject s ON s.code = v.code
LEFT JOIN users t ON t.personal_email = v.decided_by_email
WHERE NOT EXISTS (SELECT 1 FROM tutor_application a WHERE a.student_number = u.number AND a.subject_id = s.id);

INSERT INTO tutor_role (application_id, student_id, subject_id)
SELECT a.id, a.student_number, a.subject_id
FROM tutor_application a
JOIN users u ON u.number = a.student_number
JOIN subject s ON s.id = a.subject_id
WHERE u.personal_email = 'diogo.student@example.com' AND s.code = 'PROG1' AND a.status = 'APPROVED'
ON CONFLICT DO NOTHING;

-- study rooms are dated from today, so there's always a past one and an upcoming one

INSERT INTO study_room (tutor_role_id, description, capacity, link, starts_at, ends_at, status)
SELECT r.id, v.description, v.capacity, v.link,
  CAST(CURRENT_DATE AS timestamp) + v.starts_in, CAST(CURRENT_DATE AS timestamp) + v.starts_in + INTERVAL '90 minutes', v.status
FROM (VALUES
  ('Loops and functions before the first test', 6, 'https://meet.google.com/prg-loop-fun', INTERVAL '-5 days 18 hours', 'COMPLETED'),
  ('Solving last year''s Programming I exam', 8, 'https://meet.google.com/prg-exam-rev', INTERVAL '3 days 18 hours', 'SCHEDULED')
) AS v(description, capacity, link, starts_in, status)
CROSS JOIN tutor_role r
JOIN users u ON u.number = r.student_id
JOIN subject s ON s.id = r.subject_id
WHERE u.personal_email = 'diogo.student@example.com' AND s.code = 'PROG1'
  AND NOT EXISTS (SELECT 1 FROM study_room sr WHERE sr.tutor_role_id = r.id AND sr.description = v.description);

INSERT INTO participation (study_room_id, student_id, joined_at, attended)
SELECT sr.id, u.number, sr.starts_at - INTERVAL '2 days', v.attended
FROM (VALUES
  ('Loops and functions before the first test', 'beatriz.lopes@example.com', true),
  ('Loops and functions before the first test', 'rafael.matos@example.com', true),
  ('Loops and functions before the first test', 'joao.pereira@example.com', false),
  ('Solving last year''s Programming I exam', 'beatriz.lopes@example.com', false),
  ('Solving last year''s Programming I exam', 'rafael.matos@example.com', false),
  ('Solving last year''s Programming I exam', 'carolina.reis@example.com', false)
) AS v(description, personal_email, attended)
JOIN study_room sr ON sr.description = v.description
JOIN users u ON u.personal_email = v.personal_email
ON CONFLICT (study_room_id, student_id) DO NOTHING;

INSERT INTO rating (participation_id, stars, comment, rated_at)
SELECT p.id, v.stars, v.comment, sr.ends_at + INTERVAL '1 hour'
FROM (VALUES
  ('beatriz.lopes@example.com', 5, 'Clear explanations, the exercises helped a lot.'),
  ('rafael.matos@example.com', 4, NULL)
) AS v(personal_email, stars, comment)
JOIN users u ON u.personal_email = v.personal_email
JOIN study_room sr ON sr.description = 'Loops and functions before the first test'
JOIN participation p ON p.study_room_id = sr.id AND p.student_id = u.number
ON CONFLICT (participation_id) DO NOTHING;

INSERT INTO earned_achievement (student_id, achievement, earned_at, verification_code)
SELECT u.number, 'FIRST_STUDYROOM', CAST(CURRENT_DATE AS timestamp) - INTERVAL '5 days' + INTERVAL '20 hours', CAST(gen_random_uuid() AS varchar)
FROM users u
WHERE u.personal_email = 'diogo.student@example.com'
ON CONFLICT DO NOTHING;
