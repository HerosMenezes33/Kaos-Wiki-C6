import { useCallback, useEffect, useState } from 'react'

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

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/share/overview')
      const j = await r.json()
      if (r.ok && j?.ok) setData(j)
    } catch {
      setStatusMsg('Falha ao carregar estatísticas de Share & Embed.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleRevoke = async (shareId: string) => {
    const r = await fetch('/api/admin/share/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareId }),
    })
    if (r.ok) {
      setStatusMsg(`Compartilhamento ${shareId} revogado e cache invalidado.`)
      void load()
    }
  }

  const handleClearCache = async () => {
    const r = await fetch('/api/admin/share/cache/clear', { method: 'POST' })
    if (r.ok) {
      setStatusMsg('Cache de cards PNG/WebP/SVG limpo com sucesso.')
      void load()
    }
  }

  const togglePolicy = async (key: 'enabled' | 'allowPublicSnapshots' | 'allowInteractiveEmbeds') => {
    if (!data) return
    const nextVal = !data.policy[key]
    const r = await fetch('/api/admin/share/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: nextVal }),
    })
    if (r.ok) {
      setStatusMsg(`Política ${key} atualizada para ${String(nextVal)}.`)
      void load()
    }
  }

  return (
    <section className="adm-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h3>Share &amp; Embed Engine — Controle, Cache e Revogação</h3>
        <button type="button" className="adm-btn" onClick={handleClearCache}>
          Limpar Cache de Cards
        </button>
      </div>
      {statusMsg && <p style={{ color: '#4ade80', fontSize: 13 }}>{statusMsg}</p>}
      {data && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, margin: '12px 0' }}>
            <div className="adm-stat"><small>Total Snapshots</small><strong>{data.stats.total}</strong></div>
            <div className="adm-stat"><small>Ativos</small><strong>{data.stats.active}</strong></div>
            <div className="adm-stat"><small>Revogados</small><strong>{data.stats.revoked}</strong></div>
            <div className="adm-stat"><small>Views Agregadas</small><strong>{data.stats.totalViews}</strong></div>
            <div className="adm-stat"><small>Embed Views</small><strong>{data.stats.totalEmbedViews}</strong></div>
            <div className="adm-stat"><small>Cards em Cache</small><strong>{data.stats.cachedFiles}</strong></div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <button type="button" className="adm-btn" onClick={() => togglePolicy('enabled')}>
              Motor Ativo: {data.policy.enabled ? 'SIM' : 'NÃO'}
            </button>
            <button type="button" className="adm-btn" onClick={() => togglePolicy('allowPublicSnapshots')}>
              Snapshots Públicos: {data.policy.allowPublicSnapshots ? 'SIM' : 'NÃO'}
            </button>
            <button type="button" className="adm-btn" onClick={() => togglePolicy('allowInteractiveEmbeds')}>
              Embeds Interativos: {data.policy.allowInteractiveEmbeds ? 'SIM' : 'NÃO'}
            </button>
          </div>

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
                  <td>{row.revoked_at ? 'Revogado' : 'Ativo'}</td>
                  <td>
                    {!row.revoked_at && (
                      <button type="button" className="adm-btn danger" onClick={() => handleRevoke(row.share_id)}>
                        Revogar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
