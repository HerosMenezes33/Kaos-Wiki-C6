import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import classPortraitsBundle from '../../data/class-portraits-c6.json'
import { CLASS_TRANSFER_REQUIREMENTS } from '../../data/classRequirementsC6'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import type { ApiClassRow } from '../../lib/kaosApiClient'

type PortraitEntry = {
  src: string
  sourceType: 'individual' | 'race-fallback'
  className: string
  originalFile: string | null
}
const CLASS_PORTRAITS = (classPortraitsBundle.portraits || {}) as Record<string, PortraitEntry>

/**
 * KAOS Class Tree & Skills Standard — Interlude C6 (89 Classes, 5 Races, 4 Blocks)
 * Primary view of /skills: horizontal evolutionary tree with 32x32 icons, Lv. 1 / 20 / 40 / 76
 * stage alignment, Gray/Blue/Green/Gold tier coding, full-lineage hover highlight, contextual
 * character preview card (local race portraits, zero hotlinks), and smart accent-insensitive search.
 */

const CLASS_SKILL_ICON: Record<number, { skillId: number; icon: string }> = {
  // Human Fighter (0)
  0: { skillId: 3, icon: 'skill0003.png' },
  1: { skillId: 77, icon: 'skill0077.png' },
  2: { skillId: 1, icon: 'skill0001.png' },
  3: { skillId: 48, icon: 'skill0048.png' },
  88: { skillId: 345, icon: 'skill0345.png' },
  89: { skillId: 347, icon: 'skill0347.png' },
  4: { skillId: 110, icon: 'skill0110.png' },
  5: { skillId: 49, icon: 'skill0049.png' },
  6: { skillId: 283, icon: 'skill0283.png' },
  90: { skillId: 350, icon: 'skill0350.png' },
  91: { skillId: 351, icon: 'skill0351.png' },
  7: { skillId: 16, icon: 'skill0016.png' },
  8: { skillId: 263, icon: 'skill0263.png' },
  9: { skillId: 101, icon: 'skill0101.png' },
  93: { skillId: 344, icon: 'skill0344.png' },
  92: { skillId: 343, icon: 'skill0343.png' },
  // Human Mystic (10)
  10: { skillId: 1177, icon: 'skill1177.png' },
  11: { skillId: 1220, icon: 'skill1220.png' },
  12: { skillId: 1230, icon: 'skill1230.png' },
  13: { skillId: 1148, icon: 'skill1148.png' },
  14: { skillId: 1276, icon: 'skill1276.png' },
  94: { skillId: 1339, icon: 'skill1339.png' },
  95: { skillId: 1343, icon: 'skill1343.png' },
  96: { skillId: 1346, icon: 'skill1346.png' },
  15: { skillId: 1011, icon: 'skill1011.png' },
  16: { skillId: 1217, icon: 'skill1217.png' },
  17: { skillId: 1240, icon: 'skill1240.png' },
  97: { skillId: 1353, icon: 'skill1353.png' },
  98: { skillId: 1356, icon: 'skill1356.png' },
  // Elven Fighter (18)
  18: { skillId: 3, icon: 'skill0003.png' },
  19: { skillId: 110, icon: 'skill0110.png' },
  20: { skillId: 10, icon: 'skill0010.png' },
  21: { skillId: 267, icon: 'skill0267.png' },
  99: { skillId: 352, icon: 'skill0352.png' },
  100: { skillId: 349, icon: 'skill0349.png' },
  22: { skillId: 56, icon: 'skill0056.png' },
  23: { skillId: 263, icon: 'skill0263.png' },
  24: { skillId: 101, icon: 'skill0101.png' },
  101: { skillId: 344, icon: 'skill0344.png' },
  102: { skillId: 343, icon: 'skill0343.png' },
  // Elven Mystic (25)
  25: { skillId: 1177, icon: 'skill1177.png' },
  26: { skillId: 1235, icon: 'skill1235.png' },
  27: { skillId: 1235, icon: 'skill1235.png' },
  28: { skillId: 1277, icon: 'skill1277.png' },
  103: { skillId: 1340, icon: 'skill1340.png' },
  104: { skillId: 1347, icon: 'skill1347.png' },
  29: { skillId: 1013, icon: 'skill1013.png' },
  30: { skillId: 1013, icon: 'skill1013.png' },
  105: { skillId: 1355, icon: 'skill1355.png' },
  // Dark Elf Fighter (31)
  31: { skillId: 3, icon: 'skill0003.png' },
  32: { skillId: 110, icon: 'skill0110.png' },
  33: { skillId: 22, icon: 'skill0022.png' },
  34: { skillId: 271, icon: 'skill0271.png' },
  106: { skillId: 353, icon: 'skill0353.png' },
  107: { skillId: 365, icon: 'skill0365.png' },
  35: { skillId: 16, icon: 'skill0016.png' },
  36: { skillId: 263, icon: 'skill0263.png' },
  37: { skillId: 101, icon: 'skill0101.png' },
  108: { skillId: 344, icon: 'skill0344.png' },
  109: { skillId: 343, icon: 'skill0343.png' },
  // Dark Elf Mystic (38)
  38: { skillId: 1177, icon: 'skill1177.png' },
  39: { skillId: 1239, icon: 'skill1239.png' },
  40: { skillId: 1239, icon: 'skill1239.png' },
  41: { skillId: 1278, icon: 'skill1278.png' },
  110: { skillId: 1341, icon: 'skill1341.png' },
  111: { skillId: 1348, icon: 'skill1348.png' },
  42: { skillId: 1268, icon: 'skill1268.png' },
  43: { skillId: 1303, icon: 'skill1303.png' },
  112: { skillId: 1357, icon: 'skill1357.png' },
  // Orc Fighter (44) & Mystic (49)
  44: { skillId: 3, icon: 'skill0003.png' },
  45: { skillId: 176, icon: 'skill0176.png' },
  46: { skillId: 176, icon: 'skill0176.png' },
  113: { skillId: 362, icon: 'skill0362.png' },
  47: { skillId: 50, icon: 'skill0050.png' },
  48: { skillId: 284, icon: 'skill0284.png' },
  114: { skillId: 346, icon: 'skill0346.png' },
  49: { skillId: 1090, icon: 'skill1090.png' },
  50: { skillId: 1007, icon: 'skill1007.png' },
  51: { skillId: 1283, icon: 'skill1283.png' },
  52: { skillId: 1362, icon: 'skill1362.png' },
  115: { skillId: 1365, icon: 'skill1365.png' },
  116: { skillId: 1363, icon: 'skill1363.png' },
  // Dwarf Fighter (53)
  53: { skillId: 254, icon: 'skill0254.png' },
  54: { skillId: 254, icon: 'skill0254.png' },
  55: { skillId: 42, icon: 'skill0042.png' },
  117: { skillId: 348, icon: 'skill0348.png' },
  56: { skillId: 172, icon: 'skill0172.png' },
  57: { skillId: 25, icon: 'skill0025.png' },
  118: { skillId: 362, icon: 'skill0362.png' },
}

