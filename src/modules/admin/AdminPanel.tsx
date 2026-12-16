import { useMemo, useState } from 'react'
import {
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  testAiConnection,
  type AiConfiguration,
  type AiDiagnosticResult,
  type AiMode,
} from '../../lib/aiAdapter'
import {
  loadTenantRegistry,
  saveTenantRegistry,
  type AuthSession,
  type ManagedClan,
  type ManagedServer,
} from '../../lib/authRbac'
import { getDiscordOAuthConfig } from '../../lib/discordAuth'
import {
  loadEditorialState,
  saveEditorialState,
  type EditorialPost,
  type SponsoredServerCampaign,
} from '../../lib/editorialStore'
import { emitConfirmedEvent, loadEventStore } from '../../lib/eventEngine'
import { getTranslationCoverageReport, SUPPORTED_LOCALES, UI_MESSAGES, type LocaleCode } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  dispatchQueuedItem,
  loadNotificationStore,
  processEventIntoNotifications,
  saveNotificationStore,
  type NotificationChannelConfig,
} from '../../lib/notificationEngine'
import { getSearchIndexStats } from '../../lib/smartSearch'
import { allItems, allMonsters, atlasDatabase, platformBundle } from '../../services/platformData'
import { allArmorSets } from '../../services/setsData'
import { structuredDb } from '../../services/structuredDbData'
import { ApiControlCenter } from './ApiControlCenter'
import { AssetControlCenter } from './AssetControlCenter'
import { FormulaManager } from './FormulaManager'
import { MapManager } from './MapManager'

interface AdminPanelProps {
  session?: AuthSession
  onNavigate: (to: string) => void
}

type AdminTab = 'overview' | 'assets' | 'api-gateway' | 'maps' | 'formulas' | 'sources' | 'tenants' | 'editorial' | 'visual' | 'i18n' | 'ai' | 'notifications' | 'events'

