/**
 * KAOS World Engine — Canonical Map & Coordinate Contracts (Prompt 2 / Gate A Approved)
 * Shared single source of truth across Quests, World Map, Encyclopedia, Raids, Dungeons, Teleports & Smart Farm.
 * No component may re-implement coordinate projection or collapse Z altitude on vertical dungeons.
 */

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

export type MapEntityType =
  | 'npc'
  | 'monster'
  | 'raid-boss'
  | 'grand-boss'
  | 'quest-step'
  | 'teleport'
  | 'farm-spot'
  | 'city'
  | 'dungeon'

export interface MapTarget {
  entityId: string
  entityType: MapEntityType
  name: string
  coords: Coordinate3D | null
  confidence: 'verified' | 'estimated' | 'missing'
  source: string
  floorId?: string | null
}

export type CanonicalMapMode = '2d' | 'terrain' | '3d'

export interface MapCameraState {
  yaw: number
  pitch: number
  distance: number
  panX: number
  panY: number
}

export interface MapState {
  mode: CanonicalMapMode
  target: MapTarget | null
  zoom: number
  camera: MapCameraState
  filters: Record<string, boolean>
  selectedRoute: string | null
  floor: string | null
}

export interface RegionManifest {
  regionId: string
  layer: '2d-world' | '2d-dungeon-floor' | 'terrain-relief' | '3d-topographic'
  bounds: {
    minX: number
    maxX: number
    minY: number
    maxY: number
    minZ?: number
    maxZ?: number
  }
  version: string
  license: string
  sha256?: string
  assetUrls: string[]
}

export interface ExternalExplorerLink {
  url: string
  provider: 'l2tools-explore-aden'
  mode: 'npc' | 'position'
  /** Explicitly separates target ground coordinates (meters) from external camera eye-height offset */
  targetMeters: { x: number; y: number; z: number }
  cameraMeters: { x: number; y: number; z: number }
  disclaimer: string
}

export interface MapProviderCapabilities {
  supports2D: boolean
  supportsTerrain: boolean
  supports3D: boolean
  supportsExternalLink: boolean
}

export interface MapProvider {
  readonly capabilities: MapProviderCapabilities
  locate(entityId: string, entityType: MapEntityType): MapTarget | null
  project(coords: Coordinate3D, layer?: RegionManifest['layer']): { u: number; v: number; pxX: number; pxY: number }
  unproject(u: number, v: number, zFallback?: number, source?: string): Coordinate3D
  loadRegion(regionId: string, signal?: AbortSignal): Promise<RegionManifest | null>
  dispose(): void
  openExternal(target: MapTarget): ExternalExplorerLink | null
}
