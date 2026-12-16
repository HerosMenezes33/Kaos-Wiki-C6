---
title: KAOS Atlas — Original Creature Asset Pipeline
tags: [kaos-atlas, original-assets, bestiary, interlude-c6, pipeline, licensing]
updated: 2026-12-13
status: pipeline-ready-blocked-on-client-and-license
---

# KAOS ATLAS — ORIGINAL CREATURE ASSET PIPELINE

> **Veredito Honesto (Sem Inflação de Cobertura):** A pipeline reproduzível, a tabela central `l2_creature_models`, a API `/api/v1/interlude/creatures/coverage`, a remoção de chutes nominais e a integração em todos os **9 módulos consumidores** estão **100% implementados e validados no navegador**. Contudo, a **recuperação de 100% das imagens 3D de monstros, Raid Bosses e NPCs permanece BLOQUEADA** pela ausência de um cliente Lineage II Interlude C6 instalado localmente (`npcgrp.dat` / `.ukx` / `.utx`) e pela ausência de fontes externas com licença comercial comprovável para redistribuição de renders 3D da propriedade intelectual da NCSoft.

Relacionado a: [[Regras para Agentes KAOS]] · [[ORIGINAL-ASSETS-AUDIT]] · [[DECISIONS]] (`ADR-018`) · [[PROJECT-STATUS]] · [[HANDOFF]] · [[Referencias Visuais]] · [[TEST-REPORT]]

---

## 1. Arquitetura da Pipeline (`scripts/creature-asset-pipeline.mjs`)

```text
NPC ID (6.472 entidades Interlude C6)
   ↓
Identificação de Modelo (npcgrp.txt do cliente C6 -> idTemplate, mesh, textures[], variant, scale)
   ↓
Validação Binária (magic bytes WebP/PNG, dimensões reais, SHA-256)
   ↓
Deduplicação Estrita (apenas por SHA-256 idêntico ou mesh+textures+scale comprovados; ZERO chute por nome)
   ↓
SQLite Central (tabela `l2_creature_models` + sincronização de `l2_npc_enriched`)
   ↓
Manifesto Local (`src/data/local-asset-manifest.json`) + API (`/api/v1/interlude/creatures/coverage`)
   ↓
Asset Engine Central (`src/lib/assetEngine.ts` + `KaosVisualKit.tsx`)
   ↓
Todos os 9 Módulos Consumidores (Bestiário, Raid Boss Center, NPC Database, Quest Atlas, Smart Search, Busca Rápida do Portal, Smart Farm, World Atlas, Knowledge Graph)
```

### Comandos Reproduzíveis
- **Auditoria completa (integrada ao `npm run validate:data`):**
  ```bash
  npm run audit:creatures
  ```
- **Ingestão de modelos a partir do `npcgrp.txt` do cliente C6 (TSV exportado via L2FileEdit/L2ClientDat):**
  ```bash
  node scripts/creature-asset-pipeline.mjs --ingest-npcgrp <caminho/npcgrp.txt>
  ```
- **Ingestão de renders WebP/PNG autorizados (nomeados `<NPC_ID>.webp` ou `<NPC_ID>.png`):**
  ```bash
  node scripts/creature-asset-pipeline.mjs --ingest-renders <diretorio> --license commercially_approved --source owner-interlude-c6-render
  ```

---

## 2. Métricas Estritamente Separadas (Auditoria Real — 2026-12-13)

> **Regra:** `identificado != recuperado != renderizado != carregado != verificado != aprovado comercialmente`. Nunca contamos ícones de raça, placeholders, URLs remotas ou semelhança de nome como retratos recuperados.

