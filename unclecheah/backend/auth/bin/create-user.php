<?php

declare(strict_types=1);

use SiteAuth\Installation;
use SiteAuth\UserRepository;

if (PHP_SAPI !== 'cli') {
	http_response_code(404);
	exit;
}
require_once dirname(__DIR__) . '/bootstrap.php';

if ($argc < 4 || $argc > 5 || stream_isatty(STDIN)) {
	fwrite(STDERR, "Usage: pipe a password from a masked prompt to php create-user.php USERNAME ROLE \"DISPLAY NAME\" [EMAIL]\n");
	exit(1);
}

try {
	$installation = Installation::load();
	$username = UserRepository::normalizeUsername($argv[1]);
	$role = $argv[2];
	$displayName = trim($argv[3]);
	$email = isset($argv[4]) ? strtolower(trim($argv[4])) : null;
	if ($username === null || preg_match('/\A[^\p{C}]{1,100}\z/u', $displayName) !== 1
		|| ($email !== null && (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)))) {
		throw new InvalidArgumentException('Enter a valid username, display name, and optional email.');
	}
	if (!$installation->hasRole($role)) {
		throw new InvalidArgumentException('Choose a role listed in the auth configuration.');
	}

	$line = fgets(STDIN, 1027);
	$password = $line === false ? '' : rtrim($line, "\r\n");
	$hash = $installation->passwords()->create($password);
	(new UserRepository($installation->connect()))->create($username, $displayName, $email, $hash, $role);
	fwrite(STDOUT, "Created account: $username\n");
} catch (InvalidArgumentException $error) {
	fwrite(STDERR, $error->getMessage() . "\n");
	exit(1);
} catch (PDOException $error) {
	$message = $error->getCode() === '23000' ? 'That username or email already exists.' : 'Could not create the account in the database.';
	fwrite(STDERR, $message . "\n");
	exit(1);
} catch (RuntimeException $error) {
	fwrite(STDERR, $error->getMessage() . "\n");
	exit(1);
}
