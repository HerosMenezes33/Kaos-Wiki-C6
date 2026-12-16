import { ContextualShowcase, type ContextualShowcaseItem } from './ContextualShowcase'

export interface ShowcaseSlideItem {
  id: string
  title: string
  description: string
  category: string
  requirement?: string | null
  href: string
  coverSrc: string
  ctaLabel?: string
  badgeTone?: 'gold' | 'blue' | 'purple' | 'green' | 'orange' | 'red'
}

export interface DynamicContentShowcaseProps {
  items: ShowcaseSlideItem[]
  onNavigate: (to: string) => void
  intervalMs?: number
  ariaLabel?: string
  eyebrow?: string
  className?: string
  testId?: string
}

/**
 * Compatibility adapter delegating directly to the global Design System `ContextualShowcase`
 * (40/60 Glassmorphism, 12s synchronized segmented progress bar, Pause/Play, preloading).
 */
export function DynamicContentShowcase({
  items,
  onNavigate,
  intervalMs = 12000,
  ariaLabel,
  eyebrow,
  className = '',
  testId = 'dynamic-content-showcase',
}: DynamicContentShowcaseProps) {
  const mapped: ContextualShowcaseItem[] = items.map((s) => ({
    id: s.id,
    type: 'guide',
    tone: s.badgeTone ?? 'gold',
    route: s.href,
    title: s.title,
    category: s.category,
    meta: s.requirement ?? undefined,
    description: s.description,
    backgroundSrc: s.coverSrc,
    ctaLabel: s.ctaLabel,
  }))

  return (
    <ContextualShowcase
      items={mapped}
      onNavigate={onNavigate}
      heading={eyebrow}
      ariaLabel={ariaLabel}
      autoRotateMs={intervalMs}
      className={className}
      testId={testId}
    />
  )
}
