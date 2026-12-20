/**
 * KAOS Atlas — Player Hub 2.0 Server-First Persistence Client
 * - All authenticated state reads/writes are persisted to /api/v1/player-hub/* and /api/v1/clans/*
 * - NEVER resolves success before server confirms HTTP 2xx + { ok: true }
 * - LocalStorage is used ONLY to detect optional pre-existing drafts for voluntary migration
 */
import { PRIVATE_COMPANION_STORAGE_KEY, type CharacterEquipmentPlan } from './companionStorage'
import { CRAFT_PROJECTS_STORAGE_KEY } from './smartCraftEngine'

export interface ServerCharacter {
  id: string
  name: string
  roleType: 'main' | 'box'
  className: string
  level: number
  subclass: string
  noblesse: boolean
  availability: string
  equipment: CharacterEquipmentPlan
  skills: string[]
  createdAt?: string
  updatedAt?: string
}

export interface ServerInventoryItem {
  itemKey: string
  itemName: string
  itemId: number | null
  icon: string
  quantity: number
  updatedAt?: string
}

export interface ServerQuestProgress {
  characterId: string
  questSlug: string
  questTitle: string
  status: 'planned' | 'in_progress' | 'completed'
  completedSteps: number[]
  updatedAt?: string
}

export interface ServerGoal {
  id: string
  characterId: string
  type: 'set' | 'recipe' | 'quest' | 'farm' | 'raid' | 'equipment' | 'skill'
  title: string
  targetSlug: string
  priority: 'alta' | 'media' | 'baixa'
  done: boolean
  notes: string
  createdAt?: string
}

export interface ServerCraftProject {
  id: string
  characterId: string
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
  attempts: Array<{ id: string; timestamp: string; succeeded: boolean; note: string }>
  status: 'ativo' | 'concluido'
}

export interface ServerNotification {
  id: string
  category: string
  severity: 'info' | 'persistent' | 'important'
  title: string
  message: string
  route: string
  read: boolean
  archived: boolean
  createdAt: string
}

export interface ServerClanMember {
  userId: string
  cpId: string | null
  role: 'clan_leader' | 'cp_leader' | 'member'
  characterName: string
  className: string
  publicNickname: string
  avatarUrl: string
  joinedAt: string
}

export interface ServerClanCp {
  id: string
  clanId: string
  name: string
  leaderUserId: string | null
  schedule: string
  notes: string
}

export interface ServerClanInvite {
  code: string
  clan_id: string
  cp_id: string | null
  role_grant: 'cp_leader' | 'member'
  max_uses: number
  uses_count: number
  expires_at: string
  created_at: string
}

export interface ServerClan {
  id: string
  name: string
  tag: string
  serverName: string
  description: string
  leaderUserId: string
  myRole: 'clan_leader' | 'cp_leader' | 'member'
  myCpId: string | null
  cps: ServerClanCp[]
  members: ServerClanMember[]
  invites: ServerClanInvite[]
}

export interface PlayerHubServerState {
  ok: true
  persisted: true
  storage: 'neon-postgres' | 'local-sqlite'
  userId: string
  profile: {
    activeCharacterId: string
    serverProfile: Record<string, unknown>
    hubLayout: string[]
    workspaceLayout: unknown[]
    preferences: Record<string, unknown>
    localMigratedAt: string | null
  }
  characters: ServerCharacter[]
  inventory: Record<string, number>
  inventoryItems: ServerInventoryItem[]
  quests: ServerQuestProgress[]
  goals: ServerGoal[]
  craftProjects: ServerCraftProject[]
  notifications: ServerNotification[]
  favorites: Array<{ entity_type: string; entity_id: string; label: string; created_at: string }>
  clans: ServerClan[]
}

export interface LocalDraftSummary {
  hasData: boolean
  charactersCount: number
  goalsCount: number
  inventoryCount: number
  craftProjectsCount: number
  payload: {
    characters: unknown[]
    goals: unknown[]
    inventory: Record<string, number>
    craftProjects: unknown[]
  }
}

export const PLAYER_HUB_EVENT = 'kaos:player-hub-updated'

function notifyUpdated(state?: PlayerHubServerState | null) {
  if (typeof window !== 'undefined' && state) {
    window.dispatchEvent(new CustomEvent(PLAYER_HUB_EVENT, { detail: state }))
  }
}

