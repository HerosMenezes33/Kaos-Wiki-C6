import { useCallback, useEffect, useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { ContextualShowcase, type ContextualShowcaseItem } from '../../components/ContextualShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  CategoryFilterCard,
  FilterPaginationBar,
  ItemRecipeIcons,
  KaosPaginationBar,
  type SemanticCategoryTone,
} from '../../components/tables/KaosItemTableKit'
import {
  AdenaAmount,
  AncientAdenaAmount,
  ClanReputationAmount,
  ExperienceAmount,
  ItemIcon,
  SkillPointsAmount,
} from '../../components/visual/KaosVisualKit'
import questStepMediaJson from '../../data/quest-step-media.json'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import {
  fetchApiQuestDetail,
  fetchApiQuests,
  type QuestEditorialStatus,
  type ReconciledQuestDetail,
  type ReconciledQuestReward,
  type ReconciledQuestSummary,
} from '../../lib/kaosApiClient'
import { worldToMapPercent } from '../../lib/mapEngine'
import { loadQuestProgress, saveQuestProgress } from '../../lib/questStorage'
import { buildRoute } from '../../lib/router'
import { getItemByName, getMonsterById } from '../../services/platformData'
import {
  enrichQuestDetailIfReference,
  getQuestLocationVisual,
  resolveQuestIcon,
  resolveQuestLocationName,
} from './questLocationResolver'
import './quest-engine.css'

interface QuestStepMediaItem {
  src: string
  alt: string
  caption: string
}

interface QuestStepMediaRecord {
  questId: number
  slug: string
  imagesCount: number
  steps: Record<string, QuestStepMediaItem[]>
}

const questStepMediaById = (questStepMediaJson as unknown as { byQuestId: Record<string, QuestStepMediaRecord> }).byQuestId

interface QuestAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

type SortField = 'name' | 'level'
type SortDir = 'asc' | 'desc'

type QuestCategoryCardId =
  | ''
  | 'class-1'
  | 'class-2'
  | 'class-3'
  | 'noblesse'
  | 'subclass'
  | 'repeatable'
  | 'recipes'
  | 'fishing'
  | 'clan'
  | 'access'

// Possessor of a Precious Soul (1–4) and the standard C6 subclass chain.
const NOBLESSE_IDS = new Set([241, 242, 246, 247])
const SUBCLASS_IDS = new Set([234, 235])

const QUEST_HERO_COPY: Record<
  ShortLang,
  {
    eyebrow: string
    title: string
    desc: string
    globalSearchPlaceholder: string
    tableSearchPlaceholder: string
    clear: string
    totalLabel: string
    uniqueLabel: string
    repeatableLabel: string
    featuredHead: string
    categoriesAria: string
    tableHeadingAll: string
    prev: string
    next: string
    itemsUnit: string
    backToCatalog: string
    openGuide: string
    localProgressHint: string
    cards: Record<Exclude<QuestCategoryCardId, ''>, { title: string; desc: string }>
  }
> = {
  pt: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · QUEST GUIDES',
    title: 'Lineage II Interlude — Quest Guides',
    desc: 'Guias completos das 341 quests oficiais Interlude C6 com ícones originais, NPC inicial, localizações ilustradas, recompensas verificadas, mapas e progresso salvo no navegador.',
    globalSearchPlaceholder: 'Pesquisar na KAOS Wiki (itens, monstros, skills, quests)…',
    tableSearchPlaceholder: 'Filtrar quest por nome, NPC, localização, recompensa ou #ID (ex.: Deliver Supplies, 168)…',
    clear: 'Limpar',
    totalLabel: 'quests C6',
    uniqueLabel: 'únicas',
    repeatableLabel: 'repetíveis',
    featuredHead: 'Quests em Destaque — Interlude C6',
    categoriesAria: 'Categorias populares de quests Interlude C6',
    tableHeadingAll: 'Quests Interlude C6',
    prev: '‹ Anterior',
    next: 'Próxima ›',
    itemsUnit: 'quests',
    backToCatalog: '← Voltar às Quests',
    openGuide: 'Abrir guia →',
    localProgressHint: 'Progresso salvo no navegador (sem cadastro)',
    cards: {
      'class-1': { title: '1ª Profissão', desc: 'Mudança de classe Nv. 18–20' },
      'class-2': { title: '2ª Profissão', desc: 'Marcas e testes Nv. 35–40' },
      'class-3': { title: '3ª Profissão', desc: 'Saga épica Nv. 76+' },
      noblesse: { title: 'Noblesse', desc: 'Possessor of a Precious Soul' },
      subclass: { title: 'Subclass', desc: "Fate's Whisper & Mimir's Elixir" },
      repeatable: { title: 'Quests Repetíveis', desc: 'Farm de Adena, mats e itens' },
      recipes: { title: 'Recipes & Materiais', desc: 'Receitas S/A/B/C e recursos' },
      fishing: { title: 'Pescaria', desc: 'Guilda dos Pescadores C6' },
      clan: { title: 'Clãs', desc: 'Nível de clã, reputação e aliança' },
      access: { title: 'Quests de Acesso', desc: 'Baium, Antharas, Valakas e áreas' },
    },
  },
  en: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · QUEST GUIDES',
    title: 'Lineage II Interlude — Quest Guides',
    desc: 'Complete guides for all 341 official Interlude C6 quests with original icons, starting NPC, illustrated locations, verified rewards, maps, and local browser progress.',
    globalSearchPlaceholder: 'Search KAOS Wiki (items, monsters, skills, quests)…',
    tableSearchPlaceholder: 'Filter quest by name, NPC, location, reward or #ID (e.g. Deliver Supplies, 168)…',
    clear: 'Clear',
    totalLabel: 'C6 quests',
    uniqueLabel: 'one-time',
    repeatableLabel: 'repeatable',
    featuredHead: 'Featured Interlude C6 Quests',
    categoriesAria: 'Popular Interlude C6 quest categories',
    tableHeadingAll: 'Interlude C6 Quests',
    prev: '‹ Previous',
    next: 'Next ›',
    itemsUnit: 'quests',
    backToCatalog: '← Back to Quests',
    openGuide: 'Open guide →',
    localProgressHint: 'Progress saved locally in your browser (no login required)',
    cards: {
      'class-1': { title: '1st Profession', desc: 'Class transfer Lv. 18–20' },
      'class-2': { title: '2nd Profession', desc: 'Marks & trials Lv. 35–40' },
      'class-3': { title: '3rd Profession', desc: 'Epic saga Lv. 76+' },
      noblesse: { title: 'Noblesse', desc: 'Possessor of a Precious Soul' },
      subclass: { title: 'Subclass', desc: "Fate's Whisper & Mimir's Elixir" },
      repeatable: { title: 'Repeatable Quests', desc: 'Adena, materials & farm' },
      recipes: { title: 'Recipes & Materials', desc: 'S/A/B/C craft recipes & mats' },
      fishing: { title: 'Fishing', desc: "Fishermen's Guild C6" },
      clan: { title: 'Clans', desc: 'Clan level, reputation & oath' },
      access: { title: 'Access Quests', desc: 'Baium, Antharas, Valakas & zones' },
    },
  },
  ru: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · ГАЙДЫ ПО КВЕСТАМ',
    title: 'Lineage II Interlude — Гайды по квестам',
    desc: 'Полные пошаговые гайды по 341 квесту Interlude C6: оригинальные иконки, стартовый NPC, локации, награды, карты и локальный чек-лист прогресса в браузере.',
    globalSearchPlaceholder: 'Поиск по KAOS Wiki (предметы, монстры, умения, квесты)…',
    tableSearchPlaceholder: 'Фильтр квестов по названию, NPC, локации, награде или #ID (Deliver Supplies, 168)…',
    clear: 'Сброс',
    totalLabel: 'квестов C6',
    uniqueLabel: 'одноразовых',
    repeatableLabel: 'повторяемых',
    featuredHead: 'Ключевые квесты Interlude C6',
    categoriesAria: 'Популярные категории квестов Interlude C6',
    tableHeadingAll: 'Квесты Interlude C6',
    prev: '‹ Назад',
    next: 'Вперёд ›',
    itemsUnit: 'квестов',
    backToCatalog: '← Назад к квестам',
    openGuide: 'Открыть гайд →',
    localProgressHint: 'Прогресс сохраняется локально в браузере (без входа)',
    cards: {
      'class-1': { title: '1-я профессия', desc: 'Смена профессии 18–20 ур.' },
      'class-2': { title: '2-я профессия', desc: 'Марки и испытания 35–40 ур.' },
      'class-3': { title: '3-я профессия', desc: 'Сага 76+ уровня' },
      noblesse: { title: 'Нублес (Noblesse)', desc: 'Possessor of a Precious Soul' },
      subclass: { title: 'Сабкласс (Subclass)', desc: "Fate's Whisper и Mimir's Elixir" },
      repeatable: { title: 'Повторяемые', desc: 'Фарм адены и ресурсов' },
      recipes: { title: 'Рецепты и материалы', desc: 'Рецепты S/A/B/C и крафт' },
      fishing: { title: 'Рыбалка', desc: 'Гильдия рыболовов C6' },
      clan: { title: 'Кланы', desc: 'Уровень клана и репутация' },
      access: { title: 'Квесты доступа', desc: 'Баюм, Антарас, Валакас' },
    },
  },
  es: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · GUÍAS DE QUESTS',
    title: 'Lineage II Interlude — Guías de Quests',
    desc: 'Guías completas de las 341 quests oficiales de Interlude C6 con iconos originales, NPC inicial, ubicaciones ilustradas, recompensas verificadas, mapas y progreso local.',
    globalSearchPlaceholder: 'Buscar en KAOS Wiki (ítems, monstruos, skills, quests)…',
    tableSearchPlaceholder: 'Filtrar quest por nombre, NPC, ubicación, recompensa o #ID (ej.: Deliver Supplies, 168)…',
    clear: 'Limpiar',
    totalLabel: 'quests C6',
    uniqueLabel: 'únicas',
    repeatableLabel: 'repetibles',
    featuredHead: 'Quests Destacadas — Interlude C6',
    categoriesAria: 'Categorías populares de quests Interlude C6',
    tableHeadingAll: 'Quests Interlude C6',
    prev: '‹ Anterior',
    next: 'Siguiente ›',
    itemsUnit: 'quests',
    backToCatalog: '← Volver a Quests',
    openGuide: 'Abrir guía →',
    localProgressHint: 'Progreso guardado en tu navegador (sin registro)',
    cards: {
      'class-1': { title: '1.ª Profesión', desc: 'Cambio de clase Nv. 18–20' },
      'class-2': { title: '2.ª Profesión', desc: 'Marcas y pruebas Nv. 35–40' },
      'class-3': { title: '3.ª Profesión', desc: 'Saga épica Nv. 76+' },
      noblesse: { title: 'Noblesse', desc: 'Possessor of a Precious Soul' },
      subclass: { title: 'Subclass', desc: "Fate's Whisper y Mimir's Elixir" },
      repeatable: { title: 'Quests Repetibles', desc: 'Farm de Adena y materiales' },
      recipes: { title: 'Recetas y Materiales', desc: 'Recetas S/A/B/C y recursos' },
      fishing: { title: 'Pesca', desc: 'Gremio de Pescadores C6' },
      clan: { title: 'Clanes', desc: 'Nivel de clan y reputación' },
      access: { title: 'Quests de Acceso', desc: 'Baium, Antharas, Valakas' },
    },
  },
}

