/**
 * KAOS Wiki Public Read-Only Serverless Gateway for Vercel (Node 22 + native node:sqlite)
 * - Serves canonical Interlude C6 encyclopedia, skills, classes, luxury, quests, search & 3D pilot manifests
 * - Strictly isolates and blocks private Admin (/api/admin/*) and unauthenticated Clan Tools (/api/clan/*)
 * - Never simulates private authentication or writes private user data without configured DB/OAuth
 */
import { handleKaosApiV1 } from '../server/kaos-api-v1.mjs'
import { handleModels3dRequest } from '../server/models-3d-router.mjs'
import { createFormsRouter } from '../server/forms-router.mjs'
import { createNeonIdentityHandler } from '../server/neon-identity-engine.mjs'
import { createPlayerHubHandler } from '../server/player-hub-engine.mjs'
import { createPublicFeedStore } from '../server/public-feed-store.mjs'

const handleOperationalForms = createFormsRouter()
const handleNeonIdentity = createNeonIdentityHandler()
const handlePlayerHub = createPlayerHubHandler()
let publicFeedStore = null
try {
  publicFeedStore = createPublicFeedStore()
} catch {
  publicFeedStore = null
}

function sendJson(res, status, payload, cacheControl = 'no-store') {
  if (res.headersSent || res.writableEnded) return true
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': cacheControl,
  })
  res.end(JSON.stringify(payload))
  return true
}

export default async function handler(req, res) {
  try {
    const host = req.headers?.host || 'wiki.kaoshub.com.br'
    const urlObj = new URL(req.url || '/api/health', `https://${host}`)
    const pathname = urlObj.pathname

    // 1. Strict isolation of private surfaces on public host
    if (pathname.startsWith('/api/admin')) {
      return sendJson(res, 403, {
        ok: false,
        error: 'Painel administrativo isolado: indisponível no domínio público.',
      })
    }
    if (pathname.startsWith('/api/clan')) {
      return sendJson(res, 401, {
        ok: false,
        error: 'Área privada de Clan Tools requer autenticação e backend dinâmico dedicado.',
      })
    }

    // Operational public forms persist in Neon. Administrative form routes remain
    // isolated from the public host and are served only by the authenticated Admin backend.
    if (pathname.startsWith('/api/v1/public/forms') || pathname === '/api/v1/public/contributions') {
      const handled = await handleOperationalForms(req, res, pathname, urlObj)
      if (handled || res.headersSent || res.writableEnded) return
    }

    // Public editorial feed backed by Neon cms_posts (synchronized with KAOS ADMIN)
    if (pathname === '/api/v1/public/feed' && req.method === 'GET') {
      if (!publicFeedStore) {
        return sendJson(res, 200, { ok: true, items: [], mode: 'public-readonly' }, 'public, max-age=60')
      }
      try {
        const kind = (urlObj.searchParams.get('kind') || '').trim()
        const limit = Number(urlObj.searchParams.get('limit') || 50)
        const items = await publicFeedStore.listPublished({ kind, limit })
        return sendJson(
          res,
          200,
          { ok: true, items, mode: 'neon-postgres' },
          'public, s-maxage=30, stale-while-revalidate=60',
        )
      } catch {
        return sendJson(res, 503, { ok: false, code: 'feed_unavailable', error: 'Feed público temporariamente indisponível.' })
      }
    }

    // 2. Public health & platform status
    if (pathname === '/api/health') {
      return sendJson(
        res,
        200,
        {
          ok: true,
          service: 'kaos-wiki-public',
          runtime: 'vercel-serverless-readonly',
          chronicle: 'Interlude C6',
          database: 'kaos-public-c6.sqlite (read-only sanitized)',
        },
        'public, max-age=60',
      )
    }

    // 3. Official OAuth 2.0 (Google OIDC + Discord OAuth2) backed by Neon PostgreSQL
    if (pathname.startsWith('/api/auth/')) {
      const handled = await handleNeonIdentity(req, res, pathname, urlObj)
      if (handled || res.headersSent || res.writableEnded) return
    }

    // 3b. Player Hub 2.0 Persistent User, Character, Craft, Inventory, Quests, Goals, Clans & CPs (Neon)
    if (
      pathname.startsWith('/api/v1/player-hub') ||
      pathname.startsWith('/api/v1/clans') ||
      pathname === '/api/v1/user/favorites' ||
      pathname === '/api/v1/user/history'
    ) {
      const handled = await handlePlayerHub(req, res, pathname, urlObj)
      if (handled || res.headersSent || res.writableEnded) return
    }
    if (pathname === '/api/v1/public/supporters') {
      return sendJson(
        res,
        200,
        { ok: true, servers: [], clans: [], banners: [], mode: 'public-readonly' },
        'public, max-age=120',
      )
    }
    if (pathname === '/api/v1/public/comments') {
      if (req.method === 'GET') {
        return sendJson(res, 200, { ok: true, comments: [], total: 0, mode: 'public-readonly' }, 'public, max-age=60')
      }
      return sendJson(res, 503, {
        ok: false,
        error: 'Publicação de comentários requer autenticação Discord/Google e banco dinâmico Neon configurados.',
      })
    }

    // 4. Canonical Interlude C6 API v1 (/api/v1/interlude/*)
    if (pathname.startsWith('/api/v1/interlude')) {
      const handled = handleKaosApiV1(req, res, urlObj, sendJson)
      if (handled || res.headersSent || res.writableEnded) return
    }

    // 5. 3D Pilot Manifest & Assets (/api/3d-manifest/*, /api/3d-assets/*)
    if (pathname.startsWith('/api/3d-manifest') || pathname.startsWith('/api/3d-assets')) {
      const handled = handleModels3dRequest(req, res, urlObj)
      if (handled || res.headersSent || res.writableEnded) return
    }

    return sendJson(res, 404, { ok: false, error: `Endpoint não encontrado: ${pathname}` })
  } catch {
    return sendJson(res, 500, { ok: false, code: 'internal_error', error: 'Erro interno temporário. Tente novamente em instantes.' })
  }
}
