import { useCallback, useEffect, useState } from 'react'
import { AdminConfirmDialog, AdminDragDropUpload, AdminEmptyState, AdminStatusBadge } from './components/AdminUiKit'
import { KaosAdminIcon } from './components/KaosAdminIcons'
import { adminApi, fileToDataUrl } from './lib/adminApi'

type SubTab = 'servers' | 'clans' | 'banners'

interface AdminSupportersTabProps {
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

export function AdminSupportersTab({ onNotice, onError }: AdminSupportersTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('servers')
  const [servers, setServers] = useState<Array<Record<string, unknown>>>([])
  const [clans, setClans] = useState<Array<Record<string, unknown>>>([])
  const [banners, setBanners] = useState<Array<Record<string, unknown>>>([])
  const [uploading, setUploading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: SubTab; id: number; name: string } | null>(null)

  // Server form
  const [srvName, setSrvName] = useState('')
  const [srvChronicle, setSrvChronicle] = useState('Interlude C6')
  const [srvRates, setSrvRates] = useState('x10 · Retail')
  const [srvRateXp, setSrvRateXp] = useState('')
  const [srvRateSp, setSrvRateSp] = useState('')
  const [srvRateAdena, setSrvRateAdena] = useState('')
  const [srvRateDrop, setSrvRateDrop] = useState('')
  const [srvType, setSrvType] = useState('Mid-Rate')
  const [srvRegion, setSrvRegion] = useState('')
  const [srvLangs, setSrvLangs] = useState('pt,en')
  const [srvLaunch, setSrvLaunch] = useState('')
  const [srvLaunchIso, setSrvLaunchIso] = useState('')
  const [srvStatusLabel, setSrvStatusLabel] = useState('')
  const [srvDesc, setSrvDesc] = useState('')
  const [srvFeatures, setSrvFeatures] = useState('')
  const [srvLogo, setSrvLogo] = useState('')
  const [srvBanner, setSrvBanner] = useState('')
  const [srvWebsite, setSrvWebsite] = useState('')
  const [srvDiscord, setSrvDiscord] = useState('')
  const [srvFeatured, setSrvFeatured] = useState(false)
  const [srvSponsored, setSrvSponsored] = useState(false)
  const [srvCommentsEnabled, setSrvCommentsEnabled] = useState(true)

  // Clan / CP form
  const [clanName, setClanName] = useState('')
  const [clanTag, setClanTag] = useState('')
  const [clanServer, setClanServer] = useState('')
  const [clanLeader, setClanLeader] = useState('')
  const [clanDesc, setClanDesc] = useState('')
  const [clanBanner, setClanBanner] = useState('')
  const [clanCrest, setClanCrest] = useState('')
  const [clanAllyCrest, setClanAllyCrest] = useState('')
  const [clanRecruit, setClanRecruit] = useState<'open' | 'selective' | 'closed'>('open')
  const [clanRecruitType, setClanRecruitType] = useState<'clan' | 'cp'>('clan')
  const [clanClasses, setClanClasses] = useState('')
  const [clanLangs, setClanLangs] = useState('pt')
  const [clanSchedule, setClanSchedule] = useState('')
  const [clanReqs, setClanReqs] = useState('')
  const [clanContact, setClanContact] = useState('')
  const [clanDiscord, setClanDiscord] = useState('')

  // Banner form
  const [banTitle, setBanTitle] = useState('')
  const [banAdv, setBanAdv] = useState('')
  const [banPlacement, setBanPlacement] = useState('portal2_ad_top')
  const [banFormat, setBanFormat] = useState('468x90')
  const [banImage, setBanImage] = useState('')
  const [banTarget, setBanTarget] = useState('')
  const [banPages, setBanPages] = useState('*')
  const [banPriority, setBanPriority] = useState('100')

  const reload = useCallback(async () => {
    const res = await adminApi<{
      servers: Array<Record<string, unknown>>
      clans: Array<Record<string, unknown>>
      banners: Array<Record<string, unknown>>
    }>('/api/admin/supporters')
    if (res.ok) {
      setServers(res.servers || [])
      setClans(res.clans || [])
      setBanners(res.banners || [])
    } else if (res.error) {
      onError(res.error)
    }
  }, [onError])

  useEffect(() => {
    void reload()
  }, [reload])

  const uploadImage = async (file: File, kind: string, onUrl: (u: string) => void) => {
    setUploading(true)
    onError('')
    try {
      const dataUrl = await fileToDataUrl(file)
      const res = await adminApi<{ url: string }>('/api/admin/supporters/upload', {
        method: 'POST',
        body: JSON.stringify({ kind, dataUrl }),
      })
      if (!res.ok || !res.url) {
        onError(res.error || 'Falha ao enviar imagem.')
      } else {
        onUrl(res.url)
        onNotice(`Imagem validada e salva em ${res.url}`)
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro no upload.')
    } finally {
      setUploading(false)
    }
  }

  const createServer = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await adminApi('/api/admin/supporters/servers', {
      method: 'POST',
      body: JSON.stringify({
        name: srvName,
        chronicle: srvChronicle,
        rates: srvRates,
        rateXp: srvRateXp,
        rateSp: srvRateSp,
        rateAdena: srvRateAdena,
        rateDrop: srvRateDrop,
        serverType: srvType,
        region: srvRegion,
        languages: srvLangs,
        launchDate: srvLaunch,
        launchAtIso: srvLaunchIso,
        statusLabel: srvStatusLabel,
        description: srvDesc,
        features: srvFeatures,
        logoUrl: srvLogo,
        bannerUrl: srvBanner,
        websiteUrl: srvWebsite,
        discordUrl: srvDiscord,
        featured: srvFeatured,
        sponsored: srvSponsored,
        commentsEnabled: srvCommentsEnabled,
        active: true,
      }),
    })
    if (!res.ok) return onError(res.error || 'Erro ao cadastrar servidor.')
    setSrvName('')
    setSrvDesc('')
    setSrvFeatures('')
    setSrvLogo('')
    setSrvBanner('')
    setSrvWebsite('')
    setSrvDiscord('')
    onNotice('Servidor parceiro publicado com sucesso.')
    await reload()
  }

  const createClan = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await adminApi('/api/admin/supporters/clans', {
      method: 'POST',
      body: JSON.stringify({
        name: clanName,
        tag: clanTag,
        serverName: clanServer,
        leaderName: clanLeader,
        description: clanDesc,
        bannerUrl: clanBanner,
        crestUrl: clanCrest,
        allyCrestUrl: clanAllyCrest,
        recruitmentStatus: clanRecruit,
        recruitmentType: clanRecruitType,
        classesNeeded: clanClasses,
        languages: clanLangs,
        playSchedule: clanSchedule,
        requirements: clanReqs,
        contactAuthorized: clanContact,
        discordUrl: clanDiscord,
        active: true,
      }),
    })
    if (!res.ok) return onError(res.error || 'Erro ao cadastrar clã.')
    setClanName('')
    setClanTag('')
    setClanDesc('')
    setClanBanner('')
    setClanCrest('')
    setClanAllyCrest('')
    setClanClasses('')
    onNotice('Clã adicionado ao Hall of Clans.')
    await reload()
  }

