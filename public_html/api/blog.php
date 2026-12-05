<?php

declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function sendBlogJson(array $data, int $status = 200): void
{
	$json = json_encode($data, JSON_THROW_ON_ERROR);
	http_response_code($status);
	echo $json;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
	header('Allow: GET');
	sendBlogJson(['error' => 'Method not allowed.'], 405);
	return;
}

$slug = $_GET['slug'] ?? null;
if ($slug !== null && (!is_string($slug) || strlen($slug) > 160 || !preg_match('/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/', $slug))) {
	sendBlogJson(['error' => 'Invalid post slug.'], 400);
	return;
}

try {
	$backend = dirname(__DIR__, 2) . '/unclecheah/backend';
	require_once $backend . '/src/BlogDatabase.php';
	require_once $backend . '/src/BlogContent.php';
	require_once $backend . '/src/BlogRepository.php';
	$db = BlogDatabase::connect(require $backend . '/config/database.php');
	$blog = new BlogRepository($db);

	if ($slug === null) {
		sendBlogJson($blog->getPosts());
		return;
	}

	$post = $blog->getPost($slug);
	if ($post === null) {
		sendBlogJson(['error' => 'Post not found.'], 404);
		return;
	}
	sendBlogJson($post);
} catch (Throwable $error) {
	error_log('Blog API failed: ' . get_class($error) . ' (' . $error->getCode() . ')');
	sendBlogJson(['error' => 'Blog content is unavailable.'], 500);
}
