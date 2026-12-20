import type { KaosToolIconId } from '../../components/visual/KaosToolIcon'
import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type LText = Record<ShortLang, string>

export interface Portal2Copy {
  videoAria: string
  videoPause: string
  videoPlay: string
  adRowAria: string
  adEmptyTitle: string
  adEmptySub: string
  adBadge: string
  centralEyebrow: string
  centralTitle: string
  centralSubtitle: string
  journeyEyebrow: string
  journeyTitle: string
  knowledgeEyebrow: string
  knowledgeTitle: string
  featuredGuidesAria: string
  readFullGuide: string
  carouselPrev: string
  carouselNext: string
  carouselPause: string
  carouselResume: string
  newsEyebrow: string
  newsTitle: string
  newsAllBtn: string
  communityEyebrow: string
  communityTitle: string
  communitySubtitle: string
}

export const PORTAL2_COPY: Record<ShortLang, Portal2Copy> = {
  pt: {
    videoAria: 'Apresentação KAOS Atlas Interlude C6',
    videoPause: 'Pausar vídeo',
    videoPlay: 'Reproduzir vídeo',
    adRowAria: 'Publicidade de servidores Lineage II Interlude C6',
    adEmptyTitle: 'Anuncie seu servidor aqui',
    adEmptySub: 'Espaço publicitário 468×90 · PNG, JPG, WebP ou GIF',
    adBadge: 'Servidor C6',
    centralEyebrow: 'MAPA VISUAL COMPLETO DO PORTAL',
    centralTitle: 'Central do Jogador',
    centralSubtitle: 'Acesso direto a todas as ferramentas, catálogos, economia e guias do Lineage II Interlude C6.',
    journeyEyebrow: 'PROGRESSÃO LINEAGE II INTERLUDE C6',
    journeyTitle: 'Jornada do Aventureiro',
    knowledgeEyebrow: 'ENCICLOPÉDIA & SISTEMAS C6',
    knowledgeTitle: 'Conhecimento de Aden',
    featuredGuidesAria: 'Guias em destaque de Aden',
    readFullGuide: 'Ler guia completo',
    carouselPrev: 'Guia anterior',
    carouselNext: 'Próximo guia',
    carouselPause: 'Pausar rotação',
    carouselResume: 'Retomar rotação',
    newsEyebrow: 'DIÁRIO DE ADEN',
    newsTitle: 'Novidades do Portal',
    newsAllBtn: 'Ver todas no Feed →',
    communityEyebrow: 'REINO DE ADEN · KAOS HUB',
    communityTitle: 'Comunidade de Aden',
    communitySubtitle: 'Clãs ativos, Constant Parties, servidores Interlude C6 e nossa comunidade no Discord.',
  },
  en: {
    videoAria: 'KAOS Atlas Interlude C6 Showcase',
    videoPause: 'Pause video',
    videoPlay: 'Play video',
    adRowAria: 'Lineage II Interlude C6 server advertising',
    adEmptyTitle: 'Advertise your server here',
    adEmptySub: '468×90 ad banner slot · PNG, JPG, WebP or GIF',
    adBadge: 'C6 Server',
    centralEyebrow: 'COMPLETE PORTAL VISUAL SITEMAP',
    centralTitle: 'Player Hub',
    centralSubtitle: 'Direct access to every tool, catalog, economy system, and guide for Lineage II Interlude C6.',
    journeyEyebrow: 'LINEAGE II INTERLUDE C6 PROGRESSION',
    journeyTitle: 'Adventurer’s Journey',
    knowledgeEyebrow: 'ENCYCLOPEDIA & C6 SYSTEMS',
    knowledgeTitle: 'Knowledge of Aden',
    featuredGuidesAria: 'Featured guides of Aden',
    readFullGuide: 'Read full guide',
    carouselPrev: 'Previous guide',
    carouselNext: 'Next guide',
    carouselPause: 'Pause rotation',
    carouselResume: 'Resume rotation',
    newsEyebrow: 'ADEN CHRONICLE',
    newsTitle: 'Portal News',
    newsAllBtn: 'View all in Feed →',
    communityEyebrow: 'REALM OF ADEN · KAOS HUB',
    communityTitle: 'Community of Aden',
    communitySubtitle: 'Active clans, Constant Parties, Interlude C6 servers, and our Discord community.',
  },
  ru: {
    videoAria: 'Презентация KAOS Atlas Interlude C6',
    videoPause: 'Пауза',
    videoPlay: 'Воспроизвести',
    adRowAria: 'Реклама серверов Lineage II Interlude C6',
    adEmptyTitle: 'Рекламируйте свой сервер здесь',
    adEmptySub: 'Баннер 468×90 · PNG, JPG, WebP или GIF',
    adBadge: 'Сервер C6',
    centralEyebrow: 'ПОЛНАЯ КАРТА ПОРТАЛА',
    centralTitle: 'Центр Игрока',
    centralSubtitle: 'Прямой доступ ко всем инструментам, каталогам, экономике и гайдам Interlude C6.',
    journeyEyebrow: 'ПРОГРЕСС LINEAGE II INTERLUDE C6',
    journeyTitle: 'Путь Искателя Приключений',
    knowledgeEyebrow: 'ЭНЦИКЛОПЕДИЯ И СИСТЕМЫ C6',
    knowledgeTitle: 'Знания Адена',
    featuredGuidesAria: 'Избранные гайды Адена',
    readFullGuide: 'Читать полный гайд',
    carouselPrev: 'Предыдущий гайд',
    carouselNext: 'Следующий гайд',
    carouselPause: 'Остановить слайдер',
    carouselResume: 'Возобновить слайдер',
    newsEyebrow: 'ХРОНИКИ АДЕНА',
    newsTitle: 'Новости портала',
    newsAllBtn: 'Все новости →',
    communityEyebrow: 'МИР АДЕНА · KAOS HUB',
    communityTitle: 'Сообщество Адена',
    communitySubtitle: 'Активные кланы, конст-пати, серверы Interlude C6 и наше сообщество в Discord.',
  },
  es: {
    videoAria: 'Presentación KAOS Atlas Interlude C6',
    videoPause: 'Pausar video',
    videoPlay: 'Reproducir video',
    adRowAria: 'Publicidad de servidores Lineage II Interlude C6',
    adEmptyTitle: 'Anuncia tu servidor aquí',
    adEmptySub: 'Espacio 468×90 · PNG, JPG, WebP o GIF',
    adBadge: 'Servidor C6',
    centralEyebrow: 'MAPA VISUAL COMPLETO DEL PORTAL',
    centralTitle: 'Central del Jugador',
    centralSubtitle: 'Acceso directo a todas las herramientas, catálogos, economía y guías de Lineage II Interlude C6.',
    journeyEyebrow: 'PROGRESIÓN LINEAGE II INTERLUDE C6',
    journeyTitle: 'Jornada del Aventurero',
    knowledgeEyebrow: 'ENCICLOPEDIA Y SISTEMAS C6',
    knowledgeTitle: 'Conocimiento de Aden',
    featuredGuidesAria: 'Guías destacadas de Aden',
    readFullGuide: 'Leer guía completa',
    carouselPrev: 'Guía anterior',
    carouselNext: 'Siguiente guía',
    carouselPause: 'Pausar rotación',
    carouselResume: 'Reanudar rotación',
    newsEyebrow: 'CRÓNICAS DE ADEN',
    newsTitle: 'Novedades del Portal',
    newsAllBtn: 'Ver todo en el Feed →',
    communityEyebrow: 'REINO DE ADEN · KAOS HUB',
    communityTitle: 'Comunidad de Aden',
    communitySubtitle: 'Clanes activos, Constant Parties, servidores Interlude C6 y nuestra comunidad en Discord.',
  },
}

