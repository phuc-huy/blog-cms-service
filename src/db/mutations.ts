import fs from "node:fs"
import path from "node:path"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import sharp from "sharp"
import { db, client, ensureDb, removePostFts, syncPostFts } from "./index"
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
import { cacheDelPrefix, drainViewBuffer } from "@/lib/cache"
import { hashPassword } from "@/lib/auth"
import { generateSlug, genShortId, newUuid } from "@/lib/slug"
import { calculateReadingTime } from "@/lib/seo-geo"

export const getUploadDir = () =>
    process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads")

async function ensureUniquePostSlug(title: string, excludeId?: string): Promise<string> {
    const base = generateSlug(title) || `post-${genShortId(6)}`
    let candidate = base
    let counter = 1
    while (true) {
        const [existing] = await db
            .select({ id: posts.id })
            .from(posts)
            .where(eq(posts.slug, candidate))
            .limit(1)
        if (!existing || existing.id === excludeId) return candidate
        counter++
        candidate = `${base}-${counter}`
    }
}

export async function createProject(input: {
    name: string
    key: string
    link: string
    description?: string
    logoUrl?: string
    color?: string
    mountHost?: string
    basePath?: string
    themeConfig?: Record<string, unknown>
}) {
    await ensureDb()
    const key = input.key.trim().toLowerCase()
    const [existing] = await db.select().from(projects).where(eq(projects.key, key)).limit(1)
    if (existing) {
        throw Object.assign(new Error("Key đã tồn tại"), { status: 409 })
    }

    const now = new Date().toISOString()
    const row = {
        id: newUuid(),
        name: input.name.trim(),
        key,
        link: input.link.trim(),
        description: (input.description || "").trim(),
        logoUrl: (input.logoUrl || "").trim(),
        color: input.color || "#2563eb",
        mountHost: (input.mountHost || "").trim().toLowerCase(),
        basePath: (input.basePath || "/blog").trim() || "/blog",
        themeConfigJson: JSON.stringify(input.themeConfig || {}),
        createdAt: now,
        updatedAt: now
    }
    await db.insert(projects).values(row)
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("posts:")
    return { ...row, themeConfig: input.themeConfig || {} }
}

export async function updateProject(
    id: string,
    input: Partial<{
        name: string
        key: string
        link: string
        description: string
        logoUrl: string
        color: string
        mountHost: string
        basePath: string
        themeConfig: Record<string, unknown>
    }>
) {
    await ensureDb()
    const [current] = await db.select().from(projects).where(eq(projects.id, id)).limit(1)
    if (!current) throw Object.assign(new Error("Dự án không tìm thấy"), { status: 404 })

    const nextKey = input.key ? input.key.trim().toLowerCase() : current.key
    if (nextKey !== current.key) {
        const [dup] = await db.select().from(projects).where(eq(projects.key, nextKey)).limit(1)
        if (dup && dup.id !== id) {
            throw Object.assign(new Error("Key đã tồn tại"), { status: 409 })
        }
    }

    const updated = {
        name: input.name?.trim() ?? current.name,
        key: nextKey,
        link: input.link?.trim() ?? current.link,
        description: input.description ?? current.description,
        logoUrl: input.logoUrl ?? current.logoUrl,
        color: input.color ?? current.color,
        mountHost: input.mountHost !== undefined ? input.mountHost.trim().toLowerCase() : current.mountHost,
        basePath: input.basePath !== undefined ? input.basePath.trim() || "/blog" : current.basePath,
        themeConfigJson:
            input.themeConfig !== undefined
                ? JSON.stringify(input.themeConfig)
                : current.themeConfigJson,
        updatedAt: new Date().toISOString()
    }

    await db.update(projects).set(updated).where(eq(projects.id, id))
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("posts:")
    return {
        ...current,
        ...updated,
        themeConfig: input.themeConfig ?? JSON.parse(current.themeConfigJson || "{}")
    }
}

export async function deleteProject(id: string) {
    await ensureDb()
    const [current] = await db.select().from(projects).where(eq(projects.id, id)).limit(1)
    if (!current) throw Object.assign(new Error("Dự án không tìm thấy"), { status: 404 })
    await db.delete(projects).where(eq(projects.id, id))
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("posts:")
}

