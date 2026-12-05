<?php

declare(strict_types=1);

use SiteAuth\Installation;
use SiteAuth\JsonApi;

require_once dirname(__DIR__) . '/auth/bootstrap.php';
require_once __DIR__ . '/BlogDatabase.php';
require_once __DIR__ . '/BlogContent.php';
require_once __DIR__ . '/BlogPostInput.php';
require_once __DIR__ . '/BlogEditorRepository.php';

final class BlogEditorApi
{
	public static function run(string $method, callable $action): void
	{
		JsonApi::run($method, static function () use ($method, $action): array {
			$auth = Installation::load()->auth();
			$auth->requirePermission('blog.posts.edit');
			if ($method === 'POST') {
				$auth->checkCsrf($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
			}
			$config = require dirname(__DIR__) . '/config/database.editor.php';
			return $action(new BlogEditorRepository(BlogDatabase::connect($config)));
		}, 'The blog editor is temporarily unavailable.');
	}
}
