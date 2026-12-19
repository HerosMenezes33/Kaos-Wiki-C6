import fs from 'node:fs'
import path from 'node:path'

/**
 * KAOS Unified Encyclopedia API (Interlude C6)
 * Consulta diretamente o SQLite central (database/kaos-atlas.sqlite) + caches estruturados
 * sem duplicar registros e sem dependências externas em runtime.
 */

const WEAPON_SA_PATH = path.resolve('src', 'data', 'weapon-sa-c6.json')
const SETS_PATH = path.resolve('src', 'data', 'sets.json')
const MULTISELLS_PATH = path.resolve('data-engine', 'cache', 'l2api', 'interlude', 'multisells.json')
const L2API_ITEMS_PATH = path.resolve('data-engine', 'cache', 'l2api', 'interlude', 'items.json')
const CLASSIFICATION_PATH = path.resolve('src', 'data', 'equipment-classification-c6.json')
const RECIPE_AUDIT_PATH = path.resolve('src', 'data', 'recipe-acquisition-c6.json')

const GRADE_RANK = { S: 6, A: 5, B: 4, C: 3, D: 2, NG: 1 }

let cachedClassification = null
let cachedRecipeAudit = null

function getEquipmentClassificationMap() {
  if (cachedClassification) return cachedClassification
  try {
    const raw = JSON.parse(fs.readFileSync(CLASSIFICATION_PATH, 'utf8'))
    cachedClassification = raw.byItemId || {}
  } catch {
    cachedClassification = {}
  }
  return cachedClassification
}

function getRecipeAuditMap() {
  if (cachedRecipeAudit) return cachedRecipeAudit
  try {
    const raw = JSON.parse(fs.readFileSync(RECIPE_AUDIT_PATH, 'utf8'))
    cachedRecipeAudit = raw.byRecipeId || {}
  } catch {
    cachedRecipeAudit = {}
  }
  return cachedRecipeAudit
}

const JEWEL_BODYPARTS_SQL = "bodypart IN ('rfinger;lfinger', 'neck', 'rear;lear')"
const TRADE_NPC_TYPES_SQL = "npc_type IN ('Merchant', 'Fisherman', 'ManorManagerNpc', 'PetManager', 'MerchantForFriendSpecial', 'MerchantForFriend')"
const SERVICE_NPC_TYPES_SQL = "npc_type IN ('Gatekeeper', 'DungeonGatekeeper', 'WarehouseKeeper', 'Blacksmith', 'Trainer', 'VillageMaster', 'VillageMasterFighter', 'VillageMasterPriest', 'VillageMasterDElf', 'VillageMasterDwarf', 'VillageMasterOrc', 'CabalBuffer', 'ClanHallManagerNpc', 'ClanHallDoorman', 'CastleChamberlain', 'CastleDoorman', 'OlympiadManager', 'SymbolMaker', 'Teleporter', 'FestivalGuide', 'SepulcherNpc', 'Adventurer', 'GrandMaster')"

// Soul Crystal C6 verified stage upgrades on key bosses (Interlude C6 retail)
const BOSS_SOUL_CRYSTAL_C6 = {
  25054: { stages: '10 → 11 → 12', method: 'Party / Last Hit', note: 'Kernon (Tower of Insolence 8F)' },
  25126: { stages: '10 → 11 → 12', method: 'Party / Last Hit', note: 'Longhorn Golkonda (ToI 11F)' },
  25220: { stages: '10 → 11 → 12', method: 'Party / Last Hit', note: 'Death Lord Hallate (ToI 3F)' },
  25325: { stages: '10 → 11 → 12', method: 'Quest / Party', note: 'Flame of Splendor Barakiel (Noblesse)' },
  25283: { stages: '11 → 12', method: 'Party / Last Hit', note: 'Lilith (Disciple\'s Necropolis)' },
  25286: { stages: '11 → 12', method: 'Party / Last Hit', note: 'Anakim (Saint\'s Necropolis)' },
  25299: { stages: '10 → 11 → 12', method: 'Party / Last Hit', note: 'Ketra\'s Hero Hekaton' },
  25309: { stages: '10 → 11 → 12', method: 'Party / Last Hit', note: 'Varka\'s Hero Shadith' },
  25319: { stages: '11 → 12', method: 'Party / Last Hit', note: 'Ember (Forge of the Gods)' },
  29001: { stages: '10 → 11 → 12', method: 'Last Hit', note: 'Queen Ant (Ant Nest)' },
  29006: { stages: '10 → 11 → 12', method: 'Last Hit', note: 'Core (Cruma Tower 3F)' },
  29014: { stages: '10 → 11 → 12', method: 'Last Hit', note: 'Orfen (Sea of Spores)' },
  29022: { stages: '10 → 11 → 12', method: 'Party (Level 10→12)', note: 'Zaken (Devil\'s Isle)' },
  29020: { stages: '10 → 11 → 12 → 13', method: 'Party (10→13)', note: 'Baium (Tower of Insolence 14F)' },
  29019: { stages: '12 → 13', method: 'Party (100%)', note: 'Antharas (Lair of Antharas)' },
  29066: { stages: '12 → 13', method: 'Party (100%)', note: 'Antharas (Weak / Interlude)' },
  29067: { stages: '12 → 13', method: 'Party (100%)', note: 'Antharas (Normal / Interlude)' },
  29068: { stages: '12 → 13', method: 'Party (100%)', note: 'Antharas (Strong / Interlude)' },
  29028: { stages: '12 → 13', method: 'Party (100%)', note: 'Valakas (Forge of the Gods)' },
  29045: { stages: '12 → 13', method: 'Party (via Scarlet)', note: 'Frintezza (Imperial Tomb)' },
  29046: { stages: '12 → 13', method: 'Party', note: 'Scarlet van Halisha (1ª forma)' },
  29047: { stages: '12 → 13', method: 'Party', note: 'Scarlet van Halisha (2ª forma)' },
  29065: { stages: '11 → 12', method: 'Party', note: 'Sailren (Primeval Isle)' },
}

// Verified Interlude C6 Grand Boss & Key Progression Boss mechanics / access quests / respawn notes
const BOSS_META_C6 = {
  29001: {
    locationName: 'Ant Nest (Câmara da Rainha)',
    accessQuest: 'Acesso direto (limite Nv. ≤ 48 para evitar Raid Curse)',
    respawnRetail: '24h ± 4h (retail C6; varia por servidor)',
    mechanics: 'Protegida por Royal Guard Ants e Nurse Ants que curam a Queen Ant. Requer controle de healers/minions.',
    minionsHint: 'Queen Ant Larva, Nurse Ant, Royal Guard Ant',
  },
  29006: {
    locationName: 'Cruma Tower (3º Andar)',
    accessQuest: 'Acesso pela porta do 3º andar (sem quest obrigatória)',
    respawnRetail: '36h ± 4h (retail C6; varia por servidor)',
    mechanics: 'Boss estático protegido por Susceptor e Death Knight minions; ataques mágicos em área.',
    minionsHint: 'Death Knight, Susceptor, Premo',
  },
  29014: {
    locationName: 'Sea of Spores',
    accessQuest: 'Acesso aberto em Sea of Spores',
    respawnRetail: '33h ± 4h (retail C6; varia por servidor)',
    mechanics: 'Ao cair abaixo de 50% HP, teleporta para seu ninho e recupera HP; minions aplicam paralisia e cura.',
    minionsHint: 'Raikel Leos, Riba Iren',
  },
  29022: {
    locationName: 'Devil\'s Isle (Navio Pirata)',
    accessQuest: 'Porta abre à meia-noite in-game (00:00 L2 time) por 5 minutos',
    respawnRetail: '48h ± 4h (retail C6; varia por servidor)',
    mechanics: 'Teleporta jogadores entre andares do navio, aplica dreno de HP e regeneração elevada durante a noite.',
    minionsHint: 'Doll Blader, Vale Master, Pirates Zombie Captain',
  },
  29020: {
    locationName: 'Tower of Insolence (14º Andar — Angelic Vortex)',
    accessQuest: 'An Arrogant Search (Blooded Fabric necessário para entrada)',
    respawnRetail: '5 dias + janela de 8h (retail C6; varia por servidor)',
    mechanics: 'Acorda ao interagir com a estátua (mata o invocador). Invoca Archangels; também etapa obrigatória de Subclass (Fate\'s Whisper).',
    minionsHint: 'Archangel (4×)',
    questRoute: '/quests/348',
  },
  29019: {
    locationName: 'Antharas\' Lair (Heart of Warding)',
    accessQuest: 'Audience with the Land Dragon (Portal Stone obrigatória)',
    respawnRetail: '8 dias + janela de 8h (retail C6; varia por servidor)',
    mechanics: 'Earth Dragon com Fear, Petrificação, golpes AoE massivos e invocação de Behemoth Dragon / Bomber.',
    minionsHint: 'Behemoth Dragon, Dragon Bomber',
    questRoute: '/quests/337',
  },
  29066: {
    locationName: 'Antharas\' Lair (Heart of Warding)',
    accessQuest: 'Audience with the Land Dragon (Portal Stone obrigatória)',
    respawnRetail: '8 dias + janela de 8h (retail C6)',
    mechanics: 'Instância escalada por número de jogadores no covil (Antharas Weak).',
    minionsHint: 'Behemoth Dragon, Dragon Bomber',
    questRoute: '/quests/337',
  },
  29067: {
    locationName: 'Antharas\' Lair (Heart of Warding)',
    accessQuest: 'Audience with the Land Dragon (Portal Stone obrigatória)',
    respawnRetail: '8 dias + janela de 8h (retail C6)',
    mechanics: 'Instância escalada por número de jogadores no covil (Antharas Normal).',
    minionsHint: 'Behemoth Dragon, Dragon Bomber',
    questRoute: '/quests/337',
  },
  29068: {
    locationName: 'Antharas\' Lair (Heart of Warding)',
    accessQuest: 'Audience with the Land Dragon (Portal Stone obrigatória)',
    respawnRetail: '8 dias + janela de 8h (retail C6)',
    mechanics: 'Instância escalada por número de jogadores no covil (Antharas Strong).',
    minionsHint: 'Behemoth Dragon, Dragon Bomber',
    questRoute: '/quests/337',
  },
  29028: {
    locationName: 'Forge of the Gods (Hall of Flames)',
    accessQuest: 'Into the Flame (Floating Stone obrigatória)',
    respawnRetail: '11 dias (retail C6; varia por servidor)',
    mechanics: 'Fire Dragon com dano massivo de fogo, Fear e Lava Skin; exige resistência a fogo e Command Channel organizado.',
    minionsHint: 'Lavasaurus',
    questRoute: '/quests/618',
  },
  29045: {
    locationName: 'Imperial Tomb (Last Imperial Prince\'s Tomb)',
    accessQuest: 'Four Goblets / Last Imperial Prince (Frintezza\'s Magic Force Field Removal Scroll)',
    respawnRetail: '48h + janela (retail C6; varia por servidor)',
    mechanics: 'Batalha em múltiplas fases musicais no órgão enquanto o grupo enfrenta Scarlet van Halisha.',
    minionsHint: 'Scarlet van Halisha, Dark Choir Player, Hall Alarm Device',
  },
  29065: {
    locationName: 'Primeval Isle (Sailren\'s Nest)',
    accessQuest: 'Meeting the Elroki / Gazkh necessário para entrada',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Combate em ondas contra dinossauros (Velociraptor, Pterosaur, Tyrannosaurus) antes do surgimento de Sailren.',
    minionsHint: 'Velociraptor, Pterosaur, Tyrannosaurus',
  },
  25035: {
    locationName: 'The Cemetery (Shilen\'s Messenger Cabrio)',
    accessQuest: 'Quest de Subclass — Fate\'s Whisper (Baú de Cabrio após o abate)',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Boss obrigatório de Subclass; interaja com o Coffer of the Dead imediatamente após a derrota.',
    questRoute: '/quests/234',
  },
  25220: {
    locationName: 'Tower of Insolence (3º Andar)',
    accessQuest: 'Quest de Subclass — Fate\'s Whisper (Hallate\'s Infernium Scepter)',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Boss obrigatório de Subclass; abre o baú Chest of Hallate após o abate.',
    questRoute: '/quests/234',
  },
  25054: {
    locationName: 'Tower of Insolence (8º Andar)',
    accessQuest: 'Quest de Subclass — Fate\'s Whisper (Kernon\'s Infernium Scepter)',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Boss obrigatório de Subclass; abre o baú Chest of Kernon após o abate.',
    questRoute: '/quests/234',
  },
  25126: {
    locationName: 'Tower of Insolence (11º Andar)',
    accessQuest: 'Quest de Subclass — Fate\'s Whisper (Golkonda\'s Infernium Scepter)',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Boss obrigatório de Subclass; abre o baú Chest of Golkonda após o abate.',
    questRoute: '/quests/234',
  },
  25325: {
    locationName: 'Valley of Saints (Altar de Barakiel)',
    accessQuest: 'Quest de Noblesse — Possessor of a Precious Soul Pt. 3 (Staff of Goddess: Rain Song)',
    respawnRetail: '24h ± 12h (retail C6; varia por servidor)',
    mechanics: 'Boss obrigatório de Noblesse; todos os membros da party com a quest ativa recebem o Staff ao abater Barakiel.',
    questRoute: '/quests/246',
  },
}

