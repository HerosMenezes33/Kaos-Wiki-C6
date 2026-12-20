import './player-hub.css'
import type { ShortLang } from '../../lib/heroAndPortalI18n'
import { PlayerHubBackground } from './PlayerHubBackground'
import { PlayerHubCategoryCard } from './PlayerHubCategoryCard'
import { PlayerHubSectionDivider } from './PlayerHubSectionDivider'
import { PLAYER_HUB_CATEGORIES, type PlayerHubCategoryConfig } from './playerHubData'

export interface PlayerHubSectionProps {
  lang: ShortLang
  eyebrow: string
  title: string
  subtitle: string
  onNavigate: (route: string) => void
  categories?: PlayerHubCategoryConfig[]
  backgroundUrl?: string
}

/**
 * Central do Jogador — Premium Medieval Retro RPG Section.
 * Modular, theme-aware (Dark/Light), 4-language, Visual Site Manager ready.
 */
export function PlayerHubSection({
  lang,
  eyebrow,
  title,
  subtitle,
  onNavigate,
  categories = PLAYER_HUB_CATEGORIES,
  backgroundUrl,
}: PlayerHubSectionProps) {
  return (
    <section
      className="khub-section"
      aria-labelledby="p2v-central-heading"
      data-testid="p2v-central"
    >
      <PlayerHubBackground imageUrl={backgroundUrl} />

      <div className="khub-inner">
        <header className="khub-header">
          <span className="khub-eyebrow">{eyebrow}</span>
          <h2 id="p2v-central-heading" className="khub-title">
            {title}
          </h2>
          <PlayerHubSectionDivider />
          <p className="khub-subtitle">{subtitle}</p>
        </header>

        <div className="khub-grid" data-testid="khub-category-grid">
          {categories.map((cat) => (
            <PlayerHubCategoryCard
              key={cat.id}
              category={cat}
              lang={lang}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
