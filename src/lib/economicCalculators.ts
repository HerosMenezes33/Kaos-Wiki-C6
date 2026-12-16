/**
 * KAOS Economic Calculators — Soulshots, Spiritshots, Blessed Spiritshots & Cristalização (Interlude C6)
 *
 * Regras obrigatórias:
 * - Receitas oficiais Interlude C6 (validadas contra aCis + experimento ao vivo L2Tools /ss-craft-cost).
 * - NUNCA inventa preços de mercado: se o usuário não informar preço de venda ou de compra, exibe explicitamente ausência de preço.
 */

export type ShotKind = 'soulshot' | 'spiritshot' | 'blessed-spiritshot'
export type ShotGrade = 'D' | 'C' | 'B' | 'A' | 'S'

export interface ShotCraftRecipeC6 {
  id: string
  name: string
  kind: ShotKind
  grade: ShotGrade
  crystalGrade: ShotGrade
  crystalsPerCraft: number
  oreType: 'Soul Ore' | 'Spirit Ore'
  orePerCraft: number
  yieldPerCraft: number
  mpPerCraft: number
  npcBaseOrePriceAdena: number
}

/**
 * Tabela oficial Interlude C6 de fabricação de Shots (Warsmith / Artisan).
 * SS-D (1 Crystal D + 3 Soul Ore -> 156 shots, 40 MP) verificado 1:1 com L2Tools /interlude/tools/ss-craft-cost.
 */
export const INTERLUDE_SHOT_RECIPES: ShotCraftRecipeC6[] = [
  // Soulshots
  { id: 'ss-d', name: 'Soulshot: D-Grade', kind: 'soulshot', grade: 'D', crystalGrade: 'D', crystalsPerCraft: 1, oreType: 'Soul Ore', orePerCraft: 3, yieldPerCraft: 156, mpPerCraft: 40, npcBaseOrePriceAdena: 250 },
  { id: 'ss-c', name: 'Soulshot: C-Grade', kind: 'soulshot', grade: 'C', crystalGrade: 'C', crystalsPerCraft: 1, oreType: 'Soul Ore', orePerCraft: 15, yieldPerCraft: 476, mpPerCraft: 60, npcBaseOrePriceAdena: 250 },
  { id: 'ss-b', name: 'Soulshot: B-Grade', kind: 'soulshot', grade: 'B', crystalGrade: 'B', crystalsPerCraft: 1, oreType: 'Soul Ore', orePerCraft: 54, yieldPerCraft: 450, mpPerCraft: 80, npcBaseOrePriceAdena: 250 },
  { id: 'ss-a', name: 'Soulshot: A-Grade', kind: 'soulshot', grade: 'A', crystalGrade: 'A', crystalsPerCraft: 1, oreType: 'Soul Ore', orePerCraft: 36, yieldPerCraft: 300, mpPerCraft: 100, npcBaseOrePriceAdena: 250 },
  { id: 'ss-s', name: 'Soulshot: S-Grade', kind: 'soulshot', grade: 'S', crystalGrade: 'S', crystalsPerCraft: 1, oreType: 'Soul Ore', orePerCraft: 40, yieldPerCraft: 350, mpPerCraft: 120, npcBaseOrePriceAdena: 250 },
  // Spiritshots
  { id: 'sps-d', name: 'Spiritshot: D-Grade', kind: 'spiritshot', grade: 'D', crystalGrade: 'D', crystalsPerCraft: 1, oreType: 'Spirit Ore', orePerCraft: 3, yieldPerCraft: 100, mpPerCraft: 40, npcBaseOrePriceAdena: 400 },
  { id: 'sps-c', name: 'Spiritshot: C-Grade', kind: 'spiritshot', grade: 'C', crystalGrade: 'C', crystalsPerCraft: 1, oreType: 'Spirit Ore', orePerCraft: 15, yieldPerCraft: 300, mpPerCraft: 60, npcBaseOrePriceAdena: 400 },
  { id: 'sps-b', name: 'Spiritshot: B-Grade', kind: 'spiritshot', grade: 'B', crystalGrade: 'B', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 54, yieldPerCraft: 500, mpPerCraft: 80, npcBaseOrePriceAdena: 400 },
  { id: 'sps-a', name: 'Spiritshot: A-Grade', kind: 'spiritshot', grade: 'A', crystalGrade: 'A', crystalsPerCraft: 1, oreType: 'Spirit Ore', orePerCraft: 36, yieldPerCraft: 200, mpPerCraft: 100, npcBaseOrePriceAdena: 400 },
  { id: 'sps-s', name: 'Spiritshot: S-Grade', kind: 'spiritshot', grade: 'S', crystalGrade: 'S', crystalsPerCraft: 1, oreType: 'Spirit Ore', orePerCraft: 40, yieldPerCraft: 200, mpPerCraft: 120, npcBaseOrePriceAdena: 400 },
  // Blessed Spiritshots
  { id: 'bsps-d', name: 'Blessed Spiritshot: D-Grade', kind: 'blessed-spiritshot', grade: 'D', crystalGrade: 'D', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 8, yieldPerCraft: 100, mpPerCraft: 60, npcBaseOrePriceAdena: 400 },
  { id: 'bsps-c', name: 'Blessed Spiritshot: C-Grade', kind: 'blessed-spiritshot', grade: 'C', crystalGrade: 'C', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 30, yieldPerCraft: 200, mpPerCraft: 80, npcBaseOrePriceAdena: 400 },
  { id: 'bsps-b', name: 'Blessed Spiritshot: B-Grade', kind: 'blessed-spiritshot', grade: 'B', crystalGrade: 'B', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 16, yieldPerCraft: 100, mpPerCraft: 100, npcBaseOrePriceAdena: 400 },
  { id: 'bsps-a', name: 'Blessed Spiritshot: A-Grade', kind: 'blessed-spiritshot', grade: 'A', crystalGrade: 'A', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 70, yieldPerCraft: 200, mpPerCraft: 120, npcBaseOrePriceAdena: 400 },
  { id: 'bsps-s', name: 'Blessed Spiritshot: S-Grade', kind: 'blessed-spiritshot', grade: 'S', crystalGrade: 'S', crystalsPerCraft: 2, oreType: 'Spirit Ore', orePerCraft: 50, yieldPerCraft: 200, mpPerCraft: 150, npcBaseOrePriceAdena: 400 },
]

