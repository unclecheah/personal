<?php

declare(strict_types=1);

final class BlogDatabase
{
	public static function connect(array $config): PDO
	{
		$db = new PDO($config['dsn'], $config['user'], $config['password'], [
			PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
			PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
			PDO::ATTR_EMULATE_PREPARES => false,
		]);
		$db->exec("SET time_zone = '+00:00'");
		return $db;
	}
}
