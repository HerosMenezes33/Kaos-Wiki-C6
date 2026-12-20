import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchApiItems, fetchApiMonsters, fetchApiSkills } from '../lib/kaosApiClient'
import { ShareTriggerButton } from './ShareTriggerButton'
import { ItemIcon } from './visual/KaosVisualKit'

interface GlobalHeroHit {
  id: string
  kind: string
  title: string
  subtitle: string
  route: string
  grade?: string
  assetKind?: 'item' | 'recipe' | 'skill' | 'monster'
  canonicalId?: number
  iconKey?: string | null
}

export interface HeroQuickReference {
  label: string
  href: string
  primary?: boolean
}

export interface GlobalContextualHeroHeaderProps {
  ariaLabel: string
  eyebrow: string
  title: string
  titleAs?: 'h1' | 'h2'
  description: string
  searchPlaceholder: string
  searchInputId: string
  searchLabel: string
  /** On internal modules, omit role="search" & use type="text" to avoid duplicate searchbox/landmark with module toolbars */
  isPrimarySearchLandmark?: boolean
  searchValue?: string
  onSearchChange?: (value: string) => void
  onSearchSubmit: (query: string) => void
  onSearchKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
  onClearSearch?: () => void
  clearLabel?: string
  searchResultsSlot?: ReactNode
  /** KAOS Search Standard: enables independent live global Wiki search inside the Hero Header */
  enableGlobalWikiSearch?: boolean
  quickLinks: HeroQuickReference[]
  quickLinksAriaLabel: string
  onNavigate: (to: string) => void
  backgroundSrc?: string
  backgroundPosition?: string
  scrimOpacity?: number
  metaIndicatorsSlot?: ReactNode
  rightPanelSlot?: ReactNode
  /** Order 11 (V15): compact toolbar variant — no background art, eyebrow/description hidden, title kept for a11y only. */
  compact?: boolean
}

/**
 * KAOS — Global Contextual Hero Header Standard
 * Referência visual oficial: Hero Header da Homepage (Wiki/Portal).
 * Ordem vertical obrigatória alinhada à esquerda:
 * 1. Identificação contextual da seção (.kaos-badge)
 * 2. Título principal (.portal-hero-title)
 * 3. Descrição da página (.portal-hero-subtitle)
 * 4. Barra de pesquisa (.portal-global-search — largura controlada por --kaos-hero-search-width)
 * 5. Referências rápidas contextuais (.portal-quick-strip + .portal-cta-primary / .portal-cta-secondary)
 */
