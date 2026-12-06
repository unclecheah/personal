<?php

declare(strict_types=1);

final class JsonContent
{
	private string $path;

	public function __construct(string $path)
	{
		$this->path = $path;
	}

	public function read()
	{
		$json = @file_get_contents($this->path);
		if ($json === false) {
			throw new RuntimeException('The content file could not be read.');
		}

		return json_decode($json, false, 512, JSON_THROW_ON_ERROR);
	}
}
