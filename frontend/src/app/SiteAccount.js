import { AuthRequestError } from "../components/auth/AuthClient.js";
import { SignInDialog } from "../components/auth/SignInDialog.js";

const EDIT_PERMISSION = "blog.posts.edit";

export class SiteAccount {
	constructor(client, logoUrl) {
		this.client = client;
		this.logoUrl = logoUrl;
		this.state = null;
	}

	start(header, onChange) {
		this.header = header;
		this.onChange = onChange;
		this.dialog = new SignInDialog((username, password) => this.signIn(username, password), { logoUrl: this.logoUrl });
		header.element.after(this.dialog.dialog);
		header.accountButton.addEventListener("click", () => {
			if (this.state?.authenticated) void this.signOut();
			else {
				header.accountStatus.textContent = "";
				this.dialog.open();
			}
		});
		this.ready = this.refresh(false).catch(() => {});
	}

	get canEditBlog() {
		return Boolean(this.state?.authenticated && this.state.permissions.includes(EDIT_PERMISSION));
	}

	showSession(state, notify = true) {
		const previouslyAllowed = this.canEditBlog;
		const wasSignedIn = Boolean(this.state?.authenticated);
		this.state = state;
		const signedIn = Boolean(state?.authenticated);
		this.header.setSignedIn(signedIn);
		if (state?.ui?.theme) this.dialog.setTheme(state.ui.theme);
		if (notify && (previouslyAllowed !== this.canEditBlog || wasSignedIn !== signedIn)) this.onChange();
	}

	async refresh(notify = true) {
		try {
			this.showSession(await this.client.getSession(), notify);
		} catch (error) {
			this.showSession(null, notify);
			throw error;
		}
	}

	async signIn(username, password) {
		await this.ready;
		if (!this.state) await this.refresh();
		if (this.state.authenticated) return;
		try {
			this.showSession(await this.client.login(username, password));
		} catch (error) {
			if (error.code === "invalid_csrf") await this.refresh();
			throw error;
		}
	}

	async signOut() {
		const { accountButton, accountStatus } = this.header;
		accountButton.disabled = true;
		accountStatus.textContent = "";
		try {
			await this.client.logout();
			this.showSession(null);
			this.ready = this.refresh().catch(() => {});
		} catch (error) {
			if (error.code === "invalid_csrf") {
				this.ready = this.refresh().catch(() => {});
				await this.ready;
			}
			accountStatus.textContent = error instanceof AuthRequestError ? error.message : "Could not sign out. Try again.";
		} finally {
			accountButton.disabled = false;
		}
	}
}
