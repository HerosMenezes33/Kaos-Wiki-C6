import { mapCatalog } from './mapEngine'
import { allMonsters, atlasDatabase, getRecipeIngredients, platformBundle } from '../services/platformData'
import { allArmorSets } from '../services/setsData'

/**
 * KAOS Knowledge Graph Engine — Relacionamentos Reais e Tipados Interlude C6 (Seção 81)
 *
 * Regras obrigatórias:
 * - Exclusivamente relacionamentos reais e verificados da database pública.
 * - Zero conexões semânticas inventadas e zero nós privados/CP/Clan expostos.
 * - Expansão limitada por profundidade (1 ou 2 saltos) e quantidade de nós para performance.
 */

export type GraphNodeKind = 'recipe' | 'material' | 'monster' | 'set' | 'quest' | 'raid' | 'region'

export interface KnowledgeNode {
  id: string
  kind: GraphNodeKind
  label: string
  subtitle: string
  route: string
  depth: number
  x: number
  y: number
}

export interface KnowledgeEdge {
  id: string
  from: string
  to: string
  relation: string
}

export interface KnowledgeGraphView {
  rootId: string
  nodes: KnowledgeNode[]
  edges: KnowledgeEdge[]
  truncated: boolean
}

export interface GraphSeedOption {
  id: string
  kind: GraphNodeKind
  label: string
}

export function listGraphSeeds(query = ''): GraphSeedOption[] {
  const q = query.trim().toLowerCase()
  const seeds: GraphSeedOption[] = []

  for (const r of atlasDatabase.recipes) {
    seeds.push({ id: `recipe:${r.key}`, kind: 'recipe', label: `Recipe: ${r.name} (Grade ${r.grade})` })
  }
  for (const m of allMonsters) {
    seeds.push({ id: `monster:${m.id}`, kind: 'monster', label: `Monstro: ${m.profile.name} (Nv.${m.profile.level})` })
  }
  for (const s of allArmorSets.slice(0, 30)) {
    seeds.push({ id: `set:${s.slug}`, kind: 'set', label: `Set [${s.grade}]: ${s.nameEn}` })
  }
  for (const rb of mapCatalog.raidBosses.slice(0, 25)) {
    seeds.push({ id: `raid:${rb.npcId}`, kind: 'raid', label: `Raid Boss: ${rb.name} (Nv.${rb.level})` })
  }

  if (!q) return seeds.slice(0, 60)
  return seeds.filter((s) => s.label.toLowerCase().includes(q)).slice(0, 40)
}

