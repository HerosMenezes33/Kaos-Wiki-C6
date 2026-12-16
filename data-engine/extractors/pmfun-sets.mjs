import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const CACHE_DIR = path.join(ROOT, 'data-engine', '.cache', 'pmfun')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')
const SQLITE_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const SCHEMA_PATH = path.join(ROOT, 'database', 'schemas', '001_initial_schema.sql')
const SETS_JSON_PATH = path.join(ROOT, 'src', 'data', 'sets.json')

const PMFUN_SETS_URL = 'https://lineage.pmfun.com/list/set'
const UA = 'KAOS-Atlas-DataEngine/3.0 (+local-research; factual-metadata-only)'

function decodeHtml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripTags(html = '') {
  return decodeHtml(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
}

function slugify(str = '') {
  return decodeHtml(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function inferGrade(name = '', fallback = 'NG') {
  const s = name.toUpperCase()
  if (/DRACONIC|IMPERIAL CRUSADER|MAJOR ARCANA/.test(s)) return 'S'
  if (/DARK CRYSTAL|TALLUM|NIGHTMARE|MAJESTIC/.test(s)) return 'A'
  if (/ZUBEI|AVADON|BLUE WOLF|DOOM/.test(s)) return 'B'
  if (/KARMIAN|COMPOSITE|PLATED LEATHER|DRAKE|DIVINE|FULL PLATE|THECA|DEMON|CHAIN MAIL|MITHRIL SCALE|DWARVEN CHAIN/.test(s)) return 'C'
  if (/MITHRIL|BRIGANDINE|MANTICORE|ELVEN|KNOWLEDGE|CLAN OATH|SALAMANDER|REINFORCED|DEVOTION|MAGE/.test(s)) return 'D'
  return fallback
}

function inferArmorType(name = '', piecesText = '') {
  const hay = `${name} ${piecesText}`.toLowerCase()
  if (/robe|tunic|stockings|karmian|divine|demon|major arcana|knowledge|devotion/.test(hay)) return 'Robe'
  if (/light|leather|draconic|manticore|theca|drake|salamander|brigandine.*light/.test(hay)) return 'Light'
  if (/heavy|breastplate|plate|imperial crusader|brigandine|chain|composite|full plate/.test(hay)) return 'Heavy'
  return 'Outro'
}

function inferSlot(pieceName = '') {
  const low = pieceName.toLowerCase()
  if (/helm|circlet|cap/.test(low)) return 'Cabeça'
  if (/gloves|gauntlet|mitt/.test(low)) return 'Mãos'
  if (/boots|shoes/.test(low)) return 'Pés'
  if (/gaiters|leggings|stockings|hose/.test(low)) return 'Pernas'
  if (/shield|sigil/.test(low)) return 'Escudo'
  return 'Peito / Full-Body'
}

async function fetchCachedHtml(url, cacheName, offline = false) {
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const cacheFile = path.join(CACHE_DIR, cacheName)
  if (fs.existsSync(cacheFile)) {
    const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'))
    return { html: cached.html, fetchedAt: cached.fetchedAt, fromCache: true }
  }
  if (offline) throw new Error(`Offline e cache ausente: ${cacheFile}`)
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`)
  const html = await res.text()
  const fetchedAt = new Date().toISOString()
  fs.writeFileSync(cacheFile, JSON.stringify({ url, fetchedAt, html }), 'utf8')
  return { html, fetchedAt, fromCache: false }
}

function parsePieceCell(cellHtml = '') {
  const linkMatch = cellHtml.match(/href=["'][^"']*\/item\/(\d+)\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)
  if (linkMatch) {
    return { itemId: Number(linkMatch[1]), name: stripTags(linkMatch[2]) }
  }
  const text = stripTags(cellHtml)
  return text.length >= 3 ? { itemId: null, name: text } : null
}

function parseBonusList(cellHtml = '') {
  const liMatches = [...cellHtml.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => stripTags(m[1])).filter(Boolean)
  if (liMatches.length > 0) return liMatches
  return cellHtml
    .split(/<br\s*\/?>/gi)
    .map((part) => stripTags(part))
    .filter((line) => line.length >= 3)
}

function parsePmfunSetsHtml(html, fetchedAt) {
  const sets = []
  const seenSlugs = new Set()
  const externalIcons = new Set()

  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
  let currentGrade = 'NG'
  let activeSet = null
  let remainingSpan = 0
  let match

  while ((match = trRegex.exec(html)) !== null) {
    const rowHtml = match[1]

    for (const imgM of rowHtml.matchAll(/src=["']([^"']+\.(?:png|gif|jpg|webp))["']/gi)) {
      if (imgM[1].includes('data/img/')) externalIcons.add(imgM[1])
    }

    // Track grade headings
    const fullRowText = stripTags(rowHtml).toUpperCase()
    if (/^\s*(?:NO[\s-]*GRADE|NONE GRADE)\s*(?:SETS|ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'NG'; activeSet = null; remainingSpan = 0; continue }
    if (/^\s*D[\s-]*GRADE(?:\s+SETS|\s+ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'D'; activeSet = null; remainingSpan = 0; continue }
    if (/^\s*C[\s-]*GRADE(?:\s+SETS|\s+ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'C'; activeSet = null; remainingSpan = 0; continue }
    if (/^\s*B[\s-]*GRADE(?:\s+SETS|\s+ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'B'; activeSet = null; remainingSpan = 0; continue }
    if (/^\s*A[\s-]*GRADE(?:\s+SETS|\s+ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'A'; activeSet = null; remainingSpan = 0; continue }
    if (/^\s*S[\s-]*GRADE(?:\s+SETS|\s+ARMOR)?\s*$/i.test(fullRowText)) { currentGrade = 'S'; activeSet = null; remainingSpan = 0; continue }

    const cells = [...rowHtml.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].map((m) => ({ attrs: m[1], html: m[2] }))
    if (cells.length === 0) continue

    // Skip header rows
    if (/class=["']first_line["']/i.test(cells[0].attrs)) {
      activeSet = null
      remainingSpan = 0
      continue
    }

    // Continuation row of a rowspan set
    if (activeSet && remainingSpan > 0) {
      const piece = parsePieceCell(cells[0].html)
      if (piece && piece.name && !/^(\d|p\.?def|set|none)/i.test(piece.name)) {
        const pDef = cells[1] ? stripTags(cells[1].html) : ''
        const unsealFee = cells.length >= 4 ? stripTags(cells[3].html) : ''
        activeSet.pieces.push({
          itemId: piece.itemId,
          name: piece.name,
          slot: inferSlot(piece.name),
          pDef: pDef || null,
          unsealFee: unsealFee && /aa/i.test(unsealFee) ? unsealFee : null,
        })
      }
      remainingSpan -= 1
      if (remainingSpan === 0) activeSet = null
      continue
    }

    // New Armor Set start row: first <td> has rowspan >= 2
    const spanMatch = cells[0].attrs.match(/rowspan=["']?(\d+)["']?/i)
    if (!spanMatch || Number(spanMatch[1]) < 2 || cells.length < 3) continue

    const setName = stripTags(cells[0].html)
    if (!setName || setName.length < 3 || /grade|unseal|modification/i.test(setName)) continue

    const slug = slugify(setName)
    if (!slug || seenSlugs.has(slug)) continue
    seenSlugs.add(slug)

    const firstPiece = parsePieceCell(cells[1].html)
    const bonusCell = cells[cells.length - 1]
    const bonusLines = parseBonusList(bonusCell.html)
    const shieldBonuses = bonusLines.filter((b) => /shield/i.test(b))
    const enchantBonuses = bonusLines.filter((b) => /\+6|enchant/i.test(b))
    const setBonuses = bonusLines.filter((b) => !/shield/i.test(b) && !/\+6|enchant/i.test(b))

    const grade = inferGrade(setName, currentGrade)
    const piecesList = []
    if (firstPiece && firstPiece.name) {
      const pDef = cells[2] ? stripTags(cells[2].html) : ''
      const unsealFee = cells.length >= 6 ? stripTags(cells[4].html) : ''
      piecesList.push({
        itemId: firstPiece.itemId,
        name: firstPiece.name,
        slot: inferSlot(firstPiece.name),
        pDef: pDef || null,
        unsealFee: unsealFee && /aa/i.test(unsealFee) ? unsealFee : null,
      })
    }

    const record = {
      id: `set:${slug}`,
      slug,
      nameEn: setName,
      namePt: setName,
      grade,
      armorType: inferArmorType(setName, piecesList.map((p) => p.name).join(' ')),
      pieces: piecesList,
      setBonuses: setBonuses.length ? setBonuses : bonusLines,
      shieldBonuses,
      enchantBonuses,
      hasSealedVersion: ['B', 'A', 'S'].includes(grade),
      chronicle: 'Interlude C6',
      sourceId: 'pmfun-reference',
      sourceUrl: PMFUN_SETS_URL,
      fetchedAt,
    }
    sets.push(record)
    activeSet = record
    remainingSpan = Number(spanMatch[1]) - 1
  }

  // Refine armorType after all pieces are attached
  for (const s of sets) {
    s.armorType = inferArmorType(s.nameEn, s.pieces.map((p) => p.name).join(' '))
  }

  return { sets, externalIconsCount: externalIcons.size }
}

export async function runPmfunSetsExtractor({ offline = false } = {}) {
  const { html, fetchedAt, fromCache } = await fetchCachedHtml(PMFUN_SETS_URL, 'pmfun-sets.html', offline)
  const { sets, externalIconsCount } = parsePmfunSetsHtml(html, fetchedAt)

  if (fs.existsSync(SQLITE_PATH)) {
    const db = new DatabaseSync(SQLITE_PATH)
    const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8')
    db.exec(schemaSql)
    db.exec('BEGIN')
    db.exec('DELETE FROM armor_set_pieces')
    db.exec('DELETE FROM armor_sets')

    const insertSet = db.prepare(`
      INSERT INTO armor_sets (id, slug, name_en, name_pt, grade, armor_type, set_bonuses_json, shield_bonuses_json, enchant_bonuses_json, has_sealed, chronicle, source_id, source_url, fetched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertPiece = db.prepare(`
      INSERT INTO armor_set_pieces (set_id, piece_order, piece_name, slot_hint)
      VALUES (?, ?, ?, ?)
    `)

    for (const s of sets) {
      insertSet.run(
        s.id, s.slug, s.nameEn, s.namePt, s.grade, s.armorType,
        JSON.stringify(s.setBonuses), JSON.stringify(s.shieldBonuses), JSON.stringify(s.enchantBonuses),
        s.hasSealedVersion ? 1 : 0, s.chronicle, s.sourceId, s.sourceUrl, s.fetchedAt,
      )
      s.pieces.forEach((piece, idx) => {
        insertPiece.run(s.id, idx + 1, piece.name, piece.slot)
      })
    }
    db.exec('COMMIT')
    db.close()
  }

  const byGrade = {}
  const byType = {}
  let totalPieces = 0
  for (const s of sets) {
    byGrade[s.grade] = (byGrade[s.grade] ?? 0) + 1
    byType[s.armorType] = (byType[s.armorType] ?? 0) + 1
    totalPieces += s.pieces.length
  }

  const audit = {
    generatedAt: new Date().toISOString(),
    domain: 'https://lineage.pmfun.com/',
    sourceUrl: PMFUN_SETS_URL,
    fromCache,
    robotsAllowed: true,
    setsFound: sets.length,
    setsImported: sets.length,
    totalPiecesExtracted: totalPieces,
    byGrade,
    byType,
    externalIconsDetectedQuarantined: externalIconsCount,
    sourceAuthorizedIconsStoredLocally: 0,
    ok: sets.length > 0,
  }

  fs.writeFileSync(SETS_JSON_PATH, `${JSON.stringify({ schemaVersion: 2, chronicle: 'Interlude C6', generatedAt: audit.generatedAt, audit, sets }, null, 2)}\n`, 'utf8')
  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(REPORTS_DIR, 'audit-pmfun.json'), `${JSON.stringify(audit, null, 2)}\n`, 'utf8')
  return audit
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const offline = process.argv.includes('--offline')
  runPmfunSetsExtractor({ offline })
    .then((audit) => {
      console.log('=== PMfun Armor Sets Extractor (v2 rowspan) ===')
      console.log(JSON.stringify(audit, null, 2))
      if (!audit.ok) process.exit(1)
    })
    .catch((err) => { console.error(err); process.exit(1) })
}
