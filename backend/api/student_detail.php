<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/course_access.php';

sendHeaders();
$user = requireAuth();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$studentId = isset($_GET['student_id']) ? (int)$_GET['student_id'] : null;
$courseId  = isset($_GET['course_id']) ? (int)$_GET['course_id'] : null;

if (!$studentId || !$courseId) {
    jsonResponse(['error' => 'student_id and course_id are required'], 400);
}

// Students may only view their own detail; teachers/admins can view any student in their course
if ($user['role'] === 'student' && (int)$user['user_id'] !== $studentId) {
    jsonResponse(['error' => 'Forbidden'], 403);
}

$pdo = getDbConnection();

if ($user['role'] === 'teacher' && !teacherCanAccessCourse($pdo, (int) $user['user_id'], $courseId)) {
    jsonResponse(['error' => 'Forbidden'], 403);
}

$profileStmt = $pdo->prepare(
    'SELECT u.user_id, u.first_name, u.last_name, c.course_name,
            e.enrollment_date, e.status
     FROM enrollments e
     JOIN users u ON u.user_id = e.student_id
     JOIN courses c ON c.course_id = e.course_id
     WHERE e.student_id = :student_id AND e.course_id = :course_id'
);
$profileStmt->execute(['student_id' => $studentId, 'course_id' => $courseId]);
$profile = $profileStmt->fetch();
if (!$profile) {
    jsonResponse(['error' => 'Student is not enrolled in this course'], 404);
}

// Scores per assessment
$scoresStmt = $pdo->prepare(
    'SELECT a.title, a.type, a.max_score, s.score, s.submitted_at
     FROM submissions s
     JOIN assessments a ON a.assessment_id = s.assessment_id
     WHERE s.student_id = :student_id AND a.course_id = :course_id
     ORDER BY s.submitted_at'
);
$scoresStmt->execute(['student_id' => $studentId, 'course_id' => $courseId]);

// Skill-gap breakdown by learning objective
$skillsStmt = $pdo->prepare(
    "SELECT lo.description AS objective, lo.subject_area,
            ROUND(AVG(qr.points_earned / q.max_points * 100), 1) AS mastery_pct
     FROM question_responses qr
     JOIN questions q ON q.question_id = qr.question_id
     JOIN submissions s ON s.submission_id = qr.submission_id
     JOIN learning_objectives lo ON lo.objective_id = q.objective_id
     WHERE s.student_id = :student_id AND lo.course_id = :course_id
     GROUP BY lo.objective_id, lo.description, lo.subject_area
     ORDER BY mastery_pct ASC"
);
$skillsStmt->execute(['student_id' => $studentId, 'course_id' => $courseId]);

$summaryStmt = $pdo->prepare(
    "SELECT
        ROUND(AVG(s.score / a.max_score * 100), 1) AS performance_score,
        (SELECT ROUND(SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) /
            NULLIF(COUNT(*), 0) * 100, 1)
         FROM attendance WHERE student_id = :student_id_attendance AND course_id = :course_id_attendance) AS attendance_pct,
        COUNT(DISTINCT s.submission_id) AS submissions_count,
        COUNT(DISTINCT CASE WHEN a.type = 'assignment' THEN s.submission_id END) AS assignment_submissions,
        COUNT(DISTINCT CASE WHEN a.type = 'quiz' THEN s.submission_id END) AS quiz_submissions,
        (SELECT COUNT(*) FROM assessments WHERE course_id = :course_id_assignments AND type = 'assignment') AS assignment_total,
        (SELECT COUNT(*) FROM assessments WHERE course_id = :course_id_quizzes AND type = 'quiz') AS quiz_total,
        (SELECT COUNT(*) FROM engagement_events WHERE student_id = :student_id_logins AND course_id = :course_id_logins AND event_type = 'login') AS login_count,
        (SELECT COALESCE(SUM(duration_secs), 0) FROM engagement_events WHERE student_id = :student_id_minutes AND course_id = :course_id_minutes) / 60 AS learning_minutes
     FROM users u
     LEFT JOIN submissions s ON s.student_id = u.user_id
     LEFT JOIN assessments a ON a.assessment_id = s.assessment_id AND a.course_id = :course_id_scores
     WHERE u.user_id = :student_id AND (a.course_id = :course_id_filter OR a.course_id IS NULL)"
);
$summaryStmt->execute([
    'student_id' => $studentId,
    'course_id_assignments' => $courseId,
    'course_id_quizzes' => $courseId,
    'student_id_logins' => $studentId,
    'course_id_logins' => $courseId,
    'student_id_minutes' => $studentId,
    'course_id_minutes' => $courseId,
    'course_id_scores' => $courseId,
    'student_id_attendance' => $studentId,
    'course_id_attendance' => $courseId,
    'course_id_filter' => $courseId,
]);

$groupsStmt = $pdo->prepare(
    "SELECT a.type,
            ROUND(AVG(s.score / a.max_score * 100), 1) AS average_pct,
            COUNT(DISTINCT s.submission_id) AS submitted,
            (SELECT COUNT(*) FROM assessments a2 WHERE a2.course_id = :course_id_total AND a2.type = a.type) AS total
     FROM assessments a
     LEFT JOIN submissions s ON s.assessment_id = a.assessment_id AND s.student_id = :student_id
     WHERE a.course_id = :course_id
     GROUP BY a.type"
);
$groupsStmt->execute([
    'course_id_total' => $courseId,
    'student_id' => $studentId,
    'course_id' => $courseId,
]);

jsonResponse([
    'profile' => $profile,
    'summary' => $summaryStmt->fetch() ?: [],
    'assessment_groups' => $groupsStmt->fetchAll(),
    'scores' => $scoresStmt->fetchAll(),
    'skills' => $skillsStmt->fetchAll(),
]);
