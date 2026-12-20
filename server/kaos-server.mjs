import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import zlib from 'node:zlib'
import { createApiGateway } from './api-gateway/adapters.mjs'
import { createAdminRouter } from './admin-engine.mjs'
import { createIdentityRouter } from './identity-engine.mjs'
import { createPlayerHubHandler } from './player-hub-engine.mjs'
import { handleKaosApiV1 } from './kaos-api-v1.mjs'
import { handleModels3dRequest } from './models-3d-router.mjs'
import { createShareEmbedRouter } from './share-embed-engine.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

// Safe local-only env loading (.env.local / .env are git-ignored; never overwrites explicit process.env)
if (process.env.KAOS_LOAD_ENV_FILES !== '0') {
  for (const envFile of ['.env.local', '.env']) {
    const envPath = path.join(ROOT, envFile)
    if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      try {
        process.loadEnvFile(envPath)
      } catch {
        // Ignore malformed/unreadable optional local env file
      }
    }
  }
}

const DIST_DIR = path.join(ROOT, 'dist')
const ADMIN_DIST_DIR = path.join(ROOT, 'dist-admin')
const DB_PATH = process.env.KAOS_DB_PATH
  ? path.resolve(process.env.KAOS_DB_PATH)
  : path.join(ROOT, 'database', 'kaos-atlas.sqlite')

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
}

/**
 * Proteção contra SSRF para Webhooks externos:
 * Aceita apenas HTTPS público e bloqueia localhost, IPs privados RFC1918, link-local e metadata cloud.
 */
export function validateExternalWebhookUrl(rawUrl) {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { allowed: false, reason: 'URL malformada.' }
  }
  if (parsed.protocol !== 'https:') {
    return { allowed: false, reason: 'Apenas endpoints HTTPS são permitidos para webhooks externos.' }
  }
  const host = parsed.hostname.toLowerCase()
  const blockedPatterns = [
    /^localhost$/,
    /^127\./,
    /^10\./,
    /^192\.168\./,
    /^169\.254\./,
    /^172\.(1[6-9]|2\d|3[0-1])\./,
    /^0\.0\.0\.0$/,
    /^\[?::1\]?$/,
    /^\[?fc/i,
    /^\[?fd/i,
    /^\[?fe80:/i,
    /\.local$/,
    /\.internal$/,
  ]
  if (blockedPatterns.some((re) => re.test(host))) {
    return { allowed: false, reason: `Destino bloqueado pela política anti-SSRF (${host}).` }
  }
  return { allowed: true, parsed }
}

/**
 * Proteção anti-SSRF para endpoint de IA (Ollama local ou host explicitamente autorizado em KAOS_AI_ALLOWLIST_HOSTS).
 */
export function validateAiEndpointUrl(rawUrl, allowlistEnv = process.env.KAOS_AI_ALLOWLIST_HOSTS ?? '') {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { allowed: false, reason: 'Endpoint de IA inválido.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { allowed: false, reason: 'Protocolo inválido para endpoint de IA.' }
  }
  const host = parsed.hostname.toLowerCase()
  const extraHosts = allowlistEnv
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
  const allowedHosts = new Set(['127.0.0.1', 'localhost', ...extraHosts])
  if (!allowedHosts.has(host)) {
    return {
      allowed: false,
      reason: `Host "${host}" não autorizado. Apenas localhost/127.0.0.1 ou hosts listados em KAOS_AI_ALLOWLIST_HOSTS.`,
    }
  }
  return { allowed: true, parsed }
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error('Payload excede o limite de 64KB.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch {
        reject(new Error('JSON inválido.'))
      }
    })
    req.on('error', reject)
  })
}

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.css', '.json', '.svg'])
const brotliCompress = promisify(zlib.brotliCompress)
const gzip = promisify(zlib.gzip)
const SQLITE_HEALTH_TTL_MS = 15_000
let sqliteHealthCache = null

