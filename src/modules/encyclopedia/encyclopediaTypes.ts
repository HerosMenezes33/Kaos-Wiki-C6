import type { WeaponSaRecord } from '../../types/weaponSa'

export type EncyclopediaTabId =
  | 'weapons'
  | 'armors'
  | 'sets'
  | 'jewels'
  | 'materials'
  | 'recipes'
  | 'others'
  | 'trades'
  | 'monsters'
  | 'raid-bosses'
  | 'grand-bosses'
  | 'npcs-all'
  | 'npcs-trade'
  | 'npcs-service'

export type EncyclopediaGrade = 'ALL' | 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'

export type EncyclopediaLang = 'pt' | 'en' | 'ru' | 'es'

export const GRADE_APPLICABLE_TABS = new Set<EncyclopediaTabId>([
  'weapons',
  'armors',
  'sets',
  'jewels',
  'recipes',
  'trades',
  'raid-bosses',
  'grand-bosses',
])

export interface EncyclopediaCountsResponse {
  ok: boolean
  chronicle: string
  tabs: Record<EncyclopediaTabId, number>
  gradesByTab: Partial<Record<EncyclopediaTabId, Record<EncyclopediaGrade, number>>>
  specialCounts?: Partial<Record<'weapons' | 'armors' | 'jewels', { hero: number; interlude: number; shadow: number }>>
}

export interface EncyclopediaItemRow {
  id: number
  slug: string
  name: string
  type: string
  grade: string
  weight: number | null
  price: number | null
  material: string | null
  bodypart: string | null
  weapon_type: string | null
  armor_type: string | null
  etc_item_type: string | null
  crystal_count: number | null
  p_atk: number | null
  m_atk: number | null
  p_def: number | null
  m_def: number | null
  s_def: number | null
  r_crit: number | null
  p_atk_spd: number | null
  icon_name: string | null
  icon_file: string | null
  recipe_count: number
  drop_count: number
  spoil_count: number
  shopCount?: number
  questCount?: number
  usedInRecipesCount?: number
  tradeCount?: number
  shotsHint?: string | null
  shots?: { soulshots: number; spiritshots: number; mpConsume: number } | null
  heroSkills?: Array<{ skillId: number; level: number; name: string }>
  isSealed?: boolean
  unsealCostAa?: number | null
  unsealCounterpartId?: number | null
  unsealedCounterpart?: {
    id: number
    name: string
    p_def?: number | null
    m_def?: number | null
    s_def?: number | null
  } | null
  classification?: {
    isClassic: boolean
    isAlternative: boolean
    isHero: boolean
    isInterludeExclusive: boolean
    isShadow: boolean
    isSealed: boolean
    isUnsealed: boolean
    isBossJewel: boolean
  }
  canWorkshop?: boolean
  workshopRecipeId?: number | null
  canSmartFarm?: boolean
  recipes?: Array<{
    recipeItemId: number
    recipeName: string
    successRate: number
    craftLevel: number
    iconFile: string
    dropCount: number
    spoilCount: number
    questCount: number
    shopCount: number
    tradeCount: number
    status?: 'verified' | 'retail-unavailable' | 'unidentified'
    quests?: Array<{ questId: number; questName: string; npc?: string; location?: string }>
    reason?: string | null
  }>
  specialAbilities?: Array<{
    color: 'red' | 'green' | 'blue'
    name: string
    itemId: number
    effectPt?: string
    effectEn?: string
    stage?: number | null
    crystalItemId?: number
    crystalName?: string | null
    gemstoneName?: string | null
    gemstoneCount?: number | null
    npcName?: string | null
    method?: string | null
  }>
  saStage?: number | null
}

export interface EncyclopediaRecipeRow {
  id: number
  recipeId: number
  recipeItemId: number
  recipeName: string
  iconFile: string
  productItemId: number
  productName: string
  productGrade: string
  productIconName: string | null
  productCrystalCount: number | null
  productCount: number
  successRate: number
  craftLevel: number
  mpConsume: number
  isDwarven: boolean
  ingredientsCount: number
  ingredientsPreview: Array<{ itemId: number; name: string; count: number; iconName: string | null }>
  dropCount: number
  spoilCount: number
  questCount: number
  shopCount: number
  tradeCount: number
  quests?: Array<{ questId: number; questName: string; npc?: string; location?: string }>
  shopNote?: string | null
  acquisitionStatus?: 'verified' | 'retail-unavailable' | 'unidentified'
  acquisitionReason?: string | null
  canWorkshop?: boolean
  canSmartFarm?: boolean
}

export interface EncyclopediaTradeRow {
  id: string
  multisellId: number
  multisellLabel: string
  location: string
  product: {
    itemId: number
    slug: string
    name: string
    type: string
    grade: string
    iconName: string | null
    count: number
  }
  ingredients: Array<{
    itemId: number
    name: string
    grade: string
    iconName: string | null
    count: number
  }>
  primaryCost: number
  npcs: Array<{
    id: number
    name: string
    title: string | null
    coords: { x: number; y: number; z: number } | null
  }>
  primaryNpcName: string
}

export interface BossWholeEquipmentDrop {
  itemId: number
  name: string
  type: string
  grade: string
  iconName: string | null
  minCount: number
  maxCount: number
  chancePct: number
}

