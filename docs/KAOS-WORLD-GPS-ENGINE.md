# KAOS World & GPS Navigation Engine — Especificação Técnica (Interlude C6)

- **Projeto:** `D:\Projetos\KAOS-Atlas`
- **Crônica:** Lineage II Interlude C6 (100% offline, zero hotlinks externos)
- **Status:** Implementado e validado localmente (`http://localhost:4173/map` e piloto `http://localhost:4173/quests/deliver-goods`)

## 1. Arquitetura Consolidada

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| Builder offline | `scripts/build-navigation-assets.py` | Extrai grafos `KAOSNV01` compactos a partir dos arquivos auditados `L2WALK02` + conectores urbanos + terreno 156 tiles + manifesto SHA-256 |
| Assets locais | `public/assets/navigation/*` | `kaos-nav-roads.bin.gz` (274 KB), `kaos-nav-shortest.bin.gz` (367 KB), `kaos-terrain-overview.json.gz` (249 KB), `kaos-town-connectors.json` (3.2 KB), `kaos-navigation-manifest.json` |
| Contratos | `src/lib/navigation/navigationTypes.ts` | Tipos canônicos de waypoints, 7 modos de rota, segmentos (`walk`, `teleport`, `soe`, `unverified`), terreno e contrato `kaos-video-engine-route-v1` |
| Decodificador | `src/lib/navigation/kaosNavDecoder.ts` | Decodifica `KAOSNV01` em grafo CSR tipado + índice espacial (`4096 u`) + union-find de massas de terra + heightmap bilinear `33×33 int16` |
| Motor A*/Dijkstra | `src/lib/navigation/navigationEngine.ts` | A* com Binary Min-Heap + Gatekeepers (`teleportPlanner.ts`, regra retail Nv ≤ 40 grátis) + Scroll of Escape (18 cidades C6) + LRU cache + comparador + exportador Video Engine |
| Web Worker | `src/lib/navigation/navigation.worker.ts` & `navigationWorkerClient.ts` | Executa decodificação binária e roteamento fora da thread de UI com cancelamento por `AbortSignal` e carregamento sob demanda do terreno |
| Animação GPS | `src/lib/navigation/routeAnimator.ts` & `useGpsPlayback.ts` | Amostragem por comprimento de arco real da polyline, playback (`Play/Pause/Reset/Next/Speed/Auto-Follow`), suporte a `prefers-reduced-motion` |
| Overlay & UI | `src/components/map/GpsRouteOverlay.tsx`, `GpsPlaybackBar.tsx` | Linha progressiva luminosa, beacon direcional, setas, distinção visual `walk`/`teleport`/`soe`/`unverified`, waypoints agrupados |
| Terreno & 3D | `src/components/map/TerrainCanvasRenderer.tsx`, `World3DExplorer.tsx` | Relevo topográfico 156 tiles `int16` em Canvas 2D e malha 3D deslocada em Three.js WebGL (lazy-loaded, perfis `Leve/Médio/Alto`, WASD/orbit/zoom e fallback honesto sem WebGL) |
| Quest Navigator | `src/components/map/QuestJourneyNavigator.tsx` | Visão Geral da Jornada integrada às 341 quests (piloto `#153 Deliver Goods`: Arnold → Jackson → Silvia → Rant → Arnold), sincronizada com checklist local |
| World Hub & Modal | `src/components/KaosInteractiveMap.tsx`, `ContextualMapModal.tsx`, `WorldAtlas.tsx`, `PlannersHub.tsx` | Hub `/map` + modal contextual global + visualização GPS direta no Teleport Planner |

## 2. Formato Binário Auditado (`L2WALK02` → `KAOSNV01`)

### Origem Auditada (`L2WALK02`)
- **Estradas (`d9ddd3ddf2ee85dac8a9c1aa.gz`):** `13.084.304 B` raw, `24.833` vértices 3D, `1.365.787` nós de trie de caminhos `(vertexIdx, parentDelta)`, `32.374` rotas pré-computadas, `222` origens (`204` POIs + `18` cidades) e grade SOE (`226.440 B`).
- **Menor Distância (`04164970a4d3992d7e893d7d.gz`):** `10.214.008 B` raw, `31.224` vértices 3D, `987.827` nós de trie.
- **Topologia verificada:** 4 componentes terrestres naturalmente separados pela geodata C6 — Continente Aden/Elmore (`23.663` vértices), Talking Island (`939`), Alligator Island (`184`) e Primeval Isle (`20`).

### Compactação KAOS (`KAOSNV01`)
- Reduz o payload transferido em rede local de `~5,7 MB` para `274 KB` (roads) + `367 KB` (shortest) gzipped, preservando 100% dos vértices e arestas caminháveis verificadas (`0` saltos transoceânicos indevidos).

## 3. Benchmarks Medidos e Cobertura de Testes

