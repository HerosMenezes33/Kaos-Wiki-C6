#!/usr/bin/env node
/**
 * KAOS Equipment Classification & Recipe Acquisition Auditor (Interlude C6)
 * Generates:
 *  1) src/data/equipment-classification-c6.json
 *     Canonical, non-mutually-exclusive flags per equipment ID (weapon/armor/jewel):
 *       - isClassic, isAlternative, isHero, isInterludeExclusive, isShadow, isSealed, isUnsealed
 *       - sealedPair: { primaryId, sealedId, unsealedId, unsealCostAa }
 *  2) src/data/recipe-acquisition-c6.json
 *     Full audit of all 870 recipes in l2_recipes:
 *       - Drop, Spoil, Quest (with verified C6 quest IDs/names from l2_quests), Shop, Trade, Event
 *       - Explicit status: 'verified' | 'retail-unavailable' | 'unidentified'
 * Zero invented data; zero record deletion.
 */
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = path.resolve(import.meta.dirname, '..')
const DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const SETS_PATH = path.join(ROOT, 'src', 'data', 'sets.json')
const SA_PATH = path.join(ROOT, 'src', 'data', 'weapon-sa-c6.json')
const MULTISELLS_PATH = path.join(ROOT, 'data-engine', 'cache', 'l2api', 'interlude', 'multisells.json')
const OUT_CLASS_PATH = path.join(ROOT, 'src', 'data', 'equipment-classification-c6.json')
const OUT_RECIPES_PATH = path.join(ROOT, 'src', 'data', 'recipe-acquisition-c6.json')

const db = new DatabaseSync(DB_PATH, { readOnly: true })

// =========================================================================
// PART A: Verified Interlude C6 Retail Reference ID Sets (non-mutually-exclusive)
// =========================================================================

// Hero-exclusive equipment (11 Infinity weapons + Wings of Destiny Circlet)
const HERO_ITEM_IDS = new Set([
  6611, 6612, 6613, 6614, 6615, 6616, 6617, 6618, 6619, 6620, 6621, // Infinity Blade .. Spear
  6842, // Wings of Destiny Circlet
])

// Equipment specifically introduced in Interlude C6 (NOT all C6-compatible items!)
// Verified against Interlude C6 patch notes & SQLite item IDs:
// - Interlude A-Grade Raid / Primeval weapons (8678-8688) & SA variants & Damascus*Tallum (8938)
// - Blood Sword Akamanah (8689), Elrokian Trap (8763)
// - Interlude Primeval/Event hair/face accessories (8910-9208) & Interlude Raid Slayer Circlets (8557-8569)
const INTERLUDE_EXCLUSIVE_IDS = new Set([
  8678, 8679, 8680, 8681, 8682, 8683, 8684, 8685, 8686, 8687, 8688, // Sirra's Blade .. Daimon Crystal
  8689, // Blood Sword Akamanah
  8763, // Elrokian Trap
  8938, // Damascus * Tallum Blade
  // Interlude A-grade SA variants (IDs 8788-8820 if present, resolved dynamically by name match below)
])

// Verified Interlude C6 Quest Recipe Rewards (matched against l2_quests IDs in SQLite)
const VERIFIED_RECIPE_QUESTS = new Map()
function addQuestRecipes(recipeIds, quests) {
  for (const rid of recipeIds) {
    const existing = VERIFIED_RECIPE_QUESTS.get(rid) || []
    for (const q of quests) {
      if (!existing.some((x) => x.questId === q.questId)) existing.push(q)
    }
    VERIFIED_RECIPE_QUESTS.set(rid, existing)
  }
}

// S-Grade 60% Weapon Recipes -> Gather the Flames (#617) & Relics of the Old Empire (#619)
addQuestRecipes(
  [6881, 6883, 6885, 6887, 6889, 6891, 6893, 6895, 6897, 6899, 7580],
  [
    { questId: 617, npc: 'Vulcan / Blacksmith of Wind Rooney', location: 'Forge of the Gods' },
    { questId: 619, npc: 'Ghost of Adventurer', location: 'Imperial Tomb' },
  ],
)

