import type { ShortLang } from './heroAndPortalI18n'

export type EntityThemePreset =
  | 'forge'
  | 'arsenal'
  | 'heraldic'
  | 'crystal'
  | 'legendary'
  | 'workshop'
  | 'scroll'
  | 'alchemy'
  | 'soul-red'
  | 'soul-green'
  | 'soul-blue'
  | 'sanctuary'
  | 'wilds'
  | 'boss-dark'
  | 'epic-grand'

export interface ResolvedEntityTheme {
  preset: EntityThemePreset
  className: string
  bgImage: string
  accentHex: string
  label: Record<ShortLang, string>
}

export interface GradeAccentSpec {
  grade: string
  hex: string
  glowRgba: string
  expertiseLevel: number
}

const GRADE_ACCENTS: Record<string, GradeAccentSpec> = {
  S: { grade: 'S', hex: '#e5b864', glowRgba: 'rgba(229, 184, 100, 0.28)', expertiseLevel: 76 },
  A: { grade: 'A', hex: '#c8d4e3', glowRgba: 'rgba(200, 212, 227, 0.26)', expertiseLevel: 61 },
  B: { grade: 'B', hex: '#e078a8', glowRgba: 'rgba(224, 120, 168, 0.26)', expertiseLevel: 52 },
  C: { grade: 'C', hex: '#59c98a', glowRgba: 'rgba(89, 201, 138, 0.26)', expertiseLevel: 40 },
  D: { grade: 'D', hex: '#63a8ee', glowRgba: 'rgba(99, 168, 238, 0.26)', expertiseLevel: 20 },
  NG: { grade: 'NG', hex: '#94a3b8', glowRgba: 'rgba(148, 163, 184, 0.22)', expertiseLevel: 1 },
}

export function resolveGradeAccent(grade?: string | null): GradeAccentSpec {
  const g = String(grade || 'NG').toUpperCase()
  return GRADE_ACCENTS[g === 'NONE' ? 'NG' : g] ?? GRADE_ACCENTS.NG
}