| Dimensão | Quantidade Real | Observação Verificável |
|---|---|---|
| **Total de entidades C6 (`l2_npcs`)** | **6.472** | `2.927` monstros comuns · `223` Raid Bosses · `3.322` NPCs não-monstros |
| **Modelos únicos identificados (`npcgrp.txt`)** | **0** | `mesh` e `textures[]` exigem `npcgrp.txt` do cliente C6 do proprietário |
| **Texturas identificadas (`npcgrp.txt`)** | **0** | Aguardando `npcgrp.txt` |
| **Arquivos WebP físicos em disco** | **38** | `public/assets/monsters/*.webp` (`600×450` e `600×750`, **0 corrompidos**) |
| **Hashes SHA-256 únicos (modelos binários locais)** | **35** | **3 pares binariamente idênticos**: `#20312 == #20313`, `#20550 == #20573`, `#22097 == #22098` |
| **Chutes por semelhança de nome** | **0** | **7 associações nominais anteriores removidas** (`#21444..#21449`, `#22114`, `#35416`) |
| **Entidades mapeadas a retrato físico** | **38** (`0,59%` total · `1,30%` monstros comuns) | `38` monstros comuns · `0` Raid Bosses · `0` NPCs |
| **Retratos verificados no navegador (`naturalWidth > 0`)** | **38 / 38** (dos arquivos físicos) | Validado em Chromium, Firefox, WebKit e Mobile |
| **Recursos aprovados/licenciados comercialmente** | **0** (`0,00%`) | Os 38 WebPs locais são **legado v3 (`l2interlude.com`)**, preservados para `/side` (`0%` diff), porém pendentes de licença/substituição comercial |
| **Fontes externas bloqueadas por copyright/ToS** | **4** | `l2elo.com`, `l2interlude.com`, `l2-servera.com`, `db.vindication.gr` |
| **Entidades ainda sem imagens** | **6.434** | `2.889` monstros comuns · `223` Raid Bosses · `3.322` NPCs |

Relatórios JSON gerados:
- `data-engine/reports/creature-sources-audit.json`
- `data-engine/reports/creature-asset-coverage.json`
- Endpoint local: `GET /api/v1/interlude/creatures/coverage`

---

## 3. Auditoria de Fontes Investigadas (14 Fontes — Robots, Licença/ToS e Evidência)

| Fonte | Robots / Acesso | Licença / ToS | Retratos 3D | Decisão Legal |
|---|---|---|---|---|
| Cliente Local Interlude C6 (`C:`, `D:`, `E:`, `F:`) | Local | Cópia legítima do proprietário + revisão comercial | Ausente | `not-installed-locally` |
| Biblioteca Local Legada (`public/assets/monsters/*.webp`) | Local | Legado v3 (`l2interlude.com` via `sync-monster-images.mjs`) — revisão comercial pendente | 38 arquivos (35 únicos) | `legacy-local-needs-commercial-review` |
| `l2api.dev` (`cuteshaun/lineage2-api`) | API pública | MIT (código/JSON); API não distribui retratos 3D nem `mesh`/`textures` | 0 (só ícones) | `authorized-metadata-only` |
| `l2interlude.com` | `Allow: /` | Rodapé declara direitos NCSOFT, sem licença aberta/comercial | Sim (`/i/npc/*.webp`) | `blocked-copyright` |
| `l2elo.com` | `Allow: /` | `©2023-2026 L2ELO` + IP NCSoft, sem licença aberta | Sim (`/images/npc-photos/*.webp`) | `blocked-copyright` |
| `l2-servera.com` | Verificado | Sem autorização comercial (quarentena) | 14 monstros / 405 NPCs | `blocked-copyright` |
| `db.vindication.gr` | `Content-Signal` | Bloqueado por `Content-Signal` e ausência de licença | 0 extraídos | `blocked-content-signal` |
| `lineage.pmfun.com` | `Allow: /` | Referência técnica; sem licença comercial | 0 (só ícones 16×16) | `no-portraits-available` |
| `l2.dropspoil.com` | `Allow: /` | Derivado PMfun; sem licença aberta | 0 | `no-portraits-available` |
| `www.l2-hub.com` | `Allow: /` (`Disallow: /api/`) | Sem licença comercial | 0 (`mobs.json` só metadados) | `no-portraits-available` |
| `l2db.pro` | `Allow: /` | Sem licença comercial | 0 (validado em Playwright) | `no-portraits-available` |
| `l2db.ru` | `Allow: /` (`Crawl-delay: 10`) | Sem licença comercial | 0 (`imgs=[]`) | `no-portraits-available` |
| `l2central.info` / `l2wiki.com` | HTTP 403 / vazio | Proprietário | 0 | `blocked-copyright` |
| `l2kc.ru` / `linedia.ru` / `l2informer.com` / `l2dc.ru` | Timeout | Indisponível | 0 | `unreachable` |

