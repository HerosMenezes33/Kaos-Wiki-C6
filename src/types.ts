export type Grade = 'D' | 'C' | 'B' | 'A' | 'S'
export type Category = 'Materiais' | 'Shots' | 'Blacksmith'
export type Method = 'Spoil' | 'Drop' | 'Blacksmith'

export interface Recipe {
  key: string
  name: string
  grade: Grade
  category: Category
  method: Method
  recipeChance?: number
  monsterId?: number
  monster: string
  slug: string
  icon: string
}

export interface LootEntry {
  item: string
  chance: string
  icon?: string
}

export interface MonsterProfile {
  id: number
  name: string
  level: number
  behavior: string
  gender?: string
  exp?: number
  sp?: number
  hp?: number
  pAtk?: number
  mAtk?: number
  runSpeed?: number
  attackRange?: number
  drop: LootEntry[]
  spoil: LootEntry[]
  sourceCheckedAt: string
}

export interface AtlasDatabase {
  schemaVersion: number
  contentVersion: string
  chronicle: string
  locale: string
  updatedAt: string
  sources: Array<{ name: string; role: string; runtimeDependency: boolean }>
  recipes: Recipe[]
  monsters: Record<string, MonsterProfile>
}
