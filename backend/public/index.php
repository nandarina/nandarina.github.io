<?php
declare(strict_types=1);

// Production: /home/ACCOUNT/www/portfolio-api/index.php
// Private code: /home/ACCOUNT/portfolio-private/bootstrap.php
$privateDir = getenv('PORTFOLIO_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/portfolio-private';
if (!is_file($privateDir . '/bootstrap.php') || !is_file($privateDir . '/config.php')) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['error' => 'The notebook API is not configured yet.']);
    exit;
}
require $privateDir . '/bootstrap.php';