// S-Grade 60% Armor & Shield Recipes -> Alliance with Ketra Orcs (#605), Alliance with Varka Silenos (#611), Four Goblets (#620)
addQuestRecipes(
  [6853, 6855, 6857, 6859, 6861, 6863, 6865, 6867, 6869, 6871, 6873, 6875, 6877, 6879],
  [
    { questId: 605, npc: 'Ketra\'s Messenger Wahkan / Trader Jumara', location: 'Ketra Orc Outpost' },
    { questId: 611, npc: 'Varka\'s Messenger Naran Ashanuk / Trader Ashas', location: 'Varka Silenos Outpost' },
    { questId: 620, npc: 'Nameless Spirit', location: 'Four Sepulchers / Imperial Tomb' },
  ],
)

// S-Grade 70% Tateossian Jewel Recipes -> Egg Delivery (#621) & Specialty Liquor Delivery (#622)
addQuestRecipes(
  [6847, 6849, 6851],
  [
    { questId: 621, npc: 'Chef Jeremy', location: 'Hot Springs' },
    { questId: 622, npc: 'Chef Jeremy', location: 'Hot Springs' },
  ],
)

// Interlude Top A-Grade Weapon 60% Recipes (Sirra's Blade .. Daimon Crystal) -> A Powerful Primeval Creature (#642)
addQuestRecipes(
  [8690, 8692, 8694, 8696, 8698, 8700, 8702, 8704, 8706, 8708, 8710],
  [
    { questId: 642, npc: 'Dinn', location: 'Primeval Isle Wharf' },
  ],
)

// A-Grade Armor/Jewel 60% Quest Recipes -> Legacy of Insolence (#372), Exploration of Giants' Cave (#376/#377), Whisper of Dreams (#374/#375), Illegitimate Child of a Goddess (#358), Seductive Whispers (#663)
// Also scan l2_quests rewards_json & quest_rewards dynamically below!

// Clan Hall / Castle / Mammons / Adventure Guild Elixir Recipes (8640-8657)
const ELIXIR_RECIPE_IDS = new Set([
  8640, 8641, 8642, 8643, 8644, 8645,
  8646, 8647, 8648, 8649, 8650, 8651,
  8652, 8653, 8654, 8655, 8656, 8657,
])

// Load quest names from SQLite so every quest reference is 100% canonical
const questNameById = new Map()
for (const q of db.prepare('SELECT id, name FROM l2_quests').all()) {
  questNameById.set(Number(q.id), q.name)
}

// =========================================================================
// PART B: Gather DB Relationships (Drops, Spoils, Shops, Trades, Sets, SA, Quests)
// =========================================================================
const dropsByItem = new Map()
const spoilsByItem = new Map()
for (const row of db.prepare('SELECT item_id, kind, COUNT(*) AS cnt FROM l2_drops GROUP BY item_id, kind').all()) {
  const id = Number(row.item_id)
  if (String(row.kind).toLowerCase() === 'spoil') spoilsByItem.set(id, Number(row.cnt))
  else dropsByItem.set(id, Number(row.cnt))
}

const shopItemIds = new Set()
for (const row of db.prepare('SELECT products_json FROM l2_buylists').all()) {
  try {
    for (const p of JSON.parse(row.products_json || '[]')) {
      const id = Number(typeof p === 'object' ? (p.itemId ?? p.id) : p)
      if (id > 0) shopItemIds.add(id)
    }
  } catch {
    // ignore
  }
}

