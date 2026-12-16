import type { KaosEvent, KaosEventType } from './eventEngine'

/**
 * Central de Notificações Inteligentes Multicanal (Master 6.2).
 * - Categorias explícitas: Pessoal, Equipamentos, Crafting, Farm, Objetivos, CP, Clan, Comunicação, Sistema.
 * - Agrupamento inteligente de eventos repetidos (ex.: múltiplos materiais obtidos viram resumo único).
 * - Arquivamento pessoal preserva integralmente o histórico de auditoria em eventEngine.ts.
 * - Firewall de privacidade: eventos privados NUNCA saem para canais coletivos.
 * - Mascaramento obrigatório de credenciais/URLs secretas após o cadastro.
 */

export const NOTIFICATIONS_STORAGE_KEY = 'kaos-atlas:notifications:v1'

export type NotificationCategory =
  | 'pessoal'
  | 'equipamentos'
  | 'crafting'
  | 'farm'
  | 'objetivos'
  | 'cp'
  | 'clan'
  | 'comunicacao'
  | 'sistema'

export const NOTIFICATION_CATEGORIES: Array<{ id: NotificationCategory; label: string }> = [
  { id: 'pessoal', label: 'Pessoal' },
  { id: 'equipamentos', label: 'Equipamentos' },
  { id: 'crafting', label: 'Crafting' },
  { id: 'farm', label: 'Farm' },
  { id: 'objetivos', label: 'Objetivos' },
  { id: 'cp', label: 'CP' },
  { id: 'clan', label: 'Clan' },
  { id: 'comunicacao', label: 'Comunicação' },
  { id: 'sistema', label: 'Sistema' },
]

export type NotificationPlatform =
  | 'internal'
  | 'discord-webhook'
  | 'custom-webhook'
  | 'telegram'
  | 'whatsapp-business'
  | 'email'
  | 'web-push'
  | 'slack'
  | 'teams'

export interface NotificationChannelConfig {
  id: string
  platform: NotificationPlatform
  name: string
  enabled: boolean
  scope: 'private-only' | 'cp-authorized'
  recipientLabel: string
  /** Referência de destino/env — exibir sempre mascarado após salvar */
  endpointOrTarget: string
  subscribedEvents: KaosEventType[]
  quietHoursEnabled: boolean
  quietStartHour: number
  quietEndHour: number
  template: string
  operationalStatus: 'operacional' | 'configuravel' | 'requer-backend' | 'desativado'
  limitationsNote: string
}

export interface InternalNotification {
  id: string
  eventId: string
  timestamp: string
  type: KaosEventType
  category: NotificationCategory
  severity: 'info' | 'persistent' | 'important'
  title: string
  message: string
  route: string
  privacy: 'private' | 'cp' | 'public'
  read: boolean
  archived: boolean
  groupKey?: string
  groupCount: number
  groupedSummaries?: string[]
}

export interface DeliveryQueueItem {
  id: string
  idempotencyKey: string
  eventId: string
  channelId: string
  platform: NotificationPlatform
  channelName: string
  payloadText: string
  status:
    | 'delivered'
    | 'queued'
    | 'sending'
    | 'retrying'
    | 'failed'
    | 'cancelled'
    | 'suppressed-quiet-hours'
    | 'blocked-privacy'
  attempts: number
  maxAttempts: number
  createdAt: string
  nextRetryAt: string | null
  lastError: string | null
}

export interface NotificationPreferences {
  mutedCategories: NotificationCategory[]
  frequency: 'instant' | 'grouped' | 'important-only'
  quietHoursEnabled: boolean
  quietStartHour: number
  quietEndHour: number
}

export interface NotificationStoreState {
  schemaVersion: 1
  channels: NotificationChannelConfig[]
  inbox: InternalNotification[]
  queue: DeliveryQueueItem[]
  preferences?: NotificationPreferences
}

type NotificationListener = (store: NotificationStoreState) => void
const notifListeners = new Set<NotificationListener>()

