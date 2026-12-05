import $ from "jquery";

export class SiteHeader {
	constructor(config) {
		this.config = config;
		this.element = null;
	}

	render() {
		this.element = $("<header>", { class: "site-header" })
			.append(this.createBrand(), this.createNavigation(), this.createAccount())[0];
		return this.element;
	}

	createBrand() {
		const logo = this.config.logoUrl
			? $("<img>", { class: "site-header__logo", src: this.config.logoUrl, alt: "" }).attr({ width: 76, height: 76 })
			: null;
		return $("<a>", {
			class: "site-header__brand",
			href: "#/",
			"data-route": "/"
		}).append(
			logo,
			$("<span>", { text: this.config.siteName })
		);
	}

	createNavigation() {
		const $list = $("<ul>", { class: "site-header__links" });

		for (const item of this.config.navigation) {
			$list.append(this.createNavItem(item));
		}

		return $("<nav>", { class: "site-header__nav", "aria-label": "Main navigation" })
			.append($list);
	}

	createAccount() {
		this.accountButton = $("<button>", { class: "site-action", type: "button" })[0];
		this.accountStatus = $("<span>", { class: "site-header__account-status", role: "status" })[0];
		this.setSignedIn(false);
		return $("<div>", { class: "site-header__account" }).append(this.accountButton, this.accountStatus);
	}

	setSignedIn(signedIn) {
		this.accountButton.textContent = signedIn ? "Sign out" : "Sign in";
		if (signedIn) this.accountButton.removeAttribute("aria-haspopup");
		else this.accountButton.setAttribute("aria-haspopup", "dialog");
	}

	createNavItem(item) {
		const $label = $(item.href ? "<a>" : "<span>", {
			class: "site-header__link",
			text: item.label
		});

		if (item.href) {
			$label.attr({ href: item.href, "data-route": item.route });
		} else {
			$label.attr("aria-disabled", "true");
		}

		return $("<li>").append($label);
	}

	setActive(path, current = "page") {
		if (!this.element) return;
		for (const link of this.element.querySelectorAll("[data-route]")) {
			if (link.dataset.route === path) {
				link.setAttribute("aria-current", current);
			} else {
				link.removeAttribute("aria-current");
			}
		}
	}
}
