<?php
require_once __DIR__ . '/TableRegistry.php';

function createCourse(array $data): int
{
    return repo('courses')->create($data);
}

function getCourse(int $courseId): ?array
{
    return repo('courses')->find($courseId);
}

function listCourses(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('courses')->all($filters, $limit, $offset, 'course_name');
}

function updateCourse(int $courseId, array $data): bool
{
    return repo('courses')->update($courseId, $data);
}

function deleteCourse(int $courseId): bool
{
    return repo('courses')->delete($courseId);
}
