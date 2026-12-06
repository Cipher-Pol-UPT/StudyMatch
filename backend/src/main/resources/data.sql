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
--     50003  Diogo Student     CS 3rd year, grades from last year, tutor of Programming I with study rooms, developer badge
--     50006  Inês Duarte       CS 2nd year, best grades, pending tutor application
--     50007  João Pereira      CS 2nd year, failed Programming I, low attendance
--     50008  Beatriz Lopes     CS 1st year, working student statute (no attendance)
--     50009  Rafael Matos      CS 1st year, hasn't taken the personality test
--     50010  Carolina Reis     CS 1st year, first login (has to change the password)
--     50011  Miguel Sousa      Business Management 2nd year
--     50012  Leonor Faria      Communication Design 1st year
--     50013  Pedro Nunes       CS 2nd year, blocked account
--
--   More Staff: carla.mendes, paulo.guedes and sandra.vaz @studymatch.com, and another Admin, helder.campos
--
-- Around them is a generated university (#504): about 2,500 students in 11 degrees, 150 teachers and over 300
-- subjects with three years of editions, grades, groups, lessons, tutors, StudyRooms, chats and tickets. Students log
-- in with their number like above, teachers with their first name and last surname (francisca.lopes@studymatch.com,
-- with a 2 after it when two share it), all with Demo1234.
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

-- Hibernate's enum checks only list the values from when the table was made. Drop them on upgrade so new
-- notification types (#364), home cards (#543), stickers (#553) and preference categories (#680) can be saved.
-- Java validates the enum values.
ALTER TABLE IF EXISTS notification DROP CONSTRAINT IF EXISTS notification_type_check;
ALTER TABLE IF EXISTS notification DROP CONSTRAINT IF EXISTS notification_target_check;
ALTER TABLE IF EXISTS user_preferences_off DROP CONSTRAINT IF EXISTS user_preferences_off_off_categories_check;
ALTER TABLE IF EXISTS home_layout_order DROP CONSTRAINT IF EXISTS home_layout_order_card_check;
ALTER TABLE IF EXISTS home_layout_hidden DROP CONSTRAINT IF EXISTS home_layout_hidden_card_check;
ALTER TABLE IF EXISTS message DROP CONSTRAINT IF EXISTS message_sticker_check;
ALTER TABLE IF EXISTS store_item_stickers DROP CONSTRAINT IF EXISTS store_item_stickers_sticker_check;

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
  ('Data Science', 2),
  ('Law', 4),
  ('Psychology', 3),
  ('Economics', 3),
  ('Tourism', 3),
  ('International Relations', 3),
  ('Accounting and Finance', 3),
  ('Education Sciences', 3)
ON CONFLICT (name) DO NOTHING;

INSERT INTO category (name) VALUES
  ('Programming'),
  ('Mathematics'),
  ('Project Management'),
  ('Design'),
  ('Computer Systems'),
  ('Data and AI'),
  ('Management'),
  ('Economics'),
  ('Accounting and Finance'),
  ('Law'),
  ('Psychology'),
  ('Social Sciences'),
  ('Humanities'),
  ('Languages'),
  ('Communication'),
  ('Tourism'),
  ('Education')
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
  (14, 'Pedro Nunes', 'pedro.nunes@example.com', NULL, 'BLOCKED', false),
  (15, 'Carla Mendes', 'carla.mendes@example.com', 'carla.mendes@studymatch.com', 'ACTIVE', false),
  (16, 'Paulo Guedes', 'paulo.guedes@example.com', 'paulo.guedes@studymatch.com', 'ACTIVE', false),
  (17, 'Sandra Vaz', 'sandra.vaz@example.com', 'sandra.vaz@studymatch.com', 'ACTIVE', false),
  (18, 'Hélder Campos', 'helder.campos@example.com', 'helder.campos@studymatch.com', 'ACTIVE', false)
) AS v(position, name, personal_email, institutional_email, account_status, must_change_password)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.personal_email = v.personal_email)
ORDER BY v.position;

INSERT INTO admin (number)
SELECT number FROM users WHERE personal_email IN ('ana.admin@example.com', 'helder.campos@example.com')
ON CONFLICT (number) DO NOTHING;

INSERT INTO staff (number)
SELECT number FROM users
WHERE personal_email IN ('sofia.staff@example.com', 'carla.mendes@example.com', 'paulo.guedes@example.com',
  'sandra.vaz@example.com')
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

