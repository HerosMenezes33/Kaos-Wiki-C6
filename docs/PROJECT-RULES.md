# KAOS ATLAS / KAOS WIKI — PROJECT RULES (Permanentes)

Espelho oficial no cofre Obsidian de `D:\Projetos\KAOS-Atlas\docs\PROJECT-RULES.md`.

- **KAOS Global Layout & Symmetry Standard**: container global único `1340px` (`<= 1px` de tolerância), Portal preservado, Luxury Shop como referência interna, Global Header horizontal sem quebra e sem botão Google público, mapas/grafos contidos no módulo, `/side` (`Recipes Crafter V3`) como exceção controlada e `tests/e2e/layout-symmetry.spec.ts` obrigatório.
- **Arquitetura Administrativa Independente**: `admin/` → `dist-admin/` em `admin.*` (`:4174`), `noindex`, 2FA TOTP, RBAC backend, zero UI administrativa no site público.
- **Identidade Google OAuth 2.0 / OIDC + PKCE**: acesso público livre, autenticação contextual, escopos mínimos `openid email profile`, perfil automático sem privilégio admin e exclusão LGPD.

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
- Toda página pública usa exclusivamente `GlobalFooter` (`src/components/GlobalFooter.tsx`), respeitando a exceção `/side`. Feedback, contato e reporte de erro enviam diretamente para o painel administrativo (`POST /api/v1/public/contributions` com `kind: feedback | bug_report | contact`). Redes sociais não configuradas não devem ser exibidas.


## Regras Permanentes — Armor Sets C6 & Integração Entre Módulos
- **KAOS — Cross-Module Integration Standard:** Toda entidade da Wiki deve linkar diretamente ao contexto real das ferramentas (nunca links genéricos quando existir rota por ID/slug).
- **KAOS — Armor Set Data Integrity:** Base central reconciliada em `scripts/rebuild-armor-sets-c6.mjs` (51 conjuntos canônicos Interlude C6, 204 peças, 179 recipes vinculados, zero High Five).
- **KAOS — Functional Preservation & Shared Components First:** Preservar 100% das funcionalidades anteriores e reutilizar componentes compartilhados.


## Regra Permanente — KAOS — Image Quality Standard
- Toda imagem de equipamento, recipe, item, skill, monstro ou guia deve respeitar proporção original (`object-fit: contain`), nitidez nativa (`pixelated`/`crisp-edges` para ícones `32×32` do cliente C6, sem ampliação fracionária) e proveniência exclusiva Interlude C6 (sem IA para equipamentos e sem crônicas posteriores).


## Regras Permanentes — Master Integrado C6
- **Original Grade Icons / Original Game Assets / Editorial Structural Fidelity / Item Relationship / Special Ability Engine Standards:** Base única C6 (`src/data/sets.json` + `src/data/weapon-sa-c6.json`), zero High Five, zero duplicação de controles ou cálculos, direitos de reutilização verificados antes de publicação pública.


## KAOS — Editorial Catalog Standard (Regra Permanente)
1. Todo catálogo editorial (`/mechanics` e derivados) deve reproduzir a proporção compacta de 3 cards por linha no desktop (`~337×367px`, mídia `16:9` `~335×189px`, `gap: 16px`) dentro da arquitetura `1340px` (`catálogo + sidebar contextual 276px`).
2. Cada artigo deve utilizar sua **capa individual original** recuperada da fonte canônica (`scripts/sync-mechanics-covers.py`), vedada a repetição de capas genéricas do Portal por categoria.
3. Aprovação exige validação real de **100% dos cards** (não apenas amostra) + capturas comparativas na mesma resolução (`1920×1080`) nos temas Escuro e Claro, além do gate completo.


## KAOS — Unified Encyclopedia, Cross-Module Integration & Functional Preservation Standards
1. **KAOS Unified Encyclopedia Standard:** Fonte única de consulta para entidades Interlude C6 em `/encyclopedia` + compatibilidade total para `/items`, `/monsters`, `/raids`, `/search`, `/items/:id`, `/monsters/:id`.
2. **KAOS Contextual Navigation Standard & Minimal Filter Standard:** Entrada única **Enciclopédia C6** no menu principal, painel Hero de 4 linhas + painel de Grades, ordenação por cabeçalho e exibição imediata sem pré-configuração.
3. **KAOS Original Game Assets Standard:** Ícones e retratos originais C6 sem distorção, sem dados fictícios ou de outras crônicas.
4. **KAOS Cross-Module Integration Standard & Functional Preservation Standard:** Links bidirecionais entre entidades e módulos consumidores (Craft Workshop, Smart Farm, Soul Crystal System, Special Abilities, Armor Sets, Clan Tools e `/side`).