export function subscribeNotifications(listener: NotificationListener): () => void {
  notifListeners.add(listener)
  return () => notifListeners.delete(listener)
}

function notifySubscribers(store: NotificationStoreState) {
  for (const fn of notifListeners) {
    try {
      fn(store)
    } catch {
      // isolar falha de assinante
    }
  }
}

const ALL_EVENTS: KaosEventType[] = [
  'craft_project_created',
  'craft_attempt_logged',
  'material_obtained',
  'equipment_updated',
  'goal_completed',
  'cp_contribution_added',
  'raid_boss_updated',
]

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  mutedCategories: [],
  frequency: 'grouped',
  quietHoursEnabled: false,
  quietStartHour: 23,
  quietEndHour: 8,
}

export const DEFAULT_CHANNELS: NotificationChannelConfig[] = [
  {
    id: 'ch-internal-inbox',
    platform: 'internal',
    name: 'Central Interna do KAOS Atlas',
    enabled: true,
    scope: 'private-only',
    recipientLabel: 'Conta do Jogador',
    endpointOrTarget: 'internal://inbox',
    subscribedEvents: ALL_EVENTS,
    quietHoursEnabled: false,
    quietStartHour: 23,
    quietEndHour: 8,
    template: '[{type}] {title} — {changeSummary}',
    operationalStatus: 'operacional',
    limitationsNote: 'Operacional offline sem serviços externos.',
  },
  {
    id: 'ch-discord-cp',
    platform: 'discord-webhook',
    name: 'Discord — Canal do Clan / CP',
    enabled: false,
    scope: 'cp-authorized',
    recipientLabel: '#kaos-cp-alerts',
    endpointOrTarget: '',
    subscribedEvents: ['cp_contribution_added', 'raid_boss_updated', 'craft_attempt_logged'],
    quietHoursEnabled: true,
    quietStartHour: 23,
    quietEndHour: 8,
    template: '**[KAOS Atlas]** {title}\n{changeSummary}',
    operationalStatus: 'configuravel',
    limitationsNote: 'Webhooks comuns do Discord entregam apenas em canais autorizados (não enviam DM individual).',
  },
  {
    id: 'ch-custom-webhook',
    platform: 'custom-webhook',
    name: 'Webhook Autorizado (HTTPS)',
    enabled: false,
    scope: 'cp-authorized',
    recipientLabel: 'Destino HTTPS',
    endpointOrTarget: '',
    subscribedEvents: ['raid_boss_updated', 'cp_contribution_added'],
    quietHoursEnabled: false,
    quietStartHour: 0,
    quietEndHour: 7,
    template: '{"event":"{type}","title":"{title}","summary":"{changeSummary}"}',
    operationalStatus: 'configuravel',
    limitationsNote: 'Protegido contra SSRF no servidor (bloqueia IPs privados e HTTP inseguro).',
  },
  {
    id: 'ch-telegram',
    platform: 'telegram',
    name: 'Telegram Bot API',
    enabled: false,
    scope: 'private-only',
    recipientLabel: 'Chat autorizado',
    endpointOrTarget: '',
    subscribedEvents: ['raid_boss_updated', 'goal_completed'],
    quietHoursEnabled: true,
    quietStartHour: 23,
    quietEndHour: 8,
    template: '[KAOS Atlas] {title}: {changeSummary}',
    operationalStatus: 'requer-backend',
    limitationsNote: 'Requer bot oficial autorizado no servidor.',
  },
  {
    id: 'ch-whatsapp',
    platform: 'whatsapp-business',
    name: 'WhatsApp Business API',
    enabled: false,
    scope: 'private-only',
    recipientLabel: 'Número opt-in',
    endpointOrTarget: '',
    subscribedEvents: ['raid_boss_updated'],
    quietHoursEnabled: true,
    quietStartHour: 22,
    quietEndHour: 8,
    template: 'KAOS Atlas: {title} — {changeSummary}',
    operationalStatus: 'desativado',
    limitationsNote: 'Somente API oficial Meta Cloud (pode incorrer em custo por conversa).',
  },
  {
    id: 'ch-email',
    platform: 'email',
    name: 'E-mail (Resumo)',
    enabled: false,
    scope: 'private-only',
    recipientLabel: 'E-mail cadastrado',
    endpointOrTarget: '',
    subscribedEvents: ['goal_completed'],
    quietHoursEnabled: false,
    quietStartHour: 0,
    quietEndHour: 7,
    template: '{title} — {changeSummary}',
    operationalStatus: 'requer-backend',
    limitationsNote: 'Requer SMTP configurado no servidor.',
  },
  {
    id: 'ch-webpush',
    platform: 'web-push',
    name: 'Web Push (Navegador)',
    enabled: false,
    scope: 'private-only',
    recipientLabel: 'Navegador autorizado',
    endpointOrTarget: 'browser://push',
    subscribedEvents: ['raid_boss_updated', 'goal_completed'],
    quietHoursEnabled: true,
    quietStartHour: 23,
    quietEndHour: 8,
    template: '{title}: {changeSummary}',
    operationalStatus: 'requer-backend',
    limitationsNote: 'Requer HTTPS em produção e chaves VAPID.',
  },
]

