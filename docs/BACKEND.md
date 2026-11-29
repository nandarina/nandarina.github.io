# Cafe24 PHP writing backend

This backend is independent of WordPress. The frontend is hosted on GitHub Pages;
PHP and MariaDB live on Cafe24. Existing WordPress files and `wp_*` tables are not
read, changed, or deleted. You do not need to buy a new hosting plan.

## Requirements

- PHP 7.4+ with PDO MySQL, sessions, fileinfo, and standard image functions.
- MariaDB 10.x; the API uses two tables with the `portfolio_` prefix.
- HTTPS on the backend domain (already responds on nandarina7.cafe24.com).
- Permission to upload PHP files and import the SQL schema.

PHP 7.4 compatibility is provided for the current plan. When the host offers a
supported newer PHP version, test and upgrade; 7.4 no longer receives security fixes.

## Where things live

```text
Cafe24 account root (exact absolute path depends on the account)
├── portfolio-private/            outside the public www directory
│   ├── bootstrap.php
│   ├── config.php                actual credentials, uploaded manually
│   ├── config.example.php
│   └── schema.sql
└── www/
    ├── existing WordPress files  leave these alone
    └── portfolio-api/
        ├── index.php
        ├── admin/
        │   ├── index.php
        │   ├── admin.js
        │   └── admin.css
        └── uploads/
            └── .htaccess
```

The API entry point looks for `portfolio-private` two directory levels above
`portfolio-api`. If FTP does not allow access outside `www`, stop and confirm the
hosting layout before choosing another private configuration path. Do not upload
credentials or the private directory to the public website as a workaround.

## Install without touching WordPress

1. Back up the existing Cafe24 files and DB before adding anything.
2. Run `python tools/package-backend.py` to create `preview/portfolio-backend.zip`.
   It includes only example configuration, never actual credentials.
3. Extract the bundle locally. Upload `portfolio-private` beside the account's
   existing `www` folder, and upload the contents of `www/portfolio-api` to a new
   `portfolio-api` folder inside the existing `www`. Do not replace `www` itself.
4. In Cafe24's DB administration tool, select the existing database and import
   `backend/private/schema.sql`. It creates only `portfolio_posts` and
   `portfolio_login_attempts` with `CREATE TABLE IF NOT EXISTS`.
5. Generate an administrator password hash locally:
   `php backend/bin/hash-password.php`. The password is entered via stdin rather
   than as a command argument. Use a separate password from WordPress or FTP.
6. Copy `config.example.php` to `config.php` on your own machine or server, fill in
   the DB name/user/password and the generated hash, and upload it to the private
   directory. The real file is ignored by Git. Do not send passwords in chat.
   If the current WordPress database is used, its DB connection values are in
   the server's `wp-config.php`; do not copy WordPress's table prefix or alter it.
7. Confirm `uploads/` is writable by the PHP process. Start with normal owner
   permissions (755 for directories); do not grant world-writable permissions.
8. Open `https://nandarina7.cafe24.com/portfolio-api/index.php?route=health`.
   A configured API returns `{"service":"portfolio-api","ready":true}`.
9. Open `https://nandarina7.cafe24.com/portfolio-api/admin/`, sign in, and save a
   draft. Confirm it is absent from the public Blog, then publish it and refresh
   `https://nandarina.github.io/blog/`. No Git commit or site rebuild is needed.

If the account uses a nonstandard web-root layout, change the private path in
`public/index.php` to the confirmed absolute server path. `PORTFOLIO_PRIVATE_DIR`
is supported for local tests or hosts that provide environment variables.

## Writing

- Write in the new administrator page, not in the WordPress editor.
- The editor supports Markdown text, code blocks, links, and image insertion.
- Status starts as **Draft**. Set **Published** and save to display the note.
- **Archived** removes a note from public API responses while keeping it editable.
- Slugs use lowercase Latin letters, numbers, and hyphens.
- Topics: AI, Math, Algorithms, Development, Certification, Study.
- Uploaded images are limited to 2 MB each (JPEG/PNG/WebP/GIF). The site's existing
  200 MB web storage includes uploaded images. Periodically review unused images;
  archiving a note does not delete its files.
- Conflicting edits return HTTP 409 instead of silently overwriting another save.

## API contract

All routes use a query parameter, so no rewrite configuration is required:
`/portfolio-api/index.php?route=posts`.

| Method | Route | Access |
| --- | --- | --- |
| GET | health | Public health check |
| GET | posts | Published summaries, paginated with page/per_page |
| GET | posts/{id-or-slug} | Published note with Markdown body |
| GET | session | Same-origin administrator session and CSRF token |
| POST | login | Same-origin, CSRF token + username/password |
| POST | logout | Same-origin, CSRF token |
| GET | admin/posts | Signed-in list including drafts |
| GET | admin/posts/{id} | Signed-in note including body |
| POST | admin/posts | Signed-in create, CSRF token |
| PUT | admin/posts/{id} | Signed-in update, CSRF token + revision |
| POST | admin/upload | Signed-in image upload, CSRF token |

The administrator uses HttpOnly same-site session cookies. The public frontend
does not receive a login token or DB password, and cross-origin access is read-only
and limited to the configured origin. Do not add `*` or credentialed CORS.

Only the new API routes expose new portfolio data; the old Cafe24 WordPress site
continues to exist until you deliberately unpublish or redirect it. New portfolio
posts are never written to WordPress and do not appear on its public pages.

## Frontend configuration

`blog_api_url` in `_config.yml` is the public PHP endpoint. The Blog and reader use
`assets/js/blog-api.js`. The reader is `/blog/read/?id=123`. Markdown is rendered
using the vendored, MIT-licensed Marked library, then sanitized before insertion.
The renderer supports basic text, code, images, links, and tables; scripts,
embedded forms, and iframe widgets are not rendered.

The frontend needs JavaScript and a reachable API. Query-string reader URLs do
not yet provide per-post social metadata/SEO like server-rendered pages. About
and Projects stay static. Until the API is installed, the Blog explicitly shows
the existing design samples and a connection notice.

## Verification

- `python tools/test-backend.py --php /path/to/php`: actual HTTP requests to a local
  PHP process, using a disposable SQLite database. No production credentials.
- `.github/workflows/backend.yml`: the same tests with MariaDB 10.11 on PHP 7.4
  and PHP 8.3. Uses a disposable CI database.
- `node tools/test-blog-api.cjs`: frontend API adapter and content sanitation tests.
  It uses the ignored preview dependencies (liquidjs, marked, yaml, linkedom).
- `backend/` is excluded from Jekyll output; never upload PHP source or server
  configuration through GitHub Pages. The real `config.php` is also Git-ignored.

Deployment to Cafe24 still requires the account owner to upload files and create
the two tables. No remote files or database tables have been changed by the local
implementation.
