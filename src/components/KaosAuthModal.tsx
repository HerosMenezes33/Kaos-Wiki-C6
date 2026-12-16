import { useEffect } from 'react'
import {
  buildDiscordSignInUrl,
  buildGoogleSignInUrl,
  saveAuthReturnContext,
  type AuthProvidersStatus,
} from '../lib/googleAuth'
import { useI18n } from '../lib/i18nContext'

interface AuthModalCopy {
  eyebrow: string
  title: string
  close: string
  publicAccessNote: string
  reasonPrefix: string
  reasonSuffix: string
  discordBtn: string
  discordSub: string
  discordPending: string
  divider: string
  googleLeaderBtn: string
  googleLeaderSub: string
  googlePending: string
  hierarchyTitle: string
  hierarchyRoles: string
  leaderGuardNote: string
  privacyNote: string
}

const AUTH_COPY: Record<'pt' | 'en' | 'ru' | 'es', AuthModalCopy> = {
  pt: {
    eyebrow: 'KAOS WIKI · ACESSO DE MEMBROS',
    title: 'Entrar no KAOS Wiki',
    close: 'Fechar',
    publicAccessNote:
      'A consulta pública da Wiki Interlude C6 é 100% livre. Entre apenas para funções pessoais, comentários, favoritos ou gestão de clã.',
    reasonPrefix: 'Autentique-se para',
    reasonSuffix: 'Ao concluir, você retorna automaticamente para esta página.',
    discordBtn: 'Continuar com Discord',
    discordSub: 'Acesso dos jogadores · Criação automática de perfil',
    discordPending: 'Aguardando configuração OAuth (DISCORD_CLIENT_ID)',
    divider: 'ou acesso restrito de liderança',
    googleLeaderBtn: 'Acesso de líder com Google',
    googleLeaderSub: 'Exclusivo para líderes autorizados pelo backend',
    googlePending: 'Aguardando configuração OAuth (GOOGLE_CLIENT_ID)',
    hierarchyTitle: 'Hierarquia preservada:',
    hierarchyRoles: 'Clan Leader · CP Leader · Membros',
    leaderGuardNote:
      'A autenticação pelo Google não concede permissões de líder automaticamente — a autorização e a hierarquia são validadas pelo backend.',
    privacyNote:
      'Sem cadastro manual nem senha local. Sessões HttpOnly protegidas; e-mails nunca são exibidos publicamente.',
  },
  en: {
    eyebrow: 'KAOS WIKI · MEMBER ACCESS',
    title: 'Sign in to KAOS Wiki',
    close: 'Close',
    publicAccessNote:
      'Public Interlude C6 Wiki browsing is 100% free. Sign in only for personal features, comments, favorites, or clan management.',
    reasonPrefix: 'Sign in to',
    reasonSuffix: 'You will automatically return to this page after authentication.',
    discordBtn: 'Continue with Discord',
    discordSub: 'Player access · Automatic internal profile creation',
    discordPending: 'Awaiting OAuth credentials (DISCORD_CLIENT_ID)',
    divider: 'or authorized leadership access',
    googleLeaderBtn: 'Leader access with Google',
    googleLeaderSub: 'Authorized Clan & CP Leaders validated by backend',
    googlePending: 'Awaiting OAuth credentials (GOOGLE_CLIENT_ID)',
    hierarchyTitle: 'Preserved hierarchy:',
    hierarchyRoles: 'Clan Leader · CP Leader · Members',
    leaderGuardNote:
      'Google authentication never grants leader privileges automatically — authorization and hierarchy are strictly enforced by the backend.',
    privacyNote:
      'No manual signup or local passwords. Protected HttpOnly sessions; emails are never publicly exposed.',
  },
  ru: {
    eyebrow: 'KAOS WIKI · ДОСТУП УЧАСТНИКОВ',
    title: 'Вход в KAOS Wiki',
    close: 'Закрыть',
    publicAccessNote:
      'Публичный просмотр Wiki Interlude C6 полностью открыт. Вход требуется только для личных функций, комментариев и управления кланом.',
    reasonPrefix: 'Войдите, чтобы',
    reasonSuffix: 'После авторизации вы автоматически вернетесь на эту страницу.',
    discordBtn: 'Продолжить через Discord',
    discordSub: 'Доступ для игроков · Автоматическое создание профиля',
    discordPending: 'Ожидается настройка OAuth (DISCORD_CLIENT_ID)',
    divider: 'или доступ для авторизованных лидеров',
    googleLeaderBtn: 'Вход лидера через Google',
    googleLeaderSub: 'Только для лидеров, подтвержденных на сервере',
    googlePending: 'Ожидается настройка OAuth (GOOGLE_CLIENT_ID)',
    hierarchyTitle: 'Иерархия ролей:',
    hierarchyRoles: 'Clan Leader · CP Leader · Участники',
    leaderGuardNote:
      'Вход через Google не выдает права лидера автоматически — права и иерархия строго проверяются сервером.',
    privacyNote:
      'Без ручной регистрации и локальных паролей. Защищенные HttpOnly-сессии; e-mail никогда не публикуется.',
  },
  es: {
    eyebrow: 'KAOS WIKI · ACCESO DE MIEMBROS',
    title: 'Iniciar sesión en KAOS Wiki',
    close: 'Cerrar',
    publicAccessNote:
      'La consulta pública de la Wiki Interlude C6 es 100% libre. Inicia sesión solo para funciones personales, comentarios o gestión de clan.',
    reasonPrefix: 'Inicia sesión para',
    reasonSuffix: 'Al finalizar, regresarás automáticamente a esta página.',
    discordBtn: 'Continuar con Discord',
    discordSub: 'Acceso de jugadores · Creación automática de perfil',
    discordPending: 'Pendiente de credenciales OAuth (DISCORD_CLIENT_ID)',
    divider: 'o acceso autorizado de liderazgo',
    googleLeaderBtn: 'Acceso de líder con Google',
    googleLeaderSub: 'Exclusivo para líderes autorizados por el backend',
    googlePending: 'Pendiente de credenciales OAuth (GOOGLE_CLIENT_ID)',
    hierarchyTitle: 'Jerarquía preservada:',
    hierarchyRoles: 'Clan Leader · CP Leader · Miembros',
    leaderGuardNote:
      'La autenticación con Google no otorga permisos de líder automáticamente: la autorización y jerarquía se validan en el backend.',
    privacyNote:
      'Sin registro manual ni contraseñas locales. Sesiones HttpOnly protegidas; los correos nunca se exponen públicamente.',
  },
}

