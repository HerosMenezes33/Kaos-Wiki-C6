import crypto from 'node:crypto'

const USER_COOKIE_NAME = 'kaos_user_sid'
const USER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000 // 14 days
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000 // 10 min

const DEFAULT_GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const DEFAULT_GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const DEFAULT_GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs'
const DEFAULT_DISCORD_AUTH_URL = 'https://discord.com/api/oauth2/authorize'
const DEFAULT_DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token'
const DEFAULT_DISCORD_ME_URL = 'https://discord.com/api/users/@me'

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex')
}

function base64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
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

function buildUserCookieHeader(req, tokenValue, maxAgeSec) {
  const parts = [
    `${USER_COOKIE_NAME}=${encodeURIComponent(tokenValue)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isRequestHttps(req) || process.env.KAOS_REQUIRE_HTTPS === 'true') {
    parts.push('Secure')
  }
  return parts.join('; ')
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  })
  res.end(body)
}

function readJson(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error('Payload excede o limite permitido.'))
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

export function sanitizeReturnTo(raw) {
  const str = String(raw || '/portal').trim()
  if (!str.startsWith('/') || str.startsWith('//') || str.includes('\\') || str.startsWith('/api/')) {
    return '/portal'
  }
  return str.slice(0, 300)
}

/**
 * Cryptographic OIDC ID Token verification (RS256 + JWKS + iss/aud/nonce/exp).
 */
export async function verifyGoogleIdToken(idToken, { expectedAudience, expectedNonce, jwksUrl, allowedIssuers }) {
  const parts = String(idToken || '').split('.')
  if (parts.length !== 3) throw new Error('ID Token OIDC malformado.')
  const [headerB64, payloadB64, sigB64] = parts
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'))
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))

  if (header.alg !== 'RS256') throw new Error(`Algoritmo OIDC não suportado: ${header.alg}`)

  const jwksResp = await fetch(jwksUrl || DEFAULT_GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(5000) })
  if (!jwksResp.ok) throw new Error(`Falha ao obter JWKS (${jwksResp.status}).`)
  const jwks = await jwksResp.json()
  const key = (jwks.keys || []).find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'RSA')
  if (!key) throw new Error('Chave pública JWKS correspondente não encontrada.')

  const pubKey = crypto.createPublicKey({ key, format: 'jwk' })
  const verifier = crypto.createVerify('RSA-SHA256')
  verifier.update(`${headerB64}.${payloadB64}`)
  verifier.end()
  const validSig = verifier.verify(pubKey, Buffer.from(sigB64, 'base64url'))
  if (!validSig) throw new Error('Assinatura criptográfica do ID Token inválida.')

  const issuers = allowedIssuers || ['https://accounts.google.com', 'accounts.google.com']
  if (!issuers.includes(payload.iss)) throw new Error(`Issuer OIDC inválido: ${payload.iss}`)
  if (payload.aud !== expectedAudience) throw new Error('Audience OIDC inválida.')
  if (expectedNonce && payload.nonce !== expectedNonce) throw new Error('Nonce OIDC divergente (possível replay).')
  const nowSec = Math.floor(Date.now() / 1000)
  if (!payload.exp || Number(payload.exp) <= nowSec - 30) throw new Error('ID Token expirado.')
  if (!payload.sub) throw new Error('Claim sub ausente no ID Token.')

  return payload
}

export function ensureIdentitySchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      google_sub TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      public_nickname TEXT NOT NULL,
      email_private TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      server_name TEXT NOT NULL DEFAULT '',
      main_class TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'pt',
      notifications_json TEXT NOT NULL DEFAULT '{"comments":true,"updates":true,"moderation":true}',
      permissions_json TEXT NOT NULL DEFAULT '["community:write"]',
      banned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      last_login_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      ip TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS oauth_states (
      state TEXT PRIMARY KEY,
      code_verifier TEXT NOT NULL,
      nonce TEXT NOT NULL,
      return_to TEXT NOT NULL,
      ip TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS community_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_ref TEXT NOT NULL,
      parent_id INTEGER,
      user_id TEXT NOT NULL,
      body TEXT NOT NULL,
      upvotes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS community_votes (
      comment_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      value INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY(comment_id, user_id),
      FOREIGN KEY(comment_id) REFERENCES community_comments(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS user_favorites (
      user_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      PRIMARY KEY(user_id, entity_type, entity_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS authorized_leaders (
      email TEXT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'clan_leader',
      clan_name TEXT NOT NULL DEFAULT '',
      authorized_by TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );
  `)

  // Safe non-destructive migrations for Discord player OAuth + Backend leader hierarchy
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
  if (!userCols.includes('auth_provider')) {
    db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'google'")
  }
  if (!userCols.includes('discord_id')) {
    db.exec('ALTER TABLE users ADD COLUMN discord_id TEXT')
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_discord_id ON users(discord_id) WHERE discord_id IS NOT NULL')
  }
  if (!userCols.includes('clan_role')) {
    db.exec("ALTER TABLE users ADD COLUMN clan_role TEXT NOT NULL DEFAULT 'member'")
  }

  const stateCols = db.prepare('PRAGMA table_info(oauth_states)').all().map((c) => c.name)
  if (!stateCols.includes('provider')) {
    db.exec("ALTER TABLE oauth_states ADD COLUMN provider TEXT NOT NULL DEFAULT 'google'")
  }

  // Link community_submissions to internal user_id if column not yet present
  const subCols = db.prepare('PRAGMA table_info(community_submissions)').all().map((c) => c.name)
  if (subCols.length > 0 && !subCols.includes('user_id')) {
    db.exec('ALTER TABLE community_submissions ADD COLUMN user_id TEXT')
  }

  // Safe non-destructive migrations for Global Comments (moderation, edit timestamps, anti-spam)
  const commentCols = db.prepare('PRAGMA table_info(community_comments)').all().map((c) => c.name)
  if (!commentCols.includes('status')) {
    db.exec("ALTER TABLE community_comments ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'")
  }
  if (!commentCols.includes('updated_at')) {
    db.exec('ALTER TABLE community_comments ADD COLUMN updated_at TEXT')
  }
  if (!commentCols.includes('moderation_note')) {
    db.exec("ALTER TABLE community_comments ADD COLUMN moderation_note TEXT NOT NULL DEFAULT ''")
  }
  if (!commentCols.includes('moderated_by')) {
    db.exec('ALTER TABLE community_comments ADD COLUMN moderated_by TEXT')
  }
  if (!commentCols.includes('moderated_at')) {
    db.exec('ALTER TABLE community_comments ADD COLUMN moderated_at TEXT')
  }
}

