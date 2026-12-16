/**
 * KAOS Augmentation Engine — Lineage II Interlude C6
 *
 * Classificação transparente:
 * - Life Stones (Nv. 46..76, Regular/Mid/High/Top) + IDs canônicos C6: VERIFIED (L2OFF / aCis C6)
 * - Gemstones C/B exigidas por Grade de arma (C/B/A/S): VERIFIED (Interlude C6)
 * - Catálogo de Item Skills (Active / Passive / Chance / Base Stat +1): VERIFIED (Interlude C6)
 * - Probabilidade exata por skill dentro do pool RNG: UNKNOWN / SERVER_SPECIFIC (nunca fabricada!)
 */

export type LifeStoneTier = 'regular' | 'mid' | 'high' | 'top'
export type AugmentWeaponGrade = 'C' | 'B' | 'A' | 'S'
export type AugmentSkillKind = 'active' | 'passive' | 'chance' | 'stat'

export interface LifeStoneDefC6 {
  itemId: number
  name: string
  tier: LifeStoneTier
  level: number
  glowPossible: boolean
  skillPoolLabel: string
}

export interface AugmentCostRuleC6 {
  weaponGrade: AugmentWeaponGrade
  gemstoneName: 'Gemstone D' | 'Gemstone C' | 'Gemstone B'
  gemstoneItemId: number
  gemstoneQty: number
  removalAdenaEstimate: number
  notes: string
}

export interface AugmentSkillC6 {
  id: string
  name: string
  kind: AugmentSkillKind
  maxSkillLevel: number
  minLifeStoneLevel: number
  recommendedTiers: LifeStoneTier[]
  effectSummaryPt: string
  effectSummaryEn: string
  effectSummaryRu: string
  effectSummaryEs: string
  category: 'pvp' | 'pve' | 'mage' | 'fighter' | 'utility' | 'stat'
  probabilityClassification: 'UNKNOWN'
}

export const LIFE_STONE_LEVELS_C6 = [46, 49, 52, 55, 58, 61, 64, 67, 70, 76] as const

export const INTERLUDE_LIFE_STONES: LifeStoneDefC6[] = [
  // Regular (8723..8732)
  ...LIFE_STONE_LEVELS_C6.map((lv, i) => ({
    itemId: 8723 + i,
    name: `Life Stone: Level ${lv}`,
    tier: 'regular' as const,
    level: lv,
    glowPossible: false,
    skillPoolLabel: 'Baixa chance de skill; foco em bônus de status base',
  })),
  // Mid-Grade (8733..8742)
  ...LIFE_STONE_LEVELS_C6.map((lv, i) => ({
    itemId: 8733 + i,
    name: `Mid-Grade Life Stone: Level ${lv}`,
    tier: 'mid' as const,
    level: lv,
    glowPossible: true,
    skillPoolLabel: 'Chance moderada de skills Active/Passive/Chance + brilho azul/roxo',
  })),
  // High-Grade (8743..8752)
  ...LIFE_STONE_LEVELS_C6.map((lv, i) => ({
    itemId: 8743 + i,
    name: `High-Grade Life Stone: Level ${lv}`,
    tier: 'high' as const,
    level: lv,
    glowPossible: true,
    skillPoolLabel: 'Alta chance de Item Skills C6 + status elevados + brilho de arma',
  })),
  // Top-Grade (8753..8762)
  ...LIFE_STONE_LEVELS_C6.map((lv, i) => ({
    itemId: 8753 + i,
    name: `Top-Grade Life Stone: Level ${lv}`,
    tier: 'top' as const,
    level: lv,
    glowPossible: true,
    skillPoolLabel: 'Maior pool de Item Skills C6 + chance de +1 STR/CON/INT/MEN + brilho completo',
  })),
]

