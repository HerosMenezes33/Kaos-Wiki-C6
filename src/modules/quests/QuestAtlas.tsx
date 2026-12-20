import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { ContextualQuestMapPanel } from '../../components/map/ContextualQuestMapPanel'
import { PlayerPlanActionButton } from '../../components/PlayerPlanActionButton'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { GlobalImageLightbox, type LightboxImageItem } from '../../components/visual/GlobalImageLightbox'
import { QuestImageGallery } from '../../components/visual/QuestImageGallery'
import { formatEtaDuration } from '../../lib/navigation/navigationEngine'
import { useQuestNavigationController } from '../../lib/navigation/useQuestNavigationController'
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
  LocationBackdrop,
  QuestIcon,
  QuestTypeIcon,
  QUEST_TYPE_ASSETS,
  CLASS_1_QUEST_IDS,
  CLASS_2_QUEST_IDS,
  CLASS_3_QUEST_IDS,
  classifyQuestType,
  RaceBadgeList,
  RaceIcon,
  RichAttributeText,
  GAME_RESOURCE_ASSETS,
  SkillPointsAmount,
  ALL_C6_RACES,
  matchesRaceFilter,
  type RaceId,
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
import { loadQuestProgress, saveQuestProgress } from '../../lib/questStorage'
import { buildRoute } from '../../lib/router'
import { getItemByName, getMonsterById } from '../../services/platformData'
import {
  enrichQuestDetailIfReference,
  getQuestLocationVisual,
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
    raceLabel: string
    raceAllLabel: string
    clearFilters: string
    colQuest: string
    colLevel: string
    colStartNpc: string
    colLocation: string
    colRewards: string
    colProgress: string
    emptyTitle: string
    emptyDesc: string
    errorTitle: string
    errorRetry: string
    activeFiltersLabel: string
    repeatableTag: string
    freeLevel: string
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
    raceLabel: 'Raça',
    raceAllLabel: 'Todas',
    clearFilters: 'Limpar filtros',
    colQuest: 'Quest',
    colLevel: 'Nível',
    colStartNpc: 'NPC Inicial',
    colLocation: 'Localização',
    colRewards: 'Recompensas',
    colProgress: 'Progresso',
    emptyTitle: 'Nenhuma quest encontrada para os filtros aplicados',
    emptyDesc: 'Ajuste os critérios selecionados ou limpe os filtros para visualizar todas as 341 quests oficiais do Interlude C6.',
    errorTitle: 'Falha ao carregar o catálogo de quests',
    errorRetry: 'Tentar novamente',
    activeFiltersLabel: 'Filtros ativos',
    repeatableTag: 'Repetível',
    freeLevel: 'Livre',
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
    raceLabel: 'Race',
    raceAllLabel: 'All',
    clearFilters: 'Clear filters',
    colQuest: 'Quest',
    colLevel: 'Level',
    colStartNpc: 'Starting NPC',
    colLocation: 'Location',
    colRewards: 'Rewards',
    colProgress: 'Progress',
    emptyTitle: 'No quests match the current filters',
    emptyDesc: 'Adjust the selected criteria or clear filters to browse all 341 verified Interlude C6 quests.',
    errorTitle: 'Failed to load the quest catalog',
    errorRetry: 'Retry',
    activeFiltersLabel: 'Active filters',
    repeatableTag: 'Repeatable',
    freeLevel: 'Any',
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
    raceLabel: 'Раса',
    raceAllLabel: 'Все',
    clearFilters: 'Сбросить фильтры',
    colQuest: 'Квест',
    colLevel: 'Уровень',
    colStartNpc: 'Стартовый NPC',
    colLocation: 'Локация',
    colRewards: 'Награды',
    colProgress: 'Прогресс',
    emptyTitle: 'По выбранным фильтрам квесты не найдены',
    emptyDesc: 'Измените критерии поиска или сбросьте фильтры, чтобы увидеть все 341 квест Interlude C6.',
    errorTitle: 'Ошибка загрузки каталога квестов',
    errorRetry: 'Повторить',
    activeFiltersLabel: 'Активные фильтры',
    repeatableTag: 'Повторяемый',
    freeLevel: 'Любой',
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
    raceLabel: 'Raza',
    raceAllLabel: 'Todas',
    clearFilters: 'Limpiar filtros',
    colQuest: 'Misión',
    colLevel: 'Nivel',
    colStartNpc: 'NPC Inicial',
    colLocation: 'Ubicación',
    colRewards: 'Recompensas',
    colProgress: 'Progreso',
    emptyTitle: 'No se encontraron misiones con los filtros aplicados',
    emptyDesc: 'Ajusta los criterios o limpia los filtros para explorar las 341 misiones oficiales de Interlude C6.',
    errorTitle: 'Error al cargar el catálogo de misiones',
    errorRetry: 'Reintentar',
    activeFiltersLabel: 'Filtros activos',
    repeatableTag: 'Repetible',
    freeLevel: 'Libre',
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
  { id: 'class-1', tone: 'blue', iconId: 7562, iconKey: 'etc_gem_clear_i00.png', match: (q) => q.classTransferStage === 1 || CLASS_1_QUEST_IDS.has(q.id) },
  { id: 'class-2', tone: 'purple', iconId: 2621, iconKey: 'weapon_dual_sword_i00.png', match: (q) => q.classTransferStage === 2 || CLASS_2_QUEST_IDS.has(q.id) },
  { id: 'class-3', tone: 'gold', iconId: 6611, iconKey: 'weapon_the_sword_of_hero_i00.png', match: (q) => q.classTransferStage === 3 || CLASS_3_QUEST_IDS.has(q.id) },
  { id: 'noblesse', tone: 'teal', iconId: 7694, iconKey: 'accessory_noblesse_tiara_i00.png', match: (q) => NOBLESSE_IDS.has(q.id) },
  { id: 'subclass', tone: 'orange', iconId: 5011, iconKey: 'etc_badge_gold_i00.png', match: (q) => SUBCLASS_IDS.has(q.id) },
  { id: 'repeatable', tone: 'green', iconId: 57, iconKey: 'etc_adena_i00.png', match: (q) => Boolean(q.repeatable) },
  {
    id: 'recipes',
    tone: 'pink',
    iconId: 1666,
    iconKey: 'etc_recipe_white_i00.png',
    match: (q) => classifyQuestType(q) === 'material' || /recipe/i.test(`${q.rewardSummaryText ?? ''} ${(q.rewards ?? []).map((r) => r.name).join(' ')}`),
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

function rewardIconKey(reward: ReconciledQuestReward) {
  // The three C6 Dragon Bugles share the same art, including Dusk (Twilight).
  return reward.icon || getItemByName(reward.name)?.icon ||
    (reward.name === 'Dragon Bugle of Twilight' ? 'etc_bugle_i00.png' : null)
}

function questTextRenderer(detail: ReconciledQuestDetail, locale: string) {
  const icons = new Map<string, React.ReactNode>()
  const addItem = (name: string, id: number | string, icon?: string | null) => {
    if (!name || !icon) return
    const node = <ItemIcon canonicalId={id} iconKey={icon} name={name} size={18} decorative />
    const key = name.toLowerCase()
    icons.set(key, node)
    icons.set(key.replace('(grade ', '(').replace(/: ([dcbas])-grade$/i, ' $1'), node)
  }
  for (const item of detail.questItems) addItem(item.name, item.id, item.icon)
  for (const reward of detail.rewards) {
    if (!/^(exp|xp|sp|experience)\b/i.test(reward.name)) {
      addItem(reward.name, reward.gameItemId ?? reward.name, rewardIconKey(reward))
    }
  }
  for (const [name, asset] of Object.entries({
    exp: GAME_RESOURCE_ASSETS.xp, xp: GAME_RESOURCE_ASSETS.xp, sp: GAME_RESOURCE_ASSETS.sp,
    experience: GAME_RESOURCE_ASSETS.xp, experiência: GAME_RESOURCE_ASSETS.xp,
    'skill points': GAME_RESOURCE_ASSETS.sp, 'clan reputation': GAME_RESOURCE_ASSETS.crp,
    crp: GAME_RESOURCE_ASSETS.crp, adena: GAME_RESOURCE_ASSETS.adena, 'ancient adena': GAME_RESOURCE_ASSETS.ancient_adena,
  })) {
    icons.set(name, <img src={asset.path} width={18} height={18} alt="" />)
  }
  const names = [...icons.keys()].sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp('(?<![\\p{L}\\d])(' + names.join('|') + ')(?![\\p{L}\\d])', 'giu')
  return (text?: string | null, rewardSummary = false) => {
    if (!text) return null
    const parts = text.split(pattern)
    // Editorial summaries can describe a group or unlock without naming its items.
    if (rewardSummary && parts.length === 1) {
      const unlocks = detail.rewards.filter(r => r.type === 'unlock')
      const group = unlocks.length ? unlocks : detail.rewards
      const distinct = new Map(group.map(r => [rewardIconKey(r), r]))
      return <>
        {Array.from(distinct, ([key, reward]) => {
          const name = reward.name.toLowerCase()
          const icon = name.includes('reputation') ? icons.get('crp')
            : /^exp\b/.test(name) ? icons.get('exp') : icons.get(name)
          return icon ? <span key={key ?? name} className="quest-inline-asset" title={reward.name}>{icon}</span> : null
        })}{' '}{text}
      </>
    }
    return parts.map((part, i) => i % 2 ? (
    <span key={i} className="quest-inline-asset">{icons.get(part.toLowerCase())}{part}</span>
    ) : <RichAttributeText key={i} text={part} iconSize={16} locale={locale} />)
  }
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
              : rewardIconKey(reward)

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
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [mapModalTarget, setMapModalTarget] = useState<{ slug: string; name: string; id: number; npc?: string | null; location: string } | null>(null)
  const [lightboxState, setLightboxState] = useState<{ images: LightboxImageItem[]; index: number } | null>(null)
  const [mobileMapOpen, setMobileMapOpen] = useState(false)

  // Contextual search, race & category state (strictly independent of Global Wiki Search in Hero)
  const [query, setQuery] = useState('')
  const [raceFilter, setRaceFilter] = useState<'' | RaceId>('')
  const [detailFilterQuery, setDetailFilterQuery] = useState('')
  const [onlyPendingSteps, setOnlyPendingSteps] = useState(false)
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
    setCatalogError(null)
    fetchApiQuests({ limit: 400 }, ctrl.signal)
      .then((res) => {
        if (ctrl.signal.aborted) return
        if (res.error) {
          setCatalog([])
          setCatalogError(res.error)
        } else {
          setCatalog(res.items)
        }
        setCatalogLoaded(true)
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return
        setCatalog([])
        setCatalogError(err instanceof Error ? err.message : 'Erro ao carregar quests Interlude C6.')
        setCatalogLoaded(true)
      })
    return () => ctrl.abort()
  }, [reloadTick])

  // Load dedicated quest detail ONLY when on an individual quest route (/quests/:slug)
  useEffect(() => {
    setConfirmingReset(false)
    setDetailFilterQuery('')
    setOnlyPendingSteps(false)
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
      if (raceFilter) {
        const matches = matchesRaceFilter(
          {
            raceRestriction: quest.raceRestriction,
            eligibleRaces: quest.eligibleRaces,
            raceEligibilityStatus: quest.raceEligibilityStatus,
          },
          raceFilter,
        )
        if (!matches) return false
      }
      if (q) {
        const resolvedLoc = resolveQuestLocationName(quest.startingLocation, quest.startingCoords)
        const chain = NOBLESSE_IDS.has(quest.id) ? 'Noblesse Nobless Noble' : SUBCLASS_IDS.has(quest.id) ? 'Subclass' : ''
        const rewNames = (quest.rewards ?? []).map((r) => r.name).join(' ')
        const clsNames = (quest.eligibleClasses ?? []).join(' ')
        const typeLabel = QUEST_TYPE_ASSETS[classifyQuestType(quest)].labels[lang]
        const hay = `${quest.nameEn} #${quest.id} ${quest.id} ${quest.slug} ${quest.startingNpc ?? ''} ${resolvedLoc} ${quest.familyLabelPt} ${quest.category} ${typeLabel} ${quest.raceRestriction ?? ''} ${clsNames} ${chain} ${rewNames} ${quest.rewardSummaryText ?? ''}`.toLocaleLowerCase('pt-BR')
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
  }, [catalog, query, raceFilter, categoryCard, sortField, sortDir, lang])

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
    const raceCounts: Record<RaceId, number> = {
      human: 0,
      elf: 0,
      'dark-elf': 0,
      orc: 0,
      dwarf: 0,
    }
    for (const q of catalog) {
      if (q.repeatable) repeatable += 1
      else unique += 1
      for (const r of ALL_C6_RACES) {
        if (
          matchesRaceFilter(
            {
              raceRestriction: q.raceRestriction,
              eligibleRaces: q.eligibleRaces,
              raceEligibilityStatus: q.raceEligibilityStatus,
            },
            r,
          )
        ) {
          raceCounts[r] += 1
        }
      }
    }
    const categoryCounts: Record<string, number> = {}
    for (const def of QUEST_CATEGORY_CARD_META) {
      categoryCounts[def.id] = catalog.filter((q) => def.match(q)).length
    }
    return { total: catalog.length, unique, repeatable, categoryCounts, raceCounts }
  }, [catalog])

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

  const detailCompletedSteps = useMemo<Record<number, boolean>>(
    () => (detail ? getQuestStepProgress(detail.id, detail.legacySlugId) : {}),
    [detail, getQuestStepProgress],
  )

  const detailStartingLocName = useMemo(
    () => (detail ? resolveQuestLocationName(detail.startingLocation, detail.startingCoords) : null),
    [detail],
  )

  const emptySteps = useMemo(() => [] as ReconciledQuestDetail['steps'], [])
  const emptyNpcs = useMemo(() => [] as ReconciledQuestDetail['involvedNpcs'], [])

  // Single unified Navigation Controller shared by Panoramic GPS & Sticky Contextual Map
  const questNav = useQuestNavigationController({
    questId: detail?.gameQuestId ?? 0,
    questSlug: detail?.slug ?? '',
    questName: detail?.nameEn ?? '',
    startingNpc: detail?.startingNpc ?? null,
    startingLocation: detailStartingLocName,
    startingCoords: detail?.startingCoords ?? null,
    steps: detail?.steps ?? emptySteps,
    involvedNpcs: detail?.involvedNpcs ?? emptyNpcs,
    completedSteps: detailCompletedSteps,
  })

  // Scroll-sync: as the player scrolls through tutorial steps (L2Tools parity), sync sticky map to the visible step
  const lastManualStepClickRef = useRef<number>(0)
  const hasUserScrolledRef = useRef<boolean>(false)
  useEffect(() => {
    if (!detail || detail.steps.length <= 1) return
    hasUserScrolledRef.current = false
    const onScroll = () => {
      hasUserScrolledRef.current = true
    }
    const onPointerDown = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-testid^="quest-step-card-"], [data-testid="quest-contextual-sticky-map"]')) {
        lastManualStepClickRef.current = Date.now()
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="quest-step-card-"]'))
    if (cards.length === 0) {
      return () => {
        window.removeEventListener('scroll', onScroll)
        window.removeEventListener('pointerdown', onPointerDown)
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!hasUserScrolledRef.current) return
        if (Date.now() - lastManualStepClickRef.current < 1400) return
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible.length === 0) return
        const testId = visible[0].target.getAttribute('data-testid') || ''
        const order = Number(testId.replace('quest-step-card-', ''))
        if (Number.isFinite(order) && order > 0 && order !== questNav.selectedStepOrder) {
          questNav.selectStep(order)
        }
      },
      { rootMargin: '-18% 0px -58% 0px', threshold: 0.15 },
    )
    cards.forEach((el) => observer.observe(el))
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [detail?.gameQuestId, detail?.steps.length, questNav.selectedStepOrder, questNav.selectStep])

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
    const renderQuestText = questTextRenderer(detail, locale)
    const activeEditorialMeta =
      EDITORIAL_STATUS_META[detail.editorialStatus ?? 'partial-guide'] ?? EDITORIAL_STATUS_META['partial-guide']

    const secLabels =
      lang === 'en'
        ? {
            overview: 'Overview',
            gps: 'Quest GPS',
            steps: 'Step-by-Step Tutorial',
            requirements: 'Additional Requirements',
            objectives: 'Complementary Objectives',
            dialogs: 'Complementary Dialogs',
            rewards: 'Rewards',
            references: 'Related & References',
            complementaryDivider: 'Complementary Information',
            filterPlaceholder: 'Filter steps, NPCs or dialogs inside this quest…',
            pendingOnly: 'Pending only',
            clearFilter: 'Clear',
          }
        : lang === 'ru'
          ? {
              overview: 'Обзор',
              gps: 'GPS квеста',
              steps: 'Пошаговое руководство',
              requirements: 'Дополнительные требования',
              objectives: 'Дополнительные цели',
              dialogs: 'Дополнительные диалоги',
              rewards: 'Награды',
              references: 'Связанные и источники',
              complementaryDivider: 'Дополнительная информация',
              filterPlaceholder: 'Фильтр этапов, NPC или диалогов внутри квеста…',
              pendingOnly: 'Только невыполненные',
              clearFilter: 'Сброс',
            }
          : lang === 'es'
            ? {
                overview: 'Resumen',
                gps: 'GPS de la Quest',
                steps: 'Tutorial Paso a Paso',
                requirements: 'Requisitos Adicionales',
                objectives: 'Objetivos Complementarios',
                dialogs: 'Diálogos Complementarios',
                rewards: 'Recompensas',
                references: 'Relacionadas y Referencias',
                complementaryDivider: 'Información Complementaria',
                filterPlaceholder: 'Filtrar etapas, NPCs o diálogos de esta quest…',
                pendingOnly: 'Solo pendientes',
                clearFilter: 'Limpiar',
              }
            : {
                overview: 'Visão Geral',
                gps: 'GPS da Quest',
                steps: 'Tutorial Passo a Passo',
                requirements: 'Requisitos Adicionais',
                objectives: 'Objetivos Complementares',
                dialogs: 'Diálogos Complementares',
                rewards: 'Recompensas',
                references: 'Quests Relacionadas & Referências',
                complementaryDivider: 'Informações Complementares',
                filterPlaceholder: 'Filtrar etapas, NPCs ou diálogos desta quest…',
                pendingOnly: 'Somente pendentes',
                clearFilter: 'Limpar',
              }

    const qDetailFilter = detailFilterQuery.trim().toLocaleLowerCase('pt-BR')
    const visibleSteps = detail.steps.filter((step) => {
      if (onlyPendingSteps && selectedStepsDone[step.order]) return false
      if (!qDetailFilter) return true
      const hay = `${step.order} ${step.title} ${step.clientTitleEn ?? ''} ${step.completionNpcName ?? ''} ${step.summary} ${step.whatToDoPt ?? ''} ${step.howToReachPt ?? ''} ${step.dialogueHintPt ?? ''} ${step.locations.join(' ')}`.toLocaleLowerCase('pt-BR')
      return hay.includes(qDetailFilter)
    })

    const scrollToSection = (sectionId: string) => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    const detailQuestType = classifyQuestType(detail)
    const detailQuestTypeLabel = QUEST_TYPE_ASSETS[detailQuestType].labels[lang]

    const hasBranches = (detail.decisionsAndBranches?.length ?? 0) > 0
    const hasNpcsBlock = detail.involvedNpcs.length > 0
    const hasQuestItems = detail.questItems.length > 0
    const hasMonsters = detail.monsters.length > 0
    const hasObjectivesBlock = hasQuestItems || hasMonsters
    const hasComplementary = hasBranches || hasNpcsBlock || hasObjectivesBlock || relatedQuests.length > 0

    return (
      <div className="kaos-qe-shell" id="catalogo" data-testid="quest-detail-page" data-quest-type={detailQuestType}>
        {/* Sticky Integrated Navigation & Quest Title Header */}
        <nav className="kaos-qe-sticky-nav" aria-label="Navegação interna da quest" data-testid="quest-sticky-nav">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
            <button
              type="button"
              className="pill"
              data-testid="quest-back-btn"
              onClick={() => onNavigate('/quests')}
            >
              {heroCopy.backToCatalog}
            </button>
            <span className="kaos-qe-sticky-title">
              <QuestTypeIcon quest={detail} size={24} locale={locale} decorative />
              <span>{detail.nameEn}</span>
              <small>#{detail.gameQuestId}</small>
            </span>
          </div>

          <div className="kaos-qe-section-tabs" role="tablist" aria-label="Seções da quest">
            <button type="button" className="kaos-qe-section-tab" onClick={() => scrollToSection('quest-section-overview')}>
              <QuestIcon kind="rewards" size={16} locale={locale} decorative />
              <span>{secLabels.overview}</span>
            </button>
            <button type="button" className="kaos-qe-section-tab" onClick={() => scrollToSection('quest-section-steps')}>
              <span>{secLabels.steps}</span>
            </button>
            {hasNpcsBlock && (
              <button type="button" className="kaos-qe-section-tab" onClick={() => scrollToSection('quest-section-npcs')}>
                <span>NPCs ({detail.involvedNpcs.length})</span>
              </button>
            )}
            {hasObjectivesBlock && (
              <button type="button" className="kaos-qe-section-tab" onClick={() => scrollToSection('quest-section-objectives')}>
                <QuestIcon kind="objectives" size={16} locale={locale} decorative />
                <span>{secLabels.objectives}</span>
              </button>
            )}
            {relatedQuests.length > 0 && (
              <button type="button" className="kaos-qe-section-tab" onClick={() => scrollToSection('quest-section-references')}>
                <span>Quests Relacionadas</span>
              </button>
            )}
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
            <PlayerPlanActionButton
              compact
              className="link-chip"
              label="+ Player Hub"
              action={{
                kind: 'quest',
                questSlug: detail.slug,
                questTitle: detail.nameEn,
              }}
            />
            <PlayerPlanActionButton
              compact
              className="link-chip"
              label="★ Favoritar"
              action={{
                kind: 'favorite',
                entityType: 'quest',
                entityId: detail.slug,
                label: detail.nameEn,
              }}
            />
            <span className={`detail-status ${questPct === 100 ? 'done' : ''}`} data-testid="quest-detail-progress">
              <span className="status-dot" aria-hidden="true" />
              {questPct}% ({completedStepsCount}/{detail.steps.length})
            </span>
          </div>
        </nav>

        {/* 1. INFORMAÇÕES GERAIS — Regional Artwork Hero + Translucent Filter Overlay */}
        <section
          id="quest-section-overview"
          className="kaos-qe-detail-hero kaos-loc-host"
          aria-label={detail.nameEn}
          data-testid="quest-detail-hero"
        >
          <LocationBackdrop
            locationId={locVisual.id}
            locationName={locVisual.name}
            coords={detail.startingCoords}
            allowCoordFallback={!detail.startingLocation}
            variant="hero-panel"
          />
          <div className="kaos-qe-detail-hero-scrim" aria-hidden="true" />

          <div className="kaos-qe-detail-hero-inner">
            <div className="kaos-qe-detail-title-group">
              <div className={`kaos-qe-detail-icon-box is-type-${detailQuestType} ${detailQuestType === 'special' ? 'is-special' : ''}`}>
                <QuestTypeIcon quest={detail} size={42} locale={locale} />
              </div>
              <div>
                <div className="recipe-meta-row">
                  <span className={`category-chip kaos-qe-type-pill is-type-${detailQuestType}`}>{detailQuestTypeLabel}</span>
                  <span className="category-chip">{detail.familyLabelPt}</span>
                  <span className={`mini-tag ${detail.repeatable ? 'spoil' : ''}`}>
                    {detail.repeatable ? heroCopy.repeatableTag : 'Única'}
                  </span>
                  <span className={`quest-status-pill ${activeEditorialMeta.tone}`}>
                    {activeEditorialMeta.label}
                  </span>
                </div>
                <h1>{detail.nameEn}</h1>
                {detail.objectivePt && (
                  <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#f3f7ff', fontSize: '0.94rem', lineHeight: 1.5 }}>
                    {renderQuestText(detail.objectivePt)}
                  </p>
                )}
                <p style={{ margin: 0, color: '#a8bdd8', fontSize: '0.84rem', lineHeight: 1.5 }}>
                  {renderQuestText(detail.summaryPt)}
                </p>
              </div>
            </div>
          </div>

          {/* Nível | Raça | NPC | Localização | Modalidade */}
          <div className="kaos-qe-hero-meta-strip" aria-label="Resumo rápido da quest">
            <span className="kaos-qe-hero-meta-item">
              <span className="kaos-qe-hero-meta-label">Nível</span>
              <strong>{detail.minLevel !== null ? `Lv. ${detail.minLevel}${detail.maxLevel ? `–${detail.maxLevel}` : '+'}` : heroCopy.freeLevel}</strong>
            </span>
            <span className="kaos-qe-hero-meta-sep" aria-hidden="true">|</span>
            <span className="kaos-qe-hero-meta-item">
              <span className="kaos-qe-hero-meta-label">Raça</span>
              <RaceBadgeList
                restriction={detail.raceRestriction}
                eligibleRaces={detail.eligibleRaces}
                raceEligibilityStatus={detail.raceEligibilityStatus}
                size={20}
                locale={locale}
                compact
              />
              {detail.eligibleClasses && detail.eligibleClasses.length > 0 && (
                <span className="mini-tag" title={detail.eligibleClasses.join(', ')}>
                  {detail.eligibleClasses.slice(0, 3).join(', ')}
                  {detail.eligibleClasses.length > 3 ? ` +${detail.eligibleClasses.length - 3}` : ''}
                </span>
              )}
            </span>
            <span className="kaos-qe-hero-meta-sep" aria-hidden="true">|</span>
            <span className="kaos-qe-hero-meta-item">
              <span className="kaos-qe-hero-meta-label">NPC</span>
              <strong>
                {detail.startingNpcs.length > 0 ? (
                  detail.startingNpcs.map((n, idx) => (
                    <span key={n.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      {idx > 0 ? ', ' : ''}
                      <ItemIcon entityKind="npc" canonicalId={n.id} name={n.name} size={20} decorative />
                      <button type="button" className="inline-link" onClick={() => onNavigate(`/monsters/${n.id}`)}>
                        {n.name}
                      </button>
                    </span>
                  ))
                ) : (
                  detail.startingNpc ?? 'Não identificado'
                )}
              </strong>
            </span>
            <span className="kaos-qe-hero-meta-sep" aria-hidden="true">|</span>
            <span className="kaos-qe-hero-meta-item">
              <span className="kaos-qe-hero-meta-label">Localização</span>
              <strong>{locVisual.name}</strong>
            </span>
            <span className="kaos-qe-hero-meta-sep" aria-hidden="true">|</span>
            <span className="kaos-qe-hero-meta-item">
              <span className="kaos-qe-hero-meta-label">Modalidade</span>
              <strong>{detectQuestPartyMode(detail)}</strong>
            </span>
          </div>

          {/* RECOMPENSAS integradas ao Hero */}
          <div id="quest-section-rewards" className="kaos-qe-hero-rewards-box" aria-label={secLabels.rewards}>
            <div className="kaos-qe-hero-rewards-head">
              <span className="kaos-qe-hero-rewards-title">
                <QuestIcon kind="rewards" size={20} locale={locale} decorative />
                <span>{secLabels.rewards}</span>
              </span>
              {detail.rewardSummaryText && (
                <small style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>{renderQuestText(detail.rewardSummaryText, true)}</small>
              )}
            </div>
            {detail.rewards.length > 0 ? (
              <ul className="kaos-qe-hero-rewards-list">
                {detail.rewards.slice(0, 12).map((rew, idx) => {
                  const kindKey = rew.rewardKind ?? (rew.guaranteed ? 'guaranteed' : 'random')
                  const kindInfo = REWARD_KIND_LABEL[kindKey] ?? REWARD_KIND_LABEL.guaranteed
                  const qtyLabel = formatRewardQty(rew)
                  const lowName = String(rew.name || '').toLowerCase().trim()
                  const isExpRew = lowName === 'exp' || lowName === 'xp' || lowName.startsWith('experience') || /\bexp\b/.test(lowName)
                  const isSpRew = lowName === 'sp' || lowName.startsWith('skill point') || /\bsp\b/.test(lowName)
                  const isCrpRew = lowName.includes('reputation') || lowName === 'crp'
                  const isAaRew = lowName.includes('ancient adena')
                  const isAdenaRew = !isAaRew && (lowName === 'adena' || rew.gameItemId === 57)
                  const rawQtyVal = qtyLabel ? qtyLabel.replace(/^×\s*/, '') : rew.name
                  const qtyVal = isExpRew
                    ? rawQtyVal.replace(/\s*(EXP|XP)\b/gi, '').trim()
                    : isSpRew
                      ? rawQtyVal.replace(/\s*SP\b/gi, '').trim()
                      : rawQtyVal
                  const rewardTooltip = [
                    `${rew.name}${qtyLabel ? ` ${qtyLabel}` : ''}`,
                    kindInfo.label,
                    rew.note || '',
                    rew.gameItemId ? 'Clique para abrir os detalhes do item C6' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <li key={`${rew.name}-${idx}`} className="kaos-qe-hero-reward-chip" title={rewardTooltip}>
                      {isExpRew && isSpRew ? renderQuestText(rew.name) : isCrpRew ? (
                        <ClanReputationAmount amount={qtyVal} size={20} locale={locale} />
                      ) : isExpRew ? (
                        <ExperienceAmount amount={qtyVal} size={20} locale={locale} />
                      ) : isSpRew ? (
                        <SkillPointsAmount amount={qtyVal} size={20} locale={locale} />
                      ) : isAaRew ? (
                        <AncientAdenaAmount amount={qtyVal} size={18} locale={locale} />
                      ) : isAdenaRew ? (
                        <AdenaAmount amount={qtyVal} size={18} locale={locale} />
                      ) : (
                        <>
                          {rew.gameItemId ? <ItemRecipeIcons itemId={rew.gameItemId} iconSize={16} /> : null}
                          <ItemIcon canonicalId={rew.gameItemId ?? rew.name} iconKey={rewardIconKey(rew)} name={rew.name} size={22} decorative />
                          {rew.gameItemId ? (
                            <button type="button" className="inline-link" onClick={() => handleOpenRewardItem(rew)}>
                              {rew.name}{qtyLabel ? ` ${qtyLabel}` : ''}
                            </button>
                          ) : (
                            <span>{rew.name}{qtyLabel ? ` ${qtyLabel}` : ''}</span>
                          )}
                        </>
                      )}
                      {kindKey !== 'guaranteed' && <span className={`mini-tag ${kindInfo.tone}`}>{kindInfo.label}</span>}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="loot-empty" style={{ margin: 0 }}>Sem recompensas estruturadas confirmadas nas fontes.</p>
            )}
          </div>

          {/* Barra de Progresso na base do Hero */}
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#cbd5e1' }}>
              <span>Progresso · {completedStepsCount}/{detail.steps.length} etapas ({heroCopy.localProgressHint})</span>
              <strong style={{ color: questPct === 100 ? '#4ade80' : '#f4c95d' }}>{questPct}%</strong>
            </div>
            <div className="kaos-qe-progress-bar-track" role="progressbar" aria-valuenow={questPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="kaos-qe-progress-bar-fill" style={{ width: `${questPct}%` }} />
            </div>
          </div>
        </section>

        {/* FLUXO DEFINITIVO: CABEÇALHO -> 2 COLUNAS (72% TUTORIAL + 28% MAPA CONTEXTUAL STICKY) -> COMPLEMENTARES */}
        <div className="kaos-qe-detail-sections">
          {/* Mobile Quick Contextual Map Bar (Section 14 — visível apenas < 960px) */}
          <div className="kaos-mobile-map-bar" data-testid="mobile-contextual-map-bar">
            <div style={{ minWidth: 0 }}>
              <small style={{ opacity: 0.72, display: 'block', fontSize: '0.7rem' }}>
                Etapa {String(questNav.selectedStepOrder).padStart(2, '0')} · Mapa Contextual
              </small>
              <strong style={{ fontSize: '0.86rem' }}>
                {questNav.activeWaypoint?.label ?? detail.startingNpc ?? locVisual.name}
              </strong>
            </div>
            <button
              type="button"
              className="pill is-active"
              onClick={() => setMobileMapOpen((v) => !v)}
              data-testid="mobile-map-toggle-btn"
            >
              {mobileMapOpen ? 'Fechar Mapa ✕' : '📍 Abrir Mapa'}
            </button>
          </div>

          {/* 2. DUAS COLUNAS: TUTORIAL PASSO A PASSO (72%) + MAPA CONTEXTUAL STICKY (28%) */}
          <div className="kaos-quest-tutorial-layout" data-testid="quest-tutorial-layout">
            <div className="kaos-quest-tutorial-col">
              <section id="quest-section-steps" className="subpanel" aria-labelledby="quest-steps-heading">
            <header>
              <h2 id="quest-steps-heading" className="kaos-qe-section-title" style={{ fontSize: '1.05rem' }}>
                <QuestTypeIcon quest={detail} size={24} locale={locale} decorative />
                <span>{secLabels.steps}</span>
              </h2>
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

            {/* Filtro contextual discreto do tutorial */}
            <div className="kaos-qe-step-filter-inline" role="search" aria-label={secLabels.filterPlaceholder}>
              <input
                type="search"
                className="kaos-qe-hero-filter-input"
                value={detailFilterQuery}
                onChange={(e) => setDetailFilterQuery(e.target.value)}
                placeholder={secLabels.filterPlaceholder}
                aria-label={secLabels.filterPlaceholder}
              />
              <button
                type="button"
                className={`pill ${onlyPendingSteps ? 'is-active' : ''}`}
                aria-pressed={onlyPendingSteps}
                onClick={() => setOnlyPendingSteps((v) => !v)}
              >
                {secLabels.pendingOnly}
              </button>
              {(detailFilterQuery || onlyPendingSteps) && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    setDetailFilterQuery('')
                    setOnlyPendingSteps(false)
                  }}
                >
                  {secLabels.clearFilter}
                </button>
              )}
            </div>

            {detail.steps.length >= 4 && (
              <nav style={{ marginBottom: 12 }} aria-label="Índice clicável das etapas do guia">
                <div className="chip-cloud">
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

            {visibleSteps.length === 0 ? (
              <p className="loot-empty">Nenhuma etapa corresponde ao filtro atual.</p>
            ) : (
              <ul className="step-list quest-tutorial-list">
                {visibleSteps.map((step) => {
                  const checked = Boolean(selectedStepsDone[step.order])
                  const isNextStep = nextPendingStep?.order === step.order
                  const stepNumber = String(step.order).padStart(2, '0')
                  const qMedia = questStepMediaById[String(detail.gameQuestId)]
                  const stepImgs = qMedia?.steps?.[String(step.order)] ?? []
                  const stepPrimaryLocation = step.locations[0] || ''
                  const stepLocVisual = getQuestLocationVisual(
                    stepPrimaryLocation || (step.completionNpcCoords ? null : detail.startingLocation),
                    step.completionNpcCoords ?? detail.startingCoords,
                  )
                  const stepLocLabel = stepPrimaryLocation || stepLocVisual.name
                  const isSelectedStep = questNav.selectedStepOrder === step.order
                  const stepWpIdx = questNav.allWaypoints.findIndex((w) => w.stepOrders?.includes(step.order))
                  const stepSegments =
                    step.order > 1 && questNav.fullRoute && stepWpIdx > 0
                      ? questNav.fullRoute.segments.filter((seg) => seg.waypointToIndex === stepWpIdx)
                      : []
                  const totalSegDist = stepSegments.reduce((acc, s) => acc + s.distanceUnits, 0)
                  const totalSegDur = stepSegments.reduce((acc, s) => acc + s.durationSeconds, 0)
                  const totalSegAdena = stepSegments.reduce((acc, s) => acc + s.costAdena, 0)
                  const hasTp = stepSegments.some((s) => s.type === 'teleport')
                  const hasSoe = stepSegments.some((s) => s.type === 'soe')
                  const hasUnk = stepSegments.some((s) => s.type === 'unverified')
                  const transportLabel = hasSoe && hasTp
                    ? 'SOE + Gatekeeper + Caminhada'
                    : hasTp
                      ? 'Gatekeeper + Caminhada'
                      : hasSoe
                        ? 'Scroll of Escape + Caminhada'
                        : hasUnk
                          ? 'Trecho não verificado'
                          : 'Caminhada'
                  const stepFromLabel =
                    stepSegments.length > 0
                      ? questNav.allWaypoints[stepSegments[0].waypointFromIndex]?.label ?? 'Origem'
                      : ''
                  const stepToLabel =
                    stepSegments.length > 0
                      ? questNav.allWaypoints[stepSegments[stepSegments.length - 1].waypointToIndex]?.label ??
                        step.completionNpcName ??
                        stepLocLabel
                      : ''
                  return (
                    <li
                      key={step.order}
                      id={`quest-step-${step.order}`}
                      data-testid={`quest-step-card-${step.order}`}
                      data-selected={isSelectedStep ? 'true' : 'false'}
                      className={`quest-step-card kaos-loc-host ${stepLocVisual.verified ? 'has-loc-backdrop' : ''} ${checked ? 'done' : ''} ${isNextStep ? 'is-next-step' : ''} ${isSelectedStep ? 'is-selected-step' : ''}`}
                      data-step-location={stepLocVisual.id ?? ''}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('input, button, a, label, details, summary')) return
                        questNav.selectStep(step.order)
                      }}
                    >
                      <LocationBackdrop
                        locationId={stepLocVisual.id}
                        locationName={stepLocLabel}
                        coords={step.completionNpcCoords}
                        allowCoordFallback={!stepPrimaryLocation}
                        variant="step-card"
                      />
                      <div className="quest-step-card-top">
                        <label className="quest-step-check-label">
                          <input
                            className="l2-checkbox"
                            type="checkbox"
                            data-testid={`quest-step-check-${step.order}`}
                            checked={checked}
                            onChange={(e) => {
                              const isChecked = e.target.checked
                              toggleStep(detail.id, step.order, isChecked)
                              if (isChecked) {
                                const nextUnfinished =
                                  detail.steps.find((s) => s.order > step.order && !selectedStepsDone[s.order]) ??
                                  detail.steps.find((s) => s.order !== step.order && !selectedStepsDone[s.order])
                                if (nextUnfinished) {
                                  questNav.selectStep(nextUnfinished.order)
                                  window.setTimeout(() => {
                                    document
                                      .getElementById(`quest-step-${nextUnfinished.order}`)
                                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                  }, 80)
                                }
                              }
                            }}
                          />
                          <span className="quest-step-heading">
                            <strong>{stepNumber} — {stepLocVisual.name}</strong>
                            <span className="kaos-qe-step-sub-title">· {step.clientTitleEn || step.title}</span>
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
                                size={38}
                              />
                            )}
                            <div className="quest-step-npc-meta">
                              {step.completionNpcName && (
                                <span>
                                  <strong>{step.completionNpcId ? 'NPC:' : 'Local / Alvo:'}</strong>{' '}
                                  {step.completionNpcCoords ? (
                                    <button
                                      type="button"
                                      className="inline-link"
                                      data-testid={`step-npc-focus-${step.order}`}
                                      title="Focar NPC no mapa contextual lateral"
                                      onClick={() =>
                                        questNav.focusWorldCoords(
                                          step.completionNpcCoords!,
                                          step.completionNpcName ?? undefined,
                                          step.order,
                                        )
                                      }
                                    >
                                      {step.completionNpcName}
                                    </button>
                                  ) : (
                                    <span title="Coordenadas C6 deste alvo indisponíveis nesta etapa">
                                      {step.completionNpcName}{' '}
                                      <small style={{ opacity: 0.68, fontWeight: 400 }}>(sem coords C6)</small>
                                    </span>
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
                                data-testid={`step-view-map-${step.order}`}
                                style={{ marginLeft: 'auto', fontSize: 11 }}
                                onClick={() =>
                                  questNav.focusWorldCoords(
                                    step.completionNpcCoords!,
                                    step.completionNpcName ?? undefined,
                                    step.order,
                                  )
                                }
                              >
                                Ver no Mapa →
                              </button>
                            )}
                          </div>
                        )}

                        {stepSegments.length > 0 && totalSegDist > 25 && (
                          <details className="kaos-step-travel-details" data-testid={`step-travel-details-${step.order}`}>
                            <summary className="kaos-step-travel-summary">
                              <span className="kaos-step-travel-route">
                                {stepFromLabel} → {stepToLabel}
                              </span>
                              <span className="kaos-step-travel-meta">
                                {transportLabel} |{' '}
                                {totalSegAdena > 0 ? `${totalSegAdena.toLocaleString()} Adena` : 'Grátis'} |{' '}
                                <strong>{formatEtaDuration(totalSegDur)}</strong> |{' '}
                                <span className="kaos-step-travel-expand-label">Detalhes ▾</span>
                              </span>
                            </summary>
                            <div className="kaos-step-travel-body">
                              <ol className="kaos-step-travel-list">
                                {stepSegments.map((seg, sIdx) => (
                                  <li key={`${step.order}-seg-${sIdx}`}>
                                    <span>
                                      {seg.type === 'teleport'
                                        ? `✦ Teleporte Gatekeeper (${seg.gatekeeperFrom ?? ''} → ${seg.gatekeeperTo ?? seg.label})`
                                        : seg.type === 'soe'
                                          ? `↺ Scroll of Escape (${seg.soeTownName ?? seg.label})`
                                          : seg.type === 'unverified'
                                            ? `⚠ Trecho não verificado (${seg.label})`
                                            : `↗ Caminhada (${seg.label})`}
                                    </span>
                                    <span>
                                      {Math.round(seg.distanceUnits).toLocaleString()} u · {formatEtaDuration(seg.durationSeconds)}
                                      {seg.costAdena > 0 ? ` · ${seg.costAdena.toLocaleString()} Adena` : ' · Grátis'}
                                    </span>
                                  </li>
                                ))}
                              </ol>
                              <div className="kaos-step-travel-footer">
                                <span>
                                  Total: <strong>{totalSegAdena > 0 ? `${totalSegAdena.toLocaleString()} Adena` : '0 Adena'}</strong> ·{' '}
                                  {formatEtaDuration(totalSegDur)}
                                </span>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    className="pill"
                                    style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                                    onClick={() => {
                                      if (stepWpIdx >= 0) questNav.navigateToWaypoint(stepWpIdx)
                                    }}
                                  >
                                    ▶ Ver rota no mapa
                                  </button>
                                  <button
                                    type="button"
                                    className="pill"
                                    style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                                    onClick={() => onNavigate('/craft/teleport')}
                                  >
                                    Teleport Cost ↗
                                  </button>
                                </div>
                              </div>
                            </div>
                          </details>
                        )}

                        <div className="quest-step-block">
                          <span className="quest-step-label">Como chegar</span>
                          <p>{step.howToReachPt ?? `Siga até ${step.locations.join(', ') || locVisual.name}.`}</p>
                        </div>

                        <div className="quest-step-block">
                          <span className="quest-step-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <QuestIcon kind="objectives" size={16} locale={locale} decorative />
                            <span>O que fazer</span>
                          </span>
                          <p><RichAttributeText text={step.whatToDoPt ?? step.summary} iconSize={16} locale={locale} /></p>
                          {step.dialogueHintPt && (
                            <p className="quest-step-dialogue" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <QuestIcon kind="dialogs" size={16} locale={locale} decorative />
                              <strong>Diálogo / Interação:</strong> <span>{step.dialogueHintPt}</span>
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
                              {step.stepMonsters?.slice(0, 6).map((m) =>
                                step.completionNpcCoords ? (
                                  <button
                                    key={`sm-${m.id}`}
                                    type="button"
                                    className="link-chip"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                                    title="Focar área deste objetivo no mapa contextual"
                                    onClick={() =>
                                      questNav.focusWorldCoords(
                                        step.completionNpcCoords!,
                                        m.name,
                                        step.order,
                                      )
                                    }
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
                                ) : (
                                  <span
                                    key={`sm-${m.id}`}
                                    className="category-chip"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                                    title="Sem coordenadas C6 individuais vinculadas nesta etapa"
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
                                  </span>
                                ),
                              )}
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
                          <QuestImageGallery
                            images={stepImgs}
                            ariaLabel={`Referências visuais da etapa ${stepNumber}`}
                            onOpenImage={(imgs, idx) => setLightboxState({ images: imgs, index: idx })}
                          />
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
              </section>
            </div>

            <aside
              className={`kaos-quest-sticky-col ${mobileMapOpen ? 'is-mobile-open' : ''}`}
              aria-label="Mapa contextual da quest"
            >
              <ContextualQuestMapPanel
                controller={questNav}
                startingLocation={locVisual.name}
                locale={locale}
              />
            </aside>
          </div>

          {/* 4. INFORMAÇÕES COMPLEMENTARES (sem seções vazias nem duplicadas) */}
          {hasComplementary && (
            <>
              <div className="kaos-qe-complementary-divider" role="separator">
                <span>{secLabels.complementaryDivider}</span>
              </div>

              <KaosContentContainer data-testid="quest-detail-complementary-container">
                {/* Decisões / Rotas Alternativas (somente quando existirem na quest) */}
                {hasBranches && (
                  <KaosContentSection id="quest-section-requirements">
                    <section className="subpanel quest-requirements-box" aria-labelledby="quest-branches-heading">
                      <header>
                        <h2 id="quest-branches-heading" className="kaos-qe-section-title" style={{ fontSize: '0.96rem' }}>
                          Decisões, Rotas & Recompensas Alternativas ({detail.decisionsAndBranches!.length})
                        </h2>
                      </header>
                      <ul className="quest-req-list" style={{ margin: 0, gap: 4 }}>
                        {detail.decisionsAndBranches!.map((note, idx) => (
                          <li key={idx} style={{ fontSize: '0.82rem' }}>
                            <RichAttributeText text={note} iconSize={15} locale={locale} />
                          </li>
                        ))}
                      </ul>
                    </section>
                  </KaosContentSection>
                )}

                {/* NPCs da Jornada em grid compacto com retratos reais */}
                {hasNpcsBlock && (
                  <KaosContentSection id="quest-section-npcs">
                    <section className="subpanel" aria-labelledby="quest-npcs-heading">
                      <header>
                        <h2 id="quest-npcs-heading" className="kaos-qe-section-title" style={{ fontSize: '0.96rem' }}>
                          NPCs da Jornada ({detail.involvedNpcs.length})
                        </h2>
                        <span>{detail.involvedNpcs.length} NPCs</span>
                      </header>
                      <ul className="kaos-qe-entity-grid is-npcs">
                        {detail.involvedNpcs.slice(0, 14).map((npc) => (
                          <li key={npc.id} className="kaos-qe-entity-chip">
                            <span className="quest-entity-inline">
                              <ItemIcon entityKind="npc" canonicalId={npc.id} name={npc.name} size={24} decorative />
                              <button
                                type="button"
                                className="inline-link"
                                title={npc.name}
                                onClick={() => onNavigate(`/monsters/${npc.id}`)}
                              >
                                {npc.name}
                              </button>
                            </span>
                            <span className={`mini-tag ${npc.isStart ? 'spoil' : ''}`}>
                              {npc.isStart ? 'Inicial' : 'Etapa'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </KaosContentSection>
                )}

                {/* Objetivos complementares em grid multi-coluna compacto */}
                {hasObjectivesBlock && (
                  <KaosContentSection id="quest-section-objectives">
                    <section className="subpanel" aria-labelledby="quest-objectives-heading">
                      <header>
                        <h2 id="quest-objectives-heading" className="kaos-qe-section-title" style={{ fontSize: '0.96rem' }}>
                          <QuestIcon kind="objectives" size={20} locale={locale} decorative />
                          <span>{secLabels.objectives}</span>
                        </h2>
                        <span>
                          {[
                            hasQuestItems ? `${detail.questItems.length} itens` : null,
                            hasMonsters ? `${detail.monsters.length} monstros` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </header>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {hasQuestItems && (
                          <div>
                            <h3 id="quest-items-heading" style={{ fontSize: '0.84rem', margin: '0 0 6px' }}>
                              Itens de Quest ({detail.questItems.length})
                            </h3>
                            <ul className="kaos-qe-entity-grid">
                              {detail.questItems.slice(0, 20).map((qi) => (
                                <li key={qi.id} className="kaos-qe-entity-chip">
                                  <span className="quest-entity-inline">
                                    <ItemIcon canonicalId={qi.id} iconKey={qi.icon} name={qi.name} size={20} decorative />
                                    <button
                                      type="button"
                                      className="inline-link"
                                      title={qi.name}
                                      onClick={() => onNavigate(buildRoute('items', String(qi.id)))}
                                    >
                                      {qi.name}
                                    </button>
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {hasMonsters && (
                          <div>
                            <h3 id="quest-mobs-heading" style={{ fontSize: '0.84rem', margin: '0 0 6px' }}>
                              Monstros Envolvidos ({detail.monsters.length})
                            </h3>
                            <ul className="kaos-qe-entity-grid">
                              {detail.monsters.slice(0, 16).map((mob) => {
                                const atlasMob = getMonsterById(mob.id)
                                const label = `${mob.name}${mob.level ? ` (Nv.${mob.level})` : ''}`
                                return (
                                  <li key={mob.id} className="kaos-qe-entity-chip">
                                    <span className="quest-entity-inline">
                                      <ItemIcon entityKind="monster" canonicalId={mob.id} iconKey={mob.localPortrait} name={mob.name} size={20} decorative />
                                      <button
                                        type="button"
                                        className="inline-link"
                                        title={label}
                                        onClick={() => onNavigate(buildRoute('monsters', atlasMob ? atlasMob.slug : String(mob.id)))}
                                      >
                                        {label}
                                      </button>
                                    </span>
                                    {mob.isRaidBoss && <span className="mini-tag drop">Raid Boss</span>}
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                    </section>
                  </KaosContentSection>
                )}

                {/* Quests Relacionadas (sem caixa redundante de Referências) */}
                {relatedQuests.length > 0 && (
                  <KaosContentSection id="quest-section-references">
                    <section className="subpanel" aria-labelledby="quest-related-heading">
                      <header>
                        <h2 id="quest-related-heading" className="kaos-qe-section-title" style={{ fontSize: '0.96rem' }}>
                          <span>Quests Relacionadas ({relatedQuests.length})</span>
                        </h2>
                        <span>Quest #{detail.gameQuestId} · Interlude C6</span>
                      </header>
                      <div className="chip-cloud">
                        {relatedQuests.map((rq) => (
                          <button
                            key={rq.id}
                            type="button"
                            className="link-chip"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            onClick={() => onNavigate(buildRoute('quests', rq.slug))}
                          >
                            <QuestTypeIcon quest={rq} size={18} locale={locale} decorative />
                            <span>{rq.nameEn}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  </KaosContentSection>
                )}
              </KaosContentContainer>
            </>
          )}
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

        {lightboxState && (
          <GlobalImageLightbox
            images={lightboxState.images}
            activeIndex={lightboxState.index}
            onChangeIndex={(nextIdx) =>
              setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
            }
            onClose={() => setLightboxState(null)}
          />
        )}
      </div>
    )
  }

  // ==================== UNIFIED QUEST ENGINE CATALOG (/quests) ====================
  const activeCategoryLabel = categoryCard
    ? heroCopy.cards[categoryCard].title
    : heroCopy.tableHeadingAll

  const hasActiveFilters = Boolean(query.trim() || raceFilter || categoryCard)
  const clearAllFilters = () => {
    setQuery('')
    setCategoryCard('')
    setRaceFilter('')
    setPage(1)
  }

  const activeFilterChips: Array<{ id: string; label: string; onClear: () => void }> = []
  if (categoryCard) {
    activeFilterChips.push({
      id: `cat-${categoryCard}`,
      label: heroCopy.cards[categoryCard].title,
      onClear: () => {
        setCategoryCard('')
        setPage(1)
      },
    })
  }
  if (raceFilter) {
    activeFilterChips.push({
      id: `race-${raceFilter}`,
      label: `${heroCopy.raceLabel}: ${raceFilter === 'dark-elf' ? 'Dark Elf' : raceFilter.charAt(0).toUpperCase() + raceFilter.slice(1)}`,
      onClear: () => {
        setRaceFilter('')
        setPage(1)
      },
    })
  }
  if (query.trim()) {
    activeFilterChips.push({
      id: 'search',
      label: `"${query.trim()}"`,
      onClear: () => {
        setQuery('')
        setPage(1)
      },
    })
  }

  return (
    <div className="kaos-qe-shell is-scenic-hero" data-standard="KAOS-Quest-Engine-Unified" data-testid="quests-catalog-page">
      <header
        className="kaos-scenic-hero is-quests-c6"
        aria-label={heroCopy.title}
        data-testid="quests-scenic-hero"
      >
        <h1 className="sr-only">{heroCopy.title}</h1>
        <div
          className="kaos-scenic-hero-bg is-quests-c6"
          style={{ backgroundImage: "url('/assets/hero-banners/hero-quests-c6-4k.webp?v=kaosii2')" }}
          role="img"
          aria-label="Quests — Interlude C6 Panorama"
        />
        <div className="kaos-scenic-hero-fade is-quests-c6" aria-hidden="true" />
      </header>

      {/* KAOS Global Content Container: Categorias + Busca + Raças + Paginação + Tabela integrados */}
      <KaosContentContainer id="catalogo" data-testid="quests-global-container">
        <KaosContentSection>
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
        </KaosContentSection>

        <KaosContentSection flush>
          <section className="kaos-catalog-panel" aria-label="Catálogo completo de quests Interlude C6" data-testid="quests-unified-table-panel">
        <FilterPaginationBar
          title={activeCategoryLabel}
          count={filteredAndSorted.length}
          locale={locale}
          leftExtra={
            hasActiveFilters ? (
              <button
                type="button"
                className="pill is-active"
                data-testid="quests-clear-all-btn"
                onClick={clearAllFilters}
              >
                {heroCopy.clearFilters} ✕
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

        <div className="kaos-qe-filter-bars" data-testid="quests-filter-bars">
          <div className="kaos-qe-race-filter-strip" role="group" aria-label={heroCopy.raceLabel} data-testid="quests-race-filter-strip">
            <span className="kaos-qe-race-filter-label">{heroCopy.raceLabel}</span>
            <button
              type="button"
              className={`kaos-qe-race-btn is-all-btn ${raceFilter === '' ? 'is-active' : ''}`}
              aria-pressed={raceFilter === ''}
              data-race-filter="all"
              onClick={() => {
                setRaceFilter('')
                setPage(1)
              }}
            >
              <span>{heroCopy.raceAllLabel}</span>
              <span className="kaos-qe-filter-count">{questHeroStats.total}</span>
            </button>
            {ALL_C6_RACES.map((raceId) => {
              const active = raceFilter === raceId
              return (
                <button
                  key={raceId}
                  type="button"
                  className={`kaos-qe-race-btn ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  data-race-filter={raceId}
                  onClick={() => {
                    setRaceFilter((cur) => (cur === raceId ? '' : raceId))
                    setPage(1)
                  }}
                >
                  <RaceIcon race={raceId} size={20} showLabel locale={locale} compact />
                  <span className="kaos-qe-filter-count">{questHeroStats.raceCounts[raceId]}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className={`kaos-qe-table-wrap ${pageItems.length === 0 ? 'is-empty' : ''}`}>
          {!catalogLoaded ? (
            <div className="kaos-qe-empty-state" role="status">
              <p>Carregando catálogo oficial Interlude C6…</p>
            </div>
          ) : catalogError ? (
            <div className="kaos-qe-empty-state is-error" role="alert" data-testid="quests-load-error">
              <h3>{heroCopy.errorTitle}</h3>
              <p>{catalogError}</p>
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  setCatalogLoaded(false)
                  setReloadTick((t) => t + 1)
                }}
              >
                {heroCopy.errorRetry}
              </button>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="kaos-qe-empty-state" role="status" data-testid="quests-empty-state">
              <h3>{heroCopy.emptyTitle}</h3>
              <p>{heroCopy.emptyDesc}</p>
              {activeFilterChips.length > 0 && (
                <div className="kaos-qe-empty-filters" aria-label={heroCopy.activeFiltersLabel}>
                  <span className="kaos-qe-empty-filters-label">{heroCopy.activeFiltersLabel}:</span>
                  {activeFilterChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      className="kaos-qe-active-filter-chip"
                      onClick={chip.onClear}
                    >
                      <span>{chip.label}</span>
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="pill is-active"
                data-testid="quests-empty-clear-btn"
                onClick={clearAllFilters}
              >
                {heroCopy.clearFilters}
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
                      {heroCopy.colQuest} {sortField === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      className={`quest-sort-btn ${sortField === 'level' ? 'is-sorted' : ''}`}
                      onClick={() => toggleSort('level')}
                    >
                      {heroCopy.colLevel} {sortField === 'level' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                    </button>
                  </th>
                  <th scope="col">{heroCopy.colStartNpc}</th>
                  <th scope="col">{heroCopy.colLocation}</th>
                  <th scope="col">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <QuestIcon kind="rewards" size={16} locale={locale} decorative />
                      <span>{heroCopy.colRewards}</span>
                    </span>
                  </th>
                  <th scope="col">{heroCopy.colProgress}</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((quest) => {
                  const saved = getQuestStepProgress(quest.questId, `quest:${quest.slug}`)
                  const doneSteps = Object.values(saved).filter(Boolean).length
                  const isComplete = quest.stepsCount > 0 && doneSteps >= quest.stepsCount
                  const locVisual = getQuestLocationVisual(quest.startingLocation, quest.startingCoords)
                  const rowRewards = quest.rewards ?? []
                  const qType = classifyQuestType(quest)
                  const showRacePill =
                    quest.raceEligibilityStatus === 'specific' ||
                    (quest.raceEligibilityStatus !== 'universal' &&
                      Boolean(quest.raceRestriction) &&
                      !/^todas|^all/i.test(quest.raceRestriction))

                  return (
                    <tr
                      key={quest.id}
                      className={`kaos-qe-row ${isComplete ? 'is-done' : ''} ${locVisual.verified ? 'has-loc-backdrop' : ''}`}
                      data-quest-id={quest.id}
                      data-quest-type={qType}
                      data-location-id={locVisual.id ?? ''}
                      onClick={() => onNavigate(buildRoute('quests', quest.slug))}
                    >
                      <td>
                        <div className="kaos-qe-quest-cell">
                          <span className={`kaos-qe-quest-icon is-type-${qType} ${qType === 'special' ? 'is-special' : ''}`}>
                            <QuestTypeIcon quest={quest} size={30} locale={locale} />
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
                                <span className="mini-tag spoil" title={heroCopy.repeatableTag}>
                                  {heroCopy.repeatableTag}
                                </span>
                              )}
                            </div>
                            <div className="kaos-qe-quest-sub">
                              <span>#{quest.id}</span>
                              <span aria-hidden="true">·</span>
                              <span>{quest.familyLabelPt}</span>
                              {showRacePill && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <RaceBadgeList
                                    restriction={quest.raceRestriction}
                                    eligibleRaces={quest.eligibleRaces}
                                    raceEligibilityStatus={quest.raceEligibilityStatus}
                                    size={16}
                                    locale={locale}
                                    compact
                                    showAllFallback={false}
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="kaos-qe-lvl-pill">
                          {quest.minLevel !== null ? `${quest.minLevel}+` : heroCopy.freeLevel}
                        </span>
                      </td>

                      <td>
                        {quest.startingNpc ? (
                          quest.startingNpcId ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                              <ItemIcon entityKind="npc" canonicalId={quest.startingNpcId} name={quest.startingNpc} size={22} decorative />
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
                            </span>
                          ) : (
                            <span>{quest.startingNpc}</span>
                          )
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>

                      <td className="kaos-qe-loc-td">
                        {locVisual.verified && (
                          <LocationBackdrop
                            locationId={locVisual.id}
                            variant="table-row"
                          />
                        )}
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
        </KaosContentSection>
      </KaosContentContainer>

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
