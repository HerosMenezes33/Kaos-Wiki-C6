import { useEffect, useMemo, useState } from 'react'
import { GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import { loadCompanionState } from '../../lib/companionStorage'
import {
  classifyItemRolePt,
  fetchApiItems,
  fetchApiMonsters,
  fetchApiQuests,
  fetchApiSkills,
  formatOperateTypePt,
  type ApiItemRow,
  type ApiMonsterRow,
  type ApiSkillSummary,
  type ReconciledQuestSummary,
} from '../../lib/kaosApiClient'
import { resolveKnowledgeQuery } from '../../lib/knowledgeEngine'
import { buildRoute } from '../../lib/router'
import {
  getSmartSuggestions,
  loadSearchHistory,
  recordSearchHistory,
  type SearchEntityKind,
} from '../../lib/smartSearch'

interface SmartSearchViewProps {
  initialQuery?: string
  onNavigate: (to: string) => void
}

const SEARCH_CONTEXT_KEY = 'kaos-atlas:search-context:v1'

const REFERENCE_QUERIES = [
  'Imperial',
  'Tallum',
  'Dark Crystal',
  'Soulshot',
  'Cokes',
  'Acumen',
  'Zaken',
  'Barakiel',
  'Noblesse',
  '6373',
]

const KIND_FILTERS: Array<'' | SearchEntityKind> = [
  '',
  'Item',
  'Recipe',
  'Armor Set',
  'Monstro',
  'Skill',
  'Quest',
  'Classe',
  'Localização',
  'Mecânica',
]

interface UnifiedSearchCard {
  id: string
  canonicalId: string | number
  iconKey?: string | null
  entityAssetKind: 'item' | 'recipe' | 'armor-piece' | 'monster' | 'skill' | 'quest'
  kind: string
  roleBadge?: string
  grade?: string
  title: string
  subtitle: string
  route: string
  secondaryRoute?: string
  secondaryLabel?: string
  graphRoute?: string
  privateFlag?: boolean
  provenance: string
}

export function SmartSearchView({ initialQuery = '', onNavigate }: SmartSearchViewProps) {
  const [query, setQuery] = useState(() => {
    if (initialQuery) return initialQuery
    try {
      const saved = window.sessionStorage.getItem(SEARCH_CONTEXT_KEY)
      return saved ? (JSON.parse(saved) as { query?: string }).query ?? '' : ''
    } catch {
      return ''
    }
  })
  const [kindFilter, setKindFilter] = useState<'' | SearchEntityKind>(() => {
    try {
      const saved = window.sessionStorage.getItem(SEARCH_CONTEXT_KEY)
      return saved ? ((JSON.parse(saved) as { kind?: '' | SearchEntityKind }).kind ?? '') : ''
    } catch {
      return ''
    }
  })
  const [includePrivate, setIncludePrivate] = useState(false)
  const [history, setHistory] = useState<string[]>(loadSearchHistory)

  // Resultados ao vivo da KAOS API v1 (9.206 itens, 3.150 monstros, 2.618 skills C6, 341 quests)
  const [apiItems, setApiItems] = useState<ApiItemRow[]>([])
  const [apiMonsters, setApiMonsters] = useState<ApiMonsterRow[]>([])
  const [apiSkills, setApiSkills] = useState<ApiSkillSummary[]>([])
  const [apiQuests, setApiQuests] = useState<ReconciledQuestSummary[]>([])
  const [loadingApi, setLoadingApi] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number>(-1)

  const persistContext = (nextQuery: string, nextKind: '' | SearchEntityKind) => {
    try {
      window.sessionStorage.setItem(SEARCH_CONTEXT_KEY, JSON.stringify({ query: nextQuery, kind: nextKind }))
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    const trimmed = query.trim()
    setActiveIndex(-1)
    if (trimmed.length < 2) {
      setApiItems([])
      setApiMonsters([])
      setApiSkills([])
      setApiQuests([])
      setLoadingApi(false)
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoadingApi(true)
      const [itemsRes, mobsRes, skillsRes, questsRes] = await Promise.all([
        fetchApiItems({ q: trimmed, limit: 16 }, ctrl.signal),
        fetchApiMonsters({ q: trimmed, limit: 8 }, ctrl.signal),
        fetchApiSkills({ q: trimmed, category: 'all', limit: 8 }, ctrl.signal),
        fetchApiQuests({ q: trimmed, limit: 8 }, ctrl.signal),
      ])
      if (!ctrl.signal.aborted) {
        setApiItems(itemsRes?.items ?? [])
        setApiMonsters(mobsRes?.items ?? [])
        setApiSkills(skillsRes?.items ?? [])
        setApiQuests(questsRes?.items ?? [])
        setLoadingApi(false)
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query])

  const privateState = useMemo(() => (includePrivate ? loadCompanionState() : null), [includePrivate])

  const answer = useMemo(
    () => resolveKnowledgeQuery(query, { includePrivate, privateState }),
    [query, includePrivate, privateState],
  )

  const suggestions = useMemo(
    () => (query.trim().length >= 2 ? getSmartSuggestions(query, { includePrivate, privateState }) : []),
    [query, includePrivate, privateState],
  )

  // Unifica resultados ao vivo da API (distinguindo IDs reais como Soulshot B consumível vs receita vs pacote!) + índice local
  const unifiedResults = useMemo<UnifiedSearchCard[]>(() => {
    const cards: UnifiedSearchCard[] = []
    const seenKeys = new Set<string>()

    // 1. Itens canônicos da API (preserva IDs distintos: ex. #1465 Soulshot B, #1806 Recipe, #5137 Compressed Package!)
    const localRecipeByTitle = new Map(
      answer.hits
        .filter((h) => h.kind === 'Recipe')
        .map((h) => [h.title.toLowerCase(), h]),
    )

    for (const item of apiItems) {
      const role = classifyItemRolePt(item)
      const key = `api-item:${item.id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const isRec = role === 'Item Receita'
      const isShot = item.name.toLowerCase().includes('shot') && !isRec
      const matchedLocalRec = isRec ? localRecipeByTitle.get(item.name.toLowerCase()) : undefined
      const effectiveGrade =
        matchedLocalRec?.grade && matchedLocalRec.grade !== 'NONE'
          ? matchedLocalRec.grade
          : item.grade && item.grade !== 'NONE'
            ? item.grade
            : undefined
      cards.push({
        id: key,
        canonicalId: item.id,
        iconKey: item.icon_file ?? item.icon_name,
        entityAssetKind: isRec ? 'recipe' : 'item',
        kind: isRec ? 'Recipe' : 'Item',
        roleBadge: isRec ? 'Receita (Craft)' : role,
        grade: effectiveGrade,
        title: item.name,
        subtitle:
          matchedLocalRec?.subtitle ??
          `${isRec ? 'Receita de fabricação' : role}${effectiveGrade ? ` · Grade ${effectiveGrade}` : ''}${item.p_atk ? ` · P.Atk ${item.p_atk}` : ''}${item.m_atk ? ` · M.Atk ${item.m_atk}` : ''}${item.p_def ? ` · P.Def ${item.p_def}` : ''}${item.m_def ? ` · M.Def ${item.m_def}` : ''}`,
        route: `/items/${item.id}`,
        secondaryRoute: isShot ? '/craft/shots' : `/workshop/${item.id}`,
        secondaryLabel: isShot ? 'Calcular Shots' : 'Planejar Craft',
        graphRoute: `/graph/${isRec ? 'recipe' : 'item'}:${item.id}`,
        provenance: `Crônica: Interlude C6 · ${role}${effectiveGrade ? ` (Grade ${effectiveGrade})` : ''} · Base consolidada KAOS Atlas · Ref. #${item.id}`,
      })
    }

    // 2. Monstros & Raid Bosses canônicos da API (3.150 criaturas)
    for (const mob of apiMonsters) {
      const key = `api-mob:${mob.id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      cards.push({
        id: key,
        canonicalId: mob.id,
        iconKey: mob.portrait_file,
        entityAssetKind: 'monster',
        kind: 'Monstro',
        roleBadge: mob.is_raid_boss ? 'Raid Boss' : `Nv. ${mob.level}`,
        title: mob.name,
        subtitle: `${mob.is_raid_boss ? 'Raid Boss · ' : ''}Nível ${mob.level} · HP ${(mob.hp ?? 0).toLocaleString('pt-BR')} · ${mob.drop_count ?? 0} drops · ${mob.spoil_count ?? 0} spoils`,
        route: buildRoute('monsters', String(mob.id)),
        secondaryRoute: '/map',
        secondaryLabel: 'Ver no Mapa',
        graphRoute: buildRoute('graph', `monster:${mob.id}`),
        provenance: `Crônica: Interlude C6 · ${mob.is_raid_boss ? 'Raid Boss' : 'Monstro'} Nv.${mob.level} · Base consolidada KAOS Atlas · Ref. ${mob.id}`,
      })
    }

    // 3. Skills canônicas da API (2.618 skills C6 com descrição e classificação)
    for (const sk of apiSkills) {
      const key = `api-skill:${sk.skill_id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const ptOp = formatOperateTypePt(sk.operate_type)
      const descBrief =
        sk.description && sk.description.trim().toLowerCase() !== 'none'
          ? sk.description.trim().slice(0, 96)
          : sk.structured_summary_pt
            ? sk.structured_summary_pt.slice(0, 96)
            : ''
      cards.push({
        id: key,
        canonicalId: sk.skill_id,
        iconKey: sk.icon_file,
        entityAssetKind: 'skill',
        kind: 'Skill',
        roleBadge: sk.used_by_raid_boss ? `${ptOp} · Raid Boss` : ptOp,
        title: sk.name,
        subtitle: `${ptOp} · Máx. Nv. ${sk.max_level}${sk.mp_consume ? ` · MP ${sk.mp_consume}` : ''}${descBrief ? ` — ${descBrief}` : ''}`,
        route: buildRoute('skills', String(sk.skill_id)),
        secondaryRoute: '/simulator',
        secondaryLabel: 'Simular Build',
        provenance: `Crônica: Interlude C6 · Habilidade ${ptOp} · Base consolidada KAOS Atlas · Ref. ${sk.skill_id}`,
      })
    }

    // 4. Quests C6 reconciliadas da API (341 quests oficiais com recompensas visuais)
    for (const quest of apiQuests) {
      const key = `api-quest:${quest.id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const primaryRew = quest.rewards?.[0]
      cards.push({
        id: key,
        canonicalId: primaryRew?.gameItemId ?? quest.id,
        iconKey: primaryRew?.icon ?? null,
        entityAssetKind: primaryRew?.gameItemId ? 'item' : 'quest',
        kind: 'Quest',
        roleBadge: quest.minLevel ? `Nv. ${quest.minLevel}+` : 'Livre',
        title: quest.nameEn,
        subtitle: `${quest.startingNpc ? `NPC: ${quest.startingNpc}` : quest.familyLabelPt}${quest.startingLocation ? ` · ${quest.startingLocation}` : ''}${quest.rewardSummaryText ? ` · Recompensa: ${quest.rewardSummaryText}` : ''}`,
        route: buildRoute('quests', String(quest.id)),
        secondaryRoute: '/map',
        secondaryLabel: 'Abrir Mapa',
        provenance: `Crônica: Interlude C6 · Quest ${quest.repeatable ? 'Repetível' : 'Única'} · Base consolidada KAOS Atlas · Ref. ${quest.id}`,
      })
    }

    // 5. Resultados locais (Sets, Recipes Crafter, Mecânicas, Classes, Localizações)
    for (const hit of answer.hits) {
      const normTitle = hit.title.toLowerCase()
      if ((hit.kind === 'Item' || hit.kind === 'Recipe') && apiItems.some((i) => i.name.toLowerCase() === normTitle)) continue
      if (hit.kind === 'Monstro' && apiMonsters.some((m) => m.name.toLowerCase() === normTitle)) continue
      if (hit.kind === 'Skill' && apiSkills.some((s) => s.name.toLowerCase() === normTitle)) continue
      if (hit.kind === 'Quest' && apiQuests.some((q) => q.nameEn.toLowerCase() === normTitle)) continue
      const key = `local:${hit.id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const assetKind: UnifiedSearchCard['entityAssetKind'] =
        hit.kind === 'Monstro'
          ? 'monster'
          : hit.kind === 'Skill'
            ? 'skill'
            : hit.kind === 'Armor Set' || hit.kind === 'Peça de Set'
              ? 'armor-piece'
              : hit.kind === 'Recipe'
                ? 'recipe'
                : 'item'
      const numMatch = hit.id.match(/(\d+)/)
      cards.push({
        id: key,
        canonicalId: numMatch ? numMatch[1] : hit.title,
        entityAssetKind: assetKind,
        kind: hit.kind,
        grade: hit.grade ?? undefined,
        title: hit.title,
        subtitle: hit.subtitle,
        route: hit.route,
        secondaryRoute:
          hit.actionRoute ??
          (hit.kind === 'Recipe'
            ? buildRoute('workshop', numMatch ? numMatch[1] : hit.title)
            : hit.kind === 'Monstro'
              ? '/map'
              : hit.kind === 'Armor Set'
                ? '/simulator'
                : undefined),
        secondaryLabel:
          hit.actionLabel ??
          (hit.kind === 'Recipe'
            ? 'Planejar Craft'
            : hit.kind === 'Monstro'
              ? 'Ver no Mapa'
              : hit.kind === 'Armor Set'
                ? 'Simular Build'
                : undefined),
        graphRoute: ['Recipe', 'Monstro', 'Armor Set', 'Quest', 'Item'].includes(hit.kind) ? '/graph' : undefined,
        privateFlag: hit.privacy === 'private',
        provenance: `Registro verificado Interlude C6`,
      })
    }

    return kindFilter ? cards.filter((c) => c.kind === kindFilter) : cards
  }, [apiItems, apiMonsters, apiSkills, apiQuests, answer.hits, kindFilter])

  const runQuery = (text: string) => {
    setQuery(text)
    persistContext(text, kindFilter)
    if (text.trim().length >= 2) {
      setHistory(recordSearchHistory(text))
    }
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">PESQUISA UNIFICADA · INTERLUDE C6</span>
          <h2>Pesquisa Inteligente Interlude C6</h2>
          <p>
            Encontre itens, receitas, monstros, drops, spoils, skills, quests e Armor Sets por nome, sinônimo ou ID — com resultados unificados e ações diretas.
          </p>
        </div>
        <div className="discord-auth-box">
          <label className="kaos-field checkbox-inline" style={{ paddingBlockStart: 2 }}>
            <input
              type="checkbox"
              checked={includePrivate}
              onChange={(e) => setIncludePrivate(e.target.checked)}
            />
            <span>Incluir meus objetivos privados e dados da CP</span>
          </label>
        </div>
      </section>

      <section className="l2-window-box">
        <form
          className="portal-global-search"
          style={{ maxInlineSize: '100%' }}
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            runQuery(query)
          }}
        >
          <label className="sr-only" htmlFor="smart-search-input">Pesquisar em todo o KAOS WIKI</label>
          <svg className="search-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <input
            id="smart-search-input"
            type="search"
            placeholder="Ex: Imperial, Tallum, Dark Crystal, Soulshot, Cokes, Acumen, Zaken, Barakiel, Noblesse, 6373…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              persistContext(e.target.value, kindFilter)
            }}
            onKeyDown={(e) => {
              if (unifiedResults.length === 0) return
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((idx) => (idx + 1) % unifiedResults.length)
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((idx) => (idx <= 0 ? unifiedResults.length - 1 : idx - 1))
              } else if (e.key === 'Enter' && activeIndex >= 0 && unifiedResults[activeIndex]) {
                e.preventDefault()
                onNavigate(unifiedResults[activeIndex].route)
              }
            }}
          />
          <button type="submit" className="detail-action">Pesquisar</button>
          {query && (
            <button
              type="button"
              className="btn-clear"
              onClick={() => {
                setQuery('')
                persistContext('', kindFilter)
              }}
            >
              Limpar
            </button>
          )}
        </form>

        <div className="search-chips-row" aria-label="Consultas rápidas">
          <span className="window-note">Exemplos:</span>
          {REFERENCE_QUERIES.map((sample) => (
            <button key={sample} type="button" className="pill" onClick={() => runQuery(sample)}>
              {sample}
            </button>
          ))}
        </div>

        {history.length > 0 && (
          <div className="search-chips-row" aria-label="Histórico recente">
            <span className="window-note">Recentes:</span>
            {history.slice(0, 6).map((item) => (
              <button key={item} type="button" className="pill" onClick={() => runQuery(item)}>
                {item}
              </button>
            ))}
          </div>
        )}

        {suggestions.length > 0 && query.trim().length >= 2 && (
          <div className="search-autocomplete-bar" aria-label="Sugestões instantâneas">
            <span className="window-note">Acesso direto:</span>
            {suggestions.slice(0, 6).map((sug) => (
              <button
                key={`sug-${sug.id}`}
                type="button"
                className="context-chip"
                onClick={() => onNavigate(sug.route)}
              >
                {sug.title} ({sug.kind})
              </button>
            ))}
          </div>
        )}
      </section>

      {query.trim().length > 0 && (
        <section className="l2-window-box" aria-live="polite">
          <div className="window-head-row">
            <div>
              <h3>
                {loadingApi ? 'Consultando database C6…' : `${unifiedResults.length} resultado(s) para "${query.trim()}"`}
              </h3>
              {answer.didYouMean && (
                <p className="window-note">Você quis dizer: <strong>{answer.didYouMean}</strong></p>
              )}
            </div>
            <div className="filter-pills" role="group" aria-label="Filtrar resultados por categoria">
              {KIND_FILTERS.map((k) => (
                <button
                  key={k || 'all'}
                  type="button"
                  className={`pill ${kindFilter === k ? 'is-active' : ''}`}
                  onClick={() => {
                    setKindFilter(k)
                    persistContext(query, k)
                  }}
                >
                  {k || 'Todos'}
                </button>
              ))}
            </div>
          </div>

          {unifiedResults.length === 0 && !loadingApi ? (
            <p className="window-note" style={{ marginTop: 10 }}>
              Nenhum registro encontrado para os filtros atuais. Tente remover o filtro de categoria ou pesquisar por nome em inglês/ID.
            </p>
          ) : (
            <div className="search-unified-grid">
              {unifiedResults.map((card, idx) => (
                <article
                  key={card.id}
                  className={`search-unified-card search-hit ${activeIndex === idx ? 'is-kb-active' : ''}`}
                >
                  <div className="search-card-top">
                    <ItemIcon
                      entityKind={card.entityAssetKind}
                      canonicalId={card.canonicalId}
                      iconKey={card.iconKey}
                      name={card.title}
                      size={36}
                    />
                    <div className="search-card-copy">
                      <div className="sets-compact-badges">
                        <span className="hit-kind">{card.kind}</span>
                        {card.roleBadge && <span className="set-type-tag">{card.roleBadge}</span>}
                        {card.grade && <GradeBadge grade={card.grade} compact />}
                        {card.privateFlag && <span className="set-sealed-tag">Privado</span>}
                      </div>
                      <strong>{card.title}</strong>
                      <small>{card.subtitle}</small>
                    </div>
                  </div>

                  <div className="contextual-action-bar">
                    <button type="button" className="pill is-active" onClick={() => onNavigate(card.route)}>
                      Abrir
                    </button>
                    {card.secondaryRoute && card.secondaryLabel && (
                      <button type="button" className="pill" onClick={() => onNavigate(card.secondaryRoute!)}>
                        {card.secondaryLabel}
                      </button>
                    )}
                    {card.graphRoute && (
                      <button type="button" className="pill" onClick={() => onNavigate(card.graphRoute!)}>
                        Grafo
                      </button>
                    )}
                  </div>

                  <details className="search-card-prov">
                    <summary>Proveniência</summary>
                    <small>{card.provenance}</small>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
