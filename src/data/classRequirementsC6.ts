/**
 * Canonical Lineage II Interlude C6 Class Transfer Requirements (Marks, Proof Items & Quests)
 * Every quest ID, slug, item ID, and iconKey is verified directly against
 * src/data/quests-reconciled.json and l2_items (Interlude C6 retail).
 */

export interface ClassRequirementItem {
  itemId: number
  name: string
  iconKey: string
  quantity: number
  minLevel: number
  questId: number
  questSlug: string
  questName: string
}

export interface ClassTransferRequirement {
  minLevel: number
  stageType: 'base' | 'first' | 'second' | 'third'
  notePt: string
  noteEn: string
  items: ClassRequirementItem[]
  extraRequirementsPt?: string[]
  extraRequirementsEn?: string[]
}

// 23 Canonical 2nd-Class Marks (#211-#233) verified against quests-reconciled.json + l2_items
const M = {
  challenger: { itemId: 2627, name: 'Mark of Challenger', iconKey: 'etc_jewel_silver_i00.png', quantity: 1, minLevel: 35, questId: 211, questSlug: 'trial-of-the-challenger', questName: 'Trial of the Challenger' },
  duty: { itemId: 2633, name: 'Mark of Duty', iconKey: 'accessary_necklace_of_holy_spirit_i00.png', quantity: 1, minLevel: 35, questId: 212, questSlug: 'trial-of-duty', questName: 'Trial of Duty' },
  seeker: { itemId: 2673, name: 'Mark of Seeker', iconKey: 'etc_jewel_green_i00.png', quantity: 1, minLevel: 35, questId: 213, questSlug: 'trial-of-the-seeker', questName: 'Trial of the Seeker' },
  scholar: { itemId: 2674, name: 'Mark of Scholar', iconKey: 'etc_jewel_blue_i00.png', quantity: 1, minLevel: 35, questId: 214, questSlug: 'trial-of-the-scholar', questName: 'Trial of the Scholar' },
  pilgrim: { itemId: 2721, name: 'Mark of Pilgrim', iconKey: 'etc_jewel_silver_i00.png', quantity: 1, minLevel: 35, questId: 215, questSlug: 'trial-of-the-pilgrim', questName: 'Trial of the Pilgrim' },
  guildsman: { itemId: 3119, name: 'Mark of Guildsman', iconKey: 'etc_badge_gold_i00.png', quantity: 1, minLevel: 35, questId: 216, questSlug: 'trial-of-the-guildsman', questName: 'Trial of the Guildsman' },
  trust: { itemId: 2734, name: 'Mark of Trust', iconKey: 'etc_jewel_green_i00.png', quantity: 1, minLevel: 37, questId: 217, questSlug: 'testimony-of-trust', questName: 'Testimony of Trust' },
  life: { itemId: 3140, name: 'Mark of Life', iconKey: 'etc_herb_green_i00.png', quantity: 1, minLevel: 37, questId: 218, questSlug: 'testimony-of-life', questName: 'Testimony of Life' },
  fate: { itemId: 3172, name: 'Mark of Fate', iconKey: 'etc_jewel_blue_i00.png', quantity: 1, minLevel: 37, questId: 219, questSlug: 'testimony-of-fate', questName: 'Testimony of Fate' },
  glory: { itemId: 3203, name: 'Mark of Glory', iconKey: 'etc_badge_gold_i00.png', quantity: 1, minLevel: 37, questId: 220, questSlug: 'testimony-of-glory', questName: 'Testimony of Glory' },
  prosperity: { itemId: 3238, name: 'Mark of Prosperity', iconKey: 'etc_coins_gold_i00.png', quantity: 1, minLevel: 37, questId: 221, questSlug: 'testimony-of-prosperity', questName: 'Testimony of Prosperity' },
  duelist: { itemId: 2762, name: 'Mark of Duelist', iconKey: 'etc_jewel_red_i00.png', quantity: 1, minLevel: 39, questId: 222, questSlug: 'test-of-the-duelist', questName: 'Test of the Duelist' },
  champion: { itemId: 3276, name: 'Mark of Champion', iconKey: 'etc_jewel_gold_i00.png', quantity: 1, minLevel: 39, questId: 223, questSlug: 'test-of-the-champion', questName: 'Test of the Champion' },
  sagittarius: { itemId: 3293, name: 'Mark of Sagittarius', iconKey: 'weapon_wooden_arrow_i01.png', quantity: 1, minLevel: 39, questId: 224, questSlug: 'test-of-sagittarius', questName: 'Test of Sagittarius' },
  searcher: { itemId: 2809, name: 'Mark of Searcher', iconKey: 'etc_badge_gold_i00.png', quantity: 1, minLevel: 39, questId: 225, questSlug: 'test-of-the-searcher', questName: 'Test of the Searcher' },
  healer: { itemId: 2820, name: 'Mark of Healer', iconKey: 'etc_jewel_white_i00.png', quantity: 1, minLevel: 39, questId: 226, questSlug: 'test-of-the-healer', questName: 'Test of the Healer' },
  reformer: { itemId: 2821, name: 'Mark of Reformer', iconKey: 'etc_jewel_gold_i00.png', quantity: 1, minLevel: 39, questId: 227, questSlug: 'test-of-the-reformer', questName: 'Test of the Reformer' },
  magus: { itemId: 2840, name: 'Mark of Magus', iconKey: 'etc_mark_yellow_i00.png', quantity: 1, minLevel: 39, questId: 228, questSlug: 'test-of-magus', questName: 'Test of Magus' },
  witchcraft: { itemId: 3307, name: 'Mark of Witchcraft', iconKey: 'etc_skull_white_i00.png', quantity: 1, minLevel: 39, questId: 229, questSlug: 'test-of-witchcraft', questName: 'Test of Witchcraft' },
  summoner: { itemId: 3336, name: 'Mark of Summoner', iconKey: 'weapon_apprentices_rod_i01.png', quantity: 1, minLevel: 39, questId: 230, questSlug: 'test-of-the-summoner', questName: 'Test of the Summoner' },
  maestro: { itemId: 2867, name: 'Mark of Maestro', iconKey: 'etc_badge_silver_i00.png', quantity: 1, minLevel: 39, questId: 231, questSlug: 'test-of-the-maestro', questName: 'Test of the Maestro' },
  lord: { itemId: 3390, name: 'Mark of Lord', iconKey: 'etc_orcish_talisman_i00.png', quantity: 1, minLevel: 39, questId: 232, questSlug: 'test-of-the-lord', questName: 'Test of the Lord' },
  warspirit: { itemId: 2879, name: 'Mark of Warspirit', iconKey: 'etc_jewel_red_i00.png', quantity: 1, minLevel: 39, questId: 233, questSlug: 'test-of-the-war-spirit', questName: 'Test of the War Spirit' },
} as const satisfies Record<string, ClassRequirementItem>

