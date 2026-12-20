import { KaosToolIcon } from '../visual/KaosToolIcon'
import { ItemIcon } from '../visual/KaosVisualKit'
import type { ShortLang } from '../../lib/heroAndPortalI18n'
import type { PlayerHubTileItem } from './playerHubData'

interface PlayerHubNavigationTileProps {
  item: PlayerHubTileItem
  lang: ShortLang
  onNavigate: (route: string) => void
}

/**
 * Individual Retro RPG navigation button tile:
 * - Centered original Interlude C6 / KAOS Tool icon (44px) inside recessed bevelled socket
 * - Crisp label centered below
 * - Full clickable hit area, hover gold glow & subtle elevation, keyboard accessible
 */
export function PlayerHubNavigationTile({ item, lang, onNavigate }: PlayerHubNavigationTileProps) {
  const label = item.label[lang]
  return (
    <button
      type="button"
      className="khub-tile"
      data-testid={`khub-tile-${item.id}`}
      onClick={() => onNavigate(item.route)}
    >
      <span className="khub-tile-socket" aria-hidden="true">
        {item.toolIcon ? (
          <KaosToolIcon toolId={item.toolIcon} name={label} size={44} decorative />
        ) : item.iconKey ? (
          <img
            src={`/assets/l2-icons/${item.iconKey}`}
            alt=""
            aria-hidden="true"
            width={44}
            height={44}
            loading="eager"
            decoding="async"
            className="khub-tile-icon-img"
          />
        ) : (
          <ItemIcon
            canonicalId={String(item.iconId ?? 0)}
            iconKey={item.iconKey}
            name={label}
            size={44}
            decorative
          />
        )}
      </span>
      <span className="khub-tile-label">{label}</span>
    </button>
  )
}
