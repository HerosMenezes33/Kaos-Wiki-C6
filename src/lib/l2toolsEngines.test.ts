import { describe, expect, it } from 'vitest'
import {
  AUGMENT_COST_RULES_C6,
  calculateAugmentationCost,
  filterAugmentationSkills,
  INTERLUDE_LIFE_STONES,
} from './augmentationEngineC6'
import { calculateShotEconomics, INTERLUDE_SHOT_RECIPES } from './economicCalculators'
import {
  CURATED_SYSTEM_MSG_PACKS,
  exportSystemMsgTsv,
  l2BgrToRgbHex,
  parseImportedSystemMsgJson,
  rgbHexToL2Bgr,
  sanitizeHexColor,
  sanitizeSystemMessageText,
} from './messageEngineC6'
import { compareMobsC6 } from './mobComparatorEngineC6'
import { computeRecipeStockWithNoDoubleCount } from './recipeStockEngine'
import { compareTeleportRoutes } from './teleportPlanner'
import {
  createEmptyTierPlacement,
  INTERLUDE_3RD_CLASSES_C6,
  moveClassRankStep,
  parseTierListJson,
  setClassTier,
} from './tierListEngine'
import { calculateXpJourney, INTERLUDE_C6_XP_TABLE, LEVEL_80_TOTAL_XP } from './xpCurveC6'

