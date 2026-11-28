<?php
require_once __DIR__ . '/TableRegistry.php';

function createQuestionResponse(array $data): int
{
    return repo('question_responses')->create($data);
}

function getQuestionResponse(int $responseId): ?array
{
    return repo('question_responses')->find($responseId);
}

function listQuestionResponses(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('question_responses')->all($filters, $limit, $offset);
}

function updateQuestionResponse(int $responseId, array $data): bool
{
    return repo('question_responses')->update($responseId, $data);
}

function deleteQuestionResponse(int $responseId): bool
{
    return repo('question_responses')->delete($responseId);
}
