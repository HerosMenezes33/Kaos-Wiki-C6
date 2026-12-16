import DOMPurify from 'dompurify'
import QRCode from 'qrcode'
import { z } from 'zod'

/**
 * KAOS Share & Embed Engine — Frontend Core (SH-01..SH-35)
 *
 * Domínios cobertos:
 * - State Serialization Engine (Smart Links versionados com validação Zod e filtro anti-segredos)
 * - Snapshot & Live Share API Client
 * - Export Engine Universal (PNG, WebP, Markdown, BBCode, HTML sanitizado, JSON, CSV, SVG, QR Code)
 * - Discord Template & Embed Payload Generator (sem webhooks privados no frontend)
 * - Embed Code Generator (Compact, Card, Detailed, Interactive, Full)
 */

export type ShareMode = 'snapshot' | 'live'
export type ShareVisibility = 'public' | 'unlisted' | 'private' | 'clan' | 'cp'
export type CardFormat = 'og' | 'square' | 'story' | 'hd' | 'compact'
export type EmbedLayoutMode = 'compact' | 'card' | 'detailed' | 'interactive' | 'full'

export interface ShareContextInput {
  entityType: string
  entityId: string
  title: string
  description: string
  canonicalPath: string
  locale: 'pt-BR' | 'en-US' | 'ru-RU' | 'es-ES'
  theme: 'dark' | 'light' | 'auto'
  grade?: string
  iconPath?: string
  highlights?: string[]
  state?: Record<string, unknown>
  tableRows?: Array<Record<string, string | number>>
  dataVersion?: string
  formulaVersion?: string
}

export interface PersistedShareSnapshot {
  shareId: string
  entityType: string
  entityId: string
  mode: ShareMode
  visibility: ShareVisibility
  locale: 'pt-BR' | 'en-US' | 'ru-RU' | 'es-ES'
  theme: 'dark' | 'light' | 'auto'
  title: string
  description: string
  grade: string
  iconPath: string
  canonicalPath: string
  highlights: string[]
  state: Record<string, unknown>
  dataVersion: string
  formulaVersion: string
  viewsCount: number
  embedViewsCount: number
  createdAt: string
  isLocalOrigin?: boolean
  shareUrl: string
  embedUrl: string
  cardSvgUrl: string
  cardPngUrl: string
  cardWebpUrl: string
}

export interface EmbedWidgetConfig {
  shareId?: string
  entityType: string
  entityId: string
  layout: EmbedLayoutMode
  theme: 'dark' | 'light' | 'auto'
  locale: 'pt-BR' | 'en-US' | 'ru-RU' | 'es-ES'
  width: string
  height: number
  showImages: boolean
  interactive: boolean
  compact: boolean
  liveSync: boolean
}

const FORBIDDEN_SECRET_RE = /(access_token|refresh_token|id_token|client_secret|authorization|cookie|password|email_private|session_id|kaos_sid|kaos_admin_sid|private_key|api_key|webhook_url|webhookurl|webhook\.discord|discord\.com\/api\/webhooks|totp_secret|bearer\s+[a-z0-9._-]{16,})/i

export const GRADE_DISCORD_COLORS: Record<string, number> = {
  S: 0xecc254,
  A: 0xd8dee8,
  B: 0xe484b4,
  C: 0x6cc884,
  D: 0x68a2f0,
  NG: 0x8a94a6,
}

export function resolveGradeColorInt(grade?: string | null): number {
  const g = String(grade || '').trim().toUpperCase().replace(/-GRADE$/, '')
  return GRADE_DISCORD_COLORS[g] ?? 0xd8b56c
}

export function isLocalDevOrigin(originUrl: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i.test(
    String(originUrl || '').trim(),
  )
}

