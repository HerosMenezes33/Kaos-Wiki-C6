import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'

/**
 * Definitive 4-Tier Visual Quest Classification (Interlude C6 Standard):
 * Strict Priority: 1. class_transfer > 2. special > 3. material > 4. normal
 */
export type QuestType = 'class_transfer' | 'normal' | 'special' | 'material'
export type QuestSectionIconKind = 'objectives' | 'dialogs' | 'rewards'
export type QuestIconKind = QuestType | QuestSectionIconKind | 'quest' | 'contract'

export const QUEST_TYPE_ORDER: QuestType[] = ['class_transfer', 'normal', 'special', 'material']

export interface QuestIconMeta {
  kind: QuestIconKind
  path: string
  labels: Record<ShortLang, string>
  descriptions: Record<ShortLang, string>
}

export const QUEST_TYPE_ASSETS: Record<QuestType, QuestIconMeta> = {
  class_transfer: {
    kind: 'class_transfer',
    path: '/assets/quests/quest-scroll.png?v=ref3',
    labels: {
      pt: 'Quests de Transferência de Classe',
      en: 'Class Transfer Quests',
      es: 'Misiones de cambio de clase',
      ru: 'Квесты на смену профессии',
    },
    descriptions: {
      pt: 'Quests de 1ª, 2ª e 3ª profissão (transferência de classe Interlude C6)',
      en: '1st, 2nd and 3rd profession class transfer quests (Interlude C6)',
      es: 'Misiones de 1.ª, 2.ª y 3.ª profesión (cambio de clase Interlude C6)',
      ru: 'Квесты 1-й, 2-й и 3-й профессии (Interlude C6)',
    },
  },
  normal: {
    kind: 'normal',
    path: '/assets/quests/contract-scroll.png?v=ref3',
    labels: {
      pt: 'Quests Normais',
      en: 'Normal Quests',
      es: 'Misiones normales',
      ru: 'Обычные квесты',
    },
    descriptions: {
      pt: 'Quests iniciais, de vilas, exploração, Adena, experiência e missões comuns',
      en: 'Starter, village, exploration, Adena, XP and standard missions',
      es: 'Misiones iniciales, de aldeas, exploración, Adena, XP y comunes',
      ru: 'Стартовые, городские, обычные и повторяемые задания',
    },
  },
  special: {
    kind: 'special',
    path: '/assets/l2-icons/etc_royal_membership_i00.png',
    labels: {
      pt: 'Quests Especiais',
      en: 'Special Quests',
      es: 'Misiones especiales',
      ru: 'Особые квесты',
    },
    descriptions: {
      pt: 'Subclass, Noblesse, acesso a Grand Bosses, Raid Bosses especiais e cadeias épicas',
      en: 'Subclass, Noblesse, Grand Boss / special Raid Boss access and epic chains',
      es: 'Subclass, Noblesse, acceso a Grand Bosses, Raid Bosses especiales y cadenas épicas',
      ru: 'Сабкласс, Нублес, доступ к Гранд и Рейд Боссам и эпические цепочки',
    },
  },
  material: {
    kind: 'material',
    path: '/assets/items/etc_pouch_yellow_i00.png',
    labels: {
      pt: 'Quests de Materiais',
      en: 'Material Quests',
      es: 'Misiones de materiales',
      ru: 'Квесты на материалы',
    },
    descriptions: {
      pt: 'Quests cuja finalidade principal é obter materiais de craft, recipes e peças',
      en: 'Quests primarily aimed at farming crafting materials, recipes and parts',
      es: 'Misiones cuyo objetivo principal es obtener materiales de craft, recetas y piezas',
      ru: 'Квесты, предназначенные для добычи ресурсов крафта, рецептов и кусков',
    },
  },
}

