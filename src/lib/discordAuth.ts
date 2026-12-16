/**
 * Camada de integração preparada para Discord OAuth2 (sem bot, sem senha própria, sem credenciais no código).
 *
 * Requisitos para ativação em produção com backend real:
 * 1. Configurar VITE_DISCORD_CLIENT_ID e VITE_DISCORD_REDIRECT_URI no ambiente de build.
 * 2. Implementar troca segura do `code` OAuth2 no backend (nunca expor DISCORD_CLIENT_SECRET no frontend).
 * 3. Emitir cookie de sessão HttpOnly/Secure/SameSite=Lax para controle de acesso à área privada da CP.
 */

export interface DiscordOAuthConfig {
  isConfigured: boolean
  clientId: string
  redirectUri: string
  scopes: string[]
  missingRequirements: string[]
}

export function getDiscordOAuthConfig(env?: Record<string, string | undefined>): DiscordOAuthConfig {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
  const sourceEnv = env ?? metaEnv
  const clientId = (sourceEnv.VITE_DISCORD_CLIENT_ID ?? '').trim()
  const redirectUri = (
    sourceEnv.VITE_DISCORD_REDIRECT_URI ??
    (typeof window !== 'undefined' ? `${window.location.origin}/companion/auth-callback` : 'http://localhost:4173/companion/auth-callback')
  ).trim()

  const missingRequirements: string[] = []
  if (!clientId) {
    missingRequirements.push('Definir variável de ambiente VITE_DISCORD_CLIENT_ID (Discord Developer Portal).')
  }
  missingRequirements.push('Endpoint backend /api/auth/discord/callback para troca do code por token com DISCORD_CLIENT_SECRET em ambiente seguro.')
  missingRequirements.push('Validação de convite/permissão da CP no servidor antes de liberar sincronização multiusuário.')

  return {
    isConfigured: Boolean(clientId),
    clientId,
    redirectUri,
    scopes: ['identify'],
    missingRequirements,
  }
}

export function buildDiscordAuthorizeUrl(stateToken: string, env?: Record<string, string | undefined>): string | null {
  const cfg = getDiscordOAuthConfig(env)
  if (!cfg.isConfigured) return null

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: cfg.scopes.join(' '),
    state: stateToken,
    prompt: 'consent',
  })

  return `https://discord.com/oauth2/authorize?${params.toString()}`
}
