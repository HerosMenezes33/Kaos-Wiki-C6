import { atlasDatabase, expandCraftTree, getRecipeIngredients } from '../services/platformData'

/**
 * Craft Workshop Engine (Seção 55) — Separado do Recipes Crafter (/side).
 * - Multirreceitas simultâneas compartilhando estoque próprio (sem dupla contagem).
 * - Grafo de dependências: Matérias-primas → Componentes intermediários → Itens finais.
 * - Preço desconhecido (null) NUNCA é tratado como 0!
 * - Separa custo de aquisição, valor do estoque próprio, taxa de craft, custo/tentativa,
 *   custo esperado probabilístico, venda informada, lucro financeiro e lucro econômico.
 */

export const WORKSHOP_SCENARIOS_KEY = 'kaos-atlas:workshop-scenarios:v1'

export interface WorkshopRecipeEntry {
  recipeKey: string
  quantity: number
  successRatePct: number
  craftFeePerAttempt: number
  expectedSalePricePerUnit: number | null
}

export interface WorkshopScenario {
  id: string
  name: string
  entries: WorkshopRecipeEntry[]
  warehouseStock: Record<string, number>
  /** null ou undefined = preço desconhecido (NUNCA tratado como 0!) */
  unitPrices: Record<string, number | null>
  updatedAt: string
}

export type GraphNodeStatus = 'available' | 'partial' | 'missing' | 'planned' | 'unknown-price'

export interface CraftGraphNode {
  id: string
  label: string
  tier: 0 | 1 | 2 // 0 = Matéria-prima, 1 = Componente intermediário, 2 = Item final
  required: number
  available: number
  missing: number
  unitPrice: number | null
  status: GraphNodeStatus
  recipeKey?: string
}

export interface CraftGraphEdge {
  fromId: string
  toId: string
  quantity: number
}

export interface WorkshopEconomics {
  acquisitionCostMissing: number
  ownStockValueUsed: number
  totalCraftFees: number
  costPerAttemptSet: number
  expectedTotalCostProbabilistic: number
  knownSaleRevenue: number | null
  financialProfit: number | null
  economicProfit: number | null
  unknownPriceMaterials: string[]
  isCostComplete: boolean
  probabilisticWarning: string
}

export interface WorkshopCalculationResult {
  nodes: CraftGraphNode[]
  edges: CraftGraphEdge[]
  shoppingList: Array<{ name: string; required: number; available: number; missing: number; unitPrice: number | null; subtotal: number | null }>
  economics: WorkshopEconomics
}

/**
 * Cenário inicial limpo em produção (ZERO MOCK DATA — Seção 95 / UX Governance Seção 9).
 * Nenhum estoque ou preço é inventado; o jogador adiciona receitas reais e opcionalmente
 * sincroniza seu estoque autorizado e cotações registradas no Market Center.
 */
export const DEFAULT_WORKSHOP_SCENARIO: WorkshopScenario = {
  id: 'scn-default-c6',
  name: 'Meu Cenário de Craft C6',
  entries: [],
  warehouseStock: {},
  unitPrices: {},
  updatedAt: '2026-12-13T00:00:00.000Z',
}

