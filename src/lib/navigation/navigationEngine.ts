/**
 * KAOS World & GPS Navigation Engine — A-Star + Multi-Modal Dijkstra Router
 * Combines authentic Interlude C6 geodata road/shortest graphs, urban town connectors,
 * Gatekeeper teleport network (src/lib/teleportPlanner.ts), and Scroll of Escape (SOE).
 *
 * Honesty Rule: Never marks an unverified gap or cross-water jump as walkable.
 */
import { worldToMapPercent, ADEN_C6_CALIBRATION } from '../mapEngine'
import {
  DEFAULT_TELEPORT_EDGES,
  INTERLUDE_TELEPORT_NODES,
  planTeleportRoute,
  type TeleportNode,
} from '../teleportPlanner'
import { spatialKey } from './kaosNavDecoder'
import type {
  DecodedNavGraph,
  NavMode,
  NavModeComparison,
  NavOptions,
  NavRouteResult,
  NavSegment,
  NavWaypoint,
  VideoEngineRouteContract,
  WorldPoint3D,
} from './navigationTypes'

const MAX_SNAP_RADIUS = 5500
const SOE_CAST_SECONDS = 20
const GK_HOP_SECONDS = 5

/** Compact Binary Min-Heap for fast A* search on 31k+ vertex graphs (< 5 ms). */
class MinHeap {
  private nodes: number[] = []
  private keys: number[] = []

  get size(): number {
    return this.nodes.length
  }

  push(node: number, key: number): void {
    let i = this.nodes.length
    this.nodes.push(node)
    this.keys.push(key)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.keys[p] <= key) break
      this.nodes[i] = this.nodes[p]
      this.keys[i] = this.keys[p]
      i = p
    }
    this.nodes[i] = node
    this.keys[i] = key
  }

  pop(): number {
    const top = this.nodes[0]
    const lastNode = this.nodes.pop()!
    const lastKey = this.keys.pop()!
    if (this.nodes.length > 0) {
      let i = 0
      const len = this.nodes.length
      while (true) {
        const l = i * 2 + 1
        const r = l + 1
        let smallest = i
        if (l < len && this.keys[l] < (smallest === i ? lastKey : this.keys[smallest])) {
          smallest = l
        }
        if (r < len && this.keys[r] < (smallest === i ? lastKey : this.keys[smallest])) {
          smallest = r
        }
        if (smallest === i) break
        this.nodes[i] = this.nodes[smallest]
        this.keys[i] = this.keys[smallest]
        i = smallest
      }
      this.nodes[i] = lastNode
      this.keys[i] = lastKey
    }
    return top
  }
}

export interface SnapResult {
  vertexIndex: number
  distance: number
  componentId: number
  point: WorldPoint3D
}

/**
 * Spatial-grid accelerated nearest walkable vertex lookup.
 * Restricts search to vertices within `maxRadius` (optionally matching a specific landmass component).
 */
export function snapToNavGraph(
  graph: DecodedNavGraph,
  worldX: number,
  worldY: number,
  maxRadius = MAX_SNAP_RADIUS,
  requiredComponent?: number,
): SnapResult | null {
  const cellSize = graph.spatialCellSize
  const cx = Math.floor(worldX / cellSize)
  const cy = Math.floor(worldY / cellSize)
  const searchRing = Math.max(1, Math.ceil(maxRadius / cellSize))
  const maxR2 = maxRadius * maxRadius

  let bestIdx = -1
  let bestD2 = maxR2

  for (let dx = -searchRing; dx <= searchRing; dx++) {
    for (let dy = -searchRing; dy <= searchRing; dy++) {
      const list = graph.spatialGrid.get(spatialKey(cx + dx, cy + dy))
      if (!list) continue
      for (let k = 0; k < list.length; k++) {
        const idx = list[k]
        if (requiredComponent !== undefined && graph.componentId[idx] !== requiredComponent) {
          continue
        }
        const vx = graph.coords[idx * 3]
        const vy = graph.coords[idx * 3 + 1]
        const d2 = (vx - worldX) * (vx - worldX) + (vy - worldY) * (vy - worldY)
        if (d2 <= bestD2) {
          bestD2 = d2
          bestIdx = idx
        }
      }
    }
  }

  if (bestIdx < 0) return null
  return {
    vertexIndex: bestIdx,
    distance: Math.sqrt(bestD2),
    componentId: graph.componentId[bestIdx],
    point: {
      x: graph.coords[bestIdx * 3],
      y: graph.coords[bestIdx * 3 + 1],
      z: graph.coords[bestIdx * 3 + 2],
    },
  }
}

export interface WalkPathResult {
  found: boolean
  points: WorldPoint3D[]
  distanceUnits: number
  snapStartDist: number
  snapEndDist: number
  precision: 'verified-geodata' | 'town-connector'
}

