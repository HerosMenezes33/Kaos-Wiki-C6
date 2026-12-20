import { useState } from 'react'
import type { ShortLang } from '../../lib/heroAndPortalI18n'
import type { SectionBannerSpec } from './knowledgeTypes'

const LOGO_SRC = '/assets/brand/kaos-wiki/logos/kaos-ii-logo-256.webp'
const LOGO_SRCSET = '/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp 128w, /assets/brand/kaos-wiki/logos/kaos-ii-logo-256.webp 256w'
export const KAOS_EYEBROW = 'KAOS WIKI · INTERLUDE C6'

interface OverlayProps {
  title: string
  description?: string
  icons?: string[]
  headingLevel?: 1 | 0
  size?: 'hero' | 'section'
}

/** Shared approved v13 look rendered in HTML: solid logo · eyebrow · gold title · divider · description. */
export function KaosBrandOverlay({ title, description, icons, headingLevel = 0, size = 'section' }: OverlayProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'p'
  return (
    <div className={`kp-brand-overlay kp-brand-overlay--${size}`}>
      <img
        className="kp-brand-logo"
        src={LOGO_SRC}
        srcSet={LOGO_SRCSET}
        sizes={size === 'hero' ? '(max-width: 640px) 72px, 150px' : '(max-width: 640px) 56px, 110px'}
        alt=""
        aria-hidden="true"
        decoding="async"
      />
      <div className="kp-brand-text">
        <span className="kp-brand-eyebrow">{KAOS_EYEBROW}</span>
        <Heading className="kp-brand-title">{title}</Heading>
        <span className="kp-brand-divider" aria-hidden="true" />
        {description && <p className="kp-brand-desc">{description}</p>}
        {icons && icons.length > 0 && (
          <span className="kp-brand-icons" aria-hidden="true">
            {icons.map((ic) => (
              <img key={ic} src={`/assets/l2-icons/${ic}`} alt="" width={28} height={28} loading="lazy" decoding="async" />
            ))}
          </span>
        )}
      </div>
    </div>
  )
}

interface BannerProps {
  spec: SectionBannerSpec
  lang: ShortLang
}

/**
 * O16 — Reusable intermediate section banner for Knowledge subpages (Order 03).
 * Art (final → fallback → graceful gradient) + localized HTML overlay (4 languages).
 */
export function KnowledgeSectionBanner({ spec, lang }: BannerProps) {
  const sources = [spec.image, spec.fallbackImage].filter(Boolean) as string[]
  const [srcIdx, setSrcIdx] = useState(0)
  const src = sources[srcIdx]
  const title = spec.title[lang]
  const description = spec.description[lang]
  const isPlaceholder = !spec.image

  return (
    <figure
      className={`kp-sbanner${spec.burned ? ' is-burned' : ''}${src ? '' : ' is-empty'}`}
      data-banner-id={spec.id}
      data-pending-art={isPlaceholder && spec.pendingArt ? spec.pendingArt : undefined}
    >
      {src ? (
        <img
          className="kp-sbanner-img"
          src={src}
          alt={spec.burned ? title : ''}
          aria-hidden={spec.burned ? undefined : true}
          loading="lazy"
          decoding="async"
          style={spec.focus ? { objectPosition: spec.focus } : undefined}
          onError={() => setSrcIdx((i) => i + 1)}
        />
      ) : (
        <div className="kp-sbanner-fallback" aria-hidden="true" />
      )}
      {!spec.burned && (
        <>
          <div className="kp-sbanner-scrim" aria-hidden="true" />
          <figcaption className="kp-sbanner-caption">
            <KaosBrandOverlay title={title} description={description} icons={spec.icons} />
          </figcaption>
        </>
      )}
    </figure>
  )
}
