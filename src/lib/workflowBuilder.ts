import { maskSecretEndpoint, type NotificationPlatform } from './notificationEngine'

/**
 * KAOS Visual Workflow Builder (Master 6.2 — Seções 19–22).
 * Exclusivo do Líder de Clan. Estrutura visual sem JSON:
 * Evento → Condição → Template → Destino → Entrega.
 * Protege credenciais mascarando URLs/tokens secretos após o cadastro.
 */

export const WORKFLOWS_STORAGE_KEY = 'kaos-atlas:clan-workflows:v1'

export type WorkflowEventKind =
  | 'craft_completed'
  | 'raid_boss_window'
  | 'cp_contribution'
  | 'clan_announcement'
  | 'goal_completed'

export type WorkflowConditionKind =
  | 'always'
  | 'grade_a_or_s'
  | 'priority_raid'
  | 'cp_shared_only'

export type DeliveryVisualState =
  | 'aguardando'
  | 'enviando'
  | 'aceito-provedor'
  | 'falhou'
  | 'reagendado'
  | 'cancelado'

export interface WorkflowDestination {
  id: string
  clanId: string
  name: string
  platform: NotificationPlatform
  channelLabel: string
  /** URL/token guardado; exibir sempre via maskSecretEndpoint() */
  secretTarget: string
  maskedPreview: string
  status: 'ativo' | 'inativo' | 'requer-configuracao'
  lastTestAt: string | null
  lastDeliveryAt: string | null
}

export interface WorkflowRule {
  id: string
  clanId: string
  name: string
  enabled: boolean
  event: WorkflowEventKind
  condition: WorkflowConditionKind
  templateTitle: string
  templateBody: string
  destinationId: string
  updatedAt: string
}

export interface WorkflowDeliveryRecord {
  id: string
  clanId: string
  ruleId: string
  ruleName: string
  eventLabel: string
  messagePreview: string
  destinationName: string
  timestamp: string
  status: DeliveryVisualState
  attempts: number
  errorDetail: string | null
  resultNote: string
}

export interface WorkflowStoreState {
  schemaVersion: 1
  destinations: WorkflowDestination[]
  rules: WorkflowRule[]
  history: WorkflowDeliveryRecord[]
}

export const EVENT_OPTIONS: Array<{ id: WorkflowEventKind; label: string }> = [
  { id: 'craft_completed', label: 'Crafting concluído' },
  { id: 'raid_boss_window', label: 'Janela de Raid Boss' },
  { id: 'cp_contribution', label: 'Contribuição de CP' },
  { id: 'clan_announcement', label: 'Comunicado Oficial do Clan' },
  { id: 'goal_completed', label: 'Objetivo Coletivo Concluído' },
]

export const CONDITION_OPTIONS: Array<{ id: WorkflowConditionKind; label: string }> = [
  { id: 'always', label: 'Sempre disparar' },
  { id: 'grade_a_or_s', label: 'Somente Grade A ou S' },
  { id: 'priority_raid', label: 'Somente Raid prioritário (Subclass/Noblesse/Epic)' },
  { id: 'cp_shared_only', label: 'Somente projetos compartilhados da CP' },
]

export const PLATFORM_OPTIONS: Array<{ id: NotificationPlatform; label: string; note: string }> = [
  { id: 'discord-webhook', label: 'Discord (Canal do Servidor)', note: 'Entrega em canal autorizado via Webhook. Não envia DM privada.' },
  { id: 'internal', label: 'Notificações Internas do Clan', note: 'Entrega imediata no KAOS Atlas sem serviços externos.' },
  { id: 'telegram', label: 'Telegram Bot API', note: 'Requer bot oficial configurado no servidor.' },
  { id: 'whatsapp-business', label: 'WhatsApp Business API', note: 'Somente API oficial Meta Cloud (opt-in).' },
  { id: 'email', label: 'E-mail (Resumo)', note: 'Requer SMTP autorizado no servidor.' },
  { id: 'web-push', label: 'Web Push', note: 'Requer HTTPS e permissão do navegador.' },
  { id: 'custom-webhook', label: 'Webhook Autorizado (HTTPS)', note: 'Protegido contra SSRF no servidor.' },
]

