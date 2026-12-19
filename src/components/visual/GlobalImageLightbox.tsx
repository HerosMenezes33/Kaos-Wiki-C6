/**
 * KAOS Global Image Lightbox Viewer (Section 19)
 * Centered full-aspect viewer with Zoom (+/- / wheel / reset), Drag-to-Pan when zoomed,
 * Previous/Next gallery navigation (buttons + keyboard arrows), ESC close, and mobile support.
 * Strictly separated from decorative LocationBackdrop banners.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface LightboxImageItem {
  src: string
  alt: string
  caption?: string
}

export interface GlobalImageLightboxProps {
  images: LightboxImageItem[]
  activeIndex: number
  onChangeIndex: (nextIndex: number) => void
  onClose: () => void
}

export function GlobalImageLightbox({
  images,
  activeIndex,
  onChangeIndex,
  onClose,
}: GlobalImageLightboxProps) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const safeIndex = Math.max(0, Math.min(images.length - 1, activeIndex))
  const current = images[safeIndex]

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  useEffect(() => {
    resetView()
  }, [safeIndex, resetView])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        onClose()
      } else if (ev.key === 'ArrowRight' && images.length > 1) {
        ev.preventDefault()
        onChangeIndex((safeIndex + 1) % images.length)
      } else if (ev.key === 'ArrowLeft' && images.length > 1) {
        ev.preventDefault()
        onChangeIndex((safeIndex - 1 + images.length) % images.length)
      } else if (ev.key === '+' || ev.key === '=') {
        setZoom((z) => Math.min(3.5, Number((z + 0.35).toFixed(2))))
      } else if (ev.key === '-') {
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.35).toFixed(2)))
          if (next === 1) setPan({ x: 0, y: 0 })
          return next
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onChangeIndex, safeIndex, images.length])

  if (!current) return null

  const onPointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return
    if ((e.target as HTMLElement).closest('button')) return
    setDragging(true)
    dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragRef.current) return
    setPan({
      x: dragRef.current.panX + (e.clientX - dragRef.current.x),
      y: dragRef.current.panY + (e.clientY - dragRef.current.y),
    })
  }

  const onPointerUp = () => {
    setDragging(false)
    dragRef.current = null
  }

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.25 : -0.25
    setZoom((z) => {
      const next = Math.max(1, Math.min(3.5, Number((z + delta).toFixed(2))))
      if (next === 1) setPan({ x: 0, y: 0 })
      return next
    })
  }

  return (
    <div
      className="kaos-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={current.caption || current.alt}
      data-testid="global-image-lightbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-lightbox-shell" onClick={(e) => e.stopPropagation()}>
        <header className="kaos-lightbox-toolbar">
          <div className="kaos-lightbox-title">
            <strong>{current.caption || current.alt}</strong>
            {images.length > 1 && (
              <span className="mini-tag" data-testid="lightbox-counter">
                {safeIndex + 1} / {images.length}
              </span>
            )}
          </div>
          <div className="kaos-lightbox-controls">
            <button
              type="button"
              className="pill"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.35).toFixed(2)))
                  if (next === 1) setPan({ x: 0, y: 0 })
                  return next
                })
              }
              aria-label="Diminuir zoom"
              data-testid="lightbox-zoom-out"
            >
              −
            </button>
            <span className="kaos-lightbox-zoom-pct">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="pill"
              onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.35).toFixed(2))))}
              aria-label="Aumentar zoom"
              data-testid="lightbox-zoom-in"
            >
              +
            </button>
            {zoom > 1 && (
              <button type="button" className="pill" onClick={resetView} data-testid="lightbox-zoom-reset">
                100%
              </button>
            )}
            <button
              ref={closeRef}
              type="button"
              className="pill is-active"
              onClick={onClose}
              aria-label="Fechar visualizador"
              data-testid="lightbox-close"
            >
              Fechar ✕
            </button>
          </div>
        </header>

        <div
          className={`kaos-lightbox-stage ${zoom > 1 ? 'is-zoomed' : ''} ${dragging ? 'is-dragging' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
        >
          {images.length > 1 && (
            <button
              type="button"
              className="kaos-lightbox-nav is-prev"
              aria-label="Imagem anterior"
              data-testid="lightbox-prev"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChangeIndex((safeIndex - 1 + images.length) % images.length)}
            >
              ‹
            </button>
          )}

          <img
            src={current.src}
            alt={current.alt}
            draggable={false}
            className="kaos-lightbox-img"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          />

          {images.length > 1 && (
            <button
              type="button"
              className="kaos-lightbox-nav is-next"
              aria-label="Próxima imagem"
              data-testid="lightbox-next"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChangeIndex((safeIndex + 1) % images.length)}
            >
              ›
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
