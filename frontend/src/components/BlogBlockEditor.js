import $ from "jquery";
import { editorField, editorSelect } from "./BlogEditorField.js";

const BLOCK_LABELS = { paragraph: "Paragraph", heading: "Heading", image: "Image", code: "Code", quote: "Quote" };

export class BlogBlockEditor {
	constructor(media) {
		this.media = media;
		this.list = $("<div>", { class: "blog-editor__blocks" })[0];
	}

	render(content) {
		const $buttons = $("<div>", { class: "blog-editor-actions" });
		for (const [type, name] of Object.entries(BLOCK_LABELS)) {
			$buttons.append(this.button(`Add ${name.toLowerCase()}`, () => {
				this.addBlock({ type }).querySelector("textarea, select, input").focus();
			}));
		}
		for (const block of content) this.addBlock(block);
		return $("<section>", { class: "blog-editor__body", "aria-labelledby": "editor-body-title" }).append(
			$("<h2>", { id: "editor-body-title", text: "Post body" }),
			this.list,
			$buttons
		);
	}

	addBlock(block) {
		const $block = $("<fieldset>", { class: "blog-editor__block", "data-type": block.type });
		const $controls = $("<div>", { class: "blog-editor-actions" }).append(
			this.button("Move up", () => this.move($block[0], -1)).attr("data-move-up", ""),
			this.button("Move down", () => this.move($block[0], 1)).attr("data-move-down", ""),
			this.button("Remove", event => this.remove($block[0], event.currentTarget))
		);
		$block.append(
			$("<legend>", { text: BLOCK_LABELS[block.type] }),
			this.blockFields(block),
			$controls
		);
		this.list.append($block[0]);
		this.updatePositions();
		return $block[0];
	}

	blockFields(block) {
		if (block.type !== "image") {
			const isCode = block.type === "code";
			const $text = $("<textarea>", { name: "blockText", rows: block.type === "heading" ? 2 : 4 })
				.val(block.text ?? "");
			if (isCode) $text.attr("spellcheck", "false");
			return editorField(isCode || block.type === "quote" ? BLOCK_LABELS[block.type] : "Text", $text);
		}
		return [
			editorField("Image file", editorSelect("mediaId", this.media, block.mediaId, "Choose an image")),
			editorField("Alt text", $("<input>", { name: "alt", value: block.alt ?? "" })),
			editorField("Caption", $("<input>", { name: "caption", value: block.caption ?? "" }))
		];
	}

	button(label, action) {
		return $("<button>", { class: "site-action", type: "button", text: label }).on("click", action);
	}

	move(block, direction) {
		if (direction < 0 && block.previousElementSibling) this.list.insertBefore(block, block.previousElementSibling);
		if (direction > 0 && block.nextElementSibling) block.nextElementSibling.after(block);
		this.updatePositions();
		block.querySelector("textarea, select, input").focus();
	}

	remove(block, trigger) {
		const neighbor = block.nextElementSibling ?? block.previousElementSibling;
		const addButton = this.list.nextElementSibling.querySelector("button");
		const restoreFocus = trigger === document.activeElement;
		block.remove();
		this.updatePositions();
		if (restoreFocus) (neighbor?.querySelector("textarea, select, input") ?? addButton).focus();
	}

	updatePositions() {
		for (const [index, block] of Array.from(this.list.children).entries()) {
			block.querySelector("legend").textContent = `${BLOCK_LABELS[block.dataset.type]} ${index + 1}`;
			block.querySelector("[data-move-up]").disabled = !block.previousElementSibling;
			block.querySelector("[data-move-down]").disabled = !block.nextElementSibling;
		}
	}

	values() {
		return Array.from(this.list.children, block => {
			const type = block.dataset.type;
			if (type !== "image") return { type, text: block.querySelector('[name="blockText"]').value };
			return {
				type,
				mediaId: Number(block.querySelector('[name="mediaId"]').value),
				alt: block.querySelector('[name="alt"]').value,
				caption: block.querySelector('[name="caption"]').value || null
			};
		});
	}
}
