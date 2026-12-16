import type { Grade, Recipe } from '../types'

interface RecipePanelProps {
  title: string
  grade?: Grade
  recipes: Recipe[]
  selectedKey: string
  collected: Record<string, boolean>
  monsterLevels: Record<string, number>
  onSelect: (recipe: Recipe) => void
  onToggle: (recipe: Recipe, checked: boolean) => void
}

export function RecipePanel({ title, grade, recipes, selectedKey, collected, monsterLevels, onSelect, onToggle }: RecipePanelProps) {
  const inferredGrade = grade ?? (title.replace(/^GRADE\s+/i, '').trim() as Grade)
  const gradeSlug = inferredGrade ? inferredGrade.toLowerCase() : 'd'
  const doneCount = recipes.filter((recipe) => collected[recipe.key]).length
  const allDone = recipes.length > 0 && doneCount === recipes.length

  return (
    <div className={`panel grade-panel-${gradeSlug} ${allDone ? 'panel-complete' : ''}`} role="group" aria-label={title}>
      <h3>
        <span className="panel-title">
          <span className={`grade-crystal grade-${gradeSlug}`} aria-hidden="true">{inferredGrade}</span>
          {title}
        </span>
        <span className={`panel-count ${allDone ? 'is-complete' : ''}`}>
          {doneCount > 0 ? `${doneCount}/${recipes.length}` : recipes.length}
        </span>
      </h3>
      {recipes.length === 0 ? <p className="empty">Nenhum item</p> : recipes.map((recipe) => (
        <div className={`row ${selectedKey === recipe.key ? 'active' : ''} ${collected[recipe.key] ? 'done' : ''}`} key={recipe.key}>
          <button className="row-select" type="button" aria-current={selectedKey === recipe.key ? 'true' : undefined} onClick={() => onSelect(recipe)}>
            <img className="icon" src={`/assets/items/${recipe.icon}.png`} alt="" width="26" height="26" loading="lazy" />
            <span className="copy">
              <span className="name">{recipe.name}</span>
              <span className="mob">
                {recipe.monster}
                {recipe.monsterId ? ` · Nv. ${monsterLevels[String(recipe.monsterId)]}` : ''}
                {' · '}
                <span className={`tag ${recipe.method.toLowerCase()}`}>{recipe.method}</span>
                {recipe.recipeChance ? ` · ${recipe.recipeChance}%` : ''}
              </span>
            </span>
          </button>
          <input
            className="l2-checkbox"
            type="checkbox"
            aria-label={`Marcar ${recipe.name}`}
            checked={Boolean(collected[recipe.key])}
            onChange={(event) => onToggle(recipe, event.target.checked)}
          />
        </div>
      ))}
    </div>
  )
}
