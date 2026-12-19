import { useEffect, useMemo, useState } from 'react'
import { KaosInteractiveMap } from '../../components/KaosInteractiveMap'
import { ItemIcon, LocationBackdrop } from '../../components/visual/KaosVisualKit'
import { loadCompanionState } from '../../lib/companionStorage'
import { emitConfirmedEvent } from '../../lib/eventEngine'
import {
  fetchApiMonsterDetail,
  fetchApiMonsters,
  type ApiMonsterDetail,
  type ApiMonsterRow,
} from '../../lib/kaosApiClient'
import { processEventIntoNotifications } from '../../lib/notificationEngine'
import { buildRoute } from '../../lib/router'
import {
  calculateCraftPlan,
  loadSmartCraftState,
  registerObtainedMaterial,
  type SmartCraftState,
} from '../../lib/smartCraftEngine'
import { buildSmartFarmRecommendations } from '../../lib/smartFarmEngine'
import { useToast } from '../../lib/toastContext'
import { allMonsters } from '../../services/platformData'

type FarmGoalMode = 'exp' | 'adena' | 'materials' | 'recipes' | 'objectives'
type PlayStyle = 'solo' | 'party'

interface SmartFarmVisualProps {
  characterLevel?: number
  characterName?: string
  craftStateExternal?: SmartCraftState
  onCraftStateChange?: (next: SmartCraftState) => void
  onNavigate: (to: string) => void
}

