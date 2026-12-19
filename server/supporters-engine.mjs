import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const MAX_IMAGE_BYTES = 4 * 1024 * 1024 // 4 MB
const ALLOWED_IMAGE_SIGS = [
  { mime: 'image/png', ext: '.png', check: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', ext: '.jpg', check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: '.webp', check: (b) => b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'image/gif', ext: '.gif', check: (b) => b.length >= 6 && (b.subarray(0, 6).toString('ascii') === 'GIF89a' || b.subarray(0, 6).toString('ascii') === 'GIF87a') },
]

const VALID_PLACEMENTS = new Set(['portal_hero', 'portal_mid', 'portal2_promo_1', 'portal2_promo_2', 'catalog_top', 'sidebar_rail', 'servers_banner', 'footer_bar'])
const VALID_FORMATS = new Set(['970x90', '728x90', '468x90', '160x600', '300x250', '16:9'])
const VALID_RECRUIT = new Set(['open', 'selective', 'closed'])

export function ensureSupportersSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sponsor_servers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      chronicle TEXT NOT NULL DEFAULT 'Interlude C6',
      rates TEXT NOT NULL DEFAULT '',
      server_type TEXT NOT NULL DEFAULT 'Retail-like',
      launch_date TEXT,
      description TEXT NOT NULL DEFAULT '',
      logo_url TEXT,
      website_url TEXT,
      discord_url TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      priority INTEGER NOT NULL DEFAULT 100,
      start_at TEXT,
      end_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sponsor_clans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tag TEXT,
      server_name TEXT NOT NULL DEFAULT '',
      leader_name TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      banner_url TEXT,
      crest_url TEXT,
      ally_crest_url TEXT,
      recruitment_status TEXT NOT NULL DEFAULT 'open',
      discord_url TEXT,
      website_url TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      priority INTEGER NOT NULL DEFAULT 100,
      start_at TEXT,
      end_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sponsor_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      advertiser TEXT NOT NULL DEFAULT '',
      placement TEXT NOT NULL DEFAULT 'servers_banner',
      format TEXT NOT NULL DEFAULT '970x90',
      image_url TEXT NOT NULL,
      target_url TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      allowed_pages_json TEXT NOT NULL DEFAULT '["*"]',
      active INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 100,
      rotation_weight INTEGER NOT NULL DEFAULT 1,
      start_at TEXT,
      end_at TEXT,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  // Safe non-destructive migrations for Servers & Clans Portal + Future Ranking Architecture
  const srvCols = db.prepare('PRAGMA table_info(sponsor_servers)').all().map((c) => c.name)
  const addSrvCol = (name, def) => {
    if (!srvCols.includes(name)) db.exec(`ALTER TABLE sponsor_servers ADD COLUMN ${name} ${def}`)
  }
  addSrvCol('slug', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('banner_url', 'TEXT')
  addSrvCol('region', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('languages_json', "TEXT NOT NULL DEFAULT '[]'")
  addSrvCol('rate_xp', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('rate_sp', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('rate_adena', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('rate_drop', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('launch_at_iso', 'TEXT')
  addSrvCol('status_label', "TEXT NOT NULL DEFAULT ''")
  addSrvCol('sponsored', 'INTEGER NOT NULL DEFAULT 0')
  addSrvCol('features_json', "TEXT NOT NULL DEFAULT '[]'")
  addSrvCol('news_json', "TEXT NOT NULL DEFAULT '[]'")
  addSrvCol('gallery_json', "TEXT NOT NULL DEFAULT '[]'")
  addSrvCol('comments_enabled', 'INTEGER NOT NULL DEFAULT 1')
  addSrvCol('ranking_tier', "TEXT NOT NULL DEFAULT 'editorial'")

  const clanCols = db.prepare('PRAGMA table_info(sponsor_clans)').all().map((c) => c.name)
  const addClanCol = (name, def) => {
    if (!clanCols.includes(name)) db.exec(`ALTER TABLE sponsor_clans ADD COLUMN ${name} ${def}`)
  }
  addClanCol('recruitment_type', "TEXT NOT NULL DEFAULT 'clan'")
  addClanCol('classes_needed_json', "TEXT NOT NULL DEFAULT '[]'")
  addClanCol('languages_json', "TEXT NOT NULL DEFAULT '[]'")
  addClanCol('play_schedule', "TEXT NOT NULL DEFAULT ''")
  addClanCol('requirements', "TEXT NOT NULL DEFAULT ''")
  addClanCol('contact_authorized', "TEXT NOT NULL DEFAULT ''")
}

function slugifyServer(name, id = '') {
  const base = String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return base || (id ? `server-${id}` : 'server')
}

function parseJsonArray(raw, maxItems = 24, maxLen = 140) {
  if (Array.isArray(raw)) {
    return raw.map((v) => sanitizeText(v, maxLen)).filter(Boolean).slice(0, maxItems)
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return []
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) {
          return parsed.map((v) => sanitizeText(v, maxLen)).filter(Boolean).slice(0, maxItems)
        }
      } catch {
        // fallback to comma split
      }
    }
    return trimmed
      .split(/[,\n]/)
      .map((v) => sanitizeText(v, maxLen))
      .filter(Boolean)
      .slice(0, maxItems)
  }
  return []
}

function parseJsonObjects(raw, maxItems = 12) {
  let list = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw || '[]')
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item === 'object')
    .slice(0, maxItems)
    .map((item) => ({
      title: sanitizeText(item.title, 120),
      date: sanitizeText(item.date, 32),
      body: sanitizeText(item.body, 500),
    }))
    .filter((item) => item.title || item.body)
}

function serializePublicServer(r) {
  const slug = r.slug || `${slugifyServer(r.name, r.id)}-${r.id}`
  const languages = parseJsonArray(r.languages_json, 8, 8).map((l) => l.toLowerCase())
  const features = parseJsonArray(r.features_json, 24, 140)
  const news = parseJsonObjects(r.news_json, 12)
  const gallery = parseJsonArray(r.gallery_json, 12, 500).filter((u) => Boolean(sanitizeOptionalUrl(u)))
  return {
    id: r.id,
    slug,
    name: r.name,
    chronicle: r.chronicle,
    rates: r.rates,
    rateXp: r.rate_xp || '',
    rateSp: r.rate_sp || '',
    rateAdena: r.rate_adena || '',
    rateDrop: r.rate_drop || '',
    serverType: r.server_type,
    region: r.region || '',
    languages,
    launchDate: r.launch_date,
    launchAtIso: r.launch_at_iso || null,
    statusLabel: r.status_label || '',
    description: r.description,
    logoUrl: r.logo_url,
    bannerUrl: r.banner_url || null,
    websiteUrl: r.website_url,
    discordUrl: r.discord_url,
    featured: Boolean(r.featured),
    sponsored: Boolean(r.sponsored),
    priority: r.priority,
    features,
    news,
    gallery,
    commentsEnabled: r.comments_enabled !== 0,
    rankingArchitecture: {
      tier: r.ranking_tier || (r.sponsored ? 'sponsored' : 'editorial'),
      sponsoredSeparateFromRanking: true,
      editorialOrder: r.priority,
      popularityScore: null,
      communityRating: null,
      verifiedMetrics: null,
    },
  }
}

function serializePublicClan(r) {
  return {
    id: r.id,
    name: r.name,
    tag: r.tag,
    serverName: r.server_name,
    leaderName: r.leader_name,
    description: r.description,
    bannerUrl: r.banner_url,
    crestUrl: r.crest_url,
    allyCrestUrl: r.ally_crest_url,
    recruitmentStatus: r.recruitment_status,
    recruitmentType: r.recruitment_type === 'cp' ? 'cp' : 'clan',
    classesNeeded: parseJsonArray(r.classes_needed_json, 12, 48),
    languages: parseJsonArray(r.languages_json, 8, 8).map((l) => l.toLowerCase()),
    playSchedule: r.play_schedule || '',
    requirements: r.requirements || '',
    contactAuthorized: r.contact_authorized || '',
    discordUrl: r.discord_url,
    websiteUrl: r.website_url,
    featured: Boolean(r.featured),
    priority: r.priority,
  }
}

function sanitizeText(raw, maxLen = 240) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen)
}

