/**
 * Persistência privada do jogador e da Constant Party (CP).
 * Separada estritamente dos dados públicos da database (chave isolada kaos-atlas:private:v1).
 * Nunca expõe segredos nem mistura customizações de servidor com a base canônica Interlude C6.
 */

export const PRIVATE_COMPANION_STORAGE_KEY = 'kaos-atlas:private:v1'

export interface ServerProfile {
  name: string
  chronicle: 'Interlude C6'
  xpRate: number
  spRate: number
  adenaRate: number
  dropRate: number
  spoilRate: number
  questRate: number
  safeEnchant: number
  buffDurationMin: number
  notes: string
}

export interface CharacterEquipmentPlan {
  currentSetSlug: string
  currentEnchant: number
  desiredSetSlug: string
  desiredEnchant: number
  obtainedPieceIds: number[]
  currentWeapon: string
  desiredWeapon: string
}

export interface PersonalGoal {
  id: string
  type: 'set' | 'recipe' | 'quest' | 'farm' | 'raid'
  title: string
  targetSlug?: string
  priority: 'alta' | 'media' | 'baixa'
  done: boolean
  notes?: string
}

export interface CharacterProfile {
  id: string
  name: string
  roleType: 'main' | 'box'
  className: string
  level: number
  subclass: string
  noblesse: boolean
  availability: string
  equipment: CharacterEquipmentPlan
  pendingRecipeKeys: string[]
  pendingQuestSlugs: string[]
  voluntarySurplus: string[]
}

export interface CpMember {
  id: string
  discordTag: string
  characterName: string
  className: string
  archetype: 'Tank' | 'Healer' | 'Buffer' | 'Mage' | 'Archer' | 'Melee' | 'Support'
  level: number
  availability: string
  desiredSetSlug: string
  pendingRecipeKeys: string[]
  pendingQuestSlugs: string[]
  voluntarySurplus: string[]
}

export interface RaidBossEntry {
  id: string
  bossName: string
  level: number
  location: string
  status: 'vivo' | 'morto' | 'janela' | 'desconhecido'
  killedAtIso: string
  respawnWindowHours: string
  priorityForCp: boolean
  notes: string
}

export interface PrivateCompanionState {
  schemaVersion: 1
  localProfileName: string
  serverProfile: ServerProfile
  characters: CharacterProfile[]
  activeCharacterId: string
  goals: PersonalGoal[]
  cpName: string
  cpInvitePolicy: 'convite-obrigatorio'
  cpMembers: CpMember[]
  raidBosses: RaidBossEntry[]
}

export const DEFAULT_SERVER_PROFILE: ServerProfile = {
  name: 'Interlude Retail 1x (Base Canônica)',
  chronicle: 'Interlude C6',
  xpRate: 1,
  spRate: 1,
  adenaRate: 1,
  dropRate: 1,
  spoilRate: 1,
  questRate: 1,
  safeEnchant: 3,
  buffDurationMin: 20,
  notes: 'Perfil de servidor isolado. Nunca altera os dados originais da database pública Interlude C6.',
}

export const DEFAULT_COMPANION_STATE: PrivateCompanionState = {
  schemaVersion: 1,
  localProfileName: '',
  serverProfile: DEFAULT_SERVER_PROFILE,
  activeCharacterId: '',
  characters: [],
  goals: [],
  cpName: '',
  cpInvitePolicy: 'convite-obrigatorio',
  cpMembers: [],
  raidBosses: [],
}

export function loadCompanionState(): PrivateCompanionState {
  try {
    const raw = window.localStorage.getItem(PRIVATE_COMPANION_STORAGE_KEY)
    if (!raw) return DEFAULT_COMPANION_STATE
    const parsed = JSON.parse(raw) as Partial<PrivateCompanionState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.characters)) {
      return DEFAULT_COMPANION_STATE
    }
    return {
      ...DEFAULT_COMPANION_STATE,
      ...parsed,
      serverProfile: { ...DEFAULT_SERVER_PROFILE, ...(parsed.serverProfile ?? {}) },
      characters: parsed.characters,
      goals: Array.isArray(parsed.goals) ? parsed.goals : DEFAULT_COMPANION_STATE.goals,
      cpMembers: Array.isArray(parsed.cpMembers) ? parsed.cpMembers : DEFAULT_COMPANION_STATE.cpMembers,
      raidBosses: Array.isArray(parsed.raidBosses) ? parsed.raidBosses : DEFAULT_COMPANION_STATE.raidBosses,
    }
  } catch {
    return DEFAULT_COMPANION_STATE
  }
}

export function saveCompanionState(state: PrivateCompanionState): void {
  try {
    window.localStorage.setItem(PRIVATE_COMPANION_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Armazenamento indisponível em modo privado restrito
  }
}

export function exportCompanionBackup(state: PrivateCompanionState): void {
  const payload = {
    app: 'KAOS Atlas Smart Companion',
    scope: 'private-local-backup',
    exportedAt: new Date().toISOString(),
    data: state,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `kaos-companion-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