export async function createCategory(input: { name: string; description?: string }) {
    await ensureDb()
    const base = generateSlug(input.name) || `cat-${genShortId(4)}`
    let slug = base
    let counter = 1
    while (true) {
        const [dup] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1)
        if (!dup) break
        counter++
        slug = `${base}-${counter}`
    }

    const now = new Date().toISOString()
    const row = {
        id: newUuid(),
        name: input.name.trim(),
        slug,
        description: (input.description || "").trim(),
        createdAt: now,
        updatedAt: now
    }
    await db.insert(categories).values(row)
    await cacheDelPrefix("categories:")
    return row
}

export async function updateCategory(id: string, input: { name?: string; description?: string }) {
    await ensureDb()
    const [current] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
    if (!current) throw Object.assign(new Error("Danh mục không tìm thấy"), { status: 404 })

    let slug = current.slug
    if (input.name && input.name.trim() !== current.name) {
        const base = generateSlug(input.name) || `cat-${genShortId(4)}`
        slug = base
        let counter = 1
        while (true) {
            const [dup] = await db
                .select()
                .from(categories)
                .where(eq(categories.slug, slug))
                .limit(1)
            if (!dup || dup.id === id) break
            counter++
            slug = `${base}-${counter}`
        }
    }

    const updated = {
        name: input.name?.trim() ?? current.name,
        slug,
        description: input.description ?? current.description,
        updatedAt: new Date().toISOString()
    }
    await db.update(categories).set(updated).where(eq(categories.id, id))
    await cacheDelPrefix("categories:")
    await cacheDelPrefix("posts:")
    return { ...current, ...updated }
}

export async function deleteCategory(id: string) {
    await ensureDb()
    await db.delete(categories).where(eq(categories.id, id))
    await cacheDelPrefix("categories:")
    await cacheDelPrefix("posts:")
}

export interface CreatePostInput {
    title: string
    slug?: string
    description: string
    contentHtml: string
    thumbnailUrl?: string
    type?: string
    tags?: string[]
    projectIds?: string[]
    projectKeys?: string[]
    categoryId?: string | null
    categorySlug?: string | null
    status?: string
    isFeatured?: boolean
    authorName?: string
    authorUserId?: string | null
    tldr?: string
    faqs?: { question: string; answer: string }[]
    seo?: Record<string, unknown>
    scheduledAt?: string | null
}

async function resolveProjectIds(input: { projectIds?: string[]; projectKeys?: string[] }) {
    const ids = new Set<string>(input.projectIds || [])
    if (input.projectKeys && input.projectKeys.length > 0) {
        const keys = input.projectKeys.map((k) => k.trim().toLowerCase()).filter(Boolean)
        if (keys.length > 0) {
            const rows = await db
                .select({ id: projects.id })
                .from(projects)
                .where(inArray(projects.key, keys))
            for (const r of rows) ids.add(r.id)
        }
    }
    return Array.from(ids)
}

export async function createPost(input: CreatePostInput) {
    await ensureDb()
    const id = newUuid()
    const postId = genShortId(8)
    const slug = await ensureUniquePostSlug(input.slug?.trim() || input.title)
    const now = new Date().toISOString()
    const status = input.status === "published" ? "published" : "draft"
    const tags = (input.tags || []).map((t) => t.trim()).filter(Boolean)

    let categoryId = input.categoryId || null
    if (!categoryId && input.categorySlug) {
        const [cat] = await db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.slug, input.categorySlug))
            .limit(1)
        categoryId = cat?.id || null
    }

    const row = {
        id,
        postId,
        title: input.title.trim(),
        slug,
        description: input.description.trim(),
        contentHtml: input.contentHtml,
        thumbnailUrl: (input.thumbnailUrl || "").trim(),
        type: input.type || "blog",
        tagsJson: JSON.stringify(tags),
        categoryId,
        status,
        isFeatured: Boolean(input.isFeatured),
        views: 0,
        readingTime: calculateReadingTime(input.contentHtml),
        authorName: (input.authorName || "Editorial Team").trim(),
        authorUserId: input.authorUserId || null,
        tldr: (input.tldr || "").trim(),
        faqsJson: JSON.stringify(input.faqs || []),
        seoJson: JSON.stringify(input.seo || {}),
        scheduledAt: status === "draft" && input.scheduledAt ? input.scheduledAt : null,
        publishedAt: status === "published" ? now : null,
        createdAt: now,
        updatedAt: now
    }

    await db.insert(posts).values(row)

    const projIds = await resolveProjectIds(input)
    if (projIds.length > 0) {
        await db
            .insert(postProjects)
            .values(projIds.map((pid) => ({ postId: id, projectId: pid })))
            .onConflictDoNothing()
    }

    await syncPostFts({
        id,
        title: row.title,
        description: row.description,
        tags,
        tldr: row.tldr
    })

    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    if (status === "published") {
        firePublishWebhooks(id, row).catch(() => {})
    }
    return row
}

