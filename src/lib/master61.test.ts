import { beforeEach, describe, expect, it } from 'vitest'
import {
  canAccessAdmin,
  canAccessClan,
  canManageCp,
  canManageOfficialComms,
  loadAuthSession,
  SESSION_STORAGE_KEY,
  VISITOR_SESSION,
  type AuthSession,
} from './authRbac'
import { DEFAULT_SIM_BUILD_A, DEFAULT_SIM_BUILD_B, simulateCharacterC6 } from './characterSimulatorEngine'
import { calculateWorkshopGraph, DEFAULT_WORKSHOP_SCENARIO } from './craftWorkshopEngine'
import { DEFAULT_EDITORIAL_STATE, isCampaignVisibleNow } from './editorialStore'
import { getTranslationCoverageReport, SUPPORTED_LOCALES, translateKey } from './i18n'

describe('Master 6.1 — Internacionalização (4 Idiomas: pt-BR, en-US, ru-RU, es-ES)', () => {
  it('mantém 100% de paridade de chaves UI nos 4 idiomas incluindo cirílico e selo Patrocinado', () => {
    expect(SUPPORTED_LOCALES.map((l) => l.code)).toEqual(['pt-BR', 'en-US', 'ru-RU', 'es-ES'])
    const coverage = getTranslationCoverageReport()
    for (const row of coverage) {
      expect(row.uiCoveragePct).toBe(100)
      expect(row.missingKeys).toEqual([])
    }
    expect(translateKey('ru-RU', 'portal.sponsoredBadge')).toBe('Спонсор')
    expect(translateKey('en-US', 'portal.sponsoredBadge')).toBe('Sponsored')
    expect(translateKey('es-ES', 'portal.sponsoredBadge')).toBe('Patrocinado')
    expect(translateKey('ru-RU', 'workshop.title')).toContain('Мастерская крафта')
  })
})

describe('Master 6.1 — RBAC, Isolamento Multitenant e Proteção contra Adulteração localStorage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('rejeita adulteração de privilégios via localStorage (sempre retorna visitante)', () => {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ authenticated: true, role: 'admin', userId: 'attacker', clanId: 'clan-kaos-pilot' }),
    )
    const loaded = loadAuthSession()
    expect(loaded).toEqual(VISITOR_SESSION)
    expect(canAccessAdmin(loaded)).toBe(false)
  })

  it('isola clans adversários e restringe Communication Center exclusivamente ao Líder de Clan', () => {
    const kaosLeader: AuthSession = {
      authenticated: true,
      isLocalPreviewSession: true,
      userId: 'u-leader',
      displayName: 'KaosLeader',
      role: 'clan-leader',
      provider: 'google-oidc',
      serverId: 'srv-pilot-interlude',
      clanId: 'clan-kaos-pilot',
      cpId: null,
    }
    const cpLeader: AuthSession = {
      authenticated: true,
      isLocalPreviewSession: true,
      userId: 'u-cp',
      displayName: 'CPLead',
      role: 'cp-leader',
      provider: 'discord-oauth2',
      serverId: 'srv-pilot-interlude',
      clanId: 'clan-kaos-pilot',
      cpId: 'cp-kaos-alpha',
    }

    // Isolamento entre clans adversários
    expect(canAccessClan(kaosLeader, 'clan-kaos-pilot')).toBe(true)
    expect(canAccessClan(kaosLeader, 'clan-rival-isolated')).toBe(false)
    expect(canAccessClan(cpLeader, 'clan-rival-isolated')).toBe(false)

    // Exclusividade da comunicação oficial do clan
    expect(canManageOfficialComms(kaosLeader, 'clan-kaos-pilot')).toBe(true)
    expect(canManageOfficialComms(kaosLeader, 'clan-rival-isolated')).toBe(false)
    expect(canManageOfficialComms(cpLeader, 'clan-kaos-pilot')).toBe(false)

    // CP Líder gerencia somente sua própria CP
    expect(canManageCp(cpLeader, 'clan-kaos-pilot', 'cp-kaos-alpha')).toBe(true)
    expect(canManageCp(cpLeader, 'clan-kaos-pilot', 'cp-kaos-beta')).toBe(false)
  })
})

