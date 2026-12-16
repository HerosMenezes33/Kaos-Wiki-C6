import type { LocaleCode } from './i18n'

/**
 * KAOS Unified Item Standard (Section 09) — Human-Readable Localized Item Classification
 * Eliminates raw technical L2 database codes (BIGSWORD, BIGBLUNT, DUALFIST, POLE, FULLARMOR,
 * CHEST, LEGS, LHAND, RFINGER;LFINGER, REAR;LEAR, etc.) from all public UI surfaces while
 * preserving canonical codes internally for filtering/sorting.
 */

const WEAPON_LABELS: Record<LocaleCode, Record<string, string>> = {
  'pt-BR': {
    SWORD: 'Espada de uma mão',
    BIGSWORD: 'Espada de duas mãos',
    BLUNT: 'Maça / Machado',
    BIGBLUNT: 'Cajado / Martelo 2M',
    DAGGER: 'Adaga',
    BOW: 'Arco',
    POLE: 'Lança (Polearm)',
    DUAL: 'Espadas Duplas',
    DUALFIST: 'Garras / Punhos',
    FIST: 'Punhos',
    ETC: 'Tomo / Varinha',
    ROD: 'Vara de Pesca',
    NONE: 'Arma Especial',
  },
  'en-US': {
    SWORD: 'One-Handed Sword',
    BIGSWORD: 'Two-Handed Sword',
    BLUNT: 'One-Handed Blunt',
    BIGBLUNT: 'Two-Handed Blunt / Staff',
    DAGGER: 'Dagger',
    BOW: 'Bow',
    POLE: 'Polearm',
    DUAL: 'Dual Swords',
    DUALFIST: 'Fist / Claws',
    FIST: 'Fist',
    ETC: 'Tome / Wand',
    ROD: 'Fishing Rod',
    NONE: 'Special Weapon',
  },
  'ru-RU': {
    SWORD: 'Одноручный меч',
    BIGSWORD: 'Двуручный меч',
    BLUNT: 'Одноручная дубина',
    BIGBLUNT: 'Двуручная дубина / Посох',
    DAGGER: 'Кинжал',
    BOW: 'Лук',
    POLE: 'Пика (Алебарда)',
    DUAL: 'Парные мечи',
    DUALFIST: 'Кастеты',
    FIST: 'Кастеты',
    ETC: 'Гримуар / Жезл',
    ROD: 'Удочка',
    NONE: 'Особое оружие',
  },
  'es-ES': {
    SWORD: 'Espada de una mano',
    BIGSWORD: 'Espada de dos manos',
    BLUNT: 'Maza / Hacha 1M',
    BIGBLUNT: 'Bastón / Martillo 2M',
    DAGGER: 'Daga',
    BOW: 'Arco',
    POLE: 'Lanza (Polearm)',
    DUAL: 'Espadas Dobles',
    DUALFIST: 'Garras / Puños',
    FIST: 'Puños',
    ETC: 'Tomo / Varita',
    ROD: 'Caña de Pescar',
    NONE: 'Arma Especial',
  },
}

const ARMOR_TYPE_LABELS: Record<LocaleCode, Record<string, string>> = {
  'pt-BR': {
    HEAVY: 'Armadura Pesada',
    LIGHT: 'Armadura Leve',
    MAGIC: 'Robe (Mágica)',
    SIGIL: 'Sigil',
    PET: 'Equipamento de Pet',
    NONE: 'Acessório',
  },
  'en-US': {
    HEAVY: 'Heavy Armor',
    LIGHT: 'Light Armor',
    MAGIC: 'Robe Armor',
    SIGIL: 'Sigil',
    PET: 'Pet Equipment',
    NONE: 'Accessory',
  },
  'ru-RU': {
    HEAVY: 'Тяжёлая броня',
    LIGHT: 'Лёгкая броня',
    MAGIC: 'Магическая броня',
    SIGIL: 'Символ',
    PET: 'Снаряжение питомца',
    NONE: 'Аксессуар',
  },
  'es-ES': {
    HEAVY: 'Armadura Pesada',
    LIGHT: 'Armadura Ligera',
    MAGIC: 'Robe (Mágica)',
    SIGIL: 'Sigil',
    PET: 'Equipo de Mascota',
    NONE: 'Accesorio',
  },
}

