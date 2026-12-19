import { useEffect, useMemo, useState } from 'react'
import { hasProfessionRequirements, ProfessionRequirementsBox } from './ProfessionRequirementsBox'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  AttributeBadge,
  GradeBadge,
  ItemIcon,
  QuestIcon,
  RaceIcon,
  type BaseAttributeKey,
} from '../../components/visual/KaosVisualKit'
import bossJewelryData from '../../data/boss-jewelry-c6.json'
import classPortraitsData from '../../data/class-portraits-c6.json'
import { CLASS_TRANSFER_REQUIREMENTS, type ClassRequirementItem } from '../../data/classRequirementsC6'
import weaponSaData from '../../data/weapon-sa-c6.json'
import { INTERLUDE_RACE_TEMPLATES } from '../../lib/formulaEngine'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import type { ReconciledQuestSummary } from '../../lib/kaosApiClient'
import { loadQuestProgress } from '../../lib/questStorage'
import { allArmorSets, computeSetPDefTotal } from '../../services/setsData'
import type { ArmorSetRecord } from '../../types/sets'

export interface ClassSkillEntry {
  skillId: number
  skillLevel: number
  minPlayerLevel: number
  spCost: number
  inherited: boolean
  inheritedFromClassName: string | null
  isNewSkill: boolean
  isUpgrade: boolean
  name: string
  operateType: string
  category: string
  subCategory: string
  mpConsume: number
  castRange: number
  hitTime: number
  reuseDelay: number
  power: number
  magicLevel: number
  target: string | null
  skillType: string | null
  iconFile: string | null
  description: string | null
  spellbook: { itemId: number; name: string; iconName: string | null } | null
}

export interface ClassDetailPayload {
  ok: boolean
  classInfo: {
    id: number
    slug: string
    name: string
    race: string
    type: string
    professionLevel: number
    parentClassId: number | null
    parentClass: string | null
    children: Array<{ id: number; slug: string; name: string; professionLevel: number }>
    evolutionChain: Array<{ id: number; slug: string; name: string; professionLevel: number }>
  }
  levelRange: { min: number; max: number }
  skillsTotal: number
  skills: ClassSkillEntry[]
  transferQuests: Array<{
    id: number
    slug: string
    name: string
    minLevel: number | null
    startingNpc: string | null
    startingLocation: string | null
  }>
}

type ClassTab = 'by-level' | 'all-skills' | 'quests' | 'stats' | 'equipment' | 'evolution' | 'simulator'
type EquipSubTab = 'sets' | 'weapons' | 'jewelry'
type GradeFilter = 'ALL' | 'S' | 'A' | 'B' | 'C' | 'D' | 'NG'
type QualitativeTier = 1 | 2 | 3 | 4

interface ClassPortraitEntry {
  src: string
  sourceType: 'individual' | 'race-fallback'
  className: string
  originalFile: string | null
}

const PORTRAIT_MAP = (classPortraitsData as { portraits: Record<string, ClassPortraitEntry> }).portraits

interface WeaponSaRecord {
  id: string
  slug: string
  baseItemId: number
  name: string
  grade: string
  weaponType: string
  pAtk: number
  mAtk: number
  iconFile: string
  stage?: number
  specialAbilities?: Array<{ saName: string; color: string; effect?: string; shortEffect?: string }>
}

const ALL_WEAPONS = (((weaponSaData as unknown) as { weapons?: WeaponSaRecord[] }).weapons ?? []) as WeaponSaRecord[]

interface BossJewelRecord {
  itemId: number
  slug: string
  name: string
  slot: string
  grade: string
  mDef: number
  mpBonus: number
  iconFile: string
  effects: Record<ShortLang, string[]>
  boss: {
    npcId: number
    name: string
    level: number
    location: string
    respawnRetail: string
  }
}

const ALL_BOSS_JEWELRY = ((bossJewelryData as { jewels?: BossJewelRecord[] }).jewels ?? []) as BossJewelRecord[]

const GRADE_ORDER: Record<string, number> = { S: 0, A: 1, B: 2, C: 3, D: 4, NG: 5, NONE: 5 }

const ARMOR_MASTERY_ICON: Record<string, string> = {
  Heavy: '/assets/ui/skill0231.png',
  Light: '/assets/ui/skill0232.png',
  Robe: '/assets/ui/skill0233.png',
}

const RACE_THEME_CLASS: Record<string, string> = {
  human: 'is-race-human',
  elf: 'is-race-elf',
  'dark elf': 'is-race-dark-elf',
  orc: 'is-race-orc',
  dwarf: 'is-race-dwarf',
}

const COPY: Record<
  ShortLang,
  {
    backToTree: string
    loading: string
    loadErr: string
    tierLabels: Record<number, string>
    race: string
    role: string
    weapons: string
    armor: string
    levelRange: string
    skills: string
    uniqueSkillsFmt: (u: number, t: number) => string
    prevClass: string
    nextClass: string
    avatarRaceFallbackNote: string
    perfTitle: string
    perfBadge: string
    perfMethodology: string
    tierWords: Record<QualitativeTier, string>
    canonicalBreakdown: string
    activeShort: string
    passiveShort: string
    toggleShort: string
    tabs: Record<ClassTab, string>
    levelEyebrow: string
    levelTitle: (lv: number, cnt: number) => string
    spTotalLabel: string
    autoCountLabel: (n: number) => string
    modeAtLevel: string
    modeCumulative: string
    shareLevel: string
    noSkillsAtLevel: string
    badgeNew: string
    badgeUpgrade: string
    badgeInherited: string
    badgeActive: string
    badgePassive: string
    badgeToggle: string
    badgeAuto: string
    viewProgression: string
    allSkillsTitle: string
    filterSkillsPlaceholder: string
    expandLevels: string
    hideLevels: string
    questsReqTitle: string
    questsPrevTitle: string
    questsNextTitle: string
    questsBaseNote: string
    npcStart: string
    location: string
    openQuestGuide: string
    questInProgress: string
    questNotStarted: string
    equipTitle: string
    equipSubSets: string
    equipSubWeapons: string
    equipSubJewelry: string
    allGrades: string
    compatBadge: string
    editorialRefBadge: string
    openSet: string
    openWorkshop: string
    openFarm: string
    openEncyclopedia: string
    openSa: string
    statsTitle: string
    statsCanonicalNote: string
    masteriesDetected: string
    openSimulator: string
    evolutionTitle: string
    simTitle: string
    simDesc: string
    close: string
    fullSheet: string
    levelsInClass: (n: number) => string
  }
