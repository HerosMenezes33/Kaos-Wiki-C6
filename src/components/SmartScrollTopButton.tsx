import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18nContext'

const LABELS = {
  pt: 'Voltar ao topo da página',
  en: 'Back to top',
  ru: 'Наверх',
  es: 'Volver arriba',
} as const

function resolveLang(locale: string): keyof typeof LABELS {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

/**
 * KAOS Global Smart Scroll — Back-to-Top button with live reading-progress fill.
 * Visual & functional reference: L2Servera `.sv-button-to-top` adapted to KAOS Wiki Design System.
 * Mounted once globally in App.tsx so every page automatically inherits the same behavior.
 */
export function SmartScrollTopButton() {
  const { locale } = useI18n()
  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let rafId = 0

    const update = () => {
      rafId = 0
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0
      const docHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      )
      const pct = Math.max(0, Math.min(100, Math.round((scrollTop / docHeight) * 100)))
      setVisible(scrollTop > 260)
      setProgress(pct)
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const label = LABELS[resolveLang(locale)]

  const handleClick = () => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      className={`kaos-smart-scroll-top ${visible ? 'is-visible' : ''}`}
      style={{ ['--kaos-scroll-p' as string]: `${progress}%` }}
      aria-label={`${label} (${progress}%)`}
      title={`${label} (${progress}%)`}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      data-testid="kaos-smart-scroll-top"
      data-scroll-progress={progress}
      onClick={handleClick}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5" />
        <path d="M5 12l7-7 7 7" />
      </svg>
    </button>
  )
}
