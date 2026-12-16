import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = path.resolve('D:\\Projetos\\KAOS-Atlas')
const DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const MECH_PATH = path.join(ROOT, 'src', 'data', 'mechanics.json')
const RICH_PATH = path.join(ROOT, 'src', 'data', 'mechanics-editorial-rich.json')
const PUB_ITEMS = path.join(ROOT, 'public', 'assets', 'items')
const PUB_SKILLS = path.join(ROOT, 'public', 'assets', 'skills')
const CACHE_ICONS = path.join(ROOT, 'data-engine', 'cache', 'icons')
const OUT_PATH = path.join(ROOT, 'src', 'data', 'mechanics-article-icons.json')

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const mechanics = JSON.parse(fs.readFileSync(MECH_PATH, 'utf8'))
const rich = JSON.parse(fs.readFileSync(RICH_PATH, 'utf8')).bySlug || {}

const itemStmt = db.prepare('SELECT id, name, icon_name FROM l2_items WHERE id = ?')
const skillStmt = db.prepare('SELECT skill_id AS id, name, icon_file AS icon_name FROM l2_skills WHERE skill_id = ? LIMIT 1')

function ensureIconFile(entityKind, iconName) {
  if (!iconName) return null
  const clean = String(iconName).replace(/^icon\./i, '').replace(/\.png$/i, '')
  const file = `${clean}.png`
  const targetDir = entityKind === 'skill' ? PUB_SKILLS : PUB_ITEMS
  const pubFile = path.join(targetDir, file)
  if (fs.existsSync(pubFile)) return clean
  const altDir = entityKind === 'skill' ? PUB_ITEMS : PUB_SKILLS
  if (fs.existsSync(path.join(altDir, file))) return clean
  // API-First: cached icons live in data-engine/cache/icons and are served via /api/assets/icon/<file>
  // Never copy cached files into public/assets/ to preserve authorized-local vs api-first-gateway separation.
  const cacheFile = path.join(CACHE_ICONS, file)
  if (fs.existsSync(cacheFile)) return clean
  return null
}

function resolveRef(ref) {
  if (ref.kind === 'skill') {
    const sk = skillStmt.get(ref.id)
    const icon = ensureIconFile('skill', ref.icon || sk?.icon_name || `skill${String(ref.id).padStart(4, '0')}`)
    if (!icon) return null
    return { entityKind: 'skill', canonicalId: ref.id, iconKey: icon, label: ref.label || sk?.name || `Skill #${ref.id}` }
  }
  const it = itemStmt.get(ref.id)
  const icon = ensureIconFile('item', ref.icon || it?.icon_name)
  if (!icon) return null
  return { entityKind: 'item', canonicalId: ref.id, iconKey: icon, label: ref.label || it?.name || `Item #${ref.id}` }
}

const I = (id, label) => ({ kind: 'item', id, label })
const S = (id, label) => ({ kind: 'skill', id, label })

