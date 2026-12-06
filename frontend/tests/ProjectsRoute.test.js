import assert from "node:assert/strict";
import test, { after } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { SiteConfig } from "../src/config/SiteConfig.js";
import { ProjectsService } from "../src/services/ProjectsService.js";

const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = window.document;
const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

const projects = [
	{ title: "Choir", description: "Music and scores.", href: "https://example.org/choir", imageSrc: "images/choir.png" },
	{ title: "Photos", description: "A photo gallery.", href: "https://example.org/photos" },
	{ title: "A small tool", description: "An experiment still in progress." }
];

async function start(t, hash, fetchProjects = async () => Response.json(projects)) {
	dom.reconfigure({ url: `http://localhost/${hash}` });
	const app = new AppController({
		root: document.getElementById("app"),
		config: SiteConfig,
		blogService: { getPosts: async () => [{ title: "Blog preview", excerpt: "A note", category: "Notes" }] },
		projectsService: new ProjectsService(fetchProjects),
		authClient: { getSession: async () => ({ authenticated: false, permissions: [] }) }
	});
	t.after(() => app.router.stop());
	await app.start();
	return app;
}

function cardTitles(selector) {
	return [...document.querySelectorAll(`${selector} .project-card__title`)].map(heading => heading.textContent);
}

async function openProjects(link) {
	assert.equal(link.getAttribute("href"), "#/projects");
	link.click();
	for (let attempt = 0; attempt < 100 && !document.querySelector(".projects-page"); attempt++) {
		await delay(10);
	}
	assert.equal(window.location.hash, "#/projects");
	assert.equal(document.querySelector(".projects-page h1")?.textContent, "Projects");
	assert.equal(document.querySelector('[data-route="/projects"]').getAttribute("aria-current"), "page");
	assert.equal(document.title, `Projects · ${SiteConfig.siteName}`);
	assert.deepEqual(cardTitles(".projects-page"), projects.map(project => project.title));
}

test("Home previews the first two projects and links to the full list", async t => {
	await start(t, "#/");
	assert.deepEqual(cardTitles(".home-page"), ["Choir", "Photos"]);
	await openProjects(document.querySelector(".home-section__action"));
});

test("the header Projects link opens the dedicated listing from About", async t => {
	await start(t, "#/about");
	await openProjects(document.querySelector('.site-header__link[data-route="/projects"]'));
});

test("both Projects URLs load the current catalog from PHP", async t => {
	let catalog = projects;
	let requests = 0;
	const app = await start(t, "#projects", async (url, options) => {
		assert.equal(url, "/api/projects.php");
		assert.equal(options.cache, "no-store");
		requests++;
		return Response.json(catalog);
	});
	assert.deepEqual(cardTitles(".projects-page"), projects.map(project => project.title));
	assert.equal(document.querySelectorAll(".projects-page a.project-card").length, 2);
	assert.equal(document.querySelectorAll(".projects-page article.project-card").length, 1);
	assert.equal(document.querySelector(".projects-page img").getAttribute("src"), "/images/choir.png");

	catalog = [{ title: "New project", description: "An updated catalog." }];
	dom.reconfigure({ url: "http://localhost/#/projects" });
	await app.router.renderCurrent();
	assert.deepEqual(cardTitles(".projects-page"), ["New project"]);
	assert.equal(requests, 2);
});

test("the Projects page has an empty state", async t => {
	await start(t, "#/projects", async () => Response.json([]));
	assert.match(document.querySelector(".projects-page").textContent, /More projects to come/);
});

test("a projects API error leaves the homepage blog previews available", async t => {
	const app = await start(t, "#/", async () => new Response(null, { status: 500 }));
	assert.equal(document.querySelector(".blog-preview h3").textContent, "Blog preview");
	assert.match(document.querySelector(".project-links__message").textContent, /temporarily unavailable/);
	dom.reconfigure({ url: "http://localhost/#/projects" });
	await app.router.renderCurrent();
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});
