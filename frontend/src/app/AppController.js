import { ThemeController } from "./ThemeController.js";
import { SiteAccount } from "./SiteAccount.js";
import { PageRouter } from "./PageRouter.js";
import { AppShell } from "../components/AppShell.js";
import { HomePage } from "../pages/HomePage.js";
import { AboutPage } from "../pages/AboutPage.js";
import { CvPage } from "../pages/CvPage.js";
import { BlogPage } from "../pages/BlogPage.js";
import { ProjectsPage } from "../pages/ProjectsPage.js";
import { ArticlePage } from "../pages/ArticlePage.js";
import { EditBlogPage } from "../pages/EditBlogPage.js";
import { ManageBlogPage } from "../pages/ManageBlogPage.js";
import { BLOG_EDITOR_PATH, NEW_POST_PATH } from "../components/BlogEditorActions.js";
import { BlogEditorService } from "../services/BlogEditorService.js";
import { BlogService } from "../services/BlogService.js";
import { CvService } from "../services/CvService.js";
import { ProjectsService } from "../services/ProjectsService.js";
import AuthClient from "../components/auth/AuthClient.js";

export class AppController {
	constructor({
		root, config, blogService = null, cvService = new CvService(),
		projectsService = new ProjectsService(), authClient = new AuthClient()
	}) {
		if (!root) {
			throw new Error("The #app element was not found.");
		}

		this.root = root;
		this.config = config;
		this.theme = new ThemeController();
		this.shell = new AppShell(config);
		this.blogService = blogService ?? new BlogService();
		this.cvService = cvService;
		this.projectsService = projectsService;
		this.account = new SiteAccount(authClient, config.logoUrl);
		this.blogEditor = new BlogEditorService(authClient, () => this.account.refresh().catch(() => {}));
		this.router = null;
	}

	async start() {
		this.theme.apply(this.config.defaultTheme);
		this.router?.stop();
		this.root.replaceChildren(this.shell.render());
		this.router = this.createRouter();
		this.account.start(this.shell.header, () => this.handlePermissionChange());
		void this.account.ready.then(() => this.updateBlogActions(this.shell.getOutlet()));
		await this.router.start();
	}

	createRouter() {
		return new PageRouter({
			outlet: this.shell.getOutlet(),
			routes: {
				"/": () => this.createHomePage(),
				"/projects": async () => new ProjectsPage(this.config.projects, await this.projectsService.getProjects()).render(),
				"/about": () => new AboutPage(this.config.about).render(),
				"/cv": async () => {
					const cv = await this.cvService.getCv();
					return new CvPage(cv).render();
				},
				"/blog": async () => new BlogPage(this.config.blog, this.blogService).render(),
				[BLOG_EDITOR_PATH]: () => this.withEditor(async () => new ManageBlogPage(await this.blogEditor.getPosts()).render()),
				[NEW_POST_PATH]: () => this.withEditor(() => this.createEditPage(null))
			},
			dynamicRoutes: [
				{
					pattern: "/blog/:slug",
					create: async ({ slug }) => {
						const post = await this.blogService.getPost(slug);
						return new ArticlePage(post).render();
					}
				},
				{
					pattern: `${BLOG_EDITOR_PATH}/edit/:slug`,
					create: ({ slug }) => this.withEditor(() => this.createEditPage(slug))
				}
			],
			onChange: (path, page) => this.handleRouteChange(path, page)
		});
	}

	async withEditor(createPage) {
		await this.account.ready;
		if (!this.account.canEditBlog) return this.editorAccessPage();
		try {
			const page = await createPage();
			return this.account.canEditBlog ? page : this.editorAccessPage();
		} catch (error) {
			if (!this.account.canEditBlog || ["sign_in_required", "permission_denied"].includes(error.code)) {
				return this.editorAccessPage();
			}
			if (error.code === "post_not_found") {
				return this.editorMessage("Post not found", "Choose an existing post from Manage posts.", BLOG_EDITOR_PATH, "Manage posts");
			}
			throw error;
		}
	}

	async createEditPage(slug) {
		return new EditBlogPage(await this.blogEditor.getForm(slug), this.blogEditor).render();
	}

	editorAccessPage() {
		const message = this.account.state?.authenticated
			? "Your account does not have permission to edit blog posts."
			: "Sign in to manage blog posts.";
		return this.editorMessage("Blog editor", message, "/blog", "Back to the blog");
	}

	editorMessage(title, message, path, linkLabel) {
		const page = document.createElement("section");
		page.className = "content-page blog-editor";
		page.dataset.pageTitle = title;
		const heading = document.createElement("h1");
		heading.textContent = title;
		const details = document.createElement("p");
		details.textContent = message;
		const link = document.createElement("a");
		link.href = `#${path}`;
		link.textContent = linkLabel;
		page.append(heading, details, link);
		return page;
	}

	isEditorPath(path) {
		return path === BLOG_EDITOR_PATH || path.startsWith(BLOG_EDITOR_PATH + "/");
	}

	handlePermissionChange() {
		if (this.isEditorPath(this.router.getPath())) {
			void this.router.renderCurrent();
			return;
		}
		this.updateBlogActions(this.shell.getOutlet());
	}

	updateBlogActions(container) {
		for (const actions of container.querySelectorAll("[data-blog-editor-actions]")) {
			actions.hidden = !this.account.canEditBlog;
		}
	}

	async createHomePage() {
		const [posts, projects] = await Promise.allSettled([
			this.blogService.getPosts(),
			this.projectsService.getProjects()
		]);
		return new HomePage(
			this.config,
			posts.status === "fulfilled" ? posts.value : null,
			projects.status === "fulfilled" ? projects.value : null
		).render();
	}

	handleRouteChange(path, page) {
		const navigationPath = path.startsWith("/blog/") || this.isEditorPath(path) ? "/blog" : path;
		this.shell.header.setActive(navigationPath);
		this.updateBlogActions(page);
		const item = this.config.navigation.find(entry => entry.route === navigationPath);
		const pageTitle = page.dataset.pageTitle || item?.label;
		document.title = pageTitle
			? `${pageTitle} · ${this.config.siteName}`
			: this.config.siteName;
		if (path === "/cv") CvPage.focusLinkedSection(page);
	}
}
