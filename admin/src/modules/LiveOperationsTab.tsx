import { useCallback, useEffect, useState } from 'react'
import { AdminConfirmDialog, AdminEmptyState, AdminStatusBadge } from '../components/AdminUiKit'
import { KaosAdminIcon } from '../components/KaosAdminIcons'
import { adminApi } from '../lib/adminApi'

export interface OpsServiceStatus {
  service_id: string
  name: string
  category?: string
  environment?: string
  observed_state: string
  desired_state?: string
  checked_at?: string
  last_success_at?: string | null
  latency_ms?: number | null
  stale?: boolean
  source?: string
  reason?: string
  capabilities?: string[]
  provider_url?: string
}

export interface OpsHostMetrics {
  cpuPct?: number | null
  ramUsedMb?: number | null
  ramTotalMb?: number | null
  diskFreeGb?: number | null
  diskTotalGb?: number | null
  uptimeSec?: number | null
  ports?: Array<{ port: number; listening: boolean; label?: string }>
}

export interface OpsIncident {
  id: string | number
  service_id: string
  severity?: string
  status: string
  reason?: string
  opened_at?: string
  closed_at?: string | null
  consecutive_failures?: number
}

export interface OpsOverviewPayload {
  updatedAt?: string
  host?: OpsHostMetrics | null
  services?: OpsServiceStatus[]
  incidents?: OpsIncident[]
}

interface LiveOperationsTabProps {
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

function gaugeTone(pct: number): string {
  if (pct >= 85) return 'is-danger'
  if (pct >= 70) return 'is-warn'
  return ''
}

export function LiveOperationsTab({ onNotice, onError }: LiveOperationsTabProps) {
  const [data, setData] = useState<OpsOverviewPayload | null>(null)
  const [connMode, setConnMode] = useState<'connecting' | 'sse' | 'polling' | 'unavailable'>('connecting')
  const [httpStatus, setHttpStatus] = useState<number | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ serviceId: string; name: string; action: string } | null>(null)

  const fetchSnapshot = useCallback(async () => {
    const res = await adminApi<OpsOverviewPayload>('/api/admin/ops/overview')
    setHttpStatus(res.status)
    if (res.ok) {
      setData({
        updatedAt: res.updatedAt,
        host: res.host ?? null,
        services: Array.isArray(res.services) ? res.services : [],
        incidents: Array.isArray(res.incidents) ? res.incidents : [],
      })
      setConnMode((prev) => (prev === 'sse' ? 'sse' : 'polling'))
    } else if (res.status === 404 || res.status === 501) {
      setConnMode('unavailable')
    }
  }, [])

  useEffect(() => {
    void fetchSnapshot()
    let es: EventSource | null = null
    let pollTimer: number | null = null

    try {
      es = new EventSource('/api/admin/ops/stream', { withCredentials: true })
      es.addEventListener('open', () => setConnMode('sse'))
      es.addEventListener('snapshot', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as OpsOverviewPayload
          setData(payload)
          setConnMode('sse')
        } catch {
          // ignore malformed event
        }
      })
      es.addEventListener('service:update', (ev) => {
        try {
          const updated = JSON.parse((ev as MessageEvent).data) as OpsServiceStatus
          setData((prev) => {
            if (!prev) return prev
            const list = prev.services ?? []
            const exists = list.some((s) => s.service_id === updated.service_id)
            return {
              ...prev,
              updatedAt: new Date().toISOString(),
              services: exists
                ? list.map((s) => (s.service_id === updated.service_id ? updated : s))
                : [...list, updated],
            }
          })
        } catch {
          // ignore
        }
      })
      es.addEventListener('host:update', (ev) => {
        try {
          const host = JSON.parse((ev as MessageEvent).data) as OpsHostMetrics
          setData((prev) => (prev ? { ...prev, host, updatedAt: new Date().toISOString() } : prev))
        } catch {
          // ignore
        }
      })
      es.addEventListener('incident:update', () => {
        void fetchSnapshot()
      })
      es.onerror = () => {
        es?.close()
        es = null
        setConnMode((prev) => (prev === 'unavailable' ? 'unavailable' : 'polling'))
        if (!pollTimer) {
          pollTimer = window.setInterval(() => void fetchSnapshot(), 20000)
        }
      }
    } catch {
      pollTimer = window.setInterval(() => void fetchSnapshot(), 20000)
    }