describe('Master 6.1 — Craft Workshop Grafo & Preço Desconhecido nunca é 0', () => {
  it('gera grafo multirreceitas e marca lucro como desconhecido quando falta preço de qualquer material', () => {
    // Fixture sintética isolada exclusivamente no teste (produção inicia vazia)
    const testScenario = {
      ...DEFAULT_WORKSHOP_SCENARIO,
      entries: [
        { recipeKey: 'maestro-mold', quantity: 2, successRatePct: 100, craftFeePerAttempt: 5000, expectedSalePricePerUnit: 250000 },
        { recipeKey: 'cokes', quantity: 10, successRatePct: 100, craftFeePerAttempt: 500, expectedSalePricePerUnit: 1800 },
      ],
      warehouseStock: { 'Animal Bone': 120, Stem: 60, Charcoal: 40, Coal: 50, Varnish: 20 },
      unitPrices: {
        'Animal Bone': 220,
        Stem: 180,
        Charcoal: 350,
        Coal: 350,
        Varnish: 400,
        'Mithril Ore': 1200,
        'Silver Nugget': 900,
        Asofe: 4500,
        'Mold Glue': 6500,
        'Stone Of Purity': null,
      },
    }
    const res = calculateWorkshopGraph(testScenario)
    expect(res.nodes.length).toBeGreaterThan(5)
    expect(res.edges.length).toBeGreaterThan(5)
    expect(res.economics.isCostComplete).toBe(false)
    expect(res.economics.unknownPriceMaterials).toContain('Stone Of Purity')
    expect(res.economics.financialProfit).toBeNull()
    expect(res.economics.economicProfit).toBeNull()

    // Quando todos os preços são informados, calcula lucro financeiro e econômico
    const complete = calculateWorkshopGraph({
      ...testScenario,
      unitPrices: { ...testScenario.unitPrices, 'Stone Of Purity': 3500 },
    })
    expect(complete.economics.isCostComplete).toBe(true)
    expect(complete.economics.financialProfit).not.toBeNull()
    expect(complete.economics.economicProfit).not.toBeNull()
    expect(complete.economics.financialProfit!).toBeGreaterThan(complete.economics.economicProfit!)
  })
})

describe('Master 6.1 — Character Simulator C6 & Editorial/Patrocinados', () => {
  it('nunca reporta progresso 100% quando enchant pretendido está pendente e não inventa P.Def ausente', () => {
    const simA = simulateCharacterC6(DEFAULT_SIM_BUILD_A)
    expect(simA.enchantPendingGap).toBe(3)
    expect(simA.equipmentProgressPct).toBeLessThan(100)
    expect(simA.armorBasePDef).toBe(356) // Doom Light agora possui P.Def real aCis C6 reconciliada (356)

    const simB = simulateCharacterC6(DEFAULT_SIM_BUILD_B)
    expect(simB.enchantPendingGap).toBe(0)
    expect(simB.equipmentProgressPct).toBe(100)
    expect(simB.armorBasePDef).toBeGreaterThan(0) // Draconic S-Grade tem P.Def verificado
    expect(simB.estimatedPhysicalHit).toBeGreaterThan(simA.estimatedPhysicalHit)
  })

  it('mantém zero campanhas mock em produção e respeita status pausado e expiração de datas', () => {
    expect(DEFAULT_EDITORIAL_STATE.sponsored).toEqual([])
    const testCamp = {
      id: 'test-camp-1',
      serverName: 'Test Server',
      advertiser: 'Test',
      chronicle: 'Interlude C6' as const,
      rates: '1x',
      website: 'https://example.com',
      discordUrl: '',
      status: 'paused' as const,
      startDateIso: '2026-12-01T00:00:00.000Z',
      endDateIso: '2027-03-01T00:00:00.000Z',
      priority: 1,
      placement: 'portal-home' as const,
      impressions: 0,
      clicks: 0,
      description: { 'pt-BR': 'a', 'en-US': 'a', 'ru-RU': 'a', 'es-ES': 'a' },
      ctaLabel: { 'pt-BR': 'a', 'en-US': 'a', 'ru-RU': 'a', 'es-ES': 'a' },
    }
    expect(isCampaignVisibleNow(testCamp)).toBe(false)
    expect(isCampaignVisibleNow({ ...testCamp, status: 'active' }, Date.parse('2026-12-20T00:00:00Z'))).toBe(true)
    expect(isCampaignVisibleNow({ ...testCamp, status: 'active' }, Date.parse('2028-01-01T00:00:00Z'))).toBe(false)
  })
})
