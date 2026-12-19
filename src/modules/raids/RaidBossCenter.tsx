import { useEffect, useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { CrystallizationCell, KaosItemCell, KaosItemTable } from '../../components/tables/KaosItemTableKit'
import { GradeBadge, ItemIcon, LocationBackdrop } from '../../components/visual/KaosVisualKit'
import { mapCatalog } from '../../lib/mapEngine'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'

const MANUAL_RAID_LOG_KEY = 'kaos-atlas:raid-manual-log:v1'

interface ManualKillLogEntry {
  npcId: number
  bossName: string
  killedAtIso: string
  note: string
}

interface RaidDropEntry {
  itemId: number
  name: string
  type: string
  grade: string
  iconName: string | null
  minCount: number
  maxCount: number
  chancePct: number
}

interface RaidDropBundle {
  wholeEquipment: RaidDropEntry[]
  otherDrops: RaidDropEntry[]
  equipmentGrades: string[]
}

function loadManualRaidLog(): Record<number, ManualKillLogEntry> {
  try {
    const raw = window.localStorage.getItem(MANUAL_RAID_LOG_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Record<number, ManualKillLogEntry>) : {}
  } catch {
    return {}
  }
}

const KEY_PROGRESSION_BOSS_IDS = new Set([25035, 25054, 25126, 25220, 25325, 29001, 29006, 29014, 29019, 29020, 29022, 29028])
const GRADE_OPTIONS = ['ALL', 'S', 'A', 'B', 'C', 'D', 'NG'] as const

interface RaidBossCenterProps {
  onNavigate: (to: string) => void
}

export function RaidBossCenter({ onNavigate }: RaidBossCenterProps) {
  const { pushToast } = useToast()
  const [query, setQuery] = useState('')
  const [minLvl, setMinLvl] = useState(20)
  const [maxLvl, setMaxLvl] = useState(85)
  const [gradeFilter, setGradeFilter] = useState<(typeof GRADE_OPTIONS)[number]>('ALL')
  const [onlyKeyBosses, setOnlyKeyBosses] = useState(false)
  const [manualLog, setManualLog] = useState<Record<number, ManualKillLogEntry>>(loadManualRaidLog)
  const [dropsByNpc, setDropsByNpc] = useState<Record<string, RaidDropBundle>>({})
  const [dropsLoaded, setDropsLoaded] = useState(false)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [mapPopupBoss, setMapPopupBoss] = useState<{ npcId: number; name: string; level: number; x: number; y: number } | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/v1/interlude/raids/drops')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; byNpcId?: Record<string, RaidDropBundle> } | null) => {
        if (active && data?.ok && data.byNpcId) {
          setDropsByNpc(data.byNpcId)
        }
        if (active) setDropsLoaded(true)
      })
      .catch(() => {
        if (active) setDropsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return mapCatalog.raidBosses.filter((rb) => {
      if (rb.level < minLvl || rb.level > maxLvl) return false
      if (onlyKeyBosses && !KEY_PROGRESSION_BOSS_IDS.has(rb.npcId) && rb.level < 70) return false
      const bundle = dropsByNpc[String(rb.npcId)]
      if (gradeFilter !== 'ALL') {
        if (!bundle || !bundle.equipmentGrades.includes(gradeFilter)) return false
      }
      if (q) {
        const gearHay = bundle ? bundle.wholeEquipment.map((g) => g.name).join(' ') : ''
        if (!`${rb.name} ${rb.npcId} ${rb.level} ${gearHay}`.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [query, minLvl, maxLvl, gradeFilter, onlyKeyBosses, dropsByNpc])

  const logManualKill = (npcId: number, bossName: string) => {
    const entry: ManualKillLogEntry = {
      npcId,
      bossName,
      killedAtIso: new Date().toISOString(),
      note: 'Observação manual local (janela retail estimada: 24h ± 12h conforme servidor).',
    }
    const next = { ...manualLog, [npcId]: entry }
    setManualLog(next)
    try {
      window.localStorage.setItem(MANUAL_RAID_LOG_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    pushToast(`Abate manual de "${bossName}" registrado (observação local).`, { tone: 'info' })
  }

  const clearManualKill = (npcId: number) => {
    const next = { ...manualLog }
    delete next[npcId]
    setManualLog(next)
    try {
      window.localStorage.setItem(MANUAL_RAID_LOG_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">KAOS WIKI · RAID BOSS CENTER · INTERLUDE C6</span>
          <h2>Raid Boss Center ({mapCatalog.raidBosses.length} Bosses C6 Verificados)</h2>
          <p>
            Lista horizontal organizada pela <strong>grade dos equipamentos inteiros</strong> obtidos em cada boss (independente do nível do boss).
            Partes, fragmentos, recipes e materiais ficam nos <strong>Detalhes</strong> de cada linha; o spawn abre em popup interativo sem sair da página.
          </p>
        </div>
        <div className="discord-auth-box">
          <div className="discord-status-line">
            <span className="status-dot is-ready" />
            <strong>{Object.keys(manualLog).length} observação(ões) manual(is) registrada(s)</strong>
          </div>
          <div className="companion-banner-actions">
            <button type="button" className="pill is-active" onClick={() => onNavigate('/craft/soul-crystal')}>
              Soul Crystal Planner (Bosses 10→13)
            </button>
            <button type="button" className="pill" onClick={() => onNavigate('/map')}>
              Mapa Mundial
            </button>
          </div>
        </div>
      </section>

      <KaosContentContainer data-testid="raids-global-container">
        <KaosContentSection>
          <section className="l2-window-box">
        <div className="map-engine-bar">
          <div className="map-engine-selectors">
            <label className="map-select-field map-search-inline">
              <span>Buscar Raid Boss ou Equipamento</span>
              <input
                type="search"
                placeholder="Ex.: Zaken, Cabrio, Barakiel, Tallum, Draconic…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="map-select-field map-lvl-field">
              <span>Nv. Mín</span>
              <input type="number" min={1} max={85} value={minLvl} onChange={(e) => setMinLvl(Number(e.target.value) || 1)} />
            </label>
            <label className="map-select-field map-lvl-field">
              <span>Nv. Máx</span>
              <input type="number" min={1} max={85} value={maxLvl} onChange={(e) => setMaxLvl(Number(e.target.value) || 85)} />
            </label>
          </div>
          <div className="filter-pills" role="group" aria-label="Filtrar por grade dos equipamentos inteiros">
            {GRADE_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                className={`pill ${gradeFilter === g ? 'is-active' : ''}`}
                aria-pressed={gradeFilter === g}
                onClick={() => setGradeFilter(g)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                {g === 'ALL' ? 'Todas as Grades' : <GradeBadge grade={g} compact />}
              </button>
            ))}
            <button
              type="button"
              className={`pill ${onlyKeyBosses ? 'is-active' : ''}`}
              aria-pressed={onlyKeyBosses}
              onClick={() => setOnlyKeyBosses((v) => !v)}
            >
              Épicos &amp; Chave
            </button>
          </div>
        </div>

        <p className="window-note" style={{ marginBottom: 10 }}>
          Exibindo <strong>{filtered.length}</strong> de {mapCatalog.raidBosses.length} Raid Bosses
          {gradeFilter !== 'ALL' ? ` com equipamento inteiro Grade ${gradeFilter}` : ''}.
        </p>

        <div className="raid-horizontal-list" aria-label="Lista horizontal de Raid Bosses">
          {filtered.map((rb) => {
            const bundle = dropsByNpc[String(rb.npcId)]
            const wholeGear = bundle?.wholeEquipment ?? []
            const otherDrops = bundle?.otherDrops ?? []
            const grades = bundle?.equipmentGrades ?? []
            const isExpanded = expandedId === rb.npcId
            const killEntry = manualLog[rb.npcId]

            return (
              <article key={rb.npcId} className="raid-row-card kaos-loc-host">
                <LocationBackdrop
                  coords={{ x: rb.worldX, y: rb.worldY }}
                  allowCoordFallback
                  variant="entity-card"
                />
                <div className="raid-row-main">
                  <div className="raid-row-identity">
                    <ItemIcon
                      entityKind="monster"
                      canonicalId={rb.npcId}
                      name={rb.name}
                      size={32}
                      decorative
                    />
                    <div className="raid-row-title-wrap">
                      <strong>{rb.name}</strong>
                      <div className="raid-row-meta">
                        <span>Lv.{rb.level}</span>
                        <span>ID #{rb.npcId}</span>
                        {grades.length > 0 && (
                          <span>Equip.: {grades.join(' / ')}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="raid-gear-strip" aria-label={`Equipamentos inteiros de ${rb.name}`}>
                    {!dropsLoaded ? (
                      <span className="window-note">Carregando drops C6…</span>
                    ) : wholeGear.length === 0 ? (
                      <span className="window-note">Sem equipamento inteiro na tabela C6 (veja Detalhes)</span>
                    ) : (
                      wholeGear.slice(0, 6).map((item) => (
                        <button
                          key={`${rb.npcId}-${item.itemId}`}
                          type="button"
                          className="raid-gear-chip"
                          title={`${item.name} · Grade ${item.grade} · ${item.chancePct}%`}
                          onClick={() => onNavigate(`/items/${item.itemId}`)}
                        >
                          <ItemIcon
                            entityKind="item"
                            canonicalId={item.itemId}
                            iconKey={item.iconName}
                            name={item.name}
                            size={20}
                            decorative
                          />
                          <span>{item.name}</span>
                          <GradeBadge grade={item.grade} compact />
                        </button>
                      ))
                    )}
                    {wholeGear.length > 6 && (
                      <button
                        type="button"
                        className="pill"
                        onClick={() => setExpandedId(isExpanded ? null : rb.npcId)}
                      >
                        +{wholeGear.length - 6} equips
                      </button>
                    )}
                  </div>

                  <div className="raid-row-actions">
                    <button
                      type="button"
                      className="pill"
                      onClick={() =>
                        setMapPopupBoss({
                          npcId: rb.npcId,
                          name: rb.name,
                          level: rb.level,
                          x: rb.worldX,
                          y: rb.worldY,
                        })
                      }
                    >
                      Mapa
                    </button>
                    <button
                      type="button"
                      className="pill"
                      onClick={() => onNavigate(buildRoute('monsters', String(rb.npcId)))}
                    >
                      Ficha
                    </button>
                    <button
                      type="button"
                      className={`pill ${isExpanded ? 'is-active' : ''}`}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : rb.npcId)}
                    >
                      {isExpanded ? 'Ocultar Detalhes' : `Detalhes (${otherDrops.length})`}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="raid-row-details">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="window-note">
                        Spawn exato C6: <strong>X {rb.worldX}, Y {rb.worldY}, Z {rb.worldZ}</strong> · HP {rb.hp?.toLocaleString('pt-BR') ?? '—'}
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="pill" onClick={() => logManualKill(rb.npcId, rb.name)}>
                          Registrar Abate Manual
                        </button>
                        {killEntry && (
                          <button type="button" className="pill" onClick={() => clearManualKill(rb.npcId)}>
                            Limpar Registro ({new Date(killEntry.killedAtIso).toLocaleTimeString('pt-BR')})
                          </button>
                        )}
                      </div>
                    </div>

                    {wholeGear.length > 0 && (
                      <div>
                        <span className="eyebrow">EQUIPAMENTOS INTEIROS ({wholeGear.length})</span>
                        <KaosItemTable ariaLabel={`Drops de equipamentos de ${rb.name}`}>
                          <thead>
                            <tr>
                              <th>Equipamento</th>
                              <th>Grade</th>
                              <th className="is-num">Cristalização</th>
                              <th className="is-num">Chance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {wholeGear.map((item) => (
                              <tr key={`full-${rb.npcId}-${item.itemId}`}>
                                <td>
                                  <KaosItemCell
                                    itemId={item.itemId}
                                    name={item.name}
                                    iconKey={item.iconName}
                                    iconSize={26}
                                    recipeIconSize={20}
                                    onOpenItem={() => onNavigate(`/items/${item.itemId}`)}
                                  />
                                </td>
                                <td><GradeBadge grade={item.grade} compact /></td>
                                <td className="is-num"><CrystallizationCell itemId={item.itemId} grade={item.grade} /></td>
                                <td className="is-num"><strong>{item.chancePct}%</strong></td>
                              </tr>
                            ))}
                          </tbody>
                        </KaosItemTable>
                      </div>
                    )}

                    <div>
                      <span className="eyebrow">PARTES, FRAGMENTOS, RECIPES E MATERIAIS ({otherDrops.length})</span>
                      {otherDrops.length === 0 ? (
                        <p className="window-note">Nenhum material/parte adicional catalogado para este boss.</p>
                      ) : (
                        <div className="raid-gear-strip" style={{ marginTop: 6 }}>
                          {otherDrops.slice(0, 24).map((item) => (
                            <button
                              key={`other-${rb.npcId}-${item.itemId}`}
                              type="button"
                              className="raid-gear-chip"
                              onClick={() => onNavigate(`/items/${item.itemId}`)}
                            >
                              <ItemIcon
                                entityKind="item"
                                canonicalId={item.itemId}
                                iconKey={item.iconName}
                                name={item.name}
                                size={20}
                                decorative
                              />
                              <span>{item.name}</span>
                              <small>{item.chancePct}%</small>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
          </section>
        </KaosContentSection>
      </KaosContentContainer>

      <ContextualMapModal
        open={Boolean(mapPopupBoss)}
        title={mapPopupBoss ? `Spawn de ${mapPopupBoss.name} (Lv.${mapPopupBoss.level})` : 'Mapa de Spawn'}
        subtitle={mapPopupBoss ? `Coordenadas C6: X ${mapPopupBoss.x}, Y ${mapPopupBoss.y} · Popup contextual (filtros preservados)` : undefined}
        entitySlug={mapPopupBoss ? `raid-${mapPopupBoss.npcId}` : undefined}
        layers={['raid-bosses', 'cities']}
        fullMapHref={mapPopupBoss ? `/map/raid-${mapPopupBoss.npcId}` : '/map'}
        onClose={() => setMapPopupBoss(null)}
        onNavigate={onNavigate}
      />
    </div>
  )
}
