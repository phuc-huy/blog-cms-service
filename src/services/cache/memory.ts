import type { CacheService, CacheStore, DedupStore, ViewBufferStore } from "./types"

/**
 * Default in-memory implementation (single-node, zero network hop).
 * Swap to Redis by setting CACHE_DRIVER=redis and implementing ./redis.ts.
 */
interface CacheEntry {
    value: unknown
    expiresAt: number
}

const globalCache = globalThis as unknown as {
    memCache?: Map<string, CacheEntry>
    viewDedup?: Map<string, number>
    viewBuffer?: Map<string, number>
}

const store = (globalCache.memCache ??= new Map<string, CacheEntry>())
const dedupStore = (globalCache.viewDedup ??= new Map<string, number>())
const viewBuffer = (globalCache.viewBuffer ??= new Map<string, number>())

const MAX_CACHE_ENTRIES = 2000
const MAX_DEDUP_ENTRIES = 10000

const cache: CacheStore = {
    async get<T>(key: string): Promise<T | null> {
        const entry = store.get(key)
        if (!entry) return null
        if (Date.now() > entry.expiresAt) {
            store.delete(key)
            return null
        }
        return entry.value as T
    },

    async set(key: string, value: unknown, ttlSeconds = 180): Promise<void> {
        if (store.size > MAX_CACHE_ENTRIES) {
            const firstKey = store.keys().next().value
            if (firstKey) store.delete(firstKey)
        }
        store.set(key, {
            value,
            expiresAt: Date.now() + ttlSeconds * 1000
        })
    },

    async delPrefix(prefix: string): Promise<void> {
        for (const key of store.keys()) {
            if (key.startsWith(prefix)) {
                store.delete(key)
            }
        }
    }
}

const dedup: DedupStore = {
    async shouldCount(key: string, ttlSeconds = 1800): Promise<boolean> {
        const now = Date.now()
        const exp = dedupStore.get(key)
        if (exp && exp > now) {
            return false
        }
        if (dedupStore.size > MAX_DEDUP_ENTRIES) {
            for (const [k, v] of dedupStore.entries()) {
                if (v <= now) dedupStore.delete(k)
            }
        }
        dedupStore.set(key, now + ttlSeconds * 1000)
        return true
    }
}

const viewBufferStore: ViewBufferStore = {
    async increment(postId: string): Promise<number> {
        const next = (viewBuffer.get(postId) || 0) + 1
        viewBuffer.set(postId, next)
        return next
    },

    async get(postId: string): Promise<number> {
        return viewBuffer.get(postId) || 0
    },

    async getAll(): Promise<Map<string, number>> {
        return viewBuffer
    },

    async getTotal(): Promise<number> {
        let sum = 0
        for (const v of viewBuffer.values()) sum += v
        return sum
    },

    async drain(): Promise<[string, number][]> {
        if (viewBuffer.size === 0) return []
        const entries = Array.from(viewBuffer.entries())
        viewBuffer.clear()
        return entries
    }
}

export function createMemoryCacheService(): CacheService {
    return {
        driver: "memory",
        cache,
        dedup,
        viewBuffer: viewBufferStore
    }
}
