import { Hono } from "hono"
import { db, ensureDb } from "@/db"
import { assets, categories, postProjects, posts, projects, slugRedirects } from "@/db/schema"
import { getHubStats, listAuditLogs, listProjectsWithStats, queryPosts } from "@/db/queries"

export const adminStatsRoutes = new Hono()

adminStatsRoutes.get("/backup/export", async () => {
    await ensureDb()
    const [projRows, catRows, postRows, ppRows, assetRows, redirectRows] = await Promise.all([
        db.select().from(projects),
        db.select().from(categories),
        db.select().from(posts),
        db.select().from(postProjects),
        db.select().from(assets),
        db.select().from(slugRedirects)
    ])

    const payload = {
        exportedAt: new Date().toISOString(),
        version: "2.0.0",
        projects: projRows,
        categories: catRows,
        posts: postRows,
        postProjects: ppRows,
        assets: assetRows,
        slugRedirects: redirectRows
    }

    const dateStr = new Date().toISOString().slice(0, 10)
    return new Response(JSON.stringify(payload, null, 2), {
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="hub-backup-${dateStr}.json"`
        }
    })
})

adminStatsRoutes.get("/stats", async (c) => {
    const stats = await getHubStats()
    return c.json(stats)
})

adminStatsRoutes.get("/calendar", async (c) => {
    const q = c.req.query()
    const [postsRes, projectsList] = await Promise.all([
        queryPosts({
            projectId: q.domain_id || "",
            type: q.type || "",
            status: "all",
            limit: 500,
            page: 1
        }),
        listProjectsWithStats(false)
    ])
    return c.json({ posts: postsRes.data, projects: projectsList })
})

adminStatsRoutes.get("/logs", async (c) => {
    const limit = Math.min(300, Math.max(20, parseInt(c.req.query("limit") || "150", 10)))
    return c.json({ data: await listAuditLogs(limit) })
})
