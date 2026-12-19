import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'

export type RaceId = 'human' | 'elf' | 'dark-elf' | 'orc' | 'dwarf'
export type RaceEligibilityStatus = 'universal' | 'specific' | 'unknown'

export interface RaceIconMeta {
  id: RaceId
  canonicalName: string
  path: string
  fullArtPath: string
  labels: Record<ShortLang, string>
}

export const RACE_ICON_ASSETS: Record<RaceId, RaceIconMeta> = {
  human: {
    id: 'human',
    canonicalName: 'Human',
    path: '/assets/races/race-human.png',
    fullArtPath: '/assets/classes/race-human.webp',
    labels: { pt: 'Human', en: 'Human', ru: 'Human', es: 'Human' },
  },
  elf: {
    id: 'elf',
    canonicalName: 'Elf',
    path: '/assets/races/race-elf.png',
    fullArtPath: '/assets/classes/race-elf.webp',
    labels: { pt: 'Elf', en: 'Elf', ru: 'Elf', es: 'Elf' },
  },
  'dark-elf': {
    id: 'dark-elf',
    canonicalName: 'Dark Elf',
    path: '/assets/races/race-dark-elf.png',
    fullArtPath: '/assets/classes/race-dark-elf.webp',
    labels: { pt: 'Dark Elf', en: 'Dark Elf', ru: 'Dark Elf', es: 'Dark Elf' },
  },
  orc: {
    id: 'orc',
    canonicalName: 'Orc',
    path: '/assets/races/race-orc.png',
    fullArtPath: '/assets/classes/race-orc.webp',
    labels: { pt: 'Orc', en: 'Orc', ru: 'Orc', es: 'Orc' },
  },
  dwarf: {
    id: 'dwarf',
    canonicalName: 'Dwarf',
    path: '/assets/races/race-dwarf.png',
    fullArtPath: '/assets/classes/race-dwarf.webp',
    labels: { pt: 'Dwarf', en: 'Dwarf', ru: 'Dwarf', es: 'Dwarf' },
  },
}

export const ALL_C6_RACES: RaceId[] = ['human', 'elf', 'dark-elf', 'orc', 'dwarf']

const ALL_RACES_LABEL: Record<ShortLang, string> = {
  pt: 'Todas as Raças',
  en: 'All Races',
  ru: 'Все расы',
  es: 'Todas las Razas',
}

const UNKNOWN_RACE_LABEL: Record<ShortLang, string> = {
  pt: 'Elegibilidade em auditoria',
  en: 'Eligibility under review',
  ru: 'Раса уточняется',
  es: 'Elegibilidad en auditoría',
}

const UNIVERSAL_SENTINEL_RE =
  /^(todas|all|any|all\s*races|todas\s*as\s*ra[çc]as|todas\s*las\s*razas|все|все\s*расы)$/i

export function normalizeRaceId(raw?: string | null): RaceId | null {
  if (!raw) return null
  const s = raw.trim().toLowerCase()
  if (!s || UNIVERSAL_SENTINEL_RE.test(s)) return null
  if (
    s.includes('dark elf') ||
    s.includes('dark-elf') ||
    s.includes('dark_elf') ||
    s.includes('dark elven') ||
    s.includes('elfo negro') ||
    s.includes('elfos negros') ||
    s.includes('elfo escuro') ||
    s.includes('elfos escuros') ||
    s.includes('elfo oscuro') ||
    s.includes('elfos oscuros') ||
    s.includes('темн')
  ) {
    return 'dark-elf'
  }
  if (s.includes('human') || s.includes('humano') || s.includes('humanos') || s.includes('челов') || s.includes('люд')) {
    return 'human'
  }
  if (s.includes('elf') || s.includes('elven') || s.includes('elfo') || s.includes('elfos') || s.includes('эльф')) {
    return 'elf'
  }
  if (s.includes('orc') || s.includes('orco') || s.includes('орк')) {
    return 'orc'
  }
  if (
    s.includes('dwarf') ||
    s.includes('dwarves') ||
    s.includes('dwarven') ||
    s.includes('anão') ||
    s.includes('anao') ||
    s.includes('anões') ||
    s.includes('anoes') ||
    s.includes('enano') ||
    s.includes('enanos') ||
    s.includes('гном')
  ) {
    return 'dwarf'
  }
  return null
}

