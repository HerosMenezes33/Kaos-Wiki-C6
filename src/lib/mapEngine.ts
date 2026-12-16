import mapCatalogJson from '../data/map-catalog.json'
import { allMonsters, platformBundle } from '../services/platformData'
import type { AuthSession } from './authRbac'
import { loadCompanionState } from './companionStorage'
import type { LocaleCode } from './i18n'
import { loadSmartCraftState } from './smartCraftEngine'

export type LocationPrecision = 'exact' | 'approximate' | 'unknown'

export type MapLayerId =
  | 'monsters'
  | 'raid-bosses'
  | 'npcs'
  | 'gatekeepers'
  | 'quests'
  | 'drop'
  | 'spoil'
  | 'materials'
  | 'recipes'
  | 'cities'
  | 'dungeons'
  | 'catacombs'
  | 'necropolises'
  | 'castles'
  | 'clan-halls'
  | 'personal-goals'
  | 'cp-activities'
  | 'clan-strategies'

export type LayerPrivacy = 'public' | 'private' | 'cp' | 'clan'

export interface MapLayerDef {
  id: MapLayerId
  color: string
  symbol: string
  privacy: LayerPrivacy
  group: 'entities' | 'economy' | 'world' | 'private'
  labels: Record<LocaleCode, string>
}

export interface AffineCalibration {
  id: string
  minWorldX: number
  maxWorldX: number
  minWorldY: number
  maxWorldY: number
  imageWidth: number
  imageHeight: number
  localAsset: string
  rmseMapX: number
  rmseMapY: number
}

export interface MapMarker {
  id: string
  canonicalNpcId?: number
  entitySlug?: string
  entityType: 'monster' | 'raid-boss' | 'npc' | 'gatekeeper' | 'quest' | 'city' | 'dungeon' | 'catacomb' | 'necropolis' | 'castle' | 'clan-hall' | 'goal' | 'cp' | 'clan' | 'custom'
  name: string
  subtitle: string
  level?: number
  layers: MapLayerId[]
  worldX: number | null
  worldY: number | null
  worldZ?: number | null
  mapX: number | null
  mapY: number | null
  precision: LocationPrecision
  source: string
  routeTo?: string
  dropSummary?: string[]
  spoilSummary?: string[]
  recipeKeys?: string[]
  floorGroupId?: string
  floorLabel?: string
  privacy: LayerPrivacy
}

export interface MapCluster {
  id: string
  isCluster: boolean
  mapX: number
  mapY: number
  count: number
  primaryLayer: MapLayerId
  color: string
  markers: MapMarker[]
}

export interface PmfunMapCatalogItem {
  id: string
  section: string
  name: string
  filename: string
  format: string
  sizeKb: number
  highRes: boolean
  sourceUrl: string
  chronicleStatus: 'interlude-c6' | 'pre-c6-historical' | 'excluded-post-c6'
  compatibleC6: boolean
  commercialRightsStatus: string
  localAssetStatus: string
  floorGroupId: string | null
  floorLabel: string | null
}

export interface MultiFloorDungeon {
  id: string
  name: string
  section: string
  entrance?: {
    worldX: number
    worldY: number
    mapX: number
    mapY: number
    precision: LocationPrecision
  }
  floors: Array<{
    mapId: string
    label: string
    order: number
    sourceUrl: string
    sizeKb: number
    commercialRightsStatus: string
  }>
}

export interface MapRegionItem {
  id: string
  regionId: number
  slug: string
  name: string
  labels: Record<LocaleCode, string>
  worldX: number | null
  worldY: number | null
  mapX: number | null
  mapY: number | null
  precision: LocationPrecision
}

