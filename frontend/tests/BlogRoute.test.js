import test, { after } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { SiteConfig } from "../src/config/SiteConfig.js";
import { BlogService } from "../src/services/BlogService.js";

const project = { title: "Sample project", description: "A project description" };
const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { AppController } = await import("../src/app/AppController.js");
after(() => dom.window.close());

const summary = {
	slug: "paper-arrow",
	title: "Teaching rotation with a paper arrow",
	excerpt: "A classroom exercise.",
	category: "Teaching",
	tags: ["Computer Graphics"],
	imageSrc: null,
	publishedAt: "2020-02-01T00:00:00Z"
};

async function startBlog(t, hash, fetchBlog) {
	dom.reconfigure({ url: `http://localhost/#${hash}` });
	const app = new AppController({
		root: document.getElementById("app"),
		config: SiteConfig,
		blogService: new BlogService(fetchBlog),
		projectsService: { getProjects: async () => [project] }
	});
	t.after(() => app.router.stop());
	await app.start();
	return app;
}

test("homepage previews and the blog listing use the API order", async t => {
	const older = { ...summary, slug: "older-note", title: "Older note" };
	const app = await startBlog(t, "/", async (url, options) => {
		assert.equal(url, "/api/blog.php");
		assert.equal(options.cache, "no-store");
		return Response.json([summary, older]);
	});
	assert.equal(document.querySelector(".blog-preview h3 a").getAttribute("href"), "#/blog/paper-arrow");
	dom.reconfigure({ url: "http://localhost/#/blog" });
	await app.router.renderCurrent();
	assert.deepEqual([...document.querySelectorAll(".blog-post-card h3")].map(el => el.textContent),
		[summary.title, older.title]);
});

test("article renders blocks in order with accessible inline media and plain text", async t => {
	const paragraph = "Alice: <b>Ready?</b>\nBob: Yes.\n\nAlice: Let’s go.";
	const code = '\nif (a < b) {\n\tconsole.log("<em>Hello</em>");\n\n}\n';
	const quote = "First line.\n\nA second line with <strong>literal text</strong>.";
	const image = {
		type: "image", imageSrc: "uploads/blog/fixtures/paper-arrow.png",
		alt: "Two arrows on graph paper.", caption: "The arrow before and after rotation.", width: 640, height: 400
	};
	await startBlog(t, "/blog/paper-arrow", async url => {
		assert.equal(url, "/api/blog.php?slug=paper-arrow");
		return Response.json({
			...summary,
			content: [
				{ type: "paragraph", text: paragraph }, image,
				{ type: "heading", text: "Describe the move" }, { type: "code", text: code },
				{ type: "quote", text: quote },
				{ type: "paragraph", text: "Last paragraph" }
			]
		});
	});
	assert.ok(document.querySelector(".article-page__media--placeholder"));
	const body = document.querySelector(".article-page__body");
	assert.deepEqual([...body.children].map(element => element.tagName), ["P", "FIGURE", "H2", "PRE", "BLOCKQUOTE", "P"]);
	assert.equal(body.firstElementChild.textContent, paragraph);
	assert.equal(body.querySelector("b"), null);
	assert.equal(body.querySelector("img").getAttribute("alt"), image.alt);
	assert.equal(body.querySelector("img").getAttribute("src"), `/${image.imageSrc}`);
	assert.equal(body.querySelector("img").getAttribute("width"), "640");
	assert.equal(body.querySelector("figcaption").textContent, image.caption);
	const pre = body.querySelector("pre");
	assert.equal(pre.tabIndex, 0);
	assert.equal(pre.querySelector("code").textContent, code);
	assert.equal(pre.querySelector("em"), null);
	assert.equal(body.querySelector("blockquote").textContent, quote);
	assert.equal(body.querySelector("blockquote strong"), null);
});

test("article displays creation and update times in Singapore time", async t => {
	const createdAt = "2026-08-03T16:05:09Z";
	const updatedAt = "2026-09-06T09:07:03Z";
	await startBlog(t, "/blog/paper-arrow", async () => Response.json({ ...summary, createdAt, updatedAt, content: [] }));
	const dates = document.querySelector(".article-page__dates");
	assert.equal(dates.previousElementSibling.querySelector("h1").textContent, summary.title);
	assert.deepEqual([...dates.children].map(item => item.textContent), [
		"Created: 04 Aug 2026 00:05:09",
		"Updated: 06 Sep 2026 17:07:03"
	]);
	assert.deepEqual([...dates.querySelectorAll("time")].map(item => item.getAttribute("datetime")), [createdAt, updatedAt]);
});

test("a 404 shows the article not found state", async t => {
	await startBlog(t, "/blog/missing-post", async () => new Response(null, { status: 404 }));
	assert.ok(document.querySelector(".article-not-found"));
});

test("an empty blog shows the listing empty state", async t => {
	await startBlog(t, "/blog", async () => Response.json([]));
	assert.match(document.querySelector("main").textContent, /No posts yet/);
});

test("an API outage leaves the homepage available and shows a route error for the blog", async t => {
	const app = await startBlog(t, "/", async () => new Response(null, { status: 500 }));
	assert.ok(document.querySelector(".home-hero"));
	assert.equal(document.querySelector(".project-card__title").textContent, project.title);
	assert.match(document.querySelector(".home-section__empty").textContent, /temporarily unavailable/);
	dom.reconfigure({ url: "http://localhost/#/blog" });
	await app.router.renderCurrent();
	assert.match(document.querySelector('main [role="alert"]').textContent, /could not be loaded/);
});