export interface ClassSpecMeta {
  roles: string[]
  summaryPt: string
  summaryEn: string
}

export const CLASS_SPEC_META: Record<number, ClassSpecMeta> = {
  // Human Fighter
  0: { roles: ['Fighter', 'Melee', 'Warrior'], summaryPt: 'Guerreiro base versátil', summaryEn: 'Versatile base fighter' },
  1: { roles: ['Fighter', 'Warrior', 'Melee'], summaryPt: 'Combatente corpo a corpo', summaryEn: 'Melee combat specialist' },
  2: { roles: ['Fighter', 'Duelist', 'Melee'], summaryPt: 'Duelista de lâminas duplas', summaryEn: 'Dual-sword melee duelist' },
  3: { roles: ['Fighter', 'AoE', 'Polearm'], summaryPt: 'Especialista em lança e AoE', summaryEn: 'Polearm AoE fighter' },
  88: { roles: ['Fighter', 'Duelist', 'Melee'], summaryPt: 'Mestre em combate PvP 1v1', summaryEn: 'Master 1v1 PvP duelist' },
  89: { roles: ['Fighter', 'AoE', 'Polearm'], summaryPt: 'Comandante de guerra em área', summaryEn: 'AoE war commander' },
  4: { roles: ['Tank', 'Shield'], summaryPt: 'Cavaleiro defensivo de escudo', summaryEn: 'Defensive shield knight' },
  5: { roles: ['Tank', 'Paladin', 'Shield'], summaryPt: 'Tank sagrado de alta defesa', summaryEn: 'Holy defensive tank' },
  6: { roles: ['Tank', 'Summoner', 'Shield'], summaryPt: 'Tank sombrio com Pantera', summaryEn: 'Dark tank with Panther' },
  90: { roles: ['Tank', 'Shield'], summaryPt: 'Tank supremo com aura sagrada', summaryEn: 'Supreme holy aura tank' },
  91: { roles: ['Tank', 'Shield', 'Debuff'], summaryPt: 'Tank ofensivo com reflexo', summaryEn: 'Offensive reflect tank' },
  7: { roles: ['Dagger', 'Archer', 'DPS'], summaryPt: 'Ladino ágil de arco ou adaga', summaryEn: 'Agile bow/dagger rogue' },
  8: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Assassino de críticos fatais', summaryEn: 'Lethal critical assassin' },
  9: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Arqueiro de alto alcance e stun', summaryEn: 'High-range stun archer' },
  93: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Mestre em golpes letais', summaryEn: 'Master of lethal blows' },
  92: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Atirador de precisão em PvP', summaryEn: 'Precision PvP sniper' },
  // Human Mystic
  10: { roles: ['Mage', 'Mystic'], summaryPt: 'Mago iniciante equilibrado', summaryEn: 'Balanced base mystic' },
  11: { roles: ['Mage', 'Nuker'], summaryPt: 'Mago elemental ofensivo', summaryEn: 'Offensive elemental wizard' },
  12: { roles: ['Mage', 'Nuker', 'Fire'], summaryPt: 'Nuker elemental de fogo', summaryEn: 'Fire elemental nuker' },
  13: { roles: ['Mage', 'Nuker', 'Debuff', 'Summoner'], summaryPt: 'Mago sombrio de maldições', summaryEn: 'Dark curses & undead mage' },
  14: { roles: ['Summoner', 'Mage', 'Support'], summaryPt: 'Invocador de gatos e buffs', summaryEn: 'Cat summoner & party buffs' },
  94: { roles: ['Mage', 'Nuker', 'Fire'], summaryPt: 'Arquimago de explosão em área', summaryEn: 'AoE fire archmage' },
  95: { roles: ['Mage', 'Nuker', 'Debuff'], summaryPt: 'Mestre das trevas e debuffs', summaryEn: 'Master of dark debuffs' },
  96: { roles: ['Summoner', 'Mage', 'Support'], summaryPt: 'Invocador de elite para party', summaryEn: 'Elite party summoner' },
  15: { roles: ['Healer', 'Support'], summaryPt: 'Clérigo de cura e proteção', summaryEn: 'Healing & protection cleric' },
  16: { roles: ['Healer', 'Support'], summaryPt: 'Curandeiro principal de party', summaryEn: 'Primary party healer' },
  17: { roles: ['Support', 'Buffer'], summaryPt: 'Buffer essencial de atributos', summaryEn: 'Essential stat buffer' },
  97: { roles: ['Healer', 'Support'], summaryPt: 'Curandeiro supremo em massa', summaryEn: 'Supreme mass healer' },
  98: { roles: ['Support', 'Buffer'], summaryPt: 'Buffer avançado com Prophecy', summaryEn: 'Advanced Prophecy buffer' },
  // Elf Fighter
  18: { roles: ['Fighter', 'Melee'], summaryPt: 'Guerreiro élfico de alta agilidade', summaryEn: 'High-agility elven fighter' },
  19: { roles: ['Tank', 'Support'], summaryPt: 'Cavaleiro élfico defensivo', summaryEn: 'Defensive elven knight' },
  20: { roles: ['Tank', 'Shield'], summaryPt: 'Tank com cubics defensivos', summaryEn: 'Tank with defensive cubics' },
  21: { roles: ['Support', 'Buffer', 'Song'], summaryPt: 'Cantor de Songs defensivas', summaryEn: 'Defensive Song support' },
  99: { roles: ['Tank', 'Shield'], summaryPt: 'Guardião élfico de escudos', summaryEn: 'Elven shield guardian' },
  100: { roles: ['Support', 'Buffer', 'Song'], summaryPt: 'Mestre das Songs de party', summaryEn: 'Master of party Songs' },
  22: { roles: ['Dagger', 'Archer'], summaryPt: 'Batedor élfico veloz', summaryEn: 'Swift elven scout' },
  23: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Adaga de altíssima evasão', summaryEn: 'High-evasion dagger' },
  24: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Arqueiro de ataque ultra rápido', summaryEn: 'Rapid-fire archer' },
  101: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Assassino veloz de críticos', summaryEn: 'Swift critical assassin' },
  102: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Sentinela de velocidade extrema', summaryEn: 'High-speed sentinel archer' },
  // Elf Mystic
  25: { roles: ['Mage', 'Mystic'], summaryPt: 'Místico élfico de cast rápido', summaryEn: 'Fast-cast elven mystic' },
  26: { roles: ['Mage', 'Nuker'], summaryPt: 'Mago de água e velocidade', summaryEn: 'Water & speed wizard' },
  27: { roles: ['Mage', 'Nuker', 'Water'], summaryPt: 'Nuker de cast mais rápido', summaryEn: 'Fastest-casting water nuker' },
  28: { roles: ['Summoner', 'Mage'], summaryPt: 'Invocador de unicórnios', summaryEn: 'Unicorn summoner' },
  103: { roles: ['Mage', 'Nuker', 'Water'], summaryPt: 'Mestre em ataques de gelo', summaryEn: 'Master of ice vortexes' },
  104: { roles: ['Summoner', 'Mage'], summaryPt: 'Invocador elemental avançado', summaryEn: 'Advanced elemental summoner' },
  29: { roles: ['Healer', 'Support'], summaryPt: 'Oráculo de cura e recarga MP', summaryEn: 'Healing & MP recharge oracle' },
  30: { roles: ['Healer', 'Support', 'Buffer'], summaryPt: 'Suporte de MP e cura rápida', summaryEn: 'MP recharge & fast heal support' },
  105: { roles: ['Healer', 'Support', 'Buffer'], summaryPt: 'Suporte com Prophecy of Water', summaryEn: 'Prophecy of Water support' },
  // Dark Elf Fighter
  31: { roles: ['Fighter', 'Melee'], summaryPt: 'Guerreiro de alto poder físico', summaryEn: 'High-power dark fighter' },
  32: { roles: ['Tank', 'Support'], summaryPt: 'Cavaleiro das sombras', summaryEn: 'Shadow knight' },
  33: { roles: ['Tank', 'Shield', 'Debuff'], summaryPt: 'Tank com cubics ofensivos', summaryEn: 'Offensive cubic tank' },
  34: { roles: ['Support', 'Buffer', 'Dance'], summaryPt: 'Dançarino de Dances ofensivas', summaryEn: 'Offensive Dance support' },
  106: { roles: ['Tank', 'Shield', 'Debuff'], summaryPt: 'Templário sombrio de debuffs', summaryEn: 'Dark debuff templar' },
  107: { roles: ['Support', 'Buffer', 'Dance'], summaryPt: 'Mestre das Dances de combate', summaryEn: 'Master of combat Dances' },
  35: { roles: ['Dagger', 'Archer'], summaryPt: 'Assassino de alto dano crítico', summaryEn: 'High-crit dark assassin' },
  36: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Adaga de maior dano explosivo', summaryEn: 'Highest burst dagger' },
  37: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Arqueiro de maior P.Atk bruto', summaryEn: 'Highest raw P.Atk archer' },
  108: { roles: ['Dagger', 'DPS', 'Assassin'], summaryPt: 'Caçador letal nas sombras', summaryEn: 'Lethal shadow hunter' },
  109: { roles: ['Archer', 'DPS', 'Ranged'], summaryPt: 'Atirador sombrio de alto burst', summaryEn: 'High-burst shadow sniper' },
  // Dark Elf Mystic
  38: { roles: ['Mage', 'Mystic'], summaryPt: 'Místico de alto M.Atk', summaryEn: 'High M.Atk dark mystic' },
  39: { roles: ['Mage', 'Nuker'], summaryPt: 'Mago de vento e magia negra', summaryEn: 'Wind & dark wizard' },
  40: { roles: ['Mage', 'Nuker', 'Wind'], summaryPt: 'Nuker de maior M.Atk do C6', summaryEn: 'Highest M.Atk nuker in C6' },
  41: { roles: ['Summoner', 'Mage'], summaryPt: 'Invocador sombrio de alto DPS', summaryEn: 'High-DPS dark summoner' },
  110: { roles: ['Mage', 'Nuker', 'Wind'], summaryPt: 'Mestre das tempestades', summaryEn: 'Master of wind storms' },
  111: { roles: ['Summoner', 'Mage'], summaryPt: 'Mestre invocador espectral', summaryEn: 'Spectral master summoner' },
  42: { roles: ['Support', 'Healer', 'Buffer'], summaryPt: 'Suporte de Vampiric e Empower', summaryEn: 'Vampiric & Empower support' },
  43: { roles: ['Support', 'Buffer', 'Healer'], summaryPt: 'Buffer essencial para magos e melee', summaryEn: 'Essential mage & melee buffer' },
  112: { roles: ['Support', 'Buffer', 'Healer'], summaryPt: 'Suporte com Prophecy of Wind', summaryEn: 'Prophecy of Wind support' },
  // Orc
  44: { roles: ['Fighter', 'Melee'], summaryPt: 'Guerreiro de altíssimo HP', summaryEn: 'High-HP orc fighter' },
  45: { roles: ['Fighter', 'Melee'], summaryPt: 'Invasor de armas pesadas', summaryEn: 'Heavy-weapon raider' },
  46: { roles: ['Fighter', 'DPS', 'AoE'], summaryPt: 'Rei do farm em área com Frenzy', summaryEn: 'AoE Frenzy farming king' },
  113: { roles: ['Fighter', 'DPS', 'AoE'], summaryPt: 'Titã imparável de alto dano', summaryEn: 'Unstoppable high-damage Titan' },
  47: { roles: ['Fighter', 'Melee', 'DPS'], summaryPt: 'Lutador veloz de punhos', summaryEn: 'Fast fist fighter' },
  48: { roles: ['Fighter', 'DPS', 'Melee'], summaryPt: 'Lutador de totens e explosão', summaryEn: 'Totem & burst fist fighter' },
  114: { roles: ['Fighter', 'DPS', 'Melee'], summaryPt: 'Mestre supremo de totens', summaryEn: 'Supreme totem master' },
  49: { roles: ['Mage', 'Support'], summaryPt: 'Místico orc de drenagem', summaryEn: 'Draining orc mystic' },
  50: { roles: ['Support', 'Buffer'], summaryPt: 'Xamã de buffs em grupo', summaryEn: 'Party buff shaman' },
  51: { roles: ['Support', 'Buffer', 'Debuff'], summaryPt: 'Buffer de clã e debuffs em massa', summaryEn: 'Clan buffer & mass debuffs' },
  52: { roles: ['Support', 'Buffer'], summaryPt: 'Buffer completo de party (Chants)', summaryEn: 'Full party Chant buffer' },
  115: { roles: ['Support', 'Buffer', 'Debuff'], summaryPt: 'Dominador de guerras e cercos', summaryEn: 'Siege & war dominator' },
  116: { roles: ['Support', 'Buffer'], summaryPt: 'Suporte de Chant of Victory', summaryEn: 'Chant of Victory buffer' },
  // Dwarf
  53: { roles: ['Fighter', 'Spoiler', 'Crafter'], summaryPt: 'Anão especialista em economia', summaryEn: 'Economy specialist dwarf' },
  54: { roles: ['Spoiler', 'Farm'], summaryPt: 'Coletor de materiais via Spoil', summaryEn: 'Material collector via Spoil' },
  55: { roles: ['Spoiler', 'Farm'], summaryPt: 'Caçador de recompensas e Spoil', summaryEn: 'Bounty & Spoil specialist' },
  117: { roles: ['Spoiler', 'Farm'], summaryPt: 'Mestre em Spoil de alto nível', summaryEn: 'High-level Spoil master' },
  56: { roles: ['Crafter', 'Economy'], summaryPt: 'Artesão de receitas e shots', summaryEn: 'Recipe & shot artisan' },
  57: { roles: ['Crafter', 'Summoner', 'Economy'], summaryPt: 'Ferreiro de equipamentos e Golems', summaryEn: 'Equipment crafter & Golem' },
  118: { roles: ['Crafter', 'Summoner', 'Economy'], summaryPt: 'Mestre forjador de itens S-Grade', summaryEn: 'Master S-Grade crafter' },
}