describe('KAOS L2Tools Engines — Mathematical & Security Verification (C6)', () => {
  describe('L2T-012: XP Curve Engine C6', () => {
    it('has strictly increasing verified cumulative XP across levels 1..80 ending at 4,200,000,000', () => {
      expect(INTERLUDE_C6_XP_TABLE).toHaveLength(80)
      expect(INTERLUDE_C6_XP_TABLE[0].totalXp).toBe(0)
      expect(INTERLUDE_C6_XP_TABLE[79].totalXp).toBe(LEVEL_80_TOTAL_XP)
      expect(LEVEL_80_TOTAL_XP).toBe(4_200_000_000)
      for (let i = 1; i < INTERLUDE_C6_XP_TABLE.length; i++) {
        expect(INTERLUDE_C6_XP_TABLE[i].totalXp).toBeGreaterThan(INTERLUDE_C6_XP_TABLE[i - 1].totalXp)
        expect(INTERLUDE_C6_XP_TABLE[i - 1].xpToNext).toBe(
          INTERLUDE_C6_XP_TABLE[i].totalXp - INTERLUDE_C6_XP_TABLE[i - 1].totalXp,
        )
      }
    })

    it('calculates exact remaining XP, mobs needed, time estimate, and guards edge inputs', () => {
      const journey = calculateXpJourney({
        fromLevel: 76,
        fromPct: 50,
        toLevel: 78,
        serverXpRate: 5,
        xpPerMob: 10_000,
        killsPerMinute: 4,
      })
      const lv76 = INTERLUDE_C6_XP_TABLE[75]
      const expectedStart = Math.round(lv76.totalXp + lv76.xpToNext * 0.5)
      const expectedRem = INTERLUDE_C6_XP_TABLE[77].totalXp - expectedStart
      expect(journey.xpRemainingBase).toBe(expectedRem)
      expect(journey.effectiveXpPerMob).toBe(50_000)
      expect(journey.mobsNeeded).toBe(Math.ceil(expectedRem / 50_000))
      expect(journey.estimatedMinutes).toBe(Math.ceil(journey.mobsNeeded! / 4))
      expect(journey.classification).toBe('VERIFIED')

      // Edge cases: invalid/negative/out-of-bounds
      const edge = calculateXpJourney({
        fromLevel: -5,
        fromPct: 250,
        toLevel: 0,
        serverXpRate: -10,
        xpPerMob: 0,
        killsPerMinute: -1,
      })
      expect(edge.fromLevel).toBe(1)
      expect(edge.toLevel).toBe(1)
      expect(edge.xpRemainingBase).toBe(0)
      expect(edge.mobsNeeded).toBeNull()
      expect(edge.estimatedMinutes).toBeNull()
    })
  })

  describe('L2T-004: Augmentation Engine C6', () => {
    it('exposes all 40 canonical Interlude C6 Life Stones (8723..8762) and never fabricates prices or RNG %', () => {
      expect(INTERLUDE_LIFE_STONES).toHaveLength(40)
      expect(INTERLUDE_LIFE_STONES[0].itemId).toBe(8723)
      expect(INTERLUDE_LIFE_STONES[39].itemId).toBe(8762)

      const missing = calculateAugmentationCost({
        weaponGrade: 'S',
        attempts: 10,
        lifeStonePriceAdena: null,
        gemstonePriceAdena: 45_000,
        includeRemovalFee: true,
      })
      expect(missing.totalGemstones).toBe(250) // 10 * 25 Gemstone C
      expect(missing.totalEstimatedAdena).toBeNull()
      expect(missing.missingPriceReason).toBeTruthy()

      const priced = calculateAugmentationCost({
        weaponGrade: 'S',
        attempts: 10,
        lifeStonePriceAdena: 5_000_000,
        gemstonePriceAdena: 50_000,
        includeRemovalFee: true,
      })
      expect(priced.totalRemovalAdena).toBe(9 * AUGMENT_COST_RULES_C6.S.removalAdenaEstimate)
      expect(priced.totalEstimatedAdena).toBe(10 * 5_000_000 + 250 * 50_000 + priced.totalRemovalAdena)

      const skills = filterAugmentationSkills({ kind: 'active', lifeStoneLevel: 76 })
      expect(skills.length).toBeGreaterThan(5)
      expect(skills.every((s) => s.probabilityClassification === 'UNKNOWN')).toBe(true)
    })
  })

  describe('L2T-005: Mob Comparator Engine C6', () => {
    it('compares mobs accurately and highlights best XP/HP, SP/HP and lowest P.Def', () => {
      const res = compareMobsC6(
        [
          { id: 1, name: 'Mob A', level: 70, hp: 4000, exp: 8000, sp: 800, pAtk: 500, pDef: 420, mAtk: 200, mDef: 300, dropsCount: 5, spoilsCount: 2 },
          { id: 2, name: 'Mob B', level: 72, hp: 2000, exp: 7000, sp: 900, pAtk: 450, pDef: 310, mAtk: 220, mDef: 280, dropsCount: 4, spoilsCount: 5 },
        ],
        { xpRate: 3, spRate: 2 },
      )
      expect(res.mobs[0].xpPerHp).toBe(6) // (8000*3)/4000
      expect(res.mobs[1].xpPerHp).toBe(10.5) // (7000*3)/2000
      expect(res.bestByMetric.highestXpPerHpId).toBe(2)
      expect(res.bestByMetric.highestSpPerHpId).toBe(2)
      expect(res.bestByMetric.highestExpId).toBe(1)
      expect(res.bestByMetric.lowestPDefId).toBe(2)
      expect(res.bestByMetric.mostSpoilsId).toBe(2)
    })
  })

  describe('L2T-006 + L2T-007: Message Studio & Security Sanitization', () => {
    it('strips XSS/script payloads and converts RGB <-> L2 BGR hex accurately', () => {
      const dirty = `<script>alert('xss')</script><img src=x onerror=alert(1)>You hit for $s1! javascript:void(0)`
      const clean = sanitizeSystemMessageText(dirty)
      expect(clean).not.toContain('<script')
      expect(clean).not.toContain('<img')
      expect(clean).not.toContain('javascript:')
      expect(clean).toContain('You hit for $s1!')

      expect(sanitizeHexColor('not-a-color', '#AABBCC')).toBe('#AABBCC')
      expect(rgbHexToL2Bgr('#112233')).toBe('332211')
      expect(l2BgrToRgbHex('332211')).toBe('#112233')

      const tsv = exportSystemMsgTsv(CURATED_SYSTEM_MSG_PACKS[0].entries)
      expect(tsv.split('\n').length).toBe(CURATED_SYSTEM_MSG_PACKS[0].entries.length + 1)

      const imported = parseImportedSystemMsgJson(
        JSON.stringify([{ id: 44, label: '<b>Crit</b>', channel: 'combat', template: '<svg onload=evil()>CRIT $s1', colorHex: '#ff00aa', onScreen: true }]),
      )
      expect(imported.ok).toBe(true)
      if (imported.ok) {
        expect(imported.entries[0].label).toBe('Crit')
        expect(imported.entries[0].template).toBe('CRIT $s1')
        expect(imported.entries[0].colorHex).toBe('#FF00AA')
      }
    })
  })

  describe('L2T-008: Recipe Stock Engine (Zero Double-Counting)', () => {
    it('deducts owned intermediate stock BEFORE expanding child raw materials', () => {
      const queue = [
        {
          recipeId: 'draconic-bow',
          name: 'Draconic Bow',
          quantity: 1,
          ingredients: [
            {
              itemId: 'steel',
              name: 'Steel',
              quantity: 20,
              subIngredients: [
                { itemId: 'iron-ore', name: 'Iron Ore', quantity: 5 },
                { itemId: 'coal', name: 'Coal', quantity: 5 },
              ],
            },
          ],
        },
      ]
      // Own 12 Steel -> only 8 Steel missing -> only 40 Iron Ore & 40 Coal needed (NOT 100!)
      const res = computeRecipeStockWithNoDoubleCount(queue, { steel: 12, 'iron-ore': 10 })
      const steel = res.intermediates.find((i) => i.itemId === 'steel')!
      const iron = res.rawMaterials.find((r) => r.itemId === 'iron-ore')!
      const coal = res.rawMaterials.find((r) => r.itemId === 'coal')!

      expect(steel.grossRequired).toBe(20)
      expect(steel.ownedUsed).toBe(12)
      expect(steel.netMissing).toBe(8)
      expect(iron.grossRequired).toBe(40)
      expect(iron.ownedUsed).toBe(10)
      expect(iron.netMissing).toBe(30)
      expect(coal.grossRequired).toBe(40)
      expect(coal.netMissing).toBe(40)
    })
  })

  describe('L2T-011: Tier List Engine (31 3rd Classes)', () => {
    it('supports full keyboard rank stepping and safe JSON import/export', () => {
      expect(INTERLUDE_3RD_CLASSES_C6).toHaveLength(31)
      let map = createEmptyTierPlacement()
      map = setClassTier(map, 'sagittarius', 'S')
      expect(map.sagittarius).toBe('S')
      map = moveClassRankStep(map, 'sagittarius', 1)
      expect(map.sagittarius).toBe('A')

      const parsed = parseTierListJson(JSON.stringify({ context: 'mass-pvp', placements: { sagittarius: 'S', fakeId: 'S' } }))
      expect(parsed.ok).toBe(true)
      if (parsed.ok) {
        expect(parsed.context).toBe('mass-pvp')
        expect(parsed.placements.sagittarius).toBe('S')
        expect('fakeId' in parsed.placements).toBe(false)
      }
    })
  })

  describe('L2T-009 & L2T-010: Existing Shot Economics & Teleport Graph Invariants', () => {
    it('validates all 15 C6 shot recipes and Teleport cheapest vs fewest hops', () => {
      expect(INTERLUDE_SHOT_RECIPES).toHaveLength(15)
      const shot = calculateShotEconomics({
        recipeId: 'ss-d',
        targetShots: 1000,
        ownedCrystals: 0,
        crystalUnitPriceAdena: 650,
        oreUnitPriceAdena: null,
        castleTaxPct: 10,
        marketSellPricePerShot: 12,
      })
      expect(shot.craftsNeeded).toBe(7)
      expect(shot.effectiveOreUnitPrice).toBe(275) // 250 * 1.10
      expect(shot.recommendation).toBe('craft')

      const tp = compareTeleportRoutes('giran', 'goddard', { playerLevel: 76 })
      expect(tp.cheapest.found).toBe(true)
      expect(tp.cheapest.totalCostAdena).toBeLessThan(tp.fewestHops.totalCostAdena)
      expect(tp.adenaSavings).toBeGreaterThan(0)
    })
  })
})
