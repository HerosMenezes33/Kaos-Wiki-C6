# KAOS ATLAS — Arquitetura Administrativa Independente (Regra Permanente)

## 1. Separação das Aplicações

| Superfície | Código-Fonte | Build Independente | Design System | Acesso |
|---|---|---|---|---|
| **Site Público** | `src/` (`index.html`) | `npm run build:public` → `dist/` | `src/styles.css` + `src/site-chrome.css` | Domínio público (local: `:4173`) |
| **Painel Administrativo** | `admin/` (`admin/index.html`) | `npm run build:admin` → `dist-admin/` | `admin/src/admin.css` (institucional isolado) | Subdomínio `admin.*` (local: `:4174`) |
| **Backend Integrado** | `server/kaos-server.mjs` + `server/admin-engine.mjs` | Node.js v24 | APIs `/api/v1/*` e `/api/admin/*` | Compartilhado com SQLite oficial |
| **Armazenamento de Mídia** | `uploads/community/` | Persistente + validação binária | Servido via `/api/v1/public/media/*` | Apenas após aprovação na moderação |

## 2. Comunicação Sem Novo Deploy

- **CMS (`/api/admin/cms/posts` → `/api/v1/public/feed`)**: Notícias, Patch Notes, Updates e Guias publicados no Admin aparecem automaticamente no site público (`/community`).
- **Wiki (`/api/admin/wiki/overrides` → `/api/v1/public/wiki-overrides`)**: Edições diretas gravam histórico em `wiki_revisions` e refletem imediatamente via API.
- **Contribuições & Mídia (`/api/v1/public/contributions` → `/api/admin/moderation`)**: Envios públicos de fotos, prints, vídeos, tutoriais, galerias e evidências entram sempre em `pending`; arquivos ficam bloqueados (`403`) para anônimos até aprovação na moderação.

## 3. Controles de Segurança Administrativos

- Autenticação administrativa independente (`admin_users`, hash `crypto.scryptSync`).
- **2FA obrigatório (TOTP RFC 6238)** em `/api/admin/auth/verify-2fa` antes de liberar qualquer API administrativa.
- **RBAC validado no backend** em todas as rotas `/api/admin/*` (isolamento por subdomínio nunca substitui autenticação/autorização).
- **Sessões administrativas isoladas** (`admin_sessions`, cookie `kaos_admin_sid` com `HttpOnly; SameSite=Strict; Path=/`, `Secure` em HTTPS e `Domain` configurável via `KAOS_ADMIN_COOKIE_DOMAIN`), com revogação individual imediata.
- **Rate limiting** dedicado contra força bruta em login e 2FA.
- **HTTPS obrigatório** em produção via `KAOS_REQUIRE_HTTPS=true` (`x-forwarded-proto`).
- **Bloqueio de indexação**: `robots.txt` (`Disallow: /`), cabeçalho `X-Robots-Tag: noindex, nofollow, noarchive` e `<meta name="robots" content="noindex, nofollow, noarchive">`.
- **Log imutável de auditoria** (`admin_audit_log`) e **histórico de revisões** (`wiki_revisions`).

## 4. Política de Infraestrutura e DNS

Nenhuma alteração de DNS ou configuração de produção deve ser aplicada sem autorização específica do proprietário. Para publicação futura, configurar o subdomínio dedicado (ex.: `admin.<dominio-oficial>`) apontando para o serviço/proxy com TLS/HTTPS ativo, `KAOS_REQUIRE_HTTPS=true`, `KAOS_ADMIN_COOKIE_DOMAIN=admin.<dominio-oficial>` e credenciais fortes de bootstrap substituídas em produção.
