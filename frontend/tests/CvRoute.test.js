import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { SiteConfig } from "../src/config/SiteConfig.js";
import { CvService } from "../src/services/CvService.js";

const cvFile = new URL("../../unclecheah/content/cv.json", import.meta.url);
const cv = JSON.parse(await readFile(cvFile, "utf8"));
const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/#/cv" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

async function startCv(t, fetchCv) {
	dom.reconfigure({ url: "http://localhost/#/cv" });
	const app = new AppController({
		root: document.getElementById("app"),
		config: SiteConfig,
		cvService: new CvService(fetchCv)
	});
	t.after(() => app.router.stop());
	await app.start();
	return app;
}

test("the CV route fetches current content each time it opens", async t => {
	let content = cv;
	const app = await startCv(t, async (url, options) => {
		assert.equal(url, "/api/cv.php");
		assert.equal(options.cache, "no-store");
		return Response.json(content);
	});
	assert.equal(document.querySelector("main h1").textContent, cv.title);
	assert.deepEqual([...document.querySelectorAll("main h2")].map(el => el.textContent),
		cv.sections.map(section => section.title));
	const rows = [...document.querySelectorAll(".cv-page .info-card--wide")];
	assert.deepEqual(rows.map(row => row.querySelector(".info-card__body p").textContent),
		cv.sections.map(section => section.description));
	assert.deepEqual(rows.map(row => [...row.querySelectorAll(".info-card__body li")].map(item => item.textContent)),
		cv.sections.map(section => section.points ?? []));

	content = { ...cv, title: "Updated CV title" };
	dom.reconfigure({ url: "http://localhost/#/about" });
	await app.router.renderCurrent();
	dom.reconfigure({ url: "http://localhost/#/cv" });
	await app.router.renderCurrent();
	assert.equal(document.querySelector("main h1").textContent, content.title);
});

test("the CV route shows the page error when the endpoint fails", async t => {
	await startCv(t, async () => new Response(null, { status: 500 }));
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});

test("the CV route rejects invalid section data", async t => {
	const section = { title: "Current work", description: "Teaching", points: "Not an array" };
	await startCv(t, async () => Response.json({ ...cv, sections: [section] }));
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});