const DEFAULT_STORE: NotificationStoreState = {
  schemaVersion: 1,
  channels: DEFAULT_CHANNELS,
  inbox: [],
  queue: [],
  preferences: DEFAULT_PREFERENCES,
}

export function classifyEventCategory(event: Pick<KaosEvent, 'type' | 'privacy'>): NotificationCategory {
  switch (event.type) {
    case 'equipment_updated':
      return 'equipamentos'
    case 'craft_project_created':
    case 'craft_attempt_logged':
      return 'crafting'
    case 'material_obtained':
      return 'farm'
    case 'goal_completed':
      return 'objetivos'
    case 'cp_contribution_added':
      return 'cp'
    case 'raid_boss_updated':
      return event.privacy === 'cp' ? 'clan' : 'cp'
    case 'admin_config_updated':
      return 'sistema'
    default:
      return 'pessoal'
  }
}

export function classifyEventSeverity(type: KaosEventType): InternalNotification['severity'] {
  if (type === 'raid_boss_updated' || type === 'admin_config_updated') return 'important'
  if (type === 'goal_completed' || type === 'cp_contribution_added' || type === 'craft_attempt_logged') return 'persistent'
  return 'info'
}

export function getDeliveryStatusLabel(status: DeliveryQueueItem['status']): string {
  switch (status) {
    case 'queued':
      return 'Aguardando'
    case 'sending':
      return 'Enviando'
    case 'delivered':
      return 'Aceito pelo provedor'
    case 'failed':
      return 'Falhou'
    case 'retrying':
      return 'Reagendado'
    case 'cancelled':
      return 'Cancelado'
    case 'suppressed-quiet-hours':
      return 'Adiado (silencioso)'
    case 'blocked-privacy':
      return 'Bloqueado (privacidade)'
  }
}

/**
 * Mascara URLs/tokens secretos após o cadastro para nunca expor credenciais na UI (Sec. 21).
 */
export function maskSecretEndpoint(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return 'Não configurado'
  if (trimmed.startsWith('internal://') || trimmed.startsWith('browser://')) return 'Interno'
  try {
    const parsed = new URL(trimmed)
    const segments = parsed.pathname.split('/').filter(Boolean)
    if (segments.length <= 1) return `${parsed.origin}/••••`
    return `${parsed.origin}/${segments[0]}/••••${trimmed.slice(-4)}`
  } catch {
    if (trimmed.length <= 6) return '••••••'
    return `${trimmed.slice(0, 3)}••••${trimmed.slice(-3)}`
  }
}

