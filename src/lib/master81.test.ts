import { describe, expect, it } from 'vitest'
import { DEFAULT_TENANT_REGISTRY } from './authRbac'
import { DEFAULT_COMPANION_STATE } from './companionStorage'
import { DEFAULT_WORKSHOP_SCENARIO } from './craftWorkshopEngine'
import { DEFAULT_EDITORIAL_STATE } from './editorialStore'
import { buildKnowledgeSubgraph, listGraphSeeds } from './knowledgeGraphEngine'
import { DEFAULT_SMART_CRAFT_STATE } from './smartCraftEngine'
import { DEFAULT_WEBHOOK_STUDIO_STORE } from './webhookStudio'
import { DEFAULT_WORKFLOW_STORE } from './workflowBuilder'

describe('Master 8.1 — Seção 95 (ZERO MOCK DATA em Produção) & Seção 81 (Knowledge Graph)', () => {
  it('garante ZERO dados mock/demonstrativos nos estados padrão de produção', () => {
    expect(DEFAULT_COMPANION_STATE.characters).toEqual([])
    expect(DEFAULT_COMPANION_STATE.cpMembers).toEqual([])
    expect(DEFAULT_COMPANION_STATE.goals).toEqual([])
    expect(DEFAULT_COMPANION_STATE.raidBosses).toEqual([])

    expect(DEFAULT_SMART_CRAFT_STATE.projects).toEqual([])
    expect(DEFAULT_SMART_CRAFT_STATE.inventory).toEqual({})

    expect(DEFAULT_EDITORIAL_STATE.posts).toEqual([])
    expect(DEFAULT_EDITORIAL_STATE.sponsored).toEqual([])
    expect(DEFAULT_EDITORIAL_STATE.clanComms).toEqual([])

    expect(DEFAULT_WORKFLOW_STORE.destinations).toEqual([])
    expect(DEFAULT_WORKFLOW_STORE.rules).toEqual([])
    expect(DEFAULT_WORKFLOW_STORE.history).toEqual([])

    expect(DEFAULT_TENANT_REGISTRY.servers).toEqual([])
    expect(DEFAULT_TENANT_REGISTRY.clans).toEqual([])
    expect(DEFAULT_TENANT_REGISTRY.cps).toEqual([])

    expect(DEFAULT_WORKSHOP_SCENARIO.entries).toEqual([])
    expect(DEFAULT_WORKSHOP_SCENARIO.warehouseStock).toEqual({})
    expect(DEFAULT_WORKSHOP_SCENARIO.unitPrices).toEqual({})

    expect(DEFAULT_WEBHOOK_STUDIO_STORE.destinations).toEqual([])
    expect(DEFAULT_WEBHOOK_STUDIO_STORE.logs).toEqual([])
  })

  it('constrói Knowledge Graph exclusivamente com relacionamentos reais e respeita limite de profundidade', () => {
    const seeds = listGraphSeeds('Cokes')
    expect(seeds.some((s) => s.id === 'recipe:cokes')).toBe(true)

    const depth1 = buildKnowledgeSubgraph('recipe:cokes', { maxDepth: 1 })
    const depth2 = buildKnowledgeSubgraph('recipe:cokes', { maxDepth: 2 })

    expect(depth1.nodes.every((n) => n.depth <= 1)).toBe(true)
    expect(depth2.nodes.length).toBeGreaterThanOrEqual(depth1.nodes.length)
    expect(depth2.edges.length).toBeGreaterThan(0)
    // Nunca expõe nós privados em grafos públicos
    expect(depth2.nodes.some((n) => n.route.startsWith('/companion') || n.route.startsWith('/clan'))).toBe(false)

    const setGraph = buildKnowledgeSubgraph('set:heavy-blue-wolf-set', { maxDepth: 1 })
    expect(setGraph.nodes[0]?.kind).toBe('set')
    expect(setGraph.edges.length).toBeGreaterThanOrEqual(4)
  })
})