export interface CentralSitemapEntry {
  label: LText
  route: string
  toolIcon?: KaosToolIconId
  iconId?: number
  iconKey?: string
}

export interface CentralSitemapGroup {
  id: 'equipment' | 'character' | 'encyclopedia' | 'tools' | 'economy' | 'knowledge'
  title: LText
  banner: string
  items: CentralSitemapEntry[]
}

export const CENTRAL_SITEMAP_GROUPS: CentralSitemapGroup[] = [
  {
    id: 'equipment',
    title: { pt: 'Equipamentos', en: 'Equipment', ru: 'Экипировка', es: 'Equipamiento' },
    banner: '/assets/portal2/central-head-equip-c6.webp?v=vf2',
    items: [
      { label: { pt: 'Armas', en: 'Weapons', ru: 'Оружие', es: 'Armas' }, route: '/encyclopedia/weapons', iconKey: 'weapon_arcana_mace_i00.png' },
      { label: { pt: 'Armaduras', en: 'Armors', ru: 'Броня', es: 'Armaduras' }, route: '/encyclopedia/armors', iconKey: 'armor_t89_b_i00.png' },
      { label: { pt: 'Sets', en: 'Armor Sets', ru: 'Сеты', es: 'Sets' }, route: '/sets', iconKey: 'armor_t88_b_i00.png' },
      { label: { pt: 'Joias', en: 'Jewelry', ru: 'Бижутерия', es: 'Joyas' }, route: '/encyclopedia/jewels', iconKey: 'accessory_ring_of_baium_i00.png' },
      { label: { pt: 'Special Abilities', en: 'Special Abilities', ru: 'Special Abilities', es: 'Special Abilities' }, route: '/special-abilities', iconKey: 'etc_crystal_red_i00.png' },
      { label: { pt: 'Enchant', en: 'Enchant', ru: 'Заточка', es: 'Enchant' }, route: '/mechanics/enchant', iconKey: 'etc_scroll_of_enchant_weapon_i02.png' },
      { label: { pt: 'Augmentation', en: 'Augmentation', ru: 'Аугментация', es: 'Augmentation' }, route: '/augmentation', iconKey: 'etc_mineral_unique_i03.png' },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, route: '/luxury', iconKey: 'etc_jewel_box_i00.png' },
    ],
  },
  {
    id: 'character',
    title: { pt: 'Personagem', en: 'Character', ru: 'Персонаж', es: 'Personaje' },
    banner: '/assets/portal2/central-head-char-c6.webp?v=vf2',
    items: [
      { label: { pt: 'Classes', en: 'Classes', ru: 'Классы', es: 'Clases' }, route: '/skills', iconKey: 'etc_badge_gold_i00.png' },
      { label: { pt: 'Skills', en: 'Skills', ru: 'Умения', es: 'Skills' }, route: '/skills', iconKey: 'etc_codex_of_giant_i00.png' },
      { label: { pt: 'Subclasses', en: 'Subclasses', ru: 'Сабклассы', es: 'Subclases' }, route: '/quests?category=subclass', iconKey: 'etc_ancient_tablet_i00.png' },
      { label: { pt: 'Dyes & Symbols', en: 'Dyes & Symbols', ru: 'Краски и Символы', es: 'Dyes & Symbols' }, route: '/mechanics/dyes-and-symbols', iconKey: 'etc_lesser_potion_scarlet_i00.png' },
      { label: { pt: 'Noblesse', en: 'Noblesse', ru: 'Noblesse', es: 'Noblesse' }, route: '/quests?category=noblesse', iconKey: 'accessory_noblesse_tiara_i00.png' },
      { label: { pt: 'Soul Crystal', en: 'Soul Crystal', ru: 'Soul Crystal', es: 'Soul Crystal' }, route: '/mechanics/soul-crystal-mechanics', iconKey: 'etc_crystal_blue_i00.png' },
      { label: { pt: 'Simulador de Char', en: 'Char Simulator', ru: 'Симулятор Персонажа', es: 'Simulador Char' }, route: '/simulator', iconKey: 'armor_t88_u_i00.png' },
      { label: { pt: 'Tier List C6', en: 'C6 Tier List', ru: 'Тир-лист C6', es: 'Tier List C6' }, route: '/tier-list', iconKey: 'etc_irongate_medal_i00.png' },
    ],
  },
  {
    id: 'encyclopedia',
    title: { pt: 'Enciclopédia', en: 'Encyclopedia', ru: 'Энциклопедия', es: 'Enciclopedia' },
    banner: '/assets/locations/c6/cruma-tower.webp',
    items: [
      { label: { pt: 'NPCs', en: 'NPCs', ru: 'NPC', es: 'NPCs' }, route: '/encyclopedia/npcs-service', iconKey: 'etc_letter_envelope_i00.png' },
      { label: { pt: 'Monstros', en: 'Monsters', ru: 'Монстры', es: 'Monstruos' }, route: '/monsters', iconKey: 'etc_fang_red_i00.png' },
      { label: { pt: 'Raid Bosses', en: 'Raid Bosses', ru: 'Рейд-Боссы', es: 'Raid Bosses' }, route: '/encyclopedia/raid-bosses', iconKey: 'etc_gargoyle_claw_i00.png' },
      { label: { pt: 'Grand Bosses', en: 'Grand Bosses', ru: 'Эпик-Боссы', es: 'Grand Bosses' }, route: '/encyclopedia/grand-bosses', iconKey: 'accessory_necklace_of_valakas_i00.png' },
      { label: { pt: 'Dungeons', en: 'Dungeons', ru: 'Подземелья', es: 'Mazmorras' }, route: '/map', iconKey: 'etc_old_key_i00.png' },
      { label: { pt: 'Cidades', en: 'Towns', ru: 'Города', es: 'Ciudades' }, route: '/map', iconKey: 'etc_map_ivory_i00.png' },
      { label: { pt: 'Quests', en: 'Quests', ru: 'Квесты', es: 'Quests' }, route: '/quests', iconKey: 'etc_mark_yellow_i00.png' },
      { label: { pt: 'Grafo de Conexões', en: 'Knowledge Graph', ru: 'Граф Связей', es: 'Grafo Conexiones' }, route: '/graph', iconKey: 'etc_crystal_ball_blue_i00.png' },
    ],
  },
  {
    id: 'tools',
    title: { pt: 'Ferramentas', en: 'Tools', ru: 'Инструменты', es: 'Herramientas' },
    banner: '/assets/portal2/central-head-tools-c6.webp?v=vf2',
    items: [
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, route: '/workshop', toolIcon: 'craft-workshop' },
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, route: '/farm', toolIcon: 'smart-farm' },
      { label: { pt: 'Smart Teleport', en: 'Smart Teleport', ru: 'Smart Teleport', es: 'Smart Teleport' }, route: '/teleport-cost', toolIcon: 'smart-teleport' },
      { label: { pt: 'Curva de XP', en: 'XP Curve', ru: 'Кривая XP', es: 'Curva de XP' }, route: '/xp-curve', toolIcon: 'calculators' },
      { label: { pt: 'Comparador Mobs', en: 'Mob Comparator', ru: 'Сравнение Мобов', es: 'Comparador Mobs' }, route: '/mob-comparator', toolIcon: 'comparators' },
      { label: { pt: 'Smart Companion', en: 'Smart Companion', ru: 'Smart Companion', es: 'Smart Companion' }, route: '/companion', iconKey: 'etc_dragon_flute_i00.png' },
      { label: { pt: 'Message Studio', en: 'Message Studio', ru: 'Редактор Сообщений', es: 'Message Studio' }, route: '/msg-editor', iconKey: 'etc_feather_gold_i00.png' },
      { label: { pt: 'Workspace KAOS', en: 'KAOS Workspace', ru: 'Рабочая Зона', es: 'Workspace KAOS' }, route: '/workspace', iconKey: 'etc_box_of_adventure_1_i00.png' },
    ],
  },
  {
    id: 'economy',
    title: { pt: 'Economia', en: 'Economy', ru: 'Экономика', es: 'Economía' },
    banner: '/assets/locations/c6/giran-castle-town.webp',
    items: [
      { label: { pt: 'Market', en: 'Market', ru: 'Рынок', es: 'Market' }, route: '/craft', toolIcon: 'market' },
      { label: { pt: 'Crafter Recipes', en: 'Crafter Recipes', ru: 'Crafter Recipes', es: 'Crafter Recipes' }, route: '/side', toolIcon: 'crafter-recipes' },
      { label: { pt: 'Materiais', en: 'Materials', ru: 'Ресурсы', es: 'Materiales' }, route: '/encyclopedia/materials', iconKey: 'etc_mithril_ore_i00.png' },
      { label: { pt: 'Drop & Spoil', en: 'Drop & Spoil', ru: 'Дроп и Спойл', es: 'Drop y Spoil' }, route: '/encyclopedia/recipes', toolIcon: 'drop-spoil' },
      { label: { pt: 'Trocas', en: 'Trades', ru: 'Обмен', es: 'Intercambios' }, route: '/encyclopedia/trades', iconKey: 'etc_coin_of_fair_i00.png' },
      { label: { pt: 'Recipe Tracker', en: 'Recipe Tracker', ru: 'Трекер Рецептов', es: 'Recipe Tracker' }, route: '/recipes', iconKey: 'etc_paper_white_i00.png' },
    ],
  },
  {
    id: 'knowledge',
    title: { pt: 'Conhecimento', en: 'Knowledge', ru: 'Знания', es: 'Conocimiento' },
    banner: '/assets/locations/c6/ivory-tower.webp',
    items: [
      { label: { pt: 'Seven Signs', en: 'Seven Signs', ru: 'Seven Signs', es: 'Seven Signs' }, route: '/seven-signs', iconKey: 'etc_water_rune_i00.png' },
      { label: { pt: 'Olympiad & Hero', en: 'Olympiad & Hero', ru: 'Olympiad & Hero', es: 'Olympiad & Hero' }, route: '/olympiad', iconKey: 'weapon_the_sword_of_hero_i00.png' },
      { label: { pt: 'Clan & Clan Hall', en: 'Clan & Clan Hall', ru: 'Clan & Clan Hall', es: 'Clan & Clan Hall' }, route: '/clan-hall', iconKey: 'etc_crest_red_i00.png' },
      { label: { pt: 'Mecânicas', en: 'Mechanics', ru: 'Механики', es: 'Mecánicas' }, route: '/mechanics', iconKey: 'etc_mechanic_box_i00.png' },
      { label: { pt: 'Guias C6', en: 'C6 Guides', ru: 'Гайды C6', es: 'Guías C6' }, route: '/mechanics', iconKey: 'etc_magic_book_blue_i00.png' },
      { label: { pt: 'Mapa 2D / 3D', en: '2D / 3D Map', ru: 'Карта 2D / 3D', es: 'Mapa 2D / 3D' }, route: '/map', iconKey: 'etc_map_yellow_i00.png' },
    ],
  },
]

