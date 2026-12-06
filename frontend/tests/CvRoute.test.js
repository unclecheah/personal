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
let scrolledTo;
window.HTMLElement.prototype.scrollIntoView = function (options) {
	scrolledTo = { heading: this, block: options.block };
};

const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

async function startCv(t, fetchCv, hash = "#/cv") {
	scrolledTo = null;
	dom.reconfigure({ url: `http://localhost/${hash}` });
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
	for (const section of cv.sections.filter(section => section.entries)) {
		const entries = document.getElementById(`cv-section-${section.id}`).parentElement.querySelectorAll(".cv-entry");
		assert.deepEqual([...entries].map(row => row.querySelector("h3").textContent), section.entries.map(entry => entry.title));
		assert.deepEqual([...entries].map(row => row.querySelector(".cv-entry__dates")?.textContent), section.entries.map(entry => entry.dates));
	}
	assert.match(document.querySelector("#cv-section-certifications").parentElement.textContent, /Expired Dec 2025/);

	content = { ...cv, title: "Updated CV title" };
	dom.reconfigure({ url: "http://localhost/#/about" });
	await app.router.renderCurrent();
	dom.reconfigure({ url: "http://localhost/#/cv" });
	await app.router.renderCurrent();
	assert.equal(document.querySelector("main h1").textContent, content.title);
});

test("CV section links update the URL and focus the heading without refetching the page", async t => {
	let requests = 0;
	await startCv(t, async () => {
		requests++;
		return Response.json(cv);
	});
	const nav = document.querySelector('[aria-label="CV sections"]');
	assert.deepEqual([...nav.querySelectorAll("a")].map(link => link.textContent), cv.sections.map(section => section.title));
	const heading = document.getElementById("cv-section-experience");
	nav.querySelector('a[href="#/cv?section=experience"]').click();
	assert.equal(window.location.hash, "#/cv?section=experience");
	assert.equal(document.activeElement, heading);
	assert.deepEqual(scrolledTo, { heading, block: "start" });
	assert.equal(requests, 1);
});

test("a direct CV section URL focuses the requested heading after loading", async t => {
	await startCv(t, async () => Response.json(cv), "#/cv?section=publications");
	const heading = document.getElementById("cv-section-publications");
	assert.equal(document.activeElement, heading);
	assert.deepEqual(scrolledTo, { heading, block: "start" });
});

test("the CV route still accepts sections in the older summary format", async t => {
	const section = { title: "Current work", description: "Teaching", points: ["Course design"] };
	await startCv(t, async () => Response.json({ ...cv, sections: [section] }));
	const card = document.querySelector(".info-card--wide");
	assert.equal(card.querySelector("h2").textContent, section.title);
	assert.equal(card.querySelector(".info-card__body p").textContent, section.description);
	assert.equal(card.querySelector(".info-card__list li").textContent, section.points[0]);
});

test("the CV route shows the page error when the endpoint fails", async t => {
	await startCv(t, async () => new Response(null, { status: 500 }));
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});

test("the CV route rejects invalid section data", async t => {
	const section = { id: "experience", title: "Experience", entries: [{ title: "Lecturer", dates: 2023 }] };
	await startCv(t, async () => Response.json({ ...cv, sections: [section] }));
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});
