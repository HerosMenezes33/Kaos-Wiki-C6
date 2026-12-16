import { compareArmorSets, computeSetPDefTotal, getArmorSetBySlug } from '../services/setsData'
import type { MonsterSummary } from '../services/platformData'
import type { Recipe } from '../types'
import type { QuestRecord } from '../types/platform'
import type { ArmorSetPiece, ArmorSetRecord } from '../types/sets'
import type { CharacterProfile, CpMember } from './companionStorage'

export interface SetProgressAnalysis {
  currentSet: ArmorSetRecord | null
  desiredSet: ArmorSetRecord | null
  obtainedPieces: ArmorSetPiece[]
  missingPieces: ArmorSetPiece[]
  completionPct: number
  pDefCurrent: number
  pDefDesired: number
  pDefDelta: number
  gainedBonuses: string[]
  lostBonuses: string[]
}

export function analyzeEquipmentProgress(
  currentSetSlug: string,
  desiredSetSlug: string,
  obtainedPieceIds: number[],
): SetProgressAnalysis {
  const currentSet = getArmorSetBySlug(currentSetSlug) ?? null
  const desiredSet = getArmorSetBySlug(desiredSetSlug) ?? null
  const obtainedSet = new Set(obtainedPieceIds)

  if (!desiredSet) {
    return {
      currentSet,
      desiredSet: null,
      obtainedPieces: [],
      missingPieces: [],
      completionPct: 0,
      pDefCurrent: currentSet ? computeSetPDefTotal(currentSet) : 0,
      pDefDesired: 0,
      pDefDelta: 0,
      gainedBonuses: [],
      lostBonuses: [],
    }
  }

  const currentIds = new Set((currentSet?.pieces ?? []).map((p) => p.itemId).filter((id): id is number => id !== null))
  const obtainedPieces = desiredSet.pieces.filter(
    (piece) => piece.itemId !== null && (obtainedSet.has(piece.itemId) || currentIds.has(piece.itemId)),
  )
  const missingPieces = desiredSet.pieces.filter((piece) => !obtainedPieces.includes(piece))
  const completionPct = desiredSet.pieces.length ? Math.round((obtainedPieces.length / desiredSet.pieces.length) * 100) : 0

  const pDefCurrent = currentSet ? computeSetPDefTotal(currentSet) : 0
  const pDefDesired = computeSetPDefTotal(desiredSet)
  const diff = currentSet ? compareArmorSets(currentSet, desiredSet) : null

  return {
    currentSet,
    desiredSet,
    obtainedPieces,
    missingPieces,
    completionPct,
    pDefCurrent,
    pDefDesired,
    pDefDelta: pDefDesired - pDefCurrent,
    gainedBonuses: diff ? diff.onlyRightBonuses : desiredSet.setBonuses,
    lostBonuses: diff ? diff.onlyLeftBonuses : [],
  }
}

export interface CpCollaborationOpportunity {
  id: string
  category: 'recipe-comum' | 'quest-compartilhada' | 'excedente-voluntario' | 'farm-coletivo'
  title: string
  membersInvolved: string[]
  reason: string
  route?: string
  priorityScore: number
}

export interface CpCompositionSummary {
  totalMembers: number
  minLevel: number
  maxLevel: number
  levelSpread: number
  archetypeCounts: Record<string, number>
  missingCoreRoles: string[]
}

