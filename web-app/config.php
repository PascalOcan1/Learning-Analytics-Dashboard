<?php

declare(strict_types=1);

session_start();

require_once __DIR__ . '/../backend/config/db/db.php';
require_once __DIR__ . '/../backend/utils/course_access.php';

const WEB_APP_NAME = 'EduAnalytics';
const STUDENT_MAX_COURSES = 6;

function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
}

function redirect(string $path): never
{
    header('Location: ' . $path);
    exit;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verify_csrf(): void
{
    $token = $_POST['csrf_token'] ?? '';
    if (!hash_equals($_SESSION['csrf_token'] ?? '', $token)) {
        http_response_code(419);
        exit('Invalid form token. Please go back and try again.');
    }
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

function require_user(): array
{
    $user = current_user();
    if (!$user) {
        redirect('index.php?page=login');
    }
    return $user;
}

function require_role(array $roles): array
{
    $user = require_user();
    if (!in_array($user['role'], $roles, true)) {
        redirect('index.php?page=dashboard');
    }
    return $user;
}

function set_user(array $user): void
{
    $_SESSION['user'] = [
        'user_id' => (int) $user['user_id'],
        'first_name' => $user['first_name'],
        'last_name' => $user['last_name'],
        'email' => $user['email'],
        'role' => $user['role'],
    ];
}

function flash(string $type, string $message): void
{
    $_SESSION['flash'][] = ['type' => $type, 'message' => $message];
}

function take_flash(): array
{
    $messages = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    return $messages;
}

function db(): PDO
{
    return getDbConnection();
}

function role_label(string $role): string
{
    return ucfirst($role);
}

function initials(array $person): string
{
    return strtoupper(substr((string) ($person['first_name'] ?? ''), 0, 1) . substr((string) ($person['last_name'] ?? ''), 0, 1));
}

function format_percent($value): string
{
    return $value === null || $value === '' ? '—' : round((float) $value) . '%';
}

function format_date(?string $date): string
{
    return $date ? date('M j, Y', strtotime($date)) : '—';
}

function accessible_courses(array $user): array
{
    $pdo = db();
    ensureCourseTeachersTable($pdo);

    if ($user['role'] === 'admin') {
        return $pdo->query(
            "SELECT c.*, (SELECT GROUP_CONCAT(CONCAT(u.first_name, ' ', u.last_name) ORDER BY u.last_name SEPARATOR ', ')
             FROM course_teachers ct JOIN users u ON u.user_id = ct.teacher_id WHERE ct.course_id = c.course_id) AS teacher_names,
             (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.course_id AND e.status = 'active') AS student_count
             FROM courses c ORDER BY c.course_name"
        )->fetchAll();
    }

    if ($user['role'] === 'teacher') {
        $stmt = $pdo->prepare(
            'SELECT DISTINCT c.* FROM courses c LEFT JOIN course_teachers ct ON ct.course_id = c.course_id
             WHERE c.teacher_id = :user_id OR ct.teacher_id = :assigned_id ORDER BY c.course_name'
        );
        $stmt->execute(['user_id' => $user['user_id'], 'assigned_id' => $user['user_id']]);
        return $stmt->fetchAll();
    }

    $stmt = $pdo->prepare(
        'SELECT c.*, (SELECT GROUP_CONCAT(CONCAT(u.first_name, " ", u.last_name) ORDER BY u.last_name SEPARATOR ", ")
         FROM course_teachers ct JOIN users u ON u.user_id = ct.teacher_id WHERE ct.course_id = c.course_id) AS teacher_names
         FROM courses c JOIN enrollments e ON e.course_id = c.course_id
         WHERE e.student_id = :student_id AND e.status = "active" ORDER BY c.course_name'
    );
    $stmt->execute(['student_id' => $user['user_id']]);
    return $stmt->fetchAll();
}

function all_courses_for_student(array $user): array
{
    $stmt = db()->prepare(
        'SELECT c.*, EXISTS(SELECT 1 FROM enrollments e WHERE e.course_id = c.course_id AND e.student_id = :student_id AND e.status = "active") AS enrolled
         FROM courses c ORDER BY c.course_name'
    );
    $stmt->execute(['student_id' => $user['user_id']]);
    return $stmt->fetchAll();
}

