/**
 * KAOS Data Normalizer — Normaliza os 16 datasets L2API em entidades canônicas Interlude C6.
 * Preserva IDs canônicos originais, nomes oficiais em inglês, procedência e separa estritamente Drop vs Spoil.
 */

const GRADE_MAP = {
  none: 'NG',
  ng: 'NG',
  d: 'D',
  c: 'C',
  b: 'B',
  a: 'A',
  s: 'S',
}

export function normalizeGrade(raw) {
  if (!raw) return 'NG'
  return GRADE_MAP[String(raw).toLowerCase()] ?? String(raw).toUpperCase()
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function isCombatMonsterType(npcType) {
  return /Monster|Boss|Minion|Invader|Chest|Beast/i.test(String(npcType || ''))
}

export function normalizeL2ApiDatasets(rawBundle) {
  const ds = rawBundle.datasets

  const items = ds.items.map((item) => ({
    id: Number(item.id),
    slug: `${slugify(item.name || `item-${item.id}`)}-${item.id}`,
    name: String(item.name || `Item #${item.id}`),
    type: String(item.type || 'etcitem'),
    grade: normalizeGrade(item.grade),
    weight: Number(item.weight ?? 0),
    price: Number(item.price ?? 0),
    material: item.material ?? null,
    bodypart: item.bodypart ?? null,
    weaponType: item.weaponType ?? null,
    armorType: item.armorType ?? null,
    etcItemType: item.etcItemType ?? null,
    crystalCount: item.crystalCount ?? null,
    pAtk: item.pAtk ?? null,
    mAtk: item.mAtk ?? null,
    pDef: item.pDef ?? null,
    mDef: item.mDef ?? null,
    rCrit: item.rCrit ?? null,
    pAtkSpd: item.pAtkSpd ?? null,
    sDef: item.sDef ?? null,
    isStackable: item.isStackable ?? null,
    isTradable: item.isTradable ?? null,
    iconName: item.iconName ?? null,
    iconFile: item.iconFile ?? null,
    source: 'l2api-acis-interlude',
  }))

  const itemById = new Map(items.map((i) => [i.id, i]))

  const npcs = ds.npcs.map((n) => ({
    id: Number(n.id),
    slug: `${slugify(n.name || `npc-${n.id}`)}-${n.id}`,
    name: String(n.name || `NPC #${n.id}`),
    title: n.title ?? null,
    level: Number(n.level ?? 0),
    npcType: String(n.npcType || 'Npc'),
    isMonster: isCombatMonsterType(n.npcType),
    isRaidBoss: /RaidBoss|GrandBoss/i.test(String(n.npcType || '')),
    hp: n.hp ?? null,
    mp: n.mp ?? null,
    exp: n.exp ?? null,
    sp: n.sp ?? null,
    pAtk: n.pAtk ?? null,
    pDef: n.pDef ?? null,
    mAtk: n.mAtk ?? null,
    mDef: n.mDef ?? null,
    atkSpd: n.atkSpd ?? null,
    aggro: n.aggro ?? null,
    mergedCount: Number(n.mergedCount ?? 1),
    source: 'l2api-acis-interlude',
  }))

  const npcById = new Map(npcs.map((n) => [n.id, n]))

  // Skills: preserva todos os 15.308 níveis + resumo por skillId único (2.651)
  const skillLevels = ds.skills.map((s) => ({
    skillId: Number(s.id),
    level: Number(s.level ?? 1),
    name: String(s.name || `Skill #${s.id}`),
    operateType: s.operateType ?? null,
    magicLevel: s.magicLevel ?? null,
    mpConsume: s.mpConsume ?? null,
    castRange: s.castRange ?? null,
    hitTime: s.hitTime ?? null,
    reuseDelay: s.reuseDelay ?? null,
    isMagic: s.isMagic ? 1 : 0,
    target: s.target ?? null,
    power: s.power ?? null,
    skillType: s.skillType ?? null,
    iconFile: s.iconFile ?? null,
    description: s.description ?? null,
    source: 'l2api-acis-interlude',
  }))

  const uniqueSkillsMap = new Map()
  for (const sl of skillLevels) {
    const prev = uniqueSkillsMap.get(sl.skillId)
    if (!prev || sl.level > prev.maxLevel) {
      uniqueSkillsMap.set(sl.skillId, {
        skillId: sl.skillId,
        name: sl.name,
        maxLevel: sl.level,
        operateType: sl.operateType,
        skillType: sl.skillType,
        isMagic: Boolean(sl.isMagic),
        iconFile: sl.iconFile,
        description: sl.description,
      })
    }
  }
  const uniqueSkills = [...uniqueSkillsMap.values()]

  // Drops & Spoils (escala aCis: 1.000.000 = 100%)
  const dropsFlat = []
  for (const tbl of ds.drops) {
    const npcId = Number(tbl.npcId)
    for (const cat of tbl.categories || []) {
      const catId = Number(cat.categoryId ?? 0)
      const kind = catId === -1 ? 'Spoil' : 'Drop'
      for (const entry of cat.drops || []) {
        const rawChance = Number(entry.chance ?? 0)
        dropsFlat.push({
          npcId,
          npcName: tbl.npcName ?? npcById.get(npcId)?.name ?? `NPC #${npcId}`,
          itemId: Number(entry.itemId),
          itemName: itemById.get(Number(entry.itemId))?.name ?? `Item #${entry.itemId}`,
          categoryId: catId,
          kind,
          minCount: Number(entry.min ?? 1),
          maxCount: Number(entry.max ?? 1),
          chanceRaw: rawChance,
          chancePct: Number((rawChance / 10000).toFixed(4)),
          source: 'l2api-acis-interlude',
        })
      }
    }
  }

  // Spawns (40.878 coordenadas geodata)
  const spawns = ds.spawns.map((sp, idx) => ({
    id: idx + 1,
    npcId: Number(sp.npcId),
    x: Number(sp.x),
    y: Number(sp.y),
    z: Number(sp.z),
    heading: Number(sp.heading ?? 0),
    respawnDelay: Number(sp.respawnDelay ?? 0),
    respawnRandom: Number(sp.respawnRandom ?? 0),
    periodOfDay: sp.periodOfDay ?? 0,
    source: 'l2api-acis-interlude',
  }))

  // Recipes (871 receitas C6)
  const recipes = ds.recipes.map((r) => {
    const product = itemById.get(Number(r.productItemId))
    const recipeItem = itemById.get(Number(r.recipeItemId))
    return {
      id: Number(r.id),
      recipeItemId: Number(r.recipeItemId),
      recipeItemName: recipeItem?.name ?? `Recipe #${r.recipeItemId}`,
      productItemId: Number(r.productItemId),
      productName: product?.name ?? `Item #${r.productItemId}`,
      productGrade: product?.grade ?? 'NG',
      productCount: Number(r.productCount ?? 1),
      successRate: Number(r.successRate ?? 100),
      craftLevel: Number(r.level ?? 1),
      mpConsume: Number(r.mpConsume ?? 0),
      isDwarven: Boolean(r.isDwarven),
      ingredients: (r.ingredients || []).map((ing) => ({
        itemId: Number(ing.itemId),
        name: itemById.get(Number(ing.itemId))?.name ?? `Item #${ing.itemId}`,
        count: Number(ing.count ?? 1),
      })),
      iconFile: recipeItem?.iconFile ?? product?.iconFile ?? null,
      source: 'l2api-acis-interlude',
    }
  })

  // Quests (329 quests + enriquecimento com questname.json 342)
  const questnameMap = ds.questname || {}
  const quests = ds.quests.map((q) => {
    const qn = questnameMap[String(q.id)] || {}
    return {
      id: Number(q.id),
      slug: `${slugify(q.name || `quest-${q.id}`)}-${q.id}`,
      name: String(q.name || `Quest #${q.id}`),
      scriptFile: q.scriptFile ?? null,
      levelMin: q.levelMin ?? null,
      repeatable: Boolean(q.repeatable),
      raceRestrictions: q.raceRestrictions || [],
      classRestrictions: q.classRestrictions || [],
      startNpcIds: q.startNpcIds || [],
      talkNpcIds: q.talkNpcIds || [],
      killNpcIds: q.killNpcIds || [],
      questItemIds: q.questItemIds || [],
      rewards: q.rewards ?? null,
      clientDescription: qn.description ?? null,
      stepsCount: Array.isArray(qn.steps) ? qn.steps.length : 0,
      source: 'l2api-acis-interlude',
    }
  })

  // Classes (89 classes)
  const classes = ds.classes.map((c) => ({
    id: Number(c.id),
    slug: slugify(c.name || `class-${c.id}`),
    name: String(c.name),
    race: String(c.race || ''),
    type: String(c.type || ''),
    professionLevel: Number(c.professionLevel ?? 0),
    parentClassId: c.parentClassId ?? null,
    skillsCount: Array.isArray(c.skills) ? c.skills.length : 0,
    source: 'l2api-acis-interlude',
  }))

  // Armor Sets (51 sets com P.Def numérico derivado dos itens canônicos!)
  const armorSets = ds['armor-sets'].map((as) => {
    const piecesObj = as.pieces || {}
    const pieceEntries = Object.entries(piecesObj)
      .filter(([, itemId]) => itemId !== null && itemId !== undefined)
      .map(([slot, itemId]) => {
        const it = itemById.get(Number(itemId))
        return {
          slot,
          itemId: Number(itemId),
          name: it?.name ?? `Item #${itemId}`,
          grade: it?.grade ?? 'NG',
          armorType: it?.armorType ?? null,
          pDef: it?.pDef ?? null,
          iconFile: it?.iconFile ?? null,
        }
      })

    const chest = pieceEntries.find((p) => p.slot === 'chest') ?? pieceEntries[0]
    const totalArmorPDef = pieceEntries
      .filter((p) => p.slot !== 'shield')
      .reduce((acc, p) => acc + (typeof p.pDef === 'number' ? p.pDef : 0), 0)
    const shieldPDef = pieceEntries.find((p) => p.slot === 'shield')?.pDef ?? 0
    const bonusSkillId = as.bonusSkill ? Number(String(as.bonusSkill).split('-')[0]) : null
    const bonusSkill = bonusSkillId ? uniqueSkillsMap.get(bonusSkillId) : null

    return {
      id: Number(as.id),
      slug: slugify(as.name || `set-${as.id}`),
      name: String(as.name),
      grade: chest?.grade ?? 'NG',
      armorType: chest?.armorType ?? 'Outro',
      pieces: pieceEntries,
      totalArmorPDef: totalArmorPDef > 0 ? totalArmorPDef : null,
      shieldPDef: typeof shieldPDef === 'number' && shieldPDef > 0 ? shieldPDef : null,
      bonusSkillRef: as.bonusSkill ?? null,
      bonusDescription: bonusSkill?.description ?? null,
      source: 'l2api-acis-interlude',
    }
  })

  // Hennas (180 hennas)
  const hennas = ds.hennas.map((h) => ({
    symbolId: Number(h.symbolId),
    dyeItemId: Number(h.dyeItemId),
    dyeName: itemById.get(Number(h.dyeItemId))?.name ?? h.displayName ?? `Dye #${h.dyeItemId}`,
    displayName: String(h.displayName || h.shortLabel || `Henna #${h.symbolId}`),
    shortLabel: String(h.shortLabel || ''),
    price: Number(h.price ?? 0),
    statChanges: h.statChanges || {},
    allowedClassIds: h.allowedClassIds || [],
    iconName: h.iconName ?? null,
    iconFile: h.iconFile ?? null,
    source: 'l2api-acis-interlude',
  }))

  // Hunting zones / Locations (209)
  const locations = ds.huntingzones.map((z) => ({
    id: Number(z.id),
    slug: slugify(z.name || `zone-${z.id}`),
    name: String(z.name),
    type: String(z.type ?? 'zone'),
    minLevel: z.minLevel ?? null,
    x: Number(z.x ?? 0),
    y: Number(z.y ?? 0),
    z: Number(z.z ?? 0),
    source: 'l2api-acis-interlude',
  }))

  // Regions (19)
  const regionsList = Array.isArray(ds.regions?.regions) ? ds.regions.regions : []
  const regions = regionsList.map((reg) => ({
    id: Number(reg.id),
    slug: slugify(reg.name || `region-${reg.id}`),
    name: String(reg.name),
    source: 'l2api-acis-interlude',
  }))

  // Buylists (463), Multisells (11), Spellbooks (334)
  const buylists = ds.buylists.map((b) => ({
    id: Number(b.id),
    npcId: b.npcId !== null && b.npcId !== undefined ? Number(b.npcId) : null,
    productsCount: Array.isArray(b.products) ? b.products.length : 0,
    products: b.products || [],
  }))

  const multisells = ds.multisells.map((m) => ({
    id: Number(m.id),
    npcIds: m.npcIds || [],
    maintainEnchantment: Boolean(m.maintainEnchantment),
    entriesCount: Array.isArray(m.entries) ? m.entries.length : 0,
  }))

  const spellbooks = ds.spellbooks.map((sb) => ({
    skillId: Number(sb.skillId),
    skillName: uniqueSkillsMap.get(Number(sb.skillId))?.name ?? `Skill #${sb.skillId}`,
    itemId: Number(sb.itemId),
    itemName: itemById.get(Number(sb.itemId))?.name ?? `Item #${sb.itemId}`,
  }))

  return {
    items,
    npcs,
    monsters: npcs.filter((n) => n.isMonster),
    raidBosses: npcs.filter((n) => n.isRaidBoss),
    skillLevels,
    uniqueSkills,
    dropsFlat,
    spawns,
    recipes,
    quests,
    classes,
    armorSets,
    hennas,
    locations,
    regions,
    buylists,
    multisells,
    spellbooks,
  }
}
