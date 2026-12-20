import { useCallback, useEffect, useState } from 'react'
import { AdminConfirmDialog, AdminEmptyState, AdminStatusBadge } from '../components/AdminUiKit'
import { KaosAdminIcon } from '../components/KaosAdminIcons'
import { adminApi, isSafeLocalMediaPath } from '../lib/adminApi'

interface PortalSiteConfig {
  heroBackgroundUrl: string
  heroVideoUrl: string
  showAdBanners: boolean
  showProgression: boolean
  showPlayerHub: boolean
  showKnowledgeCarousel: boolean
  showFeedNews: boolean
  showCommunity: boolean
  seoTitle: string
  seoDescription: string
}

interface SiteVersionItem {
  id: number
  status: string
  created_at: string
  actor_username?: string
  note?: string
}

const DEFAULT_PORTAL2_CONFIG: PortalSiteConfig = {
  heroBackgroundUrl: '/assets/hero-banners/hero-portal2-c6-4k.webp',
  heroVideoUrl: '/assets/media/kaos-wiki-portal-trailer.mp4',
  showAdBanners: true,
  showProgression: true,
  showPlayerHub: true,
  showKnowledgeCarousel: true,
  showFeedNews: true,
  showCommunity: true,
  seoTitle: 'KAOS Wiki — Lineage II Interlude C6',
  seoDescription: 'Portal oficial, enciclopédia, ferramentas e comunidade de Lineage II Interlude C6.',
}