/**
 * Real A* pathfinder on the geodata-verified KAOSNV01 graph.
 */
export function findWalkPath(
  graph: DecodedNavGraph,
  from: WorldPoint3D,
  to: WorldPoint3D,
  maxSnapRadius = MAX_SNAP_RADIUS,
): WalkPathResult | null {
  const directDist = Math.hypot(to.x - from.x, to.y - from.y)
  const snapA = snapToNavGraph(graph, from.x, from.y, maxSnapRadius)
  if (!snapA) return null

  // Prefer snapping B to the SAME landmass component as A so islands stay accurately separated
  const snapB = snapToNavGraph(graph, to.x, to.y, maxSnapRadius, snapA.componentId)
  if (!snapB) return null

  const startV = snapA.vertexIndex
  const endV = snapB.vertexIndex

  // Very close local neighborhood (same road vertex inside same village/square)
  if (startV === endV) {
    if (directDist > maxSnapRadius) return null
    const pts: WorldPoint3D[] = [from]
    if (directDist > 120) {
      pts.push(snapA.point)
    }
    pts.push(to)
    return {
      found: true,
      points: deduplicatePoints(pts),
      distanceUnits: computePolylineLength(pts),
      snapStartDist: snapA.distance,
      snapEndDist: snapB.distance,
      precision: 'town-connector',
    }
  }

  const n = graph.vertexCount
  const gScore = new Float32Array(n)
  gScore.fill(Infinity)
  const cameFrom = new Int32Array(n)
  cameFrom.fill(-1)
  const closed = new Uint8Array(n)

  const goalX = graph.coords[endV * 3]
  const goalY = graph.coords[endV * 3 + 1]

  const heap = new MinHeap()
  gScore[startV] = 0
  const h0 = Math.hypot(goalX - graph.coords[startV * 3], goalY - graph.coords[startV * 3 + 1])
  heap.push(startV, h0)

  let found = false
  while (heap.size > 0) {
    const cur = heap.pop()
    if (cur === endV) {
      found = true
      break
    }
    if (closed[cur]) continue
    closed[cur] = 1

    const curG = gScore[cur]
    const offStart = graph.adjOffset[cur]
    const offEnd = graph.adjOffset[cur + 1]
    for (let e = offStart; e < offEnd; e++) {
      const nxt = graph.adjTo[e]
      if (closed[nxt]) continue
      const tentative = curG + graph.adjDist[e]
      if (tentative < gScore[nxt]) {
        gScore[nxt] = tentative
        cameFrom[nxt] = cur
        const h = Math.hypot(goalX - graph.coords[nxt * 3], goalY - graph.coords[nxt * 3 + 1])
        heap.push(nxt, tentative + h)
      }
    }
  }

  if (!found) return null

  // Reconstruct vertex path
  const revVerts: number[] = []
  let cur = endV
  while (cur !== -1) {
    revVerts.push(cur)
    if (cur === startV) break
    cur = cameFrom[cur]
  }
  revVerts.reverse()

  const pts: WorldPoint3D[] = [from]
  for (let i = 0; i < revVerts.length; i++) {
    const vi = revVerts[i]
    pts.push({
      x: graph.coords[vi * 3],
      y: graph.coords[vi * 3 + 1],
      z: graph.coords[vi * 3 + 2],
    })
  }
  pts.push(to)

  const cleaned = deduplicatePoints(pts)
  return {
    found: true,
    points: cleaned,
    distanceUnits: computePolylineLength(cleaned),
    snapStartDist: snapA.distance,
    snapEndDist: snapB.distance,
    precision: 'verified-geodata',
  }
}

function deduplicatePoints(pts: WorldPoint3D[]): WorldPoint3D[] {
  if (pts.length <= 2) return pts
  const out: WorldPoint3D[] = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1]
    const cur = pts[i]
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 8) {
      out.push(cur)
    }
  }
  if (out.length === 1 && pts.length > 1) out.push(pts[pts.length - 1])
  return out
}

export function computePolylineLength(pts: WorldPoint3D[]): number {
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  }
  return total
}

function findNearestTeleportNodes(
  graph: DecodedNavGraph,
  pt: WorldPoint3D,
  maxCandidates = 3,
): Array<{ node: TeleportNode; dist: number; componentId: number | null }> {
  const ptSnap = snapToNavGraph(graph, pt.x, pt.y, MAX_SNAP_RADIUS)
  const ptComp = ptSnap?.componentId ?? null

  const scored = INTERLUDE_TELEPORT_NODES.map((node) => {
    const nSnap = snapToNavGraph(graph, node.worldX, node.worldY, MAX_SNAP_RADIUS)
    return {
      node,
      dist: Math.hypot(node.worldX - pt.x, node.worldY - pt.y),
      componentId: nSnap?.componentId ?? null,
    }
  })

  // Prioritize hubs on the SAME landmass component as the point
  const sameComp = ptComp !== null ? scored.filter((s) => s.componentId === ptComp) : scored
  const pool = sameComp.length > 0 ? sameComp : scored
  pool.sort((a, b) => a.dist - b.dist)
  return pool.slice(0, maxCandidates)
}

