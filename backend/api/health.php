<?php
require_once __DIR__ . '/../config/db/db.php';
require_once __DIR__ . '/../utils/helpers.php';

sendHeaders();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

try {
    $pdo = getDbConnection();
    $pdo->query('SELECT 1');
    jsonResponse(['ok' => true, 'database' => 'connected']);
} catch (Throwable $error) {
    jsonResponse(['ok' => false, 'error' => 'Database connection failed'], 503);
}