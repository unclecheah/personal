-- Run once against the selected site database.
-- Use UTC for the database connection when writing blog dates.

CREATE TABLE blog_categories (
	id INT UNSIGNED NOT NULL AUTO_INCREMENT,
	slug VARCHAR(120) NOT NULL,
	name VARCHAR(120) NOT NULL,
	PRIMARY KEY (id),
	UNIQUE KEY uq_blog_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE blog_tags (
	id INT UNSIGNED NOT NULL AUTO_INCREMENT,
	slug VARCHAR(120) NOT NULL,
	name VARCHAR(120) NOT NULL,
	PRIMARY KEY (id),
	UNIQUE KEY uq_blog_tags_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE blog_media (
	id INT UNSIGNED NOT NULL AUTO_INCREMENT,
	storage_path VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
	mime_type VARCHAR(80) NOT NULL,
	width INT UNSIGNED NOT NULL,
	height INT UNSIGNED NOT NULL,
	PRIMARY KEY (id),
	UNIQUE KEY uq_blog_media_storage_path (storage_path),
	CONSTRAINT chk_blog_media_dimensions CHECK (width > 0 AND height > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE blog_posts (
	id INT UNSIGNED NOT NULL AUTO_INCREMENT,
	slug VARCHAR(160) NOT NULL,
	title VARCHAR(255) NOT NULL,
	excerpt TEXT NOT NULL,
	category_id INT UNSIGNED NOT NULL,
	cover_media_id INT UNSIGNED NULL,
	body_json JSON NOT NULL,
	status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
	published_at DATETIME NULL,
	created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	PRIMARY KEY (id),
	UNIQUE KEY uq_blog_posts_slug (slug),
	KEY idx_blog_posts_publication (status, published_at, id),
	CONSTRAINT fk_blog_posts_category FOREIGN KEY (category_id) REFERENCES blog_categories (id),
	CONSTRAINT fk_blog_posts_cover FOREIGN KEY (cover_media_id) REFERENCES blog_media (id),
	CONSTRAINT chk_blog_posts_body_array CHECK (JSON_TYPE(body_json) = 'ARRAY'),
	CONSTRAINT chk_blog_posts_publication CHECK (
		status = 'draft' OR (status = 'published' AND published_at IS NOT NULL)
	)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE blog_post_tags (
	post_id INT UNSIGNED NOT NULL,
	tag_id INT UNSIGNED NOT NULL,
	PRIMARY KEY (post_id, tag_id),
	KEY idx_blog_post_tags_tag_post (tag_id, post_id),
	CONSTRAINT fk_blog_post_tags_post FOREIGN KEY (post_id) REFERENCES blog_posts (id) ON DELETE CASCADE,
	CONSTRAINT fk_blog_post_tags_tag FOREIGN KEY (tag_id) REFERENCES blog_tags (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