export interface BossMetaC6 {
  locationName: string
  accessQuest: string
  respawnRetail: string
  mechanics: string
  minionsHint?: string
  questRoute?: string
}

export interface BossSoulCrystalC6 {
  stages: string
  method: string
  note: string
}

export interface EncyclopediaNpcRow {
  id: number
  slug: string
  name: string
  title: string | null
  level: number
  npc_type: string
  is_monster: number
  is_raid_boss: number
  hp: number | null
  mp: number | null
  exp: number | null
  sp: number | null
  p_atk: number | null
  p_def: number | null
  m_atk: number | null
  m_def: number | null
  aggro: number | null
  portrait_file: string | null
  race: string | null
  hp_multiplier: number | null
  drop_count: number
  spoil_count: number
  spawn_count: number
  shop_items_count: number
  roleLabel: string
  sampleCoords: { x: number; y: number; z: number; respawnDelay?: number | null } | null
  topDrops?: Array<{ item_id: number; item_name: string; chance_pct: number; icon_name: string | null; grade: string | null }>
  topSpoils?: Array<{ item_id: number; item_name: string; chance_pct: number; icon_name: string | null; grade: string | null }>
  wholeEquipment?: BossWholeEquipmentDrop[]
  equipmentGrades?: string[]
  materialsAndRecipesCount?: number
  otherDropsCount?: number
  soulCrystal?: BossSoulCrystalC6 | null
  bossMeta?: BossMetaC6 | null
  tradesCount?: number
  questsCount?: number
}

export interface EncyclopediaListResponse {
  ok: boolean
  tab: EncyclopediaTabId
  total: number
  limit: number
  offset: number
  items: Array<EncyclopediaItemRow | EncyclopediaRecipeRow | EncyclopediaTradeRow | EncyclopediaNpcRow>
}

export interface EntityItemDetailResponse {
  ok: boolean
  kind: 'item'
  item: EncyclopediaItemRow
  droppedBy: Array<{ npc_id: number; npc_name: string; min_count: number; max_count: number; chance_pct: number; level: number | null; npc_type: string | null; is_raid_boss: number | null }>
  spoiledBy: Array<{ npc_id: number; npc_name: string; min_count: number; max_count: number; chance_pct: number; level: number | null; npc_type: string | null; is_raid_boss: number | null }>
  recipes: Array<{
    id: number
    recipe_item_id: number
    recipe_item_name: string
    product_item_id: number
    product_name: string
    product_grade: string
    success_rate: number
    craft_level: number
    ingredients: Array<{ itemId: number; name: string; count: number; iconName: string | null; grade: string }>
  }>
  usedInRecipes: Array<{
    id: number
    recipeItemId: number
    productItemId: number
    productName: string
    productGrade: string
    successRate: number
    quantity: number
  }>
  soldByNpcs: Array<{ npc_id: number; name: string; title: string | null; npc_type: string }>
  exchangedInTrades: EncyclopediaTradeRow[]
  weaponSa: WeaponSaRecord | null
  armorSet: { slug: string; nameEn: string; grade: string; armorType: string } | null
}

export interface EntityNpcDetailResponse {
  ok: boolean
  kind: 'npc'
  npc: EncyclopediaNpcRow & {
    portraitFile?: string | null
    aiClan?: string | null
    baseStats?: { str: number; int: number; dex: number; wit: number; con: number; men: number } | null
    resistances?: Array<string | { skillId?: number; name?: string; level?: number }>
    vulnerabilities?: Array<string | { skillId?: number; name?: string; level?: number }>
    skills?: Array<{ skillId?: number; id?: number; name?: string; level?: number }>
  }
  spawns: Array<{ x: number; y: number; z: number; respawn_delay: number | null }>
  wholeEquipment: Array<{ item_id: number; item_name: string; min_count: number; max_count: number; chance_pct: number; icon_name: string | null; item_type: string; item_grade: string }>
  materialsAndRecipes: Array<{ item_id: number; item_name: string; min_count: number; max_count: number; chance_pct: number; icon_name: string | null; item_type: string; item_grade: string }>
  otherDrops: Array<{ item_id: number; item_name: string; min_count: number; max_count: number; chance_pct: number; icon_name: string | null; item_type: string; item_grade: string }>
  spoils: Array<{ item_id: number; item_name: string; min_count: number; max_count: number; chance_pct: number; icon_name: string | null; item_type: string; item_grade: string }>
  buylistItems: Array<{ id: number; name: string; type: string; grade: string; price: number; icon_name: string | null }>
  trades: EncyclopediaTradeRow[]
  relatedQuests: Array<{ id: number; slug: string; name: string; level: number | null }>
  soulCrystal: BossSoulCrystalC6 | null
  bossMeta: BossMetaC6 | null
}

export type EncyclopediaEntityDetail = EntityItemDetailResponse | EntityNpcDetailResponse

export function resolveEncyclopediaLang(locale: string): EncyclopediaLang {
  const low = (locale || 'pt').toLowerCase()
  if (low.startsWith('en')) return 'en'
  if (low.startsWith('ru')) return 'ru'
  if (low.startsWith('es')) return 'es'
  return 'pt'
}

