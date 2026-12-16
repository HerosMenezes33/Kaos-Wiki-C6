import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { buildAssetResolutionReport } from './asset-resolver.mjs'
import { resolveCrossSourceConflicts } from './conflict-resolver.mjs'
import { buildCoverageReport } from './coverage-engine.mjs'
import { importL2ApiDatasets } from './importer.mjs'
import { normalizeL2ApiDatasets } from './normalizer.mjs'
import { buildTranslationCoverageReport } from './translation-engine.mjs'
import { validateNormalizedL2Api } from './validator.mjs'

const DB_PATH = path.resolve('database', 'kaos-atlas.sqlite')
const REPORTS_DIR = path.resolve('data-engine', 'reports')
const FRONTEND_OUT = path.resolve('src', 'data', 'structured-db.json')

const refresh = process.argv.includes('--refresh')

async function main() {
  const startedAt = Date.now()
  fs.mkdirSync(REPORTS_DIR, { recursive: true })

  // 1. Importer
  const rawBundle = await importL2ApiDatasets({ refresh })
  // 2. Normalizer
  const norm = normalizeL2ApiDatasets(rawBundle)
  // 3. Validator
  const validation = validateNormalizedL2Api(norm)
  if (!validation.ok) {
    console.error('Validação L2API falhou:', validation.blockingErrors)
    process.exit(1)
  }
  // 4. Conflict Resolver (nunca sobrescreve registros legados!)
  const conflictsReport = resolveCrossSourceConflicts(norm)
  // 5. Asset Resolver
  const assetReport = buildAssetResolutionReport(norm)
  // 6. Translation Engine
  const translationReport = buildTranslationCoverageReport(norm)
  // 7. Coverage Engine
  const coverageReport = buildCoverageReport(norm, validation, conflictsReport, assetReport)

  // 8. Consolidar integralmente na database SQLite central (tabelas l2_* separadas e indexadas;
  // preservando 100% das 28 tabelas existentes!)
  const db = new DatabaseSync(DB_PATH)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    DROP TABLE IF EXISTS l2_items;
    DROP TABLE IF EXISTS l2_npcs;
    DROP TABLE IF EXISTS l2_skills;
    DROP TABLE IF EXISTS l2_drops;
    DROP TABLE IF EXISTS l2_spawns;
    DROP TABLE IF EXISTS l2_recipes;
    DROP TABLE IF EXISTS l2_quests;
    DROP TABLE IF EXISTS l2_classes;
    DROP TABLE IF EXISTS l2_armor_sets;
    DROP TABLE IF EXISTS l2_hennas;
    DROP TABLE IF EXISTS l2_hunting_zones;
    DROP TABLE IF EXISTS l2_regions;
    DROP TABLE IF EXISTS l2_buylists;
    DROP TABLE IF EXISTS l2_multisells;
    DROP TABLE IF EXISTS l2_spellbooks;
    DROP TABLE IF EXISTS l2_conflicts;
    DROP TABLE IF EXISTS l2_source_runs;

    CREATE TABLE l2_items (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      grade TEXT NOT NULL,
      weight INTEGER NOT NULL,
      price INTEGER NOT NULL,
      material TEXT,
      bodypart TEXT,
      weapon_type TEXT,
      armor_type TEXT,
      etc_item_type TEXT,
      crystal_count INTEGER,
      p_atk REAL,
      m_atk REAL,
      p_def REAL,
      m_def REAL,
      r_crit REAL,
      p_atk_spd REAL,
      s_def REAL,
      icon_name TEXT,
      icon_file TEXT,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_npcs (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      title TEXT,
      level INTEGER NOT NULL,
      npc_type TEXT NOT NULL,
      is_monster INTEGER NOT NULL,
      is_raid_boss INTEGER NOT NULL,
      hp REAL,
      mp REAL,
      exp INTEGER,
      sp INTEGER,
      p_atk REAL,
      p_def REAL,
      m_atk REAL,
      m_def REAL,
      atk_spd REAL,
      aggro INTEGER,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_skills (
      skill_id INTEGER NOT NULL,
      level INTEGER NOT NULL,
      name TEXT NOT NULL,
      operate_type TEXT,
      magic_level INTEGER,
      mp_consume INTEGER,
      cast_range INTEGER,
      hit_time INTEGER,
      reuse_delay INTEGER,
      is_magic INTEGER NOT NULL,
      target TEXT,
      power REAL,
      skill_type TEXT,
      icon_file TEXT,
      description TEXT,
      source TEXT NOT NULL,
      PRIMARY KEY (skill_id, level)
    );

    CREATE TABLE l2_drops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id INTEGER NOT NULL,
      npc_name TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      min_count INTEGER NOT NULL,
      max_count INTEGER NOT NULL,
      chance_raw INTEGER NOT NULL,
      chance_pct REAL NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_spawns (
      id INTEGER PRIMARY KEY,
      npc_id INTEGER NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      z INTEGER NOT NULL,
      heading INTEGER NOT NULL,
      respawn_delay INTEGER NOT NULL,
      respawn_random INTEGER NOT NULL,
      period_of_day INTEGER NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_recipes (
      id INTEGER PRIMARY KEY,
      recipe_item_id INTEGER NOT NULL,
      recipe_item_name TEXT NOT NULL,
      product_item_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      product_grade TEXT NOT NULL,
      product_count INTEGER NOT NULL,
      success_rate INTEGER NOT NULL,
      craft_level INTEGER NOT NULL,
      mp_consume INTEGER NOT NULL,
      is_dwarven INTEGER NOT NULL,
      ingredients_json TEXT NOT NULL,
      icon_file TEXT,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_quests (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      script_file TEXT,
      level_min INTEGER,
      repeatable INTEGER NOT NULL,
      start_npcs_json TEXT NOT NULL,
      talk_npcs_json TEXT NOT NULL,
      kill_npcs_json TEXT NOT NULL,
      quest_items_json TEXT NOT NULL,
      rewards_json TEXT,
      client_description TEXT,
      steps_count INTEGER NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_classes (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      race TEXT NOT NULL,
      type TEXT NOT NULL,
      profession_level INTEGER NOT NULL,
      parent_class_id INTEGER,
      skills_count INTEGER NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_armor_sets (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      grade TEXT NOT NULL,
      armor_type TEXT NOT NULL,
      pieces_json TEXT NOT NULL,
      total_armor_pdef REAL,
      shield_pdef REAL,
      bonus_skill_ref TEXT,
      bonus_description TEXT,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_hennas (
      symbol_id INTEGER PRIMARY KEY,
      dye_item_id INTEGER NOT NULL,
      dye_name TEXT NOT NULL,
      display_name TEXT NOT NULL,
      short_label TEXT NOT NULL,
      price INTEGER NOT NULL,
      stat_changes_json TEXT NOT NULL,
      allowed_classes_json TEXT NOT NULL,
      icon_name TEXT,
      icon_file TEXT,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_hunting_zones (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      min_level INTEGER,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      z INTEGER NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_regions (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      source TEXT NOT NULL
    );

    CREATE TABLE l2_buylists (
      id INTEGER PRIMARY KEY,
      npc_id INTEGER,
      products_count INTEGER NOT NULL,
      products_json TEXT NOT NULL
    );

    CREATE TABLE l2_multisells (
      id INTEGER PRIMARY KEY,
      npc_ids_json TEXT NOT NULL,
      maintain_enchantment INTEGER NOT NULL,
      entries_count INTEGER NOT NULL
    );

    CREATE TABLE l2_spellbooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      skill_id INTEGER NOT NULL,
      skill_name TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      item_name TEXT NOT NULL
    );

    CREATE TABLE l2_conflicts (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      entity_name TEXT NOT NULL,
      field TEXT NOT NULL,
      existing_source TEXT NOT NULL,
      existing_value TEXT NOT NULL,
      incoming_source TEXT NOT NULL,
      incoming_value TEXT NOT NULL,
      severity TEXT NOT NULL,
      resolution_status TEXT NOT NULL,
      note TEXT
    );

    CREATE TABLE l2_source_runs (
      run_id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      repo_url TEXT NOT NULL,
      license TEXT NOT NULL,
      chronicle TEXT NOT NULL,
      imported_at TEXT NOT NULL,
      items_count INTEGER NOT NULL,
      npcs_count INTEGER NOT NULL,
      monsters_count INTEGER NOT NULL,
      drops_count INTEGER NOT NULL,
      spawns_count INTEGER NOT NULL,
      recipes_count INTEGER NOT NULL,
      quests_count INTEGER NOT NULL,
      conflicts_count INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL
    );
  `)

  db.exec('BEGIN TRANSACTION')
  try {
    const insItem = db.prepare(`INSERT INTO l2_items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    for (const i of norm.items) {
      insItem.run(
        i.id, i.slug, i.name, i.type, i.grade, i.weight, i.price,
        i.material, i.bodypart, i.weaponType, i.armorType, i.etcItemType, i.crystalCount,
        i.pAtk, i.mAtk, i.pDef, i.mDef, i.rCrit, i.pAtkSpd, i.sDef,
        i.iconName, i.iconFile, i.source,
      )
    }

    const insNpc = db.prepare(`INSERT INTO l2_npcs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    for (const n of norm.npcs) {
      insNpc.run(
        n.id, n.slug, n.name, n.title, n.level, n.npcType,
        n.isMonster ? 1 : 0, n.isRaidBoss ? 1 : 0,
        n.hp, n.mp, n.exp, n.sp, n.pAtk, n.pDef, n.mAtk, n.mDef, n.atkSpd, n.aggro, n.source,
      )
    }

    const insSkill = db.prepare(`INSERT INTO l2_skills VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    for (const s of norm.skillLevels) {
      insSkill.run(
        s.skillId, s.level, s.name, s.operateType, s.magicLevel, s.mpConsume,
        s.castRange, s.hitTime, s.reuseDelay, s.isMagic, s.target, s.power,
        s.skillType, s.iconFile, s.description, s.source,
      )
    }

    const insDrop = db.prepare(
      `INSERT INTO l2_drops (npc_id, npc_name, item_id, item_name, category_id, kind, min_count, max_count, chance_raw, chance_pct, source) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    )
    for (const d of norm.dropsFlat) {
      insDrop.run(
        d.npcId, d.npcName, d.itemId, d.itemName, d.categoryId, d.kind,
        d.minCount, d.maxCount, d.chanceRaw, d.chancePct, d.source,
      )
    }

    const insSpawn = db.prepare(`INSERT INTO l2_spawns VALUES (?,?,?,?,?,?,?,?,?,?)`)
    for (const sp of norm.spawns) {
      insSpawn.run(sp.id, sp.npcId, sp.x, sp.y, sp.z, sp.heading, sp.respawnDelay, sp.respawnRandom, sp.periodOfDay, sp.source)
    }

    const insRec = db.prepare(`INSERT INTO l2_recipes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    const seenRecipeItems = new Set()
    for (const r of norm.recipes) {
      if (seenRecipeItems.has(r.recipeItemId)) continue
      seenRecipeItems.add(r.recipeItemId)
      insRec.run(
        r.id, r.recipeItemId, r.recipeItemName, r.productItemId, r.productName,
        r.productGrade, r.productCount, r.successRate, r.craftLevel, r.mpConsume,
        r.isDwarven ? 1 : 0, JSON.stringify(r.ingredients), r.iconFile, r.source,
      )
    }

    const insQuest = db.prepare(`INSERT INTO l2_quests VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    for (const q of norm.quests) {
      insQuest.run(
        q.id, q.slug, q.name, q.scriptFile, q.levelMin, q.repeatable ? 1 : 0,
        JSON.stringify(q.startNpcIds), JSON.stringify(q.talkNpcIds),
        JSON.stringify(q.killNpcIds), JSON.stringify(q.questItemIds),
        q.rewards ? JSON.stringify(q.rewards) : null, q.clientDescription, q.stepsCount, q.source,
      )
    }

    const insClass = db.prepare(`INSERT INTO l2_classes VALUES (?,?,?,?,?,?,?,?,?)`)
    for (const c of norm.classes) {
      insClass.run(c.id, c.slug, c.name, c.race, c.type, c.professionLevel, c.parentClassId, c.skillsCount, c.source)
    }

    const insSet = db.prepare(`INSERT INTO l2_armor_sets VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    for (const s of norm.armorSets) {
      insSet.run(
        s.id, s.slug, s.name, s.grade, s.armorType, JSON.stringify(s.pieces),
        s.totalArmorPDef, s.shieldPDef, s.bonusSkillRef, s.bonusDescription, s.source,
      )
    }

    const insHenna = db.prepare(`INSERT INTO l2_hennas VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    for (const h of norm.hennas) {
      insHenna.run(
        h.symbolId, h.dyeItemId, h.dyeName, h.displayName, h.shortLabel, h.price,
        JSON.stringify(h.statChanges), JSON.stringify(h.allowedClassIds), h.iconName, h.iconFile, h.source,
      )
    }

    const insZone = db.prepare(`INSERT INTO l2_hunting_zones VALUES (?,?,?,?,?,?,?,?,?)`)
    for (const z of norm.locations) {
      insZone.run(z.id, z.slug, z.name, z.type, z.minLevel, z.x, z.y, z.z, z.source)
    }

    const insReg = db.prepare(`INSERT INTO l2_regions VALUES (?,?,?,?)`)
    for (const r of norm.regions) {
      insReg.run(r.id, r.slug, r.name, r.source)
    }

    const insBuy = db.prepare(`INSERT INTO l2_buylists VALUES (?,?,?,?)`)
    for (const b of norm.buylists) {
      insBuy.run(b.id, b.npcId, b.productsCount, JSON.stringify(b.products))
    }

    const insMs = db.prepare(`INSERT INTO l2_multisells VALUES (?,?,?,?)`)
    for (const m of norm.multisells) {
      insMs.run(m.id, JSON.stringify(m.npcIds), m.maintainEnchantment ? 1 : 0, m.entriesCount)
    }

    const insSb = db.prepare(`INSERT INTO l2_spellbooks (skill_id, skill_name, item_id, item_name) VALUES (?,?,?,?)`)
    for (const sb of norm.spellbooks) {
      insSb.run(sb.skillId, sb.skillName, sb.itemId, sb.itemName)
    }

    const insCfl = db.prepare(`INSERT INTO l2_conflicts VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    for (const c of conflictsReport.conflicts) {
      insCfl.run(
        c.id, c.entityType, c.entityId, c.entityName, c.field,
        c.existingSource, c.existingValue, c.incomingSource, c.incomingValue,
        c.severity, c.resolutionStatus, c.note,
      )
    }

    db.prepare(`INSERT INTO l2_source_runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      `run-${Date.now().toString(36)}`,
      rawBundle.sourceId,
      rawBundle.repoUrl,
      rawBundle.license,
      rawBundle.chronicle,
      rawBundle.importedAt,
      norm.items.length,
      norm.npcs.length,
      norm.monsters.length,
      norm.dropsFlat.length,
      norm.spawns.length,
      norm.recipes.length,
      norm.quests.length,
      conflictsReport.conflicts.length,
      Date.now() - startedAt,
    )

    // Índices rápidos para KAOS API sub-milissegundo
    db.exec(`
      CREATE INDEX idx_l2_items_name ON l2_items(name);
      CREATE INDEX idx_l2_items_grade_type ON l2_items(grade, type);
      CREATE INDEX idx_l2_npcs_name ON l2_npcs(name);
      CREATE INDEX idx_l2_npcs_monster_lvl ON l2_npcs(is_monster, level);
      CREATE INDEX idx_l2_drops_npc ON l2_drops(npc_id);
      CREATE INDEX idx_l2_drops_item ON l2_drops(item_id, kind);
      CREATE INDEX idx_l2_spawns_npc ON l2_spawns(npc_id);
      CREATE INDEX idx_l2_recipes_product ON l2_recipes(product_item_id);
      CREATE INDEX idx_l2_skills_name ON l2_skills(name);
    `)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  const integrity = db.prepare('PRAGMA integrity_check').all()
  const fkErrors = db.prepare('PRAGMA foreign_key_check').all().length
  const totalTables = db
    .prepare("SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .get().cnt
  db.close()

  // 9. Gravar relatórios completos em data-engine/reports/
  fs.writeFileSync(path.join(REPORTS_DIR, 'l2api-coverage.json'), JSON.stringify(coverageReport, null, 2), 'utf8')
  fs.writeFileSync(path.join(REPORTS_DIR, 'l2api-conflicts.json'), JSON.stringify(conflictsReport, null, 2), 'utf8')
  fs.writeFileSync(path.join(REPORTS_DIR, 'l2api-asset-map.json'), JSON.stringify(assetReport, null, 2), 'utf8')
  fs.writeFileSync(path.join(REPORTS_DIR, 'l2api-validation.json'), JSON.stringify(validation, null, 2), 'utf8')
  fs.writeFileSync(path.join(REPORTS_DIR, 'l2api-translations.json'), JSON.stringify(translationReport, null, 2), 'utf8')

  // 10. Gravar pacote compacto para Frontend offline + Smart Search + Admin Control Center
  // (Mantém o bundle frontend ágil; os 9.206 itens, 6.472 NPCs, 29.531 drops e 40.878 spawns
  // completos são servidos em <1ms pelo KAOS API local direto do SQLite!)
  const frontendSummary = {
    schemaVersion: 1,
    generatedAt: rawBundle.importedAt,
    source: {
      id: rawBundle.sourceId,
      repoUrl: rawBundle.repoUrl,
      apiDocsUrl: rawBundle.apiDocsUrl,
      license: rawBundle.license,
      chronicle: rawBundle.chronicle,
      ptsEquivalenceWarning: rawBundle.ptsEquivalenceWarning,
    },
    sqlite: {
      totalTables,
      integrity: integrity[0]?.integrity_check ?? 'unknown',
      foreignKeyErrors: fkErrors,
    },
    coverage: coverageReport,
    validation,
    assetResolution: assetReport,
    conflictsSummary: conflictsReport.summary,
    conflictsSample: conflictsReport.conflicts.slice(0, 60),
    crossValidationSources: conflictsReport.crossValidationSources,
    taxonomyTranslations: translationReport.taxonomy,
    armorSetsC6: norm.armorSets,
    hennasC6: norm.hennas,
    regionsC6: norm.regions,
    huntingZonesC6: norm.locations,
    raidBossesC6: norm.raidBosses.map((rb) => ({
      id: rb.id,
      slug: rb.slug,
      name: rb.name,
      level: rb.level,
      hp: rb.hp,
      exp: rb.exp,
    })),
    recipesCatalogC6: norm.recipes.map((r) => ({
      id: r.id,
      recipeItemId: r.recipeItemId,
      productItemId: r.productItemId,
      productName: r.productName,
      productGrade: r.productGrade,
      successRate: r.successRate,
      craftLevel: r.craftLevel,
      isDwarven: r.isDwarven,
      ingredientsCount: r.ingredients.length,
    })),
  }

  fs.writeFileSync(FRONTEND_OUT, JSON.stringify(frontendSummary), 'utf8')

  console.log('=== KAOS Structured Database Integration Concluída ===')
  console.log(
    JSON.stringify(
      {
        durationMs: Date.now() - startedAt,
        sqliteTables: totalTables,
        sqliteIntegrity: integrity[0]?.integrity_check,
        sqliteFkErrors: fkErrors,
        advertisedVsVerified: coverageReport.advertisedVsVerified,
        extraDatasets: coverageReport.extraDatasetsImported,
        validationChecks: validation.checks,
        conflictsSummary: conflictsReport.summary,
        frontendCompactBytes: fs.statSync(FRONTEND_OUT).size,
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
