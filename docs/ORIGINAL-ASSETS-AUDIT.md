# KAOS Original Assets Engine — Auditoria Global de Cobertura (6 Estados · Interlude C6 Only)

#assets #imagens #icones #uix-engine #auditoria #kaos-atlas #interlude-c6

- **Data:** 2026-12-13
- **Componente Obrigatório do UIX Engine:** [[UIX-ENGINE]] · [[SEMANTIC-VISUAL-ENGINE]] · [[ORIGINAL-CREATURE-ASSET-PIPELINE]] · Regras #17, #18 e #19 de [[Regras para Agentes KAOS]] · [[DECISIONS#ADR-018 — Original Creature Asset Pipeline, Remoção de Chutes Nominais e Registro Honesto do Bloqueio Legal/Cliente C6|ADR-018]]
- **Relatório Automatizado (JSON):** `data-engine/reports/original-assets-audit.json` e `data-engine/reports/creature-asset-coverage.json` (executados via `npm run validate:data` / `npm run audit:creatures` e expostos em `GET /api/v1/interlude/assets/coverage` e `GET /api/v1/interlude/creatures/coverage`).
- **Evidências Visuais Reais (Navegador):** [[Referencias Visuais]] (`Referencias/wiki-completeness-2026-12-13/01-portal-dynamic-counts.png` a `06-side-crafter-preserved.png`).

---

## 1. Política de 6 Estados de Validação (Zero Inflação de Cobertura)

| Estado | Significado Técnico no KAOS Atlas |
|---|---|
| **Mapeada** (`mapped`) | Identificador visual canônico (`icon_file` / `portrait_file`) conhecido e associado ao ID na Database C6 |
| **Disponível** (`available`) | Arquivo fisicamente presente em `public/assets/` ou `data-engine/cache/icons/` e validado por magic bytes (PNG/WebP/JPG) |
| **Carregada** (`loaded`) | Subconjunto fisicamente disponível/verificado sem nunca inflar por URLs remotas ainda não baixadas |
| **Verificada** (`verified`) | Correspondência entidade ↔ ID canônico ↔ arquivo físico confirmada |
| **Aprovada** (`approved`) | Licenciamento comercial formal validado (`7` assets originais KAOS; assets de jogo NCSoft/terceiros marcados como `0` até revisão comercial formal em [[LICENSE-AUDIT]]) |
| **Indisponível** (`unavailable`) | Recurso inexistente na fonte autorizada ou em quarentena por direitos autorais (exibido em estado neutro `AssetUnavailable`, sem emojis nem IA) |

---

## 2. Cobertura Global Honesta por Categoria (14 Categorias C6)

| Categoria | Total | Mapeadas | Disponíveis / Verif. (Disco+Cache) | Indisponíveis | Aprovadas Comerc. | Diagnóstico / Causa Real |
|---|---:|---:|---:|---:|---:|---|
| **Items (Total Geral C6)** | **9.206** | 9.173 (99,64%) | 3.681 (39,98%) | 33 | 0 | `33` itens internos/punho sem `icon_name` na aCis; restante via Gateway sob demanda + cache |
| **Weapons** | **1.217** | 1.204 (98,93%) | 183 | 13 | 0 | `13` armas internas de punho/NPC sem ícone na aCis |
| **Armors** | **920** | 920 (100,00%) | 268 | 0 | 0 | `100%` mapeadas (inclui **183/183** peças de Armor Sets PMfun C6) |
| **Accessories** | **205** | 203 (99,02%) | 27 | 2 | 0 | `2` acessórios internos sem `icon_name` na aCis |
| **Materials & EtcItems** | **5.884** | 5.866 (99,69%) | 2.230 | 18 | 0 | `18` itens de evento/erva sem `icon_name` na aCis |
| **Recipes (Catálogo C6)** | **871** | 871 (100,00%) | 865 (99,31%) | 0 | 0 | `755` locais + `110` em cache físico verificado + `6` via Gateway |
| **Life Stones** | **40** | 40 (100,00%) | 33 (82,50%) | 0 | 0 | `100%` mapeadas |
| **Skills Jogáveis C6 (Player)** | **677** | **670 (98,97%)** | 150 | **7** | 0 | `670` referências comprovadas na L2API (`7` ícones compartilhados revertidos até envio de `skillgrp.txt`); `0` chutes por nome, `0` skills incompatíveis |
| **Skills Técnicas (Raid/Mob/NPC/Item/Eq/Evt)** | **1.941** | 141 (7,26%) | 6 | 1.800 | 0 | Separadas em 6 universos (`Raid Bosses 248`, `Monstros 346`, `NPCs 437`, `Itens 328`, `Equipamento/SA 396`, `Eventos 186`); `3.690` linhas `"none"` limpas; detalhes em [[SKILL-ATLAS-RECOVERY]] |
| **Monsters (Comuns C6)** | **2.927** | 38 (1,30%) | 38 (1,30%) | 2.889 | 0 | `38` WebPs legados v3 (`35` hashes SHA-256 únicos, `3` pares duplicados, `0` chutes por nome após remoção das `7` associações nominais); bloqueado pela ausência de cliente C6 local (`npcgrp.dat`/UKX/UTX) e licença comercial |
| **Raid Bosses** | **223** | 0 (0,00%) | 0 | 223 | 0 | Sem retratos autorizados na L2API; imagens externas em quarentena |
| **NPCs (Não-Monstros)** | **3.322** | 0 (0,00%) | 0 | 3.322 | 0 | Sem retratos autorizados na L2API; `405` imagens do L2-Servera em quarentena |
| **Classes (Profissões C6)** | **89** | 0 (0,00%) | 0 | 89 | 0 | Sem emblemas/retratos autorizados na L2API; `12` imagens em quarentena |
| **Quests (Screenshots In-Game)** | **341** | 0 (0,00%) | 0 | 341 | 0 | `341/341` (`100%`) possuem ícones originais nas recompensas; screenshots reais in-game por etapa (`0/2.044`) pendentes de captura própria autorizada (`537` imagens L2-Servera em quarentena; zero screenshots fictícios) |

- **Integridade física:** `276` arquivos locais + `389` arquivos em cache verificados, **`0` corrompidos**, **`0` arquivos não-C6** (`etc_kamael_skill_book_i01.png` e `i02.png` arquivados em `data-engine/archive/assets/`). Ver auditoria completa das 14 fontes de criaturas e checklist do proprietário em [[ORIGINAL-CREATURE-ASSET-PIPELINE]].

Relacionados: [[SKILL-ATLAS-RECOVERY]] · [[ORIGINAL-CREATURE-ASSET-PIPELINE]] · [[PROJECT-STATUS]] · [[UIX-ENGINE]] · [[Regras para Agentes KAOS]] · [[DECISIONS]] · [[TEST-REPORT]] · [[Referencias Visuais]] · [[HANDOFF]] · [[KAOS-Atlas-Architecture.canvas]]