function sanitizeOptionalUrl(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (s.startsWith('/uploads/supporters/') && /^\/uploads\/supporters\/[a-z0-9._-]+$/i.test(s)) {
    return s
  }
  if (s.startsWith('/assets/') && /^\/assets\/[a-z0-9/._-]+$/i.test(s) && !s.includes('..')) {
    return s
  }
  try {
    const u = new URL(s)
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString().slice(0, 500)
  } catch {
    return null
  }
  return null
}

function sanitizeIsoDate(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  const ms = Date.parse(s)
  if (!Number.isFinite(ms)) return null
  return new Date(ms).toISOString()
}

function isWithinSchedule(row, nowMs) {
  if (!row.active) return false
  if (row.start_at) {
    const s = Date.parse(row.start_at)
    if (Number.isFinite(s) && nowMs < s) return false
  }
  if (row.end_at) {
    const e = Date.parse(row.end_at)
    if (Number.isFinite(e) && nowMs > e) return false
  }
  return true
}

function sendJson(res, status, payload, isAdmin = false) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': isAdmin ? 'no-store' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...(isAdmin ? { 'X-Robots-Tag': 'noindex, nofollow, noarchive' } : {}),
  })
  res.end(JSON.stringify(payload))
  return true
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > maxBytes) {
        reject(new Error('Payload excede o limite permitido (6MB).'))
        req.destroy()
        return
      }
      chunks.push(c)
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

