import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { dispatchEncyclopediaApi } from './encyclopedia-api.mjs'

/**
 * KAOS API v1 — API própria local do KAOS Atlas servida diretamente do SQLite central
 * (database/kaos-atlas.sqlite), com 0 dependência externa da L2API em runtime.
 */

const LOCAL_DB_PATH = path.resolve('database', 'kaos-atlas.sqlite')
const PUBLIC_DB_PATH = path.resolve('database', 'kaos-public-c6.sqlite')
const REPORTS_DIR = path.resolve('data-engine', 'reports')
const RECONCILED_QUESTS_PATH = path.resolve('src', 'data', 'quests-reconciled.json')

const SETS_JSON_PATH = path.resolve('src', 'data', 'sets.json')
const MECHANICS_JSON_PATH = path.resolve('src', 'data', 'mechanics.json')
const ATLAS_JSON_PATH = path.resolve('src', 'data', 'atlas.json')
const LOCAL_L2API_CACHE_DIR = path.resolve('data-engine', 'cache', 'l2api', 'interlude')
const PUBLIC_CACHE_DIR = path.resolve('database', 'public-cache')
const L2API_CACHE_DIR = fs.existsSync(LOCAL_L2API_CACHE_DIR) ? LOCAL_L2API_CACHE_DIR : PUBLIC_CACHE_DIR

let cachedDb = null
let cachedReconciledQuests = null
let cachedReconciledQuestsMtime = 0
let cachedStaticSummaries = null
let cachedSkillNpcIndex = null
let cachedClassesTree = null
let cachedSpellbooksBySkill = null
let cachedLuxuryShop = null

function getClassesTreeCache() {
  if (cachedClassesTree) return cachedClassesTree
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(L2API_CACHE_DIR, 'classes.json'), 'utf8'))
    const arr = Array.isArray(raw) ? raw : raw.classes || []
    const byId = new Map()
    const bySlug = new Map()
    for (const c of arr) {
      const slug = String(c.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      const entry = { ...c, slug }
      byId.set(Number(c.id), entry)
      bySlug.set(slug, entry)
    }
    cachedClassesTree = { list: [...byId.values()], byId, bySlug }
  } catch {
    cachedClassesTree = { list: [], byId: new Map(), bySlug: new Map() }
  }
  return cachedClassesTree
}

function getSpellbooksCache(db) {
  if (cachedSpellbooksBySkill) return cachedSpellbooksBySkill
  const map = new Map()
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(L2API_CACHE_DIR, 'spellbooks.json'), 'utf8'))
    const itemStmt = db.prepare('SELECT id, name, icon_name FROM l2_items WHERE id = ?')
    for (const row of raw) {
      const it = itemStmt.get(Number(row.itemId))
      map.set(Number(row.skillId), {
        itemId: Number(row.itemId),
        name: it?.name ?? `Spellbook #${row.itemId}`,
        iconName: it?.icon_name ?? null,
      })
    }
  } catch {
    // fallback empty
  }
  cachedSpellbooksBySkill = map
  return map
}

function getLuxuryShopCatalog(db) {
  if (cachedLuxuryShop) return cachedLuxuryShop
  const products = []
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(L2API_CACHE_DIR, 'multisells.json'), 'utf8'))
    const list = Array.isArray(raw) ? raw : raw.multisells || []
    const itemStmt = db.prepare(`
      SELECT id, slug, name, type, grade, weight, price, bodypart, weapon_type, armor_type,
             etc_item_type, crystal_count, p_atk, m_atk, p_def, m_def, r_crit, p_atk_spd, s_def, icon_name
      FROM l2_items WHERE id = ?
    `)
    const VENDOR_MAP = {
      300974001: { npcId: 30097, npcName: 'Trader Galladucci', section: 'Armas Luxury (Giran)' },
      300984001: { npcId: 30098, npcName: 'Trader Alexandria', section: 'Armaduras & Escudos Luxury (Giran)' },
      300984002: { npcId: 30098, npcName: 'Trader Alexandria', section: 'Acessórios & Soul Crystals (Giran)' },
    }
    for (const ms of list) {
      const msId = Number(ms.id)
      const vendor = VENDOR_MAP[msId]
      if (!vendor) continue
      for (const entry of ms.entries || []) {
        const prodId = Number(entry.production?.itemId)
        if (!prodId) continue
        const it = itemStmt.get(prodId)
        if (!it) continue
        let crystalsB = 0
        let crystalsC = 0
        let crystalsD = 0
        for (const ing of entry.ingredients || []) {
          const iid = Number(ing.itemId)
          const cnt = Number(ing.count || 0)
          if (iid === 1460) crystalsB += cnt
          else if (iid === 1459) crystalsC += cnt
          else if (iid === 1458) crystalsD += cnt
        }
        const bp = String(it.bodypart || '').toLowerCase()
        const at = String(it.armor_type || '').toLowerCase()
        const nm = String(it.name || '').toLowerCase()
        let category = 'accessory'
        if (nm.includes('soul crystal')) category = 'soul_crystal'
        else if (it.type === 'weapon') category = 'weapon'
        else if (bp === 'lhand' || nm.includes('shield')) category = 'shield'
        else if (at === 'heavy') category = 'heavy'
        else if (at === 'light') category = 'light'
        else if (at === 'magic' || nm.includes('robe') || nm.includes('tunic') || nm.includes('stockings')) category = 'robe'
        else if (['rear', 'lear', 'rfinger', 'lfinger', 'neck', 'earring', 'ring', 'necklace'].some((k) => bp.includes(k) || nm.includes(k))) category = 'accessory'
        else if (it.type === 'armor') category = 'heavy'

        products.push({
          itemId: it.id,
          slug: it.slug,
          name: it.name,
          type: it.type,
          grade: (it.grade || 'NONE').toUpperCase(),
          category,
          weaponType: it.weapon_type || null,
          armorType: it.armor_type || null,
          bodypart: it.bodypart || null,
          weight: it.weight ?? 0,
          crystalCount: it.crystal_count ?? 0,
          pAtk: it.p_atk ?? 0,
          mAtk: it.m_atk ?? 0,
          pDef: it.p_def ?? 0,
          mDef: it.m_def ?? 0,
          rCrit: it.r_crit ?? 0,
          pAtkSpd: it.p_atk_spd ?? 0,
          sDef: it.s_def ?? 0,
          iconName: it.icon_name || null,
          crystalsB,
          crystalsC,
          crystalsD,
          vendorNpcId: vendor.npcId,
          vendorNpcName: vendor.npcName,
          vendorLocation: 'Giran Castle Town — Luxury Shop',
          vendorCoords: { x: 79700, y: 148600, z: -3530 },
          multisellId: msId,
          chronicle: 'interlude-c6',
          source: 'l2api-acis-interlude',
        })
      }
    }
  } catch {
    // fallback empty
  }
  cachedLuxuryShop = products
  return products
}

function getSkillNpcIndex(db) {
  if (cachedSkillNpcIndex) return cachedSkillNpcIndex
  const bySkill = new Map()
  const byNpc = new Map()
  const hasEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())
  if (hasEnriched) {
    const rows = db
      .prepare(`
        SELECT e.npc_id, e.skills_json, n.name, n.level, n.npc_type, n.is_monster, n.is_raid_boss, e.portrait_file
        FROM l2_npc_enriched e
        JOIN l2_npcs n ON n.id = e.npc_id
        WHERE e.skills_json IS NOT NULL AND e.skills_json != '[]'
      `)
      .all()
    for (const row of rows) {
      let arr
      try {
        arr = JSON.parse(row.skills_json)
      } catch {
        continue
      }
      if (!Array.isArray(arr)) continue
      const npcSkillIds = []
      for (const sk of arr) {
        const sid = Number(sk.skillId ?? sk.id ?? sk.skill_id)
        if (!Number.isFinite(sid) || sid <= 0) continue
        npcSkillIds.push(sid)
        if (!bySkill.has(sid)) bySkill.set(sid, [])
        bySkill.get(sid).push({
          id: Number(row.npc_id),
          name: row.name,
          level: Number(row.level ?? 0),
          npcType: row.npc_type || 'Monster',
          isRaidBoss: Boolean(row.is_raid_boss),
          isMonster: Boolean(row.is_monster),
          skillLevel: Number(sk.level ?? 1),
          portraitFile: row.portrait_file || null,
        })
      }
      if (npcSkillIds.length > 0) byNpc.set(Number(row.npc_id), npcSkillIds)
    }
    for (const list of bySkill.values()) {
      list.sort((a, b) => Number(b.isRaidBoss) - Number(a.isRaidBoss) || b.level - a.level || a.name.localeCompare(b.name))
    }
  }
  cachedSkillNpcIndex = { bySkill, byNpc }
  return cachedSkillNpcIndex
}

