import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import QRCode from 'qrcode'
import { z } from 'zod'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CACHE_DIR = path.join(ROOT, 'data-engine', 'cache', 'share-cards')
const CARD_SCRIPT = path.join(ROOT, 'scripts', 'render_social_card.py')
const VISUAL_PYTHON =
  process.env.KAOS_VISUAL_PYTHON ||
  (fs.existsSync('D:/KAOS-Visual-Engine/.venv/Scripts/python.exe')
    ? 'D:/KAOS-Visual-Engine/.venv/Scripts/python.exe'
    : 'D:/KAOS-Research/.venv/Scripts/python.exe')

const ALLOWED_ENTITY_TYPES = new Set([
  'portal',
  'encyclopedia',
  'item',
  'weapon',
  'armor',
  'armor-set',
  'boss-jewelry',
  'jewelry',
  'material',
  'consumable',
  'recipe',
  'recipe-stock',
  'monster',
  'npc',
  'raid',
  'raid-boss',
  'grand-boss',
  'quest',
  'skill',
  'class',
  'sets',
  'build',
  'farm',
  'craft',
  'workshop',
  'luxury',
  'special-abilities',
  'soul-crystal',
  'augmentation',
  'mob-comparator',
  'msg-editor',
  'teleport-cost',
  'tier-list',
  'xp-curve',
  'map',
  'model',
  'guide',
  'mechanics',
  'server',
  'clan',
  'community',
  'about',
  'calculator',
])

const FORBIDDEN_STATE_RE = /(access_token|refresh_token|id_token|client_secret|authorization|cookie|password|email_private|session_id|kaos_sid|kaos_admin_sid|private_key|api_key|webhook_url|webhookurl|webhook\.discord|discord\.com\/api\/webhooks|totp_secret)/i

const CreateSnapshotSchema = z.object({
  entityType: z.string().min(1).max(40),
  entityId: z.string().min(1).max(120).default('root'),
  mode: z.enum(['snapshot', 'live']).default('snapshot'),
  visibility: z.enum(['public', 'unlisted', 'private', 'clan', 'cp']).default('public'),
  locale: z.enum(['pt-BR', 'en-US', 'ru-RU', 'es-ES']).default('pt-BR'),
  theme: z.enum(['dark', 'light', 'auto']).default('dark'),
  title: z.string().min(1).max(140),
  description: z.string().max(400).default(''),
  grade: z.string().max(24).default(''),
  iconPath: z.string().max(240).default(''),
  canonicalPath: z.string().min(1).max(240),
  highlights: z.array(z.string().max(80)).max(6).default([]),
  state: z.record(z.string(), z.unknown()).default({}),
  dataVersion: z.string().max(40).default('interlude-c6-v1'),
  formulaVersion: z.string().max(40).default('kaos-engine-v3'),
})

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function sanitizeText(raw, maxLen = 200) {
  return String(raw ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen)
}

function sanitizePath(p) {
  const s = String(p || '/portal').trim()
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/admin') || s.startsWith('/api/')) return '/portal'
  return s.slice(0, 240)
}

function stripSensitiveDeep(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value
  if (typeof value === 'string') {
    if (FORBIDDEN_STATE_RE.test(value)) return undefined
    return value
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripSensitiveDeep(item, depth + 1))
      .filter((item) => item !== undefined)
  }
  if (typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_STATE_RE.test(k)) continue
      const cleaned = stripSensitiveDeep(v, depth + 1)
      if (cleaned !== undefined) out[k] = cleaned
    }
    return out
  }
  return value
}