export const QUEST_SECTION_ICON_ASSETS: Record<QuestSectionIconKind, QuestIconMeta> = {
  objectives: {
    kind: 'objectives',
    path: '/assets/quests/section-objectives.png?v=ref3',
    labels: {
      pt: 'Objetivos',
      en: 'Objectives',
      ru: 'Цели',
      es: 'Objetivos',
    },
    descriptions: {
      pt: 'Bússola medieval — objetivos e rota da quest',
      en: 'Medieval compass — quest objectives and path',
      ru: 'Средневековый компас — цели и маршрут квеста',
      es: 'Brújula medieval — objetivos y ruta de la quest',
    },
  },
  dialogs: {
    kind: 'dialogs',
    path: '/assets/quests/section-dialogs.png?v=ref3',
    labels: {
      pt: 'Diálogos',
      en: 'Dialogs',
      ru: 'Диалоги',
      es: 'Diálogos',
    },
    descriptions: {
      pt: 'Pergaminho, pena e balões — diálogos e interações com NPCs',
      en: 'Parchment, quill and speech bubbles — NPC dialogs',
      ru: 'Пергамент, перо и диалоги с NPC',
      es: 'Pergamino, pluma y globos — diálogos con NPCs',
    },
  },
  rewards: {
    kind: 'rewards',
    path: '/assets/quests/section-rewards.png?v=ref3',
    labels: {
      pt: 'Recompensas',
      en: 'Rewards',
      ru: 'Награды',
      es: 'Recompensas',
    },
    descriptions: {
      pt: 'Bolsa medieval de moedas — recompensas verificadas da quest',
      en: 'Medieval coin pouch — verified quest rewards',
      ru: 'Средневековый кошель монет — награды за квест',
      es: 'Bolsa medieval de monedas — recompensas de la quest',
    },
  },
}

export const QUEST_ICON_ASSETS: Record<QuestIconKind, QuestIconMeta> = {
  ...QUEST_TYPE_ASSETS,
  ...QUEST_SECTION_ICON_ASSETS,
  quest: QUEST_TYPE_ASSETS.class_transfer,
  contract: QUEST_TYPE_ASSETS.normal,
}

// ============================================================================
// CANONICAL INTERLUDE C6 QUEST ID SETS (Synced 1:1 with reconcile-quests script)
// ============================================================================

// Priority 1: 72 exact Interlude C6 Class Transfer Quests
export const CLASS_1_QUEST_IDS = new Set<number>(Array.from({ length: 18 }, (_, i) => 401 + i)) // #401–#418
export const CLASS_2_QUEST_IDS = new Set<number>(Array.from({ length: 23 }, (_, i) => 211 + i)) // #211–#233
export const CLASS_3_QUEST_IDS = new Set<number>(Array.from({ length: 31 }, (_, i) => 70 + i))  // #70–#100
export const CLASS_TRANSFER_QUEST_IDS = new Set<number>([
  ...CLASS_1_QUEST_IDS,
  ...CLASS_2_QUEST_IDS,
  ...CLASS_3_QUEST_IDS,
])

// Priority 2: 32 exact Interlude C6 Special Quests (Subclass, Noblesse, Boss Access, Epic)
export const SPECIAL_QUEST_IDS = new Set<number>([
  234, 235, // Subclass: Fate's Whisper & Mimir's Elixir
  241, 242, 246, 247, // Noblesse: Possessor of a Precious Soul 1–4
  337, // Audience with the Land Dragon (Antharas)
  348, // An Arrogant Search (Baium)
  618, // Into the Flame (Valakas)
  654, // Journey to a Settlement (Frintezza)
  641, // Attack Sailren! (Sailren)
  125, 126, // The Name of Evil 1–2 (Sailren chain)
  115, // The Other Side of Truth (Ice Fairy Sirra / Jinia)
  648, // An Ice Merchant's Dream (Ice Fairy Sirra)
  609, 610, // Magical Power of Water 1–2 (Ashutar)
  615, 616, // Magical Power of Fire 1–2 (Udan Mardui)
  603, 604, // Daimon the White-Eyed 1–2
  620, // Four Goblets (Imperial Tomb / Four Sepulchers)
  635, // In the Dimensional Rift (Anakazel)
  636, 637, // Pagan Temple / Andreas van Halter
  625, // The Finest Ingredients - Part 2 (Icicle Emperor Bumbalump)
  350, // Enhance Your Weapon (Soul Crystals 0–13)
  21, 22, 23, 24, 25, // von Hellmann / Forest of the Dead Epic Chain
])

