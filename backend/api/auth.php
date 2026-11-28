<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';

sendHeaders();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$body = getJsonBody();
$email = trim($body['email'] ?? '');
$password = $body['password'] ?? '';

if (!$email || !$password) {
    jsonResponse(['error' => 'Email and password are required'], 400);
}

$pdo = getDbConnection();
$stmt = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, password_hash FROM users WHERE email = :email');
$stmt->execute(['email' => $email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    jsonResponse(['error' => 'Invalid credentials'], 401);
}

// Issue a random opaque token, valid 7 days
$token = bin2hex(random_bytes(32));
$expiresAt = (new DateTime('+7 days'))->format('Y-m-d H:i:s');

$insert = $pdo->prepare(
    'INSERT INTO auth_tokens (user_id, token, expires_at) VALUES (:user_id, :token, :expires_at)'
);
$insert->execute([
    'user_id'    => $user['user_id'],
    'token'      => $token,
    'expires_at' => $expiresAt,
]);

unset($user['password_hash']);

jsonResponse([
    'token' => $token,
    'user'  => $user,
]);
