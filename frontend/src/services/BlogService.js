const endpoint = "/api/blog.php";

export class BlogService {
	constructor(fetchBlog = (url, options) => fetch(url, options)) {
		this.fetchBlog = fetchBlog;
	}

	async getPosts() {
		const response = await this.fetchBlog(endpoint, { cache: "no-store" });
		const posts = await this.readResponse(response);
		if (!Array.isArray(posts) || !posts.every(post => this.isSummary(post))) {
			throw new Error("Invalid blog listing.");
		}
		return posts;
	}

	async getPost(slug) {
		const query = new URLSearchParams({ slug });
		const response = await this.fetchBlog(`${endpoint}?${query}`, { cache: "no-store" });
		if (response.status === 404) return null;
		const post = await this.readResponse(response);
		if (!this.isSummary(post) || !Array.isArray(post.content)) {
			throw new Error("Invalid blog post.");
		}
		return post;
	}

	async readResponse(response) {
		if (!response.ok) {
			throw new Error(`Could not load blog content (HTTP ${response.status}).`);
		}
		return await response.json();
	}

	isSummary(post) {
		return typeof post?.slug === "string"
			&& typeof post.title === "string"
			&& typeof post.excerpt === "string"
			&& typeof post.category === "string"
			&& Array.isArray(post.tags)
			&& post.tags.every(tag => typeof tag === "string")
			&& (post.imageSrc === null || typeof post.imageSrc === "string");
	}
}
