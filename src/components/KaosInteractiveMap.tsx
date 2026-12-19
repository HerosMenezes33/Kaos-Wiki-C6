import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GpsPlaybackBar } from './map/GpsPlaybackBar'
import { GpsRouteOverlay } from './map/GpsRouteOverlay'
import { TerrainCanvasRenderer } from './map/TerrainCanvasRenderer'
import { ItemIcon, LocationBackdrop } from './visual/KaosVisualKit'
import type { AuthSession } from '../lib/authRbac'
import { useI18n } from '../lib/i18nContext'
import {
  buildUnifiedMapMarkers,
  clusterMarkers,
  getAccessibleLayers,
  LAYER_BY_ID,
  loadMapManagerState,
  mapCatalog,
  mapPercentToWorld,
  PRECISION_LABELS,
  worldToMapPercent,
  type MapLayerId,
  type MapMarker,
} from '../lib/mapEngine'
import {
  exportRouteForVideoEngine,
  formatEtaDuration,
} from '../lib/navigation/navigationEngine'
import { getNavUiCopy } from '../lib/navigation/navigationI18n'
import {
  DEFAULT_NAV_OPTIONS,
  type DecodedTerrainOverview,
  type MapViewMode,
  type NavMode,
  type NavModeComparison,
  type NavOptions,
  type NavRouteResult,
  type NavWaypoint,
} from '../lib/navigation/navigationTypes'
import {
  computeNavigationRouteAsync,
  loadTerrainOverview,
} from '../lib/navigation/navigationWorkerClient'
import { useGpsPlayback } from '../lib/navigation/useGpsPlayback'
import { INTERLUDE_TELEPORT_NODES } from '../lib/teleportPlanner'
import { useToast } from '../lib/toastContext'

const World3DExplorer = lazy(() =>
  import('./map/World3DExplorer').then((m) => ({ default: m.World3DExplorer })),
)

const MAP_FAVS_KEY = 'kaos-atlas:map-favorites:v1'
const MAP_ROUTE_KEY = 'kaos-atlas:map-route:v1'

const ALL_NAV_MODES: NavMode[] = [
  'roads',
  'shortest',
  'fastest',
  'cheapest',
  'walk-only',
  'walk-gk',
  'walk-gk-soe',
]

function loadIdList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

function markerToWaypoint(m: MapMarker, kind: NavWaypoint['kind'] = 'stop'): NavWaypoint {
  return {
    id: `wp-${m.id}`,
    label: m.name,
    worldX: m.worldX ?? 0,
    worldY: m.worldY ?? 0,
    worldZ: m.worldZ ?? -3400,
    kind,
    entitySlug: m.entitySlug,
    npcId: m.canonicalNpcId,
    precision: m.precision,
  }
}

export interface KaosInteractiveMapProps {
  session?: AuthSession
  initialEntitySlug?: string
  initialLayers?: MapLayerId[]
  initialWaypoints?: NavWaypoint[]
  initialNavMode?: NavMode
  initialViewMode?: MapViewMode
  autoStartPlayback?: boolean
  compact?: boolean
  onNavigate?: (to: string) => void
}