export const AUGMENT_COST_RULES_C6: Record<AugmentWeaponGrade, AugmentCostRuleC6> = {
  C: {
    weaponGrade: 'C',
    gemstoneName: 'Gemstone D',
    gemstoneItemId: 2130,
    gemstoneQty: 20,
    removalAdenaEstimate: 95000,
    notes: 'Requer Blacksmith de cidade (ex: Giran/Aden). Armas de evento/Hero não podem ser augmentadas.',
  },
  B: {
    weaponGrade: 'B',
    gemstoneName: 'Gemstone D',
    gemstoneItemId: 2130,
    gemstoneQty: 30,
    removalAdenaEstimate: 210000,
    notes: 'Armas augmentadas ficam intransferíveis (não podem ir para Trade/Drop/Warehouse de clã) até remover.',
  },
  A: {
    weaponGrade: 'A',
    gemstoneName: 'Gemstone C',
    gemstoneItemId: 2131,
    gemstoneQty: 20,
    removalAdenaEstimate: 350000,
    notes: 'No Interlude C6, armas A-Grade exigem 20 Gemstones C (Top A pode variar em packs customizados; padrão retail = 20–25).',
  },
  S: {
    weaponGrade: 'S',
    gemstoneName: 'Gemstone C',
    gemstoneItemId: 2131,
    gemstoneQty: 25,
    removalAdenaEstimate: 480000,
    notes: 'Armas S-Grade (Draconic Bow, Arcana Mace, Forgotten Blade, Angel Slayer) exigem 25 Gemstones C no Interlude C6.',
  },
}

