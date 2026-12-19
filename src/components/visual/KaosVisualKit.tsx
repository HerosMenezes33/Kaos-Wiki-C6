import { useEffect, useState } from 'react'
import { resolveEntityAsset, type AssetEntityKind, type ResolvedAsset } from '../../lib/assetEngine'

/**
 * KAOS Visual First & Game Native Design System (Seções 5, 6, 8, 9 e 13).
 * Componentes reutilizáveis:
 * - AssetUnavailable (estado neutro explícito, sem emojis genéricos nem IA)
 * - ItemIcon / EntityImage (dimensões reservadas zero-CLS + fallback seguro)
 * - GradeBadge (NG / D / C / B / A / S padronizado e acessível)
 * - EquipmentSlot (slot de equipamento estilo cliente L2 Interlude)
 * - StatComparison (comparação positiva/negativa com texto + sinais + cor acessível)
 * - BuffBar (barra compacta de buffs/skills)
 */

export interface AssetUnavailableProps {
  size?: number
  code?: string
  label?: string
  reason?: string
}

export function AssetUnavailable({
  size = 32,
  label = 'Ícone oficial indisponível',
  reason = 'Ícone oficial indisponível ou aguardando autorização comercial',
}: AssetUnavailableProps) {
  const isDecorative = !label
  return (
    <span
      className="kaos-asset-unavailable"
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : label}
      aria-hidden={isDecorative ? true : undefined}
      title={reason}
    >
      <svg viewBox="0 0 24 24" width={Math.max(14, Math.round(size * 0.48))} height={Math.max(14, Math.round(size * 0.48))} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" strokeDasharray="3 2" opacity="0.7" />
        <path d="M8 16L16 8" strokeLinecap="round" opacity="0.55" />
      </svg>
    </span>
  )
}

export interface ItemIconProps {
  entityKind?: AssetEntityKind
  canonicalId: string | number
  iconKey?: string | null
  name: string
  size?: number
  fallbackCode?: string
  chronicle?: string
  decorative?: boolean
}

export function ItemIcon({
  entityKind = 'item',
  canonicalId,
  iconKey,
  name,
  size = 32,
  fallbackCode,
  chronicle = 'interlude-c6',
  decorative = false,
}: ItemIconProps) {
  const [failed, setFailed] = useState(false)
  const resolved: ResolvedAsset = resolveEntityAsset({
    entityKind,
    canonicalId,
    iconKey,
    chronicle,
  })

  useEffect(() => {
    setFailed(false)
  }, [resolved.url])

  if (!resolved.available || !resolved.url || failed) {
    return (
      <AssetUnavailable
        size={size}
        label={decorative ? '' : `${name} — ícone oficial indisponível`}
        reason={failed ? 'Falha ao carregar imagem local; exibido estado neutro.' : resolved.reason}
      />
    )
  }

  return (
    <span
      className="kaos-item-icon-frame"
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
      title={`${name} · ${resolved.licenseNote}`}
    >
      <img
        src={resolved.url}
        alt={decorative ? '' : name}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </span>
  )
}

/** Alias semântico global do Design System (Seção 12 — GameIcon) */
export interface EnhancedArmorIconProps extends Pick<ItemIconProps, 'canonicalId' | 'iconKey' | 'name' | 'decorative'> {
  size?: number
}

/**
 * Pixel-perfect integer upscale of the original 32x32 Interlude C6 client icon.
 * It preserves every source pixel and never invents or replaces artwork.
 */
export function EnhancedArmorIcon({
  canonicalId,
  iconKey,
  name,
  size = 64,
  decorative = false,
}: EnhancedArmorIconProps) {
  const [failed, setFailed] = useState(false)
  const cleanIcon = String(iconKey ?? '').trim().toLowerCase()
  const safeIcon = /^[a-z0-9_]+\.png$/.test(cleanIcon) ? cleanIcon : ''
  const enhancedUrl = safeIcon
    ? size <= 32
      ? `/assets/l2-icons/${safeIcon}`
      : `/assets/armor-icons-enhanced/${size > 64 ? '4x' : '2x'}/${safeIcon}`
    : ''

  useEffect(() => {
    setFailed(false)
  }, [enhancedUrl])

  if (!enhancedUrl || failed) {
    return (
      <ItemIcon
        entityKind="armor-piece"
        canonicalId={canonicalId}
        iconKey={iconKey}
        name={name}
        size={size}
        decorative={decorative}
      />
    )
  }

  return (
    <span
      className="kaos-enhanced-armor-icon"
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
      title={`${name} · ícone original Interlude C6 restaurado em escala inteira`}
    >
      <img
        src={enhancedUrl}
        alt={decorative ? '' : name}
        aria-hidden={decorative ? true : undefined}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </span>
  )
}

