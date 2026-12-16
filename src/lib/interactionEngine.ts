import { loadCompanionState, saveCompanionState, type PersonalGoal } from './companionStorage'
import { loadWorkshopScenarios, saveWorkshopScenarios } from './craftWorkshopEngine'

/**
 * KAOS Global Interaction Engine (Master 6.2 — Seção 07).
 * Padroniza interações para todas as entidades da database:
 * hover tooltip, clique rápido, menu contextual (botão direito + alternativa acessível),
 * favoritos, objetivos, Smart Craft, Smart Farm, mapa e Drag & Drop.
 */

export const FAVORITES_STORAGE_KEY = 'kaos-atlas:favorites:v1'
export const KAOS_DND_MIME = 'application/x-kaos-entity'

export type KaosEntityKind =
  | 'item'
  | 'equipment'
  | 'skill'
  | 'recipe'
  | 'material'
  | 'monster'
  | 'npc'
  | 'quest'
  | 'class'
  | 'set'

export interface KaosInteractiveEntity {
  id: string
  kind: KaosEntityKind
  name: string
  subtitle?: string
  grade?: string
  route: string
  mapRoute?: string
  recipeKey?: string
  iconPath?: string
  slot?: string
  metaBadges?: string[]
}

export function loadFavorites(): KaosInteractiveEntity[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as KaosInteractiveEntity[]).slice(0, 100) : []
  } catch {
    return []
  }
}

export function saveFavorites(list: KaosInteractiveEntity[]): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(list.slice(0, 100)))
  } catch {
    // ignore
  }
}

export function isEntityFavorite(id: string): boolean {
  return loadFavorites().some((e) => e.id === id)
}

export function toggleEntityFavorite(entity: KaosInteractiveEntity): { favorited: boolean; list: KaosInteractiveEntity[] } {
  const current = loadFavorites()
  const exists = current.some((e) => e.id === entity.id)
  const next = exists ? current.filter((e) => e.id !== entity.id) : [entity, ...current]
  saveFavorites(next)
  return { favorited: !exists, list: next }
}

export function addEntityToGoals(entity: KaosInteractiveEntity): PersonalGoal {
  const state = loadCompanionState()
  const goalType: PersonalGoal['type'] =
    entity.kind === 'set' || entity.kind === 'equipment'
      ? 'set'
      : entity.kind === 'recipe'
        ? 'recipe'
        : entity.kind === 'quest'
          ? 'quest'
          : 'farm'

  const existing = state.goals.find((g) => g.title === entity.name && !g.done)
  if (existing) return existing

  const created: PersonalGoal = {
    id: `goal-${Date.now().toString(36)}`,
    type: goalType,
    title: entity.name,
    targetSlug: entity.id,
    priority: 'alta',
    done: false,
    notes: entity.subtitle,
  }
  saveCompanionState({ ...state, goals: [created, ...state.goals] })
  return created
}

export function sendRecipeToWorkshop(recipeKey: string, qty = 5): boolean {
  const scenarios = loadWorkshopScenarios()
  if (scenarios.length === 0) return false
  const first = scenarios[0]
  const exists = first.entries.find((e) => e.recipeKey === recipeKey)
  const nextEntries = exists
    ? first.entries.map((e) => (e.recipeKey === recipeKey ? { ...e, quantity: e.quantity + qty } : e))
    : [
        ...first.entries,
        {
          recipeKey,
          quantity: qty,
          successRatePct: 100,
          craftFeePerAttempt: 0,
          expectedSalePricePerUnit: null,
        },
      ]
  const next = scenarios.map((s, idx) =>
    idx === 0 ? { ...s, entries: nextEntries, updatedAt: new Date().toISOString() } : s,
  )
  saveWorkshopScenarios(next)
  return true
}

export function serializeDragEntity(entity: KaosInteractiveEntity): string {
  return JSON.stringify(entity)
}

export function parseDragEntity(raw: string): KaosInteractiveEntity | null {
  try {
    const parsed = JSON.parse(raw) as Partial<KaosInteractiveEntity>
    if (!parsed.id || !parsed.kind || !parsed.name || !parsed.route) return null
    return parsed as KaosInteractiveEntity
  } catch {
    return null
  }
}
