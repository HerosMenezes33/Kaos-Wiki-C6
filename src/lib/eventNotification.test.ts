import { beforeEach, describe, expect, it } from 'vitest'
import { emitConfirmedEvent, loadEventStore } from './eventEngine'
import {
  calculateBackoffDelayMs,
  canDeliverToChannel,
  DEFAULT_CHANNELS,
  isWithinQuietHours,
  loadNotificationStore,
  markAllNotificationsRead,
  processEventIntoNotifications,
  saveNotificationStore,
} from './notificationEngine'

describe('KAOS Event Engine & Central de Notificações Multicanal', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('persiste evento confirmado, cria trilha de auditoria e entrega na central interna sem duplicar (idempotência)', () => {
    const evt = emitConfirmedEvent({
      type: 'material_obtained',
      characterName: 'KaosCrafter',
      entityType: 'material',
      entityId: 'coal',
      title: '+10 Coal obtidos',
      changeSummary: 'Saldo atualizado para 70.',
      route: '/companion/craft',
      privacy: 'private',
    })

    const eventStore = loadEventStore()
    expect(eventStore.events.length).toBe(1)
    expect(eventStore.auditTrail.length).toBe(1)

    const first = processEventIntoNotifications(evt, 14)
    expect(first.inbox.length).toBe(1)
    expect(first.inbox[0].read).toBe(false)

    // Reprocessar o mesmo evento não deve duplicar (idempotencyKey)
    const second = processEventIntoNotifications(evt, 14)
    expect(second.inbox.length).toBe(1)

    const allRead = markAllNotificationsRead()
    expect(allRead.inbox.every((n) => n.read)).toBe(true)
  })

  it('bloqueia estritamente envio de evento privado para canais coletivos da CP (Firewall de Privacidade)', () => {
    const discordCp = DEFAULT_CHANNELS.find((c) => c.id === 'ch-discord-cp')!
    saveNotificationStore({
      schemaVersion: 1,
      channels: DEFAULT_CHANNELS.map((c) =>
        c.id === 'ch-discord-cp'
          ? { ...c, enabled: true, endpointOrTarget: 'https://discord.com/api/webhooks/test/placeholder', subscribedEvents: ['material_obtained', 'raid_boss_updated'] }
          : c,
      ),
      inbox: [],
      queue: [],
    })

    const privateEvt = emitConfirmedEvent({
      type: 'material_obtained',
      entityType: 'material',
      entityId: 'cokes',
      title: 'Estoque privado atualizado',
      changeSummary: 'Dado pessoal',
      route: '/companion/craft',
      privacy: 'private',
    })

    expect(canDeliverToChannel(privateEvt, discordCp)).toBe(false)
    const after = processEventIntoNotifications(privateEvt, 14)
    const blocked = after.queue.find((q) => q.channelId === 'ch-discord-cp')
    expect(blocked?.status).toBe('blocked-privacy')
  })

  it('respeita horário silencioso e calcula backoff exponencial', () => {
    expect(isWithinQuietHours(23, 23, 8)).toBe(true)
    expect(isWithinQuietHours(3, 23, 8)).toBe(true)
    expect(isWithinQuietHours(14, 23, 8)).toBe(false)
    expect(calculateBackoffDelayMs(1)).toBe(2000)
    expect(calculateBackoffDelayMs(2)).toBe(4000)
    expect(calculateBackoffDelayMs(3)).toBe(8000)
  })
})
