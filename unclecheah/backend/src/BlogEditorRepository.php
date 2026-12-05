<?php

declare(strict_types=1);

use SiteAuth\HttpError;

final class BlogEditorRepository
{
	public function __construct(private readonly PDO $db)
	{
	}

	public function listPosts(): array
	{
		$rows = $this->query('SELECT slug, title, status, published_at FROM blog_posts ORDER BY updated_at DESC, id DESC')->fetchAll();
		return array_map([$this, 'summary'], $rows);
	}

	public function form(?string $slug): array
	{
		return [
			'post' => $slug === null ? null : $this->post($this->find($slug)),
			'categories' => $this->query('SELECT id, name FROM blog_categories ORDER BY name, id')->fetchAll(),
			'media' => $this->query('SELECT id, storage_path AS name FROM blog_media ORDER BY storage_path, id')->fetchAll(),
		];
	}

	public function save(BlogPostInput $input): array
	{
		// The media references in body_json need to stay valid through the post write.
		$this->db->exec('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
		return $this->write($input->slug, function () use ($input): void {
			$this->validateImages($input);
			$fields = [
				$input->title,
				$input->excerpt,
				$input->categoryId,
				$input->coverMediaId,
				json_encode($input->content->blocks(), JSON_THROW_ON_ERROR),
			];
			if ($input->revision === null) {
				$this->query('INSERT INTO blog_posts (title, excerpt, category_id, cover_media_id, body_json, slug)
					VALUES (?, ?, ?, ?, ?, ?)', [...$fields, $input->slug]);
			} else {
				$this->update($input, $fields);
			}
		});
	}

	public function unpublish(string $slug, string $revision): array
	{
		return $this->write($slug, function () use ($slug, $revision): void {
			$current = $this->lockRevision($slug, $revision);
			if ($current['status'] !== 'published') {
				throw new HttpError(409, 'post_not_published', 'This post is already a draft.');
			}
			$this->query("UPDATE blog_posts SET status = 'draft', published_at = NULL WHERE id = ?", [$current['id']]);
		});
	}

	private function write(string $slug, callable $change): array
	{
		$this->db->beginTransaction();
		try {
			$change();
			$post = $this->post($this->find($slug));
			$this->db->commit();
			return $post;
		} catch (Throwable $error) {
			if ($this->db->inTransaction()) {
				$this->db->rollBack();
			}
			if ($error instanceof PDOException) {
				throw $this->writeError($error);
			}
			throw $error;
		}
	}

	private function update(BlogPostInput $input, array $fields): void
	{
		$current = $this->lockRevision($input->slug, $input->revision);
		if ($current['status'] === 'published' && !$input->publish) {
			throw new HttpError(409, 'publish_required', 'Use Publish changes to update a published post.');
		}
		$publication = $input->publish && $current['status'] === 'draft'
			? ", status = 'published', published_at = UTC_TIMESTAMP()"
			: '';
		$this->query('UPDATE blog_posts SET title = ?, excerpt = ?, category_id = ?, cover_media_id = ?, body_json = ?'
			. $publication . ' WHERE id = ?', [...$fields, $current['id']]);
	}

	private function lockRevision(string $slug, string $revision): array
	{
		$current = $this->find($slug, true);
		if ($revision !== $this->revision($current)) {
			throw new HttpError(409, 'post_changed', 'This post has changed. Reopen it from Manage posts before editing.');
		}
		return $current;
	}

	private function validateImages(BlogPostInput $input): void
	{
		$ids = $input->content->imageIds();
		if ($input->coverMediaId !== null && !in_array($input->coverMediaId, $ids, true)) {
			$ids[] = $input->coverMediaId;
		}
		if ($ids === []) return;

		$placeholders = implode(', ', array_fill(0, count($ids), '?'));
		$paths = $this->query('SELECT storage_path FROM blog_media WHERE id IN (' . $placeholders . ')', $ids)
			->fetchAll(PDO::FETCH_COLUMN);
		if (count($paths) !== count($ids)) {
			throw new HttpError(400, 'invalid_media', 'Choose existing images for the cover and image blocks.');
		}
		foreach ($paths as $path) {
			try {
				BlogContent::imageSrc($path);
			} catch (UnexpectedValueException) {
				throw new HttpError(400, 'invalid_media', 'An image has an invalid storage path. Choose another image.');
			}
		}
	}

	private function find(string $slug, bool $lock = false): array
	{
		$row = $this->query('SELECT id, slug, title, excerpt, category_id, cover_media_id, body_json, status, published_at
			FROM blog_posts WHERE slug = ?' . ($lock ? ' FOR UPDATE' : ''), [$slug])->fetch();
		if ($row === false) {
			throw new HttpError(404, 'post_not_found', 'Post not found.');
		}
		return $row;
	}

	private function post(array $row): array
	{
		return $this->summary($row) + [
			'excerpt' => $row['excerpt'],
			'categoryId' => (int) $row['category_id'],
			'coverMediaId' => $row['cover_media_id'] === null ? null : (int) $row['cover_media_id'],
			'content' => (new BlogContent($row['body_json']))->blocks(),
			'revision' => $this->revision($row),
		];
	}

	private function summary(array $row): array
	{
		$publishedAt = $row['published_at'];
		return [
			'slug' => $row['slug'],
			'title' => $row['title'],
			'status' => $row['status'],
			'scheduled' => $row['status'] === 'published' && $publishedAt > gmdate('Y-m-d H:i:s'),
		];
	}

	private function revision(array $row): string
	{
		return hash('sha256', json_encode($row, JSON_THROW_ON_ERROR));
	}

	private function writeError(PDOException $error): Throwable
	{
		return match ($error->errorInfo[1] ?? null) {
			1062 => new HttpError(409, 'slug_in_use', 'That slug is in use. Choose another or edit the existing post.'),
			1205, 1213 => new HttpError(409, 'write_busy', 'Another database update interrupted this save. Try again.'),
			1452 => new HttpError(400, 'invalid_reference', 'Choose an existing category and cover image.'),
			default => $error,
		};
	}

	private function query(string $sql, array $params = []): PDOStatement
	{
		$statement = $this->db->prepare($sql);
		$statement->execute($params);
		return $statement;
	}
}
