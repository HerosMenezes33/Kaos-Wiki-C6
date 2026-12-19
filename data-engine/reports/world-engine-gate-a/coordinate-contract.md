# KAOS World Engine — Gate A: Coordinate Contract & External Explorer Audit

**Data:** 2026-12-17 | **Crônica:** Lineage II Interlude C6 | **Fonte primária de coordenadas:** `database/kaos-public-c6.sqlite` (`l2_npcs` + `l2_spawns`, origem `l2api-acis-interlude`) + `src/data/map-catalog.json`.

---

## 1. Contratos Canônicos Propostos (Prompt 2 — Estado Compartilhado)

Nenhum componente da Wiki deve reimplementar projeção ou usar pixels fixos para marcadores. Todos os consumidores passarão a operar sobre estes contratos canônicos:

```ts
export interface Coordinate3D {
  x: number
  y: number
  z: number
  system: 'l2-interlude-world' | 'three-meters-y-up'
  unit: 'unreal-units' | 'meters'
  origin: 'world-zero' | 'tile-local'
  source: string
  chronicle: 'interlude-c6'
}

export interface MapTarget {
  entityId: string
  entityType: 'npc' | 'monster' | 'raid-boss' | 'grand-boss' | 'quest-step' | 'teleport' | 'farm-spot' | 'city' | 'dungeon'
  name: string
  coords: Coordinate3D | null
  confidence: 'verified' | 'estimated' | 'missing'
  source: string
  floorId?: string | null
}

export interface MapState {
  mode: '2d' | 'terrain' | '3d'
  target: MapTarget | null
  zoom: number
  camera: { yaw: number; pitch: number; distance: number; panX: number; panY: number }
  filters: Record<string, boolean>
  selectedRoute: string | null
  floor: string | null
}

export interface RegionManifest {
  regionId: string
  layer: '2d-world' | '2d-dungeon-floor' | 'terrain-relief' | '3d-authorized'
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ?: number; maxZ?: number }
  version: string
  license: string
  sha256: string
  assetUrls: string[]
}

export interface MapProvider {
  capabilities: { supports2D: boolean; supportsTerrain: boolean; supports3D: boolean; supportsExternalLink: boolean }
  locate(entityId: string, entityType: MapTarget['entityType']): Promise<MapTarget | null>
  project(coords: Coordinate3D, layer?: RegionManifest['layer']): { u: number; v: number; pxX: number; pxY: number }
  unproject(u: number, v: number, zFallback?: number): Coordinate3D
  loadRegion(regionId: string, signal?: AbortSignal): Promise<RegionManifest | null>
  dispose(): void
  openExternal(target: MapTarget): { url: string; provider: string; disclaimer: string } | null
}
```

---

## 2. Calibração Afim 2D Canônica (`aden-interlude-c6`)

Extraída de `src/data/map-catalog.json`:
- **Bounds mundiais:** `minWorldX = -131072`, `maxWorldX = 229376` (`spanX = 360448`); `minWorldY = -262144`, `maxWorldY = 262144` (`spanY = 524288`).
- **Resolução da carta base:** `1812 × 2620 px` (`198,92` unidades L2/px em X; `200,11` unidades L2/px em Y).
- **Fórmulas:**
  - `u = (x - minWorldX) / (maxWorldX - minWorldX)` → `pxX = u * 1812`
  - `v = (y - minWorldY) / (maxWorldY - minWorldY)` → `pxY = v * 2620`
  - **Inversa (`unproject`):** `x = minWorldX + u * spanX`, `y = minWorldY + v * spanY`.
- **Tolerância definida pela resolução da camada:** `<= 0,5 px` (`~100` unidades L2) em projeção 2D e `<= 1e-6` unidades L2 em round-trip aritmético (`float64`).

---

## 3. Verificação em 15 Pontos de Controle C6 (Incluindo Nanarin, Poitan, Interiores e Pisos Verticais)

Todos os 15 pontos abaixo foram consultados em `database/kaos-public-c6.sqlite` (`l2_npcs` + `l2_spawns`, fonte `l2api-acis-interlude`):

