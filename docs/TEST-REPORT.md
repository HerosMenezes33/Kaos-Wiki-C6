# Relatório de Testes, Quality Gate & Matriz de Rastreabilidade 01–101 (Master 8.1)

#testes #quality-gate #rastreabilidade #master-8-1 #kaos-atlas

- **Data:** 2026-12-13
- **Código Ativo:** `D:\Projetos\KAOS-Atlas`
- **Validação de dados (`npm run validate:data`):** **PASS** (43 receitas V3, 38 fichas de monstros).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (0 erros bloqueantes, 0 referências externas em runtime).
- **Auditoria de Dependências (`npm run audit:deps` / `npm audit --audit-level=high`):** **PASS** (**0 vulnerabilidades**).
- **Testes Unitários (Vitest — `npm test`):** **84/84 PASS** em 18 arquivos (incluindo `src/lib/master81.test.ts` comprovando **ZERO MOCK DATA** nos defaults de produção, Knowledge Graph com 0 nós privados e Market Center sem preços inventados; `src/lib/formulaEngine.test.ts` 8/8; `src/lib/mapEngine.test.ts` 6/6).
- **Testes Backend (`npm run test:server` — `server/kaos-server.test.mjs`):** **3/3 PASS** (anti-SSRF, allowlist IA, HMAC cookie, isolamento multitenant `401/403`, gateway API First com **Circuit Breaker**, cache TTL, fallback SQLite e `l2tools-public-api`).
- **Build de Produção (`npm run build` — `tsc -b && vite build`):** **PASS** (0 erros TypeScript).
- **Testes E2E Cross-Browser (`npm run test:e2e` — Chromium, Firefox, WebKit, Mobile 390×844):** **41 PASSED, 3 SKIPPED intencionais** (medição `1920×1080` exclusiva de Chromium desktop), **0 violações `axe-core`**, **0% regressão visual** em `/`, **zero-scroll `1920×1080`** confirmado em `/` e `/side`, **25 rotas operacionais 100% offline**.
- **Inspeção Visual Real (Master 8.1):** 3 novas capturas verificadas e catalogadas em [[Referencias Visuais]] (`Referencias/Master-8.1/knowledge-graph.png`, `raid-boss-center.png`, `zero-mock-player-hub.png`).

---

## Matriz Completa de Rastreabilidade (Seções 01–101 — Master Implementation 8.1)

> Regra de prevalência: Parte V (Seções **88–101**) prevalece sobre diretrizes anteriores (ex.: **API First** substitui download massivo obrigatório; **ZERO MOCK DATA** substitui qualquer seed demo em produção).