export async function updatePost(
    idOrSlug: string,
    input: Partial<CreatePostInput> & { editedBy?: string }
) {
    await ensureDb()
    const [current] = await db
        .select()
        .from(posts)
        .where(sql`(${posts.id} = ${idOrSlug} OR ${posts.slug} = ${idOrSlug})`)
        .limit(1)

    if (!current) throw Object.assign(new Error("Post not found"), { status: 404 })

    const now = new Date().toISOString()

    // Save revision snapshot before overwriting if content or title changed
    if (
        (input.contentHtml !== undefined && input.contentHtml !== current.contentHtml) ||
        (input.title !== undefined && input.title.trim() !== current.title)
    ) {
        await db.insert(postRevisions).values({
            id: newUuid(),
            postId: current.id,
            title: current.title,
            description: current.description,
            contentHtml: current.contentHtml,
            editedBy: input.editedBy || "Admin",
            createdAt: now
        })
    }

    const nextTitle = input.title?.trim() ?? current.title
    let slug = current.slug
    if (input.slug !== undefined && input.slug.trim() && input.slug.trim() !== current.slug) {
        slug = await ensureUniquePostSlug(input.slug.trim(), current.id)
    } else if (
        input.slug === undefined &&
        input.title &&
        input.title.trim() !== current.title
    ) {
        slug = await ensureUniquePostSlug(nextTitle, current.id)
    }

    const nextContent = input.contentHtml ?? current.contentHtml
    const nextStatus = input.status
        ? input.status === "published"
            ? "published"
            : "draft"
        : current.status

    const publishedAt =
        nextStatus === "published" && !current.publishedAt ? now : current.publishedAt

    let nextCategoryId = current.categoryId
    if (input.categoryId !== undefined) {
        nextCategoryId = input.categoryId || null
    } else if (input.categorySlug !== undefined) {
        if (!input.categorySlug) {
            nextCategoryId = null
        } else {
            const [cat] = await db
                .select({ id: categories.id })
                .from(categories)
                .where(eq(categories.slug, input.categorySlug))
                .limit(1)
            nextCategoryId = cat?.id || null
        }
    }

    const tags =
        input.tags !== undefined
            ? input.tags.map((t) => t.trim()).filter(Boolean)
            : (JSON.parse(current.tagsJson || "[]") as string[])

    const nextTldr = input.tldr !== undefined ? input.tldr.trim() : current.tldr
    const nextDesc = input.description !== undefined ? input.description.trim() : current.description

    const nextScheduledAt =
        nextStatus === "published"
            ? null
            : input.scheduledAt !== undefined
              ? input.scheduledAt || null
              : current.scheduledAt

    const updated = {
        title: nextTitle,
        slug,
        description: nextDesc,
        contentHtml: nextContent,
        thumbnailUrl:
            input.thumbnailUrl !== undefined ? input.thumbnailUrl.trim() : current.thumbnailUrl,
        type: input.type ?? current.type,
        tagsJson: JSON.stringify(tags),
        categoryId: nextCategoryId,
        status: nextStatus,
        isFeatured: input.isFeatured !== undefined ? Boolean(input.isFeatured) : current.isFeatured,
        readingTime: calculateReadingTime(nextContent),
        authorName: input.authorName !== undefined ? input.authorName.trim() : current.authorName,
        tldr: nextTldr,
        faqsJson: input.faqs !== undefined ? JSON.stringify(input.faqs) : current.faqsJson,
        seoJson: input.seo !== undefined ? JSON.stringify(input.seo) : current.seoJson,
        scheduledAt: nextScheduledAt,
        publishedAt,
        updatedAt: now
    }

    await db.update(posts).set(updated).where(eq(posts.id, current.id))

    // Save 301 redirect if slug changed
    if (slug !== current.slug) {
        await db
            .insert(slugRedirects)
            .values({ oldSlug: current.slug, postId: current.id, createdAt: now })
            .onConflictDoNothing()
        await db.delete(slugRedirects).where(eq(slugRedirects.oldSlug, slug))
    }

    if (input.projectIds !== undefined || input.projectKeys !== undefined) {
        await db.delete(postProjects).where(eq(postProjects.postId, current.id))
        const projIds = await resolveProjectIds(input)
        if (projIds.length > 0) {
            await db
                .insert(postProjects)
                .values(projIds.map((pid) => ({ postId: current.id, projectId: pid })))
                .onConflictDoNothing()
        }
    }

    await syncPostFts({
        id: current.id,
        title: updated.title,
        description: updated.description,
        tags,
        tldr: updated.tldr
    })

    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    if (current.status === "draft" && nextStatus === "published") {
        firePublishWebhooks(current.id, { ...current, ...updated }).catch(() => {})
    }
    return { ...current, ...updated }
}

