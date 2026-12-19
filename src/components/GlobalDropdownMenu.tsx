import { useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface GlobalDropdownItem {
  id: string
  label: string
  desc?: string
  icon?: ReactNode
  active?: boolean
  locked?: boolean
  onSelect: () => void
}

interface GlobalDropdownMenuProps {
  ariaLabel: string
  items: GlobalDropdownItem[]
  align?: 'start' | 'end'
  lockTooltip: string
  onClose?: () => void
  dropdownId?: string
}

export function GlobalDropdownMenu({
  ariaLabel,
  items,
  align = 'start',
  lockTooltip,
  onClose,
  dropdownId,
}: GlobalDropdownMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = menuRef.current ? [...menuRef.current.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')] : []
    if (buttons.length === 0) return
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      buttons[(idx + 1 + buttons.length) % buttons.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      buttons[(idx - 1 + buttons.length) % buttons.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      buttons[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      buttons[buttons.length - 1]?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose?.()
    }
  }

  return (
    <div
      ref={menuRef}
      className={`intent-dropdown kaos-dropdown-menu ${align === 'end' ? 'is-align-end' : ''}`}
      role="menu"
      aria-label={ariaLabel}
      data-dropdown-id={dropdownId}
      onKeyDown={handleKeyDown}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          className={`kaos-dropdown-item ${item.active ? 'is-active' : ''}`}
          onClick={item.onSelect}
        >
          {item.icon && <span className="kaos-dropdown-icon">{item.icon}</span>}
          <span className="kaos-dropdown-copy">
            <strong className="kaos-dropdown-title">{item.label}</strong>
            {item.desc && <small className="kaos-dropdown-desc">{item.desc}</small>}
          </span>
          {item.locked && (
            <span
              className="kaos-dropdown-lock"
              title={lockTooltip}
              aria-label={lockTooltip}
              role="img"
            >
              <svg
                viewBox="0 0 20 20"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="4" y="9" width="12" height="8" rx="2" />
                <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
              </svg>
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
