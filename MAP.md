# Personal website map

The site introduces Andrew Cheah, presents his CV and interests, and links to the CD Choir and photo gallery websites. It currently runs in the browser as a Vite app. JavaScript classes build the pages with jQuery, Sass provides the styles, and Bootstrap Icons supplies the icons.

The CV is loaded at runtime through a PHP endpoint. The frontend and PHP API share the same public origin in production. The MySQL-backed blog and editor are future work.

## Startup and navigation

1. `index.html` provides the `#app` mount point and loads `main.js`.
2. `main.js` loads the styles and starts `AppController` with `SiteConfig`.
3. `AppController` applies the default theme through `ThemeController`, mounts `AppShell`, and starts `PageRouter`.
4. `PageRouter` reads the URL hash and renders the selected page inside the shell’s `<main>`. It shows loading and error messages and ignores stale results if the visitor navigates again before a page finishes loading.
5. After a page is mounted, `AppController` updates the active navigation item and browser tab title. Article routes keep Blog active in the header.

| URL hash | Page | Content source |
| --- | --- | --- |
| `#/` or an empty hash | Home | `SiteConfig` and `BlogService` |
| `#/about` | About | `SiteConfig.about` |
| `#/cv` | CV | `CvService.getCv()` → `/api/cv.php` → `unclecheah/content/cv.json` |
| `#/blog` | Blog listing | `SiteConfig.blog` and `BlogService.getPosts()` |
| `#/blog/:slug` | Individual article | `BlogService.getPost(slug)` |
| Unmatched hash | Home fallback | Same as Home |

A valid article route with an unknown slug shows an article-specific “not found” page. The Projects item in the header is currently disabled. The external project links are on the homepage.

## File map

### Repository root and frontend entry

| File | Responsibility |
| --- | --- |
| `AGENTS.md` | Project goals, coding conventions, confirmation requirements, and planned development. |
| `MAP.md` | Architecture, file responsibilities, development commands, and proposed next steps. |
| `.gitignore` | Ignores dependencies, build output, and local environment files. Allows `.env.example`. |
| `frontend/index.html` | HTML entry, site metadata, `#app` mount point, and JavaScript entry reference. |
| `frontend/package.json` | Dependencies and npm commands for development, building, previewing, and testing. |
| `frontend/package-lock.json` | Locked dependency versions used by `npm ci`. |
| `frontend/vite.config.js` | Forwards `/api/` requests to the local PHP server in development and preview. |
| `frontend/src/main.js` | Imports Sass and Bootstrap Icons, then starts the app. |

### PHP and runtime content

| File | Responsibility |
| --- | --- |
| `public_html/api/cv.php` | Public endpoint that serves the latest CV JSON with no-store caching. Returns an error if the content file is unreadable or malformed. |
| `unclecheah/backend/src/CvContent.php` | Reads and checks the syntax of the JSON file. |
| `unclecheah/content/cv.json` | The editable CV introduction, sections, and bullet points. Uploaded separately from the frontend build. |

### Application, configuration, and data (`frontend/src/`)

| File | Responsibility |
| --- | --- |
| `app/AppController.js` | Coordinates startup, defines static and article routes, and updates navigation and page titles. Uses the CV and blog services to load content. |
| `app/PageRouter.js` | Handles hash changes, matches static and dynamic routes, and mounts pages or route status messages. |
| `app/ThemeController.js` | Applies `cosy-dark` or `cosy-light` through `data-theme` on the document root. |
| `config/SiteConfig.js` | Holds branding, default theme, navigation, hero, project links, About copy, and blog listing settings. |
| `data/SamplePosts.js` | Supplies two sample posts with slugs, metadata, optional cover images, and paragraph text. |
| `services/BlogService.js` | Lists posts or finds one by slug through an async interface backed by in-memory data. This is the integration point for a future blog API. |
| `services/CvService.js` | Fetches and validates the CV data at runtime. |

### Pages (`frontend/src/pages/`)

| File | Responsibility |
| --- | --- |
| `HomePage.js` | Composes the hero, compact blog previews, and external project cards. |
| `AboutPage.js` | Renders the biography introduction and interest cards. |
| `CvPage.js` | Renders the CV introduction and its sections as wide information cards. |
| `BlogPage.js` | Loads posts and displays the full listing or an empty state. |
| `ArticlePage.js` | Renders article metadata, optional cover artwork or fallback icon, body paragraphs, and return links. Handles missing articles. |

### Components (`frontend/src/components/`)

