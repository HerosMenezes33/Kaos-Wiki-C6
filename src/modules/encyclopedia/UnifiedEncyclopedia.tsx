import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'

const L2ModelViewer3D = lazy(() =>
  import('../../components/visual/L2ModelViewer3D').then((m) => ({ default: m.L2ModelViewer3D })),
)
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import { KaosStickyFilterBar } from '../../components/tables/KaosStickyFilterBar'
import {
  ContextualToolsCell,
  CrystallizationCell,
  FilterPaginationBar,
  KaosItemCell,
  KaosPaginationBar,
  RecipePercentIcon,
  ShotConsumptionCell,
} from '../../components/tables/KaosItemTableKit'
import {
  ItemDropLocationsModal,
  type DropLocationTarget,
} from '../../components/tables/ItemDropLocationsModal'
import { useRecipeModal } from '../../components/tables/RecipeDetailModal'
import { CurrencyValue } from '../../components/visual/CurrencyValue'
import {
  ExperienceAmount,
  GradeBadge,
  GradeFilterPanel,
  ItemIcon,
  LocationBackdrop,
  SkillPointsAmount,
  type GradeKey,
} from '../../components/visual/KaosVisualKit'
import { resolveLocationBackdrop } from '../../lib/locationCatalog'
import bossJewelryData from '../../data/boss-jewelry-c6.json'
import { useI18n } from '../../lib/i18nContext'
import {
  formatArmorTypeLabel,
  formatEquipmentSubtitle,
  formatSlotLabel,
  formatWeaponTypeLabel,
} from '../../lib/itemClassificationLabels'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'
import { allArmorSets } from '../../services/setsData'
import type { ArmorSetPiece, ArmorSetRecord } from '../../types/sets'
import { ArmorSetCard } from '../sets/ArmorSetCard'
import { PieceRecipeModal } from '../sets/PieceRecipeModal'
import { SetImageZoomModal } from '../sets/SetImageZoomModal'
import { resolveSetsLang, SETS_COPY } from '../sets/setsI18n'
import { EntityDetailModal, type EntityRef } from './EntityDetailModal'
import {
  ENCYCLOPEDIA_COPY,
  ENCYCLOPEDIA_GRADE_ITEMS,
  ENCYCLOPEDIA_NAV_ROWS,
  ENCYCLOPEDIA_SUBTYPE_FILTERS,
  GRADE_APPLICABLE_TABS,
  resolveEncyclopediaLang,
  SOUL_CRYSTAL_COLOR_ICON,
  type EncyclopediaCountsResponse,
  type EncyclopediaGrade,
  type EncyclopediaItemRow,
  type EncyclopediaListResponse,
  type EncyclopediaNpcRow,
  type EncyclopediaRecipeRow,
  type EncyclopediaTabId,
  type EncyclopediaTradeRow,
} from './encyclopediaTypes'

const MANUAL_RAID_LOG_KEY = 'kaos-atlas:raid-manual-log:v1'
const DEFAULT_PAGE_SIZE = 50
const BOSS_JEWEL_IDS = new Set<number>(
  ((bossJewelryData as { jewels?: Array<{ itemId: number }> }).jewels ?? []).map((j) => j.itemId),
)

const resolvePortraitSrc = (file?: string | null): string | null => {
  if (!file) return null
  if (file.startsWith('/') || file.startsWith('http://') || file.startsWith('https://')) return file
  return `/assets/monsters/${file}`
}

interface ManualKillLogEntry {
  npcId: number
  bossName: string
  killedAtIso: string
  note: string
}

function loadManualRaidLog(): Record<number, ManualKillLogEntry> {
  try {
    const raw = window.localStorage.getItem(MANUAL_RAID_LOG_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Record<number, ManualKillLogEntry>) : {}
  } catch {
    return {}
  }
}

export interface UnifiedEncyclopediaProps {
  initialTab?: EncyclopediaTabId
  initialQuery?: string
  initialEntity?: EntityRef | null
  onNavigate: (to: string) => void
}

