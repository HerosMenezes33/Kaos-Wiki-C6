import fs from 'node:fs'
import path from 'node:path'

export function validatePlatformData(data, { publicDir }) {
  const errors = []
  const warnings = []

  const checkUnique = (list, field, label) => {
    const seen = new Set()
    for (const row of list) {
      const val = row[field]
      if (!val) {
        errors.push(`${label}: campo obrigatório '${field}' ausente.`)
        continue
      }
      if (seen.has(val)) {
        errors.push(`${label}: duplicata detectada em '${field}' = '${val}'.`)
      }
      seen.add(val)
    }
    return seen
  }

  const monsterIds = checkUnique(data.monsters, 'id', 'monsters')
  checkUnique(data.monsters, 'slug', 'monsters')
  const itemIds = checkUnique(data.items, 'id', 'items')
  checkUnique(data.items, 'slug', 'items')
  const recipeIds = checkUnique(data.recipes, 'id', 'recipes')
  checkUnique(data.recipes, 'slug', 'recipes')
  const questIds = checkUnique(data.quests, 'id', 'quests')
  checkUnique(data.quests, 'slug', 'quests')
  const npcIds = checkUnique(data.npcs, 'id', 'npcs')
  const locationIds = checkUnique(data.locations, 'id', 'locations')
  const assetIds = checkUnique(data.assets, 'id', 'assets')

  // Validate recipes & probabilities
  for (const r of data.recipes) {
    if (r.monsterId && !monsterIds.has(r.monsterId)) {
      errors.push(`recipe '${r.id}' referencia monstro inexistente '${r.monsterId}'.`)
    }
    if (!itemIds.has(r.itemId)) {
      errors.push(`recipe '${r.id}' referencia item inexistente '${r.itemId}'.`)
    }
    if (r.recipeChance !== null && (r.recipeChance <= 0 || r.recipeChance > 100)) {
      errors.push(`recipe '${r.id}' possui chance fora de 0..100: ${r.recipeChance}.`)
    }
  }

  // Validate recipe ingredients
  for (const ing of data.recipeIngredients) {
    if (!recipeIds.has(ing.recipeId)) errors.push(`recipe_ingredients: recipe inválida '${ing.recipeId}'.`)
    if (!itemIds.has(ing.ingredientItemId)) errors.push(`recipe_ingredients: item inválido '${ing.ingredientItemId}'.`)
    if (!Number.isInteger(ing.quantity) || ing.quantity <= 0) errors.push(`recipe_ingredients: quantidade inválida em '${ing.recipeId}'.`)
  }

  // Validate drops & spoils
  for (const d of [...data.monsterDrops, ...data.monsterSpoils]) {
    if (!monsterIds.has(d.monsterId)) errors.push(`loot referencia monstro inexistente '${d.monsterId}'.`)
    if (!itemIds.has(d.itemId)) errors.push(`loot referencia item inexistente '${d.itemId}'.`)
    if (d.chancePct !== null && (d.chancePct < 0 || d.chancePct > 100)) {
      warnings.push(`chance fora de 0..100 para ${d.monsterId}/${d.itemId}: ${d.chanceText} (${d.chancePct})`)
    }
  }

  // Validate quests
  let questsWithoutLevel = 0
  let questsWithoutNpc = 0
  for (const q of data.quests) {
    if (q.startingNpcId && !npcIds.has(q.startingNpcId)) {
      errors.push(`quest '${q.id}' referencia NPC inexistente '${q.startingNpcId}'.`)
    }
    if (q.startingLocationId && !locationIds.has(q.startingLocationId)) {
      errors.push(`quest '${q.id}' referencia localização inexistente '${q.startingLocationId}'.`)
    }
    if (q.minLevel !== null && (q.minLevel < 1 || q.minLevel > 85)) {
      errors.push(`quest '${q.id}' possui minLevel inválido: ${q.minLevel}.`)
    }
    if (q.minLevel === null) questsWithoutLevel += 1
    if (!q.startingNpcId) questsWithoutNpc += 1
  }

  if (questsWithoutLevel > 0) warnings.push(`${questsWithoutLevel} quests sem nível mínimo explícito na fonte (mantidas como pendentes sem inventar).`)
  if (questsWithoutNpc > 0) warnings.push(`${questsWithoutNpc} quests sem NPC inicial explícito na fonte (mantidas como pendentes sem inventar).`)

  // Validate quest relations
  for (const s of data.questSteps) {
    if (!questIds.has(s.questId)) errors.push(`quest_steps referencia quest inexistente '${s.questId}'.`)
  }
  for (const obj of data.questObjectives) {
    if (!questIds.has(obj.questId)) errors.push(`quest_objectives referencia quest inexistente '${obj.questId}'.`)
    if (obj.monsterId && !monsterIds.has(obj.monsterId)) errors.push(`quest_objectives referencia monstro inexistente '${obj.monsterId}'.`)
  }
  for (const rew of data.questRewards) {
    if (!questIds.has(rew.questId)) errors.push(`quest_rewards referencia quest inexistente '${rew.questId}'.`)
    if (rew.itemId && !itemIds.has(rew.itemId)) errors.push(`quest_rewards referencia item inexistente '${rew.itemId}'.`)
  }

  // Validate local assets exist and are non-empty
  for (const a of data.assets) {
    const abs = path.join(publicDir, a.filePath.replace(/^\//, ''))
    if (!fs.existsSync(abs)) {
      errors.push(`asset ausente no disco: ${a.filePath}`)
    } else if (a.sizeBytes <= 0) {
      errors.push(`asset corrompido (0 bytes): ${a.filePath}`)
    }
    if (!assetIds.has(a.id)) errors.push(`asset id não indexado: ${a.id}`)
  }

  const relationshipsCount =
    data.monsterDrops.length +
    data.monsterSpoils.length +
    data.monsterSpawns.length +
    data.recipeIngredients.length +
    data.questSteps.length +
    data.questRequirements.length +
    data.questObjectives.length +
    data.questRewards.length

  const recipesWithoutFormula = data.recipes.filter((r) => !data.recipeIngredients.some((i) => i.recipeId === r.id)).length

  return {
    ok: errors.length === 0,
    checkedAt: new Date().toISOString(),
    counts: {
      quests: data.quests.length,
      monsters: data.monsters.length,
      npcs: data.npcs.length,
      items: data.items.length,
      recipes: data.recipes.length,
      locations: data.locations.length,
      classes: (data.classes ?? []).length,
      skills: (data.skills ?? []).length,
      spawnCentroidsCalibrated: data.monsterSpawns.filter((s) => s.mapX !== null && s.mapY !== null).length,
      maps: data.maps.length,
      assets: data.assets.length,
      recipeIngredients: data.recipeIngredients.length,
      monsterDrops: data.monsterDrops.length,
      monsterSpoils: data.monsterSpoils.length,
      questSteps: data.questSteps.length,
      questObjectives: data.questObjectives.length,
      questRewards: data.questRewards.length,
      relationships: relationshipsCount,
      duplicatesResolved: data.duplicatesDetected.length,
    },
    pending: {
      questsWithoutExplicitLevel: questsWithoutLevel,
      questsWithoutExplicitNpc: questsWithoutNpc,
      recipesWithoutVerifiedCraftFormula: recipesWithoutFormula,
      locationsWithoutExactMapCoords: data.locations.filter((l) => l.coordinatePrecision === 'unknown').length,
    },
    errors,
    warnings,
  }
}
