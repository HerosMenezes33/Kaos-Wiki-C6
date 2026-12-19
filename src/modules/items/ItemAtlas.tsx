import { useEffect, useMemo, useState } from 'react'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import {
  classifyItemRolePt,
  fetchApiItemDetail,
  fetchApiItems,
  type ApiItemDetail,
  type ApiItemRow,
} from '../../lib/kaosApiClient'
import { buildRoute } from '../../lib/router'
import { allItems, getItemDetail, getRecipeIngredients } from '../../services/platformData'

interface ItemAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

const PAGE_SIZE_LIST = 18
const PAGE_SIZE_GRID = 24

const API_TYPE_OPTIONS = [
  { id: '', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'armor', label: 'Armaduras & Joias' },
  { id: 'etcitem', label: 'Materiais / Recipes / Shots' },
]

const GRADE_OPTIONS = ['', 'NG', 'D', 'C', 'B', 'A', 'S']

export function ItemAtlas({ selectedSlug, onNavigate }: ItemAtlasProps) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [gradeFilter, setGradeFilter] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [page, setPage] = useState(1)

  // Live API (9.206 itens canônicos Interlude C6) + fallback automático offline
  const [apiItems, setApiItems] = useState<ApiItemRow[] | null>(null)
  const [apiTotal, setApiTotal] = useState<number>(0)
  const [apiOffline, setApiOffline] = useState(false)
  const [selectedApiId, setSelectedApiId] = useState<number | null>(null)
  const [apiDetail, setApiDetail] = useState<ApiItemDetail | null>(null)
  const [deepLinkDetail, setDeepLinkDetail] = useState<ApiItemDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false)

  useEffect(() => {
    setSelectedApiId(null)
    if (!selectedSlug) {
      setDeepLinkDetail(null)
      setDeepLinkNotFound(false)
      return
    }
    const ctrl = new AbortController()
    setDetailLoading(true)
    setDeepLinkNotFound(false)
    fetchApiItemDetail(selectedSlug, ctrl.signal).then((d) => {
      if (ctrl.signal.aborted) return
      setDetailLoading(false)
      if (d?.item) {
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

  const pageSize = viewMode === 'grid' ? PAGE_SIZE_GRID : PAGE_SIZE_LIST

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      const res = await fetchApiItems(
        {
          q: query.trim() || undefined,
          type: typeFilter || undefined,
          grade: gradeFilter === 'NG' ? 'NONE' : gradeFilter || undefined,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
        ctrl.signal,
      )
      if (!ctrl.signal.aborted) {
        if (res) {
          setApiItems(res.items)
          setApiTotal(res.total)
          setApiOffline(false)
        } else {
          setApiItems(null)
          setApiOffline(true)
        }
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query, typeFilter, gradeFilter, page, pageSize])

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return allItems.filter((item) => {
      if (gradeFilter && (item.grade ?? 'NG') !== gradeFilter) return false
      if (q) {
        const hay = `${item.name} ${item.gameId ?? ''} ${item.grade ?? ''} ${item.type}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [query, gradeFilter])

  const usingApi = apiItems !== null
  const totalCount = usingApi ? apiTotal : filteredLocal.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const safePage = Math.min(page, totalPages)

  const pageEntries = useMemo(() => {
    if (usingApi && apiItems) {
      return apiItems.map((it) => ({
        key: `api-${it.id}`,
        id: it.id,
        slug: it.slug || String(it.id),
        name: it.name,
        grade: it.grade && it.grade !== 'NONE' ? it.grade : undefined,
        role: classifyItemRolePt(it),
        iconKey: it.icon_name,
        isApi: true,
      }))
    }
    return filteredLocal.slice((safePage - 1) * pageSize, safePage * pageSize).map((it) => ({
      key: it.id,
      id: it.gameId ?? 0,
      slug: it.slug,
      name: it.name,
      grade: it.grade,
      role: it.type,
      iconKey: it.icon,
      isApi: false,
    }))
  }, [usingApi, apiItems, filteredLocal, safePage, pageSize])

  const deepLinkEntry = useMemo(() => {
    if (!deepLinkDetail?.item) return undefined
    const it = deepLinkDetail.item
    return {
      key: `api-${it.id}`,
      id: it.id,
      slug: it.slug || String(it.id),
      name: it.name,
      grade: it.grade && it.grade !== 'NONE' ? it.grade : undefined,
      role: classifyItemRolePt(it),
      iconKey: it.icon_name,
      isApi: true,
    }
  }, [deepLinkDetail])

  const activeEntry =
    (selectedApiId ? pageEntries.find((e) => e.id === selectedApiId) : undefined) ??
    (selectedSlug && selectedApiId === null ? deepLinkEntry : undefined) ??
    (selectedSlug ? pageEntries.find((e) => e.slug === selectedSlug || String(e.id) === selectedSlug) : undefined) ??
    pageEntries[0]

  useEffect(() => {
    if (!activeEntry || !activeEntry.id) {
      setApiDetail(null)
      return
    }
    if (deepLinkDetail?.item?.id === activeEntry.id) {
      setApiDetail(deepLinkDetail)
      return
    }
    const ctrl = new AbortController()
    setDetailLoading(true)
    fetchApiItemDetail(activeEntry.id, ctrl.signal).then((d) => {
      if (!ctrl.signal.aborted) {
        setApiDetail(d)
        setDetailLoading(false)
      }
    })
    return () => ctrl.abort()
  }, [activeEntry?.id, deepLinkDetail])

  const matchedLocalItem = useMemo(() => {
    if (!activeEntry) return null
    return (
      allItems.find((i) => (activeEntry.id > 0 && i.gameId === activeEntry.id) || i.name.toLowerCase() === activeEntry.name.toLowerCase()) ??
      (!usingApi && selectedSlug ? allItems.find((i) => i.slug === selectedSlug) ?? null : null)
    )
  }, [activeEntry, usingApi, selectedSlug])

  const localDetail = useMemo(
    () =>
      matchedLocalItem
        ? getItemDetail(matchedLocalItem)
        : { origins: [], usedInRecipes: [], rewardInQuests: [], recipe: null },
    [matchedLocalItem],
  )
  const localIngredients = localDetail.recipe ? getRecipeIngredients(localDetail.recipe.key) : []

  return (
    <div className="module-shell" id="catalogo">
      <KaosContentContainer data-testid="items-global-container">
        <KaosContentSection>
      <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="search-field">
          <svg className="search-icon" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <label className="sr-only" htmlFor="item-search">Buscar item ou ID</label>
          <input
            id="item-search"
            type="search"
            placeholder="Buscar nos 9.206 itens por nome ou ID (ex.: Soulshot B, Draconic, 6373)…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }}
          />
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar itens por categoria">
          {API_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              className={`pill ${typeFilter === opt.id ? 'is-active' : ''}`}
              aria-pressed={typeFilter === opt.id}
              onClick={() => { setTypeFilter(opt.id); setPage(1) }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar itens por Grade">
          {GRADE_OPTIONS.map((g) => (
            <button
              key={g || 'all-g'}
              type="button"
              className={`pill ${gradeFilter === g ? 'is-active' : ''}`}
              onClick={() => { setGradeFilter(g); setPage(1) }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              {g ? <GradeBadge grade={g} compact /> : 'Grade'}
            </button>
          ))}
        </div>

        <div className="filter-pills" role="group" aria-label="Modo de visualização">
          <button type="button" className={`pill ${viewMode === 'grid' ? 'is-active' : ''}`} onClick={() => { setViewMode('grid'); setPage(1) }}>
            Inventário Visual
          </button>
          <button type="button" className={`pill ${viewMode === 'list' ? 'is-active' : ''}`} onClick={() => { setViewMode('list'); setPage(1) }}>
            Lista
          </button>
        </div>

        <button
          type="button"
          className="btn-clear"
          disabled={!query && !typeFilter && !gradeFilter}
          onClick={() => { setQuery(''); setTypeFilter(''); setGradeFilter(''); setPage(1) }}
        >
          Limpar
        </button>
        <span className="toolbar-count" aria-live="polite">
          {totalCount.toLocaleString('pt-BR')} itens
        </span>
      </form>

      <div className="module-workspace">
        <section className="module-list-pane" aria-label="Catálogo de itens Interlude">
          <header className="pane-header">
            <div>
              <span className="eyebrow">
                ITEM ATLAS · INTERLUDE C6 {apiOffline ? '· MODO OFFLINE (BASE LOCAL)' : ''}
              </span>
              <h2>Itens Verificados</h2>
            </div>
            <div className="pager" aria-label="Paginação de itens">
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

          {pageEntries.length === 0 ? (
            <p className="section-empty">Nenhum item encontrado para os filtros atuais.</p>
          ) : viewMode === 'grid' ? (
            <div className="kaos-visual-inv-grid" role="listbox" aria-label="Inventário visual de itens">
              {pageEntries.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={activeEntry?.key === item.key}
                  className={`kaos-inv-cell ${activeEntry?.key === item.key ? 'is-selected' : ''}`}
                  title={`${item.name}${item.grade ? ` (Grade ${item.grade})` : ''} · ${item.role}`}
                  onClick={() => setSelectedApiId(item.id || null)}
                >
                  <ItemIcon
                    entityKind="item"
                    canonicalId={item.id || item.slug}
                    iconKey={item.iconKey}
                    name={item.name}
                    size={36}
                  />
                  <span className="inv-cell-name">{item.name}</span>
                  <div className="inv-cell-foot">
                    {item.grade && <GradeBadge grade={item.grade} compact />}
                    <span className="inv-cell-type">{item.role}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <ul className="entity-list">
              {pageEntries.map((item) => (
                <li key={item.key} className={`entity-row ${activeEntry?.key === item.key ? 'active' : ''}`}>
                  <button
                    type="button"
                    className="entity-select"
                    aria-current={activeEntry?.key === item.key ? 'true' : undefined}
                    onClick={() => setSelectedApiId(item.id || null)}
                  >
                    <ItemIcon
                      entityKind="item"
                      canonicalId={item.id || item.slug}
                      iconKey={item.iconKey}
                      name={item.name}
                      size={28}
                    />
                    <span className="copy">
                      <span className="name">{item.name}</span>
                      <span className="mob">{item.role}{item.grade ? ` · Grade ${item.grade}` : ''}</span>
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
              <strong>Item não localizado na API C6:</strong> o identificador <code>{selectedSlug}</code> não corresponde a nenhum registro oficial Interlude C6. Exibindo o catálogo padrão.
            </div>
          )}
          {activeEntry && (
            <>
              {(() => {
                const primaryApiRecipe = apiDetail?.recipes?.[0] ?? null
                const isRecipeItem = Boolean(primaryApiRecipe)
                const graphTarget = primaryApiRecipe
                  ? `/graph/recipe:${primaryApiRecipe.recipe_item_id}`
                  : `/graph/item:${activeEntry.id || activeEntry.slug}`
                const workshopTarget = primaryApiRecipe
                  ? `/workshop/${primaryApiRecipe.recipe_item_id}`
                  : '/workshop'
                return (
                  <header className="detail-topbar">
                    <div className="recipe-compact">
                      <div className="recipe-slot">
                        <ItemIcon
                          entityKind={isRecipeItem ? 'recipe' : 'item'}
                          canonicalId={activeEntry.id || activeEntry.slug}
                          iconKey={activeEntry.iconKey}
                          name={activeEntry.name}
                          size={36}
                        />
                      </div>
                      <div className="recipe-heading">
                        <div className="recipe-meta-row">
                          <span className="eyebrow">{activeEntry.role.toUpperCase()}</span>
                          {activeEntry.grade && <GradeBadge grade={activeEntry.grade} compact />}
                          {detailLoading && <span className="mini-tag gold">Carregando…</span>}
                        </div>
                        <h2>{activeEntry.name}</h2>
                      </div>
                    </div>
                    <div className="chip-cloud inline-chips">
                      {primaryApiRecipe && (
                        <button type="button" className="detail-action" onClick={() => onNavigate(workshopTarget)}>
                          Planejar Craft
                        </button>
                      )}
                      {localDetail.recipe && (
                        <button type="button" className="link-chip" onClick={() => onNavigate(buildRoute('recipes', localDetail.recipe!.key))}>
                          Ver Recipe ({localDetail.recipe.method})
                        </button>
                      )}
                      {localDetail.recipe && localIngredients.length > 0 && !primaryApiRecipe && (
                        <button type="button" className="link-chip" onClick={() => onNavigate(buildRoute('craft', localDetail.recipe!.key))}>
                          Calcular Craft
                        </button>
                      )}
                      {!primaryApiRecipe && (
                        <button type="button" className="link-chip" onClick={() => onNavigate('/workshop')}>
                          Craft Workshop
                        </button>
                      )}
                      <button type="button" className="link-chip" onClick={() => onNavigate(graphTarget)}>
                        Grafo
                      </button>
                      <button type="button" className="link-chip" onClick={() => onNavigate('/farm')}>
                        Smart Farm
                      </button>
                    </div>
                  </header>
                )
              })()}

              {apiDetail?.item && (
                <dl className="meta-grid">
                  <div><dt>P.Atk / M.Atk</dt><dd>{apiDetail.item.p_atk ?? '—'} / {apiDetail.item.m_atk ?? '—'}</dd></div>
                  <div><dt>P.Def / M.Def</dt><dd>{apiDetail.item.p_def ?? '—'} / {apiDetail.item.m_def ?? '—'}</dd></div>
                  <div><dt>Peso</dt><dd>{apiDetail.item.weight ?? '—'}</dd></div>
                  <div><dt>Preço Loja Ref.</dt><dd>{apiDetail.item.price ? `${apiDetail.item.price.toLocaleString('pt-BR')} a` : '—'}</dd></div>
                </dl>
              )}

              {apiDetail?.recipes && apiDetail.recipes.length > 0 && (
                <section className="subpanel" aria-labelledby="item-recipe-spec-h" style={{ marginBottom: 10 }}>
                  <header>
                    <h3 id="item-recipe-spec-h">Ficha de Craft & Ingredientes (Interlude C6)</h3>
                    <span>{(apiDetail.recipes[0].ingredients ?? []).length} ingredientes · {apiDetail.recipes[0].success_rate}%</span>
                  </header>
                  {apiDetail.recipes.map((rec) => {
                    const ings = rec.ingredients ?? []
                    return (
                      <div key={rec.id} style={{ padding: '8px 10px' }}>
                        <div className="recipe-meta-row" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                          <span className="mini-tag gold">Recipe ID #{rec.id}</span>
                          <span className="level-pill">Chance {rec.success_rate}%</span>
                          {rec.craft_level !== undefined && <span className="level-pill">Craft Lv.{rec.craft_level}</span>}
                          {rec.mp_consume !== undefined && <span className="level-pill">MP {rec.mp_consume}</span>}
                          <span>
                            Produto:{' '}
                            <button type="button" className="inline-link" onClick={() => onNavigate(`/items/${rec.product_item_id}`)}>
                              <strong>{rec.product_name}</strong> (#{rec.product_item_id}) ×{rec.product_count ?? 1}
                            </button>
                          </span>
                        </div>
                        {ings.length > 0 ? (
                          <ul className="compact-links-list">
                            {ings.map((ing) => (
                              <li key={`${rec.id}-ing-${ing.itemId}`}>
                                <button
                                  type="button"
                                  className="inline-link"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                  onClick={() => onNavigate(`/items/${ing.itemId}`)}
                                >
                                  <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.icon_file ?? ing.icon_name} name={ing.name} size={22} />
                                  {ing.name}
                                </button>
                                <strong className="loot-chance">×{ing.count}</strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="loot-empty">Lista de ingredientes não registrada para esta receita.</p>
                        )}
                        <div className="chip-cloud inline-chips" style={{ marginTop: 8 }}>
                          <button type="button" className="detail-action" onClick={() => onNavigate(`/workshop/${rec.recipe_item_id}`)}>
                            Planejar Craft completo →
                          </button>
                          <button type="button" className="link-chip" onClick={() => onNavigate(`/graph/recipe:${rec.recipe_item_id}`)}>
                            Explorar dependências no Grafo →
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </section>
              )}

              <div className="quest-columns">
                <section className="subpanel" aria-labelledby="item-origins-h">
                  <header>
                    <h3 id="item-origins-h">Monstros que fornecem (Drop / Spoil)</h3>
                    <span>{apiDetail ? apiDetail.droppedBy.length + apiDetail.spoiledBy.length : localDetail.origins.length}</span>
                  </header>
                  {apiDetail ? (
                    apiDetail.spoiledBy.length > 0 || apiDetail.droppedBy.length > 0 ? (
                      <ul className="compact-links-list scrollable-list" tabIndex={0}>
                        {apiDetail.spoiledBy.slice(0, 20).map((o, idx) => (
                          <li key={`sp-${o.npc_id}-${idx}`}>
                            <button type="button" className="inline-link" onClick={() => onNavigate(`/monsters/${o.npc_id}`)}>
                              {o.npc_name}
                            </button>
                            <span className="entity-badges">
                              <span className="mini-tag spoil">Spoil</span>
                              <strong className="loot-chance">{o.chance_pct}%</strong>
                            </span>
                          </li>
                        ))}
                        {apiDetail.droppedBy.slice(0, 20).map((o, idx) => (
                          <li key={`dr-${o.npc_id}-${idx}`}>
                            <button type="button" className="inline-link" onClick={() => onNavigate(`/monsters/${o.npc_id}`)}>
                              {o.npc_name}
                            </button>
                            <span className="entity-badges">
                              <span className="mini-tag drop">Drop</span>
                              <strong className="loot-chance">{o.chance_pct}%</strong>
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="loot-empty">Nenhum drop ou spoil direto registrado para este item.</p>
                    )
                  ) : localDetail.origins.length > 0 ? (
                    <ul className="compact-links-list scrollable-list" tabIndex={0}>
                      {localDetail.origins.map((origin, idx) => (
                        <li key={`${origin.monsterId}-${origin.method}-${idx}`}>
                          <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('monsters', origin.monsterSlug))}>
                            {origin.monsterName} (Nv. {origin.monsterLevel})
                          </button>
                          <span className="entity-badges">
                            <span className={`mini-tag ${origin.method === 'Spoil' ? 'spoil' : 'drop'}`}>{origin.method}</span>
                            <strong className="loot-chance">{origin.chance}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="loot-empty">Nenhum drop ou spoil direto registrado para este item.</p>
                  )}
                </section>

                <div className="quest-side-stack">
                  <section className="subpanel" aria-labelledby="item-craft-use-h">
                    <header>
                      <h3 id="item-craft-use-h">Receitas onde é utilizado</h3>
                      <span>{apiDetail?.usedInRecipes ? apiDetail.usedInRecipes.length : localDetail.usedInRecipes.length}</span>
                    </header>
                    {apiDetail?.usedInRecipes && apiDetail.usedInRecipes.length > 0 ? (
                      <ul className="compact-links-list scrollable-list" tabIndex={0}>
                        {apiDetail.usedInRecipes.slice(0, 20).map((r) => (
                          <li key={`use-${r.id}`}>
                            <button type="button" className="inline-link" onClick={() => onNavigate(`/workshop/${r.recipe_item_id}`)}>
                              {r.product_name} ({r.success_rate}%)
                            </button>
                            <strong className="loot-chance">×{r.quantity}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : localDetail.usedInRecipes.length > 0 ? (
                      <ul className="compact-links-list">
                        {localDetail.usedInRecipes.map(({ recipe, quantity }) => (
                          <li key={recipe.key}>
                            <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('craft', recipe.key))}>
                              {recipe.name} (Grade {recipe.grade})
                            </button>
                            <strong className="loot-chance">×{quantity}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="loot-empty">Não é ingrediente direto de outras receitas C6 cadastradas.</p>
                    )}
                  </section>

                  <section className="subpanel" aria-labelledby="item-quests-h">
                    <header><h3 id="item-quests-h">Recompensa em Quests</h3><span>{localDetail.rewardInQuests.length}</span></header>
                    {localDetail.rewardInQuests.length ? (
                      <ul className="compact-links-list">
                        {localDetail.rewardInQuests.slice(0, 8).map((q) => (
                          <li key={q.id}>
                            <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('quests', q.slug))}>
                              {q.nameEn}
                            </button>
                            <span className="mini-tag gold">{q.minLevel ? `Nv.${q.minLevel}` : 'Livre'}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="loot-empty">Nenhuma quest vinculada como recompensa.</p>}
                  </section>

                  <section className="subpanel" aria-labelledby="item-provenance-h">
                    <header><h3 id="item-provenance-h">Referência do Item</h3><span>Interlude C6</span></header>
                    <p className="window-note" style={{ padding: '6px 10px', margin: 0 }}>
                      Crônica <strong>Lineage II Interlude C6</strong> · Ref. canônica {activeEntry.id || activeEntry.slug}
                      {apiDetail?.provenance ? ' · Base consolidada KAOS Atlas.' : ' · Modo offline local.'}
                    </p>
                  </section>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
