import mechanicsJson from '../data/mechanics.json'
import { allItems, allMonsters, atlasDatabase, platformBundle } from '../services/platformData'
import { allArmorSets } from '../services/setsData'
import { structuredDb } from '../services/structuredDbData'
import { buildRoute } from './router'
import type { PrivateCompanionState } from './companionStorage'

export type SearchEntityKind =
  | 'Recipe'
  | 'Armor Set'
  | 'Peça de Set'
  | 'Quest'
  | 'Monstro'
  | 'Item'
  | 'Classe'
  | 'Skill'
  | 'Localização'
  | 'Região'
  | 'Henna'
  | 'Raid Boss'
  | 'Mecânica'
  | 'Ferramenta'
  | 'Objetivo Privado'

export type MatchStrategy = 'exact-id' | 'exact-name' | 'prefix' | 'synonym' | 'structured' | 'token' | 'fuzzy'

export interface SearchDocument {
  id: string
  gameId?: number | null
  kind: SearchEntityKind
  title: string
  subtitle: string
  route: string
  icon?: string | null
  grade?: string | null
  armorType?: string | null
  level?: number | null
  searchableText: string
  attributesText: string
  privacy: 'public' | 'private'
  actionLabel?: string
  actionRoute?: string
}

export interface SearchHit extends SearchDocument {
  score: number
  strategy: MatchStrategy
  matchedTerms: string[]
}

export interface SmartSearchOptions {
  kindFilter?: SearchEntityKind | ''
  gradeFilter?: string
  includePrivate?: boolean
  privateState?: PrivateCompanionState | null
  limit?: number
}

export interface SmartSearchResponse {
  query: string
  normalizedQuery: string
  expandedQuery: string | null
  didYouMean: string | null
  primaryStrategy: MatchStrategy
  totalMatches: number
  durationMs: number
  hits: SearchHit[]
}

interface MechanicsLight {
  articles: Array<{
    id: string
    slug: string
    titlePt: string
    titleEn: string
    topic: string
    summaryPt: string
    interludeCompatibility: string
    localImagePath: string
  }>
}

const mechanicsData = mechanicsJson as MechanicsLight

const SYNONYM_MAP: Record<string, string> = {
  ssd: 'soulshot d-grade',
  ssc: 'soulshot c-grade',
  ssb: 'soulshot b-grade',
  ssa: 'soulshot a-grade',
  sss: 'soulshot s-grade',
  'soulshot d': 'soulshot d-grade',
  'soulshot c': 'soulshot c-grade',
  'soulshot b': 'soulshot b-grade',
  'soulshot a': 'soulshot a-grade',
  'soulshot s': 'soulshot s-grade',
  bssd: 'blessed spiritshot d-grade',
  bssc: 'blessed spiritshot c-grade',
  bssb: 'blessed spiritshot b-grade',
  bssa: 'blessed spiritshot a-grade',
  bsss: 'blessed spiritshot s-grade',
  bw: 'blue wolf',
  dc: 'dark crystal',
  ic: 'imperial crusader',
  ma: 'major arcana',
  dmp: 'durable metal plate',
  hgs: 'high grade suede',
  cbp: 'coarse bone powder',
  vop: 'varnish of purity',
  rb: 'raid boss',
  sub: 'subclass',
  nobless: 'noblesse',
  'casting speed': 'cast spd casting',
  'cast spd': 'cast spd casting',
  'atk spd': 'atk spd attack speed',
  'p def': 'p def pdef',
  'm atk': 'm atk matk',
  armaduras: 'armor set',
  armadura: 'armor set',
  habilidades: 'skill',
  habilidade: 'skill',
  monstros: 'monstro',
  receita: 'recipe',
  receitas: 'recipe',
}

const SEARCH_HISTORY_KEY = 'kaos-atlas:search-history:v1'

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  if (Math.abs(a.length - b.length) > 3) return 4

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  const curr = new Array<number>(b.length + 1)

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]
  }
  return prev[b.length]
}