async function apiRequest<T extends { ok?: boolean; error?: string; state?: PlayerHubServerState }>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  })
  const json = (await resp.json().catch(() => ({}))) as T
  if (!resp.ok || !json.ok) {
    throw new Error(json.error || `Falha na comunicação com o servidor (HTTP ${resp.status}).`)
  }
  if (json.state) notifyUpdated(json.state)
  return json
}

export async function fetchPlayerHubState(): Promise<PlayerHubServerState> {
  const res = await apiRequest<PlayerHubServerState>('/api/v1/player-hub/state')
  notifyUpdated(res)
  return res
}

export async function createPlayerCharacter(payload: {
  name: string
  roleType?: 'main' | 'box'
  className: string
  level: number
  subclass?: string
  noblesse?: boolean
  availability?: string
  equipment?: Partial<CharacterEquipmentPlan>
  skills?: string[]
}): Promise<{ id: string; state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/characters', { method: 'POST', body: JSON.stringify(payload) })
}

export async function updatePlayerCharacter(
  id: string,
  patch: Partial<{
    name: string
    roleType: 'main' | 'box'
    className: string
    level: number
    subclass: string
    noblesse: boolean
    availability: string
    equipment: Partial<CharacterEquipmentPlan>
    skills: string[]
  }>,
): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/characters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function deletePlayerCharacter(id: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/characters/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function setActivePlayerCharacter(characterId: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/active-character', {
    method: 'PUT',
    body: JSON.stringify({ characterId }),
  })
}

export async function upsertPlayerInventory(payload: {
  itemName: string
  itemKey?: string
  itemId?: number | null
  icon?: string
  quantity: number
  mode?: 'set' | 'delta'
}): Promise<{ state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/inventory', { method: 'PUT', body: JSON.stringify(payload) })
}

export async function upsertPlayerQuest(payload: {
  characterId?: string
  questSlug: string
  questTitle: string
  status?: 'planned' | 'in_progress' | 'completed'
  completedSteps?: number[]
}): Promise<{ state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/quests', { method: 'POST', body: JSON.stringify(payload) })
}

export async function deletePlayerQuest(questSlug: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/quests/${encodeURIComponent(questSlug)}`, { method: 'DELETE' })
}

export async function createPlayerGoal(payload: {
  characterId?: string
  type: ServerGoal['type']
  title: string
  targetSlug?: string
  priority?: 'alta' | 'media' | 'baixa'
  notes?: string
}): Promise<{ id: string; state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/goals', { method: 'POST', body: JSON.stringify(payload) })
}

export async function updatePlayerGoal(
  id: string,
  patch: Partial<{ done: boolean; title: string; priority: 'alta' | 'media' | 'baixa'; notes: string }>,
): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/goals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function deletePlayerGoal(id: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/goals/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function createPlayerCraftProject(payload: {
  characterId?: string
  recipeKey: string
  targetName: string
  grade?: string
  quantity: number
  yieldPerCraft?: number
  successRatePct?: number
  scope?: 'individual' | 'cp-shared'
  ownerName?: string
}): Promise<{ id: string; state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/craft-projects', { method: 'POST', body: JSON.stringify(payload) })
}

export async function updatePlayerCraftProject(
  id: string,
  patch: Partial<{
    completedCount: number
    status: 'ativo' | 'concluido'
    attempts: ServerCraftProject['attempts']
    reservedMaterials: Record<string, number>
  }>,
): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/craft-projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function deletePlayerCraftProject(id: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/craft-projects/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function savePlayerPreferences(payload: {
  serverProfile?: Record<string, unknown>
  hubLayout?: string[]
  workspaceLayout?: unknown[]
  preferences?: Record<string, unknown>
}): Promise<{ state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/preferences', { method: 'PUT', body: JSON.stringify(payload) })
}

export async function markAllServerNotificationsRead(): Promise<{ state: PlayerHubServerState }> {
  return apiRequest('/api/v1/player-hub/notifications/read-all', { method: 'POST' })
}

export async function markServerNotification(
  id: string,
  patch: { read?: boolean; archived?: boolean },
): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/player-hub/notifications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export function subscribePlayerHub(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = () => listener()
  window.addEventListener(PLAYER_HUB_EVENT, handler)
  return () => window.removeEventListener(PLAYER_HUB_EVENT, handler)
}

export async function addServerFavorite(payload: { entityType: string; entityId: string; label: string }) {
  return apiRequest<{ ok: true; items: PlayerHubServerState['favorites'] }>('/api/v1/user/favorites', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function removeServerFavorite(payload: { entityType: string; entityId: string }) {
  return apiRequest<{ ok: true; items: PlayerHubServerState['favorites'] }>('/api/v1/user/favorites', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  })
}

export async function createServerClan(payload: {
  name: string
  tag?: string
  serverName?: string
  description?: string
  characterName?: string
  className?: string
}): Promise<{ clanId: string; state: PlayerHubServerState }> {
  return apiRequest('/api/v1/clans', { method: 'POST', body: JSON.stringify(payload) })
}

export async function createServerClanCp(
  clanId: string,
  payload: { name: string; schedule?: string; notes?: string },
): Promise<{ cpId: string; state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/clans/${encodeURIComponent(clanId)}/cps`, { method: 'POST', body: JSON.stringify(payload) })
}

