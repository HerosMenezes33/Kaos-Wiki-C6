import type { ReactNode } from 'react'

export type FilterTone = 'default' | 'grade-s' | 'grade-a' | 'grade-b' | 'grade-c' | 'grade-d' | 'grade-ng' | 'heavy' | 'light' | 'robe'

export interface GlobalFilterButtonProps {
  label: string
  symbol?: ReactNode
  active: boolean
  count?: number
  tone?: FilterTone
  onClick: () => void
  ariaLabel?: string
}

/**
 * KAOS — Global Filter Button Standard
 * Referência visual: cápsulas arredondadas do L2Servera com símbolo circular + rótulo + contador opcional.
 */
export function GlobalFilterButton({
  label,
  symbol,
  active,
  count,
  tone = 'default',
  onClick,
  ariaLabel,
}: GlobalFilterButtonProps) {
  return (
    <button
      type="button"
      className={`kaos-filter-pill tone-${tone} ${active ? 'is-active' : ''}`}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {symbol !== undefined && (
        <span className="kaos-filter-pill-symbol" aria-hidden="true">
          {symbol}
        </span>
      )}
      <span className="kaos-filter-pill-label">{label}</span>
      {count !== undefined && <span className="kaos-filter-pill-count">{count}</span>}
    </button>
  )
}

export interface GlobalFilterGroupProps {
  ariaLabel: string
  children: ReactNode
  rightSlot?: ReactNode
  className?: string
}

export function GlobalFilterGroup({ ariaLabel, children, rightSlot, className = '' }: GlobalFilterGroupProps) {
  return (
    <div className={`kaos-filter-group ${className}`.trim()} role="group" aria-label={ariaLabel} data-standard="KAOS-Global-Filter-Button-Standard">
      <div className="kaos-filter-group-pills">{children}</div>
      {rightSlot && <div className="kaos-filter-group-right">{rightSlot}</div>}
    </div>
  )
}
