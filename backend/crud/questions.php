<?php
require_once __DIR__ . '/TableRegistry.php';

function createQuestion(array $data): int
{
    return repo('questions')->create($data);
}

function getQuestion(int $questionId): ?array
{
    return repo('questions')->find($questionId);
}

function listQuestions(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('questions')->all($filters, $limit, $offset);
}

function updateQuestion(int $questionId, array $data): bool
{
    return repo('questions')->update($questionId, $data);
}

function deleteQuestion(int $questionId): bool
{
    return repo('questions')->delete($questionId);
}
