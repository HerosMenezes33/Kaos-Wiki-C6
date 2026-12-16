import { atlasDatabase, platformBundle } from '../services/platformData'
import type { LocaleCode } from './i18n'
import { mapCatalog } from './mapEngine'
import { maskSecretEndpoint } from './notificationEngine'

/**
 * KAOS Webhook Studio Engine (UX & Interaction Governance — Seção 7).
 * Referência funcional: Discohook (implementação 100% própria, sem código proprietário).
 * - Valida limites oficiais do Discord com erros por campo.
 * - Importa e exporta JSON compatível com Discohook ({ content, embeds } e { messages: [{ data }] }).
 * - Integra entidades reais C6 (Raid Bosses, Recipes, Quests) sem inventar dados.
 * - Nunca simula entrega: distingue Prévia, Na fila, Aceito pelo Discord e Falha.
 */

export const WEBHOOK_STUDIO_STORAGE_KEY = 'kaos-atlas:webhook-studio:v1'

export const DISCORD_LIMITS = {
  CONTENT_MAX: 2000,
  USERNAME_MAX: 80,
  EMBEDS_MAX: 10,
  EMBED_TITLE_MAX: 256,
  EMBED_DESCRIPTION_MAX: 4096,
  EMBED_FIELDS_MAX: 25,
  FIELD_NAME_MAX: 256,
  FIELD_VALUE_MAX: 1024,
  EMBED_FOOTER_MAX: 2048,
  EMBED_AUTHOR_MAX: 256,
  EMBEDS_TOTAL_CHARS_MAX: 6000,
} as const

export interface DiscordEmbedField {
  name: string
  value: string
  inline?: boolean
}

export interface DiscordEmbedDraft {
  title: string
  description: string
  color: number // inteiro RGB (ex: 0x38bdf8)
  authorName: string
  footerText: string
  thumbnailUrl: string
  imageUrl: string
  fields: DiscordEmbedField[]
}

export interface DiscordWebhookDraft {
  content: string
  username: string
  avatarUrl: string
  embeds: DiscordEmbedDraft[]
}

export interface WebhookStudioDestination {
  id: string
  clanId: string
  name: string
  channelLabel: string
  language: LocaleCode
  recipientsLabel: string
  /** URL mascarada para exibição segura (segredo nunca exposto em logs/UI) */
  maskedUrl: string
  /** URL armazenada somente em runtime/sessão local autorizada */
  webhookUrl: string
  createdAt: string
}

export type WebhookStudioDeliveryStatus =
  | 'previa'
  | 'aguardando-confirmacao'
  | 'na-fila'
  | 'enviado'
  | 'aceito-discord'
  | 'falha'
  | 'rate-limit'

export const WEBHOOK_HANDOFF_SESSION_KEY = 'kaos.webhook.handoff.v1'

export function detectMassMentionViolation(draft: DiscordWebhookDraft): boolean {
  const hay = [
    draft.content,
    ...draft.embeds.flatMap((e) => [e.title, e.description, ...e.fields.map((f) => `${f.name} ${f.value}`)]),
  ].join(' ')
  return /@(everyone|here)\b/i.test(hay)
}

/**
 * Stages a sanitized Discord draft in sessionStorage (ZERO webhook URLs or credentials)
 * so any ShareEmbedModal can open Webhook Studio pre-populated with that entity.
 */
export function stageShareToWebhookStudio(payload: {
  content?: string
  username?: string
  embeds?: Array<{
    title?: string
    description?: string
    color?: number
    footer?: { text?: string }
    thumbnail?: { url?: string }
    image?: { url?: string }
    fields?: Array<{ name?: string; value?: string; inline?: boolean }>
  }>
}): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false
    const cleanJson = JSON.stringify(payload)
    if (/discord\.com\/api\/webhooks/i.test(cleanJson)) return false
    window.sessionStorage.setItem(WEBHOOK_HANDOFF_SESSION_KEY, cleanJson)
    return true
  } catch {
    return false
  }
}

