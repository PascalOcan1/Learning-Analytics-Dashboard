<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';

sendHeaders();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$body = getJsonBody();
$firstName = trim($body['first_name'] ?? '');
$lastName = trim($body['last_name'] ?? '');
$email = strtolower(trim($body['email'] ?? ''));
$password = $body['password'] ?? '';

if (!$firstName || !$lastName || !$email || !$password) {
    jsonResponse(['error' => 'First name, last name, email, and password are required'], 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse(['error' => 'Enter a valid email address'], 400);
}

if (strlen($password) < 8) {
    jsonResponse(['error' => 'Password must be at least 8 characters'], 400);
}

$pdo = getDbConnection();
$existing = $pdo->prepare('SELECT user_id FROM users WHERE email = :email');
$existing->execute(['email' => $email]);

if ($existing->fetch()) {
    jsonResponse(['error' => 'An account with this email already exists'], 409);
}

$pdo->beginTransaction();

try {
    $insertUser = $pdo->prepare(
        'INSERT INTO users (first_name, last_name, email, role, password_hash)
         VALUES (:first_name, :last_name, :email, :role, :password_hash)'
    );
    $insertUser->execute([
        'first_name' => $firstName,
        'last_name' => $lastName,
        'email' => $email,
        'role' => 'student',
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
    ]);

    $user = [
        'user_id' => (int) $pdo->lastInsertId(),
        'first_name' => $firstName,
        'last_name' => $lastName,
        'email' => $email,
        'role' => 'student',
    ];

    if ($user['user_id'] < 1) {
        throw new RuntimeException('User was not created');
    }

    $token = bin2hex(random_bytes(32));
    $expiresAt = (new DateTime('+7 days'))->format('Y-m-d H:i:s');
    $insertToken = $pdo->prepare(
        'INSERT INTO auth_tokens (user_id, token, expires_at) VALUES (:user_id, :token, :expires_at)'
    );
    $insertToken->execute([
        'user_id' => $user['user_id'],
        'token' => $token,
        'expires_at' => $expiresAt,
    ]);

    $pdo->commit();
    jsonResponse(['token' => $token, 'user' => $user], 201);
} catch (Throwable $error) {
    $pdo->rollBack();

    if ($error instanceof PDOException && $error->getCode() === '23000') {
        jsonResponse(['error' => 'An account with this email already exists'], 409);
    }

    jsonResponse(['error' => 'Unable to create account'], 500);
}