// Priority 3: 30 exact Interlude C6 Material & Recipe Primary-Purpose Quests
export const MATERIAL_QUEST_IDS = new Set<number>([
  300, 344, 351, 358, 365, 372, 373, 374, 375, 376,
  377, 378, 382, 384, 386, 617, 619, 621, 622, 623,
  624, 631, 640, 642, 643, 644, 645, 646, 647, 663,
])

export type QuestClassificationInput = {
  id?: number | string
  gameQuestId?: number
  questType?: QuestType | string | null
  classTransferStage?: 1 | 2 | 3 | null
  nameEn?: string
  slug?: string
  family?: string
  category?: string
  familyLabelPt?: string
  summaryPt?: string
  monsters?: Array<{ isRaidBoss?: boolean }>
}

function extractQuestNumericId(quest: QuestClassificationInput): number {
  if (typeof quest.gameQuestId === 'number' && Number.isFinite(quest.gameQuestId)) {
    return quest.gameQuestId
  }
  if (typeof quest.id === 'number' && Number.isFinite(quest.id)) {
    return quest.id
  }
  const parsed = Number.parseInt(String(quest.id ?? '').replace(/\D+/g, ''), 10)
  return Number.isFinite(parsed) ? parsed : -1
}

function isValidQuestType(val: unknown): val is QuestType {
  return val === 'class_transfer' || val === 'special' || val === 'material' || val === 'normal'
}

/**
 * Deterministic 4-Tier Interlude C6 Quest Classification.
 * Strict Priority:
 * 1. class_transfer (1st/2nd/3rd Profession — #401–418, #211–233, #70–100)
 * 2. special (Subclass, Noblesse, Grand Boss / Special Raid Boss access, Epic chains)
 * 3. material (Primary purpose: craft materials, recipes, weapon/armor parts)
 * 4. normal (All remaining standard quests)
 * Never based on keyword-only name matching or secondary material rewards.
 */
export function classifyQuestType(quest: QuestClassificationInput): QuestType {
  const numId = extractQuestNumericId(quest)

  // Priority 1: Class Transfer (canonical C6 IDs always win)
  if (CLASS_TRANSFER_QUEST_IDS.has(numId) || quest.classTransferStage != null) {
    return 'class_transfer'
  }
  // Priority 2: Special Quests (canonical C6 IDs always win over material)
  if (SPECIAL_QUEST_IDS.has(numId)) {
    return 'special'
  }
  // Priority 3: Material Quests (canonical C6 IDs)
  if (MATERIAL_QUEST_IDS.has(numId)) {
    return 'material'
  }
  // Respect explicit reconciled classification field if present (excluding #419 Get a Pet mis-tag)
  if (isValidQuestType(quest.questType)) {
    if (numId === 419 && quest.questType === 'class_transfer') return 'normal'
    return quest.questType
  }
  if (quest.family === 'class' && numId !== 419) {
    return 'class_transfer'
  }
  return 'normal'
}

/**
 * Legacy compatibility helper mapping the 4-tier classification onto the 2-scroll taxonomy.
 * Prefer `classifyQuestType` + `<QuestTypeIcon />` in all new and updated components.
 */
export function classifyQuestIconKind(quest: QuestClassificationInput): 'quest' | 'contract' {
  const type = classifyQuestType(quest)
  return type === 'class_transfer' || type === 'special' ? 'quest' : 'contract'
}

export interface QuestTypeIconProps {
  /** Explicit 4-tier classification; if omitted and `quest` is passed, resolves deterministically. */
  type?: QuestType
  /** Optional quest object for deterministic classification. */
  quest?: QuestClassificationInput
  size?: number
  locale?: string
  decorative?: boolean
  showLabel?: boolean
  className?: string
  title?: string
}

