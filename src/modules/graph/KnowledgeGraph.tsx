import { useEffect, useMemo, useState } from 'react'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import {
  fetchApiItemDetail,
  fetchApiMonsterDetail,
  fetchApiRecipeDetail,
  fetchApiRecipes,
  type ApiItemDetail,
  type ApiMonsterDetail,
  type ApiRecipeDetail,
  type ApiRecipeSummary,
} from '../../lib/kaosApiClient'
import {
  buildKnowledgeSubgraph,
  listGraphSeeds,
  type GraphNodeKind,
  type KnowledgeEdge,
  type KnowledgeGraphView,
  type KnowledgeNode,
} from '../../lib/knowledgeGraphEngine'

function layoutRadialNodes(
  rawNodes: Array<Omit<KnowledgeNode, 'x' | 'y'>>,
): KnowledgeNode[] {
  const cx = 420
  const cy = 240
  const byDepth: Record<0 | 1 | 2, Array<Omit<KnowledgeNode, 'x' | 'y'>>> = { 0: [], 1: [], 2: [] }
  for (const n of rawNodes) {
    const bucket: 0 | 1 | 2 = n.depth <= 0 ? 0 : n.depth === 1 ? 1 : 2
    byDepth[bucket].push(n)
  }

  const positioned: KnowledgeNode[] = []
  byDepth[0].forEach((n) => positioned.push({ ...n, x: cx, y: cy }))
  byDepth[1].forEach((n, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(1, byDepth[1].length) - Math.PI / 2
    positioned.push({
      ...n,
      x: Math.round(cx + Math.cos(angle) * 145),
      y: Math.round(cy + Math.sin(angle) * 120),
    })
  })
  byDepth[2].forEach((n, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(1, byDepth[2].length) - Math.PI / 2 + 0.14
    positioned.push({
      ...n,
      x: Math.round(cx + Math.cos(angle) * 290),
      y: Math.round(cy + Math.sin(angle) * 195),
    })
  })
  return positioned
}

