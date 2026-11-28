<?php

function ensureCourseTeachersTable(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS course_teachers (
            course_id INT NOT NULL,
            teacher_id INT NOT NULL,
            assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (course_id, teacher_id),
            INDEX idx_ct_teacher (teacher_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $pdo->exec(
        'INSERT IGNORE INTO course_teachers (course_id, teacher_id)
         SELECT course_id, teacher_id FROM courses WHERE teacher_id IS NOT NULL'
    );
    $ready = true;
}

function syncCoursePrimaryTeacher(PDO $pdo, int $courseId): void
{
    $stmt = $pdo->prepare(
        'SELECT teacher_id FROM course_teachers
         WHERE course_id = :course_id
         ORDER BY assigned_at ASC, teacher_id ASC
         LIMIT 1'
    );
    $stmt->execute(['course_id' => $courseId]);
    $row = $stmt->fetch();

    $update = $pdo->prepare('UPDATE courses SET teacher_id = :teacher_id WHERE course_id = :course_id');
    if ($row) {
        $update->bindValue(':teacher_id', (int) $row['teacher_id'], PDO::PARAM_INT);
    } else {
        $update->bindValue(':teacher_id', null, PDO::PARAM_NULL);
    }
    $update->bindValue(':course_id', $courseId, PDO::PARAM_INT);
    $update->execute();
}

function teacherCanAccessCourse(PDO $pdo, int $teacherId, int $courseId): bool
{
    ensureCourseTeachersTable($pdo);
    $stmt = $pdo->prepare(
        'SELECT 1
         FROM courses c
         LEFT JOIN course_teachers ct ON ct.course_id = c.course_id
         WHERE c.course_id = :course_id
           AND (c.teacher_id = :teacher_id OR ct.teacher_id = :assigned_teacher_id)
         LIMIT 1'
    );
    $stmt->execute([
        'course_id' => $courseId,
        'teacher_id' => $teacherId,
        'assigned_teacher_id' => $teacherId,
    ]);
    return (bool) $stmt->fetch();
}

function getCourseTeachers(PDO $pdo, int $courseId): array
{
    ensureCourseTeachersTable($pdo);
    $stmt = $pdo->prepare(
        'SELECT u.user_id, u.first_name, u.last_name, u.email, ct.assigned_at
         FROM course_teachers ct
         JOIN users u ON u.user_id = ct.teacher_id
         WHERE ct.course_id = :course_id
         ORDER BY u.last_name, u.first_name'
    );
    $stmt->execute(['course_id' => $courseId]);
    $teachers = $stmt->fetchAll();
    if ($teachers) {
        return $teachers;
    }

    $fallback = $pdo->prepare(
        'SELECT u.user_id, u.first_name, u.last_name, u.email, NULL AS assigned_at
         FROM courses c
         JOIN users u ON u.user_id = c.teacher_id
         WHERE c.course_id = :course_id'
    );
    $fallback->execute(['course_id' => $courseId]);
    return $fallback->fetchAll();
}
