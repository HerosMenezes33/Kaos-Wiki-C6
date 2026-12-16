import { describe, expect, it } from 'vitest'
import { calculateCrystallization, calculateShotEconomics } from './economicCalculators'
import {
  calcArmorEnchantBonus,
  calculateCharacterStats,
  calcWeaponEnchantBonus,
  loadFormulaConfigStore,
  publishFormulaConfig,
  RETAIL_C6_MODIFIERS,
  revertFormulaConfig,
  simulateCombat,
  type CharacterBuildInput,
} from './formulaEngine'
import { getSoulCrystalPath, SA_GEMSTONE_TABLE_C6 } from './soulCrystalPlanner'
import { compareTeleportRoutes } from './teleportPlanner'

const BASE_DF_LV1: CharacterBuildInput = {
  name: 'Dark Fighter Ref',
  templateId: 'dark-elf-fighter',
  className: 'Abyss Walker',
  level: 1,
  weaponId: 'angel-slayer',
  weaponEnchant: 0,
  specialAbility: 'none',
  armorSetId: 'karmian-robe', // 0 statMods so raw Dark Fighter DEX=34 is preserved!
  armorEnchant: 0,
  jewelEnchant: 0,
  dyes: [],
  activeBuffIds: [],
}

describe('KAOS Formula Engine, Combat Simulator & L2Tools Planners', () => {
  it('matches live L2Tools controlled experiment on Dark Fighter Lv.1 and Lv.76 (Evasion & CP/HP ratio)', () => {
    const lv1 = calculateCharacterStats(BASE_DF_LV1)
    expect(lv1.effectiveStats).toEqual({ str: 41, dex: 34, con: 32, int: 25, wit: 12, men: 26 })
    expect(lv1.stats.hp).toBe(107)
    expect(lv1.stats.cp).toBe(43)
    expect(lv1.stats.evasion).toBe(35)

    const lv76 = calculateCharacterStats({ ...BASE_DF_LV1, level: 76 })
    expect(lv76.stats.evasion).toBe(117) // Exact integer match against L2Tools build-forge Lv.76!
    expect(lv76.stats.hp).toBeGreaterThanOrEqual(1745)
    expect(lv76.stats.hp).toBeLessThanOrEqual(1752)
    expect(lv76.stats.cp).toBeGreaterThanOrEqual(698)
    expect(lv76.stats.cp).toBeLessThanOrEqual(702)
  })

  it('applies exact Interlude C6 weapon and armor enchant tables (safe +3, doubled/tripled over-enchant)', () => {
    // S-Grade Bow: +10 up to +3, +20 from +4 onward
    expect(calcWeaponEnchantBonus('S', 'bow', 3)).toEqual({ pAtkBonus: 30, mAtkBonus: 12 })
    expect(calcWeaponEnchantBonus('S', 'bow', 6)).toEqual({ pAtkBonus: 90, mAtkBonus: 36 })
    // S-Grade Sword: +5 up to +3, +10 from +4 onward
    expect(calcWeaponEnchantBonus('S', 'sword', 4)).toEqual({ pAtkBonus: 25, mAtkBonus: 20 })
    // Armor: +1 per piece up to +3, +3 per piece from +4 onward (4 pieces)
    expect(calcArmorEnchantBonus(3, 4)).toBe(12)
    expect(calcArmorEnchantBonus(6, 4)).toBe(48)
  })

  it('enforces Interlude C6 Dye +5 cap and Fighter/Mystic class restrictions', () => {
    const res = calculateCharacterStats({
      ...BASE_DF_LV1,
      level: 78,
      dyes: [
        { plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 },
        { plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 },
        { plusStat: 'int', minusStat: 'men', plusValue: 4, minusValue: 4 },
      ],
    })
    // +8 STR clamped to +5; +INT rejected on Fighter
    expect(res.effectiveStats.str).toBe(41 + 5)
    expect(res.effectiveStats.int).toBe(25)
    expect(res.dyeWarnings.length).toBeGreaterThanOrEqual(2)
  })

  it('computes traceable breakdowns and progressive PvE/PvP combat simulations (physical & magical)', () => {
    const archer = calculateCharacterStats({
      name: 'Sagittarius',
      templateId: 'human-fighter',
      className: 'Sagittarius',
      level: 78,
      weaponId: 'draconic-bow',
      weaponEnchant: 4,
      specialAbility: 'focus',
      armorSetId: 'draconic-leather',
      armorEnchant: 3,
      jewelEnchant: 3,
      dyes: [{ plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 }],
      activeBuffIds: ['might', 'haste', 'focus', 'death-whisper', 'song-hunter', 'dance-fire'],
    })
    expect(archer.breakdown.length).toBeGreaterThanOrEqual(9)
    expect(archer.stats.pAtk).toBeGreaterThan(1500)

    const physNoShot = simulateCombat({
      attacker: archer,
      target: { name: 'Target', kind: 'npc', level: 78, hp: 5000, pDef: 500, mDef: 400, evasion: 100 },
      attackMode: 'physical',
      useShots: false,
      magicSkillPower: 108,
      shotsPerAttack: 1,
    })
    const physWithShot = simulateCombat({
      attacker: archer,
      target: { name: 'Target', kind: 'npc', level: 78, hp: 5000, pDef: 500, mDef: 400, evasion: 100 },
      attackMode: 'physical',
      useShots: true,
      magicSkillPower: 108,
      shotsPerAttack: 1,
    })
    expect(physWithShot.normalHit).toBeCloseTo(physNoShot.normalHit * 2, -1)
    expect(physWithShot.shotsConsumedToKill).toBeGreaterThan(0)

    const mage = calculateCharacterStats({
      name: 'Archmage',
      templateId: 'human-mystic',
      className: 'Archmage',
      level: 78,
      weaponId: 'arcana-mace',
      weaponEnchant: 4,
      specialAbility: 'acumen',
      armorSetId: 'major-arcana',
      armorEnchant: 3,
      jewelEnchant: 3,
      dyes: [{ plusStat: 'wit', minusStat: 'men', plusValue: 4, minusValue: 4 }],
      activeBuffIds: ['empower', 'acumen', 'dance-mystic'],
    })
    const magicSim = simulateCombat({
      attacker: mage,
      target: { name: 'Target', kind: 'player', level: 78, hp: 6000, pDef: 900, mDef: 750, evasion: 110 },
      attackMode: 'magical',
      useShots: true,
      magicSkillPower: 108,
      shotsPerAttack: 1,
    })
    expect(magicSim.criticalHit).toBe(magicSim.normalHit * RETAIL_C6_MODIFIERS.magicCritMultiplier)
  })

  it('finds cheapest vs fewest-hops Gatekeeper routes and honors Lv<=40 retail free teleport', () => {
    const cmp = compareTeleportRoutes('giran', 'goddard', { playerLevel: 76 })
    expect(cmp.cheapest.found).toBe(true)
    expect(cmp.fewestHops.found).toBe(true)
    expect(cmp.fewestHops.hops).toBe(1) // Direct Giran -> Goddard (63,000 Adena)
    expect(cmp.fewestHops.totalCostAdena).toBe(63000)
    expect(cmp.cheapest.totalCostAdena).toBeLessThan(25000) // Via Hunters -> Aden -> Goddard (18,100 Adena)
    expect(cmp.adenaSavings).toBe(63000 - cmp.cheapest.totalCostAdena)

    const newbie = compareTeleportRoutes('giran', 'goddard', { playerLevel: 35 })
    expect(newbie.cheapest.totalCostAdena).toBe(0)
  })

  it('plans Soul Crystal 10->13 with verified Zaken OpenAPI entry and S-Grade 82 Gemstones', () => {
    const path = getSoulCrystalPath(10, 13)
    expect(path).toHaveLength(3)
    expect(path[0].recommendedTargets.some((t) => t.npcId === 29022 && t.name === 'Zaken')).toBe(true)
    const sRow = SA_GEMSTONE_TABLE_C6.find((r) => r.grade === 'S')
    expect(sRow?.requiredStage).toBe(13)
    expect(sRow?.gemstoneQtyRange).toContain('82')
  })

  it('calculates exact SS-D craft economics without inventing market prices', () => {
    const noMarket = calculateShotEconomics({
      recipeId: 'ss-d',
      targetShots: 156,
      ownedCrystals: 0,
      crystalUnitPriceAdena: 650,
      oreUnitPriceAdena: null,
      castleTaxPct: 10,
      marketSellPricePerShot: null,
    })
    expect(noMarket.totalShotsProduced).toBe(156)
    expect(noMarket.effectiveOreUnitPrice).toBe(275) // 250 * 1.10 (matches L2Tools Helvetia Giran 10% tax!)
    expect(noMarket.totalCraftCostAdena).toBe(650 + 3 * 275) // 1475 Adena
    expect(noMarket.recommendation).toBe('price-missing')
    expect(noMarket.marginPct).toBeNull()

    const withMarket = calculateShotEconomics({
      recipeId: 'ss-d',
      targetShots: 156,
      ownedCrystals: 0,
      crystalUnitPriceAdena: 650,
      oreUnitPriceAdena: null,
      castleTaxPct: 10,
      marketSellPricePerShot: 12,
    })
    expect(withMarket.recommendation).toBe('craft')
    expect(withMarket.netProfitAdena).toBe(156 * 12 - 1475)

    const cryst = calculateCrystallization({
      itemName: 'Test Item',
      grade: 'C',
      crystalCount: 100,
      itemBuyPriceAdena: 250000,
      marketCrystalPriceAdena: 3000,
    })
    expect(cryst.costPerCrystal).toBe(2500)
    expect(cryst.profitAdena).toBe(50000)
  })

  it('supports Admin Formula Config Draft -> Publish -> Revert lifecycle', () => {
    const initial = loadFormulaConfigStore()
    const edited = {
      ...initial,
      draft: {
        ...initial.draft,
        modifiers: { ...initial.draft.modifiers, safeEnchantWeapon: 4, profileName: 'Custom 4x' },
      },
    }
    const pub = publishFormulaConfig(edited)
    expect(pub.published.version).toBe(initial.published.version + 1)
    expect(pub.published.modifiers.safeEnchantWeapon).toBe(4)

    const rev = revertFormulaConfig(pub)
    expect(rev.published.version).toBe(initial.published.version)
    expect(rev.published.modifiers.safeEnchantWeapon).toBe(3)
  })
})