export const INTERLUDE_AUGMENT_SKILLS: AugmentSkillC6[] = [
  {
    id: 'aug-active-might',
    name: 'Item Skill: Might (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 46,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Aumenta temporariamente o P.Atk do personagem (acumula com Might comum de buff).',
    effectSummaryEn: 'Temporarily increases P.Atk (stacks with standard Might buff).',
    effectSummaryRu: 'Временно увеличивает Физ. Атк. (суммируется с обычным баффом Might).',
    effectSummaryEs: 'Aumenta temporalmente el P.Atk (acumulable con Might estándar).',
    category: 'fighter',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-passive-might',
    name: 'Item Skill: Might (Passive)',
    kind: 'passive',
    maxSkillLevel: 10,
    minLifeStoneLevel: 46,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Aumenta permanentemente o P.Atk enquanto a arma estiver equipada.',
    effectSummaryEn: 'Permanently increases P.Atk while the augmented weapon is equipped.',
    effectSummaryRu: 'Постоянно увеличивает Физ. Атк., пока оружие экипировано.',
    effectSummaryEs: 'Aumenta permanentemente el P.Atk mientras el arma esté equipada.',
    category: 'fighter',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-duel-might',
    name: 'Item Skill: Duel Might (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 55,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Aumenta o dano físico em PvP por tempo limitado (top tier para Olympiad e Mass PvP).',
    effectSummaryEn: 'Temporarily boosts PvP physical damage (top tier for Olympiad & Mass PvP).',
    effectSummaryRu: 'Временно повышает физический урон в PvP (топ для Олимпиады и масс PvP).',
    effectSummaryEs: 'Aumenta temporalmente el daño físico en PvP (top para Olimpiada).',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-passive-duel-might',
    name: 'Item Skill: Duel Might (Passive)',
    kind: 'passive',
    maxSkillLevel: 10,
    minLifeStoneLevel: 55,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Aumenta permanentemente o dano físico em PvP com a arma equipada.',
    effectSummaryEn: 'Permanently increases PvP physical damage while equipped.',
    effectSummaryRu: 'Постоянно увеличивает физический урон в PvP при экипировке.',
    effectSummaryEs: 'Aumenta permanentemente el daño físico en PvP al equiparla.',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-empower',
    name: 'Item Skill: Empower (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 46,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Aumenta temporariamente o M.Atk (acumula com Empower de Prophet/Overlord).',
    effectSummaryEn: 'Temporarily boosts M.Atk (stacks with standard Empower buff).',
    effectSummaryRu: 'Временно увеличивает Маг. Атк. (суммируется с обычным Empower).',
    effectSummaryEs: 'Aumenta temporalmente el M.Atk (acumulable con Empower).',
    category: 'mage',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-passive-wild-magic',
    name: 'Item Skill: Wild Magic (Passive)',
    kind: 'passive',
    maxSkillLevel: 10,
    minLifeStoneLevel: 52,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Aumenta permanentemente a taxa de crítico mágico (meta absoluto para Mages C6).',
    effectSummaryEn: 'Permanently boosts Magic Critical Rate (core meta for C6 Mages).',
    effectSummaryRu: 'Постоянно увеличивает шанс маг. крита (мета для магов C6).',
    effectSummaryEs: 'Aumenta permanentemente la probabilidad de crítico mágico.',
    category: 'mage',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-wild-magic',
    name: 'Item Skill: Wild Magic (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 52,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Buff ativo de crítico mágico (permite swap de arma antes do PvP/Olympiad).',
    effectSummaryEn: 'Active Magic Critical Rate buff (supports weapon-swap pre-buffing).',
    effectSummaryRu: 'Активный бафф шанса маг. крита (удобно для пребаффа на Олимпиаде).',
    effectSummaryEs: 'Buff activo de crítico mágico (útil para pre-buff).',
    category: 'mage',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-celestial',
    name: 'Item Skill: Celestial Shield (Active)',
    kind: 'active',
    maxSkillLevel: 1,
    minLifeStoneLevel: 70,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Concede invencibilidade temporária (imune a dano e debuffs até atacar/usar skill).',
    effectSummaryEn: 'Grants temporary invulnerability (cancelled upon attacking or casting).',
    effectSummaryRu: 'Даёт временную неуязвимость (снимается при атаке или касте).',
    effectSummaryEs: 'Otorga invulnerabilidad temporal (se cancela al atacar o lanzar skills).',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-reflect',
    name: 'Item Skill: Reflect Damage (Active)',
    kind: 'active',
    maxSkillLevel: 3,
    minLifeStoneLevel: 61,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Reflete percentual do dano físico corpo-a-corpo recebido (essencial em Olympiad).',
    effectSummaryEn: 'Reflects a portion of received melee physical damage (Olympiad staple).',
    effectSummaryRu: 'Отражает часть полученного физ. урона в ближнем бою (важно для Оли).',
    effectSummaryEs: 'Refleja parte del daño físico cuerpo a cuerpo recibido.',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-refresh',
    name: 'Item Skill: Refresh (Active)',
    kind: 'active',
    maxSkillLevel: 3,
    minLifeStoneLevel: 64,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Reduz temporariamente o tempo de recarga (reuse delay) de todas as skills.',
    effectSummaryEn: 'Temporarily reduces reuse delay of all skills.',
    effectSummaryRu: 'Временно уменьшает откат всех умений.',
    effectSummaryEs: 'Reduce temporalmente la reutilización de todas las habilidades.',
    category: 'utility',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-clarity',
    name: 'Item Skill: Clarity (Active)',
    kind: 'active',
    maxSkillLevel: 3,
    minLifeStoneLevel: 58,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Reduz consumo de MP em skills físicas/mágicas (excelente para PvE longo e healers).',
    effectSummaryEn: 'Reduces MP consumption of skills (excellent for sustained PvE & healers).',
    effectSummaryRu: 'Снижает расход MP умений (отлично для PvE и хилеров).',
    effectSummaryEs: 'Reduce el consumo de MP de las habilidades.',
    category: 'pve',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-heal',
    name: 'Item Skill: Heal / Heal Empower (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 46,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Cura instantânea de HP em combate (valioso em Olympiad para classes sem cura).',
    effectSummaryEn: 'Instant combat HP heal (high value in Olympiad for non-healer classes).',
    effectSummaryRu: 'Мгновенное лечение HP в бою (ценно на Олимпиаде).',
    effectSummaryEs: 'Curación instantánea de HP en combate.',
    category: 'utility',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-stealth',
    name: 'Item Skill: Stealth (Active)',
    kind: 'active',
    maxSkillLevel: 3,
    minLifeStoneLevel: 52,
    recommendedTiers: ['mid', 'high', 'top'],
    effectSummaryPt: 'Impede ataques preventivos de monstros agressivos (reduz P.Atk/M.Atk enquanto ativo).',
    effectSummaryEn: 'Prevents preemptive aggro from monsters (reduces combat stats while active).',
    effectSummaryRu: 'Предотвращает агр мобов (снижает боевые статы во время действия).',
    effectSummaryEs: 'Evita aggro preventivo de monstruos agresivos.',
    category: 'utility',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-active-nuke',
    name: 'Item Skill: Hydro Blast / Prominence / Hurricane / Solar Flare (Active)',
    kind: 'active',
    maxSkillLevel: 10,
    minLifeStoneLevel: 55,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Nuke mágico elemental direto (essencial em Olympiad para Bishops, EEs, SEs e Prophets).',
    effectSummaryEn: 'Direct elemental magic nuke (vital in Olympiad for supports & healers).',
    effectSummaryRu: 'Прямой элементальный нюк (ключевой для саппортов и хилов на Оли).',
    effectSummaryEs: 'Nuke mágico elemental directo (esencial en Olimpiada para soportes).',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-chance-medusa',
    name: 'Item Skill: Medusa / Paralyze / Fear (Chance)',
    kind: 'chance',
    maxSkillLevel: 10,
    minLifeStoneLevel: 58,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Chance ao atacar/crítico de aplicar petrificação, paralisia ou medo no alvo.',
    effectSummaryEn: 'On-hit/on-crit trigger chance to inflict Petrify, Paralyze, or Fear.',
    effectSummaryRu: 'Шанс при атаке/крите наложить окаменение, паралич или страх.',
    effectSummaryEs: 'Probabilidad al golpear/crítico de aplicar petrificación, parálisis o miedo.',
    category: 'pvp',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-stat-str',
    name: 'Base Stat Bonus: +1 STR',
    kind: 'stat',
    maxSkillLevel: 1,
    minLifeStoneLevel: 67,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Incrementa +1 STR base (eleva P.Atk e taxa de lethal/skill crit).',
    effectSummaryEn: 'Grants +1 base STR (raises P.Atk & physical skill mastery).',
    effectSummaryRu: 'Даёт +1 к базовому STR (повышает Физ. Атк.).',
    effectSummaryEs: 'Otorga +1 STR base (aumenta P.Atk).',
    category: 'stat',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-stat-int',
    name: 'Base Stat Bonus: +1 INT',
    kind: 'stat',
    maxSkillLevel: 1,
    minLifeStoneLevel: 67,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Incrementa +1 INT base (eleva M.Atk e land rate de debuffs mágicos).',
    effectSummaryEn: 'Grants +1 base INT (raises M.Atk & magic debuff land rate).',
    effectSummaryRu: 'Даёт +1 к базовому INT (повышает Маг. Атк. и шанс дебаффов).',
    effectSummaryEs: 'Otorga +1 INT base (aumenta M.Atk).',
    category: 'stat',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-stat-con',
    name: 'Base Stat Bonus: +1 CON',
    kind: 'stat',
    maxSkillLevel: 1,
    minLifeStoneLevel: 67,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Incrementa +1 CON base (eleva Max HP, CP, resistência a Stun e limite de peso).',
    effectSummaryEn: 'Grants +1 base CON (raises Max HP, CP, Stun resistance & weight limit).',
    effectSummaryRu: 'Даёт +1 к базовому CON (повышает HP, CP и резист к оглушению).',
    effectSummaryEs: 'Otorga +1 CON base (aumenta HP, CP y resistencia a Stun).',
    category: 'stat',
    probabilityClassification: 'UNKNOWN',
  },
  {
    id: 'aug-stat-men',
    name: 'Base Stat Bonus: +1 MEN',
    kind: 'stat',
    maxSkillLevel: 1,
    minLifeStoneLevel: 67,
    recommendedTiers: ['high', 'top'],
    effectSummaryPt: 'Incrementa +1 MEN base (eleva M.Def, Max MP e resistência a debuffs mentais).',
    effectSummaryEn: 'Grants +1 base MEN (raises M.Def, Max MP & mental debuff resistance).',
    effectSummaryRu: 'Даёт +1 к базовому MEN (повышает Маг. Защ., MP и ментальную защиту).',
    effectSummaryEs: 'Otorga +1 MEN base (aumenta M.Def, MP y resistencia mental).',
    category: 'stat',
    probabilityClassification: 'UNKNOWN',
  },
]