const BUILTIN_TOOLS: SearchDocument[] = [
  {
    id: 'tool:recipes-side',
    kind: 'Ferramenta',
    title: 'Recipes Crafter V3 (/side)',
    subtitle: '43 recipes (Materiais, Shots, Blacksmith) · Checklist · Drop/Spoil · Mapa Aden',
    route: '/side',
    searchableText: 'recipes crafter v3 side checklist spoil drop materiais shots blacksmith',
    attributesText: 'crafter tracker recipes 43',
    privacy: 'public',
    actionLabel: 'Abrir Crafter',
    actionRoute: '/side',
  },
  {
    id: 'tool:smart-craft',
    kind: 'Ferramenta',
    title: 'Smart Craft Individual & CP',
    subtitle: 'Árvore recursiva de crafting, reservas de materiais, tentativas e progresso',
    route: '/craft',
    searchableText: 'smart craft calculadora arvore crafting materiais receitas projetos',
    attributesText: 'craft materiais arvore',
    privacy: 'public',
    actionLabel: 'Abrir Smart Craft',
    actionRoute: '/craft',
  },
  {
    id: 'tool:smart-farm',
    kind: 'Ferramenta',
    title: 'Smart Farm Individual & CP',
    subtitle: 'Cruzamento de monstros, Drop/Spoil, nível e múltiplos objetivos',
    route: '/farm',
    searchableText: 'smart farm monstros spots drop spoil regioes nivel objetivo',
    attributesText: 'farm drop spoil spots',
    privacy: 'public',
    actionLabel: 'Abrir Smart Farm',
    actionRoute: '/farm',
  },
  {
    id: 'tool:armor-sets',
    kind: 'Ferramenta',
    title: 'Armor Sets & Comparador C6',
    subtitle: '46 sets Interlude C6 (NG..S), 183 peças com IDs e comparador lado a lado',
    route: '/sets',
    searchableText: 'armor sets armaduras comparador heavy light robe grade s a b c d ng',
    attributesText: 'sets armor equipment',
    privacy: 'public',
    actionLabel: 'Abrir Sets',
    actionRoute: '/sets',
  },
  {
    id: 'tool:mechanics-calcs',
    kind: 'Ferramenta',
    title: 'Calculadoras Interlude C6 (Enchant, Shots, Party EXP)',
    subtitle: 'Fórmulas matemáticas C6 verificadas e 129 artigos editoriais',
    route: '/mechanics',
    searchableText: 'calculadoras enchant soulshot spiritshot critico party exp mecanicas formulas c6',
    attributesText: 'calculadora enchant exp shots',
    privacy: 'public',
    actionLabel: 'Abrir Mecânicas',
    actionRoute: '/mechanics',
  },
  {
    id: 'tool:companion',
    kind: 'Ferramenta',
    title: 'Smart Companion (Meu Personagem, Equipamentos, Minha CP, Session Planner)',
    subtitle: 'Planejamento privado local, colaboração determinística de CP e Raid Boss Tracker',
    route: '/companion',
    searchableText: 'smart companion meu personagem minha cp session planner raid boss tracker equipamentos',
    attributesText: 'companion cp personagem session planner raids',
    privacy: 'public',
    actionLabel: 'Abrir Companion',
    actionRoute: '/companion',
  },
  {
    id: 'tool:admin',
    kind: 'Ferramenta',
    title: 'Painel Administrativo & Integrações (/admin)',
    subtitle: 'Database, Smart Search, IA Opcional, Webhooks, Notificações, Desempenho e Backup',
    route: '/admin',
    searchableText: 'painel administrativo admin ia ollama webhooks notificacoes diagnostico status backup',
    attributesText: 'admin config ia webhooks',
    privacy: 'public',
    actionLabel: 'Abrir Painel',
    actionRoute: '/admin',
  },
]

let cachedPublicIndex: SearchDocument[] | null = null
let cachedVocabulary: string[] | null = null