| File | Responsibility |
| --- | --- |
| `AppShell.js` | Creates the persistent header, skip link, main content outlet, and footer. |
| `SiteHeader.js` | Renders the brand and main navigation, including the active and disabled states. |
| `SiteFooter.js` | Displays the configured signature and copyright year. |
| `HomeHero.js` | Renders the greeting, tagline, interests, action links, and hero artwork. |
| `BlogPreviewList.js` | Displays the first configured number of posts in their supplied order, using compact cards. |
| `BlogPostCard.js` | Renders compact or full cards with a cover image or icon. Links to articles when there is a slug and shows tags on full cards. |
| `ProjectLinks.js` | Groups the project cards and supplies an empty state. |
| `ProjectCard.js` | Renders a project as a card. Valid HTTP(S) URLs open in a new tab with opener protection. |
| `PageIntro.js` | Renders a shared page introduction with a short label, title, and lead paragraph. |
| `InfoCard.js` | Renders reusable About and CV cards with optional icons, subtitles, and bullet points. |

### Styles (`frontend/src/styles/`)

| File | Responsibility |
| --- | --- |
| `main.scss` | Sass entry point that loads all style partials. |
| `_themes.scss` | Dark and light colour variables. |
| `_base.scss` | Global sizing, typography, image, and keyboard-focus defaults. |
| `_shell.scss` | Site container and skip-link layout. |
| `_header.scss` | Branding, navigation states, and responsive header layout. |
| `_footer.scss` | Footer layout and typography. |
| `_hero.scss` | Responsive homepage hero layout, artwork, and action links. |
| `_home.scss` | Homepage section layout, headings, and empty states. |
| `_blog-preview.scss` | Compact blog preview list and card styles. |
| `_project-card.scss` | Project card styles and responsive grid. |
| `_content-page.scss` | Shared page layout, About card grid, and wide CV cards. |
| `_blog-page.scss` | Blog listing grid and full-size post cards. |
| `_article-page.scss` | Article headers, cover media, body text, and missing-article layout. |

### Assets and tests (`frontend/`)

| File | Responsibility |
| --- | --- |
| `public/images/hero-desk.png` | Homepage hero artwork, also used as a sample post cover. |
| `public/images/project-choir.png` | CD Choir card artwork. |
| `public/images/project-photos.png` | Photo gallery card artwork. |
| `tests/HomeContent.test.js` | Checks homepage composition, preview order, empty states, text rendering, and external project link behaviour using jsdom. |
| `tests/CvRoute.test.js` | Checks runtime CV loading, refreshed content, and error handling at the CV route. |
| `tests/ThemeController.test.js` | Checks the default theme, switching themes, and rejection of unsupported themes. |

## Development commands

Start the local PHP server from the repository root in one terminal. This serves the same `public_html/` PHP entry point that will run on the host.

```powershell
php -S 127.0.0.1:8000 -t public_html
```

Run the frontend commands from `frontend/` in another terminal.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependencies. |
| `npm run dev` | Start the Vite development server. |
| `npm test` | Run the Node test suite. |
| `npm run build` | Generate the production frontend under `frontend/dist/`. |
| `npm run preview` | Serve an existing production build locally. |

Open the Vite URL printed in the terminal and navigate to `#/cv`. Both `dev` and `preview` send `/api/cv.php` to the local PHP server. The Node tests use a simulated response and can run independently.

## Shared-host deployment

The repository mirrors the PHP and content paths under the hosting account’s home directory. Deploy `public_html/api/cv.php` and `unclecheah/` to those same relative locations. Place the contents of `frontend/dist/` in `public_html/` alongside `api/`. Keep the PHP entry point in place when updating the frontend assets.

The host needs PHP 7.4 or later, and PHP running under `public_html/` must be able to read the sibling `unclecheah/` directory. Check the host’s filesystem permissions and any `open_basedir` restriction before deployment.

To update the CV, replace `unclecheah/content/cv.json` and refresh `#/cv`. Each visit fetches the JSON from the same endpoint. To check this locally against a built frontend, run `npm run build` once, start `npm run preview` with PHP running, and edit the JSON while preview stays open.

## Suggested next steps

1. **Define the blog data model using one real article as a fixture.** Include a slug, title, excerpt, draft or published status, and publication date. Store the body as ordered blocks, starting with paragraphs, headings, and images with alt text and optional captions. The current article renderer supports paragraphs and a separate cover, so the fixture will show how inline images should work.
2. **Confirm the shared host setup before choosing a schema and deployment layout.** Check PHP and MySQL versions, upload limits, and where database credentials can be kept outside `/public_html`. Test the eventual frontend and API on the same origin in a production-like setup.
3. **Build the public read-only blog API and connect it through `BlogService`.** Keep the `getPosts()` and `getPost(slug)` interface. Add checks for missing articles, drafts staying private, and API failures as each path is implemented.
4. **Build the editor after the public article flow works.** Add sign-in, draft editing, block reordering, validated image uploads, preview, and publishing in stages.

Update this map when a file’s responsibility, route, data source, or deployment path changes.
