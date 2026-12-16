export type SetsLang = 'pt' | 'en' | 'ru' | 'es'

export function resolveSetsLang(locale: string): SetsLang {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

export interface SetsCopy {
  eyebrow: string
  title: string
  subtitle: string
  searchPlaceholder: string
  searchLabel: string
  clear: string
  quickSim: string
  quickLuxury: string
  quickWorkshop: string
  quickItems: string
  indSets: string
  indGrades: string
  indTypes: string
  indCraftable: string
  catTitle: string
  gradesTitle: string
  heavyTitle: string
  heavyDesc: string
  lightTitle: string
  lightDesc: string
  robeTitle: string
  robeDesc: string
  bossJewelryTitle: string
  bossJewelryDesc: string
  bossJewelrySectionTitle: string
  bossJewelrySectionNote: string
  bossDropSource: string
  openBestiary: string
  openItemWiki: string
  openQuest: string
  showingJewels: string
  allGrades: string
  allTypes: string
  moreFilters: string
  lessFilters: string
  filterCraftable: string
  filterSealed: string
  filterShield: string
  filterEnchant6: string
  clearFilters: string
  showingSets: string
  requiredLevel: string
  piecesCount: string
  optionalShieldTag: string
  pDefBase: string
  totalWeight: string
  setBonus: string
  shieldBonus: string
  enchant6Bonus: string
  viewDetails: string
  compare: string
  planCraft: string
  howToObtain: string
  backToCatalog: string
  tabOverview: string
  tabEquipment: string
  tabCraft: string
  tabEnchant: string
  tabCompare: string
  tabFarm: string
  setCurrent: string
  setDesired: string
  openSimulator: string
  openLuxury: string
  openWorkshop: string
  openMarket: string
  openClan: string
  shareDiscord: string
  openMammon: string
  openMapPopup: string
  sealedStateUnsealed: string
  sealedStateSealed: string
  craftPlannerTitle: string
  craftFullSet: string
  craftIncludeShield: string
  craftDeductOwned: string
  craftDeterministicNote: string
  craftProbabilisticNote: string
  craftMaterialsTitle: string
  craftNoRecipes: string
  enchantNote: string
  enchantBaseLabel: string
  enchantBonusLabel: string
  enchantTargetLabel: string
  compareTitle: string
  compareSelectLabel: string
  compareGain: string
  compareLoss: string
  compareEqual: string
  compareUnavailable: string
  farmTitle: string
  farmNoDrops: string
  techDetailsTitle: string
  noResults: string
  craftableBadge: string
  recipesLinked: string
}

export const SETS_COPY: Record<SetsLang, SetsCopy> = {
  pt: {
    eyebrow: 'LINEAGE II INTERLUDE C6',
    title: 'ARMOR SETS C6 & BOSS JEWELRY',
    subtitle:
      'Conjuntos de armaduras, joias de Boss, atributos, bônus especiais, encantamento e comparador.',
    searchPlaceholder: 'Buscar conjunto, joia de Boss, peça, bônus ou ID C6 (ex: Imperial, Baium, Antharas, STR)...',
    searchLabel: 'Pesquisar conjuntos de armaduras e joias de Boss Interlude C6',
    clear: 'Limpar',
    quickSim: 'Simulador',
    quickLuxury: 'Luxury Shop',
    quickWorkshop: 'Craft Workshop',
    quickItems: 'Itens C6',
    indSets: 'conjuntos validados',
    indGrades: 'grades',
    indTypes: 'tipos',
    indCraftable: 'fabricáveis',
    catTitle: 'Sets & Boss Jewelry',
    gradesTitle: 'Grades C6',
    heavyTitle: 'Heavy Armor Sets',
    heavyDesc: 'Defesa física elevada e resistência em combate',
    lightTitle: 'Light Armor Sets',
    lightDesc: 'Mobilidade, evasão e velocidade de ataque',
    robeTitle: 'Robe Armor Sets',
    robeDesc: 'MP máximo, Casting Spd. e poder mágico',
    bossJewelryTitle: 'Boss Jewelry',
    bossJewelryDesc: 'Joias épicas individuais de Grand Bosses C6',
    bossJewelrySectionTitle: 'Boss Jewelry — Joias Épicas Interlude C6',
    bossJewelrySectionNote: 'Joias individuais de Grand Bosses (sem bônus artificial de conjunto — efeitos verificados do Interlude C6).',
    bossDropSource: 'Drop de Grand Boss',
    openBestiary: 'Ver Boss no Bestiário',
    openItemWiki: 'Ver na Enciclopédia',
    openQuest: 'Quest de Acesso',
    showingJewels: 'joias épicas',
    allGrades: 'Todas',
    allTypes: 'Todos',
    moreFilters: 'Filtros complementares',
    lessFilters: 'Ocultar complementares',
    filterCraftable: 'Fabricáveis',
    filterSealed: 'Seal / Unseal',
    filterShield: 'Bônus de escudo',
    filterEnchant6: 'Bônus +6',
    clearFilters: 'Limpar filtros',
    showingSets: 'sets',
    requiredLevel: 'Nível',
    piecesCount: 'peças obrigatórias',
    optionalShieldTag: '+ Escudo opcional',
    pDefBase: 'P.Def Base',
    totalWeight: 'Peso Total',
    setBonus: 'Bônus do Conjunto',
    shieldBonus: 'Bônus de Escudo',
    enchant6Bonus: 'Bônus Enchant +6',
    viewDetails: 'Ver detalhes',
    compare: 'Comparar',
    planCraft: 'Planejar Craft',
    howToObtain: 'Como obter',
    backToCatalog: '← Voltar ao catálogo de Armor Sets',
    tabOverview: 'Visão geral',
    tabEquipment: 'Equipamentos',
    tabCraft: 'Recipes & Craft',
    tabEnchant: 'Enchant',
    tabCompare: 'Comparador',
    tabFarm: 'Farm & Obtenção',
    setCurrent: 'Definir Set Atual',
    setDesired: 'Definir Set Desejado',
    openSimulator: 'Simular no Simulador C6',
    openLuxury: 'Luxury Shop',
    openWorkshop: 'Craft Workshop',
    openMarket: 'Market Center',
    openClan: 'Clan Tools',
    shareDiscord: 'Compartilhar no Discord',
    openMammon: 'Guia de Mammon',
    openMapPopup: 'Mapa em pop-up',
    sealedStateUnsealed: 'Unsealed (Bônus ativo)',
    sealedStateSealed: 'Sealed (Requer Mammon)',
    craftPlannerTitle: 'Planejar Craft do Set',
    craftFullSet: 'Fabricar conjunto completo',
    craftIncludeShield: 'Incluir escudo opcional',
    craftDeductOwned: 'Descontar peças já possuídas/equipadas',
    craftDeterministicNote: 'Receitas 100% têm custo determinístico por unidade produzida.',
    craftProbabilisticNote: 'Atenção: receitas abaixo de 100% (ex: 60%) são estimativas probabilísticas e não garantem sucesso na primeira tentativa.',
    craftMaterialsTitle: 'Materiais Consolidados',
    craftNoRecipes: 'Este conjunto não possui recipes de fabricação cadastrados na base C6 (obtido por loja, drop ou clã).',
    enchantNote: 'A soma da P.Def das peças não equivale à P.Def final do personagem; use o Simulador C6 para calcular com classe, nível, passivas e buffs.',
    enchantBaseLabel: 'P.Def Base (peças obrigatórias)',
    enchantBonusLabel: 'P.Def Adicional de Enchant C6',
    enchantTargetLabel: 'Meta de Enchant (+0 a +16)',
    compareTitle: 'Comparador de Conjuntos',
    compareSelectLabel: 'Comparar com:',
    compareGain: 'Ganho',
    compareLoss: 'Perda',
    compareEqual: 'Equivalente',
    compareUnavailable: 'Indisponível',
    farmTitle: 'Monstros de Drop & Spoil (Peças e Recipes)',
    farmNoDrops: 'Nenhum drop/spoil direto registrado na base C6 para as peças deste conjunto (verifique Luxury Shop, Mammon ou Clan Hall).',
    techDetailsTitle: 'Detalhes Técnicos & Proveniência (IDs oficiais C6)',
    noResults: 'Nenhum conjunto encontrado com os filtros atuais.',
    craftableBadge: 'Fabricável',
    recipesLinked: 'recipes',
  },
  en: {
    eyebrow: 'LINEAGE II INTERLUDE C6',
    title: 'ARMOR SETS C6 & BOSS JEWELRY',
    subtitle:
      'Armor sets, Boss Jewelry, attributes, special bonuses, enchanting and side-by-side comparator.',
    searchPlaceholder: 'Search set, Boss Jewelry, piece, bonus or C6 ID (e.g. Imperial, Baium, Valakas, STR)...',
    searchLabel: 'Search Interlude C6 armor sets and Boss Jewelry',
    clear: 'Clear',
    quickSim: 'Simulator',
    quickLuxury: 'Luxury Shop',
    quickWorkshop: 'Craft Workshop',
    quickItems: 'Items C6',
    indSets: 'verified sets',
    indGrades: 'grades',
    indTypes: 'types',
    indCraftable: 'craftable',
    catTitle: 'Sets & Boss Jewelry',
    gradesTitle: 'C6 Grades',
    heavyTitle: 'Heavy Armor Sets',
    heavyDesc: 'High physical defense and front-line durability',
    lightTitle: 'Light Armor Sets',
    lightDesc: 'Mobility, evasion and attack speed bonuses',
    robeTitle: 'Robe Armor Sets',
    robeDesc: 'Max MP, Casting Spd. and magic power',
    bossJewelryTitle: 'Boss Jewelry',
    bossJewelryDesc: 'Individual epic jewelry dropped by C6 Grand Bosses',
    bossJewelrySectionTitle: 'Boss Jewelry — Interlude C6 Epic Accessories',
    bossJewelrySectionNote: 'Individual Grand Boss jewels (no artificial set bonuses — verified Interlude C6 passive effects).',
    bossDropSource: 'Grand Boss Drop',
    openBestiary: 'View Boss in Bestiary',
    openItemWiki: 'View in Encyclopedia',
    openQuest: 'Access Quest',
    showingJewels: 'epic jewels',
    allGrades: 'All',
    allTypes: 'All',
    moreFilters: 'Extra filters',
    lessFilters: 'Hide extra filters',
    filterCraftable: 'Craftable',
    filterSealed: 'Seal / Unseal',
    filterShield: 'Shield bonus',
    filterEnchant6: '+6 Bonus',
    clearFilters: 'Clear filters',
    showingSets: 'sets',
    requiredLevel: 'Level',
    piecesCount: 'required pieces',
    optionalShieldTag: '+ Optional shield',
    pDefBase: 'Base P.Def',
    totalWeight: 'Total Weight',
    setBonus: 'Set Bonus',
    shieldBonus: 'Shield Bonus',
    enchant6Bonus: '+6 Enchant Bonus',
    viewDetails: 'View details',
    compare: 'Compare',
    planCraft: 'Plan Craft',
    howToObtain: 'How to Obtain',
    backToCatalog: '← Back to Armor Sets catalog',
    tabOverview: 'Overview',
    tabEquipment: 'Equipment',
    tabCraft: 'Recipes & Craft',
    tabEnchant: 'Enchant',
    tabCompare: 'Comparator',
    tabFarm: 'Farm & Sources',
    setCurrent: 'Set as Current',
    setDesired: 'Set as Target',
    openSimulator: 'Open C6 Simulator',
    openLuxury: 'Luxury Shop',
    openWorkshop: 'Craft Workshop',
    openMarket: 'Market Center',
    openClan: 'Clan Tools',
    shareDiscord: 'Share to Discord',
    openMammon: 'Mammon Guide',
    openMapPopup: 'Map pop-up',
    sealedStateUnsealed: 'Unsealed (Bonus active)',
    sealedStateSealed: 'Sealed (Requires Mammon)',
    craftPlannerTitle: 'Plan Set Craft',
    craftFullSet: 'Craft full set',
    craftIncludeShield: 'Include optional shield',
    craftDeductOwned: 'Deduct owned/equipped pieces',
    craftDeterministicNote: '100% recipes have deterministic material costs per crafted item.',
    craftProbabilisticNote: 'Warning: recipes below 100% (e.g. 60%) are probabilistic estimates and do not guarantee success on the first attempt.',
    craftMaterialsTitle: 'Consolidated Materials',
    craftNoRecipes: 'This set has no crafting recipes in the C6 database (obtained via shop, drop or clan).',
    enchantNote: 'The sum of piece P.Def is not the character final P.Def; use the C6 Simulator to factor class, level, passives and buffs.',
    enchantBaseLabel: 'Base P.Def (required pieces)',
    enchantBonusLabel: 'Additional C6 Enchant P.Def',
    enchantTargetLabel: 'Target Enchant (+0 to +16)',
    compareTitle: 'Armor Set Comparator',
    compareSelectLabel: 'Compare with:',
    compareGain: 'Gain',
    compareLoss: 'Loss',
    compareEqual: 'Equal',
    compareUnavailable: 'Unavailable',
    farmTitle: 'Drop & Spoil Monsters (Pieces & Recipes)',
    farmNoDrops: 'No direct monster drop/spoil registered in C6 for these pieces (check Luxury Shop, Mammon or Clan Hall).',
    techDetailsTitle: 'Detalhes Técnicos & Proveniência (IDs oficiais C6)',
    noResults: 'No armor sets match the current filters.',
    craftableBadge: 'Craftable',
    recipesLinked: 'recipes',
  },
  ru: {
    eyebrow: 'LINEAGE II INTERLUDE C6',
    title: 'ARMOR SETS C6 & BOSS JEWELRY',
    subtitle:
      'Сеты брони, эпическая бижутерия Боссов, характеристики, особые бонусы, заточка и сравнение.',
    searchPlaceholder: 'Поиск сета, эпик бижи, части, бонуса или ID C6 (Imperial, Baium, Valakas)...',
    searchLabel: 'Поиск сетов брони и эпик бижутерии Interlude C6',
    clear: 'Сброс',
    quickSim: 'Симулятор',
    quickLuxury: 'Luxury Shop',
    quickWorkshop: 'Крафт',
    quickItems: 'Предметы C6',
    indSets: 'проверенных сетов',
    indGrades: 'грейдов',
    indTypes: 'типа',
    indCraftable: 'крафтовых',
    catTitle: 'Сеты и Эпик Бижа',
    gradesTitle: 'Грейды C6',
    heavyTitle: 'Heavy Armor Sets',
    heavyDesc: 'Высокая физическая защита и стойкость',
    lightTitle: 'Light Armor Sets',
    lightDesc: 'Мобильность, уклонение и скорость атаки',
    robeTitle: 'Robe Armor Sets',
    robeDesc: 'Запас MP, скорость каста и магия',
    bossJewelryTitle: 'Boss Jewelry',
    bossJewelryDesc: 'Индивидуальная эпическая бижутерия Grand Bosses C6',
    bossJewelrySectionTitle: 'Boss Jewelry — Эпическая бижутерия Interlude C6',
    bossJewelrySectionNote: 'Индивидуальная бижутерия Grand Bosses (без вымышленных сетовых бонусов — точные эффекты C6).',
    bossDropSource: 'Дроп Grand Boss',
    openBestiary: 'Босс в Бестиарии',
    openItemWiki: 'В Энциклопедии',
    openQuest: 'Квест доступа',
    showingJewels: 'эпик бижутерии',
    allGrades: 'Все',
    allTypes: 'Все',
    moreFilters: 'Доп. фильтры',
    lessFilters: 'Скрыть фильтры',
    filterCraftable: 'Крафтовые',
    filterSealed: 'Seal / Unseal',
    filterShield: 'Бонус щита',
    filterEnchant6: 'Бонус +6',
    clearFilters: 'Сбросить фильтры',
    showingSets: 'сетов',
    requiredLevel: 'Уровень',
    piecesCount: 'обяз. частей',
    optionalShieldTag: '+ Щит (опц.)',
    pDefBase: 'Баз. P.Def',
    totalWeight: 'Общий вес',
    setBonus: 'Бонус сета',
    shieldBonus: 'Бонус щита',
    enchant6Bonus: 'Бонус заточки +6',
    viewDetails: 'Подробнее',
    compare: 'Сравнить',
    planCraft: 'План крафта',
    howToObtain: 'Как получить',
    backToCatalog: '← Назад к каталогу сетов',
    tabOverview: 'Обзор',
    tabEquipment: 'Экипировка',
    tabCraft: 'Рецепты и Крафт',
    tabEnchant: 'Заточка',
    tabCompare: 'Сравнение',
    tabFarm: 'Фарм и Добыча',
    setCurrent: 'Текущий сет',
    setDesired: 'Целевой сет',
    openSimulator: 'Симулятор C6',
    openLuxury: 'Luxury Shop',
    openWorkshop: 'Craft Workshop',
    openMarket: 'Market Center',
    openClan: 'Clan Tools',
    shareDiscord: 'В Discord',
    openMammon: 'Гайд Маммона',
    openMapPopup: 'Карта',
    sealedStateUnsealed: 'Распечатан (Бонус активен)',
    sealedStateSealed: 'Запечатан (Маммон)',
    craftPlannerTitle: 'План крафта сета',
    craftFullSet: 'Крафтить весь сет',
    craftIncludeShield: 'Включить щит',
    craftDeductOwned: 'Вычесть имеющиеся части',
    craftDeterministicNote: 'Рецепты 100% имеют точный расход материалов.',
    craftProbabilisticNote: 'Внимание: рецепты ниже 100% (напр. 60%) являются вероятностной оценкой.',
    craftMaterialsTitle: 'Сводные материалы',
    craftNoRecipes: 'Для этого сета нет рецептов крафта в базе C6.',
    enchantNote: 'Сумма P.Def частей не равна итоговой P.Def персонажа; используйте Симулятор C6.',
    enchantBaseLabel: 'Базовая P.Def (обяз. части)',
    enchantBonusLabel: 'Доп. P.Def от заточки C6',
    enchantTargetLabel: 'Цель заточки (+0..+16)',
    compareTitle: 'Сравнение сетов',
    compareSelectLabel: 'Сравнить с:',
    compareGain: 'Плюс',
    compareLoss: 'Минус',
    compareEqual: 'Равно',
    compareUnavailable: 'Нет данных',
    farmTitle: 'Монстры (Drop & Spoil)',
    farmNoDrops: 'Прямой дроп/спойл не найден в базе C6.',
    techDetailsTitle: 'Технические детали и происхождение (официальные ID C6)',
    noResults: 'Сеты по текущим фильтрам не найдены.',
    craftableBadge: 'Крафт',
    recipesLinked: 'рецептов',
  },
  es: {
    eyebrow: 'LINEAGE II INTERLUDE C6',
    title: 'ARMOR SETS C6 & BOSS JEWELRY',
    subtitle:
      'Conjuntos de armaduras, joyas de Boss, atributos, bonos especiales, encantamiento y comparador.',
    searchPlaceholder: 'Buscar set, joya de Boss, pieza, bono o ID C6 (ej: Imperial, Baium, Valakas)...',
    searchLabel: 'Buscar conjuntos de armaduras y joyas de Boss Interlude C6',
    clear: 'Limpiar',
    quickSim: 'Simulador',
    quickLuxury: 'Luxury Shop',
    quickWorkshop: 'Craft Workshop',
    quickItems: 'Objetos C6',
    indSets: 'sets validados',
    indGrades: 'grados',
    indTypes: 'tipos',
    indCraftable: 'fabricables',
    catTitle: 'Sets y Boss Jewelry',
    gradesTitle: 'Grados C6',
    heavyTitle: 'Heavy Armor Sets',
    heavyDesc: 'Alta defensa física y resistencia',
    lightTitle: 'Light Armor Sets',
    lightDesc: 'Movilidad, evasión y velocidad de ataque',
    robeTitle: 'Robe Armor Sets',
    robeDesc: 'MP máximo, Casting Spd. y poder mágico',
    bossJewelryTitle: 'Boss Jewelry',
    bossJewelryDesc: 'Joyas épicas individuales de Grand Bosses C6',
    bossJewelrySectionTitle: 'Boss Jewelry — Joyas Épicas Interlude C6',
    bossJewelrySectionNote: 'Joyas individuales de Grand Bosses (sin bonos artificiales de set — efectos verificados C6).',
    bossDropSource: 'Drop de Grand Boss',
    openBestiary: 'Ver Boss en Bestiario',
    openItemWiki: 'Ver en Enciclopedia',
    openQuest: 'Quest de Acceso',
    showingJewels: 'joyas épicas',
    allGrades: 'Todos',
    allTypes: 'Todos',
    moreFilters: 'Filtros extra',
    lessFilters: 'Ocultar extra',
    filterCraftable: 'Fabricables',
    filterSealed: 'Seal / Unseal',
    filterShield: 'Bono de escudo',
    filterEnchant6: 'Bono +6',
    clearFilters: 'Limpiar filtros',
    showingSets: 'sets',
    requiredLevel: 'Nivel',
    piecesCount: 'piezas obligatorias',
    optionalShieldTag: '+ Escudo opcional',
    pDefBase: 'P.Def Base',
    totalWeight: 'Peso Total',
    setBonus: 'Bono del Set',
    shieldBonus: 'Bono de Escudo',
    enchant6Bonus: 'Bono Enchant +6',
    viewDetails: 'Ver detalles',
    compare: 'Comparar',
    planCraft: 'Planear Craft',
    howToObtain: 'Cómo obtener',
    backToCatalog: '← Volver al catálogo de Armor Sets',
    tabOverview: 'Resumen',
    tabEquipment: 'Equipamiento',
    tabCraft: 'Recetas y Craft',
    tabEnchant: 'Enchant',
    tabCompare: 'Comparador',
    tabFarm: 'Farm y Obtención',
    setCurrent: 'Set Actual',
    setDesired: 'Set Deseado',
    openSimulator: 'Simulador C6',
    openLuxury: 'Luxury Shop',
    openWorkshop: 'Craft Workshop',
    openMarket: 'Market Center',
    openClan: 'Clan Tools',
    shareDiscord: 'Compartir en Discord',
    openMammon: 'Guía de Mammon',
    openMapPopup: 'Mapa emergente',
    sealedStateUnsealed: 'Unsealed (Bono activo)',
    sealedStateSealed: 'Sealed (Requiere Mammon)',
    craftPlannerTitle: 'Planear Craft del Set',
    craftFullSet: 'Fabricar set completo',
    craftIncludeShield: 'Incluir escudo opcional',
    craftDeductOwned: 'Descontar piezas poseídas/equipadas',
    craftDeterministicNote: 'Recetas 100% tienen costo determinístico por unidad.',
    craftProbabilisticNote: 'Aviso: recetas menores al 100% (ej. 60%) son estimaciones probabilísticas.',
    craftMaterialsTitle: 'Materiales Consolidados',
    craftNoRecipes: 'Este set no tiene recetas de fabricación en la base C6.',
    enchantNote: 'La suma de P.Def de las piezas no equivale a la P.Def final del personaje; usa el Simulador C6.',
    enchantBaseLabel: 'P.Def Base (piezas obligatorias)',
    enchantBonusLabel: 'P.Def Adicional por Enchant C6',
    enchantTargetLabel: 'Meta de Enchant (+0 a +16)',
    compareTitle: 'Comparador de Sets',
    compareSelectLabel: 'Comparar con:',
    compareGain: 'Ganancia',
    compareLoss: 'Pérdida',
    compareEqual: 'Equivalente',
    compareUnavailable: 'No disponible',
    farmTitle: 'Monstruos de Drop y Spoil',
    farmNoDrops: 'Sin drop/spoil directo registrado en C6 para este set.',
    techDetailsTitle: 'Detalles Técnicos y Procedencia (IDs oficiales C6)',
    noResults: 'No se encontraron sets con los filtros actuales.',
    craftableBadge: 'Fabricable',
    recipesLinked: 'recetas',
  },
}
