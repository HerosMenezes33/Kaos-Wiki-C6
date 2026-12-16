import structuredRaw from '../data/structured-db.json'

export interface StructuredConflict {
  id: string
  entityType: string
  entityId: string
  entityName: string
  field: string
  existingSource: string
  existingValue: string
  incomingSource: string
  incomingValue: string
  severity: string
  resolutionStatus: string
  note: string
}

export interface StructuredArmorSet {
  id: number
  slug: string
  name: string
  grade: string
  armorType: string
  pieces: Array<{
    slot: string
    itemId: number
    name: string
    grade: string
    armorType: string | null
    pDef: number | null
    iconFile: string | null
  }>
  totalArmorPDef: number | null
  shieldPDef: number | null
  bonusSkillRef: string | null
  bonusDescription: string | null
  source: string
}

export interface StructuredHenna {
  symbolId: number
  dyeItemId: number
  dyeName: string
  displayName: string
  shortLabel: string
  price: number
  statChanges: Record<string, number>
  allowedClassIds: number[]
  iconName: string | null
  iconFile: string | null
  source: string
}

export interface StructuredHuntingZone {
  id: number
  slug: string
  name: string
  type: string
  minLevel: number | null
  x: number
  y: number
  z: number
  source: string
}

export interface StructuredRegion {
  id: number
  slug: string
  name: string
  source: string
}

export interface StructuredRaidBoss {
  id: number
  slug: string
  name: string
  level: number
  hp: number | null
  exp: number | null
}

export interface StructuredRecipeSummary {
  id: number
  recipeItemId: number
  productItemId: number
  productName: string
  productGrade: string
  successRate: number
  craftLevel: number
  isDwarven: boolean
  ingredientsCount: number
}

export interface StructuredDatabaseBundle {
  schemaVersion: number
  generatedAt: string
  source: {
    id: string
    repoUrl: string
    apiDocsUrl: string
    license: string
    chronicle: string
    ptsEquivalenceWarning: string
  }
  sqlite: {
    totalTables: number
    integrity: string
    foreignKeyErrors: number
  }
  coverage: {
    advertisedVsVerified: Record<string, Record<string, unknown>>
    extraDatasetsImported: Record<string, number>
    beforeVsAfter: Record<string, { before: number; after: number }>
  }
  validation: {
    ok: boolean
    checks: Record<string, number>
  }
  assetResolution: {
    priorityResearchSource: string
    iconMappingReferenceSource: string
    commercialRightsPolicy: string
    stats: Record<string, number>
  }
  conflictsSummary: Record<string, number>
  conflictsSample: StructuredConflict[]
  crossValidationSources: Record<string, string>
  taxonomyTranslations: Record<string, Record<string, Record<string, string>>>
  armorSetsC6: StructuredArmorSet[]
  hennasC6: StructuredHenna[]
  regionsC6: StructuredRegion[]
  huntingZonesC6: StructuredHuntingZone[]
  raidBossesC6: StructuredRaidBoss[]
  recipesCatalogC6: StructuredRecipeSummary[]
}

export const structuredDb = structuredRaw as unknown as StructuredDatabaseBundle

const l2SetByChestId = new Map<number, StructuredArmorSet>()
for (const s of structuredDb.armorSetsC6) {
  const chest = s.pieces.find((p) => p.slot === 'chest')
  if (chest) l2SetByChestId.set(chest.itemId, s)
}

/**
 * Busca P.Def numérico cross-validado (aCis/L2API) a partir dos IDs canônicos das peças de um Armor Set.
 */
export function lookupCrossValidatedSetByPieceIds(pieceIds: Array<number | null>): StructuredArmorSet | null {
  for (const pid of pieceIds) {
    if (typeof pid === 'number' && l2SetByChestId.has(pid)) {
      return l2SetByChestId.get(pid) ?? null
    }
  }
  return null
}
