/**
 * Ornate medieval gold hairline divider with central filigree diamond.
 */
export function PlayerHubSectionDivider() {
  return (
    <div className="khub-divider" aria-hidden="true">
      <span className="khub-divider-line" />
      <svg className="khub-divider-emblem" width="28" height="14" viewBox="0 0 28 14" fill="none">
        <path d="M14 1L20 7L14 13L8 7L14 1Z" stroke="currentColor" strokeWidth="1.25" fill="rgba(217,182,107,0.18)" />
        <circle cx="14" cy="7" r="2" fill="currentColor" />
        <path d="M1 7H6M22 7H27" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
      <span className="khub-divider-line" />
    </div>
  )
}
