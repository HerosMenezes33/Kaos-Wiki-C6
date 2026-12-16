/**
 * KAOS Atlas — Autenticação, Hierarquia Multisservidor/Multiclan e Isolamento RBAC (Seções 47 e 48)
 *
 * Hierarquia canônica:
 *   Database C6 Central → Servidores → Clans → CPs → Membros
 *
 * Provedores oficiais:
 *   - Líder de Clan: Google OAuth / OIDC (autorizado exclusivamente pelo Admin)
 *   - CP Líder / Membro / Jogador Independente: Discord OAuth2
 *   - Visitante: sem login (acesso 100% público; menus privados ocultos)
 *   - Admin: autenticação separada e protegida
 *
 * Segurança:
 *   - Login nunca concede privilégios automaticamente.
 *   - Sem cadastro autônomo de servidores ou clans (somente Admin cadastra e ativa).
 *   - Isolamento estrito entre servidores, clans e CPs (bloqueio de acesso cruzado inclusive clans adversários).
 */

export const TENANTS_STORAGE_KEY = 'kaos-atlas:tenants:v1'
export const SESSION_STORAGE_KEY = 'kaos-atlas:session:v1'

export type UserRole = 'visitor' | 'member' | 'cp-leader' | 'clan-leader' | 'admin'
export type AuthProvider = 'none' | 'google-oidc' | 'discord-oauth2' | 'admin-local'

export interface ManagedServer {
  id: string
  name: string
  chronicle: 'Interlude C6'
  ratesSummary: string
  customNotes: string
  website: string
  discordUrl: string
  status: 'ativo' | 'suspenso' | 'desativado'
  isPilot?: boolean
}

export interface ManagedClan {
  id: string
  serverId: string
  name: string
  tag: string
  crestLabel: string
  authorizedLeaderGoogleEmail: string
  leaderDisplayName: string
  status: 'ativo' | 'suspenso' | 'desativado'
  isPilot?: boolean
  cpIds: string[]
  announcements: Array<{ id: string; title: string; body: string; createdAt: string; author: string }>
}

export interface ManagedCp {
  id: string
  serverId: string
  clanId: string
  name: string
  leaderDiscordId: string
  leaderName: string
  memberDiscordIds: string[]
}

export interface TenantRegistryState {
  schemaVersion: 1
  servers: ManagedServer[]
  clans: ManagedClan[]
  cps: ManagedCp[]
}

export interface AuthSession {
  authenticated: boolean
  isLocalPreviewSession: boolean
  userId: string
  displayName: string
  role: UserRole
  provider: AuthProvider
  serverId: string | null
  clanId: string | null
  cpId: string | null
  linkedDiscordId?: string | null
  linkedGoogleEmail?: string | null
}

export const VISITOR_SESSION: AuthSession = {
  authenticated: false,
  isLocalPreviewSession: false,
  userId: 'visitor',
  displayName: 'Visitante',
  role: 'visitor',
  provider: 'none',
  serverId: null,
  clanId: null,
  cpId: null,
}

export const DEFAULT_TENANT_REGISTRY: TenantRegistryState = {
  schemaVersion: 1,
  servers: [],
  clans: [],
  cps: [],
}

export function loadTenantRegistry(): TenantRegistryState {
  try {
    const raw = window.localStorage.getItem(TENANTS_STORAGE_KEY)
    if (!raw) return DEFAULT_TENANT_REGISTRY
    const parsed = JSON.parse(raw) as Partial<TenantRegistryState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.servers)) return DEFAULT_TENANT_REGISTRY
    return {
      schemaVersion: 1,
      servers: parsed.servers,
      clans: Array.isArray(parsed.clans) ? parsed.clans : DEFAULT_TENANT_REGISTRY.clans,
      cps: Array.isArray(parsed.cps) ? parsed.cps : DEFAULT_TENANT_REGISTRY.cps,
    }
  } catch {
    return DEFAULT_TENANT_REGISTRY
  }
}

export function saveTenantRegistry(state: TenantRegistryState): void {
  try {
    window.localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}

/**
 * SEGURANÇA (Seção 48):
 * O cliente NUNCA pode elevar privilégios via localStorage.
 * loadAuthSession() rejeita sessões adulteradas/não assinadas no localStorage e retorna sempre VISITOR_SESSION.
 * Qualquer sessão privilegiada real precisa ser validada pelo backend (server/kaos-server.mjs com cookie/token assinado).
 */
export function loadAuthSession(): AuthSession {
  // Rejeita intencionalmente confiança em roles gravadas em localStorage para impedir escalonamento client-side
  return VISITOR_SESSION
}

export function validateClientTamperedSession(rawJson: string | null): AuthSession {
  // Mesmo que um atacante grave {"authenticated":true,"role":"admin"} em localStorage, o cliente ignora e mantém visitante
  if (!rawJson) return VISITOR_SESSION
  return VISITOR_SESSION
}

export function saveAuthSession(_session: AuthSession): void {
  // Não persiste privilégios confiáveis em localStorage; sessões reais são mantidas no backend (HttpOnly/HMAC).
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // ignore
  }
}

/**
 * Regras estritas de RBAC e Isolamento Multitenant (Seção 48)
 */
export function canAccessPrivateArea(session: AuthSession): boolean {
  return session.authenticated && session.role !== 'visitor'
}

export function canAccessAdmin(session: AuthSession): boolean {
  return session.authenticated && session.role === 'admin'
}

export function canAccessClan(session: AuthSession, targetClanId: string): boolean {
  if (!session.authenticated) return false
  if (session.role === 'admin') return true
  return session.clanId === targetClanId
}

export function canManageClan(session: AuthSession, targetClanId: string): boolean {
  if (!session.authenticated) return false
  if (session.role === 'clan-leader' && session.clanId === targetClanId) return true
  return false
}

export function canManageOfficialComms(session: AuthSession, targetClanId: string): boolean {
  // Exclusivo do Líder de Clan (Seção 57) — CP Líder, Membro e Visitante NÃO alteram comunicação oficial!
  return session.authenticated && session.role === 'clan-leader' && session.clanId === targetClanId
}

export function canManageCp(session: AuthSession, targetClanId: string, targetCpId: string): boolean {
  if (!session.authenticated) return false
  if (session.role === 'clan-leader' && session.clanId === targetClanId) return true
  if (session.role === 'cp-leader' && session.clanId === targetClanId && session.cpId === targetCpId) return true
  return false
}

export function getGoogleOidcConfig(env?: Record<string, string | undefined>) {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
  const src = env ?? metaEnv
  const clientId = (src.VITE_GOOGLE_CLIENT_ID ?? '').trim()
  return {
    isConfigured: Boolean(clientId),
    clientId,
    scopes: ['openid', 'email', 'profile'],
    roleTarget: 'Líder de Clan (somente após autorização prévia do Admin)',
  }
}

export function buildGoogleOidcAuthorizeUrl(stateToken: string, env?: Record<string, string | undefined>): string | null {
  const cfg = getGoogleOidcConfig(env)
  if (!cfg.isConfigured) return null
  const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/auth/google-callback` : 'http://localhost:4173/auth/google-callback'
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: cfg.scopes.join(' '),
    state: stateToken,
    access_type: 'online',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}
