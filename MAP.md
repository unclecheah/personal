# Personal website map

The site introduces Andrew Cheah, presents his CV and interests, and links to the CD Choir and photo gallery websites. It currently runs in the browser as a Vite app. JavaScript classes build the pages with jQuery, Sass provides the styles, and Bootstrap Icons supplies the icons.

The CV, blog, and Projects pages load their content from PHP. The CV and project catalog come from editable JSON files. The blog API reads published posts from MySQL or MariaDB. The sign-in dialog is part of the main frontend build, and the frontend and PHP API share the same public origin in production.

## Shared-host directory structure

These are the two top-level folders deployed for the main site. `public_html/` is the document root assigned by the host. `unclecheah/` sits alongside it and holds the site’s PHP code and editable content.

```text
public_html/
├── index.html                   From frontend/dist/
├── assets/                      From frontend/dist/
├── images/                      From frontend/dist/
├── api/
│   ├── cv.php
│   ├── projects.php
│   ├── blog.php
│   ├── auth/                    Session, sign-in, and sign-out
│   └── blog-editor/             Protected post reads and writes
└── uploads/
    ├── blog/                    Published blog images, when added
    └── projects/                Project images that can be added independently
unclecheah/
├── backend/
│   ├── config/
│   │   ├── database.php         Public blog connection
│   │   └── database.editor.php  Blog writer connection
│   ├── auth/                    Private auth config, code, and session files
│   └── src/                     Content readers, blog repositories, and block validation
└── content/
    ├── cv.json
    └── projects.json
```

## Startup and navigation

1. `index.html` provides the `#app` mount point and loads `main.js`.
2. `main.js` loads the styles and starts `AppController` with `SiteConfig`.
3. `AppController` applies the site theme, mounts `AppShell`, and starts the session check and router. `SiteAccount` updates the header and the mounted page when the visitor signs in or out.
4. `PageRouter` reads the URL hash and renders the selected page inside the shell’s `<main>`. It shows loading and error messages and ignores stale results if the visitor navigates again before a page finishes loading.
5. After a page is mounted, `AppController` updates the active navigation item and browser tab title. Article routes keep Blog active in the header.

| URL hash | Page | Content source |
| --- | --- | --- |
| `#/` or an empty hash | Home | `SiteConfig`, `BlogService`, and `ProjectsService` |
| `#/projects` or `#projects` | Projects listing | `ProjectsService.getProjects()` → `/api/projects.php` → `unclecheah/content/projects.json` |
| `#/about` | About | `SiteConfig.about` |
| `#/cv` | CV | `CvService.getCv()` → `/api/cv.php` → `unclecheah/content/cv.json` |
| `#/cv?section=experience` | CV section | Same CV content, with focus on the named section heading |
| `#/blog` | Blog listing | `SiteConfig.blog` and `BlogService.getPosts()` |
| `#/blog/:slug` | Individual article | `BlogService.getPost(slug)` |
| `#/editor/blog` | Manage posts | Protected editor list with draft, published, and scheduled posts |
| `#/editor/blog/new` | New post | Protected editor form with the existing category and image choices |
| `#/editor/blog/edit/:slug` | Edit post | Protected editor form with the stored ordered blocks |
| Unmatched hash | Home fallback | Same as Home |

A valid article route with an unknown slug shows an article-specific “not found” page. The homepage shows the first two projects and links to the full listing.

## File map

### Repository root and frontend entry

| File | Responsibility |
| --- | --- |
| `AGENTS.md` | Project goals, coding conventions, confirmation requirements, and planned development. |
| `MAP.md` | Architecture, file responsibilities, development commands, and proposed next steps. |
| `AUTH.md` | Frontend auth component, PHP package, runtime configuration, schema, API, and setup and test instructions. |
| `.gitignore` | Ignores dependencies, build output, local environment files, and the real database config. |
| `frontend/index.html` | HTML entry, site metadata, `#app` mount point, and JavaScript entry reference. |
| `frontend/package.json` | Dependencies and npm commands for development, building, previewing, and testing. |
| `frontend/package-lock.json` | Locked dependency versions used by `npm ci`. |
| `frontend/vite.config.js` | Forwards `/api/`, `/uploads/blog/`, and `/uploads/projects/` to PHP in development and preview. |
| `frontend/src/main.js` | Imports Sass and Bootstrap Icons, then starts the app. |

