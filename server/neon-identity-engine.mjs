/**
 * KAOS Wiki Serverless Identity & OAuth 2.0 Engine (Google OIDC + Discord OAuth2 + Neon PostgreSQL)
 * - PKCE S256 + CSRF state + HttpOnly state-binding cookie (anti-Login-CSRF)
 * - Strict redirect_uri allowlist (never trusts arbitrary Host headers)
 * - Google OIDC RS256 JWKS signature verification + email_verified enforcement
 * - Account linking & deduplication via kaos_oauth_accounts (Neon PostgreSQL)
 * - Persistent HttpOnly; Secure; SameSite=Lax sessions + auth event audit log
 */
import crypto from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { sanitizeReturnTo, verifyGoogleIdToken } from './identity-engine.mjs'

const USER_COOKIE_NAME = 'kaos_user_sid'
const OAUTH_STATE_COOKIE_NAME = 'kaos_oauth_state'
const USER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000 // 14 days
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000 // 10 minutes

const DEFAULT_GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const DEFAULT_GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const DEFAULT_GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs'
const DEFAULT_DISCORD_AUTH_URL = 'https://discord.com/api/oauth2/authorize'
const DEFAULT_DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token'
const DEFAULT_DISCORD_ME_URL = 'https://discord.com/api/users/@me'

const ALLOWED_REDIRECT_HOSTS = new Set([
  'wiki.kaoshub.com.br',
  'localhost:4173',
  '127.0.0.1:4173',
])

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex')
}

function base64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function parseCookies(req) {
  const raw = req.headers?.cookie || ''
  const out = {}
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim())
  }
  return out
}

function isRequestHttps(req) {
  if (req?.socket?.encrypted) return true
  const fwd = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase()
  return fwd.split(',')[0].trim() === 'https'
}

function buildCookieHeader(req, name, value, maxAgeSec) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isRequestHttps(req) || process.env.VERCEL === '1' || process.env.KAOS_REQUIRE_HTTPS === 'true') {
    parts.push('Secure')
  }
  return parts.join('; ')
}

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.headersSent || res.writableEnded) return true
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
  return true
}

