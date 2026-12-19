/**
 * KAOS Navigation Web Worker — Offloads KAOSNV01 binary decoding & A-Star / Dijkstra pathfinding
 * so the main UI thread maintains 60 FPS during route calculation and animation.
 */
import { decodeKaosNavBinary, maybeGunzip } from './kaosNavDecoder'
import { compareRouteModes, computeMultiStopRoute } from './navigationEngine'
import type {
  DecodedNavGraph,
  NavMode,
  NavModeComparison,
  NavOptions,
  NavRouteResult,
  NavWaypoint,
} from './navigationTypes'

type WorkerRequest =
  | {
      id: number
      type: 'compute-route'
      waypoints: NavWaypoint[]
      options: NavOptions
      compare?: boolean
    }
  | {
      id: number
      type: 'warmup'
      includeShortest?: boolean
    }

type WorkerResponse =
  | {
      id: number
      ok: true
      type: 'compute-route'
      route: NavRouteResult
      comparisons?: NavModeComparison[]
    }
  | {
      id: number
      ok: true
      type: 'warmup'
      stats: { roadsVertices: number; roadsEdges: number; shortestLoaded: boolean }
    }
  | {
      id: number
      ok: false
      error: string
    }

let roadsGraph: DecodedNavGraph | null = null
let shortestGraph: DecodedNavGraph | null = null
let roadsPromise: Promise<DecodedNavGraph> | null = null
let shortestPromise: Promise<DecodedNavGraph> | null = null

async function loadGraph(mode: 'roads' | 'shortest'): Promise<DecodedNavGraph> {
  if (mode === 'roads' && roadsGraph) return roadsGraph
  if (mode === 'shortest' && shortestGraph) return shortestGraph

  if (mode === 'roads') {
    if (!roadsPromise) {
      roadsPromise = fetchAndDecode('/assets/navigation/kaos-nav-roads.bin.gz').then((g) => {
        roadsGraph = g
        return g
      })
    }
    return roadsPromise
  }

  if (!shortestPromise) {
    shortestPromise = fetchAndDecode('/assets/navigation/kaos-nav-shortest.bin.gz').then((g) => {
      shortestGraph = g
      return g
    })
  }
  return shortestPromise
}

async function fetchAndDecode(url: string): Promise<DecodedNavGraph> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Falha ao carregar grafo de navegação (${res.status}): ${url}`)
  }
  const buf = await res.arrayBuffer()
  const raw = await maybeGunzip(buf)
  return decodeKaosNavBinary(raw)
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data
  try {
    if (msg.type === 'warmup') {
      const roads = await loadGraph('roads')
      if (msg.includeShortest) {
        await loadGraph('shortest')
      }
      const reply: WorkerResponse = {
        id: msg.id,
        ok: true,
        type: 'warmup',
        stats: {
          roadsVertices: roads.vertexCount,
          roadsEdges: roads.edgeCount,
          shortestLoaded: Boolean(shortestGraph),
        },
      }
      self.postMessage(reply)
      return
    }

    if (msg.type === 'compute-route') {
      const roads = await loadGraph('roads')
      const needsShortest = msg.options.mode === 'shortest' || Boolean(msg.compare)
      const shortest = needsShortest ? await loadGraph('shortest') : undefined
      const graphs = { roads, shortest }

      const route = computeMultiStopRoute(graphs, msg.waypoints, msg.options)
      const comparisons = msg.compare
        ? compareRouteModes(
            graphs,
            msg.waypoints,
            msg.options,
            ['roads', 'shortest', 'fastest', 'cheapest', 'walk-only', 'walk-gk', 'walk-gk-soe'] as NavMode[],
          )
        : undefined

      const reply: WorkerResponse = {
        id: msg.id,
        ok: true,
        type: 'compute-route',
        route,
        comparisons,
      }
      self.postMessage(reply)
    }
  } catch (err) {
    const reply: WorkerResponse = {
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
    self.postMessage(reply)
  }
}