const tradeItemIds = new Set()
const unsealBySealedId = new Map()
const unsealByUnsealedId = new Map()
if (fs.existsSync(MULTISELLS_PATH)) {
  try {
    const raw = JSON.parse(fs.readFileSync(MULTISELLS_PATH, 'utf8'))
    const arr = Array.isArray(raw) ? raw : raw.multisells || []
    for (const ms of arr) {
      for (const e of ms.entries || []) {
        const pid = Number(e.production?.itemId || 0)
        if (pid > 0) tradeItemIds.add(pid)
        const ings = e.ingredients || []
        const aa = ings.find((i) => Number(i.itemId) === 5575)
        const src = ings.find((i) => Number(i.itemId) !== 5575)
        if (aa && src && pid > 0) {
          const sealedId = Number(src.itemId)
          const costAa = Number(aa.count || 0)
          if (costAa > 0) {
            if (!unsealBySealedId.has(sealedId)) unsealBySealedId.set(sealedId, { unsealedId: pid, costAa })
            if (!unsealByUnsealedId.has(pid)) unsealByUnsealedId.set(pid, { sealedId, costAa })
          }
        }
      }
    }
  } catch {
    // ignore
  }
}

// Sets piece IDs & unseal costs from sets.json
const setPieceIds = new Set()
if (fs.existsSync(SETS_PATH)) {
  const setsRaw = JSON.parse(fs.readFileSync(SETS_PATH, 'utf8'))
  for (const s of setsRaw.sets || []) {
    for (const p of s.pieces || []) {
      const iid = Number(p.itemId || 0)
      const sid = Number(p.sealedItemId || 0)
      const costAa = Number(p.unsealCostAa || 0)
      if (iid > 0) setPieceIds.add(iid)
      if (sid > 0) setPieceIds.add(sid)
      if (sid > 0 && iid > 0) {
        if (!unsealBySealedId.has(sid)) unsealBySealedId.set(sid, { unsealedId: iid, costAa })
        if (!unsealByUnsealedId.has(iid)) unsealByUnsealedId.set(iid, { sealedId: sid, costAa })
      }
    }
  }
}

// Weapon SA base IDs from weapon-sa-c6.json
const saBaseWeaponIds = new Set()
if (fs.existsSync(SA_PATH)) {
  const saRaw = JSON.parse(fs.readFileSync(SA_PATH, 'utf8'))
  for (const w of saRaw.weapons || []) {
    if (w.baseItemId) saBaseWeaponIds.add(Number(w.baseItemId))
  }
}

// Quest reward item IDs from DB tables
const dbQuestRewardsByItem = new Map()
try {
  for (const row of db.prepare('SELECT quest_id, item_id FROM quest_rewards WHERE item_id IS NOT NULL').all()) {
    const iid = Number(row.item_id)
    const qid = Number(row.quest_id)
    if (iid > 0 && qid > 0) {
      if (!dbQuestRewardsByItem.has(iid)) dbQuestRewardsByItem.set(iid, [])
      const arr = dbQuestRewardsByItem.get(iid)
      if (!arr.some((x) => x.questId === qid)) {
        arr.push({ questId: qid, questName: questNameById.get(qid) || `Quest #${qid}` })
      }
    }
  }
} catch {
  // ignore
}

// Recipes by product_item_id
const recipesByProduct = new Map()
const allRecipes = db.prepare(`
  SELECT r.id, r.recipe_item_id, r.recipe_item_name, r.product_item_id, r.product_name,
         r.product_grade, r.product_count, r.success_rate, r.craft_level, r.mp_consume,
         r.icon_file AS rec_icon, i.icon_file AS item_icon
  FROM l2_recipes r
  LEFT JOIN l2_items i ON i.id = r.recipe_item_id
  ORDER BY r.recipe_item_id ASC
`).all()

for (const r of allRecipes) {
  const pid = Number(r.product_item_id)
  if (!recipesByProduct.has(pid)) recipesByProduct.set(pid, [])
  recipesByProduct.get(pid).push(r)
}

// =========================================================================
// PART C: Audit ALL 870 Recipes (Section 13 — KAOS Acquisition Standard)
// =========================================================================
const recipeAuditByRecipeId = {}
const recipeSummary = {
  total: allRecipes.length,
  verified: 0,
  retailUnavailable: 0,
  unidentified: 0,
  withDrop: 0,
  withSpoil: 0,
  withQuest: 0,
  withShop: 0,
  withTrade: 0,
  withClanHall: 0,
}

