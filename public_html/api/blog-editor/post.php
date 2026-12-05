<?php

declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/unclecheah/backend/src/BlogEditorApi.php';

BlogEditorApi::run('GET', static function (BlogEditorRepository $blog): array {
	$slug = $_GET['slug'] ?? null;
	return $blog->form($slug === null ? null : BlogPostInput::slug($slug));
});
