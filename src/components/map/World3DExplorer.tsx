/**
 * KAOS WebGL 3D Topographic Explorer (Mode: 3D — Pure KAOS Engine, Zero Proprietary Game Meshes)
 * Builds genuine 3D displaced topographic relief from the 156-tile C6 int16 heightmaps,
 * renders translucent Aden sea level plane (-3780), elevates GPS route ribbons onto (X, Y, Z) relief,
 * displays sleek floating NPC markers, supports WASD, drag-orbit, wheel zoom, ResizeObserver full-screen,
 * explicit WebGL-unavailable fallback, and complete GPU disposal on unmount.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { LocaleCode } from '../../lib/i18n'
import { sampleTerrainElevation } from '../../lib/navigation/kaosNavDecoder'
import { getNavUiCopy } from '../../lib/navigation/navigationI18n'
import type {
  DecodedTerrainOverview,
  NavRouteResult,
  NavWaypoint,
} from '../../lib/navigation/navigationTypes'
import type { SampledGpsCursor } from '../../lib/navigation/routeAnimator'

export type QualityProfile3D = 'low' | 'medium' | 'high'

export interface World3DExplorerProps {
  locale: LocaleCode
  terrain: DecodedTerrainOverview | null
  route: NavRouteResult | null
  waypoints?: NavWaypoint[]
  cursor: SampledGpsCursor | null
  focusWorld: { x: number; y: number; z?: number }
  activeWaypointIndex?: number
  autoFollow: boolean
  compact?: boolean
  onSwitchToFallback: () => void
  onSelectWaypoint?: (index: number) => void
}

const WORLD_SCALE = 0.002
const HEIGHT_EXAGGERATION = 1.65

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    return Boolean(gl)
  } catch {
    return false
  }
}

function makeLabelSprite(text: string, isActive: boolean, dotHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 68
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const clipped = text.length > 22 ? `${text.slice(0, 21)}…` : text
    ctx.font = '600 22px system-ui, -apple-system, sans-serif'
    const textW = ctx.measureText(clipped).width
    const pillW = Math.min(304, Math.max(116, textW + 52))
    const pillX = (320 - pillW) / 2

    ctx.fillStyle = isActive ? 'rgba(15, 23, 42, 0.94)' : 'rgba(11, 17, 32, 0.84)'
    ctx.strokeStyle = isActive ? 'rgba(244, 201, 93, 0.96)' : 'rgba(148, 163, 184, 0.5)'
    ctx.lineWidth = isActive ? 2.5 : 1.5
    ctx.beginPath()
    ctx.roundRect(pillX, 12, pillW, 44, 22)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = dotHex
    ctx.beginPath()
    ctx.arc(pillX + 20, 34, 5.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = isActive ? '#fef3c7' : '#e2e8f0'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(clipped, pillX + 34, 34.5)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.minFilter = THREE.LinearFilter
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(isActive ? 5.2 : 4.2, isActive ? 1.12 : 0.9, 1)
  return sprite
}

export function World3DExplorer({
  locale,
  terrain,
  route,
  waypoints,
  cursor,
  focusWorld,
  activeWaypointIndex = 0,
  autoFollow,
  compact = false,
  onSwitchToFallback,
}: World3DExplorerProps) {
  const t = getNavUiCopy(locale)
  const mountRef = useRef<HTMLDivElement>(null)
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => isWebGLSupported())
  const [quality, setQuality] = useState<QualityProfile3D>('medium')
  const [loadedTilesCount, setLoadedTilesCount] = useState(0)

  const displayWaypoints = route?.waypoints?.length ? route.waypoints : (waypoints ?? [])

  const cursorRef = useRef(cursor)
  cursorRef.current = cursor
  const autoFollowRef = useRef(autoFollow)
  autoFollowRef.current = autoFollow
  const beaconMeshRef = useRef<THREE.Mesh | null>(null)
  const beaconHaloRef = useRef<THREE.Mesh | null>(null)
  const targetRef = useRef(new THREE.Vector3(0, 0, 0))
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null)
  const routeCenterRef = useRef<{ x: number; y: number }>({ x: focusWorld.x, y: focusWorld.y })

  const orbitRef = useRef({
    yaw: Math.PI * 0.22,
    pitch: 0.62,
    distance: compact ? 18 : 28,
    dragging: false,
    lastX: 0,
    lastY: 0,
  })
  const keysRef = useRef<Set<string>>(new Set())

  const anchorX = displayWaypoints[0]?.worldX ?? focusWorld.x
  const anchorY = displayWaypoints[0]?.worldY ?? focusWorld.y

  useEffect(() => {
    const rc = routeCenterRef.current
    const z = focusWorld.z ?? sampleTerrainElevation(terrain, focusWorld.x, focusWorld.y) ?? -3400
    desiredTargetRef.current = new THREE.Vector3(
      (focusWorld.x - rc.x) * WORLD_SCALE,
      (z + 3500) * WORLD_SCALE * HEIGHT_EXAGGERATION,
      (focusWorld.y - rc.y) * WORLD_SCALE,
    )
  }, [focusWorld.x, focusWorld.y, focusWorld.z, terrain])

  useEffect(() => {
    const container = mountRef.current
    if (!container || !terrain) return
    if (!isWebGLSupported()) {
      setWebglAvailable(false)
      return
    }

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality !== 'low',
        alpha: false,
        powerPreference: quality === 'low' ? 'low-power' : 'high-performance',
      })
    } catch {
      setWebglAvailable(false)
      return
    }

    setWebglAvailable(true)
    const width = Math.max(260, container.clientWidth || 640)
    const height = Math.max(240, container.clientHeight || 420)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5))
    renderer.setSize(width, height)
    renderer.setClearColor(0x0b1628, 1)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x0b1628, quality === 'low' ? 0.0024 : 0.0014)

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.3, 1800)

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.05)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xfff5dc, 1.35)
    sun.position.set(80, 140, 60)
    scene.add(sun)

    const maxTiles = quality === 'high' ? 49 : quality === 'medium' ? 25 : 16
    const routeCenterX = displayWaypoints.length
      ? displayWaypoints.reduce((acc, w) => acc + w.worldX, 0) / displayWaypoints.length
      : anchorX
    const routeCenterY = displayWaypoints.length
      ? displayWaypoints.reduce((acc, w) => acc + w.worldY, 0) / displayWaypoints.length
      : anchorY
    routeCenterRef.current = { x: routeCenterX, y: routeCenterY }

    const sortedTiles = [...terrain.tiles].sort((a, b) => {
      const da = Math.hypot(a.originX + a.tileSizeWorld / 2 - routeCenterX, a.originY + a.tileSizeWorld / 2 - routeCenterY)
      const db = Math.hypot(b.originX + b.tileSizeWorld / 2 - routeCenterX, b.originY + b.tileSizeWorld / 2 - routeCenterY)
      return da - db
    })
    const selectedTiles = sortedTiles.slice(0, maxTiles)
    setLoadedTilesCount(selectedTiles.length)

    const toScene = (wx: number, wy: number, wz: number) =>
      new THREE.Vector3(
        (wx - routeCenterX) * WORLD_SCALE,
        (wz + 3500) * WORLD_SCALE * HEIGHT_EXAGGERATION,
        (wy - routeCenterY) * WORLD_SCALE,
      )

    const terrainGroup = new THREE.Group()
    const step = quality === 'low' ? 2 : 1
    const segs = 32 / step
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.05,
      flatShading: quality === 'low',
    })

    for (const tile of selectedTiles) {
      if (tile.heights.length < 33 * 33) continue
      const geom = new THREE.PlaneGeometry(
        tile.tileSizeWorld * WORLD_SCALE,
        tile.tileSizeWorld * WORLD_SCALE,
        segs,
        segs,
      )
      geom.rotateX(-Math.PI / 2)

      const pos = geom.attributes.position
      const colors = new Float32Array(pos.count * 3)

      for (let gy = 0; gy <= segs; gy++) {
        for (let gx = 0; gx <= segs; gx++) {
          const vi = gy * (segs + 1) + gx
          const h = tile.heights[gy * step * 33 + gx * step]
          pos.setY(vi, (h + 3500) * WORLD_SCALE * HEIGHT_EXAGGERATION)

          const norm = Math.max(0, Math.min(1, (h + 4500) / 7700))
          const isWater = (tile.hasWater && tile.waterLevel !== null && h <= tile.waterLevel) || h <= -3950
          if (isWater) {
            colors[vi * 3] = 0.08
            colors[vi * 3 + 1] = 0.28
            colors[vi * 3 + 2] = 0.46
          } else if (norm < 0.3) {
            colors[vi * 3] = 0.18 + norm * 0.44
            colors[vi * 3 + 1] = 0.38 + norm * 0.42
            colors[vi * 3 + 2] = 0.24
          } else if (norm < 0.7) {
            colors[vi * 3] = 0.36 + norm * 0.34
            colors[vi * 3 + 1] = 0.46 + norm * 0.12
            colors[vi * 3 + 2] = 0.28
          } else {
            colors[vi * 3] = 0.74 + (norm - 0.7) * 0.8
            colors[vi * 3 + 1] = 0.76 + (norm - 0.7) * 0.75
            colors[vi * 3 + 2] = 0.8 + (norm - 0.7) * 0.65
          }
        }
      }
      geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geom.computeVertexNormals()

      const mesh = new THREE.Mesh(geom, terrainMat)
      mesh.position.set(
        (tile.originX + tile.tileSizeWorld / 2 - routeCenterX) * WORLD_SCALE,
        0,
        (tile.originY + tile.tileSizeWorld / 2 - routeCenterY) * WORLD_SCALE,
      )
      terrainGroup.add(mesh)
    }
    scene.add(terrainGroup)

    // Translucent Aden sea plane at canonical C6 sea level (-3780)
    const waterY = (-3780 + 3500) * WORLD_SCALE * HEIGHT_EXAGGERATION
    const waterGeom = new THREE.PlaneGeometry(1400, 1400)
    waterGeom.rotateX(-Math.PI / 2)
    const waterMesh = new THREE.Mesh(
      waterGeom,
      new THREE.MeshStandardMaterial({
        color: 0x164e63,
        roughness: 0.25,
        metalness: 0.3,
        transparent: true,
        opacity: 0.68,
      }),
    )
    waterMesh.position.set(0, waterY, 0)
    scene.add(waterMesh)

    // Elevated GPS route ribbons
    if (route && route.segments.length > 0) {
      for (const seg of route.segments) {
        const pts3d = seg.points.map((p) => {
          const z = sampleTerrainElevation(terrain, p.x, p.y) ?? p.z
          const v = toScene(p.x, p.y, z)
          v.y += seg.type === 'teleport' || seg.type === 'soe' ? 3.5 : 0.4
          return v
        })
        if (pts3d.length >= 2) {
          const lineGeom = new THREE.BufferGeometry().setFromPoints(pts3d)
          const color =
            seg.type === 'teleport'
              ? 0x38bdf8
              : seg.type === 'soe'
                ? 0x34d399
                : seg.type === 'unverified'
                  ? 0xfb923c
                  : 0xf4c95d
          scene.add(new THREE.Line(lineGeom, new THREE.LineBasicMaterial({ color, linewidth: 2 })))
        }
      }
    }

    // Floating NPC/waypoint markers preserving Z altitude
    if (displayWaypoints.length > 0) {
      const seenCoordLabels = new Set<string>()
      displayWaypoints.forEach((wp: NavWaypoint, idx: number) => {
        const coordKey = `${Math.round(wp.worldX / 120)},${Math.round(wp.worldY / 120)},${Math.round((wp.worldZ ?? -3400) / 300)}`
        const z = wp.worldZ ?? sampleTerrainElevation(terrain, wp.worldX, wp.worldY) ?? -3400
        const pos = toScene(wp.worldX, wp.worldY, z)
        const isActive = idx === activeWaypointIndex

        const pinHex = isActive ? '#f4c95d' : wp.completed ? '#34d399' : idx === 0 ? '#38bdf8' : '#c084fc'
        const pinColor = new THREE.Color(pinHex)

        const ringGeom = new THREE.RingGeometry(isActive ? 0.34 : 0.22, isActive ? 0.54 : 0.36, 24)
        ringGeom.rotateX(-Math.PI / 2)
        const ring = new THREE.Mesh(
          ringGeom,
          new THREE.MeshBasicMaterial({ color: pinColor, transparent: true, opacity: isActive ? 0.94 : 0.68, side: THREE.DoubleSide }),
        )
        ring.position.set(pos.x, pos.y + 0.08, pos.z)
        scene.add(ring)

        const stemH = isActive ? 2.0 : 1.25
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, stemH, 8),
          new THREE.MeshBasicMaterial({ color: pinColor, transparent: true, opacity: isActive ? 0.95 : 0.72 }),
        )
        stem.position.set(pos.x, pos.y + stemH / 2 + 0.06, pos.z)
        scene.add(stem)

        if (isActive || !seenCoordLabels.has(coordKey)) {
          seenCoordLabels.add(coordKey)
          const labelSprite = makeLabelSprite(wp.label, isActive, pinHex)
          labelSprite.position.set(pos.x, pos.y + stemH + (isActive ? 0.95 : 0.65), pos.z)
          labelSprite.renderOrder = isActive ? 20 : 10
          scene.add(labelSprite)
        }
      })
    }

    // Animated GPS beacon
    const beaconMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    )
    const haloGeom = new THREE.RingGeometry(0.6, 0.95, 24)
    haloGeom.rotateX(-Math.PI / 2)
    const haloMesh = new THREE.Mesh(
      haloGeom,
      new THREE.MeshBasicMaterial({ color: 0xf4c95d, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
    )
    scene.add(beaconMesh)
    scene.add(haloMesh)
    beaconMeshRef.current = beaconMesh
    beaconHaloRef.current = haloMesh

    const initZ = focusWorld.z ?? sampleTerrainElevation(terrain, focusWorld.x, focusWorld.y) ?? -3400
    targetRef.current.copy(toScene(focusWorld.x, focusWorld.y, initZ))

    const dom = renderer.domElement
    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true
      orbitRef.current.lastX = e.clientX
      orbitRef.current.lastY = e.clientY
      desiredTargetRef.current = null
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return
      const dx = e.clientX - orbitRef.current.lastX
      const dy = e.clientY - orbitRef.current.lastY
      orbitRef.current.lastX = e.clientX
      orbitRef.current.lastY = e.clientY
      orbitRef.current.yaw -= dx * 0.0065
      orbitRef.current.pitch = Math.max(0.2, Math.min(1.42, orbitRef.current.pitch + dy * 0.0065))
    }
    const onPointerUp = () => {
      orbitRef.current.dragging = false
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      orbitRef.current.distance = Math.max(6, Math.min(180, orbitRef.current.distance + e.deltaY * 0.04))
    }
    const onKeyDown = (e: KeyboardEvent) => keysRef.current.add(e.key.toLowerCase())
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase())

    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    const onResize = () => {
      if (!container) return
      const w = Math.max(260, container.clientWidth)
      const h = Math.max(240, container.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null
    ro?.observe(container)

    let rafId = 0
    const clock = new THREE.Clock()

    const animate = () => {
      const dt = Math.min(0.05, clock.getDelta())
      const elapsed = clock.elapsedTime

      const moveSpeed = orbitRef.current.distance * 0.9 * dt
      const forwardX = -Math.sin(orbitRef.current.yaw)
      const forwardZ = -Math.cos(orbitRef.current.yaw)
      const rightX = Math.cos(orbitRef.current.yaw)
      const rightZ = -Math.sin(orbitRef.current.yaw)
      const keys = keysRef.current
      if (keys.has('w')) {
        desiredTargetRef.current = null
        targetRef.current.x += forwardX * moveSpeed
        targetRef.current.z += forwardZ * moveSpeed
      }
      if (keys.has('s')) {
        desiredTargetRef.current = null
        targetRef.current.x -= forwardX * moveSpeed
        targetRef.current.z -= forwardZ * moveSpeed
      }
      if (keys.has('a')) {
        desiredTargetRef.current = null
        targetRef.current.x -= rightX * moveSpeed
        targetRef.current.z -= rightZ * moveSpeed
      }
      if (keys.has('d')) {
        desiredTargetRef.current = null
        targetRef.current.x += rightX * moveSpeed
        targetRef.current.z += rightZ * moveSpeed
      }

      if (desiredTargetRef.current && !autoFollowRef.current) {
        targetRef.current.lerp(desiredTargetRef.current, 0.14)
        if (targetRef.current.distanceTo(desiredTargetRef.current) < 0.06) {
          desiredTargetRef.current = null
        }
      }

      const c = cursorRef.current
      if (c && beaconMeshRef.current && beaconHaloRef.current) {
        const z = sampleTerrainElevation(terrain, c.worldX, c.worldY) ?? c.worldZ
        const bp = toScene(c.worldX, c.worldY, z)
        beaconMeshRef.current.position.set(bp.x, bp.y + 0.65, bp.z)
        beaconHaloRef.current.position.set(bp.x, bp.y + 0.18, bp.z)
        const pulse = 1 + Math.sin(elapsed * 5) * 0.22
        beaconHaloRef.current.scale.set(pulse, pulse, pulse)
        beaconMeshRef.current.visible = true
        beaconHaloRef.current.visible = true
        if (autoFollowRef.current) targetRef.current.lerp(bp, 0.12)
      } else if (beaconMeshRef.current && beaconHaloRef.current) {
        beaconMeshRef.current.visible = false
        beaconHaloRef.current.visible = false
      }

      const { yaw, pitch, distance } = orbitRef.current
      camera.position.set(
        targetRef.current.x + Math.sin(yaw) * Math.cos(pitch) * distance,
        targetRef.current.y + Math.sin(pitch) * distance + 2.2,
        targetRef.current.z + Math.cos(yaw) * Math.cos(pitch) * distance,
      )
      camera.lookAt(targetRef.current)

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }
    rafId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(rafId)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose()
        const mat = (obj as THREE.Mesh).material
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
        else if (mat) {
          const sm = mat as THREE.SpriteMaterial
          sm.map?.dispose()
          mat.dispose()
        }
      })
      renderer.dispose()
    }
  }, [terrain, route, displayWaypoints, quality, anchorX, anchorY, activeWaypointIndex])

  if (!webglAvailable) {
    return (
      <div className="kaos-3d-fallback" role="alert" data-testid="world-3d-fallback">
        <h4>{t.webglFallbackTitle}</h4>
        <p>{t.webglFallbackDesc}</p>
        <button type="button" className="pill is-active" onClick={onSwitchToFallback}>
          {t.viewModes.terrain} / {t.viewModes['2d']}
        </button>
      </div>
    )
  }

  return (
    <div
      className={`kaos-3d-explorer-shell ${compact ? 'is-compact' : ''}`}
      data-testid="world-3d-explorer"
      style={{ position: 'relative', width: '100%', height: '100%' }}
    >
      <div
        className="kaos-3d-hud"
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: 8,
          top: 'auto',
          zIndex: 12,
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <span
          className="kaos-3d-badge"
          style={{
            fontSize: '0.68rem',
            padding: '3px 9px',
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: '100%',
          }}
          title="Relevo topográfico 3D próprio KAOS (156 heightmaps C6, sem malhas proprietárias do cliente)"
        >
          3D Topográfico KAOS ({loadedTilesCount} tiles) · Arraste / WASD
        </span>
        {!compact && (
          <div className="kaos-3d-quality" role="group" aria-label="Perfil gráfico 3D" style={{ pointerEvents: 'auto' }}>
            {(['low', 'medium', 'high'] as QualityProfile3D[]).map((q) => (
              <button
                key={q}
                type="button"
                className={`pill ${quality === q ? 'is-active' : ''}`}
                onClick={() => setQuality(q)}
              >
                {q === 'low' ? 'Leve' : q === 'medium' ? 'Médio' : 'Alto'}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={mountRef} className="kaos-3d-mount" style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
