import { computeSetPDefTotal, getArmorSetBySlug } from '../services/setsData'
import { calcCombatShotsC6, type ShotMode } from './mechanicsMath'

/**
 * Character Simulator & Equipment Planner — Interlude C6 (Seção 54)
 * - Utiliza EXCLUSIVAMENTE fórmulas verificadas para Lineage II Interlude C6.
 * - NUNCA assume que valores customizados de LU4/MasterWork sejam Interlude C6.
 * - Exibe premissas, limites e progresso real (nunca 100% se enchant pretendido estiver pendente).
 */

export interface SimulatorBuildInput {
  label: string
  className: string
  level: number
  armorSetSlug: string
  currentEnchantAvg: number
  desiredEnchantAvg: number
  obtainedPiecesCount: number
  baseWeaponPAtk: number
  baseWeaponMAtk: number
  shotMode: ShotMode
  buffMightLv3: boolean // +15% P.Atk (C6 retail)
  buffEmpowerLv3: boolean // +75% M.Atk (C6 retail)
  buffShieldLv3: boolean // +15% P.Def (C6 retail)
  buffFocusLv3: boolean // +30% Critical Rate (C6 retail)
  buffHasteLv2: boolean // +33% Atk.Spd (C6 retail)
  buffAcumenLv3: boolean // +30% Cast.Spd (C6 retail)
  targetPDef: number
  targetMDef: number
  isCritical: boolean
}

export interface SimulatorResult {
  effectivePAtk: number
  effectiveMAtk: number
  armorBasePDef: number | null
  effectivePDef: number | null
  atkSpdMultiplier: number
  castSpdMultiplier: number
  critRateMultiplier: number
  estimatedPhysicalHit: number
  estimatedMagicHit: number
  equipmentProgressPct: number
  enchantPendingGap: number
  activeSetBonuses: string[]
  premises: string[]
  limitations: string[]
}

export const DEFAULT_SIM_BUILD_A: SimulatorBuildInput = {
  label: 'Build Atual (B-Grade +3)',
  className: 'Hawkeye',
  level: 60,
  armorSetSlug: 'light-doom-set',
  currentEnchantAvg: 3,
  desiredEnchantAvg: 6,
  obtainedPiecesCount: 4,
  baseWeaponPAtk: 420,
  baseWeaponMAtk: 140,
  shotMode: 'soulshot',
  buffMightLv3: true,
  buffEmpowerLv3: false,
  buffShieldLv3: true,
  buffFocusLv3: true,
  buffHasteLv2: true,
  buffAcumenLv3: false,
  targetPDef: 550,
  targetMDef: 420,
  isCritical: false,
}

export const DEFAULT_SIM_BUILD_B: SimulatorBuildInput = {
  label: 'Build Alvo (S-Grade Draconic +6)',
  className: 'Hawkeye',
  level: 76,
  armorSetSlug: 'draconic-leather-light-armor-set',
  currentEnchantAvg: 6,
  desiredEnchantAvg: 6,
  obtainedPiecesCount: 4,
  baseWeaponPAtk: 680,
  baseWeaponMAtk: 220,
  shotMode: 'soulshot',
  buffMightLv3: true,
  buffEmpowerLv3: false,
  buffShieldLv3: true,
  buffFocusLv3: true,
  buffHasteLv2: true,
  buffAcumenLv3: false,
  targetPDef: 550,
  targetMDef: 420,
  isCritical: false,
}

