import { useEffect, useRef, useState } from 'react'
import type { LocaleCode } from '../lib/i18n'

interface HeaderFlagsProps {
  locale: LocaleCode
  onSelect: (next: LocaleCode) => void
}

const FLAG_ITEMS: Array<{ code: LocaleCode; short: string; nativeName: string; label: string }> = [
  { code: 'pt-BR', short: 'PT', nativeName: 'Português', label: 'PT — Português (Brasil)' },
  { code: 'en-US', short: 'EN', nativeName: 'English', label: 'EN — English (UK)' },
  { code: 'ru-RU', short: 'RU', nativeName: 'Русский', label: 'RU — Русский (Россия)' },
  { code: 'es-ES', short: 'ES', nativeName: 'Español', label: 'ES — Español (España)' },
]

function FlagSvg({ code }: { code: LocaleCode }) {
  if (code === 'en-US') {
    return (
      <svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true" className="kaos-flag-svg">
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#fff" strokeWidth="3.2" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
        <path d="M12 0V16M0 8H24" stroke="#fff" strokeWidth="5" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
      </svg>
    )
  }
  if (code === 'pt-BR') {
    return (
      <svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true" className="kaos-flag-svg">
        <rect width="24" height="16" fill="#009B3A" />
        <polygon points="12,2 22,8 12,14 2,8" fill="#FFDF00" />
        <circle cx="12" cy="8" r="3.4" fill="#002776" />
        <path d="M8.8 7.5C10.8 6.8 13.4 7.1 15.2 8.4" stroke="#fff" strokeWidth="0.9" fill="none" />
      </svg>
    )
  }
  if (code === 'ru-RU') {
    return (
      <svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true" className="kaos-flag-svg">
        <rect width="24" height="5.34" y="0" fill="#FFFFFF" />
        <rect width="24" height="5.34" y="5.33" fill="#0039A6" />
        <rect width="24" height="5.34" y="10.66" fill="#D52B1E" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true" className="kaos-flag-svg">
      <rect width="24" height="4" y="0" fill="#AA151B" />
      <rect width="24" height="8" y="4" fill="#F1BF00" />
      <rect width="24" height="4" y="12" fill="#AA151B" />
      <rect x="5" y="6" width="3" height="4" rx="0.5" fill="#AA151B" opacity="0.85" />
    </svg>
  )
}

export function HeaderFlags({ locale, onSelect }: HeaderFlagsProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const activeItem = FLAG_ITEMS.find((i) => i.code === locale) ?? FLAG_ITEMS[0]

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className="kaos-flag-dropdown-wrap" data-testid="kaos-lang-dropdown">
      <button
        type="button"
        className={`kaos-flag-trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={activeItem.label}
        title={activeItem.label}
        data-testid="kaos-lang-trigger"
        onClick={() => setOpen((v) => !v)}
      >
        <FlagSvg code={activeItem.code} />
        <span className="kaos-flag-code">{activeItem.short}</span>
        <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" className="kaos-flag-caret" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>

      {open && (
        <div className="kaos-flag-menu" role="listbox" aria-label="Selecionar idioma" data-testid="kaos-lang-menu">
          {FLAG_ITEMS.map((item) => {
            const active = item.code === locale
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                className={`kaos-flag-option ${active ? 'is-active' : ''}`}
                data-lang-option={item.code}
                onClick={() => {
                  onSelect(item.code)
                  setOpen(false)
                }}
              >
                <FlagSvg code={item.code} />
                <span className="kaos-flag-opt-name">{item.nativeName}</span>
                <span className="kaos-flag-opt-short">{item.short}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
