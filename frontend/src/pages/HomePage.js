import $ from "jquery";
import { HomeHero } from "../components/HomeHero.js";
import { BlogPreviewList } from "../components/BlogPreviewList.js";
import { ProjectLinks } from "../components/ProjectLinks.js";

export class HomePage {
	constructor(config, posts = [], projects = []) {
		this.hero = new HomeHero(config);
		this.blog = new BlogPreviewList(posts, config.blog.previewCount);
		this.projects = new ProjectLinks(projects?.slice(0, config.projects.previewCount) ?? null);
	}

	render() {
		return $("<div>", { class: "home-page" }).append(
			this.hero.render(),
			this.createSections()
		)[0];
	}

	createSections() {
		return $("<div>", { class: "home-page__sections" })
			.append(this.blog.render(), this.createProjectPreview());
	}

	createProjectPreview() {
		return $("<section>", { class: "home-section", "aria-labelledby": "project-preview-title" }).append(
			$("<h2>", { class: "home-section__title", id: "project-preview-title", text: "My little corner of the web" }),
			this.projects.render(),
			$("<a>", { class: "site-action home-section__action", href: "#/projects", text: "View all projects" })
		);
	}
}