export async function createServerClanInvite(
  clanId: string,
  payload: { cpId?: string; roleGrant?: 'cp_leader' | 'member'; maxUses?: number },
): Promise<{ code: string; expiresAt: string; state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/clans/${encodeURIComponent(clanId)}/invites`, { method: 'POST', body: JSON.stringify(payload) })
}

export async function acceptServerClanInvite(payload: {
  code: string
  characterName?: string
  className?: string
}): Promise<{ clanId: string; state: PlayerHubServerState }> {
  return apiRequest('/api/v1/clans/invites/accept', { method: 'POST', body: JSON.stringify(payload) })
}

export async function updateServerClanMember(
  clanId: string,
  memberUserId: string,
  patch: { role?: 'cp_leader' | 'member'; cpId?: string | null },
): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/clans/${encodeURIComponent(clanId)}/members/${encodeURIComponent(memberUserId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function removeServerClanMember(clanId: string, memberUserId: string): Promise<{ state: PlayerHubServerState }> {
  return apiRequest(`/api/v1/clans/${encodeURIComponent(clanId)}/members/${encodeURIComponent(memberUserId)}`, {
    method: 'DELETE',
  })
}

export function detectLocalDrafts(): LocalDraftSummary {
  const empty: LocalDraftSummary = {
    hasData: false,
    charactersCount: 0,
    goalsCount: 0,
    inventoryCount: 0,
    craftProjectsCount: 0,
    payload: { characters: [], goals: [], inventory: {}, craftProjects: [] },
  }
  if (typeof window === 'undefined') return empty
  try {
    const rawComp = window.localStorage.getItem(PRIVATE_COMPANION_STORAGE_KEY)
    const rawCraft = window.localStorage.getItem(CRAFT_PROJECTS_STORAGE_KEY)
    const comp = rawComp ? JSON.parse(rawComp) : null
    const craft = rawCraft ? JSON.parse(rawCraft) : null
    const characters = Array.isArray(comp?.characters) ? comp.characters : []
    const goals = Array.isArray(comp?.goals) ? comp.goals : []
    const inventory = craft?.inventory && typeof craft.inventory === 'object' ? (craft.inventory as Record<string, number>) : {}
    const craftProjects = Array.isArray(craft?.projects) ? craft.projects : []
    const invKeys = Object.entries(inventory).filter(([, q]) => Number(q) > 0)
    const hasData = characters.length > 0 || goals.length > 0 || invKeys.length > 0 || craftProjects.length > 0
    return {
      hasData,
      charactersCount: characters.length,
      goalsCount: goals.length,
      inventoryCount: invKeys.length,
      craftProjectsCount: craftProjects.length,
      payload: { characters, goals, inventory, craftProjects },
    }
  } catch {
    return empty
  }
}

export async function migrateLocalDraftsToServer(draft: LocalDraftSummary): Promise<{
  imported: { characters: number; goals: number; inventory: number; craftProjects: number }
  state: PlayerHubServerState
}> {
  return apiRequest('/api/v1/player-hub/migrate-local', {
    method: 'POST',
    body: JSON.stringify({
      confirmOwnership: true,
      ...draft.payload,
    }),
  })
}

export function clearLocalDrafts(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(PRIVATE_COMPANION_STORAGE_KEY)
    window.localStorage.removeItem(CRAFT_PROJECTS_STORAGE_KEY)
  } catch {
    // ignore
  }
}
