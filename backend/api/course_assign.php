<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/course_access.php';

sendHeaders();
$user = requireAuth();
requireRole($user, ['admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$body = getJsonBody();
$courseId = isset($body['course_id']) ? (int) $body['course_id'] : 0;
$teacherId = isset($body['teacher_id']) ? (int) $body['teacher_id'] : 0;
$action = strtolower(trim((string) ($body['action'] ?? '')));

if ($courseId < 1 || $teacherId < 1 || !in_array($action, ['allocate', 'deallocate'], true)) {
    jsonResponse(['error' => 'course_id, teacher_id, and action (allocate or deallocate) are required'], 400);
}

$pdo = getDbConnection();
ensureCourseTeachersTable($pdo);

$courseStmt = $pdo->prepare('SELECT course_id, course_name FROM courses WHERE course_id = :course_id');
$courseStmt->execute(['course_id' => $courseId]);
$course = $courseStmt->fetch();
if (!$course) {
    jsonResponse(['error' => 'Course not found'], 404);
}

$teacherStmt = $pdo->prepare(
    "SELECT user_id, first_name, last_name, email, role FROM users WHERE user_id = :user_id"
);
$teacherStmt->execute(['user_id' => $teacherId]);
$teacher = $teacherStmt->fetch();
if (!$teacher || $teacher['role'] !== 'teacher') {
    jsonResponse(['error' => 'Select a valid teacher account'], 400);
}

if ($action === 'allocate') {
    try {
        $insert = $pdo->prepare(
            'INSERT INTO course_teachers (course_id, teacher_id) VALUES (:course_id, :teacher_id)'
        );
        $insert->execute(['course_id' => $courseId, 'teacher_id' => $teacherId]);
    } catch (PDOException $error) {
        if ($error->getCode() === '23000') {
            jsonResponse(['error' => 'This teacher is already assigned to the course'], 409);
        }
        jsonResponse(['error' => 'Unable to allocate teacher'], 500);
    }
} else {
    $delete = $pdo->prepare(
        'DELETE FROM course_teachers WHERE course_id = :course_id AND teacher_id = :teacher_id'
    );
    $delete->execute(['course_id' => $courseId, 'teacher_id' => $teacherId]);
    if ($delete->rowCount() < 1) {
        jsonResponse(['error' => 'This teacher is not assigned to the course'], 404);
    }
}

syncCoursePrimaryTeacher($pdo, $courseId);

jsonResponse([
    'ok' => true,
    'action' => $action,
    'course' => $course,
    'teachers' => getCourseTeachers($pdo, $courseId),
]);