  const createBanner = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await adminApi('/api/admin/supporters/banners', {
      method: 'POST',
      body: JSON.stringify({
        title: banTitle,
        advertiser: banAdv || banTitle,
        placement: banPlacement,
        format: banFormat,
        imageUrl: banImage,
        targetUrl: banTarget,
        allowedPages: banPages,
        priority: Number(banPriority) || 100,
        active: true,
      }),
    })
    if (!res.ok) return onError(res.error || 'Erro ao cadastrar banner.')
    setBanTitle('')
    setBanAdv('')
    setBanImage('')
    setBanTarget('')
    onNotice('Banner patrocinado publicado com sucesso.')
    await reload()
  }

  const toggleItem = async (kind: SubTab, id: number, active: boolean) => {
    const res = await adminApi(`/api/admin/supporters/${kind}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !active }),
    })
    if (!res.ok) return onError(res.error || 'Falha ao atualizar status.')
    onNotice(!active ? 'Item ativado no site público.' : 'Item desativado no site público.')
    await reload()
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const res = await adminApi(`/api/admin/supporters/${deleteTarget.kind}/${deleteTarget.id}`, {
      method: 'DELETE',
    })
    setDeleteTarget(null)
    if (!res.ok) return onError(res.error || 'Falha ao excluir.')
    onNotice('Registro removido com auditoria registrada.')
    await reload()
  }

  return (
    <div className="adm-supporters-wrap" data-testid="admin-supporters-panel">
      <div className="adm-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={subTab === 'servers'} className={`adm-btn ${subTab === 'servers' ? 'primary' : ''}`} onClick={() => setSubTab('servers')}>
          <KaosAdminIcon name="supporters" size={15} />
          <span>Servidores Parceiros ({servers.length})</span>
        </button>
        <button type="button" role="tab" aria-selected={subTab === 'clans'} className={`adm-btn ${subTab === 'clans' ? 'primary' : ''}`} onClick={() => setSubTab('clans')}>
          <KaosAdminIcon name="clans" size={15} />
          <span>Hall of Clans & CPs ({clans.length})</span>
        </button>
        <button type="button" role="tab" aria-selected={subTab === 'banners'} className={`adm-btn ${subTab === 'banners' ? 'primary' : ''}`} onClick={() => setSubTab('banners')}>
          <KaosAdminIcon name="advertising" size={15} />
          <span>Banners Publicitários ({banners.length})</span>
        </button>
      </div>

      {subTab === 'servers' && (
        <>
          <div className="adm-two-col">
            <section className="adm-card">
              <h3>Novo Servidor Parceiro</h3>
              <form onSubmit={createServer}>
                <div className="adm-form-section">
                  <h4 className="adm-form-section-title">1. Identificação & Crônica</h4>
                  <div className="adm-form-grid">
                    <label>
                      Nome do Servidor *
                      <input required value={srvName} onChange={(e) => setSrvName(e.target.value)} placeholder="Ex: L2 Aden Interlude" />
                    </label>
                    <label>
                      Crônica
                      <input value={srvChronicle} onChange={(e) => setSrvChronicle(e.target.value)} />
                    </label>
                    <label>
                      Modalidade
                      <input value={srvType} onChange={(e) => setSrvType(e.target.value)} placeholder="Low Rate / Mid-Rate / Craft-PvP" />
                    </label>
                    <label>
                      Rates (Resumo)
                      <input value={srvRates} onChange={(e) => setSrvRates(e.target.value)} placeholder="x10 · Mid-Rate" />
                    </label>
                  </div>
                </div>

                <div className="adm-form-section">
                  <h4 className="adm-form-section-title">2. Rates Detalhados C6</h4>
                  <div className="adm-form-grid">
                    <label>Rate XP<input value={srvRateXp} onChange={(e) => setSrvRateXp(e.target.value)} placeholder="x10" /></label>
                    <label>Rate SP<input value={srvRateSp} onChange={(e) => setSrvRateSp(e.target.value)} placeholder="x10" /></label>
                    <label>Rate Adena<input value={srvRateAdena} onChange={(e) => setSrvRateAdena(e.target.value)} placeholder="x7" /></label>
                    <label>Rate Drop<input value={srvRateDrop} onChange={(e) => setSrvRateDrop(e.target.value)} placeholder="x5" /></label>
                  </div>
                </div>

                <div className="adm-form-section">
                  <h4 className="adm-form-section-title">3. Região, Idiomas & Inauguração</h4>
                  <div className="adm-form-grid">
                    <label>Região<input value={srvRegion} onChange={(e) => setSrvRegion(e.target.value)} placeholder="BR / SA, EU, NA, Global" /></label>
                    <label>Idiomas<input value={srvLangs} onChange={(e) => setSrvLangs(e.target.value)} placeholder="pt,en,es,ru" /></label>
                    <label>Data de Inauguração<input value={srvLaunch} onChange={(e) => setSrvLaunch(e.target.value)} placeholder="2026-12-20" /></label>
                    <label>Inauguração ISO (Countdown)<input value={srvLaunchIso} onChange={(e) => setSrvLaunchIso(e.target.value)} placeholder="2026-12-20T21:00:00Z" /></label>
                    <label>Status Verificável<input value={srvStatusLabel} onChange={(e) => setSrvStatusLabel(e.target.value)} placeholder="Aberto / Em breve / OBT" /></label>
                  </div>
                </div>

                <div className="adm-form-section">
                  <h4 className="adm-form-section-title">4. Links Oficiais & Mídia</h4>
                  <div className="adm-form-grid" style={{ marginBottom: 14 }}>
                    <label>Site Oficial (https://)<input value={srvWebsite} onChange={(e) => setSrvWebsite(e.target.value)} placeholder="https://..." /></label>
                    <label>Discord (https://)<input value={srvDiscord} onChange={(e) => setSrvDiscord(e.target.value)} placeholder="https://discord.gg/..." /></label>
                  </div>
                  <div className="adm-form-grid">
                    <AdminDragDropUpload
                      label="Logo do Servidor"
                      value={srvLogo}
                      onChangeUrl={setSrvLogo}
                      onFileSelected={(f) => void uploadImage(f, 'server-logo', setSrvLogo)}
                      disabled={uploading}
                    />
                    <AdminDragDropUpload
                      label="Banner Horizontal"
                      value={srvBanner}
                      onChangeUrl={setSrvBanner}
                      onFileSelected={(f) => void uploadImage(f, 'server-banner', setSrvBanner)}
                      disabled={uploading}
                    />
                  </div>
                </div>

                <div className="adm-form-section">
                  <h4 className="adm-form-section-title">5. Descrição & Publicação</h4>
                  <div className="adm-field">
                    <label>Diferenciais (separados por vírgula)</label>
                    <input value={srvFeatures} onChange={(e) => setSrvFeatures(e.target.value)} placeholder="Sem Wipe, Subclass Retail, Buffer 1h, Anti-Bot" />
                  </div>
                  <div className="adm-field">
                    <label>Descrição curta</label>
                    <textarea rows={2} value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} />
                  </div>
                  <div className="adm-check-row">
                    <label className="adm-check-label">
                      <input type="checkbox" checked={srvFeatured} onChange={(e) => setSrvFeatured(e.target.checked)} />
                      Destacar no carrossel
                    </label>
                    <label className="adm-check-label">
                      <input type="checkbox" checked={srvSponsored} onChange={(e) => setSrvSponsored(e.target.checked)} />
                      Identificar como Patrocinado
                    </label>
                    <label className="adm-check-label">
                      <input type="checkbox" checked={srvCommentsEnabled} onChange={(e) => setSrvCommentsEnabled(e.target.checked)} />
                      Habilitar comentários
                    </label>
                  </div>
                </div>

                <button type="submit" className="adm-btn primary">
                  <KaosAdminIcon name="plus" size={15} />
                  <span>Publicar Servidor Parceiro</span>
                </button>
              </form>
            </section>

            {/* Live Card Preview */}
            <aside className="adm-card">
              <h3>Pré-visualização ao Vivo do Card</h3>
              <div className="adm-preview-card">
                <div
                  className="adm-preview-banner"
                  style={srvBanner ? { backgroundImage: `url(${srvBanner})` } : undefined}
                />
                <div className="adm-preview-body">
                  <div className="adm-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <div className="adm-row">
                      {srvLogo && (
                        <img
                          src={srvLogo}
                          alt="Logo preview"
                          style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', border: '1px solid rgba(217,182,107,0.5)' }}
                        />
                      )}
                      <div>
                        <strong style={{ fontSize: 15, display: 'block' }}>{srvName || 'Nome do Servidor'}</strong>
                        <small style={{ color: '#9cb2ce' }}>{srvChronicle} · {srvRates}</small>
                      </div>
                    </div>
                    {srvSponsored && <AdminStatusBadge status="pending" label="Patrocinado" />}
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#c8d6ea' }}>
                    {srvDesc || 'A descrição curta do servidor aparecerá aqui no diretório oficial /servers.'}
                  </p>
                  <div className="adm-row" style={{ gap: 6 }}>
                    {srvType && <AdminStatusBadge status="processing" label={srvType} />}
                    {srvRegion && <AdminStatusBadge status="unknown" label={srvRegion} />}
                    {srvLaunch && <AdminStatusBadge status="operational" label={srvLaunch} />}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          <section className="adm-card">
            <h3>Servidores Cadastrados ({servers.length})</h3>
            {servers.length === 0 ? (
              <AdminEmptyState icon="supporters" title="Nenhum servidor parceiro cadastrado" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Nome</th><th>Crônica / Rates</th><th>Status</th><th>Ações</th></tr></thead>
                  <tbody>
                    {servers.map((s) => (
                      <tr key={String(s.id)}>
                        <td><code>#{String(s.id)}</code></td>
                        <td><strong>{String(s.name)}</strong></td>
                        <td>{String(s.chronicle)} · {String(s.rates)}</td>
                        <td><AdminStatusBadge status={s.active ? 'approved' : 'rejected'} label={s.active ? 'Ativo' : 'Inativo'} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm" onClick={() => void toggleItem('servers', Number(s.id), Boolean(s.active))}>
                              {s.active ? 'Desativar' : 'Ativar'}
                            </button>
                            <button type="button" className="adm-btn sm danger" onClick={() => setDeleteTarget({ kind: 'servers', id: Number(s.id), name: String(s.name) })}>
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {subTab === 'clans' && (
        <>
          <section className="adm-card">
            <h3>Novo Clã / Constant Party no Hall of Clans</h3>
            <form onSubmit={createClan}>
              <div className="adm-form-section">
                <h4 className="adm-form-section-title">1. Identificação do Clã / CP</h4>
                <div className="adm-form-grid">
                  <label>Nome do Clã *<input required value={clanName} onChange={(e) => setClanName(e.target.value)} /></label>
                  <label>Sigla / Tag<input value={clanTag} onChange={(e) => setClanTag(e.target.value)} placeholder="KAOS" /></label>
                  <label>Servidor<input value={clanServer} onChange={(e) => setClanServer(e.target.value)} /></label>
                  <label>Líder<input value={clanLeader} onChange={(e) => setClanLeader(e.target.value)} /></label>
                  <label>
                    Recrutamento
                    <select value={clanRecruit} onChange={(e) => setClanRecruit(e.target.value as 'open' | 'selective' | 'closed')}>
                      <option value="open">Recrutando</option>
                      <option value="selective">Seletivo</option>
                      <option value="closed">Fechado</option>
                    </select>
                  </label>
                  <label>
                    Tipo (Clã / CP)
                    <select value={clanRecruitType} onChange={(e) => setClanRecruitType(e.target.value as 'clan' | 'cp')}>
                      <option value="clan">Clã</option>
                      <option value="cp">Constant Party (CP)</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="adm-form-section">
                <h4 className="adm-form-section-title">2. Recrutamento & Contato</h4>
                <div className="adm-form-grid">
                  <label>Classes procuradas<input value={clanClasses} onChange={(e) => setClanClasses(e.target.value)} placeholder="Bishop, Swordsinger, Sagittarius" /></label>
                  <label>Idiomas<input value={clanLangs} onChange={(e) => setClanLangs(e.target.value)} placeholder="pt,es" /></label>
                  <label>Horário / Prime-time<input value={clanSchedule} onChange={(e) => setClanSchedule(e.target.value)} placeholder="20:00–23:30 BRT" /></label>
                  <label>Requisitos<input value={clanReqs} onChange={(e) => setClanReqs(e.target.value)} placeholder="Lv.76+, Discord com microfone" /></label>
                  <label>Contato autorizado<input value={clanContact} onChange={(e) => setClanContact(e.target.value)} placeholder="Nick in-game ou canal oficial" /></label>
                  <label>Discord (https://)<input value={clanDiscord} onChange={(e) => setClanDiscord(e.target.value)} /></label>
                </div>
              </div>

              <div className="adm-form-section">
                <h4 className="adm-form-section-title">3. Bandeira, Crests & Descrição</h4>
                <div className="adm-form-grid" style={{ marginBottom: 14 }}>
                  <AdminDragDropUpload label="Bandeira / Estandarte" value={clanBanner} onChangeUrl={setClanBanner} onFileSelected={(f) => void uploadImage(f, 'clan-flag', setClanBanner)} disabled={uploading} />
                  <AdminDragDropUpload label="Clan Crest (opcional)" value={clanCrest} onChangeUrl={setClanCrest} onFileSelected={(f) => void uploadImage(f, 'clan-crest', setClanCrest)} disabled={uploading} />
                  <AdminDragDropUpload label="Ally Crest (opcional)" value={clanAllyCrest} onChangeUrl={setClanAllyCrest} onFileSelected={(f) => void uploadImage(f, 'ally-crest', setClanAllyCrest)} disabled={uploading} />
                </div>
                <div className="adm-field">
                  <label>Descrição do Clã</label>
                  <textarea rows={2} value={clanDesc} onChange={(e) => setClanDesc(e.target.value)} />
                </div>
              </div>

              <button type="submit" className="adm-btn primary">Publicar no Hall of Clans</button>
            </form>
          </section>

          <section className="adm-card">
            <h3>Clãs Cadastrados ({clans.length})</h3>
            {clans.length === 0 ? (
              <AdminEmptyState icon="clans" title="Nenhum clã cadastrado" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Clã</th><th>Servidor / Líder</th><th>Status</th><th>Ações</th></tr></thead>
                  <tbody>
                    {clans.map((c) => (
                      <tr key={String(c.id)}>
                        <td><code>#{String(c.id)}</code></td>
                        <td><strong>{String(c.name)}</strong> {c.tag ? `[${String(c.tag)}]` : ''}</td>
                        <td>{String(c.server_name || '—')} · {String(c.leader_name || '—')}</td>
                        <td><AdminStatusBadge status={c.active ? 'approved' : 'rejected'} label={c.active ? 'Ativo' : 'Inativo'} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm" onClick={() => void toggleItem('clans', Number(c.id), Boolean(c.active))}>
                              {c.active ? 'Desativar' : 'Ativar'}
                            </button>
                            <button type="button" className="adm-btn sm danger" onClick={() => setDeleteTarget({ kind: 'clans', id: Number(c.id), name: String(c.name) })}>
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {subTab === 'banners' && (
        <>
          <section className="adm-card">
            <h3>Novo Banner Publicitário (468×90 / 970×90 · PNG, JPG, WebP, GIF)</h3>
            <form onSubmit={createBanner}>
              <div className="adm-form-section">
                <div className="adm-form-grid" style={{ marginBottom: 14 }}>
                  <label>Título da Campanha *<input required value={banTitle} onChange={(e) => setBanTitle(e.target.value)} placeholder="Ex: L2 Aden x10 Inauguração" /></label>
                  <label>Anunciante<input value={banAdv} onChange={(e) => setBanAdv(e.target.value)} placeholder="Nome do servidor" /></label>
                  <label>
                    Posicionamento
                    <select value={banPlacement} onChange={(e) => setBanPlacement(e.target.value)}>
                      <option value="portal2_ad_top">Portal V2 — Slot Publicitário (468×90)</option>
                      <option value="servers_banner">Página Servidores (970×90)</option>
                      <option value="portal_footer">Rodapé do Portal</option>
                    </select>
                  </label>
                  <label>
                    Formato
                    <select value={banFormat} onChange={(e) => setBanFormat(e.target.value)}>
                      <option value="468x90">468 × 90 px (Padrão Portal V2)</option>
                      <option value="970x90">970 × 90 px (Leaderboard)</option>
                      <option value="728x90">728 × 90 px</option>
                    </select>
                  </label>
                  <label>URL de Destino (https://) *<input required value={banTarget} onChange={(e) => setBanTarget(e.target.value)} placeholder="https://..." /></label>
                  <label>Páginas Permitidas<input value={banPages} onChange={(e) => setBanPages(e.target.value)} placeholder="* ou /portal-2,/servers" /></label>
                  <label>Prioridade<input type="number" value={banPriority} onChange={(e) => setBanPriority(e.target.value)} /></label>
                </div>
                <AdminDragDropUpload
                  label="Arte do Banner (PNG / JPG / WebP / GIF animado)"
                  value={banImage}
                  onChangeUrl={setBanImage}
                  onFileSelected={(f) => void uploadImage(f, 'ad-banner', setBanImage)}
                  disabled={uploading}
                  previewHeight={90}
                />
              </div>
              <button type="submit" className="adm-btn primary">Publicar Banner Publicitário</button>
            </form>
          </section>

          <section className="adm-card">
            <h3>Banners Cadastrados ({banners.length})</h3>
            {banners.length === 0 ? (
              <AdminEmptyState icon="advertising" title="Nenhum banner publicitário ativo" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Campanha</th><th>Slot / Formato</th><th>Status</th><th>Ações</th></tr></thead>
                  <tbody>
                    {banners.map((b) => (
                      <tr key={String(b.id)}>
                        <td><code>#{String(b.id)}</code></td>
                        <td><strong>{String(b.title)}</strong><div><small>{String(b.advertiser || '')}</small></div></td>
                        <td><code>{String(b.placement)}</code> · {String(b.format)}</td>
                        <td><AdminStatusBadge status={b.active ? 'approved' : 'rejected'} label={b.active ? 'Ativo' : 'Inativo'} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm" onClick={() => void toggleItem('banners', Number(b.id), Boolean(b.active))}>
                              {b.active ? 'Desativar' : 'Ativar'}
                            </button>
                            <button type="button" className="adm-btn sm danger" onClick={() => setDeleteTarget({ kind: 'banners', id: Number(b.id), name: String(b.title) })}>
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <AdminConfirmDialog
        open={deleteTarget !== null}
        title="Confirmar exclusão"
        message={deleteTarget ? `Tem certeza que deseja remover "${deleteTarget.name}" (#${deleteTarget.id})? Esta ação será registrada na auditoria.` : ''}
        confirmLabel="Excluir"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