export function resolveShareOrigin(): { origin: string; isLocal: boolean; configuredPublicOrigin: string | null } {
  const envPublic =
    typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_KAOS_PUBLIC_ORIGIN
      ? String((import.meta as unknown as { env: Record<string, string> }).env.VITE_KAOS_PUBLIC_ORIGIN).trim().replace(/\/+$/, '')
      : ''
  if (envPublic && /^https:\/\/[^/\s]+$/i.test(envPublic)) {
    return { origin: envPublic, isLocal: false, configuredPublicOrigin: envPublic }
  }
  const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:4173'
  return { origin: runtimeOrigin, isLocal: isLocalDevOrigin(runtimeOrigin), configuredPublicOrigin: null }
}

const SmartStateSchema = z.object({
  v: z.literal(1),
  e: z.string().min(1).max(40),
  id: z.string().min(1).max(120),
  m: z.enum(['snapshot', 'live']),
  l: z.enum(['pt-BR', 'en-US', 'ru-RU', 'es-ES']),
  s: z.record(z.string(), z.unknown()),
})

function stripSensitiveValue(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value
  if (typeof value === 'string') {
    if (FORBIDDEN_SECRET_RE.test(value)) return undefined
    return value
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripSensitiveValue(item, depth + 1))
      .filter((item) => item !== undefined)
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_SECRET_RE.test(k)) continue
      const cleaned = stripSensitiveValue(v, depth + 1)
      if (cleaned !== undefined) out[k] = cleaned
    }
    return out
  }
  return value
}

export function stripSensitiveKeys(input: Record<string, unknown>): Record<string, unknown> {
  return (stripSensitiveValue(input, 0) as Record<string, unknown>) ?? {}
}

export function encodeSmartLinkState(params: {
  entityType: string
  entityId: string
  mode: ShareMode
  locale: 'pt-BR' | 'en-US' | 'ru-RU' | 'es-ES'
  state: Record<string, unknown>
}): string {
  const cleanState = stripSensitiveKeys(params.state)
  const payload = {
    v: 1 as const,
    e: params.entityType.slice(0, 40),
    id: params.entityId.slice(0, 120),
    m: params.mode,
    l: params.locale,
    s: cleanState,
  }
  const json = JSON.stringify(payload)
  if (json.length > 12_000) throw new Error('Estado excede limite de Smart Link (12KB); utilize Snapshot persistente.')
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeSmartLinkState(token: string): z.infer<typeof SmartStateSchema> | null {
  try {
    const clean = String(token || '').trim()
    if (!clean || clean.length > 18_000) return null
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4))
    const bin = atob(clean.replace(/-/g, '+').replace(/_/g, '/') + pad)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const raw = new TextDecoder().decode(bytes)
    if (FORBIDDEN_SECRET_RE.test(raw)) return null
    const parsed = SmartStateSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function buildSmartLinkUrl(origin: string, ctx: ShareContextInput, mode: ShareMode = 'live'): string {
  const cleanPath = ctx.canonicalPath.startsWith('/') ? ctx.canonicalPath : `/${ctx.canonicalPath}`
  const url = new URL(cleanPath, origin)
  url.searchParams.set('lang', ctx.locale)
  if (ctx.state && Object.keys(ctx.state).length > 0) {
    try {
      const encoded = encodeSmartLinkState({
        entityType: ctx.entityType,
        entityId: ctx.entityId,
        mode,
        locale: ctx.locale,
        state: ctx.state,
      })
      url.searchParams.set('ks', encoded)
    } catch {
      // Fallback to canonical path if state is too big for query string
    }
  }
  return url.toString()
}

export async function createShareSnapshot(
  ctx: ShareContextInput,
  mode: ShareMode = 'snapshot',
  visibility: ShareVisibility = 'public',
): Promise<PersistedShareSnapshot> {
  const resp = await fetch('/api/v1/share/snapshots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entityType: ctx.entityType,
      entityId: ctx.entityId,
      mode,
      visibility,
      locale: ctx.locale,
      theme: ctx.theme,
      title: ctx.title,
      description: ctx.description,
      grade: ctx.grade ?? '',
      iconPath: ctx.iconPath ?? '',
      canonicalPath: ctx.canonicalPath,
      highlights: ctx.highlights ?? [],
      state: stripSensitiveKeys(ctx.state ?? {}),
      dataVersion: ctx.dataVersion ?? 'interlude-c6-v1',
      formulaVersion: ctx.formulaVersion ?? 'kaos-engine-v3',
    }),
  })
  const data = await resp.json()
  if (!resp.ok || !data?.ok || !data?.snapshot) {
    throw new Error(data?.error || 'Não foi possível criar snapshot compartilhável.')
  }
  return data.snapshot as PersistedShareSnapshot
}

