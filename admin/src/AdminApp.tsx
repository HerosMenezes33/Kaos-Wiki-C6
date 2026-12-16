import { useCallback, useEffect, useState } from 'react'
import { AdminShareTab } from './AdminShareTab'
import { AdminSupportersTab } from './AdminSupportersTab'

type AdminTab = 'dashboard' | 'moderation' | 'cms' | 'wiki' | 'supporters' | 'share' | 'media' | 'users' | 'audit' | 'settings'
type AdminLang = 'pt' | 'en' | 'ru' | 'es'

const ADMIN_LOCALE_KEY = 'kaos-atlas:locale:v1'

function loadAdminLang(): AdminLang {
  try {
    const raw = (window.localStorage.getItem(ADMIN_LOCALE_KEY) || 'pt-BR').toLowerCase()
    if (raw.startsWith('en')) return 'en'
    if (raw.startsWith('ru')) return 'ru'
    if (raw.startsWith('es')) return 'es'
  } catch {
    // ignore
  }
  return 'pt'
}

const ADMIN_I18N: Record<
  AdminLang,
  {
    sub: string
    checking: string
    userLabel: string
    passLabel: string
    authBtn: string
    totpLabel: string
    verify2fa: string
    cancel: string
    logout: string
    tabs: Record<AdminTab, string>
    titles: Record<AdminTab, string>
  }
> = {
  pt: {
    sub: 'Subdomínio Administrativo Isolado · 2FA Obrigatório · noindex',
    checking: 'Verificando sessão administrativa isolada…',
    userLabel: 'Usuário administrativo',
    passLabel: 'Senha',
    authBtn: 'Autenticar (Etapa 1/2)',
    totpLabel: 'Código 2FA (TOTP 6 dígitos)',
    verify2fa: 'Confirmar 2FA e Entrar',
    cancel: 'Cancelar',
    logout: 'Encerrar Sessão Admin',
    tabs: {
      dashboard: 'Dashboard',
      moderation: 'Moderação',
      cms: 'CMS & Publicações',
      wiki: 'Edição da Wiki & Revisões',
      supporters: 'Apoiadores & Banners',
      share: 'Share & Embed',
      media: 'Mídia & Uploads',
      users: 'Usuários & Sessões',
      audit: 'Auditoria',
      settings: 'Configurações',
    },
    titles: {
      dashboard: 'Dashboard Administrativo',
      moderation: 'Fila de Moderação Comunitária',
      cms: 'CMS — Notícias, Patch Notes & Updates',
      wiki: 'Edição Direta da Wiki & Histórico de Revisões',
      supporters: 'Apoiadores — Servidores Parceiros, Hall of Clans & Banners',
      share: 'Share & Embed Engine — Snapshots, Cache & Revogação',
      media: 'Gerenciamento de Mídia',
      users: 'Usuários, Permissões & Sessões Ativas',
      audit: 'Registro de Auditoria',
      settings: 'Configurações do Sistema',
    },
  },
  en: {
    sub: 'Isolated Admin Subdomain · Mandatory 2FA · noindex',
    checking: 'Verifying isolated admin session…',
    userLabel: 'Admin username',
    passLabel: 'Password',
    authBtn: 'Sign In (Step 1/2)',
    totpLabel: '2FA Code (6-digit TOTP)',
    verify2fa: 'Verify 2FA & Enter',
    cancel: 'Cancel',
    logout: 'Sign Out Admin',
    tabs: {
      dashboard: 'Dashboard',
      moderation: 'Moderation',
      cms: 'CMS & Publications',
      wiki: 'Wiki Editing & Revisions',
      supporters: 'Supporters & Banners',
      share: 'Share & Embed',
      media: 'Media & Uploads',
      users: 'Users & Sessions',
      audit: 'Audit Log',
      settings: 'Settings',
    },
    titles: {
      dashboard: 'Admin Dashboard',
      moderation: 'Community Moderation Queue',
      cms: 'CMS — News, Patch Notes & Updates',
      wiki: 'Direct Wiki Editing & Revision History',
      supporters: 'Supporters — Partner Servers, Hall of Clans & Banners',
      share: 'Share & Embed Engine — Snapshots, Cache & Revocation',
      media: 'Media Management',
      users: 'Users, Permissions & Active Sessions',
      audit: 'Audit Log',
      settings: 'System Settings',
    },
  },
  ru: {
    sub: 'Изолированная админ-панель · Обязательный 2FA · noindex',
    checking: 'Проверка изолированной админ-сессии…',
    userLabel: 'Логин администратора',
    passLabel: 'Пароль',
    authBtn: 'Войти (Шаг 1/2)',
    totpLabel: 'Код 2FA (6 цифр TOTP)',
    verify2fa: 'Подтвердить 2FA',
    cancel: 'Отмена',
    logout: 'Выйти из админ-панели',
    tabs: {
      dashboard: 'Панель',
      moderation: 'Модерация',
      cms: 'CMS и публикации',
      wiki: 'Редактор Wiki и ревизии',
      supporters: 'Партнёры и баннеры',
      share: 'Share & Embed',
      media: 'Медиа и загрузки',
      users: 'Пользователи и сессии',
      audit: 'Журнал аудита',
      settings: 'Настройки',
    },
    titles: {
      dashboard: 'Административная панель',
      moderation: 'Очередь модерации сообщества',
      cms: 'CMS — Новости, патчноуты и обновления',
      wiki: 'Прямое редактирование Wiki и история правок',
      supporters: 'Партнёры — Серверы, Hall of Clans и баннеры',
      share: 'Share & Embed Engine — Снапшоты, кэш и отзыв',
      media: 'Управление медиафайлами',
      users: 'Пользователи, права и активные сессии',
      audit: 'Журнал аудита',
      settings: 'Настройки системы',
    },
  },
  es: {
    sub: 'Subdominio Administrativo Aislado · 2FA Obligatorio · noindex',
    checking: 'Verificando sesión administrativa aislada…',
    userLabel: 'Usuario administrativo',
    passLabel: 'Contraseña',
    authBtn: 'Autenticar (Paso 1/2)',
    totpLabel: 'Código 2FA (TOTP 6 dígitos)',
    verify2fa: 'Confirmar 2FA y Entrar',
    cancel: 'Cancelar',
    logout: 'Cerrar Sesión Admin',
    tabs: {
      dashboard: 'Dashboard',
      moderation: 'Moderación',
      cms: 'CMS y Publicaciones',
      wiki: 'Edición Wiki y Revisiones',
      supporters: 'Colaboradores y Banners',
      share: 'Share & Embed',
      media: 'Medios y Cargas',
      users: 'Usuarios y Sesiones',
      audit: 'Auditoría',
      settings: 'Configuración',
    },
    titles: {
      dashboard: 'Panel Administrativo',
      moderation: 'Cola de Moderación Comunitaria',
      cms: 'CMS — Noticias, Notas de Parche y Updates',
      wiki: 'Edición Directa de la Wiki e Historial',
      supporters: 'Colaboradores — Servidores, Hall of Clans y Banners',
      share: 'Share & Embed Engine — Snapshots, Caché y Revocación',
      media: 'Gestión de Medios',
      users: 'Usuarios, Permisos y Sesiones Activas',
      audit: 'Registro de Auditoría',
      settings: 'Configuración del Sistema',
    },
  },
}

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

