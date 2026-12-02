#	Project instructions

##	Project information
-	personal website showing CV, interest, blogs
-	links to external websites - photos, choir

##	Development approach
-	Explain changes slowly step by step, so that I can learn.
-	Keep components divided into small, readable functions.
-	Uses classes for both PHP and javascript if possible for ease of maintenance.
-	Test code to be generated along the way; make it easy to run/rerun tests.
-	There should be minimal difference between dev environment and production.
-	Always ask for confirmation before making changes.
-	Keep a MAP.md file detailing what each component / file do.

##	Coding conventions
-	prefer async/await over promise chains.
-	use tab for indentations
-	if possible, do not replace a whole chunk of code, but explain what is changed; replace whole chunk only if the changes are significant enough

##	Technical details
-	Project is divided into backend and frontend folders
-	Backend runs php + mysql
-	Frontend is vite
-	App will be deployed in shared host
	-	both frontend and backend sit on the same host
	-	public directory is /public_html

##	Next steps
-	data structure for CV (database / JSON / text?)
-	design database structure for blogs
	-	there should be a way to intersperse images with text
-	editor to insert / edit blog posts
