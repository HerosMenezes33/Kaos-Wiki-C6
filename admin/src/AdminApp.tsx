import { useCallback, useEffect, useState } from 'react'
import { AdminShareTab } from './AdminShareTab'
import { AdminSupportersTab } from './AdminSupportersTab'
import { AdminShell } from './components/AdminShell'
import { AdminConfirmDialog, AdminEmptyState, AdminStatusBadge } from './components/AdminUiKit'
import { KaosAdminIcon } from './components/KaosAdminIcons'
import { adminApi, isSafeLocalMediaPath } from './lib/adminApi'
import {
  ADMIN_I18N,
  ADMIN_LOCALE_KEY,
  ADMIN_THEME_KEY,
  loadAdminLang,
  loadAdminTheme,
  type AdminLang,
  type AdminTab,
  type AdminTheme,
} from './lib/adminI18n'
import { BackupsTab } from './modules/BackupsTab'
import { DashboardOverviewTab } from './modules/DashboardOverviewTab'
import { LiveOperationsTab, type OpsOverviewPayload } from './modules/LiveOperationsTab'
import { SiteManagerTab } from './modules/SiteManagerTab'
import { WikiManagerTab } from './modules/WikiManagerTab'

interface AdminSessionState {
  authenticated: boolean
  stage: 'anonymous' | 'pending_2fa' | 'verified'
  sessionId?: string
  user?: {
    id: number
    username: string
    displayName: string
    role: string
    permissions: string[]
  } | null
}