// Authentic per-article Interlude C6 entity associations (items & skills) directly tied to each article's title/content
const ARTICLE_CURATED = {
  'debaffy': [S(1164, 'Curse: Weakness'), I(6659, 'Zaken\'s Earring'), I(6656, 'Earring of Antharas'), I(6579, 'Arcana Mace'), S(1035, 'Mental Shield')],
  'adventurer-guid': [I(6590, 'Angel Slayer - Critical Damage'), I(6379, 'Draconic Leather Armor'), S(30, 'Backstab'), S(263, 'Deadly Blow'), S(445, 'Mirage')],
  'sa-lineage-2': [I(4639, 'Red Soul Crystal - Stage 10'), I(4650, 'Green Soul Crystal - Stage 10'), I(4661, 'Blue Soul Crystal - Stage 10'), I(2134, 'Gemstone S'), I(6364, 'Forgotten Blade')],
  'olymp-sa-buff': [I(212, 'Staff of Evil Spirits'), I(243, 'Hell Knife'), I(6580, 'Tallum Blade*Dark Legion\'s Edge'), I(4639, 'Red Soul Crystal'), I(1466, 'Soulshot: A-grade')],
  'enchant': [I(959, 'Scroll: Enchant Weapon (S)'), I(960, 'Scroll: Enchant Armor (S)'), I(6577, 'Blessed Scroll: Enchant Weapon (S)'), I(6578, 'Blessed Scroll: Enchant Armor (S)'), I(955, 'Scroll: Enchant Weapon (D)')],
  'epic-jewerly': [I(6660, 'Ring of Queen Ant'), I(6659, 'Zaken\'s Earring'), I(6658, 'Ring of Baium'), I(6656, 'Earring of Antharas'), I(6657, 'Necklace of Valakas')],
  'recipe-soski': [I(1467, 'Soulshot: S-grade'), I(3952, 'Blessed Spiritshot: S-Grade'), I(1466, 'Soulshot: A-grade'), I(1808, 'Recipe: Soulshot (S)'), I(3957, 'Recipe: Blessed Spiritshot (S)')],
  'resurse-v-lineage-2': [I(1890, 'Mithril Alloy'), I(1889, 'Synthetic Cokes'), I(1885, 'High Grade Suede'), I(1894, 'Crafted Leather'), I(4042, 'Enria')],
  'enchant-skill-interlude': [I(6622, 'Giant\'s Codex'), I(5575, 'Ancient Adena'), I(6577, 'Blessed Scroll: Enchant Weapon (S)'), S(1323, 'Noblesse Blessing')],
  'soul-crystal-mechanics': [I(5577, 'Red Soul Crystal - Stage 11'), I(5578, 'Green Soul Crystal - Stage 11'), I(5579, 'Blue Soul Crystal - Stage 11'), I(5908, 'Red Soul Crystal - Stage 13'), I(5914, 'Blue Soul Crystal - Stage 13')],
  'dual-weapon-craft': [I(6580, 'Tallum Blade*Dark Legion\'s Edge'), I(5706, 'Damascus*Damascus'), I(2626, 'Samurai Longsword*Samurai Longsword'), I(5126, 'Dualsword Craft Stamp'), I(5575, 'Ancient Adena')],
  'mammon-weapon-exchange': [I(5575, 'Ancient Adena'), I(2500, 'Dark Legion\'s Edge'), I(212, 'Dasparion\'s Staff'), I(164, 'Elysian'), I(288, 'Carnage Bow')],
  'buff-in-lineage': [S(1204, 'Wind Walk'), S(1086, 'Haste'), S(1085, 'Acumen'), S(1363, 'Chant of Victory'), S(1356, 'Prophecy of Fire')],
  'heal-mechanics': [I(1539, 'Greater Healing Potion'), I(1061, 'Healing Potion'), I(6579, 'Arcana Mace'), I(3952, 'Blessed Spiritshot: S-Grade'), S(1217, 'Greater Heal')],
  'ancient-adena-gajd': [I(5575, 'Ancient Adena'), I(2133, 'Gemstone A'), I(2134, 'Gemstone S'), I(6577, 'Blessed Scroll: Enchant Weapon (S)')],
  'all-sets-intelude': [I(6373, 'Imperial Crusader Breastplate'), I(6379, 'Draconic Leather Armor'), I(6383, 'Major Arcana Robe'), I(365, 'Dark Crystal Breastplate'), I(2382, 'Tallum Plate Armor')],
  'attack-speed-lineage-2': [S(1086, 'Haste'), S(271, 'Dance of the Warrior'), S(1242, 'Death Whisper'), I(1467, 'Soulshot: S-grade'), I(6580, 'Tallum Blade*Dark Legion\'s Edge')],
  'clan-skills': [S(370, 'Clan Vitality'), S(371, 'Clan Spirituality'), S(373, 'Clan Lifeblood'), S(379, 'Clan Guidance'), S(391, 'Clan Imperium')],
  'lineage2-rangs': [I(6841, 'Crown of the Lord'), I(7694, 'Noblesse Tiara'), I(6611, 'Infinity Blade'), I(6394, 'Red Party Mask')],
  'start-choice-lineage-2': [I(2369, 'Squire\'s Sword'), I(1146, 'Squire\'s Shirt'), I(1835, 'Soulshot: No Grade'), I(2509, 'Spiritshot: No Grade'), I(736, 'Scroll of Escape')],
  'lineage-2-dark-attack': [I(2508, 'Cursed Bone'), I(6579, 'Arcana Mace'), I(3952, 'Blessed Spiritshot: S-Grade'), S(1148, 'Death Spike'), S(1234, 'Vampiric Claw')],
  'luchshie-klassy': [I(6364, 'Forgotten Blade'), I(7575, 'Draconic Bow'), I(6579, 'Arcana Mace'), I(6370, 'Saint Spear'), I(6367, 'Angel Slayer')],
  'gajd-zaken': [I(6659, 'Zaken\'s Earring'), I(6577, 'Blessed Scroll: Enchant Weapon (S)'), I(5577, 'Red Soul Crystal - Stage 11'), I(736, 'Scroll of Escape')],
  'kak-zarabotat-na-soskah': [I(1467, 'Soulshot: S-grade'), I(3952, 'Blessed Spiritshot: S-Grade'), I(1462, 'Crystal: S-Grade'), I(1461, 'Crystal: A-Grade'), I(57, 'Adena')],
  'lineage-2-lags': [I(736, 'Scroll of Escape'), I(1538, 'Blessed Scroll of Escape'), I(5592, 'Greater CP Potion'), I(1539, 'Greater Healing Potion')],
  'command-channel': [S(391, 'Clan Imperium'), I(8871, 'Strategy Guide'), I(6656, 'Earring of Antharas'), I(6657, 'Necklace of Valakas')],
  'accuracy-evasion-lineage-2': [S(1240, 'Guidance'), S(1087, 'Agility'), S(313, 'Snipe'), S(111, 'Ultimate Evasion'), I(4485, 'Greater Dye of DEX')],
  'self-buffs-lineage-2': [I(6372, 'Heaven\'s Divider'), I(6377, 'Imperial Crusader Shield'), I(7575, 'Draconic Bow'), S(176, 'Frenzy'), S(110, 'Ultimate Defense')],
  'pole-area-attack-lineage-2': [I(6370, 'Saint Spear'), I(98, 'Halberd'), S(216, 'Polearm Mastery'), S(36, 'Whirlwind'), S(48, 'Thunder Storm')],
  'basics-class': [I(4481, 'Greater Dye of STR'), I(4485, 'Greater Dye of DEX'), I(4483, 'Greater Dye of CON'), I(4487, 'Greater Dye of INT'), I(4491, 'Greater Dye of WIT')],
  'chance-enchant-skills': [I(6622, 'Giant\'s Codex'), I(57, 'Adena'), S(1062, 'Berserker Spirit'), S(1230, 'Prominence')],
  'skill-cleanse': [I(6579, 'Arcana Mace'), I(6383, 'Major Arcana Robe'), I(3952, 'Blessed Spiritshot: S-Grade'), S(1409, 'Cleanse')],
  'curse-death-link-formulas': [S(1159, 'Curse Death Link'), S(1148, 'Death Spike'), S(1263, 'Curse Gloom'), I(2508, 'Cursed Bone'), I(6579, 'Arcana Mace')],
  'field-of-massacre': [I(4042, 'Enria'), I(4044, 'Thons'), I(951, 'Scroll: Enchant Weapon (C)'), I(1894, 'Crafted Leather')],
  'stigma-of-shilen': [I(6579, 'Arcana Mace'), I(6364, 'Forgotten Blade'), I(212, 'Dasparion\'s Staff'), S(1164, 'Curse: Weakness')],
  'the-cemetery': [I(5011, 'Star of Destiny'), I(1875, 'Stone of Purity'), I(4043, 'Asofe'), I(952, 'Scroll: Enchant Armor (C)')],
  'critical-damage-lineage-2': [S(1077, 'Focus'), S(1242, 'Death Whisper'), S(275, 'Dance of Fury'), S(274, 'Dance of Fire'), I(7575, 'Draconic Bow')],
  'cursed-weapon': [I(8190, 'Demonic Sword Zariche'), I(8689, 'Blood Sword Akamanah'), I(5592, 'Greater CP Potion'), S(3603, 'Demonic Sword Zariche')],
  'debaff-hot-springs': [I(7197, 'Hot Springs Mineral Water'), S(1164, 'Curse: Weakness'), S(1085, 'Acumen'), S(1086, 'Haste')],
  'drop-penalty': [I(57, 'Adena'), I(959, 'Scroll: Enchant Weapon (S)'), I(1875, 'Stone of Purity'), S(254, 'Spoil')],
  'fishing-skills': [I(6535, 'Apprentice\'s Rod'), I(6539, 'Lure'), I(6519, 'Green Fish'), S(1312, 'Fishing'), S(1313, 'Pumping')],
  'mage-damage': [I(3952, 'Blessed Spiritshot: S-Grade'), I(2514, 'Spiritshot: S-grade'), I(6579, 'Arcana Mace'), S(1059, 'Empower'), S(1303, 'Wild Magic')],
  'drop-system': [I(57, 'Adena'), I(6364, 'Forgotten Blade'), I(6373, 'Imperial Crusader Breastplate'), I(959, 'Scroll: Enchant Weapon (S)'), S(254, 'Spoil')],
  'stana-lineage-2-guide': [S(92, 'Shield Stun'), S(100, 'Stun Attack'), S(1035, 'Mental Shield'), I(6383, 'Major Arcana Robe'), I(6659, 'Zaken\'s Earring')],
  'base-stats': [I(4481, 'Greater Dye of STR'), I(4485, 'Greater Dye of DEX'), I(4487, 'Greater Dye of INT'), I(4491, 'Greater Dye of WIT'), I(4489, 'Greater Dye of MEN')],
  'makrosy': [I(1467, 'Soulshot: S-grade'), I(3952, 'Blessed Spiritshot: S-Grade'), I(5592, 'Greater CP Potion'), I(736, 'Scroll of Escape')],
  'skill-mirage': [S(445, 'Mirage'), S(30, 'Backstab'), S(111, 'Ultimate Evasion'), I(6367, 'Angel Slayer')],
  'skill-salvation': [S(1410, 'Salvation'), S(1016, 'Resurrection'), S(1254, 'Mass Resurrection'), I(3936, 'Blessed Scroll of Resurrection')],
  'shield-defence-lineage-2': [I(6377, 'Imperial Crusader Shield'), I(641, 'Dark Crystal Shield'), S(1040, 'Shield'), S(1243, 'Bless Shield'), S(110, 'Ultimate Defense')],
  'soulshots-spiritshots': [I(1467, 'Soulshot: S-grade'), I(3952, 'Blessed Spiritshot: S-Grade'), I(1466, 'Soulshot: A-grade'), I(3951, 'Blessed Spiritshot: A-Grade'), I(1465, 'Soulshot: B-grade')],
  'wit-in-lineage-2': [I(4491, 'Greater Dye of WIT'), S(1085, 'Acumen'), S(1303, 'Wild Magic'), I(6383, 'Major Arcana Robe')],
  'skill-zealot': [S(420, 'Zealot'), S(176, 'Frenzy'), S(139, 'Guts'), I(6372, 'Heaven\'s Divider')],
  'gajd-spoil-40-50': [S(254, 'Spoil'), S(42, 'Sweeper'), I(1875, 'Stone of Purity'), I(1889, 'Synthetic Cokes'), I(1894, 'Crafted Leather')],
  'gear-exchange-merchants': [I(57, 'Adena'), I(5575, 'Ancient Adena'), I(1458, 'Crystal: D-Grade'), I(1459, 'Crystal: C-Grade'), I(2500, 'Dark Legion\'s Edge')],
  'gde-spoilit-kozhu-leather': [I(1882, 'Leather'), I(1867, 'Animal Skin'), I(1894, 'Crafted Leather'), S(254, 'Spoil')],
  'rasy': [I(6373, 'Imperial Crusader Breastplate'), I(6379, 'Draconic Leather Armor'), I(6383, 'Major Arcana Robe'), I(6364, 'Forgotten Blade'), I(6579, 'Arcana Mace')],
  'gajd-bounty-hunter': [S(254, 'Spoil'), S(42, 'Sweeper'), S(302, 'Spoil Festival'), I(164, 'Elysian'), I(1875, 'Stone of Purity')],
  'chto-spoilit-50-60': [S(254, 'Spoil'), S(42, 'Sweeper'), I(4042, 'Enria'), I(4043, 'Asofe'), I(4044, 'Thons')],
  'chto-spoilit-60-70': [S(254, 'Spoil'), S(42, 'Sweeper'), I(4041, 'Mold Hardener'), I(4039, 'Mold Glue'), I(4040, 'Mold Lubricant')],
  'spoil-alpen-buffalo': [I(6643, 'Golden Spice'), I(6644, 'Crystal Spice'), S(254, 'Spoil'), I(4042, 'Enria')],
  'spoil-alpen-cougar': [I(6643, 'Golden Spice'), I(6644, 'Crystal Spice'), S(254, 'Spoil'), I(4041, 'Mold Hardener')],
  'gajd-spoil-1-20': [S(254, 'Spoil'), S(42, 'Sweeper'), I(1867, 'Animal Skin'), I(1872, 'Animal Bone'), I(1865, 'Varnish')],
  'gajd-spoil-30-40': [S(254, 'Spoil'), S(42, 'Sweeper'), I(1880, 'Steel'), I(1879, 'Cokes'), I(1884, 'Cord')],
  'spoil-20-30lvl': [S(254, 'Spoil'), S(42, 'Sweeper'), I(1869, 'Iron Ore'), I(1870, 'Coal'), I(1864, 'Stem')],
  'klany': [I(3874, 'Alliance Manifesto'), I(3870, 'Seal of Aspiration'), I(6841, 'Crown of the Lord'), S(370, 'Clan Vitality')],
  'destroyer-olympiad-gajd': [S(176, 'Frenzy'), S(420, 'Zealot'), I(6372, 'Heaven\'s Divider'), I(7575, 'Draconic Bow'), I(6373, 'Imperial Crusader Breastplate')],
  'alpen-cougar-o-21503': [I(6643, 'Golden Spice'), I(6644, 'Crystal Spice'), I(4041, 'Mold Hardener'), S(254, 'Spoil')],
  'clan-halls': [I(57, 'Adena'), I(736, 'Scroll of Escape'), S(1204, 'Wind Walk'), S(1086, 'Haste')],
  'queen-ant': [I(6660, 'Ring of Queen Ant'), I(955, 'Scroll: Enchant Weapon (D)'), I(951, 'Scroll: Enchant Weapon (C)'), I(4639, 'Red Soul Crystal')],
  'reczepty-na-resursy': [I(1808, 'Recipe: Soulshot'), I(1880, 'Steel'), I(1889, 'Synthetic Cokes'), I(1894, 'Crafted Leather'), S(254, 'Spoil')],
  'mammon-merchant-shop': [I(5575, 'Ancient Adena'), I(2133, 'Gemstone A'), I(2134, 'Gemstone S'), I(4481, 'Greater Dye of STR'), I(6577, 'Blessed Scroll: Enchant Weapon (S)')],
  'pet-gear-upgrade': [I(3915, 'Hatchling\'s Armor'), I(3916, 'Hatchling\'s Weapon'), I(3500, 'Dragonflute of Wind'), I(2375, 'Wolf Collar')],
  'sealed-armor-a-s': [I(6674, 'Sealed Imperial Crusader Breastplate'), I(6680, 'Sealed Draconic Leather Armor'), I(6684, 'Sealed Major Arcana Robe'), I(5575, 'Ancient Adena')],
  'gde-spoilit-drevesnyj-ugol-charcoal': [I(1871, 'Charcoal'), I(1879, 'Cokes'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'fishing': [I(6535, 'Apprentice\'s Rod'), I(6536, 'Wood Rod'), I(6537, 'Iron Rod'), I(57, 'Adena'), S(1312, 'Fishing')],
  'mir-lineage-2': [I(736, 'Scroll of Escape'), I(57, 'Adena'), I(6841, 'Crown of the Lord'), I(6364, 'Forgotten Blade')],
  'beast-farm-buff': [I(6643, 'Golden Spice'), I(6644, 'Crystal Spice'), S(1204, 'Wind Walk'), S(1086, 'Haste')],
  'pvp-lineage-2': [I(5592, 'Greater CP Potion'), I(5591, 'CP Potion'), I(6364, 'Forgotten Blade'), I(6660, 'Ring of Queen Ant'), S(1323, 'Noblesse Blessing')],
  'manor': [I(5016, 'Coda Seed'), I(5125, 'Harvester'), I(1875, 'Stone of Purity'), I(4042, 'Enria'), I(1880, 'Steel')],
  'gde-spoilit-kl-crafted-leather': [I(1894, 'Crafted Leather'), I(1882, 'Leather'), I(1884, 'Cord'), S(254, 'Spoil')],
  'gde-spoilit-stal-steel': [I(1880, 'Steel'), I(1869, 'Iron Ore'), I(1865, 'Varnish'), S(254, 'Spoil')],
  'gde-spoilit-shkuru-animal-skin': [I(1867, 'Animal Skin'), I(1882, 'Leather'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-stebel-stem': [I(1864, 'Stem'), I(1878, 'Braided Hemp'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-lak-varnish': [I(1865, 'Varnish'), I(1887, 'Varnish of Purity'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'dyes-and-symbols': [I(4481, 'Greater Dye of STR'), I(4485, 'Greater Dye of DEX'), I(4487, 'Greater Dye of INT'), I(4491, 'Greater Dye of WIT'), I(4483, 'Greater Dye of CON')],
  'raid-boss': [I(6577, 'Blessed Scroll: Enchant Weapon (S)'), I(6578, 'Blessed Scroll: Enchant Armor (S)'), I(6658, 'Ring of Baium'), I(6656, 'Earring of Antharas')],
  'enchanting-skills': [I(6622, 'Giant\'s Codex'), I(5575, 'Ancient Adena'), S(1062, 'Berserker Spirit'), S(1230, 'Prominence')],
  'tatoo-limit': [I(4481, 'Greater Dye of STR'), I(4485, 'Greater Dye of DEX'), I(4487, 'Greater Dye of INT'), I(4491, 'Greater Dye of WIT')],
  'augmentation': [I(8762, 'Top-Grade Life Stone: level 76'), I(8752, 'High-Grade Life Stone: level 76'), I(8742, 'Mid-Grade Life Stone: level 76'), I(2132, 'Gemstone B'), I(6364, 'Forgotten Blade')],
  'hero-skills': [S(395, 'Heroic Miracle'), S(396, 'Heroic Berserker'), S(1374, 'Heroic Valor'), S(1375, 'Heroic Grandeur'), S(1376, 'Heroic Dread')],
  'hero-weapons': [I(6611, 'Infinity Blade'), I(6619, 'Infinity Bow'), I(6616, 'Infinity Scepter'), I(6615, 'Infinity Stinger'), I(6620, 'Infinity Wing')],
  'gde-spoilit-serebryanyj-slitok-silver-nugget': [I(1873, 'Silver Nugget'), I(1886, 'Silver Mold'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'pvp-i-pve': [I(5592, 'Greater CP Potion'), I(1467, 'Soulshot: S-grade'), I(6364, 'Forgotten Blade'), S(1323, 'Noblesse Blessing')],
  'sealed-gloves-boots-b': [I(5290, 'Sealed Blue Wolf Gloves'), I(5291, 'Sealed Blue Wolf Boots'), I(5295, 'Sealed Doom Gloves'), I(5575, 'Ancient Adena')],
  'castle-siege': [I(6841, 'Crown of the Lord'), I(5592, 'Greater CP Potion'), I(6373, 'Imperial Crusader Breastplate'), I(6364, 'Forgotten Blade'), S(246, 'Seal of Ruler')],
  'destroyer-guide': [S(176, 'Frenzy'), S(139, 'Guts'), S(420, 'Zealot'), I(6372, 'Heaven\'s Divider'), I(6370, 'Saint Spear')],
  'kak-nastroit-manor-vladelcu-zamka': [I(6841, 'Crown of the Lord'), I(1875, 'Stone of Purity'), I(4042, 'Enria'), I(57, 'Adena')],
  'gde-spoilit-pletenyj-len-braided-hemp': [I(1878, 'Braided Hemp'), I(1864, 'Stem'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-dmp-durable-metal-plate': [I(5550, 'Durable Metal Plate'), I(1876, 'Mithril Ore'), I(5549, 'Metallic Thread'), S(254, 'Spoil')],
  'gde-spoilit-hgs-high-grade-suede': [I(1885, 'High Grade Suede'), I(1866, 'Suede'), I(1881, 'Coarse Bone Powder'), S(254, 'Spoil')],
  'gde-spoilit-metallicheskuyu-nit-metallic-thread': [I(5549, 'Metallic Thread'), I(1868, 'Thread'), I(1869, 'Iron Ore'), S(254, 'Spoil')],
  'gde-spoilit-mifrilovuyu-rudu-mithril-ore': [I(1876, 'Mithril Ore'), I(1890, 'Mithril Alloy'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-tons-thons': [I(4044, 'Thons'), I(4042, 'Enria'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-prochnyj-shnurok-compound-braid': [I(1889, 'Compound Braid'), I(1878, 'Braided Hemp'), I(1868, 'Thread'), S(254, 'Spoil')],
  'gde-spoilit-adamantitovyj-slitok-adamantite-nugget': [I(1877, 'Adamantite Nugget'), I(1888, 'Synthetic Cokes'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-sinij-mold-mold-hardener': [I(4041, 'Mold Hardener'), I(4040, 'Mold Lubricant'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-kosti-animal-bone': [I(1872, 'Animal Bone'), I(1881, 'Coarse Bone Powder'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-kamennyj-ugol-coal': [I(1870, 'Coal'), I(1879, 'Cokes'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-zheleznuyu-rudu-iron-ore': [I(1869, 'Iron Ore'), I(1880, 'Steel'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-kukes-cokes': [I(1879, 'Cokes'), I(1870, 'Coal'), I(1871, 'Charcoal'), S(254, 'Spoil')],
  'gde-spoilit-orehi-oriharukon-ore': [I(1874, 'Oriharukon Ore'), I(1893, 'Oriharukon'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-zamshu-suede': [I(1866, 'Suede'), I(1885, 'High Grade Suede'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-krasnyj-mold-mold-glue': [I(4039, 'Mold Glue'), I(4040, 'Mold Lubricant'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-verevku-cord': [I(1884, 'Cord'), I(1868, 'Thread'), I(1880, 'Steel'), S(254, 'Spoil')],
  'gde-spoilit-nitki-thread': [I(1868, 'Thread'), I(1884, 'Cord'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-zheltyj-mold-mold-lubricant': [I(4040, 'Mold Lubricant'), I(4041, 'Mold Hardener'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'castles': [I(6841, 'Crown of the Lord'), S(246, 'Seal of Ruler'), I(57, 'Adena'), I(5575, 'Ancient Adena')],
  'buff-mental-shield-full-review': [S(1035, 'Mental Shield'), S(1036, 'Magic Barrier'), S(1304, 'Advanced Block'), I(6659, 'Zaken\'s Earring')],
  'mammon-weapon-upgrade': [I(5575, 'Ancient Adena'), I(2500, 'Dark Legion\'s Edge'), I(6364, 'Forgotten Blade'), I(2133, 'Gemstone A')],
  'gde-spoilit-metallicheskoe-volokno-metallic-fiber': [I(1895, 'Metallic Fiber'), I(1873, 'Silver Nugget'), I(1884, 'Cord'), S(254, 'Spoil')],
  'gde-spoilit-otverditel-metalla-metal-hardener': [I(5220, 'Metal Hardener'), I(1880, 'Steel'), I(1865, 'Varnish'), S(254, 'Spoil')],
  'gde-spoilit-azof-asofe': [I(4043, 'Asofe'), I(4042, 'Enria'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-coarse-bone-powder': [I(1881, 'Coarse Bone Powder'), I(1872, 'Animal Bone'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-enriyu-enria': [I(4042, 'Enria'), I(4043, 'Asofe'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'gde-spoilit-sop-stone-of-purity': [I(1875, 'Stone of Purity'), I(1887, 'Varnish of Purity'), S(254, 'Spoil'), S(42, 'Sweeper')],
  'seven-sings': [I(5575, 'Ancient Adena'), I(2133, 'Gemstone A'), I(2134, 'Gemstone S'), I(5126, 'Dualsword Craft Stamp')],
  'aggro-lineage-2': [S(28, 'Aggression'), S(18, 'Aura of Hate'), S(110, 'Ultimate Defense'), I(6377, 'Imperial Crusader Shield')],
  'monster-position': [S(30, 'Backstab'), S(216, 'Polearm Mastery'), I(6370, 'Saint Spear'), I(6367, 'Angel Slayer')],
  'vicious-stance': [S(312, 'Vicious Stance'), S(1077, 'Focus'), S(1242, 'Death Whisper'), I(7575, 'Draconic Bow')],
}

const bySlug = {}
let resolvedTotal = 0
let fromRichCount = 0
const missingSlugs = []

for (const art of mechanics.articles) {
  const slug = art.slug
  const curated = ARTICLE_CURATED[slug] || []
  const picked = []
  const seenKey = new Set()

  for (const ref of curated) {
    const r = resolveRef(ref)
    if (r && !seenKey.has(`${r.entityKind}:${r.canonicalId}`)) {
      seenKey.add(`${r.entityKind}:${r.canonicalId}`)
      picked.push(r)
    }
  }

  // Supplement with authentic resolved item entities cited directly inside this article's rich tables
  const richArt = rich[slug]
  if (richArt && picked.length < 4) {
    for (const sec of richArt.sections || []) {
      for (const tbl of sec.tables || []) {
        for (const row of tbl.rows || []) {
          for (const cell of row) {
            for (const ent of cell.entities || []) {
              if (ent.kind !== 'item' || !ent.id) continue
              if (picked.length >= 5) break
              const r = resolveRef({ kind: 'item', id: ent.id, label: ent.name, icon: ent.icon })
              if (r && !seenKey.has(`${r.entityKind}:${r.canonicalId}`)) {
                seenKey.add(`${r.entityKind}:${r.canonicalId}`)
                picked.push(r)
                fromRichCount++
              }
            }
          }
        }
      }
    }
  }

  if (picked.length === 0) {
    missingSlugs.push(slug)
  } else {
    resolvedTotal++
  }

  bySlug[slug] = picked.slice(0, 5)
}

// Compute uniqueness metric (distinct primary icon signatures across all 129 articles)
const signatures = new Set(Object.values(bySlug).map((arr) => arr.map((x) => `${x.entityKind}:${x.canonicalId}`).join('|')))

const payload = {
  schemaVersion: 1,
  standard: 'KAOS Contextual Article Icons Standard',
  chronicle: 'Interlude C6',
  generatedAt: new Date().toISOString(),
  stats: {
    totalArticles: mechanics.articles.length,
    articlesWithContextualIcons: resolvedTotal,
    missingArticles: missingSlugs.length,
    distinctIconSets: signatures.size,
    richEntitiesSupplemented: fromRichCount,
  },
  bySlug,
}

fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2), 'utf8')
console.log('BUILT:', OUT_PATH)
console.log('STATS:', payload.stats)
if (missingSlugs.length > 0) console.log('MISSING:', missingSlugs)
db.close()