export const ENCYCLOPEDIA_GRADE_ITEMS: Array<{
  id: EncyclopediaGrade
  label: Record<EncyclopediaLang, string>
  shortLabel: string
  tone: string
}> = [
  { id: 'ALL', label: { pt: 'Todas', en: 'All', ru: 'Все', es: 'Todas' }, shortLabel: 'ALL', tone: 'default' },
  { id: 'S', label: { pt: 'S-Grade', en: 'S-Grade', ru: 'S-Grade', es: 'S-Grade' }, shortLabel: 'S', tone: 'grade-s' },
  { id: 'A', label: { pt: 'A-Grade', en: 'A-Grade', ru: 'A-Grade', es: 'A-Grade' }, shortLabel: 'A', tone: 'grade-a' },
  { id: 'B', label: { pt: 'B-Grade', en: 'B-Grade', ru: 'B-Grade', es: 'B-Grade' }, shortLabel: 'B', tone: 'grade-b' },
  { id: 'C', label: { pt: 'C-Grade', en: 'C-Grade', ru: 'C-Grade', es: 'C-Grade' }, shortLabel: 'C', tone: 'grade-c' },
  { id: 'D', label: { pt: 'D-Grade', en: 'D-Grade', ru: 'D-Grade', es: 'D-Grade' }, shortLabel: 'D', tone: 'grade-d' },
  { id: 'NG', label: { pt: 'No-Grade', en: 'No-Grade', ru: 'No-Grade', es: 'No-Grade' }, shortLabel: 'NG', tone: 'grade-ng' },
]

export interface NavRowDef {
  id: 'equipment' | 'items' | 'bestiary' | 'npcs'
  iconItemId?: number
  iconKey?: string
  portraitUrl?: string
  iconName: string
  accent: string
  title: Record<EncyclopediaLang, string>
  desc: Record<EncyclopediaLang, string>
  selectors: Array<{
    id: EncyclopediaTabId
    label: Record<EncyclopediaLang, string>
  }>
}

export const ENCYCLOPEDIA_NAV_ROWS: NavRowDef[] = [
  {
    id: 'equipment',
    iconItemId: 6373,
    iconKey: 'armor_t88_u_i00.png',
    iconName: 'Imperial Crusader Breastplate',
    accent: 'gold',
    title: { pt: 'Equipamentos', en: 'Equipment', ru: 'Экипировка', es: 'Equipamiento' },
    desc: {
      pt: 'Armas, armaduras e acessórios',
      en: 'Weapons, armors & accessories',
      ru: 'Оружие, броня и бижутерия',
      es: 'Armas, armaduras y accesorios',
    },
    selectors: [
      { id: 'weapons', label: { pt: 'Armas', en: 'Weapons', ru: 'Оружие', es: 'Armas' } },
      { id: 'armors', label: { pt: 'Armaduras', en: 'Armors', ru: 'Броня', es: 'Armaduras' } },
      { id: 'sets', label: { pt: 'Sets', en: 'Sets', ru: 'Сеты', es: 'Sets' } },
      { id: 'jewels', label: { pt: 'Joias', en: 'Jewelry', ru: 'Бижутерия', es: 'Joyas' } },
    ],
  },
  {
    id: 'items',
    iconItemId: 1890,
    iconKey: 'etc_lump_white_i00.png',
    iconName: 'Mithril Alloy',
    accent: 'emerald',
    title: { pt: 'Itens e Materiais', en: 'Items & Materials', ru: 'Предметы и материалы', es: 'Objetos y Materiales' },
    desc: {
      pt: 'Recursos, consumíveis e fabricação',
      en: 'Resources, consumables & crafting',
      ru: 'Ресурсы, расходники и крафт',
      es: 'Recursos, consumibles y fabricación',
    },
    selectors: [
      { id: 'materials', label: { pt: 'Materiais', en: 'Materials', ru: 'Материалы', es: 'Materiales' } },
      { id: 'recipes', label: { pt: 'Recipes', en: 'Recipes', ru: 'Рецепты', es: 'Recetas' } },
      { id: 'others', label: { pt: 'Outros', en: 'Other', ru: 'Прочее', es: 'Otros' } },
    ],
  },
  {
    id: 'bestiary',
    portraitUrl: '/assets/npcs/bestiary-category-monster.webp',
    iconName: 'Valakas — Bestiário Interlude C6',
    accent: 'crimson',
    title: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' },
    desc: {
      pt: 'Criaturas, localização e recompensas',
      en: 'Creatures, locations & rewards',
      ru: 'Монстры, локации и награды',
      es: 'Criaturas, ubicaciones y recompensas',
    },
    selectors: [
      { id: 'monsters', label: { pt: 'Monstros', en: 'Monsters', ru: 'Монстры', es: 'Monstruos' } },
      { id: 'raid-bosses', label: { pt: 'Raid Bosses', en: 'Raid Bosses', ru: 'Рейд Боссы', es: 'Raid Bosses' } },
      { id: 'grand-bosses', label: { pt: 'Grand Bosses', en: 'Grand Bosses', ru: 'Эпик Боссы', es: 'Grand Bosses' } },
    ],
  },
  {
    id: 'npcs',
    portraitUrl: '/assets/npcs/npc-category-merchant.webp',
    iconName: 'NPC Merchant — Lineage II Interlude C6',
    accent: 'sky',
    title: { pt: 'NPCs', en: 'NPCs', ru: 'NPC', es: 'NPCs' },
    desc: {
      pt: 'Personagens, comércio e serviços',
      en: 'Characters, shops & services',
      ru: 'Персонажи, торговля и сервисы',
      es: 'Personajes, comercio y servicios',
    },
    selectors: [
      { id: 'npcs-all', label: { pt: 'Todos', en: 'All', ru: 'Все', es: 'Todos' } },
      { id: 'npcs-trade', label: { pt: 'Comércio', en: 'Trade', ru: 'Торговля', es: 'Comercio' } },
      { id: 'npcs-service', label: { pt: 'Serviços', en: 'Services', ru: 'Сервисы', es: 'Servicios' } },
    ],
  },
]

