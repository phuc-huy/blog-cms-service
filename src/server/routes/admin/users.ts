import { Hono } from "hono"
import { listUsers } from "@/db/queries"
import { createUserAccount, deleteUserAccount, updateUserAccount } from "@/db/mutations"
import { auditFromReq } from "../../helpers/audit"

export const adminUserRoutes = new Hono()

adminUserRoutes.get("/", async (c) => {
    return c.json({ data: await listUsers() })
})

adminUserRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json()
        if (!body.username || !body.password) {
            return c.json({ message: "Username và password là bắt buộc" }, 400)
        }
        const created = await createUserAccount(body)
        auditFromReq(
            c,
            "create",
            "user",
            created.id,
            `Tạo tài khoản "${created.username}" (${created.role})`
        )
        return c.json(created, 201)
    } catch (err: any) {
        return c.json({ message: err.message || "Error" }, err.status || 500)
    }
})

adminUserRoutes.put("/:id", async (c) => {
    const id = c.req.param("id")
    const body = await c.req.json()
    await updateUserAccount(id, body)
    auditFromReq(c, "update", "user", id, `Cập nhật tài khoản ID ${id}`)
    return c.json({ ok: true })
})

adminUserRoutes.delete("/:id", async (c) => {
    const id = c.req.param("id")
    await deleteUserAccount(id)
    auditFromReq(c, "delete", "user", id, `Xóa tài khoản ID ${id}`)
    return c.body(null, 204)
})
