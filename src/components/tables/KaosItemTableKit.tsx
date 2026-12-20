import type { ReactNode } from 'react'
import { CurrencyValue } from '../visual/CurrencyValue'
import { GradeBadge, ItemIcon } from '../visual/KaosVisualKit'
import {
  formatAdenaEstimate,
  getCrystalInfoByGrade,
  getItemCrystallizationC6,
  getItemRecipesC6,
  getShotIconsByGrade,
  resolveRecipePercentIconUrl,
  type CrystalGrade,
  type ItemRecipeSummaryC6,
} from '../../lib/itemRelationshipsC6'
import { useRecipeModal } from './RecipeDetailModal'

/**
 * KAOS Unified Item Table Standard — Shared Components
 * - ItemRecipeIcons: [Recipe 100%] [Recipe 60%] (icons only, zero placeholders when absent)
 * - KaosItemCell: [Recipe 100%] [Recipe 60%] [Item Icon 32x32] Item Name
 * - CrystalAmount: [Original Crystal Icon 1458-1462] Quantity + tooltip
 * - CrystallizationCell: automatic C6 crystallization yield + optional Adena value
 * - KaosItemTable: unified responsive table wrapper matching Encyclopedia C6
 * - KaosPaginationBar: ‹ Anterior | 1 | 2 | 3 | … | Última | Próxima › + 25/50/100 selector
 */

export interface ItemRecipeIconsProps {
  itemId: number
  recipes?: ItemRecipeSummaryC6[]
  iconSize?: number
  onOpenRecipe?: (recipeItemId: number) => void
}

export function RecipePercentIcon({
  recipeItemId,
  recipeName,
  iconFile,
  successRate,
  size = 36,
}: {
  recipeItemId: number
  recipeName: string
  iconFile?: string | null
  successRate: number
  size?: number
}) {
  const embeddedUrl = resolveRecipePercentIconUrl(iconFile, successRate)
  if (embeddedUrl) {
    return (
      <img
        src={embeddedUrl}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="kaos-recipe-pct-img"
        decoding="async"
        loading="lazy"
      />
    )
  }
  return (
    <ItemIcon
      entityKind="recipe"
      canonicalId={recipeItemId}
      iconKey={iconFile || undefined}
      name={recipeName}
      size={size}
      decorative
    />
  )
}

export function ItemRecipeIcons({ itemId, recipes, iconSize = 36, onOpenRecipe }: ItemRecipeIconsProps) {
  const { openRecipe } = useRecipeModal()
  const resolved = recipes ?? getItemRecipesC6(itemId)
  if (!resolved || resolved.length === 0) return null

  return (
    <span className="kaos-item-recipe-icons" data-testid={`item-recipes-${itemId}`}>
      {resolved.map((rec) => (
        <button
          key={rec.recipeItemId}
          type="button"
          className="kaos-item-recipe-icon-btn"
          title={`${rec.recipeName} — ${rec.successRate}% (Craft Lv.${rec.craftLevel})`}
          aria-label={`${rec.recipeName} (${rec.successRate}%)`}
          data-recipe-id={rec.recipeItemId}
          data-recipe-rate={rec.successRate}
          onClick={(e) => {
            e.stopPropagation()
            if (onOpenRecipe) onOpenRecipe(rec.recipeItemId)
            else openRecipe(rec.recipeItemId)
          }}
        >
          <RecipePercentIcon
            recipeItemId={rec.recipeItemId}
            recipeName={rec.recipeName}
            iconFile={rec.iconFile}
            successRate={rec.successRate}
            size={iconSize}
          />
        </button>
      ))}
    </span>
  )
}

export interface KaosItemCellProps {
  itemId: number
  name: string
  iconKey?: string | null
  subtitle?: string | null
  entityKind?: 'item' | 'recipe'
  iconSize?: number
  recipeIconSize?: number
  showRecipes?: boolean
  reserveRecipeSlots?: boolean
  recipes?: ItemRecipeSummaryC6[]
  onOpenItem?: () => void
  onOpenRecipe?: (recipeItemId: number) => void
  trailing?: ReactNode
}