/**
 * Parses a race restriction string (e.g. "Dark Elf", "Human, Elf", "Orc / Dwarf", "Todas as raças")
 * into canonical Interlude C6 RaceId tokens without duplicates.
 * Returns [] for universal sentinels OR unrecognized strings (use `parseRaceEligibility` to distinguish both).
 */
export function parseRaceList(raw?: string | null): RaceId[] {
  if (!raw) return []
  const cleaned = raw.trim()
  if (!cleaned || UNIVERSAL_SENTINEL_RE.test(cleaned)) {
    return []
  }
  const found: RaceId[] = []
  const parts = cleaned.split(/[,/|·;]+/)
  for (const part of parts) {
    const id = normalizeRaceId(part)
    if (id && !found.includes(id)) found.push(id)
  }
  if (found.length === 0) {
    const low = cleaned.toLowerCase()
    if (/dark\s*elf|dark\s*elven|elfos?\s*(escuros?|negros?|oscuros?)|темн/i.test(low)) found.push('dark-elf')
    if (/\bhuman|\bhumanos?/i.test(low)) found.push('human')
    const withoutDark = low.replace(/dark\s*elf|dark\s*elven|elfos?\s*(escuros?|negros?|oscuros?)/gi, '')
    if (/\belf|\belven|\belfos?/i.test(withoutDark) && !found.includes('elf')) found.push('elf')
    if (/\borcs?|\borcos?/i.test(low)) found.push('orc')
    if (/\bdwarf|\bdwarves|\bdwarven|\ban[aã]o|\ban[oõ]es|\benanos?/i.test(low)) found.push('dwarf')
  }
  return found
}

export interface RaceEligibilityInput {
  raceRestriction?: string | null
  eligibleRaces?: ReadonlyArray<string> | null
  raceEligibilityStatus?: RaceEligibilityStatus | null
}

export interface ParsedRaceEligibility {
  status: RaceEligibilityStatus
  races: RaceId[]
}

/**
 * Typed race eligibility resolver that explicitly distinguishes:
 * - 'universal': eligible for all 5 Interlude C6 races (Human, Elf, Dark Elf, Orc, Dwarf)
 * - 'specific': eligible ONLY for the returned canonical RaceId[]
 * - 'unknown': unverified or unrecognized text (NEVER silently promoted to universal)
 */
export function parseRaceEligibility(input: RaceEligibilityInput): ParsedRaceEligibility {
  if (input.raceEligibilityStatus === 'universal') {
    return { status: 'universal', races: [...ALL_C6_RACES] }
  }
  if (input.raceEligibilityStatus === 'unknown') {
    return { status: 'unknown', races: [] }
  }
  if (Array.isArray(input.eligibleRaces) && input.eligibleRaces.length > 0) {
    const normalized: RaceId[] = []
    for (const r of input.eligibleRaces) {
      const id = (r in RACE_ICON_ASSETS ? (r as RaceId) : normalizeRaceId(r)) ?? null
      if (id && !normalized.includes(id)) normalized.push(id)
    }
    if (normalized.length === ALL_C6_RACES.length && input.raceEligibilityStatus !== 'specific') {
      return { status: 'universal', races: [...ALL_C6_RACES] }
    }
    if (normalized.length > 0) {
      return { status: 'specific', races: normalized }
    }
  }
  const raw = (input.raceRestriction ?? '').trim()
  if (!raw) {
    return { status: 'unknown', races: [] }
  }
  if (UNIVERSAL_SENTINEL_RE.test(raw)) {
    return { status: 'universal', races: [...ALL_C6_RACES] }
  }
  const parsed = parseRaceList(raw)
  if (parsed.length === ALL_C6_RACES.length) {
    return { status: 'universal', races: [...ALL_C6_RACES] }
  }
  if (parsed.length > 0) {
    return { status: 'specific', races: parsed }
  }
  return { status: 'unknown', races: [] }
}