export function resolveItemEntityTheme(item: {
  id: number
  name: string
  type: string
  grade?: string | null
  bodypart?: string | null
  weapon_type?: string | null
  armor_type?: string | null
  etc_item_type?: string | null
}): ResolvedEntityTheme {
  const lowName = (item.name || '').toLowerCase()
  const lowEtc = (item.etc_item_type || '').toLowerCase()
  const lowBody = (item.bodypart || '').toLowerCase()

  if (lowName.includes('red soul crystal')) {
    return {
      preset: 'soul-red',
      className: 'is-theme-soul-red',
      bgImage: '/assets/hero-banners/hero-special-abilities.webp',
      accentHex: '#e66363',
      label: { pt: 'Soul Crystal Vermelho', en: 'Red Soul Crystal', ru: 'Красный Soul Crystal', es: 'Soul Crystal Rojo' },
    }
  }
  if (lowName.includes('green soul crystal')) {
    return {
      preset: 'soul-green',
      className: 'is-theme-soul-green',
      bgImage: '/assets/hero-banners/hero-special-abilities.webp',
      accentHex: '#52c788',
      label: { pt: 'Soul Crystal Verde', en: 'Green Soul Crystal', ru: 'Зелёный Soul Crystal', es: 'Soul Crystal Verde' },
    }
  }
  if (lowName.includes('blue soul crystal')) {
    return {
      preset: 'soul-blue',
      className: 'is-theme-soul-blue',
      bgImage: '/assets/hero-banners/hero-special-abilities.webp',
      accentHex: '#5ba4f5',
      label: { pt: 'Soul Crystal Azul', en: 'Blue Soul Crystal', ru: 'Синий Soul Crystal', es: 'Soul Crystal Azul' },
    }
  }

  // Boss Jewelry (epic C6 IDs)
  if ([6656, 6657, 6658, 6659, 6660, 6661, 6662, 8191].includes(item.id)) {
    return {
      preset: 'legendary',
      className: 'is-theme-legendary',
      bgImage: '/assets/hero-banners/hero-sets.webp',
      accentHex: '#f0c46c',
      label: { pt: 'Joia Épica (Boss Jewelry)', en: 'Boss Jewelry', ru: 'Эпик бижутерия', es: 'Joya Épica' },
    }
  }

  if (item.type === 'weapon') {
    if ((item.weapon_type || '').toUpperCase() === 'NONE' && lowBody === 'lhand') {
      return {
        preset: 'heraldic',
        className: 'is-theme-heraldic',
        bgImage: '/assets/hero-banners/hero-sets.webp',
        accentHex: '#d4a85a',
        label: { pt: 'Escudo & Heráldica', en: 'Shield & Heraldry', ru: 'Щит и геральдика', es: 'Escudo y Heráldica' },
      }
    }
    return {
      preset: 'forge',
      className: 'is-theme-forge',
      bgImage: '/assets/hero-banners/hero-special-abilities.webp',
      accentHex: '#e5b864',
      label: { pt: 'Forja de Armas C6', en: 'C6 Weapon Forge', ru: 'Кузница оружия C6', es: 'Forja de Armas C6' },
    }
  }

  if (item.type === 'armor') {
    if (/(neck|ear|finger)/.test(lowBody)) {
      return {
        preset: 'crystal',
        className: 'is-theme-crystal',
        bgImage: '/assets/hero-banners/hero-luxury.webp',
        accentHex: '#7cc4fa',
        label: { pt: 'Joalheria & Acessório', en: 'Jewelry & Accessory', ru: 'Бижутерия', es: 'Joyería y Accesorio' },
      }
    }
    if (lowBody === 'lhand') {
      return {
        preset: 'heraldic',
        className: 'is-theme-heraldic',
        bgImage: '/assets/hero-banners/hero-sets.webp',
        accentHex: '#d4a85a',
        label: { pt: 'Escudo & Proteção', en: 'Shield & Defense', ru: 'Щит и защита', es: 'Escudo y Protección' },
      }
    }
    return {
      preset: 'arsenal',
      className: 'is-theme-arsenal',
      bgImage: '/assets/hero-banners/hero-sets.webp',
      accentHex: '#d4a85a',
      label: { pt: 'Arsenal de Armaduras', en: 'Armor Arsenal', ru: 'Арсенал брони', es: 'Arsenal de Armaduras' },
    }
  }

  if (lowEtc === 'recipe' || lowName.startsWith('recipe:')) {
    return {
      preset: 'scroll',
      className: 'is-theme-scroll',
      bgImage: '/assets/hero-banners/hero-workshop.webp',
      accentHex: '#d8b064',
      label: { pt: 'Pergaminho de Recipe', en: 'Craft Recipe Scroll', ru: 'Рецепт крафта', es: 'Pergamino de Recipe' },
    }
  }

  if (lowEtc === 'material' || lowEtc === 'pet_collar') {
    return {
      preset: 'workshop',
      className: 'is-theme-workshop',
      bgImage: '/assets/hero-banners/hero-workshop.webp',
      accentHex: '#c89b5a',
      label: { pt: 'Oficina & Materiais', en: 'Workshop & Materials', ru: 'Материалы крафта', es: 'Taller y Materiales' },
    }
  }

  return {
    preset: 'alchemy',
    className: 'is-theme-alchemy',
    bgImage: '/assets/hero-banners/hero-encyclopedia.webp',
    accentHex: '#67c8a4',
    label: { pt: 'Alquimia & Suprimentos', en: 'Alchemy & Supplies', ru: 'Алхимия и расходники', es: 'Alquimia y Suministros' },
  }
}

export function resolveNpcEntityTheme(npc: {
  npc_type?: string | null
  is_raid_boss?: number | boolean
  is_monster?: number | boolean
}): ResolvedEntityTheme {
  if (npc.npc_type === 'GrandBoss') {
    return {
      preset: 'epic-grand',
      className: 'is-theme-epic-grand',
      bgImage: '/assets/hero-banners/hero-encyclopedia.webp',
      accentHex: '#ef6464',
      label: { pt: 'Grand Boss Épico C6', en: 'Epic Grand Boss C6', ru: 'Эпический Гранд Босс', es: 'Grand Boss Épico C6' },
    }
  }
  if (npc.is_raid_boss) {
    return {
      preset: 'boss-dark',
      className: 'is-theme-boss-dark',
      bgImage: '/assets/hero-banners/hero-encyclopedia.webp',
      accentHex: '#e5a953',
      label: { pt: 'Raid Boss Interlude C6', en: 'Interlude C6 Raid Boss', ru: 'Рейд Босс Interlude C6', es: 'Raid Boss Interlude C6' },
    }
  }
  if (npc.is_monster) {
    return {
      preset: 'wilds',
      className: 'is-theme-wilds',
      bgImage: '/assets/hero-banners/hero-farm.webp',
      accentHex: '#63c78d',
      label: { pt: 'Bestiário de Aden', en: 'Aden Bestiary', ru: 'Бестиарий Адена', es: 'Bestiario de Aden' },
    }
  }
  return {
    preset: 'sanctuary',
    className: 'is-theme-sanctuary',
    bgImage: '/assets/hero-banners/hero-luxury.webp',
    accentHex: '#7fb4eb',
    label: { pt: 'NPC & Serviços', en: 'NPC & Services', ru: 'NPC и сервисы', es: 'NPC y Servicios' },
  }
}

