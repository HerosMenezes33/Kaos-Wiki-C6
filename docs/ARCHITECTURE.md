# KAOS Atlas — Arquitetura Consolidada (API First + Monólito Modular)

#arquitetura #kaos-atlas

> Fundamentada em [[Arquitetura]], [[Segurança]], [[Qualidade e testes]], [[Engenharia de IA]], [[Engenharia de Contexto]], [[Agentes de IA]] e registrada em [[DECISIONS]].

- **Frontend:** React 19.2 + TypeScript 5.9 + Vite 7.3 (code-splitting por dataset em `dist/`).
- **Backend Monólito Zero-Dependência + KAOS API v1:** `server/kaos-server.mjs` + `server/kaos-api-v1.mjs` (Node.js v24 nativo: `node:http`, `node:sqlite`, `node:crypto`), servindo SPA, saúde/métricas, sessão local HMAC-SHA256, isolamento multitenant, relay anti-SSRF e 17 endpoints `/api/v1/interlude/*`.
- **Database Central (SQLite + Política API First):** `database/kaos-atlas.sqlite` (**45 tabelas**, `PRAGMA integrity_check = ok`, `foreign_key_check = 0`) consolidando dados estruturados L2API/aCis (cache técnico reproduzível via `npm run engine:l2api`) + dados exclusivos do KAOS Atlas + validação cruzada PMfun/L2-Servera sem sobrescrita automática.
- **Motores de Domínio (`src/lib/`):** `smartSearch.ts` (>4.000 docs + sinônimos/fuzzy/RBAC), `knowledgeEngine.ts`, `aiAdapter.ts` (opcional, desligado por padrão), `interactionEngine.ts`, `smartCraftEngine.ts`, `craftWorkshopEngine.ts`, `smartFarmEngine.ts`, `characterSimulatorEngine.ts`, `collaborationEngine.ts`, `eventEngine.ts`, `notificationEngine.ts`, `workflowBuilder.ts`, `authRbac.ts`, `i18n.ts`.
- **Experiência Nativa 6.2:** `PlayerHub`, `InteractiveWorkspace` (`/workspace`), `L2EquipmentSlots`, `L2InventoryGrid`, `SmartFarmVisual`, `CommandPalette` (`Ctrl+K`), `NotificationBell`, `ToastHost`, preservando integralmente o Recipes Crafter V3 (`/side`).
- **Infraestrutura Portátil (`deploy/`):** `Dockerfile`, `docker-compose.yml` (perfil base + `--profile postgres`), `Caddyfile`, `.env.example`.

Relacionados: [[MASTER-PLAN]] · [[PROJECT-RULES]] · [[DECISIONS]] · [[DATABASE]] · [[KAOS-API-V1]] · [[DEPLOYMENT]] · [[COST-ANALYSIS]] · [[KAOS-Atlas-Architecture.canvas]] · [[KAOS-Ecosystem.canvas]]