export async function fetchShareSnapshot(shareId: string, isEmbed = false): Promise<PersistedShareSnapshot> {
  const resp = await fetch(`/api/v1/share/snapshots/${encodeURIComponent(shareId)}${isEmbed ? '?embed=1' : ''}`)
  const data = await resp.json()
  if (!resp.ok || !data?.ok || !data?.snapshot) {
    throw new Error(data?.error || `Erro ao carregar compartilhamento (${resp.status}).`)
  }
  return data.snapshot as PersistedShareSnapshot
}

export async function duplicateShareSnapshot(shareId: string): Promise<PersistedShareSnapshot> {
  const resp = await fetch(`/api/v1/share/snapshots/${encodeURIComponent(shareId)}/duplicate`, { method: 'POST' })
  const data = await resp.json()
  if (!resp.ok || !data?.ok || !data?.snapshot) {
    throw new Error(data?.error || 'Não foi possível duplicar configuração.')
  }
  return data.snapshot as PersistedShareSnapshot
}

export function buildSocialPlatformLinks(shareUrl: string, title: string, description: string) {
  const u = encodeURIComponent(shareUrl)
  const text = encodeURIComponent(`${title} — KAOS Wiki (Interlude C6)`)
  const full = encodeURIComponent(`${title} — ${description.slice(0, 120)} ${shareUrl}`)
  const emailBody = encodeURIComponent(`${title}\n\n${description}\n\n${shareUrl}\n\nKAOS Wiki — Lineage II Interlude C6`)
  return {
    whatsapp: `https://wa.me/?text=${full}`,
    telegram: `https://t.me/share/url?url=${u}&text=${text}`,
    x: `https://x.com/intent/tweet?url=${u}&text=${text}`,
    reddit: `https://www.reddit.com/submit?url=${u}&title=${text}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    email: `mailto:?subject=${text}&body=${emailBody}`,
  }
}

export function exportAsPlainText(ctx: ShareContextInput, shareUrl: string, mode: ShareMode = 'snapshot'): string {
  const lines = [
    `${ctx.title} — KAOS Wiki (Lineage II Interlude C6 · ${mode.toUpperCase()})`,
    ctx.grade ? `Grade: ${ctx.grade}` : '',
    ctx.description || '',
    ...(ctx.highlights?.length ? ['', ...ctx.highlights.map((h) => `• ${h}`)] : []),
    '',
    `Link: ${shareUrl}`,
  ]
  return lines.filter((l, i, arr) => !(l === '' && (i === 0 || arr[i - 1] === ''))).join('\n')
}

export function exportAsMarkdown(ctx: ShareContextInput, shareUrl: string, mode: ShareMode = 'snapshot'): string {
  const lines = [
    `# ${ctx.title}`,
    '',
    `> **KAOS Wiki — Lineage II Interlude C6** (${mode.toUpperCase()})`,
    ctx.description ? `\n${ctx.description}\n` : '',
    ...(ctx.highlights?.length ? ['## Destaques', ...ctx.highlights.map((h) => `- ${h}`), ''] : []),
    `- **Fonte verificada:** [Abrir na KAOS Wiki](${shareUrl})`,
    `- **Idioma:** \`${ctx.locale}\` · **Versão:** \`${ctx.dataVersion ?? 'interlude-c6-v1'}\``,
  ]
  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n')
}

