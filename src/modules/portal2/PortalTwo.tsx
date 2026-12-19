import { useEffect, useMemo, useRef, useState } from 'react'
import {
  fetchPublicSupporters,
  type PublicSponsorBanner,
} from '../../components/supporters/SponsorBanner'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { loadEditorialState } from '../../lib/editorialStore'
import { resolveShortLang } from '../../lib/heroAndPortalI18n'
import { formatLocaleDate } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  CENTRAL_COLUMNS,
  FEATURED_GUIDES,
  JOURNEY_PANELS,
  KNOWLEDGE_PILLAR_LINKS,
  PORTAL2_COPY,
  VERIFIED_RELEASES,
} from './portal2Data'
import './portal2.css'

type Hit = { id: string; title: string; route: string }
interface Props {
  onNavigate: (to: string) => void
  query?: string
  setQuery?: (value: string) => void
  hits?: Hit[]
  loading?: boolean
}

interface PublicFeedItem {
  id: number
  slug: string
  kind: 'news' | 'patch-note' | 'update' | 'guide'
  title: string
  summary: string
  published_at: string | null
  updated_at: string
}

interface PromoSlotModel {
  id: string
  sponsorId?: number
  imageUrl: string
  alt: string
  href: string
  isExternal: boolean
  isSponsored: boolean
}

const INSTITUTIONAL_PROMOS: [PromoSlotModel, PromoSlotModel] = [
  {
    id: 'inst-1',
    imageUrl: '/assets/portal2/promo-institutional-01.webp',
    alt: 'KAOS Atlas — 341 Quests Interlude C6 com GPS e Retratos NPC',
    href: '/quests',
    isExternal: false,
    isSponsored: false,
  },
  {
    id: 'inst-2',
    imageUrl: '/assets/portal2/promo-institutional-02.webp',
    alt: 'KAOS Hub — Diretório de Servidores Interlude C6 e Recrutamento de Clãs',
    href: '/servers',
    isExternal: false,
    isSponsored: false,
  },
]

