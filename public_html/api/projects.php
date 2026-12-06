<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
	header('Allow: GET');
	http_response_code(405);
	echo '{"error":"Method not allowed."}';
	return;
}

$siteDirectory = dirname(__DIR__, 2) . '/unclecheah';
require_once $siteDirectory . '/backend/src/JsonContent.php';
require_once $siteDirectory . '/backend/src/ProjectContent.php';

try {
	$content = new ProjectContent(new JsonContent($siteDirectory . '/content/projects.json'));
	echo json_encode($content->getProjects(), JSON_THROW_ON_ERROR);
} catch (RuntimeException | JsonException $exception) {
	error_log('Unable to serve projects: ' . $exception->getMessage());
	http_response_code(500);
	echo '{"error":"Projects are temporarily unavailable."}';
}
