# Changelog — KAOS Atlas Master Implementation 4.0 (2026-12-13)

### Implementado (Master 4.0)
- **KAOS Smart Search (`/search` + Portal):** indexação automática de 2.899 registros, busca exata por ID, correção ortográfica Levenshtein, 38 sinônimos L2, consultas estruturadas, autocomplete, histórico e isolamento de privacidade.
- **KAOS Knowledge Engine:** roteador inteligente separando busca, motor lógico determinístico e IA opcional (RAG seguro com `<RETRIEVED_DATA>`).
- **Smart Craft Individual & CP (`/companion/craft`):** árvore recursiva, reservas anti-dupla contagem, separação custo/tentativa vs probabilidade, log de sucesso/falha e consolidação voluntária da CP.
- **Smart Farm Individual & CP (`/companion/farm`):** cruzamento automático dos materiais faltantes do Smart Craft com monstros C6 (sem taxas/hora inventadas) + registro 1-clique integrado.
- **KAOS Event Engine & Central de Notificações Multicanal:** persistência de eventos confirmados, trilha de auditoria, inbox privada, fila persistente com idempotência/retry/backoff, horários silenciosos e firewall de privacidade.
- **Painel Administrativo Central (`/admin`):** governança real, configuração de IA (desativada por padrão), configuração de canais/webhooks sem código, eventos e diagnóstico.
- **Infraestrutura Econômica:** servidor monólito `server/kaos-server.mjs` (zero dependências, anti-SSRF, 51 MB RSS), stack `deploy/` (Dockerfile, Docker Compose + Caddy + Postgres opcional) e benchmark real.

### Preservado
- Recipes Crafter V3 em `/side` (+ `/` e `/recipes`) intacto com 43 recipes e zero scroll em `1920×1080`.

Relacionados: [[PROJECT-STATUS]] · [[TEST-REPORT]] · [[BACKUP-INDEX]]

## Master Implementation 6.2 — 2026-12-13
- **KAOS Player Hub & Reestruturação Privada:** Removido jargão de protótipo/debug; navegação lateral contextual; layout personalizável de cards.
- **Native Game UI & Global Interaction Engine:** `L2EquipmentSlots` (paperdoll + Drag & Drop + modal DB), `L2InventoryGrid` (livre/reservado/faltante sem auto-consumo), `EntityActionMenu` acessível e **KAOS Command Center (`Ctrl + K`)** com gate RBAC.
- **Interactive Workspace (`/workspace`):** Janelas múltiplas estilo L2 (`F1–F6`), modo encaixado/livre, tela cheia, persistência e fallback mobile.
- **Smart Farm Visual (3 Áreas), Smart Craft Canvas (Undo/Redo, Pan, Minimapa, Comparação, Export/Import) e World Map com camadas independentes e rotas.**
- **KAOS Notification Center & 3 Níveis de Feedback:** Toasts sem layout shift, sino global com contador, 9 categorias, agrupamento inteligente, arquivamento preservando auditoria.
- **KAOS Visual Workflow Builder:** Editor visual sem JSON exclusivo do Líder de Clan com mascaramento de credenciais e estados transparentes de entrega.
- **Validação:** 64/64 Vitest, 3/3 server tests, 33/33 E2E ativos (3 skips intencionais), 0 `axe-core`, 23 rotas offline, `/side` 100% preservado.

## Structured Database Integration (L2API / aCis C6) — 2026-12-13
- Importados e consolidados 16 datasets estruturados em `database/kaos-atlas.sqlite` (45 tabelas, `integrity_check = ok`, 0 erros FK): 9.206 itens, 6.472 NPCs (3.150 monstros, 223 Raid Bosses), 29.531 drops/spoils, 40.878 spawns, 15.308 skill-levels (2.651 skills únicas), 871 recipes, 329 quests, 89 classes, 51 Armor Sets (51/51 P.Def numérico), 180 Hennas, 209 hunting zones e 19 regiões.
- Implementada **KAOS API v1 local** (`server/kaos-api-v1.mjs`), **Smart Search** reindexado (>4.000 docs), P.Def cross-validado no `ArmorSetsAtlas` e aba **Fontes & Database** com resolução/reversão de conflitos no `/admin`.
- Validação: 68/68 Vitest, 3/3 server tests, 33/33 E2E ativos (3 skips intencionais), 0 `axe-core`, `/side` 100% preservado.

