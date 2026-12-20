import { useEffect, useMemo, useRef, useState } from 'react'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { PlayerPlanActionButton } from '../../components/PlayerPlanActionButton'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import { KaosItemCell, KaosItemTable } from '../../components/tables/KaosItemTableKit'
import { resolveEntityAsset } from '../../lib/assetEngine'
import {
  calculateWorkshopGraph,
  DEFAULT_WORKSHOP_SCENARIO,
  loadWorkshopScenarios,
  saveWorkshopScenarios,
  type CraftGraphNode,
  type WorkshopScenario,
} from '../../lib/craftWorkshopEngine'
import { formatLocaleNumber } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import { KAOS_DND_MIME, parseDragEntity } from '../../lib/interactionEngine'
import {
  fetchApiRecipeDetail,
  fetchApiRecipes,
  type ApiRecipeDetail,
  type ApiRecipeSummary,
} from '../../lib/kaosApiClient'
import { loadSmartCraftState } from '../../lib/smartCraftEngine'
import { useToast } from '../../lib/toastContext'
import { allItems, atlasDatabase } from '../../services/platformData'

interface CraftWorkshopProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

const STATUS_STYLE: Record<CraftGraphNode['status'], { color: string; bg: string; label: string }> = {
  available: { color: '#8be2b8', bg: '#122820', label: '✓ Disponível' },
  partial: { color: '#f4d692', bg: '#2b2413', label: '◐ Parcial' },
  missing: { color: '#f28482', bg: '#2d1519', label: '✕ Faltante' },
  planned: { color: '#8ee5f2', bg: '#112533', label: '◆ Planejado' },
  'unknown-price': { color: '#a7b4c4', bg: '#1b222c', label: '? Preço desc.' },
}

const ITEM_ICON_BY_NAME = new Map<string, { id: number | string; icon?: string }>()
for (const item of allItems) {
  ITEM_ICON_BY_NAME.set(item.name.toLowerCase(), { id: item.gameId ?? item.slug, icon: item.icon ?? undefined })
}
for (const rec of atlasDatabase.recipes) {
  if (!ITEM_ICON_BY_NAME.has(rec.name.toLowerCase())) {
    ITEM_ICON_BY_NAME.set(rec.name.toLowerCase(), { id: rec.key, icon: rec.icon })
  }
}

function resolveMaterialIconUrl(label: string, recipeKey?: string): string | null {
  const cleanName = label.replace(/^\d+×\s*/i, '').trim().toLowerCase()
  const rec = recipeKey ? atlasDatabase.recipes.find((r) => r.key === recipeKey) : undefined
  const byName = ITEM_ICON_BY_NAME.get(cleanName)
  const resolved = resolveEntityAsset({
    entityKind: rec ? 'recipe' : 'item',
    canonicalId: byName?.id ?? rec?.key ?? cleanName,
    iconKey: rec?.icon ?? byName?.icon,
  })
  return resolved.available ? resolved.url : null
}

