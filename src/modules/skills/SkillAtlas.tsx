import { useEffect, useMemo, useState } from 'react'
import { ContextualShowcase, type ContextualShowcaseItem } from '../../components/ContextualShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import {
  CategoryFilterCard,
  type SemanticCategoryTone,
} from '../../components/tables/KaosItemTableKit'
import { BuffBar, ItemIcon } from '../../components/visual/KaosVisualKit'
import { getLocalizedModuleHero, resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { ClassDetailView } from './ClassDetailView'
import { ClassTreeFourBlocks } from './ClassTreeFourBlocks'
import { RaceSelectionStrip, type RaceFilterId } from './RaceSelectionStrip'
import {
  fetchApiClasses,
  fetchApiQuests,
  fetchApiSkillDetail,
  fetchApiSkills,
  formatOperateTypePt,
  formatTargetPt,
  type ApiClassRow,
  type ApiSkillCategory,
  type ApiSkillClassLink,
  type ApiSkillDescriptionSource,
  type ApiSkillDetail,
  type ApiSkillLevelRow,
  type ApiSkillSummary,
  type ReconciledQuestSummary,
} from '../../lib/kaosApiClient'
import { platformBundle } from '../../services/platformData'

interface SkillAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

const PAGE_SIZE = 18

const NOBLESSE_IDS = new Set([241, 242, 246, 247])
const SUBCLASS_IDS = new Set([234, 235])

const CLASS_QUEST_CARDS: Array<{
  id: 'class-1' | 'class-2' | 'class-3' | 'noblesse' | 'subclass'
  row: 'tier' | 'endgame'
  tone: SemanticCategoryTone
  stageBadge: string
  iconId: number
  iconKey: string
  artSrc: string
  artPos: string
  title: Record<ShortLang, string>
  desc: Record<ShortLang, string>
  match: (q: ReconciledQuestSummary) => boolean
}> = [
  {
    id: 'class-1',
    row: 'tier',
    tone: 'blue',
    stageBadge: 'Lv. 18–20',
    iconId: 7562,
    iconKey: 'etc_gem_clear_i00.png',
    artSrc: '/assets/classes/portraits/class-24.webp',
    artPos: 'center 16%',
    title: { pt: '1ª Profissão', en: '1st Class', ru: '1-я профа', es: '1.ª Prof.' },
    desc: { pt: 'Mudança inicial', en: 'First transfer', ru: 'Смена 18–20', es: 'Cambio inicial' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) <= 25,
  },
  {
    id: 'class-2',
    row: 'tier',
    tone: 'purple',
    stageBadge: 'Lv. 35–40',
    iconId: 3119,
    iconKey: 'etc_badge_gold_i00.png',
    artSrc: '/assets/classes/portraits/class-5.webp',
    artPos: 'center 22%',
    title: { pt: '2ª Profissão', en: '2nd Class', ru: '2-я профа', es: '2.ª Prof.' },
    desc: { pt: '3 Marks oficiais', en: '3 Official Marks', ru: '3 марки 35–40', es: '3 Marks C6' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) > 25 && (q.minLevel ?? 0) <= 50,
  },
  {
    id: 'class-3',
    row: 'tier',
    tone: 'gold',
    stageBadge: 'Lv. 76+',
    iconId: 6622,
    iconKey: 'etc_codex_of_giant_i00.png',
    artSrc: '/assets/classes/portraits/class-113.webp',
    artPos: 'center 18%',
    title: { pt: '3ª Profissão', en: '3rd Class', ru: '3-я профа', es: '3.ª Prof.' },
    desc: { pt: 'Saga épica C6', en: 'Epic C6 Saga', ru: 'Сага 76+ ур.', es: 'Saga épica C6' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) >= 70,
  },
  {
    id: 'noblesse',
    row: 'endgame',
    tone: 'teal',
    stageBadge: 'Lv. 50–75+',
    iconId: 7694,
    iconKey: 'accessory_noblesse_tiara_i00.png',
    artSrc: '/assets/portal-covers/cover-noblesse.webp',
    artPos: 'center 24%',
    title: { pt: 'Noblesse', en: 'Noblesse', ru: 'Нублес', es: 'Noblesse' },
    desc: { pt: 'Precious Soul Pt. 1–4 · Barakiel', en: 'Precious Soul Pt. 1–4 · Barakiel', ru: 'Precious Soul 1–4 · Barakiel', es: 'Precious Soul 1–4 · Barakiel' },
    match: (q) => NOBLESSE_IDS.has(q.id),
  },
  {
    id: 'subclass',
    row: 'endgame',
    tone: 'orange',
    stageBadge: 'Lv. 75+',
    iconId: 5011,
    iconKey: 'etc_badge_gold_i00.png',
    artSrc: '/assets/portal-covers/cover-subclass.webp',
    artPos: 'center 22%',
    title: { pt: 'Subclass', en: 'Subclass', ru: 'Сабкласс', es: 'Subclase' },
    desc: { pt: "Fate's Whisper & Mimir's Elixir", en: "Fate's Whisper & Mimir's Elixir", ru: "Fate's Whisper и Mimir's Elixir", es: "Fate's Whisper y Mimir's Elixir" },
    match: (q) => SUBCLASS_IDS.has(q.id),
  },
]

const SKILLS_HERO_SHOWCASE_ITEMS: ContextualShowcaseItem[] = [
  {
    id: 'skills-simulator',
    type: 'tool',
    tone: 'gold',
    route: '/simulator',
    category: { pt: 'SIMULADOR DE BUILD C6', en: 'C6 BUILD SIMULATOR', ru: 'СИМУЛЯТОР БИЛДА C6', es: 'SIMULADOR DE BUILD C6' },
    title: {
      pt: 'Character Simulator — Dyes, Buffs & Status Reais',
      en: 'Character Simulator — Dyes, Buffs & Real Stats',
      ru: 'Симулятор персонажа — Тату, бафы и статы',
      es: 'Character Simulator — Dyes, Buffs y Stats Reales',
    },
    description: {
      pt: 'Teste todas as 89 classes Interlude C6 com sets, armas com SA, dyes (+4/-4) e buffs de party em tempo real.',
      en: 'Test all 89 Interlude C6 classes with armor sets, SA weapons, dyes (+4/-4) and party buffs live.',
      ru: 'Тестируйте все 89 классов Interlude C6 с сетами, оружием с SA, татуировками и партийными бафами.',
      es: 'Prueba las 89 clases de Interlude C6 con sets, armas SA, dyes (+4/-4) y buffs en tiempo real.',
    },
    backgroundSrc: '/assets/hero-banners/hero-simulator.webp',
    backgroundPosition: 'center 24%',
    resources: [
      { canonicalId: 6622, name: "Secret Book of Giants", iconKey: 'etc_codex_of_giant_i00.png' },
    ],
  },
  {
    id: 'skills-subclass',
    type: 'quest',
    tone: 'orange',
    route: '/quests/234',
    category: { pt: 'SUBCLASS · LV. 75+', en: 'SUBCLASS · LV. 75+', ru: 'САБКЛАСС · 75+', es: 'SUBCLASS · NV. 75+' },
    title: {
      pt: "Fate's Whisper (#234) & Mimir's Elixir (#235)",
      en: "Fate's Whisper (#234) & Mimir's Elixir (#235)",
      ru: "Fate's Whisper (#234) и Mimir's Elixir (#235)",
      es: "Fate's Whisper (#234) y Mimir's Elixir (#235)",
    },
    description: {
      pt: 'Roteiro completo de Cabrio, Hallate, Kernon, Golkonda e Baium para liberar até 3 subclasses no Interlude C6.',
      en: 'Complete Cabrio, Hallate, Kernon, Golkonda and Baium guide to unlock up to 3 subclasses in C6.',
      ru: 'Полный маршрут по боссам Cabrio, Hallate, Kernon, Golkonda и Baium для открытия сабкласса C6.',
      es: 'Guía completa de Cabrio, Hallate, Kernon, Golkonda y Baium para desbloquear subclases en C6.',
    },
    backgroundSrc: '/assets/portal-covers/cover-subclass.webp',
    backgroundPosition: 'center 22%',
    resources: [
      { canonicalId: 5011, name: 'Star of Destiny', iconKey: 'etc_badge_gold_i00.png' },
    ],
  },
  {
    id: 'skills-noblesse',
    type: 'quest',
    tone: 'teal',
    route: '/quests/241',
    category: { pt: 'NOBLESSE · BARAKIEL', en: 'NOBLESSE · BARAKIEL', ru: 'НУБЛЕС · БАРАКИЭЛЬ', es: 'NOBLESSE · BARAKIEL' },
    title: {
      pt: 'Possessor of a Precious Soul (#241–247)',
      en: 'Possessor of a Precious Soul (#241–247)',
      ru: 'Possessor of a Precious Soul (#241–247)',
      es: 'Possessor of a Precious Soul (#241–247)',
    },
    description: {
      pt: 'As 4 partes da jornada Noblesse, abate do Raid Boss Barakiel e acesso oficial à Grand Olympiad.',
      en: 'All 4 chapters of the Noblesse chain, Barakiel raid boss and Grand Olympiad unlock.',
      ru: 'Все 4 части цепочки Нублеса, рейд на Barakiel и официальный доступ к Великой Олимпиаде.',
      es: 'Los 4 capítulos de Noblesse, raid Barakiel y acceso oficial a la Grand Olympiad.',
    },
    backgroundSrc: '/assets/portal-covers/cover-noblesse.webp',
    backgroundPosition: 'center 22%',
    resources: [
      { canonicalId: 7694, name: 'Noblesse Tiara', iconKey: 'accessory_noblesse_tiara_i00.png' },
    ],
  },
]

const SKILL_CATEGORIES: Array<{ id: ApiSkillCategory; label: string }> = [
  { id: 'player', label: 'Jogador (C6)' },
  { id: 'raid_boss', label: 'Raid Bosses' },
  { id: 'monster', label: 'Monstros' },
  { id: 'npc', label: 'NPCs' },
  { id: 'item', label: 'Itens' },
  { id: 'equipment', label: 'Equipamento / SA' },
  { id: 'event', label: 'Eventos / Sistema' },
  { id: 'all', label: 'Todas C6' },
]

const PLAYER_SUB_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'active', label: 'Ativas' },
  { id: 'passive', label: 'Passivas' },
  { id: 'buff', label: 'Buffs' },
  { id: 'debuff', label: 'Debuffs' },
  { id: 'song', label: 'Songs' },
  { id: 'dance', label: 'Dances' },
  { id: 'toggle', label: 'Toggle' },
  { id: 'clan', label: 'Clan' },
  { id: 'hero', label: 'Hero' },
  { id: 'noblesse', label: 'Noblesse' },
]

