/**
 * Shared Quest Navigation Controller Hook (Sections 05, 06, 07, 08, 10, 16, 17)
 * Unifies state between the Panoramic Journey Overview GPS and the Sticky Contextual Side Map
 * using ONE navigation engine, ONE route state, ONE coordinate system, and ONE animation clock.
 *
 * Strictly separates:
 * - selectWaypoint(idx)     -> manipulates map camera/highlight ONLY (never scrolls page or starts animation)
 * - navigateToWaypoint(idx) -> computes/focuses real route leg to target & plays from 0% of that leg
 * - step checklist progress -> completely decoupled from animation progress
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ADEN_C6_CALIBRATION, worldToMapPercent } from '../mapEngine'
import { exportRouteForVideoEngine } from './navigationEngine'
import {
  DEFAULT_NAV_OPTIONS,
  type DecodedTerrainOverview,
  type MapViewMode,
  type NavMode,
  type NavRouteResult,
  type NavWaypoint,
} from './navigationTypes'
import {
  computeNavigationRouteAsync,
  loadTerrainOverview,
} from './navigationWorkerClient'
import { useGpsPlayback, type GpsPlaybackState } from './useGpsPlayback'

export type MapScaleTier = 'local' | 'regional' | 'world'
export type QuestMapViewMode = MapViewMode | 'aden'
export type QuestFocusScope = 'all' | 'npc'

export interface QuestGpsInputStep {
  order: number
  title: string
  clientTitleEn?: string | null
  completionNpcId?: number | null
  completionNpcName?: string | null
  completionNpcTitle?: string | null
  completionNpcCoords?: { x: number; y: number; z?: number | null } | null
  locations?: string[]
}

export interface QuestGpsInputNpc {
  id: number
  name: string
  title?: string | null
  isStart?: boolean
  spawn?: { x: number; y: number; z?: number | null } | null
}

/**
 * Deterministic C6 Quest Waypoint builder.
 * Preserves authentic starting NPC, intermediate involved NPCs with verified spawns,
 * and step completion NPCs without inventing coordinates.
 */