export function simulateCharacterC6(input: SimulatorBuildInput): SimulatorResult {
  const set = getArmorSetBySlug(input.armorSetSlug)
  const rawSetPDef = set ? computeSetPDefTotal(set, false) : 0
  const armorBasePDef = rawSetPDef > 0 ? rawSetPDef : null

  const mightMult = input.buffMightLv3 ? 1.15 : 1
  const empowerMult = input.buffEmpowerLv3 ? 1.75 : 1
  const shieldMult = input.buffShieldLv3 ? 1.15 : 1
  const atkSpdMultiplier = input.buffHasteLv2 ? 1.33 : 1
  const castSpdMultiplier = input.buffAcumenLv3 ? 1.3 : 1
  const critRateMultiplier = input.buffFocusLv3 ? 1.3 : 1

  const pAtkBuffed = Math.round(input.baseWeaponPAtk * mightMult)
  const mAtkBuffed = Math.round(input.baseWeaponMAtk * empowerMult)
  const combat = calcCombatShotsC6(pAtkBuffed, mAtkBuffed, input.shotMode, input.isCritical)

  const safeTargetPDef = Math.max(1, input.targetPDef)
  const safeTargetMDef = Math.max(1, input.targetMDef)

  // Fórmula clássica simplificada L2J/L2OFF Interlude C6 para dano físico normal: 70 * P.Atk / P.Def
  const estimatedPhysicalHit = Math.round((70 * combat.effectivePAtk) / safeTargetPDef)
  // Fórmula clássica simplificada Interlude C6 para nuke mágico (base power 100): 91 * sqrt(M.Atk) * 100 / M.Def
  const estimatedMagicHit = Math.round((91 * Math.sqrt(Math.max(1, combat.effectiveMAtk)) * 100) / safeTargetMDef)

  const effectivePDef = armorBasePDef !== null ? Math.round((armorBasePDef + input.currentEnchantAvg * 4) * shieldMult) : null

  // Regra Seção 54: progresso de equipamento NUNCA é 100% se o enchant pretendido ainda estiver pendente!
  const totalPieces = Math.max(1, set?.pieces.length ?? 4)
  const pieceRatio = Math.min(1, Math.max(0, input.obtainedPiecesCount) / totalPieces)
  const enchantPendingGap = Math.max(0, input.desiredEnchantAvg - input.currentEnchantAvg)
  const enchantRatio = input.desiredEnchantAvg > 0 ? Math.min(1, Math.max(0, input.currentEnchantAvg) / input.desiredEnchantAvg) : 1
  const rawPct = Math.round((pieceRatio * 0.75 + enchantRatio * 0.25) * 100)
  const equipmentProgressPct = enchantPendingGap > 0 ? Math.min(99, rawPct) : rawPct

  const premises = [
    'Fórmula física C6: Dano ≈ (70 × P.Atk efetivo) / P.Def do alvo (Soulshot = 2×, Crítico base = 2×).',
    'Fórmula mágica C6 (skill power ref. 100): Dano ≈ 91 × √(M.Atk efetivo) × 100 / M.Def (Blessed Spiritshot = 4× M.Atk).',
    'Buffs retail C6: Might Lv.3 (+15% P.Atk), Empower Lv.3 (+75% M.Atk), Shield Lv.3 (+15% P.Def), Haste Lv.2 (+33%), Acumen Lv.3 (+30%), Focus Lv.3 (+30%).',
  ]

  const limitations: string[] = [
    'Não inclui variação aleatória de arma (±5%–10%), atributos elementais, passivas de SA específicas ou diferenças de nível PvP/PvE.',
  ]
  if (armorBasePDef === null) {
    limitations.push(`O set "${set?.nameEn ?? input.armorSetSlug}" não possui P.Def numérico na tabela PMfun — P.Def exibido como "—" (sem invenção).`)
  }

  return {
    effectivePAtk: combat.effectivePAtk,
    effectiveMAtk: combat.effectiveMAtk,
    armorBasePDef,
    effectivePDef,
    atkSpdMultiplier,
    castSpdMultiplier,
    critRateMultiplier,
    estimatedPhysicalHit,
    estimatedMagicHit,
    equipmentProgressPct,
    enchantPendingGap,
    activeSetBonuses: set?.setBonuses ?? [],
    premises,
    limitations,
  }
}