function formatCategoryPt(cat?: string, sub?: string): string {
  const catMap: Record<string, string> = {
    player: 'Jogador',
    raid_boss: 'Raid Boss',
    monster: 'Monstro',
    npc: 'NPC',
    item: 'Item',
    equipment: 'Equipamento / SA',
    event: 'Evento / Sistema',
  }
  const subMap: Record<string, string> = {
    active: 'Ativa',
    passive: 'Passiva',
    buff: 'Buff / Suporte',
    debuff: 'Debuff',
    song: 'Song',
    dance: 'Dance',
    toggle: 'Toggle',
    clan: 'Clan Skill',
    hero: 'Hero Skill',
    noblesse: 'Noblesse',
    utility: 'Utilidade',
    'consumable-item': 'Consumível',
    augment: 'Augment (Life Stone)',
    'weapon-sa': 'Special Ability (SA)',
    'armor-set': 'Bônus de Armor Set',
    'equipment-special': 'Joia Épica / Equipamento',
    'set-or-sa': 'Set / SA',
    'npc-buff': 'Buff NPC',
    'npc-skill': 'Skill NPC',
    'raid-active': 'Habilidade de Raid Boss',
    'raid-passive': 'Passiva de Raid Boss',
    'raid-special': 'Especial de Raid Boss',
    'monster-active': 'Ataque Monstro',
    'monster-passive': 'Passiva Monstro',
    'monster-special': 'Especial Monstro',
    event: 'Evento',
    'system-or-event': 'Sistema',
  }
  const c = catMap[cat ?? 'player'] ?? 'Jogador'
  const s = sub ? subMap[sub] : ''
  return s ? `${c} · ${s}` : c
}