/**
 * Mandatory visual sequence (KAOS Recipe Icon Standard & KAOS Unified Item Standard):
 * [Recipe 100%] [Recipe 60%] [Item Icon 32x32] [Line 1: Name / Line 2: Human-Readable Classification]
 * Recipes appear EXCLUSIVELY on the LEFT before the equipment icon.
 */
export function KaosItemCell({
  itemId,
  name,
  iconKey,
  subtitle,
  entityKind = 'item',
  iconSize = 40,
  recipeIconSize = 36,
  showRecipes = true,
  reserveRecipeSlots = true,
  recipes,
  onOpenItem,
  onOpenRecipe,
  trailing,
}: KaosItemCellProps) {
  const showLeftSlot = showRecipes && entityKind !== 'recipe'
  const resolvedRecipes = showLeftSlot ? (recipes ?? getItemRecipesC6(itemId)) : []
  const hasRecipes = resolvedRecipes.length > 0

  return (
    <div className={`kaos-item-cell ${showLeftSlot && reserveRecipeSlots ? 'has-recipe-slot' : ''}`} data-item-id={itemId}>
      {showLeftSlot ? (
        <span
          className={`kaos-item-recipe-slot ${hasRecipes ? 'is-populated' : 'is-empty'}`}
          data-recipe-count={resolvedRecipes.length}
        >
          {hasRecipes ? (
            <ItemRecipeIcons
              itemId={itemId}
              recipes={resolvedRecipes}
              iconSize={recipeIconSize}
              onOpenRecipe={onOpenRecipe}
            />
          ) : null}
        </span>
      ) : null}
      {onOpenItem ? (
        <button
          type="button"
          className="kaos-item-cell-trigger"
          onClick={(e) => {
            e.stopPropagation()
            onOpenItem()
          }}
          title={name}
        >
          <ItemIcon entityKind={entityKind} canonicalId={itemId} iconKey={iconKey} name={name} size={iconSize} decorative />
          <span className="kaos-item-cell-text">
            <strong className="kaos-item-cell-name">{name}</strong>
            {subtitle ? <small className="kaos-item-cell-sub">{subtitle}</small> : null}
          </span>
        </button>
      ) : (
        <span className="kaos-item-cell-static">
          <ItemIcon entityKind={entityKind} canonicalId={itemId} iconKey={iconKey} name={name} size={iconSize} decorative />
          <span className="kaos-item-cell-text">
            <strong className="kaos-item-cell-name">{name}</strong>
            {subtitle ? <small className="kaos-item-cell-sub">{subtitle}</small> : null}
          </span>
        </span>
      )}
      {trailing}
    </div>
  )
}

export interface CrystalAmountProps {
  grade: CrystalGrade | string
  count: number
  unitPriceAdena?: number | null
  iconSize?: number
  showAdenaEstimate?: boolean
  labelPrefix?: string
  locale?: string
}

/**
 * Renders [Original Grade Crystal Icon 1458-1462] Quantity with rich tooltip.
 */
export function CrystalAmount({
  grade,
  count,
  unitPriceAdena,
  iconSize = 20,
  showAdenaEstimate = false,
  labelPrefix,
  locale = 'pt-BR',
}: CrystalAmountProps) {
  const info = getCrystalInfoByGrade(grade)
  if (!info || !count || count <= 0) return null
  const adenaText = formatAdenaEstimate(count, unitPriceAdena, locale)
  const tooltip = [
    labelPrefix ? `${labelPrefix}:` : null,
    `${count.toLocaleString(locale)}× ${info.name}`,
    adenaText ? `≈ ${adenaText}` : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={`kaos-crystal-amount grade-${info.grade.toLowerCase()}`} title={tooltip} data-crystal-grade={info.grade}>
      <ItemIcon
        entityKind="item"
        canonicalId={info.id}
        iconKey={info.icon}
        name={info.name}
        size={iconSize}
        decorative
      />
      <strong className="kaos-crystal-amount-qty">{count.toLocaleString(locale)}</strong>
      {showAdenaEstimate && unitPriceAdena && unitPriceAdena > 0 ? (
        <small className="kaos-crystal-amount-adena">
          ≈ <CurrencyValue amount={count * unitPriceAdena} locale={locale} iconSize={16} />
        </small>
      ) : null}
    </span>
  )
}

