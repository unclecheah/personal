<?php

declare(strict_types=1);

use SiteAuth\JsonApi;

require_once dirname(__DIR__, 3) . '/unclecheah/backend/src/BlogEditorApi.php';

BlogEditorApi::run('POST', static function (BlogEditorRepository $blog): array {
	$input = JsonApi::body(1024 * 1024);
	if (($input['action'] ?? null) === 'unpublish') {
		return $blog->unpublish(
			BlogPostInput::slug($input['slug'] ?? null),
			BlogPostInput::requireRevision($input['revision'] ?? null)
		);
	}
	return $blog->save(new BlogPostInput($input));
});
