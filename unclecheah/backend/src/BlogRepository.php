<?php

declare(strict_types=1);

final class BlogRepository
{
	private const POST_FIELDS = 'p.id, p.slug, p.title, p.excerpt, p.published_at, c.name AS category, m.storage_path';
	private const POST_SOURCE = ' FROM blog_posts p
		JOIN blog_categories c ON c.id = p.category_id
		LEFT JOIN blog_media m ON m.id = p.cover_media_id';
	private const PUBLISHED = "p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()";

	private PDO $db;

	public function __construct(PDO $db)
	{
		$this->db = $db;
	}

	public function getPosts(): array
	{
		$rows = $this->query('SELECT ' . self::POST_FIELDS . self::POST_SOURCE
			. ' WHERE ' . self::PUBLISHED . ' ORDER BY p.published_at DESC, p.id DESC')->fetchAll();
		$tags = $this->getTags();
		return array_map(fn ($row) => $this->summary($row, $tags[$row['id']] ?? []), $rows);
	}

	public function getPost(string $slug): ?array
	{
		$row = $this->query('SELECT ' . self::POST_FIELDS . ', p.body_json, p.created_at, p.updated_at' . self::POST_SOURCE
			. ' WHERE ' . self::PUBLISHED . ' AND p.slug = ?', [$slug])->fetch();
		if ($row === false) {
			return null;
		}

		$id = (int) $row['id'];
		$post = $this->summary($row, $this->getTags($id)[$id] ?? []);
		$post['createdAt'] = $this->utcTimestamp($row['created_at']);
		$post['updatedAt'] = $this->utcTimestamp($row['updated_at']);
		$content = new BlogContent($row['body_json']);
		$post['content'] = $content->withImages($this->getMedia($content->imageIds()));
		return $post;
	}

	private function summary(array $row, array $tags): array
	{
		return [
			'slug' => $row['slug'],
			'title' => $row['title'],
			'excerpt' => $row['excerpt'],
			'category' => $row['category'],
			'tags' => $tags,
			'imageSrc' => $row['storage_path'] === null ? null : BlogContent::imageSrc($row['storage_path']),
			'publishedAt' => $this->utcTimestamp($row['published_at']),
		];
	}

	private function utcTimestamp(string $value): string
	{
		return str_replace(' ', 'T', $value) . 'Z';
	}

	private function getTags(?int $postId = null): array
	{
		$sql = 'SELECT links.post_id, t.name FROM blog_post_tags links
			JOIN blog_posts p ON p.id = links.post_id
			JOIN blog_tags t ON t.id = links.tag_id WHERE ' . self::PUBLISHED;
		$params = [];
		if ($postId !== null) {
			$sql .= ' AND links.post_id = ?';
			$params[] = $postId;
		}
		$tags = [];
		foreach ($this->query($sql . ' ORDER BY t.name, t.id', $params) as $row) {
			$tags[$row['post_id']][] = $row['name'];
		}
		return $tags;
	}

	private function getMedia(array $ids): array
	{
		if ($ids === []) {
			return [];
		}
		$placeholders = implode(', ', array_fill(0, count($ids), '?'));
		$rows = $this->query('SELECT id, storage_path, width, height FROM blog_media WHERE id IN (' . $placeholders . ')', $ids);
		$media = [];
		foreach ($rows as $row) {
			$media[$row['id']] = $row;
		}
		return $media;
	}

	private function query(string $sql, array $params = []): PDOStatement
	{
		$statement = $this->db->prepare($sql);
		$statement->execute($params);
		return $statement;
	}
}
