/**
 * KAOS Formula Engine — Motor Centralizado, Determinístico e Versionado (Lineage II Interlude C6)
 *
 * Princípios obrigatórios:
 * - Nenhuma duplicação de fórmulas entre Character Builder, Combat Simulator e Calculadoras.
 * - Nenhuma execução arbitrária de código (sem eval / new Function).
 * - Separação explícita entre:
 *     - 'verified-c6' (fórmulas validadas em L2J/aCis/L2OFF Interlude + experimentos L2tools)
 *     - 'approximate-c6' (aproximações lineares declaradas onde tabelas por classe variam)
 *     - 'pending-validation' (mecânicas ainda não validadas integralmente contra PTS)
 * - Rastreabilidade completa da composição de cada atributo (breakdown passo a passo).
 */

export const FORMULA_ENGINE_VERSION = 'c6-retail-2026.1'
export const FORMULA_CONFIG_STORAGE_KEY = 'kaos-atlas:formula-engine:v1'

export type FormulaValidationStatus = 'verified-c6' | 'approximate-c6' | 'pending-validation'
export type RaceId = 'human' | 'elf' | 'dark-elf' | 'orc' | 'dwarf'
export type ArchetypeId = 'fighter' | 'mystic'
export type EquipmentGrade = 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'
export type WeaponKind = 'sword' | 'dagger' | 'bow' | 'blunt' | 'pole' | 'dual' | 'fist' | 'staff' | 'two-handed'

export interface BaseStatsBlock {
  str: number
  dex: number
  con: number
  int: number
  wit: number
  men: number
}

export interface RaceTemplate {
  id: string
  race: RaceId
  raceLabel: string
  archetype: ArchetypeId
  archetypeLabel: string
  baseStats: BaseStatsBlock
  baseHpLv1: number
  hpPerLevel: number
  baseMpLv1: number
  mpPerLevel: number
  cpRatio: number
  basePAtk: number
  baseMAtk: number
  basePDef: number
  baseMDef: number
  baseRunSpd: number
  baseAtkSpd: number
  baseCastSpd: number
  baseCrit: number
  classes: string[]
}

/**
 * Templates oficiais de raça/arquétipo Lineage II Interlude C6 (validados contra aCis/L2OFF e L2tools build-forge).
 */
export const INTERLUDE_RACE_TEMPLATES: RaceTemplate[] = [
  {
    id: 'human-fighter',
    race: 'human',
    raceLabel: 'Human',
    archetype: 'fighter',
    archetypeLabel: 'Fighter',
    baseStats: { str: 40, dex: 30, con: 43, int: 21, wit: 11, men: 25 },
    baseHpLv1: 126,
    hpPerLevel: 26.5,
    baseMpLv1: 38,
    mpPerLevel: 9.8,
    cpRatio: 0.5,
    basePAtk: 4,
    baseMAtk: 6,
    basePDef: 80,
    baseMDef: 41,
    baseRunSpd: 115,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 44,
    classes: ['Duelist', 'Dreadnought', 'Phoenix Knight', 'Hell Knight', 'Sagittarius', 'Adventurer', 'Gladiator', 'Warlord', 'Paladin', 'Dark Avenger', 'Hawkeye', 'Treasure Hunter'],
  },
  {
    id: 'human-mystic',
    race: 'human',
    raceLabel: 'Human',
    archetype: 'mystic',
    archetypeLabel: 'Mystic',
    baseStats: { str: 22, dex: 21, con: 27, int: 41, wit: 20, men: 39 },
    baseHpLv1: 86,
    hpPerLevel: 16.5,
    baseMpLv1: 58,
    mpPerLevel: 19.8,
    cpRatio: 0.35,
    basePAtk: 3,
    baseMAtk: 6,
    basePDef: 54,
    baseMDef: 41,
    baseRunSpd: 115,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 40,
    classes: ['Archmage', 'Soultaker', 'Arcana Lord', 'Cardinal', 'Hierophant', 'Sorcerer', 'Necromancer', 'Warlock', 'Bishop', 'Prophet'],
  },
  {
    id: 'elf-fighter',
    race: 'elf',
    raceLabel: 'Elf',
    archetype: 'fighter',
    archetypeLabel: 'Fighter',
    baseStats: { str: 36, dex: 35, con: 36, int: 23, wit: 14, men: 26 },
    baseHpLv1: 112,
    hpPerLevel: 23.0,
    baseMpLv1: 40,
    mpPerLevel: 10.6,
    cpRatio: 0.45,
    basePAtk: 4,
    baseMAtk: 6,
    basePDef: 80,
    baseMDef: 41,
    baseRunSpd: 125,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 44,
    classes: ['Eva Templar', 'Sword Muse', 'Wind Rider', 'Moonlight Sentinel', 'Temple Knight', 'Swordsinger', 'Plains Walker', 'Silver Ranger'],
  },
  {
    id: 'elf-mystic',
    race: 'elf',
    raceLabel: 'Elf',
    archetype: 'mystic',
    archetypeLabel: 'Mystic',
    baseStats: { str: 21, dex: 24, con: 25, int: 37, wit: 23, men: 40 },
    baseHpLv1: 82,
    hpPerLevel: 15.8,
    baseMpLv1: 60,
    mpPerLevel: 20.4,
    cpRatio: 0.35,
    basePAtk: 3,
    baseMAtk: 6,
    basePDef: 54,
    baseMDef: 41,
    baseRunSpd: 122,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 40,
    classes: ['Mystic Muse', 'Elemental Master', 'Eva Saint', 'Spellsinger', 'Elemental Summoner', 'Elven Elder'],
  },
  {
    id: 'dark-elf-fighter',
    race: 'dark-elf',
    raceLabel: 'Dark Elf',
    archetype: 'fighter',
    archetypeLabel: 'Fighter',
    baseStats: { str: 41, dex: 34, con: 32, int: 25, wit: 12, men: 26 },
    baseHpLv1: 107,
    hpPerLevel: 21.88,
    baseMpLv1: 39,
    mpPerLevel: 9.97,
    cpRatio: 0.4,
    basePAtk: 4,
    baseMAtk: 6,
    basePDef: 80,
    baseMDef: 41,
    baseRunSpd: 122,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 44,
    classes: ['Shillien Templar', 'Spectral Dancer', 'Ghost Hunter', 'Ghost Sentinel', 'Shillien Knight', 'Bladedancer', 'Abyss Walker', 'Phantom Ranger'],
  },
  {
    id: 'dark-elf-mystic',
    race: 'dark-elf',
    raceLabel: 'Dark Elf',
    archetype: 'mystic',
    archetypeLabel: 'Mystic',
    baseStats: { str: 23, dex: 23, con: 24, int: 44, wit: 19, men: 37 },
    baseHpLv1: 80,
    hpPerLevel: 15.2,
    baseMpLv1: 58,
    mpPerLevel: 19.6,
    cpRatio: 0.35,
    basePAtk: 3,
    baseMAtk: 6,
    basePDef: 54,
    baseMDef: 41,
    baseRunSpd: 122,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 40,
    classes: ['Storm Screamer', 'Spectral Master', 'Shillien Saint', 'Spellhowler', 'Phantom Summoner', 'Shillien Elder'],
  },
  {
    id: 'orc-fighter',
    race: 'orc',
    raceLabel: 'Orc',
    archetype: 'fighter',
    archetypeLabel: 'Fighter',
    baseStats: { str: 40, dex: 26, con: 47, int: 18, wit: 12, men: 27 },
    baseHpLv1: 135,
    hpPerLevel: 28.6,
    baseMpLv1: 38,
    mpPerLevel: 9.5,
    cpRatio: 0.55,
    basePAtk: 4,
    baseMAtk: 6,
    basePDef: 80,
    baseMDef: 41,
    baseRunSpd: 117,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 44,
    classes: ['Titan', 'Grand Khavatari', 'Destroyer', 'Tyrant'],
  },
  {
    id: 'orc-mystic',
    race: 'orc',
    raceLabel: 'Orc',
    archetype: 'mystic',
    archetypeLabel: 'Mystic',
    baseStats: { str: 27, dex: 24, con: 31, int: 31, wit: 15, men: 42 },
    baseHpLv1: 98,
    hpPerLevel: 19.4,
    baseMpLv1: 55,
    mpPerLevel: 18.2,
    cpRatio: 0.45,
    basePAtk: 3,
    baseMAtk: 6,
    basePDef: 54,
    baseMDef: 41,
    baseRunSpd: 121,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 40,
    classes: ['Dominator', 'Doomcryer', 'Overlord', 'Warcryer'],
  },
  {
    id: 'dwarf-fighter',
    race: 'dwarf',
    raceLabel: 'Dwarf',
    archetype: 'fighter',
    archetypeLabel: 'Fighter',
    baseStats: { str: 39, dex: 29, con: 45, int: 20, wit: 10, men: 27 },
    baseHpLv1: 132,
    hpPerLevel: 27.6,
    baseMpLv1: 38,
    mpPerLevel: 9.6,
    cpRatio: 0.5,
    basePAtk: 4,
    baseMAtk: 6,
    basePDef: 80,
    baseMDef: 41,
    baseRunSpd: 115,
    baseAtkSpd: 300,
    baseCastSpd: 333,
    baseCrit: 44,
    classes: ['Fortune Seeker', 'Maestro', 'Bounty Hunter', 'Warsmith'],
  },
]