export interface JourneyPanelItem {
  id: 'class-1' | 'class-2' | 'class-3' | 'noblesse'
  levelBadge: LText
  title: LText
  subtitle: LText
  requirement: LText
  route: string
  image: string
  iconId: number
  iconKey: string
}

export const JOURNEY_PANELS: JourneyPanelItem[] = [
  {
    id: 'class-1',
    levelBadge: { pt: 'Lv. 20', en: 'Lv. 20', ru: 'Ур. 20', es: 'Nv. 20' },
    title: { pt: '1ª Classe', en: '1st Class', ru: '1-я Профессия', es: '1ª Clase' },
    subtitle: {
      pt: '18 quests oficiais de mudança inicial',
      en: '18 official first class transfer quests',
      ru: '18 официальных квестов 1-й профы',
      es: '18 quests oficiales de 1ª profesión',
    },
    requirement: {
      pt: 'Nível 18–20 · Vilas Iniciais',
      en: 'Level 18–20 · Starter Villages',
      ru: 'Уровень 18–20 · Стартовые деревни',
      es: 'Nivel 18–20 · Aldeas Iniciales',
    },
    route: '/quests?category=class-1',
    image: '/assets/portal2/journey-class-1-c6.webp?v=vf3',
    iconId: 1145,
    iconKey: 'etc_letter_red_i00.png',
  },
  {
    id: 'class-2',
    levelBadge: { pt: 'Lv. 40', en: 'Lv. 40', ru: 'Ур. 40', es: 'Nv. 40' },
    title: { pt: '2ª Classe', en: '2nd Class', ru: '2-я Профессия', es: '2ª Clase' },
    subtitle: {
      pt: 'As 3 Marks oficiais (Lv. 35, 37 e 39)',
      en: 'The 3 official Marks (Lv. 35, 37 & 39)',
      ru: '3 официальные марки (35, 37 и 39 ур.)',
      es: 'Las 3 Marks oficiales (Nv. 35, 37 y 39)',
    },
    requirement: {
      pt: '23 quests · 31 classes · Giran',
      en: '23 quests · 31 classes · Giran',
      ru: '23 квеста · 31 класс · Гиран',
      es: '23 quests · 31 clases · Giran',
    },
    route: '/quests?category=class-2',
    image: '/assets/portal2/journey-class-2-c6.webp?v=vf3',
    iconId: 2627,
    iconKey: 'etc_mark_yellow_i00.png',
  },
  {
    id: 'class-3',
    levelBadge: { pt: 'Lv. 76', en: 'Lv. 76', ru: 'Ур. 76', es: 'Nv. 76' },
    title: { pt: '3ª Classe', en: '3rd Class', ru: '3-я Профессия', es: '3ª Clase' },
    subtitle: {
      pt: 'Tablets of Vision & Stone of Commune',
      en: 'Tablets of Vision & Stone of Commune',
      ru: 'Tablets of Vision и Stone of Commune',
      es: 'Tablets of Vision y Stone of Commune',
    },
    requirement: {
      pt: '31 sagas · Nível 76 · Ketra/Varka',
      en: '31 sagas · Level 76 · Ketra/Varka',
      ru: '31 квест · Уровень 76 · Ketra/Varka',
      es: '31 sagas · Nivel 76 · Ketra/Varka',
    },
    route: '/quests?category=class-3',
    image: '/assets/portal2/journey-class-3-c6.webp?v=vf3',
    iconId: 7061,
    iconKey: 'etc_ancient_tablet_i00.png',
  },
  {
    id: 'noblesse',
    levelBadge: { pt: 'Subclass 75', en: 'Subclass 75', ru: 'Сабкласс 75', es: 'Subclass 75' },
    title: { pt: 'Noblesse', en: 'Noblesse', ru: 'Noblesse (Нублес)', es: 'Noblesse' },
    subtitle: {
      pt: 'Possessor of a Precious Soul 1–4 + Barakiel',
      en: 'Possessor of a Precious Soul 1–4 + Barakiel',
      ru: 'Possessor of a Precious Soul 1–4 + Баракиэль',
      es: 'Possessor of a Precious Soul 1–4 + Barakiel',
    },
    requirement: {
      pt: 'Subclass Lv. 50→75 · Grand Olympiad',
      en: 'Subclass Lv. 50→75 · Grand Olympiad',
      ru: 'Сабкласс 50→75 · Олимпиада',
      es: 'Subclass Nv. 50→75 · Grand Olympiad',
    },
    route: '/quests?category=noblesse',
    image: '/assets/portal2/journey-noblesse-c6.webp?v=vf3',
    iconId: 7694,
    iconKey: 'accessory_noblesse_tiara_i00.png',
  },
]