export function consumeShareToWebhookStudio(): DiscordWebhookDraft | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(WEBHOOK_HANDOFF_SESSION_KEY)
    if (!raw) return null
    window.sessionStorage.removeItem(WEBHOOK_HANDOFF_SESSION_KEY)
    const parsed = parseDiscohookJson(raw)
    return parsed.ok ? parsed.draft : null
  } catch {
    return null
  }
}

export interface WebhookStudioDeliveryLog {
  id: string
  clanId: string
  destinationName: string
  channelLabel: string
  language: LocaleCode
  recipientsLabel: string
  status: WebhookStudioDeliveryStatus
  upstreamStatus: number | null
  detail: string
  timestamp: string
}

export interface WebhookStudioValidationResult {
  valid: boolean
  errors: Record<string, string>
  totalEmbedChars: number
}

export interface RealRaidBossItem {
  id: number
  name: string
  level: number
  hp: number
  x: number
  y: number
}

const REAL_RAID_BOSSES: RealRaidBossItem[] = mapCatalog.raidBosses.map((rb) => ({
  id: rb.npcId,
  name: rb.name,
  level: rb.level,
  hp: rb.hp,
  x: rb.worldX,
  y: rb.worldY,
}))

export const DEFAULT_EMBED_COLOR = 0x38bdf8

export function createEmptyDraft(): DiscordWebhookDraft {
  return {
    content: '',
    username: 'KAOS Atlas',
    avatarUrl: '',
    embeds: [
      {
        title: '',
        description: '',
        color: DEFAULT_EMBED_COLOR,
        authorName: '',
        footerText: 'KAOS Atlas · Lineage II Interlude C6',
        thumbnailUrl: '',
        imageUrl: '',
        fields: [],
      },
    ],
  }
}

