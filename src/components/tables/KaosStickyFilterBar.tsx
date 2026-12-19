import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export interface KaosStickyFilterBarProps {
  /** Accessible label for the sticky category filter region. */
  ariaLabel: string
  /** Optional extra CSS class appended to .kaos-filter-bar-unified. */
  className?: string
  /** Optional test ID for automated scroll auditing (KAOS Sentinel). */
  testId?: string
  children: ReactNode
}

/**
 * Shared sticky filter bar standardized from /encyclopedia (.kaos-filter-bar-unified).
 * Dynamically tracks the real height and sticky state of <header class="site-header">
 * across desktop and mobile viewports so category filters stay pinned below the header
 * without ever overlapping it or the table content below.
 */
export function KaosStickyFilterBar({
  ariaLabel,
  className = '',
  testId = 'kaos-sticky-filter-bar',
  children,
}: KaosStickyFilterBarProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const [headerOffset, setHeaderOffset] = useState<number>(62)
  const [isStuck, setIsStuck] = useState<boolean>(false)

  useEffect(() => {
    const header = document.querySelector<HTMLElement>('header.site-header')
    if (!header) return

    const updateOffset = () => {
      const style = window.getComputedStyle(header)
      const isPinnedHeader = style.position === 'sticky' || style.position === 'fixed'
      if (!isPinnedHeader) {
        setHeaderOffset(6)
        return
      }
      const h = Math.ceil(header.getBoundingClientRect().height)
      setHeaderOffset(Math.max(48, h + 4))
    }

    updateOffset()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateOffset) : null
    ro?.observe(header)
    window.addEventListener('resize', updateOffset)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updateOffset)
    }
  }, [])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        setIsStuck(!entry.isIntersecting && entry.boundingClientRect.top < headerOffset)
      },
      {
        rootMargin: `-${headerOffset}px 0px 0px 0px`,
        threshold: [0, 1],
      },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [headerOffset])

  const style = {
    '--kaos-sticky-header-offset': `${headerOffset}px`,
  } as CSSProperties

  return (
    <>
      <div ref={sentinelRef} className="kaos-sticky-filter-sentinel" aria-hidden="true" />
      <div
        className={`kaos-filter-bar-unified${isStuck ? ' is-stuck' : ''}${className ? ` ${className}` : ''}`}
        role="region"
        aria-label={ariaLabel}
        data-testid={testId}
        data-sticky-filter-bar="true"
        data-stuck={isStuck ? 'true' : 'false'}
        style={style}
      >
        {children}
      </div>
    </>
  )
}
