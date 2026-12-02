const Redis = require('ioredis');
const env = require('../config/env');

/**
 * Dual-driver cache service supporting in-memory Map (default) or Redis via REDIS_URL.
 * All public content endpoints use the `public:` prefix so admin edits invalidate them immediately.
 */
class CacheService {
  constructor() {
    this.memoryStore = new Map();
    this.redis = null;
    this.driver = 'memory';

    if (env.cacheDriver === 'redis' && env.redisUrl && !env.isTest) {
      try {
        this.redis = new Redis(env.redisUrl, {
          maxRetriesPerRequest: 2,
          lazyConnect: true,
        });
        this.redis.on('error', (err) => {
          console.warn('[Cache] Redis error, falling back gracefully:', err.message);
        });
        this.driver = 'redis';
      } catch (err) {
        console.warn('[Cache] Failed to initialize Redis, using memory cache:', err.message);
        this.redis = null;
        this.driver = 'memory';
      }
    }
  }

  async get(key) {
    if (this.redis && this.redis.status === 'ready') {
      try {
        const raw = await this.redis.get(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        // Fall back to memory
      }
    }

    const entry = this.memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      this.memoryStore.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, ttlSeconds = env.cacheTtlSeconds) {
    const ttl = Math.max(1, Number(ttlSeconds) || env.cacheTtlSeconds);
    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.set(key, JSON.stringify(value), 'EX', ttl);
      } catch {
        // Also populate memory as fallback
      }
    }
    this.memoryStore.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1000,
    });
  }

  async del(key) {
    this.memoryStore.delete(key);
    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.del(key);
      } catch {
        // ignore
      }
    }
  }

  async invalidatePrefix(prefix) {
    for (const key of this.memoryStore.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryStore.delete(key);
      }
    }
    if (this.redis && this.redis.status === 'ready') {
      try {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redis.del(...keys);
          }
        } while (cursor !== '0');
      } catch {
        // ignore
      }
    }
  }

  async invalidatePublicContent() {
    await this.invalidatePrefix('public:');
  }

  async flush() {
    this.memoryStore.clear();
    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.flushdb();
      } catch {
        // ignore
      }
    }
  }

  async close() {
    this.memoryStore.clear();
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        this.redis.disconnect();
      }
    }
  }

  getInfo() {
    return {
      driver: this.redis && this.redis.status === 'ready' ? 'redis' : 'memory',
      memoryKeys: this.memoryStore.size,
      ttlSeconds: env.cacheTtlSeconds,
    };
  }
}

module.exports = new CacheService();
