# KAOS World Engine — Gate A: Legacy Map Consumers Audit

**Data:** 2026-12-17 | **Repositório:** `D:\Projetos\KAOS-Atlas` (branch `main`) | **Arquivos consumidores identificados em `src/`:** `30` arquivos.

---

## 1. Inventário de Consumidores de Mapa por Domínio da Wiki

| Domínio / Módulo | Componente(s) Principal(is) | Fonte de Coordenadas XYZ | Tipo de Marcador | Escala / Projeção Atual | Divergências & Riscos Identificados |
|---|---|---|---|---|---|
| **Quests (Lista e Detalhe)** | `src/modules/quests/QuestAtlas.tsx`, `src/components/map/ContextualQuestMapPanel.tsx`, `src/components/ContextualMapModal.tsx` | `src/data/quests-reconciled.json` (`startingCoords`, `steps[].coords`, `involvedNpcs[].coords`) | Pins numerados + pill de NPC ativo + rota GPS (`GpsRouteOverlay.tsx`) | `ADEN_C6_CALIBRATION` (`1812×2620`) + `World3DExplorer.tsx` | **Divergência crítica:** `World3DExplorer.tsx` atualmente tenta carregar `/assets/world-3d/` (assets de cidade recuperados do L2Tools), o que viola a diretriz atualizada do Gate A (proibido redistribuir níveis/assets específicos do jogo). Além disso, `QuestJourneyNavigator.tsx` permanece como código morto no repo após remoção do Journey Overview. |
| **Mapa Global (`/map`)** | `src/modules/world/WorldAtlas.tsx`, `src/components/KaosInteractiveMap.tsx` | `src/lib/mapEngine.ts` + `src/data/map-catalog.json` + API `/api/v1/map/*` | Camadas por entidade (`monsters`, `raid-bosses`, `npcs`, `cities`, `dungeons`, `teleports`) | `ADEN_C6_CALIBRATION` (`1812×2620`) | Usa `KaosInteractiveMap` separado de `ContextualQuestMapPanel`, duplicando controles de pan/zoom/terrain/3D em dois componentes distintos. |
| **NPCs e Enciclopédia** | `src/modules/encyclopedia/UnifiedEncyclopedia.tsx`, `src/modules/encyclopedia/EntityDetailModal.tsx` | `database/kaos-public-c6.sqlite` (`l2_spawns` via `/api/encyclopedia`) | Pin único via `ContextualMapModal` | `ADEN_C6_CALIBRATION` (`1812×2620`) | Abre modal genérico; não preserva `floorId` para NPCs em interiores/dungeons (ex.: Rune Temple, Catacombs, ToI). |
| **Monstros & Bestiário** | `src/modules/monsters/MonsterAtlas.tsx`, `src/components/ContextualMapModal.tsx` | `l2_spawns` / `monster_spawns` | Pontos de spawn agrupados via `ContextualMapModal` | `ADEN_C6_CALIBRATION` (`1812×2620`) | Colapsa `Z` na visualização 2D em dungeons verticais (ex.: Cruma Tower, Tower of Insolence). |
| **Raid Bosses & Grand Bosses** | `src/modules/raids/RaidBossCenter.tsx`, `src/components/ContextualMapModal.tsx` | `l2_spawns` + catálogo de bosses (`mapEngine.ts`) | Marcadores `☠` em `ContextualMapModal` | `ADEN_C6_CALIBRATION` (`1812×2620`) | Hallate (3F), Kernon (8F) e Baium (14F) sobrepõem-se no mesmo pixel 2D sem seletor de piso (`floorId`). |
| **Regiões, Cidades & Dungeons** | `src/modules/world/WorldAtlas.tsx`, `src/lib/locationCatalog.ts`, `src/lib/mapEngine.ts` | `src/data/map-catalog.json` + `location-backdrop-catalog.json` | Labels regionais e pontos centrais | `ADEN_C6_CALIBRATION` (`1812×2620`) | Mapas locais de dungeons ainda não estão unificados sob um `RegionManifest` tipado com submapas por piso. |
| **Teleport Planner (`/teleport-cost`)** | `src/modules/tools/PlannersHub.tsx`, `src/lib/teleportPlanner.ts`, `src/components/ContextualMapModal.tsx` | `teleportPlanner.ts` + `interlude-town-connectors` | Origem → Destino + custo Adena | `ADEN_C6_CALIBRATION` (`1812×2620`) | Estado do mapa não compartilha o mesmo `MapState` canônico com `/map` e `/quests`. |
| **Smart Farm (`/farm`)** | `src/modules/farm/SmartFarmVisual.tsx`, `src/components/KaosInteractiveMap.tsx` | `smartFarmEngine.ts` + `l2_hunting_zones` | Pins de zonas de farm no `KaosInteractiveMap` | `ADEN_C6_CALIBRATION` (`1812×2620`) | Consome `KaosInteractiveMap` legado diretamente; falta unificação via `MapProvider`. |
| **Itens, Sets, Luxury, Recipes, SA** | `LuxuryShop.tsx`, `ArmorSetDetailView.tsx`, `WeaponSpecialAbilitiesAtlas.tsx`, `RecipeDetailModal.tsx` | NPCs vendedores / monstros de drop via `ContextualMapModal` | Pin contextual de NPC/mob | `ADEN_C6_CALIBRATION` (`1812×2620`) | Todos delegam para `ContextualMapModal` — fácil migração assim que o `MapProvider` unificado entrar no Prompt 2. |
| **Admin / Workspace** | `src/modules/admin/MapManager.tsx`, `src/modules/workspace/InteractiveWorkspace.tsx` | `mapEngine.ts` | Editor/preview de pins | `ADEN_C6_CALIBRATION` (`1812×2620`) | `MapManager.tsx` usa `worldToMapPercent` diretamente; deve consumir `MapProvider.project/unproject` no Prompt 2. |

---

## 2. Divergências Estruturais a Resolver no Prompt 2 (Após Aprovação do Gate A)

1. **Dois motores de viewport paralelos:** `KaosInteractiveMap.tsx` (usado por `/map`, `/farm`, `ContextualMapModal`) e `ContextualQuestMapPanel.tsx` (usado por `/quests/:slug`) duplicam lógica de pan, zoom, clamp, modo Terrain e modo 3D. No Prompt 2, ambos devem consumir o mesmo `MapState` e `MapProvider`.
2. **Higiene de licenciamento/ativos no 3D e Terrain:** Remover qualquer dependência de assets proprietários/níveis do jogo recuperados de terceiros (`/assets/world-3d/*` e tiles não autorizados), substituindo por:
   - Camadas 2D/relevo de fonte permitida e documentada em `RegionManifest`;
   - 3D próprio baseado em fixtures licenciadas/autorizadas (sem recriar locais específicos do jogo);
   - Link externo explícito (`openExternal()`) para o explorador oficial de referência quando o usuário desejar ver o mundo original.
3. **Preservação de `Z` e `floorId`:** Dungeons verticais (Tower of Insolence, Cruma Tower, Catacombs/Necropolis) devem exibir indicador explícito de andar/altitude `Z` e nunca colapsar múltiplos pisos em um único ponto ambíguo.
4. **Código legado órfão:** `src/components/map/QuestJourneyNavigator.tsx` não é mais renderizado em `QuestAtlas.tsx` e poderá ser removido após aprovação do Prompt 2.
