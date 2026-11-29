"""Exercise the actual PHP API over HTTP. SQLite is for local tests only.

Usage: python tools/test-backend.py --php /path/to/php
For the production SQL dialect, set PORTFOLIO_TEST_DSN, PORTFOLIO_TEST_DB_USER,
and PORTFOLIO_TEST_DB_PASSWORD to a dedicated disposable MariaDB database.
"""
import argparse
import base64
import http.cookiejar
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parent.parent


def php_string(value):
    return "'" + value.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--php', required=True)
    args = parser.parse_args()
    php = Path(args.php).resolve()
    sandbox = ROOT / 'preview' / ('backend-test-' + secrets.token_hex(5))
    sandbox.mkdir(parents=True)
    private = sandbox / 'private'
    public = sandbox / 'public'
    shutil.copytree(ROOT / 'backend/private', private, ignore=shutil.ignore_patterns('config.php'))
    shutil.copytree(ROOT / 'backend/public', public)
    with socket.socket() as port_socket:
        port_socket.bind(('127.0.0.1', 0))
        port = port_socket.getsockname()[1]
    origin = 'http://127.0.0.1:' + str(port)
    password = secrets.token_urlsafe(24)
    runtime = [str(php), '-d', 'extension_dir=' + str(php.parent / 'ext')] if os.name == 'nt' else [str(php)]
    if os.name == 'nt':
        runtime += ['-d', 'extension=pdo_sqlite', '-d', 'extension=pdo_mysql', '-d', 'extension=fileinfo']
    password_hash = subprocess.check_output(runtime + ['-r', 'echo password_hash(trim(fgets(STDIN)), PASSWORD_DEFAULT);'], input=password.encode()).decode()
    dsn = os.getenv('PORTFOLIO_TEST_DSN', 'sqlite:' + str(private / 'test.sqlite'))
    if dsn.startswith('mysql:') and 'dbname=portfolio_test;' not in dsn:
        raise RuntimeError('Use the dedicated portfolio_test database for integration tests, never a live database.')
    config = {
        'dsn': dsn, 'db_user': os.getenv('PORTFOLIO_TEST_DB_USER', ''),
        'db_password': os.getenv('PORTFOLIO_TEST_DB_PASSWORD', ''),
        'admin_username': 'test-writer', 'admin_password_hash': password_hash,
        'allowed_origins': ['https://nandarina.github.io'], 'admin_origin': origin,
        'upload_url': origin + '/uploads/', 'public_api_url': origin + '/index.php',
    }
    text = '<?php return [\n' + ''.join(php_string(k) + ' => ' + ("['https://nandarina.github.io']" if isinstance(v, list) else php_string(v)) + ',\n' for k, v in config.items())
    text += "'allow_local_http' => true, 'session_idle_seconds' => 3600];\n"
    (private / 'config.php').write_text(text, encoding='utf-8')
    if dsn.startswith('sqlite:'):
        schema = '''CREATE TABLE portfolio_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, summary TEXT NOT NULL, body TEXT NOT NULL, topic TEXT NOT NULL, status TEXT NOT NULL, published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL);
CREATE TABLE portfolio_login_attempts (bucket TEXT PRIMARY KEY, failures INTEGER NOT NULL, window_start INTEGER NOT NULL);'''
        (private / 'test.sql').write_text(schema, encoding='utf-8')
    else:
        # Use only a fresh, dedicated CI database. Never point this at a live DB.
        (private / 'test.sql').write_text((private / 'schema.sql').read_text(encoding='utf-8'), encoding='utf-8')
    env = dict(os.environ, PORTFOLIO_PRIVATE_DIR=str(private))
    init = "$c=require getenv('PORTFOLIO_PRIVATE_DIR').'/config.php';$p=new PDO($c['dsn'],$c['db_user'],$c['db_password']);$p->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$p->exec(file_get_contents(getenv('PORTFOLIO_PRIVATE_DIR').'/test.sql'));"
    subprocess.run(runtime + ['-r', init], env=env, check=True, capture_output=True)
    log = (sandbox / 'server.log').open('wb')
    flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
    process = subprocess.Popen(runtime + ['-S', '127.0.0.1:' + str(port), '-t', str(public)], env=env, stdout=log, stderr=log, creationflags=flags)
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def request(route, method='GET', payload=None, csrf=None, custom_origin=None, raw=None, content_type=None):
        url = origin + '/index.php?' + urllib.parse.urlencode({'route': route})
        headers = {}
        if csrf is not None:
            headers['X-CSRF-Token'] = csrf
        if custom_origin is not None:
            headers['Origin'] = custom_origin
        if payload is not None:
            raw = json.dumps(payload).encode()
            headers['Content-Type'] = 'application/json'
        if content_type:
            headers['Content-Type'] = content_type
        req = urllib.request.Request(url, data=raw, headers=headers, method=method)
        try:
            response = opener.open(req, timeout=5)
        except urllib.error.HTTPError as error:
            response = error
        body = response.read()
        return response.code, json.loads(body) if body else None, response.headers

    def expect(status, route, method='GET', payload=None, **kwargs):
        code, data, headers = request(route, method, payload, **kwargs)
        assert code == status, (route, code, status, data)
        return data, headers

    try:
        for _ in range(100):
            try:
                expect(200, 'health')
                break
            except (urllib.error.URLError, ConnectionError):
                if process.poll() is not None:
                    raise RuntimeError('PHP server did not start. See test log.')
                time.sleep(.1)
        else:
            raise RuntimeError('PHP server startup timed out.')
        _, headers = expect(200, 'posts', custom_origin='https://nandarina.github.io')
        assert headers['Access-Control-Allow-Origin'] == 'https://nandarina.github.io'
        expect(403, 'posts', custom_origin='https://untrusted.example')
        expect(403, 'session', custom_origin='https://nandarina.github.io')
        expect(401, 'admin/posts')
        expect(401, 'admin/posts', 'POST', {})
        session, headers = expect(200, 'session')
        assert not session['authenticated']
        assert any(any(key.lower() == 'httponly' for key in cookie._rest) for cookie in jar)
        csrf = session['csrf']
        credentials = {'username': 'test-writer', 'password': password}
        expect(403, 'login', 'POST', credentials)
        expect(403, 'login', 'POST', credentials, csrf=csrf, custom_origin='https://untrusted.example')
        login, _ = expect(200, 'login', 'POST', credentials, csrf=csrf, custom_origin=origin)
        assert login['csrf'] != csrf
        csrf = login['csrf']
        draft = {'title': 'BFS 공부', 'slug': 'bfs-study', 'summary': 'Queues and shortest paths.', 'body': '## A question\n\nWhy does BFS work?', 'topic': 'Algorithms', 'status': 'draft'}
        saved, _ = expect(201, 'admin/posts', 'POST', draft, csrf=csrf)
        note_id = saved['id']
        assert saved['revision'] == 1 and saved['published_at'] is None
        listing, _ = expect(200, 'posts')
        assert listing['total'] == 0
        expect(404, 'posts/' + str(note_id))
        expect(404, 'posts/bfs-study')
        expect(409, 'admin/posts', 'POST', draft, csrf=csrf)
        expect(422, 'admin/posts', 'POST', dict(draft, slug="x' OR 1=1--"), csrf=csrf)
        expect(422, 'admin/posts', 'POST', dict(draft, slug='other', topic='Unsupported'), csrf=csrf)
        published, _ = expect(200, 'admin/posts/' + str(note_id), 'PUT', dict(draft, status='published', revision=1), csrf=csrf)
        assert published['published_at'] and published['revision'] == 2
        public_post, _ = expect(200, 'posts/' + str(note_id))
        assert public_post['body'] == draft['body']
        assert (expect(200, 'posts/bfs-study')[0])['id'] == note_id
        listing, _ = expect(200, 'posts')
        assert listing['total'] == 1 and 'body' not in listing['posts'][0]
        expect(409, 'admin/posts/' + str(note_id), 'PUT', dict(draft, revision=1), csrf=csrf)
        expect(403, 'admin/posts/' + str(note_id), 'PUT', dict(draft, revision=2), csrf='wrong')
        archived, _ = expect(200, 'admin/posts/' + str(note_id), 'PUT', dict(draft, status='archived', revision=2), csrf=csrf)
        expect(404, 'posts/' + str(note_id))
        assert expect(200, 'posts')[0]['total'] == 0
        # Test private draft list and explicit pagination.
        for i in range(3):
            expect(201, 'admin/posts', 'POST', dict(draft, slug='extra-' + str(i)), csrf=csrf)
        assert expect(200, 'admin/posts')[0]['total'] == 4
        for raw, mime in [(b'not-an-image', 'text/plain'), (b'<?php echo 1;', 'application/x-php')]:
            boundary = 'test-boundary'
            upload = ('--' + boundary + '\r\nContent-Disposition: form-data; name="image"; filename="payload.png"\r\nContent-Type: ' + mime + '\r\n\r\n').encode() + raw + ('\r\n--' + boundary + '--\r\n').encode()
            expect(422, 'admin/upload', 'POST', csrf=csrf, raw=upload, content_type='multipart/form-data; boundary=' + boundary)
        png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6p7sAAAAASUVORK5CYII=')
        boundary = 'image-boundary'
        upload = ('--' + boundary + '\r\nContent-Disposition: form-data; name="image"; filename="photo.png"\r\nContent-Type: image/png\r\n\r\n').encode() + png + ('\r\n--' + boundary + '--\r\n').encode()
        image, _ = expect(201, 'admin/upload', 'POST', csrf=csrf, raw=upload, content_type='multipart/form-data; boundary=' + boundary)
        assert image['url'].startswith(origin + '/uploads/') and image['url'].endswith('.png')
        expect(200, 'logout', 'POST', {}, csrf=csrf)
        expect(401, 'admin/posts')
        session, _ = expect(200, 'session')
        csrf = session['csrf']
        for _ in range(8):
            expect(401, 'login', 'POST', {'username': 'test-writer', 'password': 'incorrect'}, csrf=csrf)
        expect(429, 'login', 'POST', credentials, csrf=csrf)
        print('PASS: PHP HTTP API, sessions, CSRF, origin rules, draft privacy, publish/archive, slug validation, revision conflicts, uploads and login throttling (' + ('MariaDB' if dsn.startswith('mysql:') else 'SQLite local test') + ').')
    finally:
        process.terminate()
        process.wait(timeout=10)
        log.close()
        # Verify the resolved target before recursive cleanup on Windows.
        target = sandbox.resolve()
        assert target.is_relative_to((ROOT / 'preview').resolve()) and target != (ROOT / 'preview').resolve()
        shutil.rmtree(target)


if __name__ == '__main__':
    main()
