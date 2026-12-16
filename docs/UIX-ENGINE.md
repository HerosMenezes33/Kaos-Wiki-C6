# KAOS ATLAS — UIX ENGINE (Padrão Obrigatório de Arquitetura Visual, UX e Website Rebuild)

#uix-engine #design-system #arquitetura #ux #kaos-atlas #regra-17

- **Data:** 2026-12-13
- **Status Atual:** Etapas 1–3 concluídas (Auditoria Obsidian + Dados/Performance + Propostas/Mockups Interativos `kaos-uix-engine-proposals-v1.html`). **Aguardando aprovação visual e decisão de rota do proprietário antes de propagar Etapas 4–10 em produção.**
- **Governança:** Regra #17 de [[Regras para Agentes KAOS]] · [[ORIGINAL-ASSETS-AUDIT]] · [[PROJECT-RULES]] · [[DESIGN-SYSTEM]] · [[DECISIONS]] · [[FUNCTIONAL-AUDIT-MATRIX]]

---

## 1. Princípios Permanentes do UIX Engine
`Search First` · `Content First` · `Native Lineage II` · `Website First` · `App Experience` · `Adaptive Experience` · `Immersive Exploration` · `Obsidian Driven` · `Functional Validation` · `Data Integrity`.

**Regra permanente:**
> Implementado não significa funcional. Compilado não significa validado. Visualmente bonito não significa utilizável. Botão existente não significa ferramenta concluída. Categoria visível não comprova cobertura dos dados.
> **Design + Conteúdo + Integração + Interação + Performance + Validação + Documentação.**

---

## 2. Auditoria de Dados e Verificação dos "10 mil+ itens" (Seção 12)

Verificação direta em `data-engine/cache/l2api/interlude/`, `database/kaos-atlas.sqlite` (`46` tabelas) e KAOS API v1 (`http://127.0.0.1:4173/api/v1/interlude/*`):

| Entidade | Fonte Cache L2API (aCis C6) | SQLite `l2_*` | KAOS API v1 | Interface Atual | Diagnóstico Real |
|---|---:|---:|---:|---|---|
| **Itens Totais** | **9.206** | **9.206** | **9.206** | Paginado (`24`/pág grade, `18`/pág lista) | **100% preservado.** `6.864 etcitem`, `1.217 weapon`, `1.125 armor` (`7.335 NG`, `318 D`, `504 C`, `506 B`, `409 A`, `134 S`). Não faltam itens na importação; os "10k+" citados informalmente incluem crônicas pós-C6 ou tabelas combinadas. Tabela legada `items` tem `1.259` registros. |
| **Receitas C6** | **871** | **871** | **871** | Planejador recursivo `/workshop/:id` + `/graph/recipe::id` | 100% operacional (`#6899`, `#7580`, `#1806` validados). |
| **NPCs / Monstros** | **6.472 / 3.150** | **6.472 / 3.150** | **6.472 / 3.150** | `/monsters` + `/raids` (120 bosses) | Template dedicado de **NPCs (serviços, shops, quests, teleportes)** a criar na Etapa 6. |
| **Shops (Buylists / Multisells)** | **463 / 11** | **463 / 11** | *Não exposto ainda* | *Ausente na UI* | **Descoberta crítica:** `463` buylists e `11` multisells já existem no SQLite (`l2_buylists`, `l2_multisells`); serão expostos na API e nos templates de Items e NPCs na Etapa 6. |
| **Drops / Spoils / Spawns** | **29.531 / 40.878** | **29.531 / 40.878** | **29.531 / 40.878** | Integrado em `/items`, `/monsters`, `/farm`, `/map` | 100% íntegro. |
| **Quests** | **342** (`questname`) / **329** (`aCis`) | **342** reconciliadas | **342** | `/quests` (`341` `verified-playable`, `#127` `local-review-only`) | 0 fichas genéricas. |
| **Skills / Classes / Sets / Hennas / Regiões** | `15.308` nv (`2.651` únicas) / `89` / `51` / `180` / `19` | Igual | Igual | `/skills`, `/sets`, `/map` | `19` regiões e `209` hunting zones prontas para a aba **Regiões** do módulo **Explorar** (Etapa 8). |

---

## 3. Baseline de Performance Antes do Rebuild (Seção 19)

Medido via Playwright (`1440×900`, `http://127.0.0.1:4173`, `2026-12-13`):

| Rota | Load (`networkidle`) | Requisições | Duplicadas | Transferência (descomp.) | Nós DOM |
|---|---:|---:|---:|---:|---:|
| `/portal` | `856 ms` | 44 | 0 | `3.848 KB` | 335 |
| `/search` | `638 ms` | 8 | 0 | `3.024 KB` | 131 |
| `/items/6899` | `736 ms` | 43 | 0 | `3.101 KB` | 471 |
| `/workshop/6899` | `749 ms` | 32 | 0 | `3.098 KB` | 1.007 |
| `/graph/recipe:6899` | `640 ms` | 9 | 0 | `3.036 KB` | 473 |
| `/map` | `641 ms` | 9 | 0 | `3.326 KB` | 818 |
| `/quests` | `654 ms` | 13 | 0 | `3.345 KB` | 452 |
| `/side` | `687 ms` | 56 | 0 | `3.429 KB` | 613 |

**Alvo de otimização nas Etapas 4–9:** `React.lazy` por módulo + desacoplar `data-platform` (`930 KB`) e `data-mechanics` (`511 KB`) do bundle inicial para reduzir transferência inicial de `~3,1 MB` para `< 900 KB` mantendo 100% da cobertura via API v1 + cache offline.

