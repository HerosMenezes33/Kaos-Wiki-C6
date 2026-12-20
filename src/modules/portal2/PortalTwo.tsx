import { useEffect, useMemo, useRef, useState } from 'react'
import { Swiper, SwiperSlide, type SwiperRef } from 'swiper/react'
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/navigation'
import {
  Navigation,
  Pagination,
  Autoplay,
  EffectFade,
} from 'swiper/modules'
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

  // Swiper instance (main carousel only)
  const mainSwiperRef = useRef<SwiperRef>(null!)

  // Carousel state
  const [activeSlideIdx, setActiveSlideIdx] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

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
      {/* Camada 01 — Background panorâmico cinemático (Giran Castle Town C6) */}
      <div className="p2v-scenic-backdrop" aria-hidden="true" />

      {/* Camada 02 — Superfície escura semitransparente contínua */}
      <div className="p2v-surface" aria-hidden="true" />

      <div className="p2v-page">
        <h1 className="sr-only">KAOS WIKI — Lineage II Interlude C6</h1>
        {/* Divisor entre vídeo e seções */}
        <hr className="p2v-divider" aria-hidden="true" />

        {/* 1. VÍDEO CINEMATOGRÁFICO (topo, preservado) */}
        <section className="p2v-section" data-testid="p2v-video-section">
          <div className="p2v-video-stage" aria-label={copy.videoAria} data-testid="p2v-video-stage">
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
          </div>
        </section>

        <hr className="p2v-divider" aria-hidden="true" />

        {/* 2. PUBLICIDADE DE SERVIDORES (2 x 468x90 — abaixo do vídeo) */}
        <section className="p2v-section" aria-label={copy.adRowAria} data-testid="p2v-promo-row">
          <div className="p2v-promo-row">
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
          </div>
        </section>

        <hr className="p2v-divider" aria-hidden="true" />

        {/* 3. JORNADA DO AVENTUREIRO (4 cards — composição em camadas) */}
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
                {/* Camada A — background da carta (cenário autêntico) */}
                <img
                  src={panel.image}
                  alt={panel.title[lang]}
                  className="p2v-journey-card-bg"
                  loading="lazy"
                  decoding="async"
                />
                {/* Camada B — foreground recortado (reserva para cutouts autênticos) */}
                <img
                  src={panel.image}
                  alt=""
                  className="p2v-journey-fg"
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                />
                {/* Camada C — scrim de profundidade */}
                <div className="p2v-journey-scrim" aria-hidden="true" />
                {/* Camada D — interface */}
                <div className="p2v-journey-content">
                  <div className="p2v-journey-top">
                    <span className="p2v-level-badge">{panel.levelBadge[lang]}</span>
                    <span className="p2v-journey-icon-frame">
                      <ItemIcon canonicalId={String(panel.iconId)} iconKey={panel.iconKey} name={panel.title[lang]} size={36} decorative />
                    </span>
                  </div>
                  <div className="p2v-journey-bottom">
                    <h3>{panel.title[lang]}</h3>
                    <p>{panel.subtitle[lang]}</p>
                    <small>{panel.requirement[lang]}</small>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <hr className="p2v-divider" aria-hidden="true" />

        {/* 4. CENTRAL DO JOGADOR (3 painéis temáticos, grade 2×3 por painel) */}
        <section className="p2v-section" aria-labelledby="p2v-central-heading" data-testid="p2v-central">
          <header className="p2v-section-head is-centered">
            <span className="p2v-eyebrow">{copy.centralEyebrow}</span>
            <h2 id="p2v-central-heading" className="p2v-heading">{copy.centralTitle}</h2>
          </header>

          <div className="p2v-central-grid">
            {CENTRAL_COLUMNS.map((col) => (
              <div key={col.id} className="p2v-central-col" data-testid={`p2v-col-${col.id}`}>
                <div className="p2v-central-head">
                  <img
                    src={col.banner}
                    alt=""
                    className="p2v-central-head-bg"
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                  />
                  <img
                    src={col.banner}
                    alt=""
                    className="p2v-central-head-fg"
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="p2v-central-head-scrim" aria-hidden="true" />
                  <div className="p2v-central-head-content">
                    <h3>{col.title[lang]}</h3>
                    <p>{col.rows.length} destinos</p>
                  </div>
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
                          <ItemIcon canonicalId={String(row.iconId)} iconKey={row.iconKey} name={row.label[lang]} size={40} decorative />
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

        <hr className="p2v-divider" aria-hidden="true" />

        {/* 5. CONHECIMENTO DE ADEN — carrossel Swiper profissional + cards laterais */}
        <section className="p2v-section" aria-labelledby="p2v-knowledge-heading" data-testid="p2v-knowledge">
          <header className="p2v-section-head is-centered">
            <span className="p2v-eyebrow">{copy.knowledgeEyebrow}</span>
            <h2 id="p2v-knowledge-heading" className="p2v-heading">{copy.knowledgeTitle}</h2>
          </header>

          <div className="p2v-knowledge-grid">
            {/* Carrossel Swiper cinematográfico */}
            <div className="p2v-carousel-shell">
              <div className="p2v-carousel-progress" aria-hidden="true" />
              <Swiper
                modules={[Navigation, Pagination, Autoplay, EffectFade]}
                ref={mainSwiperRef}
                spaceBetween={0}
                slidesPerView={1}
                effect="fade"
                fadeEffect={{
                  crossFade: true,
                }}
                autoplay={{
                  delay: 7000,
                  disableOnInteraction: false,
                  pauseOnMouseEnter: true,
                }}
                speed={700}
                loop={true}
                allowTouchMove={true}
                grabCursor={true}
                watchSlidesProgress={true}
                onSlideChange={(swiper) => {
                  setActiveSlideIdx(swiper.activeIndex)
                  const progressEl = document.querySelector('.p2v-carousel-progress') as HTMLElement | null
                  if (progressEl) {
                    progressEl.classList.remove('is-active')
                    void progressEl.offsetHeight
                    progressEl.classList.add('is-active')
                  }
                }}
                className="p2v-swiper"
              >
                {carouselSlides.map((slide, idx) => (
                  <SwiperSlide key={slide.id} className="p2v-swiper-slide">
                    <img
                      src={slide.image}
                      alt={slide.title[lang]}
                      className="p2v-carousel-bg"
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                    <div className="p2v-carousel-scrim" aria-hidden="true" />
                    <div className="p2v-carousel-content">
                      <span className="p2v-carousel-tag">{slide.tag[lang]}</span>
                      <h3>{slide.title[lang]}</h3>
                      <p>{slide.description[lang]}</p>
                      <div className="p2v-carousel-foot">
                        <button
                          type="button"
                          className="p2v-carousel-cta"
                          onClick={() => onNavigate(slide.route)}
                        >
                          {copy.readFullGuide} →
                        </button>
                      </div>
                    </div>
                  </SwiperSlide>
                ))}

                {/* Setas laterais */}
                <button type="button" className="p2v-car-arrow is-prev" aria-label={copy.carouselPrev} />
                <button type="button" className="p2v-car-arrow is-next" aria-label={copy.carouselNext} />

                {/* Miniaturas clicáveis (thumbs) */}
                <div className="p2v-thumbs-wrap" aria-label={copy.featuredGuidesAria}>
                  <div className="p2v-thumb-list">
                    {carouselSlides.map((slide, idx) => (
                      <button
                        key={`${slide.id}-thumb`}
                        type="button"
                        className={`p2v-thumb-btn${activeSlideIdx === idx ? ' is-active' : ''}`}
                        aria-label={slide.title[lang]}
                        aria-pressed={activeSlideIdx === idx}
                        onClick={() => mainSwiperRef.current?.swiper?.slideTo(idx)}
                      >
                        <img
                          src={slide.image}
                          alt={slide.title[lang]}
                          className="p2v-thumb-img"
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Barra inferior com indicadores + pausa */}
                <div className="p2v-carousel-bottom-nav">
                  <div className="p2v-carousel-dots" role="tablist" aria-label={copy.featuredGuidesAria}>
                    {carouselSlides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === 0}
                        aria-label={s.title[lang]}
                        className="p2v-dot"
                        onClick={() => mainSwiperRef.current?.swiper?.slideTo(idx)}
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
              </Swiper>
            </div>

            {/* 4 Cards pilares temáticos (lado direito) */}
            <div className="p2v-pillars-stack" data-testid="p2v-pillars">
              {KNOWLEDGE_PILLAR_LINKS.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  className="p2v-pillar-card"
                  onClick={() => onNavigate(pillar.route)}
                >
                  <img src={pillar.bg} alt="" aria-hidden="true" className="p2v-pillar-bg" loading="lazy" decoding="async" />
                  <div className="p2v-pillar-scrim" aria-hidden="true" />
                  <span className="p2v-pillar-icon-frame">
                    <ItemIcon canonicalId={String(pillar.iconId)} iconKey={pillar.iconKey} name={pillar.title[lang]} size={36} decorative />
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

        <hr className="p2v-divider" aria-hidden="true" />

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
                    <img src={item.image} alt={item.title} loading="lazy" decoding="async" />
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

        <hr className="p2v-divider" aria-hidden="true" />
      </div>

      {/* 7. COMUNIDADE DE ADEN — seção panorâmica com background independente */}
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
                <img src={card.bg} alt="" aria-hidden="true" className="p2v-comm-card-bg" loading="lazy" decoding="async" />
                <div className="p2v-comm-card-scrim" aria-hidden="true" />
                <div className="p2v-comm-card-content">
                  <span className="p2v-comm-icon-frame">
                    <ItemIcon canonicalId={String(card.iconId)} iconKey={card.iconKey} name={card.title[lang]} size={36} decorative />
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
