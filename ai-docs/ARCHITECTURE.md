# Architecture & Core Mechanisms

## 1. Read-Heavy Optimization & View Counting
- **SQLite WAL + FTS5**: `ensureDb()` enables `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, and creates `posts_fts` virtual table for full-text search across `title`, `description`, `tags`, and `tldr`.
- **In-Memory Read Cache (`src/lib/cache.ts`)**: `queryPosts`, `getPostBySlugOrId`, `listProjectsWithStats`, and `listCategories` cache results in memory. All write mutations call `cacheDelPrefix("posts:")` / `cacheDelPrefix("projects:")`.
- **Write-Behind View Buffer**:
  - `POST /api/posts/:slug/view` filters bots (`isLikelyBot`), deduplicates `(postId, visitorHash)` for 30 minutes (`shouldCountView`), and increments an in-memory `viewBuffer` (`bufferPostView`) **without** touching SQLite or invalidating `posts:detail:*` caches.
  - `ensureViewFlushWorker()` flushes buffered views to SQLite in a single `client.batch` transaction every **15 seconds** (or when buffer >= 50 views, and on `SIGTERM`/`SIGINT`).
  - Read queries merge `dbViews + getBufferedViews(postId)` so displayed counts are always real-time.

## 2. Multi-Domain Hosting (`/blog` & Subdomains)
Projects (`projects` table) store `mountHost`, `basePath` (`/blog` or `/`), and `themeConfigJson` (`layout`: `grid | magazine | minimal`, `navMenu`, `footerLinks`, `headerBg`, `headerText`, `faviconUrl`, `webhookUrl`, `plugins`: `{ gaId, gtmId, fbPixelId, clarityId, customHeadHtml, customBodyHtml }`).
- **Subpath mount (e.g. `usefulgo.com/blog`)**: Proxy `/blog*` -> `/site/usefulgo*` (with `X-Forwarded-Host` or `?embed=1`).
- **Subdomain mount (e.g. `blog.bccd.com`)**: Point DNS to CMS with `mountHost = blog.bccd.com`, `basePath = /`.
- **CSS & Assets**: `astro.config.mjs` sets `build.inlineStylesheets: "always"` so proxied pages require zero `/_astro/*` proxy rules; `/uploads/*` URLs are resolved to absolute `PUBLIC_SITE_URL/uploads/*`.

## 3. SEO, GEO & 301 Redirects
- **Duplicate Content Guard (`src/lib/domain-context.ts`)**: Only returns `index, follow` when accessed via the project's mounted host or `?embed=1`. Direct CMS host access returns `noindex, nofollow` and `robots.txt` `Disallow: /`.
- **301 Slug Redirects**: `updatePost` records old slugs in `slug_redirects`. `[slug].astro` routes return HTTP `301` to the current slug if an old slug is requested.
- **GEO**: Posts support `tldr`, `faqs` (`FAQPage` JSON-LD), `TechArticle`/`NewsArticle`/`BlogPosting` JSON-LD, `/api/posts/:slug/markdown`, and per-domain `sitemap.xml` + `llms.txt`.

## 4. Scheduled Publishing & Webhooks
- Drafts with `scheduledAt` are automatically published by `processScheduledPosts()` in the 15s background worker.
- Publishing a post fires a non-blocking `POST` to `project.themeConfig.webhookUrl` if configured.
