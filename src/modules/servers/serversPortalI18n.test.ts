import { describe, expect, it } from 'vitest'
import type { PublicSponsorServer } from '../../components/supporters/SponsorBanner'
import {
  classifyRateBucket,
  formatReliableCountdown,
  normalizeSearchText,
  parseLaunchBucket,
  SERVERS_PORTAL_COPY,
} from './serversPortalI18n'

const baseServer: PublicSponsorServer = {
  id: 1,
  slug: 'aden-x10',
  name: 'L2 Aden Interlude',
  chronicle: 'Interlude C6',
  rates: 'x10 XP',
  serverType: 'Low Rate',
  launchDate: null,
  description: 'Servidor Interlude C6',
  logoUrl: null,
  websiteUrl: null,
  discordUrl: null,
  featured: false,
  priority: 100,
}

describe('Servers & Clans Portal helpers & 4-language parity', () => {
  it('normalizes accents and casing for search', () => {
    expect(normalizeSearchText('Inauguração Clã Épico Áden')).toBe('inauguracao cla epico aden')
  })

  it('classifies rate buckets deterministically', () => {
    expect(classifyRateBucket({ ...baseServer, rates: 'x5 XP' })).toBe('low')
    expect(classifyRateBucket({ ...baseServer, rates: 'x25 Mid' })).toBe('mid')
    expect(classifyRateBucket({ ...baseServer, rates: 'x100 Craft' })).toBe('high')
    expect(classifyRateBucket({ ...baseServer, rates: 'x1000 PvP' })).toBe('pvp')
  })

  it('buckets launches and computes countdown ONLY when timezone-qualified ISO is in the future', () => {
    const now = Date.parse('2026-12-16T12:00:00Z')
    expect(parseLaunchBucket({ ...baseServer, launchDate: '2026-12-25' }, now)).toBe('upcoming')
    expect(parseLaunchBucket({ ...baseServer, launchDate: '2026-12-01' }, now)).toBe('recent')
    expect(parseLaunchBucket({ ...baseServer, launchDate: null }, now)).toBe('tbd')
    expect(formatReliableCountdown('2026-12-18T14:30:00Z', now)).toBe('2d 2h 30m')
    // Without timezone offset, refuses to fabricate countdown
    expect(formatReliableCountdown('2026-12-18T14:30:00', now)).toBeNull()
  })

  it('maintains complete 4-language copy parity (pt, en, ru, es)', () => {
    const ptKeys = Object.keys(SERVERS_PORTAL_COPY.pt).sort()
    for (const lang of ['en', 'ru', 'es'] as const) {
      expect(Object.keys(SERVERS_PORTAL_COPY[lang]).sort()).toEqual(ptKeys)
    }
  })
})
