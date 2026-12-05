<?php

declare(strict_types=1);

namespace SiteAuth;

final class JsonApi
{
	public static function run(string $method, callable $action, string $unavailable = 'Sign-in is temporarily unavailable.'): void
	{
		ini_set('display_errors', '0');
		header('Content-Type: application/json; charset=utf-8');
		header('Cache-Control: no-store');
		header('X-Content-Type-Options: nosniff');

		try {
			if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
				throw new HttpError(405, 'method_not_allowed', 'Method not allowed.', ['Allow' => $method]);
			}

			$result = $action();
			if ($result === null) {
				http_response_code(204);
				return;
			}

			self::send(200, $result);
		} catch (HttpError $error) {
			foreach ($error->headers as $name => $value) {
				header($name . ': ' . $value);
			}
			self::send($error->status, ['error' => ['code' => $error->errorCode, 'message' => $error->getMessage()]]);
		} catch (\Throwable $error) {
			$detail = $error instanceof \PDOException ? (string) $error->getCode() : basename($error->getFile()) . ':' . $error->getLine();
			error_log('JSON API failed: ' . get_class($error) . ' (' . $detail . ')');
			self::send(500, ['error' => ['code' => 'unavailable', 'message' => $unavailable]]);
		}
	}

	public static function body(int $maxBytes = 8192): array
	{
		$type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
		if ($type !== 'application/json') {
			throw new HttpError(400, 'invalid_input', 'Send a JSON request.');
		}

		$body = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
		$data = is_string($body) && strlen($body) <= $maxBytes ? json_decode($body) : null;
		if (!$data instanceof \stdClass) {
			throw new HttpError(400, 'invalid_input', 'Send a valid JSON object.');
		}
		return (array) $data;
	}

	private static function send(int $status, array $data): void
	{
		$json = json_encode($data, JSON_THROW_ON_ERROR);
		http_response_code($status);
		echo $json;
	}
}
