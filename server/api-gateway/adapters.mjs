import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ProviderRateLimiter, TtlCache } from './cache-rate-limiter.mjs'
import { loadApiProviders, saveApiProviders } from './provider-registry.mjs'

/**
 * KAOS API First Gateway — Adaptadores independentes por provedor,
 * fallback resiliente, cache TTL configurável, rate-limit, timeout e validação cruzada Interlude C6.
 */

const DB_PATH = path.resolve('database', 'kaos-atlas.sqlite')
const ALLOWED_RESOURCES = new Set([
  'items',
  'npcs',
  'monsters',
  'quests',
  'armor-sets',
  'hennas',
  'locations',
  'regions',
  'classes',
  'soul-crystal',
  'xp',
])

let roDb = null
function getSqlite() {
  if (!roDb && fs.existsSync(DB_PATH)) {
    roDb = new DatabaseSync(DB_PATH, { readOnly: true })
  }
  return roDb
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(300, Math.min(15000, Number(timeoutMs) || 3500)))
  const started = Date.now()
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'KAOS-Atlas-API-Gateway/1.0', Accept: 'application/json' },
    })
    clearTimeout(timer)
    return { resp, latencyMs: Date.now() - started }
  } catch (err) {
    clearTimeout(timer)
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), {
      latencyMs: Date.now() - started,
    })
  }
}

/**
 * Adaptador 1 — L2API Public REST (https://l2api.dev/api/interlude)
 */
async function queryL2ApiRemoteAdapter(provider, resource, id, q) {
  const base = provider.baseUrl.replace(/\/+$/, '')
  let targetUrl = `${base}/${resource}`
  if (id) targetUrl += `/${encodeURIComponent(id)}`
  else if (q) targetUrl += `?q=${encodeURIComponent(q)}&limit=25`
  else targetUrl += '?limit=25'

  const { resp, latencyMs } = await fetchWithTimeout(targetUrl, provider.timeoutMs)
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} em ${provider.id}`)
  }
  const payload = await resp.json()
  return { payload, latencyMs, upstreamUrl: targetUrl }
}

/**
 * Adaptador 1B — L2Tools Public OpenAPI 3.1 (https://l2tools.org/api/v1/interlude)
 * Suporta exclusivamente os endpoints oficiais públicos: npcs, soul-crystal e xp.
 */
async function queryL2ToolsPublicAdapter(provider, resource, id, q) {
  const base = provider.baseUrl.replace(/\/+$/, '')
  let targetUrl = ''
  if (resource === 'npcs' || resource === 'monsters') {
    if (id && /^\d+$/.test(id)) targetUrl = `${base}/npcs/${encodeURIComponent(id)}`
    else if (q && q.trim().length >= 2) targetUrl = `${base}/npcs?query=${encodeURIComponent(q.trim())}&limit=20`
    else throw new Error('L2Tools /npcs requer id numérico ou query >= 2 caracteres.')
  } else if (resource === 'soul-crystal') {
    const npcId = id && /^\d+$/.test(id) ? id : '29022'
    targetUrl = `${base}/tools/soul-crystal?npcId=${encodeURIComponent(npcId)}`
  } else if (resource === 'xp') {
    targetUrl = `${base}/tools/xp?fromLevel=1&toLevel=80`
  } else {
    throw new Error(`Recurso "${resource}" não exposto na OpenAPI pública da L2Tools (fallback automático).`)
  }

  const { resp, latencyMs } = await fetchWithTimeout(targetUrl, provider.timeoutMs)
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} em ${provider.id}`)
  }
  const payload = await resp.json()
  return { payload, latencyMs, upstreamUrl: targetUrl }
}

/**
 * Adaptador 2 — KAOS Local SQLite (fallback resiliente + dados próprios + validação cruzada)
 */