export async function softDeletePost(idOrSlug: string) {
    await ensureDb()
    const [current] = await db
        .select()
        .from(posts)
        .where(sql`(${posts.id} = ${idOrSlug} OR ${posts.slug} = ${idOrSlug})`)
        .limit(1)
    if (!current) throw Object.assign(new Error("Post not found"), { status: 404 })
    const now = new Date().toISOString()
    await db.update(posts).set({ deletedAt: now, updatedAt: now }).where(eq(posts.id, current.id))
    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    return { id: current.id }
}

export async function restorePost(id: string) {
    await ensureDb()
    const now = new Date().toISOString()
    await db.update(posts).set({ deletedAt: null, updatedAt: now }).where(eq(posts.id, id))
    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
}

export async function duplicatePost(id: string, authorUserId?: string | null) {
    await ensureDb()
    const [src] = await db.select().from(posts).where(eq(posts.id, id)).limit(1)
    if (!src) throw Object.assign(new Error("Post not found"), { status: 404 })

    const pp = await db
        .select({ projectId: postProjects.projectId })
        .from(postProjects)
        .where(eq(postProjects.postId, src.id))

    return createPost({
        title: `${src.title} (Bản sao)`,
        description: src.description,
        contentHtml: src.contentHtml,
        thumbnailUrl: src.thumbnailUrl,
        type: src.type,
        tags: JSON.parse(src.tagsJson || "[]"),
        projectIds: pp.map((x) => x.projectId),
        categoryId: src.categoryId,
        status: "draft",
        isFeatured: false,
        authorName: src.authorName,
        authorUserId: authorUserId ?? src.authorUserId,
        tldr: src.tldr,
        faqs: JSON.parse(src.faqsJson || "[]"),
        seo: JSON.parse(src.seoJson || "{}")
    })
}

export async function bulkPostAction(
    ids: string[],
    action: "publish" | "draft" | "trash" | "restore" | "delete"
) {
    await ensureDb()
    if (ids.length === 0) return { affected: 0 }
    const now = new Date().toISOString()

    if (action === "publish") {
        await db
            .update(posts)
            .set({ status: "published", publishedAt: now, scheduledAt: null, updatedAt: now })
            .where(inArray(posts.id, ids))
    } else if (action === "draft") {
        await db
            .update(posts)
            .set({ status: "draft", updatedAt: now })
            .where(inArray(posts.id, ids))
    } else if (action === "trash") {
        await db
            .update(posts)
            .set({ deletedAt: now, updatedAt: now })
            .where(inArray(posts.id, ids))
    } else if (action === "restore") {
        await db
            .update(posts)
            .set({ deletedAt: null, updatedAt: now })
            .where(inArray(posts.id, ids))
    } else if (action === "delete") {
        for (const id of ids) {
            await removePostFts(id)
        }
        await db.delete(posts).where(inArray(posts.id, ids))
    }

    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    return { affected: ids.length }
}

export async function restorePostRevision(postId: string, revId: string, editedBy = "Admin") {
    await ensureDb()
    const [rev] = await db
        .select()
        .from(postRevisions)
        .where(and(eq(postRevisions.id, revId), eq(postRevisions.postId, postId)))
        .limit(1)
    if (!rev) throw Object.assign(new Error("Revision not found"), { status: 404 })

    return updatePost(postId, {
        title: rev.title,
        description: rev.description,
        contentHtml: rev.contentHtml,
        editedBy
    })
}

