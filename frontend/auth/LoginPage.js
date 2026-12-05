import { AuthRequestError } from "./AuthClient.js";
import { mountSignInForm } from "./SignInForm.js";

export default class LoginPage {
	constructor(root, client, overlay) {
		this.document = root.ownerDocument;
		this.client = client;
		this.overlay = overlay;
		this.panel = root.querySelector("[data-auth-panel]");
		this.title = root.querySelector("#auth-title");
		this.form = mountSignInForm(root.querySelector("[data-auth-form-slot]"));
		this.account = root.querySelector("[data-auth-account]");
		this.name = root.querySelector("[data-auth-name]");
		this.sample = root.querySelector("[data-auth-sample]");
		this.logout = root.querySelector("[data-auth-logout]");
		this.retry = root.querySelector("[data-auth-retry]");
		this.feedback = root.querySelector("[data-auth-feedback]");
		this.progress = root.querySelector("[data-auth-progress]");
		this.submit = this.form.querySelector("[type=submit]");
		this.password = this.form.elements.password;
		this.username = this.form.elements.username;
		this.busy = false;
		this.ready = false;
	}

	async start() {
		this.form.addEventListener("submit", event => {
			event.preventDefault();
			if (this.ready) {
				void this.signIn();
			}
		});
		this.form.addEventListener("input", () => this.showFeedback(""));
		this.sample.addEventListener("click", () => this.checkSample());
		this.logout.addEventListener("click", () => this.signOut());
		this.retry.addEventListener("click", () => this.refreshSession());
		await this.refreshSession();
	}

	async refreshSession() {
		await this.waitFor("Checking session…", async () => {
			this.ready = false;
			this.retry.hidden = false;
			this.renderSession(await this.client.getSession());
		});
	}

	async signIn() {
		await this.waitFor("Signing in…", async () => {
			try {
				this.renderSession(await this.client.login(this.username.value, this.password.value));
				this.title.focus();
			} finally {
				this.password.value = "";
			}
		});
	}

	async signOut() {
		await this.waitFor("Signing out…", async () => {
			await this.client.logout();
			this.renderGuest();
			this.retry.hidden = false;
			this.renderSession(await this.client.getSession());
			this.username.focus();
		});
	}

	async checkSample() {
		await this.waitFor("Checking access…", async () => {
			const result = await this.client.checkSample();
			this.showFeedback(result.message, "success");
		});
	}

	renderSession(state) {
		this.document.documentElement.dataset.authTheme = state.ui.theme;
		this.retry.hidden = true;
		if (!state.authenticated) {
			this.renderGuest();
			this.ready = true;
			return;
		}

		this.ready = true;
		this.title.textContent = "Signed in";
		this.title.tabIndex = -1;
		this.name.textContent = state.user.displayName;
		this.sample.hidden = !state.ui.sampleEnabled;
		this.form.hidden = true;
		this.account.hidden = false;
	}

	renderGuest() {
		this.ready = false;
		this.title.textContent = "Sign in";
		this.form.hidden = false;
		this.account.hidden = true;
		this.name.textContent = "";
	}

	showFeedback(message, tone = "") {
		this.feedback.dataset.tone = tone;
		this.feedback.textContent = message;
	}

	async waitFor(message, action) {
		if (this.busy) {
			return;
		}
		this.setBusy(true, message);
		this.showFeedback("");
		try {
			await this.overlay.start();
			await action();
		} catch (error) {
			await this.handleError(error);
		} finally {
			try {
				await this.overlay.stop();
			} finally {
				this.setBusy(false);
			}
		}
	}

	async handleError(error) {
		if (error instanceof AuthRequestError && ["invalid_csrf", "sign_in_required"].includes(error.code)) {
			this.renderGuest();
			this.retry.hidden = false;
			try {
				this.renderSession(await this.client.getSession());
			} catch {
				this.showFeedback("The session could not be checked. Please try again.", "error");
				return;
			}
		}

		const message = error instanceof AuthRequestError ? error.message : "Could not reach the sign-in service. Please try again.";
		this.showFeedback(message, "error");
	}

	setBusy(busy, message = "") {
		this.busy = busy;
		this.panel.setAttribute("aria-busy", String(busy));
		this.progress.textContent = message;
		this.submit.disabled = busy || !this.ready;
		this.sample.disabled = busy;
		this.logout.disabled = busy;
		this.retry.disabled = busy;
	}
}
