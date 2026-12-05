import assert from "node:assert/strict";
import test, { after } from "node:test";
import { JSDOM } from "jsdom";
import { AuthRequestError } from "../src/components/auth/AuthClient.js";

const dom = new JSDOM("", { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
const { SignInDialog } = await import("../src/components/auth/SignInDialog.js");
after(() => window.close());

const dialogPrototype = window.HTMLDialogElement.prototype;
dialogPrototype.showModal ??= function () { this.open = true; };
dialogPrototype.close ??= function () {
	this.open = false;
	this.dispatchEvent(new window.Event("close"));
};

function openDialog(t, signIn, options) {
	const component = new SignInDialog(signIn, options);
	document.body.append(component.dialog);
	t.after(() => component.dialog.remove());
	component.open();
	component.username.value = "test-admin";
	component.password.value = "test password";
	return component;
}

test("failed sign-in keeps the dialog open and clears the password and overlay", { timeout: 2000 }, async t => {
	const started = Promise.withResolvers();
	const login = Promise.withResolvers();
	let calls = 0;
	const component = openDialog(t, async (username, password) => {
		calls++;
		started.resolve({ username, password });
		await login.promise;
	});
	assert.equal(component.dialog.querySelector("img"), null);
	const submitting = component.submitForm();
	assert.deepEqual(await started.promise, { username: "test-admin", password: "test password" });
	assert.equal(component.form.getAttribute("aria-busy"), "true");
	const overlay = component.dialog.querySelector(".auth-loading-overlay");
	assert.ok(overlay?.classList.contains("show"));
	await component.submitForm();
	assert.equal(calls, 1);

	login.reject(new AuthRequestError("invalid_credentials", "The username or password is incorrect."));
	await submitting;
	assert.equal(component.dialog.open, true);
	assert.equal(component.feedback.textContent, "The username or password is incorrect.");
	assert.equal(component.form.getAttribute("aria-busy"), "false");
	assert.equal(component.submit.disabled, false);
	assert.equal(component.password.value, "");
	assert.ok(overlay.classList.contains("d-none"));
	assert.equal(overlay.children.length, 0);
});

test("the reusable dialog applies its theme locally and closes on successful sign-in", async t => {
	let signedIn = false;
	const component = openDialog(t, async () => { signedIn = true; }, { logoUrl: "/images/example-logo.svg" });
	component.setTheme("light");
	assert.equal(component.dialog.dataset.authTheme, "light");
	assert.equal(document.documentElement.hasAttribute("data-auth-theme"), false);
	assert.equal(component.dialog.querySelector("img").getAttribute("src"), "/images/example-logo.svg");

	await component.submitForm();
	assert.equal(signedIn, true);
	assert.equal(component.dialog.open, false);
	assert.equal(component.username.value, "");
	assert.equal(component.password.value, "");
	assert.ok(component.dialog.querySelector(".auth-loading-overlay").classList.contains("d-none"));
});