export function buildKnowledgeSubgraph(
  seedId: string,
  options: { maxDepth?: 1 | 2; allowedKinds?: GraphNodeKind[]; maxNodes?: number } = {},
): KnowledgeGraphView {
  const maxDepth = options.maxDepth ?? 2
  const maxNodes = Math.min(48, Math.max(8, options.maxNodes ?? 32))
  const allowed = options.allowedKinds ? new Set(options.allowedKinds) : null

  const nodesMap = new Map<string, Omit<KnowledgeNode, 'x' | 'y'>>()
  const edgesMap = new Map<string, KnowledgeEdge>()
  let truncated = false

  const addNode = (node: Omit<KnowledgeNode, 'x' | 'y'>): boolean => {
    if (nodesMap.has(node.id)) return true
    if (node.depth > 0 && allowed && !allowed.has(node.kind)) return false
    if (nodesMap.size >= maxNodes) {
      truncated = true
      return false
    }
    nodesMap.set(node.id, node)
    return true
  }

  const addEdge = (from: string, to: string, relation: string) => {
    const id = `${from}__${relation}__${to}`
    if (!edgesMap.has(id) && nodesMap.has(from) && nodesMap.has(to)) {
      edgesMap.set(id, { id, from, to, relation })
    }
  }

  const [kindPrefix, rawKey] = seedId.split(':')

  if (kindPrefix === 'recipe') {
    const rec = atlasDatabase.recipes.find((r) => r.key === rawKey) ?? atlasDatabase.recipes[0]
    const rootId = `recipe:${rec.key}`
    addNode({
      id: rootId,
      kind: 'recipe',
      label: rec.name,
      subtitle: `Recipe Grade ${rec.grade} · ${rec.method}`,
      route: `/craft/${rec.key}`,
      depth: 0,
    })

    // 1st hop: Monster source of the recipe + Ingredients
    if (rec.monsterId) {
      const mob = allMonsters.find((m) => m.id === rec.monsterId)
      if (mob) {
        const mobId = `monster:${mob.id}`
        if (addNode({ id: mobId, kind: 'monster', label: mob.profile.name, subtitle: `Nv.${mob.profile.level} · ${rec.method}`, route: `/monsters/${mob.slug}`, depth: 1 })) {
          addEdge(rootId, mobId, `obtida via ${rec.method}`)
        }
        if (maxDepth >= 2 && platformBundle.spawnCentroids[String(mob.id)]) {
          const regId = `region:spawn-${mob.id}`
          const c = platformBundle.spawnCentroids[String(mob.id)]
          if (addNode({ id: regId, kind: 'region', label: `Spawn X ${c.worldX}, Y ${c.worldY}`, subtitle: 'Geodata calibrada Aden C6', route: `/map/${mob.slug}`, depth: 2 })) {
            addEdge(mobId, regId, 'localizado em')
          }
        }
      }
    }

    const ings = getRecipeIngredients(rec.key)
    for (const ing of ings.slice(0, 8)) {
      const matId = `material:${ing.name.toLowerCase()}`
      if (addNode({ id: matId, kind: 'material', label: ing.name, subtitle: `${ing.quantity}× necessário`, route: `/items`, depth: 1 })) {
        addEdge(rootId, matId, `requer ${ing.quantity}×`)
        if (maxDepth >= 2) {
          // Real monsters that drop or spoil this material
          const providers = allMonsters.filter(
            (m) =>
              m.profile.spoil.some((s) => s.item.toLowerCase() === ing.name.toLowerCase()) ||
              m.profile.drop.some((d) => d.item.toLowerCase() === ing.name.toLowerCase()),
          )
          for (const pMob of providers.slice(0, 3)) {
            const pId = `monster:${pMob.id}`
            if (addNode({ id: pId, kind: 'monster', label: pMob.profile.name, subtitle: `Nv.${pMob.profile.level}`, route: `/monsters/${pMob.slug}`, depth: 2 })) {
              addEdge(matId, pId, 'fornecido por')
            }
          }
        }
      }
    }
  } else if (kindPrefix === 'monster') {
    const mob = allMonsters.find((m) => String(m.id) === rawKey) ?? allMonsters[0]
    const rootId = `monster:${mob.id}`
    addNode({
      id: rootId,
      kind: 'monster',
      label: mob.profile.name,
      subtitle: `Monstro Nv.${mob.profile.level} · ID #${mob.id}`,
      route: `/monsters/${mob.slug}`,
      depth: 0,
    })

    for (const r of mob.recipes) {
      const rId = `recipe:${r.key}`
      if (addNode({ id: rId, kind: 'recipe', label: r.name, subtitle: `Grade ${r.grade} · ${r.method}`, route: `/recipes/${r.key}`, depth: 1 })) {
        addEdge(rootId, rId, r.method)
      }
    }
    for (const sp of mob.profile.spoil.slice(0, 6)) {
      const mId = `material:${sp.item.toLowerCase()}`
      if (addNode({ id: mId, kind: 'material', label: sp.item, subtitle: `Spoil ${sp.chance}`, route: '/items', depth: 1 })) {
        addEdge(rootId, mId, `Spoil (${sp.chance})`)
      }
    }
    for (const q of mob.quests.slice(0, 4)) {
      const qId = `quest:${q.slug}`
      if (addNode({ id: qId, kind: 'quest', label: q.nameEn, subtitle: `Quest ${q.category}`, route: `/quests/${q.slug}`, depth: 1 })) {
        addEdge(rootId, qId, 'relacionado à quest')
      }
    }
    if (platformBundle.spawnCentroids[String(mob.id)]) {
      const c = platformBundle.spawnCentroids[String(mob.id)]
      const locId = `region:spawn-${mob.id}`
      if (addNode({ id: locId, kind: 'region', label: `Spawn X ${c.worldX}, Y ${c.worldY}`, subtitle: 'Aden Interlude C6', route: `/map/${mob.slug}`, depth: 1 })) {
        addEdge(rootId, locId, 'spawn exato')
      }
    }
  } else if (kindPrefix === 'set') {
    const set = allArmorSets.find((s) => s.slug === rawKey) ?? allArmorSets[0]
    const rootId = `set:${set.slug}`
    addNode({
      id: rootId,
      kind: 'set',
      label: set.nameEn,
      subtitle: `Armor Set Grade ${set.grade} (${set.armorType})`,
      route: `/sets/${set.slug}`,
      depth: 0,
    })
    for (const piece of set.pieces) {
      const pId = `material:piece-${piece.itemId}`
      if (addNode({ id: pId, kind: 'material', label: piece.name, subtitle: `${piece.slot} · P.Def ${piece.pDef ?? '—'}`, route: `/sets/${set.slug}`, depth: 1 })) {
        addEdge(rootId, pId, piece.slot)
      }
    }
  } else {
    const rb = mapCatalog.raidBosses.find((r) => String(r.npcId) === rawKey) ?? mapCatalog.raidBosses[0]
    const rootId = `raid:${rb.npcId}`
    addNode({
      id: rootId,
      kind: 'raid',
      label: rb.name,
      subtitle: `Raid Boss Nv.${rb.level} · HP ${rb.hp.toLocaleString('pt-BR')}`,
      route: `/map/${rb.slug}`,
      depth: 0,
    })
    const locId = `region:raid-${rb.npcId}`
    if (addNode({ id: locId, kind: 'region', label: `Coordenada X ${rb.worldX}, Y ${rb.worldY}`, subtitle: 'Localização exata C6', route: `/map/${rb.slug}`, depth: 1 })) {
      addEdge(rootId, locId, 'localizado em')
    }
  }

  // Deterministic concentric radial layout (depth 0 center, depth 1 ring, depth 2 outer ring)
  const rawNodes = Array.from(nodesMap.values())
  const byDepth: Record<number, Array<Omit<KnowledgeNode, 'x' | 'y'>>> = { 0: [], 1: [], 2: [] }
  for (const n of rawNodes) {
    ;(byDepth[n.depth] ?? (byDepth[n.depth] = [])).push(n)
  }

  const cx = 420
  const cy = 240
  const positioned: KnowledgeNode[] = []

  for (const n of byDepth[0]) {
    positioned.push({ ...n, x: cx, y: cy })
  }
  const ring1 = byDepth[1]
  ring1.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, ring1.length) - Math.PI / 2
    positioned.push({ ...n, x: Math.round(cx + Math.cos(angle) * 150), y: Math.round(cy + Math.sin(angle) * 135) })
  })
  const ring2 = byDepth[2]
  ring2.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, ring2.length) - Math.PI / 4
    positioned.push({ ...n, x: Math.round(cx + Math.cos(angle) * 320), y: Math.round(cy + Math.sin(angle) * 205) })
  })

  return {
    rootId: positioned[0]?.id ?? seedId,
    nodes: positioned,
    edges: Array.from(edgesMap.values()),
    truncated,
  }
}