## KAOS API First Architecture & API Control Center — 2026-12-13
- Implementado gateway centralizado em `server/api-gateway/` (adaptadores independentes, cache TTL configurável, rate-limit, timeout, fallback resiliente para SQLite e validação cruzada C6) sem necessidade de rebuild para trocar provedores.
- Adicionado **API Control Center** no `/admin` (`ApiControlCenter.tsx`) com RBAC admin e anti-SSRF no backend.
- Validado com 68/68 Vitest, 3/3 Server Tests (RBAC + SSRF + cache TTL + fallback), 33/33 E2E ativos (0 `axe-core`, `/side` intacto) e consulta ao vivo em `l2api-remote`.

## KAOS Map Engine — Mapas e Localizações — 2026-12-13
- Auditados **117 mapas** de `https://lineage.pmfun.com/list/map` via `data-engine/extractors/pmfun-maps.mjs`: **93** Interlude C6, **18** pós-C6 excluídos, **6** históricos pré-C6; metadados de licença comercial preservados sem hotlinks externos.
- Implementado motor centralizado `src/lib/mapEngine.ts` + `src/components/KaosInteractiveMap.tsx` com calibração afim (`RMSE < 10⁻⁶`), **18 camadas independentes** (3 privadas protegidas por RBAC), agrupamento automático de marcadores, **6 dungeons multi-andar** (incl. Tower of Insolence 1F–14F), camada de rótulos traduzidos em 4 idiomas e rotas personalizadas com polilinha SVG.
- Integrado globalmente em `/map`, `/farm`, `/workspace` e links diretos em `/monsters` e `/quests`, além do **Map Manager** no `/admin` (calibração, cadastro, prévia, publicar e reverter).
- Validado com **74/74 Vitest**, **3/3 Server Tests**, **37/37 Playwright E2E ativos** (Chromium/Firefox/WebKit/Mobile, 0 `axe-core`, `/side` zero-scroll `1920×1080` e 0% diff visual) e inspeção visual das 3 capturas em `Referencias/Map-Engine/`.

## KAOS Formula Engine, Builders, Planners & L2Tools Integration — 2026-12-13
- Engenharia reversa técnica e funcional de `manetli.com/en/apps/l2tools/` e `l2tools.org/` (OpenAPI 3.1 pública descoberta e integrada como adaptador independente `l2tools-public-api` no `server/api-gateway/`, validada ao vivo em `/api/gateway/interlude/soul-crystal/29022`).
- Implementado **KAOS Formula Engine** (`src/lib/formulaEngine.ts`, versão `c6-retail-2026.1`) com rastreabilidade passo a passo, teto de Dyes `+5`, tabela oficial de Enchant C6 e correspondência exata com experimento controlado L2Tools (`Evasion = 117` no Dark Fighter Nv.76).
- Reformulado **Character Builder & Combat Simulator (PvE/PvP)** em `/simulator`, e implementados **Teleport Planner** (Dijkstra menor custo vs menor saltos), **Soul Crystal Planner** (`0→13`) e **Calculadoras Econômicas** (15 receitas de Shots + Cristalização, 0 preços inventados) em `/craft/*` + **Fórmulas & Gatekeepers** no `/admin` (sem execução arbitrária de código).
- Validado com **82/82 Vitest**, **3/3 Server Tests**, **41/41 Playwright E2E ativos** (0 `axe-core`, `/side` intacto e 0% diff visual), inspeção visual das 3 capturas em `Referencias/L2Tools-Integration/` e backup final independente com restauração testada.

