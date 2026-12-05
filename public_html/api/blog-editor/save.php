<?php

declare(strict_types=1);

use SiteAuth\JsonApi;

require_once dirname(__DIR__, 3) . '/unclecheah/backend/src/BlogEditorApi.php';

BlogEditorApi::run('POST', static function (BlogEditorRepository $blog): array {
	return $blog->save(new BlogPostInput(JsonApi::body(1024 * 1024)));
});
