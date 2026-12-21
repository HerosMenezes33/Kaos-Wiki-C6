/**
 * Generates canonical public/sitemap.xml for https://wiki.kaoshub.com.br
 * Sources:
 * - Core public routes & encyclopedia category hubs
 * - 341 canonical Interlude C6 quests (database/kaos-public-c6.sqlite -> l2_quests)
 * - 51 canonical Armor Sets (src/data/sets.json)
 * - 129 canonical Game Mechanics guides (src/data/mechanics.json)
 * - 43 canonical Craft Checklist recipes (src/data/atlas.json)
 * - Raid & Grand Bosses + S-Grade items (database/kaos-public-c6.sqlite)
 *
 * Strictly excludes private/admin/auth/embed/alias routes.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const ORIGIN = 'https://wiki.kaoshub.com.br'
const TODAY = new Date().toISOString().slice(0, 10)

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildEntries() {
  const seen = new Set()
  const entries = []

  const add = (pathname, changefreq, priority) => {
    const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')
    const loc = `${ORIGIN}${clean}`
    if (seen.has(loc)) return
    seen.add(loc)
    entries.push({ loc, lastmod: TODAY, changefreq, priority })
  }

  // 1. Core public pages & knowledge pillars
  const coreRoutes = [
    ['/', 'daily', '1.0'],
    ['/encyclopedia', 'weekly', '0.9'],
    ['/quests', 'weekly', '0.9'],
    ['/skills', 'weekly', '0.9'],
    ['/sets', 'weekly', '0.9'],
    ['/special-abilities', 'weekly', '0.8'],
    ['/items', 'weekly', '0.8'],
    ['/monsters', 'weekly', '0.8'],
    ['/raids', 'weekly', '0.8'],
    ['/luxury', 'weekly', '0.7'],
    ['/seven-signs', 'weekly', '0.9'],
    ['/olympiad', 'weekly', '0.9'],
    ['/clan-hall', 'weekly', '0.9'],
    ['/mechanics', 'weekly', '0.9'],
    ['/craft', 'weekly', '0.8'],
    ['/workshop', 'weekly', '0.8'],
    ['/side', 'weekly', '0.8'],
    ['/simulator', 'weekly', '0.8'],
    ['/farm', 'weekly', '0.8'],
    ['/map', 'weekly', '0.8'],
    ['/graph', 'weekly', '0.7'],
    ['/augmentation', 'weekly', '0.7'],
    ['/mob-comparator', 'weekly', '0.7'],
    ['/teleport-cost', 'weekly', '0.7'],
    ['/tier-list', 'weekly', '0.7'],
    ['/xp-curve', 'weekly', '0.7'],
    ['/msg-editor', 'monthly', '0.6'],
    ['/servers', 'daily', '0.8'],
    ['/community', 'daily', '0.7'],
    ['/about', 'monthly', '0.6'],
    ['/about/privacidade', 'monthly', '0.4'],
    ['/about/termos', 'monthly', '0.4'],
  ]
  for (const [p, cf, pr] of coreRoutes) add(p, cf, pr)

  // 2. Encyclopedia category tabs
  const encTabs = [
    'weapons',
    'armors',
    'jewels',
    'materials',
    'recipes',
    'others',
    'trades',
    'raid-bosses',
    'grand-bosses',
    'npcs-service',
    'npcs-trade',
    'npcs-all',
  ]
  for (const tab of encTabs) add(`/encyclopedia/${tab}`, 'weekly', '0.8')

  // 3. Canonical Armor Sets (51)
  const setsPath = path.join(ROOT, 'src', 'data', 'sets.json')
  if (fs.existsSync(setsPath)) {
    const setsData = JSON.parse(fs.readFileSync(setsPath, 'utf8'))
    const setsList = Array.isArray(setsData) ? setsData : setsData.sets || []
    for (const s of setsList) {
      if (s?.slug) add(`/sets/${encodeURIComponent(s.slug)}`, 'monthly', '0.7')
    }
  }

  // 4. Canonical Mechanics Guides (129)
  const mechPath = path.join(ROOT, 'src', 'data', 'mechanics.json')
  if (fs.existsSync(mechPath)) {
    const mechData = JSON.parse(fs.readFileSync(mechPath, 'utf8'))
    for (const art of mechData.articles || []) {
      if (art?.slug) add(`/mechanics/${encodeURIComponent(art.slug)}`, 'monthly', '0.7')
    }
  }

  // 5. Canonical Craft Checklist Recipes (43)
  const atlasPath = path.join(ROOT, 'src', 'data', 'atlas.json')
  if (fs.existsSync(atlasPath)) {
    const atlasData = JSON.parse(fs.readFileSync(atlasPath, 'utf8'))
    for (const rec of atlasData.recipes || []) {
      if (rec?.key) add(`/recipes/${encodeURIComponent(rec.key)}`, 'monthly', '0.6')
    }
  }

  // 6. Canonical SQLite Catalog (Quests, Raid/Grand Bosses, S-Grade items)
  const dbPath = path.join(ROOT, 'database', 'kaos-public-c6.sqlite')
  if (fs.existsSync(dbPath)) {
    const db = new DatabaseSync(dbPath, { open: true, readOnly: true })
    try {
      const quests = db.prepare("SELECT slug FROM l2_quests WHERE slug IS NOT NULL AND slug != '' ORDER BY id ASC").all()
      for (const q of quests) {
        add(`/quests/${encodeURIComponent(q.slug)}`, 'monthly', '0.7')
      }

      const bosses = db
        .prepare(
          "SELECT id FROM l2_npcs WHERE npc_type IN ('RaidBoss', 'GrandBoss', 'L2RaidBoss', 'L2GrandBoss') ORDER BY level DESC, id ASC",
        )
        .all()
      for (const b of bosses) {
        add(`/monsters/${b.id}`, 'monthly', '0.6')
      }

      const sItems = db
        .prepare("SELECT id FROM l2_items WHERE grade = 'S' ORDER BY id ASC")
        .all()
      for (const it of sItems) {
        add(`/items/${it.id}`, 'monthly', '0.6')
      }
    } finally {
      db.close()
    }
  }

  return entries
}

function main() {
  const entries = buildEntries()
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
    ),
    '</urlset>',
    '',
  ]
  const outPath = path.join(ROOT, 'public', 'sitemap.xml')
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8')
  console.log(JSON.stringify({ ok: true, outPath, urlCount: entries.length, bytes: Buffer.byteLength(lines.join('\n'), 'utf8') }))
}

main()