function buildLiveRecipeGraph(
  detail: ApiRecipeDetail,
  maxDepth: 1 | 2,
  allowedKinds: GraphNodeKind[],
): { graph: KnowledgeGraphView; provenance: string; workshopRoute: string } {
  const allow = new Set(allowedKinds)
  const nodesMap = new Map<string, Omit<KnowledgeNode, 'x' | 'y'>>()
  const edges: KnowledgeEdge[] = []
  const maxNodes = 32

  const rootId = `recipe:${detail.recipe.recipe_item_id}`
  nodesMap.set(rootId, {
    id: rootId,
    kind: 'recipe',
    label: detail.recipe.recipe_item_name,
    subtitle: `Recipe #${detail.recipe.id} · Item #${detail.recipe.recipe_item_id} · ${detail.recipe.success_rate}% · Craft Lv.${detail.recipe.craft_level} · MP ${detail.recipe.mp_consume}`,
    route: `/items/${detail.recipe.recipe_item_id}`,
    depth: 0,
  })

  const addNode = (node: Omit<KnowledgeNode, 'x' | 'y'>) => {
    if (nodesMap.has(node.id)) return true
    if (nodesMap.size >= maxNodes) return false
    if (node.depth > 0 && !allow.has(node.kind)) return false
    nodesMap.set(node.id, node)
    return true
  }

  // Produto final
  const prodId = `item:${detail.recipe.product_item_id}`
  if (
    addNode({
      id: prodId,
      kind: 'set',
      label: `${detail.recipe.product_name} (#${detail.recipe.product_item_id})`,
      subtitle: `Produto final · Grade ${detail.recipe.product_grade || 'NG'} · Qtd. ×${detail.recipe.product_count}`,
      route: `/items/${detail.recipe.product_item_id}`,
      depth: 1,
    })
  ) {
    edges.push({
      id: `${rootId}->${prodId}`,
      from: rootId,
      to: prodId,
      relation: `Produz ×${detail.recipe.product_count} (${detail.recipe.success_rate}%)`,
    })
  }

  // Ingredientes diretos
  for (const ing of detail.ingredients) {
    if (ing.itemId === detail.recipe.recipe_item_id) continue
    const ingNodeId = ing.isCraftable && ing.subRecipeItemId ? `recipe:${ing.subRecipeItemId}` : `item:${ing.itemId}`
    const ingKind: GraphNodeKind = ing.isCraftable ? 'recipe' : 'material'
    if (
      addNode({
        id: ingNodeId,
        kind: ingKind,
        label: ing.name,
        subtitle: `Item #${ing.itemId} · Qtd. ×${ing.count}${ing.isCraftable ? ' · Intermediário craftável' : ''}${ing.dropCount + ing.spoilCount > 0 ? ` · ${ing.spoilCount}S/${ing.dropCount}D` : ''}`,
        route: ing.isCraftable && ing.subRecipeItemId ? `/workshop/${ing.subRecipeItemId}` : `/items/${ing.itemId}`,
        depth: 1,
      })
    ) {
      edges.push({
        id: `${rootId}->${ingNodeId}`,
        from: rootId,
        to: ingNodeId,
        relation: `Requer ×${ing.count}`,
      })
    }

    if (maxDepth === 2 && ing.topSource && nodesMap.has(ingNodeId)) {
      const mobId = `monster:${ing.topSource.npcId}`
      if (
        addNode({
          id: mobId,
          kind: 'monster',
          label: ing.topSource.npcName,
          subtitle: `NPC #${ing.topSource.npcId} · ${ing.topSource.method} ${ing.topSource.chancePct}%`,
          route: `/monsters/${ing.topSource.npcId}`,
          depth: 2,
        })
      ) {
        edges.push({
          id: `${ingNodeId}->${mobId}`,
          from: ingNodeId,
          to: mobId,
          relation: `${ing.topSource.method} ${ing.topSource.chancePct}%`,
        })
      }
    }
  }

  // Monstros que dropam/spoilam a própria receita
  const recipeSources = [
    ...detail.recipeObtainment.spoiledBy.slice(0, 2).map((s) => ({ ...s, method: 'Spoil' as const })),
    ...detail.recipeObtainment.droppedBy.slice(0, 2).map((d) => ({ ...d, method: 'Drop' as const })),
  ]
  for (const src of recipeSources) {
    const mobId = `monster:${src.npc_id}`
    if (
      addNode({
        id: mobId,
        kind: 'monster',
        label: src.npc_name,
        subtitle: `NPC #${src.npc_id} · Fornece a receita via ${src.method} (${src.chance_pct}%)`,
        route: `/monsters/${src.npc_id}`,
        depth: 1,
      })
    ) {
      edges.push({
        id: `${mobId}->${rootId}`,
        from: mobId,
        to: rootId,
        relation: `${src.method} receita (${src.chance_pct}%)`,
      })
    }
  }

  // Sub-ingredientes de intermediários (salto 2)
  if (maxDepth === 2) {
    for (const inter of detail.intermediateRecipes) {
      const parentId = `recipe:${inter.recipeItemId}`
      if (!nodesMap.has(parentId)) continue
      for (const si of inter.ingredients.slice(0, 4)) {
        const subId = `item:${si.itemId}`
        if (
          addNode({
            id: subId,
            kind: 'material',
            label: si.name,
            subtitle: `Matéria-prima #${si.itemId} · Usado em ${inter.productName} (×${si.countPerCraft * inter.craftsNeeded} total)`,
            route: `/items/${si.itemId}`,
            depth: 2,
          })
        ) {
          edges.push({
            id: `${parentId}->${subId}`,
            from: parentId,
            to: subId,
            relation: `Sub-ingrediente ×${si.countPerCraft}`,
          })
        }
      }
    }
  }

  return {
    graph: {
      rootId,
      nodes: layoutRadialNodes([...nodesMap.values()]),
      edges,
      truncated: nodesMap.size >= maxNodes,
    },
    provenance: `Recipe #${detail.recipe.id} · Item #${detail.recipe.recipe_item_id} → Produto #${detail.recipe.product_item_id} · ${detail.provenance.chronicle} · ${detail.provenance.source} (${detail.provenance.tables.join(', ')})`,
    workshopRoute: `/workshop/${detail.recipe.recipe_item_id}`,
  }
}

