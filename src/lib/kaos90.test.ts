import { describe, expect, it } from 'vitest'
import questsReconciledJson from '../data/quests-reconciled.json'
import { platformBundle } from '../services/platformData'
import {
  buildClassTransferGraph,
  classifyItemRolePt,
  formatOperateTypePt,
  type ApiClassRow,
  type ReconciledQuestsBundle,
} from './kaosApiClient'

const reconciledQuests = questsReconciledJson as unknown as ReconciledQuestsBundle

it('mantém Barakiel exclusivamente na parte 3 e exige subclass ativa no Noblesse C6', () => {
  const ids = [241, 242, 246, 247]
  const noblesse = ids.map((id) => reconciledQuests.quests.find((q) => q.gameQuestId === id)!)
  expect(noblesse.map((q) => q.minLevel)).toEqual([50, 60, 65, 75])
  expect(noblesse.filter((q) => q.monsters.some((monster) => monster.id === 25325)).map((q) => q.gameQuestId)).toEqual([246])
  for (const quest of noblesse) expect(quest.requirements.join(' ')).toContain('subclass ativa')
})

describe('KAOS Atlas 9.0 — Classificação Correta de Skills C6, Distinção Soulshot B & Grafo de Classes (id=0)', () => {
  it('classifica corretamente skills que antes apareciam como passivas (Acumen, Aggression, Anchor, Angelic Icon, Accuracy, Anti Magic, Aqua Splash)', () => {
    const byName = (name: string) => platformBundle.skills.find((s) => s.name === name)

    expect(byName('Acumen')?.skillType).toBe('Ativa')
    expect(byName('Aggression')?.skillType).toBe('Ativa')
    expect(byName('Anchor')?.skillType).toBe('Ativa')
    expect(byName('Angelic Icon')?.skillType).toBe('Ativa')
    expect(byName('Aqua Splash')?.skillType).toBe('Ativa')
    expect(byName('Accuracy')?.skillType).toBe('Toggle')
    expect(byName('Anti Magic')?.skillType).toBe('Passiva')

    expect(formatOperateTypePt('OP_ACTIVE')).toBe('Ativa')
    expect(formatOperateTypePt('OP_TOGGLE')).toBe('Toggle')
    expect(formatOperateTypePt('OP_PASSIVE')).toBe('Passiva')
  })

  it('distingue Soulshot B consumível, item receita e pacotes sem fundir IDs distintos', () => {
    expect(classifyItemRolePt({ name: 'Soulshot: B-grade', type: 'etcitem', grade: 'B' })).toBe('Consumível (Shot)')
    expect(classifyItemRolePt({ name: 'Recipe: Soulshot: B-Grade', type: 'etcitem', grade: 'NONE' })).toBe('Item Receita')
    expect(classifyItemRolePt({ name: 'Compressed Package of Soulshots: B-grade', type: 'etcitem', grade: 'NONE' })).toBe('Pacote')
  })

  it('preserva ligação id=0 (Human Fighter) → parent_class_id=0 (Warrior) no grafo de transferências de classes', () => {
    const sampleClasses: ApiClassRow[] = [
      { id: 0, slug: 'human-fighter', name: 'Human Fighter', race: 'Human', type: 'Fighter', profession_level: 0, parent_class_id: null, skills_count: 52 },
      { id: 1, slug: 'warrior', name: 'Warrior', race: 'Human', type: 'Fighter', profession_level: 1, parent_class_id: 0, skills_count: 104 },
      { id: 2, slug: 'gladiator', name: 'Gladiator', race: 'Human', type: 'Fighter', profession_level: 2, parent_class_id: 1, skills_count: 469 },
    ]
    const graph = buildClassTransferGraph(sampleClasses)
    expect(graph.roots.map((r) => r.id)).toEqual([0])
    expect(graph.childrenByParentId.get(0)?.map((c) => c.name)).toEqual(['Warrior'])
    expect(graph.childrenByParentId.get(1)?.map((c) => c.name)).toEqual(['Gladiator'])
  })

  it('reconcilia 341 quests oficiais Interlude C6 (arquivando #127 Kamael) com recompensas 100% verificadas, tutoriais estruturados e #350 como referência', () => {
    expect(reconciledQuests.quests.length).toBe(341)
    expect(reconciledQuests.summary.tripleConfirmed).toBe(328)
    expect(reconciledQuests.summary.l2ServeraAndClientOnly).toBe(13)

    // #127 Kamael (CT1 pós-Interlude) removida do catálogo ativo C6 e arquivada em archivedIncompatible
    expect(reconciledQuests.quests.find((q) => q.gameQuestId === 127)).toBeUndefined()
    const archived = (reconciledQuests as unknown as { archivedIncompatible?: Array<{ gameQuestId: number }> }).archivedIncompatible ?? []
    expect(archived.some((q) => q.gameQuestId === 127)).toBe(true)

    // Nenhuma quest usa roteiro genérico e 100% possuem recompensas estruturadas + etapas com guia iniciante
    for (const q of reconciledQuests.quests) {
      expect(q.steps.length).toBeGreaterThanOrEqual(1)
      expect(q.steps.some((s) => s.title === 'Iniciar a quest' || s.title === 'Cumprir os objetivos no diário')).toBe(false)
      expect(q.rewards.length, `Quest #${q.gameQuestId} sem recompensas`).toBeGreaterThanOrEqual(1)
      expect(q.rewardsVerified, `Quest #${q.gameQuestId} rewardsVerified=false`).toBe(true)
      expect(q.steps[0]?.howToReachPt).toBeTruthy()
      expect(q.steps[0]?.whatToDoPt).toBeTruthy()
      expect(q.steps[0]?.nextActionPt).toBeTruthy()
    }

    // Validação exata de Letters of Love #1 -> Necklace of Knowledge ×1 (Seção 08)
    const q1 = reconciledQuests.quests.find((q) => q.gameQuestId === 1)
    expect(q1?.nameEn).toBe('Letters of Love')
    expect(q1?.minLevel).toBe(2)
    expect(q1?.steps.length).toBe(4)
    expect(q1?.rewards[0]?.gameItemId).toBe(906)
    expect(q1?.rewards[0]?.name).toBe('Necklace of Knowledge')
    expect(q1?.rewards[0]?.quantity).toBe(1)
    expect(q1?.rewards[0]?.icon).toBe('accessary_necklace_of_knowledge_i00.png')

    // Referência #350 Enhance Your Weapon
    const q350 = reconciledQuests.quests.find((q) => q.gameQuestId === 350)
    expect(q350?.nameEn).toBe('Enhance Your Weapon')
    expect(q350?.guideStatus).toBe('verified-playable')
    expect(q350?.steps.length).toBe(4)
    expect(q350?.startingNpcs.map((n) => n.id)).toEqual(expect.arrayContaining([30115, 30194, 30856]))
    expect(q350?.rewards.map((r) => r.gameItemId)).toEqual(expect.arrayContaining([4629, 4640, 4651]))

    // Todos os 13 IDs ausentes no aCis presentes e reconciliados com etapas reais
    for (const id of [25, 120, 334, 335, 336, 343, 386, 501, 503, 504, 505, 635, 655]) {
      const found = reconciledQuests.quests.find((q) => q.gameQuestId === id)
      expect(found, `Quest #${id} ausente`).toBeDefined()
      expect(found!.steps.length).toBeGreaterThanOrEqual(1)
      expect(found!.reconciliationStatus).toBe('l2-servera-and-client')
    }

    // Isolamento Barakiel em #246 + instruções distintas por arquétipo + zero cirílico nas classes de skills
    const q241 = reconciledQuests.quests.find((q) => q.gameQuestId === 241)
    const q242 = reconciledQuests.quests.find((q) => q.gameQuestId === 242)
    const q246 = reconciledQuests.quests.find((q) => q.gameQuestId === 246)
    const q247 = reconciledQuests.quests.find((q) => q.gameQuestId === 247)
    expect(q241?.monsters.some((m) => m.id === 25325)).toBe(false)
    expect(q242?.monsters.some((m) => m.id === 25325)).toBe(false)
    expect(q246?.monsters.some((m) => m.id === 25325)).toBe(true)
    expect(q247?.monsters.some((m) => m.id === 25325)).toBe(false)

    const q401 = reconciledQuests.quests.find((q) => q.gameQuestId === 401)
    const q628 = reconciledQuests.quests.find((q) => q.gameQuestId === 628)
    expect(q1?.steps[0]?.actionKind).toBe('deliver')
    expect(q401?.family).toBe('class')
    expect(q628?.repeatable).toBe(true)

    const hasCyrillicSkillClass = platformBundle.skills.some((s) =>
      s.classNames.some((c) => /[\u0400-\u04FF]/.test(c)),
    )
    expect(hasCyrillicSkillClass).toBe(false)
  })
})
