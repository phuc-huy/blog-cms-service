import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm"
import { client, db, ensureDb } from "./index"
import {
    assets,
    auditLogs,
    categories,
    comments,
    customRedirects,
    postProjects,
    postRevisions,
    posts,
    projects,
    slugRedirects,
    subscribers,
    users
} from "./schema"
import { cacheGet, cacheSet, getAllBufferedViews, getBufferedViews } from "@/lib/cache"

export interface ProjectPluginsConfig {
    gaId?: string
    gtmId?: string
    fbPixelId?: string
    clarityId?: string
    customHeadHtml?: string
    customBodyHtml?: string
}

import type { DomainIconSet } from "@/services/icons"

export interface ProjectThemeConfig {
    layout?: "grid" | "magazine" | "minimal"
    siteTitle?: string
    heroTitle?: string
    heroSubtitle?: string
    faviconUrl?: string
    icons?: DomainIconSet
    headerBg?: string
    headerText?: string
    navMenu?: { label: string; href: string; isExternal?: boolean }[]
    footerText?: string
    footerLinks?: { label: string; href: string }[]
    customCss?: string
    webhookUrl?: string
    plugins?: ProjectPluginsConfig
}

export interface ProjectDTO {
    id: string
    name: string
    key: string
    link: string
    description: string
    logoUrl: string
    color: string
    mountHost: string
    basePath: string
    themeConfig: ProjectThemeConfig
    createdAt: string
    updatedAt: string
    postCount?: number
    publishedCount?: number
    totalViews?: number
}

export interface CategoryDTO {
    id: string
    name: string
    slug: string
    description: string
    createdAt: string
    updatedAt: string
}

export interface PostSummaryDTO {
    id: string
    postId: string
    title: string
    slug: string
    description: string
    thumbnailUrl: string
    type: string
    tags: string[]
    status: string
    isFeatured: boolean
    views: number
    likes: number
    readingTime: number
    authorName: string
    author: { name: string; avatarUrl: string; bio: string }
    tldr: string
    scheduledAt: string | null
    publishedAt: string | null
    deletedAt: string | null
    createdAt: string
    updatedAt: string
    projects: { id: string; name: string; key: string; link: string; color: string }[]
    category: { id: string; name: string; slug: string } | null
}

export interface PostDetailDTO extends PostSummaryDTO {
    contentHtml: string
    faqs: { question: string; answer: string }[]
    seo: {
        meta_title?: string
        meta_description?: string
        keywords?: string[]
        canonical_url?: string
    }
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
    if (!raw) return fallback
    try {
        return JSON.parse(raw) as T
    } catch {
        return fallback
    }
}

type PostSummaryRow = Omit<typeof posts.$inferSelect, "contentHtml" | "faqsJson" | "seoJson">

async function hydratePosts(rawRows: PostSummaryRow[]): Promise<PostSummaryDTO[]> {
    if (rawRows.length === 0) return []
    const postIds = rawRows.map((r) => r.id)
    const catIds = Array.from(
        new Set(rawRows.map((r) => r.categoryId).filter((x): x is string => Boolean(x)))
    )
    const authorUserIds = Array.from(
        new Set(rawRows.map((r) => r.authorUserId).filter((x): x is string => Boolean(x)))
    )

    const [ppRows, catRows, userRows] = await Promise.all([
        db
            .select({
                postId: postProjects.postId,
                id: projects.id,
                name: projects.name,
                key: projects.key,
                link: projects.link,
                color: projects.color
            })
            .from(postProjects)
            .innerJoin(projects, eq(postProjects.projectId, projects.id))
            .where(inArray(postProjects.postId, postIds)),
        catIds.length > 0
            ? db
                  .select({ id: categories.id, name: categories.name, slug: categories.slug })
                  .from(categories)
                  .where(inArray(categories.id, catIds))
            : Promise.resolve([]),
        authorUserIds.length > 0
            ? db
                  .select({
                      id: users.id,
                      displayName: users.displayName,
                      avatarUrl: users.avatarUrl,
                      bio: users.bio
                  })
                  .from(users)
                  .where(inArray(users.id, authorUserIds))
            : Promise.resolve([])
    ])

    const projMap = new Map<string, PostSummaryDTO["projects"]>()
    for (const row of ppRows) {
        const list = projMap.get(row.postId) || []
        list.push({
            id: row.id,
            name: row.name,
            key: row.key,
            link: row.link,
            color: row.color
        })
        projMap.set(row.postId, list)
    }

    const catMap = new Map<string, { id: string; name: string; slug: string }>()
    for (const c of catRows) {
        catMap.set(c.id, c)
    }

    const userMap = new Map<string, { name: string; avatarUrl: string; bio: string }>()
    for (const u of userRows) {
        userMap.set(u.id, { name: u.displayName, avatarUrl: u.avatarUrl, bio: u.bio })
    }

    return rawRows.map((r) => {
        const uProfile = r.authorUserId ? userMap.get(r.authorUserId) : undefined
        return {
            id: r.id,
            postId: r.postId,
            title: r.title,
            slug: r.slug,
            description: r.description,
            thumbnailUrl: r.thumbnailUrl,
            type: r.type,
            tags: safeJsonParse<string[]>(r.tagsJson, []),
            status: r.status,
            isFeatured: r.isFeatured,
            views: r.views,
            likes: r.likes ?? 0,
            readingTime: r.readingTime,
            authorName: r.authorName,
            author: {
                name: r.authorName || uProfile?.name || "Editorial Team",
                avatarUrl: uProfile?.avatarUrl || "",
                bio: uProfile?.bio || ""
            },
            tldr: r.tldr,
            scheduledAt: r.scheduledAt,
            publishedAt: r.publishedAt,
            deletedAt: r.deletedAt,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
            projects: projMap.get(r.id) || [],
            category: r.categoryId ? catMap.get(r.categoryId) || null : null
        }
    })
}

