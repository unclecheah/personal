<?php

declare(strict_types=1);

final class ProjectContent
{
	public function __construct(private readonly JsonContent $file)
	{
	}

	public function getProjects(): array
	{
		$projects = $this->file->read();
		if (!is_array($projects)) {
			throw new RuntimeException('The project catalog must be an array.');
		}
		return array_map([$this, 'readProject'], $projects);
	}

	private function readProject(mixed $project): array
	{
		if (!$project instanceof stdClass) {
			throw new RuntimeException('Each project must be an object.');
		}
		return [
			'title' => $this->requiredText($project->title ?? null, 'title'),
			'description' => $this->requiredText($project->description ?? null, 'description'),
			'imageSrc' => $this->imagePath($project->imageSrc ?? null),
			'href' => $this->externalLink($project->href ?? null),
		];
	}

	private function requiredText(mixed $value, string $field): string
	{
		if (!is_string($value) || trim($value) === '') {
			throw new RuntimeException('Each project needs a ' . $field . '.');
		}
		return $value;
	}

	private function imagePath(mixed $value): ?string
	{
		if ($value === null) return null;
		if (!is_string($value) || !preg_match('~\A(?:images|uploads/projects)/(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:jpe?g|png|webp|avif|gif)\z~i', $value)) {
			throw new RuntimeException('Invalid project image path.');
		}
		return $value;
	}

	private function externalLink(mixed $value): ?string
	{
		if ($value === null) return null;
		if (!is_string($value) || !preg_match('~\Ahttps?://~i', $value) || !filter_var($value, FILTER_VALIDATE_URL)) {
			throw new RuntimeException('Invalid project link.');
		}
		return $value;
	}
}