const NPC_ROLE_LABELS = {
  Merchant: 'Comerciante',
  Fisherman: 'Pescador / Comércio',
  ManorManagerNpc: 'Gerente de Manor',
  PetManager: 'Gerente de Pets',
  Gatekeeper: 'Gatekeeper (Teleporte)',
  DungeonGatekeeper: 'Gatekeeper de Dungeon',
  WarehouseKeeper: 'Warehouse (Armazém)',
  Blacksmith: 'Ferreiro (Blacksmith)',
  Trainer: 'Mestre / Skills',
  VillageMaster: 'Village Master',
  VillageMasterFighter: 'Grand Master (Fighter)',
  VillageMasterPriest: 'High Priest',
  VillageMasterDElf: 'Grand Master (Dark Elf)',
  VillageMasterDwarf: 'Head Blacksmith / Warehouse Chief',
  VillageMasterOrc: 'High Prefect (Orc)',
  CabalBuffer: 'Priest / Buffer (Seven Signs)',
  ClanHallManagerNpc: 'Gerente de Clan Hall',
  CastleChamberlain: 'Chamberlain de Castelo',
  OlympiadManager: 'Gerente das Olimpíadas',
  SymbolMaker: 'Symbol Maker (Dyes)',
  Folk: 'Cidadão / Quest NPC',
  Guard: 'Guarda',
  SiegeGuard: 'Guarda de Siege',
  BorderGuard: 'Guarda de Fronteira',
  FestivalGuide: 'Guia de Festival',
  SepulcherNpc: 'Four Sepulchers',
  Adventurer: 'Adventure Guildsman',
}

const MULTISELL_LABELS = {
  311262504: { label: 'Blacksmith of Mammon — Unseal B-Grade', location: 'Catacombs / Necropolis (Seven Signs)' },
  311262505: { label: 'Blacksmith of Mammon — Unseal A-Grade', location: 'Catacombs / Necropolis (Seven Signs)' },
  311262506: { label: 'Blacksmith of Mammon — Unseal A/S-Grade', location: 'Catacombs / Necropolis (Seven Signs)' },
  311262507: { label: 'Blacksmith of Mammon — Unseal S-Grade', location: 'Catacombs / Necropolis (Seven Signs)' },
  311262508: { label: 'Blacksmith of Mammon — Trocas Especiais', location: 'Catacombs / Necropolis (Seven Signs)' },
  1002: { label: 'Blacksmith — Dual Swords / Selos B-Grade', location: 'Cidades Principais (Ferreiros)' },
  1003: { label: 'Blacksmith — Dual Swords A-Grade / Craft', location: 'Cidades Principais (Ferreiros)' },
  1235: { label: 'Clan Trader — Armaduras Oath / Apella', location: 'Aden / Rune Castle Town' },
  300974001: { label: 'Luxury Shop (Galladucci) — Armas C/B', location: 'Giran Castle Town — Luxury Shop' },
  300984001: { label: 'Luxury Shop (Alexandria) — Armaduras C/B', location: 'Giran Castle Town — Luxury Shop' },
  300984002: { label: 'Luxury Shop (Alexandria) — Joias & Soul Crystals', location: 'Giran Castle Town — Luxury Shop' },
}

const GRADE_ORDER_SQL = "CASE grade WHEN 'S' THEN 6 WHEN 'A' THEN 5 WHEN 'B' THEN 4 WHEN 'C' THEN 3 WHEN 'D' THEN 2 ELSE 1 END"

