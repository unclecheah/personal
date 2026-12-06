import $ from "jquery";
import { PageIntro } from "../components/PageIntro.js";
import { ProjectLinks } from "../components/ProjectLinks.js";

export class ProjectsPage {
	constructor(config, projects) {
		this.config = config;
		this.projects = projects;
	}

	render() {
		const intro = new PageIntro(this.config).render();
		intro.querySelector("h1").id = "projects-title";
		return $("<section>", { class: "content-page projects-page", "aria-labelledby": "projects-title" }).append(
			intro,
			new ProjectLinks(this.projects, { headingLevel: 2 }).render()
		)[0];
	}
}