function queryKaosSqliteAdapter(resource, id, q) {
  const started = Date.now()
  const db = getSqlite()
  if (!db) throw new Error('Database SQLite local indisponível.')

  const numId = id && /^\d+$/.test(id) ? Number(id) : null
  const like = q ? `%${q}%` : null

  let payload = null
  switch (resource) {
    case 'items':
      if (numId !== null) {
        const item = db.prepare('SELECT * FROM l2_items WHERE id = ?').get(numId)
        if (!item) throw new Error(`Item ${numId} não encontrado no SQLite local.`)
        const droppedBy = db.prepare("SELECT npc_id, npc_name, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Drop' LIMIT 25").all(numId)
        const spoiledBy = db.prepare("SELECT npc_id, npc_name, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Spoil' LIMIT 25").all(numId)
        payload = { ...item, droppedBy, spoiledBy }
      } else {
        payload = like
          ? db.prepare('SELECT id, name, type, grade, p_atk, p_def, icon_file FROM l2_items WHERE name LIKE ? LIMIT 25').all(like)
          : db.prepare('SELECT id, name, type, grade, p_atk, p_def, icon_file FROM l2_items LIMIT 25').all()
      }
      break
    case 'npcs':
    case 'monsters': {
      const mFilter = resource === 'monsters' ? 'is_monster = 1' : '1 = 1'
      if (numId !== null) {
        const npc = db.prepare(`SELECT * FROM l2_npcs WHERE id = ? AND ${mFilter}`).get(numId)
        if (!npc) throw new Error(`NPC/Monstro ${numId} não encontrado.`)
        const drops = db.prepare("SELECT item_id, item_name, kind, min_count, max_count, chance_pct FROM l2_drops WHERE npc_id = ? LIMIT 50").all(numId)
        payload = { ...npc, drops }
      } else {
        payload = like
          ? db.prepare(`SELECT id, name, level, npc_type, hp FROM l2_npcs WHERE ${mFilter} AND name LIKE ? LIMIT 25`).all(like)
          : db.prepare(`SELECT id, name, level, npc_type, hp FROM l2_npcs WHERE ${mFilter} LIMIT 25`).all()
      }
      break
    }
    case 'quests':
      payload = numId !== null
        ? db.prepare('SELECT * FROM l2_quests WHERE id = ?').get(numId)
        : like
          ? db.prepare('SELECT id, name, level_min, repeatable FROM l2_quests WHERE name LIKE ? LIMIT 25').all(like)
          : db.prepare('SELECT id, name, level_min, repeatable FROM l2_quests LIMIT 25').all()
      break
    case 'armor-sets':
      payload = db.prepare('SELECT id, name, grade, armor_type, total_armor_pdef, bonus_skill_ref FROM l2_armor_sets ORDER BY id ASC').all()
      break
    case 'hennas':
      payload = db.prepare('SELECT symbol_id, dye_item_id, display_name, short_label, price FROM l2_hennas LIMIT 50').all()
      break
    case 'locations':
      payload = db.prepare('SELECT id, name, min_level, x, y, z FROM l2_hunting_zones LIMIT 50').all()
      break
    case 'regions':
      payload = db.prepare('SELECT id, name FROM l2_regions ORDER BY id ASC').all()
      break
    case 'classes':
      payload = db.prepare('SELECT id, name, race, profession_level FROM l2_classes ORDER BY id ASC').all()
      break
    default:
      throw new Error(`Recurso não suportado: ${resource}`)
  }

  return { payload, latencyMs: Date.now() - started, upstreamUrl: `local://sqlite/${resource}${id ? `/${id}` : ''}` }
}