export const ENCYCLOPEDIA_COPY: Record<
  EncyclopediaLang,
  {
    eyebrow: string
    title: string
    subtitle: string
    searchPlaceholder: string
    searchLabel: string
    clear: string
    navPanelTitle: string
    gradePanelTitle: string
    gradeNotApplicable: string
    quickWorkshop: string
    quickFarm: string
    quickSa: string
    quickQuests: string
    recordsLabel: string
    loading: string
    empty: string
    prev: string
    next: string
    pageOf: string
    details: string
    openMap: string
    retry: string
    clearFilters: string
    errorTitle: string
    emptyWithFilters: string
    colWeapon: string
    colArmor: string
    colJewel: string
    colMaterial: string
    colItem: string
    colGrade: string
    colType: string
    colSlot: string
    colCrystallization: string
    colShots: string
    colSa: string
    colRecipesObtain: string
    colWeight: string
    colBasePrice: string
    colUsage: string
    colObtain: string
    colRecipe: string
    colProducedItem: string
    colCraftRate: string
    colMaterials: string
    colRecipeObtain: string
    colTools: string
    colMonster: string
    colLevel: string
    colLocation: string
    colNpc: string
    colRole: string
    colServices: string
    colRelatedQuests: string
    sealedLabel: string
    unsealLabel: string
    close: string
    filterHero: string
    filterHeroTooltip: string
    filterInterlude: string
    filterInterludeTooltip: string
    retailUnavailable: string
    unidentifiedOrigin: string
    workshopLabel: string
    smartFarmLabel: string
  }
