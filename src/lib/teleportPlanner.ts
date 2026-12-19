/**
 * KAOS Teleport Planner — Rede de Gatekeepers Interlude C6
 *
 * Implementa busca determinística (Dijkstra) por:
 * - Menor custo total em Adena (suportando nível <= 40 gratuito retail C6 e multiplicador de servidor)
 * - Menor número de saltos (teleportes)
 * - Comparação lado a lado + exportação direta para visualização no KAOS Interactive Map (/map)
 */

export const TELEPORT_CONFIG_STORAGE_KEY = 'kaos-atlas:teleport-config:v1'

export interface TeleportNode {
  id: string
  name: string
  regionSlug: string
  kind: 'town' | 'village' | 'hunting-zone' | 'dungeon'
  worldX: number
  worldY: number
}

export interface TeleportEdge {
  id: string
  from: string
  to: string
  costAdena: number
  requirement: 'none' | 'noblesse' | 'level<=40-free'
  chronicle: 'Interlude C6'
  source: string
  bidirectional?: boolean
}

export const INTERLUDE_TELEPORT_NODES: TeleportNode[] = [
  { id: 'talking-island', name: 'Talking Island Village', regionSlug: 'talking-island-village', kind: 'village', worldX: -84318, worldY: 244579 },
  { id: 'gludin', name: 'Gludin Village', regionSlug: 'gludin-village', kind: 'village', worldX: -80826, worldY: 149775 },
  { id: 'gludio', name: 'Town of Gludio', regionSlug: 'town-of-gludio', kind: 'town', worldX: -12672, worldY: 122776 },
  { id: 'elven-village', name: 'Elven Village', regionSlug: 'elven-village', kind: 'village', worldX: 46934, worldY: 51467 },
  { id: 'dark-elven-village', name: 'Dark Elven Village', regionSlug: 'dark-elven-village', kind: 'village', worldX: 9745, worldY: 15606 },
  { id: 'dion', name: 'Town of Dion', regionSlug: 'town-of-dion', kind: 'town', worldX: 15670, worldY: 142983 },
  { id: 'giran', name: 'Town of Giran', regionSlug: 'town-of-giran', kind: 'town', worldX: 83400, worldY: 147943 },
  { id: 'heine', name: 'Heine', regionSlug: 'heine', kind: 'town', worldX: 111409, worldY: 219364 },
  { id: 'oren', name: 'Town of Oren', regionSlug: 'town-of-oren', kind: 'town', worldX: 82956, worldY: 53162 },
  { id: 'hunters', name: 'Hunters Village', regionSlug: 'hunters-village', kind: 'village', worldX: 117110, worldY: 76883 },
  { id: 'aden', name: 'Town of Aden', regionSlug: 'town-of-aden', kind: 'town', worldX: 146331, worldY: 25762 },
  { id: 'goddard', name: 'Town of Goddard', regionSlug: 'town-of-goddard', kind: 'town', worldX: 147928, worldY: -55273 },
  { id: 'rune', name: 'Rune Township', regionSlug: 'rune-township', kind: 'town', worldX: 43799, worldY: -47727 },
  { id: 'schuttgart', name: 'Town of Schuttgart', regionSlug: 'town-of-schuttgart', kind: 'town', worldX: 87386, worldY: -143246 },
  { id: 'orc-village', name: 'Orc Village', regionSlug: 'orc-village', kind: 'village', worldX: -44836, worldY: -112524 },
  { id: 'dwarven-village', name: 'Dwarven Village', regionSlug: 'dwarven-village', kind: 'village', worldX: 115113, worldY: -178212 },
  { id: 'cruma-tower', name: 'Cruma Tower', regionSlug: 'town-of-dion', kind: 'dungeon', worldX: 17225, worldY: 114173 },
  { id: 'antharas-lair', name: "Antharas' Lair", regionSlug: 'town-of-giran', kind: 'dungeon', worldX: 131116, worldY: 114333 },
  { id: 'toi', name: 'Tower of Insolence', regionSlug: 'town-of-aden', kind: 'dungeon', worldX: 114665, worldY: 16056 },
  { id: 'fog', name: 'Forge of the Gods', regionSlug: 'town-of-goddard', kind: 'dungeon', worldX: 169018, worldY: -116303 },
  { id: 'mos', name: 'Monastery of Silence', regionSlug: 'rune-township', kind: 'dungeon', worldX: 106414, worldY: -87799 },
]

/**
 * Tarifas oficiais de Gatekeepers Lineage II Interlude C6 (retail x1).
 */
