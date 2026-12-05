import $ from "jquery";
import { BLOG_EDITOR_PATH, editPostPath, editorLink, postStatus } from "../components/BlogEditorActions.js";
import { BlogBlockEditor } from "../components/BlogBlockEditor.js";
import { editorField, editorSelect } from "../components/BlogEditorField.js";

export class EditBlogPage {
	constructor({ post, categories, media }, service) {
		this.post = post;
		this.categories = categories;
		this.media = media;
		this.service = service;
		this.blocks = new BlogBlockEditor(media);
	}

	render() {
		const title = this.post ? "Edit post" : "New post";
		return $("<section>", { class: "content-page blog-editor", "data-page-title": title }).append(
			$("<header>", { class: "blog-intro" }).append(
				$("<h1>", { text: title }),
				editorLink("Manage posts", BLOG_EDITOR_PATH)
			),
			this.createForm()
		)[0];
	}

	createForm() {
		this.status = $("<p>", { class: "blog-editor__status" });
		this.actions = $("<div>", { class: "blog-editor-actions" });
		this.feedback = $("<p>", { class: "blog-editor__feedback", role: "status" });
		this.fields = $("<fieldset>", { class: "blog-editor__fields", "aria-label": "Post settings and content" }).append(
			this.status,
			this.createPostFields(),
			this.blocks.render(this.post?.content ?? []),
			this.actions
		);
		this.form = $("<form>", { class: "blog-editor__form" }).append(this.fields, this.feedback);
		if (!this.categories.length) {
			this.feedback.text("Add a category to the blog database before saving a post.");
			this.fields.prop("disabled", true);
		}
		this.form.on("submit", event => {
			event.preventDefault();
			const action = event.originalEvent?.submitter?.value ?? this.actions.find("button").first().val();
			void this.save(action);
		});
		this.renderActions();
		return this.form;
	}

	createPostFields() {
		const post = this.post;
		return [
			editorField("Title", $("<input>", { name: "title", required: true, maxlength: 255, value: post?.title ?? "" })),
			editorField("Slug", $("<input>", {
				name: "slug", required: true, maxlength: 160, pattern: "[a-z0-9]+(?:-[a-z0-9]+)*",
				placeholder: "a-post-title", readonly: Boolean(post), value: post?.slug ?? ""
			})),
			editorField("Excerpt", $("<textarea>", { name: "excerpt", rows: 3 }).val(post?.excerpt ?? "")),
			editorField("Category", editorSelect("categoryId", this.categories, post?.categoryId, "Choose a category")),
			editorField("Cover image", editorSelect("coverMediaId", this.media, post?.coverMediaId, "No cover image", false)),
		];
	}

	renderActions() {
		this.actions.empty();
		this.status.text(this.post ? postStatus(this.post) : "");
		if (this.post?.status !== "published") {
			this.actions.append(this.submitButton("Save draft", "save", true));
		}
		if (this.post) {
			const published = this.post.status === "published";
			const label = this.post.scheduled ? "Save scheduled post" : published ? "Publish changes" : "Publish";
			this.actions.append(this.submitButton(label, "publish", published));
			if (published) {
				const $unpublish = $("<button>", { type: "button", value: "unpublish", class: "site-action", text: "Unpublish" });
				$unpublish.on("click", () => { void this.unpublish(); });
				this.actions.append($unpublish);
			}
			if (published && !this.post.scheduled) this.actions.append(editorLink("View post", `/blog/${this.post.slug}`));
		}
	}

	submitButton(label, action, primary) {
		return $("<button>", {
			type: "submit", value: action, text: label,
			class: primary ? "site-action site-action--primary" : "site-action"
		});
	}

	readPost(action) {
		const { elements } = this.form[0];
		return {
			action,
			slug: elements.slug.value,
			title: elements.title.value,
			excerpt: elements.excerpt.value,
			categoryId: Number(elements.categoryId.value),
			coverMediaId: Number(elements.coverMediaId.value) || null,
			content: this.blocks.values(),
			revision: this.post?.revision ?? null
		};
	}

	async save(action) {
		const publishing = action === "publish" && !this.post?.scheduled;
		await this.writePost(this.readPost(action), {
			pending: publishing ? "Publishing…" : "Saving…",
			success: publishing ? "Post published." : "Post saved.",
			failure: "Could not save the post. Try again."
		});
	}

	async unpublish() {
		const { slug, revision } = this.post;
		await this.writePost({ action: "unpublish", slug, revision }, {
			pending: "Unpublishing…",
			success: "Post moved to Draft.",
			failure: "Could not unpublish the post. Try again."
		});
	}

	async writePost(data, messages) {
		if (this.fields.prop("disabled")) return;
		this.fields.prop("disabled", true);
		this.feedback.text(messages.pending);
		try {
			const post = await this.service.save(data);
			if (!this.form[0].isConnected) return;
			if (!this.post) {
				window.location.replace(`#${editPostPath(post.slug)}`);
				return;
			}
			this.post = post;
			this.renderActions();
			this.feedback.text(messages.success);
		} catch (error) {
			this.feedback.text(error.code ? error.message : messages.failure);
		} finally {
			this.fields.prop("disabled", false);
		}
	}
}
