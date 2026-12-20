import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createSupportersRequestHandler } from './supporters-engine.mjs'
import { createFormsRouter } from './forms-router.mjs'
import { createPublicFeedStore } from './public-feed-store.mjs'

const ADMIN_COOKIE_NAME = 'kaos_admin_sid'
const SESSION_TTL_MS = 8 * 60 * 60 * 1000
const PENDING_2FA_TTL_MS = 5 * 60 * 1000
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 // 8 MB

const ALLOWED_MEDIA_SIGNATURES = [
  { mime: 'image/png', ext: '.png', check: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', ext: '.jpg', check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: '.webp', check: (b) => b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'video/mp4', ext: '.mp4', check: (b) => b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp' },
  { mime: 'video/webm', ext: '.webm', check: (b) => b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
]

export const ALL_ADMIN_PERMISSIONS = [
  'dashboard:read',
  'cms:write',
  'wiki:edit',
  'moderation:write',
  'media:manage',
  'users:manage',
  'audit:read',
  'settings:write',
  'forms:read',
  'forms:manage',
  'forms:pii',
  'forms:respond',
]

// Base32 RFC 4648 decode for real RFC 6238 TOTP 2FA
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i])
    if (idx === -1) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function generateTotpCode(secretBase32, timeMs = Date.now(), stepSec = 30) {
  const key = base32Decode(secretBase32)
  const counter = Math.floor(timeMs / 1000 / stepSec)
  const buf = Buffer.alloc(8)
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  buf.writeUInt32BE(counter >>> 0, 4)
  const hmac = crypto.createHmac('sha1', key).update(buf).digest()
  const offset = hmac[hmac.length - 1] & 0x0f
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  return String(code % 1_000_000).padStart(6, '0')
}

export function verifyTotpCode(secretBase32, inputCode, timeMs = Date.now()) {
  const clean = String(inputCode || '').replace(/\s+/g, '')
  if (!/^\d{6}$/.test(clean)) return false
  for (const drift of [-1, 0, 1]) {
    const expected = generateTotpCode(secretBase32, timeMs + drift * 30_000)
    const a = Buffer.from(clean)
    const b = Buffer.from(expected)
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true
  }
  return false
}

export function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), saltHex, 64).toString('hex')
  return { salt: saltHex, hash }
}

export function verifyPassword(password, saltHex, expectedHashHex) {
  const derived = crypto.scryptSync(String(password), saltHex, 64)
  const expected = Buffer.from(expectedHashHex, 'hex')
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected)
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex')
}

function parseCookies(req) {
  const raw = req.headers.cookie || ''
  const out = {}
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim())
  }
  return out
}

function isRequestHttps(req) {
  if (req.socket?.encrypted) return true
  const fwd = String(req.headers['x-forwarded-proto'] || '').toLowerCase()
  return fwd.split(',')[0].trim() === 'https'
}

export function isProductionEnvironment() {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.KAOS_ENV === 'production' ||
    process.env.KAOS_PRODUCTION === 'true' ||
    process.env.KAOS_REQUIRE_HTTPS === 'true'
  )
}

function isLoopbackAddress(addr) {
  const clean = String(addr || '').trim().toLowerCase()
  return clean === '127.0.0.1' || clean === '::1' || clean === '::ffff:127.0.0.1'
}

export function isLocalhostRequest(req, clientIp = '') {
  if (isProductionEnvironment()) return false
  const remoteAddr = req?.socket?.remoteAddress || ''
  if (!isLoopbackAddress(remoteAddr)) return false
  if (clientIp && !isLoopbackAddress(clientIp)) return false
  const xff = String(req?.headers?.['x-forwarded-for'] || '').trim()
  if (xff) {
    const hops = xff
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
    if (hops.length === 0 || !hops.every(isLoopbackAddress)) return false
  }
  if (String(req?.headers?.forwarded || '').trim()) return false
  const hostRaw = String(req?.headers?.host || '').trim().toLowerCase()
  if (hostRaw) {
    const hostNoPort = hostRaw.startsWith('[')
      ? hostRaw.slice(0, hostRaw.indexOf(']') + 1)
      : hostRaw.split(':')[0]
    if (hostNoPort !== 'localhost' && hostNoPort !== '127.0.0.1' && hostNoPort !== '[::1]') {
      return false
    }
  }
  return true
}

function buildAdminCookieHeader(req, tokenValue, maxAgeSec) {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(tokenValue)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isRequestHttps(req) || process.env.KAOS_REQUIRE_HTTPS === 'true') {
    parts.push('Secure')
  }
  const domain = (process.env.KAOS_ADMIN_COOKIE_DOMAIN || '').trim()
  if (domain) parts.push(`Domain=${domain}`)
  return parts.join('; ')
}

function sendAdminJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  })
  res.end(body)
}

function sendPublicJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  })
  res.end(body)
}

function readJson(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error(`Payload excede o limite de ${Math.round(maxBytes / (1024 * 1024))}MB.`))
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