function buildLiveItemGraph(
  detail: ApiItemDetail,
  allowedKinds: GraphNodeKind[],
): { graph: KnowledgeGraphView; provenance: string; workshopRoute?: string } {
  const allow = new Set(allowedKinds)
  const nodesMap = new Map<string, Omit<KnowledgeNode, 'x' | 'y'>>()
  const edges: KnowledgeEdge[] = []
  const maxNodes = 32
  const rootId = `item:${detail.item.id}`
  nodesMap.set(rootId, {
    id: rootId,
    kind: 'material',
    label: `${detail.item.name} (#${detail.item.id})`,
    subtitle: `Item #${detail.item.id} · ${detail.item.type} · Grade ${detail.item.grade || 'NG'}`,
    route: `/items/${detail.item.id}`,
    depth: 0,
  })
  const addNode = (node: Omit<KnowledgeNode, 'x' | 'y'>) => {
    if (nodesMap.has(node.id) || nodesMap.size >= maxNodes) return false
    if (node.depth > 0 && !allow.has(node.kind)) return false
    nodesMap.set(node.id, node)
    return true
  }

  for (const r of detail.recipes.slice(0, 6)) {
    const rid = `recipe:${r.recipe_item_id}`
    if (addNode({ id: rid, kind: 'recipe', label: r.recipe_item_name, subtitle: `Recipe #${r.id} · ${r.success_rate}% → ${r.product_name}`, route: `/workshop/${r.recipe_item_id}`, depth: 1 })) {
      edges.push({ id: `${rootId}->${rid}`, from: rootId, to: rid, relation: `Receita (${r.success_rate}%)` })
    }
  }
  for (const r of (detail.usedInRecipes ?? []).slice(0, 8)) {
    const rid = `recipe:${r.recipe_item_id}`
    if (addNode({ id: rid, kind: 'recipe', label: r.product_name, subtitle: `Recipe #${r.id} · Requer ×${r.quantity} · ${r.success_rate}%`, route: `/workshop/${r.recipe_item_id}`, depth: 1 })) {
      edges.push({ id: `${rootId}->${rid}`, from: rootId, to: rid, relation: `Ingrediente ×${r.quantity}` })
    }
  }
  for (const sp of detail.spoiledBy.slice(0, 6)) {
    const mid = `monster:${sp.npc_id}`
    if (addNode({ id: mid, kind: 'monster', label: sp.npc_name, subtitle: `NPC #${sp.npc_id} · Spoil ${sp.chance_pct}%`, route: `/monsters/${sp.npc_id}`, depth: 1 })) {
      edges.push({ id: `${mid}->${rootId}`, from: mid, to: rootId, relation: `Spoil ${sp.chance_pct}%` })
    }
  }
  for (const dr of detail.droppedBy.slice(0, 6)) {
    const mid = `monster:${dr.npc_id}`
    if (addNode({ id: mid, kind: 'monster', label: dr.npc_name, subtitle: `NPC #${dr.npc_id} · Drop ${dr.chance_pct}%`, route: `/monsters/${dr.npc_id}`, depth: 1 })) {
      edges.push({ id: `${mid}->${rootId}`, from: mid, to: rootId, relation: `Drop ${dr.chance_pct}%` })
    }
  }

  return {
    graph: { rootId, nodes: layoutRadialNodes([...nodesMap.values()]), edges, truncated: nodesMap.size >= maxNodes },
    provenance: `Item #${detail.item.id} · Interlude C6 · ${detail.provenance?.source ?? 'KAOS SQLite C6'} (${detail.provenance?.tables.join(', ') ?? 'l2_items, l2_droplist, l2_recipes'})`,
    workshopRoute: detail.recipes[0] ? `/workshop/${detail.recipes[0].recipe_item_id}` : undefined,
  }
}

