import { useEffect, useMemo, useRef, useState } from 'react'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'

export type BannerPlacementId =
  | 'portal_hero'
  | 'portal_mid'
  | 'portal2_promo_1'
  | 'portal2_promo_2'
  | 'catalog_top'
  | 'sidebar_rail'
  | 'servers_banner'
  | 'footer_bar'

export type BannerFormatId = '970x90' | '728x90' | '468x90' | '160x600' | '300x250' | '16:9'

export interface PublicServerNewsItem {
  title: string
  date: string
  body: string
}

export interface PublicServerRankingMeta {
  tier: 'editorial' | 'sponsored' | 'verified_metrics' | string
  sponsoredSeparateFromRanking: boolean
  editorialOrder: number
  popularityScore: number | null
  communityRating: number | null
  verifiedMetrics: Record<string, unknown> | null
}

export interface PublicSponsorServer {
  id: number
  slug: string
  name: string
  chronicle: string
  rates: string
  rateXp?: string
  rateSp?: string
  rateAdena?: string
  rateDrop?: string
  serverType: string
  region?: string
  languages?: string[]
  launchDate: string | null
  launchAtIso?: string | null
  statusLabel?: string
  description: string
  logoUrl: string | null
  bannerUrl?: string | null
  websiteUrl: string | null
  discordUrl: string | null
  featured: boolean
  sponsored?: boolean
  priority: number
  features?: string[]
  news?: PublicServerNewsItem[]
  gallery?: string[]
  commentsEnabled?: boolean
  rankingArchitecture?: PublicServerRankingMeta
}

export interface PublicSponsorClan {
  id: number
  name: string
  tag: string | null
  serverName: string
  leaderName: string
  description: string
  bannerUrl: string | null
  crestUrl: string | null
  allyCrestUrl: string | null
  recruitmentStatus: 'open' | 'selective' | 'closed'
  recruitmentType?: 'clan' | 'cp'
  classesNeeded?: string[]
  languages?: string[]
  playSchedule?: string
  requirements?: string
  contactAuthorized?: string
  discordUrl: string | null
  websiteUrl: string | null
  featured: boolean
  priority: number
}

export interface PublicSponsorBanner {
  id: number
  title: string
  advertiser: string
  placement: BannerPlacementId
  format: BannerFormatId
  imageUrl: string
  targetUrl: string
  altText: string
  allowedPages: string[]
  priority: number
  rotationWeight: number
}

export interface SupportersPayload {
  ok: boolean
  servers: PublicSponsorServer[]
  clans: PublicSponsorClan[]
  banners: PublicSponsorBanner[]
  meta?: {
    rankingArchitectureReady?: boolean
    sponsoredSeparateFromRanking?: boolean
  }
}

export type SupportersFetchResult =
  | { status: 'ok'; data: SupportersPayload }
  | { status: 'error'; error: string }

const SPONSOR_LABEL: Record<ShortLang, { badge: string; aria: string }> = {
  pt: { badge: 'Patrocinado', aria: 'Espaço patrocinado por apoiador do KAOS Wiki' },
  en: { badge: 'Sponsored', aria: 'Sponsored banner supporting KAOS Wiki' },
  ru: { badge: 'Спонсор', aria: 'Спонсорский баннер поддержки KAOS Wiki' },
  es: { badge: 'Patrocinado', aria: 'Espacio patrocinado por colaborador de KAOS Wiki' },
}

let cachedPayload: SupportersPayload | null = null
let cachedAt = 0
let pendingPromise: Promise<SupportersPayload | null> | null = null
const CACHE_TTL_MS = 30_000

export function invalidateSupportersCache(): void {
  cachedPayload = null
  cachedAt = 0
}

export async function fetchPublicSupportersDetailed(force = false): Promise<SupportersFetchResult> {
  if (!force && cachedPayload && Date.now() - cachedAt < CACHE_TTL_MS) {
    return { status: 'ok', data: cachedPayload }
  }
  try {
    const r = await fetch('/api/v1/supporters')
    if (!r.ok) {
      return { status: 'error', error: `HTTP ${r.status}` }
    }
    const data = (await r.json()) as SupportersPayload
    if (!data?.ok) {
      return { status: 'error', error: 'invalid_payload' }
    }
    cachedPayload = data
    cachedAt = Date.now()
    return { status: 'ok', data }
  } catch (err) {
    return { status: 'error', error: err instanceof Error ? err.message : 'network_error' }
  }
}

