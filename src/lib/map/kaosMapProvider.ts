/**
 * KAOS Official MapProvider Implementation (Interlude C6)
 * - Exact affine 2D projection & inverse (round-trip error <= 1e-6 L2 units)
 * - Preserves Z altitude and infers vertical floorId for multi-floor C6 dungeons (ToI, Cruma, Rune Temple)
 * - Builds validated official external links to L2Tools Explore Aden (?npc= / ?position=),
 *   strictly separating target ground position (X/100, Z/100, Y/100) from external camera eye-height offset (+1.8 m).
 */
import { ADEN_C6_CALIBRATION } from '../mapEngine'
import type {
  Coordinate3D,
  ExternalExplorerLink,
  MapEntityType,
  MapProvider,
  MapTarget,
  RegionManifest,
} from './worldEngineContracts'

const EXTERNAL_CAMERA_EYE_OFFSET_METERS = 1.8
const L2TOOLS_EXPLORE_BASE = 'https://l2tools.org/npc-media/interlude/world-explorer.html'

export const KAOS_REGION_MANIFESTS: Record<string, RegionManifest> = {
  'aden-2d-world': {
    regionId: 'aden-2d-world',
    layer: '2d-world',
    bounds: {
      minX: ADEN_C6_CALIBRATION.minWorldX,
      maxX: ADEN_C6_CALIBRATION.maxWorldX,
      minY: ADEN_C6_CALIBRATION.minWorldY,
      maxY: ADEN_C6_CALIBRATION.maxWorldY,
    },
    version: 'interlude-c6-v1',
    license: 'KAOS Local C6 Cartography',
    assetUrls: [ADEN_C6_CALIBRATION.localAsset],
  },
  'aden-terrain-relief': {
    regionId: 'aden-terrain-relief',
    layer: 'terrain-relief',
    bounds: {
      minX: ADEN_C6_CALIBRATION.minWorldX,
      maxX: ADEN_C6_CALIBRATION.maxWorldX,
      minY: ADEN_C6_CALIBRATION.minWorldY,
      maxY: ADEN_C6_CALIBRATION.maxWorldY,
      minZ: -6000,
      maxZ: 12000,
    },
    version: 'interlude-c6-heightmap-156',
    license: 'KAOS C6 Heightmap Relief',
    assetUrls: ['/assets/navigation/interlude-terrain-overview.json.gz'],
  },
  'aden-3d-topographic': {
    regionId: 'aden-3d-topographic',
    layer: '3d-topographic',
    bounds: {
      minX: ADEN_C6_CALIBRATION.minWorldX,
      maxX: ADEN_C6_CALIBRATION.maxWorldX,
      minY: ADEN_C6_CALIBRATION.minWorldY,
      maxY: ADEN_C6_CALIBRATION.maxWorldY,
      minZ: -6000,
      maxZ: 12000,
    },
    version: 'kaos-3d-topo-v1',
    license: 'KAOS Three.js MIT Topographic Engine (no proprietary game meshes)',
    assetUrls: ['/assets/navigation/interlude-terrain-overview.json.gz'],
  },
}

/**
 * Infers vertical floor identifier for known multi-floor C6 dungeons without ever collapsing Z.
 */
export function inferVerticalFloorId(coords: Pick<Coordinate3D, 'x' | 'y' | 'z'>): string | null {
  const { x, y, z } = coords
  // Tower of Insolence (approx X: 110000..120000, Y: 12000..22000)
  if (x >= 110000 && x <= 120000 && y >= 12000 && y <= 22000) {
    if (z >= 9000) return 'toi-14f-baium'
    if (z >= 7000) return 'toi-11f-13f'
    if (z >= 3200) return 'toi-8f-10f'
    if (z >= 1000) return 'toi-5f-7f'
    if (z >= -2600) return 'toi-3f-4f'
    return 'toi-1f-2f'
  }
  // Cruma Tower (approx X: 14000..21000, Y: 110000..118000)
  if (x >= 14000 && x <= 21000 && y >= 110000 && y <= 118000) {
    if (z <= -11000) return 'cruma-3f'
    if (z <= -8000) return 'cruma-2f'
    return 'cruma-1f'
  }
  // Rune Temple elevated interior (approx X: 33000..40000, Y: -51000..-45000, Z > 0)
  if (x >= 33000 && x <= 40000 && y >= -51000 && y <= -45000 && z > 0) {
    return 'rune-temple-upper'
  }
  return null
}