function buildLiveMonsterGraph(
  detail: ApiMonsterDetail,
  allowedKinds: GraphNodeKind[],
): { graph: KnowledgeGraphView; provenance: string; workshopRoute?: string } {
  const allow = new Set(allowedKinds)
  const nodesMap = new Map<string, Omit<KnowledgeNode, 'x' | 'y'>>()
  const edges: KnowledgeEdge[] = []
  const maxNodes = 32
  const rootId = `monster:${detail.npc.id}`
  nodesMap.set(rootId, {
    id: rootId,
    kind: 'monster',
    label: `${detail.npc.name} (Nv.${detail.npc.level})`,
    subtitle: `NPC #${detail.npc.id} · HP ${detail.npc.hp ?? '—'} · ${detail.drops.length} drops · ${detail.spoils.length} spoils`,
    route: `/monsters/${detail.npc.id}`,
    depth: 0,
  })
  const addNode = (node: Omit<KnowledgeNode, 'x' | 'y'>) => {
    if (nodesMap.has(node.id) || nodesMap.size >= maxNodes) return false
    if (node.depth > 0 && !allow.has(node.kind)) return false
    nodesMap.set(node.id, node)
    return true
  }

  for (const sp of detail.spoils.slice(0, 10)) {
    const iid = `item:${sp.item_id}`
    if (addNode({ id: iid, kind: 'material', label: sp.item_name, subtitle: `Item #${sp.item_id} · Spoil ${sp.chance_pct}%`, route: `/items/${sp.item_id}`, depth: 1 })) {
      edges.push({ id: `${rootId}->${iid}`, from: rootId, to: iid, relation: `Spoil ${sp.chance_pct}%` })
    }
  }
  for (const dr of detail.drops.slice(0, 10)) {
    const iid = `item:${dr.item_id}`
    if (addNode({ id: iid, kind: 'material', label: dr.item_name, subtitle: `Item #${dr.item_id} · Drop ${dr.chance_pct}%`, route: `/items/${dr.item_id}`, depth: 1 })) {
      edges.push({ id: `${rootId}->${iid}`, from: rootId, to: iid, relation: `Drop ${dr.chance_pct}%` })
    }
  }

  return {
    graph: { rootId, nodes: layoutRadialNodes([...nodesMap.values()]), edges, truncated: nodesMap.size >= maxNodes },
    provenance: `NPC #${detail.npc.id} · Interlude C6 · KAOS SQLite C6 (l2_npcs, l2_droplist, l2_spawns)`,
    workshopRoute: undefined as string | undefined,
  }
}

const KIND_COLORS: Record<GraphNodeKind, string> = {
  recipe: '#f4a261',
  material: '#90be6d',
  monster: '#e09f3e',
  set: '#56cfe1',
  quest: '#ffd166',
  raid: '#ff7b9c',
  region: '#c792ff',
}

const KIND_LABELS: Record<GraphNodeKind, string> = {
  recipe: 'Recipes',
  material: 'Materiais / Peças',
  monster: 'Monstros',
  set: 'Armor Sets',
  quest: 'Quests',
  raid: 'Raid Bosses',
  region: 'Localizações',
}

interface KnowledgeGraphProps {
  initialSeed?: string
  onNavigate: (to: string) => void
}

