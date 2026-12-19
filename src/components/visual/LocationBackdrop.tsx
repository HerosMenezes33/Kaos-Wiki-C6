import { resolveLocationBackdrop, type LocationBackdropEntry } from '../../lib/locationCatalog'

export type LocationBackdropVariant =
  | 'table-row'
  | 'step-card'
  | 'entity-card'
  | 'hero-panel'
  | 'teleport-stop'
  | 'farm-card'

export interface LocationBackdropProps {
  /** Canonical locality ID (e.g., 'giran-castle-town', 'cruma-tower') */
  locationId?: string | null
  /** Locality display name in any supported language or alias (e.g., 'Giran', 'Town of Dion') */
  locationName?: string | null
  /** Optional C6 world coordinates (used strictly when locationName/locationId are empty & within verified radius) */
  coords?: { x: number; y: number } | null
  /** Allow tight coordinate proximity lookup when no locality text is provided */
  allowCoordFallback?: boolean
  /** Visual integration preset controlling coverage, gradient fade, and opacity tokens */
  variant?: LocationBackdropVariant
  /** Optional CSS object-position override (defaults to curated focal point from location catalog) */
  focalPoint?: string
  className?: string
}

export function useResolvedLocationBackdrop(props: Pick<LocationBackdropProps, 'locationId' | 'locationName' | 'coords' | 'allowCoordFallback'>): LocationBackdropEntry | null {
  return resolveLocationBackdrop({
    id: props.locationId,
    name: props.locationName,
    coords: props.coords,
    allowCoordFallback: props.allowCoordFallback,
  })
}

/**
 * Global KAOS LocationBackdrop component:
 * Integrates verified Lineage II Interlude C6 panoramic location scenery directly into
 * UI component backgrounds with progressive horizontal transparency & Dark/Light theme tokens.
 * Renders null (neutral interface background) whenever a locality has no verified C6 scenery.
 */
export function LocationBackdrop({
  locationId,
  locationName,
  coords,
  allowCoordFallback = false,
  variant = 'step-card',
  focalPoint,
  className = '',
}: LocationBackdropProps) {
  const entry = resolveLocationBackdrop({
    id: locationId,
    name: locationName,
    coords,
    allowCoordFallback,
  })

  if (!entry) return null

  return (
    <span
      className={`kaos-loc-backdrop is-${variant} ${className}`.trim()}
      data-location-backdrop={entry.id}
      data-location-category={entry.category}
      aria-hidden="true"
    >
      <img
        src={entry.optimizedPath}
        alt=""
        loading="lazy"
        decoding="async"
        className="kaos-loc-backdrop-img"
        style={{ objectPosition: focalPoint ?? entry.focalPoint }}
      />
    </span>
  )
}
