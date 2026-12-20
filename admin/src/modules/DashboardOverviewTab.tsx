import { AdminEmptyState, AdminKpiCard, AdminStatusBadge } from '../components/AdminUiKit'
import { KaosAdminIcon } from '../components/KaosAdminIcons'
import type { AdminTab } from '../lib/adminI18n'

interface DashboardOverviewTabProps {
  stats: Record<string, number>
  auditLogs: Array<Record<string, unknown>>
  opsSummary: {
    loaded: boolean
    available: boolean
    updatedAt?: string
    operationalCount: number
    degradedCount: number
    offlineCount: number
    totalCount: number
    openIncidents: number
  }
  onNavigate: (tab: AdminTab) => void
}

export function DashboardOverviewTab({
  stats,
  auditLogs,
  opsSummary,
  onNavigate,
}: DashboardOverviewTabProps) {
  const pendingSubmissions = stats.pendingSubmissions ?? 0

  return (
    <div data-testid="admin-dashboard-v2">
      {/* Clickable real KPI strip */}
      <section className="adm-kpi-grid" aria-label="Indicadores operacionais">
        <AdminKpiCard
          label="Moderação Pendente"
          value={pendingSubmissions}
          hint="Contribuições aguardando revisão"
          icon="moderation"
          tone={pendingSubmissions > 0 ? 'warn' : 'ok'}
          onClick={() => onNavigate('moderation')}
        />
        <AdminKpiCard
          label="Publicações no Feed"
          value={stats.publishedPosts ?? 0}
          hint="Ativas no Feed e Portal V2"
          icon="cms"
          tone="accent"
          onClick={() => onNavigate('cms')}
        />
        <AdminKpiCard
          label="Overrides na Wiki"
          value={stats.wikiOverrides ?? 0}
          hint={`${stats.wikiRevisions ?? 0} revisões registradas`}
          icon="wiki"
          onClick={() => onNavigate('wiki')}
        />
        <AdminKpiCard
          label="Sessões Admin Ativas"
          value={stats.activeSessions ?? 0}
          hint="Autenticadas com 2FA TOTP"
          icon="security"
          tone="ok"
          onClick={() => onNavigate('users')}
        />
        <AdminKpiCard
          label="Saúde dos Serviços"
          value={
            opsSummary.available
              ? `${opsSummary.operationalCount}/${opsSummary.totalCount}`
              : 'NOC Pendente'
          }
          hint={
            opsSummary.available
              ? opsSummary.openIncidents > 0
                ? `${opsSummary.openIncidents} incidente(s) ativo(s)`
                : 'Todos os serviços monitorados'
              : 'Aguardando /api/admin/ops/overview'
          }
          icon="monitoring"
          tone={
            !opsSummary.available
              ? 'default'
              : opsSummary.offlineCount > 0
                ? 'danger'
                : opsSummary.degradedCount > 0
                  ? 'warn'
                  : 'ok'
          }
          onClick={() => onNavigate('operations')}
        />
      </section>

      {/* Quick actions */}
      <section className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="automations" size={15} />
            <span>Ações Rápidas</span>
          </h3>
        </div>
        <div className="adm-row">
          <button type="button" className="adm-btn primary" onClick={() => onNavigate('cms')}>
            <KaosAdminIcon name="plus" size={15} />
            <span>Nova Publicação no Feed</span>
          </button>
          <button type="button" className="adm-btn" onClick={() => onNavigate('supporters')}>
            <KaosAdminIcon name="supporters" size={15} />
            <span>Gerenciar Servidores & Banners</span>
          </button>
          <button type="button" className="adm-btn" onClick={() => onNavigate('site')}>
            <KaosAdminIcon name="pages" size={15} />
            <span>Visual Site Manager (Portal V2)</span>
          </button>
          <button type="button" className="adm-btn" onClick={() => onNavigate('operations')}>
            <KaosAdminIcon name="monitoring" size={15} />
            <span>Abrir Live Operations</span>
          </button>
          <button type="button" className="adm-btn" onClick={() => onNavigate('backups')}>
            <KaosAdminIcon name="backups" size={15} />
            <span>Verificar Backups</span>
          </button>
        </div>
      </section>

      <div className="adm-two-col">
        {/* Recent real audit activity */}
        <section className="adm-card">
          <div className="adm-card-head">
            <h3>
              <KaosAdminIcon name="audit" size={15} />
              <span>Atividade Recente (Auditoria Real)</span>
            </h3>
            <button type="button" className="adm-btn sm" onClick={() => onNavigate('audit')}>
              Ver log completo
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <AdminEmptyState icon="audit" title="Nenhuma atividade registrada" />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Horário</th>
                    <th>Ator</th>
                    <th>Ação</th>
                    <th>Alvo</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 8).map((a) => (
                    <tr key={String(a.id)}>
                      <td><small>{String(a.created_at)}</small></td>
                      <td><strong>{String(a.actor_username)}</strong></td>
                      <td><code>{String(a.action)}</code></td>
                      <td>{String(a.target_type || '—')} {String(a.target_id || '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Prioritized real alerts */}
        <section className="adm-card">
          <div className="adm-card-head">
            <h3>
              <KaosAdminIcon name="warning" size={15} />
              <span>Alertas & Pendências Prioritárias</span>
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pendingSubmissions > 0 && (
              <div className="adm-alert warn" style={{ marginBottom: 0 }}>
                <span>
                  <strong>{pendingSubmissions} contribuição(ões)</strong> aguardando moderação.
                </span>
                <button type="button" className="adm-btn sm" onClick={() => onNavigate('moderation')}>
                  Revisar
                </button>
              </div>
            )}

            {opsSummary.available && opsSummary.openIncidents > 0 && (
              <div className="adm-alert error" style={{ marginBottom: 0 }}>
                <span>
                  <strong>{opsSummary.openIncidents} incidente(s)</strong> aberto(s) no Live Operations.
                </span>
                <button type="button" className="adm-btn sm danger" onClick={() => onNavigate('operations')}>
                  Inspecionar
                </button>
              </div>
            )}

            {!opsSummary.available && (
              <div className="adm-alert" style={{ marginBottom: 0 }}>
                <span>
                  <AdminStatusBadge status="unknown" label="NOC Backend" />{' '}
                  Endpoint <code>/api/admin/ops/overview</code> ainda não ativo (em integração pelo backend).
                </span>
              </div>
            )}

            {pendingSubmissions === 0 && opsSummary.available && opsSummary.openIncidents === 0 && (
              <div className="adm-alert ok" style={{ marginBottom: 0 }}>
                <span>Nenhuma pendência crítica ou incidente aberto no momento.</span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
