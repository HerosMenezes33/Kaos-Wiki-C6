import { describe, expect, it } from 'vitest'
import { analyzeCpCollaboration, analyzeEquipmentProgress, buildSessionPlan } from './collaborationEngine'
import { DEFAULT_COMPANION_STATE, PRIVATE_COMPANION_STORAGE_KEY } from './companionStorage'
import { buildDiscordAuthorizeUrl, getDiscordOAuthConfig } from './discordAuth'
import { buildRoute, parseRoute } from './router'
import { allMonsters, atlasDatabase, platformBundle } from '../services/platformData'

describe('Router — Master Plan 3.0 & preservação /side', () => {
  it('resolve o Portal oficial, a Wiki, /side e preserva aliases legados', () => {
    expect(parseRoute('/portal')).toEqual({ module: 'portal', pathname: '/portal' })
    expect(parseRoute('/portal-2')).toEqual({ module: 'portal', pathname: '/portal-2' })
    expect(parseRoute('/wiki')).toEqual({ module: 'wiki', slug: undefined, pathname: '/wiki' })
    expect(parseRoute('/side')).toEqual({ module: 'recipes', slug: undefined, pathname: '/side' })
    expect(parseRoute('/')).toEqual({ module: 'portal', pathname: '/' })
    expect(parseRoute('/recipes/cokes')).toEqual({ module: 'recipes', slug: 'cokes', pathname: '/recipes/cokes' })
    expect(parseRoute('/sets/heavy-blue-wolf-set')).toEqual({
      module: 'sets',
      slug: 'heavy-blue-wolf-set',
      pathname: '/sets/heavy-blue-wolf-set',
    })
    expect(parseRoute('/companion/cp')).toEqual({ module: 'companion', slug: 'cp', pathname: '/companion/cp' })
    expect(parseRoute('/raids')).toEqual({ module: 'raids', slug: undefined, pathname: '/raids' })
    expect(parseRoute('/graph')).toEqual({ module: 'graph', slug: undefined, pathname: '/graph' })
    expect(parseRoute('/professions')).toEqual({ module: 'skills', slug: undefined, pathname: '/professions' })
    expect(buildRoute('recipes')).toBe('/side')
    expect(buildRoute('portal')).toBe('/')
    expect(buildRoute('wiki')).toBe('/wiki')
  })
})

describe('Discord OAuth2 — honestidade sem credenciais hardcoded', () => {
  it('reporta não configurado quando VITE_DISCORD_CLIENT_ID está ausente e gera URL válida quando configurado', () => {
    const unconfigured = getDiscordOAuthConfig({ VITE_DISCORD_CLIENT_ID: '' })
    expect(unconfigured.isConfigured).toBe(false)
    expect(buildDiscordAuthorizeUrl('state-1', { VITE_DISCORD_CLIENT_ID: '' })).toBeNull()

    const url = buildDiscordAuthorizeUrl('state-xyz', {
      VITE_DISCORD_CLIENT_ID: '123456789012345678',
      VITE_DISCORD_REDIRECT_URI: 'https://kaos-atlas.local/companion/auth-callback',
    })
    expect(url).toContain('https://discord.com/oauth2/authorize?')
    expect(url).toContain('client_id=123456789012345678')
    expect(url).toContain('scope=identify')
    expect(url).toContain('state=state-xyz')
  })
})

describe('Smart Companion — Motor determinístico de Equipamentos, CP e Sessão', () => {
  it('mantém chave privada isolada da database pública', () => {
    expect(PRIVATE_COMPANION_STORAGE_KEY).toBe('kaos-atlas:private:v1')
  })

  it('calcula progresso de peças faltantes e delta de P.Def entre Set Atual e Desejado', () => {
    const bw = analyzeEquipmentProgress('composite-set', 'heavy-blue-wolf-set', [358, 2416])
    expect(bw.desiredSet?.slug).toBe('heavy-blue-wolf-set')
    expect(bw.obtainedPieces.length).toBe(2)
    expect(bw.missingPieces.length).toBe(3)
    expect(bw.completionPct).toBe(40)
    expect(bw.gainedBonuses.length).toBeGreaterThan(0)

    const sGrade = analyzeEquipmentProgress(
      'draconic-leather-light-armor-set',
      'imperial-crusader-heavy-armor-set',
      [6373, 6374],
    )
    expect(sGrade.pDefDesired).toBeGreaterThan(sGrade.pDefCurrent)
    expect(sGrade.pDefDelta).toBeGreaterThan(0)
  })

  it('cruza necessidades da CP (recipes comuns, quests compartilhadas, excedentes voluntários)', () => {
    // Fixture isolada exclusiva para teste unitário (Seção 95 — produção inicia vazia)
    expect(DEFAULT_COMPANION_STATE.cpMembers).toEqual([])
    const testMembers = [
      {
        id: 'tm-1',
        discordTag: 't1',
        characterName: 'Tester1',
        className: 'Warsmith',
        archetype: 'Melee' as const,
        level: 58,
        availability: '20:00',
        desiredSetSlug: 'heavy-blue-wolf-set',
        pendingRecipeKeys: ['cokes', 'steel'],
        pendingQuestSlugs: ['fate-s-whisper'],
        voluntarySurplus: ['Animal Bone'],
      },
      {
        id: 'tm-2',
        discordTag: 't2',
        characterName: 'Tester2',
        className: 'Bishop',
        archetype: 'Healer' as const,
        level: 59,
        availability: '20:00',
        desiredSetSlug: 'avadon-robe-set',
        pendingRecipeKeys: ['cokes'],
        pendingQuestSlugs: ['fate-s-whisper'],
        voluntarySurplus: ['Cokes', 'Coal'],
      },
    ]
    const result = analyzeCpCollaboration(
      testMembers,
      atlasDatabase.recipes,
      allMonsters,
      platformBundle.quests,
    )
    expect(result.composition.totalMembers).toBe(2)
    expect(result.opportunities.some((o) => o.category === 'recipe-comum')).toBe(true)
    expect(result.opportunities.some((o) => o.category === 'quest-compartilhada')).toBe(true)
    expect(result.opportunities.some((o) => o.category === 'excedente-voluntario')).toBe(true)
  })

  it('gera plano determinístico no Session Planner dentro do tempo escolhido', () => {
    const testChar = {
      id: 'tc-1',
      name: 'Tester1',
      roleType: 'main' as const,
      className: 'Warsmith',
      level: 58,
      subclass: '',
      noblesse: false,
      availability: '20:00',
      equipment: { currentSetSlug: 'composite-set', currentEnchant: 3, desiredSetSlug: 'heavy-blue-wolf-set', desiredEnchant: 4, obtainedPieceIds: [], currentWeapon: '', desiredWeapon: '' },
      pendingRecipeKeys: ['cokes', 'steel'],
      pendingQuestSlugs: ['fate-s-whisper'],
      voluntarySurplus: [],
    }
    const plan = buildSessionPlan(
      testChar,
      [],
      {},
      120,
      atlasDatabase.recipes,
      allMonsters,
      platformBundle.quests,
    )
    expect(plan.length).toBeGreaterThanOrEqual(2)
    const totalMinutes = plan.reduce((s, t) => s + t.slotMinutes, 0)
    expect(totalMinutes).toBeLessThanOrEqual(120)
  })
})
