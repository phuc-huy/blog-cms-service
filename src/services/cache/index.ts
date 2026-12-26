import { createMemoryCacheService } from "./memory"
import { createRedisCacheService } from "./redis"
import type { CacheDriver, CacheService } from "./types"

function resolveDriver(): CacheDriver {
    const raw = (process.env.CACHE_DRIVER || import.meta.env?.CACHE_DRIVER || "memory")
        .trim()
        .toLowerCase()
    return raw === "redis" ? "redis" : "memory"
}

const globalService = globalThis as unknown as {
    cacheService?: CacheService
}

function initCacheService(): CacheService {
    const driver = resolveDriver()
    if (driver === "redis") {
        return createRedisCacheService()
    }
    return createMemoryCacheService()
}

export const cacheService: CacheService = (globalService.cacheService ??= initCacheService())
export const cacheStore = cacheService.cache
export const dedupStore = cacheService.dedup
export const viewBufferStore = cacheService.viewBuffer

export function getCacheDriver(): CacheDriver {
    return cacheService.driver
}

export type { CacheDriver, CacheService, CacheStore, DedupStore, ViewBufferStore } from "./types"
