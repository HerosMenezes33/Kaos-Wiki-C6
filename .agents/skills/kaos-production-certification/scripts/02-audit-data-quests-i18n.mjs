import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'evidence', 'data-quests-i18n.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

const findings = []
const addFinding = (id, category, severity, summary, details = {}) => {
  findings.push({ id, category, severity, summary, details })
}

// 1. C6 Database Audit (100% of entities in kaos-public-c6.sqlite)
const pubDbPath = path.join(root, 'database', 'kaos-public-c6.sqlite')
const dbReport = { exists: fs.existsSync(pubDbPath), tables: {}, fkViolations: 0, integrityCheck: 'skipped', c6Checks: {} }

if (dbReport.exists) {
  const db = new DatabaseSync(pubDbPath, { open: true, readOnly: true })
  const qi = db.prepare('PRAGMA quick_check').all()
  dbReport.integrityCheck = qi.map((r) => Object.values(r)[0]).join(', ')
  const fks = db.prepare('PRAGMA foreign_key_check').all()
  dbReport.fkViolations = fks.length
  if (fks.length > 0) addFinding('DATA-FK-PUB', 'database', 'HIGH', `Public SQLite has ${fks.length} FK violations`)

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => t.name)
  for (const t of tables) {
    dbReport.tables[t] = db.prepare(`SELECT COUNT(*) AS c FROM "${t}"`).get().c
  }

  // Check for High Five / S80 / S84 / Kamael contamination in items/skills
  if (tables.includes('l2_items')) {
    const s80 = db.prepare("SELECT COUNT(*) AS c FROM l2_items WHERE UPPER(COALESCE(grade,'')) IN ('S80','S84','R','R95','R99')").get().c
    const unnamed = db.prepare("SELECT COUNT(*) AS c FROM l2_items WHERE TRIM(COALESCE(name,'')) = ''").get().c
    const grades = db.prepare("SELECT COALESCE(grade,'NONE') AS g, COUNT(*) AS c FROM l2_items GROUP BY g").all()
    dbReport.c6Checks.items = { total: dbReport.tables.l2_items, invalidChronicleGrades: s80, unnamed, grades }
    if (s80 > 0) addFinding('DATA-C6-GRADES', 'data', 'HIGH', `${s80} items have post-Interlude grades (S80/S84/R)`)
    if (unnamed > 0) addFinding('DATA-UNNAMED-ITEMS', 'data', 'MEDIUM', `${unnamed} items missing name`)
  }
  if (tables.includes('l2_recipes')) {
    const rTotal = dbReport.tables.l2_recipes
    const rates = db.prepare('SELECT success_rate, COUNT(*) AS c FROM l2_recipes GROUP BY success_rate ORDER BY success_rate').all()
    dbReport.c6Checks.recipes = { total: rTotal, rates }
  }
  if (tables.includes('l2_npcs')) {
    const npcCols = db.prepare('PRAGMA table_info(l2_npcs)').all().map((c) => c.name)
    const typeCol = npcCols.find((c) => ['npc_type', 'type', 'category', 'class_type'].includes(c))
    const bosses = typeCol ? db.prepare(`SELECT COUNT(*) AS c FROM l2_npcs WHERE LOWER(COALESCE("${typeCol}",'')) LIKE '%boss%'`).get().c : 0
    dbReport.c6Checks.npcs = { total: dbReport.tables.l2_npcs, bosses, columns: npcCols }
  }
  if (tables.includes('l2_skills')) {
    const skillsTotal = dbReport.tables.l2_skills
    const unnamedSk = db.prepare("SELECT COUNT(*) AS c FROM l2_skills WHERE TRIM(COALESCE(name,'')) = ''").get().c
    dbReport.c6Checks.skills = { total: skillsTotal, unnamed: unnamedSk }
  }
  db.close()
}

// 2. JSON Catalogs Audit (Sets, Weapon SA, Boss Jewelry, Quests)
const jsonAudit = {}
const checkJson = (relPath) => {
  const full = path.join(root, relPath)
  if (!fs.existsSync(full)) return null
  return JSON.parse(fs.readFileSync(full, 'utf8'))
}

const sets = checkJson('src/data/sets.json')
if (Array.isArray(sets)) {
  const missingIcon = sets.filter((s) => !s.icon && !s.pieces?.length).length
  const badGrade = sets.filter((s) => !['NG', 'D', 'C', 'B', 'A', 'S', 'NO-GRADE'].includes(String(s.grade || '').toUpperCase())).length
  jsonAudit.sets = { total: sets.length, missingIcon, badGrade }
  if (badGrade > 0) addFinding('DATA-SETS-GRADE', 'data', 'MEDIUM', `${badGrade} armor sets have non-C6 grade labels`)
}

const weaponSa = checkJson('src/data/weapon-sa-c6.json')
if (weaponSa) {
  const list = Array.isArray(weaponSa) ? weaponSa : (weaponSa.weapons || weaponSa.items || [])
  const brokenCrystal = JSON.stringify(weaponSa).includes('"4662"')
  jsonAudit.weaponSa = { total: list.length, hasBrokenCrystal4662: brokenCrystal }
  if (brokenCrystal) addFinding('DATA-SA-4662', 'data', 'HIGH', 'Weapon SA catalog references broken crystal 4662')
}