function buildRelatedSkills(db, id, meta, levels, usedByNpcs, byNpcMap) {
  const hasSkillMeta = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_skill_metadata'").get())
  if (!hasSkillMeta) return []
  const currentName = String(meta?.name ?? levels[0]?.name ?? '').trim()
  const coreName = currentName.replace(/^(?:BOSS|NPC|Raid Boss|Clan Hall|Event|Herb of|Item -|Augment:?)\s+/i, '').trim()
  const related = []
  const seen = new Set([Number(id)])

  const addCandidate = (row, reason) => {
    if (!row || seen.has(Number(row.skill_id)) || related.length >= 10) return
    seen.add(Number(row.skill_id))
    related.push({
      skillId: Number(row.skill_id),
      name: row.name,
      category: row.category || 'player',
      subCategory: row.sub_category || 'active',
      operateType: row.operate_type || 'OP_ACTIVE',
      iconFile: row.icon_file || null,
      maxLevel: Number(row.max_level ?? 1),
      relationReason: reason,
    })
  }

  // 1. Variantes exatas ou da mesma família de nome (ex.: BOSS Chant of Life #4784-#4788 + NPC Chant of Life #4097 + Chant of Life #1229)
  if (coreName.length >= 4) {
    const familyRows = db
      .prepare(`
        SELECT skill_id, name, category, sub_category, operate_type, icon_file, max_level
        FROM l2_skill_metadata
        WHERE skill_id <> ? AND (LOWER(name) = LOWER(?) OR LOWER(name) LIKE LOWER(?))
        ORDER BY is_playable DESC, skill_id ASC
        LIMIT 8
      `)
      .all(id, currentName, `%${coreName}%`)
    for (const r of familyRows) {
      const reason = r.name.toLowerCase() === currentName.toLowerCase() ? 'Variante canônica C6' : 'Mesma família de skill'
      addCandidate(r, reason)
    }
  }

  // 2. Para skills de jogador: outras habilidades aprendidas pela mesma classe (mesmo arquétipo/subcategoria)
  const classesArr = meta ? JSON.parse(meta.classes_json || '[]') : []
  if (classesArr.length > 0 && related.length < 10) {
    const primaryClass = classesArr[0]
    const classRows = db
      .prepare(`
        SELECT skill_id, name, category, sub_category, operate_type, icon_file, max_level
        FROM l2_skill_metadata
        WHERE skill_id <> ? AND category = 'player' AND classes_json LIKE ?
        ORDER BY CASE WHEN sub_category = ? THEN 0 ELSE 1 END, min_player_level ASC, skill_id ASC
        LIMIT 12
      `)
      .all(id, `%"classId":${Number(primaryClass.classId)},%`, meta?.sub_category || 'active')
    for (const r of classRows) {
      addCandidate(r, `Mesma classe (${primaryClass.className})`)
    }
  }

  // 3. Para skills de monstros/Raid Bosses/NPCs: outras skills usadas pelos mesmos Bosses/Monstros
  if (usedByNpcs.length > 0 && related.length < 10) {
    const peerSkillCounts = new Map()
    for (const npc of usedByNpcs.slice(0, 12)) {
      const sids = byNpcMap.get(npc.id) || []
      for (const sid of sids) {
        if (seen.has(sid)) continue
        peerSkillCounts.set(sid, (peerSkillCounts.get(sid) || 0) + (npc.isRaidBoss ? 3 : 1))
      }
    }
    const topPeerIds = [...peerSkillCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 10)
      .map(([sid]) => sid)
    if (topPeerIds.length > 0) {
      const placeholders = topPeerIds.map(() => '?').join(',')
      const peerRows = db
        .prepare(`SELECT skill_id, name, category, sub_category, operate_type, icon_file, max_level FROM l2_skill_metadata WHERE skill_id IN (${placeholders})`)
        .all(...topPeerIds)
      const byId = new Map(peerRows.map((r) => [Number(r.skill_id), r]))
      for (const sid of topPeerIds) {
        const r = byId.get(sid)
        if (r) addCandidate(r, usedByNpcs[0].isRaidBoss ? `Usada pelo mesmo Boss (${usedByNpcs[0].name})` : `Usada pelo mesmo monstro (${usedByNpcs[0].name})`)
      }
    }
  }

  // 4. Fallback técnico real: mesma subcategoria + mesmo skill_type (NUNCA ordem alfabética!)
  if (related.length < 6 && meta?.category) {
    const sameEffectRows = db
      .prepare(`
        SELECT skill_id, name, category, sub_category, operate_type, icon_file, max_level
        FROM l2_skill_metadata
        WHERE skill_id <> ? AND category = ? AND sub_category = ?
          AND (? IS NULL OR skill_type = ?)
        ORDER BY ABS(skill_id - ?) ASC
        LIMIT 8
      `)
      .all(id, meta.category, meta.sub_category || 'active', meta.skill_type || null, meta.skill_type || null, id)
    for (const r of sameEffectRows) {
      addCandidate(r, 'Mesmo efeito / categoria C6')
    }
  }

  return related
}

function getStaticSummaries() {
  if (!cachedStaticSummaries) {
    const setsData = fs.existsSync(SETS_JSON_PATH) ? JSON.parse(fs.readFileSync(SETS_JSON_PATH, 'utf8')) : { sets: [] }
    const mechData = fs.existsSync(MECHANICS_JSON_PATH) ? JSON.parse(fs.readFileSync(MECHANICS_JSON_PATH, 'utf8')) : { articles: [] }
    const atlasData = fs.existsSync(ATLAS_JSON_PATH) ? JSON.parse(fs.readFileSync(ATLAS_JSON_PATH, 'utf8')) : { recipes: {}, monsters: {} }
    const setsArr = setsData.sets || []
    const articlesArr = mechData.articles || []
    cachedStaticSummaries = {
      armorSetsPmfun: setsArr.length,
      armorSetPieces: setsArr.reduce((acc, s) => acc + (s.pieces?.length || 0), 0),
      mechanicsArticles: articlesArr.length,
      mechanicsCompatibleC6: articlesArr.filter((a) => a.interludeStatus === 'interlude-c6').length,
      calculatorsCount: 3,
      crafterCuratedRecipes: Object.keys(atlasData.recipes || {}).length,
      crafterCuratedSpawns: Object.keys(atlasData.monsters || {}).length,
    }
  }
  return cachedStaticSummaries
}

function getReconciledQuests() {
  if (fs.existsSync(RECONCILED_QUESTS_PATH)) {
    const stat = fs.statSync(RECONCILED_QUESTS_PATH)
    if (!cachedReconciledQuests || stat.mtimeMs !== cachedReconciledQuestsMtime) {
      const parsed = JSON.parse(fs.readFileSync(RECONCILED_QUESTS_PATH, 'utf8'))
      const allQuests = parsed.quests || []
      const activeQuests = allQuests.filter(
        (q) => q.editorialStatus !== 'archived' && q.guideStatus !== 'local-review-only',
      )
      const byId = new Map()
      const bySlug = new Map()
      for (const q of activeQuests) {
        byId.set(Number(q.gameQuestId), q)
        bySlug.set(String(q.slug).toLowerCase(), q)
      }
      cachedReconciledQuests = {
        summary: parsed.summary || null,
        quests: activeQuests,
        allQuests,
        byId,
        bySlug,
      }
      cachedReconciledQuestsMtime = stat.mtimeMs
    }
  }
  return cachedReconciledQuests
}

function getDb() {
  if (cachedDb) return cachedDb
  for (const file of [LOCAL_DB_PATH, PUBLIC_DB_PATH]) {
    if (!fs.existsSync(file)) continue
    let candidate
    try {
      candidate = new DatabaseSync(file, { readOnly: true })
      const tables = candidate.prepare(
        `SELECT COUNT(*) AS count FROM sqlite_schema WHERE type = 'table'
         AND name IN ('l2_items', 'l2_npcs', 'l2_drops', 'l2_spawns', 'l2_armor_sets')`,
      ).get()
      if (tables.count === 5) {
        cachedDb = candidate
        return cachedDb
      }
    } catch {
      // A missing or unreadable local catalog must not prevent serving the public catalog.
    }
    candidate?.close()
  }
  return null
}

function clampInt(raw, def, min, max) {
  const n = Number.parseInt(String(raw ?? def), 10)
  if (!Number.isFinite(n)) return def
  return Math.max(min, Math.min(max, n))
}

function readJsonReport(filename) {
  const full = path.join(REPORTS_DIR, filename)
  if (!fs.existsSync(full)) return null
  return JSON.parse(fs.readFileSync(full, 'utf8'))
}

