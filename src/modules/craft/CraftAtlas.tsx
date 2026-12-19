import { useMemo, useState } from 'react'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import { KaosItemCell, KaosItemTable } from '../../components/tables/KaosItemTableKit'
import { buildRoute } from '../../lib/router'
import { atlasDatabase, expandCraftTree, getRecipeIngredients } from '../../services/platformData'
import { PlannersHub, type PlannerSubTab } from '../tools/PlannersHub'

interface CraftAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

export function CraftAtlas({ selectedSlug, onNavigate }: CraftAtlasProps) {
  const initialTab: 'tree' | PlannerSubTab =
    selectedSlug === 'teleport'
      ? 'teleport'
      : selectedSlug === 'soul-crystal'
        ? 'soul-crystal'
        : selectedSlug === 'shots'
          ? 'economics'
          : selectedSlug === 'market'
            ? 'market'
            : 'tree'
  const [activeTab, setActiveTab] = useState<'tree' | PlannerSubTab>(initialTab)

  const craftableRecipes = useMemo(
    () => atlasDatabase.recipes.filter((r) => getRecipeIngredients(r.key).length > 0),
    [],
  )

  const selected =
    (selectedSlug ? craftableRecipes.find((r) => r.key === selectedSlug) : undefined) ??
    craftableRecipes[0]

  const [quantity, setQuantity] = useState(1)
  const [inventory, setInventory] = useState<Record<string, number>>({})
  const [unitPrices, setUnitPrices] = useState<Record<string, number>>({})

  const tree = useMemo(() => expandCraftTree(selected.key, Math.max(1, quantity)), [selected.key, quantity])

  const shoppingList = tree.baseMaterials.map((mat) => {
    const have = Math.max(0, inventory[mat.name] ?? 0)
    const missing = Math.max(0, mat.quantity - have)
    const unitPrice = Math.max(0, unitPrices[mat.name] ?? 0)
    return { ...mat, have, missing, cost: missing * unitPrice }
  })

  const totalMissingCost = shoppingList.reduce((sum, row) => sum + row.cost, 0)
  const totalMissingItems = shoppingList.filter((row) => row.missing > 0).length

  return (
    <div className="module-shell">
      <KaosContentContainer data-testid="craft-atlas-global-container">
        <KaosContentSection>
          <nav className="companion-tabs" aria-label="Ferramentas de Craft e Planejamento" style={{ marginBottom: 0 }}>
            <button type="button" className={`companion-tab ${activeTab === 'tree' ? 'is-active' : ''}`} aria-pressed={activeTab === 'tree'} onClick={() => setActiveTab('tree')}>
              Árvore de Craft
            </button>
            <button type="button" className={`companion-tab ${activeTab === 'teleport' ? 'is-active' : ''}`} aria-pressed={activeTab === 'teleport'} onClick={() => setActiveTab('teleport')}>
              Teleport Planner
            </button>
            <button type="button" className={`companion-tab ${activeTab === 'soul-crystal' ? 'is-active' : ''}`} aria-pressed={activeTab === 'soul-crystal'} onClick={() => setActiveTab('soul-crystal')}>
              Soul Crystal Planner
            </button>
            <button type="button" className={`companion-tab ${activeTab === 'economics' ? 'is-active' : ''}`} aria-pressed={activeTab === 'economics'} onClick={() => setActiveTab('economics')}>
              Shots & Cristalização
            </button>
            <button type="button" className={`companion-tab ${activeTab === 'market' ? 'is-active' : ''}`} aria-pressed={activeTab === 'market'} onClick={() => setActiveTab('market')}>
              Market Center
            </button>
          </nav>
        </KaosContentSection>

        <KaosContentSection>
      {activeTab !== 'tree' ? (
        <PlannersHub mode={activeTab} onNavigate={onNavigate} />
      ) : (
        <>
          <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
        <span className="eyebrow">CRAFT ATLAS · CALCULADORA INTERLUDE</span>
        <label htmlFor="craft-qty" className="toolbar-inline-label">Quantidade:</label>
        <input
          id="craft-qty"
          type="number"
          min={1}
          max={999}
          className="qty-input"
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, Math.min(999, Number(e.target.value) || 1)))}
        />
        <span className="toolbar-count">{craftableRecipes.length} receitas verificadas</span>
        <button type="button" className="btn-clear" onClick={() => { setInventory({}); setUnitPrices({}); setQuantity(1) }}>
          Zerar calculadora
        </button>
      </form>

      <div className="module-workspace">
        <section className="module-list-pane" aria-label="Receitas com fórmula verificada">
          <header className="pane-header">
            <div>
              <span className="eyebrow">MATERIAIS BÁSICOS · INTERLUDE</span>
              <h2>Selecione o Item para Craft</h2>
            </div>
            <span className="section-meta">{craftableRecipes.length} itens</span>
          </header>

          <ul className="entity-list scrollable-list">
            {craftableRecipes.map((recipe) => {
              const ings = getRecipeIngredients(recipe.key)
              return (
                <li key={recipe.key} className={`entity-row ${selected.key === recipe.key ? 'active' : ''}`}>
                  <button
                    type="button"
                    className="entity-select"
                    aria-current={selected.key === recipe.key ? 'true' : undefined}
                    onClick={() => onNavigate(buildRoute('craft', recipe.key))}
                  >
                    <img className="icon" src={`/assets/items/${recipe.icon}.png`} alt="" width="26" height="26" loading="lazy" />
                    <span className="copy">
                      <span className="name">{recipe.name}</span>
                      <span className="mob">{ings.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
                    </span>
                    <GradeBadge grade={recipe.grade} compact />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="detail module-detail" aria-live="polite">
          <header className="detail-topbar">
            <div className="recipe-compact">
              <div className={`recipe-slot grade-ring-${selected.grade.toLowerCase()}`}>
                <img className="icon" src={`/assets/items/${selected.icon}.png`} alt="" width="34" height="34" />
              </div>
              <div className="recipe-heading">
                <div className="recipe-meta-row">
                  <span className="eyebrow">CÁLCULO DE CRAFT</span>
                  <GradeBadge grade={selected.grade} compact />
                </div>
                <h2>{quantity}× {selected.name}</h2>
              </div>
            </div>
            <div className="chip-cloud inline-chips">
              <button type="button" className="link-chip" onClick={() => onNavigate(buildRoute('recipes', selected.key))}>
                Onde pegar a Recipe
              </button>
              <span className={`detail-status ${totalMissingItems === 0 ? 'done' : ''}`}>
                {totalMissingItems === 0 ? 'Pronto para craft' : `${totalMissingItems} faltando`}
              </span>
            </div>
          </header>

          <div className="quest-columns">
            <div className="quest-side-stack">
              <section className="subpanel">
                <header><h3>Ingredientes Diretos ({quantity}×)</h3><span>{tree.direct.length}</span></header>
                <ul className="compact-links-list">
                  {tree.direct.map((ing) => (
                    <li key={ing.itemId}>
                      <span>{ing.name} {ing.subRecipe ? <em className="mini-tag gold">Sub-craft</em> : null}</span>
                      <strong className="loot-chance">×{ing.totalQuantity}</strong>
                    </li>
                  ))}
                </ul>
              </section>

              {tree.subRecipes.length > 0 && (
                <section className="subpanel">
                  <header><h3>Dependências Intermediárias</h3><span>{tree.subRecipes.length}</span></header>
                  <ul className="compact-links-list">
                    {tree.subRecipes.map(({ recipe, quantity: q }) => (
                      <li key={recipe.key}>
                        <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('craft', recipe.key))}>
                          {recipe.name}
                        </button>
                        <strong className="loot-chance">×{q}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <section className="subpanel">
              <header>
                <h3>Lista de Compras (Materiais Base)</h3>
                <span>{totalMissingCost > 0 ? `${totalMissingCost.toLocaleString('pt-BR')} Adena` : 'Custo opcional'}</span>
              </header>
              <KaosItemTable className="craft-table-wrap" ariaLabel="Lista de compras de materiais base">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="is-num">Precisa</th>
                    <th>Tenho</th>
                    <th className="is-num">Falta</th>
                    <th>Preço (Adena)</th>
                  </tr>
                </thead>
                <tbody>
                  {shoppingList.map((row) => (
                    <tr key={row.name} className={row.missing === 0 ? 'row-ok' : ''}>
                      <td>
                        {row.item ? (() => {
                          const numId = Number(String(row.item.id).replace(/\D/g, ''))
                          return numId > 0 ? (
                            <KaosItemCell
                              itemId={numId}
                              name={row.name}
                              iconSize={24}
                              recipeIconSize={18}
                              onOpenItem={() => onNavigate(buildRoute('items', row.item!.slug))}
                            />
                          ) : (
                            <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('items', row.item!.slug))}>
                              {row.name}
                            </button>
                          )
                        })() : row.name}
                      </td>
                      <td className="is-num"><strong>{row.quantity}</strong></td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            aria-label={`Quantidade disponível de ${row.name}`}
                            className="mini-num"
                            value={row.have || ''}
                            placeholder="0"
                            onChange={(e) => setInventory((prev) => ({ ...prev, [row.name]: Math.max(0, Number(e.target.value) || 0) }))}
                          />
                        </td>
                        <td className={row.missing > 0 ? 'missing-val' : 'ok-val'}>{row.missing}</td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            aria-label={`Preço unitário de ${row.name}`}
                            className="mini-num price-num"
                            value={unitPrices[row.name] || ''}
                            placeholder="0"
                            onChange={(e) => setUnitPrices((prev) => ({ ...prev, [row.name]: Math.max(0, Number(e.target.value) || 0) }))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </KaosItemTable>
            </section>
          </div>
        </aside>
      </div>
        </>
      )}
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
