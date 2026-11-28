-- Deterministic demo data for the Learning Analytics Dashboard.
-- Run learning_analytics_schema_mysql.sql, then auth_tokens_addon.sql, then this file.
-- Every table receives at least 30 rows. Re-running this file replaces the demo data.
-- Demo users all use password: password

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE auth_tokens;
TRUNCATE TABLE access_logs;
TRUNCATE TABLE daily_student_summary;
TRUNCATE TABLE engagement_events;
TRUNCATE TABLE attendance;
TRUNCATE TABLE question_responses;
TRUNCATE TABLE submissions;
TRUNCATE TABLE questions;
TRUNCATE TABLE assessments;
TRUNCATE TABLE learning_objectives;
TRUNCATE TABLE enrollments;
TRUNCATE TABLE courses;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO users (first_name, last_name, email, role, password_hash)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    CASE WHEN n <= 5 THEN CONCAT('Teacher', n) ELSE CONCAT('Student', n - 5) END,
    CASE WHEN n = 30 THEN 'Administrator' ELSE 'Demo' END,
    CONCAT('demo', n, '@example.com'),
    CASE WHEN n <= 5 THEN 'teacher' WHEN n = 30 THEN 'admin' ELSE 'student' END,
    '$2y$10$OC8RFZlM0cWKIr.O95W.8u.bZ387bSLg9jK5mAObtnd6Klaqe1g4i'
FROM seq;

-- Explicit role accounts for testing the admin and teacher dashboards.
INSERT INTO users (first_name, last_name, email, role, password_hash) VALUES
    ('Demo', 'Administrator', 'admin@example.com', 'admin', '$2y$10$OC8RFZlM0cWKIr.O95W.8u.bZ387bSLg9jK5mAObtnd6Klaqe1g4i'),
    ('Demo', 'Teacher', 'teacher@example.com', 'teacher', '$2y$10$OC8RFZlM0cWKIr.O95W.8u.bZ387bSLg9jK5mAObtnd6Klaqe1g4i');

INSERT INTO courses (course_name, subject, term, teacher_id)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    CONCAT('Demo Course ', n),
    ELT(MOD(n - 1, 6) + 1, 'Mathematics', 'Science', 'English', 'History', 'Computer Science', 'Art'),
    CASE WHEN n <= 15 THEN 'Fall 2025' ELSE 'Spring 2026' END,
    CASE
        WHEN n <= 5 THEN (SELECT user_id FROM users WHERE email = 'teacher@example.com')
        ELSE (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 6, 5) + 1, '@example.com'))
    END
FROM seq;

INSERT INTO enrollments (student_id, course_id, enrollment_date, status)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    n,
    DATE_ADD('2025-08-18', INTERVAL n DAY),
    CASE WHEN MOD(n, 10) = 0 THEN 'completed' WHEN MOD(n, 7) = 0 THEN 'dropped' ELSE 'active' END
FROM seq;

INSERT INTO learning_objectives (course_id, code, description, subject_area)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    n,
    CONCAT('OBJ-', LPAD(n, 3, '0')),
    CONCAT('Demonstrate mastery of learning objective ', n),
    ELT(MOD(n - 1, 6) + 1, 'Mathematics', 'Science', 'English', 'History', 'Computer Science', 'Art')
FROM seq;

INSERT INTO assessments (course_id, title, type, max_score, weight, assigned_date, due_date)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    n,
    CONCAT('Assessment ', n),
    ELT(MOD(n - 1, 5) + 1, 'quiz', 'test', 'assignment', 'project', 'exam'),
    CASE WHEN MOD(n, 3) = 0 THEN 100.00 ELSE 50.00 END,
    CASE WHEN MOD(n, 4) = 0 THEN 2.00 ELSE 1.00 END,
    DATE_ADD('2025-09-01', INTERVAL n DAY),
    DATE_ADD('2025-09-08', INTERVAL n DAY)
FROM seq;

INSERT INTO questions (assessment_id, objective_id, question_text, max_points)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    n,
    n,
    CONCAT('Demo question ', n, ' for objective ', n),
    CASE WHEN MOD(n, 2) = 0 THEN 5.00 ELSE 10.00 END
FROM seq;

INSERT INTO submissions (student_id, assessment_id, score, attempt_number, submitted_at, time_spent_secs)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    n,
    55.00 + MOD(n * 7, 46),
    1,
    TIMESTAMP(DATE_ADD('2025-09-10', INTERVAL n DAY), '10:00:00'),
    300 + (n * 17)
FROM seq;

INSERT INTO question_responses (submission_id, question_id, is_correct, points_earned, time_taken_secs)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    n,
    n,
    MOD(n, 3) <> 0,
    CASE WHEN MOD(n, 3) <> 0 THEN CASE WHEN MOD(n, 2) = 0 THEN 5.00 ELSE 10.00 END ELSE 0.00 END,
    30 + (n * 4)
FROM seq;

INSERT INTO attendance (student_id, course_id, class_date, status)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    n,
    DATE_ADD('2025-09-01', INTERVAL n DAY),
    ELT(MOD(n - 1, 4) + 1, 'present', 'present', 'late', 'excused')
FROM seq;

INSERT INTO engagement_events (student_id, course_id, event_type, resource_id, duration_secs, event_time, metadata)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    n,
    ELT(MOD(n - 1, 5) + 1, 'login', 'resource_view', 'video_watch', 'forum_post', 'assignment_open'),
    n,
    60 + (n * 13),
    TIMESTAMP(DATE_ADD('2025-10-01', INTERVAL n DAY), '14:30:00'),
    JSON_OBJECT('source', 'demo-seed', 'sequence', n)
FROM seq;

INSERT INTO daily_student_summary (student_id, course_id, summary_date, avg_score, attendance_rate, engagement_mins)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    n,
    DATE_ADD('2025-10-01', INTERVAL n DAY),
    60.00 + MOD(n * 3, 36),
    70.00 + MOD(n * 2, 31),
    15 + n
FROM seq;

INSERT INTO access_logs (accessed_by, target_student_id, action, accessed_at)
WITH RECURSIVE seq AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seq WHERE n < 30
)
SELECT
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 5) + 1, '@example.com')),
    (SELECT user_id FROM users WHERE email = CONCAT('demo', MOD(n - 1, 24) + 6, '@example.com')),
    ELT(MOD(n - 1, 4) + 1, 'view_student', 'view_progress', 'export_report', 'view_alerts'),
    TIMESTAMP(DATE_ADD('2025-11-01', INTERVAL n DAY), '09:15:00')
FROM seq;

INSERT INTO auth_tokens (user_id, token, expires_at)
SELECT
    user_id,
    SHA2(CONCAT('demo-token-', user_id), 256),
    DATE_ADD('2026-12-31 23:59:59', INTERVAL user_id DAY)
FROM users;
