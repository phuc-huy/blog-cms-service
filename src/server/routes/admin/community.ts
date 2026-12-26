import { Hono } from "hono"
import { listAllComments, listSubscribers } from "@/db/queries"
import { deleteComment, updateCommentStatus } from "@/db/mutations"
import { auditFromReq } from "../../helpers/audit"

export const adminCommunityRoutes = new Hono()

adminCommunityRoutes.get("/comments", async (c) => {
    const status = c.req.query("status") || ""
    return c.json({ data: await listAllComments(status || undefined) })
})

adminCommunityRoutes.put("/comments/:id", async (c) => {
    const id = c.req.param("id")
    const body = await c.req.json()
    const status = ["approved", "pending", "spam"].includes(body.status) ? body.status : "approved"
    await updateCommentStatus(id, status)
    auditFromReq(c, "update", "comment", id, `Chuyển trạng thái bình luận ${id} -> ${status}`)
    return c.json({ ok: true })
})

adminCommunityRoutes.delete("/comments/:id", async (c) => {
    const id = c.req.param("id")
    await deleteComment(id)
    auditFromReq(c, "delete", "comment", id, `Xóa bình luận ID ${id}`)
    return c.body(null, 204)
})

adminCommunityRoutes.get("/subscribers", async (c) => {
    const projectId = c.req.query("project_id") || ""
    return c.json({ data: await listSubscribers(projectId || undefined) })
})
