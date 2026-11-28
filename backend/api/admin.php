<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/course_access.php';

sendHeaders();
$user = requireAuth();
requireRole($user, ['admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$pdo = getDbConnection();
ensureCourseTeachersTable($pdo);

$counts = $pdo->query(
    "SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
        (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
        (SELECT COUNT(*) FROM courses) AS courses,
        (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS active_enrollments,
        (SELECT COUNT(*) FROM assessments WHERE due_date >= CURRENT_DATE) AS upcoming_assessments,
        (SELECT COUNT(*)
         FROM courses c
         WHERE NOT EXISTS (
             SELECT 1 FROM course_teachers ct WHERE ct.course_id = c.course_id
         )
           AND c.teacher_id IS NULL) AS unassigned_courses,
        (SELECT COUNT(*)
         FROM users u
         WHERE u.role = 'teacher'
           AND NOT EXISTS (
               SELECT 1 FROM course_teachers ct WHERE ct.teacher_id = u.user_id
           )
           AND NOT EXISTS (
               SELECT 1 FROM courses c WHERE c.teacher_id = u.user_id
           )) AS unassigned_teachers"
)->fetch();

$atRiskStmt = $pdo->query(
    "SELECT COUNT(*) AS at_risk_flags
     FROM (
         SELECT e.student_id, e.course_id,
                (SELECT AVG(s.score / a.max_score * 100)
                 FROM submissions s
                 JOIN assessments a ON a.assessment_id = s.assessment_id
                 WHERE s.student_id = e.student_id AND a.course_id = e.course_id) AS avg_score,
                (SELECT SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0) * 100
                 FROM attendance att
                 WHERE att.student_id = e.student_id AND att.course_id = e.course_id) AS attendance_pct
         FROM enrollments e
         WHERE e.status = 'active'
     ) flags
     WHERE (avg_score IS NOT NULL AND avg_score < 60)
        OR (attendance_pct IS NOT NULL AND attendance_pct < 80)"
);
$atRisk = $atRiskStmt->fetch();
$counts['at_risk_flags'] = $atRisk['at_risk_flags'] ?? 0;

$assignedCourses = (int) $counts['courses'] - (int) $counts['unassigned_courses'];
$counts['assigned_courses'] = max(0, $assignedCourses);

jsonResponse(['counts' => $counts]);
