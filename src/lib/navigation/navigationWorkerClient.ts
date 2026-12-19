/**
 * KAOS Navigation Worker Client + On-Demand Terrain Loader
 * Provides async route calculation via Web Worker (with cancellation and main-thread fallback)
 * and lazy-loads the 156-tile Interlude C6 terrain heightmap overview ONLY when Terrain/3D mode is activated.
 */
import {
  decodeKaosNavBinary,
  decodeTerrainOverviewJson,
  maybeGunzip,
} from './kaosNavDecoder'
import { compareRouteModes, computeMultiStopRoute } from './navigationEngine'
import type {
  DecodedNavGraph,
  DecodedTerrainOverview,
  NavModeComparison,
  NavOptions,
  NavRouteResult,
  NavWaypoint,
} from './navigationTypes'

interface PendingCall {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
}

let workerInstance: Worker | null = null
let nextRequestId = 1
const pending = new Map<number, PendingCall>()

// Main-thread fallback cache (for environments without Web Worker, e.g., jsdom tests)
let fallbackRoads: DecodedNavGraph | null = null
let fallbackShortest: DecodedNavGraph | null = null

// Terrain cache (loaded strictly on demand when Terrain or 3D mode is requested)
let terrainCache: DecodedTerrainOverview | null = null
let terrainPromise: Promise<DecodedTerrainOverview> | null = null

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null
  if (workerInstance) return workerInstance
  try {
    workerInstance = new Worker(new URL('./navigation.worker.ts', import.meta.url), {
      type: 'module',
    })
    workerInstance.onmessage = (ev: MessageEvent) => {
      const data = ev.data as { id: number; ok: boolean; error?: string }
      const entry = pending.get(data.id)
      if (!entry) return
      pending.delete(data.id)
      if (data.ok) entry.resolve(data)
      else entry.reject(new Error(data.error || 'Erro no worker de navegação'))
    }
    workerInstance.onerror = (ev) => {
      for (const [, call] of pending) {
        call.reject(new Error(ev.message || 'Falha no worker de navegação'))
      }
      pending.clear()
      workerInstance = null
    }
    return workerInstance
  } catch {
    return null
  }
}

async function fetchDecodeFallback(url: string): Promise<DecodedNavGraph> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Falha ao carregar ${url} (${res.status})`)
  const raw = await maybeGunzip(await res.arrayBuffer())
  return decodeKaosNavBinary(raw)
}

export async function computeNavigationRouteAsync(
  waypoints: NavWaypoint[],
  options: NavOptions,
  config: { compare?: boolean; signal?: AbortSignal } = {},
): Promise<{ route: NavRouteResult; comparisons?: NavModeComparison[] }> {
  if (config.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  const worker = getWorker()
  if (worker) {
    const id = nextRequestId++
    return await new Promise((resolve, reject) => {
      const onAbort = () => {
        pending.delete(id)
        reject(new DOMException('Aborted', 'AbortError'))
      }
      config.signal?.addEventListener('abort', onAbort, { once: true })

      pending.set(id, {
        resolve: (val) => {
          config.signal?.removeEventListener('abort', onAbort)
          const r = val as { route: NavRouteResult; comparisons?: NavModeComparison[] }
          resolve({ route: r.route, comparisons: r.comparisons })
        },
        reject: (err) => {
          config.signal?.removeEventListener('abort', onAbort)
          reject(err)
        },
      })

      worker.postMessage({
        id,
        type: 'compute-route',
        waypoints,
        options,
        compare: Boolean(config.compare),
      })
    })
  }

  // Main-thread fallback
  if (!fallbackRoads) {
    fallbackRoads = await fetchDecodeFallback('/assets/navigation/kaos-nav-roads.bin.gz')
  }
  const needShortest = options.mode === 'shortest' || Boolean(config.compare)
  if (needShortest && !fallbackShortest) {
    fallbackShortest = await fetchDecodeFallback('/assets/navigation/kaos-nav-shortest.bin.gz')
  }
  const graphs = { roads: fallbackRoads, shortest: fallbackShortest ?? undefined }
  const route = computeMultiStopRoute(graphs, waypoints, options)
  const comparisons = config.compare ? compareRouteModes(graphs, waypoints, options) : undefined
  return { route, comparisons }
}

/**
 * Lazy-load the 156-tile C6 terrain heightmap overview (249 KB gzipped) ONLY when Terrain or 3D mode is active.
 */
export async function loadTerrainOverview(): Promise<DecodedTerrainOverview> {
  if (terrainCache) return terrainCache
  if (!terrainPromise) {
    terrainPromise = (async () => {
      const res = await fetch('/assets/navigation/kaos-terrain-overview.json.gz')
      if (!res.ok) {
        throw new Error(`Falha ao carregar terreno C6 (${res.status})`)
      }
      const raw = await maybeGunzip(await res.arrayBuffer())
      const text = new TextDecoder('utf-8').decode(new Uint8Array(raw))
      const parsed = JSON.parse(text)
      terrainCache = decodeTerrainOverviewJson(parsed)
      return terrainCache
    })()
  }
  return terrainPromise
}
