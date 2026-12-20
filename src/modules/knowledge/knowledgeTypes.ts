import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type LocalizedText = Record<ShortLang, string>

export interface PillarStat {
  label: LocalizedText
  value: string
  hint?: LocalizedText
}

export interface PillarTable {
  id: string
  title: LocalizedText
  headers: Record<ShortLang, string[]>
  rows: Array<{
    iconId?: number
    iconKey?: string
    cells: string[]
    route?: string
  }>
}

export interface PillarSection {
  id: string
  /** @deprecated V13 burned banner — use `banners` (O16 KnowledgeSectionBanner). Kept for backwards compatibility. */
  bannerImage?: string
  /** O16 — intermediate section banners (art + localized HTML overlay). */
  banners?: SectionBannerSpec[]
  title: LocalizedText
  summary: LocalizedText
  bullets?: Record<ShortLang, string[]>
  tables?: PillarTable[]
  callouts?: Array<{
    tone: 'gold' | 'info' | 'warn'
    title: LocalizedText
    body: LocalizedText
  }>
}

/**
 * O16 — Intermediate section banner slot (Order 03).
 * - `image`: final art (only set when the file exists on disk — avoids 404 at runtime).
 * - `pendingArt`: expected path/size of the art still to be delivered by the art director.
 * - `fallbackImage`: existing local art used meanwhile (unbranded).
 * - `burned`: image already carries logo/title (legacy v13) → overlay is not rendered.
 */
export interface SectionBannerSpec {
  id: string
  title: LocalizedText
  description: LocalizedText
  image?: string
  fallbackImage?: string
  focus?: string
  burned?: boolean
  pendingArt?: string
  /** Icon keys (public/assets/l2-icons/<key>) shown as badges in the overlay. */
  icons?: string[]
  /** Where inside the section: top (default), after-summary, after-bullets, before table id, after table id. */
  placement?: 'top' | 'after-summary' | 'after-bullets' | `before:${string}` | `after:${string}`
}

export interface PillarLink {
  label: LocalizedText
  desc: LocalizedText
  route: string
  iconId: number
  iconKey?: string
}

export interface KnowledgePillarConfig {
  id: 'seven-signs' | 'olympiad' | 'clan-hall'
  route: string
  heroImage: string
  /** O16 — true when heroImage already has logo/title burned in (legacy v13). Default false = HTML overlay. */
  heroBranded?: boolean
  /** O16 — short localized tagline shown under the H1 in the hero overlay. */
  heroTagline?: LocalizedText
  /** O16 — CSS object-position for the hero art (art-swap safe framing). */
  heroFocus?: string
  heroAlt: LocalizedText
  eyebrow: LocalizedText
  title: LocalizedText
  subtitle: LocalizedText
  chronicleTag: string
  stats: PillarStat[]
  sections: PillarSection[]
  relatedLinks: PillarLink[]
  sourceNote: LocalizedText
}