export async function createUserAccount(input: {
    username: string
    password: string
    displayName: string
    avatarUrl?: string
    bio?: string
    role: string
}) {
    await ensureDb()
    const uname = input.username.trim().toLowerCase()
    const [dup] = await db.select().from(users).where(eq(users.username, uname)).limit(1)
    if (dup) throw Object.assign(new Error("Username đã tồn tại"), { status: 409 })

    const row = {
        id: newUuid(),
        username: uname,
        passwordHash: hashPassword(input.password),
        displayName: input.displayName.trim() || uname,
        avatarUrl: (input.avatarUrl || "").trim(),
        bio: (input.bio || "").trim(),
        role: ["admin", "editor", "author"].includes(input.role) ? input.role : "author",
        isActive: true,
        createdAt: new Date().toISOString()
    }
    await db.insert(users).values(row)
    return {
        id: row.id,
        username: row.username,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        bio: row.bio,
        role: row.role,
        isActive: row.isActive,
        createdAt: row.createdAt
    }
}

export async function updateUserAccount(
    id: string,
    input: {
        displayName?: string
        avatarUrl?: string
        bio?: string
        role?: string
        isActive?: boolean
        password?: string
    }
) {
    await ensureDb()
    const patch: Record<string, unknown> = {}
    if (input.displayName !== undefined) patch.displayName = input.displayName.trim()
    if (input.avatarUrl !== undefined) patch.avatarUrl = input.avatarUrl.trim()
    if (input.bio !== undefined) patch.bio = input.bio.trim()
    if (input.role && ["admin", "editor", "author"].includes(input.role)) patch.role = input.role
    if (input.isActive !== undefined) patch.isActive = Boolean(input.isActive)
    if (input.password && input.password.trim()) patch.passwordHash = hashPassword(input.password.trim())

    await db.update(users).set(patch).where(eq(users.id, id))
    await cacheDelPrefix("posts:")
}

export async function deleteUserAccount(id: string) {
    await ensureDb()
    await db.delete(users).where(eq(users.id, id))
}

export async function createComment(input: {
    postId: string
    authorName: string
    authorEmail?: string
    content: string
}) {
    await ensureDb()
    const row = {
        id: newUuid(),
        postId: input.postId,
        authorName: input.authorName.trim().slice(0, 80),
        authorEmail: (input.authorEmail || "").trim().slice(0, 120),
        content: input.content.trim().slice(0, 2000),
        status: "pending",
        createdAt: new Date().toISOString()
    }
    await db.insert(comments).values(row)
    return row
}

export async function updateCommentStatus(id: string, status: "approved" | "pending" | "spam") {
    await ensureDb()
    await db.update(comments).set({ status }).where(eq(comments.id, id))
}

export async function deleteComment(id: string) {
    await ensureDb()
    await db.delete(comments).where(eq(comments.id, id))
}

export async function subscribeNewsletter(input: {
    projectId: string
    email: string
    name?: string
}) {
    await ensureDb()
    const email = input.email.trim().toLowerCase()
    const [existing] = await db
        .select()
        .from(subscribers)
        .where(and(eq(subscribers.projectId, input.projectId), eq(subscribers.email, email)))
        .limit(1)
    if (existing) return existing

    const row = {
        id: newUuid(),
        projectId: input.projectId,
        email,
        name: (input.name || "").trim().slice(0, 80),
        createdAt: new Date().toISOString()
    }
    await db.insert(subscribers).values(row)
    return row
}

export async function likePost(slug: string): Promise<number | null> {
    await ensureDb()
    const [updated] = await db
        .update(posts)
        .set({ likes: sql`${posts.likes} + 1` })
        .where(sql`${posts.slug} = ${slug} AND ${posts.status} = 'published'`)
        .returning({ likes: posts.likes })
    if (!updated) return null
    await cacheDelPrefix(`posts:detail:${slug}`)
    await cacheDelPrefix("posts:q:")
    return updated.likes
}