interface SiteManagerTabProps {
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

export function SiteManagerTab({ onNotice, onError }: SiteManagerTabProps) {
  const [pageKey] = useState('portal-2')
  const [available, setAvailable] = useState(true)
  const [draft, setDraft] = useState<PortalSiteConfig>(DEFAULT_PORTAL2_CONFIG)
  const [versions, setVersions] = useState<SiteVersionItem[]>([])
  const [previewToken, setPreviewToken] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [rollbackId, setRollbackId] = useState<number | null>(null)

  const loadConfig = useCallback(async () => {
    const res = await adminApi<{
      published?: Partial<PortalSiteConfig>
      draft?: Partial<PortalSiteConfig>
      versions?: SiteVersionItem[]
      previewToken?: string
    }>(`/api/admin/site-config/${encodeURIComponent(pageKey)}`)

    if (!res.ok) {
      if (res.status === 404 || res.status === 501) {
        setAvailable(false)
      }
      return
    }
    setAvailable(true)
    const source = res.draft ?? res.published ?? {}
    setDraft({ ...DEFAULT_PORTAL2_CONFIG, ...source })
    setVersions(Array.isArray(res.versions) ? res.versions : [])
    if (res.previewToken) setPreviewToken(res.previewToken)
  }, [pageKey])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSafeLocalMediaPath(draft.heroBackgroundUrl) || !isSafeLocalMediaPath(draft.heroVideoUrl)) {
      onError('Apenas caminhos locais (/assets/..., /uploads/...) são permitidos. URLs externas (http/https) são bloqueadas pela política zero-hotlinks.')
      return
    }
    const res = await adminApi<{ previewToken?: string }>(`/api/admin/site-config/${encodeURIComponent(pageKey)}/draft`, {
      method: 'PUT',
      body: JSON.stringify({ config: draft, note }),
    })
    if (!res.ok) {
      onError(res.error ?? 'Falha ao salvar rascunho.')
      return
    }
    if (res.previewToken) setPreviewToken(res.previewToken)
    onNotice('Rascunho do Portal V2 salvo com sucesso. Use Pré-visualizar antes de publicar.')
    await loadConfig()
  }

  const publishDraft = async () => {
    const res = await adminApi(`/api/admin/site-config/${encodeURIComponent(pageKey)}/publish`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    })
    if (!res.ok) {
      onError(res.error ?? 'Falha ao publicar configuração.')
      return
    }
    setNote('')
    onNotice('Configuração do Portal V2 publicada com snapshot versionado e trilha de auditoria.')
    await loadConfig()
  }

  const executeRollback = async (versionId: number) => {
    const res = await adminApi(`/api/admin/site-config/${encodeURIComponent(pageKey)}/rollback`, {
      method: 'POST',
      body: JSON.stringify({ versionId }),
    })
    if (!res.ok) {
      onError(res.error ?? 'Falha ao reverter versão.')
      return
    }
    onNotice(`Rollback executado para a versão #${versionId}.`)
    await loadConfig()
  }

  const previewUrl = `http://localhost:4173/portal-2${previewToken ? `?preview=${encodeURIComponent(previewToken)}` : ''}`

  return (
    <div data-testid="admin-site-manager-tab">
      {!available && (
        <div className="adm-alert warn">
          <span>
            Endpoint <code>/api/admin/site-config/portal-2</code> aguardando ativação no backend (Codex).
            Os campos abaixo já seguem o contrato validado e serão persistidos assim que o endpoint estiver ativo.
          </span>
        </div>
      )}

      <div className="adm-two-col">
        <section className="adm-card">
          <div className="adm-card-head">
            <h3>
              <KaosAdminIcon name="pages" size={15} />
              <span>Configuração Estruturada — Portal V2</span>
            </h3>
            <div className="adm-row">
              <a href={previewUrl} target="_blank" rel="noreferrer" className="adm-btn sm">
                <KaosAdminIcon name="external" size={14} />
                <span>Pré-visualizar</span>
              </a>
            </div>
          </div>

          <form onSubmit={saveDraft}>
            <div className="adm-form-section">
              <h4 className="adm-form-section-title">Mídia Principal (Somente Assets Locais)</h4>
              <div className="adm-form-grid">
                <label>
                  Background Panorâmico (3840×1280 WebP)
                  <input
                    value={draft.heroBackgroundUrl}
                    onChange={(e) => setDraft({ ...draft, heroBackgroundUrl: e.target.value })}
                    placeholder="/assets/hero-banners/hero-portal2-c6-4k.webp"
                  />
                </label>
                <label>
                  Vídeo Principal (MP4 Local)
                  <input
                    value={draft.heroVideoUrl}
                    onChange={(e) => setDraft({ ...draft, heroVideoUrl: e.target.value })}
                    placeholder="/assets/media/kaos-wiki-portal-trailer.mp4"
                  />
                </label>
              </div>
            </div>

            <div className="adm-form-section">
              <h4 className="adm-form-section-title">Visibilidade das Seções do Portal V2</h4>
              <div className="adm-check-row">
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showAdBanners} onChange={(e) => setDraft({ ...draft, showAdBanners: e.target.checked })} />
                  Banners Publicitários (468×90)
                </label>
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showProgression} onChange={(e) => setDraft({ ...draft, showProgression: e.target.checked })} />
                  Jornada do Aventureiro
                </label>
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showPlayerHub} onChange={(e) => setDraft({ ...draft, showPlayerHub: e.target.checked })} />
                  Central do Jogador
                </label>
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showKnowledgeCarousel} onChange={(e) => setDraft({ ...draft, showKnowledgeCarousel: e.target.checked })} />
                  Conhecimento de Aden
                </label>
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showFeedNews} onChange={(e) => setDraft({ ...draft, showFeedNews: e.target.checked })} />
                  Novidades do Portal (Feed)
                </label>
                <label className="adm-check-label">
                  <input type="checkbox" checked={draft.showCommunity} onChange={(e) => setDraft({ ...draft, showCommunity: e.target.checked })} />
                  Comunidade de Aden
                </label>
              </div>
            </div>

            <div className="adm-form-section">
              <h4 className="adm-form-section-title">SEO & Nota da Revisão</h4>
              <div className="adm-form-grid">
                <label>
                  Título SEO
                  <input value={draft.seoTitle} onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })} />
                </label>
                <label>
                  Nota de Alteração (Auditoria)
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex: Ajuste de visibilidade ou troca de banner" />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Descrição SEO
                  <textarea rows={2} value={draft.seoDescription} onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })} />
                </label>
              </div>
            </div>

            <div className="adm-row">
              <button type="submit" className="adm-btn" disabled={!available}>
                Salvar Rascunho
              </button>
              <button
                type="button"
                className="adm-btn primary"
                disabled={!available}
                onClick={() => setConfirmPublish(true)}
              >
                Publicar no Portal V2
              </button>
            </div>
          </form>
        </section>

        <section className="adm-card">
          <div className="adm-card-head">
            <h3>
              <KaosAdminIcon name="rollback" size={15} />
              <span>Histórico de Versões & Rollback ({versions.length})</span>
            </h3>
          </div>
          {versions.length === 0 ? (
            <AdminEmptyState
              icon="rollback"
              title="Nenhuma versão publicada ainda"
              description="Ao publicar alterações estruturadas, cada snapshot fica disponível aqui para rollback imediato."
            />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Ver.</th>
                    <th>Status</th>
                    <th>Autor & Nota</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={v.id}>
                      <td><code>#{v.id}</code></td>
                      <td><AdminStatusBadge status={v.status} /></td>
                      <td>
                        <strong>{v.actor_username || 'admin'}</strong>
                        <div><small>{v.note || v.created_at}</small></div>
                      </td>
                      <td>
                        <button type="button" className="adm-btn sm" onClick={() => setRollbackId(v.id)}>
                          Reverter
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="adm-card" data-testid="admin-brand-identity-panel">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="media" size={15} />
            <span>KAOS Brand Identity V1.0 — Logo Oficial &amp; Marcas-d&apos;água</span>
          </h3>
          <a href="/assets/brand/kaos-wiki/brand-manifest.json" target="_blank" rel="noreferrer" className="adm-btn sm">
            <KaosAdminIcon name="external" size={13} />
            <span>brand-manifest.json</span>
          </a>
        </div>
        <div className="adm-kpi-grid" style={{ marginBottom: 0 }}>
          {[
            { label: 'Logo Oficial (Master)', src: '/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp' },
            { label: 'Watermark Dourada', src: '/assets/brand/kaos-wiki/watermarks/wm-gold.webp' },
            { label: 'Watermark Translúcida', src: '/assets/brand/kaos-wiki/watermarks/wm-translucent.webp' },
            { label: 'Watermark Clara', src: '/assets/brand/kaos-wiki/watermarks/wm-mono-light.webp' },
            { label: 'Watermark Escura', src: '/assets/brand/kaos-wiki/watermarks/wm-mono-dark.webp' },
            { label: 'Watermark Horizontal', src: '/assets/brand/kaos-wiki/watermarks/wm-horizontal.webp' },
          ].map((asset) => (
            <div key={asset.label} className="adm-kpi" style={{ alignItems: 'center', textAlign: 'center' }}>
              <img src={asset.src} alt={asset.label} style={{ height: 48, maxWidth: '100%', objectFit: 'contain' }} />
              <small>{asset.label}</small>
            </div>
          ))}
        </div>
      </section>

      <AdminConfirmDialog
        open={confirmPublish}
        title="Publicar alterações no Portal V2"
        message="Confirma a publicação do rascunho atual no Portal V2? Uma versão anterior será mantida para rollback imediato."
        confirmLabel="Publicar agora"
        onCancel={() => setConfirmPublish(false)}
        onConfirm={() => {
          setConfirmPublish(false)
          void publishDraft()
        }}
      />

      <AdminConfirmDialog
        open={rollbackId !== null}
        title={`Reverter Portal V2 para versão #${rollbackId}`}
        message="Esta ação restaurará a configuração visual selecionada e registrará o rollback na auditoria."
        confirmLabel="Executar Rollback"
        danger
        onCancel={() => setRollbackId(null)}
        onConfirm={() => {
          if (rollbackId !== null) void executeRollback(rollbackId)
          setRollbackId(null)
        }}
      />
    </div>
  )
}
