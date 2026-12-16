import type { ReactNode } from 'react'

export type FormNoticeTone = 'error' | 'success' | 'info'

export interface FormValidationResult {
  valid: boolean
  message?: string
}

export function sanitizePlainText(raw: string, maxLen = 2000): string {
  return String(raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLen)
}

export function validateRequired(value: string, errorMessage: string): FormValidationResult {
  const clean = value.trim()
  if (!clean) return { valid: false, message: errorMessage }
  return { valid: true }
}

export function validateLength(
  value: string,
  min: number,
  max: number,
  tooShortMsg: string,
  tooLongMsg: string,
): FormValidationResult {
  const len = value.trim().length
  if (len < min) return { valid: false, message: tooShortMsg }
  if (len > max) return { valid: false, message: tooLongMsg }
  return { valid: true }
}

export function validateSafeUrl(value: string, errorMessage: string): FormValidationResult {
  const clean = value.trim()
  if (!clean) return { valid: true }
  try {
    const parsed = new URL(clean)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return { valid: true }
  } catch {
    // invalid url
  }
  return { valid: false, message: errorMessage }
}

export function GlobalFormValidation({
  tone,
  message,
  children,
}: {
  tone: FormNoticeTone
  message?: string | null
  children?: ReactNode
}) {
  if (!message && !children) return null
  return (
    <div
      className={`kaos-gf-notice kaos-gf-notice--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      {message || children}
    </div>
  )
}
