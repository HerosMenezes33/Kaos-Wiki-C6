import { useEffect, useMemo, useState } from 'react'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { SponsorPlacement } from '../../components/supporters/SponsorBanner'
import { PORTAL_SEMANTIC_MEDIA } from '../../data/portalSemanticMedia'
import { isCampaignVisibleNow, loadEditorialState } from '../../lib/editorialStore'
import { PORTAL_CARDS_COPY, resolveShortLang } from '../../lib/heroAndPortalI18n'
import { formatLocaleDate } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  classifyItemRolePt,
  fetchApiItems,
  fetchApiMonsters,
  fetchApiSkills,
  fetchKaosApiCounts,
  formatOperateTypePt,
  type ApiItemRow,
  type ApiMonsterRow,
  type ApiSkillSummary,
  type KaosApiCounts,
} from '../../lib/kaosApiClient'
import type { smartSearch } from '../../lib/smartSearch'

type SmartSearchResult = ReturnType<typeof smartSearch>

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
  const [globalQuery, setGlobalQuery] = useState('')
  const [liveCounts, setLiveCounts] = useState<KaosApiCounts | null>(null)
  const [countsStatus, setCountsStatus] = useState<'loading' | 'live' | 'offline'>('loading')
  const [liveQuickHits, setLiveQuickHits] = useState<{ items: ApiItemRow[]; monsters: ApiMonsterRow[]; skills: ApiSkillSummary[] }>({
    items: [],
    monsters: [],
    skills: [],
  })
  const [searchResponse, setSearchResponse] = useState<SmartSearchResult | null>(null)
  const [quickSearchLoading, setQuickSearchLoading] = useState(false)
  const [quickActiveIdx, setQuickActiveIdx] = useState(-1)
  const editorial = useMemo(() => loadEditorialState(), [])

  useEffect(() => {
    const trimmed = globalQuery.trim()
    setQuickActiveIdx(-1)
    if (trimmed.length < 2) {
      setLiveQuickHits({ items: [], monsters: [], skills: [] })
      setSearchResponse(null)
      setQuickSearchLoading(false)
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setQuickSearchLoading(true)
      const [itRes, mobRes, skRes, localMod] = await Promise.all([
        fetchApiItems({ q: trimmed, limit: 6 }, ctrl.signal),
        fetchApiMonsters({ q: trimmed, limit: 4 }, ctrl.signal),
        fetchApiSkills({ q: trimmed, category: 'all', limit: 4 }, ctrl.signal),
        import('../../lib/smartSearch').catch(() => null),
      ])
      if (!ctrl.signal.aborted) {
        setLiveQuickHits({
          items: itRes?.items ?? [],
          monsters: mobRes?.items ?? [],
          skills: skRes?.items ?? [],
        })
        setSearchResponse(localMod ? localMod.smartSearch(trimmed, { limit: 10 }) : null)
        setQuickSearchLoading(false)
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [globalQuery])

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

  const searchHits = useMemo(() => {
    const merged: Array<{
      id: string
      kind: string
      title: string
      subtitle: string
      route: string
      grade?: string | null
      assetKind: 'item' | 'recipe' | 'monster' | 'skill' | 'armor-piece' | null
      canonicalId: string | number | null
      iconKey?: string | null
    }> = []
    const seen = new Set<string>()
    for (const item of liveQuickHits.items) {
      const role = classifyItemRolePt(item)
      const isRec = role === 'Item Receita'
      const k = `item:${item.id}`
      if (seen.has(k)) continue
      seen.add(k)
      merged.push({
        id: k,
        kind: isRec ? 'Receita' : role,
        title: item.name,
        subtitle: `${item.grade && item.grade !== 'NONE' ? `Grade ${item.grade} · ` : ''}${item.p_atk ? `P.Atk ${item.p_atk}` : item.p_def ? `P.Def ${item.p_def}` : role}`,
        route: `/items/${item.id}`,
        grade: item.grade && item.grade !== 'NONE' ? item.grade : null,
        assetKind: isRec ? 'recipe' : 'item',
        canonicalId: item.id,
        iconKey: item.icon_file ?? item.icon_name,
      })
    }
    for (const mob of liveQuickHits.monsters) {
      const k = `mob:${mob.id}`
      if (seen.has(k)) continue
      seen.add(k)
      merged.push({
        id: k,
        kind: mob.is_raid_boss ? 'Raid Boss' : 'Monstro',
        title: mob.name,
        subtitle: `Nível ${mob.level} · ${mob.drop_count ?? 0} drops · ${mob.spoil_count ?? 0} spoils`,
        route: `/monsters/${mob.id}`,
        assetKind: 'monster',
        canonicalId: mob.id,
        iconKey: mob.portrait_file,
      })
    }
    for (const sk of liveQuickHits.skills) {
      const k = `skill:${sk.skill_id}`
      if (seen.has(k)) continue
      seen.add(k)
      merged.push({
        id: k,
        kind: 'Skill',
        title: sk.name,
        subtitle: `${formatOperateTypePt(sk.operate_type)} · Máx. Nv. ${sk.max_level}`,
        route: `/skills/${sk.skill_id}`,
        assetKind: 'skill',
        canonicalId: sk.skill_id,
        iconKey: sk.icon_file,
      })
    }
    for (const hit of searchResponse?.hits ?? []) {
      if (merged.some((m) => m.title.toLowerCase() === hit.title.toLowerCase())) continue
      const idMatch = hit.id.match(/:(\d+)$/) ?? hit.route.match(/\/(\d+)$/)
      const canonicalHitId = hit.gameId ? String(hit.gameId) : (idMatch?.[1] ?? null)
      const hitAssetKind =
        hit.kind === 'Monstro' || hit.kind === 'Raid Boss'
          ? 'monster'
          : hit.kind === 'Recipe'
            ? 'recipe'
            : hit.kind === 'Armor Set' || hit.kind === 'Peça de Set'
              ? 'armor-piece'
              : hit.kind === 'Item'
                ? 'item'
                : hit.kind === 'Skill'
                  ? 'skill'
                  : null
      merged.push({
        id: hit.id,
        kind: hit.kind,
        title: hit.title,
        subtitle: hit.subtitle,
        route: hit.route,
        grade: hit.grade ?? null,
        assetKind: hitAssetKind,
        canonicalId: canonicalHitId,
      })
    }
    return merged.slice(0, 12)
  }, [liveQuickHits, searchResponse])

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
    <div className="portal-page" id="catalogo">
      <GlobalContextualHeroHeader
        ariaLabel="Portal KAOS WIKI"
        eyebrow={t('hero.eyebrow')}
        title={editorial.hero.title || t('hero.title')}
        description={t('hero.tagline')}
        searchPlaceholder={t('hero.searchPlaceholder')}
        searchInputId="portal-search-input"
        searchLabel="Pesquisa global no KAOS WIKI"
        isPrimarySearchLandmark
        searchValue={globalQuery}
        onSearchChange={setGlobalQuery}
        onSearchSubmit={(trimmed) => onNavigate(`/search/${encodeURIComponent(trimmed)}`)}
        onSearchKeyDown={(e) => {
          if (searchHits.length === 0) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setQuickActiveIdx((idx) => (idx + 1) % searchHits.length)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setQuickActiveIdx((idx) => (idx <= 0 ? searchHits.length - 1 : idx - 1))
          } else if (e.key === 'Enter' && quickActiveIdx >= 0 && searchHits[quickActiveIdx]) {
            e.preventDefault()
            onNavigate(searchHits[quickActiveIdx].route)
          }
        }}
        clearLabel={t('common.clear')}
        backgroundSrc="/assets/art/bg-aden-pixel.png"
        scrimOpacity={editorial.hero.scrimOpacity}
        searchResultsSlot={
          globalQuery.trim().length >= 2 && (searchHits.length > 0 || quickSearchLoading) ? (
            <div className="portal-search-results" role="region" aria-label="Resultados da pesquisa global">
              <div className="portal-search-head">
                <strong>
                  {quickSearchLoading
                    ? 'Buscando na database Interlude C6…'
                    : `${Math.max(searchResponse?.totalMatches ?? 0, searchHits.length)} resultado(s)`}
                  {searchResponse?.didYouMean ? ` ("${searchResponse.didYouMean}")` : ''}
                </strong>
                <button type="button" className="pill" onClick={() => onNavigate(`/search/${encodeURIComponent(globalQuery)}`)}>
                  Ver todos no Smart Search →
                </button>
              </div>
              <div className="portal-search-grid">
                {searchHits.map((hit, idx) => (
                  <button
                    key={hit.id}
                    type="button"
                    className={`portal-search-hit ${quickActiveIdx === idx ? 'is-kb-active' : ''}`}
                    onClick={() => onNavigate(hit.route)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {hit.assetKind && hit.canonicalId && (
                        <ItemIcon
                          entityKind={hit.assetKind}
                          canonicalId={hit.canonicalId}
                          iconKey={hit.iconKey}
                          name={hit.title}
                          size={28}
                        />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <span className="hit-kind">
                          {hit.kind}{hit.grade ? ` · ${hit.grade}` : ''}
                        </span>
                        <strong style={{ display: 'block' }}>{hit.title}</strong>
                      </div>
                    </div>
                    <small>{hit.subtitle}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : null
        }
        quickLinks={[
          { label: t('hero.ctaCrafter'), href: '/side', primary: true },
          { label: t('hero.ctaWorkshop'), href: '/workshop' },
          { label: t('hero.ctaSimulator'), href: '/simulator' },
          { label: t('hero.ctaSets'), href: '/sets' },
          { label: 'Luxury Shop (Giran)', href: '/luxury' },
          { label: 'Feed & Contribuições', href: '/community' },
        ]}
        quickLinksAriaLabel="Atalhos rápidos do KAOS WIKI"
        onNavigate={onNavigate}
      />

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
  )
}
