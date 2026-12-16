import { buildRoute } from '../lib/router'
import { getRecipeCrossLinks } from '../services/platformData'
import type { LootEntry, MonsterProfile, Recipe } from '../types'
import { AtlasMap } from './AtlasMap'

interface DetailPanelProps {
  recipe: Recipe
  collected: boolean
  monster?: MonsterProfile
  onToggle: (checked: boolean) => void
  onNavigate?: (to: string) => void
}

function isRecipeLoot(entry: LootEntry, recipeName: string) {
  const item = entry.item.toLocaleLowerCase('pt-BR')
  const name = recipeName.toLocaleLowerCase('pt-BR')
  return item.includes('recipe:') && item.includes(name)
}

function LootList({ title, entries, tone, recipeName }: { title: string; entries: LootEntry[]; tone: 'drop' | 'spoil'; recipeName: string }) {
  return (
    <section className={`loot-group ${tone}`} aria-labelledby={`loot-${tone}`}>
      <header>
        <h3 id={`loot-${tone}`}>
          <span className="loot-dot" aria-hidden="true" />
          {title}
        </h3>
        <span>{entries.length}</span>
      </header>
      {entries.length ? (
        <ul className="loot-list">
          {entries.map((entry, index) => {
            const featured = isRecipeLoot(entry, recipeName)
            return (
              <li key={`${entry.item}-${index}`} className={featured ? 'is-featured' : undefined}>
                {entry.icon ? (
                  <img src={`/assets/items/${entry.icon}.png`} alt="" width="22" height="22" loading="lazy" />
                ) : (
                  <span className="loot-icon-placeholder" aria-hidden="true" />
                )}
                <span className="loot-item-name" title={entry.item}>{entry.item}</span>
                <strong className="loot-chance">{entry.chance}</strong>
              </li>
            )
          })}
        </ul>
      ) : <p className="loot-empty">Nenhum item registrado.</p>}
    </section>
  )
}

export function DetailPanel({ recipe, collected, monster, onToggle, onNavigate }: DetailPanelProps) {
  const gradeSlug = recipe.grade.toLowerCase()
  const cross = getRecipeCrossLinks(recipe)

  return (
    <aside className="detail" id="detalhes" aria-live="polite">
      <header className="detail-topbar">
        <div className="recipe-compact">
          <div className={`recipe-slot grade-ring-${gradeSlug}`}>
            <img className="icon" src={`/assets/items/${recipe.icon}.png`} alt="" width="34" height="34" />
          </div>
          <div className="recipe-heading">
            <div className="recipe-meta-row">
              <span className="eyebrow">RECIPE</span>
              <span className={`grade-pill-mini grade-${gradeSlug}`}>GRADE {recipe.grade}</span>
              <span className="category-chip">{recipe.category}</span>
              {onNavigate && cross.ingredients.length > 0 && (
                <button type="button" className="context-chip" onClick={() => onNavigate(buildRoute('craft', recipe.key))}>
                  Craft ({cross.ingredients.length})
                </button>
              )}
              {onNavigate && cross.item && (
                <button type="button" className="context-chip" onClick={() => onNavigate(buildRoute('items', cross.item!.slug))}>
                  Item
                </button>
              )}
              {onNavigate && cross.monster && (
                <button type="button" className="context-chip" onClick={() => onNavigate(buildRoute('monsters', cross.monster!.slug))}>
                  Monstro
                </button>
              )}
              {onNavigate && cross.relatedQuests.length > 0 && (
                <button type="button" className="context-chip" onClick={() => onNavigate(buildRoute('quests', cross.relatedQuests[0].slug))}>
                  {cross.relatedQuests.length} Quest{cross.relatedQuests.length > 1 ? 's' : ''}
                </button>
              )}
            </div>
            <h2>{recipe.name}</h2>
          </div>
        </div>
        <span className={`detail-status ${collected ? 'done' : ''}`}>
          <span className="status-dot" aria-hidden="true" />
          {collected ? 'Coletada' : 'Pendente'}
        </span>
      </header>

      {recipe.monsterId ? (
        <section className="monster-compact" aria-label={`Monstro ${recipe.monster}`}>
          <div className="monster-portrait">
            <img src={`/assets/monsters/${recipe.monsterId}.webp`} alt={recipe.monster} width="76" height="92" />
          </div>
          <div className="monster-name">
            <span className="eyebrow">MONSTRO</span>
            <h3 title={recipe.monster}>{recipe.monster}</h3>
            <strong className="level-badge">Nível {monster?.level ?? '—'}</strong>
          </div>
          <dl>
            <div>
              <dt>Método</dt>
              <dd className={recipe.method.toLowerCase()}>{recipe.method}</dd>
            </div>
            <div>
              <dt>Chance</dt>
              <dd>{recipe.recipeChance ? `${recipe.recipeChance}%` : 'Não informada'}</dd>
            </div>
          </dl>
        </section>
      ) : (
        <section className="monster-compact blacksmith-compact" aria-label="Obtenção no Blacksmith">
          <div className="monster-name">
            <span className="eyebrow">OBTENÇÃO</span>
            <h3>Blacksmith</h3>
          </div>
          <dl>
            <div><dt>Método</dt><dd className="blacksmith">Blacksmith</dd></div>
            <div><dt>Chance</dt><dd>Direta</dd></div>
          </dl>
        </section>
      )}

      <button className={`detail-action ${collected ? 'done' : ''}`} type="button" onClick={() => onToggle(!collected)}>
        <span className="action-badge" aria-hidden="true">{collected ? '✓' : '+'}</span>
        {collected ? 'Marcar como pendente' : 'Marcar como coletada'}
      </button>

      {recipe.monsterId && monster ? (
        <div className="detail-content">
          <section className="loot-panel" aria-labelledby="loot-title">
            <div className="section-heading">
              <div>
                <span className="eyebrow">FICHA DO MONSTRO</span>
                <h2 id="loot-title">Drop / Spoil</h2>
              </div>
            </div>
            <div className="loot-groups">
              <LootList title="Drops" entries={monster.drop} tone="drop" recipeName={recipe.name} />
              <LootList title="Spoil" entries={monster.spoil} tone="spoil" recipeName={recipe.name} />
            </div>
          </section>
          <section className="farm-location" aria-labelledby="farm-title">
            <div className="section-heading">
              <div>
                <span className="eyebrow">LOCALIZAÇÃO</span>
                <h2 id="farm-title">Mapa de spawn</h2>
              </div>
            </div>
            <AtlasMap recipe={recipe} />
          </section>
        </div>
      ) : (
        <p className="blacksmith-note">Recipe obtida diretamente com o ferreiro; não há mapa de monstro associado.</p>
      )}
    </aside>
  )
}