// 3. Quests 100% Audit (all quests in quests-reconciled.json)
const questsAudit = { total: 0, withSteps: 0, withRewards: 0, withCoords: 0, withImages: 0, brokenLocalImages: 0, brokenList: [], missingTitle: 0 }
const questJsonCandidates = [
  'src/data/quests-reconciled.json',
  'src/data/quests.json',
]
let questsData = null
for (const c of questJsonCandidates) {
  const d = checkJson(c)
  if (d) {
    questsData = Array.isArray(d) ? d : (d.quests || d.items || Object.values(d))
    questsAudit.source = c
    break
  }
}
if (Array.isArray(questsData)) {
  questsAudit.total = questsData.length
  for (const q of questsData) {
    if (!q.title && !q.name && !q.nameEn && !q.namePt) questsAudit.missingTitle += 1
    const steps = Array.isArray(q.steps) ? q.steps : []
    if (steps.length > 0) questsAudit.withSteps += 1
    if (q.rewards || q.reward || q.adena || q.xp || q.sp) questsAudit.withRewards += 1
    const qStr = JSON.stringify(q)
    if (/"(?:x|coords|coordinates|mapX|mapCoords)"/i.test(qStr)) questsAudit.withCoords += 1
    const imgMatches = [...qStr.matchAll(/\/assets\/[^"\\?]+/g)].map((m) => m[0])
    if (imgMatches.length > 0) {
      questsAudit.withImages += 1
      for (const relImg of new Set(imgMatches)) {
        const diskPath = path.join(root, 'public', relImg.replace(/^\/+/, ''))
        if (!fs.existsSync(diskPath)) {
          questsAudit.brokenLocalImages += 1
          if (questsAudit.brokenList.length < 25) {
            questsAudit.brokenList.push({ questId: q.id || q.slug || q.title, missing: relImg })
          }
        }
      }
    }
  }
  if (questsAudit.brokenLocalImages > 0) {
    addFinding('QUEST-BROKEN-IMG', 'quests', 'HIGH', `${questsAudit.brokenLocalImages} quest local image references missing on disk`, { sample: questsAudit.brokenList.slice(0, 10) })
  }
}

// 4. Translations / i18n Audit (PT/EN/RU/ES across src/)
const i18nAudit = { filesScanned: 0, mojibakeHits: [], emptyKeyHits: [], langsPresent: { pt: 0, en: 0, ru: 0, es: 0 } }
const srcFiles = []
const walk = (dir) => {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full)
    else if (/\.(ts|tsx|json)$/i.test(e.name) && !e.name.endsWith('.test.ts') && !e.name.endsWith('.test.tsx')) srcFiles.push(full)
  }
}
walk(path.join(root, 'src'))

const mojibakeRegex = /(?:Ã§|Ã£|Ã©|Ã¡|Ã³|Ãº|Ã­|Ãª|Ã´|Ã¢|â€”|â€“|â€œ|â€|ï¿½|\uFFFD)/
for (const f of srcFiles) {
  i18nAudit.filesScanned += 1
  const txt = fs.readFileSync(f, 'utf8')
  const rel = path.relative(root, f).replace(/\\/g, '/')
  if (/\bpt:\s*['"`]/.test(txt)) i18nAudit.langsPresent.pt += 1
  if (/\ben:\s*['"`]/.test(txt)) i18nAudit.langsPresent.en += 1
  if (/\bru:\s*['"`]/.test(txt)) i18nAudit.langsPresent.ru += 1
  if (/\bes:\s*['"`]/.test(txt)) i18nAudit.langsPresent.es += 1
  if (mojibakeRegex.test(txt)) {
    const lines = txt.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      if (mojibakeRegex.test(lines[i])) {
        if (i18nAudit.mojibakeHits.length < 30) {
          i18nAudit.mojibakeHits.push({ file: rel, line: i + 1, sample: lines[i].trim().slice(0, 100) })
        }
        break
      }
    }
  }
}
if (i18nAudit.mojibakeHits.length > 0) {
  addFinding('I18N-MOJIBAKE', 'translations', 'MEDIUM', `${i18nAudit.mojibakeHits.length} source/data files contain potential mojibake or replacement chars`, { sample: i18nAudit.mojibakeHits.slice(0, 10) })
}

const report = {
  generatedAt: new Date().toISOString(),
  dbReport,
  jsonAudit,
  questsAudit,
  i18nAudit,
  findings,
}

fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  publicTables: Object.keys(dbReport.tables).length,
  questsAudited: questsAudit.total,
  questBrokenImages: questsAudit.brokenLocalImages,
  i18nFilesScanned: i18nAudit.filesScanned,
  mojibakeCount: i18nAudit.mojibakeHits.length,
  findings: findings.length,
}))
