import crypto from "node:crypto"

export const SESSION_COOKIE_NAME = "hub_admin_session"
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const PREVIEW_TTL_MS = 48 * 60 * 60 * 1000 // 48 hours

export type UserRole = "admin" | "editor" | "author"

export interface SessionUser {
    id: string
    username: string
    displayName: string
    role: UserRole
}

export function getAdminCredentials() {
    return {
        username: process.env.ADMIN_USERNAME || "admin",
        password: process.env.ADMIN_PASSWORD || "admin123"
    }
}

function getSessionSecret(): string {
    if (process.env.ADMIN_SESSION_SECRET) {
        return process.env.ADMIN_SESSION_SECRET
    }
    const { username, password } = getAdminCredentials()
    return crypto
        .createHash("sha256")
        .update(`hub-session:${username}:${password}`)
        .digest("hex")
}

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex")
    const derived = crypto.scryptSync(password, salt, 32).toString("hex")
    return `${salt}:${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
    const [salt, hash] = stored.split(":")
    if (!salt || !hash) return false
    const derived = crypto.scryptSync(password, salt, 32)
    const expected = Buffer.from(hash, "hex")
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected)
}

export function createSessionToken(user: SessionUser): string {
    const exp = Date.now() + SESSION_TTL_MS
    const payload = Buffer.from(
        JSON.stringify({
            id: user.id,
            u: user.username,
            d: user.displayName,
            r: user.role,
            exp
        })
    ).toString("base64url")
    const sig = crypto
        .createHmac("sha256", getSessionSecret())
        .update(payload)
        .digest("base64url")
    return `${payload}.${sig}`
}

export function decodeSessionToken(token: string | undefined | null): SessionUser | null {
    if (!token || !token.includes(".")) return null
    const [payload, sig] = token.split(".")
    if (!payload || !sig) return null

    const expectedSig = crypto
        .createHmac("sha256", getSessionSecret())
        .update(payload)
        .digest("base64url")

    const a = Buffer.from(sig)
    const b = Buffer.from(expectedSig)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null
    }

    try {
        const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
            id?: string
            u?: string
            d?: string
            r?: UserRole
            exp?: number
        }
        if (typeof parsed.exp !== "number" || parsed.exp <= Date.now() || !parsed.u) {
            return null
        }
        return {
            id: parsed.id || "superadmin",
            username: parsed.u,
            displayName: parsed.d || parsed.u,
            role: parsed.r || "admin"
        }
    } catch {
        return null
    }
}

export function parseCookie(cookieHeader: string | null, name: string): string | null {
    if (!cookieHeader) return null
    const pairs = cookieHeader.split(";")
    for (const pair of pairs) {
        const idx = pair.indexOf("=")
        if (idx === -1) continue
        const k = pair.slice(0, idx).trim()
        if (k === name) {
            return decodeURIComponent(pair.slice(idx + 1).trim())
        }
    }
    return null
}

export function getSessionUser(request: Request): SessionUser | null {
    const token = parseCookie(request.headers.get("cookie"), SESSION_COOKIE_NAME)
    return decodeSessionToken(token)
}

export function isRequestAuthenticated(request: Request): boolean {
    return getSessionUser(request) !== null
}

export function createPreviewToken(postId: string): string {
    const exp = Date.now() + PREVIEW_TTL_MS
    const payload = Buffer.from(JSON.stringify({ pid: postId, exp })).toString("base64url")
    const sig = crypto
        .createHmac("sha256", getSessionSecret())
        .update(`preview:${payload}`)
        .digest("base64url")
    return `${payload}.${sig}`
}

export function verifyPreviewToken(token: string | null, postId: string): boolean {
    if (!token || !token.includes(".")) return false
    const [payload, sig] = token.split(".")
    if (!payload || !sig) return false

    const expectedSig = crypto
        .createHmac("sha256", getSessionSecret())
        .update(`preview:${payload}`)
        .digest("base64url")

    const a = Buffer.from(sig)
    const b = Buffer.from(expectedSig)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false

    try {
        const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
            pid?: string
            exp?: number
        }
        return parsed.pid === postId && typeof parsed.exp === "number" && parsed.exp > Date.now()
    } catch {
        return false
    }
}