function resolveLang(locale: string): 'pt' | 'en' | 'ru' | 'es' {
  const low = (locale || 'pt').toLowerCase()
  if (low.startsWith('en')) return 'en'
  if (low.startsWith('ru')) return 'ru'
  if (low.startsWith('es')) return 'es'
  return 'pt'
}

export interface KaosAuthModalProps {
  open: boolean
  reason?: string
  authError?: string | null
  providersStatus: AuthProvidersStatus | null
  onClose: () => void
}

/**
 * KAOS Authentication Standard:
 * L2Tools-inspired clean member access modal using KAOS Wiki identity.
 * Exclusively offers:
 *   1. Continuar com Discord (players)
 *   2. Acesso de líder com Google (backend-authorized leaders)
 * Zero manual signup, zero email/password fields, zero password recovery.
 */
export function KaosAuthModal({
  open,
  reason = '',
  authError = null,
  providersStatus,
  onClose,
}: KaosAuthModalProps) {
  const { locale } = useI18n()
  const copy = AUTH_COPY[resolveLang(locale)]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const discordReady = Boolean(providersStatus?.discord.configured)
  const googleReady = Boolean(providersStatus?.google.configured)

  const startDiscord = () => {
    const returnTo = `${window.location.pathname}${window.location.search}`
    saveAuthReturnContext({ returnTo, actionLabel: reason })
    window.location.assign(buildDiscordSignInUrl(returnTo))
  }

  const startGoogleLeader = () => {
    const returnTo = `${window.location.pathname}${window.location.search}`
    saveAuthReturnContext({ returnTo, actionLabel: reason })
    window.location.assign(buildGoogleSignInUrl(returnTo))
  }

  return (
    <div
      className="kaos-modal-backdrop kaos-auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kaos-auth-modal-title"
      data-standard="KAOS-Authentication-Standard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-auth-card">
        <header className="kaos-auth-head">
          <div className="kaos-auth-brand">
            <span className="kaos-auth-eyebrow">{copy.eyebrow}</span>
            <h2 id="kaos-auth-modal-title">{copy.title}</h2>
          </div>
          <button
            type="button"
            className="kaos-auth-close"
            onClick={onClose}
            aria-label={copy.close}
            title={copy.close}
          >
            ✕
          </button>
        </header>

        <p className="kaos-auth-lead">
          {reason ? `${copy.reasonPrefix} ${reason}. ${copy.reasonSuffix}` : copy.publicAccessNote}
        </p>

        <div className="kaos-auth-actions">
          <button
            type="button"
            className="kaos-auth-provider-btn is-discord"
            disabled={!discordReady}
            data-provider="discord"
            onClick={startDiscord}
          >
            <span className="kaos-auth-provider-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
            </span>
            <span className="kaos-auth-provider-copy">
              <strong>{copy.discordBtn}</strong>
              <small>{discordReady ? copy.discordSub : copy.discordPending}</small>
            </span>
          </button>

          <div className="kaos-auth-divider" aria-hidden="true">
            <span>{copy.divider}</span>
          </div>

          <button
            type="button"
            className="kaos-auth-provider-btn is-google-leader"
            disabled={!googleReady}
            data-provider="google-leader"
            onClick={startGoogleLeader}
          >
            <span className="kaos-auth-provider-icon" aria-hidden="true">
              <svg width="19" height="19" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-.98.66-2.23 1.06-3.42 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              </svg>
            </span>
            <span className="kaos-auth-provider-copy">
              <strong>{copy.googleLeaderBtn}</strong>
              <small>{googleReady ? copy.googleLeaderSub : copy.googlePending}</small>
            </span>
          </button>
        </div>

        <div className="kaos-auth-hierarchy">
          <strong>{copy.hierarchyTitle}</strong> <span>{copy.hierarchyRoles}</span>
          <p>{copy.leaderGuardNote}</p>
        </div>

        <footer className="kaos-auth-footer">
          <small>{copy.privacyNote}</small>
          {authError && (
            <small className="kaos-auth-error" role="alert">
              {authError}
            </small>
          )}
        </footer>
      </div>
    </div>
  )
}
