# ADR-045 — KAOS Quest System V2: Cobertura Interlude C6, Filtros por Raça/Classe e Classificação Visual em 4 Níveis

- **Status:** Implementado e Validado Localmente (`http://localhost:4173` · sem deploy em produção)
- **Data:** 2026-12-17
- **Crônica:** Lineage II Interlude C6 (estrito — `#127 Kamael` excluída)
- **Componente Central:** `QuestTypeIcon` (`src/components/visual/QuestIcon.tsx`, reexportado por `KaosVisualKit.tsx`)
- **Elegibilidade Tipada:** `parseRaceEligibility` & `matchesRaceFilter` (`src/components/visual/RaceIcon.tsx`)
- **Script Reproduzível:** `scripts/reconcile-quests-eligibility-and-classification.py`
- **Backup Reversível:** `database/backups/pre-quest-audit-20261217-021037/`

---

## 1. Diagnóstico Raiz (Antes → Depois)

1. **Por que os filtros de raça exibiam Human: 1, Elf: 1, Dark Elf: 0, Orc: 12, Dwarf: 0:**
   - Em `src/data/quests-reconciled.json`, `315` das `341` quests estavam marcadas genericamente como `"Todas as raças"`.
   - `QuestAtlas.tsx` descartava toda quest cujo `parseRaceList(quest.raceRestriction)` retornava `[]` — e `parseRaceList('Todas as raças')` retornava `[]`, ocultando todas as quests universais em qualquer filtro de raça!
   - `RaceIcon.tsx` não mapeava plurais PT (`"Elfos Negros"`, `"Anões"`) e continha textos herdados (`"Only gnomes"` em `#292`/`#293`, que são `Dwarf` no L2Tools C6).
2. **Cobertura real Interlude C6:**
   - O acervo local `D:\KAOS-Research\L2Tools\database\research.sqlite` contém `342` páginas de quests Interlude; a única ausente do catálogo ativo da Wiki (`341`) é `#127: Kamael: A Window to the Future` (crônica Kamael, corretamente arquivada/excluída — API retorna `404`).
   - **Zero quests válidas do Interlude C6 estavam faltando no JSON reconciliado**; porém, na tabela `l2_quests` dos bancos SQLite havia `328` registros (faltavam `13` quests verificadas: `#25, #120, #334, #335, #336, #343, #386, #501, #503, #504, #505, #635, #655`), agora sincronizados para **341/341 paridade exata**.
   - Na tabela legada editorial `quests` (posts WordPress do L2Servera, `265` linhas — **não servida** pelo `/api/v1/interlude/quests`), `213` linhas individuais foram reconciliadas (`42` `game_quest_id` preenchidos) e `52` posts compilados de cadeia foram mantidos honestamente como `editorial-compilation-unmapped`.
   - `#419 Get a Pet` foi corrigida de `family='class'` para `family='general'` / `questType='normal'`, ajustando o card `1ª Profissão` de `19` para **`18`** (`#401–#418`).

---

## 2. Sistema Definitivo de Classificação Visual (Prioridade Estrita `1 > 2 > 3 > 4`)

| Prioridade | Classificação (`questType`) | Ícone Oficial Verificado | Qtd C6 | Aplicação |
|---:|---|---|---:|---|
| 1 | `class_transfer` — **Quests de Transferência de Classe** | `/assets/quests/quest-scroll.png?v=ref3` | **72** | 1ª (`#401–418`: 18), 2ª (`#211–233`: 23) e 3ª (`#70–100`: 31) profissões |
| 2 | `special` — **Quests Especiais** | `/assets/l2-icons/etc_royal_membership_i00.png` (borda dourada discreta `.is-special`) | **32** | Subclass (`#234–235`), Noblesse (`#241, 242, 246, 247`), acesso a Grand/Raid Bosses, `#350` Soul Crystal e cadeia épica von Hellmann (`#21–25`) |
| 3 | `material` — **Quests de Materiais** | `/assets/items/etc_lump_white_i00.png` (Mithril Alloy — mesmo ícone da seção *Items & Materials*) | **30** | Quests cuja finalidade principal é craft, recipes e materiais (sem jamais sobrescrever Transferência de Classe ou Especiais) |
| 4 | `normal` — **Quests Normais** | `/assets/quests/contract-scroll.png?v=ref3` | **207** | Todas as demais quests (iniciais, vilas, Adena, XP, exploração e repetíveis comuns) |

### Traduções Oficiais nos 4 Idiomas

| Português (`pt-BR`) | Inglês (`en-US`) | Espanhol (`es-ES`) | Russo (`ru-RU`) |
|---|---|---|---|
| Quests de Transferência de Classe | Class Transfer Quests | Misiones de cambio de clase | Квесты на смену профессии |
| Quests Normais | Normal Quests | Misiones normales | Обычные квесты |
| Quests Especiais | Special Quests | Misiones especiales | Особые квесты |
| Quests de Materiais | Material Quests | Misiones de materiales | Квесты на материалы |

---

## 3. Regras de Elegibilidade por Raça e Classe

Extraído diretamente do bloco `Requirements & rewards → Restrictions` das `341` páginas HTML oficiais do L2Tools (incluindo chunks RSC) cruzado com `l2_classes` e `l2api/interlude/quests.json`:

- **Elegibilidade de Raça (`raceEligibilityStatus`):** `universal`: **219** · `specific`: **122** · `unknown`: **0**
  - **Human:** `258` · **Elf:** `258` · **Dark Elf:** `257` · **Orc:** `245` · **Dwarf:** `237`
- **Elegibilidade de Classe (`classEligibilityStatus`):** `universal`: **269** · `specific`: **72** · `unknown`: **0**
  - `71/72` quests de transferência de classe possuem IDs e nomes exatos de classe (`Paladin`, `Sword Singer`, `Treasure Hunter`, `Abyss Walker`, `Human Knight / Elven Knight / Palus Knight`, etc.); a única com `classEligibilityStatus='universal'` dentro de `Human` é `#217 Testimony of Trust`, oficialmente elegível para todas as classes humanas.
- **Regra obrigatória de filtragem:** Quests `universal` aparecem nos 5 filtros de raça; quests `specific` aparecem exclusivamente nas raças elegíveis; quests `unknown` jamais são promovidas silenciosamente a universais nem vazam em filtros de raça específica.

---

## 4. Regras Preservadas (Zero Regressão)

- `LocationBackdrop` (ADR-043) integralmente preservado nas linhas da tabela (`25/25` linhas visíveis na pág. 1 com cenário panorâmico) e nas etapas individuais.
- Ícones individuais originais de itens preservados na coluna **Recompensas**.
- Legenda superior interativa com 4 filtros clicáveis + estado ativo + botão Limpar; estado vazio centralizado sem scrollbar, exibindo os filtros ativos e botão de limpeza imediata; erro de carregamento distinto de resultado vazio.
- Integração com Research Engine gravada em `D:\KAOS-Research\L2Tools\manifests\quest-audit-report.json` e `research.sqlite` (`meta.quest_audit_v2`).
