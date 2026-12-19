/**
 * KAOS Definitive Sticky Contextual Quest Map Panel (L2Tools-inspired, Sections 03–11, 14)
 * Sits in the right 28% sticky column beside the 72% Tutorial Passo a Passo (and expands cleanly on Mobile).
 * Single unified QuestNavigationController (zero duplicate Journey Overview or engines!).
 *
 * Strictly enforces:
 * - Initial load: selects starting NPC, centers its location, displays /loc coordinates
 * - Clicking step/NPC/objective chip: updates map framing & highlight ONLY (NEVER scrolls page, redirects, or completes step!)
 * - Focus selectors: "Todos os pontos" + individual NPCs/objectives
 * - 4 View Modes: 2D, Terrain, 3D, Exploração de Aden (preserving step, NPC, location, route & context)
 * - Integrated GPS toggle: "[ ] Mostrar percurso até este objetivo" (OFF = markers only; ON = curved polyline + animated beacon)
 * - Compact floating controls directly over the map: Zoom +, Zoom −, Centralizar, Restaurar, Expandir, Play/Pause
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LocaleCode } from '../../lib/i18n'
import { ADEN_C6_CALIBRATION, worldToMapPercent } from '../../lib/mapEngine'
import { formatEtaDuration } from '../../lib/navigation/navigationEngine'
import { getNavUiCopy } from '../../lib/navigation/navigationI18n'
import type { NavMode } from '../../lib/navigation/navigationTypes'
import {
  computeRouteFraming,
  type QuestMapViewMode,
  type QuestNavigationController,
} from '../../lib/navigation/useQuestNavigationController'
import { GpsRouteOverlay } from './GpsRouteOverlay'

export interface ContextualQuestMapPanelProps {
  controller: QuestNavigationController
  startingLocation?: string | null
  locale: LocaleCode
}

const VIEW_MODES: Array<{ id: QuestMapViewMode; label: string }> = [
  { id: '2d', label: 'Mapa 2D' },
  { id: 'aden', label: 'Visão de Aden' },
]

export function ContextualQuestMapPanel({
  controller,
  startingLocation,
  locale,
}: ContextualQuestMapPanelProps) {
  const navT = getNavUiCopy(locale)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  const [zoom, setZoom] = useState(5.4)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  // Close in-place expanded view on ESC and lock body scroll while open
  useEffect(() => {
    if (!isExpanded) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isExpanded])

  const {
    allWaypoints,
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
    activeWaypointIndex,
    displayActiveWaypointIndex,
    activeWaypoint,
    scaleTier,
    cameraFocusTick,
    cameraFocusPoint,
    playback,
    selectWaypoint,
    selectRouteWaypoint,
    focusAllPoints,
    restoreFullJourney,
  } = controller

  const clampPan = useCallback((rawX: number, rawY: number, targetZoom: number) => {
    const stage = stageRef.current
    const canvas = stage?.querySelector('.map-canvas-transform') as HTMLElement | null
    const stageW = stage?.clientWidth || 340
    const stageH = stage?.clientHeight || 420
    const canvasW = canvas?.offsetWidth || stageW
    const canvasH = canvas?.offsetHeight || canvasW * (2620 / 1812)
    const maxPanX = Math.max(0, (canvasW * targetZoom - stageW) / 2)
    const maxPanY = Math.max(0, (canvasH * targetZoom - stageH) / 2)
    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, rawX)),
      y: Math.max(-maxPanY, Math.min(maxPanY, rawY)),
    }
  }, [])

  const centerOn = useCallback(
    (mapX: number, mapY: number, targetZoom: number) => {
      const stage = stageRef.current
      const canvas = stage?.querySelector('.map-canvas-transform') as HTMLElement | null
      const w = canvas?.offsetWidth || stage?.clientWidth || 340
      const h = canvas?.offsetHeight || w * (2620 / 1812)
      const z = Math.max(1.05, Math.min(10, targetZoom))
      setZoom(z)
      setPan(clampPan((0.5 - mapX) * w * z, (0.5 - mapY) * h * z, z))
    },
    [clampPan],
  )

  // Initial focus: Section 04 — center starting NPC on open
  useEffect(() => {
    const first = allWaypoints[0]
    if (!first) return
    const timer = window.setTimeout(() => {
      const mp = worldToMapPercent(first.worldX, first.worldY, ADEN_C6_CALIBRATION)
      const z = scaleTier === 'local' ? 5.6 : scaleTier === 'regional' ? 3.8 : 2.6
      centerOn(mp.mapX, mp.mapY, z)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [allWaypoints, scaleTier, centerOn])

  // Sync camera whenever user selects a step, NPC, or "Todos os pontos"
  useEffect(() => {
    if (!cameraFocusPoint) return
    const z = viewMode === 'aden' ? 1.15 : cameraFocusPoint.zoom
    centerOn(cameraFocusPoint.mapX, cameraFocusPoint.mapY, z)
  }, [cameraFocusTick, cameraFocusPoint, viewMode, centerOn])

  // When switching to "Aden" continent exploration mode, zoom out smoothly preserving target!
  useEffect(() => {
    if (viewMode === 'aden') {
      const wp = activeWaypoint ?? allWaypoints[0]
      if (wp) {
        const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
        centerOn(mp.mapX, mp.mapY, 1.15)
      } else {
        centerOn(0.5, 0.5, 1.05)
      }
    } else if (viewMode === '2d' || viewMode === 'terrain') {
      if (focusScope === 'all') {
        const framing = computeRouteFraming(
          allWaypoints.map((w) => ({ x: w.worldX, y: w.worldY })),
          true,
        )
        centerOn(framing.cx, framing.cy, framing.zoom)
      } else if (activeWaypoint) {
        const mp = worldToMapPercent(activeWaypoint.worldX, activeWaypoint.worldY, ADEN_C6_CALIBRATION)
        const z = scaleTier === 'local' ? 5.6 : scaleTier === 'regional' ? 3.8 : 2.6
        centerOn(mp.mapX, mp.mapY, z)
      }
    }
  }, [viewMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Optional auto-follow during GPS playback (yields cleanly if user drags!)
  useEffect(() => {
    if (!showRoute || !playback.autoFollow || !playback.isPlaying || !playback.cursor || dragging || viewMode === '3d') {
      return
    }
    const z = viewMode === 'aden' ? 1.35 : Math.max(zoom, 3.2)
    centerOn(playback.cursor.mapX, playback.cursor.mapY, z)
  }, [showRoute, playback.autoFollow, playback.isPlaying, playback.cursor, dragging, viewMode, zoom, centerOn])

  const handleRecenter = () => {
    if (viewMode === 'aden') {
      const wp = activeWaypoint ?? allWaypoints[0]
      if (wp) {
        const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
        centerOn(mp.mapX, mp.mapY, 1.15)
      }
      return
    }
    if (focusScope === 'all') {
      focusAllPoints()
      return
    }
    const wp = activeWaypoint ?? allWaypoints[0]
    if (!wp) return
    const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
    const z = scaleTier === 'local' ? 5.6 : scaleTier === 'regional' ? 3.8 : 2.6
    centerOn(mp.mapX, mp.mapY, z)
  }

  const handleRestore = () => {
    restoreFullJourney()
    setShowRoute(false)
    selectWaypoint(0)
  }

  const onStagePointerDown = (e: React.PointerEvent) => {
    if (viewMode === '3d') return
    if ((e.target as HTMLElement).closest('button, input, select, label')) return
    setDragging(true)
    dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onStagePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragRef.current) return
    const nextX = dragRef.current.panX + (e.clientX - dragRef.current.x)
    const nextY = dragRef.current.panY + (e.clientY - dragRef.current.y)
    setPan(clampPan(nextX, nextY, zoom))
  }

  const onStagePointerUp = () => {
    setDragging(false)
    dragRef.current = null
  }

  const onStageWheel = (e: React.WheelEvent) => {
    if (viewMode === '3d') return
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.18 : 0.85
    const nextZoom = Math.max(1.05, Math.min(10, Number((zoom * factor).toFixed(2))))
    setZoom(nextZoom)
    setPan((prev) => clampPan(prev.x, prev.y, nextZoom))
  }

  // 2D-only map panel: always normalize legacy 3d/terrain viewMode back to 2d
  useEffect(() => {
    if (viewMode === '3d' || viewMode === 'terrain') {
      setViewMode('2d')
    }
  }, [viewMode, setViewMode])

  const panelContent = (
    <section
      className={`kaos-quest-sticky-map-panel ${isExpanded ? 'is-expanded' : ''}`}
      aria-label="Mapa contextual interativo da quest"
      data-testid="quest-contextual-sticky-map"
      data-expanded={isExpanded ? 'true' : 'false'}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Compact Context Header: Active Step + Location + Selected NPC */}
      <header className="kaos-ctx-map-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="mini-tag is-active" data-testid="ctx-active-step-badge">
              Etapa {String(selectedStepOrder).padStart(2, '0')}
            </span>
            <span className="kaos-ctx-map-sub" style={{ fontWeight: 600 }}>
              {activeWaypoint?.locationName || startingLocation || 'Aden C6'}
            </span>
          </div>
          <h3 data-testid="ctx-map-active-npc">
            {focusScope === 'all' ? 'Todos os objetivos da quest' : activeWaypoint?.label ?? 'Aden C6'}
          </h3>
        </div>
        {isExpanded && (
          <button
            type="button"
            className="pill is-active"
            style={{ fontSize: '0.72rem', padding: '3px 9px', flexShrink: 0 }}
            onClick={() => setIsExpanded(false)}
            data-testid="ctx-collapse-btn"
          >
            Reduzir ✕
          </button>
        )}
      </header>

      {/* Clean Segmented View Switch: Mapa 2D | Visão de Aden */}
      <div className="kaos-map-mode-switch" role="tablist" aria-label="Modo de visualização do mapa">
        {VIEW_MODES.map((vm) => (
          <button
            key={vm.id}
            type="button"
            role="tab"
            aria-selected={viewMode === vm.id}
            className={`kaos-map-mode-btn ${viewMode === vm.id ? 'is-active' : ''}`}
            onClick={() => setViewMode(vm.id)}
            data-testid={`ctx-map-view-${vm.id}`}
          >
            {vm.id === '2d' ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                <line x1="8" y1="2" x2="8" y2="18" />
                <line x1="16" y1="6" x2="16" y2="22" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="3" />
                <line x1="12" y1="2" x2="12" y2="5" />
                <line x1="12" y1="19" x2="12" y2="22" />
                <line x1="2" y1="12" x2="5" y2="12" />
                <line x1="19" y1="12" x2="22" y2="12" />
              </svg>
            )}
            <span>{vm.label}</span>
          </button>
        ))}
      </div>

      {/* Primary Interactive Map Viewport (Tall Edge-to-Edge Portrait Stage — ZERO Black Voids!) */}
      <div
        ref={stageRef}
        className={`kaos-ctx-map-stage is-primary ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
        onWheel={onStageWheel}
      >
        {/* Minimal Vertical Translucent Controls on Top-Right Edge (L2Tools style) */}
        <div className="kaos-ctx-floating-bar is-vertical-right" role="toolbar" aria-label="Controles do mapa contextual">
          {showRoute && route && (
            <button
              type="button"
              className={`kaos-ctx-map-icon-btn ${playback.isPlaying ? 'is-active' : ''}`}
              onClick={playback.togglePlay}
              aria-label={playback.isPlaying ? 'Pausar navegação' : 'Iniciar navegação'}
              title={playback.isPlaying ? 'Pausar navegação' : 'Iniciar navegação'}
              data-testid="ctx-float-play"
            >
              {playback.isPlaying ? '⏸' : '▶'}
            </button>
          )}
          {viewMode !== '3d' && (
            <>
              <button
                type="button"
                className="kaos-ctx-map-icon-btn"
                onClick={() => {
                  const nz = Math.min(10, Number((zoom * 1.25).toFixed(2)))
                  setZoom(nz)
                  setPan((p) => clampPan(p.x, p.y, nz))
                }}
                aria-label="Aumentar zoom"
                title="Zoom +"
                data-testid="ctx-zoom-in"
              >
                +
              </button>
              <button
                type="button"
                className="kaos-ctx-map-icon-btn"
                onClick={() => {
                  const nz = Math.max(1.05, Number((zoom * 0.8).toFixed(2)))
                  setZoom(nz)
                  setPan((p) => clampPan(p.x, p.y, nz))
                }}
                aria-label="Diminuir zoom"
                title="Zoom −"
                data-testid="ctx-zoom-out"
              >
                −
              </button>
              <button
                type="button"
                className="kaos-ctx-map-icon-btn"
                onClick={handleRecenter}
                aria-label="Centralizar objetivo"
                title="Centralizar"
                data-testid="ctx-recenter-btn"
              >
                ◎
              </button>
            </>
          )}
          <button
            type="button"
            className="kaos-ctx-map-icon-btn"
            onClick={handleRestore}
            aria-label="Restaurar mapa"
            title="Restaurar"
            data-testid="ctx-restore-btn"
          >
            ↺
          </button>
          <button
            type="button"
            className="kaos-ctx-map-icon-btn"
            onClick={() => setIsExpanded((v) => !v)}
            aria-label={isExpanded ? 'Reduzir mapa' : 'Expandir mapa'}
            title={isExpanded ? 'Reduzir mapa' : 'Expandir mapa'}
            data-testid="ctx-expand-btn"
          >
            {isExpanded ? '✕' : '⛶'}
          </button>
        </div>

        <div
          className="map-canvas-transform"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            '--map-zoom': zoom,
          } as React.CSSProperties}
        >
          <img
            className="map-base-img"
            src={ADEN_C6_CALIBRATION.localAsset}
            alt={`Mapa contextual 2D de ${activeWaypoint?.label ?? startingLocation ?? 'Aden C6'}`}
            draggable={false}
          />

          {route && playback.track && playback.cursor && (
            <GpsRouteOverlay
              route={route}
              track={playback.track}
              cursor={playback.cursor}
              zoom={zoom}
              calibration={ADEN_C6_CALIBRATION}
              activeWaypointIndex={displayActiveWaypointIndex}
              reducedMotion={playback.reducedMotion}
              showRouteLines={showRoute}
              focusedOnly={!showRoute && focusScope === 'npc'}
              onSelectWaypoint={selectRouteWaypoint}
            />
          )}
        </div>
      </div>

      {/* Section 05: Compact Objective Focus Selectors ("Todos os pontos" + NPCs) */}
      <div className="kaos-ctx-wp-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', opacity: 0.78 }}>
            Focar objetivo ({allWaypoints.length})
          </span>
          <span style={{ fontSize: '0.68rem', opacity: 0.65 }}>
            {viewMode === 'aden' ? 'Aden completo' : scaleTier === 'local' ? 'Zoom local' : scaleTier === 'regional' ? 'Zoom regional' : 'Zoom mundial'}
          </span>
        </div>
        <div className="kaos-ctx-wp-chips" role="list" aria-label="Seletores de foco no mapa">
          <button
            type="button"
            className={`kaos-ctx-wp-chip ${focusScope === 'all' ? 'is-active' : ''}`}
            onClick={focusAllPoints}
            data-testid="ctx-focus-all-btn"
          >
            Todos os pontos
          </button>
          {allWaypoints.map((wp, idx) => (
            <button
              key={`ctx-wp-${wp.id}-${idx}`}
              type="button"
              className={`kaos-ctx-wp-chip ${focusScope === 'npc' && idx === activeWaypointIndex ? 'is-active' : ''} ${wp.completed ? 'is-done' : ''}`}
              onClick={() => selectWaypoint(idx)}
              data-testid={`quest-wp-btn-${idx}`}
            >
              {wp.completed ? '✓ ' : `${idx + 1}. `}
              {wp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 07: Prominent Route & Teleport Planner Tool */}
      <div className={`kaos-ctx-gps-box ${showRoute ? 'is-active' : ''}`}>
        <div className="kaos-ctx-gps-planner-head">
          <span className="kaos-ctx-gps-launch-left">
            <span className="kaos-ctx-gps-launch-icon" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="3 11 22 2 13 21 11 13 3 11" />
              </svg>
            </span>
            <span className="kaos-ctx-gps-launch-text">
              <strong>Planejador de Rota &amp; Teleporte</strong>
              <small>Compare caminhada, Gatekeeper e Scroll of Escape até o objetivo.</small>
            </span>
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showRoute}
          className={`kaos-ctx-gps-cta-btn ${showRoute ? 'is-active' : ''}`}
          onClick={() => setShowRoute(!showRoute)}
          data-testid="ctx-show-route-toggle"
        >
          <span>{showRoute ? 'Rota e custos ativos' : 'Calcular rota e custos'}</span>
          <span className={`kaos-ctx-gps-launch-badge ${showRoute ? 'is-active' : ''}`}>
            {showRoute ? 'Ativo ✓' : 'Abrir →'}
          </span>
        </button>

        {showRoute && (
          <div className="kaos-ctx-gps-controls" data-testid="ctx-gps-active-controls">
            <div className="kaos-ctx-gps-row">
              <select
                className="kaos-gps-select"
                value={navMode}
                onChange={(e) => setNavMode(e.target.value as NavMode)}
                aria-label="Tipo de navegação GPS"
                data-testid="ctx-nav-mode-select"
              >
                <option value="roads">{navT.modes.roads}</option>
                <option value="shortest">{navT.modes.shortest}</option>
                <option value="fastest">{navT.modes.fastest}</option>
                <option value="walk-gk-soe">{navT.modes['walk-gk-soe']}</option>
                <option value="walk-only">{navT.modes['walk-only']}</option>
              </select>

              <button
                type="button"
                className={`kaos-ctx-gps-play-btn ${playback.isPlaying ? 'is-playing' : ''}`}
                onClick={playback.togglePlay}
                data-testid="gps-play-toggle"
              >
                {playback.isPlaying ? '⏸ Pausar' : '▶ Iniciar'}
              </button>

              <select
                className="kaos-gps-select"
                value={playback.speedMultiplier}
                onChange={(e) => playback.setSpeedMultiplier(Number(e.target.value))}
                aria-label="Velocidade da animação"
                data-testid="gps-speed-select"
                style={{ width: 64 }}
              >
                <option value={1}>1×</option>
                <option value={2}>2×</option>
                <option value={5}>5×</option>
                <option value={10}>10×</option>
              </select>
            </div>

            <div className="kaos-ctx-gps-row" style={{ justifyContent: 'space-between' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.73rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={playback.autoFollow}
                  onChange={(e) => playback.setAutoFollow(e.target.checked)}
                  data-testid="ctx-autofollow-toggle"
                />
                <span>Acompanhar câmera</span>
              </label>

              {route && (
                <span style={{ fontSize: '0.73rem', opacity: 0.88 }} data-testid="ctx-route-summary">
                  {busy
                    ? 'Calculando…'
                    : `${(route.totalDistanceUnits / 1000).toFixed(1)}k u · ${formatEtaDuration(route.totalDurationSeconds)}${route.totalCostAdena > 0 ? ` · ${route.totalCostAdena.toLocaleString()}a` : ''}`}
                </span>
              )}
            </div>

            {/* Compact Transport Type Legend (Section 07) */}
            <div className="kaos-ctx-route-legend" aria-label="Legenda dos tipos de transporte">
              <span><i className="leg-walk" /> Caminhada</span>
              <span><i className="leg-tp" /> Teleporte</span>
              <span><i className="leg-soe" /> SOE</span>
              <span><i className="leg-unk" /> Desconhecido</span>
            </div>
          </div>
        )}
      </div>
    </section>
  )

  if (isExpanded && typeof document !== 'undefined') {
    return createPortal(
      <div
        className="kaos-ctx-map-fullscreen-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Mapa contextual expandido"
        onClick={() => setIsExpanded(false)}
      >
        {panelContent}
      </div>,
      document.body,
    )
  }

  return panelContent
}
