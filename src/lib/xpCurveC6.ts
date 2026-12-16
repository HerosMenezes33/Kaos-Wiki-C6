/**
 * KAOS XP Curve Engine — Lineage II Interlude C6 (VERIFIED Retail Experience Table Lv.1 → 80)
 *
 * Classificação: VERIFIED (aCis / L2OFF Interlude ExperienceTable.java / retail C6 x1).
 * Nenhuma estimativa inventada: todos os 81 marcos (Lv.1..81 cap) correspondem à tabela oficial Interlude C6.
 */

export interface XpLevelRowC6 {
  level: number
  totalXp: number
  xpToNext: number
  pctOfLevel80: number
  gradeMilestone: 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'
  professionMilestone?: string
}

/**
 * Tabela oficial cumulativa de XP — Lineage II Interlude C6 (índice = level - 1; índice 80 = cap de Lv.80->81).
 */
export const INTERLUDE_C6_CUMULATIVE_XP: readonly number[] = [
  0, // 1
  68, // 2
  363, // 3
  1168, // 4
  2884, // 5
  6038, // 6
  11287, // 7
  19423, // 8
  31378, // 9
  48229, // 10
  71201, // 11
  101676, // 12
  141192, // 13
  191452, // 14
  254327, // 15
  331864, // 16
  426284, // 17
  539995, // 18
  675590, // 19
  835854, // 20
  1023775, // 21
  1242536, // 22
  1495531, // 23
  1786365, // 24
  2118860, // 25
  2497059, // 26
  2925229, // 27
  3407873, // 28
  3949727, // 29
  4555766, // 30
  5231213, // 31
  5981539, // 32
  6812472, // 33
  7729999, // 34
  8740372, // 35
  9850111, // 36
  11066012, // 37
  12395149, // 38
  13844879, // 39
  15422851, // 40
  17137002, // 41
  18995573, // 42
  21007103, // 43
  23180442, // 44
  25524751, // 45
  28049509, // 46
  30764519, // 47
  33679907, // 48
  36806133, // 49
  40153995, // 50
  45524865, // 51
  51262204, // 52
  57383682, // 53
  63907585, // 54
  70852742, // 55
  80700339, // 56
  91162131, // 57
  102265326, // 58
  114038008, // 59
  126509030, // 60
  146307211, // 61
  167243291, // 62
  189363788, // 63
  212716741, // 64
  237351413, // 65
  271973532, // 66
  308441375, // 67
  346825235, // 68
  387197529, // 69
  429632402, // 70
  474205751, // 71
  532692055, // 72
  606319094, // 73
  696376867, // 74
  804219972, // 75
  931275828, // 76
  1151275834, // 77
  1511275834, // 78
  2099275834, // 79
  4200000000, // 80
  6300000000, // 81 (cap referência)
] as const

export const LEVEL_80_TOTAL_XP = INTERLUDE_C6_CUMULATIVE_XP[79] // 4,200,000,000

function gradeForLevel(level: number): XpLevelRowC6['gradeMilestone'] {
  if (level >= 76) return 'S'
  if (level >= 61) return 'A'
  if (level >= 52) return 'B'
  if (level >= 40) return 'C'
  if (level >= 20) return 'D'
  return 'NG'
}

function milestoneForLevel(level: number): string | undefined {
  if (level === 20) return '1ª Profissão · D-Grade'
  if (level === 40) return '2ª Profissão · C-Grade'
  if (level === 52) return 'B-Grade'
  if (level === 61) return 'A-Grade'
  if (level === 75) return 'Subclass / Noblesse'
  if (level === 76) return '3ª Profissão · S-Grade'
  if (level === 80) return 'Nível Máximo Interlude C6'
  return undefined
}

