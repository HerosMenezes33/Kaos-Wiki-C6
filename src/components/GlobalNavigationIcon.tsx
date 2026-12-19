import type { ReactNode } from 'react'
import type { NavigationIconId } from '../config/globalNavigation'

interface GlobalNavigationIconProps {
  icon: NavigationIconId | 'user' | 'menu' | 'close'
  size?: number
}

export function GlobalNavigationIcon({ icon, size = 18 }: GlobalNavigationIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }

  const paths: Record<string, ReactNode> = {
    wiki: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5Z" /><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5Z" /></>,
    database: <><ellipse cx="12" cy="5" rx="7.5" ry="3" /><path d="M4.5 5v7c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V5" /><path d="M4.5 12v7c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-7" /></>,
    armor: <path d="m8 3 4 2 4-2 3 4-2 3v10H7V10L5 7Z" />,
    weapon: <><path d="m5 19 4-4" /><path d="m7 17 2 2" /><path d="M9 15 19 5l1-3-3 1L7 13Z" /></>,
    skills: <><path d="M12 3v18M3 12h18" /><circle cx="12" cy="12" r="7" /></>,
    quests: <><path d="M6 3h12v18H6z" /><path d="M9 7h6M9 11h6M9 15h4" /></>,
    signs: <><circle cx="12" cy="12" r="8" /><path d="M12 4v16M4 12h16" /></>,
    olympiad: <><path d="M8 4h8v4a4 4 0 0 1-8 0Z" /><path d="M8 6H4a4 4 0 0 0 4 4M16 6h4a4 4 0 0 1-4 4M12 12v5M8 21h8M9 17h6" /></>,
    'clan-hall': <><path d="M4 21V9l8-6 8 6v12" /><path d="M8 21v-7h8v7M3 9h18" /></>,
    mechanics: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" /><path d="M9 3v15M15 6v15" /></>,
    recipes: <><path d="M6 3h12v18H6z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    workshop: <><path d="m4 20 7-7" /><path d="m14 4 6 6-4 4-6-6Z" /><path d="m3 21 3-1-2-2Z" /></>,
    farm: <><path d="M12 21V9" /><path d="M12 14c-4 0-7-2-7-6 4 0 7 2 7 6ZM12 11c4 0 7-2 7-6-4 0-7 2-7 6Z" /></>,
    teleport: <><circle cx="12" cy="12" r="8" /><path d="m9 8 6 4-6 4Z" /></>,
    market: <><path d="M4 8h16l-1 13H5Z" /><path d="M8 8a4 4 0 0 1 8 0M8 13h8" /></>,
    community: <><circle cx="8" cy="9" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13 19a4 4 0 0 1 8 0" /></>,
    servers: <><rect x="4" y="3" width="16" height="6" rx="2" /><rect x="4" y="15" width="16" height="6" rx="2" /><path d="M8 6h.01M8 18h.01M12 6h5M12 18h5" /></>,
    about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  }

  return <svg {...common}>{paths[icon]}</svg>
}
