import test from "node:test";
import assert from "node:assert/strict";

const origin = process.env.BLOG_API_TEST_URL ?? "http://127.0.0.1:8000";
const slug = "teaching-rotation-with-a-paper-arrow";

async function request(query = "", options) {
	const response = await fetch(new URL(`/api/blog.php${query}`, origin), {
		signal: AbortSignal.timeout(5000),
		...options
	});
	assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
	return { response, data: await response.json() };
}

test("list returns only published summaries, newest first", async () => {
	const { response, data } = await request();
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "no-store");
	assert.deepEqual(data.map(post => post.slug), [slug, "an-older-note"]);
	assert.deepEqual(data[0].tags, ["Computer Graphics"]);
	assert.equal(data[0].publishedAt, "2020-02-01T00:00:00Z");
	assert.equal(data[1].imageSrc, null);
	assert.equal(Object.hasOwn(data[0], "content"), false);
});

test("detail returns article blocks and resolves inline media in order", async () => {
	const { response, data } = await request(`?slug=${slug}`);
	assert.equal(response.status, 200);
	assert.equal(data.category, "Teaching");
	assert.equal(data.imageSrc, "uploads/blog/fixtures/paper-arrow.png");
	assert.deepEqual(data.content.map(block => block.type), ["paragraph", "image", "heading", "paragraph"]);
	const { mediaId, ...image } = data.content[1];
	assert.ok(Number.isInteger(mediaId) && mediaId > 0);
	assert.deepEqual(image, {
		type: "image",
		alt: "Two arrows on graph paper.",
		caption: "The same arrow before and after a 90° turn.",
		imageSrc: data.imageSrc,
		width: 640,
		height: 400
	});
});

test("drafts, future posts, and unknown slugs are not found", async () => {
	for (const hidden of ["a-private-draft", "a-future-post", "unknown-post"]) {
		const { response, data } = await request(`?slug=${hidden}`);
		assert.equal(response.status, 404);
		assert.deepEqual(data, { error: "Post not found." });
	}
});

test("invalid slugs and write requests return JSON errors", async () => {
	for (const query of ["?slug=", "?slug[]=example", "?slug=Not-A-Slug"]) {
		const { response } = await request(query);
		assert.equal(response.status, 400);
	}
	const { response } = await request("", { method: "POST" });
	assert.equal(response.status, 405);
	assert.equal(response.headers.get("allow"), "GET");
});
