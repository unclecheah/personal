<?php

declare(strict_types=1);

namespace SiteAuth;

final class UserRepository
{
	public function __construct(private readonly \PDO $db)
	{
	}

	public static function normalizeUsername(string $username): ?string
	{
		$username = strtolower(trim($username));
		return preg_match('/\A[a-z0-9][a-z0-9._-]{2,49}\z/', $username) === 1 ? $username : null;
	}

	public function findByUsername(string $username): ?array
	{
		$query = $this->db->prepare('SELECT id, username, display_name, password_hash, role_key, status FROM auth_users WHERE username = ?');
		$query->execute([$username]);
		return $query->fetch() ?: null;
	}

	public function findActiveById(string $id): ?array
	{
		$query = $this->db->prepare("SELECT id, username, display_name, role_key FROM auth_users WHERE id = ? AND status = 'active'");
		$query->execute([$id]);
		return $query->fetch() ?: null;
	}

	public function recordLogin(array $user, string $hash): void
	{
		$query = $this->db->prepare(
			"UPDATE auth_users SET password_hash = ?, last_login_at = UTC_TIMESTAMP()
			 WHERE id = ? AND password_hash = ? AND status = 'active'"
		);
		$query->execute([$hash, $user['id'], $user['password_hash']]);
	}

	public function create(string $username, string $displayName, ?string $email, string $hash, string $role): void
	{
		$query = $this->db->prepare(
			'INSERT INTO auth_users (username, display_name, email, password_hash, role_key) VALUES (?, ?, ?, ?, ?)'
		);
		$query->execute([$username, $displayName, $email, $hash, $role]);
	}
}