export function GlobalContextualHeroHeader({
  ariaLabel,
  eyebrow,
  title,
  titleAs: Title = 'h2',
  description,
  searchPlaceholder,
  searchInputId,
  searchLabel,
  isPrimarySearchLandmark = false,
  searchValue,
  onSearchChange,
  onSearchSubmit,
  onSearchKeyDown,
  onClearSearch,
  clearLabel = 'Limpar',
  searchResultsSlot,
  enableGlobalWikiSearch = false,
  quickLinks,
  quickLinksAriaLabel,
  onNavigate,
  backgroundSrc = '/assets/art/bg-aden-pixel.png',
  backgroundPosition = 'center 28%',
  scrimOpacity = 0.72,
  metaIndicatorsSlot,
  rightPanelSlot,
  compact = false,
}: GlobalContextualHeroHeaderProps) {
  const [internalQuery, setInternalQuery] = useState('')
  const [globalHits, setGlobalHits] = useState<GlobalHeroHit[]>([])
  const [globalLoading, setGlobalLoading] = useState(false)
  const [globalTotal, setGlobalTotal] = useState(0)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const searchAnchorRef = useRef<HTMLDivElement | null>(null)
  const isControlled = searchValue !== undefined
  const query = isControlled ? searchValue : internalQuery

  const setQuery = (next: string) => {
    if (isControlled) {
      onSearchChange?.(next)
    } else {
      setInternalQuery(next)
    }
    if (next.trim().length >= 2) {
      setPopoverOpen(true)
    } else {
      setPopoverOpen(false)
    }
  }

  useEffect(() => {
    const onPointerDown = (ev: MouseEvent) => {
      if (searchAnchorRef.current && !searchAnchorRef.current.contains(ev.target as Node)) {
        setPopoverOpen(false)
      }
    }
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPopoverOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  useEffect(() => {
    if (!enableGlobalWikiSearch) return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setGlobalHits([])
      setGlobalTotal(0)
      setGlobalLoading(false)
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setGlobalLoading(true)
      const [itRes, mobRes, skRes, localMod] = await Promise.all([
        fetchApiItems({ q: trimmed, limit: 5 }, ctrl.signal).catch(() => null),
        fetchApiMonsters({ q: trimmed, limit: 3 }, ctrl.signal).catch(() => null),
        fetchApiSkills({ q: trimmed, category: 'all', limit: 3 }, ctrl.signal).catch(() => null),
        import('../lib/smartSearch').catch(() => null),
      ])
      if (ctrl.signal.aborted) return
      const hits: GlobalHeroHit[] = []
      const seen = new Set<string>()
      for (const it of itRes?.items ?? []) {
        const key = `item:${it.id}`
        if (seen.has(key)) continue
        seen.add(key)
        const itType = String(it.type || '').toLowerCase()
        hits.push({
          id: key,
          kind: itType === 'weapon' ? 'Arma' : itType === 'armor' ? 'Armadura' : itType === 'recipe' ? 'Recipe' : 'Item',
          title: it.name,
          subtitle: `${it.grade || 'NG'} · ID #${it.id}`,
          route: `/encyclopedia?q=${encodeURIComponent(it.name)}`,
          grade: it.grade || undefined,
          assetKind: itType === 'recipe' ? 'recipe' : 'item',
          canonicalId: it.id,
          iconKey: it.icon_file || it.icon_name || null,
        })
      }
      for (const mob of mobRes?.items ?? []) {
        const key = `mob:${mob.id}`
        if (seen.has(key)) continue
        seen.add(key)
        const isRaid = String(mob.npc_type || '').toLowerCase().includes('raid') || String(mob.npc_type || '').toLowerCase().includes('grand')
        hits.push({
          id: key,
          kind: isRaid ? 'Raid Boss' : 'Monstro',
          title: mob.name,
          subtitle: `Lv.${mob.level ?? '?'} · ID #${mob.id}`,
          route: `/encyclopedia?tab=${isRaid ? 'raid-bosses' : 'monsters'}&q=${encodeURIComponent(mob.name)}`,
          assetKind: 'monster',
          canonicalId: mob.id,
        })
      }
      for (const sk of skRes?.items ?? []) {
        const key = `skill:${sk.skill_id}`
        if (seen.has(key)) continue
        seen.add(key)
        hits.push({
          id: key,
          kind: 'Skill',
          title: sk.name,
          subtitle: `ID #${sk.skill_id}`,
          route: `/skills?q=${encodeURIComponent(sk.name)}`,
          assetKind: 'skill',
          canonicalId: sk.skill_id,
          iconKey: sk.icon_file || null,
        })
      }
      const localRes = localMod ? localMod.smartSearch(trimmed, { limit: 6 }) : null
      for (const h of localRes?.hits ?? []) {
        if (hits.length >= 10) break
        if (seen.has(h.id)) continue
        seen.add(h.id)
        hits.push({
          id: h.id,
          kind: h.kind,
          title: h.title,
          subtitle: h.subtitle,
          route: h.route,
          grade: h.grade ?? undefined,
        })
      }
      setGlobalHits(hits.slice(0, 10))
      setGlobalTotal(Math.max(localRes?.totalMatches ?? 0, hits.length))
      setGlobalLoading(false)
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [enableGlobalWikiSearch, query])

  return (
    <section
      className={`portal-hero kaos-contextual-hero ${rightPanelSlot ? 'has-right-panel' : ''}${compact ? ' is-compact' : ''}`}
      aria-label={ariaLabel}
      data-hero-variant={compact ? 'compact' : 'default'}
    >
      {!compact && (
        <div className="portal-hero-bg-clip" aria-hidden="true">
          <img
            src={backgroundSrc}
            alt=""
            aria-hidden="true"
            className="portal-hero-art"
            style={{ objectPosition: backgroundPosition }}
          />
          <div className="portal-hero-scrim" aria-hidden="true" style={{ opacity: scrimOpacity }} />
        </div>
      )}
      <div className={rightPanelSlot ? 'kaos-hero-split' : ''}>
        <div className="portal-hero-content">
          {!compact && <span className="kaos-badge">{eyebrow}</span>}
          <Title className={compact ? 'portal-hero-title sr-only' : 'portal-hero-title'}>{title}</Title>
          {!compact && <p className="portal-hero-subtitle">{description}</p>}

          <div className="portal-search-anchor" ref={searchAnchorRef}>
            <form
              className="portal-global-search"
              role={isPrimarySearchLandmark ? 'search' : undefined}
              onSubmit={(e) => {
                e.preventDefault()
                const trimmed = query.trim()
                if (trimmed) {
                  setPopoverOpen(false)
                  onSearchSubmit(trimmed)
                  if (!isControlled) setInternalQuery('')
                }
              }}
            >
              <label className="sr-only" htmlFor={searchInputId}>{searchLabel}</label>
              <svg
                className="search-icon"
                viewBox="0 0 20 20"
                width="16"
                height="16"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="8.5" cy="8.5" r="5.5" />
                <path d="M13 13l4 4" strokeLinecap="round" />
              </svg>
              <input
                id={searchInputId}
                type={isPrimarySearchLandmark ? 'search' : 'text'}
                inputMode="search"
                placeholder={searchPlaceholder}
                value={query}
                onFocus={() => {
                  if (query.trim().length >= 2) setPopoverOpen(true)
                }}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setPopoverOpen(false)
                  onSearchKeyDown?.(e)
                }}
              />
              {query && (
                <button
                  type="button"
                  className="btn-clear"
                  onClick={() => {
                    setQuery('')
                    setPopoverOpen(false)
                    onClearSearch?.()
                  }}
                >
                  {clearLabel}
                </button>
              )}
            </form>

            {popoverOpen && searchResultsSlot}
            {popoverOpen && !searchResultsSlot && enableGlobalWikiSearch && query.trim().length >= 2 && (
              <div className="portal-search-results is-floating-popover" role="region" aria-label="Resultados da busca global KAOS Wiki">
                <div className="portal-search-head">
                  <strong>
                    {globalLoading
                      ? 'Buscando em toda a KAOS Wiki…'
                      : globalHits.length > 0
                        ? `${globalTotal} resultado(s) globais`
                        : `Nenhum resultado global para "${query.trim()}"`}
                  </strong>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="pill"
                      onClick={() => {
                        setPopoverOpen(false)
                        onNavigate(`/search/${encodeURIComponent(query.trim())}`)
                      }}
                    >
                      Smart Search →
                    </button>
                    <button
                      type="button"
                      className="pill"
                      aria-label="Fechar busca"
                      onClick={() => setPopoverOpen(false)}
                    >
                      ✕
                    </button>
                  </div>
                </div>
                {globalHits.length > 0 && (
                  <div className="portal-search-grid">
                    {globalHits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        className="portal-search-hit"
                        onClick={() => {
                          setPopoverOpen(false)
                          setInternalQuery('')
                          onNavigate(hit.route)
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {hit.assetKind && hit.canonicalId && (
                            <ItemIcon
                              entityKind={hit.assetKind}
                              canonicalId={hit.canonicalId}
                              iconKey={hit.iconKey}
                              name={hit.title}
                              size={24}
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
                )}
              </div>
            )}
          </div>

          <nav className="portal-quick-strip" aria-label={quickLinksAriaLabel}>
            {quickLinks.map((lnk) => (
              <a
                key={`${lnk.href}:${lnk.label}`}
                href={lnk.href}
                className={lnk.primary ? 'portal-cta-primary' : 'portal-cta-secondary'}
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate(lnk.href)
                }}
              >
                <span>{lnk.label}</span>
              </a>
            ))}
            <ShareTriggerButton
              className="portal-cta-secondary"
              context={{
                entityType:
                  typeof window !== 'undefined'
                    ? (window.location.pathname.split('/').filter(Boolean)[0] || 'portal')
                    : 'portal',
                entityId:
                  typeof window !== 'undefined'
                    ? (window.location.pathname.split('/').filter(Boolean)[1] || 'overview')
                    : 'overview',
                title,
                description,
                canonicalPath: typeof window !== 'undefined' ? window.location.pathname : '/',
                highlights: [eyebrow],
              }}
            />
          </nav>

          {metaIndicatorsSlot}
        </div>

        {rightPanelSlot && <aside className="kaos-hero-right-panel">{rightPanelSlot}</aside>}
      </div>
    </section>
  )
}