| Seções | Domínio / Requisito | Módulo / Rota | Arquivos Principais | Verificação / Evidência | Status Honesto |
|---|---|---|---|---|---|
| **01–04** | Missão, Filosofia, Governança & Hierarquia de Fontes | Obsidian + Portal (`/portal`) | `DECISIONS.md`, `PROJECT-RULES.md`, `DATA-SOURCES.md` | [[KAOS-Ecosystem.canvas]], `master81-research-matrix.json` | **APROVADO** |
| **05–10** | Recipes Crafter V3 Preservado (43 receitas, Blacksmith sob B, zero scroll) | `/side`, `/`, `/recipes` | `src/App.tsx`, `src/components/DetailPanel.tsx`, `src/components/AtlasMap.tsx` | E2E `0%` pixel diff, `zero-scroll 1920×1080`, `validate:data` | **APROVADO** |
| **11–18** | Portal Público, KAOS UI, Catálogos (Items, Monsters, Quests, Sets, Skills, Classes, Mechanics) | `/portal`, `/items`, `/monsters`, `/quests`, `/sets`, `/skills`, `/classes`, `/mechanics` | `src/modules/portal/`, `monsters/`, `quests/`, `sets/`, `skills/`, `mechanics/` | 41 E2E cross-browser, 0 `axe-core`, filtros combináveis em `/monsters` | **APROVADO** |
| **19–25** | Database SQLite C6 (45 tabelas) + KAOS API v1 + L2API/aCis | `/api/v1/interlude/*`, `/admin` | `database/kaos-atlas.sqlite`, `server/kaos-api-v1.mjs`, `data-engine/` | `PRAGMA integrity_check=ok`, `fk=0`, 9.206 itens, 6.472 NPCs, 51 sets | **APROVADO** |
| **26–30** | Biblioteca Gráfica, Direitos Comerciais & Independência | `/assets/`, `Asset Resolver` | `scripts/audit-independence.mjs`, `ASSETS-AUDIT.md`, `LICENSE-AUDIT.md` | 0 hotlinks, 278 assets locais íntegros; ícones NCSoft/Vindication sem licença mantidos em quarentena | **BLOQUEADO EXTERNAMENTE** *(licença comercial de ícones NCSoft/Vindication)* |
| **31–38** | Smart Search, Knowledge Engine & IA Opcional com RAG Seguro | `/search`, `/admin` | `src/lib/smartSearch.ts`, `src/lib/knowledgeEngine.ts`, `server/kaos-server.mjs` | `smartSearch.test.ts`, `<RETRIEVED_DATA>`, allowlist SSRF, desligada por padrão (`R$ 0`) | **APROVADO** |
| **39–46** | Player Hub, Personagens, Equipamentos, Inventário, Smart Craft Canvas & Smart Farm Visual | `/companion/*`, `/workshop`, `/farm` | `src/modules/companion/PlayerHub.tsx`, `L2EquipmentSlots.tsx`, `L2InventoryGrid.tsx`, `CraftWorkshop.tsx`, `SmartFarmVisual.tsx` | `smartCraftFarm.test.ts`, `master81.test.ts` (estados vazios sem mock), capturas 6.2 & 8.1 | **APROVADO** |
| **47–52** | CP Manager, Clan Manager, RBAC Multitenant & Autenticação OAuth | `/companion/cp`, `/clan`, `/api/auth/*` | `src/lib/authRbac.ts`, `src/modules/clan/ClanManager.tsx`, `server/kaos-server.mjs` | `test:server` (HMAC cookie + isolamento `401/403`); OAuth Google/Discord aguarda credenciais de produção | **PARCIAL** *(contrato pronto; credenciais OAuth externas pendentes)* |
| **53–58** | Event Engine, Notification Center, Visual Workflow Builder & Comunicação | Sino global, `/clan`, `/admin` | `src/lib/eventEngine.ts`, `src/lib/notificationEngine.ts`, `src/lib/workflowBuilder.ts`, `server/kaos-server.mjs` | `eventNotification.test.ts`, `master62.test.ts`, relay anti-SSRF; envios externos reais aguardam tokens autorizados | **PARCIAL** *(motor local + relay SSRF aprovados; destinos externos pendentes)* |
| **59–64** | Interactive Workspace (Janelas L2), Global Interaction Engine & Command Center (`Ctrl+K`) | `/workspace`, global `Ctrl+K` | `src/modules/workspace/InteractiveWorkspace.tsx`, `src/components/CommandCenter.tsx`, `EntityActionMenu.tsx` | `master62.test.ts`, E2E desktop/mobile, RBAC em comandos privados | **APROVADO** |
| **65–70** | i18n 4 Idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`) | Seletor global | `src/lib/i18n.ts`, `src/i18n/*.json`, `TRANSLATION-COVERAGE.md` | UI 100% traduzida nos 4 idiomas (UTF-8/cirílico verificado); textos editoriais/entidades RU/ES parciais | **PARCIAL** *(UI 100%; tradução editorial completa de entidades RU/ES pendente)* |
| **71–76** | Editorial, Patch Notes, Servidores Patrocinados, Publicidade & Modelo Comercial | `/editorial`, `/servers`, `/admin` | `src/lib/editorialStore.ts`, `src/modules/editorial/`, `EDITORIAL-SYSTEM.md` | Zero posts/campanhas mock em produção (`master81.test.ts`), controles admin preservados | **APROVADO** |
| **77–80** | KAOS Map Engine (PMfun 117 mapas, 93 C6, 18 camadas, 6 dungeons multi-andar, Admin Map Manager) | `/map`, `/farm`, `/workspace`, `/admin` | `src/lib/mapEngine.ts`, `src/components/KaosInteractiveMap.tsx`, `src/modules/admin/MapManager.tsx`, `data-engine/extractors/pmfun-maps.mjs` | `mapEngine.test.ts` (6/6), RMSE `< 10⁻⁶`, 3 capturas em `Referencias/Map-Engine/`; 92 mapas secundários PMfun aguardam revisão comercial | **APROVADO** *(motor/calibração 100%; revisão comercial PMfun pendente)* |
| **81–87** | L2Tools Reverse Engineering, KAOS Formula Engine, Character Builder, Combat Simulator, Teleport, Soul Crystal & Calculadoras Econômicas | `/simulator`, `/craft/*`, `/admin` | `src/lib/formulaEngine.ts`, `teleportPlanner.ts`, `soulCrystalPlanner.ts`, `economicCalculators.ts`, `PlannersHub.tsx`, `FormulaManager.tsx` | `formulaEngine.test.ts` (8/8), `Evasion=117` exato, 0 `eval`, 3 capturas em `Referencias/L2Tools-Integration/`; itens PTS não validados marcados `pending-validation` | **APROVADO** *(com lacunas PTS rotuladas honestamente)* |
| **88–90** | Parte V — Prevalência + Research Engine (12 Fontes Oficiais Auditadas) | `data-engine/reports/` | `data-engine/reports/master81-research-matrix.json`, `DATA-SOURCES.md` | 11 fontes auditadas HTTP 200 + `LinEngine` (`ENOTFOUND` documentado) | **APROVADO** |
| **91–92** | Parte V — Data Federation Hardening (API First + Circuit Breaker + Backoff + Dedup + Cache Age) | `server/api-gateway/`, `/admin` | `server/api-gateway/adapters.mjs`, `provider-registry.mjs`, `ApiControlCenter.tsx` | `server/kaos-server.test.mjs` (3/3 PASS), fallback automático para SQLite | **APROVADO** |
| **93–94** | Parte V — Knowledge Graph (`/graph`), Raid Boss Center (`/raids`) & Market Center (`/craft/market`) | `/graph`, `/raids`, `/craft/market` | `src/lib/knowledgeGraphEngine.ts`, `KnowledgeGraph.tsx`, `RaidBossCenter.tsx`, `PlannersHub.tsx` | `master81.test.ts`, 120 bosses C6 reais, 0 nós privados, 0 preços inventados, 2 capturas reais | **APROVADO** |
| **95** | Parte V — **ZERO MOCK DATA** em Produção | Toda a plataforma | `companionStorage.ts`, `smartCraftEngine.ts`, `editorialStore.ts`, `workflowBuilder.ts`, `authRbac.ts` | `master81.test.ts` + captura `zero-mock-player-hub.png`; fixtures sintéticas isoladas em `*.test.ts` | **APROVADO** |
| **96–98** | Parte V — Segurança, Dependências, Acessibilidade & Deploy Econômico | `server/`, `deploy/` | `server/kaos-server.mjs`, `deploy/`, `SECURITY.md`, `DEPLOYMENT.md` | `npm audit --audit-level=high` (0 vulns), `0 axe-core`, CSP, anti-SSRF, 51 MB RSS | **APROVADO** |
| **99–101** | Parte V — Pendências Externas Transparentes, Governança Obsidian/Canvas & Backup Independente + Restauração Isolada | `D:\Obsidian\Kaos\`, `D:\KAOS-Atlas-Backups\` | `HANDOFF.md`, `BACKUP-INDEX.md`, `KAOS-Atlas-Architecture.canvas`, `KAOS-Ecosystem.canvas` | `orphans=0`, `unrefImgs=0`, `brokenCanvas=0`, ZIP final + SHA-256 + restauração isolada PASS | **APROVADO** |

---

## Adendo KAOS Atlas 9.0 — Recuperação Integral + Catálogo Completo de 342 Quests Jogáveis C6 (2026-12-13)

- **Validação de dados (`npm run validate:data`):** **PASS** (43 receitas V3, 38 monstros).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
- **Auditoria de Dependências (`npm audit --audit-level=high`):** **PASS** (**0 vulnerabilidades**).
- **Testes Unitários (Vitest — `npm test`):** **95/95 PASS** em 21 arquivos (incluindo `src/lib/kaos90.test.ts`: classificação de skills C6, distinção multi-token `Soulshot B`, grafo de classes preservando `id=0`, isolamento de Barakiel exclusivamente em `#246` + requisito `subclass ativa` nas 4 partes Noblesse, reconciliação integral de `342` quests com `341/341` `verified-playable`, `0` `partial-gap` e `#127` preservada `local-review-only`).
- **Testes Backend (`npm run test:server`):** **3/3 PASS** (`/api/v1/interlude/quests` com `342` itens, `GET /api/v1/interlude/quests/350` `200`, `GET /api/v1/interlude/quests/127` `200` `local-review-only`, todos os `13` IDs `25..655` `200`, `/quests/999999` `404`, `/skills` com `total` filtrado preservando `Expertise S #239`, `/classes` preservando `id=0`).
- **Pipeline de Dados (`npm run engine:build` + `reconcile-quests-90.mjs`):** **PASS** (atualização SQLite in-place preservando tabelas `l2_*` e `operate_type`, todas as `341/341` fichas individuais L2-Servera cacheadas, `6` URLs compartilhadas protegidas contra vazamento entre quests).
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros; `quests-reconciled` code-split em chunk lazy `299 kB gzip`).
- **Testes E2E Cross-Browser (`npm run test:e2e` — Chromium, Firefox, WebKit, Mobile 390×844):** **57 PASSED, 0 FAILED, 3 SKIPPED intencionais** (viewport `1920×1080` exclusivo de Chromium desktop), cobrindo `atlas.spec.ts`, `noblesse.spec.ts` e `site-chrome.spec.ts`, **0 violações `axe-core`**, **0% diff visual em `/` e `/side`**, 5 famílias de quests (`#1`, `#401`, `#350`, `#234`/`#25` índice clicável de 18 etapas, `#127` base local aCis, `#501` clã offline), paginação 1ª/Meio/Última em `/items`, `/monsters`, `/skills` e `/quests`, checklist persistente e mobile `390×844` sem overflow horizontal.
- **Reconciliação de Quests (`data-engine/reports/quests-reconciliation-90.json`):** `342` IDs totais (`328` triplas + `13` L2-Servera/cliente + `1` local aCis `#127`), `341/341` fichas L2-Servera cacheadas (`306` dedicadas + `6` grupos de URL compartilhada protegidos), `2.052` etapas reais (`1.859` com vínculo a NPC), **`341` `verified-playable`**, **`0` `partial-gap`**, **`1` `local-review-only` (`#127`)**, `116` guias longos com índice clicável (`>= 6` etapas), `57` fichas com decisões/rotas alternativas e `46` divergências entre fontes documentadas.
- **Inspeção Visual Real (KAOS 9.0):** 15 capturas verificadas em [[Referencias Visuais]] (`Referencias/KAOS-9.0/kaos90-*.png`).

---

## Adendo Auditoria Funcional Integral — Deep-Links, Craft 871 Receitas & Grafo Dinâmico (2026-12-13)

- **Regra Aplicada:** Regra #16 de [[Regras para Agentes KAOS]] e [[FUNCTIONAL-AUDIT-MATRIX]].
- **Validação de dados (`npm run validate:data`):** **PASS** (43 receitas V3, 38 monstros).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
- **Testes Unitários (Vitest — `npm test`):** **95/95 PASS** em 21 arquivos.
- **Testes Backend (`npm run test:server`):** **3/3 PASS** (incluindo `GET /api/v1/interlude/recipes/6899` com expansão recursiva, `/items/recipe-arcana-mace-60-6899`, `/monsters/zaken`, `/skills/expertise-s`).
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros).
- **Testes E2E Cross-Browser (`npm run test:e2e` — Chromium, Firefox, WebKit, Mobile 390×844):** **69 PASSED, 0 FAILED, 3 SKIPPED intencionais** (viewport `1920×1080` exclusivo de Chromium desktop), cobrindo `atlas.spec.ts`, `noblesse.spec.ts`, `site-chrome.spec.ts` e o novo `tests/e2e/functional-audit.spec.ts` (`Recipe: Arcana Mace (60%) #6899` em `Abrir`, `Planejar Craft` com recálculo `2×`, `Grafo` e `Proveniência`; `#7580 Draconic Bow 60%`; `#1806 Soulshot B`; slug legado `/items/recipe-arcana-mace-60-6899`; `/monsters/29022`; `/skills/239`; `/farm → Bestiário`), com **0 violações `axe-core`** e **0% diff visual em `/` e `/side`**.
- **Auditoria Prática no Navegador (33 verificações ao vivo):** **33/33 PASS** (`0` erros de console, `0` erros de página, `0` requisições HTTP ≥ 400, `0` imagens quebradas nas 14 rotas auditadas).
- **Inspeção Visual Real (Auditoria Funcional):** 4 capturas verificadas em [[Referencias Visuais]] (`Referencias/Functional-Audit/audit-01-search-6899.png` a `audit-04-grafo-6899.png`).

## Adendo Wiki Completeness & Original Assets — Interlude C6 Only (2026-12-13)

- **Regra Aplicada:** Regra #19 de [[Regras para Agentes KAOS]], [[PROJECT-STATUS]], [[ORIGINAL-ASSETS-AUDIT]] e [[DECISIONS#ADR-017 — Wiki Completeness & Original Assets (Interlude C6 Only, 6 Estados de Validação, Classificação de 2.618 Skills, Recompensas na Listagem e Tutoriais Jogáveis de Quests)|ADR-017]].
- **Pipeline C6 (`node scripts/kaos-wiki-completeness-pipeline.mjs`):** **PASS** (`data-engine/archive/non-interlude-removed.json`: arquivadas `1` quest Kamael `#127`, `33` skills Deleted/none/GM-Test, `2` drops Battle Manual Kamael de `atlas.json` e `2` PNGs Kamael; enriquecidos `6.472` NPCs em `l2_npc_enriched` e `2.618` skills em `l2_skill_metadata`; `341/341` quests C6 com recompensas estruturadas e `2.044` etapas iniciantes).
- **Validação de dados & Assets 6 Estados (`npm run validate:data`):** **PASS** (`276` locais + `271` cache físico, `0` corrompidos, `0` arquivos não-C6, `14` categorias com `validationStates`).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `brokenInternalLinks: 0`, `runtimeExternalReferences: 0`, `PRAGMA foreign_key_check = 0`).
- **Testes Unitários (Vitest — `npm test`):** **95/95 PASS** em 21 arquivos (incluindo verificação de `341` quests C6, `#127` arquivada, `Letters of Love #1 → Necklace of Knowledge ×1`, `100%` recompensas e etapas iniciantes, e `0` rótulos cirílicos em `platformBundle.skills`).
- **Testes Backend (`npm run test:server`):** **3/3 PASS** (`quests: 341`, `questsAcisSql: 328`, `uniqueSkills: 2618`, `playableSkills: 677`, `playableSkillsWithIcons: 677`, `GET /quests/127 -> 404`, `GET /skills?category=player -> 677`, `GET /quests?reward=Necklace+of+Knowledge -> #1`, `GET /monsters/18001` enriquecido, `GET /assets/coverage` com `14` categorias e 6 estados).
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros).
- **Testes E2E Cross-Browser (`npm run test:e2e` — Chromium, Firefox, WebKit, Mobile 390×844):** **77 PASSED ativos, 0 FAILED, 3 SKIPPED intencionais** (viewport `1920×1080` exclusivo de Chromium desktop; bateria final Chromium `20/20 PASS` após correção determinística de imagens `loading="lazy"` + Firefox/WebKit/Mobile validados), **`0` violações `axe-core`** (incluindo correção de `image-redundant-alt` via `ItemIcon decorative`), **`0%` diff visual em `/` e `/side`**.
- **Inspeção Visual Real (6 capturas verificadas e polidas):** `Referencias/wiki-completeness-2026-12-13/01-portal-dynamic-counts.png` a `06-side-crafter-preserved.png` (tooltip não recortado, `Gatekeeper Roxxy #30006` exato na Etapa 1, toolbar responsiva em 1440px, `/side` intacto em 1920×1080).

## Adendo Original Creature Asset Pipeline — Auditoria de Fontes, Remoção de Chutes Nominais & 9 Módulos Consumidores (2026-12-13)

- **Referência:** [[ORIGINAL-CREATURE-ASSET-PIPELINE]] e [[DECISIONS#ADR-018 — Original Creature Asset Pipeline, Remoção de Chutes Nominais e Registro Honesto do Bloqueio Legal/Cliente C6|ADR-018]].
- **Pipeline & Validação (`npm run validate:data`):** **PASS** (`validate-data.mjs` + `creature-asset-pipeline.mjs --audit` + `audit-assets.mjs` → `6.472` entidades em `l2_creature_models`, `0` modelos `npcgrp`, `38` WebPs legados / `35` hashes únicos, `0` chutes por nome, `0` aprovados comercialmente, `6.434` sem imagem, `0` corrompidos, `0` não-C6).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
- **Testes Unitários (Vitest — `npm test`):** **99/99 PASS** em 22 arquivos (incluindo `src/lib/creatureAssetPipeline.test.ts`: validação binária WebP/PNG, separação de texturas/escalas no parser `npcgrp.txt`, ingestão isolada `--ingest-npcgrp` + `--ingest-renders` comprovando zero chutes nominais e universo real `6.472` no `getAssetCoverageReport()`).
- **Testes Backend (`npm run test:server`):** **3/3 PASS**.
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros).
- **Testes E2E Cross-Browser (`npm run test:e2e` — Chromium, Firefox, WebKit, Mobile 390×844):** **81 PASSED, 0 FAILED, 3 SKIPPED intencionais** (viewport `1920×1080` exclusivo de Chromium desktop), incluindo `Original Creature Asset Pipeline` validando `/api/v1/interlude/creatures/coverage`, `/api/v1/interlude/npcs/20530` e `20313`, carregamento real (`naturalWidth > 0`) dos modelos representativos `#20035`, `#20043`, `#20312`, `#20521`, estado honesto de `#20530 Young Red Keltir` e `#20116 Fox`, e consistência em Smart Search, Knowledge Graph e Portal Quick Search — com **`0` violações `axe-core`** e **`0%` diff visual em `/` e `/side`**.
- **Inspeção Visual Real (7 capturas verificadas):** `Referencias/creature-asset-pipeline-2026-12-13/01-bestiary-representative-tracker-skeleton-20035.png` a `07-portal-quick-search-tracker-skeleton.png` (`0` imagens quebradas).

## Adendo Skill Atlas Critical Recovery & Data Quality — 7 Universos, Zero `"none"` & Zero Vazamentos Técnicos (2026-12-13)

- **Referência:** [[SKILL-ATLAS-RECOVERY]] e [[DECISIONS#ADR-019 — Skill Atlas Critical Recovery & Data Quality Pipeline (7 Universos, `l2_skill_assets`, Zero `"none"`, Zero Vazamentos Técnicos e Reversão de Ícones Sem `skillgrp.txt`)|ADR-019]].
- **Pipeline & Validação (`npm run validate:data`):** **PASS** (`validate-data` + `creature-asset-pipeline` + `skill-asset-pipeline` + `audit-assets` → `2.618` skills em `l2_skill_assets`, `7` universos, `811` refs comprovadas, `156` PNGs físicos válidos, `0` aprovadas comercialmente, `3.690` linhas `"none"` limpas, `7` ícones sem `skillgrp.txt` revertidos, `0` cirílico/mojibake, `0` corrompidos).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `runtimeExternalReferences: 0`).
- **Testes Unitários (Vitest — `npm test`):** **103/103 PASS** em 23 arquivos (incluindo `src/lib/skillAssetPipeline.test.ts`: validação PNG, tradução `TARGET_*`, parser `skillgrp.txt`, limpeza `"none"`, classificação `raid_boss`/`augment` e ingestão isolada `--ingest-skillgrp` + `--ingest-icons`).
- **Testes Backend (`npm run test:server`):** **3/3 PASS** (incluindo `/api/v1/interlude/skills/coverage`, `/skills?category=raid_boss -> 248`, `/skills/4001 -> structured_derived`, `playableSkillsWithIcons: 670`).
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros).
- **Testes E2E Cross-Browser (Chromium, Firefox, WebKit, Mobile 390×844):** **85 PASSED, 0 FAILED, 3 SKIPPED intencionais** (`81` existentes + `4` novos cross-browser da `Skill Asset & Data Quality Pipeline`), **`0` violações `axe-core`**, **`0%` diff visual em `/` e `/side`**.
- **Inspeção Visual Real (5 capturas verificadas):** `Referencias/skill-atlas-recovery-2026-12-13/01-skills-player-acumen-1085-clean-ui.png` a `05-skills-player-song-of-wind-268.png` (`0` imagens quebradas, `0` vazamentos técnicos).

## Adendo Portal 12 Capas Temáticas + Gate Integral 88 Testes E2E (2026-12-14)

- **Referência:** [[DECISIONS#ADR-020 — Portal: Correção Visual Prioritária com 12 Capas Temáticas Full-Width (Padrão `Mapa de Aden`)|ADR-020]] e [[Referencias Visuais]].
- **Validação de dados & Assets (`npm run validate:data`):** **PASS** (`287` arquivos locais incluindo `11` capas `public/assets/portal-covers/*.jpg` otimizadas `768×432` Q86 + `/assets/maps/aden-interlude.jpg` preservado + `390` ícones em cache, `0` corrompidos, `0` não-C6).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
- **Testes Unitários (Vitest — `npm test`):** **103/103 PASS** em 23 arquivos.
- **Testes Backend (`npm run test:server`):** **3/3 PASS**.
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, 0 erros).
- **Gate E2E Completo (`npm run test:e2e` — 88 testes nos 4 navegadores: Chromium, Firefox, WebKit, Mobile 390×844):** **85 PASSED, 0 FAILED, 3 SKIPPED intencionais** (`1920×1080` Chromium-only), validando `12/12` capas carregadas no Portal (`0` `.portal-showcase-row`), Skill Atlas Recovery (`7` universos, zero `"none"`, zero vazamento técnico), Creature Asset Pipeline, Wiki Completeness C6, **`0` violações `axe-core`** e **`0%` regressão visual em `/` e `/side`**.
- **Inspeção Visual Real (3 capturas verificadas):** `Referencias/portal-covers-2026-12-14/01-portal-12-covers-1440-full.png`, `02-portal-12-covers-grid-1920.png` e `03-portal-12-covers-mobile-390.png`.

## Adendo Master Prompt — Definitive Quality Recovery + Gate Integral 100 Testes E2E (2026-12-14)

- **Referência:** [[DECISIONS#ADR-021 — Master Prompt Definitive Quality Recovery (Quest Classic Table + Split Scroll, Skills Real Relations, Bidirectional Bestiary, Visual Smart Search & Editorial Cover Separation)|ADR-021]], [[QUEST-ATLAS-QUALITY]], [[WORKSPACE-SCROLL-STANDARD]], [[VISUAL-SMART-SEARCH]] e [[PORTAL-CINEMATIC-CARDS]].
- **Validação de dados, pipelines & manifesto (`npm run validate:data`):** **PASS** (`287` locais + `445` cache, `0` corrompidos, `0` não-C6, `14` Keltir/Fox auditadas, `12/12` capas editoriais válidas separadas de entidades, `quest-coords-audit.json` com colisões `116 → 15`).
- **Auditoria de Independência (`npm run audit:independence`):** **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
- **Testes Unitários (Vitest — `npm test`):** **106/106 PASS** em 24 arquivos (incluindo `src/lib/masterPromptQuality.test.ts`).
- **Testes Backend (`npm run test:server`):** **3/3 PASS**.
- **Build de Produção (`npm run build`):** **PASS** (`tsc -b && vite build`, `0` erros).
- **Gate E2E Completo (`npm run test:e2e` — 100 testes nos 4 navegadores: Chromium, Firefox, WebKit, Mobile 390×844):** **97 PASSED, 0 FAILED, 3 SKIPPED intencionais** (`1920×1080` Chromium-only), cobrindo `master-prompt-quality.spec.ts` (Quest tabela clássica 8 colunas, `25/50/100`, ordenação, scroll independente + alcance da etapa `#21`, divisor redimensionável + presets, 9 quests Seção 32; `BOSS Chant of Life #4784` sem `Nível Mín. Classe` + relações reais + Bosses clicáveis + `55` níveis em `Elemental Heal #58` + link bidirecional Bestiário ↔ Skills; 10 consultas visuais Seção 32), **`0` violações `axe-core`**, e **`0%` diff visual em `/` e `/side`**.
- **Inspeção Visual Multi-Viewport (10 capturas verificadas — `0` overflow):** `Referencias/master-prompt-2026-12-14/01-*.png` a `10-*.png` cobrindo `1920×1080`, `1366×768`, `1280×720`, `768×1024` e `390×844`.

## Adendo Rodada Independente de Validação Visual do Portal + Cadeia Completa `AGENTS.md` (2026-12-14)

- **Escopo autorizado:** Nova verificação independente e reproduzível dos `12` cards do Portal no padrão estrutural de `Mapa de Aden` (`11` capas `public/assets/portal-covers/cover-*.jpg` + `/assets/maps/aden-interlude.jpg` preservado) e preservação integral de `/side`, tratando o backup `02:30` apenas como baseline. Nenhuma alteração em código de produção; único ajuste determinístico em `tests/e2e/atlas.spec.ts:529-546` (esperar `waitUntil: 'networkidle'` + decodificação das `<img>` visíveis no viewport antes de `toHaveScreenshot` para eliminar race condition de decodificação assíncrona no WebKit sem alterar snapshots).
- **Inspeção Visual, Geometria & Navegação em Viewports Reais (`5` novas capturas verificadas):** `Referencias/portal-visual-verification-2026-12-14/01-portal-1920x1080-full.png` a `05-portal-mobile-390x844-full.png` — `12/12` cards com estrutura idêntica ao `Mapa de Aden` (`card 368×225px`, mídia `366×92px`, `.portal-module-card--art` + `.portal-module-media` + `.portal-module-media-fade` + `.portal-module-body`), `0` fileiras de ícones (`.portal-card-showcase` / `.portal-showcase-row`), `12/12` capas carregadas, `12/12` rotas de navegação com `0` 404s, `0` overflow em `1920×1080`, `1440×900`, `1280×720` e `390×844`, e `/side` preservado (`43` receitas, `Materiais` + `Shots` + `Blacksmith`, zero-scroll `1920×1080`).
- **Cadeia Obrigatória Completa `AGENTS.md` Pós-Última Alteração (porta `4173`; porta `4181` preservada sem interferência):**
  - `npm run engine:build`: **PASS** (`ok: true`, `errors: []`, `0` cirílico).
  - `npm run validate:data`: **PASS** (`43` receitas, `38` perfis de monstros, `287` locais + `474` cache, `0` corrompidos, `0` não-C6, `12/12` capas editoriais válidas, `14` Keltir/Fox auditadas).
  - `npm run audit:independence`: **PASS** (`blockingErrors: []`, `runtimeExternalReferences: 0`, `missingImages: 0`, `corruptedFiles: 0`).
  - `npm test` (Vitest): **106 PASSED, 0 FAILED, 0 SKIPPED** (`24` arquivos).
  - `npm run test:server`: **3 PASSED, 0 FAILED, 0 SKIPPED**.
  - `npm run build` (`tsc -b && vite build`): **PASS** (`0` erros).
  - `npm run test:e2e` (suíte integral de `100` testes cross-browser em Chromium, Firefox, WebKit e Mobile `390×844`): **97 PASSED, 0 FAILED, 3 SKIPPED intencionais** (`atlas.spec.ts:73` zero-scroll `1920×1080` pulado intencionalmente em Firefox, WebKit e Mobile, aprovado em Chromium), **`0` violações `axe-core`**, **`0%` diff visual** em `/` e `/side`.
- **Transparência sobre proveniência e bloqueios externos:** As `11` capas do Portal são composições editoriais locais (`kaos-editorial-ai-assisted-cover`, `isInGameScreenshot: false`, `768×432` JPEG Q86, `831.6 KB`), estritamente separadas de `Original Entity Assets`; `Mapa de Aden` (`public/assets/maps/aden-interlude.jpg`) possui dimensões naturais reais `906×1310` px (`301.95 KB`, SHA-256 `A192BFF4498607FBCF37AF30CC93FDA4F0531B74E6BA4C7B35FDA06356D0DE13`, status `legacy-map-pending-commercial-review`). Caso sejam exigidas capturas in-game reais C6 para as 11 cenas, todas permanecem bloqueadas aguardando material do proprietário; seguem igualmente abertos os bloqueios externos de licença comercial/cliente C6 (criaturas/skills/ícones) e credenciais OAuth/webhooks.

## Adendo KAOS WIKI — Pacotes Autorizados A1 → B → C → D + Gate Integral 100 Testes E2E (2026-12-14)

- **Escopo executado (sem A2 / sem rename físico de pastas):**
  - **A1:** Marca pública `KAOS WIKI · Lineage II — Interlude C6` em `index.html`, cabeçalho, rodapé, títulos de rota, hero do Portal, Smart Search e 4 idiomas (`i18n.ts`), preservando `/side` e pastas físicas.
  - **B:** 4 bandeiras SVG (`EN / PT / RU / ES` em `HeaderFlags.tsx`), temas `Escuro / Claro / Automático` persistentes (`theme.ts` + paleta clara real em `site-chrome.css`), `Guilder → Clan Tools`, remoção de `Workspace L2` da navegação e rodapé compacto escuro estilo L2-Servera (`SiteFooter.tsx`, aviso NCSOFT, Privacidade, Termos, Contato & Feedback, Anuncie Conosco, sem perfis sociais inventados).
  - **C:** `ContextualMapModal.tsx` (popup interativo de mapa na página atual preservando filtros em Monstros, Quests, Raids e Teleport/Soul Crystal); `RaidBossCenter.tsx` em lista horizontal compacta por **grade dos equipamentos inteiros** com ícones originais via `GET /api/v1/interlude/raids/drops` (`221` bosses, `1.589` equipamentos inteiros C6; partes/recipes nos Detalhes); reorganização do painel inferior de `MonsterAtlas.tsx`; remoção de toda palavra `"build"` da UI visível do `CharacterSimulator.tsx` (sem vínculo ao clã).
  - **D:** `Webhook Studio → Discord Center` em `ClanManager.tsx` e `WebhookStudio.tsx` com badge de papel validado no servidor (`Administrador`, `Líder do Clã`, `Líder de CP`, `Membro`).
- **Cadeia Obrigatória Completa `AGENTS.md` Pós-Última Alteração (porta `4173`; porta `4181` preservada):**
  - `npm run engine:build`: **PASS** (`ok: true`, `errors: []`).
  - `npm run validate:data`: **PASS** (`43` receitas, `38` perfis de monstros, `287` locais + `706` cache, `0` corrompidos, `0` não-C6).
  - `npm run audit:independence`: **PASS** (`blockingErrors: []`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`).
  - `npm test` (Vitest): **106 PASSED, 0 FAILED, 0 SKIPPED** (`24` arquivos).
  - `npm run test:server`: **3 PASSED, 0 FAILED, 0 SKIPPED**.
  - `npm run build` (`tsc -b && vite build`): **PASS** (`0` erros).
  - `npm run test:e2e` (suíte completa de `100` testes cross-browser em Chromium, Firefox, WebKit e Mobile `390×844`): **97 PASSED, 0 FAILED, 3 SKIPPED intencionais** (`atlas.spec.ts:73` zero-scroll `1920×1080` Chromium-only), **`0` violações `axe-core`**, **`0%` diff visual em `/` e `/side`**.
- **Inspeção Visual Real (7 capturas verificadas — `0` console/page/HTTP errors):** `Referencias/kaos-wiki-a1-d-2026-12-14/01-portal-dark-1920x1080.png` a `07-portal-mobile-390x844.png`.

## Adendo Reorganização do Quest Atlas (Ref. PMfun + Auditoria Cruzada `367 × 341`) · 2026-12-14

- **Etapa 1 — Auditoria Cruzada em `D:\KAOS-Research`:** `audit_quests_reconciliation.py` → `exports/quests-cross-audit.json` e `.md` (`367` posts L2-Servera × `341` quests C6 do Atlas, `310` correspondências cobrindo `315/341`, `7` posts com marcadores não-C6 isolados, `54` localizações catalogadas, `99` quests com localização ausente honestamente agrupadas em `Outras Localizações (Não Especificada)` sem inventar dados).
- **Etapa 2 — Integração UI (`QuestAtlas.tsx` + `site-chrome.css`):** agrupamentos expansíveis/recolhíveis por **Localização** (padrão, com ícone de região, contagem, faixa de níveis e barra de progresso) e alternância para **Nível**, **Categoria**, **Recompensa** e **Lista Plana**, preservando as **8 colunas compactas** da tabela clássica, filtros, rolagem e painel redimensionável; painel direito enriquecido com `Abrir no Mapa` em popup contextual, `Retomar Etapa`, `Classe / Modalidade` e `Ver no Mapa (Popup)` por etapa com coordenadas verificadas.
- **Cadeia Obrigatória Completa `AGENTS.md` Pós-Última Alteração:** `engine:build` PASS · `validate:data` PASS (`287` locais + `735` cache, `0` corrompidos, `0` não-C6) · `audit:independence` PASS · Vitest **106/0/0** · Server **3/0/0** · `build` PASS · E2E cross-browser **97 passed / 0 failed / 3 skipped intencionais**, **`0` violações `axe-core`**, **`0%` diff visual** em `/` e `/side`.
- **Inspeção Visual Real (4 capturas verificadas — `0` console/page/HTTP errors, `0` overflow mobile):** `Referencias/quest-atlas-reorg-2026-12-14/01-*.png` a `04-*.png`.

## Adendo Master Prompt Enciclopédia C6 — Class & Skill Atlas (`89` Classes) + Luxury Shop Giran (`50` Itens C6) · 2026-12-14

- **Auditoria de Dados (`D:\KAOS-Research\l2-servera-knowledge.sqlite` + `data-engine/cache/l2api/interlude/`):** `PRAGMA integrity_check = ok`, `12.902` posts (`0` grupos SHA-256 duplicados, `12.272` títulos EN / `630` títulos RU), `89` classes C6 com árvores reais (`minPlayerLevel`, `skillLevel`, `spCost`), `334` spellbooks C6 e `50` itens reais da Luxury Shop de Giran (`multisells.json`: `300974001` Galladucci + `300984001`/`300984002` Alexandria).
- **Novas APIs & Módulos:** `GET /api/v1/interlude/classes/:id` e `GET /api/v1/interlude/luxury-shop` ([kaos-api-v1.mjs](file:///D:/Projetos/KAOS-Atlas/server/kaos-api-v1.mjs)); `ClassDetailView.tsx` integrado a `SkillAtlas.tsx` (todas as `89` classes clicáveis na árvore de 5 raças, cabeçalho em 3 áreas, 7 abas, grade interativa de níveis, modos *Aprendidas neste nível* / *Acumuladas*, cálculo exato de SP e modal de progressão de habilidade); `LuxuryShop.tsx` em `/luxury` (`Wiki → Luxury Shop`, categorias, calculadora real sem preços inventados, lista de compras persistente e popup contextual de mapa).
- **Cadeia Obrigatória Completa `AGENTS.md` Pós-Última Alteração:** `engine:build` PASS · `validate:data` PASS (`287` locais + `762` cache, `0` corrompidos, `0` não-C6) · `audit:independence` PASS · Vitest **106/0/0** · Server **3/0/0** · `build` PASS · E2E cross-browser **97 passed / 0 failed / 3 skipped intencionais**, **`0` violações `axe-core`**, **`0%` diff visual** em `/` e `/side`.
- **Inspeção Visual Real (5 capturas verificadas — `0` console/page/HTTP errors):** `Referencias/master-prompt-encyclopedia-2026-12-14/01-*.png` a `05-*.png`. *(Observação honesta: em `05-luxury-shop-mobile-390x844.png`, o grid inline de 2 colunas em `/luxury` sobrepõe parcialmente no viewport `390px` e fica registrado para polimento responsivo.)*

Relacionados: [[PORTAL-CINEMATIC-CARDS]] · [[QUEST-ATLAS-QUALITY]] · [[VISUAL-SMART-SEARCH]] · [[WORKSPACE-SCROLL-STANDARD]] · [[SKILL-ATLAS-RECOVERY]] · [[ORIGINAL-CREATURE-ASSET-PIPELINE]] · [[PROJECT-STATUS]] · [[ORIGINAL-ASSETS-AUDIT]] · [[FUNCTIONAL-AUDIT-MATRIX]] · [[MASTER-PLAN]] · [[DECISIONS]] · [[DATA-SOURCES]] · [[Referencias Visuais]] · [[BACKUP-INDEX]] · [[HANDOFF]]

---

## 2026-12-14 (06:05) — Regra Permanente de Design, UI/UX & Estrutura Global (Pós-Auditoria Cruzada Codex)

- **Escopo**: Padronização global (GlobalHeader -> AtlasHeroHeader -> main -> SiteFooter) no container oficial 1340px (x=290..1630 em 1920×1080), remoção da rolagem interna indevida do <main> nas páginas editoriais (rodapé sempre após todo o conteúdo e ullPage sem truncamento), compactação mobile do AtlasHeroHeader (390×844), proxy /api no ite.config.ts para garantir ícones de Armor Sets também via Vite dev/preview, e preservação integral do /side (Recipes Crafter V3, 1920×1080 zero-scroll,  % diff).
- **Validação Geométrica Real (1920×1080 e 390×844)**:
  - headerH: 64, heroX: 290, heroW: 1340, overflowX: false em /portal, /quests, /skills, /sets, /luxury, /raids.
  - /side: mainBottom: 1080, docScrollH: 1080, mainOverflowY: hidden, overflowX: false.
  - Mobile 390×844: overflowX: false (scrollW: 390) em /portal, /quests, /sets, /luxury, /raids;   erros de console/página/rede.
- **Cadeia Obrigatória Pós-Última Edição (AGENTS.md)**:
  - 
pm run engine:build: OK (  erros).
  - 
pm run validate:data: OK (287 locais + 768 cache,   corrompidos,   não-C6).
  - 
pm run audit:independence: OK (  ausentes,   quebrados,   externos em runtime).
  - 
pm test: **24/24 suites, 106/106 passed**.
  - 
pm run test:server: **3/3 passed**.
  - 
pm run build: OK (3.73s).
  - 
pm run test:e2e: **97 passed / 0 failed / 3 skipped** (intencionais: /side 1920×1080 em mobile e 2 snapshots exclusivos desktop/chromium) nos 4 projetos (chromium, irefox, webkit, mobile).
- **Evidências Visuais**: D:\Obsidian\Kaos\KAOS-Atlas\Referencias\global-design-rule-2026-12-14\ ( 1-quests-unified-hero-1920x1080.png,  3-luxury-unified-hero-1920x1080.png,  4-luxury-mobile-fixed-390x844.png,  5-portal-1340px-fullpage-1920x1080.png,  6-sets-icons-unified-1920x1080.png).

---

## 2026-12-14 (06:25) — Regra Permanente: Arquitetura Administrativa Independente

- **Separação Estrita**:
  - **Site Público (src/ → dist/, :4173)**: Portal, Wiki, Ferramentas, Simuladores, Feed/Patch Notes/Updates & Envio Comunitário (/community),   links/menus/componentes administrativos (hasAdminNav: 0), bundle público reduzido em ~125 kB, /side (Recipes Crafter V3) e alinhamento 1340px 100% preservados.
  - **Painel Administrativo Independente (dmin/ → dist-admin/, Host: admin.* / :4174)**: build próprio (
pm run build:admin), Design System próprio (dmin/src/admin.css), obots.txt (Disallow: /), X-Robots-Tag: noindex, nofollow, noarchive, <meta name="robots" content="noindex, nofollow, noarchive">.
- **Segurança & Backend Compartilhado (server/admin-engine.mjs + database/kaos-atlas.sqlite)**:
  - Login independente + **2FA TOTP (RFC 6238)** obrigatório, RBAC por permissão no backend, sessões isoladas (kaos_admin_sid HttpOnly; SameSite=Strict; Secure em HTTPS), revogação individual de sessões, rate limiting, log imutável de auditoria, CMS live sem redeploy, edição direta da Wiki com revisões, upload comunitário com validação de assinatura binária (magic bytes) e moderação obrigatória antes da publicação.
- **Gate Obrigatório Completo Pós-Edição**:
  - engine:build: OK | alidate:data: OK | udit:independence: OK (  erros).
  - 
pm test: **24/24 suites, 106/106 passed**.
  - 
pm run test:server: **4/4 passed** (incluindo suíte integral de 2FA TOTP, 
oindex, moderação de mídia, CMS live e revogação).
  - 
pm run build: OK (dist/ + dist-admin/).
  - 
pm run test:e2e: **97 passed / 0 failed / 3 skipped** (intencionais) nos 4 navegadores.

---

## 2026-12-14 (06:52) — Regra Permanente: Autenticação e Identidade (Google OAuth 2.0 / OIDC + PKCE)

- **Identidade Centralizada (server/identity-engine.mjs + src/lib/googleAuth.ts)**:
  - Acesso público 100% livre para consulta da Wiki, ferramentas, simuladores e leitura de comentários.
  - Autenticação exclusiva via **Google Sign-In** (OAuth 2.0 + OpenID Connect Authorization Code Flow com **PKCE S256**, escopos mínimos openid email profile), validação RS256 JWKS (iss, ud, 
once, exp), proteção CSRF (state one-time), cookie kaos_user_sid (HttpOnly; SameSite=Lax; Secure em HTTPS), perfil automático (users) sem privilégios administrativos automáticos e exclusão permanente **LGPD** (DELETE /api/auth/account).
  - Global Header integrado com botão oficial "Entrar com Google" (desconectado) e menu do avatar (conectado) com   overflow horizontal em 390px e 1920px; modal contextual discreto preservando página e rascunhos; /profile (UserProfileHub.tsx) e comentários/votação em /community.
- **Gate Obrigatório Completo Pós-Edição**:
  - engine:build: OK | alidate:data: OK | udit:independence: OK (  erros).
  - 
pm test: **24/24 suites, 106/106 passed**.
  - 
pm run test:server: **5/5 passed** (incluindo fluxo criptográfico real RSA-2048 JWKS + PKCE S256 + retorno contextual + privacidade + isolamento admin + exclusão LGPD).
  - 
pm run build: OK (dist/ + dist-admin/).
  - 
pm run test:e2e: **97 passed / 0 failed / 3 skipped** (intencionais) nos 4 navegadores.

---

## 2026-12-14 (16:54) — KAOS Global Layout & Symmetry Standard (Correção Global do Design System)

- **Global Header**: removido botão "Entrar com Google" do cabeçalho público (mantendo autenticação contextual nas ações protegidas e menu discreto quando autenticado); eliminada quebra do menu Servidores em todas as 7 resoluções desktop (1280×720 até 3840×2160) e nos 4 idiomas (PT, EN, RU, ES), hdrH=62px, wrap=false.
- **Container Global Único (--kaos-container-max: 1340px, --kaos-gutter: 18px desktop / 10px mobile)**: consolidado em src/site-chrome.css e src/styles.css cobrindo Global Header, Hero Header, <main> de todas as 25 rotas públicas (Portal, Luxury Shop, Smart Search, Craft Workshop, Teleport/Soul Crystal/Shots/Market, Mapa Mundo, Smart Farm, Simulator, Quests, Skills, Armor Sets, Monstros, Itens, Mecânicas, Graph, Raids, Servidores, Community, Profile, Companion, Clan) e Global Footer com **dL=0px, dR=0px** (<= 1px de tolerância). Exceção /side (Recipes Crafter V3) 100% preservada.
- **Evidências Visuais Antes/Depois**: D:\Obsidian\Kaos\KAOS-Atlas\Referencias\global-symmetry-2026-12-14\ (efore/ e fter/).
- **Gate Obrigatório Completo Pós-Edição**:
  - engine:build: OK | alidate:data: OK | udit:independence: OK (  erros).
  - 
pm test: **24/24 suites, 106/106 passed**.
  - 
pm run test:server: **5/5 passed**.
  - 
pm run build: OK (dist/ + dist-admin/).
  - 
pm run test:e2e: **101 passed / 0 failed / 3 skipped** (intencionais) nos 4 navegadores, incluindo a nova suíte permanente 	ests/e2e/layout-symmetry.spec.ts.

---

## 2026-12-14 (17:22) — Estabilização Visual, Estrutural e Funcional (Wiki=Portal, Tema SVG, Hero 95%/100% & Busca 50%/60%)

- **Global Header**: KAOS WIKI | [Wiki | ▾] | Conhecimento ▾ | Ferramentas ▾ | Mundo ▾ | Clan Tools ▾ | Servidores | Buscar Ctrl+K | [EN PT RU ES] | [SVG Lua/Sol] — sem "Portal", sem botão Google público, sem texto "Escuro/Claro",   quebras em desktop.
- **Hierarquia Visual**: Hero 95% (1273px) centralizado simetricamente sobre Conteúdo Principal 100% (1340px, atio=0.95); comparativos reais da busca do Hero capturados em D:\Obsidian\Kaos\KAOS-Atlas\Referencias\stabilization-2026-12-14\ (**Exemplo A: 50% / 608px** e **Exemplo B: 60% / 729px**).
- **Gate Completo**: engine:build OK | alidate:data OK | udit:independence OK | 106/106 unitários | 5/5 servidor | uild OK (dist/ + dist-admin/) | **101 passed / 0 failed / 3 skipped** nos 4 navegadores (chromium, irefox, webkit, mobile).

---

## 2026-12-14 (17:34) — KAOS — Global Dropdown Standard

- **Componente Compartilhado**: src/components/GlobalDropdownMenu.tsx + estilos Dark/Light em src/site-chrome.css aplicados a todos os menus dropdown do Global Header (Wiki, Conhecimento, Ferramentas, Mundo, Clan Tools e menu do avatar autenticado).
- **Padronização**: largura 340px (320–360px), padding: 16px, título alinhado à esquerda, descrição abaixo, divisores discretos, ícone SVG de cadeado à direita (substituindo "Requer login") com tooltip traduzido (PT/EN/RU/ES), navegação por teclado e lign="end" para evitar corte na borda.
- **Gate Completo**: engine:build OK | alidate:data OK | udit:independence OK | 106/106 unitários | 5/5 servidor | uild OK | **101 passed / 0 failed / 3 skipped** nos 4 navegadores.

---

## 2026-12-14 (17:59) — KAOS — Global Contextual Hero Header Standard

- **Componente Único**: src/components/GlobalContextualHeroHeader.tsx adotado em PortalHome.tsx e em todos os 20 módulos internos via AtlasHeroHeader.tsx.
- **Consistência Pixel-Idêntica**: /portal, /luxury, /farm, /search, /workshop, /quests, /sets, /skills — heroW=1273, heroH=258, 	itleFont=32px, 	itleLeft=353, searchLeft=353, searchW=608, searchAlignedLeft=true, atalhos padronizados .portal-cta-primary/.portal-cta-secondary e faixa tátil mobile única.
- **Gate Completo Pós-Edição**: engine:build OK | alidate:data OK | udit:independence OK | 106/106 unitários | 5/5 servidor | uild OK (dist/ + dist-admin/) | **101 passed / 0 failed / 3 skipped** nos 4 navegadores.


---

## Rodada 2026-12-14 18:30 — KAOS — L2Servera Editorial Reference (`Source-Based Structural Fidelity`)

- **Escopo:** Auditoria real dos `129` guias `ob-igre` em `D:\KAOS-Research\l2-servera-knowledge.sqlite` (marcadores DOM reais `ez-toc`, `g-intro`, `g-panel`, `g-note`, `<details class="mob-fold">`, `div.g-scroll > table.mob-dt`), reconstrução editorial completa de `src/modules/mechanics/GameMechanicsAtlas.tsx` + estilos Dark/Light em `src/site-chrome.css` (catálogo editorial 3 colunas com capas locais autorizadas 16:9, badges, resumos, contadores e paginação; leitor individual 2 colunas com sumário navegável sticky, intro box, seções numeradas, accordions `<details>` expansíveis, tabelas completas sem truncamento, chips internos da KAOS Wiki, navegação Anterior/Próximo e strip de 3 artigos relacionados; 3 calculadoras C6 preservadas; `0` hotlinks externos) e registro permanente da regra `KAOS — Source-Based Structural Fidelity` em `AGENTS.md`, `GEMINI.md`, `docs/DESIGN-RULES.md`, `docs/PROJECT-RULES.md` e Obsidian.
- **Gate Obrigatório Pós-Última Alteração:**
  - `npm run engine:build`: **PASS** (`ok: true`, `0` erros, `0` requisições externas)
  - `npm run validate:data`: **PASS** (Database válida: 43 recipes, 38 monstros, 0 corrompidos, 0 não-C6)
  - `npm run audit:independence`: **PASS** (`ok: true`, `0` missingImages, `0` corruptedFiles, `0` runtimeExternalReferences)
  - `npm test`: **PASS** (`24/24` arquivos, `106 passed / 0 failed / 0 skipped`)
  - `npm run test:server`: **PASS** (`5 passed / 0 failed / 0 skipped`)
  - `npm run build`: **PASS** (`dist/` + `dist-admin/` compilados sem erros)
  - `npx playwright test --workers=3`: **PASS** (`101 passed / 0 failed / 3 skipped` intencionais do Recipes Crafter desktop 1920x1080 em Firefox/WebKit/Mobile; Chromium/Firefox/WebKit/Mobile todos com `0 failures`)
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\l2servera-editorial-2026-12-14\`):**
  - `01-mechanics-editorial-catalog-dark-1920x1080.png` (12 cards, `ovX: false`)
  - `02-mechanics-article-reader-dark-1920x1080.png` (`/mechanics/debaffy`, `hasToc: true`, `17` accordions, `ovX: false`)
  - `03-mechanics-editorial-catalog-light-1920x1080.png` (Light theme limpo, mobile `ovX: false`)
- **Preservações:** `/side` (`Recipes Crafter V3`) intacto (`0%` diff), porta `4181` intocada, backups anteriores preservados.


---

## Rodada 2026-12-14 18:56 — Reformulação do Footer Global (`KAOS — Global Footer Standard`)

- **Escopo:** Criação do componente único reutilizável `src/components/GlobalFooter.tsx` (`data-standard="KAOS-Global-Footer-Standard"`) aplicado em todas as páginas públicas (preservando `/side` e o painel administrativo independente), seguindo estrutura compacta de 3 linhas (`153px` em desktop `1920×1080`, container `1340px` alinhado `290..1630`), 4 idiomas (PT/EN/RU/ES), temas Escuro/Claro, integração real de `Contato`, `Enviar feedback` e `Reportar erro` ao painel administrativo (`POST /api/v1/public/contributions` com `kind: feedback | bug_report | contact` em `server/admin-engine.mjs`), zero redes sociais não configuradas, botão voltar ao topo, slot comercial reservado (`hidden`) e registro permanente da regra em `AGENTS.md`, `GEMINI.md`, `docs/DESIGN-RULES.md`, `docs/PROJECT-RULES.md` e Obsidian.
- **Gate Obrigatório Pós-Última Alteração:**
  - `npm run engine:build`: **PASS** (`ok: true`, `0` erros, `0` requisições externas)
  - `npm run validate:data`: **PASS** (Database válida: 43 recipes, 38 monstros, 0 corrompidos, 0 não-C6)
  - `npm run audit:independence`: **PASS** (`ok: true`, `0` missingImages, `0` runtimeExternalReferences)
  - `npm test`: **PASS** (`24/24` arquivos, `106 passed / 0 failed / 0 skipped`)
  - `npm run test:server`: **PASS** (`5 passed / 0 failed / 0 skipped`)
  - `npm run build`: **PASS** (`dist/` + `dist-admin/`)
  - `npx playwright test --workers=3`: **PASS** (`101 passed / 0 failed / 3 skipped` intencionais do Recipes Crafter desktop 1920×1080; `0` violações axe-core nos 4 navegadores)
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\global-footer-2026-12-14\`):**
  - `01-global-footer-dark-1920x1080.png` (`153px`, `1340px`, `ovX: false`)
  - `02-global-footer-light-1920x1080.png` (Light theme limpo)
  - `03-global-footer-mobile-390x844.png` (`237px`, `ovX: false`)


---

## Rodada 2026-12-14 21:08 — KAOS ATLAS — ARMOR SETS C6 (UI/UX, Integridade de Dados & Integração)

- **Escopo:** Auditoria integral e reconciliação dos `51` Armor Sets canônicos Interlude C6 (`scripts/rebuild-armor-sets-c6.mjs`: `l2_armor_sets` 51 + `l2_items` 9.206 + `l2_recipes` 871 + `l2_drops` 29.531 + `D:\KAOS-Research\extraction\raw\html\en\about_game\all-sets-intelude_18286.html` 44 sets + slugs/unseal legados). Removido `Tateossian Jewelry Set` (joia S-Grade fora de Armor Sets), incluídos `3` Clan Oath (D) + `3` Apella (A), corrigido `Chain Hood (#2413)` → `Cabeça`, recuperadas `166` P.Defs ausentes + pesos/slots/ícones, corrigidos `6` sets Robe com números soltos (`366`, `461`, etc.), vinculados `179` recipes C6 em `110` peças (`41` sets fabricáveis). Criados `GlobalFilterButton.tsx`, `ArmorSetCard.tsx`, `ArmorSetDetailView.tsx` (6 abas: Visão geral, Equipamentos, Recipes & Craft / Planejar Craft do Set, Enchant, Comparador sob demanda, Farm & Obtenção + Mapa em pop-up), `setsI18n.ts` (PT/EN/RU/ES), estendido `GlobalContextualHeroHeader.tsx` com painel Heavy/Light/Robe, registrada suíte E2E `tests/e2e/armor-sets.spec.ts` e regras permanentes da Seção 21.
- **Gate Obrigatório Pós-Última Alteração:**
  - `npm run engine:build`: **PASS** (`ok: true`, `0` erros, `0` requisições externas)
  - `npm run validate:data`: **PASS** (`43` recipes, `38` monstros, `0` corrompidos, `0` não-C6)
  - `npm run audit:independence`: **PASS** (`ok: true`, `0` missingImages, `0` runtimeExternalReferences)
  - `npm test`: **PASS** (`24/24` arquivos — `107 passed / 0 failed / 0 skipped`)
  - `npm run test:server`: **PASS** (`5 passed / 0 failed / 0 skipped`)
  - `npm run build`: **PASS** (`dist/` + `dist-admin/`)
  - `npx playwright test --workers=3`: **PASS** (`105 passed / 0 failed / 3 skipped` intencionais do Recipes Crafter desktop 1920×1080; `0` violações axe-core nos 4 navegadores)
- **Responsividade verificada (9/9 resoluções, `ovX: false`, `51` cards):** `390×844`, `768×1024`, `1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`, `3440×1440`, `3840×2160`.
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\armor-sets-c6-2026-12-14\`):** `01-armor-sets-catalog-dark-1920x1080.png`, `02-armor-sets-catalog-light-1920x1080.png`, `03-armor-sets-detail-craft-1920x1080.png`, `04-armor-sets-mobile-390x844.png`.


---

## Rodada 2026-12-14 21:33 — Armor Sets C6: Painel Dual no Hero (65% Armor Sets / 35% Armor Grades) + Grade 3 Colunas Desktop

- **Escopo:** Adicionado painel compacto **Armor Grades** (`S`, `A`, `B`, `C`, `D`, `No-Grade` em 2 colunas × 3 linhas, reutilizando `GlobalFilterButton` com contadores dinâmicos) ao lado direito do painel **Armor Sets** (`65% / 35%` exatos, altura idêntica `313px / 313px`), combinação sincronizada (`Heavy + S-Grade`), remoção de controles duplicados acima do catálogo e catálogo desktop em **3 cards por linha** (`sameRowSGradeCards=3`, `ovX: false`).
- **Gate Obrigatório Pós-Última Alteração:** `engine:build` PASS, `validate:data` PASS, `audit:independence` PASS, `npm test` (`107 passed / 0 failed`), `test:server` (`5 passed / 0 failed`), `build` PASS, `npx playwright test --workers=3` (`105 passed / 0 failed / 3 skipped`, `0` violações axe-core nos 4 navegadores).
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\armor-sets-dual-hero-2026-12-14\`):** `01-armor-sets-dual-hero-dark-1920x1080.png`, `02-armor-sets-dual-hero-light-1920x1080.png`, `03-armor-sets-dual-hero-mobile-390x844.png`.


---

## Rodada 2026-12-14 21:52 — Armor Sets C6: Reestruturação Compacta dos Cards (Grid 3/2/1, Gap 16px, Linha Única de Stats)

- **Escopo:** Compactação visual de `ArmorSetCard.tsx` e `site-chrome.css` sem remover nenhuma informação ou integração: grid responsivo 3/2/1 colunas com `gap: 16px`, borda superior colorida por categoria (Heavy dourado `#d69c46`, Light verde `#49b378`, Robe azul `#4e96e8`), P.Def + Peso + Recipes em uma única linha, bônus positivos em verde e penalidades em vermelho, ícones originais compactos (`24×24`), e 3 botões de ação alinhados na base (`Ver detalhes`, `Comparar`, `Planejar Craft`).
- **Gate Obrigatório Pós-Última Alteração:** `engine:build` PASS, `validate:data` PASS, `audit:independence` PASS, `npm test` (`107 passed / 0 failed`), `test:server` (`5 passed / 0 failed`), `build` PASS, `npx playwright test --workers=3` (`105 passed / 0 failed / 3 skipped`, `0` violações axe-core nos 4 navegadores).
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\armor-sets-compact-cards-2026-12-14\`):** `01-compact-cards-dark-1920x1080.png`, `02-compact-cards-light-1920x1080.png`, `03-compact-cards-tablet-900x1024.png`, `04-compact-cards-mobile-390x844.png`.


---

## Rodada 2026-12-14 22:05 — Armor Sets C6: Ícones de Receita Interativos, Tooltip Rico e Pop-up de Receita (`PieceRecipeModal`)

- **Escopo:** Reorganização de cada equipamento nos cards de Armor Sets em linha compacta única (`34px`) com fundo individual discreto contendo `[Ícone original da receita] [Ícone do equipamento] [Nome clicável -> /items/:id] [Grade] [P.Def/S.Def] [% sucesso]`. Tooltip rico ao hover/focus no ícone da receita (nome, ícone, chance, nível de craft e materiais com ícones/quantidades) + pop-up interativo `src/modules/sets/PieceRecipeModal.tsx` ao clique com seletor de múltiplas receitas (`100%`/`60%`), lista completa de materiais, fontes de Drop/Spoil e 5 ações integradas (`Adicionar ao planejamento`, `Recipes Crafter`, `Craft Workshop`, `Árvore de Craft`, `Smart Farm`). Preservada a diferenciação clara entre ícone da receita (planejamento individual) e botão `Planejar Craft` na base (planejamento completo do conjunto).
- **Gate Obrigatório Pós-Última Alteração:** `engine:build` PASS, `validate:data` PASS, `audit:independence` PASS, `npm test` (`107 passed / 0 failed`), `test:server` (`5 passed / 0 failed`), `build` PASS, `npx playwright test --workers=3` (`105 passed / 0 failed / 3 skipped`, `0` violações axe-core nos 4 navegadores).
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\armor-sets-recipe-icons-2026-12-14\`):** `01-recipe-icons-dark-1920x1080.png`, `02-recipe-tooltip-hover-1920x1080.png`, `03-recipe-modal-open-1920x1080.png`.


---

## Rodada 2026-12-14 22:32 — KAOS — Image Quality Standard (Nitidez Nativa L2, Pop-up de Ampliação e Regra Permanente)

- **Escopo:** Auditoria real das dimensões nativas em `D:\KAOS-Research\extraction\assets\images` e `data-engine/cache/icons` (`927` ícones originais C6 são `32×32 px` nativos; `1/51` set possui render frontal `1024×1024` na pesquisa — `front_robe_zubei_high__3339e4e139.png`, pendente revisão de licença comercial; `50/51` sets aguardam renders oficiais de corpo inteiro C6 sem uso de IA). Aplicado globalmente `.kaos-item-icon-frame img { object-fit: contain; image-rendering: pixelated; filter: none; transform: none; }` em `src/site-chrome.css`, capa dos cards de Armor Sets ajustada para escala nativa `32×32` sem upscaling borrado, criado pop-up pixel-perfect `2×` `src/modules/sets/SetImageZoomModal.tsx` e registrada a regra permanente **KAOS — Image Quality Standard** em `AGENTS.md`, `GEMINI.md`, `docs/DESIGN-RULES.md`, `docs/PROJECT-RULES.md` e Obsidian.
- **Gate Obrigatório Pós-Última Alteração:** `engine:build` PASS, `validate:data` PASS, `audit:independence` PASS, `npm test` (`107 passed / 0 failed`), `test:server` (`5 passed / 0 failed`), `build` PASS, `npx playwright test --workers=2` (`105 passed / 0 failed / 3 skipped`, `0` violações axe-core nos 4 navegadores).
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\kaos-image-quality-2026-12-14\`):** `01-sharp-icons-32px-dark-1920x1080.png`, `02-set-image-zoom-modal-1920x1080.png`.


---

## Rodada 2026-12-14 22:55 — KAOS — Implementação Integrada C6 (`orca-prompt-mestre.md` Etapas 1–5)

- **Escopo:**
  1. **Etapa 1 (Armor Sets & Padrão Visual Global):** `GradeBadge` compartilhado atualizado com ícones originais de Cristal de Grade Interlude C6 (`1458`–`1462` D/C/B/A/S + fallback `NG`), Hero `Armor Sets` com ícones originais `Imperial Crusader Breastplate` (#6373), `Draconic Leather Armor` (#6379) e `Major Arcana Robe` (#6383), `Armor Grades` 2×3 retangular com ícone original à esquerda e remoção integral da barra secundária (contador no cabeçalho do catálogo e filtros complementares no Hero).
  2. **Etapa 2 (Wiki Editorial):** limpeza de métricas de extração da UI pública em `GameMechanicsAtlas.tsx`, classificação explícita entre **Fórmulas Interlude C6** e **Atributos, Bônus & Efeitos** (`MP+21`, `Poison 60%`, `Hold 40%` fora de fórmulas) e botões de compartilhar + sugerir correção via moderação admin.
  3. **Etapa 3 (Weapon Special Abilities C6):** base centralizada `scripts/build-weapon-sa-c6.mjs` → `src/data/weapon-sa-c6.json` (`161` armas C6, `460` variantes SA, `198` recipes vinculados, `24` Dual Swords `+4`, `0` High Five) e módulo `src/modules/weapons/WeaponSpecialAbilitiesAtlas.tsx` (`/special-abilities`, menu Conhecimento, Hero dual, tabela interativa `Arma | Grade | P.Atk | M.Atk | Stage | Red | Green | Blue`, busca `Acumen`, pop-up SA e guia editorial C6).
  4. **Etapa 4 (Item Relationship Engine):** componente compartilhado `src/components/ItemRelationshipEngine.tsx` (`Recipe → Craft → Arma Base → Ramificações reais de SA / Dual +4 → Planejamento Integrado`).
  5. **Etapa 5 (Regras & Validação):** todas as 7 regras permanentes registradas em `AGENTS.md`, `GEMINI.md`, `DESIGN-RULES.md`, `PROJECT-RULES.md` e Obsidian; nova suíte E2E `tests/e2e/weapon-special-abilities.spec.ts`.
- **Gate Obrigatório Pós-Última Alteração:** `engine:build` PASS, `validate:data` PASS, `audit:independence` PASS, `npm test` (`107 passed / 0 failed`), `test:server` (`5 passed / 0 failed`), `build` PASS, `npx playwright test --workers=2` (`109 passed / 0 failed / 3 skipped`, `0` violações axe-core nos 4 navegadores).
- **Evidências Visuais (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\master-integrado-c6-2026-12-14\`):** `01-armor-sets-etapa1-dark-1920x1080.png`, `02-weapon-sa-catalog-dark-1920x1080.png`, `03-weapon-sa-ire-modal-1920x1080.png`.


## Gate P3 — KAOS Wiki P0 (Correções Obrigatórias) + P1 (Refinamentos) + P2 (Governança) (2026-12-15)

- **`npm run engine:build`**: PASS (`ok: true`, `errors: []`, `networkRequests: 0`)
- **`npm run validate:data`**: PASS (`397` ativos locais + `1.285` cache, `0` corrompidos, `0` não-C6)
- **`npm run audit:independence`**: PASS (`ok: true`, `missingImages: 0`, `corruptedFiles: 0`, `runtimeExternalReferences: 0`, `blockingErrors: []`)
- **`npm test` (Vitest)**: **24/24 arquivos, 107/107 PASSED** (`0` failed)
- **`npm run test:server`**: **6/6 PASSED** (`0` failed)
- **`npm run build`**: PASS (`tsc -b`, client + admin)
- **`npx playwright test --workers=2` (Chromium, Firefox, WebKit, Mobile)**: **129 passed / 0 failed / 3 skipped** (skips intencionais: snapshot visual Chromium-only nos 3 projetos não-Chromium)
  - Inclui nova suíte dedicada `tests/e2e/p0-p1-visual-standards.spec.ts` (**12/12 PASSED** nos 4 navegadores)
  - Inclui `tests/e2e/unified-encyclopedia.spec.ts`, `armor-sets.spec.ts`, `weapon-special-abilities.spec.ts`, `mechanics-editorial.spec.ts`, `layout-symmetry.spec.ts`, `site-chrome.spec.ts`, `functional-audit.spec.ts`, `atlas.spec.ts`, `master-prompt-quality.spec.ts`, `noblesse.spec.ts`
- **Auditoria Visual Real (`D:\Obsidian\Kaos\KAOS-Atlas\Referencias\p0-correcoes-2026-12-15\`)**: 12/12 capas do Portal carregadas (`11 .webp` L2Servera + `aden-interlude.jpg`, `0` quebradas), 56/56 ícones de Grade carregados sem letra externa redundante, 4 ícones semânticos de categoria, `0` truncamento no painel contextual, `0` erros console/rede, `/side` preservado zero-scroll.
