import { useMemo, useState } from 'react'
import { ARMOR_SETS_SHOWCASE_ITEMS, ContextualShowcase } from '../../components/ContextualShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { GlobalFilterButton, GlobalFilterGroup, type FilterTone } from '../../components/GlobalFilterButton'
import { FilterPaginationBar, VisualCategoryFilterStrip } from '../../components/tables/KaosItemTableKit'
import { CompactGradeFilterBar, GradeBadge, ItemIcon, type PieceOwnershipState } from '../../components/visual/KaosVisualKit'
import bossJewelryData from '../../data/boss-jewelry-c6.json'
import { useI18n } from '../../lib/i18nContext'
import { formatSlotLabel } from '../../lib/itemClassificationLabels'
import { buildRoute } from '../../lib/router'
import { allArmorSets, armorSetsBundle, getArmorSetBySlug } from '../../services/setsData'
import type { ArmorSetPiece, ArmorSetRecord } from '../../types/sets'
import { ArmorSetCard } from './ArmorSetCard'
import { ArmorSetDetailView, type PieceProgressMap, type SetDetailTab } from './ArmorSetDetailView'
import { PieceRecipeModal } from './PieceRecipeModal'
import { SetAcquisitionModal } from './SetAcquisitionModal'
import { SetImageZoomModal } from './SetImageZoomModal'
import { resolveSetsLang, SETS_COPY, type SetsLang } from './setsI18n'

interface BossJewelryEntry {
  itemId: number
  slug: string
  name: string
  slot: 'NECK' | 'EARRING' | 'RING'
  grade: ArmorSetRecord['grade']
  mDef: number
  mpBonus: number
  weight: number
  iconFile: string
  effects: Record<SetsLang, string[]>
  boss: {
    npcId: number
    name: string
    level: number
    location: string
    dropChancePct: number
    respawnRetail: string
    questId: number | null
  }
}

const ALL_BOSS_JEWELRY = (bossJewelryData.jewels || []) as BossJewelryEntry[]
type SetsCategoryFilter = '' | ArmorSetRecord['armorType'] | 'BossJewelry'

interface ArmorSetsAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

const SETS_PROGRESS_KEY = 'kaos-atlas:sets-piece-progress:v1'

const GRADE_ITEMS: Array<{
  id: ArmorSetRecord['grade']
  label: string
  tone: FilterTone
  level: number
}> = [
  { id: 'S', label: 'S-Grade', tone: 'grade-s', level: 76 },
  { id: 'A', label: 'A-Grade', tone: 'grade-a', level: 61 },
  { id: 'B', label: 'B-Grade', tone: 'grade-b', level: 52 },
  { id: 'C', label: 'C-Grade', tone: 'grade-c', level: 40 },
  { id: 'D', label: 'D-Grade', tone: 'grade-d', level: 20 },
  { id: 'NG', label: 'No-Grade', tone: 'grade-ng', level: 1 },
]

const HERO_ARMOR_ICONS = {
  Heavy: { itemId: 231, iconUrl: '/assets/skills/skill0231.png', iconKey: 'skill0231.png', name: 'Heavy Armor Mastery' },
  Light: { itemId: 227, iconUrl: '/assets/skills/skill0227.png', iconKey: 'skill0227.png', name: 'Light Armor Mastery' },
  Robe: { itemId: 234, iconUrl: '/assets/skills/skill0234.png', iconKey: 'skill0234.png', name: 'Robe Mastery' },
  BossJewelry: { itemId: 6658, iconUrl: null, iconKey: 'accessory_ring_of_baium_i00.png', name: 'Ring of Baium' },
} as const

function loadPieceProgress(): PieceProgressMap {
  try {
    const raw = window.localStorage.getItem(SETS_PROGRESS_KEY)
    if (!raw) return { enchants: {}, ownership: {} }
    const parsed = JSON.parse(raw) as Partial<PieceProgressMap>
    return { enchants: parsed.enchants ?? {}, ownership: parsed.ownership ?? {} }
  } catch {
    return { enchants: {}, ownership: {} }
  }
}

function savePieceProgress(next: PieceProgressMap): void {
  try {
    window.localStorage.setItem(SETS_PROGRESS_KEY, JSON.stringify(next))
  } catch {
    // ignore storage quota errors
  }
}

