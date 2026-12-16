import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface Model3dPart {
  model: string
  socket?: string | null
  materials?: Array<{ file: string; alpha?: string }>
}

export type Viewer3dStatus = 'loading' | 'ready' | 'unavailable' | 'webgl-error'
export type Viewer3dLightingPreset = 'studio' | 'forge' | 'arcane'
export type Viewer3dBgMode = 'integrated' | 'dark' | 'transparent'

export interface L2ModelViewer3DProps {
  mode: 'item' | 'character'
  itemId?: number
  raceKey?: string
  weaponId?: number
  armorIds?: number[]
  title?: string
  height?: number
  compact?: boolean
  fallback?: ReactNode
  onStatusChange?: (status: Viewer3dStatus, meta?: { meshes: number; triangles: number; kind?: string }) => void
}

export const L2_CHARACTER_RIGS: Array<{ key: string; label: string }> = [
  { key: 'MFighter', label: 'Human Fighter (M)' },
  { key: 'FFighter', label: 'Human Fighter (F)' },
  { key: 'MMagic', label: 'Human Mystic (M)' },
  { key: 'FMagic', label: 'Human Mystic (F)' },
  { key: 'MElf', label: 'Elf (M)' },
  { key: 'FElf', label: 'Elf (F)' },
  { key: 'MDarkElf', label: 'Dark Elf (M)' },
  { key: 'FDarkElf', label: 'Dark Elf (F)' },
  { key: 'MOrc', label: 'Orc Fighter (M)' },
  { key: 'FOrc', label: 'Orc Fighter (F)' },
  { key: 'MShaman', label: 'Orc Mystic (M)' },
  { key: 'FShaman', label: 'Orc Mystic (F)' },
  { key: 'MDwarf', label: 'Dwarf (M)' },
  { key: 'FDwarf', label: 'Dwarf (F)' },
]

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial
        if (std.map) std.map.dispose()
        if (std.normalMap) std.normalMap.dispose()
        if (std.roughnessMap) std.roughnessMap.dispose()
        if (std.alphaMap) std.alphaMap.dispose()
        m.dispose()
      }
    }
  })
}

