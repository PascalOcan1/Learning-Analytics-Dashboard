<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/course_access.php';
require_once __DIR__ . '/../utils/enrollment.php';

sendHeaders();
$user = requireAuth();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$pdo = getDbConnection();
ensureCourseTeachersTable($pdo);

if ($user['role'] === 'teacher') {
    $stmt = $pdo->prepare(
        'SELECT DISTINCT c.course_id, c.course_name, c.subject, c.term
         FROM courses c
         LEFT JOIN course_teachers ct ON ct.course_id = c.course_id
         WHERE c.teacher_id = :teacher_id OR ct.teacher_id = :assigned_teacher_id
         ORDER BY c.course_name'
    );
    $stmt->execute([
        'teacher_id' => $user['user_id'],
        'assigned_teacher_id' => $user['user_id'],
    ]);
} elseif ($user['role'] === 'admin') {
    $stmt = $pdo->query(
        "SELECT c.course_id, c.course_name, c.subject, c.term, c.teacher_id,
                (SELECT GROUP_CONCAT(CONCAT(u.first_name, ' ', u.last_name) ORDER BY u.last_name SEPARATOR ', ')
                 FROM course_teachers ct
                 JOIN users u ON u.user_id = ct.teacher_id
                 WHERE ct.course_id = c.course_id) AS teacher_names,
                (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.course_id AND e.status = 'active') AS student_count
         FROM courses c
         ORDER BY c.course_name"
    );
} else {
    $studentId = (int) $user['user_id'];
    $stmt = $pdo->prepare(
        'SELECT c.course_id, c.course_name, c.subject, c.term,
                (SELECT GROUP_CONCAT(CONCAT(u.first_name, " ", u.last_name) ORDER BY u.last_name SEPARATOR ", ")
                 FROM course_teachers ct
                 JOIN users u ON u.user_id = ct.teacher_id
                 WHERE ct.course_id = c.course_id) AS teacher_names
         FROM courses c
         JOIN enrollments e ON e.course_id = c.course_id
         WHERE e.student_id = :student_id AND e.status = "active"
         ORDER BY c.course_name'
    );
    $stmt->execute(['student_id' => $studentId]);
    $enrolled = $stmt->fetchAll();

    $catalogStmt = $pdo->prepare(
        'SELECT c.course_id, c.course_name, c.subject, c.term,
                (SELECT GROUP_CONCAT(CONCAT(u.first_name, " ", u.last_name) ORDER BY u.last_name SEPARATOR ", ")
                 FROM course_teachers ct
                 JOIN users u ON u.user_id = ct.teacher_id
                 WHERE ct.course_id = c.course_id) AS teacher_names,
                EXISTS(
                    SELECT 1 FROM enrollments e
                    WHERE e.course_id = c.course_id
                      AND e.student_id = :student_id
                      AND e.status = "active"
                ) AS enrolled
         FROM courses c
         ORDER BY c.course_name'
    );
    $catalogStmt->execute(['student_id' => $studentId]);

    jsonResponse([
        'courses' => $enrolled,
        'catalog' => $catalogStmt->fetchAll(),
        'enrollment' => [
            'active' => count($enrolled),
            'max' => STUDENT_MAX_ACTIVE_COURSES,
        ],
    ]);
}

jsonResponse(['courses' => $stmt->fetchAll()]);
