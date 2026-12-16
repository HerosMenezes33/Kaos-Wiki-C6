import fs from 'node:fs'
import path from 'node:path'

/**
 * KAOS Data Conflict Resolver — Validação cruzada entre L2API (aCis) e fontes existentes
 * do KAOS Atlas (Recipes Crafter, PMfun Armor Sets, L2-Servera Quests/Skills/Monsters).
 * NUNCA sobrescreve automaticamente registros existentes: registra conflitos auditáveis para decisão.
 */

export function resolveCrossSourceConflicts(norm) {
  const atlas = JSON.parse(fs.readFileSync(path.resolve('src', 'data', 'atlas.json'), 'utf8'))
  const setsBundle = JSON.parse(fs.readFileSync(path.resolve('src', 'data', 'sets.json'), 'utf8'))
  const platform = JSON.parse(fs.readFileSync(path.resolve('src', 'data', 'platform.json'), 'utf8'))

  const l2NpcById = new Map(norm.npcs.map((n) => [n.id, n]))
  const l2ItemByName = new Map(norm.items.map((i) => [i.name.toLowerCase(), i]))
  const l2SetByName = new Map(norm.armorSets.map((s) => [s.name.toLowerCase(), s]))

  const conflicts = []

  // 1. Comparação dos 38 monstros do Recipes Crafter (atlas.json) vs L2API (aCis)
  let monsterIdMatches = 0
  let monsterLevelMatches = 0
  for (const [idStr, mob] of Object.entries(atlas.monsters || {})) {
    const id = Number(idStr)
    const l2Mob = l2NpcById.get(id)
    if (!l2Mob) {
      conflicts.push({
        id: `cfl-mob-missing-${id}`,
        entityType: 'monster',
        entityId: String(id),
        entityName: mob.name,
        field: 'existence',
        existingSource: 'kaos-atlas-legacy',
        existingValue: `${mob.name} (Nv.${mob.level})`,
        incomingSource: 'l2api-acis-interlude',
        incomingValue: 'ausente',
        severity: 'warning',
        resolutionStatus: 'preserved-existing',
        note: 'Registro existente mantido intacto; requer checagem manual em PTS.',
      })
      continue
    }
    monsterIdMatches += 1
    if (Number(mob.level) === Number(l2Mob.level)) {
      monsterLevelMatches += 1
    } else {
      conflicts.push({
        id: `cfl-mob-lvl-${id}`,
        entityType: 'monster',
        entityId: String(id),
        entityName: mob.name,
        field: 'level',
        existingSource: 'kaos-atlas-legacy',
        existingValue: String(mob.level),
        incomingSource: 'l2api-acis-interlude',
        incomingValue: String(l2Mob.level),
        severity: 'info',
        resolutionStatus: 'preserved-existing',
        note: 'Diferença de nível entre base local do Crafter e aCis; Crafter V3 preservado.',
      })
    }
    if (mob.name.toLowerCase() !== l2Mob.name.toLowerCase()) {
      conflicts.push({
        id: `cfl-mob-name-${id}`,
        entityType: 'monster',
        entityId: String(id),
        entityName: mob.name,
        field: 'name',
        existingSource: 'kaos-atlas-legacy',
        existingValue: mob.name,
        incomingSource: 'l2api-acis-interlude',
        incomingValue: l2Mob.name,
        severity: 'info',
        resolutionStatus: 'preserved-existing',
        note: 'Variação ortográfica entre fontes.',
      })
    }
  }

  // 2. Comparação Armor Sets: PMfun (46 sets) vs L2API aCis (51 sets)
  let setsMatchedByPieces = 0
  const l2SetsByChestId = new Map()
  for (const s of norm.armorSets) {
    const chest = s.pieces.find((p) => p.slot === 'chest')
    if (chest) l2SetsByChestId.set(chest.itemId, s)
  }

  for (const pmSet of setsBundle.sets || []) {
    const pmPieceIds = pmSet.pieces.map((p) => p.itemId).filter((id) => typeof id === 'number')
    let matchedL2 = null
    for (const pid of pmPieceIds) {
      if (l2SetsByChestId.has(pid)) {
        matchedL2 = l2SetsByChestId.get(pid)
        break
      }
    }
    if (!matchedL2) {
      matchedL2 = l2SetByName.get(pmSet.nameEn.toLowerCase()) ?? null
    }
    if (matchedL2) {
      setsMatchedByPieces += 1
      if (pmSet.pieces.length !== matchedL2.pieces.length) {
        conflicts.push({
          id: `cfl-set-pieces-${pmSet.slug}`,
          entityType: 'armor-set',
          entityId: pmSet.slug,
          entityName: pmSet.nameEn,
          field: 'piecesCount',
          existingSource: 'pmfun-interlude',
          existingValue: `${pmSet.pieces.length} peças (incl. variações/escudo PMfun)`,
          incomingSource: 'l2api-acis-interlude',
          incomingValue: `${matchedL2.pieces.length} peças (slots aCis)`,
          severity: 'info',
          resolutionStatus: 'cross-referenced',
          note: 'PMfun pode listar variações Sealed/Shield junto; aCis lista slots canônicos do bônus.',
        })
      }
    } else {
      conflicts.push({
        id: `cfl-set-unmatched-${pmSet.slug}`,
        entityType: 'armor-set',
        entityId: pmSet.slug,
        entityName: pmSet.nameEn,
        field: 'setMapping',
        existingSource: 'pmfun-interlude',
        existingValue: `${pmSet.nameEn} (${pmSet.grade})`,
        incomingSource: 'l2api-acis-interlude',
        incomingValue: 'sem correspondência direta por chestId',
        severity: 'info',
        resolutionStatus: 'preserved-existing',
        note: 'Mantido no catálogo PMfun sem sobrescrita.',
      })
    }
  }

  // 3. Comparação das 43 receitas do Recipes Crafter vs 871 receitas aCis
  let crafterRecipesMatchedInL2 = 0
  for (const rec of atlas.recipes || []) {
    const product = l2ItemByName.get(rec.name.toLowerCase())
    const foundRec = product ? norm.recipes.find((r) => r.productItemId === product.id) : null
    if (foundRec) crafterRecipesMatchedInL2 += 1
  }

  // 4. Comparação Quests (265 L2-Servera vs 329 aCis)
  const existingQuestNames = new Set((platform.quests || []).map((q) => q.nameEn.toLowerCase()))
  let questsMatchedByName = 0
  let questsNewFromL2Api = 0
  for (const q of norm.quests) {
    if (existingQuestNames.has(q.name.toLowerCase())) questsMatchedByName += 1
    else questsNewFromL2Api += 1
  }

  return {
    generatedAt: new Date().toISOString(),
    crossValidationSources: {
      l2apiAcis: 'ativo (16 datasets estruturados importados localmente)',
      pmfun: 'ativo (46 sets validados offline)',
      l2Servera: 'ativo (265 quests, 129 artigos ob-igre, 621 skills em cache offline)',
      linengine: 'indisponivel (info.linengine.com retornou DNS ENOTFOUND durante auditoria)',
    },
    summary: {
      existingMonstersTotal: Object.keys(atlas.monsters || {}).length,
      monsterIdMatches,
      monsterLevelMatches,
      pmfunSetsTotal: (setsBundle.sets || []).length,
      l2ApiSetsTotal: norm.armorSets.length,
      setsMatchedByPieces,
      crafterRecipesTotal: (atlas.recipes || []).length,
      crafterRecipesMatchedInL2,
      existingQuestsTotal: (platform.quests || []).length,
      l2ApiQuestsTotal: norm.quests.length,
      questsMatchedByName,
      questsNewFromL2Api,
      totalConflictsLogged: conflicts.length,
    },
    conflicts,
  }
}