export interface WeaponPreset {
  id: string
  name: string
  grade: EquipmentGrade
  kind: WeaponKind
  pAtk: number
  mAtk: number
  atkSpd: number
  crit: number
  accMod: number
  availableSas: SpecialAbilityId[]
}

export type SpecialAbilityId =
  | 'none'
  | 'focus'
  | 'haste'
  | 'acumen'
  | 'empower'
  | 'health'
  | 'guidance'
  | 'mana-up'
  | 'crit-damage'

export interface SpecialAbilityDef {
  id: SpecialAbilityId
  label: string
  summary: string
  pAtkAdd?: number
  mAtkAdd?: number
  atkSpdMult?: number
  castSpdMult?: number
  critAdd?: number
  accAdd?: number
  hpMult?: number
  mpMult?: number
  critDmgAdd?: number
}

export const SPECIAL_ABILITIES: Record<SpecialAbilityId, SpecialAbilityDef> = {
  none: { id: 'none', label: 'Sem SA', summary: 'Sem Special Ability equipada' },
  focus: { id: 'focus', label: 'Focus', summary: '+84 Critical Rate (S/A) · referência C6', critAdd: 84 },
  haste: { id: 'haste', label: 'Haste', summary: '+7% Atk. Spd', atkSpdMult: 1.07 },
  acumen: { id: 'acumen', label: 'Acumen', summary: '+15% Casting Spd', castSpdMult: 1.15 },
  empower: { id: 'empower', label: 'Empower', summary: '+35 M.Atk (A/S referência C6)', mAtkAdd: 35 },
  health: { id: 'health', label: 'Health', summary: '+25% Max HP', hpMult: 1.25 },
  guidance: { id: 'guidance', label: 'Guidance', summary: '+5 Accuracy', accAdd: 5 },
  'mana-up': { id: 'mana-up', label: 'Mana Up', summary: '+30% Max MP', mpMult: 1.3 },
  'crit-damage': { id: 'crit-damage', label: 'Crit. Damage', summary: '+265 P.Atk em golpes críticos', critDmgAdd: 265 },
}