function sanitizeStateObject(obj) {
  const raw = JSON.stringify(obj ?? {})
  if (raw.length > 32 * 1024) {
    throw new Error('Estado compartilhado excede o limite de 32KB.')
  }
  if (FORBIDDEN_STATE_RE.test(raw)) {
    throw new Error('Dados sensíveis, tokens ou webhooks privados não são permitidos em compartilhamentos.')
  }
  return stripSensitiveDeep(JSON.parse(raw))
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

function readJsonBody(req, maxBytes = 48 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error('Payload excede o limite permitido (48KB).'))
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

export function ensureShareSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS share_snapshots (
      share_id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'snapshot',
      visibility TEXT NOT NULL DEFAULT 'public',
      locale TEXT NOT NULL DEFAULT 'pt-BR',
      theme TEXT NOT NULL DEFAULT 'dark',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      grade TEXT NOT NULL DEFAULT '',
      icon_path TEXT NOT NULL DEFAULT '',
      canonical_path TEXT NOT NULL,
      highlights_json TEXT NOT NULL DEFAULT '[]',
      state_json TEXT NOT NULL DEFAULT '{}',
      data_version TEXT NOT NULL DEFAULT 'interlude-c6-v1',
      formula_version TEXT NOT NULL DEFAULT 'kaos-engine-v3',
      content_hash TEXT NOT NULL,
      views_count INTEGER NOT NULL DEFAULT 0,
      embed_views_count INTEGER NOT NULL DEFAULT 0,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_share_hash ON share_snapshots(content_hash);
    CREATE TABLE IF NOT EXISTS share_admin_config (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
  const defaultCfg = {
    enabled: true,
    allowPublicSnapshots: true,
    allowInteractiveEmbeds: true,
    maxStateBytes: 32768,
    cardCacheTtlSec: 86400,
    brandTagline: 'Knowledge. Strategy. Technology.',
  }
  db.prepare(
    `INSERT OR IGNORE INTO share_admin_config (key, value_json, updated_at) VALUES ('policy', ?, ?)`,
  ).run(JSON.stringify(defaultCfg), new Date().toISOString())
}

function buildSvgCard({ title, description, entityType, mode, locale, grade, highlights, shareUrl, theme, format }) {
  const dims =
    format === 'square'
      ? [1080, 1080]
      : format === 'story'
        ? [1080, 1920]
        : format === 'hd'
          ? [1920, 1080]
          : format === 'compact'
            ? [800, 418]
            : [1200, 630]
  const [w, h] = dims
  const light = theme === 'light'
  const bg1 = light ? '#f4f7fc' : '#0a101e'
  const bg2 = light ? '#e2eaf6' : '#162442'
  const card = light ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)'
  const fg = light ? '#0f172a' : '#f1f5f9'
  const muted = light ? '#475569' : '#94a3b8'
  const gold = light ? '#9a6700' : '#f5c451'
  const pills = (highlights || [])
    .slice(0, 4)
    .map(
      (txt, i) =>
        `<g transform="translate(${78 + i * 250}, ${h - 170})"><rect width="235" height="36" rx="10" fill="rgba(245,196,81,0.16)" stroke="${gold}" stroke-opacity="0.45"/><text x="14" y="23" fill="${gold}" font-family="Segoe UI,Arial,sans-serif" font-size="15" font-weight="700">${escapeHtml(String(txt).slice(0, 26))}</text></g>`,
    )
    .join('')
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect x="42" y="42" width="${w - 84}" height="${h - 84}" rx="22" fill="${card}" stroke="${gold}" stroke-opacity="0.4" stroke-width="2"/>
  <text x="78" y="96" fill="${gold}" font-family="Segoe UI,Arial,sans-serif" font-size="18" font-weight="800" letter-spacing="1.4">KAOS WIKI · LINEAGE II INTERLUDE C6 · ${escapeHtml(mode.toUpperCase())}</text>
  <text x="78" y="128" fill="${muted}" font-family="Segoe UI,Arial,sans-serif" font-size="15">${escapeHtml(entityType.toUpperCase())} · ${escapeHtml(locale)}${grade ? ` · GRADE ${escapeHtml(grade)}` : ''}</text>
  <text x="78" y="196" fill="${fg}" font-family="Segoe UI,Arial,sans-serif" font-size="44" font-weight="800">${escapeHtml(title.slice(0, 44))}</text>
  <text x="78" y="252" fill="${muted}" font-family="Segoe UI,Arial,sans-serif" font-size="22">${escapeHtml(description.slice(0, 88))}</text>
  ${pills}
  <line x1="78" y1="${h - 102}" x2="${w - 78}" y2="${h - 102}" stroke="${gold}" stroke-opacity="0.28"/>
  <text x="78" y="${h - 70}" fill="${muted}" font-family="Segoe UI,Arial,sans-serif" font-size="16">Knowledge. Strategy. Technology. · ${escapeHtml(shareUrl)}</text>
</svg>`
}

export function createShareEmbedRouter(db, { checkRate, verifyAdminSession }) {
  ensureShareSchema(db)
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const memoryCardCache = new Map()

  function getPolicy() {
    const row = db.prepare(`SELECT value_json FROM share_admin_config WHERE key = 'policy'`).get()
    try {
      return row ? JSON.parse(row.value_json) : { enabled: true, allowPublicSnapshots: true, allowInteractiveEmbeds: true }
    } catch {
      return { enabled: true, allowPublicSnapshots: true, allowInteractiveEmbeds: true }
    }
  }

  function invalidateCardCache(shareId) {
    for (const k of [...memoryCardCache.keys()]) {
      if (!shareId || k.startsWith(`${shareId}:`)) memoryCardCache.delete(k)
    }
    try {
      for (const f of fs.readdirSync(CACHE_DIR)) {
        if (!shareId || f.startsWith(`${shareId}-`)) {
          fs.unlinkSync(path.join(CACHE_DIR, f))
        }
      }
    } catch {
      // ignore cleanup errors
    }
  }

  function isLocalOrigin(originUrl) {
    return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i.test(
      String(originUrl || ''),
    )
  }

  function getOrigin(req) {
    const envPublic = String(process.env.KAOS_PUBLIC_ORIGIN || '').trim().replace(/\/+$/, '')
    if (envPublic && /^https:\/\/[^/\s]+$/i.test(envPublic)) return envPublic
    const proto = req.socket?.encrypted || String(req.headers['x-forwarded-proto'] || '').startsWith('https') ? 'https' : 'http'
    const host = String(req.headers.host || '127.0.0.1:4173')
    return `${proto}://${host}`
  }

  function mapRow(row, origin) {
    const shareUrl = `${origin}/s/${row.share_id}`
    const embedUrl = `${origin}/embed/${encodeURIComponent(row.entity_type)}/${encodeURIComponent(row.share_id)}`
    return {
      shareId: row.share_id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      mode: row.mode,
      visibility: row.visibility,
      locale: row.locale,
      theme: row.theme,
      title: row.title,
      description: row.description,
      grade: row.grade,
      iconPath: row.icon_path,
      canonicalPath: row.canonical_path,
      highlights: JSON.parse(row.highlights_json || '[]'),
      state: JSON.parse(row.state_json || '{}'),
      dataVersion: row.data_version,
      formulaVersion: row.formula_version,
      viewsCount: row.views_count,
      embedViewsCount: row.embed_views_count,
      createdAt: row.created_at,
      isLocalOrigin: isLocalOrigin(origin),
      shareUrl,
      embedUrl,
      cardSvgUrl: `${origin}/api/v1/share/card/${row.share_id}.svg`,
      cardPngUrl: `${origin}/api/v1/share/card/${row.share_id}.png`,
      cardWebpUrl: `${origin}/api/v1/share/card/${row.share_id}.webp`,
    }
  }

  return async function handleShareEmbed(req, res, pathname, urlObj, clientIp) {
    const origin = getOrigin(req)

    // 1. Create or deduplicate versioned Snapshot / Live Share
    if (pathname === '/api/v1/share/snapshots' && req.method === 'POST') {
      const policy = getPolicy()
      if (!policy.enabled || !policy.allowPublicSnapshots) {
        return sendJson(res, 403, { ok: false, error: 'Compartilhamento temporariamente desativado pelo administrador.' })
      }
      if (!checkRate(`share-create:${clientIp}`, 30)) {
        return sendJson(res, 429, { ok: false, error: 'Rate limit de criação de compartilhamentos excedido.' })
      }
      try {
        const body = await readJsonBody(req, 48 * 1024)
        const parsed = CreateSnapshotSchema.safeParse(body)
        if (!parsed.success) {
          return sendJson(res, 400, { ok: false, error: 'Parâmetros de compartilhamento inválidos.', details: parsed.error.issues.slice(0, 4) })
        }
        const d = parsed.data
        const entityType = ALLOWED_ENTITY_TYPES.has(d.entityType) ? d.entityType : 'guide'
        const cleanTitle = sanitizeText(d.title, 140)
        const cleanDesc = sanitizeText(d.description, 400)
        const cleanHighlights = d.highlights.map((h) => sanitizeText(h, 80)).filter(Boolean)
        const cleanPath = sanitizePath(d.canonicalPath)
        const cleanState = sanitizeStateObject(d.state)
        const stateJson = JSON.stringify(cleanState)
        const highlightsJson = JSON.stringify(cleanHighlights)
        const contentHash = crypto
          .createHash('sha256')
          .update(JSON.stringify({ entityType, entityId: d.entityId, mode: d.mode, visibility: d.visibility, locale: d.locale, theme: d.theme, cleanTitle, cleanDesc, cleanPath, stateJson }))
          .digest('hex')

        // Deduplicate identical active public snapshots
        const existing = db
          .prepare(`SELECT * FROM share_snapshots WHERE content_hash = ? AND revoked_at IS NULL LIMIT 1`)
          .get(contentHash)
        if (existing) {
          return sendJson(res, 200, { ok: true, deduplicated: true, snapshot: mapRow(existing, origin) })
        }

        const shareId = `sh_${crypto.randomBytes(6).toString('hex')}`
        const now = new Date().toISOString()
        db.prepare(
          `INSERT INTO share_snapshots (
            share_id, entity_type, entity_id, mode, visibility, locale, theme, title, description, grade, icon_path,
            canonical_path, highlights_json, state_json, data_version, formula_version, content_hash, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          shareId,
          entityType,
          sanitizeText(d.entityId, 120),
          d.mode,
          d.visibility,
          d.locale,
          d.theme,
          cleanTitle,
          cleanDesc,
          sanitizeText(d.grade, 24),
          sanitizeText(d.iconPath, 240),
          cleanPath,
          highlightsJson,
          stateJson,
          sanitizeText(d.dataVersion, 40),
          sanitizeText(d.formulaVersion, 40),
          contentHash,
          now,
        )
        const created = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ?`).get(shareId)
        return sendJson(res, 201, { ok: true, deduplicated: false, snapshot: mapRow(created, origin) })
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Falha ao criar compartilhamento.' })
      }
    }

    // 2. Duplicate a shared snapshot cleanly without mutating the original (SH-05/06)
    const dupMatch = pathname.match(/^\/api\/v1\/share\/snapshots\/([a-zA-Z0-9_-]+)\/duplicate$/)
    if (dupMatch && req.method === 'POST') {
      const orig = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ? AND revoked_at IS NULL`).get(dupMatch[1])
      if (!orig) return sendJson(res, 404, { ok: false, error: 'Compartilhamento não encontrado ou revogado.' })
      if (orig.visibility !== 'public' && orig.visibility !== 'unlisted') {
        return sendJson(res, 403, { ok: false, error: 'Compartilhamento restrito não pode ser duplicado publicamente.' })
      }
      const newId = `sh_${crypto.randomBytes(6).toString('hex')}`
      const now = new Date().toISOString()
      const newHash = crypto.createHash('sha256').update(`${orig.content_hash}:${newId}`).digest('hex')
      db.prepare(
        `INSERT INTO share_snapshots (
          share_id, entity_type, entity_id, mode, visibility, locale, theme, title, description, grade, icon_path,
          canonical_path, highlights_json, state_json, data_version, formula_version, content_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        newId,
        orig.entity_type,
        orig.entity_id,
        orig.mode,
        orig.visibility,
        orig.locale,
        orig.theme,
        `${orig.title} (Cópia)`,
        orig.description,
        orig.grade,
        orig.icon_path,
        orig.canonical_path,
        orig.highlights_json,
        orig.state_json,
        orig.data_version,
        orig.formula_version,
        newHash,
        now,
      )
      const cloned = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ?`).get(newId)
      return sendJson(res, 201, { ok: true, snapshot: mapRow(cloned, origin) })
    }

    // 3. Public Read-Only Snapshot Lookup (SH-18, SH-25, SH-26)
    const getMatch = pathname.match(/^\/api\/v1\/share\/snapshots\/([a-zA-Z0-9_-]+)$/)
    if (getMatch && req.method === 'GET') {
      const row = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ?`).get(getMatch[1])
      if (!row) return sendJson(res, 404, { ok: false, error: 'Compartilhamento não encontrado.' })
      if (row.revoked_at) return sendJson(res, 410, { ok: false, revoked: true, error: 'Este compartilhamento foi revogado.' })
      if (row.visibility !== 'public' && row.visibility !== 'unlisted') {
        return sendJson(res, 403, { ok: false, error: 'Compartilhamento privado ou restrito ao clã/CP.' })
      }
      const isEmbed = urlObj.searchParams.get('embed') === '1'
      db.prepare(
        isEmbed
          ? `UPDATE share_snapshots SET embed_views_count = embed_views_count + 1 WHERE share_id = ?`
          : `UPDATE share_snapshots SET views_count = views_count + 1 WHERE share_id = ?`,
      ).run(row.share_id)
      return sendJson(
        res,
        200,
        { ok: true, snapshot: mapRow(row, origin) },
        { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300', 'Access-Control-Allow-Origin': '*' },
      )
    }

    // 4. Versioned Public Read-Only API Summary (SH-18)
    if (pathname === '/api/v1/share/public-summary' && req.method === 'GET') {
      const limit = Math.max(1, Math.min(50, Number(urlObj.searchParams.get('limit') || 20)))
      const offset = Math.max(0, Number(urlObj.searchParams.get('offset') || 0))
      const total = db.prepare(`SELECT COUNT(*) AS c FROM share_snapshots WHERE visibility = 'public' AND revoked_at IS NULL`).get().c
      const rows = db
        .prepare(
          `SELECT * FROM share_snapshots WHERE visibility = 'public' AND revoked_at IS NULL ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        )
        .all(limit, offset)
      return sendJson(
        res,
        200,
        {
          ok: true,
          apiVersion: 'v1',
          chronicle: 'Lineage II Interlude C6',
          total,
          limit,
          offset,
          items: rows.map((r) => mapRow(r, origin)),
        },
        { 'Cache-Control': 'public, max-age=60', 'Access-Control-Allow-Origin': '*' },
      )
    }

    // 5. Visual Card Engine Endpoint: SVG, PNG & WebP with Visual Engine Pillow + Cache (SH-08, SH-09, SH-10, SH-22, SH-27)
    const cardMatch = pathname.match(/^\/api\/v1\/share\/card\/([a-zA-Z0-9_-]+)\.(svg|png|webp)$/)
    if (cardMatch && req.method === 'GET') {
      const [, shareId, ext] = cardMatch
      const row = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ?`).get(shareId)
      if (!row || row.revoked_at) {
        return sendJson(res, row?.revoked_at ? 410 : 404, { ok: false, error: 'Card indisponível ou revogado.' })
      }
      if (row.visibility !== 'public' && row.visibility !== 'unlisted') {
        return sendJson(res, 403, { ok: false, error: 'Card privado bloqueado.' })
      }
      const format = ['og', 'square', 'story', 'hd', 'compact'].includes(urlObj.searchParams.get('format') || '')
        ? urlObj.searchParams.get('format')
        : 'og'
      const theme = ['dark', 'light'].includes(urlObj.searchParams.get('theme') || '')
        ? urlObj.searchParams.get('theme')
        : row.theme === 'light'
          ? 'light'
          : 'dark'
      const includeQr = urlObj.searchParams.get('qr') !== '0'
      const cacheKey = `${shareId}:${format}:${theme}:${includeQr ? 'qr' : 'noqr'}:${ext}`
      const mime = ext === 'svg' ? 'image/svg+xml; charset=utf-8' : ext === 'webp' ? 'image/webp' : 'image/png'

      if (memoryCardCache.has(cacheKey)) {
        const buf = memoryCardCache.get(cacheKey)
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(buf.length),
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Card-Cache': 'HIT',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(buf)
        return true
      }

      const mapped = mapRow(row, origin)
      if (ext === 'svg') {
        const svgBuf = Buffer.from(
          buildSvgCard({ ...mapped, theme, format }),
          'utf8',
        )
        memoryCardCache.set(cacheKey, svgBuf)
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(svgBuf.length),
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Card-Cache': 'MISS',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(svgBuf)
        return true
      }

      // PNG / WebP via KAOS Visual Engine (Pillow) with disk cache
      const diskFile = path.join(CACHE_DIR, `${shareId}-${format}-${theme}-${includeQr ? 'qr' : 'noqr'}.${ext}`)
      if (fs.existsSync(diskFile)) {
        const buf = fs.readFileSync(diskFile)
        memoryCardCache.set(cacheKey, buf)
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(buf.length),
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Card-Cache': 'DISK-HIT',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(buf)
        return true
      }

      try {
        const payloadPath = path.join(CACHE_DIR, `${shareId}-payload.json`)
        const qrPath = path.join(CACHE_DIR, `${shareId}-qr.png`)
        if (includeQr) {
          await QRCode.toFile(qrPath, mapped.shareUrl, { width: 160, margin: 1 })
        }
        const bgArt = path.join(ROOT, 'public', 'assets', 'hero-banners', 'hero-encyclopedia-equip.webp')
        fs.writeFileSync(
          payloadPath,
          JSON.stringify({
            ...mapped,
            format,
            theme,
            bgArtPath: fs.existsSync(bgArt) ? bgArt : null,
            qrPngPath: includeQr && fs.existsSync(qrPath) ? qrPath : null,
          }),
          'utf8',
        )
        await execFileAsync(VISUAL_PYTHON, [CARD_SCRIPT, payloadPath, diskFile, ext], { timeout: 15000 })
        const buf = fs.readFileSync(diskFile)
        memoryCardCache.set(cacheKey, buf)
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(buf.length),
          'Cache-Control': 'public, max-age=86400',
          'X-KAOS-Card-Cache': 'MISS',
          'Access-Control-Allow-Origin': '*',
        })
        res.end(buf)
        return true
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Falha ao renderizar card visual.' })
      }
    }

    // 6. Crawler-Ready SSR Open Graph & Twitter Card Page (/s/:shareId) — works with ZERO JS! (SH-07)
    const ssrMatch = pathname.match(/^\/s\/([a-zA-Z0-9_-]+)$/)
    if (ssrMatch && req.method === 'GET') {
      const row = db.prepare(`SELECT * FROM share_snapshots WHERE share_id = ?`).get(ssrMatch[1])
      if (!row) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end('<!doctype html><html><body><h1>404 — Compartilhamento KAOS Wiki não encontrado</h1></body></html>')
        return true
      }
      if (row.revoked_at) {
        res.writeHead(410, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end('<!doctype html><html><body><h1>410 — Compartilhamento revogado</h1><p><a href="/portal">Abrir KAOS Wiki</a></p></body></html>')
        return true
      }
      if (row.visibility !== 'public' && row.visibility !== 'unlisted') {
        res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end('<!doctype html><html><body><h1>403 — Compartilhamento privado ou restrito</h1></body></html>')
        return true
      }
      db.prepare(`UPDATE share_snapshots SET views_count = views_count + 1 WHERE share_id = ?`).run(row.share_id)
      const m = mapRow(row, origin)
      const destPath = `${m.canonicalPath}${m.canonicalPath.includes('?') ? '&' : '?'}share=${encodeURIComponent(m.shareId)}`
      const html = `<!doctype html>
<html lang="${escapeHtml(m.locale)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(m.title)} — KAOS Wiki (Interlude C6)</title>
  <meta name="description" content="${escapeHtml(m.description)}" />
  <link rel="canonical" href="${escapeHtml(m.shareUrl)}" />
  <meta property="og:site_name" content="KAOS Wiki — Lineage II Interlude C6" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${escapeHtml(m.locale.replace('-', '_'))}" />
  <meta property="og:title" content="${escapeHtml(m.title)}" />
  <meta property="og:description" content="${escapeHtml(m.description)}" />
  <meta property="og:url" content="${escapeHtml(m.shareUrl)}" />
  <meta property="og:image" content="${escapeHtml(m.cardPngUrl)}?format=og&amp;theme=${escapeHtml(m.theme)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(m.title)}" />
  <meta name="twitter:description" content="${escapeHtml(m.description)}" />
  <meta name="twitter:image" content="${escapeHtml(m.cardPngUrl)}?format=og&amp;theme=${escapeHtml(m.theme)}" />
  <style>body{margin:0;background:#0b1120;color:#f1f5f9;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px}.card{max-width:720px;width:100%;background:#111c33;border:1px solid rgba(245,196,81,.35);border-radius:16px;padding:24px}h1{color:#f5c451;margin:8px 0}img{width:100%;border-radius:12px;margin:14px 0}a.btn{display:inline-block;padding:10px 18px;border-radius:10px;background:#f5c451;color:#0b1120;font-weight:700;text-decoration:none;margin-right:10px}</style>
</head>
<body>
  <main class="card">
    <small>KAOS WIKI · ${escapeHtml(m.mode.toUpperCase())} · ${escapeHtml(m.dataVersion)} / ${escapeHtml(m.formulaVersion)}</small>
    <h1>${escapeHtml(m.title)}</h1>
    <p>${escapeHtml(m.description)}</p>
    <img src="${escapeHtml(m.cardPngUrl)}?format=og&amp;theme=${escapeHtml(m.theme)}" alt="${escapeHtml(m.title)}" />
    <div>
      <a class="btn" href="${escapeHtml(destPath)}">Abrir na KAOS Wiki →</a>
      <a class="btn" style="background:#1e293b;color:#f1f5f9" href="${escapeHtml(m.embedUrl)}">Abrir Widget Embed</a>
    </div>
  </main>
</body>
</html>`
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
      })
      res.end(html)
      return true
    }

    // 7. Admin Share & Embed Control Endpoints (SH-26, SH-31)
    if (pathname.startsWith('/api/admin/share/')) {
      const adminSession = verifyAdminSession ? verifyAdminSession(req) : null
      if (!adminSession) {
        return sendJson(res, 401, { ok: false, error: 'Autenticação administrativa obrigatória.' })
      }
      if (pathname === '/api/admin/share/overview' && req.method === 'GET') {
        const total = db.prepare(`SELECT COUNT(*) AS c FROM share_snapshots`).get().c
        const active = db.prepare(`SELECT COUNT(*) AS c FROM share_snapshots WHERE revoked_at IS NULL`).get().c
        const revoked = db.prepare(`SELECT COUNT(*) AS c FROM share_snapshots WHERE revoked_at IS NOT NULL`).get().c
        const totals = db
          .prepare(`SELECT COALESCE(SUM(views_count),0) AS views, COALESCE(SUM(embed_views_count),0) AS embeds FROM share_snapshots`)
          .get()
        const recent = db
          .prepare(`SELECT share_id, entity_type, mode, visibility, locale, title, views_count, embed_views_count, revoked_at, created_at FROM share_snapshots ORDER BY created_at DESC LIMIT 30`)
          .all()
        const cacheFiles = fs.existsSync(CACHE_DIR) ? fs.readdirSync(CACHE_DIR).length : 0
        return sendJson(res, 200, {
          ok: true,
          policy: getPolicy(),
          stats: { total, active, revoked, totalViews: totals.views, totalEmbedViews: totals.embeds, cachedFiles: cacheFiles },
          recent,
        })
      }
      if (pathname === '/api/admin/share/revoke' && req.method === 'POST') {
        const body = await readJsonBody(req, 8 * 1024).catch(() => ({}))
        const shareId = String(body.shareId || '').trim()
        if (!shareId) return sendJson(res, 400, { ok: false, error: 'shareId obrigatório.' })
        const info = db
          .prepare(`UPDATE share_snapshots SET revoked_at = ? WHERE share_id = ?`)
          .run(new Date().toISOString(), shareId)
        invalidateCardCache(shareId)
        return sendJson(res, 200, { ok: true, revoked: info.changes > 0, shareId })
      }
      if (pathname === '/api/admin/share/cache/clear' && req.method === 'POST') {
        invalidateCardCache(null)
        return sendJson(res, 200, { ok: true, cleared: true })
      }
      if (pathname === '/api/admin/share/config' && req.method === 'POST') {
        const body = await readJsonBody(req, 8 * 1024).catch(() => ({}))
        const next = { ...getPolicy(), ...body }
        db.prepare(`INSERT OR REPLACE INTO share_admin_config (key, value_json, updated_at) VALUES ('policy', ?, ?)`).run(
          JSON.stringify(next),
          new Date().toISOString(),
        )
        return sendJson(res, 200, { ok: true, policy: next })
      }
    }

    return false
  }
}
