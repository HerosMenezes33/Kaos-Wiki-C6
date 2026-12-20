import type { ShortLang } from '../../lib/heroAndPortalI18n'
import type { PlayerHubCategoryConfig } from './playerHubData'

interface PlayerHubCategoryHeaderProps {
  category: PlayerHubCategoryConfig
  lang: ShortLang
}

/**
 * Illustrated medieval category header:
 * - Authentic C6 illustration weighted right
 * - Smooth left-to-right dark gradient scrim for title/subtitle legibility
 * - Framed category emblem icon + serif medieval title + descriptive subtitle
 */
export function PlayerHubCategoryHeader({ category, lang }: PlayerHubCategoryHeaderProps) {
  return (
    <header className="khub-cat-header">
      <img
        className="khub-cat-art"
        src={category.banner}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        style={{ objectPosition: category.bannerPosition ?? 'right center' }}
      />
      <div className="khub-cat-scrim" aria-hidden="true" />
      <div className="khub-cat-header-content">
        <span className="khub-cat-emblem" aria-hidden="true">
          <img
            src={`/assets/l2-icons/${category.emblemIcon}`}
            alt=""
            width={30}
            height={30}
            loading="eager"
            decoding="async"
          />
        </span>
        <div className="khub-cat-titles">
          <h3 className="khub-cat-title">{category.title[lang]}</h3>
          <p className="khub-cat-sub">{category.subtitle[lang]}</p>
        </div>
      </div>
    </header>
  )
}
