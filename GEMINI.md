# GEMINI.md — Governança Permanente do KAOS Atlas

Este projeto segue integralmente todas as regras registradas em [AGENTS.md](AGENTS.md), [docs/DESIGN-RULES.md](docs/DESIGN-RULES.md) e [docs/ADMIN-ARCHITECTURE.md](docs/ADMIN-ARCHITECTURE.md).

## Regra Permanente — Arquitetura Administrativa Independente

1. **Separação Estrita**: o painel administrativo (`admin/`, `vite.admin.config.ts`, `dist-admin/`) é uma aplicação independente com Design System próprio (`admin/src/admin.css`), acessível exclusivamente via subdomínio/superfície administrativa (`admin.*` / porta `4174`).
2. **Site Público Limpo**: nunca incorporar menus administrativos, botões de moderação/aprovação ou ferramentas de gerenciamento interno no frontend público (`src/`).
3. **Backend Compartilhado Sem Novo Deploy**: publicações do CMS, revisões da Wiki e mídias comunitárias aprovadas no painel administrativo são persistidas no banco oficial (`database/kaos-atlas.sqlite`) e refletidas automaticamente no site público via APIs públicas (`/api/v1/public/*`).
4. **Segurança Obrigatória**: autenticação independente + 2FA TOTP (RFC 6238), RBAC validado no backend em toda rota `/api/admin/*`, cookies isolados (`HttpOnly; SameSite=Strict; Secure` em HTTPS), rate limiting, auditoria, revogação de sessões e `noindex, nofollow, noarchive` + `robots.txt` `Disallow: /`.
5. **Infraestrutura e DNS**: nunca alterar DNS ou configurações de produção sem autorização explícita do proprietário.

## Regra Permanente — Autenticação e Identidade dos Usuários (Google OAuth 2.0 / OIDC + PKCE)

1. **Acesso Público Livre**: toda consulta à Wiki, ferramentas, simuladores e leitura de comentários permanece aberta a visitantes sem login.
2. **Exclusivamente Google Sign-In**: não implementar cadastro manual, senhas locais ou recuperação de senha para usuários comuns. Solicitar somente `openid`, `email` e `profile`.
3. **Validação Criptográfica Real**: Authorization Code Flow com PKCE (`S256`), validação RS256 JWKS no backend (`iss`, `aud`, `nonce`, `exp`), CSRF (`state`), cookies `HttpOnly`/`Secure`, rate limiting e exclusão de conta LGPD (`DELETE /api/auth/account`).
4. **Perfil Automático & Isolamento Admin**: primeira autenticação cria perfil interno (`users`) sem expor e-mail/nome pessoal e **nunca** concede permissões administrativas automaticamente (administração continua isolada em `admin.*` com 2FA obrigatório).
5. **Centralização**: toda funcionalidade comunitária deve reutilizar `server/identity-engine.mjs` e `src/lib/googleAuth.ts`; não criar autenticações paralelas nem usar login simulado como solução definitiva.

## Regra Permanente — KAOS Global Layout & Symmetry Standard

1. **Container Global Único (`1340px`)**: Global Header, Hero Header (`.kaos-hero-outer`), `<main className="dashboard-main is-editorial">` e Global Footer compartilham `--kaos-container-max: 1340px` e `--kaos-gutter: 18px` (`src/site-chrome.css`), com tolerância máxima de `1px` CSS entre extremidades externas.
2. **Global Header Limpo**: sem botão `"Entrar com Google"` no cabeçalho público (autenticação Google é exclusivamente contextual nas ações protegidas); todos os 7 menus (`Portal`, `Wiki`, `Conhecimento`, `Ferramentas`, `Mundo`, `Clan Tools`, `Servidores`) em linha única horizontal em desktop (`1280px–3840px`) nos 4 idiomas.
3. **Referências e Exceção**: preservar o Portal (`/portal`) original, usar o Luxury Shop (`/luxury`) como referência estrutural das páginas internas e manter `/side` (`Recipes Crafter V3`) como exceção explícita documentada.
4. **Verificação**: manter `tests/e2e/layout-symmetry.spec.ts` verde em todos os navegadores.

