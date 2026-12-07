import test, { after } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { AuthRequestError } from "../src/components/auth/AuthClient.js";
import { SiteConfig } from "../src/config/SiteConfig.js";

const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/", pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

const dialogPrototype = window.HTMLDialogElement.prototype;
dialogPrototype.showModal ??= function () { this.open = true; };
dialogPrototype.close ??= function () {
	this.open = false;
	this.dispatchEvent(new window.Event("close"));
};

const guest = { authenticated: false, permissions: [], ui: { theme: "light" } };
const member = { ...guest, authenticated: true };
const editor = { ...member, permissions: ["blog.posts.edit"] };
const article = { slug: "a-note", title: "A note", excerpt: "A note excerpt", category: "Teaching", content: [] };

async function start(t, path, authClient) {
	dom.reconfigure({ url: `http://localhost/#${path}` });
	const app = new AppController({
		root: document.getElementById("app"), config: SiteConfig, authClient,
		blogService: { getPosts: async () => [], getPost: async () => article }
	});
	t.after(() => app.router.stop());
	await app.start();
	return app;
}

async function waitFor(predicate) {
	for (let attempt = 0; attempt < 100; attempt++) {
		if (predicate()) return;
		await delay(10);
	}
	assert.fail("The expected UI state did not appear.");
}

function accountButton() {
	return document.querySelector(".site-header__account button");
}

test("a delayed startup session reveals the blog listing actions in place", async t => {
	const pending = Promise.withResolvers();
	await start(t, "/blog", { getSession: () => pending.promise });
	const listing = document.querySelector(".blog-page");
	const actions = listing.querySelector("[data-blog-editor-actions]");
	assert.equal(actions.hidden, true);
	pending.resolve(editor);
	await waitFor(() => !actions.hidden);
	assert.equal(document.querySelector(".blog-page"), listing);
	assert.equal(accountButton().textContent, "Sign out");
	assert.deepEqual([...actions.querySelectorAll("a")].map(link => link.textContent), ["New post", "Manage posts"]);
});

test("failed sign-in keeps the dialog open and sign-in and sign-out update the same article", async t => {
	let session = guest;
	await start(t, "/blog/a-note", {
		getSession: async () => session,
		login: async (username, password) => {
			assert.equal(username, "test-account");
			if (password === "incorrect") throw new AuthRequestError("invalid_credentials", "The username or password is incorrect.");
			session = editor;
			return session;
		},
		logout: async () => { session = guest; }
	});
	const page = document.querySelector("article");
	const actions = page.querySelector("[data-blog-editor-actions]");
	const dialog = document.querySelector("dialog");
	assert.equal(dialog.querySelector("img").getAttribute("src"), document.querySelector(".site-header__logo").getAttribute("src"));
	accountButton().click();
	assert.equal(dialog.open, true);
	assert.equal(dialog.dataset.authTheme, "light");
	assert.equal(document.documentElement.hasAttribute("data-auth-theme"), false);
	const form = dialog.querySelector("form");
	form.elements.username.value = "test-account";
	form.elements.password.value = "incorrect";
	form.requestSubmit();
	await waitFor(() => form.elements.password.value === "");
	assert.equal(dialog.open, true);
	assert.match(dialog.querySelector(".auth-feedback").textContent, /incorrect/);
	assert.equal(actions.hidden, true);

	form.elements.password.value = "correct";
	form.requestSubmit();
	await waitFor(() => !dialog.open);
	assert.equal(accountButton().textContent, "Sign out");
	assert.equal(actions.hidden, false);
	assert.equal(actions.querySelector("a").getAttribute("href"), "#/editor/blog/edit/a-note");
	assert.equal(document.querySelector("article"), page);
	accountButton().click();
	await waitFor(() => accountButton().textContent === "Sign in");
	assert.equal(actions.hidden, true);
	assert.equal(document.querySelector("article"), page);
	assert.equal(window.location.hash, "#/blog/a-note");
});

test("a signed-in member cannot open the management route", async t => {
	await start(t, "/editor/blog", {
		getSession: async () => member,
		requestJson: () => assert.fail("The management API must not be requested for a member.")
	});
	assert.equal(accountButton().textContent, "Sign out");
	assert.match(document.querySelector("main").textContent, /does not have permission/);
});