/** Human-readable slot translation (preserves raw internal code separately) */
const SLOT_MAP: Record<string, Record<ShortLang, string>> = {
  lrhand: { pt: 'Arma de Duas Mãos', en: 'Two-Handed Weapon', ru: 'Двуручное оружие', es: 'Arma a Dos Manos' },
  rhand: { pt: 'Mão Principal (1 Mão)', en: 'Main Hand (1H)', ru: 'Правая рука (1H)', es: 'Mano Principal (1M)' },
  lhand: { pt: 'Mão Secundária / Escudo', en: 'Off-Hand / Shield', ru: 'Левая рука / Щит', es: 'Mano Secundaria / Escudo' },
  chest: { pt: 'Peitoral (Armadura)', en: 'Chest (Upper Armor)', ru: 'Верх брони', es: 'Peto (Armadura)' },
  fullarmor: { pt: 'Corpo Inteiro (Fullbody)', en: 'Full Body Armor', ru: 'Полный доспех', es: 'Cuerpo Completo' },
  legs: { pt: 'Calças (Lower)', en: 'Legs (Lower Armor)', ru: 'Низ брони', es: 'Pantalones' },
  head: { pt: 'Elmo (Cabeça)', en: 'Helmet (Head)', ru: 'Шлем', es: 'Yelmo (Cabeza)' },
  gloves: { pt: 'Luvas', en: 'Gloves', ru: 'Перчатки', es: 'Guantes' },
  feet: { pt: 'Botas', en: 'Boots', ru: 'Сапоги', es: 'Botas' },
  neck: { pt: 'Colar', en: 'Necklace', ru: 'Ожерелье', es: 'Collar' },
  'rear,lear': { pt: 'Brinco', en: 'Earring', ru: 'Серьга', es: 'Pendiente' },
  'rfinger,lfinger': { pt: 'Anel', en: 'Ring', ru: 'Кольцо', es: 'Anillo' },
  hair: { pt: 'Acessório Facial', en: 'Hair Accessory', ru: 'Украшение', es: 'Accesorio Facial' },
  dhair: { pt: 'Acessório Duplo', en: 'Dual Hair Accessory', ru: 'Украшение (2 слота)', es: 'Accesorio Doble' },
  face: { pt: 'Máscara / Rosto', en: 'Face Accessory', ru: 'Маска', es: 'Accesorio Facial' },
  underwear: { pt: 'Roupa Íntima / Camisa', en: 'Underwear / Shirt', ru: 'Рубашка', es: 'Camisa' },
}

export function formatSlotLabel(rawSlot: string | null | undefined, lang: ShortLang): string {
  if (!rawSlot) return '—'
  const key = rawSlot.toLowerCase().trim()
  return SLOT_MAP[key]?.[lang] ?? rawSlot
}

const MATERIAL_MAP: Record<string, Record<ShortLang, string>> = {
  adamantaite: { pt: 'Adamantite', en: 'Adamantite', ru: 'Адамантит', es: 'Adamantita' },
  oriharukon: { pt: 'Oriharukon', en: 'Oriharukon', ru: 'Орихарукон', es: 'Oriharukon' },
  mithril: { pt: 'Mithril', en: 'Mithril', ru: 'Мифрил', es: 'Mithril' },
  steel: { pt: 'Aço', en: 'Steel', ru: 'Сталь', es: 'Acero' },
  fine_steel: { pt: 'Aço Refinado', en: 'Fine Steel', ru: 'Очищенная сталь', es: 'Acero Fino' },
  gold: { pt: 'Ouro', en: 'Gold', ru: 'Золото', es: 'Oro' },
  silver: { pt: 'Prata', en: 'Silver', ru: 'Серебро', es: 'Plata' },
  bronze: { pt: 'Bronze', en: 'Bronze', ru: 'Бронза', es: 'Bronce' },
  leather: { pt: 'Couro', en: 'Leather', ru: 'Кожа', es: 'Cuero' },
  cloth: { pt: 'Tecido', en: 'Cloth', ru: 'Ткань', es: 'Tela' },
  wood: { pt: 'Madeira', en: 'Wood', ru: 'Дерево', es: 'Madera' },
  bone: { pt: 'Osso', en: 'Bone', ru: 'Кость', es: 'Hueso' },
  crystal: { pt: 'Cristal', en: 'Crystal', ru: 'Кристалл', es: 'Cristal' },
  paper: { pt: 'Pergaminho / Papel', en: 'Parchment / Paper', ru: 'Пергамент', es: 'Pergamino' },
  liquid: { pt: 'Líquido / Poção', en: 'Liquid / Potion', ru: 'Жидкость', es: 'Líquido' },
  blood_steel: { pt: 'Aço Sangrento', en: 'Blood Steel', ru: 'Кровавая сталь', es: 'Acero Sangriento' },
  damascus: { pt: 'Aço Damasco', en: 'Damascus Steel', ru: 'Дамасская сталь', es: 'Acero de Damasco' },
  scale_of_dragon: { pt: 'Escama de Dragão', en: 'Dragon Scale', ru: 'Чешуя дракона', es: 'Escama de Dragón' },
}

