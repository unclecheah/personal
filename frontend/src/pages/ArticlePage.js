import $ from "jquery";
import { editPostPath, editorActions, editorLink } from "../components/BlogEditorActions.js";

const postDateFormat = new Intl.DateTimeFormat("en-US", {
	timeZone: "Asia/Singapore",
	day: "2-digit",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23"
});

export class ArticlePage {
	constructor(post) {
		this.post = post;
	}

	render() {
		if (!this.post) return this.createNotFound();

		return $("<article>", {
			class: "article-page",
			"aria-labelledby": "article-title",
			"data-page-title": this.post.title
		}).append(
			this.createBackLink(),
			this.createHeader(),
			this.createMedia(),
			this.createBody(),
			this.createBackLink("Back to all notes")
		)[0];
	}

	createHeader() {
		return $("<header>", { class: "article-page__header" }).append(
			$("<p>", { class: "article-page__category", text: this.createLabel() }),
			$("<div>", { class: "article-page__title" }).append(
				$("<h1>", { id: "article-title", text: this.post.title }),
				editorActions(editorLink("Edit post", editPostPath(this.post.slug)))
			),
			this.createDates(),
			$("<p>", { class: "article-page__excerpt", text: this.post.excerpt }),
			this.createTags()
		);
	}

	createDates() {
		const created = this.createDate("Created", this.post.createdAt);
		const updated = this.createDate("Updated", this.post.updatedAt);
		if (!created && !updated) return null;
		return $("<p>", { class: "article-page__dates" }).append(created, updated);
	}

	createDate(label, value) {
		if (typeof value !== "string") return null;
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return null;
		const { day, month, year, hour, minute, second } = Object.fromEntries(
			postDateFormat.formatToParts(date).map(part => [part.type, part.value])
		);
		const text = `${day} ${month} ${year} ${hour}:${minute}:${second}`;
		return $("<span>").append(
			`${label}: `,
			$("<time>", { datetime: value, text })
		);
	}

	createLabel() {
		return this.post.isSample
			? `${this.post.category} · Sample article`
			: this.post.category;
	}

	createTags() {
		if (!this.post.tags?.length) return null;
		const $tags = $("<ul>", { class: "article-page__tags", "aria-label": "Topics" });
		for (const tag of this.post.tags) {
			$tags.append($("<li>", { text: tag }));
		}
		return $tags;
	}

	createMedia() {
		const $media = $("<div>", { class: "article-page__media", "aria-hidden": "true" });
		if (this.post.imageSrc) {
			const baseUrl = import.meta.env?.BASE_URL ?? "/";
			return $media.append($("<img>", {
				src: `${baseUrl}${this.post.imageSrc}`,
				alt: ""
			}).attr({ width: 960, height: 540 }));
		}

		return $media.addClass("article-page__media--placeholder").append($("<i>", {
			class: `bi bi-${this.post.icon || "journal-text"}`
		}));
	}

	createBody() {
		const $body = $("<div>", { class: "article-page__body" });
		for (const block of this.post.content ?? []) {
			$body.append(this.createBlock(block));
		}
		return $body;
	}

	createBlock(block) {
		if (typeof block === "string") return $("<p>", { text: block });
		switch (block.type) {
			case "paragraph": return $("<p>", { text: block.text });
			case "heading": return $("<h2>", { text: block.text });
			case "image": return this.createFigure(block);
			case "code": return $("<pre>", { class: "article-page__code", tabindex: 0, "aria-label": "Code block" })
				.append($("<code>", { text: block.text }));
			case "quote": return $("<blockquote>", { class: "article-page__quote", text: block.text });
			default: throw new Error("Unknown article block.");
		}
	}

	createFigure(block) {
		const baseUrl = import.meta.env?.BASE_URL ?? "/";
		const $image = $("<img>", {
			src: `${baseUrl}${block.imageSrc}`,
			alt: block.alt,
			loading: "lazy"
		}).attr({ width: block.width, height: block.height });
		const $figure = $("<figure>", { class: "article-page__figure" }).append($image);
		if (block.caption) $figure.append($("<figcaption>", { text: block.caption }));
		return $figure;
	}

	createBackLink(label = "All notes") {
		return $("<a>", {
			class: "article-page__back",
			href: "#/blog",
			text: `← ${label}`
		});
	}

	createNotFound() {
		return $("<section>", {
			class: "content-page article-not-found",
			"aria-labelledby": "article-not-found-title",
			"data-page-title": "Article not found"
		}).append(
			$("<p>", { class: "page-intro__eyebrow", text: "From the blog" }),
			$("<h1>", { id: "article-not-found-title", text: "That note isn't here." }),
			$("<p>", { text: "It may have moved, or the address may be incomplete." }),
			this.createBackLink()
		)[0];
	}
}
