<?php

declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/unclecheah/backend/src/BlogEditorApi.php';

BlogEditorApi::run('GET', static fn (BlogEditorRepository $blog): array => $blog->listPosts());
