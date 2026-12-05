<?php

declare(strict_types=1);

use SiteAuth\Installation;
use SiteAuth\JsonApi;

require_once dirname(__DIR__, 3) . '/unclecheah/backend/auth/bootstrap.php';

JsonApi::run('POST', static fn (): array => Installation::load()->auth()->login(
	JsonApi::body(),
	$_SERVER['HTTP_X_CSRF_TOKEN'] ?? '',
	$_SERVER['REMOTE_ADDR'] ?? ''
));