    return () => {
      es?.close()
      if (pollTimer) window.clearInterval(pollTimer)
    }
  }, [fetchSnapshot])

  const executeAction = async (serviceId: string, action: string) => {
    setBusyAction(`${serviceId}:${action}`)
    const res = await adminApi<{ message?: string }>(`/api/admin/ops/services/${encodeURIComponent(serviceId)}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    })
    setBusyAction(null)
    if (!res.ok) {
      onError(res.error ?? `Falha ao executar ${action} em ${serviceId}.`)
      return
    }
    onNotice(res.message ?? `Ação "${action}" executada em ${serviceId}.`)
    await fetchSnapshot()
  }

  const services = data?.services ?? []
  const incidents = data?.incidents ?? []
  const host = data?.host
  const ramPct =
    host?.ramUsedMb != null && host?.ramTotalMb
      ? Math.round((host.ramUsedMb / host.ramTotalMb) * 100)
      : null
  const diskPct =
    host?.diskFreeGb != null && host?.diskTotalGb
      ? Math.round(((host.diskTotalGb - host.diskFreeGb) / host.diskTotalGb) * 100)
      : null

  return (
    <div data-testid="admin-live-ops-tab">
      <div className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="monitoring" size={15} />
            <span>Estado da Telemetria em Tempo Real</span>
          </h3>
          <div className="adm-row">
            <AdminStatusBadge
              status={
                connMode === 'sse'
                  ? 'operational'
                  : connMode === 'polling'
                    ? 'processing'
                    : connMode === 'unavailable'
                      ? 'unknown'
                      : 'pending'
              }
              label={
                connMode === 'sse'
                  ? 'SSE Tempo Real Ativo'
                  : connMode === 'polling'
                    ? 'Polling Fallback (20s)'
                    : connMode === 'unavailable'
                      ? `Endpoint NOC pendente (HTTP ${httpStatus ?? 404})`
                      : 'Conectando…'
              }
            />
            <button type="button" className="adm-btn sm" onClick={() => void fetchSnapshot()}>
              <KaosAdminIcon name="refresh" size={14} />
              <span>Atualizar agora</span>
            </button>
          </div>
        </div>

        {connMode === 'unavailable' ? (
          <AdminEmptyState
            icon="infrastructure"
            title="Motor NOC Backend aguardando ativação"
            description="O frontend está pronto e inscrito nos contratos /api/admin/ops/overview, /api/admin/ops/stream (SSE) e /api/admin/ops/services/:id/action. Nenhuma métrica simulada é exibida."
          />
        ) : (
          <>
            <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--adm-muted)' }}>
              Última verificação recebida: <strong>{data?.updatedAt || '—'}</strong> · Serviços monitorados:{' '}
              <strong>{services.length}</strong> · Incidentes registrados: <strong>{incidents.length}</strong>
            </p>

            {/* Local host metrics */}
            {host && (
              <div className="adm-kpi-grid" style={{ marginBottom: 18 }}>
                {host.cpuPct != null && (
                  <div className="adm-kpi">
                    <div className="adm-kpi-top"><span>CPU Host Local</span><strong>{Math.round(host.cpuPct)}%</strong></div>
                    <div className="adm-gauge-track">
                      <div className={`adm-gauge-fill ${gaugeTone(host.cpuPct)}`} style={{ width: `${Math.min(100, host.cpuPct)}%` }} />
                    </div>
                  </div>
                )}
                {ramPct != null && (
                  <div className="adm-kpi">
                    <div className="adm-kpi-top"><span>Memória RAM</span><strong>{ramPct}%</strong></div>
                    <div className="adm-gauge-track">
                      <div className={`adm-gauge-fill ${gaugeTone(ramPct)}`} style={{ width: `${Math.min(100, ramPct)}%` }} />
                    </div>
                    <small>{Math.round(host.ramUsedMb ?? 0)} / {Math.round(host.ramTotalMb ?? 0)} MB</small>
                  </div>
                )}
                {diskPct != null && (
                  <div className="adm-kpi">
                    <div className="adm-kpi-top"><span>Disco</span><strong>{diskPct}%</strong></div>
                    <div className="adm-gauge-track">
                      <div className={`adm-gauge-fill ${gaugeTone(diskPct)}`} style={{ width: `${Math.min(100, diskPct)}%` }} />
                    </div>
                    <small>{host.diskFreeGb?.toFixed(1)} GB livres de {host.diskTotalGb?.toFixed(1)} GB</small>
                  </div>
                )}
                {host.uptimeSec != null && (
                  <div className="adm-kpi">
                    <div className="adm-kpi-top"><span>Uptime do Host</span></div>
                    <strong>{Math.floor(host.uptimeSec / 3600)}h {Math.floor((host.uptimeSec % 3600) / 60)}m</strong>
                    <small>Coleta real do servidor local</small>
                  </div>
                )}
              </div>
            )}

            {/* Services grid */}
            <div className="adm-service-grid">
              {services.map((svc) => {
                const caps = svc.capabilities ?? []
                return (
                  <article key={svc.service_id} className={`adm-service-card ${svc.stale ? 'is-stale' : ''}`}>
                    <div className="adm-row" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <strong style={{ fontSize: 14 }}>{svc.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--adm-muted)' }}>
                          <code>{svc.service_id}</code> {svc.environment ? `· ${svc.environment}` : ''}
                        </div>
                      </div>
                      <AdminStatusBadge status={svc.observed_state} />
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--adm-text-secondary)', display: 'grid', gap: 3 }}>
                      <span>Origem: <strong>{svc.source || 'backend'}</strong></span>
                      <span>Latência: <strong>{svc.latency_ms != null ? `${svc.latency_ms} ms` : '—'}</strong></span>
                      <span>Verificado em: <small>{svc.checked_at || '—'}</small></span>
                      {svc.stale && (
                        <span style={{ color: 'var(--adm-warn)', fontWeight: 700 }}>
                          Dados desatualizados (stale)
                        </span>
                      )}
                      {svc.reason && <span style={{ color: 'var(--adm-muted)' }}>{svc.reason}</span>}
                    </div>

                    <div className="adm-row" style={{ marginTop: 'auto', paddingTop: 6 }}>
                      {caps.includes('diagnose') && (
                        <button
                          type="button"
                          className="adm-btn sm"
                          disabled={busyAction !== null}
                          onClick={() => void executeAction(svc.service_id, 'diagnose')}
                        >
                          Diagnosticar
                        </button>
                      )}
                      {caps.includes('restart') && (
                        <button
                          type="button"
                          className="adm-btn sm"
                          disabled={busyAction !== null}
                          onClick={() => setConfirmAction({ serviceId: svc.service_id, name: svc.name, action: 'restart' })}
                        >
                          Reiniciar
                        </button>
                      )}
                      {caps.includes('maintenance') && (
                        <button
                          type="button"
                          className="adm-btn sm"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void executeAction(
                              svc.service_id,
                              svc.observed_state === 'maintenance' ? 'maintenance_off' : 'maintenance_on',
                            )
                          }
                        >
                          {svc.observed_state === 'maintenance' ? 'Sair Manutenção' : 'Manutenção'}
                        </button>
                      )}
                      {svc.provider_url && (
                        <a href={svc.provider_url} target="_blank" rel="noreferrer" className="adm-btn sm">
                          <KaosAdminIcon name="external" size={13} />
                          <span>Provedor</span>
                        </a>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* Incidents Log */}
      <section className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="warning" size={15} />
            <span>Ciclo de Incidentes ({incidents.length})</span>
          </h3>
        </div>
        {incidents.length === 0 ? (
          <AdminEmptyState icon="check" title="Nenhum incidente registrado" description="Incidentes são abertos automaticamente após 3 falhas consecutivas confirmadas." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Serviço</th>
                  <th>Status</th>
                  <th>Falhas</th>
                  <th>Motivo</th>
                  <th>Aberto em</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((inc) => (
                  <tr key={String(inc.id)}>
                    <td><code>#{String(inc.id)}</code></td>
                    <td><strong>{inc.service_id}</strong></td>
                    <td><AdminStatusBadge status={inc.status === 'open' ? 'offline' : 'operational'} label={inc.status} /></td>
                    <td>{inc.consecutive_failures ?? '—'}</td>
                    <td>{inc.reason || '—'}</td>
                    <td><small>{inc.opened_at || '—'}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminConfirmDialog
        open={Boolean(confirmAction)}
        title={`Confirmar ação operacional`}
        message={
          confirmAction
            ? `Deseja executar "${confirmAction.action}" no serviço "${confirmAction.name}" (${confirmAction.serviceId})? Esta operação será auditada.`
            : ''
        }
        confirmLabel="Executar ação"
        danger
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) {
            void executeAction(confirmAction.serviceId, confirmAction.action)
          }
          setConfirmAction(null)
        }}
      />
    </div>
  )
}