const RACE_PORTRAIT: Record<string, string> = {
  Human: '/assets/classes/race-human.webp',
  Elf: '/assets/classes/race-elf.webp',
  'Dark Elf': '/assets/classes/race-dark-elf.webp',
  Orc: '/assets/classes/race-orc.webp',
  Dwarf: '/assets/classes/race-dwarf.webp',
}

const SEARCH_SYNONYMS: Record<string, string[]> = {
  tanque: ['tank'],
  curandeiro: ['healer'],
  cura: ['healer'],
  arqueiro: ['archer'],
  arco: ['archer'],
  mago: ['mage', 'nuker'],
  nuker: ['mage', 'nuker'],
  suporte: ['support', 'buffer'],
  buffer: ['buffer', 'support'],
  invocador: ['summoner'],
  adaga: ['dagger', 'assassin'],
  assassino: ['dagger', 'assassin'],
  guerreiro: ['fighter', 'warrior'],
  anao: ['dwarf'],
  anoes: ['dwarf'],
  elfo: ['elf'],
  'elfo negro': ['dark elf'],
  humano: ['human'],
  ferreiro: ['crafter'],
  craft: ['crafter'],
  spoil: ['spoiler'],
}

export function normalizeClassSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

interface TreeNode {
  cls: ApiClassRow
  children: TreeNode[]
}