- **Decodificação + A\* Giran → Dion:** `3–6 ms` sobre `24.843` vértices / `28.198` arestas.
- **Roteamento multimodal Talking Island → Giran (GK):** `~1–8 ms`.
- **Vitest:** `149/149` testes aprovados (`32/32` arquivos, incluindo `9` testes dedicados em `src/lib/navigation/navigationEngine.test.ts`).
- **Build:** `tsc -b` (`0` erros), `vite build` público (`World3DExplorer` isolado em chunk lazy de `7.67 kB`), `vite build` admin OK.
- **Playwright E2E (`tests/e2e/kaos-gps-navigation.spec.ts`):** `3/3` blocos (`26` cenários) aprovados em Chromium, `0` requisições externas, `0` erros de console.

## 4. Limitações Transparentes

- O atlas de textura WebP externo referenciado pelo terreno original (`interlude-atlas-*.webp`) não estava presente no `recovered-manifest.json`; o KAOS renderiza o relevo topográfico e as malhas 3D diretamente a partir dos `156` heightmaps `33×33 int16` autênticos C6 (zero hotlinks).
- Quests cujo registro C6 não possui coordenadas verificadas para etapas intermediárias mantêm indicação honesta de cobertura sem inventar pontos.
- `audit:independence` continua acusando apenas 7 pendências pré-existentes documentadas anteriormente (`skill4717.png`, `ShareEmbedModal`, 4 FKs legadas em `community_votes`); zero erros novos introduzidos pelo motor de navegação.


---

## 2026-12-17 — Refatoração Completa do Sistema de Quests & GPS (ADR-033)

### Nova Arquitetura Unificada (Fonte Única de Verdade)
- **`src/lib/navigation/useQuestNavigationController.ts`:** Controlador compartilhado consumido simultaneamente pelo **GPS Panorâmico da Jornada** (`QuestJourneyNavigator`) e pelo **Mapa Contextual Sticky** (`ContextualQuestMapPanel`), garantindo 1 motor, 1 estado de rota, 1 sistema de coordenadas e 1 clock de animação (`autoStart: false`).
- **Separação estrita de interações:**
  - Clicar em um waypoint (no drawer ou nos chips do painel sticky) manipula **apenas o mapa** (centraliza, destaca e mostra `/loc`), **nunca rola a página** (`|ΔscrollY| < 6px`) e **nunca conclui etapas**.
  - `"Navegar até aqui"` calcula o trecho real até o destino (`targetedLeg`), preserva índices globais/locais (`activeToGlobalIndex` / `displayActiveWaypointIndex`) e inicia a animação do zero (`0%`).
  - `"Ver etapa"` é a única ação que rola intencionalmente até o card do tutorial; `"Ver no Mapa →"` no tutorial sincroniza o mapa contextual lateral.
- **Layout das Páginas de Quests (`QuestAtlas.tsx` + `kaos-navigation.css`):**
  1. Cabeçalho principal com banner panorâmico, metadados, **recompensas horizontais integradas com tooltips** (sem duplicação) e barra de progresso.
  2. **GPS Panorâmico 100% largura** com cartografia edge-to-edge (3 escalas adaptativas: `LOCAL`, `REGIONAL`, `MUNDIAL`), controles flutuantes sobre o mapa e **drawer recolhível de waypoints**.
  3. **Tutorial Passo a Passo (72%) + Mapa Contextual Sticky (28%) lado a lado**, com chip de trajeto real por etapa (distância, ETA, Walk/Gatekeeper/SOE, Adena) e sincronização 1:1 entre 2D, Terreno C6 e Exploração 3D.
  4. **Informações Complementares limpas:** seções vazias (como `Monstros Envolvidos (0)`) e cartões redundantes (`Região & Coordenadas C6`) foram eliminados.
- **Galeria Não-Destrutiva & Lightbox Global:**
  - `QuestImageGallery.tsx`: grade fixa de 4 colunas (`repeat(4, minmax(0, 1fr))`), `object-fit: contain`, eliminando esticamento e corte de imagens individuais.
  - `GlobalImageLightbox.tsx`: zoom `+/-`/scroll/reset, drag-to-pan sem capturar cliques nos botões `‹ / ›`, navegação por setas e fechamento por `ESC`, separado de `LocationBackdrop`.
- **Terreno C6 & Exploração 3D Aprimorados:**
  - `TerrainCanvasRenderer.tsx`: interpolação suave (`smoothstep`) dos 156 heightmaps `33×33 int16` mesclada com a cartografia calibrada local de Aden (alinhamento 1:1, 0 hotlinks).
  - `World3DExplorer.tsx`: sprites flutuantes de nomes dos NPCs acima dos marcadores 3D, foco automático de câmera no NPC ativo e HUD sem sobreposição.
