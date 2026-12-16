# KAOS API First Architecture & API Control Center

#arquitetura #api-first #kaos-atlas #governanca

> Fundamentado em [[Regras para Agentes KAOS]] (Regra #11 **API First**), [[PROJECT-RULES]] e [[DECISIONS]] (ADR-001 e ADR-008). Substitui a diretriz anterior de armazenamento local obrigatório de todos os dados e imagens de terceiros.

## 1. Arquitetura Centralizada no Backend (`server/api-gateway/`)
- **Registro Persistente e Substituível sem Rebuild (`provider-registry.mjs` → `database/api-providers.json`):**
  1. `l2api-remote` (Prioridade #1 — `https://l2api.dev/api/interlude`, MIT/aCis, cache TTL 600s, timeout 3500ms, 45 req/min).
  2. `kaos-local-sqlite` (Prioridade #2 — `local://sqlite/kaos-atlas`, armazenamento permanente para dados próprios, usuários, validações cruzadas e fallback offline).
  3. `vindication-assets` (Prioridade #3 — referência visual prioritária, desativada para carregamento externo automático até revisão comercial).
  4. `pmfun-sets` (Prioridade #4 — referência de validação cruzada de Armor Sets).
  5. `linengine-reference` (Prioridade #5 — `indisponivel`, DNS `ENOTFOUND`).
- **Cache Temporário Configurável & Rate Limiter (`cache-rate-limiter.mjs`):** cache TTL em memória (até 500 entradas com `hits`, `misses`, taxa de acerto e limpeza sob demanda) + janela móvel por provedor (`429` ao exceder limite).
- **Adaptadores Independentes & Fallback Resiliente (`adapters.mjs`):** `queryL2ApiRemoteAdapter` + `queryKaosSqliteAdapter` com `AbortController` timeout, fallback transparente para SQLite local e validação cruzada opcional (`?crossValidate=1`).

## 2. Endpoints do Gateway (`server/kaos-server.mjs`)
- `GET /api/gateway/providers` — lista provedores, prioridades, telemetria de cache e rate-limit.
- `POST /api/gateway/providers/config` — **exclusivo Admin** (cookie HMAC `401/403` + anti-SSRF `403` contra IPs privados/metadata) para alterar endpoint, prioridade, status, TTL, timeout e limite sem reconstruir o app.
- `POST /api/gateway/cache/clear` — **exclusivo Admin** (`401/403`) para limpar cache temporário.
- `POST /api/gateway/providers/diagnose` — diagnóstico real de disponibilidade e latência com timeout seguro.
- `GET /api/gateway/interlude/:resource/:id?` — consulta unificada API First (`items`, `npcs`, `monsters`, `quests`, `armor-sets`, `hennas`, `locations`, `regions`, `classes`) com cache TTL, fallback e validação cruzada.

## 3. API Control Center (`/admin` → `src/modules/admin/ApiControlCenter.tsx`)
- Interface administrativa para gerenciar provedores, prioridades, endpoints, TTL, timeout, rate-limit, diagnósticos, limpeza de cache e teste ao vivo com validação cruzada.
- **Evidência visual:** ![[admin-api-control-center.png]]

## 4. Validação Automatizada
- `server/kaos-server.test.mjs` (3/3 PASS): comprovou RBAC `401/403`, bloqueio anti-SSRF `403`, ciclo real de cache TTL `miss → hit → clear → miss` e fallback determinístico para SQLite.
- `npm test` (68/68 Vitest PASS) + `npm run test:e2e` (33/33 Playwright E2E ativos PASS, 0 `axe-core`, `/side` intacto).

Relacionados: [[MASTER-PLAN]] · [[ARCHITECTURE]] · [[DECISIONS]] · [[KAOS-API-V1]] · [[PROJECT-RULES]] · [[KAOS-Ecosystem.canvas]]
