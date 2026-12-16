import itemMetaJson from '../data/item-meta-c6.json'

export type CrystalGrade = 'D' | 'C' | 'B' | 'A' | 'S'

export interface CrystalInfo {
  id: number
  grade: CrystalGrade
  name: string
  icon: string
}

export interface ItemRecipeSummaryC6 {
  recipeItemId: number
  recipeName: string
  successRate: number
  craftLevel: number
  iconFile: string
  dropCount: number
  spoilCount: number
  questCount: number
  shopCount: number
  tradeCount: number
}

export interface ItemCrystallizationC6 {
  grade: CrystalGrade
  count: number
  crystalItemId: number
  crystalName: string
  crystalIcon: string
}

interface RawMetaEntry {
  cc?: number
  g?: CrystalGrade
  r?: Array<{
    rid: number
    name: string
    rate: number
    lv: number
    icon: string
    d: number
    sp: number
    q: number
    sh: number
    tr: number
  }>
}

interface RawMetaPayload {
  crystals: Record<CrystalGrade, { id: number; name: string; icon: string }>
  byItemId: Record<string, RawMetaEntry>
}

const metaPayload = itemMetaJson as unknown as RawMetaPayload

export const CRYSTAL_ITEM_BY_GRADE: Record<CrystalGrade, CrystalInfo> = {
  D: { ...metaPayload.crystals.D, grade: 'D' },
  C: { ...metaPayload.crystals.C, grade: 'C' },
  B: { ...metaPayload.crystals.B, grade: 'B' },
  A: { ...metaPayload.crystals.A, grade: 'A' },
  S: { ...metaPayload.crystals.S, grade: 'S' },
}

export function normalizeCrystalGrade(grade?: string | null): CrystalGrade | null {
  const g = String(grade ?? '').trim().toUpperCase()
  if (g === 'D' || g === 'C' || g === 'B' || g === 'A' || g === 'S') return g
  return null
}

export function getCrystalInfoByGrade(grade?: string | null): CrystalInfo | null {
  const g = normalizeCrystalGrade(grade)
  return g ? CRYSTAL_ITEM_BY_GRADE[g] : null
}

/**
 * Returns all Recipes that produce this item, strictly ordered per
 * KAOS Global Item & Recipe Standard: 100% first -> descending rate (70%, 60%, ...) -> ID asc.
 */
export function getItemRecipesC6(itemId?: number | null): ItemRecipeSummaryC6[] {
  if (!itemId || !Number.isFinite(itemId)) return []
  const entry = metaPayload.byItemId[String(itemId)]
  if (!entry?.r || entry.r.length === 0) return []
  return entry.r.map((r) => ({
    recipeItemId: r.rid,
    recipeName: r.name,
    successRate: r.rate,
    craftLevel: r.lv,
    iconFile: r.icon,
    dropCount: r.d || 0,
    spoilCount: r.sp || 0,
    questCount: r.q || 0,
    shopCount: r.sh || 0,
    tradeCount: r.tr || 0,
  }))
}

/**
 * Resolves official Interlude C6 Crystallization yield for any item.
 * Never returns crystallization for NG or non-crystallizable items.
 */
export function getItemCrystallizationC6(
  itemId?: number | null,
  fallbackCount?: number | null,
  fallbackGrade?: string | null,
): ItemCrystallizationC6 | null {
  const entry = itemId && Number.isFinite(itemId) ? metaPayload.byItemId[String(itemId)] : undefined
  const grade = entry?.g ?? normalizeCrystalGrade(fallbackGrade)
  const count = entry?.cc ?? (typeof fallbackCount === 'number' && fallbackCount > 0 ? fallbackCount : 0)
  if (!grade || !count || count <= 0) return null
  const crystal = CRYSTAL_ITEM_BY_GRADE[grade]
  if (!crystal) return null
  return {
    grade,
    count,
    crystalItemId: crystal.id,
    crystalName: crystal.name,
    crystalIcon: crystal.icon,
  }
}

export function formatAdenaEstimate(
  crystalCount: number,
  unitPrice?: number | null,
  locale = 'pt-BR',
): string | null {
  if (!unitPrice || !Number.isFinite(unitPrice) || unitPrice <= 0 || crystalCount <= 0) return null
  return `${Math.round(crystalCount * unitPrice).toLocaleString(locale)} Adena`
}

const RECIPE_PERCENT_COLORS = new Set(['black', 'blue', 'red', 'violet', 'white', 'yellow'])

/**
 * Resolves the approved percentage-embedded recipe PNG (100% green / 60% yellow)
 * stored in public/assets/recipes/recipe_{color}_{100|60}.png.
 */
export function resolveRecipePercentIconUrl(
  iconFile?: string | null,
  successRate?: number | null,
): string | null {
  const rate = Number(successRate)
  if (rate !== 100 && rate !== 60) return null
  const raw = String(iconFile || '').toLowerCase()
  const match = raw.match(/recipe_(black|blue|red|violet|white|yellow)/)
  const color = match && RECIPE_PERCENT_COLORS.has(match[1]) ? match[1] : 'blue'
  return `/assets/recipes/recipe_${color}_${rate}.png`
}

export interface ShotIconPairC6 {
  grade: string
  soulshot: { id: number; name: string; icon: string }
  spiritshot: { id: number; name: string; icon: string }
}

const SHOT_BY_GRADE_C6: Record<string, ShotIconPairC6> = {
  NG: {
    grade: 'NG',
    soulshot: { id: 1835, name: 'Soulshot: No Grade', icon: 'etc_spirit_bullet_white_i00.png' },
    spiritshot: { id: 2509, name: 'Spiritshot: No Grade', icon: 'etc_spell_shot_white_i00.png' },
  },
  D: {
    grade: 'D',
    soulshot: { id: 1463, name: 'Soulshot: D-grade', icon: 'etc_spirit_bullet_blue_i00.png' },
    spiritshot: { id: 3948, name: 'Blessed Spiritshot: D-Grade', icon: 'etc_spell_shot_blue_i01.png' },
  },
  C: {
    grade: 'C',
    soulshot: { id: 1464, name: 'Soulshot: C-grade', icon: 'etc_spirit_bullet_green_i00.png' },
    spiritshot: { id: 3949, name: 'Blessed Spiritshot: C-Grade', icon: 'etc_spell_shot_green_i01.png' },
  },
  B: {
    grade: 'B',
    soulshot: { id: 1465, name: 'Soulshot: B-grade', icon: 'etc_spirit_bullet_red_i00.png' },
    spiritshot: { id: 3950, name: 'Blessed Spiritshot: B-Grade', icon: 'etc_spell_shot_red_i01.png' },
  },
  A: {
    grade: 'A',
    soulshot: { id: 1466, name: 'Soulshot: A-grade', icon: 'etc_spirit_bullet_silver_i00.png' },
    spiritshot: { id: 3951, name: 'Blessed Spiritshot: A-Grade', icon: 'etc_spell_shot_silver_i01.png' },
  },
  S: {
    grade: 'S',
    soulshot: { id: 1467, name: 'Soulshot: S-grade', icon: 'etc_spirit_bullet_gold_i00.png' },
    spiritshot: { id: 3952, name: 'Blessed Spiritshot: S-Grade', icon: 'etc_spell_shot_gold_i01.png' },
  },
}

export function getShotIconsByGrade(grade?: string | null): ShotIconPairC6 {
  const g = String(grade || 'NG').trim().toUpperCase()
  return SHOT_BY_GRADE_C6[g] ?? SHOT_BY_GRADE_C6.NG
}
