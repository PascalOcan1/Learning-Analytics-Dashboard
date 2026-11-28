<?php
require_once __DIR__ . '/TableRegistry.php';

/**
 * Engagement events
 * Note: pass 'metadata' as a PHP array/object — it will be JSON-encoded
 * automatically for the JSON column, and decoded back on read.
 */

function createEngagementEvent(array $data): int
{
    if (isset($data['metadata']) && !is_string($data['metadata'])) {
        $data['metadata'] = json_encode($data['metadata']);
    }
    return repo('engagement_events')->create($data);
}

function getEngagementEvent(int $eventId): ?array
{
    $row = repo('engagement_events')->find($eventId);
    return $row ? decodeEventMetadata($row) : null;
}

function listEngagementEvents(array $filters = [], int $limit = 100, int $offset = 0): array
{
    $rows = repo('engagement_events')->all($filters, $limit, $offset, 'event_time DESC');
    return array_map('decodeEventMetadata', $rows);
}

function updateEngagementEvent(int $eventId, array $data): bool
{
    if (isset($data['metadata']) && !is_string($data['metadata'])) {
        $data['metadata'] = json_encode($data['metadata']);
    }
    return repo('engagement_events')->update($eventId, $data);
}

function deleteEngagementEvent(int $eventId): bool
{
    return repo('engagement_events')->delete($eventId);
}

function decodeEventMetadata(array $row): array
{
    if (isset($row['metadata']) && is_string($row['metadata'])) {
        $decoded = json_decode($row['metadata'], true);
        if (json_last_error() === JSON_ERROR_NONE) {
            $row['metadata'] = $decoded;
        }
    }
    return $row;
}
