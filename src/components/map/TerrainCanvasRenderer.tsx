/**
 * KAOS C6 Orthographic Topographic Terrain Renderer (Mode: Terrain)
 * Renders authentic 156-tile 33x33 int16 Interlude C6 heightmaps onto a calibrated 1812:2620 orthographic canvas
 * with directional NW hillshading, smooth hypsometric elevation coloring, contour lines, water mask,
 * and subtle calibrated local cartographic blending (zero external hotlinks, zero fake perspective).
 */
import { useEffect, useRef } from 'react'
import { ADEN_C6_CALIBRATION, worldToMapPercent, type AffineCalibration } from '../../lib/mapEngine'
import type { DecodedTerrainOverview } from '../../lib/navigation/navigationTypes'

export interface TerrainCanvasRendererProps {
  terrain: DecodedTerrainOverview | null
  calibration?: AffineCalibration
  theme?: 'dark' | 'light'
  focusWorld?: { x: number; y: number }
}

let cachedBaseMapPromise: Promise<HTMLImageElement | null> | null = null
function loadLocalBaseMap(src: string): Promise<HTMLImageElement | null> {
  if (cachedBaseMapPromise) return cachedBaseMapPromise
  cachedBaseMapPromise = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
  return cachedBaseMapPromise
}

function elevationColor(z: number, shade: number, isWater: boolean, theme: 'dark' | 'light'): [number, number, number] {
  if (isWater) {
    return theme === 'light'
      ? [Math.round(48 * shade), Math.round(108 * shade), Math.round(156 * shade)]
      : [Math.round(18 * shade), Math.round(58 * shade), Math.round(96 * shade)]
  }
  const t = Math.max(0, Math.min(1, (z + 4500) / 7700))
  let r: number
  let g: number
  let b: number

  if (t < 0.22) {
    const k = t / 0.22
    r = 46 + k * 30
    g = 90 + k * 34
    b = 60 + k * 14
  } else if (t < 0.5) {
    const k = (t - 0.22) / 0.28
    r = 76 + k * 56
    g = 124 + k * 16
    b = 74 - k * 8
  } else if (t < 0.78) {
    const k = (t - 0.5) / 0.28
    r = 132 + k * 48
    g = 140 - k * 18
    b = 66 + k * 28
  } else {
    const k = (t - 0.78) / 0.22
    r = 180 + k * 60
    g = 122 + k * 116
    b = 94 + k * 144
  }

  // Subtle topographic contour lines every 500 Z units
  const contourDist = Math.abs(((z % 500) + 500) % 500)
  const contourFactor = contourDist < 26 ? 0.87 : 1.0

  const lift = theme === 'light' ? 1.12 : 0.98
  const mult = shade * contourFactor * lift
  return [
    Math.max(0, Math.min(255, Math.round(r * mult))),
    Math.max(0, Math.min(255, Math.round(g * mult))),
    Math.max(0, Math.min(255, Math.round(b * mult))),
  ]
}

export function TerrainCanvasRenderer({
  terrain,
  calibration = ADEN_C6_CALIBRATION,
  theme = 'dark',
}: TerrainCanvasRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !terrain) return
    let cancelled = false

    const width = 906
    const height = 1310
    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = theme === 'light' ? '#254a6b' : '#081526'
    ctx.fillRect(0, 0, width, height)

    const img = ctx.getImageData(0, 0, width, height)
    const data = img.data

    for (let tIdx = 0; tIdx < terrain.tiles.length; tIdx++) {
      const tile = terrain.tiles[tIdx]
      if (tile.heights.length < 33 * 33) continue

      const p0 = worldToMapPercent(tile.originX, tile.originY, calibration)
      const p1 = worldToMapPercent(
        tile.originX + tile.tileSizeWorld,
        tile.originY + tile.tileSizeWorld,
        calibration,
      )

      const x0 = Math.max(0, Math.floor(Math.min(p0.mapX, p1.mapX) * width))
      const x1 = Math.min(width - 1, Math.ceil(Math.max(p0.mapX, p1.mapX) * width))
      const y0 = Math.max(0, Math.floor(Math.min(p0.mapY, p1.mapY) * height))
      const y1 = Math.min(height - 1, Math.ceil(Math.max(p0.mapY, p1.mapY) * height))

      const spanPxX = Math.max(1, x1 - x0)
      const spanPxY = Math.max(1, y1 - y0)

      for (let py = y0; py <= y1; py++) {
        const fy = ((py - y0) / spanPxY) * 32
        const gy0 = Math.min(31, Math.floor(fy))
        const gy1 = Math.min(32, gy0 + 1)
        const wy = fy - gy0
        const sy = wy * wy * (3 - 2 * wy)

        for (let px = x0; px <= x1; px++) {
          const fx = ((px - x0) / spanPxX) * 32
          const gx0 = Math.min(31, Math.floor(fx))
          const gx1 = Math.min(32, gx0 + 1)
          const wx = fx - gx0
          const sx = wx * wx * (3 - 2 * wx)

          const h00 = tile.heights[gy0 * 33 + gx0]
          const h10 = tile.heights[gy0 * 33 + gx1]
          const h01 = tile.heights[gy1 * 33 + gx0]
          const h11 = tile.heights[gy1 * 33 + gx1]

          const z = (h00 * (1 - sx) + h10 * sx) * (1 - sy) + (h01 * (1 - sx) + h11 * sx) * sy

          const gxm = Math.max(0, gx0 - 1)
          const gxp = Math.min(32, gx1 + 1)
          const gym = Math.max(0, gy0 - 1)
          const gyp = Math.min(32, gy1 + 1)
          const dzdx = (tile.heights[gy0 * 33 + gxp] - tile.heights[gy0 * 33 + gxm]) / 1800
          const dzdy = (tile.heights[gyp * 33 + gx0] - tile.heights[gym * 33 + gx0]) / 1800

          const nx = -dzdx
          const ny = -dzdy
          const nz = 1
          const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
          const dot = (nx * -0.58 + ny * -0.58 + nz * 0.57) * invLen
          const shade = 0.58 + Math.max(0, Math.min(1, dot)) * 0.7

          const isWater =
            (tile.hasWater && tile.waterLevel !== null && z <= tile.waterLevel) || z <= -3950
          const [r, g, b] = elevationColor(z, shade, isWater, theme)
          const off = (py * width + px) * 4
          data[off] = r
          data[off + 1] = g
          data[off + 2] = b
          data[off + 3] = 255
        }
      }
    }

    ctx.putImageData(img, 0, 0)

    // Blend calibrated local Aden cartography cleanly over the orthographic relief
    loadLocalBaseMap(calibration.localAsset).then((baseImg) => {
      if (cancelled || !baseImg) return
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = theme === 'light' ? 0.44 : 0.40
      ctx.drawImage(baseImg, 0, 0, width, height)
      ctx.restore()

      ctx.save()
      ctx.globalCompositeOperation = 'overlay'
      ctx.globalAlpha = theme === 'light' ? 0.34 : 0.36
      ctx.drawImage(baseImg, 0, 0, width, height)
      ctx.restore()
    })

    return () => {
      cancelled = true
    }
  }, [terrain, calibration, theme])

  return (
    <canvas
      ref={canvasRef}
      className="kaos-terrain-canvas"
      data-testid="kaos-terrain-canvas"
      aria-label="Relevo topográfico ortográfico Interlude C6 (156 tiles heightmap)"
    />
  )
}
