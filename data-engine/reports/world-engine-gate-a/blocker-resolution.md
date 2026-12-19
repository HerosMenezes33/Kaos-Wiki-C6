# KAOS World Engine C6 — Resolução do Bloqueio Técnico

**Data:** 2026-12-17 | **Frontend editado nesta etapa:** Não (`0` arquivos em `src/`).

---

## 1. Diagnóstico Direto dos 5 Pontos Investigados

### 1.1 Ferramentas UE2 / UModel vs. Pacotes Locais do Cliente C6
- **Status:** **BLOCKED** para extração/reconstrução de mapas inteiros `.unr`.
- **Evidência real:**
  - **UE Viewer / UModel (`gildor2/UEViewer`, MIT):** suporta apenas visualização/exportação de **ativos individuais** (`StaticMesh`, `SkeletalMesh`, `Texture`) com `-game=l2`. Conforme documentação oficial do próprio autor (`gildor.org`), **UModel não carrega nem exporta mapas completos `.unr`** (terreno `TerrainInfo` customizado da NCSoft, BSP, posicionamento de atores e zonas).
  - Todos os `810` pacotes do cliente C6 local possuem cabeçalho proprietário `Lineage2Ver111`/`121` (e `l2.ini`/`user.ini` com `Lineage2Ver413`). Como é proibido contornar criptografia ou redistribuir níveis/modelos proprietários do jogo, **não há ferramenta open-source legítima que transforme o cliente C6 local em mapas 3D distribuíveis na Wiki**.

### 1.2 Integração Oficial com `Explore Aden` (L2Tools)
- **Auditado ao vivo em `https://l2tools.org/developers` e `https://l2tools.org/openapi.json` (`200 OK`):**
  - **L2Tools Public API v1.0.0** (`Access-Control-Allow-Origin: *`, limite `10 req/s`) expõe **apenas 5 endpoints públicos read-only**:
    1. `/api/v1/{chronicle}/npcs`
    2. `/api/v1/{chronicle}/npcs/{npcId}`
    3. `/api/v1/{chronicle}/npcs/{npcId}/drops`
    4. `/api/v1/{chronicle}/tools/soul-crystal`
    5. `/api/v1/{chronicle}/tools/xp`
  - **NÃO existe API pública, SDK ou contrato oficial de geometria 3D/mapas.**
  - `https://l2tools.org/npc-media/interlude/world-explorer.html?npc=30458` retorna `200 OK` sem `X-Frame-Options` nem `CSP frame-ancestors`, porém incorporar via `<iframe>` viola `AGENTS.md` (Regra 3 — proibição de iframes/hotlinks externos) e a proibição de reproduzir interface proprietária sem licença.
  - **Integração 100% legítima disponível hoje:** abertura externa explícita (`target="_blank" rel="noopener noreferrer"`) via deep-link oficial:
    - Por NPC: `https://l2tools.org/npc-media/interlude/world-explorer.html?npc=<npcId>`
    - Por posição: `https://l2tools.org/npc-media/interlude/world-explorer.html?position=<X/100>,<Z/100+1.8>,<Y/100>&rotation=0,0`

### 1.3 Recursos Legítimos para o Motor Próprio da KAOS
1. **Dados factuais de localização (`kaos-public-c6.sqlite`):** `l2_npcs`, `l2_spawns`, `monster_spawns`, `l2_hunting_zones`, `teleportPlanner.ts` (coordenadas XYZ originais `l2api-acis-interlude`, 100% locais e offline).
2. **Camada 2D georreferenciada:** `ADEN_C6_CALIBRATION` (`1812×2620`, round-trip `0.00e+00`) com preservação obrigatória de `Z` e `floorId` para interiores/dungeons verticais.
3. **Camada Terrain própria:** relevo topográfico ortográfico real com a mesma projeção `1:1` do alvo (sem perspectiva falsa).
4. **Camada 3D própria (honesta):** renderização WebGL própria (Three.js r187 MIT) de relevo/marcadores/rotas ou estado explícito de indisponibilidade quando não houver geometria 3D autorizada — **removendo** os ativos de cidades proprietárias `/assets/world-3d/` e tiles não licenciados da iteração anterior.
5. **Explorador externo oficial:** botão explícito `Explorar Aden (L2Tools) ↗` via `openExternal()`, deixando claro que abre serviço externo.

### 1.4 Divergência Real Encontrada na Quest Piloto `#363 Sorrowful Sound of Flute`
- Em `src/data/quests-reconciled.json`, a Quest `#363` (`sorrowful-sound-of-flute`) possui `startCoords` apenas para **Nanarin** (`17025, 146070, -3074`), enquanto `involvedNpcs` (`Poitan #30458`, `Barbado #30959`, etc.) e as etapas `2–4` estão com `coords: null` — apesar de `kaos-public-c6.sqlite` (`l2_spawns`) já conter as coordenadas exatas de **Nanarin (`17025, 146070, -3074`)** e **Poitan (`19737, 143122, -3028`)**.
- **Correção arquitetural para o Prompt 2:** o `MapProvider.locate(entityId)` deve resolver coordenadas diretamente de `l2_spawns` (SQLite/catálogo unificado) como fallback automático quando o JSON da quest omitir `coords`, garantindo sincronização exata `Nanarin → Poitan` entre `2D`, `Terrain` e link externo.
