export interface GoogleUserProfile {
  id: string
  authProvider?: 'discord' | 'google'
  clanRole?: 'clan_leader' | 'cp_leader' | 'member'
  isAuthorizedLeader?: boolean
  publicNickname: string
  displayName: string
  emailPrivate: string
  avatarUrl: string
  serverName: string
  mainClass: string
  language: 'pt' | 'en' | 'ru' | 'es'
  notifications: {
    comments?: boolean
    updates?: boolean
    moderation?: boolean
  }
  permissions: string[]
  createdAt: string
  lastLoginAt: string
}

export interface GoogleAuthStatus {
  configured: boolean
  protocol: string
  scopes: string[]
  privacyNotice: string
}

export interface AuthProvidersStatus {
  manualSignupAllowed: boolean
  hierarchy: string[]
  discord: {
    configured: boolean
    roleScope: 'player'
    protocol: string
    scopes: string[]
  }
  google: {
    configured: boolean
    roleScope: 'authorized_leader'
    autoGrantsLeader: boolean
    protocol: string
    scopes: string[]
  }
}

export interface AuthReturnContext {
  returnTo: string
  actionLabel?: string
  draftText?: string
  savedAt: number
}

const CONTEXT_KEY = 'kaos-wiki:auth-return-context:v1'

export function saveAuthReturnContext(ctx: Omit<AuthReturnContext, 'savedAt'>): void {
  try {
    window.sessionStorage.setItem(CONTEXT_KEY, JSON.stringify({ ...ctx, savedAt: Date.now() }))
  } catch {
    // ignore storage errors
  }
}

export function consumeAuthReturnContext(): AuthReturnContext | null {
  try {
    const raw = window.sessionStorage.getItem(CONTEXT_KEY)
    if (!raw) return null
    window.sessionStorage.removeItem(CONTEXT_KEY)
    const parsed = JSON.parse(raw) as AuthReturnContext
    if (!parsed || Date.now() - (parsed.savedAt ?? 0) > 20 * 60 * 1000) return null
    return parsed
  } catch {
    return null
  }
}

export async function fetchAuthProvidersStatus(): Promise<AuthProvidersStatus> {
  try {
    const resp = await fetch('/api/auth/providers/status')
    if (resp.ok) return (await resp.json()) as AuthProvidersStatus
  } catch {
    // offline fallback
  }
  return {
    manualSignupAllowed: false,
    hierarchy: ['Clan Leader', 'CP Leader', 'Membros'],
    discord: {
      configured: false,
      roleScope: 'player',
      protocol: 'Discord OAuth 2.0 (Authorization Code + PKCE S256)',
      scopes: ['identify'],
    },
    google: {
      configured: false,
      roleScope: 'authorized_leader',
      autoGrantsLeader: false,
      protocol: 'Google OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
      scopes: ['openid', 'email', 'profile'],
    },
  }
}

export async function fetchGoogleAuthStatus(): Promise<GoogleAuthStatus> {
  try {
    const resp = await fetch('/api/auth/google/status')
    if (resp.ok) return (await resp.json()) as GoogleAuthStatus
  } catch {
    // offline fallback
  }
  return {
    configured: false,
    protocol: 'OAuth 2.0 + OpenID Connect (Authorization Code + PKCE S256)',
    scopes: ['openid', 'email', 'profile'],
    privacyNotice: 'E-mail e nome pessoal não são exibidos publicamente sem autorização.',
  }
}

export async function fetchCurrentGoogleUser(): Promise<GoogleUserProfile | null> {
  try {
    const resp = await fetch('/api/auth/me', { credentials: 'include' })
    if (!resp.ok) return null
    const json = (await resp.json()) as { authenticated?: boolean; user?: GoogleUserProfile | null }
    return json.authenticated && json.user ? json.user : null
  } catch {
    return null
  }
}

export function buildDiscordSignInUrl(returnTo?: string): string {
  const target = returnTo || `${window.location.pathname}${window.location.search}`
  return `/api/auth/discord/start?returnTo=${encodeURIComponent(target)}`
}

export function buildGoogleSignInUrl(returnTo?: string): string {
  const target = returnTo || `${window.location.pathname}${window.location.search}`
  return `/api/auth/google/start?returnTo=${encodeURIComponent(target)}`
}
