<?php

declare(strict_types=1);

final class CvContent
{
	private string $path;

	public function __construct(string $path)
	{
		$this->path = $path;
	}

	public function readJson(): string
	{
		$json = @file_get_contents($this->path);
		if ($json === false) {
			throw new RuntimeException('The CV file could not be read.');
		}

		json_decode($json, false, 512, JSON_THROW_ON_ERROR);
		return $json;
	}
}
