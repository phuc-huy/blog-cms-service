/**
 * Facade over `src/services/cache` (default: in-memory, swappable to Redis via CACHE_DRIVER=redis).
 * All store operations are async so swapping memory -> Redis requires zero caller changes.
 */
import { cacheStore, dedupStore, viewBufferStore } from "@/services/cache"

const BOT_UA_REGEX =
    /bot|crawl|spider|slurp|mediapartners|lighthouse|headless|phantom|puppeteer|playwright|curl|wget|python-requests|axios|node-fetch|go-http-client/i

export function isLikelyBot(userAgent: string): boolean {
    if (!userAgent || userAgent.trim().length < 10) return true
    return BOT_UA_REGEX.test(userAgent)
}

export function cacheGet<T>(key: string): Promise<T | null> {
    return cacheStore.get<T>(key)
}

export function cacheSet(key: string, value: unknown, ttlSeconds = 180): Promise<void> {
    return cacheStore.set(key, value, ttlSeconds)
}

export function cacheDelPrefix(prefix: string): Promise<void> {
    return cacheStore.delPrefix(prefix)
}

export function shouldCountView(postId: string, visitorHash: string, ttlSeconds = 1800): Promise<boolean> {
    return dedupStore.shouldCount(`${postId}:${visitorHash}`, ttlSeconds)
}

export function bufferPostView(postId: string): Promise<number> {
    return viewBufferStore.increment(postId)
}

export function getBufferedViews(postId: string): Promise<number> {
    return viewBufferStore.get(postId)
}

export function getAllBufferedViews(): Promise<Map<string, number>> {
    return viewBufferStore.getAll()
}

export function getViewBufferTotal(): Promise<number> {
    return viewBufferStore.getTotal()
}

export function drainViewBuffer(): Promise<[string, number][]> {
    return viewBufferStore.drain()
}

export { getCacheDriver } from "@/services/cache"
