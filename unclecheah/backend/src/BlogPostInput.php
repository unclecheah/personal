<?php

declare(strict_types=1);

use SiteAuth\HttpError;

final class BlogPostInput
{
	public readonly string $slug;
	public readonly string $title;
	public readonly string $excerpt;
	public readonly int $categoryId;
	public readonly ?int $coverMediaId;
	public readonly BlogContent $content;
	public readonly ?string $revision;
	public readonly bool $publish;

	public function __construct(array $input)
	{
		$this->slug = self::slug($input['slug'] ?? null);
		$this->title = self::title($input['title'] ?? null);
		$this->excerpt = self::excerpt($input['excerpt'] ?? null);
		$this->categoryId = self::id($input['categoryId'] ?? null, 'Choose a category.');
		$cover = $input['coverMediaId'] ?? null;
		$this->coverMediaId = $cover === null ? null : self::id($cover, 'Choose a valid cover image.');
		$this->content = self::content($input['content'] ?? null);
		$this->revision = self::revision($input['revision'] ?? null);
		$action = $input['action'] ?? null;
		if (!in_array($action, ['save', 'publish'], true) || ($action === 'publish' && $this->revision === null)) {
			throw self::invalid('Save the draft before publishing.');
		}
		$this->publish = $action === 'publish';
	}

	public static function slug(mixed $value): string
	{
		if (!is_string($value) || strlen($value) > 160 || !preg_match('/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/', $value)) {
			throw self::invalid('Use a slug with lowercase letters, digits, and single hyphens between words.');
		}
		return $value;
	}

	public static function requireRevision(mixed $value): string
	{
		return self::revision($value) ?? throw self::invalid('Reopen the post before editing it.');
	}

	private static function title(mixed $value): string
	{
		$title = is_string($value) ? trim($value) : '';
		if (!preg_match('/\A.{1,255}\z/us', $title)) {
			throw self::invalid('Enter a title of 1 to 255 characters.');
		}
		return $title;
	}

	private static function excerpt(mixed $value): string
	{
		if (!is_string($value) || strlen($value) > 65535) {
			throw self::invalid('Enter a shorter excerpt.');
		}
		return $value;
	}

	private static function id(mixed $value, string $message): int
	{
		if (!is_int($value) || $value < 1 || $value > 4294967295) {
			throw self::invalid($message);
		}
		return $value;
	}

	private static function content(mixed $value): BlogContent
	{
		try {
			return new BlogContent(json_encode($value, JSON_THROW_ON_ERROR));
		} catch (JsonException | UnexpectedValueException $error) {
			throw self::invalid($error instanceof UnexpectedValueException ? $error->getMessage() : 'Invalid article body.');
		}
	}

	private static function revision(mixed $value): ?string
	{
		if ($value !== null && (!is_string($value) || !preg_match('/\A[a-f0-9]{64}\z/', $value))) {
			throw self::invalid('Reopen the post before editing it.');
		}
		return $value;
	}

	private static function invalid(string $message): HttpError
	{
		return new HttpError(400, 'invalid_input', $message);
	}
}
