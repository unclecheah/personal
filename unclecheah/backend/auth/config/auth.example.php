<?php

return [
	'theme' => 'dark',
	'rememberMe' => false,
	'forgotPasswd' => false,
	'signUp' => false,
	'permissions' => [
		'member' => [],
		'admin' => ['auth.sample.view'],
	],
	'passwordAlgorithm' => 'argon2id',
	'session' => [
		'name' => 'PERSONALAUTH',
		'allowLocalHttp' => false,
		'idleSeconds' => 1800,
		'absoluteSeconds' => 28800,
	],
	'loginLimits' => [
		'key' => '', // Set to 64 hex characters generated from 32 random bytes.
		'username' => 5,
		'address' => 50,
		'windowSeconds' => 900,
	],
	'enableSample' => false,
];
