---
name: kaos-full-audit
description: Executes the KAOS Full Audit Protocol for KAOS Wiki (Lineage II Interlude C6), verifying all 18 Wiki surfaces, 12 C6 reference fidelity domains, 4-language full localization (pt-BR/en-US/ru-RU/es-ES) with 0 Cyrillic bleed, Discord player + Google leader authentication, global search/filter reset hygiene, contextual article icons, and Section 09 visual standards using persistent checkpoints.
---

# KAOS Full Audit Protocol (`kaos-full-audit`)

Use this skill whenever performing a comprehensive audit, localization verification, data reconciliation, or pre-release quality gate on **KAOS Wiki (`D:\Projetos\KAOS-Atlas`)**.

## 1. Mandatory Pre-Flight & Continuity
1. Read Main Brain (`D:\Obsidian\Kaos\Biblioteca KAOS\04 - Aplicação Prática\Regras para Agentes KAOS.md`), KAOS Wiki Brain (`D:\Obsidian\Kaos\KAOS-Atlas\HANDOFF.md`, `PROJECT-RULES.md`, `DESIGN-RULES.md`), and `AGENTS.md` / `GEMINI.md`.
2. Inspect `data-engine/reports/kaos-full-audit-checkpoint.json` before starting to resume interrupted steps without duplicating completed work.
3. Preserve concurrent work, `/side` (`Recipes Crafter V3`), the isolated Admin Console (`:4174`), and external research services (`:8094`, `:4181`, `D:\KAOS-Research`). Never start new image extractions or modify existing tools internally during an audit.

## 2. Five Permanent Standards Enforced by This Skill
1. **KAOS Full Audit Protocol:** Audit all 18 Wiki surfaces individually (Portal, Enciclopédia C6, Armas, Armaduras, Armor Sets, Joias, Itens e Materiais, Recipes, Monstros, Raid Bosses, Grand Bosses, NPCs, Classes e Skills, Special Abilities, Quests, Mecânicas & Guias, Luxury Shop, Navegação Global) + 12 C6 reference domains against `database/kaos-atlas.sqlite` and local `D:\KAOS-Research` corpus (`41,033` resources).
2. **KAOS Full Localization Standard:** Validate immediate language switching and reload persistence across `pt-BR`, `en-US`, `ru-RU`, and `es-ES`. Confirm `0` Cyrillic bleed in `pt`/`en`/`es` (`scripts/audit-i18n-coverage.mjs`) and report any untranslated dynamic strings honestly without silent fallback masking.
3. **KAOS Contextual Article Icons Standard:** Every Mechanics & Guides article (`129/129`) uses verified local C6 item/skill icons directly linked to its title and content (`scripts/build-mechanics-article-icons.mjs` → `src/data/mechanics-article-icons.json`), with `0` generic topic repetition.
4. **KAOS Authentication Standard:** Public access remains 100% open; member modal (`KaosAuthModal.tsx`) offers exclusively **Continuar com Discord** (players) and **Acesso de líder com Google** (backend-validated hierarchy: `Clan Leader`, `CP Leader`, `Membros`). Zero manual signup, zero email/password forms, zero automatic leader elevation via Google OAuth, zero public email exposure.
5. **KAOS Search & Filter Standard:** Changing category clears previous search `query`, preserves applicable `grade`, resets `page=1`, synchronizes URL/API params, restores full context on `Todas`, tests all 9 weapon filters (`Sword`, `2H Sword`, `Dagger`, `Bow`, `Blunt`, `Staff`, `Polearm`, `Dual`, `Fist`), and distinguishes real empty results (`data-state="empty"`) from technical errors (`data-state="error"`).

