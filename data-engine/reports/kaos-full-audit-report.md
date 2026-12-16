# KAOS Wiki — Relatório do KAOS Full Audit Protocol

- **Gerado em:** 2026-12-15T08:00:39.464Z
- **Crônica:** Interlude C6
- **Integridade SQLite:** `ok` (`FK_ERRORS=0`)
- **Corpus Local L2Servera:** 41.033 recursos verificados

## 1. Módulos Auditados (18/18)

| Módulo | Status | Registros | Evidência |
|---|---|---:|---|
| Portal | verified | 12 | 12 C6 covers, 4-language cards & Hero |
| Enciclopédia C6 | verified | 15.678 | Unified SQLite API, search cleared on tab change, empty vs error states |
| Armas | verified | 1.217 | 1 base row + SA pills + Shot icons + Recipes exclusively in Recipes & Obtenção + Hero native skills |
| Armaduras | verified | 1.004 | Sealed B/A/S priority + Ancient Adena unseal cost + Crystallization + Recipes column |
| Armor Sets | verified | 51 | /sets single implementation; bonuses below pieces; embedded recipe % PNGs |
| Joias | verified | 121 | Sealed priority + unseal AA + Crystallization + Recipes column |
| Itens e Materiais | verified | 722 | Materials, Recipes, Others unified with usage & acquisition |
| Recipes | verified | 870 | 691 (100%) + 160 (60%) + 12 embedded % PNGs |
| Monstros | verified | 2.927 | 24918 Drops + 4613 Spoils + spawns |
| Raid Bosses | verified | 208 | Whole equipment drops by grade + Soul Crystal stages + popup map |
| Grand Bosses | verified | 15 | C6 retail access quests, respawn notes & Soul Crystal upgrades |
| NPCs | verified | 3.322 | All, Trade, Services + buylists + quests |
| Classes e Skills | verified | 2.707 | 89 classes (Human Fighter id=0 preserved) + 2618 unique skills |
| Special Abilities | verified | 460 | 161 base weapons, 0 invalid Soul Crystal IDs, 4-language UI |
| Quests | verified | 341 | 341 L2-Servera reconciled C6 quests, 147 illustrated with inline local screenshots |
| Mecânicas & Guias | verified | 129 | 129/129 articles localized (pt/en/ru/es, 0 Cyrillic bleed in pt/en/es) + 129/129 distinct contextual icon sets |
| Luxury Shop | verified | 47 | Galladucci & Alexandria C/D Crystals + category switch clears search |
| Navegação Global | verified | 4 | 4-language header switcher, Dark/Light/Auto theme, Discord+Google Leader auth modal, GlobalFooter |

## 2. Fidelidade às Referências C6 (12 domínios)

- **Recipes 100% / 60%:** 870 total (691 de 100%, 160 de 60%, duplicados: 0)
- **Drop & Spoil:** 24.918 drops + 4.613 spoils
- **Cristalização:** 1.561 itens cristalizáveis (NG inválido: 0)
- **Consumo de Shots (L2API C6):** 1191 armas com consumo real SS/SPS
- **Special Abilities & Soul Crystals:** 460 variantes em 161 armas (IDs inválidos: 0)
- **Armas Hero (Infinity) com Skills Nativas:** 11/11
- **Sealed & Custos de Unseal (Ancient Adena):** 86 armaduras Sealed B/A/S · 102 entradas AA verificadas
- **Armor Sets & Enchant +6:** 51/51 com bônus · 44 com bônus +6 · 27 com versão Sealed
- **Filtros de Armas (9 subtipos):** SWORD=196, BIGSWORD=64, DAGGER=125, BOW=94, BLUNT=171, BIGBLUNT=157, POLE=103, DUAL=134, FIST=86

## 3. Padrões Visuais (Seção 09) & Ícones Contextuais (Seção 05)

- **Ícones Expertise Grade (6/6):** true
- **PNGs de Recipes com % incorporada:** 12/12
- **Conjuntos distintos de ícones contextuais em Mecânicas:** 129/129
