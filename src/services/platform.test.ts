import { describe, expect, it } from 'vitest'
import { buildRoute, parseRoute } from '../lib/router'
import {
  allItems,
  allMonsters,
  expandCraftTree,
  getItemDetail,
  getRecipeCrossLinks,
  platformBundle,
} from './platformData'
import databaseJson from '../data/atlas.json'
import type { AtlasDatabase } from '../types'

const atlas = databaseJson as AtlasDatabase

describe('roteador próprio do KAOS Atlas', () => {
  it('interpreta rotas principais, slugs e 404', () => {
    expect(parseRoute('/')).toEqual({ module: 'recipes', pathname: '/' })
    expect(parseRoute('/recipes/cokes')).toEqual({ module: 'recipes', slug: 'cokes', pathname: '/recipes/cokes' })
    expect(parseRoute('/quests/a-game-of-cards/')).toEqual({ module: 'quests', slug: 'a-game-of-cards', pathname: '/quests/a-game-of-cards' })
    expect(parseRoute('/rota-inexistente')).toEqual({ module: 'not-found', pathname: '/rota-inexistente' })
    expect(buildRoute('craft', 'cokes')).toBe('/craft/cokes')
  })
})

describe('integridade da database e relacionamentos cruzados', () => {
  it('mantém slugs únicos em quests, monstros, itens e skills e 38 centroides calibrados', () => {
    const questSlugs = new Set(platformBundle.quests.map((q) => q.slug))
    expect(questSlugs.size).toBe(platformBundle.quests.length)
    expect(platformBundle.quests.length).toBeGreaterThanOrEqual(200)

    const monsterSlugs = new Set(allMonsters.map((m) => m.slug))
    expect(monsterSlugs.size).toBe(38)

    const itemSlugs = new Set(allItems.map((i) => i.slug))
    expect(itemSlugs.size).toBe(allItems.length)

    expect(platformBundle.classes.length).toBeGreaterThanOrEqual(50)
    expect(platformBundle.skills.length).toBeGreaterThanOrEqual(500)
    expect(Object.keys(platformBundle.spawnCentroids)).toHaveLength(38)
  })

  it('expande árvore recursiva de craft para Maestro Mold até materiais base', () => {
    const tree = expandCraftTree('maestro-mold', 2)
    expect(tree.direct.length).toBeGreaterThan(0)
    expect(tree.subRecipes.some((s) => s.recipe.key === 'blacksmiths-frame')).toBe(true)
    expect(tree.subRecipes.some((s) => s.recipe.key === 'cokes')).toBe(true)
    const coal = tree.baseMaterials.find((m) => m.name === 'Coal')
    expect(coal?.quantity).toBeGreaterThan(0)
  })

  it('integra Cokes com ingredientes, uso em craft, item pronto e monstro', () => {
    const cokes = atlas.recipes.find((r) => r.key === 'cokes')!
    const links = getRecipeCrossLinks(cokes)
    expect(links.item?.slug).toBe('cokes')
    expect(links.monster?.id).toBe(20312)
    expect(links.ingredients).toHaveLength(2)
    expect(links.usedIn.length).toBeGreaterThan(0)

    const itemDetail = getItemDetail(links.item!)
    expect(itemDetail.recipe?.key).toBe('cokes')
    expect(itemDetail.usedInRecipes.length).toBeGreaterThan(0)
  })
})
