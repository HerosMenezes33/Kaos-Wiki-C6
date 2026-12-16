import type { ModuleId } from './router'

export type ShortLang = 'pt' | 'en' | 'ru' | 'es'

export function resolveShortLang(locale: string): ShortLang {
  const low = (locale || 'pt').toLowerCase()
  if (low.startsWith('en')) return 'en'
  if (low.startsWith('ru')) return 'ru'
  if (low.startsWith('es')) return 'es'
  return 'pt'
}

export interface LocalizedHeroConfig {
  eyebrow: string
  title: string
  description: string
  searchPlaceholder: string
  quickLinks: Array<{ label: string; href: string; primary?: boolean }>
}

type HeroEntry4 = {
  eyebrow: Record<ShortLang, string>
  title: Record<ShortLang, string>
  description: Record<ShortLang, string>
  searchPlaceholder: Record<ShortLang, string>
  quickLinks: Array<{ label: Record<ShortLang, string>; href: string; primary?: boolean }>
}

const HERO_4: Partial<Record<ModuleId, HeroEntry4>> = {
  quests: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · ENCICLOPÉDIA DE JORNADAS',
      en: 'LINEAGE II INTERLUDE C6 · QUEST ENCYCLOPEDIA',
      ru: 'LINEAGE II INTERLUDE C6 · ЭНЦИКЛОПЕДИЯ КВЕСТОВ',
      es: 'LINEAGE II INTERLUDE C6 · ENCICLOPEDIA DE QUESTS',
    },
    title: { pt: 'QUEST ATLAS', en: 'QUEST ATLAS', ru: 'АТЛАС КВЕСТОВ', es: 'QUEST ATLAS' },
    description: {
      pt: '341 quests oficiais Interlude C6 organizadas por localização, nível, categoria e recompensas com checklist persistente.',
      en: '341 official Interlude C6 quests organized by location, level, category, and rewards with persistent checklists.',
      ru: '341 официальный квест Interlude C6 по локациям, уровням, категориям и наградам с сохранением прогресса.',
      es: '341 quests oficiales de Interlude C6 organizadas por ubicación, nivel, categoría y recompensas con checklist persistente.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar quests, níveis, NPCs e recompensas…',
      en: 'Search quests, levels, NPCs and rewards…',
      ru: 'Поиск квестов, уровней, NPC и наград…',
      es: 'Buscar quests, niveles, NPCs y recompensas…',
    },
    quickLinks: [
      { label: { pt: 'Subclass', en: 'Subclass', ru: 'Сабкласс', es: 'Subclase' }, href: '/quests/fate-s-whisper', primary: true },
      { label: { pt: 'Noblesse', en: 'Noblesse', ru: 'Ноблесс', es: 'Noblesse' }, href: '/quests/noblesse' },
      { label: { pt: 'Mapa de Aden', en: 'Aden Map', ru: 'Карта Адена', es: 'Mapa de Aden' }, href: '/map' },
      { label: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' }, href: '/monsters' },
    ],
  },
  skills: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · PROFISSÕES & HABILIDADES',
      en: 'LINEAGE II INTERLUDE C6 · CLASSES & SKILLS',
      ru: 'LINEAGE II INTERLUDE C6 · ПРОФЕССИИ И УМЕНИЯ',
      es: 'LINEAGE II INTERLUDE C6 · CLASES Y HABILIDADES',
    },
    title: { pt: 'SKILLS & CLASSES', en: 'SKILLS & CLASSES', ru: 'УМЕНИЯ И КЛАССЫ', es: 'SKILLS Y CLASES' },
    description: {
      pt: 'Árvore interativa das 5 raças e 89 profissões C6 com habilidades por nível, custo real de SP e catálogo global.',
      en: 'Interactive tree of all 5 races and 89 C6 classes with per-level skills, real SP cost, and full catalog.',
      ru: 'Интерактивное дерево 5 рас и 89 профессий C6 со всеми умениями, стоимостью SP и общим каталогом.',
      es: 'Árbol interactivo de las 5 razas y 89 clases C6 con habilidades por nivel, costo real de SP y catálogo global.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar classes, habilidades, IDs e spellbooks…',
      en: 'Search classes, skills, IDs and spellbooks…',
      ru: 'Поиск классов, умений, ID и книг…',
      es: 'Buscar clases, habilidades, IDs y spellbooks…',
    },
    quickLinks: [
      { label: { pt: 'Simulador', en: 'Simulator', ru: 'Симулятор', es: 'Simulador' }, href: '/simulator', primary: true },
      { label: { pt: 'Armor Sets C6', en: 'Armor Sets C6', ru: 'Сеты брони C6', es: 'Armor Sets C6' }, href: '/sets' },
      { label: { pt: 'Quests de Classe', en: 'Class Quests', ru: 'Квесты профессий', es: 'Quests de Clase' }, href: '/quests' },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, href: '/luxury' },
    ],
  },
  luxury: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · GIRAN CASTLE TOWN',
      en: 'LINEAGE II INTERLUDE C6 · GIRAN CASTLE TOWN',
      ru: 'LINEAGE II INTERLUDE C6 · ГИРАН (LUXURY SHOP)',
      es: 'LINEAGE II INTERLUDE C6 · GIRAN CASTLE TOWN',
    },
    title: { pt: 'LUXURY SHOP', en: 'LUXURY SHOP', ru: 'LUXURY SHOP', es: 'LUXURY SHOP' },
    description: {
      pt: 'Catálogo oficial de Trader Galladucci e Trader Alexandria com custos reais em Cristais C/D, calculadora e lista de compras.',
      en: 'Official Trader Galladucci & Trader Alexandria catalog with verified C/D Crystal costs, calculator, and shopping list.',
      ru: 'Официальный каталог Galladucci и Alexandria с точными ценами в кристаллах C/D, калькулятором и списком покупок.',
      es: 'Catálogo oficial de Trader Galladucci y Trader Alexandria con costos reales en Cristales C/D, calculadora y lista.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar equipamentos e itens disponíveis na Luxury Shop…',
      en: 'Search equipment and items available in Luxury Shop…',
      ru: 'Поиск экипировки и предметов в Luxury Shop…',
      es: 'Buscar equipamiento y objetos en Luxury Shop…',
    },
    quickLinks: [
      { label: { pt: 'Armor Sets C6', en: 'Armor Sets C6', ru: 'Сеты брони C6', es: 'Armor Sets C6' }, href: '/sets', primary: true },
      { label: { pt: 'Enciclopédia C6', en: 'Encyclopedia C6', ru: 'Энциклопедия C6', es: 'Enciclopedia C6' }, href: '/encyclopedia' },
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, href: '/workshop' },
      { label: { pt: 'Mapa de Giran', en: 'Giran Map', ru: 'Карта Гирана', es: 'Mapa de Giran' }, href: '/map/giran' },
    ],
  },
  mechanics: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · GUIAS & SISTEMAS DO JOGO',
      en: 'LINEAGE II INTERLUDE C6 · GAME MECHANICS & GUIDES',
      ru: 'LINEAGE II INTERLUDE C6 · МЕХАНИКИ И ГАЙДЫ',
      es: 'LINEAGE II INTERLUDE C6 · MECÁNICAS Y GUÍAS',
    },
    title: { pt: 'MECÂNICAS & GUIAS', en: 'MECHANICS & GUIDES', ru: 'МЕХАНИКИ И ГАЙДЫ', es: 'MECÁNICAS Y GUÍAS' },
    description: {
      pt: 'Enciclopédia editorial de mecânicas verificadas, fórmulas matemáticas e calculadoras interativas do Interlude C6.',
      en: 'Editorial encyclopedia of verified mechanics, math formulas, and interactive calculators for Interlude C6.',
      ru: 'Редакционная энциклопедия проверенных механик, формул и калькуляторов для Interlude C6.',
      es: 'Enciclopedia editorial de mecánicas verificadas, fórmulas matemáticas y calculadoras interactivas de Interlude C6.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar mecânicas, fórmulas, enchant e sistemas C6…',
      en: 'Search mechanics, formulas, enchant and C6 systems…',
      ru: 'Поиск механик, формул, заточки и систем C6…',
      es: 'Buscar mecánicas, fórmulas, enchant y sistemas C6…',
    },
    quickLinks: [
      { label: { pt: 'Simulador', en: 'Simulator', ru: 'Симулятор', es: 'Simulador' }, href: '/simulator', primary: true },
      { label: { pt: 'Knowledge Graph', en: 'Knowledge Graph', ru: 'Граф знаний', es: 'Knowledge Graph' }, href: '/graph' },
      { label: { pt: 'Classes & Skills', en: 'Classes & Skills', ru: 'Классы и умения', es: 'Clases y Skills' }, href: '/skills' },
      { label: { pt: 'Quests C6', en: 'Quests C6', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests' },
    ],
  },
  craft: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · UTILITÁRIOS DE GAMEPLAY',
      en: 'LINEAGE II INTERLUDE C6 · GAMEPLAY UTILITIES',
      ru: 'LINEAGE II INTERLUDE C6 · УТИЛИТЫ КРАФТА',
      es: 'LINEAGE II INTERLUDE C6 · UTILIDADES DE GAMEPLAY',
    },
    title: { pt: 'CRAFT & PLANNERS', en: 'CRAFT & PLANNERS', ru: 'КРАФТ И ПЛАНИРОВЩИКИ', es: 'CRAFT Y PLANIFICADORES' },
    description: {
      pt: 'Árvore de Craft, Teleport Planner, Soul Crystal Planner (0→13), Shots & Cristalização e Market Center.',
      en: 'Craft Tree, Teleport Planner, Soul Crystal Planner (0→13), Shots & Crystallization, and Market Center.',
      ru: 'Дерево крафта, телепорты, прокачка СА (0→13), соски, кристаллизация и рынок.',
      es: 'Árbol de Craft, Teleport Planner, Soul Crystal Planner (0→13), Shots, Cristalización y Market Center.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar receitas, rotas de teleporte, soul crystals e materiais…',
      en: 'Search recipes, teleport routes, soul crystals and materials…',
      ru: 'Поиск рецептов, телепортов, СА и материалов…',
      es: 'Buscar recetas, rutas de teleporte, soul crystals y materiales…',
    },
    quickLinks: [
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, href: '/workshop', primary: true },
      { label: { pt: 'Recipes Crafter', en: 'Recipes Crafter', ru: 'Recipes Crafter', es: 'Recipes Crafter' }, href: '/side' },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, href: '/luxury' },
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm' },
    ],
  },
  workshop: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · WARSMITH & GRAFO DE CRAFT',
      en: 'LINEAGE II INTERLUDE C6 · WARSMITH & CRAFT GRAPH',
      ru: 'LINEAGE II INTERLUDE C6 · МАСТЕРСКАЯ И ГРАФ КРАФТА',
      es: 'LINEAGE II INTERLUDE C6 · WARSMITH Y GRAFO DE CRAFT',
    },
    title: { pt: 'CRAFT WORKSHOP', en: 'CRAFT WORKSHOP', ru: 'МАСТЕРСКАЯ КРАФТА', es: 'CRAFT WORKSHOP' },
    description: {
      pt: '871 receitas C6 com árvore recursiva de ingredientes, controle de estoque próprio e integração direta com Smart Farm.',
      en: '871 C6 recipes with recursive ingredient tree, personal inventory tracking, and direct Smart Farm links.',
      ru: '871 рецепт C6 с рекурсивным деревом ресурсов, учетом инвентаря и переходом в Smart Farm.',
      es: '871 recetas C6 con árbol recursivo de ingredientes, control de inventario y enlace directo con Smart Farm.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar receitas, materiais e equipamentos…',
      en: 'Search recipes, materials and equipment…',
      ru: 'Поиск рецептов, материалов и экипировки…',
      es: 'Buscar recetas, materiales y equipamiento…',
    },
    quickLinks: [
      { label: { pt: 'Recipes Crafter', en: 'Recipes Crafter', ru: 'Recipes Crafter', es: 'Recipes Crafter' }, href: '/side', primary: true },
      { label: { pt: 'Árvore de Craft', en: 'Craft Tree', ru: 'Дерево крафта', es: 'Árbol de Craft' }, href: '/craft' },
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm' },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, href: '/luxury' },
    ],
  },
  simulator: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · FORMULA ENGINE DETERMINÍSTICA',
      en: 'LINEAGE II INTERLUDE C6 · DETERMINISTIC FORMULA ENGINE',
      ru: 'LINEAGE II INTERLUDE C6 · КАЛЬКУЛЯТОР ПЕРСОНАЖА',
      es: 'LINEAGE II INTERLUDE C6 · MOTOR DE FÓRMULAS C6',
    },
    title: { pt: 'CHARACTER SIMULATOR', en: 'CHARACTER SIMULATOR', ru: 'СИМУЛЯТОР ПЕРСОНАЖА', es: 'SIMULADOR DE PERSONAJE' },
    description: {
      pt: 'Simulação determinística de equipamentos, enchants, dyes, buffs, songs/dances e combate PvE/PvP.',
      en: 'Deterministic simulation of equipment, enchants, dyes, buffs, songs/dances, and PvE/PvP combat.',
      ru: 'Точный расчет экипировки, заточки, тату, баффов, сонгов/дансов и боя PvE/PvP.',
      es: 'Simulación determinística de equipamiento, enchants, dyes, buffs, songs/dances y combate PvE/PvP.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar classes, equipamentos, buffs e skills…',
      en: 'Search classes, equipment, buffs and skills…',
      ru: 'Поиск классов, экипировки, баффов и умений…',
      es: 'Buscar clases, equipamiento, buffs y skills…',
    },
    quickLinks: [
      { label: { pt: 'Classes & Skills', en: 'Classes & Skills', ru: 'Классы и умения', es: 'Clases y Skills' }, href: '/skills', primary: true },
      { label: { pt: 'Armor Sets C6', en: 'Armor Sets C6', ru: 'Сеты брони C6', es: 'Armor Sets C6' }, href: '/sets' },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, href: '/luxury' },
      { label: { pt: 'Mecânicas C6', en: 'Mechanics C6', ru: 'Механики C6', es: 'Mecánicas C6' }, href: '/mechanics' },
    ],
  },
  farm: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · ROTAS DE FARM & SPOIL',
      en: 'LINEAGE II INTERLUDE C6 · FARM & SPOIL ROUTES',
      ru: 'LINEAGE II INTERLUDE C6 · МАРШРУТЫ ФАРМА И СПОЙЛА',
      es: 'LINEAGE II INTERLUDE C6 · RUTAS DE FARM Y SPOIL',
    },
    title: { pt: 'SMART FARM', en: 'SMART FARM', ru: 'SMART FARM', es: 'SMART FARM' },
    description: {
      pt: 'Exploração pública de áreas de caça por nível, EXP, Adena, Drop e Spoil conectada ao Bestiário e ao Mapa.',
      en: 'Public hunting ground explorer by level, EXP, Adena, Drop, and Spoil linked to the Bestiary and World Map.',
      ru: 'Подбор локаций фарма по уровню, опыту, адене, дропу и спойлу с привязкой к бестиарию и карте.',
      es: 'Exploración pública de zonas de caza por nivel, EXP, Adena, Drop y Spoil conectada al Bestiario y Mapa.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar áreas de caça, monstros, drops e spoils…',
      en: 'Search hunting zones, monsters, drops and spoils…',
      ru: 'Поиск локаций, монстров, дропа и спойла…',
      es: 'Buscar zonas de caza, monstruos, drops y spoils…',
    },
    quickLinks: [
      { label: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' }, href: '/monsters', primary: true },
      { label: { pt: 'Enciclopédia C6', en: 'Encyclopedia C6', ru: 'Энциклопедия C6', es: 'Enciclopedia C6' }, href: '/encyclopedia' },
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, href: '/workshop' },
      { label: { pt: 'Mapa de Aden', en: 'Aden Map', ru: 'Карта Адена', es: 'Mapa de Aden' }, href: '/map' },
    ],
  },
  map: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · GEORREFERENCIAMENTO CALIBRADO',
      en: 'LINEAGE II INTERLUDE C6 · CALIBRATED WORLD MAP',
      ru: 'LINEAGE II INTERLUDE C6 · ИНТЕРАКТИВНАЯ КАРТА АДЕНА',
      es: 'LINEAGE II INTERLUDE C6 · MAPA INTERACTIVO DE ADEN',
    },
    title: { pt: 'MAPA MUNDO', en: 'WORLD MAP', ru: 'КАРТА МИРА', es: 'MAPA DEL MUNDO' },
    description: {
      pt: 'Mapa interativo completo de Aden com zoom, camadas, cidades, dungeons multi-andar, bosses e spawns verificados.',
      en: 'Full interactive map of Aden with zoom, layers, towns, multi-floor dungeons, bosses, and verified spawns.',
      ru: 'Полная интерактивная карта Адена: масштаб, слои, города, подземелья, боссы и точные спавны.',
      es: 'Mapa interactivo completo de Aden con zoom, capas, ciudades, mazmorras multi-piso, bosses y spawns verificados.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar regiões, cidades, dungeons, monstros e NPCs…',
      en: 'Search regions, towns, dungeons, monsters and NPCs…',
      ru: 'Поиск регионов, городов, подземелий, монстров и NPC…',
      es: 'Buscar regiones, ciudades, mazmorras, monstruos y NPCs…',
    },
    quickLinks: [
      { label: { pt: 'Raid Boss Center', en: 'Raid Boss Center', ru: 'Рейд Боссы', es: 'Raid Boss Center' }, href: '/raids', primary: true },
      { label: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' }, href: '/monsters' },
      { label: { pt: 'Quests C6', en: 'Quests C6', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests' },
      { label: { pt: 'Teleport Planner', en: 'Teleport Planner', ru: 'Телепорты', es: 'Teleport Planner' }, href: '/craft/teleport' },
    ],
  },
  graph: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · GRAFO DE ENTIDADES',
      en: 'LINEAGE II INTERLUDE C6 · ENTITY GRAPH',
      ru: 'LINEAGE II INTERLUDE C6 · ГРАФ СВЯЗЕЙ',
      es: 'LINEAGE II INTERLUDE C6 · GRAFO DE ENTIDADES',
    },
    title: { pt: 'KNOWLEDGE GRAPH', en: 'KNOWLEDGE GRAPH', ru: 'ГРАФ ЗНАНИЙ', es: 'KNOWLEDGE GRAPH' },
    description: {
      pt: 'Exploração visual das relações reais entre itens, receitas, monstros, drops, spoils, quests e skills.',
      en: 'Visual explorer of verified relationships between items, recipes, monsters, drops, spoils, quests, and skills.',
      ru: 'Визуальный граф связей между предметами, рецептами, монстрами, дропом, спойлом, квестами и умениями.',
      es: 'Exploración visual de relaciones reales entre objetos, recetas, monstruos, drops, spoils, quests y skills.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar entidades, relações, receitas e monstros…',
      en: 'Search entities, relationships, recipes and monsters…',
      ru: 'Поиск сущностей, связей, рецептов и монстров…',
      es: 'Buscar entidades, relaciones, recetas y monstruos…',
    },
    quickLinks: [
      { label: { pt: 'Enciclopédia C6', en: 'Encyclopedia C6', ru: 'Энциклопедия C6', es: 'Enciclopedia C6' }, href: '/encyclopedia', primary: true },
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, href: '/workshop' },
      { label: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' }, href: '/monsters' },
      { label: { pt: 'Quests C6', en: 'Quests C6', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests' },
    ],
  },
  servers: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · COMUNIDADE',
      en: 'LINEAGE II INTERLUDE C6 · COMMUNITY',
      ru: 'LINEAGE II INTERLUDE C6 · СООБЩЕСТВО',
      es: 'LINEAGE II INTERLUDE C6 · COMUNIDAD',
    },
    title: { pt: 'SERVIDORES INTERLUDE C6', en: 'INTERLUDE C6 SERVERS', ru: 'СЕРВЕРЫ INTERLUDE C6', es: 'SERVIDORES INTERLUDE C6' },
    description: {
      pt: 'Diretório transparente de servidores e configurações de rates com separação rigorosa de conteúdo patrocinado.',
      en: 'Transparent server directory and rate configurations with strict separation of sponsored listings.',
      ru: 'Прозрачный каталог серверов и рейтов со строгим разделением спонсорских размещений.',
      es: 'Directorio transparente de servidores y rates con separación estricta de contenido patrocinado.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar servidores, rates, crônica e comunidade…',
      en: 'Search servers, rates, chronicle and community…',
      ru: 'Поиск серверов, рейтов и хроник…',
      es: 'Buscar servidores, rates, crónica y comunidad…',
    },
    quickLinks: [
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm', primary: true },
      { label: { pt: 'Luxury Shop', en: 'Luxury Shop', ru: 'Luxury Shop', es: 'Luxury Shop' }, href: '/luxury' },
      { label: { pt: 'Feed & Contribuições', en: 'Feed & Contributions', ru: 'Лента и вклад', es: 'Feed y Contribuciones' }, href: '/community' },
    ],
  },
  community: {
    eyebrow: {
      pt: 'KAOS WIKI · FEED OFICIAL & COMUNIDADE',
      en: 'KAOS WIKI · OFFICIAL FEED & COMMUNITY',
      ru: 'KAOS WIKI · ЛЕНТА И СООБЩЕСТВО',
      es: 'KAOS WIKI · FEED OFICIAL Y COMUNIDAD',
    },
    title: { pt: 'FEED & CONTRIBUIÇÕES', en: 'FEED & CONTRIBUTIONS', ru: 'ЛЕНТА И ВКЛАД', es: 'FEED Y CONTRIBUCIONES' },
    description: {
      pt: 'Atualizações publicadas em tempo real pelo CMS e envio de prints, vídeos, tutoriais e evidências para moderação.',
      en: 'Real-time CMS updates plus community screenshots, videos, guides, and evidence submitted for moderation.',
      ru: 'Обновления CMS в реальном времени и отправка скриншотов, видео и гайдов на модерацию.',
      es: 'Actualizaciones en tiempo real del CMS y envío de capturas, videos y guías para moderación.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar itens, quests, monstros, skills ou guias…',
      en: 'Search items, quests, monsters, skills or guides…',
      ru: 'Поиск предметов, квестов, монстров, умений или гайдов…',
      es: 'Buscar objetos, quests, monstruos, skills o guías…',
    },
    quickLinks: [
      { label: { pt: 'Quests C6', en: 'Quests C6', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests', primary: true },
      { label: { pt: 'Servidores', en: 'Servers', ru: 'Серверы', es: 'Servidores' }, href: '/servers' },
      { label: { pt: 'Meu Perfil', en: 'My Profile', ru: 'Мой профиль', es: 'Mi Perfil' }, href: '/profile' },
    ],
  },
  profile: {
    eyebrow: {
      pt: 'KAOS WIKI · IDENTIDADE DISCORD & GOOGLE (LÍDER)',
      en: 'KAOS WIKI · DISCORD & GOOGLE LEADER IDENTITY',
      ru: 'KAOS WIKI · ПРОФИЛЬ DISCORD И GOOGLE (ЛИДЕР)',
      es: 'KAOS WIKI · IDENTIDAD DISCORD Y GOOGLE (LÍDER)',
    },
    title: { pt: 'MEU PERFIL', en: 'MY PROFILE', ru: 'МОЙ ПРОФИЛЬ', es: 'MI PERFIL' },
    description: {
      pt: 'Gerencie apelido público, servidor, classe principal, favoritos, histórico de participação e privacidade LGPD.',
      en: 'Manage your public nickname, server, main class, favorites, activity history, and privacy preferences.',
      ru: 'Управляйте публичным ником, сервером, классом, избранным, историей и настройками приватности.',
      es: 'Gestiona tu apodo público, servidor, clase principal, favoritos, historial y privacidad.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar na KAOS WIKI…',
      en: 'Search KAOS WIKI…',
      ru: 'Поиск по KAOS WIKI…',
      es: 'Buscar en KAOS WIKI…',
    },
    quickLinks: [
      { label: { pt: 'Feed & Contribuições', en: 'Feed & Contributions', ru: 'Лента и вклад', es: 'Feed y Contribuciones' }, href: '/community', primary: true },
      { label: { pt: 'Quests C6', en: 'Quests C6', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests' },
      { label: { pt: 'Character Simulator', en: 'Character Simulator', ru: 'Симулятор', es: 'Simulador' }, href: '/simulator' },
    ],
  },
  companion: {
    eyebrow: {
      pt: 'KAOS WIKI · CLAN TOOLS',
      en: 'KAOS WIKI · CLAN TOOLS',
      ru: 'KAOS WIKI · CLAN TOOLS',
      es: 'KAOS WIKI · CLAN TOOLS',
    },
    title: { pt: 'PLAYER HUB & CP', en: 'PLAYER HUB & CP', ru: 'PLAYER HUB И КП', es: 'PLAYER HUB Y CP' },
    description: {
      pt: 'Gerenciamento pessoal de personagens, equipamentos, inventário e organização de Constant Party.',
      en: 'Personal management of characters, equipment, inventory, and Constant Party coordination.',
      ru: 'Личное управление персонажами, экипировкой, инвентарем и координация конст-пати.',
      es: 'Gestión personal de personajes, equipamiento, inventario y organización de Constant Party.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar equipamentos, receitas, monstros e quests…',
      en: 'Search equipment, recipes, monsters and quests…',
      ru: 'Поиск экипировки, рецептов, монстров и квестов…',
      es: 'Buscar equipamiento, recetas, monstruos y quests…',
    },
    quickLinks: [
      { label: { pt: 'Discord Center', en: 'Discord Center', ru: 'Discord Center', es: 'Discord Center' }, href: '/clan', primary: true },
      { label: { pt: 'Craft Workshop', en: 'Craft Workshop', ru: 'Craft Workshop', es: 'Craft Workshop' }, href: '/workshop' },
      { label: { pt: 'Simulador', en: 'Simulator', ru: 'Симулятор', es: 'Simulador' }, href: '/simulator' },
    ],
  },
  clan: {
    eyebrow: {
      pt: 'KAOS WIKI · CLAN TOOLS (RBAC)',
      en: 'KAOS WIKI · CLAN TOOLS (RBAC)',
      ru: 'KAOS WIKI · CLAN TOOLS (RBAC)',
      es: 'KAOS WIKI · CLAN TOOLS (RBAC)',
    },
    title: { pt: 'MEU CLÃ & DISCORD CENTER', en: 'MY CLAN & DISCORD CENTER', ru: 'МОЙ КЛАН И DISCORD CENTER', es: 'MI CLAN Y DISCORD CENTER' },
    description: {
      pt: 'Hierarquia de clã, gestão de CPs, permissões validadas no servidor e comunicação segura via Discord Center.',
      en: 'Clan hierarchy, CP management, server-validated permissions, and secure Discord Center communications.',
      ru: 'Иерархия клана, управление КП, серверная проверка прав и безопасный Discord Center.',
      es: 'Jerarquía de clan, gestión de CPs, permisos validados en servidor y comunicación segura en Discord Center.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar bosses, mapas, itens e receitas…',
      en: 'Search bosses, maps, items and recipes…',
      ru: 'Поиск боссов, карт, предметов и рецептов…',
      es: 'Buscar bosses, mapas, objetos y recetas…',
    },
    quickLinks: [
      { label: { pt: 'Player Hub', en: 'Player Hub', ru: 'Player Hub', es: 'Player Hub' }, href: '/companion', primary: true },
      { label: { pt: 'Raid Boss Center', en: 'Raid Boss Center', ru: 'Рейд Боссы', es: 'Raid Boss Center' }, href: '/raids' },
      { label: { pt: 'Mapa de Aden', en: 'Aden Map', ru: 'Карта Адена', es: 'Mapa de Aden' }, href: '/map' },
    ],
  },
  augmentation: {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · LIFE STONES & ITEM SKILLS',
      en: 'LINEAGE II INTERLUDE C6 · LIFE STONES & ITEM SKILLS',
      ru: 'LINEAGE II INTERLUDE C6 · LIFE STONES И УМЕНИЯ',
      es: 'LINEAGE II INTERLUDE C6 · LIFE STONES Y SKILLS',
    },
    title: { pt: 'AUGMENTATION C6', en: 'AUGMENTATION C6', ru: 'АУГМЕНТАЦИЯ C6', es: 'AUGMENTATION C6' },
    description: {
      pt: 'Life Stones oficiais (Nv. 46–76), custos em Gemstones por Grade e catálogo completo de Item Skills Interlude C6.',
      en: 'Official Life Stones (Lv. 46–76), Gemstone costs per weapon grade, and verified Interlude C6 Item Skills.',
      ru: 'Официальные Life Stones (ур. 46–76), затраты Gemstone и проверенный каталог умений Interlude C6.',
      es: 'Life Stones oficiales (Nv. 46–76), costos en Gemstones por Grade y catálogo de Item Skills Interlude C6.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar armas, Life Stones, skills e Gemstones…',
      en: 'Search weapons, Life Stones, skills and Gemstones…',
      ru: 'Поиск оружия, Life Stones, умений и Gemstones…',
      es: 'Buscar armas, Life Stones, skills y Gemstones…',
    },
    quickLinks: [
      { label: { pt: 'Build Forge', en: 'Build Forge', ru: 'Билд Фордж', es: 'Build Forge' }, href: '/simulator', primary: true },
      { label: { pt: 'Special Abilities', en: 'Special Abilities', ru: 'Special Abilities', es: 'Special Abilities' }, href: '/special-abilities' },
      { label: { pt: 'Enciclopédia', en: 'Encyclopedia', ru: 'Энциклопедия', es: 'Enciclopedia' }, href: '/encyclopedia' },
    ],
  },
  'mob-comparator': {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · EFICIÊNCIA DE BESTIÁRIO',
      en: 'LINEAGE II INTERLUDE C6 · BESTIARY EFFICIENCY',
      ru: 'LINEAGE II INTERLUDE C6 · ЭФФЕКТИВНОСТЬ МОБОВ',
      es: 'LINEAGE II INTERLUDE C6 · EFICIENCIA DEL BESTIARIO',
    },
    title: { pt: 'MOB COMPARATOR', en: 'MOB COMPARATOR', ru: 'СРАВНЕНИЕ МОБОВ', es: 'MOB COMPARATOR' },
    description: {
      pt: 'Compare 2 a 4 monstros lado a lado por HP, EXP/HP, SP/HP, drops, spoils e multiplicadores do servidor.',
      en: 'Compare 2 to 4 monsters side-by-side by HP, EXP/HP, SP/HP, drops, spoils, and server rates.',
      ru: 'Сравнивайте от 2 до 4 мобов по HP, EXP/HP, SP/HP, дропу, спойлу и рейтам сервера.',
      es: 'Compara de 2 a 4 monstruos lado a lado por HP, EXP/HP, SP/HP, drops y spoils.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar monstros, bosses, materiais e drops…',
      en: 'Search monsters, bosses, materials and drops…',
      ru: 'Поиск монстров, боссов, материалов и дропа…',
      es: 'Buscar monstruos, bosses, materiales y drops…',
    },
    quickLinks: [
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm', primary: true },
      { label: { pt: 'Curva XP', en: 'XP Curve', ru: 'Таблица XP', es: 'Curva XP' }, href: '/xp-curve' },
      { label: { pt: 'Bestiário', en: 'Bestiary', ru: 'Бестиарий', es: 'Bestiario' }, href: '/monsters' },
    ],
  },
  'msg-editor': {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · SYSTEMMSG-E STUDIO',
      en: 'LINEAGE II INTERLUDE C6 · SYSTEMMSG-E STUDIO',
      ru: 'LINEAGE II INTERLUDE C6 · РЕДАКТОР SYSTEMMSG-E',
      es: 'LINEAGE II INTERLUDE C6 · EDITOR SYSTEMMSG-E',
    },
    title: { pt: 'MESSAGE STUDIO', en: 'MESSAGE STUDIO', ru: 'РЕДАКТОР СООБЩЕНИЙ', es: 'MESSAGE STUDIO' },
    description: {
      pt: 'Editor visual sanitizado de SystemMsg-e.dat com cores RGB/BGR, avisos na tela, exportação TSV e biblioteca de packs.',
      en: 'Sanitized visual SystemMsg-e.dat color editor with RGB/BGR conversion, on-screen alerts, TSV export, and preset library.',
      ru: 'Безопасный редактор SystemMsg-e.dat с RGB/BGR, экранными уведомлениями, экспортом TSV и библиотекой пресетов.',
      es: 'Editor visual sanitizado de SystemMsg-e.dat con colores RGB/BGR, alertas en pantalla y biblioteca de packs.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar guias, ferramentas e itens C6…',
      en: 'Search C6 guides, tools and items…',
      ru: 'Поиск гайдов, инструментов и предметов C6…',
      es: 'Buscar guías, herramientas y objetos C6…',
    },
    quickLinks: [
      { label: { pt: 'Discord Center', en: 'Discord Center', ru: 'Discord Центр', es: 'Discord Center' }, href: '/clan', primary: true },
      { label: { pt: 'Build Forge', en: 'Build Forge', ru: 'Билд Фордж', es: 'Build Forge' }, href: '/simulator' },
    ],
  },
  'teleport-cost': {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · REDE DE GATEKEEPERS',
      en: 'LINEAGE II INTERLUDE C6 · GATEKEEPER NETWORK',
      ru: 'LINEAGE II INTERLUDE C6 · СЕТЬ ТЕЛЕПОРТОВ',
      es: 'LINEAGE II INTERLUDE C6 · RED DE GATEKEEPERS',
    },
    title: { pt: 'TELEPORT COST', en: 'TELEPORT COST', ru: 'СТОИМОСТЬ ТЕЛЕПОРТА', es: 'TELEPORT COST' },
    description: {
      pt: 'Calcule rotas Gatekeeper C6 comparando menor custo em Adena vs menor número de saltos com visualização em mapa.',
      en: 'Compute C6 Gatekeeper routes comparing cheapest Adena cost vs fewest hops with interactive map preview.',
      ru: 'Расчёт маршрутов Gatekeeper C6: минимальная цена в Адене против минимума прыжков с картой.',
      es: 'Calcula rutas de Gatekeeper C6 comparando menor costo en Adena vs menos saltos con mapa interactivo.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar cidades, dungeons, quests e monstros…',
      en: 'Search towns, dungeons, quests and monsters…',
      ru: 'Поиск городов, подземелий, квестов и мобов…',
      es: 'Buscar ciudades, mazmorras, quests y monstruos…',
    },
    quickLinks: [
      { label: { pt: 'Mapa de Aden', en: 'Aden Map', ru: 'Карта Адена', es: 'Mapa de Aden' }, href: '/map', primary: true },
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm' },
      { label: { pt: 'Quests C6', en: 'C6 Quests', ru: 'Квесты C6', es: 'Quests C6' }, href: '/quests' },
    ],
  },
  'tier-list': {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · RANKING SUBJETIVO DE CLASSES',
      en: 'LINEAGE II INTERLUDE C6 · SUBJECTIVE CLASS RANKING',
      ru: 'LINEAGE II INTERLUDE C6 · СУБЪЕКТИВНЫЙ TIER LIST',
      es: 'LINEAGE II INTERLUDE C6 · RANKING SUBJETIVO DE CLASES',
    },
    title: { pt: 'CLASS TIER LIST', en: 'CLASS TIER LIST', ru: 'TIER LIST КЛАССОВ', es: 'CLASS TIER LIST' },
    description: {
      pt: 'Organize as 31 profissões de 3ª classe para Olympiad, Mass PvP, Solo PvE ou Siege via drag-and-drop ou teclado.',
      en: 'Rank all 31 Interlude C6 3rd professions for Olympiad, Mass PvP, Solo PvE, or Siege with drag-and-drop & keyboard support.',
      ru: 'Распределите 31 профессию 3-й профы для Олимпиады, PvP, PvE и осад с поддержкой клавиатуры.',
      es: 'Clasifica las 31 terceras profesiones para Olimpiada, Mass PvP, PvE o Asedios con teclado o arrastrar y soltar.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar classes, skills e equipamentos…',
      en: 'Search classes, skills and equipment…',
      ru: 'Поиск классов, умений и экипировки…',
      es: 'Buscar clases, skills y equipamiento…',
    },
    quickLinks: [
      { label: { pt: 'Skills & Classes', en: 'Skills & Classes', ru: 'Классы и умения', es: 'Skills y Clases' }, href: '/skills', primary: true },
      { label: { pt: 'Build Forge', en: 'Build Forge', ru: 'Билд Фордж', es: 'Build Forge' }, href: '/simulator' },
    ],
  },
  'xp-curve': {
    eyebrow: {
      pt: 'LINEAGE II INTERLUDE C6 · TABELA OFICIAL DE EXPERIÊNCIA',
      en: 'LINEAGE II INTERLUDE C6 · OFFICIAL EXPERIENCE TABLE',
      ru: 'LINEAGE II INTERLUDE C6 · ОФИЦИАЛЬНАЯ ТАБЛИЦА ОПЫТА',
      es: 'LINEAGE II INTERLUDE C6 · TABLA OFICIAL DE EXPERIENCIA',
    },
    title: { pt: 'XP CURVE C6', en: 'XP CURVE C6', ru: 'ТАБЛИЦА XP C6', es: 'XP CURVE C6' },
    description: {
      pt: 'Tabela verificada Nv. 1–80 (até 4.2B XP), estimativa de abates, tempo de farm e marcos de Grade/Profissão.',
      en: 'Verified Lv. 1–80 XP table (up to 4.2B XP), kill count & time estimates, and Grade/Profession milestones.',
      ru: 'Проверенная таблица опыта 1–80 (до 4.2 млрд XP), расчёт мобов и времени прокачки.',
      es: 'Tabla verificada Nv. 1–80 (hasta 4.2B XP), cálculo de monstruos, tiempo y hitos de profesión.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar monstros, spots de farm e quests…',
      en: 'Search monsters, farm spots and quests…',
      ru: 'Поиск монстров, спотов фарма и квестов…',
      es: 'Buscar monstruos, spots de farm y quests…',
    },
    quickLinks: [
      { label: { pt: 'Smart Farm', en: 'Smart Farm', ru: 'Smart Farm', es: 'Smart Farm' }, href: '/farm', primary: true },
      { label: { pt: 'Mob Comparator', en: 'Mob Comparator', ru: 'Сравнение мобов', es: 'Mob Comparator' }, href: '/mob-comparator' },
      { label: { pt: 'Build Forge', en: 'Build Forge', ru: 'Билд Фордж', es: 'Build Forge' }, href: '/simulator' },
    ],
  },
  about: {
    eyebrow: {
      pt: 'KAOS WIKI · CONHECIMENTO · ESTRATÉGIA · TECNOLOGIA',
      en: 'KAOS WIKI · KNOWLEDGE · STRATEGY · TECHNOLOGY',
      ru: 'KAOS WIKI · ЗНАНИЯ · СТРАТЕГИЯ · ТЕХНОЛОГИИ',
      es: 'KAOS WIKI · CONOCIMIENTO · ESTRATEGIA · TECNOLOGÍA',
    },
    title: { pt: 'SOBRE O KAOS', en: 'ABOUT KAOS', ru: 'О ПРОЕКТЕ KAOS', es: 'SOBRE KAOS' },
    description: {
      pt: 'Plataforma independente de conhecimento, referência técnica, base de dados verificável e ferramentas interativas para Lineage II Interlude C6.',
      en: 'Independent knowledge platform, technical reference, verifiable database, and interactive tools for Lineage II Interlude C6.',
      ru: 'Независимая база знаний, технический справочник и интерактивные инструменты для Lineage II Interlude C6.',
      es: 'Plataforma independiente de conocimiento, base de datos verificable y herramientas interactivas para Lineage II Interlude C6.',
    },
    searchPlaceholder: {
      pt: 'Pesquisar itens, monstros, quests, guias e ferramentas C6…',
      en: 'Search C6 items, monsters, quests, guides and tools…',
      ru: 'Поиск предметов, монстров, квестов и инструментов C6…',
      es: 'Buscar objetos, monstruos, quests, guías y herramientas C6…',
    },
    quickLinks: [
      { label: { pt: 'Enciclopédia C6', en: 'C6 Encyclopedia', ru: 'Энциклопедия C6', es: 'Enciclopedia C6' }, href: '/encyclopedia', primary: true },
      { label: { pt: 'Build Forge & 3D', en: 'Build Forge & 3D', ru: 'Билд Фордж 3D', es: 'Build Forge & 3D' }, href: '/simulator' },
      { label: { pt: 'Privacidade (STD-001)', en: 'Privacy (STD-001)', ru: 'Приватность', es: 'Privacidad' }, href: '/privacidade' },
      { label: { pt: 'Atualizações', en: 'Updates', ru: 'Обновления', es: 'Actualizaciones' }, href: '/community' },
    ],
  },
}