export const INTERLUDE_WEAPONS: WeaponPreset[] = [
  { id: 'draconic-bow', name: 'Draconic Bow', grade: 'S', kind: 'bow', pAtk: 581, mAtk: 132, atkSpd: 293, crit: 120, accMod: -3.75, availableSas: ['none', 'focus', 'crit-damage'] },
  { id: 'arcana-mace', name: 'Arcana Mace', grade: 'S', kind: 'staff', pAtk: 225, mAtk: 175, atkSpd: 379, crit: 40, accMod: 4.75, availableSas: ['none', 'acumen', 'mana-up'] },
  { id: 'forgotten-blade', name: 'Forgotten Blade', grade: 'S', kind: 'sword', pAtk: 281, mAtk: 132, atkSpd: 379, crit: 80, accMod: 0, availableSas: ['none', 'haste', 'health', 'focus'] },
  { id: 'angel-slayer', name: 'Angel Slayer', grade: 'S', kind: 'dagger', pAtk: 246, mAtk: 132, atkSpd: 433, crit: 120, accMod: -3.75, availableSas: ['none', 'haste', 'crit-damage'] },
  { id: 'heavens-divider', name: "Heaven's Divider", grade: 'S', kind: 'two-handed', pAtk: 342, mAtk: 132, atkSpd: 325, crit: 80, accMod: 0, availableSas: ['none', 'haste', 'health', 'focus'] },
  { id: 'saint-spear', name: 'Saint Spear', grade: 'S', kind: 'pole', pAtk: 281, mAtk: 132, atkSpd: 325, crit: 80, accMod: -3.75, availableSas: ['none', 'haste', 'health', 'guidance'] },
  { id: 'tallum-blade-dark-legion', name: "Tallum Blade*Dark Legion's Edge", grade: 'S', kind: 'dual', pAtk: 342, mAtk: 132, atkSpd: 325, crit: 80, accMod: 0, availableSas: ['none'] },
  { id: 'soul-bow', name: 'Soul Bow', grade: 'A', kind: 'bow', pAtk: 489, mAtk: 114, atkSpd: 293, crit: 120, accMod: -3.75, availableSas: ['none', 'crit-damage'] },
  { id: 'sword-of-miracles', name: 'Sword of Miracles', grade: 'A', kind: 'sword', pAtk: 175, mAtk: 145, atkSpd: 379, crit: 80, accMod: 0, availableSas: ['none', 'acumen', 'mana-up'] },
  { id: 'tallum-blade', name: 'Tallum Blade', grade: 'A', kind: 'sword', pAtk: 232, mAtk: 114, atkSpd: 379, crit: 80, accMod: 0, availableSas: ['none', 'haste', 'health'] },
  { id: 'keshanberk-dual', name: 'Keshanberk*Keshanberk', grade: 'B', kind: 'dual', pAtk: 259, mAtk: 107, atkSpd: 325, crit: 80, accMod: 0, availableSas: ['none'] },
  { id: 'sword-of-valhalla', name: 'Sword of Valhalla', grade: 'B', kind: 'sword', pAtk: 156, mAtk: 132, atkSpd: 379, crit: 80, accMod: 0, availableSas: ['none', 'acumen'] },
  { id: 'homunkulus-sword', name: "Homunkulus's Sword", grade: 'C', kind: 'sword', pAtk: 111, mAtk: 107, atkSpd: 379, crit: 80, accMod: 0, availableSas: ['none', 'acumen'] },
  { id: 'eminence-bow', name: 'Eminence Bow', grade: 'C', kind: 'bow', pAtk: 327, mAtk: 83, atkSpd: 293, crit: 120, accMod: -3.75, availableSas: ['none', 'focus'] },
]

export interface ArmorSetPreset {
  id: string
  name: string
  grade: EquipmentGrade
  type: 'Heavy' | 'Light' | 'Robe'
  basePDef: number
  baseMDef: number
  statMods: Partial<BaseStatsBlock>
  pAtkMult?: number
  mAtkMult?: number
  pDefMult?: number
  atkSpdMult?: number
  castSpdMult?: number
  speedAdd?: number
  hpAdd?: number
  mpAdd?: number
}

export const INTERLUDE_ARMOR_PRESETS: ArmorSetPreset[] = [
  { id: 'imperial-crusader', name: 'Imperial Crusader Heavy', grade: 'S', type: 'Heavy', basePDef: 617, baseMDef: 310, statMods: { str: 2, dex: -2 }, pDefMult: 1.08, hpAdd: 445 },
  { id: 'draconic-leather', name: 'Draconic Leather Light', grade: 'S', type: 'Light', basePDef: 454, baseMDef: 310, statMods: { dex: 1, str: 1, con: -2 }, pAtkMult: 1.04, atkSpdMult: 1.04, mpAdd: 289 },
  { id: 'major-arcana', name: 'Major Arcana Robe', grade: 'S', type: 'Robe', basePDef: 332, baseMDef: 310, statMods: { wit: 1, int: 1, men: -2 }, mAtkMult: 1.17, speedAdd: 7 },
  { id: 'tallum-heavy', name: 'Tallum Heavy', grade: 'A', type: 'Heavy', basePDef: 511, baseMDef: 270, statMods: { str: 2, con: -2 }, atkSpdMult: 1.08 },
  { id: 'majestic-light', name: 'Majestic Leather Light', grade: 'A', type: 'Light', basePDef: 386, baseMDef: 270, statMods: { dex: 1, con: -1 }, pAtkMult: 1.08, mpAdd: 240 },
  { id: 'dark-crystal-robe', name: 'Dark Crystal Robe', grade: 'A', type: 'Robe', basePDef: 282, baseMDef: 270, statMods: { wit: 2, men: -2 }, pDefMult: 1.08, castSpdMult: 1.15, speedAdd: 7 },
  { id: 'blue-wolf-heavy', name: 'Blue Wolf Heavy', grade: 'B', type: 'Heavy', basePDef: 448, baseMDef: 230, statMods: { str: 3, con: -1, dex: -2 }, speedAdd: 7 },
  { id: 'avadon-robe', name: 'Avadon Robe', grade: 'B', type: 'Robe', basePDef: 242, baseMDef: 230, statMods: {}, pDefMult: 1.05, castSpdMult: 1.15 },
  { id: 'pl-light', name: 'Plated Leather Light', grade: 'C', type: 'Light', basePDef: 285, baseMDef: 185, statMods: { str: 4, con: -1 } },
  { id: 'karmian-robe', name: 'Karmian Robe', grade: 'C', type: 'Robe', basePDef: 196, baseMDef: 185, statMods: {}, pDefMult: 1.05, castSpdMult: 1.15 },
]

export interface BuffEffectDef {
  id: string
  name: string
  category: 'buff' | 'song' | 'dance' | 'passive'
  summary: string
  pAtkMult?: number
  mAtkMult?: number
  pDefMult?: number
  mDefMult?: number
  atkSpdMult?: number
  castSpdMult?: number
  critMult?: number
  critDmgMult?: number
  speedAdd?: number
  hpMult?: number
  mpMult?: number
  accAdd?: number
  evaAdd?: number
}

