<?php
require_once __DIR__ . '/TableRegistry.php';

/**
 * Users
 * Note: pass 'password' (plain text) and it will be hashed into password_hash
 * automatically on create/update — never store plain passwords.
 */

function createUser(array $data): int
{
    if (isset($data['password'])) {
        $data['password_hash'] = password_hash($data['password'], PASSWORD_DEFAULT);
        unset($data['password']);
    }
    return repo('users')->create($data);
}

function getUser(int $userId): ?array
{
    return repo('users')->find($userId);
}

function listUsers(array $filters = [], int $limit = 100, int $offset = 0): array
{
    return repo('users')->all($filters, $limit, $offset, 'last_name');
}

function updateUser(int $userId, array $data): bool
{
    if (isset($data['password'])) {
        $data['password_hash'] = password_hash($data['password'], PASSWORD_DEFAULT);
        unset($data['password']);
    }
    return repo('users')->update($userId, $data);
}

function deleteUser(int $userId): bool
{
    return repo('users')->delete($userId);
}
