import { logAudit } from "@/db/mutations"
import { getSessionUser } from "@/lib/auth"

export function auditFromReq(
    c: { req: { raw: Request } },
    action: string,
    entityType: string,
    entityId: string,
    summary: string
) {
    const user = getSessionUser(c.req.raw)
    logAudit({
        actorUsername: user?.username || "admin",
        actorRole: user?.role || "admin",
        action,
        entityType,
        entityId,
        summary
    }).catch(() => {})
}
