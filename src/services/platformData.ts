import databaseJson from '../data/atlas.json'
import platformJson from '../data/platform.json'
import type { AtlasDatabase, MonsterProfile, Recipe } from '../types'
import type { CraftIngredient, ItemRecord, PlatformBundle, QuestRecord } from '../types/platform'

export const atlasDatabase = databaseJson as AtlasDatabase
export const platformBundle = platformJson as PlatformBundle

export interface MonsterSummary {
  id: number
  slug: string
  profile: MonsterProfile
  recipes: Recipe[]
  quests: QuestRecord[]
}

export interface ItemOrigin {
  monsterId: number
  monsterName: string
  monsterSlug: string
  monsterLevel: number
  method: 'Drop' | 'Spoil'
  chance: string
}

export interface ItemDetail {
  item: ItemRecord
  recipe?: Recipe
  origins: ItemOrigin[]
  usedInRecipes: Array<{ recipe: Recipe; quantity: number }>
  rewardInQuests: QuestRecord[]
}

const recipeByKey = new Map<string, Recipe>()
const recipeByItemName = new Map<string, Recipe>()
for (const recipe of atlasDatabase.recipes) {
  recipeByKey.set(recipe.key, recipe)
  recipeByItemName.set(recipe.name.toLowerCase(), recipe)
}

const questsByMonsterGameId = new Map<number, QuestRecord[]>()
const questsByItemName = new Map<string, QuestRecord[]>()

for (const quest of platformBundle.quests) {
  const addedMonsters = new Set<number>()
  for (const obj of quest.objectives) {
    if (!obj.monsterId) continue
    const numId = Number(obj.monsterId.replace('monster:', ''))
    if (!Number.isFinite(numId) || addedMonsters.has(numId)) continue
    addedMonsters.add(numId)
    if (!questsByMonsterGameId.has(numId)) questsByMonsterGameId.set(numId, [])
    questsByMonsterGameId.get(numId)!.push(quest)
  }

  const addedItems = new Set<string>()
  for (const rew of quest.rewards) {
    const key = rew.name.toLowerCase()
    if (addedItems.has(key)) continue
    addedItems.add(key)
    if (!questsByItemName.has(key)) questsByItemName.set(key, [])
    questsByItemName.get(key)!.push(quest)
  }
}

const recipesByMonsterGameId = new Map<number, Recipe[]>()
for (const recipe of atlasDatabase.recipes) {
  if (!recipe.monsterId) continue
  if (!recipesByMonsterGameId.has(recipe.monsterId)) recipesByMonsterGameId.set(recipe.monsterId, [])
  recipesByMonsterGameId.get(recipe.monsterId)!.push(recipe)
}

export const allMonsters: MonsterSummary[] = Object.entries(atlasDatabase.monsters)
  .map(([idStr, profile]) => {
    const id = Number(idStr)
    const recipes = recipesByMonsterGameId.get(id) ?? []
    const slug = recipes[0]?.slug ?? profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return {
      id,
      slug,
      profile,
      recipes,
      quests: questsByMonsterGameId.get(id) ?? [],
    }
  })
  .sort((a, b) => a.profile.level - b.profile.level || a.profile.name.localeCompare(b.profile.name))

const monsterBySlug = new Map(allMonsters.map((m) => [m.slug, m]))
const monsterById = new Map(allMonsters.map((m) => [m.id, m]))

const originsByItemName = new Map<string, ItemOrigin[]>()
const cleanName = (raw: string) => raw.replace(/\s*\(\d+(?:-\d+)?\)\s*$/, '').trim().toLowerCase()

for (const monster of allMonsters) {
  for (const drop of monster.profile.drop) {
    const key = cleanName(drop.item)
    if (!originsByItemName.has(key)) originsByItemName.set(key, [])
    originsByItemName.get(key)!.push({
      monsterId: monster.id,
      monsterName: monster.profile.name,
      monsterSlug: monster.slug,
      monsterLevel: monster.profile.level,
      method: 'Drop',
      chance: drop.chance,
    })
  }
  for (const spoil of monster.profile.spoil) {
    const key = cleanName(spoil.item)
    if (!originsByItemName.has(key)) originsByItemName.set(key, [])
    originsByItemName.get(key)!.push({
      monsterId: monster.id,
      monsterName: monster.profile.name,
      monsterSlug: monster.slug,
      monsterLevel: monster.profile.level,
      method: 'Spoil',
      chance: spoil.chance,
    })
  }
}

const usedInByItemName = new Map<string, Array<{ recipe: Recipe; quantity: number }>>()
for (const [recipeKey, ingredients] of Object.entries(platformBundle.recipeIngredients)) {
  const recipe = recipeByKey.get(recipeKey)
  if (!recipe) continue
  for (const ing of ingredients) {
    const key = ing.name.toLowerCase()
    if (!usedInByItemName.has(key)) usedInByItemName.set(key, [])
    usedInByItemName.get(key)!.push({ recipe, quantity: ing.quantity })
  }
}

