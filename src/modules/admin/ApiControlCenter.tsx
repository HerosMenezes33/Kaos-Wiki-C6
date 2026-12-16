import { useEffect, useState } from 'react'
import type { AuthSession } from '../../lib/authRbac'

export interface ApiProviderItem {
  id: string
  name: string
  kind: string
  adapter: string
  enabled: boolean
  priority: number
  baseUrl: string
  chronicle: string
  cacheTtlSec: number
  timeoutMs: number
  rateLimitPerMin: number
  license: string
  commercialRights: string
  status: string
  notes: string
  lastDiagnostic?: {
    ok: boolean
    status: string
    latencyMs: number
    checkedAt: string
    detail: string
  } | null
}

interface CacheStats {
  entries: number
  maxEntries: number
  hits: number
  misses: number
  hitRatioPct: number
}

const OFFLINE_FALLBACK_PROVIDERS: ApiProviderItem[] = [
  {
    id: 'l2api-remote',
    name: 'L2API Public REST (Interlude C6 / aCis)',
    kind: 'data-api',
    adapter: 'l2api',
    enabled: true,
    priority: 1,
    baseUrl: 'https://l2api.dev/api/interlude',
    chronicle: 'Interlude C6',
    cacheTtlSec: 600,
    timeoutMs: 3500,
    rateLimitPerMin: 45,
    license: 'MIT (esquema comunitário; dados derivados de aCis)',
    commercialRights: 'authorized-structured-data',
    status: 'configurado',
    notes: 'Fonte API First prioritária; fallback automático para SQLite local.',
  },
  {
    id: 'kaos-local-sqlite',
    name: 'KAOS Atlas Local SQLite (Próprio & Fallback)',
    kind: 'data-api',
    adapter: 'kaos-sqlite',
    enabled: true,
    priority: 2,
    baseUrl: 'local://sqlite/kaos-atlas',
    chronicle: 'Interlude C6',
    cacheTtlSec: 120,
    timeoutMs: 500,
    rateLimitPerMin: 600,
    license: 'Próprio KAOS Atlas',
    commercialRights: 'project-owned-and-verified',
    status: 'operacional',
    notes: 'Dados exclusivos, usuários, validações cruzadas e resiliência offline.',
  },
  {
    id: 'vindication-assets',
    name: 'Vindication Database (Referência Visual Prioritária)',
    kind: 'asset-reference',
    adapter: 'reference-only',
    enabled: false,
    priority: 3,
    baseUrl: 'https://db.vindication.gr/pt/vindicationx4',
    chronicle: 'Interlude C6',
    cacheTtlSec: 3600,
    timeoutMs: 4000,
    rateLimitPerMin: 15,
    license: 'Revisão comercial obrigatória',
    commercialRights: 'commercial-review-required',
    status: 'desativado',
    notes: 'Prioridade #1 para pesquisa de ícones; desativada para carregamento externo automático.',
  },
]

interface ApiControlCenterProps {
  session?: AuthSession
}