export function hexToDiscordColor(hex: string): number {
  const clean = hex.replace(/^#/, '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return DEFAULT_EMBED_COLOR
  return parseInt(clean, 16)
}

export function discordColorToHex(color: number): string {
  const clamped = Math.max(0, Math.min(0xffffff, Math.floor(Number.isFinite(color) ? color : DEFAULT_EMBED_COLOR)))
  return `#${clamped.toString(16).padStart(6, '0')}`
}

export function validateDiscordWebhookPayload(draft: DiscordWebhookDraft): WebhookStudioValidationResult {
  const errors: Record<string, string> = {}

  if (draft.content.length > DISCORD_LIMITS.CONTENT_MAX) {
    errors.content = `Conteúdo excede o limite oficial do Discord (${draft.content.length}/${DISCORD_LIMITS.CONTENT_MAX} caracteres).`
  }
  if (draft.username.length > DISCORD_LIMITS.USERNAME_MAX) {
    errors.username = `Nome do remetente excede ${DISCORD_LIMITS.USERNAME_MAX} caracteres.`
  }
  if (draft.avatarUrl.trim() && !/^https:\/\//i.test(draft.avatarUrl.trim())) {
    errors.avatarUrl = 'URL do avatar deve usar HTTPS.'
  }
  if (draft.embeds.length > DISCORD_LIMITS.EMBEDS_MAX) {
    errors['embeds.count'] = `Máximo de ${DISCORD_LIMITS.EMBEDS_MAX} embeds por mensagem.`
  }

  let totalEmbedChars = 0
  let hasNonEmptyEmbed = false

  draft.embeds.forEach((emb, i) => {
    const prefix = `embeds.${i}`
    const embedHasAnyContent = Boolean(
      emb.title.trim() ||
        emb.description.trim() ||
        emb.authorName.trim() ||
        emb.footerText.trim() ||
        emb.fields.some((f) => f.name.trim() || f.value.trim()) ||
        emb.imageUrl.trim() ||
        emb.thumbnailUrl.trim(),
    )
    if (embedHasAnyContent) hasNonEmptyEmbed = true

    if (emb.title.length > DISCORD_LIMITS.EMBED_TITLE_MAX) {
      errors[`${prefix}.title`] = `Título excede ${DISCORD_LIMITS.EMBED_TITLE_MAX} caracteres (${emb.title.length}).`
    }
    if (emb.description.length > DISCORD_LIMITS.EMBED_DESCRIPTION_MAX) {
      errors[`${prefix}.description`] = `Descrição excede ${DISCORD_LIMITS.EMBED_DESCRIPTION_MAX} caracteres (${emb.description.length}).`
    }
    if (emb.authorName.length > DISCORD_LIMITS.EMBED_AUTHOR_MAX) {
      errors[`${prefix}.authorName`] = `Autor excede ${DISCORD_LIMITS.EMBED_AUTHOR_MAX} caracteres.`
    }
    if (emb.footerText.length > DISCORD_LIMITS.EMBED_FOOTER_MAX) {
      errors[`${prefix}.footerText`] = `Rodapé excede ${DISCORD_LIMITS.EMBED_FOOTER_MAX} caracteres.`
    }
    if (emb.thumbnailUrl.trim() && !/^https:\/\//i.test(emb.thumbnailUrl.trim())) {
      errors[`${prefix}.thumbnailUrl`] = 'Thumbnail deve usar URL HTTPS válida.'
    }
    if (emb.imageUrl.trim() && !/^https:\/\//i.test(emb.imageUrl.trim())) {
      errors[`${prefix}.imageUrl`] = 'Imagem deve usar URL HTTPS válida.'
    }
    if (emb.fields.length > DISCORD_LIMITS.EMBED_FIELDS_MAX) {
      errors[`${prefix}.fields`] = `Máximo de ${DISCORD_LIMITS.EMBED_FIELDS_MAX} campos por embed.`
    }

    totalEmbedChars += emb.title.length + emb.description.length + emb.authorName.length + emb.footerText.length

    emb.fields.forEach((field, fi) => {
      if (!field.name.trim()) {
        errors[`${prefix}.fields.${fi}.name`] = 'Nome do campo não pode ficar vazio.'
      } else if (field.name.length > DISCORD_LIMITS.FIELD_NAME_MAX) {
        errors[`${prefix}.fields.${fi}.name`] = `Nome do campo excede ${DISCORD_LIMITS.FIELD_NAME_MAX} caracteres.`
      }
      if (!field.value.trim()) {
        errors[`${prefix}.fields.${fi}.value`] = 'Valor do campo não pode ficar vazio.'
      } else if (field.value.length > DISCORD_LIMITS.FIELD_VALUE_MAX) {
        errors[`${prefix}.fields.${fi}.value`] = `Valor do campo excede ${DISCORD_LIMITS.FIELD_VALUE_MAX} caracteres.`
      }
      totalEmbedChars += field.name.length + field.value.length
    })
  })

  if (totalEmbedChars > DISCORD_LIMITS.EMBEDS_TOTAL_CHARS_MAX) {
    errors['embeds.total'] = `Total de caracteres somados nos embeds excede o limite oficial (${totalEmbedChars}/${DISCORD_LIMITS.EMBEDS_TOTAL_CHARS_MAX}).`
  }

  if (!draft.content.trim() && !hasNonEmptyEmbed) {
    errors.payload = 'Informe um texto principal ou preencha ao menos um campo do embed.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    totalEmbedChars,
  }
}

export function buildDiscordWirePayload(draft: DiscordWebhookDraft) {
  const embeds = draft.embeds
    .map((emb) => {
      const cleanedFields = emb.fields
        .filter((f) => f.name.trim() && f.value.trim())
        .map((f) => ({ name: f.name.trim(), value: f.value.trim(), inline: Boolean(f.inline) }))
      const out: Record<string, unknown> = { color: emb.color }
      if (emb.title.trim()) out.title = emb.title.trim()
      if (emb.description.trim()) out.description = emb.description.trim()
      if (emb.authorName.trim()) out.author = { name: emb.authorName.trim() }
      if (emb.footerText.trim()) out.footer = { text: emb.footerText.trim() }
      if (emb.thumbnailUrl.trim()) out.thumbnail = { url: emb.thumbnailUrl.trim() }
      if (emb.imageUrl.trim()) out.image = { url: emb.imageUrl.trim() }
      if (cleanedFields.length > 0) out.fields = cleanedFields
      const meaningfulKeys = Object.keys(out).filter((k) => k !== 'color')
      return meaningfulKeys.length > 0 ? out : null
    })
    .filter((e): e is Record<string, unknown> => e !== null)

  return {
    ...(draft.content.trim() ? { content: draft.content.trim() } : {}),
    ...(draft.username.trim() ? { username: draft.username.trim() } : {}),
    ...(draft.avatarUrl.trim() ? { avatar_url: draft.avatarUrl.trim() } : {}),
    ...(embeds.length > 0 ? { embeds } : {}),
  }
}

/**
 * Importa JSON compatível com Discohook:
 * - Formato direto: { content, username, avatar_url, embeds: [...] }
 * - Formato exportação Discohook: { messages: [{ data: { content, embeds, ... } }] }
 */
export function parseDiscohookJson(rawJson: string): { ok: true; draft: DiscordWebhookDraft } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'JSON inválido: esperado um objeto Discohook.' }
    }
    let root = parsed
    if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
      const first = parsed.messages[0] as Record<string, unknown>
      if (first && typeof first === 'object' && first.data && typeof first.data === 'object') {
        root = first.data as Record<string, unknown>
      }
    }
    const rawEmbeds = Array.isArray(root.embeds) ? (root.embeds as Array<Record<string, unknown>>) : []
    const embeds: DiscordEmbedDraft[] = rawEmbeds.map((e) => {
      const authorObj = (e.author && typeof e.author === 'object' ? e.author : {}) as Record<string, unknown>
      const footerObj = (e.footer && typeof e.footer === 'object' ? e.footer : {}) as Record<string, unknown>
      const thumbObj = (e.thumbnail && typeof e.thumbnail === 'object' ? e.thumbnail : {}) as Record<string, unknown>
      const imgObj = (e.image && typeof e.image === 'object' ? e.image : {}) as Record<string, unknown>
      const fieldsArr = Array.isArray(e.fields) ? (e.fields as Array<Record<string, unknown>>) : []
      return {
        title: typeof e.title === 'string' ? e.title : '',
        description: typeof e.description === 'string' ? e.description : '',
        color: typeof e.color === 'number' && Number.isFinite(e.color) ? e.color : DEFAULT_EMBED_COLOR,
        authorName: typeof authorObj.name === 'string' ? authorObj.name : '',
        footerText: typeof footerObj.text === 'string' ? footerObj.text : '',
        thumbnailUrl: typeof thumbObj.url === 'string' ? thumbObj.url : '',
        imageUrl: typeof imgObj.url === 'string' ? imgObj.url : '',
        fields: fieldsArr.map((f) => ({
          name: typeof f.name === 'string' ? f.name : '',
          value: typeof f.value === 'string' ? f.value : '',
          inline: Boolean(f.inline),
        })),
      }
    })

    return {
      ok: true,
      draft: {
        content: typeof root.content === 'string' ? root.content : '',
        username: typeof root.username === 'string' ? root.username : 'KAOS Atlas',
        avatarUrl: typeof root.avatar_url === 'string' ? root.avatar_url : '',
        embeds: embeds.length > 0 ? embeds : createEmptyDraft().embeds,
      },
    }
  } catch {
    return { ok: false, error: 'Não foi possível ler o JSON. Verifique vírgulas, chaves e aspas.' }
  }
}

