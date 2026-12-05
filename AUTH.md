# Authentication

The personal site builds its sign-in dialog with the rest of the frontend. The reusable frontend component calls a PHP auth package that owns sessions, permissions, and the auth tables.

## 1. Package and installation boundary

Each site has its own role settings, PHP sessions, and auth tables. The tables can share a database with that site's other tables. Signing in on one subdomain applies only to that site.

| Path | Responsibility |
| --- | --- |
| `frontend/src/components/auth/` | Reusable frontend source. `AuthClient.js` handles the API and CSRF token. `SignInDialog.js`, `SignInForm.js`, and the Sass partials provide the dialog, form, and themes. The folder includes the loading overlay. |
| `frontend/public/images/uc-marble-sm.png` | The personal site's shared logo. `SiteConfig.logoUrl` supplies its URL to the site header and sign-in dialog. |
| `frontend/src/app/SiteAccount.js` | Wires the dialog and account button to the site's header, session startup, and blog editor permissions. |
| `public_html/api/auth/` | Thin PHP entry points for session state, login, logout, and the protected sample. |
| `unclecheah/backend/auth/bootstrap.php` | Loads site config and wires PDO, session settings, and the auth classes. |
| `unclecheah/backend/auth/src/` | `Installation.php` selects a site's config and dependencies. `AuthService.php` handles sign-in and permission checks. `AuthSession.php` stores identity and CSRF state through `SessionMgr`. `Passwords.php`, `UserRepository.php`, and `LoginLimiter.php` handle password policy, account rows, and throttling. `JsonApi.php` and `HttpError.php` define HTTP responses. |
| `unclecheah/backend/auth/vendor/session/sessionMgr.php` | Unchanged copy of the existing session class. |
| `unclecheah/backend/auth/config/` | Config templates and installation-specific `auth.php` and `database.php`. |
| `unclecheah/backend/auth/database/001_create_auth_tables.sql` | Creates the InnoDB account and rate-limit tables for MySQL or MariaDB. |
| `unclecheah/backend/auth/bin/create-user.php` | Private CLI command that creates an active account using a password read from standard input. |
| `unclecheah/backend/auth/tests/` | Repeatable HTTP tests and disposable-database fixtures. |
| `unclecheah/backend/auth/var/sessions/` | Private, writable PHP session storage for an installation with its own private root. |

For each installation, the assigned document root takes the place of `public_html/`. The private PHP files, credentials, and session data live under `unclecheah/` outside all document roots. If multiple document roots share one `unclecheah/`, keep a single copy of the PHP code and put each site's config and session directory under `unclecheah/backend/auth/instances/<site-id>/`. Set `AUTH_SITE` to that site ID in its PHP environment and when running its CLI commands. Give each site a distinct cookie name, session directory, and auth database. The public PHP entry points use the sibling `unclecheah/` path. If the host assigns a nested document root, adapt that fixed path for the installation. This keeps the package inside the two-directory deployment layout.

The blog editor uses the PHP permission guard. Its frontend calls editor endpoints through the same `AuthClient` instance that manages the user's session.

## 2. Reuse `cubeOverlay` and `SessionMgr`

### `cubeOverlay`

The dialog mounts `CubeOverlay` inside the browser's modal layer. The Sass scopes the spinner to the auth overlay and honors reduced motion.

The dialog disables duplicate submissions, exposes a text status for assistive technology, and pairs `start()` with `stop()` in `finally`. It uses the non-blocking overlay so the close button and Escape stay available.

### `SessionMgr`

