# KAOS Atlas — Índice Mestre & Master Plan Consolidado

#indice #kaos-atlas #governanca

> Atualizado em: `2026-12-13` · Código ativo: `D:\Projetos\KAOS-Atlas` · Governança central: [[KAOS-Ecosystem.canvas]] · [[Biblioteca KAOS/Índice de conhecimento|Biblioteca KAOS]] · [[Regras para Agentes KAOS]].

## 1. Estrutura Padronizada do Projeto (KAOS Knowledge Governance)
- **Índice & Visão Geral:** [[Kaos-Atlas]] · [[Ideia]] · [[PROJECT-STATUS]] · [[00 - Reconstruir o KAOS Atlas]] · [[Blueprint de Reconstrucao]]
- **Regras & Governança:** [[PROJECT-RULES]] (**API First** + Preservação `/side`) · [[Regras para Agentes KAOS]] · [[OBS-GLOBAL-AUDIT]]
- **Arquitetura & Decisões Técnicas (ADRs):** [[ARCHITECTURE]] · [[DECISIONS]] · [[DATABASE]] · [[API-FIRST-ARCHITECTURE]] · [[KAOS-API-V1]] · [[SECURITY]] · [[AUTH-PERMISSIONS]] · [[DEPLOYMENT]] · [[COST-ANALYSIS]]
- **Especificações & Fontes Estruturadas:** [[STRUCTURED-DATABASE-INTEGRATION]] · [[DATA-SOURCES]] · [[DATABASE-AUDIT]] · [[DATA-COVERAGE]] · [[ASSETS-AUDIT]] · [[LICENSE-AUDIT]]
- **Experiência 6.1 & 6.2:** [[PLAYER-HUB]] · [[INTERACTIVE-WORKSPACE]] · [[GLOBAL-INTERACTION-ENGINE]] · [[SMART-FARM-UX]] · [[CRAFT-CANVAS]] · [[INTERACTIVE-WORLD-MAP]] · [[NOTIFICATION-CENTER]] · [[VISUAL-WORKFLOW-BUILDER]] · [[COMMUNICATION-CENTER]] · [[CHARACTER-SIMULATOR]] · [[CLAN-MANAGER]] · [[ADMIN-CONTROL-CENTER]] · [[SMART-SEARCH]]
- **Referências Visuais & LU4:** [[Referencias Visuais]] · [[UX-AUDIT]] · [[LU4-REVERSE-ENGINEERING]] · [[LU4-IMPLEMENTATION-MATRIX]]
- **Tradução (4 Idiomas):** [[I18N-ARCHITECTURE]] · [[TRANSLATION-AUDIT]] · [[TRANSLATION-COVERAGE]] · [[TRANSLATION-GLOSSARY]]
- **Editorial & Comercial:** [[EDITORIAL-SYSTEM]] · [[PATCH-NOTES]] · [[SPONSORED-SERVERS]] · [[ADVERTISING]] · [[COMMERCIAL-MODEL]]
- **Testes, Histórico, Pendências & Backups:** [[INTERACTION-TEST-REPORT]] · [[TEST-REPORT]] · [[CHANGELOG]] · [[NEXT-ITERATION]] · [[BACKUP-INDEX]] · [[HANDOFF]]
- **Canvas:** [[KAOS-Atlas-Architecture.canvas]] (Projeto) · [[KAOS-Ecosystem.canvas]] (Ecossistema Central)

## 2. Estado Verificado Atual (Master Implementation 8.1)
- **Database & Data Federation API First:** `database/kaos-atlas.sqlite` (**45 tabelas**, `integrity_check = ok`, `fk = 0`) + [[KAOS-API-V1]] (`/api/v1/interlude/*`) + Gateway API First (`/api/gateway/*` com **Circuit Breaker**, backoff exponencial, deduplicação `inflight` e adaptadores `l2api-remote`, `l2tools-public-api`, `kaos-local-sqlite`). **12 fontes oficiais** auditadas em `data-engine/reports/master81-research-matrix.json` ([[DATA-SOURCES]]).
- **Novos Módulos & ZERO MOCK DATA (Seções 88–101):** Purga integral de seeds fictícios em produção ([[DECISIONS#ADR-011 — Master Implementation 8.1: Zero Mock Data em Produção, Data Federation com Circuit Breaker, Knowledge Graph, Raid Boss Center & Market Center|ADR-011]]); **KAOS Knowledge Graph** (`/graph`, 0 nós privados), **Raid Boss Center** (`/raids`, 120 bosses C6 reais), **Market Center** (`/craft/market`, 0 preços inventados) e filtros combináveis em `/monsters`.
- **Qualidade Comprovada:** **84/84 Vitest**, **3/3 Server Tests**, `npm audit --audit-level=high` (**0 vulnerabilidades**), **41/41 Playwright E2E ativos** (3 skips intencionais, 0 `axe-core`, **25 rotas offline**), Recipes Crafter V3 (`/side` e `/`) 100% preservado (zero scroll `1920×1080`, 0% diff visual). Ver **Matriz Completa de Rastreabilidade 01–101** em [[TEST-REPORT]].