export interface CrystallizationCellProps {
  itemId?: number | null
  crystalCount?: number | null
  grade?: string | null
  unitPriceAdena?: number | null
  showAdenaEstimate?: boolean
  iconSize?: number
  locale?: string
}

/**
 * KAOS Crystallization Standard:
 * Automatically resolves crystallization yield from central C6 SQLite index.
 * Never invents values for non-crystallizable or No-Grade items.
 */
export function CrystallizationCell({
  itemId,
  crystalCount,
  grade,
  unitPriceAdena,
  showAdenaEstimate = false,
  iconSize = 20,
  locale = 'pt-BR',
}: CrystallizationCellProps) {
  const resolved = getItemCrystallizationC6(itemId, crystalCount, grade)
  if (!resolved) {
    return <span className="kaos-crystal-empty" aria-label="Não cristalizável">—</span>
  }
  return (
    <CrystalAmount
      grade={resolved.grade}
      count={resolved.count}
      unitPriceAdena={unitPriceAdena}
      iconSize={iconSize}
      showAdenaEstimate={showAdenaEstimate}
      labelPrefix="Cristalização C6"
      locale={locale}
    />
  )
}

export interface KaosItemTableProps {
  children: ReactNode
  className?: string
  tableClassName?: string
  ariaLabel?: string
}

export function KaosItemTable({ children, className = '', tableClassName = '', ariaLabel }: KaosItemTableProps) {
  return (
    <div className={`kaos-enc-table-wrap kaos-item-table-wrap ${className}`.trim()}>
      <table className={`kaos-enc-table kaos-item-table ${tableClassName}`.trim()} aria-label={ariaLabel}>
        {children}
      </table>
    </div>
  )
}

export interface KaosPaginationBarProps {
  page: number
  totalPages: number
  totalItems: number
  pageSize: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
  labels?: {
    prev?: string
    next?: string
    perPage?: string
    items?: string
  }
  ariaLabel?: string
  compact?: boolean
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis-l' | 'ellipsis-r'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: Array<number | 'ellipsis-l' | 'ellipsis-r'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis-l')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push('ellipsis-r')
  pages.push(total)
  return pages
}

/**
 * KAOS Pagination & Selector Standard:
 * ‹ Anterior | 1 | 2 | 3 | … | Última | Próxima › + 25 / 50 / 100
 */