export interface FeaturedGuideSlide {
  id: string
  tag: LText
  title: LText
  description: LText
  route: string
  image: string
}

export const FEATURED_GUIDES: FeaturedGuideSlide[] = [
  {
    id: 'seven-signs',
    tag: { pt: 'SISTEMA C6 · 14 DIAS', en: 'C6 SYSTEM · 14 DAYS', ru: 'СИСТЕМА C6 · 14 ДНЕЙ', es: 'SISTEMA C6 · 14 DÍAS' },
    title: { pt: 'Seven Signs, Catacumbas & Mammons', en: 'Seven Signs, Catacombs & Mammons', ru: 'Seven Signs, Катакомбы и Маммоны', es: 'Seven Signs, Catacumbas y Mammons' },
    description: {
      pt: 'Ciclos de Dawn vs. Dusk, conversão de Seal Stones em Ancient Adena (3:5:10), 14 dungeons e serviços de Unseal e Upgrade.',
      en: 'Dawn vs. Dusk cycles, Seal Stones to Ancient Adena (3:5:10) rates, 14 dungeons, and Mammon Unseal & Upgrade services.',
      ru: 'Циклы Dawn и Dusk, курс Seal Stones в Ancient Adena (3:5:10), 14 подземелий и услуги Маммонов.',
      es: 'Ciclos Dawn vs. Dusk, tasas Seal Stones a Ancient Adena (3:5:10), 14 mazmorras y servicios Mammon.',
    },
    route: '/seven-signs',
    image: '/assets/portal2/knowledge-seven-signs-retro.webp?v=v13',
  },
  {
    id: 'olympiad-hero',
    tag: { pt: 'COMPETITIVO · MENSAL', en: 'COMPETITIVE · MONTHLY', ru: 'СОРЕВНОВАНИЕ · МЕСЯЦ', es: 'COMPETITIVO · MENSUAL' },
    title: { pt: 'Grand Olympiad, Infinity Weapons & Hero Skills', en: 'Grand Olympiad, Infinity Weapons & Hero Skills', ru: 'Великая Олимпиада, Оружие и Умения Hero', es: 'Grand Olympiad, Armas Infinity y Hero Skills' },
    description: {
      pt: 'Requisitos de Noblesse, regras 1v1, pontuação, Noblesse Gate Pass, todas as 11 armas Infinity e as 5 habilidades de Hero.',
      en: 'Noblesse prerequisites, 1v1 rules, scoring, Noblesse Gate Pass, all 11 Infinity weapons, and the 5 Hero skills.',
      ru: 'Требования Noblesse, правила 1v1, очки, Gate Pass, 11 видов оружия Infinity и 5 умений Героя.',
      es: 'Requisitos Noblesse, reglas 1v1, puntos, Gate Pass, las 11 armas Infinity y las 5 habilidades de Hero.',
    },
    route: '/olympiad',
    image: '/assets/portal2/knowledge-olympiad-retro.webp?v=v13',
  },
  {
    id: 'clan-hall',
    tag: { pt: 'GUILDA & CASTELOS', en: 'CLANS & CASTLES', ru: 'КЛАНЫ И ЗАМКИ', es: 'CLANES Y CASTILLOS' },
    title: { pt: 'Clan Levels 0–8, CRP, Academy & Clan Halls', en: 'Clan Levels 0–8, CRP, Academy & Clan Halls', ru: 'Уровни клана 0–8, CRP, Академия и Клан Холлы', es: 'Niveles de Clan 0–8, CRP, Academy y Clan Halls' },
    description: {
      pt: 'Tabela oficial de SP/Adena/CRP, graduação da Academy, 38 Clan Halls leiloados por cidade e os 6 salões conquistáveis.',
      en: 'Official SP/Adena/CRP table, Academy graduation, all 38 auctionable Clan Halls by city, and the 6 conquerable halls.',
      ru: 'Таблица уровней клана, выпуск Академии, все 38 аукционных и 6 захватываемых Клан Холлов.',
      es: 'Tabla oficial de SP/Adena/CRP, graduación Academy, 38 Clan Halls de subasta y 6 conquistables.',
    },
    route: '/clan-hall',
    image: '/assets/portal2/knowledge-clan-hall-retro.webp?v=v13',
  },
  {
    id: 'subclass-noblesse',
    tag: { pt: 'JORNADA ENDGAME', en: 'ENDGAME JOURNEY', ru: 'ЭНДГЕЙМ ПУТЬ', es: 'JORNADA ENDGAME' },
    title: { pt: 'Fate’s Whisper (#234) & Mimir’s Elixir (#235)', en: 'Fate’s Whisper (#234) & Mimir’s Elixir (#235)', ru: 'Fate’s Whisper (#234) и Mimir’s Elixir (#235)', es: 'Fate’s Whisper (#234) y Mimir’s Elixir (#235)' },
    description: {
      pt: 'Cadeia completa de Subclass com mapa GPS interativo, retratos de NPCs e spawns de Cabrio, Hallate, Kernon, Golkonda e Baium.',
      en: 'Complete Subclass chain with interactive GPS map, NPC portraits, and Cabrio, Hallate, Kernon, Golkonda & Baium spawns.',
      ru: 'Полная цепочка сабкласса с картой GPS, портретами NPC и боссами Cabrio, Hallate, Kernon, Golkonda и Baium.',
      es: 'Cadena completa de Subclass con mapa GPS, retratos NPC y jefes Cabrio, Hallate, Kernon, Golkonda y Baium.',
    },
    route: '/quests?category=subclass',
    image: '/assets/portal2/knowledge-mechanics-retro.webp?v=v13',
  },
]

