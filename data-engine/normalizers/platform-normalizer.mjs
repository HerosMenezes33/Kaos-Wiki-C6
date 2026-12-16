import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { slugify } from '../parsers/l2-servera-quests.mjs'
import { extractSpawnCentroidFromPng } from '../parsers/spawn-centroid.mjs'

// Fórmulas factuais padrão de Lineage II Interlude para materiais básicos do catálogo KAOS Atlas
// Somente ingredientes 100% canônicos do Interlude; demais recipes permanecem com lista pendente até verificação.
export const VERIFIED_INTERLUDE_INGREDIENTS = {
  'braided-hemp': [{ name: 'Stem', quantity: 5 }],
  cokes: [{ name: 'Coal', quantity: 3 }, { name: 'Charcoal', quantity: 3 }],
  'coarse-bone-powder': [{ name: 'Animal Bone', quantity: 10 }],
  leather: [{ name: 'Animal Skin', quantity: 6 }],
  steel: [{ name: 'Varnish', quantity: 5 }, { name: 'Iron Ore', quantity: 5 }],
  'synthetic-cokes': [{ name: 'Cokes', quantity: 3 }, { name: 'Oriharukon Ore', quantity: 1 }],
  'high-grade-suede': [{ name: 'Coarse Bone Powder', quantity: 1 }, { name: 'Suede', quantity: 3 }],
  'compound-braid': [{ name: 'Braided Hemp', quantity: 5 }, { name: 'Thread', quantity: 5 }],
  cord: [{ name: 'Steel', quantity: 2 }, { name: 'Thread', quantity: 25 }],
  'varnish-of-purity': [{ name: 'Coarse Bone Powder', quantity: 3 }, { name: 'Varnish', quantity: 3 }, { name: 'Stone of Purity', quantity: 1 }],
  'steel-mold': [{ name: 'Braided Hemp', quantity: 5 }, { name: 'Iron Ore', quantity: 5 }, { name: 'Coal', quantity: 5 }],
  'silver-mold': [{ name: 'Braided Hemp', quantity: 5 }, { name: 'Cokes', quantity: 5 }, { name: 'Silver Nugget', quantity: 10 }],
  'crafted-leather': [{ name: 'Cord', quantity: 4 }, { name: 'Leather', quantity: 4 }, { name: 'Coal', quantity: 4 }],
  'metallic-fiber': [{ name: 'Cord', quantity: 20 }, { name: 'Silver Nugget', quantity: 15 }],
  'mithril-alloy': [{ name: 'Varnish of Purity', quantity: 1 }, { name: 'Steel', quantity: 2 }, { name: 'Mithril Ore', quantity: 1 }],
  'durable-metal-plate': [{ name: 'Mithril Ore', quantity: 5 }, { name: 'Metallic Thread', quantity: 5 }],
  'metallic-thread': [{ name: 'Iron Ore', quantity: 10 }, { name: 'Thread', quantity: 5 }],
  'metal-hardener': [{ name: 'Stem', quantity: 10 }, { name: 'Varnish', quantity: 10 }, { name: 'Iron Ore', quantity: 10 }],
  oriharukon: [{ name: 'Synthetic Cokes', quantity: 1 }, { name: 'Silver Nugget', quantity: 12 }, { name: 'Oriharukon Ore', quantity: 4 }],
  'blacksmiths-frame': [{ name: 'Silver Mold', quantity: 1 }, { name: 'Varnish of Purity', quantity: 5 }, { name: 'Mithril Ore', quantity: 10 }],
  'artisans-frame': [{ name: 'Steel Mold', quantity: 1 }, { name: 'Varnish of Purity', quantity: 5 }, { name: 'Adamantite Nugget', quantity: 10 }],
  'maestro-anvil-lock': [{ name: 'Synthetic Cokes', quantity: 4 }, { name: 'Mold Lubricant', quantity: 4 }, { name: 'Mold Glue', quantity: 4 }],
  'maestro-holder': [{ name: 'Mold Hardener', quantity: 10 }, { name: 'Varnish of Purity', quantity: 10 }, { name: 'Mold Lubricant', quantity: 10 }],
  'maestro-mold': [{ name: 'Blacksmith\'s Frame', quantity: 1 }, { name: 'Mold Glue', quantity: 5 }, { name: 'Asofe', quantity: 5 }],
  'craftsman-mold': [{ name: 'Artisan\'s Frame', quantity: 1 }, { name: 'Enria', quantity: 5 }, { name: 'Mold Hardener', quantity: 5 }],
}

