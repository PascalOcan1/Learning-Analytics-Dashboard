<?php

const STUDENT_MAX_ACTIVE_COURSES = 6;

function studentActiveEnrollmentCount(PDO $pdo, int $studentId): int
{
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) AS c FROM enrollments WHERE student_id = :student_id AND status = 'active'"
    );
    $stmt->execute(['student_id' => $studentId]);
    return (int) $stmt->fetch()['c'];
}
