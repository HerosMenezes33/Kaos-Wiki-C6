import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ADEN_C6_CALIBRATION,
  buildUnifiedMapMarkers,
  worldToMapPercent,
  type MapLayerId,
} from '../lib/mapEngine'
import { createCoordinate3D, inferVerticalFloorId, kaosMapProvider } from '../lib/map/kaosMapProvider'
import type { NavMode, NavWaypoint } from '../lib/navigation/navigationTypes'
import { useToast } from '../lib/toastContext'
import { KaosInteractiveMap } from './KaosInteractiveMap'
import { ShareTriggerButton } from './ShareTriggerButton'

export interface ContextualMapModalProps {
  open: boolean
  title: string
  subtitle?: string
  entitySlug?: string
  layers?: MapLayerId[]
  initialWaypoints?: NavWaypoint[]
  initialNavMode?: NavMode
  fullMapHref?: string
  onClose: () => void
  onNavigate?: (to: string) => void
}

interface ResolvedTarget {
  label: string
  entityId: string
  entityType: 'npc' | 'monster' | 'raid-boss' | 'grand-boss' | 'city'
  worldX: number
  worldY: number
  worldZ: number
  mapX: number
  mapY: number
  extraSpawns: Array<{ worldX: number; worldY: number; worldZ: number; mapX: number; mapY: number }>
}

function parseCoordsFromSubtitle(subtitle?: string): { x: number; y: number; z: number } | null {
  if (!subtitle) return null
  const m = subtitle.match(/L2\s+(-?\d+)\s*,\s*(-?\d+)(?:\s*,\s*(-?\d+))?/i)
  if (!m) return null
  return {
    x: Number(m[1]),
    y: Number(m[2]),
    z: m[3] ? Number(m[3]) : -3400,
  }
}

