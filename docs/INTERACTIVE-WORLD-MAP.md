# KAOS Map Engine — Mapas, Localizações e Georreferenciamento C6

#map-engine #kaos-atlas #interlude-c6 #georreferenciamento #pmfun

> **Decisão Arquitetural:** [[DECISIONS#ADR-009 — KAOS Map Engine, Auditoria PMfun Interlude C6 e Georreferenciamento Afim|ADR-009]] · **Fontes:** [[DATA-SOURCES]] · **Evidências Visuais:** [[Referencias Visuais]] · **Canvas:** [[KAOS-Atlas-Architecture.canvas]]

## 1. Auditoria Integral do PMfun (`/list/map`)
- **Fonte prioritária de mapas:** `https://lineage.pmfun.com/list/map` (`robots.txt: Allow: /`, copyright `© 2006-2026 PMfun.com`).
- **Extrator reproduzível:** `data-engine/extractors/pmfun-maps.mjs` (`npm run engine:maps:offline` → `data-engine/reports/pmfun-maps-audit.json` + `src/data/map-catalog.json`).
- **Cobertura auditada (117 mapas em 6 seções):**
  - **93 mapas compatíveis com Interlude C6:** World Interlude/Elmore (4), Towns (24), Catacomb/Necropolis (14), Dungeons (28), Tower of Insolence 1F–14F (15), Clan Halls (8).
  - **18 mapas pós-C6 excluídos da seleção ativa:** CT1 (3), CT2 (4), Gracia draft/Star Stones (2), Cleft, Gludio Airship Harbor, Kserth Union Base, Pailaka Map, Kamael Village, Hellbound, Normil Cave, Normil Garden e Seed of Destruction.
  - **6 mapas históricos pré-C6 (C3/C4/C5):** sinalizados separadamente.
- **Direitos comerciais e política API First:** nenhum hotlink externo é carregado em runtime (`CSP img-src 'self' data:`) e nenhum mapa genérico ou gerado por IA é usado. O motor renderiza o mapa local calibrado `/assets/maps/aden-interlude.jpg` com camadas vetoriais e preserva as URLs e o status `commercial-review-required` como metadados de proveniência auditável.

## 2. Sistema de Coordenadas e Calibração Afim
- **Transformação verificada (`src/lib/mapEngine.ts`):**
  - `worldX ∈ [-131072, +229376]` (`span = 360448`, `RMSE = 7.37 × 10⁻⁷`)
  - `worldY ∈ [-262144, +262144]` (`span = 524288`, `RMSE = 5.82 × 10⁻⁷`)
  - Container com `aspect-ratio: 1812 / 2620` garantindo alinhamento pixel-a-pixel com `/assets/maps/aden-interlude.jpg` e escala inversa `--map-zoom` nos marcadores/rótulos.
- **Honestidade de precisão:** todo marcador distingue explicitamente `Localização exata`, `Região aproximada` e `Localização desconhecida` — nunca inventa coordenadas.
- **Geodata SQLite consolidada:** 19 regiões, 209 hunting zones em limites, 38 monstros calibrados do Crafter, 120 Raid Bosses, 60 Gatekeepers, 90 NPCs iniciadores de Quests, 9 Castelos, 8 distritos de Clan Halls e 6 dungeons multi-andar (Tower of Insolence 1F–14F, Cruma Tower 1–3, Forge of the Gods, Monastery of Silence 1–3, Pagan Temple 1–2, Dwarf Dungeon 1–2).

## 3. Motor Centralizado (`KaosInteractiveMap.tsx`) & 18 Camadas
- **Controles:** Zoom (`100%`–`400%`), Pan (mouse e setas de teclado), Reset, Tela Cheia, agrupamento espacial automático (`clusterMarkers`), pesquisa, filtro de nível, tooltips, painel contextual, favoritos (`kaos-atlas:map-favorites:v1`) e rotas personalizadas com polilinha SVG (`kaos-atlas:map-route:v1`).
- **18 Camadas Independentes com RBAC:**
  - **Públicas (15):** Monstros, Raid Bosses, NPCs, Gatekeepers, Quests, Drop, Spoil, Materiais, Receitas, Cidades, Dungeons, Catacumbas, Necrópoles, Castelos, Clan Halls.
  - **Privadas com gate RBAC (3 — ocultas para visitantes):** Objetivos pessoais, Atividades da CP, Estratégias privadas do Clan.
- **Internacionalização (4 idiomas):** nomes das camadas, rótulos de precisão e camada independente de rótulos das 19 regiões sobre o mapa em `pt-BR`, `en-US`, `ru-RU` e `es-ES` sem alterar a imagem original.
- **Integração global:** reutilizado em `/map` (`WorldAtlas.tsx`), `/farm` (`SmartFarmVisual.tsx`), `/workspace` (`InteractiveWorkspace.tsx` — janela F3) e links diretos em `MonsterAtlas.tsx` e `QuestAtlas.tsx`, preservando 100% o Recipes Crafter V3 (`/side` e `/`, zero-scroll `1920×1080`).

## 4. Administração (`MapManager.tsx` em `/admin`)
- Aba **Map Manager** no Admin Control Center: inventário filtrável dos 117 mapas PMfun, cadastro de novos mapas/andares, cadastro de marcadores georreferenciados, calibração de limites `minWorldX/maxWorldX/minWorldY/maxWorldY` com testador ao vivo (`World → Mapa %`), governança das 18 camadas e fluxo **Rascunho → Prévia → Publicar → Reverter**.

Relacionados: [[ARCHITECTURE]] · [[DATA-SOURCES]] · [[ASSETS-AUDIT]] · [[DECISIONS]] · [[HANDOFF]]