export function createIdentityRouter({ db, getLegacySession = () => null }) {
  ensureIdentitySchema(db)
  const rateBuckets = new Map()

  function checkRate(key, limit = 25, windowMs = 60_000) {
    const now = Date.now()
    const b = rateBuckets.get(key) ?? { count: 0, resetAt: now + windowMs }
    if (now > b.resetAt) {
      b.count = 0
      b.resetAt = now + windowMs
    }
    b.count += 1
    rateBuckets.set(key, b)
    return b.count <= limit
  }

  function getGoogleConfig(req) {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim()
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim()
    const host = req?.headers?.host || '127.0.0.1:4173'
    const proto = isRequestHttps(req || {}) ? 'https' : 'http'
    const redirectUri = (process.env.GOOGLE_REDIRECT_URI || `${proto}://${host}/api/auth/google/callback`).trim()
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri,
      authUrl: (process.env.KAOS_GOOGLE_AUTH_URL || DEFAULT_GOOGLE_AUTH_URL).trim(),
      tokenUrl: (process.env.KAOS_GOOGLE_TOKEN_URL || DEFAULT_GOOGLE_TOKEN_URL).trim(),
      jwksUrl: (process.env.KAOS_GOOGLE_JWKS_URL || DEFAULT_GOOGLE_JWKS_URL).trim(),
      allowedIssuers: process.env.KAOS_GOOGLE_ALLOWED_ISSUERS
        ? process.env.KAOS_GOOGLE_ALLOWED_ISSUERS.split(',').map((s) => s.trim()).filter(Boolean)
        : ['https://accounts.google.com', 'accounts.google.com'],
    }
  }

  function getDiscordConfig(req) {
    const clientId = (process.env.DISCORD_CLIENT_ID || '').trim()
    const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim()
    const host = req?.headers?.host || '127.0.0.1:4173'
    const proto = isRequestHttps(req || {}) ? 'https' : 'http'
    const redirectUri = (process.env.DISCORD_REDIRECT_URI || `${proto}://${host}/api/auth/discord/callback`).trim()
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri,
      authUrl: (process.env.KAOS_DISCORD_AUTH_URL || DEFAULT_DISCORD_AUTH_URL).trim(),
      tokenUrl: (process.env.KAOS_DISCORD_TOKEN_URL || DEFAULT_DISCORD_TOKEN_URL).trim(),
      meUrl: (process.env.KAOS_DISCORD_ME_URL || DEFAULT_DISCORD_ME_URL).trim(),
    }
  }

  /**
   * Backend hierarchy authorization (KAOS Authentication Standard):
   * Google OAuth NEVER automatically grants leader permissions.
   * Only emails explicitly registered in `authorized_leaders` or KAOS_AUTHORIZED_LEADER_EMAILS
   * receive `clan_leader` or `cp_leader`; everyone else remains `member`.
   */
  function resolveAuthorizedHierarchyRole(emailPrivate, currentRole = 'member') {
    const emailNorm = String(emailPrivate || '').trim().toLowerCase()
    if (!emailNorm) {
      return currentRole === 'cp_leader' ? 'cp_leader' : 'member'
    }
    const row = db.prepare('SELECT role FROM authorized_leaders WHERE LOWER(email) = ?').get(emailNorm)
    if (row && (row.role === 'clan_leader' || row.role === 'cp_leader')) {
      return row.role
    }
    const envLeaders = String(process.env.KAOS_AUTHORIZED_LEADER_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (envLeaders.includes(emailNorm)) {
      return 'clan_leader'
    }
    return 'member'
  }

  function maskPrivateEmail(email) {
    const raw = String(email || '').trim()
    const at = raw.indexOf('@')
    if (at <= 1) return ''
    return `${raw.slice(0, 2)}***${raw.slice(at)}`
  }

  function loadUserFromReq(req) {
    const cookies = parseCookies(req)
    const raw = cookies[USER_COOKIE_NAME]
    if (!raw) return null
    const tokenHash = sha256Hex(raw)
    const row = db
      .prepare(
        `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.*
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
      )
      .get(tokenHash)
    if (!row || row.revoked_at || row.banned) return null
    if (Date.parse(row.expires_at) < Date.now()) return null
    const authProvider = row.auth_provider || (row.discord_id ? 'discord' : 'google')
    const verifiedRole =
      authProvider === 'google'
        ? resolveAuthorizedHierarchyRole(row.email_private, row.clan_role)
        : row.clan_role === 'cp_leader'
          ? 'cp_leader'
          : 'member'
    return {
      sessionId: row.session_id,
      user: {
        id: row.id,
        authProvider,
        clanRole: verifiedRole,
        isAuthorizedLeader: verifiedRole === 'clan_leader' || verifiedRole === 'cp_leader',
        publicNickname: row.public_nickname,
        displayName: row.display_name,
        emailPrivate: row.email_private,
        emailMasked: maskPrivateEmail(row.email_private),
        avatarUrl: row.avatar_url,
        serverName: row.server_name,
        mainClass: row.main_class,
        language: row.language,
        notifications: JSON.parse(row.notifications_json || '{}'),
        permissions: JSON.parse(row.permissions_json || '["community:write"]'),
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
      },
    }
  }

  return async function handleIdentity(req, res, pathname, url, clientIp) {
    // 0. Unified OAuth Providers Status (Discord players + Google authorized leaders; zero manual signup)
    if (pathname === '/api/auth/providers/status' && req.method === 'GET') {
      const gCfg = getGoogleConfig(req)
      const dCfg = getDiscordConfig(req)
      return sendJson(res, 200, {
        ok: true,
        standard: 'KAOS Authentication Standard',
        manualSignupAllowed: false,
        hierarchy: ['Clan Leader', 'CP Leader', 'Membros'],
        discord: {
          configured: dCfg.configured,
          roleScope: 'player',
          protocol: 'Discord OAuth 2.0 (Authorization Code + PKCE S256)',
          scopes: ['identify'],
        },
        google: {
          configured: gCfg.configured,
          roleScope: 'authorized_leader',
          autoGrantsLeader: false,
          protocol: 'Google OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
          scopes: ['openid', 'email', 'profile'],
        },
      })
    }

    // 0b. Discord OAuth 2.0 Status
    if (pathname === '/api/auth/discord/status' && req.method === 'GET') {
      const cfg = getDiscordConfig(req)
      return sendJson(res, 200, {
        ok: true,
        configured: cfg.configured,
        protocol: 'Discord OAuth 2.0 (Authorization Code + PKCE S256)',
        scopes: ['identify'],
        privacyNotice: 'Apenas identidade básica do Discord é utilizada para criar o perfil automático do jogador. E-mails não são coletados nem expostos.',
      })
    }

    // 0c. Discord OAuth 2.0 + PKCE Start (Players)
    if (pathname === '/api/auth/discord/start' && req.method === 'GET') {
      if (!checkRate(`oauth-discord-start:${clientIp}`, 20, 60_000)) {
        return sendJson(res, 429, { ok: false, error: 'Muitas tentativas de autenticação. Aguarde 1 minuto.' })
      }
      const cfg = getDiscordConfig(req)
      if (!cfg.configured) {
        return sendJson(res, 503, {
          ok: false,
          code: 'discord_oauth_not_configured',
          error: 'Discord OAuth 2.0 aguarda configuração de DISCORD_CLIENT_ID e DISCORD_CLIENT_SECRET no servidor.',
        })
      }
      const returnTo = sanitizeReturnTo(url.searchParams.get('returnTo'))
      const state = crypto.randomBytes(24).toString('hex')
      const nonce = crypto.randomBytes(24).toString('hex')
      const codeVerifier = base64url(crypto.randomBytes(32))
      const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest())
      const now = Date.now()
      db.prepare(
        `INSERT INTO oauth_states (state, provider, code_verifier, nonce, return_to, ip, created_at, expires_at)
         VALUES (?, 'discord', ?, ?, ?, ?, ?, ?)`,
      ).run(state, codeVerifier, nonce, returnTo, clientIp, new Date(now).toISOString(), new Date(now + OAUTH_STATE_TTL_MS).toISOString())

      const authRedirect = new URL(cfg.authUrl)
      authRedirect.searchParams.set('client_id', cfg.clientId)
      authRedirect.searchParams.set('redirect_uri', cfg.redirectUri)
      authRedirect.searchParams.set('response_type', 'code')
      authRedirect.searchParams.set('scope', 'identify')
      authRedirect.searchParams.set('state', state)
      authRedirect.searchParams.set('code_challenge', codeChallenge)
      authRedirect.searchParams.set('code_challenge_method', 'S256')
      authRedirect.searchParams.set('prompt', 'consent')

      res.writeHead(302, { Location: authRedirect.toString(), 'Cache-Control': 'no-store' })
      res.end()
      return true
    }

    // 0d. Discord OAuth 2.0 Callback (PKCE token exchange + Auto-Profile as Member)
    if (pathname === '/api/auth/discord/callback' && req.method === 'GET') {
      const cfg = getDiscordConfig(req)
      const code = url.searchParams.get('code') || ''
      const state = url.searchParams.get('state') || ''
      if (!code || !state) {
        return sendJson(res, 400, { ok: false, error: 'Parâmetros OAuth code/state ausentes.' })
      }
      const saved = db.prepare("SELECT * FROM oauth_states WHERE state = ? AND provider = 'discord'").get(state)
      db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state)
      if (!saved || Date.parse(saved.expires_at) < Date.now()) {
        return sendJson(res, 403, { ok: false, error: 'Estado OAuth inválido ou expirado (proteção CSRF).' })
      }
      try {
        const tokenBody = new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          code_verifier: saved.code_verifier,
        })
        const tokenResp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
          signal: AbortSignal.timeout(8000),
        })
        if (!tokenResp.ok) {
          return sendJson(res, 502, { ok: false, error: `Falha na troca do código OAuth Discord (${tokenResp.status}).` })
        }
        const tokenJson = await tokenResp.json()
        const meResp = await fetch(cfg.meUrl, {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          signal: AbortSignal.timeout(8000),
        })
        if (!meResp.ok) {
          return sendJson(res, 502, { ok: false, error: `Falha ao consultar perfil Discord (${meResp.status}).` })
        }
        const discordUser = await meResp.json()
        const discordId = String(discordUser.id || '').trim()
        if (!discordId) return sendJson(res, 401, { ok: false, error: 'ID Discord ausente na resposta OAuth.' })

        const nowIso = new Date().toISOString()
        let user = db.prepare('SELECT * FROM users WHERE discord_id = ?').get(discordId)
        const displayName = String(discordUser.global_name || discordUser.username || 'Jogador KAOS').slice(0, 80)
        const avatarUrl = discordUser.avatar
          ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(discordId)}/${encodeURIComponent(discordUser.avatar)}.png?size=128`
          : ''
        if (!user) {
          const id = `usr_${crypto.randomUUID()}`
          const publicNickname = String(discordUser.global_name || discordUser.username || `Player-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 40)
          db.prepare(
            `INSERT INTO users (id, google_sub, discord_id, auth_provider, clan_role, display_name, public_nickname, email_private, avatar_url, permissions_json, created_at, last_login_at, updated_at)
             VALUES (?, ?, ?, 'discord', 'member', ?, ?, '', ?, '["community:write"]', ?, ?, ?)`,
          ).run(id, `discord:${discordId}`, discordId, displayName, publicNickname, avatarUrl, nowIso, nowIso, nowIso)
          user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
        } else {
          if (user.banned) {
            return sendJson(res, 403, { ok: false, error: 'Conta suspensa por violação das regras comunitárias.' })
          }
          db.prepare('UPDATE users SET last_login_at = ?, updated_at = ?, avatar_url = COALESCE(NULLIF(?, \'\'), avatar_url) WHERE id = ?').run(
            nowIso,
            nowIso,
            avatarUrl,
            user.id,
          )
        }

        const rawToken = crypto.randomBytes(32).toString('hex')
        const sessionId = crypto.randomUUID()
        const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS).toISOString()
        db.prepare(
          `INSERT INTO user_sessions (id, user_id, token_hash, ip, user_agent, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(sessionId, user.id, sha256Hex(rawToken), clientIp, String(req.headers['user-agent'] || '').slice(0, 200), nowIso, expiresAt)

        res.writeHead(302, {
          Location: sanitizeReturnTo(saved.return_to),
          'Set-Cookie': buildUserCookieHeader(req, rawToken, Math.floor(USER_SESSION_TTL_MS / 1000)),
          'Cache-Control': 'no-store',
        })
        res.end()
        return true
      } catch (err) {
        return sendJson(res, 401, { ok: false, error: err instanceof Error ? err.message : 'Falha na autenticação Discord.' })
      }
    }

    // 1. OAuth 2.0 / OIDC Status (Google — Authorized Leaders)
    if (pathname === '/api/auth/google/status' && req.method === 'GET') {
      const cfg = getGoogleConfig(req)
      return sendJson(res, 200, {
        ok: true,
        configured: cfg.configured,
        protocol: 'OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
        scopes: ['openid', 'email', 'profile'],
        privacyNotice: 'E-mail e nome pessoal não são exibidos publicamente sem autorização. Apenas escopos mínimos são solicitados.',
      })
    }

    // 2. OAuth 2.0 + PKCE Start
    if (pathname === '/api/auth/google/start' && req.method === 'GET') {
      if (!checkRate(`oauth-start:${clientIp}`, 20, 60_000)) {
        return sendJson(res, 429, { ok: false, error: 'Muitas tentativas de autenticação. Aguarde 1 minuto.' })
      }
      const cfg = getGoogleConfig(req)
      if (!cfg.configured) {
        return sendJson(res, 503, {
          ok: false,
          code: 'google_oauth_not_configured',
          error: 'Google Sign-In (OAuth 2.0 / OIDC) aguarda configuração de GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no servidor.',
        })
      }
      const returnTo = sanitizeReturnTo(url.searchParams.get('returnTo'))
      const state = crypto.randomBytes(24).toString('hex')
      const nonce = crypto.randomBytes(24).toString('hex')
      const codeVerifier = base64url(crypto.randomBytes(32))
      const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest())
      const now = Date.now()
      db.prepare(
        `INSERT INTO oauth_states (state, provider, code_verifier, nonce, return_to, ip, created_at, expires_at)
         VALUES (?, 'google', ?, ?, ?, ?, ?, ?)`,
      ).run(state, codeVerifier, nonce, returnTo, clientIp, new Date(now).toISOString(), new Date(now + OAUTH_STATE_TTL_MS).toISOString())

      const authRedirect = new URL(cfg.authUrl)
      authRedirect.searchParams.set('client_id', cfg.clientId)
      authRedirect.searchParams.set('redirect_uri', cfg.redirectUri)
      authRedirect.searchParams.set('response_type', 'code')
      authRedirect.searchParams.set('scope', 'openid email profile')
      authRedirect.searchParams.set('state', state)
      authRedirect.searchParams.set('nonce', nonce)
      authRedirect.searchParams.set('code_challenge', codeChallenge)
      authRedirect.searchParams.set('code_challenge_method', 'S256')
      authRedirect.searchParams.set('prompt', 'select_account')

      res.writeHead(302, { Location: authRedirect.toString(), 'Cache-Control': 'no-store' })
      res.end()
      return true
    }

    // 3. OAuth 2.0 + OIDC Callback (PKCE token exchange + RS256 JWKS verification + Auto-Profile)
    if (pathname === '/api/auth/google/callback' && req.method === 'GET') {
      const cfg = getGoogleConfig(req)
      const code = url.searchParams.get('code') || ''
      const state = url.searchParams.get('state') || ''
      if (!code || !state) {
        return sendJson(res, 400, { ok: false, error: 'Parâmetros OAuth code/state ausentes.' })
      }
      const saved = db.prepare("SELECT * FROM oauth_states WHERE state = ? AND provider = 'google'").get(state)
      db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state)
      if (!saved || Date.parse(saved.expires_at) < Date.now()) {
        return sendJson(res, 403, { ok: false, error: 'Estado OAuth inválido ou expirado (proteção CSRF).' })
      }
      try {
        const tokenBody = new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          code_verifier: saved.code_verifier,
        })
        const tokenResp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
          signal: AbortSignal.timeout(8000),
        })
        if (!tokenResp.ok) {
          return sendJson(res, 502, { ok: false, error: `Falha na troca do código OAuth (${tokenResp.status}).` })
        }
        const tokenJson = await tokenResp.json()
        const claims = await verifyGoogleIdToken(tokenJson.id_token, {
          expectedAudience: cfg.clientId,
          expectedNonce: saved.nonce,
          jwksUrl: cfg.jwksUrl,
          allowedIssuers: cfg.allowedIssuers,
        })

        // Automatic internal profile creation/update (NEVER auto-grants admin or leader role!
        // Leader role is strictly validated against backend `authorized_leaders` hierarchy.)
        const nowIso = new Date().toISOString()
        const emailPrivate = String(claims.email || '').slice(0, 160)
        const verifiedRole = claims.email_verified === true ? resolveAuthorizedHierarchyRole(emailPrivate, 'member') : 'member'
        let user = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(String(claims.sub))
        if (!user) {
          const id = `usr_${crypto.randomUUID()}`
          const displayName = String(claims.name || 'Jogador KAOS').slice(0, 80)
          const publicNickname = `Aventureiro-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
          const avatarUrl = typeof claims.picture === 'string' && /^https?:\/\//i.test(claims.picture) ? claims.picture.slice(0, 300) : ''
          db.prepare(
            `INSERT INTO users (id, google_sub, auth_provider, clan_role, display_name, public_nickname, email_private, avatar_url, permissions_json, created_at, last_login_at, updated_at)
             VALUES (?, ?, 'google', ?, ?, ?, ?, ?, '["community:write"]', ?, ?, ?)`,
          ).run(id, String(claims.sub), verifiedRole, displayName, publicNickname, emailPrivate, avatarUrl, nowIso, nowIso, nowIso)
          user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
        } else {
          if (user.banned) {
            return sendJson(res, 403, { ok: false, error: 'Conta suspensa por violação das regras comunitárias.' })
          }
          db.prepare('UPDATE users SET clan_role = ?, last_login_at = ?, updated_at = ? WHERE id = ?').run(verifiedRole, nowIso, nowIso, user.id)
        }

        const rawToken = crypto.randomBytes(32).toString('hex')
        const sessionId = crypto.randomUUID()
        const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS).toISOString()
        db.prepare(
          `INSERT INTO user_sessions (id, user_id, token_hash, ip, user_agent, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(sessionId, user.id, sha256Hex(rawToken), clientIp, String(req.headers['user-agent'] || '').slice(0, 200), nowIso, expiresAt)

        res.writeHead(302, {
          Location: sanitizeReturnTo(saved.return_to),
          'Set-Cookie': buildUserCookieHeader(req, rawToken, Math.floor(USER_SESSION_TTL_MS / 1000)),
          'Cache-Control': 'no-store',
        })
        res.end()
        return true
      } catch (err) {
        return sendJson(res, 401, { ok: false, error: err instanceof Error ? err.message : 'Falha na verificação OIDC.' })
      }
    }

    // 4. Current Authenticated User (/api/auth/me)
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const sess = loadUserFromReq(req)
      const legacySession = getLegacySession(req) ?? null
      if (!sess) return sendJson(res, 200, { ok: true, authenticated: false, user: null, session: legacySession })
      return sendJson(res, 200, { ok: true, authenticated: true, sessionId: sess.sessionId, user: sess.user, session: legacySession })
    }

    // 5. Update User Profile Preferences
    if (pathname === '/api/auth/profile' && (req.method === 'PATCH' || req.method === 'POST')) {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação com Google obrigatória.' })
      try {
        const body = await readJson(req, 32 * 1024)
        const publicNickname = String(body.publicNickname ?? sess.user.publicNickname).trim().slice(0, 40) || sess.user.publicNickname
        const serverName = String(body.serverName ?? sess.user.serverName).trim().slice(0, 60)
        const mainClass = String(body.mainClass ?? sess.user.mainClass).trim().slice(0, 60)
        const language = ['pt', 'en', 'ru', 'es'].includes(body.language) ? body.language : sess.user.language
        const avatarUrl =
          typeof body.avatarUrl === 'string' && (!body.avatarUrl || /^https?:\/\//i.test(body.avatarUrl) || body.avatarUrl.startsWith('/assets/'))
            ? body.avatarUrl.slice(0, 300)
            : sess.user.avatarUrl
        const notifications =
          body.notifications && typeof body.notifications === 'object' ? JSON.stringify(body.notifications) : JSON.stringify(sess.user.notifications)
        const now = new Date().toISOString()
        db.prepare(
          `UPDATE users SET public_nickname = ?, avatar_url = ?, server_name = ?, main_class = ?, language = ?, notifications_json = ?, updated_at = ? WHERE id = ?`,
        ).run(publicNickname, avatarUrl, serverName, mainClass, language, notifications, now, sess.user.id)
        const updated = loadUserFromReq(req)
        return sendJson(res, 200, { ok: true, user: updated?.user ?? sess.user })
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Dados inválidos.' })
      }
    }

    // 6. Logout (supports both /api/auth/logout and /api/auth/google/logout)
    if ((pathname === '/api/auth/google/logout' || pathname === '/api/auth/logout') && req.method === 'POST') {
      const sess = loadUserFromReq(req)
      if (sess) {
        db.prepare('UPDATE user_sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), sess.sessionId)
      }
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildUserCookieHeader(req, '', 0) })
    }

    // 7. LGPD Personal Data Export (KAOS-STD-001 KA-30 — zero credentials/tokens)
    if (pathname === '/api/auth/account/export' && req.method === 'GET') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória para exportar dados pessoais.' })
      const favorites = db.prepare('SELECT entity_type, entity_id, label, created_at FROM user_favorites WHERE user_id = ?').all(sess.user.id)
      const comments = db.prepare('SELECT id, entity_ref, body, upvotes, created_at FROM community_comments WHERE user_id = ?').all(sess.user.id)
      const submissions = db.prepare('SELECT id, kind, title, status, created_at FROM community_submissions WHERE user_id = ?').all(sess.user.id)
      return sendJson(res, 200, {
        ok: true,
        standard: 'KAOS-STD-001',
        exportedAtIso: new Date().toISOString(),
        account: {
          id: sess.user.id,
          displayName: sess.user.displayName,
          publicNickname: sess.user.publicNickname,
          emailPrivate: sess.user.emailPrivate,
          serverName: sess.user.serverName,
          mainClass: sess.user.mainClass,
          language: sess.user.language,
          createdAt: sess.user.createdAt,
        },
        favorites,
        comments,
        submissions,
      })
    }

    // 7b. LGPD Account Deletion (KAOS-STD-001 KA-31 + CSRF Origin check)
    if (pathname === '/api/auth/account' && req.method === 'DELETE') {
      const origin = String(req.headers.origin || '')
      const host = String(req.headers.host || '')
      if (origin && host) {
        try {
          if (new URL(origin).host !== host) {
            return sendJson(res, 403, { ok: false, error: 'Origem cross-site bloqueada pela proteção CSRF.' })
          }
        } catch {
          return sendJson(res, 403, { ok: false, error: 'Cabeçalho Origin inválido.' })
        }
      }
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória para excluir conta.' })
      db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(sess.user.id)
      db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(sess.user.id)
      db.prepare('DELETE FROM community_votes WHERE user_id = ?').run(sess.user.id)
      db.prepare('DELETE FROM community_comments WHERE user_id = ?').run(sess.user.id)
      db.prepare('DELETE FROM users WHERE id = ?').run(sess.user.id)
      return sendJson(
        res,
        200,
        { ok: true, deleted: true, message: 'Conta e dados pessoais removidos em conformidade com a LGPD.' },
        { 'Set-Cookie': buildUserCookieHeader(req, '', 0) },
      )
    }

    // 8. Community Comments (Public Read — NEVER exposes email_private or personal display_name!)
    const sanitizeCommentBody = (raw) =>
      String(raw || '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]*>/g, '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{4,}/g, '\n\n\n')
        .trim()
        .slice(0, 1500)

    const countUrls = (text) => (text.match(/https?:\/\/\S+/gi) || []).length

    if (pathname === '/api/v1/public/comments' && req.method === 'GET') {
      const entityRef = (url.searchParams.get('entityRef') || 'general').trim().slice(0, 120)
      const viewer = loadUserFromReq(req)
      const viewerId = viewer?.user?.id || null
      const rows = db
        .prepare(
          `SELECT c.id, c.entity_ref, c.parent_id, c.user_id, c.body, c.upvotes, c.created_at, c.updated_at,
                  u.public_nickname AS author_nickname, u.avatar_url AS author_avatar, u.main_class AS author_class
           FROM community_comments c
           JOIN users u ON u.id = c.user_id
           WHERE c.entity_ref = ? AND COALESCE(c.status, 'approved') = 'approved'
           ORDER BY c.created_at DESC LIMIT 100`,
        )
        .all(entityRef)
        .map(({ user_id, ...pub }) => ({
          ...pub,
          is_owner: Boolean(viewerId && viewerId === user_id),
        }))
      return sendJson(res, 200, { ok: true, items: rows })
    }

    if (pathname === '/api/v1/public/comments' && req.method === 'POST') {
      const sess = loadUserFromReq(req)
      if (!sess) {
        return sendJson(res, 401, {
          ok: false,
          code: 'auth_required',
          error: 'Entre com Discord ou Google para comentar.',
        })
      }
      if (!checkRate(`comment:${sess.user.id}`, 15, 60_000)) {
        return sendJson(res, 429, { ok: false, error: 'Limite de comentários excedido. Aguarde 1 minuto.' })
      }
      try {
        const body = await readJson(req, 16 * 1024)
        if (String(body.kaosHp || '').trim() !== '') {
          return sendJson(res, 400, { ok: false, error: 'Envio bloqueado pela proteção anti-spam.' })
        }
        const entityRef = String(body.entityRef || 'general').trim().slice(0, 120)
        const text = sanitizeCommentBody(body.body)
        const parentId = body.parentId ? Number(body.parentId) : null
        if (text.length < 3) {
          return sendJson(res, 400, { ok: false, error: 'Comentário muito curto (mínimo 3 caracteres).' })
        }
        if (countUrls(text) > 3) {
          return sendJson(res, 400, { ok: false, error: 'Muitos links externos detectados (proteção anti-spam).' })
        }
        const dupSince = new Date(Date.now() - 3 * 60_000).toISOString()
        const dup = db
          .prepare(
            `SELECT id FROM community_comments
             WHERE user_id = ? AND entity_ref = ? AND body = ? AND created_at > ? AND COALESCE(status, 'approved') != 'deleted'
             LIMIT 1`,
          )
          .get(sess.user.id, entityRef, text, dupSince)
        if (dup) {
          return sendJson(res, 409, { ok: false, error: 'Comentário duplicado detectado. Aguarde antes de reenviar.' })
        }
        const now = new Date().toISOString()
        const info = db
          .prepare(
            `INSERT INTO community_comments (entity_ref, parent_id, user_id, body, status, created_at)
             VALUES (?, ?, ?, ?, 'approved', ?)`,
          )
          .run(entityRef, parentId, sess.user.id, text, now)
        return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid), userId: sess.user.id })
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Comentário inválido.' })
      }
    }

    const commentItemMatch = pathname.match(/^\/api\/v1\/public\/comments\/(\d+)$/)
    if (commentItemMatch && req.method === 'PATCH') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, code: 'auth_required', error: 'Autenticação obrigatória.' })
      const commentId = Number(commentItemMatch[1])
      const existing = db.prepare('SELECT id, user_id, status FROM community_comments WHERE id = ?').get(commentId)
      if (!existing || existing.status === 'deleted') {
        return sendJson(res, 404, { ok: false, error: 'Comentário não encontrado.' })
      }
      if (existing.user_id !== sess.user.id) {
        return sendJson(res, 403, { ok: false, error: 'Você só pode editar seus próprios comentários.' })
      }
      const body = await readJson(req, 16 * 1024).catch(() => ({}))
      const text = sanitizeCommentBody(body.body)
      if (text.length < 3) {
        return sendJson(res, 400, { ok: false, error: 'Comentário muito curto (mínimo 3 caracteres).' })
      }
      if (countUrls(text) > 3) {
        return sendJson(res, 400, { ok: false, error: 'Muitos links externos detectados (proteção anti-spam).' })
      }
      const now = new Date().toISOString()
      db.prepare('UPDATE community_comments SET body = ?, updated_at = ? WHERE id = ?').run(text, now, commentId)
      return sendJson(res, 200, { ok: true, id: commentId, body: text, updatedAt: now })
    }

    if (commentItemMatch && req.method === 'DELETE') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, code: 'auth_required', error: 'Autenticação obrigatória.' })
      const commentId = Number(commentItemMatch[1])
      const existing = db.prepare('SELECT id, user_id FROM community_comments WHERE id = ?').get(commentId)
      if (!existing) return sendJson(res, 404, { ok: false, error: 'Comentário não encontrado.' })
      if (existing.user_id !== sess.user.id) {
        return sendJson(res, 403, { ok: false, error: 'Você só pode excluir seus próprios comentários.' })
      }
      db.prepare("UPDATE community_comments SET status = 'deleted', updated_at = ? WHERE id = ?").run(
        new Date().toISOString(),
        commentId,
      )
      return sendJson(res, 200, { ok: true, id: commentId, deleted: true })
    }

    const voteMatch = pathname.match(/^\/api\/v1\/public\/comments\/(\d+)\/vote$/)
    if (voteMatch && req.method === 'POST') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, code: 'auth_required', error: 'Entre com Discord ou Google para votar.' })
      const commentId = Number(voteMatch[1])
      db.prepare('INSERT OR IGNORE INTO community_votes (comment_id, user_id, value) VALUES (?, ?, 1)').run(commentId, sess.user.id)
      const total = db.prepare('SELECT COUNT(*) AS c FROM community_votes WHERE comment_id = ?').get(commentId).c
      db.prepare('UPDATE community_comments SET upvotes = ? WHERE id = ?').run(total, commentId)
      return sendJson(res, 200, { ok: true, commentId, upvotes: total })
    }

    // 9. User Favorites & Participation History
    if (pathname === '/api/v1/user/favorites' && req.method === 'GET') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória.' })
      const items = db.prepare('SELECT entity_type, entity_id, label, created_at FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC').all(sess.user.id)
      return sendJson(res, 200, { ok: true, items })
    }

    if (pathname === '/api/v1/user/favorites' && req.method === 'POST') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória.' })
      const body = await readJson(req, 8 * 1024).catch(() => ({}))
      const entityType = String(body.entityType || '').trim().slice(0, 40)
      const entityId = String(body.entityId || '').trim().slice(0, 80)
      const label = String(body.label || '').trim().slice(0, 120)
      if (!entityType || !entityId) return sendJson(res, 400, { ok: false, error: 'entityType e entityId obrigatórios.' })
      db.prepare(
        `INSERT OR REPLACE INTO user_favorites (user_id, entity_type, entity_id, label, created_at) VALUES (?, ?, ?, ?, ?)`,
      ).run(sess.user.id, entityType, entityId, label, new Date().toISOString())
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/v1/user/history' && req.method === 'GET') {
      const sess = loadUserFromReq(req)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória.' })
      const comments = db
        .prepare('SELECT id, entity_ref, body, upvotes, created_at FROM community_comments WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .all(sess.user.id)
      const submissions = db
        .prepare('SELECT id, kind, title, status, created_at FROM community_submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .all(sess.user.id)
      return sendJson(res, 200, { ok: true, comments, submissions })
    }

    return false
  }
}