export function buildQuestJourneyWaypoints(input: {
  questSlug: string
  startingNpc?: string | null
  startingLocation?: string | null
  startingCoords?: { x: number; y: number; z?: number | null } | null
  steps: QuestGpsInputStep[]
  involvedNpcs: QuestGpsInputNpc[]
  completedSteps: Record<number, boolean>
}): { waypoints: NavWaypoint[]; mappedStepsCount: number } {
  const waypoints: NavWaypoint[] = []
  const seenStepCoords = new Set<string>()
  let mappedStepsCount = 0

  const startCoord = input.startingCoords ?? input.involvedNpcs.find((n) => n.isStart && n.spawn)?.spawn ?? null
  const startNpcObj = input.involvedNpcs.find((n) => n.isStart) ?? input.involvedNpcs[0] ?? null

  if (startCoord && Number.isFinite(startCoord.x) && Number.isFinite(startCoord.y)) {
    waypoints.push({
      id: `qwp-start-${input.questSlug}`,
      label: input.startingNpc || startNpcObj?.name || 'Início da Quest',
      worldX: startCoord.x,
      worldY: startCoord.y,
      worldZ: startCoord.z ?? -3400,
      kind: 'origin',
      npcId: startNpcObj?.id,
      npcTitle: startNpcObj?.title ?? undefined,
      locationName: input.startingLocation ?? undefined,
      stepOrders: [1],
      completed: Boolean(input.completedSteps[1]),
      precision: 'exact',
    })
  }

  const distinctStepKeys = new Set<string>()
  for (const s of input.steps) {
    if (s.completionNpcCoords && Number.isFinite(s.completionNpcCoords.x) && Number.isFinite(s.completionNpcCoords.y)) {
      mappedStepsCount++
      distinctStepKeys.add(`${Math.round(s.completionNpcCoords.x / 50)},${Math.round(s.completionNpcCoords.y / 50)}`)
    }
  }

  const intermediateNpcs = input.involvedNpcs.filter(
    (n) => !n.isStart && n.spawn && Number.isFinite(n.spawn.x) && Number.isFinite(n.spawn.y),
  )

  if (distinctStepKeys.size <= 1 && intermediateNpcs.length > 0) {
    const firstDone = Boolean(input.completedSteps[1])
    for (const npc of intermediateNpcs) {
      waypoints.push({
        id: `qwp-npc-${npc.id}`,
        label: npc.name,
        worldX: npc.spawn!.x,
        worldY: npc.spawn!.y,
        worldZ: npc.spawn!.z ?? -3400,
        kind: 'npc',
        npcId: npc.id,
        npcTitle: npc.title ?? undefined,
        locationName: input.startingLocation ?? undefined,
        stepOrders: [1],
        completed: firstDone,
        precision: 'exact',
      })
    }
  }

  for (const step of input.steps) {
    const c = step.completionNpcCoords
    if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue
    const last = waypoints[waypoints.length - 1]
    const sameAsPrev = last && Math.hypot(last.worldX - c.x, last.worldY - c.y) < 35
    if (sameAsPrev) {
      last.stepOrders = Array.from(new Set([...(last.stepOrders ?? []), step.order]))
      last.completed = Boolean(last.completed && input.completedSteps[step.order])
      continue
    }
    const coordKey = `${step.order}:${Math.round(c.x)},${Math.round(c.y)}`
    if (seenStepCoords.has(coordKey)) continue
    seenStepCoords.add(coordKey)

    waypoints.push({
      id: `qwp-step-${step.order}`,
      label: step.completionNpcName || step.clientTitleEn || step.title,
      worldX: c.x,
      worldY: c.y,
      worldZ: c.z ?? -3400,
      kind: step.order === input.steps.length ? 'destination' : 'quest-step',
      npcId: step.completionNpcId ?? undefined,
      npcTitle: step.completionNpcTitle ?? undefined,
      locationName: step.locations?.[0] ?? input.startingLocation ?? undefined,
      stepOrders: [step.order],
      completed: Boolean(input.completedSteps[step.order]),
      precision: 'exact',
    })
  }

  return { waypoints, mappedStepsCount }
}

/**
 * Computes optimal map center, zoom, and scale tier (LOCAL / REGIONAL / MUNDIAL)
 * strictly from normalized route geometry — never using a fixed zoom for all quests.
 */