export function ContextualMapModal({
  open,
  title,
  subtitle,
  entitySlug,
  layers,
  initialWaypoints,
  initialNavMode,
  fullMapHref,
  onClose,
  onNavigate,
}: ContextualMapModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const { pushToast } = useToast()

  const isMultiWaypointGps = Boolean(initialWaypoints && initialWaypoints.length >= 2)

  const [viewMode, setViewMode] = useState<'2d' | 'aden'>('2d')
  const [zoom, setZoom] = useState(2.8)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  // Resolve target coordinates cleanly from initialWaypoints[0], unified markers, or subtitle L2 X, Y
  const resolvedTarget = useMemo<ResolvedTarget | null>(() => {
    if (!open || isMultiWaypointGps) return null

    if (initialWaypoints && initialWaypoints.length === 1) {
      const wp = initialWaypoints[0]
      const mp = worldToMapPercent(wp.worldX, wp.worldY, ADEN_C6_CALIBRATION)
      return {
        label: wp.label || title,
        entityId: String(wp.npcId ?? wp.entitySlug ?? wp.id),
        entityType: wp.npcId ? 'npc' : 'monster',
        worldX: wp.worldX,
        worldY: wp.worldY,
        worldZ: wp.worldZ ?? -3400,
        mapX: mp.mapX,
        mapY: mp.mapY,
        extraSpawns: [],
      }
    }

    const allMarkers = buildUnifiedMapMarkers()
    const slugLower = (entitySlug || '').toLowerCase()
    const titleSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const matches = allMarkers.filter((m) => {
      if (m.worldX === null || m.worldY === null) return false
      const mSlug = (m.entitySlug || '').toLowerCase()
      const mNameSlug = m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      return (
        (slugLower && (mSlug === slugLower || m.id.toLowerCase() === slugLower || mNameSlug === slugLower)) ||
        mNameSlug === titleSlug ||
        m.name.toLowerCase() === title.toLowerCase()
      )
    })

    if (matches.length > 0) {
      const primary = matches[0]
      const wx = primary.worldX!
      const wy = primary.worldY!
      const wz = primary.worldZ ?? -3400
      const mp = worldToMapPercent(wx, wy, ADEN_C6_CALIBRATION)
      const extras = matches.slice(1, 12).map((m) => {
        const emp = worldToMapPercent(m.worldX!, m.worldY!, ADEN_C6_CALIBRATION)
        return { worldX: m.worldX!, worldY: m.worldY!, worldZ: m.worldZ ?? -3400, mapX: emp.mapX, mapY: emp.mapY }
      })
      const et: ResolvedTarget['entityType'] =
        primary.entityType === 'raid-boss'
          ? 'raid-boss'
          : primary.entityType === 'npc'
            ? 'npc'
            : primary.entityType === 'city'
              ? 'city'
              : 'monster'
      return {
        label: primary.name || title,
        entityId: String(primary.canonicalNpcId ?? primary.entitySlug ?? primary.id),
        entityType: et,
        worldX: wx,
        worldY: wy,
        worldZ: wz,
        mapX: mp.mapX,
        mapY: mp.mapY,
        extraSpawns: extras,
      }
    }

    const parsed = parseCoordsFromSubtitle(subtitle)
    if (parsed) {
      const mp = worldToMapPercent(parsed.x, parsed.y, ADEN_C6_CALIBRATION)
      return {
        label: title,
        entityId: entitySlug || titleSlug,
        entityType: /raid|boss/i.test(subtitle || '') ? 'raid-boss' : 'monster',
        worldX: parsed.x,
        worldY: parsed.y,
        worldZ: parsed.z,
        mapX: mp.mapX,
        mapY: mp.mapY,
        extraSpawns: [],
      }
    }

    return null
  }, [open, isMultiWaypointGps, initialWaypoints, entitySlug, title, subtitle])

  const clampPan = useCallback((rawX: number, rawY: number, targetZoom: number) => {
    const stage = stageRef.current
    const canvas = stage?.querySelector('.map-canvas-transform') as HTMLElement | null
    const stageW = stage?.clientWidth || 920
    const stageH = stage?.clientHeight || 520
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
      const w = canvas?.offsetWidth || stage?.clientWidth || 920
      const h = canvas?.offsetHeight || w * (2620 / 1812)
      const z = Math.max(1.0, Math.min(6.5, targetZoom))
      setZoom(z)
      setPan(clampPan((0.5 - mapX) * w * z, (0.5 - mapY) * h * z, z))
    },
    [clampPan],
  )

  useEffect(() => {
    if (!open || isMultiWaypointGps || !resolvedTarget) return
    setViewMode('2d')
    const timer = window.setTimeout(() => {
      centerOn(resolvedTarget.mapX, resolvedTarget.mapY, 2.6)
    }, 50)
    return () => window.clearTimeout(timer)
  }, [open, isMultiWaypointGps, resolvedTarget, centerOn])

  useEffect(() => {
    if (!open) return
    closeBtnRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const activeFloorId = resolvedTarget
    ? inferVerticalFloorId({ x: resolvedTarget.worldX, y: resolvedTarget.worldY, z: resolvedTarget.worldZ })
    : null

  const externalExplorerLink = resolvedTarget
    ? kaosMapProvider.openExternal({
        entityId: resolvedTarget.entityId,
        entityType: resolvedTarget.entityType,
        name: resolvedTarget.label,
        coords: createCoordinate3D(resolvedTarget.worldX, resolvedTarget.worldY, resolvedTarget.worldZ),
        confidence: 'verified',
        source: 'kaos-public-c6.sqlite',
        floorId: activeFloorId,
      })
    : null

  const copyCoords = () => {
    if (!resolvedTarget) return
    const loc = `/loc ${Math.round(resolvedTarget.worldX)} ${Math.round(resolvedTarget.worldY)} ${Math.round(resolvedTarget.worldZ)}`
    navigator.clipboard?.writeText(loc).then(
      () => pushToast(`Coordenadas copiadas: ${loc}`),
      () => pushToast(loc),
    )
  }

  const onStagePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement)?.closest('button, a')) return
    setDragging(true)
    dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onStagePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    setPan(clampPan(dragRef.current.panX + dx, dragRef.current.panY + dy, zoom))
  }

  const onStagePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    ;(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId)
  }

  const onStageWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.2 : 0.84
    const nextZoom = Math.max(1.0, Math.min(6.5, Number((zoom * factor).toFixed(2))))
    setZoom(nextZoom)
    setPan((prev) => clampPan(prev.x, prev.y, nextZoom))
  }

  return (
    <div
      className="kaos-map-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kaos-contextual-map-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-map-modal-shell" data-testid="contextual-map-modal">
        <div className="kaos-map-modal-head">
          <div>
            <h2 id="kaos-contextual-map-title">{title}</h2>
            {subtitle && <p className="window-note" style={{ margin: '2px 0 0' }}>{subtitle}</p>}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {fullMapHref && onNavigate && (
              <button
                type="button"
                className="pill"
                onClick={() => {
                  onClose()
                  onNavigate(fullMapHref)
                }}
              >
                Abrir Mapa Mundial ↗
              </button>
            )}
            <ShareTriggerButton
              compact
              context={{
                entityType: 'map',
                entityId: entitySlug || 'aden-interlude',
                title,
                description: subtitle || `${title} — Mapa Interativo & GPS de Aden (Lineage II Interlude C6)`,
                canonicalPath: fullMapHref || (entitySlug ? `/map/${entitySlug}` : '/map'),
                iconPath: '/assets/maps/aden-interlude.jpg',
                highlights: [
                  entitySlug ? `Entidade: ${entitySlug}` : 'Aden Interlude C6',
                  layers?.length ? `Camadas: ${layers.join(', ')}` : 'Mapa Calibrado C6',
                ],
              }}
            />
            <button
              ref={closeBtnRef}
              type="button"
              className="pill is-active"
              aria-label="Fechar mapa contextual"
              onClick={onClose}
            >
              Fechar ✕
            </button>
          </div>
        </div>

        <div className="kaos-map-modal-body">
          {!isMultiWaypointGps ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Clean Quest-Style Coords & View Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(11, 18, 32, 0.72)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {resolvedTarget ? (
                    <>
                      <code style={{ fontSize: '0.82rem', color: '#e2e8f0' }} data-testid="modal-target-coords">
                        X {Math.round(resolvedTarget.worldX)} · Y {Math.round(resolvedTarget.worldY)} · Z{' '}
                        {Math.round(resolvedTarget.worldZ)}
                      </code>
                      {activeFloorId && (
                        <span className="mini-tag" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                          {activeFloorId}
                        </span>
                      )}
                      <button type="button" className="pill" style={{ fontSize: '0.74rem', padding: '2px 9px' }} onClick={copyCoords}>
                        Copiar /loc
                      </button>
                      {externalExplorerLink && (
                        <a
                          href={externalExplorerLink.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pill"
                          style={{ fontSize: '0.74rem', padding: '2px 9px', textDecoration: 'none' }}
                          title={externalExplorerLink.disclaimer}
                        >
                          L2Tools 3D ↗
                        </a>
                      )}
                    </>
                  ) : (
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Coordenadas exatas não registradas no catálogo 2D — exibindo mapa de Aden C6
                    </span>
                  )}
                </div>

                <div className="kaos-map-mode-switch" role="tablist" aria-label="Enquadramento do mapa 2D">
                  {resolvedTarget && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === '2d'}
                      className={`kaos-map-mode-btn ${viewMode === '2d' ? 'is-active' : ''}`}
                      style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                      onClick={() => {
                        setViewMode('2d')
                        centerOn(resolvedTarget.mapX, resolvedTarget.mapY, 2.6)
                      }}
                    >
                      🗺 Foco Local
                    </button>
                  )}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'aden' || !resolvedTarget}
                    className={`kaos-map-mode-btn ${viewMode === 'aden' || !resolvedTarget ? 'is-active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                    onClick={() => {
                      setViewMode('aden')
                      centerOn(resolvedTarget?.mapX ?? 0.5, resolvedTarget?.mapY ?? 0.5, 1.0)
                    }}
                  >
                    ◎ Visão Geral de Aden
                  </button>
                </div>
              </div>

              {/* Edge-to-Edge 2D Aden Map Stage — ZERO Black Voids, ZERO Clutter Bubbles! */}
              <div
                ref={stageRef}
                className={`kaos-ctx-map-stage is-primary ${dragging ? 'is-dragging' : ''}`}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 'min(64vh, 560px)',
                  minHeight: 380,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#0b1220',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: dragging ? 'grabbing' : 'grab',
                }}
                onPointerDown={onStagePointerDown}
                onPointerMove={onStagePointerMove}
                onPointerUp={onStagePointerUp}
                onPointerCancel={onStagePointerUp}
                onWheel={onStageWheel}
              >
                {/* Sleek Vertical Translucent Controls (Top-Right) */}
                <div className="kaos-ctx-floating-bar is-vertical-right" role="toolbar" aria-label="Controles do mapa">
                  <button
                    type="button"
                    className="kaos-ctx-map-icon-btn"
                    onClick={() => {
                      const nz = Math.min(6.5, Number((zoom * 1.25).toFixed(2)))
                      setZoom(nz)
                      setPan((p) => clampPan(p.x, p.y, nz))
                    }}
                    aria-label="Aumentar zoom"
                    title="Zoom +"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="kaos-ctx-map-icon-btn"
                    onClick={() => {
                      const nz = Math.max(1.0, Number((zoom * 0.8).toFixed(2)))
                      setZoom(nz)
                      setPan((p) => clampPan(p.x, p.y, nz))
                    }}
                    aria-label="Diminuir zoom"
                    title="Zoom −"
                  >
                    −
                  </button>
                  {resolvedTarget && (
                    <button
                      type="button"
                      className="kaos-ctx-map-icon-btn"
                      onClick={() => {
                        setViewMode('2d')
                        centerOn(resolvedTarget.mapX, resolvedTarget.mapY, 2.6)
                      }}
                      aria-label="Centralizar alvo"
                      title="Centralizar alvo"
                    >
                      ◎
                    </button>
                  )}
                  <button
                    type="button"
                    className="kaos-ctx-map-icon-btn"
                    onClick={() => {
                      setViewMode('aden')
                      centerOn(resolvedTarget?.mapX ?? 0.5, resolvedTarget?.mapY ?? 0.5, 1.0)
                    }}
                    aria-label="Visão geral"
                    title="Visão geral"
                  >
                    ↺
                  </button>
                </div>

                <div
                  className="map-canvas-transform"
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: 'auto',
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    '--map-zoom': zoom,
                  } as React.CSSProperties}
                >
                  <img
                    className="map-base-img"
                    src={ADEN_C6_CALIBRATION.localAsset}
                    alt={`Localização de ${resolvedTarget?.label ?? title} em Aden (Interlude C6)`}
                    draggable={false}
                    style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none' }}
                  />

                  {/* Crisp Aspect-True KAOS 2D Pin & Floating Nameplate */}
                  {resolvedTarget && (
                    <div className="kaos-gps-pins-layer">
                      {resolvedTarget.extraSpawns.map((sp, i) => (
                        <div
                          key={`extra-sp-${i}`}
                          className="kaos-map-pin-wrap is-step"
                          style={{
                            left: `${(sp.mapX * 100).toFixed(4)}%`,
                            top: `${(sp.mapY * 100).toFixed(4)}%`,
                          }}
                          title={`${resolvedTarget.label} · Spawn #${i + 2} (X ${Math.round(sp.worldX)}, Y ${Math.round(sp.worldY)})`}
                        >
                          <span className="kaos-map-pin-medallion">
                            <span className="kaos-map-pin-core">{i + 2}</span>
                          </span>
                        </div>
                      ))}

                      <div
                        className="kaos-map-pin-wrap is-active is-focused"
                        style={{
                          left: `${(resolvedTarget.mapX * 100).toFixed(4)}%`,
                          top: `${(resolvedTarget.mapY * 100).toFixed(4)}%`,
                        }}
                        data-testid="modal-target-pin"
                        title={`${resolvedTarget.label} (X ${Math.round(resolvedTarget.worldX)}, Y ${Math.round(resolvedTarget.worldY)}, Z ${Math.round(resolvedTarget.worldZ)})`}
                      >
                        <span className="kaos-map-pin-nameplate">
                          <span className="kaos-map-pin-dot" aria-hidden="true" />
                          <span>{resolvedTarget.label}</span>
                        </span>
                        <span className="kaos-map-pin-medallion">
                          <span className="kaos-map-pin-halo" aria-hidden="true" />
                          <span className="kaos-map-pin-core">
                            {resolvedTarget.entityType === 'raid-boss' || resolvedTarget.entityType === 'grand-boss'
                              ? '☠'
                              : '1'}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <KaosInteractiveMap
              initialEntitySlug={entitySlug}
              initialLayers={layers}
              initialWaypoints={initialWaypoints}
              initialNavMode={initialNavMode}
              compact
              onNavigate={(to) => {
                onClose()
                onNavigate?.(to)
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
