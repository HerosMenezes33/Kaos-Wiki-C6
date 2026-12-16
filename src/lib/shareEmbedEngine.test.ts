import { describe, expect, it } from 'vitest'
import {
  buildDiscordEmbedPayload,
  buildEmbedIframeSnippet,
  buildSmartLinkUrl,
  buildSocialPlatformLinks,
  decodeSmartLinkState,
  encodeSmartLinkState,
  exportAsBBCode,
  exportAsCsv,
  exportAsJson,
  exportAsMarkdown,
  exportAsPlainText,
  exportAsSanitizedHtml,
  generateQrCodeSvg,
  isLocalDevOrigin,
  resolveGradeColorInt,
  stripSensitiveKeys,
  type ShareContextInput,
} from './shareEmbedEngine'
import {
  detectMassMentionViolation,
  loadWebhookStudioStore,
  registerWebhookDestination,
  DEFAULT_WEBHOOK_STUDIO_STORE,
  stageShareToWebhookStudio,
  consumeShareToWebhookStudio,
  WEBHOOK_STUDIO_STORAGE_KEY,
} from './webhookStudio'

const SAMPLE_CTX: ShareContextInput = {
  entityType: 'build',
  entityId: 'sagittarius-s-grade',
  title: 'Sagittarius S-Grade +6',
  description: 'Draconic Bow Focus + Draconic Leather Set +6 · Interlude C6',
  canonicalPath: '/simulator',
  locale: 'pt-BR',
  theme: 'dark',
  grade: 'S',
  highlights: ['P.Atk 3.420', 'Crit 420', 'Atk.Spd 810'],
  state: { level: 78, weaponId: 'draconic-bow', enchant: 6, access_token: 'SECRET_MUST_STRIP' },
  tableRows: [
    { stat: 'P.Atk', value: 3420 },
    { stat: 'Critical', value: 420 },
  ],
}