export { ItemIcon as GameIcon, type ItemIconProps as GameIconProps }

export interface GradeBadgeProps {
  grade?: string | null
  compact?: boolean
  showIcon?: boolean
  showLabel?: boolean
  size?: number
}

export const GRADE_ICON_ASSETS: Record<'NG' | 'D' | 'C' | 'B' | 'A' | 'S', { path: string; label: string; colorName: string }> = {
  NG: { path: '/assets/grades/grade-ng.png', label: 'No-Grade', colorName: 'Cinza grafite' },
  D: { path: '/assets/grades/grade-d.png', label: 'D-Grade', colorName: 'Azul' },
  C: { path: '/assets/grades/grade-c.png', label: 'C-Grade', colorName: 'Verde' },
  B: { path: '/assets/grades/grade-b.png', label: 'B-Grade', colorName: 'Rosa' },
  A: { path: '/assets/grades/grade-a.png', label: 'A-Grade', colorName: 'Prata' },
  S: { path: '/assets/grades/grade-s.png', label: 'S-Grade', colorName: 'Dourado' },
}

export function normalizeGradeKey(grade?: string | null): 'NG' | 'D' | 'C' | 'B' | 'A' | 'S' {
  const raw = (grade ?? 'NG').trim().toUpperCase()
  if (raw === 'S' || raw === 'A' || raw === 'B' || raw === 'C' || raw === 'D') return raw
  return 'NG'
}

export function GradeBadge({ grade, compact = false, showIcon = true, showLabel = false, size }: GradeBadgeProps) {
  const norm = normalizeGradeKey(grade)
  const safeClass = norm.toLowerCase()
  const iconMeta = GRADE_ICON_ASSETS[norm]
  const iconSize = size ?? (compact ? 20 : 24)
  return (
    <span
      className={`kaos-grade-badge grade-${safeClass} ${compact ? 'is-compact' : ''} ${showIcon ? 'has-grade-icon' : ''} ${showLabel ? 'has-grade-label' : ''}`}
      aria-label={`Grade ${norm}`}
      title={`${iconMeta.label} (${iconMeta.colorName})`}
      data-grade={norm}
    >
      {showIcon ? (
        <img
          src={iconMeta.path}
          alt=""
          aria-hidden="true"
          width={iconSize}
          height={iconSize}
          className="kaos-grade-icon-img"
          decoding="async"
        />
      ) : null}
      {showLabel || !showIcon ? (
        <span className="kaos-grade-badge-text">{norm}</span>
      ) : (
        <span className="sr-only">{norm}</span>
      )}
    </span>
  )
}

export type PieceOwnershipState = 'equipado' | 'possuido' | 'faltante'

export interface EquipmentSlotProps {
  slotLabel: string
  slotTag: string
  pieceName: string
  itemId?: number | null
  iconKey?: string | null
  pDef?: number | null
  enchant: number
  onEnchantChange?: (next: number) => void
  ownership: PieceOwnershipState
  onOwnershipChange?: (next: PieceOwnershipState) => void
  sealed?: boolean
  unsealFee?: string | null
  optional?: boolean
  selected?: boolean
  onSelect?: () => void
}

const OWNERSHIP_META: Record<PieceOwnershipState, { label: string; symbol: string; tone: string }> = {
  equipado: { label: 'Equipado', symbol: '✓', tone: 'ok' },
  possuido: { label: 'Possuído', symbol: '◆', tone: 'info' },
  faltante: { label: 'Faltante', symbol: '○', tone: 'missing' },
}