export function getLocalizedModuleHero(moduleId: ModuleId | 'not-found', locale: string): LocalizedHeroConfig | null {
  if (moduleId === 'not-found') return null
  const entry = HERO_4[moduleId]
  if (!entry) return null
  const lang = resolveShortLang(locale)
  return {
    eyebrow: entry.eyebrow[lang],
    title: entry.title[lang],
    description: entry.description[lang],
    searchPlaceholder: entry.searchPlaceholder[lang],
    quickLinks: entry.quickLinks.map((q) => ({ label: q.label[lang], href: q.href, primary: q.primary })),
  }
}

export interface PortalCardsCopy {
  loadingCatalog: string
  offlineCatalog: string
  offlineSuffix: string
  questsEyebrow: string
  questsDesc: string
  questsMetric: (q: string, steps: string) => string
  monstersEyebrow: string
  monstersDesc: string
  monstersMetric: (m: string, d: string) => string
  setsEyebrow: string
  setsDesc: string
  setsMetric: (s: string, p: string) => string
  mechanicsEyebrow: string
  mechanicsDesc: string
  mechanicsMetric: (a: string, c: string) => string
  itemsEyebrow: string
  itemsMetric: (i: string, m: string) => string
  skillsEyebrow: string
  skillsDesc: string
  skillsMetric: (c: string, s: string) => string
  workshopEyebrow: string
  workshopDesc: string
  workshopMetric: (r: string) => string
  simulatorEyebrow: string
  simulatorDesc: string
  simulatorMetric: string
  subclassEyebrow: string
  subclassDesc: string
  noblesseEyebrow: string
  noblesseDesc: string
  mapEyebrow: string
  mapDesc: string
  mapMetric: string
  serversEyebrow: string
  serversDesc: string
  serversMetric: string
}