### PHP, runtime content, and database

| File | Responsibility |
| --- | --- |
| `public_html/api/cv.php` | Public endpoint that serves the latest CV JSON with no-store caching. Returns an error if the content file is unreadable or malformed. |
| `public_html/api/projects.php` | Public GET endpoint that serves the current project catalog with no-store caching. |
| `public_html/api/blog.php` | Public read-only JSON endpoint for published post summaries and individual posts. |
| `public_html/api/auth/` | PHP entry points for session state, sign-in, sign-out, and the permission-protected sample. |
| `public_html/api/blog-editor/` | PHP entry points for the management list, editor form data, and draft or publication writes. |
| `unclecheah/backend/auth/` | Private authentication classes, configuration templates, migration, user provisioning, and HTTP smoke test. |
| `unclecheah/backend/src/JsonContent.php` | Reads and decodes the private JSON files for CV and Projects. |
| `unclecheah/backend/src/ProjectContent.php` | Validates project entries and builds the public catalog in file order. |
| `unclecheah/backend/src/BlogRepository.php` | Queries published posts, tags, and media through PDO and builds the public response. |
| `unclecheah/backend/src/BlogEditorApi.php` | Requires the editor permission and checks the CSRF token on writes before opening the writer connection. |
| `unclecheah/backend/src/BlogEditorRepository.php` | Finds and saves editable posts, checks image references and revisions, and manages publication dates and status. |
| `unclecheah/backend/src/BlogPostInput.php` | Validates submitted post fields and passes the ordered body to `BlogContent`. |
| `unclecheah/backend/src/BlogDatabase.php` | Opens the public or editor PDO connection with a UTC time zone. |
| `unclecheah/backend/src/BlogContent.php` | Validates ordered article blocks and resolves image references to site-relative paths. |
| `unclecheah/backend/config/database.example.php` | Template for the private `database.php` connection settings. |
| `unclecheah/backend/config/database.editor.example.php` | Template for the private `database.editor.php` writer settings. |
| `unclecheah/backend/database/001_create_blog_tables.sql` | Creates the blog posts, categories, tags, post-tag links, and media tables. |
| `unclecheah/backend/tests/blog_schema_smoke.php` | Verifies the schema with a sample article in a transaction and rolls back the fixture rows. |
| `unclecheah/backend/tests/blog_api_smoke.mjs` | Checks the public blog endpoint over HTTP using the sample database. |
| `unclecheah/backend/tests/projects_api_smoke.mjs` | Checks live catalog updates, validation, and the shared CV reader through a temporary PHP server. |
| `unclecheah/backend/tests/blog_editor_http_smoke.mjs` | Runs the editor over HTTP with temporary accounts, checks access and publication, and removes the rows it creates. |
| `unclecheah/backend/tests/fixtures/blog_editor_accounts.php` | Confirms the disposable database name and removes rows created by the editor smoke test. |
| `unclecheah/backend/tests/fixtures/blog_api.sql` | Seed data for an empty test database, including a post with inline media, a draft, and a future post. |
| `unclecheah/backend/tests/fixtures/paper-arrow.png` | Graph-paper diagram used as the test post’s cover and inline image. |
| `unclecheah/content/cv.json` | The editable CV introduction, section order, and dated entries. Uploaded separately from the frontend build. |
| `unclecheah/content/projects.json` | The editable and ordered list of project cards. Uploaded separately from the frontend build. |

### Application, configuration, and data (`frontend/src/`)