-- Diogo has the developer badge (#545), to try it locally. The live database gets it from backend/scripts/developers.sql
UPDATE users SET developer = true WHERE personal_email = 'diogo.student@example.com' AND NOT developer;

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

-- profile links (#547): made-up usernames, the website on example.com and a Spotify editorial playlist, so nothing
-- points at a real person
INSERT INTO student_links (student_number, platform, link)
SELECT u.number, v.platform, v.link
FROM (VALUES
  ('diogo.student@example.com', 'GITHUB', 'diogo-studymatch-demo'),
  ('diogo.student@example.com', 'LINKEDIN', 'diogo-studymatch-demo'),
  ('diogo.student@example.com', 'DISCORD', 'diogo.studymatch.demo'),
  ('diogo.student@example.com', 'STEAM', 'diogo_studymatch_demo'),
  ('diogo.student@example.com', 'WEBSITE', 'https://example.com'),
  ('diogo.student@example.com', 'SPOTIFY', 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'),
  ('leonor.faria@example.com', 'INSTAGRAM', 'leonor.studymatch.demo'),
  ('leonor.faria@example.com', 'WEBSITE', 'https://example.com/portfolio')
) AS v(personal_email, platform, link)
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

-- academic years: 2024 and 2025 are finished (grades), 2026 is the current one

INSERT INTO academic_year (start_year) VALUES (2024), (2025), (2026)
ON CONFLICT (start_year) DO NOTHING;

-- semester dates (#334): an update so a database that already has the years gets them too, and dates Staff
-- changed stay
UPDATE academic_year y
SET semester1_start = v.s1_start, semester1_end = v.s1_end, semester2_start = v.s2_start, semester2_end = v.s2_end
FROM (VALUES
  (2024, DATE '2024-09-16', DATE '2025-01-31', DATE '2025-02-17', DATE '2025-06-30'),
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

-- the rest of the university (#504): about 2,500 students in 11 degrees, their teachers, three years of subjects,
-- grades and group projects, and this semester's lessons. Everything is picked from a hash of a fixed key, never from
-- random(), so every start makes the same rows and the inserts skip the ones already there. The demo accounts above
-- keep their numbers, the generated ones come after them

-- pick(key, n) is a number from 0 to n - 1 that only depends on the key
CREATE OR REPLACE FUNCTION pg_temp.pick(key text, n bigint) RETURNS bigint LANGUAGE sql IMMUTABLE
AS 'SELECT (hashtext(key)::bigint & 2147483647) % n';

-- a grade from 0 to 20 with two decimals: the student's ability, the subject's difficulty and some luck on the day
CREATE OR REPLACE FUNCTION pg_temp.grade(student bigint, assignment bigint, subject text) RETURNS numeric
LANGUAGE sql IMMUTABLE
AS 'SELECT least(20, greatest(0, round((7.5 + 0.5 * (pg_temp.pick(student || ''a'', 9) + pg_temp.pick(student || ''b'', 9)
  + pg_temp.pick(student || ''c'', 9)) + 0.75 * (pg_temp.pick(subject, 4) - 2)
  + 0.6 * (pg_temp.pick(student || '':'' || assignment, 9) - 4) + pg_temp.pick(assignment || '':'' || student, 100) / 100.0
  - 0.5)::numeric, 2)))';

-- names, Portuguese like most of the students
CREATE TEMP TABLE gen_first_name AS
SELECT n - 1 AS i, name, 'F' AS gender FROM unnest(ARRAY['Ana', 'Beatriz', 'Carolina', 'Catarina', 'Clara',
  'Daniela', 'Diana', 'Eduarda', 'Filipa', 'Francisca', 'Gabriela', 'Helena', 'Inês', 'Joana', 'Juliana', 'Lara', 'Laura',
  'Leonor', 'Letícia', 'Luana', 'Lúcia', 'Madalena', 'Mafalda', 'Margarida', 'Maria', 'Mariana', 'Marta', 'Matilde',
  'Mónica', 'Patrícia', 'Raquel', 'Rita', 'Rosa', 'Sara', 'Sílvia', 'Sofia', 'Teresa', 'Vera', 'Vitória', 'Yara'])
  WITH ORDINALITY AS t(name, n)
UNION ALL
SELECT n - 1, name, 'M' FROM unnest(ARRAY['Afonso', 'André', 'António', 'Bernardo', 'Bruno', 'Carlos', 'Daniel', 'David',
  'Diogo', 'Duarte', 'Eduardo', 'Fábio', 'Filipe', 'Francisco', 'Gabriel', 'Gonçalo', 'Guilherme', 'Henrique', 'Hugo',
  'Igor', 'João', 'Jorge', 'José', 'Leonardo', 'Lourenço', 'Luís', 'Manuel', 'Martim', 'Mateus', 'Miguel', 'Nuno', 'Paulo',
  'Pedro', 'Rafael', 'Ricardo', 'Rodrigo', 'Rúben', 'Salvador', 'Simão', 'Tomás'])
  WITH ORDINALITY AS t(name, n);

CREATE TEMP TABLE gen_surname AS
SELECT n - 1 AS i, name FROM unnest(ARRAY['Almeida', 'Alves', 'Amaral', 'Andrade', 'Antunes', 'Barbosa', 'Batista',
  'Borges', 'Branco', 'Brito', 'Cardoso', 'Carneiro', 'Carvalho', 'Castro', 'Coelho', 'Correia', 'Costa', 'Cruz', 'Cunha',
  'Dias', 'Domingues', 'Esteves', 'Faria', 'Fernandes', 'Ferreira', 'Figueiredo', 'Fonseca', 'Freitas', 'Gomes',
  'Gonçalves', 'Henriques', 'Jesus', 'Leite', 'Lima', 'Lopes', 'Machado', 'Magalhães', 'Marques', 'Martins', 'Matos',
  'Medeiros', 'Melo', 'Mendes', 'Monteiro', 'Moreira', 'Neves', 'Nogueira', 'Nunes', 'Oliveira', 'Pacheco', 'Pereira',
  'Pinto', 'Ramos', 'Reis', 'Ribeiro', 'Rocha', 'Rodrigues', 'Santos', 'Silva', 'Sousa', 'Teixeira', 'Vieira'])
  WITH ORDINALITY AS t(name, n);

-- each degree's first year, how many fit in a class, and where its class codes start. Statistics, Databases and UX
-- Design are shared with Computer Science, so those degrees' classes come after CS's and a shared class never gets
-- two degrees' students. A student keeps their class code in every subject of the year. Classes of degrees with
-- lab sessions stay under the 24 seats of the big labs, the rest under the 30 of a classroom, with room for the
-- students repeating a subject
CREATE TEMP TABLE gen_cohort AS
SELECT * FROM (VALUES
  (1, 'cs', 'Computer Science', 140, 18, 0),
  (2, 'ds', 'Data Science', 30, 18, 8),
  (3, 'bm', 'Business Management', 100, 18, 10),
  (4, 'cd', 'Communication Design', 60, 22, 8),
  (5, 'law', 'Law', 130, 22, 0),
  (6, 'psy', 'Psychology', 120, 22, 0),
  (7, 'eco', 'Economics', 70, 22, 0),
  (8, 'tur', 'Tourism', 55, 22, 0),
  (9, 'ir', 'International Relations', 60, 22, 0),
  (10, 'af', 'Accounting and Finance', 80, 22, 0),
  (11, 'edu', 'Education Sciences', 45, 22, 0)
) AS v(ord, code, degree, intake, class_size, class_offset);

-- every year a few leave, so the later years are smaller
CREATE TEMP TABLE gen_cohort_year AS
SELECT c.*, y, round(c.intake * (ARRAY[1, 0.9, 0.85, 0.8])[y])::int AS size,
  ceil(round(c.intake * (ARRAY[1, 0.9, 0.85, 0.8])[y]) / c.class_size::numeric)::int AS classes
FROM gen_cohort c
JOIN degree d ON d.name = c.degree
CROSS JOIN generate_series(1, d.curricular_years) AS y;

CREATE TEMP TABLE gen_student AS
SELECT s.*, f.name || ' ' || a.name || ' ' || b.name AS name,
  lower(translate(f.name || '.' || b.name, 'áàâãéêíóôõúçÁÉÍÓÚ', 'aaaaeeiooouucAEIOU')) || '.' || s.code || s.y
    || lpad(s.i::text, 3, '0') || '@example.com' AS personal_email
FROM (
  SELECT c.ord, c.code, c.degree, c.y, i, c.code || '-' || c.y || '-' || i AS key,
    'T' || ((i - 1) % c.classes + 1 + c.class_offset) AS class_code
  FROM gen_cohort_year c
  CROSS JOIN generate_series(1, c.size) AS i
) s
JOIN gen_first_name f ON f.gender = (ARRAY['F', 'M'])[pg_temp.pick(s.key || 'g', 2) + 1]
  AND f.i = pg_temp.pick(s.key || 'f', 40)
JOIN gen_surname a ON a.i = pg_temp.pick(s.key || 'a', 62)
JOIN gen_surname b ON b.i = pg_temp.pick(s.key || 'b', 62);

-- a teacher for about every five classes a semester, plus one, per degree
CREATE TEMP TABLE gen_teacher AS
SELECT t.*, f.name || ' ' || a.name || ' ' || b.name AS name,
  lower(translate(f.name || '.' || b.name, 'áàâãéêíóôõúçÁÉÍÓÚ', 'aaaaeeiooouucAEIOU')) || '.' || replace(t.key, '-', '')
    || '@example.com' AS personal_email,
  lower(translate(f.name || '.' || b.name, 'áàâãéêíóôõúçÁÉÍÓÚ', 'aaaaeeiooouucAEIOU')) AS login
FROM (
  SELECT c.ord, c.code, i, c.pool, 't-' || c.code || '-' || i AS key
  FROM (SELECT ord, code, sum(classes)::int + 1 AS pool FROM gen_cohort_year GROUP BY ord, code) c
  CROSS JOIN generate_series(1, c.pool) AS i
) t
JOIN gen_first_name f ON f.gender = (ARRAY['F', 'M'])[pg_temp.pick(t.key || 'g', 2) + 1]
  AND f.i = pg_temp.pick(t.key || 'f', 40)
JOIN gen_surname a ON a.i = pg_temp.pick(t.key || 'a', 62)
JOIN gen_surname b ON b.i = pg_temp.pick(t.key || 'b', 62);

-- the rest of each degree's plan, five subjects a semester like a real 30-ECTS semester. The subjects above keep
-- their places, and every new one belongs to a single degree
CREATE TEMP TABLE gen_catalogue AS
SELECT * FROM (VALUES
  ('Computer Science', 1, 1, 'CS_DM', 'Discrete Mathematics', 'Mathematics'),
  ('Computer Science', 1, 1, 'CS_ICS', 'Introduction to Computer Systems', 'Computer Systems'),
  ('Computer Science', 1, 1, 'CS_ENG', 'Technical English', 'Languages'),
  ('Computer Science', 1, 2, 'CS_MATH2', 'Calculus II', 'Mathematics'),
  ('Computer Science', 1, 2, 'CS_LALG', 'Linear Algebra', 'Mathematics'),
  ('Computer Science', 1, 2, 'CS_DSYS', 'Digital Systems', 'Computer Systems'),
  ('Computer Science', 1, 2, 'CS_WEB', 'Web Technologies', 'Programming'),
  ('Computer Science', 2, 1, 'CS_ADS', 'Algorithms and Data Structures', 'Programming'),
  ('Computer Science', 2, 1, 'CS_OS', 'Operating Systems', 'Computer Systems'),
  ('Computer Science', 2, 1, 'CS_OOP', 'Object-Oriented Programming', 'Programming'),
  ('Computer Science', 2, 2, 'CS_NET', 'Computer Networks', 'Computer Systems'),
  ('Computer Science', 2, 2, 'CS_HCI', 'Human-Computer Interaction', 'Design'),
  ('Computer Science', 2, 2, 'CS_NUM', 'Numerical Methods', 'Mathematics'),
  ('Computer Science', 2, 2, 'CS_MOB', 'Mobile Development', 'Programming'),
  ('Computer Science', 3, 1, 'CS_AI', 'Artificial Intelligence', 'Data and AI'),
  ('Computer Science', 3, 1, 'CS_DIST', 'Distributed Systems', 'Computer Systems'),
  ('Computer Science', 3, 1, 'CS_SEC', 'Information Security', 'Computer Systems'),
  ('Computer Science', 3, 2, 'CS_CAP', 'Capstone Project', 'Project Management'),
  ('Computer Science', 3, 2, 'CS_CLOUD', 'Cloud Computing', 'Computer Systems'),
  ('Computer Science', 3, 2, 'CS_ML', 'Machine Learning', 'Data and AI'),
  ('Computer Science', 3, 2, 'CS_COMP', 'Compilers', 'Programming'),
  ('Computer Science', 3, 2, 'CS_ENTR', 'Entrepreneurship', 'Management'),
  ('Data Science', 1, 1, 'DS_PY', 'Python for Data Science', 'Programming'),
  ('Data Science', 1, 1, 'DS_LALG', 'Linear Algebra for Data Science', 'Mathematics'),
  ('Data Science', 1, 1, 'DS_VIS', 'Data Visualisation', 'Data and AI'),
  ('Data Science', 1, 1, 'DS_RM', 'Research Methods', 'Social Sciences'),
  ('Data Science', 1, 2, 'DS_ML', 'Machine Learning Foundations', 'Data and AI'),
  ('Data Science', 1, 2, 'DS_BIG', 'Big Data Systems', 'Computer Systems'),
  ('Data Science', 1, 2, 'DS_OPT', 'Optimisation', 'Mathematics'),
  ('Data Science', 1, 2, 'DS_ETH', 'Data Ethics and Privacy', 'Law'),
  ('Data Science', 2, 1, 'DS_DL', 'Deep Learning', 'Data and AI'),
  ('Data Science', 2, 1, 'DS_NLP', 'Natural Language Processing', 'Data and AI'),
  ('Data Science', 2, 1, 'DS_TS', 'Time Series Analysis', 'Mathematics'),
  ('Data Science', 2, 1, 'DS_DENG', 'Data Engineering', 'Programming'),
  ('Data Science', 2, 1, 'DS_BAY', 'Bayesian Statistics', 'Mathematics'),
  ('Data Science', 2, 2, 'DS_DISS', 'Dissertation', 'Project Management'),
  ('Data Science', 2, 2, 'DS_MLOPS', 'MLOps', 'Data and AI'),
  ('Data Science', 2, 2, 'DS_CAUS', 'Causal Inference', 'Mathematics'),
  ('Data Science', 2, 2, 'DS_RECS', 'Recommender Systems', 'Data and AI'),
  ('Data Science', 2, 2, 'DS_BA', 'Business Analytics', 'Management'),
  ('Business Management', 1, 1, 'BM_IM', 'Introduction to Management', 'Management'),
  ('Business Management', 1, 1, 'BM_MATH', 'Mathematics for Management', 'Mathematics'),
  ('Business Management', 1, 1, 'BM_MICRO', 'Microeconomics', 'Economics'),
  ('Business Management', 1, 1, 'BM_FACC', 'Financial Accounting', 'Accounting and Finance'),
  ('Business Management', 1, 1, 'BM_ENG', 'Business English', 'Languages'),
  ('Business Management', 1, 2, 'BM_MACRO', 'Macroeconomics', 'Economics'),
  ('Business Management', 1, 2, 'BM_MACC', 'Management Accounting', 'Accounting and Finance'),
  ('Business Management', 1, 2, 'BM_LAW', 'Business Law', 'Law'),
  ('Business Management', 1, 2, 'BM_OB', 'Organisational Behaviour', 'Management'),
  ('Business Management', 2, 1, 'BM_MKT', 'Marketing', 'Management'),
  ('Business Management', 2, 1, 'BM_CFIN', 'Corporate Finance', 'Accounting and Finance'),
  ('Business Management', 2, 1, 'BM_OPS', 'Operations Management', 'Management'),
  ('Business Management', 2, 1, 'BM_HRM', 'Human Resource Management', 'Management'),
  ('Business Management', 2, 2, 'BM_STRAT', 'Strategic Management', 'Management'),
  ('Business Management', 2, 2, 'BM_BIS', 'Business Information Systems', 'Computer Systems'),
  ('Business Management', 2, 2, 'BM_TAX', 'Taxation', 'Accounting and Finance'),
  ('Business Management', 2, 2, 'BM_ECMT', 'Econometrics for Management', 'Mathematics'),
  ('Business Management', 2, 2, 'BM_DMKT', 'Digital Marketing', 'Management'),
  ('Business Management', 3, 1, 'BM_INTB', 'International Business', 'Management'),
  ('Business Management', 3, 1, 'BM_FMKT', 'Financial Markets', 'Accounting and Finance'),
  ('Business Management', 3, 1, 'BM_SCM', 'Supply Chain Management', 'Management'),
  ('Business Management', 3, 1, 'BM_ETH', 'Business Ethics', 'Management'),
  ('Business Management', 3, 1, 'BM_INNO', 'Innovation Management', 'Management'),
  ('Business Management', 3, 2, 'BM_SIM', 'Management Simulation', 'Management'),
  ('Business Management', 3, 2, 'BM_GOV', 'Corporate Governance', 'Management'),
  ('Business Management', 3, 2, 'BM_NEG', 'Negotiation', 'Management'),
  ('Business Management', 3, 2, 'BM_INT', 'Internship Project', 'Project Management'),
  ('Business Management', 3, 2, 'BM_LEAD', 'Leadership', 'Management'),
  ('Communication Design', 1, 1, 'CD_DRAW1', 'Drawing I', 'Design'),
  ('Communication Design', 1, 1, 'CD_TYPO1', 'Typography I', 'Design'),
  ('Communication Design', 1, 1, 'CD_HIST', 'History of Design', 'Humanities'),
  ('Communication Design', 1, 1, 'CD_VIS', 'Visual Communication', 'Communication'),
  ('Communication Design', 1, 2, 'CD_DRAW2', 'Drawing II', 'Design'),
  ('Communication Design', 1, 2, 'CD_TYPO2', 'Typography II', 'Design'),
  ('Communication Design', 1, 2, 'CD_PHOTO', 'Photography', 'Design'),
  ('Communication Design', 1, 2, 'CD_COLOR', 'Colour Theory', 'Design'),
  ('Communication Design', 1, 2, 'CD_DIMG', 'Digital Image', 'Design'),
  ('Communication Design', 2, 1, 'CD_EDIT', 'Editorial Design', 'Design'),
  ('Communication Design', 2, 1, 'CD_ILLU', 'Illustration', 'Design'),
  ('Communication Design', 2, 1, 'CD_WEB', 'Web Design', 'Design'),
  ('Communication Design', 2, 1, 'CD_SEMI', 'Semiotics', 'Communication'),
  ('Communication Design', 2, 1, 'CD_MOTION', 'Motion Graphics', 'Design'),
  ('Communication Design', 2, 2, 'CD_BRAND', 'Brand Identity', 'Design'),
  ('Communication Design', 2, 2, 'CD_IXD', 'Interaction Design', 'Design'),
  ('Communication Design', 2, 2, 'CD_PACK', 'Packaging Design', 'Design'),
  ('Communication Design', 2, 2, 'CD_VIDEO', 'Video Production', 'Communication'),
  ('Communication Design', 2, 2, 'CD_RES', 'Design Research', 'Design'),
  ('Communication Design', 3, 1, 'CD_INFO', 'Information Design', 'Design'),
  ('Communication Design', 3, 1, 'CD_ADV', 'Advertising', 'Communication'),
  ('Communication Design', 3, 1, 'CD_3D', '3D Modelling', 'Design'),
  ('Communication Design', 3, 1, 'CD_DMGT', 'Design Management', 'Management'),
  ('Communication Design', 3, 1, 'CD_EXHIB', 'Exhibition Design', 'Design'),
  ('Communication Design', 3, 2, 'CD_PROJ', 'Design Project', 'Project Management'),
  ('Communication Design', 3, 2, 'CD_PORT', 'Portfolio', 'Design'),
  ('Communication Design', 3, 2, 'CD_CRIND', 'Creative Industries', 'Management'),
  ('Communication Design', 3, 2, 'CD_GEN', 'Generative Design', 'Programming'),
  ('Communication Design', 3, 2, 'CD_PRAC', 'Professional Practice', 'Design'),
  ('Law', 1, 1, 'LAW_INTRO', 'Introduction to Law', 'Law'),
  ('Law', 1, 1, 'LAW_CONST1', 'Constitutional Law I', 'Law'),
  ('Law', 1, 1, 'LAW_ROMAN', 'Roman Law', 'Law'),
  ('Law', 1, 1, 'LAW_POLEC', 'Political Economy', 'Economics'),
  ('Law', 1, 1, 'LAW_HIST', 'Legal History', 'Humanities'),
  ('Law', 1, 2, 'LAW_CONST2', 'Constitutional Law II', 'Law'),
  ('Law', 1, 2, 'LAW_THEORY', 'Theory of Law', 'Law'),
  ('Law', 1, 2, 'LAW_CIVIL1', 'General Theory of Civil Law I', 'Law'),
  ('Law', 1, 2, 'LAW_INTPUB', 'International Public Law', 'Law'),
  ('Law', 1, 2, 'LAW_METH', 'Legal Methodology', 'Law'),
  ('Law', 2, 1, 'LAW_CIVIL2', 'General Theory of Civil Law II', 'Law'),
  ('Law', 2, 1, 'LAW_ADMIN1', 'Administrative Law I', 'Law'),
  ('Law', 2, 1, 'LAW_OBLIG1', 'Law of Obligations I', 'Law'),
  ('Law', 2, 1, 'LAW_CRIM1', 'Criminal Law I', 'Law'),
  ('Law', 2, 1, 'LAW_PFIN', 'Public Finance', 'Economics'),
  ('Law', 2, 2, 'LAW_ADMIN2', 'Administrative Law II', 'Law'),
  ('Law', 2, 2, 'LAW_OBLIG2', 'Law of Obligations II', 'Law'),
  ('Law', 2, 2, 'LAW_CRIM2', 'Criminal Law II', 'Law'),
  ('Law', 2, 2, 'LAW_EU', 'European Union Law', 'Law'),
  ('Law', 2, 2, 'LAW_TAX', 'Tax Law', 'Law'),
  ('Law', 3, 1, 'LAW_PROP', 'Property Law', 'Law'),
  ('Law', 3, 1, 'LAW_COMM1', 'Commercial Law I', 'Law'),
  ('Law', 3, 1, 'LAW_CPROC1', 'Civil Procedure I', 'Law'),
  ('Law', 3, 1, 'LAW_LABOUR', 'Labour Law', 'Law'),
  ('Law', 3, 1, 'LAW_CRPROC', 'Criminal Procedure', 'Law'),
  ('Law', 3, 2, 'LAW_FAMILY', 'Family Law', 'Law'),
  ('Law', 3, 2, 'LAW_COMM2', 'Commercial Law II', 'Law'),
  ('Law', 3, 2, 'LAW_CPROC2', 'Civil Procedure II', 'Law'),
  ('Law', 3, 2, 'LAW_COMPANY', 'Company Law', 'Law'),
  ('Law', 3, 2, 'LAW_FRIGHTS', 'Fundamental Rights', 'Law'),
  ('Law', 4, 1, 'LAW_SUCC', 'Succession Law', 'Law'),
  ('Law', 4, 1, 'LAW_PRIVINT', 'Private International Law', 'Law'),
  ('Law', 4, 1, 'LAW_INSOLV', 'Insolvency Law', 'Law'),
  ('Law', 4, 1, 'LAW_COMPET', 'Competition Law', 'Law'),
  ('Law', 4, 1, 'LAW_ETHICS', 'Legal Ethics', 'Law'),
  ('Law', 4, 2, 'LAW_ENV', 'Environmental Law', 'Law'),
  ('Law', 4, 2, 'LAW_IP', 'Intellectual Property Law', 'Law'),
  ('Law', 4, 2, 'LAW_TECH', 'Law and Technology', 'Law'),
  ('Law', 4, 2, 'LAW_ARB', 'Arbitration and Mediation', 'Law'),
  ('Law', 4, 2, 'LAW_SEMINAR', 'Legal Practice Seminar', 'Project Management'),
  ('Psychology', 1, 1, 'PSY_INTRO', 'Introduction to Psychology', 'Psychology'),
  ('Psychology', 1, 1, 'PSY_BIO', 'Biological Bases of Behaviour', 'Psychology'),
  ('Psychology', 1, 1, 'PSY_HIST', 'History of Psychology', 'Humanities'),
  ('Psychology', 1, 1, 'PSY_STAT1', 'Statistics for Psychology I', 'Mathematics'),
  ('Psychology', 1, 1, 'PSY_DEV1', 'Developmental Psychology I', 'Psychology'),
  ('Psychology', 1, 2, 'PSY_COG', 'Cognitive Psychology', 'Psychology'),
  ('Psychology', 1, 2, 'PSY_STAT2', 'Statistics for Psychology II', 'Mathematics'),
  ('Psychology', 1, 2, 'PSY_DEV2', 'Developmental Psychology II', 'Psychology'),
  ('Psychology', 1, 2, 'PSY_SOC1', 'Social Psychology I', 'Psychology'),
  ('Psychology', 1, 2, 'PSY_LEARN', 'Learning and Motivation', 'Psychology'),
  ('Psychology', 2, 1, 'PSY_PERS', 'Personality Psychology', 'Psychology'),
  ('Psychology', 2, 1, 'PSY_SOC2', 'Social Psychology II', 'Psychology'),
  ('Psychology', 2, 1, 'PSY_RM', 'Research Methods in Psychology', 'Social Sciences'),
  ('Psychology', 2, 1, 'PSY_NEURO', 'Neuropsychology', 'Psychology'),
  ('Psychology', 2, 1, 'PSY_PATH1', 'Psychopathology I', 'Psychology'),
  ('Psychology', 2, 2, 'PSY_ASSESS', 'Psychological Assessment', 'Psychology'),
  ('Psychology', 2, 2, 'PSY_PATH2', 'Psychopathology II', 'Psychology'),
  ('Psychology', 2, 2, 'PSY_HEALTH', 'Health Psychology', 'Psychology'),
  ('Psychology', 2, 2, 'PSY_EDU', 'Educational Psychology', 'Psychology'),
  ('Psychology', 2, 2, 'PSY_QUAL', 'Qualitative Methods', 'Social Sciences'),
  ('Psychology', 3, 1, 'PSY_CLIN', 'Clinical Psychology', 'Psychology'),
  ('Psychology', 3, 1, 'PSY_WORK', 'Work and Organisational Psychology', 'Psychology'),
  ('Psychology', 3, 1, 'PSY_FOR', 'Forensic Psychology', 'Psychology'),
  ('Psychology', 3, 1, 'PSY_INTERV', 'Psychological Intervention', 'Psychology'),
  ('Psychology', 3, 1, 'PSY_ETH', 'Ethics in Psychology', 'Psychology'),
  ('Psychology', 3, 2, 'PSY_COMM', 'Community Psychology', 'Psychology'),
  ('Psychology', 3, 2, 'PSY_COUNS', 'Counselling Skills', 'Psychology'),
  ('Psychology', 3, 2, 'PSY_AGE', 'Psychology of Ageing', 'Psychology'),
  ('Psychology', 3, 2, 'PSY_PROJ', 'Research Project in Psychology', 'Project Management'),
  ('Psychology', 3, 2, 'PSY_POS', 'Positive Psychology', 'Psychology'),
  ('Economics', 1, 1, 'ECO_PRIN', 'Principles of Economics', 'Economics'),
  ('Economics', 1, 1, 'ECO_MATH1', 'Mathematics I', 'Mathematics'),
  ('Economics', 1, 1, 'ECO_ACC1', 'Accounting I', 'Accounting and Finance'),
  ('Economics', 1, 1, 'ECO_HIST', 'Economic History', 'Humanities'),
  ('Economics', 1, 1, 'ECO_SOC', 'Introduction to Sociology', 'Social Sciences'),
  ('Economics', 1, 2, 'ECO_MICRO1', 'Microeconomics I', 'Economics'),
  ('Economics', 1, 2, 'ECO_MATH2', 'Mathematics II', 'Mathematics'),
  ('Economics', 1, 2, 'ECO_STAT1', 'Statistics I', 'Mathematics'),
  ('Economics', 1, 2, 'ECO_ACC2', 'Accounting II', 'Accounting and Finance'),
  ('Economics', 1, 2, 'ECO_LAW', 'Law for Economists', 'Law'),
  ('Economics', 2, 1, 'ECO_MICRO2', 'Microeconomics II', 'Economics'),
  ('Economics', 2, 1, 'ECO_MACRO1', 'Macroeconomics I', 'Economics'),
  ('Economics', 2, 1, 'ECO_STAT2', 'Statistics II', 'Mathematics'),
  ('Economics', 2, 1, 'ECO_FIN1', 'Finance I', 'Accounting and Finance'),
  ('Economics', 2, 1, 'ECO_PUB', 'Public Economics', 'Economics'),
  ('Economics', 2, 2, 'ECO_MACRO2', 'Macroeconomics II', 'Economics'),
  ('Economics', 2, 2, 'ECO_ECMT1', 'Econometrics I', 'Mathematics'),
  ('Economics', 2, 2, 'ECO_MON', 'Monetary Economics', 'Economics'),
  ('Economics', 2, 2, 'ECO_FIN2', 'Finance II', 'Accounting and Finance'),
  ('Economics', 2, 2, 'ECO_LAB', 'Labour Economics', 'Economics'),
  ('Economics', 3, 1, 'ECO_ECMT2', 'Econometrics II', 'Mathematics'),
  ('Economics', 3, 1, 'ECO_INT', 'International Economics', 'Economics'),
  ('Economics', 3, 1, 'ECO_IO', 'Industrial Organisation', 'Economics'),
  ('Economics', 3, 1, 'ECO_DEV', 'Development Economics', 'Economics'),
  ('Economics', 3, 1, 'ECO_GAME', 'Game Theory', 'Mathematics'),
  ('Economics', 3, 2, 'ECO_PT', 'Portuguese Economy', 'Economics'),
  ('Economics', 3, 2, 'ECO_EU', 'European Economics', 'Economics'),
  ('Economics', 3, 2, 'ECO_ENV', 'Environmental Economics', 'Economics'),
  ('Economics', 3, 2, 'ECO_POL', 'Economic Policy', 'Economics'),
  ('Economics', 3, 2, 'ECO_PROJ', 'Applied Economics Project', 'Project Management'),
  ('Tourism', 1, 1, 'TUR_INTRO', 'Introduction to Tourism', 'Tourism'),
  ('Tourism', 1, 1, 'TUR_GEO', 'Tourism Geography', 'Tourism'),
  ('Tourism', 1, 1, 'TUR_ENG1', 'English for Tourism I', 'Languages'),
  ('Tourism', 1, 1, 'TUR_MGMT', 'Management Principles', 'Management'),
  ('Tourism', 1, 1, 'TUR_HERIT', 'Cultural Heritage', 'Humanities'),
  ('Tourism', 1, 2, 'TUR_ECON', 'Tourism Economics', 'Economics'),
  ('Tourism', 1, 2, 'TUR_ENG2', 'English for Tourism II', 'Languages'),
  ('Tourism', 1, 2, 'TUR_ESP1', 'Spanish for Tourism I', 'Languages'),
  ('Tourism', 1, 2, 'TUR_HOSP', 'Hospitality Operations', 'Tourism'),
  ('Tourism', 1, 2, 'TUR_STAT', 'Tourism Statistics', 'Mathematics'),
  ('Tourism', 2, 1, 'TUR_MKT', 'Tourism Marketing', 'Management'),
  ('Tourism', 2, 1, 'TUR_ESP2', 'Spanish for Tourism II', 'Languages'),
  ('Tourism', 2, 1, 'TUR_TRAVEL', 'Travel Agency Management', 'Tourism'),
  ('Tourism', 2, 1, 'TUR_EVENTS', 'Events Management', 'Tourism'),
  ('Tourism', 2, 1, 'TUR_LAW', 'Tourism Law', 'Law'),
  ('Tourism', 2, 2, 'TUR_DEST', 'Destination Management', 'Tourism'),
  ('Tourism', 2, 2, 'TUR_FB', 'Food and Beverage Management', 'Tourism'),
  ('Tourism', 2, 2, 'TUR_SUST', 'Sustainable Tourism', 'Tourism'),
  ('Tourism', 2, 2, 'TUR_FRA', 'French for Tourism', 'Languages'),
  ('Tourism', 2, 2, 'TUR_REV', 'Revenue Management', 'Accounting and Finance'),
  ('Tourism', 3, 1, 'TUR_PLAN', 'Tourism Planning', 'Tourism'),
  ('Tourism', 3, 1, 'TUR_DIGI', 'Digital Tourism', 'Tourism'),
  ('Tourism', 3, 1, 'TUR_CULT', 'Cultural Tourism', 'Tourism'),
  ('Tourism', 3, 1, 'TUR_ENTR', 'Tourism Entrepreneurship', 'Management'),
  ('Tourism', 3, 1, 'TUR_WINE', 'Wine Tourism', 'Tourism'),
  ('Tourism', 3, 2, 'TUR_INTERN', 'Tourism Internship', 'Project Management'),
  ('Tourism', 3, 2, 'TUR_QUAL', 'Quality in Tourism Services', 'Tourism'),
  ('Tourism', 3, 2, 'TUR_LEIS', 'Leisure and Recreation', 'Tourism'),
  ('Tourism', 3, 2, 'TUR_PROJ', 'Tourism Research Project', 'Project Management'),
  ('Tourism', 3, 2, 'TUR_CRISIS', 'Crisis Management in Tourism', 'Tourism'),
  ('International Relations', 1, 1, 'IR_INTRO', 'Introduction to International Relations', 'Social Sciences'),
  ('International Relations', 1, 1, 'IR_POLSCI', 'Political Science', 'Social Sciences'),
  ('International Relations', 1, 1, 'IR_HIST', 'Contemporary History', 'Humanities'),
  ('International Relations', 1, 1, 'IR_ECON', 'Introduction to Economics', 'Economics'),
  ('International Relations', 1, 1, 'IR_WRITE', 'Academic Writing', 'Languages'),
  ('International Relations', 1, 2, 'IR_THEORY', 'Theories of International Relations', 'Social Sciences'),
  ('International Relations', 1, 2, 'IR_ORG', 'International Organisations', 'Social Sciences'),
  ('International Relations', 1, 2, 'IR_GEO', 'World Geography', 'Social Sciences'),
  ('International Relations', 1, 2, 'IR_LAW', 'Public International Law', 'Law'),
  ('International Relations', 1, 2, 'IR_FRA1', 'French I', 'Languages'),
  ('International Relations', 2, 1, 'IR_FPA', 'Foreign Policy Analysis', 'Social Sciences'),
  ('International Relations', 2, 1, 'IR_EU', 'European Integration', 'Social Sciences'),
  ('International Relations', 2, 1, 'IR_DIP', 'Diplomacy', 'Social Sciences'),
  ('International Relations', 2, 1, 'IR_IPE', 'International Political Economy', 'Economics'),
  ('International Relations', 2, 1, 'IR_FRA2', 'French II', 'Languages'),
  ('International Relations', 2, 2, 'IR_SEC', 'Security Studies', 'Social Sciences'),
  ('International Relations', 2, 2, 'IR_PTFP', 'Portuguese Foreign Policy', 'Social Sciences'),
  ('International Relations', 2, 2, 'IR_HR', 'Human Rights', 'Law'),
  ('International Relations', 2, 2, 'IR_RM', 'Research Methods in Social Sciences', 'Social Sciences'),
  ('International Relations', 2, 2, 'IR_LUSO', 'Lusophone Studies', 'Humanities'),
  ('International Relations', 3, 1, 'IR_CONFLICT', 'Conflict Resolution', 'Social Sciences'),
  ('International Relations', 3, 1, 'IR_GLOBAL', 'Globalisation', 'Social Sciences'),
  ('International Relations', 3, 1, 'IR_MIDEAST', 'Middle East Politics', 'Social Sciences'),
  ('International Relations', 3, 1, 'IR_ASIA', 'Asian Politics', 'Social Sciences'),
  ('International Relations', 3, 1, 'IR_NEG', 'International Negotiation', 'Social Sciences'),
  ('International Relations', 3, 2, 'IR_GEOPOL', 'Geopolitics', 'Social Sciences'),
  ('International Relations', 3, 2, 'IR_DEVCOOP', 'Development Cooperation', 'Social Sciences'),
  ('International Relations', 3, 2, 'IR_MIGR', 'Migration Studies', 'Social Sciences'),
  ('International Relations', 3, 2, 'IR_SEMINAR', 'Seminar in International Relations', 'Project Management'),
  ('International Relations', 3, 2, 'IR_PUBDIP', 'Public Diplomacy', 'Communication'),
  ('Accounting and Finance', 1, 1, 'AF_FACC1', 'Financial Accounting I', 'Accounting and Finance'),
  ('Accounting and Finance', 1, 1, 'AF_MATH', 'Mathematics for Finance', 'Mathematics'),
  ('Accounting and Finance', 1, 1, 'AF_ECON', 'Economics for Accountants', 'Economics'),
  ('Accounting and Finance', 1, 1, 'AF_LAW', 'Introduction to Business Law', 'Law'),
  ('Accounting and Finance', 1, 1, 'AF_SHEET', 'Spreadsheets for Finance', 'Computer Systems'),
  ('Accounting and Finance', 1, 2, 'AF_FACC2', 'Financial Accounting II', 'Accounting and Finance'),
  ('Accounting and Finance', 1, 2, 'AF_STAT', 'Statistics for Finance', 'Mathematics'),
  ('Accounting and Finance', 1, 2, 'AF_COMLAW', 'Commercial Law for Accountants', 'Law'),
  ('Accounting and Finance', 1, 2, 'AF_MICRO', 'Microeconomics for Finance', 'Economics'),
  ('Accounting and Finance', 1, 2, 'AF_COMM', 'Business Communication', 'Communication'),
  ('Accounting and Finance', 2, 1, 'AF_COST', 'Cost Accounting', 'Accounting and Finance'),
  ('Accounting and Finance', 2, 1, 'AF_CFIN1', 'Corporate Finance I', 'Accounting and Finance'),
  ('Accounting and Finance', 2, 1, 'AF_TAX1', 'Tax Law I', 'Law'),
  ('Accounting and Finance', 2, 1, 'AF_FMATH', 'Financial Mathematics', 'Mathematics'),
  ('Accounting and Finance', 2, 1, 'AF_IS', 'Accounting Information Systems', 'Computer Systems'),
  ('Accounting and Finance', 2, 2, 'AF_CTRL', 'Management Control', 'Accounting and Finance'),
  ('Accounting and Finance', 2, 2, 'AF_CFIN2', 'Corporate Finance II', 'Accounting and Finance'),
  ('Accounting and Finance', 2, 2, 'AF_TAX2', 'Tax Law II', 'Law'),
  ('Accounting and Finance', 2, 2, 'AF_AUD1', 'Auditing I', 'Accounting and Finance'),
  ('Accounting and Finance', 2, 2, 'AF_FSA', 'Financial Statement Analysis', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 1, 'AF_CONS', 'Consolidated Accounts', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 1, 'AF_AUD2', 'Auditing II', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 1, 'AF_INV', 'Investments', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 1, 'AF_PUB', 'Public Sector Accounting', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 1, 'AF_RISK', 'Risk Management', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 2, 'AF_IFRS', 'International Financial Reporting', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 2, 'AF_FMI', 'Financial Markets and Institutions', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 2, 'AF_VAL', 'Business Valuation', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 2, 'AF_ETH', 'Ethics in Accounting', 'Accounting and Finance'),
  ('Accounting and Finance', 3, 2, 'AF_PROJ', 'Accounting Project', 'Project Management'),
  ('Education Sciences', 1, 1, 'EDU_INTRO', 'Introduction to Education Sciences', 'Education'),
  ('Education Sciences', 1, 1, 'EDU_SOC', 'Sociology of Education', 'Social Sciences'),
  ('Education Sciences', 1, 1, 'EDU_DEVPSY', 'Developmental Psychology for Educators', 'Psychology'),
  ('Education Sciences', 1, 1, 'EDU_HIST', 'History of Education', 'Humanities'),
  ('Education Sciences', 1, 1, 'EDU_PT', 'Portuguese Language and Communication', 'Languages'),
  ('Education Sciences', 1, 2, 'EDU_PHIL', 'Philosophy of Education', 'Humanities'),
  ('Education Sciences', 1, 2, 'EDU_LEARN', 'Psychology of Learning', 'Psychology'),
  ('Education Sciences', 1, 2, 'EDU_POL', 'Education Policy', 'Education'),
  ('Education Sciences', 1, 2, 'EDU_RM', 'Research Methods in Education', 'Social Sciences'),
  ('Education Sciences', 1, 2, 'EDU_TECH', 'Educational Technology', 'Computer Systems'),
  ('Education Sciences', 2, 1, 'EDU_CURR', 'Curriculum Development', 'Education'),
  ('Education Sciences', 2, 1, 'EDU_DID', 'Didactics', 'Education'),
  ('Education Sciences', 2, 1, 'EDU_INCL', 'Inclusive Education', 'Education'),
  ('Education Sciences', 2, 1, 'EDU_ADULT', 'Adult Education', 'Education'),
  ('Education Sciences', 2, 1, 'EDU_ASSESS', 'Educational Assessment', 'Education'),
  ('Education Sciences', 2, 2, 'EDU_ORG', 'School Organisation', 'Education'),
  ('Education Sciences', 2, 2, 'EDU_INTER', 'Intercultural Education', 'Education'),
  ('Education Sciences', 2, 2, 'EDU_FAM', 'Family and School', 'Education'),
  ('Education Sciences', 2, 2, 'EDU_EARLY', 'Early Childhood Education', 'Education'),
  ('Education Sciences', 2, 2, 'EDU_STAT', 'Educational Statistics', 'Mathematics'),
  ('Education Sciences', 3, 1, 'EDU_PM', 'Educational Project Management', 'Project Management'),
  ('Education Sciences', 3, 1, 'EDU_GUID', 'Vocational Guidance', 'Education'),
  ('Education Sciences', 3, 1, 'EDU_COMM', 'Community Education', 'Education'),
  ('Education Sciences', 3, 1, 'EDU_ELEARN', 'E-learning Design', 'Education'),
  ('Education Sciences', 3, 1, 'EDU_TRAIN', 'Training of Trainers', 'Education'),
  ('Education Sciences', 3, 2, 'EDU_INTERN', 'Education Internship', 'Project Management'),
  ('Education Sciences', 3, 2, 'EDU_MED', 'Educational Mediation', 'Education'),
  ('Education Sciences', 3, 2, 'EDU_SEN', 'Special Educational Needs', 'Education'),
  ('Education Sciences', 3, 2, 'EDU_EVAL', 'Evaluation of Education Programmes', 'Education'),
  ('Education Sciences', 3, 2, 'EDU_SEMINAR', 'Final Seminar in Education', 'Project Management')
) AS v(degree, curricular_year, semester, code, name, category);

INSERT INTO subject (code, name, ects, category_id)
SELECT g.code, g.name, 6, c.id
FROM gen_catalogue g
JOIN category c ON c.name = g.category
ON CONFLICT (code) DO NOTHING;

INSERT INTO degree_subject (degree_id, subject_id, curricular_year, semester)
SELECT d.id, s.id, g.curricular_year, g.semester
FROM gen_catalogue g
JOIN degree d ON d.name = g.degree
JOIN subject s ON s.code = g.code
ON CONFLICT (degree_id, subject_id) DO NOTHING;

-- weekly plans of about three hours, in classrooms and auditoriums: the big labs only fit the subjects above.
-- Only subjects without a plan, like the plans above
INSERT INTO weekly_session (subject_id, position, minutes, room_type)
SELECT s.id, p.position, p.minutes, p.room_type
FROM gen_catalogue g
JOIN subject s ON s.code = g.code
JOIN (VALUES
  (0, 0, 180, 'CLASSROOM'),
  (1, 0, 90, 'AUDITORIUM'), (1, 1, 90, 'CLASSROOM'),
  (2, 0, 120, 'CLASSROOM'), (2, 1, 60, 'CLASSROOM'),
  (3, 0, 120, 'AUDITORIUM'), (3, 1, 60, 'CLASSROOM')
) AS p(plan, position, minutes, room_type) ON p.plan = pg_temp.pick(g.code || 'plan', 4)
WHERE NOT EXISTS (SELECT 1 FROM weekly_session w WHERE w.subject_id = s.id);

-- the generated accounts, teachers first, all with the demo password, copied from Ana's so the hash is only written
-- once. A few students are blocked or haven't logged in yet, like the demo ones
INSERT INTO users (number, name, personal_email, institutional_email, password, account_status, must_change_password)
SELECT nextval('user_sequence'), g.name, g.personal_email, g.institutional_email,
  (SELECT password FROM users WHERE personal_email = 'ana.admin@example.com'), g.account_status, g.must_change_password
FROM (
  SELECT 0 AS kind, t.ord, 0 AS y, t.i, t.name, t.personal_email,
    t.login || CASE WHEN row_number() OVER (PARTITION BY t.login ORDER BY t.ord, t.i) > 1
      THEN row_number() OVER (PARTITION BY t.login ORDER BY t.ord, t.i)::text ELSE '' END || '@studymatch.com'
      AS institutional_email,
    'ACTIVE' AS account_status, false AS must_change_password
  FROM gen_teacher t
  UNION ALL
  SELECT 1, s.ord, s.y, s.i, s.name, s.personal_email, NULL,
    CASE WHEN pg_temp.pick(s.key || 'blocked', 400) = 0 THEN 'BLOCKED' ELSE 'ACTIVE' END,
    pg_temp.pick(s.key || 'new', 150) = 0
  FROM gen_student s
  ORDER BY 1, 2, 3, 4
) g
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.personal_email = g.personal_email);