export function EquipmentSlot({
  slotLabel,
  slotTag,
  pieceName,
  itemId,
  iconKey,
  pDef,
  enchant,
  onEnchantChange,
  ownership,
  onOwnershipChange,
  sealed = false,
  unsealFee,
  optional = false,
  selected = false,
  onSelect,
}: EquipmentSlotProps) {
  const ownMeta = OWNERSHIP_META[ownership]

  return (
    <article className={`kaos-equip-slot state-${ownMeta.tone} ${selected ? 'is-selected' : ''} ${optional ? 'is-optional' : ''}`}>
      <div className="equip-slot-top">
        <button type="button" className="equip-slot-main" onClick={onSelect} title={`${pieceName} (${slotLabel})`}>
          <ItemIcon
            entityKind="armor-piece"
            canonicalId={itemId ?? pieceName}
            iconKey={iconKey}
            name={pieceName}
            size={36}
            fallbackCode={slotTag}
          />
          <div className="equip-slot-copy">
            <div className="equip-slot-eyebrow">
              <span>{slotLabel}</span>
              {optional && <span className="equip-opt-chip">Opcional</span>}
              {sealed && <span className="equip-sealed-chip">Sealed</span>}
            </div>
            <strong>
              {enchant > 0 ? `+${enchant} ` : ''}
              {pieceName}
            </strong>
            <div className="equip-slot-sub">
              <span>{pDef && pDef > 0 ? `P.Def ${pDef}` : 'P.Def n/d'}</span>
              {unsealFee && <span>Unseal: {unsealFee}</span>}
            </div>
          </div>
        </button>
      </div>

      <div className="equip-slot-controls">
        {onEnchantChange && (
          <div className="equip-enchant-ctrl" aria-label={`Enchant de ${pieceName}`}>
            <button
              type="button"
              className="slot-mini-btn"
              aria-label={`Diminuir enchant de ${pieceName}`}
              disabled={enchant <= 0}
              onClick={() => onEnchantChange(Math.max(0, enchant - 1))}
            >
              −
            </button>
            <span className="slot-enchant-val">+{enchant}</span>
            <button
              type="button"
              className="slot-mini-btn"
              aria-label={`Aumentar enchant de ${pieceName}`}
              disabled={enchant >= 16}
              onClick={() => onEnchantChange(Math.min(16, enchant + 1))}
            >
              +
            </button>
          </div>
        )}

        {onOwnershipChange && (
          <button
            type="button"
            className={`slot-own-btn tone-${ownMeta.tone}`}
            onClick={() => {
              const order: PieceOwnershipState[] = ['faltante', 'possuido', 'equipado']
              const next = order[(order.indexOf(ownership) + 1) % order.length]
              onOwnershipChange(next)
            }}
            aria-label={`Estado de ${pieceName}: ${ownMeta.label}. Clique para alternar.`}
          >
            <span aria-hidden="true">{ownMeta.symbol} </span>
            {ownMeta.label}
          </button>
        )}
      </div>
    </article>
  )
}

export interface StatComparisonRow {
  label: string
  currentValue: string
  desiredValue: string
  deltaText: string
  direction: 'positive' | 'negative' | 'neutral' | 'unavailable'
}

export function StatComparison({ rows }: { rows: StatComparisonRow[] }) {
  return (
    <div className="kaos-stat-comparison" role="table" aria-label="Comparação de atributos">
      <div className="stat-cmp-row is-head" role="row">
        <span role="columnheader">Atributo</span>
        <span role="columnheader">Atual</span>
        <span role="columnheader">Comparado / Desejado</span>
        <span role="columnheader">Diferença</span>
      </div>
      {rows.map((r) => (
        <div key={r.label} className="stat-cmp-row" role="row">
          <span role="cell"><strong>{r.label}</strong></span>
          <span role="cell">{r.currentValue}</span>
          <span role="cell">{r.desiredValue}</span>
          <span role="cell" className={`stat-delta dir-${r.direction}`}>
            {r.direction === 'positive' && '▲ '}
            {r.direction === 'negative' && '▼ '}
            {r.direction === 'unavailable' && '? '}
            {r.deltaText}
          </span>
        </div>
      ))}
    </div>
  )
}