export function CraftWorkshop({ selectedSlug, onNavigate }: CraftWorkshopProps) {
  const { locale, t } = useI18n()
  const { pushToast } = useToast()
  const [scenarios, setScenarios] = useState<WorkshopScenario[]>(loadWorkshopScenarios)
  const [activeId, setActiveId] = useState<string>(() => loadWorkshopScenarios()[0].id)
  const [compareId, setCompareId] = useState<string>('')
  const [advancedMode, setAdvancedMode] = useState(false)
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph')
  const [compactNodes, setCompactNodes] = useState(false)
  const [expandedCanvas, setExpandedCanvas] = useState(false)
  const [showMinimap, setShowMinimap] = useState(true)
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const panOrigin = useRef<{ x: number; y: number; startX: number; startY: number }>({ x: 0, y: 0, startX: 0, startY: 0 })
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  // Modo Planejador C6 Live (871 receitas oficiais da SQLite com expansão recursiva de intermediários)
  const [apiRecipe, setApiRecipe] = useState<ApiRecipeDetail | null>(null)
  const [apiRecipeLoading, setApiRecipeLoading] = useState(false)
  const [apiRecipeNotFound, setApiRecipeNotFound] = useState(false)
  const [apiRecipeQty, setApiRecipeQty] = useState<number>(1)
  const [apiStock, setApiStock] = useState<Record<number, number>>({})
  const [apiPrices, setApiPrices] = useState<Record<number, number | null>>({})
  const [apiCatalog, setApiCatalog] = useState<ApiRecipeSummary[]>([])
  const [apiCatalogTotal, setApiCatalogTotal] = useState<number>(0)
  const [catalogMode, setCatalogMode] = useState<'scenarios' | 'c6'>(() => (selectedSlug ? 'c6' : 'scenarios'))

  // Catálogo lateral de receitas
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogGrade, setCatalogGrade] = useState<string>('')
  const [addRecipeKey, setAddRecipeKey] = useState<string>('steel')
  const [addQty, setAddQty] = useState<number>(10)
  const [addRate, setAddRate] = useState<number>(100)
  const [newScenarioName, setNewScenarioName] = useState('')
  const [undoStack, setUndoStack] = useState<WorkshopScenario[][]>([])
  const [redoStack, setRedoStack] = useState<WorkshopScenario[][]>([])
  const importInputRef = useRef<HTMLInputElement>(null)

  // Deep-link /workshop/:idOrSlug -> carrega receita C6 oficial com ingredientes + intermediários recursivos
  useEffect(() => {
    if (!selectedSlug) {
      setApiRecipe(null)
      setApiRecipeNotFound(false)
      return
    }
    const ctrl = new AbortController()
    setApiRecipeLoading(true)
    setApiRecipeNotFound(false)
    setCatalogMode('c6')
    fetchApiRecipeDetail(selectedSlug, ctrl.signal).then((detail) => {
      if (ctrl.signal.aborted) return
      setApiRecipeLoading(false)
      if (detail?.recipe) {
        setApiRecipe(detail)
        setApiRecipeQty(1)
        setSelectedNodeId(null)
        setApiRecipeNotFound(false)
      } else {
        setApiRecipe(null)
        setApiRecipeNotFound(true)
      }
    })
    return () => ctrl.abort()
  }, [selectedSlug])

  // Catálogo live das 871 receitas C6 (busca por nome, produto ou ID)
  useEffect(() => {
    if (catalogMode !== 'c6' && !catalogQuery.trim()) return
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      const res = await fetchApiRecipes(
        { q: catalogQuery.trim() || undefined, limit: 36, offset: 0 },
        ctrl.signal,
      )
      if (!ctrl.signal.aborted && res) {
        setApiCatalog(res.items)
        setApiCatalogTotal(res.total)
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [catalogMode, catalogQuery])

  const loadApiRecipeByKey = async (key: string | number) => {
    setApiRecipeLoading(true)
    setApiRecipeNotFound(false)
    const detail = await fetchApiRecipeDetail(key)
    setApiRecipeLoading(false)
    if (detail?.recipe) {
      setApiRecipe(detail)
      setApiRecipeQty(1)
      setSelectedNodeId(null)
      onNavigate(`/workshop/${detail.recipe.recipe_item_id}`)
    } else {
      setApiRecipeNotFound(true)
    }
  }

  const craftableRecipes = useMemo(
    () => atlasDatabase.recipes.filter((r) => r.category === 'Materiais'),
    [],
  )

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase()
    return craftableRecipes.filter((r) => {
      if (catalogGrade && r.grade !== catalogGrade) return false
      if (q && !`${r.name} ${r.grade} ${r.monster}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [craftableRecipes, catalogQuery, catalogGrade])

  const active = scenarios.find((s) => s.id === activeId) ?? scenarios[0] ?? DEFAULT_WORKSHOP_SCENARIO
  const compareTarget = scenarios.find((s) => s.id === compareId && s.id !== active.id) ?? null
  const result = useMemo(() => calculateWorkshopGraph(active), [active])
  const compareResult = useMemo(() => (compareTarget ? calculateWorkshopGraph(compareTarget) : null), [compareTarget])

  const commitScenarios = (next: WorkshopScenario[], recordHistory = true) => {
    if (recordHistory) {
      setUndoStack((prev) => [scenarios, ...prev].slice(0, 25))
      setRedoStack([])
    }
    setScenarios(next)
    saveWorkshopScenarios(next)
  }

  const updateActive = (updater: (cur: WorkshopScenario) => WorkshopScenario) => {
    const next = scenarios.map((s) => (s.id === active.id ? { ...updater(s), updatedAt: new Date().toISOString() } : s))
    commitScenarios(next)
  }

  const handleUndo = () => {
    if (undoStack.length === 0) return
    const [previous, ...rest] = undoStack
    setRedoStack((r) => [scenarios, ...r].slice(0, 25))
    setUndoStack(rest)
    setScenarios(previous)
    saveWorkshopScenarios(previous)
    pushToast('Alteração desfeita no Craft Workshop.', { tone: 'info' })
  }

  const handleRedo = () => {
    if (redoStack.length === 0) return
    const [nextState, ...rest] = redoStack
    setUndoStack((u) => [scenarios, ...u].slice(0, 25))
    setRedoStack(rest)
    setScenarios(nextState)
    saveWorkshopScenarios(nextState)
    pushToast('Alteração refeita no Craft Workshop.', { tone: 'info' })
  }

  const addRecipeToActive = (recipeKey: string, qty: number, rate: number) => {
    updateActive((cur) => {
      const exists = cur.entries.find((e) => e.recipeKey === recipeKey)
      if (exists) {
        return {
          ...cur,
          entries: cur.entries.map((e) =>
            e.recipeKey === recipeKey ? { ...e, quantity: e.quantity + qty, successRatePct: rate } : e,
          ),
        }
      }
      return {
        ...cur,
        entries: [
          ...cur.entries,
          { recipeKey, quantity: qty, successRatePct: rate, craftFeePerAttempt: 0, expectedSalePricePerUnit: null },
        ],
      }
    })
    pushToast(`Receita adicionada ao Smart Craft Canvas (+${qty}× ${recipeKey}).`)
  }

  const duplicateScenario = () => {
    const id = `scn-${Date.now().toString(36)}`
    const copy: WorkshopScenario = {
      ...active,
      id,
      name: newScenarioName.trim() || `${active.name} (Cópia)`,
      updatedAt: new Date().toISOString(),
    }
    commitScenarios([...scenarios, copy])
    setActiveId(id)
    setNewScenarioName('')
    pushToast(`Cenário "${copy.name}" criado.`)
  }

  const exportScenarioJson = () => {
    const blob = new Blob([JSON.stringify(active, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kaos-craft-scenario-${active.id}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    pushToast('Cenário exportado em JSON.', { tone: 'info' })
  }

  const importScenarioJson = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Partial<WorkshopScenario>
      if (!parsed.name || !Array.isArray(parsed.entries)) {
        pushToast('Arquivo inválido para cenário de craft.', { tone: 'error' })
        return
      }
      const imported: WorkshopScenario = {
        ...DEFAULT_WORKSHOP_SCENARIO,
        ...parsed,
        id: `scn-imp-${Date.now().toString(36)}`,
        updatedAt: new Date().toISOString(),
      }
      commitScenarios([...scenarios, imported])
      setActiveId(imported.id)
      pushToast(`Cenário "${imported.name}" importado com sucesso.`)
    } catch {
      pushToast('Não foi possível ler o JSON do cenário.', { tone: 'error' })
    }
  }

  const nodeHeight = compactNodes ? 50 : 64
  const rowStep = compactNodes ? 62 : 80

  const positionedNodes = useMemo(() => {
    const byTier: Record<0 | 1 | 2, CraftGraphNode[]> = { 0: [], 1: [], 2: [] }
    for (const n of result.nodes) byTier[n.tier].push(n)
    const positions = new Map<string, { x: number; y: number; node: CraftGraphNode }>()
    const colX = { 0: 20, 1: 310, 2: 600 }
    for (const tier of [0, 1, 2] as const) {
      byTier[tier].forEach((node, idx) => {
        positions.set(node.id, { x: colX[tier], y: 20 + idx * rowStep, node })
      })
    }
    const maxRows = Math.max(byTier[0].length, byTier[1].length, byTier[2].length, 1)
    return { positions, height: Math.max(290, maxRows * rowStep + 48), width: 880 }
  }, [result.nodes, rowStep])

  const highlightedIds = useMemo(() => {
    if (!selectedNodeId) return null
    const set = new Set<string>([selectedNodeId])
    for (const e of result.edges) {
      if (e.fromId === selectedNodeId || e.toId === selectedNodeId) {
        set.add(e.fromId)
        set.add(e.toId)
      }
    }
    return set
  }, [selectedNodeId, result.edges])

  const syncAuthorizedInventory = () => {
    const craftState = loadSmartCraftState()
    const stockEntries = Object.entries(craftState.inventory).filter(([, qty]) => qty > 0)
    if (stockEntries.length === 0) {
      pushToast('Seu inventário autorizado está vazio. Registre itens em Meu Personagem → Inventário.', { tone: 'info' })
      return
    }
    updateActive((cur) => ({
      ...cur,
      warehouseStock: { ...cur.warehouseStock, ...Object.fromEntries(stockEntries) },
    }))
    pushToast(`${stockEntries.length} item(ns) sincronizados do seu estoque autorizado (sem descontar).`)
  }

  // Formatação honesta de custo: NUNCA exibe "0 a" quando existem materiais com preço desconhecido!
  const formatHonestCost = (knownValue: number): string => {
    if (active.entries.length === 0) return '—'
    const missingPrices = result.economics.unknownPriceMaterials.length
    if (missingPrices > 0) {
      return knownValue > 0
        ? `Subtotal conhecido: ${formatLocaleNumber(locale, knownValue)} a (+ ${missingPrices} sem preço)`
        : `Preço pendente (${missingPrices} ${missingPrices === 1 ? 'material' : 'materiais'})`
    }
    return `${formatLocaleNumber(locale, knownValue)} a`
  }

  const fmtProfit = (v: number | null) => (v === null ? t('workshop.unknownPrice') : `${formatLocaleNumber(locale, v)} a`)

  // Cálculo em tempo real para o Modo Planejador C6 Live (ex.: Recipe: Arcana Mace (60%) #6899)
  const apiPlan = useMemo(() => {
    if (!apiRecipe) return null
    const qty = Math.max(1, apiRecipeQty)
    const rows = apiRecipe.baseMaterials.map((mat) => {
      const required = mat.count * qty
      const available = apiStock[mat.itemId] ?? 0
      const missing = Math.max(0, required - available)
      const unitPrice = apiPrices[mat.itemId] ?? null
      return {
        ...mat,
        required,
        available,
        missing,
        unitPrice,
        missingCost: unitPrice !== null ? missing * unitPrice : null,
      }
    })
    const unknownPrices = rows.filter((r) => r.missing > 0 && r.unitPrice === null)
    const knownMissingCost = rows.reduce((sum, r) => sum + (r.missingCost ?? 0), 0)
    const expectedAttempts = apiRecipe.recipe.success_rate > 0 ? Number((qty / (apiRecipe.recipe.success_rate / 100)).toFixed(2)) : qty

    // Nós e arestas para o SVG do grafo de dependências da receita C6
    const tier0 = rows.slice(0, 12)
    const tier1 = apiRecipe.intermediateRecipes.slice(0, 10)
    const colX = { 0: 18, 1: 312, 2: 606 }
    const stepY = 66
    const svgNodes: Array<{
      id: string
      tier: 0 | 1 | 2
      x: number
      y: number
      itemId: number
      label: string
      sub: string
      iconKey?: string | null
      status: 'available' | 'partial' | 'missing' | 'planned'
      progressPct: number
    }> = []

    tier0.forEach((m, idx) => {
      const status = m.missing === 0 ? 'available' : m.available > 0 ? 'partial' : 'missing'
      svgNodes.push({
        id: `base:${m.itemId}`,
        tier: 0,
        x: colX[0],
        y: 18 + idx * stepY,
        itemId: m.itemId,
        label: m.name,
        sub: `Nec: ${m.required} · Falta: ${m.missing}`,
        iconKey: m.icon_file,
        status,
        progressPct: m.required > 0 ? Math.min(100, Math.round((m.available / m.required) * 100)) : 100,
      })
    })

    tier1.forEach((inter, idx) => {
      svgNodes.push({
        id: `inter:${inter.productItemId}`,
        tier: 1,
        x: colX[1],
        y: 18 + idx * stepY,
        itemId: inter.productItemId,
        label: inter.productName,
        sub: `${inter.totalNeeded * qty}× · ${inter.successRate}% · Lv.${inter.craftLevel}`,
        iconKey: null,
        status: 'planned',
        progressPct: 100,
      })
    })

    const finalId = `final:${apiRecipe.recipe.product_item_id}`
    svgNodes.push({
      id: finalId,
      tier: 2,
      x: colX[2],
      y: Math.max(18, Math.round((Math.max(tier0.length, tier1.length, 1) * stepY) / 2) - 28),
      itemId: apiRecipe.recipe.product_item_id,
      label: `${qty}× ${apiRecipe.recipe.product_name}`,
      sub: `${apiRecipe.recipe.success_rate}% · Craft Lv.${apiRecipe.recipe.craft_level} · MP ${apiRecipe.recipe.mp_consume}`,
      iconKey: apiRecipe.recipe.product_icon_file ?? null,
      status: 'planned',
      progressPct: 100,
    })

    const nodeMap = new Map(svgNodes.map((n) => [n.id, n]))
    const svgEdges: Array<{ from: string; to: string }> = []
    for (const inter of tier1) {
      const interNodeId = `inter:${inter.productItemId}`
      for (const subIng of inter.ingredients) {
        const baseNodeId = `base:${subIng.itemId}`
        if (nodeMap.has(baseNodeId)) {
          svgEdges.push({ from: baseNodeId, to: interNodeId })
        }
      }
      svgEdges.push({ from: interNodeId, to: finalId })
    }
    for (const ing of apiRecipe.ingredients) {
      const directBaseId = `base:${ing.itemId}`
      if (nodeMap.has(directBaseId)) {
        svgEdges.push({ from: directBaseId, to: finalId })
      }
    }

    const svgHeight = Math.max(290, Math.max(tier0.length, tier1.length, 1) * stepY + 36)
    return {
      qty,
      rows,
      unknownPrices,
      knownMissingCost,
      expectedAttempts,
      svgNodes,
      nodeMap,
      svgEdges,
      svgHeight,
    }
  }, [apiRecipe, apiRecipeQty, apiStock, apiPrices])

  return (
    <div className="companion-page" id="catalogo" style={{ maxWidth: '100%', overflowX: 'hidden' }}>
      <section className="companion-banner" style={{ flexWrap: 'wrap', maxWidth: '100%' }}>
        <div style={{ minWidth: 0, maxWidth: '100%' }}>
          <span className="eyebrow">SMART CRAFT WORKSPACE · GRAFO DE DEPENDÊNCIAS INTERLUDE C6</span>
          <h2>{t('workshop.title')}</h2>
          <p>{t('workshop.subtitle')}</p>
        </div>
        <div className="discord-auth-box" style={{ minWidth: 0, maxWidth: '100%' }}>
          <div className="filter-pills" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', maxWidth: '100%' }}>
            <button type="button" className={`pill ${!advancedMode ? 'is-active' : ''}`} onClick={() => setAdvancedMode(false)}>
              Modo Simples
            </button>
            <button type="button" className={`pill ${advancedMode ? 'is-active' : ''}`} onClick={() => setAdvancedMode(true)}>
              Opções Avançadas
            </button>
            <button type="button" className="pill" onClick={syncAuthorizedInventory}>
              Sincronizar Meu Estoque
            </button>
            <button type="button" className="pill" onClick={() => onNavigate('/side')}>
              Recipes Crafter (/side)
            </button>
          </div>

          {advancedMode && (
            <>
              <div className="form-grid-2" style={{ marginTop: 8 }}>
                <label className="kaos-field">
                  <span>Cenário Ativo ({scenarios.length})</span>
                  <select aria-label="Selecionar cenário ativo" value={active.id} onChange={(e) => setActiveId(e.target.value)}>
                    {scenarios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>Comparar com</span>
                  <select aria-label="Comparar com outro cenário" value={compareId} onChange={(e) => setCompareId(e.target.value)}>
                    <option value="">Sem comparação</option>
                    {scenarios.filter((s) => s.id !== active.id).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="inline-add-bar" style={{ borderBlockStart: 0, paddingBlockStart: 0 }}>
                <input aria-label="Nome do novo cenário" placeholder="Novo nome de cenário…" value={newScenarioName} onChange={(e) => setNewScenarioName(e.target.value)} />
                <button type="button" className="detail-action ghost" onClick={duplicateScenario}>Duplicar</button>
                <button type="button" className="pill" onClick={exportScenarioJson}>Exportar JSON</button>
                <button type="button" className="pill" onClick={() => importInputRef.current?.click()}>Importar</button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  aria-label="Importar cenário de craft"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) importScenarioJson(file)
                    e.target.value = ''
                  }}
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* KAOS Global Content Container — Craft Workshop 3 Colunas */}
      <KaosContentContainer data-testid="workshop-global-container">
        <KaosContentSection>
          <div className="workshop-3col-grid">
        {/* Coluna 1: Catálogo Visual de Receitas */}
        <aside className="l2-window-box workshop-catalog-col" aria-label="Catálogo visual de receitas">
          <div className="filter-pills" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={`pill ${catalogMode === 'c6' ? 'is-active' : ''}`}
              onClick={() => setCatalogMode('c6')}
            >
              Catálogo C6 ({apiCatalogTotal || 871})
            </button>
            <button
              type="button"
              className={`pill ${catalogMode === 'scenarios' ? 'is-active' : ''}`}
              onClick={() => {
                setCatalogMode('scenarios')
                if (apiRecipe) {
                  setApiRecipe(null)
                  onNavigate('/workshop')
                }
              }}
            >
              Cenários ({filteredCatalog.length})
            </button>
          </div>

          {catalogMode === 'c6' ? (
            <>
              <span className="eyebrow">1. RECEITAS INTERLUDE C6 ({apiCatalogTotal || 871})</span>
              <div className="workshop-quick-add">
                <input
                  type="search"
                  aria-label="Buscar nas 871 receitas Interlude C6"
                  placeholder="Ex.: Arcana Mace, 6899, Draconic, Soulshot…"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                />
              </div>
              <ul className="workshop-catalog-list" style={{ marginTop: 8 }}>
                {apiCatalog.map((rec) => {
                  const isCurrent = apiRecipe?.recipe.recipe_item_id === rec.recipe_item_id
                  return (
                    <li key={`c6-rec-${rec.id}`}>
                      <div className={`workshop-cat-item ${isCurrent ? 'is-active' : ''}`}>
                        <ItemIcon entityKind="recipe" canonicalId={rec.recipe_item_id} iconKey={rec.icon_file} name={rec.recipe_item_name} size={30} />
                        <div className="workshop-cat-copy">
                          <div className="sets-compact-badges">
                            {rec.product_grade && rec.product_grade !== 'NONE' && <GradeBadge grade={rec.product_grade} compact />}
                            <strong>{rec.product_name}</strong>
                          </div>
                          <small>#{rec.recipe_item_id} · {rec.success_rate}% · Lv.{rec.craft_level}</small>
                        </div>
                        <button
                          type="button"
                          className={`pill ${isCurrent ? 'is-active' : ''}`}
                          aria-label={`Planejar ${rec.recipe_item_name}`}
                          onClick={() => loadApiRecipeByKey(rec.recipe_item_id)}
                        >
                          Planejar
                        </button>
                      </div>
                    </li>
                  )
                })}
                {apiCatalog.length === 0 && (
                  <li className="window-note">Digite o nome ou ID (ex.: 6899, Arcana Mace, Draconic) para buscar nas 871 receitas C6.</li>
                )}
              </ul>
            </>
          ) : (
            <>
              <span className="eyebrow">1. CATÁLOGO VISUAL ({filteredCatalog.length})</span>
              <div className="workshop-quick-add">
                <input
                  type="search"
                  aria-label="Filtrar receitas no catálogo"
                  placeholder="Filtrar receita…"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                />
                <div className="filter-pills" style={{ marginTop: 6 }}>
                  {['', 'D', 'C', 'B'].map((g) => (
                    <button
                      key={g || 'all'}
                      type="button"
                      className={`pill ${catalogGrade === g ? 'is-active' : ''}`}
                      onClick={() => setCatalogGrade(g)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      {g ? <GradeBadge grade={g} compact /> : 'Todas'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="inline-add-bar" style={{ marginTop: 8, paddingBlockStart: 8 }}>
                <select aria-label="Selecionar recipe para adicionar ao grafo" value={addRecipeKey} onChange={(e) => setAddRecipeKey(e.target.value)}>
                  {craftableRecipes.map((r) => <option key={r.key} value={r.key}>[{r.grade}] {r.name}</option>)}
                </select>
                <input type="number" min={1} max={500} value={addQty} onChange={(e) => setAddQty(Math.max(1, Number(e.target.value) || 1))} style={{ maxWidth: 66 }} aria-label="Quantidade" />
                <select value={addRate} onChange={(e) => setAddRate(Number(e.target.value))} aria-label="Chance de sucesso">
                  <option value={100}>100%</option>
                  <option value={70}>70%</option>
                  <option value={60}>60%</option>
                </select>
                <button type="button" className="detail-action" onClick={() => addRecipeToActive(addRecipeKey, addQty, addRate)}>
                  + Adicionar Receita
                </button>
              </div>

              <ul className="workshop-catalog-list">
                {filteredCatalog.map((rec) => (
                  <li
                    key={rec.key}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(KAOS_DND_MIME, JSON.stringify({ id: rec.key, kind: 'recipe', name: rec.name, recipeKey: rec.key }))
                    }}
                  >
                    <div className="workshop-cat-item">
                      <ItemIcon entityKind="recipe" canonicalId={rec.key} iconKey={rec.icon} name={rec.name} size={30} />
                      <div className="workshop-cat-copy">
                        <div className="sets-compact-badges">
                          <GradeBadge grade={rec.grade} compact />
                          <strong>{rec.name}</strong>
                        </div>
                        <small>{rec.method} · {rec.monster}</small>
                      </div>
                      <button
                        type="button"
                        className="pill is-active"
                        aria-label={`Adicionar ${rec.name} ao planejamento`}
                        onClick={() => addRecipeToActive(rec.key, addQty, addRate)}
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        {/* Coluna 2: Canvas Interativo Central */}
        <section className="l2-window-box workshop-canvas-col" aria-label="Grafo interativo de dependências de craft">
          {apiRecipeLoading && (
            <div className="window-note" style={{ marginBottom: 8 }}>Carregando receita Interlude C6 e dependências recursivas…</div>
          )}
          {apiRecipeNotFound && selectedSlug && (
            <div className="cp-gap-alert" style={{ marginBottom: 8 }}>
              <strong>Receita não encontrada na API C6:</strong> <code>{selectedSlug}</code> não corresponde a uma receita cadastrada em <code>l2_recipes</code>.
            </div>
          )}
          {apiRecipe && apiPlan ? (
            <>
              <div className="window-head-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <ItemIcon
                    entityKind="recipe"
                    canonicalId={apiRecipe.recipe.recipe_item_id}
                    iconKey={apiRecipe.recipe.icon_file}
                    name={apiRecipe.recipe.recipe_item_name}
                    size={38}
                  />
                  <div>
                    <span className="eyebrow">
                      PLANEJADOR DE CRAFT C6 · RECIPE #{apiRecipe.recipe.id} · ITEM #{apiRecipe.recipe.recipe_item_id}
                    </span>
                    <h3 style={{ margin: 0 }}>
                      {apiRecipe.recipe.recipe_item_name} → {apiRecipe.recipe.product_name}
                    </h3>
                    <small style={{ color: '#a7b4c4' }}>
                      Chance {apiRecipe.recipe.success_rate}% · Craft Lv.{apiRecipe.recipe.craft_level} · MP {apiRecipe.recipe.mp_consume} · Produto #{apiRecipe.recipe.product_item_id}
                      {apiRecipe.recipe.product_grade && apiRecipe.recipe.product_grade !== 'NONE' ? ` · Grade ${apiRecipe.recipe.product_grade}` : ''}
                    </small>
                  </div>
                </div>

                <div className="filter-pills" style={{ alignItems: 'center' }}>
                  <ShareTriggerButton
                    compact
                    context={{
                      entityType: 'workshop',
                      entityId: `${apiRecipe.recipe.recipe_item_id}-x${apiRecipeQty}`,
                      title: `Craft Workshop: ${apiRecipeQty}× ${apiRecipe.recipe.product_name}`,
                      description: `${apiRecipe.recipe.recipe_item_name} (${apiRecipe.recipe.success_rate}%) · Craft Lv.${apiRecipe.recipe.craft_level}`,
                      canonicalPath: `/workshop/${apiRecipe.recipe.recipe_item_id}`,
                      grade: apiRecipe.recipe.product_grade && apiRecipe.recipe.product_grade !== 'NONE' ? apiRecipe.recipe.product_grade : undefined,
                      iconPath: apiRecipe.recipe.icon_file ? `/api/assets/icon/${apiRecipe.recipe.icon_file}` : undefined,
                      highlights: [
                        `Quantidade: ${apiRecipeQty}×`,
                        `Chance: ${apiRecipe.recipe.success_rate}%`,
                        `Craft Lv: ${apiRecipe.recipe.craft_level}`,
                        `Materiais: ${apiPlan.rows.length}`,
                      ],
                      state: { recipeId: apiRecipe.recipe.recipe_item_id, qty: apiRecipeQty },
                      tableRows: apiPlan.rows.slice(0, 15).map((m) => ({
                        Material: m.name,
                        Total: m.required,
                      })),
                    }}
                  />
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    Qtd.:
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={apiRecipeQty}
                      aria-label="Quantidade de crafts planejados"
                      onChange={(e) => setApiRecipeQty(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                      style={{ width: 58 }}
                    />
                  </label>
                  <button type="button" className={`pill ${viewMode === 'graph' ? 'is-active' : ''}`} onClick={() => setViewMode('graph')}>Grafo</button>
                  <button type="button" className={`pill ${viewMode === 'list' ? 'is-active' : ''}`} onClick={() => setViewMode('list')}>Lista</button>
                  <button type="button" className="pill" onClick={() => onNavigate(`/items/${apiRecipe.recipe.recipe_item_id}`)}>Abrir Receita</button>
                  <button type="button" className="pill" onClick={() => onNavigate(`/graph/recipe:${apiRecipe.recipe.recipe_item_id}`)}>Ver no Grafo</button>
                  <PlayerPlanActionButton
                    compact
                    className="pill is-active"
                    label="+ Player Hub"
                    action={{
                      kind: 'craft',
                      recipeKey: String(apiRecipe.recipe.recipe_item_id),
                      targetName: apiRecipe.recipe.product_name,
                      grade: apiRecipe.recipe.product_grade && apiRecipe.recipe.product_grade !== 'NONE' ? apiRecipe.recipe.product_grade : 'NG',
                      quantity: apiRecipeQty,
                      successRatePct: apiRecipe.recipe.success_rate,
                    }}
                  />
                </div>
              </div>

              {viewMode === 'graph' ? (
                <div className="workshop-graph-viewport" tabIndex={0} role="region" aria-label={`Grafo de craft de ${apiRecipe.recipe.product_name}`} style={{ marginTop: 10 }}>
                  <svg
                    viewBox={`0 0 880 ${apiPlan.svgHeight}`}
                    style={{ width: zoom === 1 ? '100%' : `${Math.round(100 * zoom)}%`, height: 'auto', display: 'block' }}
                    role="img"
                    aria-label={`Dependências de craft para ${apiRecipe.recipe.recipe_item_name}`}
                  >
                    {apiPlan.svgEdges.map((edge, idx) => {
                      const from = apiPlan.nodeMap.get(edge.from)
                      const to = apiPlan.nodeMap.get(edge.to)
                      if (!from || !to) return null
                      const x1 = from.x + 250
                      const y1 = from.y + 27
                      const x2 = to.x
                      const y2 = to.y + 27
                      const midX = (x1 + x2) / 2
                      return (
                        <path
                          key={`api-edge-${idx}`}
                          d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke="#54c6d8"
                          strokeWidth="1.6"
                          opacity="0.72"
                        />
                      )
                    })}
                    {apiPlan.svgNodes.map((node) => {
                      const st = STATUS_STYLE[node.status]
                      return (
                        <g
                          key={node.id}
                          transform={`translate(${node.x}, ${node.y})`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => onNavigate(`/items/${node.itemId}`)}
                        >
                          <rect width="250" height="54" rx="7" fill={st.bg} stroke={st.color} strokeWidth="1.4" />
                          <rect x="0" y="50" width={Math.round((250 * node.progressPct) / 100)} height="4" rx="2" fill={st.color} opacity="0.75" />
                          <text x="12" y="21" fill="#eef2f7" fontSize="11.5" fontWeight="700">{node.label.slice(0, 29)}</text>
                          <text x="12" y="39" fill={st.color} fontSize="10">{node.sub.slice(0, 36)}</text>
                        </g>
                      )
                    })}
                  </svg>
                </div>
              ) : (
                <KaosItemTable ariaLabel="Ingredientes diretos do Recipe">
                  <thead>
                    <tr><th>Ingrediente Direto</th><th>Qtd. ({apiPlan.qty}×)</th><th>Tipo</th><th>Origem Principal</th></tr>
                  </thead>
                  <tbody>
                    {apiRecipe.ingredients.map((ing) => (
                      <tr key={`list-ing-${ing.itemId}`}>
                        <td>
                          <KaosItemCell
                            itemId={ing.itemId}
                            name={ing.name}
                            iconSize={26}
                            recipeIconSize={20}
                            onOpenItem={() => onNavigate(`/items/${ing.itemId}`)}
                          />
                        </td>
                        <td className="is-num"><strong>×{(ing.count * apiPlan.qty).toLocaleString('pt-BR')}</strong></td>
                        <td>
                          {ing.isCraftable && ing.subRecipeItemId ? (
                            <button type="button" className="pill is-active" onClick={() => loadApiRecipeByKey(ing.subRecipeItemId!)}>
                              Intermediário (Craft)
                            </button>
                          ) : (
                            <span className="mini-tag gold">Direto</span>
                          )}
                        </td>
                        <td>
                          {ing.topSource ? (
                            <button type="button" className="inline-link" onClick={() => onNavigate(`/monsters/${ing.topSource!.npcId}`)}>
                              {ing.topSource.npcName} ({ing.topSource.method} {ing.topSource.chancePct}%)
                            </button>
                          ) : (
                            <span>{ing.dropCount + ing.spoilCount > 0 ? `${ing.dropCount}D / ${ing.spoilCount}S` : '—'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </KaosItemTable>
              )}

              <section className="subpanel" aria-labelledby="c6-direct-ing-h" style={{ marginTop: 12 }}>
                <header>
                  <h4 id="c6-direct-ing-h">Ingredientes Diretos ({apiRecipe.ingredients.length})</h4>
                  <span>{apiPlan.qty}× craft{apiPlan.qty > 1 ? 's' : ''}</span>
                </header>
                <ul className="compact-links-list">
                  {apiRecipe.ingredients.map((ing) => (
                    <li key={`dir-${ing.itemId}`}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.icon_file} name={ing.name} size={22} />
                        <button type="button" className="inline-link" onClick={() => onNavigate(`/items/${ing.itemId}`)}>
                          {ing.name} <small>#{ing.itemId}</small>
                        </button>
                        {ing.isCraftable && ing.subRecipeItemId && (
                          <button type="button" className="mini-tag gold" onClick={() => loadApiRecipeByKey(ing.subRecipeItemId!)}>
                            Abrir Sub-Receita
                          </button>
                        )}
                      </span>
                      <strong className="loot-chance">×{ing.count * apiPlan.qty}</strong>
                    </li>
                  ))}
                </ul>
              </section>

              {apiRecipe.intermediateRecipes.length > 0 && (
                <section className="subpanel" aria-labelledby="c6-inter-h" style={{ marginTop: 10 }}>
                  <header>
                    <h4 id="c6-inter-h">Materiais Intermediários Recursivos ({apiRecipe.intermediateRecipes.length})</h4>
                    <span>Expansão automática C6</span>
                  </header>
                  <div style={{ display: 'grid', gap: 8, padding: '8px 10px' }}>
                    {apiRecipe.intermediateRecipes.map((inter) => (
                      <div key={`inter-box-${inter.recipeId}`} style={{ border: '1px solid rgba(214,179,106,0.22)', borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong>
                            {inter.productName} ×{inter.totalNeeded * apiPlan.qty}
                            <small style={{ marginLeft: 6, color: '#a7b4c4' }}>
                              ({inter.craftsNeeded * apiPlan.qty} crafts · {inter.successRate}% · Lv.{inter.craftLevel})
                            </small>
                          </strong>
                          <button type="button" className="pill" onClick={() => loadApiRecipeByKey(inter.recipeItemId)}>
                            Planejar separado →
                          </button>
                        </div>
                        <div className="chip-cloud" style={{ marginTop: 6 }}>
                          {inter.ingredients.map((si) => (
                            <button
                              key={`si-${inter.recipeId}-${si.itemId}`}
                              type="button"
                              className="link-chip"
                              onClick={() => onNavigate(`/items/${si.itemId}`)}
                            >
                              {si.name} ×{si.countPerCraft * inter.craftsNeeded * apiPlan.qty}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <>
              <div className="window-head-row">
                <div>
                  <span className="eyebrow">2. GRAFO DE DEPENDÊNCIAS ({active.entries.length} RECEITAS)</span>
                  <h3>Matérias-Primas → Intermediários → Finais</h3>
                </div>
                <div className="filter-pills">
                  <button type="button" className={`pill ${viewMode === 'graph' ? 'is-active' : ''}`} onClick={() => setViewMode('graph')}>Grafo</button>
                  <button type="button" className={`pill ${viewMode === 'list' ? 'is-active' : ''}`} onClick={() => setViewMode('list')}>Lista</button>
                  {advancedMode && (
                    <>
                      <button type="button" className="pill" disabled={undoStack.length === 0} onClick={handleUndo}>↶ Desfazer</button>
                      <button type="button" className="pill" disabled={redoStack.length === 0} onClick={handleRedo}>↷ Refazer</button>
                      <button type="button" className={`pill ${compactNodes ? 'is-active' : ''}`} onClick={() => setCompactNodes((v) => !v)}>Compacto</button>
                      <button type="button" className={`pill ${showMinimap ? 'is-active' : ''}`} onClick={() => setShowMinimap((v) => !v)}>Minimapa</button>
                      <button type="button" className={`pill ${expandedCanvas ? 'is-active' : ''}`} onClick={() => setExpandedCanvas((v) => !v)}>
                        {expandedCanvas ? 'Recolher' : 'Expandir'}
                      </button>
                      <button type="button" className="pill" aria-label="Reduzir zoom" onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}>−</button>
                      <button type="button" className="pill" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}>{Math.round(zoom * 100)}%</button>
                      <button type="button" className="pill" aria-label="Aumentar zoom" onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}>+</button>
                    </>
                  )}
                </div>
              </div>

          {active.entries.length === 0 ? (
            <div className="workshop-empty-canvas">
              <p className="window-note">
                Nenhuma receita adicionada ainda. Escolha uma receita no catálogo ao lado (clique em <strong>+</strong> ou arraste para cá) ou clique em <strong>+ Adicionar Receita</strong> para calcular materiais, faltantes e custos reais (nenhum estoque ou preço é inventado).
              </p>
            </div>
          ) : (
            <>
              <div className="cp-summary-chips" style={{ marginBottom: 8 }}>
                {active.entries.map((e) => (
                  <span key={e.recipeKey}>
                    {e.quantity}× {e.recipeKey} ({e.successRatePct}%)
                    <button
                      type="button"
                      className="pill"
                      style={{ marginInlineStart: 6, minBlockSize: 18, padding: '0 5px' }}
                      aria-label={`Remover ${e.recipeKey}`}
                      onClick={() => updateActive((cur) => ({ ...cur, entries: cur.entries.filter((x) => x.recipeKey !== e.recipeKey) }))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              {viewMode === 'graph' ? (
                <div
                  className={`workshop-graph-viewport ${expandedCanvas ? 'is-expanded' : ''} ${isPanning ? 'is-panning' : ''}`}
                  tabIndex={0}
                  role="region"
                  aria-label="Área interativa do grafo de dependências"
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest('g')) return
                    setIsPanning(true)
                    panOrigin.current = { x: pan.x, y: pan.y, startX: e.clientX, startY: e.clientY }
                  }}
                  onMouseMove={(e) => {
                    if (!isPanning) return
                    setPan({
                      x: panOrigin.current.x + (e.clientX - panOrigin.current.startX),
                      y: panOrigin.current.y + (e.clientY - panOrigin.current.startY),
                    })
                  }}
                  onMouseUp={() => setIsPanning(false)}
                  onMouseLeave={() => setIsPanning(false)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const raw = e.dataTransfer.getData(KAOS_DND_MIME)
                    const entity = raw ? parseDragEntity(raw) : null
                    if (entity?.recipeKey) addRecipeToActive(entity.recipeKey, addQty, addRate)
                  }}
                >
                  <svg
                    width={positionedNodes.width * zoom}
                    height={positionedNodes.height * zoom}
                    viewBox={`0 0 ${positionedNodes.width} ${positionedNodes.height}`}
                    style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}
                    role="img"
                    aria-label="Grafo de dependências do Craft Workshop"
                  >
                    {result.edges.map((edge) => {
                      const from = positionedNodes.positions.get(edge.fromId)
                      const to = positionedNodes.positions.get(edge.toId)
                      if (!from || !to) return null
                      const isLit = !highlightedIds || (highlightedIds.has(edge.fromId) && highlightedIds.has(edge.toId))
                      const x1 = from.x + 250
                      const y1 = from.y + nodeHeight / 2
                      const x2 = to.x
                      const y2 = to.y + nodeHeight / 2
                      const midX = (x1 + x2) / 2
                      return (
                        <path
                          key={`${edge.fromId}->${edge.toId}`}
                          d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke={isLit ? '#54c6d8' : '#263445'}
                          strokeWidth={isLit ? 2 : 1.2}
                          opacity={isLit ? 0.9 : 0.35}
                        />
                      )
                    })}

                    {[...positionedNodes.positions.values()].map(({ x, y, node }) => {
                      const st = STATUS_STYLE[node.status]
                      const isDimmed = highlightedIds && !highlightedIds.has(node.id)
                      const progressPct = node.required > 0 ? Math.min(100, Math.round((node.available / node.required) * 100)) : 100
                      const iconUrl = resolveMaterialIconUrl(node.label, node.recipeKey)
                      return (
                        <g
                          key={node.id}
                          transform={`translate(${x}, ${y})`}
                          style={{ cursor: 'pointer', opacity: isDimmed ? 0.32 : 1 }}
                          onClick={() => setSelectedNodeId((cur) => (cur === node.id ? null : node.id))}
                        >
                          <rect width="250" height={nodeHeight} rx="7" fill={st.bg} stroke={st.color} strokeWidth={selectedNodeId === node.id ? 2.4 : 1.3} />
                          <rect x="0" y={nodeHeight - 4} width={Math.round((250 * progressPct) / 100)} height="4" rx="2" fill={st.color} opacity="0.7" />
                          {iconUrl ? (
                            <image href={iconUrl} x="10" y={Math.round((nodeHeight - 32) / 2)} width="32" height="32" />
                          ) : (
                            <rect x="10" y={Math.round((nodeHeight - 30) / 2)} width="30" height="30" rx="5" fill="#0d1726" stroke="#64748b" strokeDasharray="3 2" />
                          )}
                          <text x="50" y="21" fill="#eef2f7" fontSize="12" fontWeight="700">{node.label.slice(0, 24)}</text>
                          <text x="50" y="38" fill={st.color} fontSize="10.5">
                            {st.label} · Nec: {node.required} · Est: {node.available}
                          </text>
                          {!compactNodes && (
                            <text x="50" y="53" fill="#a7b4c4" fontSize="9.5">
                              {node.missing > 0 ? `Falta: ${node.missing}` : 'Coberto'} · {node.unitPrice === null ? 'Preço: ?' : `${node.unitPrice} a/un`}
                            </text>
                          )}
                        </g>
                      )
                    })}
                  </svg>

                  {showMinimap && (
                    <div className="workshop-minimap" role="region" aria-label="Minimapa do grafo">
                      <svg viewBox={`0 0 ${positionedNodes.width} ${positionedNodes.height}`} width="136" height="58">
                        {[...positionedNodes.positions.values()].map(({ x, y, node }) => (
                          <rect
                            key={`mm-${node.id}`}
                            x={x}
                            y={y}
                            width="230"
                            height={nodeHeight}
                            rx="4"
                            fill={selectedNodeId === node.id ? '#54c6d8' : STATUS_STYLE[node.status].color}
                            opacity={selectedNodeId === node.id ? 1 : 0.55}
                          />
                        ))}
                      </svg>
                    </div>
                  )}
                </div>
              ) : (
                <table className="kaos-table">
                  <thead>
                    <tr><th>Camada</th><th>Entidade</th><th>Status</th><th>Nec.</th><th>Est.</th><th>Falta</th></tr>
                  </thead>
                  <tbody>
                    {result.nodes.map((n) => (
                      <tr key={n.id}>
                        <td>{n.tier === 0 ? 'Matéria-prima' : n.tier === 1 ? 'Intermediário' : 'Final'}</td>
                        <td><strong>{n.label}</strong></td>
                        <td><span style={{ color: STATUS_STYLE[n.status].color }}>{STATUS_STYLE[n.status].label}</span></td>
                        <td>{n.required}</td>
                        <td>{n.available}</td>
                        <td>{n.missing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {compareTarget && compareResult && (
            <div className="compare-columns" style={{ marginTop: 12 }}>
              <div className="opportunity-card">
                <strong>{active.name} (Ativo)</strong>
                <p>{result.nodes.length} nós · {result.shoppingList.filter((r) => r.missing > 0).length} faltantes · {formatHonestCost(result.economics.acquisitionCostMissing)}</p>
              </div>
              <div className="opportunity-card">
                <strong>{compareTarget.name}</strong>
                <p>{compareResult.nodes.length} nós · {compareResult.shoppingList.filter((r) => r.missing > 0).length} faltantes</p>
              </div>
            </div>
          )}
            </>
          )}
        </section>

        {/* Coluna 3: Planejamento, Estoque, Lista de Compras & Incerteza */}
        <aside className="l2-window-box workshop-plan-col" aria-label="Planejamento e lista de compras">
          {apiRecipe && apiPlan ? (
            <>
              <span className="eyebrow">3. RECURSOS CONSOLIDADOS C6</span>
              <h3>Totais Base ({apiPlan.rows.length} materiais)</h3>
              <dl className="l2-inv-metrics">
                <div><dt>Chance / Tentativas</dt><dd>{apiRecipe.recipe.success_rate}% ({apiPlan.expectedAttempts}× méd.)</dd></div>
                <div><dt>Craft Lv. / MP</dt><dd>Lv.{apiRecipe.recipe.craft_level} · {apiRecipe.recipe.mp_consume * apiPlan.qty} MP</dd></div>
                <div>
                  <dt>Aquisição Faltante</dt>
                  <dd>
                    {apiPlan.unknownPrices.length > 0
                      ? apiPlan.knownMissingCost > 0
                        ? `${formatLocaleNumber(locale, apiPlan.knownMissingCost)} a (+${apiPlan.unknownPrices.length} sem preço)`
                        : `Preço pendente (${apiPlan.unknownPrices.length})`
                      : `${formatLocaleNumber(locale, apiPlan.knownMissingCost)} a`}
                  </dd>
                </div>
                <div><dt>Intermediários</dt><dd>{apiRecipe.intermediateRecipes.length} sub-receitas</dd></div>
              </dl>

              <h4 style={{ marginTop: 12 }}>Lista Consolidada de Materiais ({apiPlan.rows.length})</h4>
              <div className="workshop-shopping-list">
                {apiPlan.rows.map((row) => (
                  <div key={`api-mat-${row.itemId}`} className="workshop-shop-row">
                    <ItemIcon entityKind="item" canonicalId={row.itemId} iconKey={row.icon_file} name={row.name} size={28} />
                    <div className="workshop-shop-copy">
                      <button type="button" className="inline-link" onClick={() => onNavigate(`/items/${row.itemId}`)}>
                        <strong>{row.name}</strong>
                      </button>
                      <small>
                        Nec: {row.required} · Falta: <strong>{row.missing}</strong>
                        {row.dropCount + row.spoilCount > 0 ? ` · ${row.spoilCount}S/${row.dropCount}D` : ''}
                      </small>
                    </div>
                    <input
                      type="number"
                      min={0}
                      style={{ width: 62 }}
                      aria-label={`Estoque de ${row.name}`}
                      title="Estoque próprio"
                      value={row.available}
                      onChange={(e) => setApiStock((cur) => ({ ...cur, [row.itemId]: Math.max(0, Number(e.target.value) || 0) }))}
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="?"
                      style={{ width: 76 }}
                      aria-label={`Preço unitário de ${row.name}`}
                      title="Preço unitário em Adena (vazio se desconhecido)"
                      value={row.unitPrice === null ? '' : row.unitPrice}
                      onChange={(e) => {
                        const raw = e.target.value.trim()
                        setApiPrices((cur) => ({ ...cur, [row.itemId]: raw === '' ? null : Math.max(0, Number(raw) || 0) }))
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="cp-gap-alert" style={{ marginTop: 10 }}>
                <strong>Proveniência:</strong> Recipe #{apiRecipe.recipe.id} · Item #{apiRecipe.recipe.recipe_item_id} → Produto #{apiRecipe.recipe.product_item_id} · Crônica {apiRecipe.provenance.chronicle} · Fonte: {apiRecipe.provenance.source} (<code>{apiRecipe.provenance.tables.join(', ')}</code>).
              </div>

              <div className="sets-action-row" style={{ marginTop: 10 }}>
                <button type="button" className="detail-action ghost" onClick={() => onNavigate(`/graph/recipe:${apiRecipe.recipe.recipe_item_id}`)}>
                  Abrir no Knowledge Graph →
                </button>
                <button type="button" className="detail-action ghost" onClick={() => onNavigate('/farm')}>
                  Localizar faltantes no Smart Farm →
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="eyebrow">3. PLANEJAMENTO & CUSTO REAL</span>
              <h3>Resumo Financeiro & Incerteza</h3>
          <dl className="l2-inv-metrics">
            <div><dt>Aquisição Faltante</dt><dd>{formatHonestCost(result.economics.acquisitionCostMissing)}</dd></div>
            <div><dt>Valor Estoque Próprio</dt><dd>{formatHonestCost(result.economics.ownStockValueUsed)}</dd></div>
            <div><dt>Custo/Tentativa (c/ taxas)</dt><dd>{formatHonestCost(result.economics.costPerAttemptSet)}</dd></div>
            <div><dt>Lucro Financeiro</dt><dd>{fmtProfit(result.economics.financialProfit)}</dd></div>
          </dl>

          {active.entries.length > 0 && !result.economics.isCostComplete && (
            <div className="cp-gap-alert">
              <strong>Custo incompleto:</strong> informe o preço de {result.economics.unknownPriceMaterials.join(', ')} para obter o total fechado (preço desconhecido nunca é contabilizado como 0).
            </div>
          )}

          <h4 style={{ marginTop: 12 }}>Lista de Compras ({result.shoppingList.length})</h4>
          {result.shoppingList.length === 0 ? (
            <p className="window-note">Adicione uma receita para listar materiais e faltantes.</p>
          ) : (
            <div className="workshop-shopping-list">
              {result.shoppingList.map((row) => {
                const ref = ITEM_ICON_BY_NAME.get(row.name.toLowerCase())
                return (
                  <div key={row.name} className="workshop-shop-row">
                    <ItemIcon entityKind="item" canonicalId={ref?.id ?? row.name} iconKey={ref?.icon} name={row.name} size={28} />
                    <div className="workshop-shop-copy">
                      <strong>{row.name}</strong>
                      <small>Nec: {row.required} · Falta: <strong>{row.missing}</strong></small>
                    </div>
                    <input
                      type="number"
                      min={0}
                      style={{ width: 62 }}
                      aria-label={`Estoque de ${row.name}`}
                      title="Estoque próprio"
                      value={row.available}
                      onChange={(e) =>
                        updateActive((cur) => ({
                          ...cur,
                          warehouseStock: { ...cur.warehouseStock, [row.name]: Math.max(0, Number(e.target.value) || 0) },
                        }))
                      }
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="?"
                      style={{ width: 76 }}
                      aria-label={`Preço unitário de ${row.name}`}
                      title="Preço unitário em Adena (deixe vazio se desconhecido)"
                      value={row.unitPrice === null ? '' : row.unitPrice}
                      onChange={(e) => {
                        const raw = e.target.value.trim()
                        updateActive((cur) => ({
                          ...cur,
                          unitPrices: { ...cur.unitPrices, [row.name]: raw === '' ? null : Math.max(0, Number(raw) || 0) },
                        }))
                      }}
                    />
                  </div>
                )
              })}
            </div>
          )}

          <div className="sets-action-row" style={{ marginTop: 12 }}>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/farm')}>
              Localizar faltantes no Smart Farm →
            </button>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/clan')}>
              Compartilhar no Discord
            </button>
          </div>
            </>
          )}
        </aside>
          </div>
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
