/**
 * KAOS Navigation Binary & Terrain Heightmap Decoder
 * Decodes KAOSNV01 compact graphs (extracted from verified Interlude C6 L2WALK02 geodata)
 * and the 156-tile 33x33 int16 terrain elevation overview — 100% local, zero hotlinks.
 */
import type {
  DecodedNavGraph,
  DecodedNavTown,
  DecodedTerrainOverview,
  DecodedTerrainTile,
} from './navigationTypes'

const SPATIAL_CELL_SIZE = 4096

export function spatialKey(cx: number, cy: number): string {
  return `${cx},${cy}`
}

/**
 * Decompress a gzip ArrayBuffer in Browser (DecompressionStream) or fallback if already raw.
 */
export async function maybeGunzip(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buffer)
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
  if (!isGzip) return buffer

  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip')
    const stream = new Response(bytes).body?.pipeThrough(ds)
    if (stream) {
      return await new Response(stream).arrayBuffer()
    }
  }

  throw new Error('DecompressionStream(gzip) indisponível neste ambiente')
}

/**
 * Decode a KAOSNV01 raw ArrayBuffer into a CSR graph with spatial bucket index & landmass components.
 */
export function decodeKaosNavBinary(rawBuffer: ArrayBuffer): DecodedNavGraph {
  const view = new DataView(rawBuffer)
  const bytes = new Uint8Array(rawBuffer)

  const magic = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5],
    bytes[6],
    bytes[7],
  )
  if (magic !== 'KAOSNV01') {
    throw new Error(`Invalid KAOSNV01 magic: ${magic}`)
  }

  const metaLen = view.getUint32(8, true)
  const vertexCount = view.getUint32(12, true)
  const edgeCount = view.getUint32(16, true)

  const metaText = new TextDecoder('utf-8').decode(bytes.subarray(24, 24 + metaLen))
  const meta = JSON.parse(metaText) as {
    mode: 'roads' | 'shortest'
    chronicle?: string
    geodataSource?: string
    towns?: DecodedNavTown[]
    bounds?: DecodedNavGraph['bounds']
  }

  const pad = (4 - (metaLen % 4)) % 4
  const vertOffset = 24 + metaLen + pad
  const edgeOffset = vertOffset + vertexCount * 12

  // Copy coords into aligned Float32Array
  const coords = new Float32Array(vertexCount * 3)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  const spatialGrid = new Map<string, number[]>()

  for (let i = 0; i < vertexCount; i++) {
    const base = vertOffset + i * 12
    const x = view.getFloat32(base, true)
    const y = view.getFloat32(base + 4, true)
    const z = view.getFloat32(base + 8, true)
    coords[i * 3] = x
    coords[i * 3 + 1] = y
    coords[i * 3 + 2] = z
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z

    const cx = Math.floor(x / SPATIAL_CELL_SIZE)
    const cy = Math.floor(y / SPATIAL_CELL_SIZE)
    const key = spatialKey(cx, cy)
    let list = spatialGrid.get(key)
    if (!list) {
      list = []
      spatialGrid.set(key, list)
    }
    list.push(i)
  }

  // First pass over edges: compute degree per vertex & union-find connected components
  const degree = new Int32Array(vertexCount)
  const parent = new Int32Array(vertexCount)
  for (let i = 0; i < vertexCount; i++) parent[i] = i

  const find = (x: number): number => {
    let r = x
    while (parent[r] !== r) r = parent[r]
    let c = x
    while (parent[c] !== r) {
      const next = parent[c]
      parent[c] = r
      c = next
    }
    return r
  }

  for (let e = 0; e < edgeCount; e++) {
    const base = edgeOffset + e * 12
    const a = view.getUint32(base, true)
    const b = view.getUint32(base + 4, true)
    if (a < vertexCount && b < vertexCount) {
      degree[a]++
      degree[b]++
      const ra = find(a)
      const rb = find(b)
      if (ra !== rb) parent[ra] = rb
    }
  }

  // Build CSR offsets
  const adjOffset = new Int32Array(vertexCount + 1)
  for (let i = 0; i < vertexCount; i++) {
    adjOffset[i + 1] = adjOffset[i] + degree[i]
  }
  const totalDirected = adjOffset[vertexCount]
  const adjTo = new Int32Array(totalDirected)
  const adjDist = new Float32Array(totalDirected)
  const cursor = new Int32Array(adjOffset)

  for (let e = 0; e < edgeCount; e++) {
    const base = edgeOffset + e * 12
    const a = view.getUint32(base, true)
    const b = view.getUint32(base + 4, true)
    const d = view.getFloat32(base + 8, true)
    if (a < vertexCount && b < vertexCount) {
      const pa = cursor[a]++
      adjTo[pa] = b
      adjDist[pa] = d
      const pb = cursor[b]++
      adjTo[pb] = a
      adjDist[pb] = d
    }
  }

  const componentId = new Int32Array(vertexCount)
  for (let i = 0; i < vertexCount; i++) {
    componentId[i] = find(i)
  }

  return {
    format: 'KAOSNV01',
    mode: meta.mode === 'shortest' ? 'shortest' : 'roads',
    chronicle: meta.chronicle ?? 'Interlude C6',
    geodataSource: meta.geodataSource ?? 'interlude-l2j',
    vertexCount,
    edgeCount,
    coords,
    adjOffset,
    adjTo,
    adjDist,
    componentId,
    towns: Array.isArray(meta.towns) ? meta.towns : [],
    bounds: meta.bounds ?? { minX, maxX, minY, maxY, minZ, maxZ },
    spatialGrid,
    spatialCellSize: SPATIAL_CELL_SIZE,
  }
}

