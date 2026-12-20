import type { ShortLang } from '../../lib/heroAndPortalI18n'
import { PlayerHubCategoryHeader } from './PlayerHubCategoryHeader'
import { PlayerHubNavigationTile } from './PlayerHubNavigationTile'
import type { PlayerHubCategoryConfig } from './playerHubData'

interface PlayerHubCategoryCardProps {
  category: PlayerHubCategoryConfig
  lang: ShortLang
  onNavigate: (route: string) => void
}

/**
 * Framed medieval gold category card:
 * - Metallic bevelled gold frame with subtle corner accents
 * - Illustrated header with right-weighted C6 art + emblem + title/subtitle
 * - 4-column x 2-row tile grid on desktop
 * - For 6-item categories (Economy & Knowledge), fills the remaining 2-column slot
 *   with a discreet artistic C6 vignette (zero fake buttons or links)
 */
export function PlayerHubCategoryCard({ category, lang, onNavigate }: PlayerHubCategoryCardProps) {
  return (
    <article
      className="khub-card"
      data-category={category.id}
      data-testid={`p2v-group-${category.id}`}
    >
      <span className="khub-corner is-tl" aria-hidden="true" />
      <span className="khub-corner is-tr" aria-hidden="true" />
      <span className="khub-corner is-bl" aria-hidden="true" />
      <span className="khub-corner is-br" aria-hidden="true" />

      <PlayerHubCategoryHeader category={category} lang={lang} />

      <div className="khub-card-sep" aria-hidden="true" />

      <div className="khub-tile-grid" role="list">
        {category.items.map((item) => (
          <div key={`${category.id}-${item.id}`} role="listitem" className="khub-tile-cell">
            <PlayerHubNavigationTile item={item} lang={lang} onNavigate={onNavigate} />
          </div>
        ))}

        {category.accentArtwork && (
          <div className="khub-accent-slot" aria-hidden="true">
            <img
              src={category.accentArtwork.image}
              alt=""
              loading="eager"
              decoding="async"
              className="khub-accent-img"
            />
            <div className="khub-accent-scrim" />
            <div className="khub-accent-meta">
              <span className="khub-accent-badge">{category.accentArtwork.badge[lang]}</span>
              <span className="khub-accent-caption">{category.accentArtwork.caption[lang]}</span>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
