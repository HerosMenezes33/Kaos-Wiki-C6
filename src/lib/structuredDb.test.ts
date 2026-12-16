import { describe, expect, it } from 'vitest'
import { getSearchIndexStats, smartSearch } from './smartSearch'
import { lookupCrossValidatedSetByPieceIds, structuredDb } from '../services/structuredDbData'

describe('Structured Database Integration (L2API / aCis Interlude C6)', () => {
  it('confirma as contagens reais importadas e a divergência documental spawns (40.878) vs drops/spoils (29.531)', () => {
    expect(structuredDb.sqlite.integrity).toBe('ok')
    expect(structuredDb.sqlite.foreignKeyErrors).toBe(0)
    expect(structuredDb.sqlite.totalTables).toBeGreaterThanOrEqual(45)
    expect(structuredDb.validation.ok).toBe(true)

    const adv = structuredDb.coverage.advertisedVsVerified as Record<string, Record<string, number>>
    expect(adv.items.verifiedImported).toBe(9206)
    expect(adv.npcs.verifiedImported).toBe(6472)
    expect(adv.monsters.verifiedImported).toBe(3150)
    expect(adv.dropsAndSpoils.verifiedImported).toBe(29531)
    expect(adv.dropsAndSpoils.spawnsVerifiedImported).toBe(40878)
    expect(adv.quests.verifiedImported).toBe(329)
    expect(adv.classes.verifiedImported).toBe(89)
    expect(adv.armorSets.verifiedImported).toBe(51)
    expect(adv.armorSets.withNumericPDef).toBe(51)
    expect(adv.hennas.verifiedImported).toBe(180)
    expect(adv.locations.verifiedImported).toBe(209)
    expect(adv.regions.verifiedImported).toBe(19)
  })

  it('reindexa Smart Search com Hennas, Raid Bosses, Regiões e Recipes expandidas C6', () => {
    const stats = getSearchIndexStats()
    expect(stats.totalDocuments).toBeGreaterThan(4000)

    const hennaRes = smartSearch('Symbol of Strength')
    expect(hennaRes.hits.some((h) => h.kind === 'Henna')).toBe(true)

    const raidRes = smartSearch('Antharas')
    expect(raidRes.hits.some((h) => h.kind === 'Raid Boss')).toBe(true)

    const regionRes = smartSearch('Town of Giran')
    expect(regionRes.hits.some((h) => h.kind === 'Região')).toBe(true)
  })

  it('fornece P.Def numérico cross-validado via aCis/L2API para Armor Sets sem sobrescrever PMfun', () => {
    // Blue Wolf Breastplate (ID 358) -> Heavy Blue Wolf Set
    const matched = lookupCrossValidatedSetByPieceIds([358, 2380, 2416, 2439])
    expect(matched).not.toBeNull()
    expect(matched!.totalArmorPDef).toBeGreaterThan(200)
  })

  it('mantém Asset Resolver com Vindication como prioridade #1 e taxonomia traduzida nos 4 idiomas', () => {
    expect(structuredDb.assetResolution.priorityResearchSource).toContain('vindication')
    expect(structuredDb.assetResolution.stats.itemsWithIconRef).toBe(9173)
    expect(structuredDb.taxonomyTranslations.grades.S['ru-RU']).toBe('Ранг S')
    expect(structuredDb.taxonomyTranslations.grades.S['es-ES']).toBe('Grado S')
  })
})
