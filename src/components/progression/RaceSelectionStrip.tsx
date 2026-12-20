import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type RaceFilterId = 'Todas' | 'Human' | 'Elf' | 'Dark Elf' | 'Orc' | 'Dwarf'

interface RaceCardSpec {
  id: RaceFilterId
  theme: 'all' | 'human' | 'elf' | 'dark-elf' | 'orc' | 'dwarf'
  imageSrc: string
  isFullBleedBg?: boolean
  title: Record<ShortLang, string>
  subtitle: Record<ShortLang, string>
}

const RACE_CARDS: RaceCardSpec[] = [
  {
    id: 'Todas',
    theme: 'all',
    imageSrc: '/assets/hero-banners/hero-skills.webp',
    isFullBleedBg: true,
    title: { pt: 'Todas as Raças', en: 'All Races', ru: 'Все расы', es: 'Todas las Razas' },
    subtitle: { pt: 'Árvore Completa C6', en: 'Full Interlude C6 Tree', ru: 'Полное дерево C6', es: 'Árbol Completo C6' },
  },
  {
    id: 'Human',
    theme: 'human',
    imageSrc: '/assets/classes/race-human.webp',
    title: { pt: 'Human', en: 'Human', ru: 'Human', es: 'Human' },
    subtitle: { pt: 'Versatilidade & Ordem', en: 'Balance & Valor', ru: 'Баланс и доблесть', es: 'Equilibrio y Valor' },
  },
  {
    id: 'Elf',
    theme: 'elf',
    imageSrc: '/assets/classes/race-elf.webp',
    title: { pt: 'Elf', en: 'Elf', ru: 'Elf', es: 'Elf' },
    subtitle: { pt: 'Agilidade & Luz', en: 'Speed & Grace', ru: 'Скорость и свет', es: 'Agilidad y Luz' },
  },
  {
    id: 'Dark Elf',
    theme: 'dark-elf',
    imageSrc: '/assets/classes/race-dark-elf.webp',
    title: { pt: 'Dark Elf', en: 'Dark Elf', ru: 'Dark Elf', es: 'Dark Elf' },
    subtitle: { pt: 'Crítico & Sombras', en: 'Power & Shadow', ru: 'Сила и тень', es: 'Poder y Sombra' },
  },
  {
    id: 'Orc',
    theme: 'orc',
    imageSrc: '/assets/classes/race-orc.webp',
    title: { pt: 'Orc', en: 'Orc', ru: 'Orc', es: 'Orc' },
    subtitle: { pt: 'Fúria & Paagrio', en: 'Fury & Paagrio', ru: 'Ярость и Паагрио', es: 'Furia y Paagrio' },
  },
  {
    id: 'Dwarf',
    theme: 'dwarf',
    imageSrc: '/assets/classes/race-dwarf.webp',
    title: { pt: 'Dwarf', en: 'Dwarf', ru: 'Dwarf', es: 'Dwarf' },
    subtitle: { pt: 'Forja & Spoil', en: 'Craft & Spoil', ru: 'Крафт и спойл', es: 'Forja y Spoil' },
  },
]

const CLASSES_WORD: Record<ShortLang, string> = {
  pt: 'classes',
  en: 'classes',
  ru: 'классов',
  es: 'clases',
}

const ARIA_LABEL: Record<ShortLang, string> = {
  pt: 'Seleção cinematográfica de raças Interlude C6',
  en: 'Interlude C6 Race Selection',
  ru: 'Выбор расы Interlude C6',
  es: 'Selección de razas Interlude C6',
}

export interface RaceSelectionStripProps {
  activeRace?: RaceFilterId | null
  raceCounts: Record<string, number>
  lang: ShortLang
  onSelect: (race: RaceFilterId) => void
  testId?: string
}

/**
 * KAOS Race Selection System — Cinematic MMORPG horizontal illustrated cards.
 * Fonte única compartilhada entre Classes & Skills (/skills) e Portal 2 (/portal-2).
 * Uses canonical dynamic counts (never hardcoded) and official 512x512 RGBA Interlude C6 renders.
 */
export function RaceSelectionStrip({
  activeRace = null,
  raceCounts,
  lang,
  onSelect,
  testId = 'kaos-race-selection-strip',
}: RaceSelectionStripProps) {
  return (
    <div
      className="kaos-race-select-grid"
      role="group"
      aria-label={ARIA_LABEL[lang]}
      data-testid={testId}
    >
      {RACE_CARDS.map((card) => {
        const selected = activeRace !== null && activeRace === card.id
        const count = raceCounts[card.id] ?? 0
        return (
          <button
            key={card.id}
            type="button"
            className={`kaos-race-card is-theme-${card.theme} ${selected ? 'is-selected' : ''}`}
            aria-pressed={activeRace !== null ? selected : undefined}
            data-race-id={card.id}
            data-testid={`race-card-${card.theme}`}
            onClick={() => onSelect(card.id)}
          >
            <span className="kaos-race-card-backdrop" aria-hidden="true" />
            <img
              src={card.imageSrc}
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="async"
              className={`kaos-race-card-art ${card.isFullBleedBg ? 'is-bg-cover' : 'is-character-render'}`}
            />
            <span className="kaos-race-card-scrim" aria-hidden="true" />
            <span className="kaos-race-card-copy">
              <span className="kaos-race-card-name">
                {card.title[lang]}
              </span>
              <span className="kaos-race-card-sub">{card.subtitle[lang]}</span>
              <span className="kaos-race-card-count">
                <strong>{count}</strong> {CLASSES_WORD[lang]}
                {selected && (
                  <span className="kaos-race-selected-pip" aria-hidden="true">
                    ✓
                  </span>
                )}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
