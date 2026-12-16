---
title: KAOS Atlas — Skill Atlas Critical Recovery & Data Quality Pipeline
tags: [kaos-atlas, skills, original-assets, interlude-c6, data-quality, pipeline]
updated: 2026-12-13
status: pipeline-ready-blocked-on-client-skillgrp-and-license
---

# KAOS ATLAS — SKILL ATLAS CRITICAL RECOVERY & DATA QUALITY

> **Veredito Honesto (Sem Declaração Prematura de 100%):** A pipeline reproduzível `scripts/skill-asset-pipeline.mjs`, a tabela central `l2_skill_assets` (`2.618` skills C6), a separação em **7 universos**, a limpeza integral de `3.690` linhas com descrição literal `"none"`, a eliminação de todos os vazamentos técnicos da UI pública (`/skills`), a tradução dos 28 alvos `TARGET_*`, a reversão dos `7` ícones compartilhados sem prova de `skillgrp.txt` e os testes cross-browser estão **100% implementados e validados**. Contudo, a **cobertura de 100% dos ícones originais de todas as 2.618 skills permanece BLOQUEADA** pela ausência de um cliente Interlude C6 local (`system/skillgrp.dat` + `systextures/icon.utx`) e pela pendência de licenciamento comercial de ícones de propriedade da NCSoft.

Relacionado a: [[Regras para Agentes KAOS]] · [[ORIGINAL-ASSETS-AUDIT]] · [[ORIGINAL-CREATURE-ASSET-PIPELINE]] · [[DECISIONS]] (`ADR-019`) · [[PROJECT-STATUS]] · [[HANDOFF]] · [[Referencias Visuais]] · [[TEST-REPORT]]

---

## 1. Cobertura Estritamente Separada por Universo e 7 Estados (Auditoria Real — 2026-12-13)

> **Regra:** `skill_id_identified != icon_ref_identified != physical_file_present != valid_magic_and_dimensions != browser_loaded != canonical_verified != commercially_approved`. **ZERO** ícones atribuídos por semelhança de nome/categoria e **ZERO** descrições inventadas.

| Universo C6 | Skill IDs | Ref. Ícone Comprovada | Arquivo Físico PNG Válido (Disco/Cache) | Lic. Comercial Aprovada | Sem Ref. Ícone (`skillgrp.txt`) | Descrições (Oficial / Derivada / Ausente) |
|---|---:|---:|---:|---:|---:|---|
| **Catálogo Ativo (`catalog_all`)** | **2.618** | **811** (`30,98%`) | **156** (`0` corrompidos) | **0** | **1.807** | `1.848` / `759` / `11` |
| **Jogador (`player`)** | **677** | **670** (`98,97%`) | **150** | **0** | **7** (`#331`, `#1320..1322`, `#1371..1372`, `#1404`) | `677` / `0` / `0` |
| **Raid Bosses (`raid_boss`)** | **248** | **1** | **0** | **0** | **247** | `224` / `24` / `0` |
| **Monstros Comuns (`monster`)** | **346** | **52** | **1** | **0** | **294** | `151` / `195` / `0` |
| **NPCs (`npc`)** | **437** | **76** | **4** | **0** | **361** | `250` / `187` / `0` |
| **Itens / Consumíveis (`item`)** | **328** | **0** | **0** | **0** | **328** | `55` / `262` / `11` |
| **Equipamento / SA / Augment (`equipment`)** | **396** | **6** | **0** | **0** | **390** | `382` / `14` / `0` |
| **Eventos / Sistema (`event`)** | **186** | **6** | **1** | **0** | **180** | `109` / `77` / `0` |

- **Relatório JSON:** `data-engine/reports/skill-asset-quality-audit.json`
- **Endpoint API:** `GET /api/v1/interlude/skills/coverage`
- **Auditoria de Encoding & Idioma:** `0` anomalias cirílicas, `0` mojibake em `6.453` linhas de texto de `l2_skills`.

---

## 2. Correções Estruturais Aplicadas

1. **Remoção de Ícones Compartilhados Sem Prova Canônica:** Revertidos os `7` ícones compartilhados anteriormente hardcoded sem `skillgrp.txt` (`#331`, `#1320`, `#1321`, `#1322`, `#1371`, `#1372`, `#1404`). Compartilhamento de ícones agora só ocorre mediante ingestão de `skillgrp.txt` real (`--ingest-skillgrp`).
2. **Limpeza de `"none"` Literal & Separação de Descrições em 3 Estados:** Limpas `3.690` linhas de nível em `l2_skills` que continham `"none"` literal (`756` skills). Cada skill agora declara explicitamente `description_source`:
   - `official_verified` (`1.848`) → badge `Descrição Oficial C6`
   - `structured_derived` (`759`) → resumo factual derivado exclusivamente de atributos C6 (`operação`, `alvo traduzido`, `MP`, `power`, `alcance`, `conjuração`, `recarga`) com badge `Resumo Derivado de Atributos C6`
   - `missing` (`11`) → aviso neutro `Descrição oficial indisponível no catálogo atual.`
3. **Eliminação de Vazamentos Técnicos na UI Pública (`src/modules/skills/SkillAtlas.tsx`):**
   - Removidos `OP_ACTIVE`, `OP_PASSIVE`, `OP_TOGGLE` e nomes de tabelas SQLite (`l2_skills`, `l2_skill_metadata`, `l2_classes`) da UI pública.
   - Traduzidos todos os **28 enums `TARGET_*`** via `formatTargetPt()` (`Alvo Único`, `Próprio`, `Grupo (Party)`, `Área ao Redor`, `Cadáver (Monstro)`, etc.).
   - Telemetria técnica de pipeline/licenciamento mantida estritamente no Admin `AssetControlCenter.tsx` (`/admin`) e no endpoint `/api/v1/interlude/skills/coverage`.
4. **Classificação Refinada:**
   - Novo universo dedicado **`Raid Bosses (248)`** separado de `Monstros Comuns (346)`.
   - `Equipamento / SA (396)` refinado em **`Augment (Life Stone)` (`178`)**, **`Special Ability (SA)` (`101`)**, **`Bônus de Armor Set` (`77`)** e **`Joia Épica / Equipamento` (`40`)**.

---

## 3. Comandos Reproduzíveis & O Que o Proprietário Precisa Fornecer para 100%

- **Auditoria automática (integrada a `npm run validate:data`):**
  ```bash
  npm run audit:skills
  ```
- **Para resolver as `1.807` referências de ícone ausentes (incluindo os 7 compartilhamentos de jogador, Raid Bosses, Monstros, NPCs, Itens e Augments):**
  1. Exportar `skillgrp.txt` (TSV) de `system/skillgrp.dat` do cliente Interlude C6 legítimo via L2FileEdit/L2ClientDat e rodar:
     `node scripts/skill-asset-pipeline.mjs --ingest-skillgrp <caminho/skillgrp.txt>`
  2. Fornecer pasta com os PNGs originais extraídos de `systextures/icon.utx` e rodar:
     `node scripts/skill-asset-pipeline.mjs --ingest-icons <pasta> --license commercially_approved`
  3. Opcionalmente exportar `skillname-e.txt` para complementar descrições oficiais de skills não-jogáveis que possuam texto no cliente C6.