| File | Responsibility |
| --- | --- |
| `app/AppController.js` | Coordinates startup, defines public and editor routes, and updates navigation and page titles. |
| `app/SiteAccount.js` | Tracks the auth session, updates the header, opens the sign-in dialog, and reports permission changes to the current route. |
| `app/PageRouter.js` | Handles hash changes, matches static and dynamic routes, and mounts pages or route status messages. |
| `app/ThemeController.js` | Applies `cosy-dark` or `cosy-light` through `data-theme` on the document root. |
| `config/SiteConfig.js` | Holds the site name, shared logo URL, default theme, navigation, hero, About copy, and blog and Projects page settings. |
| `services/BlogService.js` | Fetches post summaries and individual articles from `/api/blog.php`. Maps a missing article to the article not found state. |
| `services/BlogEditorService.js` | Calls the protected editor endpoints through the same auth client and refreshes the session after access errors. |
| `services/CvService.js` | Fetches and validates the CV data at runtime. |
| `services/ProjectsService.js` | Requests the current project catalog for the homepage and Projects page. |

### Pages (`frontend/src/pages/`)

| File | Responsibility |
| --- | --- |
| `HomePage.js` | Composes the hero, compact blog previews, and project previews with a link to the full listing. |
| `AboutPage.js` | Renders the biography introduction and interest cards. |
| `CvPage.js` | Renders the CV introduction, section navigation, and grouped entries. Focuses the section heading for a direct section link. |
| `BlogPage.js` | Loads posts and displays the full listing or an empty state. |
| `ProjectsPage.js` | Renders the Projects introduction and full card grid. |
| `ArticlePage.js` | Renders article metadata, creation and update times in Singapore time, cover media, and ordered body blocks. Handles missing articles. |
| `ManageBlogPage.js` | Lists posts with their publication status and an Edit action for each. |
| `EditBlogPage.js` | Builds the create and edit form and submits draft saves, publication, and unpublication. |

### Components (`frontend/src/components/`)

| File | Responsibility |
| --- | --- |
| `AppShell.js` | Creates the persistent header, skip link, main content outlet, and footer. |
| `SiteHeader.js` | Renders the site name and logo as one home link, the main navigation, and the sign-in or sign-out button. |
| `BlogEditorActions.js` | Provides editor paths, action links, and publication status labels. |
| `BlogEditorField.js` | Builds labelled editor fields and category or media selectors. |
| `BlogBlockEditor.js` | Adds, removes, moves, and serializes paragraph, heading, image, code, and quote blocks in display order. |
| `SiteFooter.js` | Displays the configured signature and copyright year. |
| `HomeHero.js` | Renders the greeting, tagline, interests, action links, and hero artwork. |
| `BlogPreviewList.js` | Displays compact cards in API order and shows a local message if the blog API is unavailable. |
| `BlogPostCard.js` | Renders compact or full cards with a cover image or icon. Links to articles when there is a slug and shows tags on full cards. |
| `ProjectLinks.js` | Renders the shared project card grid, empty state, and unavailable state. |
| `ProjectCard.js` | Renders a project as a card. Valid HTTP(S) URLs open in a new tab with opener protection. |
| `PageIntro.js` | Renders a shared page introduction with a short label, title, and lead paragraph. |
| `InfoCard.js` | Renders the heading and the content of About cards and CV rows. Keeps descriptions and bullet points together. |
| `CvEntry.js` | Renders a CV entry's title, optional organization and dates, and supporting text or bullet points. |

### Auth component (`frontend/src/components/auth/`)

| File | Responsibility |
| --- | --- |
| `AuthClient.js` | Reads the auth session, sends sign-in and sign-out requests, and attaches the current CSRF token to JSON writes. |
| `SignInDialog.js` | Opens the native dialog, invokes the site's sign-in callback, and manages feedback and busy state. |
| `SignInForm.js` | Mounts the username and password fields and sign-in button. |
| `_sign-in-dialog.scss` | Styles the dialog and backdrop, and loads the scoped form and overlay styles. |
| `_sign-in.scss` | Supplies auth theme variables, floating labels, form controls, and feedback styles. |
| `vendor/cubeOverlay/` | Spinner class and stylesheet used inside the dialog. |

### Styles (`frontend/src/styles/`)

