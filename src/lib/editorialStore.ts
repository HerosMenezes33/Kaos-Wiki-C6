import type { LocaleCode } from './i18n'

/**
 * KAOS Atlas — Portal Editorial, Patch Notes, Servidores Patrocinados, Feature Flags,
 * Visual Branding Config e Communication Center Exclusivo do Líder (Seções 49, 52, 57).
 */

export const EDITORIAL_STORAGE_KEY = 'kaos-atlas:editorial:v1'

export type EditorialCategory = 'kaos-update' | 'server-patch' | 'announcement'

export interface EditorialPost {
  id: string
  category: EditorialCategory
  originLabel: string
  serverName: string | null
  chronicle: string
  publishedAt: string
  status: 'draft' | 'scheduled' | 'published'
  pinned: boolean
  tags: string[]
  title: Record<LocaleCode, string>
  summary: Record<LocaleCode, string>
  body: Record<LocaleCode, string>
}

export interface SponsoredServerCampaign {
  id: string
  serverName: string
  advertiser: string
  chronicle: string
  rates: string
  website: string
  discordUrl: string
  status: 'active' | 'scheduled' | 'expired' | 'paused'
  startDateIso: string
  endDateIso: string
  priority: number
  placement: 'portal-home' | 'servers-list' | 'editorial'
  impressions: number
  clicks: number
  description: Record<LocaleCode, string>
  ctaLabel: Record<LocaleCode, string>
}

export interface PortalHeroConfig {
  title: string
  subtitle: string
  tagline: string
  heroHeightPx: number
  scrimOpacity: number
  showSponsoredSection: boolean
  showEditorialFeed: boolean
  updatedAt: string
}

export interface FeatureFlagsConfig {
  craftWorkshopGraph: boolean
  characterSimulator: boolean
  sponsoredServers: boolean
  editorialFeed: boolean
  aiOptionalPanel: boolean
  clanCommunicationCenter: boolean
}

export interface ClanCommsTemplate {
  id: string
  clanId: string
  name: string
  eventType: 'welcome' | 'craft' | 'farm' | 'raids' | 'reports' | 'announcements'
  channelLabel: string
  webhookRef: string
  embedTitle: string
  embedDescription: string
  embedColorHex: string
  footerText: string
  mentionAuthorized: string
  active: boolean
  quietHours: string
  updatedAt: string
}

export interface EditorialPlatformState {
  schemaVersion: 1
  hero: PortalHeroConfig
  heroHistory: PortalHeroConfig[]
  featureFlags: FeatureFlagsConfig
  posts: EditorialPost[]
  sponsored: SponsoredServerCampaign[]
  clanComms: ClanCommsTemplate[]
}

export const DEFAULT_EDITORIAL_STATE: EditorialPlatformState = {
  schemaVersion: 1,
  hero: {
    title: 'KAOS WIKI',
    subtitle: 'Lineage II Interlude — Knowledge & Community Platform',
    tagline: 'Menos tempo pesquisando. Mais tempo jogando.',
    heroHeightPx: 260,
    scrimOpacity: 0.84,
    showSponsoredSection: false,
    showEditorialFeed: true,
    updatedAt: '2026-12-13T02:00:00.000Z',
  },
  heroHistory: [],
  featureFlags: {
    craftWorkshopGraph: true,
    characterSimulator: true,
    sponsoredServers: false,
    editorialFeed: true,
    aiOptionalPanel: true,
    clanCommunicationCenter: true,
  },
  posts: [],
  sponsored: [],
  clanComms: [],
}

export function isCampaignVisibleNow(campaign: SponsoredServerCampaign, nowMs = Date.now()): boolean {
  if (campaign.status !== 'active') return false
  const start = Date.parse(campaign.startDateIso)
  const end = Date.parse(campaign.endDateIso)
  if (Number.isFinite(start) && nowMs < start) return false
  if (Number.isFinite(end) && nowMs > end) return false
  return true
}

export function loadEditorialState(): EditorialPlatformState {
  try {
    const raw = window.localStorage.getItem(EDITORIAL_STORAGE_KEY)
    if (!raw) return DEFAULT_EDITORIAL_STATE
    const parsed = JSON.parse(raw) as Partial<EditorialPlatformState>
    if (parsed.schemaVersion !== 1 || !parsed.hero) return DEFAULT_EDITORIAL_STATE
    return {
      schemaVersion: 1,
      hero: { ...DEFAULT_EDITORIAL_STATE.hero, ...parsed.hero },
      heroHistory: Array.isArray(parsed.heroHistory) ? parsed.heroHistory : [],
      featureFlags: { ...DEFAULT_EDITORIAL_STATE.featureFlags, ...(parsed.featureFlags ?? {}) },
      posts: Array.isArray(parsed.posts) ? parsed.posts : DEFAULT_EDITORIAL_STATE.posts,
      sponsored: Array.isArray(parsed.sponsored) ? parsed.sponsored : DEFAULT_EDITORIAL_STATE.sponsored,
      clanComms: Array.isArray(parsed.clanComms) ? parsed.clanComms : DEFAULT_EDITORIAL_STATE.clanComms,
    }
  } catch {
    return DEFAULT_EDITORIAL_STATE
  }
}

export function saveEditorialState(state: EditorialPlatformState): void {
  try {
    window.localStorage.setItem(EDITORIAL_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}