export const KNOWLEDGE_PILLAR_LINKS = [
  {
    id: 'seven-signs',
    title: { pt: 'Seven Signs', en: 'Seven Signs', ru: 'Seven Signs', es: 'Seven Signs' },
    sub: { pt: 'Ciclos · Dawn/Dusk · Catacumbas · Mammons', en: 'Cycles · Dawn/Dusk · Catacombs · Mammons', ru: 'Циклы · Катакомбы · Маммоны', es: 'Ciclos · Catacumbas · Mammons' },
    route: '/seven-signs',
    bg: '/assets/portal2/knowledge-seven-signs-retro.webp?v=v13',
    iconId: 6360,
    iconKey: 'etc_water_rune_i00.png',
  },
  {
    id: 'olympiad',
    title: { pt: 'Olympiad & Hero', en: 'Olympiad & Hero', ru: 'Olympiad & Hero', es: 'Olympiad & Hero' },
    sub: { pt: 'Noblesse · Pontos · 11 Infinity · 5 Hero Skills', en: 'Noblesse · Points · 11 Infinity · 5 Hero Skills', ru: 'Noblesse · Очки · Оружие и Умения Hero', es: 'Noblesse · Puntos · 11 Infinity · 5 Skills' },
    route: '/olympiad',
    bg: '/assets/portal2/knowledge-olympiad-retro.webp?v=v13',
    iconId: 6611,
    iconKey: 'weapon_the_sword_of_hero_i00.png',
  },
  {
    id: 'clan-hall',
    title: { pt: 'Clan & Clan Hall', en: 'Clan & Clan Hall', ru: 'Clan & Clan Hall', es: 'Clan & Clan Hall' },
    sub: { pt: 'Níveis 0–8 · CRP · Academy · 44 Salões', en: 'Levels 0–8 · CRP · Academy · 44 Halls', ru: 'Уровни 0–8 · CRP · Академия · 44 КХ', es: 'Niveles 0–8 · CRP · Academy · 44 Salones' },
    route: '/clan-hall',
    bg: '/assets/portal2/knowledge-clan-hall-retro.webp?v=v13',
    iconId: 3874,
    iconKey: 'etc_crest_red_i00.png',
  },
  {
    id: 'mechanics',
    title: { pt: 'Mecânicas', en: 'Mechanics', ru: 'Механики', es: 'Mecánicas' },
    sub: { pt: '129 guias C6 · Fórmulas · Calculadoras', en: '129 C6 guides · Formulas · Calculators', ru: '129 гайдов C6 · Формулы · Калькуляторы', es: '129 guías C6 · Fórmulas · Calculadoras' },
    route: '/mechanics',
    bg: '/assets/portal2/knowledge-mechanics-retro.webp?v=v13',
    iconId: 959,
    iconKey: 'etc_mechanic_box_i00.png',
  },
] as const

