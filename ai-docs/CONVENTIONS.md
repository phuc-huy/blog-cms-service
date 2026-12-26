# Development Conventions

1. **Keep Public Pages Zero-JS**:
   - All public blog pages (`src/components/embed/*.astro`, `src/pages/blog/*`, `src/pages/site/[key]/*`, `src/pages/[slug].astro`) must remain pure Astro SSR components without React hydration.
   - Only lightweight inline `<script>` tags (e.g., view beacon, analytics plugins) are allowed on public pages.

2. **Admin UI Uses React Islands**:
   - Interactive Admin pages live in `src/pages/nimda/*.astro` wrapping `src/components/admin/*Client.tsx` with `client:only="react"`.
   - Do not reintroduce Next.js, Ant Design, DaisyUI, or Redux.

3. **Single Source of Truth for DB Logic**:
   - Put all read queries in `src/db/queries.ts` and all write operations in `src/db/mutations.ts` so Hono APIs, Astro SSR pages, and MCP tools share identical logic, FTS5 syncing, and cache invalidation.
   - Always import types with `import type` when `verbatimModuleSyntax` is active.

4. **Verification Before Finishing**:
   - Run `npm run typecheck && npm run build` after changes and verify `0 errors`.
