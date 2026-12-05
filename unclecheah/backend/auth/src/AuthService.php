<?php

declare(strict_types=1);

namespace SiteAuth;

final class AuthService
{
	public function __construct(
		private readonly AuthSession $session,
		private readonly UserRepository $users,
		private readonly Passwords $passwords,
		private readonly LoginLimiter $limiter,
		private readonly array $settings
	) {
	}

	public function state(): array
	{
		$user = $this->currentUser();
		return $this->describeSession($user);
	}

	public function login(array $input, string $csrf, string $address): array
	{
		$this->checkCsrf($csrf);
		$username = is_string($input['username'] ?? null) ? UserRepository::normalizeUsername($input['username']) : null;
		$password = $input['password'] ?? null;
		if ($username === null || !is_string($password) || !Passwords::acceptsInput($password)) {
			throw new HttpError(400, 'invalid_input', 'Enter a valid username and password.');
		}

		$this->limiter->reserve($username, $address);
		$user = $this->users->findByUsername($username);
		$matches = $this->passwords->verify($password, $user['password_hash'] ?? null);
		if (!$matches || $user['status'] !== 'active') {
			throw self::invalidCredentials();
		}

		$hash = $this->passwords->refreshedHash($password, $user['password_hash']);
		$this->users->recordLogin($user, $hash);
		$user = $this->users->findActiveById((string) $user['id']);
		if ($user === null) {
			throw self::invalidCredentials();
		}

		$this->session->signIn((string) $user['id']);
		return $this->describeSession($user);
	}

	public function requirePermission(string $permission): array
	{
		$user = $this->currentUser();
		if ($user === null) {
			throw new HttpError(401, 'sign_in_required', 'Sign in to continue.');
		}
		if (!in_array($permission, $this->permissions($user), true)) {
			throw new HttpError(403, 'permission_denied', 'Your account does not have access.');
		}
		return $this->publicUser($user);
	}

	public function checkCsrf(string $provided): void
	{
		$this->session->checkCsrf($provided);
	}

	private function currentUser(): ?array
	{
		$identity = $this->session->identity();
		if ($identity === null) {
			return null;
		}

		$now = time();
		$timeouts = $this->settings['session'];
		$expired = $now - $identity['lastSeenAt'] >= $timeouts['idleSeconds']
			|| $now - $identity['signedInAt'] >= $timeouts['absoluteSeconds'];
		$user = $expired ? null : $this->users->findActiveById($identity['id']);
		if ($user === null) {
			$this->session->reset();
			return null;
		}

		$this->session->touch($identity, $now);
		return $user;
	}

	private function describeSession(?array $user): array
	{
		return [
			'authenticated' => $user !== null,
			'user' => $user === null ? null : $this->publicUser($user),
			'permissions' => $user === null ? [] : $this->permissions($user),
			'csrfToken' => $this->session->csrfToken(),
			'ui' => [
				'theme' => $this->settings['theme'],
				'rememberMe' => $this->settings['rememberMe'],
				'forgotPasswd' => $this->settings['forgotPasswd'],
				'signUp' => $this->settings['signUp'],
				'sampleEnabled' => $this->settings['enableSample'],
			],
		];
	}

	private function publicUser(array $user): array
	{
		return [
			'id' => (string) $user['id'],
			'username' => $user['username'],
			'displayName' => $user['display_name'],
		];
	}

	private function permissions(array $user): array
	{
		return array_values($this->settings['permissions'][$user['role_key']] ?? []);
	}

	private static function invalidCredentials(): HttpError
	{
		return new HttpError(401, 'invalid_credentials', 'The username or password is incorrect.');
	}
}