export function ArmorSetsAtlas({ selectedSlug, onNavigate }: ArmorSetsAtlasProps) {
  const { locale } = useI18n()
  const lang = resolveSetsLang(locale)
  const copy = SETS_COPY[lang]

  const [query, setQuery] = useState('')
  const [grade, setGrade] = useState<'' | ArmorSetRecord['grade']>('')
  const [armorType, setArmorType] = useState<SetsCategoryFilter>('')
  const [showExtraFilters, setShowExtraFilters] = useState(false)
  const [onlyCraftable, setOnlyCraftable] = useState(false)
  const [onlySealed, setOnlySealed] = useState(false)
  const [onlyShield, setOnlyShield] = useState(false)
  const [onlyEnchant6, setOnlyEnchant6] = useState(false)
  const [detailTab, setDetailTab] = useState<SetDetailTab>('overview')
  const [compareSlug, setCompareSlug] = useState<string | undefined>(undefined)
  const [pieceProgress, setPieceProgress] = useState<PieceProgressMap>(loadPieceProgress)
  const [recipeModalState, setRecipeModalState] = useState<{ set: ArmorSetRecord; piece: ArmorSetPiece } | null>(null)
  const [acquisitionSet, setAcquisitionSet] = useState<ArmorSetRecord | null>(null)
  const [zoomSet, setZoomSet] = useState<ArmorSetRecord | null>(null)

  const activeSet = useMemo(() => (selectedSlug ? getArmorSetBySlug(selectedSlug) ?? null : null), [selectedSlug])

  const matchesBaseFilters = (
    set: ArmorSetRecord,
    opts: { ignoreGrade?: boolean; ignoreType?: boolean; ignoreQuery?: boolean } = {},
  ) => {
    if (!opts.ignoreGrade && grade && set.grade !== grade) return false
    if (!opts.ignoreType && armorType === 'BossJewelry') return false
    if (!opts.ignoreType && armorType && set.armorType !== armorType) return false
    if (onlyCraftable && !set.isCraftable) return false
    if (onlySealed && !set.hasSealedVersion) return false
    if (onlyShield && set.shieldBonuses.length === 0 && !set.pieces.some((p) => p.slot === 'Escudo')) return false
    if (onlyEnchant6 && set.enchantBonuses.length === 0) return false
    if (!opts.ignoreQuery) {
      const q = query.trim().toLocaleLowerCase('pt-BR')
      if (q) {
        const hay = `${set.nameEn} ${set.grade} ${set.armorType} ${set.setBonuses.join(' ')} ${set.pieces
          .map((p) => `${p.name} ${p.itemId ?? ''}`)
          .join(' ')}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
    }
    return true
  }

  const matchesBossJewelry = (
    j: BossJewelryEntry,
    opts: { ignoreGrade?: boolean; ignoreQuery?: boolean } = {},
  ) => {
    if (!opts.ignoreGrade && grade && j.grade !== grade) return false
    if (!opts.ignoreQuery) {
      const q = query.trim().toLocaleLowerCase('pt-BR')
      if (q) {
        const hay = `${j.name} ${j.itemId} ${j.grade} ${j.slot} ${j.boss.name} ${j.boss.location} ${(j.effects[lang] || j.effects.pt).join(' ')}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
    }
    return true
  }

  const filteredBossJewelry = useMemo(() => {
    if (armorType && armorType !== 'BossJewelry') return []
    return ALL_BOSS_JEWELRY.filter((j) => matchesBossJewelry(j))
  }, [query, grade, armorType, lang])

  const counts = useMemo(() => {
    const total = allArmorSets.length
    const craftable = allArmorSets.filter((s) => s.isCraftable).length
    const gradesCount = new Set(allArmorSets.map((s) => s.grade)).size

    const byType = { Heavy: 0, Light: 0, Robe: 0, BossJewelry: 0 }
    for (const s of allArmorSets) {
      if (matchesBaseFilters(s, { ignoreType: true, ignoreQuery: true })) {
        if (s.armorType === 'Heavy') byType.Heavy++
        else if (s.armorType === 'Light') byType.Light++
        else if (s.armorType === 'Robe') byType.Robe++
      }
    }
    for (const j of ALL_BOSS_JEWELRY) {
      if (matchesBossJewelry(j, { ignoreQuery: true })) byType.BossJewelry++
    }

    const byGrade: Record<ArmorSetRecord['grade'], number> = { S: 0, A: 0, B: 0, C: 0, D: 0, NG: 0 }
    if (armorType === 'BossJewelry') {
      for (const j of ALL_BOSS_JEWELRY) {
        if (matchesBossJewelry(j, { ignoreGrade: true, ignoreQuery: true })) {
          byGrade[j.grade] = (byGrade[j.grade] || 0) + 1
        }
      }
    } else {
      for (const s of allArmorSets) {
        if (matchesBaseFilters(s, { ignoreGrade: true, ignoreQuery: true })) {
          byGrade[s.grade] = (byGrade[s.grade] || 0) + 1
        }
      }
    }

    return { total, craftable, gradesCount, byType, byGrade }
  }, [grade, armorType, onlyCraftable, onlySealed, onlyShield, onlyEnchant6, lang])

  const filtered = useMemo(
    () => allArmorSets.filter((set) => matchesBaseFilters(set)),
    [query, grade, armorType, onlyCraftable, onlySealed, onlyShield, onlyEnchant6],
  )

  const groupedByGrade = useMemo(() => {
    return GRADE_ITEMS.map((meta) => ({
      grade: meta.id,
      meta,
      sets: filtered.filter((s) => s.grade === meta.id),
    })).filter((group) => group.sets.length > 0)
  }, [filtered])

  const hasActiveFilters = Boolean(query || grade || armorType || onlyCraftable || onlySealed || onlyShield || onlyEnchant6)

  const clearAllFilters = () => {
    setQuery('')
    setGrade('')
    setArmorType('')
    setOnlyCraftable(false)
    setOnlySealed(false)
    setOnlyShield(false)
    setOnlyEnchant6(false)
  }

  const openSet = (set: ArmorSetRecord, tab: SetDetailTab = 'overview', cmpSlug?: string) => {
    setDetailTab(tab)
    if (cmpSlug) setCompareSlug(cmpSlug)
    onNavigate(buildRoute('sets', set.slug))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updatePieceEnchant = (pieceKey: string, nextVal: number) => {
    const next: PieceProgressMap = {
      ...pieceProgress,
      enchants: { ...pieceProgress.enchants, [pieceKey]: nextVal },
    }
    setPieceProgress(next)
    savePieceProgress(next)
  }

  const updatePieceOwnership = (pieceKey: string, nextOwn: PieceOwnershipState) => {
    const next: PieceProgressMap = {
      ...pieceProgress,
      ownership: { ...pieceProgress.ownership, [pieceKey]: nextOwn },
    }
    setPieceProgress(next)
    savePieceProgress(next)
  }

  const toggleCategory = (nextType: Exclude<SetsCategoryFilter, ''>) => {
    setArmorType((prev) => (prev === nextType ? '' : nextType))
    setQuery('')
    if (activeSet) onNavigate('/sets')
  }

  const toggleGrade = (nextGrade: ArmorSetRecord['grade']) => {
    setGrade((prev) => (prev === nextGrade ? '' : nextGrade))
    if (activeSet) onNavigate('/sets')
  }

  return (
    <div className="kaos-sets-page">
      <GlobalContextualHeroHeader
        ariaLabel={copy.title}
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.subtitle}
        searchPlaceholder={copy.searchPlaceholder}
        searchInputId="kaos-sets-hero-search"
        searchLabel={copy.searchLabel}
        enableGlobalWikiSearch
        onSearchSubmit={(q) => onNavigate(`/search/${encodeURIComponent(q)}`)}
        clearLabel={copy.clear}
        quickLinks={[
          { label: copy.quickSim, href: '/simulator', primary: true },
          { label: copy.quickLuxury, href: '/luxury' },
          { label: copy.quickWorkshop, href: '/workshop' },
          { label: copy.quickItems, href: '/items' },
        ]}
        quickLinksAriaLabel="Atalhos relacionados a Armor Sets C6"
        onNavigate={onNavigate}
        backgroundSrc="/assets/hero-banners/hero-sets.webp"
        backgroundPosition="center 20%"
        scrimOpacity={0.72}
        metaIndicatorsSlot={
          <div className="kaos-hero-meta-stack">
            <div className="kaos-hero-indicators" aria-label="Resumo verificado da base C6">
              <span>
                <strong>{counts.total}</strong> {copy.indSets}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{ALL_BOSS_JEWELRY.length}</strong> {copy.bossJewelryTitle}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{counts.gradesCount}</strong> {copy.indGrades}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{counts.craftable}</strong> {copy.indCraftable}
              </span>
            </div>
          </div>
        }
        rightPanelSlot={
          <ContextualShowcase
            items={ARMOR_SETS_SHOWCASE_ITEMS}
            onNavigate={onNavigate}
            heading={{
              pt: 'Guias & Mecânicas de Equipamentos',
              en: 'Equipment Guides & Mechanics',
              ru: 'Гайды и механики экипировки',
              es: 'Guías y Mecánicas de Equipo',
            }}
            testId="sets-contextual-showcase"
          />
        }
      />

      {activeSet ? (
        <ArmorSetDetailView
          key={`${activeSet.slug}:${detailTab}`}
          set={activeSet}
          initialTab={detailTab}
          initialCompareSlug={compareSlug}
          copy={copy}
          pieceProgress={pieceProgress}
          onUpdateEnchant={updatePieceEnchant}
          onUpdateOwnership={updatePieceOwnership}
          onBackToCatalog={() => onNavigate('/sets')}
          onSelectSet={(slug, nextTab) => {
            setDetailTab(nextTab ?? 'overview')
            onNavigate(buildRoute('sets', slug))
          }}
          onNavigate={onNavigate}
        />
      ) : (
        <section className="kaos-sets-catalog kaos-catalog-panel" id="catalogo" aria-label="Catálogo de Armor Sets e Boss Jewelry Interlude C6">
          <VisualCategoryFilterStrip
            ariaLabel={copy.catTitle}
            activeId={armorType || 'ALL'}
            iconSize={40}
            className="kaos-wsa-visual-strip kaos-sets-visual-strip"
            options={[
              {
                id: 'ALL',
                label: locale.startsWith('en') ? 'All' : locale.startsWith('ru') ? 'Все' : locale.startsWith('es') ? 'Todos' : 'All',
                iconFile: 'etc_pouch_brown_i00.png',
                count: counts.byType.Heavy + counts.byType.Light + counts.byType.Robe + counts.byType.BossJewelry,
                tooltip: `${counts.total} sets + ${ALL_BOSS_JEWELRY.length} Boss Jewelry`,
              },
              {
                id: 'Heavy',
                label: copy.heavyTitle,
                iconFile: HERO_ARMOR_ICONS.Heavy.iconKey,
                iconUrl: HERO_ARMOR_ICONS.Heavy.iconUrl,
                count: counts.byType.Heavy,
                tooltip: copy.heavyDesc,
              },
              {
                id: 'Light',
                label: copy.lightTitle,
                iconFile: HERO_ARMOR_ICONS.Light.iconKey,
                iconUrl: HERO_ARMOR_ICONS.Light.iconUrl,
                count: counts.byType.Light,
                tooltip: copy.lightDesc,
              },
              {
                id: 'Robe',
                label: copy.robeTitle,
                iconFile: HERO_ARMOR_ICONS.Robe.iconKey,
                iconUrl: HERO_ARMOR_ICONS.Robe.iconUrl,
                count: counts.byType.Robe,
                tooltip: copy.robeDesc,
              },
              {
                id: 'BossJewelry',
                label: copy.bossJewelryTitle,
                iconFile: HERO_ARMOR_ICONS.BossJewelry.iconKey,
                canonicalId: HERO_ARMOR_ICONS.BossJewelry.itemId,
                count: counts.byType.BossJewelry,
                tooltip: copy.bossJewelryDesc,
              },
            ]}
            onSelect={(id) => {
              if (id === 'ALL') {
                setArmorType('')
              } else {
                toggleCategory(id as Exclude<SetsCategoryFilter, ''>)
              }
            }}
          />
          {armorType !== 'BossJewelry' && (
            <CompactGradeFilterBar
              title={copy.gradesTitle}
              items={GRADE_ITEMS.map((item) => ({
                id: item.id,
                label: item.label,
                count: counts.byGrade[item.id],
              }))}
              activeGrade={grade}
              onToggle={toggleGrade}
              onClear={() => setGrade('')}
              allOptionLabel={locale.startsWith('en') ? 'All' : locale.startsWith('ru') ? 'Все' : 'Todas'}
              allOptionCount={counts.total}
              iconSize={22}
            />
          )}
          <FilterPaginationBar
            title={armorType === 'BossJewelry' ? copy.bossJewelryTitle : copy.title}
            count={armorType === 'BossJewelry' ? filteredBossJewelry.length : filtered.length}
            searchValue={query}
            onSearchChange={(val) => setQuery(val)}
            searchPlaceholder={copy.searchPlaceholder}
            clearLabel={copy.clear}
            locale={locale}
            rightExtra={
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className={`pill ${showExtraFilters ? 'is-active' : ''}`}
                  aria-expanded={showExtraFilters}
                  onClick={() => setShowExtraFilters((v) => !v)}
                >
                  {showExtraFilters ? copy.lessFilters : copy.moreFilters}
                </button>
                {hasActiveFilters && (
                  <button type="button" className="pill" onClick={clearAllFilters}>
                    {copy.clearFilters}
                  </button>
                )}
              </div>
            }
          />
          {showExtraFilters && (
            <div className="kaos-sets-extra-filters-bar">
              <GlobalFilterGroup ariaLabel="Filtros complementares">
                <GlobalFilterButton
                  label={copy.filterCraftable}
                  count={armorSetsBundle.audit.craftableSets}
                  active={onlyCraftable}
                  onClick={() => setOnlyCraftable((v) => !v)}
                />
                <GlobalFilterButton
                  label={copy.filterSealed}
                  count={armorSetsBundle.audit.sealedSets}
                  active={onlySealed}
                  onClick={() => setOnlySealed((v) => !v)}
                />
                <GlobalFilterButton
                  label={copy.filterShield}
                  count={armorSetsBundle.audit.shieldSets}
                  active={onlyShield}
                  onClick={() => setOnlyShield((v) => !v)}
                />
                <GlobalFilterButton
                  label={copy.filterEnchant6}
                  count={armorSetsBundle.audit.enchantBonusSets}
                  active={onlyEnchant6}
                  onClick={() => setOnlyEnchant6((v) => !v)}
                />
              </GlobalFilterGroup>
            </div>
          )}
          {groupedByGrade.length === 0 && filteredBossJewelry.length === 0 ? (
            <div className="kaos-sets-empty">
              <p>{copy.noResults}</p>
              <button type="button" className="kaos-set-btn is-primary" onClick={clearAllFilters}>
                {copy.clearFilters}
              </button>
            </div>
          ) : (
            <>
              {/* ADR-031 Correção 01: Ordem padrão obrigatória S -> A -> B -> C -> D -> NG -> Boss Jewelry */}
              {groupedByGrade.map((group, groupIndex) => (
                <section key={group.grade} className="kaos-grade-section" data-sets-section-grade={group.grade} aria-label={group.meta.label}>
                  <header className="kaos-grade-section-head">
                    <div className="kaos-grade-section-title">
                      <GradeBadge grade={group.grade} size={30} />
                      <h2>{group.meta.label}</h2>
                      <span className="kaos-grade-level">
                        {copy.requiredLevel} {group.meta.level}+
                      </span>
                    </div>
                    <div className="kaos-grade-head-right">
                      {groupIndex === 0 && (
                        <strong className="kaos-catalog-total-counter">
                          {filtered.length}/{counts.total} {copy.showingSets}
                        </strong>
                      )}
                      <span className="kaos-grade-count">
                        {group.sets.length} {copy.showingSets}
                      </span>
                    </div>
                  </header>

                  <div className="kaos-set-grid">
                    {group.sets.map((set) => (
                      <ArmorSetCard
                        key={set.slug}
                        set={set}
                        copy={copy}
                        onViewDetails={(s) => openSet(s, 'overview')}
                        onCompare={(s) => openSet(s, 'compare')}
                        onPlanCraft={(s) => openSet(s, 'craft')}
                        onInspectAcquisition={(s) => setAcquisitionSet(s)}
                        onInspectPieceRecipe={(s, p) => setRecipeModalState({ set: s, piece: p })}
                        onZoomSetImage={(s) => setZoomSet(s)}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                </section>
              ))}

              {/* Boss Jewelry C6 Section — exibida APÓS todos os Armor Sets (ou diretamente ao filtrar por Boss Jewelry) */}
              {filteredBossJewelry.length > 0 && (armorType === 'BossJewelry' || (!armorType && !onlyCraftable && !onlySealed && !onlyShield && !onlyEnchant6)) && (
                <section className="kaos-grade-section kaos-boss-jewelry-section" aria-label={copy.bossJewelrySectionTitle} data-testid="boss-jewelry-section">
                  <header className="kaos-grade-section-head">
                    <div className="kaos-grade-section-title">
                      <ItemIcon entityKind="item" canonicalId={6658} iconKey="accessory_ring_of_baium_i00.png" name="Boss Jewelry" size={32} decorative />
                      <h2>{copy.bossJewelrySectionTitle}</h2>
                    </div>
                    <div className="kaos-grade-head-right">
                      <strong className="kaos-catalog-total-counter">
                        {filteredBossJewelry.length}/{ALL_BOSS_JEWELRY.length} {copy.showingJewels}
                      </strong>
                    </div>
                  </header>
                  <p className="kaos-boss-jewelry-note">{copy.bossJewelrySectionNote}</p>

                  <div className="kaos-set-grid">
                    {filteredBossJewelry.map((j) => {
                      const effectsList = j.effects[lang] || j.effects.pt
                      return (
                        <article key={j.slug} className="kaos-setcard kaos-boss-jewel-card" data-grade={j.grade} data-boss-jewel-id={j.itemId}>
                          <header className="kaos-setcard-head">
                            <div className="kaos-setcard-titlewrap">
                              <h3 className="kaos-setcard-title">
                                <a
                                  href={buildRoute('items', String(j.itemId))}
                                  onClick={(e) => {
                                    e.preventDefault()
                                    onNavigate(buildRoute('items', String(j.itemId)))
                                  }}
                                >
                                  {j.name}
                                </a>
                              </h3>
                              <div className="kaos-setcard-meta">
                                <GradeBadge grade={j.grade} compact />
                                <span className="kaos-type-chip is-boss-jewel">{formatSlotLabel(j.slot, locale) || j.slot}</span>
                                <span className="kaos-setcard-pieces-meta">#{j.itemId}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="kaos-setcard-cover"
                              title={j.name}
                              onClick={() => onNavigate(buildRoute('items', String(j.itemId)))}
                            >
                              <ItemIcon entityKind="item" canonicalId={j.itemId} iconKey={j.iconFile} name={j.name} size={48} decorative />
                            </button>
                          </header>

                          <div className="kaos-setcard-stats-inline">
                            <span className="kaos-stat-inline">
                              <small>M.Def</small>
                              <strong>{j.mDef}</strong>
                            </span>
                            <span className="kaos-stat-dot" aria-hidden="true">·</span>
                            <span className="kaos-stat-inline">
                              <small>Max MP</small>
                              <strong>+{j.mpBonus}</strong>
                            </span>
                            <span className="kaos-stat-dot" aria-hidden="true">·</span>
                            <span className="kaos-stat-inline">
                              <small>{copy.bossDropSource}</small>
                              <strong>{j.boss.name} (Lv.{j.boss.level}) · {j.boss.dropChancePct}%</strong>
                            </span>
                          </div>

                          <ul className="kaos-boss-jewel-effects">
                            {effectsList.map((eff) => (
                              <li key={eff}>{eff}</li>
                            ))}
                          </ul>

                          <div className="kaos-boss-jewel-dropmeta">
                            <span>{j.boss.location}</span>
                            <span>·</span>
                            <span>{j.boss.respawnRetail}</span>
                          </div>

                          <footer className="kaos-setcard-actions">
                            <button
                              type="button"
                              className="kaos-set-btn is-primary"
                              onClick={() => onNavigate(`/encyclopedia?tab=grand-bosses&q=${encodeURIComponent(j.boss.name.split(' ')[0])}`)}
                            >
                              {copy.openBestiary}
                            </button>
                            <button
                              type="button"
                              className="kaos-set-btn"
                              onClick={() => onNavigate(buildRoute('items', String(j.itemId)))}
                            >
                              {copy.openItemWiki}
                            </button>
                            {j.boss.questId ? (
                              <button
                                type="button"
                                className="kaos-set-btn"
                                onClick={() => onNavigate(`/quests/${j.boss.questId}`)}
                              >
                                {copy.openQuest}
                              </button>
                            ) : null}
                          </footer>
                        </article>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </section>
      )}

      <PieceRecipeModal
        open={Boolean(recipeModalState)}
        set={recipeModalState?.set ?? null}
        piece={recipeModalState?.piece ?? null}
        onClose={() => setRecipeModalState(null)}
        onPlanSetCraft={(s) => openSet(s, 'craft')}
        onNavigate={onNavigate}
      />

      <SetAcquisitionModal
        open={Boolean(acquisitionSet)}
        set={acquisitionSet}
        onClose={() => setAcquisitionSet(null)}
        onNavigate={onNavigate}
      />

      <SetImageZoomModal
        open={Boolean(zoomSet)}
        set={zoomSet}
        onClose={() => setZoomSet(null)}
      />
    </div>
  )
}
