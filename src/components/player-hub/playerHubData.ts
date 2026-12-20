import type { KaosToolIconId } from '../visual/KaosToolIcon'
import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type PlayerHubLangText = Record<ShortLang, string>

export interface PlayerHubTileItem {
  id: string
  label: PlayerHubLangText
  route: string
  toolIcon?: KaosToolIconId
  iconKey?: string
  iconId?: number
}

export interface PlayerHubCategoryConfig {
  id: 'equipment' | 'character' | 'encyclopedia' | 'tools' | 'economy' | 'knowledge'
  title: PlayerHubLangText
  subtitle: PlayerHubLangText
  emblemIcon: string
  banner: string
  bannerPosition?: string
  accentArtwork?: {
    image: string
    caption: PlayerHubLangText
    badge: PlayerHubLangText
  }
  items: PlayerHubTileItem[]
}

export const PLAYER_HUB_CATEGORIES: PlayerHubCategoryConfig[] = [
  {
    id: 'equipment',
    title: { pt: 'Equipamentos', en: 'Equipment', ru: 'Экипировка', es: 'Equipamiento' },
    subtitle: {
      pt: 'Armas, sets, joias épicas, SA e forja C6',
      en: 'Weapons, armor sets, epic jewelry & C6 upgrades',
      ru: 'Оружие, сеты, эпик-бижутерия и заточка C6',
      es: 'Armas, sets, joyas épicas, SA y forja C6',
    },
    emblemIcon: 'weapon_arcana_mace_i00.png',
    banner: '/assets/portal2/central-head-equip-c6.webp?v=vf2',
    bannerPosition: 'right 22%',
    items: [
      { id: 'weapons', label: { pt: 'Armas', en: 'Weapons', ru: 'Оружие', es: 'Armas' }, route: '/encyclopedia/weapons', iconKey: 'weapon_arcana_mace_i00.png' },
      { id: 'armors', label: { pt: 'Armaduras', en: 'Armors', ru: 'Броня', es: 'Armaduras' }, route: '/encyclopedia/armors', iconKey: 'armor_t89_b_i00.png' },
      { id: 'sets', label: { pt: 'Sets', en: 'Armor Sets', ru: 'Сеты', es: 'Sets' }, route: '/sets', iconKey: 'armor_t88_b_i00.png' },
      { id: 'jewels', label: { pt: 'Joias', en: 'Jewelry', ru: 'Бижутерия', es: 'Joyas' }, route: '/encyclopedia/jewels', iconKey: 'accessory_ring_of_baium_i00.png' },
      { id: 'sa', label: { pt: 'Special Abilities', en: 'Special Abilities', ru: 'Special Abilities', es: 'Special Abilities' }, route: '/special-abilities', iconKey: 'etc_crystal_red_i00.png' },
      { id: 'enchant', label: { pt: 'Enchant', en: 'Enchant', ru: 'Заточка', es: 'Enchant' }, route: '/mechanics/enchant', iconKey: 'etc_scroll_of_enchant_weapon_i02.png' },
      { id: 'augmentation', label: { pt: 'Augmentation', en: 'Augmentation', ru: 'Аугментация', es: 'Augmentation' }, route: '/augmentation', iconKey: 'etc_mineral_unique_i03.png' },
      { id: 'luxury', label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, route: '/luxury', iconKey: 'etc_jewel_box_i00.png' },
    ],
  },
  {
    id: 'character',
    title: { pt: 'Personagem', en: 'Character', ru: 'Персонаж', es: 'Personaje' },
    subtitle: {
      pt: '89 classes, skills, subclasses, dyes e builds',
      en: '89 classes, skills, subclasses, dyes & builds',
      ru: '89 классов, умения, сабклассы, краски и билды',
      es: '89 clases, skills, subclases, dyes y builds',
    },
    emblemIcon: 'etc_badge_gold_i00.png',
    banner: '/assets/portal2/central-head-char-c6.webp?v=vf2',
    bannerPosition: 'right 18%',
    items: [
      { id: 'classes', label: { pt: 'Classes', en: 'Classes', ru: 'Классы', es: 'Clases' }, route: '/skills', iconKey: 'etc_badge_gold_i00.png' },
      { id: 'skills', label: { pt: 'Skills', en: 'Skills', ru: 'Умения', es: 'Skills' }, route: '/skills', iconKey: 'etc_codex_of_giant_i00.png' },
      { id: 'subclasses', label: { pt: 'Subclasses', en: 'Subclasses', ru: 'Сабклассы', es: 'Subclases' }, route: '/quests?category=subclass', iconKey: 'etc_ancient_tablet_i00.png' },
      { id: 'dyes', label: { pt: 'Dyes & Symbols', en: 'Dyes & Symbols', ru: 'Краски и Символы', es: 'Dyes & Symbols' }, route: '/mechanics/dyes-and-symbols', iconKey: 'etc_lesser_potion_scarlet_i00.png' },
      { id: 'noblesse', label: { pt: 'Noblesse', en: 'Noblesse', ru: 'Noblesse', es: 'Noblesse' }, route: '/quests?category=noblesse', iconKey: 'accessory_noblesse_tiara_i00.png' },
      { id: 'soul-crystal', label: { pt: 'Soul Crystal', en: 'Soul Crystal', ru: 'Soul Crystal', es: 'Soul Crystal' }, route: '/mechanics/soul-crystal-mechanics', iconKey: 'etc_crystal_blue_i00.png' },
      { id: 'simulator', label: { pt: 'Simulador de Char', en: 'Char Simulator', ru: 'Симулятор', es: 'Simulador Char' }, route: '/simulator', iconKey: 'armor_t88_u_i00.png' },
      { id: 'tier-list', label: { pt: 'Tier List C6', en: 'C6 Tier List', ru: 'Тир-лист C6', es: 'Tier List C6' }, route: '/tier-list', iconKey: 'etc_irongate_medal_i00.png' },
    ],
  },
  {
    id: 'encyclopedia',
    title: { pt: 'Enciclopédia', en: 'Encyclopedia', ru: 'Энциклопедия', es: 'Enciclopedia' },
    subtitle: {
      pt: 'Bestiário, Raid & Grand Bosses, quests e mundo',
      en: 'Bestiary, Raid & Grand Bosses, quests & world',
      ru: 'Бестиарий, Рейд и Эпик-боссы, квесты и мир',
      es: 'Bestiario, Raid y Grand Bosses, quests y mundo',
    },
    emblemIcon: 'accessory_necklace_of_valakas_i00.png',
    banner: '/assets/locations/c6/cruma-tower.webp',
    bannerPosition: 'right center',
    items: [
      { id: 'npcs', label: { pt: 'NPCs', en: 'NPCs', ru: 'NPC', es: 'NPCs' }, route: '/encyclopedia/npcs-service', iconKey: 'etc_letter_envelope_i00.png' },
      { id: 'monsters', label: { pt: 'Monstros', en: 'Monsters', ru: 'Монстры', es: 'Monstruos' }, route: '/monsters', iconKey: 'etc_fang_red_i00.png' },
      { id: 'raid-bosses', label: { pt: 'Raid Bosses', en: 'Raid Bosses', ru: 'Рейд-Боссы', es: 'Raid Bosses' }, route: '/encyclopedia/raid-bosses', iconKey: 'etc_gargoyle_claw_i00.png' },
      { id: 'grand-bosses', label: { pt: 'Grand Bosses', en: 'Grand Bosses', ru: 'Эпик-Боссы', es: 'Grand Bosses' }, route: '/encyclopedia/grand-bosses', iconKey: 'accessory_necklace_of_valakas_i00.png' },
      { id: 'dungeons', label: { pt: 'Dungeons', en: 'Dungeons', ru: 'Подземелья', es: 'Mazmorras' }, route: '/map', iconKey: 'etc_old_key_i00.png' },
      { id: 'towns', label: { pt: 'Cidades', en: 'Towns', ru: 'Города', es: 'Ciudades' }, route: '/map', iconKey: 'etc_map_ivory_i00.png' },
      { id: 'quests', label: { pt: 'Quests', en: 'Quests', ru: 'Квесты', es: 'Quests' }, route: '/quests', iconKey: 'etc_mark_yellow_i00.png' },
      { id: 'graph', label: { pt: 'Grafo de Conexões', en: 'Knowledge Graph', ru: 'Граф Связей', es: 'Grafo Conexiones' }, route: '/graph', iconKey: 'etc_crystal_ball_blue_i00.png' },
    ],
  },
  {
    id: 'tools',
    title: { pt: 'Ferramentas', en: 'Tools', ru: 'Инструменты', es: 'Herramientas' },
    subtitle: {
      pt: 'Craft Workshop, Smart Farm, teleporte e utilitários',
      en: 'Craft Workshop, Smart Farm, teleport & calculators',
      ru: 'Крафт, Smart Farm, телепорт и калькуляторы',
      es: 'Craft Workshop, Smart Farm, teleporte y utilidades',
    },
    emblemIcon: 'etc_box_of_adventure_1_i00.png',
    banner: '/assets/portal2/central-head-tools-c6.webp?v=vf2',
    bannerPosition: 'right 20%',
    items: [
      { id: 'workshop', label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, route: '/workshop', toolIcon: 'craft-workshop' },
      { id: 'smart-farm', label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, route: '/farm', toolIcon: 'smart-farm' },
      { id: 'teleport', label: { pt: 'Smart Teleport', en: 'Smart Teleport', ru: 'Smart Teleport', es: 'Smart Teleport' }, route: '/teleport-cost', toolIcon: 'smart-teleport' },
      { id: 'xp-curve', label: { pt: 'Curva de XP', en: 'XP Curve', ru: 'Кривая XP', es: 'Curva de XP' }, route: '/xp-curve', toolIcon: 'calculators' },
      { id: 'mob-comp', label: { pt: 'Comparador Mobs', en: 'Mob Comparator', ru: 'Сравнение Мобов', es: 'Comparador Mobs' }, route: '/mob-comparator', toolIcon: 'comparators' },
      { id: 'companion', label: { pt: 'Smart Companion', en: 'Smart Companion', ru: 'Smart Companion', es: 'Smart Companion' }, route: '/companion', iconKey: 'etc_dragon_flute_i00.png' },
      { id: 'msg-studio', label: { pt: 'Message Studio', en: 'Message Studio', ru: 'Редактор', es: 'Message Studio' }, route: '/msg-editor', iconKey: 'etc_feather_gold_i00.png' },
      { id: 'workspace', label: { pt: 'Workspace KAOS', en: 'KAOS Workspace', ru: 'Рабочая Зона', es: 'Workspace KAOS' }, route: '/workspace', iconKey: 'etc_box_of_adventure_1_i00.png' },
    ],
  },
  {
    id: 'economy',
    title: { pt: 'Economia', en: 'Economy', ru: 'Экономика', es: 'Economía' },
    subtitle: {
      pt: 'Mercado de Giran, recipes, materiais e drop/spoil',
      en: 'Giran trade, recipes, materials & drop/spoil',
      ru: 'Рынок Гирана, рецепты, ресурсы и дроп/спойл',
      es: 'Mercado de Giran, recetas, materiales y drop/spoil',
    },
    emblemIcon: 'etc_coin_of_fair_i00.png',
    banner: '/assets/locations/c6/giran-castle-town.webp',
    bannerPosition: 'right center',
    accentArtwork: {
      image: '/assets/locations/c6/giran-castle-town.webp',
      badge: { pt: 'COMÉRCIO C6', en: 'C6 TRADE', ru: 'ТОРГОВЛЯ C6', es: 'COMERCIO C6' },
      caption: {
        pt: 'Giran · Rotas de Craft & Adena',
        en: 'Giran · Craft & Adena Routes',
        ru: 'Гиран · Крафт и Адена',
        es: 'Giran · Rutas de Craft y Adena',
      },
    },
    items: [
      { id: 'market', label: { pt: 'Market', en: 'Market', ru: 'Рынок', es: 'Market' }, route: '/craft', toolIcon: 'market' },
      { id: 'crafter', label: { pt: 'Crafter Recipes', en: 'Crafter Recipes', ru: 'Crafter Recipes', es: 'Crafter Recipes' }, route: '/side', toolIcon: 'crafter-recipes' },
      { id: 'materials', label: { pt: 'Materiais', en: 'Materials', ru: 'Ресурсы', es: 'Materiales' }, route: '/encyclopedia/materials', iconKey: 'etc_mithril_ore_i00.png' },
      { id: 'drop-spoil', label: { pt: 'Drop & Spoil', en: 'Drop & Spoil', ru: 'Дроп и Спойл', es: 'Drop y Spoil' }, route: '/encyclopedia/recipes', toolIcon: 'drop-spoil' },
      { id: 'trades', label: { pt: 'Trocas', en: 'Trades', ru: 'Обмен', es: 'Intercambios' }, route: '/encyclopedia/trades', iconKey: 'etc_coin_of_fair_i00.png' },
      { id: 'recipe-tracker', label: { pt: 'Recipe Tracker', en: 'Recipe Tracker', ru: 'Трекер Рецептов', es: 'Recipe Tracker' }, route: '/recipes', iconKey: 'etc_paper_white_i00.png' },
    ],
  },
  {
    id: 'knowledge',
    title: { pt: 'Conhecimento', en: 'Knowledge', ru: 'Знания', es: 'Conocimiento' },
    subtitle: {
      pt: 'Seven Signs, Olympiad, Clan Halls e 129 guias C6',
      en: 'Seven Signs, Olympiad, Clan Halls & 129 C6 guides',
      ru: 'Seven Signs, Олимпиада, Клан Холлы и 129 гайдов',
      es: 'Seven Signs, Olympiad, Clan Halls y 129 guías C6',
    },
    emblemIcon: 'etc_magic_book_blue_i00.png',
    banner: '/assets/locations/c6/ivory-tower.webp',
    bannerPosition: 'right center',
    accentArtwork: {
      image: '/assets/portal2/knowledge-seven-signs-retro.webp?v=v13',
      badge: { pt: 'ARQUIVO DE ADEN', en: 'ADEN ARCHIVE', ru: 'АРХИВ АДЕНА', es: 'ARCHIVO DE ADEN' },
      caption: {
        pt: 'Sistemas & Crônicas Interlude',
        en: 'Interlude Systems & Chronicles',
        ru: 'Системы и хроники Interlude',
        es: 'Sistemas y Crónicas Interlude',
      },
    },
    items: [
      { id: 'seven-signs', label: { pt: 'Seven Signs', en: 'Seven Signs', ru: 'Seven Signs', es: 'Seven Signs' }, route: '/seven-signs', iconKey: 'etc_water_rune_i00.png' },
      { id: 'olympiad', label: { pt: 'Olympiad & Hero', en: 'Olympiad & Hero', ru: 'Olympiad & Hero', es: 'Olympiad & Hero' }, route: '/olympiad', iconKey: 'weapon_the_sword_of_hero_i00.png' },
      { id: 'clan-hall', label: { pt: 'Clan & Clan Hall', en: 'Clan & Clan Hall', ru: 'Clan & Clan Hall', es: 'Clan & Clan Hall' }, route: '/clan-hall', iconKey: 'etc_crest_red_i00.png' },
      { id: 'mechanics', label: { pt: 'Mecânicas', en: 'Mechanics', ru: 'Механики', es: 'Mecánicas' }, route: '/mechanics', iconKey: 'etc_mechanic_box_i00.png' },
      { id: 'guides', label: { pt: 'Guias C6', en: 'C6 Guides', ru: 'Гайды C6', es: 'Guías C6' }, route: '/mechanics', iconKey: 'etc_magic_book_blue_i00.png' },
      { id: 'map', label: { pt: 'Mapa 2D / 3D', en: '2D / 3D Map', ru: 'Карта 2D / 3D', es: 'Mapa 2D / 3D' }, route: '/map', iconKey: 'etc_map_yellow_i00.png' },
    ],
  },
]
