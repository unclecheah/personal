export class ProjectsService {
	constructor(fetchProjects = (url, options) => fetch(url, options)) {
		this.fetchProjects = fetchProjects;
	}

	async getProjects() {
		const response = await this.fetchProjects("/api/projects.php", { cache: "no-store" });
		if (!response.ok) {
			throw new Error(`Could not load projects (HTTP ${response.status}).`);
		}
		const projects = await response.json();
		if (!Array.isArray(projects) || !projects.every(project => this.isValidProject(project))) {
			throw new Error("Invalid project content.");
		}
		return projects;
	}

	isValidProject(project) {
		return typeof project?.title === "string"
			&& typeof project.description === "string"
			&& (project.imageSrc == null || typeof project.imageSrc === "string")
			&& (project.href == null || typeof project.href === "string");
	}
}