function findNearestSoeTown(graph: DecodedNavGraph, pt: WorldPoint3D): TeleportNode {
  // SOE returns character to nearest major town/village on their region/island
  const towns = INTERLUDE_TELEPORT_NODES.filter((n) => n.kind === 'town' || n.kind === 'village')
  const ptSnap = snapToNavGraph(graph, pt.x, pt.y, MAX_SNAP_RADIUS)
  const ptComp = ptSnap?.componentId ?? null

  let best = towns[0]
  let bestScore = Infinity
  for (const t of towns) {
    const tSnap = snapToNavGraph(graph, t.worldX, t.worldY, MAX_SNAP_RADIUS)
    const sameLandmass = ptComp !== null && tSnap?.componentId === ptComp
    const d = Math.hypot(t.worldX - pt.x, t.worldY - pt.y)
    const score = sameLandmass ? d : d + 500000
    if (score < bestScore) {
      bestScore = score
      best = t
    }
  }
  return best
}

interface LegCandidate {
  segments: NavSegment[]
  totalDurationSec: number
  totalCostAdena: number
  totalWalkDist: number
  totalDist: number
  gatekeeperHops: number
  soeUses: number
  hasUnverified: boolean
  reachable: boolean
}

function makeSegmentId(legIdx: number, partIdx: number, type: string): string {
  return `seg-${legIdx}-${partIdx}-${type}`
}

/**
 * Compute optimal segments between two consecutive waypoints (A -> B) using A*, Gatekeepers, and SOE.
 */