export function buildDraftFromRealEntity(
  kind: 'raid' | 'recipe' | 'quest',
  entityId: string,
  clanName: string,
): DiscordWebhookDraft | null {
  if (kind === 'raid') {
    const boss = REAL_RAID_BOSSES.find((b) => String(b.id) === entityId)
    if (!boss) return null
    return {
      content: `Chamado de Raid Boss — ${boss.name} (Nv. ${boss.level})`,
      username: 'KAOS Atlas · Raid Alert',
      avatarUrl: '',
      embeds: [
        {
          title: `Raid Boss: ${boss.name} (Lv. ${boss.level})`,
          description: `Referência oficial Interlude C6 para organização do Clan **${clanName}**.`,
          color: 0xe6a145,
          authorName: `Clan ${clanName}`,
          footerText: 'KAOS Atlas · Dados reais Interlude C6 (não é status ao vivo do servidor)',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [
            { name: 'NPC ID', value: `#${boss.id}`, inline: true },
            { name: 'Nível', value: `${boss.level}`, inline: true },
            { name: 'Coordenadas', value: `X ${boss.x}, Y ${boss.y}`, inline: false },
          ],
        },
      ],
    }
  }

  if (kind === 'recipe') {
    const recipe = atlasDatabase.recipes.find((r) => r.key === entityId)
    if (!recipe) return null
    const chanceText = recipe.recipeChance ? `${recipe.recipeChance}%` : 'Consultar receita'
    return {
      content: `Planejamento de Craft — ${recipe.name}`,
      username: 'KAOS Atlas · Smart Craft',
      avatarUrl: '',
      embeds: [
        {
          title: `Receita: ${recipe.name} (Grade ${recipe.grade})`,
          description: `Categoria **${recipe.category}** · Método: **${recipe.method}** (${chanceText}).`,
          color: 0x38bdf8,
          authorName: `Clan ${clanName}`,
          footerText: 'KAOS Atlas · Database Interlude C6',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [
            { name: 'Fonte / Monstro', value: recipe.monster || 'Ver receitas', inline: true },
            { name: 'Chance de Craft', value: chanceText, inline: true },
            { name: 'Método', value: recipe.method, inline: true },
          ],
        },
      ],
    }
  }

  const quest = platformBundle.quests.find((q) => q.slug === entityId)
  if (!quest) return null
  const questTitle = quest.namePt || quest.nameEn
  return {
    content: `Organização de Quest — ${questTitle}`,
    username: 'KAOS Atlas · Quest Guide',
    avatarUrl: '',
    embeds: [
      {
        title: `Quest: ${questTitle}`,
        description: quest.summaryPt || `Guia Interlude C6 (${quest.category}).`,
        color: 0x8be2b8,
        authorName: `Clan ${clanName}`,
        footerText: 'KAOS Atlas · Quest Atlas C6',
        thumbnailUrl: '',
        imageUrl: '',
        fields: [
          { name: 'Nível', value: quest.minLevel ? `Nv. ${quest.minLevel}+` : 'Ver requisitos', inline: true },
          { name: 'NPC Inicial', value: quest.startingNpc || 'Ver guia', inline: true },
          { name: 'Local', value: quest.startingLocation || 'Aden', inline: true },
        ],
      },
    ],
  }
}

