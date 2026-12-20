import { useMemo } from 'react'
import {
  CategoryFilterCard,
  type SemanticCategoryTone,
} from '../tables/KaosItemTableKit'
import type { ShortLang } from '../../lib/heroAndPortalI18n'
import type { ApiClassRow, ReconciledQuestSummary } from '../../lib/kaosApiClient'
import type { RaceFilterId } from './RaceSelectionStrip'

const NOBLESSE_IDS = new Set([241, 242, 246, 247])
const SUBCLASS_IDS = new Set([234, 235])

export interface ClassQuestCardSpec {
  id: 'class-1' | 'class-2' | 'class-3' | 'noblesse' | 'subclass'
  row: 'tier' | 'endgame'
  tone: SemanticCategoryTone
  stageBadge: string
  iconId: number
  iconKey: string
  artSrc: string
  artPos: string
  title: Record<ShortLang, string>
  desc: Record<ShortLang, string>
  match: (q: ReconciledQuestSummary) => boolean
}

export const CLASS_QUEST_CARDS: ClassQuestCardSpec[] = [
  {
    id: 'class-1',
    row: 'tier',
    tone: 'blue',
    stageBadge: 'Lv. 18–20',
    iconId: 7562,
    iconKey: 'etc_gem_clear_i00.png',
    artSrc: '/assets/classes/portraits/class-24.webp',
    artPos: 'center 16%',
    title: { pt: '1ª Profissão', en: '1st Class', ru: '1-я профа', es: '1.ª Prof.' },
    desc: { pt: 'Mudança inicial', en: 'First transfer', ru: 'Смена 18–20', es: 'Cambio inicial' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) <= 25,
  },
  {
    id: 'class-2',
    row: 'tier',
    tone: 'purple',
    stageBadge: 'Lv. 35–40',
    iconId: 3119,
    iconKey: 'etc_badge_gold_i00.png',
    artSrc: '/assets/classes/portraits/class-5.webp',
    artPos: 'center 22%',
    title: { pt: '2ª Profissão', en: '2nd Class', ru: '2-я профа', es: '2.ª Prof.' },
    desc: { pt: '3 Marks oficiais', en: '3 Official Marks', ru: '3 марки 35–40', es: '3 Marks C6' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) > 25 && (q.minLevel ?? 0) <= 50,
  },
  {
    id: 'class-3',
    row: 'tier',
    tone: 'gold',
    stageBadge: 'Lv. 76+',
    iconId: 6622,
    iconKey: 'etc_codex_of_giant_i00.png',
    artSrc: '/assets/classes/portraits/class-113.webp',
    artPos: 'center 18%',
    title: { pt: '3ª Profissão', en: '3rd Class', ru: '3-я профа', es: '3.ª Prof.' },
    desc: { pt: 'Saga épica C6', en: 'Epic C6 Saga', ru: 'Сага 76+ ур.', es: 'Saga épica C6' },
    match: (q) => q.family === 'class' && (q.minLevel ?? 0) >= 70,
  },
  {
    id: 'noblesse',
    row: 'endgame',
    tone: 'teal',
    stageBadge: 'Lv. 50–75+',
    iconId: 7694,
    iconKey: 'accessory_noblesse_tiara_i00.png',
    artSrc: '/assets/portal-covers/cover-noblesse.webp',
    artPos: 'center 24%',
    title: { pt: 'Noblesse', en: 'Noblesse', ru: 'Нублес', es: 'Noblesse' },
    desc: {
      pt: 'Precious Soul Pt. 1–4 · Barakiel',
      en: 'Precious Soul Pt. 1–4 · Barakiel',
      ru: 'Precious Soul 1–4 · Barakiel',
      es: 'Precious Soul 1–4 · Barakiel',
    },
    match: (q) => NOBLESSE_IDS.has(q.id),
  },
  {
    id: 'subclass',
    row: 'endgame',
    tone: 'orange',
    stageBadge: 'Lv. 75+',
    iconId: 5011,
    iconKey: 'etc_badge_gold_i00.png',
    artSrc: '/assets/portal-covers/cover-subclass.webp',
    artPos: 'center 22%',
    title: { pt: 'Subclass', en: 'Subclass', ru: 'Сабкласс', es: 'Subclase' },
    desc: {
      pt: "Fate's Whisper & Mimir's Elixir",
      en: "Fate's Whisper & Mimir's Elixir",
      ru: "Fate's Whisper и Mimir's Elixir",
      es: "Fate's Whisper y Mimir's Elixir",
    },
    match: (q) => SUBCLASS_IDS.has(q.id),
  },
]

const PROGRESSION_ARIA: Record<ShortLang, string> = {
  pt: 'Quests de Evolução de Classe',
  en: 'Class Evolution Quests',
  ru: 'Квесты эволюции профессий',
  es: 'Quests de Evolución de Clase',
}

const VALID_RACES: RaceFilterId[] = ['Todas', 'Human', 'Elf', 'Dark Elf', 'Orc', 'Dwarf']

export function computeClassQuestCounts(questCatalog: ReconciledQuestSummary[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const def of CLASS_QUEST_CARDS) {
    out[def.id] = questCatalog.filter((q) => def.match(q)).length
  }
  return out
}

export function computeRaceCounts(apiClasses: ApiClassRow[]): Record<string, number> {
  const out: Record<string, number> = { Todas: apiClasses.length }
  for (const c of apiClasses) {
    out[c.race] = (out[c.race] || 0) + 1
  }
  return out
}

export function buildSkillsRaceRoute(race: RaceFilterId): string {
  if (race === 'Todas') return '/skills'
  return `/skills?race=${encodeURIComponent(race)}`
}

export function parseRaceFilterFromSearch(search: string): RaceFilterId {
  try {
    const params = new URLSearchParams(search)
    const raw = params.get('race')?.trim()
    if (!raw) return 'Todas'
    const normalized = raw.toLowerCase()
    const match = VALID_RACES.find((r) => r.toLowerCase() === normalized)
    return match ?? 'Todas'
  } catch {
    return 'Todas'
  }
}

export interface ClassProgressionStripProps {
  questCatalog: ReconciledQuestSummary[]
  lang: ShortLang
  onNavigate: (to: string) => void
  testId?: string
}

/**
 * KAOS Shared Progression Strip — 5 acessos oficiais de evolução (1ª/2ª/3ª Profissão, Noblesse, Subclass).
 * Fonte única compartilhada entre Classes & Skills (/skills) e Portal 2 (/portal-2).
 */
export function ClassProgressionStrip({
  questCatalog,
  lang,
  onNavigate,
  testId = 'skills-hero-quests-panel',
}: ClassProgressionStripProps) {
  const counts = useMemo(() => computeClassQuestCounts(questCatalog), [questCatalog])

  return (
    <section
      className="kaos-cat-cards-section"
      aria-label={PROGRESSION_ARIA[lang]}
      data-testid={testId}
    >
      <div className="kaos-cat-cards-grid">
        {CLASS_QUEST_CARDS.map((card) => (
          <CategoryFilterCard
            key={card.id}
            id={card.id}
            title={card.title[lang]}
            description={`${card.desc[lang]} · ${card.stageBadge}`}
            count={counts[card.id] ?? 0}
            tone={card.tone}
            iconItemId={card.iconId}
            iconKey={card.iconKey}
            onClick={() => onNavigate(`/quests?category=${card.id}`)}
          />
        ))}
      </div>
    </section>
  )
}
