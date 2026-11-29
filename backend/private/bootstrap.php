<?php
declare(strict_types=1);

// Compatible with PHP 7.4 and MariaDB 10.x. No WordPress dependency.
ini_set('display_errors', '0');
date_default_timezone_set('UTC');
$config = require __DIR__ . '/config.php';

class ApiError extends RuntimeException {
    public $status;
    public function __construct(int $status, string $message) {
        parent::__construct($message);
        $this->status = $status;
    }
}

function fail(int $status, string $message): void { throw new ApiError($status, $message); }
function respond($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}
function db(): PDO {
    global $config;
    static $pdo;
    if (!$pdo) {
        $pdo = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    return $pdo;
}
function json_body(): array {
    if (strpos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) fail(415, 'Send JSON content.');
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 1048576) fail(413, 'The request is too large.');
    $raw = file_get_contents('php://input', false, null, 0, 1048577);
    if ($raw === false || strlen($raw) > 1048576) fail(413, 'The request is too large.');
    $data = json_decode($raw, true);
    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) fail(400, 'Invalid JSON.');
    return $data;
}
function session_begin(): void {
    global $config;
    if (session_status() === PHP_SESSION_ACTIVE) return;
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_name('portfolio_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
    if (isset($_SESSION['last_seen']) && time() - $_SESSION['last_seen'] > (int)$config['session_idle_seconds']) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    if (!empty($_SESSION['authenticated'])) $_SESSION['last_seen'] = time();
}
function check_csrf(): void {
    global $config;
    session_begin();
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && $origin !== $config['admin_origin']) fail(403, 'Use the administrator page on this server.');
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) fail(403, 'Please reload the administrator page.');
}
function require_admin(): void {
    session_begin();
    if (empty($_SESSION['authenticated'])) fail(401, 'Please sign in.');
}
function post_record(array $row, bool $body = false): array {
    $result = [
        'id' => (int)$row['id'], 'title' => $row['title'], 'slug' => $row['slug'],
        'summary' => $row['summary'], 'topic' => $row['topic'], 'status' => $row['status'],
        'published_at' => $row['published_at'] ? str_replace(' ', 'T', $row['published_at']) . 'Z' : null,
        'updated_at' => str_replace(' ', 'T', $row['updated_at']) . 'Z', 'revision' => (int)$row['revision'],
    ];
    if ($body) $result['body'] = $row['body'];
    return $result;
}
function validate_post(array $input): array {
    $fields = [];
    foreach (['title' => 200, 'slug' => 160, 'summary' => 600, 'body' => 300000, 'topic' => 32, 'status' => 16] as $name => $limit) {
        if (!isset($input[$name]) || !is_string($input[$name])) fail(422, 'Missing field: ' . $name);
        $value = $name === 'body' ? $input[$name] : trim($input[$name]);
        // UTF-8 code-point count without requiring mbstring.
        if (!preg_match('//u', $value)) fail(422, 'Use UTF-8 text.');
        if (preg_match_all('/./us', $value) > $limit) fail(422, 'Field is too long: ' . $name);
        $fields[$name] = $value;
    }
    if ($fields['title'] === '' || trim($fields['body']) === '') fail(422, 'A title and body are required.');
    if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $fields['slug'])) fail(422, 'Use a lowercase URL slug with letters, numbers and hyphens.');
    if (!in_array($fields['topic'], ['AI', 'Math', 'Algorithms', 'Development', 'Certification', 'Study'], true)) fail(422, 'Choose a supported topic.');
    if (!in_array($fields['status'], ['draft', 'published', 'archived'], true)) fail(422, 'Choose draft, published, or archived.');
    return $fields;
}
function login_throttle(bool $record = false): void {
    global $config;
    // Per-client and global limits; IP is never trusted from forwarded headers.
    foreach ([hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown'), 'global'] as $bucket) {
        $query = db()->prepare('SELECT failures, window_start FROM portfolio_login_attempts WHERE bucket = ?');
        $query->execute([$bucket]);
        $row = $query->fetch();
        $limit = $bucket === 'global' ? 50 : 8;
        if ($row && time() - (int)$row['window_start'] < 900 && (int)$row['failures'] >= $limit) fail(429, 'Too many sign-in attempts. Try again in 15 minutes.');
        if (!$record) continue;
        if (!$row) {
            try { db()->prepare('INSERT INTO portfolio_login_attempts (bucket, failures, window_start) VALUES (?, 1, ?)')->execute([$bucket, time()]); }
            catch (PDOException $e) { if ($e->getCode() !== '23000') throw $e; }
        } elseif (time() - (int)$row['window_start'] >= 900) {
            db()->prepare('UPDATE portfolio_login_attempts SET failures = 1, window_start = ? WHERE bucket = ?')->execute([time(), $bucket]);
        } else {
            db()->prepare('UPDATE portfolio_login_attempts SET failures = failures + 1 WHERE bucket = ?')->execute([$bucket]);
        }
    }
}

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $route = trim((string)($_GET['route'] ?? 'health'), '/');
    $isLocal = in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    if (!$https && !(($config['allow_local_http'] ?? false) && $isLocal)) fail(400, 'HTTPS is required.');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $publicRoute = $route === 'health' || $route === 'posts' || preg_match('#^posts/[a-z0-9-]+$#D', $route);
    if ($origin !== '' && $origin !== $config['admin_origin']) {
        if (!$publicRoute || !in_array($origin, $config['allowed_origins'], true)) fail(403, 'Origin is not allowed.');
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, OPTIONS');
        if ($method !== 'GET' && $method !== 'OPTIONS') fail(403, 'Public access is read-only.');
    }
    if ($method === 'OPTIONS') { http_response_code(204); exit; }
    if ($route === 'health' && $method === 'GET') {
        db()->query('SELECT id FROM portfolio_posts LIMIT 1');
        db()->query('SELECT bucket FROM portfolio_login_attempts LIMIT 1');
        respond(['service' => 'portfolio-api', 'ready' => true]);
    }
    if ($route === 'session' && $method === 'GET') {
        session_begin();
        respond(['authenticated' => !empty($_SESSION['authenticated']), 'csrf' => $_SESSION['csrf']]);
    }
    if ($route === 'login' && $method === 'POST') {
        check_csrf();
        login_throttle();
        $input = json_body();
        $username = is_string($input['username'] ?? null) ? $input['username'] : '';
        $password = is_string($input['password'] ?? null) ? $input['password'] : '';
        $valid = password_verify($password, $config['admin_password_hash']);
        if (!$valid || !hash_equals($config['admin_username'], $username)) {
            login_throttle(true);
            fail(401, 'Incorrect username or password.');
        }
        session_regenerate_id(true);
        $_SESSION['authenticated'] = true;
        $_SESSION['last_seen'] = time();
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        respond(['authenticated' => true, 'csrf' => $_SESSION['csrf']]);
    }
    if ($route === 'logout' && $method === 'POST') {
        check_csrf();
        $_SESSION = [];
        session_regenerate_id(true);
        respond(['authenticated' => false]);
    }
    $adminList = $route === 'admin/posts';
    if (($route === 'posts' || $adminList) && $method === 'GET') {
        if ($adminList) require_admin();
        $page = min(100000, max(1, (int)($_GET['page'] ?? 1)));
        $perPage = min(100, max(1, (int)($_GET['per_page'] ?? 20)));
        $where = $adminList ? '1=1' : "status = 'published'";
        $total = (int)db()->query('SELECT COUNT(*) FROM portfolio_posts WHERE ' . $where)->fetchColumn();
        $query = db()->prepare('SELECT * FROM portfolio_posts WHERE ' . $where . ' ORDER BY ' . ($adminList ? 'updated_at' : 'published_at') . ' DESC, id DESC LIMIT :limit OFFSET :offset');
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        respond(['posts' => array_map('post_record', $query->fetchAll()), 'total' => $total, 'pages' => max(1, (int)ceil($total / $perPage))]);
    }
    if (preg_match('#^(admin/)?posts/([a-z0-9-]+)$#D', $route, $match) && $method === 'GET') {
        $admin = !empty($match[1]);
        if ($admin) require_admin();
        $key = ctype_digit($match[2]) ? 'id' : 'slug';
        $query = db()->prepare('SELECT * FROM portfolio_posts WHERE ' . $key . ' = ?' . ($admin ? '' : " AND status = 'published'"));
        $query->execute([$match[2]]);
        $row = $query->fetch();
        if (!$row) fail(404, 'Note not found.');
        respond(post_record($row, true));
    }
    if (($route === 'admin/posts' && $method === 'POST') || (preg_match('#^admin/posts/([1-9][0-9]*)$#D', $route, $match) && $method === 'PUT')) {
        require_admin();
        check_csrf();
        $input = json_body();
        $fields = validate_post($input);
        $now = gmdate('Y-m-d H:i:s');
        try {
            if ($method === 'POST') {
                $published = $fields['status'] === 'published' ? $now : null;
                $query = db()->prepare('INSERT INTO portfolio_posts (title, slug, summary, body, topic, status, published_at, created_at, updated_at, revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)');
                $query->execute([$fields['title'], $fields['slug'], $fields['summary'], $fields['body'], $fields['topic'], $fields['status'], $published, $now, $now]);
                $id = (int)db()->lastInsertId();
            } else {
                $id = (int)$match[1];
                if (!isset($input['revision']) || !is_int($input['revision'])) fail(422, 'A revision number is required.');
                $query = db()->prepare('UPDATE portfolio_posts SET title = ?, slug = ?, summary = ?, body = ?, topic = ?, status = ?, published_at = CASE WHEN ? = \'published\' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ?, revision = revision + 1 WHERE id = ? AND revision = ?');
                $query->execute([$fields['title'], $fields['slug'], $fields['summary'], $fields['body'], $fields['topic'], $fields['status'], $fields['status'], $now, $now, $id, $input['revision']]);
                if ($query->rowCount() === 0) fail(409, 'This note changed elsewhere or no longer exists. Reload before editing.');
            }
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail(409, 'That URL slug is already in use.');
            throw $e;
        }
        $query = db()->prepare('SELECT * FROM portfolio_posts WHERE id = ?');
        $query->execute([$id]);
        respond(post_record($query->fetch(), true), $method === 'POST' ? 201 : 200);
    }
    if ($route === 'admin/upload' && $method === 'POST') {
        require_admin();
        check_csrf();
        $file = $_FILES['image'] ?? null;
        if (!$file || $file['error'] !== UPLOAD_ERR_OK || $file['size'] > 2097152) fail(422, 'Choose an image no larger than 2 MB.');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        $dimensions = @getimagesize($file['tmp_name']);
        if (!isset($extensions[$mime]) || !$dimensions || $dimensions[0] > 12000 || $dimensions[1] > 12000) fail(422, 'Choose a JPEG, PNG, WebP, or GIF image.');
        $directory = dirname($_SERVER['SCRIPT_FILENAME']) . '/uploads';
        if (!is_dir($directory) || !is_writable($directory)) fail(503, 'Image storage is not ready.');
        $name = bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
        if (!move_uploaded_file($file['tmp_name'], $directory . '/' . $name)) fail(503, 'Image upload failed.');
        respond(['url' => rtrim($config['upload_url'], '/') . '/' . $name], 201);
    }
    fail(404, 'Endpoint not found.');
} catch (ApiError $e) {
    respond(['error' => $e->getMessage()], $e->status);
} catch (Throwable $e) {
    error_log('Portfolio API failure: ' . get_class($e));
    respond(['error' => 'The service is temporarily unavailable. Check server configuration.'], 503);
}
