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
  COMMUNITY_ADEN_CARDS,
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

interface ServerAdSlot {
  slotKey: 'portal2_promo_1' | 'portal2_promo_2'
  sponsorId?: number
  imageUrl: string
  alt: string
  href: string
  isExternal: boolean
  isActiveAd: boolean
}

const EMPTY_AD_SLOTS: [ServerAdSlot, ServerAdSlot] = [
  {
    slotKey: 'portal2_promo_1',
    imageUrl: '/assets/portal2/ad-slot-bg-01.webp',
    alt: 'Anuncie seu servidor Lineage II Interlude C6',
    href: '/servers',
    isExternal: false,
    isActiveAd: false,
  },
  {
    slotKey: 'portal2_promo_2',
    imageUrl: '/assets/portal2/ad-slot-bg-02.webp',
    alt: 'Anuncie seu servidor Lineage II Interlude C6',
    href: '/servers',
    isExternal: false,
    isActiveAd: false,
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

  // 2 Server advertising slots (468x90), strictly for L2 servers
  const [adSlots, setAdSlots] = useState<[ServerAdSlot, ServerAdSlot]>(EMPTY_AD_SLOTS)
  const trackedImpressionsRef = useRef<Set<number>>(new Set())

  // Full-bleed editorial carousel
  const [slideIdx, setSlideIdx] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hoverOrFocusPaused, setHoverOrFocusPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const touchStartXRef = useRef<number | null>(null)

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

  // Load real active server ads from Admin (/api/v1/supporters)
  useEffect(() => {
    let active = true
    void fetchPublicSupporters().then((payload) => {
      if (!active || !payload?.banners?.length) return
      const pickSlot = (slotKey: 'portal2_promo_1' | 'portal2_promo_2', fallback: ServerAdSlot): ServerAdSlot => {
        const match: PublicSponsorBanner | undefined = payload.banners.find((b) => b.placement === slotKey)
        if (!match) return fallback
        if (!trackedImpressionsRef.current.has(match.id)) {
          trackedImpressionsRef.current.add(match.id)
          trackBannerEvent(match.id, 'impressions')
        }
        return {
          slotKey,
          sponsorId: match.id,
          imageUrl: match.imageUrl,
          alt: match.altText || match.title,
          href: match.targetUrl,
          isExternal: /^https?:\/\//i.test(match.targetUrl),
          isActiveAd: true,
        }
      }
      setAdSlots([
        pickSlot('portal2_promo_1', EMPTY_AD_SLOTS[0]),
        pickSlot('portal2_promo_2', EMPTY_AD_SLOTS[1]),
      ])
    })
    return () => {
      active = false
    }
  }, [])

  // Load real non-test public feed posts
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/v1/public/feed', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { items?: PublicFeedItem[] } | null) => {
        const realItems = (json?.items ?? []).filter(
          (it) => !/^Patch Note Live \d{10,}/i.test(it.title || ''),
        )
        if (realItems.length > 0) setApiFeed(realItems.slice(0, 3))
      })
      .catch(() => {
        // Fallback to verified releases
      })
    return () => ctrl.abort()
  }, [])

  const carouselSlides = FEATURED_GUIDES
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

  const handleAdClick = (slot: ServerAdSlot) => {
    if (slot.sponsorId) trackBannerEvent(slot.sponsorId, 'clicks')
    if (slot.isExternal) {
      window.open(slot.href, '_blank', 'noopener,noreferrer')
    } else {
      onNavigate(slot.href)
    }
  }

  return (
    <div className="p2v-shell" data-testid="portal-v2-root">
      {/* Background panorâmico real Lineage II Interlude C6 (Giran Castle Town) */}
      <div className="p2v-scenic-backdrop" aria-hidden="true" />

      <div className="p2v-page">
        {/* 1. VÍDEO ORIGINAL — limpo, sem texto/pesquisa/CTA sobreposto */}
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

        {/* 2. BANNERS PUBLICITÁRIOS DE SERVIDORES (2 x 468x90 — sem textos institucionais sobre artes ativas) */}
        <section className="p2v-promo-row" aria-label={copy.adRowAria} data-testid="p2v-promo-row">
          {adSlots.map((slot) => (
            <button
              key={slot.slotKey}
              type="button"
              className={slot.isActiveAd ? 'p2v-promo-slot is-live-ad' : 'p2v-promo-slot is-empty-ad'}
              onClick={() => handleAdClick(slot)}
            >
              <img src={slot.imageUrl} alt={slot.alt} loading="eager" />
              {!slot.isActiveAd && (
                <span className="p2v-ad-placeholder-overlay">
                  <span className="p2v-ad-placeholder-badge">{copy.adBadge}</span>
                  <strong>{copy.adEmptyTitle}</strong>
                  <small>{copy.adEmptySub}</small>
                </span>
              )}
            </button>
          ))}
        </section>

        {/* 3. JORNADA DO AVENTUREIRO (4 cards autênticos Lineage II C6) */}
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
                  <span className="p2v-journey-icon-frame">
                    <ItemIcon canonicalId={panel.iconId} iconKey={panel.iconKey} name={panel.title[lang]} size={36} decorative />
                  </span>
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

        {/* 4. CENTRAL DO JOGADOR (3 colunas x 6 linhas — cabeçalhos 132px + ícones 38px) */}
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
                        <span className="p2v-central-icon-wrap">
                          <ItemIcon canonicalId={row.iconId} iconKey={row.iconKey} name={row.label[lang]} size={38} decorative />
                        </span>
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

        {/* 5. CONHECIMENTO DE ADEN (Carrossel full-bleed cinematográfico + 4 cards temáticos) */}
        <section className="p2v-section" aria-labelledby="p2v-knowledge-heading" data-testid="p2v-knowledge">
          <header className="p2v-section-head is-centered">
            <span className="p2v-eyebrow">{copy.knowledgeEyebrow}</span>
            <h2 id="p2v-knowledge-heading" className="p2v-heading">{copy.knowledgeTitle}</h2>
          </header>

          <div className="p2v-knowledge-grid">
            {/* Carrossel Cinematográfico Full-Bleed (sem barra superior) */}
            <div
              className="p2v-carousel"
              role="region"
              aria-roledescription="carousel"
              aria-label={copy.featuredGuidesAria}
              tabIndex={0}
              data-testid="p2v-carousel"
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  setSlideIdx((cur) => (cur - 1 + totalSlides) % totalSlides)
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  setSlideIdx((cur) => (cur + 1) % totalSlides)
                }
              }}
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
              <img
                key={currentSlide.id}
                src={currentSlide.image}
                alt={currentSlide.title[lang]}
                className="p2v-carousel-bg"
                loading="eager"
              />
              <div className="p2v-carousel-scrim" aria-hidden="true" />

              {/* Setas laterais centralizadas */}
              <button
                type="button"
                className="p2v-car-arrow is-prev"
                aria-label={copy.carouselPrev}
                onClick={() => setSlideIdx((cur) => (cur - 1 + totalSlides) % totalSlides)}
              >
                ‹
              </button>
              <button
                type="button"
                className="p2v-car-arrow is-next"
                aria-label={copy.carouselNext}
                onClick={() => setSlideIdx((cur) => (cur + 1) % totalSlides)}
              >
                ›
              </button>

              {/* Conteúdo integrado à imagem */}
              <div className="p2v-carousel-overlay">
                <span className="p2v-carousel-tag">{currentSlide.tag[lang]}</span>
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

                  <div className="p2v-carousel-bottom-nav">
                    <div className="p2v-carousel-dots" role="tablist" aria-label={copy.featuredGuidesAria}>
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
                    <button
                      type="button"
                      className="p2v-car-pause"
                      aria-label={userPaused ? copy.carouselResume : copy.carouselPause}
                      aria-pressed={userPaused}
                      onClick={() => setUserPaused((p) => !p)}
                    >
                      {userPaused ? '▶' : '⏸'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Categorias de Conhecimento com backgrounds temáticos translúcidos */}
            <div className="p2v-pillars-stack" data-testid="p2v-pillars">
              {KNOWLEDGE_PILLAR_LINKS.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  className="p2v-pillar-card"
                  onClick={() => onNavigate(pillar.route)}
                >
                  <img src={pillar.bg} alt="" aria-hidden="true" className="p2v-pillar-bg" loading="lazy" />
                  <div className="p2v-pillar-scrim" aria-hidden="true" />
                  <span className="p2v-pillar-icon-frame">
                    <ItemIcon canonicalId={pillar.iconId} iconKey={pillar.iconKey} name={pillar.title[lang]} size={38} decorative />
                  </span>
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

        {/* 6. NOVIDADES DO PORTAL */}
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
                    <div className="p2v-news-cover-fade" aria-hidden="true" />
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
      </div>

      {/* 7. COMUNIDADE DE ADEN — seção panorâmica integrada ao encerramento/footer */}
      <section className="p2v-community-realm" aria-labelledby="p2v-comm-heading" data-testid="p2v-community">
        <div className="p2v-community-bg" aria-hidden="true" />
        <div className="p2v-community-inner">
          <header className="p2v-section-head is-centered">
            <span className="p2v-eyebrow">{copy.communityEyebrow}</span>
            <h2 id="p2v-comm-heading" className="p2v-heading">{copy.communityTitle}</h2>
            <p className="p2v-comm-subtitle">{copy.communitySubtitle}</p>
          </header>

          <div className="p2v-comm-grid">
            {COMMUNITY_ADEN_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                className="p2v-comm-card"
                onClick={() => onNavigate(card.route)}
              >
                <img src={card.bg} alt="" aria-hidden="true" className="p2v-comm-card-bg" loading="lazy" />
                <div className="p2v-comm-card-scrim" aria-hidden="true" />
                <div className="p2v-comm-card-content">
                  <span className="p2v-comm-icon-frame">
                    <ItemIcon canonicalId={card.iconId} iconKey={card.iconKey} name={card.title[lang]} size={38} decorative />
                  </span>
                  <h3>{card.title[lang]}</h3>
                  <p>{card.desc[lang]}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