export function analyzeCpCollaboration(
  members: CpMember[],
  recipes: Recipe[],
  monsters: MonsterSummary[],
  quests: QuestRecord[],
): { composition: CpCompositionSummary; opportunities: CpCollaborationOpportunity[] } {
  const levels = members.map((m) => m.level).filter((n) => Number.isFinite(n))
  const minLevel = levels.length ? Math.min(...levels) : 0
  const maxLevel = levels.length ? Math.max(...levels) : 0

  const archetypeCounts: Record<string, number> = {}
  for (const m of members) {
    archetypeCounts[m.archetype] = (archetypeCounts[m.archetype] ?? 0) + 1
  }

  const missingCoreRoles: string[] = []
  if (!archetypeCounts.Healer) missingCoreRoles.push('Healer (Bishop / Elven Elder / Shillien Elder)')
  if (!archetypeCounts.Buffer) missingCoreRoles.push('Buffer (Prophet / Warcryer / Overlord / BD / SWS)')
  if (!archetypeCounts.Tank && members.length >= 4) missingCoreRoles.push('Tank (opcional para RB/Catacombs)')

  const recipeByKey = new Map(recipes.map((r) => [r.key, r]))
  const questBySlug = new Map(quests.map((q) => [q.slug, q]))
  const opportunities: CpCollaborationOpportunity[] = []

  // 1. Recipes pendentes em comum
  const recipeDemand = new Map<string, string[]>()
  for (const m of members) {
    for (const rKey of m.pendingRecipeKeys) {
      if (!recipeDemand.has(rKey)) recipeDemand.set(rKey, [])
      recipeDemand.get(rKey)!.push(m.characterName)
    }
  }
  for (const [rKey, names] of recipeDemand.entries()) {
    if (names.length < 2) continue
    const recipe = recipeByKey.get(rKey)
    if (!recipe) continue
    opportunities.push({
      id: `common-recipe:${rKey}`,
      category: 'recipe-comum',
      title: `Farm conjunto de ${recipe.name} (${recipe.method})`,
      membersInvolved: names,
      reason: `${names.length} integrantes (${names.join(', ')}) precisam de ${recipe.name} (Grade ${recipe.grade}) via ${recipe.method}${recipe.monster ? ` em ${recipe.monster}` : ''}.`,
      route: `/recipes/${recipe.key}`,
      priorityScore: 90 + names.length * 10,
    })
  }

  // 2. Quests compartilhadas
  const questDemand = new Map<string, string[]>()
  for (const m of members) {
    for (const qSlug of m.pendingQuestSlugs) {
      if (!questDemand.has(qSlug)) questDemand.set(qSlug, [])
      questDemand.get(qSlug)!.push(m.characterName)
    }
  }
  for (const [qSlug, names] of questDemand.entries()) {
    if (names.length < 2) continue
    const quest = questBySlug.get(qSlug)
    opportunities.push({
      id: `shared-quest:${qSlug}`,
      category: 'quest-compartilhada',
      title: `Quest em grupo: ${quest?.nameEn ?? qSlug}`,
      membersInvolved: names,
      reason: `${names.join(' e ')} possuem a mesma quest pendente${quest?.startingLocation ? ` iniciando em ${quest.startingLocation}` : ''}, reduzindo tempo de deslocamento e disputa de spot.`,
      route: `/quests/${qSlug}`,
      priorityScore: 85 + names.length * 10,
    })
  }

  // 3. Cruzamento de excedentes voluntários com necessidades da CP
  for (const donor of members) {
    for (const surplus of donor.voluntarySurplus) {
      const lowerSurplus = surplus.trim().toLowerCase()
      if (!lowerSurplus) continue
      const beneficiaries = members.filter(
        (other) =>
          other.id !== donor.id &&
          other.pendingRecipeKeys.some((rk) => {
            const r = recipeByKey.get(rk)
            return r && (r.key.toLowerCase() === lowerSurplus || r.name.toLowerCase() === lowerSurplus)
          }),
      )
      if (beneficiaries.length > 0) {
        opportunities.push({
          id: `surplus:${donor.id}:${lowerSurplus}`,
          category: 'excedente-voluntario',
          title: `Excedente voluntário de ${surplus} (${donor.characterName})`,
          membersInvolved: [donor.characterName, ...beneficiaries.map((b) => b.characterName)],
          reason: `${donor.characterName} marcou "${surplus}" como disponível voluntariamente e ${beneficiaries.map((b) => b.characterName).join(', ')} precisam desse recurso.`,
          priorityScore: 95,
        })
      }
    }
  }

  // 4. Monstros de farm coletivo dentro da faixa de nível da CP
  if (levels.length > 0) {
    const avgLevel = Math.round(levels.reduce((s, n) => s + n, 0) / levels.length)
    const relevantMonsters = monsters
      .filter((mob) => Math.abs(mob.profile.level - avgLevel) <= 10 && mob.recipes.length > 0)
      .slice(0, 4)

    for (const mob of relevantMonsters) {
      opportunities.push({
        id: `farm-mob:${mob.id}`,
        category: 'farm-coletivo',
        title: `Spot compatível: ${mob.profile.name} (Lv. ${mob.profile.level})`,
        membersInvolved: members.map((m) => m.characterName),
        reason: `Monstro dentro da faixa média da CP (Lv. ${avgLevel}), fornecendo ${mob.recipes.map((r) => `${r.name} (${r.method})`).join(', ')}.`,
        route: `/monsters/${mob.slug}`,
        priorityScore: 70 + mob.recipes.length * 5,
      })
    }
  }

  opportunities.sort((a, b) => b.priorityScore - a.priorityScore)

  return {
    composition: {
      totalMembers: members.length,
      minLevel,
      maxLevel,
      levelSpread: maxLevel - minLevel,
      archetypeCounts,
      missingCoreRoles,
    },
    opportunities,
  }
}

