import assert from "node:assert/strict";
import test, { after } from "node:test";
import { JSDOM } from "jsdom";
import { SiteConfig } from "../src/config/SiteConfig.js";

const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = window.document;
let scrolledTo;
window.HTMLElement.prototype.scrollIntoView = function (options) {
	scrolledTo = { element: this, block: options.block };
};
const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

async function start(t, hash, getPosts = async () => []) {
	scrolledTo = null;
	dom.reconfigure({ url: `http://localhost/${hash}` });
	const app = new AppController({
		root: document.getElementById("app"),
		config: SiteConfig,
		blogService: { getPosts },
		authClient: { getSession: async () => ({ authenticated: false, permissions: [] }) }
	});
	t.after(() => app.router.stop());
	await app.start();
}

function assertProjectsLocation() {
	const section = document.querySelector("main .home-page #projects");
	assert.ok(section);
	assert.equal(document.activeElement, section);
	assert.deepEqual(scrolledTo, { element: section, block: "start" });
	assert.equal(document.title, `Projects · ${SiteConfig.siteName}`);
	assert.equal(document.querySelector('.site-header__link[href="#projects"]').getAttribute("aria-current"), "location");
	assert.deepEqual([...section.querySelectorAll(".project-card")].map(card => card.getAttribute("href")),
		SiteConfig.projects.map(project => project.href));
}

for (const [page, hash] of [["Home", "#/"], ["About", "#/about"]]) {
	test(`the Projects header link lands on the project cards from ${page}`, { timeout: 2000 }, async t => {
		await start(t, hash);
		const focused = new Promise(resolve => document.addEventListener("focusin", resolve, { once: true }));
		document.querySelector('.site-header__link[href="#projects"]').click();
		await focused;
		assert.equal(window.location.hash, "#projects");
		assertProjectsLocation();
	});
}

test("a direct Projects link opens the cards when blog previews are unavailable", async t => {
	await start(t, "#projects", async () => { throw new Error("Blog unavailable"); });
	assertProjectsLocation();
});
