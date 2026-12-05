import { AuthRequestError } from "../../auth/AuthClient.js";
import { mountSignInForm } from "../../auth/SignInForm.js";
import { CubeOverlay } from "../../auth/vendor/cubeOverlay/cubeOverlay.js";

const logoUrl = new URL("../../auth/public/uc-marble-sm.png", import.meta.url).href;

export class SignInDialog {
	constructor(signIn) {
		this.signIn = signIn;
		this.dialog = document.createElement("dialog");
		this.dialog.className = "sign-in-dialog";
		this.dialog.setAttribute("aria-labelledby", "auth-title");
		this.dialog.innerHTML = `
			<div class="sign-in-dialog__panel">
				<button class="sign-in-dialog__close" type="button" aria-label="Close sign-in">×</button>
				<header class="auth-header">
					<img class="auth-logo" alt="" width="50" height="50">
					<h2 id="auth-title">Sign in</h2>
				</header>
				<div data-auth-form-slot></div>
				<p class="auth-feedback" data-tone="error" role="status"></p>
				<p class="auth-sr-only" data-auth-progress role="status"></p>
			</div>`;
		this.dialog.querySelector("img").src = logoUrl;
		this.panel = this.dialog.firstElementChild;
		this.overlay = new CubeOverlay(this.panel);
		this.form = mountSignInForm(this.dialog.querySelector("[data-auth-form-slot]"));
		this.username = this.form.elements.username;
		this.password = this.form.elements.password;
		this.submit = this.form.querySelector("[type=submit]");
		this.feedback = this.dialog.querySelector(".auth-feedback");
		this.progress = this.dialog.querySelector("[data-auth-progress]");
		this.setBusy(false);
		this.bindEvents();
	}

	bindEvents() {
		this.dialog.querySelector(".sign-in-dialog__close").addEventListener("click", () => this.dialog.close());
		this.dialog.addEventListener("close", () => {
			if (!this.dialog.open) this.password.value = "";
		});
		this.form.addEventListener("input", () => { this.feedback.textContent = ""; });
		this.form.addEventListener("submit", event => {
			event.preventDefault();
			void this.submitForm();
		});
	}

	open() {
		if (this.dialog.open) return;
		this.feedback.textContent = "";
		this.dialog.showModal();
		this.username.focus();
	}

	setTheme(theme) {
		this.dialog.dataset.authTheme = theme;
	}

	async submitForm() {
		if (this.submit.disabled) return;
		const username = this.username.value;
		const password = this.password.value;
		this.setBusy(true);
		this.feedback.textContent = "";
		try {
			await this.overlay.start({ blocking: false });
			await this.signIn(username, password);
			this.form.reset();
			if (this.dialog.open) this.dialog.close();
		} catch (error) {
			this.feedback.textContent = error instanceof AuthRequestError
				? error.message
				: "Could not reach the sign-in service. Please try again.";
		} finally {
			this.password.value = "";
			await this.overlay.stop();
			this.setBusy(false);
			if (this.dialog.open && this.feedback.textContent) this.password.focus();
		}
	}

	setBusy(busy) {
		this.form.setAttribute("aria-busy", String(busy));
		this.submit.disabled = busy;
		this.progress.textContent = busy ? "Signing in…" : "";
	}
}