export function createSupportersRequestHandler({ db, uploadsRoot, verifyAdminSession, writeAuditLog }) {
  ensureSupportersSchema(db)
  const supportersUploadDir = path.join(uploadsRoot, 'supporters')
  fs.mkdirSync(supportersUploadDir, { recursive: true })

  return async function handleSupporters(req, res, pathname, _urlObj, clientIp) {
    // 1. Safe static image serving for uploaded supporter logos / flags / banners
    const uploadMatch = pathname.match(/^\/uploads\/supporters\/([a-z0-9._-]+)$/i)
    if (uploadMatch && req.method === 'GET') {
      const safeName = path.basename(uploadMatch[1])
      const fullPath = path.join(supportersUploadDir, safeName)
      if (!fs.existsSync(fullPath)) {
        res.writeHead(404)
        res.end('Not found')
        return true
      }
      const ext = path.extname(safeName).toLowerCase()
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg'
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      })
      fs.createReadStream(fullPath).pipe(res)
      return true
    }

    // 2. Public read-only endpoint: active scheduled servers, clans, and banners (zero admin data!)
    if (pathname === '/api/v1/supporters' && req.method === 'GET') {
      const nowMs = Date.now()
      const servers = db
        .prepare('SELECT * FROM sponsor_servers WHERE active = 1 ORDER BY featured DESC, priority ASC, id ASC')
        .all()
        .filter((r) => isWithinSchedule(r, nowMs))
        .map(serializePublicServer)

      const clans = db
        .prepare('SELECT * FROM sponsor_clans WHERE active = 1 ORDER BY featured DESC, priority ASC, id ASC')
        .all()
        .filter((r) => isWithinSchedule(r, nowMs))
        .map(serializePublicClan)

      const banners = db
        .prepare('SELECT * FROM sponsor_banners WHERE active = 1 ORDER BY priority ASC, id ASC')
        .all()
        .filter((r) => isWithinSchedule(r, nowMs))
        .map((r) => {
          let allowedPages = ['*']
          try {
            const parsed = JSON.parse(r.allowed_pages_json || '["*"]')
            if (Array.isArray(parsed) && parsed.length > 0) allowedPages = parsed.map(String)
          } catch {
            allowedPages = ['*']
          }
          return {
            id: r.id,
            title: r.title,
            advertiser: r.advertiser,
            placement: r.placement,
            format: r.format,
            imageUrl: r.image_url,
            targetUrl: r.target_url,
            altText: r.alt_text,
            allowedPages,
            priority: r.priority,
            rotationWeight: r.rotation_weight,
          }
        })

      sendJson(
        res,
        200,
        {
          ok: true,
          servers,
          clans,
          banners,
          meta: {
            rankingArchitectureReady: true,
            sponsoredSeparateFromRanking: true,
          },
        },
        false,
      )
      return true
    }

    // 2b. Public individual server detail endpoint (/api/v1/supporters/servers/:slugOrId)
    const pubSrvMatch = pathname.match(/^\/api\/v1\/supporters\/servers\/([^/]+)$/)
    if (pubSrvMatch && req.method === 'GET') {
      const key = decodeURIComponent(pubSrvMatch[1]).trim().toLowerCase()
      const nowMs = Date.now()
      const allActive = db
        .prepare('SELECT * FROM sponsor_servers WHERE active = 1')
        .all()
        .filter((r) => isWithinSchedule(r, nowMs))
        .map(serializePublicServer)
      const found = allActive.find(
        (s) => String(s.id) === key || s.slug.toLowerCase() === key || slugifyServer(s.name).toLowerCase() === key,
      )
      if (!found) {
        sendJson(res, 404, { ok: false, error: 'Servidor não encontrado.' }, false)
        return true
      }
      const relatedClans = db
        .prepare('SELECT * FROM sponsor_clans WHERE active = 1 ORDER BY featured DESC, priority ASC, id ASC')
        .all()
        .filter((r) => isWithinSchedule(r, nowMs))
        .map(serializePublicClan)
        .filter((c) => c.serverName && c.serverName.toLowerCase().includes(found.name.toLowerCase()))
      sendJson(res, 200, { ok: true, server: found, relatedClans }, false)
      return true
    }

    // 3. Public non-blocking impression / click counter for active banners
    const eventMatch = pathname.match(/^\/api\/v1\/supporters\/banners\/(\d+)\/event$/)
    if (eventMatch && req.method === 'POST') {
      const id = Number(eventMatch[1])
      try {
        const body = await readJsonBody(req, 4096)
        const kind = body?.event === 'click' ? 'clicks' : 'impressions'
        db.prepare(`UPDATE sponsor_banners SET ${kind} = ${kind} + 1 WHERE id = ? AND active = 1`).run(id)
        sendJson(res, 200, { ok: true }, false)
      } catch {
        sendJson(res, 400, { ok: false, error: 'Evento inválido.' }, false)
      }
      return true
    }

    // 4. Isolated Admin endpoints (/api/admin/supporters/*) — ALWAYS require verified 2FA admin session!
    if (!pathname.startsWith('/api/admin/supporters')) return false

    const adminCtx = verifyAdminSession(req)
    if (!adminCtx?.ok) {
      sendJson(res, adminCtx?.status || 401, { ok: false, error: adminCtx?.error || 'Sessão administrativa obrigatória.' }, true)
      return true
    }
    const actor = adminCtx.user
    const nowIso = new Date().toISOString()

    // GET all supporters for Admin panel
    if (pathname === '/api/admin/supporters' && req.method === 'GET') {
      const servers = db.prepare('SELECT * FROM sponsor_servers ORDER BY priority ASC, id DESC').all()
      const clans = db.prepare('SELECT * FROM sponsor_clans ORDER BY priority ASC, id DESC').all()
      const banners = db.prepare('SELECT * FROM sponsor_banners ORDER BY priority ASC, id DESC').all()
      sendJson(res, 200, { ok: true, servers, clans, banners }, true)
      return true
    }

    // POST image upload (magic-byte verified PNG/JPEG/WebP only, <= 4MB)
    if (pathname === '/api/admin/supporters/upload' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 6 * 1024 * 1024)
        const raw = String(body.dataUrl || body.base64 || '').trim()
        const b64 = raw.includes(',') ? raw.split(',')[1] : raw
        if (!b64) return sendJson(res, 400, { ok: false, error: 'Imagem ausente.' }, true)
        const buf = Buffer.from(b64, 'base64')
        if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) {
          return sendJson(res, 400, { ok: false, error: 'Imagem excede o limite de 4MB.' }, true)
        }
        const sig = ALLOWED_IMAGE_SIGS.find((s) => s.check(buf))
        if (!sig) {
          return sendJson(res, 400, { ok: false, error: 'Formato não permitido. Envie apenas PNG, JPG ou WebP válidos.' }, true)
        }
        const sha = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)
        const kindPrefix = sanitizeText(body.kind || 'media', 20).replace(/[^a-z0-9_-]/gi, '') || 'media'
        const fileName = `${kindPrefix}-${sha}${sig.ext}`
        fs.writeFileSync(path.join(supportersUploadDir, fileName), buf)
        const publicUrl = `/uploads/supporters/${fileName}`
        writeAuditLog?.(actor.id, actor.username, 'supporters:upload_image', 'supporter_media', fileName, { mime: sig.mime, sizeBytes: buf.length }, clientIp)
        sendJson(res, 200, { ok: true, url: publicUrl, mime: sig.mime, sizeBytes: buf.length }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Falha no upload.' }, true)
      }
      return true
    }

    // SERVERS CRUD
    if (pathname === '/api/admin/supporters/servers' && req.method === 'POST') {
      try {
        const b = await readJsonBody(req)
        const name = sanitizeText(b.name, 100)
        if (!name) return sendJson(res, 400, { ok: false, error: 'Nome do servidor obrigatório.' }, true)
        const stmt = db.prepare(`
          INSERT INTO sponsor_servers
            (name, slug, chronicle, rates, rate_xp, rate_sp, rate_adena, rate_drop, server_type, region, languages_json,
             launch_date, launch_at_iso, status_label, description, logo_url, banner_url, website_url, discord_url,
             features_json, news_json, gallery_json, comments_enabled, sponsored, ranking_tier,
             active, featured, priority, start_at, end_at, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        const languages = parseJsonArray(b.languages ?? b.languages_json, 8, 8).map((l) => l.toLowerCase())
        const features = parseJsonArray(b.features ?? b.features_json, 24, 140)
        const news = parseJsonObjects(b.news ?? b.news_json, 12)
        const gallery = parseJsonArray(b.gallery ?? b.gallery_json, 12, 500).filter((u) => Boolean(sanitizeOptionalUrl(u)))
        const slugVal = sanitizeText(b.slug || '', 64) || slugifyServer(name)
        const info = stmt.run(
          name,
          slugVal,
          sanitizeText(b.chronicle || 'Interlude C6', 48),
          sanitizeText(b.rates || '', 64),
          sanitizeText(b.rateXp ?? b.rate_xp ?? '', 24),
          sanitizeText(b.rateSp ?? b.rate_sp ?? '', 24),
          sanitizeText(b.rateAdena ?? b.rate_adena ?? '', 24),
          sanitizeText(b.rateDrop ?? b.rate_drop ?? '', 24),
          sanitizeText(b.serverType || b.server_type || 'Mid Rate', 48),
          sanitizeText(b.region || '', 48),
          JSON.stringify(languages),
          sanitizeText(b.launchDate || b.launch_date || '', 32) || null,
          sanitizeIsoDate(b.launchAtIso || b.launch_at_iso),
          sanitizeText(b.statusLabel || b.status_label || '', 32),
          sanitizeText(b.description || '', 800),
          sanitizeOptionalUrl(b.logoUrl || b.logo_url),
          sanitizeOptionalUrl(b.bannerUrl || b.banner_url),
          sanitizeOptionalUrl(b.websiteUrl || b.website_url),
          sanitizeOptionalUrl(b.discordUrl || b.discord_url),
          JSON.stringify(features),
          JSON.stringify(news),
          JSON.stringify(gallery),
          b.commentsEnabled === false || b.comments_enabled === 0 ? 0 : 1,
          b.sponsored ? 1 : 0,
          sanitizeText(b.rankingTier || b.ranking_tier || (b.sponsored ? 'sponsored' : 'editorial'), 32),
          b.active === false || b.active === 0 ? 0 : 1,
          b.featured ? 1 : 0,
          Number.isFinite(Number(b.priority)) ? Number(b.priority) : 100,
          sanitizeIsoDate(b.startAt || b.start_at),
          sanitizeIsoDate(b.endAt || b.end_at),
          nowIso,
          nowIso,
        )
        const created = db.prepare('SELECT * FROM sponsor_servers WHERE id = ?').get(info.lastInsertRowid)
        writeAuditLog?.(actor.id, actor.username, 'supporters:create_server', 'sponsor_server', String(info.lastInsertRowid), { name }, clientIp)
        sendJson(res, 201, { ok: true, server: created }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao criar servidor.' }, true)
      }
      return true
    }

    const srvIdMatch = pathname.match(/^\/api\/admin\/supporters\/servers\/(\d+)$/)
    if (srvIdMatch && req.method === 'PUT') {
      const id = Number(srvIdMatch[1])
      try {
        const cur = db.prepare('SELECT * FROM sponsor_servers WHERE id = ?').get(id)
        if (!cur) return sendJson(res, 404, { ok: false, error: 'Servidor não encontrado.' }, true)
        const b = await readJsonBody(req)
        db.prepare(`
          UPDATE sponsor_servers SET
            name = ?, slug = ?, chronicle = ?, rates = ?, rate_xp = ?, rate_sp = ?, rate_adena = ?, rate_drop = ?,
            server_type = ?, region = ?, languages_json = ?, launch_date = ?, launch_at_iso = ?, status_label = ?,
            description = ?, logo_url = ?, banner_url = ?, website_url = ?, discord_url = ?,
            features_json = ?, news_json = ?, gallery_json = ?, comments_enabled = ?, sponsored = ?, ranking_tier = ?,
            active = ?, featured = ?, priority = ?, start_at = ?, end_at = ?, updated_at = ?
          WHERE id = ?
        `).run(
          b.name !== undefined ? sanitizeText(b.name, 100) || cur.name : cur.name,
          b.slug !== undefined ? sanitizeText(b.slug, 64) || cur.slug : cur.slug,
          b.chronicle !== undefined ? sanitizeText(b.chronicle, 48) : cur.chronicle,
          b.rates !== undefined ? sanitizeText(b.rates, 64) : cur.rates,
          b.rateXp !== undefined || b.rate_xp !== undefined ? sanitizeText(b.rateXp ?? b.rate_xp, 24) : cur.rate_xp || '',
          b.rateSp !== undefined || b.rate_sp !== undefined ? sanitizeText(b.rateSp ?? b.rate_sp, 24) : cur.rate_sp || '',
          b.rateAdena !== undefined || b.rate_adena !== undefined ? sanitizeText(b.rateAdena ?? b.rate_adena, 24) : cur.rate_adena || '',
          b.rateDrop !== undefined || b.rate_drop !== undefined ? sanitizeText(b.rateDrop ?? b.rate_drop, 24) : cur.rate_drop || '',
          b.serverType !== undefined || b.server_type !== undefined ? sanitizeText(b.serverType ?? b.server_type, 48) : cur.server_type,
          b.region !== undefined ? sanitizeText(b.region, 48) : cur.region || '',
          b.languages !== undefined || b.languages_json !== undefined
            ? JSON.stringify(parseJsonArray(b.languages ?? b.languages_json, 8, 8).map((l) => l.toLowerCase()))
            : cur.languages_json || '[]',
          b.launchDate !== undefined || b.launch_date !== undefined ? sanitizeText(b.launchDate ?? b.launch_date, 32) || null : cur.launch_date,
          b.launchAtIso !== undefined || b.launch_at_iso !== undefined ? sanitizeIsoDate(b.launchAtIso ?? b.launch_at_iso) : cur.launch_at_iso,
          b.statusLabel !== undefined || b.status_label !== undefined ? sanitizeText(b.statusLabel ?? b.status_label, 32) : cur.status_label || '',
          b.description !== undefined ? sanitizeText(b.description, 800) : cur.description,
          b.logoUrl !== undefined || b.logo_url !== undefined ? sanitizeOptionalUrl(b.logoUrl ?? b.logo_url) : cur.logo_url,
          b.bannerUrl !== undefined || b.banner_url !== undefined ? sanitizeOptionalUrl(b.bannerUrl ?? b.banner_url) : cur.banner_url,
          b.websiteUrl !== undefined || b.website_url !== undefined ? sanitizeOptionalUrl(b.websiteUrl ?? b.website_url) : cur.website_url,
          b.discordUrl !== undefined || b.discord_url !== undefined ? sanitizeOptionalUrl(b.discordUrl ?? b.discord_url) : cur.discord_url,
          b.features !== undefined || b.features_json !== undefined ? JSON.stringify(parseJsonArray(b.features ?? b.features_json, 24, 140)) : cur.features_json || '[]',
          b.news !== undefined || b.news_json !== undefined ? JSON.stringify(parseJsonObjects(b.news ?? b.news_json, 12)) : cur.news_json || '[]',
          b.gallery !== undefined || b.gallery_json !== undefined
            ? JSON.stringify(parseJsonArray(b.gallery ?? b.gallery_json, 12, 500).filter((u) => Boolean(sanitizeOptionalUrl(u))))
            : cur.gallery_json || '[]',
          b.commentsEnabled !== undefined || b.comments_enabled !== undefined ? ((b.commentsEnabled ?? b.comments_enabled) ? 1 : 0) : cur.comments_enabled ?? 1,
          b.sponsored !== undefined ? (b.sponsored ? 1 : 0) : cur.sponsored ?? 0,
          b.rankingTier !== undefined || b.ranking_tier !== undefined ? sanitizeText(b.rankingTier ?? b.ranking_tier, 32) : cur.ranking_tier || 'editorial',
          b.active !== undefined ? (b.active ? 1 : 0) : cur.active,
          b.featured !== undefined ? (b.featured ? 1 : 0) : cur.featured,
          b.priority !== undefined && Number.isFinite(Number(b.priority)) ? Number(b.priority) : cur.priority,
          b.startAt !== undefined || b.start_at !== undefined ? sanitizeIsoDate(b.startAt ?? b.start_at) : cur.start_at,
          b.endAt !== undefined || b.end_at !== undefined ? sanitizeIsoDate(b.endAt ?? b.end_at) : cur.end_at,
          nowIso,
          id,
        )
        const updated = db.prepare('SELECT * FROM sponsor_servers WHERE id = ?').get(id)
        writeAuditLog?.(actor.id, actor.username, 'supporters:update_server', 'sponsor_server', String(id), { active: updated.active }, clientIp)
        sendJson(res, 200, { ok: true, server: updated }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao atualizar servidor.' }, true)
      }
      return true
    }
    if (srvIdMatch && req.method === 'DELETE') {
      const id = Number(srvIdMatch[1])
      db.prepare('DELETE FROM sponsor_servers WHERE id = ?').run(id)
      writeAuditLog?.(actor.id, actor.username, 'supporters:delete_server', 'sponsor_server', String(id), {}, clientIp)
      sendJson(res, 200, { ok: true, deletedId: id }, true)
      return true
    }

    // CLANS (HALL OF CLANS & RECRUITMENT) CRUD
    if (pathname === '/api/admin/supporters/clans' && req.method === 'POST') {
      try {
        const b = await readJsonBody(req)
        const name = sanitizeText(b.name, 80)
        if (!name) return sendJson(res, 400, { ok: false, error: 'Nome do clã obrigatório.' }, true)
        const recStatus = VALID_RECRUIT.has(b.recruitmentStatus || b.recruitment_status) ? (b.recruitmentStatus || b.recruitment_status) : 'open'
        const recType = (b.recruitmentType || b.recruitment_type) === 'cp' ? 'cp' : 'clan'
        const classesNeeded = parseJsonArray(b.classesNeeded ?? b.classes_needed_json, 12, 48)
        const languages = parseJsonArray(b.languages ?? b.languages_json, 8, 8).map((l) => l.toLowerCase())
        const info = db.prepare(`
          INSERT INTO sponsor_clans
            (name, tag, server_name, leader_name, description, banner_url, crest_url, ally_crest_url,
             recruitment_status, recruitment_type, classes_needed_json, languages_json, play_schedule, requirements, contact_authorized,
             discord_url, website_url, active, featured, priority, start_at, end_at, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          name,
          sanitizeText(b.tag || '', 24) || null,
          sanitizeText(b.serverName || b.server_name || '', 80),
          sanitizeText(b.leaderName || b.leader_name || '', 64),
          sanitizeText(b.description || '', 480),
          sanitizeOptionalUrl(b.bannerUrl || b.banner_url),
          sanitizeOptionalUrl(b.crestUrl || b.crest_url),
          sanitizeOptionalUrl(b.allyCrestUrl || b.ally_crest_url),
          recStatus,
          recType,
          JSON.stringify(classesNeeded),
          JSON.stringify(languages),
          sanitizeText(b.playSchedule || b.play_schedule || '', 80),
          sanitizeText(b.requirements || '', 240),
          sanitizeText(b.contactAuthorized || b.contact_authorized || '', 120),
          sanitizeOptionalUrl(b.discordUrl || b.discord_url),
          sanitizeOptionalUrl(b.websiteUrl || b.website_url),
          b.active === false || b.active === 0 ? 0 : 1,
          b.featured ? 1 : 0,
          Number.isFinite(Number(b.priority)) ? Number(b.priority) : 100,
          sanitizeIsoDate(b.startAt || b.start_at),
          sanitizeIsoDate(b.endAt || b.end_at),
          nowIso,
          nowIso,
        )
        const created = db.prepare('SELECT * FROM sponsor_clans WHERE id = ?').get(info.lastInsertRowid)
        writeAuditLog?.(actor.id, actor.username, 'supporters:create_clan', 'sponsor_clan', String(info.lastInsertRowid), { name }, clientIp)
        sendJson(res, 201, { ok: true, clan: created }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao criar clã.' }, true)
      }
      return true
    }

    const clanIdMatch = pathname.match(/^\/api\/admin\/supporters\/clans\/(\d+)$/)
    if (clanIdMatch && req.method === 'PUT') {
      const id = Number(clanIdMatch[1])
      try {
        const cur = db.prepare('SELECT * FROM sponsor_clans WHERE id = ?').get(id)
        if (!cur) return sendJson(res, 404, { ok: false, error: 'Clã não encontrado.' }, true)
        const b = await readJsonBody(req)
        const recRaw = b.recruitmentStatus ?? b.recruitment_status
        const recStatus = recRaw !== undefined && VALID_RECRUIT.has(recRaw) ? recRaw : cur.recruitment_status
        const recTypeRaw = b.recruitmentType ?? b.recruitment_type
        const recType = recTypeRaw !== undefined ? (recTypeRaw === 'cp' ? 'cp' : 'clan') : cur.recruitment_type || 'clan'
        db.prepare(`
          UPDATE sponsor_clans SET
            name = ?, tag = ?, server_name = ?, leader_name = ?, description = ?,
            banner_url = ?, crest_url = ?, ally_crest_url = ?,
            recruitment_status = ?, recruitment_type = ?, classes_needed_json = ?, languages_json = ?,
            play_schedule = ?, requirements = ?, contact_authorized = ?,
            discord_url = ?, website_url = ?, active = ?, featured = ?, priority = ?,
            start_at = ?, end_at = ?, updated_at = ?
          WHERE id = ?
        `).run(
          b.name !== undefined ? sanitizeText(b.name, 80) || cur.name : cur.name,
          b.tag !== undefined ? sanitizeText(b.tag, 24) || null : cur.tag,
          b.serverName !== undefined || b.server_name !== undefined ? sanitizeText(b.serverName ?? b.server_name, 80) : cur.server_name,
          b.leaderName !== undefined || b.leader_name !== undefined ? sanitizeText(b.leaderName ?? b.leader_name, 64) : cur.leader_name,
          b.description !== undefined ? sanitizeText(b.description, 480) : cur.description,
          b.bannerUrl !== undefined || b.banner_url !== undefined ? sanitizeOptionalUrl(b.bannerUrl ?? b.banner_url) : cur.banner_url,
          b.crestUrl !== undefined || b.crest_url !== undefined ? sanitizeOptionalUrl(b.crestUrl ?? b.crest_url) : cur.crest_url,
          b.allyCrestUrl !== undefined || b.ally_crest_url !== undefined ? sanitizeOptionalUrl(b.allyCrestUrl ?? b.ally_crest_url) : cur.ally_crest_url,
          recStatus,
          recType,
          b.classesNeeded !== undefined || b.classes_needed_json !== undefined
            ? JSON.stringify(parseJsonArray(b.classesNeeded ?? b.classes_needed_json, 12, 48))
            : cur.classes_needed_json || '[]',
          b.languages !== undefined || b.languages_json !== undefined
            ? JSON.stringify(parseJsonArray(b.languages ?? b.languages_json, 8, 8).map((l) => l.toLowerCase()))
            : cur.languages_json || '[]',
          b.playSchedule !== undefined || b.play_schedule !== undefined ? sanitizeText(b.playSchedule ?? b.play_schedule, 80) : cur.play_schedule || '',
          b.requirements !== undefined ? sanitizeText(b.requirements, 240) : cur.requirements || '',
          b.contactAuthorized !== undefined || b.contact_authorized !== undefined ? sanitizeText(b.contactAuthorized ?? b.contact_authorized, 120) : cur.contact_authorized || '',
          b.discordUrl !== undefined || b.discord_url !== undefined ? sanitizeOptionalUrl(b.discordUrl ?? b.discord_url) : cur.discord_url,
          b.websiteUrl !== undefined || b.website_url !== undefined ? sanitizeOptionalUrl(b.websiteUrl ?? b.website_url) : cur.website_url,
          b.active !== undefined ? (b.active ? 1 : 0) : cur.active,
          b.featured !== undefined ? (b.featured ? 1 : 0) : cur.featured,
          b.priority !== undefined && Number.isFinite(Number(b.priority)) ? Number(b.priority) : cur.priority,
          b.startAt !== undefined || b.start_at !== undefined ? sanitizeIsoDate(b.startAt ?? b.start_at) : cur.start_at,
          b.endAt !== undefined || b.end_at !== undefined ? sanitizeIsoDate(b.endAt ?? b.end_at) : cur.end_at,
          nowIso,
          id,
        )
        const updated = db.prepare('SELECT * FROM sponsor_clans WHERE id = ?').get(id)
        writeAuditLog?.(actor.id, actor.username, 'supporters:update_clan', 'sponsor_clan', String(id), { active: updated.active }, clientIp)
        sendJson(res, 200, { ok: true, clan: updated }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao atualizar clã.' }, true)
      }
      return true
    }
    if (clanIdMatch && req.method === 'DELETE') {
      const id = Number(clanIdMatch[1])
      db.prepare('DELETE FROM sponsor_clans WHERE id = ?').run(id)
      writeAuditLog?.(actor.id, actor.username, 'supporters:delete_clan', 'sponsor_clan', String(id), {}, clientIp)
      sendJson(res, 200, { ok: true, deletedId: id }, true)
      return true
    }

    // BANNERS CRUD
    if (pathname === '/api/admin/supporters/banners' && req.method === 'POST') {
      try {
        const b = await readJsonBody(req)
        const title = sanitizeText(b.title, 120)
        const imageUrl = sanitizeOptionalUrl(b.imageUrl || b.image_url)
        const targetUrl = sanitizeOptionalUrl(b.targetUrl || b.target_url)
        if (!title || !imageUrl || !targetUrl) {
          return sendJson(res, 400, { ok: false, error: 'Título, imagem válida e URL de destino (https://) são obrigatórios.' }, true)
        }
        const placement = VALID_PLACEMENTS.has(b.placement) ? b.placement : 'servers_banner'
        const format = VALID_FORMATS.has(b.format) ? b.format : '970x90'
        const allowedPages = Array.isArray(b.allowedPages)
          ? b.allowedPages.map((p) => sanitizeText(p, 64)).filter(Boolean)
          : String(b.allowedPages || '*')
              .split(',')
              .map((p) => sanitizeText(p, 64))
              .filter(Boolean)
        const info = db.prepare(`
          INSERT INTO sponsor_banners
            (title, advertiser, placement, format, image_url, target_url, alt_text, allowed_pages_json, active, priority, rotation_weight, start_at, end_at, impressions, clicks, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
        `).run(
          title,
          sanitizeText(b.advertiser || title, 80),
          placement,
          format,
          imageUrl,
          targetUrl,
          sanitizeText(b.altText || b.alt_text || title, 160),
          JSON.stringify(allowedPages.length > 0 ? allowedPages : ['*']),
          b.active === false || b.active === 0 ? 0 : 1,
          Number.isFinite(Number(b.priority)) ? Number(b.priority) : 100,
          Math.max(1, Number(b.rotationWeight || b.rotation_weight || 1) || 1),
          sanitizeIsoDate(b.startAt || b.start_at),
          sanitizeIsoDate(b.endAt || b.end_at),
          nowIso,
          nowIso,
        )
        const created = db.prepare('SELECT * FROM sponsor_banners WHERE id = ?').get(info.lastInsertRowid)
        writeAuditLog?.(actor.id, actor.username, 'supporters:create_banner', 'sponsor_banner', String(info.lastInsertRowid), { title, placement }, clientIp)
        sendJson(res, 201, { ok: true, banner: created }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao criar banner.' }, true)
      }
      return true
    }

    const banIdMatch = pathname.match(/^\/api\/admin\/supporters\/banners\/(\d+)$/)
    if (banIdMatch && req.method === 'PUT') {
      const id = Number(banIdMatch[1])
      try {
        const cur = db.prepare('SELECT * FROM sponsor_banners WHERE id = ?').get(id)
        if (!cur) return sendJson(res, 404, { ok: false, error: 'Banner não encontrado.' }, true)
        const b = await readJsonBody(req)
        const allowedPagesJson =
          b.allowedPages !== undefined
            ? JSON.stringify(
                (Array.isArray(b.allowedPages) ? b.allowedPages : String(b.allowedPages).split(','))
                  .map((p) => sanitizeText(p, 64))
                  .filter(Boolean),
              )
            : cur.allowed_pages_json
        db.prepare(`
          UPDATE sponsor_banners SET
            title = ?, advertiser = ?, placement = ?, format = ?, image_url = ?, target_url = ?,
            alt_text = ?, allowed_pages_json = ?, active = ?, priority = ?, rotation_weight = ?,
            start_at = ?, end_at = ?, updated_at = ?
          WHERE id = ?
        `).run(
          b.title !== undefined ? sanitizeText(b.title, 120) || cur.title : cur.title,
          b.advertiser !== undefined ? sanitizeText(b.advertiser, 80) : cur.advertiser,
          b.placement !== undefined && VALID_PLACEMENTS.has(b.placement) ? b.placement : cur.placement,
          b.format !== undefined && VALID_FORMATS.has(b.format) ? b.format : cur.format,
          b.imageUrl !== undefined || b.image_url !== undefined ? sanitizeOptionalUrl(b.imageUrl ?? b.image_url) || cur.image_url : cur.image_url,
          b.targetUrl !== undefined || b.target_url !== undefined ? sanitizeOptionalUrl(b.targetUrl ?? b.target_url) || cur.target_url : cur.target_url,
          b.altText !== undefined || b.alt_text !== undefined ? sanitizeText(b.altText ?? b.alt_text, 160) : cur.alt_text,
          allowedPagesJson,
          b.active !== undefined ? (b.active ? 1 : 0) : cur.active,
          b.priority !== undefined && Number.isFinite(Number(b.priority)) ? Number(b.priority) : cur.priority,
          b.rotationWeight !== undefined ? Math.max(1, Number(b.rotationWeight) || 1) : cur.rotation_weight,
          b.startAt !== undefined || b.start_at !== undefined ? sanitizeIsoDate(b.startAt ?? b.start_at) : cur.start_at,
          b.endAt !== undefined || b.end_at !== undefined ? sanitizeIsoDate(b.endAt ?? b.end_at) : cur.end_at,
          nowIso,
          id,
        )
        const updated = db.prepare('SELECT * FROM sponsor_banners WHERE id = ?').get(id)
        writeAuditLog?.(actor.id, actor.username, 'supporters:update_banner', 'sponsor_banner', String(id), { active: updated.active }, clientIp)
        sendJson(res, 200, { ok: true, banner: updated }, true)
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao atualizar banner.' }, true)
      }
      return true
    }
    if (banIdMatch && req.method === 'DELETE') {
      const id = Number(banIdMatch[1])
      db.prepare('DELETE FROM sponsor_banners WHERE id = ?').run(id)
      writeAuditLog?.(actor.id, actor.username, 'supporters:delete_banner', 'sponsor_banner', String(id), {}, clientIp)
      sendJson(res, 200, { ok: true, deletedId: id }, true)
      return true
    }

    return false
  }
}