function computeLeg(
  graph: DecodedNavGraph,
  wpA: NavWaypoint,
  wpB: NavWaypoint,
  legIndex: number,
  options: NavOptions,
): { candidate: LegCandidate; warnings: string[] } {
  const from: WorldPoint3D = { x: wpA.worldX, y: wpA.worldY, z: wpA.worldZ ?? -3400 }
  const to: WorldPoint3D = { x: wpB.worldX, y: wpB.worldY, z: wpB.worldZ ?? -3400 }
  const speed = Math.max(40, options.speedUnitsPerSec || 155)
  const warnings: string[] = []

  const allowGk =
    options.mode !== 'walk-only' &&
    (options.allowTeleport || options.mode === 'walk-gk' || options.mode === 'walk-gk-soe' || options.mode === 'fastest' || options.mode === 'cheapest')
  const allowSoe =
    options.mode !== 'walk-only' &&
    options.mode !== 'walk-gk' &&
    (options.allowSoe || options.mode === 'walk-gk-soe' || options.mode === 'fastest')

  const candidates: LegCandidate[] = []

  // Strategy 1: Pure verified geodata walk (A* on road/shortest network)
  const walkPath = findWalkPath(graph, from, to)
  if (walkPath && walkPath.found) {
    const dur = walkPath.distanceUnits / speed
    candidates.push({
      segments: [
        {
          id: makeSegmentId(legIndex, 0, 'walk'),
          index: 0,
          type: 'walk',
          label: `${wpA.label} → ${wpB.label}`,
          from,
          to,
          points: walkPath.points,
          distanceUnits: Math.round(walkPath.distanceUnits),
          durationSeconds: Math.round(dur),
          costAdena: 0,
          precision: walkPath.precision,
          waypointFromIndex: legIndex,
          waypointToIndex: legIndex + 1,
          completed: Boolean(wpA.completed && wpB.completed),
        },
      ],
      totalDurationSec: dur,
      totalCostAdena: 0,
      totalWalkDist: walkPath.distanceUnits,
      totalDist: walkPath.distanceUnits,
      gatekeeperHops: 0,
      soeUses: 0,
      hasUnverified: false,
      reachable: true,
    })
  }

  // Strategy 2: Walk -> Gatekeeper Chain -> Walk (when GK enabled and distance > 18,000 or walk unreachable)
  const crowDist = Math.hypot(to.x - from.x, to.y - from.y)
  if (allowGk && (!walkPath || crowDist > 18000)) {
    const fromHubs = findNearestTeleportNodes(graph, from, 2)
    const toHubs = findNearestTeleportNodes(graph, to, 2)

    for (const fh of fromHubs) {
      const walkToGk = findWalkPath(graph, from, {
        x: fh.node.worldX,
        y: fh.node.worldY,
        z: from.z,
      })
      if (!walkToGk) continue

      for (const th of toHubs) {
        if (fh.node.id === th.node.id) continue
        const tpPlan = planTeleportRoute(
          fh.node.id,
          th.node.id,
          options.mode === 'fastest' ? 'fewest-hops' : 'cheapest',
          {
            playerLevel: options.playerLevel,
            costMultiplier: options.costMultiplier,
            disabledEdgeIds: options.disabledEdgeIds ?? [],
            edges: DEFAULT_TELEPORT_EDGES,
          },
        )
        if (!tpPlan.found || tpPlan.steps.length === 0) continue

        const walkFromGk = findWalkPath(
          graph,
          { x: th.node.worldX, y: th.node.worldY, z: to.z },
          to,
        )
        if (!walkFromGk) continue

        const segs: NavSegment[] = []
        let part = 0
        if (walkToGk.distanceUnits > 250) {
          segs.push({
            id: makeSegmentId(legIndex, part++, 'walk'),
            index: 0,
            type: 'walk',
            label: `${wpA.label} → GK ${fh.node.name}`,
            from,
            to: { x: fh.node.worldX, y: fh.node.worldY, z: from.z },
            points: walkToGk.points,
            distanceUnits: Math.round(walkToGk.distanceUnits),
            durationSeconds: Math.round(walkToGk.distanceUnits / speed),
            costAdena: 0,
            precision: walkToGk.precision,
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          })
        }

        for (const step of tpPlan.steps) {
          const hopDist = Math.hypot(step.to.worldX - step.from.worldX, step.to.worldY - step.from.worldY)
          segs.push({
            id: makeSegmentId(legIndex, part++, 'teleport'),
            index: 0,
            type: 'teleport',
            label: `Gatekeeper: ${step.from.name} → ${step.to.name}`,
            from: { x: step.from.worldX, y: step.from.worldY, z: -3400 },
            to: { x: step.to.worldX, y: step.to.worldY, z: -3400 },
            points: [
              { x: step.from.worldX, y: step.from.worldY, z: -3400 },
              { x: step.to.worldX, y: step.to.worldY, z: -3400 },
            ],
            distanceUnits: Math.round(hopDist),
            durationSeconds: GK_HOP_SECONDS,
            costAdena: step.costAdena,
            gatekeeperName: `Gatekeeper (${step.from.name})`,
            gatekeeperFrom: step.from.name,
            gatekeeperTo: step.to.name,
            precision: 'gatekeeper-c6',
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          })
        }

        if (walkFromGk.distanceUnits > 250) {
          segs.push({
            id: makeSegmentId(legIndex, part++, 'walk'),
            index: 0,
            type: 'walk',
            label: `GK ${th.node.name} → ${wpB.label}`,
            from: { x: th.node.worldX, y: th.node.worldY, z: to.z },
            to,
            points: walkFromGk.points,
            distanceUnits: Math.round(walkFromGk.distanceUnits),
            durationSeconds: Math.round(walkFromGk.distanceUnits / speed),
            costAdena: 0,
            precision: walkFromGk.precision,
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          })
        }

        const totalWalk = walkToGk.distanceUnits + walkFromGk.distanceUnits
        const totalDur = totalWalk / speed + tpPlan.steps.length * GK_HOP_SECONDS
        const totalDist = segs.reduce((acc, s) => acc + s.distanceUnits, 0)

        candidates.push({
          segments: segs,
          totalDurationSec: totalDur,
          totalCostAdena: tpPlan.totalCostAdena,
          totalWalkDist: totalWalk,
          totalDist,
          gatekeeperHops: tpPlan.steps.length,
          soeUses: 0,
          hasUnverified: false,
          reachable: true,
        })
      }
    }
  }

  // Strategy 3: Scroll of Escape (SOE) -> Nearest Town -> Optional GK -> Walk
  if (allowSoe && crowDist > 22000) {
    const soeTown = findNearestSoeTown(graph, from)
    const distToSoeTown = Math.hypot(soeTown.worldX - from.x, soeTown.worldY - from.y)

    // Only useful if player isn't already standing right next to that town's Gatekeeper
    if (distToSoeTown > 9000) {
      const toHubs = findNearestTeleportNodes(graph, to, 2)

      // 3a: SOE -> Walk directly from SOE town to destination
      const walkAfterSoe = findWalkPath(
        graph,
        { x: soeTown.worldX, y: soeTown.worldY, z: -3400 },
        to,
      )
      if (walkAfterSoe) {
        const segs: NavSegment[] = [
          {
            id: makeSegmentId(legIndex, 0, 'soe'),
            index: 0,
            type: 'soe',
            label: `Scroll of Escape → ${soeTown.name}`,
            from,
            to: { x: soeTown.worldX, y: soeTown.worldY, z: -3400 },
            points: [from, { x: soeTown.worldX, y: soeTown.worldY, z: -3400 }],
            distanceUnits: Math.round(distToSoeTown),
            durationSeconds: SOE_CAST_SECONDS,
            costAdena: 0,
            soeTownName: soeTown.name,
            precision: 'soe-c6',
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          },
        ]
        if (walkAfterSoe.distanceUnits > 250) {
          segs.push({
            id: makeSegmentId(legIndex, 1, 'walk'),
            index: 0,
            type: 'walk',
            label: `${soeTown.name} → ${wpB.label}`,
            from: { x: soeTown.worldX, y: soeTown.worldY, z: -3400 },
            to,
            points: walkAfterSoe.points,
            distanceUnits: Math.round(walkAfterSoe.distanceUnits),
            durationSeconds: Math.round(walkAfterSoe.distanceUnits / speed),
            costAdena: 0,
            precision: walkAfterSoe.precision,
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          })
        }
        candidates.push({
          segments: segs,
          totalDurationSec: SOE_CAST_SECONDS + walkAfterSoe.distanceUnits / speed,
          totalCostAdena: 0,
          totalWalkDist: walkAfterSoe.distanceUnits,
          totalDist: segs.reduce((acc, s) => acc + s.distanceUnits, 0),
          gatekeeperHops: 0,
          soeUses: 1,
          hasUnverified: false,
          reachable: true,
        })
      }

      // 3b: SOE -> GK chain from SOE town -> Walk
      if (allowGk) {
        for (const th of toHubs) {
          if (th.node.id === soeTown.id) continue
          const tpPlan = planTeleportRoute(
            soeTown.id,
            th.node.id,
            options.mode === 'fastest' ? 'fewest-hops' : 'cheapest',
            {
              playerLevel: options.playerLevel,
              costMultiplier: options.costMultiplier,
              disabledEdgeIds: options.disabledEdgeIds ?? [],
              edges: DEFAULT_TELEPORT_EDGES,
            },
          )
          if (!tpPlan.found || tpPlan.steps.length === 0) continue
          const walkFromGk = findWalkPath(
            graph,
            { x: th.node.worldX, y: th.node.worldY, z: to.z },
            to,
          )
          if (!walkFromGk) continue

          const segs: NavSegment[] = []
          let part = 0
          segs.push({
            id: makeSegmentId(legIndex, part++, 'soe'),
            index: 0,
            type: 'soe',
            label: `Scroll of Escape → ${soeTown.name}`,
            from,
            to: { x: soeTown.worldX, y: soeTown.worldY, z: -3400 },
            points: [from, { x: soeTown.worldX, y: soeTown.worldY, z: -3400 }],
            distanceUnits: Math.round(distToSoeTown),
            durationSeconds: SOE_CAST_SECONDS,
            costAdena: 0,
            soeTownName: soeTown.name,
            precision: 'soe-c6',
            waypointFromIndex: legIndex,
            waypointToIndex: legIndex + 1,
          })
          for (const step of tpPlan.steps) {
            const hopDist = Math.hypot(step.to.worldX - step.from.worldX, step.to.worldY - step.from.worldY)
            segs.push({
              id: makeSegmentId(legIndex, part++, 'teleport'),
              index: 0,
              type: 'teleport',
              label: `Gatekeeper: ${step.from.name} → ${step.to.name}`,
              from: { x: step.from.worldX, y: step.from.worldY, z: -3400 },
              to: { x: step.to.worldX, y: step.to.worldY, z: -3400 },
              points: [
                { x: step.from.worldX, y: step.from.worldY, z: -3400 },
                { x: step.to.worldX, y: step.to.worldY, z: -3400 },
              ],
              distanceUnits: Math.round(hopDist),
              durationSeconds: GK_HOP_SECONDS,
              costAdena: step.costAdena,
              gatekeeperName: `Gatekeeper (${step.from.name})`,
              gatekeeperFrom: step.from.name,
              gatekeeperTo: step.to.name,
              precision: 'gatekeeper-c6',
              waypointFromIndex: legIndex,
              waypointToIndex: legIndex + 1,
            })
          }
          if (walkFromGk.distanceUnits > 250) {
            segs.push({
              id: makeSegmentId(legIndex, part++, 'walk'),
              index: 0,
              type: 'walk',
              label: `GK ${th.node.name} → ${wpB.label}`,
              from: { x: th.node.worldX, y: th.node.worldY, z: to.z },
              to,
              points: walkFromGk.points,
              distanceUnits: Math.round(walkFromGk.distanceUnits),
              durationSeconds: Math.round(walkFromGk.distanceUnits / speed),
              costAdena: 0,
              precision: walkFromGk.precision,
              waypointFromIndex: legIndex,
              waypointToIndex: legIndex + 1,
            })
          }

          candidates.push({
            segments: segs,
            totalDurationSec:
              SOE_CAST_SECONDS +
              tpPlan.steps.length * GK_HOP_SECONDS +
              walkFromGk.distanceUnits / speed,
            totalCostAdena: tpPlan.totalCostAdena,
            totalWalkDist: walkFromGk.distanceUnits,
            totalDist: segs.reduce((acc, s) => acc + s.distanceUnits, 0),
            gatekeeperHops: tpPlan.steps.length,
            soeUses: 1,
            hasUnverified: false,
            reachable: true,
          })
        }
      }
    }
  }

  // Pick winning strategy based on requested NavMode
  if (candidates.length > 0) {
    let best = candidates[0]
    if (options.mode === 'fastest' || options.mode === 'walk-gk-soe' || options.mode === 'walk-gk') {
      best = candidates.reduce((a, b) => (b.totalDurationSec < a.totalDurationSec ? b : a))
    } else if (options.mode === 'cheapest') {
      best = candidates.reduce((a, b) => {
        if (b.totalCostAdena !== a.totalCostAdena) {
          return b.totalCostAdena < a.totalCostAdena ? b : a
        }
        return b.totalDurationSec < a.totalDurationSec ? b : a
      })
    } else if (options.mode === 'roads' || options.mode === 'shortest') {
      // Prefer pure walk when reachable on same continent; if walk unavailable (e.g. island crossing), use fastest GK/SOE bridge
      const pureWalk = candidates.find((c) => c.gatekeeperHops === 0 && c.soeUses === 0)
      best = pureWalk ?? candidates.reduce((a, b) => (b.totalDurationSec < a.totalDurationSec ? b : a))
    }
    return { candidate: best, warnings }
  }

  // Honest unverified / unreachable fallback — NEVER falsely marked as walkable!
  const reason =
    options.mode === 'walk-only'
      ? `Trecho "${wpA.label} → ${wpB.label}" sem passagem caminhável verificada na geodata Interlude C6 (travessia marítima ou região isolada — ative Gatekeeper ou SOE).`
      : `Trecho "${wpA.label} → ${wpB.label}" fora da malha caminhável verificada (geodata C6 incompleta para esta coordenada).`
  warnings.push(reason)

  const unverifiedSeg: NavSegment = {
    id: makeSegmentId(legIndex, 0, 'unverified'),
    index: 0,
    type: 'unverified',
    label: `${wpA.label} → ${wpB.label} (trecho não verificado)`,
    from,
    to,
    points: [from, to],
    distanceUnits: Math.round(crowDist),
    durationSeconds: Math.round(crowDist / speed),
    costAdena: 0,
    precision: 'unverified-gap',
    warning: reason,
    waypointFromIndex: legIndex,
    waypointToIndex: legIndex + 1,
  }

  return {
    candidate: {
      segments: [unverifiedSeg],
      totalDurationSec: crowDist / speed,
      totalCostAdena: 0,
      totalWalkDist: 0,
      totalDist: crowDist,
      gatekeeperHops: 0,
      soeUses: 0,
      hasUnverified: true,
      reachable: false,
    },
    warnings,
  }
}