export async function createCustomRedirect(input: {
    projectId?: string | null
    fromPath: string
    toUrl: string
    statusCode?: number
}) {
    await ensureDb()
    const fromPath = `/${input.fromPath.trim().replace(/^\/+/, "").replace(/\/+$/, "")}`
    const row = {
        id: newUuid(),
        projectId: input.projectId || null,
        fromPath,
        toUrl: input.toUrl.trim(),
        statusCode: input.statusCode === 302 ? 302 : 301,
        hits: 0,
        isActive: true,
        createdAt: new Date().toISOString()
    }
    await db.insert(customRedirects).values(row)
    return row
}

export async function deleteCustomRedirect(id: string) {
    await ensureDb()
    await db.delete(customRedirects).where(eq(customRedirects.id, id))
}

export async function recordCustomRedirectHit(id: string) {
    await ensureDb()
    await db
        .update(customRedirects)
        .set({ hits: sql`${customRedirects.hits} + 1` })
        .where(eq(customRedirects.id, id))
}

export async function logAudit(input: {
    actorUsername: string
    actorRole: string
    action: string
    entityType: string
    entityId?: string
    summary: string
}) {
    try {
        await ensureDb()
        await db.insert(auditLogs).values({
            id: newUuid(),
            actorUsername: input.actorUsername,
            actorRole: input.actorRole,
            action: input.action,
            entityType: input.entityType,
            entityId: input.entityId || "",
            summary: input.summary,
            createdAt: new Date().toISOString()
        })
    } catch {
        // non-blocking
    }
}

export async function deletePost(idOrSlug: string) {
    await ensureDb()
    const [current] = await db
        .select()
        .from(posts)
        .where(sql`(${posts.id} = ${idOrSlug} OR ${posts.slug} = ${idOrSlug})`)
        .limit(1)
    if (!current) throw Object.assign(new Error("Post not found"), { status: 404 })

    await db.delete(posts).where(eq(posts.id, current.id))
    await removePostFts(current.id)
    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    return { id: current.id, slug: current.slug }
}

export async function flushBufferedViews(): Promise<number> {
    const entries = await drainViewBuffer()
    if (entries.length === 0) return 0

    await ensureDb()
    try {
        await client.batch(
            entries.map(([postId, count]) => ({
                sql: "UPDATE posts SET views = views + ? WHERE id = ?",
                args: [count, postId]
            })),
            "write"
        )
        return entries.reduce((sum, [, c]) => sum + c, 0)
    } catch (err) {
        console.error("[views] batch flush failed:", err)
        return 0
    }
}

async function firePublishWebhooks(
    postId: string,
    postData: { title: string; slug: string; description: string; type: string }
) {
    try {
        const linked = await db
            .select({
                name: projects.name,
                key: projects.key,
                themeConfigJson: projects.themeConfigJson
            })
            .from(postProjects)
            .innerJoin(projects, eq(postProjects.projectId, projects.id))
            .where(eq(postProjects.postId, postId))

        for (const p of linked) {
            const tc = JSON.parse(p.themeConfigJson || "{}") as { webhookUrl?: string }
            if (tc.webhookUrl && tc.webhookUrl.startsWith("http")) {
                fetch(tc.webhookUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        event: "post.published",
                        timestamp: new Date().toISOString(),
                        project: { name: p.name, key: p.key },
                        post: {
                            title: postData.title,
                            slug: postData.slug,
                            description: postData.description,
                            type: postData.type
                        }
                    })
                }).catch(() => {})
            }
        }
    } catch {
        // ignore webhook failure
    }
}

export async function processScheduledPosts(): Promise<number> {
    await ensureDb()
    const now = new Date().toISOString()
    const due = await db
        .select()
        .from(posts)
        .where(sql`${posts.status} = 'draft' AND ${posts.scheduledAt} IS NOT NULL AND ${posts.scheduledAt} <= ${now}`)

    if (due.length === 0) return 0

    for (const p of due) {
        await db
            .update(posts)
            .set({
                status: "published",
                publishedAt: p.scheduledAt || now,
                scheduledAt: null,
                updatedAt: now
            })
            .where(eq(posts.id, p.id))
        firePublishWebhooks(p.id, p).catch(() => {})
    }

    await cacheDelPrefix("posts:")
    await cacheDelPrefix("projects:")
    await cacheDelPrefix("authors:")
    return due.length
}