> = {
  pt: {
    eyebrow: 'KAOS WIKI · ENCICLOPÉDIA UNIFICADA · INTERLUDE C6',
    title: 'Itens & Monstros — Enciclopédia C6',
    subtitle: 'Equipamentos, materiais, trocas, Raid Bosses, Grand Bosses e NPCs.',
    searchPlaceholder: 'Buscar arma, armadura, material, monstro, Raid Boss, NPC ou ID…',
    searchLabel: 'Buscar em Itens & Monstros — Enciclopédia C6',
    clear: 'Limpar',
    navPanelTitle: 'Navegação Contextual',
    gradePanelTitle: 'Grades C6',
    gradeNotApplicable: 'Grade não aplicada neste contexto',
    quickWorkshop: 'Craft Workshop',
    quickFarm: 'Smart Farm',
    quickSa: 'Special Abilities',
    quickQuests: 'Quests C6',
    recordsLabel: 'registros C6',
    loading: 'Carregando registros Interlude C6…',
    empty: 'Nenhum registro encontrado para os filtros aplicados.',
    prev: '‹ Anterior',
    next: 'Próxima ›',
    pageOf: 'Página',
    details: 'Detalhes',
    openMap: 'Mapa',
    retry: 'Tentar novamente',
    clearFilters: 'Limpar busca e filtros',
    errorTitle: 'Falha técnica ao consultar a API',
    emptyWithFilters: 'Nenhum registro C6 corresponde à combinação atual de busca e filtros.',
    colWeapon: 'Arma',
    colArmor: 'Armadura / Escudo',
    colJewel: 'Joia / Acessório',
    colMaterial: 'Material',
    colItem: 'Item',
    colGrade: 'Grade',
    colType: 'Tipo',
    colSlot: 'Slot',
    colCrystallization: 'Cristalização',
    colShots: 'Shots',
    colSa: 'Special Abilities',
    colRecipesObtain: 'Obtenção',
    colWeight: 'Peso',
    colBasePrice: 'Preço Base',
    colUsage: 'Utilização (Recipes)',
    colObtain: 'Obtenção',
    colRecipe: 'Recipe',
    colProducedItem: 'Item Produzido',
    colCraftRate: 'Fabricação',
    colMaterials: 'Materiais',
    colRecipeObtain: 'Obtenção do Recipe',
    colTools: 'Ferramentas',
    colMonster: 'Monstro',
    colLevel: 'Nível',
    colLocation: 'Localização',
    colNpc: 'NPC',
    colRole: 'Função',
    colServices: 'Serviços & Comércio',
    colRelatedQuests: 'Quests Relacionadas',
    sealedLabel: 'Sealed',
    unsealLabel: 'Unseal',
    close: 'Fechar',
    filterHero: 'Hero',
    filterHeroTooltip: 'Incluir equipamentos exclusivos de Hero (Infinity Weapons e Circlet)',
    filterInterlude: 'Interlude',
    filterInterludeTooltip: 'Incluir equipamentos introduzidos especificamente no Interlude C6',
    retailUnavailable: 'Indisponível C6',
    unidentifiedOrigin: 'Origem não identificada',
    workshopLabel: 'Workshop',
    smartFarmLabel: 'Smart Farm',
  },
  en: {
    eyebrow: 'KAOS WIKI · UNIFIED ENCYCLOPEDIA · INTERLUDE C6',
    title: 'Items & Monsters — Encyclopedia C6',
    subtitle: 'Equipment, materials, exchanges, Raid Bosses, Grand Bosses and NPCs.',
    searchPlaceholder: 'Search weapon, armor, material, monster, Raid Boss, NPC or ID…',
    searchLabel: 'Search Items & Monsters — Encyclopedia C6',
    clear: 'Clear',
    navPanelTitle: 'Contextual Navigation',
    gradePanelTitle: 'C6 Grades',
    gradeNotApplicable: 'Grade filter not applicable here',
    quickWorkshop: 'Craft Workshop',
    quickFarm: 'Smart Farm',
    quickSa: 'Special Abilities',
    quickQuests: 'Quests C6',
    recordsLabel: 'C6 records',
    loading: 'Loading Interlude C6 records…',
    empty: 'No records found for current filters.',
    prev: '‹ Previous',
    next: 'Next ›',
    pageOf: 'Page',
    details: 'Details',
    openMap: 'Map',
    retry: 'Try again',
    clearFilters: 'Clear search & filters',
    errorTitle: 'Technical API query failure',
    emptyWithFilters: 'No Interlude C6 records match the active search and filters.',
    colWeapon: 'Weapon',
    colArmor: 'Armor / Shield',
    colJewel: 'Jewelry / Accessory',
    colMaterial: 'Material',
    colItem: 'Item',
    colGrade: 'Grade',
    colType: 'Type',
    colSlot: 'Slot',
    colCrystallization: 'Crystallization',
    colShots: 'Shots',
    colSa: 'Special Abilities',
    colRecipesObtain: 'Acquisition',
    colWeight: 'Weight',
    colBasePrice: 'Base Price',
    colUsage: 'Usage (Recipes)',
    colObtain: 'Acquisition',
    colRecipe: 'Recipe',
    colProducedItem: 'Produced Item',
    colCraftRate: 'Craft Rate',
    colMaterials: 'Materials',
    colRecipeObtain: 'Recipe Acquisition',
    colTools: 'Tools',
    colMonster: 'Monster',
    colLevel: 'Level',
    colLocation: 'Location',
    colNpc: 'NPC',
    colRole: 'Role',
    colServices: 'Services & Trade',
    colRelatedQuests: 'Related Quests',
    sealedLabel: 'Sealed',
    unsealLabel: 'Unseal',
    close: 'Close',
    filterHero: 'Hero',
    filterHeroTooltip: 'Include Hero-exclusive equipment (Infinity Weapons and Circlet)',
    filterInterlude: 'Interlude',
    filterInterludeTooltip: 'Include equipment specifically introduced in Interlude C6',
    retailUnavailable: 'Unavailable in C6',
    unidentifiedOrigin: 'Unidentified origin',
    workshopLabel: 'Workshop',
    smartFarmLabel: 'Smart Farm',
  },
  ru: {
    eyebrow: 'KAOS WIKI · ЕДИНАЯ ЭНЦИКЛОПЕДИЯ · INTERLUDE C6',
    title: 'Предметы и Монстры — Энциклопедия C6',
    subtitle: 'Экипировка, материалы, обмены, Рейд Боссы, Эпик Боссы и NPC.',
    searchPlaceholder: 'Поиск оружия, брони, материала, монстра, босса, NPC или ID…',
    searchLabel: 'Поиск по Предметам и Монстрам — Энциклопедия C6',
    clear: 'Сбросить',
    navPanelTitle: 'Контекстная навигация',
    gradePanelTitle: 'Грейды C6',
    gradeNotApplicable: 'Грейд не применяется к этому разделу',
    quickWorkshop: 'Craft Workshop',
    quickFarm: 'Smart Farm',
    quickSa: 'Special Abilities',
    quickQuests: 'Квесты C6',
    recordsLabel: 'записей C6',
    loading: 'Загрузка записей Interlude C6…',
    empty: 'Записи по текущим фильтрам не найдены.',
    prev: '‹ Назад',
    next: 'Далее ›',
    pageOf: 'Стр.',
    details: 'Подробнее',
    openMap: 'Карта',
    retry: 'Повторить',
    clearFilters: 'Сбросить поиск и фильтры',
    errorTitle: 'Техническая ошибка запроса API',
    emptyWithFilters: 'Нет записей C6, соответствующих текущему поиску и фильтрам.',
    colWeapon: 'Оружие',
    colArmor: 'Броня / Щит',
    colJewel: 'Бижутерия',
    colMaterial: 'Материал',
    colItem: 'Предмет',
    colGrade: 'Грейд',
    colType: 'Тип',
    colSlot: 'Слот',
    colCrystallization: 'Кристаллизация',
    colShots: 'Соски',
    colSa: 'Special Abilities',
    colRecipesObtain: 'Добыча',
    colWeight: 'Вес',
    colBasePrice: 'Баз. цена',
    colUsage: 'Использование',
    colObtain: 'Добыча',
    colRecipe: 'Рецепт',
    colProducedItem: 'Создаваемый предмет',
    colCraftRate: 'Шанс',
    colMaterials: 'Материалы',
    colRecipeObtain: 'Добыча рецепта',
    colTools: 'Инструменты',
    colMonster: 'Монстр',
    colLevel: 'Уровень',
    colLocation: 'Локация',
    colNpc: 'NPC',
    colRole: 'Роль',
    colServices: 'Сервисы и торговля',
    colRelatedQuests: 'Связанные квесты',
    sealedLabel: 'Запечатано',
    unsealLabel: 'Распечатка',
    close: 'Закрыть',
    filterHero: 'Hero',
    filterHeroTooltip: 'Показать эксклюзивное снаряжение Героя (Infinity)',
    filterInterlude: 'Interlude',
    filterInterludeTooltip: 'Показать снаряжение, добавленное в Interlude C6',
    retailUnavailable: 'Недоступно в C6',
    unidentifiedOrigin: 'Источник не подтверждён',
    workshopLabel: 'Workshop',
    smartFarmLabel: 'Smart Farm',
  },
  es: {
    eyebrow: 'KAOS WIKI · ENCICLOPEDIA UNIFICADA · INTERLUDE C6',
    title: 'Objetos y Monstruos — Enciclopedia C6',
    subtitle: 'Equipamiento, materiales, intercambios, Raid Bosses, Grand Bosses y NPCs.',
    searchPlaceholder: 'Buscar arma, armadura, material, monstruo, Raid Boss, NPC o ID…',
    searchLabel: 'Buscar en Objetos y Monstruos — Enciclopedia C6',
    clear: 'Limpiar',
    navPanelTitle: 'Navegación Contextual',
    gradePanelTitle: 'Grados C6',
    gradeNotApplicable: 'Grado no aplicable a este contexto',
    quickWorkshop: 'Craft Workshop',
    quickFarm: 'Smart Farm',
    quickSa: 'Special Abilities',
    quickQuests: 'Quests C6',
    recordsLabel: 'registros C6',
    loading: 'Cargando registros Interlude C6…',
    empty: 'No se encontraron registros para los filtros actuales.',
    prev: '‹ Anterior',
    next: 'Siguiente ›',
    pageOf: 'Página',
    details: 'Detalles',
    openMap: 'Mapa',
    retry: 'Reintentar',
    clearFilters: 'Limpiar búsqueda y filtros',
    errorTitle: 'Error técnico al consultar la API',
    emptyWithFilters: 'Ningún registro C6 coincide con la búsqueda y filtros activos.',
    colWeapon: 'Arma',
    colArmor: 'Armadura / Escudo',
    colJewel: 'Joya / Accesorio',
    colMaterial: 'Material',
    colItem: 'Objeto',
    colGrade: 'Grado',
    colType: 'Tipo',
    colSlot: 'Slot',
    colCrystallization: 'Cristalización',
    colShots: 'Shots',
    colSa: 'Special Abilities',
    colRecipesObtain: 'Obtención',
    colWeight: 'Peso',
    colBasePrice: 'Precio Base',
    colUsage: 'Uso (Recetas)',
    colObtain: 'Obtención',
    colRecipe: 'Receta',
    colProducedItem: 'Objeto Producido',
    colCraftRate: 'Fabricación',
    colMaterials: 'Materiales',
    colRecipeObtain: 'Obtención de Receta',
    colTools: 'Herramientas',
    colMonster: 'Monstruo',
    colLevel: 'Nivel',
    colLocation: 'Ubicación',
    colNpc: 'NPC',
    colRole: 'Función',
    colServices: 'Servicios y Comercio',
    colRelatedQuests: 'Quests Relacionadas',
    sealedLabel: 'Sealed',
    unsealLabel: 'Unseal',
    close: 'Cerrar',
    filterHero: 'Hero',
    filterHeroTooltip: 'Incluir equipamiento exclusivo de Héroe (Infinity)',
    filterInterlude: 'Interlude',
    filterInterludeTooltip: 'Incluir equipamiento introducido específicamente en Interlude C6',
    retailUnavailable: 'No disponible C6',
    unidentifiedOrigin: 'Origen no identificado',
    workshopLabel: 'Workshop',
    smartFarmLabel: 'Smart Farm',
  },
}

