import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import questsReconciledRaw from '../../data/quests-reconciled.json'
import {
  ALL_C6_RACES,
  AttributeBadge,
  QuestIcon,
  QuestTypeIcon,
  RaceBadgeList,
  RaceIcon,
  RichAttributeText,
  classifyQuestIconKind,
  classifyQuestType,
  matchesRaceFilter,
  parseRaceEligibility,
  parseRaceList,
  type RaceId,
} from './KaosVisualKit'

describe('KAOS Unified Visual Components (QuestTypeIcon, QuestIcon, RaceIcon, AttributeBadge)', () => {
  it('classifies quests deterministically across all 4 visual tiers with strict priority 1 > 2 > 3 > 4', () => {
    // Priority 1: Class Transfer (1st, 2nd, 3rd Profession)
    expect(classifyQuestType({ id: 401, nameEn: 'Path to a Warrior', family: 'class' })).toBe('class_transfer')
    expect(classifyQuestType({ id: 212, nameEn: 'Trial of Duty', family: 'class' })).toBe('class_transfer')
    expect(classifyQuestType({ id: 70, nameEn: 'Saga of the Phoenix Knight', family: 'class' })).toBe('class_transfer')

    // #419 Get a Pet must NOT be classified as class_transfer
    expect(classifyQuestType({ id: 419, nameEn: 'Get a Pet', family: 'class' })).toBe('normal')

    // Priority 2: Special Quests (Subclass, Noblesse, Grand Boss / Special Raid Boss, Soul Crystal)
    expect(classifyQuestType({ id: 234, nameEn: "Fate's Whisper", family: 'access' })).toBe('special')
    expect(classifyQuestType({ id: 235, nameEn: "Mimir's Elixir", family: 'access' })).toBe('special') // Special quest requiring materials stays special
    expect(classifyQuestType({ id: 241, nameEn: 'Possessor of a Precious Soul - 1', family: 'access' })).toBe('special')
    expect(classifyQuestType({ id: 337, nameEn: 'Audience with the Land Dragon', family: 'access' })).toBe('special')
    expect(classifyQuestType({ id: 348, nameEn: 'An Arrogant Search', family: 'access' })).toBe('special')
    expect(classifyQuestType({ id: 618, nameEn: 'Into the Flame', family: 'access' })).toBe('special')
    expect(classifyQuestType({ id: 350, nameEn: 'Enhance Your Weapon', family: 'equipment' })).toBe('special')

    // Priority 3: Material Quests (craft materials / recipes as primary purpose)
    expect(classifyQuestType({ id: 617, nameEn: 'Gather the Flames', family: 'repeatable' })).toBe('material')
    expect(classifyQuestType({ id: 373, nameEn: 'Supplier of Reagents', family: 'repeatable' })).toBe('material')
    expect(classifyQuestType({ id: 644, nameEn: 'Grave Robber Annihilation', family: 'repeatable' })).toBe('material')

    // Priority 4: Normal Quests (even if a normal quest has a secondary material reward)
    expect(classifyQuestType({ id: 168, nameEn: 'Deliver Supplies', family: 'starter' })).toBe('normal')
    expect(classifyQuestType({ id: 1, nameEn: 'Letters of Love', family: 'starter' })).toBe('normal')

    // Backward-compatible 2-scroll helper still aligns
    expect(classifyQuestIconKind({ id: 401, nameEn: 'Path to a Warrior', family: 'class' })).toBe('quest')
    expect(classifyQuestIconKind({ id: 241, nameEn: 'Possessor of a Precious Soul - 1' })).toBe('quest')
    expect(classifyQuestIconKind({ id: 168, nameEn: 'Deliver Supplies' })).toBe('contract')
  })

  it('renders QuestTypeIcon with exact official assets and 4-language translations (PT, EN, ES, RU)', () => {
    const { container, rerender } = render(<QuestTypeIcon type="class_transfer" locale="pt-BR" showLabel />)
    expect(screen.getByRole('img', { name: 'Quests de Transferência de Classe' })).toHaveAttribute(
      'src',
      '/assets/quests/quest-scroll.png?v=ref3',
    )

    rerender(<QuestTypeIcon type="normal" locale="en-US" showLabel />)
    expect(screen.getByRole('img', { name: 'Normal Quests' })).toHaveAttribute(
      'src',
      '/assets/quests/contract-scroll.png?v=ref3',
    )

    rerender(<QuestTypeIcon type="special" locale="es-ES" showLabel />)
    expect(screen.getByRole('img', { name: 'Misiones especiales' })).toHaveAttribute(
      'src',
      '/assets/l2-icons/etc_royal_membership_i00.png',
    )
    expect(container.querySelector('.kaos-quest-icon-wrap.is-special')).not.toBeNull()

    rerender(<QuestTypeIcon type="material" locale="ru-RU" showLabel />)
    expect(screen.getByRole('img', { name: 'Квесты на материалы' })).toHaveAttribute(
      'src',
      '/assets/items/etc_pouch_yellow_i00.png',
    )
  })

  it('renders QuestIcon with thematic medieval section icons', () => {
    const { rerender } = render(<QuestIcon kind="objectives" locale="pt-BR" />)
    expect(screen.getByRole('img', { name: 'Objetivos' })).toHaveAttribute('src', '/assets/quests/section-objectives.png?v=ref3')

    rerender(<QuestIcon kind="dialogs" locale="en-US" />)
    expect(screen.getByRole('img', { name: 'Dialogs' })).toHaveAttribute('src', '/assets/quests/section-dialogs.png?v=ref3')

    rerender(<QuestIcon kind="rewards" locale="es-ES" />)
    expect(screen.getByRole('img', { name: 'Recompensas' })).toHaveAttribute('src', '/assets/quests/section-rewards.png?v=ref3')
  })

  it('parses race eligibility cleanly and enforces universal, specific and unknown race filter rules', () => {
    expect(parseRaceList('Dark Elf')).toEqual(['dark-elf'])
    expect(parseRaceList('Elfos Negros')).toEqual(['dark-elf'])
    expect(parseRaceList('Anões')).toEqual(['dwarf'])
    expect(parseRaceList('Human, Elf, Orc, Dwarf')).toEqual(['human', 'elf', 'orc', 'dwarf'])
    expect(parseRaceList('Todas as raças')).toEqual([])

    // Universal quest must appear ONLY in All (''), NEVER in individual race filters
    const universalInput = { raceRestriction: 'Todas as raças', eligibleRaces: [...ALL_C6_RACES], raceEligibilityStatus: 'universal' as const }
    expect(parseRaceEligibility(universalInput).status).toBe('universal')
    expect(matchesRaceFilter(universalInput, '')).toBe(true)
    for (const r of ALL_C6_RACES) {
      expect(matchesRaceFilter(universalInput, r)).toBe(false)
    }

    // Exclusive race quest must appear ONLY in its eligible race
    const darkElfOnly = { raceRestriction: 'Dark Elf', eligibleRaces: ['dark-elf'], raceEligibilityStatus: 'specific' as const }
    expect(matchesRaceFilter(darkElfOnly, 'dark-elf')).toBe(true)
    expect(matchesRaceFilter(darkElfOnly, 'human')).toBe(false)
    expect(matchesRaceFilter(darkElfOnly, 'dwarf')).toBe(false)

    // Multi-race quest (e.g. #212 Trial of Duty) appears ONLY in Human, Elf, Dark Elf
    const knightTrial = { eligibleRaces: ['human', 'elf', 'dark-elf'], raceEligibilityStatus: 'specific' as const }
    expect(matchesRaceFilter(knightTrial, 'human')).toBe(true)
    expect(matchesRaceFilter(knightTrial, 'elf')).toBe(true)
    expect(matchesRaceFilter(knightTrial, 'dark-elf')).toBe(true)
    expect(matchesRaceFilter(knightTrial, 'orc')).toBe(false)
    expect(matchesRaceFilter(knightTrial, 'dwarf')).toBe(false)

    // Unknown eligibility must NEVER leak into a specific race filter (only shown in All/'')
    const unknownInput = { raceRestriction: 'Unverified string', raceEligibilityStatus: 'unknown' as const }
    expect(parseRaceEligibility(unknownInput).status).toBe('unknown')
    expect(matchesRaceFilter(unknownInput, '')).toBe(true)
    for (const r of ALL_C6_RACES) {
      expect(matchesRaceFilter(unknownInput, r)).toBe(false)
    }

    const { container } = render(<RaceBadgeList restriction="Dark Elf, Orc" locale="pt-BR" />)
    expect(container.querySelector('img[src="/assets/races/race-dark-elf.png"]')).not.toBeNull()
    expect(container.querySelector('img[src="/assets/races/race-orc.png"]')).not.toBeNull()

    const { container: single } = render(<RaceIcon race="Human" showLabel />)
    expect(single.querySelector('img[src="/assets/races/race-human.png"]')).not.toBeNull()
  })

  it('validates real reconciled Interlude C6 quest dataset integrity (342 quests incl. #127, 0 duplicates, 0 unknown)', () => {
    const quests = (questsReconciledRaw as { quests: Array<Record<string, unknown>> }).quests
    expect(quests.length).toBe(342)

    const ids = new Set<number>()
    const byType: Record<string, number> = { class_transfer: 0, special: 0, material: 0, normal: 0 }
    const byRace: Record<RaceId, number> = { human: 0, elf: 0, 'dark-elf': 0, orc: 0, dwarf: 0 }
    let unknownRace = 0
    let unknownClass = 0

    for (const q of quests) {
      const qid = Number(q.gameQuestId)
      expect(ids.has(qid)).toBe(false)
      ids.add(qid)

      const qType = classifyQuestType({
        id: qid,
        questType: String(q.questType ?? ''),
        classTransferStage: (q.classTransferStage as 1 | 2 | 3 | null) ?? null,
        family: String(q.family ?? ''),
      })
      byType[qType] += 1

      if (q.raceEligibilityStatus === 'unknown') unknownRace += 1
      if (q.classEligibilityStatus === 'unknown') unknownClass += 1

      for (const r of ALL_C6_RACES) {
        if (
          matchesRaceFilter(
            {
              raceRestriction: String(q.raceRestriction ?? ''),
              eligibleRaces: (q.eligibleRaces as string[]) ?? [],
              raceEligibilityStatus: q.raceEligibilityStatus as 'universal' | 'specific' | 'unknown',
            },
            r,
          )
        ) {
          byRace[r] += 1
        }
      }
    }

    expect(unknownRace).toBe(0)
    expect(unknownClass).toBe(0)
    expect(byType).toEqual({ class_transfer: 73, special: 32, material: 30, normal: 207 })
    // Race-specific counts ONLY (universal quests appear exclusively in 'Todas')
    expect(byRace).toEqual({ human: 40, elf: 39, 'dark-elf': 38, orc: 26, dwarf: 18 })

    // Verify universal quests (#1, #5, #234) never match individual race filters
    for (const univId of [1, 5, 234]) {
      const uq = quests.find((q) => Number(q.gameQuestId) === univId)
      expect(uq?.raceEligibilityStatus).toBe('universal')
      for (const r of ALL_C6_RACES) {
        expect(
          matchesRaceFilter(
            {
              raceRestriction: String(uq?.raceRestriction ?? ''),
              eligibleRaces: (uq?.eligibleRaces as string[]) ?? [],
              raceEligibilityStatus: uq?.raceEligibilityStatus as 'universal' | 'specific' | 'unknown',
            },
            r,
          ),
        ).toBe(false)
      }
    }

    const q419 = quests.find((q) => Number(q.gameQuestId) === 419)
    expect(q419?.questType).toBe('normal')
    expect(q419?.family).not.toBe('class')
  })

  it('renders AttributeBadge and RichAttributeText preserving signs, values and icons without breaking words', () => {
    const { container } = render(<AttributeBadge stat="STR" value={2} signed />)
    expect(container.querySelector('img[src="/assets/attributes/statbonus_str.png"]')).not.toBeNull()
    expect(container.textContent).toContain('STR')
    expect(container.textContent).toContain('+2')

    const { container: rich } = render(
      <RichAttributeText text="P.Atk +4%, STR+2, DEX-2, CON+1 (Intervalo normal, Mental Shield)" />,
    )
    expect(rich.querySelector('img[src="/assets/attributes/statbonus_str.png"]')).not.toBeNull()
    expect(rich.querySelector('img[src="/assets/attributes/statbonus_dex.png"]')).not.toBeNull()
    expect(rich.querySelector('img[src="/assets/attributes/statbonus_con.png"]')).not.toBeNull()
    expect(rich.querySelector('img[src="/assets/attributes/statbonus_int.png"]')).toBeNull()
    expect(rich.querySelector('img[src="/assets/attributes/statbonus_men.png"]')).toBeNull()
    expect(rich.textContent).toContain('+2')
    expect(rich.textContent).toContain('-2')
    expect(rich.textContent).toContain('+1')
  })
})
