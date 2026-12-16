/**
 * KAOS Soul Crystal Planner — Progressão Interlude C6 (Estágios 0 → 13)
 *
 * Validado contra:
 * - L2Tools Public OpenAPI 3.1 (/api/v1/interlude/tools/soul-crystal?npcId=29022 — Zaken 10→11 e 11→12 100% full party)
 * - Database SQLite local (l2_npcs / aCis Interlude C6)
 * - Regras oficiais de Special Abilities e Gemstones Interlude C6
 */

export type SoulCrystalAbsorbRule = 'last-hit-chance' | 'one-random-party-member' | 'full-party-100'

export interface SoulCrystalStageEntry {
  fromStage: number
  toStage: number
  weaponGrades: Array<'C' | 'B' | 'A' | 'S'>
  rule: SoulCrystalAbsorbRule
  ruleLabel: string
  chanceLabel: string
  recommendedTargets: Array<{
    npcId: number
    name: string
    level: number
    location: string
    kind: 'Monster' | 'Raid Boss' | 'Epic Boss'
    verifiedSource: string
  }>
  notes: string
}

export interface SaGemstoneRequirement {
  grade: 'C' | 'B' | 'A' | 'S'
  tierLabel: string
  requiredStage: number
  gemstoneGrade: 'Gemstone C' | 'Gemstone B' | 'Gemstone A' | 'Gemstone S'
  gemstoneQtyRange: string
  npcInstaller: string
  exampleWeapons: string[]
}

