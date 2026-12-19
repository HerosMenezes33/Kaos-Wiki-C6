import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ContextualMapModal } from '../ContextualMapModal'
import { ShareTriggerButton } from '../ShareTriggerButton'
import { GradeBadge, ItemIcon, QuestTypeIcon } from '../visual/KaosVisualKit'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'

export interface RecipeDetailPayload {
  ok: boolean
  recipe: {
    id: number
    recipeItemId: number
    recipeName: string
    iconFile: string | null
    productItemId: number
    productName: string
    productGrade: string
    productIconName: string | null
    productCount: number
    successRate: number
    craftLevel: number
    mpConsume: number
    isDwarven: boolean
  }
  ingredients: Array<{
    itemId: number
    name: string
    count: number
    iconName: string | null
    grade: string
  }>
  acquisition: {
    droppedBy: Array<{
      npcId: number
      npcName: string
      level: number | null
      isRaidBoss: boolean
      minCount: number
      maxCount: number
      chancePct: number
    }>
    spoiledBy: Array<{
      npcId: number
      npcName: string
      level: number | null
      minCount: number
      maxCount: number
      chancePct: number
    }>
    quests: Array<{ id: number; slug: string; name: string; level: number | null }>
    soldByNpcs: Array<{ npcId: number; name: string; title: string | null }>
    trades: Array<{ multisellId: number; label: string; location: string; primaryNpcName: string }>
  }
  productAcquisition: {
    dropCount: number
    spoilCount: number
    shopCount: number
    tradeCount: number
  }
}

interface RecipeModalContextValue {
  openRecipe: (recipeItemId: number) => void
  closeRecipe: () => void
}

const RecipeModalContext = createContext<RecipeModalContextValue>({
  openRecipe: () => {},
  closeRecipe: () => {},
})

export function useRecipeModal(): RecipeModalContextValue {
  return useContext(RecipeModalContext)
}

export interface RecipeDetailModalProps {
  recipeItemId: number | null
  onClose: () => void
  onNavigate: (to: string) => void
  onOpenItem?: (itemId: number) => void
  onOpenNpc?: (npcId: number) => void
}

