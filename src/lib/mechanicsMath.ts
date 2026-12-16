/**
 * Fórmulas matemáticas verificadas de Lineage II Interlude (C6)
 * Utilizadas pelas calculadoras interativas do módulo Game Mechanics.
 */

export type EnchantItemType = 'weapon-fighter' | 'weapon-mage' | 'armor' | 'fullbody' | 'jewelry'

export interface EnchantCalcResult {
  safeLimit: number
  riskySteps: number
  stepChancePct: number
  cumulativeSuccessPct: number
  expectedAttempts: number
}

export function calcEnchantC6(targetLevel: number, itemType: EnchantItemType, customChancePct?: number): EnchantCalcResult {
  const safeLimit = itemType === 'fullbody' ? 4 : 3
  const defaultChance = itemType === 'weapon-mage' ? 40 : 66
  const stepChancePct = Math.max(1, Math.min(100, customChancePct ?? defaultChance))
  const safeTarget = Math.max(0, Math.min(20, Math.round(targetLevel)))

  if (safeTarget <= safeLimit) {
    return { safeLimit, riskySteps: 0, stepChancePct, cumulativeSuccessPct: 100, expectedAttempts: 1 }
  }

  const riskySteps = safeTarget - safeLimit
  const p = Math.pow(stepChancePct / 100, riskySteps)
  return {
    safeLimit,
    riskySteps,
    stepChancePct,
    cumulativeSuccessPct: Math.round(p * 10000) / 100,
    expectedAttempts: p > 0 ? Math.round((1 / p) * 10) / 10 : Infinity,
  }
}

export type ShotMode = 'none' | 'soulshot' | 'spiritshot' | 'blessed-spiritshot'

export interface CombatShotResult {
  effectivePAtk: number
  effectiveMAtk: number
  physicalDamageMult: number
  magicDamageMult: number
}

export function calcCombatShotsC6(basePAtk: number, baseMAtk: number, shotMode: ShotMode, criticalHit = false): CombatShotResult {
  const safeP = Math.max(0, basePAtk)
  const safeM = Math.max(0, baseMAtk)

  const physShotMult = shotMode === 'soulshot' ? 2 : 1
  const critMult = criticalHit ? 2 : 1
  const mAtkMult = shotMode === 'blessed-spiritshot' ? 4 : shotMode === 'spiritshot' ? 2 : 1
  const magicDamageMult = Math.round(Math.sqrt(mAtkMult) * 1000) / 1000

  return {
    effectivePAtk: Math.round(safeP * physShotMult),
    effectiveMAtk: Math.round(safeM * mAtkMult),
    physicalDamageMult: physShotMult * critMult,
    magicDamageMult,
  }
}

// Tabela oficial L2 Interlude C6 de bônus de EXP por tamanho da party (1 a 9 jogadores)
export const C6_PARTY_EXP_BONUS: Record<number, number> = {
  1: 1.0,
  2: 1.3,
  3: 1.39,
  4: 1.5,
  5: 1.54,
  6: 1.58,
  7: 1.63,
  8: 1.67,
  9: 1.72,
}

export interface PartyExpResult {
  partyBonusPct: number
  levelPenaltyFactor: number
  totalPartyExp: number
  expPerMember: number
}

export function calcPartyExpC6(baseMobExp: number, partySize: number, levelGap: number): PartyExpResult {
  const safeExp = Math.max(0, baseMobExp)
  const members = Math.max(1, Math.min(9, Math.round(partySize)))
  const gap = Math.max(0, Math.round(levelGap))

  const bonusMult = C6_PARTY_EXP_BONUS[members] ?? 1.0
  // Penalidade progressiva C6 quando diferença de nível > 5
  const levelPenaltyFactor = gap <= 5 ? 1 : gap >= 15 ? 0 : Math.round((1 - (gap - 5) * 0.09) * 100) / 100
  const totalPartyExp = Math.round(safeExp * bonusMult * levelPenaltyFactor)
  const expPerMember = Math.round(totalPartyExp / members)

  return {
    partyBonusPct: Math.round((bonusMult - 1) * 100),
    levelPenaltyFactor,
    totalPartyExp,
    expPerMember,
  }
}