export function parseChancePct(chanceText = '') {
  const clean = String(chanceText).trim()
  if (!clean) return null
  const pct = clean.match(/^(\d+(?:\.\d+)?)\s*%$/)
  if (pct) return Number(pct[1])
  const frac = clean.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (frac && Number(frac[2]) > 0) {
    return Math.round((Number(frac[1]) / Number(frac[2])) * 100000) / 1000
  }
  return null
}

function scanLocalAssets(publicDir) {
  const assets = []
  const assetsRoot = path.join(publicDir, 'assets')
  if (!fs.existsSync(assetsRoot)) return assets

  const categories = fs.readdirSync(assetsRoot, { withFileTypes: true }).filter((d) => d.isDirectory())
  const now = new Date().toISOString()

  for (const dir of categories) {
    const folder = path.join(assetsRoot, dir.name)
    const files = fs.readdirSync(folder, { withFileTypes: true }).filter((f) => f.isFile())
    for (const file of files) {
      const fullPath = path.join(folder, file.name)
      const buf = fs.readFileSync(fullPath)
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex')
      const ext = path.extname(file.name).toLowerCase()
      const mimeMap = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
      const webPath = `/assets/${dir.name}/${file.name}`
      assets.push({
        id: `asset:${dir.name}/${file.name}`,
        category: dir.name,
        filePath: webPath,
        sha256,
        sizeBytes: buf.length,
        mimeType: mimeMap[ext] ?? 'application/octet-stream',
        sourceId: 'kaos-atlas-local',
        licenseStatus: 'local-verified',
        verifiedAt: now,
      })
    }
  }
  return assets
}

function cleanLootItemName(raw = '') {
  return String(raw)
    .replace(/\s*\(\d+(?:-\d+)?\)\s*$/, '')
    .trim()
}

