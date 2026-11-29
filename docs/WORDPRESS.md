# WordPress as the writing backend

## Architecture

The public frontend reads published posts from the Cafe24 WordPress REST API at visit time. WordPress stores the content in its database. No WordPress post body is committed to Git or fetched during the Jekyll build. The existing Markdown samples remain as design samples until live content is available.

The browser has no DB password or WordPress login credentials. Editing and drafts stay in WordPress admin.

## One-time setup

1. Open `https://nandarina7.cafe24.com/wp-admin/` and log in directly.
2. Under Posts > Categories, create a category named `Portfolio Blog`, with slug `portfolio-blog`.
3. Write a new post, assign this category and optionally add a topic category such as AI, Math, Algorithms, Development, Certification, or Study.
4. Publish the post. Refresh the GitHub Pages Blog to see it. Draft, private, and password-protected posts are excluded.

The dedicated category prevents older WordPress posts from appearing in this portfolio. No old posts are migrated, modified, or deleted. Rename/change this selection by editing `data-category` in `blog.html` and `wordpress-post.html`.

## Reading

Lists and post bodies are fetched over HTTPS, using `?rest_route=/wp/v2/...` because the `/wp-json/` route currently returns 404 on this host. Public CORS access from the GitHub Pages origin was verified. All requests omit credentials.

The list supports pagination beyond 100 posts and search/filter after loading. A read page is `/blog/read/?id=POST_ID`. The reader confirms the post is public, unprotected, and in the selected category. WordPress HTML is reduced to a safe subset; scripts, iframes, event attributes, and embedded forms are not rendered. Standard text, code, links, images and tables are supported. Plugin-specific widgets may require additional integration.

The frontend requires JavaScript and a reachable Cafe24 service to display live posts. Live post pages currently use a query-string URL and client rendering, so they do not have the same per-post SEO/social preview support as generated Markdown pages. About and Projects remain static.

If the category is missing or empty, clearly marked sample notes are shown. If the API fails, an explicit notice is shown. The three sample projects and other static homepage content are unchanged by the API.

## Current state

The WordPress site, HTTPS, public API and cross-origin access work. The `portfolio-blog` category did not exist when checked; an administrator must create it before new posts can appear here. No administrator settings have been changed.

## Verification

`node tools/test-wordpress.cjs` tests the list, pagination, API failures, protected/draft exclusion, and HTML rendering using mock responses. It requires `linkedom` in the ignored preview dependencies: `npm install --prefix preview --no-save --ignore-scripts --package-lock=false liquidjs marked yaml linkedom`. The live category is not yet created, so a newly published real post has not been tested end to end.
