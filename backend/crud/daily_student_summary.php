<?php
require_once __DIR__ . '/TableRegistry.php';

function createDailyStudentSummary(array $data): int
{
    return repo('daily_student_summary')->create($data);
}

function getDailyStudentSummary(int $summaryId): ?array
{
    return repo('daily_student_summary')->find($summaryId);
}

function listDailyStudentSummaries(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('daily_student_summary')->all($filters, $limit, $offset, 'summary_date DESC');
}

function updateDailyStudentSummary(int $summaryId, array $data): bool
{
    return repo('daily_student_summary')->update($summaryId, $data);
}

function deleteDailyStudentSummary(int $summaryId): bool
{
    return repo('daily_student_summary')->delete($summaryId);
}

/**
 * Convenience "upsert" — this table has a UNIQUE (student_id, course_id, summary_date)
 * constraint, so daily rollup jobs usually want insert-or-update rather than blind create.
 */
function upsertDailyStudentSummary(int $studentId, int $courseId, string $summaryDate, array $metrics): int
{
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT summary_id FROM daily_student_summary
         WHERE student_id = :sid AND course_id = :cid AND summary_date = :date'
    );
    $stmt->execute(['sid' => $studentId, 'cid' => $courseId, 'date' => $summaryDate]);
    $existing = $stmt->fetch();

    if ($existing) {
        updateDailyStudentSummary((int) $existing['summary_id'], $metrics);
        return (int) $existing['summary_id'];
    }

    return createDailyStudentSummary(array_merge($metrics, [
        'student_id'   => $studentId,
        'course_id'    => $courseId,
        'summary_date' => $summaryDate,
    ]));
}
