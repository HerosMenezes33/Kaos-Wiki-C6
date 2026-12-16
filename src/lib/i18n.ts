/**
 * KAOS Atlas — Internacionalização Completa (pt-BR, en-US, ru-RU, es-ES)
 * - Seletor com bandeira + nome do idioma (nunca apenas bandeira).
 * - Preserva nomes canônicos e IDs de entidades Interlude C6 via glossário.
 * - Suporta overrides editáveis pelo Admin Control Center e relatório real de cobertura.
 */

import { KAOS_STORAGE_KEYS, LEGACY_STORAGE_KEYS, readKaosString, writeKaosString } from './kaosLocalStorage'

export type LocaleCode = 'pt-BR' | 'en-US' | 'ru-RU' | 'es-ES'

export interface LocaleMeta {
  code: LocaleCode
  flag: string
  label: string
  nativeName: string
  htmlLang: string
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'pt-BR', flag: '🇧🇷', label: 'Português (Brasil)', nativeName: 'Português', htmlLang: 'pt-BR' },
  { code: 'en-US', flag: '🇺🇸', label: 'English (US)', nativeName: 'English', htmlLang: 'en-US' },
  { code: 'ru-RU', flag: '🇷🇺', label: 'Русский', nativeName: 'Русский', htmlLang: 'ru-RU' },
  { code: 'es-ES', flag: '🇪🇸', label: 'Español', nativeName: 'Español', htmlLang: 'es-ES' },
]

export const LOCALE_STORAGE_KEY = 'kaos-atlas:locale:v1'
export const I18N_OVERRIDES_STORAGE_KEY = 'kaos-atlas:i18n-overrides:v1'

export interface GlossaryEntry {
  canonicalEn: string
  category: 'system' | 'stat' | 'craft' | 'role'
  translations: Record<LocaleCode, string>
  preserveCanonical: boolean
}

export const TRANSLATION_GLOSSARY: GlossaryEntry[] = [
  { canonicalEn: 'Interlude C6', category: 'system', preserveCanonical: true, translations: { 'pt-BR': 'Interlude C6', 'en-US': 'Interlude C6', 'ru-RU': 'Interlude C6', 'es-ES': 'Interlude C6' } },
  { canonicalEn: 'Spoil', category: 'craft', preserveCanonical: true, translations: { 'pt-BR': 'Spoil', 'en-US': 'Spoil', 'ru-RU': 'Спойл (Spoil)', 'es-ES': 'Spoil' } },
  { canonicalEn: 'Drop', category: 'craft', preserveCanonical: true, translations: { 'pt-BR': 'Drop', 'en-US': 'Drop', 'ru-RU': 'Дроп (Drop)', 'es-ES': 'Drop' } },
  { canonicalEn: 'Soulshot', category: 'craft', preserveCanonical: true, translations: { 'pt-BR': 'Soulshot', 'en-US': 'Soulshot', 'ru-RU': 'Соулшот (Soulshot)', 'es-ES': 'Soulshot' } },
  { canonicalEn: 'Blessed Spiritshot', category: 'craft', preserveCanonical: true, translations: { 'pt-BR': 'Blessed Spiritshot', 'en-US': 'Blessed Spiritshot', 'ru-RU': 'Блесс Спиритшот', 'es-ES': 'Blessed Spiritshot' } },
  { canonicalEn: 'Armor Set', category: 'stat', preserveCanonical: true, translations: { 'pt-BR': 'Armor Set', 'en-US': 'Armor Set', 'ru-RU': 'Сет брони', 'es-ES': 'Set de Armadura' } },
  { canonicalEn: 'Raid Boss', category: 'system', preserveCanonical: true, translations: { 'pt-BR': 'Raid Boss', 'en-US': 'Raid Boss', 'ru-RU': 'Рейд Босс', 'es-ES': 'Raid Boss' } },
  { canonicalEn: 'Constant Party (CP)', category: 'role', preserveCanonical: true, translations: { 'pt-BR': 'Constant Party (CP)', 'en-US': 'Constant Party (CP)', 'ru-RU': 'Конст-пати (КП)', 'es-ES': 'Constant Party (CP)' } },
  { canonicalEn: 'Clan Leader', category: 'role', preserveCanonical: false, translations: { 'pt-BR': 'Líder de Clan', 'en-US': 'Clan Leader', 'ru-RU': 'Клан Лидер', 'es-ES': 'Líder de Clan' } },
  { canonicalEn: 'Sponsored', category: 'system', preserveCanonical: false, translations: { 'pt-BR': 'Patrocinado', 'en-US': 'Sponsored', 'ru-RU': 'Спонсор', 'es-ES': 'Patrocinado' } },
]

