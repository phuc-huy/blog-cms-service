import crypto from "node:crypto"
import { Hono } from "hono"
import {
    getPostBySlugOrId,
    getProjectByKey,
    listApprovedComments,
    listProjectsWithStats,
    queryPosts
} from "@/db/queries"
import {
    createComment,
    ensureViewFlushWorker,
    flushBufferedViews,
    likePost,
    subscribeNewsletter
} from "@/db/mutations"
import {
    bufferPostView,
    getViewBufferTotal,
    isLikelyBot,
    shouldCountView
} from "@/lib/cache"
import { SITE_CONFIG } from "@/lib/config"
import { htmlToMarkdown } from "@/lib/seo-geo"

export const publicRoutes = new Hono()

publicRoutes.get("/health", (c) => c.json({ ok: true, engine: "astro+hono+sqlite" }))

publicRoutes.get("/projects", async (c) => {
    const data = await listProjectsWithStats(true)
    c.header("Cache-Control", "public, s-maxage=120, stale-while-revalidate=300")
    return c.json(data)
})

publicRoutes.get("/posts", async (c) => {
    const q = c.req.query()
    const result = await queryPosts({
        projectKey: q.domain_key || q.project_key || "",
        type: q.type || "",
        categorySlug: q.category_slug || "",
        tag: q.tag || "",
        author: q.author || "",
        dateFrom: q.date_from || "",
        dateTo: q.date_to || "",
        q: q.q || "",
        sort: q.sort === "popular" ? "popular" : "latest",
        status: "published",
        page: parseInt(q.page || "1", 10),
        limit: parseInt(q.limit || "12", 10)
    })
    c.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300")
    return c.json(result)
})

publicRoutes.get("/posts/:slug", async (c) => {
    const slug = c.req.param("slug")
    const post = await getPostBySlugOrId(slug, false)
    if (!post) return c.json({ message: "Bài viết không tìm thấy" }, 404)
    c.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300")
    return c.json(post)
})

publicRoutes.get("/posts/:slug/markdown", async (c) => {
    const slug = c.req.param("slug")
    const post = await getPostBySlugOrId(slug, false)
    if (!post) return c.text("Not found", 404)

    const projectsText =
        post.projects.length > 0 ? post.projects.map((p) => p.name).join(", ") : "General"

    const lines = [
        `# ${post.title}`,
        "",
        `> ${post.description}`,
        "",
        `- URL: ${SITE_CONFIG.url}/posts/${post.slug}`,
        `- Type: ${post.type}`,
        `- Projects: ${projectsText}`,
        post.category ? `- Category: ${post.category.name}` : "",
        post.authorName ? `- Author: ${post.authorName}` : "",
        post.publishedAt ? `- Published: ${post.publishedAt}` : ""
    ].filter(Boolean)

    if (post.tldr) {
        lines.push("", "## TL;DR", post.tldr)
    }
    lines.push("", htmlToMarkdown(post.contentHtml))
    if (post.faqs.length > 0) {
        lines.push("", "## Frequently Asked Questions")
        for (const faq of post.faqs) {
            lines.push("", `### ${faq.question}`, faq.answer)
        }
    }

    c.header("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600")
    return c.text(lines.join("\n"), 200, {
        "Content-Type": "text/markdown; charset=utf-8"
    })
})

publicRoutes.post("/posts/:slug/view", async (c) => {
    ensureViewFlushWorker()

    const ua = c.req.header("user-agent") || ""
    if (isLikelyBot(ua)) {
        return c.json({ counted: false, reason: "bot" })
    }

    const slug = c.req.param("slug")
    const post = await getPostBySlugOrId(slug, false)
    if (!post) return c.json({ message: "Post not found" }, 404)

    const ip =
        c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
        c.req.header("x-real-ip") ||
        "anon"
    const visitorHash = crypto.createHash("sha256").update(`${ip}:${ua}`).digest("hex").slice(0, 16)

    if (!(await shouldCountView(post.id, visitorHash, 1800))) {
        return c.json({ views: post.views, counted: false })
    }

    await bufferPostView(post.id)
    if ((await getViewBufferTotal()) >= 50) {
        flushBufferedViews().catch(() => {})
    }

    return c.json({ views: post.views + 1, counted: true })
})

publicRoutes.post("/posts/:slug/like", async (c) => {
    const ua = c.req.header("user-agent") || ""
    if (isLikelyBot(ua)) {
        return c.json({ liked: false, reason: "bot" })
    }

    const slug = c.req.param("slug")
    const post = await getPostBySlugOrId(slug, false)
    if (!post) return c.json({ message: "Post not found" }, 404)

    const ip =
        c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
        c.req.header("x-real-ip") ||
        "anon"
    const visitorHash = crypto.createHash("sha256").update(`${ip}:${ua}`).digest("hex").slice(0, 16)

    if (!(await shouldCountView(`like:${post.id}`, visitorHash, 86400))) {
        return c.json({ likes: post.likes, liked: false, alreadyLiked: true })
    }

    const nextLikes = await likePost(slug)
    return c.json({ likes: nextLikes ?? post.likes + 1, liked: true })
})

publicRoutes.get("/posts/:slug/comments", async (c) => {
    const post = await getPostBySlugOrId(c.req.param("slug"), false)
    if (!post) return c.json({ message: "Post not found" }, 404)
    const items = await listApprovedComments(post.id)
    return c.json({ data: items })
})

publicRoutes.post("/posts/:slug/comments", async (c) => {
    const ua = c.req.header("user-agent") || ""
    if (isLikelyBot(ua)) return c.json({ message: "Blocked" }, 403)

    const post = await getPostBySlugOrId(c.req.param("slug"), false)
    if (!post) return c.json({ message: "Post not found" }, 404)

    const body = await c.req.json().catch(() => ({}))
    const authorName = String(body.authorName || body.name || "").trim()
    const content = String(body.content || "").trim()
    if (!authorName || !content) {
        return c.json({ message: "Vui lòng nhập tên và nội dung bình luận" }, 400)
    }

    const created = await createComment({
        postId: post.id,
        authorName,
        authorEmail: String(body.authorEmail || body.email || ""),
        content
    })
    return c.json({ data: created, message: "Bình luận đã được gửi và đang chờ duyệt." }, 201)
})

publicRoutes.post("/subscribe", async (c) => {
    const body = await c.req.json().catch(() => ({}))
    const email = String(body.email || "").trim()
    const projectKey = String(body.project_key || body.projectKey || "").trim()
    if (!email || !email.includes("@")) {
        return c.json({ message: "Email không hợp lệ" }, 400)
    }
    const proj = projectKey ? await getProjectByKey(projectKey) : null
    if (!proj) {
        return c.json({ message: "Dự án không tồn tại" }, 404)
    }
    await subscribeNewsletter({
        projectId: proj.id,
        email,
        name: String(body.name || "")
    })
    return c.json({ ok: true, message: "Đăng ký nhận bài viết mới thành công!" }, 201)
})