function normalizeSlugKey(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function extractTrailingId(raw = '') {
  const clean = decodeURIComponent(String(raw)).trim()
  if (/^\d+$/.test(clean)) return Number(clean)
  const tail = clean.match(/-(\d{1,6})$/)
  if (tail) return Number(tail[1])
  return null
}

function findItemByKey(db, rawKey) {
  const numId = extractTrailingId(rawKey)
  if (numId !== null) {
    const byId = db.prepare('SELECT * FROM l2_items WHERE id = ?').get(numId)
    if (byId) return byId
  }
  const clean = decodeURIComponent(String(rawKey)).trim()
  const exact = db.prepare('SELECT * FROM l2_items WHERE LOWER(name) = LOWER(?) LIMIT 1').get(clean.replace(/-/g, ' '))
  if (exact) return exact
  const slugTarget = normalizeSlugKey(clean)
  if (!slugTarget) return null
  const firstToken = slugTarget.split('-')[0]
  const candidates = db.prepare('SELECT * FROM l2_items WHERE LOWER(name) LIKE ? LIMIT 200').all(`%${firstToken}%`)
  return candidates.find((c) => normalizeSlugKey(c.name) === slugTarget) ?? candidates[0] ?? null
}

function findNpcByKey(db, rawKey) {
  const numId = extractTrailingId(rawKey)
  if (numId !== null) {
    const byId = db.prepare('SELECT * FROM l2_npcs WHERE id = ?').get(numId)
    if (byId) return byId
  }
  const clean = decodeURIComponent(String(rawKey)).trim()
  const exact = db.prepare('SELECT * FROM l2_npcs WHERE LOWER(name) = LOWER(?) LIMIT 1').get(clean.replace(/-/g, ' '))
  if (exact) return exact
  const slugTarget = normalizeSlugKey(clean)
  if (!slugTarget) return null
  const firstToken = slugTarget.split('-')[0]
  const candidates = db.prepare('SELECT * FROM l2_npcs WHERE LOWER(name) LIKE ? LIMIT 200').all(`%${firstToken}%`)
  return candidates.find((c) => normalizeSlugKey(c.name) === slugTarget) ?? null
}

function findSkillIdByKey(db, rawKey) {
  const numId = extractTrailingId(rawKey)
  if (numId !== null) {
    const row = db.prepare('SELECT skill_id FROM l2_skills WHERE skill_id = ? LIMIT 1').get(numId)
    if (row) return Number(row.skill_id)
  }
  const clean = decodeURIComponent(String(rawKey)).trim()
  const exact = db.prepare('SELECT skill_id FROM l2_skills WHERE LOWER(name) = LOWER(?) LIMIT 1').get(clean.replace(/-/g, ' '))
  if (exact) return Number(exact.skill_id)
  const slugTarget = normalizeSlugKey(clean)
  if (!slugTarget) return null
  const firstToken = slugTarget.split('-')[0]
  const candidates = db.prepare('SELECT DISTINCT skill_id, name FROM l2_skills WHERE LOWER(name) LIKE ? LIMIT 200').all(`%${firstToken}%`)
  const hit = candidates.find((c) => normalizeSlugKey(c.name) === slugTarget)
  return hit ? Number(hit.skill_id) : null
}

function findRecipeByKey(db, rawKey) {
  const numId = extractTrailingId(rawKey)
  if (numId !== null) {
    const byRecItem = db.prepare('SELECT * FROM l2_recipes WHERE recipe_item_id = ? LIMIT 1').get(numId)
    if (byRecItem) return byRecItem
    const byProduct = db.prepare('SELECT * FROM l2_recipes WHERE product_item_id = ? ORDER BY success_rate DESC LIMIT 1').get(numId)
    if (byProduct) return byProduct
    const byId = db.prepare('SELECT * FROM l2_recipes WHERE id = ? LIMIT 1').get(numId)
    if (byId) return byId
  }
  const clean = decodeURIComponent(String(rawKey)).trim().replace(/^recipe:/i, '')
  const numAfterPrefix = extractTrailingId(clean)
  if (numAfterPrefix !== null && numAfterPrefix !== numId) {
    const r = db.prepare('SELECT * FROM l2_recipes WHERE recipe_item_id = ? OR product_item_id = ? OR id = ? LIMIT 1').get(numAfterPrefix, numAfterPrefix, numAfterPrefix)
    if (r) return r
  }
  const slugTarget = normalizeSlugKey(clean)
  if (!slugTarget) return null
  const tokens = slugTarget.split('-').filter((t) => t.length >= 3 && t !== 'recipe').slice(0, 3)
  if (!tokens.length) return null
  const candidates = db.prepare('SELECT * FROM l2_recipes WHERE LOWER(product_name) LIKE ? OR LOWER(recipe_item_name) LIKE ? LIMIT 100').all(`%${tokens[0]}%`, `%${tokens[0]}%`)
  return (
    candidates.find((c) => normalizeSlugKey(c.recipe_item_name) === slugTarget || normalizeSlugKey(c.product_name) === slugTarget) ??
    candidates.find((c) => tokens.every((t) => normalizeSlugKey(c.recipe_item_name).includes(t) || normalizeSlugKey(c.product_name).includes(t))) ??
    null
  )
}

function buildRecipeDetailPayload(db, recipeRow) {
  const parseIngs = (row) => {
    try {
      return JSON.parse(row.ingredients_json || '[]')
    } catch {
      return []
    }
  }
  const itemCache = new Map()
  const getItem = (itemId) => {
    if (!itemCache.has(itemId)) {
      itemCache.set(itemId, db.prepare('SELECT id, name, type, grade, icon_file, price, weight FROM l2_items WHERE id = ?').get(itemId) ?? null)
    }
    return itemCache.get(itemId)
  }
  const subRecipeByProduct = new Map()
  const getSubRecipe = (productItemId) => {
    if (!subRecipeByProduct.has(productItemId)) {
      subRecipeByProduct.set(
        productItemId,
        db.prepare('SELECT * FROM l2_recipes WHERE product_item_id = ? ORDER BY success_rate DESC, id ASC LIMIT 1').get(productItemId) ?? null,
      )
    }
    return subRecipeByProduct.get(productItemId)
  }
  const getDropSummary = (itemId) => {
    const drops = db.prepare("SELECT npc_id, npc_name, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Drop' ORDER BY chance_pct DESC LIMIT 5").all(itemId)
    const spoils = db.prepare("SELECT npc_id, npc_name, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Spoil' ORDER BY chance_pct DESC LIMIT 5").all(itemId)
    const dropCount = db.prepare("SELECT COUNT(*) AS c FROM l2_drops WHERE item_id = ? AND kind = 'Drop'").get(itemId).c
    const spoilCount = db.prepare("SELECT COUNT(*) AS c FROM l2_drops WHERE item_id = ? AND kind = 'Spoil'").get(itemId).c
    const top = spoils[0]
      ? { method: 'Spoil', npcId: spoils[0].npc_id, npcName: spoils[0].npc_name, chancePct: spoils[0].chance_pct }
      : drops[0]
        ? { method: 'Drop', npcId: drops[0].npc_id, npcName: drops[0].npc_name, chancePct: drops[0].chance_pct }
        : null
    return { dropCount, spoilCount, topSource: top, topDrops: drops, topSpoils: spoils }
  }

  const rawIngs = parseIngs(recipeRow)
  const ingredients = rawIngs.map((ing) => {
    const it = getItem(Number(ing.itemId))
    const isScrollSelf = Number(ing.itemId) === Number(recipeRow.recipe_item_id)
    const sub = !isScrollSelf ? getSubRecipe(Number(ing.itemId)) : null
    const ds = getDropSummary(Number(ing.itemId))
    return {
      itemId: Number(ing.itemId),
      name: it?.name || ing.name,
      count: Number(ing.count),
      type: it?.type || 'etcitem',
      grade: it?.grade || 'NONE',
      icon_file: it?.icon_file || null,
      price: it?.price ?? null,
      isRecipeScroll: isScrollSelf,
      isCraftable: Boolean(sub),
      subRecipeId: sub ? sub.id : null,
      subRecipeItemId: sub ? sub.recipe_item_id : null,
      subRecipeSuccessRate: sub ? sub.success_rate : null,
      dropCount: ds.dropCount,
      spoilCount: ds.spoilCount,
      topSource: ds.topSource,
    }
  })

  // Expansão recursiva dos materiais intermediários (com proteção contra ciclos)
  const intermediateMap = new Map()
  const baseMaterialTotals = new Map()

  const expand = (ingList, multiplier, visited, depth) => {
    if (depth > 4) return
    for (const ing of ingList) {
      const iid = Number(ing.itemId)
      const needed = Number(ing.count) * multiplier
      const isScrollSelf = iid === Number(recipeRow.recipe_item_id)
      const sub = !isScrollSelf && !visited.has(iid) ? getSubRecipe(iid) : null
      if (sub) {
        const subProdCount = Math.max(1, Number(sub.product_count || 1))
        const craftsNeeded = Math.ceil(needed / subProdCount)
        const subIngs = parseIngs(sub).filter((si) => Number(si.itemId) !== Number(sub.recipe_item_id))
        const existing = intermediateMap.get(sub.id)
        if (existing) {
          existing.totalNeeded += needed
          existing.craftsNeeded += craftsNeeded
        } else {
          intermediateMap.set(sub.id, {
            recipeId: sub.id,
            recipeItemId: sub.recipe_item_id,
            recipeItemName: sub.recipe_item_name,
            productItemId: sub.product_item_id,
            productName: sub.product_name,
            productCount: subProdCount,
            successRate: sub.success_rate,
            craftLevel: sub.craft_level,
            totalNeeded: needed,
            craftsNeeded,
            ingredients: subIngs.map((si) => {
              const sit = getItem(Number(si.itemId))
              return {
                itemId: Number(si.itemId),
                name: sit?.name || si.name,
                countPerCraft: Number(si.count),
                icon_file: sit?.icon_file || null,
              }
            }),
          })
        }
        const nextVisited = new Set(visited)
        nextVisited.add(iid)
        expand(subIngs, craftsNeeded, nextVisited, depth + 1)
      } else {
        const cur = baseMaterialTotals.get(iid)
        if (cur) {
          cur.count += needed
        } else {
          const it = getItem(iid)
          const ds = getDropSummary(iid)
          baseMaterialTotals.set(iid, {
            itemId: iid,
            name: it?.name || ing.name,
            count: needed,
            grade: it?.grade || 'NONE',
            icon_file: it?.icon_file || null,
            isRecipeScroll: isScrollSelf,
            dropCount: ds.dropCount,
            spoilCount: ds.spoilCount,
            topSource: ds.topSource,
          })
        }
      }
    }
  }

  expand(rawIngs, 1, new Set([Number(recipeRow.product_item_id)]), 0)

  const productItem = getItem(Number(recipeRow.product_item_id))
  const scrollObtainment = getDropSummary(Number(recipeRow.recipe_item_id))

  return {
    recipe: {
      ...recipeRow,
      product_icon_file: productItem?.icon_file ?? null,
      product_p_atk: productItem?.p_atk ?? null,
      product_m_atk: productItem?.m_atk ?? null,
      product_p_def: productItem?.p_def ?? null,
      ingredients: rawIngs,
    },
    ingredients,
    intermediateRecipes: [...intermediateMap.values()],
    baseMaterials: [...baseMaterialTotals.values()].sort((a, b) => Number(a.isRecipeScroll) - Number(b.isRecipeScroll) || b.count - a.count),
    recipeObtainment: {
      droppedBy: scrollObtainment.topDrops,
      spoiledBy: scrollObtainment.topSpoils,
      dropCount: scrollObtainment.dropCount,
      spoilCount: scrollObtainment.spoilCount,
    },
    provenance: {
      recipeId: recipeRow.id,
      recipeItemId: recipeRow.recipe_item_id,
      productItemId: recipeRow.product_item_id,
      chronicle: 'Interlude C6',
      source: recipeRow.source || 'l2api-acis-interlude',
      tables: ['l2_recipes', 'l2_items', 'l2_drops'],
    },
  }
}

/**
 * Tenta atender requisições `/api/v1/interlude/*`.
 * Retorna `true` se respondeu, `false` se o pathname não pertence à KAOS API v1.
 */
export function handleKaosApiV1(req, res, urlObj, sendJson) {
  const pathname = urlObj.pathname
  if (!pathname.startsWith('/api/v1/interlude')) return false
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Apenas GET é permitido na API pública de consulta.' })
    return true
  }

  const db = getDb()
  if (!db) {
    sendJson(res, 503, { ok: false, error: 'Database SQLite indisponível.' })
    return true
  }

  const sub = pathname.slice('/api/v1/interlude'.length).replace(/\/+$/, '') || '/'
  const q = (urlObj.searchParams.get('q') ?? '').trim()
  const limit = clampInt(urlObj.searchParams.get('limit'), 50, 1, 200)
  const offset = clampInt(urlObj.searchParams.get('offset'), 0, 0, 50000)

  // /api/v1/interlude — índice de endpoints próprios + contagens reais (Single Source of Truth)
  if (sub === '/') {
    const rec = getReconciledQuests()
    const st = getStaticSummaries()
    const hasSkillMeta = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_skill_metadata'").get())
    const playableSkills = hasSkillMeta
      ? db.prepare('SELECT COUNT(*) AS c FROM l2_skill_metadata WHERE is_playable = 1').get().c
      : db.prepare('SELECT COUNT(DISTINCT skill_id) AS c FROM l2_skills WHERE skill_id < 2000').get().c
    const playableSkillsWithIcons = hasSkillMeta
      ? db.prepare("SELECT COUNT(*) AS c FROM l2_skill_metadata WHERE is_playable = 1 AND icon_file IS NOT NULL AND icon_file <> ''").get().c
      : 0
    const assetsReport = readJsonReport('original-assets-audit.json')
    const counts = {
      items: db.prepare('SELECT COUNT(*) AS c FROM l2_items').get().c,
      npcs: db.prepare('SELECT COUNT(*) AS c FROM l2_npcs').get().c,
      monsters: db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 1').get().c,
      monstersCommon: db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 1 AND is_raid_boss = 0').get().c,
      raidBosses: db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_raid_boss = 1').get().c,
      npcsNonMonster: db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 0 AND is_raid_boss = 0').get().c,
      dropsAndSpoils: db.prepare('SELECT COUNT(*) AS c FROM l2_drops').get().c,
      spawns: db.prepare('SELECT COUNT(*) AS c FROM l2_spawns').get().c,
      skillLevels: db.prepare('SELECT COUNT(*) AS c FROM l2_skills').get().c,
      uniqueSkills: db.prepare('SELECT COUNT(DISTINCT skill_id) AS c FROM l2_skills').get().c,
      playableSkills,
      playableSkillsWithIcons,
      recipes: db.prepare('SELECT COUNT(*) AS c FROM l2_recipes').get().c,
      crafterCuratedRecipes: st.crafterCuratedRecipes,
      crafterCuratedSpawns: st.crafterCuratedSpawns,
      quests: rec?.quests.length ?? db.prepare('SELECT COUNT(*) AS c FROM l2_quests').get().c,
      questsAcisSql: db.prepare('SELECT COUNT(*) AS c FROM l2_quests').get().c,
      questsTotalSteps: rec?.summary?.totalSteps ?? (rec?.quests.reduce((acc, item) => acc + (item.steps?.length || 0), 0) || 0),
      questsVerifiedGuides: rec?.summary?.editorialBreakdown?.verifiedGuide ?? 0,
      questsPartialGuides: rec?.summary?.editorialBreakdown?.partialGuide ?? 0,
      questsArchivedIncompatible: rec?.summary?.editorialBreakdown?.incompatibleArchived ?? 0,
      classes: db.prepare('SELECT COUNT(*) AS c FROM l2_classes').get().c,
      armorSets: db.prepare('SELECT COUNT(*) AS c FROM l2_armor_sets').get().c,
      armorSetsPmfun: st.armorSetsPmfun,
      armorSetPieces: st.armorSetPieces,
      mechanicsArticles: st.mechanicsArticles,
      mechanicsCompatibleC6: st.mechanicsCompatibleC6,
      calculatorsCount: st.calculatorsCount,
      hennas: db.prepare('SELECT COUNT(*) AS c FROM l2_hennas').get().c,
      locations: db.prepare('SELECT COUNT(*) AS c FROM l2_hunting_zones').get().c,
      regions: db.prepare('SELECT COUNT(*) AS c FROM l2_regions').get().c,
      conflicts: db.prepare('SELECT COUNT(*) AS c FROM l2_conflicts').get().c,
      localMonsterPortraits: assetsReport?.physicalIntegrity?.localMonsterSharedModelsResolved ?? 0,
      localMonsterUniqueHashes: assetsReport?.physicalIntegrity?.localMonsterUniqueBinaryHashes ?? 0,
      creaturesCommerciallyApproved: assetsReport?.physicalIntegrity?.creaturesCommerciallyApproved ?? 0,
    }
    sendJson(res, 200, {
      ok: true,
      api: 'KAOS Atlas Structured API v1 (Offline Local SQLite)',
      chronicle: 'Interlude C6',
      counts,
      endpoints: [
        '/api/v1/interlude/items',
        '/api/v1/interlude/items/:id',
        '/api/v1/interlude/npcs',
        '/api/v1/interlude/npcs/:id',
        '/api/v1/interlude/monsters',
        '/api/v1/interlude/skills',
        '/api/v1/interlude/skills/coverage',
        '/api/v1/interlude/skills/:id',
        '/api/v1/interlude/recipes',
        '/api/v1/interlude/quests',
        '/api/v1/interlude/quests/:id',
        '/api/v1/interlude/classes',
        '/api/v1/interlude/armor-sets',
        '/api/v1/interlude/hennas',
        '/api/v1/interlude/locations',
        '/api/v1/interlude/regions',
        '/api/v1/interlude/search?q=',
        '/api/v1/interlude/coverage',
        '/api/v1/interlude/creatures/coverage',
        '/api/v1/interlude/conflicts',
        '/api/v1/interlude/sources',
      ],
    })
    return true
  }

  if (sub === '/coverage') {
    sendJson(res, 200, { ok: true, coverage: readJsonReport('l2api-coverage.json') })
    return true
  }

  if (sub.startsWith('/encyclopedia')) {
    return dispatchEncyclopediaApi(req, res, sub, urlObj, db, sendJson, getReconciledQuests)
  }

  if (sub === '/assets/coverage') {
    sendJson(res, 200, { ok: true, assetsCoverage: readJsonReport('original-assets-audit.json') })
    return true
  }

  if (sub === '/creatures/coverage') {
    sendJson(res, 200, {
      ok: true,
      creatureCoverage: readJsonReport('creature-asset-coverage.json'),
      sourcesAudit: readJsonReport('creature-sources-audit.json'),
    })
    return true
  }

  if (sub === '/conflicts') {
    const rows = db.prepare('SELECT * FROM l2_conflicts ORDER BY severity DESC, entity_type ASC LIMIT ? OFFSET ?').all(limit, offset)
    const total = db.prepare('SELECT COUNT(*) AS c FROM l2_conflicts').get().c
    sendJson(res, 200, { ok: true, total, items: rows })
    return true
  }

  if (sub === '/sources') {
    const runs = db.prepare('SELECT * FROM l2_source_runs ORDER BY imported_at DESC LIMIT 20').all()
    sendJson(res, 200, { ok: true, runs, assetAudit: readJsonReport('l2api-asset-map.json') })
    return true
  }

  // /items e /items/:id (suporta busca multi-token como "Soulshot B" e busca exata por ID)
  if (sub === '/items') {
    const grade = (urlObj.searchParams.get('grade') ?? '').trim().toUpperCase()
    const type = (urlObj.searchParams.get('type') ?? '').trim().toLowerCase()
    const where = []
    const params = []
    if (q) {
      if (/^\d+$/.test(q)) {
        where.push('(id = ? OR name LIKE ?)')
        params.push(Number(q), `%${q}%`)
      } else {
        const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6)
        for (const tok of tokens) {
          where.push('name LIKE ?')
          params.push(`%${tok}%`)
        }
      }
    }
    if (grade) {
      where.push('grade = ?')
      params.push(grade)
    }
    if (type) {
      where.push('type = ?')
      params.push(type)
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_items ${clause}`).get(...params).c
    const rows = db.prepare(`SELECT * FROM l2_items ${clause} ORDER BY id ASC LIMIT ? OFFSET ?`).all(...params, limit, offset)
    sendJson(res, 200, { ok: true, total, limit, offset, items: rows })
    return true
  }

  const itemMatch = sub.match(/^\/items\/([^/]+)$/)
  if (itemMatch) {
    const item = findItemByKey(db, itemMatch[1])
    if (!item) {
      sendJson(res, 404, { ok: false, error: `Item "${decodeURIComponent(itemMatch[1])}" não encontrado.` })
      return true
    }
    const id = Number(item.id)
    const droppedBy = db
      .prepare("SELECT npc_id, npc_name, min_count, max_count, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Drop' ORDER BY chance_pct DESC LIMIT 50")
      .all(id)
    const spoiledBy = db
      .prepare("SELECT npc_id, npc_name, min_count, max_count, chance_pct FROM l2_drops WHERE item_id = ? AND kind = 'Spoil' ORDER BY chance_pct DESC LIMIT 50")
      .all(id)
    const rawRecipes = db.prepare('SELECT * FROM l2_recipes WHERE product_item_id = ? OR recipe_item_id = ?').all(id, id)
    const ingIconStmt = db.prepare('SELECT icon_name, icon_file FROM l2_items WHERE id = ?')
    const recipes = rawRecipes.map((r) => {
      const parsedIngs = JSON.parse(r.ingredients_json || '[]').map((ing) => {
        const meta = ingIconStmt.get(Number(ing.itemId))
        return {
          ...ing,
          icon_name: meta?.icon_name ?? null,
          icon_file: meta?.icon_file ?? null,
        }
      })
      return { ...r, ingredients: parsedIngs }
    })
    const usedInRows = db.prepare('SELECT id, recipe_item_id, recipe_item_name, product_item_id, product_name, product_grade, success_rate, craft_level, ingredients_json FROM l2_recipes WHERE ingredients_json LIKE ? LIMIT 40').all(`%"itemId":${id},%`)
    const usedInRecipes = usedInRows
      .filter((r) => Number(r.recipe_item_id) !== id)
      .map((r) => {
        const ings = JSON.parse(r.ingredients_json || '[]')
        const found = ings.find((i) => Number(i.itemId) === id)
        return {
          id: r.id,
          recipe_item_id: r.recipe_item_id,
          recipe_item_name: r.recipe_item_name,
          product_item_id: r.product_item_id,
          product_name: r.product_name,
          product_grade: r.product_grade,
          success_rate: r.success_rate,
          quantity: found ? Number(found.count) : 1,
        }
      })
    sendJson(res, 200, {
      ok: true,
      item,
      droppedBy,
      spoiledBy,
      recipes,
      usedInRecipes,
      provenance: {
        itemId: id,
        chronicle: 'Interlude C6',
        source: item.source || 'l2api-acis-interlude',
        tables: ['l2_items', 'l2_drops', 'l2_recipes'],
      },
    })
    return true
  }

  // /npcs e /monsters (com filtros de nível, spoil, portrait, tipo, material dropado e ordenação)
  if (sub === '/npcs' || sub === '/monsters') {
    const onlyMonsters = sub === '/monsters'
    const raidOnly = urlObj.searchParams.get('raidOnly') === '1'
    const nonMonsterOnly = urlObj.searchParams.get('nonMonsterOnly') === '1'
    const hasSpoil = urlObj.searchParams.get('hasSpoil') === '1'
    const hasPortrait = urlObj.searchParams.get('hasPortrait') === '1'
    const material = (urlObj.searchParams.get('material') ?? '').trim()
    const minLevel = urlObj.searchParams.get('minLevel') ? clampInt(urlObj.searchParams.get('minLevel'), 1, 1, 90) : null
    const maxLevel = urlObj.searchParams.get('maxLevel') ? clampInt(urlObj.searchParams.get('maxLevel'), 90, 1, 90) : null
    const sortBy = (urlObj.searchParams.get('sort') ?? '').trim()
    const hasEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())

    const where = []
    const params = []
    if (onlyMonsters) where.push('l2_npcs.is_monster = 1')
    if (nonMonsterOnly) where.push('l2_npcs.is_monster = 0 AND l2_npcs.is_raid_boss = 0')
    if (raidOnly) where.push('l2_npcs.is_raid_boss = 1')
    if (minLevel !== null) {
      where.push('l2_npcs.level >= ?')
      params.push(minLevel)
    }
    if (maxLevel !== null) {
      where.push('l2_npcs.level <= ?')
      params.push(maxLevel)
    }
    if (hasSpoil) {
      where.push("EXISTS (SELECT 1 FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.kind = 'Spoil')")
    }
    if (hasPortrait && hasEnriched) {
      where.push('e.portrait_file IS NOT NULL')
    }
    if (material) {
      where.push('EXISTS (SELECT 1 FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.item_name LIKE ?)')
      params.push(`%${material}%`)
    }
    if (q) {
      where.push('(l2_npcs.name LIKE ? OR CAST(l2_npcs.id AS TEXT) = ?)')
      params.push(`%${q}%`, q)
    }
    const joinClause = hasEnriched ? 'LEFT JOIN l2_npc_enriched e ON e.npc_id = l2_npcs.id' : ''
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const orderClause =
      sortBy === 'exp'
        ? 'ORDER BY l2_npcs.exp DESC, l2_npcs.level DESC'
        : sortBy === 'sp'
          ? 'ORDER BY l2_npcs.sp DESC, l2_npcs.level DESC'
          : sortBy === 'adena'
            ? 'ORDER BY l2_npcs.level DESC, l2_npcs.exp DESC'
            : sortBy === 'portrait' && hasEnriched
              ? 'ORDER BY (e.portrait_file IS NOT NULL) DESC, l2_npcs.level ASC, l2_npcs.id ASC'
              : 'ORDER BY l2_npcs.level ASC, l2_npcs.id ASC'

    const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_npcs ${joinClause} ${clause}`).get(...params).c
    const extraCols = hasEnriched
      ? ', e.portrait_file, e.portrait_shared_from, e.race, e.hp_multiplier, e.ai_clan'
      : ''
    const rows = db
      .prepare(`
        SELECT l2_npcs.*${extraCols},
          (SELECT COUNT(*) FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.kind = 'Drop') AS drop_count,
          (SELECT COUNT(*) FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.kind = 'Spoil') AS spoil_count,
          (SELECT COUNT(*) FROM l2_spawns s WHERE s.npc_id = l2_npcs.id) AS spawn_count
        FROM l2_npcs ${joinClause} ${clause} ${orderClause} LIMIT ? OFFSET ?
      `)
      .all(...params, limit, offset)
    sendJson(res, 200, { ok: true, total, limit, offset, items: rows })
    return true
  }

  const npcMatch = sub.match(/^\/(?:npcs|monsters)\/([^/]+)$/)
  if (npcMatch) {
    const npc = findNpcByKey(db, npcMatch[1])
    if (!npc) {
      sendJson(res, 404, { ok: false, error: `NPC/Monstro "${decodeURIComponent(npcMatch[1])}" não encontrado.` })
      return true
    }
    const id = Number(npc.id)
    const hasEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())
    const enrRow = hasEnriched ? db.prepare('SELECT * FROM l2_npc_enriched WHERE npc_id = ?').get(id) : null
    const enriched = enrRow
      ? {
          str: enrRow.str,
          int: enrRow.int_stat,
          dex: enrRow.dex,
          wit: enrRow.wit,
          con: enrRow.con,
          men: enrRow.men,
          walkSpd: enrRow.walk_spd,
          runSpd: enrRow.run_spd,
          crit: enrRow.crit,
          hpRegen: enrRow.hp_regen,
          mpRegen: enrRow.mp_regen,
          aiClan: enrRow.ai_clan,
          aiSeedable: Boolean(enrRow.ai_seedable),
          race: enrRow.race,
          hpMultiplier: enrRow.hp_multiplier,
          resistances: JSON.parse(enrRow.resistances_json || '[]'),
          vulnerabilities: JSON.parse(enrRow.vulnerabilities_json || '[]'),
          skills: JSON.parse(enrRow.skills_json || '[]'),
          portraitFile: enrRow.portrait_file,
          portraitSharedFrom: enrRow.portrait_shared_from,
        }
      : null

    const drops = db
      .prepare(`
        SELECT d.*, i.icon_name, i.icon_file, i.type AS item_type, i.grade AS item_grade,
          (SELECT r.id FROM l2_recipes r WHERE r.recipe_item_id = d.item_id OR r.product_item_id = d.item_id LIMIT 1) AS linked_recipe_id,
          (SELECT r.product_name FROM l2_recipes r WHERE r.recipe_item_id = d.item_id OR r.product_item_id = d.item_id LIMIT 1) AS linked_recipe_name
        FROM l2_drops d
        LEFT JOIN l2_items i ON i.id = d.item_id
        WHERE d.npc_id = ? AND d.kind = 'Drop'
        ORDER BY d.chance_pct DESC
      `)
      .all(id)
    const spoils = db
      .prepare(`
        SELECT d.*, i.icon_name, i.icon_file, i.type AS item_type, i.grade AS item_grade,
          (SELECT r.id FROM l2_recipes r WHERE r.recipe_item_id = d.item_id OR r.product_item_id = d.item_id LIMIT 1) AS linked_recipe_id,
          (SELECT r.product_name FROM l2_recipes r WHERE r.recipe_item_id = d.item_id OR r.product_item_id = d.item_id LIMIT 1) AS linked_recipe_name
        FROM l2_drops d
        LEFT JOIN l2_items i ON i.id = d.item_id
        WHERE d.npc_id = ? AND d.kind = 'Spoil'
        ORDER BY d.chance_pct DESC
      `)
      .all(id)
    const spawns = db.prepare('SELECT x, y, z, respawn_delay FROM l2_spawns WHERE npc_id = ? LIMIT 100').all(id)
    const rec = getReconciledQuests()
    const relatedQuests = rec
      ? rec.quests
          .filter(
            (quest) =>
              quest.startingNpcId === id ||
              (quest.involvedNpcs || []).some((n) => Number(n.id) === id) ||
              (quest.monsters || []).some((m) => Number(m.id) === id),
          )
          .slice(0, 15)
          .map((quest) => ({
            id: quest.gameQuestId,
            slug: quest.slug,
            name: quest.nameEn,
            minLevel: quest.minLevel,
            role: quest.startingNpcId === id ? 'NPC Inicial' : (quest.monsters || []).some((m) => Number(m.id) === id) ? 'Monstro da Quest' : 'NPC da Quest',
          }))
      : []

    const hasCreatureModels = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_creature_models'").get())
    const modelRow = hasCreatureModels ? db.prepare('SELECT * FROM l2_creature_models WHERE npc_id = ?').get(id) : null
    const creatureModel = modelRow
      ? {
          npcId: modelRow.npc_id,
          entityBucket: modelRow.entity_bucket,
          idTemplate: modelRow.id_template,
          modelId: modelRow.model_id,
          npcClass: modelRow.npc_class,
          mesh: modelRow.mesh,
          textures: JSON.parse(modelRow.textures_json || '[]'),
          variantKey: modelRow.variant_key,
          scale: modelRow.scale,
          radius: modelRow.radius,
          height: modelRow.height,
          rHand: modelRow.r_hand,
          lHand: modelRow.l_hand,
          portraitFile: modelRow.portrait_file,
          portraitThumbFile: modelRow.portrait_thumb_file,
          portraitCanonicalNpcId: modelRow.portrait_canonical_npc_id,
          portraitSha256: modelRow.portrait_sha256,
          portraitDimensions:
            modelRow.portrait_width && modelRow.portrait_height
              ? { width: modelRow.portrait_width, height: modelRow.portrait_height }
              : null,
          modelIdentificationStatus: modelRow.model_identification_status,
          assetRecoveryStatus: modelRow.asset_recovery_status,
          licenseStatus: modelRow.license_status,
          sharingProof: modelRow.sharing_proof,
          source: modelRow.source,
        }
      : null

    sendJson(res, 200, {
      ok: true,
      npc: { ...npc, portrait_file: enriched?.portraitFile ?? null, portrait_shared_from: enriched?.portraitSharedFrom ?? null, race: enriched?.race ?? null, hp_multiplier: enriched?.hpMultiplier ?? null },
      enriched,
      creatureModel,
      drops,
      spoils,
      spawnsCount: spawns.length,
      spawns,
      relatedQuests,
      provenance: {
        npcId: id,
        chronicle: 'Interlude C6',
        source: npc.source || 'l2api-acis-interlude',
        tables: ['l2_npcs', 'l2_npc_enriched', 'l2_creature_models', 'l2_drops', 'l2_spawns'],
      },
    })
    return true
  }

  if (sub === '/skills') {
    const operateType = (urlObj.searchParams.get('operateType') ?? '').trim().toUpperCase()
    const category = (urlObj.searchParams.get('category') ?? '').trim().toLowerCase()
    const subCategory = (urlObj.searchParams.get('subCategory') ?? '').trim().toLowerCase()
    const classIdParam = urlObj.searchParams.get('classId') ? clampInt(urlObj.searchParams.get('classId'), -1, 0, 200) : null
    const hasSkillMeta = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_skill_metadata'").get())

    if (hasSkillMeta) {
      const where = []
      const params = []
      if (category && category !== 'all') {
        where.push('m.category = ?')
        params.push(category)
      }
      if (subCategory && subCategory !== 'all') {
        where.push('m.sub_category = ?')
        params.push(subCategory)
      }
      if (operateType && ['OP_ACTIVE', 'OP_PASSIVE', 'OP_TOGGLE'].includes(operateType)) {
        where.push('m.operate_type = ?')
        params.push(operateType)
      }
      if (classIdParam !== null && classIdParam >= 0) {
        where.push('m.classes_json LIKE ?')
        params.push(`%"classId":${classIdParam},%`)
      }
      if (q) {
        where.push('(m.name LIKE ? OR CAST(m.skill_id AS TEXT) = ? OR m.classes_json LIKE ?)')
        params.push(`%${q}%`, q, `%${q}%`)
      }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
      const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_skill_metadata m ${clause}`).get(...params).c
      const catCountsRows = db.prepare('SELECT category, COUNT(*) AS c FROM l2_skill_metadata GROUP BY category').all()
      const subCountsRows = db.prepare("SELECT sub_category, COUNT(*) AS c FROM l2_skill_metadata WHERE category = 'player' GROUP BY sub_category").all()
      const categoryCounts = Object.fromEntries(catCountsRows.map((r) => [r.category, r.c]))
      const playerSubCategoryCounts = Object.fromEntries(subCountsRows.map((r) => [r.sub_category, r.c]))

      const rows = db
        .prepare(`
          SELECT
            m.skill_id, m.name, m.category, m.sub_category, m.is_playable,
            m.used_by_raid_boss, m.description_source, m.structured_summary_pt,
            m.max_level, m.min_player_level, m.operate_type, m.skill_type, m.icon_file, m.classes_json, m.chronicle,
            (SELECT MIN(s.magic_level) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS min_magic_level,
            (SELECT MAX(s.mp_consume) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS mp_consume,
            (SELECT MAX(s.cast_range) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS cast_range,
            (SELECT MAX(s.hit_time) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS hit_time,
            (SELECT MAX(s.reuse_delay) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS reuse_delay,
            (SELECT MAX(s.power) FROM l2_skills s WHERE s.skill_id = m.skill_id) AS power,
            (SELECT s.is_magic FROM l2_skills s WHERE s.skill_id = m.skill_id LIMIT 1) AS is_magic,
            (SELECT s.target FROM l2_skills s WHERE s.skill_id = m.skill_id LIMIT 1) AS target,
            (SELECT s.description FROM l2_skills s WHERE s.skill_id = m.skill_id AND s.description IS NOT NULL AND TRIM(s.description) <> '' AND LOWER(TRIM(s.description)) <> 'none' ORDER BY s.level ASC LIMIT 1) AS description
          FROM l2_skill_metadata m
          ${clause}
          ORDER BY m.is_playable DESC, m.name ASC, m.skill_id ASC
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset)
        .map((r) => ({
          ...r,
          classes: JSON.parse(r.classes_json || '[]'),
        }))

      sendJson(res, 200, {
        ok: true,
        total,
        excludedStubsCount: 0,
        categoryCounts,
        playerSubCategoryCounts,
        limit,
        offset,
        items: rows,
      })
      return true
    }

    const where = ["LOWER(TRIM(name)) <> 'none' AND LOWER(name) NOT LIKE '%test%'"]
    const params = []
    if (q) {
      where.push('(name LIKE ? OR CAST(skill_id AS TEXT) = ?)')
      params.push(`%${q}%`, q)
    }
    if (operateType && ['OP_ACTIVE', 'OP_PASSIVE', 'OP_TOGGLE'].includes(operateType)) {
      where.push('operate_type = ?')
      params.push(operateType)
    }
    const clause = `WHERE ${where.join(' AND ')}`
    const total = db.prepare(`SELECT COUNT(DISTINCT skill_id) AS c FROM l2_skills ${clause}`).get(...params).c
    const rows = db
      .prepare(`
        SELECT skill_id, name, MAX(level) AS max_level, MIN(magic_level) AS min_magic_level,
               MAX(mp_consume) AS mp_consume, MAX(cast_range) AS cast_range,
               MAX(hit_time) AS hit_time, MAX(reuse_delay) AS reuse_delay,
               MAX(power) AS power, skill_type, operate_type, is_magic, target, icon_file, description
        FROM l2_skills ${clause}
        GROUP BY skill_id
        ORDER BY name ASC, skill_id ASC
        LIMIT ? OFFSET ?
      `)
      .all(...params, limit, offset)
    sendJson(res, 200, { ok: true, total, excludedStubsCount: 0, limit, offset, items: rows })
    return true
  }

  if (sub === '/skills/coverage') {
    sendJson(res, 200, {
      ok: true,
      skillsCoverage: readJsonReport('skill-asset-quality-audit.json'),
    })
    return true
  }

  const skillMatch = sub.match(/^\/skills\/([^/]+)$/)
  if (skillMatch) {
    const id = findSkillIdByKey(db, skillMatch[1])
    if (id === null) {
      sendJson(res, 404, { ok: false, error: `Skill "${decodeURIComponent(skillMatch[1])}" não encontrada.` })
      return true
    }
    const levels = db
      .prepare('SELECT * FROM l2_skills WHERE skill_id = ? ORDER BY level ASC')
      .all(id)
    if (levels.length === 0) {
      sendJson(res, 404, { ok: false, error: `Skill ${id} não encontrada.` })
      return true
    }
    const hasSkillMeta = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_skill_metadata'").get())
    const meta = hasSkillMeta ? db.prepare('SELECT * FROM l2_skill_metadata WHERE skill_id = ?').get(id) : null
    const cleanOfficialDesc =
      levels.find((lv) => lv.description && String(lv.description).trim() && String(lv.description).trim().toLowerCase() !== 'none')
        ?.description ?? null
    const { bySkill, byNpc } = getSkillNpcIndex(db)
    const allConsumers = bySkill.get(Number(id)) || []
    const usedByNpcs = allConsumers.slice(0, 30)
    const relatedSkills = buildRelatedSkills(db, id, meta, levels, usedByNpcs, byNpc)
    sendJson(res, 200, {
      ok: true,
      skillId: id,
      name: meta?.name ?? levels[0].name,
      category: meta?.category ?? 'player',
      subCategory: meta?.sub_category ?? 'active',
      isPlayable: meta ? Boolean(meta.is_playable) : id < 2000,
      usedByRaidBoss: meta ? Boolean(meta.used_by_raid_boss) : allConsumers.some((n) => n.isRaidBoss),
      minPlayerLevel: meta?.min_player_level ?? null,
      classes: meta ? JSON.parse(meta.classes_json || '[]') : [],
      usedByNpcs,
      usedByNpcsTotal: allConsumers.length,
      relatedSkills,
      chronicle: meta?.chronicle ?? 'interlude-c6',
      operateType: levels[0].operate_type,
      iconFile: meta?.icon_file ?? levels[0].icon_file ?? null,
      description: cleanOfficialDesc,
      descriptionSource: meta?.description_source ?? (cleanOfficialDesc ? 'official_verified' : 'missing'),
      structuredSummaryPt: meta?.structured_summary_pt ?? null,
      maxLevel: levels[levels.length - 1].level,
      levels,
    })
    return true
  }

  if (sub === '/luxury-shop') {
    const items = getLuxuryShopCatalog(db)
    sendJson(res, 200, {
      ok: true,
      total: items.length,
      vendorLocation: 'Giran Castle Town — Luxury Shop',
      chronicle: 'interlude-c6',
      source: 'l2api-acis-interlude',
      items,
    })
    return true
  }

  const classDetailMatch = sub.match(/^\/classes\/([^/]+)$/)
  if (classDetailMatch) {
    const key = decodeURIComponent(classDetailMatch[1]).trim().toLowerCase()
    const tree = getClassesTreeCache()
    const cls = /^\d+$/.test(key) ? tree.byId.get(Number(key)) : tree.bySlug.get(key)
    if (!cls) {
      sendJson(res, 404, { ok: false, error: `Classe "${key}" não encontrada no catálogo Interlude C6.` })
      return true
    }

    // Build ancestor chain (root -> ... -> current)
    const ancestors = []
    let cursor = cls
    const guard = new Set()
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id)
      ancestors.unshift(cursor)
      cursor = cursor.parentClassId !== null && cursor.parentClassId !== undefined ? tree.byId.get(Number(cursor.parentClassId)) : null
    }
    const children = tree.list
      .filter((c) => c.parentClassId !== null && Number(c.parentClassId) === Number(cls.id))
      .map((c) => ({ id: c.id, slug: c.slug, name: c.name, professionLevel: c.professionLevel }))

    // Collect skills across ancestor chain (preserving inherited vs own)
    const spellbooks = getSpellbooksCache(db)
    const skillRowStmt = db.prepare('SELECT * FROM l2_skills WHERE skill_id = ? AND level = ?')
    const skillMetaStmt = db.prepare('SELECT name, icon_file, category, sub_category, structured_summary_pt FROM l2_skill_metadata WHERE skill_id = ?')
    const seenMinBySkill = new Map()
    const entries = []
    for (const node of ancestors) {
      const isInherited = Number(node.id) !== Number(cls.id)
      const sortedNodeSkills = [...(node.skills || [])].sort(
        (a, b) => (a.minPlayerLevel - b.minPlayerLevel) || (a.skillId - b.skillId) || (a.skillLevel - b.skillLevel),
      )
      for (const sk of sortedNodeSkills) {
        const sid = Number(sk.skillId)
        const slv = Number(sk.skillLevel)
        const row = skillRowStmt.get(sid, slv)
        const meta = skillMetaStmt.get(sid)
        const prevSeen = seenMinBySkill.has(sid)
        seenMinBySkill.set(sid, true)
        const cleanDesc =
          row?.description && String(row.description).trim().toLowerCase() !== 'none'
            ? row.description
            : meta?.structured_summary_pt
              ? meta.structured_summary_pt
              : null
        entries.push({
          skillId: sid,
          skillLevel: slv,
          minPlayerLevel: Number(sk.minPlayerLevel || 1),
          spCost: Number(sk.spCost || 0),
          inherited: isInherited,
          inheritedFromClassName: isInherited ? node.name : null,
          isNewSkill: !prevSeen && slv === 1,
          isUpgrade: slv > 1,
          name: meta?.name ?? row?.name ?? `Skill #${sid}`,
          operateType: row?.operate_type ?? 'OP_ACTIVE',
          category: meta?.category ?? 'player',
          subCategory: meta?.sub_category ?? 'active',
          mpConsume: row?.mp_consume ?? 0,
          castRange: row?.cast_range ?? -1,
          hitTime: row?.hit_time ?? 0,
          reuseDelay: row?.reuse_delay ?? 0,
          power: row?.power ?? 0,
          magicLevel: row?.magic_level ?? 0,
          target: row?.target ?? null,
          skillType: row?.skill_type ?? null,
          iconFile: meta?.icon_file ?? row?.icon_file ?? null,
          description: cleanDesc,
          spellbook: slv === 1 ? (spellbooks.get(sid) ?? null) : null,
        })
      }
    }

    const levelRanges = {
      0: { min: 1, max: 19 },
      1: { min: 20, max: 39 },
      2: { min: 40, max: 75 },
      3: { min: 76, max: 80 },
    }
    const levelRange = levelRanges[Number(cls.professionLevel)] ?? { min: 1, max: 80 }

    // Match transfer quests for this class or its immediate evolution
    const rec = getReconciledQuests()
    const clsLower = cls.name.toLowerCase()
    const transferQuests = rec
      ? rec.quests
          .filter((q) => {
            const hay = `${q.nameEn} ${q.slug} ${(q.classRestrictions || []).join(' ')} ${q.summaryPt || ''}`.toLowerCase()
            return (q.family === 'class-transfer' || q.family === 'profession' || q.category?.toLowerCase().includes('prof')) && hay.includes(clsLower)
          })
          .slice(0, 8)
          .map((q) => ({
            id: q.gameQuestId,
            slug: q.slug,
            name: q.nameEn,
            minLevel: q.minLevel,
            startingNpc: q.startingNpc,
            startingLocation: q.startingLocation,
          }))
      : []

    sendJson(res, 200, {
      ok: true,
      classInfo: {
        id: cls.id,
        slug: cls.slug,
        name: cls.name,
        race: cls.race,
        type: cls.type,
        professionLevel: cls.professionLevel,
        parentClassId: cls.parentClassId ?? null,
        parentClass: cls.parentClassId !== null && cls.parentClassId !== undefined ? tree.byId.get(Number(cls.parentClassId))?.name ?? null : null,
        children,
        evolutionChain: ancestors.map((a) => ({
          id: a.id,
          slug: a.slug,
          name: a.name,
          professionLevel: a.professionLevel,
        })),
      },
      levelRange,
      skillsTotal: entries.length,
      skills: entries,
      transferQuests,
    })
    return true
  }

  if (sub === '/recipes') {
    const grade = (urlObj.searchParams.get('grade') ?? '').trim().toUpperCase()
    const where = []
    const params = []
    if (q) {
      if (/^\d+$/.test(q)) {
        where.push('(recipe_item_id = ? OR product_item_id = ? OR id = ? OR product_name LIKE ?)')
        params.push(Number(q), Number(q), Number(q), `%${q}%`)
      } else {
        const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6)
        for (const tok of tokens) {
          where.push('(product_name LIKE ? OR recipe_item_name LIKE ?)')
          params.push(`%${tok}%`, `%${tok}%`)
        }
      }
    }
    if (grade) {
      where.push('product_grade = ?')
      params.push(grade)
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_recipes ${clause}`).get(...params).c
    const rows = db.prepare(`SELECT * FROM l2_recipes ${clause} ORDER BY craft_level ASC, id ASC LIMIT ? OFFSET ?`).all(...params, limit, offset)
    sendJson(res, 200, {
      ok: true,
      total,
      items: rows.map((r) => ({ ...r, ingredients: JSON.parse(r.ingredients_json) })),
    })
    return true
  }

  const recipeDetailMatch = sub.match(/^\/recipes\/([^/]+)$/)
  if (recipeDetailMatch) {
    const recipeRow = findRecipeByKey(db, recipeDetailMatch[1])
    if (!recipeRow) {
      sendJson(res, 404, { ok: false, error: `Receita "${decodeURIComponent(recipeDetailMatch[1])}" não encontrada.` })
      return true
    }
    sendJson(res, 200, { ok: true, ...buildRecipeDetailPayload(db, recipeRow) })
    return true
  }

  if (sub === '/raids/drops') {
    const rows = db.prepare(`
      SELECT d.npc_id, i.id AS item_id, i.name AS item_name, i.type AS item_type,
             i.grade AS item_grade, i.icon_name, d.min_count, d.max_count, d.chance_pct
      FROM l2_drops d
      JOIN l2_npcs n ON n.id = d.npc_id
      JOIN l2_items i ON i.id = d.item_id
      WHERE (n.is_raid_boss = 1 OR n.npc_type IN ('L2RaidBoss', 'L2GrandBoss'))
        AND LOWER(d.kind) = 'drop'
      ORDER BY d.npc_id ASC, d.chance_pct DESC
    `).all()
    const byNpcId = {}
    for (const r of rows) {
      const key = String(r.npc_id)
      if (!byNpcId[key]) {
        byNpcId[key] = { wholeEquipment: [], otherDrops: [], equipmentGrades: [] }
      }
      const normGrade = (r.item_grade || 'NONE').toUpperCase()
      const gradeLabel = normGrade === 'NONE' || normGrade === 'NG' ? 'NG' : normGrade
      const entry = {
        itemId: r.item_id,
        name: r.item_name,
        type: r.item_type,
        grade: gradeLabel,
        iconName: r.icon_name || null,
        minCount: r.min_count,
        maxCount: r.max_count,
        chancePct: r.chance_pct,
      }
      if (r.item_type === 'weapon' || r.item_type === 'armor') {
        byNpcId[key].wholeEquipment.push(entry)
        if (!byNpcId[key].equipmentGrades.includes(gradeLabel)) {
          byNpcId[key].equipmentGrades.push(gradeLabel)
        }
      } else {
        byNpcId[key].otherDrops.push(entry)
      }
    }
    sendJson(res, 200, { ok: true, count: Object.keys(byNpcId).length, byNpcId })
    return true
  }

  if (sub === '/quests') {
    const rec = getReconciledQuests()
    if (rec) {
      const family = (urlObj.searchParams.get('family') ?? '').trim().toLowerCase()
      const questTypeParam = (urlObj.searchParams.get('questType') ?? '').trim().toLowerCase()
      const raceParam = (urlObj.searchParams.get('race') ?? '').trim().toLowerCase()
      const guideStatus = (urlObj.searchParams.get('guideStatus') ?? '').trim().toLowerCase()
      const editorialStatus = (urlObj.searchParams.get('editorialStatus') ?? '').trim().toLowerCase()
      const rewardQuery = (urlObj.searchParams.get('reward') ?? '').trim().toLowerCase()
      const rewardKind = (urlObj.searchParams.get('rewardKind') ?? '').trim().toLowerCase()
      const repeatableParam = (urlObj.searchParams.get('repeatable') ?? '').trim().toLowerCase()
      const minLvl = urlObj.searchParams.get('minLevel') ? clampInt(urlObj.searchParams.get('minLevel'), 1, 1, 85) : null
      const maxLvl = urlObj.searchParams.get('maxLevel') ? clampInt(urlObj.searchParams.get('maxLevel'), 85, 1, 85) : null
      const qLimit = clampInt(urlObj.searchParams.get('limit'), 50, 1, 400)
      const qLower = q.toLowerCase()
      const includeArchived =
        urlObj.searchParams.get('includeArchived') === 'true' ||
        editorialStatus === 'archived' ||
        guideStatus === 'local-review-only'
      const sourceQuests = includeArchived ? (rec.allQuests || rec.quests) : rec.quests

      const filtered = sourceQuests.filter((quest) => {
        if (family && quest.family !== family) return false
        if (questTypeParam && String(quest.questType || 'normal').toLowerCase() !== questTypeParam) return false
        if (raceParam) {
          const status = quest.raceEligibilityStatus || 'unknown'
          const eligible = Array.isArray(quest.eligibleRaces) ? quest.eligibleRaces : []
          if (status !== 'specific' || !eligible.includes(raceParam)) return false
        }
        if (guideStatus && quest.guideStatus !== guideStatus) return false
        if (editorialStatus && quest.editorialStatus !== editorialStatus) return false
        if (repeatableParam === 'true' && !quest.repeatable) return false
        if (minLvl !== null && (quest.minLevel === null || quest.minLevel < minLvl)) return false
        if (maxLvl !== null && (quest.minLevel === null || quest.minLevel > maxLvl)) return false
        if (rewardKind && !(quest.rewards || []).some((r) => (r.rewardKind || 'guaranteed') === rewardKind)) return false
        if (rewardQuery) {
          const rewHay = `${quest.rewardSummaryText ?? ''} ${(quest.rewards || []).map((r) => `${r.name} ${r.gameItemId ?? ''}`).join(' ')}`.toLowerCase()
          if (!rewHay.includes(rewardQuery)) return false
        }
        if (qLower) {
          const rewNames = (quest.rewards || []).map((r) => r.name).join(' ')
          const hay = `${quest.nameEn} ${quest.gameQuestId} ${quest.startingNpc ?? ''} ${quest.startingLocation ?? ''} ${quest.familyLabelPt} ${quest.category} ${quest.rewardSummaryText ?? ''} ${rewNames}`.toLowerCase()
          if (!hay.includes(qLower)) return false
        }
        return true
      })

      const items = filtered.slice(offset, offset + qLimit).map((quest) => ({
        id: quest.gameQuestId,
        questId: quest.id,
        slug: quest.slug,
        name: quest.nameEn,
        nameEn: quest.nameEn,
        family: quest.family,
        familyLabelPt: quest.familyLabelPt,
        category: quest.category,
        questType: quest.questType ?? 'normal',
        classTransferStage: quest.classTransferStage ?? null,
        minLevel: quest.minLevel,
        maxLevel: quest.maxLevel,
        repeatable: quest.repeatable,
        raceRestriction: quest.raceRestriction,
        eligibleRaces: Array.isArray(quest.eligibleRaces) ? quest.eligibleRaces : [],
        eligibleClasses: Array.isArray(quest.eligibleClasses) ? quest.eligibleClasses : [],
        raceEligibilityStatus: quest.raceEligibilityStatus ?? 'unknown',
        classEligibilityStatus: quest.classEligibilityStatus ?? 'unknown',
        classificationSource: quest.classificationSource ?? null,
        classificationVerified: Boolean(quest.classificationVerified),
        classRestrictions: quest.classRestrictions || [],
        classRestrictionLabel: quest.classRestrictionLabel || 'Todas',
        startingNpc: quest.startingNpc,
        startingNpcId: quest.startingNpcId,
        startingNpcPortrait: quest.startingNpcs?.[0]?.portrait ?? null,
        startingLocation: quest.startingLocation,
        startingCoords: quest.startingCoords ?? null,
        stepsCount: quest.steps.length,
        monstersCount: quest.monsters.length,
        rewardsCount: quest.rewards.length,
        rewards: quest.rewards || [],
        rewardSummaryText: quest.rewardSummaryText ?? null,
        rewardsVerified: Boolean(quest.rewardsVerified),
        guideStatus: quest.guideStatus,
        editorialStatus: quest.editorialStatus ?? 'partial-guide',
        editorialMeta: quest.editorialMeta ?? null,
        reconciliationStatus: quest.reconciliationStatus,
        divergencesCount: quest.divergences.length,
        gaps: quest.gaps,
        sourceUrl: quest.sourceUrl,
      }))

      sendJson(res, 200, {
        ok: true,
        total: filtered.length,
        catalogTotal: rec.quests.length,
        limit: qLimit,
        offset,
        summary: rec.summary,
        items,
      })
      return true
    }

    const clause = q ? 'WHERE name LIKE ? OR CAST(id AS TEXT) = ?' : ''
    const params = q ? [`%${q}%`, q] : []
    const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_quests ${clause}`).get(...params).c
    const rows = db.prepare(`SELECT * FROM l2_quests ${clause} ORDER BY id ASC LIMIT ? OFFSET ?`).all(...params, limit, offset)
    const mapped = rows.map((row) => ({
      ...row,
      questType: row.quest_type ?? 'normal',
      eligibleRaces: (() => { try { return JSON.parse(row.eligible_races || '[]') } catch { return [] } })(),
      eligibleClasses: (() => { try { return JSON.parse(row.eligible_classes || '[]') } catch { return [] } })(),
      raceEligibilityStatus: row.race_eligibility_status ?? 'unknown',
      classEligibilityStatus: row.class_eligibility_status ?? 'unknown',
      classTransferStage: row.class_transfer_stage ?? null,
    }))
    sendJson(res, 200, { ok: true, total, items: mapped })
    return true
  }

  const questDetailMatch = sub.match(/^\/quests\/([^/]+)$/)
  if (questDetailMatch) {
    const key = decodeURIComponent(questDetailMatch[1]).trim()
    const rec = getReconciledQuests()
    if (rec) {
      const quest = /^\d+$/.test(key)
        ? rec.byId.get(Number(key))
        : rec.bySlug.get(key.toLowerCase()) ?? rec.quests.find((item) => item.id === key || item.legacySlugId === key)
      if (!quest) {
        sendJson(res, 404, { ok: false, error: `Quest "${key}" não encontrada no catálogo Interlude C6.` })
        return true
      }
      sendJson(res, 200, { ok: true, quest })
      return true
    }
    if (/^\d+$/.test(key)) {
      const row = db.prepare('SELECT * FROM l2_quests WHERE id = ?').get(Number(key))
      if (!row) {
        sendJson(res, 404, { ok: false, error: `Quest ${key} não encontrada.` })
        return true
      }
      sendJson(res, 200, { ok: true, quest: row })
      return true
    }
    sendJson(res, 404, { ok: false, error: `Quest "${key}" não encontrada.` })
    return true
  }

  if (sub === '/institutional/stats') {
    const items = db.prepare('SELECT COUNT(*) AS c FROM l2_items').get().c
    const monstersAndNpcs = db.prepare('SELECT COUNT(*) AS c FROM l2_npcs').get().c
    const skills = db.prepare('SELECT COUNT(DISTINCT skill_id) AS c FROM l2_skills').get().c
    const recipes = db.prepare('SELECT COUNT(*) AS c FROM l2_recipes').get().c
    const classesDb = db.prepare('SELECT COUNT(*) AS c FROM l2_classes').get().c
    const classesTreeCount = getClassesTreeCache().list.length
    const rec = getReconciledQuests()
    const quests = rec ? rec.quests.length : db.prepare('SELECT COUNT(*) AS c FROM l2_quests').get().c
    let guides = 0
    try {
      const mech = JSON.parse(fs.readFileSync(MECHANICS_JSON_PATH, 'utf8'))
      guides = Array.isArray(mech) ? mech.length : Array.isArray(mech?.articles) ? mech.articles.length : 0
    } catch {
      guides = 0
    }
    sendJson(res, 200, {
      ok: true,
      chronicle: 'Lineage II Interlude C6',
      source: 'canonical-sqlite',
      measuredAtIso: new Date().toISOString(),
      counts: {
        items,
        monstersAndNpcs,
        quests,
        classes: Math.max(classesDb, classesTreeCount),
        skills,
        recipes,
        guides,
        toolsAvailable: 16,
        languagesSupported: 4,
      },
    })
    return true
  }

  if (sub === '/classes') {
    const rows = db.prepare('SELECT * FROM l2_classes ORDER BY id ASC').all()
    sendJson(res, 200, { ok: true, total: rows.length, items: rows })
    return true
  }

  if (sub === '/armor-sets') {
    const rows = db.prepare('SELECT * FROM l2_armor_sets ORDER BY id ASC').all()
    sendJson(res, 200, {
      ok: true,
      total: rows.length,
      items: rows.map((r) => ({ ...r, pieces: JSON.parse(r.pieces_json) })),
    })
    return true
  }

  if (sub === '/hennas') {
    const rows = db.prepare('SELECT * FROM l2_hennas ORDER BY symbol_id ASC LIMIT ? OFFSET ?').all(limit, offset)
    const total = db.prepare('SELECT COUNT(*) AS c FROM l2_hennas').get().c
    sendJson(res, 200, {
      ok: true,
      total,
      items: rows.map((r) => ({
        ...r,
        statChanges: JSON.parse(r.stat_changes_json),
        allowedClassIds: JSON.parse(r.allowed_classes_json),
      })),
    })
    return true
  }

  if (sub === '/locations') {
    const rows = db.prepare('SELECT * FROM l2_hunting_zones ORDER BY min_level ASC, id ASC').all()
    sendJson(res, 200, { ok: true, total: rows.length, items: rows })
    return true
  }

  if (sub === '/regions') {
    const rows = db.prepare('SELECT * FROM l2_regions ORDER BY id ASC').all()
    sendJson(res, 200, { ok: true, total: rows.length, items: rows })
    return true
  }

  if (sub === '/search') {
    if (!q) {
      sendJson(res, 200, { ok: true, query: '', items: [], npcs: [], skills: [], recipes: [], quests: [] })
      return true
    }
    const like = `%${q}%`
    const items = db.prepare('SELECT id, name, type, grade, p_atk, p_def, icon_file FROM l2_items WHERE name LIKE ? OR CAST(id AS TEXT) = ? LIMIT 10').all(like, q)
    const npcs = db.prepare('SELECT id, name, level, npc_type, is_monster, is_raid_boss FROM l2_npcs WHERE name LIKE ? OR CAST(id AS TEXT) = ? LIMIT 10').all(like, q)
    const skills = db.prepare('SELECT skill_id, name, MAX(level) AS max_level, skill_type FROM l2_skills WHERE name LIKE ? GROUP BY skill_id LIMIT 10').all(like)
    const recipes = db.prepare('SELECT id, product_name, product_grade, success_rate FROM l2_recipes WHERE product_name LIKE ? LIMIT 10').all(like)
    const rec = getReconciledQuests()
    const quests = rec
      ? rec.quests
          .filter((item) => item.nameEn.toLowerCase().includes(q.toLowerCase()) || String(item.gameQuestId) === q)
          .slice(0, 10)
          .map((item) => ({
            id: item.gameQuestId,
            slug: item.slug,
            name: item.nameEn,
            level_min: item.minLevel,
            repeatable: item.repeatable ? 1 : 0,
            family: item.family,
            guideStatus: item.guideStatus,
          }))
      : db.prepare('SELECT id, name, level_min, repeatable FROM l2_quests WHERE name LIKE ? OR CAST(id AS TEXT) = ? LIMIT 10').all(like, q)
    sendJson(res, 200, { ok: true, query: q, items, npcs, skills, recipes, quests })
    return true
  }

  sendJson(res, 404, { ok: false, error: `Endpoint KAOS API v1 não encontrado: ${pathname}` })
  return true
}
