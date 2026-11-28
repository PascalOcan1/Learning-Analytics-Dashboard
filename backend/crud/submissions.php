<?php
require_once __DIR__ . '/TableRegistry.php';

function createSubmission(array $data): int
{
    $data += ['attempt_number' => 1];
    return repo('submissions')->create($data);
}

function getSubmission(int $submissionId): ?array
{
    return repo('submissions')->find($submissionId);
}

function listSubmissions(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('submissions')->all($filters, $limit, $offset, 'submitted_at DESC');
}

function updateSubmission(int $submissionId, array $data): bool
{
    return repo('submissions')->update($submissionId, $data);
}

function deleteSubmission(int $submissionId): bool
{
    return repo('submissions')->delete($submissionId);
}