export function computeRouteFraming(
  points: Array<{ x: number; y: number }>,
  compact = false,
): { cx: number; cy: number; zoom: number; scaleTier: MapScaleTier } {
  if (points.length === 0) {
    return { cx: 0.5, cy: 0.5, zoom: 1.4, scaleTier: 'world' }
  }
  let minX = 1
  let maxX = 0
  let minY = 1
  let maxY = 0
  for (const p of points) {
    const mp = worldToMapPercent(p.x, p.y, ADEN_C6_CALIBRATION)
    if (mp.mapX < minX) minX = mp.mapX
    if (mp.mapX > maxX) maxX = mp.mapX
    if (mp.mapY < minY) minY = mp.mapY
    if (mp.mapY > maxY) maxY = mp.mapY
  }
  const span = Math.max(0.015, maxX - minX, maxY - minY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2

  if (span < 0.045) {
    // LOCAL: inside a single village/town (e.g. Talking Island Village)
    return { cx, cy, zoom: compact ? 6.2 : 5.6, scaleTier: 'local' }
  }
  if (span < 0.22) {
    // REGIONAL: neighboring zones / cities
    const z = Math.max(2.2, Math.min(4.6, Number((0.62 / span).toFixed(2))))
    return { cx, cy, zoom: z, scaleTier: 'regional' }
  }
  // MUNDIAL: cross-continent journey
  const z = Math.max(1.15, Math.min(2.3, Number((0.72 / span).toFixed(2))))
  return { cx, cy, zoom: z, scaleTier: 'world' }
}

export interface QuestNavigationController {
  questId: number
  questSlug: string
  questName: string
  allWaypoints: NavWaypoint[]
  activeWaypoints: NavWaypoint[]
  activeToGlobalIndex: number[]
  displayActiveWaypointIndex: number
  mappedStepsCount: number
  totalStepsCount: number
  completedStepsCount: number
  /** Full quest route across all waypoints (always available for step travel details — Section 09) */
  fullRoute: NavRouteResult | null
  /** Route currently displayed on the map (matches fullRoute or targeted leg) */
  route: NavRouteResult | null
  busy: boolean
  viewMode: QuestMapViewMode
  setViewMode: (m: QuestMapViewMode) => void
  navMode: NavMode
  setNavMode: (m: NavMode) => void
  /** Section 07: "[ ] Mostrar percurso até este objetivo" toggle */
  showRoute: boolean
  setShowRoute: (v: boolean) => void
  /** Section 05: "Todos os pontos" vs individual NPC/objective */
  focusScope: QuestFocusScope
  selectedStepOrder: number
  onlyRemaining: boolean
  setOnlyRemaining: (v: boolean) => void
  terrainData: DecodedTerrainOverview | null
  activeWaypointIndex: number
  activeWaypoint: NavWaypoint | null
  targetedLegLabel: string | null
  scaleTier: MapScaleTier
  cameraFocusTick: number
  cameraFocusPoint: { mapX: number; mapY: number; zoom: number } | null
  playback: GpsPlaybackState
  selectStep: (stepOrder: number) => void
  selectWaypoint: (globalIndex: number) => void
  selectRouteWaypoint: (routeLocalIndex: number) => void
  focusAllPoints: () => void
  focusWorldCoords: (coords: { x: number; y: number; z?: number }, label?: string, stepOrder?: number) => void
  navigateToWaypoint: (index: number) => void
  restoreFullJourney: () => void
  exportVideoContractJson: () => string | null
}

export function useQuestNavigationController(params: {
  questId: number
  questSlug: string
  questName: string
  startingNpc?: string | null
  startingLocation?: string | null
  startingCoords?: { x: number; y: number; z?: number | null } | null
  steps: QuestGpsInputStep[]
  involvedNpcs: QuestGpsInputNpc[]
  completedSteps: Record<number, boolean>
}): QuestNavigationController {
  const [viewMode, setViewMode] = useState<QuestMapViewMode>('2d')
  const [navMode, setNavMode] = useState<NavMode>('roads')
  const [showRoute, setShowRouteState] = useState(false)
  const [focusScope, setFocusScope] = useState<QuestFocusScope>('npc')
  const [selectedStepOrder, setSelectedStepOrder] = useState<number>(1)
  const [onlyRemaining, setOnlyRemaining] = useState(false)
  const [terrainData, setTerrainData] = useState<DecodedTerrainOverview | null>(null)
  const [fullRoute, setFullRoute] = useState<NavRouteResult | null>(null)
  const [route, setRoute] = useState<NavRouteResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [activeWaypointIndex, setActiveWaypointIndex] = useState(0)
  const [targetedLeg, setTargetedLeg] = useState<{ fromIdx: number; toIdx: number } | null>(null)
  const [pendingPlayOnLeg, setPendingPlayOnLeg] = useState(false)
  const [cameraFocusTick, setCameraFocusTick] = useState(0)
  const [cameraFocusPoint, setCameraFocusPoint] = useState<{ mapX: number; mapY: number; zoom: number } | null>(null)

  const { waypoints: allWaypoints, mappedStepsCount } = useMemo(
    () =>
      buildQuestJourneyWaypoints({
        questSlug: params.questSlug,
        startingNpc: params.startingNpc,
        startingLocation: params.startingLocation,
        startingCoords: params.startingCoords,
        steps: params.steps,
        involvedNpcs: params.involvedNpcs,
        completedSteps: params.completedSteps,
      }),
    [
      params.questSlug,
      params.startingNpc,
      params.startingLocation,
      params.startingCoords,
      params.steps,
      params.involvedNpcs,
      params.completedSteps,
    ],
  )

  // Reset active state when switching to a different quest (Section 04: start on initial NPC)
  useEffect(() => {
    setActiveWaypointIndex(0)
    setSelectedStepOrder(1)
    setFocusScope('npc')
    setShowRouteState(false)
    setTargetedLeg(null)
    setPendingPlayOnLeg(false)
    setCameraFocusPoint(null)
  }, [params.questId])

  const { activeWaypoints, activeToGlobalIndex } = useMemo(() => {
    if (targetedLeg) {
      const fromWp = allWaypoints[targetedLeg.fromIdx]
      const toWp = allWaypoints[targetedLeg.toIdx]
      if (fromWp && toWp && fromWp !== toWp) {
        return {
          activeWaypoints: [fromWp, toWp],
          activeToGlobalIndex: [targetedLeg.fromIdx, targetedLeg.toIdx],
        }
      }
    }
    if (onlyRemaining) {
      const pendingIndices: number[] = []
      const pendingWps: NavWaypoint[] = []
      allWaypoints.forEach((w, idx) => {
        if (!w.completed) {
          pendingWps.push(w)
          pendingIndices.push(idx)
        }
      })
      if (pendingWps.length >= 2) {
        return { activeWaypoints: pendingWps, activeToGlobalIndex: pendingIndices }
      }
    }
    return {
      activeWaypoints: allWaypoints,
      activeToGlobalIndex: allWaypoints.map((_, idx) => idx),
    }
  }, [allWaypoints, onlyRemaining, targetedLeg])

  const displayActiveWaypointIndex = useMemo(() => {
    const localIdx = activeToGlobalIndex.indexOf(activeWaypointIndex)
    return localIdx >= 0 ? localIdx : 0
  }, [activeToGlobalIndex, activeWaypointIndex])

  // Compute full quest route in background for Section 09 step travel details
  useEffect(() => {
    if (allWaypoints.length < 2) {
      setFullRoute(null)
      return
    }
    const controller = new AbortController()
    computeNavigationRouteAsync(
      allWaypoints,
      { ...DEFAULT_NAV_OPTIONS, mode: navMode },
      { signal: controller.signal },
    )
      .then(({ route: res }) => {
        setFullRoute(res)
      })
      .catch((err) => {
        if ((err as DOMException)?.name === 'AbortError') return
      })
    return () => controller.abort()
  }, [allWaypoints, navMode])

  // Compute active route (either fullRoute or targeted leg) asynchronously via Web Worker
  useEffect(() => {
    if (activeWaypoints.length < 2) {
      setRoute(null)
      return
    }
    if (!targetedLeg && !onlyRemaining && fullRoute && fullRoute.mode === navMode) {
      setRoute(fullRoute)
      setBusy(false)
      return
    }
    const controller = new AbortController()
    setBusy(true)
    computeNavigationRouteAsync(
      activeWaypoints,
      { ...DEFAULT_NAV_OPTIONS, mode: navMode },
      { signal: controller.signal },
    )
      .then(({ route: res }) => {
        setRoute(res)
      })
      .catch((err) => {
        if ((err as DOMException)?.name === 'AbortError') return
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [activeWaypoints, navMode, targetedLeg, onlyRemaining, fullRoute])

  // Lazy-load 156-tile C6 terrain ONLY when Terrain or 3D mode is selected
  useEffect(() => {
    if (viewMode === '2d' || viewMode === 'aden' || terrainData) return
    let cancelled = false
    loadTerrainOverview()
      .then((d) => {
        if (!cancelled) setTerrainData(d)
      })
      .catch(() => {
        if (!cancelled) setViewMode('2d')
      })
    return () => {
      cancelled = true
    }
  }, [viewMode, terrainData])

  // Auto-start is FALSE (Section 16: never start playback involuntarily!)
  const playback = useGpsPlayback({
    route,
    calibration: ADEN_C6_CALIBRATION,
    autoStart: false,
    initialSpeedMultiplier: 2,
  })

  // When a deliberate GPS leg finishes computing (matching activeWaypoints!), reset cursor to 0% and start smoothly
  useEffect(() => {
    if (!pendingPlayOnLeg || !route || busy) return
    const firstMatch = route.waypoints[0]?.id === activeWaypoints[0]?.id
    const lastMatch =
      route.waypoints[route.waypoints.length - 1]?.id === activeWaypoints[activeWaypoints.length - 1]?.id
    if (!firstMatch || !lastMatch || route.waypoints.length !== activeWaypoints.length) return
    setPendingPlayOnLeg(false)
    playback.reset()
    playback.play()
  }, [pendingPlayOnLeg, route, busy, activeWaypoints, playback])

  const scaleTier: MapScaleTier = useMemo(() => {
    const pts = allWaypoints.map((w) => ({ x: w.worldX, y: w.worldY }))
    return computeRouteFraming(pts).scaleTier
  }, [allWaypoints])

  const setShowRoute = useCallback(
    (enabled: boolean) => {
      setShowRouteState(enabled)
      if (!enabled) {
        playback.pause()
        setTargetedLeg(null)
        setPendingPlayOnLeg(false)
        return
      }
      if (focusScope === 'npc' && activeWaypointIndex > 0 && allWaypoints.length >= 2) {
        let fromIdx = activeWaypointIndex - 1
        if (
          Math.hypot(
            allWaypoints[activeWaypointIndex].worldX - allWaypoints[fromIdx].worldX,
            allWaypoints[activeWaypointIndex].worldY - allWaypoints[fromIdx].worldY,
          ) < 40
        ) {
          fromIdx = 0
        }
        setTargetedLeg({ fromIdx, toIdx: activeWaypointIndex })
        setPendingPlayOnLeg(true)
      } else {
        setTargetedLeg(null)
        playback.reset()
        playback.play()
      }
    },
    [focusScope, activeWaypointIndex, allWaypoints, playback],
  )

  // ACTION 1: Select & focus waypoint on map ONLY (ZERO page scroll, ZERO involuntary animation)
  const selectWaypoint = useCallback(
    (index: number) => {
      if (allWaypoints.length === 0) return
      const clamped = Math.max(0, Math.min(allWaypoints.length - 1, index))
      setActiveWaypointIndex(clamped)
      setFocusScope('npc')
      const wp = allWaypoints[clamped]
      if (!wp) return
      if (wp.stepOrders && wp.stepOrders.length > 0) {
        setSelectedStepOrder(wp.stepOrders[0])
      }
      const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
      const targetZoom = scaleTier === 'local' ? 5.8 : scaleTier === 'regional' ? 3.8 : 2.6
      setCameraFocusPoint({ mapX: mp.mapX, mapY: mp.mapY, zoom: targetZoom })
      setCameraFocusTick((n) => n + 1)
    },
    [allWaypoints, scaleTier],
  )

  const selectStep = useCallback(
    (stepOrder: number) => {
      setSelectedStepOrder(stepOrder)
      setFocusScope('npc')
      const wpIdx = allWaypoints.findIndex((w) => w.stepOrders?.includes(stepOrder))
      if (wpIdx >= 0) {
        setActiveWaypointIndex(wpIdx)
        const wp = allWaypoints[wpIdx]
        const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
        const targetZoom = scaleTier === 'local' ? 5.8 : scaleTier === 'regional' ? 3.8 : 2.6
        setCameraFocusPoint({ mapX: mp.mapX, mapY: mp.mapY, zoom: targetZoom })
        setCameraFocusTick((n) => n + 1)
      }
    },
    [allWaypoints, scaleTier],
  )

  const focusAllPoints = useCallback(() => {
    setFocusScope('all')
    setTargetedLeg(null)
    const pts = allWaypoints.map((w) => ({ x: w.worldX, y: w.worldY }))
    const framing = computeRouteFraming(pts, true)
    setCameraFocusPoint({ mapX: framing.cx, mapY: framing.cy, zoom: framing.zoom })
    setCameraFocusTick((n) => n + 1)
  }, [allWaypoints])

  const selectRouteWaypoint = useCallback(
    (routeLocalIndex: number) => {
      const globalIdx = activeToGlobalIndex[routeLocalIndex] ?? routeLocalIndex
      selectWaypoint(globalIdx)
    },
    [activeToGlobalIndex, selectWaypoint],
  )

  // ACTION 2: Focus contextual map on arbitrary step/NPC coordinates
  const focusWorldCoords = useCallback(
    (coords: { x: number; y: number; z?: number }, _label?: string, stepOrder?: number) => {
      setFocusScope('npc')
      if (stepOrder !== undefined) setSelectedStepOrder(stepOrder)
      const hitIdx = allWaypoints.findIndex(
        (w) =>
          (stepOrder !== undefined && w.stepOrders?.includes(stepOrder)) ||
          Math.hypot(w.worldX - coords.x, w.worldY - coords.y) < 120,
      )
      if (hitIdx >= 0) {
        setActiveWaypointIndex(hitIdx)
      }
      const mp = worldToMapPercent(coords.x, coords.y, ADEN_C6_CALIBRATION)
      const targetZoom = scaleTier === 'local' ? 5.8 : scaleTier === 'regional' ? 3.8 : 2.8
      setCameraFocusPoint({ mapX: mp.mapX, mapY: mp.mapY, zoom: targetZoom })
      setCameraFocusTick((n) => n + 1)
    },
    [allWaypoints, scaleTier],
  )

  // ACTION 3: Deliberate "Navegar até aqui" — enables GPS route, computes leg TO target & plays from 0%
  const navigateToWaypoint = useCallback(
    (index: number) => {
      const targetIdx = Math.max(0, Math.min(allWaypoints.length - 1, index))
      setActiveWaypointIndex(targetIdx)
      setFocusScope('npc')
      setShowRouteState(true)
      if (allWaypoints.length < 2) return

      if (targetIdx === 0) {
        setTargetedLeg(null)
        playback.reset()
        playback.play()
        return
      }

      let fromIdx = targetIdx - 1
      if (
        Math.hypot(
          allWaypoints[targetIdx].worldX - allWaypoints[fromIdx].worldX,
          allWaypoints[targetIdx].worldY - allWaypoints[fromIdx].worldY,
        ) < 40
      ) {
        fromIdx = 0
      }

      setTargetedLeg({ fromIdx, toIdx: targetIdx })
      setPendingPlayOnLeg(true)
    },
    [allWaypoints, playback],
  )

  const restoreFullJourney = useCallback(() => {
    setTargetedLeg(null)
    setPendingPlayOnLeg(false)
    playback.reset()
  }, [playback])

  const exportVideoContractJson = useCallback(() => {
    if (!route) return null
    const contract = exportRouteForVideoEngine(route, `Quest #${params.questId} — ${params.questName}`)
    return JSON.stringify(contract, null, 2)
  }, [route, params.questId, params.questName])

  const completedStepsCount = params.steps.filter((s) => params.completedSteps[s.order]).length
  const activeWaypoint = allWaypoints[activeWaypointIndex] ?? allWaypoints[0] ?? null
  const targetedLegLabel = targetedLeg
    ? `${allWaypoints[targetedLeg.fromIdx]?.label ?? 'Origem'} → ${allWaypoints[targetedLeg.toIdx]?.label ?? 'Destino'}`
    : null

  return {
    questId: params.questId,
    questSlug: params.questSlug,
    questName: params.questName,
    allWaypoints,
    activeWaypoints,
    activeToGlobalIndex,
    displayActiveWaypointIndex,
    mappedStepsCount,
    totalStepsCount: params.steps.length,
    completedStepsCount,
    fullRoute,
    route,
    busy,
    viewMode,
    setViewMode,
    navMode,
    setNavMode,
    showRoute,
    setShowRoute,
    focusScope,
    selectedStepOrder,
    onlyRemaining,
    setOnlyRemaining,
    terrainData,
    activeWaypointIndex,
    activeWaypoint,
    targetedLegLabel,
    scaleTier,
    cameraFocusTick,
    cameraFocusPoint,
    playback,
    selectStep,
    selectWaypoint,
    selectRouteWaypoint,
    focusAllPoints,
    focusWorldCoords,
    navigateToWaypoint,
    restoreFullJourney,
    exportVideoContractJson,
  }
}
