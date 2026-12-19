import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type LText = Record<ShortLang, string>

export interface Portal2Copy {
  videoAria: string
  videoPause: string
  videoPlay: string
  promoAria: string
  promoInstitutionalBadge: string
  promoSponsoredBadge: string
  journeyEyebrow: string
  journeyTitle: string
  centralEyebrow: string
  centralTitle: string
  knowledgeEyebrow: string
  knowledgeTitle: string
  featuredGuidesTitle: string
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
}

export const PORTAL2_COPY: Record<ShortLang, Portal2Copy> = {
  pt: {
    videoAria: 'Apresentação KAOS Atlas Interlude C6',
    videoPause: 'Pausar vídeo',
    videoPlay: 'Reproduzir vídeo',
    promoAria: 'Banners promocionais e institucionais',
    promoInstitutionalBadge: 'Institucional',
    promoSponsoredBadge: 'Patrocinado',
    journeyEyebrow: 'PROGRESSÃO INTERLUDE C6',
    journeyTitle: 'Jornada do Aventureiro',
    centralEyebrow: 'ACESSO DIRETO VERIFICADO',
    centralTitle: 'Central do Jogador',
    knowledgeEyebrow: 'ENCICLOPÉDIA & SISTEMAS C6',
    knowledgeTitle: 'Conhecimento de Aden',
    featuredGuidesTitle: 'Guias em Destaque',
    readFullGuide: 'Ler guia completo',
    carouselPrev: 'Guia anterior',
    carouselNext: 'Próximo guia',
    carouselPause: 'Pausar rotação',
    carouselResume: 'Retomar rotação',
    newsEyebrow: 'ATUALIZAÇÕES DO PORTAL',
    newsTitle: 'Novidades',
    newsAllBtn: 'Ver todas no Feed →',
    communityEyebrow: 'REDE KAOS HUB',
    communityTitle: 'Comunidade',
  },
  en: {
    videoAria: 'KAOS Atlas Interlude C6 Showcase',
    videoPause: 'Pause video',
    videoPlay: 'Play video',
    promoAria: 'Promotional and institutional banners',
    promoInstitutionalBadge: 'Institutional',
    promoSponsoredBadge: 'Sponsored',
    journeyEyebrow: 'INTERLUDE C6 PROGRESSION',
    journeyTitle: 'Adventurer’s Journey',
    centralEyebrow: 'VERIFIED DIRECT ACCESS',
    centralTitle: 'Player Hub',
    knowledgeEyebrow: 'ENCYCLOPEDIA & C6 SYSTEMS',
    knowledgeTitle: 'Knowledge of Aden',
    featuredGuidesTitle: 'Featured Guides',
    readFullGuide: 'Read full guide',
    carouselPrev: 'Previous guide',
    carouselNext: 'Next guide',
    carouselPause: 'Pause rotation',
    carouselResume: 'Resume rotation',
    newsEyebrow: 'PORTAL UPDATES',
    newsTitle: 'News & Releases',
    newsAllBtn: 'View all in Feed →',
    communityEyebrow: 'KAOS HUB NETWORK',
    communityTitle: 'Community',
  },
  ru: {
    videoAria: 'Презентация KAOS Atlas Interlude C6',
    videoPause: 'Пауза',
    videoPlay: 'Воспроизвести',
    promoAria: 'Промо-баннеры и анонсы',
    promoInstitutionalBadge: 'Официально',
    promoSponsoredBadge: 'Спонсор',
    journeyEyebrow: 'ПРОГРЕСС INTERLUDE C6',
    journeyTitle: 'Путь Искателя Приключений',
    centralEyebrow: 'БЫСТРЫЙ ДОСТУП',
    centralTitle: 'Центр Игрока',
    knowledgeEyebrow: 'ЭНЦИКЛОПЕДИЯ И СИСТЕМЫ C6',
    knowledgeTitle: 'Знания Адена',
    featuredGuidesTitle: 'Избранные гайды',
    readFullGuide: 'Читать полный гайд',
    carouselPrev: 'Предыдущий гайд',
    carouselNext: 'Следующий гайд',
    carouselPause: 'Остановить слайдер',
    carouselResume: 'Возобновить слайдер',
    newsEyebrow: 'ОБНОВЛЕНИЯ ПОРТАЛА',
    newsTitle: 'Новости',
    newsAllBtn: 'Все новости →',
    communityEyebrow: 'СЕТЬ KAOS HUB',
    communityTitle: 'Сообщество',
  },
  es: {
    videoAria: 'Presentación KAOS Atlas Interlude C6',
    videoPause: 'Pausar video',
    videoPlay: 'Reproducir video',
    promoAria: 'Banners promocionales e institucionales',
    promoInstitutionalBadge: 'Institucional',
    promoSponsoredBadge: 'Patrocinado',
    journeyEyebrow: 'PROGRESIÓN INTERLUDE C6',
    journeyTitle: 'Jornada del Aventurero',
    centralEyebrow: 'ACCESO DIRECTO VERIFICADO',
    centralTitle: 'Central del Jugador',
    knowledgeEyebrow: 'ENCICLOPEDIA Y SISTEMAS C6',
    knowledgeTitle: 'Conocimiento de Aden',
    featuredGuidesTitle: 'Guías Destacadas',
    readFullGuide: 'Leer guía completa',
    carouselPrev: 'Guía anterior',
    carouselNext: 'Siguiente guía',
    carouselPause: 'Pausar rotación',
    carouselResume: 'Reanudar rotación',
    newsEyebrow: 'ACTUALIZACIONES DEL PORTAL',
    newsTitle: 'Novedades',
    newsAllBtn: 'Ver todo en el Feed →',
    communityEyebrow: 'RED KAOS HUB',
    communityTitle: 'Comunidad',
  },
}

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
      pt: 'Nível 18–20 · 5 raças',
      en: 'Level 18–20 · 5 races',
      ru: 'Уровень 18–20 · 5 рас',
      es: 'Nivel 18–20 · 5 razas',
    },
    route: '/quests?category=class-1',
    image: '/assets/portal2/journey-class-1-c6.webp',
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
      pt: '23 quests · 31 classes',
      en: '23 quests · 31 classes',
      ru: '23 квеста · 31 класс',
      es: '23 quests · 31 clases',
    },
    route: '/quests?category=class-2',
    image: '/assets/portal2/journey-class-2-c6.webp',
    iconId: 2627,
    iconKey: 'etc_badge_gold_i00.png',
  },
  {
    id: 'class-3',
    levelBadge: { pt: 'Lv. 76', en: 'Lv. 76', ru: 'Ур. 76', es: 'Nv. 76' },
    title: { pt: '3ª Classe', en: '3rd Class', ru: '3-я Профессия', es: '3ª Clase' },
    subtitle: {
      pt: '31 sagas épicas & Stone of Commune',
      en: '31 epic sagas & Tablets of Vision',
      ru: '31 эпический квест и таблички видений',
      es: '31 sagas épicas y Tablets of Vision',
    },
    requirement: {
      pt: 'Nível 76 · Ketra/Varka',
      en: 'Level 76 · Ketra/Varka',
      ru: 'Уровень 76 · Ketra/Varka',
      es: 'Nivel 76 · Ketra/Varka',
    },
    route: '/quests?category=class-3',
    image: '/assets/portal2/journey-class-3-c6.webp',
    iconId: 5011,
    iconKey: 'etc_star_of_destiny_i00.png',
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
      pt: 'Subclass Lv. 50→75 · Olimpíada',
      en: 'Subclass Lv. 50→75 · Olympiad',
      ru: 'Сабкласс 50→75 · Олимпиада',
      es: 'Subclass Nv. 50→75 · Olimpiada',
    },
    route: '/quests?category=noblesse',
    image: '/assets/portal2/journey-noblesse-c6.webp',
    iconId: 7694,
    iconKey: 'accessory_noblesse_tiara_i00.png',
  },
]