export function KaosPaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions = [25, 50, 100],
  onPageChange,
  onPageSizeChange,
  labels,
  ariaLabel,
  compact = false,
}: KaosPaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages)
  const safePage = Math.min(Math.max(1, page), safeTotalPages)
  const tokens = buildPageNumbers(safePage, safeTotalPages)
  const prevLabel = labels?.prev ?? 'Anterior'
  const nextLabel = labels?.next ?? 'Próxima'

  return (
    <nav className={`kaos-pag-bar ${compact ? 'is-compact' : ''}`} aria-label={ariaLabel ?? (compact ? 'Paginação superior da tabela' : 'Paginação inferior da tabela')}>
      <div className="kaos-pag-pages">
        <button
          type="button"
          className="kaos-pag-btn is-nav"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label={prevLabel}
        >
          ‹ {prevLabel}
        </button>

        {tokens.map((tok) =>
          typeof tok === 'string' ? (
            <span key={tok} className="kaos-pag-ellipsis" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={tok}
              type="button"
              className={`kaos-pag-btn is-num ${tok === safePage ? 'is-active' : ''}`}
              aria-current={tok === safePage ? 'page' : undefined}
              onClick={() => onPageChange(tok)}
            >
              {tok}
            </button>
          ),
        )}

        <button
          type="button"
          className="kaos-pag-btn is-nav"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label={nextLabel}
        >
          {nextLabel} ›
        </button>
      </div>

      {onPageSizeChange ? (
        <div className="kaos-pag-size" role="group" aria-label={labels?.perPage ?? 'Registros por página'}>
          {pageSizeOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`kaos-pag-size-btn ${pageSize === opt ? 'is-active' : ''}`}
              aria-pressed={pageSize === opt}
              onClick={() => onPageSizeChange(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      ) : null}

      <span className="kaos-pag-counter" aria-live="polite">
        {totalItems.toLocaleString('pt-BR')} {labels?.items ?? 'itens'}
      </span>
    </nav>
  )
}

export interface ShotConsumptionCellProps {
  grade?: string | null
  soulshots?: number | null
  spiritshots?: number | null
  iconSize?: number
}

/**
 * Renders original Interlude C6 Soulshot & Blessed Spiritshot icons + verified consumption count.
 */
export function ShotConsumptionCell({
  grade,
  soulshots,
  spiritshots,
  iconSize = 18,
}: ShotConsumptionCellProps) {
  const ss = Number(soulshots ?? 0)
  const sps = Number(spiritshots ?? 0)
  if (ss <= 0 && sps <= 0) {
    return <span className="kaos-enc-muted">—</span>
  }
  const icons = getShotIconsByGrade(grade)
  return (
    <span className="kaos-shot-cell" data-shot-grade={icons.grade}>
      {ss > 0 && (
        <span className="kaos-shot-chip" title={`${icons.soulshot.name}: ×${ss}`}>
          <ItemIcon
            entityKind="item"
            canonicalId={icons.soulshot.id}
            iconKey={icons.soulshot.icon}
            name={icons.soulshot.name}
            size={iconSize}
            decorative
          />
          <strong>×{ss}</strong>
        </span>
      )}
      {sps > 0 && (
        <span className="kaos-shot-chip is-spirit" title={`${icons.spiritshot.name}: ×${sps}`}>
          <ItemIcon
            entityKind="item"
            canonicalId={icons.spiritshot.id}
            iconKey={icons.spiritshot.icon}
            name={icons.spiritshot.name}
            size={iconSize}
            decorative
          />
          <strong>×{sps}</strong>
        </span>
      )}
    </span>
  )
}

export interface UnsealCostBadgeProps {
  costAa?: number | null
  locale?: string
  label?: string
}

export function UnsealCostBadge({ costAa, locale = 'pt-BR', label = 'Unseal' }: UnsealCostBadgeProps) {
  const n = Number(costAa ?? 0)
  if (!Number.isFinite(n) || n <= 0) return null
  return (
    <span
      className="kaos-unseal-cost"
      title={`${label} (Blacksmith / Merchant of Mammon): ${n.toLocaleString(locale)} Ancient Adena`}
    >
      <ItemIcon
        entityKind="item"
        canonicalId={5575}
        iconKey="etc_ancient_adena_i00.png"
        name="Ancient Adena"
        size={15}
        decorative
      />
      <span>{n.toLocaleString(locale)} AA</span>
    </span>
  )
}

export interface ContextualToolsCellProps {
  canWorkshop?: boolean
  canSmartFarm?: boolean
  workshopHref?: string | null
  smartFarmHref?: string | null
  workshopLabel?: string
  smartFarmLabel?: string
  onOpenMap?: () => void
  mapLabel?: string
  onOpen3d?: () => void
  label3d?: string
  onNavigate?: (path: string) => void
}

/**
 * KAOS Contextual Tools Integration Standard (Section 14):
 * Displays Workshop and/or Smart Farm ONLY when real verified craft/farm relationships exist.
 * Hero weapons or non-craftable/non-farmable items render cleanly without fake buttons.
 */
export function ContextualToolsCell({
  canWorkshop = false,
  canSmartFarm = false,
  workshopHref,
  smartFarmHref,
  workshopLabel = 'Workshop',
  smartFarmLabel = 'Smart Farm',
  onOpenMap,
  mapLabel = 'Mapa',
  onOpen3d,
  label3d = 'Ver 3D',
  onNavigate,
}: ContextualToolsCellProps) {
  const showWorkshop = Boolean(canWorkshop && workshopHref)
  const showSmartFarm = Boolean(canSmartFarm && smartFarmHref)
  const showMap = Boolean(onOpenMap)
  const show3d = Boolean(onOpen3d)

  if (!showWorkshop && !showSmartFarm && !showMap && !show3d) {
    return <span className="kaos-tools-none" aria-hidden="true">—</span>
  }

  const go = (href: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (onNavigate) {
      e.preventDefault()
      onNavigate(href)
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', href)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  return (
    <div className="kaos-tools-cell" data-testid="contextual-tools-cell">
      {showWorkshop && workshopHref ? (
        <a
          href={workshopHref}
          className="kaos-tool-pill is-workshop"
          title={workshopLabel}
          onClick={(e) => go(workshopHref, e)}
        >
          <ItemIcon
            entityKind="item"
            canonicalId={1666}
            iconKey="etc_recipe_blue_i00.png"
            name={workshopLabel}
            size={16}
            decorative
          />
          <span>{workshopLabel}</span>
        </a>
      ) : null}
      {showSmartFarm && smartFarmHref ? (
        <a
          href={smartFarmHref}
          className="kaos-tool-pill is-farm"
          title={smartFarmLabel}
          onClick={(e) => go(smartFarmHref, e)}
        >
          <ItemIcon
            entityKind="skill"
            canonicalId={254}
            iconKey="skill0254.png"
            name={smartFarmLabel}
            size={16}
            decorative
          />
          <span>{smartFarmLabel}</span>
        </a>
      ) : null}
      {showMap && onOpenMap ? (
        <button
          type="button"
          className="kaos-tool-pill is-map"
          title="Ver drops, chances (melhor para pior) e localização no mapa 2D"
          data-testid="item-drop-map-btn"
          onClick={(e) => {
            e.stopPropagation()
            onOpenMap()
          }}
          style={{
            border: '1px solid rgba(244, 201, 93, 0.55)',
            background: 'linear-gradient(135deg, rgba(244, 201, 93, 0.2), rgba(217, 119, 6, 0.14))',
            color: '#fde68a',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
            <circle cx="12" cy="11" r="2.2" />
          </svg>
          <span>{mapLabel}</span>
        </button>
      ) : null}
      {show3d && onOpen3d ? (
        <button
          type="button"
          className="kaos-tool-pill is-3d"
          title="Inspecionar modelo 3D canônico"
          data-testid="item-3d-btn"
          onClick={(e) => {
            e.stopPropagation()
            onOpen3d()
          }}
          style={{
            border: '1px solid rgba(139, 92, 246, 0.52)',
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.22), rgba(59, 130, 246, 0.14))',
            color: '#ddd6fe',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />
            <path d="M3 7l9 5 9-5" />
            <path d="M12 12v10" />
          </svg>
          <span>{label3d}</span>
        </button>
      ) : null}
    </div>
  )
}

export interface VisualCategoryFilterOption {
  id: string
  label: string
  iconFile: string
  iconUrl?: string
  canonicalId?: number | string
  iconEntityKind?: 'item' | 'skill'
  count?: number
  tooltip?: string
}

export interface VisualCategoryFilterStripProps {
  options: VisualCategoryFilterOption[]
  activeId: string
  onSelect: (id: string) => void
  ariaLabel: string
  extraSlot?: ReactNode
  iconSize?: number
  className?: string
}

/**
 * KAOS Visual Filter Standard (Section 04) + KAOS Visual Asset Standard (ADR-031):
 * Shared visual filter strip (40-44px crisp icon centered above concise label, uniform sizing, active blue highlight).
 * Consumed by both Encyclopedia C6 and Luxury Shop.
 */
export function VisualCategoryFilterStrip({
  options,
  activeId,
  onSelect,
  ariaLabel,
  extraSlot,
  iconSize = 40,
  className = '',
}: VisualCategoryFilterStripProps) {
  return (
    <div className={`kaos-subtype-strip ${className}`.trim()} role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = activeId === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            className={`kaos-subtype-btn ${active ? 'is-active' : ''}`}
            aria-pressed={active}
            title={opt.tooltip || opt.label}
            onClick={() => onSelect(opt.id)}
          >
            {opt.iconUrl ? (
              <img
                src={opt.iconUrl}
                alt=""
                aria-hidden="true"
                width={iconSize}
                height={iconSize}
                className="kaos-visual-filter-skill-img"
                decoding="async"
              />
            ) : (
              <ItemIcon
                entityKind={opt.iconEntityKind ?? 'item'}
                canonicalId={opt.canonicalId ?? opt.id}
                iconKey={opt.iconFile}
                name={opt.label}
                size={iconSize}
                decorative
              />
            )}
            <span>
              {opt.label}
              {typeof opt.count === 'number' ? ` (${opt.count})` : ''}
            </span>
          </button>
        )
      })}
      {extraSlot}
    </div>
  )
}

