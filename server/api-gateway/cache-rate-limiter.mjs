/**
 * KAOS API Gateway — Cache Temporário Configurável (TTL) + Rate Limiter por Provedor.
 * Evita downloads massivos desnecessários, melhora performance e protege limites externos.
 */

export class TtlCache {
  constructor(maxEntries = 500) {
    this.maxEntries = maxEntries
    this.store = new Map()
    this.hits = 0
    this.misses = 0
  }

  get(key) {
    const entry = this.store.get(key)
    if (!entry) {
      this.misses += 1
      return null
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      this.misses += 1
      return null
    }
    this.hits += 1
    return entry.value
  }

  set(key, value, ttlSec) {
    const safeTtl = Math.max(0, Number(ttlSec) || 0)
    if (safeTtl === 0) return
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) this.store.delete(oldestKey)
    }
    this.store.set(key, {
      value,
      createdAt: Date.now(),
      expiresAt: Date.now() + safeTtl * 1000,
    })
  }

  clear() {
    const cleared = this.store.size
    this.store.clear()
    return cleared
  }

  stats() {
    const now = Date.now()
    for (const [k, v] of this.store.entries()) {
      if (now > v.expiresAt) this.store.delete(k)
    }
    return {
      entries: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      hitRatioPct: this.hits + this.misses > 0 ? Number(((this.hits / (this.hits + this.misses)) * 100).toFixed(1)) : 0,
    }
  }
}

export class ProviderRateLimiter {
  constructor() {
    this.windows = new Map()
  }

  consume(providerId, maxPerMinute) {
    const limit = Math.max(1, Number(maxPerMinute) || 60)
    const now = Date.now()
    const bucket = this.windows.get(providerId) ?? { count: 0, resetAt: now + 60_000 }
    if (now > bucket.resetAt) {
      bucket.count = 0
      bucket.resetAt = now + 60_000
    }
    if (bucket.count >= limit) {
      return { allowed: false, remaining: 0, resetInSec: Math.ceil((bucket.resetAt - now) / 1000) }
    }
    bucket.count += 1
    this.windows.set(providerId, bucket)
    return { allowed: true, remaining: limit - bucket.count, resetInSec: Math.ceil((bucket.resetAt - now) / 1000) }
  }

  snapshot() {
    const now = Date.now()
    const out = {}
    for (const [id, b] of this.windows.entries()) {
      out[id] = now > b.resetAt ? { count: 0, resetInSec: 0 } : { count: b.count, resetInSec: Math.ceil((b.resetAt - now) / 1000) }
    }
    return out
  }
}