export function L2ModelViewer3D({
  mode,
  itemId,
  raceKey = 'MDarkElf',
  weaponId,
  armorIds,
  title,
  height = 360,
  compact = false,
  fallback,
  onStatusChange,
}: L2ModelViewer3DProps) {
  const shellRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  const [status, setStatus] = useState<Viewer3dStatus>('loading')
  const [statusMsg, setStatusMsg] = useState('Carregando modelo 3D Interlude C6…')
  const [autoRotate, setAutoRotate] = useState(!prefersReducedMotion)
  const [lighting, setLighting] = useState<Viewer3dLightingPreset>('studio')
  const [bgMode, setBgMode] = useState<Viewer3dBgMode>('integrated')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [meshStats, setMeshStats] = useState<{ meshes: number; triangles: number; kind?: string } | null>(null)

  const controlsRef = useRef<OrbitControls | null>(null)
  const rootGroupRef = useRef<THREE.Group | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight
    key: THREE.DirectionalLight
    rim: THREE.DirectionalLight
  } | null>(null)
  const defaultCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.2, 2.8))
  const defaultTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.8, 0))
  const isVisibleRef = useRef<boolean>(true)

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate
  }, [autoRotate])

  useEffect(() => {
    const lights = lightsRef.current
    if (!lights) return
    if (lighting === 'forge') {
      lights.hemi.color.setHex(0xffedd5)
      lights.hemi.groundColor.setHex(0x2a1810)
      lights.key.color.setHex(0xffd29d)
      lights.key.intensity = 2.0
      lights.rim.color.setHex(0xf97316)
      lights.rim.intensity = 1.1
    } else if (lighting === 'arcane') {
      lights.hemi.color.setHex(0xe0e7ff)
      lights.hemi.groundColor.setHex(0x161430)
      lights.key.color.setHex(0xdbeafe)
      lights.key.intensity = 1.7
      lights.rim.color.setHex(0x818cf8)
      lights.rim.intensity = 1.2
    } else {
      lights.hemi.color.setHex(0xdbeafe)
      lights.hemi.groundColor.setHex(0x1e293b)
      lights.key.color.setHex(0xfff7ed)
      lights.key.intensity = 1.85
      lights.rim.color.setHex(0x60a5fa)
      lights.rim.intensity = 0.95
    }
  }, [lighting])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === shellRef.current))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const armorKey = (armorIds ?? []).join(',')

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let animId = 0
    let renderer: THREE.WebGLRenderer | null = null
    let controls: OrbitControls | null = null
    let mixer: THREE.AnimationMixer | null = null
    let resizeObserver: ResizeObserver | null = null
    let intersectionObserver: IntersectionObserver | null = null
    const rootGroup = new THREE.Group()
    rootGroupRef.current = rootGroup

    const reportStatus = (st: Viewer3dStatus, meta?: { meshes: number; triangles: number; kind?: string }) => {
      setStatus(st)
      onStatusChange?.(st, meta)
    }

    reportStatus('loading')
    setStatusMsg('Carregando malha 3D verificada localmente…')
    setMeshStats(null)

    const init = async () => {
      let partsToLoad: Model3dPart[] = []
      let rigUrl: string | null = null
      let weaponPartsToLoad: Model3dPart[] = []
      let resolvedKind = mode === 'item' ? 'item' : 'character'

      try {
        if (mode === 'item') {
          if (!itemId || !Number.isFinite(itemId)) {
            if (!cancelled) {
              setStatusMsg('ID de item inválido para inspeção 3D.')
              reportStatus('unavailable')
            }
            return
          }
          const resp = await fetch(`/api/3d-manifest/item/${Math.floor(itemId)}?race=${encodeURIComponent(raceKey)}`)
          const data = await resp.json()
          if (!resp.ok || !data?.found || !Array.isArray(data.parts) || data.parts.length === 0) {
            if (!cancelled) {
              setStatusMsg(`Modelo 3D canônico indisponível para #${itemId}.`)
              reportStatus('unavailable')
            }
            return
          }
          resolvedKind = data.kind || 'item'
          partsToLoad = data.parts as Model3dPart[]
        } else {
          const qs = new URLSearchParams()
          if (armorKey) qs.set('armorIds', armorKey)
          if (weaponId && Number.isFinite(weaponId)) qs.set('weaponId', String(Math.floor(weaponId)))
          const resp = await fetch(`/api/3d-manifest/race/${encodeURIComponent(raceKey)}${qs.toString() ? `?${qs}` : ''}`)
          const data = await resp.json()
          if (!resp.ok || !data?.ok) {
            if (!cancelled) {
              setStatusMsg(`Rig 3D não encontrado localmente para ${raceKey}.`)
              reportStatus('unavailable')
            }
            return
          }
          rigUrl = data.rig || null
          const baseParts: Model3dPart[] = [
            ...(Array.isArray(data.face) ? data.face : []),
            ...(Array.isArray(data.equippedArmor) && data.equippedArmor.length > 0
              ? data.equippedArmor
              : Array.isArray(data.defaults)
                ? data.defaults
                : []),
          ]
          partsToLoad = baseParts
          weaponPartsToLoad = Array.isArray(data.equippedWeapon) ? data.equippedWeapon : []
        }
      } catch {
        if (!cancelled) {
          setStatusMsg('Serviço local de manifestos 3D indisponível.')
          reportStatus('unavailable')
        }
        return
      }

      if (cancelled) return

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
        rendererRef.current = renderer
      } catch {
        if (!cancelled) {
          setStatusMsg('WebGL indisponível neste navegador.')
          reportStatus('webgl-error')
        }
        return
      }

      const width = Math.max(240, host.clientWidth || 440)
      const stageH = Math.max(220, host.clientHeight || height)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(width, stageH)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.15

      host.innerHTML = ''
      host.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(40, width / stageH, 0.05, 500)
      cameraRef.current = camera

      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35)
      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85)
      keyLight.position.set(4, 7, 5)
      const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.95)
      rimLight.position.set(-4, 4, -5)
      lightsRef.current = { hemi, key: keyLight, rim: rimLight }

      scene.add(hemi, keyLight, rimLight, new THREE.AmbientLight(0xffffff, 0.42), rootGroup)

      controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.autoRotate = autoRotate
      controls.autoRotateSpeed = 1.5
      controlsRef.current = controls

      const loader = new GLTFLoader()
      const texLoader = new THREE.TextureLoader()
      const loadedTexCache = new Map<string, THREE.Texture>()

      const loadTexture = (relFile: string): Promise<THREE.Texture | null> => {
        if (loadedTexCache.has(relFile)) return Promise.resolve(loadedTexCache.get(relFile)!)
        return new Promise((resolve) => {
          texLoader.load(
            `/api/3d-assets/${relFile}`,
            (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace
              tex.flipY = false
              loadedTexCache.set(relFile, tex)
              resolve(tex)
            },
            undefined,
            () => resolve(null),
          )
        })
      }

      const loadPart = async (part: Model3dPart): Promise<THREE.Object3D | null> => {
        try {
          const gltf = await loader.loadAsync(`/api/3d-assets/${part.model}`)
          const obj = gltf.scene
          const mats = part.materials ?? []
          let matIdx = 0
          const meshes: THREE.Mesh[] = []
          obj.traverse((node) => {
            if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh)
          })
          for (const mesh of meshes) {
            const spec = mats[Math.min(matIdx, Math.max(0, mats.length - 1))]
            matIdx += 1
            if (spec?.file) {
              const tex = await loadTexture(spec.file)
              if (tex && !cancelled) {
                mesh.material = new THREE.MeshStandardMaterial({
                  map: tex,
                  roughness: 0.5,
                  metalness: 0.28,
                  side: THREE.DoubleSide,
                  alphaTest: spec.alpha === 'MASK' ? 0.42 : 0,
                  transparent: spec.alpha === 'BLEND',
                })
              }
            }
          }
          return obj
        } catch {
          return null
        }
      }

      if (mode === 'character' && rigUrl) {
        try {
          const rigGltf = await loader.loadAsync(`/api/3d-assets/${rigUrl}`)
          if (rigGltf.animations?.length > 0) {
            mixer = new THREE.AnimationMixer(rigGltf.scene)
            const action = mixer.clipAction(rigGltf.animations[0])
            action.play()
          }
        } catch {
          // static mesh still renders
        }
      }

      const loadedObjs = await Promise.all(partsToLoad.map((p) => loadPart(p)))
      for (const obj of loadedObjs) {
        if (obj) rootGroup.add(obj)
      }

      if (weaponPartsToLoad.length > 0) {
        const charBox = new THREE.Box3().setFromObject(rootGroup)
        const charSize = new THREE.Vector3()
        const charCenter = new THREE.Vector3()
        charBox.getSize(charSize)
        charBox.getCenter(charCenter)

        const wObjs = await Promise.all(weaponPartsToLoad.map((p) => loadPart(p)))
        const wGroup = new THREE.Group()
        for (const obj of wObjs) {
          if (obj) wGroup.add(obj)
        }
        const wBox = new THREE.Box3().setFromObject(wGroup)
        const wCenter = new THREE.Vector3()
        wBox.getCenter(wCenter)
        wGroup.position.set(
          charCenter.x + charSize.x * 0.42 - wCenter.x,
          charBox.min.y + charSize.y * 0.46 - wCenter.y,
          charCenter.z + charSize.z * 0.15 - wCenter.z,
        )
        rootGroup.add(wGroup)
      }

      if (cancelled) {
        disposeObject3D(rootGroup)
        controls.dispose()
        renderer.dispose()
        return
      }

      let meshCount = 0
      let triCount = 0
      rootGroup.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh && m.geometry) {
          meshCount += 1
          const pos = m.geometry.getAttribute('position')
          if (m.geometry.index) triCount += Math.floor(m.geometry.index.count / 3)
          else if (pos) triCount += Math.floor(pos.count / 3)
        }
      })

      if (meshCount === 0) {
        setStatusMsg('Nenhuma geometria válida encontrada no modelo.')
        reportStatus('unavailable')
        return
      }

      const box = new THREE.Box3().setFromObject(rootGroup)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)

      rootGroup.position.x -= center.x
      rootGroup.position.z -= center.z
      rootGroup.position.y -= box.min.y

      // Apresentação heroica de armas horizontais (arcos, espadas, lanças): enquadramento considerando aspect ratio widescreen
      const aspect = Math.max(1, (host.clientWidth || 560) / Math.max(180, host.clientHeight || height))
      const vFov = (camera.fov * Math.PI) / 180
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
      const horizSpan = Math.max(size.x, size.z, 0.35)
      const vertSpan = Math.max(size.y, 0.35)
      const distV = vertSpan / (2 * Math.tan(vFov / 2))
      const distH = horizSpan / (2 * Math.tan(hFov / 2))
      const fitMultiplier = resolvedKind === 'weapon' ? 1.16 : 1.32
      const dist = Math.max(distV, distH) * fitMultiplier
      const targetY = size.y * 0.5
      defaultTargetRef.current.set(0, targetY, 0)
      if (resolvedKind === 'weapon') {
        defaultCamPosRef.current.set(dist * 0.34, targetY + dist * 0.28, dist * 0.94)
      } else {
        defaultCamPosRef.current.set(dist * 0.42, targetY + dist * 0.18, dist)
      }
      camera.position.copy(defaultCamPosRef.current)
      controls.target.copy(defaultTargetRef.current)
      controls.update()

      const stats = { meshes: meshCount, triangles: triCount, kind: resolvedKind }
      setMeshStats(stats)
      reportStatus('ready', stats)

      const clock = new THREE.Clock()
      const tick = () => {
        if (cancelled) return
        animId = requestAnimationFrame(tick)
        if (!isVisibleRef.current) return
        const dt = clock.getDelta()
        if (mixer) mixer.update(dt)
        controls?.update()
        renderer?.render(scene, camera)
      }
      tick()

      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            isVisibleRef.current = entries[0]?.isIntersecting ?? true
          },
          { threshold: 0.05 },
        )
        intersectionObserver.observe(host)
      }

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (!host || !renderer) return
          const w = Math.max(240, host.clientWidth || 440)
          const h = Math.max(220, host.clientHeight || height)
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h)
        })
        resizeObserver.observe(host)
      }
    }

    void init()

    return () => {
      cancelled = true
      if (animId) cancelAnimationFrame(animId)
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      controls?.dispose()
      disposeObject3D(rootGroup)
      renderer?.dispose()
      controlsRef.current = null
      rootGroupRef.current = null
      cameraRef.current = null
      rendererRef.current = null
      lightsRef.current = null
    }
  }, [mode, itemId, raceKey, weaponId, armorKey, height])

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return
    cameraRef.current.position.copy(defaultCamPosRef.current)
    controlsRef.current.target.copy(defaultTargetRef.current)
    controlsRef.current.update()
  }

  const zoomStep = (factor: number) => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl) return
    const offset = cam.position.clone().sub(ctrl.target).multiplyScalar(factor)
    cam.position.copy(ctrl.target).add(offset)
    ctrl.update()
  }

  const cycleLighting = () => {
    setLighting((prev) => (prev === 'studio' ? 'forge' : prev === 'forge' ? 'arcane' : 'studio'))
  }

  const cycleBg = () => {
    setBgMode((prev) => (prev === 'integrated' ? 'dark' : prev === 'dark' ? 'transparent' : 'integrated'))
  }

  const exportPng = () => {
    const canvas = rendererRef.current?.domElement
    if (!canvas) return
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `kaos-3d-${itemId ?? raceKey}.png`
    a.click()
  }

  const toggleFullscreen = async () => {
    const el = shellRef.current
    if (!el) return
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen()
      } else if (el.requestFullscreen) {
        await el.requestFullscreen()
      }
    } catch {
      // ignore if fullscreen denied
    }
  }

  if ((status === 'unavailable' || status === 'webgl-error') && fallback) {
    return (
      <div className="l2-viewer-3d-fallback-wrap" data-testid="kaos-3d-viewer" data-3d-status={status}>
        {fallback}
      </div>
    )
  }

  const stageHeight = isFullscreen ? '100vh' : height

  return (
    <div
      ref={shellRef}
      className={`l2-viewer-3d-shell is-bg-${bgMode} ${compact ? 'is-compact' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
      data-testid="kaos-3d-viewer"
      data-3d-status={status}
    >
      {!compact && (
        <div className="l2-viewer-3d-toolbar">
          <div>
            <strong>{title ?? (mode === 'item' ? `Inspeção 3D · Item #${itemId}` : `Personagem 3D · ${raceKey}`)}</strong>
            {meshStats && (
              <span className="l2-viewer-3d-meta">
                {' '}· {meshStats.meshes} malha(s) · {meshStats.triangles.toLocaleString('pt-BR')} triângulos · GLB C6
              </span>
            )}
          </div>
        </div>
      )}

      <div className="l2-viewer-3d-stage" style={{ height: stageHeight }}>
        <div ref={hostRef} className="l2-viewer-3d-canvas-host" style={{ height: stageHeight }} />

        {status === 'ready' && (
          <>
            <div className="l2-viewer-3d-badge" aria-hidden="true">
              3D INTERATIVO C6
              {meshStats ? ` · ${meshStats.triangles.toLocaleString('pt-BR')} tris` : ''}
            </div>
            <div className="l2-viewer-3d-float-controls" role="toolbar" aria-label="Controles do visualizador 3D">
              <button
                type="button"
                className={`l2-3d-ctl ${autoRotate ? 'is-active' : ''}`}
                title={autoRotate ? 'Pausar rotação' : 'Rotação 360°'}
                aria-label={autoRotate ? 'Pausar rotação' : 'Rotação 360°'}
                onClick={() => setAutoRotate((v) => !v)}
              >
                {autoRotate ? '⏸' : '▶'}
              </button>
              <button type="button" className="l2-3d-ctl" title="Aproximar (Zoom +)" aria-label="Zoom +" onClick={() => zoomStep(0.84)}>
                +
              </button>
              <button type="button" className="l2-3d-ctl" title="Afastar (Zoom -)" aria-label="Zoom -" onClick={() => zoomStep(1.18)}>
                −
              </button>
              <button type="button" className="l2-3d-ctl" title="Resetar câmera" aria-label="Resetar câmera" onClick={resetCamera}>
                ↺
              </button>
              <button
                type="button"
                className="l2-3d-ctl"
                title={`Iluminação: ${lighting}`}
                aria-label={`Alternar iluminação (${lighting})`}
                onClick={cycleLighting}
              >
                ☀
              </button>
              <button
                type="button"
                className="l2-3d-ctl"
                title={`Fundo: ${bgMode}`}
                aria-label={`Alternar fundo (${bgMode})`}
                onClick={cycleBg}
              >
                ◧
              </button>
              <button type="button" className="l2-3d-ctl" title="Capturar PNG transparente" aria-label="Exportar PNG" onClick={exportPng}>
                📷
              </button>
              <button
                type="button"
                className="l2-3d-ctl"
                title={isFullscreen ? 'Sair da tela cheia' : 'Expandir 3D em tela cheia'}
                aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia 3D'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? '⤢' : '⛶'}
              </button>
            </div>
          </>
        )}

        {status === 'loading' && (
          <div className="l2-viewer-3d-overlay" role="status">
            <p>{statusMsg}</p>
          </div>
        )}
        {(status === 'unavailable' || status === 'webgl-error') && !fallback && (
          <div className="l2-viewer-3d-overlay" role="status">
            <p>{statusMsg}</p>
          </div>
        )}
      </div>
    </div>
  )
}