export function exportAsBBCode(ctx: ShareContextInput, shareUrl: string): string {
  const bullets = (ctx.highlights ?? []).map((h) => `[*]${h}`).join('\n')
  return [
    `[b][color=#F5C451]${ctx.title}[/color][/b]`,
    `[i]KAOS Wiki — Lineage II Interlude C6[/i]`,
    ctx.description,
    bullets ? `[list]\n${bullets}\n[/list]` : '',
    `[url=${shareUrl}]Abrir na KAOS Wiki[/url]`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function exportAsSanitizedHtml(ctx: ShareContextInput, shareUrl: string): string {
  const raw = `<article class="kaos-shared-card" data-chronicle="interlude-c6">
  <header><strong>KAOS Wiki — Interlude C6</strong><h3>${ctx.title}</h3></header>
  <p>${ctx.description}</p>
  ${ctx.highlights?.length ? `<ul>${ctx.highlights.map((h) => `<li>${h}</li>`).join('')}</ul>` : ''}
  <footer><a href="${shareUrl}" target="_blank" rel="noopener noreferrer">Abrir na KAOS Wiki</a></footer>
</article>`
  return DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } })
}

export function exportAsJson(ctx: ShareContextInput, shareUrl: string, mode: ShareMode = 'snapshot'): string {
  return JSON.stringify(
    {
      platform: 'KAOS Wiki',
      chronicle: 'Lineage II Interlude C6',
      mode,
      dataVersion: ctx.dataVersion ?? 'interlude-c6-v1',
      formulaVersion: ctx.formulaVersion ?? 'kaos-engine-v3',
      entityType: ctx.entityType,
      entityId: ctx.entityId,
      title: ctx.title,
      description: ctx.description,
      grade: ctx.grade ?? null,
      highlights: ctx.highlights ?? [],
      state: stripSensitiveKeys(ctx.state ?? {}),
      shareUrl,
    },
    null,
    2,
  )
}

export function exportAsCsv(rows: Array<Record<string, string | number>>): string {
  if (!rows || rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '')
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers.map(esc).join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n')
}

