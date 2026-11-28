<?php
require_once __DIR__ . '/TableRegistry.php';

function createAuthToken(array $data): int
{
    return repo('auth_tokens')->create($data);
}

function getAuthToken(int $tokenId): ?array
{
    return repo('auth_tokens')->find($tokenId);
}

function listAuthTokens(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('auth_tokens')->all($filters, $limit, $offset);
}

function updateAuthToken(int $tokenId, array $data): bool
{
    return repo('auth_tokens')->update($tokenId, $data);
}

function deleteAuthToken(int $tokenId): bool
{
    return repo('auth_tokens')->delete($tokenId);
}

/** Revoke all tokens for a user, e.g. on password change or "log out everywhere". */
function deleteAuthTokensForUser(int $userId): int
{
    $pdo = getDbConnection();
    $stmt = $pdo->prepare('DELETE FROM auth_tokens WHERE user_id = :uid');
    $stmt->execute(['uid' => $userId]);
    return $stmt->rowCount();
}
