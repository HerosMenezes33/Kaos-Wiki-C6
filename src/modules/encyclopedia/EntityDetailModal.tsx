import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { GlobalCommentSection } from '../../components/forms'
import { ItemRelationshipEngine } from '../../components/ItemRelationshipEngine'
import { PlayerPlanActionButton } from '../../components/PlayerPlanActionButton'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  ItemDropLocationsModal,
  type DropLocationTarget,
} from '../../components/tables/ItemDropLocationsModal'
import { CrystallizationCell, ItemRecipeIcons } from '../../components/tables/KaosItemTableKit'
import {
  AttributeBadge,
  GradeBadge,
  ItemIcon,
  LocationBackdrop,
  QuestTypeIcon,
  RichAttributeText,
} from '../../components/visual/KaosVisualKit'
import { L2_CHARACTER_RIGS, type Viewer3dStatus } from '../../components/visual/L2ModelViewer3D'
import {
  AUGMENTATION_C6_BY_GRADE,
  computeEnchantPreviewC6,
  formatMaterialLabel,
  formatSlotLabel,
  GRADE_CRYSTAL_ITEM_ID,
  resolveGradeAccent,
  resolveItemEntityTheme,
  resolveNpcEntityTheme,
} from '../../lib/entityThemeEngine'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'
import type {
  EncyclopediaEntityDetail,
  EntityItemDetailResponse,
  EntityNpcDetailResponse,
} from './encyclopediaTypes'

const L2ModelViewer3D = lazy(() =>
  import('../../components/visual/L2ModelViewer3D').then((m) => ({ default: m.L2ModelViewer3D })),
)

export interface EntityRef {
  kind: 'item' | 'npc'
  id: number | string
  label?: string
}

interface EntityDetailModalProps {
  stack: EntityRef[]
  onPush: (ref: EntityRef) => void
  onPop: () => void
  onJumpTo?: (index: number) => void
  onClose: () => void
  onNavigate: (to: string) => void
  onLogBossKill?: (npcId: number, bossName: string) => void
  bossLoggedAt?: string | null
}

type ViewerTab =
  | 'overview'
  | 'sa'
  | 'acquisition'
  | 'craft'
  | 'enchant'
  | 'augmentation'
  | 'bestiary'
  | 'comments'
  | 'sources'

const EV_COPY: Record<
  ShortLang,
  {
    back: string
    close: string
    expand: string
    restore: string
    copyId: string
    idCopied: string
    loading: string
    errGeneric: string
    tabs: Record<ViewerTab, string>
    combatAttrs: string
    techSpecs: string
    economyTitle: string
    canonicalBase: string
    npcSellEst: string
    crystallization: string
    marketNote: string
    slot: string
    material: string
    weight: string
    expertise: string
    shots: string
    restrictions: string
    planCraft: string
    smartFarm: string
    openSet: string
    openMap: string
    openSimulator: string
    openAugTool: string
    open3dEmbed: string
    craftFlowTitle: string
    recipesTitle: string
    usedInTitle: string
    dropsTitle: string
    spoilsTitle: string
    npcsTitle: string
    tradesTitle: string
    noDrops: string
    noSpoils: string
    enchantTitle: string
    enchantLevel: string
    safeLimit: string
    scrollNormal: string
    scrollBlessed: string
    augTitle: string
    augNpc: string
    augLifeStones: string
    augGemstone: string
    augNote: string
    sourcesTitle: string
    srcOrigin: string
    srcChronicle: string
    srcId: string
    srcVisual3d: string
    srcLimits: string
    visual3dReady: string
    visual3dFallback: string
    visualPortrait: string
    armorRigLabel: string
    fallbackCaption: string
  }