export interface BuffBarItem {
  id: string
  name: string
  kind: 'active' | 'passive' | 'buff'
  mp?: number | null
  iconKey?: string | null
}

export function BuffBar({ items, onSelect }: { items: BuffBarItem[]; onSelect?: (id: string) => void }) {
  return (
    <div className="kaos-buff-bar" role="group" aria-label="Barra visual de habilidades">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`kaos-buff-slot kind-${item.kind}`}
          title={`${item.name} (${item.kind === 'passive' ? 'Passiva' : item.kind === 'buff' ? 'Buff' : 'Ativa'}${item.mp ? ` · MP ${item.mp}` : ''})`}
          onClick={() => onSelect?.(item.id)}
        >
          <ItemIcon
            entityKind="skill"
            canonicalId={item.id}
            iconKey={item.iconKey}
            name={item.name}
            size={26}
          />
          <span className="buff-slot-name">{item.name}</span>
          <span className={`buff-kind-tag kind-${item.kind}`}>
            {item.kind === 'passive' ? 'Passiva' : item.kind === 'buff' ? 'Buff' : 'Ativa'}
          </span>
        </button>
      ))}
    </div>
  )
}

/* ============================================================================
 * ADR-031 — KAOS Visual Asset Standard:
 * - GradeFilterCard & GradeFilterPanel (2x3 unified Grades C6 filter grid)
 * - ResourceAmount, ClanReputationAmount (CRP), SkillPointsAmount (SP),
 *   ExperienceAmount (XP), AdenaAmount, AncientAdenaAmount (verified local L2 icons)
 * - AcquisitionMethodBadge (real C6 acquisition classification)
 * ============================================================================ */

export type GradeKey = 'S' | 'A' | 'B' | 'C' | 'D' | 'NG'

export interface GradeFilterOption {
  id: GradeKey
  label: string
  count?: number | null
  disabled?: boolean
}

export interface GradeFilterCardProps {
  grade: GradeKey
  label?: string
  count?: number | null
  active?: boolean
  disabled?: boolean
  iconSize?: number
  onClick: () => void
}

export function GradeFilterCard({
  grade,
  label,
  count,
  active = false,
  disabled = false,
  iconSize = 38,
  onClick,
}: GradeFilterCardProps) {
  const norm = normalizeGradeKey(grade)
  const meta = GRADE_ICON_ASSETS[norm]
  const displayLabel = label || meta.label
  const toneSlug = norm.toLowerCase()
  return (
    <button
      type="button"
      className={`kaos-grade-filter-card tone-grade-${toneSlug} ${active ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''}`}
      aria-pressed={active}
      disabled={disabled}
      data-grade-filter={norm}
      title={`${displayLabel} (${meta.colorName})${typeof count === 'number' ? ` · ${count}` : ''}`}
      onClick={onClick}
    >
      <span className="kaos-gfc-icon" aria-hidden="true">
        <GradeBadge grade={norm} size={iconSize} />
      </span>
      <span className="kaos-gfc-body">
        <strong className="kaos-gfc-label">{displayLabel}</strong>
        {typeof count === 'number' ? <span className="kaos-gfc-count">{count.toLocaleString('pt-BR')}</span> : null}
      </span>
    </button>
  )
}

export interface GradeFilterPanelProps {
  title: string
  items: GradeFilterOption[]
  activeGrade: GradeKey | '' | 'ALL'
  onToggle: (grade: GradeKey) => void
  onClear?: () => void
  clearLabel?: string
  allOptionLabel?: string
  allOptionCount?: number | null
  disabled?: boolean
  disabledHint?: string
  iconSize?: number
  className?: string
  gridClassName?: string
}