export interface CrystalStageIndicatorProps {
  stage: number | null
  isDualEnchant4?: boolean
  grade?: string
  tooltip?: string
  onNavigate?: (to: string) => void
}

/**
 * Neutral Stage/Level SVG icon (color-agnostic — avoids confusing Crystal Stage with Red/Green/Blue Soul Crystal).
 */
export function StageLevelIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="kaos-stage-level-icon"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M8 1.5L13.5 8L8 14.5L2.5 8L8 1.5Z"
        fill="rgba(167, 139, 250, 0.22)"
        stroke="#a78bfa"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 8.8L8 6.2L10.5 8.8"
        stroke="#ddd6fe"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * KAOS Visual Hierarchy & Semantic Color Standard (ADR-029):
 * Compact Soul Crystal Stage indicator. Clicking opens Soul Crystal Leveling (/craft/soul-crystal).
 * Uses neutral StageLevelIcon (never Red/Green/Blue crystal) to avoid color ambiguity across all 3 crystal columns.
 */
export function CrystalStageIndicator({
  stage,
  isDualEnchant4 = false,
  grade,
  tooltip,
  onNavigate,
}: CrystalStageIndicatorProps) {
  if (isDualEnchant4) {
    return (
      <span
        className="kaos-stage-pill is-dual"
        title={tooltip || 'Dual Swords (+4): Special Ability ativada ao encantar para +4 ou superior (sem Soul Crystal).'}
      >
        <strong>+4 Dual</strong>
      </span>
    )
  }
  if (stage === null || stage === undefined) {
    return <span className="kaos-enc-muted">—</span>
  }
  const titleText =
    tooltip ||
    `Soul Crystal Stage ${stage}${grade ? ` (${grade}-Grade)` : ''} — Clique para abrir Soul Crystal Leveling (Quest #350)`
  return (
    <button
      type="button"
      className="kaos-stage-pill is-crystal"
      title={titleText}
      aria-label={`Stage ${stage} Soul Crystal`}
      onClick={(e) => {
        e.stopPropagation()
        if (onNavigate) onNavigate('/craft/soul-crystal')
        else if (typeof window !== 'undefined') {
          window.history.pushState({}, '', '/craft/soul-crystal')
          window.dispatchEvent(new PopStateEvent('popstate'))
        }
      }}
    >
      <StageLevelIcon size={15} />
      <strong>Stage {stage}</strong>
    </button>
  )
}

