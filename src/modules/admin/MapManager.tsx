import { useMemo, useState } from 'react'
import {
  ADEN_C6_CALIBRATION,
  ALL_MAP_LAYERS,
  loadMapManagerState,
  mapCatalog,
  publishMapManagerDraft,
  revertMapManagerSnapshot,
  saveMapManagerState,
  worldToMapPercent,
  type ManagedCustomMap,
  type ManagedCustomMarker,
  type MapLayerId,
  type MapManagerState,
} from '../../lib/mapEngine'

export function MapManager() {
  const [state, setState] = useState<MapManagerState>(loadMapManagerState)
  const [sectionFilter, setSectionFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'interlude-c6' | 'excluded-post-c6' | 'pre-c6-historical'>('all')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [feedback, setFeedback] = useState('')

  // New map form
  const [newMapName, setNewMapName] = useState('')
  const [newMapSection, setNewMapSection] = useState<ManagedCustomMap['section']>('Dungeon')
  const [newMapRegion, setNewMapRegion] = useState(mapCatalog.regions[0]?.slug ?? 'town-of-aden')
  const [newMapFloors, setNewMapFloors] = useState(1)
  const [newMapSource, setNewMapSource] = useState('PMfun / Geodata Interlude C6')

  // New marker form
  const [markerName, setMarkerName] = useState('')
  const [markerSub, setMarkerSub] = useState('')
  const [markerLayer, setMarkerLayer] = useState<MapLayerId>('monsters')
  const [markerX, setMarkerX] = useState(83400)
  const [markerY, setMarkerY] = useState(147943)

  // Calibration test coords (Giran Town default)
  const [testWorldX, setTestWorldX] = useState(83400)
  const [testWorldY, setTestWorldY] = useState(147943)

  const draft = state.draft
  const hasUnpublished = JSON.stringify(state.draft) !== JSON.stringify(state.published)

  const updateDraft = (updater: (prev: MapManagerState['draft']) => MapManagerState['draft']) => {
    setState((prev) => {
      const next: MapManagerState = { ...prev, draft: updater(prev.draft) }
      saveMapManagerState(next)
      return next
    })
  }

  const filteredCatalog = useMemo(() => {
    return mapCatalog.pmfunCatalog.filter((entry) => {
      if (sectionFilter !== 'all' && entry.section !== sectionFilter) return false
      if (statusFilter !== 'all' && entry.chronicleStatus !== statusFilter) return false
      return true
    })
  }, [sectionFilter, statusFilter])

  const sections = useMemo(() => Array.from(new Set(mapCatalog.pmfunCatalog.map((e) => e.section))), [])

  const testProjection = useMemo(
    () => worldToMapPercent(testWorldX, testWorldY, draft.calibration),
    [testWorldX, testWorldY, draft.calibration],
  )

  const handleAddMap = () => {
    const clean = newMapName.trim()
    if (!clean) return
    const item: ManagedCustomMap = {
      id: `custom-map-${Date.now().toString(36)}`,
      name: clean,
      section: newMapSection,
      regionSlug: newMapRegion,
      floorsCount: Math.max(1, newMapFloors),
      sourceLabel: newMapSource.trim() || 'Manual C6',
      commercialRightsStatus: 'authorized-local',
      calibration: { ...draft.calibration },
      enabled: true,
      updatedAt: new Date().toISOString(),
    }
    updateDraft((d) => ({ ...d, customMaps: [item, ...d.customMaps] }))
    setNewMapName('')
    setFeedback(`Mapa "${clean}" adicionado ao rascunho. Clique em Publicar para ativar globalmente.`)
  }

  const handleAddMarker = () => {
    const clean = markerName.trim()
    if (!clean) return
    const mk: ManagedCustomMarker = {
      id: `admin-mk-${Date.now().toString(36)}`,
      name: clean,
      subtitle: markerSub.trim() || 'Marcador cadastrado no Map Manager',
      layer: markerLayer,
      worldX: markerX,
      worldY: markerY,
      precision: 'exact',
      enabled: true,
    }
    updateDraft((d) => ({ ...d, customMarkers: [mk, ...d.customMarkers] }))
    setMarkerName('')
    setMarkerSub('')
    setFeedback(`Marcador "${clean}" inserido no rascunho em X ${markerX} / Y ${markerY}.`)
  }

  const toggleDisabledLayer = (layerId: MapLayerId) => {
    updateDraft((d) => {
      const exists = d.disabledLayers.includes(layerId)
      return {
        ...d,
        disabledLayers: exists ? d.disabledLayers.filter((l) => l !== layerId) : [...d.disabledLayers, layerId],
      }
    })
  }

  const handlePublish = () => {
    const next = publishMapManagerDraft(state)
    setState(next)
    setFeedback(`Configuração do Map Engine publicada (v${next.published.version}). Histórico disponível para reversão.`)
  }

  const handleRevert = () => {
    if (state.history.length === 0) return
    const next = revertMapManagerSnapshot(state)
    setState(next)
    setFeedback(`Configuração revertida para v${next.published.version}.`)
  }

  return (
    <div className="map-manager-root">
      {/* HEADER + PUBLISH / PREVIEW / REVERT CONTROLS */}
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">ADMIN MAP MANAGER · PMFUN AUDIT & GEORREFERENCIAMENTO C6</span>
            <h3>
              Gerenciador Central de Mapas (v{state.published.version} publicada{' '}
              {hasUnpublished ? '· alterações pendentes em rascunho' : '· sincronizado'})
            </h3>
          </div>
          <div className="filter-pills">
            <button type="button" className="pill" onClick={() => setPreviewOpen((v) => !v)}>
              {previewOpen ? 'Ocultar Prévia' : 'Pré-visualizar Alterações'}
            </button>
            <button type="button" className="detail-action" disabled={!hasUnpublished} onClick={handlePublish}>
              Publicar Alterações
            </button>
            <button type="button" className="detail-action ghost" disabled={state.history.length === 0} onClick={handleRevert}>
              Reverter ({state.history.length})
            </button>
          </div>
        </div>

        <p className="window-note">
          Auditoria PMfun: <strong>{mapCatalog.auditSummary.pmfunInterludeC6}</strong> mapas compatíveis com Interlude C6 ·{' '}
          <strong>{mapCatalog.auditSummary.pmfunExcludedPostC6}</strong> mapas pós-C6 excluídos ·{' '}
          <strong>{mapCatalog.auditSummary.pmfunPreC6}</strong> históricos pré-C6 ·{' '}
          <strong>{mapCatalog.multiFloorDungeons.length}</strong> dungeons multi-andar ·{' '}
          <strong>{mapCatalog.auditSummary.pmfunInterludeC6 - 1}</strong> mapas secundários marcados como pendentes de licença comercial (sem hotlinks externos).
        </p>

        {feedback && <div className="inline-toast" role="status">{feedback}</div>}

        {previewOpen && (
          <div className="cp-gap-alert" role="region" aria-label="Pré-visualização do rascunho do Map Manager">
            <strong>Prévia do Rascunho vs. Publicado:</strong>{' '}
            Bounds X [{draft.calibration.minWorldX}, {draft.calibration.maxWorldX}] · Bounds Y [{draft.calibration.minWorldY}, {draft.calibration.maxWorldY}] ·{' '}
            Mapas cadastrados: {draft.customMaps.length} · Marcadores customizados: {draft.customMarkers.length} · Camadas desabilitadas: {draft.disabledLayers.length}
          </div>
        )}
      </section>

      <div className="companion-grid">
        {/* CALIBRATION & COORDINATE TESTER */}
        <section className="l2-window-box">
          <div className="window-head-row">
            <div>
              <span className="eyebrow">CALIBRAÇÃO AFIM DE IMAGENS & COORDENADAS</span>
              <h3>Limites do Mapa de Aden (Interlude C6)</h3>
            </div>
            <button
              type="button"
              className="pill"
              onClick={() => {
                updateDraft((d) => ({ ...d, calibration: { ...ADEN_C6_CALIBRATION } }))
                setFeedback('Calibração padrão Interlude C6 (RMSE < 10⁻⁶) restaurada no rascunho.')
              }}
            >
              Restaurar Calibração C6
            </button>
          </div>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>World Min X</span>
              <input
                type="number"
                value={draft.calibration.minWorldX}
                onChange={(e) =>
                  updateDraft((d) => ({ ...d, calibration: { ...d.calibration, minWorldX: Number(e.target.value) } }))
                }
              />
            </label>
            <label className="kaos-field">
              <span>World Max X</span>
              <input
                type="number"
                value={draft.calibration.maxWorldX}
                onChange={(e) =>
                  updateDraft((d) => ({ ...d, calibration: { ...d.calibration, maxWorldX: Number(e.target.value) } }))
                }
              />
            </label>
            <label className="kaos-field">
              <span>World Min Y</span>
              <input
                type="number"
                value={draft.calibration.minWorldY}
                onChange={(e) =>
                  updateDraft((d) => ({ ...d, calibration: { ...d.calibration, minWorldY: Number(e.target.value) } }))
                }
              />
            </label>
            <label className="kaos-field">
              <span>World Max Y</span>
              <input
                type="number"
                value={draft.calibration.maxWorldY}
                onChange={(e) =>
                  updateDraft((d) => ({ ...d, calibration: { ...d.calibration, maxWorldY: Number(e.target.value) } }))
                }
              />
            </label>
          </div>

          <div className="map-calib-tester">
            <span className="eyebrow">TESTADOR DE PROJEÇÃO AO VIVO (WORLD → MAPA %)</span>
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>Testar World X</span>
                <input type="number" value={testWorldX} onChange={(e) => setTestWorldX(Number(e.target.value) || 0)} />
              </label>
              <label className="kaos-field">
                <span>Testar World Y</span>
                <input type="number" value={testWorldY} onChange={(e) => setTestWorldY(Number(e.target.value) || 0)} />
              </label>
            </div>
            <p className="window-note">
              Projeção: <strong>mapX = {(testProjection.mapX * 100).toFixed(2)}%</strong> ·{' '}
              <strong>mapY = {(testProjection.mapY * 100).toFixed(2)}%</strong> ·{' '}
              <span className="hit-kind">{testProjection.inBounds ? 'Dentro dos limites C6' : 'Fora dos limites'}</span>
            </p>
          </div>
        </section>

        {/* REGISTER CUSTOM MAPS & MARKERS */}
        <section className="l2-window-box">
          <span className="eyebrow">CADASTRO DE MAPAS & MARCADORES</span>
          <h3>Cadastrar Novo Mapa / Andar</h3>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Nome do Mapa</span>
              <input placeholder="Ex.: Antharas Lair — Câmara Interna" value={newMapName} onChange={(e) => setNewMapName(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Categoria</span>
              <select value={newMapSection} onChange={(e) => setNewMapSection(e.target.value as ManagedCustomMap['section'])}>
                <option value="World">World</option>
                <option value="Town">Town</option>
                <option value="Dungeon">Dungeon</option>
                <option value="Catacomb / Necropolis">Catacomb / Necropolis</option>
                <option value="Tower of Insolence">Tower of Insolence</option>
                <option value="Clan Halls">Clan Halls</option>
              </select>
            </label>
            <label className="kaos-field">
              <span>Região Associada</span>
              <select value={newMapRegion} onChange={(e) => setNewMapRegion(e.target.value)}>
                {mapCatalog.regions.map((r) => (
                  <option key={r.slug} value={r.slug}>{r.name}</option>
                ))}
              </select>
            </label>
            <label className="kaos-field">
              <span>Andares</span>
              <input type="number" min={1} max={20} value={newMapFloors} onChange={(e) => setNewMapFloors(Number(e.target.value) || 1)} />
            </label>
            <label className="kaos-field" style={{ gridColumn: '1 / -1' }}>
              <span>Fonte / Provedor</span>
              <input value={newMapSource} onChange={(e) => setNewMapSource(e.target.value)} />
            </label>
          </div>
          <button type="button" className="detail-action" style={{ marginTop: 8 }} onClick={handleAddMap}>
            + Adicionar Mapa ao Rascunho
          </button>

          <hr style={{ borderColor: 'rgba(214,179,106,0.18)', margin: '14px 0' }} />

          <h3>Cadastrar Marcador Georreferenciado</h3>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Nome do Marcador</span>
              <input placeholder="Ex.: Spot Spoil Branded" value={markerName} onChange={(e) => setMarkerName(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Camada</span>
              <select value={markerLayer} onChange={(e) => setMarkerLayer(e.target.value as MapLayerId)}>
                {ALL_MAP_LAYERS.map((l) => (
                  <option key={l.id} value={l.id}>{l.labels['pt-BR']}</option>
                ))}
              </select>
            </label>
            <label className="kaos-field">
              <span>World X</span>
              <input type="number" value={markerX} onChange={(e) => setMarkerX(Number(e.target.value) || 0)} />
            </label>
            <label className="kaos-field">
              <span>World Y</span>
              <input type="number" value={markerY} onChange={(e) => setMarkerY(Number(e.target.value) || 0)} />
            </label>
            <label className="kaos-field" style={{ gridColumn: '1 / -1' }}>
              <span>Descrição / Nota</span>
              <input placeholder="Observação verificável do ponto…" value={markerSub} onChange={(e) => setMarkerSub(e.target.value)} />
            </label>
          </div>
          <button type="button" className="detail-action ghost" style={{ marginTop: 8 }} onClick={handleAddMarker}>
            + Adicionar Marcador
          </button>
        </section>
      </div>

      {/* LAYERS GOVERNANCE */}
      <section className="l2-window-box" style={{ marginTop: 12 }}>
        <span className="eyebrow">GOVERNANÇA DAS 18 CAMADAS GLOBAIS</span>
        <h3>Habilitar / Ocultar Camadas no Motor de Mapas</h3>
        <div className="filter-pills">
          {ALL_MAP_LAYERS.map((layer) => {
            const disabled = draft.disabledLayers.includes(layer.id)
            return (
              <button
                key={layer.id}
                type="button"
                className={`pill ${!disabled ? 'is-active' : ''}`}
                aria-pressed={!disabled}
                onClick={() => toggleDisabledLayer(layer.id)}
              >
                {!disabled ? '✓ ' : '✕ '}
                {layer.labels['pt-BR']} ({layer.privacy})
              </button>
            )
          })}
        </div>
      </section>

      {/* FULL PMFUN AUDITED CATALOG TABLE */}
      <section className="l2-window-box" style={{ marginTop: 12 }}>
        <div className="window-head-row">
          <div>
            <span className="eyebrow">INVENTÁRIO COMPLETO PMFUN (/list/map · 117 ARQUIVOS AUDITADOS)</span>
            <h3>Classificação Interlude C6, Mapas Excluídos e Licenciamento ({filteredCatalog.length})</h3>
          </div>
          <div className="filter-pills">
            <select aria-label="Filtrar seção PMfun" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
              <option value="all">Todas seções ({mapCatalog.pmfunCatalog.length})</option>
              {sections.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Filtrar compatibilidade Interlude C6"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            >
              <option value="all">Todos status</option>
              <option value="interlude-c6">Compatível C6 ({mapCatalog.auditSummary.pmfunInterludeC6})</option>
              <option value="excluded-post-c6">Excluído Pós-C6 ({mapCatalog.auditSummary.pmfunExcludedPostC6})</option>
              <option value="pre-c6-historical">Histórico Pré-C6 ({mapCatalog.auditSummary.pmfunPreC6})</option>
            </select>
          </div>
        </div>

        <div className="map-audit-table-wrap" role="region" aria-label="Tabela de auditoria de mapas PMfun" tabIndex={0}>
          <table className="kaos-table">
            <thead>
              <tr>
                <th>Mapa</th>
                <th>Seção</th>
                <th>Tamanho</th>
                <th>Crônica</th>
                <th>Asset Local / Direitos</th>
              </tr>
            </thead>
            <tbody>
              {filteredCatalog.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.floorLabel ? ` · ${item.floorLabel}` : ''}
                  </td>
                  <td>{item.section}</td>
                  <td>{item.sizeKb.toFixed(1)} KB ({item.format.toUpperCase()})</td>
                  <td>
                    <span className={`hit-kind ${item.compatibleC6 ? '' : 'is-warn'}`}>
                      {item.chronicleStatus}
                    </span>
                  </td>
                  <td>
                    <code>{item.localAssetStatus}</code> · <small>{item.commercialRightsStatus}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
