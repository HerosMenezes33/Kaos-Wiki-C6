import { atlasDatabase, expandCraftTree } from '../services/platformData'
import { emitConfirmedEvent } from './eventEngine'
import { processEventIntoNotifications } from './notificationEngine'

/**
 * Smart Craft Engine — Individual & CP
 * - Árvore recursiva de crafting + rendimento de recipes + reserva de materiais sem dupla contabilização.
 * - Separa explicitamente: Custo por tentativa vs Estimativa probabilística (nunca promete sucesso garantido).
 * - Suporta modelo de estoque flexível (individual | coletivo | híbrido) e nunca movimenta recursos sem confirmação.
 */

export const CRAFT_PROJECTS_STORAGE_KEY = 'kaos-atlas:craft-projects:v1'

export interface CraftAttemptLog {
  id: string
  timestamp: string
  succeeded: boolean
  note: string
}

export interface CraftProject {
  id: string
  recipeKey: string
  targetName: string
  grade: string
  quantity: number
  yieldPerCraft: number
  successRatePct: number
  scope: 'individual' | 'cp-shared'
  ownerName: string
  reservedMaterials: Record<string, number>
  completedCount: number
  attempts: CraftAttemptLog[]
  status: 'ativo' | 'concluido'
}

export interface SmartCraftState {
  schemaVersion: 1
  cpStockMode: 'individual' | 'coletivo' | 'hibrido'
  inventory: Record<string, number>
  projects: CraftProject[]
}

export interface MaterialRequirementLine {
  name: string
  requiredPerAttempt: number
  requiredTotalForRemaining: number
  availableUnreserved: number
  reservedForThisProject: number
  missing: number
}

export interface CraftPlanSummary {
  project: CraftProject
  remainingCrafts: number
  directIngredientsCount: number
  intermediateSubRecipes: Array<{ name: string; quantity: number; recipeKey: string }>
  materials: MaterialRequirementLine[]
  readinessPct: number
  canCraftNow: boolean
  /** Separação explícita entre custo por tentativa e expectativa probabilística */
  costPerAttemptNote: string
  expectedAttemptsProbabilistic: number
  probabilisticDisclaimer: string
}

export const DEFAULT_SMART_CRAFT_STATE: SmartCraftState = {
  schemaVersion: 1,
  cpStockMode: 'hibrido',
  inventory: {},
  projects: [],
}

export function loadSmartCraftState(): SmartCraftState {
  try {
    const raw = window.localStorage.getItem(CRAFT_PROJECTS_STORAGE_KEY)
    if (!raw) return DEFAULT_SMART_CRAFT_STATE
    const parsed = JSON.parse(raw) as Partial<SmartCraftState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.projects)) return DEFAULT_SMART_CRAFT_STATE
    return {
      schemaVersion: 1,
      cpStockMode: parsed.cpStockMode ?? 'hibrido',
      inventory: parsed.inventory ?? DEFAULT_SMART_CRAFT_STATE.inventory,
      projects: parsed.projects,
    }
  } catch {
    return DEFAULT_SMART_CRAFT_STATE
  }
}

