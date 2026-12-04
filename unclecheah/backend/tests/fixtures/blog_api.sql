-- Import into an empty, disposable database after the blog schema.
SET NAMES utf8mb4;

INSERT INTO blog_categories (slug, name) VALUES ('teaching', 'Teaching');
SET @teaching = LAST_INSERT_ID();

INSERT INTO blog_tags (slug, name) VALUES ('computer-graphics', 'Computer Graphics');
SET @graphics = LAST_INSERT_ID();

INSERT INTO blog_media (storage_path, mime_type, width, height)
VALUES ('fixtures/paper-arrow.png', 'image/png', 640, 400);
SET @arrow = LAST_INSERT_ID();

INSERT INTO blog_posts (slug, title, excerpt, category_id, cover_media_id, body_json, status, published_at)
VALUES ('teaching-rotation-with-a-paper-arrow', 'Teaching rotation with a paper arrow', 'A classroom exercise.',
	@teaching, @arrow,
	JSON_ARRAY(
		JSON_OBJECT('type', 'paragraph', 'text', 'Turn a paper arrow a quarter turn around the origin.'),
		JSON_OBJECT('type', 'image', 'mediaId', CAST(@arrow AS UNSIGNED), 'alt', 'Two arrows on graph paper.',
			'caption', 'The same arrow before and after a 90° turn.'),
		JSON_OBJECT('type', 'heading', 'text', 'Describe the move'),
		JSON_OBJECT('type', 'paragraph', 'text', 'Now use a matrix to describe the same move.')
	), 'published', '2020-02-01 00:00:00');
INSERT INTO blog_post_tags (post_id, tag_id) VALUES (LAST_INSERT_ID(), @graphics);

INSERT INTO blog_posts (slug, title, excerpt, category_id, body_json, status, published_at)
VALUES
	('an-older-note', 'Sketch first, code second', 'A quick way to start a classroom exercise.', @teaching,
		JSON_ARRAY(JSON_OBJECT('type', 'paragraph', 'text', 'Ask everyone to sketch the expected result before opening the editor. A rough drawing gives the class something concrete to compare with the code.')),
		'published', '2020-01-01 00:00:00'),
	('a-private-draft', 'A private draft', 'A work in progress.', @teaching, '[]', 'draft', '2020-03-01 00:00:00'),
	('a-future-post', 'A future post', 'An upcoming article.', @teaching, '[]', 'published', '2099-01-01 00:00:00');
