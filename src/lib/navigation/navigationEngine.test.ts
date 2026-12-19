/**
 * KAOS World & GPS Navigation Engine — Unit & Integration Tests
 * Validates real decoded KAOSNV01 graphs (roads + shortest), 156-tile C6 terrain heightmaps,
 * A* curved road routing, honest island/unverified detection, Gatekeeper + SOE multi-modal planning,
 * geometric route animation sampling, Deliver Goods waypoints, and KAOS Video Engine JSON export.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it, beforeAll } from 'vitest'
import {
  decodeKaosNavBinary,
  decodeTerrainOverviewJson,
  sampleTerrainElevation,
} from './kaosNavDecoder'
import {
  clearNavigationRouteCache,
  compareRouteModes,
  computeMultiStopRoute,
  exportRouteForVideoEngine,
  findWalkPath,
} from './navigationEngine'
import { DEFAULT_NAV_OPTIONS, type DecodedNavGraph, type DecodedTerrainOverview, type NavWaypoint } from './navigationTypes'
import {
  buildFlattenedRouteTrack,
  getNextWaypointDistance,
  sampleRouteAtDistance,
} from './routeAnimator'
import { buildQuestJourneyWaypoints, computeRouteFraming } from './useQuestNavigationController'

const NAV_DIR = path.resolve(process.cwd(), 'public/assets/navigation')

function loadBinGraph(filename: string): DecodedNavGraph {
  const gz = fs.readFileSync(path.join(NAV_DIR, filename))
  const raw = zlib.gunzipSync(gz)
  return decodeKaosNavBinary(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
}

function loadTerrain(): DecodedTerrainOverview {
  const gz = fs.readFileSync(path.join(NAV_DIR, 'kaos-terrain-overview.json.gz'))
  const json = JSON.parse(zlib.gunzipSync(gz).toString('utf-8'))
  return decodeTerrainOverviewJson(json)
}

describe('KAOS World & GPS Navigation Engine (Interlude C6 Real Geodata)', () => {
  let roads: DecodedNavGraph
  let shortest: DecodedNavGraph
  let terrain: DecodedTerrainOverview

  beforeAll(() => {
    roads = loadBinGraph('kaos-nav-roads.bin.gz')
    shortest = loadBinGraph('kaos-nav-shortest.bin.gz')
    terrain = loadTerrain()
    clearNavigationRouteCache()
  })

  it('decodes KAOSNV01 roads & shortest binaries with verified C6 topology', () => {
    expect(roads.format).toBe('KAOSNV01')
    expect(roads.mode).toBe('roads')
    expect(roads.vertexCount).toBeGreaterThan(24000)
    expect(roads.edgeCount).toBeGreaterThan(28000)
    expect(roads.towns.length).toBe(18)

    expect(shortest.format).toBe('KAOSNV01')
    expect(shortest.mode).toBe('shortest')
    expect(shortest.vertexCount).toBeGreaterThan(30000)
    expect(shortest.edgeCount).toBeGreaterThan(38000)
  })

  it('decodes 156-tile 33x33 int16 terrain overview and samples elevation bilinearly', () => {
    expect(terrain.tileCount).toBe(156)
    expect(terrain.tileSizeWorld).toBe(32768)
    // Sample Giran Castle Town (83400, 148000) and Talking Island (-82319, 244709)
    const zGiran = sampleTerrainElevation(terrain, 83400, 148000)
    const zTI = sampleTerrainElevation(terrain, -82319, 244709)
    expect(zGiran).not.toBeNull()
    expect(zTI).not.toBeNull()
    expect(zGiran!).toBeGreaterThan(-6000)
    expect(zGiran!).toBeLessThan(2000)
    // Out-of-bounds world coordinate returns null honestly
    expect(sampleTerrainElevation(terrain, 999999, 999999)).toBeNull()
  })

  it('computes real curved A* road polyline between Giran and Dion (not a straight line)', () => {
    const walk = findWalkPath(
      roads,
      { x: 83400, y: 148000, z: -3400 },
      { x: 16800, y: 144600, z: -3000 },
    )
    expect(walk).not.toBeNull()
    expect(walk!.found).toBe(true)
    expect(walk!.precision).toBe('verified-geodata')
    // Real road between Giran and Dion curves significantly (> 15 vertices & longer than straight crow distance)
    expect(walk!.points.length).toBeGreaterThan(15)
    const crowDist = Math.hypot(83400 - 16800, 148000 - 144600)
    expect(walk!.distanceUnits).toBeGreaterThan(crowDist)
  })

  it('differentiates Roads network vs Shortest Path network between Giran and Oren', () => {
    const wps: NavWaypoint[] = [
      { id: 'giran', label: 'Giran Castle Town', worldX: 83400, worldY: 148000, worldZ: -3400 },
      { id: 'oren', label: 'Town of Oren', worldX: 82956, worldY: 53162, worldZ: -1520 },
    ]
    const rRoads = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'roads',
      allowTeleport: false,
      allowSoe: false,
    })
    const rShort = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'shortest',
      allowTeleport: false,
      allowSoe: false,
    })
    expect(rRoads.reachable).toBe(true)
    expect(rShort.reachable).toBe(true)
    expect(rShort.totalDistanceUnits).toBeLessThanOrEqual(rRoads.totalDistanceUnits)
  })

  it('honestly flags Talking Island -> Giran as unreachable/unverified in walk-only mode (no fake ocean walk)', () => {
    const wps: NavWaypoint[] = [
      { id: 'ti', label: 'Talking Island Village', worldX: -84318, worldY: 244579, worldZ: -3728 },
      { id: 'giran', label: 'Town of Giran', worldX: 83400, worldY: 147943, worldZ: -3400 },
    ]
    const walkOnly = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'walk-only',
      allowTeleport: false,
      allowSoe: false,
    })
    expect(walkOnly.reachable).toBe(false)
    expect(walkOnly.hasUnverifiedSegments).toBe(true)
    expect(walkOnly.segments[0].type).toBe('unverified')
    expect(walkOnly.warnings.length).toBeGreaterThan(0)
  })

  it('bridges Talking Island -> Giran cleanly via Gatekeepers and respects Lv <= 40 free C6 rule', () => {
    const wps: NavWaypoint[] = [
      { id: 'ti', label: 'Talking Island Village', worldX: -84318, worldY: 244579, worldZ: -3728 },
      { id: 'giran', label: 'Town of Giran', worldX: 83400, worldY: 147943, worldZ: -3400 },
    ]
    const lv35 = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'walk-gk',
      playerLevel: 35,
      allowTeleport: true,
    })
    const lv60 = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'walk-gk',
      playerLevel: 60,
      allowTeleport: true,
    })
    expect(lv35.reachable).toBe(true)
    expect(lv35.gatekeeperHops).toBeGreaterThanOrEqual(2)
    expect(lv35.totalCostAdena).toBe(0)

    expect(lv60.reachable).toBe(true)
    expect(lv60.totalCostAdena).toBeGreaterThan(0)
  })

  it('uses Scroll of Escape (SOE) in walk-gk-soe mode from remote field to distant town', () => {
    const wps: NavWaypoint[] = [
      { id: 'cruma', label: 'Cruma Tower', worldX: 17225, worldY: 114173, worldZ: -3500 },
      { id: 'goddard', label: 'Town of Goddard', worldX: 147928, worldY: -55273, worldZ: -2730 },
    ]
    const res = computeMultiStopRoute({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'walk-gk-soe',
      playerLevel: 55,
      allowTeleport: true,
      allowSoe: true,
    })
    expect(res.reachable).toBe(true)
    expect(res.soeUses + res.gatekeeperHops).toBeGreaterThan(0)
    expect(res.segments.some((s) => s.type === 'soe' || s.type === 'teleport')).toBe(true)
  })

  it('compares all 7 routing modes side by side', () => {
    const wps: NavWaypoint[] = [
      { id: 'gludio', label: 'Town of Gludio', worldX: -12672, worldY: 122776, worldZ: -3100 },
      { id: 'aden', label: 'Town of Aden', worldX: 146331, worldY: 25762, worldZ: -2000 },
    ]
    const cmp = compareRouteModes({ roads, shortest }, wps, {
      ...DEFAULT_NAV_OPTIONS,
      playerLevel: 55,
    })
    expect(cmp.length).toBe(7)
    expect(cmp.find((c) => c.mode === 'fastest')?.totalDurationSeconds).toBeLessThan(
      cmp.find((c) => c.mode === 'walk-only')!.totalDurationSeconds,
    )
  })

  it('builds reconciled Deliver Goods (#153) 5-step waypoints Arnold -> Rant -> Silvia -> Jackson -> Arnold with independent completion', () => {
    const { waypoints, mappedStepsCount } = buildQuestJourneyWaypoints({
      questSlug: 'deliver-goods',
      startingNpc: 'Guard Arnold',
      startingLocation: 'Talking Island Village',
      startingCoords: { x: -82319, y: 244709, z: -3727 },
      steps: [
        { order: 1, title: 'Deliver Goods', completionNpcName: 'Guard Arnold', completionNpcCoords: { x: -82319, y: 244709, z: -3727 } },
        { order: 2, title: 'Clay Pot to Rant', completionNpcName: 'Warehouse Keeper Rant', completionNpcCoords: { x: -81895, y: 243917, z: -3721 } },
        { order: 3, title: 'Cloth Bundle to Silvia', completionNpcName: 'Trader Silvia', completionNpcCoords: { x: -83789, y: 240799, z: -3717 } },
        { order: 4, title: 'Heavy Wood Box to Jackson', completionNpcName: 'Trader Jackson', completionNpcCoords: { x: -86733, y: 242918, z: -3717 } },
        { order: 5, title: 'Delivery Report', completionNpcName: 'Guard Arnold', completionNpcCoords: { x: -82319, y: 244709, z: -3727 } },
      ],
      involvedNpcs: [
        { id: 30041, name: 'Guard Arnold', title: 'Guard', isStart: true, spawn: { x: -82319, y: 244709, z: -3727 } },
        { id: 30054, name: 'Warehouse Keeper Rant', title: 'Warehouse Keeper', isStart: false, spawn: { x: -81895, y: 243917, z: -3721 } },
        { id: 30003, name: 'Trader Silvia', title: 'Accessory Merchant', isStart: false, spawn: { x: -83789, y: 240799, z: -3717 } },
        { id: 30002, name: 'Trader Jackson', title: 'Armor Merchant', isStart: false, spawn: { x: -86733, y: 242918, z: -3717 } },
      ],
      completedSteps: { 1: true },
    })
    expect(mappedStepsCount).toBe(5)
    expect(waypoints.length).toBe(5)
    expect(waypoints.map((w) => w.label)).toEqual([
      'Guard Arnold',
      'Warehouse Keeper Rant',
      'Trader Silvia',
      'Trader Jackson',
      'Guard Arnold',
    ])
    // Completing step 1 MUST NOT mark intermediate steps 2, 3, 4 or return step 5 completed
    expect(waypoints[0].completed).toBe(true)
    expect(waypoints[1].completed).toBe(false)
    expect(waypoints[2].completed).toBe(false)
    expect(waypoints[3].completed).toBe(false)
    expect(waypoints[4].completed).toBe(false)

    const route = computeMultiStopRoute({ roads, shortest }, waypoints, {
      ...DEFAULT_NAV_OPTIONS,
      mode: 'roads',
    })
    expect(route.reachable).toBe(true)
    expect(route.hasUnverifiedSegments).toBe(false)
    expect(route.segments.length).toBe(4)

    // Local scale framing for village-level quest
    const localFraming = computeRouteFraming(waypoints.map((w) => ({ x: w.worldX, y: w.worldY })), false)
    expect(localFraming.scaleTier).toBe('local')
    expect(localFraming.zoom).toBeGreaterThanOrEqual(4.5)

    // Test arc-length geometric animation sampler & next objective jump
    const track = buildFlattenedRouteTrack(route)
    expect(track.totalLength).toBeGreaterThan(5000)
    const c0 = sampleRouteAtDistance(route, track, 0)
    const cMid = sampleRouteAtDistance(route, track, track.totalLength * 0.5)
    const cEnd = sampleRouteAtDistance(route, track, track.totalLength)
    expect(c0.progress01).toBe(0)
    expect(cMid.progress01).toBeCloseTo(0.5, 2)
    expect(cEnd.progress01).toBe(1)
    expect(cMid.completedMapPoints.length).toBeGreaterThan(2)
    expect(getNextWaypointDistance(track, 0)).toBeGreaterThan(0)

    // Test deterministic KAOS Video Engine export contract
    const contract = exportRouteForVideoEngine(route, 'Quest #153 — Deliver Goods')
    expect(contract.contract).toBe('kaos-video-engine-route-v1')
    expect(contract.chronicle).toBe('Interlude C6')
    expect(contract.waypoints.length).toBe(5)
    expect(contract.segments.length).toBe(4)
    expect(contract.cameraKeyframes.length).toBeGreaterThanOrEqual(5)
  })

  it('adapts zoom scale automatically across local, regional, and world multi-city routes', () => {
    const regionalWps: NavWaypoint[] = [
      { id: 'dion', label: 'Town of Dion', worldX: 16800, worldY: 144600, worldZ: -3000 },
      { id: 'giran', label: 'Town of Giran', worldX: 83400, worldY: 148000, worldZ: -3400 },
    ]
    const worldWps: NavWaypoint[] = [
      { id: 'ti', label: 'Talking Island', worldX: -84318, worldY: 244579, worldZ: -3728 },
      { id: 'goddard', label: 'Town of Goddard', worldX: 147928, worldY: -55273, worldZ: -2730 },
    ]
    const regional = computeRouteFraming(regionalWps.map((w) => ({ x: w.worldX, y: w.worldY })), false)
    const world = computeRouteFraming(worldWps.map((w) => ({ x: w.worldX, y: w.worldY })), false)
    expect(regional.scaleTier).toBe('regional')
    expect(world.scaleTier).toBe('world')
    expect(regional.zoom).toBeGreaterThan(world.zoom)
  })
})