export function ApiControlCenter({ session }: ApiControlCenterProps) {
  const [providers, setProviders] = useState<ApiProviderItem[]>(OFFLINE_FALLBACK_PROVIDERS)
  const [cacheStats, setCacheStats] = useState<CacheStats>({ entries: 0, maxEntries: 500, hits: 0, misses: 0, hitRatioPct: 0 })
  const [backendConnected, setBackendConnected] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [testResource, setTestResource] = useState('items')
  const [testId, setTestId] = useState('57')
  const [testOutput, setTestOutput] = useState<string>('')

  const loadGatewayState = async () => {
    try {
      const resp = await fetch('/api/gateway/providers')
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = (await resp.json()) as {
        ok?: boolean
        providers?: ApiProviderItem[]
        cacheStats?: CacheStats
      }
      if (data.ok && Array.isArray(data.providers)) {
        setProviders(data.providers)
        if (data.cacheStats) setCacheStats(data.cacheStats)
        setBackendConnected(true)
      }
    } catch {
      setBackendConnected(false)
    }
  }

  useEffect(() => {
    void loadGatewayState()
  }, [])

  const saveProvider = async (prov: ApiProviderItem) => {
    setBusyId(prov.id)
    setFeedback('')
    try {
      const resp = await fetch('/api/gateway/providers/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: prov.id,
          enabled: prov.enabled,
          priority: prov.priority,
          baseUrl: prov.baseUrl,
          cacheTtlSec: prov.cacheTtlSec,
          timeoutMs: prov.timeoutMs,
          rateLimitPerMin: prov.rateLimitPerMin,
        }),
      })
      const data = (await resp.json()) as { ok?: boolean; providers?: ApiProviderItem[]; error?: string }
      if (!resp.ok || !data.ok) {
        setFeedback(`Não salvo (HTTP ${resp.status}): ${data.error ?? 'Requer sessão Admin autenticada no backend.'}`)
      } else if (data.providers) {
        setProviders(data.providers)
        setFeedback(`Provedor "${prov.name}" atualizado sem reconstruir a aplicação.`)
      }
    } catch {
      setFeedback('Backend indisponível neste modo estático. Inicie server/kaos-server.mjs para salvar alterações.')
    } finally {
      setBusyId(null)
    }
  }

  const runDiagnose = async (providerId?: string) => {
    setBusyId(providerId ?? 'all')
    setFeedback('')
    try {
      const resp = await fetch('/api/gateway/providers/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(providerId ? { providerId } : {}),
      })
      const data = (await resp.json()) as { ok?: boolean; providers?: ApiProviderItem[]; results?: Array<{ providerId: string; status: string; latencyMs: number }> }
      if (resp.ok && data.ok && data.providers) {
        setProviders(data.providers)
        setFeedback(`Diagnóstico concluído (${data.results?.length ?? 0} provedor(es) testado(s)).`)
      } else {
        setFeedback(`Falha ao diagnosticar (HTTP ${resp.status}).`)
      }
    } catch {
      setFeedback('Backend offline: diagnóstico ativo requer server/kaos-server.mjs.')
    } finally {
      setBusyId(null)
    }
  }

  const clearGatewayCache = async () => {
    setFeedback('')
    try {
      const resp = await fetch('/api/gateway/cache/clear', { method: 'POST' })
      const data = (await resp.json()) as { ok?: boolean; clearedEntries?: number; cacheStats?: CacheStats; error?: string }
      if (!resp.ok || !data.ok) {
        setFeedback(`Não foi possível limpar o cache (HTTP ${resp.status}): ${data.error ?? 'Requer sessão Admin.'}`)
      } else {
        if (data.cacheStats) setCacheStats(data.cacheStats)
        setFeedback(`Cache temporário limpo (${data.clearedEntries ?? 0} entrada(s) removida(s)).`)
      }
    } catch {
      setFeedback('Backend indisponível.')
    }
  }

  const runLiveGatewayTest = async (forceOffline: boolean) => {
    setTestOutput('Consultando Gateway API First…')
    try {
      const pathPart = testId.trim() ? `${testResource}/${encodeURIComponent(testId.trim())}` : testResource
      const resp = await fetch(`/api/gateway/interlude/${pathPart}?crossValidate=1${forceOffline ? '&forceOffline=1' : ''}`)
      const data = (await resp.json()) as {
        ok?: boolean
        gateway?: {
          providerUsed?: string
          cacheStatus?: string
          latencyMs?: number
          fallbackUsed?: boolean
          crossValidation?: Record<string, unknown> | null
          cacheStats?: CacheStats
        }
        error?: string
      }
      if (data.gateway?.cacheStats) setCacheStats(data.gateway.cacheStats)
      setTestOutput(
        JSON.stringify(
          {
            httpStatus: resp.status,
            ok: data.ok,
            providerUsed: data.gateway?.providerUsed,
            cacheStatus: data.gateway?.cacheStatus,
            latencyMs: data.gateway?.latencyMs,
            fallbackUsed: data.gateway?.fallbackUsed,
            crossValidation: data.gateway?.crossValidation,
            error: data.error,
          },
          null,
          2,
        ),
      )
    } catch {
      setTestOutput('Backend Gateway indisponível (modo estático offline).')
    }
  }

  const patchLocalField = (id: string, patch: Partial<ApiProviderItem>) => {
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  return (
    <div className="companion-page">
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">KAOS API CONTROL CENTER · ARQUITETURA API FIRST (INTERLUDE C6)</span>
            <h3>Provedores, Prioridades, Cache Temporário, Limites & Diagnósticos</h3>
          </div>
          <div className="filter-pills">
            <span className={`mini-tag ${backendConnected ? 'drop' : 'spoil'}`}>
              {backendConnected ? 'Gateway conectado' : 'Prévia offline'}
            </span>
            <button type="button" className="pill is-active" disabled={busyId !== null} onClick={() => runDiagnose()}>
              {busyId === 'all' ? 'Diagnosticando…' : 'Diagnosticar Todos'}
            </button>
            <button type="button" className="pill" onClick={clearGatewayCache}>
              Limpar Cache ({cacheStats.entries})
            </button>
          </div>
        </div>

        <p className="window-note">
          Política permanente <strong>API First</strong>: prioriza APIs confiáveis e autorizadas via backend centralizado, usando cache TTL temporário e fallback automático para o SQLite local em caso de timeout ou indisponibilidade. Alterações de configuração exigem papel <code>admin</code> validado no backend ({session?.role === 'admin' ? 'sessão admin ativa' : 'somente leitura sem sessão admin'}).
        </p>

        <div className="cp-summary-chips">
          <span>Cache Entradas: {cacheStats.entries}/{cacheStats.maxEntries}</span>
          <span>Cache Hits: {cacheStats.hits}</span>
          <span>Cache Misses: {cacheStats.misses}</span>
          <span>Taxa de Acerto: {cacheStats.hitRatioPct}%</span>
        </div>

        {feedback && <div className="inline-toast" role="status">{feedback}</div>}
      </section>

      <div className="opportunity-list">
        {providers.map((prov) => (
          <article key={prov.id} className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="hit-kind">PRIORIDADE #{prov.priority} · {prov.kind.toUpperCase()}</span>
                <h4>{prov.name}</h4>
                <small>{prov.license} · Direitos: <code>{prov.commercialRights}</code></small>
              </div>
              <div className="filter-pills">
                <button
                  type="button"
                  className={`pill ${prov.enabled ? 'is-active' : ''}`}
                  aria-pressed={prov.enabled}
                  onClick={() => patchLocalField(prov.id, { enabled: !prov.enabled })}
                >
                  {prov.enabled ? 'Habilitado' : 'Desativado'}
                </button>
                <button
                  type="button"
                  className="pill"
                  disabled={busyId !== null}
                  onClick={() => runDiagnose(prov.id)}
                >
                  {busyId === prov.id ? 'Testando…' : 'Testar Disponibilidade'}
                </button>
                <button
                  type="button"
                  className="pill is-active"
                  disabled={busyId !== null}
                  onClick={() => saveProvider(prov)}
                >
                  Salvar Config
                </button>
              </div>
            </div>

            <p className="window-note">{prov.notes}</p>

            <div className="form-grid-2">
              <label className="kaos-field">
                <span>Endpoint Base (Protegido anti-SSRF)</span>
                <input
                  aria-label={`Endpoint de ${prov.name}`}
                  value={prov.baseUrl}
                  onChange={(e) => patchLocalField(prov.id, { baseUrl: e.target.value })}
                />
              </label>
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Prioridade</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    aria-label={`Prioridade de ${prov.name}`}
                    value={prov.priority}
                    onChange={(e) => patchLocalField(prov.id, { priority: Number(e.target.value) || 1 })}
                  />
                </label>
                <label className="kaos-field">
                  <span>Cache TTL (seg)</span>
                  <input
                    type="number"
                    min={0}
                    max={86400}
                    aria-label={`Cache TTL de ${prov.name}`}
                    value={prov.cacheTtlSec}
                    onChange={(e) => patchLocalField(prov.id, { cacheTtlSec: Number(e.target.value) || 0 })}
                  />
                </label>
              </div>
              <label className="kaos-field">
                <span>Timeout (ms)</span>
                <input
                  type="number"
                  min={300}
                  max={15000}
                  aria-label={`Timeout de ${prov.name}`}
                  value={prov.timeoutMs}
                  onChange={(e) => patchLocalField(prov.id, { timeoutMs: Number(e.target.value) || 3500 })}
                />
              </label>
              <label className="kaos-field">
                <span>Rate Limit (req/min)</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  aria-label={`Rate limit de ${prov.name}`}
                  value={prov.rateLimitPerMin}
                  onChange={(e) => patchLocalField(prov.id, { rateLimitPerMin: Number(e.target.value) || 30 })}
                />
              </label>
            </div>

            {prov.lastDiagnostic && (
              <div className="cp-gap-alert" style={{ marginTop: 8 }}>
                <strong>Último diagnóstico ({prov.lastDiagnostic.status}):</strong> {prov.lastDiagnostic.detail} · Latência: {prov.lastDiagnostic.latencyMs}ms
              </div>
            )}
          </article>
        ))}
      </div>

      <section className="l2-window-box">
        <span className="eyebrow">TESTADOR DE ROTEAMENTO API FIRST + VALIDAÇÃO CRUZADA</span>
        <h4>Executar Consulta via Gateway Centralizado</h4>
        <div className="inline-add-bar">
          <select aria-label="Recurso para teste no Gateway" value={testResource} onChange={(e) => setTestResource(e.target.value)}>
            <option value="items">items</option>
            <option value="monsters">monsters</option>
            <option value="npcs">npcs</option>
            <option value="quests">quests</option>
            <option value="armor-sets">armor-sets</option>
            <option value="hennas">hennas</option>
            <option value="locations">locations</option>
            <option value="regions">regions</option>
          </select>
          <input
            aria-label="ID da entidade para teste"
            placeholder="ID opcional (ex: 57)"
            value={testId}
            onChange={(e) => setTestId(e.target.value)}
            style={{ maxWidth: 140 }}
          />
          <button type="button" className="detail-action" onClick={() => runLiveGatewayTest(false)}>
            Consultar API First (+ Validação Cruzada)
          </button>
          <button type="button" className="detail-action ghost" onClick={() => runLiveGatewayTest(true)}>
            Testar Fallback Offline (SQLite)
          </button>
        </div>
        {testOutput && (
          <pre className="l2-window-box" style={{ marginTop: 8, fontSize: 11.5, overflowX: 'auto' }}>
            {testOutput}
          </pre>
        )}
      </section>
    </div>
  )
}