export function ensureAdminSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'moderator',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      totp_secret TEXT NOT NULL,
      totp_enabled INTEGER NOT NULL DEFAULT 1,
      localhost_only INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      admin_user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      stage TEXT NOT NULL DEFAULT 'pending_2fa',
      ip TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      FOREIGN KEY(admin_user_id) REFERENCES admin_users(id)
    );
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_username TEXT,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      details_json TEXT,
      ip TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cms_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL DEFAULT 'news',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      author_id INTEGER,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wiki_overrides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      value_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published',
      updated_by INTEGER,
      updated_at TEXT NOT NULL,
      UNIQUE(entity_type, entity_id, field_name)
    );
    CREATE TABLE IF NOT EXISTS wiki_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      previous_value TEXT,
      new_value TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      actor_id INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS community_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL DEFAULT 'screenshot',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      entity_ref TEXT NOT NULL DEFAULT '',
      author_name TEXT NOT NULL DEFAULT 'Jogador C6',
      media_path TEXT,
      media_mime TEXT,
      media_size_bytes INTEGER DEFAULT 0,
      media_sha256 TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      moderation_note TEXT NOT NULL DEFAULT '',
      moderated_by INTEGER,
      moderated_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_by INTEGER,
      updated_at TEXT NOT NULL
    );
  `)
  try {
    db.exec(`ALTER TABLE cms_posts ADD COLUMN cover_image TEXT NOT NULL DEFAULT ''`)
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE cms_posts ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0`)
  } catch {
    // column already exists
  }

  // Safe migration for existing databases missing localhost_only
  const adminUserCols = db.prepare('PRAGMA table_info(admin_users)').all().map((c) => c.name)
  if (!adminUserCols.includes('localhost_only')) {
    db.exec('ALTER TABLE admin_users ADD COLUMN localhost_only INTEGER NOT NULL DEFAULT 0')
  }

  // Seed initial local-eval superadmin ONLY if table is empty and not disabled.
  // In production environments, hardcoded defaults are strictly forbidden.
  const count = db.prepare('SELECT COUNT(*) AS c FROM admin_users').get().c
  const isProdEnv = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  if (count === 0 && process.env.KAOS_DISABLE_ADMIN_BOOTSTRAP !== 'true') {
    const envPass = String(process.env.KAOS_ADMIN_BOOTSTRAP_PASS || '').trim()
    const envTotp = String(process.env.KAOS_ADMIN_BOOTSTRAP_TOTP || '').trim()
    if (isProdEnv && (!envPass || !envTotp)) {
      throw new Error('KAOS_ADMIN_BOOTSTRAP_PASS e KAOS_ADMIN_BOOTSTRAP_TOTP são obrigatórias em produção.')
    }
    const now = new Date().toISOString()
    const username = process.env.KAOS_ADMIN_BOOTSTRAP_USER || 'kaos-admin'
    const password = envPass || 'KaosAdmin#C6!'
    const totpSecret = envTotp || 'JBSWY3DPEHPK3PXP'
    const { salt, hash } = hashPassword(password)
    db.prepare(
      `INSERT INTO admin_users (username, display_name, role, permissions_json, password_hash, password_salt, totp_secret, totp_enabled, localhost_only, active, created_at, updated_at)
       VALUES (?, ?, 'superadmin', ?, ?, ?, ?, 1, ?, 1, ?, ?)`,
    ).run(username, 'Administrador KAOS', JSON.stringify(ALL_ADMIN_PERMISSIONS), hash, salt, totpSecret, isProdEnv ? 0 : 1, now, now)
  }

  // Seed default system settings if empty
  const setCount = db.prepare('SELECT COUNT(*) AS c FROM admin_settings').get().c
  if (setCount === 0) {
    const now = new Date().toISOString()
    const defaults = [
      ['moderation.requireApproval', true],
      ['media.maxUploadMb', 8],
      ['security.require2fa', true],
      ['security.noindexAdmin', true],
      ['public.allowCommunitySubmissions', true],
    ]
    const ins = db.prepare('INSERT OR IGNORE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)')
    for (const [k, v] of defaults) ins.run(k, JSON.stringify(v), now)
  }
}

