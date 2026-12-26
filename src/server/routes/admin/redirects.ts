import { Hono } from "hono"
import { listCustomRedirects } from "@/db/queries"
import { createCustomRedirect, deleteCustomRedirect } from "@/db/mutations"
import { auditFromReq } from "../../helpers/audit"

export const adminRedirectRoutes = new Hono()

adminRedirectRoutes.get("/", async (c) => {
    const projectId = c.req.query("project_id") || ""
    return c.json({ data: await listCustomRedirects(projectId || undefined) })
})

adminRedirectRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json()
        if (!body.fromPath || !body.toUrl) {
            return c.json({ message: "Vui lòng nhập đường dẫn nguồn và đích" }, 400)
        }
        const created = await createCustomRedirect({
            projectId: body.projectId || null,
            fromPath: body.fromPath,
            toUrl: body.toUrl,
            statusCode: body.statusCode === 302 ? 302 : 301
        })
        auditFromReq(
            c,
            "create",
            "redirect",
            created.id,
            `Tạo redirect ${created.statusCode}: ${created.fromPath} -> ${created.toUrl}`
        )
        return c.json(created, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminRedirectRoutes.delete("/:id", async (c) => {
    const id = c.req.param("id")
    await deleteCustomRedirect(id)
    auditFromReq(c, "delete", "redirect", id, `Xóa redirect ID ${id}`)
    return c.body(null, 204)
})
