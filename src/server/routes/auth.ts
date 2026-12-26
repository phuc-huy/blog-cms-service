import { Hono } from "hono"
import { getUserByUsername } from "@/db/queries"
import {
    createSessionToken,
    getAdminCredentials,
    getSessionUser,
    SESSION_COOKIE_NAME,
    verifyPassword,
    type UserRole
} from "@/lib/auth"

export const authRoutes = new Hono()

authRoutes.post("/login", async (c) => {
    const body = await c.req.json().catch(() => ({}))
    const uname = String(body.username || "").trim()
    const pwd = String(body.password || "")
    const { username: envUser, password: envPass } = getAdminCredentials()

    let sessionUser = null as null | {
        id: string
        username: string
        displayName: string
        role: UserRole
    }

    if (uname === envUser && pwd === envPass) {
        sessionUser = { id: "superadmin", username: envUser, displayName: "Super Admin", role: "admin" }
    } else if (uname) {
        const dbUser = await getUserByUsername(uname)
        if (dbUser && dbUser.isActive && verifyPassword(pwd, dbUser.passwordHash)) {
            sessionUser = {
                id: dbUser.id,
                username: dbUser.username,
                displayName: dbUser.displayName,
                role: (dbUser.role as UserRole) || "author"
            }
        }
    }

    if (!sessionUser) {
        return c.json({ message: "Sai tên đăng nhập hoặc mật khẩu" }, 401)
    }

    const token = createSessionToken(sessionUser)
    const isProd = process.env.NODE_ENV === "production"
    c.header(
        "Set-Cookie",
        `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${isProd ? "; Secure" : ""}`
    )
    return c.json({ ok: true, user: sessionUser })
})

authRoutes.get("/me", (c) => {
    const user = getSessionUser(c.req.raw)
    if (!user) return c.json({ user: null }, 401)
    return c.json({ user })
})

authRoutes.post("/logout", (c) => {
    c.header(
        "Set-Cookie",
        `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    )
    return c.json({ ok: true })
})
