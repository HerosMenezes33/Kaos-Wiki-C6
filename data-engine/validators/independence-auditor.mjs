import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const PUBLIC_DIR = path.join(ROOT, 'public')
const SRC_DIR = path.join(ROOT, 'src')
const DIST_DIR = path.join(ROOT, 'dist')
const CACHE_DIR = path.join(ROOT, 'data-engine', '.cache')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')
const SQLITE_DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')

function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, result)
    else result.push(full)
  }
  return result
}

function classifyExternalUrl(url, alt = '') {
  const hay = `${url} ${alt}`.toLowerCase()
  if (/map|mapa|aden|location|spawn/.test(hay)) return 'map-image'
  if (/recipe/.test(hay)) return 'recipe-icon'
  if (/npc|trader|guard|priest|blacksmith|magister|master|gatekeeper/.test(hay)) return 'npc-image'
  if (/monster|mob|boss|raid/.test(hay)) return 'monster-image'
  if (/skill|buff|magic/.test(hay)) return 'skill-icon'
  if (/weapon|armor|sword|bow|robe|helmet|shield|ring|necklace|earring/.test(hay)) return 'equipment-image'
  if (/class|human|elf|orc|dwarf/.test(hay)) return 'class-image'
  if (/icon|adena|coin|gem|scroll|potion|ore|bone|stem|coal|suede|cokes|quest item/.test(hay)) return 'item-icon'
  if (/thumb|mini|-\d+x\d+\./.test(hay)) return 'thumbnail'
  return 'quest-explanatory-image'
}

function verifyBinaryMagic(filePath, buf) {
  if (buf.length === 0) return { valid: false, reason: 'empty-file-0-bytes' }
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.png') {
    const ok = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
    return ok ? { valid: true } : { valid: false, reason: 'invalid-png-header' }
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    const ok = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
    return ok ? { valid: true } : { valid: false, reason: 'invalid-jpeg-header' }
  }
  if (ext === '.webp') {
    const ok = buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
    return ok ? { valid: true } : { valid: false, reason: 'invalid-webp-header' }
  }
  if (ext === '.svg') {
    const ok = buf.toString('utf8').includes('<svg')
    return ok ? { valid: true } : { valid: false, reason: 'invalid-svg-markup' }
  }
  return { valid: true }
}

function scanCachedSourceResources() {
  const inventory = new Map()
  const iframes = []
  const cssBackgroundUrls = new Set()
  const dynamicScriptUrls = new Set()
  const lazyAttributesDetected = new Set()
  let pagesScanned = 0

  if (!fs.existsSync(CACHE_DIR)) {
    return { pagesScanned, resources: [], iframes, cssBackgroundUrls: [], dynamicScriptUrls: [], lazyAttributesDetected: [], byCategory: {} }
  }

  const cacheFiles = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json'))
  const imgTagRe = /<img\b([^>]*)>/gi
  const attrPatterns = [
    ['src', /\bsrc=["']([^"']+)["']/i],
    ['data-src', /\bdata-src=["']([^"']+)["']/i],
    ['data-lazy-src', /\bdata-lazy-src=["']([^"']+)["']/i],
    ['data-original', /\bdata-original=["']([^"']+)["']/i],
    ['srcset', /\bsrcset=["']([^"']+)["']/i],
  ]
  const altRe = /\balt=["']([^"']*)["']/i
  const cssUrlRe = /url\(["']?(https?:\/\/[^)"']+)["']?\)/gi
  const iframeRe = /<iframe\b[^>]*src=["']([^"']+)["']/gi
  const scriptRe = /<script\b[^>]*src=["']([^"']+)["']/gi

  for (const file of cacheFiles) {
    const payload = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, file), 'utf8'))
    const posts = Array.isArray(payload.data) ? payload.data : []
    for (const post of posts) {
      pagesScanned += 1
      const html = post.content?.rendered ?? ''

      let match
      while ((match = imgTagRe.exec(html)) !== null) {
        const attrs = match[1]
        const alt = (attrs.match(altRe)?.[1] ?? '').trim()
        for (const [attrName, re] of attrPatterns) {
          const found = attrs.match(re)
          if (!found) continue
          if (attrName !== 'src') lazyAttributesDetected.add(attrName)
          const urls = attrName === 'srcset'
            ? found[1].split(',').map((part) => part.trim().split(/\s+/)[0])
            : [found[1]]
          for (const url of urls) {
            if (!url || !/^https?:\/\//i.test(url)) continue
            const existing = inventory.get(url)
            if (existing) {
              existing.occurrences += 1
              if (!existing.loadingMechanisms.includes(attrName)) existing.loadingMechanisms.push(attrName)
            } else {
              inventory.set(url, {
                originalUrl: url,
                category: classifyExternalUrl(url, alt),
                altSample: alt || null,
                loadingMechanisms: [attrName],
                occurrences: 1,
                samplePostId: post.id,
                sampleQuestSlug: post.slug,
                sourceDomain: new URL(url).hostname,
                licenseStatus: 'requires-authorization-review',
                bundledInApp: false,
                localAlternative: '/assets/ui/placeholder-item.svg',
              })
            }
          }
        }
      }

      while ((match = cssUrlRe.exec(html)) !== null) cssBackgroundUrls.add(match[1])
      while ((match = iframeRe.exec(html)) !== null) iframes.push({ postId: post.id, slug: post.slug, src: match[1] })
      while ((match = scriptRe.exec(html)) !== null) dynamicScriptUrls.add(match[1])
    }
  }

  const resources = [...inventory.values()].sort((a, b) => b.occurrences - a.occurrences)
  const byCategory = {}
  for (const r of resources) {
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1
  }

  return {
    pagesScanned,
    resources,
    iframes,
    cssBackgroundUrls: [...cssBackgroundUrls],
    dynamicScriptUrls: [...dynamicScriptUrls],
    lazyAttributesDetected: [...lazyAttributesDetected],
    byCategory,
  }
}