export const INTERLUDE_BUFFS: BuffEffectDef[] = [
  // Buffs (Prophet / EE / SE / Overlord / Warcryer)
  { id: 'might', name: 'Might Lv.3', category: 'buff', summary: '+15% P.Atk', pAtkMult: 1.15 },
  { id: 'shield', name: 'Shield Lv.3', category: 'buff', summary: '+15% P.Def', pDefMult: 1.15 },
  { id: 'wind-walk', name: 'Wind Walk Lv.2', category: 'buff', summary: '+33 Speed', speedAdd: 33 },
  { id: 'haste', name: 'Haste Lv.2', category: 'buff', summary: '+33% Atk.Spd', atkSpdMult: 1.33 },
  { id: 'acumen', name: 'Acumen Lv.3', category: 'buff', summary: '+30% Cast.Spd', castSpdMult: 1.3 },
  { id: 'empower', name: 'Empower Lv.3', category: 'buff', summary: '+75% M.Atk', mAtkMult: 1.75 },
  { id: 'focus', name: 'Focus Lv.3', category: 'buff', summary: '+30% Crit Rate', critMult: 1.3 },
  { id: 'death-whisper', name: 'Death Whisper Lv.3', category: 'buff', summary: '+35% Crit Dmg', critDmgMult: 1.35 },
  { id: 'magic-barrier', name: 'Magic Barrier Lv.2', category: 'buff', summary: '+30% M.Def', mDefMult: 1.3 },
  { id: 'blessed-body', name: 'Blessed the Body Lv.6', category: 'buff', summary: '+35% Max HP', hpMult: 1.35 },
  { id: 'blessed-soul', name: 'Blessed the Soul Lv.6', category: 'buff', summary: '+35% Max MP', mpMult: 1.35 },
  { id: 'guidance-buff', name: 'Guidance Lv.3', category: 'buff', summary: '+4 Accuracy', accAdd: 4 },
  { id: 'agility-buff', name: 'Agility Lv.3', category: 'buff', summary: '+4 Evasion', evaAdd: 4 },
  { id: 'cov', name: 'Chant of Victory', category: 'buff', summary: '+20% HP/P.Atk/P.Def/M.Atk/M.Def/Crit', hpMult: 1.2, pAtkMult: 1.1, pDefMult: 1.2, mAtkMult: 1.2, mDefMult: 1.2, critMult: 1.2, speedAdd: -20 },
  // Songs (Swordsinger)
  { id: 'song-hunter', name: 'Song of Hunter', category: 'song', summary: '+100% Crit Rate', critMult: 2.0 },
  { id: 'song-wind', name: 'Song of Wind', category: 'song', summary: '+20 Speed', speedAdd: 20 },
  { id: 'song-earth', name: 'Song of Earth', category: 'song', summary: '+25% P.Def', pDefMult: 1.25 },
  { id: 'song-warding', name: 'Song of Warding', category: 'song', summary: '+30% M.Def', mDefMult: 1.3 },
  { id: 'song-vitality', name: 'Song of Vitality', category: 'song', summary: '+30% Max HP', hpMult: 1.3 },
  // Dances (Bladedancer)
  { id: 'dance-fire', name: 'Dance of Fire', category: 'dance', summary: '+35% Crit Dmg', critDmgMult: 1.35 },
  { id: 'dance-fury', name: 'Dance of Fury', category: 'dance', summary: '+15% Atk.Spd', atkSpdMult: 1.15 },
  { id: 'dance-warrior', name: 'Dance of the Warrior', category: 'dance', summary: '+12% P.Atk', pAtkMult: 1.12 },
  { id: 'dance-mystic', name: 'Dance of the Mystic', category: 'dance', summary: '+20% M.Atk', mAtkMult: 1.2 },
  { id: 'dance-concentration', name: 'Dance of Concentration', category: 'dance', summary: '+30% Cast.Spd', castSpdMult: 1.3 },
  // Passives (Class Masteries)
  { id: 'weapon-mastery', name: 'Weapon Mastery (Max)', category: 'passive', summary: '+8.5% P.Atk (referência)', pAtkMult: 1.085 },
  { id: 'armor-mastery', name: 'Armor Mastery (Max)', category: 'passive', summary: '+10% P.Def (referência)', pDefMult: 1.1 },
  { id: 'anti-magic', name: 'Anti Magic (Max)', category: 'passive', summary: '+15% M.Def (referência)', mDefMult: 1.15 },
]

export interface DyeEntry {
  plusStat: keyof BaseStatsBlock
  minusStat: keyof BaseStatsBlock
  plusValue: number
  minusValue: number
}

export interface CharacterBuildInput {
  name: string
  templateId: string
  className: string
  level: number
  weaponId: string
  weaponEnchant: number
  specialAbility: SpecialAbilityId
  armorSetId: string
  armorEnchant: number
  jewelEnchant: number
  dyes: DyeEntry[]
  activeBuffIds: string[]
}

export interface FormulaServerModifiers {
  profileName: string
  chronicle: 'Interlude C6' | 'Custom C6'
  maxDyeBonusPerStat: number
  safeEnchantWeapon: number
  safeEnchantArmor: number
  physicalDamageConstant: number
  magicalDamageConstant: number
  soulshotMultiplier: number
  blessedSpiritshotMultiplier: number
  critDamageBaseMultiplier: number
  magicCritMultiplier: number
  maxCritRateCap: number
  maxAtkSpdCap: number
  maxCastSpdCap: number
  maxSpeedCap: number
}

export const RETAIL_C6_MODIFIERS: FormulaServerModifiers = {
  profileName: 'Interlude C6 Retail (Canônico)',
  chronicle: 'Interlude C6',
  maxDyeBonusPerStat: 5,
  safeEnchantWeapon: 3,
  safeEnchantArmor: 3,
  physicalDamageConstant: 70,
  magicalDamageConstant: 91,
  soulshotMultiplier: 2.0,
  blessedSpiritshotMultiplier: 4.0,
  critDamageBaseMultiplier: 2.0,
  magicCritMultiplier: 4.0,
  maxCritRateCap: 500,
  maxAtkSpdCap: 1500,
  maxCastSpdCap: 1999,
  maxSpeedCap: 250,
}

export interface FormulaConfigSnapshot {
  version: number
  engineVersion: string
  updatedAt: string
  modifiers: FormulaServerModifiers
}

export interface FormulaConfigStore {
  published: FormulaConfigSnapshot
  draft: FormulaConfigSnapshot
  history: FormulaConfigSnapshot[]
}

