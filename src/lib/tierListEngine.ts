/**
 * KAOS Class Tier List Engine — Lineage II Interlude C6 (L2T-011)
 *
 * Explicitamente classificado como ferramenta SUBJETIVA / OPINATIVA da comunidade.
 * Suporta Drag-and-Drop + 100% acessibilidade por teclado, persistência local e exportação JSON sanitizada.
 */

export type TierRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'UNRANKED'
export type TierContext = 'olympiad' | 'mass-pvp' | 'solo-pve' | 'party-farm' | 'siege'

export interface TierClassItemC6 {
  id: string
  name: string
  race: 'Human' | 'Elf' | 'Dark Elf' | 'Orc' | 'Dwarf'
  role: string
  icon: string
}

export const TIER_RANKS: readonly TierRank[] = ['S', 'A', 'B', 'C', 'D'] as const

export const INTERLUDE_3RD_CLASSES_C6: TierClassItemC6[] = [
  { id: 'duelist', name: 'Duelist', race: 'Human', role: 'Fighter', icon: '/assets/classes/portraits/class-88.webp' },
  { id: 'dreadnought', name: 'Dreadnought', race: 'Human', role: 'Fighter', icon: '/assets/classes/portraits/class-89.webp' },
  { id: 'phoenix-knight', name: 'Phoenix Knight', race: 'Human', role: 'Tank', icon: '/assets/classes/portraits/class-90.webp' },
  { id: 'hell-knight', name: 'Hell Knight', race: 'Human', role: 'Tank', icon: '/assets/classes/portraits/class-91.webp' },
  { id: 'sagittarius', name: 'Sagittarius', race: 'Human', role: 'Archer', icon: '/assets/classes/portraits/class-92.webp' },
  { id: 'adventurer', name: 'Adventurer', race: 'Human', role: 'Dagger', icon: '/assets/classes/portraits/class-93.webp' },
  { id: 'archmage', name: 'Archmage', race: 'Human', role: 'Mage', icon: '/assets/classes/portraits/class-94.webp' },
  { id: 'soultaker', name: 'Soultaker', race: 'Human', role: 'Mage', icon: '/assets/classes/portraits/class-95.webp' },
  { id: 'arcana-lord', name: 'Arcana Lord', race: 'Human', role: 'Summoner', icon: '/assets/classes/portraits/class-96.webp' },
  { id: 'cardinal', name: 'Cardinal', race: 'Human', role: 'Healer', icon: '/assets/classes/portraits/class-97.webp' },
  { id: 'hierophant', name: 'Hierophant', race: 'Human', role: 'Support', icon: '/assets/classes/portraits/class-98.webp' },
  { id: 'evas-templar', name: "Eva's Templar", race: 'Elf', role: 'Tank', icon: '/assets/classes/portraits/class-99.webp' },
  { id: 'sword-muse', name: 'Sword Muse', race: 'Elf', role: 'Support', icon: '/assets/classes/portraits/class-100.webp' },
  { id: 'wind-rider', name: 'Wind Rider', race: 'Elf', role: 'Dagger', icon: '/assets/classes/portraits/class-101.webp' },
  { id: 'moonlight-sentinel', name: 'Moonlight Sentinel', race: 'Elf', role: 'Archer', icon: '/assets/classes/race-bust-elf.webp' },
  { id: 'mystic-muse', name: 'Mystic Muse', race: 'Elf', role: 'Mage', icon: '/assets/classes/portraits/class-103.webp' },
  { id: 'elemental-master', name: 'Elemental Master', race: 'Elf', role: 'Summoner', icon: '/assets/classes/portraits/class-104.webp' },
  { id: 'evas-saint', name: "Eva's Saint", race: 'Elf', role: 'Healer', icon: '/assets/classes/portraits/class-105.webp' },
  { id: 'shillien-templar', name: 'Shillien Templar', race: 'Dark Elf', role: 'Tank', icon: '/assets/classes/portraits/class-106.webp' },
  { id: 'spectral-dancer', name: 'Spectral Dancer', race: 'Dark Elf', role: 'Support', icon: '/assets/classes/portraits/class-107.webp' },
  { id: 'ghost-hunter', name: 'Ghost Hunter', race: 'Dark Elf', role: 'Dagger', icon: '/assets/classes/portraits/class-108.webp' },
  { id: 'ghost-sentinel', name: 'Ghost Sentinel', race: 'Dark Elf', role: 'Archer', icon: '/assets/classes/portraits/class-109.webp' },
  { id: 'storm-screamer', name: 'Storm Screamer', race: 'Dark Elf', role: 'Mage', icon: '/assets/classes/portraits/class-110.webp' },
  { id: 'spectral-master', name: 'Spectral Master', race: 'Dark Elf', role: 'Summoner', icon: '/assets/classes/portraits/class-111.webp' },
  { id: 'shillien-saint', name: 'Shillien Saint', race: 'Dark Elf', role: 'Healer', icon: '/assets/classes/portraits/class-112.webp' },
  { id: 'titan', name: 'Titan', race: 'Orc', role: 'Fighter', icon: '/assets/classes/portraits/class-113.webp' },
  { id: 'grand-khavatari', name: 'Grand Khavatari', race: 'Orc', role: 'Fighter', icon: '/assets/classes/portraits/class-114.webp' },
  { id: 'dominator', name: 'Dominator', race: 'Orc', role: 'Support', icon: '/assets/classes/portraits/class-115.webp' },
  { id: 'doomcryer', name: 'Doomcryer', race: 'Orc', role: 'Support', icon: '/assets/classes/portraits/class-116.webp' },
  { id: 'fortune-seeker', name: 'Fortune Seeker', race: 'Dwarf', role: 'Spoiler', icon: '/assets/classes/portraits/class-117.webp' },
  { id: 'maestro', name: 'Maestro', race: 'Dwarf', role: 'Crafter', icon: '/assets/classes/portraits/class-118.webp' },
]

