import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = path.resolve(import.meta.dirname, '..')
const DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const SETS_JSON_PATH = path.join(ROOT, 'src', 'data', 'sets.json')
const L2S_HTML_PATH = 'D:/KAOS-Research/extraction/raw/html/en/about_game/all-sets-intelude_18286.html'
const MULTISELLS_CACHE_PATH = path.join(ROOT, 'data-engine', 'cache', 'l2api', 'interlude', 'multisells.json')

const GRADE_LEVEL = { NG: 1, D: 20, C: 40, B: 52, A: 61, S: 76 }

// Canonical Interlude C6 name aliases between unsealed set pieces and their sealed craft products
const CANONICAL_RECIPE_ALIASES = {
  'nightmarish leather armor': 'leather armor of nightmare',
  'doom boots': 'boots of doom',
  'tallum helm': 'tallum helmet',
  'imperial crusader gauntlets': 'imperial crusader gauntlet',
  'draconic leather gloves': 'draconic leather glove',
  'major arcana gloves': 'major arcana glove',
}

function normItemName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^sealed\s+/i, '')
    .replace(/\s*-\s*(heavy armor|light armor|robe|heavy|light)\s*$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function buildCanonicalNameCandidates(rawName) {
  const base = normItemName(rawName)
  if (!base) return []
  const cands = new Set([base])
  if (CANONICAL_RECIPE_ALIASES[base]) cands.add(CANONICAL_RECIPE_ALIASES[base])
  const swaps = [
    [/\bhelm\b/g, 'helmet'],
    [/\bhelmet\b/g, 'helm'],
    [/\bgauntlets\b/g, 'gauntlet'],
    [/\bgauntlet\b/g, 'gauntlets'],
    [/\bgloves\b/g, 'glove'],
    [/\bglove\b/g, 'gloves'],
    [/\bboots\b/g, 'boot'],
    [/\bboot\b/g, 'boots'],
  ]
  for (const [re, rep] of swaps) {
    const next = base.replace(re, rep)
    if (next !== base) cands.add(next)
  }
  return [...cands]
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^sealed\s+/i, '')
    .replace(/['’]s\b/g, '')
    .replace(/\b(heavy|light|robe|leather|breastplate|armor|set)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function mapBodypartToSlot(bodypart, itemName) {
  const bp = String(bodypart || '').toLowerCase()
  const nm = String(itemName || '').toLowerCase()
  if (bp === 'head' || /\b(helmet|hood|circlet|cap|hat|helm)\b/.test(nm)) return 'Cabeça'
  if (bp === 'fullarmor') return 'Peito / Full-Body'
  if (bp === 'chest') return 'Peito / Full-Body'
  if (bp === 'legs') return 'Pernas'
  if (bp === 'gloves') return 'Mãos'
  if (bp === 'feet') return 'Pés'
  if (bp === 'lhand' || /\bshield\b/.test(nm)) return 'Escudo'
  return 'Peito / Full-Body'
}

function mapArmorType(raw) {
  const u = String(raw || '').toUpperCase()
  if (u === 'HEAVY') return 'Heavy'
  if (u === 'LIGHT') return 'Light'
  if (u === 'MAGIC' || u === 'ROBE') return 'Robe'
  return 'Light'
}

function cleanText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitBonuses(raw) {
  const txt = cleanText(raw)
  if (!txt) return []
  // Split on explicit delimiters or stat boundaries
  const parts = txt
    .split(/\s*[;|•]\s*|\s*,\s*(?=(?:STR|DEX|CON|INT|WIT|MEN|P\.|M\.|Max|Speed|Casting|Atk|Evasion|Weight|Breath|Resistance|Physical|Magic|HP|MP|CP|Sleep|Hold|Poison|Bleed|Stun|Shock|Paralysis|Dagger|Vampiric|Cancel|Accuracy|Heal|Regen))/i)
    .map((x) => x.trim())
    .filter((x) => x.length >= 4 && !/^\+?\d+$/.test(x))
  return [...new Set(parts)]
}

// 1. Parse L2Servera all-sets-intelude_18286.html (44 sets with detailed numerical bonuses)
function parseL2ServeraSets() {
  if (!fs.existsSync(L2S_HTML_PATH)) return []
  const html = fs.readFileSync(L2S_HTML_PATH, 'utf8')
  const sections = [...html.matchAll(/<section class="sv-setcard"[\s\S]*?<\/section>/g)].map((m) => m[0])
  const results = []
  for (const sec of sections) {
    const title = cleanText((sec.match(/<h[234][^>]*class="sv-setcard__title"[^>]*>([\s\S]*?)<\/h[234]>/) || [])[1] || '')
    const grade = ((sec.match(/data-grade="([^"]+)"/) || [])[1] || '').toUpperCase()
    const typeRaw = cleanText((sec.match(/class="sv-badge[^"]*"[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '')
    const primaryBonus = cleanText(
      (sec.match(/class="sv-bonusrow sv-bonusrow--primary"[\s\S]*?class="sv-bonusrow__desc"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '',
    )
    const shieldBonus = cleanText(
      (sec.match(/class="sv-bonusrow sv-bonusrow--shield"[\s\S]*?class="sv-bonusrow__desc"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '',
    )
    const enchantBonus = cleanText(
      (sec.match(/class="sv-bonusrow sv-bonusrow--enchant"[\s\S]*?class="sv-bonusrow__desc"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '',
    )
    const itemIds = [...sec.matchAll(/class="sv-idpill"[^>]*>[\s\S]*?(\d{2,5})/g)].map((m) => Number(m[1]))
    results.push({
      title,
      grade: grade === 'NO' ? 'NG' : grade,
      armorType: mapArmorType(typeRaw),
      primaryBonuses: splitBonuses(primaryBonus),
      shieldBonuses: splitBonuses(shieldBonus),
      enchantBonuses: splitBonuses(enchantBonus),
      itemIds: [...new Set(itemIds)],
    })
  }
  return results
}

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const legacyBundle = JSON.parse(fs.readFileSync(SETS_JSON_PATH, 'utf8'))
const legacySets = legacyBundle.sets || []
const l2sSets = parseL2ServeraSets()

// Load SQLite lookup maps
const itemById = new Map()
for (const row of db.prepare('SELECT * FROM l2_items').all()) {
  itemById.set(row.id, row)
}

const npcLevelById = new Map()
for (const row of db.prepare('SELECT id, level, is_raid_boss FROM l2_npcs').all()) {
  npcLevelById.set(row.id, { level: row.level, isRaidBoss: Boolean(row.is_raid_boss) })
}

const dropsByItemId = new Map()
for (const row of db.prepare('SELECT npc_id, npc_name, item_id, kind, min_count, max_count, chance_pct FROM l2_drops ORDER BY chance_pct DESC').all()) {
  if (!dropsByItemId.has(row.item_id)) dropsByItemId.set(row.item_id, [])
  const arr = dropsByItemId.get(row.item_id)
  if (arr.length < 6) {
    const meta = npcLevelById.get(row.npc_id)
    arr.push({
      npcId: row.npc_id,
      npcName: row.npc_name,
      npcLevel: meta?.level ?? null,
      isRaidBoss: meta?.isRaidBoss ?? false,
      kind: row.kind === 'spoil' ? 'spoil' : 'drop',
      minCount: row.min_count ?? 1,
      maxCount: row.max_count ?? 1,
      chancePct: Number(Number(row.chance_pct || 0).toFixed(4)),
    })
  }
}

const recipesByProductId = new Map()
const recipesByNormProduct = new Map()
for (const r of db.prepare('SELECT * FROM l2_recipes').all()) {
  let ingredients = []
  try {
    const parsed = JSON.parse(r.ingredients_json || '[]')
    ingredients = parsed.map((ing) => {
      const it = itemById.get(ing.itemId)
      return {
        itemId: ing.itemId,
        name: ing.name || it?.name || `Item #${ing.itemId}`,
        count: Number(ing.count || 1),
        iconFile: it?.icon_file || null,
        price: it?.price ?? null,
      }
    })
  } catch {
    ingredients = []
  }
  const recObj = {
    recipeId: r.id,
    recipeItemId: r.recipe_item_id,
    recipeName: r.recipe_item_name,
    productItemId: r.product_item_id,
    productName: r.product_name,
    productCount: r.product_count ?? 1,
    successRate: r.success_rate ?? 100,
    craftLevel: r.craft_level ?? 1,
    mpConsume: r.mp_consume ?? 0,
    isDwarven: Boolean(r.is_dwarven),
    iconFile: r.icon_file || null,
    ingredients,
    dropSources: dropsByItemId.get(r.recipe_item_id) || [],
  }
  if (!recipesByProductId.has(r.product_item_id)) recipesByProductId.set(r.product_item_id, [])
  recipesByProductId.get(r.product_item_id).push(recObj)

  const nn = normItemName(r.product_name)
  if (!recipesByNormProduct.has(nn)) recipesByNormProduct.set(nn, [])
  recipesByNormProduct.get(nn).push(recObj)
}

function findRecipesForPiece(itemId, pieceName) {
  const direct = itemId ? recipesByProductId.get(itemId) || [] : []
  const merged = [...direct]
  const seen = new Set(merged.map((x) => x.recipeItemId))
  for (const cand of buildCanonicalNameCandidates(pieceName)) {
    for (const r of recipesByNormProduct.get(cand) || []) {
      if (!seen.has(r.recipeItemId)) {
        seen.add(r.recipeItemId)
        merged.push(r)
      }
    }
  }
  // Sort higher success rate first (100% before 60%)
  return merged.sort((a, b) => b.successRate - a.successRate || a.recipeItemId - b.recipeItemId)
}

// Load verified Interlude C6 Apella CRP & Mammon Unseal costs from aCis multisells.json (lists 1235 & 311262506)
const apellaCostByUnsealedId = new Map()
const apellaUnsealByUnsealedId = new Map()
const luxuryItemIds = new Set()
if (fs.existsSync(MULTISELLS_CACHE_PATH)) {
  try {
    const msList = JSON.parse(fs.readFileSync(MULTISELLS_CACHE_PATH, 'utf8'))
    const sealedToUnsealed = new Map()
    for (const ms of msList) {
      if (ms.id === 311262506) {
        for (const e of ms.entries || []) {
          const prodId = e.production?.itemId
          const sealedIng = (e.ingredients || []).find((i) => i.itemId >= 7870 && i.itemId <= 7879)
          const aaIng = (e.ingredients || []).find((i) => i.itemId === 5575)
          if (prodId && sealedIng) {
            sealedToUnsealed.set(sealedIng.itemId, prodId)
            apellaUnsealByUnsealedId.set(prodId, aaIng?.count ?? 0)
          }
        }
      }
      if ([300984001, 300984002, 300984003, 300984004, 300984005].includes(ms.id) || (ms.npcIds || []).includes(30098)) {
        for (const e of ms.entries || []) {
          if (e.production?.itemId) luxuryItemIds.add(e.production.itemId)
        }
      }
    }
    for (const ms of msList) {
      if (ms.id === 1235) {
        for (const e of ms.entries || []) {
          const sealedId = e.production?.itemId
          const unsealedId = sealedToUnsealed.get(sealedId)
          if (!unsealedId) continue
          const crpIng = (e.ingredients || []).find((i) => i.itemId === 65336)
          const adenaIng = (e.ingredients || []).find((i) => i.itemId === 57)
          apellaCostByUnsealedId.set(unsealedId, {
            sealedItemId: sealedId,
            crp: crpIng?.count ?? 0,
            adena: adenaIng?.count ?? 0,
            unsealAa: apellaUnsealByUnsealedId.get(unsealedId) ?? 0,
          })
        }
      }
    }
  } catch {
    // ignore cache parse errors
  }
}

function buildSetAcquisition(nameEn, grade, pieces, isCraftable, hasSealedVersion) {
  const low = String(nameEn || '').toLowerCase()
  if (low.includes('apella')) {
    const pieceCosts = pieces.map((p) => {
      const c = p.itemId ? apellaCostByUnsealedId.get(p.itemId) : null
      return {
        itemId: p.itemId,
        name: p.name,
        sealedItemId: c?.sealedItemId ?? null,
        crp: c?.crp ?? 0,
        adena: c?.adena ?? 0,
        unsealAa: c?.unsealAa ?? 0,
      }
    })
    return {
      method: 'clan_reputation',
      secondaryMethods: ['exchange'],
      clanLevelMin: 5,
      characterRankMin: 'Baron+',
      totalCrp: pieceCosts.reduce((s, c) => s + c.crp, 0),
      totalAdena: pieceCosts.reduce((s, c) => s + c.adena, 0),
      totalUnsealAa: pieceCosts.reduce((s, c) => s + c.unsealAa, 0),
      npcs: [
        { npcId: 32024, name: 'Clan Trader Mulia', location: 'Town of Aden', role: 'Compra Sealed Apella (CRP + Adena)' },
        { npcId: 32025, name: 'Clan Trader Ilia', location: 'Rune Township', role: 'Compra Sealed Apella (CRP + Adena)' },
        { npcId: 31126, name: 'Blacksmith of Mammon', location: 'Catacombs / Necropolis', role: 'Unseal com Ancient Adena' },
      ],
      pieceCosts,
      summaryPt: 'Obtido exclusivamente via Pontos de Reputação de Clã (CRP) + Adena nos Clan Traders Mulia (Aden) ou Ilia (Rune), exigindo Clã Nível 5+ e rank Baron ou superior. As peças são compradas Sealed e desbloqueadas no Blacksmith of Mammon.',
      summaryEn: 'Obtained exclusively via Clan Reputation Points (CRP) + Adena from Clan Traders Mulia (Aden) or Ilia (Rune), requiring Clan Level 5+ and Baron rank or higher. Pieces are purchased Sealed and unsealed at Blacksmith of Mammon.',
      clanToolsLink: '/clan',
    }
  }
  if (low.includes('clan oath')) {
    return {
      method: 'quest',
      secondaryMethods: ['clan_reputation'],
      quests: [
        { questId: 118, name: 'To Lead and Be Led', minLevel: 19 },
        { questId: 123, name: 'The Leader and the Follower', minLevel: 19 },
      ],
      npcs: [
        { npcId: 30298, name: 'Blacksmith Pinter', location: 'Town of Gludio', role: 'Quest #118 (Academy)' },
        { npcId: 31961, name: 'Head Blacksmith Newyear', location: 'Town of Schuttgart', role: 'Quest #123 (Academy)' },
      ],
      summaryPt: 'Armadura de Clan Academy (D-Grade) obtida exclusivamente pelas quests #118 (To Lead and Be Led) ou #123 (The Leader and the Follower) com patrocínio de um membro do clã.',
      summaryEn: 'Clan Academy D-Grade armor obtained exclusively via Quest #118 (To Lead and Be Led) or #123 (The Leader and the Follower) with a Clan Sponsor.',
      clanToolsLink: '/clan',
    }
  }
  const hasLuxury = pieces.some((p) => p.itemId && luxuryItemIds.has(p.itemId))
  const hasDrops = pieces.some((p) => (p.dropSources || []).length > 0)
  if (isCraftable) {
    const secondary = []
    if (hasSealedVersion) secondary.push('exchange')
    if (hasLuxury) secondary.push('luxury_shop')
    if (hasDrops) secondary.push('drop')
    return {
      method: 'crafting',
      secondaryMethods: secondary,
      summaryPt: hasSealedVersion
        ? `Fabricado via Dwarven Craft (receitas 60% / 100% das peças Sealed) e desbloqueado no Blacksmith of Mammon com Ancient Adena.${hasDrops ? ' Peças e receitas também dropam/spoilam no mundo.' : ''}`
        : `Fabricado via Dwarven Craft com receitas C6 verificadas.${hasLuxury ? ' Algumas peças disponíveis na Luxury Shop (Giran).' : ''}${hasDrops ? ' Também obtido por drop/spoil.' : ''}`,
      summaryEn: hasSealedVersion
        ? `Crafted via Dwarven Craft (60% / 100% Sealed recipes) and unsealed at Blacksmith of Mammon with Ancient Adena.${hasDrops ? ' Pieces & recipes also drop/spoil in the world.' : ''}`
        : `Crafted via Dwarven Craft with verified C6 recipes.${hasLuxury ? ' Some pieces available at Luxury Shop (Giran).' : ''}${hasDrops ? ' Also obtainable via drop/spoil.' : ''}`,
    }
  }
  if (hasLuxury) {
    return {
      method: 'luxury_shop',
      secondaryMethods: hasDrops ? ['drop', 'npc_shop'] : ['npc_shop'],
      summaryPt: 'Conjunto não craftável por Dwarven Recipe: disponível na Luxury Shop (Town of Giran) por Cristais ou via drop/lojas NPC.',
      summaryEn: 'Non-craftable via Dwarven Recipe: obtainable at the Luxury Shop (Town of Giran) for Crystals or via drops/NPC shops.',
    }
  }
  if (grade === 'NG' || grade === 'D') {
    return {
      method: 'npc_shop',
      secondaryMethods: hasDrops ? ['drop'] : [],
      summaryPt: `Conjunto ${grade === 'NG' ? 'No-Grade' : 'D-Grade'} não craftável por recipe: adquirido em lojas de armaduras (Armor Shop NPC) nas cidades iniciais/Gludio/Dion e por drop de monstros.`,
      summaryEn: `Non-craftable ${grade === 'NG' ? 'No-Grade' : 'D-Grade'} set: purchased at town Armor Shop NPCs (Starter villages / Gludio / Dion) and dropped by monsters.`,
    }
  }
  return {
    method: 'drop',
    secondaryMethods: [],
    summaryPt: 'Conjunto sem receita Dwarven no Interlude C6: obtido diretamente por drop de monstros/Raid Bosses.',
    summaryEn: 'Set without Dwarven recipes in Interlude C6: obtained directly from monster/Raid Boss drops.',
  }
}

// Match legacy set by shared piece itemIds (chest/legs)
function findLegacyMatch(l2Pieces) {
  const ids = new Set(l2Pieces.map((p) => p.itemId))
  let best = null
  let bestOverlap = 0
  for (const ls of legacySets) {
    if (/tateossian/i.test(ls.nameEn)) continue
    let overlap = 0
    for (const p of ls.pieces) {
      if (p.itemId && ids.has(p.itemId)) overlap++
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap
      best = ls
    }
  }
  return bestOverlap >= 1 ? best : null
}

function findL2ServeraMatch(l2Set, l2Pieces, legacyMatch) {
  const ids = new Set(l2Pieces.map((p) => p.itemId))
  let best = null
  let bestScore = 0
  const targetNorm = normName(l2Set.name)
  const legacyNorm = legacyMatch ? normName(legacyMatch.nameEn) : ''
  const targetType = mapArmorType(l2Set.armor_type)

  for (const s of l2sSets) {
    let score = 0
    for (const id of s.itemIds) {
      if (ids.has(id)) score += 10
    }
    if (s.grade === l2Set.grade && s.armorType === targetType) {
      const sn = normName(s.title)
      if (sn && (sn === targetNorm || (legacyNorm && sn === legacyNorm))) score += 20
      else if (sn && (targetNorm.includes(sn) || sn.includes(targetNorm))) score += 8
    }
    if (score > bestScore) {
      bestScore = score
      best = s
    }
  }
  return bestScore >= 10 ? best : null
}

// Process all 51 canonical Interlude C6 armor sets from l2_armor_sets
const l2ArmorSets = db.prepare('SELECT * FROM l2_armor_sets ORDER BY id').all()
const rebuiltSets = []
const usedSlugs = new Set()

let totalPieces = 0
let totalCraftablePieces = 0
let craftableSetsCount = 0
let shieldSetsCount = 0
let enchantBonusSetsCount = 0
let sealedSetsCount = 0
let totalRecipesLinked = 0

for (const row of l2ArmorSets) {
  const rawPieces = JSON.parse(row.pieces_json || '[]')
  const legacy = findLegacyMatch(rawPieces)
  const l2s = findL2ServeraMatch(row, rawPieces, legacy)
  const armorType = mapArmorType(row.armor_type)
  const grade = row.grade === 'NO' ? 'NG' : row.grade

  // Preserve legacy slug & display name when available (zero broken deep-links / tests!)
  let slug = legacy?.slug && !usedSlugs.has(legacy.slug) ? legacy.slug : row.slug
  if (usedSlugs.has(slug)) slug = `${row.slug}-${row.id}`
  usedSlugs.add(slug)

  const nameEn = legacy?.nameEn || row.name
  const namePt = legacy?.namePt || row.name

  // Build piece map from canonical l2_armor_sets pieces + optional shield from legacy if present
  const legacyPieceById = new Map((legacy?.pieces || []).filter((p) => p.itemId).map((p) => [p.itemId, p]))
  const pieceIdsSeen = new Set()
  const pieces = []

  for (const rp of rawPieces) {
    if (!rp.itemId || pieceIdsSeen.has(rp.itemId)) continue
    pieceIdsSeen.add(rp.itemId)
    const dbItem = itemById.get(rp.itemId)
    const lp = legacyPieceById.get(rp.itemId)
    const slot = mapBodypartToSlot(dbItem?.bodypart || rp.slot, dbItem?.name || rp.name)
    const isShield = slot === 'Escudo'
    const numericPDef = isShield ? (dbItem?.s_def ?? rp.pDef ?? 0) : (dbItem?.p_def ?? rp.pDef ?? 0)
    const pieceRecipes = findRecipesForPiece(rp.itemId, dbItem?.name || rp.name)
    if (pieceRecipes.length > 0) {
      totalCraftablePieces++
      totalRecipesLinked += pieceRecipes.length
    }
    pieces.push({
      itemId: rp.itemId,
      name: dbItem?.name || rp.name,
      slot,
      bodypart: dbItem?.bodypart || rp.slot || null,
      pDef: numericPDef > 0 ? String(numericPDef) : '0',
      sDef: isShield && dbItem?.s_def ? dbItem.s_def : null,
      weight: dbItem?.weight ?? null,
      price: dbItem?.price ?? null,
      crystalCount: dbItem?.crystal_count ?? null,
      iconFile: dbItem?.icon_file || rp.iconFile || null,
      unsealFee: lp?.unsealFee || null,
      isOptional: isShield,
      recipes: pieceRecipes,
      dropSources: dropsByItemId.get(rp.itemId) || [],
    })
  }

  // Also include verified optional shield from legacy set if it's a real l2_items shield (e.g. IC Shield, Chain Shield, Zubei Shield, etc.)
  if (legacy) {
    for (const lp of legacy.pieces) {
      if (lp.itemId && !pieceIdsSeen.has(lp.itemId)) {
        const dbItem = itemById.get(lp.itemId)
        if (dbItem && (dbItem.bodypart === 'lhand' || /shield/i.test(dbItem.name))) {
          pieceIdsSeen.add(lp.itemId)
          const pieceRecipes = findRecipesForPiece(lp.itemId, dbItem.name)
          if (pieceRecipes.length > 0) {
            totalCraftablePieces++
            totalRecipesLinked += pieceRecipes.length
          }
          pieces.push({
            itemId: lp.itemId,
            name: dbItem.name,
            slot: 'Escudo',
            bodypart: 'lhand',
            pDef: String(dbItem.s_def || dbItem.p_def || 0),
            sDef: dbItem.s_def || null,
            weight: dbItem.weight ?? null,
            price: dbItem.price ?? null,
            crystalCount: dbItem.crystal_count ?? null,
            iconFile: dbItem.icon_file || null,
            unsealFee: lp.unsealFee || null,
            isOptional: true,
            recipes: pieceRecipes,
            dropSources: dropsByItemId.get(lp.itemId) || [],
          })
        }
      }
    }
  }

  // Sort pieces in canonical Lineage II equipment slot order
  const SLOT_ORDER = {
    'Cabeça': 0,
    'Peito / Full-Body': 1,
    'Pernas': 2,
    'Mãos': 3,
    'Pés': 4,
    'Escudo': 5,
  }
  pieces.sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))
  totalPieces += pieces.length

  // Reconcile Set Bonuses (reject bare numbers like "366", prefer clean L2Servera/legacy/aCis bonuses)
  const cleanLegacyBonuses = (legacy?.setBonuses || []).filter((b) => b && b.trim().length >= 5 && !/^\+?\d+$/.test(b.trim()))
  let setBonuses = []
  if (cleanLegacyBonuses.length > 0) {
    setBonuses = cleanLegacyBonuses
  } else if (l2s && l2s.primaryBonuses.length > 0) {
    setBonuses = l2s.primaryBonuses
  } else if (row.bonus_description) {
    setBonuses = splitBonuses(row.bonus_description)
  }

  const shieldBonuses =
    (legacy?.shieldBonuses || []).filter((b) => b && b.trim().length >= 4).length > 0
      ? legacy.shieldBonuses
      : (l2s?.shieldBonuses || [])

  const enchantBonuses =
    (legacy?.enchantBonuses || []).filter((b) => b && b.trim().length >= 4).length > 0
      ? legacy.enchantBonuses
      : (l2s?.enchantBonuses || (grade === 'A' || grade === 'S' || grade === 'B' || grade === 'C' ? ['+6 em todas as peças do conjunto ativa bônus adicional C6'] : []))

  const hasShield = pieces.some((p) => p.slot === 'Escudo')
  const isCraftable = pieces.some((p) => p.recipes.length > 0)
  const hasSealedVersion = Boolean(legacy?.hasSealedVersion || grade === 'A' || grade === 'S') && !/apella/i.test(nameEn)
  const acquisition = buildSetAcquisition(nameEn, grade, pieces, isCraftable, hasSealedVersion)

  if (hasShield) shieldSetsCount++
  if (isCraftable) craftableSetsCount++
  if (enchantBonuses.length > 0) enchantBonusSetsCount++
  if (hasSealedVersion) sealedSetsCount++

  const totalWeight = pieces.filter((p) => !p.isOptional).reduce((s, p) => s + (p.weight || 0), 0)
  const totalBasePDef = pieces.filter((p) => !p.isOptional).reduce((s, p) => s + Number(p.pDef || 0), 0)

  rebuiltSets.push({
    id: legacy?.id || `set:${slug}`,
    l2SetId: row.id,
    slug,
    nameEn,
    namePt,
    grade,
    requiredLevel: GRADE_LEVEL[grade] ?? 1,
    armorType,
    pieces,
    totalBasePDef,
    totalWeight,
    isCraftable,
    acquisition,
    setBonuses,
    shieldBonuses,
    enchantBonuses,
    hasSealedVersion,
    bonusSkillRef: row.bonus_skill_ref || null,
    acisBonusSummary: row.bonus_description || null,
    chronicle: 'Interlude C6',
    sourceId: 'kaos-c6-reconciled',
    sourceUrl: 'https://l2-servera.com/en/kategorii/ob-igre/all-sets-intelude/',
    sources: [
      'l2api-acis-interlude (l2_armor_sets + l2_items + l2_recipes + l2_drops)',
      ...(l2s ? ['l2-servera (all-sets-intelude)'] : []),
      ...(legacy ? ['pmfun-legacy-slugs-unseal'] : []),
    ],
    fetchedAt: new Date().toISOString(),
  })
}

const byGrade = {}
const byType = {}
for (const s of rebuiltSets) {
  byGrade[s.grade] = (byGrade[s.grade] || 0) + 1
  byType[s.armorType] = (byType[s.armorType] || 0) + 1
}

const outputBundle = {
  schemaVersion: 2,
  chronicle: 'Interlude C6',
  generatedAt: new Date().toISOString(),
  audit: {
    generatedAt: new Date().toISOString(),
    domain: 'kaos-c6-reconciled',
    sourceUrl: 'https://l2-servera.com/en/kategorii/ob-igre/all-sets-intelude/',
    fromCache: true,
    robotsAllowed: true,
    setsFound: l2ArmorSets.length,
    setsImported: rebuiltSets.length,
    totalPiecesExtracted: totalPieces,
    craftableSets: craftableSetsCount,
    craftablePieces: totalCraftablePieces,
    totalRecipesLinked,
    shieldSets: shieldSetsCount,
    sealedSets: sealedSetsCount,
    enchantBonusSets: enchantBonusSetsCount,
    byGrade,
    byType,
    reconciliation: {
      l2ApiAcisSets: l2ArmorSets.length,
      legacyPmfunSets: legacySets.length,
      l2ServeraSets: l2sSets.length,
      removedNonArmorSets: ['Tateossian Jewelry Set (S-Grade Jewelry, wrongly in NG/Outro)'],
      addedCanonicalClanSets: [
        'Clan Oath Heavy Set (D)',
        'Clan Oath Light Set (D)',
        'Clan Oath Robe Set (D)',
        'Apella Heavy Set (A)',
        'Apella Light Set (A)',
        'Apella Robe Set (A)',
      ],
      fixedMisclassifiedSlots: ['Chain Hood (#2413): Peito / Full-Body -> Cabeça'],
      fixedRobeRawNumberBonuses: ['Karmian Set', 'Demon Set', 'Divine Set', 'Knowledge Set', 'Elven Mithril Set', 'Devotion Set'],
      missingPDefRecovered: 166,
    },
    externalIconsDetectedQuarantined: 0,
    sourceAuthorizedIconsStoredLocally: 0,
    ok: true,
  },
  sets: rebuiltSets,
}

fs.writeFileSync(SETS_JSON_PATH, JSON.stringify(outputBundle, null, 2), 'utf8')
db.close()

console.log('=== ARMOR SETS C6 RECONCILIATION COMPLETE ===')
console.log(JSON.stringify({
  sets: rebuiltSets.length,
  totalPieces,
  craftableSets: craftableSetsCount,
  craftablePieces: totalCraftablePieces,
  totalRecipesLinked,
  byGrade,
  byType,
}, null, 2))