function readJson(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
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

function resolveSafeRedirectUri(req, envKey, callbackPath) {
  const configured = String(process.env[envKey] || '').trim()
  if (configured) return configured
  const host = String(req?.headers?.host || '').trim().toLowerCase()
  if (ALLOWED_REDIRECT_HOSTS.has(host)) {
    const proto = host.startsWith('localhost:') || host.startsWith('127.0.0.1:') ? 'http' : 'https'
    return `${proto}://${host}${callbackPath}`
  }
  return `https://wiki.kaoshub.com.br${callbackPath}`
}

function maskPrivateEmail(email) {
  const raw = String(email || '').trim()
  const at = raw.indexOf('@')
  if (at <= 1) return ''
  return `${raw.slice(0, 2)}***${raw.slice(at)}`
}

function getClientIp(req) {
  const fwd = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim()
  return (fwd || req?.socket?.remoteAddress || '').slice(0, 80)
}

export function createNeonIdentityHandler() {
  let sqlClient = null
  let schemaPromise = null
  function getSql() {
    const conn = String(process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim()
    if (!conn) return null
    if (!sqlClient) sqlClient = neon(conn)
    return sqlClient
  }

  async function ensureSchema(sql) {
    if (!sql) return
    if (!schemaPromise) {
      schemaPromise = (async () => {
        const statements = [
          `CREATE TABLE IF NOT EXISTS kaos_users (
            id text PRIMARY KEY,
            primary_provider text NOT NULL DEFAULT 'discord',
            display_name text NOT NULL DEFAULT 'Jogador KAOS',
            public_nickname text NOT NULL,
            email_private text NOT NULL DEFAULT '',
            email_verified boolean NOT NULL DEFAULT false,
            avatar_url text NOT NULL DEFAULT '',
            server_name text NOT NULL DEFAULT '',
            main_class text NOT NULL DEFAULT '',
            language text NOT NULL DEFAULT 'pt',
            clan_role text NOT NULL DEFAULT 'member',
            notifications_json jsonb NOT NULL DEFAULT '{"comments":true,"updates":true,"moderation":true}'::jsonb,
            permissions_json jsonb NOT NULL DEFAULT '["community:write"]'::jsonb,
            banned boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now(),
            last_login_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_oauth_accounts (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            provider text NOT NULL,
            provider_account_id text NOT NULL,
            provider_email text NOT NULL DEFAULT '',
            email_verified boolean NOT NULL DEFAULT false,
            provider_username text NOT NULL DEFAULT '',
            avatar_url text NOT NULL DEFAULT '',
            linked_at timestamptz NOT NULL DEFAULT now(),
            last_used_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (provider, provider_account_id)
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_user_sessions (
            id text PRIMARY KEY,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            token_hash text NOT NULL UNIQUE,
            ip text NOT NULL DEFAULT '',
            user_agent text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            expires_at timestamptz NOT NULL,
            revoked_at timestamptz
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_oauth_states (
            state text PRIMARY KEY,
            provider text NOT NULL,
            code_verifier text NOT NULL,
            nonce text NOT NULL,
            state_cookie_hash text NOT NULL DEFAULT '',
            link_user_id text,
            return_to text NOT NULL DEFAULT '/',
            ip text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            expires_at timestamptz NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_auth_events (
            id bigserial PRIMARY KEY,
            user_id text REFERENCES kaos_users(id) ON DELETE SET NULL,
            provider text NOT NULL DEFAULT '',
            event_type text NOT NULL,
            ip text NOT NULL DEFAULT '',
            user_agent text NOT NULL DEFAULT '',
            metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_authorized_leaders (
            email text PRIMARY KEY,
            role text NOT NULL DEFAULT 'clan_leader',
            clan_name text NOT NULL DEFAULT '',
            authorized_by text NOT NULL DEFAULT 'admin',
            created_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_user_favorites (
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            entity_type text NOT NULL,
            entity_id text NOT NULL,
            label text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, entity_type, entity_id)
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_community_comments (
            id bigserial PRIMARY KEY,
            entity_ref text NOT NULL,
            parent_id bigint REFERENCES kaos_community_comments(id) ON DELETE CASCADE,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            body text NOT NULL,
            upvotes integer NOT NULL DEFAULT 0,
            status text NOT NULL DEFAULT 'approved',
            moderation_note text NOT NULL DEFAULT '',
            moderated_by text,
            moderated_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
        ]
        for (const stmt of statements) {
          await sql.query(stmt)
        }
      })().catch((err) => {
        schemaPromise = null
        throw err
      })
    }
    return schemaPromise
  }

  function getGoogleConfig(req) {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim()
    const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim()
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri: resolveSafeRedirectUri(req, 'GOOGLE_REDIRECT_URI', '/api/auth/google/callback'),
      authUrl: String(process.env.KAOS_GOOGLE_AUTH_URL || DEFAULT_GOOGLE_AUTH_URL).trim(),
      tokenUrl: String(process.env.KAOS_GOOGLE_TOKEN_URL || DEFAULT_GOOGLE_TOKEN_URL).trim(),
      jwksUrl: String(process.env.KAOS_GOOGLE_JWKS_URL || DEFAULT_GOOGLE_JWKS_URL).trim(),
      allowedIssuers: ['https://accounts.google.com', 'accounts.google.com'],
    }
  }

  function getDiscordConfig(req) {
    const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim()
    const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim()
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri: resolveSafeRedirectUri(req, 'DISCORD_REDIRECT_URI', '/api/auth/discord/callback'),
      authUrl: String(process.env.KAOS_DISCORD_AUTH_URL || DEFAULT_DISCORD_AUTH_URL).trim(),
      tokenUrl: String(process.env.KAOS_DISCORD_TOKEN_URL || DEFAULT_DISCORD_TOKEN_URL).trim(),
      meUrl: String(process.env.KAOS_DISCORD_ME_URL || DEFAULT_DISCORD_ME_URL).trim(),
    }
  }

  async function resolveAuthorizedRole(sql, emailPrivate, emailVerified, currentRole = 'member') {
    if (!emailVerified) return currentRole === 'cp_leader' ? 'cp_leader' : 'member'
    const emailNorm = String(emailPrivate || '').trim().toLowerCase()
    if (!emailNorm) return currentRole === 'cp_leader' ? 'cp_leader' : 'member'
    const rows = await sql.query('SELECT role FROM kaos_authorized_leaders WHERE LOWER(email) = $1 LIMIT 1', [emailNorm])
    if (rows[0] && (rows[0].role === 'clan_leader' || rows[0].role === 'cp_leader')) {
      return rows[0].role
    }
    const envLeaders = String(process.env.KAOS_AUTHORIZED_LEADER_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (envLeaders.includes(emailNorm)) return 'clan_leader'
    return 'member'
  }

  async function logAuthEvent(sql, { userId = null, provider = '', eventType, ip = '', userAgent = '', metadata = {} }) {
    try {
      await sql.query(
        `INSERT INTO kaos_auth_events (user_id, provider, event_type, ip, user_agent, metadata_json)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [userId, provider, eventType, ip, String(userAgent || '').slice(0, 200), JSON.stringify(metadata)],
      )
    } catch {
      // Never break auth response on secondary audit write failure
    }
  }

  async function loadUserFromReq(req, sql) {
    if (!sql) return null
    const cookies = parseCookies(req)
    const raw = cookies[USER_COOKIE_NAME]
    if (!raw) return null
    const tokenHash = sha256Hex(raw)
    const rows = await sql.query(
      `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.*
       FROM kaos_user_sessions s
       JOIN kaos_users u ON u.id = s.user_id
       WHERE s.token_hash = $1
       LIMIT 1`,
      [tokenHash],
    )
    const row = rows[0]
    if (!row || row.revoked_at || row.banned) return null
    if (Date.parse(row.expires_at) < Date.now()) return null

    const accounts = await sql.query(
      'SELECT provider, provider_username, linked_at FROM kaos_oauth_accounts WHERE user_id = $1 ORDER BY linked_at ASC',
      [row.id],
    )
    const linkedProviders = accounts.map((a) => a.provider)
    const authProvider = row.primary_provider || linkedProviders[0] || 'discord'
    const verifiedRole =
      authProvider === 'google' || linkedProviders.includes('google')
        ? await resolveAuthorizedRole(sql, row.email_private, Boolean(row.email_verified), row.clan_role)
        : row.clan_role === 'cp_leader'
          ? 'cp_leader'
          : 'member'

    return {
      sessionId: row.session_id,
      user: {
        id: row.id,
        authProvider,
        linkedProviders,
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
        notifications: typeof row.notifications_json === 'string' ? JSON.parse(row.notifications_json) : (row.notifications_json || {}),
        permissions: typeof row.permissions_json === 'string' ? JSON.parse(row.permissions_json) : (row.permissions_json || ['community:write']),
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
      },
    }
  }

  return async function handleNeonIdentity(req, res, pathname, url) {
    if (!pathname.startsWith('/api/auth/')) return false

    const sql = getSql()
    const dbReady = Boolean(sql)
    const gCfg = getGoogleConfig(req)
    const dCfg = getDiscordConfig(req)
    const clientIp = getClientIp(req)
    const userAgent = String(req.headers?.['user-agent'] || '').slice(0, 200)

    // 1. Unified Providers Status
    if (pathname === '/api/auth/providers/status' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        standard: 'KAOS Authentication Standard',
        persistence: dbReady ? 'neon-postgres' : 'unconfigured',
        manualSignupAllowed: false,
        hierarchy: ['Clan Leader', 'CP Leader', 'Membros'],
        discord: {
          configured: dCfg.configured && dbReady,
          credentialsPresent: dCfg.configured,
          roleScope: 'player',
          protocol: 'Discord OAuth 2.0 (Authorization Code + PKCE S256)',
          scopes: ['identify'],
        },
        google: {
          configured: gCfg.configured && dbReady,
          credentialsPresent: gCfg.configured,
          roleScope: 'authorized_leader',
          autoGrantsLeader: false,
          protocol: 'Google OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
          scopes: ['openid', 'email', 'profile'],
        },
      })
    }

    if (pathname === '/api/auth/discord/status' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        configured: dCfg.configured && dbReady,
        protocol: 'Discord OAuth 2.0 (Authorization Code + PKCE S256)',
        scopes: ['identify'],
      })
    }

    if (pathname === '/api/auth/google/status' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        configured: gCfg.configured && dbReady,
        protocol: 'OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
        scopes: ['openid', 'email', 'profile'],
      })
    }

    // 2. Current User (/api/auth/me)
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      if (!dbReady) {
        return sendJson(res, 200, { ok: true, authenticated: false, user: null, persistence: 'unconfigured' })
      }
      try {
        await ensureSchema(sql)
        const sess = await loadUserFromReq(req, sql)
        if (!sess) return sendJson(res, 200, { ok: true, authenticated: false, user: null, persistence: 'neon-postgres' })
        return sendJson(res, 200, { ok: true, authenticated: true, sessionId: sess.sessionId, user: sess.user, persistence: 'neon-postgres' })
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'Falha ao consultar sessão de autenticação.' })
      }
    }

    if (dbReady) {
      try {
        await ensureSchema(sql)
      } catch {
        return sendJson(res, 503, { ok: false, error: 'Falha ao inicializar schema de identidade no Neon PostgreSQL.' })
      }
    }

    // 3. OAuth Start (Google & Discord)
    if ((pathname === '/api/auth/google/start' || pathname === '/api/auth/discord/start') && req.method === 'GET') {
      const provider = pathname.includes('/google/') ? 'google' : 'discord'
      const cfg = provider === 'google' ? gCfg : dCfg
      if (!dbReady) {
        return sendJson(res, 503, { ok: false, code: 'neon_not_configured', error: 'Banco Neon PostgreSQL não configurado para sessões OAuth.' })
      }
      if (!cfg.configured) {
        return sendJson(res, 503, {
          ok: false,
          code: `${provider}_oauth_not_configured`,
          error: `Provedor ${provider} aguarda configuração de credenciais OAuth no servidor.`,
        })
      }
      const existingSess = await loadUserFromReq(req, sql).catch(() => null)
      const returnTo = sanitizeReturnTo(url.searchParams.get('returnTo') || '/')
      const state = crypto.randomBytes(24).toString('hex')
      const stateCookie = crypto.randomBytes(24).toString('hex')
      const nonce = crypto.randomBytes(24).toString('hex')
      const codeVerifier = base64url(crypto.randomBytes(32))
      const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest())
      const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS).toISOString()

      await sql.query(
        `INSERT INTO kaos_oauth_states (state, provider, code_verifier, nonce, state_cookie_hash, link_user_id, return_to, ip, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [state, provider, codeVerifier, nonce, sha256Hex(stateCookie), existingSess?.user?.id || null, returnTo, clientIp, expiresAt],
      )

      const authRedirect = new URL(cfg.authUrl)
      authRedirect.searchParams.set('client_id', cfg.clientId)
      authRedirect.searchParams.set('redirect_uri', cfg.redirectUri)
      authRedirect.searchParams.set('response_type', 'code')
      authRedirect.searchParams.set('scope', provider === 'google' ? 'openid email profile' : 'identify')
      authRedirect.searchParams.set('state', state)
      if (provider === 'google') {
        authRedirect.searchParams.set('nonce', nonce)
        authRedirect.searchParams.set('prompt', 'select_account')
      }
      authRedirect.searchParams.set('code_challenge', codeChallenge)
      authRedirect.searchParams.set('code_challenge_method', 'S256')
      // Opportunistic cleanup of expired OAuth states (M-04)
      await sql.query('DELETE FROM kaos_oauth_states WHERE expires_at < now()').catch(() => {})

      res.writeHead(302, {
        Location: authRedirect.toString(),
        'Set-Cookie': buildCookieHeader(req, OAUTH_STATE_COOKIE_NAME, stateCookie, Math.floor(OAUTH_STATE_TTL_MS / 1000)),
        'Cache-Control': 'no-store',
      })
      res.end()
      return true
    }

    // 4. OAuth Callback (Google & Discord)
    if ((pathname === '/api/auth/google/callback' || pathname === '/api/auth/discord/callback') && req.method === 'GET') {
      const provider = pathname.includes('/google/') ? 'google' : 'discord'
      const cfg = provider === 'google' ? gCfg : dCfg
      if (!dbReady || !cfg.configured) {
        return sendJson(res, 503, { ok: false, error: 'Autenticação OAuth indisponível no servidor.' })
      }
      const oauthError = url.searchParams.get('error')
      if (oauthError) {
        await logAuthEvent(sql, { provider, eventType: 'oauth_denied', ip: clientIp, userAgent, metadata: { error: oauthError } })
        res.writeHead(302, {
          Location: `/?auth_error=${encodeURIComponent(oauthError)}`,
          'Set-Cookie': buildCookieHeader(req, OAUTH_STATE_COOKIE_NAME, '', 0),
          'Cache-Control': 'no-store',
        })
        res.end()
        return true
      }

      const code = url.searchParams.get('code') || ''
      const state = url.searchParams.get('state') || ''
      if (!code || !state) {
        return sendJson(res, 400, { ok: false, error: 'Parâmetros OAuth code/state ausentes.' })
      }

      const cookies = parseCookies(req)
      const stateCookie = cookies[OAUTH_STATE_COOKIE_NAME] || ''
      const rows = await sql.query(
        'DELETE FROM kaos_oauth_states WHERE state = $1 AND provider = $2 RETURNING *',
        [state, provider],
      )
      const saved = rows[0]
      if (!saved || Date.parse(saved.expires_at) < Date.now()) {
        return sendJson(res, 403, { ok: false, error: 'Estado OAuth inválido ou expirado (proteção CSRF).' })
      }
      if (!stateCookie || sha256Hex(stateCookie) !== saved.state_cookie_hash) {
        await logAuthEvent(sql, { provider, eventType: 'oauth_csrf_mismatch', ip: clientIp, userAgent })
        return sendJson(res, 403, { ok: false, error: 'Cookie de verificação OAuth divergente (proteção Login CSRF).' })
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
          return sendJson(res, 502, { ok: false, error: `Falha na troca do código OAuth ${provider} (${tokenResp.status}).` })
        }
        const tokenJson = await tokenResp.json()

        let providerAccountId = ''
        let displayName = 'Jogador KAOS'
        let providerUsername = ''
        let emailPrivate = ''
        let emailVerified = false
        let avatarUrl = ''

        if (provider === 'google') {
          const claims = await verifyGoogleIdToken(tokenJson.id_token, {
            expectedAudience: cfg.clientId,
            expectedNonce: saved.nonce,
            jwksUrl: cfg.jwksUrl,
            allowedIssuers: cfg.allowedIssuers,
          })
          providerAccountId = String(claims.sub)
          displayName = String(claims.name || 'Jogador KAOS').slice(0, 80)
          providerUsername = String(claims.email || claims.name || '').slice(0, 80)
          emailPrivate = String(claims.email || '').slice(0, 160)
          emailVerified = claims.email_verified === true
          avatarUrl = typeof claims.picture === 'string' && /^https:\/\//i.test(claims.picture) ? claims.picture.slice(0, 300) : ''
        } else {
          const meResp = await fetch(cfg.meUrl, {
            headers: { Authorization: `Bearer ${tokenJson.access_token}` },
            signal: AbortSignal.timeout(8000),
          })
          if (!meResp.ok) {
            return sendJson(res, 502, { ok: false, error: `Falha ao consultar perfil Discord (${meResp.status}).` })
          }
          const discordUser = await meResp.json()
          providerAccountId = String(discordUser.id || '').trim()
          if (!providerAccountId) return sendJson(res, 401, { ok: false, error: 'ID Discord ausente na resposta OAuth.' })
          displayName = String(discordUser.global_name || discordUser.username || 'Jogador KAOS').slice(0, 80)
          providerUsername = String(discordUser.username || displayName).slice(0, 80)
          avatarUrl = discordUser.avatar
            ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(providerAccountId)}/${encodeURIComponent(discordUser.avatar)}.png?size=128`
            : ''
        }

        // Account resolution & linking (prevents duplicates)
        const existingOAuth = await sql.query(
          'SELECT user_id FROM kaos_oauth_accounts WHERE provider = $1 AND provider_account_id = $2 LIMIT 1',
          [provider, providerAccountId],
        )
        let userId = existingOAuth[0]?.user_id || null
        let linkedNewProvider = false

        if (!userId && saved.link_user_id) {
          const linkedCheck = await sql.query('SELECT id, banned FROM kaos_users WHERE id = $1 LIMIT 1', [saved.link_user_id])
          if (linkedCheck[0] && !linkedCheck[0].banned) {
            userId = linkedCheck[0].id
            linkedNewProvider = true
          }
        }

        if (!userId && emailVerified && emailPrivate) {
          const byEmail = await sql.query(
            'SELECT id, banned FROM kaos_users WHERE LOWER(email_private) = LOWER($1) AND email_verified = true LIMIT 1',
            [emailPrivate],
          )
          if (byEmail[0] && !byEmail[0].banned) {
            userId = byEmail[0].id
            linkedNewProvider = true
          }
        }

        const verifiedRole = provider === 'google'
          ? await resolveAuthorizedRole(sql, emailPrivate, emailVerified, 'member')
          : 'member'

        if (!userId) {
          userId = `usr_${crypto.randomUUID()}`
          const publicNickname =
            provider === 'discord'
              ? String(displayName || `Player-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 40)
              : `Aventureiro-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
          await sql.query(
            `INSERT INTO kaos_users (id, primary_provider, display_name, public_nickname, email_private, email_verified, avatar_url, clan_role)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [userId, provider, displayName, publicNickname, emailPrivate, emailVerified, avatarUrl, verifiedRole],
          )
        } else {
          const userRows = await sql.query('SELECT id, banned, clan_role FROM kaos_users WHERE id = $1 LIMIT 1', [userId])
          if (userRows[0]?.banned) {
            return sendJson(res, 403, { ok: false, error: 'Conta suspensa por violação das regras comunitárias.' })
          }
          await sql.query(
            `UPDATE kaos_users
             SET last_login_at = now(),
                 updated_at = now(),
                 avatar_url = COALESCE(NULLIF($2, ''), avatar_url),
                 email_private = CASE WHEN $3 <> '' AND email_private = '' THEN $3 ELSE email_private END,
                 email_verified = CASE WHEN $4 = true THEN true ELSE email_verified END,
                 clan_role = CASE WHEN $5 = 'google' THEN $6 ELSE clan_role END
             WHERE id = $1`,
            [userId, avatarUrl, emailPrivate, emailVerified, provider, verifiedRole],
          )
        }

        await sql.query(
          `INSERT INTO kaos_oauth_accounts (user_id, provider, provider_account_id, provider_email, email_verified, provider_username, avatar_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (provider, provider_account_id)
           DO UPDATE SET provider_email = EXCLUDED.provider_email,
                         email_verified = EXCLUDED.email_verified,
                         provider_username = EXCLUDED.provider_username,
                         avatar_url = EXCLUDED.avatar_url,
                         last_used_at = now()`,
          [userId, provider, providerAccountId, emailPrivate, emailVerified, providerUsername, avatarUrl],
        )

        const rawToken = crypto.randomBytes(32).toString('hex')
        const sessionId = crypto.randomUUID()
        const sessionExpiresAt = new Date(Date.now() + USER_SESSION_TTL_MS).toISOString()
        await sql.query(
          `INSERT INTO kaos_user_sessions (id, user_id, token_hash, ip, user_agent, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [sessionId, userId, sha256Hex(rawToken), clientIp, userAgent, sessionExpiresAt],
        )

        await logAuthEvent(sql, {
          userId,
          provider,
          eventType: linkedNewProvider ? 'provider_linked' : 'login_success',
          ip: clientIp,
          userAgent,
        })

        res.writeHead(302, {
          Location: sanitizeReturnTo(saved.return_to),
          'Set-Cookie': [
            buildCookieHeader(req, USER_COOKIE_NAME, rawToken, Math.floor(USER_SESSION_TTL_MS / 1000)),
            buildCookieHeader(req, OAUTH_STATE_COOKIE_NAME, '', 0),
          ],
          'Cache-Control': 'no-store',
        })
        res.end()
        return true
      } catch (err) {
        await logAuthEvent(sql, { provider, eventType: 'oauth_error', ip: clientIp, userAgent, metadata: { message: String(err?.message || '').slice(0, 200) } })
        return sendJson(res, 401, { ok: false, error: 'Não foi possível concluir a autenticação OAuth. Tente novamente.' })
      }
    }

    // 5. Update Profile
    if (pathname === '/api/auth/profile' && (req.method === 'PATCH' || req.method === 'POST')) {
      if (!dbReady) return sendJson(res, 503, { ok: false, error: 'Banco Neon não configurado.' })
      const sess = await loadUserFromReq(req, sql)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória.' })
      try {
        const body = await readJson(req, 32 * 1024)
        const publicNickname = String(body.publicNickname ?? sess.user.publicNickname).trim().slice(0, 40) || sess.user.publicNickname
        const serverName = String(body.serverName ?? sess.user.serverName).trim().slice(0, 60)
        const mainClass = String(body.mainClass ?? sess.user.mainClass).trim().slice(0, 60)
        const language = ['pt', 'en', 'ru', 'es'].includes(body.language) ? body.language : sess.user.language
        const avatarUrl =
          typeof body.avatarUrl === 'string' && (!body.avatarUrl || /^https:\/\//i.test(body.avatarUrl) || body.avatarUrl.startsWith('/assets/'))
            ? body.avatarUrl.slice(0, 300)
            : sess.user.avatarUrl
        const notifications =
          body.notifications && typeof body.notifications === 'object' ? body.notifications : sess.user.notifications

        await sql.query(
          `UPDATE kaos_users
           SET public_nickname = $2, avatar_url = $3, server_name = $4, main_class = $5, language = $6, notifications_json = $7::jsonb, updated_at = now()
           WHERE id = $1`,
          [sess.user.id, publicNickname, avatarUrl, serverName, mainClass, language, JSON.stringify(notifications)],
        )
        const updated = await loadUserFromReq(req, sql)
        return sendJson(res, 200, { ok: true, user: updated?.user ?? sess.user })
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Dados inválidos.' })
      }
    }

    // 6. Logout (with Origin CSRF check)
    if ((pathname === '/api/auth/logout' || pathname === '/api/auth/google/logout') && req.method === 'POST') {
      const origin = String(req.headers?.origin || '')
      const host = String(req.headers?.host || '')
      if (origin && host) {
        try {
          if (new URL(origin).host !== host) {
            return sendJson(res, 403, { ok: false, error: 'Origem cross-site bloqueada pela proteção CSRF.' })
          }
        } catch {
          return sendJson(res, 403, { ok: false, error: 'Cabeçalho Origin inválido.' })
        }
      }
      if (dbReady) {
        const sess = await loadUserFromReq(req, sql).catch(() => null)
        if (sess) {
          await sql.query('UPDATE kaos_user_sessions SET revoked_at = now() WHERE id = $1', [sess.sessionId])
          await logAuthEvent(sql, { userId: sess.user.id, provider: sess.user.authProvider, eventType: 'logout', ip: clientIp, userAgent })
        }
      }
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildCookieHeader(req, USER_COOKIE_NAME, '', 0) })
    }

    // 7. LGPD Export
    if (pathname === '/api/auth/account/export' && req.method === 'GET') {
      if (!dbReady) return sendJson(res, 503, { ok: false, error: 'Banco Neon não configurado.' })
      const sess = await loadUserFromReq(req, sql)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória para exportar dados pessoais.' })
      const favorites = await sql.query('SELECT entity_type, entity_id, label, created_at FROM kaos_user_favorites WHERE user_id = $1', [sess.user.id])
      const comments = await sql.query('SELECT id, entity_ref, body, upvotes, created_at FROM kaos_community_comments WHERE user_id = $1', [sess.user.id])
      return sendJson(res, 200, {
        ok: true,
        standard: 'KAOS-STD-001',
        exportedAtIso: new Date().toISOString(),
        account: {
          id: sess.user.id,
          displayName: sess.user.displayName,
          publicNickname: sess.user.publicNickname,
          emailPrivate: sess.user.emailPrivate,
          linkedProviders: sess.user.linkedProviders,
          serverName: sess.user.serverName,
          mainClass: sess.user.mainClass,
          language: sess.user.language,
          createdAt: sess.user.createdAt,
        },
        favorites,
        comments,
      })
    }

    // 8. LGPD Account Delete
    if (pathname === '/api/auth/account' && req.method === 'DELETE') {
      if (!dbReady) return sendJson(res, 503, { ok: false, error: 'Banco Neon não configurado.' })
      const origin = String(req.headers?.origin || '')
      const host = String(req.headers?.host || '')
      if (origin && host) {
        try {
          if (new URL(origin).host !== host) {
            return sendJson(res, 403, { ok: false, error: 'Origem cross-site bloqueada pela proteção CSRF.' })
          }
        } catch {
          return sendJson(res, 403, { ok: false, error: 'Cabeçalho Origin inválido.' })
        }
      }
      const sess = await loadUserFromReq(req, sql)
      if (!sess) return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória para excluir conta.' })
      await sql.query('DELETE FROM kaos_users WHERE id = $1', [sess.user.id])
      return sendJson(
        res,
        200,
        { ok: true, deleted: true, message: 'Conta e dados pessoais removidos em conformidade com a LGPD.' },
        { 'Set-Cookie': buildCookieHeader(req, USER_COOKIE_NAME, '', 0) },
      )
    }

    return false
  }
}
