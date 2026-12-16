import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { CachedHttpClient } from './extractors/http-cache.mjs'
import { normalizePlatformData } from './normalizers/platform-normalizer.mjs'
import { parseL2ServeraLocationPost } from './parsers/l2-servera-locations.mjs'
import { parseL2ServeraQuestPost } from './parsers/l2-servera-quests.mjs'
import { parseL2ServeraSkillClassPost } from './parsers/l2-servera-skills.mjs'
import { SOURCES } from './sources/registry.mjs'
import { validatePlatformData } from './validators/integrity-validator.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PUBLIC_DIR = path.join(ROOT, 'public')
const ATLAS_JSON_PATH = path.join(ROOT, 'src', 'data', 'atlas.json')
const PLATFORM_JSON_PATH = path.join(ROOT, 'src', 'data', 'platform.json')
const SCHEMA_SQL_PATH = path.join(ROOT, 'database', 'schemas', '001_initial_schema.sql')
const SQLITE_DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const SNAPSHOT_PATH = path.join(ROOT, 'database', 'snapshots', 'platform-snapshot.json')
const CACHE_DIR = path.join(ROOT, 'data-engine', '.cache')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')

async function fetchWpCategoryPosts(httpClient, categoryId) {
  const baseUrl = SOURCES['l2-servera'].baseUrl
  const fields = 'id,slug,title,link,date,modified,categories,content'
  const firstUrl = `${baseUrl}posts?categories=${categoryId}&per_page=100&page=1&_fields=${fields}`
  const first = await httpClient.fetchJson(firstUrl)
  const totalPages = Math.max(1, Number(first.headers['x-wp-totalpages'] ?? 1))
  const allPosts = [...first.data]

  for (let page = 2; page <= totalPages; page += 1) {
    const url = `${baseUrl}posts?categories=${categoryId}&per_page=100&page=${page}&_fields=${fields}`
    const res = await httpClient.fetchJson(url)
    allPosts.push(...res.data)
  }

  return { posts: allPosts, fetchedAt: first.fetchedAt, totalPages }
}

