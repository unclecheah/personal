import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";
import { AuthRequestError } from "../auth/AuthClient.js";
import LoginPage from "../auth/LoginPage.js";

const markup = await readFile(new URL("../auth/index.html", import.meta.url), "utf8");

function mount(t, client) {
	const dom = new JSDOM(markup);
	t.after(() => dom.window.close());
	const calls = [];
	const overlay = {
		async start() { calls.push("start"); },
		async stop() { calls.push("stop"); }
	};
	const root = dom.window.document.querySelector("main");
	return { page: new LoginPage(root, client, overlay), calls, document: dom.window.document };
}

function guest(theme = "dark") {
	return { authenticated: false, ui: { theme, sampleEnabled: true } };
}

function admin(theme = "dark") {
	return { authenticated: true, user: { displayName: "Test Admin" }, ui: { theme, sampleEnabled: true } };
}

test("the auth form clears its busy state and password after a failed sign-in", async (t) => {
	const { page, calls } = mount(t, {
		getSession: async () => guest(),
		login: async (username, password) => {
			assert.equal(username, "test-admin");
			assert.equal(password, "incorrect password");
			throw new AuthRequestError("invalid_credentials", "The username or password is incorrect.");
		}
	});
	await page.start();
	page.username.value = "test-admin";
	page.password.value = "incorrect password";

	await page.signIn();

	assert.equal(page.feedback.textContent, "The username or password is incorrect.");
	assert.equal(page.panel.getAttribute("aria-busy"), "false");
	assert.equal(page.submit.disabled, false);
	assert.equal(page.password.value, "");
	assert.deepEqual(calls, ["start", "stop", "start", "stop"]);
});

test("the auth page renders the runtime theme and lets a signed-in user check access and sign out", async (t) => {
	let signedIn = false;
	const { page, calls, document } = mount(t, {
		getSession: async () => signedIn ? admin("light") : guest("light"),
		login: async () => {
			signedIn = true;
			return admin("light");
		},
		checkSample: async () => ({ message: "Access granted." }),
		logout: async () => { signedIn = false; }
	});
	await page.start();

	assert.equal(document.documentElement.dataset.authTheme, "light");
	assert.equal(page.form.hidden, false);
	page.username.value = "test-admin";
	page.password.value = "a valid test password";
	await page.signIn();
	assert.equal(page.form.hidden, true);
	assert.equal(page.sample.hidden, false);
	assert.equal(page.name.textContent, "Test Admin");
	assert.equal(page.password.value, "");

	await page.checkSample();
	assert.equal(page.feedback.textContent, "Access granted.");

	await page.signOut();
	assert.equal(page.account.hidden, true);
	assert.equal(page.form.hidden, false);
	assert.equal(page.submit.disabled, false);
	assert.equal(page.busy, false);
	assert.deepEqual(calls, ["start", "stop", "start", "stop", "start", "stop", "start", "stop"]);
});