export async function listProjectsWithStats(onlyPublished = true): Promise<ProjectDTO[]> {
    await ensureDb()
    const cacheKey = `projects:list:${onlyPublished ? "pub" : "all"}`
    const cached = await cacheGet<ProjectDTO[]>(cacheKey)
    if (cached) return cached

    const [projRows, statsRes] = await Promise.all([
        db.select().from(projects).orderBy(desc(projects.createdAt)),
        client.execute(
            onlyPublished
                ? `SELECT pp.project_id, COUNT(*) as post_count, SUM(p.views) as total_views
                   FROM post_projects pp
                   JOIN posts p ON p.id = pp.post_id
                   WHERE p.status = 'published'
                   GROUP BY pp.project_id`
                : `SELECT pp.project_id,
                          COUNT(*) as post_count,
                          SUM(CASE WHEN p.status = 'published' THEN 1 ELSE 0 END) as published_count,
                          SUM(p.views) as total_views
                   FROM post_projects pp
                   JOIN posts p ON p.id = pp.post_id
                   GROUP BY pp.project_id`
        )
    ])

    const statsMap = new Map<string, { postCount: number; publishedCount: number; totalViews: number }>()
    for (const row of statsRes.rows) {
        statsMap.set(String(row.project_id), {
            postCount: Number(row.post_count || 0),
            publishedCount: Number(row.published_count ?? row.post_count ?? 0),
            totalViews: Number(row.total_views || 0)
        })
    }

    const result = projRows.map((p) => ({
        ...p,
        themeConfig: safeJsonParse<ProjectThemeConfig>(p.themeConfigJson, {}),
        ...(statsMap.get(p.id) || { postCount: 0, publishedCount: 0, totalViews: 0 })
    }))

    await cacheSet(cacheKey, result, 180)
    return result
}

function hydrateProject(row: typeof projects.$inferSelect): ProjectDTO {
    return {
        ...row,
        themeConfig: safeJsonParse<ProjectThemeConfig>(row.themeConfigJson, {})
    }
}

export async function getProjectByKey(key: string): Promise<ProjectDTO | null> {
    await ensureDb()
    const [row] = await db.select().from(projects).where(eq(projects.key, key.toLowerCase())).limit(1)
    return row ? hydrateProject(row) : null
}