export function AdminApp() {
  const [lang, setLang] = useState<AdminLang>(loadAdminLang)
  const [theme, setTheme] = useState<AdminTheme>(loadAdminTheme)
  const copy = ADMIN_I18N[lang]

  useEffect(() => {
    document.documentElement.setAttribute('data-admin-theme', theme)
    try {
      window.localStorage.setItem(ADMIN_THEME_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  const switchAdminLang = (next: AdminLang) => {
    setLang(next)
    try {
      const code = next === 'en' ? 'en-US' : next === 'ru' ? 'ru-RU' : next === 'es' ? 'es-ES' : 'pt-BR'
      window.localStorage.setItem(ADMIN_LOCALE_KEY, code)
      document.documentElement.lang = code
    } catch {
      // ignore
    }
  }

  const [session, setSession] = useState<AdminSessionState>({ authenticated: false, stage: 'anonymous', user: null })
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<AdminTab>('dashboard')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Login + 2FA
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')

  // Operational data
  const [stats, setStats] = useState<Record<string, number>>({})
  const [submissions, setSubmissions] = useState<Array<Record<string, unknown>>>([])
  const [comments, setComments] = useState<Array<Record<string, unknown>>>([])
  const [posts, setPosts] = useState<Array<Record<string, unknown>>>([])
  const [wikiOverrides, setWikiOverrides] = useState<Array<Record<string, unknown>>>([])
  const [wikiRevisions, setWikiRevisions] = useState<Array<Record<string, unknown>>>([])
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([])
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([])
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([])
  const [settings, setSettings] = useState<Array<{ key: string; value: unknown; updatedAt: string }>>([])
  const [opsSummary, setOpsSummary] = useState({
    loaded: false,
    available: false,
    updatedAt: undefined as string | undefined,
    operationalCount: 0,
    degradedCount: 0,
    offlineCount: 0,
    totalCount: 0,
    openIncidents: 0,
  })

  // CMS form
  const [postKind, setPostKind] = useState('news')
  const [postTitle, setPostTitle] = useState('')
  const [postSummary, setPostSummary] = useState('')
  const [postCoverImage, setPostCoverImage] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postStatus, setPostStatus] = useState('published')
  const [cmsSearch, setCmsSearch] = useState('')

  // Confirmations
  const [revokeSessionId, setRevokeSessionId] = useState<string | null>(null)

  const refreshSession = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi<AdminSessionState>('/api/admin/auth/session')
      if (data.ok) {
        setSession({
          authenticated: Boolean(data.authenticated),
          stage: (data.stage as AdminSessionState['stage']) ?? 'anonymous',
          sessionId: data.sessionId,
          user: data.user ?? null,
        })
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const loadWorkspaceData = useCallback(async () => {
    const [d, m, cm, p, w, u, s, a, cfg, ops] = await Promise.all([
      adminApi<{ stats?: Record<string, number> }>('/api/admin/dashboard'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/moderation'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/comments'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/cms/posts'),
      adminApi<{ overrides?: Array<Record<string, unknown>>; revisions?: Array<Record<string, unknown>> }>('/api/admin/wiki/overrides'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/users'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/auth/sessions'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/audit'),
      adminApi<{ items?: Array<{ key: string; value: unknown; updatedAt: string }> }>('/api/admin/settings'),
      adminApi<OpsOverviewPayload>('/api/admin/ops/overview'),
    ])
    if (d.ok && d.stats) setStats(d.stats)
    if (m.ok && m.items) setSubmissions(m.items)
    if (cm.ok && cm.items) setComments(cm.items)
    if (p.ok && p.items) setPosts(p.items)
    if (w.ok) {
      setWikiOverrides(w.overrides ?? [])
      setWikiRevisions(w.revisions ?? [])
    }
    if (u.ok && u.items) setUsers(u.items)
    if (s.ok && s.items) setSessions(s.items)
    if (a.ok && a.items) setAuditLogs(a.items)
    if (cfg.ok && cfg.items) setSettings(cfg.items)
    if (ops.ok && Array.isArray(ops.services)) {
      const svcs = ops.services
      setOpsSummary({
        loaded: true,
        available: true,
        updatedAt: ops.updatedAt,
        operationalCount: svcs.filter((x) => x.observed_state === 'operational').length,
        degradedCount: svcs.filter((x) => x.observed_state === 'degraded').length,
        offlineCount: svcs.filter((x) => x.observed_state === 'offline').length,
        totalCount: svcs.length,
        openIncidents: (ops.incidents ?? []).filter((inc) => inc.status === 'open').length,
      })
    } else {
      setOpsSummary((prev) => ({ ...prev, loaded: true, available: false }))
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  useEffect(() => {
    if (session.authenticated) {
      void loadWorkspaceData()
    }
  }, [session.authenticated, loadWorkspaceData])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    const data = await adminApi<{ requires2fa?: boolean }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Falha na autenticação.')
      return
    }
    setPassword('')
    await refreshSession()
    if (data.requires2fa) {
      setNotice('Credenciais validadas. Informe o código TOTP de 6 dígitos (2FA).')
    }
  }

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    const data = await adminApi('/api/admin/auth/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ code: totpCode }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Código 2FA inválido.')
      return
    }
    setTotpCode('')
    await refreshSession()
  }

  const handleLogout = async () => {
    await adminApi('/api/admin/auth/logout', { method: 'POST' })
    setSession({ authenticated: false, stage: 'anonymous', user: null })
  }

  const handleModerate = async (id: number, decision: 'approve' | 'reject') => {
    setError('')
    const data = await adminApi(`/api/admin/moderation/${id}/${decision}`, {
      method: 'POST',
      body: JSON.stringify({ note: decision === 'approve' ? 'Aprovado pela moderação.' : 'Rejeitado pela moderação.' }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Falha ao moderar.')
      return
    }
    setNotice(`Submissão #${id} marcada como ${decision === 'approve' ? 'aprovada' : 'rejeitada'}.`)
    await loadWorkspaceData()
  }

  const handleModerateComment = async (id: number, action: 'approve' | 'hide' | 'delete') => {
    setError('')
    const data = await adminApi(`/api/admin/comments/${id}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ note: `Admin action: ${action}` }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Falha ao moderar comentário.')
      return
    }
    setNotice(`Comentário #${id} atualizado (${action}).`)
    await loadWorkspaceData()
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!isSafeLocalMediaPath(postCoverImage)) {
      setError('Capa inválida: use apenas caminhos locais (/assets/..., /uploads/... ou /api/v1/public/media/...). URLs externas http(s) são bloqueadas pela política zero-hotlinks.')
      return
    }
    const data = await adminApi<{ id?: number }>('/api/admin/cms/posts', {
      method: 'POST',
      body: JSON.stringify({
        kind: postKind,
        title: postTitle,
        summary: postSummary,
        coverImage: postCoverImage.trim(),
        body: postBody,
        status: postStatus,
      }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Falha ao salvar publicação.')
      return
    }
    setPostTitle('')
    setPostSummary('')
    setPostCoverImage('')
    setPostBody('')
    setNotice(`Publicação #${String(data.id)} salva (${postStatus}). Alterações publicadas refletem automaticamente no Feed e no Portal V2.`)
    await loadWorkspaceData()
  }

  const handlePostStatus = async (id: number, status: string) => {
    const res = await adminApi(`/api/admin/cms/posts/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    })
    if (!res.ok) {
      setError(res.error ?? 'Falha ao atualizar status da publicação.')
      return
    }
    setNotice(`Publicação #${id} atualizada para "${status}".`)
    await loadWorkspaceData()
  }

  const handleRevokeSession = async (id: string) => {
    const res = await adminApi(`/api/admin/auth/sessions/${encodeURIComponent(id)}/revoke`, { method: 'POST' })
    if (!res.ok) {
      setError(res.error ?? 'Falha ao revogar sessão.')
      return
    }
    setNotice(`Sessão ${id.slice(0, 8)}… revogada.`)
    await loadWorkspaceData()
  }

  if (loading) {
    return (
      <main className="adm-login-wrap">
        <section className="adm-login-card">
          <p>{copy.checking}</p>
        </section>
      </main>
    )
  }

  if (!session.authenticated) {
    return (
      <main className="adm-login-wrap">
        <section className="adm-login-card" aria-label="KAOS Admin Authentication">
          <div className="adm-row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
            <div className="adm-lang-group" role="group" aria-label="Idioma">
              {(['pt', 'en', 'ru', 'es'] as const).map((lc) => (
                <button
                  key={lc}
                  type="button"
                  className={`adm-lang-btn ${lang === lc ? 'is-active' : ''}`}
                  aria-pressed={lang === lc}
                  onClick={() => switchAdminLang(lc)}
                >
                  {lc.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="adm-icon-btn"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
            >
              <KaosAdminIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            </button>
          </div>

          <div className="adm-brand" style={{ marginBottom: 20 }}>
            <div className="adm-brand-mark" style={{ width: 46, height: 46, background: 'transparent', borderColor: 'rgba(217, 182, 107, 0.52)', padding: 2 }}>
              <img
                src="/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp"
                alt="KAOS"
                width={42}
                height={42}
                style={{ width: 42, height: 42, objectFit: 'contain', display: 'block' }}
              />
            </div>
            <div className="adm-brand-text">
              <h1>KAOS ADMIN CONSOLE</h1>
              <small>{copy.sub}</small>
            </div>
          </div>

          {error && <div className="adm-alert error" role="alert">{error}</div>}
          {notice && <div className="adm-alert ok">{notice}</div>}

          {session.stage === 'pending_2fa' ? (
            <form onSubmit={handleVerify2fa}>
              <div className="adm-field">
                <label htmlFor="adm-totp">{copy.totpLabel}</label>
                <input
                  id="adm-totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  required
                />
              </div>
              <div className="adm-row">
                <button type="submit" className="adm-btn primary">{copy.verify2fa}</button>
                <button type="button" className="adm-btn" onClick={handleLogout}>{copy.cancel}</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLogin}>
              <div className="adm-field">
                <label htmlFor="adm-user">{copy.userLabel}</label>
                <input
                  id="adm-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="adm-field">
                <label htmlFor="adm-pass">{copy.passLabel}</label>
                <input
                  id="adm-pass"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="adm-btn primary" style={{ width: '100%' }}>
                {copy.authBtn}
              </button>
            </form>
          )}
        </section>
      </main>
    )
  }

  const filteredPosts = posts.filter((p) => {
    const q = cmsSearch.trim().toLowerCase()
    if (!q) return true
    return (
      String(p.title || '').toLowerCase().includes(q) ||
      String(p.summary || '').toLowerCase().includes(q) ||
      String(p.kind || '').toLowerCase().includes(q)
    )
  })

  return (
    <AdminShell
      tab={tab}
      onSelectTab={(next) => {
        setTab(next)
        setError('')
      }}
      lang={lang}
      onSwitchLang={switchAdminLang}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      copy={copy}
      user={session.user ?? null}
      pendingCount={stats.pendingSubmissions ?? 0}
      onLogout={() => void handleLogout()}
      onRefresh={() => void loadWorkspaceData()}
    >
      {error && (
        <div className="adm-alert error" role="alert">
          <span>{error}</span>
          <button type="button" className="adm-btn sm" onClick={() => setError('')}>Fechar</button>
        </div>
      )}
      {notice && (
        <div className="adm-alert ok">
          <span>{notice}</span>
          <button type="button" className="adm-btn sm" onClick={() => setNotice('')}>Fechar</button>
        </div>
      )}

      {tab === 'dashboard' && (
        <DashboardOverviewTab
          stats={stats}
          auditLogs={auditLogs}
          opsSummary={opsSummary}
          onNavigate={setTab}
        />
      )}

      {tab === 'operations' && (
        <LiveOperationsTab
          onNotice={(msg) => { setNotice(msg); setError('') }}
          onError={(msg) => setError(msg)}
        />
      )}

      {tab === 'site' && (
        <SiteManagerTab
          onNotice={(msg) => { setNotice(msg); setError('') }}
          onError={(msg) => setError(msg)}
        />
      )}

      {tab === 'supporters' && (
        <AdminSupportersTab
          onNotice={(msg) => { setNotice(msg); setError('') }}
          onError={(msg) => setError(msg)}
        />
      )}

      {tab === 'share' && <AdminShareTab />}

      {tab === 'cms' && (
        <>
          <section className="adm-card">
            <h3>Nova Publicação (Feed Oficial & Novidades do Portal V2)</h3>
            <form onSubmit={handleCreatePost}>
              <div className="adm-form-grid" style={{ marginBottom: 14 }}>
                <label>
                  Categoria
                  <select id="cms-kind" value={postKind} onChange={(e) => setPostKind(e.target.value)}>
                    <option value="news">Notícia</option>
                    <option value="patch-note">Patch Note</option>
                    <option value="update">Update</option>
                    <option value="guide">Guia Editorial</option>
                  </select>
                </label>
                <label>
                  Status Inicial
                  <select id="cms-status" value={postStatus} onChange={(e) => setPostStatus(e.target.value)}>
                    <option value="published">Publicar Agora</option>
                    <option value="draft">Rascunho</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Título *
                  <input id="cms-title" value={postTitle} onChange={(e) => setPostTitle(e.target.value)} required />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Resumo
                  <input id="cms-summary" value={postSummary} onChange={(e) => setPostSummary(e.target.value)} />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Imagem de Capa (somente caminho local: /assets/..., /uploads/... ou /api/v1/public/media/...)
                  <input
                    id="cms-cover"
                    placeholder="/assets/portal2/knowledge-clan-hall-retro.webp"
                    value={postCoverImage}
                    onChange={(e) => setPostCoverImage(e.target.value)}
                  />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Conteúdo
                  <textarea id="cms-body" rows={4} value={postBody} onChange={(e) => setPostBody(e.target.value)} />
                </label>
              </div>
              <button type="submit" className="adm-btn primary">Salvar Publicação</button>
            </form>
          </section>

          <section className="adm-card">
            <div className="adm-card-head">
              <h3>Publicações Cadastradas ({filteredPosts.length}/{posts.length})</h3>
              <input
                value={cmsSearch}
                onChange={(e) => setCmsSearch(e.target.value)}
                placeholder="Filtrar publicações…"
                style={{ width: 240 }}
              />
            </div>
            {filteredPosts.length === 0 ? (
              <AdminEmptyState icon="cms" title="Nenhuma publicação encontrada" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Tipo</th><th>Título</th><th>Status</th><th>Ações Controladas</th></tr></thead>
                  <tbody>
                    {filteredPosts.map((p) => (
                      <tr key={String(p.id)}>
                        <td><code>#{String(p.id)}</code></td>
                        <td>{String(p.kind)}</td>
                        <td><strong>{String(p.title)}</strong><div><small>{String(p.summary || '')}</small></div></td>
                        <td><AdminStatusBadge status={String(p.status)} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm ok" onClick={() => void handlePostStatus(Number(p.id), 'published')}>Publicar</button>
                            <button type="button" className="adm-btn sm" onClick={() => void handlePostStatus(Number(p.id), 'draft')}>Rascunho</button>
                            <button type="button" className="adm-btn sm danger" onClick={() => void handlePostStatus(Number(p.id), 'archived')}>Arquivar</button>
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

      {tab === 'wiki' && (
        <WikiManagerTab
          wikiOverrides={wikiOverrides}
          wikiRevisions={wikiRevisions}
          onReload={loadWorkspaceData}
          onNotice={(msg) => { setNotice(msg); setError('') }}
          onError={(msg) => setError(msg)}
        />
      )}

      {tab === 'media' && (
        <section className="adm-card">
          <h3>Mídias Enviadas e Validadas por SHA-256 ({submissions.filter((s) => Boolean(s.media_path)).length})</h3>
          {submissions.filter((s) => Boolean(s.media_path)).length === 0 ? (
            <AdminEmptyState icon="media" title="Nenhuma mídia comunitária enviada" />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>ID</th><th>Título</th><th>MIME</th><th>Tamanho</th><th>SHA-256</th><th>Status</th></tr></thead>
                <tbody>
                  {submissions.filter((s) => Boolean(s.media_path)).map((m) => (
                    <tr key={String(m.id)}>
                      <td><code>#{String(m.id)}</code></td>
                      <td>{String(m.title)}</td>
                      <td>{String(m.media_mime)}</td>
                      <td>{Math.round(Number(m.media_size_bytes || 0) / 1024)} KB</td>
                      <td><code>{String(m.media_sha256 || '').slice(0, 12)}…</code></td>
                      <td><AdminStatusBadge status={String(m.status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'moderation' && (
        <>
          <section className="adm-card">
            <h3>Contribuições Enviadas pelo Site Público ({submissions.length})</h3>
            {submissions.length === 0 ? (
              <AdminEmptyState icon="moderation" title="Nenhuma contribuição pendente" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Tipo</th><th>Título & Autor</th><th>Status</th><th>Ações</th></tr></thead>
                  <tbody>
                    {submissions.map((s) => (
                      <tr key={String(s.id)}>
                        <td><code>#{String(s.id)}</code></td>
                        <td>{String(s.kind)}</td>
                        <td>
                          <strong>{String(s.title)}</strong>
                          <div><small>{String(s.author_name)} · {String(s.entity_ref || 'Geral')}</small></div>
                          {Boolean(s.description) && <p style={{ margin: '4px 0 0' }}>{String(s.description)}</p>}
                          {Boolean(s.media_path) && (
                            <div style={{ marginTop: 6 }}>
                              <a href={String(s.media_path)} target="_blank" rel="noreferrer">
                                Visualizar mídia ({String(s.media_mime)})
                              </a>
                            </div>
                          )}
                        </td>
                        <td><AdminStatusBadge status={String(s.status)} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm ok" onClick={() => void handleModerate(Number(s.id), 'approve')}>Aprovar</button>
                            <button type="button" className="adm-btn sm danger" onClick={() => void handleModerate(Number(s.id), 'reject')}>Rejeitar</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="adm-card" data-testid="admin-comments-moderation">
            <h3>Moderação de Comentários da Wiki ({comments.length})</h3>
            {comments.length === 0 ? (
              <AdminEmptyState icon="moderation" title="Nenhum comentário registrado" />
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>ID</th><th>Entidade</th><th>Autor & Comentário</th><th>Status</th><th>Ações</th></tr></thead>
                  <tbody>
                    {comments.map((c) => (
                      <tr key={String(c.id)}>
                        <td><code>#{String(c.id)}</code></td>
                        <td><code>{String(c.entity_ref)}</code></td>
                        <td>
                          <strong>{String(c.author_nickname || 'Jogador')}</strong>
                          <p style={{ margin: '4px 0 0' }}>{String(c.body)}</p>
                        </td>
                        <td><AdminStatusBadge status={String(c.status)} /></td>
                        <td>
                          <div className="adm-row">
                            <button type="button" className="adm-btn sm ok" onClick={() => void handleModerateComment(Number(c.id), 'approve')}>Aprovar</button>
                            <button type="button" className="adm-btn sm" onClick={() => void handleModerateComment(Number(c.id), 'hide')}>Ocultar</button>
                            <button type="button" className="adm-btn sm danger" onClick={() => void handleModerateComment(Number(c.id), 'delete')}>Excluir</button>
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

      {tab === 'users' && (
        <>
          <section className="adm-card">
            <h3>Administradores & Permissões RBAC</h3>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Usuário</th><th>Função</th><th>2FA</th><th>Permissões</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={String(u.id)}>
                      <td><strong>{String(u.username)}</strong> ({String(u.display_name)})</td>
                      <td><AdminStatusBadge status="processing" label={String(u.role)} /></td>
                      <td><AdminStatusBadge status={u.totp_enabled ? 'operational' : 'degraded'} label={u.totp_enabled ? 'TOTP Ativo' : 'Inativo'} /></td>
                      <td><small>{Array.isArray(u.permissions) ? u.permissions.join(', ') : ''}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="adm-card">
            <h3>Sessões Administrativas Isoladas ({sessions.length})</h3>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Sessão</th><th>Usuário</th><th>Estágio</th><th>IP</th><th>Status</th><th>Ação</th></tr></thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={String(s.id)}>
                      <td><code>{String(s.id).slice(0, 8)}…</code></td>
                      <td>{String(s.username)}</td>
                      <td>{String(s.stage)}</td>
                      <td>{String(s.ip || '—')}</td>
                      <td><AdminStatusBadge status={s.revoked_at ? 'rejected' : 'operational'} label={s.revoked_at ? 'Revogada' : 'Ativa'} /></td>
                      <td>
                        {!s.revoked_at && (
                          <button type="button" className="adm-btn sm danger" onClick={() => setRevokeSessionId(String(s.id))}>
                            Revogar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'backups' && (
        <BackupsTab
          onNotice={(msg) => { setNotice(msg); setError('') }}
          onError={(msg) => setError(msg)}
        />
      )}

      {tab === 'audit' && (
        <section className="adm-card">
          <h3>Log Imutável de Atividades ({auditLogs.length})</h3>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Data</th><th>Ator</th><th>Ação</th><th>Alvo</th><th>IP</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={String(a.id)}>
                    <td><small>{String(a.created_at)}</small></td>
                    <td><strong>{String(a.actor_username)}</strong></td>
                    <td><code>{String(a.action)}</code></td>
                    <td>{String(a.target_type || '')} {String(a.target_id || '')}</td>
                    <td>{String(a.ip || '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'settings' && (
        <section className="adm-card">
          <h3>Políticas Operacionais e Segurança</h3>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Chave</th><th>Valor</th><th>Atualizado em</th></tr></thead>
              <tbody>
                {settings.map((st) => (
                  <tr key={st.key}>
                    <td><code>{st.key}</code></td>
                    <td><code>{JSON.stringify(st.value)}</code></td>
                    <td><small>{st.updatedAt}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <AdminConfirmDialog
        open={revokeSessionId !== null}
        title="Revogar sessão administrativa"
        message={`A sessão ${revokeSessionId?.slice(0, 8)}… será invalidada imediatamente.`}
        confirmLabel="Revogar sessão"
        danger
        onCancel={() => setRevokeSessionId(null)}
        onConfirm={() => {
          if (revokeSessionId) void handleRevokeSession(revokeSessionId)
          setRevokeSessionId(null)
        }}
      />
    </AdminShell>
  )
}
