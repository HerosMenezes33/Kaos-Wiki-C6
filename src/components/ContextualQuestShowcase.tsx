import {
  ContextualShowcase,
  SPECIAL_ABILITIES_SHOWCASE_ITEMS,
  type ContextualShowcaseItem,
} from './ContextualShowcase'
import type { ShortLang } from '../lib/heroAndPortalI18n'

export type { ContextualShowcaseItem as ContextualQuestItem }
export const SPECIAL_ABILITIES_CONTEXTUAL_QUESTS = SPECIAL_ABILITIES_SHOWCASE_ITEMS

export interface ContextualQuestShowcaseProps {
  quests: ContextualShowcaseItem[]
  onNavigate: (to: string) => void
  heading?: Record<ShortLang, string> | string
  className?: string
}

/**
 * Compatibility wrapper delegating directly to the unified Design System `ContextualShowcase`
 * so Quests Relacionadas, Quests em Destaque, and Contextual Showcases share one implementation.
 */
export function ContextualQuestShowcase({
  quests,
  onNavigate,
  heading = {
    pt: 'Quests & Guias Relacionados',
    en: 'Related Quests & Guides',
    ru: 'Связанные квесты и гайды',
    es: 'Quests y Guías Relacionadas',
  },
  className = '',
}: ContextualQuestShowcaseProps) {
  return (
    <ContextualShowcase
      items={quests}
      onNavigate={onNavigate}
      heading={heading}
      className={className}
      testId="contextual-quest-showcase"
    />
  )
}
