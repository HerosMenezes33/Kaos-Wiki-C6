export interface WeaponSaIngredient {
  itemId: number
  name: string
  count: number
  iconFile: string | null
}

export interface WeaponSaDropSource {
  npcId: number
  npcName: string
  npcLevel: number | null
  isRaidBoss: boolean
  kind: 'drop' | 'spoil'
  chancePct: number
}

export interface WeaponSaRecipe {
  recipeItemId: number
  recipeName: string
  productItemId: number
  successRate: number
  craftLevel: number
  mpConsume: number
  iconFile: string | null
  ingredients: WeaponSaIngredient[]
  dropSources: WeaponSaDropSource[]
}

export interface WeaponSaVariant {
  saItemId: number
  saItemName: string
  saName: string
  color: 'Red' | 'Green' | 'Blue'
  crystalItemId: number
  crystalIcon: string
  effect: string
  shortEffect?: string
  skillIcon?: string | null
  iconFile: string | null
}

export interface WeaponSaRecord {
  id: string
  slug: string
  baseItemId: number
  name: string
  grade: 'C' | 'B' | 'A' | 'S'
  weaponType: 'SWORD' | 'BIGSWORD' | 'BLUNT' | 'BIGBLUNT' | 'DAGGER' | 'BOW' | 'DUALFIST' | 'POLE' | 'DUAL'
  pAtk: number
  mAtk: number
  soulshots?: number | null
  spiritshots?: number | null
  weight: number | null
  crystalCount: number | null
  iconFile: string | null
  stage: number | null
  gemstone: {
    itemId: number
    name: string
    iconFile: string
    npc: string
  } | null
  isDualEnchant4: boolean
  recipes: WeaponSaRecipe[]
  dropSources: WeaponSaDropSource[]
  specialAbilities: WeaponSaVariant[]
}

export interface WeaponSaBundle {
  schemaVersion: number
  chronicle: string
  generatedAt: string
  audit: {
    baseWeaponsWithSA: number
    totalSaVariants: number
    totalRecipesLinked: number
    dualEnchant4Weapons: number
    byGrade: Record<string, number>
    byType: Record<string, number>
    source: string
  }
  weapons: WeaponSaRecord[]
}