export async function resolveProjectFromRequest(
    request: Request,
    url: URL,
    explicitKey?: string
): Promise<ProjectDTO | null> {
    await ensureDb()
    if (explicitKey) {
        return getProjectByKey(explicitKey)
    }

    const headerKey = request.headers.get("x-project-key")?.trim()
    if (headerKey) {
        const found = await getProjectByKey(headerKey)
        if (found) return found
    }

    const queryKey = url.searchParams.get("project")?.trim()
    if (queryKey) {
        const found = await getProjectByKey(queryKey)
        if (found) return found
    }

    const forwardedHost = (
        request.headers.get("x-forwarded-host") ||
        request.headers.get("host") ||
        ""
    )
        .split(",")[0]
        .trim()
        .toLowerCase()
        .replace(/:\d+$/, "")

    if (forwardedHost) {
        const allProjects = await db.select().from(projects)
        // 1. Exact match on mountHost (e.g. blog.bccd.com or abc.com)
        for (const p of allProjects) {
            const mh = (p.mountHost || "").trim().toLowerCase()
            if (mh && (mh === forwardedHost || `www.${mh}` === forwardedHost || mh === `www.${forwardedHost}`)) {
                return hydrateProject(p)
            }
        }
        // 2. Fallback match on project.link hostname
        for (const p of allProjects) {
            try {
                const projHost = new URL(p.link).hostname.toLowerCase()
                if (projHost === forwardedHost || `www.${projHost}` === forwardedHost || projHost === `www.${forwardedHost}`) {
                    return hydrateProject(p)
                }
            } catch {
                // ignore invalid URL
            }
        }
    }

    return null
}

export async function listCategories(): Promise<CategoryDTO[]> {
    await ensureDb()
    const cacheKey = "categories:list"
    const cached = await cacheGet<CategoryDTO[]>(cacheKey)
    if (cached) return cached

    const rows = await db.select().from(categories).orderBy(categories.name)
    await cacheSet(cacheKey, rows, 300)
    return rows
}

export type PostSortOption = "latest" | "oldest" | "popular" | "views_asc" | "title_asc"

export interface QueryPostsOptions {
    projectKey?: string
    projectId?: string
    categorySlug?: string
    categoryId?: string
    type?: string
    status?: "published" | "draft" | "all"
    trashedOnly?: boolean
    tag?: string
    author?: string
    q?: string
    dateFrom?: string
    dateTo?: string
    sort?: PostSortOption
    page?: number
    limit?: number
}

