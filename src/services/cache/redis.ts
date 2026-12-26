import type { CacheService } from "./types"

/**
 * Redis adapter placeholder.
 * To enable Redis:
 * 1. Install client: `npm install ioredis`
 * 2. Set env: `CACHE_DRIVER=redis` and `REDIS_URL=redis://localhost:6379`
 * 3. Implement cache (GET/SET EX/SCAN+DEL), dedup (SET NX EX),
 *    and viewBuffer (HINCRBY/HGET/HGETALL/rename+HGETALL on drain).
 */
export function createRedisCacheService(): CacheService {
    const redisUrl = process.env.REDIS_URL || import.meta.env?.REDIS_URL
    if (!redisUrl) {
        throw new Error("[cache] CACHE_DRIVER=redis requires REDIS_URL to be set.")
    }
    throw new Error(
        "[cache] Redis driver is not wired yet. Install `ioredis` and implement src/services/cache/redis.ts."
    )
}