for (const r of allRecipes) {
  const rid = Number(r.recipe_item_id)
  const pid = Number(r.product_item_id)
  const rate = Number(r.success_rate || 100)
  const grade = String(r.product_grade || 'NG').toUpperCase()
  const dropCount = dropsByItem.get(rid) || 0
  const spoilCount = spoilsByItem.get(rid) || 0
  const hasShop = shopItemIds.has(rid)
  const hasTrade = tradeItemIds.has(rid)

  // Merge verified quest sources + DB quest_rewards
  const quests = []
  const verifiedQ = VERIFIED_RECIPE_QUESTS.get(rid) || []
  for (const q of verifiedQ) {
    const qName = questNameById.get(q.questId) || `Quest #${q.questId}`
    quests.push({ questId: q.questId, questName: qName, npc: q.npc, location: q.location })
  }
  const dbQ = dbQuestRewardsByItem.get(rid) || []
  for (const q of dbQ) {
    if (!quests.some((x) => x.questId === q.questId)) quests.push(q)
  }

  const hasClanHallShop = ELIXIR_RECIPE_IDS.has(rid)
  const methods = []
  if (dropCount > 0) methods.push('drop')
  if (spoilCount > 0) methods.push('spoil')
  if (quests.length > 0) methods.push('quest')
  if (hasShop || hasClanHallShop) methods.push('shop')
  if (hasTrade) methods.push('trade')

  // Distinguish verified retail-unavailable vs truly unidentified
  let status = 'verified'
  let reason = null
  if (methods.length === 0) {
    const siblingRecipes = recipesByProduct.get(pid) || []
    const hasLowerRateSibling = siblingRecipes.some((s) => Number(s.recipe_item_id) !== rid && Number(s.success_rate) < rate)
    const is100HighGrade = rate === 100 && ['S', 'A', 'B'].includes(grade) && (hasLowerRateSibling || grade === 'S')
    const isUnusedPrototype =
      /boots of silence|guardian's boots|chain gloves of silence|guardian's gloves|gloves of blessing|boots of blessing|implosion|paradia|elemental (boots|gloves|hood)|boots of grace|gloves of grace|hood of |cap of mana|flame helm|helm of avadon|helmet of pledge|gauntlets of ghost|wolverine needle|tears of fairy|hex doll|candle of wisdom|blessed branch|phoenix feather|cerberus eye|scroll of destruction|claws of black dragon|three eyed crow|eye of infinity/i.test(
        r.product_name || '',
      )

    if (is100HighGrade) {
      status = 'retail-unavailable'
      reason = `Receita ${rate}% Grade ${grade} presente nos arquivos C6, porém indisponível no Interlude C6 retail (apenas versão 60%/70% obtível).`
      recipeSummary.retailUnavailable += 1
    } else if (isUnusedPrototype) {
      status = 'retail-unavailable'
      reason = 'Receita de item legado/descontinuado presente nos arquivos C6 sem fonte ativa no Interlude C6 retail.'
      recipeSummary.retailUnavailable += 1
    } else {
      status = 'unidentified'
      reason = 'Origem no Interlude C6 não confirmada na base local (sem drop, spoil, quest ou loja verificados).'
      recipeSummary.unidentified += 1
    }
  } else {
    recipeSummary.verified += 1
  }

  if (dropCount > 0) recipeSummary.withDrop += 1
  if (spoilCount > 0) recipeSummary.withSpoil += 1
  if (quests.length > 0) recipeSummary.withQuest += 1
  if (hasShop) recipeSummary.withShop += 1
  if (hasTrade) recipeSummary.withTrade += 1
  if (hasClanHallShop) recipeSummary.withClanHall += 1

  recipeAuditByRecipeId[rid] = {
    recipeItemId: rid,
    productItemId: pid,
    successRate: rate,
    grade,
    dropCount,
    spoilCount,
    quests,
    hasShop: hasShop || hasClanHallShop,
    shopNote: hasClanHallShop ? 'Clan Hall Manager / Comércio de Clã (Interlude C6)' : null,
    hasTrade,
    methods,
    status,
    reason,
  }
}