export function KaosInteractiveMap({
  session,
  initialEntitySlug,
  initialLayers,
  initialWaypoints,
  initialNavMode = 'roads',
  initialViewMode = '2d',
  autoStartPlayback = true,
  compact = false,
  onNavigate,
}: KaosInteractiveMapProps) {
  const { locale } = useI18n()
  const navT = getNavUiCopy(locale)
  const { pushToast } = useToast()
  const stageContainerRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)

  const managerState = useMemo(() => loadMapManagerState(), [])
  const activeConfig = managerState.published
  const accessibleLayers = useMemo(
    () => getAccessibleLayers(session).filter((l) => !activeConfig.disabledLayers.includes(l.id)),
    [session, activeConfig.disabledLayers],
  )

  const [activeLayers, setActiveLayers] = useState<MapLayerId[]>(
    initialLayers ?? ['monsters', 'cities', 'raid-bosses', 'gatekeepers'],
  )
  const [query, setQuery] = useState('')
  const [minLevel, setMinLevel] = useState(0)
  const [maxLevel, setMaxLevel] = useState(85)
  const [showLabelsOverlay, setShowLabelsOverlay] = useState(true)
  const [selectedRegionSlug, setSelectedRegionSlug] = useState<string>('')
  const [selectedDungeonId, setSelectedDungeonId] = useState<string>('')
  const [selectedFloorOrder, setSelectedFloorOrder] = useState<number>(1)

  // View Mode: 2D | Terrain (156-tile C6 heightmap) | 3D (WebGL)
  const [viewMode, setViewMode] = useState<MapViewMode>(initialViewMode)
  const [terrainData, setTerrainData] = useState<DecodedTerrainOverview | null>(null)
  const [terrainLoading, setTerrainLoading] = useState(false)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [layersCollapsed, setLayersCollapsed] = useState(true)
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number; z: number } | null>(null)

  const [favorites, setFavorites] = useState<string[]>(() => loadIdList(MAP_FAVS_KEY))
  const [routeIds, setRouteIds] = useState<string[]>(() => loadIdList(MAP_ROUTE_KEY))
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null)

  // KAOS GPS Navigation State
  const [gpsOpen, setGpsOpen] = useState(!compact || Boolean(initialWaypoints?.length))
  const [gpsWaypoints, setGpsWaypoints] = useState<NavWaypoint[]>(() => initialWaypoints ?? [])
  const [clickPickTarget, setClickPickTarget] = useState<'origin' | 'destination' | null>(null)
  const [navOptions, setNavOptions] = useState<NavOptions>(() => ({
    ...DEFAULT_NAV_OPTIONS,
    mode: initialNavMode,
  }))
  const [activeRoute, setActiveRoute] = useState<NavRouteResult | null>(null)
  const [modeComparisons, setModeComparisons] = useState<NavModeComparison[] | null>(null)
  const [showCompare, setShowCompare] = useState(false)
  const [routingBusy, setRoutingBusy] = useState(false)
  const [routingError, setRoutingError] = useState<string | null>(null)
  const [recalcTick, setRecalcTick] = useState(0)

  const allMarkers = useMemo(
    () =>
      buildUnifiedMapMarkers({
        session,
        calibration: activeConfig.calibration,
        customMarkers: activeConfig.customMarkers,
      }),
    [session, activeConfig.calibration, activeConfig.customMarkers],
  )

  // Quick presets list (18 C6 towns/dungeons from INTERLUDE_TELEPORT_NODES + positioned markers)
  const presetHubs = useMemo(() => {
    return INTERLUDE_TELEPORT_NODES.map((n) => ({
      id: `hub-${n.id}`,
      label: n.name,
      worldX: n.worldX,
      worldY: n.worldY,
      worldZ: -3400,
      kind: n.kind === 'dungeon' ? ('dungeon' as const) : ('town' as const),
    }))
  }, [])

  // Detect active theme for Terrain canvas palette
  const currentTheme: 'dark' | 'light' =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
      ? 'light'
      : 'dark'

  // Sync external initialWaypoints when prop changes
  useEffect(() => {
    if (initialWaypoints && initialWaypoints.length > 0) {
      setGpsWaypoints(initialWaypoints)
      setGpsOpen(true)
    }
  }, [initialWaypoints])

  // Lazy-load 156-tile C6 Terrain heightmap ONLY when Terrain or 3D mode is activated
  useEffect(() => {
    if (viewMode === '2d' || terrainData) return
    let cancelled = false
    setTerrainLoading(true)
    loadTerrainOverview()
      .then((data) => {
        if (!cancelled) setTerrainData(data)
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast(err instanceof Error ? err.message : 'Falha ao carregar terreno C6', { tone: 'error' })
          setViewMode('2d')
        }
      })
      .finally(() => {
        if (!cancelled) setTerrainLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [viewMode, terrainData, pushToast])

  // Deep-link initial entity focus (monster, quest, zone, city, raid)
  useEffect(() => {
    if (!initialEntitySlug) return
    const found = allMarkers.find(
      (m) =>
        m.entitySlug === initialEntitySlug ||
        m.id === initialEntitySlug ||
        m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === initialEntitySlug.toLowerCase(),
    )
    if (found) {
      setSelectedMarkerId(found.id)
      const neededLayer = found.layers[0]
      if (neededLayer) {
        setActiveLayers((prev) => (prev.includes(neededLayer) ? prev : [...prev, neededLayer]))
      }
      if (found.mapX !== null && found.mapY !== null) {
        setZoom(2.2)
        setPan({
          x: (0.5 - found.mapX) * 260,
          y: (0.5 - found.mapY) * 260,
        })
      }
    }
  }, [initialEntitySlug, allMarkers])

  const filteredMarkers = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    const enabledSet = new Set(activeLayers.filter((id) => accessibleLayers.some((l) => l.id === id)))
    return allMarkers.filter((m) => {
      if (!m.layers.some((l) => enabledSet.has(l))) return false
      if (m.level !== undefined && (m.level < minLevel || m.level > maxLevel)) return false
      if (q) {
        const hay = `${m.name} ${m.subtitle} ${m.entityType} ${(m.dropSummary ?? []).join(' ')} ${(m.spoilSummary ?? []).join(' ')}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allMarkers, activeLayers, accessibleLayers, minLevel, maxLevel, query])

  const positionedMarkers = useMemo(
    () => filteredMarkers.filter((m) => m.mapX !== null && m.mapY !== null),
    [filteredMarkers],
  )
  const unknownCoordMarkers = useMemo(
    () => filteredMarkers.filter((m) => m.mapX === null || m.mapY === null),
    [filteredMarkers],
  )

  const clusters = useMemo(
    () => clusterMarkers(positionedMarkers, zoom, compact ? 0.05 : 0.036),
    [positionedMarkers, zoom, compact],
  )

  const selectedMarker: MapMarker | null = useMemo(() => {
    if (selectedMarkerId) {
      const hit = allMarkers.find((m) => m.id === selectedMarkerId)
      if (hit) return hit
    }
    return filteredMarkers[0] ?? null
  }, [selectedMarkerId, allMarkers, filteredMarkers])

  const activeDungeon = useMemo(
    () => mapCatalog.multiFloorDungeons.find((d) => d.id === selectedDungeonId) ?? null,
    [selectedDungeonId],
  )

  const activeFloor = useMemo(() => {
    if (!activeDungeon) return null
    return activeDungeon.floors.find((f) => f.order === selectedFloorOrder) ?? activeDungeon.floors[0] ?? null
  }, [activeDungeon, selectedFloorOrder])

  const routeMarkers = useMemo(
    () =>
      routeIds
        .map((id) => allMarkers.find((m) => m.id === id))
        .filter((m): m is MapMarker => Boolean(m && m.mapX !== null && m.mapY !== null)),
    [routeIds, allMarkers],
  )

  // Effective waypoints fed into the A*/Dijkstra Web Worker (explicit GPS planner OR legacy custom routeIds)
  const effectiveWaypoints: NavWaypoint[] = useMemo(() => {
    if (gpsWaypoints.length >= 2) return gpsWaypoints
    if (routeMarkers.length >= 2) {
      return routeMarkers.map((rm, idx) =>
        markerToWaypoint(rm, idx === 0 ? 'origin' : idx === routeMarkers.length - 1 ? 'destination' : 'stop'),
      )
    }
    return gpsWaypoints
  }, [gpsWaypoints, routeMarkers])

  // Compute route asynchronously inside Web Worker whenever waypoints or options change
  useEffect(() => {
    if (effectiveWaypoints.length < 2) {
      setActiveRoute(null)
      setModeComparisons(null)
      setRoutingError(null)
      return
    }

    const controller = new AbortController()
    setRoutingBusy(true)
    setRoutingError(null)

    computeNavigationRouteAsync(effectiveWaypoints, navOptions, {
      compare: showCompare,
      signal: controller.signal,
    })
      .then(({ route, comparisons }) => {
        setActiveRoute(route)
        if (comparisons) setModeComparisons(comparisons)
      })
      .catch((err) => {
        if ((err as DOMException)?.name === 'AbortError') return
        setRoutingError(err instanceof Error ? err.message : 'Erro ao calcular rota')
      })
      .finally(() => {
        if (!controller.signal.aborted) setRoutingBusy(false)
      })

    return () => controller.abort()
  }, [effectiveWaypoints, navOptions, showCompare, recalcTick])

  const focusPoint = useCallback((mapX: number, mapY: number, nextZoom = 2.4) => {
    const canvasEl = viewportRef.current?.querySelector('.map-canvas-transform') as HTMLElement | null
    const w = canvasEl?.offsetWidth || 428
    const h = canvasEl?.offsetHeight || 620
    setZoom(nextZoom)
    setPan({
      x: Math.round((0.5 - mapX) * w * nextZoom),
      y: Math.round((0.5 - mapY) * h * nextZoom),
    })
  }, [])

  const fitActiveRoute = useCallback(() => {
    if (!activeRoute || activeRoute.waypoints.length === 0) return
    const pts = activeRoute.segments.flatMap((s) => s.points)
    const source = pts.length > 0
      ? pts
      : activeRoute.waypoints.map((w) => ({ x: w.worldX, y: w.worldY, z: w.worldZ ?? -3400 }))

    let minMx = 1
    let maxMx = 0
    let minMy = 1
    let maxMy = 0
    for (const p of source) {
      const mp = worldToMapPercent(p.x, p.y, activeConfig.calibration)
      if (mp.mapX < minMx) minMx = mp.mapX
      if (mp.mapX > maxMx) maxMx = mp.mapX
      if (mp.mapY < minMy) minMy = mp.mapY
      if (mp.mapY > maxMy) maxMy = mp.mapY
    }
    const span = Math.max(0.05, maxMx - minMx, maxMy - minMy)
    const nextZoom = Math.max(1.2, Math.min(5, Number((0.68 / span).toFixed(2))))
    const cx = (minMx + maxMx) / 2
    const cy = (minMy + maxMy) / 2
    focusPoint(cx, cy, nextZoom)
  }, [activeRoute, activeConfig.calibration, focusPoint])

  // Auto-follow camera callback synced with animated GPS beacon
  const handleCameraFollow = useCallback(
    (mapX: number, mapY: number) => {
      const canvasEl = viewportRef.current?.querySelector('.map-canvas-transform') as HTMLElement | null
      const w = canvasEl?.offsetWidth || 428
      const h = canvasEl?.offsetHeight || 620
      const targetZoom = Math.max(zoom, 2.2)
      setPan({
        x: Math.round((0.5 - mapX) * w * targetZoom),
        y: Math.round((0.5 - mapY) * h * targetZoom),
      })
    },
    [zoom],
  )

  const playback = useGpsPlayback({
    route: activeRoute,
    calibration: activeConfig.calibration,
    autoStart: autoStartPlayback,
    initialSpeedMultiplier: 2,
    onCameraFollow: handleCameraFollow,
  })

  // Helpers to set Origin / Destination / Stops cleanly
  const setOriginWaypoint = useCallback((wp: NavWaypoint) => {
    setGpsOpen(true)
    setGpsWaypoints((prev) => {
      if (prev.length === 0) return [{ ...wp, kind: 'origin' }]
      if (prev.length === 1) return [{ ...wp, kind: 'origin' }, { ...prev[0], kind: 'destination' }]
      return [{ ...wp, kind: 'origin' }, ...prev.slice(1)]
    })
  }, [])

  const setDestinationWaypoint = useCallback((wp: NavWaypoint) => {
    setGpsOpen(true)
    setGpsWaypoints((prev) => {
      if (prev.length === 0) {
        // Default origin to Giran Castle Town so user immediately gets a real calculated route
        const giran = INTERLUDE_TELEPORT_NODES.find((n) => n.id === 'giran') ?? INTERLUDE_TELEPORT_NODES[0]
        return [
          {
            id: `hub-${giran.id}`,
            label: giran.name,
            worldX: giran.worldX,
            worldY: giran.worldY,
            worldZ: -3400,
            kind: 'origin',
          },
          { ...wp, kind: 'destination' },
        ]
      }
      if (prev.length === 1) return [prev[0], { ...wp, kind: 'destination' }]
      return [...prev.slice(0, prev.length - 1), { ...wp, kind: 'destination' }]
    })
  }, [])

  const addIntermediateStop = useCallback((wp: NavWaypoint) => {
    setGpsOpen(true)
    setGpsWaypoints((prev) => {
      if (prev.length < 2) return [...prev, { ...wp, kind: 'stop' }]
      return [...prev.slice(0, prev.length - 1), { ...wp, kind: 'stop' }, prev[prev.length - 1]]
    })
  }, [])

  const swapOriginDestination = () => {
    setGpsWaypoints((prev) => (prev.length >= 2 ? [...prev].reverse() : prev))
  }

  const clearGpsRoute = () => {
    setGpsWaypoints([])
    setActiveRoute(null)
    setModeComparisons(null)
    setClickPickTarget(null)
  }

  const handleExportVideoJson = () => {
    if (!activeRoute) return
    const title =
      activeRoute.waypoints.length >= 2
        ? `${activeRoute.waypoints[0].label} -> ${activeRoute.waypoints[activeRoute.waypoints.length - 1].label}`
        : 'KAOS Route'
    const contract = exportRouteForVideoEngine(activeRoute, title)
    const json = JSON.stringify(contract, null, 2)
    try {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `kaos-video-route-${activeRoute.id}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      // ignore in headless/jsdom
    }
    try {
      navigator.clipboard?.writeText(json)
    } catch {
      // ignore
    }
    pushToast(
      `Contrato KAOS Video Engine exportado (${contract.segments.length} segmentos · ${contract.cameraKeyframes.length} keyframes).`,
      { tone: 'success' },
    )
  }

  const copyCoords = (x: number, y: number, z = -3400) => {
    const text = `/loc ${Math.round(x)} ${Math.round(y)} ${Math.round(z)}`
    navigator.clipboard?.writeText(text).catch(() => {})
    pushToast(`${navT.coordsCopied} (${text})`, { tone: 'info' })
  }

  const toggleLayer = (id: MapLayerId) => {
    setActiveLayers((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]))
  }

  const handleSelectRegion = (slug: string) => {
    setSelectedRegionSlug(slug)
    setSelectedDungeonId('')
    if (!slug) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
      return
    }
    const reg = mapCatalog.regions.find((r) => r.slug === slug)
    if (reg && reg.mapX !== null && reg.mapY !== null) {
      focusPoint(reg.mapX, reg.mapY, 2.4)
      setSelectedMarkerId(`city-${reg.slug}`)
    }
  }

  const handleSelectDungeon = (dungeonId: string) => {
    setSelectedDungeonId(dungeonId)
    setSelectedRegionSlug('')
    const d = mapCatalog.multiFloorDungeons.find((x) => x.id === dungeonId)
    if (!d) return
    setSelectedFloorOrder(d.floors[0]?.order ?? 1)
    if (d.entrance) {
      focusPoint(d.entrance.mapX, d.entrance.mapY, 2.6)
    }
  }

  const toggleFavorite = (marker: MapMarker) => {
    setFavorites((prev) => {
      const exists = prev.includes(marker.id)
      const next = exists ? prev.filter((x) => x !== marker.id) : [marker.id, ...prev]
      try {
        window.localStorage.setItem(MAP_FAVS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      pushToast(exists ? `${marker.name} removido dos favoritos do mapa.` : `${marker.name} salvo nos favoritos do mapa.`, { tone: 'info' })
      return next
    })
  }

  const toggleRoute = (marker: MapMarker) => {
    setRouteIds((prev) => {
      const exists = prev.includes(marker.id)
      const next = exists ? prev.filter((x) => x !== marker.id) : [...prev, marker.id]
      try {
        window.localStorage.setItem(MAP_ROUTE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      pushToast(exists ? `${marker.name} removido da rota.` : `${marker.name} adicionado à rota personalizada.`, { tone: 'success' })
      return next
    })
  }

  const handleReset = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setSelectedRegionSlug('')
    setSelectedDungeonId('')
  }

  const toggleFullscreen = async () => {
    const el = stageContainerRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen()
        setIsFullscreen(true)
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen()
        setIsFullscreen(false)
      } else {
        setIsFullscreen((v) => !v)
      }
    } catch {
      setIsFullscreen((v) => !v)
    }
  }

  const computeWorldFromPointerEvent = (e: React.MouseEvent): { x: number; y: number; z: number } | null => {
    const stageEl = viewportRef.current?.querySelector('.map-canvas-transform') as HTMLElement | null
    if (!stageEl) return null
    const rect = stageEl.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const mx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const my = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    const w = mapPercentToWorld(mx, my, activeConfig.calibration)
    return { x: w.worldX, y: w.worldY, z: -3400 }
  }

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || viewMode === '3d') return
    setDragging(true)
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false }
  }

  const onMouseMove = (e: React.MouseEvent) => {
    if (viewMode !== '3d') {
      const wc = computeWorldFromPointerEvent(e)
      if (wc) setCursorWorld(wc)
    }
    if (!dragging || !dragOriginRef.current) return
    const dx = e.clientX - dragOriginRef.current.x
    const dy = e.clientY - dragOriginRef.current.y
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragOriginRef.current.moved = true
    setPan({ x: dragOriginRef.current.panX + dx, y: dragOriginRef.current.panY + dy })
  }

  const onMouseUp = (e: React.MouseEvent) => {
    const wasClick = dragOriginRef.current && !dragOriginRef.current.moved
    setDragging(false)
    dragOriginRef.current = null
    if (wasClick && clickPickTarget && viewMode !== '3d') {
      const wc = computeWorldFromPointerEvent(e)
      if (wc) {
        const customWp: NavWaypoint = {
          id: `custom-${Date.now()}`,
          label: `Ponto (${wc.x}, ${wc.y})`,
          worldX: wc.x,
          worldY: wc.y,
          worldZ: wc.z,
          kind: clickPickTarget,
        }
        if (clickPickTarget === 'origin') setOriginWaypoint(customWp)
        else setDestinationWaypoint(customWp)
        setClickPickTarget(null)
      }
    }
  }

  const onWheel = (e: React.WheelEvent) => {
    if (viewMode === '3d') return
    if (!e.ctrlKey && !e.shiftKey) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.35 : -0.35
    setZoom((z) => Math.max(1, Math.min(5, Number((z + delta).toFixed(2)))))
  }

  const focusWorldFor3D = useMemo(() => {
    if (selectedMarker?.worldX != null && selectedMarker?.worldY != null) {
      return { x: selectedMarker.worldX, y: selectedMarker.worldY, z: selectedMarker.worldZ ?? -3400 }
    }
    if (gpsWaypoints[0]) {
      return { x: gpsWaypoints[0].worldX, y: gpsWaypoints[0].worldY, z: gpsWaypoints[0].worldZ ?? -3400 }
    }
    return { x: 83400, y: 148000, z: -3400 } // Giran Castle Town default
  }, [selectedMarker, gpsWaypoints])

  return (
    <div
      ref={stageContainerRef}
      className={`kaos-map-engine ${compact ? 'is-compact' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
      role="region"
      aria-label="KAOS World & GPS Navigation Engine"
      data-testid="kaos-interactive-map"
    >
      {/* TOP CONTROL BAR */}
      <div className="map-engine-bar">
        <div className="map-engine-selectors">
          {/* 2D / TERRAIN / 3D VIEW MODE SWITCHER */}
          <div className="kaos-map-view-modes" role="group" aria-label="Modo de visualização do mapa">
            {(['2d', 'terrain', '3d'] as MapViewMode[]).map((vm) => (
              <button
                key={vm}
                type="button"
                className={`pill ${viewMode === vm ? 'is-active' : ''}`}
                aria-pressed={viewMode === vm}
                data-testid={`map-view-mode-${vm}`}
                onClick={() => setViewMode(vm)}
              >
                {navT.viewModes[vm]}
              </button>
            ))}
          </div>

          <label className="map-select-field">
            <span>Região / Cidade</span>
            <select
              aria-label="Selecionar região ou cidade no mapa"
              value={selectedRegionSlug}
              onChange={(e) => handleSelectRegion(e.target.value)}
            >
              <option value="">Aden World (Interlude C6)</option>
              {mapCatalog.regions.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.labels[locale] ?? r.name}
                </option>
              ))}
            </select>
          </label>

          <label className="map-select-field">
            <span>Dungeon / Andares</span>
            <select
              aria-label="Selecionar dungeon com andares"
              value={selectedDungeonId}
              onChange={(e) => handleSelectDungeon(e.target.value)}
            >
              <option value="">Nenhum interior selecionado</option>
              {mapCatalog.multiFloorDungeons.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.floors.length} andares)
                </option>
              ))}
            </select>
          </label>

          {!compact && (
            <>
              <label className="map-select-field map-search-inline">
                <span>Filtrar no Mapa</span>
                <input
                  type="search"
                  aria-label="Pesquisar entidade no mapa"
                  placeholder="Monstro, NPC, cidade, drop, quest…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>

              <label className="map-select-field map-lvl-field">
                <span>Nv. Mín</span>
                <input
                  type="number"
                  min={0}
                  max={85}
                  aria-label="Nível mínimo no mapa"
                  value={minLevel}
                  onChange={(e) => setMinLevel(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>

              <label className="map-select-field map-lvl-field">
                <span>Nv. Máx</span>
                <input
                  type="number"
                  min={1}
                  max={85}
                  aria-label="Nível máximo no mapa"
                  value={maxLevel}
                  onChange={(e) => setMaxLevel(Math.min(85, Number(e.target.value) || 85))}
                />
              </label>
            </>
          )}
        </div>

        <div className="map-engine-actions" role="group" aria-label="Controles de navegação do mapa">
          <button
            type="button"
            className={`pill ${gpsOpen ? 'is-active' : ''}`}
            aria-pressed={gpsOpen}
            onClick={() => setGpsOpen((v) => !v)}
            data-testid="map-toggle-gps-planner"
          >
            🧭 GPS {activeRoute ? `(${activeRoute.segments.length})` : ''}
          </button>
          {viewMode !== '3d' && (
            <>
              <button type="button" className="pill" onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}>
                − Zoom
              </button>
              <span className="map-zoom-readout">{Math.round(zoom * 100)}%</span>
              <button type="button" className="pill" onClick={() => setZoom((z) => Math.min(5, Number((z + 0.5).toFixed(2))))}>
                + Zoom
              </button>
            </>
          )}
          <button
            type="button"
            className={`pill ${showLabelsOverlay ? 'is-active' : ''}`}
            aria-pressed={showLabelsOverlay}
            onClick={() => setShowLabelsOverlay((v) => !v)}
          >
            Rótulos ({locale})
          </button>
          <button type="button" className="pill" onClick={handleReset}>
            Reset
          </button>
          <button type="button" className="pill" onClick={() => setLayersCollapsed((v) => !v)}>
            {layersCollapsed ? `Camadas (${activeLayers.length}) ▾` : 'Ocultar Camadas'}
          </button>
          <button type="button" className="pill" onClick={toggleFullscreen}>
            {isFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}
          </button>
        </div>
      </div>

      {/* KAOS GPS ROUTE PLANNER BAR */}
      {gpsOpen && (
        <div className="kaos-gps-planner-card" role="region" aria-label={navT.engineTitle} data-testid="kaos-gps-planner">
          <div className="kaos-gps-planner-row">
            <label className="map-select-field">
              <span>A · {navT.origin}</span>
              <select
                aria-label={navT.origin}
                data-testid="gps-origin-select"
                value={gpsWaypoints[0]?.id ?? ''}
                onChange={(e) => {
                  const hub = presetHubs.find((h) => h.id === e.target.value)
                  if (hub) setOriginWaypoint(hub)
                }}
              >
                <option value="">{gpsWaypoints[0] ? gpsWaypoints[0].label : `— ${navT.origin} —`}</option>
                {presetHubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="map-select-field">
              <span>B · {navT.destination}</span>
              <select
                aria-label={navT.destination}
                data-testid="gps-destination-select"
                value={gpsWaypoints.length >= 2 ? gpsWaypoints[gpsWaypoints.length - 1].id : ''}
                onChange={(e) => {
                  const hub = presetHubs.find((h) => h.id === e.target.value)
                  if (hub) setDestinationWaypoint(hub)
                }}
              >
                <option value="">
                  {gpsWaypoints.length >= 2
                    ? gpsWaypoints[gpsWaypoints.length - 1].label
                    : `— ${navT.destination} —`}
                </option>
                {presetHubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="filter-pills">
              <button
                type="button"
                className={`pill ${clickPickTarget === 'origin' ? 'is-active' : ''}`}
                onClick={() => setClickPickTarget((t) => (t === 'origin' ? null : 'origin'))}
                title="Clique no mapa para definir Origem"
              >
                📍 A
              </button>
              <button
                type="button"
                className={`pill ${clickPickTarget === 'destination' ? 'is-active' : ''}`}
                onClick={() => setClickPickTarget((t) => (t === 'destination' ? null : 'destination'))}
                title="Clique no mapa para definir Destino"
              >
                🎯 B
              </button>
              <button type="button" className="pill" onClick={swapOriginDestination} title={navT.swapPoints}>
                ⇅ {navT.swapPoints}
              </button>
              <button
                type="button"
                className={`pill ${showCompare ? 'is-active' : ''}`}
                onClick={() => setShowCompare((v) => !v)}
                data-testid="gps-compare-toggle"
              >
                ⚖ {navT.compareModes}
              </button>
              {gpsWaypoints.length > 0 && (
                <button type="button" className="pill" onClick={clearGpsRoute} data-testid="gps-clear-btn">
                  ✕ {navT.clearRoute}
                </button>
              )}
            </div>
          </div>

          {/* Routing Modes & Character Params */}
          <div className="kaos-gps-mode-pills" role="group" aria-label="Modo de roteamento GPS">
            {ALL_NAV_MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={`pill ${navOptions.mode === m ? 'is-active' : ''}`}
                aria-pressed={navOptions.mode === m}
                data-testid={`gps-mode-${m}`}
                onClick={() => setNavOptions((prev) => ({ ...prev, mode: m }))}
              >
                {navT.modes[m]}
              </button>
            ))}
          </div>

          {!compact && (
            <div className="kaos-gps-settings-grid">
              <label className="map-select-field">
                <span>
                  {navT.playerLevel} {navOptions.playerLevel <= 40 ? `(${navT.freeUnder40})` : ''}
                </span>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={navOptions.playerLevel}
                  onChange={(e) =>
                    setNavOptions((prev) => ({
                      ...prev,
                      playerLevel: Math.max(1, Math.min(80, Number(e.target.value) || 40)),
                    }))
                  }
                />
              </label>

              <label className="map-select-field">
                <span>{navT.runSpeed} (u/s)</span>
                <input
                  type="number"
                  min={60}
                  max={300}
                  value={navOptions.speedUnitsPerSec}
                  onChange={(e) =>
                    setNavOptions((prev) => ({
                      ...prev,
                      speedUnitsPerSec: Math.max(60, Math.min(300, Number(e.target.value) || 155)),
                    }))
                  }
                />
              </label>

              <label className="map-select-field">
                <span>{navT.costMultiplier}</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={navOptions.costMultiplier}
                  onChange={(e) =>
                    setNavOptions((prev) => ({
                      ...prev,
                      costMultiplier: Math.max(0, Number(e.target.value) || 1),
                    }))
                  }
                />
              </label>

              <label className="pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={navOptions.allowTeleport}
                  onChange={(e) =>
                    setNavOptions((prev) => ({ ...prev, allowTeleport: e.target.checked }))
                  }
                />{' '}
                {navT.allowTeleport}
              </label>

              <label className="pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={navOptions.allowSoe}
                  onChange={(e) => setNavOptions((prev) => ({ ...prev, allowSoe: e.target.checked }))}
                />{' '}
                {navT.allowSoe}
              </label>
            </div>
          )}

          {/* Side-by-side Mode Comparison */}
          {showCompare && modeComparisons && (
            <div style={{ overflowX: 'auto' }} data-testid="gps-mode-comparison">
              <table className="kaos-gps-compare-table">
                <thead>
                  <tr>
                    <th>Modo</th>
                    <th>{navT.distance}</th>
                    <th>{navT.eta}</th>
                    <th>{navT.adenaCost}</th>
                    <th>GK / SOE</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {modeComparisons.map((c) => (
                    <tr
                      key={c.mode}
                      className={navOptions.mode === c.mode ? 'is-active' : ''}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setNavOptions((prev) => ({ ...prev, mode: c.mode }))}
                    >
                      <td>
                        <strong>{navT.modes[c.mode]}</strong>
                      </td>
                      <td>{(c.totalDistanceUnits / 1000).toFixed(1)}k u</td>
                      <td>{formatEtaDuration(c.totalDurationSeconds)}</td>
                      <td>{c.totalCostAdena.toLocaleString()} a</td>
                      <td>
                        GK:{c.gatekeeperHops} · SOE:{c.soeUses}
                      </td>
                      <td>{c.reachable ? '✓ Verificada' : '⚠ Restrita'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {routingBusy && <small className="window-note">Calculando rota na malha C6 (Web Worker)…</small>}
          {routingError && (
            <small className="window-note" style={{ color: '#fb923c' }}>
              ⚠ {routingError}
            </small>
          )}
          {!activeRoute && !routingBusy && (
            <small className="window-note">{navT.clickMapHint}</small>
          )}
        </div>
      )}

      {/* 18 INDEPENDENT LAYERS STRIP */}
      {!layersCollapsed && (
        <div className="map-layers-bar" role="group" aria-label="Camadas independentes do mapa">
          {accessibleLayers.map((layer) => {
            const on = activeLayers.includes(layer.id)
            return (
              <button
                key={layer.id}
                type="button"
                className={`map-layer-chip ${on ? 'is-active' : ''}`}
                aria-pressed={on}
                style={{ '--layer-accent': layer.color } as React.CSSProperties}
                onClick={() => toggleLayer(layer.id)}
              >
                <span className="map-layer-dot" aria-hidden="true" />
                {layer.labels[locale] ?? layer.labels['pt-BR']}
              </button>
            )
          })}
        </div>
      )}

      {/* MULTI-FLOOR DUNGEON INSPECTOR BAR */}
      {activeDungeon && (
        <div className="map-floor-strip" role="region" aria-label={`Andares de ${activeDungeon.name}`}>
          <div className="map-floor-head">
            <strong>{activeDungeon.name} — Seletor de Andares (Interlude C6)</strong>
            <small>
              Entrada georreferenciada: {activeDungeon.entrance ? `X ${activeDungeon.entrance.worldX} · Y ${activeDungeon.entrance.worldY}` : 'Referência regional'} · Catálogo PMfun verificado (sem hotlinks externos)
            </small>
          </div>
          <div className="filter-pills" role="group" aria-label="Escolher andar da dungeon">
            {activeDungeon.floors.map((fl) => (
              <button
                key={fl.mapId}
                type="button"
                className={`pill ${activeFloor?.order === fl.order ? 'is-active' : ''}`}
                aria-pressed={activeFloor?.order === fl.order}
                onClick={() => setSelectedFloorOrder(fl.order)}
              >
                {fl.label}
              </button>
            ))}
          </div>
          {activeFloor && (
            <p className="map-floor-meta">
              Andar selecionado: <strong>{activeFloor.label}</strong> · Fonte auditada: PMfun ({activeFloor.sizeKb} KB) · Status de licença:{' '}
              <code>{activeFloor.commercialRightsStatus}</code> (mapa base local exibido sem hotlink).
            </p>
          )}
        </div>
      )}

      {/* MAIN BODY: VIEWPORT + CONTEXTUAL PANEL */}
      <div className={`map-engine-body ${compact ? 'is-compact' : ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
          <div
            ref={viewportRef}
            className={`map-viewport ${dragging ? 'is-dragging' : ''}`}
            style={{ cursor: clickPickTarget ? 'crosshair' : undefined }}
            role="region"
            aria-label="Mapa interativo de Aden com marcadores e GPS animado"
            tabIndex={0}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={() => {
              setDragging(false)
              dragOriginRef.current = null
            }}
            onWheel={onWheel}
            onKeyDown={(e) => {
              if (viewMode === '3d') return
              if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(5, Number((z + 0.4).toFixed(2))))
              if (e.key === '-') setZoom((z) => Math.max(1, Number((z - 0.4).toFixed(2))))
              if (e.key === 'ArrowLeft') setPan((p) => ({ ...p, x: p.x + 40 }))
              if (e.key === 'ArrowRight') setPan((p) => ({ ...p, x: p.x - 40 }))
              if (e.key === 'ArrowUp') setPan((p) => ({ ...p, y: p.y + 40 }))
              if (e.key === 'ArrowDown') setPan((p) => ({ ...p, y: p.y - 40 }))
            }}
          >
            {viewMode === '3d' ? (
              <Suspense
                fallback={
                  <div className="kaos-3d-fallback">
                    <p>Carregando motor WebGL 3D & malha de terreno Interlude C6…</p>
                  </div>
                }
              >
                <World3DExplorer
                  locale={locale}
                  terrain={terrainData}
                  route={activeRoute}
                  cursor={playback.cursor}
                  focusWorld={focusWorldFor3D}
                  autoFollow={playback.autoFollow}
                  onSwitchToFallback={() => setViewMode('terrain')}
                />
              </Suspense>
            ) : (
              <div
                className="map-canvas-transform"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  '--map-zoom': zoom,
                } as React.CSSProperties}
              >
                {viewMode === 'terrain' ? (
                  terrainLoading || !terrainData ? (
                    <div className="kaos-3d-fallback">
                      <p>Decodificando 156 tiles de heightmap Interlude C6…</p>
                    </div>
                  ) : (
                    <TerrainCanvasRenderer
                      terrain={terrainData}
                      calibration={activeConfig.calibration}
                      theme={currentTheme}
                    />
                  )
                ) : (
                  <img
                    className="map-base-img"
                    src={activeConfig.calibration.localAsset}
                    alt="Mapa de Aden — Lineage II Interlude C6"
                    draggable={false}
                  />
                )}

                {/* REAL ANIMATED GPS POLYLINE OVERLAY (MAX PRIORITY) */}
                {activeRoute && playback.track && playback.cursor && (
                  <GpsRouteOverlay
                    route={activeRoute}
                    track={playback.track}
                    cursor={playback.cursor}
                    zoom={zoom}
                    calibration={activeConfig.calibration}
                    reducedMotion={playback.reducedMotion}
                    onSelectWaypoint={(idx) => {
                      const wp = activeRoute.waypoints[idx]
                      if (!wp) return
                      const mp = worldToMapPercent(wp.worldX, wp.worldY, activeConfig.calibration)
                      focusPoint(mp.mapX, mp.mapY, Math.max(zoom, 2.6))
                    }}
                  />
                )}

                {/* INDEPENDENT 4-LANGUAGE TRANSLATED LABELS LAYER */}
                {showLabelsOverlay && (
                  <div className="map-i18n-labels" aria-hidden="true">
                    {mapCatalog.regions.map((reg) => {
                      if (reg.mapX === null || reg.mapY === null) return null
                      return (
                        <span
                          key={reg.id}
                          className="map-region-label"
                          style={{ left: `${reg.mapX * 100}%`, top: `${reg.mapY * 100}%` }}
                        >
                          {reg.labels[locale] ?? reg.name}
                        </span>
                      )
                    })}
                  </div>
                )}

                {/* CLUSTERED & SINGLE INTERACTIVE MARKERS */}
                <div className="map-markers-layer">
                  {clusters.map((cluster) => {
                    const isSelected = !cluster.isCluster && cluster.markers[0]?.id === selectedMarker?.id
                    const isFav = !cluster.isCluster && favorites.includes(cluster.markers[0]?.id ?? '')
                    const primary = cluster.markers[0]
                    const layerDef = LAYER_BY_ID[cluster.primaryLayer]
                    const labelText = cluster.isCluster
                      ? `Agrupamento com ${cluster.count} marcadores (${layerDef?.labels[locale] ?? cluster.primaryLayer})`
                      : `${primary.name} (${PRECISION_LABELS[primary.precision][locale]})`

                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        className={`map-pin ${cluster.isCluster ? 'is-cluster' : ''} ${isSelected ? 'is-selected' : ''} ${isFav ? 'is-fav' : ''}`}
                        style={{
                          left: `${cluster.mapX * 100}%`,
                          top: `${cluster.mapY * 100}%`,
                          '--pin-color': cluster.color,
                        } as React.CSSProperties}
                        title={labelText}
                        aria-label={labelText}
                        onMouseEnter={() => setHoveredId(cluster.id)}
                        onMouseLeave={() => setHoveredId((h) => (h === cluster.id ? null : h))}
                        onFocus={() => setHoveredId(cluster.id)}
                        onBlur={() => setHoveredId((h) => (h === cluster.id ? null : h))}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (cluster.isCluster) {
                            focusPoint(cluster.mapX, cluster.mapY, Math.min(5, Number((zoom + 1.1).toFixed(2))))
                          } else {
                            setSelectedMarkerId(primary.id)
                            if (clickPickTarget && primary.worldX !== null && primary.worldY !== null) {
                              const wp = markerToWaypoint(primary, clickPickTarget)
                              if (clickPickTarget === 'origin') setOriginWaypoint(wp)
                              else setDestinationWaypoint(wp)
                              setClickPickTarget(null)
                            }
                          }
                        }}
                      >
                        <span aria-hidden="true">{cluster.isCluster ? cluster.count : layerDef?.symbol ?? '●'}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* HOVER TOOLTIP BAR */}
            {hoveredId && viewMode !== '3d' && (() => {
              const c = clusters.find((x) => x.id === hoveredId)
              if (!c) return null
              const first = c.markers[0]
              return (
                <div className="map-floating-tooltip" role="status">
                  {c.isCluster ? (
                    <>
                      <strong>{c.count} locais agrupados</strong> — Clique para ampliar ({c.markers.slice(0, 3).map((m) => m.name).join(', ')}…)
                    </>
                  ) : (
                    <>
                      <strong>{first.name}</strong> · {first.subtitle} · <em>{PRECISION_LABELS[first.precision][locale]}</em>
                      {first.worldX !== null && ` · X ${first.worldX}, Y ${first.worldY}`}
                    </>
                  )}
                </div>
              )
            })()}

            <div className="map-status-footer">
              <span>
                <strong>{positionedMarkers.length}</strong> marcadores ({clusters.length} pins/clusters) · Modo{' '}
                <strong>{navT.viewModes[viewMode]}</strong>
              </span>
              {cursorWorld && (
                <span className="kaos-map-cursor-readout" data-testid="map-cursor-coords">
                  X {cursorWorld.x} · Y {cursorWorld.y}
                  <button
                    type="button"
                    className="link-chip"
                    onClick={() => copyCoords(cursorWorld.x, cursorWorld.y, cursorWorld.z)}
                  >
                    {navT.copyCoords}
                  </button>
                </span>
              )}
              {unknownCoordMarkers.length > 0 && (
                <span>{unknownCoordMarkers.length} sem coordenada exata</span>
              )}
            </div>
          </div>

          {/* PLAYBACK CONTROLS BAR (WHEN ROUTE IS ACTIVE) */}
          {activeRoute && playback.cursor && (
            <GpsPlaybackBar
              locale={locale}
              route={activeRoute}
              cursor={playback.cursor}
              isPlaying={playback.isPlaying}
              speedMultiplier={playback.speedMultiplier}
              autoFollow={playback.autoFollow}
              compact={compact}
              onTogglePlay={playback.togglePlay}
              onReset={playback.reset}
              onNextObjective={playback.nextObjective}
              onChangeSpeed={playback.setSpeedMultiplier}
              onToggleAutoFollow={playback.toggleAutoFollow}
              onSeekProgress={playback.seekProgress}
              onFitRoute={fitActiveRoute}
              onRecalculate={() => setRecalcTick((n) => n + 1)}
              onExportVideoJson={handleExportVideoJson}
            />
          )}

          {/* GPS LEGEND */}
          <div className="kaos-gps-legend" aria-label={navT.legendTitle} style={{ marginTop: 8 }}>
            <strong>{navT.legendTitle}:</strong>
            <span className="kaos-gps-legend-item">
              <span className="kaos-gps-swatch is-walk" /> {navT.segmentTypes.walk}
            </span>
            <span className="kaos-gps-legend-item">
              <span className="kaos-gps-swatch is-teleport" /> {navT.segmentTypes.teleport}
            </span>
            <span className="kaos-gps-legend-item">
              <span className="kaos-gps-swatch is-soe" /> {navT.segmentTypes.soe}
            </span>
            <span className="kaos-gps-legend-item">
              <span className="kaos-gps-swatch is-unverified" /> {navT.segmentTypes.unverified}
            </span>
          </div>
        </div>

        {/* CONTEXTUAL SIDEBAR */}
        {!compact && (
          <aside className="map-context-pane" aria-label="Detalhes do marcador e rota personalizada">
            {selectedMarker ? (
              <div className="map-marker-detail kaos-loc-host">
                <LocationBackdrop
                  locationName={selectedMarker.name}
                  coords={
                    selectedMarker.worldX !== null && selectedMarker.worldY !== null
                      ? { x: selectedMarker.worldX, y: selectedMarker.worldY }
                      : null
                  }
                  allowCoordFallback
                  variant="entity-card"
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {selectedMarker.canonicalNpcId && (
                    <ItemIcon
                      entityKind={selectedMarker.entityType === 'npc' || selectedMarker.entityType === 'gatekeeper' ? 'npc' : 'monster'}
                      canonicalId={selectedMarker.canonicalNpcId}
                      name={selectedMarker.name}
                      size={48}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <span className="eyebrow">
                      {PRECISION_LABELS[selectedMarker.precision][locale].toUpperCase()} · {selectedMarker.source}
                    </span>
                    <h3 style={{ margin: '2px 0 0' }}>{selectedMarker.name}</h3>
                  </div>
                </div>
                <p className="map-marker-sub">{selectedMarker.subtitle}</p>

                <div className="map-coord-box">
                  <div>
                    <small>World X / Y</small>
                    <strong>
                      {selectedMarker.worldX !== null && selectedMarker.worldY !== null
                        ? `${selectedMarker.worldX}, ${selectedMarker.worldY}`
                        : 'Desconhecida'}
                    </strong>
                  </div>
                  <div>
                    <small>Mapa %</small>
                    <strong>
                      {selectedMarker.mapX !== null && selectedMarker.mapY !== null
                        ? `${(selectedMarker.mapX * 100).toFixed(1)}%, ${(selectedMarker.mapY * 100).toFixed(1)}%`
                        : '—'}
                    </strong>
                  </div>
                </div>

                <div className="filter-pills">
                  {selectedMarker.layers.map((lid) => (
                    <span key={lid} className="mini-tag">
                      {LAYER_BY_ID[lid]?.labels[locale] ?? lid}
                    </span>
                  ))}
                </div>

                {selectedMarker.spoilSummary && selectedMarker.spoilSummary.length > 0 && (
                  <div className="map-loot-block">
                    <strong>Spoil verificado:</strong>
                    <ul>
                      {selectedMarker.spoilSummary.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedMarker.dropSummary && selectedMarker.dropSummary.length > 0 && (
                  <div className="map-loot-block">
                    <strong>Drop verificado:</strong>
                    <ul>
                      {selectedMarker.dropSummary.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="map-detail-actions">
                  {selectedMarker.worldX !== null && selectedMarker.worldY !== null && (
                    <>
                      <button
                        type="button"
                        className="pill is-active"
                        onClick={() => setDestinationWaypoint(markerToWaypoint(selectedMarker, 'destination'))}
                        data-testid="marker-navigate-here"
                      >
                        🧭 {navT.navigateHere}
                      </button>
                      <button
                        type="button"
                        className="pill"
                        onClick={() => setOriginWaypoint(markerToWaypoint(selectedMarker, 'origin'))}
                      >
                        📍 {navT.setAsOrigin}
                      </button>
                      <button
                        type="button"
                        className="pill"
                        onClick={() => addIntermediateStop(markerToWaypoint(selectedMarker, 'stop'))}
                      >
                        {navT.addStop}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={`pill ${favorites.includes(selectedMarker.id) ? 'is-active' : ''}`}
                    onClick={() => toggleFavorite(selectedMarker)}
                  >
                    {favorites.includes(selectedMarker.id) ? '★ Favorito' : '☆ Favoritar'}
                  </button>
                  <button
                    type="button"
                    className={`pill ${routeIds.includes(selectedMarker.id) ? 'is-active' : ''}`}
                    onClick={() => toggleRoute(selectedMarker)}
                  >
                    {routeIds.includes(selectedMarker.id) ? '✓ Na rota' : '+ Rota'}
                  </button>
                  {selectedMarker.mapX !== null && selectedMarker.mapY !== null && (
                    <button
                      type="button"
                      className="pill"
                      onClick={() => focusPoint(selectedMarker.mapX!, selectedMarker.mapY!, 2.8)}
                    >
                      Centralizar
                    </button>
                  )}
                  {selectedMarker.worldX !== null && selectedMarker.worldY !== null && (
                    <button
                      type="button"
                      className="pill"
                      onClick={() => copyCoords(selectedMarker.worldX!, selectedMarker.worldY!, selectedMarker.worldZ ?? -3400)}
                    >
                      {navT.copyCoords}
                    </button>
                  )}
                  {selectedMarker.routeTo && onNavigate && (
                    <button type="button" className="detail-action" onClick={() => onNavigate(selectedMarker.routeTo!)}>
                      Abrir Módulo
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="window-note">Selecione um marcador no mapa para inspecionar coordenadas, drops e traçar rotas GPS.</p>
            )}

            {/* COMPUTED ROUTE SEGMENTS BREAKDOWN */}
            {activeRoute && activeRoute.segments.length > 0 && (
              <div className="map-route-panel" data-testid="gps-segments-breakdown">
                <div className="window-head-row">
                  <strong>
                    Etapas da Rota ({activeRoute.segments.length}) · {activeRoute.computeTimeMs}ms
                  </strong>
                  <small>{activeRoute.graphStats.vertices.toLocaleString()} nós</small>
                </div>
                <ol className="map-route-list">
                  {activeRoute.segments.map((seg, idx) => (
                    <li
                      key={seg.id}
                      style={{
                        fontWeight: playback.cursor?.activeSegmentIndex === idx ? 700 : 400,
                        opacity: seg.completed ? 0.65 : 1,
                      }}
                    >
                      <button
                        type="button"
                        className="link-chip"
                        onClick={() => {
                          const range = playback.track?.segmentRanges[idx]
                          if (range) playback.seekDistance(range.startDist)
                          const mp = worldToMapPercent(seg.from.x, seg.from.y, activeConfig.calibration)
                          focusPoint(mp.mapX, mp.mapY, Math.max(zoom, 2.5))
                        }}
                      >
                        {seg.type === 'teleport' ? '✦ GK: ' : seg.type === 'soe' ? '📜 SOE: ' : seg.type === 'unverified' ? '⚠ ' : '👣 '}
                        {seg.label} ({(seg.distanceUnits / 1000).toFixed(1)}k u
                        {seg.costAdena > 0 ? ` · ${seg.costAdena.toLocaleString()}a` : ''})
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* CUSTOM ROUTE LIST */}
            {routeMarkers.length > 0 && (
              <div className="map-route-panel">
                <div className="window-head-row">
                  <strong>Rota Personalizada ({routeMarkers.length})</strong>
                  <button
                    type="button"
                    className="pill"
                    onClick={() => {
                      setRouteIds([])
                      try {
                        window.localStorage.setItem(MAP_ROUTE_KEY, '[]')
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    Limpar
                  </button>
                </div>
                <ol className="map-route-list">
                  {routeMarkers.map((rm) => (
                    <li key={rm.id}>
                      <button
                        type="button"
                        className="link-chip"
                        onClick={() => {
                          setSelectedMarkerId(rm.id)
                          if (rm.mapX !== null && rm.mapY !== null) focusPoint(rm.mapX, rm.mapY, 2.5)
                        }}
                      >
                        {rm.name}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* QUICK SEARCHABLE MARKERS LIST */}
            <div className="map-quick-list" role="region" aria-label="Lista de marcadores filtrados" tabIndex={0}>
              <div className="window-head-row">
                <strong>Resultados ({filteredMarkers.length})</strong>
                <small>PMfun C6: {mapCatalog.auditSummary.pmfunInterludeC6}/{mapCatalog.auditSummary.pmfunTotal}</small>
              </div>
              <ul className="entity-list">
                {filteredMarkers.slice(0, 60).map((m) => (
                  <li key={m.id} className={`entity-row ${selectedMarker?.id === m.id ? 'active' : ''}`}>
                    <button
                      type="button"
                      className="entity-select"
                      onClick={() => {
                        setSelectedMarkerId(m.id)
                        if (m.mapX !== null && m.mapY !== null) focusPoint(m.mapX, m.mapY, 2.4)
                      }}
                    >
                      <span className="copy">
                        <span className="name">
                          {favorites.includes(m.id) ? '★ ' : ''}
                          {m.name}
                        </span>
                        <span className="mob">{m.subtitle}</span>
                      </span>
                      {m.level ? <span className="level-pill">Nv.{m.level}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
