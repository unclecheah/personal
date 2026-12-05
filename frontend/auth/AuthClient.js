export class AuthRequestError extends Error {
	constructor(code, message) {
		super(message);
		this.code = code;
	}
}

export default class AuthClient {
	#csrfToken;

	constructor(basePath = "/api/auth") {
		this.basePath = basePath;
	}

	async getSession() {
		return this.#rememberSession(await this.#request("session"));
	}

	async login(username, password) {
		return this.#rememberSession(await this.#request("login", {
			method: "POST",
			body: JSON.stringify({ username, password })
		}));
	}

	async logout() {
		await this.#request("logout", { method: "POST" });
		this.#csrfToken = undefined;
	}

	async checkSample() {
		return this.#request("sample");
	}

	#rememberSession(state) {
		this.#csrfToken = state.csrfToken;
		return state;
	}

	#request(endpoint, options) {
		return this.requestJson(`${this.basePath}/${endpoint}.php`, options);
	}

	async requestJson(path, options = {}) {
		const headers = { Accept: "application/json" };
		if (options.body) {
			headers["Content-Type"] = "application/json";
		}
		if (options.method === "POST" && this.#csrfToken) {
			headers["X-CSRF-Token"] = this.#csrfToken;
		}

		const response = await fetch(path, {
			...options,
			headers,
			credentials: "same-origin",
			cache: "no-store"
		});
		if (response.status === 204) {
			return;
		}

		const json = await response.json();
		if (!response.ok) {
			throw new AuthRequestError(json.error?.code, json.error?.message ?? "The request failed.");
		}
		return json;
	}
}