function normalizeInboxItem(raw: Partial<InternalNotification>): InternalNotification {
  const type = raw.type ?? 'material_obtained'
  const privacy = raw.privacy ?? 'private'
  return {
    id: raw.id ?? `ntf-${Date.now().toString(36)}`,
    eventId: raw.eventId ?? '',
    timestamp: raw.timestamp ?? new Date().toISOString(),
    type,
    category: raw.category ?? classifyEventCategory({ type, privacy }),
    severity: raw.severity ?? classifyEventSeverity(type),
    title: raw.title ?? 'Notificação',
    message: raw.message ?? '',
    route: raw.route ?? '/companion',
    privacy,
    read: Boolean(raw.read),
    archived: Boolean(raw.archived),
    groupKey: raw.groupKey,
    groupCount: typeof raw.groupCount === 'number' && raw.groupCount >= 1 ? raw.groupCount : 1,
    groupedSummaries: Array.isArray(raw.groupedSummaries) ? raw.groupedSummaries : undefined,
  }
}

export function loadNotificationStore(): NotificationStoreState {
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)
    if (!raw) return DEFAULT_STORE
    const parsed = JSON.parse(raw) as Partial<NotificationStoreState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.channels)) return DEFAULT_STORE
    return {
      schemaVersion: 1,
      channels: parsed.channels,
      inbox: Array.isArray(parsed.inbox) ? parsed.inbox.slice(0, 150).map(normalizeInboxItem) : [],
      queue: Array.isArray(parsed.queue) ? parsed.queue.slice(0, 200) : [],
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences ?? {}),
        mutedCategories: Array.isArray(parsed.preferences?.mutedCategories)
          ? parsed.preferences.mutedCategories
          : [],
      },
    }
  } catch {
    return DEFAULT_STORE
  }
}

export function saveNotificationStore(store: NotificationStoreState): void {
  try {
    window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // ignore
  }
  notifySubscribers(store)
}

export function isWithinQuietHours(hour: number, start: number, end: number): boolean {
  if (start === end) return false
  if (start < end) return hour >= start && hour < end
  return hour >= start || hour < end
}

export function canDeliverToChannel(event: KaosEvent, channel: NotificationChannelConfig): boolean {
  if (event.privacy === 'private' && channel.scope === 'cp-authorized') {
    return false
  }
  return true
}

export function renderNotificationTemplate(template: string, event: KaosEvent): string {
  return template
    .replace(/\{type\}/g, event.type)
    .replace(/\{title\}/g, event.title)
    .replace(/\{changeSummary\}/g, event.changeSummary)
    .replace(/\{character\}/g, event.characterName)
}

