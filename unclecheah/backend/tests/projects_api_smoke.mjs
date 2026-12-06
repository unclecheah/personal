import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../../../", import.meta.url));
const files = [
	"public_html/api/projects.php",
	"public_html/api/cv.php",
	"unclecheah/backend/src/JsonContent.php",
	"unclecheah/backend/src/ProjectContent.php",
	"unclecheah/content/projects.json",
	"unclecheah/content/cv.json"
];

async function startPhp(root, t) {
	const listener = createServer().listen(0, "127.0.0.1");
	await once(listener, "listening");
	const address = `127.0.0.1:${listener.address().port}`;
	await new Promise(resolve => listener.close(resolve));
	const php = spawn("php", ["-S", address, "-t", join(root, "public_html")], { stdio: ["ignore", "ignore", "pipe"] });
	const closed = once(php, "close");
	closed.catch(() => {});
	let log = "";
	php.stderr.on("data", chunk => { log += chunk; });
	t.after(async () => {
		php.kill();
		await closed;
	});
	const origin = `http://${address}`;
	for (let attempt = 0; attempt < 50 && php.exitCode === null; attempt++) {
		const response = await fetch(origin + "/api/projects.php").catch(() => null);
		if (response) return origin;
		await delay(50);
	}
	throw new Error("PHP did not start: " + log);
}

test("the project API reads current JSON, validates it, and serves it without caching", { timeout: 10000 }, async t => {
	const parent = await realpath(tmpdir());
	const root = await mkdtemp(join(parent, "personal-projects-test-"));
	try {
		for (const file of files) await cp(join(project, file), join(root, file));
		await t.test("requests through PHP", async t => {
			const origin = await startPhp(root, t);
			const catalog = join(root, "unclecheah/content/projects.json");
			const cv = JSON.parse(await readFile(join(root, "unclecheah/content/cv.json"), "utf8"));
			assert.deepEqual(await (await fetch(origin + "/api/cv.php")).json(), cv);

			const request = options => fetch(origin + "/api/projects.php", options);
			const entries = JSON.parse(await readFile(catalog, "utf8"));
			const initial = await request();
			assert.equal(initial.status, 200);
			assert.equal(initial.headers.get("cache-control"), "no-store");
			assert.deepEqual(await initial.json(), entries.map(({ title, description, imageSrc = null, href = null }) =>
				({ title, description, imageSrc, href })));

			const draft = { title: "A new project", description: "New runtime content." };
			const illustrated = {
				...draft, imageSrc: "uploads/projects/diagram.webp", href: "https://example.org/projects"
			};
			await writeFile(catalog, JSON.stringify([illustrated, draft]));
			const updated = await request();
			assert.equal(updated.status, 200);
			assert.deepEqual(await updated.json(), [illustrated, { ...draft, imageSrc: null, href: null }]);

			await writeFile(catalog, "[]");
			assert.deepEqual(await (await request()).json(), []);
			const post = await request({ method: "POST" });
			assert.equal(post.status, 405);
			assert.equal(post.headers.get("allow"), "GET");

			for (const invalid of ["[", "{}", JSON.stringify([{ ...draft, imageSrc: "../content/cv.json" }])]) {
				await writeFile(catalog, invalid);
				const error = await request();
				assert.equal(error.status, 500);
				assert.deepEqual(await error.json(), { error: "Projects are temporarily unavailable." });
			}
		});
	} finally {
		const target = await realpath(root);
		assert.equal(dirname(target), parent);
		assert.match(basename(target), /^personal-projects-test-[a-z0-9]+$/i);
		await rm(target, { recursive: true });
	}
});
