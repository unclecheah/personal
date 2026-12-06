import $ from "jquery";
import { PageIntro } from "../components/PageIntro.js";
import { InfoCard } from "../components/InfoCard.js";
import { CvEntry } from "../components/CvEntry.js";

export class CvPage {
	constructor(config) {
		this.config = config;
	}

	render() {
		const $page = $("<section>", { class: "content-page cv-page", "aria-labelledby": "cv-title" }).append(
			this.createIntro(),
			this.createSectionLinks(),
			this.createSections()
		);
		$page.on("click", ".cv-page__section-links a", event => this.jumpToSection(event));
		return $page[0];
	}

	createIntro() {
		const intro = new PageIntro(this.config).render();
		intro.querySelector("h1").id = "cv-title";
		return intro;
	}

	createSections() {
		const hasSectionLinks = this.config.sections.some(section => section.id);
		const $list = $("<div>", { class: hasSectionLinks ? "cv-page__sections" : "content-page__list" });
		for (const section of this.config.sections) {
			$list.append(this.createSection(section));
		}
		return $list;
	}

	createSection(section) {
		if (!section.entries) {
			const card = new InfoCard(section, "info-card--wide").render();
			if (section.id) {
				this.labelSection(card, card.querySelector("h2"), section.id);
			}
			return card;
		}

		const $heading = $("<h2>", { class: "cv-section__title", text: section.title });
		const $entries = $("<ul>", { class: "cv-section__entries", role: "list" });
		for (const entry of section.entries) $entries.append(new CvEntry(entry).render());
		const $section = $("<section>", { class: "cv-section" }).append($heading, $entries);
		this.labelSection($section[0], $heading[0], section.id);
		return $section[0];
	}

	labelSection(section, heading, id) {
		heading.id = `cv-section-${id}`;
		heading.tabIndex = -1;
		section.setAttribute("aria-labelledby", heading.id);
	}

	createSectionLinks() {
		const sections = this.config.sections.filter(section => section.id);
		if (!sections.length) return null;
		const $links = $("<ul>", { class: "cv-page__section-links", role: "list" });
		for (const section of sections) {
			const href = `#/cv?section=${encodeURIComponent(section.id)}`;
			$links.append($("<li>").append($("<a>", { href, text: section.title })));
		}
		return $("<nav>", { "aria-label": "CV sections" }).append($links);
	}

	jumpToSection(event) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.button ?? 0) !== 0) return;
		event.preventDefault();
		const hash = event.currentTarget.hash;
		if (window.location.hash !== hash) window.history.pushState(null, "", hash);
		CvPage.focusLinkedSection(event.delegateTarget);
	}

	static focusLinkedSection(page) {
		const [, query] = window.location.hash.split("?", 2);
		const id = new URLSearchParams(query).get("section");
		if (!id) return;
		const heading = page.ownerDocument.getElementById(`cv-section-${id}`);
		if (!heading || !page.contains(heading)) return;
		heading.focus({ preventScroll: true });
		heading.scrollIntoView({ block: "start" });
	}
}