export async function fetchPublicSupporters(force = false): Promise<SupportersPayload | null> {
  if (!force && cachedPayload && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedPayload
  }
  if (!force && pendingPromise) return pendingPromise
  pendingPromise = fetchPublicSupportersDetailed(force)
    .then((res) => (res.status === 'ok' ? res.data : null))
    .finally(() => {
      pendingPromise = null
    })
  return pendingPromise
}

export function isSafePublicUrl(url?: string | null): boolean {
  if (!url) return false
  const trimmed = url.trim()
  if (trimmed.startsWith('/uploads/supporters/') || trimmed.startsWith('/assets/')) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export interface SponsorPlacementProps {
  placement: BannerPlacementId
  page?: string
  className?: string
}

/**
 * KAOS Partners & Banners Standard (ADR-031):
 * Renders ONLY when an active, scheduled, valid campaign exists for this placement & page.
 * Collapses completely to null (0px height, zero empty gap) when no active campaign is configured.
 * Zero invasive pop-ups, zero arbitrary scripts, clearly labeled Sponsored/Patrocinado.
 */
export function SponsorPlacement({ placement, page = '*', className = '' }: SponsorPlacementProps) {
  const { locale } = useI18n()
  const copy = SPONSOR_LABEL[resolveShortLang(locale)]
  const [banners, setBanners] = useState<PublicSponsorBanner[]>(() => cachedPayload?.banners ?? [])
  const [activeIdx, setActiveIdx] = useState(0)
  const trackedRef = useRef<Set<number>>(new Set())

  useEffect(() => {
    let alive = true
    fetchPublicSupporters().then((data) => {
      if (alive && data?.ok) {
        setBanners(data.banners || [])
      }
    })
    return () => {
      alive = false
    }
  }, [])

  const matching = useMemo(() => {
    const normPage = page.toLowerCase()
    return banners.filter((b) => {
      if (b.placement !== placement) return false
      if (!isSafePublicUrl(b.imageUrl) || !isSafePublicUrl(b.targetUrl)) return false
      if (!b.allowedPages || b.allowedPages.length === 0 || b.allowedPages.includes('*')) return true
      return b.allowedPages.some((p) => {
        const lp = p.toLowerCase().trim()
        return lp === '*' || lp === normPage || normPage.startsWith(lp)
      })
    })
  }, [banners, placement, page])

  const active = matching.length > 0 ? matching[activeIdx % matching.length] : null

  useEffect(() => {
    if (matching.length <= 1) return
    const timer = window.setInterval(() => {
      setActiveIdx((cur) => (cur + 1) % matching.length)
    }, 12_000)
    return () => window.clearInterval(timer)
  }, [matching.length])

  useEffect(() => {
    if (!active || trackedRef.current.has(active.id)) return
    trackedRef.current.add(active.id)
    fetch(`/api/v1/supporters/banners/${active.id}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'impression' }),
      keepalive: true,
    }).catch(() => {})
  }, [active])

  // CRITICAL: Zero empty space when no active campaign is configured
  if (!active) return null

  const formatSlug = active.format.replace(':', 'x')

  return (
    <aside
      className={`kaos-sponsor-slot is-placement-${placement} is-format-${formatSlug} ${className}`.trim()}
      aria-label={copy.aria}
      data-testid={`sponsor-placement-${placement}`}
      data-banner-id={active.id}
    >
      <div className="kaos-sponsor-slot-meta">
        <span className="kaos-sponsor-badge">{copy.badge}</span>
        <span className="kaos-sponsor-adv">{active.advertiser}</span>
      </div>
      <a
        href={active.targetUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="kaos-sponsor-link"
        title={`${active.title} — ${active.advertiser}`}
        onClick={() => {
          fetch(`/api/v1/supporters/banners/${active.id}/event`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'click' }),
            keepalive: true,
          }).catch(() => {})
        }}
      >
        <img
          src={active.imageUrl}
          alt={active.altText || active.title}
          className="kaos-sponsor-img"
          loading="lazy"
          decoding="async"
        />
      </a>
    </aside>
  )
}
