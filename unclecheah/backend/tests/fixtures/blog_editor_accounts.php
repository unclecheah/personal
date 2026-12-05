<?php

declare(strict_types=1);

use SiteAuth\Installation;

$id = $argv[2] ?? '';
if (PHP_SAPI !== 'cli' || !preg_match('/\A[a-f0-9]{16}\z/', $id)) {
	exit(1);
}

require_once dirname(__DIR__, 2) . '/auth/bootstrap.php';

$db = Installation::load()->connect();
$database = $db->query('SELECT DATABASE()')->fetchColumn();
if (!is_string($database) || !preg_match('/\Ablog_editor_test_[a-z0-9_]+\z/', $database)) {
	fwrite(STDERR, "Use a disposable blog_editor_test_* database.\n");
	exit(1);
}
if ($argv[1] === 'check') {
	exit(0);
}
if ($argv[1] !== 'cleanup') {
	exit(1);
}

$users = ['editor-admin-' . $id, 'editor-member-' . $id];
$db->prepare('DELETE FROM blog_posts WHERE slug = ?')->execute(['editor-draft-' . $id]);
$db->prepare('DELETE FROM auth_users WHERE username IN (?, ?)')->execute($users);
$key = (require dirname(__DIR__, 2) . '/auth/config/auth.php')['loginLimits']['key'];
$delete = $db->prepare('DELETE FROM auth_login_limits WHERE scope = ? AND bucket_key = ?');
foreach ($users as $name) {
	$delete->execute(['username', hash_hmac('sha256', $name, $key)]);
}
$delete->execute(['address', hash_hmac('sha256', inet_pton('127.0.0.1'), $key)]);
