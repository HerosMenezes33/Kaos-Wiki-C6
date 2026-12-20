import './kaos-brand-identity.css'

export type KaosLogoVariant = 'master' | '512' | '256' | '128' | '64' | 'wm-gold' | 'wm-translucent' | 'wm-mono-light' | 'wm-mono-dark' | 'wm-compact' | 'wm-horizontal'

const LOGO_SRC_MAP: Record<KaosLogoVariant, string> = {
  master: '/assets/brand/kaos-wiki/logos/kaos-ii-logo-master.webp',
  '512': '/assets/brand/kaos-wiki/logos/kaos-ii-logo-512.webp',
  '256': '/assets/brand/kaos-wiki/logos/kaos-ii-logo-256.webp',
  '128': '/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp?v=kaosii2',
  '64': '/assets/brand/kaos-wiki/logos/kaos-ii-logo-64.webp',
  'wm-gold': '/assets/brand/kaos-wiki/watermarks/wm-gold.webp',
  'wm-translucent': '/assets/brand/kaos-wiki/watermarks/wm-translucent.webp',
  'wm-mono-light': '/assets/brand/kaos-wiki/watermarks/wm-mono-light.webp',
  'wm-mono-dark': '/assets/brand/kaos-wiki/watermarks/wm-mono-dark.webp',
  'wm-compact': '/assets/brand/kaos-wiki/watermarks/wm-compact.webp',
  'wm-horizontal': '/assets/brand/kaos-wiki/watermarks/wm-horizontal.webp',
}

interface KaosBrandLogoProps {
  variant?: KaosLogoVariant
  size?: number
  alt?: string
  className?: string
  decorative?: boolean
}

/**
 * Official Independent KAOS + II Retro Gold Emblem (true RGBA transparency).
 * Preserves exact geometry and aged-gold metallic finish across all sizes.
 */
export function KaosBrandLogo({
  variant = '64',
  size = 36,
  alt = 'KAOS Wiki — Lineage II Interlude C6',
  className = '',
  decorative = false,
}: KaosBrandLogoProps) {
  return (
    <img
      src={LOGO_SRC_MAP[variant]}
      alt={decorative ? '' : alt}
      aria-hidden={decorative ? true : undefined}
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      className={`kaos-brand-logo-img ${className}`.trim()}
      style={{ width: size, height: size }}
    />
  )
}