export function GradeFilterPanel({
  title,
  items,
  activeGrade,
  onToggle,
  onClear,
  clearLabel = 'Limpar',
  allOptionLabel,
  allOptionCount,
  disabled = false,
  disabledHint,
  iconSize = 38,
  className = '',
  gridClassName = '',
}: GradeFilterPanelProps) {
  const hasSelection = activeGrade !== '' && activeGrade !== 'ALL'
  return (
    <div
      className={`kaos-grade-filter-panel ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
      role="group"
      aria-label={title}
      data-testid="grade-filter-panel"
    >
      <div className="kaos-grade-filter-head">
        <span className="kaos-sets-cat-head">{title}</span>
        {hasSelection && onClear && !disabled && !allOptionLabel ? (
          <button type="button" className="kaos-grade-clear-btn" onClick={onClear}>
            {clearLabel}
          </button>
        ) : null}
      </div>
      <div className={`kaos-grade-filter-grid ${items.length <= 4 ? 'is-compact-4' : ''} ${gridClassName}`.trim()}>
        {items.map((item) => (
          <GradeFilterCard
            key={item.id}
            grade={item.id}
            label={item.label}
            count={item.count}
            active={!disabled && activeGrade === item.id}
            disabled={disabled || item.disabled}
            iconSize={iconSize}
            onClick={() => onToggle(item.id)}
          />
        ))}
        {allOptionLabel && onClear ? (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={!disabled && !hasSelection}
            className={`kaos-grade-all-btn ${!disabled && !hasSelection ? 'is-active' : ''}`}
            onClick={onClear}
          >
            <span>{allOptionLabel}</span>
            {typeof allOptionCount === 'number' ? (
              <span className="kaos-gfc-count">{allOptionCount.toLocaleString('pt-BR')}</span>
            ) : null}
          </button>
        ) : null}
      </div>
      {disabled && disabledHint ? <small className="kaos-grade-disabled-hint">{disabledHint}</small> : null}
    </div>
  )
}

export interface CompactGradeFilterBarProps {
  title?: string
  items: GradeFilterOption[]
  activeGrade: GradeKey | '' | 'ALL'
  onToggle: (grade: GradeKey) => void
  onClear: () => void
  allOptionLabel: string
  allOptionCount?: number | null
  hideEmpty?: boolean
  hideIfSingle?: boolean
  iconSize?: number
  className?: string
}

/**
 * KAOS — Compact Inline Grade Filter Bar
 * Moves Grade filters cleanly into the catalog toolbar (below category strip) with smaller 22px Grade icons,
 * freeing the Hero right panel for full-width ContextualShowcase / QuestShowcase.
 */
export function CompactGradeFilterBar({
  title = 'Grade C6',
  items,
  activeGrade,
  onToggle,
  onClear,
  allOptionLabel,
  allOptionCount,
  hideEmpty = false,
  hideIfSingle = false,
  iconSize = 22,
  className = '',
}: CompactGradeFilterBarProps) {
  const hasSelection = activeGrade !== '' && activeGrade !== 'ALL'
  const visibleItems = hideEmpty
    ? items.filter((item) => (typeof item.count === 'number' ? item.count > 0 : true) || activeGrade === item.id)
    : items

  if (hideIfSingle && !hasSelection && visibleItems.length <= 1) {
    return null
  }
  if (visibleItems.length === 0) return null

  return (
    <div
      className={`kaos-inline-grade-bar ${className}`.trim()}
      role="group"
      aria-label={title}
      data-testid="compact-grade-filter-bar"
    >
      <span className="kaos-igb-title">{title}</span>
      <div className="kaos-igb-pills">
        <button
          type="button"
          className={`kaos-igb-pill ${!hasSelection ? 'is-active' : ''}`}
          aria-pressed={!hasSelection}
          onClick={onClear}
        >
          <span>{allOptionLabel}</span>
          {typeof allOptionCount === 'number' ? (
            <span className="kaos-igb-count">{allOptionCount.toLocaleString('pt-BR')}</span>
          ) : null}
        </button>
        {visibleItems.map((item) => {
          const norm = normalizeGradeKey(item.id)
          const active = activeGrade === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`kaos-igb-pill tone-grade-${norm.toLowerCase()} ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              disabled={item.disabled}
              data-grade-filter={norm}
              onClick={() => onToggle(item.id)}
            >
              <GradeBadge grade={norm} size={iconSize} />
              <span>{item.label || GRADE_ICON_ASSETS[norm].label}</span>
              {typeof item.count === 'number' ? (
                <span className="kaos-igb-count">{item.count.toLocaleString('pt-BR')}</span>
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export type GameResourceKind = 'crp' | 'sp' | 'xp' | 'adena' | 'ancient_adena'

export const GAME_RESOURCE_ASSETS: Record<
  GameResourceKind,
  { path: string; code: string; namePt: string; nameEn: string }
> = {
  crp: {
    path: '/assets/items/etc_crest_yellow_i00.png',
    code: 'CRP',
    namePt: 'Pontos de Reputação de Clã (CRP)',
    nameEn: 'Clan Reputation Points (CRP)',
  },
  sp: {
    path: '/assets/items/etc_sp_crystal_i00.png',
    code: 'SP',
    namePt: 'Skill Points (SP)',
    nameEn: 'Skill Points (SP)',
  },
  xp: {
    path: '/assets/items/etc_badge_gold_i00.png',
    code: 'XP',
    namePt: 'Pontos de Experiência (XP)',
    nameEn: 'Experience Points (XP)',
  },
  adena: {
    path: '/assets/items/etc_adena_i00.png',
    code: 'Adena',
    namePt: 'Adena',
    nameEn: 'Adena',
  },
  ancient_adena: {
    path: '/assets/items/etc_ancient_adena_i00.png',
    code: 'AA',
    namePt: 'Ancient Adena',
    nameEn: 'Ancient Adena',
  },
}

export interface ResourceAmountProps {
  kind: GameResourceKind
  amount: number | string
  size?: number
  showUnit?: boolean
  locale?: string
  label?: string
  className?: string
}

export function ResourceAmount({
  kind,
  amount,
  size = 22,
  showUnit = true,
  locale = 'pt-BR',
  label,
  className = '',
}: ResourceAmountProps) {
  const meta = GAME_RESOURCE_ASSETS[kind]
  const formatted =
    typeof amount === 'number' && Number.isFinite(amount)
      ? amount.toLocaleString(locale)
      : String(amount)
  const titleText = `${label || meta.namePt}: ${formatted}`
  return (
    <span
      className={`kaos-resource-amount is-${kind} ${className}`.trim()}
      title={titleText}
      data-resource-kind={kind}
    >
      <img
        src={meta.path}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="kaos-resource-icon"
        loading="lazy"
        decoding="async"
      />
      <strong className="kaos-resource-val">{formatted}</strong>
      {showUnit ? <span className="kaos-resource-unit">{meta.code}</span> : null}
    </span>
  )
}

export function ClanReputationAmount({
  amount,
  size = 22,
  showUnit = true,
  locale = 'pt-BR',
  className = '',
}: Omit<ResourceAmountProps, 'kind'>) {
  return <ResourceAmount kind="crp" amount={amount} size={size} showUnit={showUnit} locale={locale} className={className} />
}

export function SkillPointsAmount({
  amount,
  size = 22,
  showUnit = true,
  locale = 'pt-BR',
  className = '',
}: Omit<ResourceAmountProps, 'kind'>) {
  return <ResourceAmount kind="sp" amount={amount} size={size} showUnit={showUnit} locale={locale} className={className} />
}

export function ExperienceAmount({
  amount,
  size = 22,
  showUnit = true,
  locale = 'pt-BR',
  className = '',
}: Omit<ResourceAmountProps, 'kind'>) {
  return <ResourceAmount kind="xp" amount={amount} size={size} showUnit={showUnit} locale={locale} className={className} />
}

export function AdenaAmount({
  amount,
  size = 20,
  showUnit = true,
  locale = 'pt-BR',
  className = '',
}: Omit<ResourceAmountProps, 'kind'>) {
  return <ResourceAmount kind="adena" amount={amount} size={size} showUnit={showUnit} locale={locale} className={className} />
}

export function AncientAdenaAmount({
  amount,
  size = 20,
  showUnit = true,
  locale = 'pt-BR',
  className = '',
}: Omit<ResourceAmountProps, 'kind'>) {
  return <ResourceAmount kind="ancient_adena" amount={amount} size={size} showUnit={showUnit} locale={locale} className={className} />
}

export type AcquisitionMethodId =
  | 'crafting'
  | 'clan_reputation'
  | 'quest'
  | 'luxury_shop'
  | 'npc_shop'
  | 'drop'
  | 'spoil'
  | 'boss_drop'
  | 'exchange'

const ACQ_LABELS: Record<AcquisitionMethodId, Record<'pt' | 'en' | 'ru' | 'es', string>> = {
  crafting: { pt: 'Crafting (Dwarven)', en: 'Crafting (Dwarven)', ru: 'Крафт (Гномы)', es: 'Crafting (Enanos)' },
  clan_reputation: { pt: 'Reputação de Clã (CRP)', en: 'Clan Reputation (CRP)', ru: 'Репутация клана (CRP)', es: 'Reputación de Clan (CRP)' },
  quest: { pt: 'Recompensa de Quest', en: 'Quest Reward', ru: 'Награда за квест', es: 'Recompensa de Quest' },
  luxury_shop: { pt: 'Luxury Shop (Giran)', en: 'Luxury Shop (Giran)', ru: 'Luxury Shop (Гиран)', es: 'Luxury Shop (Giran)' },
  npc_shop: { pt: 'Compra em NPC', en: 'NPC Shop', ru: 'Покупка у NPC', es: 'Tienda NPC' },
  drop: { pt: 'Drop de Monstros', en: 'Monster Drop', ru: 'Дроп с монстров', es: 'Drop de Monstruos' },
  spoil: { pt: 'Spoil (Bounty Hunter)', en: 'Spoil (Bounty Hunter)', ru: 'Спойл (Bounty Hunter)', es: 'Spoil (Bounty Hunter)' },
  boss_drop: { pt: 'Drop de Grand Boss', en: 'Grand Boss Drop', ru: 'Дроп с Гранд Босса', es: 'Drop de Grand Boss' },
  exchange: { pt: 'Troca / Mammon', en: 'Exchange / Mammon', ru: 'Обмен / Маммон', es: 'Intercambio / Mammon' },
}

export function AcquisitionMethodBadge({
  method,
  locale = 'pt-BR',
}: {
  method: AcquisitionMethodId
  locale?: string
}) {
  const short: 'pt' | 'en' | 'ru' | 'es' = locale.startsWith('en')
    ? 'en'
    : locale.startsWith('ru')
      ? 'ru'
      : locale.startsWith('es')
        ? 'es'
        : 'pt'
  const text = ACQ_LABELS[method]?.[short] ?? ACQ_LABELS[method]?.pt ?? method
  return (
    <span className={`kaos-acq-badge is-${method}`} data-acquisition={method}>
      {text}
    </span>
  )
}

export {
  QuestIcon,
  QuestTypeIcon,
  QUEST_ICON_ASSETS,
  QUEST_TYPE_ASSETS,
  QUEST_SECTION_ICON_ASSETS,
  QUEST_TYPE_ORDER,
  CLASS_1_QUEST_IDS,
  CLASS_2_QUEST_IDS,
  CLASS_3_QUEST_IDS,
  CLASS_TRANSFER_QUEST_IDS,
  SPECIAL_QUEST_IDS,
  MATERIAL_QUEST_IDS,
  classifyQuestType,
  classifyQuestIconKind,
  type QuestType,
  type QuestSectionIconKind,
  type QuestIconKind,
  type QuestTypeIconProps,
  type QuestIconProps,
  type QuestClassificationInput,
} from './QuestIcon'

export {
  RaceIcon,
  RaceBadgeList,
  RACE_ICON_ASSETS,
  ALL_C6_RACES,
  normalizeRaceId,
  parseRaceList,
  parseRaceEligibility,
  matchesRaceFilter,
  type RaceId,
  type RaceEligibilityStatus,
  type RaceEligibilityInput,
  type ParsedRaceEligibility,
  type RaceIconProps,
  type RaceBadgeListProps,
} from './RaceIcon'

export {
  AttributeIcon,
  AttributeBadge,
  RichAttributeText,
  BASE_ATTRIBUTE_KEYS,
  BASE_ATTRIBUTE_ASSETS,
  normalizeBaseAttribute,
  type BaseAttributeKey,
  type AttributeIconProps,
  type AttributeBadgeProps,
  type RichAttributeTextProps,
} from './AttributeBadge'

export {
  LocationBackdrop,
  useResolvedLocationBackdrop,
  type LocationBackdropProps,
  type LocationBackdropVariant,
} from './LocationBackdrop'