| File | Responsibility |
| --- | --- |
| `main.scss` | Sass entry point that loads all style partials. |
| `_themes.scss` | Dark and light colour variables. |
| `_base.scss` | Global sizing, responsive title sizes, body typography, image, and keyboard-focus defaults. |
| `_shell.scss` | Site container and skip-link layout. |
| `_header.scss` | Branding, navigation states, and responsive header layout. |
| `_site-action.scss` | Shared primary and secondary action styles. |
| `_footer.scss` | Footer layout and typography. |
| `_hero.scss` | Responsive homepage hero layout, artwork, and action links. |
| `_home.scss` | Homepage section layout, headings, and empty states. |
| `_blog-preview.scss` | Compact blog preview list and card styles. |
| `_project-card.scss` | Project card styles and responsive grid. |
| `_content-page.scss` | Shared page introductions, About interest cards, and summary rows. |
| `_cv-page.scss` | Styles green section headings, section links, stacked summaries, and responsive dated entries. |
| `_blog-page.scss` | Blog listing grid, short cover thumbnails, and post cards. |
| `_article-page.scss` | Article headers, compact covers, readable body width, and missing-article layout. |
| `_blog-editor.scss` | Responsive editor action placement, management list, and post form layout. |

### Assets and tests (`frontend/`)

| File | Responsibility |
| --- | --- |
| `public/images/hero-desk.png` | Homepage hero artwork, also used as a sample post cover. |
| `public/images/uc-marble-sm.png` | Shared site logo used by the header and sign-in dialog. Vite copies it to `dist/images/`. |
| `public/images/project-choir.png` | CD Choir card artwork. |
| `public/images/project-photos.png` | Photo gallery card artwork. |
| `tests/HomeContent.test.js` | Checks homepage composition, preview order, empty states, text rendering, and external project link behaviour using jsdom. |
| `tests/CvRoute.test.js` | Checks runtime CV loading, section navigation, support for the summary format, and invalid entry handling. |
| `tests/BlogRoute.test.js` | Checks blog requests, ordered article blocks, and empty, unavailable, and missing-post states. |
| `tests/ProjectsRoute.test.js` | Checks Projects navigation, homepage preview limits, catalog refreshes, and empty and error states. |
| `tests/SignInDialog.test.js` | Checks dialog success and error states, theme scoping, duplicate submissions, and loading overlay cleanup. |
| `tests/SiteAccount.test.js` | Checks session startup, in-place sign-in updates, restricted routes, block ordering, and explicit publication in the UI. |
| `tests/ThemeController.test.js` | Checks the default theme, switching themes, and rejection of unsupported themes. |

## Local testing and deployment

### Start the local PHP server

Open a terminal at the repository root and run the command below. Leave this terminal running while you test the site. The PHP server uses the local `public_html/` as its document root and reads the same relative `unclecheah/` path as on the host.

```powershell
php -S 127.0.0.1:8000 -t public_html
```

Open `http://127.0.0.1:8000/api/cv.php` to check that PHP returns the CV JSON.

### Start the local frontend

Open a second terminal at the repository root. Install dependencies on first setup or when the lockfile changes, then start Vite.

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the URL Vite prints and choose **CV**. Vite forwards `/api/cv.php` to PHP on port `8000`. Edit `unclecheah/content/cv.json` and refresh the CV page to check the change.

To test the built frontend, run `npm run build` and then `npm run preview` from `frontend/` with PHP still running. Preview forwards the same API request. Run `npm test` from `frontend/` at any time to run the automated tests independently of the local servers.

### Deploy to the shared host

