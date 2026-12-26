export type CacheDriver = "memory" | "redis"

export interface CacheStore {
    get<T>(key: string): Promise<T | null>
    set(key: string, value: unknown, ttlSeconds?: number): Promise<void>
    delPrefix(prefix: string): Promise<void>
}

export interface DedupStore {
    shouldCount(key: string, ttlSeconds?: number): Promise<boolean>
}

export interface ViewBufferStore {
    increment(postId: string): Promise<number>
    get(postId: string): Promise<number>
    getAll(): Promise<Map<string, number>>
    getTotal(): Promise<number>
    drain(): Promise<[string, number][]>
}

export interface CacheService {
    driver: CacheDriver
    cache: CacheStore
    dedup: DedupStore
    viewBuffer: ViewBufferStore
}
