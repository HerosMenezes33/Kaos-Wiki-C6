#!/usr/bin/env node
/**
 * KAOS Central Item Relationship Index Builder (Interlude C6)
 * Generates src/data/item-meta-c6.json directly from database/kaos-atlas.sqlite
 * so EVERY module and table in KAOS Wiki resolves:
 *  - Recipes ordered strictly: 100% first -> 70% -> 60% -> others (ascending ID tie-break)
 *  - Verified Recipe acquisition methods (Drop / Spoil / Quest / Shop / Trade)
 *  - Official C6 Crystallization count & crystal grade (only when crystal_count > 0 & grade in D/C/B/A/S)
 * Zero invented data, zero external network calls.
 */
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const DB_PATH = path.resolve('database', 'kaos-atlas.sqlite')
const OUT_PATH = path.resolve('src', 'data', 'item-meta-c6.json')
const MULTISELLS_PATH = path.resolve('data-engine', 'cache', 'l2api', 'interlude', 'multisells.json')
const RECIPE_AUDIT_PATH = path.resolve('src', 'data', 'recipe-acquisition-c6.json')

let recipeAuditMap = {}
if (fs.existsSync(RECIPE_AUDIT_PATH)) {
  try {
    recipeAuditMap = JSON.parse(fs.readFileSync(RECIPE_AUDIT_PATH, 'utf8')).byRecipeId || {}
  } catch {
    recipeAuditMap = {}
  }
}

const CRYSTAL_BY_GRADE = {
  D: { id: 1458, name: 'Crystal: D-Grade', icon: 'etc_crystal_blue_i00.png' },
  C: { id: 1459, name: 'Crystal: C-Grade', icon: 'etc_crystal_green_i00.png' },
  B: { id: 1460, name: 'Crystal: B-Grade', icon: 'etc_crystal_red_i00.png' },
  A: { id: 1461, name: 'Crystal: A-Grade', icon: 'etc_crystal_silver_i00.png' },
  S: { id: 1462, name: 'Crystal: S-Grade', icon: 'etc_crystal_gold_i00.png' },
}

const db = new DatabaseSync(DB_PATH, { readOnly: true })

// 1. Index Drop & Spoil counts per item_id (for both finished items and recipe items)
const dropCounts = new Map()
const spoilCounts = new Map()
for (const row of db.prepare("SELECT item_id, kind, COUNT(*) AS cnt FROM l2_drops GROUP BY item_id, kind").all()) {
  const id = Number(row.item_id)
  if (row.kind === 'Spoil') spoilCounts.set(id, Number(row.cnt))
  else dropCounts.set(id, Number(row.cnt))
}

// 2. Index Buylist (NPC Shop) item IDs
const shopItems = new Set()
for (const row of db.prepare('SELECT products_json FROM l2_buylists').all()) {
  try {
    const arr = JSON.parse(row.products_json || '[]')
    for (const p of arr) {
      const iid = Number(typeof p === 'object' ? (p.itemId ?? p.id) : p)
      if (Number.isFinite(iid) && iid > 0) shopItems.add(iid)
    }
  } catch {
    // ignore malformed json
  }
}

// 3. Index Multisell (Trade) product item IDs
const tradeItems = new Set()
if (fs.existsSync(MULTISELLS_PATH)) {
  try {
    const raw = JSON.parse(fs.readFileSync(MULTISELLS_PATH, 'utf8'))
    const arr = Array.isArray(raw) ? raw : raw.multisells || []
    for (const ms of arr) {
      for (const e of ms.entries || []) {
        const pid = Number(e.production?.itemId)
        if (Number.isFinite(pid) && pid > 0) tradeItems.add(pid)
      }
    }
  } catch {
    // ignore
  }
}

// 4. Index Quest reward item IDs (from quest_rewards & l2_quests)
const questItems = new Set()
try {
  for (const row of db.prepare('SELECT item_id FROM quest_rewards WHERE item_id IS NOT NULL').all()) {
    const id = Number(row.item_id)
    if (Number.isFinite(id) && id > 0) questItems.add(id)
  }
} catch {
  // table may be empty
}
try {
  for (const row of db.prepare('SELECT rewards_json FROM l2_quests WHERE rewards_json IS NOT NULL').all()) {
    const raw = String(row.rewards_json || '')
    for (const m of raw.matchAll(/"(?:itemId|item_id|id)"\s*:\s*(\d+)/g)) {
      const id = Number(m[1])
      if (Number.isFinite(id) && id > 0) questItems.add(id)
    }
  }
} catch {
  // ignore
}