## Master Implementation 8.1 — Consolidação Final, ZERO MOCK DATA, Circuit Breaker, Knowledge Graph, Raids & Market — 2026-12-13
- **Research Engine (12 Fontes):** Auditadas ao vivo as 4 fontes adicionais da Seção 90 (`L2 Hub`, `L2DB.PRO`, `L2Interlude`, `Lineage2Wiki` — todas HTTP 200) consolidadas em `data-engine/reports/master81-research-matrix.json`.
- **ZERO MOCK DATA (Seção 95):** Purga integral de todos os personagens, CPs, estoques, projetos, posts, campanhas patrocinadas, workflows, tenants e preços fictícios dos defaults de produção; estados vazios limpos em `PlayerHub`, `SmartCompanion` e `InteractiveWorkspace`; fixtures sintéticas isoladas exclusivamente em `*.test.ts`.
- **Data Federation Hardening (Seção 91):** `server/api-gateway/adapters.mjs` e `provider-registry.mjs` endurecidos com **Circuit Breaker** (`3` falhas → `30s` cooldown), retries com backoff exponencial, deduplicação `inflight`, rejeição de payload malformado e `cacheAgeSec` explícito.
- **Novos Módulos Públicos & Filtros:** **KAOS Knowledge Graph** (`/graph`, arestas C6 reais tipadas, profundidade 1–2, 0 nós privados), **Raid Boss Center** (`/raids`, 120 bosses C6 georreferenciados reais + log manual rotulado), **Market Center** (`/craft/market`, `oferta-manual` vs `transacao-confirmada`, 0 preços inventados) e filtros combináveis em `/monsters` (`Com Spoil`, `Com Recipe`, `Com Quest`).
- **Qualidade & Rastreabilidade:** Matriz completa 01–101 em [[TEST-REPORT]], **84/84 Vitest**, **3/3 Server Tests**, **0 vulnerabilidades (`npm audit`)**, **41/41 Playwright E2E ativos** (3 skips intencionais, 0 `axe-core`, 0% diff em `/`, **25 rotas offline**), 3 capturas reais em `Referencias/Master-8.1/`, governança Obsidian sem órfãos e backup final independente com restauração isolada PASS.

## UX & Interaction Governance — Reorganização Real, Navegação por Intenção & KAOS Webhook Studio — 2026-12-13
- **Regra Permanente na Biblioteca KAOS:** Adicionada Regra #13 em [[Regras para Agentes KAOS]] e Regra #8 em [[PROJECT-RULES]] (obrigatória antes de qualquer mudança de interface nos projetos KAOS).
- **Navegação por Intenção & Limpeza Pública:** Substituída a barra plana de 15 links (fora de `/` e `/side`) por grupos orientados à intenção (`Portal`, `Consultar ▾`, `Planejar ▾`, `Executar ▾`, `Acompanhar ▾`, `Administrar` exclusivo do admin) reduzindo controles no topo de `20 → 9` (`-55%`) e eliminando jargão técnico nas rotas públicas; `/side` V3 100% preservado (`0%` diff visual).
- **Persistência Real de Sessão & Craft Workshop Zero Mock:** Adicionados `GET /api/auth/me` e `POST /api/auth/logout` no backend; purgados estoque e preços fictícios remanescentes do `CraftWorkshop` com **Modo Simples** padrão, botão `Sincronizar Meu Estoque` e `Opções Avançadas` sob demanda; adicionadas `42` ações contextuais diretas e retenção de contexto na Busca (`/search`).
- **KAOS Webhook Studio (Estilo Discohook — Seção 7):** Fluxo em 4 passos (`Destino` → `Template ou Entidade Real C6` → `Editar + Prévia Instantânea Discord` → `Confirmação Explícita`), validação dos limites oficiais do Discord com erros por campo, importação/exportação JSON compatível com Discohook e estados honestos (`Prévia / Na fila / Aceito pelo Discord / Falha`, 0 envios simulados).
- **Validação Completa:** **87/87 Vitest**, **3/3 Server Tests**, **0 vulnerabilidades (`npm audit`)**, **45/45 Playwright E2E ativos** (Chromium/Firefox/WebKit/Mobile, 3 skips intencionais, `0` `axe-core`, `0%` diff em `/`), comparativo real antes/depois em [[UX-AUDIT]] (`ux-audit-before.json` vs `ux-audit-after.json`) e 12 capturas em `Referencias/UX-Governance/`.

