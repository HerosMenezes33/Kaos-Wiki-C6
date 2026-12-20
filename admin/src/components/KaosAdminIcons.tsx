import type { SVGProps } from 'react'

export type KaosAdminIconName =
  | 'dashboard'
  | 'monitoring'
  | 'infrastructure'
  | 'cms'
  | 'wiki'
  | 'pages'
  | 'media'
  | 'users'
  | 'clans'
  | 'moderation'
  | 'supporters'
  | 'advertising'
  | 'database'
  | 'automations'
  | 'security'
  | 'audit'
  | 'backups'
  | 'settings'
  | 'share'
  | 'languages'
  | 'search'
  | 'sun'
  | 'moon'
  | 'bell'
  | 'logout'
  | 'chevron-left'
  | 'chevron-right'
  | 'refresh'
  | 'plus'
  | 'check'
  | 'warning'
  | 'error'
  | 'upload'
  | 'external'
  | 'command'
  | 'play'
  | 'stop'
  | 'rollback'

interface KaosAdminIconProps extends SVGProps<SVGSVGElement> {
  name: KaosAdminIconName
  size?: number
}

/**
 * KAOS Admin Icons — Standardized custom SVG icon library (zero emojis).
 * Combines crisp technical geometry with subtle Lineage II Interlude heraldic cues.
 */
export function KaosAdminIcon({ name, size = 18, ...rest }: KaosAdminIconProps) {
  const base: SVGProps<SVGSVGElement> = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...rest,
  }

  switch (name) {
    case 'dashboard':
      return (
        <svg {...base}>
          <rect x="3" y="3" width="8" height="9" rx="2" />
          <rect x="13" y="3" width="8" height="5" rx="2" />
          <rect x="13" y="10" width="8" height="11" rx="2" />
          <rect x="3" y="14" width="8" height="7" rx="2" />
        </svg>
      )
    case 'monitoring':
      return (
        <svg {...base}>
          <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
          <circle cx="19" cy="6" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'infrastructure':
      return (
        <svg {...base}>
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <path d="M7 7h.01M7 17h.01M11 7h6M11 17h6" />
        </svg>
      )
    case 'cms':
      return (
        <svg {...base}>
          <path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
          <path d="M15 4v4h4M8 11h8M8 15h6M8 18h4" />
        </svg>
      )
    case 'wiki':
      return (
        <svg {...base}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2V5.5Z" />
        </svg>
      )
    case 'pages':
      return (
        <svg {...base}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18M9 9v11" />
        </svg>
      )
    case 'media':
      return (
        <svg {...base}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 15-4.5-4.5L9 18l-2.5-2.5L3 19" />
        </svg>
      )
    case 'users':
      return (
        <svg {...base}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M17.5 14.5c2 .4 3.5 2 3.5 4.5" />
        </svg>
      )
    case 'clans':
      return (
        <svg {...base}>
          <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
          <path d="M12 8v6M9.5 11h5" />
        </svg>
      )
    case 'moderation':
      return (
        <svg {...base}>
          <path d="M12 3 4 7v5c0 4.8 3.4 8.2 8 9 4.6-.8 8-4.2 8-9V7l-8-4Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )
    case 'supporters':
      return (
        <svg {...base}>
          <path d="M4 18h16l-1.5-9-4 3.5L12 6l-2.5 6.5-4-3.5L4 18Z" />
          <path d="M5 21h14" />
        </svg>
      )
    case 'advertising':
      return (
        <svg {...base}>
          <path d="M4 11V8l12-4v14l-12-4v-3Z" />
          <path d="M16 9.5a3 3 0 0 1 0 5M7 14.5l1.2 4.5" />
        </svg>
      )
    case 'database':
      return (
        <svg {...base}>
          <ellipse cx="12" cy="6" rx="8" ry="3" />
          <path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
          <path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </svg>
      )
    case 'automations':
      return (
        <svg {...base}>
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
        </svg>
      )
    case 'security':
      return (
        <svg {...base}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2" />
        </svg>
      )
    case 'audit':
      return (
        <svg {...base}>
          <path d="M6 3h12a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2-2-1.5V4a1 1 0 0 1 1-1Z" />
          <path d="M9 8h6M9 12h6M9 16h3" />
        </svg>
      )
    case 'backups':
      return (
        <svg {...base}>
          <path d="M4 14.5A4.5 4.5 0 0 1 8.2 10 5.5 5.5 0 0 1 19 11.5a3.5 3.5 0 0 1 .5 6.9" />
          <path d="M12 12v8m0 0-3-3m3 3 3-3" />
        </svg>
      )
    case 'settings':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      )
    case 'share':
      return (
        <svg {...base}>
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="m8.2 10.9 7.5-4.7M8.2 13.1l7.5 4.7" />
        </svg>
      )
    case 'languages':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
        </svg>
      )
    case 'search':
      return (
        <svg {...base}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </svg>
      )
    case 'sun':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      )
    case 'moon':
      return (
        <svg {...base}>
          <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" />
        </svg>
      )
    case 'bell':
      return (
        <svg {...base}>
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      )
    case 'logout':
      return (
        <svg {...base}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5M21 12H9" />
        </svg>
      )
    case 'chevron-left':
      return (
        <svg {...base}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      )
    case 'chevron-right':
      return (
        <svg {...base}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      )
    case 'refresh':
      return (
        <svg {...base}>
          <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      )
    case 'plus':
      return (
        <svg {...base}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )
    case 'check':
      return (
        <svg {...base}>
          <path d="m5 13 4 4L19 7" />
        </svg>
      )
    case 'warning':
      return (
        <svg {...base}>
          <path d="M12 3 2.5 20h19L12 3Z" />
          <path d="M12 9v5M12 17h.01" />
        </svg>
      )
    case 'error':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15 9-6 6M9 9l6 6" />
        </svg>
      )
    case 'upload':
      return (
        <svg {...base}>
          <path d="M12 16V4m0 0-4 4m4-4 4 4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      )
    case 'external':
      return (
        <svg {...base}>
          <path d="M14 4h6v6M10 14 20 4M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
        </svg>
      )
    case 'command':
      return (
        <svg {...base}>
          <path d="M7 9a2 2 0 1 1 2-2v10a2 2 0 1 1-2-2h10a2 2 0 1 1-2 2V7a2 2 0 1 1 2 2H7Z" />
        </svg>
      )
    case 'play':
      return (
        <svg {...base}>
          <path d="m7 5 12 7-12 7V5Z" />
        </svg>
      )
    case 'stop':
      return (
        <svg {...base}>
          <rect x="6" y="6" width="12" height="12" rx="1.5" />
        </svg>
      )
    case 'rollback':
      return (
        <svg {...base}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      )
  }
}