INSERT INTO teacher (number)
SELECT u.number FROM gen_teacher t JOIN users u ON u.personal_email = t.personal_email
ON CONFLICT (number) DO NOTHING;

-- about 6% have a special statute, most of them working students
INSERT INTO student (number, degree_id, curricular_year, statute_type, statute_end_date, about_me)
SELECT u.number, d.id, s.y,
  CASE WHEN pg_temp.pick(s.key || 'statute', 100) < 6 THEN (ARRAY['WORKING_STUDENT', 'WORKING_STUDENT',
    'WORKING_STUDENT', 'HIGH_PERFORMANCE_ATHLETE', 'STUDENT_ASSOCIATION_LEADER', 'STUDENT_PARENT', 'SPECIAL_NEEDS'])
    [pg_temp.pick(s.key || 'statute type', 7) + 1] END,
  CASE WHEN pg_temp.pick(s.key || 'statute', 100) < 6 THEN DATE '2027-07-31' END,
  CASE WHEN pg_temp.pick(s.key || 'about', 10) < 3 THEN (ARRAY[
    'Commuting from Gaia every day, always up for a study group.',
    'Coffee first, questions later.',
    'Erasmus in Valencia last year, still recovering.',
    'Trying to keep my average above 15 this year.',
    'Ask me about football, not about Calculus.',
    'I take notes in colour and I''m happy to share them.',
    'Part of the student association, come say hi.',
    'Night owl, my best work happens after 11pm.',
    'Learning to play the guitar between assignments.',
    'Volunteer at the food bank on weekends.',
    'From Braga, living in Porto for the first time.',
    'I like a good debate and a better coffee.'])[pg_temp.pick(s.key || 'about text', 12) + 1] END
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
JOIN degree d ON d.name = s.degree
ON CONFLICT (number) DO NOTHING;

