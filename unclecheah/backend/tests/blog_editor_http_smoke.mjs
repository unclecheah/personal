import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../../../", import.meta.url));
const php = process.env.BLOG_EDITOR_TEST_PHP || "php";
const config = "<?php return ['dsn' => getenv('BLOG_EDITOR_TEST_DSN'), "
	+ "'user' => getenv('BLOG_EDITOR_TEST_USER') ?: '', 'password' => getenv('BLOG_EDITOR_TEST_PASSWORD') ?: ''];\n";

class Browser {
	constructor(origin) {
		this.origin = origin;
	}

	async request(path, status, { body, csrf = this.csrf } = {}) {
		const headers = { Accept: "application/json" };
		if (this.cookie) headers.Cookie = this.cookie;
		if (csrf) headers["X-CSRF-Token"] = csrf;
		if (body) headers["Content-Type"] = "application/json";
		const response = await fetch(this.origin + "/api/" + path, {
			method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined,
			headers, signal: AbortSignal.timeout(5000)
		});
		assert.equal(response.status, status, path);
		assert.match(response.headers.get("cache-control"), /no-store/);
		const cookie = response.headers.getSetCookie().at(-1);
		if (cookie) this.cookie = cookie.split(";")[0];
		if (status === 204) return null;
		const data = await response.json();
		if (data.csrfToken) this.csrf = data.csrfToken;
		return data;
	}

	async login(username, password) {
		await this.request("auth/session.php", 200);
		const session = await this.request("auth/login.php", 200, { body: { username, password } });
		assert.equal(session.authenticated, true);
		return session.permissions;
	}
}

class TestSite {
	constructor(root) {
		this.root = root;
		this.auth = join(root, "unclecheah/backend/auth");
		this.env = { ...process.env, AUTH_SITE: "" };
	}

	async prepare() {
		const copies = [
			"public_html/api",
			"unclecheah/backend/src",
			"unclecheah/backend/tests/fixtures/blog_editor_accounts.php",
			...["bootstrap.php", "src", "bin", "vendor", "config/auth.example.php"]
				.map(path => "unclecheah/backend/auth/" + path)
		];
		for (const path of copies) await cp(join(project, path), join(this.root, path), { recursive: true });
		await mkdir(join(this.auth, "var/sessions"), { recursive: true });
		await mkdir(join(this.root, "unclecheah/backend/config"), { recursive: true });
		const key = randomBytes(32).toString("hex");
		await writeFile(join(this.auth, "config/auth.php"), `<?php
			$config = require __DIR__ . '/auth.example.php';
			$config['session']['allowLocalHttp'] = true;
			$config['loginLimits']['key'] = '${key}';
			$config['permissions']['admin'][] = 'blog.posts.edit';
			return $config;`);
		for (const path of ["auth/config/database.php", "config/database.php", "config/database.editor.php"]) {
			await writeFile(join(this.root, "unclecheah/backend", path), config);
		}
	}

	command(path, args, input) {
		execFileSync(php, [join(this.root, "unclecheah/backend", path), ...args], { env: this.env, input });
	}

	async start() {
		const socket = createServer().listen(0, "127.0.0.1");
		await once(socket, "listening");
		const { port } = socket.address();
		await new Promise(resolve => socket.close(resolve));
		this.server = spawn(php, ["-S", `127.0.0.1:${port}`, "-t", join(this.root, "public_html")], {
			env: this.env, stdio: ["ignore", "ignore", "pipe"]
		});
		this.done = once(this.server, "close");
		this.done.catch(() => {});
		let logs = "";
		this.server.stderr.on("data", chunk => { logs += chunk; });
		const origin = `http://127.0.0.1:${port}`;
		for (let attempt = 0; attempt < 40 && this.server.exitCode === null; attempt++) {
			const response = await fetch(origin + "/api/auth/session.php", { signal: AbortSignal.timeout(1000) }).catch(() => null);
			if (response) {
				assert.equal(response.status, 200, logs);
				return origin;
			}
			await delay(50);
		}
		throw new Error("Local PHP server did not start. " + logs);
	}

	async stop() {
		this.server?.kill();
		await this.done;
	}
}

