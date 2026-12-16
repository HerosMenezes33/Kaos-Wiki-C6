import { Fragment, useEffect, useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { ContextualShowcase, LUXURY_SHOP_SHOWCASE_ITEMS } from '../../components/ContextualShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  ContextualToolsCell,
  CrystalAmount,
  CrystallizationCell,
  FilterPaginationBar,
  KaosItemCell,
  KaosItemTable,
  KaosPaginationBar,
  VisualCategoryFilterStrip,
  type VisualCategoryFilterOption,
} from '../../components/tables/KaosItemTableKit'
import { CurrencyValue } from '../../components/visual/CurrencyValue'
import { CompactGradeFilterBar, GradeBadge, ItemIcon, type GradeKey } from '../../components/visual/KaosVisualKit'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { formatEquipmentSubtitle } from '../../lib/itemClassificationLabels'
import { getItemCrystallizationC6, getItemRecipesC6 } from '../../lib/itemRelationshipsC6'
import { useToast } from '../../lib/toastContext'

interface LuxuryProduct {
  itemId: number
  slug: string
  name: string
  type: string
  grade: string
  category: 'weapon' | 'heavy' | 'light' | 'robe' | 'shield' | 'accessory' | 'soul_crystal'
  weaponType: string | null
  armorType: string | null
  bodypart: string | null
  weight: number
  crystalCount?: number
  pAtk: number
  mAtk: number
  pDef: number
  mDef: number
  rCrit: number
  pAtkSpd: number
  sDef: number
  iconName: string | null
  crystalsB: number
  crystalsC: number
  crystalsD: number
  vendorNpcId: number
  vendorNpcName: string
  vendorLocation: string
  vendorCoords: { x: number; y: number; z: number }
  multisellId: number
  chronicle: string
  source: string
}

interface CartEntry {
  itemId: number
  qty: number
}

interface CalculatorPersist {
  priceB: string
  priceC: string
  priceD: string
  ownedB: string
  ownedC: string
  ownedD: string
  marketPrice: string
}

const CART_STORAGE_KEY = 'kaos-wiki:luxury-cart:v1'
const CALC_STORAGE_KEY = 'kaos-wiki:luxury-calc:v1'

function loadCart(): CartEntry[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as CartEntry[]) : []
  } catch {
    return []
  }
}