UPDATE users SET institutional_email = number || '@students.studymatch.com'
WHERE institutional_email IS NULL AND number IN (SELECT number FROM student);

-- skills from their degree, a couple of interests, and everyone speaks Portuguese, so every group shares a
-- language (GR4)
INSERT INTO student_skills (student_number, skills)
SELECT u.number, b.skills[pg_temp.pick(s.key || 'skill' || n, array_length(b.skills, 1)) + 1]
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
JOIN (VALUES
  ('cs', ARRAY['Java', 'Python', 'SQL', 'Git', 'Linux', 'Docker', 'React', 'C', 'TypeScript', 'Kotlin']),
  ('ds', ARRAY['Python', 'R', 'SQL', 'Pandas', 'PyTorch', 'Tableau', 'Spark']),
  ('bm', ARRAY['Excel', 'PowerPoint', 'Public speaking', 'SAP', 'Negotiation', 'Power BI']),
  ('cd', ARRAY['Figma', 'Photoshop', 'Illustrator', 'InDesign', 'Blender', 'After Effects', 'Procreate']),
  ('law', ARRAY['Legal research', 'Public speaking', 'Debate', 'Legal writing', 'Negotiation']),
  ('psy', ARRAY['SPSS', 'Active listening', 'Public speaking', 'R', 'Interviewing']),
  ('eco', ARRAY['Excel', 'Stata', 'R', 'Python', 'Power BI']),
  ('tur', ARRAY['Customer service', 'Event planning', 'Spanish', 'French', 'Excel']),
  ('ir', ARRAY['Debate', 'Public speaking', 'French', 'Research', 'Writing']),
  ('af', ARRAY['Excel', 'SAP', 'Power BI', 'Primavera', 'Bookkeeping']),
  ('edu', ARRAY['Public speaking', 'Moodle', 'Canva', 'Storytelling', 'Sign language'])
) AS b(code, skills) ON b.code = s.code
CROSS JOIN generate_series(1, 3) AS n
WHERE pg_temp.pick(s.key || 'has skill' || n, 3) > 0
ON CONFLICT DO NOTHING;

INSERT INTO student_interests (student_number, interests)
SELECT u.number, (ARRAY['Football', 'Basketball', 'Volleyball', 'Running', 'Hiking', 'Surfing', 'Photography', 'Music',
  'Guitar', 'Piano', 'Reading', 'Cinema', 'Theatre', 'Gaming', 'Chess', 'Cooking', 'Travelling', 'Volunteering', 'Dance',
  'Anime', 'Podcasts', 'Yoga', 'Cycling', 'Board games', 'Open source', 'Startups', 'Fashion', 'Painting'])
  [pg_temp.pick(s.key || 'interest' || n, 28) + 1]
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
CROSS JOIN generate_series(1, 2) AS n
WHERE pg_temp.pick(s.key || 'has interest' || n, 2) = 0
ON CONFLICT DO NOTHING;

INSERT INTO student_languages (student_number, languages)
SELECT u.number, l.language
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
CROSS JOIN LATERAL (VALUES
  ('PORTUGUESE', true),
  ('ENGLISH', pg_temp.pick(s.key || 'english', 10) < 8),
  ((ARRAY['SPANISH', 'FRENCH', 'GERMAN', 'ITALIAN'])[pg_temp.pick(s.key || 'third', 4) + 1],
    pg_temp.pick(s.key || 'third language', 5) = 0)
) AS l(language, speaks)
WHERE l.speaks
ON CONFLICT DO NOTHING;

-- personality profiles, each trait one of the test's 17 values. The ones who haven't logged in yet and about 2% more
-- still have to take it
WITH profile AS MATERIALIZED (
  SELECT st.number, nextval(pg_get_serial_sequence('personality_profile', 'id')) AS id,
    (pg_temp.pick(s.key || 'o1', 9) + pg_temp.pick(s.key || 'o2', 9)) / 16.0 AS openness,
    (pg_temp.pick(s.key || 'c1', 9) + pg_temp.pick(s.key || 'c2', 9)) / 16.0 AS conscientiousness,
    (pg_temp.pick(s.key || 'e1', 9) + pg_temp.pick(s.key || 'e2', 9)) / 16.0 AS extraversion,
    (pg_temp.pick(s.key || 'a1', 9) + pg_temp.pick(s.key || 'a2', 9)) / 16.0 AS agreeableness,
    (pg_temp.pick(s.key || 'n1', 9) + pg_temp.pick(s.key || 'n2', 9)) / 16.0 AS neuroticism
  FROM gen_student s
  JOIN users u ON u.personal_email = s.personal_email
  JOIN student st ON st.number = u.number
  WHERE st.personality_profile_id IS NULL AND NOT u.must_change_password
    AND pg_temp.pick(s.key || 'no test', 50) > 0),
inserted AS (
  INSERT INTO personality_profile (id, openness, conscientiousness, extraversion, agreeableness, neuroticism)
  SELECT id, openness, conscientiousness, extraversion, agreeableness, neuroticism FROM profile)
UPDATE student s SET personality_profile_id = p.id
FROM profile p
WHERE s.number = p.number;

-- the planner only knows how big a table is once it's analyzed, and on a new database these just got thousands of
-- rows. Without the ANALYZEs here and below it plans for empty tables and the first start takes minutes
ANALYZE users, student, gen_student, gen_teacher;

-- every subject's home: the first degree that has it, whose teachers give it, and its place among that semester's
-- subjects, which spreads the exams over the exam weeks
CREATE TEMP TABLE gen_home AS
SELECT h.*, row_number() OVER (PARTITION BY h.degree_code, h.curricular_year, h.semester ORDER BY h.code) - 1 AS idx
FROM (
  SELECT DISTINCT ON (ds.subject_id) ds.subject_id, s.code, ds.curricular_year, ds.semester, c.code AS degree_code
  FROM degree_subject ds
  JOIN subject s ON s.id = ds.subject_id
  JOIN degree d ON d.id = ds.degree_id
  JOIN gen_cohort c ON c.degree = d.name
  ORDER BY ds.subject_id, c.ord
) h;

-- three years of every subject: 2024 and 2025 are finished, 2026 is this one
INSERT INTO subject_edition (subject_id, academic_year)
SELECT h.subject_id, ay
FROM gen_home h
CROSS JOIN generate_series(2024, 2026) AS ay
ON CONFLICT (subject_id, academic_year) DO NOTHING;

-- what each edition is graded on, the weights adding up to 100%. Design and project subjects are all projects, the
-- rest have exams. The group projects take groups of 3 to 5, from any class. Only editions with no assignments yet,
-- so a teacher's own aren't mixed with these
WITH edition AS MATERIALIZED (
  SELECT e.id AS edition_id, e.academic_year AS ay, s.code, h.semester, h.idx,
    CASE WHEN c.name IN ('Design', 'Project Management') THEN 3 ELSE pg_temp.pick(s.code || 'assessment', 3) END
      AS pattern,
    CASE WHEN h.semester = 1 THEN make_date(e.academic_year + 1, 1, 18) ELSE make_date(e.academic_year + 1, 6, 14) END
      AS exams_from
  FROM subject_edition e
  JOIN subject s ON s.id = e.subject_id
  JOIN category c ON c.id = s.category_id
  JOIN gen_home h ON h.subject_id = s.id
  WHERE NOT EXISTS (SELECT 1 FROM assignment a WHERE a.subject_edition_id = e.id)),
item AS MATERIALIZED (
  SELECT ed.*, p.name, p.type, p.weight, p.kind,
    nextval(pg_get_serial_sequence('assignment', 'id')) AS id,
    CASE WHEN p.group_work THEN nextval(pg_get_serial_sequence('grouping_rule', 'id')) END AS rule_id
  FROM edition ed
  JOIN (VALUES
    (0, 'Midterm exam', 'EXAM', 0.4, 'mid', false),
    (0, 'Final exam', 'EXAM', 0.6, 'exam', false),
    (1, 'Group project', 'PROJECT', 0.4, 'project', true),
    (1, 'Final exam', 'EXAM', 0.6, 'exam', false),
    (2, 'Practical test', 'PRACTICAL_EXAM', 0.3, 'practical', false),
    (2, 'Group project', 'PROJECT', 0.3, 'project', true),
    (2, 'Final exam', 'EXAM', 0.4, 'exam', false),
    (3, 'Individual essay', 'PROJECT', 0.3, 'mid', false),
    (3, 'Group project', 'PROJECT', 0.7, 'project', true)
  ) AS p(pattern, name, type, weight, kind, group_work) ON p.pattern = ed.pattern),