export async function queryPosts(opts: QueryPostsOptions = {}) {
    await ensureDb()
    const page = Math.max(1, opts.page || 1)
    const limit = Math.min(50, Math.max(1, opts.limit || 12))
    const status = opts.status ?? "published"
    const validSorts: PostSortOption[] = ["latest", "oldest", "popular", "views_asc", "title_asc"]
    const sort: PostSortOption = validSorts.includes(opts.sort as PostSortOption)
        ? (opts.sort as PostSortOption)
        : "latest"

    const cacheKey = `posts:q:${JSON.stringify({ ...opts, page, limit, status, sort })}`
    const cached = await cacheGet<{
        data: PostSummaryDTO[]
        page: number
        limit: number
        total: number
        totalPages: number
    }>(cacheKey)
    if (cached) return cached

    const conditions = []

    if (opts.trashedOnly) {
        conditions.push(isNotNull(posts.deletedAt))
    } else {
        conditions.push(isNull(posts.deletedAt))
    }

    if (status !== "all" && !opts.trashedOnly) {
        conditions.push(eq(posts.status, status))
    }

    if (opts.type && ["blog", "guide", "news", "docs", "changelog"].includes(opts.type)) {
        conditions.push(eq(posts.type, opts.type))
    }

    if (opts.categoryId) {
        conditions.push(eq(posts.categoryId, opts.categoryId))
    } else if (opts.categorySlug) {
        const [cat] = await db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.slug, opts.categorySlug))
            .limit(1)
        if (!cat) {
            return { data: [], page, limit, total: 0, totalPages: 0 }
        }
        conditions.push(eq(posts.categoryId, cat.id))
    }

    if (opts.projectId) {
        const pp = await db
            .select({ postId: postProjects.postId })
            .from(postProjects)
            .where(eq(postProjects.projectId, opts.projectId))
        if (pp.length === 0) return { data: [], page, limit, total: 0, totalPages: 0 }
        conditions.push(inArray(posts.id, pp.map((x) => x.postId)))
    } else if (opts.projectKey) {
        const [proj] = await db
            .select({ id: projects.id })
            .from(projects)
            .where(eq(projects.key, opts.projectKey.toLowerCase()))
            .limit(1)
        if (!proj) return { data: [], page, limit, total: 0, totalPages: 0 }
        const pp = await db
            .select({ postId: postProjects.postId })
            .from(postProjects)
            .where(eq(postProjects.projectId, proj.id))
        if (pp.length === 0) return { data: [], page, limit, total: 0, totalPages: 0 }
        conditions.push(inArray(posts.id, pp.map((x) => x.postId)))
    }

    if (opts.tag) {
        conditions.push(sql`${posts.tagsJson} LIKE ${`%"${opts.tag}"%`}`)
    }

    if (opts.author?.trim()) {
        conditions.push(sql`LOWER(${posts.authorName}) = LOWER(${opts.author.trim()})`)
    }

    if (opts.dateFrom?.trim()) {
        const fromIso = new Date(`${opts.dateFrom.trim()}T00:00:00.000Z`).toISOString()
        conditions.push(gte(posts.createdAt, fromIso))
    }

    if (opts.dateTo?.trim()) {
        const toIso = new Date(`${opts.dateTo.trim()}T23:59:59.999Z`).toISOString()
        conditions.push(lte(posts.createdAt, toIso))
    }

    if (opts.q && opts.q.trim()) {
        const term = opts.q.trim().replace(/['"]/g, " ")
        const tokens = term
            .split(/\s+/)
            .filter(Boolean)
            .map((t) => `"${t}"*`)
            .join(" ")
        if (tokens) {
            try {
                const ftsRes = await client.execute({
                    sql: "SELECT post_id FROM posts_fts WHERE posts_fts MATCH ? LIMIT 200",
                    args: [tokens]
                })
                const matchedIds = ftsRes.rows.map((r) => String(r.post_id))
                if (matchedIds.length === 0) {
                    return { data: [], page, limit, total: 0, totalPages: 0 }
                }
                conditions.push(inArray(posts.id, matchedIds))
            } catch {
                const likeTerm = `%${opts.q.trim()}%`
                conditions.push(
                    sql`(${posts.title} LIKE ${likeTerm} OR ${posts.description} LIKE ${likeTerm})`
                )
            }
        }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined
    const orderBy =
        sort === "popular"
            ? [desc(posts.views), desc(posts.publishedAt), desc(posts.createdAt)]
            : sort === "views_asc"
              ? [asc(posts.views), desc(posts.createdAt)]
              : sort === "oldest"
                ? [asc(posts.createdAt)]
                : sort === "title_asc"
                  ? [asc(posts.title)]
                  : [desc(posts.isFeatured), desc(posts.publishedAt), desc(posts.createdAt)]

    const [rows, countRes] = await Promise.all([
        db
            .select({
                id: posts.id,
                postId: posts.postId,
                title: posts.title,
                slug: posts.slug,
                description: posts.description,
                thumbnailUrl: posts.thumbnailUrl,
                type: posts.type,
                tagsJson: posts.tagsJson,
                categoryId: posts.categoryId,
                status: posts.status,
                isFeatured: posts.isFeatured,
                views: posts.views,
                likes: posts.likes,
                readingTime: posts.readingTime,
                authorName: posts.authorName,
                authorUserId: posts.authorUserId,
                tldr: posts.tldr,
                scheduledAt: posts.scheduledAt,
                publishedAt: posts.publishedAt,
                deletedAt: posts.deletedAt,
                createdAt: posts.createdAt,
                updatedAt: posts.updatedAt
            })
            .from(posts)
            .where(whereClause)
            .orderBy(...orderBy)
            .limit(limit)
            .offset((page - 1) * limit),
        db
            .select({ count: sql<number>`count(*)` })
            .from(posts)
            .where(whereClause)
    ])

    const total = Number(countRes[0]?.count || 0)
    const hydrated = await hydratePosts(rows)
    const buf = await getAllBufferedViews()
    const withLiveViews = hydrated.map((p) => ({
        ...p,
        views: p.views + (buf.get(p.id) || 0)
    }))
    const result = {
        data: withLiveViews,
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
    }

    await cacheSet(cacheKey, result, 120)
    return result
}

export async function getPostBySlugOrId(
    slugOrId: string,
    includeDraft = false
): Promise<PostDetailDTO | null> {
    await ensureDb()
    const cacheKey = `posts:detail:${slugOrId}:${includeDraft ? "all" : "pub"}`
    const cached = await cacheGet<PostDetailDTO>(cacheKey)
    if (cached) {
        return {
            ...cached,
            views: cached.views + (await getBufferedViews(cached.id))
        }
    }

    const condition = includeDraft
        ? sql`(${posts.slug} = ${slugOrId} OR ${posts.id} = ${slugOrId})`
        : and(
              sql`(${posts.slug} = ${slugOrId} OR ${posts.id} = ${slugOrId})`,
              eq(posts.status, "published"),
              isNull(posts.deletedAt)
          )

    const [row] = await db.select().from(posts).where(condition).limit(1)
    if (!row) return null

    const [summary] = await hydratePosts([row])
    const detail: PostDetailDTO = {
        ...summary,
        contentHtml: row.contentHtml,
        faqs: safeJsonParse<{ question: string; answer: string }[]>(row.faqsJson, []),
        seo: safeJsonParse(row.seoJson, {})
    }

    if (!includeDraft) {
        await cacheSet(cacheKey, detail, 180)
    }
    return {
        ...detail,
        views: detail.views + (await getBufferedViews(detail.id))
    }
}

export async function getRedirectTargetSlug(oldSlug: string): Promise<string | null> {
    await ensureDb()
    const [row] = await db
        .select({ slug: posts.slug })
        .from(slugRedirects)
        .innerJoin(posts, eq(slugRedirects.postId, posts.id))
        .where(and(eq(slugRedirects.oldSlug, oldSlug), eq(posts.status, "published")))
        .limit(1)
    return row?.slug || null
}

export async function getHubStats() {
    await ensureDb()
    const [postCounts, viewsRes, projCount, catCount, assetCount, byTypeRes, byProject, topPostsRaw] =
        await Promise.all([
            client.execute(
                `SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
                    SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft
                 FROM posts`
            ),
            client.execute(`SELECT COALESCE(SUM(views), 0) as total_views FROM posts`),
            client.execute(`SELECT COUNT(*) as c FROM projects`),
            client.execute(`SELECT COUNT(*) as c FROM categories`),
            client.execute(`SELECT COUNT(*) as c FROM assets`),
            client.execute(
                `SELECT type, COUNT(*) as count, COALESCE(SUM(views), 0) as views FROM posts GROUP BY type`
            ),
            listProjectsWithStats(false),
            db.select().from(posts).orderBy(desc(posts.views), desc(posts.createdAt)).limit(8)
        ])

    const buf = await getAllBufferedViews()
    let bufferedTotal = 0
    for (const v of buf.values()) bufferedTotal += v

    const topPosts = (await hydratePosts(topPostsRaw)).map((p) => ({
        ...p,
        views: p.views + (buf.get(p.id) || 0)
    }))

    return {
        summary: {
            totalPosts: Number(postCounts.rows[0]?.total || 0),
            publishedPosts: Number(postCounts.rows[0]?.published || 0),
            draftPosts: Number(postCounts.rows[0]?.draft || 0),
            totalDomains: Number(projCount.rows[0]?.c || 0),
            totalCategories: Number(catCount.rows[0]?.c || 0),
            totalAssets: Number(assetCount.rows[0]?.c || 0),
            totalViews: Number(viewsRes.rows[0]?.total_views || 0) + bufferedTotal
        },
        byType: byTypeRes.rows.map((r) => ({
            type: String(r.type || "blog"),
            count: Number(r.count || 0),
            views: Number(r.views || 0)
        })),
        byProject: byProject.map((p) => ({
            id: p.id,
            name: p.name,
            key: p.key,
            color: p.color,
            count: p.postCount || 0,
            publishedCount: p.publishedCount || 0,
            views: p.totalViews || 0
        })),
        topPosts
    }
}

export async function listAssetsQuery(opts: {
    search?: string
    kind?: string
    projectId?: string
    page?: number
    limit?: number
}) {
    await ensureDb()
    const page = Math.max(1, opts.page || 1)
    const limit = Math.min(60, Math.max(1, opts.limit || 24))
    const conditions = []

    if (opts.search?.trim()) {
        const like = `%${opts.search.trim()}%`
        conditions.push(sql`(${assets.originalName} LIKE ${like} OR ${assets.alt} LIKE ${like})`)
    }
    if (opts.kind === "image") {
        conditions.push(sql`${assets.mimeType} LIKE 'image/%'`)
    } else if (opts.kind === "document") {
        conditions.push(sql`${assets.mimeType} NOT LIKE 'image/%'`)
    }
    if (opts.projectId) {
        conditions.push(eq(assets.projectId, opts.projectId))
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countRes] = await Promise.all([
        db
            .select()
            .from(assets)
            .where(whereClause)
            .orderBy(desc(assets.createdAt))
            .limit(limit)
            .offset((page - 1) * limit),
        db
            .select({ count: sql<number>`count(*)` })
            .from(assets)
            .where(whereClause)
    ])

    const total = Number(countRes[0]?.count || 0)
    return {
        data: rows,
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
    }
}

export async function listPostRevisions(postId: string) {
    await ensureDb()
    return db
        .select()
        .from(postRevisions)
        .where(eq(postRevisions.postId, postId))
        .orderBy(desc(postRevisions.createdAt))
        .limit(20)
}

export async function listUsers() {
    await ensureDb()
    return db
        .select({
            id: users.id,
            username: users.username,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
            bio: users.bio,
            role: users.role,
            isActive: users.isActive,
            createdAt: users.createdAt
        })
        .from(users)
        .orderBy(desc(users.createdAt))
}

export async function listProjectAuthors(projectId: string): Promise<string[]> {
    await ensureDb()
    const cacheKey = `authors:${projectId}`
    const cached = await cacheGet<string[]>(cacheKey)
    if (cached) return cached

    const res = await client.execute({
        sql: `SELECT DISTINCT p.author_name
              FROM posts p
              JOIN post_projects pp ON pp.post_id = p.id
              WHERE pp.project_id = ? AND p.status = 'published' AND p.deleted_at IS NULL AND p.author_name != ''
              ORDER BY p.author_name ASC`,
        args: [projectId]
    })
    const list = res.rows.map((r) => String(r.author_name)).filter(Boolean)
    await cacheSet(cacheKey, list, 180)
    return list
}

export async function getUserByUsername(username: string) {
    await ensureDb()
    const [u] = await db
        .select()
        .from(users)
        .where(eq(users.username, username.trim().toLowerCase()))
        .limit(1)
    return u || null
}

export async function listApprovedComments(postId: string) {
    await ensureDb()
    return db
        .select({
            id: comments.id,
            authorName: comments.authorName,
            content: comments.content,
            createdAt: comments.createdAt
        })
        .from(comments)
        .where(and(eq(comments.postId, postId), eq(comments.status, "approved")))
        .orderBy(desc(comments.createdAt))
        .limit(100)
}

export async function listAllComments(statusFilter?: string) {
    await ensureDb()
    const whereClause = statusFilter ? eq(comments.status, statusFilter) : undefined
    return db
        .select({
            id: comments.id,
            postId: comments.postId,
            postTitle: posts.title,
            postSlug: posts.slug,
            authorName: comments.authorName,
            authorEmail: comments.authorEmail,
            content: comments.content,
            status: comments.status,
            createdAt: comments.createdAt
        })
        .from(comments)
        .leftJoin(posts, eq(comments.postId, posts.id))
        .where(whereClause)
        .orderBy(desc(comments.createdAt))
        .limit(200)
}

export async function listSubscribers(projectId?: string) {
    await ensureDb()
    const whereClause = projectId ? eq(subscribers.projectId, projectId) : undefined
    return db
        .select({
            id: subscribers.id,
            projectId: subscribers.projectId,
            projectName: projects.name,
            email: subscribers.email,
            name: subscribers.name,
            createdAt: subscribers.createdAt
        })
        .from(subscribers)
        .leftJoin(projects, eq(subscribers.projectId, projects.id))
        .where(whereClause)
        .orderBy(desc(subscribers.createdAt))
        .limit(500)
}

export async function listCustomRedirects(projectId?: string) {
    await ensureDb()
    const whereClause = projectId ? eq(customRedirects.projectId, projectId) : undefined
    return db
        .select({
            id: customRedirects.id,
            projectId: customRedirects.projectId,
            projectName: projects.name,
            fromPath: customRedirects.fromPath,
            toUrl: customRedirects.toUrl,
            statusCode: customRedirects.statusCode,
            hits: customRedirects.hits,
            isActive: customRedirects.isActive,
            createdAt: customRedirects.createdAt
        })
        .from(customRedirects)
        .leftJoin(projects, eq(customRedirects.projectId, projects.id))
        .where(whereClause)
        .orderBy(desc(customRedirects.createdAt))
}

export async function findCustomRedirect(projectId: string | null, rawPath: string) {
    await ensureDb()
    const normalized = `/${rawPath.replace(/^\/+/, "").replace(/\/+$/, "")}`.toLowerCase()
    const rows = await db
        .select()
        .from(customRedirects)
        .where(and(eq(customRedirects.isActive, true), sql`LOWER(${customRedirects.fromPath}) = ${normalized}`))

    if (rows.length === 0) return null
    const exactProj = projectId ? rows.find((r) => r.projectId === projectId) : undefined
    return exactProj || rows.find((r) => !r.projectId) || null
}

export async function listAuditLogs(limit = 150) {
    await ensureDb()
    return db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(Math.min(500, limit))
}
