<?php
// Run locally: php backend/bin/hash-password.php
// Input is read from stdin, not from an argument or a saved credential file.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
fwrite(STDERR, "Enter a new administrator password (12+ characters): ");
$password = rtrim(fgets(STDIN), "\r\n");
if (strlen($password) < 12) { fwrite(STDERR, "Use at least 12 characters.\n"); exit(1); }
echo password_hash($password, PASSWORD_DEFAULT), PHP_EOL;
