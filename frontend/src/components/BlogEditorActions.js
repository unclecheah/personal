import $ from "jquery";

export const BLOG_EDITOR_PATH = "/editor/blog";
export const NEW_POST_PATH = `${BLOG_EDITOR_PATH}/new`;
export const editPostPath = slug => `${BLOG_EDITOR_PATH}/edit/${encodeURIComponent(slug)}`;

export function editorLink(label, path, primary = false) {
	return $("<a>", {
		class: primary ? "site-action site-action--primary" : "site-action",
		href: `#${path}`,
		text: label
	});
}

export function editorActions(...actions) {
	return $("<div>", { class: "blog-editor-actions", "data-blog-editor-actions": "", hidden: true }).append(actions);
}

export function postStatus(post) {
	if (post.scheduled) return "Scheduled";
	return post.status === "published" ? "Published" : "Draft";
}
