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

$courseId = isset($_GET['course_id']) ? (int) $_GET['course_id'] : 0;
if ($courseId < 1) {
    jsonResponse(['error' => 'course_id is required'], 400);
}

$pdo = getDbConnection();
ensureCourseTeachersTable($pdo);

if ($user['role'] === 'teacher' && !teacherCanAccessCourse($pdo, (int) $user['user_id'], $courseId)) {
    jsonResponse(['error' => 'Forbidden'], 403);
}

$courseStmt = $pdo->prepare(
    'SELECT course_id, course_name, subject, term, teacher_id, created_at
     FROM courses WHERE course_id = :course_id'
);
$courseStmt->execute(['course_id' => $courseId]);
$course = $courseStmt->fetch();
if (!$course) {
    jsonResponse(['error' => 'Course not found'], 404);
}

$studentsStmt = $pdo->prepare(
    "SELECT
        u.user_id AS student_id,
        u.first_name,
        u.last_name,
        u.email,
        e.enrollment_date,
        e.status,
        ROUND(AVG(sub.score / a.max_score * 100), 1) AS avg_score_pct,
        ROUND(
            SUM(CASE WHEN att.status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(DISTINCT att.attendance_id), 0) * 100
        , 1) AS attendance_pct
     FROM enrollments e
     JOIN users u ON u.user_id = e.student_id
     LEFT JOIN submissions sub ON sub.student_id = u.user_id
     LEFT JOIN assessments a ON a.assessment_id = sub.assessment_id AND a.course_id = e.course_id
     LEFT JOIN attendance att ON att.student_id = u.user_id AND att.course_id = e.course_id
     WHERE e.course_id = :course_id AND e.status = 'active'
     GROUP BY u.user_id, u.first_name, u.last_name, u.email, e.enrollment_date, e.status
     ORDER BY u.last_name, u.first_name"
);
$studentsStmt->execute(['course_id' => $courseId]);
$students = $studentsStmt->fetchAll();
foreach ($students as &$student) {
    $student['at_risk'] = ($student['avg_score_pct'] !== null && $student['avg_score_pct'] < 60)
        || ($student['attendance_pct'] !== null && $student['attendance_pct'] < 80);
}
unset($student);

jsonResponse([
    'course' => $course,
    'teachers' => getCourseTeachers($pdo, $courseId),
    'students' => $students,
]);