export const allItems: ItemRecord[] = [...platformBundle.items].sort((a, b) => {
  const aHasOrigin = (originsByItemName.get(a.name.toLowerCase())?.length ?? 0) > 0 ? 0 : 1
  const bHasOrigin = (originsByItemName.get(b.name.toLowerCase())?.length ?? 0) > 0 ? 0 : 1
  return aHasOrigin - bHasOrigin || a.name.localeCompare(b.name)
})

const itemBySlug = new Map(allItems.map((i) => [i.slug, i]))
const itemByName = new Map(allItems.map((i) => [i.name.toLowerCase(), i]))
const questBySlug = new Map(platformBundle.quests.map((q) => [q.slug, q]))

export function getQuestBySlug(slug?: string): QuestRecord | undefined {
  return slug ? questBySlug.get(slug) : undefined
}

export function getMonsterBySlug(slug?: string): MonsterSummary | undefined {
  return slug ? monsterBySlug.get(slug) : undefined
}

export function getMonsterById(id?: number): MonsterSummary | undefined {
  return id ? monsterById.get(id) : undefined
}

export function getItemBySlug(slug?: string): ItemRecord | undefined {
  return slug ? itemBySlug.get(slug) : undefined
}

export function getItemByName(name: string): ItemRecord | undefined {
  return itemByName.get(cleanName(name))
}

export function getRecipeIngredients(recipeKey: string): CraftIngredient[] {
  return platformBundle.recipeIngredients[recipeKey] ?? []
}

export function getRecipeCrossLinks(recipe: Recipe) {
  const itemKey = recipe.name.toLowerCase()
  const item = itemByName.get(itemKey)
  const monster = recipe.monsterId ? monsterById.get(recipe.monsterId) : undefined
  const ingredients = getRecipeIngredients(recipe.key)
  const usedIn = usedInByItemName.get(itemKey) ?? []
  const itemOrigins = originsByItemName.get(itemKey) ?? []
  const relatedQuests = [
    ...(monster?.quests ?? []),
    ...(questsByItemName.get(itemKey) ?? []),
  ].filter((q, idx, arr) => arr.findIndex((other) => other.id === q.id) === idx)

  return { item, monster, ingredients, usedIn, itemOrigins, relatedQuests }
}

export function getItemDetail(item: ItemRecord): ItemDetail {
  const key = item.name.toLowerCase()
  return {
    item,
    recipe: recipeByItemName.get(key),
    origins: originsByItemName.get(key) ?? [],
    usedInRecipes: usedInByItemName.get(key) ?? [],
    rewardInQuests: questsByItemName.get(key) ?? [],
  }
}

/**
 * Resolve recursivamente todos os materiais brutos necessários para fabricar N unidades de uma recipe.
 * Protege contra ciclos e diferencia claramente materiais intermediários (com recipe própria) de materiais base.
 */
export function expandCraftTree(recipeKey: string, quantity = 1, visited = new Set<string>()) {
  const direct = getRecipeIngredients(recipeKey).map((ing) => ({
    ...ing,
    totalQuantity: ing.quantity * quantity,
    subRecipe: recipeByItemName.get(ing.name.toLowerCase()) ?? null,
  }))

  const baseTotals = new Map<string, { name: string; quantity: number; item?: ItemRecord }>()
  const subRecipeTotals = new Map<string, { recipe: Recipe; quantity: number }>()

  const walk = (key: string, mult: number, trail: Set<string>) => {
    if (trail.has(key)) return
    const nextTrail = new Set(trail)
    nextTrail.add(key)
    for (const ing of getRecipeIngredients(key)) {
      const needed = ing.quantity * mult
      const sub = recipeByItemName.get(ing.name.toLowerCase())
      if (sub && getRecipeIngredients(sub.key).length > 0) {
        const prevSub = subRecipeTotals.get(sub.key)
        subRecipeTotals.set(sub.key, { recipe: sub, quantity: (prevSub?.quantity ?? 0) + needed })
        walk(sub.key, needed, nextTrail)
      } else {
        const lower = ing.name.toLowerCase()
        const prev = baseTotals.get(lower)
        baseTotals.set(lower, {
          name: ing.name,
          quantity: (prev?.quantity ?? 0) + needed,
          item: itemByName.get(lower),
        })
      }
    }
  }

  walk(recipeKey, quantity, visited)

  return {
    direct,
    subRecipes: [...subRecipeTotals.values()],
    baseMaterials: [...baseTotals.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)),
  }
}
