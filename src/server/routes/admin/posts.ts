import { Hono } from "hono"
import { getPostBySlugOrId, listPostRevisions, queryPosts } from "@/db/queries"
import {
    bulkPostAction,
    createPost,
    deletePost,
    duplicatePost,
    restorePost,
    restorePostRevision,
    softDeletePost,
    updatePost
} from "@/db/mutations"
import { createPreviewToken, getSessionUser } from "@/lib/auth"
import { auditFromReq } from "../../helpers/audit"

export const adminPostRoutes = new Hono()

adminPostRoutes.get("/", async (c) => {
    const q = c.req.query()
    const sortMap: Record<string, any> = {
        views: "popular",
        popular: "popular",
        views_asc: "views_asc",
        oldest: "oldest",
        title_asc: "title_asc",
        latest: "latest"
    }
    const result = await queryPosts({
        projectId: q.domain_id || q.project_id || "",
        categoryId: q.category_id || "",
        type: q.type || "",
        status: (q.status as any) || "all",
        trashedOnly: q.trashed === "true",
        q: q.search || "",
        dateFrom: q.date_from || "",
        dateTo: q.date_to || "",
        sort: sortMap[q.sort || "latest"] || "latest",
        page: parseInt(q.page || "1", 10),
        limit: parseInt(q.limit || "10", 10)
    })
    return c.json(result)
})

adminPostRoutes.post("/bulk", async (c) => {
    const body = await c.req.json().catch(() => ({}))
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : []
    const action = body.action
    if (!["publish", "draft", "trash", "restore", "delete"].includes(action)) {
        return c.json({ message: "Invalid bulk action" }, 400)
    }
    const res = await bulkPostAction(ids, action)
    auditFromReq(
        c,
        `bulk:${action}`,
        "post",
        ids.join(","),
        `Thao tác hàng loạt (${action}) trên ${ids.length} bài viết`
    )
    return c.json(res)
})

adminPostRoutes.post("/", async (c) => {
    try {
        const user = getSessionUser(c.req.raw)
        const body = await c.req.json()
        if (!body.title) return c.json({ message: "Tiêu đề là bắt buộc" }, 400)
        const created = await createPost({
            title: body.title,
            slug: body.slug,
            description: body.description || "",
            contentHtml: body.content_html ?? body.contentHtml ?? "",
            thumbnailUrl: body.thumbnail_url ?? body.thumbnailUrl ?? "",
            type: body.type || "blog",
            tags: body.tags || [],
            projectIds: body.domain_ids ?? body.projectIds ?? [],
            categoryId: body.category_id ?? body.categoryId ?? null,
            status: body.status || "draft",
            isFeatured: body.is_featured ?? body.isFeatured ?? false,
            authorName: body.author_name ?? body.authorName ?? user?.displayName ?? "Editorial Team",
            authorUserId: user?.id || null,
            tldr: body.tldr || "",
            faqs: body.faqs || [],
            seo: body.seo || {},
            scheduledAt: body.scheduled_at ?? body.scheduledAt ?? null
        })
        auditFromReq(
            c,
            created.status === "published" ? "publish" : "create",
            "post",
            created.id,
            `Tạo bài viết "${created.title}" (${created.status})`
        )
        return c.json(created, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminPostRoutes.get("/:id", async (c) => {
    const post = await getPostBySlugOrId(c.req.param("id"), true)
    if (!post) return c.json({ message: "Post not found" }, 404)
    return c.json(post)
})

adminPostRoutes.put("/:id", async (c) => {
    try {
        const user = getSessionUser(c.req.raw)
        const body = await c.req.json()
        const updated = await updatePost(c.req.param("id"), {
            title: body.title,
            slug: body.slug,
            description: body.description,
            contentHtml: body.content_html ?? body.contentHtml,
            thumbnailUrl: body.thumbnail_url ?? body.thumbnailUrl,
            type: body.type,
            tags: body.tags,
            projectIds: body.domain_ids ?? body.projectIds,
            categoryId: body.category_id !== undefined ? body.category_id : body.categoryId,
            status: body.status,
            isFeatured: body.is_featured ?? body.isFeatured,
            authorName: body.author_name ?? body.authorName,
            tldr: body.tldr,
            faqs: body.faqs,
            seo: body.seo,
            scheduledAt: body.scheduled_at !== undefined ? body.scheduled_at : body.scheduledAt,
            editedBy: user?.displayName || "Admin"
        })
        auditFromReq(
            c,
            updated.status === "published" ? "publish" : "update",
            "post",
            updated.id,
            `Cập nhật bài viết "${updated.title}" (${updated.status})`
        )
        return c.json(updated)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminPostRoutes.delete("/:id", async (c) => {
    try {
        const id = c.req.param("id")
        const permanent = c.req.query("permanent") === "true"
        if (permanent) {
            await deletePost(id)
        } else {
            await softDeletePost(id)
        }
        auditFromReq(
            c,
            "delete",
            "post",
            id,
            permanent ? `Xóa vĩnh viễn bài viết ${id}` : `Chuyển bài viết ${id} vào thùng rác`
        )
        return c.body(null, 204)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminPostRoutes.post("/:id/restore", async (c) => {
    const id = c.req.param("id")
    await restorePost(id)
    auditFromReq(c, "restore", "post", id, `Khôi phục bài viết ${id} từ thùng rác`)
    return c.json({ ok: true })
})

adminPostRoutes.post("/:id/duplicate", async (c) => {
    try {
        const user = getSessionUser(c.req.raw)
        const cloned = await duplicatePost(c.req.param("id"), user?.id || null)
        auditFromReq(c, "create", "post", cloned.id, `Nhân bản bài viết "${cloned.title}"`)
        return c.json(cloned, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminPostRoutes.get("/:id/preview-link", async (c) => {
    const post = await getPostBySlugOrId(c.req.param("id"), true)
    if (!post) return c.json({ message: "Post not found" }, 404)
    const token = createPreviewToken(post.id)
    const proj = post.projects[0]
    const previewPath = proj
        ? `/site/${proj.key}/${post.slug}?preview=${encodeURIComponent(token)}`
        : `/blog/${post.slug}?preview=${encodeURIComponent(token)}`
    return c.json({ previewPath, token })
})

adminPostRoutes.get("/:id/revisions", async (c) => {
    const list = await listPostRevisions(c.req.param("id"))
    return c.json({ data: list })
})

adminPostRoutes.post("/:id/revisions/:revId/restore", async (c) => {
    try {
        const user = getSessionUser(c.req.raw)
        const updated = await restorePostRevision(
            c.req.param("id"),
            c.req.param("revId"),
            user?.displayName || "Admin"
        )
        auditFromReq(
            c,
            "restore",
            "post",
            updated.id,
            `Khôi phục phiên bản cũ cho bài viết "${updated.title}"`
        )
        return c.json(updated)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})