export const PORTAL_CARDS_COPY: Record<ShortLang, PortalCardsCopy> = {
  pt: {
    loadingCatalog: 'Consultando catálogo C6...',
    offlineCatalog: 'Catálogo C6 disponível offline',
    offlineSuffix: ' (snapshot offline)',
    questsEyebrow: 'INTERLUDE C6',
    questsDesc: 'Catálogo completo reconciliado em guias jogáveis com recompensas visuais, checklist, NPCs, monstros e mapa.',
    questsMetric: (q, steps) => `${q} quests C6 · ${steps} etapas`,
    monstersEyebrow: 'BESTIÁRIO & SPAWN',
    monstersDesc: 'Perfis detalhados com níveis, resistências, taxas de Drop e Spoil, receitas ligadas e spawn calibrado.',
    monstersMetric: (m, d) => `${m} monstros · ${d} drops/spoils`,
    setsEyebrow: 'SETS & BOSS JEWELRY C6',
    setsDesc: 'Conjuntos de armaduras, joias de Boss, atributos, bônus especiais, encantamento e comparador.',
    setsMetric: (s, p) => `${s} sets C6 · ${p} peças · 8 Boss Jewels`,
    mechanicsEyebrow: 'ENCICLOPÉDIA C6',
    mechanicsDesc: 'Guias sobre combate, enchant, EXP de party, fórmulas C6 e calculadoras interativas.',
    mechanicsMetric: (a, c) => `${a} artigos · ${c} calculadoras`,
    itemsEyebrow: 'ENCICLOPÉDIA C6',
    itemsMetric: (i, m) => `${i} itens · ${m} monstros · NPCs`,
    skillsEyebrow: 'CLASSES & SKILLS',
    skillsDesc: 'Árvore de profissões da 1ª à 3ª classe e habilidades C6 classificadas por tipo, nível, MP, power e reuse.',
    skillsMetric: (c, s) => `${c} classes · ${s} skills jogáveis`,
    workshopEyebrow: 'WARSMITH & GRAFO',
    workshopDesc: 'Workspace visual de craft, grafo de dependências, estoque próprio e lista de compras real.',
    workshopMetric: (r) => `${r} receitas C6 · Workspace 3 colunas`,
    simulatorEyebrow: 'PLANNER C6',
    simulatorDesc: 'Simulação determinística de equipamentos, enchant, dyes, buffs, songs/dances e combate.',
    simulatorMetric: 'Equipamentos & Buffs · Formula Engine C6',
    subclassEyebrow: 'TRILHA ÉPICA',
    subclassDesc: 'Acesso direto às quests obrigatórias de Subclass com checklist de etapas e bosses.',
    noblesseEyebrow: 'TRILHA ÉPICA',
    noblesseDesc: 'Série completa Possessor of a Precious Soul (Pt. 1 a 4) com Barakiel e recompensas.',
    mapEyebrow: 'GEORREFERENCIADO',
    mapDesc: 'Mapa calibrado de Aden com zoom, cidades, dungeons multi-andar, Raid Bosses e NPCs.',
    mapMetric: '93 mapas C6 · 18 camadas',
    serversEyebrow: 'COMUNIDADE',
    serversDesc: 'Diretório de servidores Interlude C6 com separação transparente de campanhas patrocinadas.',
    serversMetric: 'Servidores C6 & Rates',
  },
  en: {
    loadingCatalog: 'Loading C6 catalog...',
    offlineCatalog: 'C6 catalog available offline',
    offlineSuffix: ' (offline snapshot)',
    questsEyebrow: 'INTERLUDE C6',
    questsDesc: 'Complete reconciled catalog of playable guides with visual rewards, checklists, NPCs, monsters, and map.',
    questsMetric: (q, steps) => `${q} C6 quests · ${steps} steps`,
    monstersEyebrow: 'BESTIARY & SPAWNS',
    monstersDesc: 'Detailed profiles with levels, resistances, Drop & Spoil rates, linked recipes, and calibrated spawns.',
    monstersMetric: (m, d) => `${m} monsters · ${d} drops/spoils`,
    setsEyebrow: 'SETS & BOSS JEWELRY C6',
    setsDesc: 'Armor sets, Boss Jewelry, attributes, special bonuses, enchanting and side-by-side comparator.',
    setsMetric: (s, p) => `${s} C6 sets · ${p} pieces · 8 Boss Jewels`,
    mechanicsEyebrow: 'ENCYCLOPEDIA C6',
    mechanicsDesc: 'Guides on combat, enchanting, party EXP, verified C6 formulas, and interactive calculators.',
    mechanicsMetric: (a, c) => `${a} articles · ${c} calculators`,
    itemsEyebrow: 'ENCYCLOPEDIA C6',
    itemsMetric: (i, m) => `${i} items · ${m} monsters · NPCs`,
    skillsEyebrow: 'CLASSES & SKILLS',
    skillsDesc: 'Class transfer tree from 1st to 3rd class and C6 skills sorted by type, level, MP, power, and reuse.',
    skillsMetric: (c, s) => `${c} classes · ${s} playable skills`,
    workshopEyebrow: 'WARSMITH & GRAPH',
    workshopDesc: 'Visual crafting workspace, dependency graph, personal stock tracking, and real shopping list.',
    workshopMetric: (r) => `${r} C6 recipes · 3-column workspace`,
    simulatorEyebrow: 'PLANNER C6',
    simulatorDesc: 'Deterministic simulation of equipment, enchants, dyes, buffs, songs/dances, and combat.',
    simulatorMetric: 'Equipment & Buffs · Formula Engine C6',
    subclassEyebrow: 'EPIC JOURNEY',
    subclassDesc: 'Direct access to mandatory Subclass quests with step checklists and raid boss locations.',
    noblesseEyebrow: 'EPIC JOURNEY',
    noblesseDesc: 'Complete Possessor of a Precious Soul series (Pt. 1 to 4) with Barakiel and rewards.',
    mapEyebrow: 'GEOREFERENCED',
    mapDesc: 'Calibrated Aden world map with zoom, towns, multi-floor dungeons, Raid Bosses, and NPCs.',
    mapMetric: '93 C6 maps · 18 layers',
    serversEyebrow: 'COMMUNITY',
    serversDesc: 'Interlude C6 server directory with transparent separation of sponsored campaigns.',
    serversMetric: 'C6 Servers & Rates',
  },
  ru: {
    loadingCatalog: 'Загрузка каталога C6...',
    offlineCatalog: 'Каталог C6 доступен офлайн',
    offlineSuffix: ' (офлайн-снимок)',
    questsEyebrow: 'INTERLUDE C6',
    questsDesc: 'Полный каталог игровых гайдов по квестам с иконками наград, чек-листом, NPC, монстрами и картой.',
    questsMetric: (q, steps) => `${q} квестов C6 · ${steps} шагов`,
    monstersEyebrow: 'БЕСТИАРИЙ И СПАВНЫ',
    monstersDesc: 'Подробные профили с уровнями, резистами, шансами дропа/спойла, рецептами и картой спавна.',
    monstersMetric: (m, d) => `${m} монстров · ${d} дроп/спойл`,
    setsEyebrow: 'СЕТЫ И ЭПИК БИЖА C6',
    setsDesc: 'Сеты брони, эпическая бижутерия боссов, характеристики, особые бонусы, заточка и сравнение.',
    setsMetric: (s, p) => `${s} сетов C6 · ${p} частей · 8 эпик бижи`,
    mechanicsEyebrow: 'ЭНЦИКЛОПЕДИЯ C6',
    mechanicsDesc: 'Гайды по бою, заточке, опыту в пати, проверенным формулам C6 и интерактивным калькуляторам.',
    mechanicsMetric: (a, c) => `${a} статей · ${c} калькуляторов`,
    itemsEyebrow: 'ЭНЦИКЛОПЕДИЯ C6',
    itemsMetric: (i, m) => `${i} предметов · ${m} монстров · NPC`,
    skillsEyebrow: 'КЛАССЫ И УМЕНИЯ',
    skillsDesc: 'Дерево профессий с 1-й по 3-ю и умения C6 с типом, уровнем, MP, силой и откатом.',
    skillsMetric: (c, s) => `${c} классов · ${s} умений`,
    workshopEyebrow: 'КРАФТ И ГРАФ',
    workshopDesc: 'Визуальная мастерская крафта, дерево ресурсов, учет склада и список покупок.',
    workshopMetric: (r) => `${r} рецептов C6 · Мастерская`,
    simulatorEyebrow: 'СИМУЛЯТОР C6',
    simulatorDesc: 'Точный расчет экипировки, заточки, тату, баффов, сонгов/дансов и характеристик.',
    simulatorMetric: 'Экипировка и баффы · Formula Engine C6',
    subclassEyebrow: 'ЭПИЧЕСКАЯ ЦЕПОЧКА',
    subclassDesc: 'Прямой переход к обязательным квестам на Сабкласс с чек-листом шагов и боссами.',
    noblesseEyebrow: 'ЭПИЧЕСКАЯ ЦЕПОЧКА',
    noblesseDesc: 'Полная цепочка Possessor of a Precious Soul (ч. 1–4) с Баракиелем и наградами.',
    mapEyebrow: 'КАРТА АДЕНА',
    mapDesc: 'Точная карта мира Адена с масштабом, городами, подземельями, Рейд Боссами и NPC.',
    mapMetric: '93 карты C6 · 18 слоев',
    serversEyebrow: 'СООБЩЕСТВО',
    serversDesc: 'Каталог серверов Interlude C6 с прозрачным разделением спонсорских размещений.',
    serversMetric: 'Серверы C6 и рейты',
  },
  es: {
    loadingCatalog: 'Consultando catálogo C6...',
    offlineCatalog: 'Catálogo C6 disponible sin conexión',
    offlineSuffix: ' (snapshot offline)',
    questsEyebrow: 'INTERLUDE C6',
    questsDesc: 'Catálogo completo reconciliado en guías jugables con recompensas visuales, checklist, NPCs, monstruos y mapa.',
    questsMetric: (q, steps) => `${q} quests C6 · ${steps} pasos`,
    monstersEyebrow: 'BESTIARIO Y SPAWN',
    monstersDesc: 'Perfiles detallados con niveles, resistencias, tasas de Drop y Spoil, recetas y spawn calibrado.',
    monstersMetric: (m, d) => `${m} monstruos · ${d} drops/spoils`,
    setsEyebrow: 'SETS Y BOSS JEWELRY C6',
    setsDesc: 'Conjuntos de armaduras, joyas de Boss, atributos, bonos especiales, encantamiento y comparador.',
    setsMetric: (s, p) => `${s} sets C6 · ${p} piezas · 8 Boss Jewels`,
    mechanicsEyebrow: 'ENCICLOPEDIA C6',
    mechanicsDesc: 'Guías de combate, enchant, EXP en party, fórmulas C6 verificadas y calculadoras interactivas.',
    mechanicsMetric: (a, c) => `${a} artículos · ${c} calculadoras`,
    itemsEyebrow: 'ENCICLOPEDIA C6',
    itemsMetric: (i, m) => `${i} objetos · ${m} monstruos · NPCs`,
    skillsEyebrow: 'CLASES Y SKILLS',
    skillsDesc: 'Árbol de profesiones de 1.ª a 3.ª clase y habilidades C6 clasificadas por tipo, nivel, MP y recarga.',
    skillsMetric: (c, s) => `${c} clases · ${s} skills jugables`,
    workshopEyebrow: 'WARSMITH Y GRAFO',
    workshopDesc: 'Workspace visual de craft, grafo de dependencias, inventario propio y lista real de compras.',
    workshopMetric: (r) => `${r} recetas C6 · Workspace 3 columnas`,
    simulatorEyebrow: 'PLANNER C6',
    simulatorDesc: 'Simulación determinística de equipamiento, enchant, dyes, buffs, songs/dances y combate.',
    simulatorMetric: 'Equipamiento y Buffs · Formula Engine C6',
    subclassEyebrow: 'RUTA ÉPICA',
    subclassDesc: 'Acceso directo a las quests obligatorias de Subclase con checklist de pasos y bosses.',
    noblesseEyebrow: 'RUTA ÉPICA',
    noblesseDesc: 'Serie completa Possessor of a Precious Soul (Pt. 1 a 4) con Barakiel y recompensas.',
    mapEyebrow: 'GEORREFERENCIADO',
    mapDesc: 'Mapa calibrado de Aden con zoom, ciudades, mazmorras multi-piso, Raid Bosses y NPCs.',
    mapMetric: '93 mapas C6 · 18 capas',
    serversEyebrow: 'COMUNIDAD',
    serversDesc: 'Directorio de servidores Interlude C6 con separación transparente de campañas patrocinadas.',
    serversMetric: 'Servidores C6 y Rates',
  },
}
