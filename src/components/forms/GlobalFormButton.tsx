import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type GlobalFormButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'

export interface GlobalFormButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GlobalFormButtonVariant
  size?: 'md' | 'sm'
  loading?: boolean
  loadingLabel?: string
  children: ReactNode
}

export function GlobalFormButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  disabled,
  className = '',
  type = 'submit',
  children,
  ...btnProps
}: GlobalFormButtonProps) {
  const sizeCls = size === 'sm' ? 'kaos-gf-btn--sm' : ''
  return (
    <button
      type={type}
      className={`kaos-gf-btn kaos-gf-btn--${variant} ${sizeCls} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...btnProps}
    >
      {loading ? loadingLabel || children : children}
    </button>
  )
}
