import { describe, expect, it } from 'vitest'
import { createCoordinate3D, inferVerticalFloorId, KaosMapProvider } from './kaosMapProvider'
import type { MapTarget } from './worldEngineContracts'

const CONTROL_POINTS_C6 = [
  { id: '30956', name: 'Nanarin', x: 17025, y: 146070, z: -3074, expectedFloor: null },
  { id: '30458', name: 'Poitan', x: 19737, y: 143122, z: -3028, expectedFloor: null },
  { id: '30048', name: 'Darin', x: -84436, y: 242793, z: -3729, expectedFloor: null },
  { id: '30006', name: 'Roxxy', x: -84108, y: 244604, z: -3729, expectedFloor: null },
  { id: '31350', name: 'Dominic', x: 35416, y: -48076, z: 899, expectedFloor: 'rune-temple-upper' },
  { id: '30080', name: 'Clarissa', x: 83396, y: 147904, z: -3404, expectedFloor: null },
  { id: '30146', name: 'Mirabel', x: 46926, y: 51511, z: -2977, expectedFloor: null },
  { id: '30256', name: 'Bella', x: -12736, y: 122816, z: -3114, expectedFloor: null },
  { id: '30576', name: 'Tamil', x: -45264, y: -112512, z: -235, expectedFloor: null },
  { id: '30540', name: 'Wirphy', x: 115072, y: -178176, z: -906, expectedFloor: null },
  { id: '30848', name: 'Elisa', x: 146737, y: 25807, z: -2013, expectedFloor: null },
  { id: '31275', name: 'Tatiana', x: 147966, y: -55228, z: -2728, expectedFloor: null },
  { id: '25220', name: 'Death Lord Hallate (ToI 3F)', x: 113551, y: 17083, z: -2120, expectedFloor: 'toi-3f-4f' },
  { id: '25054', name: 'Kernon (ToI 8F)', x: 113432, y: 16403, z: 3960, expectedFloor: 'toi-8f-10f' },
  { id: '29020', name: 'Baium (ToI 14F)', x: 115762, y: 17116, z: 10077, expectedFloor: 'toi-14f-baium' },
]

describe('KAOS World Engine — Canonical MapProvider & 15-Point C6 Coordinate Contract', () => {
  it('projects and unprojects all 15 C6 control points with <= 1e-6 round-trip error and preserves Z/floorId', () => {
    const provider = new KaosMapProvider()
    for (const pt of CONTROL_POINTS_C6) {
      const c = createCoordinate3D(pt.x, pt.y, pt.z, 'l2api-acis-interlude')
      const projected = provider.project(c)
      expect(projected.u).toBeGreaterThanOrEqual(0)
      expect(projected.u).toBeLessThanOrEqual(1)
      expect(projected.v).toBeGreaterThanOrEqual(0)
      expect(projected.v).toBeLessThanOrEqual(1)

      const rt = provider.unproject(projected.u, projected.v, c.z)
      expect(Math.abs(rt.x - pt.x)).toBeLessThanOrEqual(1e-6)
      expect(Math.abs(rt.y - pt.y)).toBeLessThanOrEqual(1e-6)
      expect(rt.z).toBe(pt.z)
      expect(inferVerticalFloorId(c)).toBe(pt.expectedFloor)
    }
  })

  it('separates target position (meters) from external camera offset (+1.8m) for Nanarin (#30956) and Poitan (#30458)', () => {
    const provider = new KaosMapProvider()

    const nanarin: MapTarget = {
      entityId: '30956',
      entityType: 'npc',
      name: 'Nanarin',
      coords: createCoordinate3D(17025, 146070, -3074),
      confidence: 'verified',
      source: 'l2api-acis-interlude',
    }
    const nanLink = provider.openExternal(nanarin)
    expect(nanLink).not.toBeNull()
    expect(nanLink!.url).toBe('https://l2tools.org/npc-media/interlude/world-explorer.html?npc=30956')
    expect(nanLink!.targetMeters).toEqual({ x: 170.25, y: -30.74, z: 1460.7 })
    expect(nanLink!.cameraMeters).toEqual({ x: 170.25, y: -28.94, z: 1460.7 })

    const poitanPosOnly: MapTarget = {
      entityId: 'step-2-poitan',
      entityType: 'quest-step',
      name: 'Poitan',
      coords: createCoordinate3D(19737, 143122, -3028),
      confidence: 'verified',
      source: 'l2api-acis-interlude',
    }
    const poiLink = provider.openExternal(poitanPosOnly)
    expect(poiLink).not.toBeNull()
    expect(poiLink!.url).toBe(
      'https://l2tools.org/npc-media/interlude/world-explorer.html?position=197.37,-28.48,1431.22&rotation=0,0',
    )
    expect(poiLink!.targetMeters).toEqual({ x: 197.37, y: -30.28, z: 1431.22 })
    expect(poiLink!.cameraMeters).toEqual({ x: 197.37, y: -28.48, z: 1431.22 })
    expect(poiLink!.disclaimer).toContain('serviço de terceiros')
  })

  it('never collapses Z on vertical Tower of Insolence floors and loads canonical RegionManifest', async () => {
    const provider = new KaosMapProvider()
    const hallate = createCoordinate3D(113551, 17083, -2120)
    const kernon = createCoordinate3D(113432, 16403, 3960)
    const baium = createCoordinate3D(115762, 17116, 10077)

    expect(inferVerticalFloorId(hallate)).toBe('toi-3f-4f')
    expect(inferVerticalFloorId(kernon)).toBe('toi-8f-10f')
    expect(inferVerticalFloorId(baium)).toBe('toi-14f-baium')
    expect(hallate.z).not.toBe(kernon.z)
    expect(kernon.z).not.toBe(baium.z)

    const manifest = await provider.loadRegion('aden-3d-topographic')
    expect(manifest?.layer).toBe('3d-topographic')
    expect(manifest?.license).toContain('no proprietary game meshes')
    provider.dispose()
  })
})
