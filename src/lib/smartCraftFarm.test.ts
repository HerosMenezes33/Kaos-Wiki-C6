import { describe, expect, it } from 'vitest'
import {
  calculateCraftPlan,
  computeUnreservedInventory,
  consolidateCpCraftNeeds,
  createCraftProject,
  DEFAULT_SMART_CRAFT_STATE,
  logCraftAttempt,
  registerObtainedMaterial,
  type SmartCraftState,
} from './smartCraftEngine'
import { buildSmartFarmRecommendations } from './smartFarmEngine'

describe('Smart Craft & Smart Farm Engines (Individual + CP)', () => {
  it('impede dupla contabilização descontando materiais reservados em outros projetos ativos', () => {
    const state: SmartCraftState = {
      schemaVersion: 1,
      cpStockMode: 'hibrido',
      inventory: { Coal: 50, Charcoal: 50 },
      projects: [
        {
          id: 'p1',
          recipeKey: 'cokes',
          targetName: 'Cokes',
          grade: 'D',
          quantity: 10,
          yieldPerCraft: 1,
          successRatePct: 100,
          scope: 'individual',
          ownerName: 'Kaos',
          reservedMaterials: { Coal: 30, Charcoal: 30 },
          completedCount: 0,
          attempts: [],
          status: 'ativo',
        },
        {
          id: 'p2',
          recipeKey: 'cokes',
          targetName: 'Cokes',
          grade: 'D',
          quantity: 10,
          yieldPerCraft: 1,
          successRatePct: 60,
          scope: 'cp-shared',
          ownerName: 'Kaos',
          reservedMaterials: {},
          completedCount: 0,
          attempts: [],
          status: 'ativo',
        },
      ],
    }

    const freeForP2 = computeUnreservedInventory(state.inventory, state.projects, 'p2')
    expect(freeForP2.Coal).toBe(20)
    expect(freeForP2.Charcoal).toBe(20)

    const planP2 = calculateCraftPlan(state.projects[1], state)
    const coalLine = planP2.materials.find((m) => m.name === 'Coal')!
    expect(coalLine.availableUnreserved).toBe(20)
    expect(coalLine.requiredTotalForRemaining).toBe(30)
    expect(coalLine.missing).toBe(10)
    expect(planP2.expectedAttemptsProbabilistic).toBeGreaterThan(10)
    expect(planP2.probabilisticDisclaimer).toContain('NÃO constitui garantia')
  })

  it('registra tentativa de craft (sucesso/falha), consome materiais e atualiza progresso', () => {
    const seedState: SmartCraftState = {
      ...DEFAULT_SMART_CRAFT_STATE,
      inventory: { Coal: 30, Charcoal: 30 },
    }
    const withProj = createCraftProject(seedState, {
      recipeKey: 'cokes',
      quantity: 2,
      successRatePct: 100,
      scope: 'individual',
      ownerName: 'TestUser',
    })
    const createdId = withProj.projects[0].id
    const coalBefore = withProj.inventory.Coal

    const afterFail = logCraftAttempt(withProj, createdId, false, true)
    expect(afterFail.inventory.Coal).toBe(coalBefore - 3)
    expect(afterFail.projects[0].completedCount).toBe(0)

    const afterSuccess = logCraftAttempt(afterFail, createdId, true, true)
    expect(afterSuccess.projects[0].completedCount).toBe(1)
  })

  it('integra Smart Craft → Smart Farm → registro de coleta e consolida necessidades da CP', () => {
    const testState = createCraftProject(
      { ...DEFAULT_SMART_CRAFT_STATE, inventory: { Coal: 10 } },
      { recipeKey: 'maestro-mold', quantity: 2, successRatePct: 100, scope: 'cp-shared', ownerName: 'TestUser' },
    )
    const cpSummary = consolidateCpCraftNeeds(testState)
    expect(cpSummary.sharedProjectsCount).toBe(1)

    const recs = buildSmartFarmRecommendations(testState, 50, { includeCpShared: true })
    expect(recs.length).toBeGreaterThan(0)
    expect(recs[0].matchedNeeds.length).toBeGreaterThan(0)
    expect(recs[0].monsterImage).toMatch(/^\/assets\/monsters\/\d+\.webp$/)

    const updated = registerObtainedMaterial(testState, 'Coal', 15, 'TestUser')
    expect(updated.inventory.Coal).toBe(25)
  })
})
