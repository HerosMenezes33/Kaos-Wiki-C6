interface PlayerHubBackgroundProps {
  imageUrl?: string
}

/**
 * Immersive medieval Lineage II background layer for the Player Hub section.
 * Designed for future Visual Site Manager configuration without hurting legibility.
 */
export function PlayerHubBackground({ imageUrl = '/assets/portal2/bg-portal2-aden-c6.webp' }: PlayerHubBackgroundProps) {
  return (
    <div className="khub-bg-layer" aria-hidden="true">
      <div
        className="khub-bg-image"
        style={{ backgroundImage: `url('${imageUrl}')` }}
      />
      <div className="khub-bg-vignette" />
      <div className="khub-bg-ornament-top" />
      <div className="khub-bg-ornament-bottom" />
    </div>
  )
}
