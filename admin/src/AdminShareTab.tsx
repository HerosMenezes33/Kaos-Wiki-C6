import { useCallback, useEffect, useState } from 'react'
import { AdminConfirmDialog, AdminEmptyState, AdminKpiCard, AdminStatusBadge } from './components/AdminUiKit'
import { KaosAdminIcon } from './components/KaosAdminIcons'
import { adminApi } from './lib/adminApi'

interface ShareOverview {
  policy: {
    enabled: boolean
    allowPublicSnapshots: boolean
    allowInteractiveEmbeds: boolean
    maxStateBytes: number
    cardCacheTtlSec: number
  }
  stats: {
    total: number
    active: number
    revoked: number
    totalViews: number
    totalEmbedViews: number
    cachedFiles: number
  }
  recent: Array<{
    share_id: string
    entity_type: string
    mode: string
    visibility: string
    locale: string
    title: string
    views_count: number
    embed_views_count: number
    revoked_at: string | null
    created_at: string
  }>
}

export function AdminShareTab() {
  const [data, setData] = useState<ShareOverview | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [confirmClearCache, setConfirmClearCache] = useState(false)
  const [revokeId, setRevokeId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await adminApi<ShareOverview>('/api/admin/share/overview')
    if (res.ok) {
      setData(res)
    } else {
      setStatusMsg(res.error ?? 'Falha ao carregar estatísticas de Share & Embed.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleRevoke = async (shareId: string) => {
    const res = await adminApi('/api/admin/share/revoke', {
      method: 'POST',
      body: JSON.stringify({ shareId }),
    })
    if (res.ok) {
      setStatusMsg(`Compartilhamento ${shareId} revogado e cache invalidado.`)
      await load()
    }
  }

  const handleClearCache = async () => {
    const res = await adminApi('/api/admin/share/cache/clear', { method: 'POST' })
    if (res.ok) {
      setStatusMsg('Cache de cards PNG/WebP/SVG limpo com sucesso.')
      await load()
    }
  }

  const togglePolicy = async (key: 'enabled' | 'allowPublicSnapshots' | 'allowInteractiveEmbeds') => {
    if (!data) return
    const nextVal = !data.policy[key]
    const res = await adminApi('/api/admin/share/config', {
      method: 'POST',
      body: JSON.stringify({ [key]: nextVal }),
    })
    if (res.ok) {
      setStatusMsg(`Política ${key} atualizada para ${String(nextVal)}.`)
      await load()
    }
  }

  return (
    <section className="adm-card" data-testid="admin-share-tab">
      <div className="adm-card-head">
        <h3>
          <KaosAdminIcon name="share" size={15} />
          <span>Share &amp; Embed Engine — Controle, Cache e Revogação</span>
        </h3>
        <button type="button" className="adm-btn sm" onClick={() => setConfirmClearCache(true)}>
          Limpar Cache de Cards
        </button>
      </div>

      {statusMsg && <div className="adm-alert ok">{statusMsg}</div>}

      {!data ? (
        <AdminEmptyState icon="share" title="Carregando métricas do Share & Embed…" />
      ) : (
        <>
          <div className="adm-kpi-grid">
            <AdminKpiCard label="Total Snapshots" value={data.stats.total} icon="share" />
            <AdminKpiCard label="Ativos" value={data.stats.active} icon="check" tone="ok" />
            <AdminKpiCard label="Revogados" value={data.stats.revoked} icon="error" tone="danger" />
            <AdminKpiCard label="Views Agregadas" value={data.stats.totalViews} icon="monitoring" tone="accent" />
            <AdminKpiCard label="Embed Views" value={data.stats.totalEmbedViews} icon="pages" />
            <AdminKpiCard label="Cards em Cache" value={data.stats.cachedFiles} icon="database" />
          </div>

          <div className="adm-row" style={{ marginBottom: 16 }}>
            <button type="button" className={`adm-btn sm ${data.policy.enabled ? 'ok' : ''}`} onClick={() => void togglePolicy('enabled')}>
              Motor Ativo: {data.policy.enabled ? 'SIM' : 'NÃO'}
            </button>
            <button type="button" className={`adm-btn sm ${data.policy.allowPublicSnapshots ? 'ok' : ''}`} onClick={() => void togglePolicy('allowPublicSnapshots')}>
              Snapshots Públicos: {data.policy.allowPublicSnapshots ? 'SIM' : 'NÃO'}
            </button>
            <button type="button" className={`adm-btn sm ${data.policy.allowInteractiveEmbeds ? 'ok' : ''}`} onClick={() => void togglePolicy('allowInteractiveEmbeds')}>
              Embeds Interativos: {data.policy.allowInteractiveEmbeds ? 'SIM' : 'NÃO'}
            </button>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr><th>ID</th><th>Tipo</th><th>Modo</th><th>Título</th><th>Views</th><th>Status</th><th>Ação</th></tr>
              </thead>
              <tbody>
                {data.recent.map((row) => (
                  <tr key={row.share_id}>
                    <td><code>{row.share_id}</code></td>
                    <td>{row.entity_type}</td>
                    <td>{row.mode}</td>
                    <td>{row.title}</td>
                    <td>{row.views_count} / {row.embed_views_count}</td>
                    <td><AdminStatusBadge status={row.revoked_at ? 'rejected' : 'approved'} label={row.revoked_at ? 'Revogado' : 'Ativo'} /></td>
                    <td>
                      {!row.revoked_at && (
                        <button type="button" className="adm-btn sm danger" onClick={() => setRevokeId(row.share_id)}>
                          Revogar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <AdminConfirmDialog
        open={confirmClearCache}
        title="Limpar cache de cards sociais"
        message="Todos os cards PNG/WebP/SVG renderizados em cache serão removidos e regenerados sob demanda."
        confirmLabel="Limpar Cache"
        onCancel={() => setConfirmClearCache(false)}
        onConfirm={() => {
          setConfirmClearCache(false)
          void handleClearCache()
        }}
      />

      <AdminConfirmDialog
        open={revokeId !== null}
        title={`Revogar snapshot ${revokeId}`}
        message="O link compartilhado e o embed deixarão de exibir este snapshot imediatamente."
        confirmLabel="Revogar"
        danger
        onCancel={() => setRevokeId(null)}
        onConfirm={() => {
          if (revokeId) void handleRevoke(revokeId)
          setRevokeId(null)
        }}
      />
    </section>
  )
}
