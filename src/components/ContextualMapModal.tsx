import { useEffect, useRef } from 'react'
import { KaosInteractiveMap } from './KaosInteractiveMap'
import type { MapLayerId } from '../lib/mapEngine'
import { ShareTriggerButton } from './ShareTriggerButton'

export interface ContextualMapModalProps {
  open: boolean
  title: string
  subtitle?: string
  entitySlug?: string
  layers?: MapLayerId[]
  fullMapHref?: string
  onClose: () => void
  onNavigate?: (to: string) => void
}

export function ContextualMapModal({
  open,
  title,
  subtitle,
  entitySlug,
  layers,
  fullMapHref,
  onClose,
  onNavigate,
}: ContextualMapModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeBtnRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="kaos-map-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kaos-contextual-map-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-map-modal-shell">
        <div className="kaos-map-modal-head">
          <div>
            <h2 id="kaos-contextual-map-title">{title}</h2>
            {subtitle && <p className="window-note" style={{ margin: '2px 0 0' }}>{subtitle}</p>}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {fullMapHref && onNavigate && (
              <button
                type="button"
                className="pill"
                onClick={() => {
                  onClose()
                  onNavigate(fullMapHref)
                }}
              >
                Abrir Mapa Mundial ↗
              </button>
            )}
            <ShareTriggerButton
              compact
              context={{
                entityType: 'map',
                entityId: entitySlug || 'aden-interlude',
                title,
                description: subtitle || `${title} — Mapa Interativo de Aden (Lineage II Interlude C6)`,
                canonicalPath: fullMapHref || (entitySlug ? `/map/${entitySlug}` : '/map'),
                iconPath: '/assets/maps/aden-interlude.jpg',
                highlights: [
                  entitySlug ? `Entidade: ${entitySlug}` : 'Aden Interlude C6',
                  layers?.length ? `Camadas: ${layers.join(', ')}` : 'Mapa Calibrado',
                ],
              }}
            />
            <button
              ref={closeBtnRef}
              type="button"
              className="pill is-active"
              aria-label="Fechar mapa contextual"
              onClick={onClose}
            >
              Fechar ✕
            </button>
          </div>
        </div>
        <div className="kaos-map-modal-body">
          <KaosInteractiveMap
            initialEntitySlug={entitySlug}
            initialLayers={layers}
            compact
            onNavigate={(to) => {
              onClose()
              onNavigate?.(to)
            }}
          />
        </div>
      </div>
    </div>
  )
}