function course_students(int $courseId): array
{
    $stmt = db()->prepare(
        "SELECT u.user_id AS student_id, u.first_name, u.last_name, u.email,
         ROUND(AVG(sub.score / a.max_score * 100), 1) AS avg_score_pct,
         ROUND(SUM(CASE WHEN att.status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(DISTINCT att.attendance_id), 0) * 100, 1) AS attendance_pct,
         COALESCE(SUM(ee.duration_secs), 0) / 60 AS engagement_minutes
         FROM enrollments e JOIN users u ON u.user_id = e.student_id
         LEFT JOIN submissions sub ON sub.student_id = u.user_id
         LEFT JOIN assessments a ON a.assessment_id = sub.assessment_id AND a.course_id = e.course_id
         LEFT JOIN attendance att ON att.student_id = u.user_id AND att.course_id = e.course_id
         LEFT JOIN engagement_events ee ON ee.student_id = u.user_id AND ee.course_id = e.course_id
         WHERE e.course_id = :course_id AND e.status = 'active'
         GROUP BY u.user_id, u.first_name, u.last_name, u.email ORDER BY avg_score_pct ASC"
    );
    $stmt->execute(['course_id' => $courseId]);
    $students = $stmt->fetchAll();
    foreach ($students as &$student) {
        $student['at_risk'] = ($student['avg_score_pct'] !== null && $student['avg_score_pct'] < 60)
            || ($student['attendance_pct'] !== null && $student['attendance_pct'] < 80);
    }
    return $students;
}

function course_record(int $courseId): ?array
{
    $stmt = db()->prepare('SELECT * FROM courses WHERE course_id = :course_id');
    $stmt->execute(['course_id' => $courseId]);
    return $stmt->fetch() ?: null;
}

function student_detail(int $studentId, int $courseId): array
{
    $pdo = db();
    $profile = $pdo->prepare(
        'SELECT u.user_id, u.first_name, u.last_name, u.email, c.course_name, e.enrollment_date, e.status
         FROM enrollments e JOIN users u ON u.user_id = e.student_id JOIN courses c ON c.course_id = e.course_id
         WHERE e.student_id = :student_id AND e.course_id = :course_id'
    );
    $profile->execute(['student_id' => $studentId, 'course_id' => $courseId]);
    $scoreStmt = $pdo->prepare(
        'SELECT a.title, a.type, a.max_score, s.score, s.submitted_at FROM submissions s JOIN assessments a ON a.assessment_id = s.assessment_id
         WHERE s.student_id = :student_id AND a.course_id = :course_id ORDER BY s.submitted_at'
    );
    $scoreStmt->execute(['student_id' => $studentId, 'course_id' => $courseId]);
    $skills = $pdo->prepare(
        'SELECT lo.description AS objective, lo.subject_area, ROUND(AVG(qr.points_earned / q.max_points * 100), 1) AS mastery_pct
         FROM question_responses qr JOIN questions q ON q.question_id = qr.question_id JOIN submissions s ON s.submission_id = qr.submission_id
         JOIN learning_objectives lo ON lo.objective_id = q.objective_id WHERE s.student_id = :student_id AND lo.course_id = :course_id
         GROUP BY lo.objective_id, lo.description, lo.subject_area ORDER BY mastery_pct ASC'
    );
    $skills->execute(['student_id' => $studentId, 'course_id' => $courseId]);
    return ['profile' => $profile->fetch() ?: [], 'scores' => $scoreStmt->fetchAll(), 'skills' => $skills->fetchAll()];
}

function admin_counts(): array
{
    $pdo = db();
    ensureCourseTeachersTable($pdo);
    $counts = $pdo->query(
        "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
         (SELECT COUNT(*) FROM users WHERE role = 'student') AS students, (SELECT COUNT(*) FROM courses) AS courses,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS active_enrollments,
         (SELECT COUNT(*) FROM assessments WHERE due_date >= CURRENT_DATE) AS upcoming_assessments,
         (SELECT COUNT(*) FROM courses c WHERE NOT EXISTS (SELECT 1 FROM course_teachers ct WHERE ct.course_id = c.course_id) AND c.teacher_id IS NULL) AS unassigned_courses,
         (SELECT COUNT(*) FROM users u WHERE u.role = 'teacher' AND NOT EXISTS (SELECT 1 FROM course_teachers ct WHERE ct.teacher_id = u.user_id) AND NOT EXISTS (SELECT 1 FROM courses c WHERE c.teacher_id = u.user_id)) AS unassigned_teachers"
    )->fetch();
    $risk = $pdo->query(
        "SELECT COUNT(*) AS total FROM (SELECT e.student_id, e.course_id,
         (SELECT AVG(s.score / a.max_score * 100) FROM submissions s JOIN assessments a ON a.assessment_id = s.assessment_id WHERE s.student_id = e.student_id AND a.course_id = e.course_id) AS score,
         (SELECT SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0) * 100 FROM attendance att WHERE att.student_id = e.student_id AND att.course_id = e.course_id) AS attendance_pct
         FROM enrollments e WHERE e.status = 'active') flags WHERE (score IS NOT NULL AND score < 60) OR (attendance_pct IS NOT NULL AND attendance_pct < 80)"
    )->fetchColumn();
    $counts['at_risk_flags'] = (int) $risk;
    $counts['assigned_courses'] = max(0, (int) $counts['courses'] - (int) $counts['unassigned_courses']);
    return $counts;
}
