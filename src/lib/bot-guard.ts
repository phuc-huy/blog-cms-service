/**
 * Bad-bot & scraper guard + lightweight sliding-window IP rate limiter.
 * Allows legitimate Search & AI Answer engines (Googlebot, Bingbot, OAI-SearchBot,
 * PerplexityBot, Claude-SearchBot, etc.) while blocking aggressive scrapers.
 */

export const BLOCKED_SCRAPER_BOTS = [
    "ahrefsbot",
    "semrushbot",
    "mj12bot",
    "dotbot",
    "blexbot",
    "bytespider",
    "petalbot",
    "dataforseobot",
    "megaindex",
    "rogerbot",
    "scrapy",
    "sqlmap",
    "nikto",
    "masscan",
    "zgrab",
    "barkrowler",
    "serpstatbot",
    "seokicks"
]

const ALLOWED_GOOD_BOTS =
    /googlebot|bingbot|applebot|oai-searchbot|chatgpt-user|perplexitybot|claude-searchbot|facebookexternalhit|twitterbot|telegrambot|zalo|linkedinbot/i

const BLOCKED_BOT_REGEX = new RegExp(BLOCKED_SCRAPER_BOTS.join("|"), "i")

export function isHarmfulBot(userAgent: string | null): boolean {
    if (!userAgent) return false
    if (ALLOWED_GOOD_BOTS.test(userAgent)) return false
    return BLOCKED_BOT_REGEX.test(userAgent)
}

interface RateBucket {
    count: number
    resetAt: number
}

const globalGuard = globalThis as unknown as {
    rateBuckets?: Map<string, RateBucket>
}

const buckets = (globalGuard.rateBuckets ??= new Map<string, RateBucket>())

export function getClientIp(request: Request): string {
    return (
        request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        "unknown"
    )
}

export function checkRateLimit(
    ip: string,
    bucketName: string,
    maxRequests: number,
    windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now()
    const key = `${bucketName}:${ip}`
    const current = buckets.get(key)

    if (!current || current.resetAt <= now) {
        if (buckets.size > 10_000) {
            for (const [k, v] of buckets.entries()) {
                if (v.resetAt <= now) buckets.delete(k)
            }
        }
        buckets.set(key, { count: 1, resetAt: now + windowMs })
        return { allowed: true, retryAfterSec: 0 }
    }

    current.count += 1
    if (current.count > maxRequests) {
        return {
            allowed: false,
            retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000))
        }
    }

    return { allowed: true, retryAfterSec: 0 }
}