export function createApiGateway({ validateExternalUrl } = {}) {
  const cache = new TtlCache(500)
  const rateLimiter = new ProviderRateLimiter()
  let providers = loadApiProviders()
  const diagnostics = new Map()
  const circuitBreakers = new Map() // providerId -> { failures: number, openUntil: number }
  const inflight = new Map() // cacheKey -> Promise (deduplication)
  const CB_FAILURE_THRESHOLD = 3
  const CB_COOLDOWN_MS = 30_000

  const isCircuitOpen = (providerId) => {
    const state = circuitBreakers.get(providerId)
    if (!state) return false
    if (state.openUntil > Date.now()) return true
    return false
  }

  const recordProviderSuccess = (providerId) => {
    circuitBreakers.set(providerId, { failures: 0, openUntil: 0 })
  }

  const recordProviderFailure = (providerId) => {
    const prev = circuitBreakers.get(providerId) ?? { failures: 0, openUntil: 0 }
    const failures = prev.failures + 1
    const openUntil = failures >= CB_FAILURE_THRESHOLD ? Date.now() + CB_COOLDOWN_MS : 0
    circuitBreakers.set(providerId, { failures, openUntil })
  }

  const listProviders = () =>
    providers.map((p) => {
      const cb = circuitBreakers.get(p.id) ?? { failures: 0, openUntil: 0 }
      return {
        ...p,
        lastDiagnostic: diagnostics.get(p.id) ?? null,
        circuitBreaker: {
          state: cb.openUntil > Date.now() ? 'open' : cb.failures > 0 ? 'degraded' : 'closed',
          consecutiveFailures: cb.failures,
          reopensAt: cb.openUntil > Date.now() ? new Date(cb.openUntil).toISOString() : null,
        },
      }
    })

  const updateProviderConfig = (patch) => {
    const target = providers.find((p) => p.id === patch.id)
    if (!target) return { ok: false, status: 404, error: `Provedor "${patch.id}" não encontrado.` }

    if (patch.baseUrl !== undefined && !String(patch.baseUrl).startsWith('local://')) {
      const check = validateExternalUrl ? validateExternalUrl(String(patch.baseUrl)) : { allowed: true }
      if (!check.allowed) {
        return { ok: false, status: 403, error: check.reason ?? 'URL externa bloqueada pela política anti-SSRF.' }
      }
    }

    providers = saveApiProviders(
      providers.map((p) =>
        p.id === patch.id
          ? {
              ...p,
              enabled: typeof patch.enabled === 'boolean' ? patch.enabled : p.enabled,
              priority: Number.isFinite(Number(patch.priority)) ? Math.max(1, Math.min(99, Number(patch.priority))) : p.priority,
              baseUrl: typeof patch.baseUrl === 'string' && patch.baseUrl.trim() ? patch.baseUrl.trim() : p.baseUrl,
              cacheTtlSec: Number.isFinite(Number(patch.cacheTtlSec)) ? Math.max(0, Math.min(86400, Number(patch.cacheTtlSec))) : p.cacheTtlSec,
              timeoutMs: Number.isFinite(Number(patch.timeoutMs)) ? Math.max(300, Math.min(15000, Number(patch.timeoutMs))) : p.timeoutMs,
              rateLimitPerMin: Number.isFinite(Number(patch.rateLimitPerMin)) ? Math.max(1, Math.min(1000, Number(patch.rateLimitPerMin))) : p.rateLimitPerMin,
            }
          : p,
      ),
    )
    return { ok: true, status: 200, providers: listProviders() }
  }

  const diagnoseProvider = async (providerId) => {
    const targets = providerId ? providers.filter((p) => p.id === providerId) : providers
    const results = []

    for (const p of targets) {
      if (p.adapter === 'kaos-sqlite') {
        const started = Date.now()
        try {
          const db = getSqlite()
          const c = db ? db.prepare('SELECT COUNT(*) AS c FROM l2_items').get().c : 0
          const diag = {
            providerId: p.id,
            ok: Boolean(db),
            status: db ? 'operacional' : 'indisponivel',
            latencyMs: Date.now() - started,
            checkedAt: new Date().toISOString(),
            detail: db ? `SQLite local pronto (${c} itens canônicos).` : 'SQLite indisponível.',
          }
          diagnostics.set(p.id, diag)
          results.push(diag)
        } catch (err) {
          const diag = {
            providerId: p.id,
            ok: false,
            status: 'indisponivel',
            latencyMs: Date.now() - started,
            checkedAt: new Date().toISOString(),
            detail: err instanceof Error ? err.message : 'Erro SQLite',
          }
          diagnostics.set(p.id, diag)
          results.push(diag)
        }
        continue
      }

      const url = p.healthUrl || p.baseUrl
      try {
        const { resp, latencyMs } = await fetchWithTimeout(url, p.timeoutMs)
        const diag = {
          providerId: p.id,
          ok: resp.ok,
          status: resp.ok ? 'operacional' : 'indisponivel',
          httpStatus: resp.status,
          latencyMs,
          checkedAt: new Date().toISOString(),
          detail: resp.ok ? `HTTP ${resp.status} em ${latencyMs}ms.` : `HTTP ${resp.status}.`,
        }
        diagnostics.set(p.id, diag)
        results.push(diag)
      } catch (err) {
        const diag = {
          providerId: p.id,
          ok: false,
          status: 'indisponivel',
          latencyMs: err.latencyMs ?? 0,
          checkedAt: new Date().toISOString(),
          detail: err.name === 'AbortError' ? `Timeout após ${p.timeoutMs}ms.` : `Indisponível (${err.cause?.code || err.message}).`,
        }
        diagnostics.set(p.id, diag)
        results.push(diag)
      }
    }

    return results
  }

  const executeQuery = async ({ resource, id = '', q = '', crossValidate = false, forceOffline = false }) => {
    if (!ALLOWED_RESOURCES.has(resource)) {
      return { ok: false, status: 400, error: `Recurso "${resource}" não permitido no gateway.` }
    }

    const activeDataProviders = providers
      .filter((p) => p.enabled && p.kind === 'data-api')
      .sort((a, b) => a.priority - b.priority)

    if (activeDataProviders.length === 0) {
      return { ok: false, status: 503, error: 'Nenhum provedor de dados habilitado no API Control Center.' }
    }

    const cacheKey = `${resource}:${id}:${q}:${crossValidate ? 'xv' : 'std'}:${forceOffline ? 'off' : 'auto'}`
    const cached = cache.get(cacheKey)
    if (cached) {
      const cachedAtMs = cached.gateway?.cachedAt ? Date.parse(cached.gateway.cachedAt) : Date.now()
      const ageSec = Math.max(0, Math.round((Date.now() - cachedAtMs) / 1000))
      return {
        ...cached,
        gateway: {
          ...cached.gateway,
          cacheStatus: 'hit',
          cacheAgeSec: ageSec,
          cacheStats: cache.stats(),
        },
      }
    }

    if (inflight.has(cacheKey)) {
      return inflight.get(cacheKey)
    }

    const workPromise = (async () => {
    const failures = []
    let chosen = null
    let fallbackUsed = false

    for (let idx = 0; idx < activeDataProviders.length; idx += 1) {
      const prov = activeDataProviders[idx]
      if (forceOffline && prov.adapter !== 'kaos-sqlite') {
        failures.push({ providerId: prov.id, reason: 'ignorado (forceOffline)' })
        fallbackUsed = true
        continue
      }

      if (prov.adapter !== 'kaos-sqlite' && isCircuitOpen(prov.id)) {
        failures.push({ providerId: prov.id, reason: 'circuit-breaker aberto (cooldown ativo)' })
        fallbackUsed = true
        continue
      }

      const rate = rateLimiter.consume(prov.id, prov.rateLimitPerMin)
      if (!rate.allowed) {
        failures.push({ providerId: prov.id, reason: `rate-limit excedido (aguarde ${rate.resetInSec}s)` })
        if (idx === activeDataProviders.length - 1) {
          return {
            ok: false,
            status: 429,
            error: `Limite de requisições atingido em ${prov.name}.`,
            failures,
          }
        }
        fallbackUsed = true
        continue
      }

      const maxAttempts = prov.adapter === 'kaos-sqlite' ? 1 : 2
      let lastErr = null
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const res =
            prov.adapter === 'l2api'
              ? await queryL2ApiRemoteAdapter(prov, resource, id, q)
              : prov.adapter === 'l2tools'
                ? await queryL2ToolsPublicAdapter(prov, resource, id, q)
                : queryKaosSqliteAdapter(resource, id, q)

          if (res.payload === null || res.payload === undefined || typeof res.payload !== 'object') {
            throw new Error(`Resposta malformada recebida de ${prov.id}`)
          }
          recordProviderSuccess(prov.id)
          chosen = { provider: prov, ...res }
          if (idx > 0) fallbackUsed = true
          break
        } catch (err) {
          lastErr = err
          const msg = err instanceof Error ? err.message : String(err)
          // Do not retry deterministic 4xx / unsupported resource errors
          if (/HTTP 4\d\d|não exposto|requer id/i.test(msg) || attempt === maxAttempts) {
            break
          }
          await new Promise((r) => setTimeout(r, 150 * attempt))
        }
      }
      if (chosen) break
      if (lastErr) {
        if (prov.adapter !== 'kaos-sqlite' && !/não exposto|requer id/i.test(String(lastErr.message))) {
          recordProviderFailure(prov.id)
        }
        failures.push({
          providerId: prov.id,
          reason: lastErr.name === 'AbortError' ? `timeout (${prov.timeoutMs}ms)` : lastErr.message,
        })
        fallbackUsed = true
      }
    }

    if (!chosen) {
      return { ok: false, status: 502, error: 'Todos os provedores falharam.', failures }
    }

    let crossValidationReport = null
    if (crossValidate && id && chosen.provider.adapter !== 'kaos-sqlite') {
      try {
        const localCheck = queryKaosSqliteAdapter(resource, id, q)
        const remoteName = chosen.payload?.data?.name ?? chosen.payload?.name ?? null
        const localName = localCheck.payload?.name ?? null
        crossValidationReport = {
          comparedWith: 'kaos-local-sqlite',
          nameMatches: Boolean(remoteName && localName && String(remoteName).toLowerCase() === String(localName).toLowerCase()),
          remoteName,
          localName,
        }
      } catch {
        crossValidationReport = { comparedWith: 'kaos-local-sqlite', note: 'Registro ausente na base local para comparação.' }
      }
    }

    const responseObj = {
      ok: true,
      status: 200,
      chronicle: 'Interlude C6',
      resource,
      data: chosen.payload,
      gateway: {
        providerUsed: chosen.provider.id,
        providerName: chosen.provider.name,
        cacheStatus: 'miss',
        cacheAgeSec: 0,
        cachedAt: new Date().toISOString(),
        cacheTtlSec: chosen.provider.cacheTtlSec,
        latencyMs: chosen.latencyMs,
        fallbackUsed,
        failures,
        crossValidation: crossValidationReport,
        cacheStats: cache.stats(),
      },
    }

    cache.set(cacheKey, responseObj, chosen.provider.cacheTtlSec)
    return responseObj
    })()

    inflight.set(cacheKey, workPromise)
    try {
      return await workPromise
    } finally {
      inflight.delete(cacheKey)
    }
  }

  return {
    listProviders,
    updateProviderConfig,
    diagnoseProvider,
    executeQuery,
    clearCache: () => cache.clear(),
    getCacheStats: () => cache.stats(),
    getRateStats: () => rateLimiter.snapshot(),
  }
}
