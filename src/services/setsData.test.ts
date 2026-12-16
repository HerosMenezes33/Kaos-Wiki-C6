import { describe, expect, it } from 'vitest'
import { allArmorSets, armorSetsBundle, compareArmorSets, computeSetPDefTotal, getArmorSetBySlug } from './setsData'

describe('setsData — Armor Sets Interlude C6 (51 canônicos reconciliados)', () => {
  it('carrega 51 Armor Sets canônicos C6 sem Outro, sem mojibake e sem bônus numéricos soltos', () => {
    expect(armorSetsBundle.audit.ok).toBe(true)
    expect(allArmorSets.length).toBe(51)
    expect(allArmorSets.filter((s) => s.armorType === 'Outro').length).toBe(0)

    for (const set of allArmorSets) {
      expect(set.chronicle).toBe('Interlude C6')
      expect(set.nameEn).not.toMatch(/Ã|Ð|Â/)
      expect(set.pieces.length).toBeGreaterThan(0)
      for (const b of set.setBonuses) {
        expect(b).not.toMatch(/^\s*\+?\d+\s*$/)
      }
    }
  })

  it('corrige Chain Mail Set (Chain Hood em Cabeça, P.Def real e bônus válidos)', () => {
    const chain = getArmorSetBySlug('chain-mail-set')
    expect(chain).toBeDefined()
    const hood = chain!.pieces.find((p) => p.itemId === 2413)
    expect(hood?.slot).toBe('Cabeça')
    expect(Number(hood?.pDef)).toBe(47)
    expect(computeSetPDefTotal(chain!, false)).toBe(242)
    expect(chain!.setBonuses.length).toBeGreaterThan(0)
  })

  it('resolve Imperial Crusader e Draconic com IDs oficiais, recipes vinculados e P.Def real aCis C6', () => {
    const ic = getArmorSetBySlug('imperial-crusader-heavy-armor-set')
    const drac = getArmorSetBySlug('draconic-leather-light-armor-set')
    expect(ic).toBeDefined()
    expect(drac).toBeDefined()
    expect(ic!.grade).toBe('S')
    expect(ic!.pieces.length).toBe(6)
    expect(ic!.pieces.some((p) => p.itemId === 6373)).toBe(true)
    expect(ic!.pieces.some((p) => (p.recipes?.length ?? 0) > 0)).toBe(true)

    const pDefNoShield = computeSetPDefTotal(ic!, false)
    const pDefWithShield = computeSetPDefTotal(ic!, true)
    expect(pDefNoShield).toBe(526)
    expect(pDefWithShield).toBe(816)

    const diff = compareArmorSets(drac!, ic!)
    expect(diff.pDefDelta).toBe(pDefNoShield - computeSetPDefTotal(drac!, false))
    expect(diff.onlyRightBonuses.length).toBeGreaterThan(0)
  })
})
