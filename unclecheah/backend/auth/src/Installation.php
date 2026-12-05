<?php

declare(strict_types=1);

namespace SiteAuth;

final class Installation
{
	private function __construct(private readonly string $directory, private readonly array $settings)
	{
	}

	public static function load(): self
	{
		$directory = dirname(__DIR__);
		$site = getenv('AUTH_SITE');
		if ($site !== false && $site !== '') {
			if (preg_match('/\A[a-z][a-z0-9-]{0,47}\z/', $site) !== 1) {
				throw new \InvalidArgumentException('Invalid AUTH_SITE identifier.');
			}
			$directory .= '/instances/' . $site;
		}

		$settings = self::config($directory . '/config/auth.php');
		self::validate($settings);
		return new self($directory, $settings);
	}

	public function connect(): \PDO
	{
		$config = self::config($this->directory . '/config/database.php');
		$db = new \PDO($config['dsn'], $config['user'], $config['password'], [
			\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
			\PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
			\PDO::ATTR_EMULATE_PREPARES => false,
			\PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
		]);
		$db->exec("SET time_zone = '+00:00'");
		return $db;
	}

	public function passwords(): Passwords
	{
		return new Passwords($this->settings['passwordAlgorithm']);
	}

	public function hasRole(string $role): bool
	{
		return isset($this->settings['permissions'][$role]);
	}

	public function sampleEnabled(): bool
	{
		return $this->settings['enableSample'] === true;
	}

	public function auth(): AuthService
	{
		$db = $this->connect();
		return new AuthService(
			$this->session(),
			new UserRepository($db),
			$this->passwords(),
			new LoginLimiter($db, $this->settings['loginLimits']),
			$this->settings
		);
	}

	public function session(): AuthSession
	{
		$settings = $this->settings['session'];
		$savePath = $this->directory . '/var/sessions';
		if (!is_dir($savePath) || !is_writable($savePath)) {
			throw new \RuntimeException('The private session directory must exist and be writable.');
		}

		$localHttp = $settings['allowLocalHttp'] === true
			&& PHP_SAPI === 'cli-server'
			&& in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);

		$session = \SessionMgr::getInstance();
		if (!$session->start([
			'name' => $settings['name'],
			'save_handler' => 'files',
			'save_path' => $savePath,
			'use_cookies' => true,
			'use_only_cookies' => true,
			'use_trans_sid' => false,
			'cookie_lifetime' => 0,
			'cookie_domain' => '',
			'cookie_path' => '/',
			'cookie_secure' => !$localHttp,
			'gc_maxlifetime' => $settings['idleSeconds'],
			'gc_probability' => 1,
			'gc_divisor' => 100,
		])) {
			throw new \RuntimeException('Unable to start a private authentication session.');
		}

		return new AuthSession($session);
	}

	private static function config(string $file): array
	{
		if (!is_readable($file)) {
			throw new \RuntimeException('Missing private auth configuration: ' . basename($file));
		}
		return require $file;
	}

	private static function validate(array $settings): void
	{
		foreach (['rememberMe', 'forgotPasswd', 'signUp'] as $option) {
			if (($settings[$option] ?? null) !== false) {
				throw new \InvalidArgumentException($option . ' must be false in this release.');
			}
		}
		if (!in_array($settings['theme'] ?? null, ['dark', 'light'], true)) {
			throw new \InvalidArgumentException('The theme must be dark or light.');
		}
		foreach ($settings['permissions'] as $role => $permissions) {
			if (!is_string($role) || preg_match('/\A[a-z][a-z0-9._-]{0,49}\z/', $role) !== 1 || !is_array($permissions)) {
				throw new \InvalidArgumentException('The permission map must contain valid roles and permission lists.');
			}
			foreach ($permissions as $permission) {
				if (!is_string($permission) || preg_match('/\A[a-z][a-z0-9._-]{0,99}\z/', $permission) !== 1) {
					throw new \InvalidArgumentException('Invalid permission name.');
				}
			}
		}

		$session = $settings['session'];
		if (preg_match('/\A[A-Za-z][A-Za-z0-9]{1,31}\z/', $session['name']) !== 1
			|| !is_int($session['idleSeconds']) || $session['idleSeconds'] < 1
			|| !is_int($session['absoluteSeconds']) || $session['absoluteSeconds'] < $session['idleSeconds']) {
			throw new \InvalidArgumentException('Invalid session name or expiry settings.');
		}

		$limits = $settings['loginLimits'];
		if (preg_match('/\A[0-9a-f]{64}\z/i', $limits['key']) !== 1) {
			throw new \InvalidArgumentException('A 64-character hex login limit key is required.');
		}
		foreach (['username', 'address', 'windowSeconds'] as $setting) {
			if (!is_int($limits[$setting]) || $limits[$setting] < 1 || $limits[$setting] > 86400) {
				throw new \InvalidArgumentException('Invalid login limit setting.');
			}
		}
	}
}