export interface ShotEconomicsInput {
  recipeId: string
  targetShots: number
  ownedCrystals: number
  crystalUnitPriceAdena: number | null
  oreUnitPriceAdena: number | null
  castleTaxPct: number
  marketSellPricePerShot: number | null
}

export interface ShotEconomicsResult {
  recipe: ShotCraftRecipeC6
  craftsNeeded: number
  totalShotsProduced: number
  totalCrystalsNeeded: number
  crystalsToBuy: number
  totalOreNeeded: number
  totalMpRequired: number
  effectiveOreUnitPrice: number
  totalCraftCostAdena: number | null
  costPerShotAdena: number | null
  grossRevenueAdena: number | null
  netProfitAdena: number | null
  marginPct: number | null
  recommendation: 'craft' | 'buy' | 'neutral' | 'price-missing'
  priceNote: string
}

export function calculateShotEconomics(input: ShotEconomicsInput): ShotEconomicsResult {
  const recipe = INTERLUDE_SHOT_RECIPES.find((r) => r.id === input.recipeId) ?? INTERLUDE_SHOT_RECIPES[0]
  const target = Math.max(1, Math.floor(input.targetShots))
  const craftsNeeded = Math.max(1, Math.ceil(target / recipe.yieldPerCraft))
  const totalShotsProduced = craftsNeeded * recipe.yieldPerCraft
  const totalCrystalsNeeded = craftsNeeded * recipe.crystalsPerCraft
  const owned = Math.max(0, Math.floor(input.ownedCrystals))
  const crystalsToBuy = Math.max(0, totalCrystalsNeeded - owned)
  const totalOreNeeded = craftsNeeded * recipe.orePerCraft
  const totalMpRequired = craftsNeeded * recipe.mpPerCraft

  // NPC Ore base price + Castle Tax (e.g., 250 * 1.10 = 275 Adena in Giran 10% tax, matching L2Tools!)
  const tax = Math.max(0, Math.min(25, input.castleTaxPct))
  const effectiveOreUnitPrice =
    input.oreUnitPriceAdena !== null && input.oreUnitPriceAdena > 0
      ? input.oreUnitPriceAdena
      : Math.round(recipe.npcBaseOrePriceAdena * (1 + tax / 100))

  if (input.crystalUnitPriceAdena === null || input.crystalUnitPriceAdena <= 0) {
    return {
      recipe,
      craftsNeeded,
      totalShotsProduced,
      totalCrystalsNeeded,
      crystalsToBuy,
      totalOreNeeded,
      totalMpRequired,
      effectiveOreUnitPrice,
      totalCraftCostAdena: null,
      costPerShotAdena: null,
      grossRevenueAdena: null,
      netProfitAdena: null,
      marginPct: null,
      recommendation: 'price-missing',
      priceNote: 'Informe o preço real do Crystal no seu servidor (não inventamos preços de mercado).',
    }
  }

  const totalCraftCostAdena = Math.round(crystalsToBuy * input.crystalUnitPriceAdena + totalOreNeeded * effectiveOreUnitPrice)
  const fullReplacementCost = Math.round(totalCrystalsNeeded * input.crystalUnitPriceAdena + totalOreNeeded * effectiveOreUnitPrice)
  const costPerShotAdena = Number((fullReplacementCost / totalShotsProduced).toFixed(2))

  if (input.marketSellPricePerShot === null || input.marketSellPricePerShot <= 0) {
    return {
      recipe,
      craftsNeeded,
      totalShotsProduced,
      totalCrystalsNeeded,
      crystalsToBuy,
      totalOreNeeded,
      totalMpRequired,
      effectiveOreUnitPrice,
      totalCraftCostAdena,
      costPerShotAdena,
      grossRevenueAdena: null,
      netProfitAdena: null,
      marginPct: null,
      recommendation: 'price-missing',
      priceNote: `Custo econômico calculado (${costPerShotAdena} Adena/shot). Informe o preço de mercado para calcular margem e Compra vs Fabricação.`,
    }
  }

  const grossRevenueAdena = Math.round(totalShotsProduced * input.marketSellPricePerShot)
  const netProfitAdena = grossRevenueAdena - fullReplacementCost
  const marginPct = Number(((netProfitAdena / Math.max(1, fullReplacementCost)) * 100).toFixed(2))
  const recommendation: ShotEconomicsResult['recommendation'] =
    netProfitAdena > 0 ? 'craft' : netProfitAdena < 0 ? 'buy' : 'neutral'

  return {
    recipe,
    craftsNeeded,
    totalShotsProduced,
    totalCrystalsNeeded,
    crystalsToBuy,
    totalOreNeeded,
    totalMpRequired,
    effectiveOreUnitPrice,
    totalCraftCostAdena,
    costPerShotAdena,
    grossRevenueAdena,
    netProfitAdena,
    marginPct,
    recommendation,
    priceNote:
      recommendation === 'craft'
        ? `Fabricar compensa: economia/lucro de ${netProfitAdena.toLocaleString('pt-BR')} Adena (+${marginPct}%).`
        : recommendation === 'buy'
          ? `Comprar pronto compensa: fabricar custa ${Math.abs(netProfitAdena).toLocaleString('pt-BR')} Adena a mais (${marginPct}%).`
          : 'Empate técnico entre comprar pronto e fabricar.',
  }
}