Use `sessionMgr.php` unchanged. The auth bootstrap supplies the cookie name, private save path, and options before starting a session. The class already starts sessions, regenerates IDs, and destroys sessions and their cookies. The auth layer owns user identity, expiration, and permission checks. It uses PHP’s cookie-based session start and keeps the demonstration `session/index.php` outside the package. [PHP session configuration](https://www.php.net/manual/en/session.configuration.php)

The host currently runs PHP **8.1.34**, which supports the `mixed` type used by `SessionMgr`. Local PHP **8.2.12** passed linting of the class and reports PDO MySQL and Argon2id support. Host extension availability and the configured session save path still need verification. PHP 8.1 upstream security support ended on **31 December 2025**. Before putting a password-protected endpoint on the public host, use a supported version such as PHP 8.4 if the host offers it, or confirm that the host provides security backports for its PHP 8.1 build. Match the local and hosted PHP versions when practical. [PHP `mixed` type](https://www.php.net/manual/en/language.types.mixed.php) · [Unsupported PHP branches](https://www.php.net/eol.php) · [Supported PHP branches](https://www.php.net/supported-versions.php)

## 3. Runtime configuration and sign-in dialog

Keep the following settings in the same private, site-specific `auth.php` file. `database.php` holds the PDO DSN and credentials. Keep both installation files and session data out of version control. Ship examples with safe defaults.

| Setting | Default and use |
| --- | --- |
| `theme` | `dark` by default. Also supports `light`. A refresh applies the current value without a Vite rebuild. |
| `rememberMe` | `false`. A later release can implement a revocable persistent sign-in. |
| `forgotPasswd` | `false`. A later release can implement a password reset flow. |
| `signUp` | `false`. A later release can enable registration and account activation together. |
| `permissions` | Map role keys to named permissions. The reusable example grants `auth.sample.view` to `admin`. Define application permissions in each site's private config. |
| `passwordAlgorithm` | `argon2id` by default. Choose `bcrypt` if Argon2id is unavailable. Choose the same policy in local and hosted environments. |
| `session` | Site-specific alphanumeric cookie name. The idle timeout is 30 minutes and the absolute timeout is 8 hours. `allowLocalHttp` applies only to PHP's development server when the request comes from loopback. |
| `loginLimits` | 5 attempts per username and 50 per client address in a 15-minute window. Set `key` to 64 hex characters unique to this installation. |
| `enableSample` | `false`. The HTTP smoke test enables this setting in its disposable installation to check a protected endpoint. |

The session endpoint publishes the theme and feature flags. Keep `rememberMe`, `forgotPasswd`, and `signUp` set to `false` in this release. PHP keeps the role map, credentials, and private settings on the server. After sign-in, it returns the current user's effective permissions for UI hints and makes the access decision on protected requests.

For the personal site's blog editor, add `blog.posts.edit` to the intended roles in the active private `auth.php`. The site header uses the session permissions to show editing actions in place. See [blog editor setup and checks](MAP.md#blog-editor-setup-and-checks) for the private writer connection.

The dialog uses the supplied logo and floating labels for focus, filled values, and autofill. A reserved error area holds feedback, including longer messages on narrow screens.

## 4. Database design

Use InnoDB and UTC timestamps. The earlier `uncleche_auth.sql` is a reference for account fields. The package ships its own empty schema so every site provisions its own users.

| Table | Fields and constraints |
| --- | --- |
| `auth_users` | Unsigned numeric `id`, unique canonical `username`, `display_name`, optional unique normalized `email`, `password_hash VARCHAR(255)`, `role_key`, `status`, `created_at`, `updated_at`, and nullable `last_login_at`. Milestone one uses `active` and `disabled` accounts. Store role keys as strings so sites can define their own roles in `auth.php`. |
| `auth_login_limits` | `scope` (`username` or `address`), a keyed digest `bucket_key`, `attempt_count`, and UTC `expires_at`. Use a primary key on `(scope, bucket_key)` and an expiry index. Increment counters atomically and remove expired rows so concurrent requests share a limit and old buckets can be cleaned up. |

Usernames are trimmed and lowercased. They use 3–50 ASCII characters, start with a letter or digit, and may also contain periods, underscores, and hyphens. The same normalization applies when creating an account, signing in, and tracking attempts. The limiter uses separate username and address counters, takes the address from the web server, and counts well-formed login attempts with a valid CSRF token, including successful attempts. It periodically removes expired buckets in batches. Unknown usernames, wrong passwords, and disabled accounts receive the same credential error. [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

## 5. API and request flow

Use same-origin requests under `/api/auth/` and send `Cache-Control: no-store` on auth responses. Accept JSON bodies for POST requests with data. Return errors under `error` with a stable `code` and a short `message`. Use `400` for invalid input, `403` for invalid CSRF tokens or insufficient permission with distinct error codes, `405` for a wrong method with an `Allow` header, and a generic `500` for server errors.

| Request | Contract |
| --- | --- |
| `GET /api/auth/session.php` | `200` with `authenticated`, `user` (`null` for a guest, otherwise string `id`, `username`, and `displayName`), `permissions`, `csrfToken`, and `ui` containing the theme, feature flags, and `sampleEnabled`. Establishes a guest session when needed for CSRF protection. |
| `POST /api/auth/login.php` | JSON with `username` and `password`, plus `X-CSRF-Token`. On success, `200` with the same shape as the session endpoint and a fresh CSRF token. On failure, `401` for invalid credentials or `429` with `Retry-After` for a throttled request. |
| `GET /api/auth/sample.php` | When enabled, PHP checks `auth.sample.view`. Returns `401` for a guest, `403` for a signed-in user without permission, and `200` with a small sample response when allowed. Returns `404` when the sample is disabled. |
| `POST /api/auth/logout.php` | Requires `X-CSRF-Token`. Returns `204` with an empty body after destroying the session and expiring the cookie. A later session check establishes a fresh guest session. |

1. The private CLI command reads a password supplied by a masked terminal prompt and passes it to `password_hash()`. Use at least 15 characters. The maximum is 1,024 bytes with Argon2id or 72 bytes with bcrypt. PHP generates the salt and stores the resulting hash in `auth_users`. [PHP password hashing manual](https://www.php.net/manual/en/function.password-hash.php)
2. The page requests the current session. PHP starts a cookie-only session in strict mode and sends a random CSRF token from that session. The session cookie has no `Domain` attribute, uses `Path=/`, is `HttpOnly` and `SameSite=Lax`, and is `Secure` on HTTPS. Use an explicit local HTTP setting for loopback development. [PHP session configuration](https://www.php.net/manual/en/session.configuration.php)
3. The form sends the credentials with the CSRF token in `X-CSRF-Token`. PHP checks the token, checks the rate limits, and verifies the password with `password_verify()`. After successful verification, call `password_needs_rehash()` and update the stored hash if the policy changed. [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) · [PHP rehash manual](https://www.php.net/manual/en/function.password-needs-rehash.php)
4. On success, PHP regenerates the session ID and rotates the CSRF token. The session holds the user ID and timing information. On a protected request, the PHP guard checks server-side idle and absolute expiry, loads the current account, and resolves permissions from the configured role. Account disabling and permission edits take effect on the next protected request. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
5. Sign-out is a CSRF-checked POST. PHP removes the server-side session and expires the corresponding cookie without requiring the database. The next protected request gets `401`.

## 6. Install, port, and rerun the tests

### Set up a local installation

1. Import `unclecheah/backend/auth/database/001_create_auth_tables.sql` into the site's MySQL or MariaDB database once. For example, select the database in phpMyAdmin and use **Import**. The CLI and API use PHP's PDO MySQL extension.
2. From the repository root in PowerShell, set up the default instance.

	```powershell
	Copy-Item 'unclecheah/backend/auth/config/auth.example.php' 'unclecheah/backend/auth/config/auth.php'
	Copy-Item 'unclecheah/backend/auth/config/database.example.php' 'unclecheah/backend/auth/config/database.php'
	New-Item -ItemType Directory -Force 'unclecheah/backend/auth/var/sessions'
	php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
	```

3. Copy the generated hex value into `loginLimits.key` in `auth.php`. Set `session.allowLocalHttp` to `true` for local PHP development. Fill in the DSN, username, and password in `database.php`. For an existing installation, edit the existing files in place.
4. Create a test administrator from PowerShell 7. The command accepts an optional email after the display name. To try the permission check with less access, repeat with the role `member` and a different username.

	```powershell
	Read-Host -Prompt 'Test account password' -MaskInput |
		php unclecheah/backend/auth/bin/create-user.php test-admin admin 'Test Admin'

	or

	& {
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $authSecret = Read-Host -Prompt 'Test account password' -AsSecureString
    ([System.Net.NetworkCredential]::new('', $authSecret)).Password |
        php unclecheah/backend/auth/bin/create-user.php test-admin admin 'Test Admin'
    }
	```

	On Bash, use `read -rs auth_password`, pipe it with `printf '%s\n' "$auth_password" | php unclecheah/backend/auth/bin/create-user.php test-admin admin 'Test Admin'`, then `unset auth_password`.

5. Start PHP from the repository root. Use one browser origin for the whole sign-in flow.

	```powershell
	php -S 127.0.0.1:8000 -t public_html
	```

6. In another terminal, run `npm --prefix frontend ci` on first setup and `npm --prefix frontend run dev` to start the site. Open the URL Vite prints and select **Sign in** in the header. The Vite proxy forwards the auth requests to PHP.

### Deploy the site with auth

```powershell
npm --prefix frontend run build
```

Upload the contents of `frontend/dist/` to the assigned document root and deploy the PHP endpoints under its `api/auth/` path. Upload the private package under the sibling `unclecheah/backend/auth/` directory, using the config examples for a new installation. Create the private session directory on the host and give PHP write access. Set `session.allowLocalHttp` to `false`, use HTTPS, and keep `enableSample` off for normal deployment. Check sibling file access and any `open_basedir` restrictions. A theme or permission change takes effect through the private config.

If an earlier release deployed the demo, remove its generated public `auth/` folder during the upgrade. Use the site's header to sign in after deploying. See [the shared-host steps](MAP.md#deploy-to-the-shared-host) for the rest of the site files.

The runtime database account needs to read `auth_users`, update its password hash and last-login fields, and read and maintain `auth_login_limits`. Use separate database credentials for running migrations and the CLI account creation command when the host supports that separation.

### Reuse auth in another site

1. Copy `frontend/src/components/auth/` into the site's frontend. Add jQuery for the overlay, and load `auth/sign-in-dialog` from the site's Sass entry with `@use`.
2. Create one `AuthClient` and call `getSession()` at startup to get the theme, session state, and CSRF token. Give `SignInDialog` an async callback that calls `client.login(username, password)` and updates the site from the returned session. Pass an optional `{ logoUrl }` as the second argument to display the site's logo. Mount `SignInDialog.dialog` in the page, call `open()` from the site's sign-in button, and call `client.logout()` and refresh the session when the user signs out. `frontend/src/app/SiteAccount.js` shows the wiring for this site.
3. Copy `public_html/api/auth/` and the private `unclecheah/backend/auth/` package. Set the public entry points' private path for the target host if its directory layout differs. Create the private config and sessions directory, import the auth migration, and define the target site's roles and permissions. Use `requirePermission()` to enforce them in PHP.

### Rerun the HTTP smoke test

Create a disposable database whose name begins with `auth_test_` and import the same migration. The test starts its own PHP server on loopback, provisions unique admin and member accounts through the CLI, and removes those accounts and its temporary config and session directory afterward. It can reuse the same disposable database. Set `AUTH_TEST_PASSWORD` if the database account has a password.

```powershell
$env:AUTH_TEST_DSN = 'mysql:host=127.0.0.1;port=3306;dbname=auth_test_personal;charset=utf8mb4'
$env:AUTH_TEST_USER = 'your_local_test_user'
node --test unclecheah/backend/auth/tests/auth_http_smoke.mjs
```

| Smoke check | Expected result |
| --- | --- |
| Open the session endpoint as a guest, then request the sample | Guest state with a CSRF token, followed by `401` from the sample. |
| Sign in with an incorrect password or omit the CSRF header | Generic `401` for incorrect credentials, `403` for a missing or invalid token. |
| Sign in as the `admin`, refresh, then request the sample | The session ID and CSRF token rotate on login. Refresh returns the same signed-in identity. The sample returns `200`. |
| Sign in as the `member` and request the sample | The sample returns `403` with the insufficient-permission code. |
| Reach the test-configured username and address limits | Both return `429` with `Retry-After`. |
| Sign out and request the sample again | Logout returns `204`, the previous session is invalidated, and the sample returns `401`. |
| Change the theme and member permission in `auth.php` | The session endpoint reports the new theme and PHP immediately applies the changed permission to the signed-in account. |

The HTTP test was run locally on PHP 8.2.12 and MariaDB 13.0.2. Run `npm --prefix frontend test` to check the sign-in dialog and its integration with the site. For a manual UI check, open the site, select **Sign in**, try a wrong password, then sign in, refresh, and sign out. Check that Escape dismisses the dialog and that the header and blog editing actions follow the session.
