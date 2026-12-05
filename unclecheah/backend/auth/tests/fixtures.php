<?php

declare(strict_types=1);

use SiteAuth\Installation;

if (PHP_SAPI !== 'cli' || !preg_match('/\Aauth-test-[0-9a-f]{16}\z/', getenv('AUTH_SITE') ?: '')) {
	exit(1);
}
require_once dirname(__DIR__) . '/bootstrap.php';

$db = Installation::load()->connect();
$database = $db->query('SELECT DATABASE()')->fetchColumn();
if (!is_string($database) || !preg_match('/\Aauth_test_[a-z0-9_]+\z/', $database)) {
	fwrite(STDERR, "Use a disposable database with a name beginning auth_test_.\n");
	exit(1);
}

switch ($argv[1] ?? '') {
	case 'check':
		echo $db->getAttribute(PDO::ATTR_SERVER_VERSION), PHP_EOL;
		break;
	case 'cleanup':
		$names = array_slice($argv, 2);
		foreach ($names as $name) {
			if (!preg_match('/\Asmoketest-(admin|member)-[0-9a-f]{16}\z/', $name)) {
				exit(1);
			}
		}
		$delete = $db->prepare('DELETE FROM auth_users WHERE username = ?');
		foreach ($names as $name) {
			$delete->execute([$name]);
		}
		break;
	default:
		exit(1);
}
