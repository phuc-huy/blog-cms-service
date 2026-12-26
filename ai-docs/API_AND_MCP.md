# APIs, Auth & MCP Server

## 1. Public Read APIs (CORS enabled on `/api/posts/*` and `/api/projects`)
- `GET /api/health` — Health check.
- `GET /api/projects` — List projects with published post counts and total views.
- `GET /api/posts` — Query published posts (`domain_key`, `type`, `category_slug`, `tag`, `q`, `sort=latest|popular`, `page`, `limit`). Excludes `contentHtml`.
- `GET /api/posts/:slug` — Full post detail (`contentHtml`, `tldr`, `faqs`, `seo`, live `views`).
- `GET /api/posts/:slug/markdown` — Clean Markdown export for AI/GEO.
- `POST /api/posts/:slug/view` — Record reader view (bot-filtered, 30m dedup, buffered).

## 2. Admin Auth & Protected APIs (`/api/nimda/*`)
Protected by `src/middleware.ts` using HMAC-SHA256 signed `hub_admin_session` cookie (`src/lib/auth.ts`).
- `POST /api/auth/login` — `{ username, password }` against `ADMIN_USERNAME` / `ADMIN_PASSWORD`.
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/nimda/stats` — Dashboard KPIs, project breakdown, top viewed posts.
- `GET /api/nimda/calendar` — Posts & projects for Content Calendar (`/nimda/calendar`).
- `GET/POST /api/nimda/post`, `GET/PUT/DELETE /api/nimda/post/:id`
- `GET/POST /api/nimda/domain`, `PUT/DELETE /api/nimda/domain/:id`
- `GET/POST /api/nimda/category`, `PUT/DELETE /api/nimda/category/:id`
- `POST /api/nimda/upload`, `GET /api/nimda/assets`, `DELETE /api/nimda/assets/:id`
- `GET /api/nimda/backup/export` — Full JSON backup download.

## 3. MCP Server (`/api/mcp` & `mcp/stdio-bridge.mjs`)
Optional Bearer auth via `MCP_API_KEY`.
- **Tools**: `get_hub_stats`, `list_projects`, `create_project`, `list_categories`, `create_category`, `list_posts`, `get_post`, `create_post`, `update_post`, `publish_post`, `delete_post`, `list_assets`.
- **Resources**: `hub://stats`, `hub://projects`.

## 4. Environment Variables (`.env.example`)
- `DATABASE_URL` (default `file:./data/hub.db`)
- `UPLOAD_DIR` (default `./uploads`)
- `PUBLIC_SITE_URL` (must be real public CMS URL in production for `/uploads/*` and view beacons)
- `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`
- `MCP_API_KEY` (optional)
