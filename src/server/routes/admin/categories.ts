import { Hono } from "hono"
import { listCategories } from "@/db/queries"
import { createCategory, deleteCategory, updateCategory } from "@/db/mutations"
import { auditFromReq } from "../../helpers/audit"

export const adminCategoryRoutes = new Hono()

adminCategoryRoutes.get("/", async (c) => {
    const data = await listCategories()
    return c.json(data)
})

adminCategoryRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json()
        if (!body.name) return c.json({ message: "Tên danh mục là bắt buộc" }, 400)
        const created = await createCategory(body)
        auditFromReq(c, "create", "category", created.id, `Tạo danh mục "${created.name}"`)
        return c.json(created, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminCategoryRoutes.put("/:id", async (c) => {
    try {
        const body = await c.req.json()
        const updated = await updateCategory(c.req.param("id"), body)
        auditFromReq(c, "update", "category", updated.id, `Cập nhật danh mục "${updated.name}"`)
        return c.json(updated)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminCategoryRoutes.delete("/:id", async (c) => {
    const id = c.req.param("id")
    await deleteCategory(id)
    auditFromReq(c, "delete", "category", id, `Xóa danh mục ID ${id}`)
    return c.body(null, 204)
})