export interface SubtypeFilterOption {
  id: string
  label: Record<EncyclopediaLang, string>
  tooltip: Record<EncyclopediaLang, string>
  iconItemId?: number
  iconKey?: string
  iconUrl?: string
}

export const SOUL_CRYSTAL_COLOR_ICON: Record<'red' | 'green' | 'blue', { itemId: number; icon: string; label: string }> = {
  red: { itemId: 4639, icon: 'etc_crystal_red_i00.png', label: 'Red Soul Crystal' },
  green: { itemId: 4650, icon: 'etc_crystal_green_i00.png', label: 'Green Soul Crystal' },
  blue: { itemId: 4661, icon: 'etc_crystal_blue_i00.png', label: 'Blue Soul Crystal' },
}

export const ENCYCLOPEDIA_SUBTYPE_FILTERS: Partial<Record<EncyclopediaTabId, SubtypeFilterOption[]>> = {
  weapons: [
    {
      id: 'ALL',
      label: { pt: 'Todas', en: 'All', ru: 'Все', es: 'Todas' },
      tooltip: { pt: 'Exibir todos os tipos de armas Interlude C6', en: 'Show all Interlude C6 weapon types', ru: 'Показать все типы оружия C6', es: 'Mostrar todos los tipos de armas C6' },
      iconItemId: 57,
      iconKey: 'etc_pouch_brown_i00.png',
    },
    {
      id: 'SWORD',
      label: { pt: 'Sword', en: 'Sword', ru: 'Мечи', es: 'Espada' },
      tooltip: { pt: 'Espadas de 1 mão (SWORD)', en: 'One-handed Swords (SWORD)', ru: 'Одноручные мечи', es: 'Espadas de 1 mano' },
      iconItemId: 80,
      iconKey: 'weapon_tallum_blade_i00.png',
    },
    {
      id: 'BIGSWORD',
      label: { pt: '2H Sword', en: '2H Sword', ru: 'Двуруч.', es: '2M Esp.' },
      tooltip: { pt: 'Espadas de 2 mãos (BIGSWORD)', en: 'Two-handed Swords (BIGSWORD)', ru: 'Двуручные мечи', es: 'Espadas a 2 manos' },
      iconItemId: 81,
      iconKey: 'weapon_dragon_slayer_i00.png',
    },
    {
      id: 'DAGGER',
      label: { pt: 'Dagger', en: 'Dagger', ru: 'Кинжал', es: 'Daga' },
      tooltip: { pt: 'Adagas (DAGGER)', en: 'Daggers (DAGGER)', ru: 'Кинжалы', es: 'Dagas' },
      iconItemId: 235,
      iconKey: 'weapon_bloody_orchid_i00.png',
    },
    {
      id: 'BOW',
      label: { pt: 'Bow', en: 'Bow', ru: 'Лук', es: 'Arco' },
      tooltip: { pt: 'Arcos (BOW)', en: 'Bows (BOW)', ru: 'Луки', es: 'Arcos' },
      iconItemId: 288,
      iconKey: 'weapon_carnium_bow_i00.png',
    },
    {
      id: 'BLUNT',
      label: { pt: 'Blunt', en: 'Blunt', ru: 'Дубина', es: 'Maza' },
      tooltip: { pt: 'Martelos / Blunts de 1 mão (BLUNT)', en: 'One-handed Blunts / Hammers (BLUNT)', ru: 'Одноручные дубины', es: 'Mazas de 1 mano' },
      iconItemId: 164,
      iconKey: 'weapon_elysian_i00.png',
    },
    {
      id: 'BIGBLUNT',
      label: { pt: 'Staff', en: 'Staff', ru: 'Посох', es: 'Bastón' },
      tooltip: { pt: 'Cajados e Blunts de 2 mãos (BIGBLUNT)', en: 'Two-handed Staves & Blunts (BIGBLUNT)', ru: 'Посохи и двуручные дубины', es: 'Bastones y Mazas 2M' },
      iconItemId: 212,
      iconKey: 'weapon_dasparions_staff_i00.png',
    },
    {
      id: 'POLE',
      label: { pt: 'Polearm', en: 'Polearm', ru: 'Пика', es: 'Lanza' },
      tooltip: { pt: 'Lanças / Polearms (POLE)', en: 'Polearms / Spears (POLE)', ru: 'Пики / Алебарды', es: 'Lanzas / Alabardas' },
      iconItemId: 98,
      iconKey: 'weapon_halbard_i00.png',
    },
    {
      id: 'DUAL',
      label: { pt: 'Dual', en: 'Dual', ru: 'Дуалы', es: 'Duales' },
      tooltip: { pt: 'Espadas Duplas (DUAL)', en: 'Dual Swords (DUAL)', ru: 'Парные мечи', es: 'Espadas Duales' },
      iconItemId: 5233,
      iconKey: 'weapon_dual_sword_i00.png',
    },
    {
      id: 'FIST',
      label: { pt: 'Fist', en: 'Fist', ru: 'Кастет', es: 'Puños' },
      tooltip: { pt: 'Garras e Punhos (DUALFIST / FIST)', en: 'Fists & Claws (DUALFIST / FIST)', ru: 'Кастеты', es: 'Garras y Puños' },
      iconItemId: 269,
      iconKey: 'weapon_blood_tornado_i00.png',
    },
  ],
  armors: [
    {
      id: 'ALL',
      label: { pt: 'Todas', en: 'All', ru: 'Все', es: 'Todas' },
      tooltip: { pt: 'Todas as armaduras e escudos C6', en: 'All C6 armors & shields', ru: 'Вся броня и щиты C6', es: 'Todas las armaduras y escudos C6' },
      iconItemId: 57,
      iconKey: 'etc_pouch_brown_i00.png',
    },
    {
      id: 'HEAVY',
      label: { pt: 'Heavy', en: 'Heavy', ru: 'Тяжелая', es: 'Pesada' },
      tooltip: { pt: 'Armaduras Heavy (Heavy Armor Mastery)', en: 'Heavy Armor (Heavy Armor Mastery)', ru: 'Тяжелая броня', es: 'Armadura Pesada' },
      iconUrl: '/assets/skills/skill0231.png',
    },
    {
      id: 'LIGHT',
      label: { pt: 'Light', en: 'Light', ru: 'Легкая', es: 'Ligera' },
      tooltip: { pt: 'Armaduras Light (Light Armor Mastery)', en: 'Light Armor (Light Armor Mastery)', ru: 'Легкая броня', es: 'Armadura Ligera' },
      iconUrl: '/assets/skills/skill0227.png',
    },
    {
      id: 'MAGIC',
      label: { pt: 'Robe', en: 'Robe', ru: 'Маг.', es: 'Túnica' },
      tooltip: { pt: 'Armaduras Robe (Robe Mastery)', en: 'Robe Armor (Robe Mastery)', ru: 'Магическая броня', es: 'Armadura Robe' },
      iconUrl: '/assets/skills/skill0234.png',
    },
    {
      id: 'SHIELD',
      label: { pt: 'Escudo', en: 'Shield', ru: 'Щит', es: 'Escudo' },
      tooltip: { pt: 'Escudos (lhand)', en: 'Shields (lhand)', ru: 'Щиты', es: 'Escudos' },
      iconItemId: 641,
      iconKey: 'shield_dark_crystal_shield_i00.png',
    },
    {
      id: 'HEAD',
      label: { pt: 'Elmo', en: 'Helmet', ru: 'Шлем', es: 'Yelmo' },
      tooltip: { pt: 'Elmos / Capacetes (head)', en: 'Helmets (head)', ru: 'Шлемы', es: 'Yelmos' },
      iconItemId: 502,
      iconKey: 'armor_helmet_i00.png',
    },
    {
      id: 'GLOVES',
      label: { pt: 'Luvas', en: 'Gloves', ru: 'Перч.', es: 'Guantes' },
      tooltip: { pt: 'Luvas / Manoplas (gloves)', en: 'Gloves / Gauntlets (gloves)', ru: 'Перчатки', es: 'Guantes' },
      iconItemId: 613,
      iconKey: 'armor_gauntlet_i00.png',
    },
    {
      id: 'FEET',
      label: { pt: 'Botas', en: 'Boots', ru: 'Ботинки', es: 'Botas' },
      tooltip: { pt: 'Botas (feet)', en: 'Boots (feet)', ru: 'Ботинки', es: 'Botas' },
      iconItemId: 555,
      iconKey: 'armor_iron_boots_i00.png',
    },
  ],
  sets: [
    {
      id: 'ALL',
      label: { pt: 'Todos', en: 'All', ru: 'Все', es: 'Todos' },
      tooltip: { pt: 'Todos os conjuntos C6', en: 'All C6 armor sets', ru: 'Все сеты C6', es: 'Todos los sets C6' },
      iconItemId: 57,
      iconKey: 'etc_pouch_brown_i00.png',
    },
    {
      id: 'HEAVY',
      label: { pt: 'Heavy', en: 'Heavy', ru: 'Тяжелая', es: 'Pesada' },
      tooltip: { pt: 'Sets Heavy', en: 'Heavy Armor Sets', ru: 'Тяжелые сеты', es: 'Sets Pesados' },
      iconUrl: '/assets/skills/skill0231.png',
    },
    {
      id: 'LIGHT',
      label: { pt: 'Light', en: 'Light', ru: 'Легкая', es: 'Ligera' },
      tooltip: { pt: 'Sets Light', en: 'Light Armor Sets', ru: 'Легкие сеты', es: 'Sets Ligeros' },
      iconUrl: '/assets/skills/skill0227.png',
    },
    {
      id: 'ROBE',
      label: { pt: 'Robe', en: 'Robe', ru: 'Маг.', es: 'Túnica' },
      tooltip: { pt: 'Sets Robe', en: 'Robe Armor Sets', ru: 'Магические сеты', es: 'Sets Robe' },
      iconUrl: '/assets/skills/skill0234.png',
    },
  ],
  jewels: [
    {
      id: 'ALL',
      label: { pt: 'Todas', en: 'All', ru: 'Все', es: 'Todas' },
      tooltip: { pt: 'Todas as joias Interlude C6', en: 'All Interlude C6 jewelry', ru: 'Вся бижутерия C6', es: 'Todas las joyas C6' },
      iconItemId: 57,
      iconKey: 'etc_pouch_brown_i00.png',
    },
    {
      id: 'NECK',
      label: { pt: 'Necklace', en: 'Necklace', ru: 'Ожерелье', es: 'Collar' },
      tooltip: { pt: 'Colares (neck)', en: 'Necklaces (neck)', ru: 'Ожерелья', es: 'Collares' },
      iconItemId: 924,
      iconKey: 'accessary_inferno_necklace_i00.png',
    },
    {
      id: 'EARRING',
      label: { pt: 'Earring', en: 'Earring', ru: 'Серьга', es: 'Pendiente' },
      tooltip: { pt: 'Brincos (rear;lear)', en: 'Earrings (rear;lear)', ru: 'Серьги', es: 'Pendientes' },
      iconItemId: 862,
      iconKey: 'accessary_inferno_earing_i00.png',
    },
    {
      id: 'RING',
      label: { pt: 'Ring', en: 'Ring', ru: 'Кольцо', es: 'Anillo' },
      tooltip: { pt: 'Anéis (rfinger;lfinger)', en: 'Rings (rfinger;lfinger)', ru: 'Кольца', es: 'Anillos' },
      iconItemId: 893,
      iconKey: 'accessary_inferno_ring_i00.png',
    },
  ],
}
