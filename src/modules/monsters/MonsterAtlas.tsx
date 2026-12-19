import { useEffect, useMemo, useState } from 'react'
import { AtlasMap } from '../../components/AtlasMap'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import {
  AttributeBadge,
  ExperienceAmount,
  ItemIcon,
  LocationBackdrop,
  QuestTypeIcon,
  SkillPointsAmount,
} from '../../components/visual/KaosVisualKit'
import {
  fetchApiMonsterDetail,
  fetchApiMonsters,
  type ApiMonsterDetail,
  type ApiMonsterRow,
} from '../../lib/kaosApiClient'
import { buildRoute } from '../../lib/router'
import { allMonsters, getItemByName } from '../../services/platformData'
import type { Recipe } from '../../types'

interface MonsterAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

const PAGE_SIZE = 20

const LEVEL_FILTERS = [
  { id: '', label: 'Todos' },
  { id: '1-20', label: '1–20', min: 1, max: 20 },
  { id: '21-40', label: '21–40', min: 21, max: 40 },
  { id: '41-60', label: '41–60', min: 41, max: 60 },
  { id: '61-85', label: '61+', min: 61, max: 85 },
] as const

type BestiaryScope = 'monsters' | 'raids' | 'npcs'

export function MonsterAtlas({ selectedSlug, onNavigate }: MonsterAtlasProps) {
  const [scope, setScope] = useState<BestiaryScope>('monsters')
  const [query, setQuery] = useState('')
  const [levelRange, setLevelRange] = useState('')
  const [onlySpoil, setOnlySpoil] = useState(false)
  const [mapPopupOpen, setMapPopupOpen] = useState(false)
  const [onlyWithPortrait, setOnlyWithPortrait] = useState(false)
  const [onlyWithQuest, setOnlyWithQuest] = useState(false)
  const [onlyWithRecipe, setOnlyWithRecipe] = useState(false)
  const [page, setPage] = useState(1)

  // Live API (6.472 NPCs / 2.927 monstros comuns / 223 Raid Bosses / 3.322 NPCs + 29.531 drops/spoils + 40.878 spawns)
  const [apiMonsters, setApiMonsters] = useState<ApiMonsterRow[] | null>(null)
  const [apiTotal, setApiTotal] = useState<number>(0)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [apiDetail, setApiDetail] = useState<ApiMonsterDetail | null>(null)
  const [deepLinkDetail, setDeepLinkDetail] = useState<ApiMonsterDetail | null>(null)
  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false)

  const localById = useMemo(() => new Map(allMonsters.map((m) => [m.id, m])), [])

  useEffect(() => {
    setSelectedId(null)
    if (!selectedSlug) {
      setDeepLinkDetail(null)
      setDeepLinkNotFound(false)
      return
    }
    const ctrl = new AbortController()
    setDeepLinkNotFound(false)
    fetchApiMonsterDetail(selectedSlug, ctrl.signal).then((d) => {
      if (ctrl.signal.aborted) return
      if (d?.npc) {
        setDeepLinkDetail(d)
        setApiDetail(d)
        setDeepLinkNotFound(false)
      } else {
        setDeepLinkDetail(null)
        setDeepLinkNotFound(true)
      }
    })
    return () => ctrl.abort()
  }, [selectedSlug])

  useEffect(() => {
    if (onlyWithQuest || onlyWithRecipe) {
      setApiMonsters(null)
      return
    }
    const ctrl = new AbortController()
    const rangeObj = LEVEL_FILTERS.find((r) => r.id === levelRange)
    const timer = window.setTimeout(async () => {
      const res = await fetchApiMonsters(
        {
          q: query.trim() || undefined,
          minLevel: rangeObj && 'min' in rangeObj ? rangeObj.min : undefined,
          maxLevel: rangeObj && 'max' in rangeObj ? rangeObj.max : undefined,
          hasSpoil: onlySpoil,
          raidOnly: scope === 'raids',
          nonMonsterOnly: scope === 'npcs',
          hasPortrait: onlyWithPortrait,
          sort: onlyWithPortrait ? 'portrait' : 'level',
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        },
        ctrl.signal,
      )
      if (!ctrl.signal.aborted && res) {
        setApiMonsters(res.items)
        setApiTotal(res.total)
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [scope, query, levelRange, onlySpoil, onlyWithPortrait, onlyWithQuest, onlyWithRecipe, page])

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    const rangeObj = LEVEL_FILTERS.find((r) => r.id === levelRange)
    return allMonsters.filter((m) => {
      if (rangeObj && 'min' in rangeObj) {
        if (m.profile.level < rangeObj.min || m.profile.level > rangeObj.max) return false
      }
      if (onlySpoil && m.profile.spoil.length === 0) return false
      if (onlyWithQuest && m.quests.length === 0) return false
      if (onlyWithRecipe && m.recipes.length === 0) return false
      if (q) {
        const lootText = [...m.profile.drop, ...m.profile.spoil].map((l) => l.item).join(' ')
        const hay = `${m.profile.name} ${m.id} ${m.profile.level} ${lootText}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [query, levelRange, onlySpoil, onlyWithQuest, onlyWithRecipe])

  const usingApi = apiMonsters !== null && !onlyWithQuest && !onlyWithRecipe
  const totalCount = usingApi ? apiTotal : filteredLocal.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const displayedList = useMemo(() => {
    if (usingApi && apiMonsters) {
      return apiMonsters.map((m) => {
        const local = localById.get(m.id)
        return {
          id: m.id,
          slug: local?.slug ?? m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: m.name,
          title: m.title ?? null,
          npcType: m.npc_type ?? (m.is_raid_boss ? 'RaidBoss' : 'Monster'),
          isRaidBoss: Boolean(m.is_raid_boss),
          level: m.level,
          hp: m.hp,
          mp: m.mp,
          exp: m.exp,
          sp: m.sp,
          pAtk: m.p_atk,
          mAtk: m.m_atk,
          pDef: m.p_def,
          mDef: m.m_def,
          atkSpd: m.atk_spd ?? null,
          aggro: m.aggro ?? m.aggro_range ?? null,
          race: m.race ?? null,
          hpMultiplier: m.hp_multiplier ?? null,
          portraitFile: m.portrait_file ?? null,
          portraitSharedFrom: m.portrait_shared_from ?? null,
          dropCount: m.drop_count ?? local?.profile.drop.length ?? 0,
          spoilCount: m.spoil_count ?? local?.profile.spoil.length ?? 0,
          spawnCount: m.spawn_count ?? 0,
          localSummary: local ?? null,
        }
      })
    }
    return filteredLocal.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE).map((m) => ({
      id: m.id,
      slug: m.slug,
      name: m.profile.name,
      title: null as string | null,
      npcType: 'Monster',
      isRaidBoss: false,
      level: m.profile.level,
      hp: m.profile.hp ?? null,
      mp: null as number | null,
      exp: m.profile.exp ?? null,
      sp: m.profile.sp ?? null,
      pAtk: m.profile.pAtk ?? null,
      mAtk: m.profile.mAtk ?? null,
      pDef: null as number | null,
      mDef: null as number | null,
      atkSpd: null as number | null,
      aggro: null as number | null,
      race: null as string | null,
      hpMultiplier: null as string | null,
      portraitFile: `/assets/monsters/${m.id}.webp` as string | null,
      portraitSharedFrom: null as number | null,
      dropCount: m.profile.drop.length,
      spoilCount: m.profile.spoil.length,
      spawnCount: 0,
      localSummary: m,
    }))
  }, [usingApi, apiMonsters, filteredLocal, safePage, localById])

  const deepLinkMonster = useMemo(() => {
    if (!deepLinkDetail?.npc) return undefined
    const m = deepLinkDetail.npc
    const local = localById.get(m.id)
    return {
      id: m.id,
      slug: local?.slug ?? m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: m.name,
      title: m.title ?? null,
      npcType: m.npc_type ?? (m.is_raid_boss ? 'RaidBoss' : 'Monster'),
      isRaidBoss: Boolean(m.is_raid_boss),
      level: m.level,
      hp: m.hp,
      mp: m.mp,
      exp: m.exp,
      sp: m.sp,
      pAtk: m.p_atk,
      mAtk: m.m_atk,
      pDef: m.p_def,
      mDef: m.m_def,
      atkSpd: m.atk_spd ?? null,
      aggro: m.aggro ?? m.aggro_range ?? null,
      race: m.race ?? deepLinkDetail.enriched?.race ?? null,
      hpMultiplier: m.hp_multiplier ?? deepLinkDetail.enriched?.hpMultiplier ?? null,
      portraitFile: m.portrait_file ?? deepLinkDetail.enriched?.portraitFile ?? null,
      portraitSharedFrom: m.portrait_shared_from ?? deepLinkDetail.enriched?.portraitSharedFrom ?? null,
      dropCount: deepLinkDetail.drops.length,
      spoilCount: deepLinkDetail.spoils.length,
      spawnCount: deepLinkDetail.spawnsCount,
      localSummary: local ?? null,
    }
  }, [deepLinkDetail, localById])

  const selected =
    (selectedId ? displayedList.find((m) => m.id === selectedId) : undefined) ??
    (selectedSlug && selectedId === null ? deepLinkMonster : undefined) ??
    (selectedSlug ? displayedList.find((m) => m.slug === selectedSlug || String(m.id) === selectedSlug) : undefined) ??
    displayedList[0]

  useEffect(() => {
    if (!selected) {
      setApiDetail(null)
      return
    }
    if (deepLinkDetail?.npc?.id === selected.id) {
      setApiDetail(deepLinkDetail)
      return
    }
    const ctrl = new AbortController()
    fetchApiMonsterDetail(selected.id, ctrl.signal).then((d) => {
      if (!ctrl.signal.aborted) setApiDetail(d)
    })
    return () => ctrl.abort()
  }, [selected?.id, deepLinkDetail])

  const syntheticRecipeForMap: Recipe | null = selected
    ? (selected.localSummary?.recipes[0] ?? {
        key: selected.slug,
        name: selected.name,
        grade: 'D',
        category: 'Materiais',
        method: 'Drop',
        monsterId: selected.id,
        monster: selected.name,
        slug: selected.slug,
        icon: 'etc_oil_pot_black_i00',
      })
    : null

  const enriched = apiDetail?.enriched ?? null
  const creatureModel = apiDetail?.creatureModel ?? null
  const activePortrait = creatureModel?.portraitFile ?? enriched?.portraitFile ?? selected?.portraitFile ?? null
  const activeSharedFrom =
    (creatureModel?.portraitCanonicalNpcId && creatureModel.portraitCanonicalNpcId !== selected?.id
      ? creatureModel.portraitCanonicalNpcId
      : null) ??
    enriched?.portraitSharedFrom ??
    selected?.portraitSharedFrom ??
    null
  const entityKindForIcon = scope === 'npcs' ? 'npc' : 'monster'
  const scopeLabel = scope === 'raids' ? 'Raid Bosses' : scope === 'npcs' ? 'NPCs' : 'monstros'

  return (
    <div className="module-shell" id="catalogo">
      <KaosContentContainer data-testid="monsters-global-container">
        <KaosContentSection>
      <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="filter-pills" role="tablist" aria-label="Tipo de entidade do Bestiário">
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'monsters'}
            className={`pill ${scope === 'monsters' ? 'is-active' : ''}`}
            onClick={() => { setScope('monsters'); setPage(1) }}
          >
            Monstros
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'raids'}
            className={`pill ${scope === 'raids' ? 'is-active' : ''}`}
            onClick={() => { setScope('raids'); setOnlyWithRecipe(false); setOnlyWithQuest(false); setPage(1) }}
          >
            Raid Bosses
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'npcs'}
            className={`pill ${scope === 'npcs' ? 'is-active' : ''}`}
            onClick={() => { setScope('npcs'); setOnlySpoil(false); setOnlyWithRecipe(false); setOnlyWithQuest(false); setPage(1) }}
          >
            NPCs
          </button>
        </div>

        <div className="search-field">
          <svg className="search-icon" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <label className="sr-only" htmlFor="monster-search">Buscar monstro, NPC, ID ou loot</label>
          <input
            id="monster-search"
            type="search"
            placeholder={`Buscar ${scopeLabel} C6 por nome ou ID…`}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }}
          />
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar por nível">
          {LEVEL_FILTERS.map((r) => (
            <button
              key={r.label}
              type="button"
              className={`pill ${levelRange === r.id ? 'is-active' : ''}`}
              aria-pressed={levelRange === r.id}
              onClick={() => { setLevelRange(r.id); setPage(1) }}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="filter-pills" role="group" aria-label="Filtros combináveis">
          {scope !== 'npcs' && (
            <button type="button" className={`pill ${onlySpoil ? 'is-active' : ''}`} aria-pressed={onlySpoil} onClick={() => { setOnlySpoil((v) => !v); setPage(1) }}>
              Com Spoil
            </button>
          )}
          <button type="button" className={`pill ${onlyWithPortrait ? 'is-active' : ''}`} aria-pressed={onlyWithPortrait} onClick={() => { setOnlyWithPortrait((v) => !v); setPage(1) }}>
            Com Retrato
          </button>
          {scope === 'monsters' && (
            <>
              <button type="button" className={`pill ${onlyWithRecipe ? 'is-active' : ''}`} aria-pressed={onlyWithRecipe} onClick={() => { setOnlyWithRecipe((v) => !v); setPage(1) }}>
                Com Recipe
              </button>
              <button type="button" className={`pill ${onlyWithQuest ? 'is-active' : ''}`} aria-pressed={onlyWithQuest} onClick={() => { setOnlyWithQuest((v) => !v); setPage(1) }}>
                Com Quest
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className="btn-clear"
          disabled={!query && !levelRange && !onlySpoil && !onlyWithPortrait && !onlyWithRecipe && !onlyWithQuest}
          onClick={() => {
            setQuery('')
            setLevelRange('')
            setOnlySpoil(false)
            setOnlyWithPortrait(false)
            setOnlyWithRecipe(false)
            setOnlyWithQuest(false)
            setPage(1)
          }}
        >
          Limpar
        </button>
        <span className="toolbar-count" aria-live="polite">
          {totalCount.toLocaleString('pt-BR')} {scopeLabel}
        </span>
      </form>

      <div className="module-workspace">
        <section className="module-list-pane" aria-label="Lista de criaturas e NPCs Interlude C6">
          <header className="pane-header">
            <div>
              <span className="eyebrow">BESTIÁRIO & NPC ATLAS · INTERLUDE C6</span>
              <h2>{scope === 'raids' ? 'Raid Bosses C6' : scope === 'npcs' ? 'NPCs de Aden' : 'Bestiário Local'}</h2>
            </div>
            <div className="pager" aria-label="Paginação do Bestiário">
              <button type="button" title="Primeira página" aria-label="Primeira página" disabled={safePage <= 1} onClick={() => setPage(1)}>«</button>
              <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Anterior</button>
              <span>Página {safePage}/{totalPages}</span>
              {totalPages > 2 && (
                <button type="button" title="Ir para página intermediária" aria-label="Meio — ir para página intermediária" disabled={safePage === Math.ceil(totalPages / 2)} onClick={() => setPage(Math.ceil(totalPages / 2))}>
                  Meio
                </button>
              )}
              <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Próxima ›</button>
              <button type="button" title="Última página" aria-label="Última página" disabled={safePage >= totalPages} onClick={() => setPage(totalPages)}>»</button>
            </div>
          </header>

          {displayedList.length === 0 ? (
            <p className="section-empty">Nenhum registro encontrado para os filtros atuais.</p>
          ) : (
            <ul className="entity-list">
              {displayedList.map((m) => (
                <li key={m.id} className={`entity-row ${selected?.id === m.id ? 'active' : ''}`}>
                  <button
                    type="button"
                    className="entity-select"
                    aria-current={selected?.id === m.id ? 'true' : undefined}
                    onClick={() => setSelectedId(m.id)}
                  >
                    <ItemIcon
                      entityKind={entityKindForIcon}
                      canonicalId={m.id}
                      iconKey={m.portraitFile}
                      name={m.name}
                      size={36}
                    />
                    <span className="copy">
                      <span className="name">{m.name}</span>
                      <span className="mob">
                        {m.race ? `${m.race}` : m.npcType}
                        {m.hpMultiplier ? ` · ${m.hpMultiplier}` : ''}
                        {scope !== 'npcs' ? ` · ${m.dropCount} drops · ${m.spoilCount} spoils` : m.title ? ` · ${m.title}` : ''}
                      </span>
                    </span>
                    <span className="entity-badges">
                      {m.isRaidBoss && <span className="mini-tag gold">Raid</span>}
                      <span className="level-pill">Nv.{m.level}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="detail module-detail" aria-live="polite">
          {deepLinkNotFound && selectedSlug && (
            <div className="cp-gap-alert" style={{ marginBottom: 10 }}>
              <strong>Monstro/NPC não localizado na API C6:</strong> <code>{selectedSlug}</code> não corresponde a um registro oficial.
            </div>
          )}
          {selected && (
            <>
              <header className="detail-topbar kaos-loc-host">
                <LocationBackdrop
                  coords={apiDetail?.spawns?.[0] ? { x: apiDetail.spawns[0].x, y: apiDetail.spawns[0].y } : null}
                  allowCoordFallback
                  variant="entity-card"
                />
                <div className="recipe-compact" style={{ gap: 12 }}>
                  <div className="recipe-slot" style={{ width: 84, height: 84, minWidth: 84, padding: 2 }}>
                    <ItemIcon
                      entityKind={entityKindForIcon}
                      canonicalId={selected.id}
                      iconKey={activePortrait}
                      name={selected.name}
                      size={78}
                    />
                  </div>
                  <div className="recipe-heading">
                    <div className="recipe-meta-row">
                      <span className="eyebrow">
                        {selected.isRaidBoss ? 'RAID BOSS · INTERLUDE C6' : scope === 'npcs' ? 'NPC · INTERLUDE C6' : 'MONSTRO · INTERLUDE C6'}
                      </span>
                      <span className="level-pill">Nível {selected.level}</span>
                      {(enriched?.race || selected.race) && <span className="category-chip">{enriched?.race || selected.race}</span>}
                      {(enriched?.hpMultiplier || selected.hpMultiplier) && <span className="mini-tag gold">{enriched?.hpMultiplier || selected.hpMultiplier}</span>}
                    </div>
                    <h2>{selected.name}</h2>
                    {selected.title && <p className="window-note" style={{ margin: '2px 0 0' }}>{selected.title}</p>}
                    <p className="window-note" style={{ margin: '3px 0 0', fontSize: 11 }}>
                      {activePortrait
                        ? activeSharedFrom
                          ? `Retrato WebP local (${creatureModel?.portraitDimensions ? `${creatureModel.portraitDimensions.width}×${creatureModel.portraitDimensions.height}` : 'WebP'} · ${creatureModel?.sharingProof === 'identical_mesh_texture_scale' ? `modelo C6 comprovado via npcgrp #${activeSharedFrom}` : `hash binário idêntico ao NPC #${activeSharedFrom}`}${creatureModel?.licenseStatus === 'commercially_approved' ? '' : ' · revisão comercial pendente'}).`
                          : `Retrato WebP local (${creatureModel?.portraitDimensions ? `${creatureModel.portraitDimensions.width}×${creatureModel.portraitDimensions.height}` : 'WebP'}${creatureModel?.licenseStatus === 'commercially_approved' ? ' · licenciado' : ' · legado v3, revisão comercial pendente'}).`
                        : `Retrato 3D indisponível (sem cliente Interlude C6 local nem licença comercial na API${creatureModel?.radius ? ` · colisão r=${creatureModel.radius}/h=${creatureModel.height}` : ''}; sem substitutos genéricos).`}
                    </p>
                  </div>
                </div>
                <div className="chip-cloud inline-chips">
                  <button type="button" className="link-chip" onClick={() => onNavigate(buildRoute('map', selected.slug))}>
                    Ver no Mapa de Aden
                  </button>
                  <button type="button" className="link-chip" onClick={() => onNavigate('/farm')}>
                    Smart Farm
                  </button>
                  <button type="button" className="link-chip" onClick={() => onNavigate(`/graph/monster:${selected.id}`)}>
                    Ver no Knowledge Graph
                  </button>
                </div>
              </header>

              <dl className="meta-grid">
                <div><dt>HP / MP Base</dt><dd>{selected.hp ? Math.round(selected.hp).toLocaleString('pt-BR') : '—'} / {selected.mp ? Math.round(selected.mp).toLocaleString('pt-BR') : '—'}</dd></div>
                <div>
                  <dt>EXP / SP</dt>
                  <dd style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {selected.exp ? (
                      <>
                        <ExperienceAmount amount={selected.exp} size={18} />
                        <SkillPointsAmount amount={selected.sp ?? 0} size={18} />
                      </>
                    ) : '—'}
                  </dd>
                </div>
                <div><dt>P.Atk / M.Atk</dt><dd>{selected.pAtk ? Math.round(selected.pAtk) : '—'} / {selected.mAtk ? Math.round(selected.mAtk) : '—'}</dd></div>
                <div><dt>P.Def / M.Def</dt><dd>{selected.pDef ? Math.round(selected.pDef) : '—'} / {selected.mDef ? Math.round(selected.mDef) : '—'}</dd></div>
                <div><dt>Aggro / AI Clan</dt><dd>{selected.aggro && selected.aggro > 0 ? `Agressivo (${selected.aggro})` : 'Passivo'}{enriched?.aiClan ? ` · ${enriched.aiClan}` : ''}</dd></div>
                <div><dt>Vel. Corrida / Atk.Spd</dt><dd>{enriched?.runSpd ?? '—'} / {selected.atkSpd ?? '—'}</dd></div>
                <div><dt>Spawns Verificados</dt><dd>{apiDetail ? apiDetail.spawnsCount : selected.spawnCount}</dd></div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>Atributos Base</dt>
                  <dd style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {enriched && enriched.str !== null ? (
                      <>
                        <AttributeBadge stat="STR" value={enriched.str} size={19} />
                        <AttributeBadge stat="DEX" value={enriched.dex} size={19} />
                        <AttributeBadge stat="CON" value={enriched.con} size={19} />
                        <AttributeBadge stat="INT" value={enriched.int} size={19} />
                        <AttributeBadge stat="WIT" value={enriched.wit} size={19} />
                        <AttributeBadge stat="MEN" value={enriched.men} size={19} />
                      </>
                    ) : '—'}
                  </dd>
                </div>
              </dl>

              {enriched && (enriched.vulnerabilities.length > 0 || enriched.resistances.length > 0) && (
                <section className="subpanel" aria-labelledby="mob-resists-h" style={{ marginTop: 10 }}>
                  <header>
                    <h3 id="mob-resists-h">Resistências & Vulnerabilidades (C6 Verificadas)</h3>
                    <span>{enriched.resistances.length + enriched.vulnerabilities.length}</span>
                  </header>
                  <div className="chip-cloud" style={{ padding: '8px 10px' }}>
                    {enriched.vulnerabilities.map((v) => (
                      <button
                        key={`vul-${v.skillId}`}
                        type="button"
                        className="link-chip"
                        style={{ borderColor: 'rgba(248, 113, 113, 0.35)' }}
                        title={v.description || v.name}
                        onClick={() => onNavigate(`/skills/${v.skillId}`)}
                      >
                        Fraqueza: {v.name}
                      </button>
                    ))}
                    {enriched.resistances.map((r) => (
                      <button
                        key={`res-${r.skillId}`}
                        type="button"
                        className="link-chip"
                        style={{ borderColor: 'rgba(74, 222, 128, 0.35)' }}
                        title={r.description || r.name}
                        onClick={() => onNavigate(`/skills/${r.skillId}`)}
                      >
                        Resist.: {r.name}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {enriched && enriched.skills.length > 0 && (
                <section className="subpanel" aria-labelledby="mob-skills-h" style={{ marginTop: 10 }}>
                  <header>
                    <h3 id="mob-skills-h">Habilidades & Passivas da Criatura (C6)</h3>
                    <span>{enriched.skills.length}</span>
                  </header>
                  <div className="chip-cloud" style={{ padding: '8px 10px' }}>
                    {enriched.skills.slice(0, 24).map((sk) => (
                      <button
                        key={`mob-sk-${sk.skillId}-${sk.level}`}
                        type="button"
                        className="link-chip"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        onClick={() => onNavigate(`/skills/${sk.skillId}`)}
                      >
                        <ItemIcon entityKind="skill" canonicalId={sk.skillId} name={sk.name} size={18} decorative />
                        <span>{sk.name}{sk.level > 1 ? ` Nv.${sk.level}` : ''}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <div className="quest-columns" style={{ marginTop: 10 }}>
                <section className="subpanel" aria-labelledby="mob-spoil-h">
                  <header>
                    <h3 id="mob-spoil-h">Spoil</h3>
                    <span>{apiDetail ? apiDetail.spoils.length : (selected.localSummary?.profile.spoil.length ?? 0)}</span>
                  </header>
                  {apiDetail && apiDetail.spoils.length > 0 ? (
                    <ul className="compact-links-list scrollable-list" tabIndex={0}>
                      {apiDetail.spoils.map((s, idx) => {
                        const catLabel = /^recipe:/i.test(s.item_name)
                          ? 'Receita'
                          : s.item_type === 'weapon' || s.item_type === 'armor'
                            ? 'Equipamento'
                            : /potion|scroll|shot|elixir|arrow/i.test(s.item_name)
                              ? 'Consumível'
                              : 'Material'
                        return (
                        <li key={`sp-${s.item_id}-${idx}`}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="inline-link"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => onNavigate(`/items/${s.item_id}`)}
                            >
                              <ItemIcon entityKind={catLabel === 'Receita' ? 'recipe' : 'item'} canonicalId={s.item_id} iconKey={s.icon_file ?? s.icon_name} name={s.item_name} size={22} />
                              {s.item_name} ({s.min_count === s.max_count ? s.min_count : `${s.min_count}–${s.max_count}`})
                            </button>
                            <span className="category-chip">{catLabel}</span>
                            {s.item_grade && s.item_grade !== 'NG' && <span className="category-chip">{s.item_grade}</span>}
                            {s.linked_recipe_id && (
                              <button
                                type="button"
                                className="pill"
                                style={{ padding: '1px 6px', fontSize: 10 }}
                                onClick={() => onNavigate(`/workshop?recipe=${s.item_id}`)}
                              >
                                Recipe →
                              </button>
                            )}
                          </span>
                          <strong className="loot-chance">{s.chance_pct}%</strong>
                        </li>
                      )})}
                    </ul>
                  ) : selected.localSummary?.profile.spoil.length ? (
                    <ul className="compact-links-list scrollable-list" tabIndex={0}>
                      {selected.localSummary.profile.spoil.map((s, idx) => {
                        const foundItem = getItemByName(s.item)
                        return (
                          <li key={`lsp-${idx}`}>
                            <button
                              type="button"
                              className="inline-link"
                              onClick={() => foundItem && onNavigate(buildRoute('items', foundItem.slug))}
                            >
                              {s.item}
                            </button>
                            <strong className="loot-chance">{s.chance}</strong>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="loot-empty">Nenhum spoil registrado para este registro.</p>
                  )}
                </section>

                <section className="subpanel" aria-labelledby="mob-drop-h">
                  <header>
                    <h3 id="mob-drop-h">Drop</h3>
                    <span>{apiDetail ? apiDetail.drops.length : (selected.localSummary?.profile.drop.length ?? 0)}</span>
                  </header>
                  {apiDetail && apiDetail.drops.length > 0 ? (
                    <ul className="compact-links-list scrollable-list" tabIndex={0}>
                      {apiDetail.drops.slice(0, 40).map((d, idx) => {
                        const catLabel = /^recipe:/i.test(d.item_name)
                          ? 'Receita'
                          : d.item_type === 'weapon' || d.item_type === 'armor'
                            ? 'Equipamento'
                            : /potion|scroll|shot|elixir|arrow|adena/i.test(d.item_name)
                              ? 'Consumível'
                              : 'Material'
                        return (
                        <li key={`dr-${d.item_id}-${idx}`}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="inline-link"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => onNavigate(`/items/${d.item_id}`)}
                            >
                              <ItemIcon entityKind={catLabel === 'Receita' ? 'recipe' : 'item'} canonicalId={d.item_id} iconKey={d.icon_file ?? d.icon_name} name={d.item_name} size={22} />
                              {d.item_name} ({d.min_count === d.max_count ? d.min_count : `${d.min_count}–${d.max_count}`})
                            </button>
                            <span className="category-chip">{catLabel}</span>
                            {d.item_grade && d.item_grade !== 'NG' && <span className="category-chip">{d.item_grade}</span>}
                            {d.linked_recipe_id && (
                              <button
                                type="button"
                                className="pill"
                                style={{ padding: '1px 6px', fontSize: 10 }}
                                onClick={() => onNavigate(`/workshop?recipe=${d.item_id}`)}
                              >
                                Recipe →
                              </button>
                            )}
                          </span>
                          <strong className="loot-chance">{d.chance_pct}%</strong>
                        </li>
                      )})}
                    </ul>
                  ) : selected.localSummary?.profile.drop.length ? (
                    <ul className="compact-links-list scrollable-list" tabIndex={0}>
                      {selected.localSummary.profile.drop.map((d, idx) => (
                        <li key={`ldr-${idx}`}>
                          <span>{d.item}</span>
                          <strong className="loot-chance">{d.chance}</strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="loot-empty">Nenhum drop registrado para este registro.</p>
                  )}
                </section>
              </div>

              {apiDetail && apiDetail.relatedQuests && apiDetail.relatedQuests.length > 0 && (
                <section className="subpanel" aria-labelledby="mob-quests-h" style={{ marginTop: 10 }}>
                  <header>
                    <h3 id="mob-quests-h">Quests Relacionadas (Interlude C6)</h3>
                    <span>{apiDetail.relatedQuests.length}</span>
                  </header>
                  <div className="chip-cloud" style={{ padding: '8px 10px' }}>
                    {apiDetail.relatedQuests.map((rq) => (
                      <button
                        key={`rq-${rq.id}`}
                        type="button"
                        className="link-chip"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        onClick={() => onNavigate(`/quests/${rq.slug}`)}
                      >
                        <QuestTypeIcon
                          quest={{
                            id: rq.id,
                            nameEn: rq.name,
                            slug: rq.slug,
                          }}
                          size={18}
                          decorative
                        />
                        <span>#{rq.id} {rq.name} ({rq.role})</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {apiDetail && apiDetail.spawns.length > 0 && (
                <section className="subpanel" aria-labelledby="mob-spawns-h" style={{ marginTop: 10 }}>
                  <header>
                    <h3 id="mob-spawns-h">Localização &amp; Spawn (Interlude C6)</h3>
                    <span>{apiDetail.spawnsCount} ponto(s)</span>
                  </header>
                  <div style={{ padding: '8px 10px', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    {apiDetail.spawns.slice(0, 6).map((sp, idx) => (
                      <span key={`spw-${idx}`} className="category-chip">
                        X: {sp.x} · Y: {sp.y} · Z: {sp.z}{sp.respawn_delay ? ` (${sp.respawn_delay}s)` : ''}
                      </span>
                    ))}
                    <button
                      type="button"
                      className="pill is-active"
                      onClick={() => setMapPopupOpen(true)}
                    >
                      Ver Spawn no Mapa (Popup)
                    </button>
                  </div>
                </section>
              )}

              <details className="subpanel" style={{ marginTop: 10 }}>
                <summary style={{ cursor: 'pointer', padding: '8px 10px', fontWeight: 650 }}>
                  Referência Técnica da Criatura (ID #{selected.id} · Interlude C6)
                </summary>
                <p className="window-note" style={{ padding: '0 10px 8px', margin: 0 }}>
                  Tipo: <strong>{selected.npcType}</strong> · Nível {selected.level} · Crônica <strong>Lineage II Interlude C6</strong> · Ref. canônica {selected.id}.
                </p>
              </details>

              {selected.localSummary && syntheticRecipeForMap && (
                <div style={{ marginTop: 10 }}>
                  <AtlasMap recipe={syntheticRecipeForMap} />
                </div>
              )}
            </>
          )}
        </aside>
      </div>
        </KaosContentSection>
      </KaosContentContainer>

      {selected && (
        <ContextualMapModal
          open={mapPopupOpen}
          title={`Spawn de ${selected.name} (Lv.${selected.level})`}
          subtitle={apiDetail && apiDetail.spawns.length > 0 ? `${apiDetail.spawnsCount} ponto(s) C6 · Popup contextual preservando filtros do Bestiário` : 'Mapa contextual de Aden'}
          entitySlug={selected.slug}
          layers={['monsters', 'raid-bosses', 'npcs', 'cities']}
          fullMapHref={`/map/${selected.slug}`}
          onClose={() => setMapPopupOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  )
}
