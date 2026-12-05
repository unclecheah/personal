export class BlogEditorService {
	constructor(client, onAccessError) {
		this.client = client;
		this.onAccessError = onAccessError;
	}

	getPosts() {
		return this.request("posts.php");
	}

	getForm(slug) {
		const query = slug === null ? "" : "?" + new URLSearchParams({ slug });
		return this.request("post.php" + query);
	}

	save(post) {
		return this.request("save.php", { method: "POST", body: JSON.stringify(post) });
	}

	async request(endpoint, options) {
		try {
			return await this.client.requestJson("/api/blog-editor/" + endpoint, options);
		} catch (error) {
			if (["sign_in_required", "permission_denied", "invalid_csrf"].includes(error.code)) {
				await this.onAccessError();
			}
			throw error;
		}
	}
}
