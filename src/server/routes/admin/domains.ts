import { Hono } from "hono"
import { listProjectsWithStats } from "@/db/queries"
import { createProject, deleteProject, updateProject } from "@/db/mutations"
import { generateDomainIcons } from "@/services/icons"
import { auditFromReq } from "../../helpers/audit"

export const adminDomainRoutes = new Hono()

adminDomainRoutes.get("/", async (c) => {
    const data = await listProjectsWithStats(false)
    return c.json(data)
})

adminDomainRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json()
        if (!body.name || !body.key || !body.link) {
            return c.json({ message: "Vui lòng nhập đầy đủ name, key, link" }, 400)
        }
        const created = await createProject(body)
        auditFromReq(c, "create", "project", created.id, `Tạo dự án "${created.name}" (${created.key})`)
        return c.json(created, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminDomainRoutes.put("/:id", async (c) => {
    try {
        const body = await c.req.json()
        const id = c.req.param("id")
        const all = await listProjectsWithStats(false)
        const existing = all.find((p) => p.id === id)
        const nextTheme = { ...(existing?.themeConfig || {}), ...(body.themeConfig || {}) }

        // Automatically regenerate .ico & multi-size PNG icons when faviconUrl changes
        const prevFavicon = existing?.themeConfig?.faviconUrl || ""
        const nextFavicon = typeof nextTheme.faviconUrl === "string" ? nextTheme.faviconUrl : ""
        if (nextFavicon && nextFavicon !== prevFavicon && existing) {
            try {
                nextTheme.icons = await generateDomainIcons(body.key || existing.key, nextFavicon)
            } catch (iconErr) {
                console.warn("[icons] auto-generate failed:", iconErr)
            }
        }

        const updated = await updateProject(id, { ...body, themeConfig: nextTheme })
        auditFromReq(c, "update", "project", updated.id, `Cập nhật dự án "${updated.name}"`)
        return c.json(updated)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminDomainRoutes.post("/:id/icons", async (c) => {
    try {
        const id = c.req.param("id")
        const all = await listProjectsWithStats(false)
        const project = all.find((p) => p.id === id)
        if (!project) {
            return c.json({ message: "Không tìm thấy dự án" }, 404)
        }
        const body = await c.req.json().catch(() => ({}))
        const sourceUrl = String(
            body.sourceUrl || project.themeConfig?.faviconUrl || project.logoUrl || ""
        ).trim()
        if (!sourceUrl) {
            return c.json({ message: "Vui lòng chọn Favicon hoặc Logo trước khi tạo bộ icon" }, 400)
        }

        const icons = await generateDomainIcons(project.key, sourceUrl)
        const nextTheme = {
            ...(project.themeConfig || {}),
            faviconUrl: sourceUrl,
            icons
        }
        const updated = await updateProject(id, { themeConfig: nextTheme })
        auditFromReq(
            c,
            "update",
            "project",
            id,
            `Tạo bộ icon (.ico + PNG) cho dự án "${project.name}"`
        )
        return c.json({ ok: true, icons, project: updated })
    } catch (err: any) {
        return c.json({ message: err.message || "Không thể tạo bộ icon" }, err.status || 500)
    }
})

adminDomainRoutes.delete("/:id", async (c) => {
    try {
        const id = c.req.param("id")
        await deleteProject(id)
        auditFromReq(c, "delete", "project", id, `Xóa dự án ID ${id}`)
        return c.body(null, 204)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})