const SLOT_LABELS: Record<LocaleCode, Record<string, string>> = {
  'pt-BR': {
    FULLARMOR: 'Peito + Pernas (Corpo Inteiro)',
    CHEST: 'Peitoral',
    LEGS: 'Pernas',
    HEAD: 'Elmo / Cabeça',
    GLOVES: 'Luvas',
    FEET: 'Botas',
    LHAND: 'Escudo',
    SHIELD: 'Escudo',
    NECK: 'Colar',
    'REAR;LEAR': 'Brinco',
    EARRING: 'Brinco',
    'RFINGER;LFINGER': 'Anel',
    RING: 'Anel',
    HAIR: 'Acessório de Cabeça',
    FACE: 'Acessório Facial',
    HAIRALL: 'Acessório de Cabeça',
    UNDERWEAR: 'Túnica Interna',
    BABYPET: 'Equipamento de Pet',
    WOLF: 'Equipamento de Lobo',
    HATCHLING: 'Equipamento de Hatchling',
    STRIDER: 'Equipamento de Strider',
  },
  'en-US': {
    FULLARMOR: 'Full-Body Armor',
    CHEST: 'Chest',
    LEGS: 'Legs',
    HEAD: 'Helmet',
    GLOVES: 'Gloves',
    FEET: 'Boots',
    LHAND: 'Shield',
    SHIELD: 'Shield',
    NECK: 'Necklace',
    'REAR;LEAR': 'Earring',
    EARRING: 'Earring',
    'RFINGER;LFINGER': 'Ring',
    RING: 'Ring',
    HAIR: 'Head Accessory',
    FACE: 'Face Accessory',
    HAIRALL: 'Head Accessory',
    UNDERWEAR: 'Underwear',
    BABYPET: 'Pet Equipment',
    WOLF: 'Wolf Equipment',
    HATCHLING: 'Hatchling Equipment',
    STRIDER: 'Strider Equipment',
  },
  'ru-RU': {
    FULLARMOR: 'Цельная броня',
    CHEST: 'Нагрудник',
    LEGS: 'Поножи',
    HEAD: 'Шлем',
    GLOVES: 'Перчатки',
    FEET: 'Сапоги',
    LHAND: 'Щит',
    SHIELD: 'Щит',
    NECK: 'Ожерелье',
    'REAR;LEAR': 'Серьга',
    EARRING: 'Серьга',
    'RFINGER;LFINGER': 'Кольцо',
    RING: 'Кольцо',
    HAIR: 'Украшение',
    FACE: 'Маска / Лицо',
    HAIRALL: 'Украшение',
    UNDERWEAR: 'Нижнее бельё',
    BABYPET: 'Снаряжение питомца',
    WOLF: 'Снаряжение волка',
    HATCHLING: 'Снаряжение дракончика',
    STRIDER: 'Снаряжение страйдера',
  },
  'es-ES': {
    FULLARMOR: 'Cuerpo Completo',
    CHEST: 'Peto',
    LEGS: 'Piernas',
    HEAD: 'Yelmo',
    GLOVES: 'Guantes',
    FEET: 'Botas',
    LHAND: 'Escudo',
    SHIELD: 'Escudo',
    NECK: 'Collar',
    'REAR;LEAR': 'Pendiente',
    EARRING: 'Pendiente',
    'RFINGER;LFINGER': 'Anillo',
    RING: 'Anillo',
    HAIR: 'Accesorio de Cabeza',
    FACE: 'Accesorio Facial',
    HAIRALL: 'Accesorio de Cabeza',
    UNDERWEAR: 'Ropa Interior',
    BABYPET: 'Equipo de Mascota',
    WOLF: 'Equipo de Lobo',
    HATCHLING: 'Equipo de Hatchling',
    STRIDER: 'Equipo de Strider',
  },
}

const SPECIAL_TAGS: Record<
  LocaleCode,
  {
    heroSuffix: string
    shadow: string
    interlude: string
    sealed: string
    alternative: string
    bossJewel: string
  }