export const SOUL_CRYSTAL_STAGES_C6: SoulCrystalStageEntry[] = [
  {
    fromStage: 0,
    toStage: 5,
    weaponGrades: ['C'],
    rule: 'last-hit-chance',
    ruleLabel: 'Último golpe (chance por abate)',
    chanceLabel: 'Variável por monstro (não-determinístico)',
    recommendedTargets: [
      { npcId: 20583, name: 'Timak Orc', level: 40, location: 'Timak Outpost (Oren)', kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
      { npcId: 20641, name: 'Harit Lizardman', level: 50, location: 'Forest of Mirrors', kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
    ],
    notes: 'Requer apenas 1 Soul Crystal no inventário e ativação da skill do cristal antes do abate.',
  },
  {
    fromStage: 5,
    toStage: 10,
    weaponGrades: ['C', 'B'],
    rule: 'last-hit-chance',
    ruleLabel: 'Último golpe (chance; risco de quebra em mobs específicos)',
    chanceLabel: 'Chance verificada por tabela do NPC',
    recommendedTargets: [
      { npcId: 20674, name: 'Doom Knight', level: 65, location: 'Devastated Castle / Forbidden Gateway', kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
      { npcId: 20829, name: 'Platinum Tribe Archer', level: 68, location: 'Tower of Insolence', kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
      { npcId: 20245, name: 'Malruk Knight', level: 63, location: "Antharas' Lair", kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
    ],
    notes: 'Estágio 10 é o máximo obtido em monstros comuns (exceto Tyrannosaurus para 11→12).',
  },
  {
    fromStage: 10,
    toStage: 11,
    weaponGrades: ['A'],
    rule: 'full-party-100',
    ruleLabel: 'Full Party (100% em Bosses elegíveis; 1 aleatório em RBs menores)',
    chanceLabel: '100% (Zaken) / 1 membro aleatório em RBs 60–75',
    recommendedTargets: [
      { npcId: 29022, name: 'Zaken', level: 60, location: "Devil's Isle", kind: 'Epic Boss', verifiedSource: 'L2Tools OpenAPI v1 (IL-REF-2026.08.1) + SQLite' },
      { npcId: 25338, name: 'Anakazel', level: 78, location: 'Dimensional Rift (Hero)', kind: 'Raid Boss', verifiedSource: 'aCis Interlude C6' },
      { npcId: 25202, name: 'Krokian Padisha Sobekk', level: 74, location: 'Field of Whispers', kind: 'Raid Boss', verifiedSource: 'aCis Interlude C6' },
    ],
    notes: 'IDs de resultado estágio 11: Red 5577, Green 5578, Blue 5579 (confirmado via OpenAPI L2Tools).',
  },
  {
    fromStage: 11,
    toStage: 12,
    weaponGrades: ['A'],
    rule: 'full-party-100',
    ruleLabel: 'Full Party (100% em Zaken/Anakazel/Ember; chance em Tyrannosaurus)',
    chanceLabel: '100% (Zaken) / Chance baixa em Tyrannosaurus',
    recommendedTargets: [
      { npcId: 29022, name: 'Zaken', level: 60, location: "Devil's Isle", kind: 'Epic Boss', verifiedSource: 'L2Tools OpenAPI v1 (IL-REF-2026.08.1) + SQLite' },
      { npcId: 25319, name: 'Ember', level: 85, location: 'Forge of the Gods (Lower)', kind: 'Raid Boss', verifiedSource: 'aCis Interlude C6' },
      { npcId: 22215, name: 'Tyrannosaurus', level: 87, location: 'Primeval Isle', kind: 'Monster', verifiedSource: 'aCis Interlude C6' },
    ],
    notes: 'IDs de resultado estágio 12: Red 5580, Green 5581, Blue 5582 (confirmado via OpenAPI L2Tools).',
  },
  {
    fromStage: 12,
    toStage: 13,
    weaponGrades: ['S'],
    rule: 'full-party-100',
    ruleLabel: 'Full Party em Epic Bosses (Baium / Antharas / Valakas / Frintezza)',
    chanceLabel: '100% Full Party (Antharas/Valakas) · Chance alta/Full Party (Baium)',
    recommendedTargets: [
      { npcId: 29020, name: 'Baium', level: 75, location: 'Tower of Insolence 14F', kind: 'Epic Boss', verifiedSource: 'aCis Interlude C6 + SQLite' },
      { npcId: 29019, name: 'Antharas', level: 79, location: "Lair of Antharas", kind: 'Epic Boss', verifiedSource: 'aCis Interlude C6 + SQLite' },
      { npcId: 29028, name: 'Valakas', level: 85, location: 'Forge of the Gods (Hall of Flames)', kind: 'Epic Boss', verifiedSource: 'aCis Interlude C6 + SQLite' },
      { npcId: 29047, name: 'Scarlet van Halisha', level: 85, location: 'Imperial Tomb (Frintezza)', kind: 'Epic Boss', verifiedSource: 'aCis Interlude C6 + SQLite' },
    ],
    notes: 'Obrigatório para Special Abilities de todas as armas S-Grade (Draconic Bow, Arcana Mace, Forgotten Blade, Angel Slayer).',
  },
]

export const SA_GEMSTONE_TABLE_C6: SaGemstoneRequirement[] = [
  {
    grade: 'C',
    tierLabel: 'Armas C-Grade (Low / Mid / Top)',
    requiredStage: 7,
    gemstoneGrade: 'Gemstone C',
    gemstoneQtyRange: '97 – 555 Gemstones C',
    npcInstaller: 'Blacksmith de Cidade (Giran / Aden)',
    exampleWeapons: ["Homunkulus's Sword (Acumen · Stage 7)", 'Eminence Bow (Cheap Shot · Stage 8)'],
  },
  {
    grade: 'B',
    tierLabel: 'Armas B-Grade (Low / Top)',
    requiredStage: 10,
    gemstoneGrade: 'Gemstone B',
    gemstoneQtyRange: '175 – 339 Gemstones B',
    npcInstaller: 'Blacksmith de Cidade (Giran / Aden)',
    exampleWeapons: ['Sword of Valhalla (Acumen · Stage 10)', 'Bow of Peril (Quick Recovery · Stage 10)'],
  },
  {
    grade: 'A',
    tierLabel: 'Armas A-Grade (Low / Mid / Top)',
    requiredStage: 12,
    gemstoneGrade: 'Gemstone A',
    gemstoneQtyRange: '147 – 285 Gemstones A',
    npcInstaller: 'Blacksmith of Mammon (Catacumbas / Necrópoles)',
    exampleWeapons: ['Sword of Miracles (Acumen · Stage 11)', 'Soul Bow (Quick Recovery · Stage 12)', 'Tallum Blade (Haste · Stage 11)'],
  },
  {
    grade: 'S',
    tierLabel: 'Armas S-Grade (Todas)',
    requiredStage: 13,
    gemstoneGrade: 'Gemstone S',
    gemstoneQtyRange: '82 Gemstones S',
    npcInstaller: 'Blacksmith of Mammon (Catacumbas / Necrópoles)',
    exampleWeapons: ['Draconic Bow (Focus · Stage 13)', 'Arcana Mace (Acumen · Stage 13)', 'Forgotten Blade (Haste/Health/Focus · Stage 13)'],
  },
]

export function getSoulCrystalPath(currentStage: number, targetStage: number): SoulCrystalStageEntry[] {
  const from = Math.max(0, Math.min(12, Math.floor(currentStage)))
  const to = Math.max(from + 1, Math.min(13, Math.floor(targetStage)))
  return SOUL_CRYSTAL_STAGES_C6.filter((entry) => entry.toStage > from && entry.fromStage < to)
}
