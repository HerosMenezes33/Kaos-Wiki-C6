/**
 * KAOS Panoramic Quest Journey Overview GPS (Section 05)
 * Full-width panoramic interactive map prioritizing cartography and real curved routes.
 * - Fixed side waypoints panel REMOVED -> replaced by collapsible overlay drawer
 * - Compact floating controls directly over the map (Fit, Zoom +, Zoom -, Center, Restore, Expand, Play/Pause)
 * - Smooth drag-pan + wheel zoom + 3 automatic scale tiers (LOCAL / REGIONAL / MUNDIAL)
 * - Waypoint clicks manipulate the map ONLY (never scroll the page!)
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { LocaleCode } from '../../lib/i18n'
import { ADEN_C6_CALIBRATION, worldToMapPercent } from '../../lib/mapEngine'
import { formatEtaDuration } from '../../lib/navigation/navigationEngine'
import { getNavUiCopy } from '../../lib/navigation/navigationI18n'
import type { MapViewMode, NavMode } from '../../lib/navigation/navigationTypes'
import {
  buildQuestJourneyWaypoints,
  computeRouteFraming,
  type QuestNavigationController,
} from '../../lib/navigation/useQuestNavigationController'
import { useToast } from '../../lib/toastContext'
import { GpsPlaybackBar } from './GpsPlaybackBar'
import { GpsRouteOverlay } from './GpsRouteOverlay'
import { TerrainCanvasRenderer } from './TerrainCanvasRenderer'

export { buildQuestJourneyWaypoints }

const World3DExplorer = lazy(() =>
  import('./World3DExplorer').then((m) => ({ default: m.World3DExplorer })),
)

export interface QuestJourneyNavigatorProps {
  controller: QuestNavigationController
  startingLocation?: string | null
  locale: LocaleCode
  onOpenFullMap?: () => void
  onExpandModal?: () => void
}

export function QuestJourneyNavigator({
  controller,
  startingLocation,
  locale,
  onOpenFullMap,
  onExpandModal,
}: QuestJourneyNavigatorProps) {
  const navT = getNavUiCopy(locale)
  const { pushToast } = useToast()
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  const [zoom, setZoom] = useState(3.2)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [waypointsDrawerOpen, setWaypointsDrawerOpen] = useState(false)

  const {
    questId,
    questSlug,
    questName,
    allWaypoints,
    mappedStepsCount,
    totalStepsCount,
    completedStepsCount,
    route,
    busy,
    viewMode,
    setViewMode,
    navMode,
    setNavMode,
    onlyRemaining,
    setOnlyRemaining,
    terrainData,
    activeWaypointIndex,
    displayActiveWaypointIndex,
    activeWaypoint,
    targetedLegLabel,
    scaleTier,
    cameraFocusTick,
    cameraFocusPoint,
    playback,
    selectWaypoint,
    selectRouteWaypoint,
    navigateToWaypoint,
    restoreFullJourney,
    exportVideoContractJson,
  } = controller

  const computeCenterPan = useCallback((mapX: number, mapY: number, z: number) => {
    const canvasEl = stageRef.current?.querySelector('.map-canvas-transform') as HTMLElement | null
    const w = canvasEl?.offsetWidth || 380
    const h = canvasEl?.offsetHeight || 550
    return {
      x: Math.round((0.5 - mapX) * w * z),
      y: Math.round((0.5 - mapY) * h * z),
    }
  }, [])

  const fitQuestRoute = useCallback(() => {
    const pts = route?.segments.flatMap((s) => s.points) ?? []
    const src =
      pts.length > 0
        ? pts
        : allWaypoints.map((w) => ({ x: w.worldX, y: w.worldY }))
    const framed = computeRouteFraming(src, false)
    setZoom(framed.zoom)
    setPan(computeCenterPan(framed.cx, framed.cy, framed.zoom))
  }, [route, allWaypoints, computeCenterPan])

  useEffect(() => {
    fitQuestRoute()
  }, [fitQuestRoute])

  // React to waypoint selection camera focus requests (NO page scroll!)
  useEffect(() => {
    if (!cameraFocusPoint || cameraFocusTick === 0) return
    setZoom(cameraFocusPoint.zoom)
    setPan(computeCenterPan(cameraFocusPoint.mapX, cameraFocusPoint.mapY, cameraFocusPoint.zoom))
  }, [cameraFocusPoint, cameraFocusTick, computeCenterPan])

  // Sync Auto-Follow camera cleanly while playback is running
  useEffect(() => {
    if (!playback.autoFollow || !playback.cursor) return
    const z = Math.max(zoom, scaleTier === 'local' ? 5.6 : 3.2)
    setPan(computeCenterPan(playback.cursor.mapX, playback.cursor.mapY, z))
  }, [playback.autoFollow, playback.cursor, zoom, scaleTier, computeCenterPan])

  const centerActiveWaypoint = () => {
    if (!activeWaypoint) return
    const mp = worldToMapPercent(activeWaypoint.worldX, activeWaypoint.worldY, ADEN_C6_CALIBRATION)
    const nextZ = Math.max(zoom, scaleTier === 'local' ? 6.0 : 3.6)
    setZoom(nextZ)
    setPan(computeCenterPan(mp.mapX, mp.mapY, nextZ))
  }

  const handleExportVideo = () => {
    const json = exportVideoContractJson()
    if (!json) return
    try {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `kaos-quest-${questId}-${questSlug}-gps.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      // ignore in headless/jsdom
    }
    pushToast(`Rota da quest #${questId} exportada para KAOS Video Engine.`, { tone: 'success' })
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (viewMode === '3d' || (e.target as HTMLElement).closest('button, select, input, .kaos-gps-wp-drawer')) return
    setDragging(true)
    dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragRef.current) return
    setPan({
      x: dragRef.current.panX + (e.clientX - dragRef.current.x),
      y: dragRef.current.panY + (e.clientY - dragRef.current.y),
    })
  }

  const onPointerUp = () => {
    setDragging(false)
    dragRef.current = null
  }

  const onWheel = (e: React.WheelEvent) => {
    if (viewMode === '3d') return
    if (!e.ctrlKey && !e.shiftKey) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.5 : -0.5
    setZoom((z) => Math.max(1, Math.min(8, Number((z + delta).toFixed(2)))))
  }

  const pct = totalStepsCount ? Math.round((completedStepsCount / totalStepsCount) * 100) : 0
  const currentTheme: 'dark' | 'light' =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
      ? 'light'
      : 'dark'
  const scaleLabel =
    scaleTier === 'local' ? 'Escala Local' : scaleTier === 'regional' ? 'Escala Regional' : 'Escala Mundial'

  return (
    <div
      className="kaos-quest-gps-shell is-panoramic"
      data-testid="quest-journey-navigator"
      data-quest-id={questId}
      data-scale-tier={scaleTier}
    >
      {/* Top Panoramic Bar: Summary + View Modes + Route Mode + Collapsible Waypoints Drawer Toggle */}
      <div className="kaos-gps-pano-topbar">
        <div className="kaos-gps-pano-summary">
          <strong>🧭 {navT.journeyOverview}</strong>
          <span className="mini-tag">{scaleLabel}</span>
          <span className="mini-tag">
            {navT.mappedSteps}: {mappedStepsCount}/{totalStepsCount} · {allWaypoints.length} pts
          </span>
          <span className="mini-tag">
            {navT.completed}: {completedStepsCount}/{totalStepsCount} ({pct}%)
          </span>
          {route && (
            <span className="mini-tag">
              {(route.totalDistanceUnits / 1000).toFixed(1)}k u · {formatEtaDuration(route.totalDurationSeconds)}
              {route.totalCostAdena > 0 ? ` · ${route.totalCostAdena.toLocaleString()} Adena` : ''}
            </span>
          )}
          {targetedLegLabel && (
            <span className="mini-tag is-highlight">
              Trecho ativo: {targetedLegLabel}{' '}
              <button
                type="button"
                className="inline-link"
                style={{ marginLeft: 4, fontSize: '0.72rem' }}
                onClick={restoreFullJourney}
              >
                (ver jornada completa)
              </button>
            </span>
          )}
        </div>

        <div className="kaos-gps-pano-actions">
          <div className="kaos-map-view-modes" role="group" aria-label="Modo visual da jornada">
            {(['2d', 'terrain', '3d'] as MapViewMode[]).map((vm) => (
              <button
                key={vm}
                type="button"
                className={`pill ${viewMode === vm ? 'is-active' : ''}`}
                aria-pressed={viewMode === vm}
                data-testid={`quest-gps-view-${vm}`}
                onClick={() => setViewMode(vm)}
              >
                {navT.viewModes[vm]}
              </button>
            ))}
          </div>

          <select
            aria-label="Modo de rota da quest"
            className="pill"
            value={navMode}
            onChange={(e) => setNavMode(e.target.value as NavMode)}
            data-testid="quest-gps-mode-select"
          >
            <option value="roads">{navT.modes.roads}</option>
            <option value="shortest">{navT.modes.shortest}</option>
            <option value="fastest">{navT.modes.fastest}</option>
            <option value="walk-gk-soe">{navT.modes['walk-gk-soe']}</option>
            <option value="walk-only">{navT.modes['walk-only']}</option>
          </select>

          <button
            type="button"
            className={`pill ${waypointsDrawerOpen ? 'is-active' : ''}`}
            aria-expanded={waypointsDrawerOpen}
            onClick={() => setWaypointsDrawerOpen((v) => !v)}
            data-testid="quest-gps-waypoints-toggle"
          >
            📍 Waypoints ({allWaypoints.length}) {waypointsDrawerOpen ? '▴' : '▾'}
          </button>

          {completedStepsCount > 0 && completedStepsCount < totalStepsCount && (
            <button
              type="button"
              className={`pill ${onlyRemaining ? 'is-active' : ''}`}
              onClick={() => setOnlyRemaining(!onlyRemaining)}
            >
              {onlyRemaining ? 'Jornada completa' : 'Só restante'}
            </button>
          )}

          {onOpenFullMap && (
            <button type="button" className="pill" onClick={onOpenFullMap}>
              Mapa Mundial ↗
            </button>
          )}
        </div>
      </div>

      {/* 100% Full-Width Panoramic Interactive Map Stage */}
      <div
        ref={stageRef}
        className={`kaos-quest-gps-stage is-panoramic ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        data-testid="quest-gps-panoramic-stage"
      >
        {/* Compact Floating Controls Overlaid on Map */}
        <div className="kaos-gps-floating-controls" role="group" aria-label="Controles rápidos do mapa panorâmico">
          <button
            type="button"
            className={`pill ${playback.isPlaying ? 'is-active' : ''}`}
            onClick={playback.togglePlay}
            title={playback.isPlaying ? navT.pause : navT.play}
            data-testid="gps-float-play"
          >
            {playback.isPlaying ? '⏸' : '▶'}
          </button>
          {viewMode !== '3d' && (
            <>
              <button
                type="button"
                className="pill"
                onClick={() => setZoom((z) => Math.min(8, Number((z + 0.8).toFixed(2))))}
                title="Zoom +"
                data-testid="gps-float-zoom-in"
              >
                +
              </button>
              <button
                type="button"
                className="pill"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.8).toFixed(2))))}
                title="Zoom −"
                data-testid="gps-float-zoom-out"
              >
                −
              </button>
              <button
                type="button"
                className="pill"
                onClick={fitQuestRoute}
                title={navT.fitRoute}
                data-testid="gps-float-fit"
              >
                ⤢ Enquadrar
              </button>
              <button
                type="button"
                className="pill"
                onClick={centerActiveWaypoint}
                title="Centralizar ponto ativo"
                data-testid="gps-float-center"
              >
                ◎ Centralizar
              </button>
            </>
          )}
          <button
            type="button"
            className="pill"
            onClick={() => {
              restoreFullJourney()
              fitQuestRoute()
            }}
            title="Restaurar visualização"
            data-testid="gps-float-restore"
          >
            ↺ Restaurar
          </button>
          {onExpandModal && (
            <button type="button" className="pill" onClick={onExpandModal} title="Expandir mapa">
              ⛶ Expandir
            </button>
          )}
        </div>

        {/* Collapsible Waypoints Overlay Drawer (keeps map 100% full width by default) */}
        {waypointsDrawerOpen && (
          <aside className="kaos-gps-wp-drawer" aria-label="Lista recolhível de waypoints" data-testid="quest-gps-waypoints-drawer">
            <div className="window-head-row" style={{ marginBottom: 6 }}>
              <strong>Waypoints ({allWaypoints.length})</strong>
              <small>{startingLocation || 'Aden C6'}</small>
            </div>
            <ul className="kaos-quest-wp-list">
              {allWaypoints.map((wp, idx) => (
                <li key={wp.id}>
                  <div className={`kaos-quest-wp-row ${activeWaypointIndex === idx ? 'is-active' : ''} ${wp.completed ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className="kaos-quest-wp-select-btn"
                      onClick={() => selectWaypoint(idx)}
                      data-testid={`quest-pano-wp-btn-${idx}`}
                    >
                      <strong>
                        {wp.completed ? '✓ ' : `${idx + 1}. `}
                        {wp.label}
                      </strong>
                      <small>
                        X {Math.round(wp.worldX)}, Y {Math.round(wp.worldY)}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="pill"
                      style={{ fontSize: '0.72rem', padding: '2px 7px' }}
                      onClick={() => navigateToWaypoint(idx)}
                      title="Traçar e animar rota até este ponto"
                    >
                      ▶
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        )}

        {viewMode === '3d' ? (
          <Suspense
            fallback={
              <div className="kaos-3d-fallback">
                <p>Carregando terreno 3D da quest…</p>
              </div>
            }
          >
            <World3DExplorer
              locale={locale}
              terrain={terrainData}
              route={route}
              cursor={playback.cursor}
              focusWorld={{
                x: activeWaypoint?.worldX ?? allWaypoints[0]?.worldX ?? -82319,
                y: activeWaypoint?.worldY ?? allWaypoints[0]?.worldY ?? 244709,
                z: activeWaypoint?.worldZ ?? -3400,
              }}
              activeWaypointIndex={displayActiveWaypointIndex}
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
            {viewMode === 'terrain' && terrainData ? (
              <TerrainCanvasRenderer
                terrain={terrainData}
                calibration={ADEN_C6_CALIBRATION}
                theme={currentTheme}
              />
            ) : (
              <img
                className="map-base-img"
                src={ADEN_C6_CALIBRATION.localAsset}
                alt={`Mapa GPS da quest ${questName}`}
                draggable={false}
              />
            )}

            {route && playback.track && playback.cursor && (
              <GpsRouteOverlay
                route={route}
                track={playback.track}
                cursor={playback.cursor}
                zoom={zoom}
                calibration={ADEN_C6_CALIBRATION}
                activeWaypointIndex={displayActiveWaypointIndex}
                reducedMotion={playback.reducedMotion}
                onSelectWaypoint={selectRouteWaypoint}
              />
            )}
          </div>
        )}
      </div>

      {/* Compact Telemetry & Playback Bar */}
      {route && playback.cursor && (
        <GpsPlaybackBar
          locale={locale}
          route={route}
          cursor={playback.cursor}
          isPlaying={playback.isPlaying}
          speedMultiplier={playback.speedMultiplier}
          autoFollow={playback.autoFollow}
          compact
          onTogglePlay={playback.togglePlay}
          onReset={playback.reset}
          onNextObjective={playback.nextObjective}
          onChangeSpeed={playback.setSpeedMultiplier}
          onToggleAutoFollow={playback.toggleAutoFollow}
          onSeekProgress={playback.seekProgress}
          onFitRoute={fitQuestRoute}
          onExportVideoJson={handleExportVideo}
        />
      )}
      {busy && <small className="window-note">Traçando rota verificada na malha C6…</small>}
    </div>
  )
}
