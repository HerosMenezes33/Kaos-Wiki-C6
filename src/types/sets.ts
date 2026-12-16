export interface ArmorPieceRecipeIngredient {
  itemId: number
  name: string
  count: number
  iconFile: string | null
  price: number | null
}

export interface ArmorPieceDropSource {
  npcId: number
  npcName: string
  npcLevel: number | null
  isRaidBoss: boolean
  kind: 'drop' | 'spoil'
  minCount: number
  maxCount: number
  chancePct: number
}

export interface ArmorPieceRecipe {
  recipeId: number
  recipeItemId: number
  recipeName: string
  productItemId: number
  productName: string
  productCount: number
  successRate: number
  craftLevel: number
  mpConsume: number
  isDwarven: boolean
  iconFile: string | null
  ingredients: ArmorPieceRecipeIngredient[]
  dropSources: ArmorPieceDropSource[]
}

export interface ArmorSetPiece {
  itemId: number | null
  name: string
  slot: string
  bodypart?: string | null
  pDef: string
  sDef?: number | null
  weight?: number | null
  price?: number | null
  crystalCount?: number | null
  iconFile?: string | null
  unsealFee: string | null
  isOptional?: boolean
  recipes?: ArmorPieceRecipe[]
  dropSources?: ArmorPieceDropSource[]
}

export interface ArmorSetAcquisitionNpc {
  npcId: number
  name: string
  location: string
  role: string
}

export interface ArmorSetAcquisitionPieceCost {
  itemId: number | null
  name: string
  sealedItemId: number | null
  crp: number
  adena: number
  unsealAa: number
}

export interface ArmorSetAcquisition {
  method: 'crafting' | 'clan_reputation' | 'quest' | 'luxury_shop' | 'npc_shop' | 'drop' | 'spoil' | 'boss_drop' | 'exchange'
  secondaryMethods?: Array<'crafting' | 'clan_reputation' | 'quest' | 'luxury_shop' | 'npc_shop' | 'drop' | 'spoil' | 'boss_drop' | 'exchange'>
  clanLevelMin?: number
  characterRankMin?: string
  totalCrp?: number
  totalAdena?: number
  totalUnsealAa?: number
  npcs?: ArmorSetAcquisitionNpc[]
  quests?: Array<{ questId: number; name: string; minLevel: number }>
  pieceCosts?: ArmorSetAcquisitionPieceCost[]
  summaryPt: string
  summaryEn: string
  clanToolsLink?: string
}

export interface ArmorSetRecord {
  id: string
  l2SetId?: number
  slug: string
  nameEn: string
  namePt: string
  grade: 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'
  requiredLevel?: number
  armorType: 'Heavy' | 'Light' | 'Robe' | 'Outro'
  pieces: ArmorSetPiece[]
  totalBasePDef?: number
  totalWeight?: number
  isCraftable?: boolean
  acquisition?: ArmorSetAcquisition
  setBonuses: string[]
  shieldBonuses: string[]
  enchantBonuses: string[]
  hasSealedVersion: boolean
  bonusSkillRef?: string | null
  acisBonusSummary?: string | null
  chronicle: string
  sourceId: string
  sourceUrl: string
  sources?: string[]
  fetchedAt: string
}

export interface ArmorSetsBundle {
  schemaVersion: number
  chronicle: string
  generatedAt: string
  audit: {
    generatedAt: string
    domain: string
    sourceUrl: string
    fromCache: boolean
    robotsAllowed: boolean
    setsFound: number
    setsImported: number
    totalPiecesExtracted: number
    craftableSets?: number
    craftablePieces?: number
    totalRecipesLinked?: number
    shieldSets?: number
    sealedSets?: number
    enchantBonusSets?: number
    byGrade: Record<string, number>
    byType: Record<string, number>
    reconciliation?: {
      l2ApiAcisSets: number
      legacyPmfunSets: number
      l2ServeraSets: number
      removedNonArmorSets: string[]
      addedCanonicalClanSets: string[]
      fixedMisclassifiedSlots: string[]
      fixedRobeRawNumberBonuses: string[]
      missingPDefRecovered: number
    }
    externalIconsDetectedQuarantined: number
    sourceAuthorizedIconsStoredLocally: number
    ok: boolean
  }
  sets: ArmorSetRecord[]
}
