import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ContextualShowcase } from '../../components/ContextualShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { GlobalFilterButton } from '../../components/GlobalFilterButton'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  GlobalCommentSection,
  GlobalForm,
  GlobalFormButton,
  GlobalFormField,
  GlobalSelect,
  GlobalTextarea,
} from '../../components/forms'
import {
  fetchPublicSupportersDetailed,
  isSafePublicUrl,
  SponsorPlacement,
  type PublicSponsorClan,
  type PublicSponsorServer,
} from '../../components/supporters/SponsorBanner'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { resolveShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { useKaosIdentity } from '../../lib/identityContext'
import {
  classifyRateBucket,
  formatReliableCountdown,
  LANG_FLAG_META,
  normalizeSearchText,
  parseLaunchBucket,
  SERVER_PORTAL_SHOWCASE_ITEMS,
  SERVERS_PORTAL_COPY,
  type LaunchBucket,
  type ServersPortalTab,
} from './serversPortalI18n'
import './servers-portal.css'

interface ServersDirectoryProps {
  selectedSlug?: string
  onNavigate?: (to: string) => void
}

const TAB_ICONS: Record<ServersPortalTab, { id: number; iconKey: string }> = {
  all: { id: 57, iconKey: 'etc_pouch_brown_i00' },
  servers: { id: 3874, iconKey: 'etc_crystal_ball_blue_i00' },
  launches: { id: 1467, iconKey: 'etc_spirit_bullet_gold_i00' },
  clans: { id: 3870, iconKey: 'etc_crest_red_i00' },
  recruitment: { id: 6373, iconKey: 'armor_t88_u_i00' },
  partnerships: { id: 5575, iconKey: 'etc_ancient_adena_i00' },
}

export function ServersDirectory({ selectedSlug, onNavigate }: ServersDirectoryProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const copy = SERVERS_PORTAL_COPY[lang]
  const { user: kaosUser, requestAuth } = useKaosIdentity()

  const [servers, setServers] = useState<PublicSponsorServer[]>([])
  const [clans, setClans] = useState<PublicSponsorClan[]>([])
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ServersPortalTab>('all')
  const [query, setQuery] = useState('')

  // Contextual server filters
  const [rateFilter, setRateFilter] = useState<string>('all')
  const [modalityFilter, setModalityFilter] = useState<string>('all')
  const [regionFilter, setRegionFilter] = useState<string>('all')
  const [langFilter, setLangFilter] = useState<string>('all')
  const [launchFilter, setLaunchFilter] = useState<'all' | LaunchBucket>('all')
  const [partnersOnly, setPartnersOnly] = useState(false)
  const [featuredOnly, setFeaturedOnly] = useState(false)

  // Featured servers 12s carousel state
  const [featIdx, setFeatIdx] = useState(0)
  const [featPaused, setFeatPaused] = useState(false)
  const [featProgress, setFeatProgress] = useState(0)

  // Partnership submission form state (KAOS Global Form Design System)
  const [partType, setPartType] = useState<'server' | 'clan'>('server')
  const [partName, setPartName] = useState('')
  const [partRatesOrServer, setPartRatesOrServer] = useState('')
  const [partLaunchOrLeader, setPartLaunchOrLeader] = useState('')
  const [partRegionOrClasses, setPartRegionOrClasses] = useState('')
  const [partSite, setPartSite] = useState('')
  const [partDiscord, setPartDiscord] = useState('')
  const [partDesc, setPartDesc] = useState('')
  const [partPreviewUrl, setPartPreviewUrl] = useState('')
  const [partPreviewMime, setPartPreviewMime] = useState('')
  const [partSubmitting, setPartSubmitting] = useState(false)
  const [partNotice, setPartNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const go = useCallback(
    (href: string) => {
      if (onNavigate) onNavigate(href)
      else if (typeof window !== 'undefined') {
        window.history.pushState({}, '', href)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [onNavigate],
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    setApiError(null)
    const res = await fetchPublicSupportersDetailed(true)
    if (res.status === 'ok') {
      setServers(res.data.servers || [])
      setClans(res.data.clans || [])
    } else {
      setApiError(res.error)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // Featured servers list (strictly real servers marked featured or sponsored)
  const featuredServers = useMemo(
    () => servers.filter((s) => s.featured || s.sponsored),
    [servers],
  )

  // 12-second global auto-rotate carousel for featured servers
  useEffect(() => {
    if (featuredServers.length <= 1 || featPaused) return
    const start = Date.now()
    const DURATION = 12_000
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - start
      if (elapsed >= DURATION) {
        setFeatIdx((cur) => (cur + 1) % featuredServers.length)
        setFeatProgress(0)
      } else {
        setFeatProgress(Math.min(100, Math.round((elapsed / DURATION) * 100)))
      }
    }, 200)
    return () => window.clearInterval(tick)
  }, [featuredServers.length, featIdx, featPaused])

  // Dynamic filter options derived strictly from real records
  const availableModalities = useMemo(
    () => Array.from(new Set(servers.map((s) => s.serverType).filter(Boolean))),
    [servers],
  )
  const availableRegions = useMemo(
    () => Array.from(new Set(servers.map((s) => s.region || '').filter(Boolean))),
    [servers],
  )
  const availableLanguages = useMemo(
    () => Array.from(new Set(servers.flatMap((s) => s.languages || []).filter(Boolean))),
    [servers],
  )

  const normQ = normalizeSearchText(query)

  const hasActiveFilters =
    Boolean(normQ) ||
    rateFilter !== 'all' ||
    modalityFilter !== 'all' ||
    regionFilter !== 'all' ||
    langFilter !== 'all' ||
    launchFilter !== 'all' ||
    partnersOnly ||
    featuredOnly

  const resetAllFilters = () => {
    setQuery('')
    setRateFilter('all')
    setModalityFilter('all')
    setRegionFilter('all')
    setLangFilter('all')
    setLaunchFilter('all')
    setPartnersOnly(false)
    setFeaturedOnly(false)
  }

  const filteredServers = useMemo(() => {
    return servers.filter((s) => {
      if (rateFilter !== 'all' && classifyRateBucket(s) !== rateFilter) return false
      if (modalityFilter !== 'all' && s.serverType !== modalityFilter) return false
      if (regionFilter !== 'all' && (s.region || '') !== regionFilter) return false
      if (langFilter !== 'all' && !(s.languages || []).includes(langFilter)) return false
      if (launchFilter !== 'all' && parseLaunchBucket(s) !== launchFilter) return false
      if (partnersOnly && !s.sponsored && !s.featured) return false
      if (featuredOnly && !s.featured) return false
      if (normQ) {
        const hay = normalizeSearchText(
          `${s.name} ${s.chronicle} ${s.rates} ${s.rateXp || ''} ${s.rateSp || ''} ${s.serverType} ${s.region || ''} ${s.description} ${(s.features || []).join(' ')}`,
        )
        if (!hay.includes(normQ)) return false
      }
      return true
    })
  }, [servers, rateFilter, modalityFilter, regionFilter, langFilter, launchFilter, partnersOnly, featuredOnly, normQ])

  const filteredClans = useMemo(() => {
    if (!normQ) return clans
    return clans.filter((c) => {
      const hay = normalizeSearchText(
        `${c.name} ${c.tag || ''} ${c.serverName} ${c.leaderName} ${c.description} ${(c.classesNeeded || []).join(' ')}`,
      )
      return hay.includes(normQ)
    })
  }, [clans, normQ])

  const recruitingClans = useMemo(
    () => filteredClans.filter((c) => c.recruitmentStatus === 'open' || c.recruitmentStatus === 'selective'),
    [filteredClans],
  )

  const calendarGroups = useMemo(() => {
    const upcoming: PublicSponsorServer[] = []
    const recent: PublicSponsorServer[] = []
    const tbd: PublicSponsorServer[] = []
    for (const s of filteredServers) {
      const bucket = parseLaunchBucket(s)
      if (bucket === 'upcoming') upcoming.push(s)
      else if (bucket === 'recent') recent.push(s)
      else tbd.push(s)
    }
    return { upcoming, recent, tbd }
  }, [filteredServers])

  const handlePreviewFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) {
      setPartPreviewUrl('')
      setPartPreviewMime('')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setPartNotice({ tone: 'error', text: copy.partnerImageHint })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setPartPreviewUrl(typeof reader.result === 'string' ? reader.result : '')
      setPartPreviewMime(file.type)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmitPartnership = async (e: FormEvent) => {
    e.preventDefault()
    setPartNotice(null)
    if (!kaosUser) {
      requestAuth(copy.partnerHeading)
      return
    }
    if (!partName.trim() || !partDesc.trim()) {
      setPartNotice({ tone: 'error', text: copy.partnerRequiredErr })
      return
    }
    setPartSubmitting(true)
    try {
      const summaryLines = [
        `Tipo: ${partType === 'server' ? 'Servidor Interlude C6' : 'Clã / CP'}`,
        partRatesOrServer.trim() ? `Rates / Servidor: ${partRatesOrServer.trim()}` : '',
        partLaunchOrLeader.trim() ? `Inauguração / Líder: ${partLaunchOrLeader.trim()}` : '',
        partRegionOrClasses.trim() ? `Região / Classes: ${partRegionOrClasses.trim()}` : '',
        partSite.trim() ? `Site: ${partSite.trim()}` : '',
        partDiscord.trim() ? `Discord: ${partDiscord.trim()}` : '',
        '',
        partDesc.trim(),
      ]
        .filter(Boolean)
        .join('\n')

      const resp = await fetch('/api/v1/public/contributions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'partnership',
          title: `[${partType === 'server' ? 'Servidor' : 'Clã'}] ${partName.trim().slice(0, 110)}`,
          description: summaryLines.slice(0, 2000),
          entityRef: '/servers',
          authorName: kaosUser.publicNickname,
          mediaBase64: partPreviewUrl || undefined,
          mediaMime: partPreviewMime || undefined,
        }),
      })
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!resp.ok || !data.ok) {
        setPartNotice({ tone: 'error', text: data.error || copy.partnerSentErr })
        return
      }
      setPartName('')
      setPartRatesOrServer('')
      setPartLaunchOrLeader('')
      setPartRegionOrClasses('')
      setPartSite('')
      setPartDiscord('')
      setPartDesc('')
      setPartPreviewUrl('')
      setPartPreviewMime('')
      setPartNotice({ tone: 'success', text: copy.partnerSentOk })
    } catch {
      setPartNotice({ tone: 'error', text: copy.partnerSentErr })
    } finally {
      setPartSubmitting(false)
    }
  }

  // ==================== INDIVIDUAL SERVER DETAIL PAGE (/servers/:slug) ====================
  if (selectedSlug) {
    const key = selectedSlug.trim().toLowerCase()
    const activeServer = servers.find(
      (s) => String(s.id) === key || s.slug.toLowerCase() === key,
    )
    const relatedClans = activeServer
      ? clans.filter((c) => c.serverName && c.serverName.toLowerCase().includes(activeServer.name.toLowerCase()))
      : []

    if (loading) {
      return (
        <div className="kaos-sp-page" id="catalogo" data-testid="server-detail-loading">
          <div className="kaos-sp-state-box">
            <p>{copy.stateLoading}</p>
          </div>
        </div>
      )
    }

    if (apiError) {
      return (
        <div className="kaos-sp-page" id="catalogo" data-testid="server-detail-error">
          <div className="kaos-sp-state-box is-error">
            <h3>{copy.stateApiErrorTitle}</h3>
            <p>{copy.stateApiErrorDesc}</p>
            <div className="kaos-gf-actions">
              <GlobalFormButton type="button" onClick={() => void loadData()}>
                {copy.retry}
              </GlobalFormButton>
              <GlobalFormButton type="button" variant="secondary" onClick={() => go('/servers')}>
                ← {copy.backToDirectory}
              </GlobalFormButton>
            </div>
          </div>
        </div>
      )
    }

    if (!activeServer) {
      return (
        <div className="kaos-sp-page" id="catalogo" data-testid="server-detail-not-found">
          <div className="kaos-sp-state-box">
            <h3>{copy.detailNotFoundTitle}</h3>
            <p>{copy.detailNotFoundDesc}</p>
            <GlobalFormButton type="button" variant="secondary" onClick={() => go('/servers')}>
              ← {copy.backToDirectory}
            </GlobalFormButton>
          </div>
        </div>
      )
    }

    const countdown = formatReliableCountdown(activeServer.launchAtIso)
    const bannerBg = isSafePublicUrl(activeServer.bannerUrl)
      ? activeServer.bannerUrl!
      : '/assets/mechanics-covers/castle-siege-b972805b.jpg'

    return (
      <div className="kaos-sp-page" id="catalogo" data-testid="server-detail-page">
        <div className="kaos-gf-actions">
          <GlobalFormButton type="button" variant="secondary" size="sm" onClick={() => go('/servers')}>
            ← {copy.backToDirectory}
          </GlobalFormButton>
        </div>

        <section
          className="kaos-sp-detail-banner"
          style={{ backgroundImage: `url("${bannerBg}")` }}
          aria-label={activeServer.name}
        >
          <div className="kaos-sp-featured-scrim" />
          <div className="kaos-sp-featured-content">
            <div className="kaos-sp-featured-logo">
              {isSafePublicUrl(activeServer.logoUrl) ? (
                <img src={activeServer.logoUrl!} alt={activeServer.name} />
              ) : (
                <span>{activeServer.name.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div className="kaos-sp-featured-body">
              <div className="kaos-sp-chips-row">
                <span className="kaos-sp-chip is-gold">{activeServer.chronicle}</span>
                {activeServer.serverType && <span className="kaos-sp-chip">{activeServer.serverType}</span>}
                {activeServer.region && <span className="kaos-sp-chip">{activeServer.region}</span>}
                {activeServer.statusLabel && <span className="kaos-sp-chip is-open">{activeServer.statusLabel}</span>}
                {activeServer.sponsored && <span className="kaos-sp-chip is-sponsored">{copy.sponsoredTag}</span>}
                {activeServer.featured && !activeServer.sponsored && (
                  <span className="kaos-sp-chip is-gold">{copy.featuredTag}</span>
                )}
              </div>
              <h3>{activeServer.name}</h3>
              {activeServer.launchDate && (
                <p>
                  {copy.launchLabel}: <strong>{activeServer.launchDate}</strong>
                  {countdown ? ` · ${copy.countdownPrefix} ${countdown}` : ''}
                </p>
              )}
            </div>
          </div>
          <div className="kaos-sp-featured-actions">
            {isSafePublicUrl(activeServer.websiteUrl) && (
              <a
                href={activeServer.websiteUrl!}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="kaos-gf-btn kaos-gf-btn--primary kaos-gf-btn--sm"
              >
                {copy.visitSite} ↗
              </a>
            )}
            {isSafePublicUrl(activeServer.discordUrl) && (
              <a
                href={activeServer.discordUrl!}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
              >
                {copy.joinDiscord} ↗
              </a>
            )}
            <ShareTriggerButton
              className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
              context={{
                entityType: 'servers',
                entityId: activeServer.slug,
                title: `${activeServer.name} — ${activeServer.chronicle}`,
                description: activeServer.description || `${activeServer.rates} ${activeServer.serverType}`,
                canonicalPath: `/servers/${activeServer.slug}`,
                highlights: [
                  activeServer.chronicle,
                  activeServer.rates || activeServer.serverType,
                  activeServer.launchDate ? `${copy.launchLabel}: ${activeServer.launchDate}` : '',
                ].filter(Boolean),
              }}
            />
          </div>
        </section>

        <div className="kaos-sp-detail-grid">
          <section className="kaos-sp-section">
            <header className="kaos-sp-section-head">
              <div>
                <h2>{copy.detailOverview}</h2>
              </div>
            </header>
            <p style={{ margin: 0, lineHeight: 1.65 }}>{activeServer.description}</p>

            {(activeServer.rateXp || activeServer.rateSp || activeServer.rateAdena || activeServer.rateDrop || activeServer.rates) && (
              <div className="kaos-sp-rates-grid">
                {activeServer.rateXp ? (
                  <div className="kaos-sp-rate-tile">
                    <span>XP</span>
                    <strong>{activeServer.rateXp}</strong>
                  </div>
                ) : null}
                {activeServer.rateSp ? (
                  <div className="kaos-sp-rate-tile">
                    <span>SP</span>
                    <strong>{activeServer.rateSp}</strong>
                  </div>
                ) : null}
                {activeServer.rateAdena ? (
                  <div className="kaos-sp-rate-tile">
                    <span>Adena</span>
                    <strong>{activeServer.rateAdena}</strong>
                  </div>
                ) : null}
                {activeServer.rateDrop ? (
                  <div className="kaos-sp-rate-tile">
                    <span>Drop</span>
                    <strong>{activeServer.rateDrop}</strong>
                  </div>
                ) : null}
                {!activeServer.rateXp && activeServer.rates ? (
                  <div className="kaos-sp-rate-tile" style={{ gridColumn: '1 / -1' }}>
                    <span>{copy.ratesLabel}</span>
                    <strong>{activeServer.rates}</strong>
                  </div>
                ) : null}
              </div>
            )}

            <h3 className="kaos-gf-title" style={{ marginTop: 8 }}>{copy.detailConfigs}</h3>
            {activeServer.features && activeServer.features.length > 0 ? (
              <div className="kaos-sp-chips-row">
                {activeServer.features.map((f, i) => (
                  <span key={`${f}-${i}`} className="kaos-sp-chip">
                    {f}
                  </span>
                ))}
              </div>
            ) : (
              <p className="kaos-comments-empty">{copy.detailNoConfigs}</p>
            )}

            {activeServer.gallery && activeServer.gallery.length > 0 && (
              <>
                <h3 className="kaos-gf-title" style={{ marginTop: 8 }}>{copy.detailGallery}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
                  {activeServer.gallery.map((imgUrl, idx) => (
                    <img
                      key={`${imgUrl}-${idx}`}
                      src={imgUrl}
                      alt={`${activeServer.name} #${idx + 1}`}
                      loading="lazy"
                      style={{ width: '100%', height: 112, objectFit: 'cover', borderRadius: 7 }}
                    />
                  ))}
                </div>
              </>
            )}
          </section>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <section className="kaos-sp-section">
              <header className="kaos-sp-section-head">
                <div>
                  <h2>{copy.detailNews}</h2>
                </div>
              </header>
              {activeServer.news && activeServer.news.length > 0 ? (
                activeServer.news.map((n, i) => (
                  <article key={`${n.title}-${i}`} className="kaos-sp-cal-item">
                    <strong>{n.title}</strong>
                    {n.date && <small className="kaos-comment-meta">{n.date}</small>}
                    {n.body && <p style={{ margin: 0, fontSize: 13 }}>{n.body}</p>}
                  </article>
                ))
              ) : (
                <p className="kaos-comments-empty">{copy.detailNoNews}</p>
              )}
            </section>

            <section className="kaos-sp-section">
              <header className="kaos-sp-section-head">
                <div>
                  <h2>{copy.detailRelatedClans}</h2>
                </div>
                <span className="kaos-sp-count-badge">{relatedClans.length}</span>
              </header>
              {relatedClans.length === 0 ? (
                <p className="kaos-comments-empty">{copy.stateNoClansTitle}</p>
              ) : (
                relatedClans.map((c) => (
                  <article key={c.id} className="kaos-sp-cal-item">
                    <strong>
                      {c.tag ? `[${c.tag}] ` : ''}
                      {c.name}
                    </strong>
                    <small className="kaos-comment-meta">
                      {copy.leaderLabel}: {c.leaderName} · {copy.recruitStatuses[c.recruitmentStatus]}
                    </small>
                  </article>
                ))
              )}
            </section>
          </div>
        </div>

        <p className="kaos-sp-disclaimer">{copy.sponsorshipDisclaimer}</p>

        {activeServer.commentsEnabled !== false && (
          <GlobalCommentSection entityRef={`server:${activeServer.slug}`} entityTitle={activeServer.name} />
        )}
      </div>
    )
  }

  // ==================== MAIN SERVERS & CLANS PORTAL (/servers) ====================
  const activeFeatured = featuredServers.length > 0 ? featuredServers[featIdx % featuredServers.length] : null
  const tabCounts: Record<ServersPortalTab, number> = {
    all: servers.length + clans.length,
    servers: servers.length,
    launches: calendarGroups.upcoming.length + calendarGroups.recent.length,
    clans: clans.length,
    recruitment: recruitingClans.length,
    partnerships: 2,
  }

  const showServers = activeTab === 'all' || activeTab === 'servers'
  const showLaunches = activeTab === 'all' || activeTab === 'launches'
  const showClans = activeTab === 'all' || activeTab === 'clans'
  const showRecruitment = activeTab === 'all' || activeTab === 'recruitment'
  const showPartnerships = activeTab === 'all' || activeTab === 'partnerships'

  return (
    <div className="kaos-sp-page" id="catalogo" data-testid="supporters-page">
      <GlobalContextualHeroHeader
        titleAs="h1"
        ariaLabel={copy.title}
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.desc}
        searchPlaceholder={copy.searchPlaceholder}
        searchInputId="kaos-supporters-search"
        searchLabel={copy.searchPlaceholder}
        searchValue={query}
        onSearchChange={setQuery}
        onSearchSubmit={setQuery}
        onClearSearch={() => setQuery('')}
        clearLabel={copy.clear}
        quickLinks={[
          { label: copy.tabs.servers, href: '#servidores-parceiros', primary: true },
          { label: copy.tabs.launches, href: '#calendario-inauguracoes' },
          { label: copy.tabs.clans, href: '#hall-of-clans' },
          { label: copy.tabs.partnerships, href: '#seja-apoiador' },
        ]}
        quickLinksAriaLabel={copy.quickLinksAria}
        onNavigate={(to) => {
          if (to === '#servidores-parceiros') setActiveTab('servers')
          else if (to === '#calendario-inauguracoes') setActiveTab('launches')
          else if (to === '#hall-of-clans') setActiveTab('clans')
          else if (to === '#seja-apoiador') setActiveTab('partnerships')
          else go(to)
        }}
        backgroundSrc="/assets/mechanics-covers/castle-siege-b972805b.jpg"
        backgroundPosition="center 36%"
        scrimOpacity={0.68}
        rightPanelSlot={
          <ContextualShowcase
            items={SERVER_PORTAL_SHOWCASE_ITEMS}
            onNavigate={go}
            heading={copy.showcaseHeading}
            titleAs="h2"
            autoRotateMs={12000}
            testId="servers-hero-showcase"
          />
        }
        metaIndicatorsSlot={
          <div className="kaos-hero-indicators">
            <span><strong>{servers.length}</strong> {copy.statsServers}</span>
            <span aria-hidden="true">·</span>
            <span><strong>{calendarGroups.upcoming.length}</strong> {copy.statsLaunches}</span>
            <span aria-hidden="true">·</span>
            <span><strong>{clans.length}</strong> {copy.statsClans}</span>
            <span aria-hidden="true">·</span>
            <span><strong>{recruitingClans.length}</strong> {copy.statsRecruiting}</span>
          </div>
        }
      />

      {/* Contextual 6-Tab Navigation (Standardized Icon-Above-Label, Zero Grades C6) */}
      <nav className="kaos-sp-nav-grid" aria-label={copy.tabsAria} data-testid="servers-contextual-nav">
        {(['all', 'servers', 'launches', 'clans', 'recruitment', 'partnerships'] as ServersPortalTab[]).map((tabKey) => {
          const icon = TAB_ICONS[tabKey]
          return (
            <button
              key={tabKey}
              type="button"
              className={`kaos-sp-nav-btn ${activeTab === tabKey ? 'is-active' : ''}`}
              aria-pressed={activeTab === tabKey}
              data-testid={`servers-tab-${tabKey}`}
              onClick={() => setActiveTab(tabKey)}
            >
              <span className="kaos-sp-nav-icon" aria-hidden="true">
                <ItemIcon canonicalId={icon.id} iconKey={icon.iconKey} name={copy.tabs[tabKey]} size={30} />
              </span>
              <span className="kaos-sp-nav-label">{copy.tabs[tabKey]}</span>
              {tabKey !== 'partnerships' && <span className="kaos-sp-nav-count">{tabCounts[tabKey]}</span>}
            </button>
          )
        })}
      </nav>

      {/* Active banner slot — collapses completely (0px) when no campaign is published */}
      <SponsorPlacement placement="servers_banner" page="/servers" />

      {/* FEATURED SERVERS 12s CAROUSEL (Renders ONLY when real featured/sponsored servers exist) */}
      {activeFeatured && (activeTab === 'all' || activeTab === 'servers') && (
        <section
          className="kaos-sp-featured-wrap"
          aria-label={copy.featuredHeading}
          data-testid="featured-servers-carousel"
          onMouseEnter={() => setFeatPaused(true)}
          onMouseLeave={() => setFeatPaused(false)}
        >
          <div
            className="kaos-sp-featured-slide"
            style={{
              backgroundImage: `url("${
                isSafePublicUrl(activeFeatured.bannerUrl)
                  ? activeFeatured.bannerUrl
                  : '/assets/mechanics-covers/castle-siege-b972805b.jpg'
              }")`,
            }}
          >
            <div className="kaos-sp-featured-scrim" />
            <div className="kaos-sp-featured-content">
              <div className="kaos-sp-featured-logo">
                {isSafePublicUrl(activeFeatured.logoUrl) ? (
                  <img src={activeFeatured.logoUrl!} alt={activeFeatured.name} />
                ) : (
                  <span>{activeFeatured.name.slice(0, 2).toUpperCase()}</span>
                )}
              </div>
              <div className="kaos-sp-featured-body">
                <div className="kaos-sp-chips-row">
                  <span className="kaos-sp-chip is-gold">{activeFeatured.chronicle}</span>
                  {activeFeatured.rates && <span className="kaos-sp-chip is-gold">{activeFeatured.rates}</span>}
                  {activeFeatured.serverType && <span className="kaos-sp-chip">{activeFeatured.serverType}</span>}
                  {activeFeatured.sponsored ? (
                    <span className="kaos-sp-chip is-sponsored">{copy.sponsoredTag}</span>
                  ) : (
                    <span className="kaos-sp-chip is-gold">{copy.featuredTag}</span>
                  )}
                  {activeFeatured.launchDate && (
                    <span className="kaos-sp-chip">
                      {copy.launchLabel}: {activeFeatured.launchDate}
                    </span>
                  )}
                </div>
                <h3>{activeFeatured.name}</h3>
                {activeFeatured.description && <p>{activeFeatured.description}</p>}
              </div>
            </div>
            <div className="kaos-sp-featured-actions">
              <GlobalFormButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => go(`/servers/${activeFeatured.slug}`)}
              >
                {copy.viewDetails}
              </GlobalFormButton>
              {isSafePublicUrl(activeFeatured.websiteUrl) && (
                <a
                  href={activeFeatured.websiteUrl!}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                >
                  {copy.visitSite} ↗
                </a>
              )}
              {isSafePublicUrl(activeFeatured.discordUrl) && (
                <a
                  href={activeFeatured.discordUrl!}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                >
                  {copy.joinDiscord} ↗
                </a>
              )}
              <ShareTriggerButton
                className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                context={{
                  entityType: 'servers',
                  entityId: activeFeatured.slug,
                  title: `${activeFeatured.name} — ${activeFeatured.chronicle}`,
                  description: activeFeatured.description || activeFeatured.rates,
                  canonicalPath: `/servers/${activeFeatured.slug}`,
                }}
              />
            </div>
          </div>

          <div className="kaos-sp-featured-controls">
            <span className="kaos-comment-meta">{copy.sponsorshipDisclaimer}</span>
            {featuredServers.length > 1 && (
              <div className="kaos-sp-chips-row">
                <GlobalFormButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={copy.prevSlide}
                  onClick={() => {
                    setFeatIdx((cur) => (cur - 1 + featuredServers.length) % featuredServers.length)
                    setFeatProgress(0)
                  }}
                >
                  ‹
                </GlobalFormButton>
                <span className="kaos-comment-meta">
                  {(featIdx % featuredServers.length) + 1}/{featuredServers.length}
                </span>
                <GlobalFormButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={copy.nextSlide}
                  onClick={() => {
                    setFeatIdx((cur) => (cur + 1) % featuredServers.length)
                    setFeatProgress(0)
                  }}
                >
                  ›
                </GlobalFormButton>
                <GlobalFormButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFeatPaused((p) => !p)}
                >
                  {featPaused ? copy.playCarousel : copy.pauseCarousel}
                </GlobalFormButton>
              </div>
            )}
            <div className="kaos-sp-progress-track" aria-hidden="true">
              <div className="kaos-sp-progress-bar" style={{ width: `${featPaused ? 100 : featProgress}%` }} />
            </div>
          </div>
        </section>
      )}

      {/* SECTION 1 — INTERLUDE C6 SERVER DIRECTORY + CONTEXTUAL FILTERS */}
      {showServers && (
        <section
          className="kaos-sp-section"
          id="servidores-parceiros"
          aria-labelledby="sup-servers-h"
          data-testid="partner-servers-section"
        >
          <header className="kaos-sp-section-head">
            <div>
              <h2 id="sup-servers-h">{copy.directoryHeading}</h2>
              <p>{copy.directorySubtitle}</p>
            </div>
            <span className="kaos-sp-count-badge" data-testid="servers-results-count">
              {filteredServers.length} {copy.resultsCount}
            </span>
          </header>

          {/* Contextual Filters Bar */}
          <div className="kaos-sp-filters-bar" role="region" aria-label={copy.filtersHeading}>
            <div className="kaos-sp-filters-grid">
              <GlobalSelect
                label={copy.filterRates}
                value={rateFilter}
                onChange={(e) => setRateFilter(e.target.value)}
                options={[
                  { value: 'all', label: copy.filterAll },
                  { value: 'low', label: 'Low Rate (x1–x10)' },
                  { value: 'mid', label: 'Mid Rate (x11–x50)' },
                  { value: 'high', label: 'High Rate (x51–x200)' },
                  { value: 'pvp', label: 'PvP / Craft-PvP' },
                ]}
              />
              <GlobalSelect
                label={copy.filterModality}
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
                options={[
                  { value: 'all', label: copy.filterAll },
                  ...availableModalities.map((m) => ({ value: m, label: m })),
                ]}
              />
              <GlobalSelect
                label={copy.filterRegion}
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                options={[
                  { value: 'all', label: copy.filterAll },
                  ...availableRegions.map((r) => ({ value: r, label: r })),
                ]}
              />
              <GlobalSelect
                label={copy.filterLanguage}
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value)}
                options={[
                  { value: 'all', label: copy.filterAll },
                  ...availableLanguages.map((l) => ({
                    value: l,
                    label: LANG_FLAG_META[l]?.label || l.toUpperCase(),
                  })),
                ]}
              />
              <GlobalSelect
                label={copy.filterLaunch}
                value={launchFilter}
                onChange={(e) => setLaunchFilter(e.target.value as 'all' | LaunchBucket)}
                options={[
                  { value: 'all', label: copy.filterLaunchAll },
                  { value: 'upcoming', label: copy.filterLaunchUpcoming },
                  { value: 'recent', label: copy.filterLaunchRecent },
                  { value: 'tbd', label: copy.filterLaunchTbd },
                ]}
              />
            </div>
            <div className="kaos-sp-filters-toggles">
              <div className="kaos-sp-chips-row">
                <GlobalFilterButton
                  label={copy.filterPartnersOnly}
                  active={partnersOnly}
                  onClick={() => setPartnersOnly((v) => !v)}
                />
                <GlobalFilterButton
                  label={copy.filterFeaturedOnly}
                  active={featuredOnly}
                  onClick={() => setFeaturedOnly((v) => !v)}
                />
              </div>
              {hasActiveFilters && (
                <GlobalFormButton type="button" variant="secondary" size="sm" onClick={resetAllFilters}>
                  {copy.resetFilters}
                </GlobalFormButton>
              )}
            </div>
          </div>

          {/* 4 Distinct Honest States: Loading | API Error | Empty Catalog | No Filter Matches */}
          {loading ? (
            <div className="kaos-sp-state-box" data-testid="servers-state-loading">
              <p>{copy.stateLoading}</p>
            </div>
          ) : apiError ? (
            <div className="kaos-sp-state-box is-error" role="alert" data-testid="servers-state-api-error">
              <h3>{copy.stateApiErrorTitle}</h3>
              <p>{copy.stateApiErrorDesc}</p>
              <GlobalFormButton type="button" size="sm" onClick={() => void loadData()}>
                {copy.retry}
              </GlobalFormButton>
            </div>
          ) : servers.length === 0 ? (
            <div className="kaos-sp-state-box" data-testid="partner-servers-empty">
              <h3>{copy.stateNoServersTitle}</h3>
              <p>{copy.stateNoServersDesc}</p>
              <GlobalFormButton type="button" variant="secondary" size="sm" onClick={() => setActiveTab('partnerships')}>
                {copy.partnerHeading} →
              </GlobalFormButton>
            </div>
          ) : filteredServers.length === 0 ? (
            <div className="kaos-sp-state-box" data-testid="servers-state-no-matches">
              <h3>{copy.stateNoMatchesTitle}</h3>
              <p>{copy.stateNoMatchesDesc}</p>
              <GlobalFormButton type="button" variant="secondary" size="sm" onClick={resetAllFilters}>
                {copy.resetFilters}
              </GlobalFormButton>
            </div>
          ) : (
            <div className="kaos-sp-server-list">
              {filteredServers.map((srv) => {
                const ratesText =
                  [
                    srv.rateXp ? `XP ${srv.rateXp}` : '',
                    srv.rateSp ? `SP ${srv.rateSp}` : '',
                    srv.rateAdena ? `Adena ${srv.rateAdena}` : '',
                    srv.rateDrop ? `Drop ${srv.rateDrop}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || srv.rates
                const cd = formatReliableCountdown(srv.launchAtIso)
                return (
                  <article
                    key={srv.id}
                    className={`kaos-sp-server-row ${srv.featured ? 'is-featured' : ''}`}
                    data-testid={`partner-server-card-${srv.id}`}
                  >
                    <div className="kaos-sp-srv-logo">
                      {isSafePublicUrl(srv.logoUrl) ? (
                        <img src={srv.logoUrl!} alt={srv.name} loading="lazy" decoding="async" />
                      ) : (
                        <span aria-hidden="true">{srv.name.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>

                    <div className="kaos-sp-srv-main">
                      <div className="kaos-sp-chips-row">
                        <span className="kaos-sp-chip is-gold">{srv.chronicle}</span>
                        {srv.serverType && <span className="kaos-sp-chip">{srv.serverType}</span>}
                        {srv.statusLabel && <span className="kaos-sp-chip is-open">{srv.statusLabel}</span>}
                        {srv.sponsored && <span className="kaos-sp-chip is-sponsored">{copy.sponsoredTag}</span>}
                        {srv.featured && !srv.sponsored && (
                          <span className="kaos-sp-chip is-gold">{copy.featuredTag}</span>
                        )}
                      </div>
                      <h3>{srv.name}</h3>
                      {srv.description && <p className="kaos-sp-srv-desc">{srv.description}</p>}
                    </div>

                    <div className="kaos-sp-srv-meta-col">
                      {ratesText && (
                        <div>
                          <strong>{copy.ratesLabel}:</strong> {ratesText}
                        </div>
                      )}
                      {srv.region && (
                        <div>
                          <strong>{copy.regionLabel}:</strong> {srv.region}
                        </div>
                      )}
                      {srv.launchDate && (
                        <div>
                          <strong>{copy.launchLabel}:</strong> {srv.launchDate}
                          {cd ? ` (${copy.countdownPrefix} ${cd})` : ''}
                        </div>
                      )}
                      {srv.languages && srv.languages.length > 0 && (
                        <div className="kaos-sp-chips-row">
                          {srv.languages.map((lc) => (
                            <span key={lc} className="kaos-sp-chip">
                              {LANG_FLAG_META[lc]?.code || lc.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="kaos-sp-srv-actions">
                      <GlobalFormButton
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => go(`/servers/${srv.slug}`)}
                      >
                        {copy.viewDetails}
                      </GlobalFormButton>
                      {isSafePublicUrl(srv.websiteUrl) && (
                        <a
                          href={srv.websiteUrl!}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                        >
                          {copy.visitSite} ↗
                        </a>
                      )}
                      {isSafePublicUrl(srv.discordUrl) && (
                        <a
                          href={srv.discordUrl!}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                        >
                          {copy.joinDiscord} ↗
                        </a>
                      )}
                      <ShareTriggerButton
                        className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                        context={{
                          entityType: 'servers',
                          entityId: srv.slug,
                          title: `${srv.name} — ${srv.chronicle}`,
                          description: srv.description || ratesText,
                          canonicalPath: `/servers/${srv.slug}`,
                        }}
                      />
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <p className="kaos-sp-disclaimer">{copy.rankingPrepNote}</p>
        </section>
      )}

      {/* SECTION 2 — LAUNCH CALENDAR */}
      {showLaunches && (
        <section
          className="kaos-sp-section"
          id="calendario-inauguracoes"
          aria-labelledby="sp-cal-h"
          data-testid="servers-launch-calendar"
        >
          <header className="kaos-sp-section-head">
            <div>
              <h2 id="sp-cal-h">{copy.calendarHeading}</h2>
              <p>{copy.calendarSubtitle}</p>
            </div>
            <span className="kaos-sp-count-badge">{filteredServers.length}</span>
          </header>

          <div className="kaos-sp-calendar-grid">
            {(
              [
                ['upcoming', copy.calUpcoming, calendarGroups.upcoming],
                ['recent', copy.calRecent, calendarGroups.recent],
                ['tbd', copy.calTbd, calendarGroups.tbd],
              ] as const
            ).map(([bucketId, heading, list]) => (
              <div key={bucketId} className="kaos-sp-cal-col" data-testid={`calendar-col-${bucketId}`}>
                <h3>
                  <span>{heading}</span>
                  <span>{list.length}</span>
                </h3>
                {list.length === 0 ? (
                  <p className="kaos-comments-empty">{copy.calEmpty}</p>
                ) : (
                  list.map((srv) => {
                    const cd = bucketId === 'upcoming' ? formatReliableCountdown(srv.launchAtIso) : null
                    return (
                      <article key={srv.id} className="kaos-sp-cal-item">
                        <div className="kaos-sp-chips-row">
                          <span className="kaos-sp-chip is-gold">{srv.rates || srv.serverType}</span>
                          {srv.region && <span className="kaos-sp-chip">{srv.region}</span>}
                        </div>
                        <strong>{srv.name}</strong>
                        <small className="kaos-comment-meta">
                          {srv.launchDate || copy.filterLaunchTbd}
                          {cd ? ` · ${copy.countdownPrefix} ${cd}` : ''}
                        </small>
                        <div className="kaos-gf-actions" style={{ marginTop: 4 }}>
                          <GlobalFormButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => go(`/servers/${srv.slug}`)}
                          >
                            {copy.viewDetails}
                          </GlobalFormButton>
                        </div>
                      </article>
                    )
                  })
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 3 — HALL OF CLANS (MEDIEVAL BANNER HALL) */}
      {showClans && (
        <section
          className="kaos-sp-section"
          id="hall-of-clans"
          aria-labelledby="sup-clans-h"
          data-testid="hall-of-clans-section"
        >
          <header className="kaos-sp-section-head">
            <div>
              <h2 id="sup-clans-h">{copy.clansHeading}</h2>
              <p>{copy.clansSubtitle}</p>
            </div>
            <span className="kaos-sp-count-badge">{filteredClans.length}</span>
          </header>

          {loading ? (
            <div className="kaos-sp-state-box">
              <p>{copy.stateLoading}</p>
            </div>
          ) : clans.length === 0 ? (
            <div className="kaos-sp-state-box" data-testid="hall-of-clans-empty">
              <h3>{copy.stateNoClansTitle}</h3>
              <p>{copy.stateNoClansDesc}</p>
              <GlobalFormButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPartType('clan')
                  setActiveTab('partnerships')
                }}
              >
                {copy.partnerHeading} →
              </GlobalFormButton>
            </div>
          ) : filteredClans.length === 0 ? (
            <div className="kaos-sp-state-box">
              <h3>{copy.stateNoMatchesTitle}</h3>
              <p>{copy.stateNoMatchesDesc}</p>
              <GlobalFormButton type="button" variant="secondary" size="sm" onClick={resetAllFilters}>
                {copy.resetFilters}
              </GlobalFormButton>
            </div>
          ) : (
            <div className="kaos-sp-clans-grid">
              {filteredClans.map((clan) => (
                <article
                  key={clan.id}
                  className="kaos-sp-clan-card"
                  data-testid={`hall-clan-card-${clan.id}`}
                >
                  <div className="kaos-sp-clan-banner">
                    {isSafePublicUrl(clan.bannerUrl) && (
                      <img src={clan.bannerUrl!} alt={clan.name} loading="lazy" decoding="async" />
                    )}
                    {(isSafePublicUrl(clan.crestUrl) || isSafePublicUrl(clan.allyCrestUrl)) && (
                      <div className="kaos-sp-clan-crests">
                        {isSafePublicUrl(clan.allyCrestUrl) && (
                          <img src={clan.allyCrestUrl!} alt="Ally Crest" className="kaos-sp-crest-img" />
                        )}
                        {isSafePublicUrl(clan.crestUrl) && (
                          <img src={clan.crestUrl!} alt="Clan Crest" className="kaos-sp-crest-img" />
                        )}
                      </div>
                    )}
                  </div>
                  <div className="kaos-sp-clan-body">
                    <div className="kaos-sp-chips-row">
                      <span className={`kaos-sp-chip is-${clan.recruitmentStatus}`}>
                        {copy.recruitStatuses[clan.recruitmentStatus]}
                      </span>
                      {clan.tag && <span className="kaos-sp-chip is-gold">[{clan.tag}]</span>}
                    </div>
                    <h3>{clan.name}</h3>
                    <div className="kaos-sp-clan-meta">
                      {clan.leaderName && (
                        <span>
                          <strong>{copy.leaderLabel}:</strong> {clan.leaderName}
                        </span>
                      )}
                      {clan.serverName && (
                        <span>
                          <strong>{copy.serverLabel}:</strong> {clan.serverName}
                        </span>
                      )}
                    </div>
                    {clan.description && <p className="kaos-sp-srv-desc">{clan.description}</p>}
                    <div className="kaos-gf-actions" style={{ marginTop: 'auto', paddingTop: 6 }}>
                      {isSafePublicUrl(clan.discordUrl) && (
                        <a
                          href={clan.discordUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kaos-gf-btn kaos-gf-btn--primary kaos-gf-btn--sm"
                        >
                          {copy.joinDiscord} ↗
                        </a>
                      )}
                      <ShareTriggerButton
                        className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                        context={{
                          entityType: 'servers',
                          entityId: `clan-${clan.id}`,
                          title: `${clan.tag ? `[${clan.tag}] ` : ''}${clan.name} — Hall of Clans`,
                          description: clan.description || `${copy.serverLabel}: ${clan.serverName}`,
                          canonicalPath: '/servers',
                        }}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 4 — CLAN & CP RECRUITMENT (INTEGRATED WITH CLAN TOOLS) */}
      {showRecruitment && (
        <section
          className="kaos-sp-section"
          id="recrutamento"
          aria-labelledby="sp-recruit-h"
          data-testid="servers-recruitment-section"
        >
          <header className="kaos-sp-section-head">
            <div>
              <h2 id="sp-recruit-h">{copy.recruitHeading}</h2>
              <p>{copy.recruitSubtitle}</p>
            </div>
            <GlobalFormButton type="button" variant="secondary" size="sm" onClick={() => go('/clan')}>
              {copy.recruitGuildCta} →
            </GlobalFormButton>
          </header>

          {recruitingClans.length === 0 ? (
            <div className="kaos-sp-state-box" data-testid="servers-recruitment-empty">
              <h3>{copy.stateNoRecruitTitle}</h3>
              <p>{copy.stateNoRecruitDesc}</p>
              <GlobalFormButton type="button" variant="secondary" size="sm" onClick={() => go('/clan')}>
                {copy.recruitGuildCta} →
              </GlobalFormButton>
            </div>
          ) : (
            <div className="kaos-sp-recruit-grid">
              {recruitingClans.map((c) => (
                <article key={c.id} className="kaos-sp-recruit-card" data-testid={`recruit-card-${c.id}`}>
                  <div className="kaos-sp-chips-row">
                    <span className="kaos-sp-chip is-gold">
                      {c.recruitmentType === 'cp' ? copy.recruitTypeCp : copy.recruitTypeClan}
                    </span>
                    <span className={`kaos-sp-chip is-${c.recruitmentStatus}`}>
                      {copy.recruitStatuses[c.recruitmentStatus]}
                    </span>
                    {c.serverName && <span className="kaos-sp-chip">{c.serverName}</span>}
                    {(c.languages || []).map((lc) => (
                      <span key={lc} className="kaos-sp-chip">
                        {LANG_FLAG_META[lc]?.code || lc.toUpperCase()}
                      </span>
                    ))}
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>
                    {c.tag ? `[${c.tag}] ` : ''}
                    {c.name}
                  </h3>
                  {c.classesNeeded && c.classesNeeded.length > 0 && (
                    <div>
                      <strong style={{ fontSize: 12.5 }}>{copy.recruitClassesLabel}:</strong>
                      <div className="kaos-sp-chips-row" style={{ marginTop: 4 }}>
                        {c.classesNeeded.map((cls) => (
                          <span key={cls} className="kaos-sp-chip is-gold">
                            {cls}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {c.playSchedule && (
                    <div style={{ fontSize: 13 }}>
                      <strong>{copy.recruitScheduleLabel}:</strong> {c.playSchedule}
                    </div>
                  )}
                  {c.requirements && (
                    <div style={{ fontSize: 13 }}>
                      <strong>{copy.recruitReqLabel}:</strong> {c.requirements}
                    </div>
                  )}
                  {c.contactAuthorized && (
                    <div style={{ fontSize: 13 }}>
                      <strong>{copy.recruitContactLabel}:</strong> {c.contactAuthorized}
                    </div>
                  )}
                  <div className="kaos-gf-actions" style={{ marginTop: 'auto' }}>
                    {isSafePublicUrl(c.discordUrl) && (
                      <a
                        href={c.discordUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="kaos-gf-btn kaos-gf-btn--primary kaos-gf-btn--sm"
                      >
                        {copy.joinDiscord} ↗
                      </a>
                    )}
                    <ShareTriggerButton
                      className="kaos-gf-btn kaos-gf-btn--secondary kaos-gf-btn--sm"
                      context={{
                        entityType: 'servers',
                        entityId: `recruit-${c.id}`,
                        title: `${c.name} — ${copy.recruitHeading}`,
                        description: `${c.serverName} · ${(c.classesNeeded || []).join(', ')}`,
                        canonicalPath: '/servers',
                      }}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 5 — PARTNERSHIP SUBMISSION FORM (KAOS GLOBAL FORM DESIGN SYSTEM + KAOS IDENTITY) */}
      {showPartnerships && (
        <section id="seja-apoiador" aria-labelledby="sp-partner-h" data-testid="become-supporter-section">
          {kaosUser ? (
            <GlobalForm
              eyebrow={copy.tabs.partnerships}
              title={copy.partnerHeading}
              subtitle={copy.partnerSubtitle}
              submitting={partSubmitting}
              onSubmit={handleSubmitPartnership}
              notice={partNotice}
            >
              <div className="kaos-comment-identity-bar">
                <div className="kaos-comment-author">
                  {kaosUser.avatarUrl ? (
                    <img src={kaosUser.avatarUrl} alt="" className="kaos-comment-avatar" width={30} height={30} />
                  ) : (
                    <span className="kaos-comment-avatar" aria-hidden="true">
                      {kaosUser.publicNickname.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="kaos-comment-nick">{kaosUser.publicNickname}</span>
                </div>
                <span className="kaos-comment-meta">KAOS Identity · E-mail privado</span>
              </div>

              <div className="kaos-gf-row">
                <GlobalSelect
                  label={copy.partnerFormTypeLabel}
                  value={partType}
                  onChange={(e) => setPartType(e.target.value as 'server' | 'clan')}
                  options={[
                    { value: 'server', label: copy.partnerTypeServer },
                    { value: 'clan', label: copy.partnerTypeClan },
                  ]}
                />
                <GlobalFormField
                  label={copy.partnerNameLabel}
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div className="kaos-gf-row">
                <GlobalFormField
                  label={copy.partnerRatesOrServerLabel}
                  value={partRatesOrServer}
                  onChange={(e) => setPartRatesOrServer(e.target.value)}
                  maxLength={100}
                />
                <GlobalFormField
                  label={copy.partnerLaunchOrLeaderLabel}
                  value={partLaunchOrLeader}
                  onChange={(e) => setPartLaunchOrLeader(e.target.value)}
                  maxLength={80}
                />
              </div>

              <GlobalFormField
                label={copy.partnerRegionOrClassesLabel}
                value={partRegionOrClasses}
                onChange={(e) => setPartRegionOrClasses(e.target.value)}
                maxLength={140}
              />

              <div className="kaos-gf-row">
                <GlobalFormField
                  label={copy.partnerSiteLabel}
                  type="url"
                  value={partSite}
                  onChange={(e) => setPartSite(e.target.value)}
                  maxLength={240}
                  placeholder="https://"
                />
                <GlobalFormField
                  label={copy.partnerDiscordLabel}
                  type="url"
                  value={partDiscord}
                  onChange={(e) => setPartDiscord(e.target.value)}
                  maxLength={240}
                  placeholder="https://discord.gg/"
                />
              </div>

              <div className="kaos-gf-field">
                <label className="kaos-gf-label">{copy.partnerImageLabel}</label>
                <input
                  type="file"
                  className="kaos-gf-input"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePreviewFile}
                />
                <span className="kaos-gf-hint">{copy.partnerImageHint}</span>
                {partPreviewUrl && (
                  <img
                    src={partPreviewUrl}
                    alt="Preview"
                    className="kaos-sp-preview-img"
                    data-testid="partner-image-preview"
                  />
                )}
              </div>

              <GlobalTextarea
                label={copy.partnerDescLabel}
                value={partDesc}
                onChange={(e) => setPartDesc(e.target.value)}
                maxLength={1600}
                rows={5}
                required
                showCounter
              />

              <p className="kaos-sp-disclaimer" style={{ margin: 0 }}>
                {copy.partnerDisclaimer}
              </p>

              <div className="kaos-gf-actions">
                <GlobalFormButton type="submit" loading={partSubmitting} loadingLabel={copy.partnerSendingBtn}>
                  {copy.partnerSubmitBtn}
                </GlobalFormButton>
              </div>
            </GlobalForm>
          ) : (
            <div className="kaos-gf-panel" data-testid="partner-auth-gate">
              <div className="kaos-gf-header">
                <p className="kaos-gf-eyebrow">{copy.tabs.partnerships}</p>
                <h2 id="sp-partner-h" className="kaos-gf-title">
                  {copy.partnerHeading}
                </h2>
                <p className="kaos-gf-subtitle">{copy.partnerSubtitle}</p>
              </div>
              <div className="kaos-comment-auth-gate">
                <p>{copy.partnerAuthGate}</p>
                <p style={{ fontSize: 12.5 }}>{copy.partnerDisclaimer}</p>
                <div className="kaos-gf-actions">
                  <GlobalFormButton type="button" onClick={() => requestAuth(copy.partnerHeading)}>
                    {copy.partnerAuthBtn}
                  </GlobalFormButton>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
