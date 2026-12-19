import { Fragment, type ReactNode } from 'react'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'

export type BaseAttributeKey = 'CON' | 'DEX' | 'INT' | 'MEN' | 'STR' | 'WIT'

export interface BaseAttributeMeta {
  key: BaseAttributeKey
  path: string
  names: Record<ShortLang, string>
  accent: string
}

export const BASE_ATTRIBUTE_KEYS: BaseAttributeKey[] = ['STR', 'DEX', 'CON', 'INT', 'WIT', 'MEN']

export const BASE_ATTRIBUTE_ASSETS: Record<BaseAttributeKey, BaseAttributeMeta> = {
  CON: {
    key: 'CON',
    path: '/assets/attributes/statbonus_con.png',
    names: { pt: 'Constituição (CON)', en: 'Constitution (CON)', ru: 'Выносливость (CON)', es: 'Constitución (CON)' },
    accent: '#ef4444',
  },
  DEX: {
    key: 'DEX',
    path: '/assets/attributes/statbonus_dex.png',
    names: { pt: 'Destreza (DEX)', en: 'Dexterity (DEX)', ru: 'Ловкость (DEX)', es: 'Destreza (DEX)' },
    accent: '#22c55e',
  },
  INT: {
    key: 'INT',
    path: '/assets/attributes/statbonus_int.png',
    names: { pt: 'Inteligência (INT)', en: 'Intelligence (INT)', ru: 'Интеллект (INT)', es: 'Inteligencia (INT)' },
    accent: '#a855f7',
  },
  MEN: {
    key: 'MEN',
    path: '/assets/attributes/statbonus_men.png',
    names: { pt: 'Mentalidade (MEN)', en: 'Mentality (MEN)', ru: 'Дух (MEN)', es: 'Mentalidad (MEN)' },
    accent: '#3b82f6',
  },
  STR: {
    key: 'STR',
    path: '/assets/attributes/statbonus_str.png',
    names: { pt: 'Força (STR)', en: 'Strength (STR)', ru: 'Сила (STR)', es: 'Fuerza (STR)' },
    accent: '#94a3b8',
  },
  WIT: {
    key: 'WIT',
    path: '/assets/attributes/statbonus_wit.png',
    names: { pt: 'Sabedoria (WIT)', en: 'Wit (WIT)', ru: 'Мудрость (WIT)', es: 'Sabiduría (WIT)' },
    accent: '#eab308',
  },
}

export function normalizeBaseAttribute(raw?: string | null): BaseAttributeKey | null {
  if (!raw) return null
  const up = raw.trim().toUpperCase()
  if (up === 'CON' || up === 'DEX' || up === 'INT' || up === 'MEN' || up === 'STR' || up === 'WIT') {
    return up
  }
  return null
}

export interface AttributeIconProps {
  stat: BaseAttributeKey
  size?: number
  locale?: string
  decorative?: boolean
  className?: string
  title?: string
}

/**
 * Renders the official Interlude C6 HD attribute icon (CON, DEX, INT, MEN, STR, WIT).
 */
export function AttributeIcon({
  stat,
  size = 20,
  locale = 'pt-BR',
  decorative = false,
  className = '',
  title,
}: AttributeIconProps) {
  const meta = BASE_ATTRIBUTE_ASSETS[stat]
  const lang = resolveShortLang(locale)
  const fullName = meta.names[lang]

  return (
    <img
      src={meta.path}
      alt={decorative ? '' : stat}
      aria-hidden={decorative ? true : undefined}
      title={title ?? fullName}
      width={size}
      height={size}
      className={`kaos-attr-icon is-${stat.toLowerCase()} ${className}`.trim()}
      data-attribute-icon={stat}
      loading="lazy"
      decoding="async"
    />
  )
}

export interface AttributeBadgeProps {
  stat: BaseAttributeKey
  value?: number | string | null
  /** Show explicit + sign for positive numeric values (e.g., +2, -1) */
  signed?: boolean
  size?: number
  locale?: string
  /** Whether to show text code (STR) next to the icon. Default true for clarity & accessibility. */
  showCode?: boolean
  /** Optional suffix after value (e.g. "(+4)") */
  suffix?: string
  className?: string
}

/**
 * Global reusable AttributeBadge component (KAOS Design System):
 * Always displays the official HD attribute icon + preserved numeric values, signs (+ / -),
 * and semantic bonus (positive) / penalty (negative) colors.
 */