export function getPublicSearchIndex(): SearchDocument[] {
  if (cachedPublicIndex) return cachedPublicIndex

  const docs: SearchDocument[] = [...BUILTIN_TOOLS]

  for (const r of atlasDatabase.recipes) {
    docs.push({
      id: `recipe:${r.key}`,
      gameId: r.monsterId ?? null,
      kind: 'Recipe',
      title: r.name,
      subtitle: `Recipe Grade ${r.grade} · ${r.category} · ${r.method}${r.monster ? ` em ${r.monster}` : ''}`,
      route: buildRoute('recipes', r.key),
      icon: `/assets/items/${r.icon}.png`,
      grade: r.grade,
      searchableText: normalizeSearchText(`${r.name} ${r.key} recipe grade ${r.grade} ${r.category} ${r.method} ${r.monster ?? ''}`),
      attributesText: normalizeSearchText(`${r.method} grade ${r.grade} ${r.category}`),
      privacy: 'public',
      actionLabel: 'Ver no Craft',
      actionRoute: buildRoute('craft', r.key),
    })
  }

  for (const set of allArmorSets) {
    const bonusesStr = [...set.setBonuses, ...set.shieldBonuses, ...set.enchantBonuses].join(' ')
    docs.push({
      id: set.id,
      kind: 'Armor Set',
      title: set.nameEn,
      subtitle: `Armor Set Grade ${set.grade} · ${set.armorType} · ${set.pieces.length} peças${set.setBonuses[0] ? ` · ${set.setBonuses[0]}` : ''}`,
      route: buildRoute('sets', set.slug),
      grade: set.grade,
      armorType: set.armorType,
      searchableText: normalizeSearchText(`${set.nameEn} ${set.slug} armor set armadura grade ${set.grade} ${set.armorType} ${bonusesStr} ${set.pieces.map((p) => `${p.name} ${p.itemId ?? ''}`).join(' ')}`),
      attributesText: normalizeSearchText(`grade ${set.grade} ${set.armorType} ${bonusesStr}`),
      privacy: 'public',
      actionLabel: 'Comparar Set',
      actionRoute: buildRoute('sets', set.slug),
    })

    for (const piece of set.pieces) {
      docs.push({
        id: `setpiece:${set.slug}:${piece.itemId ?? piece.name}`,
        gameId: piece.itemId,
        kind: 'Peça de Set',
        title: piece.name,
        subtitle: `${piece.slot} · Parte de ${set.nameEn} (Grade ${set.grade})${piece.itemId ? ` · ID ${piece.itemId}` : ''}`,
        route: buildRoute('sets', set.slug),
        grade: set.grade,
        armorType: set.armorType,
        searchableText: normalizeSearchText(`${piece.name} ${piece.itemId ?? ''} ${piece.slot} ${set.nameEn} grade ${set.grade} ${set.armorType}`),
        attributesText: normalizeSearchText(`${piece.slot} grade ${set.grade} ${set.armorType}`),
        privacy: 'public',
        actionLabel: 'Ver Set',
        actionRoute: buildRoute('sets', set.slug),
      })
    }
  }

  for (const m of allMonsters) {
    const lootText = [...m.profile.drop.map((d) => d.item), ...m.profile.spoil.map((s) => s.item)].join(' ')
    docs.push({
      id: `monster:${m.id}`,
      gameId: m.id,
      kind: 'Monstro',
      title: m.profile.name,
      subtitle: `Monstro Lv. ${m.profile.level} · ${m.profile.drop.length} drops · ${m.profile.spoil.length} spoils`,
      route: buildRoute('monsters', m.slug),
      icon: `/assets/monsters/${m.id}.webp`,
      level: m.profile.level,
      searchableText: normalizeSearchText(`${m.profile.name} ${m.id} lv ${m.profile.level} nivel ${m.profile.level} monstro drop spoil ${lootText}`),
      attributesText: normalizeSearchText(`lv ${m.profile.level} ${lootText}`),
      privacy: 'public',
      actionLabel: 'Ver Mapa',
      actionRoute: buildRoute('map', m.slug),
    })
  }

  for (const q of platformBundle.quests) {
    docs.push({
      id: q.id,
      gameId: q.gameQuestId,
      kind: 'Quest',
      title: q.nameEn,
      subtitle: `Quest ${q.category}${q.minLevel ? ` · Lv. ${q.minLevel}+` : ''}${q.startingNpc ? ` · NPC: ${q.startingNpc}` : ''}`,
      route: buildRoute('quests', q.slug),
      level: q.minLevel,
      searchableText: normalizeSearchText(`${q.nameEn} ${q.gameQuestId ?? ''} quest ${q.category} ${q.startingNpc ?? ''} ${q.startingLocation ?? ''} ${q.raceRestriction} ${q.rewards.map((r) => r.name).join(' ')}`),
      attributesText: normalizeSearchText(`${q.category} ${q.raceRestriction} ${q.repeatable ? 'repetivel' : ''}`),
      privacy: 'public',
    })
  }

  for (const cls of platformBundle.classes) {
    docs.push({
      id: cls.id,
      kind: 'Classe',
      title: cls.name,
      subtitle: `Classe Interlude · Tier ${cls.tier} · Arquétipo ${cls.archetype}`,
      route: '/professions',
      searchableText: normalizeSearchText(`${cls.name} classe profissao tier ${cls.tier} ${cls.archetype}`),
      attributesText: normalizeSearchText(`${cls.archetype} tier ${cls.tier}`),
      privacy: 'public',
    })
  }

  for (const sk of platformBundle.skills) {
    docs.push({
      id: sk.id,
      gameId: sk.gameSkillId,
      kind: 'Skill',
      title: sk.name,
      subtitle: `Skill ${sk.skillType} · ID ${sk.gameSkillId}${sk.classNames.length ? ` · ${sk.classNames.slice(0, 2).join(', ')}` : ''}`,
      route: buildRoute('skills', sk.slug),
      level: sk.minLevel,
      searchableText: normalizeSearchText(`${sk.name} ${sk.gameSkillId} skill habilidade ${sk.skillType} ${sk.classNames.join(' ')}`),
      attributesText: normalizeSearchText(`${sk.skillType} ${sk.classNames.join(' ')}`),
      privacy: 'public',
    })
  }

  for (const loc of platformBundle.locations) {
    docs.push({
      id: loc.id,
      kind: 'Localização',
      title: loc.name,
      subtitle: `Região ${loc.type}${loc.minLevel ? ` · Lv. ${loc.minLevel}–${loc.maxLevel ?? '?'}` : ''}`,
      route: '/map',
      level: loc.minLevel ?? null,
      searchableText: normalizeSearchText(`${loc.name} localizacao mapa regiao ${loc.type}`),
      attributesText: normalizeSearchText(`${loc.type}`),
      privacy: 'public',
    })
  }

  for (const art of mechanicsData.articles) {
    docs.push({
      id: art.id,
      kind: 'Mecânica',
      title: art.titlePt,
      subtitle: `Mecânica · ${art.topic} · ${art.interludeCompatibility === 'interlude-c6' ? 'Interlude C6' : 'Em revisão C6'}`,
      route: buildRoute('mechanics', art.slug),
      icon: art.localImagePath,
      searchableText: normalizeSearchText(`${art.titlePt} ${art.titleEn} mecanica guia artigo ${art.topic} ${art.summaryPt}`),
      attributesText: normalizeSearchText(`${art.topic} ${art.interludeCompatibility}`),
      privacy: 'public',
    })
  }

  for (const item of allItems) {
    docs.push({
      id: item.id,
      gameId: item.gameId,
      kind: 'Item',
      title: item.name,
      subtitle: `Item ${item.type}${item.grade ? ` · Grade ${item.grade}` : ''}${item.gameId ? ` · ID ${item.gameId}` : ''}`,
      route: buildRoute('items', item.slug),
      icon: item.icon ? `/assets/items/${item.icon}.png` : null,
      grade: item.grade,
      searchableText: normalizeSearchText(`${item.name} ${item.gameId ?? ''} item ${item.type} ${item.grade ? `grade ${item.grade}` : ''}`),
      attributesText: normalizeSearchText(`${item.type} ${item.grade ? `grade ${item.grade}` : ''}`),
      privacy: 'public',
    })
  }

  // Expansão Structured Database Integration (L2API / aCis Interlude C6)
  for (const h of structuredDb.hennasC6) {
    docs.push({
      id: `l2-henna-${h.symbolId}`,
      gameId: h.dyeItemId,
      kind: 'Henna',
      title: `${h.displayName} (${h.shortLabel})`,
      subtitle: `Henna / Dye · ID ${h.dyeItemId} · ${h.price.toLocaleString('pt-BR')} Adena · ${h.allowedClassIds.length} classes`,
      route: '/simulator',
      searchableText: normalizeSearchText(`${h.displayName} ${h.shortLabel} ${h.dyeName} ${h.dyeItemId} henna dye tattoo ${Object.keys(h.statChanges).join(' ')}`),
      attributesText: normalizeSearchText(`henna dye ${h.shortLabel}`),
      privacy: 'public',
    })
  }

  for (const rb of structuredDb.raidBossesC6) {
    docs.push({
      id: `l2-rb-${rb.id}`,
      gameId: rb.id,
      kind: 'Raid Boss',
      title: rb.name,
      subtitle: `Raid Boss C6 · Lv. ${rb.level} · ID ${rb.id}${rb.hp ? ` · HP ${Math.round(rb.hp).toLocaleString('pt-BR')}` : ''}`,
      route: '/raids',
      level: rb.level,
      searchableText: normalizeSearchText(`${rb.name} ${rb.id} raid boss epic lv ${rb.level} nivel ${rb.level}`),
      attributesText: normalizeSearchText(`raid boss lv ${rb.level}`),
      privacy: 'public',
    })
  }

  for (const reg of structuredDb.regionsC6) {
    docs.push({
      id: `l2-region-${reg.id}`,
      gameId: reg.id,
      kind: 'Região',
      title: reg.name,
      subtitle: `Região de Aden (Interlude C6) · ID ${reg.id}`,
      route: '/map',
      searchableText: normalizeSearchText(`${reg.name} regiao aden cidade mapa`),
      attributesText: 'regiao aden',
      privacy: 'public',
    })
  }

  const existingRecipeNames = new Set(atlasDatabase.recipes.map((r) => r.name.toLowerCase()))
  for (const rec of structuredDb.recipesCatalogC6) {
    if (existingRecipeNames.has(rec.productName.toLowerCase())) continue
    docs.push({
      id: `l2-rec-${rec.id}`,
      gameId: rec.recipeItemId,
      kind: 'Recipe',
      title: `Recipe: ${rec.productName} (${rec.successRate}%)`,
      subtitle: `Craft C6 · Grade ${rec.productGrade} · Nv. Craft ${rec.craftLevel} · ${rec.ingredientsCount} ingredientes · ID ${rec.recipeItemId}`,
      route: '/workshop',
      grade: rec.productGrade,
      searchableText: normalizeSearchText(`recipe ${rec.productName} ${rec.recipeItemId} ${rec.productItemId} grade ${rec.productGrade} craft ${rec.successRate}%`),
      attributesText: normalizeSearchText(`grade ${rec.productGrade} craft ${rec.isDwarven ? 'dwarven' : 'common'}`),
      privacy: 'public',
    })
  }

  cachedPublicIndex = docs
  const vocab = new Set<string>()
  for (const d of docs) {
    for (const token of normalizeSearchText(d.title).split(' ')) {
      if (token.length >= 4 && !/^\d+$/.test(token)) vocab.add(token)
    }
  }
  cachedVocabulary = [...vocab]
  return docs
}