> = {
  'pt-BR': {
    heroSuffix: 'de Herói',
    shadow: 'Shadow',
    interlude: 'Interlude C6',
    sealed: 'Selado (Unseal Mammon)',
    alternative: 'Variante Alternativa',
    bossJewel: 'Joia de Boss',
  },
  'en-US': {
    heroSuffix: '(Hero)',
    shadow: 'Shadow',
    interlude: 'Interlude C6',
    sealed: 'Sealed (Mammon Unseal)',
    alternative: 'Alternative Variant',
    bossJewel: 'Boss Jewelry',
  },
  'ru-RU': {
    heroSuffix: '(Герой)',
    shadow: 'Теневой (Shadow)',
    interlude: 'Interlude C6',
    sealed: 'Запечатано (Mammon)',
    alternative: 'Альтернативный',
    bossJewel: 'Эпическая бижутерия',
  },
  'es-ES': {
    heroSuffix: 'de Héroe',
    shadow: 'Shadow',
    interlude: 'Interlude C6',
    sealed: 'Sellado (Unseal Mammon)',
    alternative: 'Variante Alternativa',
    bossJewel: 'Joya de Boss',
  },
}

export interface EquipmentLabelInput {
  weaponType?: string | null
  armorType?: string | null
  bodypart?: string | null
  slot?: string | null
  isHero?: boolean
  isShadow?: boolean
  isInterludeExclusive?: boolean
  isSealed?: boolean
  isAlternative?: boolean
  isBossJewel?: boolean
  hasUnsealedCounterpart?: boolean
}

export function formatWeaponTypeLabel(weaponType?: string | null, locale: LocaleCode = 'pt-BR'): string {
  const code = String(weaponType || '').trim().toUpperCase()
  const dict = WEAPON_LABELS[locale] ?? WEAPON_LABELS['pt-BR']
  return dict[code] ?? dict.NONE
}

export function formatSlotLabel(bodypart?: string | null, locale: LocaleCode = 'pt-BR'): string {
  const code = String(bodypart || '').trim().toUpperCase()
  const dict = SLOT_LABELS[locale] ?? SLOT_LABELS['pt-BR']
  return dict[code] ?? ''
}

export function formatArmorTypeLabel(armorType?: string | null, locale: LocaleCode = 'pt-BR'): string {
  const code = String(armorType || '').trim().toUpperCase()
  const dict = ARMOR_TYPE_LABELS[locale] ?? ARMOR_TYPE_LABELS['pt-BR']
  return dict[code] ?? ''
}

/**
 * Produces the clean, human-readable secondary line below the equipment name
 * (e.g. "Arco", "Espada de duas mãos", "Arco de Herói", "Peitoral · Armadura Pesada · Selado", "Arco · Shadow").
 */
export function formatEquipmentSubtitle(input: EquipmentLabelInput, locale: LocaleCode = 'pt-BR'): string {
  const tags = SPECIAL_TAGS[locale] ?? SPECIAL_TAGS['pt-BR']
  const parts: string[] = []

  if (input.weaponType) {
    let base = formatWeaponTypeLabel(input.weaponType, locale)
    if (input.isHero) base = `${base} ${tags.heroSuffix}`
    parts.push(base)
  } else {
    const slotLabel = formatSlotLabel(input.slot || input.bodypart, locale)
    const armorLabel =
      input.armorType && !['NONE', ''].includes(String(input.armorType).toUpperCase())
        ? formatArmorTypeLabel(input.armorType, locale)
        : ''
    if (input.isBossJewel) {
      parts.push(slotLabel ? `${slotLabel} · ${tags.bossJewel}` : tags.bossJewel)
    } else if (slotLabel && armorLabel && !slotLabel.toLowerCase().includes(armorLabel.toLowerCase())) {
      parts.push(`${slotLabel} · ${armorLabel}`)
    } else if (slotLabel) {
      parts.push(slotLabel)
    } else if (armorLabel) {
      parts.push(armorLabel)
    }
    if (input.isHero && !input.weaponType) {
      parts.push(tags.heroSuffix.replace(/[()]/g, ''))
    }
  }

  if (input.isShadow) parts.push(tags.shadow)
  if (input.isInterludeExclusive) parts.push(tags.interlude)
  if (input.isSealed && input.hasUnsealedCounterpart) parts.push(tags.sealed)
  if (input.isAlternative) parts.push(tags.alternative)

  return parts.join(' · ')
}