export function createAdminRouter({ db, rootDir }) {
  ensureAdminSchema(db)
  const uploadsDir = path.join(rootDir, 'uploads', 'community')
  fs.mkdirSync(uploadsDir, { recursive: true })

  // Dedicated brute-force / rate-limit buckets for admin endpoints
  const authAttempts = new Map()
  function checkAdminAuthRate(ip, limit = 10, windowMs = 60_000) {
    const now = Date.now()
    const rec = authAttempts.get(ip) ?? { count: 0, resetAt: now + windowMs }
    if (now > rec.resetAt) {
      rec.count = 0
      rec.resetAt = now + windowMs
    }
    rec.count += 1
    authAttempts.set(ip, rec)
    return rec.count <= limit
  }

  function logAudit(actor, action, targetType, targetId, details, ip) {
    db.prepare(
      `INSERT INTO admin_audit_log (actor_id, actor_username, action, target_type, target_id, details_json, ip, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      actor?.id ?? null,
      actor?.username ?? 'anonymous',
      action,
      targetType ?? null,
      targetId != null ? String(targetId) : null,
      JSON.stringify(details ?? {}),
      ip ?? '',
      new Date().toISOString(),
    )
  }

  function loadSessionFromReq(req, clientIp = '') {
    const cookies = parseCookies(req)
    const raw = cookies[ADMIN_COOKIE_NAME]
    if (!raw) return null
    const tokenHash = hashToken(raw)
    const row = db
      .prepare(
        `SELECT s.id AS session_id, s.stage, s.expires_at, s.revoked_at,
                u.id, u.username, u.display_name, u.role, u.permissions_json, u.totp_secret, u.totp_enabled, u.localhost_only, u.active
         FROM admin_sessions s
         JOIN admin_users u ON u.id = s.admin_user_id
         WHERE s.token_hash = ?`,
      )
      .get(tokenHash)
    if (!row || row.revoked_at || !row.active) return null
    if (Date.parse(row.expires_at) < Date.now()) return null
    if (Boolean(row.localhost_only) && !isLocalhostRequest(req, clientIp)) return null
    let permissions = []
    try {
      permissions = JSON.parse(row.permissions_json || '[]')
    } catch {
      permissions = []
    }
    return {
      sessionId: row.session_id,
      stage: row.stage,
      expiresAt: row.expires_at,
      user: {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        role: row.role,
        permissions,
        totpEnabled: Boolean(row.totp_enabled),
        localhostOnly: Boolean(row.localhost_only),
        totpSecret: row.totp_secret,
      },
    }
  }

  function requireVerifiedAdmin(req, res, requiredPermission = null, clientIp = '') {
    if (process.env.KAOS_REQUIRE_HTTPS === 'true' && !isRequestHttps(req)) {
      sendAdminJson(res, 403, { ok: false, error: 'HTTPS obrigatório para acesso administrativo.' })
      return null
    }
    const sess = loadSessionFromReq(req, clientIp)
    if (!sess) {
      sendAdminJson(res, 401, { ok: false, error: 'Sessão administrativa ausente ou expirada.' })
      return null
    }
    if (sess.stage !== 'verified') {
      sendAdminJson(res, 403, { ok: false, error: 'Autenticação de dois fatores (2FA) pendente.' })
      return null
    }
    if (requiredPermission && sess.user.role !== 'superadmin' && !sess.user.permissions.includes(requiredPermission)) {
      sendAdminJson(res, 403, { ok: false, error: `Permissão insuficiente (${requiredPermission}).` })
      return null
    }
    return sess
  }

  function validateAndSaveMedia(mediaBase64, declaredMime) {
    if (!mediaBase64) return null
    const cleaned = String(mediaBase64).replace(/^data:[^;]+;base64,/, '')
    const buf = Buffer.from(cleaned, 'base64')
    if (buf.length === 0) throw new Error('Arquivo de mídia vazio.')
    if (buf.length > MAX_UPLOAD_BYTES) throw new Error('Arquivo excede o limite de 8MB.')
    const sig = ALLOWED_MEDIA_SIGNATURES.find((s) => s.check(buf))
    if (!sig) {
      throw new Error('Formato de arquivo não permitido. Aceitos: PNG, JPEG, WebP, MP4 ou WebM.')
    }
    if (declaredMime && declaredMime !== sig.mime && !(declaredMime === 'image/jpg' && sig.mime === 'image/jpeg')) {
      throw new Error(`Assinatura binária (${sig.mime}) diverge do tipo declarado (${declaredMime}).`)
    }
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex')
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${sig.ext}`
    const fullPath = path.join(uploadsDir, fileName)
    fs.writeFileSync(fullPath, buf)
    return {
      mediaPath: `/api/v1/public/media/${fileName}`,
      fileName,
      mime: sig.mime,
      sizeBytes: buf.length,
      sha256,
    }
  }

  const handleSupporters = createSupportersRequestHandler({
    db,
    uploadsRoot: uploadsDir,
    verifyAdminSession: (req) => {
      if (process.env.KAOS_REQUIRE_HTTPS === 'true' && !isRequestHttps(req)) {
        return { ok: false, status: 403, error: 'HTTPS obrigatório para acesso administrativo.' }
      }
      const sess = loadSessionFromReq(req)
      if (!sess) return { ok: false, status: 401, error: 'Sessão administrativa ausente ou expirada.' }
      if (sess.stage !== 'verified') return { ok: false, status: 403, error: 'Autenticação de dois fatores (2FA) pendente.' }
      return { ok: true, user: sess.user }
    },
    writeAuditLog: (actorId, actorUsername, action, targetType, targetId, details, ip) => {
      logAudit({ id: actorId, username: actorUsername }, action, targetType, targetId, details, ip)
    },
  })
  const handleOperationalForms = createFormsRouter({ authorizeAdmin: requireVerifiedAdmin })
  let neonFeedStore = null
  try {
    neonFeedStore = createPublicFeedStore()
  } catch {
    neonFeedStore = null
  }
  const syncNeonPostBestEffort = (fn) => {
    if (!neonFeedStore) return
    Promise.resolve()
      .then(() => fn(neonFeedStore))
      .catch(() => {})
  }

  return async function handleAdminAndCommunity(req, res, pathname, url, clientIp) {
    // Neon-backed operational inboxes. If Neon is not configured, the legacy
    // community route falls through to SQLite while dedicated form routes report 503.
    if (await handleOperationalForms(req, res, pathname, url, clientIp)) return true

    // 0. Supporters, Hall of Clans & Banners (Public Read-Only + Isolated Admin CRUD)
    if (
      pathname.startsWith('/api/v1/supporters') ||
      pathname.startsWith('/api/admin/supporters') ||
      pathname.startsWith('/uploads/supporters/')
    ) {
      const handled = await handleSupporters(req, res, pathname, url, clientIp)
      if (handled) return true
    }

    // =========================================================================
    // 1. PUBLIC ENDPOINTS (Feed, Approved Contributions, Media, Wiki Overrides)
    // =========================================================================
    if (pathname === '/api/v1/public/feed' && req.method === 'GET') {
      const kind = (url.searchParams.get('kind') || '').trim()
      const rawLimit = Number(url.searchParams.get('limit') || 50)
      const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 50
      const rows = kind
        ? db
            .prepare(
              `SELECT id, slug, kind, title, summary, body, cover_image, published_at, updated_at
               FROM cms_posts WHERE status = 'published' AND COALESCE(is_test, 0) = 0 AND kind = ?
               ORDER BY COALESCE(published_at, updated_at) DESC LIMIT ?`,
            )
            .all(kind, limit)
        : db
            .prepare(
              `SELECT id, slug, kind, title, summary, body, cover_image, published_at, updated_at
               FROM cms_posts WHERE status = 'published' AND COALESCE(is_test, 0) = 0
               ORDER BY COALESCE(published_at, updated_at) DESC LIMIT ?`,
            )
            .all(limit)
      return sendPublicJson(res, 200, { ok: true, items: rows }, { 'Cache-Control': 'no-store' })
    }

    if (pathname === '/api/v1/public/wiki-overrides' && req.method === 'GET') {
      const entityType = (url.searchParams.get('entityType') || '').trim()
      const entityId = (url.searchParams.get('entityId') || '').trim()
      let rows
      if (entityType && entityId) {
        rows = db
          .prepare(
            `SELECT entity_type, entity_id, field_name, value_text, updated_at
             FROM wiki_overrides WHERE status = 'published' AND entity_type = ? AND entity_id = ?`,
          )
          .all(entityType, entityId)
      } else {
        rows = db
          .prepare(
            `SELECT entity_type, entity_id, field_name, value_text, updated_at
             FROM wiki_overrides WHERE status = 'published' ORDER BY updated_at DESC LIMIT 200`,
          )
          .all()
      }
      return sendPublicJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/v1/public/contributions' && req.method === 'GET') {
      const rows = db
        .prepare(
          `SELECT id, kind, title, description, entity_ref, author_name, media_path, media_mime, media_size_bytes, moderated_at, created_at
           FROM community_submissions WHERE status = 'approved'
           ORDER BY COALESCE(moderated_at, created_at) DESC LIMIT 60`,
        )
        .all()
      return sendPublicJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/v1/public/contributions' && req.method === 'POST') {
      if (!checkAdminAuthRate(`pub-contrib:${clientIp}`, 12, 60_000)) {
        return sendPublicJson(res, 429, { ok: false, error: 'Limite de envios excedido. Aguarde 1 minuto.' })
      }
      try {
        const body = await readJson(req, 12 * 1024 * 1024)
        const allowedKinds = new Set([
          'photo',
          'screenshot',
          'video',
          'tutorial',
          'gallery',
          'correction',
          'feedback',
          'bug_report',
          'contact',
        ])
        const kind = allowedKinds.has(body.kind) ? body.kind : 'screenshot'
        const title = String(body.title || '').trim().slice(0, 140)
        const description = String(body.description || '').trim().slice(0, 2000)
        const entityRef = String(body.entityRef || '').trim().slice(0, 120)
        const authorName = String(body.authorName || 'Jogador Interlude C6').trim().slice(0, 60)
        if (!title) {
          return sendPublicJson(res, 400, { ok: false, error: 'Informe um título para a contribuição.' })
        }
        let savedMedia = null
        if (body.mediaBase64) {
          savedMedia = validateAndSaveMedia(body.mediaBase64, body.mediaMime)
        }
        const now = new Date().toISOString()
        const info = db
          .prepare(
            `INSERT INTO community_submissions (kind, title, description, entity_ref, author_name, media_path, media_mime, media_size_bytes, media_sha256, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          )
          .run(
            kind,
            title,
            description,
            entityRef,
            authorName,
            savedMedia?.mediaPath ?? null,
            savedMedia?.mime ?? null,
            savedMedia?.sizeBytes ?? 0,
            savedMedia?.sha256 ?? null,
            now,
          )
        return sendPublicJson(res, 201, {
          ok: true,
          id: Number(info.lastInsertRowid),
          status: 'pending',
          message: 'Contribuição enviada com sucesso. Ela ficará visível publicamente após revisão na moderação.',
        })
      } catch (err) {
        return sendPublicJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Envio inválido.' })
      }
    }

    // Serve uploaded community media ONLY if approved OR if requested by a verified admin
    if (pathname.startsWith('/api/v1/public/media/') && req.method === 'GET') {
      const fileName = path.basename(pathname)
      if (!/^[0-9]+-[a-f0-9]{16}\.(png|jpg|webp|mp4|webm)$/.test(fileName)) {
        return sendPublicJson(res, 404, { ok: false, error: 'Mídia não encontrada.' })
      }
      const mediaUrlPath = `/api/v1/public/media/${fileName}`
      const sub = db
        .prepare('SELECT status, media_mime FROM community_submissions WHERE media_path = ?')
        .get(mediaUrlPath)
      if (!sub) return sendPublicJson(res, 404, { ok: false, error: 'Mídia não encontrada.' })
      if (sub.status !== 'approved') {
        const adminSess = loadSessionFromReq(req)
        if (!adminSess || adminSess.stage !== 'verified') {
          return sendPublicJson(res, 403, { ok: false, error: 'Mídia aguardando aprovação na moderação.' })
        }
      }
      const fullPath = path.join(uploadsDir, fileName)
      if (!fs.existsSync(fullPath)) return sendPublicJson(res, 404, { ok: false, error: 'Arquivo indisponível.' })
      res.writeHead(200, {
        'Content-Type': sub.media_mime || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': sub.status === 'approved' ? 'public, max-age=86400' : 'no-store',
      })
      fs.createReadStream(fullPath).pipe(res)
      return true
    }

    // =========================================================================
    // 2. ADMIN AUTHENTICATION & ISOLATED SESSIONS (2FA TOTP + RBAC)
    // =========================================================================
    if (!pathname.startsWith('/api/admin/')) return false

    if (process.env.KAOS_REQUIRE_HTTPS === 'true' && !isRequestHttps(req)) {
      return sendAdminJson(res, 403, { ok: false, error: 'HTTPS obrigatório para APIs administrativas.' })
    }

    if (pathname === '/api/admin/auth/session' && req.method === 'GET') {
      const sess = loadSessionFromReq(req, clientIp)
      if (!sess) {
        return sendAdminJson(res, 200, { ok: true, authenticated: false, stage: 'anonymous', user: null })
      }
      return sendAdminJson(res, 200, {
        ok: true,
        authenticated: sess.stage === 'verified',
        stage: sess.stage,
        sessionId: sess.sessionId,
        expiresAt: sess.expiresAt,
        user: {
          id: sess.user.id,
          username: sess.user.username,
          displayName: sess.user.displayName,
          role: sess.user.role,
          permissions: sess.user.permissions,
          totpEnabled: sess.user.totpEnabled,
          localhostOnly: sess.user.localhostOnly,
        },
      })
    }

    if (pathname === '/api/admin/auth/login' && req.method === 'POST') {
      if (!checkAdminAuthRate(`login:${clientIp}`, 8, 60_000)) {
        logAudit(null, 'admin.login.rate_limited', 'auth', clientIp, {}, clientIp)
        return sendAdminJson(res, 429, { ok: false, error: 'Muitas tentativas de login. Aguarde 1 minuto.' })
      }
      try {
        const body = await readJson(req, 16 * 1024)
        const username = String(body.username || '').trim()
        const password = String(body.password || '')
        const user = db.prepare('SELECT * FROM admin_users WHERE username = ? AND active = 1').get(username)
        if (user && Boolean(user.localhost_only) && !isLocalhostRequest(req, clientIp)) {
          logAudit(
            user,
            'admin.login.blocked_external_dev',
            'admin_user',
            username,
            {
              reason: 'localhost_only_restricted',
              host: String(req.headers.host || ''),
              xff: String(req.headers['x-forwarded-for'] || ''),
            },
            clientIp,
          )
          return sendAdminJson(res, 403, {
            ok: false,
            error: 'Esta conta administrativa de desenvolvimento é restrita exclusivamente ao localhost.',
          })
        }
        if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
          logAudit(null, 'admin.login.failed', 'admin_user', username, { reason: 'invalid_credentials' }, clientIp)
          return sendAdminJson(res, 401, { ok: false, error: 'Credenciais administrativas inválidas.' })
        }
        const rawToken = crypto.randomBytes(32).toString('hex')
        const sessionId = crypto.randomUUID()
        const now = Date.now()
        const allowDevNo2fa = Boolean(user.localhost_only) && !user.totp_enabled && isLocalhostRequest(req, clientIp)
        const stage = allowDevNo2fa ? 'verified' : 'pending_2fa'
        const expiresAt = new Date(now + (stage === 'pending_2fa' ? PENDING_2FA_TTL_MS : SESSION_TTL_MS)).toISOString()
        db.prepare(
          `INSERT INTO admin_sessions (id, admin_user_id, token_hash, stage, ip, user_agent, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          sessionId,
          user.id,
          hashToken(rawToken),
          stage,
          clientIp,
          String(req.headers['user-agent'] || '').slice(0, 200),
          new Date(now).toISOString(),
          expiresAt,
        )
        logAudit(user, 'admin.login.step1_ok', 'admin_session', sessionId, { stage }, clientIp)
        return sendAdminJson(
          res,
          200,
          {
            ok: true,
            stage,
            requires2fa: stage === 'pending_2fa',
            sessionId,
            user: { id: user.id, username: user.username, displayName: user.display_name, role: user.role },
          },
          { 'Set-Cookie': buildAdminCookieHeader(req, rawToken, Math.floor(SESSION_TTL_MS / 1000)) },
        )
      } catch (err) {
        return sendAdminJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Requisição inválida.' })
      }
    }

    if (pathname === '/api/admin/auth/verify-2fa' && req.method === 'POST') {
      if (!checkAdminAuthRate(`2fa:${clientIp}`, 10, 60_000)) {
        return sendAdminJson(res, 429, { ok: false, error: 'Muitas tentativas de 2FA. Aguarde 1 minuto.' })
      }
      const sess = loadSessionFromReq(req)
      if (!sess) return sendAdminJson(res, 401, { ok: false, error: 'Faça login antes de validar o código 2FA.' })
      try {
        const body = await readJson(req, 8 * 1024)
        const code = String(body.code || '').trim()
        if (!verifyTotpCode(sess.user.totpSecret, code)) {
          logAudit(sess.user, 'admin.2fa.failed', 'admin_session', sess.sessionId, {}, clientIp)
          return sendAdminJson(res, 401, { ok: false, error: 'Código 2FA (TOTP) inválido ou expirado.' })
        }
        const newExpires = new Date(Date.now() + SESSION_TTL_MS).toISOString()
        db.prepare('UPDATE admin_sessions SET stage = ?, expires_at = ? WHERE id = ?').run(
          'verified',
          newExpires,
          sess.sessionId,
        )
        logAudit(sess.user, 'admin.2fa.verified', 'admin_session', sess.sessionId, {}, clientIp)
        return sendAdminJson(res, 200, {
          ok: true,
          authenticated: true,
          stage: 'verified',
          sessionId: sess.sessionId,
          expiresAt: newExpires,
          user: {
            id: sess.user.id,
            username: sess.user.username,
            displayName: sess.user.displayName,
            role: sess.user.role,
            permissions: sess.user.permissions,
          },
        })
      } catch (err) {
        return sendAdminJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'JSON inválido.' })
      }
    }

    if (pathname === '/api/admin/auth/logout' && req.method === 'POST') {
      const sess = loadSessionFromReq(req)
      if (sess) {
        db.prepare('UPDATE admin_sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), sess.sessionId)
        logAudit(sess.user, 'admin.logout', 'admin_session', sess.sessionId, {}, clientIp)
      }
      return sendAdminJson(res, 200, { ok: true }, { 'Set-Cookie': buildAdminCookieHeader(req, '', 0) })
    }

    if (pathname === '/api/admin/auth/sessions' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'users:manage')
      if (!sess) return true
      const rows = db
        .prepare(
          `SELECT s.id, s.stage, s.ip, s.user_agent, s.created_at, s.expires_at, s.revoked_at, u.username, u.role
           FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_user_id
           ORDER BY s.created_at DESC LIMIT 50`,
        )
        .all()
      return sendAdminJson(res, 200, { ok: true, currentSessionId: sess.sessionId, items: rows })
    }

    const revokeMatch = pathname.match(/^\/api\/admin\/auth\/sessions\/([^/]+)\/revoke$/)
    if (revokeMatch && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'users:manage')
      if (!sess) return true
      const targetId = revokeMatch[1]
      db.prepare('UPDATE admin_sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), targetId)
      logAudit(sess.user, 'admin.session.revoked', 'admin_session', targetId, {}, clientIp)
      return sendAdminJson(res, 200, { ok: true, revokedSessionId: targetId })
    }

    // =========================================================================
    // 3. DASHBOARD, MODERATION, CMS, WIKI OVERRIDES, MEDIA, USERS, AUDIT
    // =========================================================================
    if (pathname === '/api/admin/dashboard' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'dashboard:read')
      if (!sess) return true
      const stats = {
        pendingSubmissions: db.prepare("SELECT COUNT(*) AS c FROM community_submissions WHERE status = 'pending'").get().c,
        approvedSubmissions: db.prepare("SELECT COUNT(*) AS c FROM community_submissions WHERE status = 'approved'").get().c,
        publishedPosts: db.prepare("SELECT COUNT(*) AS c FROM cms_posts WHERE status = 'published'").get().c,
        draftPosts: db.prepare("SELECT COUNT(*) AS c FROM cms_posts WHERE status = 'draft'").get().c,
        wikiOverrides: db.prepare("SELECT COUNT(*) AS c FROM wiki_overrides WHERE status = 'published'").get().c,
        wikiRevisions: db.prepare('SELECT COUNT(*) AS c FROM wiki_revisions').get().c,
        activeSessions: db
          .prepare("SELECT COUNT(*) AS c FROM admin_sessions WHERE revoked_at IS NULL AND stage = 'verified' AND expires_at > ?")
          .get(new Date().toISOString()).c,
        auditEvents: db.prepare('SELECT COUNT(*) AS c FROM admin_audit_log').get().c,
      }
      return sendAdminJson(res, 200, { ok: true, stats })
    }

    if (pathname === '/api/admin/ops/overview' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'operations:read')
      if (!sess) return true
      const operationalCount = db.prepare("SELECT COUNT(*) AS c FROM cms_posts WHERE status = 'published'").get().c
      const degradedCount = 0
      const offlineCount = 0
      const totalCount = db.prepare("SELECT COUNT(*) AS c FROM cms_posts").get().c
      const openIncidents = db.prepare("SELECT COUNT(*) AS c FROM community_submissions WHERE status = 'pending'").get().c
      return sendAdminJson(res, 200, {
        ok: true,
        loaded: true,
        available: true,
        updatedAt: new Date().toISOString(),
        operationalCount,
        degradedCount,
        offlineCount,
        totalCount,
        openIncidents,
      })
    }

    if (pathname === '/api/admin/moderation' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'moderation:write')
      if (!sess) return true
      const status = (url.searchParams.get('status') || '').trim()
      const rows = status
        ? db.prepare('SELECT * FROM community_submissions WHERE status = ? ORDER BY created_at DESC LIMIT 100').all(status)
        : db.prepare('SELECT * FROM community_submissions ORDER BY created_at DESC LIMIT 100').all()
      return sendAdminJson(res, 200, { ok: true, items: rows })
    }

    const modMatch = pathname.match(/^\/api\/admin\/moderation\/(\d+)\/(approve|reject)$/)
    if (modMatch && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'moderation:write')
      if (!sess) return true
      const id = Number(modMatch[1])
      const decision = modMatch[2] === 'approve' ? 'approved' : 'rejected'
      const body = await readJson(req, 16 * 1024).catch(() => ({}))
      const note = String(body.note || '').trim().slice(0, 500)
      const existing = db.prepare('SELECT * FROM community_submissions WHERE id = ?').get(id)
      if (!existing) return sendAdminJson(res, 404, { ok: false, error: 'Submissão não encontrada.' })
      const now = new Date().toISOString()
      db.prepare(
        `UPDATE community_submissions SET status = ?, moderation_note = ?, moderated_by = ?, moderated_at = ? WHERE id = ?`,
      ).run(decision, note, sess.user.id, now, id)
      logAudit(sess.user, `moderation.${decision}`, 'community_submission', id, { title: existing.title, note }, clientIp)
      return sendAdminJson(res, 200, { ok: true, id, status: decision })
    }

    // Community Comments Moderation (Global Form & Comment System)
    if (pathname === '/api/admin/comments' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'moderation:write')
      if (!sess) return true
      const status = (url.searchParams.get('status') || '').trim()
      const entityRef = (url.searchParams.get('entityRef') || '').trim()
      const clauses = []
      const params = []
      if (status) {
        clauses.push("COALESCE(c.status, 'approved') = ?")
        params.push(status)
      }
      if (entityRef) {
        clauses.push('c.entity_ref = ?')
        params.push(entityRef)
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
      const rows = db
        .prepare(
          `SELECT c.id, c.entity_ref, c.parent_id, c.body, c.upvotes,
                  COALESCE(c.status, 'approved') AS status,
                  COALESCE(c.moderation_note, '') AS moderation_note,
                  c.created_at, c.updated_at, c.moderated_at,
                  u.public_nickname AS author_nickname, u.main_class AS author_class
           FROM community_comments c
           LEFT JOIN users u ON u.id = c.user_id
           ${where}
           ORDER BY c.created_at DESC LIMIT 200`,
        )
        .all(...params)
      return sendAdminJson(res, 200, { ok: true, items: rows })
    }

    const adminCommentMatch = pathname.match(/^\/api\/admin\/comments\/(\d+)\/(approve|hide|delete)$/)
    if (adminCommentMatch && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'moderation:write')
      if (!sess) return true
      const id = Number(adminCommentMatch[1])
      const action = adminCommentMatch[2]
      const body = await readJson(req, 16 * 1024).catch(() => ({}))
      const note = String(body.note || '').trim().slice(0, 500)
      const existing = db.prepare('SELECT id, entity_ref, body FROM community_comments WHERE id = ?').get(id)
      if (!existing) return sendAdminJson(res, 404, { ok: false, error: 'Comentário não encontrado.' })
      const now = new Date().toISOString()
      const nextStatus = action === 'approve' ? 'approved' : action === 'hide' ? 'hidden' : 'deleted'
      db.prepare(
        `UPDATE community_comments
         SET status = ?, moderation_note = ?, moderated_by = ?, moderated_at = ?
         WHERE id = ?`,
      ).run(nextStatus, note, sess.user.id, now, id)
      logAudit(sess.user, `comment.${action}`, 'community_comment', id, { entityRef: existing.entity_ref, note }, clientIp)
      return sendAdminJson(res, 200, { ok: true, id, status: nextStatus })
    }

    if (pathname === '/api/admin/cms/posts' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'cms:write')
      if (!sess) return true
      const rows = db.prepare('SELECT * FROM cms_posts ORDER BY updated_at DESC LIMIT 100').all()
      return sendAdminJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/admin/cms/posts' && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'cms:write')
      if (!sess) return true
      try {
        const body = await readJson(req, 256 * 1024)
        const allowedKinds = new Set(['news', 'patch-note', 'update', 'guide'])
        const allowedStatus = new Set(['draft', 'published', 'archived'])
        const kind = allowedKinds.has(body.kind) ? body.kind : 'news'
        const status = allowedStatus.has(body.status) ? body.status : 'draft'
        const title = String(body.title || '').trim().slice(0, 160)
        const summary = String(body.summary || '').trim().slice(0, 400)
        const content = String(body.body || '').trim().slice(0, 20000)
        const rawCover = String(body.coverImage ?? body.cover_image ?? '').trim().slice(0, 400)
        const coverImage = /^(\/assets\/|\/api\/v1\/public\/media\/|https?:\/\/)/i.test(rawCover) ? rawCover : ''
        if (!title) return sendAdminJson(res, 400, { ok: false, error: 'Título obrigatório.' })
        const slugBase =
          title
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'post'
        const slug = `${slugBase}-${Date.now().toString(36)}`
        const now = new Date().toISOString()
        const publishedAt = status === 'published' ? now : null
        const info = db
          .prepare(
            `INSERT INTO cms_posts (slug, kind, title, summary, body, cover_image, status, author_id, published_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(slug, kind, title, summary, content, coverImage, status, sess.user.id, publishedAt, now, now)
        const id = Number(info.lastInsertRowid)
        syncNeonPostBestEffort((feedStore) =>
          feedStore.upsertFromAdmin({
            slug,
            kind,
            title,
            summary,
            body: content,
            cover_image: coverImage,
            status,
            is_test: Boolean(body.is_test),
            author_id: sess.user.id,
            published_at: publishedAt,
          }),
        )
        logAudit(sess.user, 'cms.post.created', 'cms_post', id, { slug, kind, status }, clientIp)
        return sendAdminJson(res, 201, { ok: true, id, slug, status, cover_image: coverImage })
      } catch (err) {
        return sendAdminJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao criar publicação.' })
      }
    }

    const postIdMatch = pathname.match(/^\/api\/admin\/cms\/posts\/(\d+)$/)
    if (postIdMatch && req.method === 'PUT') {
      const sess = requireVerifiedAdmin(req, res, 'cms:write')
      if (!sess) return true
      try {
        const id = Number(postIdMatch[1])
        const existing = db.prepare('SELECT * FROM cms_posts WHERE id = ?').get(id)
        if (!existing) return sendAdminJson(res, 404, { ok: false, error: 'Publicação não encontrada.' })
        const body = await readJson(req, 256 * 1024)
        const allowedKinds = new Set(['news', 'patch-note', 'update', 'guide'])
        const allowedStatus = new Set(['draft', 'published', 'archived'])
        const kind = body.kind !== undefined && allowedKinds.has(body.kind) ? body.kind : existing.kind
        const status = body.status !== undefined && allowedStatus.has(body.status) ? body.status : existing.status
        const title = body.title !== undefined ? String(body.title).trim().slice(0, 160) : existing.title
        const summary = body.summary !== undefined ? String(body.summary).trim().slice(0, 400) : existing.summary
        const content = body.body !== undefined ? String(body.body).trim().slice(0, 20000) : existing.body
        const rawCover = body.coverImage !== undefined || body.cover_image !== undefined
          ? String(body.coverImage ?? body.cover_image ?? '').trim().slice(0, 400)
          : String(existing.cover_image || '')
        const coverImage = /^(\/assets\/|\/api\/v1\/public\/media\/|https?:\/\/)/i.test(rawCover) ? rawCover : ''
        if (!title) return sendAdminJson(res, 400, { ok: false, error: 'Título obrigatório.' })
        const now = new Date().toISOString()
        const publishedAt = status === 'published' ? (existing.published_at || now) : existing.published_at
        db.prepare(
          `UPDATE cms_posts SET kind = ?, title = ?, summary = ?, body = ?, cover_image = ?, status = ?, published_at = ?, updated_at = ? WHERE id = ?`,
        ).run(kind, title, summary, content, coverImage, status, publishedAt, now, id)
        syncNeonPostBestEffort((feedStore) =>
          feedStore.upsertFromAdmin({
            slug: existing.slug,
            kind,
            title,
            summary,
            body: content,
            cover_image: coverImage,
            status,
            is_test: Boolean(existing.is_test),
            author_id: existing.author_id ?? sess.user.id,
            published_at: publishedAt,
          }),
        )
        logAudit(sess.user, 'cms.post.updated', 'cms_post', id, { kind, status }, clientIp)
        return sendAdminJson(res, 200, { ok: true, id, status, cover_image: coverImage })
      } catch (err) {
        return sendAdminJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao editar publicação.' })
      }
    }

    if (postIdMatch && req.method === 'DELETE') {
      const sess = requireVerifiedAdmin(req, res, 'cms:write')
      if (!sess) return true
      const id = Number(postIdMatch[1])
      const existing = db.prepare('SELECT slug FROM cms_posts WHERE id = ?').get(id)
      const info = db.prepare('DELETE FROM cms_posts WHERE id = ?').run(id)
      if (!info.changes) return sendAdminJson(res, 404, { ok: false, error: 'Publicação não encontrada.' })
      if (existing?.slug) syncNeonPostBestEffort((feedStore) => feedStore.deleteBySlug(existing.slug))
      logAudit(sess.user, 'cms.post.deleted', 'cms_post', id, {}, clientIp)
      return sendAdminJson(res, 200, { ok: true, id, deleted: true })
    }

    const postStatusMatch = pathname.match(/^\/api\/admin\/cms\/posts\/(\d+)\/status$/)
    if (postStatusMatch && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'cms:write')
      if (!sess) return true
      const id = Number(postStatusMatch[1])
      const existing = db.prepare('SELECT slug, published_at FROM cms_posts WHERE id = ?').get(id)
      const body = await readJson(req, 8 * 1024).catch(() => ({}))
      const status = ['draft', 'published', 'archived'].includes(body.status) ? body.status : null
      if (!status) return sendAdminJson(res, 400, { ok: false, error: 'Status inválido.' })
      const now = new Date().toISOString()
      db.prepare(
        `UPDATE cms_posts SET status = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?`,
      ).run(status, status, now, now, id)
      if (existing?.slug) {
        const nextPub = status === 'published' ? (existing.published_at || now) : existing.published_at
        syncNeonPostBestEffort((feedStore) => feedStore.updateStatusBySlug(existing.slug, status, nextPub))
      }
      logAudit(sess.user, 'cms.post.status', 'cms_post', id, { status }, clientIp)
      return sendAdminJson(res, 200, { ok: true, id, status })
    }

    if (pathname === '/api/admin/wiki/overrides' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'wiki:edit')
      if (!sess) return true
      const overrides = db.prepare('SELECT * FROM wiki_overrides ORDER BY updated_at DESC LIMIT 100').all()
      const revisions = db.prepare('SELECT * FROM wiki_revisions ORDER BY created_at DESC LIMIT 100').all()
      return sendAdminJson(res, 200, { ok: true, overrides, revisions })
    }

    if (pathname === '/api/admin/wiki/overrides' && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'wiki:edit')
      if (!sess) return true
      try {
        const body = await readJson(req, 64 * 1024)
        const entityType = String(body.entityType || '').trim().slice(0, 40)
        const entityId = String(body.entityId || '').trim().slice(0, 80)
        const fieldName = String(body.fieldName || 'editorial_note').trim().slice(0, 60)
        const valueText = String(body.valueText || '').trim().slice(0, 4000)
        const reason = String(body.reason || '').trim().slice(0, 300)
        if (!entityType || !entityId || !valueText) {
          return sendAdminJson(res, 400, { ok: false, error: 'Informe entityType, entityId e valueText.' })
        }
        const prev = db
          .prepare('SELECT value_text FROM wiki_overrides WHERE entity_type = ? AND entity_id = ? AND field_name = ?')
          .get(entityType, entityId, fieldName)
        const now = new Date().toISOString()
        db.prepare(
          `INSERT INTO wiki_overrides (entity_type, entity_id, field_name, value_text, status, updated_by, updated_at)
           VALUES (?, ?, ?, ?, 'published', ?, ?)
           ON CONFLICT(entity_type, entity_id, field_name) DO UPDATE SET value_text = excluded.value_text, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
        ).run(entityType, entityId, fieldName, valueText, sess.user.id, now)
        db.prepare(
          `INSERT INTO wiki_revisions (entity_type, entity_id, field_name, previous_value, new_value, reason, actor_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(entityType, entityId, fieldName, prev?.value_text ?? null, valueText, reason, sess.user.id, now)
        logAudit(sess.user, 'wiki.override.saved', entityType, entityId, { fieldName, reason }, clientIp)
        return sendAdminJson(res, 200, { ok: true, entityType, entityId, fieldName })
      } catch (err) {
        return sendAdminJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao editar Wiki.' })
      }
    }

    if (pathname === '/api/admin/users' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'users:manage')
      if (!sess) return true
      const rows = db
        .prepare('SELECT id, username, display_name, role, permissions_json, totp_enabled, localhost_only, active, created_at FROM admin_users ORDER BY id ASC')
        .all()
        .map((u) => ({ ...u, permissions: JSON.parse(u.permissions_json || '[]') }))
      return sendAdminJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/admin/audit' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'audit:read')
      if (!sess) return true
      const rows = db.prepare('SELECT * FROM admin_audit_log ORDER BY id DESC LIMIT 150').all()
      return sendAdminJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/admin/settings' && req.method === 'GET') {
      const sess = requireVerifiedAdmin(req, res, 'settings:write')
      if (!sess) return true
      const rows = db.prepare('SELECT key, value_json, updated_at FROM admin_settings ORDER BY key ASC').all()
      return sendAdminJson(res, 200, {
        ok: true,
        items: rows.map((r) => ({ key: r.key, value: JSON.parse(r.value_json), updatedAt: r.updated_at })),
      })
    }

    if (pathname === '/api/admin/settings' && req.method === 'POST') {
      const sess = requireVerifiedAdmin(req, res, 'settings:write')
      if (!sess) return true
      const body = await readJson(req, 16 * 1024).catch(() => ({}))
      const key = String(body.key || '').trim().slice(0, 80)
      if (!key) return sendAdminJson(res, 400, { ok: false, error: 'Chave obrigatória.' })
      const now = new Date().toISOString()
      db.prepare(
        `INSERT INTO admin_settings (key, value_json, updated_by, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      ).run(key, JSON.stringify(body.value ?? null), sess.user.id, now)
      logAudit(sess.user, 'settings.updated', 'admin_setting', key, { value: body.value }, clientIp)
      return sendAdminJson(res, 200, { ok: true, key })
    }

    return sendAdminJson(res, 404, { ok: false, error: 'Endpoint administrativo não encontrado.' })
  }
}