export function processEventIntoNotifications(
  event: KaosEvent,
  currentHour = new Date().getHours(),
): NotificationStoreState {
  const store = loadNotificationStore()
  const existingKeys = new Set(store.queue.map((q) => q.idempotencyKey))
  const nextInbox = [...store.inbox]
  const nextQueue = [...store.queue]
  const category = classifyEventCategory(event)
  const severity = classifyEventSeverity(event.type)
  const prefs = store.preferences ?? DEFAULT_PREFERENCES
  const isMutedCategory = prefs.mutedCategories.includes(category)

  for (const ch of store.channels) {
    if (!ch.enabled) continue
    if (!ch.subscribedEvents.includes(event.type)) continue

    const idempotencyKey = `${event.id}:${ch.id}`
    if (existingKeys.has(idempotencyKey)) continue

    const payloadText = renderNotificationTemplate(ch.template, event)

    if (!canDeliverToChannel(event, ch)) {
      nextQueue.unshift({
        id: `dlv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey,
        eventId: event.id,
        channelId: ch.id,
        platform: ch.platform,
        channelName: ch.name,
        payloadText,
        status: 'blocked-privacy',
        attempts: 0,
        maxAttempts: 0,
        createdAt: event.timestamp,
        nextRetryAt: null,
        lastError: 'Bloqueado pela política de privacidade: evento privado não pode ser enviado a canal coletivo.',
      })
      continue
    }

    const quietActive =
      (ch.quietHoursEnabled && isWithinQuietHours(currentHour, ch.quietStartHour, ch.quietEndHour)) ||
      (ch.platform === 'internal' &&
        prefs.quietHoursEnabled &&
        isWithinQuietHours(currentHour, prefs.quietStartHour, prefs.quietEndHour))

    if (quietActive) {
      nextQueue.unshift({
        id: `dlv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey,
        eventId: event.id,
        channelId: ch.id,
        platform: ch.platform,
        channelName: ch.name,
        payloadText,
        status: 'suppressed-quiet-hours',
        attempts: 0,
        maxAttempts: 3,
        createdAt: event.timestamp,
        nextRetryAt: null,
        lastError: `Adiado por horário silencioso.`,
      })
      continue
    }

    if (ch.platform === 'internal') {
      if (isMutedCategory || (prefs.frequency === 'important-only' && severity === 'info')) {
        continue
      }

      // Agrupamento inteligente (Sec. 18): eventos repetidos da mesma família (ex.: material_obtained)
      // são consolidados em um único card resumo enquanto não lidos e recentes (30 min).
      const canGroup = prefs.frequency !== 'instant' && event.type === 'material_obtained'
      const groupKey = canGroup ? `${event.type}:${category}` : undefined
      const nowMs = Date.parse(event.timestamp) || Date.now()
      const existingGroupIdx = groupKey
        ? nextInbox.findIndex(
            (n) =>
              n.groupKey === groupKey &&
              !n.read &&
              !n.archived &&
              Math.abs(nowMs - (Date.parse(n.timestamp) || nowMs)) <= 30 * 60 * 1000,
          )
        : -1

      if (existingGroupIdx >= 0) {
        const cur = nextInbox[existingGroupIdx]
        const nextCount = cur.groupCount + 1
        const summaries = [event.title, ...(cur.groupedSummaries ?? [cur.title])].slice(0, 6)
        nextInbox[existingGroupIdx] = {
          ...cur,
          eventId: event.id,
          timestamp: event.timestamp,
          groupCount: nextCount,
          groupedSummaries: summaries,
          title: `Resumo de Farm (${nextCount} registros de materiais)`,
          message: `Últimos registros: ${summaries.slice(0, 3).join(' · ')}.`,
        }
      } else {
        nextInbox.unshift({
          id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          eventId: event.id,
          timestamp: event.timestamp,
          type: event.type,
          category,
          severity,
          title: event.title,
          message: event.changeSummary,
          route: event.route,
          privacy: event.privacy,
          read: false,
          archived: false,
          groupKey,
          groupCount: 1,
          groupedSummaries: groupKey ? [event.title] : undefined,
        })
      }

      nextQueue.unshift({
        id: `dlv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey,
        eventId: event.id,
        channelId: ch.id,
        platform: ch.platform,
        channelName: ch.name,
        payloadText,
        status: 'delivered',
        attempts: 1,
        maxAttempts: 1,
        createdAt: event.timestamp,
        nextRetryAt: null,
        lastError: null,
      })
    } else {
      const hasTarget = Boolean(ch.endpointOrTarget.trim())
      nextQueue.unshift({
        id: `dlv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey,
        eventId: event.id,
        channelId: ch.id,
        platform: ch.platform,
        channelName: ch.name,
        payloadText,
        status: hasTarget ? 'queued' : 'failed',
        attempts: 0,
        maxAttempts: 3,
        createdAt: event.timestamp,
        nextRetryAt: hasTarget ? new Date(Date.now() + 5000).toISOString() : null,
        lastError: hasTarget ? null : 'Canal habilitado sem URL/destino configurado.',
      })
    }
  }

  const updated: NotificationStoreState = {
    schemaVersion: 1,
    channels: store.channels,
    inbox: nextInbox.slice(0, 150),
    queue: nextQueue.slice(0, 200),
    preferences: store.preferences,
  }
  saveNotificationStore(updated)
  return updated
}

export function markNotificationRead(id: string): NotificationStoreState {
  const store = loadNotificationStore()
  const updated: NotificationStoreState = {
    ...store,
    inbox: store.inbox.map((n) => (n.id === id ? { ...n, read: true } : n)),
  }
  saveNotificationStore(updated)
  return updated
}

