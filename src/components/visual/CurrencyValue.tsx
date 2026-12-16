import { ItemIcon } from './KaosVisualKit'

export type CurrencyKind = 'adena' | 'ancient-adena'
export type CurrencyTone = 'neutral' | 'profit' | 'loss' | 'muted'

export const CURRENCY_META: Record<
  CurrencyKind,
  { itemId: number; iconKey: string; name: Record<'pt' | 'en' | 'ru' | 'es', string> }
> = {
  adena: {
    itemId: 57,
    iconKey: 'etc_adena_i00.png',
    name: { pt: 'Adena', en: 'Adena', ru: 'Адена', es: 'Adena' },
  },
  'ancient-adena': {
    itemId: 5575,
    iconKey: 'etc_ancient_adena_i00.png',
    name: { pt: 'Ancient Adena', en: 'Ancient Adena', ru: 'Древняя Адена', es: 'Ancient Adena' },
  },
}

function resolveLangKey(locale: string): 'pt' | 'en' | 'ru' | 'es' {
  const low = (locale || 'pt-BR').toLowerCase()
  if (low.startsWith('en')) return 'en'
  if (low.startsWith('ru')) return 'ru'
  if (low.startsWith('es')) return 'es'
  return 'pt'
}

/**
 * Formats Lineage II Interlude C6 monetary values using player-familiar notation:
 * 1k = 1.000 · 1kk = 1.000.000 · 1kkk = 1.000.000.000
 * Full exact precision is always preserved for calculations and shown in tooltip.
 */
export function formatL2CurrencyCompact(value: number, locale = 'pt-BR'): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  const fmt = (n: number, suffix: string) => {
    const rounded = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10
    const text = Number.isInteger(rounded)
      ? rounded.toLocaleString(locale)
      : rounded.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    return `${sign}${text}${suffix}`
  }
  if (abs >= 1_000_000_000) return fmt(abs / 1_000_000_000, 'kkk')
  if (abs >= 1_000_000) return fmt(abs / 1_000_000, 'kk')
  if (abs >= 10_000) return fmt(abs / 1_000, 'k')
  return `${sign}${Math.round(abs).toLocaleString(locale)}`
}

export interface CurrencyValueProps {
  amount: number | null | undefined
  currency?: CurrencyKind
  locale?: string
  /** Compact player notation (1k, 1kk, 1kkk) with exact value in tooltip. Default true. */
  compact?: boolean
  /** Explicit sign prefix (+ / -) for net profit/loss deltas */
  signed?: boolean
  /** Semantic color: neutral (gold), profit (green), loss (red), muted (unavailable) */
  tone?: CurrencyTone
  iconSize?: number
  unavailableLabel?: string
  prefix?: string
  className?: string
}

/**
 * KAOS Global Monetary Component (Design System Part D — Sections 14–17):
 * - Always renders the original Interlude C6 currency icon (Adena #57 / Ancient Adena #5575).
 * - Never displays a missing/unknown quote as 0.
 * - Preserves full exact value in tooltip while displaying clean k/kk/kkk notation.
 */
export function CurrencyValue({
  amount,
  currency = 'adena',
  locale = 'pt-BR',
  compact = true,
  signed = false,
  tone,
  iconSize = 18,
  unavailableLabel = '—',
  prefix,
  className = '',
}: CurrencyValueProps) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return (
      <span className={`kaos-currency is-muted ${className}`.trim()} data-currency={currency} data-state="unavailable">
        {unavailableLabel}
      </span>
    )
  }

  const meta = CURRENCY_META[currency]
  const langKey = resolveLangKey(locale)
  const currencyName = meta.name[langKey]
  const resolvedTone: CurrencyTone =
    tone ?? (signed ? (amount > 0 ? 'profit' : amount < 0 ? 'loss' : 'neutral') : 'neutral')

  const signPrefix = signed ? (amount > 0 ? '+' : amount < 0 ? '-' : '') : amount < 0 ? '-' : ''
  const absVal = Math.abs(amount)
  const displayStr = compact
    ? `${signPrefix}${formatL2CurrencyCompact(absVal, locale)}`
    : `${signPrefix}${Math.round(absVal).toLocaleString(locale)}`
  const exactStr = `${signPrefix}${Math.round(absVal).toLocaleString(locale)} ${currencyName}`

  return (
    <span
      className={`kaos-currency is-${resolvedTone} ${className}`.trim()}
      title={prefix ? `${prefix}: ${exactStr}` : exactStr}
      data-currency={currency}
      data-exact-amount={Math.round(amount)}
    >
      <ItemIcon
        entityKind="item"
        canonicalId={meta.itemId}
        iconKey={meta.iconKey}
        name={currencyName}
        size={iconSize}
        decorative
      />
      <strong className="kaos-currency-num">{displayStr}</strong>
    </span>
  )
}