const TREE_COPY: Record<
  ShortLang,
  {
    fighter: string
    mystic: string
    human: string
    elf: string
    darkElf: string
    orcAndDwarf: string
    orcFighter: string
    orcMystic: string
    dwarfFighter: string
    stageHeaders: [string, string, string, string]
    stageLevels: [string, string, string, string]
    skillsUnit: string
    lineageLabel: string
    clickOpen: string
    openSkillsCta: string
    reqHeading: string
    questGuideLink: string
    matchedSkillLabel: string
    emptyTitle: string
    emptyHint: string
    closePreview: string
  }
> = {
  pt: {
    fighter: 'Fighter',
    mystic: 'Mystic',
    human: 'Human',
    elf: 'Elf',
    darkElf: 'Dark Elf',
    orcAndDwarf: 'Orc & Dwarf',
    orcFighter: 'Orc Fighter',
    orcMystic: 'Orc Mystic',
    dwarfFighter: 'Dwarf Fighter',
    stageHeaders: ['Base', '1ª Profissão', '2ª Profissão', '3ª Profissão'],
    stageLevels: ['Lv. 1', 'Lv. 20', 'Lv. 40', 'Lv. 76'],
    skillsUnit: 'skills C6',
    lineageLabel: 'Linha evolutiva',
    clickOpen: 'Ver habilidades →',
    openSkillsCta: 'Abrir habilidades da classe →',
    reqHeading: 'Requisitos de profissão',
    questGuideLink: 'Guia',
    matchedSkillLabel: 'Skill encontrada',
    emptyTitle: 'Nenhuma classe encontrada para esta pesquisa',
    emptyHint: 'Tente buscar por nome da classe, raça, especialização (Tank, Healer, Archer, Mage, Summoner, Support) ou nome de skill.',
    closePreview: 'Fechar prévia',
  },
  en: {
    fighter: 'Fighter',
    mystic: 'Mystic',
    human: 'Human',
    elf: 'Elf',
    darkElf: 'Dark Elf',
    orcAndDwarf: 'Orc & Dwarf',
    orcFighter: 'Orc Fighter',
    orcMystic: 'Orc Mystic',
    dwarfFighter: 'Dwarf Fighter',
    stageHeaders: ['Base', '1st Class', '2nd Class', '3rd Class'],
    stageLevels: ['Lv. 1', 'Lv. 20', 'Lv. 40', 'Lv. 76'],
    skillsUnit: 'C6 skills',
    lineageLabel: 'Evolution path',
    clickOpen: 'View skills →',
    openSkillsCta: 'Open class skills →',
    reqHeading: 'Profession requirements',
    questGuideLink: 'Guide',
    matchedSkillLabel: 'Matched skill',
    emptyTitle: 'No classes matched your search',
    emptyHint: 'Try searching by class name, race, specialization (Tank, Healer, Archer, Mage, Summoner, Support) or skill name.',
    closePreview: 'Close preview',
  },
  ru: {
    fighter: 'Воин (Fighter)',
    mystic: 'Маг (Mystic)',
    human: 'Люди (Human)',
    elf: 'Эльфы (Elf)',
    darkElf: 'Тёмные эльфы (Dark Elf)',
    orcAndDwarf: 'Орки и Гномы (Orc & Dwarf)',
    orcFighter: 'Орк Воин',
    orcMystic: 'Орк Маг',
    dwarfFighter: 'Гном Воин',
    stageHeaders: ['База', '1-я проф.', '2-я проф.', '3-я проф.'],
    stageLevels: ['Ур. 1', 'Ур. 20', 'Ур. 40', 'Ур. 76'],
    skillsUnit: 'умений C6',
    lineageLabel: 'Линия развития',
    clickOpen: 'Открыть умения →',
    openSkillsCta: 'Открыть умения класса →',
    reqHeading: 'Требования профессии',
    questGuideLink: 'Гайд',
    matchedSkillLabel: 'Найдено умение',
    emptyTitle: 'Классы не найдены',
    emptyHint: 'Попробуйте поиск по классу, расе, роли (Tank, Healer, Archer, Mage, Summoner, Support) или умению.',
    closePreview: 'Закрыть',
  },
  es: {
    fighter: 'Fighter',
    mystic: 'Mystic',
    human: 'Human',
    elf: 'Elf',
    darkElf: 'Dark Elf',
    orcAndDwarf: 'Orc & Dwarf',
    orcFighter: 'Orc Fighter',
    orcMystic: 'Orc Mystic',
    dwarfFighter: 'Dwarf Fighter',
    stageHeaders: ['Base', '1.ª Prof.', '2.ª Prof.', '3.ª Prof.'],
    stageLevels: ['Nv. 1', 'Nv. 20', 'Nv. 40', 'Nv. 76'],
    skillsUnit: 'skills C6',
    lineageLabel: 'Línea evolutiva',
    clickOpen: 'Ver skills →',
    openSkillsCta: 'Abrir habilidades de clase →',
    reqHeading: 'Requisitos de profesión',
    questGuideLink: 'Guía',
    matchedSkillLabel: 'Skill encontrada',
    emptyTitle: 'Ninguna clase coincide con tu búsqueda',
    emptyHint: 'Prueba buscar por clase, raza, especialización (Tank, Healer, Archer, Mage, Summoner, Support) o nombre de skill.',
    closePreview: 'Cerrar vista previa',
  },
}

