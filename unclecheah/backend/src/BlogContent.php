<?php

declare(strict_types=1);

final class BlogContent
{
	private array $blocks;

	public function __construct(string $json)
	{
		$blocks = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
		if (!is_array($blocks)) {
			throw new UnexpectedValueException('The article body must be an ordered list of blocks.');
		}
		$this->blocks = array_map([$this, 'validateBlock'], $blocks);
	}

	public function blocks(): array
	{
		return $this->blocks;
	}

	public function imageIds(): array
	{
		return array_values(array_unique(array_column($this->blocks, 'mediaId')));
	}

	public function withImages(array $media): array
	{
		return array_map(fn ($block) => $this->resolveImage($block, $media), $this->blocks);
	}

	public static function imageSrc(string $path): string
	{
		if (!preg_match('~\A(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:jpe?g|png|webp|avif|gif)\z~i', $path)) {
			throw new UnexpectedValueException('Invalid blog image path.');
		}
		return 'uploads/blog/' . $path;
	}

	private function validateBlock(mixed $block): array
	{
		if (!$block instanceof stdClass) {
			throw new UnexpectedValueException('Invalid article block.');
		}
		$block = (array) $block;
		$type = $block['type'] ?? null;
		if (in_array($type, ['paragraph', 'heading', 'code', 'quote'], true) && is_string($block['text'] ?? null)) {
			return ['type' => $type, 'text' => $block['text']];
		}
		if ($type === 'image') {
			return $this->validateImage($block);
		}
		throw new UnexpectedValueException('Unknown or invalid article block.');
	}

	private function validateImage(array $block): array
	{
		$id = $block['mediaId'] ?? null;
		$alt = $block['alt'] ?? null;
		$caption = $block['caption'] ?? null;
		if (!is_int($id) || $id < 1 || !is_string($alt) || ($caption !== null && !is_string($caption))) {
			throw new UnexpectedValueException('Invalid article image block.');
		}
		return ['type' => 'image', 'mediaId' => $id, 'alt' => $alt, 'caption' => $caption];
	}

	private function resolveImage(array $block, array $media): array
	{
		if ($block['type'] !== 'image') {
			return $block;
		}
		$image = $media[$block['mediaId']] ?? null;
		if ($image === null) {
			throw new UnexpectedValueException('Article image is missing from the media table.');
		}
		return $block + [
			'imageSrc' => self::imageSrc($image['storage_path']),
			'width' => (int) $image['width'],
			'height' => (int) $image['height'],
		];
	}
}
