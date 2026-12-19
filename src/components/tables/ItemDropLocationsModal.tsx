import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ADEN_C6_CALIBRATION, worldToMapPercent } from '../../lib/mapEngine'
import { createCoordinate3D, inferVerticalFloorId, kaosMapProvider } from '../../lib/map/kaosMapProvider'
import { useToast } from '../../lib/toastContext'
import { GradeBadge, ItemIcon } from '../visual/KaosVisualKit'

export interface DropLocationTarget {
  itemId: number
  itemName: string
  iconName?: string | null
  grade?: string | null
}

interface DropSourceRow {
  npc_id: number
  npc_name: string
  min_count: number
  max_count: number
  chance_pct: number
  level: number | null
  npc_type: string | null
  is_raid_boss: number | null
  aggro: number | null
  spawn_x: number | null
  spawn_y: number | null
  spawn_z: number | null
  spawn_count: number | null
  kind: 'Drop' | 'Spoil'
}

export interface ItemDropLocationsModalProps {
  target: DropLocationTarget | null
  onClose: () => void
  onNavigate?: (to: string) => void
}

function formatChancePmfun(pct: number): { main: string; ratio: string | null } {
  if (!Number.isFinite(pct) || pct <= 0) return { main: '—', ratio: null }
  if (pct >= 1) {
    return { main: `${pct.toFixed(2)}%`, ratio: null }
  }
  const denom = Math.max(1, Math.round(100 / pct))
  return {
    main: `1/${denom.toLocaleString('pt-BR')}`,
    ratio: `${pct < 0.01 ? pct.toFixed(4) : pct.toFixed(2)}%`,
  }
}

