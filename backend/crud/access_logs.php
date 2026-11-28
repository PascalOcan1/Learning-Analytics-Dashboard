<?php
require_once __DIR__ . '/TableRegistry.php';

/**
 * Access logs are typically append-only (audit trail), so update/delete are
 * included for completeness but should generally be restricted to admins,
 * or removed entirely, in a real compliance setup.
 */

function createAccessLog(array $data): int
{
    return repo('access_logs')->create($data);
}

function getAccessLog(int $logId): ?array
{
    return repo('access_logs')->find($logId);
}

function listAccessLogs(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('access_logs')->all($filters, $limit, $offset, 'accessed_at DESC');
}

function updateAccessLog(int $logId, array $data): bool
{
    return repo('access_logs')->update($logId, $data);
}

function deleteAccessLog(int $logId): bool
{
    return repo('access_logs')->delete($logId);
}