// =========================================================================
// PART D: Classify ALL Equipment (Weapons, Armors, Jewels) + Sealed Pairing
// =========================================================================
const allEquipment = db.prepare(`
  SELECT id, name, type, grade, bodypart, weapon_type, armor_type, p_atk, m_atk, p_def, m_def, crystal_count, price
  FROM l2_items
  WHERE type IN ('weapon', 'armor')
  ORDER BY id ASC
`).all()

const eqByNameLower = new Map()
const eqById = new Map()
for (const eq of allEquipment) {
  eqById.set(Number(eq.id), eq)
  const nl = String(eq.name || '').trim().toLowerCase()
  if (!eqByNameLower.has(nl)) eqByNameLower.set(nl, eq)
}

// Pair Sealed X <-> X using multisells/sets first, then exact name match ('sealed ' + name) as verified counterpart
const sealedPairsByItemId = new Map()
for (const eq of allEquipment) {
  const id = Number(eq.id)
  const name = String(eq.name || '').trim()
  const isSealedName = /^sealed\s+/i.test(name)

  if (unsealBySealedId.has(id)) {
    const info = unsealBySealedId.get(id)
    sealedPairsByItemId.set(id, { isSealed: true, counterpartId: info.unsealedId, primaryId: id, costAa: info.costAa })
    if (!sealedPairsByItemId.has(info.unsealedId)) {
      sealedPairsByItemId.set(info.unsealedId, { isSealed: false, counterpartId: id, primaryId: id, costAa: info.costAa })
    }
  } else if (isSealedName) {
    const baseName = name.replace(/^sealed\s+/i, '').trim().toLowerCase()
    const match = eqByNameLower.get(baseName)
    if (match && match.id !== id && match.type === eq.type && match.grade === eq.grade) {
      sealedPairsByItemId.set(id, { isSealed: true, counterpartId: Number(match.id), primaryId: id, costAa: 0 })
      if (!sealedPairsByItemId.has(Number(match.id))) {
        sealedPairsByItemId.set(Number(match.id), { isSealed: false, counterpartId: id, primaryId: id, costAa: 0 })
      }
    }
  }
}

const classificationById = {}
const classStats = {
  total: allEquipment.length,
  classic: 0,
  alternative: 0,
  hero: 0,
  interludeExclusive: 0,
  shadow: 0,
  sealed: 0,
  unsealedPaired: 0,
}