export function buildTemplateDraft(templateId: 'raid' | 'craft' | 'cp-event' | 'announcement', clanName: string): DiscordWebhookDraft {
  const templates: Record<typeof templateId, DiscordWebhookDraft> = {
    raid: {
      content: `Atenção ${clanName}: preparação para janela de Raid Boss.`,
      username: 'KAOS Atlas · Raid Alert',
      avatarUrl: '',
      embeds: [
        {
          title: 'Convocação de Raid Boss',
          description: 'Confirme presença com sua CP e verifique teleportes e buffs.',
          color: 0xe6a145,
          authorName: clanName,
          footerText: 'KAOS Atlas · Comunicação Oficial do Clan',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [
            { name: 'Alvo', value: '{{boss}}', inline: true },
            { name: 'Horário', value: '{{hora}}', inline: true },
          ],
        },
      ],
    },
    craft: {
      content: `Atualização de Craft do Clan ${clanName}.`,
      username: 'KAOS Atlas · Smart Craft',
      avatarUrl: '',
      embeds: [
        {
          title: 'Objetivo de Craft Concluído',
          description: '{{player}} registrou progresso confirmado em {{item}}.',
          color: 0x38bdf8,
          authorName: clanName,
          footerText: 'KAOS Atlas · Smart Craft',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [{ name: 'Item', value: '{{item}}', inline: true }],
        },
      ],
    },
    'cp-event': {
      content: `Evento de Constant Party — ${clanName}.`,
      username: 'KAOS Atlas · CP Manager',
      avatarUrl: '',
      embeds: [
        {
          title: 'Sessão Coletiva de Farm / Boss',
          description: 'Ponto de encontro e objetivo da sessão definidos para a CP.',
          color: 0x52c4ff,
          authorName: clanName,
          footerText: 'KAOS Atlas · CP Manager',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [
            { name: 'Região', value: '{{regiao}}', inline: true },
            { name: 'Foco', value: '{{objetivo}}', inline: true },
          ],
        },
      ],
    },
    announcement: {
      content: '',
      username: `Clan ${clanName}`,
      avatarUrl: '',
      embeds: [
        {
          title: `Comunicado Oficial — ${clanName}`,
          description: 'Escreva aqui o comunicado oficial para os membros do Clan.',
          color: 0xd4a957,
          authorName: clanName,
          footerText: 'KAOS Atlas · Central de Comunicação',
          thumbnailUrl: '',
          imageUrl: '',
          fields: [],
        },
      ],
    },
  }
  return templates[templateId]
}

