-- These tables are independent of WordPress. Do not change or remove wp_* tables.
CREATE TABLE IF NOT EXISTS portfolio_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(160) NOT NULL,
  summary VARCHAR(600) NOT NULL DEFAULT '',
  body MEDIUMTEXT NOT NULL,
  topic VARCHAR(32) NOT NULL DEFAULT 'Study',
  status VARCHAR(16) NOT NULL DEFAULT 'draft',
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  revision INT NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY portfolio_posts_slug (slug),
  KEY portfolio_posts_public (status, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS portfolio_login_attempts (
  bucket VARCHAR(64) NOT NULL,
  failures INT NOT NULL DEFAULT 0,
  window_start BIGINT NOT NULL,
  PRIMARY KEY (bucket)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
