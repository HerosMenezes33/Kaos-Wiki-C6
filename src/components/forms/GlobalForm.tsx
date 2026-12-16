import type { FormHTMLAttributes, ReactNode } from 'react'
import { GlobalFormValidation, type FormNoticeTone } from './GlobalFormValidation'

export interface GlobalFormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'title'> {
  title?: string
  eyebrow?: string
  subtitle?: string
  variant?: 'panel' | 'compact' | 'frameless'
  submitting?: boolean
  notice?: { tone: FormNoticeTone; text: string } | null
  honeypotName?: string
  children: ReactNode
}

export function GlobalForm({
  title,
  eyebrow,
  subtitle,
  variant = 'panel',
  submitting = false,
  notice = null,
  honeypotName = 'kaosHp',
  className = '',
  children,
  ...formProps
}: GlobalFormProps) {
  const panelClass =
    variant === 'frameless'
      ? 'kaos-gf-panel--frameless'
      : variant === 'compact'
        ? 'kaos-gf-panel kaos-gf-panel--compact'
        : 'kaos-gf-panel'

  return (
    <div className={`${panelClass} ${className}`.trim()}>
      {(eyebrow || title || subtitle) && (
        <div className="kaos-gf-header">
          {eyebrow && <p className="kaos-gf-eyebrow">{eyebrow}</p>}
          {title && <h3 className="kaos-gf-title">{title}</h3>}
          {subtitle && <p className="kaos-gf-subtitle">{subtitle}</p>}
        </div>
      )}

      <form className="kaos-gf-form" noValidate {...formProps}>
        {honeypotName && (
          <input
            type="text"
            name={honeypotName}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="kaos-gf-hp"
            defaultValue=""
          />
        )}
        <fieldset className="kaos-gf-fieldset" disabled={submitting}>
          {children}
        </fieldset>
        {notice && <GlobalFormValidation tone={notice.tone} message={notice.text} />}
      </form>
    </div>
  )
}
