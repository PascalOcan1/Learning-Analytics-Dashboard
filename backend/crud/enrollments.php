<?php
require_once __DIR__ . '/TableRegistry.php';

function createEnrollment(array $data): int
{
    $data += ['status' => 'active'];
    return repo('enrollments')->create($data);
}

function getEnrollment(int $enrollmentId): ?array
{
    return repo('enrollments')->find($enrollmentId);
}

function listEnrollments(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('enrollments')->all($filters, $limit, $offset);
}

function updateEnrollment(int $enrollmentId, array $data): bool
{
    return repo('enrollments')->update($enrollmentId, $data);
}

function deleteEnrollment(int $enrollmentId): bool
{
    return repo('enrollments')->delete($enrollmentId);
}