interface ClassTreeFourBlocksProps {
  classes: ApiClassRow[]
  searchQuery?: string
  activeRace?: string
  activeRole?: string
  matchedSkillClassIds?: Set<number>
  matchedSkillNamesByClassId?: Map<number, string[]>
  onSelectClass: (classId: number) => void
  onNavigate?: (to: string) => void
}

function buildSubtree(
  rootId: number,
  byId: Map<number, ApiClassRow>,
  childrenMap: Map<number, ApiClassRow[]>,
): TreeNode | null {
  const root = byId.get(rootId)
  if (!root) return null
  const kids = (childrenMap.get(rootId) || [])
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((child) => buildSubtree(child.id, byId, childrenMap))
    .filter((n): n is TreeNode => n !== null)
  return { cls: root, children: kids }
}

function collectLineageIds(
  classId: number,
  byId: Map<number, ApiClassRow>,
  childrenMap: Map<number, ApiClassRow[]>,
): Set<number> {
  const set = new Set<number>([classId])
  // Ancestors
  let cur = byId.get(classId)
  while (cur && cur.parent_class_id !== null && cur.parent_class_id !== undefined) {
    set.add(cur.parent_class_id)
    cur = byId.get(cur.parent_class_id)
  }
  // Descendants
  const stack = [...(childrenMap.get(classId) || [])]
  while (stack.length > 0) {
    const next = stack.pop()!
    if (!set.has(next.id)) {
      set.add(next.id)
      for (const ch of childrenMap.get(next.id) || []) stack.push(ch)
    }
  }
  return set
}

function buildLineageChain(
  classId: number,
  byId: Map<number, ApiClassRow>,
  childrenMap: Map<number, ApiClassRow[]>,
): string[] {
  const ancestors: ApiClassRow[] = []
  let cur = byId.get(classId)
  while (cur) {
    ancestors.unshift(cur)
    cur =
      cur.parent_class_id !== null && cur.parent_class_id !== undefined
        ? byId.get(cur.parent_class_id)
        : undefined
  }
  const tail: string[] = ancestors.map((c) => c.name)
  let kids = childrenMap.get(classId) || []
  if (kids.length === 1) {
    let next: ApiClassRow | undefined = kids[0]
    while (next) {
      tail.push(next.name)
      const nk: ApiClassRow[] = childrenMap.get(next.id) || []
      next = nk.length === 1 ? nk[0] : undefined
    }
  } else if (kids.length > 1) {
    tail.push(kids.map((k) => k.name).join(' / '))
  }
  return tail
}