export function UnifiedEncyclopedia({
  initialTab = 'weapons',
  initialQuery = '',
  initialEntity = null,
  onNavigate,
}: UnifiedEncyclopediaProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const { openRecipe } = useRecipeModal()
  const lang = resolveEncyclopediaLang(locale)
  const copy = ENCYCLOPEDIA_COPY[lang]
  const setsCopy = SETS_COPY[resolveSetsLang(locale)]

  const [tab, setTab] = useState<EncyclopediaTabId>(initialTab)
  const [grade, setGrade] = useState<EncyclopediaGrade>('ALL')
  const [subtype, setSubtype] = useState<string>('ALL')
  const [jewelClass, setJewelClass] = useState<'ALL' | 'EPIC' | 'COMMON'>('ALL')
  const [showHero, setShowHero] = useState<boolean>(false)
  const [showInterlude, setShowInterlude] = useState<boolean>(false)
  const [query, setQuery] = useState(initialQuery)
  const [sortCol, setSortCol] = useState<string>('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [counts, setCounts] = useState<EncyclopediaCountsResponse | null>(null)
  const [listData, setListData] = useState<EncyclopediaListResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)

  const [detailStack, setDetailStack] = useState<EntityRef[]>(initialEntity ? [initialEntity] : [])
  const [mapPopup, setMapPopup] = useState<{ title: string; subtitle: string; entitySlug: string } | null>(null)
  const [manualLog, setManualLog] = useState<Record<number, ManualKillLogEntry>>(loadManualRaidLog)
  const [saInspect, setSaInspect] = useState<{
    weapon: EncyclopediaItemRow
    sa: NonNullable<EncyclopediaItemRow['specialAbilities']>[number]
  } | null>(null)
  const [inspect3d, setInspect3d] = useState<{ id: number; name: string } | null>(null)

  // Modais reutilizados da aba Sets (Armor Sets C6) + Localização de Drops & Spoil (PMFun-style)
  const [recipeModalState, setRecipeModalState] = useState<{ set: ArmorSetRecord; piece: ArmorSetPiece } | null>(null)
  const [zoomSet, setZoomSet] = useState<ArmorSetRecord | null>(null)
  const [dropLocTarget, setDropLocTarget] = useState<DropLocationTarget | null>(null)

  // Sincroniza mudanças de rota externa (/items, /monsters, /raids, /search, deep-links)
  useEffect(() => {
    setTab(initialTab)
    setSubtype('ALL')
    setPage(1)
    setSortCol('')
    if (!initialQuery) setQuery('')
    if (!GRADE_APPLICABLE_TABS.has(initialTab)) setGrade('ALL')
  }, [initialTab, initialQuery])

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery)
  }, [initialQuery])

  useEffect(() => {
    if (initialEntity) {
      setDetailStack([initialEntity])
    } else {
      setDetailStack([])
    }
  }, [initialEntity?.kind, initialEntity?.id])

  // Carrega contagens reais da SQLite central uma única vez
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/v1/interlude/encyclopedia/counts', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: EncyclopediaCountsResponse | null) => {
        if (!ctrl.signal.aborted && data?.ok) setCounts(data)
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [])

  const isGradeApplicable = GRADE_APPLICABLE_TABS.has(tab)

  // Consulta imediata da listagem unificada (exceto aba 'sets', servida localmente por allArmorSets)
  useEffect(() => {
    if (tab === 'sets') {
      setLoading(false)
      setApiError(null)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    setApiError(null)
    const params = new URLSearchParams()
    params.set('tab', tab)
    if (isGradeApplicable && grade !== 'ALL') params.set('grade', grade)
    if (subtype !== 'ALL') params.set('subtype', subtype)
    if (showHero && (tab === 'weapons' || tab === 'armors' || tab === 'jewels')) params.set('hero', '1')
    if (showInterlude && (tab === 'weapons' || tab === 'armors' || tab === 'jewels')) params.set('interlude', '1')
    if (query.trim()) params.set('q', query.trim())
    if (sortCol) {
      params.set('sort', sortCol)
      params.set('dir', sortDir)
    }
    params.set('limit', String(pageSize))
    params.set('offset', String((page - 1) * pageSize))

    const timer = window.setTimeout(() => {
      fetch(`/api/v1/interlude/encyclopedia/list?${params.toString()}`, { signal: ctrl.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error(`Falha ao consultar a Enciclopédia C6 (${r.status}).`)
          return (await r.json()) as EncyclopediaListResponse
        })
        .then((payload) => {
          if (!ctrl.signal.aborted) {
            setListData(payload)
            setLoading(false)
          }
        })
        .catch((err: unknown) => {
          if (!ctrl.signal.aborted) {
            setApiError(err instanceof Error ? err.message : 'API indisponível.')
            setLoading(false)
          }
        })
    }, query.trim() ? 140 : 0)

    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [tab, grade, subtype, showHero, showInterlude, query, sortCol, sortDir, page, pageSize, isGradeApplicable, retryNonce])

  // Sincroniza parâmetros da interface com a URL quando em /encyclopedia (KAOS Search & Filter Standard)
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!window.location.pathname.startsWith('/encyclopedia')) return
    const nextParams = new URLSearchParams()
    if (tab !== 'weapons') nextParams.set('tab', tab)
    if (isGradeApplicable && grade !== 'ALL') nextParams.set('grade', grade)
    if (subtype !== 'ALL') nextParams.set('subtype', subtype)
    if (showHero && (tab === 'weapons' || tab === 'armors' || tab === 'jewels')) nextParams.set('hero', '1')
    if (showInterlude && (tab === 'weapons' || tab === 'armors' || tab === 'jewels')) nextParams.set('interlude', '1')
    if (query.trim()) nextParams.set('q', query.trim())
    if (page > 1) nextParams.set('page', String(page))
    const qs = nextParams.toString()
    const targetUrl = qs ? `/encyclopedia?${qs}` : '/encyclopedia'
    if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
      window.history.replaceState(window.history.state, '', targetUrl)
    }
  }, [tab, grade, subtype, showHero, showInterlude, query, page, isGradeApplicable])

  // Sets filtrados localmente (51 conjuntos C6)
  const filteredSets = useMemo(() => {
    if (tab !== 'sets') return []
    const q = query.trim().toLowerCase()
    return allArmorSets.filter((s) => {
      if (grade !== 'ALL' && s.grade !== grade) return false
      if (subtype !== 'ALL' && s.armorType.toUpperCase() !== subtype) return false
      if (q) {
        const hay = `${s.nameEn} ${s.grade} ${s.armorType} ${s.setBonuses.join(' ')} ${s.pieces.map((p) => p.name).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [tab, grade, subtype, query])

  // KAOS Search & Filter Standard: ao trocar de categoria, limpa pesquisa anterior,
  // preserva Grade quando aplicável, reinicia paginação e sincroniza API/UI.
  // Seção 09: /sets é a implementação única para Armor Sets.
  const handleSelectTab = (nextTab: EncyclopediaTabId) => {
    if (nextTab === 'sets') {
      onNavigate('/sets')
      return
    }
    setTab(nextTab)
    setQuery('')
    setSubtype('ALL')
    setJewelClass('ALL')
    setPage(1)
    setSortCol('')
    setSortDir('desc')
    setApiError(null)
    if (!GRADE_APPLICABLE_TABS.has(nextTab)) {
      setGrade('ALL')
    }
  }

  const handleResetFilters = () => {
    setQuery('')
    setSubtype('ALL')
    setJewelClass('ALL')
    setGrade('ALL')
    setShowHero(false)
    setShowInterlude(false)
    setPage(1)
    setApiError(null)
  }

  const handleSort = (col: string) => {
    setPage(1)
    if (sortCol === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortCol(col)
      setSortDir(col === 'name' || col === 'npc' ? 'asc' : 'desc')
    }
  }

  const sortIndicator = (col: string) => {
    if (sortCol !== col) return ' ↕'
    return sortDir === 'asc' ? ' ▲' : ' ▼'
  }

  const openEntity = (ref: EntityRef) => {
    setDetailStack([ref])
  }

  const logBossKill = (npcId: number, bossName: string) => {
    const entry: ManualKillLogEntry = {
      npcId,
      bossName,
      killedAtIso: new Date().toISOString(),
      note: 'Observação manual local (janela retail estimada conforme servidor).',
    }
    const next = { ...manualLog, [npcId]: entry }
    setManualLog(next)
    try {
      window.localStorage.setItem(MANUAL_RAID_LOG_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    pushToast(`Abate manual de "${bossName}" registrado (observação local).`, { tone: 'info' })
  }

  const activeTotal = tab === 'sets' ? filteredSets.length : (listData?.total ?? counts?.tabs[tab] ?? 0)
  const totalPages = Math.max(1, Math.ceil(activeTotal / pageSize))
  const safePage = Math.min(page, totalPages)
  const subtypeOptions = ENCYCLOPEDIA_SUBTYPE_FILTERS[tab] ?? null

  useEffect(() => {
    if (page > totalPages) setPage(1)
  }, [page, totalPages])

  const activeNavMeta = useMemo(() => {
    if (tab === 'trades') return {
      row: ENCYCLOPEDIA_NAV_ROWS[1],
      sel: { id: tab, label: { pt: 'Trocas', en: 'Trades', ru: 'Обмен', es: 'Intercambios' } },
    }
    for (const row of ENCYCLOPEDIA_NAV_ROWS) {
      const sel = row.selectors.find((s) => s.id === tab)
      if (sel) return { row, sel }
    }
    return { row: ENCYCLOPEDIA_NAV_ROWS[0], sel: ENCYCLOPEDIA_NAV_ROWS[0].selectors[0] }
  }, [tab])

  const activeGradeCounts = isGradeApplicable ? counts?.gradesByTab?.[tab] : undefined
  const totalEncyclopediaEntities = useMemo(() => {
    if (!counts) return 15729
    return (
      counts.tabs.weapons +
      counts.tabs.armors +
      counts.tabs.jewels +
      counts.tabs.materials +
      (counts.tabs.recipes ?? 0) +
      counts.tabs.others +
      counts.tabs.monsters +
      counts.tabs['raid-bosses'] +
      counts.tabs['grand-bosses'] +
      counts.tabs['npcs-all']
    )
  }, [counts])

  const renderSortTh = (col: string, label: string, alignRight = false) => (
    <th scope="col" className={alignRight ? 'is-num' : ''}>
      <button
        type="button"
        className={`kaos-enc-sort-btn ${sortCol === col ? 'is-sorted' : ''}`}
        onClick={() => handleSort(col)}
      >
        <span>{label}</span>
        <span className="kaos-enc-sort-arrow" aria-hidden="true">{sortIndicator(col)}</span>
      </button>
    </th>
  )

  /**
   * KAOS Acquisition Standard (Sections 02 & 13):
   * Displays EXCLUSIVELY verified equipment acquisition methods (Drop, Spoil, Quest, Shop, Trade).
   * Recipes are NEVER duplicated here — they live exclusively on the LEFT inside KaosItemCell.
   */
  const renderVerifiedAcquisition = (row: EncyclopediaItemRow) => {
    const hasDrop = row.drop_count > 0
    const hasSpoil = row.spoil_count > 0
    const hasShop = (row.shopCount ?? 0) > 0
    const hasQuest = (row.questCount ?? 0) > 0
    const hasTrade = (row.tradeCount ?? 0) > 0
    const hasAny = hasDrop || hasSpoil || hasShop || hasQuest || hasTrade
    if (!hasAny) {
      if (row.classification?.isHero) {
        return <span className="mini-tag gold" title="Exclusivo de Hero (Olimpíadas C6)">Olimpíadas</span>
      }
      if ((row.recipes?.length ?? 0) > 0) {
        return <span className="mini-tag" title="Obtido via Craft (veja o ícone do Recipe à esquerda)">Craft</span>
      }
      return <span className="kaos-enc-muted">—</span>
    }

    return (
      <div className="kaos-enc-obtain-chips">
        {hasDrop && (
          <button
            type="button"
            className="mini-tag drop is-clickable"
            title={`Drop do equipamento em ${row.drop_count} criatura(s)`}
            onClick={(e) => {
              e.stopPropagation()
              openEntity({ kind: 'item', id: row.id, label: row.name })
            }}
          >
            Drop ({row.drop_count})
          </button>
        )}
        {hasSpoil && (
          <button
            type="button"
            className="mini-tag spoil is-clickable"
            title={`Spoil em ${row.spoil_count} criatura(s)`}
            onClick={(e) => {
              e.stopPropagation()
              openEntity({ kind: 'item', id: row.id, label: row.name })
            }}
          >
            Spoil ({row.spoil_count})
          </button>
        )}
        {hasTrade && (
          <button
            type="button"
            className="mini-tag is-clickable"
            title={`Disponível em ${row.tradeCount} troca(s) / Multisell`}
            onClick={(e) => {
              e.stopPropagation()
              openEntity({ kind: 'item', id: row.id, label: row.name })
            }}
          >
            Trocas ({row.tradeCount})
          </button>
        )}
        {hasShop && (
          <button
            type="button"
            className="mini-tag gold is-clickable"
            title="Disponível em comércio NPC (Buylist C6)"
            onClick={(e) => {
              e.stopPropagation()
              openEntity({ kind: 'item', id: row.id, label: row.name })
            }}
          >
            Comércio
          </button>
        )}
        {hasQuest && (
          <button
            type="button"
            className="mini-tag quest is-clickable"
            title="Recompensa ou item de Quest Interlude C6"
            onClick={(e) => {
              e.stopPropagation()
              openEntity({ kind: 'item', id: row.id, label: row.name })
            }}
          >
            Quest
          </button>
        )}
      </div>
    )
  }

  const renderWeaponsTable = (rows: EncyclopediaItemRow[]) => (
    <table className="kaos-enc-table kaos-item-table">
      <thead>
        <tr>
          {renderSortTh('name', copy.colWeapon)}
          {renderSortTh('grade', copy.colGrade)}
          {renderSortTh('p_atk', 'P.Atk', true)}
          {renderSortTh('m_atk', 'M.Atk', true)}
          {renderSortTh('crystal_count', copy.colCrystallization, true)}
          <th scope="col">{copy.colShots}</th>
          <th scope="col">{copy.colSa}</th>
          <th scope="col">{copy.colRecipesObtain}</th>
          <th scope="col">{copy.colTools}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const subtitle = formatEquipmentSubtitle(
            {
              weaponType: row.weapon_type,
              isHero: row.classification?.isHero,
              isShadow: row.classification?.isShadow,
              isInterludeExclusive: row.classification?.isInterludeExclusive,
              isAlternative: row.classification?.isAlternative,
            },
            locale,
          )
          const workshopHref = row.workshopRecipeId
            ? `/workshop?recipe=${encodeURIComponent(String(row.workshopRecipeId))}`
            : `/workshop?item=${encodeURIComponent(String(row.id))}`
          const smartFarmHref = `/farm?item=${encodeURIComponent(row.name)}`
          return (
            <tr key={row.id} onClick={() => openEntity({ kind: 'item', id: row.id, label: row.name })}>
              <td>
                <KaosItemCell
                  itemId={row.id}
                  name={row.name}
                  iconKey={row.icon_name || undefined}
                  subtitle={subtitle}
                  showRecipes={true}
                  recipes={row.recipes}
                  onOpenItem={() => openEntity({ kind: 'item', id: row.id, label: row.name })}
                  onOpenRecipe={openRecipe}
                />
              </td>
              <td><GradeBadge grade={row.grade} /></td>
              <td className="is-num"><strong>{row.p_atk ?? 0}</strong></td>
              <td className="is-num">{row.m_atk ?? 0}</td>
              <td className="is-num">
                <CrystallizationCell itemId={row.id} crystalCount={row.crystal_count} grade={row.grade} locale={locale} />
              </td>
              <td>
                {row.shots && (row.shots.soulshots > 0 || row.shots.spiritshots > 0) ? (
                  <ShotConsumptionCell
                    grade={row.grade}
                    soulshots={row.shots.soulshots}
                    spiritshots={row.shots.spiritshots}
                    iconSize={24}
                  />
                ) : (
                  <span className="kaos-enc-subtext">{row.shotsHint || '—'}</span>
                )}
              </td>
              <td>
                {row.specialAbilities && row.specialAbilities.length > 0 ? (
                  <div className="kaos-enc-sa-pills">
                    {row.specialAbilities.map((sa) => {
                      const colorKey = (String(sa.color || 'blue').toLowerCase() as 'red' | 'green' | 'blue')
                      const sc = SOUL_CRYSTAL_COLOR_ICON[colorKey] ?? SOUL_CRYSTAL_COLOR_ICON.blue
                      return (
                        <button
                          key={`${row.id}-${colorKey}-${sa.name}`}
                          type="button"
                          className={`kaos-enc-sa-pill is-${colorKey} is-interactive`}
                          title={`${sa.name} · ${sa.crystalName || sc.label}${sa.stage ? ` (Stage ${sa.stage})` : ''}${sa.effectPt ? ` — ${sa.effectPt}` : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            setSaInspect({ weapon: row, sa })
                          }}
                        >
                          <ItemIcon
                            entityKind="item"
                            canonicalId={sa.crystalItemId || sc.itemId}
                            iconKey={sc.icon}
                            name={sc.label}
                            size={16}
                            decorative
                          />
                          <span>{sa.name}</span>
                        </button>
                      )
                    })}
                  </div>
                ) : row.heroSkills && row.heroSkills.length > 0 ? (
                  <div className="kaos-enc-sa-pills">
                    {row.heroSkills.map((hs) => (
                      <span key={`${row.id}-hs-${hs.skillId}`} className="mini-tag gold" title={`Hero Skill #${hs.skillId} (Lv.${hs.level})`}>
                        {hs.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="kaos-enc-muted">—</span>
                )}
              </td>
              <td>{renderVerifiedAcquisition(row)}</td>
              <td>
                <ContextualToolsCell
                  canWorkshop={Boolean(row.canWorkshop)}
                  canSmartFarm={Boolean(row.canSmartFarm)}
                  workshopHref={workshopHref}
                  smartFarmHref={smartFarmHref}
                  workshopLabel={copy.workshopLabel}
                  smartFarmLabel={copy.smartFarmLabel}
                  onOpenMap={() =>
                    setDropLocTarget({
                      itemId: row.id,
                      itemName: row.name,
                      iconName: row.icon_name,
                      grade: row.grade,
                    })
                  }
                  onOpen3d={() => setInspect3d({ id: row.id, name: row.name })}
                  onNavigate={onNavigate}
                />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )

  const renderArmorsTable = (rows: EncyclopediaItemRow[]) => (
    <table className="kaos-enc-table kaos-item-table">
      <thead>
        <tr>
          {renderSortTh('name', copy.colArmor)}
          <th scope="col" className="is-num kaos-col-unseal">{copy.unsealLabel || 'Custo de Unseal'}</th>
          {renderSortTh('grade', copy.colGrade)}
          {renderSortTh('armor_type', copy.colType)}
          {renderSortTh('bodypart', copy.colSlot)}
          {renderSortTh('p_def', 'P.Def / S.Def', true)}
          {renderSortTh('crystal_count', copy.colCrystallization, true)}
          <th scope="col">{copy.colRecipesObtain}</th>
          <th scope="col">{copy.colTools}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const subtitle = formatEquipmentSubtitle(
            {
              armorType: row.armor_type,
              bodypart: row.bodypart,
              isHero: row.classification?.isHero,
              isShadow: row.classification?.isShadow,
              isInterludeExclusive: row.classification?.isInterludeExclusive,
              isSealed: row.isSealed,
              hasUnsealedCounterpart: Boolean(row.unsealedCounterpart),
              isAlternative: row.classification?.isAlternative,
            },
            locale,
          )
          const workshopHref = row.workshopRecipeId
            ? `/workshop?recipe=${encodeURIComponent(String(row.workshopRecipeId))}`
            : `/workshop?item=${encodeURIComponent(String(row.id))}`
          const smartFarmHref = `/farm?item=${encodeURIComponent(row.name)}`
          return (
            <tr key={row.id} onClick={() => openEntity({ kind: 'item', id: row.id, label: row.name })}>
              <td>
                <KaosItemCell
                  itemId={row.id}
                  name={row.name}
                  iconKey={row.icon_name || undefined}
                  subtitle={subtitle}
                  showRecipes={true}
                  recipes={row.recipes}
                  onOpenItem={() => openEntity({ kind: 'item', id: row.id, label: row.name })}
                  onOpenRecipe={openRecipe}
                />
              </td>
              <td className="is-num kaos-col-unseal">
                <CurrencyValue
                  amount={row.unsealCostAa && row.unsealCostAa > 0 ? row.unsealCostAa : null}
                  currency="ancient-adena"
                  locale={locale}
                  iconSize={18}
                />
              </td>
              <td><GradeBadge grade={row.grade} /></td>
              <td>
                <span className="kaos-enc-tag">
                  {row.bodypart === 'lhand'
                    ? formatSlotLabel('LHAND', locale)
                    : (formatArmorTypeLabel(row.armor_type, locale) || formatSlotLabel(row.bodypart, locale) || '—')}
                </span>
              </td>
              <td><span className="kaos-enc-subtext">{formatSlotLabel(row.bodypart, locale) || '—'}</span></td>
              <td className="is-num">
                <strong>{Number(row.s_def) > 0 ? `${row.s_def} S.Def` : (row.p_def ?? 0)}</strong>
              </td>
              <td className="is-num is-sem-cryst">
                <CrystallizationCell itemId={row.id} crystalCount={row.crystal_count} grade={row.grade} locale={locale} />
              </td>
              <td>{renderVerifiedAcquisition(row)}</td>
              <td>
                <ContextualToolsCell
                  canWorkshop={Boolean(row.canWorkshop)}
                  canSmartFarm={Boolean(row.canSmartFarm)}
                  workshopHref={workshopHref}
                  smartFarmHref={smartFarmHref}
                  workshopLabel={copy.workshopLabel}
                  smartFarmLabel={copy.smartFarmLabel}
                  onOpenMap={() =>
                    setDropLocTarget({
                      itemId: row.id,
                      itemName: row.name,
                      iconName: row.icon_name,
                      grade: row.grade,
                    })
                  }
                  onOpen3d={() => setInspect3d({ id: row.id, name: row.name })}
                  onNavigate={onNavigate}
                />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )

  const renderJewelsTable = (rows: EncyclopediaItemRow[]) => {
    const filteredRows =
      jewelClass === 'ALL'
        ? rows
        : rows.filter((r) => {
            const isEpic = Boolean(r.classification?.isBossJewel || BOSS_JEWEL_IDS.has(r.id))
            return jewelClass === 'EPIC' ? isEpic : !isEpic
          })
    return (
    <table className="kaos-enc-table kaos-item-table">
      <thead>
        <tr>
          {renderSortTh('name', copy.colJewel)}
          <th scope="col" className="is-num kaos-col-unseal">{copy.unsealLabel || 'Custo de Unseal'}</th>
          {renderSortTh('grade', copy.colGrade)}
          {renderSortTh('bodypart', copy.colSlot)}
          {renderSortTh('m_def', 'M.Def', true)}
          {renderSortTh('crystal_count', copy.colCrystallization, true)}
          <th scope="col">{copy.colRecipesObtain}</th>
          <th scope="col">{copy.colTools}</th>
        </tr>
      </thead>
      <tbody>
        {filteredRows.map((row) => {
          const isEpic = Boolean(row.classification?.isBossJewel || BOSS_JEWEL_IDS.has(row.id))
          const subtitle = formatEquipmentSubtitle(
            {
              bodypart: row.bodypart,
              isBossJewel: isEpic,
              isShadow: row.classification?.isShadow,
              isInterludeExclusive: row.classification?.isInterludeExclusive,
              isSealed: row.isSealed,
              hasUnsealedCounterpart: Boolean(row.unsealedCounterpart),
              isAlternative: row.classification?.isAlternative,
            },
            locale,
          )
          const workshopHref = row.workshopRecipeId
            ? `/workshop?recipe=${encodeURIComponent(String(row.workshopRecipeId))}`
            : `/workshop?item=${encodeURIComponent(String(row.id))}`
          const smartFarmHref = `/farm?item=${encodeURIComponent(row.name)}`
          return (
            <tr key={row.id} onClick={() => openEntity({ kind: 'item', id: row.id, label: row.name })}>
              <td>
                <KaosItemCell
                  itemId={row.id}
                  name={row.name}
                  iconKey={row.icon_name || undefined}
                  subtitle={subtitle}
                  showRecipes={true}
                  recipes={row.recipes}
                  onOpenItem={() => openEntity({ kind: 'item', id: row.id, label: row.name })}
                  onOpenRecipe={openRecipe}
                />
              </td>
              <td className="is-num kaos-col-unseal">
                <CurrencyValue
                  amount={row.unsealCostAa && row.unsealCostAa > 0 ? row.unsealCostAa : null}
                  currency="ancient-adena"
                  locale={locale}
                  iconSize={18}
                />
              </td>
              <td><GradeBadge grade={row.grade} /></td>
              <td><span className="kaos-enc-subtext">{formatSlotLabel(row.bodypart, locale) || '—'}</span></td>
              <td className="is-num"><strong>{row.m_def ?? 0}</strong></td>
              <td className="is-num is-sem-cryst">
                <CrystallizationCell itemId={row.id} crystalCount={row.crystal_count} grade={row.grade} locale={locale} />
              </td>
              <td>{renderVerifiedAcquisition(row)}</td>
              <td>
                <ContextualToolsCell
                  canWorkshop={Boolean(row.canWorkshop)}
                  canSmartFarm={Boolean(row.canSmartFarm)}
                  workshopHref={workshopHref}
                  smartFarmHref={smartFarmHref}
                  workshopLabel={copy.workshopLabel}
                  smartFarmLabel={copy.smartFarmLabel}
                  onOpenMap={() =>
                    setDropLocTarget({
                      itemId: row.id,
                      itemName: row.name,
                      iconName: row.icon_name,
                      grade: row.grade,
                    })
                  }
                  onOpen3d={() => setInspect3d({ id: row.id, name: row.name })}
                  onNavigate={onNavigate}
                />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
    )
  }

  const renderRecipesTable = (rows: EncyclopediaRecipeRow[]) => (
    <table className="kaos-enc-table kaos-item-table">
      <thead>
        <tr>
          {renderSortTh('name', copy.colRecipe)}
          {renderSortTh('grade', copy.colGrade)}
          {renderSortTh('product', copy.colProducedItem)}
          {renderSortTh('success_rate', copy.colCraftRate, true)}
          {renderSortTh('craft_level', 'Craft Lv.', true)}
          <th scope="col">{copy.colMaterials}</th>
          <th scope="col">{copy.colRecipeObtain}</th>
          <th scope="col">{copy.colTools}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.recipeItemId} onClick={() => openRecipe(r.recipeItemId)}>
            <td>
              <div className="kaos-item-cell" data-item-id={r.recipeItemId}>
                <button
                  type="button"
                  className="kaos-item-cell-trigger"
                  onClick={(e) => {
                    e.stopPropagation()
                    openRecipe(r.recipeItemId)
                  }}
                  title={r.recipeName}
                >
                  <RecipePercentIcon
                    recipeItemId={r.recipeItemId}
                    recipeName={r.recipeName}
                    iconFile={r.iconFile}
                    successRate={r.successRate}
                    size={30}
                  />
                  <span className="kaos-item-cell-text">
                    <strong className="kaos-item-cell-name">{r.recipeName}</strong>
                  </span>
                </button>
              </div>
            </td>
            <td><GradeBadge grade={r.productGrade} /></td>
            <td>
              <button
                type="button"
                className="kaos-enc-inline-item"
                onClick={(e) => {
                  e.stopPropagation()
                  openEntity({ kind: 'item', id: r.productItemId, label: r.productName })
                }}
              >
                <ItemIcon entityKind="item" canonicalId={r.productItemId} iconKey={r.productIconName || undefined} name={r.productName} size={22} decorative />
                <span>{r.productCount > 1 ? `${r.productCount}× ` : ''}{r.productName}</span>
              </button>
            </td>
            <td className="is-num">
              <span className={`kaos-acq-rate ${r.successRate === 100 ? 'is-100' : 'is-prob'}`}>{r.successRate}%</span>
            </td>
            <td className="is-num"><strong>Lv.{r.craftLevel}</strong></td>
            <td>
              <div className="kaos-enc-loot-preview">
                {r.ingredientsPreview.map((ing) => (
                  <button
                    key={`${r.recipeItemId}-${ing.itemId}`}
                    type="button"
                    className="kaos-enc-mini-icon-btn"
                    title={`${ing.name} ×${ing.count.toLocaleString(locale)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      openEntity({ kind: 'item', id: ing.itemId, label: ing.name })
                    }}
                  >
                    <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconName || undefined} name={ing.name} size={22} decorative />
                  </button>
                ))}
                {r.ingredientsCount > 4 && <span className="kaos-enc-muted">+{r.ingredientsCount - 4}</span>}
              </div>
            </td>
            <td>
              <div className="kaos-enc-obtain-chips">
                {r.spoilCount > 0 && (
                  <button
                    type="button"
                    className="mini-tag spoil is-clickable"
                    onClick={(e) => {
                      e.stopPropagation()
                      openRecipe(r.recipeItemId)
                    }}
                  >
                    Spoil ({r.spoilCount})
                  </button>
                )}
                {r.dropCount > 0 && (
                  <button
                    type="button"
                    className="mini-tag drop is-clickable"
                    onClick={(e) => {
                      e.stopPropagation()
                      openRecipe(r.recipeItemId)
                    }}
                  >
                    Drop ({r.dropCount})
                  </button>
                )}
                {(r.quests && r.quests.length > 0) ? (
                  r.quests.slice(0, 2).map((qRef) => (
                    <button
                      key={`rq-${r.recipeItemId}-${qRef.questId}`}
                      type="button"
                      className="mini-tag quest is-clickable"
                      title={`Quest #${qRef.questId}: ${qRef.questName}${qRef.npc ? ` (${qRef.npc})` : ''}${qRef.location ? ` · ${qRef.location}` : ''}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onNavigate(`/quests/${qRef.questId}`)
                      }}
                    >
                      Quest: {qRef.questName}
                    </button>
                  ))
                ) : r.questCount > 0 ? (
                  <span className="mini-tag quest">Quest</span>
                ) : null}
                {r.shopCount > 0 && (
                  <span className="mini-tag gold" title={r.shopNote || 'Comércio NPC (Buylist C6)'}>
                    Comércio
                  </span>
                )}
                {r.tradeCount > 0 && <span className="mini-tag">Trocas</span>}
                {r.spoilCount === 0 && r.dropCount === 0 && r.questCount === 0 && r.shopCount === 0 && r.tradeCount === 0 && (
                  r.acquisitionStatus === 'retail-unavailable' ? (
                    <span className="mini-tag is-unavailable" title={r.acquisitionReason || copy.retailUnavailable}>
                      {copy.retailUnavailable}
                    </span>
                  ) : (
                    <span className="mini-tag is-unidentified" title={r.acquisitionReason || copy.unidentifiedOrigin}>
                      {copy.unidentifiedOrigin}
                    </span>
                  )
                )}
              </div>
            </td>
            <td>
              <ContextualToolsCell
                canWorkshop={r.canWorkshop !== false}
                canSmartFarm={Boolean(r.canSmartFarm ?? (r.dropCount > 0 || r.spoilCount > 0))}
                workshopHref={`/workshop?recipe=${encodeURIComponent(String(r.recipeItemId))}`}
                smartFarmHref={`/farm?item=${encodeURIComponent(r.recipeName)}`}
                workshopLabel={copy.workshopLabel}
                smartFarmLabel={copy.smartFarmLabel}
                onOpenMap={() =>
                  setDropLocTarget({
                    itemId: r.recipeItemId,
                    itemName: r.recipeName,
                    iconName: null,
                    grade: r.productGrade ?? null,
                  })
                }
                onNavigate={onNavigate}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  const renderMaterialsOrOthersTable = (rows: EncyclopediaItemRow[]) => (
    <table className="kaos-enc-table kaos-item-table">
      <thead>
        <tr>
          {renderSortTh('name', tab === 'materials' ? copy.colMaterial : copy.colItem)}
          {renderSortTh('etc_item_type', copy.colType)}
          <th scope="col">{copy.colUsage}</th>
          <th scope="col">{copy.colRecipesObtain}</th>
          {renderSortTh('weight', copy.colWeight, true)}
          <th scope="col">{copy.colTools}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} onClick={() => openEntity({ kind: 'item', id: row.id, label: row.name })}>
            <td>
              <KaosItemCell
                itemId={row.id}
                name={row.name}
                iconKey={row.icon_name || undefined}
                showRecipes={true}
                reserveRecipeSlots={false}
                recipes={row.recipes}
                onOpenItem={() => openEntity({ kind: 'item', id: row.id, label: row.name })}
                onOpenRecipe={openRecipe}
              />
            </td>
            <td><span className="kaos-enc-tag">{row.etc_item_type || row.material || 'etcitem'}</span></td>
            <td>
              {(row.usedInRecipesCount ?? 0) > 0 ? (
                <span className="mini-tag gold">{row.usedInRecipesCount} recipe(s)</span>
              ) : (row.recipes?.length ?? 0) > 0 ? (
                <span className="mini-tag gold">Craft</span>
              ) : (
                <span className="kaos-enc-muted">—</span>
              )}
            </td>
            <td>{renderVerifiedAcquisition(row)}</td>
            <td className="is-num">{row.weight ?? 0}</td>
            <td>
              <ContextualToolsCell
                canWorkshop={Boolean(row.canWorkshop)}
                canSmartFarm={Boolean(row.canSmartFarm)}
                workshopHref={
                  row.workshopRecipeId
                    ? `/workshop?recipe=${encodeURIComponent(String(row.workshopRecipeId))}`
                    : `/workshop?item=${encodeURIComponent(String(row.id))}`
                }
                smartFarmHref={`/farm?item=${encodeURIComponent(row.name)}`}
                workshopLabel={copy.workshopLabel}
                smartFarmLabel={copy.smartFarmLabel}
                onOpenMap={() =>
                  setDropLocTarget({
                    itemId: row.id,
                    itemName: row.name,
                    iconName: row.icon_name,
                    grade: row.grade,
                  })
                }
                onNavigate={onNavigate}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  const renderTradesTable = (rows: EncyclopediaTradeRow[]) => (
    <table className="kaos-enc-table">
      <thead>
        <tr>
          {renderSortTh('name', 'Item Recebido')}
          {renderSortTh('grade', 'Grade')}
          {renderSortTh('cost', 'Itens Necessários / Custo')}
          {renderSortTh('npc', 'NPC Responsável')}
          <th scope="col">Localização</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((tr) => (
          <tr key={tr.id}>
            <td>
              <button
                type="button"
                className="kaos-enc-row-link"
                onClick={() => openEntity({ kind: 'item', id: tr.product.itemId, label: tr.product.name })}
              >
                <ItemIcon entityKind="item" canonicalId={tr.product.itemId} iconKey={tr.product.iconName || undefined} name={tr.product.name} size={28} decorative />
                <span>
                  <strong>{tr.product.name}</strong>
                  <small>{tr.product.count > 1 ? `Qtd: ${tr.product.count}×` : `#${tr.product.itemId}`}</small>
                </span>
              </button>
            </td>
            <td><GradeBadge grade={tr.product.grade} /></td>
            <td>
              <div className="kaos-enc-trade-ings">
                {tr.ingredients.map((ing) => (
                  <button
                    key={`${tr.id}-${ing.itemId}`}
                    type="button"
                    className="kaos-enc-inline-item"
                    onClick={() => openEntity({ kind: 'item', id: ing.itemId, label: ing.name })}
                  >
                    <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconName || undefined} name={ing.name} size={18} decorative />
                    <span>{ing.name}</span>
                    <strong>×{ing.count.toLocaleString('pt-BR')}</strong>
                  </button>
                ))}
              </div>
            </td>
            <td>
              {tr.npcs[0] ? (
                <button
                  type="button"
                  className="link-chip"
                  onClick={() => openEntity({ kind: 'npc', id: tr.npcs[0].id, label: tr.npcs[0].name })}
                >
                  {tr.npcs[0].name}
                </button>
              ) : (
                <span>{tr.multisellLabel}</span>
              )}
            </td>
            <td>
              <div className="kaos-enc-loc-cell">
                <span className="kaos-enc-subtext">{tr.location}</span>
                {tr.npcs[0]?.coords && (
                  <button
                    type="button"
                    className="kaos-enc-map-btn"
                    onClick={() =>
                      setMapPopup({
                        title: tr.npcs[0].name,
                        subtitle: `${tr.multisellLabel} · ${tr.location}`,
                        entitySlug: `npc-${tr.npcs[0].id}`,
                      })
                    }
                  >
                    {copy.openMap}
                  </button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  const renderMonstersTable = (rows: EncyclopediaNpcRow[]) => (
    <table className="kaos-enc-table">
      <thead>
        <tr>
          {renderSortTh('name', 'Monstro')}
          {renderSortTh('level', 'Nível', true)}
          {renderSortTh('hp', 'HP / MP', true)}
          {renderSortTh('p_atk', 'P.Atk / P.Def', true)}
          {renderSortTh('exp', 'EXP / SP', true)}
          <th scope="col">Localização</th>
          <th scope="col">Drop &amp; Spoil</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((m) => (
          <tr key={m.id} onClick={() => openEntity({ kind: 'npc', id: m.id, label: m.name })}>
            <td>
              <button
                type="button"
                className="kaos-enc-row-link"
                onClick={(e) => {
                  e.stopPropagation()
                  openEntity({ kind: 'npc', id: m.id, label: m.name })
                }}
              >
                <span className="kaos-enc-thumb">
                  {m.portrait_file ? (
                    <img src={resolvePortraitSrc(m.portrait_file) || undefined} alt="" loading="lazy" />
                  ) : (
                    <span>MOB</span>
                  )}
                </span>
                <span>
                  <strong>{m.name}</strong>
                  <small>#{m.id}{m.aggro && m.aggro > 0 ? ' · Agressivo' : ''}{m.hp_multiplier && m.hp_multiplier > 1 ? ` · ×${m.hp_multiplier}` : ''}</small>
                </span>
              </button>
            </td>
            <td className="is-num"><strong>Lv.{m.level}</strong></td>
            <td className="is-num">
              <span>{m.hp ? Math.round(m.hp).toLocaleString('pt-BR') : '—'}</span>
              <small className="kaos-enc-cell-sub">{m.mp ? `${Math.round(m.mp).toLocaleString('pt-BR')} MP` : ''}</small>
            </td>
            <td className="is-num">
              <span>{m.p_atk ? Math.round(m.p_atk) : '—'}</span>
              <small className="kaos-enc-cell-sub">{m.p_def ? `${Math.round(m.p_def)} Def` : ''}</small>
            </td>
            <td className="is-num">
              <div className="kaos-exp-sp-stack">
                {m.exp ? <ExperienceAmount amount={m.exp} size={18} locale={locale} /> : <span>—</span>}
                {m.sp ? <SkillPointsAmount amount={m.sp} size={18} locale={locale} /> : null}
              </div>
            </td>
            <td>
              {m.sampleCoords ? (
                <button
                  type="button"
                  className="kaos-enc-map-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMapPopup({
                      title: m.name,
                      subtitle: `Lv.${m.level} · ${m.spawn_count} ponto(s) de spawn`,
                      entitySlug: `npc-${m.id}`,
                    })
                  }}
                >
                  {copy.openMap} ({m.spawn_count})
                </button>
              ) : (
                <span className="kaos-enc-muted">—</span>
              )}
            </td>
            <td>
              <div className="kaos-enc-loot-preview">
                {(m.topDrops ?? []).slice(0, 3).map((d) => (
                  <button
                    key={`td-${m.id}-${d.item_id}`}
                    type="button"
                    className="kaos-enc-mini-icon-btn"
                    title={`Drop: ${d.item_name} (${d.chance_pct}%)`}
                    onClick={(e) => {
                      e.stopPropagation()
                      openEntity({ kind: 'item', id: d.item_id, label: d.item_name })
                    }}
                  >
                    <ItemIcon entityKind="item" canonicalId={d.item_id} iconKey={d.icon_name || undefined} name={d.item_name} size={22} decorative />
                  </button>
                ))}
                {m.drop_count > 0 && <span className="mini-tag drop">{m.drop_count}D</span>}
                {m.spoil_count > 0 && <span className="mini-tag spoil">{m.spoil_count}S</span>}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  const renderBossesTable = (rows: EncyclopediaNpcRow[]) => (
    <table className="kaos-enc-table kaos-enc-boss-table">
      <thead>
        <tr>
          {renderSortTh('name', tab === 'grand-bosses' ? 'Grand Boss' : 'Raid Boss')}
          {renderSortTh('level', 'Nível', true)}
          {renderSortTh('hp', 'HP / Atributos', true)}
          <th scope="col">Equipamentos Inteiros (Drops &amp; Grades)</th>
          <th scope="col">Soul Crystal &amp; Mecânicas</th>
          <th scope="col">Ações &amp; Mapa</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((b) => {
          const logged = manualLog[b.id]
          const visibleGear = (b.wholeEquipment ?? []).filter((g) => grade === 'ALL' || g.grade === grade)
          const bossBackdrop = resolveLocationBackdrop({
            name: b.bossMeta?.locationName ?? null,
            allowCoordFallback: false,
          })
          return (
            <tr
              key={b.id}
              className={bossBackdrop ? 'kaos-enc-loc-row' : undefined}
              data-location-id={bossBackdrop?.id ?? ''}
              onClick={() => openEntity({ kind: 'npc', id: b.id, label: b.name })}
            >
              <td>
                {bossBackdrop && <LocationBackdrop locationId={bossBackdrop.id} variant="table-row" />}
                <button
                  type="button"
                  className="kaos-enc-row-link"
                  onClick={(e) => {
                    e.stopPropagation()
                    openEntity({ kind: 'npc', id: b.id, label: b.name })
                  }}
                >
                  <span className={`kaos-enc-thumb ${b.npc_type === 'GrandBoss' ? 'is-grand' : 'is-raid'}`}>
                    {b.portrait_file ? (
                      <img src={resolvePortraitSrc(b.portrait_file) || undefined} alt="" loading="lazy" />
                    ) : (
                      <span>{b.npc_type === 'GrandBoss' ? 'GB' : 'RB'}</span>
                    )}
                  </span>
                  <span>
                    <strong>{b.name}</strong>
                    <small>
                      #{b.id}
                      {b.bossMeta?.locationName ? ` · ${b.bossMeta.locationName}` : b.title ? ` · ${b.title}` : ''}
                    </small>
                  </span>
                </button>
              </td>
              <td className="is-num"><strong>Lv.{b.level}</strong></td>
              <td className="is-num">
                <span>{b.hp ? Math.round(b.hp).toLocaleString('pt-BR') : '—'}</span>
                <small className="kaos-enc-cell-sub">
                  P.Atk {b.p_atk ? Math.round(b.p_atk) : '—'} · P.Def {b.p_def ? Math.round(b.p_def) : '—'}
                </small>
              </td>
              <td>
                {visibleGear.length > 0 ? (
                  <div className="kaos-enc-boss-gear-list">
                    {visibleGear.slice(0, 5).map((g, idx) => (
                      <button
                        key={`bg-${b.id}-${g.itemId}-${idx}`}
                        type="button"
                        className="kaos-enc-inline-item"
                        title={`${g.name} · ${g.minCount}–${g.maxCount}× · ${g.chancePct.toFixed(2)}%`}
                        onClick={(e) => {
                          e.stopPropagation()
                          openEntity({ kind: 'item', id: g.itemId, label: g.name })
                        }}
                      >
                        <ItemIcon entityKind="item" canonicalId={g.itemId} iconKey={g.iconName || undefined} name={g.name} size={20} decorative />
                        <GradeBadge grade={g.grade} />
                        <span>{g.name}</span>
                      </button>
                    ))}
                    {visibleGear.length > 5 && (
                      <span className="kaos-enc-more-chip">+{visibleGear.length - 5} equip.</span>
                    )}
                    {(b.materialsAndRecipesCount ?? 0) > 0 && (
                      <span className="mini-tag gold">+{b.materialsAndRecipesCount} mat/rec</span>
                    )}
                  </div>
                ) : (
                  <span className="kaos-enc-muted">
                    {(b.materialsAndRecipesCount ?? 0) + (b.otherDropsCount ?? 0)} drop(s) gerais
                  </span>
                )}
              </td>
              <td>
                <div className="kaos-enc-boss-notes">
                  {b.soulCrystal && <span className="mini-tag spoil">SC {b.soulCrystal.stages}</span>}
                  {b.bossMeta?.respawnRetail && <small>{b.bossMeta.respawnRetail}</small>}
                  {b.bossMeta?.minionsHint && <small>Minions: {b.bossMeta.minionsHint}</small>}
                  {logged && <span className="mini-tag gold">Abate registrado</span>}
                </div>
              </td>
              <td>
                <div className="kaos-enc-boss-actions">
                  {b.sampleCoords && (
                    <button
                      type="button"
                      className="kaos-enc-map-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setMapPopup({
                          title: b.name,
                          subtitle: `${b.npc_type === 'GrandBoss' ? 'Grand Boss' : 'Raid Boss'} · Lv.${b.level}`,
                          entitySlug: `npc-${b.id}`,
                        })
                      }}
                    >
                      {copy.openMap}
                    </button>
                  )}
                  <button
                    type="button"
                    className="kaos-enc-detail-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      openEntity({ kind: 'npc', id: b.id, label: b.name })
                    }}
                  >
                    {copy.details}
                  </button>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )

  const renderNpcsTable = (rows: EncyclopediaNpcRow[]) => (
    <table className="kaos-enc-table">
      <thead>
        <tr>
          {renderSortTh('name', 'NPC')}
          {renderSortTh('npc_type', 'Função')}
          <th scope="col">Localização</th>
          <th scope="col">Serviços &amp; Comércio</th>
          <th scope="col">Quests Relacionadas</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((n) => (
          <tr key={n.id} onClick={() => openEntity({ kind: 'npc', id: n.id, label: n.name })}>
            <td>
              <button
                type="button"
                className="kaos-enc-row-link"
                onClick={(e) => {
                  e.stopPropagation()
                  openEntity({ kind: 'npc', id: n.id, label: n.name })
                }}
              >
                <span className="kaos-enc-thumb is-npc">
                  {n.portrait_file ? (
                    <img src={resolvePortraitSrc(n.portrait_file) || undefined} alt="" loading="lazy" />
                  ) : (
                    <span>NPC</span>
                  )}
                </span>
                <span>
                  <strong>{n.name}</strong>
                  <small>#{n.id}{n.title ? ` · ${n.title}` : ''}</small>
                </span>
              </button>
            </td>
            <td><span className="kaos-enc-tag">{n.roleLabel}</span></td>
            <td>
              {n.sampleCoords ? (
                <button
                  type="button"
                  className="kaos-enc-map-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMapPopup({
                      title: n.name,
                      subtitle: `${n.roleLabel} · ${n.spawn_count} localização(ões)`,
                      entitySlug: `npc-${n.id}`,
                    })
                  }}
                >
                  {copy.openMap} ({n.spawn_count})
                </button>
              ) : (
                <span className="kaos-enc-muted">—</span>
              )}
            </td>
            <td>
              <div className="kaos-enc-obtain-chips">
                {n.shop_items_count > 0 && <span className="mini-tag gold">{n.shop_items_count} loja</span>}
                {(n.tradesCount ?? 0) > 0 && <span className="mini-tag spoil">{n.tradesCount} troca(s)</span>}
                {n.shop_items_count === 0 && (n.tradesCount ?? 0) === 0 && (
                  <span className="kaos-enc-subtext">{n.roleLabel}</span>
                )}
              </div>
            </td>
            <td>
              {(n.questsCount ?? 0) > 0 ? (
                <span className="mini-tag">{n.questsCount} quest(s)</span>
              ) : (
                <span className="kaos-enc-muted">—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <div className="kaos-enc-page is-scenic-hero" id="catalogo" data-standard="KAOS-Unified-Encyclopedia-Standard">
      <header
        className="kaos-scenic-hero is-encyclopedia-c6"
        aria-label={copy.title}
        data-testid="encyclopedia-scenic-hero"
      >
        <h1 className="sr-only">{copy.title}</h1>
        <div
          className="kaos-scenic-hero-bg is-encyclopedia-c6"
          style={{ backgroundImage: "url('/assets/hero-banners/hero-encyclopedia-c6-v2-4k.webp?v=kaosii2')" }}
          role="img"
          aria-label="Encyclopedia — Interlude C6 Panorama"
        />
        <div className="kaos-scenic-hero-fade is-encyclopedia-c6" aria-hidden="true" />
      </header>

      {/* KAOS Global Content Container — Enciclopédia C6 (Armas, Armaduras, Joias, Materiais, Recipes, Monstros, NPCs, Bosses) */}
      <KaosContentContainer data-testid="encyclopedia-global-container">
        <KaosContentSection>
          <div className="kaos-enc-scenic-controls">
            <div className="kaos-hero-dual-panels kaos-enc-hero-panels">
              {/* Painel Contextual de Navegação — 4 linhas compactas (padrão visual Armor Sets) */}
              <div className="kaos-sets-cat-panel kaos-enc-nav-panel" role="navigation" aria-label={copy.navPanelTitle}>
                <div className="kaos-sets-cat-head">{copy.navPanelTitle}</div>
                <div className="kaos-enc-nav-rows">
                  {ENCYCLOPEDIA_NAV_ROWS.map((row) => {
                    const rowHasActive = row.selectors.some((s) => s.id === tab)
                    return (
                      <div key={row.id} className={`kaos-enc-nav-row ${rowHasActive ? 'is-row-active' : ''}`}>
                        <span className={`kaos-sets-cat-icon is-${row.accent} is-enc-lg`}>
                          {row.portraitUrl ? (
                            <img
                              src={row.portraitUrl}
                              alt=""
                              aria-hidden="true"
                              width={48}
                              height={48}
                              className="kaos-enc-cat-portrait"
                              decoding="async"
                            />
                          ) : (
                            <ItemIcon
                              entityKind="item"
                              canonicalId={row.iconItemId ?? 6373}
                              iconKey={row.iconKey}
                              name={row.iconName}
                              size={48}
                              decorative
                            />
                          )}
                        </span>
                        <div className="kaos-enc-nav-body">
                          <div className="kaos-enc-nav-top">
                            <strong>{row.title[lang]}</strong>
                            <div className="kaos-enc-nav-selectors" role="group" aria-label={row.title[lang]}>
                              {row.selectors.map((sel) => {
                                const isActive = tab === sel.id
                                return (
                                  <button
                                    key={sel.id}
                                    type="button"
                                    className={`kaos-enc-sel-btn ${isActive ? 'is-active' : ''}`}
                                    aria-pressed={isActive}
                                    onClick={() => handleSelectTab(sel.id)}
                                  >
                                    {sel.label[lang]}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                          <small className="kaos-enc-nav-desc">{row.desc[lang]}</small>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Painel de Grades C6 — GradeFilterPanel unificado (2x3, ADR-031) */}
              <GradeFilterPanel
                title={copy.gradePanelTitle}
                items={ENCYCLOPEDIA_GRADE_ITEMS.filter((g): g is typeof g & { id: GradeKey } => g.id !== 'ALL').map((g) => ({
                  id: g.id,
                  label: g.label[lang],
                  count: typeof activeGradeCounts?.[g.id] === 'number' ? activeGradeCounts[g.id] : null,
                }))}
                activeGrade={isGradeApplicable ? grade : 'ALL'}
                onToggle={(nextG) => {
                  setGrade((prev) => (prev === nextG ? 'ALL' : nextG))
                  setPage(1)
                }}
                onClear={() => {
                  setGrade('ALL')
                  setPage(1)
                }}
                clearLabel={copy.clear}
                allOptionLabel={ENCYCLOPEDIA_GRADE_ITEMS.find((g) => g.id === 'ALL')?.label[lang] || 'Todas'}
                allOptionCount={typeof activeGradeCounts?.ALL === 'number' ? activeGradeCounts.ALL : null}
                disabled={!isGradeApplicable}
                disabledHint={copy.gradeNotApplicable}
                iconSize={40}
                className="kaos-sets-grade-panel kaos-enc-grade-panel"
                gridClassName="kaos-enc-grade-grid"
              />
            </div>

            <div className="kaos-hero-indicators kaos-enc-scenic-meta" aria-label="Resumo verificado da Enciclopédia Interlude C6">
              <span><strong>{totalEncyclopediaEntities.toLocaleString('pt-BR')}</strong> {copy.recordsLabel}</span>
              <span aria-hidden="true">·</span>
              <span><strong>{counts?.tabs['raid-bosses'] ?? 208}</strong> Raid Bosses</span>
              <span aria-hidden="true">·</span>
              <span><strong>{counts?.tabs['grand-bosses'] ?? 15}</strong> Grand Bosses</span>
              <span aria-hidden="true">·</span>
              <span><strong>{counts?.tabs.trades ?? 210}</strong> Trocas C6</span>
            </div>
          </div>
        </KaosContentSection>

        <KaosContentSection flush>
          <section className="kaos-enc-workspace kaos-catalog-panel" aria-label={`${activeNavMeta.row.title[lang]} — ${activeNavMeta.sel.label[lang]}`}>
        {subtypeOptions && (
          <KaosStickyFilterBar
            ariaLabel="Filtros visuais de categoria"
            testId="encyclopedia-sticky-filter-bar"
          >
            <div
              className={`kaos-subtype-strip is-enc-lg is-unified-row ${tab === 'weapons' ? 'is-weapons-12' : ''}`}
              role="group"
              aria-label="Filtros visuais por tipo de equipamento"
            >
              {subtypeOptions.map((opt) => {
                const active = subtype === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`kaos-subtype-btn ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    title={opt.tooltip[lang]}
                    onClick={() => {
                      setSubtype(opt.id)
                      if (opt.id === 'ALL' && query.trim()) {
                        setQuery('')
                      }
                      setPage(1)
                    }}
                  >
                    <span className="kaos-subtype-icon">
                      {opt.iconUrl ? (
                        <img src={opt.iconUrl} alt="" aria-hidden="true" width={40} height={40} decoding="async" />
                      ) : (
                        <ItemIcon
                          entityKind="item"
                          canonicalId={opt.iconItemId ?? 80}
                          iconKey={opt.iconKey}
                          name={opt.label[lang]}
                          size={40}
                          decorative
                        />
                      )}
                    </span>
                    <span className="kaos-subtype-label">{opt.label[lang]}</span>
                  </button>
                )
              })}

              {(tab === 'weapons' || tab === 'armors') && (
                <>
                  <button
                    type="button"
                    className={`kaos-subtype-btn is-special-hero ${showHero ? 'is-active' : ''}`}
                    aria-pressed={showHero}
                    title={copy.filterHeroTooltip}
                    data-testid="filter-special-hero"
                    onClick={() => {
                      setShowHero((v) => !v)
                      setPage(1)
                    }}
                  >
                    <span className="kaos-subtype-icon">
                      <ItemIcon
                        entityKind="item"
                        canonicalId={6611}
                        iconKey="weapon_the_sword_of_hero_i00.png"
                        name={copy.filterHero}
                        size={40}
                        decorative
                      />
                    </span>
                    <span className="kaos-subtype-label">{copy.filterHero}</span>
                  </button>
                  <button
                    type="button"
                    className={`kaos-subtype-btn is-special-interlude ${showInterlude ? 'is-active' : ''}`}
                    aria-pressed={showInterlude}
                    title={copy.filterInterludeTooltip}
                    data-testid="filter-special-interlude"
                    onClick={() => {
                      setShowInterlude((v) => !v)
                      setPage(1)
                    }}
                  >
                    <span className="kaos-subtype-icon">
                      <ItemIcon
                        entityKind="item"
                        canonicalId={8678}
                        iconKey="weapon_sirr_blade_i00.png"
                        name={copy.filterInterlude}
                        size={40}
                        decorative
                      />
                    </span>
                    <span className="kaos-subtype-label">{copy.filterInterlude}</span>
                  </button>
                </>
              )}

              {tab === 'jewels' && (
                <>
                  <button
                    type="button"
                    className={`kaos-subtype-btn is-epic-jewel ${jewelClass === 'EPIC' ? 'is-active' : ''}`}
                    aria-pressed={jewelClass === 'EPIC'}
                    data-testid="filter-jewel-epic"
                    onClick={() => {
                      setJewelClass((cur) => (cur === 'EPIC' ? 'ALL' : 'EPIC'))
                      setPage(1)
                    }}
                  >
                    <span className="kaos-subtype-icon">
                      <ItemIcon
                        entityKind="item"
                        canonicalId={6658}
                        iconKey="accessory_ring_of_baium_i00.png"
                        name="Joias Épicas"
                        size={40}
                        decorative
                      />
                    </span>
                    <span className="kaos-subtype-label">
                      {lang === 'en' ? 'Epic Jewels' : lang === 'ru' ? 'Эпик бижутерия' : lang === 'es' ? 'Joyas Épicas' : 'Joias Épicas'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`kaos-subtype-btn ${jewelClass === 'COMMON' ? 'is-active' : ''}`}
                    aria-pressed={jewelClass === 'COMMON'}
                    data-testid="filter-jewel-common"
                    onClick={() => {
                      setJewelClass((cur) => (cur === 'COMMON' ? 'ALL' : 'COMMON'))
                      setPage(1)
                    }}
                  >
                    <span className="kaos-subtype-icon">
                      <ItemIcon
                        entityKind="item"
                        canonicalId={895}
                        iconKey="accessary_ring_of_black_ore_i00.png"
                        name="Joias Comuns"
                        size={40}
                        decorative
                      />
                    </span>
                    <span className="kaos-subtype-label">
                      {lang === 'en' ? 'Common Jewels' : lang === 'ru' ? 'Обычная бижа' : lang === 'es' ? 'Joyas Comunes' : 'Joias Comuns'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </KaosStickyFilterBar>
        )}

        <FilterPaginationBar
          eyebrow={activeNavMeta.row.title[lang]}
          title={activeNavMeta.sel.label[lang]}
          count={activeTotal}
          searchValue={query}
          onSearchChange={(val) => {
            setQuery(val)
            setPage(1)
          }}
          searchPlaceholder={`${copy.searchPlaceholder.split('(')[0].trim()} (${activeNavMeta.sel.label[lang]})…`}
          clearLabel={copy.clear}
          locale={locale}
          searchInputId="kaos-enc-hero-search"
          rightExtra={
            <>
              {tab === 'weapons' && (
                <button type="button" className="pill" onClick={() => onNavigate('/augmentation')}>
                  Augmentation C6
                </button>
              )}
              {tab === 'monsters' && (
                <button type="button" className="pill" onClick={() => onNavigate('/mob-comparator')}>
                  Mob Comparator
                </button>
              )}
              {(tab === 'raid-bosses' || tab === 'grand-bosses') && (
                <button type="button" className="pill" onClick={() => onNavigate('/craft/soul-crystal')}>
                  Soul Crystal Planner
                </button>
              )}
              {tab === 'sets' && (
                <button type="button" className="pill" onClick={() => onNavigate('/sets')}>
                  Abrir Comparador Completo
                </button>
              )}
            </>
          }
          pagination={
            tab !== 'sets'
              ? {
                  page: safePage,
                  totalPages,
                  totalItems: activeTotal,
                  pageSize,
                  onPageChange: (p) => setPage(p),
                  onPageSizeChange: (sz) => {
                    setPageSize(sz)
                    setPage(1)
                  },
                  labels: { prev: copy.prev.replace('‹ ', ''), next: copy.next.replace(' ›', ''), items: copy.recordsLabel },
                }
              : undefined
          }
        />

        {/* Conteúdo principal imediato */}
        {tab === 'sets' ? (
          filteredSets.length === 0 ? (
            <p className="section-empty">{copy.empty}</p>
          ) : (
            <div className="kaos-sets-grid">
              {filteredSets.map((set) => (
                <ArmorSetCard
                  key={set.slug}
                  set={set}
                  copy={setsCopy}
                  onViewDetails={(s) => onNavigate(buildRoute('sets', s.slug))}
                  onPlanCraft={(s) => onNavigate(buildRoute('sets', s.slug))}
                  onCompare={(s) => onNavigate(buildRoute('sets', s.slug))}
                  onInspectPieceRecipe={(s, piece) => setRecipeModalState({ set: s, piece })}
                  onZoomSetImage={(s) => setZoomSet(s)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )
        ) : apiError ? (
          <div className="kaos-enc-state is-error" role="alert" data-state="error">
            <strong>{copy.errorTitle}</strong>
            <p>{apiError}</p>
            <button type="button" className="pill" onClick={() => setRetryNonce((n) => n + 1)}>
              {copy.retry}
            </button>
          </div>
        ) : !listData || listData.tab !== tab ? (
          <div className="kaos-enc-state" data-state="loading">{copy.loading}</div>
        ) : listData.items.length === 0 ? (
          <div className="kaos-enc-state is-empty" data-state="empty">
            <p className="section-empty">{query.trim() || grade !== 'ALL' || subtype !== 'ALL' ? copy.emptyWithFilters : copy.empty}</p>
            {(query.trim() || grade !== 'ALL' || subtype !== 'ALL') && (
              <button type="button" className="pill" onClick={handleResetFilters}>
                {copy.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <div className={`kaos-enc-table-wrap kaos-item-table-wrap ${loading ? 'is-updating' : ''}`}>
            {tab === 'weapons' && renderWeaponsTable(listData.items as EncyclopediaItemRow[])}
            {tab === 'armors' && renderArmorsTable(listData.items as EncyclopediaItemRow[])}
            {tab === 'jewels' && renderJewelsTable(listData.items as EncyclopediaItemRow[])}
            {tab === 'recipes' && renderRecipesTable(listData.items as EncyclopediaRecipeRow[])}
            {(tab === 'materials' || tab === 'others') && renderMaterialsOrOthersTable(listData.items as EncyclopediaItemRow[])}
            {tab === 'trades' && renderTradesTable(listData.items as EncyclopediaTradeRow[])}
            {tab === 'monsters' && renderMonstersTable(listData.items as EncyclopediaNpcRow[])}
            {(tab === 'raid-bosses' || tab === 'grand-bosses') && renderBossesTable(listData.items as EncyclopediaNpcRow[])}
            {(tab === 'npcs-all' || tab === 'npcs-trade' || tab === 'npcs-service') && renderNpcsTable(listData.items as EncyclopediaNpcRow[])}
          </div>
        )}

        {tab !== 'sets' && activeTotal > 0 && (
          <div className="kaos-ed-bottom-pager">
            <KaosPaginationBar
              page={safePage}
              totalPages={totalPages}
              totalItems={activeTotal}
              pageSize={pageSize}
              onPageChange={(p) => setPage(p)}
              onPageSizeChange={(sz) => {
                setPageSize(sz)
                setPage(1)
              }}
              labels={{ prev: copy.prev.replace('‹ ', ''), next: copy.next.replace(' ›', ''), items: copy.recordsLabel }}
            />
          </div>
        )}
          </section>
        </KaosContentSection>
      </KaosContentContainer>

      {/* Pop-up contextual de Special Ability (Soul Crystal, Stage, Gemstones, NPC e variante aprimorada) */}
      {saInspect && (() => {
        const scColor = (String(saInspect.sa.color || 'blue').toLowerCase() as 'red' | 'green' | 'blue')
        const scMeta = SOUL_CRYSTAL_COLOR_ICON[scColor] ?? SOUL_CRYSTAL_COLOR_ICON.blue
        return (
        <div
          className="kaos-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kaos-sa-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSaInspect(null)
          }}
        >
          <div className="kaos-sa-inspect-dialog">
            <div className="kaos-recipe-dialog-head">
              <div className="kaos-recipe-dialog-titlewrap">
                <ItemIcon
                  entityKind="item"
                  canonicalId={saInspect.sa.crystalItemId || scMeta.itemId}
                  iconKey={scMeta.icon}
                  name={saInspect.sa.crystalName || scMeta.label}
                  size={36}
                />
                <div>
                  <div className="kaos-setcard-meta">
                    <GradeBadge grade={saInspect.weapon.grade} compact />
                    <span className={`kaos-enc-sa-pill is-${scColor}`}>{saInspect.sa.name}</span>
                    {saInspect.sa.stage && <span className="kaos-recipe-meta-sub">Stage {saInspect.sa.stage}</span>}
                  </div>
                  <h2 id="kaos-sa-popup-title">
                    {saInspect.weapon.name} — {saInspect.sa.name}
                  </h2>
                </div>
              </div>
              <button type="button" className="kaos-footer-action" onClick={() => setSaInspect(null)}>
                Fechar
              </button>
            </div>
            <div className="kaos-sa-inspect-grid">
              <div>
                <strong>Efeito / Atributos</strong>
                <p>{saInspect.sa.effectPt || saInspect.sa.effectEn || 'Bônus especial Interlude C6'}</p>
              </div>
              <div>
                <strong>Soul Crystal necessário</strong>
                <p>
                  {saInspect.sa.crystalName || scMeta.label}
                  {saInspect.sa.stage ? ` (Stage ${saInspect.sa.stage})` : ''}
                </p>
              </div>
              <div>
                <strong>Gemstones &amp; Custos</strong>
                <p>
                  {saInspect.sa.gemstoneName && saInspect.sa.gemstoneCount
                    ? `${saInspect.sa.gemstoneCount.toLocaleString('pt-BR')}× ${saInspect.sa.gemstoneName}`
                    : 'Sem custo adicional de Gemstones registrado'}
                </p>
              </div>
              <div>
                <strong>NPC &amp; Método de aplicação</strong>
                <p>
                  {saInspect.sa.npcName || 'Blacksmith of Mammon / Town Blacksmith'}
                  {saInspect.sa.method ? ` · ${saInspect.sa.method}` : ''}
                </p>
              </div>
            </div>
            <div className="kaos-recipe-dialog-actions">
              {saInspect.sa.itemId > 0 && (
                <button
                  type="button"
                  className="kaos-set-btn is-primary"
                  onClick={() => {
                    const id = saInspect.sa.itemId
                    const lbl = `${saInspect.weapon.name} - ${saInspect.sa.name}`
                    setSaInspect(null)
                    openEntity({ kind: 'item', id, label: lbl })
                  }}
                >
                  Abrir ficha da variante aprimorada
                </button>
              )}
              <button
                type="button"
                className="kaos-set-btn"
                onClick={() => {
                  setSaInspect(null)
                  onNavigate('/special-abilities')
                }}
              >
                Ver catálogo Special Abilities
              </button>
              <button
                type="button"
                className="kaos-set-btn"
                onClick={() => {
                  setSaInspect(null)
                  onNavigate('/craft/soul-crystal')
                }}
              >
                Soul Crystal Planner
              </button>
            </div>
          </div>
        </div>
        )
      })()}

      {/* Modal bidirecional de entidade (Item ↔ Recipe ↔ Material ↔ Monstro/Boss ↔ NPC ↔ Mapa) */}
      {detailStack.length > 0 && (
        <EntityDetailModal
          stack={detailStack}
          onPush={(ref) => setDetailStack((prev) => [...prev, ref])}
          onPop={() => setDetailStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
          onJumpTo={(idx) => setDetailStack((prev) => prev.slice(0, Math.max(1, idx + 1)))}
          onClose={() => setDetailStack([])}
          onNavigate={onNavigate}
          onLogBossKill={logBossKill}
          bossLoggedAt={
            detailStack[detailStack.length - 1]?.kind === 'npc'
              ? manualLog[Number(detailStack[detailStack.length - 1].id)]?.killedAtIso ?? null
              : null
          }
        />
      )}

      {/* Mapa contextual em pop-up sem sair da Enciclopédia */}
      {dropLocTarget && (
        <ItemDropLocationsModal
          target={dropLocTarget}
          onClose={() => setDropLocTarget(null)}
        />
      )}

      {mapPopup && (
        <ContextualMapModal
          open={Boolean(mapPopup)}
          title={mapPopup.title}
          subtitle={mapPopup.subtitle}
          entitySlug={mapPopup.entitySlug}
          layers={['raid-bosses', 'monsters', 'npcs', 'cities']}
          fullMapHref="/map"
          onClose={() => setMapPopup(null)}
          onNavigate={(to) => {
            setMapPopup(null)
            onNavigate(to)
          }}
        />
      )}

      {/* Modais da aba Sets */}
      <PieceRecipeModal
        open={Boolean(recipeModalState)}
        set={recipeModalState?.set ?? null}
        piece={recipeModalState?.piece ?? null}
        onClose={() => setRecipeModalState(null)}
        onPlanSetCraft={(s) => {
          setRecipeModalState(null)
          onNavigate(buildRoute('sets', s.slug))
        }}
        onNavigate={onNavigate}
      />
      <SetImageZoomModal
        open={Boolean(zoomSet)}
        set={zoomSet}
        onClose={() => setZoomSet(null)}
      />

      {/* Modal 3D Canônico de Equipamentos (L2T-015 — itemId exato -> GLB local) */}
      {inspect3d && (
        <div
          className="kaos-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kaos-item-3d-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspect3d(null)
          }}
        >
          <div className="kaos-sa-inspect-dialog" style={{ maxWidth: 760, width: '94vw' }}>
            <div className="kaos-recipe-dialog-head">
              <div>
                <span className="eyebrow">L2T-015 · INSPEÇÃO 3D INTERLUDE C6 · ITEM #{inspect3d.id}</span>
                <h2 id="kaos-item-3d-title">{inspect3d.name}</h2>
              </div>
              <button type="button" className="kaos-footer-action" onClick={() => setInspect3d(null)}>
                Fechar
              </button>
            </div>
            <Suspense fallback={<div className="module-loading">Carregando visualizador 3D…</div>}>
              <L2ModelViewer3D mode="item" itemId={inspect3d.id} title={`${inspect3d.name} (#${inspect3d.id})`} height={420} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  )
}
