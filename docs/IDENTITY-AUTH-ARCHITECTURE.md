# KAOS ATLAS — Arquitetura de Autenticação e Identidade (Google OAuth 2.0 / OIDC + PKCE)

## 1. Princípios Permanentes

- **Acesso Público Livre**: Portal, Wiki, ferramentas, simuladores, feed e leitura de comentários não exigem login.
- **Google Sign-In Exclusivo para Usuários Comuns**: sem cadastro manual, sem armazenamento de senhas, sem recuperação de senha. Escopos mínimos estritos: `openid`, `email`, `profile`.
- **Autorização e Isolamento Administrativo**: login com Google no site público cria/atualiza o perfil interno (`users`) com permissão padrão `["community:write"]` e **nunca** concede acesso administrativo. O painel administrativo permanece em aplicação independente (`admin.*` / `:4174`) com 2FA TOTP obrigatório.

## 2. Fluxo OAuth 2.0 + OIDC + PKCE (`server/identity-engine.mjs`)

1. `GET /api/auth/google/start?returnTo=<path>`: gera `state` (CSRF), `nonce` (OIDC) e par PKCE `code_verifier` / `code_challenge` (`S256`), salva em `oauth_states` (TTL 10 min) e redireciona (`302`) para o endpoint oficial do Google com `scope=openid email profile`.
2. `GET /api/auth/google/callback`: valida e consome `state` (one-time), troca `code` + `code_verifier` no Token Endpoint, valida a assinatura RS256 do `id_token` via JWKS (`crypto.createVerify('RSA-SHA256')`) e verifica `iss`, `aud`, `nonce`, `exp` e `sub`.
3. Cria/atualiza o perfil interno (`users`), cria sessão isolada (`user_sessions`, cookie `kaos_user_sid` `HttpOnly; SameSite=Lax; Secure` em HTTPS) e redireciona de volta ao `returnTo` seguro preservando contexto e rascunhos.

## 3. Privacidade e Conformidade LGPD

- `email_private` e `display_name` nunca são expostos em endpoints públicos (`/api/v1/public/comments` exibe apenas `public_nickname`, `avatar_url` e `main_class`).
- O usuário pode personalizar apelido, avatar, servidor, classe principal, idioma e notificações em `/profile` (`PATCH /api/auth/profile`) ou excluir permanentemente sua conta e dados pessoais via `DELETE /api/auth/account`.

## 4. Variáveis de Ambiente para Produção

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI` (ex.: `https://dominio.com.br/api/auth/google/callback`)
- `KAOS_REQUIRE_HTTPS=true`