// Lightweight deterministic LRU cache (120 entries)
const routeCache = new Map<string, NavRouteResult>()
const MAX_ROUTE_CACHE = 120

function buildCacheKey(waypoints: NavWaypoint[], options: NavOptions, network: string): string {
  const wpKey = waypoints
    .map((w) => `${Math.round(w.worldX)},${Math.round(w.worldY)},${w.completed ? 1 : 0}`)
    .join('|')
  const optKey = `${network}:${options.mode}:${options.speedUnitsPerSec}:${options.playerLevel}:${options.allowTeleport ? 1 : 0}:${options.allowSoe ? 1 : 0}:${options.costMultiplier}:${(options.disabledEdgeIds ?? []).join(',')}`
  return `${optKey}#${wpKey}`
}

export function clearNavigationRouteCache(): void {
  routeCache.clear()
}

/**
 * Compute a complete multi-stop Interlude C6 route across 2+ waypoints.
 */
export function computeMultiStopRoute(
  graphs: { roads: DecodedNavGraph; shortest?: DecodedNavGraph },
  waypoints: NavWaypoint[],
  options: NavOptions,
): NavRouteResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const activeGraph =
    options.mode === 'shortest' && graphs.shortest ? graphs.shortest : graphs.roads

  if (waypoints.length < 2) {
    return {
      id: `route-empty-${Date.now()}`,
      mode: options.mode,
      found: false,
      reachable: false,
      hasUnverifiedSegments: false,
      segments: [],
      waypoints,
      totalDistanceUnits: 0,
      totalWalkDistanceUnits: 0,
      totalDurationSeconds: 0,
      totalCostAdena: 0,
      gatekeeperHops: 0,
      soeUses: 0,
      precisionSummary: 'unreachable',
      warnings: ['Selecione ao menos origem e destino para calcular uma rota.'],
      computeTimeMs: 0,
      graphStats: {
        network: activeGraph.mode,
        vertices: activeGraph.vertexCount,
        edges: activeGraph.edgeCount,
        geodataSource: activeGraph.geodataSource,
      },
    }
  }

  const cacheKey = buildCacheKey(waypoints, options, activeGraph.mode)
  const cached = routeCache.get(cacheKey)
  if (cached) {
    // Refresh LRU order
    routeCache.delete(cacheKey)
    routeCache.set(cacheKey, cached)
    return cached
  }

  const allSegments: NavSegment[] = []
  const allWarnings: string[] = []
  let totalDist = 0
  let totalWalkDist = 0
  let totalDur = 0
  let totalCost = 0
  let gkHops = 0
  let soeUses = 0
  let hasUnverified = false
  let allReachable = true

  for (let i = 0; i < waypoints.length - 1; i++) {
    const wpA = waypoints[i]
    const wpB = waypoints[i + 1]
    // Skip zero-distance identical consecutive waypoints
    if (Math.hypot(wpB.worldX - wpA.worldX, wpB.worldY - wpA.worldY) < 15) {
      continue
    }
    const { candidate, warnings } = computeLeg(activeGraph, wpA, wpB, i, options)
    for (const seg of candidate.segments) {
      seg.index = allSegments.length
      if (wpA.completed && wpB.completed) seg.completed = true
      allSegments.push(seg)
    }
    allWarnings.push(...warnings)
    totalDist += candidate.totalDist
    totalWalkDist += candidate.totalWalkDist
    totalDur += candidate.totalDurationSec
    totalCost += candidate.totalCostAdena
    gkHops += candidate.gatekeeperHops
    soeUses += candidate.soeUses
    if (candidate.hasUnverified) hasUnverified = true
    if (!candidate.reachable) allReachable = false
  }

  const computeTimeMs = Math.max(
    0.1,
    Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2)),
  )

  const result: NavRouteResult = {
    id: `kaos-route-${activeGraph.mode}-${options.mode}-${Math.abs(hashString(cacheKey)).toString(36)}`,
    mode: options.mode,
    found: allSegments.length > 0,
    reachable: allReachable && allSegments.length > 0,
    hasUnverifiedSegments: hasUnverified,
    segments: allSegments,
    waypoints,
    totalDistanceUnits: Math.round(totalDist),
    totalWalkDistanceUnits: Math.round(totalWalkDist),
    totalDurationSeconds: Math.round(totalDur),
    totalCostAdena: Math.round(totalCost),
    gatekeeperHops: gkHops,
    soeUses,
    precisionSummary: !allReachable
      ? hasUnverified && allSegments.some((s) => s.type !== 'unverified')
        ? 'partial-unverified'
        : 'unreachable'
      : hasUnverified
        ? 'partial-unverified'
        : 'verified',
    warnings: allWarnings,
    computeTimeMs,
    graphStats: {
      network: activeGraph.mode,
      vertices: activeGraph.vertexCount,
      edges: activeGraph.edgeCount,
      geodataSource: activeGraph.geodataSource,
    },
  }

  routeCache.set(cacheKey, result)
  if (routeCache.size > MAX_ROUTE_CACHE) {
    const oldest = routeCache.keys().next().value
    if (oldest) routeCache.delete(oldest)
  }

  return result
}

