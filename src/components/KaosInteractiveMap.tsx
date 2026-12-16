import { useEffect, useMemo, useRef, useState } from 'react'
import { ItemIcon } from './visual/KaosVisualKit'
import type { AuthSession } from '../lib/authRbac'
import { useI18n } from '../lib/i18nContext'
import {
  buildUnifiedMapMarkers,
  clusterMarkers,
  getAccessibleLayers,
  LAYER_BY_ID,
  loadMapManagerState,
  mapCatalog,
  PRECISION_LABELS,
  type MapLayerId,
  type MapMarker,
} from '../lib/mapEngine'
import { useToast } from '../lib/toastContext'

const MAP_FAVS_KEY = 'kaos-atlas:map-favorites:v1'
const MAP_ROUTE_KEY = 'kaos-atlas:map-route:v1'

function loadIdList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

export interface KaosInteractiveMapProps {
  session?: AuthSession
  initialEntitySlug?: string
  initialLayers?: MapLayerId[]
  compact?: boolean
  onNavigate?: (to: string) => void
}

export function KaosInteractiveMap({
  session,
  initialEntitySlug,
  initialLayers,
  compact = false,
  onNavigate,
}: KaosInteractiveMapProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const stageContainerRef = useRef<HTMLDivElement>(null)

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

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [layersCollapsed, setLayersCollapsed] = useState(false)

  const [favorites, setFavorites] = useState<string[]>(() => loadIdList(MAP_FAVS_KEY))
  const [routeIds, setRouteIds] = useState<string[]>(() => loadIdList(MAP_ROUTE_KEY))
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null)

  const allMarkers = useMemo(
    () =>
      buildUnifiedMapMarkers({
        session,
        calibration: activeConfig.calibration,
        customMarkers: activeConfig.customMarkers,
      }),
    [session, activeConfig.calibration, activeConfig.customMarkers],
  )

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
      // Ensure at least one of its layers is enabled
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

  const clusters = useMemo(() => clusterMarkers(positionedMarkers, zoom, compact ? 0.05 : 0.036), [positionedMarkers, zoom, compact])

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

  const toggleLayer = (id: MapLayerId) => {
    setActiveLayers((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]))
  }

  const focusPoint = (mapX: number, mapY: number, nextZoom = 2.4) => {
    setZoom(nextZoom)
    setPan({
      x: Math.round((0.5 - mapX) * 280 * (nextZoom / 2)),
      y: Math.round((0.5 - mapY) * 280 * (nextZoom / 2)),
    })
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

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    setDragging(true)
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
  }

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !dragOriginRef.current) return
    const dx = e.clientX - dragOriginRef.current.x
    const dy = e.clientY - dragOriginRef.current.y
    setPan({ x: dragOriginRef.current.panX + dx, y: dragOriginRef.current.panY + dy })
  }

  const onMouseUp = () => {
    setDragging(false)
    dragOriginRef.current = null
  }

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.shiftKey) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.35 : -0.35
    setZoom((z) => Math.max(1, Math.min(4, Number((z + delta).toFixed(2)))))
  }

  return (
    <div
      ref={stageContainerRef}
      className={`kaos-map-engine ${compact ? 'is-compact' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
      role="region"
      aria-label="KAOS Interactive Map Engine"
    >
      {/* TOP CONTROL BAR */}
      <div className="map-engine-bar">
        <div className="map-engine-selectors">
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
          <button type="button" className="pill" onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}>
            − Zoom
          </button>
          <span className="map-zoom-readout">{Math.round(zoom * 100)}%</span>
          <button type="button" className="pill" onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(2))))}>
            + Zoom
          </button>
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

      {/* 18 INDEPENDENT LAYERS STRIP (RECOLHÍVEL PARA O MAPA DOMINAR A TELA) */}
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
        <div
          className={`map-viewport ${dragging ? 'is-dragging' : ''}`}
          role="region"
          aria-label="Mapa interativo de Aden com marcadores e agrupamentos"
          tabIndex={0}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onWheel={onWheel}
          onKeyDown={(e) => {
            if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, Number((z + 0.4).toFixed(2))))
            if (e.key === '-') setZoom((z) => Math.max(1, Number((z - 0.4).toFixed(2))))
            if (e.key === 'ArrowLeft') setPan((p) => ({ ...p, x: p.x + 40 }))
            if (e.key === 'ArrowRight') setPan((p) => ({ ...p, x: p.x - 40 }))
            if (e.key === 'ArrowUp') setPan((p) => ({ ...p, y: p.y + 40 }))
            if (e.key === 'ArrowDown') setPan((p) => ({ ...p, y: p.y - 40 }))
          }}
        >
          <div
            className="map-canvas-transform"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              '--map-zoom': zoom,
            } as React.CSSProperties}
          >
            <img
              className="map-base-img"
              src={activeConfig.calibration.localAsset}
              alt="Mapa de Aden — Lineage II Interlude C6"
              draggable={false}
            />

            {/* CUSTOM ROUTE POLYLINE OVERLAY */}
            {routeMarkers.length > 1 && (
              <svg className="map-route-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polyline
                  points={routeMarkers.map((m) => `${((m.mapX ?? 0) * 100).toFixed(2)},${((m.mapY ?? 0) * 100).toFixed(2)}`).join(' ')}
                  fill="none"
                  stroke="#f4c95d"
                  strokeWidth="0.45"
                  strokeDasharray="1.2 0.8"
                />
              </svg>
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
                        focusPoint(cluster.mapX, cluster.mapY, Math.min(4, Number((zoom + 1.1).toFixed(2))))
                      } else {
                        setSelectedMarkerId(primary.id)
                      }
                    }}
                  >
                    <span aria-hidden="true">{cluster.isCluster ? cluster.count : layerDef?.symbol ?? '●'}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* HOVER TOOLTIP BAR */}
          {hoveredId && (() => {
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
              <strong>{positionedMarkers.length}</strong> marcadores posicionados ({clusters.length} pins/clusters) · Calibração Aden C6 (RMSE &lt; 10⁻⁶)
            </span>
            {unknownCoordMarkers.length > 0 && (
              <span>{unknownCoordMarkers.length} sem coordenada exata (não inventadas)</span>
            )}
          </div>
        </div>

        {/* CONTEXTUAL SIDEBAR (HIDDEN ONLY IN ULTRA-COMPACT MODE IF DESIRED, SHOWN BY DEFAULT) */}
        {!compact && (
          <aside className="map-context-pane" aria-label="Detalhes do marcador e rota personalizada">
            {selectedMarker ? (
              <div className="map-marker-detail">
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
                  {selectedMarker.routeTo && onNavigate && (
                    <button type="button" className="detail-action" onClick={() => onNavigate(selectedMarker.routeTo!)}>
                      Abrir Módulo
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="window-note">Selecione um marcador no mapa para inspecionar coordenadas, drops e links contextuais.</p>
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
