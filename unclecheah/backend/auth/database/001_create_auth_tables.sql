CREATE TABLE auth_users (
	id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
	username VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	display_name VARCHAR(100) NOT NULL,
	email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
	password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	role_key VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	status ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
	created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	last_login_at DATETIME DEFAULT NULL,
	PRIMARY KEY (id),
	UNIQUE KEY uq_auth_users_username (username),
	UNIQUE KEY uq_auth_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_login_limits (
	scope ENUM('username', 'address') NOT NULL,
	bucket_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	attempt_count INT UNSIGNED NOT NULL,
	expires_at DATETIME NOT NULL,
	PRIMARY KEY (scope, bucket_key),
	KEY ix_auth_login_limits_expiry (expires_at)
) ENGINE=InnoDB;