### Atualização — Estabilização Visual, Estrutural e Funcional (2026-12-14)
- **Regra Permanente: Wiki = Portal = Homepage**: botão "Portal" removido do cabeçalho; controle dividido Wiki | ▾ permanentemente destacado (Wiki e logo KAOS WIKI abrem /portal; seta ▾ abre o menu de categorias da Wiki), preservando /side (Recipes Crafter V3) intacto.
- **Seletor de Tema SVG Compacto**: ícone SVG de Sol/Lua (sem texto permanente "Escuro"/"Claro" nem emojis), 30×30px proporcional às bandeiras, com tooltip traduzido nos 4 idiomas (PT/EN/RU/ES).
- **Hierarquia Visual Simétrica (95% Hero / 100% Conteúdo Principal)**: Hero Header (1273px) centralizado simetricamente (<= 1px de diferença lateral) sobre o Conteúdo Principal (1340px) em desktop; 100% no mobile (<= 720px). Barra de busca do Hero controlada por --kaos-hero-search-width (comparativo visual Exemplo A 50% vs Exemplo B 60%).

### Regra Permanente — KAOS — Global Dropdown Standard (2026-12-14)
- **Componente único compartilhado**: todo menu suspenso do Global Header e demais dropdowns da plataforma devem reutilizar src/components/GlobalDropdownMenu.tsx (.kaos-dropdown-menu em src/site-chrome.css).
- **Dimensões e estrutura**: largura de referência 320–360px (340px padrão, responsiva calc(100vw - 24px) no mobile), padding: 16px, título alinhado à esquerda, descrição diretamente abaixo (gap: 3px), divisores discretos entre itens e posicionamento sem cortes nas extremidades (lign="end" nos menus à direita).
- **Indicador de autenticação**: substituir qualquer selo textual "Requer login" por ícone **SVG de cadeado** alinhado à direita (.kaos-dropdown-lock), com tooltip traduzido nos 4 idiomas (PT/EN/RU/ES), sem comprimir ou desalinhar os títulos.
- **Acessibilidade e temas**: navegação por teclado (ArrowDown, ArrowUp, Home, End, Escape) e suporte nativo aos temas Escuro e Claro.

### Regra Permanente — KAOS — Global Contextual Hero Header Standard (2026-12-14)
- **Componente único compartilhado**: todos os Hero Headers públicos (Homepage Wiki/Portal e todos os módulos internos) devem utilizar src/components/GlobalContextualHeroHeader.tsx (consumido por PortalHome.tsx e AtlasHeroHeader.tsx).
- **Ordem vertical obrigatória alinhada à esquerda** (referência oficial: Hero da Homepage):
  1. Identificação contextual da seção (.kaos-badge)
  2. Título principal (.portal-hero-title, 32px display)
  3. Descrição objetiva da página (.portal-hero-subtitle)
  4. Barra de pesquisa contextual alinhada à esquerda (.portal-global-search, largura controlada por --kaos-hero-search-width)
  5. Referências rápidas contextuais com destinos reais (.portal-quick-strip + .portal-cta-primary / .portal-cta-secondary).
- **Dimensões**: Hero Header 95% (1273px) centralizado simetricamente sobre Conteúdo Principal 100% (1340px); 100% no mobile (<= 720px). Proibido posicionar a busca isoladamente à direita ou misturar estilos arbitrários de botões. Exceção temporária: /side (Recipes Crafter V3).

### Regra Permanente — KAOS — Source-Based Structural Fidelity (2026-12-14)
- **Análise obrigatória da fonte original**: quando existir uma referência previamente extraída em D:\KAOS-Research (l2-servera-knowledge.sqlite, extraction/raw/html, extraction/structured, manifests), inspecionar o HTML, classes CSS, hierarquia DOM, tabelas, sumários (ez-toc), blocos introdutórios (g-intro/g-note) e seções expansíveis (mob-fold) antes de implementar componentes.
- **Fidelidade estrutural adaptada ao KAOS WIKI**: reproduzir fielmente a estrutura editorial (ex.: catálogo em grid 3 colunas + leitor editorial 2 colunas com sumário fixo, acordeões <details> e tabelas em .kaos-ed-scroll em GameMechanicsAtlas.tsx), preservando a marca KAOS WIKI, Global Header, Hero Header, Footer, temas Escuro/Claro, 4 idiomas, 0 hotlinks externos e licenciamento verificado.


## Regra Permanente — KAOS — Global Footer Standard
- Toda página pública do KAOS Wiki (exceto `/side` e admin independente) deve usar exclusivamente `src/components/GlobalFooter.tsx` (3 linhas compactas, `140–180 px` em desktop, alinhado a `1340px`, 4 idiomas, temas Escuro/Claro, feedback integrado ao painel administrativo, zero redes não configuradas e botão voltar ao topo). Proibido criar footers duplicados por módulo.


