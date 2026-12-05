import $ from "jquery";
import { NEW_POST_PATH, editPostPath, editorLink, postStatus } from "../components/BlogEditorActions.js";

export class ManageBlogPage {
	constructor(posts) {
		this.posts = posts;
	}

	render() {
		return $("<section>", { class: "content-page blog-editor", "data-page-title": "Manage posts" })
			.append(
				$("<header>", { class: "blog-intro" }).append(
					$("<h1>", { text: "Manage posts" }),
					editorLink("New post", NEW_POST_PATH, true)
				),
				this.createList()
			)[0];
	}

	createList() {
		if (!this.posts.length) return $("<p>", { text: "No posts yet." });
		const $list = $("<ul>", { class: "blog-editor__posts" });
		for (const post of this.posts) {
			const $title = $("<div>").append(
				$("<h2>", { text: post.title }),
				$("<p>", { text: postStatus(post) })
			);
			const $edit = editorLink("Edit", editPostPath(post.slug)).attr("aria-label", `Edit ${post.title}`);
			$list.append($("<li>").append($title, $edit));
		}
		return $list;
	}
}