export interface CentralColumn {
  id: 'equipment' | 'character' | 'tools'
  title: LText
  banner: string
  rows: Array<{
    label: LText
    route: string
    iconId: number
    iconKey: string
  }>
}

export const CENTRAL_COLUMNS: CentralColumn[] = [
  {
    id: 'equipment',
    title: { pt: 'Equipamentos', en: 'Equipment', ru: 'Экипировка', es: 'Equipamiento' },
    banner: '/assets/portal-covers/cover-sets.webp',
    rows: [
      { label: { pt: 'Armas', en: 'Weapons', ru: 'Оружие', es: 'Armas' }, route: '/encyclopedia/weapons', iconId: 6579, iconKey: 'weapon_arcana_mace_i00.png' },
      { label: { pt: 'Armaduras', en: 'Armors', ru: 'Броня', es: 'Armaduras' }, route: '/encyclopedia/armors', iconId: 6379, iconKey: 'armor_t89_ul_i00.png' },
      { label: { pt: 'Sets', en: 'Armor Sets', ru: 'Сеты брони', es: 'Sets' }, route: '/sets', iconId: 6383, iconKey: 'armor_t88_u_i00.png' },
      { label: { pt: 'Joias', en: 'Jewelry', ru: 'Бижутерия', es: 'Joyas' }, route: '/encyclopedia/jewels', iconId: 6656, iconKey: 'accessary_ring_of_baium_i00.png' },
      { label: { pt: 'Special Abilities', en: 'Special Abilities', ru: 'Special Abilities (SA)', es: 'Special Abilities' }, route: '/special-abilities', iconId: 5908, iconKey: 'etc_crystal_red_i00.png' },
      { label: { pt: 'Enchant', en: 'Enchant', ru: 'Заточка (Enchant)', es: 'Enchant' }, route: '/mechanics/enchant', iconId: 959, iconKey: 'etc_scroll_of_enchant_weapon_i05.png' },
    ],
  },
  {
    id: 'character',
    title: { pt: 'Personagem', en: 'Character', ru: 'Персонаж', es: 'Personaje' },
    banner: '/assets/portal-covers/cover-skills.webp',
    rows: [
      { label: { pt: 'Classes', en: 'Classes', ru: 'Классы', es: 'Clases' }, route: '/skills', iconId: 2867, iconKey: 'etc_badge_gold_i00.png' },
      { label: { pt: 'Skills', en: 'Skills', ru: 'Умения (Skills)', es: 'Skills' }, route: '/skills', iconId: 6622, iconKey: 'etc_codex_of_giant_i00.png' },
      { label: { pt: 'Subclasses', en: 'Subclasses', ru: 'Сабклассы', es: 'Subclases' }, route: '/quests?category=subclass', iconId: 5011, iconKey: 'etc_star_of_destiny_i00.png' },
      { label: { pt: 'Dyes & Symbols', en: 'Dyes & Symbols', ru: 'Краски и Символы', es: 'Dyes & Symbols' }, route: '/mechanics/dyes-and-symbols', iconId: 4589, iconKey: 'etc_lesser_potion_scarlet_i00.png' },
      { label: { pt: 'Augmentation', en: 'Augmentation', ru: 'Аугментация', es: 'Augmentation' }, route: '/augmentation', iconId: 8762, iconKey: 'etc_mineral_unique_i03.png' },
      { label: { pt: 'Soul Crystal', en: 'Soul Crystal', ru: 'Soul Crystal', es: 'Soul Crystal' }, route: '/mechanics/soul-crystal-mechanics', iconId: 5908, iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'tools',
    title: { pt: 'Ferramentas', en: 'Tools', ru: 'Инструменты', es: 'Herramientas' },
    banner: '/assets/portal-covers/cover-workshop.webp',
    rows: [
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, route: '/workshop', iconId: 1875, iconKey: 'etc_stone_of_purity_i00.png' },
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, route: '/farm', iconId: 57, iconKey: 'etc_adena_i00.png' },
      { label: { pt: 'Calculadoras', en: 'Calculators', ru: 'Калькуляторы', es: 'Calculadoras' }, route: '/mechanics', iconId: 1459, iconKey: 'etc_crystal_c_i00.png' },
      { label: { pt: 'Market', en: 'Market', ru: 'Рынок (Market)', es: 'Market' }, route: '/craft', iconId: 5575, iconKey: 'etc_ancient_adena_i00.png' },
      { label: { pt: 'Crafter Recipes', en: 'Crafter Recipes', ru: 'Crafter Recipes', es: 'Crafter Recipes' }, route: '/side', iconId: 1666, iconKey: 'etc_recipe_yellow_i00.png' },
      { label: { pt: 'Smart Teleport', en: 'Smart Teleport', ru: 'Smart Teleport', es: 'Smart Teleport' }, route: '/teleport-cost', iconId: 1665, iconKey: 'etc_map_i00.png' },
    ],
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
      pt: 'Domine Dawn vs. Dusk, taxas de conversão de Seal Stones em Ancient Adena (3:5:10), níveis das 14 dungeons e serviços de Unseal e Upgrade.',
      en: 'Master Dawn vs. Dusk, Seal Stones to Ancient Adena (3:5:10) rates, all 14 dungeon levels, and Mammon Unseal & Upgrade services.',
      ru: 'Циклы Dawn и Dusk, курс Seal Stones в Ancient Adena (3:5:10), уровни всех 14 катов и услуги Маммонов.',
      es: 'Domina Dawn vs. Dusk, tasas de Seal Stones a Ancient Adena (3:5:10), las 14 mazmorras y servicios de Mammon.',
    },
    route: '/seven-signs',
    image: '/assets/hero-banners/hero-seven-signs-c6.webp',
  },
  {
    id: 'olympiad-hero',
    tag: { pt: 'COMPETITIVO · MENSAL', en: 'COMPETITIVE · MONTHLY', ru: 'СОРЕВНОВАНИЕ · МЕСЯЦ', es: 'COMPETITIVO · MENSUAL' },
    title: { pt: 'Grand Olympiad, Infinity Weapons & Hero Skills', en: 'Grand Olympiad, Infinity Weapons & Hero Skills', ru: 'Великая Олимпиада, Оружие и Умения Hero', es: 'Grand Olympiad, Armas Infinity y Hero Skills' },
    description: {
      pt: 'Requisitos de Noblesse, regras 1v1, cálculo de pontos, Noblesse Gate Pass, todas as 11 armas Infinity e as 5 habilidades de Hero.',
      en: 'Noblesse requirements, 1v1 rules, point transfers, Noblesse Gate Pass, all 11 Infinity weapons, and the 5 Hero skills.',
      ru: 'Требования Noblesse, правила 1v1, очки, Gate Pass, 11 видов оружия Infinity и 5 умений Героя.',
      es: 'Requisitos de Noblesse, reglas 1v1, puntos, Gate Pass, las 11 armas Infinity y las 5 habilidades de Hero.',
    },
    route: '/olympiad',
    image: '/assets/hero-banners/hero-olympiad-c6.webp',
  },
  {
    id: 'clan-hall',
    tag: { pt: 'GUILDA & CASTELOS', en: 'CLANS & CASTLES', ru: 'КЛАНЫ И ЗАМКИ', es: 'CLANES Y CASTILLOS' },
    title: { pt: 'Clan Levels 0–8, CRP, Academy & Clan Halls', en: 'Clan Levels 0–8, CRP, Academy & Clan Halls', ru: 'Уровни клана 0–8, CRP, Академия и Клан Холлы', es: 'Niveles de Clan 0–8, CRP, Academy y Clan Halls' },
    description: {
      pt: 'Tabela oficial de SP/Adena/CRP por nível, graduação da Academy, 38 Clan Halls leiloados por cidade e os 6 salões conquistáveis.',
      en: 'Official SP/Adena/CRP table per level, Academy graduation, all 38 auctionable Clan Halls by city, and the 6 conquerable halls.',
      ru: 'Таблица уровней клана, выпуск Академии, все 38 аукционных и 6 захватываемых Клан Холлов.',
      es: 'Tabla oficial de SP/Adena/CRP, graduación de Academy, 38 Clan Halls de subasta y 6 conquistables.',
    },
    route: '/clan-hall',
    image: '/assets/hero-banners/hero-clan-hall-c6.webp',
  },
  {
    id: 'subclass-noblesse',
    tag: { pt: 'JORNADA ENDGAME', en: 'ENDGAME JOURNEY', ru: 'ЭНДГЕЙМ ПУТЬ', es: 'JORNADA ENDGAME' },
    title: { pt: 'Fate’s Whisper (#234) & Mimir’s Elixir (#235)', en: 'Fate’s Whisper (#234) & Mimir’s Elixir (#235)', ru: 'Fate’s Whisper (#234) и Mimir’s Elixir (#235)', es: 'Fate’s Whisper (#234) y Mimir’s Elixir (#235)' },
    description: {
      pt: 'Cadeia completa de Subclass com mapa GPS interativo, retratos de NPCs, spawns de Cabrio, Hallate, Kernon, Golkonda e Baium.',
      en: 'Complete Subclass chain with interactive GPS map, NPC portraits, and Cabrio, Hallate, Kernon, Golkonda & Baium spawns.',
      ru: 'Полная цепочка сабкласса с картой GPS, портретами NPC и боссами Cabrio, Hallate, Kernon, Golkonda и Baium.',
      es: 'Cadena completa de Subclass con mapa GPS, retratos NPC y jefes Cabrio, Hallate, Kernon, Golkonda y Baium.',
    },
    route: '/quests?category=subclass',
    image: '/assets/hero-banners/hero-quests-c6-4k.webp',
  },
  {
    id: 'special-abilities',
    tag: { pt: 'ARSENAL C6', en: 'C6 ARSENAL', ru: 'АРСЕНАЛ C6', es: 'ARSENAL C6' },
    title: { pt: 'Weapon Special Abilities & Soul Crystals 0→13', en: 'Weapon Special Abilities & Soul Crystals 0→13', ru: 'Special Abilities и прокачка Soul Crystals 0→13', es: 'Weapon Special Abilities y Soul Crystals 0→13' },
    description: {
      pt: 'Acumen, Haste, Focus, Empower, Health e Conversion com estágios exatos de cristal, Gemstones e mobs para evoluir.',
      en: 'Acumen, Haste, Focus, Empower, Health & Conversion with exact crystal stages, Gemstones, and leveling monsters.',
      ru: 'Acumen, Haste, Focus, Empower и Health с точными уровнями кристаллов, Gemstones и монстрами.',
      es: 'Acumen, Haste, Focus, Empower y Health con etapas exactas de cristal, Gemstones y monstruos.',
    },
    route: '/special-abilities',
    image: '/assets/hero-banners/hero-special-abilities-c6-4k.webp',
  },
]