function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h
}

/**
 * Compare multiple navigation strategies side-by-side for the same waypoints.
 */
export function compareRouteModes(
  graphs: { roads: DecodedNavGraph; shortest?: DecodedNavGraph },
  waypoints: NavWaypoint[],
  baseOptions: NavOptions,
  modes: NavMode[] = ['roads', 'shortest', 'fastest', 'cheapest', 'walk-only', 'walk-gk', 'walk-gk-soe'],
): NavModeComparison[] {
  return modes.map((mode) => {
    const r = computeMultiStopRoute(graphs, waypoints, { ...baseOptions, mode })
    return {
      mode,
      found: r.found,
      reachable: r.reachable,
      totalDistanceUnits: r.totalDistanceUnits,
      totalWalkDistanceUnits: r.totalWalkDistanceUnits,
      totalDurationSeconds: r.totalDurationSeconds,
      totalCostAdena: r.totalCostAdena,
      gatekeeperHops: r.gatekeeperHops,
      soeUses: r.soeUses,
      hasUnverifiedSegments: r.hasUnverifiedSegments,
    }
  })
}

/**
 * Deterministic JSON contract export for KAOS Video Engine (D:\KAOS-Video-Engine).
 */
export function exportRouteForVideoEngine(
  route: NavRouteResult,
  title: string,
): VideoEngineRouteContract {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  const touch = (p: WorldPoint3D) => {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
    if (p.z < minZ) minZ = p.z
    if (p.z > maxZ) maxZ = p.z
  }

  const waypoints = route.waypoints.map((wp, index) => {
    const world: WorldPoint3D = { x: wp.worldX, y: wp.worldY, z: wp.worldZ ?? -3400 }
    touch(world)
    const mp = worldToMapPercent(world.x, world.y, ADEN_C6_CALIBRATION)
    return {
      index,
      id: wp.id,
      label: wp.label,
      kind: wp.kind ?? 'stop',
      world,
      mapPct: { x: Number(mp.mapX.toFixed(5)), y: Number(mp.mapY.toFixed(5)) },
      ...(wp.stepOrders?.length ? { stepOrders: wp.stepOrders } : {}),
    }
  })

  const segments = route.segments.map((seg) => {
    for (const p of seg.points) touch(p)
    return {
      index: seg.index,
      type: seg.type,
      label: seg.label,
      precision: seg.precision,
      distanceUnits: seg.distanceUnits,
      durationSeconds: seg.durationSeconds,
      costAdena: seg.costAdena,
      ...(seg.gatekeeperName ? { gatekeeperName: seg.gatekeeperName } : {}),
      ...(seg.soeTownName ? { soeTownName: seg.soeTownName } : {}),
      pointsWorld: seg.points.map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        z: Math.round(p.z),
      })),
      pointsMapPct: seg.points.map((p) => {
        const mp = worldToMapPercent(p.x, p.y, ADEN_C6_CALIBRATION)
        return { x: Number(mp.mapX.toFixed(5)), y: Number(mp.mapY.toFixed(5)) }
      }),
    }
  })

  // Build deterministic camera keyframes across the route duration (normalized to 30s demo or real ETA)
  const totalSec = Math.max(1, route.totalDurationSeconds)
  const keyframes: VideoEngineRouteContract['cameraKeyframes'] = []
  let elapsed = 0
  for (let i = 0; i < route.segments.length; i++) {
    const seg = route.segments[i]
    const startPt = seg.points[0] ?? seg.from
    const mp = worldToMapPercent(startPt.x, startPt.y, ADEN_C6_CALIBRATION)
    keyframes.push({
      timeSec: Number(elapsed.toFixed(2)),
      progress01: Number(Math.min(1, elapsed / totalSec).toFixed(4)),
      focusWorld: { x: Math.round(startPt.x), y: Math.round(startPt.y), z: Math.round(startPt.z) },
      focusMapPct: { x: Number(mp.mapX.toFixed(5)), y: Number(mp.mapY.toFixed(5)) },
      recommendedZoom: seg.type === 'teleport' || seg.type === 'soe' ? 1.8 : 3.0,
      event: `segment-start:${seg.type}:${seg.label}`,
    })
    elapsed += Math.max(1, seg.durationSeconds)
  }
  const lastSeg = route.segments[route.segments.length - 1]
  if (lastSeg) {
    const endPt = lastSeg.points[lastSeg.points.length - 1] ?? lastSeg.to
    const mp = worldToMapPercent(endPt.x, endPt.y, ADEN_C6_CALIBRATION)
    keyframes.push({
      timeSec: Number(elapsed.toFixed(2)),
      progress01: 1,
      focusWorld: { x: Math.round(endPt.x), y: Math.round(endPt.y), z: Math.round(endPt.z) },
      focusMapPct: { x: Number(mp.mapX.toFixed(5)), y: Number(mp.mapY.toFixed(5)) },
      recommendedZoom: 3.2,
      event: 'destination-arrived',
    })
  }

  return {
    schemaVersion: '1.0.0',
    contract: 'kaos-video-engine-route-v1',
    exportedAt: new Date().toISOString(),
    chronicle: 'Interlude C6',
    routeId: route.id,
    title,
    mode: route.mode,
    summary: {
      totalDistanceUnits: route.totalDistanceUnits,
      totalWalkDistanceUnits: route.totalWalkDistanceUnits,
      totalDurationSeconds: route.totalDurationSeconds,
      totalCostAdena: route.totalCostAdena,
      gatekeeperHops: route.gatekeeperHops,
      soeUses: route.soeUses,
      precisionSummary: route.precisionSummary,
    },
    boundsWorld: {
      minX: Number.isFinite(minX) ? Math.round(minX) : 0,
      maxX: Number.isFinite(maxX) ? Math.round(maxX) : 0,
      minY: Number.isFinite(minY) ? Math.round(minY) : 0,
      maxY: Number.isFinite(maxY) ? Math.round(maxY) : 0,
      minZ: Number.isFinite(minZ) ? Math.round(minZ) : -3400,
      maxZ: Number.isFinite(maxZ) ? Math.round(maxZ) : -3400,
    },
    waypoints,
    segments,
    cameraKeyframes: keyframes,
  }
}

export function formatEtaDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rem = s % 60
  if (m < 60) return rem > 0 ? `${m}m ${rem}s` : `${m}m`
  const h = Math.floor(m / 60)
  const remM = m % 60
  return `${h}h ${remM}m`
}
