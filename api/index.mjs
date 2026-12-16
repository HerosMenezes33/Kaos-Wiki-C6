/**
 * KAOS Wiki Public Read-Only Serverless Gateway for Vercel (Node 22 + native node:sqlite)
 * - Serves canonical Interlude C6 encyclopedia, skills, classes, luxury, quests, search & 3D pilot manifests
 * - Strictly isolates and blocks private Admin (/api/admin/*) and unauthenticated Clan Tools (/api/clan/*)
 * - Never simulates private authentication or writes private user data without configured DB/OAuth
 */
import { handleKaosApiV1 } from '../server/kaos-api-v1.mjs'
import { handleModels3dRequest } from '../server/models-3d-router.mjs'

function sendJson(res, status, payload, cacheControl = 'no-store') {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': cacheControl,
  })
  res.end(JSON.stringify(payload))
}

export default function handler(req, res) {
  const host = req.headers?.host || 'kaos-wiki-c6.vercel.app'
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

  // 3. Honest auth & dynamic community endpoints (never fake private login)
  if (pathname === '/api/auth/me') {
    return sendJson(res, 200, { ok: true, authenticated: false, user: null, mode: 'public-readonly' })
  }
  if (pathname === '/api/auth/discord/status' || pathname === '/api/auth/google/status') {
    return sendJson(res, 200, { ok: true, configured: false, mode: 'public-readonly' })
  }
  if (pathname === '/api/auth/providers/status') {
    return sendJson(res, 200, {
      ok: true,
      discord: { configured: false },
      google: { configured: false },
      mode: 'public-readonly',
    })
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
    if (handled) return
  }

  // 5. 3D Pilot Manifest & Assets (/api/3d-manifest/*, /api/3d-assets/*)
  if (pathname.startsWith('/api/3d-manifest') || pathname.startsWith('/api/3d-assets')) {
    const handled = handleModels3dRequest(req, res, urlObj)
    if (handled) return
  }

  return sendJson(res, 404, { ok: false, error: `Endpoint não encontrado: ${pathname}` })
}