function base64ToUint8Array(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

interface RawTerrainTileJson {
  key?: string
  id?: string
  origin: [number, number]
  heights?: string
  heightmap?: string
  water?: { level?: number; height?: number } | number | boolean | null
}

interface RawTerrainOverviewJson {
  version?: number
  chronicle?: string
  tileSize?: number
  tiles: RawTerrainTileJson[]
}

/**
 * Decode the 156-tile C6 terrain overview JSON into typed Int16 heightmaps for Terrain 2D & WebGL 3D.
 */
export function decodeTerrainOverviewJson(rawJson: RawTerrainOverviewJson): DecodedTerrainOverview {
  const tileSizeWorld = Math.round((rawJson.tileSize ?? 327.68) * 100)
  const tiles: DecodedTerrainTile[] = []
  const tileByGrid = new Map<string, DecodedTerrainTile>()

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  for (let i = 0; i < (rawJson.tiles?.length ?? 0); i++) {
    const rt = rawJson.tiles[i]
    const b64 = rt.heights ?? rt.heightmap
    if (!b64 || !Array.isArray(rt.origin)) continue
    const u8 = base64ToUint8Array(b64)
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
    const count = Math.floor(u8.byteLength / 2)
    const heights = new Int16Array(count)
    let tMinZ = Infinity
    let tMaxZ = -Infinity
    for (let k = 0; k < count; k++) {
      const h = dv.getInt16(k * 2, true)
      heights[k] = h
      if (h < tMinZ) tMinZ = h
      if (h > tMaxZ) tMaxZ = h
    }

    const originX = Math.round(rt.origin[0] * 100)
    const originY = Math.round(rt.origin[1] * 100)
    const gx = Math.round(originX / tileSizeWorld)
    const gy = Math.round(originY / tileSizeWorld)

    let hasWater = false
    let waterLevel: number | null = null
    if (typeof rt.water === 'number') {
      hasWater = true
      waterLevel = rt.water
    } else if (rt.water && typeof rt.water === 'object') {
      hasWater = true
      waterLevel = typeof rt.water.level === 'number' ? rt.water.level : typeof rt.water.height === 'number' ? rt.water.height : -3780
    } else if (rt.water === true) {
      hasWater = true
      waterLevel = -3780
    }

    const tile: DecodedTerrainTile = {
      key: rt.key ?? rt.id ?? `${gx}_${gy}`,
      originX,
      originY,
      tileSizeWorld,
      heights,
      minZ: tMinZ,
      maxZ: tMaxZ,
      hasWater,
      waterLevel,
    }
    tiles.push(tile)
    tileByGrid.set(`${gx},${gy}`, tile)

    if (originX < minX) minX = originX
    if (originX + tileSizeWorld > maxX) maxX = originX + tileSizeWorld
    if (originY < minY) minY = originY
    if (originY + tileSizeWorld > maxY) maxY = originY + tileSizeWorld
    if (tMinZ < minZ) minZ = tMinZ
    if (tMaxZ > maxZ) maxZ = tMaxZ
  }

  return {
    version: rawJson.version ?? 2,
    chronicle: rawJson.chronicle ?? 'Interlude C6',
    tileSizeWorld,
    tileCount: tiles.length,
    bounds: {
      minX: Number.isFinite(minX) ? minX : -131072,
      maxX: Number.isFinite(maxX) ? maxX : 229376,
      minY: Number.isFinite(minY) ? minY : -262144,
      maxY: Number.isFinite(maxY) ? maxY : 262144,
      minZ: Number.isFinite(minZ) ? minZ : -6000,
      maxZ: Number.isFinite(maxZ) ? maxZ : 5000,
    },
    tiles,
    tileByGrid,
  }
}

/**
 * Bilinear height sampling on the 156-tile 33x33 Interlude C6 terrain heightmaps.
 * Returns null if (worldX, worldY) falls outside loaded terrain tiles.
 */
export function sampleTerrainElevation(
  terrain: DecodedTerrainOverview | null,
  worldX: number,
  worldY: number,
): number | null {
  if (!terrain || terrain.tileCount === 0) return null
  const ts = terrain.tileSizeWorld
  const gx = Math.floor(worldX / ts)
  const gy = Math.floor(worldY / ts)
  const tile = terrain.tileByGrid.get(`${gx},${gy}`)
  if (!tile || tile.heights.length < 33 * 33) return null

  const u = Math.max(0, Math.min(1, (worldX - tile.originX) / ts)) * 32
  const v = Math.max(0, Math.min(1, (worldY - tile.originY) / ts)) * 32
  const x0 = Math.min(31, Math.floor(u))
  const y0 = Math.min(31, Math.floor(v))
  const fx = u - x0
  const fy = v - y0

  const h00 = tile.heights[y0 * 33 + x0]
  const h10 = tile.heights[y0 * 33 + (x0 + 1)]
  const h01 = tile.heights[(y0 + 1) * 33 + x0]
  const h11 = tile.heights[(y0 + 1) * 33 + (x0 + 1)]

  const top = h00 * (1 - fx) + h10 * fx
  const bot = h01 * (1 - fx) + h11 * fx
  return Math.round(top * (1 - fy) + bot * fy)
}