export const UI_MESSAGES: Record<LocaleCode, Record<string, string>> = {
  'pt-BR': {
    'nav.portal': 'Portal',
    'nav.database': 'Database',
    'nav.knowledge': 'Conhecimento',
    'nav.tools': 'Ferramentas',
    'nav.world': 'Mundo',
    'nav.servers': 'Servidores',
    'nav.myArea': 'Minha Área',
    'nav.admin': 'Admin',
    'nav.search': 'Busca',
    'nav.encyclopedia': 'Itens & Monstros — Enciclopédia C6',
    'nav.encyclopediaDesc': 'Equipamentos, materiais, trocas, Raid Bosses, Grand Bosses e NPCs.',
    'nav.specialAbilities': 'Weapon Special Abilities',
    'nav.specialAbilitiesDesc': 'SA de armas C6, Soul Crystals, Gemstones e Craft',
    'nav.recipes': 'Recipes Crafter',
    'nav.quests': 'Quests',
    'nav.sets': 'Armor Sets C6 & Boss Jewelry',
    'nav.setsDesc': 'Conjuntos de armaduras, joias de Boss, atributos, bônus especiais, encantamento e comparador.',
    'nav.monsters': 'Monstros',
    'nav.items': 'Itens',
    'nav.skills': 'Skills & Classes',
    'nav.mechanics': 'Mecânicas',
    'nav.craft': 'Craft Atlas',
    'nav.workshop': 'Craft Workshop (Grafo)',
    'nav.simulator': 'Character Simulator',
    'nav.farm': 'Smart Farm',
    'nav.map': 'Mapa de Aden',
    'nav.companion': 'Meu Personagem & CP',
    'nav.clan': 'Clan & Comunicação',
    'hero.eyebrow': 'LINEAGE II INTERLUDE — KNOWLEDGE & COMMUNITY PLATFORM',
    'hero.title': 'KAOS WIKI',
    'hero.tagline': 'Menos tempo pesquisando. Mais tempo jogando.',
    'hero.searchPlaceholder': 'Pesquisar items, sets, skills, quests, monstros, IDs ou receitas…',
    'hero.ctaCrafter': 'Recipes Crafter',
    'hero.ctaWorkshop': 'Craft Workshop (Grafo)',
    'hero.ctaSimulator': 'Character Simulator',
    'hero.ctaSets': 'Armor Sets C6 & Boss Jewelry',
    'portal.modulesEyebrow': 'EXPLORAR PLATAFORMA',
    'portal.modulesTitle': 'Database, Enciclopédia e Ferramentas Interlude C6',
    'portal.editorialEyebrow': 'ATUALIZAÇÕES & COMUNICADOS',
    'portal.editorialTitle': 'Patch Notes e Novidades',
    'portal.sponsoredEyebrow': 'SERVIDORES INTERLUDE',
    'portal.sponsoredTitle': 'Servidores Patrocinados',
    'portal.sponsoredBadge': 'Patrocinado',
    'portal.sponsoredDisclaimer': 'Espaço comercial claramente identificado. Patrocínio não representa validação editorial ou técnica do servidor.',
    'auth.visitor': 'Visitante',
    'auth.login': 'Entrar',
    'auth.logout': 'Sair',
    'auth.googleLeader': 'Google (Líder de Clan)',
    'auth.discordPlayer': 'Discord (CP / Jogador)',
    'auth.privateLocked': 'Área privada disponível somente após autenticação autorizada.',
    'workshop.title': 'Craft Workshop & Grafo Interativo',
    'workshop.subtitle': 'Planejamento multirreceitas, grafo visual de dependências, estoque próprio, taxas e rentabilidade C6.',
    'workshop.unknownPrice': 'Preço desconhecido (não tratado como 0)',
    'simulator.title': 'Character Simulator & Equipment Planner (C6)',
    'simulator.subtitle': 'Simulação determinística baseada exclusivamente em fórmulas verificadas do Interlude C6.',
    'servers.title': 'Servidores Interlude & Campanhas Patrocinadas',
    'servers.subtitle': 'Servidores cadastrados pela administração e campanhas comerciais identificadas com transparência.',
    'clan.title': 'Clan Manager & Communication Center',
    'clan.commsExclusive': 'A comunicação oficial do clan é exclusiva do Líder de Clan.',
    'footer.note': 'KAOS WIKI · Plataforma independente de conhecimento e comunidade para Lineage II Interlude C6.',
    'common.open': 'Abrir',
    'common.clear': 'Limpar',
    'common.search': 'Pesquisar',
    'common.save': 'Salvar',
    'common.backPortal': 'Voltar ao Portal',
    'notFound.title': 'Registro não encontrado',
  },
  'en-US': {
    'nav.portal': 'Portal',
    'nav.database': 'Database',
    'nav.knowledge': 'Knowledge',
    'nav.tools': 'Tools',
    'nav.world': 'World',
    'nav.servers': 'Servers',
    'nav.myArea': 'My Area',
    'nav.admin': 'Admin',
    'nav.search': 'Search',
    'nav.encyclopedia': 'Items & Monsters — Encyclopedia C6',
    'nav.encyclopediaDesc': 'Equipment, materials, trades, Raid Bosses, Grand Bosses and NPCs.',
    'nav.specialAbilities': 'Weapon Special Abilities',
    'nav.specialAbilitiesDesc': 'C6 weapon SA, Soul Crystals, Gemstones & Craft',
    'nav.recipes': 'Recipes Crafter',
    'nav.quests': 'Quests',
    'nav.sets': 'Armor Sets C6 & Boss Jewelry',
    'nav.setsDesc': 'Armor sets, Boss Jewelry, attributes, special bonuses, enchanting and comparator.',
    'nav.monsters': 'Monsters',
    'nav.items': 'Items',
    'nav.skills': 'Skills & Classes',
    'nav.mechanics': 'Mechanics',
    'nav.craft': 'Craft Atlas',
    'nav.workshop': 'Craft Workshop (Graph)',
    'nav.simulator': 'Character Simulator',
    'nav.farm': 'Smart Farm',
    'nav.map': 'Aden Map',
    'nav.companion': 'My Character & CP',
    'nav.clan': 'Clan & Comms',
    'hero.eyebrow': 'LINEAGE II INTERLUDE — KNOWLEDGE & COMMUNITY PLATFORM',
    'hero.title': 'KAOS WIKI',
    'hero.tagline': 'Less time searching. More time playing.',
    'hero.searchPlaceholder': 'Search items, sets, skills, quests, monsters, IDs or recipes…',
    'hero.ctaCrafter': 'Recipes Crafter',
    'hero.ctaWorkshop': 'Craft Workshop (Graph)',
    'hero.ctaSimulator': 'Character Simulator',
    'hero.ctaSets': 'Armor Sets C6 & Boss Jewelry',
    'portal.modulesEyebrow': 'EXPLORE PLATFORM',
    'portal.modulesTitle': 'Interlude C6 Database, Encyclopedia & Tools',
    'portal.editorialEyebrow': 'UPDATES & ANNOUNCEMENTS',
    'portal.editorialTitle': 'Patch Notes & News',
    'portal.sponsoredEyebrow': 'INTERLUDE SERVERS',
    'portal.sponsoredTitle': 'Sponsored Servers',
    'portal.sponsoredBadge': 'Sponsored',
    'portal.sponsoredDisclaimer': 'Clearly labeled commercial placement. Sponsorship does not imply editorial or technical endorsement.',
    'auth.visitor': 'Visitor',
    'auth.login': 'Sign in',
    'auth.logout': 'Sign out',
    'auth.googleLeader': 'Google (Clan Leader)',
    'auth.discordPlayer': 'Discord (CP / Player)',
    'auth.privateLocked': 'Private workspace is available only after authorized sign-in.',
    'workshop.title': 'Craft Workshop & Interactive Dependency Graph',
    'workshop.subtitle': 'Multi-recipe planner, visual dependency graph, warehouse stock, craft fees, and C6 profitability.',
    'workshop.unknownPrice': 'Unknown price (never treated as 0)',
    'simulator.title': 'Character Simulator & Equipment Planner (C6)',
    'simulator.subtitle': 'Deterministic simulation built exclusively on verified Interlude C6 formulas.',
    'servers.title': 'Interlude Servers & Sponsored Campaigns',
    'servers.subtitle': 'Admin-registered servers and transparently labeled commercial sponsorships.',
    'clan.title': 'Clan Manager & Communication Center',
    'clan.commsExclusive': 'Official clan communications are exclusively controlled by the Clan Leader.',
    'footer.note': 'KAOS WIKI · Independent Lineage II Interlude C6 knowledge and community platform.',
    'common.open': 'Open',
    'common.clear': 'Clear',
    'common.search': 'Search',
    'common.save': 'Save',
    'common.backPortal': 'Back to Portal',
    'notFound.title': 'Record not found',
  },
  'ru-RU': {
    'nav.portal': 'Портал',
    'nav.database': 'База знаний',
    'nav.knowledge': 'Гайды',
    'nav.tools': 'Инструменты',
    'nav.world': 'Мир',
    'nav.servers': 'Серверы',
    'nav.myArea': 'Мой кабинет',
    'nav.admin': 'Админ',
    'nav.search': 'Поиск',
    'nav.encyclopedia': 'Предметы и Монстры — Энциклопедия C6',
    'nav.encyclopediaDesc': 'Снаряжение, материалы, обмены, Рейд-боссы, Эпик-боссы и NPC.',
    'nav.specialAbilities': 'Weapon Special Abilities',
    'nav.specialAbilitiesDesc': 'СА оружия C6, Soul Crystals, Gemstones и крафт',
    'nav.recipes': 'Трекер рецептов',
    'nav.quests': 'Квесты',
    'nav.sets': 'Armor Sets C6 & Boss Jewelry',
    'nav.setsDesc': 'Сеты брони, эпическая бижутерия боссов, характеристики, бонусы, заточка и сравнение.',
    'nav.monsters': 'Монстры',
    'nav.items': 'Предметы',
    'nav.skills': 'Скиллы и Классы',
    'nav.mechanics': 'Механики',
    'nav.craft': 'Калькулятор крафта',
    'nav.workshop': 'Мастерская крафта (Граф)',
    'nav.simulator': 'Симулятор персонажа',
    'nav.farm': 'Умный фарм',
    'nav.map': 'Карта Адена',
    'nav.companion': 'Персонаж и КП',
    'nav.clan': 'Клан и Связь',
    'hero.eyebrow': 'LINEAGE II INTERLUDE — ПЛАТФОРМА ЗНАНИЙ И СООБЩЕСТВА',
    'hero.title': 'KAOS WIKI',
    'hero.tagline': 'Меньше времени на поиск. Больше времени в игре.',
    'hero.searchPlaceholder': 'Поиск предметов, сетов, скиллов, квестов, монстров, ID или рецептов…',
    'hero.ctaCrafter': 'Трекер рецептов',
    'hero.ctaWorkshop': 'Мастерская крафта (Граф)',
    'hero.ctaSimulator': 'Симулятор персонажа',
    'hero.ctaSets': 'Armor Sets C6 & Boss Jewelry',
    'portal.modulesEyebrow': 'РАЗДЕЛЫ ПЛАТФОРМЫ',
    'portal.modulesTitle': 'База данных, энциклопедия и инструменты Interlude C6',
    'portal.editorialEyebrow': 'ОБНОВЛЕНИЯ И ОБЪЯВЛЕНИЯ',
    'portal.editorialTitle': 'Патчноуты и новости',
    'portal.sponsoredEyebrow': 'СЕРВЕРЫ INTERLUDE',
    'portal.sponsoredTitle': 'Спонсируемые серверы',
    'portal.sponsoredBadge': 'Спонсор',
    'portal.sponsoredDisclaimer': 'Рекламное размещение. Спонсорство не является редакционной проверкой сервера.',
    'auth.visitor': 'Гость',
    'auth.login': 'Войти',
    'auth.logout': 'Выйти',
    'auth.googleLeader': 'Google (Клан Лидер)',
    'auth.discordPlayer': 'Discord (КП / Игрок)',
    'auth.privateLocked': 'Личный кабинет доступен только после авторизации.',
    'workshop.title': 'Мастерская крафта и интерактивный граф',
    'workshop.subtitle': 'Мультирецепты, граф зависимостей, склад ресурсов, комиссии и расчёт выгоды C6.',
    'workshop.unknownPrice': 'Цена неизвестна (не считается равной 0)',
    'simulator.title': 'Симулятор персонажа и планировщик экипировки (C6)',
    'simulator.subtitle': 'Детерминированный расчёт исключительно по проверенным формулам Interlude C6.',
    'servers.title': 'Серверы Interlude и спонсорские кампании',
    'servers.subtitle': 'Зарегистрированные серверы и прозрачно отмеченные рекламные размещения.',
    'clan.title': 'Управление кланом и центр связи',
    'clan.commsExclusive': 'Официальные объявления клана доступны исключительно Клан Лидеру.',
    'footer.note': 'KAOS WIKI · Независимая платформа знаний и сообщества Lineage II Interlude C6.',
    'common.open': 'Открыть',
    'common.clear': 'Очистить',
    'common.search': 'Поиск',
    'common.save': 'Сохранить',
    'common.backPortal': 'На портал',
    'notFound.title': 'Запись не найдена',
  },
  'es-ES': {
    'nav.portal': 'Portal',
    'nav.database': 'Base de Datos',
    'nav.knowledge': 'Conocimiento',
    'nav.tools': 'Herramientas',
    'nav.world': 'Mundo',
    'nav.servers': 'Servidores',
    'nav.myArea': 'Mi Área',
    'nav.admin': 'Admin',
    'nav.search': 'Buscar',
    'nav.encyclopedia': 'Objetos y Monstruos — Enciclopedia C6',
    'nav.encyclopediaDesc': 'Equipamiento, materiales, intercambios, Raid Bosses, Grand Bosses y NPCs.',
    'nav.specialAbilities': 'Weapon Special Abilities',
    'nav.specialAbilitiesDesc': 'SA de armas C6, Soul Crystals, Gemstones y Craft',
    'nav.recipes': 'Recipes Crafter',
    'nav.quests': 'Quests',
    'nav.sets': 'Armor Sets C6 & Boss Jewelry',
    'nav.setsDesc': 'Conjuntos de armaduras, joyas de Boss, atributos, bonos especiales, encantamiento y comparador.',
    'nav.monsters': 'Monstruos',
    'nav.items': 'Objetos',
    'nav.skills': 'Skills y Clases',
    'nav.mechanics': 'Mecánicas',
    'nav.craft': 'Craft Atlas',
    'nav.workshop': 'Craft Workshop (Grafo)',
    'nav.simulator': 'Simulador de Personaje',
    'nav.farm': 'Smart Farm',
    'nav.map': 'Mapa de Aden',
    'nav.companion': 'Mi Personaje y CP',
    'nav.clan': 'Clan y Comunicación',
    'hero.eyebrow': 'LINEAGE II INTERLUDE — PLATAFORMA DE CONOCIMIENTO Y COMUNIDAD',
    'hero.title': 'KAOS WIKI',
    'hero.tagline': 'Menos tiempo buscando. Más tiempo jugando.',
    'hero.searchPlaceholder': 'Buscar objetos, sets, skills, quests, monstruos, IDs o recetas…',
    'hero.ctaCrafter': 'Recipes Crafter',
    'hero.ctaWorkshop': 'Craft Workshop (Grafo)',
    'hero.ctaSimulator': 'Simulador de Personaje',
    'hero.ctaSets': 'Armor Sets C6 & Boss Jewelry',
    'portal.modulesEyebrow': 'EXPLORAR PLATAFORMA',
    'portal.modulesTitle': 'Base de Datos, Enciclopedia y Herramientas Interlude C6',
    'portal.editorialEyebrow': 'ACTUALIZACIONES Y ANUNCIOS',
    'portal.editorialTitle': 'Notas de Parche y Novedades',
    'portal.sponsoredEyebrow': 'SERVIDORES INTERLUDE',
    'portal.sponsoredTitle': 'Servidores Patrocinados',
    'portal.sponsoredBadge': 'Patrocinado',
    'portal.sponsoredDisclaimer': 'Espacio comercial identificado con claridad. El patrocinio no implica validación técnica del servidor.',
    'auth.visitor': 'Visitante',
    'auth.login': 'Entrar',
    'auth.logout': 'Salir',
    'auth.googleLeader': 'Google (Líder de Clan)',
    'auth.discordPlayer': 'Discord (CP / Jugador)',
    'auth.privateLocked': 'El área privada solo está disponible tras iniciar sesión autorizada.',
    'workshop.title': 'Craft Workshop y Grafo Interactivo',
    'workshop.subtitle': 'Planificador multirrecetas, grafo visual de dependencias, almacén, tasas y rentabilidad C6.',
    'workshop.unknownPrice': 'Precio desconocido (nunca tratado como 0)',
    'simulator.title': 'Simulador de Personaje y Planificador de Equipo (C6)',
    'simulator.subtitle': 'Simulación determinista basada exclusivamente en fórmulas verificadas de Interlude C6.',
    'servers.title': 'Servidores Interlude y Campañas Patrocinadas',
    'servers.subtitle': 'Servidores registrados por administración y patrocinios identificados con transparencia.',
    'clan.title': 'Gestor de Clan y Centro de Comunicación',
    'clan.commsExclusive': 'La comunicación oficial del clan es exclusiva del Líder de Clan.',
    'footer.note': 'KAOS WIKI · Plataforma independiente de conocimiento y comunidad para Lineage II Interlude C6.',
    'common.open': 'Abrir',
    'common.clear': 'Limpiar',
    'common.search': 'Buscar',
    'common.save': 'Guardar',
    'common.backPortal': 'Volver al Portal',
    'notFound.title': 'Registro no encontrado',
  },
}