export function createCoordinate3D(
  x: number,
  y: number,
  z: number,
  source = 'kaos-public-c6.sqlite',
): Coordinate3D {
  return {
    x,
    y,
    z,
    system: 'l2-interlude-world',
    unit: 'unreal-units',
    origin: 'world-zero',
    source,
    chronicle: 'interlude-c6',
  }
}

export class KaosMapProvider implements MapProvider {
  readonly capabilities = {
    supports2D: true,
    supportsTerrain: true,
    supports3D: true,
    supportsExternalLink: true,
  } as const

  private registry = new Map<string, MapTarget>()

  registerTargets(targets: MapTarget[]): void {
    for (const t of targets) {
      this.registry.set(`${t.entityType}:${t.entityId}`, t)
    }
  }

  locate(entityId: string, entityType: MapEntityType): MapTarget | null {
    return this.registry.get(`${entityType}:${entityId}`) ?? null
  }

  project(coords: Coordinate3D): { u: number; v: number; pxX: number; pxY: number } {
    const spanX = ADEN_C6_CALIBRATION.maxWorldX - ADEN_C6_CALIBRATION.minWorldX
    const spanY = ADEN_C6_CALIBRATION.maxWorldY - ADEN_C6_CALIBRATION.minWorldY
    const u = (coords.x - ADEN_C6_CALIBRATION.minWorldX) / spanX
    const v = (coords.y - ADEN_C6_CALIBRATION.minWorldY) / spanY
    return {
      u,
      v,
      pxX: u * ADEN_C6_CALIBRATION.imageWidth,
      pxY: v * ADEN_C6_CALIBRATION.imageHeight,
    }
  }

  unproject(u: number, v: number, zFallback = -3400, source = 'unproject'): Coordinate3D {
    const spanX = ADEN_C6_CALIBRATION.maxWorldX - ADEN_C6_CALIBRATION.minWorldX
    const spanY = ADEN_C6_CALIBRATION.maxWorldY - ADEN_C6_CALIBRATION.minWorldY
    return createCoordinate3D(
      ADEN_C6_CALIBRATION.minWorldX + u * spanX,
      ADEN_C6_CALIBRATION.minWorldY + v * spanY,
      zFallback,
      source,
    )
  }

  async loadRegion(regionId: string, signal?: AbortSignal): Promise<RegionManifest | null> {
    if (signal?.aborted) return null
    return KAOS_REGION_MANIFESTS[regionId] ?? null
  }

  openExternal(target: MapTarget): ExternalExplorerLink | null {
    if (!target.coords) return null
    const { x, y, z } = target.coords
    const targetMeters = {
      x: Number((x / 100).toFixed(2)),
      y: Number((z / 100).toFixed(2)),
      z: Number((y / 100).toFixed(2)),
    }
    const cameraMeters = {
      x: targetMeters.x,
      y: Number((z / 100 + EXTERNAL_CAMERA_EYE_OFFSET_METERS).toFixed(2)),
      z: targetMeters.z,
    }

    const numericNpcId = /^\d+$/.test(target.entityId) && target.entityType === 'npc' ? target.entityId : null
    const posStr = `${cameraMeters.x.toFixed(2)},${cameraMeters.y.toFixed(2)},${cameraMeters.z.toFixed(2)}`
    const url = numericNpcId
      ? `${L2TOOLS_EXPLORE_BASE}?npc=${numericNpcId}`
      : `${L2TOOLS_EXPLORE_BASE}?position=${posStr}&rotation=0,0`

    return {
      url,
      provider: 'l2tools-explore-aden',
      mode: numericNpcId ? 'npc' : 'position',
      targetMeters,
      cameraMeters,
      disclaimer:
        'Abre o explorador externo oficial L2Tools Explore Aden em nova aba (serviço de terceiros; não é renderizado localmente pela KAOS Wiki).',
    }
  }

  dispose(): void {
    this.registry.clear()
  }
}

export const kaosMapProvider = new KaosMapProvider()
