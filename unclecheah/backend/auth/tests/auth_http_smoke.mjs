import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";

const authRoot = fileURLToPath(new URL("../", import.meta.url));
const webRoot = resolve(authRoot, "../../../public_html");
const php = process.env.AUTH_TEST_PHP || "php";

class AuthBrowser {
	cookie = "";

	constructor(origin) {
		this.origin = origin;
	}

	async request(endpoint, { method = "GET", body, token } = {}) {
		const headers = { Accept: "application/json" };
		if (this.cookie) headers.Cookie = this.cookie;
		if (token) headers["X-CSRF-Token"] = token;
		if (body) headers["Content-Type"] = "application/json";
		const response = await fetch(this.origin + "/api/auth/" + endpoint + ".php", {
			method,
			headers,
			body: body ? JSON.stringify(body) : undefined,
			signal: AbortSignal.timeout(5000)
		});
		const setCookie = response.headers.getSetCookie().at(-1);
		if (setCookie) this.cookie = setCookie.split(";")[0];
		return {
			status: response.status,
			headers: response.headers,
			data: response.status === 204 ? null : await response.json()
		};
	}

	login(username, password, token) {
		return this.request("login", { method: "POST", body: { username, password }, token });
	}

	logout(token) {
		return this.request("logout", { method: "POST", token });
	}
}

function phpCommand(script, args, env, input) {
	return execFileSync(php, [join(authRoot, script), ...args], { env, input, encoding: "utf8" }).trim();
}

function authConfig(key, options = {}) {
	return "<?php\n"
		+ "$config = require dirname(__DIR__, 3) . '/config/auth.example.php';\n"
		+ "$config['permissions']['admin'] = ['auth.sample.view'];\n"
		+ "$config['session']['name'] = 'AUTHTEST';\n"
		+ "$config['session']['allowLocalHttp'] = " + (options.secure ? "false" : "true") + ";\n"
		+ "$config['theme'] = '" + (options.theme ?? "dark") + "';\n"
		+ "$config['enableSample'] = " + (options.sample === false ? "false" : "true") + ";\n"
		+ "$config['loginLimits']['key'] = '" + key + "';\n"
		+ "$config['loginLimits']['username'] = 3;\n"
		+ "$config['loginLimits']['address'] = 10;\n"
		+ (options.allowMember ? "$config['permissions']['member'] = ['auth.sample.view'];\n" : "")
		+ "return $config;\n";
}

async function startPhp(env, t) {
	const socket = createServer();
	socket.listen(0, "127.0.0.1");
	await once(socket, "listening");
	const { port } = socket.address();
	await new Promise((done, reject) => socket.close(error => error ? reject(error) : done()));

	const process = spawn(php, ["-S", "127.0.0.1:" + port, "-t", webRoot], { env, stdio: ["ignore", "ignore", "pipe"] });
	let log = "";
	process.stderr.on("data", chunk => { log += chunk; });
	const ended = once(process, "close");
	ended.catch(() => {});
	t.after(async () => {
		if (process.exitCode === null) process.kill();
		await ended;
		if (process.exitCode && process.exitCode !== 1) t.diagnostic(log);
	});

	const origin = "http://127.0.0.1:" + port;
	for (let i = 0; i < 50 && process.exitCode === null; i++) {
		try {
			const result = await new AuthBrowser(origin).request("session");
			assert.equal(result.status, 200, "PHP did not return a guest session. " + log);
			return origin;
		} catch (error) {
			if (error instanceof assert.AssertionError) throw error;
			await delay(50);
		}
	}
	throw new Error("PHP server did not become ready. " + log);
}

