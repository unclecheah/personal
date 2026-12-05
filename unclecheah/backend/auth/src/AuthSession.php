<?php

declare(strict_types=1);

namespace SiteAuth;

final class AuthSession
{
	public function __construct(private readonly \SessionMgr $session)
	{
	}

	public function identity(): ?array
	{
		return $this->session->get('identity');
	}

	public function touch(array $identity, int $now): void
	{
		$identity['lastSeenAt'] = $now;
		$this->session->set('identity', $identity);
	}

	public function signIn(string $id): void
	{
		$this->reset();
		$now = time();
		$this->session->set('identity', ['id' => $id, 'signedInAt' => $now, 'lastSeenAt' => $now]);
	}

	public function reset(): void
	{
		$this->session->clear();
		if (!$this->session->regenerate()) {
			throw new \RuntimeException('Unable to rotate the authentication session.');
		}
	}

	public function csrfToken(): string
	{
		$token = $this->session->get('csrfToken');
		if ($token === null) {
			$token = bin2hex(random_bytes(32));
			$this->session->set('csrfToken', $token);
		}
		return $token;
	}

	public function checkCsrf(string $provided): void
	{
		$token = $this->session->get('csrfToken');
		if (!is_string($token) || !hash_equals($token, $provided)) {
			throw new HttpError(403, 'invalid_csrf', 'Your session changed. Please try again.');
		}
	}

	public function logout(string $csrf): void
	{
		$this->checkCsrf($csrf);
		if (!$this->session->destroy()) {
			throw new \RuntimeException('Unable to destroy the authentication session.');
		}
	}
}