export function normalizePlatformData({ atlasDatabase, parsedQuests, parsedLocations = [], parsedSkillClasses = [], publicDir }) {
  const assets = scanLocalAssets(publicDir)
  const assetsByPath = new Map(assets.map((a) => [a.filePath, a]))

  const maps = [
    {
      id: 'map:aden-interlude',
      slug: 'aden-interlude',
      nameEn: 'World of Aden (Interlude)',
      namePt: 'Mapa Mundial de Aden (Interlude)',
      assetPath: '/assets/maps/aden-interlude.jpg',
      widthPx: 692,
      heightPx: 1000,
      worldMinX: -131072,
      worldMaxX: 229376,
      worldMinY: -262144,
      worldMaxY: 262144,
      chronicle: 'Interlude',
      sourceId: 'kaos-atlas-local',
    },
  ]

  const monstersMap = new Map()
  const monstersByGameId = new Map()
  const monstersByName = new Map()

  const itemsMap = new Map()
  const itemsByName = new Map()
  const itemsByGameId = new Map()

  const ensureItem = ({ name, gameId = null, itemType = 'material', grade = null, icon = null, sourceId = 'kaos-atlas-local', sourceUrl = null }) => {
    const cleanName = cleanLootItemName(name)
    const key = cleanName.toLowerCase()
    const existing = (gameId && itemsByGameId.get(gameId)) || itemsByName.get(key)
    const iconAsset = icon ? assetsByPath.get(`/assets/items/${icon}.png`) : null

    if (existing) {
      if (!existing.gameId && gameId) {
        existing.gameId = gameId
        itemsByGameId.set(gameId, existing)
      }
      if (!existing.grade && grade) existing.grade = grade
      if (!existing.iconAssetId && iconAsset) {
        existing.iconAssetId = iconAsset.id
        existing.icon = icon
      }
      if (!existing.sourceUrl && sourceUrl) existing.sourceUrl = sourceUrl
      return existing
    }

    const baseSlug = slugify(cleanName) || `item-${itemsMap.size + 1}`
    let slug = baseSlug
    let suffix = 2
    while (itemsMap.has(`item:${slug}`)) {
      slug = `${baseSlug}-${suffix}`
      suffix += 1
    }

    const record = {
      id: `item:${slug}`,
      gameId,
      slug,
      nameEn: cleanName,
      namePt: cleanName,
      itemType: /^recipe:/i.test(cleanName) ? 'recipe' : itemType,
      grade,
      icon: iconAsset ? icon : null,
      iconAssetId: iconAsset?.id ?? null,
      chronicle: 'Interlude',
      sourceId,
      sourceUrl,
    }
    itemsMap.set(record.id, record)
    itemsByName.set(key, record)
    if (gameId) itemsByGameId.set(gameId, record)
    return record
  }

  // 1. Monsters + Drops + Spoils from atlas.json
  const monsterDrops = []
  const monsterSpoils = []
  const monsterSpawns = []

  const recipeByMonsterId = new Map()
  for (const recipe of atlasDatabase.recipes) {
    if (recipe.monsterId) {
      if (!recipeByMonsterId.has(recipe.monsterId)) recipeByMonsterId.set(recipe.monsterId, [])
      recipeByMonsterId.get(recipe.monsterId).push(recipe)
    }
  }

  for (const [idStr, profile] of Object.entries(atlasDatabase.monsters)) {
    const gameId = Number(idStr)
    const linkedRecipes = recipeByMonsterId.get(gameId) ?? []
    const slug = linkedRecipes[0]?.slug || slugify(profile.name)
    const imageAsset = assetsByPath.get(`/assets/monsters/${gameId}.webp`) ?? null
    const spawnAsset = assetsByPath.get(`/assets/spawns/${gameId}.png`) ?? null

    const monsterRecord = {
      id: `monster:${gameId}`,
      gameId,
      slug,
      nameEn: profile.name,
      namePt: profile.name,
      level: profile.level,
      behavior: profile.behavior || 'Desconhecido',
      gender: profile.gender ?? null,
      exp: profile.exp ?? null,
      sp: profile.sp ?? null,
      hp: profile.hp ?? null,
      pAtk: profile.pAtk ?? null,
      mAtk: profile.mAtk ?? null,
      runSpeed: profile.runSpeed ?? null,
      attackRange: profile.attackRange ?? null,
      imageAssetId: imageAsset?.id ?? null,
      spawnAssetId: spawnAsset?.id ?? null,
      chronicle: 'Interlude',
      sourceId: 'kaos-atlas-local',
      sourceCheckedAt: profile.sourceCheckedAt,
    }
    monstersMap.set(monsterRecord.id, monsterRecord)
    monstersByGameId.set(gameId, monsterRecord)
    monstersByName.set(profile.name.toLowerCase(), monsterRecord)

    if (spawnAsset) {
      const absSpawn = path.join(publicDir, spawnAsset.filePath.replace(/^\//, ''))
      const centroid = extractSpawnCentroidFromPng(absSpawn)
      monsterSpawns.push({
        monsterId: monsterRecord.id,
        monsterGameId: gameId,
        locationId: null,
        mapId: 'map:aden-interlude',
        mapX: centroid?.mapX ?? null,
        mapY: centroid?.mapY ?? null,
        worldX: centroid?.worldX ?? null,
        worldY: centroid?.worldY ?? null,
        markerPixels: centroid?.markerPixels ?? 0,
        coordinatePrecision: centroid ? 'overlay-centroid' : 'overlay-layer',
        spawnAssetId: spawnAsset.id,
      })
    }

    for (const entry of profile.drop ?? []) {
      const item = ensureItem({ name: entry.item, icon: entry.icon ?? null, sourceId: 'kaos-atlas-local' })
      monsterDrops.push({
        monsterId: monsterRecord.id,
        itemId: item.id,
        chanceText: entry.chance,
        chancePct: parseChancePct(entry.chance),
        sourceId: 'kaos-atlas-local',
      })
    }

    for (const entry of profile.spoil ?? []) {
      const item = ensureItem({ name: entry.item, icon: entry.icon ?? null, sourceId: 'kaos-atlas-local' })
      monsterSpoils.push({
        monsterId: monsterRecord.id,
        itemId: item.id,
        chanceText: entry.chance,
        chancePct: parseChancePct(entry.chance),
        sourceId: 'kaos-atlas-local',
      })
    }
  }

  // 2. Recipes + Verified Interlude Craft Ingredients
  const recipes = []
  const recipeIngredients = []

  for (const recipe of atlasDatabase.recipes) {
    const productItem = ensureItem({
      name: recipe.name,
      itemType: recipe.category === 'Shots' ? 'consumable' : 'material',
      grade: recipe.grade,
      icon: recipe.icon,
      sourceId: 'kaos-atlas-local',
    })
    const iconAsset = assetsByPath.get(`/assets/items/${recipe.icon}.png`) ?? null
    const monsterRecord = recipe.monsterId ? monstersByGameId.get(recipe.monsterId) : null

    const recipeRecord = {
      id: `recipe:${recipe.key}`,
      key: recipe.key,
      slug: recipe.key,
      nameEn: recipe.name,
      namePt: recipe.name,
      grade: recipe.grade,
      category: recipe.category,
      method: recipe.method,
      recipeChance: recipe.recipeChance ?? null,
      monsterId: monsterRecord?.id ?? null,
      monsterGameId: recipe.monsterId ?? null,
      monsterName: recipe.monster,
      itemId: productItem.id,
      icon: recipe.icon,
      iconAssetId: iconAsset?.id ?? null,
      chronicle: 'Interlude',
      sourceId: 'kaos-atlas-local',
    }
    recipes.push(recipeRecord)

    const formula = VERIFIED_INTERLUDE_INGREDIENTS[recipe.key]
    if (formula) {
      for (const ing of formula) {
        const ingItem = ensureItem({ name: ing.name, itemType: 'material', sourceId: 'kaos-atlas-local' })
        recipeIngredients.push({
          recipeId: recipeRecord.id,
          ingredientItemId: ingItem.id,
          ingredientName: ingItem.nameEn,
          quantity: ing.quantity,
          sourceId: 'kaos-atlas-local',
        })
      }
    }
  }

  // 3. Quests, NPCs, Locations, Quest Steps/Objectives/Rewards (deduplicated)
  const locationsMap = new Map()
  const npcsMap = new Map()
  const npcsByKey = new Map()
  const quests = []
  const questSteps = []
  const questRequirements = []
  const questObjectives = []
  const questRewards = []
  const duplicatesDetected = []

  const ensureLocation = ({ name, slug = null, sourceUrl = null, sourceId = 'l2-servera' }) => {
    const clean = String(name || '').trim()
    if (!clean) return null
    const locSlug = slug || slugify(clean)
    if (!locSlug) return null
    const id = `loc:${locSlug}`
    if (!locationsMap.has(id)) {
      locationsMap.set(id, {
        id,
        slug: locSlug,
        nameEn: clean,
        namePt: clean,
        regionId: null,
        locationType: /town|village|city|wharf|castle/i.test(clean) ? 'settlement' : 'zone',
        mapX: null,
        mapY: null,
        coordinatePrecision: 'unknown',
        chronicle: 'Interlude',
        sourceId,
        sourceUrl,
      })
    }
    return locationsMap.get(id)
  }

  const ensureNpc = ({ name, gameId = null, slug = null, locationId = null, sourceUrl = null, sourceId = 'l2-servera' }) => {
    const clean = String(name || '').trim()
    if (!clean) return null
    const key = gameId ? `gid:${gameId}` : `name:${clean.toLowerCase()}`
    if (npcsByKey.has(key)) {
      const existing = npcsByKey.get(key)
      if (!existing.locationId && locationId) existing.locationId = locationId
      return existing
    }
    const baseSlug = slug || slugify(clean) || `npc-${npcsMap.size + 1}`
    let finalSlug = baseSlug
    let counter = 2
    while (npcsMap.has(`npc:${finalSlug}`)) {
      finalSlug = `${baseSlug}-${counter}`
      counter += 1
    }
    const record = {
      id: `npc:${finalSlug}`,
      gameId,
      slug: finalSlug,
      nameEn: clean,
      namePt: clean,
      role: 'Quest NPC',
      locationId,
      chronicle: 'Interlude',
      sourceId,
      sourceUrl,
    }
    npcsMap.set(record.id, record)
    npcsByKey.set(key, record)
    return record
  }

  const seenQuestSlugs = new Set()
  const seenQuestSourceIds = new Set()

  for (const raw of parsedQuests) {
    if (seenQuestSourceIds.has(raw.sourcePostId)) {
      duplicatesDetected.push({ type: 'quest', reason: 'duplicate-source-post-id', sourcePostId: raw.sourcePostId, name: raw.nameEn })
      continue
    }
    seenQuestSourceIds.add(raw.sourcePostId)

    let slug = raw.slug || `quest-${raw.sourcePostId}`
    if (seenQuestSlugs.has(slug)) {
      duplicatesDetected.push({ type: 'quest', reason: 'duplicate-slug-disambiguated', slug, sourcePostId: raw.sourcePostId })
      slug = `${slug}-${raw.gameQuestId ?? raw.sourcePostId}`
    }
    seenQuestSlugs.add(slug)

    const startLoc = raw.startingLocation ? ensureLocation({ name: raw.startingLocation.name, slug: raw.startingLocation.slug }) : null
    const startNpc = raw.startingNpc
      ? ensureNpc({
          name: raw.startingNpc.name,
          gameId: raw.startingNpc.gameId,
          slug: raw.startingNpc.slug,
          locationId: startLoc?.id ?? null,
          sourceUrl: raw.linkedNpcs[0]?.sourceUrl ?? null,
        })
      : null

    for (const loc of raw.linkedLocations ?? []) {
      ensureLocation({ name: loc.name, slug: loc.slug, sourceUrl: loc.sourceUrl })
    }
    const extraNpcs = []
    const seenExtraNpcIds = new Set(startNpc ? [startNpc.id] : [])
    for (const npc of raw.linkedNpcs ?? []) {
      const npcRec = ensureNpc({ name: npc.name, gameId: npc.gameId, slug: npc.slug, sourceUrl: npc.sourceUrl })
      if (npcRec && !seenExtraNpcIds.has(npcRec.id)) {
        seenExtraNpcIds.add(npcRec.id)
        extraNpcs.push(npcRec)
      }
    }

    const questId = `quest:${slug}`
    const questRecord = {
      id: questId,
      gameQuestId: raw.gameQuestId,
      sourcePostId: raw.sourcePostId,
      slug,
      nameEn: raw.nameEn,
      namePt: raw.namePt,
      category: raw.category,
      minLevel: raw.minLevel,
      maxLevel: raw.maxLevel,
      repeatable: Boolean(raw.repeatable),
      raceRestriction: raw.raceRestriction,
      classRestriction: null,
      startingNpcId: startNpc?.id ?? null,
      startingNpcName: startNpc?.nameEn ?? null,
      startingLocationId: startLoc?.id ?? null,
      startingLocationName: startLoc?.nameEn ?? null,
      summaryPt: raw.summaryPt,
      chronicle: raw.chronicle,
      licenseStatus: raw.licenseStatus,
      sourceId: raw.sourceId,
      sourceUrl: raw.sourceUrl,
      fetchedAt: raw.fetchedAt,
    }
    quests.push(questRecord)

    for (const step of raw.steps ?? []) {
      questSteps.push({
        questId,
        stepOrder: step.stepOrder,
        titlePt: step.titlePt,
        summaryPt: step.summaryPt,
        npcId: step.stepOrder === 1 ? (startNpc?.id ?? null) : null,
        locationId: step.stepOrder === 1 ? (startLoc?.id ?? null) : null,
      })
    }

    let extraStepOrder = (raw.steps?.length ?? 0) + 1
    for (const npcRec of extraNpcs) {
      questSteps.push({
        questId,
        stepOrder: extraStepOrder,
        titlePt: `Interagir com ${npcRec.nameEn}`,
        summaryPt: `NPC referenciado no fluxo factual da quest (${npcRec.nameEn}).`,
        npcId: npcRec.id,
        locationId: npcRec.locationId ?? null,
      })
      extraStepOrder += 1
    }

    if (raw.minLevel) {
      questRequirements.push({
        questId,
        requirementType: 'level',
        descriptionPt: `Nível mínimo ${raw.minLevel}${raw.maxLevel ? ` (faixa ${raw.minLevel}–${raw.maxLevel})` : '+'}`,
        relatedQuestId: null,
        relatedItemId: null,
      })
    }
    if (raw.raceRestriction && raw.raceRestriction !== 'Todas as raças') {
      questRequirements.push({
        questId,
        requirementType: 'race',
        descriptionPt: `Raça: ${raw.raceRestriction}`,
        relatedQuestId: null,
        relatedItemId: null,
      })
    }

    for (const mob of raw.linkedMonsters ?? []) {
      const matchedMonster = monstersByGameId.get(mob.gameId) ?? monstersByName.get(mob.name.toLowerCase()) ?? null
      questObjectives.push({
        questId,
        objectiveType: 'hunt',
        monsterId: matchedMonster?.id ?? null,
        itemId: null,
        targetName: matchedMonster?.nameEn ?? mob.name,
        quantity: null,
      })
    }

    for (const reward of raw.rewards ?? []) {
      const itemRecord = reward.type === 'currency'
        ? ensureItem({ name: reward.name, itemType: 'currency', sourceId: 'l2-servera' })
        : ensureItem({ name: reward.name, gameId: reward.gameId ?? null, itemType: reward.type, sourceId: 'l2-servera' })
      questRewards.push({
        questId,
        rewardType: reward.type,
        itemId: itemRecord?.id ?? null,
        rewardName: reward.name,
        guaranteed: Boolean(reward.guaranteed),
        notes: null,
      })
    }
  }

  // 4. Dedicated Interlude Locations (category 131)
  for (const loc of parsedLocations) {
    const id = `loc:${loc.slug}`
    if (!locationsMap.has(id)) {
      locationsMap.set(id, {
        id,
        slug: loc.slug,
        nameEn: loc.nameEn,
        namePt: loc.namePt,
        regionId: null,
        locationType: loc.locationType,
        minLevel: loc.minLevel,
        maxLevel: loc.maxLevel,
        monstersCount: loc.monstersCount,
        raidBossesCount: loc.raidBossesCount,
        mapX: null,
        mapY: null,
        coordinatePrecision: 'unknown',
        chronicle: loc.chronicle,
        sourceId: loc.sourceId,
        sourceUrl: loc.sourceUrl,
      })
    } else {
      const existing = locationsMap.get(id)
      existing.locationType = loc.locationType || existing.locationType
      existing.minLevel = loc.minLevel ?? existing.minLevel ?? null
      existing.maxLevel = loc.maxLevel ?? existing.maxLevel ?? null
      existing.monstersCount = loc.monstersCount ?? existing.monstersCount ?? null
      existing.raidBossesCount = loc.raidBossesCount ?? existing.raidBossesCount ?? null
      if (!existing.sourceUrl && loc.sourceUrl) existing.sourceUrl = loc.sourceUrl
    }
  }

  // 5. Interlude Classes & Skills (category 109)
  const classesMap = new Map()
  const skillsMap = new Map()
  const seenSkillSlugs = new Set()

  for (const entry of parsedSkillClasses) {
    const cls = entry.classRecord
    if (!classesMap.has(cls.id)) {
      classesMap.set(cls.id, cls)
    }
    for (const sk of entry.skills) {
      if (skillsMap.has(sk.gameSkillId)) {
        const existing = skillsMap.get(sk.gameSkillId)
        if (!existing.classIds.includes(cls.id)) {
          existing.classIds.push(cls.id)
          existing.classNames.push(cls.nameEn)
        }
        continue
      }
      let slug = sk.slug
      if (seenSkillSlugs.has(slug)) slug = `${slug}-${sk.gameSkillId}`
      seenSkillSlugs.add(slug)
      skillsMap.set(sk.gameSkillId, {
        id: `skill:${sk.gameSkillId}`,
        gameSkillId: sk.gameSkillId,
        slug,
        nameEn: sk.nameEn,
        namePt: sk.namePt,
        classId: cls.id,
        classIds: [cls.id],
        classNames: [cls.nameEn],
        minLevel: sk.minLevel,
        skillType: sk.skillType,
        mpCost: sk.mpCost,
        spCost: sk.spCost,
        chronicle: sk.chronicle,
        sourceId: sk.sourceId,
        sourceUrl: sk.sourceUrl,
      })
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    chronicle: 'Interlude',
    maps,
    regions: [],
    locations: [...locationsMap.values()].sort((a, b) => a.nameEn.localeCompare(b.nameEn)),
    classes: [...classesMap.values()].sort((a, b) => a.tier - b.tier || a.nameEn.localeCompare(b.nameEn)),
    skills: [...skillsMap.values()].sort((a, b) => (a.minLevel ?? 999) - (b.minLevel ?? 999) || a.nameEn.localeCompare(b.nameEn)),
    assets,
    npcs: [...npcsMap.values()],
    monsters: [...monstersMap.values()],
    items: [...itemsMap.values()],
    recipes,
    recipeIngredients,
    monsterDrops,
    monsterSpoils,
    monsterSpawns,
    quests: quests.sort((a, b) => (a.minLevel ?? 999) - (b.minLevel ?? 999) || a.nameEn.localeCompare(b.nameEn)),
    questSteps,
    questRequirements,
    questObjectives,
    questRewards,
    duplicatesDetected,
  }
}