export function calculateWorkshopGraph(scenario: WorkshopScenario): WorkshopCalculationResult {
  const rawTotals = new Map<string, number>()
  const interTotals = new Map<string, { name: string; qty: number; recipeKey: string }>()
  const finalNodes: CraftGraphNode[] = []
  const edgeMap = new Map<string, CraftGraphEdge>()

  let totalCraftFees = 0
  let weightedExpectedMult = 0
  let totalEntriesCount = 0
  let saleRevenueSum = 0
  let allSalePricesKnown = scenario.entries.length > 0

  for (const entry of scenario.entries) {
    const recipe = atlasDatabase.recipes.find((r) => r.key === entry.recipeKey)
    if (!recipe || entry.quantity <= 0) continue
    totalEntriesCount += 1
    totalCraftFees += Math.max(0, entry.craftFeePerAttempt) * entry.quantity
    const rate = Math.max(1, Math.min(100, entry.successRatePct))
    weightedExpectedMult += 100 / rate

    if (entry.expectedSalePricePerUnit === null || !Number.isFinite(entry.expectedSalePricePerUnit)) {
      allSalePricesKnown = false
    } else {
      saleRevenueSum += entry.expectedSalePricePerUnit * entry.quantity
    }

    const tree = expandCraftTree(recipe.key, entry.quantity)
    const finalId = `final:${recipe.key}`
    finalNodes.push({
      id: finalId,
      label: `${entry.quantity}× ${recipe.name}`,
      tier: 2,
      required: entry.quantity,
      available: 0,
      missing: entry.quantity,
      unitPrice: entry.expectedSalePricePerUnit,
      status: 'planned',
      recipeKey: recipe.key,
    })

    for (const sub of tree.subRecipes) {
      const prev = interTotals.get(sub.recipe.key)
      interTotals.set(sub.recipe.key, {
        name: sub.recipe.name,
        qty: (prev?.qty ?? 0) + sub.quantity,
        recipeKey: sub.recipe.key,
      })
      const edgeKey = `inter:${sub.recipe.key}->${finalId}`
      const prevEdge = edgeMap.get(edgeKey)
      edgeMap.set(edgeKey, {
        fromId: `inter:${sub.recipe.key}`,
        toId: finalId,
        quantity: (prevEdge?.quantity ?? 0) + sub.quantity,
      })

      for (const ing of getRecipeIngredients(sub.recipe.key)) {
        const rawEdgeKey = `raw:${ing.name}->inter:${sub.recipe.key}`
        const prevRawEdge = edgeMap.get(rawEdgeKey)
        edgeMap.set(rawEdgeKey, {
          fromId: `raw:${ing.name}`,
          toId: `inter:${sub.recipe.key}`,
          quantity: (prevRawEdge?.quantity ?? 0) + ing.quantity * sub.quantity,
        })
      }
    }

    for (const dir of tree.direct) {
      if (!dir.subRecipe) {
        const rawEdgeKey = `raw:${dir.name}->${finalId}`
        const prevRawEdge = edgeMap.get(rawEdgeKey)
        edgeMap.set(rawEdgeKey, {
          fromId: `raw:${dir.name}`,
          toId: finalId,
          quantity: (prevRawEdge?.quantity ?? 0) + dir.totalQuantity,
        })
      }
    }

    for (const mat of tree.baseMaterials) {
      rawTotals.set(mat.name, (rawTotals.get(mat.name) ?? 0) + mat.quantity)
    }
  }

  const rawNodes: CraftGraphNode[] = []
  const shoppingList: WorkshopCalculationResult['shoppingList'] = []
  const unknownPriceMaterials: string[] = []
  let acquisitionCostMissing = 0
  let ownStockValueUsed = 0

  for (const [name, required] of [...rawTotals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const available = Math.max(0, scenario.warehouseStock[name] ?? 0)
    const usedFromStock = Math.min(required, available)
    const missing = Math.max(0, required - available)
    const rawPrice = scenario.unitPrices[name]
    const unitPrice = typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : null

    let status: GraphNodeStatus = 'missing'
    if (unitPrice === null && missing > 0) status = 'unknown-price'
    else if (missing === 0) status = 'available'
    else if (available > 0) status = 'partial'

    if (unitPrice === null) {
      unknownPriceMaterials.push(name)
    } else {
      acquisitionCostMissing += missing * unitPrice
      ownStockValueUsed += usedFromStock * unitPrice
    }

    rawNodes.push({
      id: `raw:${name}`,
      label: name,
      tier: 0,
      required,
      available,
      missing,
      unitPrice,
      status,
    })

    shoppingList.push({
      name,
      required,
      available,
      missing,
      unitPrice,
      subtotal: unitPrice !== null ? missing * unitPrice : null,
    })
  }

  const interNodes: CraftGraphNode[] = [...interTotals.values()].map((sub) => ({
    id: `inter:${sub.recipeKey}`,
    label: sub.name,
    tier: 1,
    required: sub.qty,
    available: Math.max(0, scenario.warehouseStock[sub.name] ?? 0),
    missing: Math.max(0, sub.qty - Math.max(0, scenario.warehouseStock[sub.name] ?? 0)),
    unitPrice: scenario.unitPrices[sub.name] ?? null,
    status: (scenario.warehouseStock[sub.name] ?? 0) >= sub.qty ? 'available' : 'planned',
    recipeKey: sub.recipeKey,
  }))

  const isCostComplete = unknownPriceMaterials.length === 0
  const costPerAttemptSet = acquisitionCostMissing + ownStockValueUsed + totalCraftFees
  const avgExpectedMult = totalEntriesCount > 0 ? weightedExpectedMult / totalEntriesCount : 1
  const expectedTotalCostProbabilistic = Math.round(costPerAttemptSet * avgExpectedMult)
  const knownSaleRevenue = allSalePricesKnown ? saleRevenueSum : null
  const financialProfit = knownSaleRevenue !== null && isCostComplete ? knownSaleRevenue - (acquisitionCostMissing + totalCraftFees) : null
  const economicProfit = knownSaleRevenue !== null && isCostComplete ? knownSaleRevenue - costPerAttemptSet : null

  return {
    nodes: [...rawNodes, ...interNodes, ...finalNodes],
    edges: [...edgeMap.values()],
    shoppingList,
    economics: {
      acquisitionCostMissing,
      ownStockValueUsed,
      totalCraftFees,
      costPerAttemptSet,
      expectedTotalCostProbabilistic,
      knownSaleRevenue,
      financialProfit,
      economicProfit,
      unknownPriceMaterials,
      isCostComplete,
      probabilisticWarning:
        avgExpectedMult > 1
          ? `Fator probabilístico médio ${avgExpectedMult.toFixed(2)}× aplicado apenas como expectativa estatística — não garante sucesso.`
          : 'Todas as receitas selecionadas possuem taxa de 100% em Interlude C6.',
    },
  }
}

export function loadWorkshopScenarios(): WorkshopScenario[] {
  try {
    const raw = window.localStorage.getItem(WORKSHOP_SCENARIOS_KEY)
    if (!raw) return [DEFAULT_WORKSHOP_SCENARIO]
    const parsed = JSON.parse(raw) as WorkshopScenario[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_WORKSHOP_SCENARIO]
  } catch {
    return [DEFAULT_WORKSHOP_SCENARIO]
  }
}

export function saveWorkshopScenarios(list: WorkshopScenario[]): void {
  try {
    window.localStorage.setItem(WORKSHOP_SCENARIOS_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}