export type SemanticCategoryTone =
  | 'blue'
  | 'purple'
  | 'gold'
  | 'teal'
  | 'orange'
  | 'green'
  | 'pink'
  | 'cyan'
  | 'red'
  | 'silver'

export interface CategoryFilterCardProps {
  id: string
  title: string
  description: string
  count: number
  tone: SemanticCategoryTone
  iconItemId?: number | string
  iconKey?: string | null
  iconEntityKind?: 'item' | 'skill'
  active?: boolean
  onClick: () => void
}

/**
 * KAOS Visual Hierarchy & Semantic Color Standard (ADR-029):
 * Horizontal semantic category card (original L2 icon, title, short description, live count, active highlight).
 */
export function CategoryFilterCard({
  id,
  title,
  description,
  count,
  tone,
  iconItemId,
  iconKey,
  iconEntityKind = 'item',
  active = false,
  onClick,
}: CategoryFilterCardProps) {
  return (
    <button
      type="button"
      className={`kaos-cat-card tone-${tone} ${active ? 'is-active' : ''}`}
      aria-pressed={active}
      data-category-card={id}
      onClick={onClick}
    >
      <span className="kaos-cat-card-icon" aria-hidden="true">
        <ItemIcon
          entityKind={iconEntityKind}
          canonicalId={iconItemId ?? id}
          iconKey={iconKey || undefined}
          name={title}
          size={28}
          decorative
        />
      </span>
      <span className="kaos-cat-card-body">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span className="kaos-cat-card-count">{count}</span>
    </button>
  )
}