## Regras Permanentes — Armor Sets C6 & Padrões Globais
- **KAOS — Global Filter Button Standard** (`src/components/GlobalFilterButton.tsx`), **KAOS — Cross-Module Integration Standard**, **KAOS — Functional Preservation**, **KAOS — Shared Components First** e **KAOS — Armor Set Data Integrity** são obrigatórios em toda evolução da Wiki e das ferramentas Interlude C6.


## Regra Permanente — KAOS — Image Quality Standard
- Global para todos os módulos: ícones originais `32×32` do Lineage II Interlude C6 sempre em `object-fit: contain` + `image-rendering: pixelated; crisp-edges` (nunca ampliados com blur bilinear), zero imagens de IA para equipamentos oficiais e zero importação de outras crônicas.


## Regras Permanentes — Master Integrado C6
- **Original Grade Icons Standard**, **Original Game Assets Standard**, **Editorial Structural Fidelity Standard**, **Item Relationship Standard** (`ItemRelationshipEngine`) e **Special Ability Engine Standard** (`/special-abilities`) são permanentes em todo o ecossistema KAOS Interlude C6.


## REGRA PERMANENTE — KAOS Editorial Catalog Standard
Todos os catálogos editoriais (`/mechanics` e futuros catálogos de artigos) devem seguir fielmente a proporção estrutural de `D:\KAOS-Research\L2Servera-Local`: layout de 2 colunas no container `1340px` (catálogo `~1044px` + sidebar contextual `276px`), exatamente **3 cards por linha no desktop** (`gap: 16px`, cards `~337×367px`, mídia `16:9` `~335×189px` com `object-fit: cover`), **capa individual original de cada artigo** (proibido repetir capas genéricas do Portal por categoria), texto editorial limpo sem contagens de extração, suporte completo aos temas Escuro e Claro, validação integral de 100% dos cards e evidência visual comparativa na mesma resolução (`1920×1080`).

## ADR-032 — KAOS Ecosystem V3: Orchestration Engine, Visual Engine & Skill Acquisition Protocol (2026-12-16)
- **Fluxo obrigatório herdado do Main Brain:** (1) Consultar Main Brain (`Regras para Agentes KAOS.md`), (2) Recuperar contexto/`HANDOFF.md`, (3) Consultar `D:\Obsidian\Kaos\KAOS Ecosystem\KAOS-Central-Skills-Library.md` e `D:\Projetos\Skills\SKILLS-INVENTORY.json`, (4) Reutilizar skills existentes, (5) Acionar **KAOS Skill Acquisition Protocol** (`D:\KAOS-Orchestration-Engine\kaos-orchestrator.ps1`) quando faltar capacidade, (6) Executar em ambiente isolado (file locks/Git worktrees), (7) Validar/auditar evidências reais e (8) Registrar aprendizados no Obsidian.
- **Motores oficiais:** `D:\KAOS-Orchestration-Engine` (orquestração, aquisição, Superpowers MIT, Control Center `:4190`), `D:\KAOS-Visual-Engine` (processamento não destrutivo `ORIGINAL → CLEAN → BRANDED`, SSIM/PSNR, proteção de produção) e `D:\Projetos\KAOS-Atlas\scripts\research-engine` (pesquisa sequencial 1 fonte por vez).

## Main Brain — herança obrigatória
Antes de iniciar tarefas, consultar `D:/Obsidian/Kaos/Biblioteca KAOS/04 - Aplicação Prática/Regras para Agentes KAOS.md`, `D:/Obsidian/Kaos/KAOS-Atlas/Brain.md` e `D:/Obsidian/Kaos/KAOS-Atlas/HANDOFF.md`. Regras universais são herdadas; regras específicas ficam no projeto. Registrar conflitos e aprendizados validados sem duplicar regras. Não declarar leitura se indisponível. Pesquisa: uma fonte por vez, L2Servera antes de L2Tools.