> = {
  pt: {
    backToTree: '← Voltar para Raças & Árvore de Profissões',
    loading: 'Carregando ficha individual da profissão Interlude C6…',
    loadErr: 'Não foi possível carregar os dados da profissão',
    tierLabels: {
      0: 'Classe Inicial (Lv.1–19)',
      1: '1ª Profissão (Lv.20–39)',
      2: '2ª Profissão (Lv.40–75)',
      3: '3ª Profissão (Lv.76–80)',
    },
    race: 'Raça',
    role: 'Função',
    weapons: 'Armas',
    armor: 'Armadura',
    levelRange: 'Faixa de Nível',
    skills: 'Habilidades',
    uniqueSkillsFmt: (u, t) => `${u} únicas (${t} evoluções)`,
    prevClass: 'Anterior',
    nextClass: 'Próxima',
    avatarRaceFallbackNote: 'Representação original da raça (C6)',
    perfTitle: 'Perfil Estratégico C6',
    perfBadge: 'Análise Qualitativa',
    perfMethodology: 'Avaliação qualitativa baseada no kit de habilidades, Armor/Weapon Mastery e papel em Interlude C6 (não representa atributo interno do servidor).',
    tierWords: { 1: 'Situacional', 2: 'Moderado', 3: 'Alto', 4: 'Muito Alto' },
    canonicalBreakdown: 'Distribuição canônica do kit',
    activeShort: 'Ativas',
    passiveShort: 'Passivas',
    toggleShort: 'Toggle',
    tabs: {
      'by-level': 'Habilidades por Nível',
      'all-skills': 'Todas as Habilidades',
      quests: 'Quests de Profissão',
      stats: 'Atributos',
      equipment: 'Equipamentos',
      evolution: 'Evolução',
      simulator: 'Simulador',
    },
    levelEyebrow: 'SELETOR INTELIGENTE DE NÍVEIS COM AQUISIÇÃO',
    levelTitle: (lv, cnt) => `Nível ${lv} — ${cnt} habilidade(s)`,
    spTotalLabel: 'Custo de SP',
    autoCountLabel: (n) => `${n} automática(s) (0 SP)`,
    modeAtLevel: 'Aprendidas neste nível',
    modeCumulative: 'Acumuladas até este nível',
    shareLevel: 'Compartilhar Nível',
    noSkillsAtLevel: 'Nenhuma habilidade aprendida neste nível.',
    badgeNew: 'Nova',
    badgeUpgrade: 'Evolução',
    badgeInherited: 'Herdada',
    badgeActive: 'Ativa',
    badgePassive: 'Passiva',
    badgeToggle: 'Toggle',
    badgeAuto: 'Automática',
    viewProgression: 'Ver progressão →',
    allSkillsTitle: 'Catálogo Completo de Habilidades',
    filterSkillsPlaceholder: 'Filtrar habilidade por nome ou ID…',
    expandLevels: 'Expandir níveis',
    hideLevels: 'Ocultar níveis',
    questsReqTitle: 'Quests obrigatórias para obter esta profissão',
    questsPrevTitle: 'Quests anteriores da linhagem',
    questsNextTitle: 'Próximas evoluções disponíveis',
    questsBaseNote: 'Classe inicial escolhida na criação do personagem (Lv.1). Não exige quest prévia — veja abaixo as quests da 1ª profissão.',
    npcStart: 'NPC Inicial',
    location: 'Localização',
    openQuestGuide: 'Abrir Guia Completo →',
    questInProgress: 'Em progresso no navegador',
    questNotStarted: 'Não iniciada',
    equipTitle: 'Equipamentos & Conjuntos Compatíveis Interlude C6',
    equipSubSets: 'Armor Sets',
    equipSubWeapons: 'Armas Compatíveis',
    equipSubJewelry: 'Joias Épicas',
    allGrades: 'Todas',
    compatBadge: 'Compatível (Mastery C6)',
    editorialRefBadge: 'Referência Editorial C6',
    openSet: 'Ver Conjunto →',
    openWorkshop: 'Craft Workshop',
    openFarm: 'Smart Farm',
    openEncyclopedia: 'Enciclopédia',
    openSa: 'Special Abilities',
    statsTitle: 'Atributos Base da Raça & Masteries Canônicas',
    statsCanonicalNote: 'Atributos oficiais de criação Interlude C6 (aCis / L2OFF) diferenciados de análises editoriais.',
    masteriesDetected: 'Masteries & Passivas estruturais detectadas no kit',
    openSimulator: 'Abrir no Character Simulator →',
    evolutionTitle: 'Linha Evolutiva & Requisitos de Transferência',
    simTitle: 'Simular Build no Character Simulator C6',
    simDesc: 'Combine equipamentos, Special Abilities, enchants, dyes (+4/-4) e buffs de party usando fórmulas determinísticas Interlude C6.',
    close: 'Fechar ✕',
    fullSheet: 'Ficha Completa ↗',
    levelsInClass: (n) => `${n} níveis nesta profissão`,
  },
  en: {
    backToTree: '← Back to Races & Class Tree',
    loading: 'Loading Interlude C6 profession details…',
    loadErr: 'Unable to load profession data',
    tierLabels: {
      0: 'Starter Class (Lv.1–19)',
      1: '1st Profession (Lv.20–39)',
      2: '2nd Profession (Lv.40–75)',
      3: '3rd Profession (Lv.76–80)',
    },
    race: 'Race',
    role: 'Role',
    weapons: 'Weapons',
    armor: 'Armor',
    levelRange: 'Level Range',
    skills: 'Skills',
    uniqueSkillsFmt: (u, t) => `${u} unique (${t} tiers)`,
    prevClass: 'Previous',
    nextClass: 'Next',
    avatarRaceFallbackNote: 'Original race render (C6)',
    perfTitle: 'C6 Strategic Profile',
    perfBadge: 'Qualitative Analysis',
    perfMethodology: 'Qualitative profile derived from the class skill kit, Armor/Weapon Mastery, and Interlude C6 role (not an internal server stat).',
    tierWords: { 1: 'Situational', 2: 'Moderate', 3: 'High', 4: 'Very High' },
    canonicalBreakdown: 'Canonical skill breakdown',
    activeShort: 'Active',
    passiveShort: 'Passive',
    toggleShort: 'Toggle',
    tabs: {
      'by-level': 'Skills by Level',
      'all-skills': 'All Skills',
      quests: 'Class Quests',
      stats: 'Stats',
      equipment: 'Equipment',
      evolution: 'Evolution',
      simulator: 'Simulator',
    },
    levelEyebrow: 'SMART LEVEL SELECTOR (SKILL UNLOCK LEVELS ONLY)',
    levelTitle: (lv, cnt) => `Level ${lv} — ${cnt} skill(s)`,
    spTotalLabel: 'SP Cost',
    autoCountLabel: (n) => `${n} auto-learned (0 SP)`,
    modeAtLevel: 'Learned at this level',
    modeCumulative: 'Cumulative up to level',
    shareLevel: 'Share Level',
    noSkillsAtLevel: 'No skills learned at this level.',
    badgeNew: 'New',
    badgeUpgrade: 'Upgrade',
    badgeInherited: 'Inherited',
    badgeActive: 'Active',
    badgePassive: 'Passive',
    badgeToggle: 'Toggle',
    badgeAuto: 'Auto',
    viewProgression: 'Progression →',
    allSkillsTitle: 'Complete Skill Catalog',
    filterSkillsPlaceholder: 'Filter skill by name or ID…',
    expandLevels: 'Expand levels',
    hideLevels: 'Hide levels',
    questsReqTitle: 'Required quests for this profession',
    questsPrevTitle: 'Previous lineage quests',
    questsNextTitle: 'Available next evolutions',
    questsBaseNote: 'Starter class selected at character creation (Lv.1). No prerequisite quest required — see 1st profession quests below.',
    npcStart: 'Starting NPC',
    location: 'Location',
    openQuestGuide: 'Open Full Guide →',
    questInProgress: 'In progress (local)',
    questNotStarted: 'Not started',
    equipTitle: 'Compatible Equipment & Armor Sets (Interlude C6)',
    equipSubSets: 'Armor Sets',
    equipSubWeapons: 'Compatible Weapons',
    equipSubJewelry: 'Boss Jewelry',
    allGrades: 'All',
    compatBadge: 'Compatible (C6 Mastery)',
    editorialRefBadge: 'C6 Editorial Reference',
    openSet: 'Open Set →',
    openWorkshop: 'Craft Workshop',
    openFarm: 'Smart Farm',
    openEncyclopedia: 'Encyclopedia',
    openSa: 'Special Abilities',
    statsTitle: 'Canonical Race Base Stats & Masteries',
    statsCanonicalNote: 'Official Interlude C6 character creation stats (aCis / L2OFF), distinct from editorial notes.',
    masteriesDetected: 'Structural Masteries & Passives detected in kit',
    openSimulator: 'Open Character Simulator →',
    evolutionTitle: 'Evolution Lineage & Transfer Requirements',
    simTitle: 'Simulate Build in Character Simulator C6',
    simDesc: 'Combine armor sets, Special Abilities, enchants, dyes (+4/-4), and party buffs with deterministic Interlude C6 formulas.',
    close: 'Close ✕',
    fullSheet: 'Full Skill Page ↗',
    levelsInClass: (n) => `${n} levels in this profession`,
  },
  ru: {
    backToTree: '← К расам и дереву профессий',
    loading: 'Загрузка данных профессии Interlude C6…',
    loadErr: 'Не удалось загрузить данные профессии',
    tierLabels: {
      0: 'Базовый класс (1–19 ур.)',
      1: '1-я профессия (20–39 ур.)',
      2: '2-я профессия (40–75 ур.)',
      3: '3-я профессия (76–80 ур.)',
    },
    race: 'Раса',
    role: 'Роль',
    weapons: 'Оружие',
    armor: 'Броня',
    levelRange: 'Уровни',
    skills: 'Умения',
    uniqueSkillsFmt: (u, t) => `${u} уник. (${t} ур.)`,
    prevClass: 'Пред.',
    nextClass: 'След.',
    avatarRaceFallbackNote: 'Оригинальный рендер расы (C6)',
    perfTitle: 'Стратегический профиль C6',
    perfBadge: 'Качественная оценка',
    perfMethodology: 'Качественная оценка на основе умений, Mastery и роли в Interlude C6 (не внутренний параметр сервера).',
    tierWords: { 1: 'Ситуативно', 2: 'Средний', 3: 'Высокий', 4: 'Очень высокий' },
    canonicalBreakdown: 'Канонический состав умений',
    activeShort: 'Активные',
    passiveShort: 'Пассивные',
    toggleShort: 'Тоггл',
    tabs: {
      'by-level': 'Умения по уровням',
      'all-skills': 'Все умения',
      quests: 'Квесты профессии',
      stats: 'Характеристики',
      equipment: 'Экипировка',
      evolution: 'Эволюция',
      simulator: 'Симулятор',
    },
    levelEyebrow: 'УМНЫЙ ВЫБОР УРОВНЯ (ТОЛЬКО УРОВНИ ИЗУЧЕНИЯ)',
    levelTitle: (lv, cnt) => `Уровень ${lv} — ${cnt} умен.`,
    spTotalLabel: 'Стоимость SP',
    autoCountLabel: (n) => `${n} авто (0 SP)`,
    modeAtLevel: 'Изучаемые на уровне',
    modeCumulative: 'Накопленные до уровня',
    shareLevel: 'Поделиться уровнем',
    noSkillsAtLevel: 'На этом уровне умения не изучаются.',
    badgeNew: 'Новое',
    badgeUpgrade: 'Улучшение',
    badgeInherited: 'Унаследовано',
    badgeActive: 'Активное',
    badgePassive: 'Пассивное',
    badgeToggle: 'Тоггл',
    badgeAuto: 'Авто',
    viewProgression: 'Прогрессия →',
    allSkillsTitle: 'Полный каталог умений',
    filterSkillsPlaceholder: 'Поиск умения по названию или ID…',
    expandLevels: 'Показать уровни',
    hideLevels: 'Скрыть уровни',
    questsReqTitle: 'Обязательные квесты для этой профессии',
    questsPrevTitle: 'Предыдущие квесты ветки',
    questsNextTitle: 'Следующие профессии',
    questsBaseNote: 'Начальный класс выбирается при создании персонажа (1 ур.). Предварительный квест не требуется.',
    npcStart: 'Стартовый NPC',
    location: 'Локация',
    openQuestGuide: 'Открыть гайд →',
    questInProgress: 'В процессе (локально)',
    questNotStarted: 'Не начат',
    equipTitle: 'Совместимая экипировка и сеты Interlude C6',
    equipSubSets: 'Сеты брони',
    equipSubWeapons: 'Оружие',
    equipSubJewelry: 'Эпик бижутерия',
    allGrades: 'Все',
    compatBadge: 'Совместимо (Mastery C6)',
    editorialRefBadge: 'Справочник C6',
    openSet: 'Открыть сет →',
    openWorkshop: 'Craft Workshop',
    openFarm: 'Smart Farm',
    openEncyclopedia: 'Энциклопедия',
    openSa: 'Special Abilities',
    statsTitle: 'Базовые характеристики расы и Mastery',
    statsCanonicalNote: 'Официальные стартовые параметры Interlude C6 (aCis / L2OFF).',
    masteriesDetected: 'Обнаруженные Mastery и пассивки класса',
    openSimulator: 'Открыть симулятор →',
    evolutionTitle: 'Линия эволюции и требования к смене',
    simTitle: 'Симуляция билда в Character Simulator C6',
    simDesc: 'Проверяйте сеты, SA, заточку, тату и бафы по детерминированным формулам Interlude C6.',
    close: 'Закрыть ✕',
    fullSheet: 'Полная карточка ↗',
    levelsInClass: (n) => `${n} уровней в профессии`,
  },
  es: {
    backToTree: '← Volver a Razas y Árbol de Profesiones',
    loading: 'Cargando ficha individual de profesión Interlude C6…',
    loadErr: 'No se pudo cargar la profesión',
    tierLabels: {
      0: 'Clase Inicial (Nv.1–19)',
      1: '1.ª Profesión (Nv.20–39)',
      2: '2.ª Profesión (Nv.40–75)',
      3: '3.ª Profesión (Nv.76–80)',
    },
    race: 'Raza',
    role: 'Rol',
    weapons: 'Armas',
    armor: 'Armadura',
    levelRange: 'Rango de Nivel',
    skills: 'Habilidades',
    uniqueSkillsFmt: (u, t) => `${u} únicas (${t} niveles)`,
    prevClass: 'Anterior',
    nextClass: 'Siguiente',
    avatarRaceFallbackNote: 'Render original de la raza (C6)',
    perfTitle: 'Perfil Estratégico C6',
    perfBadge: 'Análisis Cualitativo',
    perfMethodology: 'Perfil cualitativo basado en el kit de habilidades, Armor/Weapon Mastery y rol en Interlude C6 (no es un atributo interno del servidor).',
    tierWords: { 1: 'Situacional', 2: 'Moderado', 3: 'Alto', 4: 'Muy Alto' },
    canonicalBreakdown: 'Distribución canónica del kit',
    activeShort: 'Activas',
    passiveShort: 'Pasivas',
    toggleShort: 'Toggle',
    tabs: {
      'by-level': 'Habilidades por Nivel',
      'all-skills': 'Todas las Habilidades',
      quests: 'Quests de Profesión',
      stats: 'Atributos',
      equipment: 'Equipamiento',
      evolution: 'Evolución',
      simulator: 'Simulador',
    },
    levelEyebrow: 'SELECTOR INTELIGENTE DE NIVELES CON APRENDIZAJE',
    levelTitle: (lv, cnt) => `Nivel ${lv} — ${cnt} habilidad(es)`,
    spTotalLabel: 'Costo de SP',
    autoCountLabel: (n) => `${n} automática(s) (0 SP)`,
    modeAtLevel: 'Aprendidas en este nivel',
    modeCumulative: 'Acumuladas hasta este nivel',
    shareLevel: 'Compartir Nivel',
    noSkillsAtLevel: 'No se aprenden habilidades en este nivel.',
    badgeNew: 'Nueva',
    badgeUpgrade: 'Evolución',
    badgeInherited: 'Heredada',
    badgeActive: 'Activa',
    badgePassive: 'Pasiva',
    badgeToggle: 'Toggle',
    badgeAuto: 'Automática',
    viewProgression: 'Progresión →',
    allSkillsTitle: 'Catálogo Completo de Habilidades',
    filterSkillsPlaceholder: 'Filtrar habilidad por nombre o ID…',
    expandLevels: 'Expandir niveles',
    hideLevels: 'Ocultar niveles',
    questsReqTitle: 'Quests obligatorias para esta profesión',
    questsPrevTitle: 'Quests previas de la línea',
    questsNextTitle: 'Próximas evoluciones disponibles',
    questsBaseNote: 'Clase inicial elegida al crear el personaje (Nv.1). No requiere quest previa.',
    npcStart: 'NPC Inicial',
    location: 'Ubicación',
    openQuestGuide: 'Abrir Guía Completa →',
    questInProgress: 'En progreso (local)',
    questNotStarted: 'Sin iniciar',
    equipTitle: 'Equipamiento y Sets Compatibles Interlude C6',
    equipSubSets: 'Armor Sets',
    equipSubWeapons: 'Armas Compatibles',
    equipSubJewelry: 'Joyas Épicas',
    allGrades: 'Todas',
    compatBadge: 'Compatible (Mastery C6)',
    editorialRefBadge: 'Referencia Editorial C6',
    openSet: 'Ver Conjunto →',
    openWorkshop: 'Craft Workshop',
    openFarm: 'Smart Farm',
    openEncyclopedia: 'Enciclopedia',
    openSa: 'Special Abilities',
    statsTitle: 'Atributos Base de la Raza y Masteries',
    statsCanonicalNote: 'Atributos oficiales de creación Interlude C6 (aCis / L2OFF).',
    masteriesDetected: 'Masteries y Pasivas estructurales del kit',
    openSimulator: 'Abrir Simulador →',
    evolutionTitle: 'Línea Evolutiva y Requisitos de Transferencia',
    simTitle: 'Simular Build en Character Simulator C6',
    simDesc: 'Combina sets, Special Abilities, enchants, dyes y buffs con fórmulas determinísticas de Interlude C6.',
    close: 'Cerrar ✕',
    fullSheet: 'Ficha Completa ↗',
    levelsInClass: (n) => `${n} niveles en esta profesión`,
  },
}