function buildPrivateSearchDocs(privateState: PrivateCompanionState): SearchDocument[] {
  const docs: SearchDocument[] = []
  for (const g of privateState.goals) {
    docs.push({
      id: `private:goal:${g.id}`,
      kind: 'Objetivo Privado',
      title: g.title,
      subtitle: `Objetivo Pessoal (${g.type.toUpperCase()}) · Prioridade ${g.priority} · ${g.done ? 'Concluído' : 'Pendente'}`,
      route: '/companion/goals',
      searchableText: normalizeSearchText(`privado objetivo meu ${g.title} ${g.type} ${g.notes ?? ''}`),
      attributesText: normalizeSearchText(`privado ${g.type} ${g.priority}`),
      privacy: 'private',
    })
  }
  for (const ch of privateState.characters) {
    docs.push({
      id: `private:char:${ch.id}`,
      kind: 'Objetivo Privado',
      title: `${ch.name} (${ch.className} Lv.${ch.level})`,
      subtitle: `Meu Personagem (${ch.roleType}) · Servidor: ${privateState.serverProfile.name}`,
      route: '/companion/character',
      searchableText: normalizeSearchText(`meu personagem ${ch.name} ${ch.className} ${ch.subclass} lv ${ch.level}`),
      attributesText: normalizeSearchText(`personagem ${ch.className}`),
      privacy: 'private',
    })
  }
  return docs
}