export type TierPlacementMap = Record<string, TierRank>

export const TIER_LIST_STORAGE_KEY = 'kaos-atlas:tier-list:v1'

export function createEmptyTierPlacement(): TierPlacementMap {
  return Object.fromEntries(INTERLUDE_3RD_CLASSES_C6.map((c) => [c.id, 'UNRANKED' as TierRank]))
}

export function setClassTier(map: TierPlacementMap, classId: string, rank: TierRank): TierPlacementMap {
  if (!INTERLUDE_3RD_CLASSES_C6.some((c) => c.id === classId)) return map
  return { ...map, [classId]: rank }
}

export function moveClassRankStep(map: TierPlacementMap, classId: string, delta: -1 | 1): TierPlacementMap {
  const order: TierRank[] = ['S', 'A', 'B', 'C', 'D', 'UNRANKED']
  const cur = map[classId] ?? 'UNRANKED'
  const idx = order.indexOf(cur)
  const nextIdx = Math.max(0, Math.min(order.length - 1, idx + delta))
  return setClassTier(map, classId, order[nextIdx])
}

export function parseTierListJson(raw: string): { ok: true; placements: TierPlacementMap; context: TierContext } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'JSON inválido.' }
    const validIds = new Set(INTERLUDE_3RD_CLASSES_C6.map((c) => c.id))
    const validRanks = new Set<TierRank>(['S', 'A', 'B', 'C', 'D', 'UNRANKED'])
    const base = createEmptyTierPlacement()
    const rawMap = parsed.placements && typeof parsed.placements === 'object' ? parsed.placements : parsed
    for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
      if (validIds.has(k) && validRanks.has(v as TierRank)) {
        base[k] = v as TierRank
      }
    }
    const ctx: TierContext = ['olympiad', 'mass-pvp', 'solo-pve', 'party-farm', 'siege'].includes(String(parsed.context))
      ? (parsed.context as TierContext)
      : 'olympiad'
    return { ok: true, placements: base, context: ctx }
  } catch {
    return { ok: false, error: 'Falha ao ler JSON da Tier List.' }
  }
}
