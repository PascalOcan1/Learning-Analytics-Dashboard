<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';

sendHeaders();
$user = requireAuth();
requireRole($user, ['admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$pdo = getDbConnection();
$teachers = $pdo->query(
    "SELECT user_id, first_name, last_name, email
     FROM users
     WHERE role = 'teacher'
     ORDER BY last_name, first_name"
)->fetchAll();

jsonResponse(['teachers' => $teachers]);
