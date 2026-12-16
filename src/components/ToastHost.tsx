import { useToast } from '../lib/toastContext'

interface ToastHostProps {
  onNavigate: (to: string) => void
}

export function ToastHost({ onNavigate }: ToastHostProps) {
  const { toasts, dismissToast, pauseToast, resumeToast } = useToast()

  return (
    <div
      className="kaos-toast-region"
      role="region"
      aria-label="Notificações rápidas"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`kaos-toast tone-${toast.tone}`}
          role="status"
          onMouseEnter={() => pauseToast(toast.id)}
          onMouseLeave={() => resumeToast(toast.id)}
          onFocus={() => pauseToast(toast.id)}
          onBlur={() => resumeToast(toast.id)}
        >
          <span className="kaos-toast-icon" aria-hidden="true">
            {toast.tone === 'success' ? '✓' : toast.tone === 'warning' ? '!' : toast.tone === 'error' ? '✕' : '◆'}
          </span>
          <span className="kaos-toast-msg">{toast.message}</span>
          {toast.route && toast.actionLabel && (
            <button
              type="button"
              className="kaos-toast-action"
              onClick={() => {
                onNavigate(toast.route!)
                dismissToast(toast.id)
              }}
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            className="kaos-toast-close"
            aria-label="Fechar aviso"
            onClick={() => dismissToast(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
