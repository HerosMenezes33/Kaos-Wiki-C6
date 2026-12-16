import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const DEFAULT_USER_AGENT = 'KAOS-Atlas-DataEngine/1.0 (+local-research; factual-metadata-only)'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function hashKey(url) {
  return crypto.createHash('sha256').update(url).digest('hex').slice(0, 24)
}

export class CachedHttpClient {
  constructor({ cacheDir, rateLimitMs = 350, offline = false, maxRetries = 3, ttlMs = 1000 * 60 * 60 * 24 * 7 }) {
    this.cacheDir = cacheDir
    this.rateLimitMs = rateLimitMs
    this.offline = offline
    this.maxRetries = maxRetries
    this.ttlMs = ttlMs
    this.lastRequestAt = 0
    this.stats = { cacheHits: 0, networkRequests: 0, retries: 0, errors: 0 }
  }

  async fetchJson(url) {
    await fs.mkdir(this.cacheDir, { recursive: true })
    const cacheFile = path.join(this.cacheDir, `${hashKey(url)}.json`)

    try {
      const raw = await fs.readFile(cacheFile, 'utf8')
      const cached = JSON.parse(raw)
      const age = Date.now() - Date.parse(cached.fetchedAt)
      if (this.offline || age < this.ttlMs) {
        this.stats.cacheHits += 1
        return { data: cached.data, headers: cached.headers ?? {}, fromCache: true, fetchedAt: cached.fetchedAt }
      }
    } catch {
      if (this.offline) {
        throw new Error(`Modo offline ativo e cache ausente para: ${url}`)
      }
    }

    let attempt = 0
    let lastError = null

    while (attempt < this.maxRetries) {
      attempt += 1
      const elapsed = Date.now() - this.lastRequestAt
      if (elapsed < this.rateLimitMs) await sleep(this.rateLimitMs - elapsed)
      this.lastRequestAt = Date.now()
      this.stats.networkRequests += 1

      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': DEFAULT_USER_AGENT, Accept: 'application/json' },
          redirect: 'follow',
        })
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ao consultar ${url}`)
        }
        const data = await response.json()
        const headers = {
          'x-wp-total': response.headers.get('x-wp-total'),
          'x-wp-totalpages': response.headers.get('x-wp-totalpages'),
          etag: response.headers.get('etag'),
          'last-modified': response.headers.get('last-modified'),
        }
        const fetchedAt = new Date().toISOString()
        await fs.writeFile(cacheFile, JSON.stringify({ url, fetchedAt, headers, data }), 'utf8')
        return { data, headers, fromCache: false, fetchedAt }
      } catch (error) {
        lastError = error
        this.stats.retries += 1
        if (attempt < this.maxRetries) await sleep(attempt * 800)
      }
    }

    this.stats.errors += 1
    throw lastError ?? new Error(`Falha ao consultar ${url}`)
  }
}
