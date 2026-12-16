import type { Recipe } from '../types'

export interface Filters {
  query: string
  method: string
  status: string
  grade?: string
}

export function filterRecipes(recipes: Recipe[], filters: Filters, collected: Record<string, boolean>) {
  const query = filters.query.trim().toLocaleLowerCase('pt-BR')
  return recipes.filter((recipe) => {
    const haystack = `${recipe.name} ${recipe.monster} ${recipe.grade} ${recipe.category}`.toLocaleLowerCase('pt-BR')
    const queryMatches = !query || haystack.includes(query)
    const methodMatches = !filters.method || recipe.method === filters.method
    const statusMatches = !filters.status || (filters.status === 'done' ? Boolean(collected[recipe.key]) : !collected[recipe.key])
    const gradeMatches = !filters.grade || recipe.grade === filters.grade
    return queryMatches && methodMatches && statusMatches && gradeMatches
  })
}

export function groupByGrade(recipes: Recipe[], grades: Recipe['grade'][]) {
  return grades.map((grade) => ({ grade, recipes: recipes.filter((recipe) => recipe.grade === grade) }))
}