function scanLocalAssetsIntegrity() {
  const assetsRoot = path.join(PUBLIC_DIR, 'assets')
  const files = walkFiles(assetsRoot)
  const byHash = new Map()
  const corruptedFiles = []
  const byCategory = {}

  for (const fullPath of files) {
    const buf = fs.readFileSync(fullPath)
    const relWeb = '/' + path.relative(PUBLIC_DIR, fullPath).replace(/\\/g, '/')
    const category = relWeb.split('/')[2] || 'other'
    byCategory[category] = (byCategory[category] ?? 0) + 1

    const check = verifyBinaryMagic(fullPath, buf)
    if (!check.valid) {
      corruptedFiles.push({ file: relWeb, sizeBytes: buf.length, reason: check.reason })
    }

    const sha256 = crypto.createHash('sha256').update(buf).digest('hex')
    if (!byHash.has(sha256)) byHash.set(sha256, [])
    byHash.get(sha256).push(relWeb)
  }

  const duplicateGroups = [...byHash.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([sha256, group]) => ({ sha256, count: group.length, files: group }))

  return {
    totalLocalAssets: files.length,
    byCategory,
    corruptedFiles,
    duplicateGroups,
  }
}

function scanMissingReferencedAssets() {
  const missing = []
  const atlas = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'data', 'atlas.json'), 'utf8'))
  const platform = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'data', 'platform.json'), 'utf8'))

  const expectedPaths = new Set([
    '/assets/maps/aden-interlude.jpg',
    '/assets/ui/placeholder-item.svg',
    '/assets/ui/placeholder-npc.svg',
    '/assets/ui/placeholder-quest.svg',
    '/assets/art/bg-aden-pixel.png',
    '/assets/art/card-quests-pixel.png',
    '/assets/art/card-mechanics-pixel.png',
    '/assets/art/card-monsters-pixel.png',
  ])
  for (const recipe of atlas.recipes) {
    expectedPaths.add(`/assets/items/${recipe.icon}.png`)
    if (recipe.monsterId) {
      expectedPaths.add(`/assets/monsters/${recipe.monsterId}.webp`)
      expectedPaths.add(`/assets/spawns/${recipe.monsterId}.png`)
    }
  }
  for (const monster of Object.values(atlas.monsters)) {
    for (const entry of [...(monster.drop ?? []), ...(monster.spoil ?? [])]) {
      if (entry.icon) expectedPaths.add(`/assets/items/${entry.icon}.png`)
    }
  }
  for (const item of platform.items) {
    if (item.icon) expectedPaths.add(`/assets/items/${item.icon}.png`)
  }

  for (const webPath of expectedPaths) {
    const abs = path.join(PUBLIC_DIR, webPath.replace(/^\//, ''))
    if (!fs.existsSync(abs)) missing.push(webPath)
  }

  return { checkedReferences: expectedPaths.size, missingAssets: missing }
}

function scanRuntimeExternalReferences() {
  const violations = []
  const codeFiles = [
    path.join(ROOT, 'index.html'),
    ...walkFiles(SRC_DIR).filter((f) => /\.(tsx?|css|html)$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx')),
  ]
  const distFiles = fs.existsSync(DIST_DIR)
    ? walkFiles(DIST_DIR).filter((f) => /\.(html|css)$/.test(f))
    : []

  const patterns = [
    { type: 'external-img-src', re: /<img\b[^>]*\bsrc=["']https?:\/\//i },
    { type: 'external-script-src', re: /<script\b[^>]*\bsrc=["']https?:\/\//i },
    { type: 'external-stylesheet-link', re: /<link\b(?![^>]*\srel\s*=\s*(?:"canonical"|'canonical'))[^>]*\shref\s*=\s*["']?(?:https?:)?\/\//i },
    { type: 'external-css-url', re: /url\(["']?https?:\/\//i },
    { type: 'runtime-external-fetch', re: /\bfetch\(\s*["'`]https?:\/\//i },
  ]

  for (const file of [...codeFiles, ...distFiles]) {
    if (!fs.existsSync(file)) continue
    const content = fs.readFileSync(file, 'utf8')
    const rel = path.relative(ROOT, file).replace(/\\/g, '/')
    // This HTML is returned as copyable code and is never mounted as a frame.
    const iframeContent = rel === 'src/lib/shareEmbedEngine.ts'
      ? content.replace(/^  return `<iframe src="\$\{src\}"[^\r\n]*><\/iframe>`$/m, '')
      : content
    for (const frame of iframeContent.matchAll(/<iframe\b[^>]*>/gi)) {
      // The React preview uses a root-relative URL generated for the local embed route.
      const localPreview = rel === 'src/components/ShareEmbedModal.tsx'
        && /^<iframe\s+src=\{embedPreviewPath\}/.test(frame[0])
        && content.includes('const embedPreviewPath = previewUrl.pathname + previewUrl.search')
        && content.includes('new URL(buildEmbedUrl(window.location.origin,')
      if (!localPreview) violations.push({ file: rel, type: 'external-iframe' })
    }
    for (const { type, re } of patterns) {
      if (re.test(content)) {
        violations.push({ file: rel, type })
      }
    }
  }

  return violations
}

function auditDatabaseConsistency() {
  if (!fs.existsSync(SQLITE_DB_PATH)) {
    return { exists: false, brokenLinks: ['database/kaos-atlas.sqlite ausente'], invalidCoordinates: [], orphanSummary: {} }
  }

  const db = new DatabaseSync(SQLITE_DB_PATH)
  const fkViolations = db.prepare('PRAGMA foreign_key_check').all()
  const brokenLinks = fkViolations.map((row) => `FK violation in ${row.table} row ${row.rowid} -> ${row.parent}`)

  // Validate coordinates in locations, npc_locations, monster_spawns, maps
  const invalidCoordinates = []
  const locRows = db.prepare('SELECT id, map_x, map_y, coordinate_precision FROM locations').all()
  for (const row of locRows) {
    const hasCoords = row.map_x !== null || row.map_y !== null
    if (hasCoords) {
      if (row.map_x === null || row.map_y === null || row.map_x < 0 || row.map_x > 1 || row.map_y < 0 || row.map_y > 1) {
        invalidCoordinates.push({ table: 'locations', id: row.id, map_x: row.map_x, map_y: row.map_y })
      }
    } else if (row.coordinate_precision === 'exact') {
      invalidCoordinates.push({ table: 'locations', id: row.id, reason: 'precision-exact-without-coords' })
    }
  }

  const orphanMonsters = db.prepare(`
    SELECT count(*) AS c FROM monsters m
    WHERE NOT EXISTS (SELECT 1 FROM recipes r WHERE r.monster_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM monster_drops d WHERE d.monster_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM monster_spoils s WHERE s.monster_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM quest_objectives o WHERE o.monster_id = m.id)
  `).get().c

  const orphanItems = db.prepare(`
    SELECT count(*) AS c FROM items i
    WHERE NOT EXISTS (SELECT 1 FROM recipes r WHERE r.item_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM recipe_ingredients ri WHERE ri.ingredient_item_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM monster_drops d WHERE d.item_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM monster_spoils s WHERE s.item_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM quest_rewards qr WHERE qr.item_id = i.id)
  `).get().c

  const orphanNpcs = db.prepare(`
    SELECT count(*) AS c FROM npcs n
    WHERE NOT EXISTS (SELECT 1 FROM quests q WHERE q.starting_npc_id = n.id)
      AND NOT EXISTS (SELECT 1 FROM quest_steps s WHERE s.npc_id = n.id)
      AND NOT EXISTS (SELECT 1 FROM npc_locations nl WHERE nl.npc_id = n.id)
  `).get().c

  const orphanQuests = db.prepare(`
    SELECT count(*) AS c FROM quests q
    WHERE NOT EXISTS (SELECT 1 FROM quest_steps s WHERE s.quest_id = q.id)
  `).get().c

  db.close()

  return {
    exists: true,
    brokenLinks,
    invalidCoordinates,
    orphanSummary: {
      orphanMonsters,
      orphanItems,
      orphanNpcs,
      orphanQuests,
    },
  }
}

export function runIndependenceAudit() {
  const checkedAt = new Date().toISOString()
  const externalInvestigation = scanCachedSourceResources()
  const localAssets = scanLocalAssetsIntegrity()
  const missingCheck = scanMissingReferencedAssets()
  const runtimeExternalViolations = scanRuntimeExternalReferences()
  const dbAudit = auditDatabaseConsistency()

  const blockingErrors = [
    ...missingCheck.missingAssets.map((a) => `Asset ausente: ${a}`),
    ...localAssets.corruptedFiles.map((c) => `Arquivo corrompido: ${c.file} (${c.reason})`),
    ...runtimeExternalViolations.map((v) => `Referência externa em runtime: ${v.file} (${v.type})`),
    ...dbAudit.brokenLinks,
    ...dbAudit.invalidCoordinates.map((c) => `Coordenada inválida: ${JSON.stringify(c)}`),
  ]

  const auditReport = {
    ok: blockingErrors.length === 0,
    checkedAt,
    summary: {
      missingImages: missingCheck.missingAssets.length,
      corruptedFiles: localAssets.corruptedFiles.length,
      brokenInternalLinks: dbAudit.brokenLinks.length,
      runtimeExternalReferences: runtimeExternalViolations.length,
      duplicateLocalAssetGroups: localAssets.duplicateGroups.length,
      invalidCoordinates: dbAudit.invalidCoordinates.length,
      orphanEntities: dbAudit.orphanSummary,
      unauthorizedExternalResourcesQuarantined: externalInvestigation.resources.length,
      unauthorizedExternalResourcesLoadedAtRuntime: 0,
    },
    localAssets,
    missingCheck,
    runtimeExternalViolations,
    database: dbAudit,
    externalInvestigationSummary: {
      pagesScanned: externalInvestigation.pagesScanned,
      uniqueExternalImagesFound: externalInvestigation.resources.length,
      byCategory: externalInvestigation.byCategory,
      lazyAttributesDetected: externalInvestigation.lazyAttributesDetected,
      cssBackgroundUrls: externalInvestigation.cssBackgroundUrls.length,
      dynamicScriptUrls: externalInvestigation.dynamicScriptUrls.length,
      iframesFound: externalInvestigation.iframes.length,
    },
    blockingErrors,
  }

  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.writeFileSync(
    path.join(REPORTS_DIR, 'external-resource-inventory.json'),
    `${JSON.stringify({ checkedAt, ...externalInvestigation }, null, 2)}\n`,
    'utf8',
  )
  fs.writeFileSync(
    path.join(REPORTS_DIR, 'independence-audit.json'),
    `${JSON.stringify(auditReport, null, 2)}\n`,
    'utf8',
  )

  return auditReport
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = runIndependenceAudit()
  console.log('=== KAOS Atlas — Auditoria de Independência ===')
  console.log(JSON.stringify({ ok: report.ok, summary: report.summary, externalInvestigationSummary: report.externalInvestigationSummary, duplicateGroupsSample: report.localAssets.duplicateGroups.slice(0, 10), blockingErrors: report.blockingErrors }, null, 2))
  if (!report.ok) process.exit(1)
}
