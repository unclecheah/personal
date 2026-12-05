<?php

declare(strict_types=1);

use SiteAuth\HttpError;
use SiteAuth\Installation;
use SiteAuth\JsonApi;

require_once dirname(__DIR__, 3) . '/unclecheah/backend/auth/bootstrap.php';

JsonApi::run('GET', static function (): array {
	$installation = Installation::load();
	if (!$installation->sampleEnabled()) {
		throw new HttpError(404, 'not_found', 'Sample endpoint unavailable.');
	}
	$user = $installation->auth()->requirePermission('auth.sample.view');
	return ['message' => 'PHP granted access to the protected sample.', 'user' => $user];
});
