export class CvService {
	constructor(fetchCv = (url, options) => fetch(url, options)) {
		this.fetchCv = fetchCv;
	}

	async getCv() {
		const response = await this.fetchCv("/api/cv.php", { cache: "no-store" });
		if (!response.ok) {
			throw new Error(`Could not load CV content (HTTP ${response.status}).`);
		}

		const cv = await response.json();
		if (!this.isValidCv(cv)) {
			throw new Error("Invalid CV content.");
		}
		return cv;
	}

	isValidCv(cv) {
		return typeof cv?.eyebrow === "string"
			&& typeof cv.title === "string"
			&& typeof cv.intro === "string"
			&& Array.isArray(cv.sections)
			&& cv.sections.every(section => this.isValidSection(section));
	}

	isValidSection(section) {
		return typeof section?.title === "string"
			&& typeof section.description === "string"
			&& (section.subtitle === undefined || typeof section.subtitle === "string")
			&& (section.points === undefined || this.isTextList(section.points));
	}

	isTextList(items) {
		return Array.isArray(items) && items.every(item => typeof item === "string");
	}
}