export function AttributeBadge({
  stat,
  value,
  signed = false,
  size = 20,
  locale = 'pt-BR',
  showCode = true,
  suffix,
  className = '',
}: AttributeBadgeProps) {
  const meta = BASE_ATTRIBUTE_ASSETS[stat]
  const lang = resolveShortLang(locale)
  const fullName = meta.names[lang]

  let tone: 'neutral' | 'positive' | 'negative' = 'neutral'
  let formattedVal = ''

  if (typeof value === 'number' && Number.isFinite(value)) {
    if (signed) {
      if (value > 0) {
        tone = 'positive'
        formattedVal = `+${value}`
      } else if (value < 0) {
        tone = 'negative'
        formattedVal = `${value}`
      } else {
        formattedVal = '0'
      }
    } else {
      formattedVal = String(value)
    }
  } else if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim()
    formattedVal = trimmed
    if (trimmed.startsWith('+')) tone = 'positive'
    else if (trimmed.startsWith('-') || trimmed.startsWith('−')) tone = 'negative'
  }

  return (
    <span
      className={`kaos-attr-badge is-${stat.toLowerCase()} tone-${tone} ${className}`.trim()}
      data-attribute={stat}
      data-tone={tone}
      title={formattedVal ? `${fullName}: ${formattedVal}${suffix ? ` ${suffix}` : ''}` : fullName}
    >
      <AttributeIcon stat={stat} size={size} locale={locale} decorative />
      {showCode ? <span className="kaos-attr-code">{stat}</span> : <span className="sr-only">{stat}</span>}
      {formattedVal ? <strong className="kaos-attr-val">{formattedVal}</strong> : null}
      {suffix ? <span className="kaos-attr-suffix">{suffix}</span> : null}
    </span>
  )
}

/**
 * Matches base attribute tokens with optional signed numeric values or standalone mentions:
 * Examples:
 * - "STR+2", "DEX -2", "CON+1", "WIT +1", "MEN-2", "INT+3"
 * - "+2 STR", "-1 CON"
 * - Standalone "STR", "DEX", "CON", "INT", "WIT", "MEN"
 * Never breaks inside longer words (e.g. "INTERVAL", "CONTENT", "MENTAL", "STRING", "WITH", "INDEX").
 */
const ATTR_TOKEN_RE =
  /(?<![A-Za-z0-9_])(?:([+-−]\s*\d+(?:\.\d+)?%?)\s*(STR|DEX|CON|INT|WIT|MEN)|(STR|DEX|CON|INT|WIT|MEN)(?:\s*([+-−]\s*\d+(?:\.\d+)?%?))?)(?![A-Za-z0-9_])/g

export interface RichAttributeTextProps {
  text: string
  iconSize?: number
  locale?: string
  className?: string
}

/**
 * Enhances any bonus, formula, dye, armor set, skill or article string by rendering
 * the official HD attribute icon inline alongside STR/DEX/CON/INT/WIT/MEN while
 * preserving 100% of original numeric values, +/- signs, semantic colors, and formulas.
 */
export function RichAttributeText({
  text,
  iconSize = 18,
  locale = 'pt-BR',
  className = '',
}: RichAttributeTextProps) {
  if (!text) return null
  ATTR_TOKEN_RE.lastIndex = 0
  if (!ATTR_TOKEN_RE.test(text)) {
    return <span className={className || undefined}>{text}</span>
  }
  ATTR_TOKEN_RE.lastIndex = 0

  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let keyIdx = 0

  while ((match = ATTR_TOKEN_RE.exec(text)) !== null) {
    const start = match.index
    if (start > lastIndex) {
      nodes.push(<Fragment key={`t-${keyIdx++}`}>{text.slice(lastIndex, start)}</Fragment>)
    }

    const preVal = match[1]?.replace(/\s+/g, '') ?? ''
    const statFromPre = match[2] as BaseAttributeKey | undefined
    const statFromPost = match[3] as BaseAttributeKey | undefined
    const postVal = match[4]?.replace(/\s+/g, '') ?? ''

    const stat = (statFromPre ?? statFromPost) as BaseAttributeKey
    const valStr = preVal || postVal
    const isPos = valStr.startsWith('+')
    const isNeg = valStr.startsWith('-') || valStr.startsWith('−')
    const tone = isPos ? 'positive' : isNeg ? 'negative' : 'neutral'

    nodes.push(
      <span
        key={`a-${keyIdx++}`}
        className={`kaos-attr-inline is-${stat.toLowerCase()} tone-${tone}`}
        data-attribute={stat}
      >
        <AttributeIcon stat={stat} size={iconSize} locale={locale} decorative />
        <span className="kaos-attr-inline-text">
          {preVal ? (
            <>
              <strong className="kaos-attr-val">{preVal}</strong> {stat}
            </>
          ) : (
            <>
              {stat}
              {postVal ? <strong className="kaos-attr-val">{postVal}</strong> : null}
            </>
          )}
        </span>
      </span>,
    )

    lastIndex = start + match[0].length
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`t-${keyIdx++}`}>{text.slice(lastIndex)}</Fragment>)
  }

  return <span className={`kaos-rich-attr-text ${className}`.trim()}>{nodes}</span>
}
