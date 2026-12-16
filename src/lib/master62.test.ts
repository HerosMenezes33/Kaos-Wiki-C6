import { beforeEach, describe, expect, it } from 'vitest'
import { queryCommandPalette } from '../components/CommandPalette'
import { computeInventorySlots } from '../components/native/L2InventoryGrid'
import { VISITOR_SESSION, type AuthSession } from './authRbac'
import { emitConfirmedEvent, loadEventStore } from './eventEngine'
import {
  addEntityToGoals,
  parseDragEntity,
  sendRecipeToWorkshop,
  serializeDragEntity,
  toggleEntityFavorite,
} from './interactionEngine'
import {
  archiveNotification,
  loadNotificationStore,
  maskSecretEndpoint,
  processEventIntoNotifications,
  toggleMuteNotificationCategory,
} from './notificationEngine'
import { DEFAULT_COMPANION_STATE, saveCompanionState } from './companionStorage'
import { DEFAULT_SMART_CRAFT_STATE, type SmartCraftState } from './smartCraftEngine'
import {
  DEFAULT_WORKFLOW_STORE,
  duplicateWorkflowRule,
  saveDestinationSecret,
  testWorkflowRuleDelivery,
  type WorkflowStoreState,
} from './workflowBuilder'

const AUTH_MEMBER: AuthSession = {
  authenticated: true,
  provider: 'discord-oauth2',
  role: 'member',
  userId: 'u-member-1',
  displayName: 'KaosCrafter',
  serverId: 'srv-retail-c6',
  clanId: 'clan-kaos',
  cpId: 'cp-alpha',
  isLocalPreviewSession: true,
}