function clampInt(raw, fallback, min, max) {
  const n = Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

let cachedSaByBaseId = null
let cachedSaVariantIds = null
let cachedSaVariantToBase = null
let cachedSetByPieceId = null
let cachedTrades = null
let cachedBossDropsMap = null
let cachedCounts = null
let cachedShopItemsSet = null
let cachedQuestItemsSet = null
let cachedRecipesByProduct = null
let cachedL2ApiItemsMeta = null
let cachedUnsealCostMap = null

function getL2ApiItemsMetaMap() {
  if (cachedL2ApiItemsMeta) return cachedL2ApiItemsMeta
  const map = new Map()
  try {
    const raw = JSON.parse(fs.readFileSync(L2API_ITEMS_PATH, 'utf8'))
    const arr = Array.isArray(raw) ? raw : Object.values(raw)
    for (const it of arr) {
      const id = Number(it.id)
      if (!Number.isFinite(id) || id <= 0) continue
      const ss = Number(it.soulshots ?? 0)
      const sps = Number(it.spiritshots ?? 0)
      const mp = Number(it.mpConsume ?? 0)
      const itemSkill = it.itemSkill || null
      if (ss > 0 || sps > 0 || mp > 0 || itemSkill) {
        map.set(id, { soulshots: ss, spiritshots: sps, mpConsume: mp, itemSkill })
      }
    }
  } catch {
    // ignore if cache absent
  }
  cachedL2ApiItemsMeta = map
  return map
}

function getUnsealCostMap(db) {
  if (cachedUnsealCostMap) return cachedUnsealCostMap
  const map = new Map()
  try {
    const raw = JSON.parse(fs.readFileSync(MULTISELLS_PATH, 'utf8'))
    const arr = Array.isArray(raw) ? raw : raw.multisells || []
    for (const ms of arr) {
      for (const entry of ms.entries || []) {
        const ings = entry.ingredients || []
        const aa = ings.find((i) => Number(i.itemId) === 5575)
        const src = ings.find((i) => Number(i.itemId) !== 5575)
        const prodId = Number(entry.production?.itemId || 0)
        if (aa && src && prodId > 0) {
          const sealedId = Number(src.itemId)
          const costAa = Number(aa.count || 0)
          if (costAa > 0) {
            if (!map.has(sealedId)) map.set(sealedId, { costAa, counterpartId: prodId, isSealed: true })
            if (!map.has(prodId)) map.set(prodId, { costAa, counterpartId: sealedId, isSealed: false })
          }
        }
      }
    }
  } catch {
    // ignore
  }
  // Complement with verified unseal costs from sets.json if any piece wasn't in multisells
  try {
    const setsRaw = JSON.parse(fs.readFileSync(SETS_PATH, 'utf8'))
    for (const s of setsRaw.sets || []) {
      for (const p of s.pieces || []) {
        const costAa = Number(p.unsealCostAa || 0)
        if (costAa > 0 && p.sealedItemId && !map.has(Number(p.sealedItemId))) {
          map.set(Number(p.sealedItemId), { costAa, counterpartId: Number(p.itemId || 0), isSealed: true })
        }
        if (costAa > 0 && p.itemId && !map.has(Number(p.itemId))) {
          map.set(Number(p.itemId), { costAa, counterpartId: Number(p.sealedItemId || 0), isSealed: false })
        }
      }
    }
  } catch {
    // ignore
  }
  cachedUnsealCostMap = map
  return map
}

function getWeaponSaData() {
  if (cachedSaByBaseId && cachedSaVariantIds && cachedSaVariantToBase) {
    return { byBase: cachedSaByBaseId, variantIds: cachedSaVariantIds, variantToBase: cachedSaVariantToBase }
  }
  const byBase = new Map()
  const variantIds = new Set()
  const variantToBase = new Map()
  try {
    const raw = JSON.parse(fs.readFileSync(WEAPON_SA_PATH, 'utf8'))
    for (const w of raw.weapons || []) {
      const baseId = Number(w.baseItemId)
      if (!baseId) continue
      byBase.set(baseId, w)
      for (const sa of w.specialAbilities || []) {
        const sid = Number(sa.saItemId || 0)
        if (sid > 0 && sid !== baseId) {
          variantIds.add(sid)
          variantToBase.set(sid, { baseWeapon: w, sa })
        }
      }
    }
  } catch {
    // ignore if absent
  }
  cachedSaByBaseId = byBase
  cachedSaVariantIds = variantIds
  cachedSaVariantToBase = variantToBase
  return { byBase, variantIds, variantToBase }
}

function getWeaponSaMap() {
  return getWeaponSaData().byBase
}

function getShopItemsSet(db) {
  if (cachedShopItemsSet) return cachedShopItemsSet
  const set = new Set()
  try {
    for (const row of db.prepare('SELECT products_json FROM l2_buylists').all()) {
      const arr = JSON.parse(row.products_json || '[]')
      for (const p of arr) {
        const iid = Number(typeof p === 'object' ? (p.itemId ?? p.id) : p)
        if (Number.isFinite(iid) && iid > 0) set.add(iid)
      }
    }
  } catch {
    // ignore
  }
  cachedShopItemsSet = set
  return set
}

function getQuestItemsSet(db) {
  if (cachedQuestItemsSet) return cachedQuestItemsSet
  const set = new Set()
  try {
    for (const row of db.prepare('SELECT item_id FROM quest_rewards WHERE item_id IS NOT NULL').all()) {
      const id = Number(row.item_id)
      if (Number.isFinite(id) && id > 0) set.add(id)
    }
  } catch {
    // ignore
  }
  try {
    for (const row of db.prepare('SELECT rewards_json FROM l2_quests WHERE rewards_json IS NOT NULL').all()) {
      const raw = String(row.rewards_json || '')
      for (const m of raw.matchAll(/"(?:itemId|item_id|id)"\s*:\s*(\d+)/g)) {
        const id = Number(m[1])
        if (Number.isFinite(id) && id > 0) set.add(id)
      }
    }
  } catch {
    // ignore
  }
  cachedQuestItemsSet = set
  return set
}

function getRecipesByProductMap(db) {
  if (cachedRecipesByProduct) return cachedRecipesByProduct
  const shopSet = getShopItemsSet(db)
  const questSet = getQuestItemsSet(db)
  const tradeSet = new Set(getAllTrades(db).map((t) => t.product.itemId))
  const dropCounts = new Map()
  const spoilCounts = new Map()
  for (const r of db.prepare('SELECT item_id, kind, COUNT(*) AS cnt FROM l2_drops GROUP BY item_id, kind').all()) {
    const id = Number(r.item_id)
    if (r.kind === 'Spoil') spoilCounts.set(id, Number(r.cnt))
    else dropCounts.set(id, Number(r.cnt))
  }
  const rows = db
    .prepare(`
      SELECT r.recipe_item_id, r.recipe_item_name, r.product_item_id, r.success_rate, r.craft_level,
             r.icon_file AS rec_icon, i.icon_file AS item_icon, i.icon_name AS item_icon_name
      FROM l2_recipes r
      LEFT JOIN l2_items i ON i.id = r.recipe_item_id
    `)
    .all()

  const map = new Map()
  const recipeAudit = getRecipeAuditMap()
  for (const r of rows) {
    const pid = Number(r.product_item_id)
    const rid = Number(r.recipe_item_id)
    if (!pid || !rid) continue
    const iconRaw = r.item_icon || r.rec_icon || (r.item_icon_name ? `${r.item_icon_name}.png` : 'etc_recipe_blue_i00.png')
    const icon = String(iconRaw).replace(/^icon\./i, '')
    const audit = recipeAudit[String(rid)]
    const entry = {
      recipeItemId: rid,
      recipeName: r.recipe_item_name,
      successRate: Number(r.success_rate || 100),
      craftLevel: Number(r.craft_level || 1),
      iconFile: icon.endsWith('.png') ? icon : `${icon}.png`,
      dropCount: dropCounts.get(rid) || 0,
      spoilCount: spoilCounts.get(rid) || 0,
      questCount: audit?.quests?.length ? audit.quests.length : (questSet.has(rid) ? 1 : 0),
      shopCount: audit?.hasShop || shopSet.has(rid) ? 1 : 0,
      tradeCount: tradeSet.has(rid) ? 1 : 0,
      status: audit?.status || 'verified',
      quests: audit?.quests || [],
      reason: audit?.reason || null,
    }
    if (!map.has(pid)) map.set(pid, [])
    const list = map.get(pid)
    if (!list.some((x) => x.recipeItemId === rid)) list.push(entry)
  }
  for (const list of map.values()) {
    list.sort((a, b) => (b.successRate !== a.successRate ? b.successRate - a.successRate : a.recipeItemId - b.recipeItemId))
  }
  cachedRecipesByProduct = map
  return map
}

function getBaseWeaponFilterSql() {
  const { variantIds } = getWeaponSaData()
  if (variantIds.size === 0) return "l2_items.type = 'weapon'"
  return `l2_items.type = 'weapon' AND l2_items.id NOT IN (${[...variantIds].join(',')})`
}

function getArmorSetByPieceMap() {
  if (cachedSetByPieceId) return cachedSetByPieceId
  const map = new Map()
  try {
    const raw = JSON.parse(fs.readFileSync(SETS_PATH, 'utf8'))
    for (const set of raw.sets || []) {
      for (const piece of set.pieces || []) {
        if (piece.itemId) {
          map.set(Number(piece.itemId), {
            slug: set.slug,
            nameEn: set.nameEn,
            grade: set.grade,
            armorType: set.armorType,
          })
        }
      }
    }
  } catch {
    // ignore
  }
  cachedSetByPieceId = map
  return map
}

function getAllTrades(db) {
  if (cachedTrades) return cachedTrades
  const trades = []
  try {
    const raw = JSON.parse(fs.readFileSync(MULTISELLS_PATH, 'utf8'))
    const arr = Array.isArray(raw) ? raw : raw.multisells || []
    const itemStmt = db.prepare('SELECT id, slug, name, type, grade, icon_name FROM l2_items WHERE id = ?')
    const npcStmt = db.prepare('SELECT id, name, title, npc_type FROM l2_npcs WHERE id = ?')
    const spawnStmt = db.prepare('SELECT x, y, z FROM l2_spawns WHERE npc_id = ? LIMIT 1')

    for (const ms of arr) {
      const msId = Number(ms.id)
      const msMeta = MULTISELL_LABELS[msId] || { label: `Multisell #${msId}`, location: 'Aden / Cidades C6' }
      const rawNpcIds = ms.npcIds || ms.npc_ids || []
      const npcs = rawNpcIds.slice(0, 5).map((nid) => {
        const n = npcStmt.get(Number(nid))
        const sp = spawnStmt.get(Number(nid))
        return {
          id: Number(nid),
          name: n?.name || `NPC #${nid}`,
          title: n?.title || null,
          coords: sp ? { x: sp.x, y: sp.y, z: sp.z } : null,
        }
      })
      if (npcs.length === 0 && msId >= 300974000 && msId <= 300984999) {
        const fallbackNpcId = msId === 300974001 ? 30097 : 30098
        const n = npcStmt.get(fallbackNpcId)
        npcs.push({
          id: fallbackNpcId,
          name: n?.name || (fallbackNpcId === 30097 ? 'Trader Galladucci' : 'Trader Alexandria'),
          title: 'Luxury Shop',
          coords: { x: 79700, y: 148600, z: -3530 },
        })
      }

      let idx = 0
      for (const entry of ms.entries || []) {
        idx += 1
        const prodId = Number(entry.production?.itemId)
        if (!prodId) continue
        const prodItem = itemStmt.get(prodId)
        const ingredients = (entry.ingredients || []).map((ing) => {
          const iid = Number(ing.itemId)
          const it = itemStmt.get(iid)
          return {
            itemId: iid,
            name: it?.name || `Item #${iid}`,
            grade: it?.grade || 'NG',
            iconName: it?.icon_name || null,
            count: Number(ing.count || 1),
          }
        })
        trades.push({
          id: `${msId}-${idx}`,
          multisellId: msId,
          multisellLabel: msMeta.label,
          location: msMeta.location,
          product: {
            itemId: prodId,
            slug: prodItem?.slug || String(prodId),
            name: prodItem?.name || `Item #${prodId}`,
            type: prodItem?.type || 'etcitem',
            grade: (prodItem?.grade || 'NG').toUpperCase(),
            iconName: prodItem?.icon_name || null,
            count: Number(entry.production?.count || 1),
          },
          ingredients,
          primaryCost: ingredients.reduce((acc, g) => acc + g.count, 0),
          npcs,
          primaryNpcName: npcs[0]?.name || msMeta.label,
        })
      }
    }
  } catch {
    // ignore
  }
  cachedTrades = trades
  return trades
}

function getBossDropsMap(db) {
  if (cachedBossDropsMap) return cachedBossDropsMap
  const rows = db
    .prepare(`
      SELECT d.npc_id, d.item_id, d.min_count, d.max_count, d.chance_pct,
             i.name, i.type, i.grade, i.icon_name, i.etc_item_type
      FROM l2_drops d
      JOIN l2_npcs n ON n.id = d.npc_id
      JOIN l2_items i ON i.id = d.item_id
      WHERE n.is_raid_boss = 1 AND d.kind = 'Drop'
      ORDER BY d.npc_id ASC,
               CASE i.grade WHEN 'S' THEN 6 WHEN 'A' THEN 5 WHEN 'B' THEN 4 WHEN 'C' THEN 3 WHEN 'D' THEN 2 ELSE 1 END DESC,
               d.chance_pct DESC
    `)
    .all()

  const map = new Map()
  for (const r of rows) {
    const nid = Number(r.npc_id)
    if (!map.has(nid)) {
      map.set(nid, {
        wholeEquipment: [],
        materialsAndRecipes: [],
        otherDrops: [],
        gradesSet: new Set(),
      })
    }
    const bucket = map.get(nid)
    const grade = (r.grade || 'NG').toUpperCase()
    const entry = {
      itemId: Number(r.item_id),
      name: r.name,
      type: r.type,
      grade,
      iconName: r.icon_name || null,
      minCount: Number(r.min_count ?? 1),
      maxCount: Number(r.max_count ?? 1),
      chancePct: Number(r.chance_pct ?? 0),
    }
    if (r.type === 'weapon' || r.type === 'armor') {
      bucket.wholeEquipment.push(entry)
      bucket.gradesSet.add(grade)
    } else if (r.etc_item_type === 'recipe' || r.etc_item_type === 'material' || /^recipe:/i.test(r.name)) {
      bucket.materialsAndRecipes.push(entry)
    } else {
      bucket.otherDrops.push(entry)
    }
  }

  const out = new Map()
  for (const [nid, b] of map.entries()) {
    out.set(nid, {
      wholeEquipment: b.wholeEquipment,
      materialsAndRecipes: b.materialsAndRecipes,
      otherDrops: b.otherDrops,
      equipmentGrades: [...b.gradesSet],
    })
  }
  cachedBossDropsMap = out
  return out
}

function computeShotHint(grade, weaponType) {
  const g = String(grade || 'NG').toUpperCase()
  const isBow = String(weaponType || '').toLowerCase() === 'bow'
  if (g === 'S') return isBow ? 'SS-S (10) · SPS-S (1)' : 'SS-S (1) · SPS-S (1)'
  if (g === 'A') return isBow ? 'SS-A (9–10) · SPS-A (1)' : 'SS-A (1–2) · SPS-A (1)'
  if (g === 'B') return isBow ? 'SS-B (8–9) · SPS-B (1)' : 'SS-B (1–2) · SPS-B (1)'
  if (g === 'C') return isBow ? 'SS-C (6–8) · SPS-C (1)' : 'SS-C (1–3) · SPS-C (1)'
  if (g === 'D') return isBow ? 'SS-D (4–6) · SPS-D (1)' : 'SS-D (1–2) · SPS-D (1)'
  return isBow ? 'SS-NG (2–3)' : 'SS-NG (1)'
}

function getEncyclopediaCounts(db) {
  if (cachedCounts) return cachedCounts
  const trades = getAllTrades(db)
  const bossMap = getBossDropsMap(db)
  const baseWeaponsWhere = getBaseWeaponFilterSql()

  const eqClass = getEquipmentClassificationMap()
  const computeVisibleEquipmentStats = (sqlWhere, groupSealed) => {
    const rows = db.prepare(`SELECT id, grade FROM l2_items WHERE ${sqlWhere}`).all()
    const buckets = { ALL: 0, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
    let hero = 0
    let interlude = 0
    let shadow = 0
    for (const r of rows) {
      const c = eqClass[String(r.id)]
      if (c?.hero) {
        hero += 1
        continue
      }
      if (c?.il) {
        interlude += 1
        continue
      }
      if (groupSealed && c?.us && c?.primaryId && c.primaryId !== Number(r.id)) {
        continue
      }
      if (c?.sh) shadow += 1
      const g = (r.grade || 'NG').toUpperCase()
      if (g in buckets) buckets[g] += 1
      buckets.ALL += 1
    }
    return { buckets, total: buckets.ALL, hero, interlude, shadow }
  }

  const weaponsStats = computeVisibleEquipmentStats(baseWeaponsWhere, false)
  const armorsStats = computeVisibleEquipmentStats(`type = 'armor' AND NOT (${JEWEL_BODYPARTS_SQL})`, true)
  const jewelsStats = computeVisibleEquipmentStats(`type = 'armor' AND ${JEWEL_BODYPARTS_SQL}`, true)

  const weapons = weaponsStats.total
  const jewels = jewelsStats.total
  const armors = armorsStats.total
  const sets = db.prepare('SELECT COUNT(*) AS c FROM l2_armor_sets').get().c
  const materials = db.prepare("SELECT COUNT(*) AS c FROM l2_items WHERE type = 'etcitem' AND etc_item_type = 'material'").get().c
  const recipes = db.prepare('SELECT COUNT(*) AS c FROM l2_recipes').get().c
  const others = db.prepare("SELECT COUNT(*) AS c FROM l2_items WHERE type = 'etcitem' AND (etc_item_type IS NULL OR etc_item_type NOT IN ('material', 'recipe'))").get().c

  const monsters = db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 1 AND is_raid_boss = 0').get().c
  const raidBosses = db.prepare("SELECT COUNT(*) AS c FROM l2_npcs WHERE is_raid_boss = 1 AND npc_type != 'GrandBoss'").get().c
  const grandBosses = db.prepare("SELECT COUNT(*) AS c FROM l2_npcs WHERE npc_type = 'GrandBoss'").get().c

  const npcsAll = db.prepare('SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 0 AND is_raid_boss = 0').get().c
  const npcsTrade = db
    .prepare(`
      SELECT COUNT(*) AS c FROM l2_npcs
      WHERE is_monster = 0 AND is_raid_boss = 0
        AND (${TRADE_NPC_TYPES_SQL} OR EXISTS (SELECT 1 FROM l2_buylists b WHERE b.npc_id = l2_npcs.id))
    `)
    .get().c
  const npcsService = db
    .prepare(`SELECT COUNT(*) AS c FROM l2_npcs WHERE is_monster = 0 AND is_raid_boss = 0 AND ${SERVICE_NPC_TYPES_SQL}`)
    .get().c

  const gradeBuckets = (sqlWhere) => {
    const out = { ALL: 0, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
    for (const row of db.prepare(`SELECT grade, COUNT(*) AS c FROM l2_items WHERE ${sqlWhere} GROUP BY grade`).all()) {
      const g = (row.grade || 'NG').toUpperCase()
      if (g in out) out[g] += row.c
      out.ALL += row.c
    }
    return out
  }

  const recipesByGrade = { ALL: 0, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
  for (const row of db.prepare('SELECT UPPER(COALESCE(product_grade, \'NG\')) AS g, COUNT(*) AS c FROM l2_recipes GROUP BY UPPER(COALESCE(product_grade, \'NG\'))').all()) {
    const g = row.g in recipesByGrade ? row.g : 'NG'
    recipesByGrade[g] += row.c
    recipesByGrade.ALL += row.c
  }

  const tradesByGrade = { ALL: trades.length, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
  for (const t of trades) {
    const g = (t.product.grade || 'NG').toUpperCase()
    if (g in tradesByGrade) tradesByGrade[g] += 1
  }

  const bossGradeCounts = (isGrand) => {
    const ids = db
      .prepare(isGrand ? "SELECT id FROM l2_npcs WHERE npc_type = 'GrandBoss'" : "SELECT id FROM l2_npcs WHERE is_raid_boss = 1 AND npc_type != 'GrandBoss'")
      .all()
      .map((r) => Number(r.id))
    const out = { ALL: ids.length, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
    for (const id of ids) {
      const b = bossMap.get(id)
      if (!b) continue
      for (const g of b.equipmentGrades) {
        if (g in out) out[g] += 1
      }
    }
    return out
  }

  const setsByGrade = { ALL: 0, S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
  for (const row of db.prepare('SELECT grade, COUNT(*) AS c FROM l2_armor_sets GROUP BY grade').all()) {
    const g = (row.grade || 'NG').toUpperCase()
    if (g in setsByGrade) setsByGrade[g] += row.c
    setsByGrade.ALL += row.c
  }

  cachedCounts = {
    tabs: {
      weapons,
      armors,
      sets,
      jewels,
      materials,
      recipes,
      others,
      trades: trades.length,
      monsters,
      'raid-bosses': raidBosses,
      'grand-bosses': grandBosses,
      'npcs-all': npcsAll,
      'npcs-trade': npcsTrade,
      'npcs-service': npcsService,
    },
    gradesByTab: {
      weapons: weaponsStats.buckets,
      armors: armorsStats.buckets,
      sets: setsByGrade,
      jewels: jewelsStats.buckets,
      recipes: recipesByGrade,
      trades: tradesByGrade,
      'raid-bosses': bossGradeCounts(false),
      'grand-bosses': bossGradeCounts(true),
    },
    specialCounts: {
      weapons: { hero: weaponsStats.hero, interlude: weaponsStats.interlude, shadow: weaponsStats.shadow },
      armors: { hero: armorsStats.hero, interlude: armorsStats.interlude, shadow: armorsStats.shadow },
      jewels: { hero: jewelsStats.hero, interlude: jewelsStats.interlude, shadow: jewelsStats.shadow },
    },
  }
  return cachedCounts
}

function buildSearchClause(q, colName, colId, params) {
  if (!q) return ''
  if (/^\d+$/.test(q)) {
    params.push(Number(q), `%${q}%`)
    return `(${colId} = ? OR ${colName} LIKE ?)`
  }
  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6)
  const parts = []
  for (const tok of tokens) {
    parts.push(`${colName} LIKE ?`)
    params.push(`%${tok}%`)
  }
  return `(${parts.join(' AND ')})`
}

// Clean exported handler with (req, res, sub, urlObj, db, sendJson, getReconciledQuests)
export function dispatchEncyclopediaApi(req, res, sub, urlObj, db, sendJson, getReconciledQuests) {
  if (!sub.startsWith('/encyclopedia')) return false

  const q = (urlObj.searchParams.get('q') ?? '').trim()
  const grade = (urlObj.searchParams.get('grade') ?? '').trim().toUpperCase()
  const sort = (urlObj.searchParams.get('sort') ?? '').trim()
  const dir = (urlObj.searchParams.get('dir') ?? 'desc').trim().toLowerCase() === 'asc' ? 'ASC' : 'DESC'
  const limit = clampInt(urlObj.searchParams.get('limit'), 50, 1, 200)
  const offset = clampInt(urlObj.searchParams.get('offset'), 0, 0, 50000)

  if (sub === '/encyclopedia/counts') {
    const counts = getEncyclopediaCounts(db)
    sendJson(res, 200, { ok: true, chronicle: 'Interlude C6', ...counts })
    return true
  }

  if (sub === '/encyclopedia/list') {
    const tab = (urlObj.searchParams.get('tab') ?? 'weapons').trim().toLowerCase()
    const subtype = (urlObj.searchParams.get('subtype') ?? '').trim().toUpperCase()
    const { byBase: saMap } = getWeaponSaData()
    const bossDropsMap = getBossDropsMap(db)
    const recipesByProduct = getRecipesByProductMap(db)
    const shopItemsSet = getShopItemsSet(db)
    const questItemsSet = getQuestItemsSet(db)

    // --- RECIPES TAB (Itens e Materiais -> Recipes) ---
    if (tab === 'recipes') {
      const where = []
      const params = []
      if (grade && grade !== 'ALL') {
        where.push("UPPER(COALESCE(r.product_grade, 'NG')) = ?")
        params.push(grade === 'NONE' ? 'NG' : grade)
      }
      if (q) {
        if (/^\d+$/.test(q)) {
          where.push('(r.recipe_item_id = ? OR r.product_item_id = ? OR r.recipe_item_name LIKE ? OR r.product_name LIKE ?)')
          params.push(Number(q), Number(q), `%${q}%`, `%${q}%`)
        } else {
          where.push('(r.recipe_item_name LIKE ? OR r.product_name LIKE ?)')
          params.push(`%${q}%`, `%${q}%`)
        }
      }
      const gradeRankExpr = "CASE UPPER(COALESCE(r.product_grade, 'NG')) WHEN 'S' THEN 6 WHEN 'A' THEN 5 WHEN 'B' THEN 4 WHEN 'C' THEN 3 WHEN 'D' THEN 2 ELSE 1 END"
      const sortMap = {
        name: `r.recipe_item_name ${dir}, r.recipe_item_id ASC`,
        product: `r.product_name ${dir}, r.success_rate DESC`,
        grade: `${gradeRankExpr} ${dir}, r.product_name ASC`,
        success_rate: `r.success_rate ${dir}, r.product_name ASC`,
        craft_level: `r.craft_level ${dir}, r.product_name ASC`,
      }
      const orderBy = sortMap[sort] || `${gradeRankExpr} DESC, r.product_name ASC, r.success_rate DESC`
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
      const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_recipes r ${clause}`).get(...params).c
      const rows = db
        .prepare(`
          SELECT r.*,
                 ri.icon_file AS rec_item_icon, ri.icon_name AS rec_item_icon_name,
                 pi.icon_name AS prod_icon_name, pi.crystal_count AS prod_crystal_count,
                 (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = r.recipe_item_id AND d.kind = 'Drop') AS drop_count,
                 (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = r.recipe_item_id AND d.kind = 'Spoil') AS spoil_count
          FROM l2_recipes r
          LEFT JOIN l2_items ri ON ri.id = r.recipe_item_id
          LEFT JOIN l2_items pi ON pi.id = r.product_item_id
          ${clause}
          ORDER BY ${orderBy}
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset)

      const allTrades = getAllTrades(db)
      const tradeSet = new Set(allTrades.map((t) => t.product.itemId))
      const ingMetaStmt = db.prepare('SELECT icon_name FROM l2_items WHERE id = ?')
      const recipeAudit = getRecipeAuditMap()

      const items = rows.map((r) => {
        const ings = JSON.parse(r.ingredients_json || '[]')
        const rid = Number(r.recipe_item_id)
        const audit = recipeAudit[String(rid)]
        const iconRaw = r.rec_item_icon || r.icon_file || (r.rec_item_icon_name ? `${r.rec_item_icon_name}.png` : 'etc_recipe_blue_i00.png')
        const iconClean = String(iconRaw).replace(/^icon\./i, '')
        const dropCount = Number(r.drop_count || 0)
        const spoilCount = Number(r.spoil_count || 0)
        const quests = audit?.quests || []
        const questCount = quests.length > 0 ? quests.length : (questItemsSet.has(rid) ? 1 : 0)
        const shopCount = audit?.hasShop || shopItemsSet.has(rid) ? 1 : 0
        const tradeCount = tradeSet.has(rid) ? 1 : 0
        return {
          id: rid,
          recipeId: Number(r.id),
          recipeItemId: rid,
          recipeName: r.recipe_item_name,
          iconFile: iconClean.endsWith('.png') ? iconClean : `${iconClean}.png`,
          productItemId: Number(r.product_item_id),
          productName: r.product_name,
          productGrade: (r.product_grade || 'NG').toUpperCase(),
          productIconName: r.prod_icon_name || null,
          productCrystalCount: r.prod_crystal_count ? Number(r.prod_crystal_count) : null,
          productCount: Number(r.product_count || 1),
          successRate: Number(r.success_rate || 100),
          craftLevel: Number(r.craft_level || 1),
          mpConsume: Number(r.mp_consume || 0),
          isDwarven: Boolean(r.is_dwarven),
          ingredientsCount: ings.length,
          ingredientsPreview: ings.slice(0, 4).map((ing) => {
            const m = ingMetaStmt.get(Number(ing.itemId))
            return {
              itemId: Number(ing.itemId),
              name: ing.name || `Item #${ing.itemId}`,
              count: Number(ing.count || 1),
              iconName: m?.icon_name || null,
            }
          }),
          dropCount,
          spoilCount,
          questCount,
          shopCount,
          tradeCount,
          quests,
          shopNote: audit?.shopNote || null,
          acquisitionStatus: audit?.status || (dropCount + spoilCount + questCount + shopCount + tradeCount > 0 ? 'verified' : 'unidentified'),
          acquisitionReason: audit?.reason || null,
          canWorkshop: true,
          canSmartFarm: dropCount > 0 || spoilCount > 0,
        }
      })

      sendJson(res, 200, { ok: true, tab, total, limit, offset, items })
      return true
    }

    // --- ITEM TABS: weapons, armors, jewels, materials, others ---
    if (['weapons', 'armors', 'jewels', 'materials', 'others'].includes(tab)) {
      const where = []
      const params = []
      if (tab === 'weapons') where.push(getBaseWeaponFilterSql())
      else if (tab === 'armors') where.push(`l2_items.type = 'armor' AND NOT (${JEWEL_BODYPARTS_SQL})`)
      else if (tab === 'jewels') where.push(`l2_items.type = 'armor' AND ${JEWEL_BODYPARTS_SQL}`)
      else if (tab === 'materials') where.push("l2_items.type = 'etcitem' AND l2_items.etc_item_type = 'material'")
      else if (tab === 'others') where.push("l2_items.type = 'etcitem' AND (l2_items.etc_item_type IS NULL OR l2_items.etc_item_type NOT IN ('material', 'recipe'))")

      // Contextual Equipment Subtype filter (06 — Filtros visuais por tipo de equipamento)
      if (subtype && subtype !== 'ALL') {
        if (tab === 'weapons') {
          if (subtype === 'FIST') {
            where.push("UPPER(COALESCE(l2_items.weapon_type, '')) IN ('DUALFIST', 'FIST')")
          } else if (subtype === 'ETC') {
            where.push("UPPER(COALESCE(l2_items.weapon_type, '')) NOT IN ('SWORD', 'BIGSWORD', 'DAGGER', 'BOW', 'BLUNT', 'BIGBLUNT', 'POLE', 'DUAL', 'DUALFIST', 'FIST')")
          } else if (['SWORD', 'BIGSWORD', 'DAGGER', 'BOW', 'BLUNT', 'BIGBLUNT', 'POLE', 'DUAL'].includes(subtype)) {
            where.push('UPPER(l2_items.weapon_type) = ?')
            params.push(subtype)
          }
        } else if (tab === 'armors') {
          if (['HEAVY', 'LIGHT', 'MAGIC'].includes(subtype)) {
            where.push('UPPER(l2_items.armor_type) = ?')
            params.push(subtype)
          } else if (subtype === 'SHIELD') {
            where.push("l2_items.bodypart = 'lhand'")
          } else if (subtype === 'HEAD') {
            where.push("l2_items.bodypart = 'head'")
          } else if (subtype === 'GLOVES') {
            where.push("l2_items.bodypart = 'gloves'")
          } else if (subtype === 'FEET') {
            where.push("l2_items.bodypart = 'feet'")
          }
        } else if (tab === 'jewels') {
          if (subtype === 'NECK') where.push("l2_items.bodypart = 'neck'")
          else if (subtype === 'EARRING') where.push("l2_items.bodypart = 'rear;lear'")
          else if (subtype === 'RING') where.push("l2_items.bodypart = 'rfinger;lfinger'")
        }
      }

      // Grade filter only for grade-compatible tabs
      const gradeApplicable = ['weapons', 'armors', 'jewels'].includes(tab)
      if (gradeApplicable && grade && grade !== 'ALL') {
        where.push('l2_items.grade = ?')
        params.push(grade === 'NONE' ? 'NG' : grade)
      }
      if (q) {
        if (tab === 'weapons') {
          // Also match base weapons whose Special Ability name or SA itemId matches the query
          const ql = q.toLowerCase()
          const matchedBaseIds = []
          for (const [baseId, wSa] of saMap.entries()) {
            const hit = (wSa.specialAbilities || []).some(
              (s) =>
                String(s.saName || s.name || '').toLowerCase().includes(ql) ||
                (/^\d+$/.test(q) && Number(s.saItemId) === Number(q)),
            )
            if (hit) matchedBaseIds.push(baseId)
          }
          const baseSearch = buildSearchClause(q, 'l2_items.name', 'l2_items.id', params)
          if (matchedBaseIds.length > 0) {
            where.push(`(${baseSearch} OR l2_items.id IN (${matchedBaseIds.join(',')}))`)
          } else {
            where.push(baseSearch)
          }
        } else {
          where.push(buildSearchClause(q, 'l2_items.name', 'l2_items.id', params))
        }
      }

      const sortMap = {
        name: `l2_items.name ${dir}, l2_items.id ASC`,
        grade: `${GRADE_ORDER_SQL} ${dir}, l2_items.p_atk DESC, l2_items.p_def DESC, l2_items.m_def DESC, l2_items.name ASC`,
        weapon_type: `COALESCE(l2_items.weapon_type, '') ${dir}, l2_items.p_atk DESC`,
        armor_type: `COALESCE(l2_items.armor_type, '') ${dir}, l2_items.p_def DESC`,
        bodypart: `COALESCE(l2_items.bodypart, '') ${dir}, l2_items.p_def DESC`,
        p_atk: `COALESCE(l2_items.p_atk, 0) ${dir}, l2_items.m_atk DESC`,
        m_atk: `COALESCE(l2_items.m_atk, 0) ${dir}, l2_items.p_atk DESC`,
        p_def: `COALESCE(l2_items.p_def, 0) ${dir}, COALESCE(l2_items.s_def, 0) DESC`,
        m_def: `COALESCE(l2_items.m_def, 0) ${dir}, l2_items.name ASC`,
        crystal_count: `COALESCE(l2_items.crystal_count, 0) ${dir}, l2_items.name ASC`,
        weight: `COALESCE(l2_items.weight, 0) ${dir}, l2_items.name ASC`,
        price: `COALESCE(l2_items.price, 0) ${dir}, l2_items.name ASC`,
        etc_item_type: `COALESCE(l2_items.etc_item_type, '') ${dir}, l2_items.name ASC`,
      }
      const defaultOrder =
        tab === 'weapons'
          ? `${GRADE_ORDER_SQL} DESC, COALESCE(l2_items.p_atk, 0) DESC, COALESCE(l2_items.m_atk, 0) DESC, l2_items.id ASC`
          : tab === 'armors'
            ? `${GRADE_ORDER_SQL} DESC, CASE WHEN l2_items.grade IN ('S','A','B') AND l2_items.name LIKE 'Sealed %' THEN 0 ELSE 1 END ASC, COALESCE(l2_items.p_def, 0) DESC, COALESCE(l2_items.s_def, 0) DESC, l2_items.id ASC`
            : tab === 'jewels'
              ? `${GRADE_ORDER_SQL} DESC, CASE WHEN l2_items.grade IN ('S','A','B') AND l2_items.name LIKE 'Sealed %' THEN 0 ELSE 1 END ASC, COALESCE(l2_items.m_def, 0) DESC, l2_items.id ASC`
              : 'l2_items.name ASC, l2_items.id ASC'
      const orderBy = sortMap[sort] || defaultOrder
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
      const isEquipmentTab = tab === 'weapons' || tab === 'armors' || tab === 'jewels'
      const includeHero = urlObj.searchParams.get('hero') === '1'
      const includeInterlude = urlObj.searchParams.get('interlude') === '1'
      const eqClass = getEquipmentClassificationMap()

      let total = 0
      let rows = []
      const unsealedCounterpartByPrimary = new Map()

      if (isEquipmentTab) {
        // KAOS Equipment Classification & Sorting Standard (Sections 10, 11, 12):
        // Apply Hero/Interlude filters, Sealed/Unsealed logical grouping, and deterministic
        // Classic-before-Alternative + Shadow-at-end sorting BEFORE pagination!
        const allMatching = db
          .prepare(`
            SELECT l2_items.*,
              (SELECT COUNT(*) FROM l2_recipes r WHERE r.product_item_id = l2_items.id OR r.recipe_item_id = l2_items.id) AS recipe_count,
              (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = l2_items.id AND d.kind = 'Drop') AS drop_count,
              (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = l2_items.id AND d.kind = 'Spoil') AS spoil_count
            FROM l2_items
            ${clause}
          `)
          .all(...params)

        const exactNumericSearchId = /^\d+$/.test(q) ? Number(q) : null
        const rowById = new Map()
        for (const r of allMatching) rowById.set(Number(r.id), r)

        const filteredEq = []
        for (const r of allMatching) {
          const id = Number(r.id)
          const c = eqClass[String(id)] || { c: 1, alt: 0, hero: 0, il: 0, sh: 0, sl: 0, us: 0 }

          // Special filters Hero & Interlude: OFF by default unless toggled ON (or exact ID lookup)
          if (c.hero === 1 && !includeHero && exactNumericSearchId !== id) continue
          if (c.il === 1 && !includeInterlude && exactNumericSearchId !== id) continue

          // Sealed & Unsealed logical grouping (Armors & Jewels): keep ONE row prioritizing Sealed
          if ((tab === 'armors' || tab === 'jewels') && c.us === 1 && c.primaryId && c.primaryId !== id && exactNumericSearchId !== id) {
            if (rowById.has(c.primaryId)) {
              unsealedCounterpartByPrimary.set(c.primaryId, r)
              continue
            }
          }
          filteredEq.push(r)
        }

        const dirMult = dir === 'ASC' ? 1 : -1
        const getGradeRank = (g) => GRADE_RANK[String(g || 'NG').toUpperCase()] || 1
        const getPrimaryStat = (r) =>
          tab === 'weapons'
            ? Number(r.p_atk ?? 0)
            : tab === 'armors'
              ? Math.max(Number(r.p_def ?? 0), Number(r.s_def ?? 0))
              : Number(r.m_def ?? 0)

        filteredEq.sort((a, b) => {
          const ca = eqClass[String(a.id)] || { c: 1, alt: 0, hero: 0, il: 0, sh: 0, sl: 0, us: 0 }
          const cb = eqClass[String(b.id)] || { c: 1, alt: 0, hero: 0, il: 0, sh: 0, sl: 0, us: 0 }

          // Explicit user column sort
          if (sort) {
            if (sort === 'name') return String(a.name || '').localeCompare(String(b.name || '')) * dirMult || (a.id - b.id)
            if (sort === 'weapon_type') return String(a.weapon_type || '').localeCompare(String(b.weapon_type || '')) * dirMult || (Number(b.p_atk ?? 0) - Number(a.p_atk ?? 0))
            if (sort === 'armor_type') return String(a.armor_type || '').localeCompare(String(b.armor_type || '')) * dirMult || (Number(b.p_def ?? 0) - Number(a.p_def ?? 0))
            if (sort === 'bodypart') return String(a.bodypart || '').localeCompare(String(b.bodypart || '')) * dirMult || (Number(b.p_def ?? 0) - Number(a.p_def ?? 0))
            if (sort === 'p_atk') return (Number(a.p_atk ?? 0) - Number(b.p_atk ?? 0)) * dirMult || (Number(b.m_atk ?? 0) - Number(a.m_atk ?? 0))
            if (sort === 'm_atk') return (Number(a.m_atk ?? 0) - Number(b.m_atk ?? 0)) * dirMult || (Number(b.p_atk ?? 0) - Number(a.p_atk ?? 0))
            if (sort === 'p_def') return (Math.max(Number(a.p_def ?? 0), Number(a.s_def ?? 0)) - Math.max(Number(b.p_def ?? 0), Number(b.s_def ?? 0))) * dirMult
            if (sort === 'm_def') return (Number(a.m_def ?? 0) - Number(b.m_def ?? 0)) * dirMult
            if (sort === 'crystal_count') return (Number(a.crystal_count ?? 0) - Number(b.crystal_count ?? 0)) * dirMult
            if (sort === 'weight') return (Number(a.weight ?? 0) - Number(b.weight ?? 0)) * dirMult
            if (sort === 'price') return (Number(a.price ?? 0) - Number(b.price ?? 0)) * dirMult
            if (sort === 'grade') {
              if (ca.sh !== cb.sh) return ca.sh - cb.sh
              const gd = (getGradeRank(a.grade) - getGradeRank(b.grade)) * dirMult
              if (gd !== 0) return gd
              if (ca.alt !== cb.alt) return ca.alt - cb.alt
              return getPrimaryStat(b) - getPrimaryStat(a)
            }
          }

          // Mandatory default sort (Sections 11 & 12):
          // 1. All Shadow items strictly at the very end of the category
          if (ca.sh !== cb.sh) return ca.sh - cb.sh
          // 2. Grade S -> A -> B -> C -> D -> NG
          const gd = getGradeRank(b.grade) - getGradeRank(a.grade)
          if (gd !== 0) return gd
          // 3. Within each Grade: Classic equipment BEFORE Alternative variants
          if (ca.alt !== cb.alt) return ca.alt - cb.alt
          // 4. Primary stat DESC, secondary stat DESC, ID ASC
          const statDiff = getPrimaryStat(b) - getPrimaryStat(a)
          if (statDiff !== 0) return statDiff
          if (tab === 'weapons') {
            const mDiff = Number(b.m_atk ?? 0) - Number(a.m_atk ?? 0)
            if (mDiff !== 0) return mDiff
          }
          return Number(a.id) - Number(b.id)
        })

        total = filteredEq.length
        rows = filteredEq.slice(offset, offset + limit)
      } else {
        total = db.prepare(`SELECT COUNT(*) AS c FROM l2_items ${clause}`).get(...params).c
        rows = db
          .prepare(`
            SELECT l2_items.*,
              (SELECT COUNT(*) FROM l2_recipes r WHERE r.product_item_id = l2_items.id OR r.recipe_item_id = l2_items.id) AS recipe_count,
              (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = l2_items.id AND d.kind = 'Drop') AS drop_count,
              (SELECT COUNT(*) FROM l2_drops d WHERE d.item_id = l2_items.id AND d.kind = 'Spoil') AS spoil_count
            FROM l2_items
            ${clause}
            ORDER BY ${orderBy}
            LIMIT ? OFFSET ?
          `)
          .all(...params, limit, offset)
      }

      const usedStmt = tab === 'materials' || tab === 'others'
        ? db.prepare('SELECT COUNT(*) AS c FROM l2_recipes WHERE ingredients_json LIKE ?')
        : null

      const allTrades = getAllTrades(db)
      const tradeCountByItem = new Map()
      for (const tr of allTrades) {
        tradeCountByItem.set(tr.product.itemId, (tradeCountByItem.get(tr.product.itemId) || 0) + 1)
      }
      const l2ApiMeta = getL2ApiItemsMetaMap()
      const unsealMap = tab === 'armors' || tab === 'jewels' ? getUnsealCostMap(db) : null
      const skillNameStmt = tab === 'weapons' ? db.prepare('SELECT skill_id AS id, name FROM l2_skills WHERE skill_id = ? LIMIT 1') : null

      const items = rows.map((row) => {
        const id = Number(row.id)
        const meta = l2ApiMeta.get(id)
        const saRecord = tab === 'weapons' ? saMap.get(id) : null
        const seenSaNames = new Set()
        const saList = saRecord && Array.isArray(saRecord.specialAbilities)
          ? saRecord.specialAbilities
              .filter((s) => {
                const key = String(s.saName || s.name || '').trim().toLowerCase()
                if (!key || seenSaNames.has(key)) return false
                seenSaNames.add(key)
                return true
              })
              .slice(0, 3)
              .map((s) => ({
              color: String(s.color || 'blue').toLowerCase(),
              name: s.saName || s.name || 'SA',
              itemId: Number(s.saItemId || 0),
              effectPt: s.effectPt || s.effect || s.effectEn || '',
              effectEn: s.effectEn || s.effect || '',
              stage: s.soulCrystalStage ?? saRecord.stage ?? saRecord.saStage ?? null,
              crystalItemId: Number(s.crystalItemId || 0),
              crystalName: s.crystalName || `${s.color || 'Blue'} Soul Crystal`,
              gemstoneName: saRecord.gemstone?.name || null,
              gemstoneCount: saRecord.gemstone?.count ?? null,
              npcName: saRecord.npc || null,
              method: saRecord.method || null,
            }))
          : []
        let heroSkills = []
        if (tab === 'weapons' && meta?.itemSkill && /^Infinity /i.test(String(row.name || ''))) {
          const rawSkills = String(meta.itemSkill).split(';').map((s) => s.trim()).filter(Boolean)
          heroSkills = rawSkills.map((token) => {
            const [sidStr, lvlStr] = token.split('-')
            const sid = Number(sidStr)
            const lvl = Number(lvlStr || 1)
            const sk = Number.isFinite(sid) && skillNameStmt ? skillNameStmt.get(sid) : null
            return { skillId: sid, level: lvl, name: sk?.name || `Hero Skill #${sid}` }
          }).filter((x) => Number.isFinite(x.skillId) && x.skillId > 0)
        }
        const unsealInfo = unsealMap ? unsealMap.get(id) : null
        const cls = eqClass[String(id)] || { c: 1, alt: 0, hero: 0, il: 0, sh: 0, sl: 0, us: 0 }
        const isSealed = Boolean(cls.sl) || /^Sealed /i.test(String(row.name || ''))
        const pairedRow = unsealedCounterpartByPrimary.get(id) || null
        const pairedId = pairedRow ? Number(pairedRow.id) : (cls.pairId || null)

        // Merge Recipes & Acquisition counts across grouped Sealed + Unsealed pair without duplicating
        const baseRecipes = recipesByProduct.get(id) || []
        const pairedRecipes = pairedId ? (recipesByProduct.get(pairedId) || []) : []
        const mergedRecipes = [...baseRecipes]
        for (const pr of pairedRecipes) {
          if (!mergedRecipes.some((x) => x.recipeItemId === pr.recipeItemId)) mergedRecipes.push(pr)
        }
        mergedRecipes.sort((a, b) => (b.successRate !== a.successRate ? b.successRate - a.successRate : a.recipeItemId - b.recipeItemId))

        const totalDrops = Number(row.drop_count || 0) + Number(pairedRow?.drop_count || 0)
        const totalSpoils = Number(row.spoil_count || 0) + Number(pairedRow?.spoil_count || 0)
        const shopCount = shopItemsSet.has(id) || (pairedId ? shopItemsSet.has(pairedId) : false) ? 1 : 0
        const questCount = questItemsSet.has(id) || (pairedId ? questItemsSet.has(pairedId) : false) ? 1 : 0
        const tradeCount = (tradeCountByItem.get(id) || 0) + (pairedId ? (tradeCountByItem.get(pairedId) || 0) : 0)

        const isBossJewel = [6656, 6657, 6658, 6659, 6660, 6661, 6662, 8191].includes(id)
        const canWorkshop = mergedRecipes.length > 0
        const canSmartFarm =
          totalDrops > 0 ||
          totalSpoils > 0 ||
          mergedRecipes.some((rec) => rec.dropCount > 0 || rec.spoilCount > 0)

        return {
          ...row,
          drop_count: totalDrops,
          spoil_count: totalSpoils,
          grade: (row.grade || 'NG').toUpperCase(),
          shotsHint: tab === 'weapons' ? computeShotHint(row.grade, row.weapon_type) : null,
          shots: tab === 'weapons' && meta ? { soulshots: meta.soulshots, spiritshots: meta.spiritshots, mpConsume: meta.mpConsume } : null,
          heroSkills,
          isSealed,
          unsealCostAa: unsealInfo ? unsealInfo.costAa : (cls.unsealAa || null),
          unsealCounterpartId: unsealInfo ? unsealInfo.counterpartId : (pairedId || null),
          unsealedCounterpart: pairedRow
            ? {
                id: Number(pairedRow.id),
                name: pairedRow.name,
                p_def: pairedRow.p_def,
                m_def: pairedRow.m_def,
                s_def: pairedRow.s_def,
              }
            : null,
          classification: {
            isClassic: Boolean(cls.c),
            isAlternative: Boolean(cls.alt),
            isHero: Boolean(cls.hero),
            isInterludeExclusive: Boolean(cls.il),
            isShadow: Boolean(cls.sh),
            isSealed,
            isUnsealed: Boolean(cls.us),
            isBossJewel,
          },
          specialAbilities: saList,
          saStage: saRecord?.saStage ?? null,
          recipes: mergedRecipes,
          shopCount,
          questCount,
          usedInRecipesCount: usedStmt ? usedStmt.get(`%"itemId":${id},%`).c : 0,
          tradeCount,
          canWorkshop,
          workshopRecipeId: mergedRecipes[0]?.recipeItemId ?? null,
          canSmartFarm,
        }
      })

      sendJson(res, 200, { ok: true, tab, total, limit, offset, items })
      return true
    }

    // --- TRADES TAB ---
    if (tab === 'trades') {
      let list = getAllTrades(db)
      if (grade && grade !== 'ALL') {
        const targetG = grade === 'NONE' ? 'NG' : grade
        list = list.filter((t) => t.product.grade === targetG)
      }
      if (q) {
        const ql = q.toLowerCase()
        list = list.filter((t) => {
          const hay = [
            t.product.name,
            String(t.product.itemId),
            t.multisellLabel,
            t.location,
            ...t.npcs.map((n) => n.name),
            ...t.ingredients.map((i) => i.name),
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(ql)
        })
      }
      const mult = dir === 'ASC' ? 1 : -1
      const gradeRank = { S: 6, A: 5, B: 4, C: 3, D: 2, NG: 1 }
      list = [...list].sort((a, b) => {
        if (sort === 'name') return a.product.name.localeCompare(b.product.name) * mult
        if (sort === 'grade') return ((gradeRank[a.product.grade] || 0) - (gradeRank[b.product.grade] || 0)) * mult
        if (sort === 'cost') return (a.primaryCost - b.primaryCost) * mult
        if (sort === 'npc') return a.primaryNpcName.localeCompare(b.primaryNpcName) * mult
        return ((gradeRank[b.product.grade] || 0) - (gradeRank[a.product.grade] || 0)) || a.product.name.localeCompare(b.product.name)
      })
      const total = list.length
      sendJson(res, 200, { ok: true, tab, total, limit, offset, items: list.slice(offset, offset + limit) })
      return true
    }

    // --- BESTIARY & NPC TABS ---
    if (['monsters', 'raid-bosses', 'grand-bosses', 'npcs-all', 'npcs-trade', 'npcs-service'].includes(tab)) {
      const hasEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())
      const joinClause = hasEnriched ? 'LEFT JOIN l2_npc_enriched e ON e.npc_id = l2_npcs.id' : ''
      const extraCols = hasEnriched ? ', e.portrait_file, e.portrait_shared_from, e.race, e.hp_multiplier, e.ai_clan' : ''
      const where = []
      const params = []

      if (tab === 'monsters') where.push('l2_npcs.is_monster = 1 AND l2_npcs.is_raid_boss = 0')
      else if (tab === 'raid-bosses') where.push("l2_npcs.is_raid_boss = 1 AND l2_npcs.npc_type != 'GrandBoss'")
      else if (tab === 'grand-bosses') where.push("l2_npcs.npc_type = 'GrandBoss'")
      else if (tab === 'npcs-all') where.push('l2_npcs.is_monster = 0 AND l2_npcs.is_raid_boss = 0')
      else if (tab === 'npcs-trade') {
        where.push(`l2_npcs.is_monster = 0 AND l2_npcs.is_raid_boss = 0 AND (${TRADE_NPC_TYPES_SQL} OR EXISTS (SELECT 1 FROM l2_buylists b WHERE b.npc_id = l2_npcs.id))`)
      } else if (tab === 'npcs-service') {
        where.push(`l2_npcs.is_monster = 0 AND l2_npcs.is_raid_boss = 0 AND ${SERVICE_NPC_TYPES_SQL}`)
      }

      const isBossTab = tab === 'raid-bosses' || tab === 'grand-bosses'
      // For Raid/Grand Bosses with grade filter or drop-item search, filter via SQLite EXISTS on l2_drops
      if (isBossTab && grade && grade !== 'ALL') {
        const targetG = grade === 'NONE' ? 'NG' : grade
        where.push(`EXISTS (
          SELECT 1 FROM l2_drops d
          JOIN l2_items i ON i.id = d.item_id
          WHERE d.npc_id = l2_npcs.id AND d.kind = 'Drop' AND i.type IN ('weapon', 'armor') AND i.grade = ?
        )`)
        params.push(targetG)
      }

      if (q) {
        if (/^\d+$/.test(q)) {
          where.push('(l2_npcs.id = ? OR l2_npcs.name LIKE ?)')
          params.push(Number(q), `%${q}%`)
        } else {
          where.push('(l2_npcs.name LIKE ? OR COALESCE(l2_npcs.title, \'\') LIKE ? OR EXISTS (SELECT 1 FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.item_name LIKE ?))')
          params.push(`%${q}%`, `%${q}%`, `%${q}%`)
        }
      }

      const sortMap = {
        name: `l2_npcs.name ${dir}, l2_npcs.level DESC`,
        level: `l2_npcs.level ${dir}, l2_npcs.hp DESC, l2_npcs.id ASC`,
        hp: `COALESCE(l2_npcs.hp, 0) ${dir}, l2_npcs.level DESC`,
        mp: `COALESCE(l2_npcs.mp, 0) ${dir}, l2_npcs.level DESC`,
        exp: `COALESCE(l2_npcs.exp, 0) ${dir}, l2_npcs.level DESC`,
        p_atk: `COALESCE(l2_npcs.p_atk, 0) ${dir}, l2_npcs.level DESC`,
        p_def: `COALESCE(l2_npcs.p_def, 0) ${dir}, l2_npcs.level DESC`,
        npc_type: `COALESCE(l2_npcs.npc_type, '') ${dir}, l2_npcs.name ASC`,
      }
      const defaultOrder = isBossTab
        ? 'l2_npcs.level DESC, l2_npcs.hp DESC, l2_npcs.id ASC'
        : tab === 'monsters'
          ? 'l2_npcs.level ASC, l2_npcs.id ASC'
          : 'l2_npcs.name ASC, l2_npcs.id ASC'
      const orderBy = sortMap[sort] || defaultOrder
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''

      const total = db.prepare(`SELECT COUNT(*) AS c FROM l2_npcs ${joinClause} ${clause}`).get(...params).c
      const rows = db
        .prepare(`
          SELECT l2_npcs.*${extraCols},
            (SELECT COUNT(*) FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.kind = 'Drop') AS drop_count,
            (SELECT COUNT(*) FROM l2_drops d WHERE d.npc_id = l2_npcs.id AND d.kind = 'Spoil') AS spoil_count,
            (SELECT COUNT(*) FROM l2_spawns s WHERE s.npc_id = l2_npcs.id) AS spawn_count,
            (SELECT COALESCE(SUM(b.products_count), 0) FROM l2_buylists b WHERE b.npc_id = l2_npcs.id) AS shop_items_count
          FROM l2_npcs
          ${joinClause}
          ${clause}
          ORDER BY ${orderBy}
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset)

      const spawnSampleStmt = db.prepare('SELECT x, y, z, respawn_delay FROM l2_spawns WHERE npc_id = ? LIMIT 1')
      const topLootStmt = db.prepare(`
        SELECT d.item_id, d.item_name, d.kind, d.chance_pct, i.icon_name, i.grade, i.type
        FROM l2_drops d
        LEFT JOIN l2_items i ON i.id = d.item_id
        WHERE d.npc_id = ? AND d.kind = ?
        ORDER BY d.chance_pct DESC
        LIMIT 4
      `)
      const allTrades = getAllTrades(db)
      const tradesCountByNpc = new Map()
      for (const tr of allTrades) {
        for (const n of tr.npcs) {
          tradesCountByNpc.set(n.id, (tradesCountByNpc.get(n.id) || 0) + 1)
        }
      }
      const questCountStmt = db.prepare('SELECT COUNT(*) AS c FROM l2_quests WHERE start_npcs_json LIKE ? OR talk_npcs_json LIKE ?')

      const items = rows.map((row) => {
        const id = Number(row.id)
        const sp = spawnSampleStmt.get(id)
        const base = {
          ...row,
          sampleCoords: sp ? { x: sp.x, y: sp.y, z: sp.z, respawnDelay: sp.respawn_delay } : null,
          roleLabel: NPC_ROLE_LABELS[row.npc_type] || row.npc_type || 'NPC',
        }
        if (isBossTab) {
          const bDrop = bossDropsMap.get(id)
          return {
            ...base,
            wholeEquipment: bDrop ? bDrop.wholeEquipment : [],
            equipmentGrades: bDrop ? bDrop.equipmentGrades : [],
            materialsAndRecipesCount: bDrop ? bDrop.materialsAndRecipes.length : 0,
            otherDropsCount: bDrop ? bDrop.otherDrops.length : 0,
            soulCrystal: BOSS_SOUL_CRYSTAL_C6[id] || null,
            bossMeta: BOSS_META_C6[id] || null,
          }
        }
        if (tab === 'monsters') {
          return {
            ...base,
            topDrops: topLootStmt.all(id, 'Drop'),
            topSpoils: topLootStmt.all(id, 'Spoil'),
          }
        }
        // NPCs tabs
        const qLike = `%${id}%`
        return {
          ...base,
          tradesCount: tradesCountByNpc.get(id) || 0,
          questsCount: questCountStmt.get(qLike, qLike).c,
        }
      })

      sendJson(res, 200, { ok: true, tab, total, limit, offset, items })
      return true
    }

    sendJson(res, 400, { ok: false, error: `Aba de enciclopédia inválida: ${tab}` })
    return true
  }

  // 2b. /api/v1/interlude/encyclopedia/recipe/:recipeItemId (Full contextual Recipe popup)
  const recipeMatch = sub.match(/^\/encyclopedia\/recipe\/(\d+)$/)
  if (recipeMatch) {
    const rid = Number(recipeMatch[1])
    const r = db
      .prepare(`
        SELECT r.*,
               ri.icon_file AS rec_item_icon, ri.icon_name AS rec_item_icon_name,
               pi.icon_name AS prod_icon_name, pi.grade AS prod_grade
        FROM l2_recipes r
        LEFT JOIN l2_items ri ON ri.id = r.recipe_item_id
        LEFT JOIN l2_items pi ON pi.id = r.product_item_id
        WHERE r.recipe_item_id = ? OR r.id = ?
        LIMIT 1
      `)
      .get(rid, rid)
    if (!r) {
      sendJson(res, 404, { ok: false, error: `Recipe #${rid} não encontrado na base Interlude C6.` })
      return true
    }
    const recipeItemId = Number(r.recipe_item_id)
    const productItemId = Number(r.product_item_id)
    const ingMetaStmt = db.prepare('SELECT icon_name, grade FROM l2_items WHERE id = ?')
    const ingredients = JSON.parse(r.ingredients_json || '[]').map((ing) => {
      const m = ingMetaStmt.get(Number(ing.itemId))
      return {
        itemId: Number(ing.itemId),
        name: ing.name || `Item #${ing.itemId}`,
        count: Number(ing.count || 1),
        iconName: m?.icon_name || null,
        grade: (m?.grade || 'NG').toUpperCase(),
      }
    })
    const droppedBy = db
      .prepare(`
        SELECT d.npc_id AS npcId, d.npc_name AS npcName, d.min_count AS minCount, d.max_count AS maxCount,
               d.chance_pct AS chancePct, n.level, COALESCE(n.is_raid_boss, 0) AS isRaidBoss
        FROM l2_drops d
        LEFT JOIN l2_npcs n ON n.id = d.npc_id
        WHERE d.item_id = ? AND d.kind = 'Drop'
        ORDER BY COALESCE(n.is_raid_boss, 0) DESC, d.chance_pct DESC
        LIMIT 30
      `)
      .all(recipeItemId)
      .map((x) => ({ ...x, isRaidBoss: Boolean(x.isRaidBoss) }))

    const spoiledBy = db
      .prepare(`
        SELECT d.npc_id AS npcId, d.npc_name AS npcName, d.min_count AS minCount, d.max_count AS maxCount,
               d.chance_pct AS chancePct, n.level, COALESCE(n.is_raid_boss, 0) AS isRaidBoss
        FROM l2_drops d
        LEFT JOIN l2_npcs n ON n.id = d.npc_id
        WHERE d.item_id = ? AND d.kind = 'Spoil'
        ORDER BY d.chance_pct DESC
        LIMIT 30
      `)
      .all(recipeItemId)
      .map((x) => ({ ...x, isRaidBoss: Boolean(x.isRaidBoss) }))

    const soldByNpcs = db
      .prepare(`
        SELECT DISTINCT b.npc_id AS npcId, n.name, n.title
        FROM l2_buylists b
        JOIN l2_npcs n ON n.id = b.npc_id
        WHERE b.products_json LIKE ?
        LIMIT 15
      `)
      .all(`%${recipeItemId}%`)

    const trades = getAllTrades(db)
      .filter((t) => t.product.itemId === recipeItemId)
      .slice(0, 10)
      .map((t) => ({
        multisellId: t.multisellId,
        label: t.multisellLabel,
        location: t.location,
        primaryNpcName: t.primaryNpcName,
      }))

    const rec = typeof getReconciledQuests === 'function' ? getReconciledQuests() : null
    const quests = rec
      ? rec.quests
          .filter((qItem) =>
            (qItem.rewards || []).some((rw) => Number(rw.itemId) === recipeItemId) ||
            String(qItem.summaryPt || '').toLowerCase().includes(String(r.recipe_item_name || '').toLowerCase()),
          )
          .slice(0, 10)
          .map((qItem) => ({ id: qItem.gameQuestId, slug: qItem.slug, name: qItem.nameEn, level: qItem.minLevel }))
      : []

    const prodDropCount = db.prepare("SELECT COUNT(*) AS c FROM l2_drops WHERE item_id = ? AND kind = 'Drop'").get(productItemId).c
    const prodSpoilCount = db.prepare("SELECT COUNT(*) AS c FROM l2_drops WHERE item_id = ? AND kind = 'Spoil'").get(productItemId).c
    const prodShopCount = getShopItemsSet(db).has(productItemId) ? 1 : 0
    const prodTradeCount = getAllTrades(db).filter((t) => t.product.itemId === productItemId).length

    const iconRaw = r.rec_item_icon || r.icon_file || (r.rec_item_icon_name ? `${r.rec_item_icon_name}.png` : 'etc_recipe_blue_i00.png')
    const iconClean = String(iconRaw).replace(/^icon\./i, '')

    sendJson(res, 200, {
      ok: true,
      recipe: {
        id: Number(r.id),
        recipeItemId,
        recipeName: r.recipe_item_name,
        iconFile: iconClean.endsWith('.png') ? iconClean : `${iconClean}.png`,
        productItemId,
        productName: r.product_name,
        productGrade: (r.product_grade || r.prod_grade || 'NG').toUpperCase(),
        productIconName: r.prod_icon_name || null,
        productCount: Number(r.product_count || 1),
        successRate: Number(r.success_rate || 100),
        craftLevel: Number(r.craft_level || 1),
        mpConsume: Number(r.mp_consume || 0),
        isDwarven: Boolean(r.is_dwarven),
      },
      ingredients,
      acquisition: { droppedBy, spoiledBy, quests, soldByNpcs, trades },
      productAcquisition: {
        dropCount: prodDropCount,
        spoilCount: prodSpoilCount,
        shopCount: prodShopCount,
        tradeCount: prodTradeCount,
      },
    })
    return true
  }

  // 3. /api/v1/interlude/encyclopedia/entity/:kind/:id (Bidirectional full detail)
  const entityMatch = sub.match(/^\/encyclopedia\/entity\/(item|npc)\/([^/]+)$/)
  if (entityMatch) {
    const kind = entityMatch[1]
    const rawKey = decodeURIComponent(entityMatch[2]).trim()

    if (kind === 'item') {
      let item = null
      if (/^\d+$/.test(rawKey)) item = db.prepare('SELECT * FROM l2_items WHERE id = ?').get(Number(rawKey))
      if (!item) item = db.prepare('SELECT * FROM l2_items WHERE slug = ? OR LOWER(name) = LOWER(?)').get(rawKey, rawKey)
      if (!item) {
        sendJson(res, 404, { ok: false, error: `Item "${rawKey}" não encontrado.` })
        return true
      }
      const id = Number(item.id)
      const droppedBy = db
        .prepare(`
          SELECT d.npc_id, d.npc_name, d.min_count, d.max_count, d.chance_pct,
                 n.level, n.npc_type, n.is_raid_boss, n.aggro,
                 (SELECT s.x FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_x,
                 (SELECT s.y FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_y,
                 (SELECT s.z FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_z,
                 (SELECT COUNT(*) FROM l2_spawns s WHERE s.npc_id = d.npc_id) AS spawn_count
          FROM l2_drops d
          LEFT JOIN l2_npcs n ON n.id = d.npc_id
          WHERE d.item_id = ? AND d.kind = 'Drop'
          ORDER BY d.chance_pct DESC, COALESCE(n.level, 0) ASC
          LIMIT 120
        `)
        .all(id)
      const spoiledBy = db
        .prepare(`
          SELECT d.npc_id, d.npc_name, d.min_count, d.max_count, d.chance_pct,
                 n.level, n.npc_type, n.is_raid_boss, n.aggro,
                 (SELECT s.x FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_x,
                 (SELECT s.y FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_y,
                 (SELECT s.z FROM l2_spawns s WHERE s.npc_id = d.npc_id LIMIT 1) AS spawn_z,
                 (SELECT COUNT(*) FROM l2_spawns s WHERE s.npc_id = d.npc_id) AS spawn_count
          FROM l2_drops d
          LEFT JOIN l2_npcs n ON n.id = d.npc_id
          WHERE d.item_id = ? AND d.kind = 'Spoil'
          ORDER BY d.chance_pct DESC, COALESCE(n.level, 0) ASC
          LIMIT 120
        `)
        .all(id)
      const ingIconStmt = db.prepare('SELECT icon_name, grade FROM l2_items WHERE id = ?')
      const recipes = db
        .prepare('SELECT * FROM l2_recipes WHERE product_item_id = ? OR recipe_item_id = ?')
        .all(id, id)
        .map((r) => ({
          ...r,
          ingredients: JSON.parse(r.ingredients_json || '[]').map((ing) => {
            const meta = ingIconStmt.get(Number(ing.itemId))
            return { ...ing, iconName: meta?.icon_name ?? null, grade: meta?.grade ?? 'NG' }
          }),
        }))
      const usedInRecipes = db
        .prepare('SELECT id, recipe_item_id, recipe_item_name, product_item_id, product_name, product_grade, success_rate, ingredients_json FROM l2_recipes WHERE ingredients_json LIKE ? LIMIT 40')
        .all(`%"itemId":${id},%`)
        .filter((r) => Number(r.recipe_item_id) !== id)
        .map((r) => {
          const ings = JSON.parse(r.ingredients_json || '[]')
          const found = ings.find((i) => Number(i.itemId) === id)
          return {
            id: r.id,
            recipeItemId: r.recipe_item_id,
            productItemId: r.product_item_id,
            productName: r.product_name,
            productGrade: r.product_grade,
            successRate: r.success_rate,
            quantity: found ? Number(found.count) : 1,
          }
        })
      const soldByNpcs = db
        .prepare(`
          SELECT DISTINCT b.npc_id, n.name, n.title, n.npc_type
          FROM l2_buylists b
          JOIN l2_npcs n ON n.id = b.npc_id
          WHERE b.products_json LIKE ?
          LIMIT 25
        `)
        .all(`%${id}%`)
      const exchangedInTrades = getAllTrades(db)
        .filter((t) => t.product.itemId === id || t.ingredients.some((g) => g.itemId === id))
        .slice(0, 20)
      const { byBase, variantToBase } = getWeaponSaData()
      const variantMatch = variantToBase.get(id) || null
      const weaponSa = byBase.get(id) || variantMatch?.baseWeapon || null
      const armorSet = getArmorSetByPieceMap().get(id) || null

      sendJson(res, 200, {
        ok: true,
        kind: 'item',
        item: { ...item, grade: (item.grade || 'NG').toUpperCase(), shotsHint: item.type === 'weapon' ? computeShotHint(item.grade, item.weapon_type) : null },
        droppedBy,
        spoiledBy,
        recipes,
        usedInRecipes,
        soldByNpcs,
        exchangedInTrades,
        weaponSa,
        activeSaVariant: variantMatch?.sa || null,
        armorSet,
      })
      return true
    }

    if (kind === 'npc') {
      let npc = null
      if (/^\d+$/.test(rawKey)) npc = db.prepare('SELECT * FROM l2_npcs WHERE id = ?').get(Number(rawKey))
      if (!npc) npc = db.prepare('SELECT * FROM l2_npcs WHERE slug = ? OR LOWER(name) = LOWER(?)').get(rawKey, rawKey)
      if (!npc) {
        sendJson(res, 404, { ok: false, error: `NPC/Criatura "${rawKey}" não encontrado.` })
        return true
      }
      const id = Number(npc.id)
      const hasEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())
      const enr = hasEnriched ? db.prepare('SELECT * FROM l2_npc_enriched WHERE npc_id = ?').get(id) : null
      const spawns = db.prepare('SELECT x, y, z, respawn_delay FROM l2_spawns WHERE npc_id = ? LIMIT 80').all(id)
      const allDrops = db
        .prepare(`
          SELECT d.item_id, d.item_name, d.min_count, d.max_count, d.chance_pct, d.kind,
                 i.icon_name, i.type AS item_type, i.grade AS item_grade, i.etc_item_type
          FROM l2_drops d
          LEFT JOIN l2_items i ON i.id = d.item_id
          WHERE d.npc_id = ?
          ORDER BY d.kind ASC,
                   CASE i.grade WHEN 'S' THEN 6 WHEN 'A' THEN 5 WHEN 'B' THEN 4 WHEN 'C' THEN 3 WHEN 'D' THEN 2 ELSE 1 END DESC,
                   d.chance_pct DESC
        `)
        .all(id)

      const wholeEquipment = []
      const materialsAndRecipes = []
      const otherDrops = []
      const spoils = []
      for (const d of allDrops) {
        if (d.kind === 'Spoil') {
          spoils.push(d)
        } else if (d.item_type === 'weapon' || d.item_type === 'armor') {
          wholeEquipment.push(d)
        } else if (d.etc_item_type === 'recipe' || d.etc_item_type === 'material' || /^recipe:/i.test(d.item_name || '')) {
          materialsAndRecipes.push(d)
        } else {
          otherDrops.push(d)
        }
      }

      // Buylists (shops) for NPCs
      const buylistRows = db.prepare('SELECT products_json FROM l2_buylists WHERE npc_id = ?').all(id)
      const itemMetaStmt = db.prepare('SELECT id, name, type, grade, price, icon_name FROM l2_items WHERE id = ?')
      const shopItemIds = new Set()
      for (const br of buylistRows) {
        try {
          const parsed = JSON.parse(br.products_json || '[]')
          for (const p of parsed) {
            const iid = Number(typeof p === 'object' ? (p.itemId ?? p.id) : p)
            if (Number.isFinite(iid) && iid > 0) shopItemIds.add(iid)
          }
        } catch {
          // ignore
        }
      }
      const buylistItems = [...shopItemIds]
        .slice(0, 80)
        .map((iid) => itemMetaStmt.get(iid))
        .filter(Boolean)

      const trades = getAllTrades(db)
        .filter((t) => t.npcs.some((n) => n.id === id))
        .slice(0, 60)

      const rec = typeof getReconciledQuests === 'function' ? getReconciledQuests() : null
      const relatedQuests = rec
        ? rec.quests
            .filter(
              (qItem) =>
                Number(qItem.startNpc?.id) === id ||
                (qItem.npcs || []).some((n) => Number(n.id) === id) ||
                (qItem.monsters || []).some((m) => Number(m.id) === id),
            )
            .slice(0, 20)
            .map((qItem) => ({ id: qItem.gameQuestId, slug: qItem.slug, name: qItem.nameEn, level: qItem.minLevel }))
        : []

      sendJson(res, 200, {
        ok: true,
        kind: 'npc',
        npc: {
          ...npc,
          roleLabel: NPC_ROLE_LABELS[npc.npc_type] || npc.npc_type || 'NPC',
          portraitFile: enr?.portrait_file || null,
          race: enr?.race || null,
          hpMultiplier: enr?.hp_multiplier || null,
          aiClan: enr?.ai_clan || null,
          baseStats: enr
            ? {
                str: enr.str,
                int: enr.int_stat,
                dex: enr.dex,
                wit: enr.wit,
                con: enr.con,
                men: enr.men,
              }
            : null,
          resistances: enr ? JSON.parse(enr.resistances_json || '[]') : [],
          vulnerabilities: enr ? JSON.parse(enr.vulnerabilities_json || '[]') : [],
          skills: enr ? JSON.parse(enr.skills_json || '[]').slice(0, 20) : [],
        },
        spawns,
        wholeEquipment,
        materialsAndRecipes,
        otherDrops,
        spoils,
        buylistItems,
        trades,
        relatedQuests,
        soulCrystal: BOSS_SOUL_CRYSTAL_C6[id] || null,
        bossMeta: BOSS_META_C6[id] || null,
      })
      return true
    }
  }

  return false
}
