import { describe, expect, it } from 'vitest'
import mechanicsJson from '../data/mechanics.json'
import { calcCombatShotsC6, calcEnchantC6, calcPartyExpC6 } from './mechanicsMath'

describe('calculadoras matemáticas verificadas de Interlude C6', () => {
  it('calcula enchant seguro (+3 / +4 fullbody) e probabilidade acumulada', () => {
    expect(calcEnchantC6(3, 'weapon-fighter', 66)).toMatchObject({ safeLimit: 3, riskySteps: 0, cumulativeSuccessPct: 100 })
    expect(calcEnchantC6(4, 'fullbody', 66)).toMatchObject({ safeLimit: 4, riskySteps: 0, cumulativeSuccessPct: 100 })
    expect(calcEnchantC6(5, 'weapon-fighter', 50)).toMatchObject({ safeLimit: 3, riskySteps: 2, cumulativeSuccessPct: 25, expectedAttempts: 4 })
  })

  it('calcula multiplicadores de Soulshot, Spiritshot, Blessed e Crítico C6', () => {
    expect(calcCombatShotsC6(500, 600, 'soulshot', false)).toMatchObject({ effectivePAtk: 1000, physicalDamageMult: 2, magicDamageMult: 1 })
    expect(calcCombatShotsC6(500, 600, 'soulshot', true)).toMatchObject({ effectivePAtk: 1000, physicalDamageMult: 4 })
    expect(calcCombatShotsC6(500, 600, 'spiritshot', false)).toMatchObject({ effectiveMAtk: 1200, magicDamageMult: 1.414 })
    expect(calcCombatShotsC6(500, 600, 'blessed-spiritshot', false)).toMatchObject({ effectiveMAtk: 2400, magicDamageMult: 2 })
  })

  it('calcula bônus de EXP em party e penalidade de nível C6', () => {
    expect(calcPartyExpC6(10000, 2, 0)).toMatchObject({ partyBonusPct: 30, levelPenaltyFactor: 1, totalPartyExp: 13000, expPerMember: 6500 })
    expect(calcPartyExpC6(10000, 1, 15)).toMatchObject({ levelPenaltyFactor: 0, totalPartyExp: 0 })
  })
})

describe('auditoria de qualidade da base Game Mechanics (ob-igre)', () => {
  it('comprova links HTML = artigos da API, zero mojibake, zero cirílico e métricas honestas', () => {
    expect(mechanicsJson.audit.pagesDiscovered).toBe(11)
    expect(mechanicsJson.audit.htmlArticleLinksFound).toBe(mechanicsJson.audit.articlesFound)
    expect(mechanicsJson.audit.articlesProcessed).toBe(129)
    expect(mechanicsJson.audit.sourceAuthorizedImagesStoredLocally).toBe(0)
    expect(mechanicsJson.audit.projectOwnedUiPlaceholders).toBe(3)

    for (const art of mechanicsJson.articles) {
      expect(art.titlePt).not.toBe(art.titleEn)
      expect(art.titlePt).not.toMatch(/[\u0400-\u04ff]/)
      expect(art.summaryPt).not.toMatch(/[\u0400-\u04ff]/)
      expect(art.summaryPt).not.toMatch(/Ã[\x80-\xbf]|Ð[\x80-\xbf]/)
    }
  })
})