export interface SessionTaskRecommendation {
  id: string
  slotMinutes: number
  category: 'Solo Farm' | 'Quest' | 'CP Sinergia' | 'Craft / Equipamento'
  title: string
  why: string
  route: string
}

export function buildSessionPlan(
  character: CharacterProfile,
  cpMembers: CpMember[],
  collectedRecipes: Record<string, boolean>,
  durationMinutes: number,
  recipes: Recipe[],
  monsters: MonsterSummary[],
  quests: QuestRecord[],
): SessionTaskRecommendation[] {
  const tasks: SessionTaskRecommendation[] = []
  let remaining = Math.max(30, durationMinutes)

  // 1. Se houver sinergia direta na CP e sessão >= 60min, prioriza atividade coletiva
  const cpAnalysis = analyzeCpCollaboration(cpMembers, recipes, monsters, quests)
  if (remaining >= 60 && cpAnalysis.opportunities.length > 0) {
    const topCp = cpAnalysis.opportunities[0]
    tasks.push({
      id: `session-cp-${topCp.id}`,
      slotMinutes: Math.min(45, Math.floor(remaining * 0.45)),
      category: 'CP Sinergia',
      title: topCp.title,
      why: topCp.reason,
      route: topCp.route ?? '/companion/cp',
    })
    remaining -= tasks[tasks.length - 1].slotMinutes
  }

  // 2. Progresso no Set Desejado
  const equipProgress = analyzeEquipmentProgress(
    character.equipment.currentSetSlug,
    character.equipment.desiredSetSlug,
    character.equipment.obtainedPieceIds,
  )
  if (equipProgress.desiredSet && equipProgress.missingPieces.length > 0 && remaining >= 15) {
    const nextPiece = equipProgress.missingPieces[0]
    const slice = Math.min(30, remaining)
    tasks.push({
      id: `session-set-${equipProgress.desiredSet.slug}`,
      slotMinutes: slice,
      category: 'Craft / Equipamento',
      title: `Avançar peça faltante: ${nextPiece.name} (${equipProgress.desiredSet.grade})`,
      why: `Faltam ${equipProgress.missingPieces.length} peça(s) para fechar ${equipProgress.desiredSet.nameEn} (+${equipProgress.pDefDelta} P.Def total).`,
      route: `/sets/${equipProgress.desiredSet.slug}`,
    })
    remaining -= slice
  }

  // 3. Monstro compatível com nível do personagem para recipe ainda pendente
  const levelMatchMonster = monsters.find(
    (mob) =>
      Math.abs(mob.profile.level - character.level) <= 8 &&
      mob.recipes.some((r) => !collectedRecipes[r.key]),
  )
  if (levelMatchMonster && remaining >= 15) {
    const pendingRecipe = levelMatchMonster.recipes.find((r) => !collectedRecipes[r.key])!
    const slice = Math.min(remaining, 45)
    tasks.push({
      id: `session-farm-${levelMatchMonster.id}`,
      slotMinutes: slice,
      category: 'Solo Farm',
      title: `Farmar ${pendingRecipe.name} em ${levelMatchMonster.profile.name} (Lv. ${levelMatchMonster.profile.level})`,
      why: `Compatível com seu nível atual (Lv. ${character.level}) e cobre recipe pendente via ${pendingRecipe.method}.`,
      route: `/recipes/${pendingRecipe.key}`,
    })
    remaining -= slice
  }

  // 4. Quest pendente do personagem ou compatível com o nível
  const pendingQuest =
    quests.find((q) => character.pendingQuestSlugs.includes(q.slug)) ??
    quests.find((q) => q.minLevel !== null && Math.abs(q.minLevel - character.level) <= 6)

  if (pendingQuest && remaining >= 15) {
    tasks.push({
      id: `session-quest-${pendingQuest.slug}`,
      slotMinutes: remaining,
      category: 'Quest',
      title: `Avançar quest ${pendingQuest.nameEn}`,
      why: `Quest ${pendingQuest.category}${pendingQuest.minLevel ? ` (Lv. ${pendingQuest.minLevel}+)` : ''} alinhada ao seu planejamento.`,
      route: `/quests/${pendingQuest.slug}`,
    })
  }

  return tasks
}
