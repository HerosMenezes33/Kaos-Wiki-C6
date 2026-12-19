import { useState } from 'react'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { SmartFarmVisual } from './SmartFarmVisual'
import { buildRoute } from '../../lib/router'
import { allMonsters, platformBundle } from '../../services/platformData'

interface FarmAtlasProps {
  collected: Record<string, boolean>
  onNavigate: (to: string) => void
}

export function FarmAtlas({ collected, onNavigate }: FarmAtlasProps) {
  const [mode, setMode] = useState<'smart' | 'recipes'>('smart')
  const [charLevel, setCharLevel] = useState(35)
  const [tolerance, setTolerance] = useState(8)
  const [method, setMethod] = useState<'' | 'Spoil' | 'Drop'>('')
  const [onlyPending, setOnlyPending] = useState(true)

  const recommendedMonsters = allMonsters
    .filter((m) => Math.abs(m.profile.level - charLevel) <= tolerance)
    .map((m) => {
      const relevantRecipes = m.recipes.filter((r) => {
        if (method && r.method !== method) return false
        if (onlyPending && collected[r.key]) return false
        return true
      })
      return { monster: m, relevantRecipes, delta: m.profile.level - charLevel }
    })
    .filter((entry) => entry.relevantRecipes.length > 0 || !onlyPending)
    .sort((a, b) => b.relevantRecipes.length - a.relevantRecipes.length || Math.abs(a.delta) - Math.abs(b.delta))

  const compatibleQuests = platformBundle.quests
    .filter((q) => {
      if (q.minLevel === null) return false
      const max = q.maxLevel ?? q.minLevel + 10
      return charLevel >= q.minLevel - 2 && charLevel <= max + 4
    })
    .slice(0, 10)

  return (
    <div className="companion-page" id="catalogo">
      <KaosContentContainer data-testid="farm-global-container">
        <KaosContentSection>
          <div className="window-head-row" style={{ marginBottom: 0 }}>
            <div className="filter-pills" role="tablist" aria-label="Modo do Farm Atlas">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'smart'}
                className={`pill ${mode === 'smart' ? 'is-active' : ''}`}
                onClick={() => setMode('smart')}
              >
                Smart Farm Visual (3 Áreas)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'recipes'}
                className={`pill ${mode === 'recipes' ? 'is-active' : ''}`}
                onClick={() => setMode('recipes')}
              >
                Farm de Recipes & Quests por Nível
              </button>
            </div>
          </div>
        </KaosContentSection>

        <KaosContentSection>
      {mode === 'smart' ? (
        <SmartFarmVisual onNavigate={onNavigate} />
      ) : (
        <div className="module-shell">
          <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
            <span className="eyebrow">FARM POR NÍVEL & RECIPES</span>
            <label htmlFor="farm-level" className="toolbar-inline-label">Nível:</label>
            <input
              id="farm-level"
              type="number"
              min={1}
              max={80}
              className="qty-input"
              value={charLevel}
              onChange={(e) => setCharLevel(Math.max(1, Math.min(80, Number(e.target.value) || 1)))}
            />
            <label htmlFor="farm-tol" className="toolbar-inline-label">Faixa ±:</label>
            <select id="farm-tol" value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))}>
              <option value={5}>±5 níveis</option>
              <option value={8}>±8 níveis</option>
              <option value={12}>±12 níveis</option>
            </select>
            <div className="filter-pills" role="group" aria-label="Filtrar farm por método">
              {(['', 'Spoil', 'Drop'] as const).map((m) => (
                <button key={m || 'all'} type="button" className={`pill ${method === m ? 'is-active' : ''}`} onClick={() => setMethod(m)}>
                  {m || 'Todos'}
                </button>
              ))}
            </div>
            <button type="button" className={`pill ${onlyPending ? 'is-active tone-drop' : ''}`} aria-pressed={onlyPending} onClick={() => setOnlyPending((v) => !v)}>
              Apenas pendentes
            </button>
            <span className="toolbar-count">{recommendedMonsters.length} alvos</span>
          </form>

          <div className="module-workspace farm-two-col">
            <section className="module-list-pane" aria-label="Oportunidades de farm de recipes">
              <header className="pane-header">
                <div>
                  <span className="eyebrow">ALVOS COMPATÍVEIS · NV. {Math.max(1, charLevel - tolerance)}–{Math.min(80, charLevel + tolerance)}</span>
                  <h2>Monstros Prioritários para Farm</h2>
                </div>
                <span className="section-meta">{recommendedMonsters.length} encontrados</span>
              </header>
              <ul className="entity-list scrollable-list">
                {recommendedMonsters.map(({ monster, relevantRecipes }) => (
                  <li key={monster.id} className="entity-row farm-card-row">
                    <ItemIcon
                      entityKind="monster"
                      canonicalId={monster.id}
                      name={monster.profile.name}
                      size={34}
                    />
                    <div className="copy">
                      <span className="name">
                        <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('monsters', monster.slug))}>
                          {monster.profile.name}
                        </button>
                        <em className="id-tag"> · Nv. {monster.profile.level}</em>
                      </span>
                      <span className="mob">
                        {relevantRecipes.length > 0
                          ? relevantRecipes.map((r) => `${r.name} (${r.method}${r.recipeChance ? ` ${r.recipeChance}%` : ''})`).join(' · ')
                          : 'Todas as recipes deste monstro já foram coletadas'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="detail module-detail" aria-label="Quests compatíveis com o nível">
              <header className="detail-topbar">
                <div className="recipe-heading">
                  <span className="eyebrow">SINERGIA COM QUESTS</span>
                  <h2>Quests Disponíveis no Nível {charLevel}</h2>
                </div>
              </header>
              <ul className="compact-links-list scrollable-list">
                {compatibleQuests.map((q) => (
                  <li key={q.id}>
                    <button type="button" className="inline-link" onClick={() => onNavigate(buildRoute('quests', q.slug))}>
                      {q.nameEn}
                    </button>
                    <span className="level-pill">Nv.{q.minLevel}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