function expandSynonyms(normQuery: string): { expanded: string; usedSynonym: boolean } {
  if (SYNONYM_MAP[normQuery]) {
    return { expanded: SYNONYM_MAP[normQuery], usedSynonym: true }
  }
  const tokens = normQuery.split(' ')
  let usedSynonym = false
  const mapped = tokens.map((tok) => {
    if (SYNONYM_MAP[tok]) {
      usedSynonym = true
      return SYNONYM_MAP[tok]
    }
    return tok
  })
  return { expanded: mapped.join(' '), usedSynonym }
}

function findSpellingCorrection(normQuery: string): string | null {
  getPublicSearchIndex()
  const vocab = cachedVocabulary ?? []
  const tokens = normQuery.split(' ').filter((t) => t.length >= 4 && !/^\d+$/.test(t))
  if (!tokens.length) return null

  let changed = false
  const corrected = normQuery.split(' ').map((tok) => {
    if (tok.length < 4 || /^\d+$/.test(tok) || vocab.includes(tok)) return tok
    let bestWord: string | null = null
    let bestDist = 3
    for (const candidate of vocab) {
      if (Math.abs(candidate.length - tok.length) > 2) continue
      const d = levenshtein(tok, candidate)
      if (d < bestDist) {
        bestDist = d
        bestWord = candidate
        if (d === 1) break
      }
    }
    if (bestWord && bestDist <= 2) {
      changed = true
      return bestWord
    }
    return tok
  })
  return changed ? corrected.join(' ') : null
}