export function saveSmartCraftState(state: SmartCraftState): void {
  try {
    window.localStorage.setItem(CRAFT_PROJECTS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}

/**
 * Calcula estoque livre para um projeto descontando materiais já reservados em OUTROS projetos ativos,
 * impedindo dupla contabilização de materiais.
 */
export function computeUnreservedInventory(
  inventory: Record<string, number>,
  allProjects: CraftProject[],
  excludeProjectId?: string,
): Record<string, number> {
  const reservedElsewhere: Record<string, number> = {}
  for (const proj of allProjects) {
    if (proj.status !== 'ativo' || proj.id === excludeProjectId) continue
    for (const [mat, qty] of Object.entries(proj.reservedMaterials)) {
      reservedElsewhere[mat] = (reservedElsewhere[mat] ?? 0) + Math.max(0, qty)
    }
  }
  const free: Record<string, number> = {}
  for (const [mat, totalQty] of Object.entries(inventory)) {
    free[mat] = Math.max(0, totalQty - (reservedElsewhere[mat] ?? 0))
  }
  return free
}

export function calculateCraftPlan(project: CraftProject, state: SmartCraftState): CraftPlanSummary {
  const remainingUnits = Math.max(0, project.quantity - project.completedCount)
  const remainingCrafts = Math.ceil(remainingUnits / Math.max(1, project.yieldPerCraft))
  const singleTree = expandCraftTree(project.recipeKey, 1)
  const totalTree = expandCraftTree(project.recipeKey, Math.max(1, remainingCrafts))

  const freeInv = computeUnreservedInventory(state.inventory, state.projects, project.id)
  const singleByName = new Map(singleTree.baseMaterials.map((m) => [m.name, m.quantity]))

  const materials: MaterialRequirementLine[] = totalTree.baseMaterials.map((mat) => {
    const reqPerAttempt = singleByName.get(mat.name) ?? 0
    const reqTotal = remainingCrafts > 0 ? mat.quantity : 0
    const reservedHere = Math.min(project.reservedMaterials[mat.name] ?? 0, freeInv[mat.name] ?? 0)
    const availablePool = freeInv[mat.name] ?? 0
    const missing = Math.max(0, reqTotal - availablePool)
    return {
      name: mat.name,
      requiredPerAttempt: reqPerAttempt,
      requiredTotalForRemaining: reqTotal,
      availableUnreserved: availablePool,
      reservedForThisProject: reservedHere,
      missing,
    }
  })

  const totalReqSum = materials.reduce((s, m) => s + m.requiredTotalForRemaining, 0)
  const totalCoveredSum = materials.reduce((s, m) => s + Math.min(m.requiredTotalForRemaining, m.availableUnreserved), 0)
  const readinessPct = remainingCrafts === 0 ? 100 : totalReqSum > 0 ? Math.round((totalCoveredSum / totalReqSum) * 100) : 0
  const canCraftNow = remainingCrafts > 0 && materials.length > 0 && materials.every((m) => m.availableUnreserved >= m.requiredPerAttempt)

  const rate = Math.max(1, Math.min(100, project.successRatePct))
  const expectedAttemptsProbabilistic = Number((remainingCrafts / (rate / 100)).toFixed(2))

  return {
    project,
    remainingCrafts,
    directIngredientsCount: singleTree.direct.length,
    intermediateSubRecipes: totalTree.subRecipes.map((sr) => ({
      name: sr.recipe.name,
      quantity: sr.quantity,
      recipeKey: sr.recipe.key,
    })),
    materials,
    readinessPct,
    canCraftNow,
    costPerAttemptNote: `Custo fixo por tentativa: ${singleTree.baseMaterials.map((m) => `${m.quantity}× ${m.name}`).join(', ') || 'sem ingredientes verificados'}.`,
    expectedAttemptsProbabilistic,
    probabilisticDisclaimer:
      rate < 100
        ? `Estimativa probabilística (${rate}%/tentativa): média matemática de ${expectedAttemptsProbabilistic} tentativa(s) — NÃO constitui garantia de sucesso.`
        : 'Receita de material 100% em Interlude C6 (sem risco de quebra na fabricação).',
  }
}

export function createCraftProject(
  state: SmartCraftState,
  input: {
    recipeKey: string
    quantity: number
    successRatePct?: number
    scope: 'individual' | 'cp-shared'
    ownerName: string
  },
): SmartCraftState {
  const recipe = atlasDatabase.recipes.find((r) => r.key === input.recipeKey)
  if (!recipe) return state

  const project: CraftProject = {
    id: `proj-${Date.now().toString(36)}`,
    recipeKey: recipe.key,
    targetName: recipe.name,
    grade: recipe.grade,
    quantity: Math.max(1, input.quantity),
    yieldPerCraft: 1,
    successRatePct: input.successRatePct ?? 100,
    scope: input.scope,
    ownerName: input.ownerName,
    reservedMaterials: {},
    completedCount: 0,
    attempts: [],
    status: 'ativo',
  }

  const next: SmartCraftState = {
    ...state,
    projects: [project, ...state.projects],
  }
  saveSmartCraftState(next)

  const evt = emitConfirmedEvent({
    type: 'craft_project_created',
    characterName: input.ownerName,
    entityType: 'craft-project',
    entityId: project.id,
    title: `Projeto de craft criado: ${project.quantity}× ${project.targetName}`,
    changeSummary: `Escopo: ${project.scope === 'cp-shared' ? 'Compartilhado com a CP' : 'Individual'} · Taxa: ${project.successRatePct}%.`,
    route: `/craft/${project.recipeKey}`,
    privacy: project.scope === 'cp-shared' ? 'cp' : 'private',
  })
  processEventIntoNotifications(evt)

  return next
}

export function logCraftAttempt(
  state: SmartCraftState,
  projectId: string,
  succeeded: boolean,
  consumeMaterials = true,
): SmartCraftState {
  const proj = state.projects.find((p) => p.id === projectId)
  if (!proj) return state

  const singleTree = expandCraftTree(proj.recipeKey, 1)
  const nextInventory = { ...state.inventory }
  const nextReserved = { ...proj.reservedMaterials }

  if (consumeMaterials) {
    for (const mat of singleTree.baseMaterials) {
      nextInventory[mat.name] = Math.max(0, (nextInventory[mat.name] ?? 0) - mat.quantity)
      if (nextReserved[mat.name]) {
        nextReserved[mat.name] = Math.max(0, nextReserved[mat.name] - mat.quantity)
      }
    }
  }

  const nextCompleted = succeeded ? proj.completedCount + proj.yieldPerCraft : proj.completedCount
  const nextStatus: CraftProject['status'] = nextCompleted >= proj.quantity ? 'concluido' : 'ativo'

  const attempt: CraftAttemptLog = {
    id: `att-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
    succeeded,
    note: succeeded ? 'Fabricação confirmada com sucesso' : 'Tentativa falhou (materiais consumidos)',
  }

  const next: SmartCraftState = {
    ...state,
    inventory: nextInventory,
    projects: state.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            reservedMaterials: nextReserved,
            completedCount: nextCompleted,
            status: nextStatus,
            attempts: [attempt, ...p.attempts].slice(0, 50),
          }
        : p,
    ),
  }
  saveSmartCraftState(next)

  const evt = emitConfirmedEvent({
    type: 'craft_attempt_logged',
    characterName: proj.ownerName,
    entityType: 'craft-project',
    entityId: proj.id,
    title: `${succeeded ? 'Sucesso' : 'Falha'} no craft de ${proj.targetName}`,
    changeSummary: `Progresso: ${nextCompleted}/${proj.quantity}${nextStatus === 'concluido' ? ' (Projeto concluído!)' : ''}.`,
    route: `/craft/${proj.recipeKey}`,
    privacy: proj.scope === 'cp-shared' ? 'cp' : 'private',
  })
  processEventIntoNotifications(evt)

  return next
}

export function registerObtainedMaterial(
  state: SmartCraftState,
  materialName: string,
  amount: number,
  characterName: string,
): SmartCraftState {
  const cleanQty = Math.max(1, Math.floor(amount))
  const next: SmartCraftState = {
    ...state,
    inventory: {
      ...state.inventory,
      [materialName]: (state.inventory[materialName] ?? 0) + cleanQty,
    },
  }
  saveSmartCraftState(next)

  const evt = emitConfirmedEvent({
    type: 'material_obtained',
    characterName,
    entityType: 'material',
    entityId: materialName.toLowerCase().replace(/\s+/g, '-'),
    title: `+${cleanQty} ${materialName} registrados no estoque`,
    changeSummary: `Novo saldo de ${materialName}: ${next.inventory[materialName]} unidade(s). Projetos de craft recalculados automaticamente.`,
    route: '/companion/craft',
    privacy: 'private',
  })
  processEventIntoNotifications(evt)

  return next
}

export function consolidateCpCraftNeeds(state: SmartCraftState) {
  const sharedProjects = state.projects.filter((p) => p.scope === 'cp-shared' && p.status === 'ativo')
  const plans = sharedProjects.map((p) => calculateCraftPlan(p, state))
  const commonMissing = new Map<string, { name: string; totalMissing: number; projects: string[] }>()

  for (const plan of plans) {
    for (const mat of plan.materials) {
      if (mat.missing <= 0) continue
      const existing = commonMissing.get(mat.name)
      if (existing) {
        existing.totalMissing += mat.missing
        if (!existing.projects.includes(plan.project.targetName)) existing.projects.push(plan.project.targetName)
      } else {
        commonMissing.set(mat.name, {
          name: mat.name,
          totalMissing: mat.missing,
          projects: [plan.project.targetName],
        })
      }
    }
  }

  return {
    stockMode: state.cpStockMode,
    sharedProjectsCount: sharedProjects.length,
    closestToCompletion: [...plans].sort((a, b) => b.readinessPct - a.readinessPct),
    missingMaterials: [...commonMissing.values()].sort((a, b) => b.totalMissing - a.totalMissing),
  }
}