function writeSqliteDatabase(data, report, runMeta) {
  fs.mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true })

  const db = new DatabaseSync(SQLITE_DB_PATH)
  db.exec('PRAGMA busy_timeout = 5000;')
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8')
  db.exec(schemaSql)
  db.exec('PRAGMA foreign_keys = OFF;')
  db.exec('BEGIN')
  // Limpa apenas as tabelas gerenciadas por engine:build, preservando tabelas l2_* da integração L2API
  for (const tbl of [
    'quest_rewards', 'quest_objectives', 'quest_requirements', 'quest_steps', 'quests',
    'recipe_ingredients', 'recipes', 'monster_spawns', 'monster_spoils', 'monster_drops', 'monsters',
    'npc_locations', 'npcs', 'skills', 'classes', 'equipment', 'items', 'assets', 'locations', 'maps',
    'regions', 'import_history', 'sources',
  ]) {
    const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tbl)
    if (exists) db.exec(`DELETE FROM "${tbl}"`)
  }
  db.exec('PRAGMA foreign_keys = ON;')

  const insertSource = db.prepare(`
    INSERT INTO sources (id, name, base_url, role, license_policy, runtime_dependency, robots_checked_at, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const src of Object.values(SOURCES)) {
    insertSource.run(src.id, src.name, src.baseUrl, src.role, src.licensePolicy, src.runtimeDependency, src.robotsCheckedAt, src.notes)
  }

  const insertMap = db.prepare(`
    INSERT INTO maps (id, slug, name_en, name_pt, asset_path, width_px, height_px, world_min_x, world_max_x, world_min_y, world_max_y, chronicle, source_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const m of data.maps) {
    insertMap.run(m.id, m.slug, m.nameEn, m.namePt, m.assetPath, m.widthPx, m.heightPx, m.worldMinX, m.worldMaxX, m.worldMinY, m.worldMaxY, m.chronicle, m.sourceId)
  }

  const insertLocation = db.prepare(`
    INSERT INTO locations (id, slug, name_en, name_pt, region_id, location_type, map_x, map_y, coordinate_precision, chronicle, source_id, source_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const l of data.locations) {
    insertLocation.run(l.id, l.slug, l.nameEn, l.namePt, l.regionId, l.locationType, l.mapX, l.mapY, l.coordinatePrecision, l.chronicle, l.sourceId, l.sourceUrl)
  }

  const insertAsset = db.prepare(`
    INSERT INTO assets (id, category, file_path, sha256, size_bytes, mime_type, source_id, license_status, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const a of data.assets) {
    insertAsset.run(a.id, a.category, a.filePath, a.sha256, a.sizeBytes, a.mimeType, a.sourceId, a.licenseStatus, a.verifiedAt)
  }

  const insertNpc = db.prepare(`
    INSERT INTO npcs (id, game_id, slug, name_en, name_pt, role, location_id, chronicle, source_id, source_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertNpcLoc = db.prepare(`
    INSERT OR IGNORE INTO npc_locations (npc_id, location_id, map_x, map_y, coordinate_precision)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const n of data.npcs) {
    insertNpc.run(n.id, n.gameId, n.slug, n.nameEn, n.namePt, n.role, n.locationId, n.chronicle, n.sourceId, n.sourceUrl)
    if (n.locationId) insertNpcLoc.run(n.id, n.locationId, null, null, 'unknown')
  }

  const insertMonster = db.prepare(`
    INSERT INTO monsters (id, game_id, slug, name_en, name_pt, level, behavior, gender, exp, sp, hp, p_atk, m_atk, run_speed, attack_range, image_asset_id, spawn_asset_id, chronicle, source_id, source_checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const m of data.monsters) {
    insertMonster.run(m.id, m.gameId, m.slug, m.nameEn, m.namePt, m.level, m.behavior, m.gender, m.exp, m.sp, m.hp, m.pAtk, m.mAtk, m.runSpeed, m.attackRange, m.imageAssetId, m.spawnAssetId, m.chronicle, m.sourceId, m.sourceCheckedAt)
  }

  const insertItem = db.prepare(`
    INSERT INTO items (id, game_id, slug, name_en, name_pt, item_type, grade, icon_asset_id, chronicle, source_id, source_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const i of data.items) {
    insertItem.run(i.id, i.gameId, i.slug, i.nameEn, i.namePt, i.itemType, i.grade, i.iconAssetId, i.chronicle, i.sourceId, i.sourceUrl)
  }

  const insertRecipe = db.prepare(`
    INSERT INTO recipes (id, slug, name_en, name_pt, grade, category, method, recipe_chance, monster_id, item_id, icon_asset_id, chronicle, source_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const r of data.recipes) {
    insertRecipe.run(r.id, r.slug, r.nameEn, r.namePt, r.grade, r.category, r.method, r.recipeChance, r.monsterId, r.itemId, r.iconAssetId, r.chronicle, r.sourceId)
  }

  const insertIngredient = db.prepare(`
    INSERT INTO recipe_ingredients (recipe_id, ingredient_item_id, quantity, source_id)
    VALUES (?, ?, ?, ?)
  `)
  for (const ing of data.recipeIngredients) {
    insertIngredient.run(ing.recipeId, ing.ingredientItemId, ing.quantity, ing.sourceId)
  }

  const insertDrop = db.prepare(`
    INSERT INTO monster_drops (monster_id, item_id, chance_text, chance_pct, source_id)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const d of data.monsterDrops) {
    insertDrop.run(d.monsterId, d.itemId, d.chanceText, d.chancePct, d.sourceId)
  }

  const insertSpoil = db.prepare(`
    INSERT INTO monster_spoils (monster_id, item_id, chance_text, chance_pct, source_id)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const s of data.monsterSpoils) {
    insertSpoil.run(s.monsterId, s.itemId, s.chanceText, s.chancePct, s.sourceId)
  }

  const insertSpawn = db.prepare(`
    INSERT INTO monster_spawns (monster_id, location_id, map_id, map_x, map_y, coordinate_precision, spawn_asset_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  for (const sp of data.monsterSpawns) {
    insertSpawn.run(sp.monsterId, sp.locationId, sp.mapId, sp.mapX, sp.mapY, sp.coordinatePrecision, sp.spawnAssetId)
  }

  const insertQuest = db.prepare(`
    INSERT INTO quests (id, game_quest_id, source_post_id, slug, name_en, name_pt, category, min_level, max_level, repeatable, race_restriction, class_restriction, starting_npc_id, starting_location_id, summary_pt, chronicle, license_status, source_id, source_url, fetched_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const q of data.quests) {
    insertQuest.run(q.id, q.gameQuestId, q.sourcePostId, q.slug, q.nameEn, q.namePt, q.category, q.minLevel, q.maxLevel, q.repeatable ? 1 : 0, q.raceRestriction, q.classRestriction, q.startingNpcId, q.startingLocationId, q.summaryPt, q.chronicle, q.licenseStatus, q.sourceId, q.sourceUrl, q.fetchedAt)
  }

  const insertStep = db.prepare(`
    INSERT INTO quest_steps (quest_id, step_order, title_pt, summary_pt, npc_id, location_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const st of data.questSteps) {
    insertStep.run(st.questId, st.stepOrder, st.titlePt, st.summaryPt, st.npcId, st.locationId)
  }

  const insertReq = db.prepare(`
    INSERT INTO quest_requirements (quest_id, requirement_type, description_pt, related_quest_id, related_item_id)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const rq of data.questRequirements) {
    insertReq.run(rq.questId, rq.requirementType, rq.descriptionPt, rq.relatedQuestId, rq.relatedItemId)
  }

  const insertObj = db.prepare(`
    INSERT INTO quest_objectives (quest_id, objective_type, monster_id, item_id, target_name, quantity)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const ob of data.questObjectives) {
    insertObj.run(ob.questId, ob.objectiveType, ob.monsterId, ob.itemId, ob.targetName, ob.quantity)
  }

  const insertRew = db.prepare(`
    INSERT INTO quest_rewards (quest_id, reward_type, item_id, reward_name, guaranteed, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const rw of data.questRewards) {
    insertRew.run(rw.questId, rw.rewardType, rw.itemId, rw.rewardName, rw.guaranteed ? 1 : 0, rw.notes)
  }

  const insertClass = db.prepare(`
    INSERT INTO classes (id, slug, name_en, name_pt, race, tier, parent_class_id, archetype, chronicle, source_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const c of data.classes ?? []) {
    insertClass.run(c.id, c.slug, c.nameEn, c.namePt, c.race, c.tier, c.parentClassId, c.archetype, c.chronicle, c.sourceId)
  }

  const insertSkill = db.prepare(`
    INSERT INTO skills (id, game_skill_id, slug, name_en, name_pt, class_id, min_level, skill_type, chronicle, source_id, source_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const sk of data.skills ?? []) {
    insertSkill.run(sk.id, sk.gameSkillId, sk.slug, sk.nameEn, sk.namePt, sk.classId, sk.minLevel, sk.skillType, sk.chronicle, sk.sourceId, sk.sourceUrl)
  }

  const insertHistory = db.prepare(`
    INSERT INTO import_history (run_id, source_id, mode, started_at, finished_at, status, records_discovered, records_imported, records_skipped, warnings_count, summary_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  insertHistory.run(
    runMeta.runId,
    'l2-servera',
    runMeta.mode,
    runMeta.startedAt,
    new Date().toISOString(),
    report.ok ? 'success' : 'failed',
    runMeta.discovered,
    data.quests.length,
    data.duplicatesDetected.length,
    report.warnings.length,
    JSON.stringify(report.counts),
  )

  db.exec('COMMIT')
  db.close()
}

function buildRuntimeBundle(data, report) {
  const stepsByQuest = new Map()
  for (const s of data.questSteps) {
    if (!stepsByQuest.has(s.questId)) stepsByQuest.set(s.questId, [])
    stepsByQuest.get(s.questId).push({ order: s.stepOrder, title: s.titlePt, summary: s.summaryPt })
  }

  const reqsByQuest = new Map()
  for (const r of data.questRequirements) {
    if (!reqsByQuest.has(r.questId)) reqsByQuest.set(r.questId, [])
    reqsByQuest.get(r.questId).push(r.descriptionPt)
  }

  const objsByQuest = new Map()
  for (const o of data.questObjectives) {
    if (!objsByQuest.has(o.questId)) objsByQuest.set(o.questId, [])
    objsByQuest.get(o.questId).push({ monsterId: o.monsterId, targetName: o.targetName })
  }

  const rewsByQuest = new Map()
  for (const r of data.questRewards) {
    if (!rewsByQuest.has(r.questId)) rewsByQuest.set(r.questId, [])
    rewsByQuest.get(r.questId).push({ itemId: r.itemId, name: r.rewardName, type: r.rewardType, guaranteed: r.guaranteed })
  }

  const ingredientsByRecipeKey = {}
  for (const r of data.recipes) {
    const ings = data.recipeIngredients
      .filter((i) => i.recipeId === r.id)
      .map((i) => ({ itemId: i.ingredientItemId, name: i.ingredientName, quantity: i.quantity }))
    if (ings.length > 0) ingredientsByRecipeKey[r.key] = ings
  }

  return {
    schemaVersion: 1,
    chronicle: data.chronicle,
    generatedAt: data.generatedAt,
    stats: report.counts,
    pending: report.pending,
    quests: data.quests.map((q) => ({
      id: q.id,
      gameQuestId: q.gameQuestId,
      slug: q.slug,
      nameEn: q.nameEn,
      namePt: q.namePt,
      category: q.category,
      minLevel: q.minLevel,
      maxLevel: q.maxLevel,
      repeatable: q.repeatable,
      raceRestriction: q.raceRestriction,
      startingNpc: q.startingNpcName,
      startingLocation: q.startingLocationName,
      summaryPt: q.summaryPt,
      requirements: reqsByQuest.get(q.id) ?? [],
      steps: stepsByQuest.get(q.id) ?? [],
      objectives: objsByQuest.get(q.id) ?? [],
      rewards: rewsByQuest.get(q.id) ?? [],
      sourceId: q.sourceId,
      sourceUrl: q.sourceUrl,
      chronicle: q.chronicle,
    })),
    npcs: data.npcs.map((n) => ({
      id: n.id,
      gameId: n.gameId,
      slug: n.slug,
      name: n.nameEn,
      locationId: n.locationId,
    })),
    locations: data.locations.map((l) => ({
      id: l.id,
      slug: l.slug,
      name: l.nameEn,
      type: l.locationType,
      minLevel: l.minLevel ?? null,
      maxLevel: l.maxLevel ?? null,
      monstersCount: l.monstersCount ?? null,
      raidBossesCount: l.raidBossesCount ?? null,
      coordinatePrecision: l.coordinatePrecision,
    })),
    classes: (data.classes ?? []).map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.nameEn,
      tier: c.tier,
      archetype: c.archetype,
    })),
    skills: (data.skills ?? []).map((s) => ({
      id: s.id,
      gameSkillId: s.gameSkillId,
      slug: s.slug,
      name: s.nameEn,
      classNames: Array.isArray(s.classNames)
        ? s.classNames.filter((c) => !/[\u0400-\u04FF]/.test(String(c || '')))
        : [],
      minLevel: s.minLevel,
      skillType: s.skillType,
      mpCost: s.mpCost,
      spCost: s.spCost,
      sourceUrl: s.sourceUrl,
    })),
    spawnCentroids: Object.fromEntries(
      data.monsterSpawns
        .filter((sp) => sp.mapX !== null && sp.mapY !== null)
        .map((sp) => [String(sp.monsterGameId), { mapX: sp.mapX, mapY: sp.mapY, worldX: sp.worldX, worldY: sp.worldY, markerPixels: sp.markerPixels, precision: sp.coordinatePrecision }]),
    ),
    items: data.items.map((i) => ({
      id: i.id,
      gameId: i.gameId,
      slug: i.slug,
      name: i.nameEn,
      type: i.itemType,
      grade: i.grade,
      icon: i.icon,
    })),
    recipeIngredients: ingredientsByRecipeKey,
  }
}

export async function runDataEngine({ offline = false } = {}) {
  const startedAt = new Date().toISOString()
  const runId = `run-${crypto.randomBytes(4).toString('hex')}`
  const atlasDatabase = JSON.parse(fs.readFileSync(ATLAS_JSON_PATH, 'utf8'))

  const httpClient = new CachedHttpClient({
    cacheDir: CACHE_DIR,
    rateLimitMs: SOURCES['l2-servera'].rateLimitMs,
    offline,
  })

  const questFetch = await fetchWpCategoryPosts(httpClient, 1)
  const locFetch = await fetchWpCategoryPosts(httpClient, 131)
  const skillFetch = await fetchWpCategoryPosts(httpClient, 109)

  const parsedQuests = questFetch.posts.map((post) => parseL2ServeraQuestPost(post, questFetch.fetchedAt))
  const parsedLocations = locFetch.posts.map((post) => parseL2ServeraLocationPost(post, locFetch.fetchedAt))
  const parsedSkillClasses = skillFetch.posts.map((post) => parseL2ServeraSkillClassPost(post, skillFetch.fetchedAt))

  const normalized = normalizePlatformData({
    atlasDatabase,
    parsedQuests,
    parsedLocations,
    parsedSkillClasses,
    publicDir: PUBLIC_DIR,
  })

  // Sincroniza skillType canônico C6 (Ativa / Passiva / Toggle) a partir do cache estruturado L2API skills.json (sem travar o SQLite)
  const l2apiSkillsPath = path.join(ROOT, 'data-engine', 'cache', 'l2api', 'interlude', 'skills.json')
  if (fs.existsSync(l2apiSkillsPath) && Array.isArray(normalized.skills)) {
    const rawSkills = JSON.parse(fs.readFileSync(l2apiSkillsPath, 'utf8'))
    const arrSkills = Array.isArray(rawSkills) ? rawSkills : Object.values(rawSkills)
    const opBySkillId = new Map()
    for (const row of arrSkills) {
      const sid = Number(row.id ?? row.skillId ?? row.skill_id)
      const op = row.operateType ?? row.operate_type
      if (Number.isFinite(sid) && op && !opBySkillId.has(sid)) opBySkillId.set(sid, op)
    }
    for (const sk of normalized.skills) {
      const op = opBySkillId.get(Number(sk.gameSkillId))
      if (op === 'OP_ACTIVE') sk.skillType = 'Ativa'
      else if (op === 'OP_TOGGLE') sk.skillType = 'Toggle'
      else if (op === 'OP_PASSIVE') sk.skillType = 'Passiva'
    }
  }

  const integrityReport = validatePlatformData(normalized, { publicDir: PUBLIC_DIR })

  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true })

  writeSqliteDatabase(normalized, integrityReport, {
    runId,
    mode: offline ? 'offline-cache' : 'incremental-sync',
    startedAt,
    discovered: questFetch.posts.length + locFetch.posts.length + skillFetch.posts.length,
  })

  const runtimeBundle = buildRuntimeBundle(normalized, integrityReport)
  fs.writeFileSync(PLATFORM_JSON_PATH, `${JSON.stringify(runtimeBundle, null, 2)}\n`, 'utf8')
  fs.writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8')

  // Inventário completo estruturado (12 campos obrigatórios do Protocolo de Engenharia Reversa)
  const sourceInventory = [
    ...normalized.recipes.map((r) => ({
      id: r.id,
      category: `Recipe/${r.category}`,
      name: r.nameEn,
      originalUrl: 'local://src/data/atlas.json',
      contentType: 'recipe',
      relatedEntities: [r.monsterId, r.itemId].filter(Boolean),
      visualResources: [`/assets/items/${r.icon}.png`],
      accessStatus: 'local-verified',
      extractionStatus: 'imported',
      validationStatus: 'validated',
      reusePermission: 'project-curated-local',
      localPath: `/recipes/${r.slug}`,
    })),
    ...normalized.monsters.map((m) => ({
      id: m.id,
      category: 'Monster',
      name: m.nameEn,
      originalUrl: 'local://src/data/atlas.json',
      contentType: 'monster',
      relatedEntities: normalized.recipes.filter((r) => r.monsterId === m.id).map((r) => r.id),
      visualResources: [`/assets/monsters/${m.gameId}.webp`, `/assets/spawns/${m.gameId}.png`],
      accessStatus: 'local-verified',
      extractionStatus: 'imported',
      validationStatus: 'validated',
      reusePermission: 'project-curated-local',
      localPath: `/monsters/${m.slug}`,
    })),
    ...normalized.quests.map((q) => ({
      id: q.id,
      category: `Quest/${q.category}`,
      name: q.nameEn,
      originalUrl: q.sourceUrl,
      contentType: 'quest-metadata',
      relatedEntities: [q.startingNpcId, q.startingLocationId].filter(Boolean),
      visualResources: ['/assets/ui/placeholder-quest.svg'],
      accessStatus: 'public-api-200',
      extractionStatus: 'imported',
      validationStatus: q.minLevel !== null ? 'validated' : 'validated-partial-pending-level',
      reusePermission: 'factual-metadata-only',
      localPath: `/quests/${q.slug}`,
    })),
    ...normalized.locations.map((l) => ({
      id: l.id,
      category: `Location/${l.locationType}`,
      name: l.nameEn,
      originalUrl: l.sourceUrl ?? 'derived://quest-reference',
      contentType: 'location-metadata',
      relatedEntities: [],
      visualResources: ['/assets/maps/aden-interlude.jpg'],
      accessStatus: l.sourceUrl ? 'public-api-200' : 'derived',
      extractionStatus: 'imported',
      validationStatus: l.coordinatePrecision === 'unknown' ? 'validated-pending-coords' : 'validated',
      reusePermission: 'factual-metadata-only',
      localPath: '/map',
    })),
    ...(normalized.skills ?? []).map((s) => ({
      id: s.id,
      category: `Skill/${s.skillType}`,
      name: s.nameEn,
      originalUrl: s.sourceUrl,
      contentType: 'skill-metadata',
      relatedEntities: s.classIds,
      visualResources: ['/assets/ui/placeholder-item.svg'],
      accessStatus: 'public-api-200',
      extractionStatus: 'imported',
      validationStatus: 'validated',
      reusePermission: 'factual-metadata-only',
      localPath: `/skills/${s.slug}`,
    })),
  ]

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'source-inventory.json'),
    `${JSON.stringify({ generatedAt: normalized.generatedAt, totalRecords: sourceInventory.length, records: sourceInventory }, null, 2)}\n`,
    'utf8',
  )

  const importReport = {
    runId,
    startedAt,
    finishedAt: new Date().toISOString(),
    mode: offline ? 'offline-cache' : 'incremental-sync',
    source: SOURCES['l2-servera'],
    httpStats: httpClient.stats,
    pagesFetched: questFetch.totalPages + locFetch.totalPages + skillFetch.totalPages,
    discoveredPosts: questFetch.posts.length + locFetch.posts.length + skillFetch.posts.length,
    importedQuests: normalized.quests.length,
    importedLocations: normalized.locations.length,
    importedClasses: (normalized.classes ?? []).length,
    importedSkills: (normalized.skills ?? []).length,
    duplicatesResolved: normalized.duplicatesDetected,
    counts: integrityReport.counts,
    pending: integrityReport.pending,
    ok: integrityReport.ok,
  }

  fs.writeFileSync(path.join(REPORTS_DIR, 'import-report.json'), `${JSON.stringify(importReport, null, 2)}\n`, 'utf8')
  fs.writeFileSync(path.join(REPORTS_DIR, 'integrity-report.json'), `${JSON.stringify(integrityReport, null, 2)}\n`, 'utf8')

  return { importReport, integrityReport }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const offline = process.argv.includes('--offline')
  runDataEngine({ offline })
    .then(({ importReport, integrityReport }) => {
      console.log('=== KAOS Data Engine concluído ===')
      console.log(JSON.stringify({ ok: integrityReport.ok, counts: integrityReport.counts, pending: integrityReport.pending, httpStats: importReport.httpStats, errors: integrityReport.errors }, null, 2))
      if (!integrityReport.ok) process.exit(1)
    })
    .catch((err) => {
      console.error('Erro no KAOS Data Engine:', err)
      process.exit(1)
    })
}