function negotiateEncoding(req) {
  const accept = String(req.headers['accept-encoding'] || '').toLowerCase()
  if (accept.includes('br')) return 'br'
  if (accept.includes('gzip')) return 'gzip'
  return 'identity'
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function sendCompressedBuffer(req, res, status, rawBuf, headers, extraHeaders = {}) {
  const encoding = rawBuf.length >= 1024 ? negotiateEncoding(req) : 'identity'
  let out = rawBuf
  const finalHeaders = { ...headers, ...extraHeaders, Vary: 'Accept-Encoding' }
  if (encoding === 'br') {
    out = zlib.brotliCompressSync(rawBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
    finalHeaders['Content-Encoding'] = 'br'
  } else if (encoding === 'gzip') {
    out = zlib.gzipSync(rawBuf, { level: 6 })
    finalHeaders['Content-Encoding'] = 'gzip'
  }
  finalHeaders['Content-Length'] = String(out.length)
  res.writeHead(status, finalHeaders)
  res.end(out)
}

function checkSqliteHealth() {
  const now = Date.now()
  if (sqliteHealthCache && sqliteHealthCache.expiresAt > now) return sqliteHealthCache.value
  if (!fs.existsSync(DB_PATH)) return { exists: false, ok: false, sizeBytes: 0 }
  const sizeBytes = fs.statSync(DB_PATH).size
  const db = new DatabaseSync(DB_PATH, { readOnly: true })
  try {
    // Health probes must stay lightweight. Full integrity_check belongs to the
    // explicit data/backup quality gates and can monopolize the shared event loop.
    const quickCheck = db.prepare('PRAGMA quick_check').get()
    const tables = db.prepare("SELECT count(*) AS c FROM sqlite_master WHERE type='table'").get().c
    const value = {
      exists: true,
      ok: quickCheck.quick_check === 'ok',
      check: 'quick_check',
      tables,
      sizeBytes,
      checkedAt: new Date(now).toISOString(),
    }
    sqliteHealthCache = { value, expiresAt: now + SQLITE_HEALTH_TTL_MS }
    return value
  } finally {
    db.close()
  }
}

export function createKaosServer({ mode = 'public' } = {}) {
  const rateLimiter = new Map()
  const apiGateway = createApiGateway({ validateExternalUrl: validateExternalWebhookUrl })
  const adminDb = new DatabaseSync(DB_PATH)
  try {
    adminDb.exec('PRAGMA journal_mode = WAL;')
  } catch {
    // ignore if readonly
  }
  adminDb.exec('PRAGMA foreign_keys = ON;')
  const handleAdminAndCommunity = createAdminRouter({ db: adminDb, rootDir: ROOT })
  const handleIdentity = createIdentityRouter({ db: adminDb, getLegacySession: (req) => verifySessionCookie(req) })
  const playerHubDb = new DatabaseSync(DB_PATH)
  const handlePlayerHub = createPlayerHubHandler({ db: playerHubDb })
  const verifyShareAdmin = (req) => {
    const legacy = verifySessionCookie(req)
    if (legacy && legacy.authenticated && legacy.role === 'admin') return legacy
    const cookieHeader = req.headers.cookie ?? ''
    const m = cookieHeader.match(/(?:^|;\s*)kaos_admin_sid=([^;]+)/)
    if (m) {
      const hash = crypto.createHash('sha256').update(decodeURIComponent(m[1])).digest('hex')
      const row = adminDb
        .prepare(`SELECT id, admin_user_id FROM admin_sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?`)
        .get(hash, new Date().toISOString())
      if (row) return { authenticated: true, role: 'admin', adminId: row.admin_user_id }
    }
    return null
  }
  const handleShareEmbed = createShareEmbedRouter(adminDb, {
    checkRate: (key, maxPerMin) => checkRate(key, maxPerMin),
    verifyAdminSession: verifyShareAdmin,
  })
  const sessionSecret = process.env.KAOS_SESSION_SECRET || crypto.randomBytes(32).toString('hex')

  const signSessionPayload = (payloadObj) => {
    const body = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url')
    const sig = crypto.createHmac('sha256', sessionSecret).update(body).digest('base64url')
    return `${body}.${sig}`
  }

  const verifySessionCookie = (req) => {
    const cookieHeader = req.headers.cookie ?? ''
    const match = cookieHeader.match(/(?:^|;\s*)kaos_eval_session=([^;]+)/)
    if (!match) return null
    const parts = match[1].split('.')
    if (parts.length !== 2) return null
    const [body, sig] = parts
    const expected = crypto.createHmac('sha256', sessionSecret).update(body).digest('base64url')
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null
    }
    try {
      return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    } catch {
      return null
    }
  }

  const SERVER_CLANS = {
    'clan-kaos-pilot': { id: 'clan-kaos-pilot', name: 'KAOS (Clan Piloto)', serverId: 'srv-pilot-interlude' },
    'clan-rival-isolated': { id: 'clan-rival-isolated', name: 'Adversary Clan (Isolamento)', serverId: 'srv-pilot-interlude' },
  }

  const checkRate = (ip, maxPerMin = 30) => {
    const now = Date.now()
    const bucket = rateLimiter.get(ip) ?? { count: 0, resetAt: now + 60000 }
    if (now > bucket.resetAt) {
      bucket.count = 0
      bucket.resetAt = now + 60000
    }
    bucket.count += 1
    rateLimiter.set(ip, bucket)
    return bucket.count <= maxPerMin
  }

  const iconCacheDir = path.join(ROOT, 'data-engine', 'cache', 'icons')
  const creatureCacheDir = path.join(ROOT, 'data-engine', 'cache', 'creatures')
  const iconNegativeCache = new Set()
  const publicApiCache = new Map()
  const staticCompressedCache = new Map()
  const staticCompressionInflight = new Map()
  const PUBLIC_API_TTL_MS = 60_000
  const PUBLIC_API_MAX_ENTRIES = 256
  const STATIC_CACHE_MAX_ENTRIES = 80

  function setBoundedMap(map, key, val, maxEntries) {
    if (map.has(key)) map.delete(key)
    map.set(key, val)
    if (map.size > maxEntries) {
      const oldest = map.keys().next().value
      if (oldest !== undefined) map.delete(oldest)
    }
  }

  async function getStaticCompressedEntry(cacheKey, filePath, quality) {
    const cached = staticCompressedCache.get(cacheKey)
    if (cached) return cached

    let pending = staticCompressionInflight.get(cacheKey)
    if (!pending) {
      pending = (async () => {
        const raw = await fs.promises.readFile(filePath)
        const [br, gzipBuffer] = await Promise.all([
          brotliCompress(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality } }),
          gzip(raw, { level: 6 }),
        ])
        const entry = { raw, br, gzip: gzipBuffer }
        setBoundedMap(staticCompressedCache, cacheKey, entry, STATIC_CACHE_MAX_ENTRIES)
        return entry
      })().finally(() => staticCompressionInflight.delete(cacheKey))
      staticCompressionInflight.set(cacheKey, pending)
    }
    return pending
  }

  async function serveOriginalIcon(rawFile, res) {
    const clean = String(rawFile || '').trim().toLowerCase()
    if (!/^[a-z0-9_]+\.png$/.test(clean)) {
      return sendJson(res, 400, { ok: false, error: 'Nome de ícone inválido.' })
    }
    // 1. Biblioteca local autorizada (0ms, 100% offline — prioriza originais 64x64/32x32 validados)
    const localPaths = [
      path.join(ROOT, 'public', 'assets', 'items', clean),
      path.join(ROOT, 'public', 'assets', 'skills', clean),
      path.join(ROOT, 'dist', 'assets', 'items', clean),
      path.join(ROOT, 'dist', 'assets', 'skills', clean),
    ]
    for (const lp of localPaths) {
      if (fs.existsSync(lp)) {
        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Asset-Source': 'authorized-local',
        })
        fs.createReadStream(lp).pipe(res)
        return
      }
    }
    // 2. Cache persistente de servidor API First (0ms, offline após primeira carga)
    const cachedPath = path.join(iconCacheDir, clean)
    if (fs.existsSync(cachedPath)) {
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
        'X-KAOS-Asset-Source': 'api-first-cache',
      })
      fs.createReadStream(cachedPath).pipe(res)
      return
    }
    if (iconNegativeCache.has(clean)) {
      return sendJson(res, 404, { ok: false, error: 'Ícone indisponível no provedor API First.' })
    }
    // 3. Gateway API First -> l2api.dev/icons/<file> (tenta lowercase + Capitalized para nomes case-sensitive do cliente L2 como Accessory_tateossian_*)
    try {
      const candidates = [clean, clean[0].toUpperCase() + clean.slice(1)]
      let upstream = null
      for (const cand of candidates) {
        const resp = await fetch(`https://l2api.dev/icons/${encodeURIComponent(cand)}`, {
          signal: AbortSignal.timeout(2500),
        })
        if (resp.ok) {
          upstream = resp
          break
        }
      }
      if (!upstream) {
        iconNegativeCache.add(clean)
        return sendJson(res, 404, { ok: false, error: 'Ícone não encontrado na fonte API First.' })
      }
      const buf = Buffer.from(await upstream.arrayBuffer())
      const isPng = buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      if (!isPng) {
        iconNegativeCache.add(clean)
        return sendJson(res, 404, { ok: false, error: 'Resposta upstream não é um PNG válido.' })
      }
      fs.mkdirSync(iconCacheDir, { recursive: true })
      fs.writeFileSync(cachedPath, buf)
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
        'X-KAOS-Asset-Source': 'api-first-l2api',
      })
      res.end(buf)
      return
    } catch {
      return sendJson(res, 404, { ok: false, error: 'Fonte API First indisponível no modo offline.' })
    }
  }

  function serveCreaturePortrait(rawFile, res) {
    const clean = String(rawFile || '').trim().toLowerCase()
    if (!/^\d{4,6}\.webp$/.test(clean)) {
      return sendJson(res, 400, { ok: false, error: 'Nome de retrato de criatura inválido.' })
    }
    const candidates = [
      path.join(ROOT, 'public', 'assets', 'monsters', clean),
      path.join(creatureCacheDir, clean),
    ]
    for (const fp of candidates) {
      if (fs.existsSync(fp)) {
        res.writeHead(200, {
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Asset-Source': fp.includes('public') ? 'authorized-local' : 'visual-engine-creature-cache',
        })
        fs.createReadStream(fp).pipe(res)
        return
      }
    }
    return sendJson(res, 404, { ok: false, error: 'Retrato de criatura indisponível.' })
  }

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = urlObj.pathname
    const clientIp = req.socket.remoteAddress ?? 'local'
    const hostHeader = String(req.headers.host || '').toLowerCase()
    const isAdminSurface = mode === 'admin' || hostHeader.startsWith('admin.')

    // Subdomínio / superfície administrativa: bloquear indexação por robôs
    if (isAdminSurface && pathname === '/robots.txt' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Cache-Control': 'no-cache',
      })
      res.end('User-agent: *\nDisallow: /\n')
      return
    }

    // Identidade centralizada (Discord OAuth 2.0 + Google OAuth 2.0/OIDC PKCE, Perfil, Comentários, Votos, Favoritos, LGPD)
    if (
      pathname.startsWith('/api/auth/google/') ||
      pathname === '/api/auth/providers/status' ||
      pathname === '/api/auth/discord/start' ||
      pathname === '/api/auth/discord/callback' ||
      pathname === '/api/auth/me' ||
      pathname === '/api/auth/profile' ||
      pathname === '/api/auth/account' ||
      pathname.startsWith('/api/auth/account/') ||
      pathname.startsWith('/api/v1/public/comments') ||
      pathname.startsWith('/api/v1/user/')
    ) {
      const handled = await handleIdentity(req, res, pathname, urlObj, clientIp)
      if (handled !== false) return
    }

    if (pathname.startsWith('/api/v1/player-hub') || pathname.startsWith('/api/v1/clans')) {
      const handled = await handlePlayerHub(req, res, pathname, urlObj)
      if (handled !== false) return
    }

    // KAOS Share & Embed Engine (Snapshots, Open Graph SSR /s/:id, Visual Cards PNG/WebP/SVG & Admin Share Control)
    if (
      pathname.startsWith('/api/v1/share/') ||
      pathname.startsWith('/s/') ||
      pathname.startsWith('/api/admin/share/')
    ) {
      const handled = await handleShareEmbed(req, res, pathname, urlObj, clientIp)
      if (handled !== false) return
    }

    // Backend compartilhado: Admin (2FA, RBAC, CMS, Moderação, Wiki, Apoiadores, Auditoria) & Feed/Contribuições Públicas
    if (
      pathname.startsWith('/api/admin/') ||
      pathname.startsWith('/api/v1/public/') ||
      pathname.startsWith('/api/v1/supporters') ||
      pathname.startsWith('/uploads/supporters/')
    ) {
      const handled = await handleAdminAndCommunity(req, res, pathname, urlObj, clientIp)
      if (handled !== false) return
    }

    // KAOS Original Assets Engine — Gateway centralizado de ícones Interlude C6 (local -> cache -> API First)
    const iconMatch = pathname.match(/^\/api\/assets\/icon\/([^/]+)$/)
    if (iconMatch && req.method === 'GET') {
      await serveOriginalIcon(decodeURIComponent(iconMatch[1]), res)
      return
    }

    const creatureMatch = pathname.match(/^\/api\/assets\/creature\/([^/]+)$/)
    if (creatureMatch && req.method === 'GET') {
      serveCreaturePortrait(decodeURIComponent(creatureMatch[1]), res)
      return
    }

    // KAOS API First Gateway — Provedores configuráveis, cache TTL, rate-limit, fallback e validação cruzada
    if (pathname === '/api/gateway/providers' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        policy: 'API First (substitui armazenamento local obrigatório de dados/assets externos)',
        providers: apiGateway.listProviders(),
        cacheStats: apiGateway.getCacheStats(),
        rateStats: apiGateway.getRateStats(),
      })
    }

    if (pathname === '/api/gateway/providers/config' && req.method === 'POST') {
      const session = verifySessionCookie(req)
      if (!session || !session.authenticated) {
        return sendJson(res, 401, { ok: false, error: 'Autenticação administrativa obrigatória.' })
      }
      if (session.role !== 'admin') {
        return sendJson(res, 403, { ok: false, error: 'Apenas administradores podem alterar provedores no API Control Center.' })
      }
      try {
        const body = await readJsonBody(req)
        const result = apiGateway.updateProviderConfig(body)
        return sendJson(res, result.status, result)
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Payload inválido.' })
      }
    }

    if (pathname === '/api/gateway/cache/clear' && req.method === 'POST') {
      const session = verifySessionCookie(req)
      if (!session || !session.authenticated) {
        return sendJson(res, 401, { ok: false, error: 'Autenticação administrativa obrigatória.' })
      }
      if (session.role !== 'admin') {
        return sendJson(res, 403, { ok: false, error: 'Apenas administradores podem limpar o cache do Gateway.' })
      }
      const clearedEntries = apiGateway.clearCache()
      return sendJson(res, 200, { ok: true, clearedEntries, cacheStats: apiGateway.getCacheStats() })
    }

    if (pathname === '/api/gateway/providers/diagnose' && req.method === 'POST') {
      if (!checkRate(clientIp, 20)) return sendJson(res, 429, { ok: false, error: 'Rate limit excedido.' })
      try {
        const body = await readJsonBody(req)
        const results = await apiGateway.diagnoseProvider(body.providerId ? String(body.providerId) : undefined)
        return sendJson(res, 200, { ok: true, results, providers: apiGateway.listProviders() })
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Falha no diagnóstico.' })
      }
    }

    const gwMatch = pathname.match(/^\/api\/gateway\/interlude\/([a-z-]+)(?:\/([a-z0-9-]+))?$/)
    if (gwMatch && req.method === 'GET') {
      const [, resource, id = ''] = gwMatch
      const q = (urlObj.searchParams.get('q') ?? '').trim()
      const crossValidate = urlObj.searchParams.get('crossValidate') === '1'
      const forceOffline = urlObj.searchParams.get('forceOffline') === '1'
      const result = await apiGateway.executeQuery({ resource, id, q, crossValidate, forceOffline })
      return sendJson(res, result.status ?? 200, result)
    }

    // KAOS API v1 — Database Estruturada Interlude C6 (SQLite local, zero dependência externa)
    if (pathname === '/api/v1/interlude' || pathname.startsWith('/api/v1/interlude/')) {
      const isCacheableGet = req.method === 'GET'
      const cacheKey = `${pathname}${urlObj.search}`
      if (isCacheableGet) {
        const cached = publicApiCache.get(cacheKey)
        if (cached && cached.expiresAt > Date.now()) {
          const enc = cached.raw.length >= 1024 ? negotiateEncoding(req) : 'identity'
          const payloadBuf = enc === 'br' ? cached.br : enc === 'gzip' ? cached.gzip : cached.raw
          const headers = {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
            'X-Kaos-Cache': 'HIT',
            Vary: 'Accept-Encoding',
            'Content-Length': String(payloadBuf.length),
          }
          if (enc !== 'identity') headers['Content-Encoding'] = enc
          res.writeHead(cached.status, headers)
          res.end(payloadBuf)
          return
        }
      }
      const sendApiV1Json = (targetRes, status, payload) => {
        const raw = Buffer.from(JSON.stringify(payload), 'utf8')
        const baseHeaders = {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'no-referrer',
          'Cache-Control': isCacheableGet && status === 200 ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store',
          'X-Kaos-Cache': 'MISS',
        }
        if (isCacheableGet && status === 200) {
          const br = raw.length >= 1024 ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : raw
          const gzip = raw.length >= 1024 ? zlib.gzipSync(raw, { level: 6 }) : raw
          setBoundedMap(publicApiCache, cacheKey, { status, raw, br, gzip, expiresAt: Date.now() + PUBLIC_API_TTL_MS }, PUBLIC_API_MAX_ENTRIES)
          const enc = raw.length >= 1024 ? negotiateEncoding(req) : 'identity'
          const out = enc === 'br' ? br : enc === 'gzip' ? gzip : raw
          const headers = { ...baseHeaders, Vary: 'Accept-Encoding', 'Content-Length': String(out.length) }
          if (enc !== 'identity') headers['Content-Encoding'] = enc
          targetRes.writeHead(status, headers)
          targetRes.end(out)
          return
        }
        sendCompressedBuffer(req, targetRes, status, raw, baseHeaders)
      }
      if (handleKaosApiV1(req, res, urlObj, sendApiV1Json)) {
        return
      }
    }

    // API endpoints
    if (pathname === '/api/health' && req.method === 'GET') {
      const mem = process.memoryUsage()
      const db = checkSqliteHealth()
      return sendJson(res, 200, {
        ok: true,
        service: 'kaos-atlas-monolith',
        profile: process.env.KAOS_HOSTING_PROFILE ?? 'local-production',
        uptimeSec: Math.round(process.uptime()),
        rssMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
        heapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
        sqlite: db,
      })
    }

    if (pathname === '/api/metrics' && req.method === 'GET') {
      const mem = process.memoryUsage()
      const db = checkSqliteHealth()
      return sendJson(res, 200, {
        ok: true,
        nodeVersion: process.version,
        cpus: os.cpus().length,
        totalSystemMemMB: Math.round(os.totalmem() / (1024 * 1024)),
        processRssMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
        processHeapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
        sqliteSizeMB: Number((db.sizeBytes / (1024 * 1024)).toFixed(2)),
      })
    }

    if (pathname === '/api/auth/discord/status' && req.method === 'GET') {
      const hasClientId = Boolean(process.env.DISCORD_CLIENT_ID || process.env.VITE_DISCORD_CLIENT_ID)
      const hasClientSecret = Boolean(process.env.DISCORD_CLIENT_SECRET)
      return sendJson(res, 200, {
        ok: true,
        configured: hasClientId && hasClientSecret,
        hasClientId,
        hasClientSecret,
        mode: hasClientId && hasClientSecret ? 'oauth2-ready' : 'local-offline-only',
        note: 'Segredos nunca são retornados pela API.',
      })
    }

    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const session = verifySessionCookie(req)
      return sendJson(res, 200, { ok: true, session: session && session.authenticated ? session : null })
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': 'kaos_eval_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ ok: true }))
      return
    }

    if (pathname.startsWith('/api/3d-assets/') || pathname.startsWith('/api/3d-manifest/')) {
      if (handleModels3dRequest(req, res, urlObj)) return
    }

    if (pathname === '/api/webhooks/capabilities' && req.method === 'GET') {
      const hasTestWebhook = Boolean(process.env.KAOS_TEST_DISCORD_WEBHOOK_URL)
      return sendJson(res, 200, {
        ok: true,
        hasAuthorizedTestWebhook: hasTestWebhook,
        note: 'Segredos nunca são retornados ou registrados em logs.',
      })
    }

    // Sessão local de avaliação assinada via HMAC-SHA256 + HttpOnly (somente loopback localhost!)
    if (pathname === '/api/auth/local-eval-session' && req.method === 'POST') {
      const isLoopback = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1'
      if (!isLoopback) {
        return sendJson(res, 403, { ok: false, error: 'Sessão de avaliação permitida apenas via localhost.' })
      }
      try {
        const body = await readJsonBody(req)
        const role = String(body.role ?? '')
        const presets = {
          member: { authenticated: true, isLocalPreviewSession: true, userId: 'eval-member', displayName: 'Membro (Avaliação)', role: 'member', provider: 'discord-oauth2', serverId: 'srv-pilot-interlude', clanId: 'clan-kaos-pilot', cpId: 'cp-kaos-alpha' },
          'cp-leader': { authenticated: true, isLocalPreviewSession: true, userId: 'eval-cp-leader', displayName: 'CP Líder (Avaliação)', role: 'cp-leader', provider: 'discord-oauth2', serverId: 'srv-pilot-interlude', clanId: 'clan-kaos-pilot', cpId: 'cp-kaos-alpha' },
          'clan-leader': { authenticated: true, isLocalPreviewSession: true, userId: 'eval-clan-leader', displayName: 'KaosLeader (Avaliação)', role: 'clan-leader', provider: 'google-oidc', serverId: 'srv-pilot-interlude', clanId: 'clan-kaos-pilot', cpId: null },
          admin: { authenticated: true, isLocalPreviewSession: true, userId: 'eval-admin', displayName: 'Admin Local', role: 'admin', provider: 'admin-local', serverId: null, clanId: null, cpId: null },
        }
        const session = presets[role]
        if (!session) return sendJson(res, 400, { ok: false, error: 'Papel inválido.' })
        const token = signSessionPayload(session)
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': `kaos_eval_session=${token}; HttpOnly; SameSite=Lax; Path=/`,
          'Cache-Control': 'no-store',
        })
        res.end(JSON.stringify({ ok: true, session }))
        return
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Requisição inválida.' })
      }
    }

    // Backend RBAC & Isolamento Multitenant entre Clans (Seção 48)
    const clanMatch = pathname.match(/^\/api\/tenants\/clan\/([a-z0-9-]+)(\/comms)?$/)
    if (clanMatch) {
      const targetClanId = clanMatch[1]
      const isCommsEndpoint = Boolean(clanMatch[2])
      const session = verifySessionCookie(req)
      if (!session || !session.authenticated) {
        return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória no backend.' })
      }
      if (!SERVER_CLANS[targetClanId]) {
        return sendJson(res, 404, { ok: false, error: 'Clan não encontrado.' })
      }
      if (isCommsEndpoint) {
        // Comunicação oficial exclusiva do Líder do próprio Clan (Seção 57)
        if (session.role !== 'clan-leader' || session.clanId !== targetClanId) {
          return sendJson(res, 403, { ok: false, error: 'Apenas o Líder autorizado deste clan pode alterar a comunicação oficial.' })
        }
        return sendJson(res, 200, { ok: true, clanId: targetClanId, action: 'comms-authorized' })
      }
      // Leitura de clan: isolamento estrito contra clans adversários
      if (session.role !== 'admin' && session.clanId !== targetClanId) {
        return sendJson(res, 403, { ok: false, error: 'Acesso cruzado entre clans bloqueado pelo isolamento multitenant.' })
      }
      return sendJson(res, 200, { ok: true, clan: SERVER_CLANS[targetClanId] })
    }

    if (pathname === '/api/ai/status' && req.method === 'POST') {
      if (!checkRate(clientIp, 20)) return sendJson(res, 429, { ok: false, message: 'Rate limit excedido.' })
      try {
        const body = await readJsonBody(req)
        if (body.mode === 'disabled') {
          return sendJson(res, 200, { ok: false, status: 'desativado', message: 'IA desativada por configuração.' })
        }
        const check = validateAiEndpointUrl(String(body.endpoint ?? ''))
        if (!check.allowed) {
          return sendJson(res, 403, { ok: false, status: 'bloqueado', message: check.reason })
        }
        const tagsUrl = new URL('/api/tags', check.parsed).toString()
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 3500)
        try {
          const upstream = await fetch(tagsUrl, { signal: controller.signal })
          clearTimeout(timer)
          if (!upstream.ok) {
            return sendJson(res, 200, { ok: false, message: `Provedor respondeu HTTP ${upstream.status}.` })
          }
          const json = await upstream.json()
          const models = Array.isArray(json.models) ? json.models.map((m) => m.name) : []
          return sendJson(res, 200, { ok: true, message: `Provedor local acessível (${models.length} modelo(s)).`, models })
        } catch {
          clearTimeout(timer)
          return sendJson(res, 200, {
            ok: false,
            message: 'Ollama / provedor de IA não encontrado no endpoint informado. O KAOS Atlas permanece 100% funcional sem IA.',
          })
        }
      } catch (err) {
        return sendJson(res, 400, { ok: false, message: err instanceof Error ? err.message : 'Requisição inválida.' })
      }
    }

    if (pathname === '/api/webhooks/dispatch' && req.method === 'POST') {
      if (!checkRate(clientIp, 15)) return sendJson(res, 429, { ok: false, error: 'Rate limit de webhooks excedido.' })
      try {
        const body = await readJsonBody(req)
        const useAuthorizedTest = Boolean(body.useAuthorizedTestWebhook)
        let targetUrl = String(body.targetUrl ?? '')
        if (useAuthorizedTest) {
          const session = verifySessionCookie(req)
          if (!session || !session.authenticated || (session.role !== 'clan-leader' && session.role !== 'admin')) {
            return sendJson(res, 403, { ok: false, error: 'Apenas Líder de Clan ou Admin autenticado pode usar o webhook de teste configurado.' })
          }
          const envHook = process.env.KAOS_TEST_DISCORD_WEBHOOK_URL ?? ''
          if (!envHook) {
            return sendJson(res, 400, { ok: false, error: 'Webhook de teste autorizado não configurado no ambiente do servidor.' })
          }
          targetUrl = envHook
        }

        const platform = String(body.platform ?? 'custom-webhook')
        const check = validateExternalWebhookUrl(targetUrl)
        if (!check.allowed) {
          return sendJson(res, 403, { ok: false, error: check.reason })
        }

        let payload
        if (platform === 'discord-webhook' && body.discordPayload && typeof body.discordPayload === 'object') {
          const dp = body.discordPayload
          const content = typeof dp.content === 'string' ? dp.content.slice(0, 2000) : ''
          const embeds = Array.isArray(dp.embeds) ? dp.embeds.slice(0, 10) : []
          if (!content.trim() && embeds.length === 0) {
            return sendJson(res, 400, { ok: false, error: 'Informe conteúdo ou ao menos um embed válido.' })
          }
          payload = {
            ...(content.trim() ? { content } : {}),
            ...(typeof dp.username === 'string' && dp.username.trim() ? { username: dp.username.trim().slice(0, 80) } : {}),
            ...(typeof dp.avatar_url === 'string' && /^https:\/\//i.test(dp.avatar_url.trim()) ? { avatar_url: dp.avatar_url.trim() } : {}),
            ...(embeds.length > 0 ? { embeds } : {}),
          }
        } else {
          const text = String(body.text ?? '').slice(0, 2000)
          if (!text.trim()) {
            return sendJson(res, 400, { ok: false, error: 'Conteúdo vazio.' })
          }
          payload = platform === 'discord-webhook' ? { content: text } : { text, source: 'kaos-atlas' }
        }

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 6000)
        try {
          const resp = await fetch(check.parsed.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          clearTimeout(timer)
          return sendJson(res, resp.ok ? 200 : 502, {
            ok: resp.ok,
            upstreamStatus: resp.status,
            error: resp.ok ? null : `Webhook remoto retornou HTTP ${resp.status}`,
          })
        } catch {
          clearTimeout(timer)
          return sendJson(res, 502, { ok: false, error: 'Falha de rede/timeout ao entregar webhook.' })
        }
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'JSON inválido.' })
      }
    }

    // Servir arquivos estáticos (dist-admin/ para subdomínio/porta admin, dist/ para site público) + SPA fallback
    const activeDistDir = isAdminSurface ? ADMIN_DIST_DIR : DIST_DIR
    const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '')
    let filePath = path.join(activeDistDir, safeRel === '/' || safeRel === '\\' ? 'index.html' : safeRel)
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(activeDistDir, 'index.html')
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(
        isAdminSurface
          ? 'Build dist-admin/ não encontrado. Execute npm run build:admin.'
          : 'Build dist/ não encontrado. Execute npm run build.',
      )
      return
    }

    const ext = path.extname(filePath).toLowerCase()
    const stat = fs.statSync(filePath)
    const etag = `W/"${stat.size}-${Math.trunc(stat.mtimeMs)}"`
    const isHashedAsset = pathname.startsWith('/assets/') && !pathname.endsWith('.html')
    const isPublicEmbedRoute = !isAdminSurface && pathname.startsWith('/embed/')
    const staticHeaders = {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ETag: etag,
      'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    }
    if (isPublicEmbedRoute) {
      staticHeaders['Content-Security-Policy'] =
        "default-src 'self'; img-src 'self' data: blob: https://lh3.googleusercontent.com https://cdn.discordapp.com; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors *;"
    } else {
      staticHeaders['X-Frame-Options'] = 'DENY'
    }
    if (isAdminSurface) {
      staticHeaders['X-Robots-Tag'] = 'noindex, nofollow, noarchive'
    }
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, staticHeaders)
      res.end()
      return
    }
    if (COMPRESSIBLE_EXTS.has(ext) && stat.size >= 1024) {
      const cacheKey = `${filePath}:${etag}`
      let entry
      try {
        entry = await getStaticCompressedEntry(cacheKey, filePath, isHashedAsset ? 6 : 4)
      } catch {
        res.writeHead(503, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': '1',
        })
        res.end('Recurso temporariamente indisponível.')
        return
      }
      const enc = negotiateEncoding(req)
      const out = enc === 'br' ? entry.br : enc === 'gzip' ? entry.gzip : entry.raw
      const outHeaders = {
        ...staticHeaders,
        Vary: 'Accept-Encoding',
        'Content-Length': String(out.length),
      }
      if (enc !== 'identity') outHeaders['Content-Encoding'] = enc
      res.writeHead(200, outHeaders)
      res.end(out)
      return
    }
    staticHeaders['Accept-Ranges'] = 'bytes'
    const rangeHeader = req.headers.range
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-')
      const start = startStr === '' ? Math.max(0, stat.size - Number(endStr || 0)) : Number(startStr)
      const end = endStr === '' ? stat.size - 1 : Math.min(stat.size - 1, Number(endStr))
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` })
        res.end()
        return
      }
      const chunkLen = end - start + 1
      res.writeHead(206, {
        ...staticHeaders,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': String(chunkLen),
      })
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      fs.createReadStream(filePath, { start, end }).pipe(res)
      return
    }
    staticHeaders['Content-Length'] = String(stat.size)
    res.writeHead(200, staticHeaders)
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    fs.createReadStream(filePath).pipe(res)
  })
  server.once('close', () => {
    playerHubDb.close()
    adminDb.close()
  })
  return server
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173)
  const adminPort = Number(process.env.KAOS_ADMIN_PORT ?? 4174)
  const host = process.env.HOST ?? '0.0.0.0'
  const publicServer = createKaosServer({ mode: 'public' })
  publicServer.listen(port, host, () => {
    console.log(`KAOS Atlas Public Server ativo em http://${host}:${port}/ (Perfil: ${process.env.KAOS_HOSTING_PROFILE ?? 'local-production'})`)
  })
  if (adminPort > 0 && adminPort !== port) {
    const adminServer = createKaosServer({ mode: 'admin' })
    adminServer.listen(adminPort, host, () => {
      console.log(`KAOS Atlas Independent Admin Server ativo em http://${host}:${adminPort}/ (Subdomínio admin.* | noindex)`)
    })
  }
}