function trackBannerEvent(bannerId: number, event: 'impressions' | 'clicks') {
  try {
    void fetch(`/api/v1/supporters/banners/${bannerId}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: event === 'clicks' ? 'click' : 'impression' }),
      keepalive: true,
    })
  } catch {
    // Non-blocking metrics without personal data
  }
}

export default function PortalTwo({ onNavigate }: Props) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const copy = PORTAL2_COPY[lang]

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [videoPaused, setVideoPaused] = useState(false)

  // Promo banners (2 slots, 468x90 responsive, admin-managed via /api/v1/supporters)
  const [promoSlots, setPromoSlots] = useState<[PromoSlotModel, PromoSlotModel]>(INSTITUTIONAL_PROMOS)
  const trackedImpressionsRef = useRef<Set<number>>(new Set())

  // Editorial carousel state (7s rotation, hover/focus pause, manual pause, swipe, reduced-motion)
  const [slideIdx, setSlideIdx] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hoverOrFocusPaused, setHoverOrFocusPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const touchStartXRef = useRef<number | null>(null)

  // Real news feed (/api/v1/public/feed + editorialStore)
  const [apiFeed, setApiFeed] = useState<PublicFeedItem[]>([])
  const editorial = useMemo(() => loadEditorialState(), [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Load admin-managed banners from /api/v1/supporters
  useEffect(() => {
    let active = true
    void fetchPublicSupporters().then((payload) => {
      if (!active || !payload?.banners?.length) return
      const pickSlot = (placement: string, fallback: PromoSlotModel): PromoSlotModel => {
        const match: PublicSponsorBanner | undefined = payload.banners.find(
          (b) => b.placement === placement || (placement === 'portal2_promo_1' && b.placement === 'portal_mid'),
        )
        if (!match) return fallback
        if (!trackedImpressionsRef.current.has(match.id)) {
          trackedImpressionsRef.current.add(match.id)
          trackBannerEvent(match.id, 'impressions')
        }
        return {
          id: `sp-${match.id}`,
          sponsorId: match.id,
          imageUrl: match.imageUrl,
          alt: match.altText || match.title,
          href: match.targetUrl,
          isExternal: /^https?:\/\//i.test(match.targetUrl),
          isSponsored: true,
        }
      }
      setPromoSlots([
        pickSlot('portal2_promo_1', INSTITUTIONAL_PROMOS[0]),
        pickSlot('portal2_promo_2', INSTITUTIONAL_PROMOS[1]),
      ])
    })
    return () => {
      active = false
    }
  }, [])

  // Load real public feed posts
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/v1/public/feed', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { items?: PublicFeedItem[] } | null) => {
        if (json?.items?.length) setApiFeed(json.items.slice(0, 3))
      })
      .catch(() => {
        // Graceful fallback to local verified releases
      })
    return () => ctrl.abort()
  }, [])

  const carouselSlides = useMemo(() => {
    const adminGuides = apiFeed
      .filter((it) => it.kind === 'guide')
      .map((it) => ({
        id: `feed-guide-${it.id}`,
        tag: { pt: 'GUIA EDITORIAL', en: 'EDITORIAL GUIDE', ru: 'ГАЙД', es: 'GUÍA EDITORIAL' },
        title: { pt: it.title, en: it.title, ru: it.title, es: it.title },
        description: { pt: it.summary, en: it.summary, ru: it.summary, es: it.summary },
        route: `/community`,
        image: '/assets/hero-banners/hero-mechanics.webp',
      }))
    return adminGuides.length > 0 ? [...adminGuides, ...FEATURED_GUIDES].slice(0, 6) : FEATURED_GUIDES
  }, [apiFeed])

  const totalSlides = carouselSlides.length
  const currentSlide = carouselSlides[slideIdx % totalSlides] ?? FEATURED_GUIDES[0]

  useEffect(() => {
    if (userPaused || hoverOrFocusPaused || prefersReducedMotion || totalSlides <= 1) return
    const timer = window.setInterval(() => {
      setSlideIdx((cur) => (cur + 1) % totalSlides)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [userPaused, hoverOrFocusPaused, prefersReducedMotion, totalSlides])

  const newsCards = useMemo(() => {
    if (apiFeed.length > 0) {
      return apiFeed.slice(0, 3).map((item, idx) => ({
        id: `api-${item.id}`,
        date: item.published_at || item.updated_at,
        tag: item.kind.toUpperCase(),
        title: item.title,
        summary: item.summary,
        image: VERIFIED_RELEASES[idx % VERIFIED_RELEASES.length].image,
        route: '/community',
      }))
    }
    const localPosts = editorial.posts.filter((p) => p.status === 'published')
    if (localPosts.length > 0) {
      return localPosts.slice(0, 3).map((p, idx) => ({
        id: p.id,
        date: p.publishedAt,
        tag: p.originLabel,
        title: p.title[locale] ?? p.title['pt-BR'],
        summary: p.summary[locale] ?? p.summary['pt-BR'],
        image: VERIFIED_RELEASES[idx % VERIFIED_RELEASES.length].image,
        route: '/community',
      }))
    }
    return VERIFIED_RELEASES.map((r) => ({
      id: r.id,
      date: r.date,
      tag: r.tag[lang],
      title: r.title[lang],
      summary: r.summary[lang],
      image: r.image,
      route: r.route,
    }))
  }, [apiFeed, editorial.posts, lang, locale])

  const handlePromoClick = (slot: PromoSlotModel) => {
    if (slot.sponsorId) {
      trackBannerEvent(slot.sponsorId, 'clicks')
    }
    if (slot.isExternal) {
      window.open(slot.href, '_blank', 'noopener,noreferrer')
    } else {
      onNavigate(slot.href)
    }
  }

  return (
    <div className="p2v-page" data-testid="portal-v2-root">
      {/* 1. VÍDEO ORIGINAL — sem pesquisa, sem CTA e sem textos promocionais sobre o vídeo */}
      <section className="p2v-video-stage" aria-label={copy.videoAria} data-testid="p2v-video-stage">
        <video
          ref={videoRef}
          className="p2v-video-media"
          src="/assets/media/kaos-wiki-portal-trailer.mp4"
          poster="/assets/media/kaos-wiki-portal-poster.jpg"
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
        />
        <button
          type="button"
          className="p2v-video-toggle"
          aria-label={videoPaused ? copy.videoPlay : copy.videoPause}
          onClick={() => {
            const v = videoRef.current
            if (!v) return
            if (v.paused) {
              v.play().catch(() => {})
              setVideoPaused(false)
            } else {
              v.pause()
              setVideoPaused(true)
            }
          }}
        >
          {videoPaused ? '▶' : '⏸'}
        </button>
      </section>

      {/* 2. BANNERS PROMOCIONAIS (2 horizontais 468x90 responsivos) */}
      <section className="p2v-promo-row" aria-label={copy.promoAria} data-testid="p2v-promo-row">
        {promoSlots.map((slot) => (
          <button
            key={slot.id}
            type="button"
            className="p2v-promo-slot"
            onClick={() => handlePromoClick(slot)}
          >
            <img src={slot.imageUrl} alt={slot.alt} loading="eager" />
            <span className={slot.isSponsored ? 'p2v-promo-tag is-sponsored' : 'p2v-promo-tag'}>
              {slot.isSponsored ? copy.promoSponsoredBadge : copy.promoInstitutionalBadge}
            </span>
          </button>
        ))}
      </section>

      {/* 3. JORNADA DO AVENTUREIRO (4 painéis: 1ª Classe 20, 2ª Classe 40, 3ª Classe 76, Noblesse 75) */}
      <section className="p2v-section" aria-labelledby="p2v-journey-heading" data-testid="p2v-journey">
        <header className="p2v-section-head is-centered">
          <span className="p2v-eyebrow">{copy.journeyEyebrow}</span>
          <h2 id="p2v-journey-heading" className="p2v-heading">{copy.journeyTitle}</h2>
        </header>

        <div className="p2v-journey-grid">
          {JOURNEY_PANELS.map((panel) => (
            <button
              key={panel.id}
              type="button"
              className="p2v-journey-card"
              onClick={() => onNavigate(panel.route)}
            >
              <img src={panel.image} alt={panel.title[lang]} className="p2v-journey-bg" loading="lazy" />
              <div className="p2v-journey-scrim" aria-hidden="true" />
              <div className="p2v-journey-top">
                <span className="p2v-level-badge">{panel.levelBadge[lang]}</span>
                <ItemIcon canonicalId={panel.iconId} iconKey={panel.iconKey} name={panel.title[lang]} size={26} decorative />
              </div>
              <div className="p2v-journey-bottom">
                <h3>{panel.title[lang]}</h3>
                <p>{panel.subtitle[lang]}</p>
                <small>{panel.requirement[lang]}</small>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. CENTRAL DO JOGADOR (3 colunas x 6 opções exatas) */}
      <section className="p2v-section" aria-labelledby="p2v-central-heading" data-testid="p2v-central">
        <header className="p2v-section-head is-centered">
          <span className="p2v-eyebrow">{copy.centralEyebrow}</span>
          <h2 id="p2v-central-heading" className="p2v-heading">{copy.centralTitle}</h2>
        </header>

        <div className="p2v-central-grid">
          {CENTRAL_COLUMNS.map((col) => (
            <div key={col.id} className="p2v-central-col" data-testid={`p2v-col-${col.id}`}>
              <div className="p2v-central-head">
                <img src={col.banner} alt="" aria-hidden="true" loading="lazy" />
                <div className="p2v-central-head-scrim" aria-hidden="true" />
                <h3>{col.title[lang]}</h3>
              </div>
              <ul className="p2v-central-list">
                {col.rows.map((row) => (
                  <li key={`${col.id}-${row.label.en}`}>
                    <button
                      type="button"
                      className="p2v-central-row"
                      onClick={() => onNavigate(row.route)}
                    >
                      <ItemIcon canonicalId={row.iconId} iconKey={row.iconKey} name={row.label[lang]} size={22} decorative />
                      <span className="p2v-central-row-label">{row.label[lang]}</span>
                      <span className="p2v-central-row-arrow" aria-hidden="true">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 5. CONHECIMENTO DE ADEN (Carrossel Editorial + 4 pilares à direita) */}
      <section className="p2v-section" aria-labelledby="p2v-knowledge-heading" data-testid="p2v-knowledge">
        <header className="p2v-section-head is-centered">
          <span className="p2v-eyebrow">{copy.knowledgeEyebrow}</span>
          <h2 id="p2v-knowledge-heading" className="p2v-heading">{copy.knowledgeTitle}</h2>
        </header>

        <div className="p2v-knowledge-grid">
          {/* Carrossel Editorial */}
          <div
            className="p2v-carousel"
            role="region"
            aria-roledescription="carousel"
            aria-label={copy.featuredGuidesTitle}
            data-testid="p2v-carousel"
            onMouseEnter={() => setHoverOrFocusPaused(true)}
            onMouseLeave={() => setHoverOrFocusPaused(false)}
            onFocus={() => setHoverOrFocusPaused(true)}
            onBlur={() => setHoverOrFocusPaused(false)}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null
            }}
            onTouchEnd={(e) => {
              const startX = touchStartXRef.current
              const endX = e.changedTouches[0]?.clientX
              touchStartXRef.current = null
              if (startX === null || endX === undefined) return
              const dx = endX - startX
              if (Math.abs(dx) < 40) return
              setSlideIdx((cur) => (dx < 0 ? (cur + 1) % totalSlides : (cur - 1 + totalSlides) % totalSlides))
            }}
          >
            <div className="p2v-carousel-head">
              <span className="p2v-carousel-label">{copy.featuredGuidesTitle}</span>
              <div className="p2v-carousel-controls">
                <button
                  type="button"
                  className="p2v-car-btn"
                  aria-label={userPaused ? copy.carouselResume : copy.carouselPause}
                  aria-pressed={userPaused}
                  onClick={() => setUserPaused((p) => !p)}
                >
                  {userPaused ? '▶' : '⏸'}
                </button>
                <button
                  type="button"
                  className="p2v-car-btn"
                  aria-label={copy.carouselPrev}
                  onClick={() => setSlideIdx((cur) => (cur - 1 + totalSlides) % totalSlides)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="p2v-car-btn"
                  aria-label={copy.carouselNext}
                  onClick={() => setSlideIdx((cur) => (cur + 1) % totalSlides)}
                >
                  ›
                </button>
              </div>
            </div>

            <div className="p2v-carousel-media">
              <img src={currentSlide.image} alt={currentSlide.title[lang]} loading="eager" />
              <div className="p2v-carousel-media-fade" aria-hidden="true" />
              <span className="p2v-carousel-tag">{currentSlide.tag[lang]}</span>
            </div>

            <div className="p2v-carousel-body">
              <h3>{currentSlide.title[lang]}</h3>
              <p>{currentSlide.description[lang]}</p>
              <div className="p2v-carousel-foot">
                <button
                  type="button"
                  className="p2v-carousel-cta"
                  onClick={() => onNavigate(currentSlide.route)}
                >
                  {copy.readFullGuide} →
                </button>
                <div className="p2v-carousel-dots" role="tablist" aria-label={copy.featuredGuidesTitle}>
                  {carouselSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === slideIdx % totalSlides}
                      aria-label={s.title[lang]}
                      className={idx === slideIdx % totalSlides ? 'p2v-dot is-active' : 'p2v-dot'}
                      onClick={() => setSlideIdx(idx)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 4 Pilares de Conhecimento à direita */}
          <div className="p2v-pillars-stack" data-testid="p2v-pillars">
            {KNOWLEDGE_PILLAR_LINKS.map((pillar) => (
              <button
                key={pillar.id}
                type="button"
                className="p2v-pillar-card"
                onClick={() => onNavigate(pillar.route)}
              >
                <ItemIcon canonicalId={pillar.iconId} iconKey={pillar.iconKey} name={pillar.title[lang]} size={28} decorative />
                <div className="p2v-pillar-text">
                  <strong>{pillar.title[lang]}</strong>
                  <span>{pillar.sub[lang]}</span>
                </div>
                <span className="p2v-pillar-arrow" aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. NOVIDADES — publicações reais com capas, datas e links */}
      <section className="p2v-section" aria-labelledby="p2v-news-heading" data-testid="p2v-news">
        <header className="p2v-section-head">
          <div>
            <span className="p2v-eyebrow">{copy.newsEyebrow}</span>
            <h2 id="p2v-news-heading" className="p2v-heading">{copy.newsTitle}</h2>
          </div>
          <button type="button" className="p2v-link-btn" onClick={() => onNavigate('/community')}>
            {copy.newsAllBtn}
          </button>
        </header>

        <div className="p2v-news-grid">
          {newsCards.map((item) => (
            <article key={item.id} className="p2v-news-card">
              <button type="button" className="p2v-news-trigger" onClick={() => onNavigate(item.route)}>
                <div className="p2v-news-cover">
                  <img src={item.image} alt={item.title} loading="lazy" />
                  <span className="p2v-news-tag">{item.tag}</span>
                </div>
                <div className="p2v-news-body">
                  <time className="p2v-news-date">{formatLocaleDate(locale, item.date)}</time>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                </div>
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 7. COMUNIDADE — faixa compacta (Clans | CPs | Membros | Discord) */}
      <section className="p2v-community-strip" aria-labelledby="p2v-comm-heading" data-testid="p2v-community">
        <div className="p2v-comm-left">
          <span className="p2v-eyebrow">{copy.communityEyebrow}</span>
          <h2 id="p2v-comm-heading">{copy.communityTitle}</h2>
        </div>
        <div className="p2v-comm-links">
          <button type="button" className="p2v-comm-pill" onClick={() => onNavigate('/clan')}>Clans</button>
          <button type="button" className="p2v-comm-pill" onClick={() => onNavigate('/companion')}>CPs</button>
          <button type="button" className="p2v-comm-pill" onClick={() => onNavigate('/community')}>Membros</button>
          <button type="button" className="p2v-comm-pill is-discord" onClick={() => onNavigate('/servers')}>Discord &amp; Servidores</button>
        </div>
      </section>
    </div>
  )
}
