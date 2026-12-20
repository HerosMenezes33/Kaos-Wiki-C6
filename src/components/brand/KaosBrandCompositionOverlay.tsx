import { KaosBrandLogo, type KaosLogoVariant } from './KaosBrandLogo'
import './kaos-brand-identity.css'

export type CompositionMode = 'institutional' | 'category-banner' | 'environmental' | 'watermark-only'

interface KaosBrandCompositionOverlayProps {
  mode: CompositionMode
  title?: string
  subtitle?: string
  description?: string
  chronicle?: string
  logoVariant?: KaosLogoVariant
  watermarkPosition?: 'bottom-right' | 'bottom-left' | 'top-right'
  className?: string
}

/**
 * KAOS Visual Identity Engine — Dynamic Layered HTML/CSS Composition Overlay.
 * Layers the official KAOS + II emblem and retro aged-gold typography over any
 * existing background/card/screenshot without modifying the underlying asset,
 * preserving full 4-language (PT/EN/RU/ES) and responsive support.
 */
export function KaosBrandCompositionOverlay({
  mode,
  title,
  subtitle,
  description,
  chronicle,
  logoVariant,
  watermarkPosition = 'bottom-right',
  className = '',
}: KaosBrandCompositionOverlayProps) {
  if (mode === 'watermark-only') {
    return (
      <div
        className={`kaos-brand-wm-layer is-${watermarkPosition} ${className}`.trim()}
        aria-hidden="true"
      >
        <KaosBrandLogo variant={logoVariant ?? 'wm-translucent'} size={44} decorative />
      </div>
    )
  }

  return (
    <div className={`kaos-brand-overlay is-${mode} ${className}`.trim()}>
      <div className="kaos-brand-overlay-emblem">
        <KaosBrandLogo variant={logoVariant ?? '128'} size={mode === 'institutional' ? 84 : 68} decorative />
      </div>
      <div className="kaos-brand-overlay-copy">
        {chronicle && <span className="kaos-brand-chronicle-ribbon">{chronicle}</span>}
        {title && <h2 className="kaos-brand-retro-title">{title}</h2>}
        {subtitle && <div className="kaos-brand-retro-subtitle">{subtitle}</div>}
        {description && <p className="kaos-brand-retro-desc">{description}</p>}
      </div>
    </div>
  )
}
