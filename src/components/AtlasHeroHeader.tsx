import { getLocalizedModuleHero } from '../lib/heroAndPortalI18n'
import { useI18n } from '../lib/i18nContext'
import type { ModuleId } from '../lib/router'
import { GlobalContextualHeroHeader } from './GlobalContextualHeroHeader'
import './atlas-hero-compact.css'

/** Order 11 (V15): modules whose art hero was removed — only search + quick links remain in a compact bar. */
const COMPACT_HERO_MODULES = new Set<string>(['mechanics'])

interface AtlasHeroHeaderProps {
  moduleId: ModuleId | 'not-found'
  onNavigate: (to: string) => void
}

const MODULE_HERO_MEDIA: Partial<Record<ModuleId, { src: string; pos: string; scrim?: number }>> = {
  skills: { src: '/assets/hero-banners/hero-skills.webp', pos: 'center 20%', scrim: 0.72 },
  mechanics: { src: '/assets/hero-banners/hero-mechanics.webp', pos: 'center 35%', scrim: 0.72 },
  craft: { src: '/assets/hero-banners/hero-craft.webp', pos: 'center 28%', scrim: 0.72 },
  workshop: { src: '/assets/hero-banners/hero-workshop.webp', pos: 'center 26%', scrim: 0.72 },
  simulator: { src: '/assets/hero-banners/hero-simulator.webp', pos: 'center 22%', scrim: 0.72 },
  farm: { src: '/assets/hero-banners/hero-farm.webp', pos: 'center 42%', scrim: 0.72 },
  map: { src: '/assets/hero-banners/hero-map.webp', pos: 'center 42%', scrim: 0.72 },
  graph: { src: '/assets/hero-banners/hero-graph.webp', pos: 'center 35%', scrim: 0.72 },
  profile: { src: '/assets/hero-banners/hero-profile.webp', pos: 'center 20%', scrim: 0.74 },
  companion: { src: '/assets/hero-banners/hero-companion.webp', pos: 'center 22%', scrim: 0.72 },
  clan: { src: '/assets/hero-banners/hero-clan.webp', pos: 'center 35%', scrim: 0.74 },
  servers: { src: '/assets/mechanics-covers/castle-siege-b972805b.jpg', pos: 'center 36%', scrim: 0.68 },
  community: { src: '/assets/hero-banners/hero-community.webp', pos: 'center 24%', scrim: 0.74 },
  quests: { src: '/assets/hero-banners/hero-quests.webp', pos: 'center 18%', scrim: 0.74 },
  luxury: { src: '/assets/hero-banners/hero-luxury.webp', pos: 'center 24%', scrim: 0.72 },
  augmentation: { src: '/assets/hero-banners/hero-mechanics.webp', pos: 'center 30%', scrim: 0.72 },
  'mob-comparator': { src: '/assets/hero-banners/hero-farm.webp', pos: 'center 35%', scrim: 0.72 },
  'msg-editor': { src: '/assets/hero-banners/hero-clan.webp', pos: 'center 30%', scrim: 0.74 },
  'teleport-cost': { src: '/assets/hero-banners/hero-map.webp', pos: 'center 42%', scrim: 0.72 },
  'tier-list': { src: '/assets/hero-banners/hero-skills.webp', pos: 'center 22%', scrim: 0.72 },
  'xp-curve': { src: '/assets/hero-banners/hero-simulator.webp', pos: 'center 24%', scrim: 0.72 },
  about: { src: '/assets/hero-banners/hero-encyclopedia-equip.webp', pos: 'center 24%', scrim: 0.72 },
}

export function AtlasHeroHeader({ moduleId, onNavigate }: AtlasHeroHeaderProps) {
  const { locale } = useI18n()
  if (moduleId === 'portal' || moduleId === 'recipes' || moduleId === 'not-found' || moduleId === 'workspace') {
    return null
  }
  const cfg = getLocalizedModuleHero(moduleId, locale)
  if (!cfg) return null
  const media = MODULE_HERO_MEDIA[moduleId]
  const compact = COMPACT_HERO_MODULES.has(moduleId)

  return (
    <div className={compact ? 'kaos-hero-outer kaos-hero-outer--compact' : 'kaos-hero-outer'}>
      <GlobalContextualHeroHeader
        ariaLabel={cfg.title}
        eyebrow={cfg.eyebrow}
        title={cfg.title}
        titleAs={moduleId === 'craft' || moduleId === 'graph' || moduleId === 'mechanics' || moduleId === 'map' ? 'h1' : 'h2'}
        description={cfg.description}
        searchPlaceholder={cfg.searchPlaceholder}
        searchInputId="module-hero-search-input"
        searchLabel={cfg.searchPlaceholder}
        isPrimarySearchLandmark={false}
        enableGlobalWikiSearch
        onSearchSubmit={(trimmed) => onNavigate(`/search/${encodeURIComponent(trimmed)}`)}
        quickLinks={cfg.quickLinks}
        quickLinksAriaLabel={cfg.title}
        onNavigate={onNavigate}
        backgroundSrc={media?.src ?? '/assets/hero-banners/hero-encyclopedia-equip.webp'}
        backgroundPosition={media?.pos ?? 'center 28%'}
        scrimOpacity={media?.scrim ?? 0.72}
        compact={compact}
      />
    </div>
  )
}
