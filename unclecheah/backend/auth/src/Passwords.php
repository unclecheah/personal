<?php

declare(strict_types=1);

namespace SiteAuth;

final class Passwords
{
	// These hashes stand in for missing accounts during password verification.
	private const DUMMY_HASHES = [
		'argon2id' => '$argon2id$v=19$m=65536,t=4,p=1$RkgueklvTTgxbVBrL1JSTg$y5WpwW2XV68rqYQ35u5Gv97pW6/juYnG0C+c272787g',
		'bcrypt' => '$2y$12$.sNeqT9aDrim.dJAhwKkeezdi4THMFRR.g3bxP8jSo1inqTcipIvy',
	];

	private string $algorithm;

	public function __construct(private readonly string $policy)
	{
		$this->algorithm = match ($policy) {
			'argon2id' => 'argon2id',
			'bcrypt' => PASSWORD_BCRYPT,
			default => throw new \InvalidArgumentException('Unknown password algorithm.'),
		};

		if (!in_array($this->algorithm, password_algos(), true)) {
			throw new \RuntimeException('The configured password algorithm is unavailable.');
		}
	}

	public static function acceptsInput(string $password): bool
	{
		return $password !== '' && strlen($password) <= 1024 && !str_contains($password, "\0");
	}

	public function create(string $password): string
	{
		if (!self::acceptsInput($password) || preg_match('/\A.{15,}\z/us', $password) !== 1) {
			throw new \InvalidArgumentException('Use a password of at least 15 characters and at most 1024 bytes.');
		}
		if (!$this->fitsPolicy($password)) {
			throw new \InvalidArgumentException('The bcrypt policy supports passwords of at most 72 bytes.');
		}
		return $this->hash($password);
	}

	public function verify(string $password, ?string $hash): bool
	{
		$checkHash = $hash ?? self::DUMMY_HASHES[$this->policy];
		$tooLongForBcrypt = password_get_info($checkHash)['algoName'] === 'bcrypt' && strlen($password) > 72;
		$matches = password_verify($tooLongForBcrypt ? substr($password, 0, 72) : $password, $checkHash);
		return $hash !== null && !$tooLongForBcrypt && $matches;
	}

	public function refreshedHash(string $password, string $hash): string
	{
		if ($this->fitsPolicy($password) && password_needs_rehash($hash, $this->algorithm, $this->options())) {
			return $this->hash($password);
		}
		return $hash;
	}

	private function fitsPolicy(string $password): bool
	{
		return $this->policy !== 'bcrypt' || strlen($password) <= 72;
	}

	private function hash(string $password): string
	{
		return password_hash($password, $this->algorithm, $this->options());
	}

	private function options(): array
	{
		// Match the work factors of the dummy hashes on supported PHP versions.
		return $this->policy === 'bcrypt' ? ['cost' => 12] : ['memory_cost' => 65536, 'time_cost' => 4];
	}
}
