<?php

declare(strict_types=1);

use SiteAuth\Installation;
use SiteAuth\JsonApi;

require_once dirname(__DIR__, 3) . '/unclecheah/backend/auth/bootstrap.php';

JsonApi::run('GET', static fn (): array => Installation::load()->auth()->state());
