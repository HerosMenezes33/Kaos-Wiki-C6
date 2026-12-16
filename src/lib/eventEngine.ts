/**
 * KAOS Event Engine — Motor centralizado de eventos confirmados.
 * - Registra apenas alterações reais e confirmadas (nunca navegação, filtros ou digitação).
 * - Separa explicitamente: Registro de Eventos, Trilha de Auditoria e Fila de Entrega.
 * - Respeita classificação de privacidade (private | cp | public) e destinatários autorizados.
 */

export const EVENTS_STORAGE_KEY = 'kaos-atlas:events:v1'

export type KaosEventType =
  | 'craft_project_created'
  | 'craft_attempt_logged'
  | 'material_obtained'
  | 'equipment_updated'
  | 'goal_completed'
  | 'cp_contribution_added'
  | 'raid_boss_updated'
  | 'admin_config_updated'

export type EventPrivacy = 'private' | 'cp' | 'public'

export interface KaosEvent {
  id: string
  type: KaosEventType
  timestamp: string
  userId: string
  characterName: string
  cpId: string | null
  entityType: string
  entityId: string
  title: string
  changeSummary: string
  route: string
  privacy: EventPrivacy
  authorizedRecipients: string[]
  correlationId: string
  processingStatus: 'persisted' | 'dispatched' | 'failed'
}

export interface AuditRecord {
  id: string
  eventId: string
  timestamp: string
  actor: string
  action: string
  privacy: EventPrivacy
}

export interface EventStoreState {
  schemaVersion: 1
  events: KaosEvent[]
  auditTrail: AuditRecord[]
}

const EMPTY_EVENT_STORE: EventStoreState = {
  schemaVersion: 1,
  events: [],
  auditTrail: [],
}

type EventListener = (event: KaosEvent) => void
const listeners = new Set<EventListener>()

export function subscribeKaosEvents(listener: EventListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function loadEventStore(): EventStoreState {
  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY)
    if (!raw) return EMPTY_EVENT_STORE
    const parsed = JSON.parse(raw) as Partial<EventStoreState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.events)) return EMPTY_EVENT_STORE
    return {
      schemaVersion: 1,
      events: parsed.events.slice(0, 200),
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail.slice(0, 300) : [],
    }
  } catch {
    return EMPTY_EVENT_STORE
  }
}

export function saveEventStore(store: EventStoreState): void {
  try {
    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // ignore storage quota restrictions
  }
}

export interface EmitEventInput {
  type: KaosEventType
  userId?: string
  characterName?: string
  cpId?: string | null
  entityType: string
  entityId: string
  title: string
  changeSummary: string
  route: string
  privacy: EventPrivacy
  authorizedRecipients?: string[]
  correlationId?: string
}

export function emitConfirmedEvent(input: EmitEventInput): KaosEvent {
  const now = new Date().toISOString()
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  const event: KaosEvent = {
    id: `evt-${uniqueSuffix}`,
    type: input.type,
    timestamp: now,
    userId: input.userId ?? 'local-owner',
    characterName: input.characterName ?? 'KaosCrafter',
    cpId: input.cpId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    title: input.title,
    changeSummary: input.changeSummary,
    route: input.route,
    privacy: input.privacy,
    authorizedRecipients: input.authorizedRecipients ?? [input.userId ?? 'local-owner'],
    correlationId: input.correlationId ?? `cor-${uniqueSuffix}`,
    processingStatus: 'persisted',
  }

  const audit: AuditRecord = {
    id: `aud-${uniqueSuffix}`,
    eventId: event.id,
    timestamp: now,
    actor: `${event.userId} (${event.characterName})`,
    action: `${event.type}: ${event.title}`,
    privacy: event.privacy,
  }

  const store = loadEventStore()
  const next: EventStoreState = {
    schemaVersion: 1,
    events: [event, ...store.events].slice(0, 200),
    auditTrail: [audit, ...store.auditTrail].slice(0, 300),
  }
  saveEventStore(next)

  for (const listener of listeners) {
    try {
      listener(event)
    } catch {
      // Uma falha de assinante externo nunca bloqueia a persistência do evento
    }
  }

  return event
}