export function SkillAtlas({ selectedSlug, onNavigate }: SkillAtlasProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const heroCfg = getLocalizedModuleHero('skills', locale)

  const initialSkillsCatalogMode =
    Boolean(selectedSlug) ||
    (typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('view') === 'skills' ||
        Boolean(new URLSearchParams(window.location.search).get('q'))))
  const [viewTab, setViewTab] = useState<'skills' | 'tree'>(initialSkillsCatalogMode ? 'skills' : 'tree')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ApiSkillCategory>('player')
  const [subCategory, setSubCategory] = useState<string>('all')
  const [skillType, setSkillType] = useState<'' | 'Ativa' | 'Passiva' | 'Toggle'>('')
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const initialClassDetailId = (() => {
    if (typeof window === 'undefined') return null
    const raw = new URLSearchParams(window.location.search).get('classId')
    if (!raw) return null
    const num = Number(raw)
    return Number.isInteger(num) && num >= 0 ? num : null
  })()
  const [activeClassDetailId, setActiveClassDetailId] = useState<number | null>(initialClassDetailId)

  const handleSelectClassDetail = (nextId: number | null) => {
    setActiveClassDetailId(nextId)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (nextId === null) url.searchParams.delete('classId')
      else url.searchParams.set('classId', String(nextId))
      window.history.replaceState({}, '', `${url.pathname}${url.search}`)
    }
  }
  const [page, setPage] = useState(1)

  // Live API (2.620 skills C6 classificadas — 677 Jogador com 100% ícones originais; 31 skills Deleted/Test arquivadas)
  const [apiSkills, setApiSkills] = useState<ApiSkillSummary[] | null>(null)
  const [apiTotal, setApiTotal] = useState<number>(0)
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({})
  const [apiOffline, setApiOffline] = useState(false)
  const [selectedSkillId, setSelectedSkillId] = useState<number | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<ApiSkillDetail | null>(null)
  const [skillLevels, setSkillLevels] = useState<ApiSkillLevelRow[]>([])
  const [deepLinkSkill, setDeepLinkSkill] = useState<ApiSkillDetail | null>(null)
  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false)

  useEffect(() => {
    setSelectedSkillId(null)
    if (!selectedSlug) {
      setDeepLinkSkill(null)
      setDeepLinkNotFound(false)
      return
    }
    const ctrl = new AbortController()
    setDeepLinkNotFound(false)
    fetchApiSkillDetail(selectedSlug, ctrl.signal).then((d) => {
      if (ctrl.signal.aborted) return
      if (d?.skillId) {
        setDeepLinkSkill(d)
        setSelectedDetail(d)
        setSkillLevels(d.levels)
        setDeepLinkNotFound(false)
      } else {
        setDeepLinkSkill(null)
        setDeepLinkNotFound(true)
      }
    })
    return () => ctrl.abort()
  }, [selectedSlug])

  const [activeRace, setActiveRace] = useState<RaceFilterId>('Todas')
  const [treeQuery, setTreeQuery] = useState<string>('')
  const [apiClasses, setApiClasses] = useState<ApiClassRow[]>([])
  const [matchedSkillClassIds, setMatchedSkillClassIds] = useState<Set<number>>(new Set())
  const [matchedSkillNamesByClassId, setMatchedSkillNamesByClassId] = useState<Map<number, string[]>>(new Map())
  const [questCatalog, setQuestCatalog] = useState<ReconciledQuestSummary[]>([])

  useEffect(() => {
    const ctrl = new AbortController()
    fetchApiClasses(ctrl.signal).then((rows) => {
      if (!ctrl.signal.aborted && rows) setApiClasses(rows)
    })
    fetchApiQuests({ limit: 400 }, ctrl.signal).then((res) => {
      if (!ctrl.signal.aborted && res?.items) setQuestCatalog(res.items)
    })
    return () => ctrl.abort()
  }, [])

  const classQuestCounts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const def of CLASS_QUEST_CARDS) {
      out[def.id] = questCatalog.filter((q) => def.match(q)).length
    }
    return out
  }, [questCatalog])

  const raceCounts = useMemo(() => {
    const out: Record<string, number> = { Todas: apiClasses.length }
    for (const c of apiClasses) {
      out[c.race] = (out[c.race] || 0) + 1
    }
    return out
  }, [apiClasses])

  // Instant skill-name -> class-ID lookup for the contextual tree search
  useEffect(() => {
    const trimmed = treeQuery.trim()
    if (trimmed.length < 2) {
      setMatchedSkillClassIds(new Set())
      setMatchedSkillNamesByClassId(new Map())
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      fetchApiSkills({ q: trimmed, category: 'player', limit: 60 }, ctrl.signal).then((res) => {
        if (ctrl.signal.aborted) return
        const ids = new Set<number>()
        const namesMap = new Map<number, string[]>()
        for (const sk of res?.items ?? []) {
          for (const cl of sk.classes ?? []) {
            ids.add(cl.classId)
            const list = namesMap.get(cl.classId) || []
            if (!list.includes(sk.name)) list.push(sk.name)
            namesMap.set(cl.classId, list)
          }
        }
        setMatchedSkillClassIds(ids)
        setMatchedSkillNamesByClassId(namesMap)
      })
    }, 140)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [treeQuery])

  const sortedApiClasses = useMemo(
    () => [...apiClasses].sort((a, b) => a.name.localeCompare(b.name)),
    [apiClasses],
  )

  const selectedClassName = useMemo(
    () => (selectedClassId !== null ? apiClasses.find((c) => c.id === selectedClassId)?.name ?? '' : ''),
    [selectedClassId, apiClasses],
  )

  const localById = useMemo(
    () => new Map(platformBundle.skills.map((s) => [s.gameSkillId, s])),
    [],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    const opParam =
      skillType === 'Ativa'
        ? 'OP_ACTIVE'
        : skillType === 'Passiva'
          ? 'OP_PASSIVE'
          : skillType === 'Toggle'
            ? 'OP_TOGGLE'
            : ''
    const timer = window.setTimeout(async () => {
      const res = await fetchApiSkills(
        {
          q: query.trim() || undefined,
          operateType: opParam,
          category: selectedClassId !== null ? 'player' : category,
          subCategory: category === 'player' && subCategory !== 'all' ? subCategory : undefined,
          classId: selectedClassId,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        },
        ctrl.signal,
      )
      if (!ctrl.signal.aborted) {
        if (res) {
          setApiSkills(res.items)
          setApiTotal(res.total)
          if (res.categoryCounts) setCategoryCounts(res.categoryCounts)
          setApiOffline(false)
        } else {
          setApiSkills(null)
          setApiOffline(true)
        }
      }
    }, 100)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query, skillType, category, subCategory, selectedClassId, page])

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return platformBundle.skills.filter((sk) => {
      if (skillType && sk.skillType !== skillType) return false
      if (selectedClassName && !sk.classNames.includes(selectedClassName)) return false
      if (q) {
        const hay = `${sk.name} ${sk.gameSkillId} ${sk.classNames.join(' ')}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [query, skillType, selectedClassName])

  const usingApi = apiSkills !== null
  const totalCount = usingApi ? apiTotal : filteredLocal.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const displayedList = useMemo(() => {
    if (usingApi && apiSkills) {
      return apiSkills.map((sk) => {
        const local = localById.get(sk.skill_id)
        const classesList: ApiSkillClassLink[] = Array.isArray(sk.classes) ? sk.classes : []
        return {
          id: sk.skill_id,
          slug: local?.slug ?? `skill-${sk.skill_id}`,
          name: sk.name,
          category: sk.category ?? 'player',
          subCategory: sk.sub_category ?? 'active',
          isPlayable: sk.is_playable !== 0,
          skillType: formatOperateTypePt(sk.operate_type),
          operateType: sk.operate_type,
          maxLevel: sk.max_level,
          mpCost: sk.mp_consume ?? 0,
          spCost: local?.spCost ?? 0,
          hitTimeMs: sk.hit_time ?? null,
          reuseDelayMs: sk.reuse_delay ?? null,
          castRange: sk.cast_range ?? null,
          power: sk.power ?? null,
          minLevel: sk.min_player_level ?? local?.minLevel ?? sk.min_magic_level ?? null,
          classes: classesList,
          classNames: classesList.length > 0 ? classesList.map((c) => c.className) : (local?.classNames ?? []),
          description: sk.description && sk.description.trim().toLowerCase() !== 'none' ? sk.description.trim() : null,
          descriptionSource: (sk.description_source ?? (sk.description && sk.description.trim().toLowerCase() !== 'none' ? 'official_verified' : 'missing')) as ApiSkillDescriptionSource,
          structuredSummaryPt: sk.structured_summary_pt ?? null,
          usedByRaidBoss: Boolean(sk.used_by_raid_boss),
          iconFile: sk.icon_file ?? null,
        }
      })
    }
    return filteredLocal.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE).map((sk) => ({
      id: sk.gameSkillId,
      slug: sk.slug,
      name: sk.name,
      category: 'player' as ApiSkillCategory,
      subCategory: sk.skillType === 'Passiva' ? 'passive' : sk.skillType === 'Toggle' ? 'toggle' : 'active',
      isPlayable: true,
      skillType: sk.skillType as 'Ativa' | 'Passiva' | 'Toggle',
      operateType: sk.skillType === 'Ativa' ? 'OP_ACTIVE' : sk.skillType === 'Toggle' ? 'OP_TOGGLE' : 'OP_PASSIVE',
      maxLevel: (sk as { maxLevel?: number }).maxLevel ?? 1,
      mpCost: sk.mpCost,
      spCost: sk.spCost,
      hitTimeMs: null as number | null,
      reuseDelayMs: (sk as { reuseDelayMs?: number }).reuseDelayMs ?? null,
      castRange: (sk as { castRange?: number }).castRange ?? null,
      power: (sk as { power?: number }).power ?? null,
      minLevel: sk.minLevel,
      classes: [] as ApiSkillClassLink[],
      classNames: sk.classNames,
      description: null as string | null,
      descriptionSource: 'missing' as ApiSkillDescriptionSource,
      structuredSummaryPt: null as string | null,
      usedByRaidBoss: false,
      iconFile: null as string | null,
    }))
  }, [usingApi, apiSkills, filteredLocal, safePage, localById])

  const deepLinkEntry = useMemo(() => {
    if (!deepLinkSkill) return undefined
    const local = localById.get(deepLinkSkill.skillId)
    const firstLv = deepLinkSkill.levels[0]
    const lastLv = deepLinkSkill.levels[deepLinkSkill.levels.length - 1]
    const classesList = deepLinkSkill.classes ?? []
    const cleanDesc = deepLinkSkill.description && deepLinkSkill.description.trim().toLowerCase() !== 'none' ? deepLinkSkill.description.trim() : null
    return {
      id: deepLinkSkill.skillId,
      slug: local?.slug ?? `skill-${deepLinkSkill.skillId}`,
      name: deepLinkSkill.name,
      category: deepLinkSkill.category ?? 'player',
      subCategory: deepLinkSkill.subCategory ?? 'active',
      isPlayable: deepLinkSkill.isPlayable !== false,
      skillType: formatOperateTypePt(deepLinkSkill.operateType),
      operateType: deepLinkSkill.operateType,
      maxLevel: deepLinkSkill.maxLevel,
      mpCost: lastLv?.mp_consume ?? firstLv?.mp_consume ?? 0,
      spCost: local?.spCost ?? 0,
      hitTimeMs: lastLv?.hit_time ?? firstLv?.hit_time ?? null,
      reuseDelayMs: lastLv?.reuse_delay ?? firstLv?.reuse_delay ?? null,
      castRange: lastLv?.cast_range ?? firstLv?.cast_range ?? null,
      power: lastLv?.power ?? firstLv?.power ?? null,
      minLevel: deepLinkSkill.minPlayerLevel ?? local?.minLevel ?? firstLv?.magic_level ?? null,
      classes: classesList,
      classNames: classesList.length > 0 ? classesList.map((c) => c.className) : (local?.classNames ?? []),
      description: cleanDesc,
      descriptionSource: (deepLinkSkill.descriptionSource ?? (cleanDesc ? 'official_verified' : 'missing')) as ApiSkillDescriptionSource,
      structuredSummaryPt: deepLinkSkill.structuredSummaryPt ?? null,
      usedByRaidBoss: Boolean(deepLinkSkill.usedByRaidBoss),
      iconFile: deepLinkSkill.iconFile ?? null,
    }
  }, [deepLinkSkill, localById])

  const selected =
    (selectedSkillId ? displayedList.find((s) => s.id === selectedSkillId) : undefined) ??
    (selectedSlug && selectedSkillId === null ? deepLinkEntry : undefined) ??
    (selectedSlug && !deepLinkNotFound ? undefined : displayedList[0])

  const activeDetail =
    selected && selectedDetail?.skillId === selected.id
      ? selectedDetail
      : selected && deepLinkSkill?.skillId === selected.id
        ? deepLinkSkill
        : null
  const activeLevels = activeDetail?.levels ?? (selected && selectedDetail?.skillId === selected.id ? skillLevels : [])

  useEffect(() => {
    if (!selected) {
      setSelectedDetail(null)
      setSkillLevels([])
      return
    }
    if (deepLinkSkill?.skillId === selected.id) {
      setSelectedDetail(deepLinkSkill)
      setSkillLevels(deepLinkSkill.levels)
      return
    }
    const ctrl = new AbortController()
    fetchApiSkillDetail(selected.id, ctrl.signal).then((det) => {
      if (!ctrl.signal.aborted && det) {
        setSelectedDetail(det)
        setSkillLevels(det.levels)
      } else if (!ctrl.signal.aborted) {
        setSelectedDetail(null)
        setSkillLevels([])
      }
    })
    return () => ctrl.abort()
  }, [selected?.id, deepLinkSkill])

  const badgeTone = (t: string) => (t === 'Ativa' ? 'drop' : t === 'Toggle' ? 'gold' : 'spoil')
  const totalAllCategories = Object.values(categoryCounts).reduce((a, b) => a + b, 0)

  return (
    <div className="module-shell kaos-skills-page" id="catalogo">
      <GlobalContextualHeroHeader
        ariaLabel={heroCfg?.title ?? 'Skills & Classes'}
        eyebrow={heroCfg?.eyebrow ?? 'LINEAGE II INTERLUDE C6 · PROFISSÕES & HABILIDADES'}
        title={heroCfg?.title ?? 'SKILLS & CLASSES'}
        description={
          heroCfg?.description ??
          'Árvore interativa das 5 raças e 89 profissões C6 com habilidades por nível, custo real de SP e catálogo global.'
        }
        searchPlaceholder={heroCfg?.searchPlaceholder ?? 'Pesquisar classes, habilidades, IDs e spellbooks…'}
        searchInputId="kaos-skills-hero-search"
        searchLabel={heroCfg?.searchPlaceholder ?? 'Pesquisar na KAOS Wiki'}
        enableGlobalWikiSearch
        onSearchSubmit={(trimmed) => onNavigate(`/search/${encodeURIComponent(trimmed)}`)}
        quickLinks={
          heroCfg?.quickLinks ?? [
            { label: 'Simulador', href: '/simulator', primary: true },
            { label: 'Armor Sets C6', href: '/sets' },
            { label: 'Quests de Classe', href: '/quests?category=class-1' },
            { label: 'Luxury Shop', href: '/luxury' },
          ]
        }
        quickLinksAriaLabel="Atalhos de Classes & Skills"
        onNavigate={onNavigate}
        backgroundSrc="/assets/hero-banners/hero-skills.webp"
        backgroundPosition="center 20%"
        scrimOpacity={0.68}
        rightPanelSlot={
          <ContextualShowcase
            items={SKILLS_HERO_SHOWCASE_ITEMS}
            onNavigate={onNavigate}
            heading={
              lang === 'en'
                ? 'Class & Build Guides — Interlude C6'
                : lang === 'ru'
                  ? 'Гайды по классам — Interlude C6'
                  : lang === 'es'
                    ? 'Guías de Clases y Builds — Interlude C6'
                    : 'Guias de Classes & Builds — Interlude C6'
            }
            autoRotateMs={12000}
            testId="skills-hero-showcase"
          />
        }
      />

      {/* Horizontal 5-Card Class Evolution Quests Strip (Moved cleanly below Hero, matching /quests pattern) */}
      <section
        className="kaos-cat-cards-section"
        aria-label={
          lang === 'en'
            ? 'Class Evolution Quests'
            : lang === 'ru'
              ? 'Квесты эволюции профессий'
              : lang === 'es'
                ? 'Quests de Evolución de Clase'
                : 'Quests de Evolução de Classe'
        }
        data-testid="skills-hero-quests-panel"
      >
        <div className="kaos-cat-cards-grid">
          {CLASS_QUEST_CARDS.map((card) => (
            <CategoryFilterCard
              key={card.id}
              id={card.id}
              title={card.title[lang]}
              description={`${card.desc[lang]} · ${card.stageBadge}`}
              count={classQuestCounts[card.id] ?? 0}
              tone={card.tone}
              iconItemId={card.iconId}
              iconKey={card.iconKey}
              onClick={() => onNavigate(`/quests?category=${card.id}`)}
            />
          ))}
        </div>
      </section>

      {viewTab === 'skills' && (
        <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
          <button
            type="button"
            className="pill"
            onClick={() => setViewTab('tree')}
          >
            ← Voltar à Árvore de Classes (89)
          </button>

          <div className="search-field">
              <svg className="search-icon" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="8.5" cy="8.5" r="5.5" />
                <path d="M13 13l4 4" strokeLinecap="round" />
              </svg>
              <label className="sr-only" htmlFor="skill-search">Buscar skill, ID ou classe</label>
              <input
                id="skill-search"
                type="search"
                placeholder="Buscar skill C6 por nome, ID ou classe (ex.: Acumen, Song of Wind, 1085)…"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1) }}
              />
            </div>

            <div className="filter-pills" role="group" aria-label="Filtrar skills por operação">
              {(['', 'Ativa', 'Passiva', 'Toggle'] as const).map((t) => (
                <button
                  key={t || 'all'}
                  type="button"
                  className={`pill ${skillType === t ? 'is-active' : ''}`}
                  aria-pressed={skillType === t}
                  onClick={() => { setSkillType(t); setPage(1) }}
                >
                  {t || 'Todas'}
                </button>
              ))}
            </div>

            <label className="sr-only" htmlFor="skill-class">Classe</label>
            <select
              id="skill-class"
              value={selectedClassId !== null ? String(selectedClassId) : ''}
              onChange={(e) => {
                const v = e.target.value
                setSelectedClassId(v === '' ? null : Number(v))
                if (v !== '') setCategory('player')
                setPage(1)
              }}
            >
              <option value="">Todas classes ({sortedApiClasses.length || platformBundle.classes.length})</option>
              {sortedApiClasses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.race})
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-clear"
              disabled={!query && !skillType && selectedClassId === null && category === 'player' && subCategory === 'all'}
              onClick={() => {
                setQuery('')
                setSkillType('')
                setCategory('player')
                setSubCategory('all')
                setSelectedClassId(null)
                setPage(1)
              }}
            >
              Limpar
            </button>
            <span className="toolbar-count" aria-live="polite">
              {totalCount.toLocaleString('pt-BR')} skills
            </span>
        </form>
      )}

      {viewTab === 'skills' && (
        <div className="toolbar" style={{ paddingTop: 4, paddingBottom: 6, gap: 6, flexWrap: 'wrap' }}>
          <div className="filter-pills" role="group" aria-label="Categoria de habilidades Interlude C6">
            {SKILL_CATEGORIES.map((cat) => {
              const cnt = cat.id === 'all' ? totalAllCategories : categoryCounts[cat.id]
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`pill ${category === cat.id ? 'is-active' : ''}`}
                  aria-pressed={category === cat.id}
                  onClick={() => {
                    setCategory(cat.id)
                    if (cat.id !== 'player') {
                      setSubCategory('all')
                      setSelectedClassId(null)
                    }
                    setPage(1)
                  }}
                >
                  {cat.label}{cnt ? ` (${cnt})` : ''}
                </button>
              )
            })}
          </div>

          {category === 'player' && (
            <div className="filter-pills" role="group" aria-label="Subcategoria de skills jogáveis">
              {PLAYER_SUB_CATEGORIES.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  className={`pill ${subCategory === sub.id ? 'is-active' : ''}`}
                  aria-pressed={subCategory === sub.id}
                  onClick={() => { setSubCategory(sub.id); setPage(1) }}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {viewTab === 'tree' ? (
        activeClassDetailId !== null ? (
          <div style={{ margin: '14px auto', maxWidth: 'var(--kaos-container-max, 1340px)' }}>
            <ClassDetailView
              classId={activeClassDetailId}
              questCatalog={questCatalog}
              onBackToTree={() => handleSelectClassDetail(null)}
              onSelectClass={(nextId) => handleSelectClassDetail(nextId)}
              onNavigate={onNavigate}
            />
          </div>
        ) : (
        <section className="kaos-ct-shell" aria-label="Árvore Evolutiva de Classes Interlude C6">
          {/* 2. KAOS Cinematic Race Selection System */}
          <RaceSelectionStrip
            activeRace={activeRace}
            raceCounts={raceCounts}
            lang={lang}
            onSelect={(id) => setActiveRace(id)}
          />

          {/* 3 & 4. Buscador contextual + Catálogo de Skills + Legenda das etapas evolutivas */}
          <div className="kaos-ct-search-panel">
            <div className="kaos-ct-search-bar-wrap">
              <svg
                className="kaos-ct-search-icon"
                viewBox="0 0 20 20"
                width="18"
                height="18"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="8.5" cy="8.5" r="5.5" />
                <path d="M13 13l4.5 4.5" strokeLinecap="round" />
              </svg>
              <label className="sr-only" htmlFor="kaos-class-tree-search">
                Pesquise uma classe, habilidade, raça ou especialização
              </label>
              <input
                id="kaos-class-tree-search"
                type="search"
                className="kaos-ct-search-input"
                placeholder="Pesquise uma classe, habilidade, raça ou especialização..."
                value={treeQuery}
                onChange={(e) => setTreeQuery(e.target.value)}
              />
              {(treeQuery || activeRace !== 'Todas') && (
                <button
                  type="button"
                  className="btn-clear"
                  onClick={() => {
                    setTreeQuery('')
                    setActiveRace('Todas')
                  }}
                >
                  Limpar
                </button>
              )}
              <button
                type="button"
                className="kaos-ct-catalog-link"
                onClick={() => setViewTab('skills')}
              >
                Catálogo de Skills ({totalAllCategories > 0 ? totalAllCategories.toLocaleString('pt-BR') : '2.620'})
              </button>
            </div>

            <div className="kaos-ct-legend-bar" aria-label="Legenda de etapas evolutivas">
              <span className="kaos-ct-legend-hint">
                {lang === 'en'
                  ? 'Hover or focus any profession to inspect individual portrait, Marks, and transfer quests.'
                  : lang === 'ru'
                    ? 'Наведите на профессию для просмотра портрета, марок и квестов.'
                    : lang === 'es'
                      ? 'Pasa el cursor sobre cualquier profesión para ver retrato, Marks y quests.'
                      : 'Passe o mouse ou foque qualquer profissão para ver retrato individual, Marks e quests de mudança.'}
              </span>
              <div className="kaos-ct-legend">
                <span className="kaos-ct-leg is-tier-0">Lv. 1 · Base</span>
                <span className="kaos-ct-leg is-tier-1">Lv. 20 · 1ª Profissão</span>
                <span className="kaos-ct-leg is-tier-2">Lv. 40 · 2ª Profissão</span>
                <span className="kaos-ct-leg is-tier-3">Lv. 76 · 3ª Profissão</span>
              </div>
            </div>
          </div>

          {/* 6. Árvore horizontal completa de 89 profissões */}
          {apiClasses.length > 0 ? (
            <ClassTreeFourBlocks
              classes={apiClasses}
              searchQuery={treeQuery}
              activeRace={activeRace}
              activeRole="Todas"
              matchedSkillClassIds={matchedSkillClassIds}
              matchedSkillNamesByClassId={matchedSkillNamesByClassId}
              onSelectClass={(id) => handleSelectClassDetail(id)}
              onNavigate={onNavigate}
            />
          ) : (
            <div className="kaos-ct-empty">
              <strong>Carregando árvore evolutiva de 89 classes Interlude C6…</strong>
            </div>
          )}
        </section>
        )
      ) : (
        <div className="module-workspace">
          <section className="module-list-pane" aria-label="Catálogo de skills Interlude C6">
            <header className="pane-header">
              <div>
                <span className="eyebrow">
                  SKILL & CLASS ATLAS · INTERLUDE C6 ONLY {apiOffline ? '· MODO OFFLINE' : ''}
                </span>
                <h2>
                  {category === 'player'
                    ? 'Habilidades Verificadas'
                    : `Habilidades · ${SKILL_CATEGORIES.find((c) => c.id === category)?.label ?? 'C6'}`}
                </h2>
              </div>
              <div className="pager" aria-label="Paginação de habilidades">
                <button type="button" title="Primeira página" aria-label="Primeira página" disabled={safePage <= 1} onClick={() => setPage(1)}>«</button>
                <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Anterior</button>
                <span>Página {safePage}/{totalPages}</span>
                {totalPages > 2 && (
                  <button type="button" title="Ir para página intermediária" aria-label="Meio — ir para página intermediária" disabled={safePage === Math.ceil(totalPages / 2)} onClick={() => setPage(Math.ceil(totalPages / 2))}>
                    Meio
                  </button>
                )}
                <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Próxima ›</button>
                <button type="button" title="Última página" aria-label="Última página" disabled={safePage >= totalPages} onClick={() => setPage(totalPages)}>»</button>
              </div>
            </header>

            {displayedList.length === 0 ? (
              <p className="section-empty">Nenhuma skill encontrada para os filtros atuais.</p>
            ) : (
              <ul className="entity-list">
                {displayedList.map((sk) => (
                  <li key={sk.id} className={`entity-row ${selected?.id === sk.id ? 'active' : ''}`}>
                    <button
                      type="button"
                      className="entity-select"
                      aria-current={selected?.id === sk.id ? 'true' : undefined}
                      onClick={() => setSelectedSkillId(sk.id)}
                    >
                      <ItemIcon
                        entityKind="skill"
                        canonicalId={sk.id}
                        iconKey={sk.iconFile}
                        name={sk.name}
                        size={30}
                      />
                      <span className="copy">
                        <span className="name">{sk.name}</span>
                        <span className="mob">
                          {formatCategoryPt(sk.category, sk.subCategory)} · Máx. Nv. {sk.maxLevel}
                          {sk.classNames.length > 0 ? ` · ${sk.classNames.slice(0, 2).join(', ')}` : ''}
                        </span>
                      </span>
                      <span className="entity-badges">
                        <span className={`mini-tag ${badgeTone(sk.skillType)}`}>{sk.skillType}</span>
                        {sk.mpCost > 0 && <span className="level-pill">MP {sk.mpCost}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="detail module-detail" aria-live="polite">
            {deepLinkNotFound && selectedSlug && (
              <div className="cp-gap-alert" style={{ marginBottom: 10 }}>
                <strong>Habilidade não encontrada no catálogo Interlude C6:</strong> <code>{selectedSlug}</code> não corresponde a uma habilidade oficial registrada.
              </div>
            )}
            {selected ? (
              <>
                <header className="detail-topbar">
                  <div className="recipe-compact">
                    <div className="recipe-slot">
                      <ItemIcon
                        entityKind="skill"
                        canonicalId={selected.id}
                        iconKey={activeDetail?.iconFile ?? selected.iconFile}
                        name={selected.name}
                        size={40}
                      />
                    </div>
                    <div className="recipe-heading">
                      <div className="recipe-meta-row">
                        <span className="eyebrow">INTERLUDE C6 VERIFICADA</span>
                        <span className="category-chip">{formatCategoryPt(activeDetail?.category ?? selected.category, activeDetail?.subCategory ?? selected.subCategory)}</span>
                        <span className={`mini-tag ${badgeTone(selected.skillType)}`}>{selected.skillType}</span>
                        <span className="level-pill">Máx. Nv. {selected.maxLevel}</span>
                      </div>
                      <h2>{selected.name}</h2>
                    </div>
                  </div>
                  <button type="button" className="pill is-active" onClick={() => onNavigate('/simulator')}>
                    Testar no Simulador →
                  </button>
                </header>

                {(() => {
                  const activeCat = activeDetail?.category ?? selected.category
                  const isPlayerSkill = activeCat === 'player'
                  const magicLevels = activeLevels
                    .map((lv) => lv.magic_level)
                    .filter((ml): ml is number => typeof ml === 'number' && ml > 0)
                  const magicLevelLabel =
                    magicLevels.length > 0
                      ? magicLevels[0] === magicLevels[magicLevels.length - 1]
                        ? `ML ${magicLevels[0]}`
                        : `ML ${Math.min(...magicLevels)}–${Math.max(...magicLevels)}`
                      : '—'
                  const consumers = activeDetail?.usedByNpcs ?? []
                  const consumerLevels = consumers.map((c) => c.level).filter((l) => l > 0)
                  const consumerLevelLabel =
                    consumerLevels.length > 0
                      ? Math.min(...consumerLevels) === Math.max(...consumerLevels)
                        ? `Nv. ${consumerLevels[0]}`
                        : `Nv. ${Math.min(...consumerLevels)}–${Math.max(...consumerLevels)}`
                      : 'Não aplicável (skill técnica)'
                  const playerMinLv = activeDetail?.minPlayerLevel ?? (isPlayerSkill ? selected.minLevel : null)
                  return (
                    <dl className="meta-grid">
                      <div><dt>Classificação C6</dt><dd>{formatCategoryPt(activeCat, activeDetail?.subCategory ?? selected.subCategory)}</dd></div>
                      {isPlayerSkill ? (
                        <div><dt>Nível Mín. Classe</dt><dd>{playerMinLv ? `Nv. ${playerMinLv}+` : '—'}</dd></div>
                      ) : (
                        <div><dt>Nível Criatura / Boss</dt><dd>{consumerLevelLabel}</dd></div>
                      )}
                      <div><dt>Magic Level</dt><dd>{magicLevelLabel}</dd></div>
                      <div><dt>Custo MP</dt><dd>{selected.mpCost > 0 ? selected.mpCost : '0 / Passiva'}</dd></div>
                      <div><dt>Power Máx.</dt><dd>{selected.power ?? '—'}</dd></div>
                      <div><dt>Alcance (Range)</dt><dd>{selected.castRange ?? '—'}</dd></div>
                      <div><dt>Casting (Hit Time)</dt><dd>{selected.hitTimeMs ? `${(selected.hitTimeMs / 1000).toFixed(2)}s` : '—'}</dd></div>
                      <div><dt>Reuse Delay</dt><dd>{selected.reuseDelayMs ? `${(selected.reuseDelayMs / 1000).toFixed(1)}s` : '—'}</dd></div>
                    </dl>
                  )
                })()}

                {(() => {
                  const activeDesc = activeDetail?.description ?? selected.description
                  const activeSource = activeDetail?.descriptionSource ?? selected.descriptionSource
                  const activeStructured = activeDetail?.structuredSummaryPt ?? selected.structuredSummaryPt
                  if (activeDesc && activeSource === 'official_verified') {
                    return (
                      <div className="window-note" style={{ margin: '8px 0 10px', color: '#dbe8f5' }}>
                        <span className="mini-tag spoil" style={{ marginRight: 6 }}>Descrição Oficial C6</span>
                        {activeDesc}
                      </div>
                    )
                  }
                  if (activeStructured) {
                    return (
                      <div className="window-note" style={{ margin: '8px 0 10px', color: '#cbd5e1' }}>
                        <span className="mini-tag gold" style={{ marginRight: 6 }}>Resumo Derivado de Atributos C6</span>
                        {activeStructured}{' '}
                        <em style={{ opacity: 0.8 }}>(Sem descrição oficial cadastrada nesta habilidade.)</em>
                      </div>
                    )
                  }
                  return (
                    <p className="window-note" style={{ margin: '8px 0 10px', opacity: 0.85 }}>
                      Descrição oficial indisponível no catálogo atual.
                    </p>
                  )
                })()}

                {activeLevels.length > 0 && (
                  <section className="subpanel" aria-labelledby="skill-levels-h">
                    <header><h3 id="skill-levels-h">Progressão por Nível ({activeLevels.length} níveis C6)</h3></header>
                    <div style={{ maxBlockSize: 250, overflowY: 'auto' }}>
                      <table className="kaos-table">
                        <thead>
                          <tr>
                            <th>Nv.</th>
                            {selected.id === 239 && <th>Grade</th>}
                            <th>Magic Lv.</th>
                            <th>MP</th>
                            <th>Power</th>
                            <th>Hit Time</th>
                            <th>Reuse</th>
                            <th>Alvo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeLevels.map((lv) => (
                            <tr key={lv.level}>
                              <td><strong>{lv.level}</strong></td>
                              {selected.id === 239 && <td>{lv.name}</td>}
                              <td>{lv.magic_level ?? '—'}</td>
                              <td>{lv.mp_consume ?? 0}</td>
                              <td>{lv.power ?? '—'}</td>
                              <td>{lv.hit_time ? `${(lv.hit_time / 1000).toFixed(1)}s` : '—'}</td>
                              <td>{lv.reuse_delay ? `${(lv.reuse_delay / 1000).toFixed(1)}s` : '—'}</td>
                              <td>{formatTargetPt(lv.target)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {(activeDetail?.classes ?? selected.classes).length > 0 && (
                  <section className="subpanel" aria-labelledby="skill-classes-h">
                    <header>
                      <h3 id="skill-classes-h">Classes Interlude C6 que aprendem esta Skill</h3>
                      <span>{(activeDetail?.classes ?? selected.classes).length}</span>
                    </header>
                    <div className="chip-cloud" style={{ padding: '8px 10px' }}>
                      {(activeDetail?.classes ?? selected.classes).map((cls) => (
                        <button
                          key={cls.classId}
                          type="button"
                          className="link-chip"
                          onClick={() => {
                            setSelectedClassId(cls.classId)
                            setCategory('player')
                            setPage(1)
                          }}
                        >
                          {cls.className} · Nv.{cls.minPlayerLevel}+
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {(activeDetail?.usedByNpcs?.length ?? 0) > 0 && (
                  <section className="subpanel" aria-labelledby="skill-consumers-h">
                    <header>
                      <h3 id="skill-consumers-h">Criaturas, Raid Bosses e NPCs que utilizam esta habilidade</h3>
                      <span>{activeDetail?.usedByNpcsTotal ?? activeDetail?.usedByNpcs?.length ?? 0}</span>
                    </header>
                    <div className="chip-cloud" style={{ padding: '8px 10px' }}>
                      {(activeDetail?.usedByNpcs ?? []).map((npc) => (
                        <button
                          key={`npc-sk-${npc.id}-${npc.skillLevel}`}
                          type="button"
                          className="link-chip"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                          onClick={() => onNavigate(`/monsters/${npc.id}`)}
                        >
                          <ItemIcon
                            entityKind={npc.isMonster || npc.isRaidBoss ? 'monster' : 'npc'}
                            canonicalId={npc.id}
                            iconKey={npc.portraitFile}
                            name={npc.name}
                            size={18}
                            decorative
                          />
                          <span>
                            {npc.name} (Nv.{npc.level}
                            {npc.isRaidBoss ? ' · Raid Boss' : ''})
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section className="subpanel" aria-labelledby="skill-bar-h">
                  <header>
                    <h3 id="skill-bar-h">Habilidades Relacionadas (Classe, Família ou Criatura)</h3>
                    <span>{activeDetail?.relatedSkills?.length ?? 0}</span>
                  </header>
                  {(activeDetail?.relatedSkills?.length ?? 0) > 0 ? (
                    <>
                      <BuffBar
                        items={(activeDetail?.relatedSkills ?? []).map((s) => ({
                          id: String(s.skillId),
                          name: `${s.name} — ${s.relationReason}`,
                          kind: s.operateType === 'OP_PASSIVE' ? 'passive' : s.operateType === 'OP_TOGGLE' ? 'buff' : 'active',
                          iconKey: s.iconFile,
                        }))}
                        onSelect={(id) => onNavigate(`/skills/${id}`)}
                      />
                      <div className="chip-cloud" style={{ padding: '6px 10px 8px' }}>
                        {(activeDetail?.relatedSkills ?? []).slice(0, 6).map((rel) => (
                          <button
                            key={`rel-chip-${rel.skillId}`}
                            type="button"
                            className="link-chip"
                            onClick={() => onNavigate(`/skills/${rel.skillId}`)}
                          >
                            {rel.name} · <small style={{ opacity: 0.78 }}>{rel.relationReason}</small>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="window-note" style={{ padding: '8px 10px', margin: 0 }}>
                      Nenhuma relação direta por classe, família ou criatura vinculada nesta consulta.
                    </p>
                  )}
                </section>
                <section className="subpanel" aria-labelledby="skill-provenance-h" style={{ marginTop: 10 }}>
                  <header><h3 id="skill-provenance-h">Referência da Habilidade</h3><span>Interlude C6</span></header>
                  <p className="window-note" style={{ padding: '6px 10px', margin: 0 }}>
                    Classificação{' '}
                    <strong>{formatCategoryPt(activeDetail?.category ?? selected.category, activeDetail?.subCategory ?? selected.subCategory)}</strong> · Operação{' '}
                    <strong>{selected.skillType}</strong> · Crônica <strong>Lineage II Interlude C6</strong>
                    {(activeDetail?.usedByRaidBoss || selected.usedByRaidBoss) ? ' · Utilizada por Raid Bosses' : ''} · Ref. canônica {selected.id}.
                  </p>
                </section>
              </>
            ) : (
              <p className="window-note">Selecione uma skill para consultar detalhes.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
