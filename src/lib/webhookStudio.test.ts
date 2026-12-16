import { describe, expect, it } from 'vitest'
import {
  buildDiscordWirePayload,
  buildDraftFromRealEntity,
  createEmptyDraft,
  DEFAULT_WEBHOOK_STUDIO_STORE,
  DISCORD_LIMITS,
  getWebhookEntityPickers,
  parseDiscohookJson,
  registerWebhookDestination,
  validateDiscordWebhookPayload,
} from './webhookStudio'

describe('KAOS Webhook Studio — Validação Discord, Discohook JSON e Entidades Reais C6', () => {
  it('valida limites oficiais do Discord e retorna erros exatos por campo', () => {
    const empty = createEmptyDraft()
    empty.embeds[0].footerText = ''
    const emptyRes = validateDiscordWebhookPayload(empty)
    expect(emptyRes.valid).toBe(false)
    expect(emptyRes.errors.payload).toBeTruthy()

    const invalid = createEmptyDraft()
    invalid.content = 'x'.repeat(DISCORD_LIMITS.CONTENT_MAX + 1)
    invalid.embeds[0].title = 't'.repeat(DISCORD_LIMITS.EMBED_TITLE_MAX + 1)
    invalid.embeds[0].description = 'd'.repeat(DISCORD_LIMITS.EMBED_DESCRIPTION_MAX + 1)
    invalid.embeds[0].footerText = 'f'.repeat(1200)
    invalid.embeds[0].fields = [{ name: '', value: 'v'.repeat(DISCORD_LIMITS.FIELD_VALUE_MAX + 1) }]
    invalid.embeds[0].thumbnailUrl = 'http://insecure.example.com/a.png'

    const res = validateDiscordWebhookPayload(invalid)
    expect(res.valid).toBe(false)
    expect(res.errors.content).toContain('2000')
    expect(res.errors['embeds.0.title']).toContain('256')
    expect(res.errors['embeds.0.description']).toContain('4096')
    expect(res.errors['embeds.0.fields.0.name']).toBeTruthy()
    expect(res.errors['embeds.0.fields.0.value']).toContain('1024')
    expect(res.errors['embeds.0.thumbnailUrl']).toContain('HTTPS')
    expect(res.errors['embeds.total']).toContain('6000')
  })

  it('importa JSON compatível com Discohook nos formatos direto e wrapper messages[].data', () => {
    const direct = parseDiscohookJson(
      JSON.stringify({
        content: 'Raid Barakiel hoje',
        username: 'KAOS Bot',
        embeds: [{ title: 'Barakiel', description: 'Valley of Saints', color: 0x38bdf8, fields: [{ name: 'Lv', value: '70', inline: true }] }],
      }),
    )
    expect(direct.ok).toBe(true)
    if (direct.ok) {
      expect(direct.draft.content).toBe('Raid Barakiel hoje')
      expect(direct.draft.embeds[0].title).toBe('Barakiel')
      expect(direct.draft.embeds[0].fields[0].value).toBe('70')
    }

    const wrapped = parseDiscohookJson(
      JSON.stringify({
        messages: [
          {
            data: {
              content: 'Importado do Discohook',
              embeds: [{ title: 'Craft S-Grade', description: 'Draconic Bow', footer: { text: 'KAOS' } }],
            },
          },
        ],
      }),
    )
    expect(wrapped.ok).toBe(true)
    if (wrapped.ok) {
      expect(wrapped.draft.content).toBe('Importado do Discohook')
      expect(wrapped.draft.embeds[0].footerText).toBe('KAOS')
    }

    const broken = parseDiscohookJson('{ invalido')
    expect(broken.ok).toBe(false)
  })

  it('preenche prévia com entidades reais C6 (Raid Boss, Recipe e Quest) e mascara segredo do destino', () => {
    const pickers = getWebhookEntityPickers()
    expect(pickers.raids.length).toBeGreaterThan(20)
    expect(pickers.recipes.length).toBe(43)

    const raidDraft = buildDraftFromRealEntity('raid', String(pickers.raids[0].id), 'KAOS')
    expect(raidDraft).not.toBeNull()
    expect(validateDiscordWebhookPayload(raidDraft!).valid).toBe(true)
    const wire = buildDiscordWirePayload(raidDraft!)
    expect(wire.embeds?.[0]).toBeTruthy()

    const recipeDraft = buildDraftFromRealEntity('recipe', 'cokes', 'KAOS')
    expect(recipeDraft?.embeds[0].title).toContain('Cokes')

    const next = registerWebhookDestination(DEFAULT_WEBHOOK_STUDIO_STORE, {
      clanId: 'clan-test',
      name: 'Canal Raids',
      channelLabel: '#raids',
      language: 'pt-BR',
      recipientsLabel: 'Membros',
      webhookUrl: 'https://discord.com/api/webhooks/123456789/super-secret-token-value',
    })
    expect(next.destinations[0].maskedUrl).not.toContain('super-secret-token-value')
  })
})