export interface MapCatalogData {
  version: string
  generatedAt: string
  calibration: AffineCalibration
  auditSummary: {
    pmfunTotal: number
    pmfunInterludeC6: number
    pmfunExcludedPostC6: number
    pmfunPreC6: number
    commercialRightsPolicy: string
  }
  pmfunCatalog: PmfunMapCatalogItem[]
  multiFloorDungeons: MultiFloorDungeon[]
  regions: MapRegionItem[]
  zones: Array<{
    id: string
    zoneId: number
    slug: string
    name: string
    layer: 'cities' | 'dungeons' | 'catacombs' | 'necropolises' | 'castles'
    minLevel: number
    worldX: number
    worldY: number
    worldZ: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
  gatekeepers: Array<{
    id: string
    npcId: number
    slug: string
    name: string
    title: string
    worldX: number
    worldY: number
    worldZ: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
  raidBosses: Array<{
    id: string
    npcId: number
    slug: string
    name: string
    level: number
    hp: number
    worldX: number
    worldY: number
    worldZ: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
  questStarters: Array<{
    id: string
    entityId: number
    slug: string
    name: string
    npcName: string
    level: number
    worldX: number
    worldY: number
    worldZ: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
  castles: Array<{
    id: string
    name: string
    worldX: number
    worldY: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
  clanHalls: Array<{
    id: string
    name: string
    citySlug: string
    worldX: number
    worldY: number
    mapX: number
    mapY: number
    precision: LocationPrecision
    source: string
  }>
}

export const mapCatalog = mapCatalogJson as unknown as MapCatalogData

export const ADEN_C6_CALIBRATION: AffineCalibration = mapCatalog.calibration

export const ALL_MAP_LAYERS: MapLayerDef[] = [
  {
    id: 'monsters',
    color: '#e09f3e',
    symbol: '⚔',
    privacy: 'public',
    group: 'entities',
    labels: { 'pt-BR': 'Monstros', 'en-US': 'Monsters', 'ru-RU': 'Монстры', 'es-ES': 'Monstruos' },
  },
  {
    id: 'raid-bosses',
    color: '#ff7b9c',
    symbol: '☠',
    privacy: 'public',
    group: 'entities',
    labels: { 'pt-BR': 'Raid Bosses', 'en-US': 'Raid Bosses', 'ru-RU': 'Рейд-боссы', 'es-ES': 'Raid Bosses' },
  },
  {
    id: 'npcs',
    color: '#56cfe1',
    symbol: '◆',
    privacy: 'public',
    group: 'entities',
    labels: { 'pt-BR': 'NPCs', 'en-US': 'NPCs', 'ru-RU': 'NPC', 'es-ES': 'NPCs' },
  },
  {
    id: 'gatekeepers',
    color: '#48bfe3',
    symbol: '✦',
    privacy: 'public',
    group: 'entities',
    labels: { 'pt-BR': 'Gatekeepers', 'en-US': 'Gatekeepers', 'ru-RU': 'Хранители врат', 'es-ES': 'Gatekeepers' },
  },
  {
    id: 'quests',
    color: '#ffd166',
    symbol: '!',
    privacy: 'public',
    group: 'entities',
    labels: { 'pt-BR': 'Quests', 'en-US': 'Quests', 'ru-RU': 'Квесты', 'es-ES': 'Misiones' },
  },
  {
    id: 'drop',
    color: '#06d6a0',
    symbol: '●',
    privacy: 'public',
    group: 'economy',
    labels: { 'pt-BR': 'Drop', 'en-US': 'Drop', 'ru-RU': 'Дроп', 'es-ES': 'Drop' },
  },
  {
    id: 'spoil',
    color: '#e2a9b5',
    symbol: '◈',
    privacy: 'public',
    group: 'economy',
    labels: { 'pt-BR': 'Spoil', 'en-US': 'Spoil', 'ru-RU': 'Спойл', 'es-ES': 'Spoil' },
  },
  {
    id: 'materials',
    color: '#90be6d',
    symbol: '▲',
    privacy: 'public',
    group: 'economy',
    labels: { 'pt-BR': 'Materiais', 'en-US': 'Materials', 'ru-RU': 'Материалы', 'es-ES': 'Materiales' },
  },
  {
    id: 'recipes',
    color: '#f4a261',
    symbol: '📜',
    privacy: 'public',
    group: 'economy',
    labels: { 'pt-BR': 'Receitas', 'en-US': 'Recipes', 'ru-RU': 'Рецепты', 'es-ES': 'Recetas' },
  },
  {
    id: 'cities',
    color: '#e9c46a',
    symbol: '⌂',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Cidades', 'en-US': 'Towns', 'ru-RU': 'Города', 'es-ES': 'Ciudades' },
  },
  {
    id: 'dungeons',
    color: '#c792ff',
    symbol: '▼',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Dungeons', 'en-US': 'Dungeons', 'ru-RU': 'Подземелья', 'es-ES': 'Mazmorras' },
  },
  {
    id: 'catacombs',
    color: '#c77dff',
    symbol: '❖',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Catacumbas', 'en-US': 'Catacombs', 'ru-RU': 'Катакомбы', 'es-ES': 'Catacumbas' },
  },
  {
    id: 'necropolises',
    color: '#d896ff',
    symbol: '✙',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Necrópoles', 'en-US': 'Necropolises', 'ru-RU': 'Некрополи', 'es-ES': 'Necrópolis' },
  },
  {
    id: 'castles',
    color: '#ff758f',
    symbol: '♜',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Castelos', 'en-US': 'Castles', 'ru-RU': 'Замки', 'es-ES': 'Castillos' },
  },
  {
    id: 'clan-halls',
    color: '#f8961e',
    symbol: '⚑',
    privacy: 'public',
    group: 'world',
    labels: { 'pt-BR': 'Clan Halls', 'en-US': 'Clan Halls', 'ru-RU': 'Клан-холлы', 'es-ES': 'Clan Halls' },
  },
  {
    id: 'personal-goals',
    color: '#6ee7c0',
    symbol: '★',
    privacy: 'private',
    group: 'private',
    labels: { 'pt-BR': 'Objetivos pessoais', 'en-US': 'Personal Goals', 'ru-RU': 'Личные цели', 'es-ES': 'Objetivos personales' },
  },
  {
    id: 'cp-activities',
    color: '#8ecae6',
    symbol: '◎',
    privacy: 'cp',
    group: 'private',
    labels: { 'pt-BR': 'Atividades da CP', 'en-US': 'CP Activities', 'ru-RU': 'Активности КП', 'es-ES': 'Actividades de CP' },
  },
  {
    id: 'clan-strategies',
    color: '#ff85c0',
    symbol: '♛',
    privacy: 'clan',
    group: 'private',
    labels: { 'pt-BR': 'Estratégias privadas do Clan', 'en-US': 'Private Clan Strategies', 'ru-RU': 'Стратегии клана', 'es-ES': 'Estrategias del Clan' },
  },
]

export const LAYER_BY_ID: Record<MapLayerId, MapLayerDef> = Object.fromEntries(
  ALL_MAP_LAYERS.map((l) => [l.id, l]),
) as Record<MapLayerId, MapLayerDef>

export const PRECISION_LABELS: Record<LocationPrecision, Record<LocaleCode, string>> = {
  exact: {
    'pt-BR': 'Localização exata',
    'en-US': 'Exact location',
    'ru-RU': 'Точная локация',
    'es-ES': 'Ubicación exacta',
  },
  approximate: {
    'pt-BR': 'Região aproximada',
    'en-US': 'Approximate region',
    'ru-RU': 'Примерный регион',
    'es-ES': 'Región aproximada',
  },
  unknown: {
    'pt-BR': 'Localização desconhecida',
    'en-US': 'Unknown location',
    'ru-RU': 'Локация неизвестна',
    'es-ES': 'Ubicación desconocida',
  },
}

/**
 * Exact affine coordinate transform: Lineage II Interlude world (X, Y) -> normalized map [0..1]
 */
export function worldToMapPercent(
  worldX: number,
  worldY: number,
  calibration: AffineCalibration = ADEN_C6_CALIBRATION,
): { mapX: number; mapY: number; inBounds: boolean } {
  const spanX = calibration.maxWorldX - calibration.minWorldX
  const spanY = calibration.maxWorldY - calibration.minWorldY
  if (spanX === 0 || spanY === 0) return { mapX: 0.5, mapY: 0.5, inBounds: false }
  const rawX = (worldX - calibration.minWorldX) / spanX
  const rawY = (worldY - calibration.minWorldY) / spanY
  const inBounds = rawX >= 0 && rawX <= 1 && rawY >= 0 && rawY <= 1
  return {
    mapX: Math.max(0, Math.min(1, rawX)),
    mapY: Math.max(0, Math.min(1, rawY)),
    inBounds,
  }
}

/**
 * Inverse affine transform: normalized map [0..1] -> Lineage II Interlude world (X, Y)
 */
export function mapPercentToWorld(
  mapX: number,
  mapY: number,
  calibration: AffineCalibration = ADEN_C6_CALIBRATION,
): { worldX: number; worldY: number } {
  const worldX = Math.round(calibration.minWorldX + mapX * (calibration.maxWorldX - calibration.minWorldX))
  const worldY = Math.round(calibration.minWorldY + mapY * (calibration.maxWorldY - calibration.minWorldY))
  return { worldX, worldY }
}

/**
 * Check if a user session has permission to view a layer based on RBAC privacy rules.
 */
export function canAccessLayer(layerId: MapLayerId, session?: AuthSession): boolean {
  const def = LAYER_BY_ID[layerId]
  if (!def || def.privacy === 'public') return true
  if (!session?.authenticated) return false
  if (def.privacy === 'private') return true
  if (def.privacy === 'cp') return session.role === 'member' || session.role === 'cp-leader' || session.role === 'clan-leader' || session.role === 'admin'
  if (def.privacy === 'clan') return session.role === 'clan-leader' || session.role === 'admin' || Boolean(session.clanId)
  return false
}

export function getAccessibleLayers(session?: AuthSession): MapLayerDef[] {
  return ALL_MAP_LAYERS.filter((l) => canAccessLayer(l.id, session))
}

/**
 * Spatial clustering of markers on normalized [0..1] map coordinates.
 * At low zoom (1x), markers within baseRadiusPct are grouped; at high zoom (>= 2.8x), clusters split cleanly.
 */
export function clusterMarkers(markers: MapMarker[], zoom: number, baseRadius = 0.036): MapCluster[] {
  const valid = markers.filter((m) => m.mapX !== null && m.mapY !== null)
  const radius = zoom >= 2.8 ? 0 : baseRadius / Math.max(1, zoom * 1.15)
  const visited = new Set<number>()
  const clusters: MapCluster[] = []

  for (let i = 0; i < valid.length; i++) {
    if (visited.has(i)) continue
    visited.add(i)
    const seed = valid[i]
    const group: MapMarker[] = [seed]

    if (radius > 0) {
      for (let j = i + 1; j < valid.length; j++) {
        if (visited.has(j)) continue
        const candidate = valid[j]
        const dx = (seed.mapX ?? 0) - (candidate.mapX ?? 0)
        const dy = (seed.mapY ?? 0) - (candidate.mapY ?? 0)
        if (Math.hypot(dx, dy) <= radius) {
          visited.add(j)
          group.push(candidate)
        }
      }
    }

    const avgX = group.reduce((acc, m) => acc + (m.mapX ?? 0), 0) / group.length
    const avgY = group.reduce((acc, m) => acc + (m.mapY ?? 0), 0) / group.length
    const primaryLayer = group[0].layers[0] ?? 'monsters'
    const color = LAYER_BY_ID[primaryLayer]?.color ?? '#e09f3e'

    clusters.push({
      id: group.length === 1 ? group[0].id : `cluster-${group[0].id}-${group.length}`,
      isCluster: group.length > 1,
      mapX: avgX,
      mapY: avgY,
      count: group.length,
      primaryLayer,
      color,
      markers: group,
    })
  }

  return clusters
}

// ============================================================
// ADMIN MAP MANAGER STORE (Draft / Preview / Publish / Revert)
// ============================================================
const MAP_MANAGER_KEY = 'kaos-atlas:map-manager:v1'

export interface ManagedCustomMap {
  id: string
  name: string
  section: 'World' | 'Town' | 'Dungeon' | 'Catacomb / Necropolis' | 'Tower of Insolence' | 'Clan Halls'
  regionSlug: string
  floorsCount: number
  sourceLabel: string
  commercialRightsStatus: 'authorized-local' | 'commercial-review-required' | 'external-reference'
  calibration: AffineCalibration
  enabled: boolean
  updatedAt: string
}

export interface ManagedCustomMarker {
  id: string
  name: string
  subtitle: string
  layer: MapLayerId
  worldX: number
  worldY: number
  precision: LocationPrecision
  enabled: boolean
}

export interface MapManagerSnapshot {
  version: number
  publishedAt: string
  calibration: AffineCalibration
  customMaps: ManagedCustomMap[]
  customMarkers: ManagedCustomMarker[]
  disabledLayers: MapLayerId[]
}

export interface MapManagerState {
  published: MapManagerSnapshot
  draft: MapManagerSnapshot
  history: MapManagerSnapshot[]
}

function createDefaultSnapshot(): MapManagerSnapshot {
  return {
    version: 1,
    publishedAt: mapCatalog.generatedAt,
    calibration: { ...ADEN_C6_CALIBRATION },
    customMaps: [],
    customMarkers: [],
    disabledLayers: [],
  }
}

export function loadMapManagerState(): MapManagerState {
  const def = createDefaultSnapshot()
  try {
    const raw = window.localStorage.getItem(MAP_MANAGER_KEY)
    if (!raw) return { published: def, draft: { ...def }, history: [] }
    const parsed = JSON.parse(raw) as Partial<MapManagerState>
    if (!parsed.published || !parsed.draft) return { published: def, draft: { ...def }, history: [] }
    return {
      published: parsed.published,
      draft: parsed.draft,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    }
  } catch {
    return { published: def, draft: { ...def }, history: [] }
  }
}

export function saveMapManagerState(state: MapManagerState): void {
  try {
    window.localStorage.setItem(MAP_MANAGER_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota errors
  }
}

export function publishMapManagerDraft(state: MapManagerState): MapManagerState {
  const nextPublished: MapManagerSnapshot = {
    ...state.draft,
    version: state.published.version + 1,
    publishedAt: new Date().toISOString(),
  }
  const next: MapManagerState = {
    published: nextPublished,
    draft: { ...nextPublished },
    history: [state.published, ...state.history].slice(0, 10),
  }
  saveMapManagerState(next)
  return next
}

export function revertMapManagerSnapshot(state: MapManagerState): MapManagerState {
  if (state.history.length === 0) return state
  const [previous, ...rest] = state.history
  const next: MapManagerState = {
    published: previous,
    draft: { ...previous },
    history: rest,
  }
  saveMapManagerState(next)
  return next
}

/**
 * Assemble all verified map markers across all 18 layers using current calibration & RBAC session.
 */
export function buildUnifiedMapMarkers(options: {
  session?: AuthSession
  calibration?: AffineCalibration
  customMarkers?: ManagedCustomMarker[]
} = {}): MapMarker[] {
  const cal = options.calibration ?? ADEN_C6_CALIBRATION
  const session = options.session
  const markers: MapMarker[] = []

  // 1. Calibrated Crafter & Platform Monsters (with Drop / Spoil / Materials / Recipes layers!)
  for (const m of allMonsters) {
    const centroid = platformBundle.spawnCentroids[String(m.id)]
    const pt = centroid ? worldToMapPercent(centroid.worldX, centroid.worldY, cal) : null
    const layers: MapLayerId[] = ['monsters']
    if (m.profile.drop.length > 0) layers.push('drop')
    if (m.profile.spoil.length > 0) layers.push('spoil')
    if (m.recipes.some((r) => r.category === 'Materiais')) layers.push('materials')
    if (m.recipes.length > 0) layers.push('recipes')

    markers.push({
      id: `mob-${m.id}`,
      canonicalNpcId: m.id,
      entitySlug: m.slug,
      entityType: 'monster',
      name: m.profile.name,
      subtitle: `Nv. ${m.profile.level} · ${m.recipes.length} recipe(s) · ${m.profile.spoil.length} spoil · ${m.profile.drop.length} drop`,
      level: m.profile.level,
      layers,
      worldX: centroid?.worldX ?? null,
      worldY: centroid?.worldY ?? null,
      mapX: pt ? pt.mapX : null,
      mapY: pt ? pt.mapY : null,
      precision: centroid ? 'exact' : 'unknown',
      source: 'kaos-calibrated-spawns',
      routeTo: `/monsters/${m.slug}`,
      dropSummary: m.profile.drop.slice(0, 4).map((d) => `${d.item} (${d.chance})`),
      spoilSummary: m.profile.spoil.slice(0, 4).map((s) => `${s.item} (${s.chance})`),
      recipeKeys: m.recipes.map((r) => r.key),
      privacy: 'public',
    })
  }

  // 2. Raid Bosses (verified SQLite spawns)
  for (const rb of mapCatalog.raidBosses) {
    const pt = worldToMapPercent(rb.worldX, rb.worldY, cal)
    markers.push({
      id: rb.id,
      canonicalNpcId: rb.npcId,
      entitySlug: rb.slug,
      entityType: 'raid-boss',
      name: rb.name,
      subtitle: `Raid Boss Nv. ${rb.level} · HP ${rb.hp.toLocaleString('pt-BR')}`,
      level: rb.level,
      layers: ['raid-bosses'],
      worldX: rb.worldX,
      worldY: rb.worldY,
      worldZ: rb.worldZ,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: rb.precision,
      source: rb.source,
      routeTo: `/monsters/${rb.npcId}`,
      privacy: 'public',
    })
  }

  // 3. Gatekeepers & NPCs
  for (const gk of mapCatalog.gatekeepers) {
    const pt = worldToMapPercent(gk.worldX, gk.worldY, cal)
    markers.push({
      id: gk.id,
      canonicalNpcId: gk.npcId,
      entitySlug: gk.slug,
      entityType: 'gatekeeper',
      name: gk.name,
      subtitle: `${gk.title} · Teleporte Interlude C6`,
      layers: ['gatekeepers', 'npcs'],
      worldX: gk.worldX,
      worldY: gk.worldY,
      worldZ: gk.worldZ,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: gk.precision,
      source: gk.source,
      privacy: 'public',
    })
  }

  // 4. Quest Starters (verified NPC spawns)
  for (const q of mapCatalog.questStarters) {
    const pt = worldToMapPercent(q.worldX, q.worldY, cal)
    markers.push({
      id: q.id,
      entitySlug: q.slug,
      entityType: 'quest',
      name: q.name,
      subtitle: `NPC inicial: ${q.npcName}${q.level ? ` · Nv. ${q.level}+` : ''}`,
      level: q.level,
      layers: ['quests', 'npcs'],
      worldX: q.worldX,
      worldY: q.worldY,
      worldZ: q.worldZ,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: q.precision,
      source: q.source,
      routeTo: '/quests',
      privacy: 'public',
    })
  }

  // 5. Cities (from 19 Interlude regions)
  for (const reg of mapCatalog.regions) {
    if (reg.worldX === null || reg.worldY === null) continue
    const pt = worldToMapPercent(reg.worldX, reg.worldY, cal)
    markers.push({
      id: `city-${reg.slug}`,
      entitySlug: reg.slug,
      entityType: 'city',
      name: reg.name,
      subtitle: `Região / Cidade Interlude C6`,
      layers: ['cities'],
      worldX: reg.worldX,
      worldY: reg.worldY,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: reg.precision,
      source: 'l2api-acis-interlude',
      privacy: 'public',
    })
  }

  // 6. Dungeons, Catacombs, Necropolises (from 209 SQLite hunting zones)
  for (const z of mapCatalog.zones) {
    if (z.layer === 'cities' || z.layer === 'castles') continue
    const pt = worldToMapPercent(z.worldX, z.worldY, cal)
    const entityType =
      z.layer === 'catacombs' ? 'catacomb' : z.layer === 'necropolises' ? 'necropolis' : 'dungeon'
    markers.push({
      id: z.id,
      entitySlug: z.slug,
      entityType,
      name: z.name,
      subtitle: `${z.layer === 'catacombs' ? 'Catacumba' : z.layer === 'necropolises' ? 'Necrópole' : 'Zona / Dungeon'}${z.minLevel ? ` · Nv. ${z.minLevel}+` : ''}`,
      level: z.minLevel || undefined,
      layers: [z.layer],
      worldX: z.worldX,
      worldY: z.worldY,
      worldZ: z.worldZ,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: z.precision,
      source: z.source,
      privacy: 'public',
    })
  }

  // 7. Castles & Clan Halls
  for (const c of mapCatalog.castles) {
    const pt = worldToMapPercent(c.worldX, c.worldY, cal)
    markers.push({
      id: c.id,
      entitySlug: c.id,
      entityType: 'castle',
      name: c.name,
      subtitle: 'Castelo · Siege Interlude C6',
      layers: ['castles'],
      worldX: c.worldX,
      worldY: c.worldY,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: c.precision,
      source: c.source,
      privacy: 'public',
    })
  }

  for (const ch of mapCatalog.clanHalls) {
    const pt = worldToMapPercent(ch.worldX, ch.worldY, cal)
    markers.push({
      id: ch.id,
      entitySlug: ch.id,
      entityType: 'clan-hall',
      name: ch.name,
      subtitle: 'Distrito de Clan Halls · Interlude C6',
      layers: ['clan-halls'],
      worldX: ch.worldX,
      worldY: ch.worldY,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: ch.precision,
      source: ch.source,
      privacy: 'public',
    })
  }

  // 8. Private Layers (RBAC Gated! Strictly omitted for unauthenticated visitors)
  if (canAccessLayer('personal-goals', session)) {
    const craft = loadSmartCraftState()
    const activeGoals = craft.projects.filter((p) => p.status === 'ativo')
    activeGoals.forEach((goal, idx) => {
      const targetMob = allMonsters[idx % allMonsters.length]
      const centroid = targetMob ? platformBundle.spawnCentroids[String(targetMob.id)] : undefined
      const pt = centroid ? worldToMapPercent(centroid.worldX, centroid.worldY, cal) : null
      markers.push({
        id: `goal-${goal.id}`,
        entityType: 'goal',
        name: `Objetivo: ${goal.targetName}`,
        subtitle: `Smart Craft pessoal · Alvo sugerido: ${targetMob?.profile.name ?? 'A definir'}`,
        layers: ['personal-goals'],
        worldX: centroid?.worldX ?? null,
        worldY: centroid?.worldY ?? null,
        mapX: pt ? pt.mapX : null,
        mapY: pt ? pt.mapY : null,
        precision: centroid ? 'approximate' : 'unknown',
        source: 'kaos-player-goals',
        routeTo: '/companion',
        privacy: 'private',
      })
    })
  }

  if (canAccessLayer('cp-activities', session)) {
    const comp = loadCompanionState()
    const cpRaids = (comp.raidBosses ?? []).filter((rb) => rb.priorityForCp).slice(0, 6)
    cpRaids.forEach((rb) => {
      const matchedZone = mapCatalog.zones.find((z) =>
        rb.location.toLowerCase().includes(z.name.toLowerCase()) ||
        z.name.toLowerCase().includes(rb.location.toLowerCase().split(' ')[0]),
      )
      const pt = matchedZone ? worldToMapPercent(matchedZone.worldX, matchedZone.worldY, cal) : null
      markers.push({
        id: `cp-${rb.id}`,
        entityType: 'cp',
        name: `CP Raid: ${rb.bossName} (Nv.${rb.level})`,
        subtitle: `${rb.location} · Status: ${rb.status} · Janela ${rb.respawnWindowHours}`,
        level: rb.level,
        layers: ['cp-activities'],
        worldX: matchedZone?.worldX ?? null,
        worldY: matchedZone?.worldY ?? null,
        mapX: pt ? pt.mapX : null,
        mapY: pt ? pt.mapY : null,
        precision: pt ? 'approximate' : 'unknown',
        source: 'kaos-cp-planner',
        routeTo: '/companion',
        privacy: 'cp',
      })
    })
  }

  if (canAccessLayer('clan-strategies', session)) {
    // Clan strategic points anchored to Aden & Giran Siege Castles (verified C6 Castle coords)
    const adenCastle = mapCatalog.castles.find((c) => c.id === 'castle-aden')
    if (adenCastle) {
      const pt = worldToMapPercent(adenCastle.worldX, adenCastle.worldY, cal)
      markers.push({
        id: 'clan-strat-aden',
        entityType: 'clan',
        name: 'Estratégia Clan: Cerco Aden Castle',
        subtitle: 'Camada privada do Clan · Ponto de reagrupamento tático',
        layers: ['clan-strategies'],
        worldX: adenCastle.worldX,
        worldY: adenCastle.worldY,
        mapX: pt.mapX,
        mapY: pt.mapY,
        precision: 'exact',
        source: 'kaos-clan-private',
        routeTo: '/clan',
        privacy: 'clan',
      })
    }
  }

  // 9. Admin Custom Markers
  for (const cm of options.customMarkers ?? []) {
    if (!cm.enabled) continue
    if (!canAccessLayer(cm.layer, session)) continue
    const pt = worldToMapPercent(cm.worldX, cm.worldY, cal)
    markers.push({
      id: cm.id,
      entityType: 'custom',
      name: cm.name,
      subtitle: cm.subtitle,
      layers: [cm.layer],
      worldX: cm.worldX,
      worldY: cm.worldY,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: cm.precision,
      source: 'admin-map-manager',
      privacy: LAYER_BY_ID[cm.layer]?.privacy ?? 'public',
    })
  }

  return markers
}