rule AS (
  INSERT INTO grouping_rule (id, min_size, optimal_size, max_size, same_class)
  SELECT rule_id, 3, 4, 5, false FROM item WHERE rule_id IS NOT NULL)
INSERT INTO assignment (id, name, type, weight, date, subject_edition_id, grouping_rule_id)
SELECT i.id, i.name, i.type, i.weight,
  CASE i.kind
    WHEN 'mid' THEN CASE WHEN i.semester = 1 THEN make_date(i.ay, 11, 2) ELSE make_date(i.ay + 1, 4, 12) END
      + pg_temp.pick(i.code || i.ay || 'mid', 10)::int
    WHEN 'practical' THEN CASE WHEN i.semester = 1 THEN make_date(i.ay, 11, 23) ELSE make_date(i.ay + 1, 5, 3) END
      + pg_temp.pick(i.code || i.ay || 'practical', 8)::int
    WHEN 'project' THEN CASE WHEN i.semester = 1 THEN make_date(i.ay + 1, 1, 8) ELSE make_date(i.ay + 1, 6, 4) END
      + pg_temp.pick(i.code || i.ay || 'project', 7)::int
    -- a year's five exams on Monday, Wednesday, Friday, Monday and Wednesday of the exam weeks
    ELSE i.exams_from + (8 - extract(isodow FROM i.exams_from)::int) % 7 + (ARRAY[0, 2, 4, 7, 9])[i.idx % 5 + 1]
  END,
  i.edition_id, i.rule_id
FROM item i;

-- what each generated student took every year: their degree's subjects for the year they were in, in their own
-- class. Grades come from pg_temp.grade, so a final grade is known before it's saved, and a subject failed in 2024
-- is taken again in 2025, and again in 2026 if it's failed twice
CREATE TEMP TABLE gen_attempt AS
SELECT u.number, s.class_code, ay, ds.subject_id, sub.code AS subject_code, NULL::numeric AS final
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
JOIN degree d ON d.name = s.degree
CROSS JOIN generate_series(2024, 2026) AS ay
JOIN degree_subject ds ON ds.degree_id = d.id AND ds.curricular_year = s.y - (2026 - ay)
JOIN subject sub ON sub.id = ds.subject_id;

UPDATE gen_attempt g SET final = (
  SELECT floor(sum(a.weight * pg_temp.grade(g.number, a.id, g.subject_code)) + 0.5)
  FROM subject_edition e JOIN assignment a ON a.subject_edition_id = e.id
  WHERE e.subject_id = g.subject_id AND e.academic_year = g.ay)
WHERE g.ay = 2024;

-- a student taking a subject again joins its classes in turn, so no class gets all of them
CREATE TEMP TABLE gen_class AS
SELECT ay, subject_id, class_code,
  row_number() OVER (PARTITION BY ay, subject_id ORDER BY length(class_code), class_code) AS k,
  count(*) OVER (PARTITION BY ay, subject_id) AS classes
FROM (SELECT DISTINCT ay, subject_id, class_code FROM gen_attempt) c;

INSERT INTO gen_attempt
SELECT f.number, c.class_code, 2025, f.subject_id, f.subject_code, NULL
FROM (SELECT g.*, row_number() OVER (PARTITION BY g.subject_id ORDER BY g.number) AS r
  FROM gen_attempt g WHERE g.ay = 2024 AND g.final < 10) f
JOIN gen_class c ON c.ay = 2025 AND c.subject_id = f.subject_id AND c.k = (f.r - 1) % c.classes + 1;

UPDATE gen_attempt g SET final = (
  SELECT floor(sum(a.weight * pg_temp.grade(g.number, a.id, g.subject_code)) + 0.5)
  FROM subject_edition e JOIN assignment a ON a.subject_edition_id = e.id
  WHERE e.subject_id = g.subject_id AND e.academic_year = g.ay)
WHERE g.ay = 2025;

INSERT INTO gen_attempt
SELECT f.number, c.class_code, 2026, f.subject_id, f.subject_code, NULL
FROM (SELECT g.*, row_number() OVER (PARTITION BY g.subject_id ORDER BY g.number) AS r
  FROM gen_attempt g WHERE g.ay = 2025 AND g.final < 10) f
JOIN gen_class c ON c.ay = 2026 AND c.subject_id = f.subject_id AND c.k = (f.r - 1) % c.classes + 1;

-- the classes those need, each with a teacher from the subject's home degree: its classes are handed out five at a
-- time, so a teacher has about five classes a semester
INSERT INTO class_section (subject_edition_id, code, teacher_number)
SELECT e.id, n.class_code, u.number
FROM (
  SELECT c.*, h.degree_code,
    row_number() OVER (PARTITION BY c.ay, h.degree_code, h.semester
      ORDER BY h.curricular_year, h.code, length(c.class_code), c.class_code) AS r
  FROM (SELECT DISTINCT ay, subject_id, class_code FROM gen_attempt) c
  JOIN gen_home h ON h.subject_id = c.subject_id
) n
JOIN subject_edition e ON e.subject_id = n.subject_id AND e.academic_year = n.ay
JOIN gen_teacher t ON t.code = n.degree_code AND t.i = (n.r - 1) / 5 % t.pool + 1
JOIN users u ON u.personal_email = t.personal_email
ON CONFLICT (subject_edition_id, code) DO NOTHING;

-- an edition's teachers are the ones of its classes, and a class from above without one gets the edition's
INSERT INTO subject_edition_teachers (subject_edition_id, teachers_number)
SELECT DISTINCT subject_edition_id, teacher_number FROM class_section WHERE teacher_number IS NOT NULL
ON CONFLICT DO NOTHING;

UPDATE class_section cs
SET teacher_number = (SELECT min(t.teachers_number) FROM subject_edition_teachers t
  WHERE t.subject_edition_id = cs.subject_edition_id)
WHERE cs.teacher_number IS NULL;

-- about a quarter of the generated teachers can't teach two hours of one day this year (GR13)
INSERT INTO unavailable_slot (teacher_number, academic_year, day, start_time)
SELECT u.number, 2026, (ARRAY['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'])[pg_temp.pick(t.key || 'day', 5) + 1],
  CASE WHEN pg_temp.pick(t.key || 'when', 2) = 0 THEN TIME '08:00' ELSE TIME '18:00' END + slot * INTERVAL '30 minutes'
FROM gen_teacher t
JOIN users u ON u.personal_email = t.personal_email
CROSS JOIN generate_series(0, 3) AS slot
WHERE pg_temp.pick(t.key || 'busy', 4) = 0
  AND NOT EXISTS (SELECT 1 FROM unavailable_slot x WHERE x.teacher_number = u.number AND x.academic_year = 2026);

INSERT INTO enrolment (student_id, subject_edition_id, class_section_id, status, final_grade)
SELECT g.number, e.id, cs.id, 'IN_PROGRESS', NULL
FROM gen_attempt g
JOIN subject_edition e ON e.subject_id = g.subject_id AND e.academic_year = g.ay
JOIN class_section cs ON cs.subject_edition_id = e.id AND cs.code = g.class_code
ON CONFLICT (student_id, subject_edition_id) DO NOTHING;

ANALYZE gen_attempt, subject_edition, class_section, assignment, enrolment;

-- every assignment of a finished year is graded, and this year's a week after their date. The demo students' final
-- grades from last year are already there, so their assignments get that grade and the average stays the same
INSERT INTO grade (value, assignment_id, enrolment_id)
SELECT coalesce(en.final_grade, pg_temp.grade(en.student_id, a.id, s.code)), a.id, en.id
FROM enrolment en
JOIN subject_edition e ON e.id = en.subject_edition_id
JOIN subject s ON s.id = e.subject_id
JOIN assignment a ON a.subject_edition_id = e.id
WHERE e.academic_year < 2026 OR a.date < CURRENT_DATE - 7
ON CONFLICT (enrolment_id, assignment_id) DO NOTHING;

ANALYZE grade;

-- the final grade sets itself once everything is graded and the weights add up to 100% (GR2)
UPDATE enrolment en
SET final_grade = f.final, status = CASE WHEN f.final >= 10 THEN 'PASSED' ELSE 'FAILED' END
FROM (
  SELECT en.id, floor(sum(a.weight * CAST(g.value AS numeric)) + 0.5) AS final, count(g.id) AS graded,
    count(a.id) AS assignments, sum(a.weight) AS weight
  FROM enrolment en
  JOIN assignment a ON a.subject_edition_id = en.subject_edition_id
  LEFT JOIN grade g ON g.assignment_id = a.id AND g.enrolment_id = en.id
  WHERE en.final_grade IS NULL
  GROUP BY en.id
) f
WHERE en.id = f.id AND f.graded = f.assignments AND f.weight = 1;

-- published groups for every group project up to this semester's, about four students each from the whole edition.
-- Next semester's are left for the teachers to generate. Each published group has its chat (#236)
WITH target AS (
  SELECT a.id, a.subject_edition_id, a.date
  FROM assignment a
  JOIN subject_edition e ON e.id = a.subject_edition_id
  JOIN gen_home h ON h.subject_id = e.subject_id
  WHERE a.grouping_rule_id IS NOT NULL AND (e.academic_year < 2026 OR h.semester = 1)
    AND NOT EXISTS (SELECT 1 FROM student_group g WHERE g.assignment_id = a.id)),
member AS (
  SELECT t.id AS assignment_id, t.date, en.student_id,
    row_number() OVER (PARTITION BY t.id ORDER BY pg_temp.pick(en.student_id || ':' || t.id, 1000000), en.student_id)
      AS r,
    count(*) OVER (PARTITION BY t.id) AS n
  FROM target t
  JOIN enrolment en ON en.subject_edition_id = t.subject_edition_id),
grouped AS (
  SELECT assignment_id, date, student_id, ((r - 1) % greatest(1, round(n / 4.0)) + 1)::int AS number
  FROM member WHERE n >= 3),
new_group AS MATERIALIZED (
  SELECT g.*, nextval(pg_get_serial_sequence('student_group', 'id')) AS id,
    nextval(pg_get_serial_sequence('chat', 'id')) AS chat_id
  FROM (SELECT DISTINCT assignment_id, date, number FROM grouped) g),
inserted_group AS (
  INSERT INTO student_group (id, number, status, assignment_id)
  SELECT id, number, 'PUBLISHED', assignment_id FROM new_group),
inserted_member AS (
  INSERT INTO student_group_members (group_id, members_number)
  SELECT g.id, m.student_id FROM grouped m JOIN new_group g USING (assignment_id, number)),
inserted_chat AS (
  INSERT INTO chat (id, created_at)
  SELECT chat_id, CAST(date - 85 AS timestamp) + INTERVAL '10 hours' FROM new_group)
INSERT INTO group_chat (id, group_id)
SELECT chat_id, id FROM new_group;

-- this year's days without classes (#336): holidays and the exam seasons, only on a year Staff haven't marked yet
INSERT INTO day_off (academic_year, first_day, last_day, reason)
SELECT 2026, v.first_day, v.last_day, v.reason
FROM (VALUES
  (DATE '2026-10-05', DATE '2026-10-05', 'Republic Day'),
  (DATE '2026-12-01', DATE '2026-12-01', 'Restoration of Independence'),
  (DATE '2026-12-08', DATE '2026-12-08', 'Immaculate Conception'),
  (DATE '2026-12-21', DATE '2027-01-01', 'Christmas holidays'),
  (DATE '2027-01-18', DATE '2027-01-30', 'Exam season'),
  (DATE '2027-03-22', DATE '2027-04-02', 'Easter holidays'),
  (DATE '2027-06-10', DATE '2027-06-10', 'Portugal Day'),
  (DATE '2027-06-14', DATE '2027-06-30', 'Exam season')
) AS v(first_day, last_day, reason)
WHERE NOT EXISTS (SELECT 1 FROM day_off d WHERE d.academic_year = 2026);

-- lessons: every class of this semester has its weekly sessions every week so far, each on a day and time the class
-- keeps. Each session gets its planned duration and a room of its type. A subject without a plan gets one two-hour
-- classroom lesson a week. Days without classes are skipped, and each start adds only the past lessons that are
-- still missing, with attendance already registered.
CREATE TEMP TABLE seed_sessions AS
SELECT cs.id AS class_section_id, w.position, w.room_type, w.minutes,
  pg_temp.pick(cs.id || ':' || w.position || 'day', 5)::int AS day_index,
  pg_temp.pick(cs.id || ':' || w.position || 'time', 25 - w.minutes / 30)::int AS time_index
FROM class_section cs
JOIN subject_edition e ON e.id = cs.subject_edition_id AND e.academic_year = 2026
JOIN gen_home h ON h.subject_id = e.subject_id AND h.semester = 1
CROSS JOIN LATERAL (
  SELECT w.position, w.minutes, w.room_type FROM weekly_session w WHERE w.subject_id = e.subject_id
  UNION ALL
  SELECT 0, 120, 'CLASSROOM' WHERE NOT EXISTS (SELECT 1 FROM weekly_session w WHERE w.subject_id = e.subject_id)
) AS w;

-- the greedy room per session: for each room type and day, the sessions in time order each take the first room whose
-- last session already ended, so overlapping sessions never share one and each type only uses the rooms it needs.
-- A recursive CTE carries the end time of each room; a function can't, Spring's script splitter cuts on every
-- semicolon and doesn't know dollar-quoting
WITH RECURSIVE ordered AS (
  SELECT s.class_section_id, s.position, s.room_type, s.day_index, s.time_index, s.minutes,
    s.time_index * 30 AS start_min, s.time_index * 30 + s.minutes AS end_min,
    row_number() OVER (PARTITION BY s.room_type, s.day_index
      ORDER BY s.time_index, s.time_index * 30 + s.minutes, s.class_section_id, s.position) AS rn
  FROM seed_sessions s
),
colored AS (
  SELECT o.class_section_id, o.position, o.room_type, o.day_index, o.time_index, o.minutes,
    1 AS room_index, ARRAY[o.end_min]::int[] AS room_ends, o.rn
  FROM ordered o
  WHERE o.rn = 1
  UNION ALL
  SELECT o.class_section_id, o.position, o.room_type, o.day_index, o.time_index, o.minutes,
    r.room AS room_index,
    CASE WHEN r.room <= array_length(c.room_ends, 1)
      THEN c.room_ends[1 : r.room - 1] || ARRAY[o.end_min] || c.room_ends[r.room + 1 :]
      ELSE c.room_ends || ARRAY[o.end_min]
    END AS room_ends,
    o.rn
  FROM ordered o
  JOIN colored c ON c.room_type = o.room_type AND c.day_index = o.day_index AND c.rn + 1 = o.rn
  CROSS JOIN LATERAL (
    SELECT g.r AS room
    FROM generate_series(1, array_length(c.room_ends, 1) + 1) AS g(r)
    WHERE g.r > array_length(c.room_ends, 1) OR c.room_ends[g.r] <= o.start_min
    ORDER BY g.r
    LIMIT 1
  ) r
),
lesson_rooms AS (
  SELECT type, coalesce(array_agg(id ORDER BY code) FILTER (WHERE space IS NOT NULL), array_agg(id ORDER BY code)) AS ids
  FROM room
  WHERE active
  GROUP BY type
),
assigned AS (
  SELECT c.class_section_id, c.room_index, c.room_type, c.day_index, c.time_index, c.minutes
  FROM colored c
),
weeks AS (
  SELECT a.*, week, CAST(DATE '2026-09-14' + week * 7 + a.day_index AS timestamp)
    + TIME '08:00' + a.time_index * INTERVAL '30 minutes' AS starts_at
  FROM assigned a
  CROSS JOIN generate_series(0, 19) AS week
)
INSERT INTO lesson (class_section_id, starts_at, ends_at, room_id, attendance_registered)
SELECT w.class_section_id, w.starts_at, w.starts_at + w.minutes * INTERVAL '1 minute',
  CASE WHEN w.room_index <= cardinality(lr.ids) THEN lr.ids[w.room_index] END, true
