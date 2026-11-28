<?php
// Shared helpers: CORS headers, JSON responses, auth guard

function sendHeaders(): void {
    header('Content-Type: application/json; charset=UTF-8');
    header('Access-Control-Allow-Origin: *'); // tighten this in production
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function jsonResponse($data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

// Very simple bearer-token auth guard.
// Tokens are opaque random strings stored in the `auth_tokens` table (see auth.php).
// Swap this for JWT if you prefer stateless tokens.
function requireAuth(): array {
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';

    if (!preg_match('/Bearer\s+(.+)/', $authHeader, $matches)) {
        jsonResponse(['error' => 'Missing or invalid Authorization header'], 401);
    }

    $token = $matches[1];
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT u.user_id, u.first_name, u.last_name, u.email, u.role
         FROM auth_tokens t
         JOIN users u ON u.user_id = t.user_id
         WHERE t.token = :token AND t.expires_at > NOW()'
    );
    $stmt->execute(['token' => $token]);
    $user = $stmt->fetch();

    if (!$user) {
        jsonResponse(['error' => 'Invalid or expired token'], 401);
    }

    return $user;
}

function requireRole(array $user, array $allowedRoles): void {
    if (!in_array($user['role'], $allowedRoles, true)) {
        jsonResponse(['error' => 'Forbidden'], 403);
    }
}
