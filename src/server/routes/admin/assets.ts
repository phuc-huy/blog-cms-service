import { Hono } from "hono"
import { listAssetsQuery } from "@/db/queries"
import { deleteAssetById, saveUploadedFiles } from "@/db/mutations"

export const adminAssetRoutes = new Hono()

adminAssetRoutes.post("/upload", async (c) => {
    try {
        const formData = await c.req.formData()
        const files = formData.getAll("files").filter((f): f is File => f instanceof File)
        if (files.length === 0) {
            return c.json({ error: "No files uploaded." }, 400)
        }
        const projectId = (formData.get("domain_id") || formData.get("project_id")) as string | null
        const alt = (formData.get("alt") as string | null) || ""
        const result = await saveUploadedFiles(files, projectId || null, alt)
        return c.json({ message: "Files uploaded successfully", ...result })
    } catch (err: any) {
        return c.json({ message: err.message || "Failed to upload file." }, 500)
    }
})

adminAssetRoutes.get("/assets", async (c) => {
    const q = c.req.query()
    const result = await listAssetsQuery({
        search: q.search || "",
        kind: q.kind || "all",
        projectId: q.domain_id || q.project_id || "",
        page: parseInt(q.page || "1", 10),
        limit: parseInt(q.limit || "24", 10)
    })
    return c.json(result)
})

adminAssetRoutes.delete("/assets/:id", async (c) => {
    try {
        await deleteAssetById(c.req.param("id"))
        return c.body(null, 204)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})