> = {
  pt: {
    back: '← Voltar',
    close: 'Fechar',
    expand: 'Expandir',
    restore: 'Restaurar',
    copyId: 'Copiar ID',
    idCopied: 'ID copiado!',
    loading: 'Carregando inspeção interativa Interlude C6…',
    errGeneric: 'Erro ao carregar entidade.',
    tabs: {
      overview: 'Visão Geral',
      sa: 'Special Abilities',
      acquisition: 'Obtenção',
      craft: 'Craft & Recipes',
      enchant: 'Enchant',
      augmentation: 'Augmentation',
      bestiary: 'Atributos & Skills',
      comments: 'Comentários',
      sources: 'Fontes',
    },
    combatAttrs: 'Atributos de Combate',
    techSpecs: 'Informações Técnicas',
    economyTitle: 'Economia & Cristalização',
    canonicalBase: 'Preço Base (Canônico)',
    npcSellEst: 'Venda ao NPC (50% C6)',
    crystallization: 'Cristalização',
    marketNote: 'Valores canônicos do cliente Interlude C6; preços de mercado entre jogadores variam por servidor.',
    slot: 'Slot',
    material: 'Material',
    weight: 'Peso',
    expertise: 'Expertise',
    shots: 'Shots C6',
    restrictions: 'Regras C6',
    planCraft: 'Craft Workshop',
    smartFarm: 'Smart Farm',
    openSet: 'Ver Armor Set',
    openMap: 'Abrir Mapa',
    openSimulator: 'Simulador C6',
    openAugTool: 'Simular Augmentation →',
    open3dEmbed: 'Embed 3D ↗',
    craftFlowTitle: 'Fluxo de Fabricação & Evolução (C6)',
    recipesTitle: 'Recipes Verificados',
    usedInTitle: 'Utilizado na Fabricação de',
    dropsTitle: 'Drop por Monstros & Bosses',
    spoilsTitle: 'Spoil por Monstros',
    npcsTitle: 'Vendido por NPCs',
    tradesTitle: 'Trocas & Multisell',
    noDrops: 'Nenhum drop direto registrado na base Interlude C6.',
    noSpoils: 'Nenhum spoil direto registrado na base Interlude C6.',
    enchantTitle: 'Simulador de Enchant Interlude C6',
    enchantLevel: 'Nível de Enchant',
    safeLimit: 'Limite Seguro',
    scrollNormal: 'Scroll of Enchant',
    scrollBlessed: 'Blessed Scroll',
    augTitle: 'Augmentation Interlude C6 (Life Stones)',
    augNpc: 'NPC: Qualquer Blacksmith das cidades principais',
    augLifeStones: 'Life Stones compatíveis: Lv. 46, 52, 55, 58, 61, 64, 67, 70, 76 (Normal, Mid, High, Top)',
    augGemstone: 'Gemstone obrigatória',
    augNote: 'Armas aumentadas não podem ser trocadas, vendidas ou dropadas até a remoção da augmentation no Blacksmith.',
    sourcesTitle: 'Fontes, Procedência & Verificabilidade',
    srcOrigin: 'Fonte Canônica',
    srcChronicle: 'Crônica',
    srcId: 'ID Canônico',
    srcVisual3d: 'Estado do Recurso Visual / 3D',
    srcLimits: 'Limitações & Transparência',
    visual3dReady: 'Modelo 3D interativo GLB + textura WebP local carregado',
    visual3dFallback: 'Representação visual 2D oficial (sem malha 3D dedicada para este item)',
    visualPortrait: 'Retrato oficial Interlude C6 em alta resolução',
    armorRigLabel: 'Raça / Gênero (Rig 3D)',
    fallbackCaption: 'Ícone original Interlude C6 · Sem modelo 3D dedicado',
  },
  en: {
    back: '← Back',
    close: 'Close',
    expand: 'Expand',
    restore: 'Restore',
    copyId: 'Copy ID',
    idCopied: 'ID copied!',
    loading: 'Loading Interlude C6 interactive inspection…',
    errGeneric: 'Failed to load entity.',
    tabs: {
      overview: 'Overview',
      sa: 'Special Abilities',
      acquisition: 'Acquisition',
      craft: 'Craft & Recipes',
      enchant: 'Enchant',
      augmentation: 'Augmentation',
      bestiary: 'Stats & Skills',
      comments: 'Comments',
      sources: 'Sources',
    },
    combatAttrs: 'Combat Attributes',
    techSpecs: 'Technical Specifications',
    economyTitle: 'Economy & Crystallization',
    canonicalBase: 'Base Price (Canonical)',
    npcSellEst: 'NPC Sell (50% C6)',
    crystallization: 'Crystallization',
    marketNote: 'Canonical Interlude C6 client values; player market prices vary by server.',
    slot: 'Slot',
    material: 'Material',
    weight: 'Weight',
    expertise: 'Expertise',
    shots: 'C6 Shots',
    restrictions: 'C6 Rules',
    planCraft: 'Craft Workshop',
    smartFarm: 'Smart Farm',
    openSet: 'View Armor Set',
    openMap: 'Open Map',
    openSimulator: 'C6 Simulator',
    openAugTool: 'Simulate Augmentation →',
    open3dEmbed: '3D Embed ↗',
    craftFlowTitle: 'Crafting & Upgrade Flow (C6)',
    recipesTitle: 'Verified Recipes',
    usedInTitle: 'Used to Craft',
    dropsTitle: 'Dropped by Monsters & Bosses',
    spoilsTitle: 'Spoiled from Monsters',
    npcsTitle: 'Sold by NPCs',
    tradesTitle: 'Exchanges & Multisell',
    noDrops: 'No direct drops recorded in Interlude C6 database.',
    noSpoils: 'No direct spoils recorded in Interlude C6 database.',
    enchantTitle: 'Interlude C6 Enchant Simulator',
    enchantLevel: 'Enchant Level',
    safeLimit: 'Safe Limit',
    scrollNormal: 'Scroll of Enchant',
    scrollBlessed: 'Blessed Scroll',
    augTitle: 'Interlude C6 Augmentation (Life Stones)',
    augNpc: 'NPC: Any Blacksmith in major towns',
    augLifeStones: 'Compatible Life Stones: Lv. 46, 52, 55, 58, 61, 64, 67, 70, 76 (Normal, Mid, High, Top)',
    augGemstone: 'Required Gemstone',
    augNote: 'Augmented weapons cannot be traded, sold, or dropped until augmentation is removed at a Blacksmith.',
    sourcesTitle: 'Sources, Provenance & Verifiability',
    srcOrigin: 'Canonical Source',
    srcChronicle: 'Chronicle',
    srcId: 'Canonical ID',
    srcVisual3d: 'Visual / 3D Asset Status',
    srcLimits: 'Limitations & Transparency',
    visual3dReady: 'Interactive GLB 3D model + local WebP texture loaded',
    visual3dFallback: 'Official 2D visual asset (no dedicated 3D mesh for this item)',
    visualPortrait: 'Official high-resolution Interlude C6 creature portrait',
    armorRigLabel: 'Race / Gender (3D Rig)',
    fallbackCaption: 'Original Interlude C6 icon · No dedicated 3D mesh',
  },
  ru: {
    back: '← Назад',
    close: 'Закрыть',
    expand: 'На весь экран',
    restore: 'Свернуть',
    copyId: 'Копировать ID',
    idCopied: 'ID скопирован!',
    loading: 'Загрузка инспекции Interlude C6…',
    errGeneric: 'Не удалось загрузить сущность.',
    tabs: {
      overview: 'Обзор',
      sa: 'Special Abilities',
      acquisition: 'Добыча',
      craft: 'Крафт и рецепты',
      enchant: 'Заточка',
      augmentation: 'Аугментация',
      bestiary: 'Статы и умения',
      comments: 'Комментарии',
      sources: 'Источники',
    },
    combatAttrs: 'Боевые характеристики',
    techSpecs: 'Технические данные',
    economyTitle: 'Экономика и кристаллизация',
    canonicalBase: 'Базовая цена',
    npcSellEst: 'Продажа NPC (50% C6)',
    crystallization: 'Кристаллизация',
    marketNote: 'Канонические данные Interlude C6; рыночные цены зависят от сервера.',
    slot: 'Слот',
    material: 'Материал',
    weight: 'Вес',
    expertise: 'Экспертиза',
    shots: 'Заряды C6',
    restrictions: 'Правила C6',
    planCraft: 'Craft Workshop',
    smartFarm: 'Smart Farm',
    openSet: 'Открыть сет',
    openMap: 'Открыть карту',
    openSimulator: 'Симулятор C6',
    openAugTool: 'Симулятор аугментации →',
    open3dEmbed: '3D Embed ↗',
    craftFlowTitle: 'Цепочка крафта и улучшений (C6)',
    recipesTitle: 'Проверенные рецепты',
    usedInTitle: 'Используется в крафте',
    dropsTitle: 'Дроп с монстров и боссов',
    spoilsTitle: 'Спойл с монстров',
    npcsTitle: 'Продаётся у NPC',
    tradesTitle: 'Обмены и Multisell',
    noDrops: 'Прямой дроп в базе Interlude C6 не зарегистрирован.',
    noSpoils: 'Прямой спойл в базе Interlude C6 не зарегистрирован.',
    enchantTitle: 'Симулятор заточки Interlude C6',
    enchantLevel: 'Уровень заточки',
    safeLimit: 'Безопасный порог',
    scrollNormal: 'Свиток заточки',
    scrollBlessed: 'Благословенный свиток',
    augTitle: 'Аугментация Interlude C6 (Life Stones)',
    augNpc: 'NPC: Любой кузнец (Blacksmith) в городе',
    augLifeStones: 'Life Stones: ур. 46–76 (Normal, Mid, High, Top)',
    augGemstone: 'Требуемый Gemstone',
    augNote: 'Аугментированное оружие нельзя передавать или продавать до снятия аугментации у кузнеца.',
    sourcesTitle: 'Источники и проверяемость',
    srcOrigin: 'Канонический источник',
    srcChronicle: 'Хроники',
    srcId: 'Канонический ID',
    srcVisual3d: 'Статус 3D / графики',
    srcLimits: 'Ограничения',
    visual3dReady: 'Интерактивная 3D-модель GLB + текстура WebP загружены',
    visual3dFallback: 'Официальная 2D-графика (отдельной 3D-модели нет)',
    visualPortrait: 'Официальный портрет существа Interlude C6',
    armorRigLabel: 'Раса / Пол (3D Rig)',
    fallbackCaption: 'Оригинальная иконка Interlude C6 · Без 3D-модели',
  },
  es: {
    back: '← Volver',
    close: 'Cerrar',
    expand: 'Expandir',
    restore: 'Restaurar',
    copyId: 'Copiar ID',
    idCopied: '¡ID copiado!',
    loading: 'Cargando inspección interactiva Interlude C6…',
    errGeneric: 'No se pudo cargar la entidad.',
    tabs: {
      overview: 'Resumen',
      sa: 'Special Abilities',
      acquisition: 'Obtención',
      craft: 'Craft y Recipes',
      enchant: 'Enchant',
      augmentation: 'Augmentation',
      bestiary: 'Atributos y Skills',
      comments: 'Comentarios',
      sources: 'Fuentes',
    },
    combatAttrs: 'Atributos de Combate',
    techSpecs: 'Especificaciones Técnicas',
    economyTitle: 'Economía y Cristalización',
    canonicalBase: 'Precio Base (Canónico)',
    npcSellEst: 'Venta a NPC (50% C6)',
    crystallization: 'Cristalización',
    marketNote: 'Valores canónicos del cliente Interlude C6; el mercado varía según el servidor.',
    slot: 'Slot',
    material: 'Material',
    weight: 'Peso',
    expertise: 'Expertise',
    shots: 'Shots C6',
    restrictions: 'Reglas C6',
    planCraft: 'Craft Workshop',
    smartFarm: 'Smart Farm',
    openSet: 'Ver Armor Set',
    openMap: 'Abrir Mapa',
    openSimulator: 'Simulador C6',
    openAugTool: 'Simular Augmentation →',
    open3dEmbed: 'Embed 3D ↗',
    craftFlowTitle: 'Flujo de Fabricación y Mejora (C6)',
    recipesTitle: 'Recipes Verificados',
    usedInTitle: 'Usado para Fabricar',
    dropsTitle: 'Drop por Monstruos y Bosses',
    spoilsTitle: 'Spoil por Monstruos',
    npcsTitle: 'Vendido por NPCs',
    tradesTitle: 'Intercambios y Multisell',
    noDrops: 'Sin drop directo registrado en Interlude C6.',
    noSpoils: 'Sin spoil directo registrado en Interlude C6.',
    enchantTitle: 'Simulador de Enchant Interlude C6',
    enchantLevel: 'Nivel de Enchant',
    safeLimit: 'Límite Seguro',
    scrollNormal: 'Scroll of Enchant',
    scrollBlessed: 'Blessed Scroll',
    augTitle: 'Augmentation Interlude C6 (Life Stones)',
    augNpc: 'NPC: Cualquier Blacksmith en ciudades principales',
    augLifeStones: 'Life Stones compatibles: Nv. 46–76 (Normal, Mid, High, Top)',
    augGemstone: 'Gemstone requerida',
    augNote: 'Las armas aumentadas no pueden comerciarse ni soltarse hasta retirar el augmentation en el Blacksmith.',
    sourcesTitle: 'Fuentes, Procedencia y Verificabilidad',
    srcOrigin: 'Fuente Canónica',
    srcChronicle: 'Crónica',
    srcId: 'ID Canónico',
    srcVisual3d: 'Estado Visual / 3D',
    srcLimits: 'Limitaciones',
    visual3dReady: 'Modelo 3D interactivo GLB + textura WebP cargados',
    visual3dFallback: 'Gráfico 2D oficial (sin malla 3D dedicada)',
    visualPortrait: 'Retrato oficial Interlude C6 de alta resolución',
    armorRigLabel: 'Raza / Género (Rig 3D)',
    fallbackCaption: 'Icono original Interlude C6 · Sin modelo 3D dedicado',
  },
}

function fmtChance(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '—'
  if (pct >= 10) return `${pct.toFixed(1)}%`
  if (pct >= 1) return `${pct.toFixed(2)}%`
  return `${pct.toFixed(4)}%`
}

const resolvePortraitSrc = (file?: string | null): string | null => {
  if (!file) return null
  if (file.startsWith('/') || file.startsWith('http://') || file.startsWith('https://')) return file
  return `/assets/monsters/${file}`
}

