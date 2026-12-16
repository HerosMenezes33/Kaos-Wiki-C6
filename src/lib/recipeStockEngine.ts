/**
 * KAOS Recipe Stock Engine — Planejamento Recursivo de Materiais com Estoque Zero-Double-Count (L2T-008)
 *
 * Regra matemática fundamental:
 * - Quando o jogador já possui estoque de um material intermediário (ex: Steel, Braided Hemp, Varnish of Purity),
 *   apenas o DÉFICIT líquido (needed - owned) desse intermediário é expandido recursivamente nos materiais básicos!
 * - Impede dupla contagem e nunca gera quantidades negativas.
 */

export interface RecipeIngredientDef {
  itemId: string
  name: string
  quantity: number
  subIngredients?: RecipeIngredientDef[]
}

export interface RecipeQueueEntry {
  recipeId: string
  name: string
  quantity: number
  ingredients: RecipeIngredientDef[]
}

export interface StockRequirementRow {
  itemId: string
  name: string
  tier: 'intermediate' | 'raw'
  grossRequired: number
  ownedUsed: number
  netMissing: number
}

export interface RecipeStockComputation {
  intermediates: StockRequirementRow[]
  rawMaterials: StockRequirementRow[]
  totalMissingDistinct: number
  completionPct: number
}

export function computeRecipeStockWithNoDoubleCount(
  queue: RecipeQueueEntry[],
  ownedStock: Record<string, number>,
): RecipeStockComputation {
  // Clone remaining stock pool so each owned item is consumed at most once across the entire queue!
  const remainingStock = new Map<string, number>()
  for (const [k, v] of Object.entries(ownedStock)) {
    const clean = Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0
    if (clean > 0) remainingStock.set(k, clean)
  }

  const intermediateAcc = new Map<string, StockRequirementRow>()
  const rawAcc = new Map<string, StockRequirementRow>()

  function consumeFromStock(itemId: string, qty: number): number {
    const avail = remainingStock.get(itemId) ?? 0
    const used = Math.min(avail, qty)
    if (used > 0) remainingStock.set(itemId, avail - used)
    return used
  }

  function walk(ing: RecipeIngredientDef, multiplier: number, depth: number) {
    if (depth > 8 || multiplier <= 0) return
    const gross = Math.max(0, Math.floor(ing.quantity) * multiplier)
    if (gross <= 0) return

    const isIntermediate = Array.isArray(ing.subIngredients) && ing.subIngredients.length > 0
    const used = consumeFromStock(ing.itemId, gross)
    const missing = Math.max(0, gross - used)

    const targetMap = isIntermediate ? intermediateAcc : rawAcc
    const prev = targetMap.get(ing.itemId)
    if (prev) {
      prev.grossRequired += gross
      prev.ownedUsed += used
      prev.netMissing += missing
    } else {
      targetMap.set(ing.itemId, {
        itemId: ing.itemId,
        name: ing.name,
        tier: isIntermediate ? 'intermediate' : 'raw',
        grossRequired: gross,
        ownedUsed: used,
        netMissing: missing,
      })
    }

    // ONLY expand the net missing portion of intermediate materials -> ZERO DOUBLE-COUNTING!
    if (isIntermediate && missing > 0) {
      for (const child of ing.subIngredients!) {
        walk(child, missing, depth + 1)
      }
    }
  }

  for (const job of queue) {
    const qty = Number.isFinite(job.quantity) ? Math.max(0, Math.floor(job.quantity)) : 0
    if (qty <= 0) continue
    for (const ing of job.ingredients) {
      walk(ing, qty, 0)
    }
  }

  const intermediates = Array.from(intermediateAcc.values()).sort((a, b) => b.netMissing - a.netMissing || a.name.localeCompare(b.name))
  const rawMaterials = Array.from(rawAcc.values()).sort((a, b) => b.netMissing - a.netMissing || a.name.localeCompare(b.name))

  const allGross = rawMaterials.reduce((s, r) => s + r.grossRequired, 0)
  const allMissing = rawMaterials.reduce((s, r) => s + r.netMissing, 0)
  const completionPct = allGross === 0 ? 100 : Math.round(((allGross - allMissing) / allGross) * 100)

  return {
    intermediates,
    rawMaterials,
    totalMissingDistinct: rawMaterials.filter((r) => r.netMissing > 0).length,
    completionPct: Math.max(0, Math.min(100, completionPct)),
  }
}
