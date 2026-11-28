<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';
require_once __DIR__ . '/../utils/enrollment.php';

sendHeaders();
$user = requireAuth();
requireRole($user, ['student']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$body = getJsonBody();
$courseId = isset($body['course_id']) ? (int) $body['course_id'] : 0;
$action = strtolower(trim((string) ($body['action'] ?? '')));

if ($courseId < 1 || !in_array($action, ['enroll', 'drop'], true)) {
    jsonResponse(['error' => 'course_id and action (enroll or drop) are required'], 400);
}

$pdo = getDbConnection();
$studentId = (int) $user['user_id'];

$courseStmt = $pdo->prepare('SELECT course_id, course_name FROM courses WHERE course_id = :course_id');
$courseStmt->execute(['course_id' => $courseId]);
$course = $courseStmt->fetch();
if (!$course) {
    jsonResponse(['error' => 'Course not found'], 404);
}

$pdo->beginTransaction();

try {
    $studentLock = $pdo->prepare(
        'SELECT user_id FROM users WHERE user_id = :student_id FOR UPDATE'
    );
    $studentLock->execute(['student_id' => $studentId]);

    $existingStmt = $pdo->prepare(
        'SELECT enrollment_id, status FROM enrollments
         WHERE student_id = :student_id AND course_id = :course_id
         FOR UPDATE'
    );
    $existingStmt->execute(['student_id' => $studentId, 'course_id' => $courseId]);
    $existing = $existingStmt->fetch();
    $activeCount = studentActiveEnrollmentCount($pdo, $studentId);

    if ($action === 'enroll') {
        if ($existing && $existing['status'] === 'active') {
            $pdo->rollBack();
            jsonResponse(['error' => 'You are already enrolled in this course'], 409);
        }
        if ($activeCount >= STUDENT_MAX_ACTIVE_COURSES) {
            $pdo->rollBack();
            jsonResponse([
                'error' => 'You can enroll in a maximum of ' . STUDENT_MAX_ACTIVE_COURSES . ' courses at a time. Drop a course first.',
            ], 409);
        }
        if ($existing) {
            $update = $pdo->prepare(
                "UPDATE enrollments SET status = 'active', enrollment_date = CURRENT_DATE
                 WHERE enrollment_id = :enrollment_id"
            );
            $update->execute(['enrollment_id' => $existing['enrollment_id']]);
        } else {
            $insert = $pdo->prepare(
                "INSERT INTO enrollments (student_id, course_id, status)
                 VALUES (:student_id, :course_id, 'active')"
            );
            $insert->execute(['student_id' => $studentId, 'course_id' => $courseId]);
        }
    } else {
        if (!$existing || $existing['status'] !== 'active') {
            $pdo->rollBack();
            jsonResponse(['error' => 'You are not enrolled in this course'], 404);
        }
        $update = $pdo->prepare(
            "UPDATE enrollments SET status = 'dropped' WHERE enrollment_id = :enrollment_id"
        );
        $update->execute(['enrollment_id' => $existing['enrollment_id']]);
    }

    $pdo->commit();
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    jsonResponse(['error' => 'Unable to update enrollment'], 500);
}

jsonResponse([
    'ok' => true,
    'action' => $action,
    'course' => $course,
    'enrollment' => [
        'active' => studentActiveEnrollmentCount($pdo, $studentId),
        'max' => STUDENT_MAX_ACTIVE_COURSES,
    ],
]);
