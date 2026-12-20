import crypto from 'node:crypto'
import { createFormsStore } from './forms-store.mjs'
import { persistCommunityMedia, streamPrivateMedia } from './forms-media.mjs'
import { FORM_TYPE_LIST, FormValidationError, normalizeFormPayload } from './forms-validation.mjs'

const PRIVATE_LEGACY_KIND = Object.freeze({
  contact: 'contact',
  feedback: 'feedback',
  suggestion: 'feedback',
  bug: 'bug_report',
  bug_report: 'bug_report',
  correction: 'content_correction',
  partnership: 'partnership',
})

const ADMIN_STATUSES = new Set(['new', 'triaged', 'in_progress', 'waiting_user', 'resolved', 'pending', 'approved', 'rejected', 'archived', 'spam'])

function send(res, status, payload, admin = false, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    ...(admin ? { 'X-Robots-Tag': 'noindex, nofollow, noarchive' } : {}),
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
  return true
}

function readJson(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(Object.assign(new Error('Payload excede o limite permitido.'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(Object.assign(new Error('JSON inválido.'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function clientContext(req, clientIp = '') {
  return {
    ip: clientIp || String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim(),
    userAgent: String(req.headers['user-agent'] || ''),
  }
}

function validIdempotencyKey(value) {
  const key = String(value || '').trim()
  return /^[A-Za-z0-9:_-]{16,128}$/u.test(key) ? key : ''
}

function legacyBody(body) {
  const legacyKind = String(body.kind || '').trim()
  const type = PRIVATE_LEGACY_KIND[legacyKind] || 'community'
  return {
    ...body,
    type,
    subject: body.subject ?? body.title,
    message: body.message ?? body.description,
    name: body.name ?? body.authorName,
  }
}

export function createFormsRouter({ authorizeAdmin = null, store = undefined } = {}) {
  let formsStore = store
  let configurationError = null
  if (formsStore === undefined) {
    try {
      formsStore = createFormsStore()
    } catch (error) {
      configurationError = error
      formsStore = null
    }
  }

  async function submit(req, res, body, forcedType, context, legacy = false) {
    if (!formsStore) {
      if (legacy) return false
      return send(res, 503, { ok: false, code: 'forms_unavailable', error: 'Persistência operacional indisponível.' })
    }
    try {
      const normalized = normalizeFormPayload(body, forcedType)
      const rate = await formsStore.rateLimit(context.ip || 'unknown', normalized.type)
      if (!rate.allowed) {
        return send(
          res,
          429,
          { ok: false, code: 'rate_limited', error: 'Muitos envios. Tente novamente mais tarde.' },
          false,
          { 'Retry-After': String(rate.retryAfter) },
        )
      }
      const idemKey = validIdempotencyKey(req.headers['idempotency-key'])
      const cached = await formsStore.getIdempotent(idemKey)
      if (cached) return send(res, 200, { ...cached, duplicate: true })

      if (normalized.type === 'community') {
        normalized.media = await persistCommunityMedia(normalized)
      }
      const record = await formsStore.create(normalized, context)
      const response = {
        ok: true,
        id: String(record.id),
        type: normalized.type,
        status: record.status,
        createdAt: record.created_at,
        message: normalized.type === 'community' ? 'Contribuição recebida e enviada para moderação.' : 'Solicitação recebida.',
      }
      await formsStore.saveIdempotent(idemKey, normalized.type, record.id, response)
      return send(res, 201, response)
    } catch (error) {
      if (error instanceof FormValidationError) {
        const status = error.code === 'spam_detected' ? 400 : 422
        return send(res, status, { ok: false, code: error.code, field: error.field, error: error.message })
      }
      const explicitStatus = Number(error?.status)
      if (explicitStatus >= 400 && explicitStatus < 500) {
        return send(res, explicitStatus, { ok: false, code: 'submission_failed', error: error.message || 'Falha ao enviar formulário.' })
      }
      return send(res, 503, { ok: false, code: 'service_unavailable', error: 'Serviço de formulários temporariamente indisponível.' })
    }
  }

  return async function handleForms(req, res, pathname, url, clientIp = '') {
    const context = clientContext(req, clientIp)

    if (pathname === '/api/v1/public/forms/capabilities' && req.method === 'GET') {
      return send(res, 200, {
        ok: true,
        persistence: formsStore ? 'neon' : 'unavailable',
        mediaStorage: process.env.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'unavailable',
        types: FORM_TYPE_LIST,
        maxJsonBytes: 12 * 1024 * 1024,
        configurationError: configurationError ? 'invalid_server_configuration' : null,
      })
    }

    const publicMatch = pathname.match(/^\/api\/v1\/public\/forms\/(contact|feedback|bug_report|content_correction|partnership|community)$/u)
    if (publicMatch && req.method === 'POST') {
      const body = await readJson(req).catch((error) => ({ __readError: error }))
      if (body.__readError) return send(res, body.__readError.status || 400, { ok: false, error: body.__readError.message })
      return submit(req, res, body, publicMatch[1], context)
    }

    // Backward-compatible write endpoint. Institutional kinds are routed to private tables,
    // while true community media continues into the moderation queue.
    if (pathname === '/api/v1/public/contributions' && req.method === 'POST' && formsStore) {
      const body = await readJson(req).catch((error) => ({ __readError: error }))
      if (body.__readError) return send(res, body.__readError.status || 400, { ok: false, error: body.__readError.message })
      return submit(req, res, legacyBody(body), null, context, true)
    }
    if (pathname === '/api/v1/public/contributions' && req.method === 'GET' && formsStore) {
      try {
        const items = await formsStore.publicApproved(60)
        return send(res, 200, { ok: true, items })
      } catch {
        return send(res, 503, { ok: false, code: 'contributions_unavailable', error: 'Contribuições temporariamente indisponíveis.' })
      }
    }
    const publicMediaMatch = pathname.match(/^\/api\/v1\/public\/forms\/media\/([0-9a-f-]+)$/u)
    if (publicMediaMatch && req.method === 'GET') {
      if (!formsStore) return send(res, 503, { ok: false, error: 'Persistência operacional indisponível.' })
      try {
        const media = await formsStore.getCommunityMedia(publicMediaMatch[1], true)
        if (!media?.media_storage_key) return send(res, 404, { ok: false, error: 'Mídia não encontrada ou não aprovada.' })
        if (await streamPrivateMedia(media.media_storage_key, media.media_mime, res)) return true
        return send(res, 503, { ok: false, error: 'Armazenamento de mídia indisponível.' })
      } catch {
        return send(res, 503, { ok: false, code: 'media_unavailable', error: 'Serviço de mídia temporariamente indisponível.' })
      }
    }

    if (!pathname.startsWith('/api/admin/forms')) return false
    if (!formsStore) return send(res, 503, { ok: false, code: 'forms_unavailable', error: 'Neon não configurado.' }, true)
    if (!authorizeAdmin) return send(res, 403, { ok: false, error: 'Superfície administrativa indisponível neste host.' }, true)

    const isResponse = /\/respond$/u.test(pathname)
    const requiredPermission = pathname === '/api/admin/forms/metrics'
      ? 'dashboard:read'
      : req.method === 'GET'
        ? 'forms:read'
        : isResponse
          ? 'forms:respond'
          : 'forms:manage'
    const actor = authorizeAdmin(req, res, requiredPermission, context.ip)
    if (!actor) return true
    const adminActor = actor.user || actor

    const adminMediaMatch = pathname.match(/^\/api\/admin\/forms\/community\/([0-9a-f-]+)\/media$/u)
    if (adminMediaMatch && req.method === 'GET') {
      const media = await formsStore.getCommunityMedia(adminMediaMatch[1], false)
      if (!media?.media_storage_key) return send(res, 404, { ok: false, error: 'Mídia não encontrada.' }, true)
      if (await streamPrivateMedia(media.media_storage_key, media.media_mime, res)) return true
      return send(res, 503, { ok: false, error: 'Armazenamento de mídia indisponível.' }, true)
    }

    if (pathname === '/api/admin/forms/metrics' && req.method === 'GET') {
      const metrics = await formsStore.metrics()
      return send(res, 200, { ok: true, metrics }, true)
    }

    if (pathname === '/api/admin/forms' && req.method === 'GET') {
      const type = String(url.searchParams.get('type') || '')
      if (!FORM_TYPE_LIST.includes(type)) return send(res, 400, { ok: false, error: 'Tipo inválido.' }, true)
      const status = String(url.searchParams.get('status') || '')
      if (status && !ADMIN_STATUSES.has(status)) return send(res, 400, { ok: false, error: 'Status inválido.' }, true)
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50))
      const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)
      const includePii = url.searchParams.get('includePii') === 'true' && (adminActor.role === 'superadmin' || adminActor.permissions?.includes('forms:pii'))
      const items = await formsStore.list(type, { status, limit, offset, includePii })
      return send(res, 200, { ok: true, items, limit, offset }, true)
    }

    const itemMatch = pathname.match(/^\/api\/admin\/forms\/(contact|feedback|bug_report|content_correction|partnership|community)\/([0-9a-f-]+)$/u)
    if (itemMatch && req.method === 'PATCH') {
      const body = await readJson(req, 32 * 1024).catch((error) => ({ __readError: error }))
      if (body.__readError) return send(res, body.__readError.status || 400, { ok: false, error: body.__readError.message }, true)
      if (body.status !== undefined && !ADMIN_STATUSES.has(body.status)) return send(res, 422, { ok: false, error: 'Status inválido.' }, true)
      const changes = {
        status: body.status,
        assigneeId: body.assigneeId === undefined ? undefined : String(body.assigneeId || '').slice(0, 120),
      }
      const item = await formsStore.update(
        itemMatch[1],
        itemMatch[2],
        changes,
        { id: String(adminActor.id), role: adminActor.role },
        context,
      )
      if (!item) return send(res, 404, { ok: false, error: 'Solicitação não encontrada.' }, true)
      return send(res, 200, { ok: true, item }, true)
    }

    const responseMatch = pathname.match(/^\/api\/admin\/forms\/(contact|feedback|bug_report|content_correction|partnership)\/([0-9a-f-]+)\/respond$/u)
    if (responseMatch && req.method === 'POST') {
      const body = await readJson(req, 64 * 1024).catch((error) => ({ __readError: error }))
      if (body.__readError) return send(res, body.__readError.status || 400, { ok: false, error: body.__readError.message }, true)
      const subject = String(body.subject || '').trim().slice(0, 200)
      const responseBody = String(body.body || '').trim().slice(0, 20000)
      if (!subject || !responseBody) return send(res, 422, { ok: false, error: 'Assunto e resposta são obrigatórios.' }, true)
      try {
        const result = await formsStore.queueResponse(
          responseMatch[1],
          responseMatch[2],
          { subject, body: responseBody },
          { id: String(adminActor.id), role: adminActor.role },
          context,
        )
        if (!result) return send(res, 404, { ok: false, error: 'Solicitação não encontrada.' }, true)
        return send(res, 202, { ok: true, queued: true, ...result }, true)
      } catch (error) {
        const explicitStatus = Number(error?.status)
        if (explicitStatus >= 400 && explicitStatus < 500) {
          return send(res, explicitStatus, { ok: false, error: error.message || 'Resposta não enfileirada.' }, true)
        }
        return send(res, 503, { ok: false, error: 'Serviço de resposta temporariamente indisponível.' }, true)
      }
    }

    return send(res, 404, { ok: false, error: 'Endpoint administrativo de formulários não encontrado.' }, true)
  }
}

export function generateFormsSecret() {
  return crypto.randomBytes(32).toString('base64url')
}