export function formatMaterialLabel(rawMat: string | null | undefined, lang: ShortLang): string {
  if (!rawMat) return '—'
  const key = rawMat.toLowerCase().trim()
  return MATERIAL_MAP[key]?.[lang] ?? rawMat.replace(/_/g, ' ')
}

/** Deterministic Interlude C6 Enchant Calculation (L2OFF / aCis retail formulas) */
export interface EnchantPreviewC6 {
  enchantLevel: number
  safeLimit: number
  pAtk: number
  mAtk: number
  pDef: number
  mDef: number
  pAtkDelta: number
  mAtkDelta: number
  pDefDelta: number
  mDefDelta: number
  scrollItemId: number | null
  blessedScrollItemId: number | null
  scrollIcon: string
  blessedIcon: string
  retailNote: Record<ShortLang, string>
}

const ENCHANT_SCROLLS: Record<string, { w: number; bw: number; a: number; ba: number; wIcon: string; aIcon: string }> = {
  S: { w: 959, bw: 6577, a: 960, ba: 6578, wIcon: 'etc_scroll_of_enchant_weapon_i05.png', aIcon: 'etc_scroll_of_enchant_armor_i05.png' },
  A: { w: 729, bw: 6569, a: 730, ba: 6570, wIcon: 'etc_scroll_of_enchant_weapon_i04.png', aIcon: 'etc_scroll_of_enchant_armor_i04.png' },
  B: { w: 947, bw: 6571, a: 948, ba: 6572, wIcon: 'etc_scroll_of_enchant_weapon_i03.png', aIcon: 'etc_scroll_of_enchant_armor_i03.png' },
  C: { w: 951, bw: 6573, a: 952, ba: 6574, wIcon: 'etc_scroll_of_enchant_weapon_i02.png', aIcon: 'etc_scroll_of_enchant_armor_i02.png' },
  D: { w: 955, bw: 6575, a: 956, ba: 6576, wIcon: 'etc_scroll_of_enchant_weapon_i01.png', aIcon: 'etc_scroll_of_enchant_armor_i01.png' },
}