/**
 * Evaluates whether a quest/entity matches the selected canonical race filter.
 * - '' (All / Todas): always true (shows all quests, universal and race-specific)
 * - Specific race ('human' | 'elf' | 'dark-elf' | 'orc' | 'dwarf'):
 *   ONLY matches quests explicitly restricted to a subset of races (`status === 'specific'`)
 *   that includes `raceFilter`. Universal quests appear ONLY in All / Todas.
 * - Unknown eligibility quests NEVER falsely appear inside a specific race filter.
 */
export function matchesRaceFilter(input: RaceEligibilityInput, raceFilter: '' | RaceId): boolean {
  if (!raceFilter) return true
  const elig = parseRaceEligibility(input)
  if (elig.status === 'specific') return elig.races.includes(raceFilter)
  return false
}

export interface RaceIconProps {
  race: RaceId | string
  size?: number
  showLabel?: boolean
  locale?: string
  compact?: boolean
  className?: string
}

export function RaceIcon({
  race,
  size = 22,
  showLabel = true,
  locale = 'pt-BR',
  compact = false,
  className = '',
}: RaceIconProps) {
  const id = (race in RACE_ICON_ASSETS ? (race as RaceId) : normalizeRaceId(race)) ?? null
  if (!id) {
    return showLabel ? <span className={`kaos-race-chip is-all ${compact ? 'is-compact' : ''} ${className}`.trim()}>{race}</span> : null
  }
  const meta = RACE_ICON_ASSETS[id]
  const lang = resolveShortLang(locale)
  const label = meta.labels[lang]

  return (
    <span
      className={`kaos-race-chip is-race-${id} ${compact ? 'is-compact' : ''} ${showLabel ? 'has-label' : ''} ${className}`.trim()}
      data-race-id={id}
      title={label}
    >
      <img
        src={meta.path}
        alt={showLabel ? '' : label}
        aria-hidden={showLabel ? true : undefined}
        width={size}
        height={size}
        className="kaos-race-chip-img"
        loading="lazy"
        decoding="async"
      />
      {showLabel ? <span className="kaos-race-chip-label">{label}</span> : null}
    </span>
  )
}

export interface RaceBadgeListProps {
  restriction?: string | null
  eligibleRaces?: ReadonlyArray<string> | null
  raceEligibilityStatus?: RaceEligibilityStatus | null
  size?: number
  locale?: string
  compact?: boolean
  showAllFallback?: boolean
  showAllIcons?: boolean
  className?: string
}

export function RaceBadgeList({
  restriction,
  eligibleRaces,
  raceEligibilityStatus,
  size = 20,
  locale = 'pt-BR',
  compact = false,
  showAllFallback = true,
  showAllIcons = false,
  className = '',
}: RaceBadgeListProps) {
  const elig = parseRaceEligibility({
    raceRestriction: restriction,
    eligibleRaces,
    raceEligibilityStatus,
  })
  const lang = resolveShortLang(locale)

  if (elig.status === 'unknown') {
    if (!showAllFallback) return null
    return (
      <span
        className={`kaos-race-chip is-unknown ${compact ? 'is-compact' : ''} ${className}`.trim()}
        data-race-status="unknown"
      >
        {UNKNOWN_RACE_LABEL[lang]}
      </span>
    )
  }

  if (elig.status === 'universal') {
    if (!showAllFallback) return null
    if (showAllIcons) {
      return (
        <span className={`kaos-race-list is-all-icons ${className}`.trim()} data-race-status="universal" title={ALL_RACES_LABEL[lang]}>
          {ALL_C6_RACES.map((r) => (
            <RaceIcon key={r} race={r} size={size} showLabel={false} locale={locale} compact />
          ))}
          <span className="kaos-race-all-text">{ALL_RACES_LABEL[lang]}</span>
        </span>
      )
    }
    return (
      <span className={`kaos-race-chip is-all ${compact ? 'is-compact' : ''} ${className}`.trim()} data-race-status="universal">
        {ALL_RACES_LABEL[lang]}
      </span>
    )
  }

  return (
    <span className={`kaos-race-list ${className}`.trim()} data-race-status="specific">
      {elig.races.map((r) => (
        <RaceIcon key={r} race={r} size={size} showLabel locale={locale} compact={compact} />
      ))}
    </span>
  )
}