describe('Master 6.2 — Notificações Inteligentes, Command Center, Interaction Engine, Inventory & Workflows', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('agrupa múltiplos registros de material_obtained em um único resumo sem spam', () => {
    for (let i = 1; i <= 5; i += 1) {
      const evt = emitConfirmedEvent({
        type: 'material_obtained',
        characterName: 'KaosCrafter',
        entityType: 'material',
        entityId: `coal-${i}`,
        title: `+5 Coal (${i})`,
        changeSummary: `Farm #${i}`,
        route: '/farm',
        privacy: 'private',
      })
      processEventIntoNotifications(evt, 14)
    }
    const store = loadNotificationStore()
    const farmItems = store.inbox.filter((n) => n.category === 'farm')
    expect(farmItems.length).toBe(1)
    expect(farmItems[0].groupCount).toBe(5)
    expect(farmItems[0].title).toContain('5 registros')
  })

  it('arquivar notificação pessoal NUNCA apaga o evento da trilha de auditoria', () => {
    const evt = emitConfirmedEvent({
      type: 'goal_completed',
      characterName: 'KaosCrafter',
      entityType: 'goal',
      entityId: 'g-1',
      title: 'Objetivo concluído',
      changeSummary: 'Blue Wolf finalizado',
      route: '/companion/goals',
      privacy: 'private',
    })
    const afterEmit = processEventIntoNotifications(evt, 15)
    const notifId = afterEmit.inbox[0].id
    const afterArchive = archiveNotification(notifId)
    expect(afterArchive.inbox[0].archived).toBe(true)

    const audit = loadEventStore()
    expect(audit.events.some((e) => e.id === evt.id)).toBe(true)
    expect(audit.auditTrail.some((a) => a.eventId === evt.id)).toBe(true)
  })

  it('silenciar categoria impede novas notificações pessoais daquela categoria', () => {
    toggleMuteNotificationCategory('farm')
    const evt = emitConfirmedEvent({
      type: 'material_obtained',
      characterName: 'KaosCrafter',
      entityType: 'material',
      entityId: 'iron-ore',
      title: '+10 Iron Ore',
      changeSummary: 'Registro silenciado',
      route: '/farm',
      privacy: 'private',
    })
    const store = processEventIntoNotifications(evt, 15)
    expect(store.inbox.filter((n) => n.category === 'farm').length).toBe(0)
  })

  it('Command Center (Ctrl+K) aplica permissões RBAC ANTES de recuperar personagens/objetivos privados', () => {
    saveCompanionState({
      ...DEFAULT_COMPANION_STATE,
      activeCharacterId: 'test-char',
      characters: [
        {
          id: 'test-char',
          name: 'PrivateTester',
          roleType: 'main',
          className: 'Warsmith',
          level: 58,
          subclass: '',
          noblesse: false,
          availability: '',
          equipment: { currentSetSlug: '', currentEnchant: 0, desiredSetSlug: '', desiredEnchant: 0, obtainedPieceIds: [], currentWeapon: '', desiredWeapon: '' },
          pendingRecipeKeys: [],
          pendingQuestSlugs: [],
          voluntarySurplus: [],
        },
      ],
    })
    const visitorResults = queryCommandPalette('PrivateTester', VISITOR_SESSION)
    expect(visitorResults.some((r) => r.isPrivate)).toBe(false)

    const memberResults = queryCommandPalette('PrivateTester', AUTH_MEMBER)
    expect(memberResults.some((r) => r.isPrivate && r.title.includes('PrivateTester'))).toBe(true)
  })

  it('Global Interaction Engine persiste favoritos, objetivos, envio ao Craft Canvas e Drag & Drop', () => {
    const entity = {
      id: 'heavy-blue-wolf-set',
      kind: 'set' as const,
      name: 'Heavy Blue Wolf Set',
      route: '/sets/heavy-blue-wolf-set',
      recipeKey: 'cokes',
    }
    const fav1 = toggleEntityFavorite(entity)
    expect(fav1.favorited).toBe(true)
    const fav2 = toggleEntityFavorite(entity)
    expect(fav2.favorited).toBe(false)

    const goal = addEntityToGoals(entity)
    expect(goal.title).toBe('Heavy Blue Wolf Set')

    expect(sendRecipeToWorkshop('steel', 3)).toBe(true)

    const parsed = parseDragEntity(serializeDragEntity(entity))
    expect(parsed?.id).toBe('heavy-blue-wolf-set')
  })

  it('Visual Inventory Grid separa disponível, reservado e faltante sem auto-consumo', () => {
    const testCraft: SmartCraftState = {
      ...DEFAULT_SMART_CRAFT_STATE,
      inventory: { Coal: 60, Charcoal: 45 },
      projects: [
        {
          id: 'p-test',
          recipeKey: 'cokes',
          targetName: 'Cokes',
          grade: 'D',
          quantity: 20,
          yieldPerCraft: 1,
          successRatePct: 100,
          scope: 'individual',
          ownerName: 'TestUser',
          reservedMaterials: { Coal: 30 },
          completedCount: 0,
          attempts: [],
          status: 'ativo',
        },
      ],
    }
    const slots = computeInventorySlots(testCraft)
    const coal = slots.find((s) => s.name === 'Coal')
    expect(coal).toBeDefined()
    expect(coal!.total).toBe(60)
    expect(coal!.reserved).toBe(30)
    expect(coal!.available).toBe(30)
  })

  it('Visual Workflow Builder mascara URL secreta após salvar e distingue aceitação de leitura', async () => {
    const secretUrl = 'https://discord.com/api/webhooks/1234567890/SUPER_SECRET_TOKEN_XYZ'
    expect(maskSecretEndpoint(secretUrl)).not.toContain('SUPER_SECRET_TOKEN')
    expect(maskSecretEndpoint(secretUrl)).toContain('••••')

    const testWfStore: WorkflowStoreState = {
      ...DEFAULT_WORKFLOW_STORE,
      destinations: [
        {
          id: 'dst-test-discord',
          clanId: 'clan-test',
          name: 'Discord Teste',
          platform: 'discord-webhook',
          channelLabel: '#test',
          secretTarget: '',
          maskedPreview: 'Não configurado',
          status: 'requer-configuracao',
          lastTestAt: null,
          lastDeliveryAt: null,
        },
        {
          id: 'dst-test-internal',
          clanId: 'clan-test',
          name: 'Interno',
          platform: 'internal',
          channelLabel: 'Interno',
          secretTarget: 'internal://test',
          maskedPreview: 'Interno',
          status: 'ativo',
          lastTestAt: null,
          lastDeliveryAt: null,
        },
      ],
      rules: [
        {
          id: 'wf-test-1',
          clanId: 'clan-test',
          name: 'Regra Teste',
          enabled: true,
          event: 'craft_completed',
          condition: 'grade_a_or_s',
          templateTitle: 'Teste',
          templateBody: '{{item}}',
          destinationId: 'dst-test-internal',
          updatedAt: '2026-12-13T00:00:00.000Z',
        },
      ],
    }

    const updated = saveDestinationSecret(testWfStore, 'dst-test-discord', secretUrl, '#raids-oficial')
    const dst = updated.destinations.find((d) => d.id === 'dst-test-discord')!
    expect(dst.maskedPreview).toContain('••••')
    expect(dst.maskedPreview).not.toContain('SUPER_SECRET_TOKEN')

    const dup = duplicateWorkflowRule(updated, 'wf-test-1')
    expect(dup.rules.length).toBe(updated.rules.length + 1)
    expect(dup.rules[0].enabled).toBe(false)

    const internalTest = await testWorkflowRuleDelivery(updated, 'wf-test-1')
    expect(internalTest.record.status).toBe('aceito-provedor')
    expect(internalTest.record.resultNote.toLowerCase()).toContain('leitura')
  })
})
