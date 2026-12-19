import { useCallback, useEffect, useState } from 'react'

type SubTab = 'servers' | 'clans' | 'banners'

interface AdminSupportersTabProps {
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

async function apiJson<T = Record<string, unknown>>(path: string, init?: RequestInit): Promise<T & { ok: boolean; error?: string }> {
  const resp = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  return (await resp.json()) as T & { ok: boolean; error?: string }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'))
    reader.readAsDataURL(file)
  })
}

export function AdminSupportersTab({ onNotice, onError }: AdminSupportersTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('servers')
  const [servers, setServers] = useState<Array<Record<string, unknown>>>([])
  const [clans, setClans] = useState<Array<Record<string, unknown>>>([])
  const [banners, setBanners] = useState<Array<Record<string, unknown>>>([])
  const [uploading, setUploading] = useState(false)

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
  const [banPlacement, setBanPlacement] = useState('servers_banner')
  const [banFormat, setBanFormat] = useState('970x90')
  const [banImage, setBanImage] = useState('')
  const [banTarget, setBanTarget] = useState('')
  const [banPages, setBanPages] = useState('*')
  const [banPriority, setBanPriority] = useState('100')

  const reload = useCallback(async () => {
    const res = await apiJson<{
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
    reload()
  }, [reload])

  const uploadImage = async (file: File | undefined, kind: string, onUrl: (u: string) => void) => {
    if (!file) return
    setUploading(true)
    onError('')
    try {
      const dataUrl = await fileToDataUrl(file)
      const res = await apiJson<{ url: string }>('/api/admin/supporters/upload', {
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
    const res = await apiJson('/api/admin/supporters/servers', {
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
    reload()
  }

  const createClan = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await apiJson('/api/admin/supporters/clans', {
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
    reload()
  }

  const createBanner = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await apiJson('/api/admin/supporters/banners', {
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
    reload()
  }

  const toggleItem = async (kind: 'servers' | 'clans' | 'banners', id: number, active: boolean) => {
    const res = await apiJson(`/api/admin/supporters/${kind}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !active }),
    })
    if (!res.ok) return onError(res.error || 'Falha ao atualizar status.')
    onNotice(!active ? 'Item ativado no site público.' : 'Item desativado no site público.')
    reload()
  }

  const deleteItem = async (kind: 'servers' | 'clans' | 'banners', id: number) => {
    const res = await apiJson(`/api/admin/supporters/${kind}/${id}`, { method: 'DELETE' })
    if (!res.ok) return onError(res.error || 'Falha ao excluir.')
    onNotice('Registro removido permanentemente.')
    reload()
  }

  return (
    <div className="adm-supporters-wrap" data-testid="admin-supporters-panel">
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <button type="button" className={`adm-btn ${subTab === 'servers' ? 'primary' : ''}`} onClick={() => setSubTab('servers')}>
          Servidores Parceiros ({servers.length})
        </button>
        <button type="button" className={`adm-btn ${subTab === 'clans' ? 'primary' : ''}`} onClick={() => setSubTab('clans')}>
          Hall of Clans ({clans.length})
        </button>
        <button type="button" className={`adm-btn ${subTab === 'banners' ? 'primary' : ''}`} onClick={() => setSubTab('banners')}>
          Banners Patrocinados ({banners.length})
        </button>
      </div>

      {subTab === 'servers' && (
        <>
          <section className="adm-card">
            <h3>Novo Servidor Parceiro</h3>
            <form onSubmit={createServer} className="adm-form-grid">
              <label>Nome do Servidor *<input required value={srvName} onChange={(e) => setSrvName(e.target.value)} placeholder="Ex: L2 Aden Interlude" /></label>
              <label>Crônica<input value={srvChronicle} onChange={(e) => setSrvChronicle(e.target.value)} /></label>
              <label>Rates (resumo)<input value={srvRates} onChange={(e) => setSrvRates(e.target.value)} placeholder="x10 · Mid-Rate" /></label>
              <label>Modalidade<input value={srvType} onChange={(e) => setSrvType(e.target.value)} placeholder="Low Rate / Mid Rate / Craft-PvP" /></label>
              <label>Rate XP<input value={srvRateXp} onChange={(e) => setSrvRateXp(e.target.value)} placeholder="x10" /></label>
              <label>Rate SP<input value={srvRateSp} onChange={(e) => setSrvRateSp(e.target.value)} placeholder="x10" /></label>
              <label>Rate Adena<input value={srvRateAdena} onChange={(e) => setSrvRateAdena(e.target.value)} placeholder="x7" /></label>
              <label>Rate Drop<input value={srvRateDrop} onChange={(e) => setSrvRateDrop(e.target.value)} placeholder="x5" /></label>
              <label>Região<input value={srvRegion} onChange={(e) => setSrvRegion(e.target.value)} placeholder="BR / SA, EU, NA, Global" /></label>
              <label>Idiomas (ex: pt,en,es,ru)<input value={srvLangs} onChange={(e) => setSrvLangs(e.target.value)} /></label>
              <label>Inauguração (data exibida)<input value={srvLaunch} onChange={(e) => setSrvLaunch(e.target.value)} placeholder="2026-12-20" /></label>
              <label>Inauguração ISO c/ fuso (opcional p/ countdown)<input value={srvLaunchIso} onChange={(e) => setSrvLaunchIso(e.target.value)} placeholder="2026-12-20T21:00:00Z" /></label>
              <label>Estado verificável<input value={srvStatusLabel} onChange={(e) => setSrvStatusLabel(e.target.value)} placeholder="Aberto / Em breve / OBT" /></label>
              <label>Site Oficial (https://)<input value={srvWebsite} onChange={(e) => setSrvWebsite(e.target.value)} placeholder="https://..." /></label>
              <label>Discord (https://)<input value={srvDiscord} onChange={(e) => setSrvDiscord(e.target.value)} placeholder="https://discord.gg/..." /></label>
              <label>
                Logo (Upload PNG/JPG/WebP ou URL)
                <input value={srvLogo} onChange={(e) => setSrvLogo(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'server-logo', setSrvLogo)} />
              </label>
              <label>
                Banner Horizontal (Upload ou URL)
                <input value={srvBanner} onChange={(e) => setSrvBanner(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'server-banner', setSrvBanner)} />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Configurações / Diferenciais (separados por vírgula)
                <input value={srvFeatures} onChange={(e) => setSrvFeatures(e.target.value)} placeholder="Sem Wipe, Subclass Retail, Buffer 1h, Anti-Bot" />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Descrição curta
                <textarea rows={2} value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={srvFeatured} onChange={(e) => setSrvFeatured(e.target.checked)} /> Destacar no carrossel
              </label>
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={srvSponsored} onChange={(e) => setSrvSponsored(e.target.checked)} /> Identificar como Patrocinado
              </label>
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={srvCommentsEnabled} onChange={(e) => setSrvCommentsEnabled(e.target.checked)} /> Habilitar comentários
              </label>
              {srvLogo && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <small>Preview da logo:</small>
                  <div><img src={srvLogo} alt="Preview logo" style={{ maxHeight: 56, borderRadius: 6, marginTop: 4 }} /></div>
                </div>
              )}
              <button type="submit" className="adm-btn primary">Publicar Servidor Parceiro</button>
            </form>
          </section>

          <section className="adm-card">
            <h3>Servidores Cadastrados ({servers.length})</h3>
            <table className="adm-table">
              <thead><tr><th>ID</th><th>Nome</th><th>Crônica / Rates</th><th>Status</th><th>Ações</th></tr></thead>
              <tbody>
                {servers.map((s) => (
                  <tr key={String(s.id)}>
                    <td>#{String(s.id)}</td>
                    <td><strong>{String(s.name)}</strong></td>
                    <td>{String(s.chronicle)} · {String(s.rates)}</td>
                    <td><span className={`adm-badge ${s.active ? 'approved' : 'rejected'}`}>{s.active ? 'Ativo' : 'Inativo'}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="adm-btn" onClick={() => toggleItem('servers', Number(s.id), Boolean(s.active))}>
                        {s.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button type="button" className="adm-btn danger" onClick={() => deleteItem('servers', Number(s.id))}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {subTab === 'clans' && (
        <>
          <section className="adm-card">
            <h3>Novo Clã no Hall of Clans</h3>
            <form onSubmit={createClan} className="adm-form-grid">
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
              <label>Classes procuradas (vírgula)<input value={clanClasses} onChange={(e) => setClanClasses(e.target.value)} placeholder="Bishop, Swordsinger, Sagittarius" /></label>
              <label>Idiomas (ex: pt,es)<input value={clanLangs} onChange={(e) => setClanLangs(e.target.value)} /></label>
              <label>Horário / Prime-time<input value={clanSchedule} onChange={(e) => setClanSchedule(e.target.value)} placeholder="20:00–23:30 BRT" /></label>
              <label>Requisitos<input value={clanReqs} onChange={(e) => setClanReqs(e.target.value)} placeholder="Lv.76+, Discord com microfone" /></label>
              <label>Contato autorizado<input value={clanContact} onChange={(e) => setClanContact(e.target.value)} placeholder="Nick in-game ou canal oficial" /></label>
              <label>Discord (https://)<input value={clanDiscord} onChange={(e) => setClanDiscord(e.target.value)} /></label>
              <label>
                Bandeira / Estandarte do Clã (Upload PNG/JPG/WebP)
                <input value={clanBanner} onChange={(e) => setClanBanner(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'clan-flag', setClanBanner)} />
              </label>
              <label>
                Clan Crest (Upload opcional)
                <input value={clanCrest} onChange={(e) => setClanCrest(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'clan-crest', setClanCrest)} />
              </label>
              <label>
                Ally Crest (Upload opcional)
                <input value={clanAllyCrest} onChange={(e) => setClanAllyCrest(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'ally-crest', setClanAllyCrest)} />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Descrição do Clã
                <textarea rows={2} value={clanDesc} onChange={(e) => setClanDesc(e.target.value)} />
              </label>
              {clanBanner && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <small>Preview da bandeira:</small>
                  <div><img src={clanBanner} alt="Preview bandeira" style={{ maxHeight: 96, borderRadius: 6, marginTop: 4 }} /></div>
                </div>
              )}
              <button type="submit" className="adm-btn primary">Publicar no Hall of Clans</button>
            </form>
          </section>

          <section className="adm-card">
            <h3>Clãs Cadastrados ({clans.length})</h3>
            <table className="adm-table">
              <thead><tr><th>ID</th><th>Clã</th><th>Servidor / Líder</th><th>Status</th><th>Ações</th></tr></thead>
              <tbody>
                {clans.map((c) => (
                  <tr key={String(c.id)}>
                    <td>#{String(c.id)}</td>
                    <td><strong>{c.tag ? `[${String(c.tag)}] ` : ''}{String(c.name)}</strong></td>
                    <td>{String(c.server_name || '—')} · {String(c.leader_name || '—')}</td>
                    <td><span className={`adm-badge ${c.active ? 'approved' : 'rejected'}`}>{c.active ? 'Ativo' : 'Inativo'}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="adm-btn" onClick={() => toggleItem('clans', Number(c.id), Boolean(c.active))}>
                        {c.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button type="button" className="adm-btn danger" onClick={() => deleteItem('clans', Number(c.id))}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {subTab === 'banners' && (
        <>
          <section className="adm-card">
            <h3>Novo Banner Patrocinado</h3>
            <form onSubmit={createBanner} className="adm-form-grid">
              <label>Título da Campanha *<input required value={banTitle} onChange={(e) => setBanTitle(e.target.value)} /></label>
              <label>Anunciante<input value={banAdv} onChange={(e) => setBanAdv(e.target.value)} /></label>
              <label>
                Posição (Placement)
                <select value={banPlacement} onChange={(e) => setBanPlacement(e.target.value)}>
                  <option value="servers_banner">Apoiadores (/servers)</option>
                  <option value="portal_mid">Portal (intermediário)</option>
                  <option value="portal2_promo_1">Portal V2 — Banner 01 (468×90)</option>
                  <option value="portal2_promo_2">Portal V2 — Banner 02 (468×90)</option>
                  <option value="portal_hero">Portal (topo)</option>
                  <option value="catalog_top">Catálogos (topo)</option>
                  <option value="footer_bar">Rodapé Global</option>
                  <option value="sidebar_rail">Lateral (160×600)</option>
                </select>
              </label>
              <label>
                Formato
                <select value={banFormat} onChange={(e) => setBanFormat(e.target.value)}>
                  <option value="970x90">970×90 (Billboard)</option>
                  <option value="728x90">728×90 (Leaderboard)</option>
                  <option value="468x90">468×90 (Banner Horizontal L2)</option>
                  <option value="300x250">300×250 (Card)</option>
                  <option value="160x600">160×600 (Lateral)</option>
                  <option value="16:9">16:9 (Responsivo)</option>
                </select>
              </label>
              <label>URL de Destino (https://) *<input required value={banTarget} onChange={(e) => setBanTarget(e.target.value)} placeholder="https://..." /></label>
              <label>Páginas permitidas (* ou /portal,/servers)<input value={banPages} onChange={(e) => setBanPages(e.target.value)} /></label>
              <label>Prioridade<input type="number" value={banPriority} onChange={(e) => setBanPriority(e.target.value)} /></label>
              <label>
                Imagem do Banner * (Upload PNG/JPG/WebP/GIF)
                <input required value={banImage} onChange={(e) => setBanImage(e.target.value)} placeholder="/uploads/supporters/..." />
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={(e) => uploadImage(e.target.files?.[0], 'banner', setBanImage)} />
              </label>
              {banImage && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <small>Preview do banner:</small>
                  <div><img src={banImage} alt="Preview banner" style={{ maxWidth: '100%', maxHeight: 110, borderRadius: 6, marginTop: 4 }} /></div>
                </div>
              )}
              <button type="submit" className="adm-btn primary">Publicar Banner Patrocinado</button>
            </form>
          </section>

          <section className="adm-card">
            <h3>Banners Cadastrados ({banners.length})</h3>
            <table className="adm-table">
              <thead><tr><th>ID</th><th>Campanha</th><th>Posição / Formato</th><th>Views / Cliques</th><th>Status</th><th>Ações</th></tr></thead>
              <tbody>
                {banners.map((b) => (
                  <tr key={String(b.id)}>
                    <td>#{String(b.id)}</td>
                    <td><strong>{String(b.title)}</strong> <small>({String(b.advertiser)})</small></td>
                    <td><code>{String(b.placement)}</code> · {String(b.format)}</td>
                    <td>{Number(b.impressions || 0)} / {Number(b.clicks || 0)}</td>
                    <td><span className={`adm-badge ${b.active ? 'approved' : 'rejected'}`}>{b.active ? 'Ativo' : 'Inativo'}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="adm-btn" onClick={() => toggleItem('banners', Number(b.id), Boolean(b.active))}>
                        {b.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button type="button" className="adm-btn danger" onClick={() => deleteItem('banners', Number(b.id))}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  )
}
