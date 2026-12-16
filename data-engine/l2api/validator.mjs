/**
 * KAOS Data Validator — Valida integridade referencial, probabilidades, coordenadas e duplicidade
 * nos dados normalizados da L2API antes da consolidação na database central.
 */

export function validateNormalizedL2Api(norm) {
  const itemIds = new Set(norm.items.map((i) => i.id))
  const npcIds = new Set(norm.npcs.map((n) => n.id))
  const skillIds = new Set(norm.uniqueSkills.map((s) => s.skillId))
  const classIds = new Set(norm.classes.map((c) => c.id))

  const duplicateItemIds = norm.items.length - itemIds.size
  const duplicateNpcIds = norm.npcs.length - npcIds.size

  let invalidDropItems = 0
  let invalidDropNpcs = 0
  let negativeChances = 0
  const multiRollChancesAbove100Pct = []
  for (const d of norm.dropsFlat) {
    if (!itemIds.has(d.itemId)) invalidDropItems += 1
    if (!npcIds.has(d.npcId)) invalidDropNpcs += 1
    if (d.chanceRaw < 0) negativeChances += 1
    if (d.chanceRaw > 1000000) {
      multiRollChancesAbove100Pct.push({
        npcId: d.npcId,
        npcName: d.npcName,
        itemId: d.itemId,
        chanceRaw: d.chanceRaw,
        chancePct: d.chancePct,
        note: 'Mecânica aCis de multi-roll (>100%) em Epic Boss; preservado para validação cruzada PTS.',
      })
    }
  }

  let invalidSpawnNpcs = 0
  let outOfBoundsCoords = 0
  for (const sp of norm.spawns) {
    if (!npcIds.has(sp.npcId)) invalidSpawnNpcs += 1
    if (sp.x < -300000 || sp.x > 300000 || sp.y < -300000 || sp.y > 300000) outOfBoundsCoords += 1
  }

  let invalidRecipeProducts = 0
  let invalidRecipeIngredients = 0
  for (const r of norm.recipes) {
    if (!itemIds.has(r.productItemId)) invalidRecipeProducts += 1
    for (const ing of r.ingredients) {
      if (!itemIds.has(ing.itemId)) invalidRecipeIngredients += 1
    }
  }

  let invalidArmorSetPieces = 0
  for (const s of norm.armorSets) {
    for (const p of s.pieces) {
      if (!itemIds.has(p.itemId)) invalidArmorSetPieces += 1
    }
  }

  let invalidHennaDyes = 0
  let invalidHennaClasses = 0
  for (const h of norm.hennas) {
    if (!itemIds.has(h.dyeItemId)) invalidHennaDyes += 1
    for (const cid of h.allowedClassIds) {
      if (!classIds.has(cid)) invalidHennaClasses += 1
    }
  }

  let invalidSpellbookRefs = 0
  for (const sb of norm.spellbooks) {
    if (!skillIds.has(sb.skillId) || !itemIds.has(sb.itemId)) invalidSpellbookRefs += 1
  }

  const blockingErrors = []
  if (duplicateItemIds > 0) blockingErrors.push(`duplicateItemIds=${duplicateItemIds}`)
  if (duplicateNpcIds > 0) blockingErrors.push(`duplicateNpcIds=${duplicateNpcIds}`)
  if (negativeChances > 0) blockingErrors.push(`negativeChances=${negativeChances}`)

  return {
    ok: blockingErrors.length === 0,
    blockingErrors,
    anomalies: {
      multiRollChancesAbove100Pct,
    },
    checks: {
      duplicateItemIds,
      duplicateNpcIds,
      invalidDropItems,
      invalidDropNpcs,
      negativeChances,
      multiRollChancesAbove100PctCount: multiRollChancesAbove100Pct.length,
      invalidSpawnNpcs,
      outOfBoundsCoords,
      invalidRecipeProducts,
      invalidRecipeIngredients,
      invalidArmorSetPieces,
      invalidHennaDyes,
      invalidHennaClasses,
      invalidSpellbookRefs,
    },
  }
}
