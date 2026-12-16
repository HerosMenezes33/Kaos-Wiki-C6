import setsJson from '../data/sets.json'
import type { ArmorSetRecord, ArmorSetsBundle } from '../types/sets'

export const armorSetsBundle = setsJson as ArmorSetsBundle

const GRADE_ORDER: Record<ArmorSetRecord['grade'], number> = {
  S: 0,
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  NG: 5,
}

export const allArmorSets: ArmorSetRecord[] = [...armorSetsBundle.sets].sort(
  (a, b) => GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade] || a.armorType.localeCompare(b.armorType) || a.nameEn.localeCompare(b.nameEn),
)

const setBySlug = new Map(allArmorSets.map((s) => [s.slug, s]))
const setById = new Map(allArmorSets.map((s) => [s.id, s]))

export function getArmorSetBySlug(slug?: string): ArmorSetRecord | undefined {
  return slug ? setBySlug.get(slug) : undefined
}

export function getArmorSetById(id?: string): ArmorSetRecord | undefined {
  return id ? setById.get(id) : undefined
}

export function parsePDefValue(raw: string | null | undefined): number {
  const clean = String(raw ?? '').trim()
  if (!/^\d+(?:\.\d+)?$/.test(clean)) return 0
  const num = Number(clean)
  return Number.isFinite(num) ? num : 0
}

export function computeSetPDefTotal(set: ArmorSetRecord, includeShield = false): number {
  return set.pieces
    .filter((p) => includeShield || p.slot !== 'Escudo')
    .reduce((sum, piece) => sum + parsePDefValue(piece.pDef), 0)
}

export interface ArmorSetComparison {
  left: ArmorSetRecord
  right: ArmorSetRecord
  leftPDef: number
  rightPDef: number
  pDefDelta: number
  onlyLeftBonuses: string[]
  onlyRightBonuses: string[]
  sharedBonuses: string[]
}

export function compareArmorSets(left: ArmorSetRecord, right: ArmorSetRecord): ArmorSetComparison {
  const leftPDef = computeSetPDefTotal(left, false)
  const rightPDef = computeSetPDefTotal(right, false)
  const leftSet = new Set(left.setBonuses)
  const rightSet = new Set(right.setBonuses)

  return {
    left,
    right,
    leftPDef,
    rightPDef,
    pDefDelta: rightPDef - leftPDef,
    onlyLeftBonuses: left.setBonuses.filter((b) => !rightSet.has(b)),
    onlyRightBonuses: right.setBonuses.filter((b) => !leftSet.has(b)),
    sharedBonuses: left.setBonuses.filter((b) => rightSet.has(b)),
  }
}
