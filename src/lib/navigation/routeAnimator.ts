/**
 * KAOS Animated GPS Polyline Sampler & Playback Geometry Engine
 * Parameterizes multi-segment computed routes strictly by arc length along real polyline vertices.
 * Never interpolates a fake straight line between origin and destination.
 */
import { worldToMapPercent, type AffineCalibration, ADEN_C6_CALIBRATION } from '../mapEngine'
import type { NavRouteResult, NavSegment, NavSegmentType, WorldPoint3D } from './navigationTypes'

export interface TrackPoint {
  worldX: number
  worldY: number
  worldZ: number
  mapX: number
  mapY: number
  cumDist: number
  segmentIndex: number
  segmentType: NavSegmentType
}

export interface FlattenedRouteTrack {
  routeId: string
  points: TrackPoint[]
  totalLength: number
  segmentRanges: Array<{
    segmentIndex: number
    segmentId: string
    type: NavSegmentType
    startDist: number
    endDist: number
    startPointIndex: number
    endPointIndex: number
  }>
  waypointDistances: number[]
}

export interface SampledGpsCursor {
  worldX: number
  worldY: number
  worldZ: number
  mapX: number
  mapY: number
  headingRad: number
  distanceTraveled: number
  progress01: number
  activeSegmentIndex: number
  activeSegmentType: NavSegmentType
  activeSegment: NavSegment | null
  completedMapPoints: Array<{ x: number; y: number; segmentType: NavSegmentType }>
}

/**
 * Flatten a NavRouteResult into an arc-length-parameterized track in both world & map [0..1] space.
 * Teleport/SOE segments get a gentle curved visual arc so they stay distinct from ground walks.
 */
export function buildFlattenedRouteTrack(
  route: NavRouteResult,
  calibration: AffineCalibration = ADEN_C6_CALIBRATION,
): FlattenedRouteTrack {
  const points: TrackPoint[] = []
  const segmentRanges: FlattenedRouteTrack['segmentRanges'] = []
  const waypointDistances: number[] = [0]

  let cumDist = 0

  for (let sIdx = 0; sIdx < route.segments.length; sIdx++) {
    const seg = route.segments[sIdx]
    const rawPts: WorldPoint3D[] =
      seg.points.length >= 2 ? seg.points : [seg.from, seg.to]

    // For teleport/SOE transitions, subdivide into a smooth visual arc (preserving true endpoints)
    const expanded: WorldPoint3D[] =
      seg.type === 'teleport' || seg.type === 'soe'
        ? buildTeleportVisualArc(rawPts[0], rawPts[rawPts.length - 1], 16)
        : rawPts

    const startPointIndex = points.length
    const startDist = cumDist

    for (let i = 0; i < expanded.length; i++) {
      const pt = expanded[i]
      if (i > 0) {
        const prev = expanded[i - 1]
        // Use visual arc length for teleports (normalized to ~6000 units so playback doesn't stall on cross-map jump)
        const d =
          seg.type === 'teleport' || seg.type === 'soe'
            ? 420
            : Math.hypot(pt.x - prev.x, pt.y - prev.y)
        cumDist += Math.max(0.01, d)
      }
      const mp = worldToMapPercent(pt.x, pt.y, calibration)
      points.push({
        worldX: pt.x,
        worldY: pt.y,
        worldZ: pt.z,
        mapX: mp.mapX,
        mapY: mp.mapY,
        cumDist,
        segmentIndex: sIdx,
        segmentType: seg.type,
      })
    }

    segmentRanges.push({
      segmentIndex: sIdx,
      segmentId: seg.id,
      type: seg.type,
      startDist,
      endDist: cumDist,
      startPointIndex,
      endPointIndex: points.length - 1,
    })

    // Record distance at each waypoint boundary
    if (waypointDistances.length <= seg.waypointToIndex) {
      waypointDistances[seg.waypointToIndex] = cumDist
    }
  }

  return {
    routeId: route.id,
    points,
    totalLength: Math.max(cumDist, 1),
    segmentRanges,
    waypointDistances,
  }
}

function buildTeleportVisualArc(from: WorldPoint3D, to: WorldPoint3D, steps: number): WorldPoint3D[] {
  const out: WorldPoint3D[] = []
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy)
  // Perpendicular arc offset in world space (subtle arch)
  const arch = Math.min(22000, dist * 0.14)
  const nx = dist > 1 ? -dy / dist : 0
  const ny = dist > 1 ? dx / dist : 0
  const peakZ = Math.max(from.z, to.z) + Math.min(6000, dist * 0.08 + 800)

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const lift = Math.sin(t * Math.PI)
    out.push({
      x: from.x + dx * t + nx * arch * lift,
      y: from.y + dy * t + ny * arch * lift,
      z: from.z + (to.z - from.z) * t + (peakZ - Math.max(from.z, to.z)) * lift,
    })
  }
  return out
}

/**
 * Sample exact position, heading, active segment, and progressive drawn points at a given arc distance.
 */
export function sampleRouteAtDistance(
  route: NavRouteResult,
  track: FlattenedRouteTrack,
  distance: number,
): SampledGpsCursor {
  const clamped = Math.max(0, Math.min(track.totalLength, distance))
  const pts = track.points

  if (pts.length === 0) {
    return {
      worldX: 0,
      worldY: 0,
      worldZ: -3400,
      mapX: 0.5,
      mapY: 0.5,
      headingRad: 0,
      distanceTraveled: 0,
      progress01: 0,
      activeSegmentIndex: 0,
      activeSegmentType: 'walk',
      activeSegment: null,
      completedMapPoints: [],
    }
  }

  // Binary search for bracketing point
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (pts[mid].cumDist <= clamped) lo = mid
    else hi = mid
  }

  const a = pts[lo]
  const b = pts[Math.min(lo + 1, pts.length - 1)]
  const span = Math.max(0.0001, b.cumDist - a.cumDist)
  const t = a === b ? 0 : Math.max(0, Math.min(1, (clamped - a.cumDist) / span))

  const worldX = a.worldX + (b.worldX - a.worldX) * t
  const worldY = a.worldY + (b.worldY - a.worldY) * t
  const worldZ = a.worldZ + (b.worldZ - a.worldZ) * t
  const mapX = a.mapX + (b.mapX - a.mapX) * t
  const mapY = a.mapY + (b.mapY - a.mapY) * t
  const headingRad = Math.atan2(b.mapY - a.mapY, b.mapX - a.mapX)

  const activeSegmentIndex = a.segmentIndex
  const activeSegment = route.segments[activeSegmentIndex] ?? null

  const completedMapPoints: SampledGpsCursor['completedMapPoints'] = []
  for (let i = 0; i <= lo; i++) {
    completedMapPoints.push({
      x: pts[i].mapX,
      y: pts[i].mapY,
      segmentType: pts[i].segmentType,
    })
  }
  completedMapPoints.push({
    x: mapX,
    y: mapY,
    segmentType: a.segmentType,
  })

  return {
    worldX,
    worldY,
    worldZ,
    mapX,
    mapY,
    headingRad,
    distanceTraveled: clamped,
    progress01: track.totalLength > 0 ? clamped / track.totalLength : 1,
    activeSegmentIndex,
    activeSegmentType: a.segmentType,
    activeSegment,
    completedMapPoints,
  }
}

/**
 * Find the distance of the next waypoint strictly ahead of currentDistance.
 */
export function getNextWaypointDistance(track: FlattenedRouteTrack, currentDistance: number): number {
  for (const d of track.waypointDistances) {
    if (d > currentDistance + 25) return d
  }
  return track.totalLength
}
