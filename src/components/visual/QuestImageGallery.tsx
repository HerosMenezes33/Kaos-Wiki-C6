/**
 * KAOS Quest Image Gallery (Section 18)
 * Unified non-cropping gallery component for ALL quests regardless of image count (1, 2, 3, 4+).
 * Uses a fixed 4-column responsive grid (desktop 4, tablet 2, mobile 1) aligned left so a single
 * illustrative image occupies strictly ONE card without stretching or cropping (object-fit: contain).
 */
import type { LightboxImageItem } from './GlobalImageLightbox'

export interface QuestImageGalleryProps {
  images: LightboxImageItem[]
  ariaLabel: string
  onOpenImage: (images: LightboxImageItem[], index: number) => void
}

export function QuestImageGallery({ images, ariaLabel, onOpenImage }: QuestImageGalleryProps) {
  if (!images || images.length === 0) return null

  return (
    <div
      className="kaos-quest-image-gallery"
      aria-label={ariaLabel}
      data-testid="quest-image-gallery"
      data-image-count={images.length}
    >
      {images.map((img, idx) => (
        <figure key={`${img.src}-${idx}`} className="kaos-qig-card" data-testid="quest-image-card">
          <button
            type="button"
            className="kaos-qig-btn"
            title={`Ampliar: ${img.caption || img.alt}`}
            onClick={() => onOpenImage(images, idx)}
          >
            <img
              src={img.src}
              alt={img.alt}
              className="kaos-qig-img"
              loading="lazy"
              decoding="async"
            />
          </button>
          {img.caption && <figcaption className="kaos-qig-caption">{img.caption}</figcaption>}
        </figure>
      ))}
    </div>
  )
}
