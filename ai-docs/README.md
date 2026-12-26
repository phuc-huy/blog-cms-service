# Blog CMS Hub — Project Context

Multi-domain **Content Hub & Headless CMS** serving `blog`, `guide`, `news`, `docs`, and `changelog` for multiple external websites/projects from a single lightweight deployment.

## Tech Stack
- **SSR & Routing**: Astro 5 (`output: "server"`, `@astrojs/node` standalone adapter, `inlineStylesheets: "always"`).
- **API & MCP Layer**: Hono (`src/server/app.ts`) mounted at `/api/[...path]` (`src/pages/api/[...path].ts`).
- **Database**: SQLite via `@libsql/client` + Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`), with WAL mode and **FTS5** full-text search (`posts_fts`).
- **Admin UI**: React 19 Islands (`client:only="react"`) + Tailwind CSS + Lucide icons + Tiptap Rich Text Editor under `/nimda/*`.
- **Media / Assets**: Local disk storage (`UPLOAD_DIR`, default `./uploads`) with automatic WebP optimization via `sharp`.
- **AI Agent Integration**: Built-in MCP JSON-RPC 2.0 server at `/api/mcp` + stdio bridge (`mcp/stdio-bridge.mjs`).

## Key Directories
- `src/db/` — Drizzle schema (`schema.ts`), DB bootstrap & FTS5 sync (`index.ts`), read queries (`queries.ts`), write mutations & scheduled publish/view-flush worker (`mutations.ts`).
- `src/server/` — Hono REST API router (`app.ts`) and MCP tool/resource handler (`mcp.ts`).
- `src/lib/` — Auth (`auth.ts`), in-memory TTL cache + view buffer (`cache.ts`), site config (`config.ts`), multi-domain resolver (`domain-context.ts`), SEO/GEO helpers (`seo-geo.ts`), slug generator (`slug.ts`).
- `src/pages/` — Astro SSR pages:
  - `/` & `/[slug]` — Subdomain root blog (when `Host` matches a project with `basePath === "/"`) or redirect to `/nimda`.
  - `/blog/*` & `/site/[key]/*` — Embeddable/proxied blog views (`index`, `[slug]`, `sitemap.xml`, `llms.txt`).
  - `/nimda/*` — Protected Admin CMS (`/nimda`, `/nimda/login`, `/nimda/calendar`, `/nimda/post/*`, `/nimda/domain`, `/nimda/category`, `/nimda/assets`, `/nimda/guide`).
  - `/uploads/[name]` — Immutable static asset serving.
- `src/components/embed/` — 0 KB JS Astro SSR blog templates (`BlogListView.astro`, `BlogDetailView.astro`, `PluginHeadScripts.astro`, `PluginBodyScripts.astro`).
- `src/components/admin/` — React Islands for Admin CMS.

## Commands
- `npm run dev` — Start Astro dev server.
- `npm run typecheck` — Run `astro check && tsc --noEmit`.
- `npm run build` — Build production server (`./dist/server/entry.mjs`).
- `npm run start` — Run production server.

## Deep-Dive Docs
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Read-heavy caching, view buffering, multi-domain mounting, SEO/GEO.
- [API_AND_MCP.md](./API_AND_MCP.md) — Public/Admin REST endpoints, auth, backup, and MCP tools.
- [CONVENTIONS.md](./CONVENTIONS.md) — Coding standards and verification checklist.
