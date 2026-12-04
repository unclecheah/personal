<?php

declare(strict_types=1);

function query(PDO $db, string $sql, array $values = []): PDOStatement
{
	$statement = $db->prepare($sql);
	$statement->execute($values);
	return $statement;
}

function insert(PDO $db, string $sql, array $values): int
{
	query($db, $sql, $values);
	return (int) $db->lastInsertId();
}

function expectRejected(callable $write, array $errorCodes): void
{
	try {
		$write();
	} catch (PDOException $exception) {
		if (in_array((int) ($exception->errorInfo[1] ?? 0), $errorCodes, true)) {
			return;
		}
		throw $exception;
	}
	throw new RuntimeException('The database accepted a write that should have failed.');
}

function check(bool $condition, string $message): void
{
	if (!$condition) {
		throw new RuntimeException($message);
	}
}

$dsn = getenv('BLOG_TEST_DSN');
if (!$dsn) {
	fwrite(STDERR, "Set BLOG_TEST_DSN to a disposable database with the blog schema installed.\n");
	exit(1);
}

$db = new PDO($dsn, getenv('BLOG_TEST_USER') ?: '', getenv('BLOG_TEST_PASSWORD') ?: '', [
	PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
	PDO::ATTR_EMULATE_PREPARES => false,
]);
$db->exec("SET time_zone = '+00:00'");
$suffix = bin2hex(random_bytes(6));
$db->beginTransaction();

try {
	$categoryId = insert($db, 'INSERT INTO blog_categories (slug, name) VALUES (?, ?)',
		["teaching-$suffix", 'Teaching']);
	$tagId = insert($db, 'INSERT INTO blog_tags (slug, name) VALUES (?, ?)',
		["computer-graphics-$suffix", 'Computer Graphics']);
	$mediaId = insert($db, 'INSERT INTO blog_media (storage_path, mime_type, width, height) VALUES (?, ?, ?, ?)',
		["fixture/$suffix/paper-arrow.jpg", 'image/jpeg', 1200, 800]);
	$blocks = [
		['type' => 'paragraph', 'text' => 'Turn a paper arrow a quarter turn around the origin.'],
		['type' => 'image', 'mediaId' => $mediaId, 'alt' => 'Two arrows on graph paper.',
			'caption' => 'The same arrow before and after a 90° turn.'],
		['type' => 'paragraph', 'text' => 'Now use a matrix to describe the same move.'],
	];
	$slug = "teaching-rotation-with-a-paper-arrow-$suffix";
	$postSql = 'INSERT INTO blog_posts (slug, title, excerpt, category_id, cover_media_id, body_json) VALUES (?, ?, ?, ?, ?, ?)';
	$postData = [$slug, 'Teaching rotation with a paper arrow', 'A classroom exercise.', $categoryId,
		$mediaId, json_encode($blocks, JSON_THROW_ON_ERROR)];
	$postId = insert($db, $postSql, $postData);
	$linkSql = 'INSERT INTO blog_post_tags (post_id, tag_id) VALUES (?, ?)';
	query($db, $linkSql, [$postId, $tagId]);
	$publicPostSql = "SELECT body_json FROM blog_posts WHERE slug = ? AND status = 'published' AND published_at IS NOT NULL";
	check(query($db, $publicPostSql, [$slug])->fetchColumn() === false, 'The draft was visible to a public query.');

	// MySQL uses 3819 for CHECK violations. MariaDB uses 4025.
	expectRejected(fn() => query($db, "UPDATE blog_posts SET status = 'published' WHERE id = ?", [$postId]), [3819, 4025]);
	expectRejected(fn() => query($db, 'UPDATE blog_posts SET body_json = ? WHERE id = ?', ['{}', $postId]), [3819, 4025]);
	expectRejected(fn() => query($db, $postSql, $postData), [1062]);
	expectRejected(fn() => query($db, $linkSql, [$postId, $tagId]), [1062]);
	expectRejected(fn() => query($db, $linkSql, [$postId, 0]), [1452]);

	query($db, "UPDATE blog_posts SET status = 'published', published_at = UTC_TIMESTAMP() WHERE id = ?", [$postId]);
	$stored = query($db, $publicPostSql, [$slug])->fetchColumn();
	check(is_string($stored), 'The published article was not returned.');
	$decoded = json_decode($stored, true, 512, JSON_THROW_ON_ERROR);
	check(array_column($decoded, 'type') === ['paragraph', 'image', 'paragraph'], 'The body order changed.');
	check($decoded[1]['mediaId'] === $mediaId && $decoded[1]['caption'] === $blocks[1]['caption'],
		'The inline image reference or caption changed.');
} finally {
	$db->rollBack();
}

echo "Blog schema checks passed. Fixture rows rolled back.\n";
