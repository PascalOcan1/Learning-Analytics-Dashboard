<?php
require_once __DIR__ . '/TableRegistry.php';

function createAssessment(array $data): int
{
    return repo('assessments')->create($data);
}

function getAssessment(int $assessmentId): ?array
{
    return repo('assessments')->find($assessmentId);
}

function listAssessments(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('assessments')->all($filters, $limit, $offset, 'due_date');
}

function updateAssessment(int $assessmentId, array $data): bool
{
    return repo('assessments')->update($assessmentId, $data);
}

function deleteAssessment(int $assessmentId): bool
{
    return repo('assessments')->delete($assessmentId);
}