| Entidade (ID) | Tipo / Região / Piso | X | Y | Z | Projeção 2D (`pxX, pxY`) | Erro Round-Trip | Hipótese Câmera Externa `(X/100, Z/100+1.8, Y/100)` |
|---|---|---:|---:|---:|---|---:|---|
| **Nanarin** (`#30956`) | NPC · Dion (Quest #363) | `17025` | `146070` | `-3074` | `(744.5, 2039.9)` | `0.00e+00` | `(170.25, -28.94, 1460.70)` — **coincide exato com L2Tools** |
| **Poitan** (`#30458`) | NPC · Dion (Quest #363) | `19737` | `143122` | `-3028` | `(758.1, 2025.2)` | `0.00e+00` | `(197.37, -28.48, 1431.22)` — **coincide exato com L2Tools** |
| **Darin** (`#30048`) | NPC · Talking Island (Quest #1) | `-84436` | `242793` | `-3729` | `(234.4, 2523.3)` | `0.00e+00` | `(-844.36, -35.49, 2427.93)` |
| **Gatekeeper Roxxy** (`#30006`) | NPC · Talking Island | `-84108` | `244604` | `-3729` | `(236.1, 2532.3)` | `0.00e+00` | `(-841.08, -35.49, 2446.04)` |
| **Priest Dominic** (`#31350`) | NPC · Rune Temple (Interior elevado) | `35416` | `-48076` | `899` | `(836.9, 1069.8)` | `0.00e+00` | `(354.16, 10.79, -480.76)` |
| **Gatekeeper Clarissa** (`#30080`) | NPC · Giran Castle Town | `83396` | `147904` | `-3404` | `(1078.1, 2049.1)` | `0.00e+00` | `(833.96, -32.24, 1479.04)` |
| **Gatekeeper Mirabel** (`#30146`) | NPC · Elven Village | `46926` | `51511` | `-2977` | `(894.8, 1567.4)` | `0.00e+00` | `(469.26, -27.97, 515.11)` |
| **Gatekeeper Bella** (`#30256`) | NPC · Town of Gludio | `-12736` | `122816` | `-3114` | `(594.9, 1923.7)` | `0.00e+00` | `(-127.36, -29.34, 1228.16)` |
| **Gatekeeper Tamil** (`#30576`) | NPC · Orc Village | `-45264` | `-112512` | `-235` | `(431.4, 747.7)` | `0.00e+00` | `(-452.64, -0.55, -1125.12)` |
| **Gatekeeper Wirphy** (`#30540`) | NPC · Dwarven Village | `115072` | `-178176` | `-906` | `(1237.4, 419.6)` | `0.00e+00` | `(1150.72, -7.26, -1781.76)` |
| **Gatekeeper Elisa** (`#30848`) | NPC · Town of Aden | `146737` | `25807` | `-2013` | `(1396.6, 1439.0)` | `0.00e+00` | `(1467.37, -18.33, 258.07)` |
| **Gatekeeper Tatiana** (`#31275`) | NPC · Goddard Castle Town | `147966` | `-55228` | `-2728` | `(1402.7, 1034.0)` | `0.00e+00` | `(1479.66, -25.48, -552.28)` |
| **Death Lord Hallate** (`#25220`) | Raid Boss · **Tower of Insolence 3F** | `113551` | `17083` | `-2120` | `(1229.7, 1395.4)` | `0.00e+00` | `(1135.51, -19.40, 170.83)` |
| **Kernon** (`#25054`) | Raid Boss · **Tower of Insolence 8F** | `113432` | `16403` | `3960` | `(1229.1, 1392.0)` | `0.00e+00` | `(1134.32, 41.40, 164.03)` |
| **Baium** (`#29020`) | Grand Boss · **Tower of Insolence 14F** | `115762` | `17116` | `10077` | `(1240.9, 1395.5)` | `0.00e+00` | `(1157.62, 102.57, 171.16)` |

---

## 4. Separação Obrigatória: Posição do Alvo vs. Offset de Câmera Externa

1. **Posição canônica do alvo em metros (`targetMeters`):** `(X / 100, Z / 100, Y / 100)` — representa os pés/origem real do NPC ou Boss no mundo C6.
2. **Offset de câmera do serviço externo (`+1.8 m` em Y):** observado nos dois pares externos (`Nanarin`: `-30.74 + 1.8 = -28.94`; `Poitan`: `-30.28 + 1.8 = -28.48`). Corresponde à altura aproximada de câmera/olhos (`eyeHeight = 1.8 m`). **Não deve ser gravado como coordenada do alvo** nem presumido como universal para interiores de pé-direito baixo ou pisos verticais (ex.: Rune Temple `Z=+899`, ToI 3F/8F/14F).
3. **Preservação de `Z` em dungeons multi-piso:** Hallate (`Z=-2120`), Kernon (`Z=+3960`) e Baium (`Z=+10077`) ocupam quase o mesmo `(pxX, pxY)` em 2D (`~1230, 1395`). Logo, o contrato **proíbe colapsar `Z`** e exige `floorId` opcional quando o submapa de andar existir.

---

## 5. Contrato Público L2Tools (Link Oficial / Integração Externa)

- **Documentação oficial:** `https://l2tools.org/developers` (API pública versionada read-only + MCP em `https://l2tools.org/api/mcp`).
- **Links externos públicos observados:**
  - Por ID de NPC: `https://l2tools.org/npc-media/interlude/world-explorer.html?npc=<npcId>`
  - Por posição de câmera: `https://l2tools.org/npc-media/interlude/world-explorer.html?position=<X/100>,<Z/100+1.8>,<Y/100>&rotation=0,0`
- **Regra de conformidade:** abrir exclusivamente como **link externo explícito** (`target="_blank" rel="noopener noreferrer"`) com indicação clara de que se trata do explorador externo de referência — nunca apresentar como renderer local nem copiar código/interface proprietária.
