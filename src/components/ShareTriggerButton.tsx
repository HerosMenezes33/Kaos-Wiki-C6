import { lazy, Suspense, useState } from 'react'
import { useI18n } from '../lib/i18nContext'
import type { ShareContextInput } from '../lib/shareEmbedEngine'

const ShareEmbedModal = lazy(() =>
  import('./ShareEmbedModal').then((m) => ({ default: m.ShareEmbedModal })),
)

interface ShareTriggerButtonProps {
  context: Omit<ShareContextInput, 'locale' | 'theme'> & {
    locale?: ShareContextInput['locale']
    theme?: ShareContextInput['theme']
  }
  compact?: boolean
  className?: string
}

export function ShareTriggerButton({ context, compact = false, className = '' }: ShareTriggerButtonProps) {
  const { locale } = useI18n()
  const [open, setOpen] = useState(false)

  const label = locale.startsWith('en')
    ? 'Share'
    : locale.startsWith('ru')
      ? 'Поделиться'
      : locale.startsWith('es')
        ? 'Compartir'
        : 'Compartilhar'

  const resolvedTheme: 'dark' | 'light' =
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'

  const fullContext: ShareContextInput = {
    ...context,
    locale: context.locale ?? (locale as ShareContextInput['locale']),
    theme: context.theme ?? resolvedTheme,
  }

  return (
    <>
      <button
        type="button"
        className={`kaos-share-trigger-btn ${compact ? 'is-compact' : ''} ${className}`.trim()}
        aria-label={label}
        title={label}
        data-testid="kaos-share-trigger"
        onClick={() => setOpen(true)}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
        <span>{label}</span>
      </button>

      {open && (
        <Suspense fallback={null}>
          <ShareEmbedModal open={open} context={fullContext} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
