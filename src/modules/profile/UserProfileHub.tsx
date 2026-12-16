import { useEffect, useState } from 'react'
import { GlobalForm, GlobalFormButton, GlobalFormField, GlobalSelect } from '../../components/forms'
import type { GoogleUserProfile } from '../../lib/googleAuth'
import { useI18n } from '../../lib/i18nContext'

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
  const guestCopy = {
    pt: {
      eyebrow: 'PERFIL & IDENTIDADE · DISCORD & GOOGLE (LÍDER)',
      title: 'Acesse seu Perfil KAOS Wiki',
      desc: 'Toda a Wiki e ferramentas continuam 100% livres para visitantes. Entre com Discord (jogadores) ou Google (líderes autorizados) para personalizar apelido, salvar favoritos, comentar e acompanhar contribuições.',
      cta: 'Entrar com Discord ou Google (Líder)',
      reason: 'acessar seu perfil',
    },
    en: {
      eyebrow: 'PROFILE & IDENTITY · DISCORD & GOOGLE (LEADER)',
      title: 'Access your KAOS Wiki Profile',
      desc: 'The entire Wiki and tools remain 100% open to visitors. Sign in with Discord (players) or Google (authorized leaders) to customize your nickname, save favorites, comment, and track contributions.',
      cta: 'Sign in with Discord or Google (Leader)',
      reason: 'access your profile',
    },
    ru: {
      eyebrow: 'ПРОФИЛЬ И ДОСТУП · DISCORD И GOOGLE (ЛИДЕР)',
      title: 'Откройте профиль KAOS Wiki',
      desc: 'Вся Wiki и инструменты остаются полностью открытыми для гостей. Войдите через Discord (игроки) или Google (подтвержденные лидеры), чтобы настроить никнейм, избранное и комментарии.',
      cta: 'Войти через Discord или Google (Лидер)',
      reason: 'открыть профиль',
    },
    es: {
      eyebrow: 'PERFIL E IDENTIDAD · DISCORD Y GOOGLE (LÍDER)',
      title: 'Accede a tu Perfil KAOS Wiki',
      desc: 'Toda la Wiki y herramientas siguen 100% abiertas para visitantes. Inicia sesión con Discord (jugadores) o Google (líderes autorizados) para personalizar tu apodo, favoritos y comentarios.',
      cta: 'Entrar con Discord o Google (Líder)',
      reason: 'acceder a tu perfil',
    },
  }[lang]
  const [nickname, setNickname] = useState(user?.publicNickname ?? '')
  const [serverName, setServerName] = useState(user?.serverName ?? '')
  const [mainClass, setMainClass] = useState(user?.mainClass ?? '')
  const [language, setLanguage] = useState<'pt' | 'en' | 'ru' | 'es'>(user?.language ?? 'pt')
  const [notifComments, setNotifComments] = useState(user?.notifications?.comments ?? true)
  const [notifUpdates, setNotifUpdates] = useState(user?.notifications?.updates ?? true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [favorites, setFavorites] = useState<Array<{ entity_type: string; entity_id: string; label: string; created_at: string }>>([])
  const [history, setHistory] = useState<{
    comments: Array<{ id: number; entity_ref: string; body: string; upvotes: number; created_at: string }>
    submissions: Array<{ id: number; kind: string; title: string; status: string; created_at: string }>
  }>({ comments: [], submissions: [] })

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
    ]).then(([fav, hist]) => {
      setFavorites(fav.items ?? [])
      setHistory({ comments: hist.comments ?? [], submissions: hist.submissions ?? [] })
    })
  }, [user])

  if (!user) {
    return (
      <div className="portal-page" id="catalogo">
        <section className="panel" style={{ maxWidth: 640, margin: '0 auto', textAlign: 'center', padding: 28 }}>
          <span className="eyebrow">{guestCopy.eyebrow}</span>
          <h3>{guestCopy.title}</h3>
          <p className="muted">{guestCopy.desc}</p>
          <button type="button" className="detail-action" onClick={() => onRequestGoogleAuth(guestCopy.reason)}>
            {guestCopy.cta}
          </button>
        </section>
      </div>
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice('')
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
        setNotice('Preferências salvas com sucesso.')
      } else {
        setNotice(json.error ?? 'Erro ao salvar perfil.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!window.confirm('Confirmar exclusão permanente da conta e de todos os dados pessoais (LGPD)?')) return
    const resp = await fetch('/api/auth/account', { method: 'DELETE', credentials: 'include' })
    if (resp.ok) {
      onUserUpdated(null)
      onNavigate('/portal')
    }
  }

  return (
    <div className="portal-page" id="catalogo">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: 18 }}>
        <section aria-label="Personalização de perfil">
          <GlobalForm
            eyebrow="PERFIL INTERNO · PRIVACIDADE LGPD"
            title={initialTab === 'settings' ? 'Configurações & Privacidade' : 'Meu Perfil Público'}
            subtitle={`Seu e-mail privado (${user.emailPrivate}) nunca é exibido publicamente.`}
            submitting={saving}
            onSubmit={handleSave}
            notice={notice ? { tone: 'success', text: notice } : null}
          >
            <GlobalFormField
              label="Apelido Público"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={40}
              required
            />
            <GlobalFormField
              label="Servidor Interlude C6 em que joga"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              maxLength={60}
              placeholder="Ex.: L2 Interlude x4"
            />
            <GlobalFormField
              label="Classe Principal"
              value={mainClass}
              onChange={(e) => setMainClass(e.target.value)}
              maxLength={60}
              placeholder="Ex.: Sagittarius, Archmage, Warsmith"
            />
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
              <GlobalFormButton type="submit" loading={saving} loadingLabel="Salvando…">
                Salvar Preferências
              </GlobalFormButton>
            </div>
          </GlobalForm>

          <div className="kaos-gf-panel" style={{ marginTop: 16 }}>
            <div className="kaos-gf-header">
              <h3 className="kaos-gf-title">Conformidade LGPD</h3>
              <p className="kaos-gf-subtitle">
                Você pode revogar sua conta e remover seus dados pessoais, comentários, votos e favoritos a qualquer momento.
              </p>
            </div>
            <div className="kaos-gf-actions">
              <GlobalFormButton type="button" variant="danger" onClick={handleDeleteAccount}>
                Excluir Minha Conta Permanentemente (LGPD)
              </GlobalFormButton>
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Favoritos e histórico de participação">
          <span className="eyebrow">FAVORITOS &amp; HISTÓRICO DE PARTICIPAÇÃO</span>
          <h3 style={{ margin: '2px 0 8px' }}>Favoritos Salvos ({favorites.length})</h3>
          {favorites.length === 0 ? (
            <p className="muted">Nenhum favorito salvo ainda.</p>
          ) : (
            <ul>
              {favorites.map((f) => (
                <li key={`${f.entity_type}:${f.entity_id}`}>
                  <strong>{f.label || `${f.entity_type} #${f.entity_id}`}</strong>
                </li>
              ))}
            </ul>
          )}

          <h4 style={{ marginTop: 16 }}>Meus Comentários ({history.comments.length})</h4>
          {history.comments.length === 0 ? (
            <p className="muted">Nenhum comentário publicado ainda.</p>
          ) : (
            <ul>
              {history.comments.map((c) => (
                <li key={c.id}>
                  <strong>{c.entity_ref}</strong>: {c.body} ({c.upvotes} votos)
                </li>
              ))}
            </ul>
          )}

          <h4 style={{ marginTop: 16 }}>Minhas Contribuições ({history.submissions.length})</h4>
          {history.submissions.length === 0 ? (
            <p className="muted">Nenhuma contribuição enviada ainda.</p>
          ) : (
            <ul>
              {history.submissions.map((s) => (
                <li key={s.id}>
                  <strong>{s.title}</strong> ({s.kind}) — <em>{s.status}</em>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