---

## 4. Auditoria da Família Keltir & Fox (Seção 05)

Todas as 11 entidades foram auditadas individualmente no SQLite e na API (`/api/v1/interlude/npcs/:id`):

| NPC ID | Nome | Nível | Colisão (`radius × height`) | `rHand / lHand` | `mesh` / `textures` | Retrato |
|---:|---|---:|---|---|---:|---|
| 20530 | Young Red Keltir | 1 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20531 | Young Prairie Keltir | 1 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20545 | Young Keltir | 1 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20532 | Brown Keltir | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20533 | Longtail Keltir | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20534 | Red Keltir | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20535 | Prairie Keltir | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20116 | Fox | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20309 | Brown Fox | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20391 | Red Fox | 2 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |
| 20119 | Elder Fox | 3 | `9.5 × 10` | `0 / 0` | Não identificado (requer `npcgrp.txt`) | Indisponível |

> **Conclusão Técnica:** Compartilhar colisão (`9.5 × 10`) e prefixo nominal (`Keltir`/`Fox`) **não comprova** que possuam mesma textura ou escala (`Young` vs adulto, `Red` vs `Prairie` vs `Brown`). O parser `parseInterludeNpcGrpTsv` já está validado em teste unitário para separar texturas/escalas distintas e só compartilhar quando `(mesh, textures[], scale)` forem idênticos.

---

## 5. Integração nos 9 Módulos Consumidores

Todos os 9 módulos passam agora pelo mesmo `assetEngine.ts` + `ItemIcon`:
1. **Bestiário** (`src/modules/monsters/MonsterAtlas.tsx`) — lista, detalhe e diagnóstico `creatureModel`.
2. **Raid Boss Center** (`src/modules/raids/RaidBossCenter.tsx`) — retrato canônico por `rb.npcId` em cada linha.
3. **NPC Database** (`src/modules/monsters/MonsterAtlas.tsx` aba NPCs) — `entityKind="npc"`.
4. **Quest Atlas** (`src/modules/quests/QuestAtlas.tsx`) — NPCs e monstros de cada etapa.
5. **Smart Search** (`src/modules/search/SmartSearchView.tsx`) — resultados de monstros/NPCs.
6. **Busca Rápida do Portal** (`src/modules/portal/PortalHome.tsx`) — cards de resultado imediato.
7. **Smart Farm** (`src/modules/farm/SmartFarmVisual.tsx` e `FarmAtlas.tsx`) — removida tag `<img>` hardcoded em `FarmAtlas.tsx`.
8. **World Atlas** (`src/components/KaosInteractiveMap.tsx` + `src/lib/mapEngine.ts`) — `canonicalNpcId` no painel contextual de marcadores.
9. **Knowledge Graph** (`src/modules/graph/KnowledgeGraph.tsx`) — retrato/ícone canônico no inspetor do nó focado.

---

## 6. O Que o Proprietário Precisa Fornecer para Desbloquear 100%

1. **Arquivo `npcgrp.txt` do cliente Interlude C6** (exportado em TSV a partir do `system/npcgrp.dat` legítimo via L2FileEdit/L2ClientDat) → executar `node scripts/creature-asset-pipeline.mjs --ingest-npcgrp <caminho/npcgrp.txt>`.
2. **Pasta de retratos WebP padronizados** (`<NPC_ID>.webp`, renderizados a partir dos `.ukx`/`.utx` do cliente Interlude C6 via UE Viewer + Blender headless ou capturas próprias in-game com fundo neutro) → executar `node scripts/creature-asset-pipeline.mjs --ingest-renders <pasta> --license commercially_approved --source owner-interlude-c6-render`.
3. **Avaliação jurídica/comercial** para publicação pública de assets derivados do cliente Lineage II (substituindo também os 38 WebPs legados v3 antes de publicação comercial).