FROM weeks w
JOIN lesson_rooms lr ON lr.type = w.room_type
WHERE w.starts_at < LOCALTIMESTAMP
  AND NOT EXISTS (SELECT 1 FROM day_off d
    WHERE d.academic_year = 2026 AND CAST(w.starts_at AS date) BETWEEN d.first_day AND d.last_day)
ON CONFLICT (class_section_id, starts_at) DO NOTHING;

ANALYZE lesson, student_group, student_group_members, chat;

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
  ('joao.pereira@example.com', 'PROG1', 9, false),
  ('joao.pereira@example.com', 'DB', 10, false),
  ('joao.pereira@example.com', 'STAT', 8, false),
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

-- the generated students miss a few lessons, and about one in ten misses a lot of them, below the 70% minimum.
-- Students with a statute have no attendance (GR7), so they're left out. One in five absences is justified
INSERT INTO absence (enrolment_id, lesson_id, justified)
SELECT en.id, l.id, pg_temp.pick(en.id || ':' || l.id || 'why', 5) = 0
FROM gen_student s
JOIN users u ON u.personal_email = s.personal_email
JOIN student st ON st.number = u.number AND st.statute_type IS NULL
JOIN enrolment en ON en.student_id = u.number
JOIN subject_edition e ON e.id = en.subject_edition_id AND e.academic_year = 2026
JOIN lesson l ON l.class_section_id = en.class_section_id
WHERE pg_temp.pick(en.id || ':' || l.id, 100) < CASE pg_temp.pick(s.key || 'skips', 10)
  WHEN 0 THEN 35 WHEN 1 THEN 20 ELSE 2 + pg_temp.pick(s.key || 'skips how much', 6) END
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