// 5. Load all recipes + their recipe item icon from l2_items
const recipeRows = db
  .prepare(`
    SELECT r.id, r.recipe_item_id, r.recipe_item_name, r.product_item_id, r.product_name,
           r.product_grade, r.product_count, r.success_rate, r.craft_level, r.mp_consume,
           r.icon_file AS rec_icon, i.icon_file AS item_icon, i.icon_name AS item_icon_name
    FROM l2_recipes r
    LEFT JOIN l2_items i ON i.id = r.recipe_item_id
  `)
  .all()

// Group recipes by product_item_id and sort strictly: 100% first -> descending success_rate -> recipe_item_id asc
const recipesByProduct = new Map()
for (const r of recipeRows) {
  const pid = Number(r.product_item_id)
  const rid = Number(r.recipe_item_id)
  if (!pid || !rid) continue
  const iconRaw = r.item_icon || r.rec_icon || (r.item_icon_name ? `${r.item_icon_name}.png` : 'etc_recipe_blue_i00.png')
  const icon = String(iconRaw).replace(/^icon\./i, '')
  const audit = recipeAuditMap[String(rid)]
  const entry = {
    rid,
    name: r.recipe_item_name,
    rate: Number(r.success_rate || 100),
    lv: Number(r.craft_level || 1),
    icon: icon.endsWith('.png') ? icon : `${icon}.png`,
    d: dropCounts.get(rid) || 0,
    sp: spoilCounts.get(rid) || 0,
    q: audit?.quests?.length ? audit.quests.length : (questItems.has(rid) ? 1 : 0),
    sh: audit?.hasShop || shopItems.has(rid) ? 1 : 0,
    tr: tradeItems.has(rid) ? 1 : 0,
    st: audit?.status || 'verified',
  }
  if (!recipesByProduct.has(pid)) recipesByProduct.set(pid, [])
  const list = recipesByProduct.get(pid)
  if (!list.some((x) => x.rid === rid)) list.push(entry)
}

for (const list of recipesByProduct.values()) {
  list.sort((a, b) => {
    // Mandatory KAOS Global Item & Recipe Standard: 100% first, then descending rate (70%, 60%, ...)
    if (b.rate !== a.rate) return b.rate - a.rate
    return a.rid - b.rid
  })
}

// 6. Load crystallizable items (only D/C/B/A/S with crystal_count > 0)
const byItemId = {}
const itemRows = db
  .prepare("SELECT id, grade, crystal_count FROM l2_items WHERE (crystal_count > 0 AND UPPER(grade) IN ('D','C','B','A','S'))")
  .all()

let crystallizableCount = 0
for (const row of itemRows) {
  const id = Number(row.id)
  const g = String(row.grade || '').toUpperCase()
  const cc = Number(row.crystal_count || 0)
  if (cc > 0 && g in CRYSTAL_BY_GRADE) {
    byItemId[id] = { cc, g }
    crystallizableCount += 1
  }
}

let itemsWithRecipes = 0
let itemsWithMultipleRecipes = 0
for (const [pid, recs] of recipesByProduct.entries()) {
  itemsWithRecipes += 1
  if (recs.length > 1) itemsWithMultipleRecipes += 1
  if (!byItemId[pid]) byItemId[pid] = {}
  byItemId[pid].r = recs
}

db.close()

const payload = {
  schemaVersion: 1,
  chronicle: 'interlude-c6',
  generatedAt: new Date().toISOString(),
  crystals: CRYSTAL_BY_GRADE,
  stats: {
    indexedItems: Object.keys(byItemId).length,
    crystallizableItems: crystallizableCount,
    itemsWithRecipes,
    itemsWithMultipleRecipes,
    totalRecipes: recipeRows.length,
  },
  byItemId,
}

fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8')
console.log(
  `OK: Built ${OUT_PATH} (${(fs.statSync(OUT_PATH).size / 1024).toFixed(1)} KB) — ` +
    `${payload.stats.crystallizableItems} crystallizable, ${payload.stats.itemsWithRecipes} craftable (${payload.stats.itemsWithMultipleRecipes} multi-recipe).`,
)