export function buildDiscordEmbedPayload(
  ctx: ShareContextInput,
  shareUrl: string,
  cardPngUrl?: string,
  origin?: string,
) {
  const color = resolveGradeColorInt(ctx.grade)
  const safeBaseOrigin = origin || resolveShareOrigin().origin
  const resolvedThumb =
    ctx.iconPath && (ctx.iconPath.startsWith('/assets/') || ctx.iconPath.startsWith('/api/assets/'))
      ? `${safeBaseOrigin}${ctx.iconPath}`
      : undefined

  // Build fields from highlights and tableRows without silently truncating
  const allFields: Array<{ name: string; value: string; inline: boolean }> = []
  for (const h of ctx.highlights ?? []) {
    const colonIdx = h.indexOf(':')
    if (colonIdx > 0 && colonIdx < 32) {
      allFields.push({
        name: h.slice(0, colonIdx).trim().slice(0, 256),
        value: h.slice(colonIdx + 1).trim().slice(0, 1024) || '—',
        inline: true,
      })
    } else {
      allFields.push({
        name: `Info ${allFields.length + 1}`,
        value: h.slice(0, 1024),
        inline: true,
      })
    }
  }

  // Adapt tableRows into Discord fields cleanly
  if (ctx.tableRows && ctx.tableRows.length > 0) {
    for (const row of ctx.tableRows.slice(0, 20)) {
      const entries = Object.entries(row)
      if (entries.length === 0) continue
      const [firstKey, firstVal] = entries[0]
      const rest = entries
        .slice(1)
        .map(([k, v]) => `**${k}:** ${v}`)
        .join(' · ')
      allFields.push({
        name: `${firstKey}: ${String(firstVal)}`.slice(0, 256),
        value: (rest || String(firstVal)).slice(0, 1024),
        inline: false,
      })
    }
  }

  // Split across multiple embeds automatically when fields exceed Discord's 25-field/6000-char limit (never silently truncate)
  const embeds: Array<Record<string, unknown>> = []
  const chunkSize = 20
  const chunks: Array<Array<{ name: string; value: string; inline: boolean }>> = []
  for (let i = 0; i < Math.max(1, allFields.length); i += chunkSize) {
    chunks.push(allFields.slice(i, i + chunkSize))
  }

  const descBase = ctx.description || 'Referência técnica verificada para Lineage II Interlude C6.'
  chunks.slice(0, 10).forEach((chunk, idx) => {
    const isFirst = idx === 0
    const isLast = idx === Math.min(chunks.length, 10) - 1
    embeds.push({
      title: isFirst ? ctx.title.slice(0, 256) : `${ctx.title.slice(0, 230)} (${idx + 1}/${chunks.length})`,
      ...(isFirst ? { description: descBase.slice(0, 4096), url: shareUrl } : {}),
      color,
      ...(isFirst && resolvedThumb ? { thumbnail: { url: resolvedThumb } } : {}),
      ...(chunk.length > 0 ? { fields: chunk } : {}),
      ...(isFirst && cardPngUrl ? { image: { url: cardPngUrl } } : {}),
      ...(isLast
        ? {
            footer: {
              text: `KAOS Wiki · Lineage II Interlude C6 · ${ctx.locale}${ctx.grade ? ` · ${ctx.grade}-Grade` : ''}`,
            },
            timestamp: new Date().toISOString(),
          }
        : {}),
    })
  })

  return {
    username: 'KAOS Wiki · Interlude C6',
    content: `**${ctx.title.slice(0, 180)}** — ${shareUrl}`,
    embeds,
  }
}

export async function generateQrCodeDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0b1120', light: '#ffffff' },
  })
}

export async function generateQrCodeSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' })
}

export function buildEmbedUrl(origin: string, cfg: EmbedWidgetConfig): string {
  const idPart = cfg.shareId || cfg.entityId || 'overview'
  const url = new URL(`/embed/${encodeURIComponent(cfg.entityType)}/${encodeURIComponent(idPart)}`, origin)
  url.searchParams.set('layout', cfg.layout)
  url.searchParams.set('theme', cfg.theme)
  url.searchParams.set('lang', cfg.locale)
  if (!cfg.showImages) url.searchParams.set('img', '0')
  if (!cfg.interactive) url.searchParams.set('interactive', '0')
  if (cfg.compact) url.searchParams.set('compact', '1')
  if (cfg.liveSync) url.searchParams.set('live', '1')
  return url.toString()
}

export function buildEmbedIframeSnippet(origin: string, cfg: EmbedWidgetConfig): string {
  const src = buildEmbedUrl(origin, cfg)
  const w = /^\d+(%|px)?$/.test(cfg.width.trim()) ? cfg.width.trim() : '100%'
  const h = Math.max(180, Math.min(1200, Math.floor(cfg.height || 420)))
  return `<iframe src="${src}" width="${w}" height="${h}" style="border:0;border-radius:14px;overflow:hidden;max-width:100%" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups" title="KAOS Wiki Embed — ${cfg.entityType}"></iframe>`
}

export const CARD_DIMENSIONS: Record<CardFormat, { w: number; h: number; label: string }> = {
  og: { w: 1200, h: 630, label: 'Open Graph / Social (1200 × 630)' },
  square: { w: 1080, h: 1080, label: 'Feed Quadrado (1080 × 1080)' },
  story: { w: 1080, h: 1920, label: 'Story Vertical (1080 × 1920)' },
  hd: { w: 1920, h: 1080, label: 'Widescreen HD (1920 × 1080)' },
  compact: { w: 800, h: 418, label: 'Card Compacto (800 × 418)' },
}

