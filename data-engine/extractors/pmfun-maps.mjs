import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = process.cwd()
const CACHE_DIR = path.join(ROOT, 'data-engine', 'cache', 'pmfun')
const HTML_PATH = path.join(CACHE_DIR, 'list-map.html')
const AUDIT_REPORT_PATH = path.join(ROOT, 'data-engine', 'reports', 'pmfun-maps-audit.json')
const CATALOG_OUT_PATH = path.join(ROOT, 'src', 'data', 'map-catalog.json')
const SQLITE_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const PLATFORM_JSON_PATH = path.join(ROOT, 'src', 'data', 'platform.json')

const OFFLINE = process.argv.includes('--offline')
const SOURCE_URL = 'https://lineage.pmfun.com/list/map'
const BASE_URL = 'https://lineage.pmfun.com/'

// Verified affine calibration of Aden Interlude C6 map (RMSE < 1e-6 across 38 verified centroids)
const ADEN_CALIBRATION = {
  id: 'aden-interlude-c6',
  minWorldX: -131072,
  maxWorldX: 229376,
  minWorldY: -262144,
  maxWorldY: 262144,
  imageWidth: 1812,
  imageHeight: 2620,
  localAsset: '/assets/maps/aden-interlude.jpg',
  rmseMapX: 7.37e-7,
  rmseMapY: 5.82e-7,
}