export function RecipeDetailModal({
  recipeItemId,
  onClose,
  onNavigate,
  onOpenItem,
  onOpenNpc,
}: RecipeDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { pushToast } = useToast()
  const [data, setData] = useState<RecipeDetailPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mapTarget, setMapTarget] = useState<{ title: string; subtitle: string; entitySlug: string } | null>(null)

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (recipeItemId != null) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [recipeItemId])

  useEffect(() => {
    if (recipeItemId == null) {
      setData(null)
      setError(null)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    fetch(`/api/v1/interlude/encyclopedia/recipe/${encodeURIComponent(String(recipeItemId))}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Receita #${recipeItemId} indisponível (${r.status}).`)
        return (await r.json()) as RecipeDetailPayload
      })
      .then((payload) => {
        if (!ctrl.signal.aborted) {
          setData(payload)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Falha ao carregar receita.')
          setLoading(false)
        }
      })
    return () => ctrl.abort()
  }, [recipeItemId])

  const go = (route: string) => {
    onClose()
    onNavigate(route)
  }

  const addToCraftQueue = () => {
    if (!data) return
    try {
      const key = 'kaos-atlas:craft-plan-queue:v1'
      const prev = JSON.parse(window.localStorage.getItem(key) || '[]')
      if (Array.isArray(prev) && !prev.some((x: { recipeItemId?: number }) => x.recipeItemId === data.recipe.recipeItemId)) {
        prev.push({
          recipeItemId: data.recipe.recipeItemId,
          recipeName: data.recipe.recipeName,
          addedAt: new Date().toISOString(),
        })
        window.localStorage.setItem(key, JSON.stringify(prev))
      }
    } catch {
      // ignore storage errors
    }
    pushToast(`${data.recipe.recipeName} adicionado ao planejamento de fabricação.`, { tone: 'success' })
  }

  if (recipeItemId == null) {
    return <dialog ref={dialogRef} className="kaos-recipe-dialog" aria-hidden="true" />
  }

  const rec = data?.recipe
  const acq = data?.acquisition
  const hasAnyRecipeAcq = Boolean(
    acq && (acq.droppedBy.length > 0 || acq.spoiledBy.length > 0 || acq.quests.length > 0 || acq.soldByNpcs.length > 0 || acq.trades.length > 0),
  )

  return (
    <>
      <dialog
        ref={dialogRef}
        className="kaos-recipe-dialog kaos-unified-recipe-modal"
        aria-labelledby="kaos-unified-recipe-title"
        onCancel={(e) => {
          e.preventDefault()
          onClose()
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) onClose()
        }}
      >
        {loading && (
          <div className="kaos-recipe-dialog-loading" role="status">
            Carregando ficha oficial do Recipe C6...
          </div>
        )}

        {!loading && error && (
          <div className="kaos-recipe-dialog-head">
            <div>
              <h2 id="kaos-unified-recipe-title">Recipe #{recipeItemId}</h2>
              <p className="kaos-recipe-meta-sub">{error}</p>
            </div>
            <button type="button" className="kaos-footer-action" onClick={onClose}>
              Fechar
            </button>
          </div>
        )}

        {!loading && rec && acq && (
          <>
            <div className="kaos-recipe-dialog-head">
              <div className="kaos-recipe-dialog-titlewrap">
                <ItemIcon
                  entityKind="recipe"
                  canonicalId={rec.recipeItemId}
                  iconKey={rec.iconFile}
                  name={rec.recipeName}
                  size={40}
                />
                <div>
                  <div className="kaos-setcard-meta">
                    <GradeBadge grade={rec.productGrade} compact />
                    <span className={`kaos-recipe-chance-pill ${rec.successRate === 100 ? 'is-100' : 'is-prob'}`}>
                      Fabricação {rec.successRate}%
                    </span>
                    <span className="kaos-recipe-meta-sub">
                      Craft Lv.{rec.craftLevel} · MP {rec.mpConsume} · {rec.isDwarven ? 'Dwarven Craft' : 'Common Craft'}
                    </span>
                  </div>
                  <h2 id="kaos-unified-recipe-title">{rec.recipeName}</h2>
                  <p className="kaos-recipe-meta-sub">
                    Item produzido:{' '}
                    <button
                      type="button"
                      className="kaos-inline-entity-btn"
                      onClick={() => {
                        if (onOpenItem) {
                          onClose()
                          onOpenItem(rec.productItemId)
                        } else {
                          go(buildRoute('items', String(rec.productItemId)))
                        }
                      }}
                    >
                      <ItemIcon
                        entityKind="item"
                        canonicalId={rec.productItemId}
                        iconKey={rec.productIconName}
                        name={rec.productName}
                        size={20}
                        decorative
                      />
                      <strong>
                        {rec.productCount > 1 ? `${rec.productCount}× ` : ''}
                        {rec.productName}
                      </strong>
                    </button>
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShareTriggerButton
                  compact
                  context={{
                    entityType: 'recipe',
                    entityId: String(rec.recipeItemId),
                    title: rec.recipeName,
                    description: `${rec.recipeName} (${rec.successRate}%) · Craft Lv.${rec.craftLevel} · ${data.ingredients.length} materiais Interlude C6`,
                    canonicalPath: `/items/${rec.recipeItemId}`,
                    grade: rec.productGrade || undefined,
                    iconPath: rec.iconFile ? `/api/assets/icon/${rec.iconFile}` : undefined,
                    highlights: [
                      `Chance: ${rec.successRate}%`,
                      `Craft Lv: ${rec.craftLevel}`,
                      `MP: ${rec.mpConsume}`,
                      `Produto: ${rec.productName}`,
                    ],
                    tableRows: data.ingredients.map((ing) => ({
                      Material: ing.name,
                      Quantidade: ing.count,
                    })),
                  }}
                />
                <button type="button" className="kaos-footer-action" onClick={onClose} aria-label="Fechar pop-up do Recipe">
                  Fechar
                </button>
              </div>
            </div>

            {rec.successRate < 100 && (
              <p className="kaos-recipe-prob-note">
                Chance de fabricação: <strong>{rec.successRate}%</strong> por tentativa (distinta da chance de Drop ou Spoil do Recipe abaixo).
              </p>
            )}

            <div className="kaos-recipe-dialog-section">
              <h3>Materiais necessários ({data.ingredients.length})</h3>
              <ul className="kaos-recipe-mat-list">
                {data.ingredients.map((ing) => (
                  <li key={ing.itemId}>
                    <button
                      type="button"
                      className="kaos-inline-entity-btn"
                      onClick={() => {
                        if (onOpenItem) {
                          onClose()
                          onOpenItem(ing.itemId)
                        } else {
                          go(buildRoute('items', String(ing.itemId)))
                        }
                      }}
                    >
                      <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconName} name={ing.name} size={22} decorative />
                      <span>{ing.name}</span>
                    </button>
                    <strong>×{ing.count.toLocaleString('pt-BR')}</strong>
                  </li>
                ))}
              </ul>
            </div>

            <div className="kaos-recipe-dialog-section">
              <h3>Obtenção do Recipe (Interlude C6 verificado)</h3>
              {!hasAnyRecipeAcq ? (
                <p className="kaos-recipe-meta-sub">
                  Nenhuma fonte direta de Drop, Spoil, Quest ou Comércio registrada para este Recipe na base C6.
                </p>
              ) : (
                <div className="kaos-recipe-acq-grid">
                  {acq.spoiledBy.length > 0 && (
                    <div>
                      <h4>Spoil do Recipe ({acq.spoiledBy.length})</h4>
                      <ul className="kaos-recipe-drop-list">
                        {acq.spoiledBy.slice(0, 6).map((ds, i) => (
                          <li key={`spoil:${ds.npcId}:${i}`}>
                            <button
                              type="button"
                              className="kaos-inline-entity-btn"
                              onClick={() => {
                                if (onOpenNpc) {
                                  onClose()
                                  onOpenNpc(ds.npcId)
                                } else {
                                  go(buildRoute('monsters', String(ds.npcId)))
                                }
                              }}
                            >
                              {ds.npcName} {ds.level ? `(Lv.${ds.level})` : ''}
                            </button>
                            <span className="kaos-recipe-drop-meta">
                              <span className="kaos-acq-pill is-spoil">Spoil</span>
                              <strong>{ds.chancePct}%</strong>
                              <button
                                type="button"
                                className="kaos-mini-map-btn"
                                title="Ver localização no mapa"
                                onClick={() =>
                                  setMapTarget({
                                    title: ds.npcName,
                                    subtitle: `Spoil de ${rec.recipeName} (${ds.chancePct}%)`,
                                    entitySlug: String(ds.npcId),
                                  })
                                }
                              >
                                Mapa
                              </button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {acq.droppedBy.length > 0 && (
                    <div>
                      <h4>Drop do Recipe ({acq.droppedBy.length})</h4>
                      <ul className="kaos-recipe-drop-list">
                        {acq.droppedBy.slice(0, 6).map((ds, i) => (
                          <li key={`drop:${ds.npcId}:${i}`}>
                            <button
                              type="button"
                              className="kaos-inline-entity-btn"
                              onClick={() => {
                                if (onOpenNpc) {
                                  onClose()
                                  onOpenNpc(ds.npcId)
                                } else {
                                  go(buildRoute('monsters', String(ds.npcId)))
                                }
                              }}
                            >
                              {ds.npcName} {ds.level ? `(Lv.${ds.level})` : ''}
                            </button>
                            <span className="kaos-recipe-drop-meta">
                              <span className="kaos-acq-pill is-drop">{ds.isRaidBoss ? 'Boss Drop' : 'Drop'}</span>
                              <strong>{ds.chancePct}%</strong>
                              <button
                                type="button"
                                className="kaos-mini-map-btn"
                                title="Ver localização no mapa"
                                onClick={() =>
                                  setMapTarget({
                                    title: ds.npcName,
                                    subtitle: `Drop de ${rec.recipeName} (${ds.chancePct}%)`,
                                    entitySlug: String(ds.npcId),
                                  })
                                }
                              >
                                Mapa
                              </button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {acq.quests.length > 0 && (
                    <div>
                      <h4>Quests relacionadas ({acq.quests.length})</h4>
                      <ul className="kaos-recipe-drop-list">
                        {acq.quests.slice(0, 5).map((q) => (
                          <li key={`q:${q.id}`}>
                            <button type="button" className="kaos-inline-entity-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => go(buildRoute('quests', String(q.id)))}>
                              <QuestTypeIcon quest={{ id: q.id, nameEn: q.name }} size={16} decorative />
                              <span>{q.name} {q.level ? `(Lv.${q.level}+)` : ''}</span>
                            </button>
                            <span className="kaos-acq-pill is-quest">Quest</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {acq.soldByNpcs.length > 0 && (
                    <div>
                      <h4>Comércio NPC ({acq.soldByNpcs.length})</h4>
                      <ul className="kaos-recipe-drop-list">
                        {acq.soldByNpcs.slice(0, 5).map((n) => (
                          <li key={`shop:${n.npcId}`}>
                            <button type="button" className="kaos-inline-entity-btn" onClick={() => go(buildRoute('monsters', String(n.npcId)))}>
                              {n.name} {n.title ? `· ${n.title}` : ''}
                            </button>
                            <span className="kaos-acq-pill is-shop">Comércio</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {acq.trades.length > 0 && (
                    <div>
                      <h4>Trocas / Multisell ({acq.trades.length})</h4>
                      <ul className="kaos-recipe-drop-list">
                        {acq.trades.slice(0, 4).map((t) => (
                          <li key={`tr:${t.multisellId}`}>
                            <span>{t.label}</span>
                            <span className="kaos-acq-pill is-trade">{t.primaryNpcName}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {(data.productAcquisition.dropCount > 0 ||
                data.productAcquisition.spoilCount > 0 ||
                data.productAcquisition.shopCount > 0 ||
                data.productAcquisition.tradeCount > 0) && (
                <p className="kaos-recipe-meta-sub" style={{ marginTop: 8 }}>
                  Equipamento pronto (distinto do Recipe):{' '}
                  {[
                    data.productAcquisition.dropCount > 0 ? `Drop (${data.productAcquisition.dropCount})` : null,
                    data.productAcquisition.spoilCount > 0 ? `Spoil (${data.productAcquisition.spoilCount})` : null,
                    data.productAcquisition.shopCount > 0 ? `Comércio (${data.productAcquisition.shopCount})` : null,
                    data.productAcquisition.tradeCount > 0 ? `Trocas (${data.productAcquisition.tradeCount})` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>

            <div className="kaos-recipe-dialog-actions" role="group" aria-label="Ações integradas do Recipe">
              <button
                type="button"
                className="kaos-set-btn is-primary"
                onClick={() => go(`/workshop/${rec.recipeItemId}`)}
              >
                Planejar Craft (Workshop)
              </button>
              <button
                type="button"
                className="kaos-set-btn"
                onClick={() => go(`/farm?item=${encodeURIComponent(rec.recipeName)}`)}
              >
                Localizar no Smart Farm
              </button>
              <button type="button" className="kaos-set-btn" onClick={addToCraftQueue}>
                Adicionar ao Planejamento
              </button>
              <button type="button" className="kaos-set-btn" onClick={() => go('/side')}>
                Recipes Crafter
              </button>
            </div>
          </>
        )}
      </dialog>

      <ContextualMapModal
        open={Boolean(mapTarget)}
        title={mapTarget?.title ?? ''}
        subtitle={mapTarget?.subtitle}
        entitySlug={mapTarget?.entitySlug}
        fullMapHref="/map"
        onClose={() => setMapTarget(null)}
        onNavigate={(to) => {
          setMapTarget(null)
          go(to)
        }}
      />
    </>
  )
}

export function RecipeModalProvider({
  children,
  onNavigate,
}: {
  children: ReactNode
  onNavigate: (to: string) => void
}) {
  const [activeRecipeId, setActiveRecipeId] = useState<number | null>(null)
  const openRecipe = useCallback((rid: number) => setActiveRecipeId(rid), [])
  const closeRecipe = useCallback(() => setActiveRecipeId(null), [])

  return (
    <RecipeModalContext.Provider value={{ openRecipe, closeRecipe }}>
      {children}
      <RecipeDetailModal recipeItemId={activeRecipeId} onClose={closeRecipe} onNavigate={onNavigate} />
    </RecipeModalContext.Provider>
  )
}
