<?php
// Copy to config.php INSIDE the private folder, outside the web root.
// Never commit the real config.php. Do not reuse the WordPress admin password.
return [
    'dsn' => 'mysql:host=localhost;dbname=YOUR_DATABASE;charset=utf8mb4',
    'db_user' => 'YOUR_DATABASE_USER',
    'db_password' => '',
    'admin_username' => 'hyuna',
    'admin_password_hash' => '', // Generate with bin/hash-password.php, not a plain password.
    'allowed_origins' => ['https://nandarina.github.io'],
    'admin_origin' => 'https://nandarina7.cafe24.com',
    'public_api_url' => 'https://nandarina7.cafe24.com/portfolio-api/index.php',
    'upload_url' => 'https://nandarina7.cafe24.com/portfolio-api/uploads/',
    'allow_local_http' => false,
    'session_idle_seconds' => 3600,
];