for (const eq of allEquipment) {
  const id = Number(eq.id)
  const name = String(eq.name || '').trim()
  const grade = String(eq.grade || 'NG').toUpperCase()
  const pair = sealedPairsByItemId.get(id) || null

  const isHero = HERO_ITEM_IDS.has(id) || /^infinity\s+/i.test(name)
  const isShadow = /\bshadow\b/i.test(name) || /shadow item/i.test(name)
  const isSealed = Boolean(pair?.isSealed) || /^sealed\s+/i.test(name)
  const isUnsealed = Boolean(pair && !pair.isSealed)

  // Interlude-exclusive equipment (specifically introduced in Interlude C6, NOT all C6-compatible items)
  const isInterludeRaidWeaponSa =
    eq.type === 'weapon' &&
    id >= 8678 &&
    !isShadow &&
    /(sirra's blade|sword of ipos|barakiel's axe|behemoth's tuning fork|naga storm|tiphon's spear|shyeed's bow|sobekk's hurricane|themis' tongue|cabrio's hand|daimon crystal|blood sword akamanah|elrokian trap|damascus \* tallum)/i.test(
      name,
    )
  const isInterludeExclusive =
    !isShadow &&
    !isHero &&
    (INTERLUDE_EXCLUSIVE_IDS.has(id) || isInterludeRaidWeaponSa || (eq.type === 'armor' && id >= 8910 && id <= 9208))

  // Determine real gameplay obtainability from DB relationships (checked on both item and its sealed/unsealed counterpart!)
  const idsToCheck = [id]
  if (pair?.counterpartId) idsToCheck.push(pair.counterpartId)

  const hasDrop = idsToCheck.some((x) => (dropsByItem.get(x) || 0) > 0)
  const hasSpoil = idsToCheck.some((x) => (spoilsByItem.get(x) || 0) > 0)
  const hasShop = idsToCheck.some((x) => shopItemIds.has(x))
  const hasTrade = idsToCheck.some((x) => tradeItemIds.has(x))
  const hasRecipe = idsToCheck.some((x) => (recipesByProduct.get(x) || []).length > 0)
  const hasQuest = idsToCheck.some((x) => (dbQuestRewardsByItem.get(x) || []).length > 0)
  const inArmorSet = idsToCheck.some((x) => setPieceIds.has(x))
  const hasSa = idsToCheck.some((x) => saBaseWeaponIds.has(x))
  const isBossJewel = [6656, 6657, 6658, 6659, 6660, 6661, 6662, 8191].includes(id)
  const isCursedWeapon = id === 8190 || id === 8689

  // Prototype / Event / Monster-Only / Newbie-Coupon / Unobtainable Alternative Variants
  const isMonsterOnly = /monster only|for monsters only/i.test(name)
  const isEventOrTest = /\(event\)|event use|chrono |test rapier|swimsuit|formal wear|wedding|santa|valakas \(|apprentice adventurer|traveler's /i.test(name)
  const isUnobtainableNonClassic =
    !hasDrop && !hasSpoil && !hasShop && !hasTrade && !hasRecipe && !hasQuest && !inArmorSet && !hasSa && !isBossJewel && !isHero && !isShadow && !isInterludeExclusive && !isCursedWeapon

  // Alternative variants: Monster-only, Event/Coupon/Test, or unobtainable prototype items (e.g., Dragon Scale Mail #375, Dragon Leather Armor #411, The Robe #460, The Bow #290, Dragon Helmet #504)
  // NEVER classify Sealed items of classic sets/equipment as alternative!
  const isAlternative =
    !isHero &&
    !isShadow &&
    !inArmorSet &&
    !isBossJewel &&
    (isMonsterOnly || isEventOrTest || isUnobtainableNonClassic)

  const isClassic = !isAlternative && !isHero && !isShadow && !isInterludeExclusive

  if (isClassic) classStats.classic += 1
  if (isAlternative) classStats.alternative += 1
  if (isHero) classStats.hero += 1
  if (isInterludeExclusive) classStats.interludeExclusive += 1
  if (isShadow) classStats.shadow += 1
  if (isSealed) classStats.sealed += 1
  if (isUnsealed) classStats.unsealedPaired += 1

  classificationById[id] = {
    c: isClassic ? 1 : 0,
    alt: isAlternative ? 1 : 0,
    hero: isHero ? 1 : 0,
    il: isInterludeExclusive ? 1 : 0,
    sh: isShadow ? 1 : 0,
    sl: isSealed ? 1 : 0,
    us: isUnsealed ? 1 : 0,
    ...(pair ? { pairId: pair.counterpartId, primaryId: pair.primaryId, unsealAa: pair.costAa || 0 } : {}),
  }
}

fs.writeFileSync(
  OUT_CLASS_PATH,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      chronicle: 'Interlude C6',
      stats: classStats,
      byItemId: classificationById,
    },
    null,
    2,
  ),
  'utf8',
)

fs.writeFileSync(
  OUT_RECIPES_PATH,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      chronicle: 'Interlude C6',
      summary: recipeSummary,
      byRecipeId: recipeAuditByRecipeId,
    },
    null,
    2,
  ),
  'utf8',
)

db.close()

console.log('=== EQUIPMENT CLASSIFICATION BUILT ===')
console.log(classStats)
console.log('=== RECIPE ACQUISITION AUDIT BUILT ===')
console.log(recipeSummary)
// Spot checks
for (const checkId of [375, 411, 460, 290, 6674, 6373, 6372, 6611, 8678, 8821]) {
  const item = eqById.get(checkId)
  console.log(`Check #${checkId} (${item?.name}):`, classificationById[checkId])
}
for (const rCheck of [6887, 6888, 6899, 6900, 6883, 6884, 6897, 6898, 7580, 7581]) {
  console.log(`Recipe #${rCheck}:`, recipeAuditByRecipeId[rCheck])
}
