export type NavigationLocale = 'pt' | 'en' | 'ru' | 'es'

export type NavigationIconId =
  | 'wiki'
  | 'database'
  | 'armor'
  | 'weapon'
  | 'skills'
  | 'quests'
  | 'signs'
  | 'olympiad'
  | 'clan-hall'
  | 'mechanics'
  | 'map'
  | 'recipes'
  | 'workshop'
  | 'farm'
  | 'teleport'
  | 'market'
  | 'community'
  | 'servers'
  | 'about'

export interface LocalizedNavigationCopy {
  pt: string
  en: string
  ru: string
  es: string
}

export interface GlobalNavigationItemConfig {
  id: string
  href: string
  icon: NavigationIconId
  label: LocalizedNavigationCopy
  description: LocalizedNavigationCopy
  activeModules: string[]
}

export interface GlobalNavigationGroupConfig {
  id: string
  label: LocalizedNavigationCopy
  align?: 'start' | 'end'
  items: GlobalNavigationItemConfig[]
}

const copy = (pt: string, en: string, ru: string, es: string): LocalizedNavigationCopy => ({ pt, en, ru, es })

export const GLOBAL_NAVIGATION: GlobalNavigationGroupConfig[] = [
  {
    id: 'wiki',
    label: copy('Wiki', 'Wiki', 'Вики', 'Wiki'),
    items: [
      {
        id: 'wiki-home',
        href: '/wiki',
        icon: 'wiki',
        label: copy('Início da Wiki', 'Wiki Home', 'Главная Wiki', 'Inicio de la Wiki'),
        description: copy('Índice editorial e acesso aos catálogos C6.', 'Editorial index and C6 catalog access.', 'Редакционный индекс и каталоги C6.', 'Índice editorial y acceso a catálogos C6.'),
        activeModules: ['wiki'],
      },
      {
        id: 'encyclopedia',
        href: '/encyclopedia',
        icon: 'database',
        label: copy('Enciclopédia C6', 'C6 Encyclopedia', 'Энциклопедия C6', 'Enciclopedia C6'),
        description: copy('Itens, monstros, NPCs e Raid Bosses.', 'Items, monsters, NPCs and Raid Bosses.', 'Предметы, монстры, NPC и рейд-боссы.', 'Objetos, monstruos, NPC y Raid Bosses.'),
        activeModules: ['encyclopedia', 'items', 'monsters', 'raids', 'search'],
      },
      {
        id: 'sets',
        href: '/sets',
        icon: 'armor',
        label: copy('Armor Sets & Boss Jewelry', 'Armor Sets & Boss Jewelry', 'Сеты брони и бижутерия боссов', 'Sets de armadura y joyas de Boss'),
        description: copy('Conjuntos, peças, bônus e joias épicas.', 'Sets, pieces, bonuses and epic jewelry.', 'Комплекты, части, бонусы и эпическая бижутерия.', 'Conjuntos, piezas, bonos y joyería épica.'),
        activeModules: ['sets'],
      },
      {
        id: 'special-abilities',
        href: '/special-abilities',
        icon: 'weapon',
        label: copy('Special Abilities', 'Special Abilities', 'Особые способности', 'Habilidades especiales'),
        description: copy('Armas C6, Soul Crystals e Gemstones.', 'C6 weapons, Soul Crystals and Gemstones.', 'Оружие C6, Soul Crystals и Gemstones.', 'Armas C6, Soul Crystals y Gemstones.'),
        activeModules: ['special-abilities'],
      },
      {
        id: 'skills',
        href: '/skills',
        icon: 'skills',
        label: copy('Skills & Classes', 'Skills & Classes', 'Умения и классы', 'Skills y clases'),
        description: copy('Profissões, progressão e habilidades C6.', 'Professions, progression and C6 skills.', 'Профессии, развитие и умения C6.', 'Profesiones, progresión y habilidades C6.'),
        activeModules: ['skills'],
      },
      {
        id: 'quests',
        href: '/quests',
        icon: 'quests',
        label: copy('Quests & Jornadas', 'Quests & Journeys', 'Квесты и путешествия', 'Quests y jornadas'),
        description: copy('Guias, profissões, Subclass e Noblesse.', 'Guides, professions, Subclass and Noblesse.', 'Гайды, профессии, Subclass и Noblesse.', 'Guías, profesiones, Subclass y Noblesse.'),
        activeModules: ['quests'],
      },
    ],
  },
  {
    id: 'knowledge',
    label: copy('Conhecimento', 'Knowledge', 'Знания', 'Conocimiento'),
    items: [
      {
        id: 'seven-signs',
        href: '/seven-signs',
        icon: 'signs',
        label: copy('Seven Signs', 'Seven Signs', 'Семь печатей', 'Seven Signs'),
        description: copy('Dawn, Dusk, Selos, Catacumbas e Mammon.', 'Dawn, Dusk, Seals, Catacombs and Mammon.', 'Dawn, Dusk, печати, катакомбы и Mammon.', 'Dawn, Dusk, Sellos, Catacumbas y Mammon.'),
        activeModules: ['seven-signs'],
      },
      {
        id: 'olympiad',
        href: '/olympiad',
        icon: 'olympiad',
        label: copy('Olympiad & Hero', 'Olympiad & Hero', 'Олимпиада и Герой', 'Olympiad y Hero'),
        description: copy('Noblesse, pontuação, Hero Skills e armas.', 'Noblesse, scoring, Hero Skills and weapons.', 'Noblesse, очки, Hero Skills и оружие.', 'Noblesse, puntuación, Hero Skills y armas.'),
        activeModules: ['olympiad'],
      },
      {
        id: 'clan-hall',
        href: '/clan-hall',
        icon: 'clan-hall',
        label: copy('Clãs & Clan Halls', 'Clans & Clan Halls', 'Кланы и Clan Hall', 'Clanes y Clan Halls'),
        description: copy('CRP, Academy, leilões e conquistas.', 'CRP, Academy, auctions and conquests.', 'CRP, Academy, аукционы и завоевания.', 'CRP, Academy, subastas y conquistas.'),
        activeModules: ['clan-hall'],
      },
      {
        id: 'mechanics',
        href: '/mechanics',
        icon: 'mechanics',
        label: copy('Mecânicas & Guias', 'Mechanics & Guides', 'Механики и гайды', 'Mecánicas y guías'),
        description: copy('Fórmulas C6, sistemas e artigos editoriais.', 'C6 formulas, systems and editorial articles.', 'Формулы C6, системы и статьи.', 'Fórmulas C6, sistemas y artículos.'),
        activeModules: ['mechanics'],
      },
    ],
  },
  {
    id: 'tools',
    label: copy('Ferramentas', 'Tools', 'Инструменты', 'Herramientas'),
    items: [
      {
        id: 'map',
        href: '/map',
        icon: 'map',
        label: copy('Mapa Interativo de Aden', 'Interactive Aden Map', 'Интерактивная карта Адена', 'Mapa interactivo de Aden'),
        description: copy('Camadas, dungeons, andares e GPS.', 'Layers, dungeons, floors and GPS.', 'Слои, подземелья, этажи и GPS.', 'Capas, dungeons, pisos y GPS.'),
        activeModules: ['map'],
      },
      {
        id: 'recipes',
        href: '/side',
        icon: 'recipes',
        label: copy('Recipes Crafter', 'Recipes Crafter', 'Recipes Crafter', 'Recipes Crafter'),
        description: copy('Rastreador compacto de receitas e materiais.', 'Compact recipe and materials tracker.', 'Компактный трекер рецептов и материалов.', 'Rastreador compacto de recetas y materiales.'),
        activeModules: ['recipes'],
      },
      {
        id: 'workshop',
        href: '/workshop',
        icon: 'workshop',
        label: copy('Craft Workshop', 'Craft Workshop', 'Craft Workshop', 'Craft Workshop'),
        description: copy('Planejamento, estoque e grafo de fabricação.', 'Planning, inventory and crafting graph.', 'Планирование, склад и граф крафта.', 'Planificación, inventario y grafo de craft.'),
        activeModules: ['workshop'],
      },
      {
        id: 'farm',
        href: '/farm',
        icon: 'farm',
        label: copy('Smart Farm & Spots', 'Smart Farm & Spots', 'Smart Farm и споты', 'Smart Farm y spots'),
        description: copy('Spots por nível, EXP, Adena, Drop e Spoil.', 'Spots by level, EXP, Adena, Drop and Spoil.', 'Споты по уровню, EXP, Adena, Drop и Spoil.', 'Spots por nivel, EXP, Adena, Drop y Spoil.'),
        activeModules: ['farm'],
      },
      {
        id: 'teleport',
        href: '/teleport-cost',
        icon: 'teleport',
        label: copy('Teleport Cost Planner', 'Teleport Cost Planner', 'Планировщик телепортов', 'Planificador de teleports'),
        description: copy('Rotas Gatekeeper por custo e saltos.', 'Gatekeeper routes by cost and hops.', 'Маршруты Gatekeeper по цене и переходам.', 'Rutas Gatekeeper por coste y saltos.'),
        activeModules: ['teleport-cost'],
      },
      {
        id: 'market',
        href: '/craft',
        icon: 'market',
        label: copy('Soul Crystal & Market', 'Soul Crystal & Market', 'Soul Crystal и рынок', 'Soul Crystal y mercado'),
        description: copy('Cristais, calculadoras e mercado C6.', 'Crystals, calculators and C6 market.', 'Кристаллы, калькуляторы и рынок C6.', 'Cristales, calculadoras y mercado C6.'),
        activeModules: ['craft', 'luxury'],
      },
    ],
  },
  {
    id: 'community',
    align: 'end',
    label: copy('Comunidade', 'Community', 'Сообщество', 'Comunidad'),
    items: [
      {
        id: 'community-feed',
        href: '/community',
        icon: 'community',
        label: copy('Feed & Novidades', 'Feed & News', 'Лента и новости', 'Feed y novedades'),
        description: copy('Atualizações, Patch Notes e contribuições.', 'Updates, Patch Notes and contributions.', 'Обновления, Patch Notes и материалы.', 'Actualizaciones, Patch Notes y contribuciones.'),
        activeModules: ['community'],
      },
      {
        id: 'servers',
        href: '/servers',
        icon: 'servers',
        label: copy('Servidores & Apoiadores', 'Servers & Supporters', 'Серверы и партнёры', 'Servidores y colaboradores'),
        description: copy('Diretório Interlude C6 e parceiros reais.', 'Interlude C6 directory and verified partners.', 'Каталог Interlude C6 и проверенные партнёры.', 'Directorio Interlude C6 y socios verificados.'),
        activeModules: ['servers'],
      },
      {
        id: 'about',
        href: '/about',
        icon: 'about',
        label: copy('Sobre o KAOS', 'About KAOS', 'О проекте KAOS', 'Sobre KAOS'),
        description: copy('Identidade, privacidade, termos e contato.', 'Identity, privacy, terms and contact.', 'О проекте, конфиденциальность и контакты.', 'Identidad, privacidad, términos y contacto.'),
        activeModules: ['about'],
      },
    ],
  },
]

export function navigationLocale(locale: string): NavigationLocale {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

export function navigationText(text: LocalizedNavigationCopy, locale: string): string {
  return text[navigationLocale(locale)]
}