export { GradeBadge }


export interface FilterPaginationBarProps {
  /** Left: section/category title */
  title: string
  /** Left: optional small eyebrow above title */
  eyebrow?: string
  /** Left: live record count */
  count: number
  /** Left: optional extra action/filter controls */
  leftExtra?: ReactNode
  /** Center: contextual search value */
  searchValue?: string
  /** Center: contextual search change handler */
  onSearchChange?: (next: string) => void
  /** Center: contextual search placeholder */
  searchPlaceholder?: string
  /** Center: clear button accessible label */
  clearLabel?: string
  /** Right: optional pagination props (omitted when non-paginated card grid) */
  pagination?: {
    page: number
    totalPages: number
    totalItems: number
    pageSize: number
    onPageChange: (nextPage: number) => void
    onPageSizeChange: (nextSize: number) => void
    labels?: { prev?: string; next?: string; items?: string }
  }
  /** Right: optional extra action button (e.g. Shopping List (0)) */
  rightExtra?: ReactNode
  /** Complementary secondary filter row inside the same integrated panel */
  secondaryRow?: ReactNode
  /** Locale for count formatting */
  locale?: string
  /** Optional id attribute for the search input (used by page-specific E2E selectors) */
  searchInputId?: string
}

/**
 * KAOS Global Filter, Contextual Search & Pagination Bar (Correction 06 — Design System Standard):
 * Left: Title + Live Count (+ optional controls) | Center: Contextual Search | Right: Pagination (+ actions)
 */
export function FilterPaginationBar({
  title,
  eyebrow,
  count,
  leftExtra,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Filtrar nesta seção…',
  clearLabel = 'Limpar',
  pagination,
  rightExtra,
  secondaryRow,
  locale = 'pt-BR',
  searchInputId,
}: FilterPaginationBarProps) {
  return (
    <div className="kaos-fpb" data-testid="filter-pagination-bar">
      <div className="kaos-fpb-main">
        <div className="kaos-fpb-left">
          <div className="kaos-fpb-heading">
            {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
            <h2>
              {title}
              <span className="kaos-enc-live-count"> ({count.toLocaleString(locale)})</span>
            </h2>
          </div>
          {leftExtra}
        </div>

        {onSearchChange ? (
          <div className="kaos-fpb-center">
            <div className="kaos-fpb-search-wrap">
              <input
                type="search"
                className="kaos-fpb-search-input"
                id={searchInputId}
                value={searchValue ?? ''}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                data-testid="contextual-search-input"
                onChange={(e) => onSearchChange(e.target.value)}
              />
              {searchValue ? (
                <button
                  type="button"
                  className="kaos-fpb-search-clear"
                  aria-label={clearLabel}
                  title={clearLabel}
                  onClick={() => onSearchChange('')}
                >
                  ✕
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="kaos-fpb-right">
          {rightExtra}
          {pagination ? (
            <KaosPaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.onPageChange}
              onPageSizeChange={pagination.onPageSizeChange}
              labels={pagination.labels}
              compact
            />
          ) : null}
        </div>
      </div>

      {secondaryRow ? <div className="kaos-fpb-secondary">{secondaryRow}</div> : null}
    </div>
  )
}