export const DEFAULT_TELEPORT_EDGES: TeleportEdge[] = [
  // Starting Villages <-> Gludin / Gludio / Schuttgart
  { id: 'gk-ti-gludin', from: 'talking-island', to: 'gludin', costAdena: 18000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-gludin-gludio', from: 'gludin', to: 'gludio', costAdena: 7300, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-elven-gludio', from: 'elven-village', to: 'gludio', costAdena: 9200, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-dark-gludio', from: 'dark-elven-village', to: 'gludio', costAdena: 10000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-orc-gludin', from: 'orc-village', to: 'gludin', costAdena: 35000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-orc-schuttgart', from: 'orc-village', to: 'schuttgart', costAdena: 13000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-dwarf-gludin', from: 'dwarven-village', to: 'gludin', costAdena: 32000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-dwarf-schuttgart', from: 'dwarven-village', to: 'schuttgart', costAdena: 4400, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },

  // Gludio <-> Dion <-> Giran <-> Heine
  { id: 'gk-gludio-dion', from: 'gludio', to: 'dion', costAdena: 3400, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-gludio-giran', from: 'gludio', to: 'giran', costAdena: 29000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-dion-giran', from: 'dion', to: 'giran', costAdena: 6800, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-dion-heine', from: 'dion', to: 'heine', costAdena: 12000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-giran-heine', from: 'giran', to: 'heine', costAdena: 7600, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },

  // Giran <-> Oren <-> Hunters <-> Aden
  { id: 'gk-giran-oren', from: 'giran', to: 'oren', costAdena: 9400, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-giran-hunters', from: 'giran', to: 'hunters', costAdena: 4100, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-giran-aden', from: 'giran', to: 'aden', costAdena: 13000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-oren-hunters', from: 'oren', to: 'hunters', costAdena: 4100, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-oren-aden', from: 'oren', to: 'aden', costAdena: 6900, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-hunters-aden', from: 'hunters', to: 'aden', costAdena: 5900, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },

  // Aden <-> Goddard <-> Rune <-> Schuttgart
  { id: 'gk-aden-goddard', from: 'aden', to: 'goddard', costAdena: 8100, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-aden-rune', from: 'aden', to: 'rune', costAdena: 37000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-goddard-rune', from: 'goddard', to: 'rune', costAdena: 10000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-goddard-schuttgart', from: 'goddard', to: 'schuttgart', costAdena: 10000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-rune-schuttgart', from: 'rune', to: 'schuttgart', costAdena: 10000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-giran-goddard', from: 'giran', to: 'goddard', costAdena: 63000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },
  { id: 'gk-giran-rune', from: 'giran', to: 'rune', costAdena: 59000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: true },

  // Major Interlude C6 Hunting Dungeons (one-way from town GK)
  { id: 'gk-dion-cruma', from: 'dion', to: 'cruma-tower', costAdena: 1200, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: false },
  { id: 'gk-giran-lair', from: 'giran', to: 'antharas-lair', costAdena: 7000, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: false },
  { id: 'gk-aden-toi', from: 'aden', to: 'toi', costAdena: 4200, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: false },
  { id: 'gk-goddard-fog', from: 'goddard', to: 'fog', costAdena: 4500, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: false },
  { id: 'gk-rune-mos', from: 'rune', to: 'mos', costAdena: 8500, requirement: 'level<=40-free', chronicle: 'Interlude C6', source: 'interlude-c6-gatekeeper', bidirectional: false },
]

export interface TeleportConfigStore {
  costMultiplier: number
  customEdges: TeleportEdge[]
  disabledEdgeIds: string[]
}

export function loadTeleportConfig(): TeleportConfigStore {
  try {
    const raw = window.localStorage.getItem(TELEPORT_CONFIG_STORAGE_KEY)
    if (!raw) return { costMultiplier: 1, customEdges: [], disabledEdgeIds: [] }
    const parsed = JSON.parse(raw) as Partial<TeleportConfigStore>
    return {
      costMultiplier: Number.isFinite(Number(parsed.costMultiplier)) ? Math.max(0, Number(parsed.costMultiplier)) : 1,
      customEdges: Array.isArray(parsed.customEdges) ? parsed.customEdges : [],
      disabledEdgeIds: Array.isArray(parsed.disabledEdgeIds) ? parsed.disabledEdgeIds : [],
    }
  } catch {
    return { costMultiplier: 1, customEdges: [], disabledEdgeIds: [] }
  }
}

export function saveTeleportConfig(cfg: TeleportConfigStore): void {
  try {
    window.localStorage.setItem(TELEPORT_CONFIG_STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    // ignore
  }
}

export interface RouteStep {
  from: TeleportNode
  to: TeleportNode
  costAdena: number
  edgeId: string
  requirement: TeleportEdge['requirement']
}

export interface TeleportRouteResult {
  mode: 'cheapest' | 'fewest-hops'
  found: boolean
  totalCostAdena: number
  hops: number
  steps: RouteStep[]
}

function buildAdjacency(edges: TeleportEdge[], disabledIds: string[]) {
  const disabled = new Set(disabledIds)
  const adj = new Map<string, Array<{ to: string; cost: number; edge: TeleportEdge }>>()
  for (const e of edges) {
    if (disabled.has(e.id)) continue
    if (!adj.has(e.from)) adj.set(e.from, [])
    adj.get(e.from)!.push({ to: e.to, cost: e.costAdena, edge: e })
    if (e.bidirectional) {
      if (!adj.has(e.to)) adj.set(e.to, [])
      adj.get(e.to)!.push({ to: e.from, cost: e.costAdena, edge: e })
    }
  }
  return adj
}

function runDijkstra(
  fromId: string,
  toId: string,
  mode: 'cheapest' | 'fewest-hops',
  options: { playerLevel?: number; costMultiplier?: number; edges?: TeleportEdge[]; disabledEdgeIds?: string[] } = {},
): TeleportRouteResult {
  if (fromId === toId) {
    return { mode, found: true, totalCostAdena: 0, hops: 0, steps: [] }
  }

  const nodeMap = new Map(INTERLUDE_TELEPORT_NODES.map((n) => [n.id, n]))
  const edges = options.edges ?? DEFAULT_TELEPORT_EDGES
  const adj = buildAdjacency(edges, options.disabledEdgeIds ?? [])
  const mult = options.costMultiplier ?? 1
  const freeNewbie = (options.playerLevel ?? 76) <= 40

  const dist = new Map<string, { primary: number; secondary: number }>()
  const prev = new Map<string, { from: string; edge: TeleportEdge; stepCost: number }>()
  const unvisited = new Set<string>(INTERLUDE_TELEPORT_NODES.map((n) => n.id))

  dist.set(fromId, { primary: 0, secondary: 0 })

  while (unvisited.size > 0) {
    let curr: string | null = null
    let best: { primary: number; secondary: number } | null = null
    for (const id of unvisited) {
      const d = dist.get(id)
      if (!d) continue
      if (!best || d.primary < best.primary || (d.primary === best.primary && d.secondary < best.secondary)) {
        best = d
        curr = id
      }
    }
    if (!curr || !best || curr === toId) break
    unvisited.delete(curr)

    for (const neighbor of adj.get(curr) ?? []) {
      if (!unvisited.has(neighbor.to)) continue
      const stepCost = freeNewbie && neighbor.edge.requirement === 'level<=40-free' ? 0 : Math.round(neighbor.cost * mult)
      const candPrimary = mode === 'cheapest' ? best.primary + stepCost : best.primary + 1
      const candSecondary = mode === 'cheapest' ? best.secondary + 1 : best.secondary + stepCost
      const existing = dist.get(neighbor.to)
      if (
        !existing ||
        candPrimary < existing.primary ||
        (candPrimary === existing.primary && candSecondary < existing.secondary)
      ) {
        dist.set(neighbor.to, { primary: candPrimary, secondary: candSecondary })
        prev.set(neighbor.to, { from: curr, edge: neighbor.edge, stepCost })
      }
    }
  }

  if (!prev.has(toId)) {
    return { mode, found: false, totalCostAdena: 0, hops: 0, steps: [] }
  }

  const steps: RouteStep[] = []
  let cursor = toId
  while (cursor !== fromId) {
    const link = prev.get(cursor)
    if (!link) break
    const fromNode = nodeMap.get(link.from)!
    const toNode = nodeMap.get(cursor)!
    steps.unshift({
      from: fromNode,
      to: toNode,
      costAdena: link.stepCost,
      edgeId: link.edge.id,
      requirement: link.edge.requirement,
    })
    cursor = link.from
  }

  return {
    mode,
    found: true,
    totalCostAdena: steps.reduce((acc, s) => acc + s.costAdena, 0),
    hops: steps.length,
    steps,
  }
}

export function planTeleportRoute(
  fromId: string,
  toId: string,
  mode: 'cheapest' | 'fewest-hops',
  options: { playerLevel?: number; costMultiplier?: number; edges?: TeleportEdge[]; disabledEdgeIds?: string[] } = {},
): TeleportRouteResult {
  return runDijkstra(fromId, toId, mode, options)
}

export function compareTeleportRoutes(
  fromId: string,
  toId: string,
  options: { playerLevel?: number; config?: TeleportConfigStore } = {},
): {
  cheapest: TeleportRouteResult
  fewestHops: TeleportRouteResult
  adenaSavings: number
} {
  const cfg = options.config ?? loadTeleportConfig()
  const edges = [...DEFAULT_TELEPORT_EDGES, ...cfg.customEdges]
  const cheapest = runDijkstra(fromId, toId, 'cheapest', {
    playerLevel: options.playerLevel,
    costMultiplier: cfg.costMultiplier,
    edges,
    disabledEdgeIds: cfg.disabledEdgeIds,
  })
  const fewestHops = runDijkstra(fromId, toId, 'fewest-hops', {
    playerLevel: options.playerLevel,
    costMultiplier: cfg.costMultiplier,
    edges,
    disabledEdgeIds: cfg.disabledEdgeIds,
  })
  const adenaSavings =
    cheapest.found && fewestHops.found ? Math.max(0, fewestHops.totalCostAdena - cheapest.totalCostAdena) : 0
  return { cheapest, fewestHops, adenaSavings }
}
