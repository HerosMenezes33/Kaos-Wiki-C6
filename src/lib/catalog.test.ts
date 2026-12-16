import { describe, expect, it } from 'vitest'
import databaseJson from '../data/atlas.json'
import { filterRecipes, groupByGrade } from './catalog'
import type { AtlasDatabase } from '../types'

const recipes = (databaseJson as AtlasDatabase).recipes

describe('catálogo', () => {
  it('combina busca, método e status', () => {
    const result = filterRecipes(recipes, { query: 'windsus', method: 'Spoil', status: 'pending' }, {})
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Mithril Alloy')
  })

  it('filtra receitas coletadas', () => {
    const result = filterRecipes(recipes, { query: '', method: '', status: 'done' }, { cokes: true })
    expect(result.map((recipe) => recipe.key)).toEqual(['cokes'])
  })

  it('mantém grupos vazios para preservar a grade visual', () => {
    const groups = groupByGrade([], ['D', 'C'])
    expect(groups).toEqual([{ grade: 'D', recipes: [] }, { grade: 'C', recipes: [] }])
  })
})
