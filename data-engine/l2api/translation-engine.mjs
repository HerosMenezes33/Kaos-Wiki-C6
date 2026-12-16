/**
 * KAOS Translation Engine — Taxonomia estruturada em 4 idiomas (PT-BR, EN-US, RU-RU, ES-ES)
 * para atributos da database sem duplicar entidades por idioma, preservando IDs canônicos
 * e nomes oficiais em inglês pesquisáveis.
 */

export const TAXONOMY_TRANSLATIONS = {
  itemTypes: {
    weapon: { 'pt-BR': 'Arma', 'en-US': 'Weapon', 'ru-RU': 'Оружие', 'es-ES': 'Arma' },
    armor: { 'pt-BR': 'Armadura', 'en-US': 'Armor', 'ru-RU': 'Доспех', 'es-ES': 'Armadura' },
    etcitem: { 'pt-BR': 'Item Geral / Material', 'en-US': 'Etc Item / Material', 'ru-RU': 'Прочий предмет / Ресурс', 'es-ES': 'Objeto / Material' },
  },
  grades: {
    NG: { 'pt-BR': 'Sem Grade (NG)', 'en-US': 'No Grade', 'ru-RU': 'Без грейда (NG)', 'es-ES': 'Sin Grado (NG)' },
    D: { 'pt-BR': 'Grade D', 'en-US': 'D-Grade', 'ru-RU': 'Ранг D', 'es-ES': 'Grado D' },
    C: { 'pt-BR': 'Grade C', 'en-US': 'C-Grade', 'ru-RU': 'Ранг C', 'es-ES': 'Grado C' },
    B: { 'pt-BR': 'Grade B', 'en-US': 'B-Grade', 'ru-RU': 'Ранг B', 'es-ES': 'Grado B' },
    A: { 'pt-BR': 'Grade A', 'en-US': 'A-Grade', 'ru-RU': 'Ранг A', 'es-ES': 'Grado A' },
    S: { 'pt-BR': 'Grade S', 'en-US': 'S-Grade', 'ru-RU': 'Ранг S', 'es-ES': 'Grado S' },
  },
  armorTypes: {
    HEAVY: { 'pt-BR': 'Pesada (Heavy)', 'en-US': 'Heavy', 'ru-RU': 'Тяжёлая', 'es-ES': 'Pesada' },
    LIGHT: { 'pt-BR': 'Leve (Light)', 'en-US': 'Light', 'ru-RU': 'Лёгкая', 'es-ES': 'Ligera' },
    MAGIC: { 'pt-BR': 'Robe (Mágica)', 'en-US': 'Robe', 'ru-RU': 'Магическая (Robe)', 'es-ES': 'Túnica (Robe)' },
    SIGIL: { 'pt-BR': 'Sigil', 'en-US': 'Sigil', 'ru-RU': 'Символ', 'es-ES': 'Sigilo' },
  },
  npcTypes: {
    Monster: { 'pt-BR': 'Monstro', 'en-US': 'Monster', 'ru-RU': 'Монстр', 'es-ES': 'Monstruo' },
    RaidBoss: { 'pt-BR': 'Raid Boss', 'en-US': 'Raid Boss', 'ru-RU': 'Рейд-босс', 'es-ES': 'Jefe de Raid' },
    GrandBoss: { 'pt-BR': 'Epic / Grand Boss', 'en-US': 'Grand Boss', 'ru-RU': 'Эпический босс', 'es-ES': 'Jefe Épico' },
    Merchant: { 'pt-BR': 'Comerciante', 'en-US': 'Merchant', 'ru-RU': 'Торговец', 'es-ES': 'Mercader' },
    Trainer: { 'pt-BR': 'Mestre / Treinador', 'en-US': 'Trainer', 'ru-RU': 'Наставник', 'es-ES': 'Entrenador' },
    Folk: { 'pt-BR': 'NPC de Quest / Cidade', 'en-US': 'Town / Quest NPC', 'ru-RU': 'Житель / Квестовый NPC', 'es-ES': 'NPC de Ciudad / Misión' },
    Guard: { 'pt-BR': 'Guarda', 'en-US': 'Guard', 'ru-RU': 'Стражник', 'es-ES': 'Guardia' },
  },
  races: {
    HUMAN: { 'pt-BR': 'Humano', 'en-US': 'Human', 'ru-RU': 'Человек', 'es-ES': 'Humano' },
    ELF: { 'pt-BR': 'Elfo', 'en-US': 'Elf', 'ru-RU': 'Светлый эльф', 'es-ES': 'Elfo' },
    DARK_ELF: { 'pt-BR': 'Elfo Negro', 'en-US': 'Dark Elf', 'ru-RU': 'Тёмный эльф', 'es-ES': 'Elfo Oscuro' },
    ORC: { 'pt-BR': 'Orc', 'en-US': 'Orc', 'ru-RU': 'Орк', 'es-ES': 'Orco' },
    DWARF: { 'pt-BR': 'Anão', 'en-US': 'Dwarf', 'ru-RU': 'Гном', 'es-ES': 'Enano' },
  },
  dropKinds: {
    Drop: { 'pt-BR': 'Drop', 'en-US': 'Drop', 'ru-RU': 'Дроп', 'es-ES': 'Drop' },
    Spoil: { 'pt-BR': 'Spoil (Sweep)', 'en-US': 'Spoil', 'ru-RU': 'Спойл', 'es-ES': 'Spoil' },
  },
}

export function buildTranslationCoverageReport(norm) {
  const taxonomyKeysCount = Object.values(TAXONOMY_TRANSLATIONS).reduce(
    (acc, group) => acc + Object.keys(group).length,
    0,
  )
  return {
    generatedAt: new Date().toISOString(),
    locales: ['pt-BR', 'en-US', 'ru-RU', 'es-ES'],
    canonicalPolicy: 'Entidades armazenadas uma única vez com ID canônico e nome oficial EN pesquisável; taxonomia e UI traduzidas em 4 idiomas.',
    taxonomyGroups: Object.keys(TAXONOMY_TRANSLATIONS).length,
    taxonomyEntriesTranslated4Locales: taxonomyKeysCount,
    pendingEditorialLongTextTranslations: {
      questDescriptionsRuEs: norm.quests.length,
      skillDescriptionsPtRuEs: norm.uniqueSkills.length,
      note: 'Descrições técnicas longas da fonte aCis estão em EN-US; tradução editorial revisada para PT-BR/RU-RU/ES-ES permanece gerenciada no Translation Center (/admin).',
    },
    taxonomy: TAXONOMY_TRANSLATIONS,
  }
}
