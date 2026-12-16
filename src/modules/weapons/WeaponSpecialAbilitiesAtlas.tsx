import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import {
  ContextualQuestShowcase,
  SPECIAL_ABILITIES_CONTEXTUAL_QUESTS,
} from '../../components/ContextualQuestShowcase'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import { ItemRelationshipEngine } from '../../components/ItemRelationshipEngine'
import {
  ContextualToolsCell,
  CrystalStageIndicator,
  FilterPaginationBar,
  KaosItemCell,
  KaosItemTable,
  ShotConsumptionCell,
  StageLevelIcon,
  VisualCategoryFilterStrip,
  type VisualCategoryFilterOption,
} from '../../components/tables/KaosItemTableKit'
import { CompactGradeFilterBar, GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import weaponSaJson from '../../data/weapon-sa-c6.json'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { formatWeaponTypeLabel } from '../../lib/itemClassificationLabels'
import { getItemRecipesC6 } from '../../lib/itemRelationshipsC6'
import type { WeaponSaBundle, WeaponSaRecord, WeaponSaVariant } from '../../types/weaponSa'

const WSA_COPY: Record<
  ShortLang,
  {
    desc: string
    search: string
    clear: string
    weaponsLabel: string
    variantsLabel: string
    recipesLabel: string
    catHead: string
    gradeHead: string
    tableTitle: string
    colType: string
    colGrade: string
    colWeapon: string
    colStage: string
    colRed: string
    colGreen: string
    colBlue: string
    colTools: string
    stageAll: string
    onlyCraftable: string
    clearFilters: string
    close: string
    groupLabels: Record<WeaponSaRecord['weaponType'], string>
  }
> = {
  pt: {
    desc: 'Consulte todas as habilidades especiais (SA) de armas do Interlude C6 agrupadas por categoria e Grade, com colunas semânticas de Soul Crystal (Red, Green, Blue), Crystal Stage, Gemstones e receitas verificadas.',
    search: 'Buscar arma, SA, cor ou Stage (ex: Acumen, Focus, Arcana Mace, Haste, Stage 13)...',
    clear: 'Limpar',
    weaponsLabel: 'armas C6',
    variantsLabel: 'variantes SA',
    recipesLabel: 'recipes vinculados',
    catHead: 'Categorias de Armas C6',
    gradeHead: 'Grades C6',
    tableTitle: 'Catálogo de Armas & Special Abilities (Interlude C6)',
    colType: 'Tipo',
    colGrade: 'Grade',
    colWeapon: 'Arma',
    colStage: 'Crystal Stage',
    colRed: 'Red Soul Crystal',
    colGreen: 'Green Soul Crystal',
    colBlue: 'Blue Soul Crystal',
    colTools: 'Ferramentas',
    stageAll: 'Todos Stages',
    onlyCraftable: 'Com Recipe',
    clearFilters: 'Limpar filtros',
    close: 'Fechar',
    groupLabels: {
      SWORD: 'Swords',
      BIGSWORD: '2H Swords',
      BLUNT: 'Blunts',
      BIGBLUNT: '2H Blunts',
      DAGGER: 'Daggers',
      BOW: 'Bows',
      POLE: 'Polearms',
      DUALFIST: 'Fists',
      DUAL: 'Dual Swords',
    },
  },
  en: {
    desc: 'Explore all Interlude C6 weapon Special Abilities (SA) grouped by category and Grade, with semantic Soul Crystal columns (Red, Green, Blue), Crystal Stage, Gemstones, and verified recipes.',
    search: 'Search weapon, SA, color or Stage (e.g. Acumen, Focus, Arcana Mace, Haste, Stage 13)...',
    clear: 'Clear',
    weaponsLabel: 'C6 weapons',
    variantsLabel: 'SA variants',
    recipesLabel: 'linked recipes',
    catHead: 'C6 Weapon Categories',
    gradeHead: 'C6 Grades',
    tableTitle: 'Weapons & Special Abilities Catalog (Interlude C6)',
    colType: 'Type',
    colGrade: 'Grade',
    colWeapon: 'Weapon',
    colStage: 'Crystal Stage',
    colRed: 'Red Soul Crystal',
    colGreen: 'Green Soul Crystal',
    colBlue: 'Blue Soul Crystal',
    colTools: 'Tools',
    stageAll: 'All Stages',
    onlyCraftable: 'With Recipe',
    clearFilters: 'Clear filters',
    close: 'Close',
    groupLabels: {
      SWORD: 'Swords',
      BIGSWORD: '2H Swords',
      BLUNT: 'Blunts',
      BIGBLUNT: '2H Blunts',
      DAGGER: 'Daggers',
      BOW: 'Bows',
      POLE: 'Polearms',
      DUALFIST: 'Fists',
      DUAL: 'Dual Swords',
    },
  },
  ru: {
    desc: 'Все особые свойства (SA) оружия Interlude C6 с группировкой по типу и грейду, цветовыми колонками Soul Crystal (Red, Green, Blue), уровнями СА, Gemstones и рецептами.',
    search: 'Поиск оружия, SA, цвета или уровня СА (Acumen, Focus, Arcana Mace, Stage 13)...',
    clear: 'Сбросить',
    weaponsLabel: 'оружия C6',
    variantsLabel: 'вариантов SA',
    recipesLabel: 'рецептов',
    catHead: 'Категории оружия C6',
    gradeHead: 'Грейды C6',
    tableTitle: 'Каталог оружия и Special Abilities (Interlude C6)',
    colType: 'Тип',
    colGrade: 'Грейд',
    colWeapon: 'Оружие',
    colStage: 'Уровень СА',
    colRed: 'Red Soul Crystal',
    colGreen: 'Green Soul Crystal',
    colBlue: 'Blue Soul Crystal',
    colTools: 'Инструменты',
    stageAll: 'Все уровни',
    onlyCraftable: 'С рецептом',
    clearFilters: 'Сбросить фильтры',
    close: 'Закрыть',
    groupLabels: {
      SWORD: 'Мечи 1H',
      BIGSWORD: 'Мечи 2H',
      BLUNT: 'Дубины 1H',
      BIGBLUNT: 'Посохи / 2H',
      DAGGER: 'Кинжалы',
      BOW: 'Луки',
      POLE: 'Пики',
      DUALFIST: 'Кастеты',
      DUAL: 'Парные мечи',
    },
  },
  es: {
    desc: 'Consulta todas las Special Abilities (SA) de armas de Interlude C6 agrupadas por tipo y Grado, con columnas semánticas de Soul Crystal (Red, Green, Blue), Crystal Stage, Gemstones y recetas.',
    search: 'Buscar arma, SA, color o Stage (ej: Acumen, Focus, Arcana Mace, Haste, Stage 13)...',
    clear: 'Limpiar',
    weaponsLabel: 'armas C6',
    variantsLabel: 'variantes SA',
    recipesLabel: 'recetas vinculadas',
    catHead: 'Categorías de Armas C6',
    gradeHead: 'Grados C6',
    tableTitle: 'Catálogo de Armas y Special Abilities (Interlude C6)',
    colType: 'Tipo',
    colGrade: 'Grado',
    colWeapon: 'Arma',
    colStage: 'Crystal Stage',
    colRed: 'Red Soul Crystal',
    colGreen: 'Green Soul Crystal',
    colBlue: 'Blue Soul Crystal',
    colTools: 'Herramientas',
    stageAll: 'Todos Stages',
    onlyCraftable: 'Con Receta',
    clearFilters: 'Limpiar filtros',
    close: 'Cerrar',
    groupLabels: {
      SWORD: 'Espadas 1M',
      BIGSWORD: 'Espadas 2M',
      BLUNT: 'Mazas 1M',
      BIGBLUNT: 'Bastones / 2M',
      DAGGER: 'Dagas',
      BOW: 'Arcos',
      POLE: 'Lanzas',
      DUALFIST: 'Puños',
      DUAL: 'Espadas Dobles',
    },
  },
}

const bundle = weaponSaJson as WeaponSaBundle

const WEAPON_TYPE_ORDER: WeaponSaRecord['weaponType'][] = [
  'SWORD',
  'BIGSWORD',
  'BLUNT',
  'BIGBLUNT',
  'DAGGER',
  'BOW',
  'POLE',
  'DUALFIST',
  'DUAL',
]

const GRADE_ORDER: Record<string, number> = { S: 6, A: 5, B: 4, C: 3, D: 2, NG: 1 }

const WEAPON_CATEGORIES: Array<{
  id: WeaponSaRecord['weaponType']
  label: string
  repItemId: number
  repIcon: string
}> = [
  { id: 'SWORD', label: 'Espadas 1H', repItemId: 6364, repIcon: 'weapon_forgotten_blade_i00.png' },
  { id: 'BIGSWORD', label: 'Espadas 2H', repItemId: 6372, repIcon: 'weapon_heavens_divider_i00.png' },
  { id: 'BLUNT', label: 'Blunts 1H', repItemId: 6579, repIcon: 'weapon_arcana_mace_i00.png' },
  { id: 'BIGBLUNT', label: 'Blunts 2H', repItemId: 6366, repIcon: 'weapon_imperial_staff_i00.png' },
  { id: 'DAGGER', label: 'Daggers', repItemId: 6367, repIcon: 'weapon_angel_slayer_i00.png' },
  { id: 'BOW', label: 'Bows', repItemId: 7575, repIcon: 'weapon_draconic_bow_i00.png' },
  { id: 'DUALFIST', label: 'Fists', repItemId: 6371, repIcon: 'weapon_demon_splinter_i00.png' },
  { id: 'POLE', label: 'Polearms', repItemId: 6370, repIcon: 'weapon_saint_spear_i00.png' },
  { id: 'DUAL', label: 'Duals (+4)', repItemId: 6580, repIcon: 'weapon_dual_sword_i00.png' },
]

const GRADE_CARDS: Array<{ id: WeaponSaRecord['grade']; label: string }> = [
  { id: 'S', label: 'S-Grade' },
  { id: 'A', label: 'A-Grade' },
  { id: 'B', label: 'B-Grade' },
  { id: 'C', label: 'C-Grade' },
]

interface GroupedRowMeta {
  weapon: WeaponSaRecord
  typeRowSpan: number
  gradeRowSpan: number
  isTypeStart: boolean
  isGradeStart: boolean
}

function buildGroupedRows(rows: WeaponSaRecord[]): GroupedRowMeta[] {
  const out: GroupedRowMeta[] = rows.map((weapon) => ({
    weapon,
    typeRowSpan: 0,
    gradeRowSpan: 0,
    isTypeStart: false,
    isGradeStart: false,
  }))
  let i = 0
  while (i < out.length) {
    const typeKey = out[i].weapon.weaponType
    let j = i
    while (j < out.length && out[j].weapon.weaponType === typeKey) j += 1
    out[i].typeRowSpan = j - i
    out[i].isTypeStart = true

    let gStart = i
    while (gStart < j) {
      const gKey = out[gStart].weapon.grade
      let gEnd = gStart
      while (gEnd < j && out[gEnd].weapon.grade === gKey) gEnd += 1
      out[gStart].gradeRowSpan = gEnd - gStart
      out[gStart].isGradeStart = true
      gStart = gEnd
    }
    i = j
  }
  return out
}

interface WeaponSpecialAbilitiesAtlasProps {
  onNavigate: (to: string) => void
}

export function WeaponSpecialAbilitiesAtlas({ onNavigate }: WeaponSpecialAbilitiesAtlasProps) {
  const { locale } = useI18n()
  const wCopy = WSA_COPY[resolveShortLang(locale)]
  const [query, setQuery] = useState('')
  const [weaponType, setWeaponType] = useState<'' | WeaponSaRecord['weaponType']>('')
  const [grade, setGrade] = useState<'' | WeaponSaRecord['grade']>('')
  const [stageFilter, setStageFilter] = useState<string>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(200)
  const [activeModal, setActiveModal] = useState<{ weapon: WeaponSaRecord; variant?: WeaponSaVariant } | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (activeModal) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [activeModal])

  const availableStages = useMemo(() => {
    const set = new Set<number>()
    for (const w of bundle.weapons) {
      if (typeof w.stage === 'number' && w.stage > 0) set.add(w.stage)
    }
    return [...set].sort((a, b) => b - a)
  }, [])

  const matches = (w: WeaponSaRecord, opts: { ignoreType?: boolean; ignoreGrade?: boolean } = {}) => {
    if (!opts.ignoreType && weaponType && w.weaponType !== weaponType) return false
    if (!opts.ignoreGrade && grade && w.grade !== grade) return false
    if (stageFilter) {
      if (stageFilter === 'dual4' && !w.isDualEnchant4) return false
      if (stageFilter !== 'dual4' && String(w.stage ?? '') !== stageFilter) return false
    }
    const q = query.trim().toLowerCase()
    if (q) {
      const hay = `${w.name} ${w.grade} ${w.weaponType} ${formatWeaponTypeLabel(w.weaponType, locale)} stage ${w.stage ?? ''} ${w.specialAbilities
        .map((s) => `${s.saName} ${s.effect} ${s.color}`)
        .join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }

  // Deterministic grouped sort: Category order -> Grade S->A->B->C -> P.Atk DESC -> M.Atk DESC -> Name ASC
  const filtered = useMemo(() => {
    const typeIdx = (t: WeaponSaRecord['weaponType']) => {
      const idx = WEAPON_TYPE_ORDER.indexOf(t)
      return idx === -1 ? 99 : idx
    }
    return bundle.weapons
      .filter((w) => matches(w))
      .sort((a, b) => {
        const td = typeIdx(a.weaponType) - typeIdx(b.weaponType)
        if (td !== 0) return td
        const gd = (GRADE_ORDER[b.grade] || 0) - (GRADE_ORDER[a.grade] || 0)
        if (gd !== 0) return gd
        if (b.pAtk !== a.pAtk) return b.pAtk - a.pAtk
        if (b.mAtk !== a.mAtk) return b.mAtk - a.mAtk
        return a.name.localeCompare(b.name)
      })
  }, [query, weaponType, grade, stageFilter, locale])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageWeapons = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  )
  const groupedPageRows = useMemo(() => buildGroupedRows(pageWeapons), [pageWeapons])

  useEffect(() => {
    if (page > totalPages) setPage(1)
  }, [page, totalPages])

  const countsByType = useMemo(() => {
    const map: Record<string, number> = {}
    for (const w of bundle.weapons) {
      if (matches(w, { ignoreType: true })) map[w.weaponType] = (map[w.weaponType] || 0) + 1
    }
    return map
  }, [query, grade, stageFilter, locale])

  const countsByGrade = useMemo(() => {
    const map: Record<string, number> = {}
    for (const w of bundle.weapons) {
      if (matches(w, { ignoreGrade: true })) map[w.grade] = (map[w.grade] || 0) + 1
    }
    return map
  }, [query, weaponType, stageFilter, locale])

  return (
    <div className="kaos-sets-page" data-standard="KAOS-Visual-Hierarchy-Semantic-Standard">
      <GlobalContextualHeroHeader
        ariaLabel="Weapon Special Abilities C6"
        eyebrow="LINEAGE II INTERLUDE C6"
        title="WEAPON SPECIAL ABILITIES"
        description={wCopy.desc}
        searchPlaceholder={wCopy.search}
        searchInputId="kaos-wsa-hero-search"
        searchLabel={wCopy.search}
        enableGlobalWikiSearch
        onSearchSubmit={(v) => onNavigate(`/search/${encodeURIComponent(v)}`)}
        clearLabel={wCopy.clear}
        quickLinks={[
          { label: 'Quest #350 Soul Crystal', href: '/quests/350', primary: true },
          { label: 'Soul Crystal Leveling', href: '/craft/soul-crystal' },
          { label: 'Enciclopédia C6', href: '/encyclopedia' },
          { label: 'Simulador', href: '/simulator' },
        ]}
        quickLinksAriaLabel="Atalhos relacionados a Weapon Special Abilities"
        onNavigate={onNavigate}
        backgroundSrc="/assets/hero-banners/hero-special-abilities.webp"
        backgroundPosition="center 20%"
        scrimOpacity={0.72}
        metaIndicatorsSlot={
          <div className="kaos-hero-meta-stack">
            <div className="kaos-hero-indicators">
              <span><strong>{bundle.audit.baseWeaponsWithSA}</strong> {wCopy.weaponsLabel}</span>
              <span aria-hidden="true">·</span>
              <span><strong>{bundle.audit.totalSaVariants}</strong> {wCopy.variantsLabel}</span>
              <span aria-hidden="true">·</span>
              <span><strong>{bundle.audit.totalRecipesLinked}</strong> {wCopy.recipesLabel}</span>
            </div>
          </div>
        }
        rightPanelSlot={
          <ContextualQuestShowcase
            quests={SPECIAL_ABILITIES_CONTEXTUAL_QUESTS}
            onNavigate={onNavigate}
          />
        }
      />

      <section className="kaos-sets-catalog kaos-catalog-panel" id="catalogo" aria-label="Tabela Interativa de Weapon Special Abilities C6">
        <VisualCategoryFilterStrip
          options={[
            {
              id: '',
              label: resolveShortLang(locale) === 'en' ? 'All' : resolveShortLang(locale) === 'ru' ? 'Все' : 'Todas',
              iconFile: 'etc_pouch_brown_i00.png',
              count: Object.values(countsByType).reduce((sum, n) => sum + n, 0),
              tooltip: wCopy.catHead,
            },
            ...WEAPON_CATEGORIES.map((cat): VisualCategoryFilterOption => ({
              id: cat.id,
              label: wCopy.groupLabels[cat.id] ?? cat.label,
              iconFile: cat.repIcon,
              canonicalId: cat.repItemId,
              count: countsByType[cat.id] ?? 0,
              tooltip: `${wCopy.groupLabels[cat.id] ?? cat.label} (${countsByType[cat.id] ?? 0})`,
            })),
          ]}
          activeId={weaponType}
          onSelect={(id) => {
            setWeaponType(id as WeaponSaRecord['weaponType'] | '')
            setPage(1)
          }}
          ariaLabel={wCopy.catHead}
          iconSize={40}
          className="kaos-wsa-visual-strip"
        />

        <CompactGradeFilterBar
          title={wCopy.gradeHead}
          items={GRADE_CARDS.map((g) => ({
            id: g.id,
            label: g.label,
            count: countsByGrade[g.id] ?? 0,
          }))}
          activeGrade={grade}
          onToggle={(nextG) => {
            if (nextG === 'S' || nextG === 'A' || nextG === 'B' || nextG === 'C') {
              setGrade((prev) => (prev === nextG ? '' : nextG))
              setPage(1)
            }
          }}
          onClear={() => {
            setGrade('')
            setPage(1)
          }}
          allOptionLabel={resolveShortLang(locale) === 'en' ? 'All' : resolveShortLang(locale) === 'ru' ? 'Все' : 'Todas'}
          allOptionCount={bundle.weapons.length}
          iconSize={22}
        />

        <FilterPaginationBar
          title={wCopy.tableTitle}
          count={filtered.length}
          searchValue={query}
          onSearchChange={(val) => {
            setQuery(val)
            setPage(1)
          }}
          searchPlaceholder={wCopy.search}
          clearLabel={wCopy.clear}
          locale={locale}
          pagination={{
            page: safePage,
            totalPages,
            totalItems: filtered.length,
            pageSize,
            onPageChange: setPage,
            onPageSizeChange: (sz) => {
              setPageSize(sz)
              setPage(1)
            },
            labels: { items: wCopy.weaponsLabel },
          }}
          secondaryRow={
            <div className="kaos-wsa-stage-pills" role="group" aria-label="Filtrar por Crystal Stage" data-testid="wsa-stage-filter">
              <button
                type="button"
                className={`kaos-stage-filter-btn ${stageFilter === '' ? 'is-active' : ''}`}
                aria-pressed={stageFilter === ''}
                title={wCopy.stageAll}
                onClick={() => {
                  setStageFilter('')
                  setPage(1)
                }}
              >
                <StageLevelIcon size={15} />
                <span>{wCopy.stageAll}</span>
              </button>
              {availableStages.map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`kaos-stage-filter-btn ${stageFilter === String(st) ? 'is-active' : ''}`}
                    aria-pressed={stageFilter === String(st)}
                    title={`Soul Crystal Stage ${st} (Interlude C6)`}
                    onClick={() => {
                      setStageFilter((cur) => (cur === String(st) ? '' : String(st)))
                      setPage(1)
                    }}
                  >
                    <StageLevelIcon size={15} />
                    <span>Stage {st}</span>
                  </button>
              ))}
              <button
                type="button"
                className={`kaos-stage-filter-btn is-special-dual4 ${stageFilter === 'dual4' ? 'is-active' : ''}`}
                aria-pressed={stageFilter === 'dual4'}
                title="Dual Swords (+4): Special Ability ativada ao encantar para +4 sem Soul Crystal"
                onClick={() => {
                  setStageFilter((cur) => (cur === 'dual4' ? '' : 'dual4'))
                  setPage(1)
                }}
              >
                <ItemIcon entityKind="item" canonicalId={6580} iconKey="weapon_dual_sword_i00.png" name="+4 Dual" size={18} decorative />
                <span>+4 Dual</span>
              </button>
            </div>
          }
        />

        <KaosItemTable
          className="kaos-wsa-table-wrap"
          tableClassName="kaos-ed-table kaos-wsa-table"
          ariaLabel={wCopy.tableTitle}
        >
          <thead>
            <tr>
              <th scope="col">{wCopy.colType}</th>
              <th scope="col">{wCopy.colGrade}</th>
              <th scope="col">{wCopy.colWeapon}</th>
              <th scope="col" className="is-num">P.Atk / M.Atk</th>
              <th scope="col" title="Consumo real Interlude C6 de Soulshots e Spiritshots">SS / SPS</th>
              <th scope="col">{wCopy.colStage}</th>
              <th scope="col" className="is-sem-sc-red" title="Red Soul Crystal (Interlude C6)">
                <span className="kaos-wsa-th-crystal">
                  <ItemIcon entityKind="item" canonicalId={4639} iconKey="etc_crystal_red_i00.png" name="Red Soul Crystal" size={18} decorative />
                  <span>{wCopy.colRed}</span>
                </span>
              </th>
              <th scope="col" className="is-sem-sc-green" title="Green Soul Crystal (Interlude C6)">
                <span className="kaos-wsa-th-crystal">
                  <ItemIcon entityKind="item" canonicalId={4650} iconKey="etc_crystal_green_i00.png" name="Green Soul Crystal" size={18} decorative />
                  <span>{wCopy.colGreen}</span>
                </span>
              </th>
              <th scope="col" className="is-sem-sc-blue" title="Blue Soul Crystal (Interlude C6)">
                <span className="kaos-wsa-th-crystal">
                  <ItemIcon entityKind="item" canonicalId={4661} iconKey="etc_crystal_blue_i00.png" name="Blue Soul Crystal" size={18} decorative />
                  <span>{wCopy.colBlue}</span>
                </span>
              </th>
              <th scope="col">{wCopy.colTools}</th>
            </tr>
          </thead>
          <tbody>
            {groupedPageRows.map(({ weapon: w, typeRowSpan, gradeRowSpan, isTypeStart, isGradeStart }) => {
              const red = w.specialAbilities.find((s) => s.color === 'Red')
              const green = w.specialAbilities.find((s) => s.color === 'Green')
              const blue = w.specialAbilities.find((s) => s.color === 'Blue')
              const canonicalRecipes = getItemRecipesC6(w.baseItemId)
              const canWorkshop = canonicalRecipes.length > 0
              const canSmartFarm =
                (w.dropSources?.length ?? 0) > 0 ||
                canonicalRecipes.some((r) => r.dropCount > 0 || r.spoilCount > 0)
              const workshopHref = canonicalRecipes[0]
                ? `/workshop?recipe=${encodeURIComponent(String(canonicalRecipes[0].recipeItemId))}`
                : `/workshop?item=${encodeURIComponent(String(w.baseItemId))}`
              const groupLabel = wCopy.groupLabels[w.weaponType] ?? formatWeaponTypeLabel(w.weaponType, locale)
              const catMeta = WEAPON_CATEGORIES.find((c) => c.id === w.weaponType)
              const stageTooltip = w.isDualEnchant4
                ? `Dual Sword +4 (${w.grade}-Grade): SA ativada ao encantar para +4 sem Soul Crystal.`
                : `Stage ${w.stage ?? 'C6'} Soul Crystal · ${w.gemstone?.name ?? 'Gemstone'} · ${w.gemstone?.npc ?? 'Blacksmith'} — Clique para abrir Soul Crystal Leveling`

              const renderSaCell = (variant: WeaponSaVariant | undefined, colorKey: 'red' | 'green' | 'blue') => (
                <td className={`is-sem-sc-${colorKey}`} data-sa-col={colorKey}>
                  {variant ? (
                    <button
                      type="button"
                      className={`kaos-wsa-cell-btn color-${colorKey}`}
                      title={
                        w.isDualEnchant4
                          ? `${variant.saName} — Dual +4 (sem Soul Crystal): ${variant.effect}`
                          : `${variant.saName} · ${variant.color} Soul Crystal (Stage ${w.stage ?? 'C6'}) · ${w.gemstone?.name ?? ''} · ${w.gemstone?.npc ?? ''} — ${variant.effect}`
                      }
                      onClick={() => setActiveModal({ weapon: w, variant })}
                    >
                      <span className="kaos-wsa-cell-head">
                        {variant.skillIcon ? (
                          <ItemIcon
                            entityKind="skill"
                            canonicalId={`sa-${variant.saItemId}`}
                            iconKey={variant.skillIcon}
                            name={variant.saName}
                            size={20}
                            decorative
                          />
                        ) : null}
                        <strong>{variant.saName}</strong>
                      </span>
                      <small>{variant.shortEffect || variant.effect}</small>
                    </button>
                  ) : (
                    <span className="kaos-wsa-cell-empty" aria-hidden="true">—</span>
                  )}
                </td>
              )

              return (
                <Fragment key={w.id}>
                  <tr className={`${isTypeStart ? 'is-type-group-start' : ''} ${isGradeStart ? 'is-grade-group-start' : ''}`.trim()}>
                    {typeRowSpan > 0 && (
                      <td
                        rowSpan={typeRowSpan}
                        className="kaos-wsa-group-type-cell"
                        data-weapon-group={w.weaponType}
                        title={`${groupLabel} (${typeRowSpan} ${wCopy.weaponsLabel})`}
                      >
                        <span className="kaos-wsa-group-type-vertical">{groupLabel}</span>
                      </td>
                    )}
                    {gradeRowSpan > 0 && (
                      <td
                        rowSpan={gradeRowSpan}
                        className="kaos-wsa-group-grade-cell"
                        data-grade-group={w.grade}
                      >
                        <GradeBadge grade={w.grade} size={40} />
                      </td>
                    )}
                    <td>
                      <KaosItemCell
                        itemId={w.baseItemId}
                        name={w.name}
                        iconKey={w.iconFile}
                        subtitle={formatWeaponTypeLabel(w.weaponType, locale)}
                        iconSize={40}
                        recipeIconSize={34}
                        showRecipes={true}
                        recipes={canonicalRecipes}
                        onOpenItem={() => setActiveModal({ weapon: w, variant: w.specialAbilities[0] })}
                      />
                    </td>
                    <td className="is-num">
                      <div className="kaos-wsa-atk-stack">
                        <strong>{w.pAtk}</strong>
                        <small>{w.mAtk}</small>
                      </div>
                    </td>
                    <td className="kaos-wsa-col-shots">
                      <ShotConsumptionCell
                        grade={w.grade}
                        soulshots={w.soulshots}
                        spiritshots={w.spiritshots}
                        iconSize={26}
                      />
                    </td>
                    <td className="kaos-wsa-col-stage">
                      <CrystalStageIndicator
                        stage={w.stage}
                        isDualEnchant4={w.isDualEnchant4}
                        grade={w.grade}
                        tooltip={stageTooltip}
                        onNavigate={onNavigate}
                      />
                    </td>
                    {w.isDualEnchant4 ? (
                      <td colSpan={3} className="is-sem-sc-dual4" data-sa-col="dual4">
                        {w.specialAbilities[0] ? (
                          <button
                            type="button"
                            className="kaos-wsa-cell-btn color-dual4"
                            title={`${w.specialAbilities[0].saName} — Dual +4 (sem Soul Crystal): ${w.specialAbilities[0].effect}`}
                            onClick={() => setActiveModal({ weapon: w, variant: w.specialAbilities[0] })}
                          >
                            <span className="kaos-wsa-cell-head">
                              {w.specialAbilities[0].skillIcon ? (
                                <ItemIcon
                                  entityKind="skill"
                                  canonicalId={`sa-${w.specialAbilities[0].saItemId}`}
                                  iconKey={w.specialAbilities[0].skillIcon}
                                  name={w.specialAbilities[0].saName}
                                  size={20}
                                  decorative
                                />
                              ) : null}
                              <strong>{w.specialAbilities[0].saName}</strong>
                            </span>
                            <small>{w.specialAbilities[0].shortEffect || w.specialAbilities[0].effect}</small>
                          </button>
                        ) : (
                          <span className="kaos-wsa-cell-empty" aria-hidden="true">—</span>
                        )}
                      </td>
                    ) : (
                      <>
                        {renderSaCell(red, 'red')}
                        {renderSaCell(green, 'green')}
                        {renderSaCell(blue, 'blue')}
                      </>
                    )}
                    <td>
                      <ContextualToolsCell
                        canWorkshop={canWorkshop}
                        canSmartFarm={canSmartFarm}
                        workshopHref={workshopHref}
                        smartFarmHref={`/farm?item=${encodeURIComponent(w.name)}`}
                        onNavigate={onNavigate}
                      />
                    </td>
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </KaosItemTable>

        {/* ADR-031 Correção 11: 3 Cards Ilustrados Interativos de Guia C6 (Aplicação, Evolução, Duals +4) */}
        <section className="kaos-wsa-guide-cards" aria-label="Guias Interativos de Special Abilities Interlude C6" data-testid="wsa-illustrated-guides">
          {/* Card 1: Aplicação de Special Ability */}
          <article className="kaos-mech-guide-card tone-gold">
            <header className="kaos-mech-guide-head">
              <div className="kaos-mech-guide-icons">
                <ItemIcon entityKind="item" canonicalId={2134} iconKey="etc_bead_silver_i00.png" name="Gemstone S" size={40} decorative />
                <ItemIcon entityKind="item" canonicalId={2133} iconKey="etc_bead_red_i00.png" name="Gemstone A" size={32} decorative />
              </div>
              <div>
                <span className="eyebrow">BLACKSMITH & MAMMON</span>
                <h3>Aplicação de Special Ability</h3>
              </div>
            </header>
            <ul className="kaos-mech-guide-bullets">
              <li><strong>C-Grade e B-Grade:</strong> aplicados nos <strong>Blacksmiths</strong> de Giran, Aden ou Rune usando Soul Crystal no Stage exigido + <strong>Gemstones C/B</strong>.</li>
              <li><strong>A-Grade e S-Grade:</strong> exclusivos do <strong>Blacksmith of Mammon</strong> (Catacumbas / Necrópoles durante a semana de validação dos Seven Signs) + <strong>Gemstones A/S</strong>.</li>
              <li>A arma precisa estar limpa (sem outra SA ativa) e o encantamento existente é preservado.</li>
            </ul>
            <footer className="kaos-mech-guide-actions">
              <button type="button" className="kaos-set-btn is-primary" onClick={() => setMapOpen(true)}>
                Mapa: Blacksmiths & Mammon
              </button>
              <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/luxury')}>
                Luxury Shop (Crystals)
              </button>
            </footer>
          </article>

          {/* Card 2: Evolução de Soul Crystals (Stages 1–13) */}
          <article className="kaos-mech-guide-card tone-red">
            <header className="kaos-mech-guide-head">
              <div className="kaos-mech-guide-icons">
                <ItemIcon entityKind="item" canonicalId={5908} iconKey="etc_crystal_red_i00.png" name="Red Soul Crystal" size={40} decorative />
                <ItemIcon entityKind="item" canonicalId={5911} iconKey="etc_crystal_green_i00.png" name="Green Soul Crystal" size={32} decorative />
                <ItemIcon entityKind="item" canonicalId={5914} iconKey="etc_crystal_blue_i00.png" name="Blue Soul Crystal" size={32} decorative />
              </div>
              <div>
                <span className="eyebrow">QUEST #350 · STAGES 1–13</span>
                <h3>Evolução de Soul Crystals</h3>
              </div>
            </header>
            <ul className="kaos-mech-guide-bullets">
              <li><strong>Stages 0 → 10:</strong> absorva almas em monstros específicos com a quest <strong>Enhance Your Weapon (#350)</strong> ativa.</li>
              <li><strong>Stages 11 → 12:</strong> Raid Bosses como <strong>Anakim</strong>, <strong>Lilith</strong>, <strong>Baium</strong> e <strong>Ember</strong> (Primeval Isle / Tyrannosaurus para Stage 11–12).</li>
              <li><strong>Stage 13 (S-Grade):</strong> Grand Bosses <strong>Antharas</strong>, <strong>Valakas</strong>, <strong>Scarlet van Halisha</strong> e <strong>Sailren</strong>.</li>
            </ul>
            <footer className="kaos-mech-guide-actions">
              <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate('/quests/350')}>
                Quest #350 (Guia Completo)
              </button>
              <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/craft/soul-crystal')}>
                Soul Crystal Leveling
              </button>
            </footer>
          </article>

          {/* Card 3: Dual Swords (+4) e Remoção de SA */}
          <article className="kaos-mech-guide-card tone-blue">
            <header className="kaos-mech-guide-head">
              <div className="kaos-mech-guide-icons">
                <ItemIcon entityKind="item" canonicalId={6580} iconKey="weapon_dual_sword_i00.png" name="Tallum Blade*Dark Legion's Edge" size={40} decorative />
                <ItemIcon entityKind="item" canonicalId={959} iconKey="etc_scroll_of_enchant_weapon_i05.png" name="Scroll: Enchant Weapon (S)" size={32} decorative />
              </div>
              <div>
                <span className="eyebrow">DUALS +4 & REMOÇÃO</span>
                <h3>Dual Swords (+4) e Remoção</h3>
              </div>
            </header>
            <ul className="kaos-mech-guide-bullets">
              <li><strong>Dual Swords C–S:</strong> não utilizam Soul Crystal no Interlude C6 — o bônus SA ativa automaticamente ao encantar para <strong>+4 ou superior</strong>.</li>
              <li><strong>Remoção de SA:</strong> disponível no <strong>Blacksmith of Mammon</strong> para armas C–S. Devolve a arma base limpa (não devolve Soul Crystal nem Gemstones).</li>
              <li>Duals C-Grade e B-Grade são forjadas em Blacksmiths de cidade; Duals A/S exigem Mammon + Dualsword Craft Stamp.</li>
            </ul>
            <footer className="kaos-mech-guide-actions">
              <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate('/workshop')}>
                Craft Workshop
              </button>
              <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/mechanics')}>
                Mecânicas & Enchant C6
              </button>
            </footer>
          </article>
        </section>

        <ContextualMapModal
          open={mapOpen}
          title="Blacksmiths de Cidades & Catacumbas (Mammon)"
          subtitle="C/B-Grade: Blacksmiths em Giran, Aden e Rune · A/S-Grade: Blacksmith of Mammon nas Catacumbas / Necrópoles"
          entitySlug="giran"
          layers={['cities', 'npcs', 'gatekeepers']}
          fullMapHref="/map/giran"
          onClose={() => setMapOpen(false)}
          onNavigate={onNavigate}
        />
      </section>

      {/* Pop-up Interativo SA + Item Relationship Engine */}
      <dialog
        ref={dialogRef}
        className="kaos-wsa-dialog"
        aria-labelledby="kaos-wsa-dialog-title"
        onCancel={(e) => {
          e.preventDefault()
          setActiveModal(null)
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setActiveModal(null)
        }}
      >
        {activeModal && (
          <>
            <div className="kaos-recipe-dialog-head">
              <div className="kaos-recipe-dialog-titlewrap">
                <ItemIcon
                  entityKind="item"
                  canonicalId={activeModal.weapon.baseItemId}
                  iconKey={activeModal.weapon.iconFile}
                  name={activeModal.weapon.name}
                  size={32}
                />
                <div>
                  <div className="kaos-setcard-meta">
                    <GradeBadge grade={activeModal.weapon.grade} compact />
                    <span className="kaos-recipe-meta-sub">
                      {formatWeaponTypeLabel(activeModal.weapon.weaponType, locale)} · P.Atk {activeModal.weapon.pAtk} · M.Atk {activeModal.weapon.mAtk}
                    </span>
                  </div>
                  <h2 id="kaos-wsa-dialog-title">
                    {activeModal.variant ? activeModal.variant.saItemName : activeModal.weapon.name}
                  </h2>
                </div>
              </div>
              <button type="button" className="kaos-footer-action" onClick={() => setActiveModal(null)}>
                {wCopy.close}
              </button>
            </div>

            <ItemRelationshipEngine
              weapon={activeModal.weapon}
              highlightedSaId={activeModal.variant?.saItemId}
              onNavigate={(to) => {
                setActiveModal(null)
                onNavigate(to)
              }}
            />
          </>
        )}
      </dialog>
    </div>
  )
}