export interface CommunityCardItem {
  id: 'clans' | 'cps' | 'servers' | 'discord'
  kicker: LText
  title: LText
  desc: LText
  cta: LText
  route: string
  bg: string
  iconId: number
  iconKey: string
  accent: 'gold' | 'crimson' | 'emerald' | 'indigo'
}

export const COMMUNITY_ADEN_CARDS: CommunityCardItem[] = [
  {
    id: 'clans',
    kicker: { pt: 'ALIANÇAS & SIEGES', en: 'ALLIANCES & SIEGES', ru: 'АЛЬЯНСЫ И ОСАДЫ', es: 'ALIANZAS Y ASEDIO' },
    title: { pt: 'Clans', en: 'Clans', ru: 'Кланы', es: 'Clans' },
    desc: {
      pt: 'Organize membros, escala de Castle Siege, divisões Royal Guard e recrutamento oficial do seu clã.',
      en: 'Manage members, Castle Siege rosters, Royal Guard squads, and official clan recruitment.',
      ru: 'Управляйте составом, расписанием осад замков, отрядами Royal Guard и набором в клан.',
      es: 'Organiza miembros, horarios de Castle Siege, escuadrones Royal Guard y reclutamiento oficial.',
    },
    cta: { pt: 'Gerenciar Clã →', en: 'Manage Clan →', ru: 'Открыть клан →', es: 'Gestionar Clan →' },
    route: '/clan',
    bg: '/assets/portal2/comm-clans-c6.webp?v=art2',
    iconId: 3874,
    iconKey: 'etc_crest_red_i00.png',
    accent: 'gold',
  },
  {
    id: 'cps',
    kicker: { pt: 'PT FIXA · PVP & FARM', en: 'FIXED PARTY · PVP & FARM', ru: 'КОНСТ-ПАТИ · PVP И ФАРМ', es: 'PT FIJA · PVP Y FARM' },
    title: { pt: 'Constant Parties', en: 'Constant Parties', ru: 'Конст-пати (CP)', es: 'Constant Parties' },
    desc: {
      pt: 'Planeje composições de 9 jogadores (Mage/Archer/Fighter), builds Interlude C6 e metas de craft em grupo.',
      en: 'Plan 9-player compositions (Mage/Archer/Fighter), Interlude C6 builds, and shared group crafting.',
      ru: 'Планируйте составы на 9 игроков (Маг/Лук/Мили), билды Interlude C6 и общий крафт КП.',
      es: 'Planifica composiciones de 9 jugadores (Mage/Archer/Fighter), builds C6 y crafteo grupal.',
    },
    cta: { pt: 'Montar CP →', en: 'Build CP →', ru: 'Собрать КП →', es: 'Armar CP →' },
    route: '/companion',
    bg: '/assets/portal2/comm-cps-c6.webp?v=art2',
    iconId: 2867,
    iconKey: 'etc_badge_gold_i00.png',
    accent: 'crimson',
  },
  {
    id: 'servers',
    kicker: { pt: 'LANÇAMENTOS & RATES', en: 'LAUNCHES & RATES', ru: 'ОТКРЫТИЯ И РЕЙТЫ', es: 'ESTRENOS Y RATES' },
    title: { pt: 'Servidores C6', en: 'C6 Servers', ru: 'Серверы C6', es: 'Servidores C6' },
    desc: {
      pt: 'Compare servidores Interlude C6 ativos por rate (1x a 100x), cronograma de inauguração e status verificado.',
      en: 'Compare active Interlude C6 servers by rate (1x to 100x), launch calendar, and verified status.',
      ru: 'Сравнивайте активные серверы Interlude C6 по рейтам (x1–x100), датам открытия и статусу.',
      es: 'Compara servidores Interlude C6 activos por rate (1x a 100x), calendario de estreno y estado.',
    },
    cta: { pt: 'Ver Diretório →', en: 'Browse Servers →', ru: 'Каталог серверов →', es: 'Ver Directorio →' },
    route: '/servers',
    bg: '/assets/portal2/comm-membros-c6.webp?v=art2',
    iconId: 6841,
    iconKey: 'etc_ancient_crown_i02.png',
    accent: 'emerald',
  },
  {
    id: 'discord',
    kicker: { pt: 'ALERTAS & DEBATES', en: 'ALERTS & DISCUSSION', ru: 'АЛЕРТЫ И ОБЩЕНИЕ', es: 'ALERTAS Y DEBATES' },
    title: { pt: 'Discord & Comunidade', en: 'Discord & Community', ru: 'Discord и Сообщество', es: 'Discord y Comunidad' },
    desc: {
      pt: 'Receba alertas de Raid Bosses, atualizações do Atlas, patch notes e troque estratégias com veteranos C6.',
      en: 'Get Raid Boss alerts, Atlas updates, patch notes, and discuss strategies with C6 veterans.',
      ru: 'Получайте уведомления о боссах, обновлениях Atlas и обсуждайте тактики с ветеранами C6.',
      es: 'Recibe alertas de Raid Bosses, novedades del Atlas y comparte estrategias con veteranos C6.',
    },
    cta: { pt: 'Entrar no Hub →', en: 'Join Community →', ru: 'Войти в хаб →', es: 'Entrar al Hub →' },
    route: '/community',
    bg: '/assets/portal2/comm-discord-c6.webp?v=art2',
    iconId: 4410,
    iconKey: 'etc_echo_crystal_i00.png',
    accent: 'indigo',
  },
]