export function KnowledgeGraph({ initialSeed, onNavigate }: KnowledgeGraphProps) {
  const [search, setSearch] = useState('')
  const localSeeds = useMemo(() => listGraphSeeds(search), [search])
  const [apiRecipeSeeds, setApiRecipeSeeds] = useState<ApiRecipeSummary[]>([])
  const [selectedSeed, setSelectedSeed] = useState(initialSeed || 'recipe:cokes')
  const [maxDepth, setMaxDepth] = useState<1 | 2>(2)
  const [enabledKinds, setEnabledKinds] = useState<GraphNodeKind[]>([
    'recipe',
    'material',
    'monster',
    'set',
    'quest',
    'raid',
    'region',
  ])
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)

  const [liveRecipe, setLiveRecipe] = useState<ApiRecipeDetail | null>(null)
  const [liveItem, setLiveItem] = useState<ApiItemDetail | null>(null)
  const [liveMonster, setLiveMonster] = useState<ApiMonsterDetail | null>(null)
  const [liveLoading, setLiveLoading] = useState(false)
  const [liveError, setLiveError] = useState<string | null>(null)

  useEffect(() => {
    if (initialSeed) {
      setSelectedSeed(initialSeed)
      setFocusedNodeId(null)
    }
  }, [initialSeed])

  useEffect(() => {
    const q = search.trim()
    if (!q) {
      setApiRecipeSeeds([])
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      const res = await fetchApiRecipes({ q, limit: 15, offset: 0 }, ctrl.signal)
      if (!ctrl.signal.aborted && res) setApiRecipeSeeds(res.items)
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [search])

  // Carrega grafo dinâmico da API C6 para qualquer recipe:<id>, item:<id> ou monster:<id>
  useEffect(() => {
    const recipeMatch = /^recipe:(\d+)$/.exec(selectedSeed)
    const itemMatch = /^item:(\d+)$/.exec(selectedSeed)
    const monsterMatch = /^monster:(\d+)$/.exec(selectedSeed)

    setLiveRecipe(null)
    setLiveItem(null)
    setLiveMonster(null)
    setLiveError(null)

    if (!recipeMatch && !itemMatch && !monsterMatch) {
      setLiveLoading(false)
      return
    }

    const ctrl = new AbortController()
    setLiveLoading(true)

    if (recipeMatch) {
      fetchApiRecipeDetail(recipeMatch[1], ctrl.signal).then((d) => {
        if (ctrl.signal.aborted) return
        setLiveLoading(false)
        if (d?.recipe) setLiveRecipe(d)
        else setLiveError(`Receita #${recipeMatch[1]} não encontrada na API Interlude C6.`)
      })
    } else if (itemMatch) {
      fetchApiItemDetail(itemMatch[1], ctrl.signal).then((d) => {
        if (ctrl.signal.aborted) return
        setLiveLoading(false)
        if (d?.item) setLiveItem(d)
        else setLiveError(`Item #${itemMatch[1]} não encontrado na API Interlude C6.`)
      })
    } else if (monsterMatch) {
      fetchApiMonsterDetail(monsterMatch[1], ctrl.signal).then((d) => {
        if (ctrl.signal.aborted) return
        setLiveLoading(false)
        if (d?.npc) setLiveMonster(d)
        else setLiveError(`Monstro/NPC #${monsterMatch[1]} não encontrado na API Interlude C6.`)
      })
    }
    return () => ctrl.abort()
  }, [selectedSeed])

  const seeds = useMemo(() => {
    const list = [...localSeeds]
    for (const r of apiRecipeSeeds) {
      const id = `recipe:${r.recipe_item_id}`
      if (!list.some((s) => s.id === id)) {
        list.unshift({ id, label: `Recipe C6 · ${r.recipe_item_name} (#${r.recipe_item_id})`, kind: 'recipe' })
      }
    }
    if (selectedSeed && !list.some((s) => s.id === selectedSeed)) {
      const customKind: GraphNodeKind = selectedSeed.startsWith('monster:')
        ? 'monster'
        : selectedSeed.startsWith('item:')
          ? 'material'
          : 'recipe'
      const customLabel =
        liveRecipe?.recipe.recipe_item_name
          ? `Recipe C6 · ${liveRecipe.recipe.recipe_item_name} (#${liveRecipe.recipe.recipe_item_id})`
          : liveItem?.item.name
            ? `Item C6 · ${liveItem.item.name} (#${liveItem.item.id})`
            : liveMonster?.npc.name
              ? `Monstro C6 · ${liveMonster.npc.name} (#${liveMonster.npc.id})`
              : selectedSeed
      list.unshift({ id: selectedSeed, label: customLabel, kind: customKind })
    }
    return list
  }, [localSeeds, apiRecipeSeeds, selectedSeed, liveRecipe, liveItem, liveMonster])

  const liveResult = useMemo(() => {
    if (liveRecipe) return buildLiveRecipeGraph(liveRecipe, maxDepth, enabledKinds)
    if (liveItem) return buildLiveItemGraph(liveItem, enabledKinds)
    if (liveMonster) return buildLiveMonsterGraph(liveMonster, enabledKinds)
    return null
  }, [liveRecipe, liveItem, liveMonster, maxDepth, enabledKinds])

  const graph = useMemo(
    () =>
      liveResult?.graph ??
      buildKnowledgeSubgraph(selectedSeed, { maxDepth, allowedKinds: enabledKinds, maxNodes: 34 }),
    [liveResult, selectedSeed, maxDepth, enabledKinds],
  )

  const activeProvenance =
    liveResult?.provenance ??
    `Entidade local ${selectedSeed} · Crônica Interlude C6 · Fonte: KAOS Atlas Database (atlas.json / platform-bundle)`
  const activeWorkshopRoute = liveResult?.workshopRoute

  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes])
  const focusedNode: KnowledgeNode | undefined =
    (focusedNodeId ? nodeById.get(focusedNodeId) : undefined) ?? graph.nodes[0]

  const toggleKind = (kind: GraphNodeKind) => {
    setEnabledKinds((prev) => (prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]))
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">KAOS KNOWLEDGE GRAPH · RELACIONAMENTOS REAIS E TIPADOS (INTERLUDE C6)</span>
          <h2>Grafo de Conhecimento Interlude C6</h2>
          <p>
            Exploração visual baseada exclusivamente em arestas verificadas da database pública (Recipe → Material → Monstro → Spawn, Set → Peças, Quest → NPC). Zero conexões inventadas e zero dados privados expostos.
          </p>
        </div>
        <div className="discord-auth-box">
          <div className="discord-status-line">
            <span className="status-dot is-ready" />
            <strong>{graph.nodes.length} nós · {graph.edges.length} conexões tipadas</strong>
          </div>
          <p className="discord-note">
            Profundidade máxima controlada ({maxDepth} salto{maxDepth > 1 ? 's' : ''}) para performance estável + lista textual acessível.
          </p>
        </div>
      </section>

      <section className="l2-window-box">
        <div className="map-engine-bar">
          <div className="map-engine-selectors">
            <label className="map-select-field map-search-inline">
              <span>Buscar Entidade Raiz</span>
              <input
                type="search"
                placeholder="Ex.: Cokes, Maestro, Blue Wolf, Zaken…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="map-select-field">
              <span>Entidade Selecionada</span>
              <select
                aria-label="Selecionar entidade raiz do grafo"
                value={selectedSeed}
                onChange={(e) => {
                  setSelectedSeed(e.target.value)
                  setFocusedNodeId(null)
                }}
              >
                {seeds.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
            <label className="map-select-field">
              <span>Profundidade</span>
              <select
                aria-label="Profundidade de expansão do grafo"
                value={maxDepth}
                onChange={(e) => setMaxDepth(Number(e.target.value) === 1 ? 1 : 2)}
              >
                <option value={1}>1 salto (vizinhos diretos)</option>
                <option value={2}>2 saltos (cadeia estendida)</option>
              </select>
            </label>
          </div>
          <div className="map-engine-actions">
            <button type="button" className="pill" onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}>− Zoom</button>
            <span className="map-zoom-readout">{Math.round(zoom * 100)}%</span>
            <button type="button" className="pill" onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}>+ Zoom</button>
          </div>
        </div>

        <div className="map-layers-bar" role="group" aria-label="Filtrar tipos de nós do grafo" style={{ marginTop: 8 }}>
          {(Object.keys(KIND_LABELS) as GraphNodeKind[]).map((k) => {
            const on = enabledKinds.includes(k)
            return (
              <button
                key={k}
                type="button"
                className={`map-layer-chip ${on ? 'is-active' : ''}`}
                aria-pressed={on}
                style={{ '--layer-accent': KIND_COLORS[k] } as React.CSSProperties}
                onClick={() => toggleKind(k)}
              >
                <span className="map-layer-dot" aria-hidden="true" />
                {KIND_LABELS[k]}
              </button>
            )
          })}
        </div>
      </section>

      <div className="companion-grid">
        <section className="l2-window-box">
          {liveLoading && (
            <p className="window-note" style={{ marginBottom: 8 }}>Carregando grafo de relacionamentos Interlude C6…</p>
          )}
          {liveError && (
            <div className="cp-gap-alert" style={{ marginBottom: 8 }}>{liveError}</div>
          )}
          <div
            className="workshop-graph-viewport"
            role="region"
            aria-label="Visualização interativa do Grafo de Conhecimento"
            tabIndex={0}
          >
            <svg
              viewBox="0 0 840 480"
              style={{ width: `${Math.round(100 * zoom)}%`, minWidth: 640, height: 460, display: 'block' }}
              role="img"
              aria-label={`Grafo centrado em ${graph.nodes[0]?.label ?? selectedSeed}`}
            >
              {graph.edges.map((edge) => {
                const a = nodeById.get(edge.from)
                const b = nodeById.get(edge.to)
                if (!a || !b) return null
                const isHighlighted = focusedNode && (edge.from === focusedNode.id || edge.to === focusedNode.id)
                return (
                  <g key={edge.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={isHighlighted ? '#f4d692' : 'rgba(214, 179, 106, 0.32)'}
                      strokeWidth={isHighlighted ? 2.2 : 1.1}
                    />
                  </g>
                )
              })}

              {graph.nodes.map((node) => {
                const isSelected = focusedNode?.id === node.id
                const r = node.depth === 0 ? 17 : node.depth === 1 ? 12 : 9
                return (
                  <g
                    key={node.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setFocusedNodeId(node.id)}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={r}
                      fill={KIND_COLORS[node.kind]}
                      stroke={isSelected ? '#ffffff' : '#0b0f17'}
                      strokeWidth={isSelected ? 3 : 1.5}
                    />
                    <text
                      x={node.x}
                      y={node.y + r + 13}
                      textAnchor="middle"
                      fill="#f1ede3"
                      fontSize={node.depth === 0 ? 11.5 : 9.8}
                      fontWeight={node.depth === 0 ? 700 : 500}
                    >
                      {node.label.slice(0, 26)}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          {graph.truncated && (
            <p className="window-note" style={{ marginTop: 6 }}>
              Exibição limitada aos primeiros 34 nós conectados para garantir resposta instantânea.
            </p>
          )}
        </section>

        <section className="l2-window-box">
          {focusedNode && (() => {
            const numericTail = focusedNode.id.match(/:(\d+)$/)?.[1] ?? focusedNode.route.match(/\/(\d+)$/)?.[1] ?? null
            const assetKind =
              focusedNode.kind === 'monster' || focusedNode.kind === 'raid'
                ? 'monster'
                : focusedNode.kind === 'recipe'
                  ? 'recipe'
                  : focusedNode.kind === 'material'
                    ? 'item'
                    : null
            return (
            <div className="map-marker-detail" style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {assetKind && numericTail && (
                  <ItemIcon entityKind={assetKind} canonicalId={numericTail} name={focusedNode.label} size={44} />
                )}
                <div style={{ minWidth: 0 }}>
                  <span className="eyebrow">{KIND_LABELS[focusedNode.kind].toUpperCase()} · SALTO {focusedNode.depth}</span>
                  <h3 style={{ margin: '2px 0 0' }}>{focusedNode.label}</h3>
                </div>
              </div>
              <p className="map-marker-sub">{focusedNode.subtitle}</p>
              <div className="map-detail-actions">
                <button type="button" className="detail-action" onClick={() => onNavigate(focusedNode.route)}>
                  Abrir Página da Entidade
                </button>
                {activeWorkshopRoute && focusedNode.depth === 0 && (
                  <button type="button" className="pill is-active" onClick={() => onNavigate(activeWorkshopRoute)}>
                    Planejar Craft
                  </button>
                )}
                {focusedNode.id !== selectedSeed &&
                  (focusedNode.kind === 'recipe' || focusedNode.kind === 'material' || focusedNode.kind === 'monster' || focusedNode.kind === 'set' || focusedNode.kind === 'raid') && (
                    <button
                      type="button"
                      className="pill"
                      onClick={() => {
                        setSelectedSeed(focusedNode.id)
                        setFocusedNodeId(null)
                      }}
                    >
                      Centralizar Grafo Aqui
                    </button>
                  )}
              </div>
              <p className="window-note" style={{ marginTop: 8, marginBottom: 0 }}>
                <strong>Proveniência:</strong> {activeProvenance}
              </p>
            </div>
            )
          })()}

          <h3>Lista Acessível de Conexões ({graph.edges.length})</h3>
          <div className="map-audit-table-wrap" role="region" aria-label="Tabela acessível de conexões do grafo" tabIndex={0}>
            <table className="kaos-table">
              <thead>
                <tr>
                  <th>Origem</th>
                  <th>Relação Real</th>
                  <th>Destino</th>
                </tr>
              </thead>
              <tbody>
                {graph.edges.map((e) => (
                  <tr key={e.id}>
                    <td>{nodeById.get(e.from)?.label ?? e.from}</td>
                    <td><span className="hit-kind">{e.relation}</span></td>
                    <td>
                      <button
                        type="button"
                        className="inline-link"
                        onClick={() => {
                          const target = nodeById.get(e.to)
                          if (target) onNavigate(target.route)
                        }}
                      >
                        {nodeById.get(e.to)?.label ?? e.to}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