export function getWebhookEntityPickers() {
  return {
    raids: REAL_RAID_BOSSES.slice(0, 60),
    recipes: atlasDatabase.recipes,
    quests: platformBundle.quests.slice(0, 60),
  }
}

export interface WebhookStudioStore {
  schemaVersion: 1
  destinations: WebhookStudioDestination[]
  logs: WebhookStudioDeliveryLog[]
}

export const DEFAULT_WEBHOOK_STUDIO_STORE: WebhookStudioStore = {
  schemaVersion: 1,
  destinations: [],
  logs: [],
}

export function loadWebhookStudioStore(): WebhookStudioStore {
  try {
    const raw = window.localStorage.getItem(WEBHOOK_STUDIO_STORAGE_KEY)
    if (!raw) return DEFAULT_WEBHOOK_STUDIO_STORE
    const parsed = JSON.parse(raw) as Partial<WebhookStudioStore>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.destinations)) return DEFAULT_WEBHOOK_STUDIO_STORE
    // Security policy (KAOS-STD-001 / Section 09): NEVER persist or trust raw webhook URLs in localStorage
    const sanitizedDests = parsed.destinations.map((d) => ({
      ...d,
      maskedUrl: d.maskedUrl || (d.webhookUrl ? maskSecretEndpoint(d.webhookUrl) : 'https://discord.com/api/webhooks/••••'),
      webhookUrl: '',
    }))
    return {
      schemaVersion: 1,
      destinations: sanitizedDests,
      logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 100) : [],
    }
  } catch {
    return DEFAULT_WEBHOOK_STUDIO_STORE
  }
}

export function saveWebhookStudioStore(store: WebhookStudioStore): void {
  try {
    // Security policy (KAOS-STD-001 / Section 09): Strip raw webhook URLs before persisting to localStorage
    const safeStore: WebhookStudioStore = {
      schemaVersion: 1,
      destinations: store.destinations.map((d) => ({
        ...d,
        maskedUrl: d.maskedUrl || (d.webhookUrl ? maskSecretEndpoint(d.webhookUrl) : 'https://discord.com/api/webhooks/••••'),
        webhookUrl: '',
      })),
      logs: store.logs.slice(0, 100),
    }
    window.localStorage.setItem(WEBHOOK_STUDIO_STORAGE_KEY, JSON.stringify(safeStore))
  } catch {
    // ignore storage quota errors
  }
}

export function registerWebhookDestination(
  store: WebhookStudioStore,
  input: {
    clanId: string
    name: string
    channelLabel: string
    language: LocaleCode
    recipientsLabel: string
    webhookUrl: string
  },
): WebhookStudioStore {
  const trimmedUrl = input.webhookUrl.trim()
  const dest: WebhookStudioDestination = {
    id: `wh-${Date.now().toString(36)}`,
    clanId: input.clanId,
    name: input.name.trim(),
    channelLabel: input.channelLabel.trim() || '#avisos',
    language: input.language,
    recipientsLabel: input.recipientsLabel.trim() || 'Membros do Clan',
    maskedUrl: maskSecretEndpoint(trimmedUrl),
    webhookUrl: trimmedUrl,
    createdAt: new Date().toISOString(),
  }
  const next: WebhookStudioStore = {
    ...store,
    destinations: [dest, ...store.destinations],
  }
  saveWebhookStudioStore(next)
  return next
}
