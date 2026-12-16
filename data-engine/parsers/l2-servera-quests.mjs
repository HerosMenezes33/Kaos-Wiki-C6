import { L2_SERVERA_CATEGORY_MAP } from '../sources/registry.mjs'

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#8211;': '–',
  '&#8212;': '—',
  '&#8217;': "'",
  '&#8220;': '"',
  '&#8221;': '"',
  '&nbsp;': ' ',
  '&laquo;': '"',
  '&raquo;': '"',
}

export function decodeHtml(value = '') {
  return value
    .replace(/&(?:amp|lt|gt|quot|#039|#8211|#8212|#8217|#8220|#8221|nbsp|laquo|raquo);/g, (match) => HTML_ENTITIES[match] ?? match)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim()
}

export function stripHtml(html = '') {
  return decodeHtml(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
}

export function slugify(value = '') {
  return decodeHtml(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function cleanQuestName(rawTitle = '') {
  let name = decodeHtml(rawTitle)
  name = name
    .replace(/^The\s+"([^"]+)"\s+quest.*$/i, '$1')
    .replace(/^Quest\s+[«"']?([^»"':–—-]+)[»"']?.*$/i, '$1')
    .replace(/\s*\(quest\s*(?:No\.?|#|№)\s*\d+\)\s*$/i, '')
    .replace(/\s*[–—-]\s*Quest\s*(?:No\.?|#|№)?\s*\d+.*$/i, '')
    .replace(/\s+Quest\s*[–—:-]\s*.*$/i, '')
    .replace(/\s+Quest\s*\([^)]*\)\s*$/i, '')
    .replace(/\s+quest\s+for\s+.*$/i, '')
    .replace(/\s+quest$/i, '')
    .replace(/^["'«]+|["'»]+$/g, '')
    .trim()
  return name || decodeHtml(rawTitle)
}

function extractQuestNumber(slug = '', title = '', plainText = '') {
  const fromSlug = slug.match(/-(\d{1,4})$/)
  if (fromSlug) {
    const n = Number(fromSlug[1])
    if (n >= 1 && n <= 999) return n
  }
  const fromTitle = title.match(/(?:No\.?|№|#)\s*(\d{1,4})\b/i)
  if (fromTitle) return Number(fromTitle[1])
  const fromText = plainText.slice(0, 500).match(/Quest\s*(?:No\.?|№|#)\s*(\d{1,4})\b/i)
  if (fromText) return Number(fromText[1])
  return null
}

function extractLevelRange(plainText = '', categories = []) {
  const head = plainText.slice(0, 1800)
  const rangeMatch = head.match(/(?:Required\s+level|level\s+range|for\s+levels?|marked\s+for)\s*:?\s*(\d{1,2})\s*[–—-]\s*(\d{1,2})/i)
  if (rangeMatch) {
    const min = Number(rangeMatch[1])
    const max = Number(rangeMatch[2])
    if (min >= 1 && min <= 80 && max >= min && max <= 85) return { minLevel: min, maxLevel: max }
  }
  const minPatterns = [
    /Required\s+level\s*:?\s*(\d{1,2})\+?/i,
    /Minimum\s+level[^0-9]{0,55}(\d{1,2})\b/i,
    /available\s+from\s+level\s+(\d{1,2})\b/i,
    /Level\s+(\d{1,2})\s+and\s+above/i,
    /from\s+level\s+(\d{1,2})\b/i,
  ]
  for (const pattern of minPatterns) {
    const match = head.match(pattern)
    if (match) {
      const level = Number(match[1])
      if (level >= 1 && level <= 80) return { minLevel: level, maxLevel: null }
    }
  }
  if (categories.includes(79)) return { minLevel: 19, maxLevel: null }
  if (categories.includes(81) || categories.includes(130)) return { minLevel: 35, maxLevel: null }
  if (categories.includes(85)) return { minLevel: 76, maxLevel: null }
  return { minLevel: null, maxLevel: null }
}

function extractCategory(categories = [], title = '', slug = '') {
  const hay = `${title} ${slug}`.toLowerCase()
  if (/noblesse|possessor of a precious soul/.test(hay)) return 'Noblesse'
  if (/subclass|fate'?s whisper|mimir'?s elixir/.test(hay)) return 'Subclass'
  if (/3\s*(?:in|x|в)\s*1|three\s*in\s*one|3x1|good work'?s reward/.test(hay)) return 'Quests 3x1'
  const priority = [95, 93, 94, 79, 81, 130, 85, 97, 96, 98, 89, 90, 1]
  for (const id of priority) {
    if (categories.includes(id) && L2_SERVERA_CATEGORY_MAP[id]) {
      return L2_SERVERA_CATEGORY_MAP[id]
    }
  }
  return 'Quests Gerais'
}

function extractRace(plainText = '', categories = []) {
  const head = plainText.slice(0, 1200)
  const idx = head.search(/Available\s+to\s+races?\s*:?/i)
  if (idx >= 0) {
    const slice = head.slice(idx, idx + 120).replace(/^Available\s+to\s+races?\s*:?\s*/i, '')
    const raw = slice.split(/\s+(?:Type|Starting|Required|Walkthrough)\b|\./i)[0].trim()
    if (/all\s+races/i.test(raw)) return 'Todas as raças'
    if (/human/i.test(raw) && !/dark/i.test(raw) && !/elf/i.test(raw)) return 'Humanos'
    if (/dark\s*elf/i.test(raw)) return 'Elfos Negros'
    if (/elf/i.test(raw)) return 'Elfos'
    if (/orc/i.test(raw)) return 'Orcs'
    if (/dwarf|dwarves/i.test(raw)) return 'Anões'
    if (raw.length > 0 && raw.length <= 40) return raw
  }
  if (categories.includes(98)) return 'Humanos'
  if (categories.includes(90)) return 'Elfos Negros'
  if (categories.includes(89)) return 'Elfos'
  return 'Todas as raças'
}

function extractRepeatable(plainText = '') {
  const head = plainText.slice(0, 1800)
  if (/non-?repeatable|one-?time|single\s+completion|completed\s+only\s+once/i.test(head)) return false
  if (/repeatable|repeated\s+an\s+infinite|repeat\s+as\s+many\s+times|multiple\s+times/i.test(head)) return true
  return false
}

function extractStartingNpcAndLocation(plainText = '', linkedEntities = { npcs: [], locations: [] }) {
  const head = plainText.slice(0, 1600)
  let npcName = null
  let locationName = null

  const idx = head.search(/Starting\s+NPC\s*:?/i)
  if (idx >= 0) {
    const slice = head.slice(idx, idx + 140).replace(/^Starting\s+NPC\s*:?\s*/i, '')
    const raw = slice.split(/\s+(?:Available|Requirements|Type|Walkthrough|Contribution|Reward)\b/i)[0].trim()
    const paren = raw.match(/^([^(]{2,60})\(([^)]{2,60})\)/)
    if (paren) {
      npcName = paren[1].trim().replace(/[-–—]+$/, '').trim()
      locationName = paren[2].trim()
    } else if (raw.length >= 2) {
      npcName = raw.replace(/[-–—]+$/, '').trim()
    }
  }

  if (!npcName && linkedEntities.npcs.length > 0) {
    npcName = linkedEntities.npcs[0].name
  }
  if (!locationName && linkedEntities.locations.length > 0) {
    locationName = linkedEntities.locations[0].name
  }
  if (npcName && npcName.length > 60) npcName = npcName.slice(0, 60).trim()
  if (locationName && locationName.length > 60) locationName = locationName.slice(0, 60).trim()

  return { npcName, locationName }
}

function extractInternalLinks(html = '') {
  const npcs = []
  const monsters = []
  const items = []
  const locations = []
  const seen = new Set()

  const linkRegex = /<a\b[^>]*href=["'](https?:\/\/l2-servera\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let match
  while ((match = linkRegex.exec(html)) !== null) {
    const url = match[1]
    const label = stripHtml(match[2]).replace(/[,.;:]+$/, '').trim()
    if (!label || label.length < 2 || label.length > 80) continue
    const key = `${url}|${label.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)

    const itemMatch = url.match(/\/wiki\/items\/([a-z0-9-]+?)-(\d+)\/?$/i)
    if (itemMatch) {
      items.push({ gameId: Number(itemMatch[2]), slug: itemMatch[1], name: label, sourceUrl: url })
      continue
    }

    const locMatch = url.match(/\/wiki\/locations\/([a-z0-9-]+)\/?$/i)
    if (locMatch) {
      locations.push({ slug: locMatch[1], name: label, sourceUrl: url })
      continue
    }

    const entityIdMatch = url.match(/\/kategorii\/(?:[^/]+\/)*([a-z0-9-]+?)-(\d{5})\/?$/i)
    if (entityIdMatch) {
      const gameId = Number(entityIdMatch[2])
      const slug = entityIdMatch[1]
      if (gameId >= 20000 && gameId <= 29999) {
        monsters.push({ gameId, slug, name: label, sourceUrl: url })
      } else if (gameId >= 30000 && gameId <= 39999) {
        npcs.push({ gameId, slug, name: label, sourceUrl: url })
      }
    }
  }

  return { npcs, monsters, items, locations }
}

function extractRewardsSummary(plainText = '', linkedItems = []) {
  const rewards = []
  const seen = new Set()
  const head = plainText.slice(0, 1600)

  if (/\bancient\s+adena\b/i.test(head)) {
    rewards.push({ name: 'Ancient Adena', type: 'currency', guaranteed: true })
    seen.add('ancient adena')
  } else if (/\badena\b/i.test(head)) {
    rewards.push({ name: 'Adena', type: 'currency', guaranteed: true })
    seen.add('adena')
  }

  for (const item of linkedItems.slice(0, 8)) {
    const key = item.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const isRecipe = /recipe/i.test(item.name)
    const isScroll = /enchant|scroll/i.test(item.name)
    rewards.push({
      name: item.name,
      gameId: item.gameId,
      slug: item.slug,
      type: isRecipe ? 'recipe' : isScroll ? 'enchant' : 'item',
      guaranteed: false,
    })
  }

  return rewards
}

function buildNonVerifiableFallbackStub({ npcName, locationName }) {
  // NOTA DE GOVERNANÇA KAOS 9.0:
  // Roteiros genéricos NUNCA contam como guia jogável verificado.
  // As etapas reais de cada quest são reconciliadas a partir de questname.json + aCis + fichas individuais
  // em data-engine/extractors/reconcile-quests-90.mjs.
  return [
    {
      stepOrder: 1,
      titlePt: 'Lacuna: etapas detalhadas pendentes de reconciliação',
      summaryPt: npcName
        ? `NPC inicial identificado: ${npcName}${locationName ? ` (${locationName})` : ''}. Utilize reconcile-quests-90.mjs para cruzar com as etapas estruturadas C6.`
        : 'Etapas estruturadas pendentes de cruzamento em reconcile-quests-90.mjs.',
      isGenericStub: true,
    },
  ]
}

export function parseL2ServeraQuestPost(post, fetchedAt) {
  const rawTitle = post.title?.rendered ?? post.slug ?? ''
  const html = post.content?.rendered ?? ''
  const plainText = stripHtml(html)
  const categories = Array.isArray(post.categories) ? post.categories : []

  const nameEn = cleanQuestName(rawTitle)
  const gameQuestId = extractQuestNumber(post.slug, rawTitle, plainText)
  const { minLevel, maxLevel } = extractLevelRange(plainText, categories)
  const category = extractCategory(categories, rawTitle, post.slug)
  const raceRestriction = extractRace(plainText, categories)
  const repeatable = extractRepeatable(plainText)
  const linked = extractInternalLinks(html)
  const { npcName, locationName } = extractStartingNpcAndLocation(plainText, linked)
  const rewards = extractRewardsSummary(plainText, linked.items)
  const steps = buildNonVerifiableFallbackStub({
    npcName,
    locationName,
  })

  const canonicalSlug = slugify(nameEn) || post.slug
  const summaryParts = [
    `Quest de Lineage II Interlude (${category})`,
    minLevel ? `a partir do nível ${minLevel}${maxLevel ? `–${maxLevel}` : ''}` : 'sem nível mínimo fixo registrado',
    repeatable ? 'repetível' : 'execução única',
  ]
  if (npcName) summaryParts.push(`iniciada com ${npcName}${locationName ? ` (${locationName})` : ''}`)

  return {
    sourcePostId: post.id,
    gameQuestId,
    slug: canonicalSlug,
    nameEn,
    namePt: nameEn,
    category,
    minLevel,
    maxLevel,
    repeatable,
    raceRestriction,
    startingNpc: npcName ? { name: npcName, gameId: linked.npcs[0]?.gameId ?? null, slug: slugify(npcName) } : null,
    startingLocation: locationName ? { name: locationName, slug: slugify(locationName) } : null,
    summaryPt: `${summaryParts.join(', ')}.`,
    steps,
    linkedNpcs: linked.npcs,
    linkedMonsters: linked.monsters,
    linkedItems: linked.items,
    linkedLocations: linked.locations,
    rewards,
    chronicle: 'Interlude',
    licenseStatus: 'factual-metadata-only',
    sourceId: 'l2-servera',
    sourceUrl: post.link || `https://l2-servera.com/en/kategorii/quests/${post.slug}/`,
    fetchedAt,
  }
}