export const KNOWLEDGE_PILLAR_LINKS = [
  {
    id: 'seven-signs',
    title: { pt: 'Seven Signs', en: 'Seven Signs', ru: 'Seven Signs', es: 'Seven Signs' },
    sub: { pt: 'Ciclos · Dawn/Dusk · Catacumbas · Mammons', en: 'Cycles · Dawn/Dusk · Catacombs · Mammons', ru: 'Циклы · Катакомбы · Маммоны', es: 'Ciclos · Catacumbas · Mammons' },
    route: '/seven-signs',
    iconId: 5575,
    iconKey: 'etc_ancient_adena_i00.png',
  },
  {
    id: 'olympiad',
    title: { pt: 'Olympiad & Hero', en: 'Olympiad & Hero', ru: 'Olympiad & Hero', es: 'Olympiad & Hero' },
    sub: { pt: 'Noblesse · Pontos · 11 Infinity · 5 Hero Skills', en: 'Noblesse · Points · 11 Infinity · 5 Hero Skills', ru: 'Noblesse · Очки · Оружие и Умения Hero', es: 'Noblesse · Puntos · 11 Infinity · 5 Skills' },
    route: '/olympiad',
    iconId: 6611,
    iconKey: 'weapon_the_sword_of_hero_i00.png',
  },
  {
    id: 'clan-hall',
    title: { pt: 'Clan & Clan Hall', en: 'Clan & Clan Hall', ru: 'Clan & Clan Hall', es: 'Clan & Clan Hall' },
    sub: { pt: 'Níveis 0–8 · CRP · Academy · 44 Salões', en: 'Levels 0–8 · CRP · Academy · 44 Halls', ru: 'Уровни 0–8 · CRP · Академия · 44 КХ', es: 'Niveles 0–8 · CRP · Academy · 44 Salones' },
    route: '/clan-hall',
    iconId: 3874,
    iconKey: 'etc_badge_gold_i00.png',
  },
  {
    id: 'mechanics',
    title: { pt: 'Mecânicas do jogo', en: 'Game Mechanics', ru: 'Механики игры', es: 'Mecánicas del juego' },
    sub: { pt: '129 guias C6 · Fórmulas · Calculadoras', en: '129 C6 guides · Formulas · Calculators', ru: '129 гайдов C6 · Формулы · Калькуляторы', es: '129 guías C6 · Fórmulas · Calculadoras' },
    route: '/mechanics',
    iconId: 2867,
    iconKey: 'etc_scroll_of_enchant_weapon_i05.png',
  },
] as const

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
    image: '/assets/hero-banners/hero-seven-signs-c6.webp',
    route: '/seven-signs',
  },
  {
    id: 'rel-armor-icons-4k',
    date: '2026-12-19',
    tag: { pt: 'VISUAL ENGINE', en: 'VISUAL ENGINE', ru: 'VISUAL ENGINE', es: 'VISUAL ENGINE' },
    title: { pt: '163 Ícones de Armaduras Restaurados & Novos Banners 4K', en: '163 Restored Armor Icons & New 4K Banners', ru: '163 обновлённых иконки брони и баннеры 4K', es: '163 Íconos de Armaduras Restaurados y Banners 4K' },
    summary: { pt: 'Super-resolução neural aplicada nos ícones de sets e cabeçalhos panorâmicos 4K em Quests, Special Abilities, Sets e Luxury.', en: 'Neural super-resolution applied to set icons plus 4K panoramic headers across Quests, SA, Sets, and Luxury.', ru: 'Нейросетевой апскейл иконок и панорамные 4K-баннеры на ключевых страницах.', es: 'Super-resolución neural en íconos de sets y encabezados panorámicos 4K.' },
    image: '/assets/hero-banners/hero-olympiad-c6.webp',
    route: '/sets',
  },
  {
    id: 'rel-quest-gps',
    date: '2026-12-18',
    tag: { pt: 'FERRAMENTA GPS', en: 'GPS TOOL', ru: 'GPS ИНСТРУМЕНТ', es: 'HERRAMIENTA GPS' },
    title: { pt: 'Planejador de Rota & Teleporte nas 341 Quests C6', en: 'Route & Teleport Planner across 341 C6 Quests', ru: 'Планировщик маршрутов и телепортов для 341 квеста', es: 'Planificador de Ruta y Teleporte en 341 Quests C6' },
    summary: { pt: 'Compare caminhada, Gatekeeper e Scroll of Escape diretamente em cada etapa, com retratos dos NPCs e mapa 2D/Aden.', en: 'Compare walking, Gatekeeper, and Scroll of Escape costs per step with NPC portraits and interactive 2D/Aden maps.', ru: 'Сравнение пешего пути, Gatekeeper и Scroll of Escape на каждом шаге квеста.', es: 'Compara caminata, Gatekeeper y Scroll of Escape en cada etapa con retratos NPC.' },
    image: '/assets/hero-banners/hero-clan-hall-c6.webp',
    route: '/quests',
  },
]