1. From `frontend/`, run `npm run build` to generate `frontend/dist/`, including the sign-in dialog and logo.
2. Upload the **contents** of `frontend/dist/` and local `public_html/` into the existing `public_html/` on the host. Merge the uploads so `index.html`, `assets/`, `images/`, and `api/` sit directly inside the host’s `public_html/`.
3. Upload `unclecheah/` alongside the host’s `public_html/`, keeping `backend/` and `content/` inside it. Auth and the editor use PHP 8.1 syntax. Follow the PHP version, extension, session directory, and HTTPS checks in [AUTH.md](AUTH.md#2-reuse-cubeoverlay-and-sessionmgr) before enabling sign-in on the host. Create private configuration files separately on the host.
4. On the deployed domain, confirm that `/#/cv` and `/#/projects` load, then sign in from the header to check the auth API.

For later frontend releases, upload the new `dist/` contents and preserve `api/`. Upload CV and project catalog edits directly to `unclecheah/content/` and reload the affected page.

### Test on a subdomain with an assigned document root

Find the document root assigned to the subdomain in the hosting panel. Upload the same two sets of public files into that folder, then check `/api/cv.php` and `/#/cv` on the subdomain. The PHP endpoint looks for `unclecheah/` alongside the assigned root. If the subdomain’s root and the main site’s `public_html/` have the same parent, they share the same `unclecheah/` folder and a CV edit affects both sites. Use the existing CV for that test when you want to leave the live content as it is.

## Edit the CV

Edit `unclecheah/content/cv.json` and reload `/#/cv`. The CV displays sections and entries in file order. Use a unique, lowercase, hyphenated `id` for each section to give it a jump link. Keep an existing ID when renaming its heading so saved URLs still work.

A section can have a `description` and optional `points` for a summary, or an `entries` array for roles, degrees, credentials, or awards. Each entry has a `title` and may also have an `organization`, `dates`, `description`, and `points`. Store dates as display text, for example `Sep 2023 – Present`. Each item in `points` is one bullet.

## Edit the project catalog

1. Open `unclecheah/content/projects.json` and add an object to the array. The file order controls the Projects grid, and the first two entries also appear on the homepage.
2. Give each project a `title` and `description`. Add an optional `href` with its full HTTP or HTTPS URL.
3. For an optional image, set `imageSrc` to a path under `images/` or `uploads/projects/`, such as `uploads/projects/new-tool.png`. Use letters, digits, hyphens, or underscores in each path segment. The extension can be `jpg`, `jpeg`, `png`, `webp`, `avif`, or `gif`.
4. Upload catalog changes to `unclecheah/content/projects.json`. For new artwork outside the frontend build, put the file in `public_html/uploads/projects/`. Reload `/#/projects` to check the result.

```json
{
	"title": "New tool",
	"description": "A short description of the project.",
	"imageSrc": "uploads/projects/new-tool.png",
	"href": "https://example.org/new-tool"
}
```

Run `node --test unclecheah/backend/tests/projects_api_smoke.mjs` from the repository root to verify runtime updates in an isolated PHP installation. The test uses a temporary copy of the catalog.

## Blog database setup

### `body_json` format

Store the article body in `blog_posts.body_json` as a JSON array. Each array item is a block, and the page displays the blocks in array order. Use `[]` for an empty body.

| `type` | Required fields | Optional fields | Display |
| --- | --- | --- | --- |
| `paragraph` | `text` as a string | | A paragraph with normal word wrapping and preserved line breaks and blank lines |
| `heading` | `text` as a string | | A level-two heading (`h2`) |
| `code` | `text` as a string | | A monospace block with indentation and line breaks preserved |
| `quote` | `text` as a string | | A block quote in the article font, with line breaks and word wrapping |
| `image` | `mediaId` as a positive integer matching `blog_media.id`, and `alt` as a string | `caption` as a string, or `null` | An inline image with a caption when supplied |

Use plain text for `text`, `alt`, and `caption`. Write descriptive alt text for images that convey information, and use `""` for purely decorative images. The database checks that the body is an array, and PHP validates the individual blocks when serving the article.

This example assumes the diagram’s row in `blog_media` has ID `17`. Use the actual ID from your database.

```json
[
	{
		"type": "paragraph",
		"text": "Turn a paper arrow a quarter turn around the origin."
	},
	{
		"type": "image",
		"mediaId": 17,
		"alt": "Two arrows on graph paper, one pointing right and one pointing up.",
		"caption": "The same arrow before and after a 90° turn."
	},
	{
		"type": "heading",
		"text": "Describe the move"
	},
	{
		"type": "paragraph",
		"text": "Now use a matrix to describe the same move."
	}
]
```

The API returns the array as `content`. For each image, it adds `imageSrc`, `width`, and `height` from `blog_media`. In the database, store the image reference as `mediaId` and keep its file path and dimensions in `blog_media`.

### Cover image and inline images

`blog_posts.cover_media_id` controls the image at the top of the article and on its preview cards. An `image` block in `body_json` places an image at that point in the article. The paper-arrow fixture uses the same media ID for both so it exercises both placements. To display the diagram only inline, keep its `image` block and choose a different cover or set `cover_media_id` to `NULL`. A post without a cover uses the default icon.

### Create the tables locally

1. Create an empty local database such as `personal_blog_test` and select it in your database tool.
2. Import `unclecheah/backend/database/001_create_blog_tables.sql` once. In phpMyAdmin, select the database and use **Import**. In the `mariadb` or `mysql` client started from the repository root, select the database and run `SOURCE unclecheah/backend/database/001_create_blog_tables.sql`.
3. Run `SHOW TABLES;` to check for `blog_categories`, `blog_media`, `blog_post_tags`, `blog_posts`, and `blog_tags`.

The schema was tested on MariaDB 10.4.32 and 13.0.2. Use MySQL 8.0.16 or later for enforced `CHECK` constraints. The PHP API sets its database connection time zone to UTC. Use UTC for loading or editing publication dates as well. [MySQL check constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html)

### Rerun the schema test

From the repository root, point the test at the disposable database. Set `BLOG_TEST_PASSWORD` in the environment if the account requires a password.

```powershell
$env:BLOG_TEST_DSN = 'mysql:host=127.0.0.1;port=3306;dbname=personal_blog_test;charset=utf8mb4'
$env:BLOG_TEST_USER = 'your_local_test_user'
php unclecheah/backend/tests/blog_schema_smoke.php
```

The test checks draft visibility under a publish-only query, publication requirements, unique slugs, tag links, and the text–image–text order. It rolls back the sample rows after the run.

## PHP blog API

Copy `unclecheah/backend/config/database.example.php` to `database.php` in the same directory and fill in the DSN, username, and password for the selected database. Create the file separately in each environment. Keep it under `unclecheah/backend/config/`, outside the document root. PHP needs `PDO_MYSQL`. The public endpoint only needs `SELECT` access to the blog tables.

| Request | Result |
| --- | --- |
| `GET /api/blog.php` | Array of summaries sorted newest first. Each has `slug`, `title`, `excerpt`, `category`, `tags`, `imageSrc`, and `publishedAt`. An empty blog returns `[]`. |
| `GET /api/blog.php?slug=teaching-rotation-with-a-paper-arrow` | One summary plus `createdAt` and `updatedAt` in ISO 8601 UTC, and `content` with the ordered body blocks. |

Drafts and future-dated articles are excluded from both requests. A valid but unavailable slug returns `404`. Slugs may contain lowercase letters, digits, and single hyphens between words. Invalid slugs return `400`, non-GET requests return `405`, and server errors return a generic `500` JSON response.

For a published image, place the file under `public_html/uploads/blog/` and set `blog_media.storage_path` relative to that directory. For example, `teaching/paper-arrow.png` becomes `uploads/blog/teaching/paper-arrow.png` in the API response. Use alphanumeric names with hyphens or underscores and one supported image extension (`jpg`, `jpeg`, `png`, `webp`, `avif`, or `gif`). Draft image files belong outside the public directory. Files placed under `uploads/blog/` have their own public URLs independently of the post’s publication status.

### Load the sample blog and test locally

1. Import the schema first, then `unclecheah/backend/tests/fixtures/blog_api.sql`, into a fresh disposable database. Point the local `database.php` at that database.
2. From the repository root, copy the fixture image to the path used by the API.

	```powershell
	New-Item -ItemType Directory -Force 'public_html/uploads/blog/fixtures'
	Copy-Item -LiteralPath 'unclecheah/backend/tests/fixtures/paper-arrow.png' -Destination 'public_html/uploads/blog/fixtures/paper-arrow.png'
	```

3. Start PHP and Vite as described above. Open `/#/blog` on the Vite URL. The listing should show **Teaching rotation with a paper arrow** followed by **Sketch first, code second**. Open the first post to see the diagram and caption between the opening paragraph and the next heading. The draft and future-dated post stay out of the list.

With PHP running against the fixture database, run the API test from the repository root.

```powershell
node --test unclecheah/backend/tests/blog_api_smoke.mjs
```

Set `BLOG_API_TEST_URL` to the local Vite origin to run the same test through the development or preview proxy.

## Blog editor setup and checks

1. Complete the auth setup in [AUTH.md](AUTH.md). In the active private `auth.php`, add `blog.posts.edit` to the role that should manage the blog. Reload the site after changing the permission map to refresh the browser session.
2. Create `unclecheah/backend/config/database.editor.php` from `database.editor.example.php`. Use the same schema as the public connection. The editor needs `SELECT`, `INSERT`, and `UPDATE` on `blog_posts` and `SELECT` on `blog_categories` and `blog_media`. Use a dedicated writer on the host and give the public reader `SELECT` on the blog tables.
3. Sign in on the site and open **Blog**. Choose **New post**, enter a title and slug, and select an existing category. Add and reorder body blocks, then choose **Save draft**. The slug stays fixed after the first save. Cover and inline image selections come from existing `blog_media` rows. Existing post tags carry through an edit.
   Use **Add code** for a snippet. The editor and article display it in a monospace font, with spaces, tabs, and blank lines preserved.
   Use **Add quote** for quoted text. It wraps like regular article text, keeps line breaks, and has a border on the left.
4. Reopen a draft from **Manage posts** or continue in the editor after saving. Choose **Publish** to set its publication time and make it visible on the public blog. For a live article, choose **Publish changes** to update it in place. Saving an already scheduled post preserves its existing publication date.
5. To take a published or scheduled post down, open it in the editor and choose **Unpublish**. This moves it back to Draft and clears its publication date. Use **Save draft** to save edits still in the form. Choosing **Publish** again sets a new publication date.

| Request | Result |
| --- | --- |
| `GET /api/blog-editor/posts.php` | Post summaries for management, including drafts and scheduled posts. |
| `GET /api/blog-editor/post.php` | Category and media choices for a new post. Add `?slug=...` to load an existing post with its revision and ordered body. |
| `POST /api/blog-editor/save.php` | Saves JSON with the current post fields, `revision` and `action`. Send `X-CSRF-Token` from the current auth session. The first draft uses `revision: null` and `action: "save"`. To take a post down, send `action: "unpublish"`, its `slug`, and its current `revision`. |

Each save checks the post revision and image references inside a serializable InnoDB transaction. The transaction keeps the referenced media rows stable through the write. [MySQL transaction isolation](https://dev.mysql.com/doc/refman/8.0/en/innodb-transaction-isolation-levels.html) · [MariaDB transaction isolation](https://mariadb.com/docs/server/reference/sql-statements/transactions/transactions-serializable)

Create an empty disposable database named `blog_editor_test_...` and import the auth schema, blog schema, and `unclecheah/backend/tests/fixtures/blog_api.sql`, in that order. Set the connection variables below. Set `BLOG_EDITOR_TEST_PASSWORD` in the environment if your test database account needs it. The test starts a private copy of the PHP app on loopback and removes the accounts and post it creates.

```powershell
$env:BLOG_EDITOR_TEST_DSN = 'mysql:host=127.0.0.1;dbname=blog_editor_test_personal;charset=utf8mb4'
$env:BLOG_EDITOR_TEST_USER = 'your_local_test_user'
node --test unclecheah/backend/tests/blog_editor_http_smoke.mjs
npm --prefix frontend test
```

The HTTP test covers guest and member access, CSRF, draft creation, edits, stale revisions, and public visibility across publishing, unpublishing, and republishing. Use the blog API smoke test above to check the public fixture independently.

Update this map when a file’s responsibility, route, data source, or deployment path changes.