## Visual First & Game Native UX — KAOS Asset Engine, Armor Sets, Items, Skills & Asset Control Center — 2026-12-13
- **Governança Global:** Adicionada Regra #14 em [[Regras para Agentes KAOS]] e Regra #9 em [[PROJECT-RULES]] (**UX First + Visual First + Game Native UX + API First + Canvas First + Zero Mock Data + Quality Gate**).
- **KAOS Asset Engine & Design System (`src/lib/assetEngine.ts` + `KaosVisualKit.tsx`):** Resolução canônica por ID/crônica/licença com anti-SSRF; `2.545/9.173` itens e `62/183` peças de Armor Sets mapeados para os `194` PNGs locais autorizados (+ `38/38` retratos de monstros e mapa de Aden); estado neutro `AssetUnavailable` onde pendente de licença comercial (0 emojis genéricos ou ícones inventados por IA).
- **Reformulação Prioritária — Armor Sets (`/sets`):** Catálogo visual compacto, janela de equipamentos por slots (respeitando full-body e escudo opcional, sem arma obrigatória), enchant individual `+0..+16`, progresso honesto (`< 100%` se faltar peça/enchant), classificação correta de resistências (`Sleep/Hold -70%` positivo vs `DEX -2` penalidade), separação de P.Def base vs escudo vs atributos efetivos, `Comparador Lado a Lado` na primeira dobra e IDs/proveniência em `<details>`.
- **Game Native em Items, Skills & Admin:** **Inventário Visual** (`/items`, com modo `Lista` alternativo), **Barra de Habilidades Relacionadas (`BuffBar`)** (`/skills`, sem diamantes repetidos) e **Asset Control Center** integrado no `/admin` com denominadores reais, inspetor entidade ↔ asset e fluxo Prévia → Publicar → Reverter.
- **Validação:** **90/90 Vitest**, **3/3 Server Tests**, **0 vulnerabilidades**, **45/45 Playwright E2E ativos** (4 navegadores, `0` `axe-core`, `0%` diff em `/` e `/side`), relatórios `visual-first-before.json` vs `visual-first-after.json` e 7 capturas em `Referencias/Visual-First/`.

## KAOS Atlas 9.0 — Recuperação Integral + Catálogo Completo de 342 Quests Jogáveis C6 — 2026-12-13
- **Governança Global (14 Pilares Permanentes):** Formalizada a Regra #15 em [[Regras para Agentes KAOS]] e Regra #10 em [[PROJECT-RULES]] com critérios verificáveis (`Design First, UI First, UX First, Visual First, Original Assets First, Game Native UX, Context First, Workspace First, Functional First, Data Completeness First, API First, Canvas First, Zero Mock Data, Quality Gate`).
- **Catálogo Integral de 342 Quests Jogáveis C6 (`data-engine/extractors/reconcile-quests-90.mjs` + `QuestAtlas.tsx` + `GET /api/v1/interlude/quests/:id`):** Cruzamento canônico por ID entre cliente C6 (`questname.json`, 342 IDs, 2.052 etapas reais, 0 stubs genéricos), datapack aCis (`quests.json`, 329 IDs) e índice/fichas L2-Servera (`341` IDs): `328` triplamente confirmadas + `13` L2-Servera/cliente (`25, 120, 334, 335, 336, 343, 386, 501, 503, 504, 505, 635, 655`) + `#127` (*Kamael: A Window to the Future*) preservada com flag `local-review-only`. Template genérico `buildOriginalStepsPt` aposentado; `#350 Enhance Your Weapon` como referência de profundidade com link ao Soul Crystal Planner; requisitos, recompensas, divergências (`46`) e lacunas (`5` `partial-gap`) expostos separadamente; checklist persistente e fallback 100% offline.
- **Recuperação de Dados & UI KAOS 9.0:** Portal com 12 cards ilustrados e contadores reais ao vivo; `540/621` skills corrigidas de passiva para `Ativa`/`Toggle` + `/skills/:id` (níveis) + **Árvore de Raças e Classes** (`89` classes preservando `id=0` Human Fighter → `parent_class_id=0` Warrior); Busca multi-token `Soulshot B` com emblema neutro sem letra `P`; `CraftWorkshop` 3 colunas sem `0 a`; `SmartFarmVisual` público Lv.58 sem sobreposição de cards e drops agrupados; `/map` dominante com camadas colapsáveis; `/side` V3 100% intacto (`0%` diff visual).
- **Validação Completa:** **94/94 Vitest**, **3/3 Server Tests**, **0 vulnerabilidades (`npm audit`)**, **49/49 Playwright E2E ativos** (4 navegadores, 3 skips intencionais, `0` `axe-core`, 5 famílias de quests + mobile `390×844` + offline) e 10 capturas verificadas em `Referencias/KAOS-9.0/`.
