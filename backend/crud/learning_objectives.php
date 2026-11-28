<?php
require_once __DIR__ . '/TableRegistry.php';

function createLearningObjective(array $data): int
{
    return repo('learning_objectives')->create($data);
}

function getLearningObjective(int $objectiveId): ?array
{
    return repo('learning_objectives')->find($objectiveId);
}

function listLearningObjectives(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('learning_objectives')->all($filters, $limit, $offset);
}

function updateLearningObjective(int $objectiveId, array $data): bool
{
    return repo('learning_objectives')->update($objectiveId, $data);
}

function deleteLearningObjective(int $objectiveId): bool
{
    return repo('learning_objectives')->delete($objectiveId);
}