function loadCalc(): CalculatorPersist {
  const empty: CalculatorPersist = {
    priceB: '',
    priceC: '',
    priceD: '',
    ownedB: '0',
    ownedC: '0',
    ownedD: '0',
    marketPrice: '',
  }
  try {
    const raw = window.localStorage.getItem(CALC_STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<CalculatorPersist>
    return {
      priceB: typeof parsed.priceB === 'string' ? parsed.priceB : '',
      priceC: typeof parsed.priceC === 'string' ? parsed.priceC : '',
      priceD: typeof parsed.priceD === 'string' ? parsed.priceD : '',
      ownedB: typeof parsed.ownedB === 'string' ? parsed.ownedB : '0',
      ownedC: typeof parsed.ownedC === 'string' ? parsed.ownedC : '0',
      ownedD: typeof parsed.ownedD === 'string' ? parsed.ownedD : '0',
      marketPrice: typeof parsed.marketPrice === 'string' ? parsed.marketPrice : '',
    }
  } catch {
    return empty
  }
}

const LUXURY_COPY: Record<
  ShortLang,
  {
    calcEyebrow: string
    calcReset: string
    openMapBtn: string
    setsLinkBtn: string
    unitPriceLabel: string
    unitPricePlaceholder: string
    stockLabel: string
    stockValueLabel: string
    marketTitle: string
    marketInputLabel: string
    marketInputPlaceholder: string
    realCostLabel: string
    crystRecoveryLabel: string
    crystNetLabel: string
    savingsLabel: string
    lossLabel: string
    awaitingQuote: string
    weightLabel: string
    qtyLabel: string
    searchPlaceholder: string
    loading: string
    empty: string
    colItem: string
    colGrade: string
    colCost: string
    colAdena: string
    colCryst: string
    colRecovered: string
    colVendor: string
    colTools: string
    colAction: string
    addList: string
    addListLong: string
    openVendorMap: string
    openEncyclopedia: string
    shoppingList: string
    copy: string
    clear: string
    emptyCart: string
    missing: string
    totalAdena: string
    enterQuotes: string
    categories: Record<'all' | LuxuryProduct['category'], string>
  }
> = {
  pt: {
    calcEyebrow: 'CALCULADORA DE CRISTAIS & COMPARAÇÃO DE MERCADO (INTERLUDE C6)',
    calcReset: 'Zerar valores',
    openMapBtn: 'Mapa Giran',
    setsLinkBtn: 'Armor Sets C6',
    unitPriceLabel: 'Preço unitário (Adena)',
    unitPricePlaceholder: 'Cotação do servidor',
    stockLabel: 'Estoque disponível',
    stockValueLabel: 'Valor em estoque',
    marketTitle: 'Comparação de Mercado',
    marketInputLabel: 'Preço no mercado (Adena)',
    marketInputPlaceholder: 'Valor pedido por jogadores',
    realCostLabel: 'Custo real (Luxury)',
    crystRecoveryLabel: 'Retorno cristalizando',
    crystNetLabel: 'Saldo cristalizando',
    savingsLabel: 'Economia na Luxury',
    lossLabel: 'Mais caro na Luxury',
    awaitingQuote: 'Informe a cotação dos cristais',
    weightLabel: 'Peso',
    qtyLabel: 'Qtd.',
    searchPlaceholder: 'Buscar produto, NPC ou ID…',
    loading: 'Carregando catálogo Luxury Shop Interlude C6…',
    empty: 'Nenhum produto encontrado nesta categoria para o Interlude C6.',
    colItem: 'Item',
    colGrade: 'Grade',
    colCost: 'Custo (Cristais)',
    colAdena: 'Custo (Adena)',
    colCryst: 'Cristalização',
    colRecovered: 'Valor Recuperado',
    colVendor: 'Vendedor',
    colTools: 'Ferramentas',
    colAction: 'Lista',
    addList: '+ Lista',
    addListLong: '+ Adicionar à Lista de Compras',
    openVendorMap: 'Abrir Vendedor no Mapa',
    openEncyclopedia: 'Ver na Enciclopédia →',
    shoppingList: 'Lista de Compras',
    copy: 'Copiar',
    clear: 'Limpar',
    emptyCart: 'Adicione produtos da tabela para consolidar cristais necessários, faltantes e custo total.',
    missing: 'faltam',
    totalAdena: 'Total em Adena',
    enterQuotes: 'Informe as cotações dos cristais acima',
    categories: {
      all: 'Todos',
      weapon: 'Armas',
      heavy: 'Heavy Armor',
      light: 'Light Armor',
      robe: 'Robes',
      shield: 'Escudos',
      accessory: 'Acessórios',
      soul_crystal: 'Soul Crystals',
    },
  },
  en: {
    calcEyebrow: 'CRYSTAL CALCULATOR & MARKET COMPARISON (INTERLUDE C6)',
    calcReset: 'Reset values',
    openMapBtn: 'Giran Map',
    setsLinkBtn: 'Armor Sets C6',
    unitPriceLabel: 'Unit price (Adena)',
    unitPricePlaceholder: 'Server market price',
    stockLabel: 'Available stock',
    stockValueLabel: 'Total stock value',
    marketTitle: 'Market Comparison',
    marketInputLabel: 'Player market price (Adena)',
    marketInputPlaceholder: 'Market asking price',
    realCostLabel: 'Real Luxury cost',
    crystRecoveryLabel: 'Crystallization value',
    crystNetLabel: 'Crystallization net',
    savingsLabel: 'Luxury savings',
    lossLabel: 'More expensive in Luxury',
    awaitingQuote: 'Enter crystal prices',
    weightLabel: 'Weight',
    qtyLabel: 'Qty.',
    searchPlaceholder: 'Search item, NPC or ID…',
    loading: 'Loading Interlude C6 Luxury Shop catalog…',
    empty: 'No products found in this category for Interlude C6.',
    colItem: 'Item',
    colGrade: 'Grade',
    colCost: 'Cost (Crystals)',
    colAdena: 'Cost (Adena)',
    colCryst: 'Crystallization',
    colRecovered: 'Recovered Value',
    colVendor: 'Vendor',
    colTools: 'Tools',
    colAction: 'List',
    addList: '+ List',
    addListLong: '+ Add to Shopping List',
    openVendorMap: 'Open Vendor on Map',
    openEncyclopedia: 'View in Encyclopedia →',
    shoppingList: 'Shopping List',
    copy: 'Copy',
    clear: 'Clear',
    emptyCart: 'Add items from the table to consolidate required crystals, deficit and total cost.',
    missing: 'missing',
    totalAdena: 'Total in Adena',
    enterQuotes: 'Enter crystal quotes above',
    categories: {
      all: 'All',
      weapon: 'Weapons',
      heavy: 'Heavy Armor',
      light: 'Light Armor',
      robe: 'Robes',
      shield: 'Shields',
      accessory: 'Accessories',
      soul_crystal: 'Soul Crystals',
    },
  },
  ru: {
    calcEyebrow: 'КАЛЬКУЛЯТОР КРИСТАЛЛОВ И СРАВНЕНИЕ С РЫНКОМ (INTERLUDE C6)',
    calcReset: 'Сбросить',
    openMapBtn: 'Карта Гирана',
    setsLinkBtn: 'Сеты брони C6',
    unitPriceLabel: 'Цена за шт. (Адена)',
    unitPricePlaceholder: 'Цена на сервере',
    stockLabel: 'В наличии',
    stockValueLabel: 'Стоимость запаса',
    marketTitle: 'Сравнение с рынком',
    marketInputLabel: 'Рыночная цена (Адена)',
    marketInputPlaceholder: 'Цена у игроков',
    realCostLabel: 'Реальная цена (Luxury)',
    crystRecoveryLabel: 'Возврат с кристаллов',
    crystNetLabel: 'Баланс кристаллизации',
    savingsLabel: 'Экономия в Luxury',
    lossLabel: 'Дороже в Luxury',
    awaitingQuote: 'Укажите цены кристаллов',
    weightLabel: 'Вес',
    qtyLabel: 'Кол-во',
    searchPlaceholder: 'Поиск товара, NPC или ID…',
    loading: 'Загрузка каталога Luxury Shop Interlude C6…',
    empty: 'Товары в этой категории не найдены.',
    colItem: 'Предмет',
    colGrade: 'Грейд',
    colCost: 'Цена (Кристаллы)',
    colAdena: 'Цена (Адена)',
    colCryst: 'Кристаллизация',
    colRecovered: 'Возврат',
    colVendor: 'Торговец',
    colTools: 'Инструменты',
    colAction: 'Список',
    addList: '+ В список',
    addListLong: '+ Добавить в список покупок',
    openVendorMap: 'Открыть торговца на карте',
    openEncyclopedia: 'Открыть в Энциклопедии →',
    shoppingList: 'Список покупок',
    copy: 'Копировать',
    clear: 'Очистить',
    emptyCart: 'Добавьте товары из таблицы для расчёта кристаллов и общей стоимости.',
    missing: 'не хватает',
    totalAdena: 'Итого в Адене',
    enterQuotes: 'Укажите цены кристаллов выше',
    categories: {
      all: 'Все',
      weapon: 'Оружие',
      heavy: 'Heavy Броня',
      light: 'Light Броня',
      robe: 'Робы',
      shield: 'Щиты',
      accessory: 'Бижутерия',
      soul_crystal: 'Soul Crystals',
    },
  },
  es: {
    calcEyebrow: 'CALCULADORA DE CRISTALES Y COMPARACIÓN DE MERCADO (INTERLUDE C6)',
    calcReset: 'Reiniciar valores',
    openMapBtn: 'Mapa Giran',
    setsLinkBtn: 'Armor Sets C6',
    unitPriceLabel: 'Precio unitario (Adena)',
    unitPricePlaceholder: 'Precio del servidor',
    stockLabel: 'Stock disponible',
    stockValueLabel: 'Valor en stock',
    marketTitle: 'Comparación de Mercado',
    marketInputLabel: 'Precio de mercado (Adena)',
    marketInputPlaceholder: 'Valor de jugadores',
    realCostLabel: 'Costo real (Luxury)',
    crystRecoveryLabel: 'Retorno cristalizando',
    crystNetLabel: 'Balance cristalizando',
    savingsLabel: 'Ahorro en Luxury',
    lossLabel: 'Más caro en Luxury',
    awaitingQuote: 'Ingresa precios de cristales',
    weightLabel: 'Peso',
    qtyLabel: 'Cant.',
    searchPlaceholder: 'Buscar producto, NPC o ID…',
    loading: 'Cargando catálogo Luxury Shop Interlude C6…',
    empty: 'No se encontraron productos en esta categoría.',
    colItem: 'Objeto',
    colGrade: 'Grado',
    colCost: 'Costo (Cristales)',
    colAdena: 'Costo (Adena)',
    colCryst: 'Cristalización',
    colRecovered: 'Valor Recuperado',
    colVendor: 'Vendedor',
    colTools: 'Herramientas',
    colAction: 'Lista',
    addList: '+ Lista',
    addListLong: '+ Añadir a la Lista de Compras',
    openVendorMap: 'Abrir Vendedor en el Mapa',
    openEncyclopedia: 'Ver en Enciclopedia →',
    shoppingList: 'Lista de Compras',
    copy: 'Copiar',
    clear: 'Limpiar',
    emptyCart: 'Añade productos de la tabla para consolidar cristales necesarios, faltantes y costo total.',
    missing: 'faltan',
    totalAdena: 'Total en Adena',
    enterQuotes: 'Ingresa precios de cristales arriba',
    categories: {
      all: 'Todos',
      weapon: 'Armas',
      heavy: 'Heavy Armor',
      light: 'Light Armor',
      robe: 'Robes',
      shield: 'Escudos',
      accessory: 'Accesorios',
      soul_crystal: 'Soul Crystals',
    },
  },
}

interface LuxuryShopProps {
  onNavigate: (to: string) => void
}

export function LuxuryShop({ onNavigate }: LuxuryShopProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const copy = LUXURY_COPY[lang]
  const { pushToast } = useToast()

  const [products, setProducts] = useState<LuxuryProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<'all' | LuxuryProduct['category']>('all')
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'B' | 'C' | 'D' | 'NG'>('ALL')
  const [query, setQuery] = useState('')
  const [sortCol, setSortCol] = useState<'name' | 'grade' | 'cost' | 'crystal'>('grade')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [shoppingListOpen, setShoppingListOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)

  useEffect(() => {
    if (!detailModalOpen && !shoppingListOpen) return
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setDetailModalOpen(false)
        setShoppingListOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detailModalOpen, shoppingListOpen])

  const openItemDetail = (itemId: number) => {
    setSelectedId(itemId)
    setDetailModalOpen(true)
  }

  // Calculator inputs (empty by default, persisted in localStorage — NEVER invent server prices!)
  const [calcState, setCalcState] = useState<CalculatorPersist>(loadCalc)
  const [calcQty, setCalcQty] = useState<number>(1)
  const [cart, setCart] = useState<CartEntry[]>(loadCart)

  const updateCalc = (field: keyof CalculatorPersist, value: string) => {
    setCalcState((prev) => ({ ...prev, [field]: value }))
  }

  const resetCalc = () => {
    setCalcState({
      priceB: '',
      priceC: '',
      priceD: '',
      ownedB: '0',
      ownedC: '0',
      ownedD: '0',
      marketPrice: '',
    })
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(CALC_STORAGE_KEY, JSON.stringify(calcState))
    } catch {
      // ignore
    }
  }, [calcState])

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // ignore
    }
  }, [cart])

  useEffect(() => {
    let active = true
    fetch('/api/v1/interlude/luxury-shop')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; items?: LuxuryProduct[] } | null) => {
        if (!active) return
        const list = data?.items ?? []
        setProducts(list)
        if (list.length > 0) setSelectedId((cur) => cur ?? list[0].itemId)
        setLoading(false)
      })
      .catch(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const pB = Number(calcState.priceB) > 0 ? Number(calcState.priceB) : null
  const pC = Number(calcState.priceC) > 0 ? Number(calcState.priceC) : null
  const pD = Number(calcState.priceD) > 0 ? Number(calcState.priceD) : null
  const ownedBNum = Math.max(0, Number(calcState.ownedB) || 0)
  const ownedCNum = Math.max(0, Number(calcState.ownedC) || 0)
  const ownedDNum = Math.max(0, Number(calcState.ownedD) || 0)

  const stockValB = pB !== null ? Math.round(ownedBNum * pB) : null
  const stockValC = pC !== null ? Math.round(ownedCNum * pC) : null
  const stockValD = pD !== null ? Math.round(ownedDNum * pD) : null

  const getCrystalUnitPrice = (grade?: string | null): number | null => {
    const g = String(grade || '').toUpperCase()
    if (g === 'B') return pB
    if (g === 'C') return pC
    if (g === 'D') return pD
    return null
  }

  const calcItemAdena = (item: LuxuryProduct): number | null => {
    if (item.crystalsB > 0 && pB === null) return null
    if (item.crystalsC > 0 && pC === null) return null
    if (item.crystalsD > 0 && pD === null) return null
    if (item.crystalsB === 0 && item.crystalsC === 0 && item.crystalsD === 0) return null
    return item.crystalsB * (pB ?? 0) + item.crystalsC * (pC ?? 0) + item.crystalsD * (pD ?? 0)
  }

  const calcRecoveredValue = (item: LuxuryProduct): number | null => {
    const cry = getItemCrystallizationC6(item.itemId, item.crystalCount, item.grade)
    if (!cry) return null
    const unit = getCrystalUnitPrice(cry.grade)
    if (unit === null) return null
    return Math.round(cry.count * unit)
  }

  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = { all: products.length }
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1
    }
    return counts
  }, [products])

  const visualFilterOptions = useMemo<VisualCategoryFilterOption[]>(
    () => [
      { id: 'all', label: copy.categories.all, iconFile: 'etc_pouch_brown_i00.png', count: countsByCategory.all ?? 0 },
      { id: 'weapon', label: copy.categories.weapon, iconFile: 'weapon_samurai_longsword_i00.png', canonicalId: 2626, count: countsByCategory.weapon ?? 0 },
      { id: 'heavy', label: copy.categories.heavy, iconFile: 'skill0231.png', iconUrl: '/assets/skills/skill0231.png', canonicalId: 231, iconEntityKind: 'skill', count: countsByCategory.heavy ?? 0 },
      { id: 'light', label: copy.categories.light, iconFile: 'skill0227.png', iconUrl: '/assets/skills/skill0227.png', canonicalId: 227, iconEntityKind: 'skill', count: countsByCategory.light ?? 0 },
      { id: 'robe', label: copy.categories.robe, iconFile: 'skill0234.png', iconUrl: '/assets/skills/skill0234.png', canonicalId: 234, iconEntityKind: 'skill', count: countsByCategory.robe ?? 0 },
      { id: 'shield', label: copy.categories.shield, iconFile: 'shield_doom_shield_i00.png', canonicalId: 110, count: countsByCategory.shield ?? 0 },
      { id: 'accessory', label: copy.categories.accessory, iconFile: 'accessary_ring_of_black_ore_i00.png', canonicalId: 895, count: countsByCategory.accessory ?? 0 },
      { id: 'soul_crystal', label: copy.categories.soul_crystal, iconFile: 'etc_crystal_red_i00.png', canonicalId: 4639, count: countsByCategory.soul_crystal ?? 0 },
    ],
    [copy.categories, countsByCategory],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const gradeRank: Record<string, number> = { S: 6, A: 5, B: 4, C: 3, D: 2, NG: 1, NONE: 1 }
    const catRank: Record<LuxuryProduct['category'], number> = {
      weapon: 1,
      heavy: 2,
      light: 3,
      robe: 4,
      shield: 5,
      accessory: 6,
      soul_crystal: 7,
    }
    const mult = sortDir === 'asc' ? 1 : -1
    return products
      .filter((p) => {
        if (category !== 'all' && p.category !== category) return false
        if (gradeFilter !== 'ALL') {
          const g = String(p.grade || 'NG').toUpperCase()
          const norm = g === 'NONE' || !g ? 'NG' : g
          if (norm !== gradeFilter) return false
        }
        if (q && !`${p.name} ${p.itemId} ${p.vendorNpcName} ${p.grade}`.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => {
        if (sortCol === 'name') return a.name.localeCompare(b.name) * mult
        if (sortCol === 'cost') {
          const ca = a.crystalsB * 10000 + a.crystalsC * 100 + a.crystalsD
          const cb = b.crystalsB * 10000 + b.crystalsC * 100 + b.crystalsD
          return (ca - cb) * mult
        }
        if (sortCol === 'crystal') {
          const xa = getItemCrystallizationC6(a.itemId, a.crystalCount, a.grade)?.count ?? 0
          const xb = getItemCrystallizationC6(b.itemId, b.crystalCount, b.grade)?.count ?? 0
          return (xa - xb) * mult
        }
        const ga = gradeRank[a.grade] || 0
        const gb = gradeRank[b.grade] || 0
        if (ga !== gb) return (ga - gb) * mult
        const ca = catRank[a.category] || 99
        const cb = catRank[b.category] || 99
        if (ca !== cb) return ca - cb
        return a.name.localeCompare(b.name)
      })
  }, [products, category, gradeFilter, query, sortCol, sortDir])

  const groupTotals = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of filtered) {
      const key = `${p.grade}::${p.category}`
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [filtered])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  )

  useEffect(() => {
    if (page > totalPages) setPage(1)
  }, [page, totalPages])

  const selected = useMemo(
    () => products.find((p) => p.itemId === selectedId) ?? filtered[0] ?? null,
    [products, filtered, selectedId],
  )

  const toggleSort = (col: 'name' | 'grade' | 'cost' | 'crystal') => {
    setPage(1)
    if (sortCol === col) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    else {
      setSortCol(col)
      setSortDir(col === 'name' ? 'asc' : 'desc')
    }
  }

  const addToCart = (itemId: number) => {
    setCart((cur) => {
      const existing = cur.find((c) => c.itemId === itemId)
      if (existing) return cur.map((c) => (c.itemId === itemId ? { ...c, qty: c.qty + 1 } : c))
      return [...cur, { itemId, qty: 1 }]
    })
    pushToast('Item adicionado à lista de compras da Luxury Shop.', { tone: 'success' })
  }

  const updateCartQty = (itemId: number, qty: number) => {
    if (qty <= 0) {
      setCart((cur) => cur.filter((c) => c.itemId !== itemId))
    } else {
      setCart((cur) => cur.map((c) => (c.itemId === itemId ? { ...c, qty } : c)))
    }
  }

  const cartSummary = useMemo(() => {
    let totalB = 0
    let totalC = 0
    let totalD = 0
    const detailed: Array<{ product: LuxuryProduct; qty: number }> = []
    for (const entry of cart) {
      const prod = products.find((p) => p.itemId === entry.itemId)
      if (!prod) continue
      detailed.push({ product: prod, qty: entry.qty })
      totalB += prod.crystalsB * entry.qty
      totalC += prod.crystalsC * entry.qty
      totalD += prod.crystalsD * entry.qty
    }
    const missingB = Math.max(0, totalB - ownedBNum)
    const missingC = Math.max(0, totalC - ownedCNum)
    const missingD = Math.max(0, totalD - ownedDNum)
    const adenaComplete =
      (totalB === 0 || pB !== null) && (totalC === 0 || pC !== null) && (totalD === 0 || pD !== null)
    const totalAdena = adenaComplete ? totalB * (pB ?? 0) + totalC * (pC ?? 0) + totalD * (pD ?? 0) : null
    return { detailed, totalB, totalC, totalD, missingB, missingC, missingD, totalAdena }
  }, [cart, products, ownedBNum, ownedCNum, ownedDNum, pB, pC, pD])

  const copyShoppingList = async () => {
    const lines = [
      'KAOS WIKI — Lista de Compras Luxury Shop (Giran · Interlude C6)',
      ...cartSummary.detailed.map(
        ({ product, qty }) =>
          `- ${qty}× ${product.name} (${product.crystalsB ? `${product.crystalsB * qty}× Crystal B ` : ''}${product.crystalsC ? `${product.crystalsC * qty}× Crystal C ` : ''}${product.crystalsD ? `${product.crystalsD * qty}× Crystal D` : ''})`,
      ),
      `Totais: Crystal B=${cartSummary.totalB}, Crystal C=${cartSummary.totalC}, Crystal D=${cartSummary.totalD}`,
      ...(cartSummary.totalAdena !== null ? [`Custo estimado (preços informados): ${cartSummary.totalAdena.toLocaleString(locale)} Adena`] : []),
    ].join('\n')
    try {
      await navigator.clipboard?.writeText(lines)
      pushToast('Lista de compras copiada para a área de transferência.', { tone: 'info' })
    } catch {
      pushToast('Não foi possível copiar automaticamente neste navegador.', { tone: 'warning' })
    }
  }

  const selectedUnitAdena = selected ? calcItemAdena(selected) : null
  const selectedTotalAdena = selectedUnitAdena !== null ? selectedUnitAdena * calcQty : null
  const selectedRecoveredAdena = selected ? calcRecoveredValue(selected) : null
  const marketNum = Number(calcState.marketPrice) > 0 ? Number(calcState.marketPrice) : null
  const marketDiff = selectedTotalAdena !== null && marketNum !== null ? marketNum * calcQty - selectedTotalAdena : null

  const countsByGrade = useMemo(() => {
    const out: Record<'ALL' | 'B' | 'C' | 'D' | 'NG', number> = { ALL: 0, B: 0, C: 0, D: 0, NG: 0 }
    for (const p of products) {
      if (category !== 'all' && p.category !== category) continue
      out.ALL++
      const g = (p.grade || 'NG').toUpperCase()
      if (g === 'B' || g === 'C' || g === 'D' || g === 'NG') out[g]++
    }
    return out
  }, [products, category])

  return (
    <div className="companion-page" id="catalogo" data-standard="KAOS-Calculator-UIUX-Standard">
      <GlobalContextualHeroHeader
        ariaLabel="Luxury Shop — Giran Castle Town"
        eyebrow="LINEAGE II INTERLUDE C6 · GIRAN CASTLE TOWN"
        title="LUXURY SHOP"
        description="Catálogo oficial de Trader Galladucci e Trader Alexandria com custos reais em Cristais C/D, calculadora econômica e lista de compras."
        searchPlaceholder={copy.searchPlaceholder}
        searchInputId="kaos-luxury-hero-search"
        searchLabel="Buscar produto na Luxury Shop"
        enableGlobalWikiSearch
        onSearchSubmit={(val) => onNavigate(`/search/${encodeURIComponent(val)}`)}
        quickLinks={[
          { label: copy.setsLinkBtn, href: '/sets', primary: true },
          { label: 'Enciclopédia C6', href: '/encyclopedia' },
          { label: 'Craft Workshop', href: '/workshop' },
          { label: copy.openMapBtn, href: '/map/giran' },
        ]}
        quickLinksAriaLabel="Atalhos relacionados à Luxury Shop"
        onNavigate={onNavigate}
        backgroundSrc="/assets/hero-banners/hero-luxury.webp"
        backgroundPosition="center 24%"
        scrimOpacity={0.72}
        rightPanelSlot={
          <ContextualShowcase
            items={LUXURY_SHOP_SHOWCASE_ITEMS}
            onNavigate={onNavigate}
            heading={{
              pt: 'Guias & Economia da Luxury Shop',
              en: 'Luxury Shop Guides & Economy',
              ru: 'Гайды и экономика Luxury Shop',
              es: 'Guías y Economía de Luxury Shop',
            }}
            testId="luxury-contextual-showcase"
          />
        }
      />

      {/* KAOS Calculator UI/UX Standard (Sections 03 & 05): Immediately below Hero Header, zero redundant banner */}
      <section className="kaos-luxury-calc-shell" aria-label={copy.calcEyebrow} data-testid="luxury-crystal-calculator">
        <div className="kaos-luxury-calc-topbar">
          <span className="eyebrow">{copy.calcEyebrow}</span>
          <div className="kaos-luxury-calc-actions">
            <button type="button" className="pill" onClick={() => setMapOpen(true)}>
              {copy.openMapBtn}
            </button>
            <button type="button" className="pill" onClick={() => onNavigate('/sets')}>
              {copy.setsLinkBtn}
            </button>
            <button type="button" className="pill" onClick={resetCalc}>
              {copy.calcReset}
            </button>
          </div>
        </div>

        <div className="kaos-luxury-calc-grid">
          {/* Card 1 — Crystal B (Crimson) */}
          <article className="kaos-calc-card is-crystal-b" data-crystal-card="B">
            <div className="kaos-calc-card-head">
              <span className="kaos-calc-icon-wrap">
                <ItemIcon entityKind="item" canonicalId={1460} iconKey="etc_crystal_red_i00.png" name="Crystal: B-Grade" size={48} decorative />
              </span>
              <div>
                <div className="kaos-calc-card-title-row">
                  <GradeBadge grade="B" compact />
                  <h3>Crystal B</h3>
                </div>
                <small className="kaos-calc-stock-val">
                  {copy.stockValueLabel}:{' '}
                  <CurrencyValue amount={stockValB} locale={locale} iconSize={16} />
                </small>
              </div>
            </div>
            <div className="kaos-calc-fields">
              <label className="kaos-field">
                <span>{copy.unitPriceLabel}</span>
                <input
                  type="number"
                  min={0}
                  placeholder={copy.unitPricePlaceholder}
                  value={calcState.priceB}
                  onChange={(e) => updateCalc('priceB', e.target.value)}
                />
              </label>
              <label className="kaos-field">
                <span>{copy.stockLabel}</span>
                <input
                  type="number"
                  min={0}
                  value={calcState.ownedB}
                  onChange={(e) => updateCalc('ownedB', e.target.value)}
                />
              </label>
            </div>
          </article>

          {/* Card 2 — Crystal C (Emerald) */}
          <article className="kaos-calc-card is-crystal-c" data-crystal-card="C">
            <div className="kaos-calc-card-head">
              <span className="kaos-calc-icon-wrap">
                <ItemIcon entityKind="item" canonicalId={1459} iconKey="etc_crystal_green_i00.png" name="Crystal: C-Grade" size={48} decorative />
              </span>
              <div>
                <div className="kaos-calc-card-title-row">
                  <GradeBadge grade="C" compact />
                  <h3>Crystal C</h3>
                </div>
                <small className="kaos-calc-stock-val">
                  {copy.stockValueLabel}:{' '}
                  <CurrencyValue amount={stockValC} locale={locale} iconSize={16} />
                </small>
              </div>
            </div>
            <div className="kaos-calc-fields">
              <label className="kaos-field">
                <span>{copy.unitPriceLabel}</span>
                <input
                  type="number"
                  min={0}
                  placeholder={copy.unitPricePlaceholder}
                  value={calcState.priceC}
                  onChange={(e) => updateCalc('priceC', e.target.value)}
                />
              </label>
              <label className="kaos-field">
                <span>{copy.stockLabel}</span>
                <input
                  type="number"
                  min={0}
                  value={calcState.ownedC}
                  onChange={(e) => updateCalc('ownedC', e.target.value)}
                />
              </label>
            </div>
          </article>

          {/* Card 3 — Crystal D (Azure) */}
          <article className="kaos-calc-card is-crystal-d" data-crystal-card="D">
            <div className="kaos-calc-card-head">
              <span className="kaos-calc-icon-wrap">
                <ItemIcon entityKind="item" canonicalId={1458} iconKey="etc_crystal_blue_i00.png" name="Crystal: D-Grade" size={48} decorative />
              </span>
              <div>
                <div className="kaos-calc-card-title-row">
                  <GradeBadge grade="D" compact />
                  <h3>Crystal D</h3>
                </div>
                <small className="kaos-calc-stock-val">
                  {copy.stockValueLabel}:{' '}
                  <CurrencyValue amount={stockValD} locale={locale} iconSize={16} />
                </small>
              </div>
            </div>
            <div className="kaos-calc-fields">
              <label className="kaos-field">
                <span>{copy.unitPriceLabel}</span>
                <input
                  type="number"
                  min={0}
                  placeholder={copy.unitPricePlaceholder}
                  value={calcState.priceD}
                  onChange={(e) => updateCalc('priceD', e.target.value)}
                />
              </label>
              <label className="kaos-field">
                <span>{copy.stockLabel}</span>
                <input
                  type="number"
                  min={0}
                  value={calcState.ownedD}
                  onChange={(e) => updateCalc('ownedD', e.target.value)}
                />
              </label>
            </div>
          </article>

          {/* Card 4 — Comparação de Mercado (Gold / Adena) */}
          <article className="kaos-calc-card is-market-card" data-crystal-card="MARKET">
            <div className="kaos-calc-card-head">
              <span className="kaos-calc-icon-wrap">
                <ItemIcon entityKind="item" canonicalId={57} iconKey="etc_adena_i00.png" name="Adena" size={48} decorative />
              </span>
              <div>
                <div className="kaos-calc-card-title-row">
                  <h3>{copy.marketTitle}</h3>
                </div>
                <small className="kaos-calc-stock-val">
                  {selected ? selected.name : 'Interlude C6'}
                </small>
              </div>
            </div>
            <div className="kaos-calc-fields">
              <label className="kaos-field">
                <span>{copy.marketInputLabel}</span>
                <input
                  type="number"
                  min={0}
                  placeholder={copy.marketInputPlaceholder}
                  value={calcState.marketPrice}
                  onChange={(e) => updateCalc('marketPrice', e.target.value)}
                />
              </label>
              <div className="kaos-calc-market-kpis">
                <div className="kaos-calc-kpi-line">
                  <span>{copy.realCostLabel}</span>
                  <CurrencyValue amount={selectedTotalAdena} locale={locale} iconSize={18} />
                </div>
                <div className="kaos-calc-kpi-line">
                  <span>{copy.crystRecoveryLabel}</span>
                  <CurrencyValue amount={selectedRecoveredAdena !== null ? selectedRecoveredAdena * calcQty : null} locale={locale} iconSize={18} />
                </div>
                {marketDiff !== null ? (
                  <div className={`kaos-calc-delta ${marketDiff >= 0 ? 'is-positive' : 'is-negative'}`}>
                    <span>{marketDiff >= 0 ? copy.savingsLabel : copy.lossLabel}</span>
                    <CurrencyValue amount={marketDiff} locale={locale} signed iconSize={18} />
                  </div>
                ) : (
                  <small className="kaos-calc-hint">{copy.awaitingQuote}</small>
                )}
              </div>
            </div>
          </article>
        </div>
      </section>

      <div className="companion-grid kaos-luxury-grid is-fullwidth-stack is-modal-layout">
        {/* Top: Full-width Unified Catalog Table (0px horizontal scroll across desktop viewports) */}
        <section className="kaos-catalog-panel kaos-luxury-catalog-box" style={{ minHeight: 540 }}>
          <VisualCategoryFilterStrip
            options={visualFilterOptions}
            activeId={category}
            onSelect={(id) => {
              setCategory(id as 'all' | LuxuryProduct['category'])
              setQuery('')
              setPage(1)
            }}
            ariaLabel="Categorias visuais da Luxury Shop"
            iconSize={40}
            className="kaos-luxury-visual-strip"
          />
          <CompactGradeFilterBar
            title="Grade C6"
            items={(['B', 'C', 'D', 'NG'] as const).map((g) => ({
              id: g as GradeKey,
              label: g === 'NG' ? 'No-Grade' : `${g}-Grade`,
              count: countsByGrade[g],
            }))}
            activeGrade={gradeFilter === 'ALL' ? '' : (gradeFilter as GradeKey)}
            onToggle={(nextG) => {
              setGradeFilter((prev) => (prev === nextG ? 'ALL' : (nextG as 'B' | 'C' | 'D' | 'NG')))
              setPage(1)
            }}
            onClear={() => {
              setGradeFilter('ALL')
              setPage(1)
            }}
            allOptionLabel={copy.categories.all}
            allOptionCount={countsByGrade.ALL}
            hideEmpty
            hideIfSingle
            iconSize={22}
          />
          <FilterPaginationBar
            title={copy.categories[category]}
            count={filtered.length}
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val)
              setPage(1)
            }}
            searchPlaceholder={copy.searchPlaceholder}
            clearLabel={copy.clear}
            locale={locale}
            rightExtra={
              <button
                type="button"
                className="kaos-shopping-list-trigger"
                data-testid="luxury-shopping-list-btn"
                onClick={() => setShoppingListOpen(true)}
              >
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                  <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 7H6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{copy.shoppingList} ({cartSummary.detailed.reduce((s, x) => s + x.qty, 0)})</span>
              </button>
            }
            pagination={
              !loading && filtered.length > 0
                ? {
                    page: safePage,
                    totalPages,
                    totalItems: filtered.length,
                    pageSize,
                    onPageChange: setPage,
                    onPageSizeChange: (sz) => {
                      setPageSize(sz)
                      setPage(1)
                    },
                  }
                : undefined
            }
          />

          {loading ? (
            <p className="window-note">{copy.loading}</p>
          ) : filtered.length === 0 ? (
            <p className="window-note">{copy.empty}</p>
          ) : (
            <>
              <KaosItemTable
                ariaLabel="Catálogo padronizado da Luxury Shop Interlude C6"
                tableClassName="kaos-luxury-table"
              >
                <thead>
                  <tr>
                    <th scope="col">
                      <button type="button" className="kaos-enc-sort-btn" onClick={() => toggleSort('name')}>
                        {copy.colItem} {sortCol === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="kaos-enc-sort-btn" onClick={() => toggleSort('grade')}>
                        {copy.colGrade} {sortCol === 'grade' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </button>
                    </th>
                    <th scope="col" className="is-sem-crystals">
                      <button type="button" className="kaos-enc-sort-btn" onClick={() => toggleSort('cost')}>
                        {copy.colCost} {sortCol === 'cost' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </button>
                    </th>
                    <th scope="col" className="is-num is-sem-adena">{copy.colAdena}</th>
                    <th scope="col" className="is-num is-sem-cryst">
                      <button type="button" className="kaos-enc-sort-btn" onClick={() => toggleSort('crystal')}>
                        {copy.colCryst} {sortCol === 'crystal' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </button>
                    </th>
                    <th scope="col" className="is-num is-sem-gain">{copy.colRecovered}</th>
                    <th scope="col">{copy.colVendor}</th>
                    <th scope="col">{copy.colTools}</th>
                    <th scope="col">{copy.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item, idx) => {
                    const adena = calcItemAdena(item)
                    const recovered = calcRecoveredValue(item)
                    const netRecovery = recovered !== null && adena !== null ? recovered - adena : null
                    const recoveredToneClass =
                      netRecovery !== null
                        ? netRecovery >= 0
                          ? 'is-sem-gain'
                          : 'is-sem-loss'
                        : recovered !== null
                          ? 'is-sem-gain'
                          : ''
                    const isSel = selected?.itemId === item.itemId
                    const cryUnit = getCrystalUnitPrice(item.grade)
                    const recs = getItemRecipesC6(item.itemId)
                    const subtitle = formatEquipmentSubtitle(
                      {
                        weaponType: item.weaponType,
                        armorType: item.armorType,
                        bodypart: item.bodypart,
                      },
                      locale,
                    )
                    const groupKey = `${item.grade}::${item.category}`
                    const prevKey =
                      idx > 0 ? `${pageItems[idx - 1].grade}::${pageItems[idx - 1].category}` : null
                    const showGroupHeader = sortCol === 'grade' && groupKey !== prevKey
                    const groupCount = groupTotals.get(groupKey) ?? 0
                    return (
                      <Fragment key={item.itemId}>
                        {showGroupHeader && (
                          <tr className="kaos-luxury-group-row" data-group-key={groupKey}>
                            <td colSpan={9}>
                              <span className="kaos-luxury-group-inner">
                                <GradeBadge grade={item.grade} compact />
                                <span>{copy.categories[item.category]}</span>
                                <span style={{ opacity: 0.72, fontWeight: 600 }}>({groupCount})</span>
                              </span>
                            </td>
                          </tr>
                        )}
                        <tr
                          className={isSel ? 'is-selected' : ''}
                          style={{ cursor: 'pointer' }}
                          onClick={() => openItemDetail(item.itemId)}
                        >
                          <td className="kaos-luxury-item-col">
                            <KaosItemCell
                              itemId={item.itemId}
                              name={item.name}
                              iconKey={item.iconName}
                              subtitle={subtitle || undefined}
                              showRecipes={true}
                              reserveRecipeSlots={false}
                              recipes={recs}
                              onOpenItem={() => openItemDetail(item.itemId)}
                            />
                          </td>
                          <td><GradeBadge grade={item.grade} /></td>
                          <td className="is-sem-crystals">
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              {item.crystalsB > 0 && (
                                <CrystalAmount grade="B" count={item.crystalsB} unitPriceAdena={pB} labelPrefix="Custo de aquisição" locale={locale} />
                              )}
                              {item.crystalsC > 0 && (
                                <CrystalAmount grade="C" count={item.crystalsC} unitPriceAdena={pC} labelPrefix="Custo de aquisição" locale={locale} />
                              )}
                              {item.crystalsD > 0 && (
                                <CrystalAmount grade="D" count={item.crystalsD} unitPriceAdena={pD} labelPrefix="Custo de aquisição" locale={locale} />
                              )}
                              {item.crystalsB === 0 && item.crystalsC === 0 && item.crystalsD === 0 && (
                                <span className="kaos-crystal-empty">—</span>
                              )}
                            </div>
                          </td>
                          <td className="is-num is-sem-adena">
                            <CurrencyValue amount={adena} locale={locale} iconSize={18} />
                          </td>
                          <td className="is-num is-sem-cryst">
                            <CrystallizationCell
                              itemId={item.itemId}
                              crystalCount={item.crystalCount}
                              grade={item.grade}
                              unitPriceAdena={cryUnit}
                              showAdenaEstimate={false}
                              locale={locale}
                            />
                          </td>
                          <td className={`is-num ${recoveredToneClass}`.trim()}>
                            {recovered !== null ? (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2, gap: 2 }}>
                                <CurrencyValue amount={recovered} locale={locale} iconSize={18} />
                                {netRecovery !== null && (
                                  <small style={{ fontSize: '0.72rem' }}>
                                    <CurrencyValue amount={netRecovery} locale={locale} signed iconSize={14} />
                                  </small>
                                )}
                              </div>
                            ) : (
                              <span className="kaos-enc-muted">—</span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>{item.vendorNpcName.replace('Trader ', '')}</td>
                          <td>
                            <ContextualToolsCell
                              canWorkshop={recs.length > 0}
                              canSmartFarm={recs.some((r) => r.dropCount > 0 || r.spoilCount > 0)}
                              workshopHref={recs[0] ? `/workshop?recipe=${recs[0].recipeItemId}` : null}
                              smartFarmHref={`/farm?item=${encodeURIComponent(item.name)}`}
                              onNavigate={onNavigate}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="pill"
                              onClick={(e) => {
                                e.stopPropagation()
                                addToCart(item.itemId)
                              }}
                            >
                              {copy.addList}
                            </button>
                          </td>
                        </tr>
                      </Fragment>
                    )
                  })}
                </tbody>
              </KaosItemTable>

              <div className="kaos-ed-bottom-pager" style={{ marginTop: 10 }}>
                <KaosPaginationBar
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={filtered.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(sz) => {
                    setPageSize(sz)
                    setPage(1)
                  }}
                />
              </div>
            </>
          )}
        </section>

      </div>

      {/* Shopping List Modal (Correction 01 — Removed permanent bottom panel) */}
      {shoppingListOpen && (
        <div
          className="kaos-luxury-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={copy.shoppingList}
          data-testid="luxury-shopping-list-modal"
          onClick={() => setShoppingListOpen(false)}
        >
          <section className="kaos-luxury-modal" data-testid="luxury-shopping-list" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
              <h3 style={{ margin: 0 }}>{copy.shoppingList} ({cartSummary.detailed.length})</h3>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {cartSummary.detailed.length > 0 && (
                  <ShareTriggerButton
                    compact
                    context={{
                      entityType: 'luxury',
                      entityId: `luxury-list-${cartSummary.detailed.map((d) => d.product.itemId).slice(0, 5).join('-')}`,
                      title: `Luxury Shop Giran — ${cartSummary.detailed.length} itens`,
                      description: `Crystal B: ${cartSummary.totalB} · Crystal C: ${cartSummary.totalC} · Crystal D: ${cartSummary.totalD}`,
                      canonicalPath: '/luxury',
                      highlights: [
                        cartSummary.totalB > 0 ? `Crystal B: ${cartSummary.totalB}` : '',
                        cartSummary.totalC > 0 ? `Crystal C: ${cartSummary.totalC}` : '',
                        cartSummary.totalD > 0 ? `Crystal D: ${cartSummary.totalD}` : '',
                        cartSummary.totalAdena !== null ? `Total Adena: ${cartSummary.totalAdena.toLocaleString(locale)}` : '',
                      ].filter(Boolean),
                      tableRows: cartSummary.detailed.map(({ product, qty }) => ({
                        Item: product.name,
                        Grade: product.grade,
                        Qtd: qty,
                      })),
                    }}
                  />
                )}
                <button type="button" className="pill" disabled={cartSummary.detailed.length === 0} onClick={copyShoppingList}>
                  {copy.copy}
                </button>
                <button type="button" className="pill" disabled={cartSummary.detailed.length === 0} onClick={() => setCart([])}>
                  {copy.clear}
                </button>
                <button
                  type="button"
                  className="kaos-luxury-modal-close"
                  aria-label="Fechar lista de compras"
                  onClick={() => setShoppingListOpen(false)}
                >
                  ✕
                </button>
              </div>
            </div>

            {cartSummary.detailed.length === 0 ? (
              <p className="window-note">{copy.emptyCart}</p>
            ) : (
              <>
                <ul className="compact-links-list">
                  {cartSummary.detailed.map(({ product, qty }) => (
                    <li key={product.itemId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <KaosItemCell
                        itemId={product.itemId}
                        name={product.name}
                        iconKey={product.iconName}
                        iconSize={36}
                        recipeIconSize={24}
                        reserveRecipeSlots={false}
                        onOpenItem={() => {
                          setShoppingListOpen(false)
                          openItemDetail(product.itemId)
                        }}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button type="button" className="pill" onClick={() => updateCartQty(product.itemId, qty - 1)}>−</button>
                        <span>{qty}</span>
                        <button type="button" className="pill" onClick={() => updateCartQty(product.itemId, qty + 1)}>+</button>
                        <button type="button" className="pill" onClick={() => updateCartQty(product.itemId, 0)}>✕</button>
                      </div>
                    </li>
                  ))}
                </ul>
                <dl className="meta-grid" style={{ marginTop: 12 }}>
                  {cartSummary.totalB > 0 && (
                    <div>
                      <dt>Total Crystal B</dt>
                      <dd style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <CrystalAmount grade="B" count={cartSummary.totalB} iconSize={20} locale={locale} />
                        <small>({copy.missing} {cartSummary.missingB.toLocaleString(locale)})</small>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>Total Crystal C</dt>
                    <dd style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <CrystalAmount grade="C" count={cartSummary.totalC} iconSize={20} locale={locale} />
                      <small>({copy.missing} {cartSummary.missingC.toLocaleString(locale)})</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Total Crystal D</dt>
                    <dd style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <CrystalAmount grade="D" count={cartSummary.totalD} iconSize={20} locale={locale} />
                      <small>({copy.missing} {cartSummary.missingD.toLocaleString(locale)})</small>
                    </dd>
                  </div>
                  <div>
                    <dt>{copy.totalAdena}</dt>
                    <dd>
                      {cartSummary.totalAdena !== null ? (
                        <CurrencyValue amount={cartSummary.totalAdena} locale={locale} iconSize={18} />
                      ) : (
                        copy.enterQuotes
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </section>
        </div>
      )}

      {/* Contextual Item Detail Popup Modal (Sections 18–20) */}
      {detailModalOpen && selected && (() => {
        const selectedSubtitle = formatEquipmentSubtitle(
          {
            weaponType: selected.weaponType,
            armorType: selected.armorType,
            bodypart: selected.bodypart,
          },
          locale,
        )
        const selectedRecoveredTotal = selectedRecoveredAdena !== null ? selectedRecoveredAdena * calcQty : null
        const selectedCrystNet =
          selectedTotalAdena !== null && selectedRecoveredTotal !== null
            ? selectedRecoveredTotal - selectedTotalAdena
            : null
        return (
          <div
            className="kaos-luxury-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={selected.name}
            data-testid="luxury-detail-modal"
            onClick={() => setDetailModalOpen(false)}
          >
            <section
              className="kaos-luxury-modal kaos-luxury-detail-box"
              data-testid="luxury-detail-panel"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="kaos-luxury-detail-head" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <ItemIcon entityKind="item" canonicalId={selected.itemId} iconKey={selected.iconName} name={selected.name} size={64} decorative />
                <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <GradeBadge grade={selected.grade} compact />
                    <span className="eyebrow">{copy.categories[selected.category]} · INTERLUDE C6</span>
                  </div>
                  <h3 style={{ margin: '4px 0 2px' }}>{selected.name}</h3>
                  {selectedSubtitle && (
                    <small style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>{selectedSubtitle}</small>
                  )}
                </div>
                <button
                  type="button"
                  className="kaos-luxury-modal-close"
                  aria-label="Fechar detalhes"
                  onClick={() => setDetailModalOpen(false)}
                >
                  ✕
                </button>
              </div>

              <dl className="meta-grid" style={{ marginTop: 14 }}>
                {selected.pAtk > 0 && <div><dt>P.Atk</dt><dd>{selected.pAtk}</dd></div>}
                {selected.mAtk > 0 && <div><dt>M.Atk</dt><dd>{selected.mAtk}</dd></div>}
                {selected.pDef > 0 && <div><dt>P.Def</dt><dd>{selected.pDef}</dd></div>}
                {selected.mDef > 0 && <div><dt>M.Def</dt><dd>{selected.mDef}</dd></div>}
                {selected.sDef > 0 && <div><dt>Shield Def</dt><dd>{selected.sDef}</dd></div>}
                <div><dt>{copy.weightLabel}</dt><dd>{selected.weight}</dd></div>
                <div><dt>{copy.colVendor}</dt><dd>{selected.vendorNpcName}</dd></div>
                <div>
                  <dt>{copy.colCost}</dt>
                  <dd style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {selected.crystalsB > 0 && <CrystalAmount grade="B" count={selected.crystalsB} unitPriceAdena={pB} iconSize={20} locale={locale} />}
                    {selected.crystalsC > 0 && <CrystalAmount grade="C" count={selected.crystalsC} unitPriceAdena={pC} iconSize={20} locale={locale} />}
                    {selected.crystalsD > 0 && <CrystalAmount grade="D" count={selected.crystalsD} unitPriceAdena={pD} iconSize={20} locale={locale} />}
                  </dd>
                </div>
                <div>
                  <dt>{copy.colCryst}</dt>
                  <dd>
                    <CrystallizationCell
                      itemId={selected.itemId}
                      crystalCount={selected.crystalCount}
                      grade={selected.grade}
                      unitPriceAdena={getCrystalUnitPrice(selected.grade)}
                      showAdenaEstimate
                      iconSize={20}
                      locale={locale}
                    />
                  </dd>
                </div>
              </dl>

              <div className="kaos-luxury-finance-box" data-testid="luxury-finance-summary" style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <label className="kaos-field" style={{ maxWidth: 88, margin: 0 }}>
                    <span>{copy.qtyLabel}</span>
                    <input type="number" min={1} max={99} value={calcQty} onChange={(e) => setCalcQty(Math.max(1, Number(e.target.value) || 1))} />
                  </label>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.82rem' }}>
                    <span>Total ({calcQty}×):</span>
                    {selected.crystalsB > 0 && <CrystalAmount grade="B" count={selected.crystalsB * calcQty} iconSize={20} locale={locale} />}
                    {selected.crystalsC > 0 && <CrystalAmount grade="C" count={selected.crystalsC * calcQty} iconSize={20} locale={locale} />}
                    {selected.crystalsD > 0 && <CrystalAmount grade="D" count={selected.crystalsD * calcQty} iconSize={20} locale={locale} />}
                  </div>
                </div>
                <div className="kaos-luxury-finance-row is-adena">
                  <span>{copy.realCostLabel} ({calcQty}×)</span>
                  <CurrencyValue amount={selectedTotalAdena} locale={locale} iconSize={18} unavailableLabel={copy.awaitingQuote} />
                </div>
                <div className={`kaos-luxury-finance-row ${selectedRecoveredTotal !== null ? 'is-gain' : ''}`.trim()}>
                  <span>{copy.crystRecoveryLabel} ({calcQty}×)</span>
                  <CurrencyValue amount={selectedRecoveredTotal} locale={locale} iconSize={18} />
                </div>
                {selectedCrystNet !== null && (
                  <div className={`kaos-luxury-finance-row ${selectedCrystNet >= 0 ? 'is-gain' : 'is-loss'}`}>
                    <span>{copy.crystNetLabel}</span>
                    <CurrencyValue amount={selectedCrystNet} locale={locale} signed iconSize={18} />
                  </div>
                )}
                {marketDiff !== null && (
                  <div className={`kaos-luxury-finance-row ${marketDiff >= 0 ? 'is-gain' : 'is-loss'}`}>
                    <span>{marketDiff >= 0 ? copy.savingsLabel : copy.lossLabel}</span>
                    <CurrencyValue amount={marketDiff} locale={locale} signed iconSize={18} />
                  </div>
                )}
              </div>

              <div className="sets-action-row" style={{ marginTop: 14 }}>
                <button type="button" className="pill is-active" onClick={() => addToCart(selected.itemId)}>
                  {copy.addListLong}
                </button>
                <button type="button" className="pill" onClick={() => { setDetailModalOpen(false); setMapOpen(true) }}>
                  {copy.openVendorMap}
                </button>
                <button type="button" className="pill" onClick={() => { setDetailModalOpen(false); onNavigate(`/items/${selected.itemId}`) }}>
                  {copy.openEncyclopedia}
                </button>
              </div>
            </section>
          </div>
        )
      })()}

      <ContextualMapModal
        open={mapOpen}
        title="Giran Castle Town — Luxury Shop (Galladucci & Alexandria)"
        subtitle="Coordenadas C6: X 79700, Y 148600 · Popup contextual preservando sua calculadora e lista de compras"
        entitySlug="giran"
        layers={['cities', 'npcs', 'gatekeepers']}
        fullMapHref="/map/giran"
        onClose={() => setMapOpen(false)}
        onNavigate={onNavigate}
      />
    </div>
  )
}
