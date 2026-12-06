import { defineConfig } from "vite";

const phpServer = "http://127.0.0.1:8000";
const phpProxy = {
	"/api/": phpServer,
	"/uploads/blog/": phpServer,
	"/uploads/projects/": phpServer
};

export default defineConfig({
	server: { proxy: phpProxy },
	preview: { proxy: phpProxy }
});
