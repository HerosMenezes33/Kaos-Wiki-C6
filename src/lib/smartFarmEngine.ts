import { allMonsters } from '../services/platformData'
import { calculateCraftPlan, type SmartCraftState } from './smartCraftEngine'

/**
 * Smart Farm Engine — Individual & CP
 * - Cruza materiais faltantes dos projetos Smart Craft + nível do personagem + recipes pendentes + quests.
 * - Identifica monstros que atendem MÚLTIPLOS objetivos simultaneamente.
 * - NUNCA inventa eficiência por hora (exibe apenas chances verificadas da database).
 */

export interface SmartFarmRecommendation {
  monsterId: number
  monsterName: string
  monsterSlug: string
  monsterLevel: number
  monsterImage: string
  mapRoute: string
  monsterRoute: string
  levelDelta: number
  matchedNeeds: Array<{
    materialName: string
    missingQty: number
    method: 'Drop' | 'Spoil'
    verifiedChance: string
    projectName: string
    scope: 'individual' | 'cp-shared'
  }>
  relatedQuests: Array<{ name: string; slug: string }>
  score: number
  explanation: string
}

const cleanItemName = (raw: string) => raw.replace(/\s*\(\d+(?:-\d+)?\)\s*$/, '').trim().toLowerCase()

export function buildSmartFarmRecommendations(
  craftState: SmartCraftState,
  characterLevel: number,
  options: { includeCpShared?: boolean; maxLevelGap?: number } = {},
): SmartFarmRecommendation[] {
  const includeCp = options.includeCpShared ?? true
  const maxGap = options.maxLevelGap ?? 18

  // 1. Coletar materiais faltantes de todos os projetos ativos autorizados
  const activeProjects = craftState.projects.filter(
    (p) => p.status === 'ativo' && (p.scope === 'individual' || includeCp),
  )

  const missingNeeds: Array<{
    materialLower: string
    materialName: string
    missingQty: number
    projectName: string
    scope: 'individual' | 'cp-shared'
  }> = []

  for (const proj of activeProjects) {
    const plan = calculateCraftPlan(proj, craftState)
    for (const mat of plan.materials) {
      if (mat.missing <= 0) continue
      missingNeeds.push({
        materialLower: mat.name.toLowerCase(),
        materialName: mat.name,
        missingQty: mat.missing,
        projectName: proj.targetName,
        scope: proj.scope,
      })
    }
  }

  const recommendations: SmartFarmRecommendation[] = []

  for (const mob of allMonsters) {
    const levelDelta = Math.abs(mob.profile.level - characterLevel)
    const matchedNeeds: SmartFarmRecommendation['matchedNeeds'] = []

    const scanLoot = (entries: Array<{ item: string; chance: string }>, method: 'Drop' | 'Spoil') => {
      for (const entry of entries) {
        const lower = cleanItemName(entry.item)
        for (const need of missingNeeds) {
          if (lower === need.materialLower) {
            if (!matchedNeeds.some((m) => m.materialName === need.materialName && m.method === method && m.projectName === need.projectName)) {
              matchedNeeds.push({
                materialName: need.materialName,
                missingQty: need.missingQty,
                method,
                verifiedChance: entry.chance,
                projectName: need.projectName,
                scope: need.scope,
              })
            }
          }
        }
      }
    }

    scanLoot(mob.profile.spoil, 'Spoil')
    scanLoot(mob.profile.drop, 'Drop')

    if (matchedNeeds.length === 0) continue
    if (levelDelta > maxGap && matchedNeeds.length < 2) continue

    const uniqueMaterials = new Set(matchedNeeds.map((m) => m.materialName)).size
    const cpBonus = matchedNeeds.some((m) => m.scope === 'cp-shared') ? 25 : 0
    const levelFitScore = Math.max(0, 40 - levelDelta * 2)
    const questBonus = mob.quests.length * 10
    const score = uniqueMaterials * 50 + matchedNeeds.length * 15 + levelFitScore + cpBonus + questBonus

    const explanation = `Atende ${uniqueMaterials} material(is) faltante(s) (${[...new Set(matchedNeeds.map((m) => m.materialName))].join(', ')}) para ${[...new Set(matchedNeeds.map((m) => m.projectName))].join(', ')}; nível ${mob.profile.level} (diferença de ${levelDelta} níveis).`

    recommendations.push({
      monsterId: mob.id,
      monsterName: mob.profile.name,
      monsterSlug: mob.slug,
      monsterLevel: mob.profile.level,
      monsterImage: `/assets/monsters/${mob.id}.webp`,
      mapRoute: `/map/${mob.slug}`,
      monsterRoute: `/monsters/${mob.slug}`,
      levelDelta,
      matchedNeeds,
      relatedQuests: mob.quests.slice(0, 3).map((q) => ({ name: q.nameEn, slug: q.slug })),
      score,
      explanation,
    })
  }

  recommendations.sort((a, b) => b.score - a.score || a.levelDelta - b.levelDelta)
  return recommendations
}