export function markAllNotificationsRead(): NotificationStoreState {
  const store = loadNotificationStore()
  const updated: NotificationStoreState = {
    ...store,
    inbox: store.inbox.map((n) => (n.archived ? n : { ...n, read: true })),
  }
  saveNotificationStore(updated)
  return updated
}

/**
 * Arquiva uma notificação pessoal sem remover o registro da trilha de auditoria (Sec. 18).
 */
export function archiveNotification(id: string): NotificationStoreState {
  const store = loadNotificationStore()
  const updated: NotificationStoreState = {
    ...store,
    inbox: store.inbox.map((n) => (n.id === id ? { ...n, archived: true, read: true } : n)),
  }
  saveNotificationStore(updated)
  return updated
}

export function unarchiveNotification(id: string): NotificationStoreState {
  const store = loadNotificationStore()
  const updated: NotificationStoreState = {
    ...store,
    inbox: store.inbox.map((n) => (n.id === id ? { ...n, archived: false } : n)),
  }
  saveNotificationStore(updated)
  return updated
}

export function updateNotificationPreferences(patch: Partial<NotificationPreferences>): NotificationStoreState {
  const store = loadNotificationStore()
  const basePrefs = store.preferences ?? DEFAULT_PREFERENCES
  const updated: NotificationStoreState = {
    ...store,
    preferences: { ...basePrefs, ...patch },
  }
  saveNotificationStore(updated)
  return updated
}

export function toggleMuteNotificationCategory(category: NotificationCategory): NotificationStoreState {
  const store = loadNotificationStore()
  const basePrefs = store.preferences ?? DEFAULT_PREFERENCES
  const current = new Set(basePrefs.mutedCategories)
  if (current.has(category)) current.delete(category)
  else current.add(category)
  return updateNotificationPreferences({ mutedCategories: [...current] })
}

export function calculateBackoffDelayMs(attemptNumber: number): number {
  return Math.min(60000, 2000 * Math.pow(2, Math.max(0, attemptNumber - 1)))
}

export async function dispatchQueuedItem(itemId: string): Promise<NotificationStoreState> {
  const store = loadNotificationStore()
  const target = store.queue.find((q) => q.id === itemId)
  if (!target) return store

  const channel = store.channels.find((c) => c.id === target.channelId)
  if (!channel || !channel.endpointOrTarget.trim()) {
    const updated: NotificationStoreState = {
      ...store,
      queue: store.queue.map((q) =>
        q.id === itemId ? { ...q, status: 'failed', lastError: 'Destino não configurado para este canal.' } : q,
      ),
    }
    saveNotificationStore(updated)
    return updated
  }

  const nextAttempts = target.attempts + 1
  try {
    const resp = await fetch('/api/webhooks/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: channel.platform,
        targetUrl: channel.endpointOrTarget,
        text: target.payloadText,
        idempotencyKey: target.idempotencyKey,
      }),
    })
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`)
    }
    const data = (await resp.json()) as { ok?: boolean; error?: string }
    if (!data.ok) throw new Error(data.error ?? 'Relay recusou a entrega')

    const updated: NotificationStoreState = {
      ...store,
      queue: store.queue.map((q) =>
        q.id === itemId
          ? { ...q, status: 'delivered', attempts: nextAttempts, nextRetryAt: null, lastError: null }
          : q,
      ),
    }
    saveNotificationStore(updated)
    return updated
  } catch (err) {
    const canRetry = nextAttempts < target.maxAttempts
    const delayMs = calculateBackoffDelayMs(nextAttempts)
    const updated: NotificationStoreState = {
      ...store,
      queue: store.queue.map((q) =>
        q.id === itemId
          ? {
              ...q,
              status: canRetry ? 'retrying' : 'failed',
              attempts: nextAttempts,
              nextRetryAt: canRetry ? new Date(Date.now() + delayMs).toISOString() : null,
              lastError: `Falha externa/offline (${err instanceof Error ? err.message : 'sem conexão'}). O Atlas segue operacional.`,
            }
          : q,
      ),
    }
    saveNotificationStore(updated)
    return updated
  }
}
