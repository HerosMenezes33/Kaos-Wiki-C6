/**
 * KAOS World & GPS Navigation Engine — Core Contracts
 * Interlude C6 deterministic routing, terrain heightmaps, animation & Video Engine export.
 */

export interface WorldPoint3D {
  x: number
  y: number
  z: number
}

export type NavMode =
  | 'roads'
  | 'shortest'
  | 'fastest'
  | 'cheapest'
  | 'walk-only'
  | 'walk-gk'
  | 'walk-gk-soe'

export type NavSegmentType = 'walk' | 'teleport' | 'soe' | 'unverified'

export type NavPrecision =
  | 'verified-geodata'
  | 'town-connector'
  | 'gatekeeper-c6'
  | 'soe-c6'
  | 'unverified-gap'

export type UserPositionSource = 'manual' | 'simulated' | 'live'

export type MapViewMode = '2d' | 'terrain' | '3d'

export interface NavWaypoint {
  id: string
  label: string
  worldX: number
  worldY: number
  worldZ?: number
  kind?:
    | 'origin'
    | 'destination'
    | 'stop'
    | 'quest-step'
    | 'npc'
    | 'gatekeeper'
    | 'town'
    | 'monster'
    | 'boss'
    | 'dungeon'
  entitySlug?: string
  npcId?: number
  npcTitle?: string
  stepOrders?: number[]
  completed?: boolean
  locationName?: string
  precision?: 'exact' | 'approximate' | 'unknown'
}

export interface NavSegment {
  id: string
  index: number
  type: NavSegmentType
  label: string
  from: WorldPoint3D
  to: WorldPoint3D
  points: WorldPoint3D[]
  distanceUnits: number
  durationSeconds: number
  costAdena: number
  gatekeeperName?: string
  gatekeeperFrom?: string
  gatekeeperTo?: string
  soeTownName?: string
  precision: NavPrecision
  warning?: string
  waypointFromIndex: number
  waypointToIndex: number
  completed?: boolean
}

export interface NavOptions {
  mode: NavMode
  /** Character run speed in L2 world units / second (typical Interlude C6 unbuffed ~130, buffed ~175) */
  speedUnitsPerSec: number
  playerLevel: number
  allowTeleport: boolean
  allowSoe: boolean
  costMultiplier: number
  disabledEdgeIds?: string[]
  userPositionSource?: UserPositionSource
}

export const DEFAULT_NAV_OPTIONS: NavOptions = {
  mode: 'roads',
  speedUnitsPerSec: 155,
  playerLevel: 40,
  allowTeleport: true,
  allowSoe: true,
  costMultiplier: 1,
  disabledEdgeIds: [],
  userPositionSource: 'manual',
}

export interface NavRouteResult {
  id: string
  mode: NavMode
  found: boolean
  reachable: boolean
  hasUnverifiedSegments: boolean
  segments: NavSegment[]
  waypoints: NavWaypoint[]
  totalDistanceUnits: number
  totalWalkDistanceUnits: number
  totalDurationSeconds: number
  totalCostAdena: number
  gatekeeperHops: number
  soeUses: number
  precisionSummary: 'verified' | 'partial-unverified' | 'unreachable'
  warnings: string[]
  computeTimeMs: number
  graphStats: {
    network: 'roads' | 'shortest'
    vertices: number
    edges: number
    geodataSource: string
  }
}

export interface NavModeComparison {
  mode: NavMode
  found: boolean
  reachable: boolean
  totalDistanceUnits: number
  totalWalkDistanceUnits: number
  totalDurationSeconds: number
  totalCostAdena: number
  gatekeeperHops: number
  soeUses: number
  hasUnverifiedSegments: boolean
}

export interface DecodedNavTown {
  index: number
  name: string
  worldX: number
  worldY: number
  worldZ: number
}

export interface DecodedNavGraph {
  format: 'KAOSNV01'
  mode: 'roads' | 'shortest'
  chronicle: string
  geodataSource: string
  vertexCount: number
  edgeCount: number
  /** Flat Float32Array [x0,y0,z0, x1,y1,z1, ...] */
  coords: Float32Array
  /** CSR adjacency offsets of length vertexCount + 1 */
  adjOffset: Int32Array
  /** CSR neighbor vertex indices */
  adjTo: Int32Array
  /** CSR edge 2D lengths */
  adjDist: Float32Array
  /** Connected landmass component ID per vertex */
  componentId: Int32Array
  /** 18 canonical C6 towns */
  towns: DecodedNavTown[]
  bounds: {
    minX: number
    maxX: number
    minY: number
    maxY: number
    minZ: number
    maxZ: number
  }
  /** Spatial bucket index for O(1) nearest-vertex lookup (cell = 4096 units) */
  spatialGrid: Map<string, number[]>
  spatialCellSize: number
}

export interface DecodedTerrainTile {
  key: string
  /** Origin in world units (x, y) */
  originX: number
  originY: number
  tileSizeWorld: number
  /** 33x33 Int16 elevation grid (row-major) */
  heights: Int16Array
  minZ: number
  maxZ: number
  hasWater: boolean
  waterLevel: number | null
}

export interface DecodedTerrainOverview {
  version: number
  chronicle: string
  tileSizeWorld: number
  tileCount: number
  bounds: {
    minX: number
    maxX: number
    minY: number
    maxY: number
    minZ: number
    maxZ: number
  }
  tiles: DecodedTerrainTile[]
  tileByGrid: Map<string, DecodedTerrainTile>
}

export interface VideoEngineRouteContract {
  schemaVersion: '1.0.0'
  contract: 'kaos-video-engine-route-v1'
  exportedAt: string
  chronicle: 'Interlude C6'
  routeId: string
  title: string
  mode: NavMode
  summary: {
    totalDistanceUnits: number
    totalWalkDistanceUnits: number
    totalDurationSeconds: number
    totalCostAdena: number
    gatekeeperHops: number
    soeUses: number
    precisionSummary: NavRouteResult['precisionSummary']
  }
  boundsWorld: {
    minX: number
    maxX: number
    minY: number
    maxY: number
    minZ: number
    maxZ: number
  }
  waypoints: Array<{
    index: number
    id: string
    label: string
    kind: string
    world: WorldPoint3D
    mapPct: { x: number; y: number }
    stepOrders?: number[]
  }>
  segments: Array<{
    index: number
    type: NavSegmentType
    label: string
    precision: NavPrecision
    distanceUnits: number
    durationSeconds: number
    costAdena: number
    gatekeeperName?: string
    soeTownName?: string
    pointsWorld: WorldPoint3D[]
    pointsMapPct: Array<{ x: number; y: number }>
  }>
  cameraKeyframes: Array<{
    timeSec: number
    progress01: number
    focusWorld: WorldPoint3D
    focusMapPct: { x: number; y: number }
    recommendedZoom: number
    event?: string
  }>
}
