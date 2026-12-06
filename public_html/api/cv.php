<?php

declare(strict_types=1);

$siteDirectory = dirname(__DIR__, 2) . '/unclecheah';
require_once $siteDirectory . '/backend/src/JsonContent.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
	$content = new JsonContent($siteDirectory . '/content/cv.json');
	echo json_encode($content->read(), JSON_THROW_ON_ERROR);
} catch (RuntimeException | JsonException $exception) {
	error_log('Unable to serve the CV: ' . $exception->getMessage());
	http_response_code(500);
	echo '{"error":"CV content is unavailable."}';
}
