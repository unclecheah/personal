export function mountSignInForm(slot) {
	slot.innerHTML = `
		<form method="post" data-auth-form>
			<div class="auth-field">
				<input id="auth-username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder=" " minlength="3" maxlength="50" required>
				<label for="auth-username">Username</label>
			</div>
			<div class="auth-field">
				<input id="auth-password" name="password" type="password" autocomplete="current-password" placeholder=" " maxlength="1024" required>
				<label for="auth-password">Password</label>
			</div>
			<button class="auth-primary" type="submit" disabled>Sign in</button>
		</form>`;
	return slot.firstElementChild;
}
