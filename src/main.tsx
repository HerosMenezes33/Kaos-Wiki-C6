import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { I18nProvider } from './lib/i18nContext'
import { ToastProvider } from './lib/toastContext'
import './styles.css'
import './styles/kaos-global-form.css'
import './styles/kaos-navigation.css'
import './styles/kaos-content-container.css'

// Collect only on the public production Wiki; never send query strings or private routes.
const telemetryEnabled = import.meta.env.PROD && window.location.hostname === 'wiki.kaoshub.com.br'
function sanitizeTelemetry<T extends { url: string }>(event: T): T | null {
  try {
    const url = new URL(event.url, window.location.origin)
    if (url.origin !== window.location.origin || /^\/(?:api|auth|admin|profile|account|player-hub|companion|members|settings|workspace|clan)(?:\/|$)/i.test(url.pathname)) return null
    url.search = ''
    url.hash = ''
    return { ...event, url: url.toString() }
  } catch {
    return null
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        <ToastProvider>
          <App />
          {telemetryEnabled && (
            <>
              <Analytics beforeSend={sanitizeTelemetry} />
              <SpeedInsights beforeSend={sanitizeTelemetry} />
            </>
          )}
        </ToastProvider>
      </I18nProvider>
    </ErrorBoundary>
  </StrictMode>,
)
