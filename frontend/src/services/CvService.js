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
			&& cv.sections.every(section => this.isValidSection(section))
			&& this.hasUniqueSectionIds(cv.sections);
	}

	isValidSection(section) {
		if (typeof section?.title !== "string") return false;
		if (section.id !== undefined && (typeof section.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(section.id))) return false;
		if (section.entries !== undefined) {
			return Boolean(section.id) && Array.isArray(section.entries) && section.entries.every(entry => this.isValidEntry(entry));
		}
		return typeof section.description === "string"
			&& (section.subtitle === undefined || typeof section.subtitle === "string")
			&& this.hasValidPoints(section.points);
	}

	isValidEntry(entry) {
		return typeof entry?.title === "string"
			&& [entry.organization, entry.dates, entry.description].every(field => field === undefined || typeof field === "string")
			&& this.hasValidPoints(entry.points);
	}

	hasValidPoints(points) {
		return points === undefined || (Array.isArray(points) && points.every(point => typeof point === "string"));
	}

	hasUniqueSectionIds(sections) {
		const ids = sections.map(section => section.id).filter(Boolean);
		return ids.length === new Set(ids).size;
	}
}
