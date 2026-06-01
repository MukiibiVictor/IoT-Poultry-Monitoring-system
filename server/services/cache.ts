/**
 * Simple in-memory TTL cache.
 * Avoids repeated DB reads for frequently-accessed, rarely-changing data
 * (alert summaries, device lists, latest readings).
 *
 * No external dependencies — entries expire automatically.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  /** Get a cached value, or undefined if missing/expired */
  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  /** Set a value with a TTL in milliseconds */
  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  /** Invalidate a specific key or all keys matching a prefix */
  invalidate(keyOrPrefix: string): void {
    for (const key of this.store.keys()) {
      if (key === keyOrPrefix || key.startsWith(keyOrPrefix + ":")) {
        this.store.delete(key);
      }
    }
  }

  /** Wrap an async function with caching */
  async wrap<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) return cached;
    const value = await fn();
    this.set(key, value, ttlMs);
    return value;
  }

  get size() { return this.store.size; }
}

export const cache = new MemoryCache();

// Cleanup expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  (cache as any).store.forEach((_: unknown, key: string) => {
    const entry = (cache as any).store.get(key) as CacheEntry<unknown>;
    if (now > entry.expiresAt) (cache as any).store.delete(key);
  });
}, 5 * 60 * 1000);