export function SmartFarmVisual({
  characterLevel,
  characterName,
  craftStateExternal,
  onCraftStateChange,
  onNavigate,
}: SmartFarmVisualProps) {
  const { pushToast } = useToast()
  const [localCraftState, setLocalCraftState] = useState<SmartCraftState>(loadSmartCraftState)
  const craftState = craftStateExternal ?? localCraftState

  const activeChar = useMemo(() => {
    const st = loadCompanionState()
    return st.characters.find((c) => c.id === st.activeCharacterId) ?? null
  }, [])

  const resolvedCharName = characterName ?? activeChar?.name ?? 'Explorador'
  const [goalMode, setGoalMode] = useState<FarmGoalMode>('exp')
  const [playStyle, setPlayStyle] = useState<PlayStyle>('solo')
  const [levelInput, setLevelInput] = useState<number>(characterLevel ?? activeChar?.level ?? 58)
  const [tolerance, setTolerance] = useState<number>(6)
  const [materialQuery, setMaterialQuery] = useState<string>('')
  const [onlySpoil, setOnlySpoil] = useState<boolean>(false)

  // Consulta ao vivo à API (3.150 monstros + 29.531 drops/spoils) com fallback offline automático
  const [apiMonsters, setApiMonsters] = useState<ApiMonsterRow[] | null>(null)
  const [apiTotal, setApiTotal] = useState<number>(0)
  const [loadingApi, setLoadingApi] = useState<boolean>(false)
  const [apiUnavailable, setApiUnavailable] = useState<boolean>(false)
  const [selectedMonsterId, setSelectedMonsterId] = useState<number | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<ApiMonsterDetail | null>(null)

  const updateCraft = (next: SmartCraftState) => {
    setLocalCraftState(next)
    onCraftStateChange?.(next)
  }

  useEffect(() => {
    if (goalMode === 'objectives') return
    const ctrl = new AbortController()
    const minLevel = Math.max(1, levelInput - tolerance)
    const maxLevel = Math.min(85, levelInput + tolerance + (playStyle === 'party' ? 4 : 0))
    const timer = window.setTimeout(async () => {
      setLoadingApi(true)
      setApiUnavailable(false)
      const res = await fetchApiMonsters(
        {
          minLevel,
          maxLevel,
          hasSpoil: onlySpoil || goalMode === 'materials',
          material: materialQuery.trim() || undefined,
          sort: goalMode === 'exp' ? 'exp' : goalMode === 'adena' ? 'adena' : 'level',
          limit: 24,
        },
        ctrl.signal,
      )
      if (!ctrl.signal.aborted) {
        if (res) {
          setApiMonsters(res.items)
          setApiTotal(res.total)
        } else {
          setApiMonsters(null)
          setApiUnavailable(true)
        }
        setLoadingApi(false)
      }
    }, 140)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [goalMode, levelInput, tolerance, playStyle, materialQuery, onlySpoil])

  // Fallback local caso a API não esteja disponível (ex.: modo estático offline)
  const offlineFallbackMonsters = useMemo<ApiMonsterRow[]>(() => {
    const minL = Math.max(1, levelInput - tolerance)
    const maxL = Math.min(85, levelInput + tolerance + (playStyle === 'party' ? 4 : 0))
    const q = materialQuery.trim().toLowerCase()
    return allMonsters
      .filter((m) => {
        if (m.profile.level < minL || m.profile.level > maxL) return false
        if ((onlySpoil || goalMode === 'materials') && m.profile.spoil.length === 0) return false
        if (q) {
          const hay = `${m.profile.name} ${m.profile.drop.map((d) => d.item).join(' ')} ${m.profile.spoil.map((s) => s.item).join(' ')}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .map((m) => ({
        id: m.id,
        name: m.profile.name,
        level: m.profile.level,
        hp: m.profile.hp ?? null,
        mp: null,
        exp: m.profile.exp ?? null,
        sp: m.profile.sp ?? null,
        p_atk: m.profile.pAtk ?? null,
        m_atk: m.profile.mAtk ?? null,
        p_def: null,
        m_def: null,
        aggro_range: null,
        is_raid_boss: 0,
        drop_count: m.profile.drop.length,
        spoil_count: m.profile.spoil.length,
        spawn_count: 1,
      }))
  }, [levelInput, tolerance, playStyle, materialQuery, onlySpoil, goalMode])

  const displayedMonsters = apiMonsters !== null ? apiMonsters : offlineFallbackMonsters
  const activeMonster = displayedMonsters.find((m) => m.id === selectedMonsterId) ?? displayedMonsters[0] ?? null

  useEffect(() => {
    if (!activeMonster) {
      setSelectedDetail(null)
      return
    }
    const ctrl = new AbortController()
    fetchApiMonsterDetail(activeMonster.id, ctrl.signal).then((d) => {
      if (!ctrl.signal.aborted) setSelectedDetail(d)
    })
    return () => ctrl.abort()
  }, [activeMonster?.id])

  // Objetivos do jogador/CP (apenas quando o jogador já criou projetos)
  const objectiveRecs = useMemo(
    () => buildSmartFarmRecommendations(craftState, levelInput, { includeCpShared: true, maxLevelGap: 35 }),
    [craftState, levelInput],
  )

  const missingNeeds = useMemo(() => {
    const map = new Map<string, number>()
    for (const proj of craftState.projects.filter((p) => p.status === 'ativo')) {
      const plan = calculateCraftPlan(proj, craftState)
      for (const m of plan.materials) {
        if (m.missing > 0) map.set(m.name, (map.get(m.name) ?? 0) + m.missing)
      }
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [craftState])

  const handleRegisterDrop = (materialName: string, qty: number, monsterName: string) => {
    const updated = registerObtainedMaterial(craftState, materialName, qty, resolvedCharName)
    updateCraft(updated)
    const evt = emitConfirmedEvent({
      type: 'material_obtained',
      characterName: resolvedCharName,
      entityType: 'material',
      entityId: materialName.toLowerCase(),
      title: `Material obtido: +${qty} ${materialName}`,
      changeSummary: `${resolvedCharName} coletou +${qty} ${materialName} em ${monsterName}.`,
      route: '/farm',
      privacy: 'private',
    })
    processEventIntoNotifications(evt)
    pushToast(`+${qty} ${materialName} registrados no seu estoque autorizado.`)
  }

  const explainRecommendation = (m: ApiMonsterRow): string => {
    const delta = m.level - levelInput
    const lvlTag = delta === 0 ? 'nível exato' : delta > 0 ? `+${delta} nv.` : `${delta} nv.`
    if (goalMode === 'materials') return `Spoil/Drop compatível (${m.spoil_count ?? 0} spoils, ${m.drop_count ?? 0} drops) · ${lvlTag}.`
    if (goalMode === 'exp') return `EXP base ${(m.exp ?? 0).toLocaleString('pt-BR')} · SP ${(m.sp ?? 0).toLocaleString('pt-BR')} (${lvlTag}, ${playStyle}).`
    if (goalMode === 'adena') return `Alvo ${lvlTag} com ${m.drop_count ?? 0} drops registrados (sem taxas/hora inventadas).`
    return `Faixa ${lvlTag} · ${m.drop_count ?? 0} drops · ${m.spoil_count ?? 0} spoils.`
  }

  return (
    <div className="smart-farm-v2">
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">SMART FARM PÚBLICO · EXPLORAÇÃO INTERLUDE C6 (SEM LOGIN OBRIGATÓRIO)</span>
            <h2>Monstros Prioritários para Farm</h2>
          </div>
          <div className="filter-pills" role="tablist" aria-label="Objetivo de farm">
            {([
              ['exp', 'EXP / SP'],
              ['adena', 'Adena & Drops'],
              ['materials', 'Materiais & Spoil'],
              ['recipes', 'Receitas'],
              ['objectives', `Meus Objetivos (${missingNeeds.length})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={goalMode === id}
                className={`pill ${goalMode === id ? 'is-active' : ''}`}
                onClick={() => setGoalMode(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="farm-public-toolbar">
          <label className="kaos-field" style={{ maxWidth: 110 }}>
            <span>Nível</span>
            <input
              type="number"
              min={1}
              max={85}
              aria-label="Nível para recomendação de farm"
              value={levelInput}
              onChange={(e) => setLevelInput(Math.max(1, Math.min(85, Number(e.target.value) || 1)))}
            />
          </label>

          <label className="kaos-field" style={{ maxWidth: 130 }}>
            <span>Faixa de Nível</span>
            <select aria-label="Faixa de nível" value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))}>
              <option value={3}>±3 níveis</option>
              <option value={6}>±6 níveis</option>
              <option value={10}>±10 níveis</option>
              <option value={15}>±15 níveis</option>
            </select>
          </label>

          <div className="kaos-field">
            <span>Estilo</span>
            <div className="filter-pills">
              <button type="button" className={`pill ${playStyle === 'solo' ? 'is-active' : ''}`} onClick={() => setPlayStyle('solo')}>Solo</button>
              <button type="button" className={`pill ${playStyle === 'party' ? 'is-active' : ''}`} onClick={() => setPlayStyle('party')}>Party</button>
            </div>
          </div>

          <label className="kaos-field" style={{ flex: 1, minWidth: 220 }}>
            <span>Buscar material / item (ex.: Cokes, Animal Bone, Varnish)</span>
            <input
              type="search"
              placeholder="Filtrar monstros que dropam ou dão spoil de..."
              value={materialQuery}
              onChange={(e) => setMaterialQuery(e.target.value)}
            />
          </label>

          <label className="kaos-field checkbox-inline">
            <input type="checkbox" checked={onlySpoil} onChange={(e) => setOnlySpoil(e.target.checked)} />
            <span>Exigir Spoil</span>
          </label>
        </div>

        <p className="window-note" style={{ marginTop: 6 }}>
          {activeChar ? `Contexto ativo: ${activeChar.name} (Nv. ${activeChar.level})` : 'Modo Exploração Pública (visitante)'} ·{' '}
          {apiUnavailable
            ? 'Modo offline local (base reduzida de fallback)'
            : `${apiTotal.toLocaleString('pt-BR')} monstro(s) compatíveis na base C6 · Sem rendimento/hora inventado.`}
        </p>
      </section>

      {goalMode === 'objectives' ? (
        <section className="l2-window-box">
          <h3>Meus Objetivos & CP</h3>
          {objectiveRecs.length === 0 ? (
            <div className="cp-gap-alert">
              <strong>Nenhum objetivo de craft ativo no momento.</strong> Você pode explorar spots livremente nas abas <strong>EXP / SP</strong> ou <strong>Materiais & Spoil</strong>, ou adicionar uma receita no Craft Workshop para gerar recomendações automáticas.
              <div className="filter-pills" style={{ marginTop: 8 }}>
                <button type="button" className="pill is-active" onClick={() => setGoalMode('exp')}>Explorar Spots por Nível</button>
                <button type="button" className="pill" onClick={() => onNavigate('/workshop')}>Abrir Craft Workshop</button>
              </div>
            </div>
          ) : (
            <div className="opportunity-list">
              {objectiveRecs.map((rec) => (
                <article key={rec.monsterId} className="opportunity-card">
                  <div className="opp-head">
                    <strong>{rec.monsterName} (Nv. {rec.monsterLevel})</strong>
                    <span className="hit-kind">Score {rec.score}</span>
                  </div>
                  <p>{rec.explanation}</p>
                  <div className="filter-pills">
                    {rec.matchedNeeds.slice(0, 3).map((n) => (
                      <button
                        key={n.materialName}
                        type="button"
                        className="pill"
                        onClick={() => handleRegisterDrop(n.materialName, 5, rec.monsterName)}
                      >
                        +5 {n.materialName} ({n.method})
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="farm-3col-layout">
          {/* Lista Visual de Monstros */}
          <section className="l2-window-box" aria-label="Lista de monstros recomendados">
            <div className="window-head-row">
              <h3>Alvos Recomendados ({displayedMonsters.length})</h3>
              {loadingApi && <small className="window-note">Carregando…</small>}
            </div>

            {displayedMonsters.length === 0 && !loadingApi ? (
              <div className="cp-gap-alert">
                <strong>
                  {apiUnavailable
                    ? 'Serviço da database indisponível e nenhum alvo na base offline para este filtro.'
                    : 'Filtros muito restritivos para o nível/material selecionado.'}
                </strong>
                <div className="filter-pills" style={{ marginTop: 8 }}>
                  <button type="button" className="pill is-active" onClick={() => setTolerance(15)}>Ampliar faixa (±15)</button>
                  <button type="button" className="pill" onClick={() => { setMaterialQuery(''); setOnlySpoil(false) }}>Limpar filtros</button>
                </div>
              </div>
            ) : (
              <div
                className="farm-monster-cards"
                tabIndex={0}
                style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 560, overflowY: 'auto', paddingRight: 4 }}
              >
                {displayedMonsters.map((mob) => {
                  const isSel = activeMonster?.id === mob.id
                  return (
                    <button
                      key={mob.id}
                      type="button"
                      className={`farm-mob-card ${isSel ? 'is-selected' : ''}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                        flexShrink: 0,
                        width: '100%',
                        padding: '8px 10px',
                      }}
                      onClick={() => setSelectedMonsterId(mob.id)}
                    >
                      <ItemIcon entityKind="monster" canonicalId={mob.id} name={mob.name} size={38} />
                      <div className="farm-mob-copy" style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
                        <div className="sets-compact-badges" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="level-pill">Nv. {mob.level}</span>
                          <strong>{mob.name}</strong>
                        </div>
                        <small style={{ color: '#94a3b8', lineHeight: 1.3 }}>{explainRecommendation(mob)}</small>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Detalhes, Drops & Spoils + Mapa Integrado */}
          <section className="l2-window-box" aria-label="Detalhes de drops, spoils e mapa">
            {activeMonster ? (
              <>
                <div className="window-head-row kaos-loc-host" style={{ padding: '10px 12px', borderRadius: 10 }}>
                  <LocationBackdrop
                    coords={selectedDetail?.spawns?.[0] ? { x: selectedDetail.spawns[0].x, y: selectedDetail.spawns[0].y } : null}
                    allowCoordFallback
                    variant="farm-card"
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ItemIcon entityKind="monster" canonicalId={activeMonster.id} name={activeMonster.name} size={42} />
                    <div>
                      <span className="eyebrow">NPC #{activeMonster.id} · INTERLUDE C6</span>
                      <h3>{activeMonster.name} (Nv. {activeMonster.level})</h3>
                    </div>
                  </div>
                  <div className="filter-pills">
                    <button type="button" className="pill is-active" onClick={() => onNavigate('/map')}>Abrir Mapa Completo</button>
                    <button type="button" className="pill" onClick={() => onNavigate(`/mob-comparator?mob=${activeMonster.id}`)}>Comparar Mob</button>
                    <button type="button" className="pill" onClick={() => onNavigate('/teleport-cost')}>Teleport Cost</button>
                    <button type="button" className="pill" onClick={() => onNavigate('/xp-curve')}>Curva XP</button>
                    <button type="button" className="pill" onClick={() => onNavigate(buildRoute('monsters', activeMonster.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')))}>Bestiário</button>
                  </div>
                </div>

                <dl className="meta-grid" style={{ marginTop: 8 }}>
                  <div><dt>HP Base</dt><dd>{activeMonster.hp ? activeMonster.hp.toLocaleString('pt-BR') : '—'}</dd></div>
                  <div><dt>EXP / Kill</dt><dd>{activeMonster.exp ? activeMonster.exp.toLocaleString('pt-BR') : '—'}</dd></div>
                  <div><dt>SP / Kill</dt><dd>{activeMonster.sp ? activeMonster.sp.toLocaleString('pt-BR') : '—'}</dd></div>
                  <div><dt>Spawns</dt><dd>{selectedDetail?.spawnsCount ?? activeMonster.spawn_count ?? '—'}</dd></div>
                </dl>

                {selectedDetail && (
                  <div className="farm-loot-grid">
                    <div>
                      <h4>Spoil ({selectedDetail.spoils.length})</h4>
                      {selectedDetail.spoils.length === 0 ? (
                        <p className="window-note">Sem spoil registrado.</p>
                      ) : (
                        <ul className="farm-loot-list">
                          {selectedDetail.spoils.slice(0, 10).map((sp, i) => (
                            <li
                              key={`sp-${sp.item_id}-${i}`}
                              style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between', padding: '5px 8px' }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <ItemIcon entityKind="item" canonicalId={sp.item_id} iconKey={sp.icon_file ?? sp.icon_name} name={sp.item_name} size={24} />
                                <span>{sp.item_name}</span>
                              </span>
                              <strong>{sp.chance_pct}%</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <h4>Drop ({selectedDetail.drops.length})</h4>
                      {selectedDetail.drops.length === 0 ? (
                        <p className="window-note">Sem drop registrado.</p>
                      ) : (
                        <ul className="farm-loot-list">
                          {(() => {
                            const grouped = new Map<string, { item_id: number; item_name: string; icon_file?: string | null; icon_name?: string | null; chance_pct: number; groups: number }>()
                            for (const dr of selectedDetail.drops) {
                              const k = `${dr.item_id}|${dr.chance_pct}`
                              const ex = grouped.get(k)
                              if (ex) ex.groups++
                              else grouped.set(k, { item_id: dr.item_id, item_name: dr.item_name, icon_file: dr.icon_file, icon_name: dr.icon_name, chance_pct: dr.chance_pct, groups: 1 })
                            }
                            return [...grouped.values()].slice(0, 10).map((dr, i) => (
                              <li
                                key={`dr-${dr.item_id}-${i}`}
                                style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between', padding: '5px 8px' }}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                  <ItemIcon entityKind="item" canonicalId={dr.item_id} iconKey={dr.icon_file ?? dr.icon_name} name={dr.item_name} size={24} />
                                  <span>{dr.item_name}{dr.groups > 1 ? ` (${dr.groups} lotes)` : ''}</span>
                                </span>
                                <strong>{dr.chance_pct}%</strong>
                              </li>
                            ))
                          })()}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                <div style={{ marginTop: 12 }}>
                  <KaosInteractiveMap compact onNavigate={onNavigate} />
                </div>
              </>
            ) : (
              <p className="window-note">Selecione um alvo ao lado para visualizar drops, spoils e spawns.</p>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