const QUEST_CATEGORY_CARD_META: Array<{
  id: Exclude<QuestCategoryCardId, ''>
  tone: SemanticCategoryTone
  iconId: number
  iconKey: string
  match: (q: ReconciledQuestSummary) => boolean
}> = [
  { id: 'class-1', tone: 'blue', iconId: 7562, iconKey: 'etc_gem_clear_i00.png', match: (q) => q.family === 'class' && (q.minLevel ?? 0) <= 25 },
  { id: 'class-2', tone: 'purple', iconId: 2621, iconKey: 'weapon_dual_sword_i00.png', match: (q) => q.family === 'class' && (q.minLevel ?? 0) >= 35 && (q.minLevel ?? 0) <= 45 },
  { id: 'class-3', tone: 'gold', iconId: 6611, iconKey: 'weapon_the_sword_of_hero_i00.png', match: (q) => q.family === 'class' && (q.minLevel ?? 0) >= 75 },
  { id: 'noblesse', tone: 'teal', iconId: 7694, iconKey: 'accessory_noblesse_tiara_i00.png', match: (q) => NOBLESSE_IDS.has(q.id) },
  { id: 'subclass', tone: 'orange', iconId: 5011, iconKey: 'etc_badge_gold_i00.png', match: (q) => SUBCLASS_IDS.has(q.id) },
  { id: 'repeatable', tone: 'green', iconId: 57, iconKey: 'etc_adena_i00.png', match: (q) => Boolean(q.repeatable) },
  {
    id: 'recipes',
    tone: 'pink',
    iconId: 1666,
    iconKey: 'etc_recipe_white_i00.png',
    match: (q) => /recipe/i.test(`${q.rewardSummaryText ?? ''} ${(q.rewards ?? []).map((r) => r.name).join(' ')}`),
  },
  {
    id: 'fishing',
    tone: 'cyan',
    iconId: 6529,
    iconKey: 'weapon_fishing_rod_i00.png',
    match: (q) => /fish|angler|lure|bait|o'fulle/i.test(`${q.nameEn} ${q.startingNpc ?? ''} ${q.rewardSummaryText ?? ''}`),
  },
  { id: 'clan', tone: 'red', iconId: 3874, iconKey: 'etc_paper_white_i00.png', match: (q) => q.family === 'clan' },
  { id: 'access', tone: 'silver', iconId: 1661, iconKey: 'etc_key_i00.png', match: (q) => q.family === 'access' && !NOBLESSE_IDS.has(q.id) && !SUBCLASS_IDS.has(q.id) },
]

const EDITORIAL_STATUS_META: Record<QuestEditorialStatus, { label: string; tone: string; hint: string }> = {
  'verified-guide': {
    label: 'Guia Verificado C6',
    tone: 'is-verified',
    hint: 'Requisitos, recompensas, etapas estruturadas Interlude C6 e coordenadas de mapa verificadas.',
  },
  'partial-guide': {
    label: 'Guia Jogável C6',
    tone: 'is-gap',
    hint: 'Guia jogável com etapas e recompensas verificadas da crônica Interlude C6.',
  },
  'in-validation': {
    label: 'Em Validação',
    tone: 'is-local-review',
    hint: 'Dados em validação cruzada entre fontes Interlude C6.',
  },
  incompatible: {
    label: 'Incompatível (Arquivada)',
    tone: 'is-gap',
    hint: 'Conteúdo exclusivo de outra crônica — removido do catálogo ativo C6.',
  },
}

const REWARD_KIND_LABEL: Record<string, { label: string; short: string; tone: string }> = {
  guaranteed: { label: 'Garantida', short: '', tone: 'spoil' },
  random: { label: 'Aleatória', short: 'Aleat.', tone: 'drop' },
  selectable: { label: 'Selecionável', short: 'Escolha', tone: 'gold' },
  unlock: { label: 'Desbloqueio', short: 'Acesso', tone: 'gold' },
}

function detectQuestPartyMode(detail: ReconciledQuestDetail): string {
  const hay = `${detail.summaryPt ?? ''} ${(detail.requirements ?? []).join(' ')}`.toLowerCase()
  const hasParty = /\b(party|grupo|clã|clan|raid|alliance)\b/.test(hay)
  const hasSolo = /\b(solo|individual)\b/.test(hay)
  if (hasParty && hasSolo) return 'Solo / Party'
  if (hasParty) return 'Party / Grupo'
  if (hasSolo) return 'Solo'
  return 'Solo / Party (C6)'
}

function formatRewardQty(rew: ReconciledQuestReward): string {
  if (rew.type === 'exp' && rew.quantity) return `${rew.quantity.toLocaleString('pt-BR')} EXP`
  if (rew.quantity !== null && rew.quantity !== undefined && rew.quantity > 0) {
    if (rew.type === 'unlock' && rew.quantity === 1) return ''
    return `×${rew.quantity.toLocaleString('pt-BR')}`
  }
  return ''
}