export const DELIVERY_STATE_LABELS: Record<DeliveryVisualState, string> = {
  aguardando: 'Aguardando',
  enviando: 'Enviando',
  'aceito-provedor': 'Aceito pelo provedor',
  falhou: 'Falhou',
  reagendado: 'Reagendado',
  cancelado: 'Cancelado',
}

export const DEFAULT_WORKFLOW_STORE: WorkflowStoreState = {
  schemaVersion: 1,
  destinations: [],
  rules: [],
  history: [],
}

export function loadWorkflowStore(): WorkflowStoreState {
  try {
    const raw = window.localStorage.getItem(WORKFLOWS_STORAGE_KEY)
    if (!raw) return DEFAULT_WORKFLOW_STORE
    const parsed = JSON.parse(raw) as Partial<WorkflowStoreState>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.rules) || !Array.isArray(parsed.destinations)) {
      return DEFAULT_WORKFLOW_STORE
    }
    return {
      schemaVersion: 1,
      destinations: parsed.destinations,
      rules: parsed.rules,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 120) : [],
    }
  } catch {
    return DEFAULT_WORKFLOW_STORE
  }
}

export function saveWorkflowStore(store: WorkflowStoreState): void {
  try {
    window.localStorage.setItem(WORKFLOWS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // ignore
  }
}

/**
 * Atualiza destino mascarando imediatamente a URL/token secreto (Sec. 21).
 */
export function saveDestinationSecret(
  store: WorkflowStoreState,
  destinationId: string,
  rawSecret: string,
  channelLabel?: string,
): WorkflowStoreState {
  const trimmed = rawSecret.trim()
  const masked = maskSecretEndpoint(trimmed)
  const next: WorkflowStoreState = {
    ...store,
    destinations: store.destinations.map((d) =>
      d.id === destinationId
        ? {
            ...d,
            secretTarget: trimmed,
            maskedPreview: masked,
            channelLabel: channelLabel !== undefined ? channelLabel : d.channelLabel,
            status: trimmed ? 'ativo' : 'requer-configuracao',
          }
        : d,
    ),
  }
  saveWorkflowStore(next)
  return next
}

export function duplicateWorkflowRule(store: WorkflowStoreState, ruleId: string): WorkflowStoreState {
  const source = store.rules.find((r) => r.id === ruleId)
  if (!source) return store
  const copy: WorkflowRule = {
    ...source,
    id: `wf-${Date.now().toString(36)}`,
    name: `${source.name} (Cópia)`,
    enabled: false,
    updatedAt: new Date().toISOString(),
  }
  const next = { ...store, rules: [copy, ...store.rules] }
  saveWorkflowStore(next)
  return next
}

export async function testWorkflowRuleDelivery(
  store: WorkflowStoreState,
  ruleId: string,
): Promise<{ store: WorkflowStoreState; record: WorkflowDeliveryRecord }> {
  const rule = store.rules.find((r) => r.id === ruleId)
  const dest = rule ? store.destinations.find((d) => d.id === rule.destinationId) : undefined
  const now = new Date().toISOString()
  const eventLabel = EVENT_OPTIONS.find((e) => e.id === rule?.event)?.label ?? 'Evento'

  if (!rule || !dest) {
    const record: WorkflowDeliveryRecord = {
      id: `whist-${Date.now().toString(36)}`,
      clanId: 'clan-kaos-pilot',
      ruleId,
      ruleName: rule?.name ?? 'Regra desconhecida',
      eventLabel,
      messagePreview: '',
      destinationName: 'Destino ausente',
      timestamp: now,
      status: 'falhou',
      attempts: 1,
      errorDetail: 'Destino não vinculado.',
      resultNote: 'Configure um destino válido antes de testar.',
    }
    const next = { ...store, history: [record, ...store.history].slice(0, 120) }
    saveWorkflowStore(next)
    return { store: next, record }
  }

  // Destino interno entrega imediatamente sem depender de rede externa
  if (dest.platform === 'internal') {
    const record: WorkflowDeliveryRecord = {
      id: `whist-${Date.now().toString(36)}`,
      clanId: rule.clanId,
      ruleId: rule.id,
      ruleName: rule.name,
      eventLabel,
      messagePreview: `${rule.templateTitle} — ${rule.templateBody}`,
      destinationName: dest.name,
      timestamp: now,
      status: 'aceito-provedor',
      attempts: 1,
      errorDetail: null,
      resultNote: 'Aceito pela central interna do Clan (não equivale à confirmação de leitura individual).',
    }
    const next: WorkflowStoreState = {
      ...store,
      destinations: store.destinations.map((d) => (d.id === dest.id ? { ...d, lastTestAt: now, lastDeliveryAt: now } : d)),
      history: [record, ...store.history].slice(0, 120),
    }
    saveWorkflowStore(next)
    return { store: next, record }
  }

  // Destinos externos passam pelo relay protegido do servidor (/api/webhooks/dispatch)
  if (!dest.secretTarget.trim()) {
    const record: WorkflowDeliveryRecord = {
      id: `whist-${Date.now().toString(36)}`,
      clanId: rule.clanId,
      ruleId: rule.id,
      ruleName: rule.name,
      eventLabel,
      messagePreview: `${rule.templateTitle} — ${rule.templateBody}`,
      destinationName: dest.name,
      timestamp: now,
      status: 'falhou',
      attempts: 1,
      errorDetail: 'URL ou destino ainda não configurado.',
      resultNote: 'Informe uma URL HTTPS autorizada para testar o envio externo.',
    }
    const next = { ...store, history: [record, ...store.history].slice(0, 120) }
    saveWorkflowStore(next)
    return { store: next, record }
  }

  try {
    const resp = await fetch('/api/webhooks/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: dest.platform,
        targetUrl: dest.secretTarget,
        text: `[${rule.templateTitle}] ${rule.templateBody}`,
        idempotencyKey: `test-${rule.id}-${Date.now()}`,
      }),
    })
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string }
    const ok = resp.ok && Boolean(data.ok)
    const record: WorkflowDeliveryRecord = {
      id: `whist-${Date.now().toString(36)}`,
      clanId: rule.clanId,
      ruleId: rule.id,
      ruleName: rule.name,
      eventLabel,
      messagePreview: `${rule.templateTitle} — ${rule.templateBody}`,
      destinationName: `${dest.name} (${dest.maskedPreview})`,
      timestamp: now,
      status: ok ? 'aceito-provedor' : 'falhou',
      attempts: 1,
      errorDetail: ok ? null : data.error ?? `HTTP ${resp.status}`,
      resultNote: ok
        ? 'Aceito pelo provedor externo (entrega aceita ≠ leitura confirmada pelo destinatário).'
        : 'Entrega rejeitada ou provedor indisponível.',
    }
    const next: WorkflowStoreState = {
      ...store,
      destinations: store.destinations.map((d) =>
        d.id === dest.id ? { ...d, lastTestAt: now, lastDeliveryAt: ok ? now : d.lastDeliveryAt } : d,
      ),
      history: [record, ...store.history].slice(0, 120),
    }
    saveWorkflowStore(next)
    return { store: next, record }
  } catch {
    const record: WorkflowDeliveryRecord = {
      id: `whist-${Date.now().toString(36)}`,
      clanId: rule.clanId,
      ruleId: rule.id,
      ruleName: rule.name,
      eventLabel,
      messagePreview: `${rule.templateTitle} — ${rule.templateBody}`,
      destinationName: `${dest.name} (${dest.maskedPreview})`,
      timestamp: now,
      status: 'reagendado',
      attempts: 1,
      errorDetail: 'Conexão indisponível no momento.',
      resultNote: 'Reagendado para nova tentativa quando a conexão for restabelecida.',
    }
    const next = { ...store, history: [record, ...store.history].slice(0, 120) }
    saveWorkflowStore(next)
    return { store: next, record }
  }
}