-- the generated university's tutoring: about one in eight of the students in the top 5% of a subject they passed
-- applied to tutor it this year (#79). Most were approved by a teacher of this year's edition, some are still
-- waiting and a few were turned down
WITH ranked AS (
  SELECT en.student_id, e.subject_id, en.final_grade,
    rank() OVER (PARTITION BY e.id ORDER BY en.final_grade DESC) AS position,
    count(*) OVER (PARTITION BY e.id) AS students
  FROM enrolment en
  JOIN subject_edition e ON e.id = en.subject_edition_id
  WHERE e.academic_year < 2026 AND en.final_grade IS NOT NULL),
applicant AS (
  SELECT DISTINCT r.student_id, r.subject_id, s.key || sub.code AS key
  FROM ranked r
  JOIN users u ON u.number = r.student_id AND u.account_status = 'ACTIVE'
  JOIN gen_student s ON s.personal_email = u.personal_email
  JOIN subject sub ON sub.id = r.subject_id
  WHERE r.final_grade >= 10 AND r.position <= ceil(r.students * 0.05)
    AND pg_temp.pick(s.key || sub.code || 'applies', 8) = 0),
decision AS (
  SELECT a.*,
    CASE WHEN pg_temp.pick(a.key || 'decision', 20) < 11 THEN 'APPROVED'
      WHEN pg_temp.pick(a.key || 'decision', 20) < 16 THEN 'PENDING' ELSE 'REJECTED' END AS status,
    TIMESTAMP '2026-09-16 10:00' + pg_temp.pick(a.key || 'sent', 12) * INTERVAL '1 day'
      + pg_temp.pick(a.key || 'sent at', 10) * INTERVAL '1 hour' AS submitted_at
  FROM applicant a)
INSERT INTO tutor_application (student_number, subject_id, status, motivation, rejection_reason, submitted_at,
  decided_at, decided_by_number)
SELECT d.student_id, d.subject_id, d.status,
  (ARRAY['I really liked this subject and I''d like to help others get through it.',
    'I had a good grade and I enjoy explaining things to my classmates.',
    'Helping others is the best way to keep it fresh for my own exams.',
    'Last year a tutor helped me a lot, now I want to do the same.',
    NULL])[pg_temp.pick(d.key || 'why', 5) + 1],
  CASE WHEN d.status = 'REJECTED' THEN (ARRAY['We already have enough tutors for this subject this semester.',
    'Please apply again after the first test.', NULL])[pg_temp.pick(d.key || 'no', 3) + 1] END,
  d.submitted_at,
  CASE WHEN d.status <> 'PENDING' THEN d.submitted_at + (1 + pg_temp.pick(d.key || 'took', 3)) * INTERVAL '1 day' END,
  CASE WHEN d.status <> 'PENDING' THEN (SELECT min(t.teachers_number) FROM subject_edition e
    JOIN subject_edition_teachers t ON t.subject_edition_id = e.id
    WHERE e.subject_id = d.subject_id AND e.academic_year = 2026) END
FROM decision d
WHERE NOT EXISTS (SELECT 1 FROM tutor_application a WHERE a.student_number = d.student_id AND a.subject_id = d.subject_id);

INSERT INTO tutor_role (application_id, student_id, subject_id)
SELECT a.id, a.student_number, a.subject_id
FROM tutor_application a
WHERE a.status = 'APPROVED'
ON CONFLICT DO NOTHING;

-- their StudyRooms: up to three finished ones and up to two coming up, a few of those cancelled. No two of these
-- rooms share time, five a day from 14:00, so nobody is in two at once
WITH tutor AS (
  SELECT r.id AS role_id, u.number, s.key || sub.code AS key
  FROM tutor_role r
  JOIN users u ON u.number = r.student_id
  JOIN gen_student s ON s.personal_email = u.personal_email
  JOIN subject sub ON sub.id = r.subject_id),
room AS (
  SELECT t.*, k, k <= p.past AS finished
  FROM tutor t
  CROSS JOIN LATERAL (SELECT pg_temp.pick(t.key || 'past rooms', 4)::int AS past,
    pg_temp.pick(t.key || 'next rooms', 3)::int AS next) AS p
  CROSS JOIN generate_series(1, 5) AS k
  WHERE k <= p.past + p.next),
slot AS (
  SELECT r.*, row_number() OVER (PARTITION BY r.finished ORDER BY r.number, r.key, r.k) - 1 AS g,
    (ARRAY['Going over the midterm', 'Exercises before the final exam', 'Questions about the group project',
      'Solving last year''s exam', 'Recap of the first chapters', 'Practice with past questions',
      'Last questions before the test', 'The hardest exercises, step by step', 'The key concepts in one session',
      'Revision for the exam'])[(pg_temp.pick(r.key || 'topic', 10) + r.k) % 10 + 1] AS description
  FROM room r)
INSERT INTO study_room (tutor_role_id, description, capacity, link, starts_at, ends_at, status, cancellation_reason)
SELECT s.role_id, s.description, 4 + pg_temp.pick(s.key || s.k || 'places', 9)::int,
  'https://meet.google.com/' || translate(substr(md5(s.key || s.k), 1, 3) || '-' || substr(md5(s.key || s.k), 4, 4)
    || '-' || substr(md5(s.key || s.k), 8, 3), '0123456789', 'ghijkmnpqr'),
  t.starts_at, t.starts_at + INTERVAL '90 minutes',
  CASE WHEN s.finished THEN 'COMPLETED'
    WHEN pg_temp.pick(s.key || s.k || 'cancelled', 8) = 0 THEN 'CANCELLED' ELSE 'SCHEDULED' END,
  CASE WHEN NOT s.finished AND pg_temp.pick(s.key || s.k || 'cancelled', 8) = 0
    THEN 'Something came up, sorry. I''ll open another one soon.' END
FROM slot s
CROSS JOIN LATERAL (
  SELECT CAST(CASE WHEN s.finished THEN CURRENT_DATE - 3 - (s.g / 5)::int ELSE CURRENT_DATE + 1 + (s.g / 5)::int END
    AS timestamp) + INTERVAL '14 hours' + (s.g % 5) * INTERVAL '90 minutes' AS starts_at
) AS t
WHERE NOT EXISTS (SELECT 1 FROM study_room x WHERE x.tutor_role_id = s.role_id AND x.description = s.description);

-- who joined them: students of this year's edition who haven't passed it, never the tutor. A finished room had at
-- least two, and most of them came
INSERT INTO participation (study_room_id, student_id, joined_at, attended)
SELECT sr.id, c.student_id,
  sr.starts_at - (1 + pg_temp.pick(sr.id || ':' || c.student_id || 'joined', 4)) * INTERVAL '1 day'
    - pg_temp.pick(sr.id || ':' || c.student_id || 'hour', 10) * INTERVAL '1 hour',
  sr.status = 'COMPLETED' AND pg_temp.pick(sr.id || ':' || c.student_id || 'came', 10) < 8
FROM study_room sr
JOIN tutor_role r ON r.id = sr.tutor_role_id
JOIN users tutor ON tutor.number = r.student_id
JOIN gen_student gt ON gt.personal_email = tutor.personal_email
JOIN subject_edition e ON e.subject_id = r.subject_id AND e.academic_year = 2026
CROSS JOIN LATERAL (
  SELECT en.student_id
  FROM enrolment en
  JOIN users u ON u.number = en.student_id AND u.account_status = 'ACTIVE'
  JOIN gen_student gs ON gs.personal_email = u.personal_email
  WHERE en.subject_edition_id = e.id AND en.status = 'IN_PROGRESS' AND en.student_id <> r.student_id
  ORDER BY pg_temp.pick(sr.id || ':' || en.student_id, 1000000), en.student_id
  LIMIT CASE WHEN sr.status = 'COMPLETED' THEN 2 + pg_temp.pick(sr.id || 'joined', sr.capacity - 1)
    ELSE pg_temp.pick(sr.id || 'joined', sr.capacity + 1) END
) AS c
WHERE NOT EXISTS (SELECT 1 FROM participation p WHERE p.study_room_id = sr.id)
ON CONFLICT (study_room_id, student_id) DO NOTHING;

UPDATE study_room sr SET status = 'FULL'
WHERE sr.status = 'SCHEDULED' AND sr.capacity <= (SELECT count(*) FROM participation p WHERE p.study_room_id = sr.id);

-- most of the students who came rated the tutor within a couple of days, most of them happy
INSERT INTO rating (participation_id, stars, comment, rated_at)
SELECT p.id, (ARRAY[5, 5, 5, 5, 5, 4, 4, 4, 3, 2])[pg_temp.pick(p.id || 'stars', 10) + 1],
  CASE WHEN pg_temp.pick(p.id || 'comment', 3) = 0 THEN (ARRAY['Really clear, thank you!',
    'Helped me a lot with the exercises.', 'Good session, a bit fast at the end.', 'Explains better than the slides.',
    'Very patient with our questions.', 'Would join again.', 'Great examples.',
    'The past exam questions were exactly what I needed.'])[pg_temp.pick(p.id || 'says', 8) + 1] END,
  sr.ends_at + (2 + pg_temp.pick(p.id || 'when', 46)) * INTERVAL '1 hour'
FROM participation p
JOIN study_room sr ON sr.id = p.study_room_id
JOIN tutor_role r ON r.id = sr.tutor_role_id
JOIN users tutor ON tutor.number = r.student_id
JOIN gen_student gt ON gt.personal_email = tutor.personal_email
WHERE p.attended AND pg_temp.pick(p.id || 'rates', 10) < 7
ON CONFLICT (participation_id) DO NOTHING;

-- the achievements those rooms earned, with the same criteria the app checks: rooms with at least two attendees
-- count, Top Rated is an average of 4.5 in a subject from at least 5 students, each student's own average first
WITH counted AS (
  SELECT sr.id, r.student_id, r.subject_id, sr.ends_at
  FROM study_room sr
  JOIN tutor_role r ON r.id = sr.tutor_role_id
  WHERE sr.status = 'COMPLETED'
    AND (SELECT count(*) FROM participation p WHERE p.study_room_id = sr.id AND p.attended) >= 2),
student_average AS (
  SELECT c.student_id AS tutor, c.subject_id, p.student_id, avg(ra.stars) AS stars, max(ra.rated_at) AS rated_at
  FROM counted c
  JOIN participation p ON p.study_room_id = c.id
  JOIN rating ra ON ra.participation_id = p.id
  GROUP BY c.student_id, c.subject_id, p.student_id),
top_rated AS (
  SELECT DISTINCT ON (tutor) tutor, max(rated_at) AS earned_at
  FROM student_average
  GROUP BY tutor, subject_id HAVING count(*) >= 5 AND avg(stars) >= 4.5
  ORDER BY tutor, max(rated_at)),
earned AS (
  SELECT student_id, 'FIRST_STUDYROOM' AS achievement, min(ends_at) AS earned_at FROM counted GROUP BY student_id
  UNION ALL
  SELECT student_id, 'DEDICATED_TUTOR', max(ends_at) FROM counted GROUP BY student_id HAVING count(*) >= 10
  UNION ALL
  SELECT c.student_id, 'MENTOR', max(c.ends_at)
  FROM counted c JOIN participation p ON p.study_room_id = c.id AND p.attended
  GROUP BY c.student_id HAVING count(DISTINCT p.student_id) >= 15
  UNION ALL
  SELECT tutor, 'TOP_RATED', earned_at FROM top_rated)
INSERT INTO earned_achievement (student_id, achievement, earned_at, verification_code)
SELECT student_id, achievement, earned_at + INTERVAL '1 hour', CAST(gen_random_uuid() AS varchar)
FROM earned
ON CONFLICT DO NOTHING;

-- Computer Science's January exams (#353): one session per auditorium the class needs, starting with Aula Magna,
-- students in number order. Each year's exams have their own time of day, so nobody is in two at once (GR14)
WITH exam AS (
  SELECT a.id, a.date, a.subject_edition_id, h.curricular_year
  FROM assignment a
  JOIN subject_edition e ON e.id = a.subject_edition_id AND e.academic_year = 2026
  JOIN gen_home h ON h.subject_id = e.subject_id AND h.degree_code = 'cs' AND h.semester = 1
  WHERE a.type = 'EXAM' AND a.name = 'Final exam'
    AND NOT EXISTS (SELECT 1 FROM evaluation_session s WHERE s.assignment_id = a.id)),
hall AS (
  SELECT r.id, r.capacity,
    coalesce(sum(r.capacity) OVER (ORDER BY r.capacity DESC, r.code ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0)
      AS seats_before
  FROM room r WHERE r.type = 'AUDITORIUM' AND r.active),
taker AS (
  SELECT x.id AS assignment_id, x.date, x.curricular_year, en.student_id,
    row_number() OVER (PARTITION BY x.id ORDER BY en.student_id) AS seat
  FROM exam x JOIN enrolment en ON en.subject_edition_id = x.subject_edition_id),
placed AS (
  SELECT t.*, h.id AS room_id
  FROM taker t JOIN hall h ON t.seat > h.seats_before AND t.seat <= h.seats_before + h.capacity),
new_session AS MATERIALIZED (
  SELECT p.*, nextval(pg_get_serial_sequence('evaluation_session', 'id')) AS id
  FROM (SELECT DISTINCT assignment_id, room_id, date, curricular_year FROM placed) p),
inserted AS (
  INSERT INTO evaluation_session (id, assignment_id, room_id, starts_at, ends_at)
  SELECT id, assignment_id, room_id, date + (ARRAY[TIME '09:00', TIME '12:30', TIME '16:00'])[curricular_year],
    date + (ARRAY[TIME '11:30', TIME '15:00', TIME '18:30'])[curricular_year]
  FROM new_session)
INSERT INTO evaluation_session_students (evaluation_session_id, students_number)
SELECT s.id, p.student_id FROM placed p JOIN new_session s USING (assignment_id, room_id);

-- chats (GR8 to GR11): what classmates say to each other, one line after another
CREATE TEMP TABLE gen_script AS
SELECT * FROM (VALUES
  ('dm', 1, 1, 'Hey, did you get the notes from today''s class?'),
  ('dm', 1, 2, 'Yes, I''ll send them tonight'),
  ('dm', 1, 3, 'Thanks, you''re a lifesaver'),
  ('dm', 2, 1, 'Are you going to the study session tomorrow?'),
  ('dm', 2, 2, 'Probably, what time is it?'),
  ('dm', 2, 3, 'Six, in the library'),
  ('dm', 2, 4, 'Ok, see you there'),
  ('dm', 3, 1, 'Do you know when the project is due?'),
  ('dm', 3, 2, 'I think it''s in January, right after the holidays'),
  ('dm', 3, 3, 'We haven''t even started'),
  ('dm', 3, 4, 'Let''s meet on Thursday and split it up'),
  ('dm', 3, 5, 'Deal'),
  ('dm', 4, 1, 'Can you explain exercise 3 to me?'),
  ('dm', 4, 2, 'Sure, it''s easier than it looks'),
  ('dm', 4, 3, 'I''ve been stuck on it for an hour'),
  ('dm', 4, 4, 'Call me in 10 minutes?'),
  ('dm', 4, 5, 'Perfect'),
  ('dm', 5, 1, 'Did the teacher post the grades yet?'),
  ('dm', 5, 2, 'Not yet, maybe on Friday'),
  ('dm', 5, 3, 'Fingers crossed'),
  ('dm', 6, 1, 'Lunch at the canteen?'),
  ('dm', 6, 2, 'Give me 5 minutes'),
  ('dm', 6, 3, 'I''ll save you a seat'),
  ('dm', 7, 1, 'Happy birthday!!'),
  ('dm', 7, 2, 'Thank you!!'),
  ('dm', 8, 1, 'Is class cancelled today?'),
  ('dm', 8, 2, 'No, the email was about next week'),
  ('dm', 8, 3, 'Oh good, I almost stayed home'),
  ('dm', 9, 1, 'Who''s in your group for the project?'),
  ('dm', 9, 2, 'We got the groups already, didn''t you see?'),
  ('dm', 9, 3, 'Oh right, I''m with you then'),
  ('dm', 10, 1, 'Can I borrow your calculator for the test?'),
  ('dm', 10, 2, 'Sure, I have two'),
  ('group', 1, 1, 'Hi everyone! Shall we make a plan for the project?'),
  ('group', 1, 2, 'Yes, I can do the research part'),
  ('group', 1, 3, 'I''ll take the slides'),
  ('group', 1, 4, 'Then I''ll write the report'),
  ('group', 1, 5, 'Meeting on Monday after class?'),
  ('group', 1, 6, 'Works for me'),
  ('group', 2, 1, 'Who has the template?'),
  ('group', 2, 2, 'I put it in the shared folder yesterday'),
  ('group', 2, 3, 'Found it, thanks'),
  ('group', 3, 1, 'Reminder: the deadline is getting close'),
  ('group', 3, 2, 'I''m almost done with my part'),
  ('group', 3, 3, 'Same, I''ll send it tomorrow'),
  ('group', 3, 4, 'Great, then I''ll put it all together'),
  ('cohort', 1, 1, 'Does anyone know when next semester''s timetable comes out?'),
  ('cohort', 1, 2, 'Not yet, usually in January'),
  ('cohort', 1, 3, 'Hopefully no classes on Friday afternoons this time'),
  ('cohort', 1, 4, 'Dreaming is free'),
  ('cohort', 2, 1, 'Dinner on Friday to celebrate the end of the tests?'),
  ('cohort', 2, 2, 'I''m in!'),
  ('cohort', 2, 3, 'Me too, where?'),
  ('cohort', 2, 4, 'The usual place near campus, 8pm'),
  ('cohort', 2, 5, 'See you there'),
  ('cohort', 3, 1, 'Has anyone found a free room to study in?'),
  ('cohort', 3, 2, 'There''s space on the 4th floor'),
  ('cohort', 3, 3, 'Thanks, on my way')
) AS v(kind, script, line, text);

-- DMs between classmates, each student with one or two of their class, and a few with the demo students
WITH classmate AS (
  SELECT u.number, s.key, s.code, s.y, s.class_code,
    row_number() OVER (PARTITION BY s.code, s.y, s.class_code ORDER BY u.number) AS r,
    count(*) OVER (PARTITION BY s.code, s.y, s.class_code) AS n
  FROM gen_student s
  JOIN users u ON u.personal_email = s.personal_email
  WHERE u.account_status = 'ACTIVE' AND NOT u.must_change_password),
pair AS (
  SELECT least(a.number, b.number) AS first_number, greatest(a.number, b.number) AS second_number
  FROM classmate a
  CROSS JOIN generate_series(1, 2) AS k
  JOIN classmate b ON b.code = a.code AND b.y = a.y AND b.class_code = a.class_code
    AND b.r = (a.r - 1 + (ARRAY[1, 4])[k]) % a.n + 1
  WHERE a.number <> b.number AND pg_temp.pick(a.key || 'dm' || k, 3) > 0
  UNION
  SELECT least(u.number, c.number), greatest(u.number, c.number)
  FROM (VALUES
    ('diogo.student@example.com', 'cs', 3, 'T1', 3),
    ('ines.duarte@example.com', 'cs', 2, 'T1', 2),
    ('joao.pereira@example.com', 'cs', 2, 'T2', 1),
    ('beatriz.lopes@example.com', 'cs', 1, 'T1', 2)
  ) AS v(personal_email, code, y, class_code, friends)
  JOIN users u ON u.personal_email = v.personal_email
  JOIN classmate c ON c.code = v.code AND c.y = v.y AND c.class_code = v.class_code AND c.r <= v.friends),
new_dm AS MATERIALIZED (
  SELECT p.*, nextval(pg_get_serial_sequence('chat', 'id')) AS id
  FROM pair p
  WHERE NOT EXISTS (SELECT 1 FROM direct_chat d
    WHERE d.first_user_number = p.first_number AND d.second_user_number = p.second_number)),
inserted AS (
  INSERT INTO chat (id, created_at)
  SELECT id, CAST(CURRENT_DATE - 30 - pg_temp.pick(first_number || ':' || second_number, 30)::int AS timestamp)
    + INTERVAL '10 hours'
  FROM new_dm)
INSERT INTO direct_chat (id, first_user_number, second_user_number)
SELECT id, first_number, second_number FROM new_dm;

-- a study group chat per degree and year (#226), made by one of them, with about a third of the year in it
WITH cohort AS (
  SELECT s.code, s.degree, s.y, u.number,
    row_number() OVER (PARTITION BY s.code, s.y ORDER BY u.number) AS r
  FROM gen_student s
  JOIN users u ON u.personal_email = s.personal_email
  WHERE u.account_status = 'ACTIVE' AND NOT u.must_change_password
    AND (pg_temp.pick(s.key || 'cohort chat', 3) = 0 OR s.i = 1)),
new_chat AS MATERIALIZED (
  SELECT c.code, c.y, c.number AS owner_number,
    c.degree || ', ' || c.y || (ARRAY['st', 'nd', 'rd', 'th'])[c.y] || ' year' AS name,
    nextval(pg_get_serial_sequence('chat', 'id')) AS id
  FROM cohort c
  WHERE c.r = 1 AND NOT EXISTS (SELECT 1 FROM custom_chat x
    WHERE x.name = c.degree || ', ' || c.y || (ARRAY['st', 'nd', 'rd', 'th'])[c.y] || ' year')),
inserted_chat AS (
  INSERT INTO chat (id, created_at)
  SELECT id, TIMESTAMP '2026-09-20 21:00' FROM new_chat),
inserted_custom AS (
  INSERT INTO custom_chat (id, name, owner_number)
  SELECT id, name, owner_number FROM new_chat)
INSERT INTO custom_chat_member (chat_id, user_number, position)
SELECT n.id, c.number, c.r - 1
FROM new_chat n JOIN cohort c ON c.code = n.code AND c.y = n.y;

-- the messages, only in chats that don't have any yet. DMs alternate between the two, group chats go round the
-- members. This semester's project groups talk in about two of three chats
-- Insert each script in line order so message ids follow sent_at for chat history.
INSERT INTO message (chat_id, author_number, text, sent_at, reply)
SELECT d.id,
  CASE WHEN (l.line + pg_temp.pick(d.id || 'starts', 2)) % 2 = 1 THEN d.first_user_number ELSE d.second_user_number END,
  l.text,
  c.created_at + pg_temp.pick(d.id || 'day', 25) * INTERVAL '1 day' + pg_temp.pick(d.id || 'hour', 12) * INTERVAL '1 hour'
    + l.line * INTERVAL '3 minutes',
  false
FROM direct_chat d
JOIN chat c ON c.id = d.id
JOIN users a ON a.number = d.first_user_number AND a.personal_email LIKE '%@example.com'
JOIN users b ON b.number = d.second_user_number AND b.personal_email LIKE '%@example.com'
JOIN gen_script l ON l.kind = 'dm' AND l.script = pg_temp.pick(d.id || 'script', 10) + 1
WHERE NOT EXISTS (SELECT 1 FROM message m WHERE m.chat_id = d.id)
ORDER BY d.id, l.line;

INSERT INTO message (chat_id, author_number, text, sent_at, reply)
SELECT gc.id, m.members_number, l.text,
  c.created_at + (1 + pg_temp.pick(gc.id || 'day', 10)) * INTERVAL '1 day'
    + pg_temp.pick(gc.id || 'hour', 10) * INTERVAL '1 hour' + l.line * INTERVAL '7 minutes',
  false
FROM group_chat gc
JOIN chat c ON c.id = gc.id
JOIN student_group g ON g.id = gc.group_id
JOIN assignment a ON a.id = g.assignment_id
JOIN subject_edition e ON e.id = a.subject_edition_id AND e.academic_year = 2026
JOIN gen_script l ON l.kind = 'group' AND l.script = pg_temp.pick(gc.id || 'script', 3) + 1
CROSS JOIN LATERAL (
  SELECT sm.members_number FROM student_group_members sm WHERE sm.group_id = g.id ORDER BY sm.members_number
  OFFSET (l.line - 1) % (SELECT count(*) FROM student_group_members x WHERE x.group_id = g.id) LIMIT 1
) AS m
WHERE pg_temp.pick(gc.id || 'talks', 3) > 0
  AND NOT EXISTS (SELECT 1 FROM message x WHERE x.chat_id = gc.id)
ORDER BY gc.id, l.line;

INSERT INTO message (chat_id, author_number, text, sent_at, reply)
SELECT cc.id, m.user_number, l.text,
  CAST(CURRENT_DATE - 2 - pg_temp.pick(cc.id || 'day', 20)::int AS timestamp) + INTERVAL '19 hours'
    + l.line * INTERVAL '4 minutes',
  false
FROM custom_chat cc
JOIN users o ON o.number = cc.owner_number AND o.personal_email LIKE '%@example.com'
JOIN gen_script l ON l.kind = 'cohort' AND l.script = pg_temp.pick(cc.id || 'script', 3) + 1
JOIN custom_chat_member m ON m.chat_id = cc.id
  AND m.position = (l.line - 1) % least(6, (SELECT count(*) FROM custom_chat_member x WHERE x.chat_id = cc.id))
WHERE NOT EXISTS (SELECT 1 FROM message x WHERE x.chat_id = cc.id)
ORDER BY cc.id, l.line;

ANALYZE chat, direct_chat, group_chat, custom_chat_member, message;

-- most people read their chats up to the last message, the rest have something unread
INSERT INTO chat_settings (chat_id, user_number, last_read_at, notification_level)
SELECT m.chat_id, p.user_number, max(m.sent_at), NULL
FROM message m
JOIN (
  SELECT d.id AS chat_id, d.first_user_number AS user_number FROM direct_chat d
  UNION ALL SELECT d.id, d.second_user_number FROM direct_chat d
  UNION ALL SELECT gc.id, sm.members_number FROM group_chat gc JOIN student_group_members sm ON sm.group_id = gc.group_id
  UNION ALL SELECT chat_id, user_number FROM custom_chat_member
) AS p ON p.chat_id = m.chat_id
JOIN users u ON u.number = p.user_number AND u.personal_email LIKE '%@example.com'
WHERE pg_temp.pick(m.chat_id || ':' || p.user_number || 'read', 4) > 0
GROUP BY m.chat_id, p.user_number
ON CONFLICT (chat_id, user_number) DO NOTHING;

INSERT INTO reaction (emoji, message_id, user_number)
SELECT (ARRAY['👍', '❤️', '😂', '🔥', '👏'])[pg_temp.pick(m.id || 'emoji', 5) + 1], m.id,
  CASE WHEN m.author_number = d.first_user_number THEN d.second_user_number ELSE d.first_user_number END
FROM message m
JOIN direct_chat d ON d.id = m.chat_id
JOIN users u ON u.number = m.author_number AND u.personal_email LIKE '%@example.com'
WHERE pg_temp.pick(m.id || 'reacted', 6) = 0
ON CONFLICT (message_id, user_number) DO NOTHING;

-- the helpdesk (#362): tickets from students, teachers and a few visitors, some answered by Staff
WITH bank AS (
  SELECT * FROM (VALUES
    (1, 'student', 'ACCOUNT', 'Can''t log in after changing my password',
      'I changed my password yesterday and now it says my credentials are wrong.',
      'We sent a reset code to your personal email, use it to choose a new password.', NULL, 'RESOLVED', 26),
    (2, 'student', 'GRADES_AND_ENROLMENT', 'Missing grade in my midterm',
      'My midterm grade isn''t on the Grades page but my classmates already have theirs.',
      'The teacher hadn''t saved it yet, it''s there now.', 'Got it, thank you!', 'RESOLVED', 21),
    (3, 'student', 'GRADES_AND_ENROLMENT', 'Can I change class?',
      'I''m in T3 but I work in the mornings, can I move to a class in the afternoon?',
      'We asked the course coordinator, we''ll get back to you this week.', NULL, 'IN_PROGRESS', 6),
    (4, 'student', 'TECHNICAL', 'Calendar doesn''t load on my phone',
      'The calendar page stays blank on Safari on my iPhone.', NULL, NULL, 'OPEN', 2),
    (5, 'student', 'TECHNICAL', 'Notifications come back as unread',
      'I mark them as read and after a refresh some are unread again.',
      'Could you tell us which browser you use?', 'Firefox on Linux.', 'IN_PROGRESS', 9),
    (6, 'student', 'OTHER', 'Lost student card',
      'I lost my student card on campus, where do I get a new one?',
      'Go to the academic services desk with your ID. It takes about a week.', NULL, 'RESOLVED', 15),
    (7, 'student', 'ACCOUNT', 'Change my personal email',
      'I don''t use my old personal email any more, can you change it to my new one?', NULL, NULL, 'OPEN', 1),
    (8, 'student', 'GRADES_AND_ENROLMENT', 'Credit for a subject from my previous university',
      'I did Statistics at another university, can it count here?',
      'Send us the syllabus and the certificate and we''ll ask the department.', NULL, 'IN_PROGRESS', 12),
    (9, 'student', 'OTHER', 'Working student statute',
      'I started working full time, how do I get the working student statute?',
      'Bring your work contract to the academic services and we''ll add it.', 'Thanks, I''ll go tomorrow.', 'RESOLVED',
      18),
    (10, 'student', 'TECHNICAL', 'Can''t join a StudyRoom',
      'The Join button doesn''t do anything for the room on Thursday.', NULL, NULL, 'OPEN', 3),
    (11, 'teacher', 'GRADES_AND_ENROLMENT', 'A student is missing from my class list',
      'One of my students says she''s enrolled but she isn''t on my list.',
      'She was in another class of the same subject, we moved her to yours.', NULL, 'RESOLVED', 11),
    (12, 'teacher', 'TECHNICAL', 'Exporting the grade sheet',
      'Is there a way to export the grade sheet to a spreadsheet?', NULL, NULL, 'OPEN', 4),
    (13, 'guest', 'ACCOUNT', 'No access to my institutional email',
      'I''m a new student and I never got my login details.', 'We sent them again to the email on your application.',
      NULL, 'RESOLVED', 20),
    (14, 'guest', 'OTHER', 'Applications for next year',
      'When do applications for the next academic year open?', NULL, NULL, 'OPEN', 5),
    (15, 'guest', 'TECHNICAL', 'The website doesn''t open',
      'I get an error when I try to open the site on my work computer.', NULL, NULL, 'OPEN', 1)
  ) AS v(n, who, category, subject, description, answer, follow_up, status, days_ago)),
student_author AS (
  SELECT u.number, row_number() OVER (ORDER BY pg_temp.pick(s.key || 'ticket', 1000000), u.number) AS n
  FROM gen_student s JOIN users u ON u.personal_email = s.personal_email WHERE u.account_status = 'ACTIVE'),
teacher_author AS (
  SELECT u.number, row_number() OVER (ORDER BY pg_temp.pick(t.key || 'ticket', 1000000), u.number) + 10 AS n
  FROM gen_teacher t JOIN users u ON u.personal_email = t.personal_email),
new_ticket AS MATERIALIZED (
  SELECT b.*, coalesce(s.number, t.number) AS author_number,
    CAST(CURRENT_DATE - b.days_ago AS timestamp) + (9 + pg_temp.pick(b.subject, 9)) * INTERVAL '1 hour' AS created_at,
    nextval(pg_get_serial_sequence('ticket', 'id')) AS id
  FROM bank b
  LEFT JOIN student_author s ON b.who = 'student' AND s.n = b.n
  LEFT JOIN teacher_author t ON b.who = 'teacher' AND t.n = b.n
  WHERE NOT EXISTS (SELECT 1 FROM ticket x WHERE x.subject = b.subject)),
inserted AS (
  INSERT INTO ticket (id, category, created_at, description, status, subject, updated_at, author_number, guest_email,
    guest_ip, guest_token_hash)
  SELECT id, category, created_at, description, status, subject,
    created_at + CASE WHEN follow_up IS NOT NULL THEN INTERVAL '30 hours' WHEN answer IS NOT NULL THEN INTERVAL '5 hours'
      ELSE INTERVAL '0 hours' END,
    author_number,
    CASE WHEN who = 'guest' THEN 'visitor' || n || '@example.com' END,
    CASE WHEN who = 'guest' THEN '203.0.113.' || n END,
    CASE WHEN who = 'guest' THEN md5('demo guest ticket ' || n) END
  FROM new_ticket)
INSERT INTO ticket_reply (created_at, text, author_number, ticket_id)
SELECT t.created_at + INTERVAL '5 hours', t.answer, staff.number, t.id
FROM new_ticket t
JOIN users staff ON staff.personal_email = (ARRAY['sofia.staff@example.com', 'carla.mendes@example.com',
  'paulo.guedes@example.com'])[t.n % 3 + 1]
WHERE t.answer IS NOT NULL
UNION ALL
SELECT t.created_at + INTERVAL '30 hours', t.follow_up, t.author_number, t.id
FROM new_ticket t
WHERE t.follow_up IS NOT NULL;

ANALYZE study_room, participation, rating, earned_achievement, tutor_application, ticket, ticket_reply, notification;

-- notifications (#364) for what happened above: this year's grades, this semester's groups, tutor applications,
-- StudyRooms to rate, achievements and answered tickets. Older ones are read
INSERT INTO notification (created_at, params, read, target, target_id, type, recipient_number)
SELECT n.created_at, n.params, n.created_at < LOCALTIMESTAMP - INTERVAL '2 days'
    AND pg_temp.pick(n.type || n.recipient_number || ':' || coalesce(n.target_id, 0)
      || coalesce(n.params ->> 'assignment', ''), 5) > 0,
  n.target, n.target_id, n.type, n.recipient_number
FROM (
  SELECT CAST(a.date + 6 AS timestamp) + INTERVAL '15 hours' AS created_at,
    jsonb_build_object('assignment', a.name, 'subject', s.name) AS params, 'SUBJECT_EDITION' AS target,
    e.id AS target_id, 'GRADE_GIVEN' AS type, en.student_id AS recipient_number
  FROM grade g
  JOIN assignment a ON a.id = g.assignment_id
  JOIN enrolment en ON en.id = g.enrolment_id
  JOIN subject_edition e ON e.id = en.subject_edition_id AND e.academic_year = 2026
  JOIN subject s ON s.id = e.subject_id
  UNION ALL
  SELECT c.created_at, jsonb_build_object('subject', s.name, 'assignment', a.name, 'number', g.number), 'ASSIGNMENT',
    a.id, 'GROUP_PUBLISHED', sm.members_number
  FROM student_group g
  JOIN group_chat gc ON gc.group_id = g.id
  JOIN chat c ON c.id = gc.id
  JOIN student_group_members sm ON sm.group_id = g.id
  JOIN assignment a ON a.id = g.assignment_id
  JOIN subject_edition e ON e.id = a.subject_edition_id AND e.academic_year = 2026
  JOIN subject s ON s.id = e.subject_id
  UNION ALL
  SELECT ta.decided_at,
    jsonb_strip_nulls(jsonb_build_object('subject', s.name, 'subjectId', s.id, 'reason', ta.rejection_reason)),
    'TUTOR_APPLICATION', ta.id,
    CASE ta.status WHEN 'APPROVED' THEN 'TUTOR_APPLICATION_APPROVED' ELSE 'TUTOR_APPLICATION_REJECTED' END,
    ta.student_number
  FROM tutor_application ta
  JOIN subject s ON s.id = ta.subject_id
  WHERE ta.status IN ('APPROVED', 'REJECTED') AND ta.decided_at IS NOT NULL
  UNION ALL
  SELECT sr.ends_at + INTERVAL '1 hour', jsonb_build_object('subject', s.name, 'startsAt',
      to_char(sr.starts_at, 'YYYY-MM-DD"T"HH24:MI'), 'tutor', tu.name),
    'STUDYROOM', sr.id, 'STUDYROOM_RATING_OPEN', p.student_id
  FROM participation p
  JOIN study_room sr ON sr.id = p.study_room_id
  JOIN tutor_role r ON r.id = sr.tutor_role_id
  JOIN users tu ON tu.number = r.student_id
  JOIN subject s ON s.id = r.subject_id
  WHERE p.attended
  UNION ALL
  SELECT ea.earned_at, jsonb_build_object('achievement', ea.achievement), 'ACHIEVEMENT', NULL, 'ACHIEVEMENT_EARNED',
    ea.student_id
  FROM earned_achievement ea
  UNION ALL
  SELECT r.created_at, jsonb_build_object('subject', t.subject), 'TICKET', t.id, 'TICKET_ANSWERED', t.author_number
  FROM ticket t
  JOIN ticket_reply r ON r.ticket_id = t.id AND r.author_number <> t.author_number
  WHERE t.author_number IS NOT NULL
) AS n
JOIN users u ON u.number = n.recipient_number AND u.personal_email LIKE '%@example.com'
WHERE n.created_at <= LOCALTIMESTAMP
  AND NOT EXISTS (SELECT 1 FROM notification x WHERE x.recipient_number = n.recipient_number AND x.type = n.type
    AND x.target_id IS NOT DISTINCT FROM n.target_id
    AND (x.params ->> 'assignment') IS NOT DISTINCT FROM (n.params ->> 'assignment')
    AND (x.params ->> 'achievement') IS NOT DISTINCT FROM (n.params ->> 'achievement'));

-- The store's first priced cosmetics (#553). The frontend draws each item from its code.
INSERT INTO store_item (code, kind, price, active)
VALUES
  ('FRAME_NEON', 'FRAME', 120, TRUE),
  ('FRAME_LAUREL', 'FRAME', 150, TRUE),
  ('FRAME_ORBIT', 'FRAME', 200, TRUE),
  ('FRAME_RED_LIGHTNING', 'FRAME', 180, TRUE),
  ('FRAME_INK_BERRIES', 'FRAME', 155, TRUE),
  ('FRAME_PINK_BLOSSOMS', 'FRAME', 130, TRUE),
  ('FRAME_ROSE_PINK', 'FRAME', 120, TRUE),
  ('FRAME_AMBER_ORANGE', 'FRAME', 120, TRUE),
  ('FRAME_MINT_GREEN', 'FRAME', 120, TRUE),
  ('FRAME_WESTERN', 'FRAME', 165, TRUE),
  ('FRAME_CAT_BLACK', 'FRAME', 120, TRUE),
  ('FRAME_CAT_WHITE', 'FRAME', 120, TRUE),
  ('FRAME_CAT_GOLD', 'FRAME', 120, TRUE),
  ('FRAME_ENERGY_RED', 'FRAME', 150, TRUE),
  ('FRAME_ENERGY_GREEN', 'FRAME', 150, TRUE),
  ('FRAME_ENERGY_BLUE', 'FRAME', 150, TRUE),
  ('FRAME_ENERGY_TEAL', 'FRAME', 150, TRUE),
  ('FRAME_ENERGY_PINK', 'FRAME', 150, TRUE),
  ('FRAME_ENERGY_ORANGE', 'FRAME', 150, TRUE),
  ('FRAME_DUEL', 'FRAME', 195, TRUE),
  ('FRAME_INK_TITLE', 'FRAME', 175, TRUE),
  ('FRAME_INK_PORTRAITS', 'FRAME', 185, TRUE),
  ('FRAME_RAVEN', 'FRAME', 180, TRUE),
  ('FRAME_CAMPER', 'FRAME', 155, TRUE),
  ('FRAME_METALLIC', 'FRAME', 145, TRUE),
  ('FRAME_INK_WARRIOR', 'FRAME', 190, TRUE),
  ('EFFECT_GLOW', 'PICTURE_EFFECT', 80, TRUE),
  ('EFFECT_SPARKLES', 'PICTURE_EFFECT', 100, TRUE),
  ('EFFECT_PARTICLES', 'PICTURE_EFFECT', 140, TRUE),
  ('GRADIENT_SUNSET', 'NAME_GRADIENT', 90, TRUE),
  ('GRADIENT_OCEAN', 'NAME_GRADIENT', 90, TRUE),
  ('GRADIENT_AURORA', 'NAME_GRADIENT', 130, TRUE),
  ('PASS_MIDNIGHT', 'PASS_SKIN', 110, TRUE),
  ('PASS_HOLOGRAM', 'PASS_SKIN', 180, TRUE),
  ('PASS_CAMPUS', 'PASS_SKIN', 70, TRUE),
  ('PASS_FIELD_NOTES', 'PASS_SKIN', 100, TRUE),
  ('PASS_OBSERVATORY', 'PASS_SKIN', 150, TRUE),
  ('PASS_PRISM', 'PASS_SKIN', 175, TRUE),
  ('TITLE_NIGHT_OWL', 'TITLE', 50, TRUE),
  ('TITLE_DEAN_LIST', 'TITLE', 75, TRUE),
  ('TITLE_GROUP_GLUE', 'TITLE', 60, TRUE),
  ('TITLE_EARLY_BIRD', 'TITLE', 50, TRUE),
  ('TITLE_DEADLINE_HERO', 'TITLE', 75, TRUE),
  ('TITLE_CURIOUS_MIND', 'TITLE', 60, TRUE),
  ('OPENING_CONFETTI', 'OPENING_EFFECT', 160, TRUE),
  ('OPENING_CURTAIN', 'OPENING_EFFECT', 140, TRUE),
  ('OPENING_STARFALL', 'OPENING_EFFECT', 220, TRUE),
  ('STICKER_ROCKET', 'STICKER', 55, TRUE),
  ('STICKER_TROPHY', 'STICKER', 65, TRUE),
  ('STICKER_STUDY_KIT', 'STICKER', 90, TRUE),
  ('STICKER_FOCUS_TIMER', 'STICKER', 60, TRUE),
  ('STICKER_FLASHCARDS', 'STICKER', 65, TRUE),
  ('STICKER_STUDY_PALS', 'STICKER', 105, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Paid stickers are new IDs. The existing chat stickers stay free (#553).
INSERT INTO store_item_stickers (store_item_id, sticker)
SELECT item.id, pack.sticker
FROM (VALUES
  ('STICKER_ROCKET', 'STUDY_ROCKET'),
  ('STICKER_TROPHY', 'STUDY_TROPHY'),
  ('STICKER_STUDY_KIT', 'STUDY_BOOKS'),
  ('STICKER_STUDY_KIT', 'STUDY_LIGHTBULB'),
  ('STICKER_FOCUS_TIMER', 'STUDY_TIMER'),
  ('STICKER_FLASHCARDS', 'STUDY_FLASHCARDS'),
  ('STICKER_STUDY_PALS', 'STUDY_SPROUT'),
  ('STICKER_STUDY_PALS', 'STUDY_PUZZLE')
) AS pack(code, sticker)
JOIN store_item item ON item.code = pack.code
WHERE NOT EXISTS (
  SELECT 1 FROM store_item_stickers saved WHERE saved.store_item_id = item.id AND saved.sticker = pack.sticker
)
ON CONFLICT DO NOTHING;