const globalFlush = globalThis as unknown as { viewFlushStarted?: boolean }
export function ensureViewFlushWorker(): void {
    if (globalFlush.viewFlushStarted) return
    globalFlush.viewFlushStarted = true

    const timer = setInterval(() => {
        flushBufferedViews().catch(() => {})
        processScheduledPosts().catch(() => {})
    }, 15_000)
    if (typeof timer.unref === "function") {
        timer.unref()
    }

    const onExit = () => {
        flushBufferedViews().catch(() => {})
    }
    process.once("SIGTERM", onExit)
    process.once("SIGINT", onExit)
}

export async function saveUploadedFiles(files: File[], projectId?: string | null, alt?: string) {
    await ensureDb()
    const uploadDir = getUploadDir()
    await mkdir(uploadDir, { recursive: true })

    const uploadedFilePaths: string[] = []
    const createdAssets: (typeof assets.$inferSelect)[] = []

    for (const file of files) {
        const buffer = Buffer.from(await file.arrayBuffer())
        let uniqueFilename: string
        let finalBuffer: Buffer
        let mimeType = file.type || "application/octet-stream"
        let width: number | null = null
        let height: number | null = null

        const safeBase = file.name.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_")

        if (mimeType === "image/gif") {
            const img = sharp(buffer, { animated: true }).resize({
                width: 1920,
                withoutEnlargement: true
            })
            const { data: webpBuf, info } = await img
                .webp({ quality: 80, effort: 4 })
                .toBuffer({ resolveWithObject: true })
            if (webpBuf.length < buffer.length) {
                uniqueFilename = `${Date.now()}-${safeBase}.webp`
                finalBuffer = webpBuf
                mimeType = "image/webp"
                width = info.width ?? null
                height = info.height ?? null
            } else {
                const ext = path.extname(file.name) || ".gif"
                uniqueFilename = `${Date.now()}-${safeBase}${ext}`
                finalBuffer = buffer
            }
        } else if (mimeType.startsWith("image/") && mimeType !== "image/svg+xml") {
            uniqueFilename = `${Date.now()}-${safeBase}.webp`
            const sourceMeta = await sharp(buffer).metadata()
            const wasResized = Boolean(sourceMeta.width && sourceMeta.width > 1920)
            const { data: webpBuf, info } = await sharp(buffer)
                .rotate()
                .resize({ width: 1920, withoutEnlargement: true })
                .webp({
                    quality: 84,
                    effort: 6,
                    smartSubsample: true,
                    alphaQuality: 90
                })
                .toBuffer({ resolveWithObject: true })

            if (mimeType === "image/webp" && !wasResized && webpBuf.length >= buffer.length) {
                finalBuffer = buffer
                width = sourceMeta.width ?? info.width ?? null
                height = sourceMeta.height ?? info.height ?? null
            } else {
                finalBuffer = webpBuf
                width = info.width ?? null
                height = info.height ?? null
            }
            mimeType = "image/webp"
        } else {
            const ext = path.extname(file.name) || ""
            uniqueFilename = `${Date.now()}-${safeBase}${ext}`
            finalBuffer = buffer
        }

        const filePath = path.join(uploadDir, uniqueFilename)
        await writeFile(filePath, finalBuffer)

        const publicUrl = `/uploads/${uniqueFilename}`
        uploadedFilePaths.push(publicUrl)

        const assetRow = {
            id: newUuid(),
            filename: uniqueFilename,
            originalName: file.name,
            url: publicUrl,
            mimeType,
            size: finalBuffer.length,
            width,
            height,
            alt: alt || file.name,
            projectId: projectId || null,
            createdAt: new Date().toISOString()
        }
        await db.insert(assets).values(assetRow)
        createdAssets.push(assetRow)
    }

    return { filePaths: uploadedFilePaths, assets: createdAssets }
}

export async function deleteAssetById(id: string) {
    await ensureDb()
    const [asset] = await db.select().from(assets).where(eq(assets.id, id)).limit(1)
    if (!asset) throw Object.assign(new Error("Asset not found"), { status: 404 })

    await db.delete(assets).where(eq(assets.id, id))
    const filePath = path.join(getUploadDir(), path.basename(asset.filename))
    if (fs.existsSync(filePath)) {
        await unlink(filePath).catch(() => {})
    }
}