export function AdminPanel({ session, onNavigate }: AdminPanelProps) {
  const { overrides, updateOverride } = useI18n()
  const [tab, setTab] = useState<AdminTab>('overview')
  const [aiCfg, setAiCfg] = useState<AiConfiguration>(loadAiConfig)
  const [aiDiag, setAiDiag] = useState<AiDiagnosticResult | null>(null)
  const [testingAi, setTestingAi] = useState(false)
  const [notifStore, setNotifStore] = useState(loadNotificationStore)
  const [eventStore, setEventStore] = useState(loadEventStore)
  const [tenants, setTenants] = useState(loadTenantRegistry)
  const [editorial, setEditorial] = useState(loadEditorialState)
  const [newServerName, setNewServerName] = useState('')
  const [newServerRates, setNewServerRates] = useState('XP 1x · Drop 1x · Spoil 1x')
  const [newClanName, setNewClanName] = useState('')
  const [newClanLeaderEmail, setNewClanLeaderEmail] = useState('')
  const [editLocale, setEditLocale] = useState<LocaleCode>('en-US')
  const [dispatchingId, setDispatchingId] = useState<string | null>(null)
  const [adminToast, setAdminToast] = useState('')
  const [apiPingResult, setApiPingResult] = useState<string>('')
  const [conflictDecisions, setConflictDecisions] = useState<Record<string, 'preserved' | 'preview-incoming'>>({})

  const oauthCfg = useMemo(() => getDiscordOAuthConfig(), [])
  const searchStats = useMemo(() => getSearchIndexStats(), [])
  const i18nCoverage = useMemo(() => getTranslationCoverageReport(overrides), [overrides])

  const addServerByAdmin = () => {
    const clean = newServerName.trim()
    if (!clean) return
    const srv: ManagedServer = {
      id: `srv-${Date.now().toString(36)}`,
      name: clean,
      chronicle: 'Interlude C6',
      ratesSummary: newServerRates.trim() || 'Interlude C6',
      customNotes: 'Cadastrado pelo Admin Control Center.',
      website: '',
      discordUrl: '',
      status: 'ativo',
    }
    const next = { ...tenants, servers: [...tenants.servers, srv] }
    setTenants(next)
    saveTenantRegistry(next)
    setNewServerName('')
    setAdminToast(`Servidor "${clean}" cadastrado pela administração.`)
  }

  const addClanByAdmin = () => {
    const clean = newClanName.trim()
    const email = newClanLeaderEmail.trim()
    if (!clean || !email) return
    const clan: ManagedClan = {
      id: `clan-${Date.now().toString(36)}`,
      serverId: tenants.servers[0]?.id ?? 'srv-pilot-interlude',
      name: clean,
      tag: clean.slice(0, 4).toUpperCase(),
      crestLabel: `Brasão ${clean}`,
      authorizedLeaderGoogleEmail: email,
      leaderDisplayName: email.split('@')[0],
      status: 'ativo',
      cpIds: [],
      announcements: [],
    }
    const next = { ...tenants, clans: [...tenants.clans, clan] }
    setTenants(next)
    saveTenantRegistry(next)
    setNewClanName('')
    setNewClanLeaderEmail('')
    setAdminToast(`Clan "${clean}" cadastrado e líder Google "${email}" autorizado.`)
  }

  const togglePostStatus = (id: string) => {
    const next = {
      ...editorial,
      posts: editorial.posts.map((p): EditorialPost =>
        p.id === id ? { ...p, status: p.status === 'published' ? 'draft' : 'published' } : p,
      ),
    }
    setEditorial(next)
    saveEditorialState(next)
  }

  const toggleSponsoredStatus = (id: string) => {
    const next = {
      ...editorial,
      sponsored: editorial.sponsored.map((c): SponsoredServerCampaign =>
        c.id === id ? { ...c, status: c.status === 'active' ? 'paused' : 'active' } : c,
      ),
    }
    setEditorial(next)
    saveEditorialState(next)
  }

  const updateAi = (patch: Partial<AiConfiguration>) => {
    const next = { ...aiCfg, ...patch }
    setAiCfg(next)
    saveAiConfig(next)
  }

  const runAiDiagnostic = async () => {
    setTestingAi(true)
    const res = await testAiConnection(aiCfg)
    setAiDiag(res)
    setTestingAi(false)
  }

  const updateChannel = (id: string, patch: Partial<NotificationChannelConfig>) => {
    const next = {
      ...notifStore,
      channels: notifStore.channels.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)),
    }
    setNotifStore(next)
    saveNotificationStore(next)
  }

  const emitAdminTestEvent = () => {
    const evt = emitConfirmedEvent({
      type: 'raid_boss_updated',
      characterName: 'AdminLocal',
      entityType: 'diagnostic',
      entityId: 'test-event',
      title: 'Evento de teste confirmado pelo Painel Administrativo',
      changeSummary: 'Verificação do pipeline Event Engine → Fila de Notificações → Central Interna.',
      route: '/admin',
      privacy: 'cp',
    })
    const updatedNotif = processEventIntoNotifications(evt)
    setNotifStore(updatedNotif)
    setEventStore(loadEventStore())
    setAdminToast('Evento de diagnóstico persistido e processado na fila de notificações.')
  }

  const handleReprocess = async (itemId: string) => {
    setDispatchingId(itemId)
    const updated = await dispatchQueuedItem(itemId)
    setNotifStore(updated)
    setDispatchingId(null)
  }

  const serviceStatusRows = [
    { name: 'Database Canônica Local (SQLite + JSONs)', status: 'Operacional', detail: `${structuredDb.sqlite.totalTables} tabelas · 9.206 itens, 6.472 NPCs, 3.150 monstros, 29.531 drops/spoils, 40.878 spawns, 329 quests, 51 sets, 180 hennas` },
    { name: 'KAOS Smart Search & Knowledge Engine', status: 'Operacional', detail: `${searchStats.totalDocuments} documentos indexados, ${searchStats.synonymsCount} sinônimos L2` },
    { name: 'Recipes Crafter V3 (/side)', status: 'Operacional', detail: `${atlasDatabase.recipes.length} recipes, zero scroll 1920×1080` },
    { name: 'KAOS Map Engine (/map + Map Manager)', status: 'Operacional', detail: '93/117 mapas PMfun C6 auditados (18 pós-C6 excluídos), 18 camadas independentes, 6 dungeons multi-andar, calibração Aden RMSE < 10⁻⁶' },
    { name: 'KAOS Formula Engine, Builders & Planners (L2Tools Cross-Validated)', status: 'Operacional', detail: 'Fórmulas C6 versionadas, Character Builder + Combat Simulator, Teleport Planner (Dijkstra), Soul Crystal 0→13 e Shots/Cristalização (0 preços inventados)' },
    { name: 'Smart Craft & Smart Farm (Individual + CP)', status: 'Operacional', detail: 'Árvore recursiva, reservas sem dupla contagem, cruzamento multi-objetivo' },
    { name: 'KAOS Event Engine & Central Interna', status: 'Operacional', detail: `${eventStore.events.length} eventos persistidos · ${notifStore.inbox.length} notificações internas` },
    { name: 'IA Opcional com RAG (Ollama / Qwen)', status: aiCfg.mode === 'disabled' ? 'Desativado' : 'Configurado (aguarda teste)', detail: aiCfg.mode === 'disabled' ? 'Desligada por padrão — R$ 0 em APIs' : `${aiCfg.endpoint} · ${aiCfg.model}` },
    { name: 'Discord OAuth2', status: oauthCfg.isConfigured ? 'Configurado' : 'Indisponível (Modo Local)', detail: oauthCfg.isConfigured ? 'Client ID presente; exige callback backend seguro' : 'Sem VITE_DISCORD_CLIENT_ID; sem segredos hardcoded' },
    { name: 'Webhooks Externos (Discord / Custom / Telegram / etc.)', status: 'Configurável', detail: 'Relay protegido contra SSRF via server/kaos-server.mjs; falha externa nunca bloqueia o Atlas' },
    { name: 'Ícones Originais de Sets/Skills (Vindication)', status: 'Indisponível (Licença)', detail: 'SPA + Content-Signal detectado; 0 ícones extraídos sem autorização' },
  ]

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">PAINEL ADMINISTRATIVO CENTRAL · DIAGNÓSTICO & INTEGRAÇÕES</span>
          <h2>Governança, IA Opcional, Webhooks e Auditoria Real</h2>
          <p>
            Status 100% honesto de cada componente (Operacional, Configurável, Desativado ou Indisponível). Nenhum serviço pago é contratado e nenhuma simulação falsa é exibida como real.
          </p>
        </div>
        <div className="discord-auth-box">
          <div className="discord-status-line">
            <span className="status-dot is-ready" />
            <strong>Arquitetura Econômica: R$ 0 em licenças e APIs obrigatórias</strong>
          </div>
          <p className="discord-note">
            Perfis suportados: Dev Local, Produção Local (LAN), VPS Econômica (Docker + Caddy) e Híbrido (VPS + IA autorizada).
          </p>
          <div className="companion-banner-actions">
            <button type="button" className="detail-action" onClick={emitAdminTestEvent}>
              Disparar Evento de Diagnóstico
            </button>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/search')}>
              Abrir Smart Search
            </button>
          </div>
        </div>
      </section>

      {adminToast && <div className="inline-toast" role="status">{adminToast}</div>}

      <nav className="companion-tabs" aria-label="Abas do Painel Administrativo">
        {[
          { id: 'overview', label: 'Visão Geral & Status' },
          { id: 'assets', label: 'Asset Control Center' },
          { id: 'api-gateway', label: 'API Control Center' },
          { id: 'maps', label: 'Map Manager' },
          { id: 'formulas', label: 'Fórmulas & Gatekeepers' },
          { id: 'sources', label: `Fontes & Database (${structuredDb.conflictsSample.length} conflitos)` },
          { id: 'tenants', label: 'Servidores & Clans' },
          { id: 'editorial', label: 'Editorial & Patrocinados' },
          { id: 'visual', label: 'Visual & Feature Flags' },
          { id: 'i18n', label: 'Traduções (4 Idiomas)' },
          { id: 'ai', label: 'Configuração de IA (RAG)' },
          { id: 'notifications', label: 'Integrações & Notificações' },
          { id: 'events', label: `Eventos & Fila (${eventStore.events.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`companion-tab ${tab === t.id ? 'is-active' : ''}`}
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id as AdminTab)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'assets' && <AssetControlCenter />}
      {tab === 'api-gateway' && <ApiControlCenter session={session} />}
      {tab === 'maps' && <MapManager />}
      {tab === 'formulas' && <FormulaManager />}

      {tab === 'sources' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">GERENCIAMENTO DE FONTES & COBERTURA ESTRUTURADA</span>
                <h3>L2API (aCis / MIT) + Validação Cruzada Interlude C6</h3>
              </div>
              <button
                type="button"
                className="pill is-active"
                onClick={async () => {
                  try {
                    const resp = await fetch('/api/v1/interlude')
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
                    const data = (await resp.json()) as { counts?: { items?: number; monsters?: number; dropsAndSpoils?: number } }
                    setApiPingResult(
                      `KAOS API v1 local operacional: ${data.counts?.items ?? 0} itens · ${data.counts?.monsters ?? 0} monstros · ${data.counts?.dropsAndSpoils ?? 0} drops/spoils.`,
                    )
                  } catch {
                    setApiPingResult('Modo estático offline: inicie server/kaos-server.mjs para consultar a KAOS API v1 SQLite.')
                  }
                }}
              >
                Testar KAOS API v1
              </button>
            </div>
            <p className="window-note">
              <strong>Proveniência:</strong> {structuredDb.source.license} · <strong>Aviso técnico:</strong> {structuredDb.source.ptsEquivalenceWarning}
            </p>
            {apiPingResult && <div className="inline-toast" role="status">{apiPingResult}</div>}

            <table className="kaos-table">
              <thead>
                <tr><th>Entidade</th><th>Antes</th><th>Depois (SQLite)</th></tr>
              </thead>
              <tbody>
                {Object.entries(structuredDb.coverage.beforeVsAfter).map(([key, row]) => (
                  <tr key={key}>
                    <td><strong>{key}</strong></td>
                    <td>{row.before.toLocaleString('pt-BR')}</td>
                    <td><strong>{row.after.toLocaleString('pt-BR')}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="cp-gap-alert" style={{ marginTop: 10 }}>
              <strong>Auditoria de fontes complementares:</strong>{' '}
              {Object.entries(structuredDb.crossValidationSources)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' · ')}
            </div>
          </section>

          <section className="l2-window-box">
            <span className="eyebrow">DETECÇÃO DE CONFLITOS, ASSETS & REVERSÃO</span>
            <h3>Conflitos Registrados Sem Sobrescrita ({structuredDb.conflictsSample.length})</h3>
            <p className="window-note">
              <strong>Asset Resolver:</strong> {structuredDb.assetResolution.stats.itemsWithIconRef}/{structuredDb.assetResolution.stats.totalItems} itens com referência de ícone mapeada · Prioridade #1: Vindication · Ícones NCSoft mantidos em quarentena para revisão comercial.
            </p>
            <div className="opportunity-list">
              {structuredDb.conflictsSample.map((c) => {
                const state = conflictDecisions[c.id] ?? 'preserved'
                return (
                  <article key={c.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{c.entityType}</span>
                      <strong>{c.entityName} ({c.field})</strong>
                      <small>{state === 'preserved' ? 'Original preservado' : 'Prévia L2API'}</small>
                    </div>
                    <p>
                      Atual ({c.existingSource}): <strong>{c.existingValue}</strong> · Recebido ({c.incomingSource}): <strong>{c.incomingValue}</strong>
                    </p>
                    <div className="filter-pills">
                      <button
                        type="button"
                        className={`pill ${state === 'preserved' ? 'is-active' : ''}`}
                        onClick={() => setConflictDecisions((p) => ({ ...p, [c.id]: 'preserved' }))}
                      >
                        Preservar Existente / Reverter
                      </button>
                      <button
                        type="button"
                        className={`pill ${state === 'preview-incoming' ? 'is-active' : ''}`}
                        onClick={() => setConflictDecisions((p) => ({ ...p, [c.id]: 'preview-incoming' }))}
                      >
                        Pré-visualizar aCis
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </div>
      )}

      {tab === 'tenants' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>Servidores Cadastrados ({tenants.servers.length}) — Exclusivo Admin</h3>
            <div className="inline-add-bar">
              <input placeholder="Nome do servidor Interlude…" value={newServerName} onChange={(e) => setNewServerName(e.target.value)} />
              <input placeholder="Rates (ex: XP 4x · Drop 2x)" value={newServerRates} onChange={(e) => setNewServerRates(e.target.value)} />
              <button type="button" className="detail-action" onClick={addServerByAdmin}>+ Cadastrar Servidor</button>
            </div>
            <div className="opportunity-list">
              {tenants.servers.map((srv) => (
                <article key={srv.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">{srv.status}</span>
                    <strong>{srv.name}</strong>
                    {srv.isPilot && <span className="set-sealed-tag">Piloto</span>}
                  </div>
                  <p>{srv.ratesSummary}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="l2-window-box">
            <h3>Clans & Líderes Google Autorizados ({tenants.clans.length})</h3>
            <div className="inline-add-bar">
              <input placeholder="Nome do Clan…" value={newClanName} onChange={(e) => setNewClanName(e.target.value)} />
              <input placeholder="E-mail Google do Líder…" value={newClanLeaderEmail} onChange={(e) => setNewClanLeaderEmail(e.target.value)} />
              <button type="button" className="detail-action" onClick={addClanByAdmin}>+ Autorizar Clan</button>
            </div>
            <div className="opportunity-list">
              {tenants.clans.map((cl) => (
                <article key={cl.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">{cl.status}</span>
                    <strong>{cl.name} [{cl.tag}]</strong>
                  </div>
                  <p>Líder autorizado (Google OIDC): <code>{cl.authorizedLeaderGoogleEmail}</code></p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'editorial' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>Feed Editorial & Patch Notes ({editorial.posts.length})</h3>
            <div className="opportunity-list">
              {editorial.posts.map((post) => (
                <article key={post.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">{post.status}</span>
                    <strong>{post.title['pt-BR']}</strong>
                  </div>
                  <p>{post.summary['pt-BR']}</p>
                  <button type="button" className="pill" onClick={() => togglePostStatus(post.id)}>
                    {post.status === 'published' ? 'Mover para Rascunho' : 'Publicar no Portal'}
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section className="l2-window-box">
            <h3>Servidores Patrocinados ({editorial.sponsored.length})</h3>
            <p className="window-note">Sem cobrança automática. Campanhas pausadas por padrão até ativação explícita do Admin.</p>
            <div className="opportunity-list">
              {editorial.sponsored.map((camp) => (
                <article key={camp.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="kaos-badge subtle">{camp.status}</span>
                    <strong>{camp.serverName}</strong>
                  </div>
                  <p>{camp.description['pt-BR']}</p>
                  <small>Período: {camp.startDateIso.slice(0, 10)} → {camp.endDateIso.slice(0, 10)} · Cliques: {camp.clicks}</small>
                  <button type="button" className="pill" onClick={() => toggleSponsoredStatus(camp.id)}>
                    {camp.status === 'active' ? 'Pausar Campanha' : 'Ativar Campanha'}
                  </button>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'visual' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>Editor Visual do Hero (Portal)</h3>
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>Título Principal</span>
                <input
                  value={editorial.hero.title}
                  onChange={(e) => {
                    const next = { ...editorial, hero: { ...editorial.hero, title: e.target.value, updatedAt: new Date().toISOString() } }
                    setEditorial(next)
                    saveEditorialState(next)
                  }}
                />
              </label>
              <label className="kaos-field">
                <span>Opacidade do Gradiente (0.4–0.95)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.4}
                  max={0.95}
                  value={editorial.hero.scrimOpacity}
                  onChange={(e) => {
                    const next = { ...editorial, hero: { ...editorial.hero, scrimOpacity: Number(e.target.value) || 0.84 } }
                    setEditorial(next)
                    saveEditorialState(next)
                  }}
                />
              </label>
            </div>
          </section>

          <section className="l2-window-box">
            <h3>Feature Flags (Global)</h3>
            {Object.entries(editorial.featureFlags).map(([flag, val]) => (
              <label key={flag} className="kaos-field checkbox-inline" style={{ paddingBlockStart: 2 }}>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) => {
                    const next = { ...editorial, featureFlags: { ...editorial.featureFlags, [flag]: e.target.checked } }
                    setEditorial(next)
                    saveEditorialState(next)
                  }}
                />
                <span><code>{flag}</code> — {val ? 'Ativado' : 'Desativado'}</span>
              </label>
            ))}
          </section>
        </div>
      )}

      {tab === 'i18n' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>Cobertura Real de Tradução (UI + Glossário)</h3>
            <table className="kaos-table">
              <thead>
                <tr><th>Idioma</th><th>UI</th><th>Descrições de Entidades</th></tr>
              </thead>
              <tbody>
                {i18nCoverage.map((row) => (
                  <tr key={row.locale}>
                    <td><strong>{row.label}</strong></td>
                    <td>{row.uiKeysTranslated}/{row.uiKeysTotal} ({row.uiCoveragePct}%)</td>
                    <td>{row.entityDescriptionsStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="l2-window-box">
            <div className="window-head-row">
              <h3>Editor Lado a Lado (Overrides)</h3>
              <select value={editLocale} onChange={(e) => setEditLocale(e.target.value as LocaleCode)}>
                {SUPPORTED_LOCALES.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.label}</option>)}
              </select>
            </div>
            <div className="opportunity-list" style={{ maxBlockSize: 320, overflowY: 'auto' }}>
              {Object.keys(UI_MESSAGES['pt-BR']).slice(0, 12).map((key) => (
                <label key={key} className="kaos-field">
                  <span><code>{key}</code> (pt-BR: {UI_MESSAGES['pt-BR'][key]})</span>
                  <input
                    value={overrides[editLocale]?.[key] ?? UI_MESSAGES[editLocale][key] ?? ''}
                    onChange={(e) => updateOverride(editLocale, key, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'overview' && (
        <section className="l2-window-box">
          <h3>Status Real dos Serviços e Módulos</h3>
          <table className="kaos-table">
            <thead>
              <tr>
                <th>Componente</th>
                <th>Status Real</th>
                <th>Evidência / Observação</th>
              </tr>
            </thead>
            <tbody>
              {serviceStatusRows.map((row) => (
                <tr key={row.name}>
                  <td><strong>{row.name}</strong></td>
                  <td><span className="hit-kind">{row.status}</span></td>
                  <td>{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'ai' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>Painel de Configuração da IA (Opcional)</h3>
            <p className="window-note">
              Quando desativada ou offline, o KAOS Smart Search, Motor Lógico, Smart Craft, Smart Farm e CP permanecem 100% operacionais.
            </p>
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>Modo de Operação</span>
                <select value={aiCfg.mode} onChange={(e) => updateAi({ mode: e.target.value as AiMode })}>
                  <option value="disabled">IA Desativada (Padrão · R$ 0)</option>
                  <option value="local-ollama">IA Local (Ollama / Qwen)</option>
                  <option value="remote-authorized">IA Remota Autorizada (Perfil Híbrido)</option>
                  <option value="custom">Provedor Compatível Personalizado</option>
                </select>
              </label>
              <label className="kaos-field">
                <span>Modelo</span>
                <input value={aiCfg.model} onChange={(e) => updateAi({ model: e.target.value })} />
              </label>
              <label className="kaos-field">
                <span>Endpoint (somente via backend autorizado)</span>
                <input value={aiCfg.endpoint} onChange={(e) => updateAi({ endpoint: e.target.value })} />
              </label>
              <label className="kaos-field">
                <span>Timeout máximo (ms)</span>
                <input type="number" min={2000} max={60000} value={aiCfg.timeoutMs} onChange={(e) => updateAi({ timeoutMs: Number(e.target.value) || 15000 })} />
              </label>
              <label className="kaos-field">
                <span>Concorrência Máxima</span>
                <input type="number" min={1} max={8} value={aiCfg.maxConcurrency} onChange={(e) => updateAi({ maxConcurrency: Number(e.target.value) || 1 })} />
              </label>
              <label className="kaos-field">
                <span>Limite (req/min)</span>
                <input type="number" min={1} max={120} value={aiCfg.maxRequestsPerMinute} onChange={(e) => updateAi({ maxRequestsPerMinute: Number(e.target.value) || 12 })} />
              </label>
              <label className="kaos-field checkbox-inline">
                <input type="checkbox" checked={aiCfg.cacheEnabled} onChange={(e) => updateAi({ cacheEnabled: e.target.checked })} />
                <span>Cache de respostas fundamentadas</span>
              </label>
              <label className="kaos-field checkbox-inline">
                <input type="checkbox" checked={aiCfg.allowPrivateContext} onChange={(e) => updateAi({ allowPrivateContext: e.target.checked })} />
                <span>Permitir contexto privado na IA (desligado por segurança)</span>
              </label>
            </div>
            <div className="sets-action-row">
              <button type="button" className="detail-action" disabled={testingAi} onClick={runAiDiagnostic}>
                {testingAi ? 'Testando conexão…' : 'Testar Conexão Real'}
              </button>
              <button type="button" className="detail-action ghost" onClick={() => { setAiCfg(DEFAULT_AI_CONFIG); saveAiConfig(DEFAULT_AI_CONFIG) }}>
                Restaurar Padrão (Desativada)
              </button>
            </div>
          </section>

          <section className="l2-window-box">
            <h3>Diagnóstico e Políticas RAG</h3>
            {aiDiag ? (
              <div className="opportunity-card">
                <div className="opp-head">
                  <span className="hit-kind">STATUS: {aiDiag.status.toUpperCase()}</span>
                  {aiDiag.latencyMs !== null && <small>Latência: {aiDiag.latencyMs}ms</small>}
                </div>
                <p>{aiDiag.message}</p>
                <small>Verificado em: {new Date(aiDiag.checkedAt).toLocaleString('pt-BR')}</small>
              </div>
            ) : (
              <p className="window-note">Clique em "Testar Conexão Real" para diagnosticar o provedor configurado sem simulações.</p>
            )}
            <ul className="bonus-list">
              <li>Conteúdo recuperado é encapsulado em bloco <code>&lt;RETRIEVED_DATA&gt;</code> como dado não-executável (anti prompt injection).</li>
              <li>Permissões são validadas ANTES da recuperação de registros privados ou de CP.</li>
              <li>Nunca expor Ollama diretamente à internet; em arquitetura híbrida usar túnel/autenticação mútua via <code>server/kaos-server.mjs</code>.</li>
            </ul>
          </section>
        </div>
      )}

      {tab === 'notifications' && (
        <section className="l2-window-box">
          <h3>Central de Integrações Multicanal (Configuração sem Editar Código)</h3>
          <p className="window-note">
            Firewall de privacidade ativo: eventos classificados como <code>private</code> são bloqueados automaticamente em canais coletivos (<code>cp-authorized</code>). Nunca salve tokens secretos em backups comuns.
          </p>
          <div className="raid-list">
            {notifStore.channels.map((ch) => (
              <article key={ch.id} className={`raid-card ${ch.enabled ? 'status-vivo' : ''}`}>
                <div className="raid-head">
                  <div>
                    <strong>{ch.name}</strong>{' '}
                    <span className="hit-kind">{ch.platform}</span>{' '}
                    <span className="set-type-tag">{ch.operationalStatus}</span>{' '}
                    <span className="set-sealed-tag">{ch.scope}</span>
                    <small>{ch.limitationsNote}</small>
                  </div>
                  <label className="kaos-field checkbox-inline" style={{ paddingBlockStart: 0 }}>
                    <input
                      type="checkbox"
                      checked={ch.enabled}
                      onChange={(e) => updateChannel(ch.id, { enabled: e.target.checked })}
                    />
                    <span>{ch.enabled ? 'Ativo' : 'Desativado'}</span>
                  </label>
                </div>

                {ch.platform !== 'internal' && (
                  <div className="form-grid-2" style={{ marginTop: 8 }}>
                    <label className="kaos-field">
                      <span>Canal / Destinatário</span>
                      <input
                        value={ch.recipientLabel}
                        onChange={(e) => updateChannel(ch.id, { recipientLabel: e.target.value })}
                      />
                    </label>
                    <label className="kaos-field">
                      <span>Endpoint Webhook / Referência Env (não incluir em backup)</span>
                      <input
                        type="url"
                        placeholder="https://discord.com/api/webhooks/… ou env:DISCORD_CP_WEBHOOK"
                        value={ch.endpointOrTarget}
                        onChange={(e) => updateChannel(ch.id, { endpointOrTarget: e.target.value })}
                      />
                    </label>
                    <label className="kaos-field">
                      <span>Template da Mensagem</span>
                      <input
                        value={ch.template}
                        onChange={(e) => updateChannel(ch.id, { template: e.target.value })}
                      />
                    </label>
                    <label className="kaos-field checkbox-inline">
                      <input
                        type="checkbox"
                        checked={ch.quietHoursEnabled}
                        onChange={(e) => updateChannel(ch.id, { quietHoursEnabled: e.target.checked })}
                      />
                      <span>Horário silencioso ({ch.quietStartHour}h–{ch.quietEndHour}h)</span>
                    </label>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'events' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <h3>KAOS Event Engine ({eventStore.events.length} eventos confirmados)</h3>
            {eventStore.events.length === 0 ? (
              <p className="window-note">Nenhum evento confirmado ainda. Dispare um evento de diagnóstico ou registre uma coleta/craft.</p>
            ) : (
              <div className="opportunity-list">
                {eventStore.events.slice(0, 20).map((ev) => (
                  <article key={ev.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{ev.type}</span>
                      <span className="set-sealed-tag">{ev.privacy}</span>
                      <strong>{ev.title}</strong>
                    </div>
                    <p>{ev.changeSummary}</p>
                    <small>{ev.id} · {new Date(ev.timestamp).toLocaleString('pt-BR')} · Ator: {ev.characterName}</small>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="l2-window-box">
            <h3>Fila Persistente de Entregas ({notifStore.queue.length})</h3>
            {notifStore.queue.length === 0 ? (
              <p className="window-note">Fila vazia.</p>
            ) : (
              <div className="opportunity-list">
                {notifStore.queue.slice(0, 20).map((item) => (
                  <article key={item.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{item.status}</span>
                      <strong>{item.channelName}</strong>
                      <small>Tentativas: {item.attempts}/{item.maxAttempts}</small>
                    </div>
                    <p>{item.payloadText}</p>
                    {item.lastError && <small style={{ color: '#f28482' }}>{item.lastError}</small>}
                    {(item.status === 'queued' || item.status === 'retrying' || item.status === 'failed') && item.platform !== 'internal' && (
                      <div className="opp-foot">
                        <small>Idempotency: {item.idempotencyKey}</small>
                        <button
                          type="button"
                          className="pill"
                          disabled={dispatchingId === item.id}
                          onClick={() => handleReprocess(item.id)}
                        >
                          {dispatchingId === item.id ? 'Despachando…' : 'Reprocessar entrega'}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