function RewardInlineItem({
  reward,
  onOpenItem,
}: {
  reward: ReconciledQuestReward
  onOpenItem: (reward: ReconciledQuestReward) => void
}) {
  const [hovered, setHovered] = useState(false)
  const kindKey = reward.rewardKind ?? (reward.guaranteed ? 'guaranteed' : 'random')
  const kindInfo = REWARD_KIND_LABEL[kindKey] ?? REWARD_KIND_LABEL.guaranteed
  const qtyLabel = formatRewardQty(reward)
  const clickable = Boolean(reward.gameItemId)

  const lowRewardName = String(reward.name || '').toLowerCase().trim()
  const resolvedResourceIcon =
    lowRewardName.includes('reputation') || lowRewardName === 'crp'
      ? 'etc_crest_yellow_i00.png'
      : lowRewardName === 'exp' || lowRewardName === 'xp' || lowRewardName.startsWith('experience') || /\bexp\b/.test(lowRewardName)
        ? 'etc_badge_gold_i00.png'
        : lowRewardName === 'sp' || lowRewardName.startsWith('skill point') || /\bsp\b/.test(lowRewardName)
          ? 'etc_sp_crystal_i00.png'
          : lowRewardName.includes('ancient adena')
            ? 'etc_ancient_adena_i00.png'
            : lowRewardName === 'adena' || reward.gameItemId === 57
              ? 'etc_adena_i00.png'
              : reward.icon

  return (
    <span
      className="quest-reward-chip-wrap"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        className={`quest-table-reward-btn kind-${kindKey} ${clickable ? 'is-clickable' : ''}`}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation()
          if (clickable) onOpenItem(reward)
        }}
        title={`${reward.name}${qtyLabel ? ` ${qtyLabel}` : ''} (${kindInfo.label})`}
      >
        <ItemIcon
          entityKind="item"
          canonicalId={reward.gameItemId ?? reward.name}
          iconKey={resolvedResourceIcon}
          name={reward.name}
          size={22}
          decorative
        />
        <span className="quest-table-reward-name">{reward.name}</span>
        {qtyLabel && <strong className="quest-reward-chip-qty">{qtyLabel}</strong>}
        {kindInfo.short && <em className="quest-table-reward-kind">{kindInfo.short}</em>}
      </button>

      {hovered && (
        <span className="quest-reward-tooltip" role="tooltip">
          <span className="quest-reward-tooltip-head">
            <ItemIcon
              entityKind="item"
              canonicalId={reward.gameItemId ?? reward.name}
              iconKey={resolvedResourceIcon}
              name={reward.name}
              size={28}
              decorative
            />
            <span>
              <strong>{reward.name}</strong>
              <small>
                {kindInfo.label}
                {qtyLabel ? ` · Qtd: ${qtyLabel}` : ''}
                {reward.grade && reward.grade !== 'NG' ? ` · Grade ${reward.grade}` : ''}
              </small>
            </span>
          </span>
          {reward.note && <span className="quest-reward-tooltip-note">{reward.note}</span>}
          <span className="quest-reward-tooltip-meta">
            {clickable ? 'Clique para abrir este item na Wiki Interlude C6' : 'Recompensa verificada Interlude C6'}
          </span>
        </span>
      )}
    </span>
  )
}