## REGRAS PERMANENTES — KAOS Unified Encyclopedia (Interlude C6)
- **KAOS Unified Encyclopedia Standard:** Enciclopédia unificada em `/encyclopedia` (`UnifiedEncyclopedia.tsx` + `server/encyclopedia-api.mjs`) sobre o SQLite central, preservando compatibilidade das rotas antigas (`/items`, `/monsters`, `/raids`, `/search`, `/items/:id`, `/monsters/:id`).
- **KAOS Contextual Navigation Standard:** Painel Hero dual inspirado em Armor Sets (4 linhas compactas: Equipamentos, Itens e Materiais, Bestiário, NPCs + painel de Grades C6 ao lado); entrada única **Enciclopédia C6** no menu principal.
- **KAOS Minimal Filter Standard:** Apenas busca contextual, seletores do painel principal, grades (quando aplicáveis) e ordenação pelos cabeçalhos das tabelas compactas, com exibição imediata dos registros.
- **KAOS Original Game Assets Standard:** Apenas ícones e imagens originais Interlude C6 sem distorção e sem dados de outras crônicas.
- **KAOS Cross-Module Integration Standard:** Relacionamentos bidirecionais por IDs reais com modal contextual (`EntityDetailModal`), mapa em pop-up (`ContextualMapModal`) e integração direta com Craft Workshop, Smart Farm, Soul Crystal System, Special Abilities e Clan Tools.
- **KAOS Functional Preservation Standard:** Preservar integralmente `/side`, `/sets`, `/special-abilities`, `/workshop`, `/farm`, `/clan` e processos de pesquisa em andamento.


## REGRAS PERMANENTES — P0/P1/P2 Visual Standards, Grades & Navegação (2026-12-15)

1. **KAOS Original Grade Icon Standard:** Toda representação de Grade (`NG`, `D`, `C`, `B`, `A`, `S`) utiliza exclusivamente `GradeBadge` (`src/components/visual/KaosVisualKit.tsx`) com `public/assets/grades/grade-{ng,d,c,b,a,s}.png` (letra incorporada, sem letra externa redundante visível, preservando `.sr-only`), substituindo cristais `1458`–`1462` como indicador de Grade.
2. **KAOS Crystal-Based Grade Color Standard:** `NG` grafite (`#8a94a6`), `D` azul (`#68a2f0`), `C` verde (`#6cc884`), `B` rosa (`#d984a8`), `A` prata (`#c7cdd6`) e `S` dourado (`#e0b85a`), ancorados nos cristais originais (`public/assets/grades/originals/` + `grades-manifest.json`).
3. **KAOS Visual Entity Differentiation Standard:** Grades (`GradeBadge`), Cristais de Crafting (`1458`–`1462`) e Soul Crystals (`4629`–`5914`) são entidades distintas e jamais se substituem.
4. **KAOS Portal Visual Fidelity Standard:** 11 capas L2Servera Interlude C6 (`.webp`) + mapa calibrado de Aden (`aden-interlude.jpg`) nos 12 cards do Portal.
5. **KAOS Intuitive Navigation Standard:** **Weapon Special Abilities** dentro do menu **Wiki** (sem duplicação em Conhecimento) e **Itens & Monstros — Enciclopédia C6** nos 4 idiomas (`PT/EN/RU/ES`).
6. **KAOS Semantic Icon Standard & KAOS Contextual Category Layout Standard:** 4 categorias da Enciclopédia com ícones semânticos diretos; painéis contextuais sem truncamento, responsivos e validados em Dark/Light + 4 idiomas, preservando `/side` e o Research Engine (`:8094`).


## REGRAS PERMANENTES — Grades Expertise C6, Tabelas Unificadas, Enciclopédia C6 & Migração Editorial Integral (2026-12-15)
- Seguir integralmente os 14 padrões permanentes da ADR-026 registrados em `AGENTS.md` e `D:\Obsidian\Kaos\KAOS-Atlas\DECISIONS.md` (`KAOS Grade Icon Standard`, `KAOS Unified Item Table Standard`, `KAOS Global Item & Recipe Standard`, `KAOS Crystallization Standard`, `KAOS Central Item Relationship Standard`, `KAOS Contextual Panel Layout Standard`, `KAOS Unified Weapon & Special Ability Standard`, `KAOS Recipe Acquisition Standard`, `KAOS Contextual Equipment Filter Standard`, `KAOS Pagination & Selector Standard`, `KAOS Shared Component Standard`, `KAOS Full Editorial Migration Standard`, `KAOS Editorial Visual Integrity Standard`, `KAOS Illustrated Quest Standard`).