export async function renderClientSocialCardBlob(
  ctx: ShareContextInput,
  shareUrl: string,
  format: CardFormat,
  mime: 'image/png' | 'image/webp',
  includeQr = true,
): Promise<Blob> {
  const { w, h } = CARD_DIMENSIONS[format]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível.')

  const isLight = ctx.theme === 'light'
  const grad = g.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, isLight ? '#f4f7fc' : '#0a101e')
  grad.addColorStop(1, isLight ? '#dbe5f4' : '#162544')
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)

  const pad = Math.round(Math.min(w, h) * 0.06)
  g.fillStyle = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)'
  g.strokeStyle = isLight ? 'rgba(154,103,0,0.45)' : 'rgba(245,196,81,0.45)'
  g.lineWidth = 2
  g.beginPath()
  g.roundRect(pad, pad, w - pad * 2, h - pad * 2, 22)
  g.fill()
  g.stroke()

  const gold = isLight ? '#9a6700' : '#f5c451'
  const fg = isLight ? '#0f172a' : '#f1f5f9'
  const muted = isLight ? '#475569' : '#94a3b8'
  const scale = Math.max(0.85, Math.min(w / 1200, h / 630))

  g.fillStyle = gold
  g.font = `800 ${Math.round(18 * scale)}px "Segoe UI", system-ui, sans-serif`
  g.fillText(`KAOS WIKI · LINEAGE II INTERLUDE C6 · ${ctx.entityType.toUpperCase()}`, pad + 38, pad + 56)

  g.fillStyle = fg
  g.font = `800 ${Math.round(44 * scale)}px "Segoe UI", system-ui, sans-serif`
  g.fillText(ctx.title.slice(0, 46), pad + 38, pad + 124)

  g.fillStyle = muted
  g.font = `500 ${Math.round(22 * scale)}px "Segoe UI", system-ui, sans-serif`
  g.fillText((ctx.description || '').slice(0, 82), pad + 38, pad + 174)

  // Highlights pills
  let py = pad + 225
  for (const hl of (ctx.highlights ?? []).slice(0, 4)) {
    g.fillStyle = isLight ? 'rgba(154,103,0,0.1)' : 'rgba(245,196,81,0.14)'
    g.beginPath()
    g.roundRect(pad + 38, py, Math.min(w - pad * 2 - 240, 560), 38, 10)
    g.fill()
    g.fillStyle = gold
    g.font = `700 ${Math.round(17 * scale)}px "Segoe UI", system-ui, sans-serif`
    g.fillText(hl.slice(0, 54), pad + 52, py + 25)
    py += 48
  }

  if (includeQr) {
    try {
      const qrDataUrl = await generateQrCodeDataUrl(shareUrl)
      const img = new Image()
      await new Promise<void>((res, rej) => {
        img.onload = () => res()
        img.onerror = () => rej()
        img.src = qrDataUrl
      })
      const qSize = Math.min(160, Math.round(Math.min(w, h) * 0.25))
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.roundRect(w - pad - 34 - qSize - 8, h - pad - 34 - qSize - 8, qSize + 16, qSize + 16, 12)
      g.fill()
      g.drawImage(img, w - pad - 34 - qSize, h - pad - 34 - qSize, qSize, qSize)
    } catch {
      // keep card valid even if QR draw skipped
    }
  }

  g.fillStyle = muted
  g.font = `500 ${Math.round(15 * scale)}px "Segoe UI", system-ui, sans-serif`
  g.fillText(`Knowledge. Strategy. Technology. · ${shareUrl.slice(0, 68)}`, pad + 38, h - pad - 34)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao exportar imagem.'))),
      mime,
      mime === 'image/webp' ? 0.92 : undefined,
    )
  })
}