## 3. Consolidated Visual & Architectural Guardrails (ADR-028 — Non-Negotiable)
- **KAOS Recipe Icon Standard (Supersedes prior right-column rule):** 12 percentage-embedded Recipe PNGs (`public/assets/recipes/recipe_{color}_{100|60}.png`, green `100%`, gold `60%`) rendered **exclusively on the LEFT**, before the equipment icon (`[Recipe 100%] [Recipe 60%] [32×32 Icon] [Name / Readable Classification]`), with zero external `%` text badges and zero Recipes duplicated in the right column. The right column is named **`Obtenção`** (`Acquisition` / `Добыча` / `Obtención`) and displays exclusively equipment acquisition.
- **KAOS Visual Filter Standard & KAOS Calculator UI/UX Standard:** Zero redundant secondary intro banners below Hero Headers (enforced on Luxury Shop and globally); shared `VisualCategoryFilterStrip` across Encyclopedia C6 and Luxury Shop; Luxury Shop crystal calculator organized in 4 symmetric horizontal cards (`Crystal B`, `Crystal C`, `Crystal D`, `Comparação de Mercado`) with 48px original icons, localStorage persistence, and 0 invented prices.
- **KAOS Armor Sets & Boss Jewelry Standard:** Official module title **`Armor Sets C6 & Boss Jewelry`** (preserving `/sets` without duplicate routes); 4th contextual category `Boss Jewelry` (8 verified C6 Grand Boss jewels, 0 invented set bonuses); piece names never hidden/clipped when recipes are absent; bonuses always below pieces.
- **KAOS Unified Item Standard & KAOS Equipment Classification & Sorting Standard:** Single canonical item source (`Heaven's Divider` base `#6372` synced across Encyclopedia & SA); human-readable localized classification below item names (`formatEquipmentSubtitle`, 0 raw codes like `BIGSWORD`/`BIGBLUNT`/`DUALFIST`/`POLE`/`FULLARMOR`/`CHEST`/`LEGS`); `Hero` and `Interlude` visual toggles OFF by default; `Shadow` equipment always at the very end of the category (before pagination); Classic equipment always before Alternative variants inside each Grade (`S → A → B → C → D → NG`); `(Sealed X, X)` grouped into one logical row prioritizing Sealed + Ancient Adena (`#5575`) unseal cost.
- **KAOS Acquisition Standard & KAOS Contextual Tools Integration Standard:** All 870 recipes audited (`src/data/recipe-acquisition-c6.json`) separating recipe vs product acquisition and `100%` vs `60%` (`Drop`, `Spoil`, clickable `Quest` badges such as `#617 Gather the Flames` / `#619 Relics of the Old Empire`, `Comércio`, `Trocas`, or explicit `Indisponível C6` / `Origem não identificada`); `Ferramentas` column (`ContextualToolsCell`) renders `Workshop` and/or `Smart Farm` strictly when real entity relationships exist.
- **KAOS Class Tree & Skills Standard:** Complete 89-class Interlude C6 Class Tree (`ClassTreeFourBlocks`) organized in 4 simultaneous Race Blocks (`Human`, `Elf`, `Dark Elf`, `Orc & Dwarf`) visible on `1920×1080` with 0 horizontal scroll, opening the full individual Profession Catalog (`ClassDetailView`).
- **Grade, Crystallization & Shots:** 6 Expertise-crest Grade icons (`public/assets/grades/grade-{ng,d,c,b,a,s}.png`, `NG` with two separate squares `[N][G]`), Crystallization (`1458–1462`, `0` NG invalid crystals), and Weapon Shots (`ShotConsumptionCell`).

## 4. Executable Audit Commands
```powershell
Set-Location "D:\Projetos\KAOS-Atlas"
node scripts/build-mechanics-article-icons.mjs
node scripts/audit-i18n-coverage.mjs
node scripts/kaos-full-audit.mjs
npm run engine:build
npm run validate:data
npm run audit:independence
npm test
npm run test:server
npm run build
npm run test:e2e
```

## 5. Completion Criteria
- `0` SQLite integrity/FK errors, `0` duplicate item/NPC/recipe IDs, `0` invalid NG crystals or SA Soul Crystal IDs.
- `0` Playwright E2E failures across all configured browsers, themes (Dark/Light), languages (PT/EN/RU/ES), and viewports (Desktop/Tablet/Mobile).
- Updated checkpoint (`data-engine/reports/kaos-full-audit-checkpoint.json`), audit reports (`data-engine/reports/kaos-full-audit-report.{json,md}`, `i18n-coverage-audit.json`), Obsidian governance notes, and verified post-gate backup ZIP with SHA-256 + isolated SQLite integrity test.
- **ADR-029 Visual Hierarchy & Semantic Color Verification:** Always run `tests/e2e/visual-hierarchy-semantic-v29.spec.ts` to validate Special Abilities vertical `rowSpan` + semantic Red/Green/Blue columns, Quests single 2-column Hero + 10 semantic Category Cards, Luxury Shop semantic financial columns + grouping + uncompressed side panel, 4 locales, 4 viewports (`1920`, `1440`, `768`, `390`), and `0` Axe violations in both Dark and Light themes.
