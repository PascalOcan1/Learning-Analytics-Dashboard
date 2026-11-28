<?php
require_once __DIR__ . '/TableRegistry.php';

function createAttendance(array $data): int
{
    return repo('attendance')->create($data);
}

function getAttendance(int $attendanceId): ?array
{
    return repo('attendance')->find($attendanceId);
}

function listAttendance(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('attendance')->all($filters, $limit, $offset, 'class_date DESC');
}

function updateAttendance(int $attendanceId, array $data): bool
{
    return repo('attendance')->update($attendanceId, $data);
}

function deleteAttendance(int $attendanceId): bool
{
    return repo('attendance')->delete($attendanceId);
}