---

## 4. Arquitetura Alvo (Etapas 4–10 pós-aprovação)

1. **Estrutura Global:** `TOP` (Logo + Início, Wiki, Database, Ferramentas, Explorar, Guias, Comunidade + Discord + Login/Perfil) → `SEARCH` (Buscador Universal dominante na Home sem banner gigante, autocomplete rico com ícone/categoria/grade/resumo + teclado + tolerância a erro de digitação) → `CONTENT` (Portal resumido / Templates especializados) → `FOOTER` (Institucional compacto com contatos reais ou pendências documentadas).
2. **Design System Global (`src/styles/uix-tokens.css` + `src/components/uix/`):** Estética **L2 Interlude Slate & Steel** (`#0a0d12` / `#11161f` / `#4c8fd6` / `#c7a258` contido), tokens unificados, grades NG/D/C/B/A/S, estados `loading/empty/error/success/AssetUnavailable`, `<dialog>` e `popover` nativos seguindo `modern-web-guidance`.
3. **Experiência Adaptativa:**
   - **Visitantes:** Website de consulta (`TOP → SEARCH → CONTENT → FOOTER`).
   - **Autenticados:** Imersão ativada por padrão após login com sidebar recolhível (`Wiki`, `Database`, `Atlas`, `Explorar`, `Craft Planner`, `Drop & Spoil`, `Comparador`, `Favoritos`, `Histórico`, `Configurações`, `Suporte`) + alternância instantânea `Imersivo ↔ Convencional` preservando contexto.
4. **Explorar Integrado (`/explore` unificando `/map` + Regiões + Bestiário + Grafo):** Abas `Mapa | Regiões (19) | Bestiário (3.150) | Conexões (Grafo)`, 3 painéis (camadas à esquerda, área interativa central, detalhes contextuais à direita).
5. **Templates Especializados (Seção 13):** Items/Equipamentos (com `463` Shops + Comparação), Recipes, Monsters, **NPCs (novo, com Shops/Serviços/Quests/Teleportes)**, Raid Bosses, Quests, Skills, Classes, Maps/Locations, Guides — preservando integralmente o **Recipes Crafter V3** (`/side`).

---

## 5. Coordenação Codex + Gemini (Seção 22)
- **Codex / Engenharia:** arquitetura, Design System em código, endpoints Shops/NPCs/Autocomplete, lazy splitting, modo adaptativo autenticado, testes E2E/performance/acessibilidade.
- **Gemini / UI-UX & Revisão Crítica:** direção visual, revisão de mockups, densidade/hierarquia, inspeção visual real e revisão cruzada independente na matriz abaixo.

## 6. Matriz de Validação UIX Engine (10 Colunas — Seção 24)

| Módulo | Rota | Funcionalidade | Esperado | Observado | Problema | Correção | Evidência | Revisor | Status |
|---|---|---|---|---|---|---|---|---|---|
| **Auditoria Dados** | `/api/v1/interlude/*` | Cobertura 9.206 itens + 463 shops | Comparar fonte × SQLite × API × UI | 9.206 itens íntegros; 463 buylists/11 multisells no SQLite sem endpoint | Shops não expostos na API/UI | Planejado Etapa 6 (`GET /shops` + aba Shops em Items/NPCs) | `UIX-ENGINE.md` §2 | Antigravity | **Parcialmente funcional** |
| **Propostas Visuais** | Scratch / Mockup | 6 telas interativas (Home, Auth, #6899, Explorar, DS, Mobile) | Validar direção visual antes de propagar | Protótipo interativo HTML/CSS criado com ícones e mapa reais C6 | — | Entregue para validação do proprietário | `kaos-uix-engine-proposals-v1.html` | Aguardando revisão | **Aguardando revisão** |
| **Recipe `#6899`** | `/search`, `/items/6899`, `/workshop/6899`, `/graph/recipe:6899` | Abrir, Planejar Craft, Grafo e Proveniência | Fluxo completo funcional + múltiplas receitas | 4 fluxos + `#7580` + `#1806` operando com 0 erros | — | Já corrigido em ADR-015; migrar p/ novo template na Etapa 6 | `functional-audit.spec.ts` (69/69 E2E) | Antigravity | **Validada** |
| **Design System & Shell UIX** | Global (Etapas 4–5) | Tokens globais, TOP, SEARCH universal, Home e FOOTER | Reconstrução integral sem quebrar `/side` | Aguardando aprovação das propostas | — | Executar após validação da Etapa 3 | Pendente | Pendente | **Não implementada** |
| **Experiência Autenticada Imersiva** | Global pós-login (Etapa 7) | Imersão padrão + sidebar recolhível + toggle Convencional | Preservar contexto, favoritos, histórico e RBAC | Aguardando Etapa 7 | — | Executar após Etapa 5 | Pendente | Pendente | **Não implementada** |
| **Explorar Integrado & NPCs/Shops** | `/explore`, `/npcs` (Etapas 6 & 8) | Abas Mapa/Regiões/Bestiário/Conexões + NPCs com Shops | 3 painéis + 19 regiões + 463 buylists | Aguardando Etapas 6 & 8 | — | Executar após Etapa 5 | Pendente | Pendente | **Não implementada** |

Relacionados: [[Regras para Agentes KAOS]] · [[PROJECT-RULES]] · [[DESIGN-SYSTEM]] · [[DECISIONS]] · [[FUNCTIONAL-AUDIT-MATRIX]] · [[HANDOFF]] · [[KAOS-Atlas-Architecture.canvas]]