export const INTERLUDE_C6_XP_TABLE: XpLevelRowC6[] = Array.from({ length: 80 }, (_, idx) => {
  const level = idx + 1
  const totalXp = INTERLUDE_C6_CUMULATIVE_XP[idx]
  const nextXp = INTERLUDE_C6_CUMULATIVE_XP[idx + 1]
  return {
    level,
    totalXp,
    xpToNext: Math.max(0, nextXp - totalXp),
    pctOfLevel80: Number(((totalXp / LEVEL_80_TOTAL_XP) * 100).toFixed(4)),
    gradeMilestone: gradeForLevel(level),
    professionMilestone: milestoneForLevel(level),
  }
})

export interface XpJourneyInput {
  fromLevel: number
  fromPct: number // 0..99.99
  toLevel: number
  serverXpRate: number // >= 0.1
  xpPerMob: number | null // optional base x1 mob XP
  killsPerMinute: number | null // optional farm speed
}

export interface XpJourneyResult {
  fromLevel: number
  fromPct: number
  toLevel: number
  serverXpRate: number
  currentAbsoluteXp: number
  targetAbsoluteXp: number
  xpRemainingBase: number
  effectiveXpPerMob: number | null
  mobsNeeded: number | null
  estimatedMinutes: number | null
  milestonesCrossed: Array<{ level: number; label: string; grade: XpLevelRowC6['gradeMilestone'] }>
  pctOfLevel80Current: number
  pctOfLevel80Target: number
  classification: 'VERIFIED'
}

export function clampLevelC6(level: number): number {
  if (!Number.isFinite(level)) return 1
  return Math.max(1, Math.min(80, Math.floor(level)))
}

export function calculateXpJourney(input: XpJourneyInput): XpJourneyResult {
  const fromLevel = clampLevelC6(input.fromLevel)
  const toLevel = Math.max(fromLevel, clampLevelC6(input.toLevel))
  const fromPct = Number.isFinite(input.fromPct) ? Math.max(0, Math.min(99.99, input.fromPct)) : 0
  const serverXpRate = Number.isFinite(input.serverXpRate) ? Math.max(0.1, Math.min(10000, input.serverXpRate)) : 1

  const fromRow = INTERLUDE_C6_XP_TABLE[fromLevel - 1]
  const toRow = INTERLUDE_C6_XP_TABLE[toLevel - 1]

  const currentAbsoluteXp =
    fromLevel >= 80
      ? fromRow.totalXp
      : Math.round(fromRow.totalXp + (fromRow.xpToNext * fromPct) / 100)
  const targetAbsoluteXp = toRow.totalXp
  const xpRemainingBase = Math.max(0, targetAbsoluteXp - currentAbsoluteXp)

  const validMobXp = input.xpPerMob !== null && Number.isFinite(input.xpPerMob) && input.xpPerMob > 0
  const effectiveXpPerMob = validMobXp ? Math.round(input.xpPerMob! * serverXpRate) : null
  const mobsNeeded =
    effectiveXpPerMob && effectiveXpPerMob > 0 ? Math.ceil(xpRemainingBase / effectiveXpPerMob) : null

  const validKpm =
    input.killsPerMinute !== null && Number.isFinite(input.killsPerMinute) && input.killsPerMinute > 0
  const estimatedMinutes =
    mobsNeeded !== null && validKpm ? Math.ceil(mobsNeeded / input.killsPerMinute!) : null

  const milestonesCrossed = INTERLUDE_C6_XP_TABLE.filter(
    (r) => r.level > fromLevel && r.level <= toLevel && Boolean(r.professionMilestone),
  ).map((r) => ({
    level: r.level,
    label: r.professionMilestone!,
    grade: r.gradeMilestone,
  }))

  return {
    fromLevel,
    fromPct,
    toLevel,
    serverXpRate,
    currentAbsoluteXp,
    targetAbsoluteXp,
    xpRemainingBase,
    effectiveXpPerMob,
    mobsNeeded,
    estimatedMinutes,
    milestonesCrossed,
    pctOfLevel80Current: Number(((currentAbsoluteXp / LEVEL_80_TOTAL_XP) * 100).toFixed(2)),
    pctOfLevel80Target: Number(((targetAbsoluteXp / LEVEL_80_TOTAL_XP) * 100).toFixed(2)),
    classification: 'VERIFIED',
  }
}
