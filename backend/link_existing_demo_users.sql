-- Link the explicit demo accounts to the existing school-data dataset.
-- Safe to rerun: all inserts are guarded by the existing unique keys.

START TRANSACTION;

UPDATE courses
SET teacher_id = (SELECT user_id FROM users WHERE email = 'teacher@example.com')
WHERE course_id BETWEEN 1 AND 10
  AND EXISTS (SELECT 1 FROM users WHERE email = 'teacher@example.com');

INSERT INTO enrollments (student_id, course_id, enrollment_date, status)
SELECT target.user_id, source.course_id, source.enrollment_date, source.status
FROM enrollments source
JOIN users target ON target.email = 'njoan@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM enrollments existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
  );

INSERT INTO submissions (student_id, assessment_id, score, attempt_number, submitted_at, time_spent_secs)
SELECT target.user_id, source.assessment_id, source.score, source.attempt_number,
       source.submitted_at, source.time_spent_secs
FROM submissions source
JOIN users target ON target.email = 'njoan@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM submissions existing
      WHERE existing.student_id = target.user_id
        AND existing.assessment_id = source.assessment_id
        AND existing.attempt_number = source.attempt_number
  );

INSERT INTO question_responses (submission_id, question_id, is_correct, points_earned, time_taken_secs)
SELECT copied.submission_id, response.question_id, response.is_correct,
       response.points_earned, response.time_taken_secs
FROM question_responses response
JOIN submissions original ON original.submission_id = response.submission_id
JOIN users target ON target.email = 'njoan@gmail.com'
JOIN submissions copied
  ON copied.student_id = target.user_id
 AND copied.assessment_id = original.assessment_id
 AND copied.attempt_number = original.attempt_number
WHERE original.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM question_responses existing
      WHERE existing.submission_id = copied.submission_id
        AND existing.question_id = response.question_id
  );

INSERT INTO attendance (student_id, course_id, class_date, status)
SELECT target.user_id, source.course_id, source.class_date, source.status
FROM attendance source
JOIN users target ON target.email = 'njoan@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM attendance existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.class_date = source.class_date
  );

DELETE duplicate
FROM engagement_events duplicate
JOIN engagement_events keeper
  ON keeper.event_id < duplicate.event_id
 AND keeper.student_id = duplicate.student_id
 AND keeper.course_id = duplicate.course_id
 AND keeper.event_type = duplicate.event_type
 AND keeper.resource_id <=> duplicate.resource_id
 AND keeper.duration_secs <=> duplicate.duration_secs
 AND keeper.event_time <=> duplicate.event_time
 AND CAST(keeper.metadata AS CHAR) = CAST(duplicate.metadata AS CHAR)
WHERE duplicate.student_id = (SELECT user_id FROM users WHERE email = 'njoan@gmail.com');

INSERT INTO engagement_events (student_id, course_id, event_type, resource_id, duration_secs, event_time, metadata)
SELECT target.user_id, source.course_id, source.event_type, source.resource_id,
       source.duration_secs, source.event_time, source.metadata
FROM engagement_events source
JOIN users target ON target.email = 'njoan@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM engagement_events existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.event_type = source.event_type
        AND existing.resource_id <=> source.resource_id
        AND existing.duration_secs <=> source.duration_secs
        AND existing.event_time <=> source.event_time
          AND CAST(existing.metadata AS CHAR) = CAST(source.metadata AS CHAR)
  );

INSERT INTO daily_student_summary (student_id, course_id, summary_date, avg_score, attendance_rate, engagement_mins)
SELECT target.user_id, source.course_id, source.summary_date, source.avg_score,
       source.attendance_rate, source.engagement_mins
FROM daily_student_summary source
JOIN users target ON target.email = 'njoan@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM daily_student_summary existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.summary_date = source.summary_date
  );

INSERT INTO enrollments (student_id, course_id, enrollment_date, status)
SELECT target.user_id, source.course_id, source.enrollment_date, source.status
FROM enrollments source
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM enrollments existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
  );

INSERT INTO submissions (student_id, assessment_id, score, attempt_number, submitted_at, time_spent_secs)
SELECT target.user_id, source.assessment_id, source.score, source.attempt_number,
       source.submitted_at, source.time_spent_secs
FROM submissions source
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM submissions existing
      WHERE existing.student_id = target.user_id
        AND existing.assessment_id = source.assessment_id
        AND existing.attempt_number = source.attempt_number
  );

INSERT INTO question_responses (submission_id, question_id, is_correct, points_earned, time_taken_secs)
SELECT copied.submission_id, response.question_id, response.is_correct,
       response.points_earned, response.time_taken_secs
FROM question_responses response
JOIN submissions original ON original.submission_id = response.submission_id
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
JOIN submissions copied
  ON copied.student_id = target.user_id
 AND copied.assessment_id = original.assessment_id
 AND copied.attempt_number = original.attempt_number
WHERE original.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM question_responses existing
      WHERE existing.submission_id = copied.submission_id
        AND existing.question_id = response.question_id
  );

INSERT INTO attendance (student_id, course_id, class_date, status)
SELECT target.user_id, source.course_id, source.class_date, source.status
FROM attendance source
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM attendance existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.class_date = source.class_date
  );

DELETE duplicate
FROM engagement_events duplicate
JOIN engagement_events keeper
  ON keeper.event_id < duplicate.event_id
 AND keeper.student_id = duplicate.student_id
 AND keeper.course_id = duplicate.course_id
 AND keeper.event_type = duplicate.event_type
 AND keeper.resource_id <=> duplicate.resource_id
 AND keeper.duration_secs <=> duplicate.duration_secs
 AND keeper.event_time <=> duplicate.event_time
 AND CAST(keeper.metadata AS CHAR) = CAST(duplicate.metadata AS CHAR)
WHERE duplicate.student_id = (SELECT user_id FROM users WHERE email = 'pascal.ocan1@gmail.com');

INSERT INTO engagement_events (student_id, course_id, event_type, resource_id, duration_secs, event_time, metadata)
SELECT target.user_id, source.course_id, source.event_type, source.resource_id,
       source.duration_secs, source.event_time, source.metadata
FROM engagement_events source
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM engagement_events existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.event_type = source.event_type
        AND existing.resource_id <=> source.resource_id
        AND existing.duration_secs <=> source.duration_secs
        AND existing.event_time <=> source.event_time
        AND CAST(existing.metadata AS CHAR) = CAST(source.metadata AS CHAR)
  );

INSERT INTO daily_student_summary (student_id, course_id, summary_date, avg_score, attendance_rate, engagement_mins)
SELECT target.user_id, source.course_id, source.summary_date, source.avg_score,
       source.attendance_rate, source.engagement_mins
FROM daily_student_summary source
JOIN users target ON target.email = 'pascal.ocan1@gmail.com'
WHERE source.student_id = 8
  AND NOT EXISTS (
      SELECT 1
      FROM daily_student_summary existing
      WHERE existing.student_id = target.user_id
        AND existing.course_id = source.course_id
        AND existing.summary_date = source.summary_date
  );

COMMIT;