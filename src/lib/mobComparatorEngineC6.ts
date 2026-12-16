/**
 * KAOS Mob Comparator Engine — Lineage II Interlude C6
 *
 * Compara de 2 a 4 monstros/bosses lado a lado usando exclusivamente registros canônicos do KAOS Wiki.
 * Calcula métricas normalizadas (XP/HP, SP/HP, eficiência por rate do servidor) sem inventar dados ausentes.
 */

export interface ComparableMobInput {
  id: number
  name: string
  level: number
  hp: number | null
  exp: number | null
  sp: number | null
  pAtk: number | null
  pDef: number | null
  mAtk: number | null
  mDef: number | null
  dropsCount: number
  spoilsCount: number
  location?: string
  kind?: string
}

export interface MobComparisonRates {
  xpRate: number
  spRate: number
}

export interface ComparedMobMetrics extends ComparableMobInput {
  scaledExp: number | null
  scaledSp: number | null
  xpPerHp: number | null
  spPerHp: number | null
  hpEstimateFlag: boolean
}

export interface MobComparisonSummary {
  mobs: ComparedMobMetrics[]
  bestByMetric: {
    highestXpPerHpId: number | null
    highestSpPerHpId: number | null
    highestExpId: number | null
    lowestPDefId: number | null
    mostSpoilsId: number | null
  }
}

export function compareMobsC6(
  mobs: ComparableMobInput[],
  rates: MobComparisonRates = { xpRate: 1, spRate: 1 },
): MobComparisonSummary {
  const xpRate = Number.isFinite(rates.xpRate) ? Math.max(0.1, Math.min(10000, rates.xpRate)) : 1
  const spRate = Number.isFinite(rates.spRate) ? Math.max(0.1, Math.min(10000, rates.spRate)) : 1

  const evaluated: ComparedMobMetrics[] = mobs.slice(0, 4).map((m) => {
    const validHp = m.hp !== null && Number.isFinite(m.hp) && m.hp > 0 ? m.hp : null
    const validExp = m.exp !== null && Number.isFinite(m.exp) && m.exp >= 0 ? m.exp : null
    const validSp = m.sp !== null && Number.isFinite(m.sp) && m.sp >= 0 ? m.sp : null
    const scaledExp = validExp !== null ? Math.round(validExp * xpRate) : null
    const scaledSp = validSp !== null ? Math.round(validSp * spRate) : null
    const xpPerHp = scaledExp !== null && validHp !== null ? Number((scaledExp / validHp).toFixed(3)) : null
    const spPerHp = scaledSp !== null && validHp !== null ? Number((scaledSp / validHp).toFixed(3)) : null
    return {
      ...m,
      scaledExp,
      scaledSp,
      xpPerHp,
      spPerHp,
      hpEstimateFlag: validHp === null,
    }
  })

  const pickMax = (fn: (x: ComparedMobMetrics) => number | null): number | null => {
    let bestId: number | null = null
    let bestVal = -Infinity
    for (const m of evaluated) {
      const v = fn(m)
      if (v !== null && v > bestVal) {
        bestVal = v
        bestId = m.id
      }
    }
    return bestId
  }

  const pickMin = (fn: (x: ComparedMobMetrics) => number | null): number | null => {
    let bestId: number | null = null
    let bestVal = Infinity
    for (const m of evaluated) {
      const v = fn(m)
      if (v !== null && v > 0 && v < bestVal) {
        bestVal = v
        bestId = m.id
      }
    }
    return bestId
  }

  return {
    mobs: evaluated,
    bestByMetric: {
      highestXpPerHpId: pickMax((m) => m.xpPerHp),
      highestSpPerHpId: pickMax((m) => m.spPerHp),
      highestExpId: pickMax((m) => m.scaledExp),
      lowestPDefId: pickMin((m) => m.pDef),
      mostSpoilsId: pickMax((m) => m.spoilsCount),
    },
  }
}