/**
 * Global reusable QuestTypeIcon component (KAOS Design System — ADR-044):
 * Automatically resolves icon, localized 4-language label, tooltip, discreet golden border for Special quests,
 * and accessible attributes for every quest across the entire KAOS Wiki.
 */
export function QuestTypeIcon({
  type,
  quest,
  size = 26,
  locale = 'pt-BR',
  decorative = false,
  showLabel = false,
  className = '',
  title,
}: QuestTypeIconProps) {
  const resolvedType: QuestType = type ?? (quest ? classifyQuestType(quest) : 'normal')
  const meta = QUEST_TYPE_ASSETS[resolvedType]
  const lang = resolveShortLang(locale)
  const label = meta.labels[lang]
  const tooltip = title ?? `${label} — ${meta.descriptions[lang]}`

  return (
    <span
      className={`kaos-quest-icon-wrap is-type-${resolvedType} ${resolvedType === 'special' ? 'is-special' : ''} ${showLabel ? 'has-label' : ''} ${className}`.trim()}
      data-quest-type={resolvedType}
      data-quest-icon-kind={resolvedType}
      title={tooltip}
    >
      <img
        src={meta.path}
        alt={decorative ? '' : label}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        className="kaos-quest-icon-img"
        loading="lazy"
        decoding="async"
      />
      {showLabel ? <span className="kaos-quest-icon-label">{label}</span> : null}
    </span>
  )
}

export interface QuestIconProps {
  /** Explicit icon kind (section icons or 4-tier quest types). If omitted and `quest` is provided, classifies via `classifyQuestType`. */
  kind?: QuestIconKind
  /** Optional quest object for automatic 4-tier classification. */
  quest?: QuestClassificationInput
  size?: number
  locale?: string
  decorative?: boolean
  showLabel?: boolean
  className?: string
  title?: string
}

/**
 * Global centralized QuestIcon component (KAOS Design System):
 * Handles medieval section icons (objectives, dialogs, rewards) and delegates quest classifications
 * to the unified 4-tier QuestTypeIcon.
 */
export function QuestIcon({
  kind,
  quest,
  size = 26,
  locale = 'pt-BR',
  decorative = false,
  showLabel = false,
  className = '',
  title,
}: QuestIconProps) {
  if (!kind && quest) {
    return (
      <QuestTypeIcon
        quest={quest}
        size={size}
        locale={locale}
        decorative={decorative}
        showLabel={showLabel}
        className={className}
        title={title}
      />
    )
  }

  if (kind === 'quest') {
    return (
      <QuestTypeIcon
        type="class_transfer"
        size={size}
        locale={locale}
        decorative={decorative}
        showLabel={showLabel}
        className={className}
        title={title}
      />
    )
  }

  if (kind === 'contract') {
    return (
      <QuestTypeIcon
        type="normal"
        size={size}
        locale={locale}
        decorative={decorative}
        showLabel={showLabel}
        className={className}
        title={title}
      />
    )
  }

  if (isValidQuestType(kind)) {
    return (
      <QuestTypeIcon
        type={kind}
        size={size}
        locale={locale}
        decorative={decorative}
        showLabel={showLabel}
        className={className}
        title={title}
      />
    )
  }

  const resolvedKind: QuestSectionIconKind = kind ?? 'objectives'
  const meta = QUEST_SECTION_ICON_ASSETS[resolvedKind]
  const lang = resolveShortLang(locale)
  const label = meta.labels[lang]
  const tooltip = title ?? `${label} — ${meta.descriptions[lang]}`

  return (
    <span
      className={`kaos-quest-icon-wrap is-${resolvedKind} ${showLabel ? 'has-label' : ''} ${className}`.trim()}
      data-quest-icon-kind={resolvedKind}
      title={tooltip}
    >
      <img
        src={meta.path}
        alt={decorative ? '' : label}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        className="kaos-quest-icon-img"
        loading="lazy"
        decoding="async"
      />
      {showLabel ? <span className="kaos-quest-icon-label">{label}</span> : null}
    </span>
  )
}
