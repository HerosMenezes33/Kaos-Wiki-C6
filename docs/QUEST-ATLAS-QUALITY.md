---
tags: [kaos-atlas, quests, interlude-c6, table, coordinates, adr-021]
updated: 2026-12-14
---

# Quest Atlas Quality — Tabela Clássica Compacta & Auditoria de Coordenadas (C6)

> Relacionado: [[PROJECT-STATUS]] · [[WORKSPACE-SCROLL-STANDARD]] · [[DECISIONS]] (`ADR-021`) · [[TEST-REPORT]] · [[Referencias Visuais]]

## 1. Catálogo Oficial Interlude C6
- **341 quests oficiais Interlude C6** ativas (`2.044` etapas estruturadas), reconciliadas entre L2-Servera + cliente C6 + SQLite local.
- **1 quest incompatível arquivada**: `#127 Kamael: A Window to the Future` (CT1 / pós-Interlude C6, retorna `404` na API ativa e preservada em `archivedIncompatible`).
- **Status editorial honesto (após auditoria real de coordenadas):**
  - `65` **Guia Verificado** (requisitos, recompensas, NPC inicial e 100% das etapas com coordenadas reais).
  - `276` **Guia Parcial** (guia jogável completo, porém 1+ etapas sem coordenada exata de NPC/localização ou screenshots in-game pendentes).
  - `0` **Em Validação**.
  - **Screenshots reais in-game por etapa**: `0/2.044` (bloqueio externo honesto — aguardando capturas próprias autorizadas; zero screenshots fictícios).

## 2. Correção de Coordenadas Repetidas e Vínculo de NPCs (`scripts/audit-fix-quest-coords.mjs`)
- Relatório auditável: `data-engine/reports/quest-coords-audit.json`.
- **Antes:** `116` quests apresentavam NPCs distintos compartilhando coordenadas herdadas indevidamente do `startingNpc` (ex.: `Gatekeeper Roxxy` recebendo coords de `Darin` em `#1 Letters of Love`; `Gatekeeper Mirabel` recebendo coords de `Arujien` em `#2 What Women Want`; `Magister Baulro` recebendo coords de `Roxxy` em `#6 Step into the Future`; `"School of Dark Arts"` recebendo ID/coords de `Talloth` em `#3`; `Virgil` em `#241` resolvendo para Gludio `#30329` em vez de Rune `#31742`).
- **Depois:** `15` colisões residuais (todas legítimas — mesmo NPC com/sem título como `Nakusin` / `Centurion Nakusin` ou NPCs no mesmo X/Y de Ivory Tower com Z diferente).
  - `90` etapas com NPC canônico corrigido (priorizando `involvedNpcs`/`startingNpcs` da própria quest + prefixos C6 completos).
  - `129` etapas com coordenadas atualizadas diretamente de `l2_spawns`.
  - `168` etapas de locais/dungeons limpas de coordenadas falsas de NPC.

## 3. Tabela Clássica Compacta & Interatividade (`QuestAtlas.tsx`)
- **8 colunas fixas (`thead` sticky):** `Nome` · `Nível` · `Recompensas` · `Raça` · `Classe` · `NPC inicial` · `Localização` · `Progresso`.
- **1 quest por linha**, sem poluição de `#ID` nem cards altos; ícones originais (`24px`) com **nome completo das recompensas**, quantidade e distinção clara (`Garantida`, `Aleat.`, `Escolha`, `Acesso`), clique direto para `/items/:id`, NPCs clicáveis para `/monsters/:id` e localizações clicáveis para `/map/:slug`.
- **Controles:** ordenação por `Nome` e `Nível`, filtros por busca (nome/NPC/recompensa/ID), recompensa, raça, classe, localização, progresso (`Não iniciada` / `Em andamento` / `Concluída`), tipo de recompensa, família, faixa de nível e status; paginação configurável **`25 / 50 / 100`**; navegação por teclado (`ArrowUp`/`ArrowDown`/`Enter`); checklist persistente com confirmação explícita no reinício.

## 4. Quests de Referência Validadas no Navegador (Seção 32)
`#1 Letters of Love`, `#2 What Women Want`, `#3 Will the Seal be Broken?`, `#4 Long live the Pa'agrio Lord!`, `#5 Miner's Favor`, `#6 Step into the Future`, `#234 Fate's Whispers`, `#235 Mimir's Elixir`, `#241–#247 Possessor of a Precious Soul 1–4`, e `#350 Enhance Your Weapon`.
