import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocationBackdrop } from './LocationBackdrop'
import {
  ALL_VERIFIED_LOCATIONS,
  LOCATION_CATALOG_SUMMARY,
  PENDING_LOCATIONS,
  isPendingLocation,
  normalizeCanonicalLocationName,
  resolveLocationBackdrop,
} from '../../lib/locationCatalog'

describe('KAOS Location Backdrop System (Unified Catalog & Component)', () => {
  it('validates all 37 verified Interlude C6 panoramic scenarios with unique IDs and paths', () => {
    expect(ALL_VERIFIED_LOCATIONS).toHaveLength(37)
    expect(LOCATION_CATALOG_SUMMARY.originalImagesFound).toBe(37)
    expect(LOCATION_CATALOG_SUMMARY.validatedImages).toBe(37)
    const ids = new Set(ALL_VERIFIED_LOCATIONS.map((l) => l.id))
    expect(ids.size).toBe(37)
    for (const loc of ALL_VERIFIED_LOCATIONS) {
      expect(loc.optimizedPath).toMatch(/^\/assets\/locations\/c6\/[a-z0-9-]+\.webp$/)
      expect(loc.validationStatus).toBe('verified')
    }
  })

  it('normalizes canonical city aliases across all 4 languages without wrong-city fallbacks', () => {
    expect(resolveLocationBackdrop('Giran')?.canonicalName).toBe('Giran Castle Town')
    expect(resolveLocationBackdrop('Town of Giran')?.canonicalName).toBe('Giran Castle Town')
    expect(resolveLocationBackdrop('Гиран')?.canonicalName).toBe('Giran Castle Town')
    expect(resolveLocationBackdrop('Dion')?.canonicalName).toBe('Town of Dion')
    expect(resolveLocationBackdrop('Gludio')?.canonicalName).toBe('Town of Gludio')
    expect(resolveLocationBackdrop('Oren')?.canonicalName).toBe('Town of Oren')
    expect(resolveLocationBackdrop('Ant Nest')?.canonicalName).toBe('The Ant Nest')
    expect(resolveLocationBackdrop('Dark Elven Village (Temple of Shilen)')?.id).toBe('dark-elven-village')
    expect(normalizeCanonicalLocationName('Giran')).toBe('Giran Castle Town')
    expect(normalizeCanonicalLocationName('Dion')).toBe('Town of Dion')
  })

  it('returns null (neutral background) for pending locations without verified C6 scenery', () => {
    expect(PENDING_LOCATIONS.length).toBeGreaterThan(0)
    expect(resolveLocationBackdrop('Town of Aden')).toBeNull()
    expect(resolveLocationBackdrop('Town of Goddard')).toBeNull()
    expect(resolveLocationBackdrop('Tower of Insolence')).toBeNull()
    expect(isPendingLocation('Town of Goddard')).toBe(true)
    expect(isPendingLocation('Giran Castle Town')).toBe(false)
  })

  it('renders LocationBackdrop for verified locations and stays null for pending ones', () => {
    const { container } = render(<LocationBackdrop locationName="Giran" variant="table-row" />)
    const wrap = container.querySelector('.kaos-loc-backdrop.is-table-row')
    expect(wrap).not.toBeNull()
    expect(wrap?.getAttribute('data-location-backdrop')).toBe('giran-castle-town')
    const img = wrap?.querySelector('img')
    expect(img?.getAttribute('src')).toBe('/assets/locations/c6/giran-castle-town.webp')

    const { container: pendingContainer } = render(<LocationBackdrop locationName="Town of Goddard" variant="step-card" />)
    expect(pendingContainer.firstChild).toBeNull()
  })
})
