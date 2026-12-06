import $ from "jquery";
import { ProjectCard } from "./ProjectCard.js";

export class ProjectLinks {
	constructor(projects = [], { headingLevel = 3 } = {}) {
		this.projects = projects;
		this.headingLevel = headingLevel;
	}

	render() {
		if (!this.projects?.length) {
			return $("<p>", {
				class: "project-links__message",
				text: this.projects === null ? "Projects are temporarily unavailable." : "More projects to come."
			})[0];
		}

		const $cards = $("<div>", { class: "project-links" });

		for (const project of this.projects) {
			$cards.append(new ProjectCard(project, { headingLevel: this.headingLevel }).render());
		}

		return $cards[0];
	}
}
