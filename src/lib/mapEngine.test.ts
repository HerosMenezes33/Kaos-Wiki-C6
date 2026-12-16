import { describe, expect, it } from 'vitest'
import { platformBundle } from '../services/platformData'
import { VISITOR_SESSION, type AuthSession } from './authRbac'
import {
  ADEN_C6_CALIBRATION,
  ALL_MAP_LAYERS,
  buildUnifiedMapMarkers,
  canAccessLayer,
  clusterMarkers,
  getAccessibleLayers,
  loadMapManagerState,
  mapCatalog,
  mapPercentToWorld,
  PRECISION_LABELS,
  publishMapManagerDraft,
  revertMapManagerSnapshot,
  worldToMapPercent,
} from './mapEngine'

const ADMIN_SESSION: AuthSession = {
  authenticated: true,
  isLocalPreviewSession: true,
  provider: 'admin-local',
  role: 'admin',
  userId: 'admin-test',
  displayName: 'AdminTest',
  serverId: 'srv-pilot-interlude',
  clanId: 'clan-kaos',
  cpId: 'cp-kaos-alpha',
}

describe('KAOS Map Engine — PMfun Audit, Georeferencing & 18 Layers', () => {
  it('audits all 117 PMfun maps and strictly excludes post-C6 chronicles', () => {
    expect(mapCatalog.auditSummary.pmfunTotal).toBe(117)
    expect(mapCatalog.auditSummary.pmfunInterludeC6).toBe(93)
    expect(mapCatalog.auditSummary.pmfunExcludedPostC6).toBe(18)
    expect(mapCatalog.auditSummary.pmfunPreC6).toBe(6)

    const excludedNames = mapCatalog.pmfunCatalog
      .filter((e) => e.chronicleStatus === 'excluded-post-c6')
      .map((e) => e.name.toLowerCase())

    expect(excludedNames.some((n) => n.includes('kamael'))).toBe(true)
    expect(excludedNames.some((n) => n.includes('hellbound'))).toBe(true)
    expect(excludedNames.some((n) => n.includes('seed of destruction'))).toBe(true)
    expect(excludedNames.some((n) => n.includes('pailaka'))).toBe(true)

    // Ensure no excluded map is ever flagged compatibleC6
    for (const entry of mapCatalog.pmfunCatalog) {
      if (entry.chronicleStatus !== 'interlude-c6') {
        expect(entry.compatibleC6).toBe(false)
      }
    }
  })

  it('matches all 38 calibrated Crafter spawn centroids with RMSE < 0.001', () => {
    const entries = Object.values(platformBundle.spawnCentroids)
    expect(entries.length).toBeGreaterThanOrEqual(38)

    let sumSqX = 0
    let sumSqY = 0
    for (const c of entries) {
      const projected = worldToMapPercent(c.worldX, c.worldY, ADEN_C6_CALIBRATION)
      expect(projected.inBounds).toBe(true)
      sumSqX += (projected.mapX - c.mapX) ** 2
      sumSqY += (projected.mapY - c.mapY) ** 2
    }
    const rmseX = Math.sqrt(sumSqX / entries.length)
    const rmseY = Math.sqrt(sumSqY / entries.length)
    expect(rmseX).toBeLessThan(0.001)
    expect(rmseY).toBeLessThan(0.001)

    // Round-trip inverse check (Giran Town)
    const pt = worldToMapPercent(83400, 147943)
    const back = mapPercentToWorld(pt.mapX, pt.mapY)
    expect(Math.abs(back.worldX - 83400)).toBeLessThanOrEqual(2)
    expect(Math.abs(back.worldY - 147943)).toBeLessThanOrEqual(2)
  })

  it('defines all 18 independent layers in 4 languages and enforces RBAC privacy', () => {
    expect(ALL_MAP_LAYERS).toHaveLength(18)

    for (const layer of ALL_MAP_LAYERS) {
      expect(layer.labels['pt-BR'].length).toBeGreaterThan(1)
      expect(layer.labels['en-US'].length).toBeGreaterThan(1)
      expect(layer.labels['ru-RU'].length).toBeGreaterThan(1)
      expect(layer.labels['es-ES'].length).toBeGreaterThan(1)
    }

    // Visitors must never access private / CP / Clan layers
    expect(canAccessLayer('monsters', VISITOR_SESSION)).toBe(true)
    expect(canAccessLayer('personal-goals', VISITOR_SESSION)).toBe(false)
    expect(canAccessLayer('cp-activities', VISITOR_SESSION)).toBe(false)
    expect(canAccessLayer('clan-strategies', VISITOR_SESSION)).toBe(false)
    expect(getAccessibleLayers(VISITOR_SESSION)).toHaveLength(15)

    // Authenticated Admin / Clan leader accesses all 18 layers
    expect(getAccessibleLayers(ADMIN_SESSION)).toHaveLength(18)

    const visitorMarkers = buildUnifiedMapMarkers({ session: VISITOR_SESSION })
    expect(visitorMarkers.some((m) => m.privacy !== 'public')).toBe(false)

    const adminMarkers = buildUnifiedMapMarkers({ session: ADMIN_SESSION })
    expect(adminMarkers.some((m) => m.layers.includes('clan-strategies'))).toBe(true)
  })

  it('clusters nearby markers at low zoom and splits them at high zoom', () => {
    const markers = buildUnifiedMapMarkers({ session: VISITOR_SESSION }).filter((m) => m.mapX !== null && m.mapY !== null)
    expect(markers.length).toBeGreaterThan(200)

    const lowZoomClusters = clusterMarkers(markers, 1)
    const highZoomClusters = clusterMarkers(markers, 3)

    expect(lowZoomClusters.length).toBeLessThan(markers.length)
    expect(lowZoomClusters.some((c) => c.isCluster && c.count > 1)).toBe(true)
    expect(highZoomClusters.length).toBe(markers.length)
    expect(highZoomClusters.every((c) => !c.isCluster && c.count === 1)).toBe(true)
  })

  it('provides 4-language labels for all 19 regions, precision labels, and 6 multi-floor dungeons', () => {
    expect(mapCatalog.regions).toHaveLength(19)
    for (const reg of mapCatalog.regions) {
      expect(reg.labels['pt-BR']).toBeTruthy()
      expect(reg.labels['en-US']).toBeTruthy()
      expect(reg.labels['ru-RU']).toBeTruthy()
      expect(reg.labels['es-ES']).toBeTruthy()
    }

    expect(PRECISION_LABELS.exact['pt-BR']).toBe('Localização exata')
    expect(PRECISION_LABELS.approximate['en-US']).toBe('Approximate region')
    expect(PRECISION_LABELS.unknown['es-ES']).toBe('Ubicación desconocida')

    const toi = mapCatalog.multiFloorDungeons.find((d) => d.id === 'tower-of-insolence')
    expect(toi).toBeDefined()
    expect(toi?.floors).toHaveLength(15)
  })

  it('supports Admin Map Manager Draft -> Publish -> Revert lifecycle', () => {
    const initial = loadMapManagerState()
    const edited = {
      ...initial,
      draft: {
        ...initial.draft,
        customMarkers: [
          {
            id: 'test-mk-1',
            name: 'Spot Teste',
            subtitle: 'Verificado',
            layer: 'spoil' as const,
            worldX: 83400,
            worldY: 147943,
            precision: 'exact' as const,
            enabled: true,
          },
        ],
      },
    }
    const published = publishMapManagerDraft(edited)
    expect(published.published.version).toBe(initial.published.version + 1)
    expect(published.published.customMarkers).toHaveLength(1)
    expect(published.history.length).toBeGreaterThanOrEqual(1)

    const reverted = revertMapManagerSnapshot(published)
    expect(reverted.published.version).toBe(initial.published.version)
    expect(reverted.published.customMarkers).toHaveLength(0)
  })
})