export function computeEnchantPreviewC6(
  item: {
    type: string
    grade?: string | null
    weapon_type?: string | null
    bodypart?: string | null
    p_atk?: number | null
    m_atk?: number | null
    p_def?: number | null
    m_def?: number | null
  },
  enchantLevel: number,
): EnchantPreviewC6 {
  const lv = Math.max(0, Math.min(16, Math.floor(enchantLevel)))
  const g = String(item.grade || 'NG').toUpperCase()
  const scrollMeta = ENCHANT_SCROLLS[g] ?? null
  const isWeapon = item.type === 'weapon'
  const isFullBody = (item.bodypart || '').toLowerCase() === 'fullarmor'
  const safeLimit = !isWeapon && isFullBody ? 4 : 3

  const basePAtk = Number(item.p_atk || 0)
  const baseMAtk = Number(item.m_atk || 0)
  const basePDef = Number(item.p_def || 0)
  const baseMDef = Number(item.m_def || 0)

  let pAtkDelta = 0
  let mAtkDelta = 0
  let pDefDelta = 0
  let mDefDelta = 0

  if (lv > 0 && scrollMeta) {
    const baseSteps = Math.min(lv, 3)
    const overSteps = Math.max(0, lv - 3)
    if (isWeapon) {
      const wt = (item.weapon_type || '').toUpperCase()
      const isBow = wt === 'BOW'
      const isTwoHand = wt === 'BIGSWORD' || wt === 'BIGBLUNT' || wt === 'DUAL' || wt === 'DUALFIST'
      let stepP = 2
      if (g === 'S') stepP = isBow ? 10 : isTwoHand ? 6 : 5
      else if (g === 'A') stepP = isBow ? 8 : isTwoHand ? 5 : 4
      else if (g === 'B' || g === 'C') stepP = isBow ? 6 : isTwoHand ? 4 : 3
      else if (g === 'D') stepP = isBow ? 4 : 2

      const stepM = g === 'S' ? 4 : g === 'D' ? 2 : 3
      pAtkDelta = baseSteps * stepP + overSteps * (stepP * 2)
      mAtkDelta = baseSteps * stepM + overSteps * (stepM * 2)
    } else {
      const bonus = baseSteps * 1 + overSteps * 3
      if (basePDef > 0) pDefDelta = bonus
      if (baseMDef > 0) mDefDelta = bonus
    }
  }

  return {
    enchantLevel: lv,
    safeLimit,
    pAtk: basePAtk + pAtkDelta,
    mAtk: baseMAtk + mAtkDelta,
    pDef: basePDef + pDefDelta,
    mDef: baseMDef + mDefDelta,
    pAtkDelta,
    mAtkDelta,
    pDefDelta,
    mDefDelta,
    scrollItemId: scrollMeta ? (isWeapon ? scrollMeta.w : scrollMeta.a) : null,
    blessedScrollItemId: scrollMeta ? (isWeapon ? scrollMeta.bw : scrollMeta.ba) : null,
    scrollIcon: scrollMeta ? (isWeapon ? scrollMeta.wIcon : scrollMeta.aIcon) : 'etc_scroll_of_enchant_weapon_i05.png',
    blessedIcon: scrollMeta ? (isWeapon ? scrollMeta.wIcon : scrollMeta.aIcon) : 'etc_scroll_of_enchant_weapon_i05.png',
    retailNote: {
      pt: `Seguro até +${safeLimit}. Acima de +3 o bônus por nível dobra em armas (e passa a +3 em armaduras/joias). Blessed Scroll zera para +0 em falha sem cristalizar (retail Interlude C6; taxas podem variar por servidor).`,
      en: `Safe up to +${safeLimit}. Above +3 per-level weapon bonus doubles (armor/jewelry +3 per level). Blessed Scroll resets to +0 on failure without crystallizing (retail Interlude C6; server rates may vary).`,
      ru: `Безопасно до +${safeLimit}. Выше +3 прирост оружия удваивается (броня/бижутерия +3 за уровень). Благословенный свиток сбрасывает на +0 при неудаче без кристаллизации.`,
      es: `Seguro hasta +${safeLimit}. Por encima de +3 el bono de arma se duplica (armadura/joyas +3). Blessed Scroll reinicia a +0 al fallar sin cristalizar (Interlude C6 retail).`,
    },
  }
}

/** Official Interlude C6 Weapon Augmentation requirements by Grade */
export const AUGMENTATION_C6_BY_GRADE: Record<
  string,
  { gemstoneName: string; gemstoneItemId: number; gemstoneCount: number; gemstoneIcon: string }
> = {
  C: { gemstoneName: 'Gemstone D', gemstoneItemId: 2130, gemstoneCount: 20, gemstoneIcon: 'etc_crystal_blue_i00.png' },
  B: { gemstoneName: 'Gemstone D', gemstoneItemId: 2130, gemstoneCount: 30, gemstoneIcon: 'etc_crystal_blue_i00.png' },
  A: { gemstoneName: 'Gemstone C', gemstoneItemId: 2131, gemstoneCount: 20, gemstoneIcon: 'etc_crystal_green_i00.png' },
  S: { gemstoneName: 'Gemstone C', gemstoneItemId: 2131, gemstoneCount: 25, gemstoneIcon: 'etc_crystal_green_i00.png' },
}

export const GRADE_CRYSTAL_ITEM_ID: Record<string, { itemId: number; icon: string; name: string }> = {
  S: { itemId: 1462, icon: 'etc_crystal_gold_i00.png', name: 'Crystal: S-Grade' },
  A: { itemId: 1461, icon: 'etc_crystal_silver_i00.png', name: 'Crystal: A-Grade' },
  B: { itemId: 1460, icon: 'etc_crystal_red_i00.png', name: 'Crystal: B-Grade' },
  C: { itemId: 1459, icon: 'etc_crystal_green_i00.png', name: 'Crystal: C-Grade' },
  D: { itemId: 1458, icon: 'etc_crystal_blue_i00.png', name: 'Crystal: D-Grade' },
}
