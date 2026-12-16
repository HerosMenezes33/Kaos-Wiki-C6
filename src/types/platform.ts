import type { Grade } from '../types'

export interface QuestStep {
  order: number
  title: string
  summary: string
}

export interface QuestObjective {
  monsterId: string | null
  targetName: string
}

export interface QuestReward {
  itemId: string | null
  name: string
  type: string
  guaranteed: boolean
}

export interface QuestRecord {
  id: string
  gameQuestId: number | null
  slug: string
  nameEn: string
  namePt: string
  category: string
  minLevel: number | null
  maxLevel: number | null
  repeatable: boolean
  raceRestriction: string
  startingNpc: string | null
  startingLocation: string | null
  summaryPt: string
  requirements: string[]
  steps: QuestStep[]
  objectives: QuestObjective[]
  rewards: QuestReward[]
  sourceId: string
  sourceUrl: string
  chronicle: string
}

export interface NpcRecord {
  id: string
  gameId: number | null
  slug: string
  name: string
  locationId: string | null
}

export interface LocationRecord {
  id: string
  slug: string
  name: string
  type: string
  minLevel?: number | null
  maxLevel?: number | null
  monstersCount?: number | null
  raidBossesCount?: number | null
  coordinatePrecision: string
}

export interface ClassRecord {
  id: string
  slug: string
  name: string
  tier: number
  archetype: string
}

export interface SkillRecord {
  id: string
  gameSkillId: number
  slug: string
  name: string
  classNames: string[]
  minLevel: number | null
  skillType: string
  mpCost: number
  spCost: number
  sourceUrl: string
}

export interface SpawnCentroid {
  mapX: number
  mapY: number
  worldX: number
  worldY: number
  markerPixels: number
  precision: string
}

export interface ItemRecord {
  id: string
  gameId: number | null
  slug: string
  name: string
  type: string
  grade: Grade | null
  icon: string | null
}

export interface CraftIngredient {
  itemId: string
  name: string
  quantity: number
}

export interface PlatformBundle {
  schemaVersion: number
  chronicle: string
  generatedAt: string
  stats: {
    quests: number
    monsters: number
    npcs: number
    items: number
    recipes: number
    locations: number
    maps: number
    assets: number
    recipeIngredients: number
    monsterDrops: number
    monsterSpoils: number
    questSteps: number
    questObjectives: number
    questRewards: number
    relationships: number
    duplicatesResolved: number
  }
  pending: {
    questsWithoutExplicitLevel: number
    questsWithoutExplicitNpc: number
    recipesWithoutVerifiedCraftFormula: number
    locationsWithoutExactMapCoords: number
  }
  quests: QuestRecord[]
  npcs: NpcRecord[]
  locations: LocationRecord[]
  classes: ClassRecord[]
  skills: SkillRecord[]
  spawnCentroids: Record<string, SpawnCentroid>
  items: ItemRecord[]
  recipeIngredients: Record<string, CraftIngredient[]>
}
