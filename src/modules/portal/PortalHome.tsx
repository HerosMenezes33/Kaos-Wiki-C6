import { useEffect, useMemo, useRef, useState } from 'react'
import { SponsorPlacement } from '../../components/supporters/SponsorBanner'
import { PORTAL_SEMANTIC_MEDIA } from '../../data/portalSemanticMedia'
import { isCampaignVisibleNow, loadEditorialState } from '../../lib/editorialStore'
import { PORTAL_CARDS_COPY, resolveShortLang } from '../../lib/heroAndPortalI18n'
import { formatLocaleDate } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  fetchKaosApiCounts,
  type KaosApiCounts,
} from '../../lib/kaosApiClient'

interface PortalHomeProps {
  onNavigate: (to: string) => void
}

const OFFLINE_FALLBACK_COUNTS = {
  monsters: 121,
  armorSets: 46,
  armorSetPieces: 201,
  mechanicsArticles: 129,
  items: 1259,
  classes: 89,
} as const

export function PortalHome({ onNavigate }: PortalHomeProps) {
  const { locale, t } = useI18n()
  const [liveCounts, setLiveCounts] = useState<KaosApiCounts | null>(null)
  const [countsStatus, setCountsStatus] = useState<'loading' | 'live' | 'offline'>('loading')
  const [videoPaused, setVideoPaused] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const editorial = useMemo(() => loadEditorialState(), [])

  useEffect(() => {
    const ctrl = new AbortController()
    fetchKaosApiCounts(ctrl.signal).then((c) => {
      if (c) {
        setLiveCounts(c)
        setCountsStatus('live')
      } else if (!ctrl.signal.aborted) {
        setCountsStatus('offline')
      }
    })
    return () => ctrl.abort()
  }, [])

  const publishedPosts = useMemo(
    () =>
      editorial.posts
        .filter((p) => p.status === 'published')
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt)),
    [editorial.posts],
  )

  const activeSponsored = useMemo(
    () =>
      editorial.featureFlags.sponsoredServers && editorial.hero.showSponsoredSection
        ? editorial.sponsored.filter((c) => isCampaignVisibleNow(c)).sort((a, b) => a.priority - b.priority)
        : [],
    [editorial],
  )

  const lang = resolveShortLang(locale)
  const pCopy = PORTAL_CARDS_COPY[lang]
  const fmt = (n: number) => n.toLocaleString(locale)
  const offlineSuffix = countsStatus === 'offline' ? pCopy.offlineSuffix : ''
  const setPiecesLocalCount = OFFLINE_FALLBACK_COUNTS.armorSetPieces

  const moduleCards: Array<{
    id: string
    title: string
    eyebrow: string
    metric: string
    description: string
    route: string
    art: string
    artPosition?: string
    accent: string
  }> = [
    {
      id: 'quests',
      title: t('nav.quests'),
      eyebrow: pCopy.questsEyebrow,
      metric: liveCounts
        ? pCopy.questsMetric(fmt(liveCounts.quests), fmt(liveCounts.questsTotalSteps ?? 0))
        : countsStatus === 'loading'
          ? pCopy.loadingCatalog
          : pCopy.offlineCatalog,
      description: pCopy.questsDesc,
      route: '/quests',
      art: PORTAL_SEMANTIC_MEDIA.quests.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.quests.artPosition,
      accent: 'cyan',
    },
    {
      id: 'monsters',
      title: t('nav.monsters'),
      eyebrow: pCopy.monstersEyebrow,
      metric: liveCounts
        ? pCopy.monstersMetric(fmt(liveCounts.monsters), fmt(liveCounts.dropsAndSpoils))
        : `${fmt(OFFLINE_FALLBACK_COUNTS.monsters)} · ${t('nav.monsters')}${offlineSuffix}`,
      description: pCopy.monstersDesc,
      route: '/monsters',
      art: PORTAL_SEMANTIC_MEDIA.monsters.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.monsters.artPosition,
      accent: 'blue',
    },
    {
      id: 'sets',
      title: t('nav.sets'),
      eyebrow: pCopy.setsEyebrow,
      metric: liveCounts
        ? pCopy.setsMetric(fmt(liveCounts.armorSets), fmt(liveCounts.armorSetPieces ?? setPiecesLocalCount))
        : pCopy.setsMetric(fmt(OFFLINE_FALLBACK_COUNTS.armorSets), fmt(setPiecesLocalCount)) + offlineSuffix,
      description: pCopy.setsDesc,
      route: '/sets',
      art: PORTAL_SEMANTIC_MEDIA.sets.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.sets.artPosition,
      accent: 'cyan',
    },
    {
      id: 'mechanics',
      title: t('nav.mechanics'),
      eyebrow: pCopy.mechanicsEyebrow,
      metric: liveCounts
        ? pCopy.mechanicsMetric(fmt(liveCounts.mechanicsArticles ?? OFFLINE_FALLBACK_COUNTS.mechanicsArticles), fmt(liveCounts.calculatorsCount ?? 3))
        : pCopy.mechanicsMetric(fmt(OFFLINE_FALLBACK_COUNTS.mechanicsArticles), '3') + offlineSuffix,
      description: pCopy.mechanicsDesc,
      route: '/mechanics',
      art: PORTAL_SEMANTIC_MEDIA.mechanics.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.mechanics.artPosition,
      accent: 'cyan',
    },
    {
      id: 'items',
      title: t('nav.encyclopedia'),
      eyebrow: pCopy.itemsEyebrow,
      metric: liveCounts
        ? pCopy.itemsMetric(fmt(liveCounts.items), fmt(liveCounts.monsters))
        : `${fmt(OFFLINE_FALLBACK_COUNTS.items)} · ${t('nav.items')}${offlineSuffix}`,
      description: t('nav.encyclopediaDesc'),
      route: '/items',
      art: PORTAL_SEMANTIC_MEDIA.items.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.items.artPosition,
      accent: 'slate',
    },
    {
      id: 'professions',
      title: t('nav.skills'),
      eyebrow: pCopy.skillsEyebrow,
      metric: liveCounts
        ? pCopy.skillsMetric(fmt(liveCounts.classes), fmt(liveCounts.playableSkills ?? liveCounts.uniqueSkills))
        : `${fmt(OFFLINE_FALLBACK_COUNTS.classes)} · ${t('nav.skills')}${offlineSuffix}`,
      description: pCopy.skillsDesc,
      route: '/skills',
      art: PORTAL_SEMANTIC_MEDIA.professions.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.professions.artPosition,
      accent: 'blue',
    },
    {
      id: 'workshop',
      title: t('nav.workshop'),
      eyebrow: pCopy.workshopEyebrow,
      metric: liveCounts
        ? pCopy.workshopMetric(fmt(liveCounts.recipes))
        : `Craft Workshop${offlineSuffix}`,
      description: pCopy.workshopDesc,
      route: '/workshop',
      art: PORTAL_SEMANTIC_MEDIA.workshop.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.workshop.artPosition,
      accent: 'gold',
    },
    {
      id: 'simulator',
      title: t('nav.simulator'),
      eyebrow: pCopy.simulatorEyebrow,
      metric: pCopy.simulatorMetric,
      description: pCopy.simulatorDesc,
      route: '/simulator',
      art: PORTAL_SEMANTIC_MEDIA.simulator.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.simulator.artPosition,
      accent: 'cyan',
    },
    {
      id: 'subclass',
      title: 'Subclass',
      eyebrow: pCopy.subclassEyebrow,
      metric: 'Fate’s Whisper · Mimir’s Elixir',
      description: pCopy.subclassDesc,
      route: '/quests/fate-s-whisper',
      art: PORTAL_SEMANTIC_MEDIA.subclass.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.subclass.artPosition,
      accent: 'gold',
    },
    {
      id: 'noblesse',
      title: 'Noblesse',
      eyebrow: pCopy.noblesseEyebrow,
      metric: 'Possessor of a Precious Soul · Barakiel',
      description: pCopy.noblesseDesc,
      route: '/quests/noblesse',
      art: PORTAL_SEMANTIC_MEDIA.noblesse.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.noblesse.artPosition,
      accent: 'gold',
    },
    {
      id: 'map',
      title: t('nav.map'),
      eyebrow: pCopy.mapEyebrow,
      metric: liveCounts
        ? `${fmt(liveCounts.locations)} · ${fmt(liveCounts.spawns)} spawns`
        : pCopy.mapMetric,
      description: pCopy.mapDesc,
      route: '/map',
      art: PORTAL_SEMANTIC_MEDIA.map.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.map.artPosition,
      accent: 'blue',
    },
    {
      id: 'servers',
      title: t('nav.servers'),
      eyebrow: pCopy.serversEyebrow,
      metric: pCopy.serversMetric,
      description: pCopy.serversDesc,
      route: '/servers',
      art: PORTAL_SEMANTIC_MEDIA.servers.art,
      artPosition: PORTAL_SEMANTIC_MEDIA.servers.artPosition,
      accent: 'crimson',
    },
  ]

  return (
    <div className="portal-page is-scenic-hero" id="catalogo">
      <header
        className="kaos-scenic-hero is-portal-dion"
        aria-label="KAOS WIKI — Interlude C6"
        data-testid="portal-scenic-hero"
      >
        <h1 className="sr-only">KAOS WIKI — INTERLUDE C6</h1>
        <div
          className="kaos-scenic-hero-bg is-portal-dion"
          style={{ backgroundImage: "url('/assets/hero-banners/hero-portal-dion-c6.webp')" }}
          role="img"
          aria-label="KAOS WIKI — Interlude C6 (Dion Castle Town Panorama)"
        />
        <div className="kaos-scenic-hero-fade is-portal-dion" aria-hidden="true" />
      </header>

      <div className="portal-scenic-body">
        <section className="portal-video-hero" aria-label="Apresentação KAOS WIKI" data-testid="portal-video-hero">
          <video
            ref={videoRef}
            className="portal-video-hero-media"
            src="/assets/media/kaos-wiki-portal-trailer.mp4"
            poster="/assets/media/kaos-wiki-portal-poster.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
          <div className="portal-video-hero-controls">
            <button
              type="button"
              className="portal-video-ctrl-btn"
              aria-label={videoPaused ? 'Reproduzir vídeo' : 'Pausar vídeo'}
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
              {videoPaused ? '▶ Reproduzir' : '⏸ Pausar'}
            </button>
          </div>
        </section>

      <section className="portal-section" aria-labelledby="portal-modules-heading">
        <header className="portal-section-head">
          <div>
            <span className="eyebrow">{t('portal.modulesEyebrow')}</span>
            <h3 id="portal-modules-heading">{t('portal.modulesTitle')}</h3>
          </div>
        </header>

        <div className="portal-cards-grid">
          {moduleCards.map((card) => (
            <button
              key={card.id}
              type="button"
              className={`portal-card accent-${card.accent} has-art`}
              onClick={() => onNavigate(card.route)}
            >
              <div className="portal-card-media">
                <img
                  src={card.art}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  style={card.artPosition ? { objectPosition: card.artPosition } : undefined}
                />
                <div className="portal-card-media-fade" aria-hidden="true" />
              </div>
              <div className="portal-card-body">
                <span className="portal-card-eyebrow">{card.eyebrow}</span>
                <h4>{card.title}</h4>
                <p>{card.description}</p>
                <div className="portal-card-footer">
                  <span className="portal-card-metric">{card.metric}</span>
                  <span className="portal-card-arrow" aria-hidden="true">→</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {editorial.featureFlags.editorialFeed && editorial.hero.showEditorialFeed && publishedPosts.length > 0 && (
        <section className="portal-section" aria-labelledby="portal-editorial-heading">
          <header className="portal-section-head">
            <div>
              <span className="eyebrow">{t('portal.editorialEyebrow')}</span>
              <h3 id="portal-editorial-heading">{t('portal.editorialTitle')}</h3>
            </div>
          </header>
          <div className="companion-grid">
            {publishedPosts.map((post) => (
              <article key={post.id} className="l2-window-box">
                <div className="opp-head">
                  <span className="hit-kind">{post.originLabel}</span>
                  <span className="set-type-tag">{post.chronicle}</span>
                  <small>{formatLocaleDate(locale, post.publishedAt)}</small>
                </div>
                <h4 style={{ margin: '2px 0', color: 'var(--text-primary)', textTransform: 'none', fontSize: 15 }}>
                  {post.title[locale] ?? post.title['pt-BR']}
                </h4>
                <p className="window-note" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  {post.summary[locale] ?? post.summary['pt-BR']}
                </p>
                <p className="window-note">{post.body[locale] ?? post.body['pt-BR']}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeSponsored.length > 0 && (
        <section className="portal-section" aria-labelledby="portal-sponsored-heading">
          <header className="portal-section-head">
            <div>
              <span className="eyebrow">{t('portal.sponsoredEyebrow')}</span>
              <h3 id="portal-sponsored-heading">{t('portal.sponsoredTitle')}</h3>
            </div>
            <p className="portal-section-note">{t('portal.sponsoredDisclaimer')}</p>
          </header>
          <div className="companion-grid">
            {activeSponsored.map((camp) => (
              <article key={camp.id} className="l2-window-box highlight-desired">
                <div className="opp-head">
                  <span className="kaos-badge subtle">{t('portal.sponsoredBadge')}</span>
                  <span className="hit-kind">{camp.chronicle}</span>
                  <strong>{camp.serverName}</strong>
                </div>
                <p className="window-note">{camp.description[locale] ?? camp.description['pt-BR']}</p>
                <small>{camp.rates}</small>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Active sponsor slot — renders null (0px height) when no campaign is active */}
      <SponsorPlacement placement="portal_mid" page="/portal" />

      <footer className="portal-footer">
        <span>{t('footer.note')}</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="pill" onClick={() => onNavigate('/servers')}>{t('nav.servers')}</button>
          <button type="button" className="pill" onClick={() => onNavigate('/search')}>{t('nav.search')}</button>
        </div>
      </footer>
      </div>
    </div>
  )
}
