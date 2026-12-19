# KAOS Location Backdrop System (ADR-043)

**Padrão definitivo:** Uma única biblioteca centralizada de cenários (`locationCatalog.ts`), um único componente visual reutilizável (`LocationBackdrop`) e um único padrão global de localidades para toda a KAOS Wiki (Lineage II Interlude C6).

---

## 1. Arquitetura Implementada

- **Script de catálogo & otimização:** `scripts/build-location-backdrop-catalog.py`
- **Catálogo unificado (Single Source of Truth):** `src/data/location-backdrop-catalog.json`
- **Resolver canônico multilíngue (PT/EN/RU/ES):** `src/lib/locationCatalog.ts`
- **Componente visual reutilizável global:** `src/components/visual/LocationBackdrop.tsx` (reexportado em `src/components/visual/KaosVisualKit.tsx`)
- **Design Tokens centralizados:** `src/site-chrome.css` (`--kaos-loc-row-start`, `--kaos-loc-row-opacity`, `--kaos-loc-step-opacity`, `--kaos-loc-card-opacity`, `--kaos-loc-hero-opacity`, `--kaos-loc-mask-*`)
- **Assets otimizados (sem duplicação física):** `public/assets/locations/c6/<id>.webp` (`1280×576 WEBP`, proporção 20:9 idêntica ao original `1600×720`)

---

## 2. Origem & Auditoria do Acervo

- **Banco auditado:** `D:\KAOS-Research\L2Tools\database\research.sqlite`
- **Arquivos originais preservados (somente leitura):** `D:\KAOS-Research\L2Tools\raw\`
- **Imagens originais encontradas:** `37` cenários panorâmicos reais do Lineage II Interlude C6 (`1600×720 WEBP`):
  - `28` em `/images/transfer-guide-scenery/th-v3/`
  - `9` em `/images/quest-scenery/interlude-v1/`
- **Imagens validadas:** `37/37` (100% íntegras, sem distorção, sem IA generativa, sem marca-d'água).
- **Localidades associadas diretamente nos dados da Wiki:** `21` localidades únicas (`560` referências em quests, etapas, regiões, dungeons e teleports), mais cobertura por coordenadas estritas para NPCs, monstros e bosses.
- **Referência técnica CSS do L2Tools:** `mask-image: linear-gradient(90deg, ...)` + `object-fit: cover` com foco curado por localidade e opacidade adaptada para Dark e Light.

---

## 3. Regras Permanentes de Aplicação

1. **Listagem de Quests (`/quests`):** O cenário começa na coluna `Localização` e se estende continuamente até `Progresso` (`variant="table-row"`), com respiro vertical (`inset: 4px 0 4px`) e separador de 2px para evitar fusão visual entre linhas adjacentes.
2. **Etapas das Quests (`/quests/:slug`):** Cada etapa resolve sua própria localidade (`variant="step-card"`), permitindo múltiplos cenários distintos em quests multi-região (validado em `#213 Trial of the Seeker` com 5 localidades distintas).
3. **Expansão Global:** Mesmo `<LocationBackdrop />` aplicado em:
   - Quests (`src/modules/quests/QuestAtlas.tsx`)
   - NPCs, Monstros, Raid Bosses e Grand Bosses (`EntityDetailModal.tsx`, `MonsterAtlas.tsx`, `RaidBossCenter.tsx`, `UnifiedEncyclopedia.tsx`)
   - Dungeons e Cidades (`KaosInteractiveMap.tsx`)
   - Teleports — Origem, Destino e saltos (`PlannersHub.tsx`)
   - Smart Farm (`SmartFarmVisual.tsx`)
4. **Localidades sem imagem verificada:** Permanecem com fundo neutro da interface (nunca substituir por outra cidade ou arte genérica).

---

## 4. Localidades Pendentes (Fila no Research Engine)

- **Total pendente:** `42` localidades (`17` de alta prioridade).
- **Registro integrado ao Research Engine existente (sem engine paralela e preservando todo o progresso anterior):**
  - Manifesto: `D:\KAOS-Research\L2Tools\manifests\pending-location-scenery-queue.json`
  - SQLite `meta`: chave `pending_location_scenery_queue` em `D:\KAOS-Research\L2Tools\database\research.sqlite`
- **Principais pendentes (prioridade alta):** `Town of Goddard`, `Town of Aden`, `Hot Springs`, `Rune Township`, `Imperial Tomb`, `Wall of Argos`, `Tower of Insolence`, `Heine`, `Ketra Orc Outpost`, `Primeval Isle`, `Town of Schuttgart`, `Four Sepulchers`, `Dragon Valley`, `Elven Ruins`, `Swamp of Screams`, `Varka Silenos Outpost`, `Forest of the Dead`.

---

## 5. Validação & Screenshots

- **Build (`dist/` + `dist-admin/`):** Passou com 0 erros.
- **Testes unitários (`npm test`):** `31/31` suítes · `138/138` testes aprovados (inclui `LocationBackdrop.test.tsx` e `KaosVisualComponents.test.tsx`).
- **Auditoria ao vivo (`http://localhost:4173`):** 0 erros de console, 0 assets quebrados, 4 idiomas invariantes (`pt-BR`, `en-US`, `ru-RU`, `es-ES`), Dark & Light validados e mobile `390×844` validado.
- **Screenshots de validação:** `Referencias/location-backdrop-2026-12-17/` no Obsidian KAOS.