export interface VerifiedAtlasRelease {
  id: string
  date: string
  tag: LText
  title: LText
  summary: LText
  image: string
  route: string
}

export const VERIFIED_RELEASES: VerifiedAtlasRelease[] = [
  {
    id: 'rel-knowledge-pillars',
    date: '2026-12-19',
    tag: { pt: 'CONHECIMENTO C6', en: 'C6 KNOWLEDGE', ru: 'ЗНАНИЯ C6', es: 'CONOCIMIENTO C6' },
    title: { pt: 'Guias Dedicados: Seven Signs, Olympiad & Clan Hall', en: 'Dedicated Guides: Seven Signs, Olympiad & Clan Hall', ru: 'Новые разделы: Seven Signs, Olympiad и Clan Hall', es: 'Guías Dedicadas: Seven Signs, Olympiad y Clan Hall' },
    summary: { pt: 'Três novas páginas enciclopédicas Interlude C6 com tabelas verificadas, ícones originais e links diretos para entidades.', en: 'Three new Interlude C6 encyclopedic pages with verified tables, original icons, and direct entity links.', ru: 'Три новых раздела Interlude C6 с проверенными таблицами и оригинальными иконками.', es: 'Tres nuevas páginas enciclopédicas Interlude C6 con tablas verificadas e íconos originales.' },
    image: '/assets/hero-banners/hero-seven-signs-c6.webp?v=v13',
    route: '/seven-signs',
  },
  {
    id: 'rel-armor-icons-4k',
    date: '2026-12-19',
    tag: { pt: 'VISUAL ENGINE', en: 'VISUAL ENGINE', ru: 'VISUAL ENGINE', es: 'VISUAL ENGINE' },
    title: { pt: '163 Ícones de Armaduras Restaurados & Novos Banners 4K', en: '163 Restored Armor Icons & New 4K Banners', ru: '163 обновлённых иконки брони и баннеры 4K', es: '163 Íconos de Armaduras Restaurados y Banners 4K' },
    summary: { pt: 'Super-resolução neural aplicada nos ícones de sets e cabeçalhos panorâmicos 4K em Quests, Special Abilities, Sets e Luxury.', en: 'Neural super-resolution applied to set icons plus 4K panoramic headers across Quests, SA, Sets, and Luxury.', ru: 'Нейросетевой апскейл иконок и панорамные 4K-баннеры на ключевых страницах.', es: 'Super-resolución neural en íconos de sets y encabezados panorámicos 4K.' },
    image: '/assets/hero-banners/hero-olympiad-c6.webp?v=v13',
    route: '/sets',
  },
  {
    id: 'rel-quest-gps',
    date: '2026-12-18',
    tag: { pt: 'FERRAMENTA GPS', en: 'GPS TOOL', ru: 'GPS ИНСТРУМЕНТ', es: 'HERRAMIENTA GPS' },
    title: { pt: 'Planejador de Rota & Teleporte nas 341 Quests C6', en: 'Route & Teleport Planner across 341 C6 Quests', ru: 'Планировщик маршрутов и телепортов для 341 квеста', es: 'Planificador de Ruta y Teleporte en 341 Quests C6' },
    summary: { pt: 'Compare caminhada, Gatekeeper e Scroll of Escape diretamente em cada etapa, com retratos dos NPCs e mapa 2D/Aden.', en: 'Compare walking, Gatekeeper, and Scroll of Escape costs per step with NPC portraits and interactive 2D/Aden maps.', ru: 'Сравнение пешего пути, Gatekeeper и Scroll of Escape на каждом шаге квеста.', es: 'Compara caminata, Gatekeeper y Scroll of Escape en cada etapa con retratos NPC.' },
    image: '/assets/hero-banners/hero-clan-hall-c6.webp?v=v13',
    route: '/quests',
  },
]