describe('KAOS Share & Embed Engine — Core Serialization, Exports, Security & QR', () => {
  it('encodes & decodes Smart Links while stripping forbidden secrets/tokens (SH-03, SH-04, SH-25)', () => {
    const clean = stripSensitiveKeys(SAMPLE_CTX.state!)
    expect('access_token' in clean).toBe(false)
    expect(clean.weaponId).toBe('draconic-bow')

    const token = encodeSmartLinkState({
      entityType: 'build',
      entityId: 'sagittarius-s-grade',
      mode: 'snapshot',
      locale: 'pt-BR',
      state: SAMPLE_CTX.state!,
    })
    const decoded = decodeSmartLinkState(token)
    expect(decoded).not.toBeNull()
    expect(decoded?.s.level).toBe(78)
    expect('access_token' in (decoded?.s ?? {})).toBe(false)

    const smartUrl = buildSmartLinkUrl('https://kaos.wiki', SAMPLE_CTX, 'live')
    expect(smartUrl).toContain('ks=')
    expect(smartUrl).toContain('lang=pt-BR')
  })

  it('generates Markdown, BBCode, sanitized HTML (XSS-proof), JSON, CSV, Discord payload & QR SVG (SH-11..16, SH-21)', async () => {
    const url = 'https://kaos.wiki/s/sh_demo123'
    expect(exportAsMarkdown(SAMPLE_CTX, url)).toContain('# Sagittarius S-Grade +6')
    expect(exportAsBBCode(SAMPLE_CTX, url)).toContain('[url=https://kaos.wiki/s/sh_demo123]')
    expect(exportAsCsv(SAMPLE_CTX.tableRows!)).toBe('stat,value\nP.Atk,3420\nCritical,420')

    const parsedJson = JSON.parse(exportAsJson(SAMPLE_CTX, url))
    expect(parsedJson.chronicle).toBe('Lineage II Interlude C6')
    expect('access_token' in parsedJson.state).toBe(false)

    const xssCtx: ShareContextInput = {
      ...SAMPLE_CTX,
      title: '<script>alert(1)</script>Safe Title',
      description: '<img src=x onerror=alert(2)>Clean Desc',
    }
    const safeHtml = exportAsSanitizedHtml(xssCtx, url)
    expect(safeHtml).not.toContain('<script')
    expect(safeHtml).not.toContain('onerror')
    expect(safeHtml).toContain('Safe Title')

    const discord = buildDiscordEmbedPayload(SAMPLE_CTX, url, 'https://kaos.wiki/api/v1/share/card/sh_demo123.png')
    expect(discord.embeds[0].title).toBe('Sagittarius S-Grade +6')
    expect(discord.embeds[0].color).toBe(resolveGradeColorInt('S'))
    expect((discord.embeds[0].fields as unknown[]).length).toBe(5)

    const socials = buildSocialPlatformLinks(url, SAMPLE_CTX.title, SAMPLE_CTX.description)
    expect(socials.whatsapp).toContain('wa.me')
    expect(socials.telegram).toContain('t.me/share/url')
    expect(socials.linkedin).toContain('linkedin.com/sharing')
    expect(socials.email).toContain('mailto:')
    expect(exportAsPlainText(SAMPLE_CTX, url)).toContain('Sagittarius S-Grade +6')

    const svg = await generateQrCodeSvg(url)
    expect(svg).toContain('<svg')
  })

  it('recursively strips secrets inside arrays/objects, detects localhost origins, and blocks raw webhooks in localStorage', () => {
    const dirty = {
      safe: 'Draconic Bow',
      nestedArr: [
        { ok: 1, access_token: 'LEAK1', email_private: 'x@y.com' },
        'https://discord.com/api/webhooks/123456/secret-token',
        'valid-string',
      ],
      webhookUrl: 'https://discord.com/api/webhooks/999/abc',
    }
    const clean = stripSensitiveKeys(dirty)
    const rawClean = JSON.stringify(clean)
    expect(rawClean).not.toContain('LEAK1')
    expect(rawClean).not.toContain('x@y.com')
    expect(rawClean).not.toContain('discord.com/api/webhooks')
    expect(rawClean).toContain('valid-string')

    expect(isLocalDevOrigin('http://127.0.0.1:4173')).toBe(true)
    expect(isLocalDevOrigin('http://localhost:5173')).toBe(true)
    expect(isLocalDevOrigin('https://kaos.wiki')).toBe(false)

    // Webhook Studio MUST NOT persist raw webhookUrl in localStorage
    const store = registerWebhookDestination(DEFAULT_WEBHOOK_STUDIO_STORE, {
      clanId: 'clan-1',
      name: 'Avisos',
      channelLabel: '#raid',
      language: 'pt-BR',
      recipientsLabel: 'CP',
      webhookUrl: 'https://discord.com/api/webhooks/123456789/SUPER_SECRET_TOKEN',
    })
    expect(store.destinations[0].webhookUrl).toContain('SUPER_SECRET_TOKEN') // in-memory session only
    const persistedRaw = window.localStorage.getItem(WEBHOOK_STUDIO_STORAGE_KEY) || ''
    expect(persistedRaw).not.toContain('SUPER_SECRET_TOKEN')
    const reloaded = loadWebhookStudioStore()
    expect(reloaded.destinations[0].webhookUrl).toBe('')

    // Share -> Webhook Studio handoff bridge + mass-mention protection
    const staged = stageShareToWebhookStudio({
      content: '**Draconic Bow** — https://kaos.wiki/items/7575',
      embeds: [{ title: 'Draconic Bow', description: 'S-Grade Bow', color: resolveGradeColorInt('S') }],
    })
    expect(staged).toBe(true)
    const consumed = consumeShareToWebhookStudio()
    expect(consumed?.embeds[0].title).toBe('Draconic Bow')
    expect(detectMassMentionViolation({ ...consumed!, content: '@everyone wake up' })).toBe(true)
    expect(detectMassMentionViolation(consumed!)).toBe(false)
  })

  it('builds safe sandboxed iframe embed snippets with theme, language and layout flags (SH-17..20, SH-24)', () => {
    const html = buildEmbedIframeSnippet('http://127.0.0.1:4173', {
      shareId: 'sh_demo123',
      entityType: 'build',
      entityId: 'sagittarius-s-grade',
      layout: 'interactive',
      theme: 'dark',
      locale: 'en-US',
      width: '100%',
      height: 460,
      showImages: true,
      interactive: true,
      compact: false,
      liveSync: true,
    })
    expect(html).toContain('/embed/build/sh_demo123')
    expect(html).toContain('layout=interactive')
    expect(html).toContain('lang=en-US')
    expect(html).toContain('sandbox="allow-scripts allow-same-origin allow-popups"')
    expect(html).toContain('referrerpolicy="no-referrer"')
  })
})