function firstReq(item: ClassRequirementItem): ClassTransferRequirement {
  return {
    minLevel: 20,
    stageType: 'first',
    notePt: 'Complete a quest de 1ª profissão (Lv. 19+) e entregue o item ao Grand Master no Lv. 20.',
    noteEn: 'Complete the 1st class Path quest (Lv. 19+) and turn in the proof item at Lv. 20.',
    items: [item],
  }
}

function secondReq(m1: ClassRequirementItem, m2: ClassRequirementItem, m3: ClassRequirementItem): ClassTransferRequirement {
  return {
    minLevel: 40,
    stageType: 'second',
    notePt: 'Conquiste as 3 Marks oficiais (Lv. 35, 37 e 39) e finalize a troca no Grand Master no Lv. 40.',
    noteEn: 'Obtain all 3 official Marks (Lv. 35, 37 & 39) and complete transfer at the Grand Master at Lv. 40.',
    items: [m1, m2, m3],
  }
}

function thirdReq(questId: number, questSlug: string, questName: string): ClassTransferRequirement {
  return {
    minLevel: 76,
    stageType: 'third',
    notePt: '3ª profissão não usa Marks de 2ª classe. Requer Lv. 76 e a Saga exclusiva (inclui 700 Halisha\'s Mark, Ice Crystal e Tablet of Vision).',
    noteEn: '3rd class does not use 2nd-class Marks. Requires Lv. 76 and its exclusive Saga (700 Halisha\'s Marks, Ice Crystal & Tablets of Vision).',
    items: [
      {
        itemId: 6622,
        name: 'Secret Book of Giants (Recompensa)',
        iconKey: 'etc_codex_of_giant_i00.png',
        quantity: 1,
        minLevel: 76,
        questId,
        questSlug,
        questName,
      },
    ],
    extraRequirementsPt: ['Nível 76 na 2ª profissão anterior', 'Ice Crystal (Hot Springs) + Divine Stone of Wisdom + 700× Halisha\'s Mark'],
    extraRequirementsEn: ['Level 76 in the prerequisite 2nd class', 'Ice Crystal (Hot Springs) + Divine Stone of Wisdom + 700× Halisha\'s Mark'],
  }
}