export function ItemDropLocationsModal({ target, onClose, onNavigate }: ItemDropLocationsModalProps) {
  const openMobPage = useCallback(
    (npcId: number) => {
      const dest = `/monsters/${npcId}`
      onClose()
      if (onNavigate) {
        onNavigate(dest)
      } else if (typeof window !== 'undefined') {
        window.history.pushState({}, '', dest)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
    },
    [onClose, onNavigate],
  )
  const { pushToast } = useToast()
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<DropSourceRow[]>([])
  const [tab, setTab] = useState<'all' | 'Drop' | 'Spoil'>('all')
  const [selectedIdx, setSelectedIdx] = useState<number>(0)

  const [zoom, setZoom] = useState(2.6)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!target) return
    let alive = true
    setLoading(true)
    setError(null)
    setRows([])
    setTab('all')
    setSelectedIdx(0)

    fetch(`/api/v1/interlude/encyclopedia/entity/item/${encodeURIComponent(String(target.itemId))}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        if (!alive) return
        const drops: DropSourceRow[] = (data.droppedBy || []).map((d: Omit<DropSourceRow, 'kind'>) => ({
          ...d,
          kind: 'Drop' as const,
        }))
        const spoils: DropSourceRow[] = (data.spoiledBy || []).map((d: Omit<DropSourceRow, 'kind'>) => ({
          ...d,
          kind: 'Spoil' as const,
        }))
        // Strictly best-to-worst drop/spoil chance (PMFun/L2 style)
        const combined = [...drops, ...spoils].sort((a, b) => {
          const diff = (Number(b.chance_pct) || 0) - (Number(a.chance_pct) || 0)
          if (Math.abs(diff) > 1e-9) return diff
          return (a.level ?? 0) - (b.level ?? 0)
        })
        setRows(combined)
        const firstWithCoords = combined.findIndex((r) => r.spawn_x !== null && r.spawn_y !== null)
        setSelectedIdx(firstWithCoords >= 0 ? firstWithCoords : 0)
      })
      .catch((err) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : 'Falha ao carregar drops')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [target])

  useEffect(() => {
    if (!target) return
    closeBtnRef.current?.focus()
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [target, onClose])

  const dropCount = useMemo(() => rows.filter((r) => r.kind === 'Drop').length, [rows])
  const spoilCount = useMemo(() => rows.filter((r) => r.kind === 'Spoil').length, [rows])

  const visibleRows = useMemo(() => {
    if (tab === 'all') return rows
    return rows.filter((r) => r.kind === tab)
  }, [rows, tab])

  const activeRow = visibleRows[selectedIdx] ?? visibleRows[0] ?? null
  const activeCoords = useMemo(() => {
    if (!activeRow || activeRow.spawn_x === null || activeRow.spawn_y === null) return null
    const x = Number(activeRow.spawn_x)
    const y = Number(activeRow.spawn_y)
    const z = activeRow.spawn_z !== null ? Number(activeRow.spawn_z) : -3400
    const mp = worldToMapPercent(x, y, ADEN_C6_CALIBRATION)
    return { x, y, z, mapX: mp.mapX, mapY: mp.mapY }
  }, [activeRow])

  const clampPan = useCallback((rawX: number, rawY: number, targetZoom: number) => {
    const stage = stageRef.current
    const canvas = stage?.querySelector('.map-canvas-transform') as HTMLElement | null
    const stageW = stage?.clientWidth || 440
    const stageH = stage?.clientHeight || 460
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
      const w = canvas?.offsetWidth || stage?.clientWidth || 440
      const h = canvas?.offsetHeight || w * (2620 / 1812)
      const z = Math.max(1.0, Math.min(6.5, targetZoom))
      setZoom(z)
      setPan(clampPan((0.5 - mapX) * w * z, (0.5 - mapY) * h * z, z))
    },
    [clampPan],
  )

  useEffect(() => {
    if (!activeCoords) return
    const timer = window.setTimeout(() => {
      centerOn(activeCoords.mapX, activeCoords.mapY, 3.0)
    }, 40)
    return () => window.clearTimeout(timer)
  }, [activeCoords, centerOn])

  if (!target) return null

  const activeFloorId = activeCoords ? inferVerticalFloorId(activeCoords) : null
  const externalLink =
    activeRow && activeCoords
      ? kaosMapProvider.openExternal({
          entityId: String(activeRow.npc_id),
          entityType: activeRow.is_raid_boss ? 'raid-boss' : 'monster',
          name: activeRow.npc_name,
          coords: createCoordinate3D(activeCoords.x, activeCoords.y, activeCoords.z),
          confidence: 'verified',
          source: 'kaos-public-c6.sqlite',
          floorId: activeFloorId,
        })
      : null

  const copyLoc = () => {
    if (!activeCoords) return
    const loc = `/loc ${Math.round(activeCoords.x)} ${Math.round(activeCoords.y)} ${Math.round(activeCoords.z)}`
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
    setPan(clampPan(dragRef.current.panX + (e.clientX - dragRef.current.x), dragRef.current.panY + (e.clientY - dragRef.current.y), zoom))
  }

  const onStagePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    ;(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId)
  }

  const onStageWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const nextZoom = Math.max(1.0, Math.min(6.5, Number((zoom * (e.deltaY < 0 ? 1.2 : 0.84)).toFixed(2))))
    setZoom(nextZoom)
    setPan((prev) => clampPan(prev.x, prev.y, nextZoom))
  }

  return (
    <div
      className="kaos-map-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kaos-drop-loc-title"
      style={{ zIndex: 10050 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="kaos-map-modal-shell"
        data-testid="item-drop-locations-modal"
        style={{ maxWidth: 1180, width: 'min(96vw, 1180px)' }}
      >
        {/* Header */}
        <div className="kaos-map-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ItemIcon
              entityKind="item"
              canonicalId={target.itemId}
              iconKey={target.iconName ?? undefined}
              name={target.itemName}
              size={36}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 id="kaos-drop-loc-title" style={{ margin: 0 }}>
                  {target.itemName}
                </h2>
                {target.grade && <GradeBadge grade={target.grade} size={24} />}
              </div>
              <p className="window-note" style={{ margin: '2px 0 0' }}>
                Localização de Drop &amp; Spoil Interlude C6 · ordenado da maior para a menor chance
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="pill is-active"
            aria-label="Fechar janela de localização de drops"
            onClick={onClose}
          >
            Fechar ✕
          </button>
        </div>

        {/* Body: 2 Columns (Left: PMFun-style Drop/Spoil Table | Right: Clean 2D Aden Map) */}
        <div
          className="kaos-map-modal-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.22fr) minmax(300px, 0.95fr)',
            gap: 14,
            alignItems: 'stretch',
          }}
        >
          {/* Left Column: Tabs + Sorted Drop/Spoil Table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', gap: 6 }}>
                <button
                  type="button"
                  className={`pill ${tab === 'all' ? 'is-active' : ''}`}
                  style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                  onClick={() => {
                    setTab('all')
                    setSelectedIdx(0)
                  }}
                >
                  Todos ({rows.length})
                </button>
                <button
                  type="button"
                  className={`pill ${tab === 'Drop' ? 'is-active' : ''}`}
                  style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                  onClick={() => {
                    setTab('Drop')
                    setSelectedIdx(0)
                  }}
                >
                  Drop ({dropCount})
                </button>
                <button
                  type="button"
                  className={`pill ${tab === 'Spoil' ? 'is-active' : ''}`}
                  style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                  onClick={() => {
                    setTab('Spoil')
                    setSelectedIdx(0)
                  }}
                >
                  Spoil ({spoilCount})
                </button>
              </div>
              <span style={{ fontSize: '0.72rem', opacity: 0.72 }}>
                Clique no monstro para centralizar no mapa →
              </span>
            </div>

            <div
              style={{
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: 10,
                overflowY: 'auto',
                maxHeight: 'min(58vh, 510px)',
                background: 'rgba(9, 14, 26, 0.65)',
              }}
            >
              {loading ? (
                <p className="window-note" style={{ padding: 24, textAlign: 'center' }}>
                  Carregando drops e localizações C6…
                </p>
              ) : error ? (
                <p className="window-note" style={{ padding: 24, textAlign: 'center', color: '#f87171' }}>
                  {error}
                </p>
              ) : visibleRows.length === 0 ? (
                <p className="window-note" style={{ padding: 24, textAlign: 'center' }}>
                  Nenhum Drop ou Spoil registrado no Interlude C6 para este item (obtido via Craft, Loja ou Quest).
                </p>
              ) : (
                <table className="kaos-item-table" style={{ width: '100%', margin: 0 }} data-testid="drop-locations-table">
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '8px 10px', position: 'sticky', top: 0, zIndex: 4, background: '#0b1220' }}>Monstro / Boss</th>
                      <th style={{ textAlign: 'center', padding: '8px 6px', position: 'sticky', top: 0, zIndex: 4, background: '#0b1220' }}>Tipo</th>
                      <th style={{ textAlign: 'center', padding: '8px 6px', position: 'sticky', top: 0, zIndex: 4, background: '#0b1220' }}>Qtd</th>
                      <th style={{ textAlign: 'right', padding: '8px 10px', position: 'sticky', top: 0, zIndex: 4, background: '#0b1220' }}>Chance ↓</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row, idx) => {
                      const isSel = idx === selectedIdx
                      const ch = formatChancePmfun(Number(row.chance_pct))
                      const isAggro = Boolean(row.aggro && row.aggro > 0)
                      const isBoss = Boolean(row.is_raid_boss) || /boss/i.test(row.npc_type || '')
                      const qty =
                        row.min_count === row.max_count
                          ? String(row.min_count)
                          : `${row.min_count}–${row.max_count}`
                      const hasCoords = row.spawn_x !== null && row.spawn_y !== null
                      return (
                        <tr
                          key={`${row.kind}-${row.npc_id}-${idx}`}
                          onClick={() => setSelectedIdx(idx)}
                          data-testid={`drop-loc-row-${idx}`}
                          style={{
                            cursor: 'pointer',
                            background: isSel ? 'rgba(244, 201, 93, 0.14)' : undefined,
                            outline: isSel ? '1px solid rgba(244, 201, 93, 0.5)' : undefined,
                          }}
                        >
                          <td style={{ padding: '7px 10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="inline-link"
                                data-testid={`drop-loc-mob-link-${idx}`}
                                title={`Abrir ficha completa de ${row.npc_name} (drops, stats, spawns)`}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openMobPage(row.npc_id)
                                }}
                                style={{
                                  fontWeight: isSel ? 700 : 600,
                                  color: isBoss ? '#fbbf24' : '#f1f5f9',
                                  textAlign: 'left',
                                  padding: 0,
                                }}
                              >
                                {row.npc_name}
                              </button>
                              {row.level != null && (
                                <span style={{ fontSize: '0.74rem', opacity: 0.72 }}>({row.level})</span>
                              )}
                              {isBoss && (
                                <span className="mini-tag gold" style={{ fontSize: '0.64rem', padding: '0 5px' }}>
                                  Boss
                                </span>
                              )}
                              {hasCoords && (
                                <span title="Possui coordenada no mapa" style={{ fontSize: '0.76rem', color: '#f4c95d' }}>
                                  ⚑
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', padding: '7px 6px', whiteSpace: 'nowrap' }}>
                            <span
                              className="mini-tag"
                              style={{
                                fontSize: '0.68rem',
                                padding: '1px 6px',
                                borderColor: row.kind === 'Spoil' ? 'rgba(52,211,153,0.45)' : 'rgba(56,189,248,0.4)',
                                color: row.kind === 'Spoil' ? '#6ee7b7' : '#7dd3fc',
                              }}
                            >
                              {row.kind}
                            </span>{' '}
                            <span style={{ fontSize: '0.7rem', opacity: 0.72 }}>
                              {isAggro ? 'Agressivo' : 'Passivo'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center', padding: '7px 6px', fontSize: '0.8rem' }}>{qty}</td>
                          <td style={{ textAlign: 'right', padding: '7px 10px', whiteSpace: 'nowrap' }}>
                            <strong
                              style={{
                                color: Number(row.chance_pct) >= 5 ? '#4ade80' : Number(row.chance_pct) >= 1 ? '#fde047' : '#e2e8f0',
                                fontSize: '0.82rem',
                              }}
                            >
                              {ch.main}
                            </strong>
                            {ch.ratio && (
                              <span style={{ display: 'block', fontSize: '0.68rem', opacity: 0.65 }}>{ch.ratio}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right Column: Clean 2D Aden Map synced to selected Monster/Boss */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                flexWrap: 'wrap',
                padding: '6px 10px',
                borderRadius: 10,
                background: 'rgba(11, 18, 32, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
              }}
            >
              {activeRow && activeCoords ? (
                <>
                  <code style={{ fontSize: '0.76rem', color: '#e2e8f0' }} data-testid="drop-loc-active-coords">
                    X {Math.round(activeCoords.x)} · Y {Math.round(activeCoords.y)} · Z {Math.round(activeCoords.z)}
                  </code>
                  <div style={{ display: 'inline-flex', gap: 5 }}>
                    <button type="button" className="pill" style={{ fontSize: '0.7rem', padding: '2px 7px' }} onClick={copyLoc}>
                      Copiar /loc
                    </button>
                    {externalLink && (
                      <a
                        href={externalLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pill"
                        style={{ fontSize: '0.7rem', padding: '2px 7px', textDecoration: 'none' }}
                        title={externalLink.disclaimer}
                      >
                        L2Tools 3D ↗
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  {activeRow ? `${activeRow.npc_name} — sem spawn fixo registrado` : 'Selecione um drop para localizar'}
                </span>
              )}
            </div>

            <div
              ref={stageRef}
              className={`kaos-ctx-map-stage is-primary ${dragging ? 'is-dragging' : ''}`}
              style={{
                position: 'relative',
                width: '100%',
                flex: 1,
                minHeight: 420,
                maxHeight: 'min(58vh, 510px)',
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
              <div className="kaos-ctx-floating-bar is-vertical-right" role="toolbar" aria-label="Controles do mapa">
                <button
                  type="button"
                  className="kaos-ctx-map-icon-btn"
                  onClick={() => {
                    const nz = Math.min(6.5, Number((zoom * 1.25).toFixed(2)))
                    setZoom(nz)
                    setPan((p) => clampPan(p.x, p.y, nz))
                  }}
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
                  title="Zoom −"
                >
                  −
                </button>
                {activeCoords && (
                  <button
                    type="button"
                    className="kaos-ctx-map-icon-btn"
                    onClick={() => centerOn(activeCoords.mapX, activeCoords.mapY, 3.0)}
                    title="Centralizar monstro"
                  >
                    ◎
                  </button>
                )}
                <button
                  type="button"
                  className="kaos-ctx-map-icon-btn"
                  onClick={() => centerOn(activeCoords?.mapX ?? 0.5, activeCoords?.mapY ?? 0.5, 1.0)}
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
                  alt={`Mapa 2D de Aden — ${activeRow?.npc_name ?? target.itemName}`}
                  draggable={false}
                  style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none' }}
                />

                {activeRow && activeCoords && (
                  <div className="kaos-gps-pins-layer">
                    <div
                      className="kaos-map-pin-wrap is-active is-focused"
                      style={{
                        left: `${(activeCoords.mapX * 100).toFixed(4)}%`,
                        top: `${(activeCoords.mapY * 100).toFixed(4)}%`,
                      }}
                      data-testid="drop-loc-map-pin"
                    >
                      <span className="kaos-map-pin-nameplate">
                        <span className="kaos-map-pin-dot" aria-hidden="true" />
                        <span>
                          {activeRow.npc_name}
                          {activeRow.level != null ? ` (${activeRow.level})` : ''}
                        </span>
                      </span>
                      <span className="kaos-map-pin-medallion">
                        <span className="kaos-map-pin-halo" aria-hidden="true" />
                        <span className="kaos-map-pin-core">
                          {activeRow.is_raid_boss ? '☠' : '⚑'}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