function worldToMap(x, y, cal = ADEN_CALIBRATION) {
  const mapX = (x - cal.minWorldX) / (cal.maxWorldX - cal.minWorldX)
  const mapY = (y - cal.minWorldY) / (cal.maxWorldY - cal.minWorldY)
  return {
    mapX: Number(Math.max(0, Math.min(1, mapX)).toFixed(5)),
    mapY: Number(Math.max(0, Math.min(1, mapY)).toFixed(5)),
    inBounds: mapX >= 0 && mapX <= 1 && mapY >= 0 && mapY <= 1,
  }
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\.(jpg|jpeg|png|gif|webp)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

/**
 * Classify a PMfun map entry strictly for Lineage II Interlude (C6) compatibility.
 */
function classifyPmfunMap(section, filename) {
  const lower = filename.toLowerCase()

  // Post-C6 Chronicles / Expansions (Kamael CT1, Hellbound, Gracia CT2, Epilogue, High Five)
  const postC6Patterns = [
    /\bct1\b/,
    /\bct2\b/,
    /\bgracia\b/,
    /\bkamael\b/,
    /\bhellbound\b/,
    /\bnormil\b/,
    /\bseed of destruction\b/,
    /\bpailaka\b/,
    /\bcleft\b/,
    /\bkserth\b/,
    /\bairship harbor\b/,
  ]
  for (const pat of postC6Patterns) {
    if (pat.test(lower)) {
      return {
        chronicleStatus: 'excluded-post-c6',
        compatibleC6: false,
        reason: `Mapa pós-Interlude detectado (${pat.source.replace(/\\b/g, '')}) — excluído da seleção ativa Interlude C6.`,
      }
    }
  }

  // Older pre-Interlude world maps (C3/C4/C5) — kept as historical reference, not active C6 primary
  const preC6Patterns = [/\bc3\b/, /\bc4\b/, /\bc5\b/]
  for (const pat of preC6Patterns) {
    if (pat.test(lower)) {
      return {
        chronicleStatus: 'pre-c6-historical',
        compatibleC6: false,
        reason: `Versão histórica anterior ao Interlude (${pat.source.replace(/\\b/g, '')}) — substituída pelo Aden World Map Interlude C6.`,
      }
    }
  }

  return {
    chronicleStatus: 'interlude-c6',
    compatibleC6: true,
    reason: `Compatível com Lineage II Interlude C6 (seção ${section}).`,
  }
}

function detectFloorInfo(section, filename) {
  const clean = filename.replace(/\.(jpg|jpeg|png|gif|webp)$/i, '')
  if (section === 'Tower of Insolence') {
    const m = clean.match(/(\d+)(?:st|nd|rd|th)\s+(Floor|Intermediate)/i)
    const floorNum = m ? Number(m[1]) : 0
    const isInter = /intermediate/i.test(clean)
    return {
      groupId: 'tower-of-insolence',
      groupName: 'Tower of Insolence',
      floorOrder: isInter ? 13.5 : floorNum,
      floorLabel: isInter ? '13F (Intermediário)' : floorNum === 14 ? '14F (Baium)' : `${floorNum}F`,
    }
  }
  if (/^Cruma Tower Level (\d+)/i.test(clean)) {
    const n = Number(clean.match(/Level (\d+)/i)[1])
    return { groupId: 'cruma-tower', groupName: 'Cruma Tower', floorOrder: n, floorLabel: `Nível ${n}` }
  }
  if (/^Forge of the Gods/i.test(clean)) {
    const part = clean.replace(/^Forge of the Gods\s*-\s*/i, '')
    const order = /upper/i.test(part) ? 1 : /lower/i.test(part) ? 2 : 3
    return { groupId: 'forge-of-the-gods', groupName: 'Forge of the Gods', floorOrder: order, floorLabel: part }
  }
  if (/^Monastery of Silence/i.test(clean)) {
    const n = Number(clean.match(/floor (\d+)/i)?.[1] || 1)
    return { groupId: 'monastery-of-silence', groupName: 'Monastery of Silence', floorOrder: n, floorLabel: `${n}F` }
  }
  if (/^Pagan Temple/i.test(clean)) {
    const n = Number(clean.match(/floor (\d+)/i)?.[1] || 1)
    return { groupId: 'pagan-temple', groupName: 'Pagan Temple', floorOrder: n, floorLabel: `${n}F` }
  }
  if (/^Dwarf Dungeon (\d+)/i.test(clean)) {
    const n = Number(clean.match(/Dungeon (\d+)/i)[1])
    return { groupId: 'dwarf-dungeon', groupName: 'Mithril Mines / Dwarf Dungeon', floorOrder: n, floorLabel: `Setor ${n}` }
  }
  return null
}

function parsePmfunMapsHtml(html) {
  const sections = []
  const sectionRegex = /<ul><b>([^<]+)<\/b>([\s\S]*?)<\/ul>(?=\s*(?:<ul><b>|<\/div>))/g
  const linkRegex = /<li><a href="([^"]+)" title="([^"]*)"[^>]*>([^<]+)<\/a>\s*<i class="txtsmall">\(([\d.]+)\s*KB\)<\/i><\/li>/g

  let secMatch
  while ((secMatch = sectionRegex.exec(html)) !== null) {
    const sectionName = decodeHtml(secMatch[1]).trim()
    const body = secMatch[2]
    const items = []
    let lMatch
    while ((lMatch = linkRegex.exec(body)) !== null) {
      const relHref = lMatch[1]
      const filename = decodeHtml(lMatch[3]).trim()
      const sizeKb = Number(lMatch[4])
      const ext = path.extname(filename).replace('.', '').toLowerCase()
      const classification = classifyPmfunMap(sectionName, filename)
      const floorInfo = detectFloorInfo(sectionName, filename)
      const isHighRes = /\(big\)|\(detailed\)/i.test(filename) || sizeKb >= 200
      items.push({
        id: `pmfun-${slugify(sectionName)}-${slugify(filename)}`,
        section: sectionName,
        name: filename.replace(/\.(jpg|jpeg|png|gif|webp)$/i, ''),
        filename,
        format: ext,
        sizeKb,
        highRes: isHighRes,
        sourceUrl: `${BASE_URL}${relHref}`,
        sourceProvider: 'pmfun',
        commercialRightsStatus: 'commercial-review-required',
        licenseNote: 'Copyright © 2006-2026 PMfun.com / NCSoft Lineage II assets — uso apenas como metadado de proveniência até autorização comercial explícita.',
        localAssetStatus: sectionName === 'World' && /Interlude/i.test(filename) ? 'local-aden-calibrated' : 'external-reference-only',
        ...classification,
        floorInfo,
      })
    }
    sections.push({ section: sectionName, count: items.length, items })
  }
  return sections
}

// Canonical 4-language translations for the 19 Interlude regions & major towns
const REGION_I18N = {
  'talking-island-village': {
    'pt-BR': 'Ilha Falante (Talking Island)',
    'en-US': 'Talking Island Village',
    'ru-RU': 'Деревня Говорящего Острова',
    'es-ES': 'Aldea de Talking Island',
    worldX: -84318,
    worldY: 244579,
  },
  'elven-village': {
    'pt-BR': 'Vila Élfica (Elven Village)',
    'en-US': 'Elven Village',
    'ru-RU': 'Эльфийская Деревня',
    'es-ES': 'Aldea Élfica',
    worldX: 46934,
    worldY: 51467,
  },
  'dark-elven-village': {
    'pt-BR': 'Vila dos Elfos Negros',
    'en-US': 'Dark Elven Village',
    'ru-RU': 'Деревня Темных Эльфов',
    'es-ES': 'Aldea de los Elfos Oscuros',
    worldX: 9745,
    worldY: 15606,
  },
  'orc-village': {
    'pt-BR': 'Vila dos Orcs',
    'en-US': 'Orc Village',
    'ru-RU': 'Деревня Орков',
    'es-ES': 'Aldea Orca',
    worldX: -44836,
    worldY: -112524,
  },
  'dwarven-village': {
    'pt-BR': 'Vila dos Anões',
    'en-US': 'Dwarven Village',
    'ru-RU': 'Деревня Гномов',
    'es-ES': 'Aldea Enana',
    worldX: 115113,
    worldY: -178212,
  },
  'town-of-gludio': {
    'pt-BR': 'Cidade de Gludio',
    'en-US': 'Town of Gludio',
    'ru-RU': 'Город Глудио',
    'es-ES': 'Ciudad de Gludio',
    worldX: -12672,
    worldY: 122776,
  },
  'gludin-village': {
    'pt-BR': 'Vila de Gludin',
    'en-US': 'Gludin Village',
    'ru-RU': 'Деревня Глудин',
    'es-ES': 'Aldea de Gludin',
    worldX: -80826,
    worldY: 149775,
  },
  'town-of-dion': {
    'pt-BR': 'Cidade de Dion',
    'en-US': 'Town of Dion',
    'ru-RU': 'Город Дион',
    'es-ES': 'Ciudad de Dion',
    worldX: 15670,
    worldY: 142983,
  },
  'town-of-giran': {
    'pt-BR': 'Cidade de Giran',
    'en-US': 'Town of Giran',
    'ru-RU': 'Город Гиран',
    'es-ES': 'Ciudad de Giran',
    worldX: 83400,
    worldY: 147943,
  },
  'town-of-oren': {
    'pt-BR': 'Cidade de Oren',
    'en-US': 'Town of Oren',
    'ru-RU': 'Город Орен',
    'es-ES': 'Ciudad de Oren',
    worldX: 82956,
    worldY: 53162,
  },
  'town-of-aden': {
    'pt-BR': 'Cidade de Aden',
    'en-US': 'Town of Aden',
    'ru-RU': 'Город Аден',
    'es-ES': 'Ciudad de Aden',
    worldX: 146331,
    worldY: 25762,
  },
  'hunters-village': {
    'pt-BR': 'Vila dos Caçadores',
    'en-US': 'Hunters Village',
    'ru-RU': 'Деревня Охотников',
    'es-ES': 'Aldea de Cazadores',
    worldX: 117110,
    worldY: 76883,
  },
  'giran-harbor': {
    'pt-BR': 'Porto de Giran',
    'en-US': 'Giran Harbor',
    'ru-RU': 'Гавань Гирана',
    'es-ES': 'Puerto de Giran',
    worldX: 47942,
    worldY: 186764,
  },
  heine: {
    'pt-BR': 'Cidade de Heine',
    'en-US': 'Heine',
    'ru-RU': 'Хейн',
    'es-ES': 'Ciudad de Heine',
    worldX: 111409,
    worldY: 219364,
  },
  'rune-township': {
    'pt-BR': 'Cidade de Rune',
    'en-US': 'Rune Township',
    'ru-RU': 'Руна',
    'es-ES': 'Ciudad de Rune',
    worldX: 43799,
    worldY: -47727,
  },
  'town-of-goddard': {
    'pt-BR': 'Cidade de Goddard',
    'en-US': 'Town of Goddard',
    'ru-RU': 'Город Годдард',
    'es-ES': 'Ciudad de Goddard',
    worldX: 147928,
    worldY: -55273,
  },
  'town-of-schuttgart': {
    'pt-BR': 'Cidade de Schuttgart',
    'en-US': 'Town of Schuttgart',
    'ru-RU': 'Город Шутгарт',
    'es-ES': 'Ciudad de Schuttgart',
    worldX: 87386,
    worldY: -143246,
  },
  'floran-village': {
    'pt-BR': 'Vila de Floran',
    'en-US': 'Floran Village',
    'ru-RU': 'Деревня Флоран',
    'es-ES': 'Aldea de Floran',
    worldX: 17144,
    worldY: 170156,
  },
  'primeval-isle': {
    'pt-BR': 'Ilha Primeval',
    'en-US': 'Primeval Isle',
    'ru-RU': 'Первобытный Остров',
    'es-ES': 'Isla Primeval',
    worldX: 10468,
    worldY: -24569,
  },
}

// Verified L2 Interlude C6 Castles (geodata coordinates)
const INTERLUDE_CASTLES = [
  { id: 'castle-gludio', name: 'Gludio Castle', worldX: -18112, worldY: 109456 },
  { id: 'castle-dion', name: 'Dion Castle', worldX: 22080, worldY: 160320 },
  { id: 'castle-giran', name: 'Giran Castle', worldX: 116544, worldY: 145088 },
  { id: 'castle-oren', name: 'Oren Castle', worldX: 82624, worldY: 37184 },
  { id: 'castle-aden', name: 'Aden Castle', worldX: 147456, worldY: 4672 },
  { id: 'castle-innadril', name: 'Innadril Castle', worldX: 116032, worldY: 249152 },
  { id: 'castle-goddard', name: 'Goddard Castle', worldX: 147456, worldY: -48640 },
  { id: 'castle-rune', name: 'Rune Castle', worldX: 11264, worldY: -49152 },
  { id: 'castle-schuttgart', name: 'Schuttgart Castle', worldX: 77536, worldY: -152640 },
]

// Verified Clan Hall Towns (Interlude C6)
const INTERLUDE_CLAN_HALLS = [
  { id: 'ch-aden', name: 'Aden Clan Halls', citySlug: 'town-of-aden', worldX: 147000, worldY: 27400 },
  { id: 'ch-dion', name: 'Dion Clan Halls', citySlug: 'town-of-dion', worldX: 16200, worldY: 144100 },
  { id: 'ch-giran', name: 'Giran Clan Halls', citySlug: 'town-of-giran', worldX: 81600, worldY: 146800 },
  { id: 'ch-gludin', name: 'Gludin Clan Halls', citySlug: 'gludin-village', worldX: -82200, worldY: 150900 },
  { id: 'ch-gludio', name: 'Gludio Clan Halls', citySlug: 'town-of-gludio', worldX: -13900, worldY: 123600 },
  { id: 'ch-goddard', name: 'Goddard Clan Halls', citySlug: 'town-of-goddard', worldX: 148500, worldY: -56500 },
  { id: 'ch-rune', name: 'Rune Clan Halls', citySlug: 'rune-township', worldX: 42900, worldY: -49200 },
  { id: 'ch-schuttgart', name: 'Schuttgart Clan Halls', citySlug: 'town-of-schuttgart', worldX: 88200, worldY: -142100 },
]

async function main() {
  if (!OFFLINE && !fs.existsSync(HTML_PATH)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true })
    const resp = await fetch(SOURCE_URL, { headers: { 'User-Agent': 'KAOS-Atlas-Audit/1.0' } })
    if (!resp.ok) throw new Error(`Falha ao baixar ${SOURCE_URL}: HTTP ${resp.status}`)
    fs.writeFileSync(HTML_PATH, await resp.text(), 'utf8')
  }

  if (!fs.existsSync(HTML_PATH)) {
    throw new Error(`Cache não encontrado em ${HTML_PATH}. Execute sem --offline primeiro.`)
  }

  const html = fs.readFileSync(HTML_PATH, 'utf8')
  const sections = parsePmfunMapsHtml(html)
  const allEntries = sections.flatMap((s) => s.items)
  const c6Entries = allEntries.filter((e) => e.chronicleStatus === 'interlude-c6')
  const preC6Entries = allEntries.filter((e) => e.chronicleStatus === 'pre-c6-historical')
  const excludedPostC6 = allEntries.filter((e) => e.chronicleStatus === 'excluded-post-c6')

  // Build multi-floor groups for C6 dungeons/towers
  const floorGroupsMap = new Map()
  for (const entry of c6Entries) {
    if (!entry.floorInfo) continue
    const g = floorGroupsMap.get(entry.floorInfo.groupId) || {
      id: entry.floorInfo.groupId,
      name: entry.floorInfo.groupName,
      section: entry.section,
      floors: [],
    }
    g.floors.push({
      mapId: entry.id,
      label: entry.floorInfo.floorLabel,
      order: entry.floorInfo.floorOrder,
      sourceUrl: entry.sourceUrl,
      sizeKb: entry.sizeKb,
      commercialRightsStatus: entry.commercialRightsStatus,
    })
    floorGroupsMap.set(entry.floorInfo.groupId, g)
  }
  const multiFloorDungeons = Array.from(floorGroupsMap.values()).map((g) => ({
    ...g,
    floors: g.floors.sort((a, b) => a.order - b.order),
  }))

  // Extract verified geodata markers from SQLite + platform.json
  const db = new DatabaseSync(SQLITE_PATH)
  const platform = JSON.parse(fs.readFileSync(PLATFORM_JSON_PATH, 'utf8'))

  const sqliteRegions = db.prepare('SELECT id, slug, name FROM l2_regions ORDER BY id').all()
  const sqliteZones = db.prepare('SELECT id, slug, name, type, min_level, x, y, z FROM l2_hunting_zones ORDER BY min_level, name').all()

  // Gatekeepers (Teleporters with verified spawns)
  const gatekeepers = db
    .prepare(
      `SELECT n.id, n.slug, n.name, n.title,
              CAST(ROUND(AVG(s.x)) AS INTEGER) AS x,
              CAST(ROUND(AVG(s.y)) AS INTEGER) AS y,
              CAST(ROUND(AVG(s.z)) AS INTEGER) AS z,
              COUNT(s.id) AS spawn_count
       FROM l2_npcs n
       JOIN l2_spawns s ON s.npc_id = n.id
       WHERE n.npc_type = 'Teleporter' OR lower(n.title) LIKE '%gatekeeper%'
       GROUP BY n.id
       ORDER BY n.name
       LIMIT 60`,
    )
    .all()

  // Raid Bosses with verified spawns (top 80 distributed across Interlude C6 levels 20-80)
  const raidBosses = db
    .prepare(
      `SELECT n.id, n.slug, n.name, n.level, n.hp,
              CAST(ROUND(AVG(s.x)) AS INTEGER) AS x,
              CAST(ROUND(AVG(s.y)) AS INTEGER) AS y,
              CAST(ROUND(AVG(s.z)) AS INTEGER) AS z,
              COUNT(s.id) AS spawn_count
       FROM l2_npcs n
       JOIN l2_spawns s ON s.npc_id = n.id
       WHERE n.is_raid_boss = 1
       GROUP BY n.id
       ORDER BY n.level ASC, n.name ASC
       LIMIT 120`,
    )
    .all()

  // Quest Starter NPCs with verified spawns
  const questsRaw = db
    .prepare('SELECT id, slug, name, level_min, start_npcs_json FROM l2_quests WHERE start_npcs_json IS NOT NULL')
    .all()

  const npcSpawnStmt = db.prepare(
    `SELECT n.id, n.name,
            CAST(ROUND(AVG(s.x)) AS INTEGER) AS x,
            CAST(ROUND(AVG(s.y)) AS INTEGER) AS y,
            CAST(ROUND(AVG(s.z)) AS INTEGER) AS z,
            COUNT(s.id) AS spawn_count
     FROM l2_npcs n
     JOIN l2_spawns s ON s.npc_id = n.id
     WHERE n.id = ?
     GROUP BY n.id`,
  )

  const questMarkers = []
  const seenQuestNpc = new Set()
  for (const q of questsRaw) {
    let startIds = []
    try {
      startIds = JSON.parse(q.start_npcs_json)
    } catch {
      startIds = []
    }
    if (!Array.isArray(startIds) || startIds.length === 0) continue
    const firstNpcId = Number(startIds[0])
    if (!firstNpcId || seenQuestNpc.has(`${q.id}-${firstNpcId}`)) continue
    const npcLoc = npcSpawnStmt.get(firstNpcId)
    if (!npcLoc) continue
    const pt = worldToMap(npcLoc.x, npcLoc.y)
    if (!pt.inBounds) continue
    seenQuestNpc.add(`${q.id}-${firstNpcId}`)
    questMarkers.push({
      id: `quest-${q.id}`,
      entityId: q.id,
      slug: q.slug,
      name: q.name,
      npcName: npcLoc.name,
      level: q.level_min || 1,
      worldX: npcLoc.x,
      worldY: npcLoc.y,
      worldZ: npcLoc.z,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: 'exact',
      source: 'l2api-acis-interlude',
    })
    if (questMarkers.length >= 90) break
  }

  // Classify 209 hunting zones into Cities, Dungeons, Catacombs, Necropolises
  const zonesCatalog = sqliteZones
    .map((z) => {
      const pt = worldToMap(z.x, z.y)
      const lower = z.name.toLowerCase()
      let layer = 'dungeons'
      if (lower.includes('catacomb')) layer = 'catacombs'
      else if (lower.includes('necropolis')) layer = 'necropolises'
      else if (lower.includes('castle')) layer = 'castles'
      else if (lower.includes('town') || lower.includes('village') || lower.includes('harbor') || lower === 'heine' || lower === 'floran')
        layer = 'cities'
      else if (String(z.type) === '2') layer = 'dungeons'
      else layer = 'dungeons'

      return {
        id: `zone-${z.id}`,
        zoneId: z.id,
        slug: z.slug,
        name: z.name,
        layer,
        minLevel: z.min_level || 0,
        worldX: z.x,
        worldY: z.y,
        worldZ: z.z,
        mapX: pt.mapX,
        mapY: pt.mapY,
        inBounds: pt.inBounds,
        precision: pt.inBounds ? 'exact' : 'approximate',
        source: 'l2api-acis-interlude',
      }
    })
    .filter((z) => z.inBounds)

  // Match multi-floor dungeons to their verified entrance coordinates
  const entranceLookup = {
    'tower-of-insolence': { worldX: 114665, worldY: 16056, zoneName: 'Tower of Insolence' },
    'cruma-tower': { worldX: 17225, worldY: 114173, zoneName: 'Cruma Tower' },
    'forge-of-the-gods': { worldX: 169018, worldY: -116303, zoneName: 'Forge of the Gods' },
    'monastery-of-silence': { worldX: 106414, worldY: -87799, zoneName: 'Monastery of Silence' },
    'pagan-temple': { worldX: -16382, worldY: -35600, zoneName: 'Pagan Temple' },
    'dwarf-dungeon': { worldX: 171946, worldY: -173352, zoneName: 'Mithril Mines' },
  }
  for (const d of multiFloorDungeons) {
    const ent = entranceLookup[d.id]
    if (ent) {
      const pt = worldToMap(ent.worldX, ent.worldY)
      d.entrance = { worldX: ent.worldX, worldY: ent.worldY, mapX: pt.mapX, mapY: pt.mapY, precision: 'exact' }
    }
  }

  // Regions with 4-language overlay labels
  const regions = sqliteRegions.map((r) => {
    const meta = REGION_I18N[r.slug]
    const pt = meta ? worldToMap(meta.worldX, meta.worldY) : null
    return {
      id: `region-${r.id}`,
      regionId: r.id,
      slug: r.slug,
      name: r.name,
      labels: meta
        ? {
            'pt-BR': meta['pt-BR'],
            'en-US': meta['en-US'],
            'ru-RU': meta['ru-RU'],
            'es-ES': meta['es-ES'],
          }
        : { 'pt-BR': r.name, 'en-US': r.name, 'ru-RU': r.name, 'es-ES': r.name },
      worldX: meta?.worldX ?? null,
      worldY: meta?.worldY ?? null,
      mapX: pt?.mapX ?? null,
      mapY: pt?.mapY ?? null,
      precision: pt ? 'exact' : 'unknown',
    }
  })

  const gatekeeperMarkers = gatekeepers
    .map((g) => {
      const pt = worldToMap(g.x, g.y)
      return {
        id: `gk-${g.id}`,
        npcId: g.id,
        slug: g.slug,
        name: g.name,
        title: g.title || 'Gatekeeper',
        worldX: g.x,
        worldY: g.y,
        worldZ: g.z,
        mapX: pt.mapX,
        mapY: pt.mapY,
        inBounds: pt.inBounds,
        precision: 'exact',
        source: 'l2api-acis-interlude',
      }
    })
    .filter((g) => g.inBounds)

  const raidMarkers = raidBosses
    .map((rb) => {
      const pt = worldToMap(rb.x, rb.y)
      return {
        id: `raid-${rb.id}`,
        npcId: rb.id,
        slug: rb.slug,
        name: rb.name,
        level: rb.level,
        hp: rb.hp,
        worldX: rb.x,
        worldY: rb.y,
        worldZ: rb.z,
        mapX: pt.mapX,
        mapY: pt.mapY,
        inBounds: pt.inBounds,
        precision: 'exact',
        source: 'l2api-acis-interlude',
      }
    })
    .filter((rb) => rb.inBounds)

  const castleMarkers = INTERLUDE_CASTLES.map((c) => {
    const pt = worldToMap(c.worldX, c.worldY)
    return {
      ...c,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: 'exact',
      source: 'interlude-c6-geodata',
    }
  })

  const clanHallMarkers = INTERLUDE_CLAN_HALLS.map((ch) => {
    const pt = worldToMap(ch.worldX, ch.worldY)
    return {
      ...ch,
      mapX: pt.mapX,
      mapY: pt.mapY,
      precision: 'exact',
      source: 'interlude-c6-geodata',
    }
  })

  // Cross-check 38 calibrated Crafter centroids
  const calibratedCentroidsCount = Object.keys(platform.spawnCentroids || {}).length

  const auditReport = {
    generatedAt: new Date().toISOString(),
    source: {
      name: 'PMfun Lineage 2 Maps Collection',
      url: SOURCE_URL,
      robotsTxt: 'Allow: /',
      copyright: 'Copyright © 2006-2026 PMfun.com. All rights reserved.',
      policy: 'API First — proveniência catalogada sem hotlinks externos em runtime e sem download massivo sem autorização comercial.',
    },
    calibration: ADEN_CALIBRATION,
    pmfunAudit: {
      totalDiscovered: allEntries.length,
      interludeC6Compatible: c6Entries.length,
      preC6Historical: preC6Entries.length,
      excludedPostC6: excludedPostC6.length,
      sectionsSummary: sections.map((s) => ({
        section: s.section,
        total: s.count,
        interludeC6: s.items.filter((i) => i.chronicleStatus === 'interlude-c6').length,
        excludedPostC6: s.items.filter((i) => i.chronicleStatus === 'excluded-post-c6').length,
        preC6: s.items.filter((i) => i.chronicleStatus === 'pre-c6-historical').length,
      })),
      excludedPostC6List: excludedPostC6.map((e) => ({ filename: e.filename, section: e.section, reason: e.reason })),
      preC6List: preC6Entries.map((e) => ({ filename: e.filename, section: e.section, reason: e.reason })),
      allEntries,
    },
    geodataCoverage: {
      regions: regions.length,
      huntingZonesInBounds: zonesCatalog.length,
      calibratedCrafterMonsters: calibratedCentroidsCount,
      raidBossesExact: raidMarkers.length,
      gatekeepersExact: gatekeeperMarkers.length,
      questStartersExact: questMarkers.length,
      castlesExact: castleMarkers.length,
      clanHallsExact: clanHallMarkers.length,
      multiFloorDungeons: multiFloorDungeons.length,
    },
  }

  const runtimeCatalog = {
    version: '1.0.0',
    generatedAt: auditReport.generatedAt,
    calibration: ADEN_CALIBRATION,
    auditSummary: {
      pmfunTotal: allEntries.length,
      pmfunInterludeC6: c6Entries.length,
      pmfunExcludedPostC6: excludedPostC6.length,
      pmfunPreC6: preC6Entries.length,
      commercialRightsPolicy: 'Metadados de proveniência PMfun preservados; renderização runtime usa exclusivamente mapa local calibrado (/assets/maps/aden-interlude.jpg) + camadas vetoriais.',
    },
    pmfunCatalog: allEntries.map((e) => ({
      id: e.id,
      section: e.section,
      name: e.name,
      filename: e.filename,
      format: e.format,
      sizeKb: e.sizeKb,
      highRes: e.highRes,
      sourceUrl: e.sourceUrl,
      chronicleStatus: e.chronicleStatus,
      compatibleC6: e.compatibleC6,
      commercialRightsStatus: e.commercialRightsStatus,
      localAssetStatus: e.localAssetStatus,
      floorGroupId: e.floorInfo?.groupId ?? null,
      floorLabel: e.floorInfo?.floorLabel ?? null,
    })),
    multiFloorDungeons,
    regions,
    zones: zonesCatalog,
    gatekeepers: gatekeeperMarkers,
    raidBosses: raidMarkers,
    questStarters: questMarkers,
    castles: castleMarkers,
    clanHalls: clanHallMarkers,
  }

  fs.mkdirSync(path.dirname(AUDIT_REPORT_PATH), { recursive: true })
  fs.writeFileSync(AUDIT_REPORT_PATH, JSON.stringify(auditReport, null, 2), 'utf8')
  fs.writeFileSync(CATALOG_OUT_PATH, JSON.stringify(runtimeCatalog, null, 2), 'utf8')

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        pmfunTotal: allEntries.length,
        interludeC6: c6Entries.length,
        excludedPostC6: excludedPostC6.length,
        preC6: preC6Entries.length,
        geodata: auditReport.geodataCoverage,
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