const BASE_REQ: ClassTransferRequirement = {
  minLevel: 1,
  stageType: 'base',
  notePt: 'Classe inicial selecionada na criação do personagem (Lv. 1). Não exige Marks nem quest prévia.',
  noteEn: 'Starting class chosen at character creation (Lv. 1). No Marks or prerequisite quest required.',
  items: [],
}

export const CLASS_TRANSFER_REQUIREMENTS: Record<number, ClassTransferRequirement> = {
  // Base classes (9)
  0: BASE_REQ,
  10: BASE_REQ,
  18: BASE_REQ,
  25: BASE_REQ,
  31: BASE_REQ,
  38: BASE_REQ,
  44: BASE_REQ,
  49: BASE_REQ,
  53: BASE_REQ,

  // 1st Profession (18) — exact Path quests #401-#418
  1: firstReq({ itemId: 1145, name: 'Medallion of Warrior', iconKey: 'accessary_earing_of_protection_i00.png', quantity: 1, minLevel: 19, questId: 401, questSlug: 'path-to-a-warrior', questName: 'Path to a Warrior' }),
  4: firstReq({ itemId: 1161, name: 'Sword of Ritual', iconKey: 'weapon_flamberge_i00.png', quantity: 1, minLevel: 19, questId: 402, questSlug: 'path-to-a-human-knight', questName: 'Path to a Human Knight' }),
  7: firstReq({ itemId: 1190, name: "Bezique's Recommendation", iconKey: 'etc_letter_red_i00.png', quantity: 1, minLevel: 19, questId: 403, questSlug: 'path-to-a-rogue', questName: 'Path to a Rogue' }),
  11: firstReq({ itemId: 1292, name: 'Bead of Season', iconKey: 'etc_crystal_ball_green_i00.png', quantity: 1, minLevel: 19, questId: 404, questSlug: 'path-to-a-human-wizard', questName: 'Path to a Human Wizard' }),
  15: firstReq({ itemId: 1201, name: 'Mark of Faith', iconKey: 'accessary_earing_of_wisdom_i00.png', quantity: 1, minLevel: 19, questId: 405, questSlug: 'path-to-a-cleric', questName: 'Path to a Cleric' }),
  19: firstReq({ itemId: 1204, name: 'Elven Knight Brooch', iconKey: 'accessary_elven_earing_i00.png', quantity: 1, minLevel: 19, questId: 406, questSlug: 'path-to-an-elven-knight', questName: 'Path to an Elven Knight' }),
  22: firstReq({ itemId: 1217, name: "Reisa's Recommendation", iconKey: 'etc_letter_blue_i00.png', quantity: 1, minLevel: 19, questId: 407, questSlug: 'path-to-an-elven-scout', questName: 'Path to an Elven Scout' }),
  26: firstReq({ itemId: 1230, name: 'Eternity Diamond', iconKey: 'etc_jewel_silver_i00.png', quantity: 1, minLevel: 19, questId: 408, questSlug: 'path-to-an-elven-wizard', questName: 'Path to an Elven Wizard' }),
  29: firstReq({ itemId: 1235, name: 'Leaf of Oracle', iconKey: 'etc_leaf_green_i00.png', quantity: 1, minLevel: 19, questId: 409, questSlug: 'path-to-an-elven-oracle', questName: 'Path to an Elven Oracle' }),
  32: firstReq({ itemId: 1244, name: 'Gaze of Abyss', iconKey: 'etc_eyeball_i00.png', quantity: 1, minLevel: 19, questId: 410, questSlug: 'path-to-a-palus-knight', questName: 'Path to a Palus Knight' }),
  35: firstReq({ itemId: 1252, name: 'Iron Heart', iconKey: 'accessary_earing_of_mana_i00.png', quantity: 1, minLevel: 19, questId: 411, questSlug: 'path-to-an-assassin', questName: 'Path to an Assassin' }),
  39: firstReq({ itemId: 1261, name: 'Jewel of Darkness', iconKey: 'accessary_necklace_of_phantom_i00.png', quantity: 1, minLevel: 19, questId: 412, questSlug: 'path-to-a-dark-wizard', questName: 'Path to a Dark Wizard' }),
  42: firstReq({ itemId: 1270, name: 'Orb of Abyss', iconKey: 'etc_bead_blue_i00.png', quantity: 1, minLevel: 19, questId: 413, questSlug: 'path-to-a-shillien-oracle', questName: 'Path to a Shillien Oracle' }),
  45: firstReq({ itemId: 1592, name: 'Mark of Raider', iconKey: 'accessary_earing_of_black_ore_i00.png', quantity: 1, minLevel: 19, questId: 414, questSlug: 'path-to-an-orc-raider', questName: 'Path to an Orc Raider' }),
  47: firstReq({ itemId: 1615, name: 'Khavatari Totem', iconKey: 'etc_orcish_talisman_i00.png', quantity: 1, minLevel: 19, questId: 415, questSlug: 'path-to-a-monk', questName: 'Path to a Monk' }),
  50: firstReq({ itemId: 1631, name: 'Mask of Medium', iconKey: 'etc_skull_red_i00.png', quantity: 1, minLevel: 19, questId: 416, questSlug: 'path-to-an-orc-shaman', questName: 'Path to an Orc Shaman' }),
  54: firstReq({ itemId: 1642, name: 'Ring of Raven', iconKey: 'accessary_ring_of_raccoon_i00.png', quantity: 1, minLevel: 19, questId: 417, questSlug: 'path-to-become-a-scavenger', questName: 'Path to Become a Scavenger' }),
  56: firstReq({ itemId: 1635, name: 'Final Pass Certificate', iconKey: 'etc_letter_blue_i00.png', quantity: 1, minLevel: 19, questId: 418, questSlug: 'path-to-an-artisan', questName: 'Path to an Artisan' }),

  // 2nd Profession (31) — exact 3 canonical Marks per class
  2: secondReq(M.challenger, M.trust, M.duelist), // Gladiator
  3: secondReq(M.challenger, M.trust, M.champion), // Warlord
  5: secondReq(M.duty, M.trust, M.healer), // Paladin
  6: secondReq(M.duty, M.trust, M.witchcraft), // Dark Avenger
  8: secondReq(M.seeker, M.trust, M.searcher), // Treasure Hunter
  9: secondReq(M.seeker, M.trust, M.sagittarius), // Hawkeye
  12: secondReq(M.scholar, M.trust, M.magus), // Sorcerer
  13: secondReq(M.scholar, M.trust, M.witchcraft), // Necromancer
  14: secondReq(M.scholar, M.trust, M.summoner), // Warlock
  16: secondReq(M.pilgrim, M.trust, M.healer), // Bishop
  17: secondReq(M.pilgrim, M.trust, M.reformer), // Prophet
  20: secondReq(M.duty, M.life, M.healer), // Temple Knight
  21: secondReq(M.challenger, M.life, M.duelist), // Sword Singer
  23: secondReq(M.seeker, M.life, M.searcher), // Plains Walker
  24: secondReq(M.seeker, M.life, M.sagittarius), // Silver Ranger
  27: secondReq(M.scholar, M.life, M.magus), // Spellsinger
  28: secondReq(M.scholar, M.life, M.summoner), // Elemental Summoner
  30: secondReq(M.pilgrim, M.life, M.healer), // Elven Elder
  33: secondReq(M.duty, M.fate, M.witchcraft), // Shillien Knight
  34: secondReq(M.challenger, M.fate, M.duelist), // Bladedancer
  36: secondReq(M.seeker, M.fate, M.searcher), // Abyss Walker
  37: secondReq(M.seeker, M.fate, M.sagittarius), // Phantom Ranger
  40: secondReq(M.scholar, M.fate, M.magus), // Spellhowler
  41: secondReq(M.scholar, M.fate, M.summoner), // Phantom Summoner
  43: secondReq(M.pilgrim, M.fate, M.reformer), // Shillien Elder
  46: secondReq(M.challenger, M.glory, M.champion), // Destroyer
  48: secondReq(M.challenger, M.glory, M.duelist), // Tyrant
  51: secondReq(M.pilgrim, M.glory, M.lord), // Overlord
  52: secondReq(M.pilgrim, M.glory, M.warspirit), // Warcryer
  55: secondReq(M.guildsman, M.prosperity, M.searcher), // Bounty Hunter
  57: secondReq(M.guildsman, M.prosperity, M.maestro), // Warsmith

  // 3rd Profession (31) — exact Saga quests #70-#100
  88: thirdReq(73, 'saga-of-the-duelist', 'Saga of the Duelist'),
  89: thirdReq(74, 'saga-of-the-dreadnought', 'Saga of the Dreadnought'),
  90: thirdReq(70, 'saga-of-the-phoenix-knight', 'Saga of the Phoenix Knight'),
  91: thirdReq(95, 'saga-of-the-hell-knight', 'Saga of the Hell Knight'),
  92: thirdReq(82, 'saga-of-the-sagittarius', 'Saga of the Sagittarius'),
  93: thirdReq(79, 'saga-of-the-adventurer', 'Saga of the Adventurer'),
  94: thirdReq(88, 'saga-of-the-archmage', 'Saga of the Archmage'),
  95: thirdReq(94, 'saga-of-the-soultaker', 'Saga of the Soultaker'),
  96: thirdReq(91, 'saga-of-the-arcana-lord', 'Saga of the Arcana Lord'),
  97: thirdReq(85, 'saga-of-the-cardinal', 'Saga of the Cardinal'),
  98: thirdReq(86, 'saga-of-the-hierophant', 'Saga of the Hierophant'),
  99: thirdReq(71, 'saga-of-eva-s-templar', "Saga of Eva's Templar"),
  100: thirdReq(72, 'saga-of-the-sword-muse', 'Saga of the Sword Muse'),
  101: thirdReq(80, 'saga-of-the-wind-rider', 'Saga of the Wind Rider'),
  102: thirdReq(83, 'saga-of-the-moonlight-sentinel', 'Saga of the Moonlight Sentinel'),
  103: thirdReq(89, 'saga-of-the-mystic-muse', 'Saga of the Mystic Muse'),
  104: thirdReq(92, 'saga-of-the-elemental-master', 'Saga of the Elemental Master'),
  105: thirdReq(87, 'saga-of-eva-s-saint', "Saga of Eva's Saint"),
  106: thirdReq(97, 'saga-of-the-shillien-templar', 'Saga of the Shillien Templar'),
  107: thirdReq(96, 'saga-of-the-spectral-dancer', 'Saga of the Spectral Dancer'),
  108: thirdReq(81, 'saga-of-the-ghost-hunter', 'Saga of the Ghost Hunter'),
  109: thirdReq(84, 'saga-of-the-ghost-sentinel', 'Saga of the Ghost Sentinel'),
  110: thirdReq(90, 'saga-of-the-storm-screamer', 'Saga of the Storm Screamer'),
  111: thirdReq(93, 'saga-of-the-spectral-master', 'Saga of the Spectral Master'),
  112: thirdReq(98, 'saga-of-the-shillien-saint', 'Saga of the Shillien Saint'),
  113: thirdReq(75, 'saga-of-the-titan', 'Saga of the Titan'),
  114: thirdReq(76, 'saga-of-the-grand-khavatari', 'Saga of the Grand Khavatari'),
  115: thirdReq(77, 'saga-of-the-dominator', 'Saga of the Dominator'),
  116: thirdReq(78, 'saga-of-the-doomcryer', 'Saga of the Doomcryer'),
  117: thirdReq(99, 'saga-of-the-fortune-seeker', 'Saga of the Fortune Seeker'),
  118: thirdReq(100, 'saga-of-the-maestro', 'Saga of the Maestro'),
}