test("blog editor permissions, draft edits, and public publication", async t => {
	assert.ok(process.env.BLOG_EDITOR_TEST_DSN, "Set the disposable database connection described in MAP.md.");
	const run = randomBytes(8).toString("hex");
	const slug = "editor-draft-" + run;
	const password = randomBytes(24).toString("hex");
	const parent = await realpath(tmpdir());
	const site = new TestSite(await mkdtemp(join(parent, "personal-blog-editor-")));
	const fixtures = "tests/fixtures/blog_editor_accounts.php";
	let checked = false;
	t.after(async () => {
		try {
			await site.stop();
		} finally {
			try {
				if (checked) site.command(fixtures, ["cleanup", run]);
			} finally {
				const target = await realpath(site.root);
				assert.equal(dirname(target), parent);
				assert.match(basename(target), /^personal-blog-editor-[a-z0-9]+$/i);
				await rm(target, { recursive: true });
			}
		}
	});
	await site.prepare();
	site.command(fixtures, ["check", run]);
	checked = true;
	for (const role of ["admin", "member"]) {
		site.command("auth/bin/create-user.php", [`editor-${role}-${run}`, role, "Editor Test"], password + "\n");
	}
	const origin = await site.start();
	const guest = new Browser(origin);
	const member = new Browser(origin);
	const admin = new Browser(origin);
	const list = "blog-editor/posts.php";
	const form = "blog-editor/post.php";
	const save = "blog-editor/save.php";
	const publicList = "blog.php";
	const publicPost = `blog.php?slug=${slug}`;
	const editorPost = `${form}?slug=${slug}`;

	assert.equal((await guest.request(list, 401)).error.code, "sign_in_required");
	assert.equal((await guest.request(form, 401)).error.code, "sign_in_required");
	assert.equal((await guest.request(save, 401, { body: {} })).error.code, "sign_in_required");
	assert.deepEqual(await member.login(`editor-member-${run}`, password), []);
	assert.equal((await member.request(list, 403)).error.code, "permission_denied");
	assert.equal((await member.request(form, 403)).error.code, "permission_denied");
	assert.equal((await member.request(save, 403, { body: {} })).error.code, "permission_denied");
	assert.ok((await admin.login(`editor-admin-${run}`, password)).includes("blog.posts.edit"));

	const { post, categories, media } = await admin.request(form, 200);
	assert.equal(post, null);
	const category = categories.find(option => option.name === "Teaching");
	const image = media.find(option => option.name === "fixtures/paper-arrow.png");
	assert.ok(category && image, "Import the sample blog fixtures before running this test.");
	const code = { type: "code", text: '\nif (x < 2) {\n\tprint("<label>Sample</label>");\n\n}\n' };
	const quote = { type: "quote", text: "First line.\n\nSecond line with <b>literal text</b>." };
	const content = [
		{ type: "paragraph", text: "Opening paragraph" },
		{ type: "image", mediaId: Number(image.id), alt: "An arrow on graph paper", caption: "An ordered image block" },
		{ type: "heading", text: "Next section" },
		code,
		quote
	];
	const draft = { action: "save", revision: null, slug, title: "Editor draft", excerpt: "A draft", categoryId: Number(category.id), coverMediaId: Number(image.id), content };
	assert.equal((await admin.request(save, 403, { body: draft, csrf: "" })).error.code, "invalid_csrf");
	assert.equal((await admin.request(save, 400, { body: { ...draft, action: "publish" } })).error.code, "invalid_input");
	assert.equal((await admin.request(save, 400, { body: { ...draft, content: {} } })).error.code, "invalid_input");
	assert.equal((await admin.request(save, 400, { body: { ...draft, content: [{ type: "code", text: 123 }] } })).error.code, "invalid_input");
	assert.equal((await admin.request(save, 400, { body: { ...draft, coverMediaId: 4294967295 } })).error.code, "invalid_media");
	const created = await admin.request(save, 200, { body: draft });
	assert.equal(created.status, "draft");
	assert.equal((await admin.request(save, 409, { body: draft })).error.code, "slug_in_use");

	const posts = await admin.request(list, 200);
	assert.ok(posts.some(post => post.slug === slug && post.status === "draft"));
	assert.ok(posts.some(post => post.slug === "teaching-rotation-with-a-paper-arrow" && post.status === "published"));
	assert.ok(posts.some(post => post.slug === "a-future-post" && post.scheduled));
	assert.deepEqual((await admin.request(editorPost, 200)).post.content, content);
	await guest.request(publicPost, 404);

	const reordered = [content[2], content[0], code, quote, content[1]];
	const edited = { ...draft, revision: created.revision, title: "Updated editor draft", content: reordered };
	const saved = await admin.request(save, 200, { body: edited });
	assert.deepEqual(saved.content, reordered);
	assert.equal((await admin.request(editorPost, 200)).post.title, edited.title);
	assert.equal((await admin.request(save, 409, { body: edited })).error.code, "post_changed");
	assert.ok(!(await guest.request(publicList, 200)).some(post => post.slug === slug));

	const publish = { ...edited, action: "publish", revision: saved.revision };
	const published = await admin.request(save, 200, { body: publish });
	assert.equal(published.status, "published");
	const publicArticle = await guest.request(publicPost, 200);
	const utcTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
	assert.match(publicArticle.createdAt, utcTimestamp);
	assert.match(publicArticle.updatedAt, utcTimestamp);
	assert.ok(Date.parse(publicArticle.updatedAt) >= Date.parse(publicArticle.createdAt));
	assert.deepEqual(publicArticle.content.map(block => block.type), ["heading", "paragraph", "code", "quote", "image"]);
	assert.deepEqual(publicArticle.content[2], code);
	assert.deepEqual(publicArticle.content[3], quote);
	assert.equal(publicArticle.content[4].imageSrc, "uploads/blog/fixtures/paper-arrow.png");
	assert.ok((await guest.request(publicList, 200)).some(post => post.slug === slug));
	const liveEdit = { ...publish, revision: published.revision, title: "Published edit" };
	assert.equal((await admin.request(save, 409, { body: { ...liveEdit, action: "save" } })).error.code, "publish_required");
	const live = await admin.request(save, 200, { body: liveEdit });
	const updated = await guest.request(publicPost, 200);
	assert.equal(updated.title, liveEdit.title);
	assert.equal(updated.publishedAt, publicArticle.publishedAt);
	assert.equal(updated.createdAt, publicArticle.createdAt);
	assert.ok(Date.parse(updated.updatedAt) >= Date.parse(publicArticle.updatedAt));

	const unpublish = { action: "unpublish", slug, revision: live.revision };
	assert.equal((await guest.request(save, 401, { body: unpublish })).error.code, "sign_in_required");
	assert.equal((await member.request(save, 403, { body: unpublish })).error.code, "permission_denied");
	assert.equal((await admin.request(save, 403, { body: unpublish, csrf: "" })).error.code, "invalid_csrf");
	assert.equal((await admin.request(save, 400, { body: { ...unpublish, revision: null } })).error.code, "invalid_input");
	assert.equal((await admin.request(save, 409, { body: { ...unpublish, revision: published.revision } })).error.code, "post_changed");
	const unpublished = await admin.request(save, 200, { body: unpublish });
	assert.equal(unpublished.status, "draft");
	assert.equal(unpublished.title, live.title);
	assert.deepEqual(unpublished.content, reordered);
	assert.notEqual(unpublished.revision, live.revision);
	assert.ok((await admin.request(list, 200)).some(post => post.slug === slug && post.status === "draft"));
	assert.deepEqual((await admin.request(editorPost, 200)).post, unpublished);
	assert.equal((await admin.request(save, 409, { body: { ...unpublish, revision: unpublished.revision } })).error.code, "post_not_published");
	await guest.request(publicPost, 404);
	assert.ok(!(await guest.request(publicList, 200)).some(post => post.slug === slug));

	await admin.request(save, 200, { body: { ...liveEdit, revision: unpublished.revision } });
	assert.equal((await guest.request(publicPost, 200)).title, live.title);

	await admin.request("auth/logout.php", 204, { body: {} });
	assert.equal((await admin.request(list, 401)).error.code, "sign_in_required");
});
