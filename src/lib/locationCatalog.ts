import catalogRaw from '../data/location-backdrop-catalog.json'

export type LocationCategory = 'city' | 'village' | 'dungeon' | 'hunting_ground' | 'arena' | 'landmark'

export interface LocationBackdropEntry {
  id: string
  canonicalName: string
  aliases: string[]
  translations: {
    pt: string
    en: string
    ru: string
    es: string
  }
  category: LocationCategory
  originalPath: string
  originalPathKey: string
  originalSha256: string
  optimizedPath: string
  optimizedSha256: string
  optimizedBytes: number
  source: string
  originalResolution: string
  optimizedResolution: string
  validationStatus: 'verified'
  focalPoint: string
  coords: { x: number; y: number }
}

export interface PendingLocationEntry {
  id: string
  canonicalName: string
  validationStatus: 'pending'
  referencesCount: number
  modules: string[]
  priority: 'high' | 'medium' | 'normal'
  recommendedSources: string[]
}

export interface LocationCatalogSummary {
  originalImagesFound: number
  validatedImages: number
  associatedLocalitiesInWiki: number
  associatedReferencesInWiki: number
  pendingLocalities: number
  highPriorityPending: number
}

export const ALL_VERIFIED_LOCATIONS: LocationBackdropEntry[] = catalogRaw.locations as LocationBackdropEntry[]
export const PENDING_LOCATIONS: PendingLocationEntry[] = catalogRaw.pendingLocations as PendingLocationEntry[]
export const LOCATION_CATALOG_SUMMARY: LocationCatalogSummary = catalogRaw.summary as LocationCatalogSummary

const BY_ID = new Map<string, LocationBackdropEntry>()
const BY_NORM_NAME = new Map<string, LocationBackdropEntry>()
const PENDING_BY_NORM = new Map<string, PendingLocationEntry>()

export function normalizeLocationKey(raw?: string | null): string {
  if (!raw) return ''
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9а-яёà-ÿ']+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

for (const entry of ALL_VERIFIED_LOCATIONS) {
  BY_ID.set(entry.id, entry)
  const candidates = [
    entry.id,
    entry.id.replace(/-/g, ' '),
    entry.canonicalName,
    ...entry.aliases,
    entry.translations.pt,
    entry.translations.en,
    entry.translations.ru,
    entry.translations.es,
  ]
  for (const c of candidates) {
    const k = normalizeLocationKey(c)
    if (k && !BY_NORM_NAME.has(k)) {
      BY_NORM_NAME.set(k, entry)
    }
  }
}

for (const pending of PENDING_LOCATIONS) {
  const k = normalizeLocationKey(pending.canonicalName)
  if (k) PENDING_BY_NORM.set(k, pending)
}

export function getLocationById(id?: string | null): LocationBackdropEntry | null {
  if (!id) return null
  return BY_ID.get(id.trim().toLowerCase()) ?? null
}

/**
 * Resolves a verified Lineage II Interlude C6 panoramic location backdrop.
 * - Strict canonical/alias/translation matching (works identically across PT, EN, RU, ES).
 * - Never performs fuzzy guessing or substitutes another town when no verified scenery exists.
 * - Optional tight coordinate matching (<= 9,500 world units) ONLY when text name is absent.
 */
export function resolveLocationBackdrop(input?: {
  id?: string | null
  name?: string | null
  coords?: { x: number; y: number } | null
  allowCoordFallback?: boolean
} | string | null): LocationBackdropEntry | null {
  if (!input) return null

  if (typeof input === 'string') {
    const byId = getLocationById(input)
    if (byId) return byId
    const exact = BY_NORM_NAME.get(normalizeLocationKey(input))
    if (exact) return exact
    // Handle multi-part labels like "Dark Elven Village — Eastern Exit" or "Giran Castle Town, Harbor"
    const head = input.split(/[—–|,/]/)[0]?.trim()
    if (head && head !== input) {
      return BY_NORM_NAME.get(normalizeLocationKey(head)) ?? null
    }
    return null
  }

  if (input.id) {
    const byId = getLocationById(input.id)
    if (byId) return byId
  }

  if (input.name && input.name.trim()) {
    const raw = input.name.trim()
    const direct = BY_NORM_NAME.get(normalizeLocationKey(raw))
    if (direct) return direct
    const head = raw.split(/[—–|,/]/)[0]?.trim()
    if (head && head !== raw) {
      const headMatch = BY_NORM_NAME.get(normalizeLocationKey(head))
      if (headMatch) return headMatch
    }
    // Text name was explicitly provided and does NOT match any verified C6 scenery -> return null (no wrong-city fallback!)
    return null
  }

  if (input.allowCoordFallback && input.coords && Number.isFinite(input.coords.x) && Number.isFinite(input.coords.y)) {
    const MAX_RADIUS_SQ = 9500 * 9500
    let best: LocationBackdropEntry | null = null
    let bestDistSq = MAX_RADIUS_SQ
    for (const loc of ALL_VERIFIED_LOCATIONS) {
      const dx = input.coords.x - loc.coords.x
      const dy = input.coords.y - loc.coords.y
      const distSq = dx * dx + dy * dy
      if (distSq <= bestDistSq) {
        bestDistSq = distSq
        best = loc
      }
    }
    return best
  }

  return null
}

/**
 * Normalizes a locality label to its canonical Interlude C6 name (e.g. Giran -> Giran Castle Town),
 * preserving unrecognized names untouched without wrong-city substitution.
 */
export function normalizeCanonicalLocationName(raw?: string | null): string {
  const s = (raw ?? '').trim()
  if (!s) return ''
  const matched = resolveLocationBackdrop(s)
  if (matched) return matched.canonicalName
  const pending = PENDING_BY_NORM.get(normalizeLocationKey(s))
  if (pending) return pending.canonicalName
  return s
}

export function isPendingLocation(raw?: string | null): boolean {
  if (!raw) return false
  if (resolveLocationBackdrop(raw)) return false
  return PENDING_BY_NORM.has(normalizeLocationKey(raw))
}