## ADR-027 — KAOS Full Audit Protocol, Localização 4 Idiomas, Autenticação Discord + Google Líder, Buscas/Filtros & Ícones Contextuais (2026-12-15)
- **Skill & Auditoria:** `.agents/skills/kaos-full-audit/SKILL.md` + `scripts/kaos-full-audit.mjs` + checkpoints persistentes em `data-engine/reports/kaos-full-audit-checkpoint.json` (18 módulos públicos + 12 domínios C6 verificados contra 41.033 recursos locais do L2Servera; 0 duplicatas, 0 NG cristalizáveis).
- **KAOS Full Localization Standard:** 4 idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`) com troca imediata e persistência; 129/129 artigos de Mecânicas localizados em `public/data/mechanics-i18n-{pt,en,ru,es}.json` + `mechanics-i18n-meta.json` (0 vazamento cirílico em PT/EN/ES); Admin Console (`:4174`) localizado; cobertura auditada em `scripts/audit-i18n-coverage.mjs`.
- **KAOS Contextual Article Icons Standard:** `scripts/build-mechanics-article-icons.mjs` -> `src/data/mechanics-article-icons.json` (129/129 conjuntos distintos de ícones originais C6 por artigo).
- **KAOS Authentication Standard:** Modal inspirado no L2Tools (`src/components/KaosAuthModal.tsx` + `server/identity-engine.mjs`) exclusivamente com **Continuar com Discord** (jogadores) e **Acesso de líder com Google** (hierarquia `Clan Leader` / `CP Leader` / `Membros` validada no backend via `authorized_leaders`; zero cadastro manual/senha; zero elevação automática).
- **KAOS Search & Filter Standard + Seção 09:** Limpeza de busca ao trocar categoria, preservação de Grade, reset `page=1`, `Todas` restaura contexto, 9 filtros de armas validados, `data-state=empty` vs `data-state=error`; 12 PNGs `recipe_{color}_{100|60}.png` exclusivamente em `Recipes & Obtenção`, `ShotConsumptionCell`, prioridade Sealed + `UnsealCostBadge`, bônus dos Armor Sets abaixo das peças e `/sets` como implementação única.


## Regras Consolidadas ADR-028 (2026-12-15 — Substitui regras conflitantes anteriores)
- **KAOS Recipe Icon Standard (substitui Recipes na coluna direita):** Recipes com `%` incorporada (`100%` verde antes de `60%` dourado) aparecem exclusivamente à **ESQUERDA** antes do ícone do equipamento (`KaosItemCell`); coluna direita renomeada para **`Obtenção`** (apenas obtenção verificada do equipamento).
- **Zero Cabeçalhos Redundantes & Filtros Visuais Compartilhados:** Removido banner duplicado da Luxury Shop; `VisualCategoryFilterStrip` compartilhado entre Enciclopédia e Luxury Shop; Calculadora de Cristais em 4 cards horizontais simétricos (`Crystal B`, `Crystal C`, `Crystal D`, `Comparação de Mercado`) com `0` preços inventados e persistência em `localStorage`.
- **Armor Sets C6 & Boss Jewelry:** Módulo renomeado globalmente (rota `/sets` única), 4ª categoria `Boss Jewelry` (8 joias épicas C6 individuais) e nomes de peças sempre visíveis mesmo sem recipes.
- **Classificação, Ordenação Determinística, Aquisição dos 870 Recipes & Ferramentas Contextuais:** `Heaven's Divider #6372` canônico em todo o site; zero códigos crus (`BIGSWORD`/`FULLARMOR`/`RFINGER;LFINGER`) na UI; filtros `Hero`/`Interlude` desligados por padrão; `Shadow` ao final da categoria antes da paginação; Clássicos antes de Variantes Alternativas por Grade; `(Sealed X, X)` agrupados; `870` recipes auditados distinguindo Drop/Spoil/Quest/Comércio/Troca vs `Indisponível C6` / `Origem não identificada`; coluna `Ferramentas` (`Workshop` / `Smart Farm`) somente com vínculos reais.
- **Árvore 4 Blocos de Skills & Classes (`ClassTreeFourBlocks`):** Todas as 89 profissões C6 em 4 blocos simultâneos (`Human`, `Elf`, `Dark Elf`, `Orc & Dwarf`), `overflowX=0` em `1920×1080`, abrindo o catálogo individual completo (`ClassDetailView`).
- **KAOS Visual Hierarchy & Semantic Color Standard (`ADR-029`):** L2GamerGuide usado estritamente como referência visual/estrutural (zero dados High Five). Componentes compartilhados `CrystalStageIndicator` e `CategoryFilterCard` (`KaosItemTableKit.tsx`) + tokens semânticos Dark/Light WCAG AA/AAA (`--kaos-sem-sc-{red,green,blue}-*`, `--kaos-sem-{crystals,adena,cryst,gain,loss}-*`): Special Abilities com `rowSpan` vertical (`Tipo` + `Grade`) e colunas semânticas Red/Green/Blue; Quests com Hero Header único em 2 colunas + 5 Quests em Destaque C6 + 10 `CategoryFilterCard`; Luxury Shop com colunas financeiras semânticas, agrupamento `Grade · Categoria` e painel lateral sem truncamento.
- **KAOS Research Engine V3 & Backup Standard (`ADR-030`):** Motor universal em `scripts/research-engine/` controlado pela skill `.agents/skills/kaos-research-engine/SKILL.md` (`kaos.ps1` com 18 comandos: `doctor`, `tools`, `benchmark`, `discover`, `extract`, `full`, `inspect`, `validate`, `recover`, `resume`, `pause`, `stop`, `status`, `report`, `export`, `backup`, `restore`, `sync-obsidian`). Regras permanentes: **KAOS Universal Extraction & Validation Standard** (16 etapas, 8 estados oficiais, zero contorno de acesso) e **KAOS Obsidian Backup & Recovery Standard** (backup ZIP sem segredos + SHA-256 + teste de restauração isolada + Canvas/docs em `D:\Obsidian\Kaos\KAOS Ecosystem\`). L2Tools preparado em `D:\KAOS-Research\L2Tools` (aguardando autorização explícita).

- **KAOS Visual Asset, Responsive Layout, Interactive Knowledge, Dynamic Showcase & Partners/Banners Standards (`ADR-031`):**
  - `/sets`: ordem obrigatória `S → A → B → C → D → NG → Boss Jewelry`; `289` recipes C6 verificados (`165/204` peças fabricáveis, +55 recuperadas sem inventar); `SetAcquisitionModal` com custos oficiais Apella CRP (`multisells.json` 1235: `21.660 CRP` Heavy / `18.280 CRP` Light/Robe, Mulia/Ilia + Mammon Unseal) e Clan Oath Quests #118/#123; botão `Como obter` nos sets não fabricáveis.
  - Componentes globais em `KaosVisualKit.tsx`, `DynamicContentShowcase.tsx` e `SponsorBanner.tsx`: `GradeFilterPanel` 2×3 unificado, `ClanReputationAmount` (CRP), `SkillPointsAmount` (SP), `ExperienceAmount` (XP), `AcquisitionMethodBadge`, `DynamicContentShowcase` em `/quests` e `SponsorPlacement` (colapso 0px sem campanhas ativas).
  - `/luxury` sem scroll horizontal em desktop (1920/1440/1280) + 8 filtros visuais ampliados com ícones distintos Heavy/Light/Robe; `/special-abilities` com cabeçalhos horizontais (zero texto vertical rotacionado), consumo real SS/SPS e 3 cards ilustrados interativos; `/encyclopedia` com ícones de categoria 48px, filtros 40px e `Hero`/`Interlude` separados visualmente.
  - `/servers` (**Apoiadores do KAOS**: `Servidores Parceiros`, `Hall of Clans` e `Seja um Apoiador`) + CRUD administrativo 2FA + upload validado por magic-bytes em `server/supporters-engine.mjs` e `admin/src/AdminSupportersTab.tsx` (`:4174`). Zero dados fictícios.

  - **ADR-033 (`KAOS-STD-001`):** Camada centralizada `src/lib/kaosLocalStorage.ts` + LGPD export/delete + proteção CSRF em `server/identity-engine.mjs` (Public First, Local First, zero tokens em LocalStorage).
  - **ADR-034 (KAOS L2Tools Engineering + 3D Offline):** 17 ferramentas auditadas (`D:\KAOS-Research\L2Tools-Engineering`, `KAOS L2Tools Engineering.canvas`), 6 novas rotas independentes (`/augmentation`, `/mob-comparator`, `/msg-editor`, `/teleport-cost`, `/tier-list`, `/xp-curve`), `L2ModelViewer3D.tsx` (Three.js MIT) + `server/models-3d-router.mjs` por `itemId` canônico com proteção anti-path-traversal.
  - **ADR-035 (About & Institutional Page):** `/sobre`, `/privacidade`, `/termos`, `/contato` (`AboutInstitutionalPage.tsx`) com métricas reais do SQLite (`/api/v1/institutional/stats`), Open Graph/canonical e rodapé institucional compacto (`GlobalFooter.tsx`).

  - **ADR-036 (KAOS Share & Embed Engine · `SH-01..SH-35`):** `server/share-embed-engine.mjs` + `scripts/render_social_card.py` + `src/lib/shareEmbedEngine.ts` + `ShareTriggerButton` + `ShareEmbedModal` + `EmbedWidgetView` + `AdminShareTab`. Regra permanente: toda nova ferramenta deve especificar compartilhamento, preservação de configuração, exportação, prévia social, embed, proteção de dados privados e testes (incluindo iframe externo controlado).

  - **ADR-037 (KAOS Global Form Design System · `KAOS-STD-FORM-001`):** Biblioteca compartilhada `src/components/forms/` (`GlobalForm`, `GlobalFormField`, `GlobalTextarea`, `GlobalSelect`, `GlobalFormButton`, `GlobalFormValidation`, `GlobalCommentSection`) + CSS único `src/styles/kaos-global-form.css` (público + admin `:4174`) baseado na inspeção real de `L2Servera-Local\original\32f776a230be4bd8_custom-fix.css` sem dependências externas. Autenticação centralizada via `src/lib/identityContext.tsx` (Discord/Google, zero e-mail manual/público), CRUD + anti-spam + sanitização em `server/identity-engine.mjs` e moderação administrativa em `server/admin-engine.mjs` + `admin/src/AdminApp.tsx` (14/14 verificações E2E aprovadas + 28/28 arquivos Vitest / 125/125 testes + 6/6 testes backend).
  - **ADR-038 (KAOS Wiki Servers & Clans Portal · `/servers`):** Evolução integral de `ServersDirectory.tsx` + `serversPortalI18n.ts` + `servers-portal.css` + `server/supporters-engine.mjs` + `admin/src/AdminSupportersTab.tsx` com 6 abas contextuais (sem Grades C6), Hero Showcase + Carrossel 12s de servidores em destaque, filtros contextuais com distinção entre carregamento/erro API/catálogo vazio/busca sem resultado, página individual `/servers/:slug`, calendário em 3 faixas, Hall of Clans, Recrutamento Clã/CP, formulário de parcerias via `GlobalForm` + KAOS Identity, integração `Share & Embed` e arquitetura preparada para futuro ranking separando estritamente patrocínio de posição em ranking (`29/29` Vitest / `129/129` testes + `6/6` backend + `12/12` E2E em fixtures isoladas).
  - **ADR-039 (KAOS Visual Engine Mandatory Global Quality Control Standard):** Toda imagem ou ícone atual ou futuro da KAOS Wiki (100% das 23 categorias obrigatórias) deve passar pelo controle de qualidade da KAOS Visual Engine (`scripts/kaos-visual-engine.py`, `data-engine/reports/visual-engine-audit.{json,md}`, originais preservados em `data-engine/visual-engine/originals-backup/`). Prioridade absoluta a originais superiores Interlude C6 (`64×64` L2Tools, `1000×1000 WebP` de criaturas via `/api/assets/creature/:id.webp`, mapa de Aden `1771×2560`, badges de recipe `64×64`), `image-rendering: auto` para evitar serrilhado em escalas não inteiras, zero IA substitutiva, zero outras crônicas e classificação honesta nos 7 estados obrigatórios sem inflar pendentes.
  - **ADR-040 (KAOS Global Share, Embed & Media Integration Standard):** Toda página, entidade, modal/popup, card, tabela, calculadora, simulador, mapa ou artigo público deve integrar exclusivamente a engine unificada (`shareEmbedEngine.ts`, `ShareTriggerButton`, `ShareEmbedModal`, `EntityActionMenu`, `EmbedWidgetView`, `webhookStudio.ts`, `server/share-embed-engine.mjs`) em 4 idiomas (`PT/EN/RU/ES`) e Dark/Light, sem engines paralelas. Sanitização recursiva em objetos e arrays, proibição absoluta de gravar URLs brutas de Discord Webhook em `localStorage`/links/snapshots/embeds, bloqueio de `@everyone`/`@here`, prévia Discord ao vivo com cores de Grade C6, ponte direta `Abrir no Webhook Studio`, 7 estados reais de entrega, aviso de origem local (`localhost`) e matriz em `data-engine/reports/global-share-certification-matrix.md`.
  - **ADR-041 (KAOS Skills & Classes Visual Standard, Global Smart Scroll & Footer Social Share):** `RaceSelectionStrip.tsx` (6 cards cinematográficos com renders `512×512 RGBA` e contagens canônicas dinâmicas), `ClassDetailView.tsx` (avatares via `class-portraits-c6.json` sem avisos técnicos, Smart Level Selector somente com níveis que desbloqueiam skills, ícones `44px`, `<GradeBadge />` em Expertise, perfil estratégico qualitativo sem percentuais arbitrários, quests `89/89` integradas via `CLASS_TRANSFER_REQUIREMENTS` + `questCatalog`, equipamentos em 3 colunas reutilizando sets/armas/joias), `SmartScrollTopButton.tsx` global único em `App.tsx` (referência L2Servera com barra de progresso vertical `--kaos-scroll-p`) e barra contextual `WhatsApp · Discord · Telegram` em `GlobalFooter.tsx` integrada ao `ShareEmbedModal` (`initialTab="discord"`). Certificação `SC-01..SC-55` em `data-engine/reports/skills-classes-certification-sc55.md`.


### KAOS Entity Viewer V2, Animated Icon & 3D Experience Standard (ADR-042 · Regra Permanente)
- **Popup preservado (`EntityDetailModal.tsx`):** manter inspeção de itens/monstros/bosses/NPCs em popup responsivo com expandir/restaurar e Entity Navigation Stack com breadcrumbs clicáveis, sem destruir filtros ou scroll da Enciclopédia atrás do modal.
- **3D WebGL real (`L2ModelViewer3D.tsx`):** servir exclusivamente modelos GLB e texturas WebP originais Interlude C6 via `/api/3d-manifest/*` (`1.229` armas + `14` rigs raça/gênero), com enquadramento widescreen, controles flutuantes, `IntersectionObserver`, `prefers-reduced-motion`, fallback 2D honesto e dispose WebGL completo.
- **Temas dinâmicos & tradução técnica (`entityThemeEngine.ts`):** aplicar os 18 temas contextuais, tradução de slots/materiais nos 4 idiomas, abas sem seções vazias, Simulador de Enchant C6 `+0..+16`, `GlobalCommentSection` e ícones animados CSS-only.
- **Padrões de UI consolidados:** `ClassDetailView` ancorado em `.kaos-class-hero-shell`; `HeaderFlags.tsx` em dropdown de bandeira única; `GlobalCommentSection` e `SmartScrollTopButton` na paleta oficial Azul KAOS; `677/677` skills jogáveis com ícones físicos verificados (`data-engine/reports/entity-viewer-v2-certification-ev80.md`).


### KAOS Visual Renaissance, Design Intelligence V2 & Pipeline Permanente de Recursos (ADR-043 · Regra Permanente)
- **Pipeline obrigatório:** `Pesquisa → Procedência → Qualidade → Tratamento → Design → Integração → Performance → Validação`.
- **KAOS-Design-Intelligence V2:** `D:\Projetos\Skills\KAOS-Design-Intelligence` (mirror `.agents/skills/kaos-design-intelligence/SKILL.md`, validada via `tests/validate-skill.mjs`), Asset Registry (`data-engine/visual-engine/ASSET-REGISTRY.json`), KAOS 3D Engine (`scripts/kaos-3d-batch-renderer.mjs`), Motion Intelligence V2 CSS-first e certificação consolidada `data-engine/reports/kaos-visual-renaissance-certification.md`.


### KAOS Modo Gamer, Execução Silenciosa & Dota 2 Auto-Guard (ADR-044 · Regra Permanente)
- **Execução 100% oculta:** todas as tarefas agendadas KAOS devem usar `wscript.exe //B //Nologo "D:\KAOS-Research\KaosControl\kaos-silent-runner.vbs"` (zero janelas de terminal).
- **Respeito a `state.json` (`mode == "gamer"`) e `dota2.exe`:** obrigatório em todos os watchdogs, scrapers e launchers KAOS (`D:\KAOS-Research\KaosControl\kaos-mode-controller.ps1` + `KAOS-Dota2-AutoGuard`).