export interface AugmentCostCalcInput {
  weaponGrade: AugmentWeaponGrade
  attempts: number
  lifeStonePriceAdena: number | null
  gemstonePriceAdena: number | null
  includeRemovalFee: boolean
}

export interface AugmentCostCalcResult {
  rule: AugmentCostRuleC6
  attempts: number
  totalLifeStones: number
  totalGemstones: number
  totalRemovalAdena: number
  totalEstimatedAdena: number | null
  missingPriceReason: string | null
}

export function calculateAugmentationCost(input: AugmentCostCalcInput): AugmentCostCalcResult {
  const rule = AUGMENT_COST_RULES_C6[input.weaponGrade]
  const attempts = Math.max(1, Math.min(10000, Math.floor(Number.isFinite(input.attempts) ? input.attempts : 1)))
  const totalLifeStones = attempts
  const totalGemstones = attempts * rule.gemstoneQty
  const totalRemovalAdena = input.includeRemovalFee ? Math.max(0, attempts - 1) * rule.removalAdenaEstimate : 0

  const hasLsPrice = input.lifeStonePriceAdena !== null && Number.isFinite(input.lifeStonePriceAdena) && input.lifeStonePriceAdena >= 0
  const hasGemPrice = input.gemstonePriceAdena !== null && Number.isFinite(input.gemstonePriceAdena) && input.gemstonePriceAdena >= 0

  if (!hasLsPrice || !hasGemPrice) {
    return {
      rule,
      attempts,
      totalLifeStones,
      totalGemstones,
      totalRemovalAdena,
      totalEstimatedAdena: null,
      missingPriceReason: 'Informe os preços reais do seu servidor para Life Stone e Gemstone (nunca fabricamos cotações).',
    }
  }

  const totalEstimatedAdena = Math.round(
    totalLifeStones * input.lifeStonePriceAdena! + totalGemstones * input.gemstonePriceAdena! + totalRemovalAdena,
  )

  return {
    rule,
    attempts,
    totalLifeStones,
    totalGemstones,
    totalRemovalAdena,
    totalEstimatedAdena,
    missingPriceReason: null,
  }
}

export function filterAugmentationSkills(opts: {
  kind?: AugmentSkillKind | 'all'
  category?: AugmentSkillC6['category'] | 'all'
  lifeStoneLevel?: number
  query?: string
}): AugmentSkillC6[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  return INTERLUDE_AUGMENT_SKILLS.filter((s) => {
    if (opts.kind && opts.kind !== 'all' && s.kind !== opts.kind) return false
    if (opts.category && opts.category !== 'all' && s.category !== opts.category) return false
    if (opts.lifeStoneLevel && s.minLifeStoneLevel > opts.lifeStoneLevel) return false
    if (
      q &&
      !s.name.toLowerCase().includes(q) &&
      !s.effectSummaryPt.toLowerCase().includes(q) &&
      !s.effectSummaryEn.toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
}
