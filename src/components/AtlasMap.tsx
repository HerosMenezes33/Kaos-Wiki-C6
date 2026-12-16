import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import type { Recipe } from '../types'

interface SpawnFocus {
  x: number
  y: number
  zoom: number
}

export function AtlasMap({ recipe }: { recipe: Recipe }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const spawnImageRef = useRef<HTMLImageElement>(null)
  const dragRef = useRef<{ originX: number; originY: number; startX: number; startY: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)
  const spawnFocusRef = useRef<SpawnFocus | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [assetError, setAssetError] = useState(false)
  const [hasSpawnFocus, setHasSpawnFocus] = useState(false)

  const reset = useCallback(() => {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }, [])

  const focusSpawn = useCallback(() => {
    const focus = spawnFocusRef.current
    const viewport = viewportRef.current
    if (!focus || !viewport) return
    const { width, height } = viewport.getBoundingClientRect()
    const limitX = width * (focus.zoom - 1) / 2
    const limitY = height * (focus.zoom - 1) / 2
    setZoom(focus.zoom)
    setOffset({
      x: Math.max(-limitX, Math.min(limitX, (0.5 - focus.x) * width * focus.zoom)),
      y: Math.max(-limitY, Math.min(limitY, (0.5 - focus.y) * height * focus.zoom)),
    })
  }, [])

  const findSpawnFocus = useCallback((image: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    const sampleScale = Math.min(1, 180 / image.naturalWidth)
    canvas.width = Math.max(1, Math.round(image.naturalWidth * sampleScale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * sampleScale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context || !canvas.width || !canvas.height) return
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    let minX = canvas.width
    let minY = canvas.height
    let maxX = -1
    let maxY = -1

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const index = (y * canvas.width + x) * 4
        const red = pixels[index]
        const green = pixels[index + 1]
        const blue = pixels[index + 2]
        const alpha = pixels[index + 3]
        const isSpawnMarker = alpha > 80 && red > 165 && green > 120 && blue < 125 && red > blue * 1.5
        if (!isSpawnMarker) continue
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }

    if (maxX < 0 || maxY < 0) return
    const spanX = Math.max((maxX - minX) / canvas.width, 0.08)
    const spanY = Math.max((maxY - minY) / canvas.height, 0.08)
    spawnFocusRef.current = {
      x: ((minX + maxX) / 2) / canvas.width,
      y: ((minY + maxY) / 2) / canvas.height,
      zoom: Math.min(5, Math.max(1.8, Math.min(0.62 / spanX, 0.62 / spanY))),
    }
    setHasSpawnFocus(true)
  }, [])

  useEffect(() => {
    spawnFocusRef.current = null
    setHasSpawnFocus(false)
    setAssetError(false)
    reset()
    const image = spawnImageRef.current
    if (image?.complete && image.naturalWidth) requestAnimationFrame(() => findSpawnFocus(image))
  }, [recipe.monsterId, findSpawnFocus, reset])

  const changeZoom = (next: number) => {
    const safe = Math.max(1, Math.min(5, Math.round(next * 100) / 100))
    setZoom(safe)
    if (safe === 1) {
      setOffset({ x: 0, y: 0 })
    } else if (viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect()
      const limitX = rect.width * (safe - 1) / 2
      const limitY = rect.height * (safe - 1) / 2
      setOffset((current) => ({
        x: Math.max(-limitX, Math.min(limitX, current.x)),
        y: Math.max(-limitY, Math.min(limitY, current.y)),
      }))
    }
  }

  const zoomAtPoint = (clientX: number, clientY: number, delta: number = 1) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const rect = viewport.getBoundingClientRect()
    const nextZoom = Math.max(1, Math.min(5, Math.round((zoom + delta) * 100) / 100))
    if (nextZoom === zoom) return
    if (nextZoom === 1) {
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      return
    }
    const centerX = rect.width / 2
    const centerY = rect.height / 2
    const localX = clientX - rect.left
    const localY = clientY - rect.top
    const contentX = (localX - centerX - offset.x) / zoom + centerX
    const contentY = (localY - centerY - offset.y) / zoom + centerY
    const limitX = rect.width * (nextZoom - 1) / 2
    const limitY = rect.height * (nextZoom - 1) / 2
    setZoom(nextZoom)
    setOffset({
      x: Math.max(-limitX, Math.min(limitX, (centerX - contentX) * nextZoom)),
      y: Math.max(-limitY, Math.min(limitY, (centerY - contentY) * nextZoom)),
    })
  }

  const onMapClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    zoomAtPoint(event.clientX, event.clientY, event.shiftKey ? -1 : 1)
  }

  const onMapContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    zoomAtPoint(event.clientX, event.clientY, -1)
  }

  const onMapWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault()
    zoomAtPoint(event.clientX, event.clientY, event.deltaY < 0 ? 0.5 : -0.5)
  }

  const onMapKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, event.shiftKey ? -1 : 1)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    suppressClickRef.current = false
    dragRef.current = {
      originX: event.clientX - offset.x,
      originY: event.clientY - offset.y,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    }
    if (zoom > 1) event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    if (Math.abs(event.clientX - dragRef.current.startX) > 4 || Math.abs(event.clientY - dragRef.current.startY) > 4) dragRef.current.moved = true
    if (zoom === 1) return
    const limitX = event.currentTarget.clientWidth * (zoom - 1) / 2
    const limitY = event.currentTarget.clientHeight * (zoom - 1) / 2
    setOffset({
      x: Math.max(-limitX, Math.min(limitX, event.clientX - dragRef.current.originX)),
      y: Math.max(-limitY, Math.min(limitY, event.clientY - dragRef.current.originY)),
    })
  }

  const leaveDrag = () => {
    suppressClickRef.current = Boolean(dragRef.current?.moved)
    dragRef.current = null
  }

  const toggleFullscreen = async () => {
    const viewport = viewportRef.current
    if (!viewport) return
    if (document.fullscreenElement) await document.exitFullscreen()
    else await viewport.requestFullscreen()
  }

  return (
    <section aria-label={`Localização de ${recipe.monster}`}>
      <div className="atlas-tools">
        <span className="eyebrow">ADEN · INTERLUDE</span>
        <div className="atlas-zoom-group">
          <button type="button" aria-label="Diminuir zoom" onClick={() => changeZoom(zoom - 0.5)} disabled={zoom === 1}>−</button>
          <output aria-label="Nível de zoom">{Math.round(zoom * 100)}%</output>
          <button type="button" aria-label="Aumentar zoom" onClick={() => changeZoom(zoom + 0.5)} disabled={zoom === 5}>+</button>
        </div>
        <button type="button" className="btn-focus-drop" aria-label="Focar pontos de drop" onClick={focusSpawn} disabled={!hasSpawnFocus}>
          <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="8" cy="8" r="4.5" />
            <path d="M8 1.5V4M8 12v2.5M1.5 8H4M12 8h2.5" strokeLinecap="round" />
          </svg>
          Drop
        </button>
        <button type="button" aria-label="Mostrar visão geral" onClick={reset}>Geral</button>
        <button type="button" aria-label="Tela cheia" title="Tela cheia" onClick={() => void toggleFullscreen()}>⛶</button>
      </div>
      <div
        className={`atlas-view ${zoom > 1 ? 'is-zoomed' : ''}`}
        ref={viewportRef}
        role="button"
        tabIndex={0}
        aria-label={`Mapa de ${recipe.monster}. Clique, use a roda do mouse ou pressione Enter para aumentar; Shift ou clique direito para diminuir o zoom.`}
        onClick={onMapClick}
        onContextMenu={onMapContextMenu}
        onWheel={onMapWheel}
        onKeyDown={onMapKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={leaveDrag}
        onPointerCancel={leaveDrag}
      >
        <div className="atlas-layer" style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
          <img src="/assets/maps/aden-interlude.jpg" alt="Mapa mundial de Aden" draggable="false" onError={() => setAssetError(true)} />
          {recipe.monsterId && (
            <img
              ref={spawnImageRef}
              className="spawn"
              src={`/assets/spawns/${recipe.monsterId}.png`}
              alt={`Pontos de spawn de ${recipe.monster}`}
              draggable="false"
              onLoad={(event) => findSpawnFocus(event.currentTarget)}
              onError={() => setAssetError(true)}
            />
          )}
        </div>
      </div>
      {assetError && <p className="atlas-error" role="alert">O recurso local do mapa não pôde ser carregado.</p>}
    </section>
  )
}