## Padrões Permanentes P0/P1/P2 — Grades, Entidades Visuais, Portal e Navegação (2026-12-15)
1. **KAOS Original Grade Icon Standard:** `GradeBadge` (`src/components/visual/KaosVisualKit.tsx`) utiliza os 6 ícones `64×64` em `public/assets/grades/grade-{ng,d,c,b,a,s}.png` (sem letra externa redundante visível), substituindo cristais `1458`–`1462` como indicador de Grade.
2. **KAOS Crystal-Based Grade Color Standard:** Paleta ancorada nos cristais originais (`NG` grafite, `D` azul, `C` verde, `B` rosa, `A` prata, `S` dourado).
3. **KAOS Visual Entity Differentiation Standard:** Grades (`GradeBadge`), Cristais de Crafting (`1458`–`1462`) e Soul Crystals (`4629`–`5914`) são entidades distintas e jamais se substituem.
4. **KAOS Portal Visual Fidelity Standard:** 11 capas L2Servera Interlude C6 (`.webp`) + mapa de Aden (`aden-interlude.jpg`).
5. **KAOS Intuitive Navigation Standard:** **Weapon Special Abilities** no menu **Wiki** (zero duplicação em Conhecimento) e **Itens & Monstros — Enciclopédia C6** nos 4 idiomas.
6. **KAOS Semantic Icon Standard & KAOS Contextual Category Layout Standard:** Ícones semânticos diretos nas categorias e painéis contextuais sem truncamento, responsivos e compatíveis com Dark/Light + 4 idiomas.
7. **Preservação do Research Engine:** Nunca interromper, reiniciar ou alterar o Research Engine (`:8094`).


## ADR-027 — KAOS Full Audit Protocol, Localização 4 Idiomas, Autenticação Discord + Google Líder, Buscas/Filtros & Ícones Contextuais (2026-12-15)
- **Skill & Auditoria:** `.agents/skills/kaos-full-audit/SKILL.md` + `scripts/kaos-full-audit.mjs` + checkpoints persistentes em `data-engine/reports/kaos-full-audit-checkpoint.json` (18 módulos públicos + 12 domínios C6 verificados contra 41.033 recursos locais do L2Servera; 0 duplicatas, 0 NG cristalizáveis).
- **KAOS Full Localization Standard:** 4 idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`) com troca imediata e persistência; 129/129 artigos de Mecânicas localizados em `public/data/mechanics-i18n-{pt,en,ru,es}.json` + `mechanics-i18n-meta.json` (0 vazamento cirílico em PT/EN/ES); Admin Console (`:4174`) localizado; cobertura auditada em `scripts/audit-i18n-coverage.mjs`.
- **KAOS Contextual Article Icons Standard:** `scripts/build-mechanics-article-icons.mjs` -> `src/data/mechanics-article-icons.json` (129/129 conjuntos distintos de ícones originais C6 por artigo).
- **KAOS Authentication Standard:** Modal inspirado no L2Tools (`src/components/KaosAuthModal.tsx` + `server/identity-engine.mjs`) exclusivamente com **Continuar com Discord** (jogadores) e **Acesso de líder com Google** (hierarquia `Clan Leader` / `CP Leader` / `Membros` validada no backend via `authorized_leaders`; zero cadastro manual/senha; zero elevação automática).
- **KAOS Search & Filter Standard + Seção 09:** Limpeza de busca ao trocar categoria, preservação de Grade, reset `page=1`, `Todas` restaura contexto, 9 filtros de armas validados, `data-state=empty` vs `data-state=error`; 12 PNGs `recipe_{color}_{100|60}.png` exclusivamente em `Recipes & Obtenção`, `ShotConsumptionCell`, prioridade Sealed + `UnsealCostBadge`, bônus dos Armor Sets abaixo das peças e `/sets` como implementação única.