test("standalone auth with a disposable MySQL or MariaDB database", async (t) => {
	assert.ok(process.env.AUTH_TEST_DSN, "Set AUTH_TEST_DSN and import the auth migration into a disposable auth_test_* database.");
	const id = randomBytes(8).toString("hex");
	const key = randomBytes(32).toString("hex");
	const site = "auth-test-" + id;
	const instances = join(authRoot, "instances");
	const directory = join(instances, site);
	const configPath = join(directory, "config", "auth.php");
	const env = { ...process.env, AUTH_SITE: site };
	const admin = "smoketest-admin-" + id;
	const member = "smoketest-member-" + id;
	const password = randomBytes(24).toString("hex");
	let databaseChecked = false;

	await mkdir(instances, { recursive: true });
	await mkdir(directory);
	t.after(async () => {
		try {
			if (databaseChecked) phpCommand("tests/fixtures.php", ["cleanup", admin, member], env);
		} finally {
			const target = await realpath(directory);
			const parent = await realpath(instances);
			const root = await realpath(authRoot);
			assert.equal(dirname(target), parent);
			assert.equal(dirname(parent), root);
			assert.equal(basename(target), site);
			await rm(target, { recursive: true });
		}
	});

	await mkdir(join(directory, "config"));
	await mkdir(join(directory, "var", "sessions"), { recursive: true });
	await writeFile(configPath, authConfig(key));
	await writeFile(join(directory, "config", "database.php"),
		"<?php return ['dsn' => getenv('AUTH_TEST_DSN'), 'user' => getenv('AUTH_TEST_USER') ?: '', 'password' => getenv('AUTH_TEST_PASSWORD') ?: ''];\n");
	t.diagnostic("Database: " + phpCommand("tests/fixtures.php", ["check"], env));
	databaseChecked = true;
	phpCommand("bin/create-user.php", [admin, "admin", "Test Admin"], env, password + "\n");
	phpCommand("bin/create-user.php", [member, "member", "Test Member"], env, password + "\n");

	const origin = await startPhp(env, t);
	const browser = new AuthBrowser(origin);
	const guest = await browser.request("session");
	const guestToken = guest.data.csrfToken;
	const guestCookie = browser.cookie;
	assert.equal(guest.data.authenticated, false);
	assert.match(guestToken, /^[0-9a-f]{64}$/);
	assert.equal(guest.data.ui.theme, "dark");
	assert.equal(guest.data.ui.rememberMe, false);
	assert.equal(guest.data.ui.forgotPasswd, false);
	assert.equal(guest.data.ui.signUp, false);
	assert.match(guest.headers.get("cache-control"), /no-store/i);
	const cookie = guest.headers.get("set-cookie");
	assert.match(cookie, /HttpOnly/i);
	assert.match(cookie, /SameSite=Lax/i);
	assert.match(cookie, /path=\//i);
	assert.doesNotMatch(cookie, /;\s*(domain|secure)\b/i);
	assert.equal((await browser.request("sample")).status, 401);
	const wrongMethod = await browser.request("session", { method: "POST" });
	assert.equal(wrongMethod.status, 405);
	assert.equal(wrongMethod.headers.get("allow"), "GET");

	const missingCsrf = await browser.login(admin, password);
	assert.equal(missingCsrf.status, 403);
	assert.equal(missingCsrf.data.error.code, "invalid_csrf");

	const bad = await browser.login(admin, "incorrect password", guestToken);
	assert.equal(bad.status, 401);
	const unknown = "smoketest-unknown-" + id;
	const unknownLogin = await browser.login(unknown, password, guestToken);
	assert.equal(unknownLogin.status, 401);
	assert.deepEqual(unknownLogin.data, bad.data);

	const signedIn = await browser.login(admin.toUpperCase(), password, guestToken);
	assert.equal(signedIn.status, 200);
	assert.equal(signedIn.data.authenticated, true);
	assert.equal(signedIn.data.user.username, admin);
	assert.deepEqual(signedIn.data.permissions, ["auth.sample.view"]);
	assert.notEqual(browser.cookie, guestCookie);
	assert.notEqual(signedIn.data.csrfToken, guestToken);
	const signedInCookie = browser.cookie;
	const staleLogout = await browser.logout(guestToken);
	assert.equal(staleLogout.status, 403);
	assert.deepEqual((await browser.request("session")).data.user, signedIn.data.user);
	assert.equal((await browser.request("sample")).status, 200);

	const logout = await browser.logout(signedIn.data.csrfToken);
	assert.equal(logout.status, 204);
	assert.match(logout.headers.get("set-cookie"), /Max-Age=0/i);
	const staleBrowser = new AuthBrowser(origin);
	staleBrowser.cookie = signedInCookie;
	assert.equal((await staleBrowser.request("sample")).status, 401);
	assert.equal((await browser.request("sample")).status, 401);

	const memberToken = (await browser.request("session")).data.csrfToken;
	assert.equal((await browser.login(member, password, memberToken)).status, 200);
	const forbidden = await browser.request("sample");
	assert.equal(forbidden.status, 403);
	assert.equal(forbidden.data.error.code, "permission_denied");

	await writeFile(configPath, authConfig(key, { theme: "light", allowMember: true }));
	assert.equal((await browser.request("session")).data.ui.theme, "light");
	assert.equal((await browser.request("sample")).status, 200);

	await writeFile(configPath, authConfig(key, { sample: false }));
	assert.equal((await browser.request("sample")).status, 404);
	assert.equal((await browser.request("session")).data.ui.sampleEnabled, false);

	const rateBrowser = new AuthBrowser(origin);
	const rateToken = (await rateBrowser.request("session")).data.csrfToken;
	assert.equal((await rateBrowser.login(unknown, password, rateToken)).status, 401);
	assert.equal((await rateBrowser.login(unknown, password, rateToken)).status, 401);
	const limited = await new AuthBrowser(origin).request("session");
	const otherBrowser = new AuthBrowser(origin);
	otherBrowser.cookie = limited.headers.getSetCookie()[0].split(";")[0];
	const throttled = await otherBrowser.login(unknown.toUpperCase(), password, limited.data.csrfToken);
	assert.equal(throttled.status, 429);
	assert.ok(Number(throttled.headers.get("retry-after")) > 0);

	for (const suffix of ["a", "b", "c"]) {
		assert.equal((await rateBrowser.login(unknown + suffix, password, rateToken)).status, 401);
	}
	assert.equal((await rateBrowser.login(unknown + "d", password, rateToken)).status, 429);

	await writeFile(configPath, authConfig(key, { secure: true }));
	const secure = await new AuthBrowser(origin).request("session");
	assert.match(secure.headers.get("set-cookie"), /;\s*secure\b/i);
});