test("the editor saves ordered blocks, publishes, and returns a post to Draft", async t => {
	let post = null;
	const saves = [];
	await start(t, "/editor/blog/new", {
		getSession: async () => editor,
		requestJson: async (path, options) => {
			if (path === "/api/blog-editor/save.php") {
				const payload = JSON.parse(options.body);
				saves.push(payload);
				const revision = `revision-${saves.length}`;
				if (payload.action === "unpublish") {
					post = { ...post, status: "draft", revision };
				} else {
					post = { ...payload, status: payload.action === "save" ? "draft" : "published", revision };
				}
				return post;
			}
			assert.equal(path, post ? "/api/blog-editor/post.php?slug=block-test" : "/api/blog-editor/post.php");
			return { post, categories: [{ id: 1, name: "Teaching" }], media: [{ id: 7, name: "paper-arrow.png" }] };
		}
	});
	const form = document.querySelector(".blog-editor__form");
	form.elements.title.value = "Block test";
	form.elements.slug.value = "block-test";
	form.elements.categoryId.value = "1";
	for (const type of ["paragraph", "heading", "image", "code", "quote"]) {
		[...form.querySelectorAll("button")].find(button => button.textContent === `Add ${type}`).click();
	}
	form.querySelector('[data-type="paragraph"] textarea').value = "Keep the introduction second.";
	form.querySelector('[data-type="heading"] textarea').value = "A heading";
	const code = "function example() {\n\treturn 1 < 2;\n\n}\n";
	form.querySelector('[data-type="code"] textarea').value = code;
	const quote = "First line.\n\nSecond line.";
	form.querySelector('[data-type="quote"] textarea').value = quote;
	form.elements.mediaId.value = "7";
	form.elements.alt.value = "A paper arrow";
	form.querySelector('[data-type="heading"] [data-move-up]').click();
	form.querySelector('[data-type="code"] [data-move-up]').click();
	form.querySelector('[data-type="quote"] [data-move-up]').click();
	const save = form.querySelector('button[value="save"]');
	assert.equal(form.querySelector('button[value="publish"]'), null);
	form.requestSubmit(save);
	await waitFor(() => document.querySelector('button[value="publish"]'));
	assert.equal(window.location.hash, "#/editor/blog/edit/block-test");
	assert.deepEqual(saves[0].content.map(block => block.type), ["heading", "paragraph", "code", "quote", "image"]);
	assert.equal(saves[0].content[2].text, code);
	assert.equal(saves[0].content[3].text, quote);
	assert.equal(saves[0].content[4].alt, "A paper arrow");
	assert.equal(saves[0].revision, null);
	assert.equal(saves[0].action, "save");

	const publish = document.querySelector('button[value="publish"]');
	const editForm = publish.form;
	assert.equal(editForm.querySelector('[data-type="code"] textarea').value, code);
	assert.equal(editForm.querySelector('[data-type="quote"] textarea').value, quote);
	editForm.requestSubmit(publish);
	await waitFor(() => document.querySelector(".blog-editor__feedback").textContent === "Post published.");
	assert.equal(saves[1].action, "publish");
	assert.equal(saves[1].revision, "revision-1");
	assert.equal(saves[1].content[2].text, code);
	assert.equal(saves[1].content[3].text, quote);
	assert.ok(document.querySelector('[href="#/blog/block-test"]'));

	editForm.elements.title.value = "";
	editForm.querySelector('button[value="unpublish"]').click();
	await waitFor(() => document.querySelector(".blog-editor__feedback").textContent === "Post moved to Draft.");
	assert.deepEqual(saves[2], { action: "unpublish", slug: "block-test", revision: "revision-2" });
	assert.equal(editForm.elements.title.value, "");
	assert.equal(document.querySelector(".blog-editor__status").textContent, "Draft");
	assert.ok(editForm.querySelector('button[value="save"]'));
	assert.ok(editForm.querySelector('button[value="publish"]'));
	assert.equal(editForm.querySelector('button[value="unpublish"]'), null);
	assert.equal(editForm.querySelector('[href="#/blog/block-test"]'), null);
});
