import { useEffect, useState } from 'react'
import { GlobalForm, GlobalFormButton, GlobalFormField, GlobalSelect } from '../../components/forms'
import type { GoogleUserProfile } from '../../lib/googleAuth'
import { useI18n } from '../../lib/i18nContext'
import {
  fetchPlayerHubState,
  removeServerFavorite,
  type PlayerHubServerState,
} from '../../lib/playerHubClient'
import '../companion/player-hub-v2.css'

interface UserProfileHubProps {
  user: GoogleUserProfile | null
  initialTab?: string
  onUserUpdated: (user: GoogleUserProfile | null) => void
  onRequestGoogleAuth: (actionLabel: string) => void
  onNavigate: (to: string) => void
}

export function UserProfileHub({
  user,
  initialTab,
  onUserUpdated,
  onRequestGoogleAuth,
  onNavigate,
}: UserProfileHubProps) {
  const { locale } = useI18n()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'
  const [section, setSection] = useState<'profile' | 'settings'>(() => (initialTab === 'settings' ? 'settings' : 'profile'))
  const [hubSummary, setHubSummary] = useState<PlayerHubServerState | null>(null)

  const [nickname, setNickname] = useState(user?.publicNickname ?? '')
  const [serverName, setServerName] = useState(user?.serverName ?? '')
  const [mainClass, setMainClass] = useState(user?.mainClass ?? '')
  const [language, setLanguage] = useState<'pt' | 'en' | 'ru' | 'es'>(user?.language ?? 'pt')
  const [notifComments, setNotifComments] = useState(user?.notifications?.comments ?? true)
  const [notifUpdates, setNotifUpdates] = useState(user?.notifications?.updates ?? true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [favorites, setFavorites] = useState<Array<{ entity_type: string; entity_id: string; label: string; created_at: string }>>([])
  const [history, setHistory] = useState<{
    comments: Array<{ id: number; entity_ref: string; body: string; upvotes: number; created_at: string }>
    submissions: Array<{ id: number; kind: string; title: string; status: string; created_at: string }>
  }>({ comments: [], submissions: [] })

  useEffect(() => {
    setSection(initialTab === 'settings' ? 'settings' : 'profile')
  }, [initialTab])

  useEffect(() => {
    if (!user) return
    setNickname(user.publicNickname)
    setServerName(user.serverName)
    setMainClass(user.mainClass)
    setLanguage(user.language)
    setNotifComments(user.notifications?.comments ?? true)
    setNotifUpdates(user.notifications?.updates ?? true)

    void Promise.all([
      fetch('/api/v1/user/favorites', { credentials: 'include' }).then((r) => (r.ok ? r.json() : { items: [] })),
      fetch('/api/v1/user/history', { credentials: 'include' }).then((r) => (r.ok ? r.json() : { comments: [], submissions: [] })),
      fetchPlayerHubState().catch(() => null),
    ]).then(([fav, hist, hub]) => {
      setFavorites(fav.items ?? [])
      setHistory({ comments: hist.comments ?? [], submissions: hist.submissions ?? [] })
      if (hub) setHubSummary(hub)
    })
  }, [user])

  const guestCopy = {
    pt: {
      eyebrow: 'PERFIL & CONFIGURAÇÕES · DISCORD & GOOGLE',
      title: 'Acesse sua Conta KAOS Wiki',
      desc: 'Toda a Wiki permanece aberta para visitantes. Entre com Discord ou Google para gerenciar perfil público, personagens, favoritos e preferências.',
      cta: 'Entrar com Discord ou Google',
      reason: 'acessar seu perfil',
    },
    en: {
      eyebrow: 'PROFILE & SETTINGS · DISCORD & GOOGLE',
      title: 'Access your KAOS Wiki Account',
      desc: 'The entire Wiki remains open to visitors. Sign in with Discord or Google to manage your public profile, characters, favorites and preferences.',
      cta: 'Sign in with Discord or Google',
      reason: 'access your profile',
    },
    ru: {
      eyebrow: 'ПРОФИЛЬ И НАСТРОЙКИ · DISCORD И GOOGLE',
      title: 'Откройте аккаунт KAOS Wiki',
      desc: 'Вся Wiki открыта для гостей. Войдите через Discord или Google, чтобы управлять профилем, персонажами и настройками.',
      cta: 'Войти через Discord или Google',
      reason: 'открыть профиль',
    },
    es: {
      eyebrow: 'PERFIL Y CONFIGURACIÓN · DISCORD Y GOOGLE',
      title: 'Accede a tu Cuenta KAOS Wiki',
      desc: 'Toda la Wiki sigue abierta para visitantes. Inicia sesión con Discord o Google para gestionar perfil, personajes, favoritos y preferencias.',
      cta: 'Entrar con Discord o Google',
      reason: 'acceder a tu perfil',
    },
  }[lang]

  if (!user) {
    return (
      <div className="ph2-shell" id="catalogo">
        <section className="ph2-card" style={{ maxWidth: 640, margin: '24px auto', textAlign: 'center', padding: 28 }}>
          <span className="ph2-eyebrow">{guestCopy.eyebrow}</span>
          <h1 style={{ margin: '6px 0' }}>{guestCopy.title}</h1>
          <p className="muted">{guestCopy.desc}</p>
          <div className="ph2-btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="detail-action" onClick={() => onRequestGoogleAuth(guestCopy.reason)}>
              {guestCopy.cta}
            </button>
          </div>
        </section>
      </div>
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const resp = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publicNickname: nickname,
          serverName,
          mainClass,
          language,
          notifications: { comments: notifComments, updates: notifUpdates, moderation: true },
        }),
      })
      const json = (await resp.json()) as { ok?: boolean; user?: GoogleUserProfile; error?: string }
      if (resp.ok && json.ok && json.user) {
        onUserUpdated(json.user)
        setNotice({ tone: 'success', text: 'Alterações confirmadas e salvas no servidor.' })
      } else {
        setNotice({ tone: 'error', text: json.error ?? 'Erro ao salvar perfil no servidor.' })
      }
    } catch {
      setNotice({ tone: 'error', text: 'Falha de conexão ao salvar no servidor.' })
    } finally {
      setSaving(false)
    }
  }

  const handleExportLgpd = async () => {
    try {
      const resp = await fetch('/api/auth/account/export', { credentials: 'include' })
      if (!resp.ok) throw new Error('Falha ao exportar dados.')
      const json = await resp.json()
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `kaos-wiki-lgpd-export-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setNotice({ tone: 'success', text: 'Exportação LGPD concluída.' })
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Erro ao exportar dados.' })
    }
  }

  const handleDeleteAccount = async () => {
    if (!window.confirm('Confirmar exclusão permanente da conta e de todos os dados pessoais (LGPD)?')) return
    const resp = await fetch('/api/auth/account', { method: 'DELETE', credentials: 'include' })
    if (resp.ok) {
      onUserUpdated(null)
      onNavigate('/')
    }
  }

  return (
    <div className="ph2-shell" id="catalogo">
      <header className="ph2-topbar">
        <div className="ph2-identity">
          <div className="ph2-avatar" aria-hidden="true">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user.publicNickname.slice(0, 2).toUpperCase()}
          </div>
          <div className="ph2-identity-meta">
            <h1>{user.publicNickname}</h1>
            <div className="ph2-badges">
              <span className="ph2-badge is-sync">● Conta autenticada ({user.authProvider || 'OAuth'})</span>
              <span className="ph2-badge">Hierarquia: {user.clanRole || 'member'}</span>
              {hubSummary && <span className="ph2-badge">{hubSummary.characters.length} personagem(ns)</span>}
            </div>
          </div>
        </div>
        <div className="ph2-topbar-controls">
          <button type="button" className="detail-action" onClick={() => onNavigate('/companion')}>Meu Plano (Player Hub)</button>
          <button type="button" className="detail-action secondary" onClick={() => onNavigate('/companion/cp')}>Membros (Clã &amp; CP)</button>
        </div>
      </header>

      <nav className="ph2-tabs" aria-label="Seções da conta">
        <button
          type="button"
          className={`ph2-tab ${section === 'profile' ? 'is-active' : ''}`}
          onClick={() => {
            setSection('profile')
            window.history.replaceState({}, '', '/profile')
          }}
        >
          Meu perfil
        </button>
        <button
          type="button"
          className={`ph2-tab ${section === 'settings' ? 'is-active' : ''}`}
          onClick={() => {
            setSection('settings')
            window.history.replaceState({}, '', '/profile/settings')
          }}
        >
          Configurações &amp; Privacidade
        </button>
      </nav>

      {section === 'profile' ? (
        <div className="ph2-grid-2">
          <section className="ph2-card" aria-label="Identidade pública e resumo">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">IDENTIDADE PÚBLICA</span>
                <h2>Perfil na Comunidade</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => setSection('settings')}>Editar em Configurações →</button>
            </div>
            <ul className="ph2-list">
              <li className="ph2-list-item"><span>Apelido público</span><strong>{user.publicNickname}</strong></li>
              <li className="ph2-list-item"><span>Provedor ativo</span><strong>{user.authProvider || 'OAuth'}</strong></li>
              <li className="ph2-list-item"><span>Servidor</span><strong>{user.serverName || 'Não informado'}</strong></li>
              <li className="ph2-list-item"><span>Classe principal</span><strong>{user.mainClass || 'Não informada'}</strong></li>
              <li className="ph2-list-item"><span>Personagens no Player Hub</span><strong>{hubSummary?.characters.length ?? 0}</strong></li>
              <li className="ph2-list-item"><span>Clãs vinculados</span><strong>{hubSummary?.clans.length ?? 0}</strong></li>
            </ul>
          </section>

          <section className="ph2-card" aria-label="Favoritos e histórico de participação">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">FAVORITOS &amp; HISTÓRICO</span>
                <h2>Favoritos Salvos ({favorites.length})</h2>
              </div>
            </div>
            {favorites.length === 0 ? (
              <div className="ph2-empty">Nenhum favorito salvo ainda. Favorite itens, sets ou monstros na Enciclopédia.</div>
            ) : (
              <ul className="ph2-list">
                {favorites.map((f) => (
                  <li key={`${f.entity_type}:${f.entity_id}`} className="ph2-list-item">
                    <span><span className="ph2-badge">{f.entity_type}</span> <strong>{f.label || f.entity_id}</strong></span>
                    <button
                      type="button"
                      className="link-chip"
                      onClick={() =>
                        void removeServerFavorite({ entityType: f.entity_type, entityId: f.entity_id }).then((res) => setFavorites(res.items))
                      }
                    >
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <h3 style={{ margin: '10px 0 4px', fontSize: '0.95rem' }}>Meus Comentários ({history.comments.length})</h3>
            {history.comments.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>Nenhum comentário publicado ainda.</p>
            ) : (
              <ul className="ph2-list">
                {history.comments.map((c) => (
                  <li key={c.id} className="ph2-list-item">
                    <span><strong>{c.entity_ref}</strong>: {c.body}</span>
                    <span className="ph2-badge">{c.upvotes} votos</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="ph2-grid-2">
          <section aria-label="Configurações da conta">
            <GlobalForm
              eyebrow="CONFIGURAÇÕES DA CONTA"
              title="Preferências &amp; Notificações"
              subtitle={user.emailPrivate ? `Seu e-mail privado (${user.emailPrivate}) nunca é exibido publicamente.` : 'Conta vinculada sem exposição pública de e-mail.'}
              submitting={saving}
              onSubmit={handleSave}
              notice={notice ? { tone: notice.tone === 'error' ? 'error' : 'success', text: notice.text } : null}
            >
              <GlobalFormField label="Apelido Público" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={40} required />
              <GlobalFormField label="Servidor Interlude C6" value={serverName} onChange={(e) => setServerName(e.target.value)} maxLength={60} placeholder="Ex.: L2 Interlude x4" />
              <GlobalFormField label="Classe Principal" value={mainClass} onChange={(e) => setMainClass(e.target.value)} maxLength={60} placeholder="Ex.: Sagittarius, Archmage, Warsmith" />
              <GlobalSelect
                label="Idioma Preferido"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'pt' | 'en' | 'ru' | 'es')}
                options={[
                  { value: 'pt', label: 'Português (PT-BR)' },
                  { value: 'en', label: 'English (EN)' },
                  { value: 'ru', label: 'Русский (RU)' },
                  { value: 'es', label: 'Español (ES)' },
                ]}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                <input type="checkbox" checked={notifComments} onChange={(e) => setNotifComments(e.target.checked)} />
                <span>Receber notificações de respostas em comentários</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                <input type="checkbox" checked={notifUpdates} onChange={(e) => setNotifUpdates(e.target.checked)} />
                <span>Receber notificações de Patch Notes e Updates</span>
              </label>
              <div className="kaos-gf-actions">
                <GlobalFormButton type="submit" loading={saving} loadingLabel="Salvando no servidor…">
                  Salvar Preferências
                </GlobalFormButton>
              </div>
            </GlobalForm>
          </section>

          <section className="ph2-card" aria-label="Privacidade e LGPD">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">CONFORMIDADE LGPD</span>
                <h2>Exportação &amp; Exclusão de Conta</h2>
              </div>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Exporte todos os dados pessoais vinculados à sua conta em JSON (sem credenciais ou tokens) ou revogue e exclua permanentemente sua conta.
            </p>
            <div className="ph2-btn-row">
              <GlobalFormButton type="button" variant="secondary" onClick={() => void handleExportLgpd()}>
                Exportar Meus Dados (JSON · LGPD)
              </GlobalFormButton>
              <GlobalFormButton type="button" variant="danger" onClick={() => void handleDeleteAccount()}>
                Excluir Conta Permanentemente
              </GlobalFormButton>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