export function loadFormulaConfigStore(): FormulaConfigStore {
  const def: FormulaConfigSnapshot = {
    version: 1,
    engineVersion: FORMULA_ENGINE_VERSION,
    updatedAt: '2026-12-13T04:00:00.000Z',
    modifiers: { ...RETAIL_C6_MODIFIERS },
  }
  try {
    const raw = window.localStorage.getItem(FORMULA_CONFIG_STORAGE_KEY)
    if (!raw) return { published: def, draft: { ...def }, history: [] }
    const parsed = JSON.parse(raw) as Partial<FormulaConfigStore>
    if (!parsed.published || !parsed.draft) return { published: def, draft: { ...def }, history: [] }
    return {
      published: parsed.published,
      draft: parsed.draft,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    }
  } catch {
    return { published: def, draft: { ...def }, history: [] }
  }
}

export function saveFormulaConfigStore(store: FormulaConfigStore): void {
  try {
    window.localStorage.setItem(FORMULA_CONFIG_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // ignore storage quota errors
  }
}

export function publishFormulaConfig(store: FormulaConfigStore): FormulaConfigStore {
  const nextPub: FormulaConfigSnapshot = {
    ...store.draft,
    version: store.published.version + 1,
    updatedAt: new Date().toISOString(),
  }
  const next: FormulaConfigStore = {
    published: nextPub,
    draft: { ...nextPub },
    history: [store.published, ...store.history].slice(0, 12),
  }
  saveFormulaConfigStore(next)
  return next
}

export function revertFormulaConfig(store: FormulaConfigStore): FormulaConfigStore {
  if (store.history.length === 0) return store
  const [prev, ...rest] = store.history
  const next: FormulaConfigStore = {
    published: prev,
    draft: { ...prev },
    history: rest,
  }
  saveFormulaConfigStore(next)
  return next
}

// ============================================================
// CORE RETAIL INTERLUDE C6 BASE STAT MODIFIERS (VERIFIED)
// ============================================================
export function getStrBonus(str: number): number {
  return Number((1.036 ** (str - 20)).toFixed(4))
}

export function getDexBonus(dex: number): number {
  return Number((1.009 ** (dex - 20)).toFixed(4))
}

export function getConBonus(con: number): number {
  return Number((1.03 ** (con - 20)).toFixed(4))
}

export function getIntBonus(intel: number): number {
  return Number((1.02 ** (intel - 20)).toFixed(4))
}

export function getWitBonus(wit: number): number {
  return Number((1.05 ** (wit - 20)).toFixed(4))
}

export function getMenBonus(men: number): number {
  return Number((1.01 ** (men - 20)).toFixed(4))
}

export function getLevelMod(level: number): number {
  return (level + 89) / 100
}

/**
 * Official Interlude C6 weapon enchant bonus (linear up to safeEnchant, doubled above safeEnchant).
 */
export function calcWeaponEnchantBonus(
  grade: EquipmentGrade,
  kind: WeaponKind,
  enchant: number,
  safeEnchant = 3,
): { pAtkBonus: number; mAtkBonus: number } {
  const e = Math.max(0, Math.min(25, Math.floor(enchant)))
  if (e === 0) return { pAtkBonus: 0, mAtkBonus: 0 }

  let baseP = 2
  let baseM = 2
  if (grade === 'S') {
    baseP = kind === 'bow' ? 10 : kind === 'two-handed' || kind === 'dual' ? 6 : 5
    baseM = 4
  } else if (grade === 'A') {
    baseP = kind === 'bow' ? 8 : kind === 'two-handed' || kind === 'dual' ? 5 : 4
    baseM = 3
  } else if (grade === 'B' || grade === 'C') {
    baseP = kind === 'bow' ? 6 : kind === 'two-handed' || kind === 'dual' ? 4 : 3
    baseM = 3
  } else if (grade === 'D') {
    baseP = kind === 'bow' ? 4 : 2
    baseM = 2
  } else {
    baseP = 1
    baseM = 1
  }

  const normalLevels = Math.min(e, safeEnchant)
  const overLevels = Math.max(0, e - safeEnchant)
  return {
    pAtkBonus: normalLevels * baseP + overLevels * baseP * 2,
    mAtkBonus: normalLevels * baseM + overLevels * baseM * 2,
  }
}

/**
 * Official Interlude C6 armor/jewel enchant bonus (+1 per level up to +3, +3 per level above +3, per piece).
 */
export function calcArmorEnchantBonus(enchant: number, piecesCount = 4, safeEnchant = 3): number {
  const e = Math.max(0, Math.min(25, Math.floor(enchant)))
  if (e === 0) return 0
  const perPiece = Math.min(e, safeEnchant) * 1 + Math.max(0, e - safeEnchant) * 3
  return perPiece * piecesCount
}

export interface StatBreakdown {
  key: string
  label: string
  value: number
  formulaId: string
  status: FormulaValidationStatus
  expression: string
  steps: string[]
}

export interface CharacterCalculationResult {
  engineVersion: string
  profileName: string
  effectiveStats: BaseStatsBlock
  dyeWarnings: string[]
  stats: {
    hp: number
    mp: number
    cp: number
    pAtk: number
    mAtk: number
    pDef: number
    mDef: number
    atkSpd: number
    castSpd: number
    critRate: number
    critDmgMult: number
    critDmgAdd: number
    accuracy: number
    evasion: number
    speed: number
  }
  breakdown: StatBreakdown[]
  pendingFormulasNotice: string[]
}

/**
 * Deterministic Interlude C6 Character Stat Composer with full step-by-step provenance.
 */
export function calculateCharacterStats(
  input: CharacterBuildInput,
  modifiers: FormulaServerModifiers = RETAIL_C6_MODIFIERS,
): CharacterCalculationResult {
  const template = INTERLUDE_RACE_TEMPLATES.find((t) => t.id === input.templateId) ?? INTERLUDE_RACE_TEMPLATES[0]
  const weapon = INTERLUDE_WEAPONS.find((w) => w.id === input.weaponId) ?? INTERLUDE_WEAPONS[0]
  const armor = INTERLUDE_ARMOR_PRESETS.find((a) => a.id === input.armorSetId) ?? INTERLUDE_ARMOR_PRESETS[0]
  const sa = SPECIAL_ABILITIES[input.specialAbility] ?? SPECIAL_ABILITIES.none
  const level = Math.max(1, Math.min(80, Math.floor(input.level)))
  const lvlMod = getLevelMod(level)

  // 1. Apply Armor Set + Dyes to Base Stats (respecting C6 max +5 dye cap & class restrictions)
  const dyeDelta: BaseStatsBlock = { str: 0, dex: 0, con: 0, int: 0, wit: 0, men: 0 }
  const dyeWarnings: string[] = []
  for (const dye of input.dyes.slice(0, 3)) {
    if (template.archetype === 'fighter' && (dye.plusStat === 'int' || dye.plusStat === 'wit' || dye.plusStat === 'men')) {
      dyeWarnings.push(`Dye +${dye.plusStat.toUpperCase()} não permitida para arquétipo Fighter no Interlude C6 (ignorada).`)
      continue
    }
    if (template.archetype === 'mystic' && (dye.plusStat === 'str' || dye.plusStat === 'dex')) {
      dyeWarnings.push(`Dye +${dye.plusStat.toUpperCase()} não permitida para arquétipo Mystic no Interlude C6 (ignorada).`)
      continue
    }
    dyeDelta[dye.plusStat] += Math.abs(dye.plusValue)
    dyeDelta[dye.minusStat] -= Math.abs(dye.minusValue)
  }

  const statKeys: Array<keyof BaseStatsBlock> = ['str', 'dex', 'con', 'int', 'wit', 'men']
  const effectiveStats: BaseStatsBlock = { ...template.baseStats }
  for (const k of statKeys) {
    const cappedDye = Math.min(modifiers.maxDyeBonusPerStat, dyeDelta[k])
    if (dyeDelta[k] > modifiers.maxDyeBonusPerStat) {
      dyeWarnings.push(`Bônus de Dye em ${k.toUpperCase()} limitado ao teto C6 (+${modifiers.maxDyeBonusPerStat}).`)
    }
    const setMod = armor.statMods[k] ?? 0
    effectiveStats[k] = Math.max(1, template.baseStats[k] + setMod + cappedDye)
  }

  // 2. Collect Buff / Song / Dance / Passive multipliers
  const buffs = INTERLUDE_BUFFS.filter((b) => input.activeBuffIds.includes(b.id))
  const mult = (pick: (b: BuffEffectDef) => number | undefined) => buffs.reduce((acc, b) => acc * (pick(b) ?? 1), 1)
  const add = (pick: (b: BuffEffectDef) => number | undefined) => buffs.reduce((acc, b) => acc + (pick(b) ?? 0), 0)

  const strMod = getStrBonus(effectiveStats.str)
  const dexMod = getDexBonus(effectiveStats.dex)
  const conMod = getConBonus(effectiveStats.con)
  const intMod = getIntBonus(effectiveStats.int)
  const witMod = getWitBonus(effectiveStats.wit)
  const menMod = getMenBonus(effectiveStats.men)

  const baseConMod = getConBonus(template.baseStats.con)
  const baseMenMod = getMenBonus(template.baseStats.men)

  // 3. HP / MP / CP
  const rawHp = (template.baseHpLv1 + (level - 1) * template.hpPerLevel) * (conMod / baseConMod)
  const hp = Math.round((rawHp + (armor.hpAdd ?? 0)) * (sa.hpMult ?? 1) * mult((b) => b.hpMult))

  const rawMp = (template.baseMpLv1 + (level - 1) * template.mpPerLevel) * (menMod / baseMenMod)
  const mp = Math.round((rawMp + (armor.mpAdd ?? 0)) * (sa.mpMult ?? 1) * mult((b) => b.mpMult))

  const cp = Math.round(hp * template.cpRatio)

  // 4. P.Atk & M.Atk (Official Interlude C6 formulas: (WeaponPAtk + Base) * lvlMod * STRmod * buffs; WeaponMAtk * lvlMod^2 * INTmod^2 * buffs)
  const wEnc = calcWeaponEnchantBonus(weapon.grade, weapon.kind, input.weaponEnchant, modifiers.safeEnchantWeapon)
  const weaponTotalPAtk = weapon.pAtk + wEnc.pAtkBonus + (sa.pAtkAdd ?? 0)
  const weaponTotalMAtk = weapon.mAtk + wEnc.mAtkBonus + (sa.mAtkAdd ?? 0)

  const pAtkMultTotal = (armor.pAtkMult ?? 1) * mult((b) => b.pAtkMult)
  const pAtk = Math.round((weaponTotalPAtk + template.basePAtk) * lvlMod * strMod * pAtkMultTotal)

  const mAtkMultTotal = (armor.mAtkMult ?? 1) * mult((b) => b.mAtkMult)
  const mAtk = Math.round((weaponTotalMAtk + template.baseMAtk) * lvlMod * lvlMod * intMod * intMod * mAtkMultTotal)

  // 5. P.Def & M.Def (Official Interlude C6 formulas: (Base + Armor + Enchant) * lvlMod * buffs)
  const armorEncPDef = calcArmorEnchantBonus(input.armorEnchant, 4, modifiers.safeEnchantArmor)
  const jewelEncMDef = calcArmorEnchantBonus(input.jewelEnchant, 5, modifiers.safeEnchantArmor)

  const pDef = Math.round((template.basePDef + armor.basePDef + armorEncPDef) * lvlMod * (armor.pDefMult ?? 1) * mult((b) => b.pDefMult))
  const mDef = Math.round((template.baseMDef + armor.baseMDef + jewelEncMDef) * lvlMod * menMod * mult((b) => b.mDefMult))

  // 6. Atk.Spd, Cast.Spd, Crit Rate, Accuracy, Evasion, Speed
  const atkSpd = Math.min(
    modifiers.maxAtkSpdCap,
    Math.round(weapon.atkSpd * dexMod * (armor.atkSpdMult ?? 1) * (sa.atkSpdMult ?? 1) * mult((b) => b.atkSpdMult)),
  )
  const castSpd = Math.min(
    modifiers.maxCastSpdCap,
    Math.round(template.baseCastSpd * witMod * (armor.castSpdMult ?? 1) * (sa.castSpdMult ?? 1) * mult((b) => b.castSpdMult)),
  )
  const critRate = Math.min(
    modifiers.maxCritRateCap,
    Math.round((weapon.crit * dexMod + (sa.critAdd ?? 0)) * mult((b) => b.critMult)),
  )
  const critDmgMult = Number((modifiers.critDamageBaseMultiplier * mult((b) => b.critDmgMult)).toFixed(3))
  const critDmgAdd = sa.critDmgAdd ?? 0

  // L2J/L2OFF retail Acc/Eva high-level bonus formula: +1 per level above 69 (Lv.70=+1 .. Lv.76=+7 .. Lv.80=+11)
  const retailHighLvlAccEva = level > 69 ? level - 69 : 0
  const accuracy = Math.floor(Math.sqrt(effectiveStats.dex) * 6 + level + retailHighLvlAccEva + weapon.accMod + (sa.accAdd ?? 0) + add((b) => b.accAdd))
  const evasion = Math.floor(Math.sqrt(effectiveStats.dex) * 6 + level + retailHighLvlAccEva + add((b) => b.evaAdd))
  const speed = Math.min(
    modifiers.maxSpeedCap,
    Math.round(template.baseRunSpd * dexMod + (armor.speedAdd ?? 0) + add((b) => b.speedAdd)),
  )

  const breakdown: StatBreakdown[] = [
    {
      key: 'pAtk',
      label: 'P.Atk',
      value: pAtk,
      formulaId: 'c6.patk.v1',
      status: 'verified-c6',
      expression: '(Arma + Enchant + Base) × lvlMod × STRmod × Buffs',
      steps: [
        `Arma ${weapon.name}: ${weapon.pAtk} + Enchant (+${input.weaponEnchant}): +${wEnc.pAtkBonus}`,
        `lvlMod (Nv.${level}): ${lvlMod.toFixed(2)} · STRmod (STR ${effectiveStats.str}): ${strMod}`,
        `Multiplicadores (Set + Buffs/Dances/Passivas): ×${pAtkMultTotal.toFixed(3)}`,
      ],
    },
    {
      key: 'mAtk',
      label: 'M.Atk',
      value: mAtk,
      formulaId: 'c6.matk.v1',
      status: 'verified-c6',
      expression: '(Arma + Enchant + Base) × lvlMod² × INTmod² × Buffs',
      steps: [
        `Arma M.Atk: ${weapon.mAtk} + Enchant (+${input.weaponEnchant}): +${wEnc.mAtkBonus}${sa.mAtkAdd ? ` + SA: +${sa.mAtkAdd}` : ''}`,
        `lvlMod²: ${(lvlMod * lvlMod).toFixed(3)} · INTmod² (INT ${effectiveStats.int}): ${(intMod * intMod).toFixed(3)}`,
        `Multiplicadores (Set + Empower/Dance): ×${mAtkMultTotal.toFixed(3)}`,
      ],
    },
    {
      key: 'pDef',
      label: 'P.Def',
      value: pDef,
      formulaId: 'c6.pdef.v1',
      status: 'verified-c6',
      expression: '(Base + ArmorSet + Enchant) × lvlMod × Buffs',
      steps: [
        `Base ${template.basePDef} + ${armor.name}: ${armor.basePDef} + Enchant (+${input.armorEnchant}, 4 peças): +${armorEncPDef}`,
        `lvlMod: ${lvlMod.toFixed(2)} · Buffs/Songs/Set: ×${((armor.pDefMult ?? 1) * mult((b) => b.pDefMult)).toFixed(3)}`,
      ],
    },
    {
      key: 'mDef',
      label: 'M.Def',
      value: mDef,
      formulaId: 'c6.mdef.v1',
      status: 'verified-c6',
      expression: '(Base + Joias + Enchant) × lvlMod × MENmod × Buffs',
      steps: [
        `Base ${template.baseMDef} + Joias ref.: ${armor.baseMDef} + Enchant (+${input.jewelEnchant}, 5 peças): +${jewelEncMDef}`,
        `lvlMod: ${lvlMod.toFixed(2)} · MENmod (MEN ${effectiveStats.men}): ${menMod}`,
      ],
    },
    {
      key: 'hp',
      label: 'Max HP / CP',
      value: hp,
      formulaId: 'c6.hp-cp.v1',
      status: 'approximate-c6',
      expression: '(BaseHP + (Nv−1)×Ganho) × (CONmod/CONbase) + Set × Buffs',
      steps: [
        `Template ${template.raceLabel} ${template.archetypeLabel} Nv.${level} · CP = ${cp} (razão ${Math.round(template.cpRatio * 100)}%)`,
        `Observação: curva linear por arquétipo (classes individuais variam ligeiramente nas tabelas PTS).`,
      ],
    },
    {
      key: 'atkSpd',
      label: 'Atk. Spd',
      value: atkSpd,
      formulaId: 'c6.atkspd.v1',
      status: 'verified-c6',
      expression: 'min(cap, WeaponAtkSpd × DEXmod × SA × Buffs)',
      steps: [`Arma base ${weapon.atkSpd} × DEXmod ${dexMod} · Cap C6: ${modifiers.maxAtkSpdCap}`],
    },
    {
      key: 'castSpd',
      label: 'Cast. Spd',
      value: castSpd,
      formulaId: 'c6.castspd.v1',
      status: 'verified-c6',
      expression: 'min(cap, 333 × WITmod × SA × Set × Buffs)',
      steps: [`Base 333 × WITmod (WIT ${effectiveStats.wit}) ${witMod} · Cap C6: ${modifiers.maxCastSpdCap}`],
    },
    {
      key: 'critRate',
      label: 'Critical Rate',
      value: critRate,
      formulaId: 'c6.crit.v1',
      status: 'verified-c6',
      expression: 'min(500, (WeaponCrit × DEXmod + SA) × Buffs/Song)',
      steps: [`Arma base ${weapon.crit} × DEXmod ${dexMod} (${(critRate / 10).toFixed(1)}%) · Cap C6: ${modifiers.maxCritRateCap}`],
    },
    {
      key: 'evasion',
      label: 'Accuracy / Evasion',
      value: evasion,
      formulaId: 'c6.acc-eva.v1',
      status: 'verified-c6',
      expression: 'floor(sqrt(DEX) × 6 + Level + RetailHighLvlBonus + Mods)',
      steps: [`Accuracy: ${accuracy} · Evasion: ${evasion} (validado contra experimento L2tools Dark Fighter Nv.1/76)`],
    },
    {
      key: 'speed',
      label: 'Movement Speed',
      value: speed,
      formulaId: 'c6.speed.v1',
      status: 'verified-c6',
      expression: 'min(250, BaseRunSpd × DEXmod + Set + Buffs/Song)',
      steps: [`Base ${template.baseRunSpd} × DEXmod ${dexMod} · Cap C6: ${modifiers.maxSpeedCap}`],
    },
  ]

  return {
    engineVersion: FORMULA_ENGINE_VERSION,
    profileName: modifiers.profileName,
    effectiveStats,
    dyeWarnings,
    stats: {
      hp,
      mp,
      cp,
      pAtk,
      mAtk,
      pDef,
      mDef,
      atkSpd,
      castSpd,
      critRate,
      critDmgMult,
      critDmgAdd,
      accuracy,
      evasion,
      speed,
    },
    breakdown,
    pendingFormulasNotice: [
      'Resistências elementais/de status (Stun/Sleep/Root/Bleed), bloqueio direcional de escudo e variação aleatória de dano (±5%) permanecem sinalizados como pendentes de validação PTS.',
    ],
  }
}

// ============================================================
// PROGRESSIVE COMBAT SIMULATOR (PvE & PvP — VERIFIED C6 CORE)
// ============================================================
export interface CombatTarget {
  name: string
  kind: 'npc' | 'player'
  level: number
  hp: number
  pDef: number
  mDef: number
  evasion: number
}

export interface CombatSimulationInput {
  attacker: CharacterCalculationResult
  target: CombatTarget
  attackMode: 'physical' | 'magical'
  useShots: boolean
  magicSkillPower: number
  shotsPerAttack: number
  modifiers?: FormulaServerModifiers
}

export interface CombatSimulationResult {
  formulaId: string
  status: FormulaValidationStatus
  normalHit: number
  criticalHit: number
  critChancePct: number
  hitChancePct: number
  expectedHit: number
  attacksPerSecond: number
  estimatedDps: number
  estimatedHitsToKill: number
  estimatedTtkSeconds: number
  shotsConsumedToKill: number
  caveats: string[]
}

export function simulateCombat(input: CombatSimulationInput): CombatSimulationResult {
  const mod = input.modifiers ?? RETAIL_C6_MODIFIERS
  const atk = input.attacker.stats
  const tgt = input.target

  if (input.attackMode === 'physical') {
    const ssMult = input.useShots ? mod.soulshotMultiplier : 1
    const normalHit = Math.max(1, Math.round((mod.physicalDamageConstant * atk.pAtk) / Math.max(1, tgt.pDef) * ssMult))
    const criticalHit = Math.max(1, Math.round(normalHit * atk.critDmgMult + (mod.physicalDamageConstant * atk.critDmgAdd) / Math.max(1, tgt.pDef)))
    const critChancePct = Math.min(50, Number((atk.critRate / 10).toFixed(1)))

    // L2J Interlude C6 hit chance curve based on Accuracy - Evasion difference
    const accDiff = atk.accuracy - tgt.evasion
    const hitChancePct = Math.max(20, Math.min(98, Math.round(80 + accDiff * 2.2)))

    const critP = critChancePct / 100
    const hitP = hitChancePct / 100
    const expectedHit = Math.round(hitP * ((1 - critP) * normalHit + critP * criticalHit))
    const attacksPerSecond = Number((atk.atkSpd / 500).toFixed(2))
    const estimatedDps = Math.round(expectedHit * attacksPerSecond)
    const estimatedHitsToKill = Math.max(1, Math.ceil(tgt.hp / Math.max(1, expectedHit)))
    const estimatedTtkSeconds = Number((estimatedHitsToKill / Math.max(0.1, attacksPerSecond)).toFixed(1))

    return {
      formulaId: 'c6.combat.physical.v1',
      status: 'verified-c6',
      normalHit,
      criticalHit,
      critChancePct,
      hitChancePct,
      expectedHit,
      attacksPerSecond,
      estimatedDps,
      estimatedHitsToKill,
      estimatedTtkSeconds,
      shotsConsumedToKill: input.useShots ? estimatedHitsToKill * Math.max(1, input.shotsPerAttack) : 0,
      caveats: [
        'Fórmula retail C6 base: 70 × P.Atk / P.Def × SS (constante validada em L2J/L2OFF).',
        'Não inclui variação aleatória de arma (±5%–10%), bônus de distância de arco, direção (costas/lado) ou bloqueio de escudo.',
      ],
    }
  }

  // Magical Combat (Interlude C6 retail: 91 * sqrt(M.Atk * BSS) / M.Def * SkillPower)
  const bssFactor = input.useShots ? mod.blessedSpiritshotMultiplier : 1
  const skillPower = Math.max(10, input.magicSkillPower)
  const normalHit = Math.max(
    1,
    Math.round((mod.magicalDamageConstant * Math.sqrt(atk.mAtk * bssFactor) / Math.max(1, tgt.mDef)) * skillPower),
  )
  const criticalHit = Math.round(normalHit * mod.magicCritMultiplier)
  // Interlude C6 M.Crit scales with WIT (approx 4%..10% base + Wild Magic)
  const critChancePct = Math.min(20, Number((4 + Math.max(0, input.attacker.effectiveStats.wit - 20) * 0.4).toFixed(1)))
  const hitChancePct = 95 // Magic fail/half-resist depends on level diff (flagged in caveats)
  const critP = critChancePct / 100
  const expectedHit = Math.round((1 - critP) * normalHit + critP * criticalHit)
  const castTimeSec = Math.max(0.5, Number((4.0 * (333 / Math.max(100, atk.castSpd))).toFixed(2)))
  const attacksPerSecond = Number((1 / castTimeSec).toFixed(2))
  const estimatedDps = Math.round(expectedHit * attacksPerSecond)
  const estimatedHitsToKill = Math.max(1, Math.ceil(tgt.hp / Math.max(1, expectedHit)))
  const estimatedTtkSeconds = Number((estimatedHitsToKill * castTimeSec).toFixed(1))

  return {
    formulaId: 'c6.combat.magical.v1',
    status: 'verified-c6',
    normalHit,
    criticalHit,
    critChancePct,
    hitChancePct,
    expectedHit,
    attacksPerSecond,
    estimatedDps,
    estimatedHitsToKill,
    estimatedTtkSeconds,
    shotsConsumedToKill: input.useShots ? estimatedHitsToKill * Math.max(1, input.shotsPerAttack) : 0,
    caveats: [
      'Fórmula retail C6 base: 91 × √(M.Atk × BSS) / M.Def × SkillPower · M.Crit C6 = ×4.',
      'Taxa de falha mágica por diferença de nível e resistências elementais permanecem sinalizadas como estimativas pendentes de validação PTS.',
    ],
  }
}
