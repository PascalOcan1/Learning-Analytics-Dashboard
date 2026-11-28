<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/course_access.php';

sendHeaders();
$user = requireAuth();
requireRole($user, ['teacher', 'admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$courseId = isset($_GET['course_id']) ? (int)$_GET['course_id'] : null;
if (!$courseId) {
    jsonResponse(['error' => 'course_id is required'], 400);
}

$pdo = getDbConnection();

// Verify the teacher owns this course (admins can view any)
if ($user['role'] === 'teacher' && !teacherCanAccessCourse($pdo, (int) $user['user_id'], $courseId)) {
    jsonResponse(['error' => 'Forbidden'], 403);
}

// Per-student rollup: average score, attendance rate, latest engagement
$sql = "
    SELECT
        u.user_id AS student_id,
        u.first_name,
        u.last_name,
        ROUND(AVG(sub.score / a.max_score * 100), 1) AS avg_score_pct,
        ROUND(
            SUM(CASE WHEN att.status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(DISTINCT att.attendance_id), 0) * 100
        , 1) AS attendance_pct,
        COALESCE(SUM(ee.duration_secs), 0) / 60 AS engagement_minutes
    FROM enrollments e
    JOIN users u ON u.user_id = e.student_id
    LEFT JOIN submissions sub ON sub.student_id = u.user_id
    LEFT JOIN assessments a ON a.assessment_id = sub.assessment_id AND a.course_id = e.course_id
    LEFT JOIN attendance att ON att.student_id = u.user_id AND att.course_id = e.course_id
    LEFT JOIN engagement_events ee ON ee.student_id = u.user_id AND ee.course_id = e.course_id
    WHERE e.course_id = :course_id AND e.status = 'active'
    GROUP BY u.user_id, u.first_name, u.last_name
    ORDER BY avg_score_pct ASC
";

$stmt = $pdo->prepare($sql);
$stmt->execute(['course_id' => $courseId]);
$students = $stmt->fetchAll();

// Flag students "at risk": avg score below 60% or attendance below 80%
foreach ($students as &$s) {
    $s['at_risk'] = ($s['avg_score_pct'] !== null && $s['avg_score_pct'] < 60)
        || ($s['attendance_pct'] !== null && $s['attendance_pct'] < 80);
}

jsonResponse(['students' => $students]);