export interface CrystallizationInput {
  itemName: string
  grade: ShotGrade
  itemBuyPriceAdena: number | null
  crystalCount: number
  marketCrystalPriceAdena: number | null
}

export interface CrystallizationResult {
  itemName: string
  grade: ShotGrade
  crystalCount: number
  costPerCrystal: number | null
  totalMarketValue: number | null
  profitAdena: number | null
  profitable: boolean | null
}

export function calculateCrystallization(input: CrystallizationInput): CrystallizationResult {
  const count = Math.max(1, Math.floor(input.crystalCount))
  const costPerCrystal =
    input.itemBuyPriceAdena !== null && input.itemBuyPriceAdena > 0
      ? Number((input.itemBuyPriceAdena / count).toFixed(2))
      : null
  const totalMarketValue =
    input.marketCrystalPriceAdena !== null && input.marketCrystalPriceAdena > 0
      ? Math.round(count * input.marketCrystalPriceAdena)
      : null
  const profitAdena =
    totalMarketValue !== null && input.itemBuyPriceAdena !== null && input.itemBuyPriceAdena > 0
      ? totalMarketValue - input.itemBuyPriceAdena
      : null
  return {
    itemName: input.itemName,
    grade: input.grade,
    crystalCount: count,
    costPerCrystal,
    totalMarketValue,
    profitAdena,
    profitable: profitAdena === null ? null : profitAdena > 0,
  }
}