export function ClassTreeFourBlocks({
  classes,
  searchQuery = '',
  activeRace = 'Todas',
  activeRole = 'Todas',
  matchedSkillClassIds,
  matchedSkillNamesByClassId,
  onSelectClass,
  onNavigate,
}: ClassTreeFourBlocksProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const copy = TREE_COPY[lang]

  const [hoveredClassId, setHoveredClassId] = useState<number | null>(null)
  const [previewPos, setPreviewPos] = useState<{ x: number; y: number } | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const previewCardRef = useRef<HTMLElement | null>(null)

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const scheduleClosePreview = () => {
    cancelCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredClassId(null)
      closeTimerRef.current = null
    }, 240)
  }

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        cancelCloseTimer()
        setHoveredClassId(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      cancelCloseTimer()
    }
  }, [])

  const { byId, childrenMap, trees } = useMemo(() => {
    const map = new Map<number, ApiClassRow>()
    const kids = new Map<number, ApiClassRow[]>()
    for (const c of classes) {
      map.set(c.id, c)
      if (c.parent_class_id !== null && c.parent_class_id !== undefined) {
        const list = kids.get(c.parent_class_id) || []
        list.push(c)
        kids.set(c.parent_class_id, list)
      }
    }
    return {
      byId: map,
      childrenMap: kids,
      trees: {
        humanFighter: buildSubtree(0, map, kids),
        humanMystic: buildSubtree(10, map, kids),
        elfFighter: buildSubtree(18, map, kids),
        elfMystic: buildSubtree(25, map, kids),
        darkElfFighter: buildSubtree(31, map, kids),
        darkElfMystic: buildSubtree(38, map, kids),
        orcFighter: buildSubtree(44, map, kids),
        orcMystic: buildSubtree(49, map, kids),
        dwarfFighter: buildSubtree(53, map, kids),
      },
    }
  }, [classes])

  const normQ = normalizeClassSearch(searchQuery)
  const normRole = activeRole === 'Todas' ? '' : normalizeClassSearch(activeRole)
  const hasFilter = Boolean(normQ || normRole)

  // Compute direct match IDs and full preserved lineage IDs
  const { directMatchIds, visibleLineageIds } = useMemo(() => {
    const direct = new Set<number>()
    const visible = new Set<number>()
    if (!hasFilter) return { directMatchIds: direct, visibleLineageIds: visible }

    const queryTokens = normQ ? normQ.split(/\s+/).filter(Boolean) : []
    const expandedTokens = queryTokens.map((tok) => [tok, ...(SEARCH_SYNONYMS[tok] || [])])

    for (const c of classes) {
      const spec = CLASS_SPEC_META[c.id]
      const rolesNorm = (spec?.roles || []).map(normalizeClassSearch)
      const roleOk = !normRole || rolesNorm.some((r) => r.includes(normRole) || normRole.includes(r))
      if (!roleOk) continue

      if (!normQ) {
        direct.add(c.id)
        continue
      }

      const hay = normalizeClassSearch(
        `${c.name} ${c.race} ${c.type} ${c.id} ${(spec?.roles || []).join(' ')} ${spec?.summaryPt || ''} ${spec?.summaryEn || ''}`,
      )
      const textMatch = expandedTokens.every((alts) => alts.some((a) => hay.includes(a)))
      const skillMatch = Boolean(matchedSkillClassIds && matchedSkillClassIds.has(c.id))

      if (textMatch || skillMatch) {
        direct.add(c.id)
      }
    }

    for (const id of direct) {
      for (const lid of collectLineageIds(id, byId, childrenMap)) {
        visible.add(lid)
      }
    }
    return { directMatchIds: direct, visibleLineageIds: visible }
  }, [classes, hasFilter, normQ, normRole, matchedSkillClassIds, byId, childrenMap])

  const hoveredLineageIds = useMemo(() => {
    if (hoveredClassId === null) return null
    return collectLineageIds(hoveredClassId, byId, childrenMap)
  }, [hoveredClassId, byId, childrenMap])

  const openPreviewAtRect = (clsId: number, rect: DOMRect) => {
    cancelCloseTimer()
    setHoveredClassId(clsId)
    const cardW = 376
    const cardH = 460
    const vw = window.innerWidth
    const vh = window.innerHeight
    let x = rect.right + 12
    if (x + cardW > vw - 14) {
      x = Math.max(14, rect.left - cardW - 12)
    }
    let y = rect.top - 48
    if (y + cardH > vh - 14) {
      y = Math.max(70, vh - cardH - 14)
    }
    if (y < 70) y = 70
    setPreviewPos({ x, y })
  }

  const handleNodeEnter = (clsId: number, ev: MouseEvent<HTMLButtonElement>) => {
    openPreviewAtRect(clsId, ev.currentTarget.getBoundingClientRect())
  }

  const handleNodeLeave = () => {
    scheduleClosePreview()
  }

  const renderStageBar = () => (
    <div className="kaos-ct-stage-bar" aria-hidden="true">
      {copy.stageLevels.map((lvl, idx) => (
        <div key={lvl} className={`kaos-ct-stage-col is-tier-${idx}`}>
          <span className="kaos-ct-stage-lvl">{lvl}</span>
          <span className="kaos-ct-stage-lbl">{copy.stageHeaders[idx]}</span>
        </div>
      ))}
    </div>
  )

  const renderNodeCard = (cls: ApiClassRow) => {
    const iconMeta = CLASS_SKILL_ICON[cls.id] ?? { skillId: 3, icon: 'skill0003.png' }
    const tier = Math.min(3, Math.max(0, Number(cls.profession_level || 0)))
    const isDirectMatch = hasFilter && directMatchIds.has(cls.id)
    const isLineageHit = hoveredLineageIds !== null && hoveredLineageIds.has(cls.id)
    const isLineageMuted = hoveredLineageIds !== null && !isLineageHit
    const isHoveredSelf = hoveredClassId === cls.id

    return (
      <button
        type="button"
        className={[
          'kaos-ct-node',
          `is-tier-${tier}`,
          isDirectMatch ? 'is-match' : '',
          isLineageHit ? 'is-lineage-active' : '',
          isLineageMuted ? 'is-lineage-muted' : '',
          isHoveredSelf ? 'is-hovered' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-class-id={cls.id}
        data-class-tier={tier}
        onMouseEnter={(e) => handleNodeEnter(cls.id, e)}
        onMouseLeave={handleNodeLeave}
        onFocus={(e) => openPreviewAtRect(cls.id, e.currentTarget.getBoundingClientRect())}
        onBlur={(e) => {
          if (previewCardRef.current && previewCardRef.current.contains(e.relatedTarget as Node)) {
            return
          }
          scheduleClosePreview()
        }}
        onClick={(e) => {
          // On touch-only devices, first tap opens preview; second tap opens full class skills
          if (typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches && hoveredClassId !== cls.id) {
            e.preventDefault()
            openPreviewAtRect(cls.id, e.currentTarget.getBoundingClientRect())
            return
          }
          onSelectClass(cls.id)
        }}
      >
        <span className="kaos-ct-node-icon" aria-hidden="true">
          <ItemIcon
            entityKind="skill"
            canonicalId={iconMeta.skillId}
            iconKey={iconMeta.icon}
            name={cls.name}
            size={32}
            decorative
          />
        </span>
        <span className="kaos-ct-node-name">{cls.name}</span>
      </button>
    )
  }

  const branchHasVisible = (node: TreeNode | null): boolean => {
    if (!node) return false
    if (!hasFilter) return true
    return visibleLineageIds.has(node.cls.id)
  }

  const renderBranchTree = (node: TreeNode | null) => {
    if (!node || !branchHasVisible(node)) return null
    const kidsToRender = hasFilter
      ? node.children.filter((c) => visibleLineageIds.has(c.cls.id))
      : node.children
    const branchLineageActive = hoveredLineageIds !== null && hoveredLineageIds.has(node.cls.id)

    return (
      <div
        className={`kaos-ct-branch ${branchLineageActive ? 'is-lineage-active' : ''}`}
        key={node.cls.id}
      >
        <div className="kaos-ct-self">{renderNodeCard(node.cls)}</div>
        {kidsToRender.length > 0 && (
          <div
            className={`kaos-ct-children ${kidsToRender.length === 1 ? 'is-single' : 'is-multi'} ${branchLineageActive ? 'is-lineage-active' : ''}`}
          >
            {kidsToRender.map((child) => {
              const childActive = hoveredLineageIds !== null && hoveredLineageIds.has(child.cls.id)
              return (
                <div
                  className={`kaos-ct-child-row ${childActive ? 'is-lineage-active' : ''}`}
                  key={child.cls.id}
                >
                  {renderBranchTree(child)}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const showHuman =
    (activeRace === 'Todas' || activeRace === 'Human') &&
    (branchHasVisible(trees.humanFighter) || branchHasVisible(trees.humanMystic))
  const showElf =
    (activeRace === 'Todas' || activeRace === 'Elf') &&
    (branchHasVisible(trees.elfFighter) || branchHasVisible(trees.elfMystic))
  const showDarkElf =
    (activeRace === 'Todas' || activeRace === 'Dark Elf') &&
    (branchHasVisible(trees.darkElfFighter) || branchHasVisible(trees.darkElfMystic))
  const showOrc =
    (activeRace === 'Todas' || activeRace === 'Orc') &&
    (branchHasVisible(trees.orcFighter) || branchHasVisible(trees.orcMystic))
  const showDwarf =
    (activeRace === 'Todas' || activeRace === 'Dwarf') && branchHasVisible(trees.dwarfFighter)
  const showOrcDwarfBlock = showOrc || showDwarf

  const hasAnyVisible = showHuman || showElf || showDarkElf || showOrcDwarfBlock

  const hoveredCls = hoveredClassId !== null ? byId.get(hoveredClassId) ?? null : null
  const hoveredSpec = hoveredCls ? CLASS_SPEC_META[hoveredCls.id] : null
  const hoveredIcon = hoveredCls ? CLASS_SKILL_ICON[hoveredCls.id] ?? { skillId: 3, icon: 'skill0003.png' } : null
  const hoveredTier = hoveredCls ? Math.min(3, Math.max(0, Number(hoveredCls.profession_level || 0))) : 0
  const hoveredChain = hoveredCls ? buildLineageChain(hoveredCls.id, byId, childrenMap) : []
  const hoveredMatchedSkills = hoveredCls && matchedSkillNamesByClassId ? matchedSkillNamesByClassId.get(hoveredCls.id) : undefined
  const hoveredPortrait = hoveredCls ? CLASS_PORTRAITS[String(hoveredCls.id)] : undefined
  const hoveredReq = hoveredCls ? CLASS_TRANSFER_REQUIREMENTS[hoveredCls.id] : undefined

  return (
    <div className="kaos-ct-four-blocks" data-testid="kaos-class-tree-4blocks">
      {!hasAnyVisible ? (
        <div className="kaos-ct-empty">
          <strong>{copy.emptyTitle}</strong>
          <p>{copy.emptyHint}</p>
        </div>
      ) : (
        <>
          {/* BLOCK 1: HUMAN (Fighter left | Mystic right) */}
          {showHuman && (
            <section className="kaos-ct-race-block is-race-human" aria-label={copy.human} data-race-block="human">
              <header className="kaos-ct-race-head">
                <div className="kaos-ct-race-title-group">
                  <span className="kaos-ct-race-dot is-human" aria-hidden="true" />
                  <h3>{copy.human}</h3>
                </div>
                <span className="kaos-ct-race-count">29 classes</span>
              </header>
              <div className="kaos-ct-pair-grid">
                <div className="kaos-ct-archetype is-fighter">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.fighter}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.humanFighter)}
                </div>
                <div className="kaos-ct-archetype is-mystic">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.mystic}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.humanMystic)}
                </div>
              </div>
            </section>
          )}

          {/* BLOCK 2: ELF (Fighter left | Mystic right) */}
          {showElf && (
            <section className="kaos-ct-race-block is-race-elf" aria-label={copy.elf} data-race-block="elf">
              <header className="kaos-ct-race-head">
                <div className="kaos-ct-race-title-group">
                  <span className="kaos-ct-race-dot is-elf" aria-hidden="true" />
                  <h3>{copy.elf}</h3>
                </div>
                <span className="kaos-ct-race-count">20 classes</span>
              </header>
              <div className="kaos-ct-pair-grid">
                <div className="kaos-ct-archetype is-fighter">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.fighter}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.elfFighter)}
                </div>
                <div className="kaos-ct-archetype is-mystic">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.mystic}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.elfMystic)}
                </div>
              </div>
            </section>
          )}

          {/* BLOCK 3: DARK ELF (Fighter left | Mystic right) */}
          {showDarkElf && (
            <section className="kaos-ct-race-block is-race-darkelf" aria-label={copy.darkElf} data-race-block="dark-elf">
              <header className="kaos-ct-race-head">
                <div className="kaos-ct-race-title-group">
                  <span className="kaos-ct-race-dot is-darkelf" aria-hidden="true" />
                  <h3>{copy.darkElf}</h3>
                </div>
                <span className="kaos-ct-race-count">20 classes</span>
              </header>
              <div className="kaos-ct-pair-grid">
                <div className="kaos-ct-archetype is-fighter">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.fighter}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.darkElfFighter)}
                </div>
                <div className="kaos-ct-archetype is-mystic">
                  <div className="kaos-ct-archetype-top">
                    <span className="kaos-ct-archetype-label">{copy.mystic}</span>
                  </div>
                  {renderStageBar()}
                  {renderBranchTree(trees.darkElfMystic)}
                </div>
              </div>
            </section>
          )}

          {/* BLOCK 4: ORC & DWARF (Orc Fighter + Mystic left | Dwarf Fighter right) */}
          {showOrcDwarfBlock && (
            <section className="kaos-ct-race-block is-race-orcdwarf" aria-label={copy.orcAndDwarf} data-race-block="orc-dwarf">
              <header className="kaos-ct-race-head">
                <div className="kaos-ct-race-title-group">
                  <span className="kaos-ct-race-dot is-orcdwarf" aria-hidden="true" />
                  <h3>{copy.orcAndDwarf}</h3>
                </div>
                <span className="kaos-ct-race-count">13 Orc + 7 Dwarf</span>
              </header>
              <div className="kaos-ct-pair-grid">
                {showOrc && (
                  <div className="kaos-ct-archetype is-orc-stack">
                    {branchHasVisible(trees.orcFighter) && (
                      <div className="kaos-ct-sub-tree">
                        <div className="kaos-ct-archetype-top">
                          <span className="kaos-ct-archetype-label">{copy.orcFighter}</span>
                        </div>
                        {renderStageBar()}
                        {renderBranchTree(trees.orcFighter)}
                      </div>
                    )}
                    {branchHasVisible(trees.orcMystic) && (
                      <div className="kaos-ct-sub-tree">
                        <div className="kaos-ct-archetype-top">
                          <span className="kaos-ct-archetype-label">{copy.orcMystic}</span>
                        </div>
                        {renderStageBar()}
                        {renderBranchTree(trees.orcMystic)}
                      </div>
                    )}
                  </div>
                )}
                {showDwarf && (
                  <div className="kaos-ct-archetype is-dwarf">
                    <div className="kaos-ct-archetype-top">
                      <span className="kaos-ct-archetype-label">{copy.dwarfFighter}</span>
                    </div>
                    {renderStageBar()}
                    {renderBranchTree(trees.dwarfFighter)}
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}

      {/* Interactive Contextual Profession Preview Popover (individual portraits + canonical Marks & Quests) */}
      {hoveredCls && previewPos && hoveredIcon && (
        <aside
          ref={previewCardRef}
          className={`kaos-ct-preview-card is-tier-${hoveredTier}`}
          style={{ left: previewPos.x, top: previewPos.y }}
          role="dialog"
          aria-label={hoveredCls.name}
          data-testid="kaos-class-hover-preview"
          data-portrait-source={hoveredPortrait?.sourceType ?? 'race-fallback'}
          onMouseEnter={cancelCloseTimer}
          onMouseLeave={scheduleClosePreview}
          onFocusCapture={cancelCloseTimer}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              scheduleClosePreview()
            }
          }}
        >
          <div className="kaos-ct-preview-top">
            <img
              src={hoveredPortrait?.src || RACE_PORTRAIT[hoveredCls.race] || '/assets/classes/race-human.webp'}
              alt={hoveredCls.name}
              className="kaos-ct-preview-portrait"
              width={96}
              height={96}
            />
            <div className="kaos-ct-preview-meta">
              <div className="kaos-ct-preview-title-row">
                <ItemIcon
                  entityKind="skill"
                  canonicalId={hoveredIcon.skillId}
                  iconKey={hoveredIcon.icon}
                  name={hoveredCls.name}
                  size={28}
                  decorative
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{hoveredCls.name}</strong>
                  <span className={`kaos-ct-preview-tier is-tier-${hoveredTier}`}>
                    {copy.stageLevels[hoveredTier]} · {copy.stageHeaders[hoveredTier]}
                  </span>
                </div>
                <button
                  type="button"
                  className="kaos-ct-preview-close"
                  aria-label={copy.closePreview}
                  onClick={() => {
                    cancelCloseTimer()
                    setHoveredClassId(null)
                  }}
                >
                  ✕
                </button>
              </div>
              <div className="kaos-ct-preview-tags">
                <span className="kaos-ct-preview-tag is-race">{hoveredCls.race}</span>
                {(hoveredSpec?.roles || [hoveredCls.type]).slice(0, 3).map((r) => (
                  <span key={r} className="kaos-ct-preview-tag">{r}</span>
                ))}
              </div>
              {hoveredSpec && (
                <p className="kaos-ct-preview-desc">
                  {lang === 'en' ? hoveredSpec.summaryEn : hoveredSpec.summaryPt}
                </p>
              )}
            </div>
          </div>

          {hoveredMatchedSkills && hoveredMatchedSkills.length > 0 && (
            <div className="kaos-ct-preview-skill-hit">
              <span>{copy.matchedSkillLabel}:</span>{' '}
              <strong>{hoveredMatchedSkills.slice(0, 3).join(', ')}</strong>
            </div>
          )}

          {/* Requisitos de Profissão (Marks / Itens / Quests C6 Reais) */}
          {hoveredReq && (
            <div className="kaos-ct-preview-reqs" data-testid="kaos-class-preview-reqs">
              <div className="kaos-ct-preview-reqs-head">
                <span>{copy.reqHeading}</span>
                <small>Lv. {hoveredReq.minLevel}+</small>
              </div>
              <p className="kaos-ct-preview-reqs-note">
                {lang === 'en' ? hoveredReq.noteEn : hoveredReq.notePt}
              </p>
              {hoveredReq.items.length > 0 && (
                <ul className="kaos-ct-preview-marks">
                  {hoveredReq.items.map((it) => {
                    const href = `/quests/${it.questSlug}`
                    return (
                      <li key={`${it.questId}:${it.itemId}`} className="kaos-ct-preview-mark-row">
                        <ItemIcon
                          entityKind="item"
                          canonicalId={it.itemId}
                          iconKey={it.iconKey}
                          name={it.name}
                          size={22}
                          decorative
                        />
                        <div className="kaos-ct-preview-mark-info">
                          <strong>
                            {it.name} <span className="kaos-ct-mark-qty">×{it.quantity}</span>
                          </strong>
                          <small>
                            #{it.questId} · {it.questName} (Lv.{it.minLevel}+)
                          </small>
                        </div>
                        <a
                          href={href}
                          className="kaos-ct-mark-link"
                          onClick={(e) => {
                            e.preventDefault()
                            cancelCloseTimer()
                            setHoveredClassId(null)
                            if (onNavigate) onNavigate(href)
                            else window.location.assign(href)
                          }}
                        >
                          {copy.questGuideLink} →
                        </a>
                      </li>
                    )
                  })}
                </ul>
              )}
              {hoveredReq.extraRequirementsPt && hoveredReq.extraRequirementsPt.length > 0 && (
                <ul className="kaos-ct-preview-extra">
                  {(lang === 'en' ? hoveredReq.extraRequirementsEn || hoveredReq.extraRequirementsPt : hoveredReq.extraRequirementsPt).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="kaos-ct-preview-lineage">
            <small>{copy.lineageLabel}:</small>
            <span>{hoveredChain.join(' → ')}</span>
          </div>

          <div className="kaos-ct-preview-foot">
            <span>{hoveredCls.skills_count ?? 0} {copy.skillsUnit}</span>
            <button
              type="button"
              className="kaos-ct-preview-open-btn"
              onClick={() => {
                cancelCloseTimer()
                setHoveredClassId(null)
                onSelectClass(hoveredCls.id)
              }}
            >
              {copy.openSkillsCta}
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}