function extractStructuredFilters(normQuery: string) {
  const gradeMatch = normQuery.match(/\bgrade\s*(ng|s|a|b|c|d)\b/i)
  const grade = gradeMatch ? gradeMatch[1].toUpperCase() : null
  const armorType = /\bheavy\b/.test(normQuery)
    ? 'Heavy'
    : /\blight\b/.test(normQuery)
      ? 'Light'
      : /\brobe\b/.test(normQuery)
        ? 'Robe'
        : null
  const wantsArmorSets = /\b(armaduras?|sets?)\b/.test(normQuery)
  const wantsCasting = /\b(casting\s*speed|cast\.?\s*spd|casting)\b/.test(normQuery)
  const wantsAtkSpd = /\b(atk\.?\s*spd|attack\s*speed)\b/.test(normQuery)
  const wantsStr = /\bstr\b/.test(normQuery)
  const wantsWit = /\bwit\b/.test(normQuery)
  return { grade, armorType, wantsArmorSets, wantsCasting, wantsAtkSpd, wantsStr, wantsWit }
}

export function smartSearch(rawQuery: string, options: SmartSearchOptions = {}): SmartSearchResponse {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const normalizedQuery = normalizeSearchText(rawQuery)
  const limit = options.limit ?? 30

  if (!normalizedQuery) {
    return {
      query: rawQuery,
      normalizedQuery: '',
      expandedQuery: null,
      didYouMean: null,
      primaryStrategy: 'token',
      totalMatches: 0,
      durationMs: 0,
      hits: [],
    }
  }

  // Isolamento estrito de privacidade: somente adiciona docs privados se includePrivate === true
  const baseDocs = getPublicSearchIndex()
  const docs =
    options.includePrivate && options.privateState
      ? [...baseDocs, ...buildPrivateSearchDocs(options.privateState)]
      : baseDocs

  const { expanded, usedSynonym } = expandSynonyms(normalizedQuery)
  const structured = extractStructuredFilters(normalizedQuery)
  const hasStructuredArmorQuery = Boolean(
    (structured.wantsArmorSets || structured.wantsCasting || structured.wantsAtkSpd || structured.wantsStr || structured.wantsWit) &&
      (structured.grade || structured.armorType || structured.wantsCasting || structured.wantsAtkSpd || structured.wantsStr || structured.wantsWit),
  )
  const isNumericId = /^\d{2,6}$/.test(normalizedQuery)
  const numericId = isNumericId ? Number(normalizedQuery) : null
  const queryTokens = expanded.split(' ').filter((t) => t.length >= 2)

  const scored: SearchHit[] = []

  for (const doc of docs) {
    if (options.kindFilter && doc.kind !== options.kindFilter) continue
    if (options.gradeFilter && doc.grade !== options.gradeFilter) continue

    const normTitle = normalizeSearchText(doc.title)
    let score = 0
    let strategy: MatchStrategy = 'token'
    const matchedTerms: string[] = []

    // 1. Correspondência exata por ID do jogo
    if (numericId !== null && doc.gameId === numericId) {
      score = 1000
      strategy = 'exact-id'
      matchedTerms.push(String(numericId))
    }

    // 2. Consulta estruturada (ex: "Armaduras Grade A", "Sets com Casting Speed")
    if (score === 0 && hasStructuredArmorQuery) {
      if (doc.kind !== 'Armor Set') continue
      let ok = true
      if (structured.grade && doc.grade !== structured.grade) ok = false
      if (structured.armorType && doc.armorType !== structured.armorType) ok = false
      if (structured.wantsCasting && !/(cast|casting)/.test(doc.attributesText)) ok = false
      if (structured.wantsAtkSpd && !/(atk spd|attack speed)/.test(doc.attributesText)) ok = false
      if (structured.wantsStr && !/\bstr\s*\+/.test(doc.attributesText)) ok = false
      if (structured.wantsWit && !/\bwit\s*\+/.test(doc.attributesText)) ok = false

      if (ok) {
        score = 920
        strategy = 'structured'
        if (structured.grade) matchedTerms.push(`Grade ${structured.grade}`)
        if (structured.armorType) matchedTerms.push(structured.armorType)
        if (structured.wantsCasting) matchedTerms.push('Casting Speed')
        if (structured.wantsAtkSpd) matchedTerms.push('Atk. Spd')
        if (structured.wantsStr) matchedTerms.push('STR+')
        if (structured.wantsWit) matchedTerms.push('WIT+')
      } else {
        continue
      }
    }

    // 3. Correspondência exata ou prefixo de nome
    if (score === 0) {
      if (normTitle === normalizedQuery || normTitle === expanded) {
        score = usedSynonym ? 880 : 950
        strategy = usedSynonym ? 'synonym' : 'exact-name'
        matchedTerms.push(expanded)
      } else if (normTitle.startsWith(normalizedQuery) || normTitle.startsWith(expanded)) {
        score = usedSynonym ? 790 : 840
        strategy = usedSynonym ? 'synonym' : 'prefix'
        matchedTerms.push(expanded)
      } else if (normTitle.includes(expanded)) {
        score = usedSynonym ? 740 : 760
        strategy = usedSynonym ? 'synonym' : 'token'
        matchedTerms.push(expanded)
      }
    }

    // 4. Cobertura de tokens em título + texto completo
    if (score === 0 && queryTokens.length > 0) {
      let hitsInTitle = 0
      let hitsInBody = 0
      for (const tok of queryTokens) {
        if (normTitle.includes(tok)) {
          hitsInTitle += 1
          matchedTerms.push(tok)
        } else if (doc.searchableText.includes(tok)) {
          hitsInBody += 1
          matchedTerms.push(tok)
        }
      }
      const coverage = (hitsInTitle + hitsInBody) / queryTokens.length
      if (coverage >= 1) {
        score = 500 + hitsInTitle * 70 + hitsInBody * 25
        strategy = usedSynonym ? 'synonym' : 'token'
      } else if (queryTokens.length >= 2 && coverage >= 0.6) {
        score = 260 + hitsInTitle * 50 + hitsInBody * 15
        strategy = 'token'
      }
    }

    // Boost sutil para entidades principais (Recipes, Armor Sets, Quests, Monstros)
    if (score > 0) {
      if (doc.kind === 'Recipe') score += 35
      else if (doc.kind === 'Armor Set') score += 32
      else if (doc.kind === 'Monstro') score += 24
      else if (doc.kind === 'Quest') score += 20
      else if (doc.kind === 'Ferramenta') score += 15
      scored.push({ ...doc, score, strategy, matchedTerms })
    }
  }

  // 5. Fallback aproximado / correção ortográfica (ex: "Cokess" -> "Cokes")
  let didYouMean: string | null = null
  if (scored.length === 0) {
    didYouMean = findSpellingCorrection(normalizedQuery)
    if (didYouMean && didYouMean !== normalizedQuery) {
      const retry = smartSearch(didYouMean, { ...options, limit })
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
      return {
        query: rawQuery,
        normalizedQuery,
        expandedQuery: didYouMean,
        didYouMean,
        primaryStrategy: 'fuzzy',
        totalMatches: retry.totalMatches,
        durationMs: Number((t1 - t0).toFixed(2)),
        hits: retry.hits.map((h) => ({ ...h, strategy: 'fuzzy' })),
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const primaryStrategy: MatchStrategy = scored[0]?.strategy ?? (usedSynonym ? 'synonym' : 'token')

  return {
    query: rawQuery,
    normalizedQuery,
    expandedQuery: usedSynonym ? expanded : null,
    didYouMean,
    primaryStrategy,
    totalMatches: scored.length,
    durationMs: Number((t1 - t0).toFixed(2)),
    hits: scored.slice(0, limit),
  }
}

export function getSmartSuggestions(rawQuery: string, options: SmartSearchOptions = {}): SearchHit[] {
  if (rawQuery.trim().length < 2) return []
  return smartSearch(rawQuery, { ...options, limit: 6 }).hits
}

export function loadSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 10) : []
  } catch {
    return []
  }
}

export function recordSearchHistory(query: string): string[] {
  const clean = query.trim()
  if (clean.length < 2) return loadSearchHistory()
  const prev = loadSearchHistory().filter((q) => q.toLowerCase() !== clean.toLowerCase())
  const next = [clean, ...prev].slice(0, 10)
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  return next
}

export function getSearchIndexStats() {
  const docs = getPublicSearchIndex()
  const byKind: Record<string, number> = {}
  for (const d of docs) byKind[d.kind] = (byKind[d.kind] ?? 0) + 1
  return { totalDocuments: docs.length, byKind, synonymsCount: Object.keys(SYNONYM_MAP).length }
}
