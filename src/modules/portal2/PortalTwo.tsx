import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Swiper as SwiperInstance } from 'swiper'
import { Autoplay, EffectFade, Keyboard } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import 'swiper/css/effect-fade'
import {
  fetchPublicSupporters,
  type PublicSponsorBanner,
} from '../../components/supporters/SponsorBanner'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import {
  buildSkillsRaceRoute,
  ClassProgressionStrip,
  computeRaceCounts,
} from '../../components/progression/ClassProgressionStrip'
import { PlayerHubSection } from '../../components/player-hub/PlayerHubSection'
import { RaceSelectionStrip } from '../../components/progression/RaceSelectionStrip'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { resolveShortLang } from '../../lib/heroAndPortalI18n'
import { formatLocaleDate } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  FEED_KIND_LABELS,
  fetchOfficialPublicFeed,
  getFeedPostRoute,
  resolveFeedPostCover,
  type OfficialFeedPost,
} from '../../lib/publicFeedClient'
import {
  fetchApiClasses,
  fetchApiQuests,
  type ApiClassRow,
  type ReconciledQuestSummary,
} from '../../lib/kaosApiClient'
import {
  COMMUNITY_ADEN_CARDS,
  FEATURED_GUIDES,
  KNOWLEDGE_PILLAR_LINKS,
  PORTAL2_COPY,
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

const FEED_EMPTY_COPY = {
  pt: 'Nenhuma publicação oficial disponível no momento. Publique notícias ou patch notes pelo KAOS ADMIN.',
  en: 'No official publications available yet. Publish news or patch notes via KAOS ADMIN.',
  ru: 'Пока нет официальных публикаций. Опубликуйте новости или патчноуты через KAOS ADMIN.',
  es: 'Aún no hay publicaciones oficiales. Publica noticias o patch notes desde KAOS ADMIN.',
} as const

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
  const videoUserPausedRef = useRef(false)
  const [videoPaused, setVideoPaused] = useState(true)
  const [videoError, setVideoError] = useState<string | null>(null)

  // 2 Server advertising slots (468x90), strictly for L2 servers
  const [adSlots, setAdSlots] = useState<[ServerAdSlot, ServerAdSlot]>(EMPTY_AD_SLOTS)
  const trackedImpressionsRef = useRef<Set<number>>(new Set())

  // Swiper editorial carousel (restored from HEAD: 6s autoplay, EffectFade, Keyboard, zero thumbs below)
  const carouselRef = useRef<HTMLDivElement | null>(null)
  const swiperRef = useRef<SwiperInstance | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [inViewport, setInViewport] = useState(true)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  const attemptVideoPlay = useCallback(async () => {
    const v = videoRef.current
    if (!v) return false
    v.muted = true
    v.defaultMuted = true
    v.loop = true
    try {
      await v.play()
      setVideoPaused(v.paused)
      setVideoError(null)
      return !v.paused
    } catch {
      setVideoPaused(true)
      return false
    }
  }, [])

  // Attempt reliable muted autoplay on mount (Chromium, Firefox & WebKit)
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = true
    v.defaultMuted = true
    v.loop = true
    setVideoPaused(v.paused)
    void attemptVideoPlay()
  }, [attemptVideoPlay])

  const [apiFeed, setApiFeed] = useState<OfficialFeedPost[]>([])
  const [feedLoaded, setFeedLoaded] = useState(false)
  const [apiClasses, setApiClasses] = useState<ApiClassRow[]>([])
  const [questCatalog, setQuestCatalog] = useState<ReconciledQuestSummary[]>([])

  // Canonical dynamic counts for Progression & Race Selection strips (shared with /skills)
  useEffect(() => {
    const ctrl = new AbortController()
    fetchApiClasses(ctrl.signal).then((rows) => {
      if (!ctrl.signal.aborted && rows) setApiClasses(rows)
    })
    fetchApiQuests({ limit: 400 }, ctrl.signal).then((res) => {
      if (!ctrl.signal.aborted && res?.items) setQuestCatalog(res.items)
    })
    return () => ctrl.abort()
  }, [])

  const raceCounts = useMemo(() => computeRaceCounts(apiClasses), [apiClasses])

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Suspend autoplay when carousel is outside viewport
  useEffect(() => {
    const el = carouselRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        setInViewport(entries[0]?.isIntersecting ?? true)
      },
      { threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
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

  // Load the 3 most recent published official Feed posts (managed by KAOS ADMIN, zero mock/static fallback)
  useEffect(() => {
    let active = true
    const loadFeed = () => {
      const ctrl = new AbortController()
      fetchOfficialPublicFeed({ limit: 3, signal: ctrl.signal })
        .then((items) => {
          if (!active) return
          setApiFeed(items.slice(0, 3))
          setFeedLoaded(true)
        })
        .catch(() => {
          if (active) setFeedLoaded(true)
        })
      return ctrl
    }
    let ctrl = loadFeed()
    const onRefresh = () => {
      if (document.visibilityState === 'hidden') return
      ctrl.abort()
      ctrl = loadFeed()
    }
    window.addEventListener('focus', onRefresh)
    document.addEventListener('visibilitychange', onRefresh)
    return () => {
      active = false
      ctrl.abort()
      window.removeEventListener('focus', onRefresh)
      document.removeEventListener('visibilitychange', onRefresh)
    }
  }, [])

  const totalSlides = FEATURED_GUIDES.length

  // Sync Swiper autoplay with userPaused, viewport visibility, and prefers-reduced-motion
  useEffect(() => {
    const sw = swiperRef.current
    if (!sw || !sw.autoplay) return
    if (userPaused || !inViewport || prefersReducedMotion) {
      sw.autoplay.stop()
    } else {
      sw.autoplay.start()
    }
  }, [userPaused, inViewport, prefersReducedMotion])

  const newsCards = useMemo(
    () =>
      apiFeed.slice(0, 3).map((item) => ({
        id: `feed-${item.id}`,
        slug: item.slug,
        date: item.published_at || item.updated_at,
        tag: (FEED_KIND_LABELS[item.kind]?.[lang] ?? item.kind).toUpperCase(),
        title: item.title,
        summary: item.summary,
        image: resolveFeedPostCover(item),
        route: getFeedPostRoute(item.slug),
      })),
    [apiFeed, lang],
  )

  const handleAdClick = (slot: ServerAdSlot) => {
    if (slot.sponsorId) trackBannerEvent(slot.sponsorId, 'clicks')
    if (slot.isExternal) {
      window.open(slot.href, '_blank', 'noopener,noreferrer')
    } else {
      onNavigate(slot.href)
    }
  }

  return (
    <div className="module-shell kaos-skills-page is-scenic-hero p2v-root" data-testid="portal-v2-root">
      {/* 1. BACKGROUND GLOBAL — reutiliza integralmente o mecanismo oficial de Classes & Skills (.kaos-scenic-hero) */}
      <header
        className="kaos-scenic-hero"
        aria-label="KAOS WIKI — Interlude C6"
        data-testid="portal2-scenic-hero"
      >
        <h1 className="sr-only">KAOS WIKI — Lineage II Interlude C6</h1>
        <div
          className="kaos-scenic-hero-bg"
          style={{ backgroundImage: "url('/assets/hero-banners/hero-portal2-c6-4k.webp?v=flags14')" }}
          role="img"
          aria-label="KAOS WIKI — Interlude C6 Panoramic Hero"
        />
        <div className="kaos-scenic-hero-fade" aria-hidden="true" />
      </header>

      {/* Container Global Unificado — elimina a sensação de blocos flutuantes e garante continuidade com o Footer */}
      <KaosContentContainer className="p2v-shell-container" data-testid="portal2-global-container">
        <KaosContentSection className="p2v-sec-stage">
          {/* 2. VÍDEO PRINCIPAL — 12–16px abaixo do cabeçalho, preservado intacto */}
          <section className="p2v-video-stage" aria-label={copy.videoAria} data-testid="p2v-video-stage" data-video-error={videoError ?? ''}>
          <video
            ref={videoRef}
            className="p2v-video-media"
            src="/assets/media/kaos-wiki-portal-trailer.mp4"
            poster="/assets/media/kaos-wiki-portal-poster.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onCanPlay={() => {
              const v = videoRef.current
              if (v && v.paused && !videoUserPausedRef.current) {
                void attemptVideoPlay()
              }
            }}
            onPlay={() => {
              setVideoPaused(false)
              setVideoError(null)
            }}
            onPause={() => setVideoPaused(true)}
            onSeeked={() => {
              const v = videoRef.current
              if (v && v.currentTime < 0.25 && v.paused && !videoUserPausedRef.current) {
                void attemptVideoPlay()
              }
            }}
            onEnded={() => {
              const v = videoRef.current
              if (!v || videoUserPausedRef.current) return
              if (v.paused) {
                v.currentTime = 0
                void attemptVideoPlay()
              }
            }}
            onError={() => {
              const code = videoRef.current?.error?.code ?? 'unknown'
              setVideoError(`media-error-${code}`)
              setVideoPaused(true)
            }}
          />
          <button
            type="button"
            className="p2v-video-toggle"
            data-testid="p2v-video-toggle"
            aria-label={videoPaused ? copy.videoPlay : copy.videoPause}
            aria-pressed={videoPaused}
            onClick={() => {
              const v = videoRef.current
              if (!v) return
              if (v.paused) {
                videoUserPausedRef.current = false
                void attemptVideoPlay()
              } else {
                videoUserPausedRef.current = true
                v.pause()
              }
            }}
          >
            {videoPaused ? '▶' : '⏸'}
          </button>
        </section>

        {/* 3. BANNERS PUBLICITÁRIOS — 2 x 468x90 (16px abaixo do vídeo, 24px acima da Central) */}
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
        </KaosContentSection>

        {/* 4. JORNADA DO AVENTUREIRO — Progressão (5 acessos) + Seleção de Raças (6 cards) acima da Central do Jogador */}
        <KaosContentSection className="p2v-sec-block">
          <section className="p2v-section" aria-labelledby="p2v-journey-heading" data-testid="p2v-journey">
            <header className="p2v-section-head is-centered">
              <h2 id="p2v-journey-heading" className="p2v-heading">{copy.journeyTitle}</h2>
            </header>

            <div className="p2v-journey-compact-stack">
              <ClassProgressionStrip
                questCatalog={questCatalog}
                lang={lang}
                onNavigate={onNavigate}
                testId="p2v-progression-strip"
              />
              <RaceSelectionStrip
                activeRace={null}
                raceCounts={raceCounts}
                lang={lang}
                onSelect={(raceId) => onNavigate(buildSkillsRaceRoute(raceId))}
                testId="p2v-race-strip"
              />
            </div>
          </section>
        </KaosContentSection>

        {/* 5. CENTRAL DO JOGADOR — REDESIGN MEDIEVAL RETRO RPG (6 categorias 3×2 · tiles 4×2) */}
        <KaosContentSection className="p2v-sec-block">
          <PlayerHubSection
            lang={lang}
            eyebrow={copy.centralEyebrow}
            title={copy.centralTitle}
            subtitle={copy.centralSubtitle}
            onNavigate={onNavigate}
          />
        </KaosContentSection>

        {/* 6. CONHECIMENTO DE ADEN — 65% Carrossel (sem miniaturas abaixo) / 35% 4 Pilares mesma altura */}
        <KaosContentSection className="p2v-sec-block">
          <section className="p2v-section" aria-labelledby="p2v-knowledge-heading" data-testid="p2v-knowledge">
          <header className="p2v-section-head is-centered">
            <span className="p2v-eyebrow">{copy.knowledgeEyebrow}</span>
            <h2 id="p2v-knowledge-heading" className="p2v-heading">{copy.knowledgeTitle}</h2>
          </header>

          <div className="p2v-knowledge-grid">
            <div
              ref={carouselRef}
              className="p2v-carousel"
              role="region"
              aria-roledescription="carousel"
              aria-label={copy.featuredGuidesAria}
              data-testid="p2v-carousel"
              data-active-slide={slideIdx}
            >
              <Swiper
                className="p2v-swiper"
                modules={[Autoplay, EffectFade, Keyboard]}
                effect="fade"
                fadeEffect={{ crossFade: true }}
                speed={420}
                loop
                keyboard={{ enabled: true }}
                autoplay={
                  prefersReducedMotion
                    ? false
                    : { delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true }
                }
                onSwiper={(sw) => {
                  swiperRef.current = sw
                  if (userPaused || !inViewport || prefersReducedMotion) {
                    sw.autoplay?.stop()
                  }
                }}
                onSlideChange={(sw) => setSlideIdx(sw.realIndex)}
              >
                {FEATURED_GUIDES.map((slide, idx) => (
                  <SwiperSlide key={slide.id} className="p2v-swiper-slide">
                    <img
                      src={slide.image}
                      alt={slide.title[lang]}
                      className="p2v-carousel-bg"
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                    <div className="p2v-carousel-scrim" aria-hidden="true" />
                    <div className="p2v-carousel-overlay">
                      <span className="p2v-carousel-tag">{slide.tag[lang]}</span>
                      <h3>{slide.title[lang]}</h3>
                      <p>{slide.description[lang]}</p>

                      <div className="p2v-carousel-foot">
                        <button
                          type="button"
                          className="p2v-carousel-cta"
                          data-testid={`p2v-slide-cta-${slide.id}`}
                          onClick={() => onNavigate(slide.route)}
                        >
                          {copy.readFullGuide} →
                        </button>
                      </div>
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>

              <button
                type="button"
                className="p2v-car-arrow is-prev"
                data-testid="p2v-car-prev"
                aria-label={copy.carouselPrev}
                onClick={() => swiperRef.current?.slidePrev()}
              >
                ‹
              </button>
              <button
                type="button"
                className="p2v-car-arrow is-next"
                data-testid="p2v-car-next"
                aria-label={copy.carouselNext}
                onClick={() => swiperRef.current?.slideNext()}
              >
                ›
              </button>

              <div className="p2v-carousel-bottom-nav is-floating">
                <div className="p2v-carousel-dots" role="tablist" aria-label={copy.featuredGuidesAria}>
                  {FEATURED_GUIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      data-testid={`p2v-dot-${idx}`}
                      aria-selected={idx === slideIdx % totalSlides}
                      aria-label={s.title[lang]}
                      className={idx === slideIdx % totalSlides ? 'p2v-dot is-active' : 'p2v-dot'}
                      onClick={() => swiperRef.current?.slideToLoop(idx)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="p2v-car-pause"
                  data-testid="p2v-car-pause"
                  aria-label={userPaused ? copy.carouselResume : copy.carouselPause}
                  aria-pressed={userPaused}
                  onClick={() => setUserPaused((p) => !p)}
                >
                  {userPaused ? '▶' : '⏸'}
                </button>
              </div>
            </div>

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
                    <ItemIcon canonicalId={String(pillar.iconId)} iconKey={pillar.iconKey} name={pillar.title[lang]} size={36} decorative />
                  </span>
                  <div className="p2v-pillar-text">
                    <strong>{pillar.title[lang]}</strong>
                    <span>{pillar.sub[lang]}</span>
                  </div>
                  <span className="p2v-pillar-arrow" aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          </div>
          </section>
        </KaosContentSection>

        {/* 7. NOVIDADES DO PORTAL */}
        <KaosContentSection className="p2v-sec-block">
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

          {newsCards.length > 0 ? (
            <div className="p2v-news-grid" data-testid="p2v-news-grid">
              {newsCards.map((item) => (
                <article key={item.id} className="p2v-news-card" data-post-slug={item.slug}>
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
          ) : feedLoaded ? (
            <p className="p2v-section-sub" data-testid="p2v-news-empty" style={{ textAlign: 'center', padding: '18px 0' }}>
              {FEED_EMPTY_COPY[lang]}
            </p>
          ) : null}
          </section>
        </KaosContentSection>

        {/* 8. COMUNIDADE DE ADEN — integrada diretamente ao container global */}
        <KaosContentSection className="p2v-sec-community" flush>
          <section className="p2v-community-panel" aria-labelledby="p2v-comm-heading" data-testid="p2v-community">
          <div className="p2v-community-bg" aria-hidden="true" />
          <div className="p2v-community-inner">
            <header className="p2v-section-head is-centered">
              <span className="p2v-eyebrow">{copy.communityEyebrow}</span>
              <h2 id="p2v-comm-heading" className="p2v-heading">{copy.communityTitle}</h2>
              <p className="p2v-section-sub">{copy.communitySubtitle}</p>
            </header>

            <div className="p2v-comm-grid">
              {COMMUNITY_ADEN_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className={`p2v-comm-card accent-${card.accent}`}
                  onClick={() => onNavigate(card.route)}
                >
                  <img src={card.bg} alt="" aria-hidden="true" className="p2v-comm-card-bg" loading="lazy" />
                  <div className="p2v-comm-card-scrim" aria-hidden="true" />
                  <div className="p2v-comm-card-content">
                    <div className="p2v-comm-card-top">
                      <span className="p2v-comm-icon-frame">
                        <ItemIcon canonicalId={String(card.iconId)} iconKey={card.iconKey} name={card.title[lang]} size={36} decorative />
                      </span>
                      <span className="p2v-comm-kicker">{card.kicker[lang]}</span>
                    </div>
                    <div className="p2v-comm-card-bottom">
                      <h3>{card.title[lang]}</h3>
                      <p>{card.desc[lang]}</p>
                      <span className="p2v-comm-cta">{card.cta[lang]}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
          </section>
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