- **Reconciliação da Quest Piloto `#153 Deliver Goods` (`scripts/reconcile-quest-153.mjs`):**
  - Validada contra o registro local C6 do L2Tools (`SHA-256: 485d109726a69a45f274493eb244870c759cf312cce3ea05f6602785d06c2c1a`).
  - Sequência corrigida para 5 etapas canônicas com progresso independente: **1. Guard Arnold** → **2. Warehouse Keeper Rant** (`Clay Pot` → `Rant's Receipt`) → **3. Trader Silvia** (`Cloth Bundle` → `Silvia's Receipt` + `3× Soulshot: No Grade`) → **4. Trader Jackson** (`Heavy Wood Box` → `Jackson's Receipt`) → **5. Guard Arnold** (`Delivery Report` → `600× EXP` + `2× Ring of Knowledge`).

### Validação & Evidências (Sem Deploy)
- `npx tsc -b`: `0` erros.
- Vitest: **`150/150` PASS** (`32/32` arquivos, incluindo `navigationEngine.test.ts` com 5 etapas reconciliadas e 3 escalas de enquadramento).
- Build produção (`dist/` + `dist-admin/`): **PASS**.
- Playwright E2E (Chromium): **`8/8` PASS** (`kaos-quest-refactor.spec.ts`, `kaos-gps-navigation.spec.ts`, `kaos-global-container.spec.ts`), cobrindo `/quests/deliver-goods`, rota longa multi-cidade `/quests/fate-s-whispers` (`#234`), `/map`, temas Dark/Light, 4 idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`), Mobile `390×844` (`overflow ≤ 4px`), `0` erros de console e `0` requisições externas.
- Evidências visuais e vídeo do GPS animado: `data-engine/reports/quest-refactor-audit/` (`01` a `11` PNGs auditados visualmente + `kaos-gps-animated-demo.webm` + `kaos-gps-animated-demo.mp4`).


---

## 2026-12-17 — Simplificação Definitiva do GPS das Quests (ADR-034)

- **Escopo entregue:** remoção total do `Journey Overview` panorâmico das páginas de quests (`QuestAtlas.tsx`), layout definitivo em 2 colunas (**72% Tutorial** + **28% Mapa Contextual Sticky** em `ContextualQuestMapPanel.tsx`), seleção de etapas/NPCs sem scroll nem redirecionamento, seletores `Todos os pontos` + NPCs, 4 modos (`2D`, `Terrain`, `3D`, `Aden`), toggle `[ ] Mostrar percurso até este objetivo`, detalhes expansíveis de deslocamento por etapa integrados ao `Teleport Cost` e barra expansível de mapa contextual no Mobile (`< 1120px`).
- **Contagens finais verificadas (sem deploy):**
  - `npx tsc -b`: **PASS** (`0` erros)
  - Vitest (`npm test`): **150 passed / 0 failed / 0 skipped** (`32/32` arquivos)
  - Build (`npm run build`): `dist/` + `dist-admin/` **PASS**
  - Playwright E2E (**somente Chromium** — `kaos-quest-refactor.spec.ts`, `kaos-gps-navigation.spec.ts`, `kaos-global-container.spec.ts`): **8 passed / 0 failed / 0 skipped** (validado independentemente em `31,8s`; `/quests/deliver-goods` HTTP `200`, `0` requisições externas no Chromium)
- **Limitações explícitas:**
  - **Não revalidados nesta passagem final:** Firefox, WebKit, projeto Playwright `mobile` dedicado, cenário offline real com rede desconectada e WebGL em GPU física (o modo 3D foi exercitado apenas em Chromium headless com SwiftShader/fallback).
  - **Assets 3D locais:** `D:\KAOS-Research\L2Tools-Local\recovered-manifest.json` contém os 156 heightmaps C6 (`33×33 int16`) e grafos de estradas, mas não contém meshes 3D de edifícios/vegetação do cliente L2; o HUD 3D sinaliza isso explicitamente.
  - **Quest `#127` (`Kamael: A Window to the Future`):** confirmada no L2Tools Interlude C6 (`SHA-256: 8e902a2f...`, Lv. 1+, Dominic em Rune, teaser pré-CT1) + `kaos-atlas.sqlite`. A exclusão anterior em `quests-reconciliation-90.json` / `quest-audit-report` como "Kamael chronicle" foi formalmente corrigida; reconciliada via `scripts/reconcile-quest-127.mjs` (`342` quests ativas, sem recompensa inventada) e validada diretamente em `/quests/kamael-a-window-to-the-future` junto com `/quests/deliver-goods`.
  - **Painel contextual sem redirecionamento ou segundo mapa:** removidos `NPC ↗`, `Mapa ↗` e `Abrir no Mapa`; `⛶ Expandir` amplia o próprio painel contextual in-place (`ESC` reduz).
