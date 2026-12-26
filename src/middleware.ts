import { defineMiddleware } from "astro:middleware"
import { getSessionUser } from "@/lib/auth"
import { checkRateLimit, getClientIp, isHarmfulBot } from "@/lib/bot-guard"

export const onRequest = defineMiddleware(async (context, next) => {
    const { pathname } = context.url
    const ua = context.request.headers.get("user-agent")

    // 1. Block harmful SEO/scraper bots before touching SQLite
    if (pathname !== "/robots.txt" && isHarmfulBot(ua)) {
        return new Response("Forbidden", { status: 403 })
    }

    // 2. Rate-limit public read & write endpoints
    if (pathname.startsWith("/api/posts") || pathname === "/api/projects") {
        const ip = getClientIp(context.request)
        const isWrite = context.request.method === "POST"
        const limit = isWrite ? 25 : 120
        const rl = checkRateLimit(ip, isWrite ? "api_write" : "api_read", limit, 60_000)
        if (!rl.allowed) {
            return new Response(JSON.stringify({ message: "Too Many Requests" }), {
                status: 429,
                headers: {
                    "Content-Type": "application/json",
                    "Retry-After": String(rl.retryAfterSec)
                }
            })
        }
    } else if (pathname === "/api/subscribe") {
        const ip = getClientIp(context.request)
        const rl = checkRateLimit(ip, "subscribe", 10, 60_000)
        if (!rl.allowed) {
            return new Response(JSON.stringify({ message: "Too Many Requests" }), {
                status: 429,
                headers: {
                    "Content-Type": "application/json",
                    "Retry-After": String(rl.retryAfterSec)
                }
            })
        }
    }

    // 3. Admin API & UI RBAC Auth
    if (pathname.startsWith("/api/nimda")) {
        const user = getSessionUser(context.request)
        if (!user) {
            return new Response(JSON.stringify({ message: "Unauthorized" }), {
                status: 401,
                headers: { "Content-Type": "application/json" }
            })
        }
        if (pathname.startsWith("/api/nimda/users") && user.role !== "admin") {
            return new Response(JSON.stringify({ message: "Forbidden" }), {
                status: 403,
                headers: { "Content-Type": "application/json" }
            })
        }
        if (pathname.startsWith("/api/nimda/backup") && user.role !== "admin") {
            return new Response(JSON.stringify({ message: "Forbidden" }), {
                status: 403,
                headers: { "Content-Type": "application/json" }
            })
        }
        return next()
    }

    if (pathname.startsWith("/nimda") && pathname !== "/nimda/login") {
        const user = getSessionUser(context.request)
        if (!user) {
            return context.redirect("/nimda/login")
        }
        if (pathname.startsWith("/nimda/users") && user.role !== "admin") {
            return context.redirect("/nimda")
        }
        if (pathname.startsWith("/nimda/domain") && user.role === "author") {
            return context.redirect("/nimda")
        }
    }

    return next()
})
