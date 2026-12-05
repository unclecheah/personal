<?php

declare(strict_types=1);

namespace SiteAuth;

final class LoginLimiter
{
	public function __construct(private readonly \PDO $db, private readonly array $settings)
	{
	}

	public function reserve(string $username, string $address): void
	{
		$address = inet_pton($address);
		if ($address === false) {
			throw new \RuntimeException('The server did not supply a valid client address.');
		}

		$this->db->beginTransaction();
		try {
			$retryAfter = $this->reserveBucket('address', $address);
			if ($retryAfter === 0) {
				$retryAfter = $this->reserveBucket('username', $username);
			}
			$this->db->commit();
		} catch (\Throwable $error) {
			$this->db->rollBack();
			throw $error;
		}

		$this->cleanExpiredBuckets();
		if ($retryAfter > 0) {
			throw new HttpError(429, 'login_throttled', 'Too many sign-in attempts. Try again later.', ['Retry-After' => (string) $retryAfter]);
		}
	}

	private function reserveBucket(string $scope, string $value): int
	{
		$key = hash_hmac('sha256', $value, $this->settings['key']);
		$limit = $this->settings[$scope];
		$window = $this->settings['windowSeconds'];
		$update = $this->db->prepare(
			'INSERT INTO auth_login_limits (scope, bucket_key, attempt_count, expires_at)
			 VALUES (?, ?, 1, TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP()))
			 ON DUPLICATE KEY UPDATE
			 attempt_count = IF(expires_at <= UTC_TIMESTAMP(), 1, LEAST(attempt_count + 1, ?)),
			 expires_at = IF(expires_at <= UTC_TIMESTAMP(), TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP()), expires_at)'
		);
		$update->execute([$scope, $key, $window, $limit + 1, $window]);

		$select = $this->db->prepare(
			'SELECT attempt_count, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), expires_at) AS remaining
			 FROM auth_login_limits WHERE scope = ? AND bucket_key = ?'
		);
		$select->execute([$scope, $key]);
		$bucket = $select->fetch();
		return (int) $bucket['attempt_count'] > $limit ? max(1, (int) $bucket['remaining']) : 0;
	}

	private function cleanExpiredBuckets(): void
	{
		if (random_int(1, 100) === 1) {
			try {
				$this->db->exec('DELETE FROM auth_login_limits WHERE expires_at <= UTC_TIMESTAMP() ORDER BY expires_at LIMIT 1000');
			} catch (\PDOException $error) {
				error_log('Auth login limit cleanup failed (' . $error->getCode() . ')');
			}
		}
	}
}