interface StrategicProfile {
  role: string
  weapon: string
  armor: string
  armorTypes: Array<'Heavy' | 'Light' | 'Robe'>
  weaponTypes: string[]
  isMage: boolean
  qualitative: Array<{ label: Record<ShortLang, string>; tier: QualitativeTier }>
}

function inferStrategicProfile(name: string, type: string, lang: ShortLang): StrategicProfile {
  const low = name.toLowerCase()
  const isMystic = type.toLowerCase().includes('mystic') || type.toLowerCase().includes('mage')

  if (/bishop|cardinal|elder|saint|prophet|hierophant|cleric|oracle|shaman/.test(low)) {
    return {
      role: lang === 'en' ? 'Support / Healer / Buffer' : lang === 'ru' ? 'Поддержка / Хилер / Бафер' : lang === 'es' ? 'Soporte / Healer / Buffer' : 'Suporte / Healer / Buffer',
      weapon: 'Acumen Staff / Magic Sword',
      armor: 'Robe',
      armorTypes: ['Robe'],
      weaponTypes: ['BLUNT', 'BIGBLUNT', 'SWORD'],
      isMage: true,
      qualitative: [
        { label: { pt: 'Suporte & Cura', en: 'Support & Healing', ru: 'Поддержка', es: 'Soporte y Cura' }, tier: 4 },
        { label: { pt: 'Party PvP', en: 'Party PvP', ru: 'Пати PvP', es: 'Party PvP' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 4 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 3 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 1 },
      ],
    }
  }
  if (/paladin|phoenix|avenger|hell knight|temple knight|templar|shillien knight|shillien templar|knight/.test(low)) {
    return {
      role: lang === 'en' ? 'Tank / Frontline Control' : lang === 'ru' ? 'Танк / Контроль' : lang === 'es' ? 'Tanque / Control Frontal' : 'Tank / Controle de Linha de Frente',
      weapon: 'Sword / Blunt + Shield',
      armor: 'Heavy',
      armorTypes: ['Heavy'],
      weaponTypes: ['SWORD', 'BLUNT'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 4 },
        { label: { pt: 'Controle & Aggro', en: 'Control & Aggro', ru: 'Контроль', es: 'Control y Aggro' }, tier: 4 },
        { label: { pt: 'Olympiad', en: 'Olympiad', ru: 'Олимпиада', es: 'Olympiad' }, tier: 4 },
        { label: { pt: 'Party PvE', en: 'Party PvE', ru: 'Пати PvE', es: 'Party PvE' }, tier: 3 },
        { label: { pt: 'Dano Direto', en: 'Direct DPS', ru: 'Урон', es: 'Daño Directo' }, tier: 2 },
      ],
    }
  }
  if (/gladiator|duelist/.test(low)) {
    return {
      role: lang === 'en' ? 'Melee Fighter / Dualist Burst' : lang === 'ru' ? 'Ближний бой / Дуалист' : lang === 'es' ? 'Luchador Melee / Dual Swords' : 'Lutador Melee / Dano Físico',
      weapon: 'Dual Swords',
      armor: 'Heavy / Light',
      armorTypes: ['Heavy', 'Light'],
      weaponTypes: ['DUAL', 'SWORD'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Burst Físico', en: 'Physical Burst', ru: 'Физ. взрыв', es: 'Burst Físico' }, tier: 4 },
        { label: { pt: 'Olympiad / 1v1', en: 'Olympiad / 1v1', ru: 'Олимпиада', es: 'Olympiad / 1v1' }, tier: 4 },
        { label: { pt: 'Party PvP', en: 'Party PvP', ru: 'Пати PvP', es: 'Party PvP' }, tier: 3 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 3 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 3 },
      ],
    }
  }
  if (/tyrant|khavatari|monk/.test(low)) {
    return {
      role: lang === 'en' ? 'Melee Striker / Fists & Totems' : lang === 'ru' ? 'Боец / Кастеты и тотемы' : lang === 'es' ? 'Luchador / Puños y Tótems' : 'Lutador Melee / Fists & Totens',
      weapon: 'Dual Fists',
      armor: 'Light / Heavy',
      armorTypes: ['Light', 'Heavy'],
      weaponTypes: ['DUALFIST'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Dano & Mobilidade', en: 'DPS & Mobility', ru: 'Урон и скорость', es: 'Daño y Movilidad' }, tier: 4 },
        { label: { pt: 'Olympiad / 1v1', en: 'Olympiad / 1v1', ru: 'Олимпиада', es: 'Olympiad / 1v1' }, tier: 4 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 3 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 3 },
        { label: { pt: 'Party PvP', en: 'Party PvP', ru: 'Пати PvP', es: 'Party PvP' }, tier: 3 },
      ],
    }
  }
  if (/destroyer|titan|warlord|dreadnought|raider/.test(low)) {
    const isWl = /warlord|dreadnought/.test(low)
    return {
      role: isWl
        ? (lang === 'en' ? 'AoE Polearm / Train Specialist' : 'Especialista AoE / Polearm')
        : (lang === 'en' ? 'Heavy Bruiser / Frenzy DPS' : 'Bruiser Pesado / Frenzy & Raid DPS'),
      weapon: isWl ? 'Polearm' : '2H Sword / 2H Blunt / Polearm',
      armor: 'Heavy / Light',
      armorTypes: ['Heavy', 'Light'],
      weaponTypes: isWl ? ['POLE'] : ['BIGSWORD', 'BIGBLUNT', 'POLE'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Dano AoE / Raid', en: 'AoE / Raid DPS', ru: 'AoE / Рейд урон', es: 'Daño AoE / Raid' }, tier: 4 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 4 },
        { label: { pt: 'Olympiad', en: 'Olympiad', ru: 'Олимпиада', es: 'Olympiad' }, tier: isWl ? 2 : 4 },
        { label: { pt: 'Mobilidade', en: 'Mobility', ru: 'Мобильность', es: 'Movilidad' }, tier: 2 },
      ],
    }
  }
  if (/hawkeye|sagittarius|silver ranger|moonlight|phantom ranger|ghost sentinel|archer|scout/.test(low)) {
    return {
      role: lang === 'en' ? 'Ranged Archer / Critical DPS' : lang === 'ru' ? 'Лучник / Дальний урон' : lang === 'es' ? 'Arquero / DPS a Distancia' : 'Arqueiro / DPS à Distância',
      weapon: 'Bow',
      armor: 'Light',
      armorTypes: ['Light'],
      weaponTypes: ['BOW'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Party PvP / Siege', en: 'Party PvP / Siege', ru: 'Масс PvP / Осады', es: 'Party PvP / Asedio' }, tier: 4 },
        { label: { pt: 'Dano Crítico', en: 'Critical DPS', ru: 'Крит. урон', es: 'Daño Crítico' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 4 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 3 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 2 },
      ],
    }
  }
  if (/treasure|adventurer|plains walker|wind rider|abyss|ghost hunter|rogue|assassin/.test(low)) {
    return {
      role: lang === 'en' ? 'Dagger Assassin / Blow Burst' : lang === 'ru' ? 'Кинжальщик / Убийца' : lang === 'es' ? 'Daguero / Asesino Crítico' : 'Adagueiro / Assassinato Crítico',
      weapon: 'Dagger',
      armor: 'Light',
      armorTypes: ['Light'],
      weaponTypes: ['DAGGER'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Solo PvP / Pick-off', en: 'Solo PvP / Pick-off', ru: 'Соло PvP', es: 'Solo PvP' }, tier: 4 },
        { label: { pt: 'Burst em Alvo Único', en: 'Single-Target Burst', ru: 'Урон в цель', es: 'Burst Individual' }, tier: 4 },
        { label: { pt: 'Olympiad', en: 'Olympiad', ru: 'Олимпиада', es: 'Olympiad' }, tier: 3 },
        { label: { pt: 'Mobilidade / Evasão', en: 'Mobility / Evasion', ru: 'Уклонение', es: 'Movilidad / Evasión' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 2 },
      ],
    }
  }
  if (/scavenger|bounty|fortune|artisan|warsmith|maestro|dwarven/.test(low)) {
    const isCraft = /artisan|warsmith|maestro/.test(low)
    return {
      role: isCraft
        ? (lang === 'en' ? 'Crafter / Siege Golem' : 'Crafter / Siege Golem')
        : (lang === 'en' ? 'Spoiler / Material Gathering' : 'Spoiler / Coleta de Materiais'),
      weapon: 'Blunt / Polearm / Dagger',
      armor: 'Heavy',
      armorTypes: ['Heavy'],
      weaponTypes: ['BLUNT', 'POLE', 'DAGGER'],
      isMage: false,
      qualitative: [
        { label: { pt: 'Economia & Materiais', en: 'Economy & Mats', ru: 'Экономика', es: 'Economía y Mat.' }, tier: 4 },
        { label: { pt: 'Solo Farm / Spoil', en: 'Solo Farm / Spoil', ru: 'Соло Фарм / Спойл', es: 'Solo Farm / Spoil' }, tier: 4 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 3 },
        { label: { pt: 'Solo PvP', en: 'Solo PvP', ru: 'Соло PvP', es: 'Solo PvP' }, tier: 2 },
      ],
    }
  }
  if (/bladedancer|spectral dancer|swordsinger|sword muse|warcryer|doomcryer|overlord|dominator/.test(low)) {
    const isBd = /bladedancer|spectral/.test(low)
    const isOrcSupport = /warcryer|doomcryer|overlord|dominator/.test(low)
    return {
      role: lang === 'en' ? 'Offensive Support (Songs / Dances / Chants)' : 'Suporte Ofensivo (Songs / Dances / Chants)',
      weapon: isBd ? 'Dual Swords' : isOrcSupport ? 'Acumen Blunt / Staff' : 'Sword / Blunt + Shield',
      armor: isOrcSupport ? 'Robe / Heavy' : 'Heavy',
      armorTypes: isOrcSupport ? ['Robe', 'Heavy'] : ['Heavy'],
      weaponTypes: isBd ? ['DUAL', 'SWORD'] : isOrcSupport ? ['BLUNT', 'SWORD'] : ['SWORD', 'BLUNT'],
      isMage: isOrcSupport,
      qualitative: [
        { label: { pt: 'Suporte de Party/Clan', en: 'Party/Clan Support', ru: 'Баф пати/клана', es: 'Soporte Party/Clan' }, tier: 4 },
        { label: { pt: 'Party PvP / Siege', en: 'Party PvP / Siege', ru: 'Масс PvP', es: 'Party PvP' }, tier: 4 },
        { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 4 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 3 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 2 },
      ],
    }
  }
  if (isMystic) {
    return {
      role: lang === 'en' ? 'Mage / Nuker / Summoner' : lang === 'ru' ? 'Маг / Нюкер / Саммонер' : lang === 'es' ? 'Mago / Nuker / Summoner' : 'Mago / Nuker / Summoner',
      weapon: 'Magic Sword / Staff (Acumen)',
      armor: 'Robe',
      armorTypes: ['Robe'],
      weaponTypes: ['SWORD', 'BLUNT', 'BIGBLUNT'],
      isMage: true,
      qualitative: [
        { label: { pt: 'Dano Mágico', en: 'Magic DPS', ru: 'Маг. урон', es: 'Daño Mágico' }, tier: 4 },
        { label: { pt: 'Party PvP / Siege', en: 'Party PvP / Siege', ru: 'Масс PvP', es: 'Party PvP' }, tier: 4 },
        { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 4 },
        { label: { pt: 'Olympiad', en: 'Olympiad', ru: 'Олимпиада', es: 'Olympiad' }, tier: 3 },
        { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 2 },
      ],
    }
  }
  return {
    role: lang === 'en' ? 'Interlude C6 Combatant' : 'Combatente Interlude C6',
    weapon: 'Sword / Blunt / Bow',
    armor: 'Heavy / Light',
    armorTypes: ['Heavy', 'Light'],
    weaponTypes: ['SWORD', 'BLUNT', 'BOW'],
    isMage: false,
    qualitative: [
      { label: { pt: 'Versatilidade Inicial', en: 'Early Versatility', ru: 'Универсальность', es: 'Versatilidad' }, tier: 3 },
      { label: { pt: 'Solo Farm', en: 'Solo Farm', ru: 'Соло Фарм', es: 'Solo Farm' }, tier: 3 },
      { label: { pt: 'Sobrevivência', en: 'Survivability', ru: 'Выживаемость', es: 'Supervivencia' }, tier: 3 },
      { label: { pt: 'Party Farm', en: 'Party Farm', ru: 'Пати Фарм', es: 'Party Farm' }, tier: 3 },
    ],
  }
}

/** Detect Expertise skill grade (D/C/B/A/S) from skillId/skillLevel/name */
function detectExpertiseGrade(sk: ClassSkillEntry): string | null {
  if (sk.skillId === 239 || /^expertise\b/i.test(sk.name)) {
    const byLv: Record<number, string> = { 1: 'D', 2: 'C', 3: 'B', 4: 'A', 5: 'S' }
    if (byLv[sk.skillLevel]) return byLv[sk.skillLevel]
    const m = sk.name.match(/\b([DCBAS])\b/)
    if (m) return m[1]
  }
  return null
}

function getSetThumbnail(set: ArmorSetRecord): string {
  const chest =
    set.pieces.find((p) =>
      /(peitoral|chest|fullbody|breastplate|tunic|leather armor|leather mail|brigandine|plate armor|chain mail|mithril shirt|scale mail|robe)/i.test(
        `${p.slot} ${p.name}`,
      ),
    ) ??
    set.pieces[1] ??
    set.pieces[0]
  if (chest?.iconFile) return `/api/assets/icon/${chest.iconFile}`
  return ARMOR_MASTERY_ICON[set.armorType] ?? '/assets/ui/skill0231.png'
}

interface ClassDetailViewProps {
  classId: number
  questCatalog?: ReconciledQuestSummary[]
  onBackToTree: () => void
  onSelectClass: (nextId: number) => void
  onNavigate: (to: string) => void
}

export function ClassDetailView({
  classId,
  questCatalog = [],
  onBackToTree,
  onSelectClass,
  onNavigate,
}: ClassDetailViewProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const copy = COPY[lang]

  const [data, setData] = useState<ClassDetailPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<ClassTab>('by-level')
  const [selectedLevel, setSelectedLevel] = useState<number>(1)
  const [levelMode, setLevelMode] = useState<'at-level' | 'cumulative'>('at-level')
  const [allSkillsQuery, setAllSkillsQuery] = useState('')
  const [expandedSkillId, setExpandedSkillId] = useState<number | null>(null)
  const [modalSkillId, setModalSkillId] = useState<number | null>(null)
  const [equipSubTab, setEquipSubTab] = useState<EquipSubTab>('sets')
  const [equipGrade, setEquipGrade] = useState<GradeFilter>('ALL')

  const questProgress = useMemo(() => loadQuestProgress(), [classId, activeTab])

  const questCatalogById = useMemo(() => {
    const map = new Map<number, ReconciledQuestSummary>()
    for (const q of questCatalog) map.set(q.id, q)
    return map
  }, [questCatalog])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    fetch(`/api/v1/interlude/classes/${classId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((payload: ClassDetailPayload) => {
        if (!active) return
        setData(payload)
        // Smart Level Selector: pick the first level that actually has skill unlocks in range
        const unlockLvs = Array.from(
          new Set(
            payload.skills
              .filter((sk) => sk.minPlayerLevel >= payload.levelRange.min && sk.minPlayerLevel <= payload.levelRange.max)
              .map((sk) => sk.minPlayerLevel),
          ),
        ).sort((a, b) => a - b)
        setSelectedLevel(unlockLvs[0] ?? payload.levelRange.min)
        setModalSkillId(null)
        setExpandedSkillId(null)
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setError(`${copy.loadErr} #${classId} (${String(err)}).`)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [classId])

  // Section 06 — Smart Level Selector: ONLY levels with actual skill acquisition/evolution/passive/auto/Expertise
  const smartLevels = useMemo(() => {
    if (!data) return [] as Array<{ level: number; count: number; spSum: number; hasNew: boolean; hasExpertise: boolean }>
    const byLv = new Map<number, { level: number; count: number; spSum: number; hasNew: boolean; hasExpertise: boolean }>()
    for (const sk of data.skills) {
      if (sk.minPlayerLevel < data.levelRange.min || sk.minPlayerLevel > data.levelRange.max) continue
      const cur = byLv.get(sk.minPlayerLevel) ?? {
        level: sk.minPlayerLevel,
        count: 0,
        spSum: 0,
        hasNew: false,
        hasExpertise: false,
      }
      cur.count += 1
      cur.spSum += sk.spCost || 0
      if (sk.isNewSkill) cur.hasNew = true
      if (detectExpertiseGrade(sk)) cur.hasExpertise = true
      byLv.set(sk.minPlayerLevel, cur)
    }
    return [...byLv.values()].sort((a, b) => a.level - b.level)
  }, [data])

  const skillsForSelectedLevel = useMemo(() => {
    if (!data) return []
    if (levelMode === 'at-level') {
      return data.skills
        .filter((s) => s.minPlayerLevel === selectedLevel)
        .sort((a, b) => (a.isNewSkill === b.isNewSkill ? a.name.localeCompare(b.name) : a.isNewSkill ? -1 : 1))
    }
    // Cumulative: highest skill level learnable up to selectedLevel per skillId (no duplicates)
    const best = new Map<number, ClassSkillEntry>()
    for (const sk of data.skills) {
      if (sk.minPlayerLevel <= selectedLevel) {
        const prev = best.get(sk.skillId)
        if (!prev || sk.skillLevel > prev.skillLevel) {
          best.set(sk.skillId, sk)
        }
      }
    }
    return [...best.values()].sort((a, b) => a.minPlayerLevel - b.minPlayerLevel || a.name.localeCompare(b.name))
  }, [data, selectedLevel, levelMode])

  // Accurate SP calculation without double-counting inherited skills
  const spSummary = useMemo(() => {
    if (!data) return { spTotal: 0, autoCount: 0 }
    if (levelMode === 'at-level') {
      const spTotal = skillsForSelectedLevel.reduce((acc, s) => acc + (s.spCost || 0), 0)
      const autoCount = skillsForSelectedLevel.filter((s) => (s.spCost || 0) === 0).length
      return { spTotal, autoCount }
    }
    // Cumulative SP: sum each distinct (skillId, skillLevel) learned in this profession up to selectedLevel (never double-counting inherited tiers)
    const seen = new Set<string>()
    let spTotal = 0
    for (const sk of data.skills) {
      if (sk.minPlayerLevel <= selectedLevel && !sk.inherited) {
        const key = `${sk.skillId}:${sk.skillLevel}`
        if (!seen.has(key)) {
          seen.add(key)
          spTotal += sk.spCost || 0
        }
      }
    }
    const autoCount = skillsForSelectedLevel.filter((s) => (s.spCost || 0) === 0).length
    return { spTotal, autoCount }
  }, [data, selectedLevel, levelMode, skillsForSelectedLevel])

  const uniqueSkillsCatalog = useMemo(() => {
    if (!data) return []
    const q = allSkillsQuery.trim().toLowerCase()
    const grouped = new Map<
      number,
      {
        latest: ClassSkillEntry
        minCharLv: number
        maxSkillLv: number
        totalSp: number
        levels: ClassSkillEntry[]
      }
    >()
    for (const sk of data.skills) {
      const cur = grouped.get(sk.skillId)
      if (!cur) {
        grouped.set(sk.skillId, {
          latest: sk,
          minCharLv: sk.minPlayerLevel,
          maxSkillLv: sk.skillLevel,
          totalSp: sk.inherited ? 0 : sk.spCost || 0,
          levels: [sk],
        })
      } else {
        cur.minCharLv = Math.min(cur.minCharLv, sk.minPlayerLevel)
        if (sk.skillLevel >= cur.maxSkillLv) {
          cur.maxSkillLv = sk.skillLevel
          cur.latest = sk
        }
        if (!sk.inherited) cur.totalSp += sk.spCost || 0
        cur.levels.push(sk)
      }
    }
    return [...grouped.values()]
      .map((g) => ({
        ...g,
        levels: g.levels.sort((a, b) => a.skillLevel - b.skillLevel),
      }))
      .filter((g) => !q || `${g.latest.name} ${g.latest.skillId} ${g.latest.description ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => a.minCharLv - b.minCharLv || a.latest.name.localeCompare(b.latest.name))
  }, [data, allSkillsQuery])

  const canonicalKitCounts = useMemo(() => {
    let active = 0
    let passive = 0
    let toggle = 0
    for (const g of uniqueSkillsCatalog) {
      if (g.latest.operateType === 'OP_PASSIVE') passive += 1
      else if (g.latest.operateType === 'OP_TOGGLE') toggle += 1
      else active += 1
    }
    return { active, passive, toggle }
  }, [uniqueSkillsCatalog])

  const modalSkillProgression = useMemo(() => {
    if (!data || modalSkillId === null) return []
    return data.skills
      .filter((s) => s.skillId === modalSkillId)
      .sort((a, b) => a.skillLevel - b.skillLevel)
  }, [data, modalSkillId])

  // Section 08 — Full canonical Quest integration for current, previous, and next professions
  const resolvedQuests = useMemo(() => {
    if (!data) return { current: [] as Array<ClassRequirementItem & { npc?: string | null; location?: string | null }>, previous: [] as Array<{ className: string; items: Array<ClassRequirementItem & { npc?: string | null; location?: string | null }> }>, next: [] as Array<{ classId: number; className: string; minLevel: number; items: Array<ClassRequirementItem & { npc?: string | null; location?: string | null }> }>, totalCount: 0 }

    const hydrateItem = (item: ClassRequirementItem) => {
      const qApi = questCatalogById.get(item.questId)
      const qTransfer = data.transferQuests.find((q) => q.id === item.questId)
      return {
        ...item,
        questSlug: qApi?.slug || qTransfer?.slug || item.questSlug,
        npc: qApi?.startingNpc || qTransfer?.startingNpc || null,
        location: qApi?.startingLocation || qTransfer?.startingLocation || null,
      }
    }

    const curReq = CLASS_TRANSFER_REQUIREMENTS[data.classInfo.id]
    const current = (curReq?.items ?? []).map(hydrateItem)

    const previous: Array<{ className: string; items: ReturnType<typeof hydrateItem>[] }> = []
    for (const node of data.classInfo.evolutionChain) {
      if (node.id === data.classInfo.id) continue
      const req = CLASS_TRANSFER_REQUIREMENTS[node.id]
      if (req && req.items.length > 0) {
        previous.push({ className: node.name, items: req.items.map(hydrateItem) })
      }
    }

    const next: Array<{ classId: number; className: string; minLevel: number; items: ReturnType<typeof hydrateItem>[] }> = []
    for (const ch of data.classInfo.children) {
      const req = CLASS_TRANSFER_REQUIREMENTS[ch.id]
      if (req && req.items.length > 0) {
        next.push({ classId: ch.id, className: ch.name, minLevel: req.minLevel, items: req.items.map(hydrateItem) })
      }
    }

    const totalCount = current.length + previous.reduce((a, b) => a + b.items.length, 0) + next.reduce((a, b) => a + b.items.length, 0)
    return { current, previous, next, totalCount }
  }, [data, questCatalogById])

  if (loading) {
    return (
      <section className="l2-window-box" aria-busy="true">
        <p className="window-note">{copy.loading}</p>
      </section>
    )
  }

  if (error || !data) {
    return (
      <section className="l2-window-box">
        <p className="window-note">{error || copy.loadErr}</p>
        <button type="button" className="pill is-active" onClick={onBackToTree}>
          {copy.backToTree}
        </button>
      </section>
    )
  }

  const { classInfo } = data
  const profile = inferStrategicProfile(classInfo.name, classInfo.type, lang)
  const portrait: ClassPortraitEntry = PORTRAIT_MAP[String(classInfo.id)] ?? {
    src: `/assets/classes/race-${classInfo.race.toLowerCase().replace(/\s+/g, '-')}.webp`,
    sourceType: 'race-fallback',
    className: classInfo.name,
    originalFile: null,
  }
  const raceThemeClass = RACE_THEME_CLASS[classInfo.race.toLowerCase()] ?? 'is-race-human'

  // Pick class iconic skill emblem for header badge
  const iconicSkill =
    data.skills.find((s) => !s.inherited && s.operateType === 'OP_ACTIVE' && s.iconFile) ??
    data.skills.find((s) => s.iconFile) ??
    null

  // Canonical race base stats from INTERLUDE_RACE_TEMPLATES
  const raceKey = classInfo.race.toLowerCase().replace(/\s+/g, '')
  const isMysticArchetype = classInfo.type.toLowerCase().includes('mystic') || classInfo.type.toLowerCase().includes('mage')
  const raceTemplate =
    INTERLUDE_RACE_TEMPLATES.find(
      (tpl) =>
        tpl.race.replace(/\s+/g, '') === raceKey &&
        tpl.archetype === (isMysticArchetype ? 'mystic' : 'fighter'),
    ) ??
    INTERLUDE_RACE_TEMPLATES.find((tpl) => tpl.race.replace(/\s+/g, '') === raceKey) ??
    INTERLUDE_RACE_TEMPLATES[0]

  // Mastery skills detected directly in canonical kit
  const masterySkills = uniqueSkillsCatalog.filter((g) =>
    /mastery|expertise|armor|weapon|dual|polearm|bow|dagger|shield|robe|heavy|light/i.test(g.latest.name),
  )

  // Filtered equipment sets / weapons / jewelry
  const filteredSets = allArmorSets
    .filter((s) => s.armorType !== 'Outro' && profile.armorTypes.includes(s.armorType))
    .filter((s) => equipGrade === 'ALL' || s.grade === equipGrade || (equipGrade === 'NG' && s.grade === 'NG'))
    .sort((a, b) => (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9) || computeSetPDefTotal(b, false) - computeSetPDefTotal(a, false))

  const filteredWeapons = ALL_WEAPONS
    .filter((w) => profile.weaponTypes.includes(w.weaponType))
    .filter((w) => (profile.isMage ? w.mAtk >= w.pAtk * 0.72 : w.pAtk >= w.mAtk))
    .filter((w) => equipGrade === 'ALL' || w.grade === equipGrade)
    .sort((a, b) => (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9) || (profile.isMage ? b.mAtk - a.mAtk : b.pAtk - a.pAtk))
    .slice(0, 24)

  const filteredJewelry = ALL_BOSS_JEWELRY
    .filter((j) => equipGrade === 'ALL' || j.grade === equipGrade)
    .sort((a, b) => (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9))

  const openQuestPreservingClass = (slug: string) => {
    try {
      window.sessionStorage.setItem('kaos.skills.returnClassId', String(classInfo.id))
      window.sessionStorage.setItem('kaos.skills.returnClassName', classInfo.name)
    } catch {
      // ignore storage errors
    }
    onNavigate(`/quests/${slug}`)
  }

  return (
    <div className="kaos-class-page" data-class-id={classInfo.id} data-testid="kaos-class-detail-view">
      {/* Section 05 & 10 — Unified Grounded Class Header Shell (anchored topbar + 3-Area Hero, zero floating bar) */}
      <div className={`kaos-class-hero-shell ${raceThemeClass}`}>
        <div className="kaos-class-topbar">
          <button type="button" className="pill" onClick={onBackToTree}>
            {copy.backToTree}
          </button>
          <div className="chip-cloud" style={{ alignItems: 'center' }}>
            {classInfo.evolutionChain.map((node, idx) => (
              <button
                key={node.id}
                type="button"
                className={`pill ${node.id === classInfo.id ? 'is-active' : ''}`}
                onClick={() => onSelectClass(node.id)}
              >
                {idx > 0 ? '→ ' : ''}{node.name}
              </button>
            ))}
            <ShareTriggerButton
              compact
              context={{
                entityType: 'class',
                entityId: String(classInfo.id),
                title: `${classInfo.name} (${classInfo.race}) — Skills & Build C6`,
                description: `${classInfo.name} · ${profile.role} · ${uniqueSkillsCatalog.length} skills Interlude C6`,
                canonicalPath: `/skills?classId=${classInfo.id}`,
                iconPath: portrait.src,
                highlights: [
                  `${copy.race}: ${classInfo.race}`,
                  `${copy.role}: ${profile.role}`,
                  `${copy.weapons}: ${profile.weapon}`,
                  `${copy.armor}: ${profile.armor}`,
                ],
                state: { classId: classInfo.id, tab: activeTab, level: selectedLevel },
              }}
            />
          </div>
        </div>

      <section
        className={`kaos-class-hero ${raceThemeClass} ${hasProfessionRequirements(classInfo.id) ? 'has-reqs-col' : 'is-no-reqs'}`}
        aria-label={`${classInfo.name} — ${classInfo.race}`}
      >
        {/* LEFT: Complete Untruncated Identity & Attributes */}
        <div className="kaos-class-hero-left">
          <div className="kaos-class-title-row">
            {iconicSkill ? (
              <ItemIcon
                entityKind="skill"
                canonicalId={iconicSkill.skillId}
                iconKey={iconicSkill.iconFile}
                name={classInfo.name}
                size={44}
                decorative
              />
            ) : (
              <span className="kaos-site-mark" aria-hidden="true">{classInfo.name.slice(0, 1)}</span>
            )}
            <div style={{ minWidth: 0 }}>
              <span className="eyebrow">{classInfo.race.toUpperCase()} · {copy.tierLabels[classInfo.professionLevel] ?? 'Interlude C6'}</span>
              <h2 className="kaos-class-heading">{classInfo.name}</h2>
            </div>
          </div>

          <dl className="kaos-class-attrs-grid">
            <div className="kaos-class-attr-cell">
              <dt>{copy.race}</dt>
              <dd><RaceIcon race={classInfo.race} size={22} showLabel locale={locale} /></dd>
            </div>
            <div className="kaos-class-attr-cell"><dt>{copy.levelRange}</dt><dd>Lv.{data.levelRange.min}–{data.levelRange.max}</dd></div>
            <div className="kaos-class-attr-cell is-wide"><dt>{copy.role}</dt><dd>{profile.role}</dd></div>
            <div className="kaos-class-attr-cell"><dt>{copy.weapons}</dt><dd>{profile.weapon}</dd></div>
            <div className="kaos-class-attr-cell"><dt>{copy.armor}</dt><dd>{profile.armor}</dd></div>
            <div className="kaos-class-attr-cell is-wide">
              <dt>{copy.skills}</dt>
              <dd>{copy.uniqueSkillsFmt(uniqueSkillsCatalog.length, data.skillsTotal)}</dd>
            </div>
          </dl>

          <div className="kaos-class-evo-btns">
            {classInfo.parentClassId !== null && classInfo.parentClass && (
              <button type="button" className="pill" onClick={() => onSelectClass(classInfo.parentClassId!)}>
                ← {copy.prevClass}: {classInfo.parentClass}
              </button>
            )}
            {classInfo.children.map((ch) => (
              <button key={ch.id} type="button" className="pill is-active" onClick={() => onSelectClass(ch.id)}>
                {copy.nextClass}: {ch.name} →
              </button>
            ))}
          </div>
        </div>

        {/* CENTER: Existing Profession Requirements (only when applicable — zero empty column on base classes) */}
        {hasProfessionRequirements(classInfo.id) && (
          <div className="kaos-class-hero-center is-reqs-col" data-testid="kaos-class-reqs-col">
            <ProfessionRequirementsBox
              classId={classInfo.id}
              lang={lang}
              locale={locale}
              onOpenQuest={openQuestPreservingClass}
            />
          </div>
        )}

        {/* RIGHT: Section 10 — Qualitative C6 Performance Profile + Canonical Skill Breakdown (NO arbitrary %) */}
        <div className="kaos-class-hero-right">
          <div className="kaos-class-perf-head">
            <strong>{copy.perfTitle}</strong>
            <span className="mini-tag gold">{copy.perfBadge}</span>
          </div>

          <div className="kaos-qualitative-list">
            {profile.qualitative.map((row) => (
              <div key={row.label.en} className="kaos-qualitative-row">
                <div className="kaos-qualitative-meta">
                  <span>{row.label[lang]}</span>
                  <strong className={`is-tier-${row.tier}`}>{copy.tierWords[row.tier]}</strong>
                </div>
                <div className="kaos-qualitative-segs" aria-hidden="true">
                  {[1, 2, 3, 4].map((seg) => (
                    <span key={seg} className={seg <= row.tier ? `is-filled is-tier-${row.tier}` : ''} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="kaos-canonical-kit-bar" aria-label={copy.canonicalBreakdown}>
            <span><strong>{canonicalKitCounts.active}</strong> {copy.activeShort}</span>
            <span><strong>{canonicalKitCounts.passive}</strong> {copy.passiveShort}</span>
            <span><strong>{canonicalKitCounts.toggle}</strong> {copy.toggleShort}</span>
          </div>

          <p className="kaos-perf-methodology">{copy.perfMethodology}</p>
        </div>
      </section>
      </div>

      {/* Section 11 — Standardized 7 Contextual Profession Tabs */}
      <nav className="companion-tabs kaos-class-tabs" aria-label={classInfo.name}>
        {(
          [
            ['by-level', copy.tabs['by-level']],
            ['all-skills', `${copy.tabs['all-skills']} (${uniqueSkillsCatalog.length})`],
            ['quests', `${copy.tabs.quests} (${resolvedQuests.current.length || resolvedQuests.totalCount})`],
            ['stats', copy.tabs.stats],
            ['equipment', copy.tabs.equipment],
            ['evolution', copy.tabs.evolution],
            ['simulator', copy.tabs.simulator],
          ] as Array<[ClassTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`companion-tab ${activeTab === id ? 'is-active' : ''}`}
            aria-pressed={activeTab === id}
            data-testid={`class-tab-${id}`}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* TAB 1: Section 06 & 07 — Smart Level Selector + Skill Visual Standard */}
      {activeTab === 'by-level' && (
        <section className="l2-window-box" data-testid="class-panel-by-level">
          <div className="kaos-level-header">
            <div>
              <span className="eyebrow">{copy.levelEyebrow} · {classInfo.name.toUpperCase()}</span>
              <h3 style={{ margin: '3px 0 0' }}>
                {copy.levelTitle(selectedLevel, skillsForSelectedLevel.length)} · {copy.spTotalLabel}:{' '}
                <strong style={{ color: '#e6be73' }}>{spSummary.spTotal.toLocaleString('pt-BR')} SP</strong>
                {spSummary.autoCount > 0 && (
                  <span className="kaos-level-auto-pill">{copy.autoCountLabel(spSummary.autoCount)}</span>
                )}
              </h3>
            </div>
            <div className="filter-pills" role="group" aria-label="Modo de habilidades" style={{ alignItems: 'center' }}>
              <button
                type="button"
                className={`pill ${levelMode === 'at-level' ? 'is-active' : ''}`}
                aria-pressed={levelMode === 'at-level'}
                data-testid="level-mode-at-level"
                onClick={() => setLevelMode('at-level')}
              >
                {copy.modeAtLevel}
              </button>
              <button
                type="button"
                className={`pill ${levelMode === 'cumulative' ? 'is-active' : ''}`}
                aria-pressed={levelMode === 'cumulative'}
                data-testid="level-mode-cumulative"
                onClick={() => setLevelMode('cumulative')}
              >
                {copy.modeCumulative}
              </button>
              <ShareTriggerButton
                compact
                context={{
                  entityType: 'skill',
                  entityId: `class-${classInfo.id}-lv${selectedLevel}-${levelMode}`,
                  title: `${classInfo.name} · Lv.${selectedLevel} (${skillsForSelectedLevel.length} skills)`,
                  description: `${copy.spTotalLabel}: ${spSummary.spTotal.toLocaleString('pt-BR')} SP · ${levelMode === 'at-level' ? copy.modeAtLevel : copy.modeCumulative}`,
                  canonicalPath: `/skills?classId=${classInfo.id}`,
                  iconPath: portrait.src,
                  highlights: [
                    `${classInfo.name}`,
                    `Lv.${selectedLevel}`,
                    `${skillsForSelectedLevel.length} skills`,
                    `${spSummary.spTotal.toLocaleString('pt-BR')} SP`,
                  ],
                  state: { classId: classInfo.id, level: selectedLevel, mode: levelMode },
                  tableRows: skillsForSelectedLevel.slice(0, 20).map((s) => ({
                    Skill: s.name,
                    SkillLv: s.skillLevel,
                    CharLv: s.minPlayerLevel,
                    SP: s.spCost,
                  })),
                }}
              />
            </div>
          </div>

          {/* ONLY levels where skills are learned/evolved — ZERO empty level buttons */}
          <div className="kaos-smart-level-grid" role="group" aria-label={copy.levelEyebrow} data-testid="kaos-smart-level-grid">
            {smartLevels.map((lv) => {
              const active = selectedLevel === lv.level
              return (
                <button
                  key={lv.level}
                  type="button"
                  className={`kaos-smart-level-btn ${active ? 'is-active' : ''} ${lv.hasExpertise ? 'is-expertise-lv' : ''}`}
                  aria-pressed={active}
                  data-level={lv.level}
                  data-skill-count={lv.count}
                  onClick={() => setSelectedLevel(lv.level)}
                >
                  <span className="kaos-smart-lv-num">Lv.{lv.level}</span>
                  <span className="kaos-smart-lv-cnt" aria-hidden="true">{lv.count}</span>
                </button>
              )
            })}
          </div>

          {skillsForSelectedLevel.length === 0 ? (
            <p className="window-note" style={{ marginTop: 12 }}>{copy.noSkillsAtLevel}</p>
          ) : (
            <div className="kaos-class-skill-list" style={{ marginTop: 12 }}>
              {skillsForSelectedLevel.map((sk) => {
                const expertiseGrade = detectExpertiseGrade(sk)
                const isAuto = (sk.spCost || 0) === 0
                return (
                  <article
                    key={`${sk.skillId}-${sk.skillLevel}-${sk.minPlayerLevel}`}
                    className="kaos-class-skill-row is-v2"
                    onClick={() => setModalSkillId(sk.skillId)}
                  >
                    <div className="kaos-skill-icon-cluster">
                      <ItemIcon
                        entityKind="skill"
                        canonicalId={sk.skillId}
                        iconKey={sk.iconFile}
                        name={sk.name}
                        size={44}
                        decorative
                      />
                      {expertiseGrade && (
                        <span className="kaos-expertise-grade-pill" title={`Expertise ${expertiseGrade}-Grade`}>
                          <GradeBadge grade={expertiseGrade} compact />
                        </span>
                      )}
                    </div>

                    <div className="kaos-skill-row-body">
                      <div className="kaos-skill-row-badges">
                        <strong className="kaos-skill-row-name">{sk.name}</strong>
                        <span className="mini-tag">Skill Lv.{sk.skillLevel}</span>
                        <span className="mini-tag">Char Lv.{sk.minPlayerLevel}</span>
                        {sk.operateType === 'OP_PASSIVE' ? (
                          <span className="mini-tag is-passive">{copy.badgePassive}</span>
                        ) : sk.operateType === 'OP_TOGGLE' ? (
                          <span className="mini-tag gold">{copy.badgeToggle}</span>
                        ) : (
                          <span className="mini-tag is-active-sk">{copy.badgeActive}</span>
                        )}
                        {sk.isNewSkill && <span className="mini-tag spoil">{copy.badgeNew}</span>}
                        {sk.isUpgrade && <span className="mini-tag drop">{copy.badgeUpgrade}</span>}
                        {isAuto && <span className="mini-tag is-auto">{copy.badgeAuto}</span>}
                        {sk.inherited && sk.inheritedFromClassName && (
                          <span className="mini-tag">{copy.badgeInherited}: {sk.inheritedFromClassName}</span>
                        )}
                      </div>
                      {sk.description && (
                        <p className="kaos-skill-row-desc">{sk.description}</p>
                      )}
                      <div className="kaos-skill-row-foot">
                        {sk.mpConsume > 0 && <span>MP: <strong>{sk.mpConsume}</strong></span>}
                        {sk.castRange > 0 && <span>Range: <strong>{sk.castRange}</strong></span>}
                        {sk.reuseDelay > 0 && <span>Reuse: <strong>{(sk.reuseDelay / 1000).toFixed(1)}s</strong></span>}
                        {sk.spellbook && (
                          <span>
                            Spellbook:{' '}
                            <button
                              type="button"
                              className="inline-link"
                              onClick={(e) => {
                                e.stopPropagation()
                                onNavigate(`/items/${sk.spellbook!.itemId}`)
                              }}
                            >
                              {sk.spellbook.name}
                            </button>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="kaos-skill-row-right">
                      <div className={`kaos-skill-sp-val ${isAuto ? 'is-auto' : ''}`}>
                        {isAuto ? `${copy.badgeAuto} · 0 SP` : `${sk.spCost.toLocaleString('pt-BR')} SP`}
                      </div>
                      <button
                        type="button"
                        className="inline-link"
                        style={{ fontSize: '0.76rem' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setModalSkillId(sk.skillId)
                        }}
                      >
                        {copy.viewProgression}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Todas as Habilidades (grouped with expandable progression) */}
      {activeTab === 'all-skills' && (
        <section className="l2-window-box" data-testid="class-panel-all-skills">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h3>{copy.allSkillsTitle} — {classInfo.name} ({uniqueSkillsCatalog.length})</h3>
            <input
              type="search"
              placeholder={copy.filterSkillsPlaceholder}
              value={allSkillsQuery}
              onChange={(e) => setAllSkillsQuery(e.target.value)}
              style={{ maxWidth: 320 }}
            />
          </div>
          <div className="kaos-class-skill-list">
            {uniqueSkillsCatalog.map(({ latest, minCharLv, maxSkillLv, totalSp, levels }) => {
              const expertiseGrade = detectExpertiseGrade(latest)
              const expanded = expandedSkillId === latest.skillId
              return (
                <div key={latest.skillId} className="kaos-skill-group-card">
                  <article className="kaos-class-skill-row is-v2" onClick={() => setModalSkillId(latest.skillId)}>
                    <div className="kaos-skill-icon-cluster">
                      <ItemIcon entityKind="skill" canonicalId={latest.skillId} iconKey={latest.iconFile} name={latest.name} size={44} decorative />
                      {expertiseGrade && <GradeBadge grade={expertiseGrade} compact />}
                    </div>
                    <div className="kaos-skill-row-body">
                      <div className="kaos-skill-row-badges">
                        <strong className="kaos-skill-row-name">{latest.name}</strong>
                        <span className="mini-tag">Lv.1–{maxSkillLv}</span>
                        <span className="mini-tag">Char Lv.{minCharLv}+</span>
                        <span className="mini-tag">
                          {latest.operateType === 'OP_PASSIVE' ? copy.badgePassive : latest.operateType === 'OP_TOGGLE' ? copy.badgeToggle : copy.badgeActive}
                        </span>
                      </div>
                      {latest.description && <p className="kaos-skill-row-desc">{latest.description}</p>}
                    </div>
                    <div className="kaos-skill-row-right">
                      <div className="kaos-skill-sp-val">
                        {totalSp > 0 ? `${totalSp.toLocaleString('pt-BR')} SP` : `${copy.badgeAuto} · 0 SP`}
                      </div>
                      {levels.length > 1 && (
                        <button
                          type="button"
                          className="inline-link"
                          style={{ fontSize: '0.75rem' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            setExpandedSkillId(expanded ? null : latest.skillId)
                          }}
                        >
                          {expanded ? copy.hideLevels : `${copy.expandLevels} (${levels.length})`}
                        </button>
                      )}
                    </div>
                  </article>
                  {expanded && (
                    <div className="kaos-skill-inline-progression">
                      {levels.map((lv) => (
                        <span key={`${lv.skillId}-${lv.skillLevel}`} className="kaos-skill-inline-chip">
                          <strong>Lv.{lv.skillLevel}</strong> · Char {lv.minPlayerLevel} · {lv.spCost > 0 ? `${lv.spCost.toLocaleString('pt-BR')} SP` : '0 SP'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* TAB 3: Section 08 — Quests de Profissão (Integrated with Quest Engine & CLASS_TRANSFER_REQUIREMENTS) */}
      {activeTab === 'quests' && (
        <section className="l2-window-box" data-testid="class-panel-quests">
          <div style={{ marginBottom: 14 }}>
            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <QuestIcon kind="quest" size={24} locale={locale} decorative />
              <span>{copy.questsReqTitle} — {classInfo.name}</span>
            </h3>
            {CLASS_TRANSFER_REQUIREMENTS[classInfo.id] && (
              <p className="window-note" style={{ margin: '4px 0 0' }}>
                {lang === 'en'
                  ? CLASS_TRANSFER_REQUIREMENTS[classInfo.id].noteEn
                  : CLASS_TRANSFER_REQUIREMENTS[classInfo.id].notePt}
              </p>
            )}
          </div>

          {resolvedQuests.current.length === 0 ? (
            <p className="window-note">{copy.questsBaseNote}</p>
          ) : (
            <div className="kaos-class-quests-grid">
              {resolvedQuests.current.map((item) => {
                const doneSteps = Object.values(questProgress[item.questSlug] ?? {}).filter(Boolean).length
                return (
                  <article key={`${item.questId}-${item.itemId}`} className="kaos-class-quest-card is-required">
                    <div className="kaos-class-quest-head">
                      <QuestIcon kind="quest" size={38} locale={locale} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span className="eyebrow">QUEST #{item.questId} · LV.{item.minLevel}+</span>
                        <h4>{item.questName}</h4>
                        <span className="mini-tag gold" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <ItemIcon
                            entityKind="item"
                            canonicalId={item.itemId}
                            iconKey={item.iconKey}
                            name={item.name}
                            size={16}
                            decorative
                          />
                          {item.name} ×{item.quantity}
                        </span>
                      </div>
                      <ShareTriggerButton
                        compact
                        context={{
                          entityType: 'quest',
                          entityId: String(item.questId),
                          title: `${item.questName} (#${item.questId}) — ${classInfo.name}`,
                          description: `${item.name} · Lv.${item.minLevel}+${item.npc ? ` · NPC: ${item.npc}` : ''}`,
                          canonicalPath: `/quests/${item.questSlug}`,
                          iconPath: `/api/assets/icon/${item.iconKey}`,
                          highlights: [classInfo.name, `Lv.${item.minLevel}+`, item.name],
                        }}
                      />
                    </div>
                    <div className="kaos-class-quest-meta">
                      <span>{copy.npcStart}: <strong>{item.npc ?? 'Grand Master / Guild'}</strong></span>
                      <span>{copy.location}: <strong>{item.location ?? 'Aden / Elmore'}</strong></span>
                      <span className={`mini-tag ${doneSteps > 0 ? 'spoil' : ''}`}>
                        {doneSteps > 0 ? `${copy.questInProgress} (${doneSteps})` : copy.questNotStarted}
                      </span>
                    </div>
                    <div className="kaos-class-quest-actions">
                      <button type="button" className="pill is-active" onClick={() => openQuestPreservingClass(item.questSlug)}>
                        {copy.openQuestGuide}
                      </button>
                      <button type="button" className="pill" onClick={() => onNavigate(`/items/${item.itemId}`)}>
                        {item.name}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {resolvedQuests.previous.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h4 style={{ marginBottom: 8 }}>{copy.questsPrevTitle}</h4>
              <div className="kaos-class-quests-grid">
                {resolvedQuests.previous.flatMap((grp) =>
                  grp.items.map((item) => (
                    <article key={`prev-${grp.className}-${item.questId}`} className="kaos-class-quest-card">
                      <div className="kaos-class-quest-head">
                        <QuestIcon kind="quest" size={32} locale={locale} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <span className="eyebrow">{grp.className.toUpperCase()} · #{item.questId} · LV.{item.minLevel}+</span>
                          <h4>{item.questName}</h4>
                          <span className="mini-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <ItemIcon entityKind="item" canonicalId={item.itemId} iconKey={item.iconKey} name={item.name} size={15} decorative />
                            {item.name}
                          </span>
                        </div>
                      </div>
                      <div className="kaos-class-quest-actions">
                        <button type="button" className="pill" onClick={() => openQuestPreservingClass(item.questSlug)}>
                          {copy.openQuestGuide}
                        </button>
                      </div>
                    </article>
                  )),
                )}
              </div>
            </div>
          )}

          {resolvedQuests.next.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h4 style={{ marginBottom: 8 }}>{copy.questsNextTitle}</h4>
              <div className="kaos-class-quests-grid">
                {resolvedQuests.next.map((nxt) => (
                  <article key={`next-${nxt.classId}`} className="kaos-class-quest-card is-next">
                    <div className="kaos-class-quest-head">
                      <ItemIcon entityKind="item" canonicalId={nxt.items[0].itemId} iconKey={nxt.items[0].iconKey} name={nxt.className} size={36} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span className="eyebrow">LV.{nxt.minLevel}+ · {nxt.items.length} QUEST(S)</span>
                        <h4>{nxt.className}</h4>
                      </div>
                      <button type="button" className="pill" onClick={() => onSelectClass(nxt.classId)}>
                        {nxt.className} →
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {nxt.items.map((item) => (
                        <button
                          key={`nq-${nxt.classId}-${item.questId}`}
                          type="button"
                          className="pill"
                          onClick={() => openQuestPreservingClass(item.questSlug)}
                        >
                          #{item.questId} {item.questName}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Atributos Canônicos + Masteries */}
      {activeTab === 'stats' && (
        <section className="l2-window-box" data-testid="class-panel-stats">
          <h3>{copy.statsTitle} — {classInfo.name}</h3>
          <p className="window-note" style={{ marginBottom: 12 }}>{copy.statsCanonicalNote}</p>

          <div className="kaos-class-base-stats">
            {(['str', 'dex', 'con', 'int', 'wit', 'men'] as const).map((k) => (
              <div key={k} className="kaos-stat-pillar">
                <AttributeBadge
                  stat={k.toUpperCase() as BaseAttributeKey}
                  value={raceTemplate.baseStats[k]}
                  size={24}
                  locale={locale}
                />
              </div>
            ))}
            <div className="kaos-stat-pillar"><span>Run Spd</span><strong>{raceTemplate.baseRunSpd}</strong></div>
            <div className="kaos-stat-pillar"><span>Base HP</span><strong>{raceTemplate.baseHpLv1}</strong></div>
            <div className="kaos-stat-pillar"><span>Base MP</span><strong>{raceTemplate.baseMpLv1}</strong></div>
          </div>

          {masterySkills.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <h4 style={{ marginBottom: 8 }}>{copy.masteriesDetected} ({masterySkills.length})</h4>
              <div className="kaos-mastery-grid">
                {masterySkills.slice(0, 12).map((m) => (
                  <button
                    key={m.latest.skillId}
                    type="button"
                    className="kaos-mastery-chip"
                    onClick={() => setModalSkillId(m.latest.skillId)}
                  >
                    <ItemIcon entityKind="skill" canonicalId={m.latest.skillId} iconKey={m.latest.iconFile} name={m.latest.name} size={32} decorative />
                    <span>
                      <strong>{m.latest.name}</strong>
                      <small>Lv.1–{m.maxSkillLv} · Char Lv.{m.minCharLv}+</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <button type="button" className="detail-action" style={{ width: 'auto', paddingInline: 18 }} onClick={() => onNavigate('/simulator')}>
              {copy.openSimulator}
            </button>
          </div>
        </section>
      )}

      {/* TAB 5: Section 09 — Equipamentos & Armor Sets Recomendados (3-col global visual standard) */}
      {activeTab === 'equipment' && (
        <section className="l2-window-box" data-testid="class-panel-equipment">
          <div className="kaos-equip-toolbar">
            <div>
              <h3 style={{ margin: 0 }}>{copy.equipTitle}</h3>
              <p className="window-note" style={{ margin: '4px 0 0' }}>
                {profile.armor} · {profile.weapon} — {copy.compatBadge}
              </p>
            </div>
            <div className="filter-pills" role="group" aria-label="Tipo de equipamento">
              <button type="button" className={`pill ${equipSubTab === 'sets' ? 'is-active' : ''}`} onClick={() => setEquipSubTab('sets')}>
                {copy.equipSubSets} ({filteredSets.length})
              </button>
              <button type="button" className={`pill ${equipSubTab === 'weapons' ? 'is-active' : ''}`} onClick={() => setEquipSubTab('weapons')}>
                {copy.equipSubWeapons} ({filteredWeapons.length})
              </button>
              <button type="button" className={`pill ${equipSubTab === 'jewelry' ? 'is-active' : ''}`} onClick={() => setEquipSubTab('jewelry')}>
                {copy.equipSubJewelry} ({filteredJewelry.length})
              </button>
            </div>
          </div>

          <div className="kaos-equip-grade-bar" role="group" aria-label="Filtrar por Grade C6">
            {(['ALL', 'S', 'A', 'B', 'C', 'D', 'NG'] as GradeFilter[]).map((g) => (
              <button
                key={g}
                type="button"
                className={`pill ${equipGrade === g ? 'is-active' : ''}`}
                aria-pressed={equipGrade === g}
                onClick={() => setEquipGrade(g)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                {g === 'ALL' ? copy.allGrades : <GradeBadge grade={g} compact />}
                {g !== 'ALL' && <span>{g}</span>}
              </button>
            ))}
          </div>

          {equipSubTab === 'sets' && (
            <div className="kaos-class-sets-grid" data-testid="class-equipment-sets-grid">
              {filteredSets.map((set) => {
                const masteryIcon = ARMOR_MASTERY_ICON[set.armorType]
                const basePDef = set.totalBasePDef && set.totalBasePDef > 0 ? set.totalBasePDef : computeSetPDefTotal(set, false)
                return (
                  <article key={set.id} className={`kaos-class-set-card is-type-${set.armorType.toLowerCase()}`}>
                    <div className="kaos-class-set-head">
                      <img
                        src={getSetThumbnail(set)}
                        alt={set.nameEn}
                        className="kaos-class-set-thumb"
                        loading="lazy"
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <GradeBadge grade={set.grade} compact />
                          {masteryIcon && <img src={masteryIcon} alt={set.armorType} width={20} height={20} style={{ borderRadius: 4 }} />}
                          <span className="mini-tag">{set.armorType}</span>
                        </div>
                        <h4 style={{ margin: '4px 0 2px', fontSize: '0.92rem' }}>{set.nameEn}</h4>
                        <span className="window-note" style={{ fontSize: '0.74rem' }}>
                          P.Def {basePDef} · {set.pieces.length} peças · {copy.compatBadge}
                        </span>
                      </div>
                    </div>

                    <div className="kaos-class-set-pieces">
                      {set.pieces.map((pc) => (
                        <button
                          key={`${set.id}-${pc.itemId ?? pc.name}`}
                          type="button"
                          className="kaos-set-piece-mini"
                          title={`${pc.name}${pc.pDef ? ` (P.Def ${pc.pDef})` : ''}`}
                          onClick={() => pc.itemId && onNavigate(`/items/${pc.itemId}`)}
                        >
                          <ItemIcon entityKind="item" canonicalId={pc.itemId ?? pc.name} iconKey={pc.iconFile} name={pc.name} size={32} />
                        </button>
                      ))}
                    </div>

                    <ul className="kaos-class-set-bonuses">
                      {set.setBonuses.slice(0, 3).map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>

                    <div className="kaos-class-set-actions">
                      <button type="button" className="pill is-active" onClick={() => onNavigate(`/sets/${set.slug}`)}>
                        {copy.openSet}
                      </button>
                      <button type="button" className="pill" onClick={() => onNavigate('/workshop')}>
                        {copy.openWorkshop}
                      </button>
                      <ShareTriggerButton
                        compact
                        context={{
                          entityType: 'armor-set',
                          entityId: set.slug,
                          title: `${set.nameEn} — ${classInfo.name} (C6)`,
                          description: `${set.grade}-Grade ${set.armorType} · P.Def ${basePDef} · ${set.setBonuses.slice(0, 2).join(' · ')}`,
                          canonicalPath: `/sets/${set.slug}`,
                          grade: set.grade,
                          iconPath: getSetThumbnail(set),
                          highlights: [`${set.grade}-Grade`, set.armorType, `P.Def ${basePDef}`, classInfo.name],
                        }}
                      />
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {equipSubTab === 'weapons' && (
            <div className="kaos-class-sets-grid" data-testid="class-equipment-weapons-grid">
              {filteredWeapons.map((w) => (
                <article key={w.id} className="kaos-class-set-card">
                  <div className="kaos-class-set-head">
                    <ItemIcon entityKind="item" canonicalId={w.baseItemId} iconKey={w.iconFile} name={w.name} size={44} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <GradeBadge grade={w.grade} compact />
                        <span className="mini-tag">{w.weaponType}</span>
                      </div>
                      <h4 style={{ margin: '4px 0 2px', fontSize: '0.9rem' }}>{w.name}</h4>
                      <span className="window-note" style={{ fontSize: '0.75rem' }}>
                        P.Atk <strong>{w.pAtk}</strong> · M.Atk <strong>{w.mAtk}</strong>
                      </span>
                    </div>
                  </div>
                  {w.specialAbilities && w.specialAbilities.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                      {w.specialAbilities.slice(0, 3).map((sa) => (
                        <span key={`${w.id}-${sa.saName}`} className="mini-tag gold">{sa.saName}</span>
                      ))}
                    </div>
                  )}
                  <div className="kaos-class-set-actions">
                    <button type="button" className="pill is-active" onClick={() => onNavigate(`/items/${w.baseItemId}`)}>
                      {copy.openEncyclopedia}
                    </button>
                    <button type="button" className="pill" onClick={() => onNavigate('/special-abilities')}>
                      {copy.openSa}
                    </button>
                    <ShareTriggerButton
                      compact
                      context={{
                        entityType: 'weapon',
                        entityId: String(w.baseItemId),
                        title: `${w.name} (${w.grade}-Grade) — ${classInfo.name}`,
                        description: `${w.weaponType} · P.Atk ${w.pAtk} · M.Atk ${w.mAtk} — Interlude C6`,
                        canonicalPath: `/items/${w.baseItemId}`,
                        grade: w.grade,
                        iconPath: `/api/assets/icon/${w.iconFile}`,
                        highlights: [`${w.grade}-Grade`, `P.Atk ${w.pAtk}`, `M.Atk ${w.mAtk}`],
                      }}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}

          {equipSubTab === 'jewelry' && (
            <div className="kaos-class-sets-grid" data-testid="class-equipment-jewelry-grid">
              {filteredJewelry.map((j) => (
                <article key={j.itemId} className="kaos-class-set-card">
                  <div className="kaos-class-set-head">
                    <ItemIcon entityKind="item" canonicalId={j.itemId} iconKey={j.iconFile} name={j.name} size={44} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <GradeBadge grade={j.grade} compact />
                        <span className="mini-tag gold">{copy.editorialRefBadge}</span>
                      </div>
                      <h4 style={{ margin: '4px 0 2px', fontSize: '0.9rem' }}>{j.name}</h4>
                      <span className="window-note" style={{ fontSize: '0.74rem' }}>
                        M.Def {j.mDef} · {j.boss.name} (Lv.{j.boss.level})
                      </span>
                    </div>
                  </div>
                  <ul className="kaos-class-set-bonuses">
                    {(j.effects[lang] ?? j.effects.pt).slice(0, 3).map((ef) => (
                      <li key={ef}>{ef}</li>
                    ))}
                  </ul>
                  <div className="kaos-class-set-actions">
                    <button type="button" className="pill is-active" onClick={() => onNavigate(`/items/${j.itemId}`)}>
                      {copy.openEncyclopedia}
                    </button>
                    <button type="button" className="pill" onClick={() => onNavigate('/farm')}>
                      {copy.openFarm}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 6: Evolução Visual */}
      {activeTab === 'evolution' && (
        <section className="l2-window-box" data-testid="class-panel-evolution">
          <h3>{copy.evolutionTitle} — {classInfo.name}</h3>
          <div className="kaos-evo-timeline">
            {classInfo.evolutionChain.map((step) => {
              const stepPortrait = PORTRAIT_MAP[String(step.id)]
              const stepReq = CLASS_TRANSFER_REQUIREMENTS[step.id]
              return (
                <button
                  key={step.id}
                  type="button"
                  className={`kaos-evo-node-card ${step.id === classInfo.id ? 'is-current' : ''}`}
                  onClick={() => onSelectClass(step.id)}
                >
                  {stepPortrait && <img src={stepPortrait.src} alt="" aria-hidden="true" className="kaos-evo-node-img" />}
                  <span className="eyebrow">{copy.tierLabels[step.professionLevel]?.split('(')[0]}</span>
                  <strong>{step.name}</strong>
                  <small>{stepReq?.items.length ? `${stepReq.items.length} quest(s) · Lv.${stepReq.minLevel}` : 'Lv.1 Base'}</small>
                </button>
              )
            })}
            {classInfo.children.map((ch) => {
              const chPortrait = PORTRAIT_MAP[String(ch.id)]
              const chReq = CLASS_TRANSFER_REQUIREMENTS[ch.id]
              return (
                <button
                  key={ch.id}
                  type="button"
                  className="kaos-evo-node-card is-future"
                  onClick={() => onSelectClass(ch.id)}
                >
                  {chPortrait && <img src={chPortrait.src} alt="" aria-hidden="true" className="kaos-evo-node-img" />}
                  <span className="eyebrow">{copy.nextClass}</span>
                  <strong>{ch.name}</strong>
                  <small>{chReq?.items.length ? `${chReq.items.length} quest(s) · Lv.${chReq.minLevel}` : `Lv.${ch.professionLevel >= 3 ? 76 : 40}`}</small>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* TAB 7: Simulador */}
      {activeTab === 'simulator' && (
        <section className="l2-window-box" data-testid="class-panel-simulator">
          <h3>{copy.simTitle} — {classInfo.name}</h3>
          <p className="window-note" style={{ marginBottom: 12 }}>{copy.simDesc}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button type="button" className="detail-action" style={{ width: 'auto', paddingInline: 18 }} onClick={() => onNavigate('/simulator')}>
              {copy.openSimulator}
            </button>
            <ShareTriggerButton
              context={{
                entityType: 'build',
                entityId: `sim-class-${classInfo.id}`,
                title: `${classInfo.name} — Build Simulator Interlude C6`,
                description: `${classInfo.race} · ${profile.role} · ${profile.weapon} · ${profile.armor}`,
                canonicalPath: '/simulator',
                iconPath: portrait.src,
                highlights: [classInfo.name, classInfo.race, profile.weapon, profile.armor],
                state: { classId: classInfo.id, className: classInfo.name },
              }}
            />
          </div>
        </section>
      )}

      {/* Individual Skill Progression Modal (with ShareTriggerButton!) */}
      {modalSkillId !== null && modalSkillProgression.length > 0 && (
        <div
          className="kaos-map-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="class-skill-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalSkillId(null)
          }}
        >
          <div className="kaos-map-modal-shell" style={{ width: 'min(820px, 95vw)' }}>
            <div className="kaos-map-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <ItemIcon
                  entityKind="skill"
                  canonicalId={modalSkillProgression[0].skillId}
                  iconKey={modalSkillProgression[0].iconFile}
                  name={modalSkillProgression[0].name}
                  size={48}
                  decorative
                />
                <div>
                  <h2 id="class-skill-modal-title">{modalSkillProgression[0].name} (ID #{modalSkillProgression[0].skillId})</h2>
                  <p className="window-note" style={{ margin: 0 }}>
                    {modalSkillProgression[0].operateType === 'OP_PASSIVE'
                      ? copy.badgePassive
                      : modalSkillProgression[0].operateType === 'OP_TOGGLE'
                        ? copy.badgeToggle
                        : copy.badgeActive}{' '}
                    · {copy.levelsInClass(modalSkillProgression.length)}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <ShareTriggerButton
                  compact
                  context={{
                    entityType: 'skill',
                    entityId: String(modalSkillProgression[0].skillId),
                    title: `${modalSkillProgression[0].name} (#${modalSkillProgression[0].skillId}) — ${classInfo.name}`,
                    description: modalSkillProgression[0].description || `${modalSkillProgression[0].name} · ${copy.levelsInClass(modalSkillProgression.length)}`,
                    canonicalPath: `/skills/${modalSkillProgression[0].skillId}`,
                    iconPath: modalSkillProgression[0].iconFile ? `/api/assets/icon/${modalSkillProgression[0].iconFile}` : undefined,
                    highlights: [
                      classInfo.name,
                      `ID #${modalSkillProgression[0].skillId}`,
                      `Lv.1–${modalSkillProgression[modalSkillProgression.length - 1].skillLevel}`,
                    ],
                    tableRows: modalSkillProgression.map((lv) => ({
                      SkillLv: lv.skillLevel,
                      CharLv: lv.minPlayerLevel,
                      Power: lv.power || '-',
                      MP: lv.mpConsume || '-',
                      SP: lv.spCost,
                    })),
                  }}
                />
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    const sid = modalSkillProgression[0].skillId
                    setModalSkillId(null)
                    onNavigate(`/skills/${sid}`)
                  }}
                >
                  {copy.fullSheet}
                </button>
                <button type="button" className="pill is-active" onClick={() => setModalSkillId(null)}>
                  {copy.close}
                </button>
              </div>
            </div>

            {modalSkillProgression[0].description && (
              <p className="window-note" style={{ margin: '6px 0 10px' }}>{modalSkillProgression[0].description}</p>
            )}

            <div style={{ overflow: 'auto', maxHeight: '55dvh' }}>
              <table className="kaos-table">
                <thead>
                  <tr>
                    <th>Skill Lv.</th>
                    <th>Char Lv.</th>
                    <th>Power</th>
                    <th>MP</th>
                    <th>SP</th>
                    <th>Cast / Reuse</th>
                  </tr>
                </thead>
                <tbody>
                  {modalSkillProgression.map((lv) => (
                    <tr key={`${lv.skillId}-${lv.skillLevel}`}>
                      <td><strong>Lv.{lv.skillLevel}</strong></td>
                      <td>Lv.{lv.minPlayerLevel}</td>
                      <td>{lv.power > 0 ? lv.power : '—'}</td>
                      <td>{lv.mpConsume > 0 ? lv.mpConsume : '—'}</td>
                      <td>{lv.spCost > 0 ? lv.spCost.toLocaleString('pt-BR') : `${copy.badgeAuto} (0)`}</td>
                      <td>
                        {lv.hitTime > 0 ? `${(lv.hitTime / 1000).toFixed(1)}s` : '—'}
                        {' / '}
                        {lv.reuseDelay > 0 ? `${(lv.reuseDelay / 1000).toFixed(1)}s` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