async function adminApi<T = Record<string, unknown>>(path: string, init?: RequestInit): Promise<T & { ok: boolean; error?: string }> {
  const resp = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  return (await resp.json()) as T & { ok: boolean; error?: string }
}

export function AdminApp() {
  const [lang, setLang] = useState<AdminLang>(loadAdminLang)
  const copy = ADMIN_I18N[lang]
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

  // Login + 2FA form state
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

  // CMS form
  const [postKind, setPostKind] = useState('news')
  const [postTitle, setPostTitle] = useState('')
  const [postSummary, setPostSummary] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postStatus, setPostStatus] = useState('published')

  // Wiki editor form
  const [wikiEntityType, setWikiEntityType] = useState('quest')
  const [wikiEntityId, setWikiEntityId] = useState('350')
  const [wikiField, setWikiField] = useState('editorial_note')
  const [wikiValue, setWikiValue] = useState('')
  const [wikiReason, setWikiReason] = useState('')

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
    const [d, m, cm, p, w, u, s, a, cfg] = await Promise.all([
      adminApi<{ stats?: Record<string, number> }>('/api/admin/dashboard'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/moderation'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/comments'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/cms/posts'),
      adminApi<{ overrides?: Array<Record<string, unknown>>; revisions?: Array<Record<string, unknown>> }>('/api/admin/wiki/overrides'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/users'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/auth/sessions'),
      adminApi<{ items?: Array<Record<string, unknown>> }>('/api/admin/audit'),
      adminApi<{ items?: Array<{ key: string; value: unknown; updatedAt: string }> }>('/api/admin/settings'),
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
    const data = await adminApi('/api/admin/auth/login', {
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
    const data = await adminApi('/api/admin/cms/posts', {
      method: 'POST',
      body: JSON.stringify({
        kind: postKind,
        title: postTitle,
        summary: postSummary,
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
    setPostBody('')
    setNotice(`Publicação #${String(data.id)} salva (${postStatus}). Alterações publicadas aparecem automaticamente no site público.`)
    await loadWorkspaceData()
  }

  const handlePostStatus = async (id: number, status: string) => {
    await adminApi(`/api/admin/cms/posts/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    })
    await loadWorkspaceData()
  }

  const handleSaveWikiOverride = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const data = await adminApi('/api/admin/wiki/overrides', {
      method: 'POST',
      body: JSON.stringify({
        entityType: wikiEntityType,
        entityId: wikiEntityId,
        fieldName: wikiField,
        valueText: wikiValue,
        reason: wikiReason,
      }),
    })
    if (!data.ok) {
      setError(data.error ?? 'Erro ao salvar revisão.')
      return
    }
    setWikiValue('')
    setWikiReason('')
    setNotice('Alteração na Wiki salva e publicada automaticamente com histórico de revisão.')
    await loadWorkspaceData()
  }

  const handleRevokeSession = async (id: string) => {
    await adminApi(`/api/admin/auth/sessions/${encodeURIComponent(id)}/revoke`, { method: 'POST' })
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginBottom: 10 }}>
            {(['pt', 'en', 'ru', 'es'] as const).map((lc) => (
              <button
                key={lc}
                type="button"
                className={`adm-btn ${lang === lc ? 'primary' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11 }}
                aria-pressed={lang === lc}
                onClick={() => switchAdminLang(lc)}
              >
                {lc.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="adm-brand">
            <div className="adm-brand-mark">K</div>
            <div>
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
              <button type="submit" className="adm-btn primary">{copy.authBtn}</button>
            </form>
          )}
        </section>
      </main>
    )
  }

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <div className="adm-brand-mark">K</div>
          <div>
            <h1>KAOS ADMIN</h1>
            <small>{session.user?.displayName} ({session.user?.role})</small>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 4, margin: '8px 0 12px' }} role="group" aria-label="Admin language">
          {(['pt', 'en', 'ru', 'es'] as const).map((lc) => (
            <button
              key={lc}
              type="button"
              className={`adm-btn ${lang === lc ? 'primary' : ''}`}
              style={{ flex: 1, padding: '4px 6px', fontSize: 11 }}
              aria-pressed={lang === lc}
              onClick={() => switchAdminLang(lc)}
            >
              {lc.toUpperCase()}
            </button>
          ))}
        </div>
        <nav className="adm-nav" aria-label="Admin navigation">
          <button type="button" className={tab === 'dashboard' ? 'is-active' : ''} onClick={() => setTab('dashboard')}>
            <span>{copy.tabs.dashboard}</span>
          </button>
          <button type="button" className={tab === 'moderation' ? 'is-active' : ''} onClick={() => setTab('moderation')}>
            <span>{copy.tabs.moderation}</span>
            <span className="adm-badge pending">{stats.pendingSubmissions ?? 0}</span>
          </button>
          <button type="button" className={tab === 'cms' ? 'is-active' : ''} onClick={() => setTab('cms')}>
            <span>{copy.tabs.cms}</span>
          </button>
          <button type="button" className={tab === 'wiki' ? 'is-active' : ''} onClick={() => setTab('wiki')}>
            <span>{copy.tabs.wiki}</span>
          </button>
          <button type="button" className={tab === 'supporters' ? 'is-active' : ''} onClick={() => setTab('supporters')}>
            <span>{copy.tabs.supporters}</span>
          </button>
          <button type="button" className={tab === 'share' ? 'is-active' : ''} onClick={() => setTab('share')}>
            <span>{copy.tabs.share}</span>
          </button>
          <button type="button" className={tab === 'media' ? 'is-active' : ''} onClick={() => setTab('media')}>
            <span>{copy.tabs.media}</span>
          </button>
          <button type="button" className={tab === 'users' ? 'is-active' : ''} onClick={() => setTab('users')}>
            <span>{copy.tabs.users}</span>
          </button>
          <button type="button" className={tab === 'audit' ? 'is-active' : ''} onClick={() => setTab('audit')}>
            <span>{copy.tabs.audit}</span>
          </button>
          <button type="button" className={tab === 'settings' ? 'is-active' : ''} onClick={() => setTab('settings')}>
            <span>{copy.tabs.settings}</span>
          </button>
        </nav>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" className="adm-btn danger" style={{ width: '100%' }} onClick={handleLogout}>
            {copy.logout}
          </button>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-topbar">
          <h2>{copy.titles[tab]}</h2>
          <span className="adm-badge approved">2FA · {lang.toUpperCase()}</span>
        </header>

        {error && <div className="adm-alert error" role="alert">{error}</div>}
        {notice && <div className="adm-alert ok">{notice}</div>}

        {tab === 'dashboard' && (
          <section className="adm-kpi-grid" aria-label="Indicadores administrativos">
            <div className="adm-kpi"><span>Pendentes de Moderação</span><strong>{stats.pendingSubmissions ?? 0}</strong></div>
            <div className="adm-kpi"><span>Contribuições Aprovadas</span><strong>{stats.approvedSubmissions ?? 0}</strong></div>
            <div className="adm-kpi"><span>Publicações no Feed</span><strong>{stats.publishedPosts ?? 0}</strong></div>
            <div className="adm-kpi"><span>Edições da Wiki</span><strong>{stats.wikiOverrides ?? 0}</strong></div>
            <div className="adm-kpi"><span>Revisões Registradas</span><strong>{stats.wikiRevisions ?? 0}</strong></div>
            <div className="adm-kpi"><span>Sessões Admin Ativas</span><strong>{stats.activeSessions ?? 0}</strong></div>
          </section>
        )}

        {tab === 'moderation' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="adm-card">
            <h3>Contribuições Enviadas pelo Site Público ({submissions.length})</h3>
            {submissions.length === 0 ? (
              <p>Nenhuma contribuição comunitária registrada.</p>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr><th>ID</th><th>Tipo</th><th>Título & Autor</th><th>Status</th><th>Ações</th></tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={String(s.id)}>
                      <td>#{String(s.id)}</td>
                      <td>{String(s.kind)}</td>
                      <td>
                        <strong>{String(s.title)}</strong>
                        <div><small>{String(s.author_name)} · {String(s.entity_ref || 'Geral')}</small></div>
                        {Boolean(s.description) && <p style={{ margin: '4px 0 0' }}>{String(s.description)}</p>}
                        {Boolean(s.media_path) && (
                          <div style={{ marginTop: 6 }}>
                            <a href={String(s.media_path)} target="_blank" rel="noreferrer" style={{ color: '#6cb6ff' }}>
                              Visualizar mídia ({String(s.media_mime)})
                            </a>
                          </div>
                        )}
                      </td>
                      <td><span className={`adm-badge ${String(s.status)}`}>{String(s.status)}</span></td>
                      <td>
                        <div className="adm-row">
                          <button type="button" className="adm-btn ok" onClick={() => handleModerate(Number(s.id), 'approve')}>Aprovar</button>
                          <button type="button" className="adm-btn danger" onClick={() => handleModerate(Number(s.id), 'reject')}>Rejeitar</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="adm-card" data-testid="admin-comments-moderation">
            <h3>Moderação de Comentários da Wiki ({comments.length})</h3>
            {comments.length === 0 ? (
              <p>Nenhum comentário registrado.</p>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr><th>ID</th><th>Entidade</th><th>Autor & Comentário</th><th>Status</th><th>Ações</th></tr>
                </thead>
                <tbody>
                  {comments.map((c) => (
                    <tr key={String(c.id)}>
                      <td>#{String(c.id)}</td>
                      <td><code>{String(c.entity_ref)}</code></td>
                      <td>
                        <strong>{String(c.author_nickname || 'Jogador')}</strong>
                        <p style={{ margin: '4px 0 0' }}>{String(c.body)}</p>
                      </td>
                      <td><span className={`adm-badge ${String(c.status)}`}>{String(c.status)}</span></td>
                      <td>
                        <div className="adm-row">
                          <button type="button" className="adm-btn ok" onClick={() => void handleModerateComment(Number(c.id), 'approve')}>Aprovar</button>
                          <button type="button" className="adm-btn" onClick={() => void handleModerateComment(Number(c.id), 'hide')}>Ocultar</button>
                          <button type="button" className="adm-btn danger" onClick={() => void handleModerateComment(Number(c.id), 'delete')}>Excluir</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          </div>
        )}

        {tab === 'cms' && (
          <>
            <section className="adm-card">
              <h3>Nova Publicação (Reflete Automaticamente no Site Público)</h3>
              <form onSubmit={handleCreatePost}>
                <div className="adm-row">
                  <div className="adm-field" style={{ flex: 1 }}>
                    <label htmlFor="cms-kind">Categoria</label>
                    <select id="cms-kind" value={postKind} onChange={(e) => setPostKind(e.target.value)}>
                      <option value="news">Notícia</option>
                      <option value="patch-note">Patch Note</option>
                      <option value="update">Update</option>
                      <option value="guide">Guia Editorial</option>
                    </select>
                  </div>
                  <div className="adm-field" style={{ flex: 1 }}>
                    <label htmlFor="cms-status">Status</label>
                    <select id="cms-status" value={postStatus} onChange={(e) => setPostStatus(e.target.value)}>
                      <option value="published">Publicar Agora</option>
                      <option value="draft">Rascunho</option>
                    </select>
                  </div>
                </div>
                <div className="adm-field">
                  <label htmlFor="cms-title">Título</label>
                  <input id="cms-title" value={postTitle} onChange={(e) => setPostTitle(e.target.value)} required />
                </div>
                <div className="adm-field">
                  <label htmlFor="cms-summary">Resumo</label>
                  <input id="cms-summary" value={postSummary} onChange={(e) => setPostSummary(e.target.value)} />
                </div>
                <div className="adm-field">
                  <label htmlFor="cms-body">Conteúdo</label>
                  <textarea id="cms-body" rows={4} value={postBody} onChange={(e) => setPostBody(e.target.value)} />
                </div>
                <button type="submit" className="adm-btn primary">Salvar Publicação</button>
              </form>
            </section>
            <section className="adm-card">
              <h3>Publicações Cadastradas ({posts.length})</h3>
              <table className="adm-table">
                <thead><tr><th>ID</th><th>Tipo</th><th>Título</th><th>Status</th><th>Ações</th></tr></thead>
                <tbody>
                  {posts.map((p) => (
                    <tr key={String(p.id)}>
                      <td>#{String(p.id)}</td>
                      <td>{String(p.kind)}</td>
                      <td><strong>{String(p.title)}</strong><div><small>{String(p.summary || '')}</small></div></td>
                      <td><span className={`adm-badge ${String(p.status)}`}>{String(p.status)}</span></td>
                      <td>
                        <div className="adm-row">
                          <button type="button" className="adm-btn ok" onClick={() => handlePostStatus(Number(p.id), 'published')}>Publicar</button>
                          <button type="button" className="adm-btn" onClick={() => handlePostStatus(Number(p.id), 'archived')}>Arquivar</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {tab === 'wiki' && (
          <>
            <section className="adm-card">
              <h3>Editar Entidade da Wiki (Sem Novo Deploy)</h3>
              <form onSubmit={handleSaveWikiOverride}>
                <div className="adm-row">
                  <div className="adm-field" style={{ flex: 1 }}>
                    <label htmlFor="w-type">Tipo</label>
                    <select id="w-type" value={wikiEntityType} onChange={(e) => setWikiEntityType(e.target.value)}>
                      <option value="quest">Quest</option>
                      <option value="monster">Monstro</option>
                      <option value="item">Item</option>
                      <option value="skill">Skill</option>
                      <option value="npc">NPC</option>
                    </select>
                  </div>
                  <div className="adm-field" style={{ flex: 1 }}>
                    <label htmlFor="w-id">ID Canônico</label>
                    <input id="w-id" value={wikiEntityId} onChange={(e) => setWikiEntityId(e.target.value)} required />
                  </div>
                  <div className="adm-field" style={{ flex: 1 }}>
                    <label htmlFor="w-field">Campo</label>
                    <input id="w-field" value={wikiField} onChange={(e) => setWikiField(e.target.value)} required />
                  </div>
                </div>
                <div className="adm-field">
                  <label htmlFor="w-val">Valor / Nota Oficial</label>
                  <textarea id="w-val" rows={3} value={wikiValue} onChange={(e) => setWikiValue(e.target.value)} required />
                </div>
                <div className="adm-field">
                  <label htmlFor="w-reason">Motivo da Revisão</label>
                  <input id="w-reason" value={wikiReason} onChange={(e) => setWikiReason(e.target.value)} />
                </div>
                <button type="submit" className="adm-btn primary">Salvar e Publicar na Wiki</button>
              </form>
            </section>
            <section className="adm-card">
              <h3>Revisões Recentes ({wikiRevisions.length}) · Overrides Ativos ({wikiOverrides.length})</h3>
              <table className="adm-table">
                <thead><tr><th>Entidade</th><th>Campo</th><th>Novo Valor</th><th>Motivo</th><th>Data</th></tr></thead>
                <tbody>
                  {wikiRevisions.map((r) => (
                    <tr key={String(r.id)}>
                      <td>{String(r.entity_type)} #{String(r.entity_id)}</td>
                      <td>{String(r.field_name)}</td>
                      <td>{String(r.new_value)}</td>
                      <td>{String(r.reason || '—')}</td>
                      <td><small>{String(r.created_at)}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {tab === 'supporters' && (
          <AdminSupportersTab
            onNotice={(msg) => {
              setNotice(msg)
              setError('')
            }}
            onError={(msg) => {
              setError(msg)
            }}
          />
        )}

        {tab === 'media' && (
          <section className="adm-card">
            <h3>Mídias Enviadas ({submissions.filter((s) => Boolean(s.media_path)).length})</h3>
            <table className="adm-table">
              <thead><tr><th>ID</th><th>Título</th><th>MIME</th><th>Tamanho</th><th>SHA-256</th><th>Status</th></tr></thead>
              <tbody>
                {submissions.filter((s) => Boolean(s.media_path)).map((m) => (
                  <tr key={String(m.id)}>
                    <td>#{String(m.id)}</td>
                    <td>{String(m.title)}</td>
                    <td>{String(m.media_mime)}</td>
                    <td>{Math.round(Number(m.media_size_bytes || 0) / 1024)} KB</td>
                    <td><code>{String(m.media_sha256 || '').slice(0, 12)}…</code></td>
                    <td><span className={`adm-badge ${String(m.status)}`}>{String(m.status)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === 'users' && (
          <>
            <section className="adm-card">
              <h3>Administradores & Permissões</h3>
              <table className="adm-table">
                <thead><tr><th>Usuário</th><th>Função</th><th>2FA</th><th>Permissões</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={String(u.id)}>
                      <td><strong>{String(u.username)}</strong> ({String(u.display_name)})</td>
                      <td>{String(u.role)}</td>
                      <td>{u.totp_enabled ? 'TOTP Ativo' : 'Inativo'}</td>
                      <td><small>{Array.isArray(u.permissions) ? u.permissions.join(', ') : ''}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="adm-card">
              <h3>Sessões Administrativas Isoladas ({sessions.length})</h3>
              <table className="adm-table">
                <thead><tr><th>Sessão</th><th>Usuário</th><th>Estágio</th><th>IP</th><th>Status</th><th>Ação</th></tr></thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={String(s.id)}>
                      <td><code>{String(s.id).slice(0, 8)}…</code></td>
                      <td>{String(s.username)}</td>
                      <td>{String(s.stage)}</td>
                      <td>{String(s.ip || '—')}</td>
                      <td>{s.revoked_at ? 'Revogada' : 'Ativa'}</td>
                      <td>
                        {!s.revoked_at && (
                          <button type="button" className="adm-btn danger" onClick={() => handleRevokeSession(String(s.id))}>
                            Revogar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {tab === 'audit' && (
          <section className="adm-card">
            <h3>Log Imutável de Atividades ({auditLogs.length})</h3>
            <table className="adm-table">
              <thead><tr><th>Data</th><th>Ator</th><th>Ação</th><th>Alvo</th><th>IP</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={String(a.id)}>
                    <td><small>{String(a.created_at)}</small></td>
                    <td>{String(a.actor_username)}</td>
                    <td><code>{String(a.action)}</code></td>
                    <td>{String(a.target_type || '')} {String(a.target_id || '')}</td>
                    <td>{String(a.ip || '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === 'share' && <AdminShareTab />}

        {tab === 'settings' && (
          <section className="adm-card">
            <h3>Políticas Operacionais e Segurança</h3>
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
          </section>
        )}
      </main>
    </div>
  )
}
