import $ from "jquery";

export class CvEntry {
	constructor(entry) {
		this.entry = entry;
	}

	render() {
		return $("<li>", { class: "cv-entry" }).append(this.createHeader(), this.createDetails())[0];
	}

	createHeader() {
		const { title, organization, dates } = this.entry;
		return $("<header>", { class: "cv-entry__header" }).append(
			$("<div>").append(
				$("<h3>", { text: title }),
				organization ? $("<p>", { class: "cv-entry__organization", text: organization }) : null
			),
			dates ? $("<p>", { class: "cv-entry__dates", text: dates }) : null
		);
	}

	createDetails() {
		const { description, points } = this.entry;
		if (!description && !points?.length) return null;
		return $("<div>", { class: "cv-entry__details" }).append(
			description ? $("<p>", { text: description }) : null,
			points?.length ? this.createPoints(points) : null
		);
	}

	createPoints(points) {
		const $list = $("<ul>", { class: "cv-entry__points" });
		for (const point of points) $list.append($("<li>", { text: point }));
		return $list;
	}
}