export function QuestAtlas({ selectedSlug, onNavigate }: QuestAtlasProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const heroCopy = QUEST_HERO_COPY[lang]

  const [catalog, setCatalog] = useState<ReconciledQuestSummary[]>([])
  const [catalogLoaded, setCatalogLoaded] = useState(false)
  const [mapModalTarget, setMapModalTarget] = useState<{ slug: string; name: string; id: number; npc?: string | null; location: string } | null>(null)
  const [zoomedQuestMedia, setZoomedQuestMedia] = useState<QuestStepMediaItem | null>(null)

  // Contextual search & category state (strictly independent of Global Wiki Search in Hero)
  const [query, setQuery] = useState('')
  const [categoryCard, setCategoryCard] = useState<QuestCategoryCardId>(() => {
    if (typeof window === 'undefined') return ''
    const param = new URLSearchParams(window.location.search).get('category') || ''
    return QUEST_CATEGORY_CARD_META.some((c) => c.id === param) ? (param as QuestCategoryCardId) : ''
  })
  const [sortField, setSortField] = useState<SortField>('level')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [pageSize, setPageSize] = useState<number>(25)
  const [page, setPage] = useState<number>(1)

  // Browser-only local progress (zero authentication required)
  const [progress, setProgress] = useState(loadQuestProgress)
  const [confirmingReset, setConfirmingReset] = useState(false)

  // Dedicated individual Quest Page state (/quests/:slug)
  const [detail, setDetail] = useState<ReconciledQuestDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Load full Interlude C6 quest catalog (341 quests)
  useEffect(() => {
    const ctrl = new AbortController()
    fetchApiQuests({ limit: 400 }, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return
      setCatalog(res.items)
      setCatalogLoaded(true)
    })
    return () => ctrl.abort()
  }, [])

  // Load dedicated quest detail ONLY when on an individual quest route (/quests/:slug)
  useEffect(() => {
    setConfirmingReset(false)
    if (!selectedSlug) {
      setDetail(null)
      setDetailLoading(false)
      return
    }
    const ctrl = new AbortController()
    setDetailLoading(true)
    fetchApiQuestDetail(selectedSlug, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return
      setDetail(res.quest ? enrichQuestDetailIfReference(res.quest) : null)
      setDetailLoading(false)
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    })
    return () => ctrl.abort()
  }, [selectedSlug])

  const getQuestStepProgress = useCallback(
    (questId: string, legacyId?: string) => {
      const primary = progress[questId]
      if (primary && Object.keys(primary).length > 0) return primary
      if (legacyId && progress[legacyId]) return progress[legacyId]
      return {}
    },
    [progress],
  )

  const toggleStep = (questId: string, stepOrder: number, checked: boolean) => {
    setProgress((current) => {
      const next = {
        ...current,
        [questId]: { ...(current[questId] ?? {}), [stepOrder]: checked },
      }
      saveQuestProgress(next)
      return next
    })
  }

  const resetQuestChecklist = (questId: string, legacyId?: string) => {
    setProgress((current) => {
      const next = { ...current }
      delete next[questId]
      if (legacyId) delete next[legacyId]
      saveQuestProgress(next)
      return next
    })
    setConfirmingReset(false)
  }

  const handleOpenRewardItem = (rew: ReconciledQuestReward) => {
    if (rew.gameItemId) {
      onNavigate(buildRoute('items', String(rew.gameItemId)))
      return
    }
    const localItem = getItemByName(rew.name)
    if (localItem) onNavigate(buildRoute('items', localItem.slug))
  }

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    const activeCardDef = categoryCard
      ? QUEST_CATEGORY_CARD_META.find((c) => c.id === categoryCard) ?? null
      : null

    const list = catalog.filter((quest) => {
      if (activeCardDef && !activeCardDef.match(quest)) return false
      if (q) {
        const resolvedLoc = resolveQuestLocationName(quest.startingLocation, quest.startingCoords)
        const chain = NOBLESSE_IDS.has(quest.id) ? 'Noblesse Nobless Noble' : SUBCLASS_IDS.has(quest.id) ? 'Subclass' : ''
        const rewNames = (quest.rewards ?? []).map((r) => r.name).join(' ')
        const hay = `${quest.nameEn} #${quest.id} ${quest.id} ${quest.slug} ${quest.startingNpc ?? ''} ${resolvedLoc} ${quest.familyLabelPt} ${quest.category} ${quest.raceRestriction ?? ''} ${chain} ${rewNames} ${quest.rewardSummaryText ?? ''}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })

    const dir = sortDir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      if (sortField === 'name') {
        return a.nameEn.localeCompare(b.nameEn, 'en') * dir || a.id - b.id
      }
      const la = a.minLevel ?? 999
      const lb = b.minLevel ?? 999
      if (la !== lb) return (la - lb) * dir
      return a.nameEn.localeCompare(b.nameEn, 'en')
    })
  }, [catalog, query, categoryCard, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize)

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
    setPage(1)
  }

  const questHeroStats = useMemo(() => {
    let repeatable = 0
    let unique = 0
    for (const q of catalog) {
      if (q.repeatable) repeatable += 1
      else unique += 1
    }
    const categoryCounts: Record<string, number> = {}
    for (const def of QUEST_CATEGORY_CARD_META) {
      categoryCounts[def.id] = catalog.filter((q) => def.match(q)).length
    }
    return { total: catalog.length, unique, repeatable, categoryCounts }
  }, [catalog])

  const questShowcaseSlides = useMemo<ContextualShowcaseItem[]>(() => {
    return [
      {
        id: 'q-168-deliver-supplies',
        type: 'quest',
        tone: 'purple',
        route: '/quests/deliver-supplies',
        title: 'Deliver Supplies (#168) — Dark Elven Village',
        category: { pt: 'Guia Ilustrado C6', en: 'Illustrated Guide C6', ru: 'Гайд с фото C6', es: 'Guía Ilustrada C6' },
        meta: { pt: 'Lv. 3+ · Dark Elf · 820 Adena', en: 'Lv. 3+ · Dark Elf · 820 Adena', ru: 'Ур. 3+ · Dark Elf · 820 Adena', es: 'Nv. 3+ · Dark Elf · 820 Adena' },
        npcLabel: 'NPC: Sentry Jenna (Dark Elven Village)',
        description: {
          pt: 'Guia completo passo a passo com Sentry Jenna, Master Harant, Roselyn e Kristin, fotos locais e mapa interativo.',
          en: 'Complete step-by-step walkthrough with Sentry Jenna, Master Harant, Roselyn and Kristin, local photos and interactive map.',
          ru: 'Полный пошаговый гайд: Sentry Jenna, Master Harant, Roselyn и Kristin, локальные скриншоты и карта.',
          es: 'Guía paso a paso con Sentry Jenna, Master Harant, Roselyn y Kristin, imágenes locales y mapa interactivo.',
        },
        backgroundSrc: '/assets/quest-media/sentry-jenna-101cdf497a.jpg',
        backgroundPosition: 'center 26%',
        resources: [
          { canonicalId: 57, name: '820 Adena', iconKey: 'etc_adena_i00.png' },
        ],
      },
      {
        id: 'q-350',
        type: 'quest',
        tone: 'gold',
        route: '/quests/enhance-your-weapon',
        title: 'Enhance Your Weapon (#350) — Soul Crystals',
        category: { pt: 'Soul Crystals · SA', en: 'Soul Crystals · SA', ru: 'Кристаллы Души · SA', es: 'Soul Crystals · SA' },
        meta: { pt: 'Lv. 40+ · Solo / Party', en: 'Lv. 40+ · Solo / Party', ru: 'Ур. 40+ · Соло / Пати', es: 'Nv. 40+ · Solo / Party' },
        npcLabel: 'NPC: Jurek (Giran)',
        description: {
          pt: 'Roteiro completo de evolução de Soul Crystals (Stages 1–13) para ativar Special Abilities em armas C–S.',
          en: 'Complete path for leveling Soul Crystals (Stages 1–13) to unlock C–S weapon Special Abilities.',
          ru: 'Полный путь прокачки Soul Crystal (Stages 1–13) для активации Special Abilities в оружии C–S.',
          es: 'Guía completa de evolución de Soul Crystals (Stages 1–13) para Special Abilities en armas C–S.',
        },
        backgroundSrc: '/assets/hero-banners/hero-special-abilities.webp',
        backgroundPosition: '74% 20%',
        resources: [
          { canonicalId: 4629, name: 'Red Soul Crystal', iconKey: 'etc_crystal_red_i00.png' },
          { canonicalId: 4640, name: 'Green Soul Crystal', iconKey: 'etc_crystal_green_i00.png' },
          { canonicalId: 4651, name: 'Blue Soul Crystal', iconKey: 'etc_crystal_blue_i00.png' },
        ],
      },
      {
        id: 'q-234',
        type: 'quest',
        tone: 'orange',
        route: '/quests/234',
        title: {
          pt: "Fate's Whisper (#234) — Quest de Subclass",
          en: "Fate's Whisper (#234) — Subclass Quest",
          ru: "Fate's Whisper (#234) — Квест на сабкласс",
          es: "Fate's Whisper (#234) — Quest de Subclass",
        },
        category: { pt: 'Subclass C6', en: 'Subclass C6', ru: 'Сабкласс C6', es: 'Subclass C6' },
        meta: { pt: 'Lv. 75+ · Raid Bosses', en: 'Lv. 75+ · Raid Bosses', ru: 'Ур. 75+ · Рейд Боссы', es: 'Nv. 75+ · Raid Bosses' },
        npcLabel: 'NPC: Reorin (Oren)',
        description: {
          pt: 'Cabrio, Hallate, Kernon, Golkonda e Baium (ou 30 Blooded Fabrics) para conquistar Star of Destiny e liberar Subclass.',
          en: 'Cabrio, Hallate, Kernon, Golkonda and Baium (or 30 Blooded Fabrics) to unlock Star of Destiny.',
          ru: 'Cabrio, Hallate, Kernon, Golkonda и Baium (или 30 кровавых тканей) для получения Star of Destiny.',
          es: 'Cabrio, Hallate, Kernon, Golkonda y Baium (o 30 Blooded Fabrics) para obtener Star of Destiny.',
        },
        backgroundSrc: '/assets/portal-covers/cover-subclass.webp',
        backgroundPosition: '70% 24%',
        resources: [{ canonicalId: 5011, name: 'Star of Destiny', iconKey: 'etc_badge_gold_i00.png' }],
      },
      {
        id: 'q-241',
        type: 'quest',
        tone: 'teal',
        route: '/quests/241',
        title: {
          pt: 'Possessor of a Precious Soul (#241–247) — Noblesse',
          en: 'Possessor of a Precious Soul (#241–247) — Noblesse',
          ru: 'Possessor of a Precious Soul (#241–247) — Нублес',
          es: 'Possessor of a Precious Soul (#241–247) — Noblesse',
        },
        category: { pt: 'Noblesse C6', en: 'Noblesse C6', ru: 'Нублес C6', es: 'Noblesse C6' },
        meta: { pt: 'Subclass Lv. 50–75+', en: 'Subclass Lv. 50–75+', ru: 'Сабкласс ур. 50–75+', es: 'Subclase Nv. 50–75+' },
        npcLabel: 'NPC: Talien / Caradine',
        description: {
          pt: 'As 4 partes da saga Noblesse, abate do Flame of Splendor Barakiel e desbloqueio da Grand Olympiad.',
          en: 'All four Noblesse chapters, Flame of Splendor Barakiel raid and Grand Olympiad unlock.',
          ru: 'Четыре главы цепочки Нублеса, рейд на Flame of Splendor Barakiel и доступ к Олимпиаде.',
          es: 'Los cuatro capítulos de Noblesse, el raid de Flame of Splendor Barakiel y acceso a Olimpiadas.',
        },
        backgroundSrc: '/assets/portal-covers/cover-noblesse.webp',
        backgroundPosition: '72% 20%',
        resources: [{ canonicalId: 7694, name: 'Noblesse Tiara', iconKey: 'accessory_noblesse_tiara_i00.png' }],
      },
      {
        id: 'q-617',
        type: 'quest',
        tone: 'pink',
        route: '/quests/617',
        title: {
          pt: 'Gather the Flames (#617) — Recipes Armas S-Grade',
          en: 'Gather the Flames (#617) — S-Grade Weapon Recipes',
          ru: 'Gather the Flames (#617) — Рецепты S-Grade',
          es: 'Gather the Flames (#617) — Recetas S-Grade',
        },
        category: { pt: 'Recipes & Materiais', en: 'Recipes & Materials', ru: 'Рецепты и материалы', es: 'Recipes y Materiales' },
        meta: { pt: 'Lv. 74+ · Repetível', en: 'Lv. 74+ · Repeatable', ru: 'Ур. 74+ · Повторяемый', es: 'Nv. 74+ · Repetible' },
        npcLabel: 'NPC: Vulcan (FoG)',
        description: {
          pt: 'Farm de Torches em Forge of the Gods para trocar por recipes 60% de armas S-Grade em Vulcan e Rooney.',
          en: 'Farm Torches in Forge of the Gods to trade for 60% S-Grade weapon recipes at Vulcan and Rooney.',
          ru: 'Фарм Torch в Forge of the Gods для обмена на рецепты 60% S-Grade оружия у Vulcan и Rooney.',
          es: 'Farmea Torches en Forge of the Gods para canjear recetas 60% de armas S-Grade con Vulcan y Rooney.',
        },
        backgroundSrc: '/assets/hero-banners/hero-workshop.webp',
        backgroundPosition: '74% 26%',
        resources: [{ entityKind: 'recipe', canonicalId: 6881, name: 'Recipe S-Grade (60%)', iconKey: 'etc_recipe_black_i00.png' }],
      },
    ]
  }, [])

  const relatedQuests = useMemo(() => {
    if (!detail) return []
    const detailLoc = resolveQuestLocationName(detail.startingLocation, detail.startingCoords)
    return catalog
      .filter(
        (q) =>
          q.id !== detail.gameQuestId &&
          (q.family === detail.family || resolveQuestLocationName(q.startingLocation, q.startingCoords) === detailLoc),
      )
      .slice(0, 8)
  }, [catalog, detail])

  // ==================== DEDICATED INDIVIDUAL QUEST PAGE (/quests/:slug) ====================
  if (selectedSlug) {
    if (detailLoading && !detail) {
      return (
        <div className="kaos-qe-shell" id="catalogo" data-testid="quest-detail-page">
          <div className="kaos-qe-detail-topbar">
            <button type="button" className="pill" onClick={() => onNavigate('/quests')}>
              {heroCopy.backToCatalog}
            </button>
          </div>
          <section className="subpanel" style={{ padding: 28, textAlign: 'center' }}>
            <p className="section-empty">Carregando guia completo da quest Interlude C6…</p>
          </section>
        </div>
      )
    }

    if (!detail) {
      return (
        <div className="kaos-qe-shell" id="catalogo" data-testid="quest-detail-page">
          <div className="kaos-qe-detail-topbar">
            <button type="button" className="pill" onClick={() => onNavigate('/quests')}>
              {heroCopy.backToCatalog}
            </button>
          </div>
          <section className="subpanel" style={{ padding: 28, textAlign: 'center' }}>
            <h2>Quest não encontrada no catálogo Interlude C6</h2>
            <p className="section-empty">Verifique o endereço ou retorne ao catálogo completo de 341 quests oficiais.</p>
            <button type="button" className="pill is-active" onClick={() => onNavigate('/quests')}>
              {heroCopy.backToCatalog}
            </button>
          </section>
        </div>
      )
    }

    const selectedStepsDone = getQuestStepProgress(detail.id, detail.legacySlugId)
    const completedStepsCount = detail.steps.filter((s) => selectedStepsDone[s.order]).length
    const questPct = detail.steps.length ? Math.round((completedStepsCount / detail.steps.length) * 100) : 0
    const nextPendingStep = detail.steps.find((s) => !selectedStepsDone[s.order]) ?? null
    const locVisual = getQuestLocationVisual(detail.startingLocation, detail.startingCoords)
    const questIcon = resolveQuestIcon(detail)
    const activeEditorialMeta = EDITORIAL_STATUS_META[detail.editorialStatus ?? 'partial-guide']
    const startMapPoint = detail.startingCoords ? worldToMapPercent(detail.startingCoords.x, detail.startingCoords.y) : null
    const validStartMapPoint = startMapPoint?.inBounds ? startMapPoint : null

    return (
      <div className="kaos-qe-shell" id="catalogo" data-testid="quest-detail-page">
        {/* Top Action & Breadcrumb Bar */}
        <div className="kaos-qe-detail-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="pill"
              data-testid="quest-back-btn"
              onClick={() => onNavigate('/quests')}
            >
              {heroCopy.backToCatalog}
            </button>
            <span className="eyebrow">QUEST #{detail.gameQuestId} · INTERLUDE C6</span>
          </div>

          <div className="kaos-qe-detail-hero-actions">
            {nextPendingStep && (
              <button
                type="button"
                className="link-chip is-highlight"
                onClick={() => {
                  document.getElementById(`quest-step-${nextPendingStep.order}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }}
              >
                Retomar Etapa {nextPendingStep.order} ↓
              </button>
            )}
            <button
              type="button"
              className="link-chip"
              data-testid="quest-open-map-btn"
              onClick={() =>
                setMapModalTarget({
                  slug: detail.slug,
                  name: detail.nameEn,
                  id: detail.gameQuestId,
                  npc: detail.startingNpc,
                  location: locVisual.name,
                })
              }
            >
              Abrir no Mapa
            </button>
            <ShareTriggerButton
              compact
              context={{
                entityType: 'quest',
                entityId: String(detail.gameQuestId),
                title: `${detail.nameEn} (#${detail.gameQuestId}) — Quest Guide C6`,
                description: detail.objectivePt || detail.summaryPt,
                canonicalPath: `/quests/${detail.slug}`,
                highlights: [
                  `Lv. ${detail.minLevel ?? 1}+`,
                  locVisual.name,
                  detail.startingNpc ? `NPC: ${detail.startingNpc}` : detail.familyLabelPt,
                ],
              }}
            />
            <span className={`detail-status ${questPct === 100 ? 'done' : ''}`} data-testid="quest-detail-progress">
              <span className="status-dot" aria-hidden="true" />
              {questPct}% ({completedStepsCount}/{detail.steps.length})
            </span>
          </div>
        </div>

        {/* Translucent Location Hero */}
        <section className="kaos-qe-detail-hero" aria-label={detail.nameEn} data-testid="quest-detail-hero">
          <img
            src={locVisual.imageSrc}
            alt=""
            aria-hidden="true"
            className="kaos-qe-detail-hero-bg"
            decoding="async"
          />
          <div className="kaos-qe-detail-hero-scrim" aria-hidden="true" />

          <div className="kaos-qe-detail-hero-inner">
            <div className="kaos-qe-detail-title-group">
              <div className="kaos-qe-detail-icon-box">
                <ItemIcon
                  entityKind="item"
                  canonicalId={questIcon.canonicalId}
                  iconKey={questIcon.iconKey}
                  name={detail.nameEn}
                  size={40}
                  decorative
                />
              </div>
              <div>
                <div className="recipe-meta-row">
                  <span className="category-chip">{detail.familyLabelPt}</span>
                  <span className={`mini-tag ${detail.repeatable ? 'spoil' : ''}`}>
                    {detail.repeatable ? 'Repetível' : 'Única'}
                  </span>
                  <span className={`quest-status-pill ${activeEditorialMeta.tone}`}>
                    {activeEditorialMeta.label}
                  </span>
                </div>
                <h1>{detail.nameEn}</h1>
                {detail.objectivePt && (
                  <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#f3f7ff', fontSize: '0.94rem', lineHeight: 1.5 }}>
                    {detail.objectivePt}
                  </p>
                )}
                <p style={{ margin: 0, color: '#a8bdd8', fontSize: '0.84rem', lineHeight: 1.5 }}>
                  {detail.summaryPt}
                </p>
              </div>
            </div>
          </div>

          <dl className="kaos-qe-facts-grid">
            <div className="kaos-qe-fact-card">
              <dt>Nível & Raça</dt>
              <dd>
                {detail.minLevel !== null ? `Lv. ${detail.minLevel}${detail.maxLevel ? `–${detail.maxLevel}` : '+'}` : 'Livre'}
                {' · '}
                {detail.raceRestriction || 'Todas'}
              </dd>
            </div>
            <div className="kaos-qe-fact-card">
              <dt>NPC Inicial</dt>
              <dd>
                {detail.startingNpcs.length > 0 ? (
                  detail.startingNpcs.map((n, idx) => (
                    <span key={n.id}>
                      {idx > 0 ? ', ' : ''}
                      <button type="button" className="inline-link" onClick={() => onNavigate(`/monsters/${n.id}`)}>
                        {n.name}
                      </button>
                    </span>
                  ))
                ) : (
                  detail.startingNpc ?? 'Não identificado'
                )}
              </dd>
            </div>
            <div className="kaos-qe-fact-card">
              <dt>Localização</dt>
              <dd>
                {locVisual.name}
                {detail.startingCoords ? ` (X: ${Math.round(detail.startingCoords.x)}, Y: ${Math.round(detail.startingCoords.y)})` : ''}
              </dd>
            </div>
            <div className="kaos-qe-fact-card">
              <dt>Modalidade & Progresso</dt>
              <dd>
                {detectQuestPartyMode(detail)} · {completedStepsCount}/{detail.steps.length} etapas
              </dd>
            </div>
          </dl>

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#a8bdd8' }}>
              <span>{heroCopy.localProgressHint}</span>
              <strong style={{ color: questPct === 100 ? '#4ade80' : '#e4be74' }}>{questPct}%</strong>
            </div>
            <div className="kaos-qe-progress-bar-track" role="progressbar" aria-valuenow={questPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="kaos-qe-progress-bar-fill" style={{ width: `${questPct}%` }} />
            </div>
          </div>
        </section>

        {/* 2-Column Editorial Guide Grid */}
        <div className="kaos-qe-detail-grid">
          {/* LEFT COLUMN: Requirements, Jump Index & Full Interactive Walkthrough */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <section className="subpanel quest-requirements-box" aria-labelledby="quest-req-heading">
              <header>
                <h3 id="quest-req-heading">Requisitos</h3>
                <span className={`mini-tag ${detail.requirementsVerified ? 'spoil' : 'drop'}`}>
                  {detail.requirementsVerified ? 'Verificados C6' : 'Referência C6'}
                </span>
              </header>
              {detail.requirements.length > 0 ? (
                <ul className="quest-req-list">
                  {detail.requirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              ) : (
                <p className="loot-empty">Sem requisitos adicionais fixados nas fontes C6 consultadas.</p>
              )}
            </section>

            {detail.decisionsAndBranches && detail.decisionsAndBranches.length > 0 && (
              <section className="subpanel quest-requirements-box" aria-labelledby="quest-branches-heading">
                <header>
                  <h3 id="quest-branches-heading">Decisões, Rotas & Recompensas Alternativas</h3>
                  <span>{detail.decisionsAndBranches.length}</span>
                </header>
                <ul className="quest-req-list">
                  {detail.decisionsAndBranches.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </section>
            )}

            {detail.steps.length >= 4 && (
              <nav className="subpanel quest-requirements-box" aria-label="Índice clicável das etapas do guia">
                <header>
                  <h3>Índice Rápido ({detail.steps.length} etapas)</h3>
                  <span>Salto direto</span>
                </header>
                <div className="chip-cloud" style={{ marginTop: 6 }}>
                  {detail.steps.map((step) => {
                    const isDone = Boolean(selectedStepsDone[step.order])
                    return (
                      <button
                        key={`toc-${step.order}`}
                        type="button"
                        className={`link-chip ${isDone ? 'is-highlight' : ''}`}
                        onClick={() => {
                          document.getElementById(`quest-step-${step.order}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                        }}
                      >
                        {isDone ? '✓ ' : ''}{step.order}. {step.clientTitleEn || step.title}
                      </button>
                    )
                  })}
                </div>
              </nav>
            )}

            <section className="subpanel" aria-labelledby="quest-steps-heading">
              <header>
                <h3 id="quest-steps-heading">Tutorial Passo a Passo & Checklist Local</h3>
                <div className="quest-step-header-actions">
                  <span>{completedStepsCount}/{detail.steps.length} ({questPct}%)</span>
                  {completedStepsCount > 0 && !confirmingReset && (
                    <button
                      type="button"
                      className="btn-inline-reset"
                      onClick={() => setConfirmingReset(true)}
                    >
                      Reiniciar progresso
                    </button>
                  )}
                  {confirmingReset && (
                    <span className="quest-reset-confirm" role="alertdialog" aria-label="Confirmar reinício do checklist">
                      <span>Reiniciar?</span>
                      <button
                        type="button"
                        className="btn-inline-reset is-danger"
                        onClick={() => resetQuestChecklist(detail.id, detail.legacySlugId)}
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        className="btn-inline-reset"
                        onClick={() => setConfirmingReset(false)}
                      >
                        Cancelar
                      </button>
                    </span>
                  )}
                </div>
              </header>

              <ul className="step-list quest-tutorial-list">
                {detail.steps.map((step) => {
                  const checked = Boolean(selectedStepsDone[step.order])
                  const isNextStep = nextPendingStep?.order === step.order
                  const stepNumber = String(step.order).padStart(2, '0')
                  const qMedia = questStepMediaById[String(detail.gameQuestId)]
                  const stepImgs = qMedia?.steps?.[String(step.order)] ?? []
                  return (
                    <li
                      key={step.order}
                      id={`quest-step-${step.order}`}
                      className={`quest-step-card ${checked ? 'done' : ''} ${isNextStep ? 'is-next-step' : ''}`}
                    >
                      <div className="quest-step-card-top">
                        <label className="quest-step-check-label">
                          <input
                            className="l2-checkbox"
                            type="checkbox"
                            data-testid={`quest-step-check-${step.order}`}
                            checked={checked}
                            onChange={(e) => toggleStep(detail.id, step.order, e.target.checked)}
                          />
                          <span className="quest-step-heading">
                            <strong>ETAPA {stepNumber} — {step.clientTitleEn || step.title}</strong>
                            {isNextStep && <span className="mini-tag spoil">Próxima etapa</span>}
                          </span>
                        </label>
                      </div>

                      <div className="quest-step-body">
                        {(step.completionNpcName || step.locations.length > 0) && (
                          <div className="quest-step-npc-bar">
                            {step.completionNpcId && (
                              <ItemIcon
                                entityKind="npc"
                                canonicalId={step.completionNpcId}
                                iconKey={step.completionNpcPortrait}
                                name={step.completionNpcName ?? 'NPC'}
                                size={30}
                              />
                            )}
                            <div className="quest-step-npc-meta">
                              {step.completionNpcName && (
                                <span>
                                  <strong>{step.completionNpcId ? 'NPC:' : 'Local / Alvo:'}</strong>{' '}
                                  {step.completionNpcId ? (
                                    <button
                                      type="button"
                                      className="inline-link"
                                      onClick={() => onNavigate(`/monsters/${step.completionNpcId}`)}
                                    >
                                      {step.completionNpcName}
                                    </button>
                                  ) : (
                                    <span>{step.completionNpcName}</span>
                                  )}
                                  {step.completionNpcTitle ? ` (${step.completionNpcTitle})` : ''}
                                </span>
                              )}
                              <span>
                                <strong>Região:</strong> {step.locations.length > 0 ? step.locations.join(', ') : locVisual.name}
                                {step.completionNpcCoords ? ` · X: ${Math.round(step.completionNpcCoords.x)}, Y: ${Math.round(step.completionNpcCoords.y)}` : ''}
                              </span>
                            </div>
                            {step.completionNpcCoords && (
                              <button
                                type="button"
                                className="pill"
                                style={{ marginLeft: 'auto', fontSize: 11 }}
                                onClick={() =>
                                  setMapModalTarget({
                                    slug: detail.slug,
                                    name: detail.nameEn,
                                    id: detail.gameQuestId,
                                    npc: step.completionNpcName ?? detail.startingNpc,
                                    location: step.locations[0] || locVisual.name,
                                  })
                                }
                              >
                                Ver no Mapa →
                              </button>
                            )}
                          </div>
                        )}

                        <div className="quest-step-block">
                          <span className="quest-step-label">Como chegar</span>
                          <p>{step.howToReachPt ?? `Siga até ${step.locations.join(', ') || locVisual.name}.`}</p>
                        </div>

                        <div className="quest-step-block">
                          <span className="quest-step-label">O que fazer</span>
                          <p>{step.whatToDoPt ?? step.summary}</p>
                          {step.dialogueHintPt && (
                            <p className="quest-step-dialogue">
                              <strong>Diálogo / Interação:</strong> {step.dialogueHintPt}
                            </p>
                          )}
                        </div>

                        {((step.stepMonsters?.length ?? 0) > 0 || (step.stepItems?.length ?? 0) > 0 || step.quantities.length > 0) && (
                          <div className="quest-step-block">
                            <span className="quest-step-label">Monstros & Itens desta etapa</span>
                            <div className="step-fact-chips">
                              {step.quantities.map((q, i) => (
                                <span key={`q-${i}`} className="category-chip">{q.quantity}× {q.label}</span>
                              ))}
                              {step.stepMonsters?.slice(0, 6).map((m) => {
                                const atlasMob = getMonsterById(m.id)
                                return (
                                  <button
                                    key={`sm-${m.id}`}
                                    type="button"
                                    className="link-chip"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                                    onClick={() => onNavigate(buildRoute('monsters', atlasMob ? atlasMob.slug : String(m.id)))}
                                  >
                                    <ItemIcon
                                      entityKind="monster"
                                      canonicalId={m.id}
                                      iconKey={m.portrait ?? m.localPortrait}
                                      name={m.name}
                                      size={18}
                                      decorative
                                    />
                                    {m.name}{m.level ? ` (Nv.${m.level})` : ''}
                                  </button>
                                )
                              })}
                              {step.stepItems?.slice(0, 6).map((it) => (
                                <button
                                  key={`si-${it.id}`}
                                  type="button"
                                  className="link-chip"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                                  onClick={() => onNavigate(buildRoute('items', String(it.id)))}
                                >
                                  <ItemIcon
                                    entityKind="item"
                                    canonicalId={it.id}
                                    iconKey={it.icon}
                                    name={it.name}
                                    size={18}
                                    decorative
                                  />
                                  {it.name}{it.quantity ? ` ×${it.quantity}` : ''}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="quest-step-block quest-step-next-box">
                          <span className="quest-step-label">Próxima etapa</span>
                          <p>{step.nextActionPt ?? 'Prossiga para a etapa seguinte no diário da quest.'}</p>
                        </div>

                        {stepImgs.length > 0 && (
                          <div className="kaos-quest-step-media" aria-label={`Referências visuais da etapa ${stepNumber}`}>
                            {stepImgs.map((img, ii) => (
                              <figure key={`${step.order}-img-${ii}`} className="kaos-quest-step-fig">
                                <button
                                  type="button"
                                  className="kaos-quest-step-img-btn"
                                  title={`Ampliar: ${img.caption}`}
                                  onClick={() => setZoomedQuestMedia(img)}
                                >
                                  <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
                                </button>
                                <figcaption>{img.caption}</figcaption>
                              </figure>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          {/* RIGHT COLUMN: Aden Minimap, Verified Rewards, NPCs, Monsters, Quest Items, Related Quests */}
          <div className="quest-side-stack">
            {validStartMapPoint && detail.startingCoords && (
              <section className="subpanel quest-minimap-box" aria-label="Mapa georreferenciado da localização inicial">
                <header>
                  <h3>Localização no Mapa de Aden</h3>
                  <button
                    type="button"
                    className="pill is-active"
                    onClick={() =>
                      setMapModalTarget({
                        slug: detail.slug,
                        name: detail.nameEn,
                        id: detail.gameQuestId,
                        npc: detail.startingNpc,
                        location: locVisual.name,
                      })
                    }
                  >
                    Expandir Mapa
                  </button>
                </header>
                <div className="quest-minimap-canvas">
                  <img src="/assets/maps/aden-interlude.jpg" alt={`Mapa de Aden marcando ${locVisual.name}`} />
                  <span
                    className="quest-minimap-pin"
                    style={{ left: `${(validStartMapPoint.mapX * 100).toFixed(2)}%`, top: `${(validStartMapPoint.mapY * 100).toFixed(2)}%` }}
                    title={`${detail.startingNpc ?? detail.nameEn} — X:${Math.round(detail.startingCoords.x)}, Y:${Math.round(detail.startingCoords.y)}`}
                  />
                  <span className="quest-minimap-caption">
                    {detail.startingNpc ?? 'Início'} · {locVisual.name} (X: {Math.round(detail.startingCoords.x)}, Y: {Math.round(detail.startingCoords.y)})
                  </span>
                </div>
              </section>
            )}

            <section className="subpanel" aria-labelledby="quest-rewards-heading">
              <header>
                <h3 id="quest-rewards-heading">Recompensas Verificadas</h3>
                <span>{detail.rewards.length}</span>
              </header>
              {detail.rewards.length > 0 ? (
                <ul className="compact-links-list">
                  {detail.rewards.slice(0, 14).map((rew, idx) => {
                    const kindKey = rew.rewardKind ?? (rew.guaranteed ? 'guaranteed' : 'random')
                    const kindInfo = REWARD_KIND_LABEL[kindKey] ?? REWARD_KIND_LABEL.guaranteed
                    const qtyLabel = formatRewardQty(rew)
                    const lowName = String(rew.name || '').toLowerCase().trim()
                    const isExpRew = lowName === 'exp' || lowName === 'xp' || lowName.startsWith('experience') || /\bexp\b/.test(lowName)
                    const isSpRew = lowName === 'sp' || lowName.startsWith('skill point') || /\bsp\b/.test(lowName)
                    const isCrpRew = lowName.includes('reputation') || lowName === 'crp'
                    const isAaRew = lowName.includes('ancient adena')
                    const isAdenaRew = !isAaRew && (lowName === 'adena' || rew.gameItemId === 57)
                    const qtyVal = qtyLabel ? qtyLabel.replace(/^×\s*/, '') : rew.name
                    return (
                      <li key={`${rew.name}-${idx}`}>
                        <span className="quest-entity-inline">
                          {isCrpRew ? (
                            <ClanReputationAmount amount={qtyVal} size={22} locale={locale} />
                          ) : isExpRew ? (
                            <ExperienceAmount amount={qtyVal} size={22} locale={locale} />
                          ) : isSpRew ? (
                            <SkillPointsAmount amount={qtyVal} size={22} locale={locale} />
                          ) : isAaRew ? (
                            <AncientAdenaAmount amount={qtyVal} size={20} locale={locale} />
                          ) : isAdenaRew ? (
                            <AdenaAmount amount={qtyVal} size={20} locale={locale} />
                          ) : (
                            <>
                              {rew.gameItemId ? <ItemRecipeIcons itemId={rew.gameItemId} iconSize={18} /> : null}
                              <ItemIcon canonicalId={rew.gameItemId ?? rew.name} iconKey={rew.icon} name={rew.name} size={24} decorative />
                              {rew.gameItemId ? (
                                <button type="button" className="inline-link" onClick={() => handleOpenRewardItem(rew)}>
                                  {rew.name}{qtyLabel ? ` ${qtyLabel}` : ''}
                                </button>
                              ) : (
                                <span>{rew.name}{qtyLabel ? ` ${qtyLabel}` : ''}</span>
                              )}
                            </>
                          )}
                        </span>
                        <span className={`mini-tag ${kindInfo.tone}`}>{kindInfo.label}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="loot-empty">Sem recompensas estruturadas confirmadas nas fontes.</p>
              )}
              {detail.rewardSummaryText && (
                <p className="quest-reward-note">Resumo: {detail.rewardSummaryText}</p>
              )}
            </section>

            {detail.involvedNpcs.length > 0 && (
              <section className="subpanel" aria-labelledby="quest-npcs-heading">
                <header>
                  <h3 id="quest-npcs-heading">NPCs da Jornada</h3>
                  <span>{detail.involvedNpcs.length}</span>
                </header>
                <ul className="compact-links-list">
                  {detail.involvedNpcs.slice(0, 12).map((npc) => (
                    <li key={npc.id}>
                      <button
                        type="button"
                        className="inline-link"
                        onClick={() => onNavigate(`/monsters/${npc.id}`)}
                      >
                        {npc.name}
                      </button>
                      <span className={`mini-tag ${npc.isStart ? 'spoil' : ''}`}>
                        {npc.isStart ? 'Inicial' : 'Etapa'}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="subpanel" aria-labelledby="quest-mobs-heading">
              <header>
                <h3 id="quest-mobs-heading">Monstros Envolvidos</h3>
                <span>{detail.monsters.length}</span>
              </header>
              {detail.monsters.length > 0 ? (
                <ul className="compact-links-list">
                  {detail.monsters.slice(0, 12).map((mob) => {
                    const atlasMob = getMonsterById(mob.id)
                    return (
                      <li key={mob.id}>
                        <span className="quest-entity-inline">
                          <ItemIcon entityKind="monster" canonicalId={mob.id} iconKey={mob.localPortrait} name={mob.name} size={22} decorative />
                          <button
                            type="button"
                            className="inline-link"
                            onClick={() => onNavigate(buildRoute('monsters', atlasMob ? atlasMob.slug : String(mob.id)))}
                          >
                            {mob.name}{mob.level ? ` (Nv.${mob.level})` : ''}
                          </button>
                        </span>
                        {mob.isRaidBoss && <span className="mini-tag drop">Raid Boss</span>}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="loot-empty">Nenhum monstro de combate obrigatório vinculado.</p>
              )}
            </section>

            {detail.questItems.length > 0 && (
              <section className="subpanel" aria-labelledby="quest-items-heading">
                <header>
                  <h3 id="quest-items-heading">Itens de Quest</h3>
                  <span>{detail.questItems.length}</span>
                </header>
                <ul className="compact-links-list">
                  {detail.questItems.slice(0, 10).map((qi) => (
                    <li key={qi.id}>
                      <span className="quest-entity-inline">
                        <ItemIcon canonicalId={qi.id} iconKey={qi.icon} name={qi.name} size={22} decorative />
                        <button
                          type="button"
                          className="inline-link"
                          onClick={() => onNavigate(buildRoute('items', String(qi.id)))}
                        >
                          {qi.name}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {relatedQuests.length > 0 && (
              <section className="subpanel" aria-labelledby="quest-related-heading">
                <header>
                  <h3 id="quest-related-heading">Quests Relacionadas</h3>
                  <span>{relatedQuests.length}</span>
                </header>
                <div className="chip-cloud">
                  {relatedQuests.map((rq) => (
                    <button key={rq.id} type="button" className="link-chip" onClick={() => onNavigate(buildRoute('quests', rq.slug))}>
                      {rq.nameEn}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        <footer className="provenance-bar">
          <span>
            Referência Interlude C6 · Status: {activeEditorialMeta.label} · Quest #{detail.gameQuestId}
          </span>
          <span>Base consolidada KAOS WIKI (L2Servera + L2Tools + aCis C6)</span>
        </footer>

        {mapModalTarget && (
          <ContextualMapModal
            open
            title={`Localização de ${mapModalTarget.name} (#${mapModalTarget.id})`}
            subtitle={`${mapModalTarget.npc ? `${mapModalTarget.npc} · ` : ''}${mapModalTarget.location}`}
            entitySlug={mapModalTarget.slug}
            layers={['quests', 'npcs', 'cities']}
            fullMapHref={buildRoute('map', mapModalTarget.slug)}
            onClose={() => setMapModalTarget(null)}
            onNavigate={onNavigate}
          />
        )}

        {zoomedQuestMedia && (
          <div
            className="kaos-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={zoomedQuestMedia.caption}
            onClick={(e) => {
              if (e.target === e.currentTarget) setZoomedQuestMedia(null)
            }}
          >
            <div className="kaos-quest-lightbox">
              <div className="kaos-recipe-dialog-head">
                <strong>{zoomedQuestMedia.caption}</strong>
                <button type="button" className="kaos-footer-action" onClick={() => setZoomedQuestMedia(null)}>
                  Fechar
                </button>
              </div>
              <img src={zoomedQuestMedia.src} alt={zoomedQuestMedia.alt} />
            </div>
          </div>
        )}
      </div>
    )
  }

  // ==================== UNIFIED QUEST ENGINE CATALOG (/quests) ====================
  const activeCategoryLabel = categoryCard ? heroCopy.cards[categoryCard].title : heroCopy.tableHeadingAll

  return (
    <div className="kaos-qe-shell" data-standard="KAOS-Quest-Engine-Unified" data-testid="quests-catalog-page">
      {/* Global Hero Header with INDEPENDENT Global Wiki Search + Contextual Showcase */}
      <GlobalContextualHeroHeader
        ariaLabel={heroCopy.title}
        eyebrow={heroCopy.eyebrow}
        title={heroCopy.title}
        description={heroCopy.desc}
        searchPlaceholder={heroCopy.globalSearchPlaceholder}
        searchInputId="kaos-quests-hero-search"
        searchLabel={heroCopy.globalSearchPlaceholder}
        enableGlobalWikiSearch
        onSearchSubmit={(trimmed) => onNavigate(`/search/${encodeURIComponent(trimmed)}`)}
        clearLabel={heroCopy.clear}
        quickLinks={[
          { label: 'Deliver Supplies', href: '/quests/deliver-supplies', primary: true },
          { label: 'Subclass', href: '/quests/234' },
          { label: 'Noblesse', href: '/quests/241' },
          { label: 'Mapa de Aden', href: '/map' },
        ]}
        quickLinksAriaLabel="Atalhos principais do Quest Guides C6"
        onNavigate={onNavigate}
        backgroundSrc="/assets/hero-banners/hero-quests.webp"
        backgroundPosition="center 18%"
        scrimOpacity={0.74}
        metaIndicatorsSlot={
          <div className="kaos-hero-indicators" aria-label="Estatísticas reais de quests Interlude C6" data-testid="quests-hero-stats">
            <span><strong>{questHeroStats.total}</strong> {heroCopy.totalLabel}</span>
            <span aria-hidden="true">·</span>
            <span><strong>{questHeroStats.unique}</strong> {heroCopy.uniqueLabel}</span>
            <span aria-hidden="true">·</span>
            <span><strong>{questHeroStats.repeatable}</strong> {heroCopy.repeatableLabel}</span>
          </div>
        }
        rightPanelSlot={
          <ContextualShowcase
            items={questShowcaseSlides}
            onNavigate={onNavigate}
            heading={heroCopy.featuredHead}
            ariaLabel={heroCopy.featuredHead}
            autoRotateMs={12000}
            testId="quests-dynamic-showcase"
            className="kaos-quests-showcase-panel"
          />
        }
      />

      {/* 10 Semantic Quest Category Cards */}
      <section className="kaos-cat-cards-section" aria-label={heroCopy.categoriesAria} data-testid="quest-category-cards">
        <div className="kaos-cat-cards-grid">
          {QUEST_CATEGORY_CARD_META.map((def) => {
            const label = heroCopy.cards[def.id]
            const isActive = categoryCard === def.id
            return (
              <CategoryFilterCard
                key={def.id}
                id={def.id}
                title={label.title}
                description={label.desc}
                count={questHeroStats.categoryCounts[def.id] ?? 0}
                tone={def.tone}
                iconItemId={def.iconId}
                iconKey={def.iconKey}
                active={isActive}
                onClick={() => {
                  setCategoryCard((cur) => (cur === def.id ? '' : def.id))
                  setPage(1)
                }}
              />
            )
          })}
        </div>
      </section>

      {/* Single Full-Width Unified Catalog Table (Encyclopedia & Luxury Shop Standard) */}
      <section className="kaos-catalog-panel" id="catalogo" aria-label="Catálogo completo de quests Interlude C6" data-testid="quests-unified-table-panel">
        <FilterPaginationBar
          title={activeCategoryLabel}
          count={filteredAndSorted.length}
          locale={locale}
          leftExtra={
            categoryCard ? (
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  setCategoryCard('')
                  setPage(1)
                }}
              >
                {heroCopy.clear} ✕
              </button>
            ) : undefined
          }
          searchValue={query}
          onSearchChange={(val) => {
            setQuery(val)
            setPage(1)
          }}
          searchPlaceholder={heroCopy.tableSearchPlaceholder}
          clearLabel={heroCopy.clear}
          pagination={{
            page: safePage,
            totalPages,
            totalItems: filteredAndSorted.length,
            pageSize,
            onPageChange: (next) => setPage(next),
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
            labels: {
              prev: heroCopy.prev,
              next: heroCopy.next,
              items: heroCopy.itemsUnit,
            },
          }}
        />

        <div className="kaos-qe-table-wrap">
          {!catalogLoaded ? (
            <p className="section-empty" style={{ padding: 28 }}>Carregando catálogo oficial Interlude C6…</p>
          ) : pageItems.length === 0 ? (
            <div className="section-empty" style={{ padding: 28, textAlign: 'center' }}>
              <p>Nenhuma quest encontrada para os filtros aplicados.</p>
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  setQuery('')
                  setCategoryCard('')
                  setPage(1)
                }}
              >
                {heroCopy.clear}
              </button>
            </div>
          ) : (
            <table className="kaos-qe-table" data-testid="quests-unified-table">
              <thead>
                <tr>
                  <th scope="col">
                    <button
                      type="button"
                      className={`quest-sort-btn ${sortField === 'name' ? 'is-sorted' : ''}`}
                      onClick={() => toggleSort('name')}
                    >
                      Quest {sortField === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      className={`quest-sort-btn ${sortField === 'level' ? 'is-sorted' : ''}`}
                      onClick={() => toggleSort('level')}
                    >
                      Nível {sortField === 'level' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                    </button>
                  </th>
                  <th scope="col">NPC Inicial</th>
                  <th scope="col">Localização</th>
                  <th scope="col">Recompensas</th>
                  <th scope="col">Progresso</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((quest) => {
                  const saved = getQuestStepProgress(quest.questId, `quest:${quest.slug}`)
                  const doneSteps = Object.values(saved).filter(Boolean).length
                  const isComplete = quest.stepsCount > 0 && doneSteps >= quest.stepsCount
                  const locVisual = getQuestLocationVisual(quest.startingLocation, quest.startingCoords)
                  const qIcon = resolveQuestIcon(quest)
                  const rowRewards = quest.rewards ?? []

                  return (
                    <tr
                      key={quest.id}
                      className={isComplete ? 'is-done' : ''}
                      data-quest-id={quest.id}
                      onClick={() => onNavigate(buildRoute('quests', quest.slug))}
                    >
                      <td>
                        <div className="kaos-qe-quest-cell">
                          <span className="kaos-qe-quest-icon" aria-hidden="true">
                            <ItemIcon
                              entityKind="item"
                              canonicalId={qIcon.canonicalId}
                              iconKey={qIcon.iconKey}
                              name={quest.nameEn}
                              size={30}
                              decorative
                            />
                          </span>
                          <div className="kaos-qe-quest-meta">
                            <div className="kaos-qe-quest-title-row">
                              <button
                                type="button"
                                className="kaos-qe-quest-link"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onNavigate(buildRoute('quests', quest.slug))
                                }}
                              >
                                {quest.nameEn}
                              </button>
                              {quest.repeatable && (
                                <span className="mini-tag spoil" title="Quest repetível">
                                  Repetível
                                </span>
                              )}
                            </div>
                            <div className="kaos-qe-quest-sub">
                              <span>#{quest.id}</span>
                              <span aria-hidden="true">·</span>
                              <span>{quest.familyLabelPt}</span>
                              {quest.raceRestriction && !/^todas|^all/i.test(quest.raceRestriction) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{quest.raceRestriction}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="kaos-qe-lvl-pill">
                          {quest.minLevel !== null ? `${quest.minLevel}+` : 'Livre'}
                        </span>
                      </td>

                      <td>
                        {quest.startingNpc ? (
                          quest.startingNpcId ? (
                            <button
                              type="button"
                              className="inline-link quest-table-inline-link"
                              onClick={(e) => {
                                e.stopPropagation()
                                onNavigate(`/monsters/${quest.startingNpcId}`)
                              }}
                            >
                              {quest.startingNpc}
                            </button>
                          ) : (
                            <span>{quest.startingNpc}</span>
                          )
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="kaos-qe-loc-pill"
                          title={`Ver ${locVisual.name} no mapa`}
                          onClick={(e) => {
                            e.stopPropagation()
                            setMapModalTarget({
                              slug: quest.slug,
                              name: quest.nameEn,
                              id: quest.id,
                              npc: quest.startingNpc,
                              location: locVisual.name,
                            })
                          }}
                        >
                          <img
                            src={locVisual.imageSrc}
                            alt=""
                            aria-hidden="true"
                            className="kaos-qe-loc-bg"
                            loading="lazy"
                            decoding="async"
                          />
                          <span className="kaos-qe-loc-scrim" aria-hidden="true" />
                          <span className="kaos-qe-loc-label">{locVisual.name}</span>
                        </button>
                      </td>

                      <td>
                        <div className="kaos-qe-rewards-col">
                          {rowRewards.length > 0 ? (
                            <>
                              {rowRewards.slice(0, 2).map((rew, rIdx) => (
                                <RewardInlineItem
                                  key={`${quest.id}-rew-${rIdx}-${rew.name}`}
                                  reward={rew}
                                  onOpenItem={handleOpenRewardItem}
                                />
                              ))}
                              {rowRewards.length > 2 && (
                                <span
                                  className="quest-table-more"
                                  title={rowRewards.slice(2).map((r) => r.name).join(', ')}
                                >
                                  +{rowRewards.length - 2}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="kaos-qe-prog-cell">
                          <span className={`quest-table-progress ${isComplete ? 'is-done' : doneSteps > 0 ? 'is-active' : ''}`}>
                            {isComplete ? '✓ ' : ''}{doneSteps}/{quest.stepsCount}
                          </span>
                          <button
                            type="button"
                            className="pill"
                            style={{ fontSize: 11, padding: '4px 9px' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              onNavigate(buildRoute('quests', quest.slug))
                            }}
                          >
                            {heroCopy.openGuide}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ padding: '12px 14px', borderTop: '1px solid rgba(114, 168, 228, 0.16)' }}>
          <KaosPaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredAndSorted.length}
            pageSize={pageSize}
            onPageChange={(next) => {
              setPage(next)
              document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            }}
            labels={{
              prev: heroCopy.prev,
              next: heroCopy.next,
              items: heroCopy.itemsUnit,
            }}
          />
        </div>
      </section>

      {mapModalTarget && (
        <ContextualMapModal
          open
          title={`Localização de ${mapModalTarget.name} (#${mapModalTarget.id})`}
          subtitle={`${mapModalTarget.npc ? `${mapModalTarget.npc} · ` : ''}${mapModalTarget.location}`}
          entitySlug={mapModalTarget.slug}
          layers={['quests', 'npcs', 'cities']}
          fullMapHref={buildRoute('map', mapModalTarget.slug)}
          onClose={() => setMapModalTarget(null)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  )
}