export type TranslationOverrides = Partial<Record<LocaleCode, Record<string, string>>>

export function loadTranslationOverrides(): TranslationOverrides {
  try {
    const raw = window.localStorage.getItem(I18N_OVERRIDES_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as TranslationOverrides
  } catch {
    return {}
  }
}

export function saveTranslationOverrides(overrides: TranslationOverrides): void {
  try {
    window.localStorage.setItem(I18N_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides))
  } catch {
    // ignore
  }
}

export function detectInitialLocale(): LocaleCode {
  const saved = readKaosString(KAOS_STORAGE_KEYS.language, LEGACY_STORAGE_KEYS.language, '') as LocaleCode
  if (saved && SUPPORTED_LOCALES.some((l) => l.code === saved)) return saved
  return 'pt-BR'
}

export function saveLocalePreference(locale: LocaleCode): void {
  writeKaosString(KAOS_STORAGE_KEYS.language, locale, LEGACY_STORAGE_KEYS.language)
}

export function translateKey(
  locale: LocaleCode,
  key: string,
  overrides: TranslationOverrides = {},
  fallbackLocale: LocaleCode = 'pt-BR',
): string {
  const custom = overrides[locale]?.[key]
  if (custom) return custom
  return UI_MESSAGES[locale]?.[key] ?? UI_MESSAGES[fallbackLocale]?.[key] ?? key
}

export function formatLocaleNumber(locale: LocaleCode, value: number): string {
  return new Intl.NumberFormat(locale).format(value)
}

export function formatLocaleDate(locale: LocaleCode, iso: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function getTranslationCoverageReport(overrides: TranslationOverrides = {}) {
  const baseKeys = Object.keys(UI_MESSAGES['pt-BR'])
  return SUPPORTED_LOCALES.map((meta) => {
    const translated = baseKeys.filter((k) => Boolean(overrides[meta.code]?.[k] || UI_MESSAGES[meta.code]?.[k])).length
    const missingKeys = baseKeys.filter((k) => !(overrides[meta.code]?.[k] || UI_MESSAGES[meta.code]?.[k]))
    return {
      locale: meta.code,
      label: `${meta.flag} ${meta.label}`,
      uiKeysTotal: baseKeys.length,
      uiKeysTranslated: translated,
      uiCoveragePct: Math.round((translated / baseKeys.length) * 100),
      missingKeys,
      entityDescriptionsStatus: meta.code === 'pt-BR' || meta.code === 'en-US' ? 'parcial (nomes canônicos preservados)' : 'glossário ativo + tradução editorial pendente',
    }
  })
}