export function EntityDetailModal({
  stack,
  onPush,
  onPop,
  onJumpTo,
  onClose,
  onNavigate,
  onLogBossKill,
  bossLoggedAt,
}: EntityDetailModalProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const lang = resolveShortLang(locale)
  const copy = EV_COPY[lang]

  const current = stack[stack.length - 1]
  const [data, setData] = useState<EncyclopediaEntityDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ViewerTab>('overview')
  const [expanded, setExpanded] = useState(false)
  const [enchantLv, setEnchantLv] = useState(0)
  const [armorRaceRig, setArmorRaceRig] = useState('MFighter')
  const [model3dStatus, setModel3dStatus] = useState<Viewer3dStatus>('loading')
  const [model3dMeta, setModel3dMeta] = useState<{ meshes: number; triangles: number; kind?: string } | null>(null)
  const [mapPoint, setMapPoint] = useState<{ title: string; subtitle: string; entitySlug: string } | null>(null)
  const [dropMapTarget, setDropMapTarget] = useState<DropLocationTarget | null>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)
  const bodyScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null
    return () => {
      prevFocusRef.current?.focus?.()
    }
  }, [])

  useEffect(() => {
    if (!current) return
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    setActiveTab('overview')
    setEnchantLv(0)
    setModel3dStatus('loading')
    setModel3dMeta(null)
    if (bodyScrollRef.current) bodyScrollRef.current.scrollTop = 0

    fetch(`/api/v1/interlude/encyclopedia/entity/${current.kind}/${encodeURIComponent(String(current.id))}`, {
      signal: ctrl.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          const j = await r.json().catch(() => null)
          throw new Error(j?.error || `Entidade não encontrada (${r.status}).`)
        }
        return (await r.json()) as EncyclopediaEntityDetail
      })
      .then((payload) => {
        if (!ctrl.signal.aborted) {
          setData(payload)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setError(err instanceof Error ? err.message : copy.errGeneric)
          setData(null)
          setLoading(false)
        }
      })
    return () => ctrl.abort()
  }, [current?.kind, current?.id])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !mapPoint) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, mapPoint])

  const theme = useMemo(() => {
    if (!data) return null
    return data.kind === 'item' ? resolveItemEntityTheme(data.item) : resolveNpcEntityTheme(data.npc)
  }, [data])

  const gradeSpec = useMemo(() => {
    if (!data || data.kind !== 'item') return null
    return resolveGradeAccent(data.item.grade)
  }, [data])

  const availableTabs = useMemo<ViewerTab[]>(() => {
    if (!data) return ['overview']
    if (data.kind === 'item') {
      const tabs: ViewerTab[] = ['overview']
      if (data.weaponSa) tabs.push('sa')
      if (
        data.droppedBy.length > 0 ||
        data.spoiledBy.length > 0 ||
        data.soldByNpcs.length > 0 ||
        data.exchangedInTrades.length > 0
      ) {
        tabs.push('acquisition')
      }
      if (data.recipes.length > 0 || data.usedInRecipes.length > 0) tabs.push('craft')
      const g = String(data.item.grade || 'NG').toUpperCase()
      const isEnchantable = (data.item.type === 'weapon' || data.item.type === 'armor') && ['D', 'C', 'B', 'A', 'S'].includes(g)
      if (isEnchantable) tabs.push('enchant')
      if (data.item.type === 'weapon' && ['C', 'B', 'A', 'S'].includes(g)) tabs.push('augmentation')
      tabs.push('comments', 'sources')
      return tabs
    }
    const tabs: ViewerTab[] = ['overview', 'bestiary']
    if (
      data.wholeEquipment.length > 0 ||
      data.materialsAndRecipes.length > 0 ||
      data.otherDrops.length > 0 ||
      data.spoils.length > 0 ||
      data.buylistItems.length > 0 ||
      data.trades.length > 0
    ) {
      tabs.push('acquisition')
    }
    tabs.push('comments', 'sources')
    return tabs
  }, [data])

  if (!current) return null

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(String(current.id))
      pushToast(`${copy.idCopied} (#${current.id})`, { tone: 'success' })
    } catch {
      pushToast(`ID #${current.id}`, { tone: 'info' })
    }
  }

  const handleBreadcrumbClick = (idx: number) => {
    if (idx === stack.length - 1) return
    if (onJumpTo) {
      onJumpTo(idx)
    } else {
      const pops = stack.length - 1 - idx
      for (let i = 0; i < pops; i += 1) onPop()
    }
  }

  const renderItemBody = (res: EntityItemDetailResponse) => {
    const it = res.item
    const isEquip = it.type === 'weapon' || it.type === 'armor'
    const isWeapon = it.type === 'weapon'
    const isArmor = it.type === 'armor'
    const canTry3d = isWeapon || isArmor
    const gradeCode = String(it.grade || 'NG').toUpperCase()
    const crystalMeta = GRADE_CRYSTAL_ITEM_ID[gradeCode] ?? null
    const enchantPreview = computeEnchantPreviewC6(it, enchantLv)
    const augReq = AUGMENTATION_C6_BY_GRADE[gradeCode] ?? null
    const npcSell = Number(it.price) > 0 ? Math.floor(Number(it.price) / 2) : 0
    const iconAnimClass =
      theme?.preset === 'legendary'
        ? 'is-legendary'
        : theme?.preset === 'soul-red'
          ? 'is-sc-red'
          : theme?.preset === 'soul-green'
            ? 'is-sc-green'
            : theme?.preset === 'soul-blue'
              ? 'is-sc-blue'
              : theme?.preset === 'scroll'
                ? 'is-recipe'
                : 'is-grade'

    const iconFallbackStage = (
      <div className="kaos-ev2-2d-stage" data-testid="ev2-2d-fallback-stage">
        <span className={`kaos-anim-icon ${iconAnimClass} is-hero-icon`}>
          <ItemIcon
            entityKind={isArmor ? 'armor-piece' : 'item'}
            canonicalId={it.id}
            iconKey={it.icon_name || undefined}
            name={it.name}
            size={84}
          />
        </span>
        <strong>{it.name}</strong>
        <span>{copy.fallbackCaption}</span>
      </div>
    )

    return (
      <div className="kaos-ev2-body" ref={bodyScrollRef}>
        {/* PREMIUM SPLIT HERO */}
        <section
          className={`kaos-ev2-hero ${theme?.className ?? ''}`}
          style={{ ['--ev2-grade-hex' as string]: gradeSpec?.hex ?? '#d4a85a' }}
          data-testid="ev2-item-hero"
        >
          {theme?.bgImage && (
            <img src={theme.bgImage} alt="" aria-hidden="true" className="kaos-ev2-hero-bg" />
          )}
          <div className="kaos-ev2-hero-scrim" aria-hidden="true" />

          {/* LEFT: Editorial Title + Primary/Secondary Combat Stats + Technical Specs + Actions */}
          <div className="kaos-ev2-hero-left">
            <div className="kaos-ev2-identity">
              <div className={`kaos-ev2-main-icon kaos-anim-icon ${iconAnimClass}`}>
                <ItemIcon
                  entityKind={isArmor ? 'armor-piece' : 'item'}
                  canonicalId={it.id}
                  iconKey={it.icon_name || undefined}
                  name={it.name}
                  size={76}
                />
              </div>
              <div className="kaos-ev2-title-col">
                <div className="kaos-ev2-badges">
                  {isEquip && <GradeBadge grade={it.grade} />}
                  <span className="mini-tag gold">{theme?.label[lang] ?? it.type}</span>
                  {(it.weapon_type || it.armor_type || it.etc_item_type) && (
                    <span className="mini-tag">{it.weapon_type || it.armor_type || it.etc_item_type}</span>
                  )}
                  <button type="button" className="kaos-ev2-id-btn" onClick={handleCopyId} title={copy.copyId}>
                    ID #{it.id} ⧉
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h2 className="kaos-ev2-title" style={{ margin: 0 }}>{it.name}</h2>
                  <button
                    type="button"
                    className="kaos-tool-pill is-map"
                    data-testid="entity-detail-map-btn"
                    title="Ver drops, chances (melhor para pior) e localização no mapa 2D"
                    onClick={() =>
                      setDropMapTarget({
                        itemId: it.id,
                        itemName: it.name,
                        iconName: it.icon_name,
                        grade: it.grade,
                      })
                    }
                    style={{
                      border: '1px solid rgba(244, 201, 93, 0.55)',
                      background: 'linear-gradient(135deg, rgba(244, 201, 93, 0.2), rgba(217, 119, 6, 0.14))',
                      color: '#fde68a',
                      cursor: 'pointer',
                      padding: '5px 11px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
                      <circle cx="12" cy="11" r="2.2" />
                    </svg>
                    <span>
                      Mapa
                      {(res.droppedBy?.length || 0) + (res.spoiledBy?.length || 0) > 0
                        ? ` (${(res.droppedBy?.length || 0) + (res.spoiledBy?.length || 0)})`
                        : ''}
                    </span>
                  </button>
                </div>
                {res.recipes.length > 0 && (
                  <div className="kaos-ev2-recipe-strip">
                    <ItemRecipeIcons itemId={it.id} iconSize={26} />
                    <span>
                      {res.recipes.map((r) => `${r.success_rate}% (Lv.${r.craft_level})`).join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Hierarchical Combat Attributes (Primary Hero Callouts + Secondary Strip) */}
            {(Number(it.p_atk) > 0 || Number(it.m_atk) > 0 || Number(it.p_def) > 0 || Number(it.m_def) > 0 || Number(it.s_def) > 0) && (
              <div className="kaos-ev2-combat-block">
                <span className="kaos-ev2-subhead">{copy.combatAttrs}</span>
                <div className="kaos-ev2-primary-stats">
                  {Number(it.p_atk) > 0 && (
                    <div className="kaos-ev2-stat-hero is-patk">
                      <span>P.ATK</span>
                      <strong>{enchantLv > 0 ? enchantPreview.pAtk : it.p_atk}</strong>
                      {enchantLv > 0 && <em className="kaos-ev2-delta">+{enchantPreview.pAtkDelta} (+{enchantLv})</em>}
                    </div>
                  )}
                  {Number(it.m_atk) > 0 && (
                    <div className="kaos-ev2-stat-hero is-matk">
                      <span>M.ATK</span>
                      <strong>{enchantLv > 0 ? enchantPreview.mAtk : it.m_atk}</strong>
                      {enchantLv > 0 && <em className="kaos-ev2-delta">+{enchantPreview.mAtkDelta} (+{enchantLv})</em>}
                    </div>
                  )}
                  {Number(it.p_def) > 0 && (
                    <div className="kaos-ev2-stat-hero is-pdef">
                      <span>P.DEF</span>
                      <strong>{enchantLv > 0 ? enchantPreview.pDef : it.p_def}</strong>
                      {enchantLv > 0 && <em className="kaos-ev2-delta">+{enchantPreview.pDefDelta} (+{enchantLv})</em>}
                    </div>
                  )}
                  {Number(it.m_def) > 0 && (
                    <div className="kaos-ev2-stat-hero is-mdef">
                      <span>M.DEF</span>
                      <strong>{enchantLv > 0 ? enchantPreview.mDef : it.m_def}</strong>
                      {enchantLv > 0 && <em className="kaos-ev2-delta">+{enchantPreview.mDefDelta} (+{enchantLv})</em>}
                    </div>
                  )}
                  {Number(it.s_def) > 0 && (
                    <div className="kaos-ev2-stat-hero">
                      <span>SHIELD DEF</span>
                      <strong>{it.s_def}</strong>
                    </div>
                  )}
                </div>
                {(Number(it.r_crit) > 0 || Number(it.p_atk_spd) > 0 || it.shotsHint) && (
                  <div className="kaos-ev2-secondary-stats">
                    {Number(it.r_crit) > 0 && <span>Critical: <strong>{it.r_crit}</strong></span>}
                    {Number(it.p_atk_spd) > 0 && <span>Atk. Speed: <strong>{it.p_atk_spd}</strong></span>}
                    {it.shotsHint && (
                      <span className="kaos-anim-icon is-shot" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <img src="/assets/items/etc_spirit_bullet_gold_i00.png" alt="" width={18} height={18} />
                        <strong>{it.shotsHint}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Technical Specs + Contextual Actions */}
            <dl className="kaos-ev2-tech-grid">
              {it.bodypart && (
                <div>
                  <dt>{copy.slot}</dt>
                  <dd title={`Internal: ${it.bodypart}`}>{formatSlotLabel(it.bodypart, lang)}</dd>
                </div>
              )}
              {it.material && (
                <div>
                  <dt>{copy.material}</dt>
                  <dd>{formatMaterialLabel(it.material, lang)}</dd>
                </div>
              )}
              <div><dt>{copy.weight}</dt><dd>{Number(it.weight ?? 0).toLocaleString('pt-BR')}</dd></div>
              {isEquip && gradeSpec && (
                <div><dt>{copy.expertise}</dt><dd>{gradeSpec.grade}-Grade (Lv.{gradeSpec.expertiseLevel}+)</dd></div>
              )}
            </dl>

            <div className="kaos-ev2-actions-bar">
              {res.recipes.length > 0 && (
                <button
                  type="button"
                  className="pill is-active"
                  onClick={() => {
                    onClose()
                    onNavigate(`/workshop/${res.recipes[0].recipe_item_id}`)
                  }}
                >
                  ⚒ {copy.planCraft}
                </button>
              )}
              {(res.droppedBy.length > 0 || res.spoiledBy.length > 0) && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    onClose()
                    onNavigate('/farm')
                  }}
                >
                  ⚔ {copy.smartFarm}
                </button>
              )}
              {res.armorSet && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    onClose()
                    onNavigate(buildRoute('sets', res.armorSet!.slug))
                  }}
                >
                  🛡 {copy.openSet}: {res.armorSet.nameEn}
                </button>
              )}
              {isEquip && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    onClose()
                    onNavigate('/simulator')
                  }}
                >
                  ⚙ {copy.openSimulator}
                </button>
              )}
              <PlayerPlanActionButton
                compact
                className="pill"
                label="+ Inventário"
                action={{
                  kind: 'inventory',
                  itemName: it.name,
                  itemId: it.id,
                  icon: it.icon_file || '',
                  quantity: 1,
                }}
              />
              {res.recipes.length > 0 && (
                <PlayerPlanActionButton
                  compact
                  className="pill"
                  label="+ Plano Craft"
                  action={{
                    kind: 'craft',
                    recipeKey: String(res.recipes[0].recipe_item_id),
                    targetName: it.name,
                    grade: it.grade || 'NG',
                    quantity: 1,
                    successRatePct: res.recipes[0].success_rate ?? 100,
                  }}
                />
              )}
              <PlayerPlanActionButton
                compact
                className="pill"
                label="★ Favoritar"
                action={{
                  kind: 'favorite',
                  entityType: 'item',
                  entityId: String(it.id),
                  label: it.name,
                }}
              />
              {model3dStatus === 'ready' && (
                <a
                  className="pill"
                  href={`/embed/model/${it.id}?theme=dark&lang=${encodeURIComponent(locale)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.open3dEmbed}
                </a>
              )}
            </div>
          </div>

          {/* RIGHT: Interactive 3D Showcase (or graceful 2D fallback) + Economy Card */}
          <div className="kaos-ev2-hero-right">
            <div className="kaos-ev2-showcase-box">
              {canTry3d ? (
                <>
                  <Suspense fallback={<div className="kaos-ev2-2d-stage"><p>{copy.loading}</p></div>}>
                    <L2ModelViewer3D
                      mode="item"
                      itemId={it.id}
                      raceKey={armorRaceRig}
                      title={it.name}
                      height={275}
                      compact
                      fallback={iconFallbackStage}
                      onStatusChange={(st, meta) => {
                        setModel3dStatus(st)
                        if (meta) setModel3dMeta(meta)
                      }}
                    />
                  </Suspense>
                  {isArmor && model3dStatus === 'ready' && (
                    <div className="kaos-ev2-rig-bar">
                      <label htmlFor="ev2-armor-rig">{copy.armorRigLabel}</label>
                      <select
                        id="ev2-armor-rig"
                        value={armorRaceRig}
                        onChange={(e) => setArmorRaceRig(e.target.value)}
                      >
                        {L2_CHARACTER_RIGS.map((r) => (
                          <option key={r.key} value={r.key}>{r.label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                iconFallbackStage
              )}
            </div>

            {/* Dedicated Illustrated Economy & Crystallization Card */}
            {(Number(it.price) > 0 || Number(it.crystal_count) > 0) && (
              <div className="kaos-ev2-economy-card" data-testid="ev2-economy-panel">
                <span className="kaos-ev2-subhead">{copy.economyTitle}</span>
                <div className="kaos-ev2-economy-grid">
                  {Number(it.price) > 0 && (
                    <div className="kaos-ev2-econ-item">
                      <span className="kaos-anim-icon is-adena">
                        <img src="/assets/items/etc_adena_i00.png" alt="Adena" width={22} height={22} />
                      </span>
                      <div>
                        <small>{copy.canonicalBase}</small>
                        <strong>{Number(it.price).toLocaleString('pt-BR')} Adena</strong>
                      </div>
                    </div>
                  )}
                  {npcSell > 0 && (
                    <div className="kaos-ev2-econ-item">
                      <span className="kaos-anim-icon is-adena">
                        <img src="/assets/items/etc_adena_i00.png" alt="Adena" width={22} height={22} />
                      </span>
                      <div>
                        <small>{copy.npcSellEst}</small>
                        <strong>{npcSell.toLocaleString('pt-BR')} Adena</strong>
                      </div>
                    </div>
                  )}
                  {Number(it.crystal_count) > 0 && (
                    <div className="kaos-ev2-econ-item">
                      <span className="kaos-anim-icon is-grade">
                        {crystalMeta ? (
                          <img src={`/api/assets/icon/${crystalMeta.icon}`} alt={crystalMeta.name} width={22} height={22} />
                        ) : (
                          <GradeBadge grade={it.grade} compact />
                        )}
                      </span>
                      <div>
                        <small>{copy.crystallization}</small>
                        <CrystallizationCell itemId={it.id} crystalCount={it.crystal_count} grade={it.grade} />
                      </div>
                    </div>
                  )}
                </div>
                <p className="kaos-ev2-econ-note">{copy.marketNote}</p>
              </div>
            )}
          </div>
        </section>

        {/* INTELLIGENT CONTEXTUAL NAVIGATION BAR (ONLY APPLICABLE TABS) */}
        <nav className="kaos-ev2-tabs" aria-label={it.name} data-testid="ev2-context-tabs">
          {availableTabs.map((tid) => (
            <button
              key={tid}
              type="button"
              className={`kaos-ev2-tab ${activeTab === tid ? 'is-active' : ''}`}
              aria-pressed={activeTab === tid}
              data-testid={`ev2-tab-${tid}`}
              onClick={() => setActiveTab(tid)}
            >
              {copy.tabs[tid]}
              {tid === 'acquisition' && ` (${res.droppedBy.length + res.spoiledBy.length + res.soldByNpcs.length + res.exchangedInTrades.length})`}
              {tid === 'craft' && ` (${res.recipes.length + res.usedInRecipes.length})`}
            </button>
          ))}
        </nav>

        {/* TAB CONTENT */}
        <div className="kaos-ev2-tab-content">
          {activeTab === 'overview' && (
            <div className="kaos-ev2-section-stack">
              {/* Illustrated Craft / Upgrade Pipeline */}
              {(res.recipes.length > 0 || res.weaponSa || isEquip) && (
                <section className="kaos-ev2-panel">
                  <h4>{copy.craftFlowTitle}</h4>
                  <div className="kaos-ev2-flow-strip">
                    {res.recipes.length > 0 && (
                      <button type="button" className="kaos-ev2-flow-step" onClick={() => setActiveTab('craft')}>
                        <img
                          src={
                            res.recipes[0].recipe_item_id
                              ? `/api/assets/icon/etc_recipe_${gradeCode === 'S' ? 'black' : gradeCode === 'A' ? 'violet' : gradeCode === 'B' ? 'red' : gradeCode === 'C' ? 'yellow' : 'blue'}_i00.png`
                              : '/api/assets/icon/etc_recipe_black_i00.png'
                          }
                          alt=""
                          width={28}
                          height={28}
                        />
                        <strong>Recipe ({res.recipes[0].success_rate}%)</strong>
                        <small>{res.recipes[0].ingredients.length} mat.</small>
                      </button>
                    )}
                    <div className="kaos-ev2-flow-step is-current">
                      <ItemIcon entityKind="item" canonicalId={it.id} iconKey={it.icon_name || undefined} name={it.name} size={32} decorative />
                      <strong>{it.name}</strong>
                      <small>{gradeCode}-Grade</small>
                    </div>
                    {res.weaponSa && (
                      <button type="button" className="kaos-ev2-flow-step" onClick={() => setActiveTab('sa')}>
                        <img src="/api/assets/icon/etc_crystal_red_i00.png" alt="" width={28} height={28} />
                        <strong>Special Ability</strong>
                        <small>{res.weaponSa.specialAbilities?.length ?? 3} opções</small>
                      </button>
                    )}
                    {availableTabs.includes('enchant') && (
                      <button type="button" className="kaos-ev2-flow-step" onClick={() => setActiveTab('enchant')}>
                        <img src={`/api/assets/icon/${enchantPreview.scrollIcon}`} alt="" width={28} height={28} />
                        <strong>Enchant</strong>
                        <small>Safe +{enchantPreview.safeLimit}</small>
                      </button>
                    )}
                    {availableTabs.includes('augmentation') && (
                      <button type="button" className="kaos-ev2-flow-step" onClick={() => setActiveTab('augmentation')}>
                        <img src="/api/assets/icon/etc_mineral_unique_i03.png" alt="" width={28} height={28} />
                        <strong>Augmentation</strong>
                        <small>Life Stone C6</small>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Quick Summary of Special Abilities right on Overview when available */}
              {res.weaponSa && (
                <section className="kaos-ev2-panel">
                  <h4>Special Abilities &amp; Soul Crystals (Interlude C6)</h4>
                  <ItemRelationshipEngine
                    weapon={res.weaponSa}
                    onNavigate={(to) => {
                      onClose()
                      onNavigate(to)
                    }}
                  />
                </section>
              )}

              {/* Quick Preview of Acquisition / Recipes on Overview */}
              {(res.droppedBy.length > 0 || res.spoiledBy.length > 0) && (
                <div className="kaos-enc-two-col">
                  <section className="kaos-ev2-panel">
                    <h4>{copy.dropsTitle} ({res.droppedBy.length})</h4>
                    {res.droppedBy.length === 0 ? (
                      <p className="kaos-enc-muted">{copy.noDrops}</p>
                    ) : (
                      <div className="kaos-enc-rel-table">
                        {res.droppedBy.slice(0, 8).map((d) => (
                          <button
                            key={`ov-drop-${d.npc_id}-${d.chance_pct}`}
                            type="button"
                            className="kaos-enc-rel-row"
                            onClick={() => onPush({ kind: 'npc', id: d.npc_id, label: d.npc_name })}
                          >
                            <span>
                              <strong>{d.npc_name}</strong>
                              <small>Lv.{d.level ?? '?'}{d.is_raid_boss ? (d.npc_type === 'GrandBoss' ? ' · Grand Boss' : ' · Raid Boss') : ''}</small>
                            </span>
                            <span className="kaos-enc-rel-val">
                              {d.min_count === d.max_count ? `${d.min_count}×` : `${d.min_count}–${d.max_count}×`} · {fmtChance(d.chance_pct)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                  <section className="kaos-ev2-panel">
                    <h4>{copy.spoilsTitle} ({res.spoiledBy.length})</h4>
                    {res.spoiledBy.length === 0 ? (
                      <p className="kaos-enc-muted">{copy.noSpoils}</p>
                    ) : (
                      <div className="kaos-enc-rel-table">
                        {res.spoiledBy.slice(0, 8).map((s) => (
                          <button
                            key={`ov-spoil-${s.npc_id}-${s.chance_pct}`}
                            type="button"
                            className="kaos-enc-rel-row"
                            onClick={() => onPush({ kind: 'npc', id: s.npc_id, label: s.npc_name })}
                          >
                            <span>
                              <strong>{s.npc_name}</strong>
                              <small>Lv.{s.level ?? '?'}</small>
                            </span>
                            <span className="kaos-enc-rel-val is-spoil">
                              {s.min_count === s.max_count ? `${s.min_count}×` : `${s.min_count}–${s.max_count}×`} · {fmtChance(s.chance_pct)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          )}

          {activeTab === 'sa' && res.weaponSa && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-sa">
              <h4>Special Abilities &amp; Soul Crystals — {it.name}</h4>
              <ItemRelationshipEngine
                weapon={res.weaponSa}
                onNavigate={(to) => {
                  onClose()
                  onNavigate(to)
                }}
              />
            </section>
          )}

          {activeTab === 'acquisition' && (
            <div className="kaos-ev2-section-stack" data-testid="ev2-panel-acquisition">
              <div className="kaos-enc-two-col">
                <section className="kaos-ev2-panel">
                  <h4>{copy.dropsTitle} ({res.droppedBy.length})</h4>
                  {res.droppedBy.length === 0 ? (
                    <p className="kaos-enc-muted">{copy.noDrops}</p>
                  ) : (
                    <div className="kaos-enc-rel-table">
                      {res.droppedBy.slice(0, 30).map((d) => (
                        <button
                          key={`drop-${d.npc_id}-${d.chance_pct}`}
                          type="button"
                          className="kaos-enc-rel-row"
                          onClick={() => onPush({ kind: 'npc', id: d.npc_id, label: d.npc_name })}
                        >
                          <span>
                            <strong>{d.npc_name}</strong>
                            <small>Lv.{d.level ?? '?'}{d.is_raid_boss ? (d.npc_type === 'GrandBoss' ? ' · Grand Boss' : ' · Raid Boss') : ''}</small>
                          </span>
                          <span className="kaos-enc-rel-val">
                            {d.min_count === d.max_count ? `${d.min_count}×` : `${d.min_count}–${d.max_count}×`} · {fmtChance(d.chance_pct)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
                <section className="kaos-ev2-panel">
                  <h4>{copy.spoilsTitle} ({res.spoiledBy.length})</h4>
                  {res.spoiledBy.length === 0 ? (
                    <p className="kaos-enc-muted">{copy.noSpoils}</p>
                  ) : (
                    <div className="kaos-enc-rel-table">
                      {res.spoiledBy.slice(0, 30).map((s) => (
                        <button
                          key={`spoil-${s.npc_id}-${s.chance_pct}`}
                          type="button"
                          className="kaos-enc-rel-row"
                          onClick={() => onPush({ kind: 'npc', id: s.npc_id, label: s.npc_name })}
                        >
                          <span>
                            <strong>{s.npc_name}</strong>
                            <small>Lv.{s.level ?? '?'}</small>
                          </span>
                          <span className="kaos-enc-rel-val is-spoil">
                            {s.min_count === s.max_count ? `${s.min_count}×` : `${s.min_count}–${s.max_count}×`} · {fmtChance(s.chance_pct)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
              {(res.soldByNpcs.length > 0 || res.exchangedInTrades.length > 0) && (
                <div className="kaos-enc-two-col">
                  {res.soldByNpcs.length > 0 && (
                    <section className="kaos-ev2-panel">
                      <h4>{copy.npcsTitle} ({res.soldByNpcs.length})</h4>
                      <div className="kaos-enc-ing-chips">
                        {res.soldByNpcs.map((n) => (
                          <button
                            key={`npc-${n.npc_id}`}
                            type="button"
                            className="kaos-enc-entity-chip"
                            onClick={() => onPush({ kind: 'npc', id: n.npc_id, label: n.name })}
                          >
                            <span>{n.name}</span>
                            {n.title && <small>({n.title})</small>}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {res.exchangedInTrades.length > 0 && (
                    <section className="kaos-ev2-panel">
                      <h4>{copy.tradesTitle} ({res.exchangedInTrades.length})</h4>
                      <div className="kaos-enc-rel-table">
                        {res.exchangedInTrades.slice(0, 12).map((tr) => (
                          <div key={tr.id} className="kaos-enc-rel-row is-static">
                            <span>
                              <strong>{tr.product.name}</strong>
                              <small>{tr.multisellLabel} · {tr.location}</small>
                            </span>
                            <span className="kaos-enc-rel-val">
                              {tr.ingredients.map((g) => `${g.count}× ${g.name}`).join(' + ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'craft' && (
            <div className="kaos-ev2-section-stack" data-testid="ev2-panel-craft">
              {res.recipes.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>{copy.recipesTitle} ({res.recipes.length})</h4>
                  <div className="kaos-ev2-recipes-stack">
                    {res.recipes.map((rec) => (
                      <div key={rec.id} className="kaos-ev2-recipe-box">
                        <div className="kaos-ev2-recipe-head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <ItemIcon entityKind="item" canonicalId={rec.recipe_item_id} name={rec.recipe_item_name} size={36} decorative />
                            <div>
                              <strong>{rec.recipe_item_name}</strong>
                              <div className="window-note" style={{ fontSize: '0.75rem' }}>
                                {rec.success_rate}% · Craft Lv.{rec.craft_level} · {rec.ingredients.length} materiais
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="pill is-active"
                              onClick={() => {
                                onClose()
                                onNavigate(`/workshop/${rec.recipe_item_id}`)
                              }}
                            >
                              {copy.planCraft}
                            </button>
                            <button
                              type="button"
                              className="pill"
                              onClick={() => onPush({ kind: 'item', id: rec.recipe_item_id, label: rec.recipe_item_name })}
                            >
                              Recipe #{rec.recipe_item_id}
                            </button>
                          </div>
                        </div>
                        <div className="kaos-ev2-mat-grid">
                          {rec.ingredients.map((ing) => (
                            <button
                              key={`${rec.id}-${ing.itemId}`}
                              type="button"
                              className="kaos-ev2-mat-card"
                              onClick={() => onPush({ kind: 'item', id: ing.itemId, label: ing.name })}
                            >
                              <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconName || undefined} name={ing.name} size={40} decorative />
                              <span className="kaos-ev2-mat-copy">
                                <strong>{ing.name}</strong>
                                <small>×{ing.count.toLocaleString('pt-BR')}</small>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {res.usedInRecipes.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>{copy.usedInTitle} ({res.usedInRecipes.length})</h4>
                  <div className="kaos-enc-ing-chips">
                    {res.usedInRecipes.map((ur) => (
                      <button
                        key={`used-${ur.id}`}
                        type="button"
                        className="kaos-enc-entity-chip"
                        onClick={() => onPush({ kind: 'item', id: ur.productItemId, label: ur.productName })}
                      >
                        <span>{ur.productName}</span>
                        <strong>×{ur.quantity} ({ur.successRate}%)</strong>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'enchant' && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-enchant">
              <div className="kaos-ev2-enchant-head">
                <div>
                  <h4>{copy.enchantTitle} — {it.name} (+{enchantLv})</h4>
                  <p className="window-note" style={{ margin: '4px 0 0' }}>{enchantPreview.retailNote[lang]}</p>
                </div>
                <span className="mini-tag gold">{copy.safeLimit}: +{enchantPreview.safeLimit}</span>
              </div>

              <div className="kaos-ev2-enchant-controls">
                <label htmlFor="ev2-enchant-slider">
                  {copy.enchantLevel}: <strong>+{enchantLv}</strong>
                </label>
                <input
                  id="ev2-enchant-slider"
                  type="range"
                  min={0}
                  max={16}
                  value={enchantLv}
                  onChange={(e) => setEnchantLv(Number(e.target.value) || 0)}
                />
                <div className="filter-pills">
                  {[0, 3, 4, 6, 7, 10, 12, 16].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`pill ${enchantLv === preset ? 'is-active' : ''}`}
                      onClick={() => setEnchantLv(preset)}
                    >
                      +{preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="kaos-ev2-enchant-scrolls">
                {enchantPreview.scrollItemId && (
                  <button
                    type="button"
                    className="kaos-ev2-mat-card"
                    onClick={() => onPush({ kind: 'item', id: enchantPreview.scrollItemId!, label: `${copy.scrollNormal} (${gradeCode})` })}
                  >
                    <ItemIcon entityKind="item" canonicalId={enchantPreview.scrollItemId} iconKey={enchantPreview.scrollIcon} name={copy.scrollNormal} size={40} decorative />
                    <span className="kaos-ev2-mat-copy">
                      <strong>{copy.scrollNormal} ({gradeCode}-Grade)</strong>
                      <small>ID #{enchantPreview.scrollItemId}</small>
                    </span>
                  </button>
                )}
                {enchantPreview.blessedScrollItemId && (
                  <button
                    type="button"
                    className="kaos-ev2-mat-card"
                    onClick={() => onPush({ kind: 'item', id: enchantPreview.blessedScrollItemId!, label: `${copy.scrollBlessed} (${gradeCode})` })}
                  >
                    <ItemIcon entityKind="item" canonicalId={enchantPreview.blessedScrollItemId} iconKey={enchantPreview.blessedIcon} name={copy.scrollBlessed} size={40} decorative />
                    <span className="kaos-ev2-mat-copy">
                      <strong>{copy.scrollBlessed} ({gradeCode}-Grade)</strong>
                      <small>ID #{enchantPreview.blessedScrollItemId}</small>
                    </span>
                  </button>
                )}
              </div>
            </section>
          )}

          {activeTab === 'augmentation' && augReq && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-augmentation">
              <h4>{copy.augTitle} — {it.name}</h4>
              <p className="window-note">{copy.augLifeStones}</p>
              <div className="kaos-ev2-enchant-scrolls" style={{ marginBlock: 12 }}>
                <button
                  type="button"
                  className="kaos-ev2-mat-card"
                  onClick={() => onPush({ kind: 'item', id: augReq.gemstoneItemId, label: augReq.gemstoneName })}
                >
                  <ItemIcon entityKind="item" canonicalId={augReq.gemstoneItemId} iconKey={augReq.gemstoneIcon} name={augReq.gemstoneName} size={40} decorative />
                  <span className="kaos-ev2-mat-copy">
                    <strong>{copy.augGemstone}: {augReq.gemstoneName}</strong>
                    <small>×{augReq.gemstoneCount} · {gradeCode}-Grade</small>
                  </span>
                </button>
                <div className="kaos-ev2-mat-card is-static">
                  <img src="/api/assets/icon/etc_mineral_unique_i03.png" alt="Life Stone" width={40} height={40} style={{ borderRadius: 6 }} />
                  <span className="kaos-ev2-mat-copy">
                    <strong>{copy.augNpc}</strong>
                    <small>Interlude C6 Retail</small>
                  </span>
                </div>
              </div>
              <p className="window-note">{copy.augNote}</p>
              <button
                type="button"
                className="pill is-active"
                style={{ marginTop: 10 }}
                onClick={() => {
                  onClose()
                  onNavigate('/augmentation')
                }}
              >
                {copy.openAugTool}
              </button>
            </section>
          )}

          {activeTab === 'comments' && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-comments">
              <GlobalCommentSection entityRef={`item:${it.id}`} />
            </section>
          )}

          {activeTab === 'sources' && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-sources">
              <h4>{copy.sourcesTitle}</h4>
              <dl className="kaos-ev2-tech-grid" style={{ marginTop: 10 }}>
                <div><dt>{copy.srcOrigin}</dt><dd>{(it as { source?: string }).source || 'l2api-acis-interlude / kaos-atlas.sqlite'}</dd></div>
                <div><dt>{copy.srcChronicle}</dt><dd>Lineage II Interlude (C6)</dd></div>
                <div><dt>{copy.srcId}</dt><dd>#{it.id} ({it.slug})</dd></div>
                <div>
                  <dt>{copy.srcVisual3d}</dt>
                  <dd>
                    {model3dStatus === 'ready'
                      ? `${copy.visual3dReady}${model3dMeta ? ` (${model3dMeta.meshes} mesh · ${model3dMeta.triangles} tris)` : ''}`
                      : copy.visual3dFallback}
                  </dd>
                </div>
              </dl>
              <p className="window-note" style={{ marginTop: 10 }}>
                <strong>{copy.srcLimits}:</strong> {copy.marketNote}
              </p>
            </section>
          )}
        </div>
      </div>
    )
  }

  const renderNpcBody = (res: EntityNpcDetailResponse) => {
    const n = res.npc
    const isBoss = Boolean(n.is_raid_boss)
    const isGrand = n.npc_type === 'GrandBoss'
    const firstSpawn = res.spawns[0]
    const portraitSrc = resolvePortraitSrc(n.portraitFile)

    return (
      <div className="kaos-ev2-body" ref={bodyScrollRef}>
        <section className={`kaos-ev2-hero kaos-loc-host ${theme?.className ?? ''}`} data-testid="ev2-npc-hero">
          {theme?.bgImage && <img src={theme.bgImage} alt="" aria-hidden="true" className="kaos-ev2-hero-bg" />}
          <LocationBackdrop
            coords={firstSpawn ? { x: firstSpawn.x, y: firstSpawn.y } : null}
            allowCoordFallback
            variant="hero-panel"
          />
          <div className="kaos-ev2-hero-scrim" aria-hidden="true" />

          <div className="kaos-ev2-hero-left">
            <div className="kaos-ev2-identity">
              <div className="kaos-ev2-title-col">
                <div className="kaos-ev2-badges">
                  <span className={`mini-tag ${isGrand ? 'drop' : isBoss ? 'gold' : 'spoil'}`}>
                    {isGrand ? 'Grand Boss' : isBoss ? 'Raid Boss' : n.roleLabel}
                  </span>
                  <span className="mini-tag">Lv. {n.level}</span>
                  {n.race && <span className="mini-tag">{n.race}</span>}
                  <button type="button" className="kaos-ev2-id-btn" onClick={handleCopyId} title={copy.copyId}>
                    ID #{n.id} ⧉
                  </button>
                </div>
                <h2 className="kaos-ev2-title">{n.name}</h2>
                {n.title && <p className="kaos-enc-subtitle-line" style={{ margin: '2px 0 0' }}>{n.title}</p>}
              </div>
            </div>

            <div className="kaos-ev2-primary-stats" style={{ marginTop: 12 }}>
              <div className="kaos-ev2-stat-hero is-patk">
                <span>HP</span>
                <strong>{n.hp ? Math.round(n.hp).toLocaleString('pt-BR') : '—'}</strong>
              </div>
              <div className="kaos-ev2-stat-hero is-matk">
                <span>MP</span>
                <strong>{n.mp ? Math.round(n.mp).toLocaleString('pt-BR') : '—'}</strong>
              </div>
              {Number(n.p_atk) > 0 && (
                <div className="kaos-ev2-stat-hero">
                  <span>P.ATK</span>
                  <strong>{Math.round(Number(n.p_atk)).toLocaleString('pt-BR')}</strong>
                </div>
              )}
              {Number(n.p_def) > 0 && (
                <div className="kaos-ev2-stat-hero">
                  <span>P.DEF</span>
                  <strong>{Math.round(Number(n.p_def)).toLocaleString('pt-BR')}</strong>
                </div>
              )}
            </div>

            {(Number(n.exp) > 0 || Number(n.sp) > 0 || firstSpawn) && (
              <div className="kaos-ev2-secondary-stats">
                {Number(n.exp) > 0 && <span>EXP: <strong>{Number(n.exp).toLocaleString('pt-BR')}</strong></span>}
                {Number(n.sp) > 0 && <span>SP: <strong>{Number(n.sp).toLocaleString('pt-BR')}</strong></span>}
                {firstSpawn && <span>Coords L2: <strong>{firstSpawn.x}, {firstSpawn.y}</strong></span>}
              </div>
            )}

            <div className="kaos-ev2-actions-bar">
              {firstSpawn && (
                <button
                  type="button"
                  className="pill is-active"
                  onClick={() =>
                    setMapPoint({
                      title: n.name,
                      subtitle: `${n.roleLabel} · Lv.${n.level} (${res.spawns.length} spawn(s) · L2 ${firstSpawn.x}, ${firstSpawn.y})`,
                      entitySlug: `npc-${n.id}`,
                    })
                  }
                >
                  🗺 {copy.openMap} ({res.spawns.length})
                </button>
              )}
              {isBoss && onLogBossKill && (
                <button type="button" className="pill" onClick={() => onLogBossKill(n.id, n.name)}>
                  Registrar Abate
                </button>
              )}
              {Boolean(n.is_monster) && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    onClose()
                    onNavigate('/farm')
                  }}
                >
                  ⚔ {copy.smartFarm}
                </button>
              )}
            </div>
          </div>

          <div className="kaos-ev2-hero-right">
            <div className="kaos-ev2-creature-stage">
              {portraitSrc ? (
                <img src={portraitSrc} alt={n.name} className="kaos-ev2-creature-portrait" />
              ) : (
                <div className="kaos-ev2-2d-stage">
                  <strong>{n.name}</strong>
                  <span>{isGrand ? 'Grand Boss' : isBoss ? 'Raid Boss' : n.roleLabel} · Lv.{n.level}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <nav className="kaos-ev2-tabs" aria-label={n.name} data-testid="ev2-context-tabs">
          {availableTabs.map((tid) => (
            <button
              key={tid}
              type="button"
              className={`kaos-ev2-tab ${activeTab === tid ? 'is-active' : ''}`}
              aria-pressed={activeTab === tid}
              data-testid={`ev2-tab-${tid}`}
              onClick={() => setActiveTab(tid)}
            >
              {copy.tabs[tid]}
            </button>
          ))}
        </nav>

        <div className="kaos-ev2-tab-content">
          {(activeTab === 'overview' || activeTab === 'bestiary') && (
            <div className="kaos-ev2-section-stack">
              {(res.bossMeta || res.soulCrystal || bossLoggedAt) && (
                <section className="kaos-ev2-panel kaos-enc-boss-meta-box">
                  <h4>Mecânicas, Acesso, Minions &amp; Soul Crystal (Interlude C6)</h4>
                  <div className="kaos-enc-boss-facts">
                    {res.bossMeta?.locationName && <p><strong>Localização:</strong> {res.bossMeta.locationName}</p>}
                    {res.bossMeta?.accessQuest && <p><strong>Acesso / Quest:</strong> {res.bossMeta.accessQuest}</p>}
                    {res.bossMeta?.minionsHint && <p><strong>Minions:</strong> {res.bossMeta.minionsHint}</p>}
                    {res.bossMeta?.mechanics && (
                      <p>
                        <strong>Mecânicas:</strong>{' '}
                        <RichAttributeText text={res.bossMeta.mechanics} iconSize={16} locale={locale} />
                      </p>
                    )}
                    {res.bossMeta?.respawnRetail && <p><strong>Respawn (C6):</strong> {res.bossMeta.respawnRetail}</p>}
                    {res.soulCrystal && (
                      <p>
                        <strong>Soul Crystal:</strong> Stage <code>{res.soulCrystal.stages}</code> ({res.soulCrystal.method})
                      </p>
                    )}
                    {bossLoggedAt && (
                      <p><strong>Último abate:</strong> {new Date(bossLoggedAt).toLocaleString('pt-BR')}</p>
                    )}
                  </div>
                </section>
              )}

              {(n.baseStats || (n.resistances && n.resistances.length > 0) || (n.vulnerabilities && n.vulnerabilities.length > 0) || (n.skills && n.skills.length > 0)) && (
                <section className="kaos-ev2-panel">
                  <h4>Atributos Base, Resistências &amp; Skills</h4>
                  {n.baseStats && (
                    <div className="kaos-enc-ing-chips" style={{ marginBottom: 8 }}>
                      <AttributeBadge stat="STR" value={n.baseStats.str} size={20} locale={locale} />
                      <AttributeBadge stat="CON" value={n.baseStats.con} size={20} locale={locale} />
                      <AttributeBadge stat="DEX" value={n.baseStats.dex} size={20} locale={locale} />
                      <AttributeBadge stat="INT" value={n.baseStats.int} size={20} locale={locale} />
                      <AttributeBadge stat="WIT" value={n.baseStats.wit} size={20} locale={locale} />
                      <AttributeBadge stat="MEN" value={n.baseStats.men} size={20} locale={locale} />
                    </div>
                  )}
                  {((n.resistances && n.resistances.length > 0) || (n.vulnerabilities && n.vulnerabilities.length > 0)) && (
                    <div className="kaos-enc-ing-chips" style={{ marginBottom: 8 }}>
                      {(n.resistances ?? []).map((r, idx) => {
                        const label = typeof r === 'string' ? r : (r.name || `Skill #${r.skillId ?? idx}`)
                        return <span key={`res-${idx}-${label}`} className="mini-tag spoil">Res: {label}</span>
                      })}
                      {(n.vulnerabilities ?? []).map((v, idx) => {
                        const label = typeof v === 'string' ? v : (v.name || `Skill #${v.skillId ?? idx}`)
                        return <span key={`vul-${idx}-${label}`} className="mini-tag drop">Fraqueza: {label}</span>
                      })}
                    </div>
                  )}
                  {n.skills && n.skills.length > 0 && (
                    <div className="kaos-enc-ing-chips">
                      {n.skills.map((sk, idx) => {
                        const sid = Number(sk.skillId ?? sk.id ?? 0)
                        if (!sid) return null
                        return (
                          <button
                            key={`nsk-${sid}-${idx}`}
                            type="button"
                            className="kaos-enc-entity-chip"
                            onClick={() => {
                              onClose()
                              onNavigate(`/skills/${sid}`)
                            }}
                          >
                            <span>{sk.name || `Skill #${sid}`}</span>
                            {sk.level && <small>Lv.{sk.level}</small>}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              {res.relatedQuests.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>Quests Relacionadas ({res.relatedQuests.length})</h4>
                  <div className="kaos-enc-ing-chips">
                    {res.relatedQuests.map((q) => (
                      <button
                        key={`q-${q.id}`}
                        type="button"
                        className="kaos-enc-entity-chip"
                        onClick={() => {
                          onClose()
                          onNavigate(buildRoute('quests', String(q.id)))
                        }}
                      >
                        <QuestTypeIcon
                          quest={{
                            id: q.id,
                            nameEn: q.name,
                            slug: String(q.id),
                          }}
                          size={18}
                          locale={locale}
                          decorative
                        />
                        <span>#{q.id} {q.name}</span>
                        {q.level && <small>Lv.{q.level}+</small>}
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {(activeTab === 'overview' || activeTab === 'acquisition') && (
            <div className="kaos-ev2-section-stack" style={{ marginTop: activeTab === 'overview' ? 12 : 0 }}>
              {res.wholeEquipment.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>Equipamentos Inteiros ({res.wholeEquipment.length})</h4>
                  <div className="kaos-enc-rel-table">
                    {res.wholeEquipment.slice(0, activeTab === 'overview' ? 8 : 50).map((d, idx) => (
                      <button
                        key={`eq-${d.item_id}-${idx}`}
                        type="button"
                        className="kaos-enc-rel-row"
                        onClick={() => onPush({ kind: 'item', id: d.item_id, label: d.item_name })}
                      >
                        <span className="kaos-enc-rel-item">
                          <ItemRecipeIcons itemId={d.item_id} iconSize={22} />
                          <ItemIcon entityKind="item" canonicalId={d.item_id} iconKey={d.icon_name || undefined} name={d.item_name} size={28} decorative />
                          <GradeBadge grade={d.item_grade} compact />
                          <strong>{d.item_name}</strong>
                        </span>
                        <span className="kaos-enc-rel-val">
                          {d.min_count === d.max_count ? `${d.min_count}×` : `${d.min_count}–${d.max_count}×`} · {fmtChance(d.chance_pct)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {(res.materialsAndRecipes.length > 0 || res.spoils.length > 0 || res.otherDrops.length > 0) && (
                <div className="kaos-enc-two-col">
                  <section className="kaos-ev2-panel">
                    <h4>Materiais, Recipes &amp; Outros Drops ({res.materialsAndRecipes.length + res.otherDrops.length})</h4>
                    <div className="kaos-enc-rel-table">
                      {[...res.materialsAndRecipes, ...res.otherDrops].slice(0, 24).map((d, idx) => (
                        <button
                          key={`mat-${d.item_id}-${idx}`}
                          type="button"
                          className="kaos-enc-rel-row"
                          onClick={() => onPush({ kind: 'item', id: d.item_id, label: d.item_name })}
                        >
                          <span className="kaos-enc-rel-item">
                            <ItemIcon entityKind="item" canonicalId={d.item_id} iconKey={d.icon_name || undefined} name={d.item_name} size={26} decorative />
                            <span>{d.item_name}</span>
                          </span>
                          <span className="kaos-enc-rel-val">
                            {d.min_count === d.max_count ? `${d.min_count}×` : `${d.min_count}–${d.max_count}×`} · {fmtChance(d.chance_pct)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="kaos-ev2-panel">
                    <h4>Spoil ({res.spoils.length})</h4>
                    {res.spoils.length === 0 ? (
                      <p className="kaos-enc-muted">{copy.noSpoils}</p>
                    ) : (
                      <div className="kaos-enc-rel-table">
                        {res.spoils.slice(0, 24).map((s, idx) => (
                          <button
                            key={`sp-${s.item_id}-${idx}`}
                            type="button"
                            className="kaos-enc-rel-row"
                            onClick={() => onPush({ kind: 'item', id: s.item_id, label: s.item_name })}
                          >
                            <span className="kaos-enc-rel-item">
                              <ItemIcon entityKind="item" canonicalId={s.item_id} iconKey={s.icon_name || undefined} name={s.item_name} size={26} decorative />
                              <span>{s.item_name}</span>
                            </span>
                            <span className="kaos-enc-rel-val is-spoil">
                              {s.min_count === s.max_count ? `${s.min_count}×` : `${s.min_count}–${s.max_count}×`} · {fmtChance(s.chance_pct)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {res.buylistItems.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>Itens Vendidos na Loja ({res.buylistItems.length})</h4>
                  <div className="kaos-enc-ing-chips">
                    {res.buylistItems.slice(0, 40).map((bi) => (
                      <button
                        key={`buy-${bi.id}`}
                        type="button"
                        className="kaos-enc-entity-chip"
                        onClick={() => onPush({ kind: 'item', id: bi.id, label: bi.name })}
                      >
                        <ItemIcon entityKind="item" canonicalId={bi.id} iconKey={bi.icon_name || undefined} name={bi.name} size={22} decorative />
                        <span>{bi.name}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {res.trades.length > 0 && (
                <section className="kaos-ev2-panel">
                  <h4>Trocas / Multisell ({res.trades.length})</h4>
                  <div className="kaos-enc-rel-table">
                    {res.trades.slice(0, 20).map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        className="kaos-enc-rel-row"
                        onClick={() => onPush({ kind: 'item', id: tr.product.itemId, label: tr.product.name })}
                      >
                        <span className="kaos-enc-rel-item">
                          <ItemIcon entityKind="item" canonicalId={tr.product.itemId} iconKey={tr.product.iconName || undefined} name={tr.product.name} size={24} decorative />
                          <GradeBadge grade={tr.product.grade} compact />
                          <strong>{tr.product.name}</strong>
                        </span>
                        <span className="kaos-enc-rel-val">
                          {tr.ingredients.map((g) => `${g.count}× ${g.name}`).join(' + ')}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'comments' && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-comments">
              <GlobalCommentSection entityRef={`npc:${n.id}`} />
            </section>
          )}

          {activeTab === 'sources' && (
            <section className="kaos-ev2-panel" data-testid="ev2-panel-sources">
              <h4>{copy.sourcesTitle}</h4>
              <dl className="kaos-ev2-tech-grid" style={{ marginTop: 10 }}>
                <div><dt>{copy.srcOrigin}</dt><dd>database/kaos-atlas.sqlite (Interlude C6 aCis + L2Tools)</dd></div>
                <div><dt>{copy.srcChronicle}</dt><dd>Lineage II Interlude (C6)</dd></div>
                <div><dt>{copy.srcId}</dt><dd>NPC #{n.id} ({n.slug})</dd></div>
                <div><dt>{copy.srcVisual3d}</dt><dd>{portraitSrc ? copy.visualPortrait : copy.visual3dFallback}</dd></div>
              </dl>
            </section>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <div
        className="kaos-modal-backdrop kaos-ev2-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label={current.label || 'KAOS Entity Viewer V2'}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <div
          className={`kaos-modal-window kaos-enc-modal kaos-ev2-shell ${expanded ? 'is-expanded' : ''} ${theme?.className ?? ''}`}
          data-testid="kaos-entity-viewer-v2"
          data-entity-theme={theme?.preset ?? 'default'}
        >
          {/* PREMIUM NAVIGATION STACK HEADER */}
          <header className="kaos-modal-header kaos-ev2-header">
            <div className="kaos-ev2-nav-stack" aria-label="Histórico de inspeção">
              {stack.length > 1 && (
                <button type="button" className="pill" data-testid="ev2-stack-back" onClick={onPop}>
                  {copy.back}
                </button>
              )}
              <ol className="kaos-ev2-breadcrumbs">
                {stack.map((step, idx) => (
                  <li key={`${step.kind}-${step.id}-${idx}`}>
                    {idx > 0 && <span className="kaos-ev2-crumb-sep" aria-hidden="true">›</span>}
                    <button
                      type="button"
                      className={`kaos-ev2-crumb-btn ${idx === stack.length - 1 ? 'is-current' : ''}`}
                      disabled={idx === stack.length - 1}
                      onClick={() => handleBreadcrumbClick(idx)}
                    >
                      {step.label || `#${step.id}`}
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            <div className="kaos-ev2-header-actions">
              {data && (
                <ShareTriggerButton
                  compact
                  context={
                    data.kind === 'item'
                      ? {
                          entityType: data.item.type === 'weapon' ? 'weapon' : data.item.type === 'armor' ? 'armor' : 'item',
                          entityId: String(data.item.id),
                          title: enchantLv > 0 ? `${data.item.name} +${enchantLv}` : data.item.name,
                          description: `${data.item.name} (#${data.item.id}) — ${data.item.grade || 'NG'}-Grade Interlude C6`,
                          canonicalPath: `/items/${data.item.id}`,
                          grade: data.item.grade || undefined,
                          iconPath: data.item.icon_name
                            ? `/api/assets/icon/${data.item.icon_name.replace(/^icon\./i, '').toLowerCase()}.png`
                            : undefined,
                          highlights: [
                            data.item.grade ? `Grade: ${data.item.grade}` : 'Interlude C6',
                            Number(data.item.p_atk) > 0 ? `P.Atk: ${enchantLv > 0 ? computeEnchantPreviewC6(data.item, enchantLv).pAtk : data.item.p_atk}` : '',
                            Number(data.item.m_atk) > 0 ? `M.Atk: ${enchantLv > 0 ? computeEnchantPreviewC6(data.item, enchantLv).mAtk : data.item.m_atk}` : '',
                            Number(data.item.p_def) > 0 ? `P.Def: ${data.item.p_def}` : '',
                            Number(data.item.crystal_count) > 0 ? `Cristais: ${data.item.crystal_count}` : '',
                          ].filter(Boolean),
                          state: { enchant: enchantLv, tab: activeTab },
                        }
                      : {
                          entityType: data.npc.is_raid_boss ? 'raid-boss' : data.npc.is_monster ? 'monster' : 'npc',
                          entityId: String(data.npc.id),
                          title: `${data.npc.name} (Lv.${data.npc.level})`,
                          description: `${data.npc.name} (#${data.npc.id}) · Lv.${data.npc.level} · HP ${Number(data.npc.hp || 0).toLocaleString('pt-BR')} — Interlude C6`,
                          canonicalPath: `/monsters/${data.npc.id}`,
                          iconPath: data.npc.portrait_file || undefined,
                          highlights: [
                            `Level: ${data.npc.level}`,
                            `HP: ${Number(data.npc.hp || 0).toLocaleString('pt-BR')}`,
                            `Drops: ${data.wholeEquipment.length + data.materialsAndRecipes.length + data.otherDrops.length}`,
                            `Spoils: ${data.spoils.length}`,
                          ],
                        }
                  }
                />
              )}
              <button
                type="button"
                className="pill"
                data-testid="ev2-expand-btn"
                aria-pressed={expanded}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? `⤢ ${copy.restore}` : `⛶ ${copy.expand}`}
              </button>
              <button type="button" className="pill" data-testid="ev2-close-btn" onClick={onClose} aria-label={copy.close}>
                ✕ {copy.close}
              </button>
            </div>
          </header>

          {loading ? (
            <div className="kaos-enc-modal-state">{copy.loading}</div>
          ) : error ? (
            <div className="kaos-enc-modal-state is-error">{error}</div>
          ) : data?.kind === 'item' ? (
            renderItemBody(data)
          ) : data?.kind === 'npc' ? (
            renderNpcBody(data)
          ) : null}
        </div>
      </div>

      {mapPoint && (
        <ContextualMapModal
          open={Boolean(mapPoint)}
          title={mapPoint.title}
          subtitle={mapPoint.subtitle}
          entitySlug={mapPoint.entitySlug}
          layers={['raid-bosses', 'monsters', 'npcs', 'cities']}
          fullMapHref="/map"
          onClose={() => setMapPoint(null)}
          onNavigate={(to) => {
            setMapPoint(null)
            onClose()
            onNavigate(to)
          }}
        />
      )}
      {dropMapTarget && (
        <ItemDropLocationsModal
          target={dropMapTarget}
          onClose={() => setDropMapTarget(null)}
        />
      )}
    </>
  )
}
